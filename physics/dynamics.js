'use strict';
function stepPhysicsCore(ctx, dt) {
  const st = ctx.state;
  const setup = ctx.settings.setup || REAL_SETUP_DEFAULTS;
  const isRealMode = setup.physicsMode === 'real';
  const isDriftMode = ctx.world === liveWorldRef ? activeGameMode === 'drift' : ctx.settings.tireCompound === 'drift' && !ctx.isAi;
  let cp = ctx.carParams;
  if (isRealMode) {
    let cache = ctx._realCpCache;
    if (!cache) {
      cache = ctx._realCpCache = {
        cp: Object.assign({}, ctx.carParams, { gearRatios: [0, 0, 0, 0, 0], gearMaxSpeeds: [0, 0, 0, 0, 0] }),
        baseCarId: '', massKg: -1, izScale: -1, cgHeightM: -1, maxBoostBar: -1,
        redlineRpm: -1, finalDrive: -1, g1: -1, g2: -1, g3: -1, g4: -1, g5: -1,
        clutchMaxTorque: -1, brakeTorqueNm: -1, baseMass: -1, isNring: null
      };
    }
    const isNringWorld = !!(ctx.world && ctx.world.activeWorld === 'nring');
    if (cache.baseCarId !== ctx.carParams.carId || cache.baseMass !== ctx.carParams.mass ||
        cache.isNring !== isNringWorld ||
        cache.massKg !== setup.massKg || cache.izScale !== setup.izScale ||
        cache.cgHeightM !== setup.cgHeightM || cache.maxBoostBar !== setup.maxBoostBar ||
        cache.redlineRpm !== setup.redlineRpm || cache.finalDrive !== setup.finalDrive ||
        cache.g1 !== setup.gear1 || cache.g2 !== setup.gear2 || cache.g3 !== setup.gear3 ||
        cache.g4 !== setup.gear4 || cache.g5 !== setup.gear5 ||
        cache.clutchMaxTorque !== setup.clutchMaxTorque || cache.brakeTorqueNm !== setup.brakeTorqueNm) {
      const c = cache.cp;
      const gr = c.gearRatios;
      Object.assign(c, ctx.carParams);
      c.gearRatios = gr;
      gr[0] = setup.gear1; gr[1] = setup.gear2; gr[2] = setup.gear3; gr[3] = setup.gear4; gr[4] = setup.gear5;
      c.mass = setup.massKg;
      c.Iz = ctx.carParams.Iz * setup.izScale;
      c.cgHeight = setup.cgHeightM;
      c.maxBoostBar = setup.maxBoostBar;
      c.redlineRpm = setup.redlineRpm;
      c.finalDrive = setup.finalDrive;
      c.clutchMaxTorque = setup.clutchMaxTorque;
      c.brakeTorque = setup.brakeTorqueNm;
      if (isNringWorld) {
        const nOrig = NRING_ORIG_ENGINE_SPECS[c.carId];
        if (nOrig) {
          c.engineInertia = nOrig.engineInertia;
          c.drivetrainInertia = nOrig.drivetrainInertia;
          c.turboInertia = nOrig.turboInertia;
          c.vePeakRpm = nOrig.vePeakRpm;
          c.vePeak = nOrig.vePeak;
          c.baseBmepBar = nOrig.baseBmepBar;
          const curSpec = CAR_ENGINE_SPECS[c.carId];
          if (curSpec && Math.abs(setup.maxBoostBar - curSpec.maxBoostBar) < 1e-4) {
            c.maxBoostBar = nOrig.maxBoostBar;
          }
        }
      }
      c.gearMaxSpeeds = computeTheoreticalGearMaxSpeeds(c);
      cache.baseCarId = ctx.carParams.carId; cache.baseMass = ctx.carParams.mass; cache.isNring = isNringWorld;
      cache.massKg = setup.massKg; cache.izScale = setup.izScale;
      cache.cgHeightM = setup.cgHeightM; cache.maxBoostBar = setup.maxBoostBar;
      cache.redlineRpm = setup.redlineRpm; cache.finalDrive = setup.finalDrive;
      cache.g1 = setup.gear1; cache.g2 = setup.gear2; cache.g3 = setup.gear3;
      cache.g4 = setup.gear4; cache.g5 = setup.gear5;
      cache.clutchMaxTorque = setup.clutchMaxTorque; cache.brakeTorqueNm = setup.brakeTorqueNm;
    }
    cp = cache.cp;
  }

  const wOff = ctx.wheelOffsets;
  const inp = ctx.inputs;
  const tel = ctx.telemetry;
  const ev = ctx.events;
  const wld = ctx.world;

  st.simTime = (st.simTime || 0) + dt;
  const nowMs = ctx.nowMs !== undefined ? ctx.nowMs : st.simTime * 1000;

  const tire = TIRE_PRESETS[ctx.settings.tireCompound] || TIRE_PRESETS.drift;
  const drivetrain = ctx.settings.drivetrain || 'rwd';
  const assistFactor = (inp.assistPct || 0) / 100;

  const sinY = Math.sin(st.yaw);
  const cosY = Math.cos(st.yaw);

  const vFwd = st.vx * sinY + st.vz * cosY;
  const vLat = st.vx * cosY - st.vz * sinY;
  const speed = Math.hypot(vFwd, vLat);

  // Speed-Sensitive Steering (Physics-based bicycle-model lateral-G ceiling in Real mode)
  let speedFactor = 1.0;
  let effectiveMaxSteer = cp.maxSteer;
  if (inp.speedSteerEnabled) {
    if (isRealMode) {
      // GT7-style grip-matched speed-sensitive steering (prevents over-cranking into a spin on buttons/joystick)
      const vSafe = Math.max(6.5, speed);
      const dynLimit = (cp.wheelbase * 11.2) / (vSafe * vSafe) + 0.034;
      const hairpinBoost = THREE.MathUtils.clamp((22.0 - speed) / 10.0, 0, 1) * 0.045;
      effectiveMaxSteer = THREE.MathUtils.clamp(dynLimit + hairpinBoost, 0.056, cp.maxSteer);
      speedFactor = effectiveMaxSteer / cp.maxSteer;
    } else {
      speedFactor = 1.0 / (1.0 + Math.pow(Math.max(0, speed - 6) / 13.5, 1.45));
      effectiveMaxSteer = cp.maxSteer * Math.max(0.10, speedFactor);
    }
  }

  const keyDir = (inp.left ? 1 : 0) - (inp.right ? 1 : 0);
  const previous = st.keySteer || 0;
  const response = !keyDir || previous * keyDir < 0 ? 21 : (isDriftMode ? 16 : 10 - Math.min(5,speed*.1));
  st.keySteer = keyDir + (previous-keyDir)*Math.exp(-response*dt);
  if(Math.abs(st.keySteer)<.0008)st.keySteer=0;
  const steerInput = inp.autopilotSteer ?? st.keySteer;
  const slipBody = speed > 2.5 ? Math.atan2(-vLat, Math.max(2.0, Math.abs(vFwd))) : 0;
  const absSlipB = Math.abs(slipBody);
  const counterDir = absSlipB > 0.08 ? -Math.sign(slipBody) : 0;
  // Cap counter-steer ceiling just below body slip angle (~0.92x) so button/key inputs don't over-counter and snap back
  const counterCeiling = Math.min(cp.maxSteer, Math.max(effectiveMaxSteer, absSlipB * 0.92 + 0.03));
  const slideUnlock = absSlipB > 0.08 ? THREE.MathUtils.clamp((absSlipB - 0.08) / 0.22, 0, 1) : 0;

  if (inp.wheelDragActive) {
    if (isRealMode) {
      const rawNorm = THREE.MathUtils.clamp(-(inp.wheelManualDeg || 0) / 450, -1, 1);
      const curvedNorm = Math.sign(rawNorm) * Math.pow(Math.abs(rawNorm), 1.15);
      const isWheelCounter = counterDir !== 0 && Math.sign(rawNorm) === counterDir;
      const maxWheelSteer = isWheelCounter ? THREE.MathUtils.lerp(effectiveMaxSteer, counterCeiling, slideUnlock) : effectiveMaxSteer;
      const directSteer = curvedNorm * maxWheelSteer;
      st.steerAngle += (directSteer - st.steerAngle) * Math.min(1, 22 * dt);
    } else {
      const directSteer = THREE.MathUtils.clamp(-((inp.wheelManualDeg || 0) / 450) * cp.maxSteer, -cp.maxSteer, cp.maxSteer);
      st.steerAngle += (directSteer - st.steerAngle) * Math.min(1, 22 * dt);
    }
  } else {
    const isCounterInput = counterDir !== 0 && Math.sign(steerInput) === counterDir;
    const driftEffectiveMax = isDriftMode ? Math.max(effectiveMaxSteer, Math.min(cp.maxSteer, 0.42)) : effectiveMaxSteer;
    let activeMaxSteer = inp.isRollingAutopilot
      ? Math.min(cp.maxSteer, 0.45)
      : (isCounterInput ? THREE.MathUtils.lerp(driftEffectiveMax, counterCeiling, slideUnlock) : driftEffectiveMax);
    if (st.isReverseGear && speed < 10.0) activeMaxSteer = Math.min(activeMaxSteer, 0.52);
    let targetSteer = steerInput * activeMaxSteer;
    const spinFade = THREE.MathUtils.clamp(1.0 - (absSlipB - 0.65) / 0.35, 0, 1);
    if (assistFactor > 0.01 && speed > 3.5) {
      if (isRealMode) {
        if (!(inp.space || (st.ebrakePressure || 0) > 0.04) && absSlipB > 0.16 && vFwd > 3.0) {
          const overBlend = THREE.MathUtils.clamp((absSlipB - 0.16) / 0.16, 0, 1);
          const csaKp = 0.48 + 0.28 * assistFactor;
          const csaKd = 0.055 + 0.045 * assistFactor;
          const csaCap = Math.min(cp.maxSteer, effectiveMaxSteer * 1.45 + 0.06);
          const counterTarget = THREE.MathUtils.clamp((-csaKp * slipBody - csaKd * st.yawRate) * overBlend * spinFade, -csaCap, csaCap);
          if (steerInput === 0) {
            targetSteer = counterTarget;
          } else if (Math.sign(steerInput) !== Math.sign(counterTarget)) {
            const inwardCap = isDriftMode ? 1.0 : (1.0 - overBlend * (0.24 + 0.22 * assistFactor));
            const counterBlend = isDriftMode ? 0 : (absSlipB > 0.26 ? THREE.MathUtils.clamp((absSlipB - 0.26) / 0.18, 0, 1) * (0.25 + 0.20 * assistFactor) : 0);
            targetSteer = THREE.MathUtils.clamp(targetSteer * inwardCap + counterTarget * counterBlend, -cp.maxSteer, cp.maxSteer);
          } else {
            const highSpdCounterCap = Math.min(cp.maxSteer, driftEffectiveMax * 1.65 + 0.07);
            targetSteer = THREE.MathUtils.clamp(steerInput * highSpdCounterCap, -highSpdCounterCap, highSpdCounterCap);
          }
        }
      } else if (absSlipB > 0.16) {
        const overBlendEx = THREE.MathUtils.clamp((absSlipB - 0.16) / 0.16, 0, 1);
        const counterTarget = THREE.MathUtils.clamp((-0.65 * slipBody - 0.07 * st.yawRate) * assistFactor * overBlendEx * spinFade, -cp.maxSteer, cp.maxSteer);
        if (steerInput === 0) {
          targetSteer = counterTarget;
        } else if (Math.sign(steerInput) !== Math.sign(counterTarget) && !isDriftMode) {
          targetSteer = THREE.MathUtils.clamp(targetSteer + counterTarget * 0.35, -cp.maxSteer, cp.maxSteer);
        }
      }
    }
    const slipReturnBoost = THREE.MathUtils.clamp((absSlipB - 0.16) / 0.14, 0, 1);
    const gripReturnRate = 11.5 - speedFactor * 5.0; // Calm stoic return at high speed (6.5), clean at low speed (11.5)
    const alignAssistActive = assistFactor > 0.01 ? 1.0 : 0.35;
    const dynamicReturnRate = THREE.MathUtils.lerp(gripReturnRate, 8.0 + 4.5 * alignAssistActive, slipReturnBoost);
    const carSteerMul = cp.steerRateMul || 1.0;
    const flickBoost = isDriftMode ? 1.32 : 1.0;
    let steerRate;
    if (isRealMode) {
      if (steerInput !== 0) {
        const isOpposite = Math.abs(st.steerAngle) > 0.025 && Math.sign(steerInput) !== Math.sign(st.steerAngle);
        steerRate = (isOpposite ? 9.6 * flickBoost : (isCounterInput ? 7.4 * flickBoost : (4.6 + (1 - speedFactor) * 1.5 + (st.brakePedalPos || 0) * 0.7))) * carSteerMul;
      } else {
        steerRate = dynamicReturnRate * carSteerMul;
      }
    } else {
      const isOppositeEx = steerInput !== 0 && Math.abs(st.steerAngle) > 0.025 && Math.sign(steerInput) !== Math.sign(st.steerAngle);
      steerRate = (steerInput !== 0 ? (isOppositeEx ? 9.8 * flickBoost : (isCounterInput ? 7.2 * flickBoost : (4.4 + (1 - speedFactor) * 1.7))) : Math.max(6.5, dynamicReturnRate)) * carSteerMul;
    }
    const effSteerRate = inp.isRollingAutopilot ? 18.0 : steerRate;
    st.steerAngle += (targetSteer - st.steerAngle) * Math.min(1, effSteerRate * dt);
    if (steerInput === 0 && speed > 2.5) {
      if (absSlipB <= 0.16) {
        // Normal grip release: aligning torque helps return to 0, strictly clamped so it never overshoots past center
        const prevS = st.steerAngle;
        if (Math.abs(prevS) > 1e-4) {
          const alignGain = (isRealMode ? 0.0012 : 0.0014) * (1.0 - speedFactor * 0.50);
          const alignStep = THREE.MathUtils.clamp(st.frontAlignTorque * alignGain, -1.2, 1.2) * dt;
          if (Math.sign(alignStep) === Math.sign(prevS)) {
            const nextS = prevS - alignStep;
            st.steerAngle = (Math.sign(nextS) === Math.sign(prevS)) ? nextS : 0;
          }
        }
      } else if (assistFactor <= 0.01) {
        // Genuine drift/oversteer (>9.2 deg) with CSA off: gentle self-steer that fades out in a spin
        const alignGainDrift = (isRealMode ? 0.0009 : 0.0010) * slipReturnBoost * spinFade;
        st.steerAngle -= THREE.MathUtils.clamp(st.frontAlignTorque * alignGainDrift, -0.9, 0.9) * dt;
      }
      st.steerAngle = THREE.MathUtils.clamp(st.steerAngle, -cp.maxSteer, cp.maxSteer);
    }
  }

  const syncedWheelDeg = -(st.steerAngle / cp.maxSteer) * 450;
  const tireDeg = (st.steerAngle * 180 / Math.PI);
  if (ev) ev.steerWheelDeg = syncedWheelDeg;
  tel.steerText = `${Math.round(syncedWheelDeg)}° (Tire ${tireDeg.toFixed(1)}°)`;

  // 4-Corner Spring-Damper Suspension Weight Transfer
  const staticFzTotal = cp.mass * 9.81;
  const baseFrontFz = staticFzTotal * (cp.lr / cp.wheelbase) * 0.5;
  const baseRearFz = staticFzTotal * (cp.lf / cp.wheelbase) * 0.5;

  let pitchStiff = cp.pitchStiffness, pitchDamp = cp.pitchDamping;
  let rollStiff = cp.rollStiffness, rollDamp = cp.rollDamping;
  let heaveStiff = 92, heaveDamp = 14.5;
  let springRatio = 1.0;
  let lltdFront = 0.56;
  let chassisFlexLag = 1.0;
  if (isRealMode) {
    const avgSpring = 0.5 * (setup.frontSpringNmm + setup.rearSpringNmm);
    springRatio = THREE.MathUtils.clamp(avgSpring / 72.0, 0.55, 2.2);
    const avgDamper = 0.5 * (setup.frontDamperRatio + setup.rearDamperRatio);
    pitchStiff = cp.pitchStiffness * springRatio * 1.48;
    pitchDamp = cp.pitchDamping * (avgDamper * 1.42) * Math.sqrt(springRatio);
    heaveStiff = 128 * springRatio;
    heaveDamp = 21.0 * (avgDamper * 1.35) * Math.sqrt(springRatio);
    // 3-springs-in-series Chassis Torsional Stiffness (K_phiF, K_chassis, K_phiR)
    const kRollTotal = Math.max(800, springRatio * 2400); // effective Nm/deg roll stiffness
    const kChassis = Math.max(4000, setup.chassisTorsionalNmDeg);
    const rigidLLTD = THREE.MathUtils.clamp(setup.arbFrontPct / 100, 0.25, 0.75);
    // Finite chassis torsional stiffness attenuates LLTD deviation from 50/50 and adds transient twist compliance
    const flexAtten = kChassis / (kChassis + 2.2 * kRollTotal);
    lltdFront = 0.50 + (rigidLLTD - 0.50) * flexAtten;
    chassisFlexLag = THREE.MathUtils.clamp(0.78 + 0.22 * flexAtten, 0.78, 1.0);
    rollStiff = cp.rollStiffness * springRatio * chassisFlexLag * 1.58;
    rollDamp = cp.rollDamping * (avgDamper * 1.44) * Math.sqrt(springRatio);
  } else {
    pitchStiff *= 1.48; pitchDamp *= 1.38;
    rollStiff *= 1.55; rollDamp *= 1.40;
    heaveStiff = 128; heaveDamp = 20.5;
  }

  const complianceScale = Math.pow(springRatio, -0.72);
  const pitchCompliance = 0.0036 * complianceScale;
  const rollCompliance = 0.0044 * complianceScale;
  const accelSquatScale = 0.84 - 0.16 * Math.tanh(st.azLocal * 0.5);
  const targetPitch = THREE.MathUtils.clamp(-st.azLocal * pitchCompliance * accelSquatScale, -0.028, 0.038);
  const targetRoll = THREE.MathUtils.clamp(st.axLocal * rollCompliance, -0.046, 0.046);
  const pitchBumpStop = 1.0 + Math.max(0, Math.abs(st.pitch) - 0.050) * 16.0;
  const rollBumpStop = 1.0 + Math.max(0, Math.abs(st.roll) - 0.062) * 16.0;
  st.pitchVel += ((targetPitch - st.pitch) * pitchStiff * pitchBumpStop - st.pitchVel * pitchDamp) * dt;
  st.pitch += st.pitchVel * dt;
  st.rollVel += ((targetRoll - st.roll) * rollStiff * rollBumpStop - st.rollVel * rollDamp) * dt;
  st.roll += st.rollVel * dt;

  // Real Aerodynamic Downforce: q = 0.5 * rho * V_fwd^2, per-car ClA, sideslip stall cos^2(beta), & pitch/rake aero balance shift
  const aeroMul = isRealMode ? setup.aeroDownforceMul : 1.0;
  let dfFront = 0, dfRear = 0, downforceTotal = 0;
  if (vFwd > 1.0) {
    const dynPress = 0.5 * 1.225 * vFwd * vFwd; // Pa (rho = 1.225 kg/m^3)
    const cosYawSlip = vFwd / Math.max(1.0, speed);
    const yawAeroEff = cosYawSlip * cosYawSlip; // Stall/separation at high drift slip angles
    const clFA = cp.aeroClFrontA !== undefined ? cp.aeroClFrontA : 0.14;
    const clRA = cp.aeroClRearA !== undefined ? cp.aeroClRearA : 0.24;
    // Nose-down pitch (+st.pitch) increases front splitter ground-effect & reduces rear wing effective angle slightly
    const rakeEffect = THREE.MathUtils.clamp(st.pitch * 1.8, -0.10, 0.10);
    const dfFrontTotal = dynPress * clFA * aeroMul * yawAeroEff * (1.0 + rakeEffect);
    const dfRearTotal  = dynPress * clRA * aeroMul * yawAeroEff * (1.0 - rakeEffect * 0.45);
    downforceTotal = dfFrontTotal + dfRearTotal;
    dfFront = dfFrontTotal * 0.5;
    dfRear  = dfRearTotal * 0.5;
  }
  const bankCos = Math.cos(st.trackBank);

  const antiDiveScale = isRealMode ? 0.76 : 1.0;
  const antiSquatScale = isRealMode ? 0.62 : 0.78;
  const longTransferScale = antiSquatScale + (antiDiveScale - antiSquatScale) * (0.5 + 0.5 * Math.tanh(st.pitch * 40.0));
  const dFzLong = (cp.mass * (-st.pitch / pitchCompliance) * cp.cgHeight * longTransferScale) / (2 * cp.wheelbase);
  const dFzLatTotal = (cp.mass * (st.roll / rollCompliance) * cp.cgHeight) / cp.trackWidth;
  const dFzLatFront = dFzLatTotal * lltdFront;
  const dFzLatRear = dFzLatTotal * (1.0 - lltdFront);

  let Fz;
  if (ctx.overrideFz) {
    Fz = _pFz;
    Fz[0] = ctx.overrideFz[0]; Fz[1] = ctx.overrideFz[1]; Fz[2] = ctx.overrideFz[2]; Fz[3] = ctx.overrideFz[3];
  } else {
    const cScale = st.contactScale !== undefined ? st.contactScale : 1.0;
    const targetTotalFz = cScale <= 1e-4 ? 0 : Math.max(0, (staticFzTotal * bankCos + downforceTotal) * cScale);
    const kBumpCorner = isRealMode ? (0.5 * (setup.frontSpringNmm + setup.rearSpringNmm) * 1000) : 72000;
    const wOffG = st.wheelGroundOffset;
    const off0 = wOffG ? (wOffG[0] || 0) : 0, off1 = wOffG ? (wOffG[1] || 0) : 0;
    const off2 = wOffG ? (wOffG[2] || 0) : 0, off3 = wOffG ? (wOffG[3] || 0) : 0;
    const meanOff = 0.25 * (off0 + off1 + off2 + off3);
    if (!st.dFzBumpFilt) st.dFzBumpFilt = [0, 0, 0, 0];
    const bAlpha = Math.min(1, 32 * dt);
    const rB0 = THREE.MathUtils.clamp((off0 - meanOff) * kBumpCorner * 0.36, -1100, 1100);
    const rB1 = THREE.MathUtils.clamp((off1 - meanOff) * kBumpCorner * 0.36, -1100, 1100);
    const rB2 = THREE.MathUtils.clamp((off2 - meanOff) * kBumpCorner * 0.36, -1100, 1100);
    const rB3 = THREE.MathUtils.clamp((off3 - meanOff) * kBumpCorner * 0.36, -1100, 1100);
    st.dFzBumpFilt[0] += (rB0 - st.dFzBumpFilt[0]) * bAlpha;
    st.dFzBumpFilt[1] += (rB1 - st.dFzBumpFilt[1]) * bAlpha;
    st.dFzBumpFilt[2] += (rB2 - st.dFzBumpFilt[2]) * bAlpha;
    st.dFzBumpFilt[3] += (rB3 - st.dFzBumpFilt[3]) * bAlpha;
    const dFzBump0 = st.dFzBumpFilt[0], dFzBump1 = st.dFzBumpFilt[1];
    const dFzBump2 = st.dFzBumpFilt[2], dFzBump3 = st.dFzBumpFilt[3];
    _pRawFz[0] = baseFrontFz * bankCos + dfFront - dFzLong - dFzLatFront + dFzBump0;
    _pRawFz[1] = baseFrontFz * bankCos + dfFront - dFzLong + dFzLatFront + dFzBump1;
    _pRawFz[2] = baseRearFz  * bankCos + dfRear  + dFzLong - dFzLatRear  + dFzBump2;
    _pRawFz[3] = baseRearFz  * bankCos + dfRear  + dFzLong + dFzLatRear  + dFzBump3;
    let posSumFz = 0;
    for (let i = 0; i < 4; i++) {
      if (_pRawFz[i] < 0) _pRawFz[i] = 0;
      posSumFz += _pRawFz[i];
    }
    const fzScale = targetTotalFz <= 1e-4 ? 0 : (posSumFz > 1e-3 ? (targetTotalFz / posSumFz) : 1.0);
    _pFz[0] = _pRawFz[0] * fzScale; _pFz[1] = _pRawFz[1] * fzScale;
    _pFz[2] = _pRawFz[2] * fzScale; _pFz[3] = _pRawFz[3] * fzScale;
    Fz = _pFz;
  }

  // Driven axle weight distribution (aligned 100% between torque & angular velocity!)
  let fShare = cp.frontShare !== undefined ? cp.frontShare : 0.44;
  let rShare = cp.rearShare !== undefined ? cp.rearShare : 0.56;
  let etsLinePsi = 0;
  let etsActiveLsdPsi = 0;
  if (isRealMode && drivetrain === 'awd') {
    // Real BCNR33 GT-R ATTESA E-TS PRO: 100Hz (10ms) MCU2 sampling + 28..250 psi hydraulic pump/solenoid actuator
    if (st.etsTimer === undefined) st.etsTimer = 0.01;
    if (st.etsTargetPsi === undefined) st.etsTargetPsi = 28;
    if (st.etsPressurePsi === undefined) st.etsPressurePsi = 28;
    if (st.etsALsdPsi === undefined) st.etsALsdPsi = 0;
    if (st.prevLatG === undefined) st.prevLatG = 0;
    st.etsTimer += dt;

    const isHandBraking = inp.space || (st.ebrakePressure || 0) > 0.08;
    const isFootBraking = inp.down || (inp.brakeAnalog || 0) > 0.2 || (st.brakePedalPos || 0) > 0.08;
    const basePreload = THREE.MathUtils.clamp(setup.awdFrontBiasBase, 0.0, 0.50);

    if (st.etsTimer >= 0.01) {
      st.etsTimer -= 0.01;
      const wFL = st.wheelOmega[0], wFR = st.wheelOmega[1];
      const wRL = st.wheelOmega[2], wRR = st.wheelOmega[3];
      const frontRefW = Math.min(wFL, wFR);
      const frontAvgW = 0.5 * (wFL + wFR);
      const rearMaxW = Math.max(wRL, wRR);
      const rearAvgW = 0.5 * (wRL + wRR);
      const slipDiffAvg = Math.max(0, rearAvgW - frontAvgW);
      const slipDiffPeak = Math.max(0, rearMaxW - frontRefW);
      const lonG = Math.max(0, (st.azLocal || 0) / 9.81);
      const latG = Math.abs(st.axLocal || 0) / 9.81;
      const latGDiff = Math.max(0, st.prevLatG - latG); // sudden lateral-G drop = tail-out / rear breakaway
      st.prevLatG = latG;

      if (isHandBraking) {
        st.etsTargetPsi = 0;
        st.etsALsdPsi = 0;
      } else if (isFootBraking) {
        // Fail-safe solenoid holds ~28 psi standing pressure while releasing high-pressure lockup for 4ch ABS
        st.etsTargetPsi = 28;
        st.etsALsdPsi = 0;
      } else {
        const gain = setup.awdTransferGain;
        const wheelSpinTerm = THREE.MathUtils.clamp((slipDiffAvg * 0.7 + slipDiffPeak * 0.3 - 0.6) / 7.5, 0, 1);
        const lonGTerm = THREE.MathUtils.clamp(lonG / 0.85, 0, 1);
        const tpsTerm = THREE.MathUtils.clamp(st.pedalPos || 0, 0, 1);
        const tailOutTerm = THREE.MathUtils.clamp((latGDiff - 0.015) / 0.08, 0, 1);
        // Gentle turn-in preservation while keeping strong 4WD front pull on throttle & slide
        const cornerSuppress = 1.0 - THREE.MathUtils.clamp((latG - 0.55) / 1.1, 0, 0.18);
        const totalDemand = THREE.MathUtils.clamp(
          (wheelSpinTerm * 0.75 + tailOutTerm * 0.65 + (lonGTerm * 0.48 + tpsTerm * 0.32) * cornerSuppress) * gain,
          0, 1
        );
        st.etsTargetPsi = 48 + totalDemand * (250 - 48);
        // E-TS PRO A-LSD target pressure: low during corner entry/coast, ramps up on throttle + wheelspin
        const rearLrDiff = Math.abs(wRL - wRR);
        const aLsdDemand = THREE.MathUtils.clamp(tpsTerm * 0.45 + lonGTerm * 0.35 + THREE.MathUtils.clamp(rearLrDiff / 6.0, 0, 0.5), 0, 1) * gain;
        st.etsALsdPsi = (st.pedalPos || 0) > 0.08 ? aLsdDemand * 220 : 0;
      }
    }

    // Proportional solenoid valve & wet-clutch hydraulic actuator dynamics (28..250 psi)
    const psiRate = st.etsTargetPsi > st.etsPressurePsi ? 1950 : 920;
    if (st.etsPressurePsi < st.etsTargetPsi) {
      st.etsPressurePsi = Math.min(st.etsTargetPsi, st.etsPressurePsi + psiRate * dt);
    } else {
      st.etsPressurePsi = Math.max(st.etsTargetPsi, st.etsPressurePsi - psiRate * dt);
    }
    etsLinePsi = st.etsPressurePsi;
    etsActiveLsdPsi = st.etsALsdPsi;

    if (isHandBraking) {
      st.awdFrontShare = Math.max(0, (st.awdFrontShare !== undefined ? st.awdFrontShare : basePreload) - 18.0 * dt);
    } else {
      const hydNorm = THREE.MathUtils.clamp((etsLinePsi - 28) / (250 - 28), 0, 1);
      const targetF = THREE.MathUtils.clamp(basePreload + hydNorm * (0.50 - basePreload), basePreload, 0.50);
      if (st.awdFrontShare === undefined) st.awdFrontShare = targetF;
      st.awdFrontShare += (targetF - st.awdFrontShare) * Math.min(1, 24.0 * dt);
    }
    fShare = st.awdFrontShare;
    rShare = 1.0 - fShare;
  }
  if (drivetrain === 'fwd') {
    _pDriveW[0] = 0.5; _pDriveW[1] = 0.5; _pDriveW[2] = 0; _pDriveW[3] = 0;
  } else if (drivetrain === 'awd') {
    _pDriveW[0] = fShare * 0.5; _pDriveW[1] = fShare * 0.5; _pDriveW[2] = rShare * 0.5; _pDriveW[3] = rShare * 0.5;
  } else {
    _pDriveW[0] = 0; _pDriveW[1] = 0; _pDriveW[2] = 0.5; _pDriveW[3] = 0.5;
  }
  const driveWeight = _pDriveW;

  // Reverse vs Forward determination (requires holding brake < 0.5 m/s for 0.3s; W brakes to stop then shifts to forward)
  const brakeAnalog = inp.brakeAnalog !== undefined ? THREE.MathUtils.clamp(inp.brakeAnalog, 0, 1) : (inp.down ? 1 : 0);
  const downHeld = inp.down || brakeAnalog > 0.5;
  const upHeld = inp.up || (inp.sliderThrottle || 0) > 0.05;
  let rawFootBrake = 0;
  let reverseThrottleTarget = 0;
  if (st.isReverseGear) {
    if (upHeld) {
      rawFootBrake = 1.0;
      if (speed < 0.5 || vFwd >= -0.05) {
        st.isReverseGear = false;
        st.reverseHoldTime = 0;
        if (!inp.manualTrans) st.gear = 1;
      }
    } else if (downHeld) {
      const revSpd = Math.max(0, -vFwd);
      const revGov = THREE.MathUtils.clamp(1.0 - Math.max(0, revSpd - 7.5) / 3.8, 0.0, 1.0);
      reverseThrottleTarget = 0.52 * revGov * Math.max(inp.down ? 1 : 0, brakeAnalog);
    }
  } else {
    if (downHeld && speed < 0.5) {
      st.reverseHoldTime = (st.reverseHoldTime || 0) + dt;
      if (st.reverseHoldTime >= 0.3) {
        st.isReverseGear = true;
      }
    } else {
      st.reverseHoldTime = 0;
    }
    if (!st.isReverseGear) {
      rawFootBrake = brakeAnalog;
    }
  }
  const wantReverse = !!st.isReverseGear;
  if (st.brakePedalPos === undefined) st.brakePedalPos = 0;
  if (rawFootBrake > st.brakePedalPos) {
    // Progressive, gentle brake pedal build-up (soft initial bite -> smooth mid -> full pressure ~0.38s)
    const bRate = st.brakePedalPos < 0.25 ? 1.65 : (st.brakePedalPos < 0.65 ? 2.6 : 4.2);
    st.brakePedalPos = Math.min(rawFootBrake, st.brakePedalPos + bRate * dt);
  } else {
    st.brakePedalPos = Math.max(rawFootBrake, st.brakePedalPos - 8.5 * dt);
  }
  const footBrake = st.brakePedalPos;
  const handBrakeRaw = inp.space ? 1 : 0;
  const hbRate = handBrakeRaw > st.ebrakePressure ? 12.0 : 15.0;
  st.ebrakePressure += (handBrakeRaw - st.ebrakePressure) * Math.min(1, hbRate * dt);
  const handBrake = st.ebrakePressure > 0.04 ? 1 : 0;
  if (ev) ev.brakeLightOn = (footBrake > 0 || handBrake > 0);

  // Progressive Accelerator Pedal Depression Process (0 -> tip-in -> WOT, instead of instant 0/100)
  const targetPedal = wantReverse
    ? reverseThrottleTarget
    : (inp.up ? (inp.shift ? 0.55 : 1.0) : (inp.sliderThrottle || 0));
  if (st.pedalPos === undefined) st.pedalPos = 0;
  const usingSlider = !inp.up && !wantReverse && (inp.sliderThrottle || 0) > 0;
  if (usingSlider) {
    st.pedalPos += (targetPedal - st.pedalPos) * Math.min(1, 14.0 * dt);
  } else if (targetPedal > st.pedalPos) {
    // Gentle tip-in (2.3/s below 35%) for corner-exit feathering, then progressive push (3.5/s to 100%)
    const pressRate = isRealMode ? (st.pedalPos < 0.40 ? 1.75 : 2.6) : (st.pedalPos < 0.35 ? 2.3 : 3.5);
    st.pedalPos = Math.min(targetPedal, st.pedalPos + pressRate * dt);
  } else if (targetPedal < st.pedalPos) {
    // Crisp foot lift-off (9.5/s)
    st.pedalPos = Math.max(targetPedal, st.pedalPos - 9.5 * dt);
  }
  // In Real mode, apply progressive butterfly curve (finer low-throttle control, full 1.0 at WOT)
  let rawThrottle = isRealMode ? Math.pow(THREE.MathUtils.clamp(st.pedalPos, 0, 1), 1.35) : st.pedalPos;

  if (!st.tcsWheelBrake) st.tcsWheelBrake = [0, 0, 0, 0];
  if (inp.tcsEnabled && !inp.space && !wantReverse && rawThrottle > 0.08) {
    // Real-car TCS + Brake-LSD (EDL/ABL): compares driven wheel speeds against non-driven axle (or chassis speed on AWD)
    let refSpeed = Math.max(0, vFwd);
    if (drivetrain === 'rwd') {
      const frontRef = 0.5 * (st.wheelOmega[0] + st.wheelOmega[1]) * cp.wheelRadius;
      if (frontRef > 1.0) refSpeed = Math.max(refSpeed * 0.5, frontRef);
    } else if (drivetrain === 'fwd') {
      const rearRef = 0.5 * (st.wheelOmega[2] + st.wheelOmega[3]) * cp.wheelRadius;
      if (rearRef > 1.0) refSpeed = Math.max(refSpeed * 0.5, rearRef);
    }
    let maxWheelSpin = 0;
    let sumWheelSpin = 0;
    let drivenCnt = 0;
    const wheelSpins = _pWheelSpins; wheelSpins.fill(0);
    for (let i = 0; i < 4; i++) {
      st.tcsWheelBrake[i] = 0;
      if (driveWeight[i] <= 0) continue;
      const w = wOff[i];
      const dWheel = st.wheelSteer ? (st.wheelSteer[i] || 0) : (w.isFront ? st.steerAngle : 0);
      const cD = Math.cos(dWheel), sD = Math.sin(dWheel);
      const hubVx = vLat + st.yawRate * w.z;
      const hubVz = vFwd - st.yawRate * w.x;
      const wFwdW = hubVz * cD + hubVx * sD;
      const localRef = Math.max(refSpeed, Math.abs(wFwdW), 2.6);
      const wSurf = st.wheelOmega[i] * cp.wheelRadius;
      const lonSpin = Math.max(0, (wSurf - Math.max(0, wFwdW)) / localRef);
      wheelSpins[i] = lonSpin;
      if (lonSpin > maxWheelSpin) maxWheelSpin = lonSpin;
      sumWheelSpin += lonSpin;
      drivenCnt++;
    }
    // Per-axle Brake-LSD (EDL): gently brake a spinning inside wheel to transfer torque across the diff
    const applyAxleBLsd = (iL, iR) => {
      if (driveWeight[iL] <= 0 || driveWeight[iR] <= 0) return;
      const diff = Math.abs(wheelSpins[iL] - wheelSpins[iR]);
      if (diff > 0.065) {
        const spinIdx = wheelSpins[iL] > wheelSpins[iR] ? iL : iR;
        const bMax = cp.brakeTorque * 0.24;
        st.tcsWheelBrake[spinIdx] = THREE.MathUtils.clamp((diff - 0.065) * cp.mass * 0.95, 0, bMax);
      }
    };
    applyAxleBLsd(0, 1);
    applyAxleBLsd(2, 3);

    const avgWheelSpin = drivenCnt > 0 ? (sumWheelSpin / drivenCnt) : 0;
    const effWheelSpin = drivetrain === 'awd'
      ? (avgWheelSpin * 0.65 + maxWheelSpin * 0.35)
      : (avgWheelSpin * 0.58 + maxWheelSpin * 0.42);
    const prevSpin = st.prevEffWheelSpin !== undefined ? st.prevEffWheelSpin : effWheelSpin;
    const spinRate = (effWheelSpin - prevSpin) / Math.max(1e-4, dt);
    st.prevEffWheelSpin = effWheelSpin;
    const predictedSpin = effWheelSpin + Math.max(0, spinRate) * 0.042;

    // Tire-compound optimal traction slip band + launch allowance + cornering lateral-grip protection
    const tComp = ctx.settings.tireCompound;
    const compThresh = tComp === 'semislick' ? 0.080 : (tComp === 'street' ? 0.094 : 0.114);
    const launchAllow = speed < 3.0 ? 0.075 * (1 - speed / 3.0) : 0;
    const latG = Math.abs(st.axLocal || 0) / 9.81;
    const cornerTighten = drivetrain === 'fwd'
      ? THREE.MathUtils.clamp((latG - 0.22) * 0.032 + Math.abs(st.steerAngle) * 0.045, 0, 0.030)
      : THREE.MathUtils.clamp((latG - 0.28) * 0.024, 0, 0.022);
    const baseThresh = Math.max(0.055, (isRealMode ? Math.max(0.075, setup.tcsSlipThresh * 0.78) : compThresh) + launchAllow - cornerTighten);
    const excessSpin = predictedSpin - baseThresh;

    // Oversteer / yaw-stability torque trim on RWD/AWD when not in Drift mode
    const yawTrim = (!isDriftMode && drivetrain !== 'fwd' && speed > 4.0 && absSlipB > 0.095)
      ? THREE.MathUtils.clamp((absSlipB - 0.095) * 2.1, 0, 0.52)
      : 0;

    if (excessSpin > 0 || yawTrim > 0.02) {
      const hardSpin = excessSpin > 0.18;
      const tcsFloor = hardSpin ? (isRealMode ? 0.24 : 0.26) : 0.48;
      let spinTarget = excessSpin > 0
        ? THREE.MathUtils.clamp(1.0 - excessSpin * (hardSpin ? 1.95 : 1.48) - Math.max(0, spinRate) * 0.06, tcsFloor, 1.0)
        : 1.0;
      let tcsTarget = Math.min(spinTarget, 1.0 - yawTrim);
      if (isDriftMode && absSlipB > 0.12) tcsTarget = Math.max(tcsTarget, 0.88);
      const cutRate = hardSpin ? 21.0 : 13.0;
      const recRate = 8.5;
      st.tcsFactor += (tcsTarget - st.tcsFactor) * Math.min(1, (tcsTarget < st.tcsFactor ? cutRate : recRate) * dt);
    } else {
      st.tcsFactor += (1.0 - st.tcsFactor) * Math.min(1, 9.5 * dt);
    }
  } else {
    st.tcsWheelBrake[0] = st.tcsWheelBrake[1] = st.tcsWheelBrake[2] = st.tcsWheelBrake[3] = 0;
    st.prevEffWheelSpin = 0;
    st.tcsFactor += (1.0 - st.tcsFactor) * Math.min(1, 10.0 * dt);
  }
  const throttle = rawThrottle * st.tcsFactor;

  // Shift timer & rev limiter
  if (st.shiftTimer > 0) {
    st.shiftTimer = Math.max(0, st.shiftTimer - dt);
    if (st.shiftTimer === 0) {
      if (ev && st.shiftDir < 0 && st.rpm > 4800 && throttle < 0.25) {
        ev.bovPop = true;
      }
      st.shiftDir = 0;
    }
  }
  if (st.revCutTimer > 0) st.revCutTimer = Math.max(0, st.revCutTimer - dt);

  st.manifoldThrottle += (throttle - st.manifoldThrottle) * Math.min(1, 32 * dt);

  if (st.rpm >= cp.redlineRpm && !st.revLimiterActive) {
    st.revLimiterActive = true;
    if (ev) ev.bovPop = true;
  } else if (st.revLimiterActive && st.rpm <= cp.redlineRpm - 55) {
    st.revLimiterActive = false;
  }
  const isUpshiftCut = st.shiftTimer > 0 && st.shiftDir > 0;
  const isDownshiftBlip = st.shiftTimer > 0 && st.shiftDir < 0;
  let blipThrottle = 0;
  if (isDownshiftBlip && st.rpm < st.downshiftTargetRpm) {
    const rpmGap = st.downshiftTargetRpm - st.rpm;
    blipThrottle = THREE.MathUtils.clamp(0.45 + rpmGap / 1400, 0.45, 1.0);
  }
  const fuelCut = st.revLimiterActive || isUpshiftCut;
  const effThrottle = fuelCut ? 0 : Math.max(st.manifoldThrottle, blipThrottle);

  // Physical Turbocharger & Intake Manifold Pressure (MAP)
  const P_ATM = 101.325;
  const prevMap = st.manifoldPressureKpa || P_ATM;
  const engPhysPre = getEnginePhysics(cp, st.rpm, prevMap, !fuelCut);
  const engineOmega = (st.rpm * Math.PI) / 30;
  const airFlowNorm = THREE.MathUtils.clamp((st.rpm / cp.redlineRpm) * engPhysPre.ve * (prevMap / P_ATM) * (0.20 + 0.80 * effThrottle), 0, 1.8);

  let compBoostBar = 0;
  if ((cp.maxBoostBar || 0) > 0) {
    const maxTRpm = cp.maxTurboRpm || 135000;
    const turbNorm = (st.turboRpm || 0) / maxTRpm;
    // Exhaust enthalpy depends on combustion torque + RPM (free-revving produces much less enthalpy than loaded pull!)
    const exhEnthalpy = (0.15 + 0.85 * airFlowNorm) * (0.30 + 0.70 * effThrottle) * (0.35 + 0.65 * (engPhysPre.indicatedTorque / Math.max(50, cp.displacementL * 110)));
    const wastegateOpen = THREE.MathUtils.clamp((st.boost - (cp.maxBoostBar - 0.12)) / 0.14, 0, 1);
    const turbineDrive = exhEnthalpy * (1.0 - wastegateOpen * 0.88) * 1.15;
    const compDrag = 0.08 * turbNorm + 0.85 * turbNorm * turbNorm;
    const dTurbo = ((turbineDrive - compDrag) * maxTRpm * 2.2 * (isRealMode ? setup.turboResponseMul : 1.0)) * dt;
    st.turboRpm = THREE.MathUtils.clamp((st.turboRpm || 0) + dTurbo, 8000, maxTRpm * 1.05);
    const tRatio = st.turboRpm / maxTRpm;
    compBoostBar = Math.max(0, (cp.maxBoostBar * 1.08) * Math.pow(tRatio, 1.85) - 0.04);
  } else {
    st.turboRpm = 0;
  }

  const pComp = P_ATM + compBoostBar * 100;
  const pVac = 34.0;
  const throttleArea = Math.pow(THREE.MathUtils.clamp(effThrottle, 0, 1), 0.72);
  const targetMapKpa = pVac + (pComp - pVac) * throttleArea;
  const mapTau = targetMapKpa > prevMap ? 26.0 : 34.0;
  st.manifoldPressureKpa = prevMap + (targetMapKpa - prevMap) * Math.min(1, mapTau * dt);
  st.boost = (st.manifoldPressureKpa - P_ATM) / 100;

  // Physical Blow-Off Valve (BOV) release proportional to excess pressure drop
  const bovDrop = (prevMap - st.manifoldPressureKpa);
  if (st.prevThrottle > 0.45 && throttle < 0.15 && st.boost > 0.25 && (cp.maxBoostBar || 0) > 0) {
    st.bovVentFlow = THREE.MathUtils.clamp((st.manifoldPressureKpa - P_ATM) / 100, 0.2, 1.5);
    if (ev) ev.bovRelease = true;
  } else {
    st.bovVentFlow = Math.max(0, (st.bovVentFlow || 0) - 6.0 * dt);
  }
  st.prevThrottle = throttle;

  // Engine Torque, Internal Friction, Pumping Loss & Idle Speed Control (ISC)
  const engPhys = getEnginePhysics(cp, st.rpm, st.manifoldPressureKpa, !fuelCut);
  const combustionT = engPhys.indicatedTorque * effThrottle;
  const frictionT = engPhys.frictionTorque;

  // Exhaust temperature & energy estimate (used by Digital Waveguide speed of sound!)
  const targetExhTemp = 290 + effThrottle * 420 + (st.rpm / cp.redlineRpm) * 190 + Math.max(0, st.boost) * 65;
  st.exhaustTempC = (st.exhaustTempC || 320) + (targetExhTemp - (st.exhaustTempC || 320)) * Math.min(1, 2.5 * dt);
  const exhaustEnergy = THREE.MathUtils.clamp(airFlowNorm * (0.4 + 0.6 * effThrottle), 0, 1.5);

  // Idle Speed Control (using deterministic simTime, never performance.now())
  const idleTarget = cp.idleRpm + Math.sin(st.simTime * 11.0) * 18;
  const idleSupportT = st.rpm < idleTarget ? (idleTarget - st.rpm) * 0.28 : 0;

  // Gear ratio (forward or reverse through full drivetrain!)
  const gearIdx = Math.max(0, Math.min(4, st.gear - 1));
  const absRatio = (wantReverse ? (cp.reverseRatio || 3.2) : cp.gearRatios[gearIdx]) * cp.finalDrive;
  const signedTotalRatio = wantReverse ? -absRatio : absRatio;

  // 1. Unconstrained Engine Acceleration
  const iscDrag = st.rpm > cp.idleRpm + 250 ? 0 : 0;
  const engineNetFreeT = combustionT + idleSupportT - frictionT;
  const wE_free = THREE.MathUtils.clamp(
    engineOmega + (engineNetFreeT / cp.engineInertia) * dt,
    (650 * Math.PI) / 30,
    ((cp.redlineRpm + 200) * Math.PI) / 30
  );

  // 2. Tire Forces & Unconstrained Wheel Integration (Pacejka + Friction Ellipse + ABS + 0N guard)
  let sumFx = 0;
  tel.maxLatSlipSpeed = 0;
  tel.maxLonSlipSpeed = 0;
  let sumFz = 0;
  let sumTorqueY = 0;
  let maxWheelSlipIntensity = 0;
  let avgSlipDeg = 0;
  let totalWheelFrictionPower = 0;
  const ratedLoad = staticFzTotal * 0.25;
  st.frontAlignTorque = 0;

  const wW_free = _pWWFree;
  const I_wheel_eff = _pIWheel;

  for (let i = 0; i < 4; i++) {
    const w = wOff[i];
    I_wheel_eff[i] = cp.wheelInertia + (cp.drivetrainInertia || 0.12) * driveWeight[i];

    let delta = 0;
    if (w.isFront) {
      const absS = Math.abs(st.steerAngle);
      if (absS > 0.0005) {
        const isInner = (st.steerAngle > 0 && w.isLeft) || (st.steerAngle < 0 && !w.isLeft);
        if (isRealMode) {
          const turnR = cp.wheelbase / Math.tan(absS);
          const ackIn = Math.atan(cp.wheelbase / Math.max(0.45, turnR - cp.trackWidth * 0.5));
          const ackOut = Math.atan(cp.wheelbase / (turnR + cp.trackWidth * 0.5));
          const driftBlend = THREE.MathUtils.clamp((absS - 0.26) / 0.34, 0, 1);
          delta = Math.sign(st.steerAngle) * (isInner ? THREE.MathUtils.lerp(ackIn, absS * 1.01, driftBlend * 0.65) : THREE.MathUtils.lerp(ackOut, absS * 0.99, driftBlend * 0.65));
        } else if (absS > 0.001) {
          const driftBlend = THREE.MathUtils.clamp((absS - 0.16) / 0.28, 0, 1);
          const ackIn = THREE.MathUtils.lerp(1.08, 1.01, driftBlend);
          const ackOut = THREE.MathUtils.lerp(0.94, 0.99, driftBlend);
          delta = st.steerAngle * (isInner ? ackIn : ackOut);
        }
      }
    }
    if (isRealMode) {
      let toeDeg = w.isFront ? setup.frontToeDeg : setup.rearToeDeg;
      if (!w.isFront) {
        // Multi-link passive rear toe-in under braking & lateral load (stabilizes rear under trail-braking)
        toeDeg += footBrake * 0.22 + Math.min(0.18, Math.abs(st.roll) * 2.0);
      }
      const toeRad = (toeDeg * Math.PI) / 180;
      delta += (w.isLeft ? -toeRad : toeRad); // positive toe = toe-in
    }
    st.wheelSteer[i] = delta;
    const cosD = Math.cos(delta);
    const sinD = Math.sin(delta);

    const hubVx = vLat + st.yawRate * w.z;
    const hubVz = vFwd - st.yawRate * w.x;
    const wFwd = hubVz * cosD + hubVx * sinD;
    const wLat = hubVx * cosD - hubVz * sinD;

    const lowSpdPad = Math.max(0, 1.0 - speed / 5.5);
    const vEps = 1.35 + 3.10 * lowSpdPad * lowSpdPad;
    const alpha = -Math.atan2(wLat, Math.hypot(wFwd, vEps));

    // ABS + EBD/CBC with slip ratio, wheel deceleration prediction, normal load, and mass-adaptive hydraulics
    if (!st.prevWheelOmega) st.prevWheelOmega = [st.wheelOmega[0], st.wheelOmega[1], st.wheelOmega[2], st.wheelOmega[3]];
    const wheelAlpha = (st.wheelOmega[i] - st.prevWheelOmega[i]) / Math.max(1e-4, dt);
    const steerAmt = THREE.MathUtils.clamp(Math.abs(st.steerAngle) / 0.26, 0, 1);
    const isInnerWheel = steerAmt > 0.04 && ((st.steerAngle > 0 && w.isLeft) || (st.steerAngle < 0 && !w.isLeft));
    const naturalFBias = cp.carId === 'r33'
      ? 0.58
      : THREE.MathUtils.clamp((cp.lr / Math.max(1.5, cp.wheelbase)) + 0.13, 0.62, 0.72);
    const fBias = isRealMode ? (setup.brakeBiasFrontPct / 100) : naturalFBias;
    let trailScale = 1.0;
    if (isRealMode || inp.absEnabled) {
      // EBD + Cornering Brake Control (CBC): scale rear pressure by dynamic axle load and cornering state
      const rearLoadScale = !w.isFront ? THREE.MathUtils.clamp(Fz[i] / Math.max(350, baseRearFz * 0.96), 0.34, 0.96) : 1.00;
      const innerCbc = isInnerWheel ? 0.88 : 1.0;
      const cbcScale = (w.isFront ? (1.0 - steerAmt * 0.10) : (1.0 - steerAmt * 0.34)) * innerCbc;
      trailScale = rearLoadScale * (inp.absEnabled ? cbcScale : (!w.isFront ? (1.0 - steerAmt * 0.25) : 1.0));
    }
    if (!st.absPressure) st.absPressure = [1, 1, 1, 1];
    let brakeT = footBrake * cp.brakeTorque * (w.isFront ? fBias : (1.0 - fBias)) * trailScale;
    if (st.tcsWheelBrake && st.tcsWheelBrake[i] > 0 && Fz[i] > 1e-3) {
      brakeT += st.tcsWheelBrake[i];
    }
    // Real-car 4-channel adaptive ABS: active above ~7.9 km/h (2.2 m/s) in forward or reverse braking
    const absRefV = Math.abs(wFwd);
    if (inp.absEnabled && footBrake > 0.05 && absRefV > 2.2 && Fz[i] > 1e-3) {
      const wSurfSigned = st.wheelOmega[i] * cp.wheelRadius;
      // Signed braking slip: negative when wheel is slower than ground in direction of travel
      const dirSign = Math.sign(wFwd) || 1;
      const lockRatio = ((wSurfSigned - wFwd) * dirSign) / Math.max(absRefV, 1.5);
      const tCompAbs = ctx.settings.tireCompound;
      const compAbsSlip = tCompAbs === 'semislick' ? -0.085 : (tCompAbs === 'street' ? -0.102 : -0.125);
      const baseSlip = isRealMode ? -setup.absTargetSlip : compAbsSlip;
      const slipYawGuard = (!isDriftMode && absSlipB > 0.10) ? THREE.MathUtils.clamp((absSlipB - 0.10) * 0.14, 0, 0.035) : 0;
      const targetSlip = w.isFront
        ? Math.min(-0.045, baseSlip + steerAmt * 0.032 + slipYawGuard)
        : Math.min(-0.040, Math.max(-0.082, baseSlip * 0.68) + steerAmt * 0.018 + slipYawGuard);
      const massValveScale = THREE.MathUtils.clamp(1500 / Math.max(650, cp.mass), 1.0, 2.0);
      const predictiveDump = (lockRatio < targetSlip * 0.72) && (wheelAlpha * dirSign < -42.0 * massValveScale);
      // 3-phase proportional + predictive hydraulic valve: DUMP / HOLD / BUILD
      if (lockRatio < targetSlip - 0.016) {
        const excessLock = (targetSlip - 0.016) - lockRatio;
        st.absActive[i] = true;
        st.absPressure[i] = Math.max(0.05, st.absPressure[i] - (18.0 + excessLock * 140.0) * massValveScale * dt); // DUMP
      } else if (predictiveDump) {
        st.absActive[i] = true;
        st.absPressure[i] = Math.max(0.10, st.absPressure[i] - 13.0 * massValveScale * dt); // PREDICTIVE SOFT-DUMP
      } else if (lockRatio <= targetSlip + 0.012) {
        if (st.absActive[i]) {
          // HOLD pressure in optimal peak-grip slip band
        }
      } else {
        const recMargin = Math.max(0, lockRatio - targetSlip);
        st.absPressure[i] = Math.min(1.0, st.absPressure[i] + (10.5 + recMargin * 24.0) * dt); // BUILD
        if (st.absPressure[i] > 0.96 && lockRatio > targetSlip + 0.035) st.absActive[i] = false;
      }
      // Rear-axle select-low stability: if either rear wheel enters ABS, cap the other rear wheel's pressure
      if (!w.isFront && (st.absActive[2] || st.absActive[3])) {
        const rearMinP = Math.min(st.absPressure[2], st.absPressure[3]);
        st.absPressure[i] = Math.min(st.absPressure[i], rearMinP + 0.10);
      }
      brakeT *= st.absPressure[i];
    } else {
      st.absActive[i] = false;
      st.absPressure[i] = Math.min(1.0, st.absPressure[i] + 16.0 * dt);
    }
    if (!w.isFront && st.ebrakePressure > 0.04) {
      brakeT += cp.ebrakeTorque * st.ebrakePressure;
    }
    // Brake rotor thermal & fade (>680C gradually reduces friction coefficient)
    const bT = st.brakeTemp ? st.brakeTemp[i] : 80;
    const brakeFadeMul = bT > 680 ? Math.max(0.80, 1.0 - (bT - 680) / 1100) : 1.0;
    brakeT *= brakeFadeMul;
    if (st.brakeTemp) {
      const bHeat = brakeT * Math.abs(st.wheelOmega[i]) * 0.00018 * dt;
      const bCool = (st.brakeTemp[i] - 35) * (0.04 + speed * 0.0055) * dt;
      st.brakeTemp[i] = THREE.MathUtils.clamp(st.brakeTemp[i] + bHeat - bCool, 30, 950);
    }

    // Zero-load guard: Fz <= 1e-3 produces zero tire force & zero friction power
    if (!st.wheelLonForce) st.wheelLonForce = [0, 0, 0, 0];
    if (Fz[i] <= 1e-3) {
      Fz[i] = 0;
      st.wheelLatForce[i] = 0;
      st.wheelLonForce[i] = 0;
      const prevOmega = st.wheelOmega[i];
    if (st.prevWheelOmega) st.prevWheelOmega[i] = prevOmega;
      let netFreeT = 0;
      if (brakeT > 0) {
        const brakeDir = Math.abs(prevOmega) > 0.2 ? Math.sign(prevOmega) : Math.sign(wFwd);
        netFreeT -= brakeDir * brakeT;
      }
      const nextO = prevOmega + (netFreeT / I_wheel_eff[i]) * dt;
      wW_free[i] = (brakeT > 0 && prevOmega * nextO <= 0) ? 0 : nextO;

      const coolOut = (st.tireTemp[i] - 34) * (0.045 + speed * 0.0022) * dt;
      st.tireTemp[i] = THREE.MathUtils.clamp(st.tireTemp[i] - coolOut, 30, 130);

      tel.Fz[i] = 0; tel.peakForce[i] = 0;
      tel.FLon[i] = 0; tel.FLat[i] = 0;
      tel.alphaDeg[i] = alpha * 180 / Math.PI;
      tel.kappa[i] = 0; tel.gripPct[i] = 0;
      tel.wheelFrictionPower[i] = 0;
      tel.wheelSlipSpeed[i] = 0;
      continue;
    }

    const loadRatio = Math.max(1e-4, Fz[i] / ratedLoad);
    const isOuter = (st.roll > 0 && !w.isLeft) || (st.roll < 0 && w.isLeft);
    const camberMul = w.isFront
      ? (1.0 + (isOuter ? Math.abs(delta) * 0.18 : -Math.abs(delta) * 0.04) - Math.abs(st.roll) * 0.25)
      : (1.0 - Math.abs(st.roll) * 0.45);
    if (!st.tireCoreTemp) st.tireCoreTemp = [45, 45, 45, 45];
    if (!st.brakeTemp) st.brakeTemp = [60, 60, 60, 60];
    const tEff = st.tireTemp[i] * 0.38 + st.tireCoreTemp[i] * 0.62;
    const tempGripMul = tEff < 72
      ? 0.97 + ((tEff - 30) / 42) * 0.07
      : tEff <= 108
        ? 1.04
        : Math.max(0.92, 1.04 - ((tEff - 108) / 35) * 0.12);
    let realCamberMul = camberMul;
    let pressureMu = 1.0;
    let pressureStiff = 1.0;
    if (isRealMode) {
      const statCamRad = ((w.isFront ? setup.frontCamberDeg : setup.rearCamberDeg) * Math.PI) / 180;
      const casterCam = w.isFront ? (isOuter ? -Math.abs(delta) * 0.22 : Math.abs(delta) * 0.08) : 0;
      const dynCamRad = statCamRad + (isOuter ? Math.abs(st.roll) * 0.55 : -Math.abs(st.roll) * 0.45) + casterCam;
      const camOpt = isOuter ? -0.045 : 0.0;
      realCamberMul = THREE.MathUtils.clamp(1.04 - Math.abs(dynCamRad - camOpt) * 0.85, 0.84, 1.06);
      const pNorm = (setup.tirePressureKpa - 220) / 80; // 220 kPa optimal
      pressureMu = THREE.MathUtils.clamp(1.0 - 0.07 * pNorm * pNorm, 0.86, 1.0);
      pressureStiff = THREE.MathUtils.clamp(1.0 + 0.14 * pNorm, 0.82, 1.16);
    }
    // Wet grip falls with vehicle speed. Test contexts are dry unless explicitly configured.
    const rainFactor = wld.wet ? (0.83 - Math.min(0.16, speed * .0027)) : 1;
    const surfMu = (st.wheelSurfaceMu ? (st.wheelSurfaceMu[i] || 1.0) : 1.0) * rainFactor;
    const mu = tire.D_mu * surfMu * (isRealMode ? setup.tireMuMul * pressureMu : 1.0) * Math.pow(loadRatio, -tire.loadExp) * (w.isFront ? 1.0 : tire.rearGripMul) * realCamberMul * tempGripMul;
    const peakForce = mu * Fz[i];

    const wheelSurfSpeed = st.wheelOmega[i] * cp.wheelRadius;
    const denom = Math.max(Math.abs(wFwd), Math.abs(wheelSurfSpeed), 2.0 + 2.8 * lowSpdPad);
    const kappa = THREE.MathUtils.clamp((wheelSurfSpeed - wFwd) / denom, -1.2, 1.2);

    const stiffScale = isRealMode ? (setup.tireStiffMul * pressureStiff) : 1.0;
    const F_lon_pure = pacejka(kappa, tire.B_lon * stiffScale, tire.C_lon, peakForce, tire.E_lon);
    const absAlpha = Math.abs(alpha);
    const slideFalloff = absAlpha > 0.35 ? (1.0 - 0.24 * THREE.MathUtils.clamp((absAlpha - 0.35) / 1.0, 0, 1)) : 1.0;
    const F_lat_pure = pacejka(alpha, tire.B_lat * stiffScale, tire.C_lat, peakForce * slideFalloff, tire.E_lat);

    const lonUtilization = peakForce > 1e-6 ? THREE.MathUtils.clamp(Math.abs(F_lon_pure) / peakForce, 0, 1) : 0;
    let F_lon, F_lat_target;
    if (isRealMode) {
      // Pacejka G_yk combined-slip model: braking slip softens front turn-in stiffness naturally (prevents snap oversteer)
      // while preserving rear lateral stability under moderate trail-braking
      const sinA = Math.sin(alpha);
      const sigma = Math.hypot(kappa, sinA);
      const bodySlipMag = speed > 3.0 ? Math.abs(Math.atan2(vLat, Math.max(2.0, Math.abs(vFwd)))) : 0;
      const brakeYawGuard = (footBrake > 0.15 && !handBrake)
        ? THREE.MathUtils.clamp((bodySlipMag - 0.28) / 0.20, 0, 1) * 0.45
        : 0;
      const g_yk = w.isFront
        ? (1.0 / (1.0 + Math.pow(Math.abs(kappa) / 0.20, 2.0) * 0.10 + brakeYawGuard))
        : (1.0 / (1.0 + Math.pow(Math.abs(kappa) / 0.26, 2.0) * 0.09));
      const F_lat_atten = F_lat_pure * g_yk;
      F_lon = F_lon_pure;
      F_lat_target = F_lat_atten;
      if (sigma > 1e-5 && peakForce > 1e-6) {
        const uMag = Math.hypot(F_lon_pure / peakForce, F_lat_atten / peakForce);
        if (uMag > 1e-6) {
          const ellipScale = uMag > 1.0 ? (1.0 / uMag) : 1.0;
          const F_ell_lon = F_lon_pure * ellipScale;
          const F_ell_lat = F_lat_atten * ellipScale;
          const F_comb_lon = Math.sign(kappa) * peakForce * (Math.abs(kappa) / sigma);
          const F_comb_lat = Math.sign(alpha) * peakForce * (Math.abs(sinA) / sigma);
          const blendComb = THREE.MathUtils.clamp((uMag - 0.88) / 0.45, 0, 1) * 0.18;
          F_lon = F_ell_lon + (F_comb_lon - F_ell_lon) * blendComb;
          F_lat_target = F_ell_lat + (F_comb_lat - F_ell_lat) * blendComb;
        }
      }
    } else if (isDriftMode) {
      // True isotropic friction circle in Drift Mode:
      // High lateral slip shares the tire grip budget with longitudinal force, so tires spin up & RPM climbs naturally when sideways!
      const sinA = Math.sin(alpha);
      const sigma = Math.hypot(kappa, sinA);
      const uMag = peakForce > 1e-6 ? Math.hypot(F_lon_pure / peakForce, F_lat_pure / peakForce) : 0;
      const ellipScale = uMag > 1.0 ? (1.0 / uMag) : 1.0;
      F_lon = F_lon_pure * ellipScale;
      F_lat_target = F_lat_pure * ellipScale;
      if (sigma > 1e-4 && uMag > 1.0 && peakForce > 1e-6) {
        const F_comb_lon = Math.sign(kappa) * peakForce * (Math.abs(kappa) / sigma);
        const F_comb_lat = Math.sign(alpha) * peakForce * (Math.abs(sinA) / sigma);
        const blendComb = THREE.MathUtils.clamp((uMag - 1.0) / 0.5, 0, 1) * 0.45;
        F_lon += (F_comb_lon - F_lon) * blendComb;
        F_lat_target += (F_comb_lat - F_lat_target) * blendComb;
      }
    } else {
      const latEllipseBudget = peakForce * Math.sqrt(Math.max(0, 1.0 - lonUtilization * lonUtilization));
      F_lon = Math.sign(F_lon_pure) * Math.min(Math.abs(F_lon_pure), peakForce);
      F_lat_target = Math.sign(F_lat_pure) * Math.min(Math.abs(F_lat_pure), latEllipseBudget);
    }

    if (!w.isFront && st.ebrakePressure > 0.25 && Math.abs(kappa) > 0.45) {
      const vHubMag = Math.hypot(wFwd, wLat);
      if (vHubMag > 0.8) {
        const lockBlend = THREE.MathUtils.clamp((Math.abs(kappa) - 0.45) / 0.45, 0, 1) * st.ebrakePressure;
        const slideForce = peakForce * 0.72;
        const F_lon_slide = -slideForce * (wFwd / vHubMag);
        const F_lat_slide = -slideForce * (wLat / vHubMag);
        F_lon = F_lon + (F_lon_slide - F_lon) * lockBlend;
        F_lat_target = F_lat_target + (F_lat_slide - F_lat_target) * lockBlend;
      }
    }

    const lonRelaxRate = Math.min(1, (Math.max(3.5, Math.abs(wFwd)) / 0.12) * dt);
    st.wheelLonForce[i] += (F_lon - st.wheelLonForce[i]) * lonRelaxRate;
    F_lon = st.wheelLonForce[i];
    const relaxRate = Math.min(1, (Math.max(3.0, Math.abs(wFwd)) / 0.28) * dt);
    st.wheelLatForce[i] += (F_lat_target - st.wheelLatForce[i]) * relaxRate;
    let F_lat = st.wheelLatForce[i];
    const fMag = Math.hypot(F_lon, F_lat);
    if (fMag > peakForce && fMag > 1e-6) {
      const fScale = peakForce / fMag;
      F_lon *= fScale;
      F_lat *= fScale;
      st.wheelLonForce[i] = F_lon;
      st.wheelLatForce[i] = F_lat;
    }

    if (w.isFront) {
      const trail = 0.042 * (1.0 - THREE.MathUtils.clamp(Math.abs(alpha) / 0.35, 0, 0.7));
      st.frontAlignTorque += F_lat * trail;
    }

    // Tire contact-patch slip velocity & dissipated friction power (>= 0)
    const vSlipLon = wheelSurfSpeed - wFwd;
    const vSlipLat = -wLat;
    const pDiss = Math.max(0, F_lon * vSlipLon + F_lat * (-wLat) * -1); // F_lon*vSlipLon - F_lat*wLat (both oppose slip)
    const pDissClean = Math.max(0, F_lon * vSlipLon - F_lat * wLat);
    totalWheelFrictionPower += pDissClean;
    tel.wheelFrictionPower[i] = pDissClean;
    tel.wheelSlipSpeed[i] = Math.hypot(vSlipLon, wLat);
    if (Math.abs(wLat) > (tel.maxLatSlipSpeed || 0)) tel.maxLatSlipSpeed = Math.abs(wLat);
    if (Math.abs(vSlipLon) > (tel.maxLonSlipSpeed || 0)) tel.maxLonSlipSpeed = Math.abs(vSlipLon);

    // Semi-implicit tire reaction integration on wheel i
    const reactionT = F_lon * cp.wheelRadius;
    let netWheelT = -reactionT;
    const prevOmega = st.wheelOmega[i];
    if (brakeT > 0) {
      const brakeDir = Math.abs(prevOmega) > 0.2 ? Math.sign(prevOmega) : Math.sign(wFwd);
      netWheelT -= brakeDir * brakeT;
    }
    const kLong = (cp.wheelRadius * cp.wheelRadius * tire.B_lon * tire.C_lon * peakForce) / denom;
    const kEff = kLong * Math.max(0.15, 1.0 - lonUtilization);
    const Iw = I_wheel_eff[i];
    const dOmega = ((netWheelT / Iw) * dt) / (1 + (dt * kEff) / Iw);
    const nextOmega = prevOmega + dOmega;
    wW_free[i] = (brakeT > 0 && prevOmega * nextOmega <= 0) ? 0 : nextOmega;

    const lowSpdScrubScale = wantReverse
      ? (speed < 10.0 ? 0.35 : 1.0)
      : THREE.MathUtils.clamp((speed - 1.5) / 8.5, 0.18, 1.0);
    const fLocalZ = F_lon * cosD - F_lat * sinD * lowSpdScrubScale;
    const fLocalX = F_lon * sinD + F_lat * cosD;

    sumFz += fLocalZ;
    sumFx += fLocalX;
    sumTorqueY += w.z * fLocalX - w.x * fLocalZ;

    const slipDeg = Math.abs(alpha * 180 / Math.PI);
    avgSlipDeg += slipDeg * 0.25;
    const slipIntensity = THREE.MathUtils.clamp(
      (Math.abs(kappa) * 0.8 + Math.max(0, slipDeg - 8) / 28) * (speed > 2.5 || Math.abs(wheelSurfSpeed) > 6 ? 1 : 0),
      0, 1
    );
    if (slipIntensity > maxWheelSlipIntensity) maxWheelSlipIntensity = slipIntensity;

    const slipWork = (Math.abs(kappa) * 2.2 + Math.min(1.5, Math.abs(alpha) * 2.4)) * (speed > 2.0 ? 1 : 0);
    const surfHeatIn = slipWork * loadRatio * 10.5 * dt;
    const surfToCore = (st.tireTemp[i] - st.tireCoreTemp[i]) * 0.22 * dt;
    // Extra heat loss to the road and air as the tread overheats.
    const excessHeat = Math.max(0, st.tireTemp[i] - 95);
    const surfCool = ((st.tireTemp[i] - 34) * (0.065 + speed * 0.0030 + (wld.wet ? .045 : 0)) + .017 * excessHeat * excessHeat) * dt;
    st.tireTemp[i] = THREE.MathUtils.clamp(st.tireTemp[i] + surfHeatIn - surfToCore - surfCool, 30, 138);
    const coreCool = (st.tireCoreTemp[i] - 34) * (0.012 + speed * 0.0006) * dt;
    st.tireCoreTemp[i] = THREE.MathUtils.clamp(st.tireCoreTemp[i] + surfToCore * 0.45 - coreCool, 30, 122);

    tel.Fz[i] = Fz[i];
    tel.peakForce[i] = peakForce;
    tel.FLon[i] = F_lon;
    tel.FLat[i] = F_lat;
    tel.alphaDeg[i] = alpha * 180 / Math.PI;
    tel.kappa[i] = kappa;
    tel.gripPct[i] = peakForce > 1e-6 ? Math.min(100, Math.round((Math.hypot(F_lon, F_lat) / peakForce) * 100)) : 0;

    if (ev) {
      const isRearLocked = !w.isFront && st.ebrakePressure > 0.35 && speed > 3.0 && Math.abs(st.wheelOmega[i]) < 2.0;
      if ((isRearLocked && Math.random() < 0.22) || (slipIntensity > 0.38 && Math.random() < 0.11)) {
        const wxWorld = st.x + w.x * cosY + w.z * sinY;
        const wzWorld = st.z - w.x * sinY + w.z * cosY;
        if (true) {
          const wheelSurfaceVel = st.wheelOmega[i] * cp.wheelRadius;
          const spinExcess = Math.max(0, wheelSurfaceVel - vFwd);
          const ejectBack = Math.min(9.0, spinExcess * 0.28 + 1.2);
          const ejectVx = st.vx * 0.34 - sinY * ejectBack;
          const ejectVz = st.vz * 0.34 - cosY * ejectBack;
          if (ev.smokeList) {
            let slot = ev.smokeList[ev.smokeCount];
            if (!slot) { slot = {}; ev.smokeList[ev.smokeCount] = slot; }
            slot.x = wxWorld; slot.y = st.y + 0.14; slot.z = wzWorld;
            slot.intensity = isRearLocked ? Math.max(0.75, slipIntensity) : slipIntensity;
            slot.vx = ejectVx; slot.vz = ejectVz; slot.groundY = st.y; slot.temp = st.tireTemp[i];
            ev.smokeCount++;
          }
        }
      }
      if (isRearLocked || slipIntensity > 0.38) {
        if (ev.skidList) {
          const wxSkid = st.x + w.x * cosY + w.z * sinY;
          const wzSkid = st.z - w.x * sinY + w.z * cosY;
          let sSlot = ev.skidList[ev.skidCount];
          if (!sSlot) { sSlot = {}; ev.skidList[ev.skidCount] = sSlot; }
          sSlot.wheelIdx = i; sSlot.x = wxSkid; sSlot.y = st.y; sSlot.z = wzSkid;
          sSlot.yaw = st.yaw + delta; sSlot.pitch = st.roadPitch; sSlot.roll = st.roadRoll;
          ev.skidCount++;
        }
      } else if (ev.skidResetMask !== undefined) {
        ev.skidResetMask |= (1 << i);
      }
    }
  }

  // 3. Coupled 4-State Impulse Clutch + Reflected Drivetrain Inertia
  const ebrakeDisengage = (inp.ebrakeAutoClutch !== false) && st.ebrakePressure > 0.25;
  const clutchTarget = (inp.clutch || ebrakeDisengage || st.shiftTimer > 0) ? 0 : 1;
  st.clutchBlend += (clutchTarget - st.clutchBlend) * Math.min(1, (isRealMode ? 7.5 : 14.0) * dt);

  const idleOmega = (cp.idleRpm * Math.PI) / 30;
  let drivetrainOmega_free = 0;
  let invITransRef = 0;
  for (let i = 0; i < 4; i++) {
    if (driveWeight[i] > 0) {
      drivetrainOmega_free += driveWeight[i] * wW_free[i];
      invITransRef += (driveWeight[i] * driveWeight[i]) / I_wheel_eff[i];
    }
  }
  invITransRef *= absRatio * absRatio;
  const I_trans_ref = invITransRef > 1e-9 ? (1.0 / invITransRef) : 1e6;
  const wIn_free = drivetrainOmega_free * signedTotalRatio;

  let rawClutchEngage = 0;
  let torqueConvMul = 1.0;
  if (!inp.clutch && st.shiftTimer <= 0 && !ebrakeDisengage) {
    if (throttle > 0.02) {
      rawClutchEngage = (isRealMode
        ? THREE.MathUtils.clamp(throttle * 0.32 + speed * 0.14, 0.06, 1.0)
        : THREE.MathUtils.clamp(0.55 + speed * 0.16, 0.55, 1.0)) * st.clutchBlend;
    } else if (Math.abs(wIn_free) > idleOmega * 1.05) {
      rawClutchEngage = THREE.MathUtils.clamp((Math.abs(wIn_free) - idleOmega * 1.05) / (idleOmega * 0.45), 0.0, 1.0) * st.clutchBlend;
    }
    // AT Torque Converter fluid coupling: prevents RPM bog below stall speed and multiplies torque smoothly
    if (!inp.manualTrans && throttle > 0.02) {
      const stallOmega = ((cp.atStallRpm || 2800) * Math.PI) / 30;
      if (Math.abs(wIn_free) < stallOmega && wE_free > Math.abs(wIn_free)) {
        const stallRatio = THREE.MathUtils.clamp(Math.abs(wIn_free) / Math.max(1, stallOmega), 0, 1);
        rawClutchEngage = Math.min(rawClutchEngage, 0.28 + 0.52 * stallRatio);
        torqueConvMul = 1.0 + 0.42 * (1.0 - stallRatio);
      }
    }
  }
  // Hydraulic clutch pedal take-up smoothing (disengages fast, re-engages smoothly to prevent instantaneous crank-speed shock)
  if (st.smoothClutchEngage === undefined) st.smoothClutchEngage = rawClutchEngage;
  const engageRate = rawClutchEngage < st.smoothClutchEngage ? 44.0 : (isDriftMode ? (throttle > 0.35 ? 10.5 : 14.5) : 19.5);
  st.smoothClutchEngage += (rawClutchEngage - st.smoothClutchEngage) * Math.min(1, engageRate * dt);
  const clutchEngage = st.smoothClutchEngage;

  const I_eff = (cp.engineInertia * I_trans_ref) / (cp.engineInertia + I_trans_ref);
  const J_lock = I_eff * (wE_free - wIn_free);
  const maxClutchT = (cp.clutchMaxTorque || 980) * torqueConvMul;
  const J_max = clutchEngage * maxClutchT * dt;

  let J_clutch = 0;
  if (clutchEngage < 0.02) {
    st.clutchState = 'DISENGAGED';
    J_clutch = 0;
  } else if (clutchEngage < 0.98) {
    st.clutchState = 'SLIPPING';
    J_clutch = THREE.MathUtils.clamp(J_lock, -J_max, J_max);
  } else if (Math.abs(J_lock) <= J_max) {
    st.clutchState = 'LOCKED';
    J_clutch = J_lock;
  } else {
    st.clutchState = 'CAPACITY_SLIP';
    J_clutch = Math.sign(J_lock) * J_max * 0.88; // kinetic friction < static friction
  }

  const wE_new = THREE.MathUtils.clamp(
    wE_free - J_clutch / cp.engineInertia,
    (650 * Math.PI) / 30,
    ((cp.redlineRpm + 200) * Math.PI) / 30
  );
  st.rpm = (wE_new * 30) / Math.PI;
  const clutchTorque = J_clutch / dt;
  const transmittedAxleTorque = clutchTorque * torqueConvMul * signedTotalRatio;

  for (let i = 0; i < 4; i++) {
    let wNew = wW_free[i];
    if (driveWeight[i] > 0) {
      wNew += (J_clutch * signedTotalRatio * driveWeight[i]) / I_wheel_eff[i];
    }
    if (ctx.extraWheelTorque && ctx.extraWheelTorque[i]) {
      wNew += (ctx.extraWheelTorque[i] / I_wheel_eff[i]) * dt;
    }
    st.wheelOmega[i] = wNew;
    tel.driveT[i] = driveWeight[i] * transmittedAxleTorque + (ctx.extraWheelTorque ? (ctx.extraWheelTorque[i] || 0) : 0);
  }

  // 4. Mechanical 1.5-Way LSD (Existing unified vs Real separated Front/Rear per-axle torque)
  const lsdBiasTorque = _pLsdBiasTorque; lsdBiasTorque.fill(0);
  const applyAxleLsd = (iL, iR, capLsdT) => {
    const IL = I_wheel_eff[iL], IR = I_wheel_eff[iR];
    const I_lsd_eff = (IL * IR) / (IL + IR);
    const dW = st.wheelOmega[iL] - st.wheelOmega[iR];
    const J_lsd_lock = I_lsd_eff * dW;
    const J_lsd_max = capLsdT * dt;
    let J_lsd = 0;
    if (Math.abs(J_lsd_lock) <= J_lsd_max) J_lsd = J_lsd_lock;
    else J_lsd = Math.sign(J_lsd_lock) * J_lsd_max * 0.90;
    st.wheelOmega[iL] -= J_lsd / IL;
    st.wheelOmega[iR] += J_lsd / IR;
    const tLsd = J_lsd / dt;
    lsdBiasTorque[iL] = -tLsd;
    lsdBiasTorque[iR] =  tLsd;
  };
  const isAccelLsd = clutchTorque > 10 && throttle > 0.05;
  if (isRealMode) {
    // 4a. ATTESA E-TS Wet Multi-Plate Center Transfer Clutch (7 drive / 12 driven plates)
    // Physically transfers torque from faster-spinning rear propeller shaft to front propeller shaft
    if (drivetrain === 'awd' && !handBrake && etsLinePsi > 1) {
      const I_F = I_wheel_eff[0] + I_wheel_eff[1];
      const I_R = I_wheel_eff[2] + I_wheel_eff[3];
      const I_center_eff = (I_F * I_R) / (I_F + I_R);
      const wF_avg = 0.5 * (st.wheelOmega[0] + st.wheelOmega[1]);
      const wR_avg = 0.5 * (st.wheelOmega[2] + st.wheelOmega[3]);
      const dW_center = wR_avg - wF_avg;
      const capCenterT = (etsLinePsi / 250) * 1450 * setup.awdTransferGain * (dW_center >= 0 ? 1.0 : 0.20);
      const J_ets_lock = I_center_eff * dW_center;
      const J_ets_max = capCenterT * dt;
      const J_ets = Math.abs(J_ets_lock) <= J_ets_max ? J_ets_lock : Math.sign(J_ets_lock) * J_ets_max * 0.92;
      // Conserve angular momentum between rear & front axles
      st.wheelOmega[2] -= (0.5 * J_ets) / I_wheel_eff[2];
      st.wheelOmega[3] -= (0.5 * J_ets) / I_wheel_eff[3];
      st.wheelOmega[0] += (0.5 * J_ets) / I_wheel_eff[0];
      st.wheelOmega[1] += (0.5 * J_ets) / I_wheel_eff[1];
    }
    const ramp = isAccelLsd ? setup.lsdAccelRamp : setup.lsdDecelRamp;
    if ((drivetrain === 'rwd' || drivetrain === 'awd') && !handBrake && setup.rearLsdLockPct > 0) {
      const rf = setup.rearLsdLockPct / 100;
      const rAxT = (driveWeight[2] + driveWeight[3]) * transmittedAxleTorque;
      // E-TS PRO Active LSD adds hydraulically modulated rear locking torque under power
      const aLsdAddT = drivetrain === 'awd' ? (etsActiveLsdPsi / 220) * 320 : 0;
      applyAxleLsd(2, 3, rf * setup.lsdPreloadNm + rf * ramp * Math.abs(rAxT) + aLsdAddT);
    }
    if ((drivetrain === 'fwd' || drivetrain === 'awd') && setup.frontLsdLockPct > 0) {
      const ff = setup.frontLsdLockPct / 100;
      const fAxT = (driveWeight[0] + driveWeight[1]) * transmittedAxleTorque;
      applyAxleLsd(0, 1, ff * (setup.lsdPreloadNm * 0.30) + ff * (ramp * 0.45) * Math.abs(fAxT));
    }
  } else {
    if (drivetrain === 'awd' && !handBrake) {
      const I_F = I_wheel_eff[0] + I_wheel_eff[1];
      const I_R = I_wheel_eff[2] + I_wheel_eff[3];
      const I_center_eff = (I_F * I_R) / (I_F + I_R);
      const dW_center = 0.5 * (st.wheelOmega[2] + st.wheelOmega[3]) - 0.5 * (st.wheelOmega[0] + st.wheelOmega[1]);
      const J_c = THREE.MathUtils.clamp(I_center_eff * dW_center, -650 * dt, 650 * dt);
      st.wheelOmega[2] -= (0.5 * J_c) / I_wheel_eff[2];
      st.wheelOmega[3] -= (0.5 * J_c) / I_wheel_eff[3];
      st.wheelOmega[0] += (0.5 * J_c) / I_wheel_eff[0];
      st.wheelOmega[1] += (0.5 * J_c) / I_wheel_eff[1];
    }
    const lsdLockPct = inp.lsdLockPct || 0;
    if (lsdLockPct > 0) {
      const lockFrac = lsdLockPct / 100;
      const rampScale = isAccelLsd ? 0.65 : 0.28;
      const capLsdT = lockFrac * 65 + lockFrac * rampScale * Math.abs(transmittedAxleTorque);
      if ((drivetrain === 'rwd' || drivetrain === 'awd') && !handBrake) applyAxleLsd(2, 3, capLsdT);
      if (drivetrain === 'fwd' || drivetrain === 'awd') applyAxleLsd(0, 1, capLsdT);
    }
  }
  for (let i = 0; i < 4; i++) {
    st.wheelOmega[i] = THREE.MathUtils.clamp(st.wheelOmega[i], -95, 320);
    st.wheelSpin[i] += st.wheelOmega[i] * dt;
    tel.lsdBiasTorque[i] = lsdBiasTorque[i];
  }

  // Aerodynamic drag & physical rolling resistance
  const inducedDragAdd = isRealMode ? Math.max(0, (setup.aeroDownforceMul - 1.0) * 0.035) : 0;
  const aeroDragEff = (cp.aeroDrag + inducedDragAdd) * (isRealMode ? setup.aeroDragMul : 1.0) * (wld.slipstreamDragFactor || 1.0);
  const rollRes = cp.rollingRes * cp.mass * 9.81;
  const dragZ = -vFwd * Math.abs(vFwd) * aeroDragEff - Math.sign(vFwd) * Math.min(rollRes, Math.abs(vFwd) * 400);
  const dragX = -vLat * Math.abs(vLat) * aeroDragEff * 0.5;
  sumFz += dragZ;
  sumFx += dragX;

  if (speed < 0.8 && throttle < 0.05 && !wantReverse && (Math.abs(st.roadSlopeSin || 0) < 0.01 || footBrake > 0.05 || handBrake > 0)) {
    st.vx *= 0.85;
    st.vz *= 0.85;
    st.yawRate *= 0.8;
    for (let i = 0; i < 4; i++) st.wheelOmega[i] *= 0.82;
  }

  const az = sumFz / cp.mass;
  const ax = sumFx / cp.mass;
  st.axLocal += (ax - st.axLocal) * Math.min(1, 24 * dt);
  st.azLocal += (az - st.azLocal) * Math.min(1, 24 * dt);

  const worldAx = ax * cosY + az * sinY;
  const worldAz = -ax * sinY + az * cosY;

  st.vx += worldAx * dt;
  st.vz += worldAz * dt;
  st.yawRate += (sumTorqueY / cp.Iz) * dt;
  // Semi-implicit low-speed tire contact-patch stabilization (only below 2.4 m/s so mid-speed drifts never stop abruptly)
  if (speed < 2.4 && !handBrake) {
    const lowSpdRatio = THREE.MathUtils.clamp(1.0 - speed / 2.4, 0, 1);
    const vLatPost = st.vx * cosY - st.vz * sinY;
    const vFwdPost = st.vx * sinY + st.vz * cosY;
    const latDamp = 1.0 / (1.0 + dt * (3.5 + 10.0 * lowSpdRatio) * lowSpdRatio);
    const activeSteerRelief = (Math.abs(st.steerAngle) > 0.04 || throttle > 0.08) ? 0.12 : 1.0;
    const yawDamp = 1.0 / (1.0 + dt * (9.5 + 18.0 * lowSpdRatio) * lowSpdRatio * activeSteerRelief);
    const vLatStab = vLatPost * latDamp;
    st.vx = vFwdPost * sinY + vLatStab * cosY;
    st.vz = vFwdPost * cosY - vLatStab * sinY;
    st.yawRate *= yawDamp;
  }
  // Rolling start: autopilot drives car smoothly during intro/countdown (no freeze)
  st.x += st.vx * dt;
  st.z += st.vz * dt;
  if (wld.activeWorld !== 'nring') {
    st.yawRate *= Math.pow(0.97, dt * 60 * (isRealMode ? 0.35 : 0.45));
  }
  st.yaw += st.yawRate * dt;

  // Container & Arena Collision (Front/Rear 2-Circle vs OBB/AABB + Spatial Hash Grid)
  if (wld.activeWorld === 'docks' && wld.colliders && wld.colliders.length > 0) {
    const cIdD = cp.carId || 'r33';
    const cRadD = cIdD === 'kei' ? 0.74 : (cIdD === 'r33' ? cp.trackWidth/2 + .1375 : 0.86);
    const cOffD = cIdD === 'kei' ? 0.96 : (cIdD === 'r33' ? 2.33 - cRadD : 1.32);
    const COLLIDE_CIRCLES = _pCollideCircles;
    COLLIDE_CIRCLES[0].off = cOffD;  COLLIDE_CIRCLES[0].r = cRadD;
    COLLIDE_CIRCLES[1].off = 0.0;    COLLIDE_CIRCLES[1].r = cRadD;
    COLLIDE_CIRCLES[2].off = -cOffD; COLLIDE_CIRCLES[2].r = cRadD;
    const grid = wld.colliderGrid;
    const bucket = grid ? grid.get(`${Math.floor(st.x / COLLIDER_CELL)},${Math.floor(st.z / COLLIDER_CELL)}`) : null;
    const count = bucket ? bucket.length : (grid ? 0 : wld.colliders.length);
    for (let bi = 0; bi < count; bi++) {
      const c = bucket ? bucket[bi] : bi;
      const box = wld.colliders[c];
      if (st.x + 2.4 < box.minX || st.x - 2.4 > box.maxX || st.z + 2.4 < box.minZ || st.z - 2.4 > box.maxZ) continue;
      let bestPen = 0, bestNx = 0, bestNz = 0, bestOff = 0;
      for (let k = 0; k < 3; k++) {
        const cc = COLLIDE_CIRCLES[k];
        const px = st.x + sinY * cc.off;
        const pz = st.z + cosY * cc.off;
        let nx = 0, nz = 0, pen = 0;
        if (box.hw !== undefined) {
          const dxW = px - box.x, dzW = pz - box.z;
          const lx = dxW * box.cos - dzW * box.sin;
          const lz = dxW * box.sin + dzW * box.cos;
          const clx = THREE.MathUtils.clamp(lx, -box.hw, box.hw);
          const clz = THREE.MathUtils.clamp(lz, -box.hd, box.hd);
          const dlx = lx - clx, dlz = lz - clz;
          const d2 = dlx * dlx + dlz * dlz;
          if (d2 < 1e-9) {
            const penX = box.hw - Math.abs(lx);
            const penZ = box.hd - Math.abs(lz);
            let lnx = 0, lnz = 0;
            if (penX < penZ) { lnx = lx >= 0 ? 1 : -1; pen = penX + cc.r; }
            else { lnz = lz >= 0 ? 1 : -1; pen = penZ + cc.r; }
            nx = lnx * box.cos + lnz * box.sin;
            nz = -lnx * box.sin + lnz * box.cos;
          } else if (d2 < cc.r * cc.r) {
            const d = Math.sqrt(d2);
            const lnx = dlx / d, lnz = dlz / d;
            nx = lnx * box.cos + lnz * box.sin;
            nz = -lnx * box.sin + lnz * box.cos;
            pen = cc.r - d;
          }
        } else {
          const cx = THREE.MathUtils.clamp(px, box.minX, box.maxX);
          const cz = THREE.MathUtils.clamp(pz, box.minZ, box.maxZ);
          const dx = px - cx, dz = pz - cz;
          const d2 = dx * dx + dz * dz;
          if (d2 < 1e-9) {
            const penLeft = px - box.minX, penRight = box.maxX - px;
            const penTop = pz - box.minZ, penBot = box.maxZ - pz;
            const minPen = Math.min(penLeft, penRight, penTop, penBot);
            if (minPen === penLeft) { nx = -1; nz = 0; }
            else if (minPen === penRight) { nx = 1; nz = 0; }
            else if (minPen === penTop) { nx = 0; nz = -1; }
            else { nx = 0; nz = 1; }
            pen = minPen + cc.r;
          } else if (d2 < cc.r * cc.r) {
            const d = Math.sqrt(d2);
            nx = dx / d; nz = dz / d; pen = cc.r - d;
          }
        }
        if (pen > bestPen) { bestPen = pen; bestNx = nx; bestNz = nz; bestOff = cc.off; }
      }
      if (bestPen > 0) {
        st.x += bestNx * (bestPen + 0.003);
        st.z += bestNz * (bestPen + 0.003);
        const vn = st.vx * bestNx + st.vz * bestNz;
        if (vn < 0) {
          if (ev) ev.impactStrength = Math.max(ev.impactStrength, (-vn) / 14);
          const vtX = st.vx - vn * bestNx;
          const vtZ = st.vz - vn * bestNz;
          const rest = (-vn) > 2.5 ? 0.16 : 0.04;
          const bounce = (-vn) * rest;
          st.vx = vtX * 0.965 + bestNx * bounce;
          st.vz = vtZ * 0.965 + bestNz * bounce;
          if ((-vn) > 1.2) {
            const torqueArm = (sinY * bestNz - cosY * bestNx) * bestOff;
            st.yawRate = THREE.MathUtils.clamp(st.yawRate * 0.85 + torqueArm * (-vn) * 0.045, -2.2, 2.2);
          }
        }
      }
    }
  }

  // 4-Corner Oriented Car-Body Guardrail Solver (low-friction tangential glide + corner yaw alignment)
  const resolveTrackGuardrail = (cx, cz, nxU, nzU, latDist, wallLat, bankAngle) => {
    const cIdG = cp.carId || 'r33';
    const halfW = cIdG === 'kei' ? 0.74 : (cIdG === 'r33' ? cp.trackWidth/2 + .1375 : 0.86);
    const halfL = cIdG === 'kei' ? 1.70 : (cIdG === 'r33' ? 2.33 : 2.18);
    let worstPen = 0;
    let worstSign = 0;
    let worstCornerZ = 0;
    for (let sx = -1; sx <= 1; sx += 2) {
      for (let sz = -1; sz <= 1; sz += 2) {
        const lx = sx * halfW;
        const lz = sz * halfL;
        const wxOff = lx * cosY + lz * sinY;
        const wzOff = -lx * sinY + lz * cosY;
        const cLat = latDist + wxOff * nxU + wzOff * nzU;
        const pen = Math.abs(cLat) - wallLat;
        if (pen > worstPen) {
          worstPen = pen;
          worstSign = Math.sign(cLat);
          worstCornerZ = lz;
        }
      }
    }
    if (worstPen > 0) {
      const wNx = nxU * worstSign;
      const wNz = nzU * worstSign;
      st.x -= wNx * (worstPen + 0.003);
      st.z -= wNz * (worstPen + 0.003);
      const vn = st.vx * wNx + st.vz * wNz;
      const fwdDotWall = sinY * wNx + cosY * wNz; // > 0 means nose points INTO wall
      const wallSide = wNx * cosY - wNz * sinY;   // > 0 means wall is on car's +x (left) side
      const awayYawSign = -(Math.sign(wallSide) || 1);
      if (vn > 0) {
        if (ev) ev.impactStrength = Math.max(ev.impactStrength, vn / 14);
        const vtX = st.vx - vn * wNx;
        const vtZ = st.vz - vn * wNz;
        const vtMag = Math.hypot(vtX, vtZ);
        const fricLoss = Math.min(0.003, 0.0005 + 0.002 * (vn / Math.max(5.0, vtMag)));
        const keep = 1.0 - fricLoss;
        // Pure physical restitution: gentle glide at low vn, natural damped bounce on hard crashes (no sudden launch!)
        const rest = vn > 2.8 ? 0.18 : 0.04;
        const bounce = vn * rest;
        st.vx = vtX * keep - wNx * bounce;
        st.vz = vtZ * keep - wNz * bounce;
        if (vn > 3.5 && typeof emitSparks === 'function') {
          emitSparks(st.x + wNx * halfW, st.y + 0.35, st.z + wNz * halfW, Math.min(10, Math.floor(vn * 0.8)), st.vx, st.vz);
        }
        // Align nose smoothly toward wall-parallel without violent spin-out (capped yawRate)
        if (Math.abs(wallSide) > 0.08 && st.yawRate * awayYawSign < 0) {
          st.yawRate *= (1 - Math.min(0.45, 16 * dt));
        }
        if (vn > 1.2 && Math.abs(fwdDotWall) > 0.10 && Math.abs(wallSide) > 0.08) {
          const alignDir = fwdDotWall > 0 ? awayYawSign : -awayYawSign;
          const kick = THREE.MathUtils.clamp(vn * 0.032 * Math.abs(fwdDotWall), 0, 0.35);
          st.yawRate = THREE.MathUtils.clamp(st.yawRate + alignDir * kick * Math.min(1, 20 * dt), -2.2, 2.2);
        }
      }
      // If stuck nose-first or tail-first at low speed and steering/reversing, allow clean pivot & escape
      if (speed < 7.0 && Math.abs(fwdDotWall) > 0.55) {
        st.yawRate = THREE.MathUtils.clamp(st.yawRate * 0.92, -1.8, 1.8);
      }
    }
  };

  // Touge Mountain Pass Track Bounds, Slope Gravity, Gutter Hook
  if ((wld.activeWorld === 'touge' && wld.tougeNodes && wld.tougeNodes.length > 0) ||
             (wld.activeWorld === 'corkscrew' && wld.corkscrewNodes && wld.corkscrewNodes.length > 0)) {
    const isCS = wld.activeWorld === 'corkscrew';
    const tNodes = isCS ? wld.corkscrewNodes : wld.tougeNodes;
    const Ntot = tNodes.length;
    const N = Ntot - 1;
    const baseIdx = isCS ? wld.corkscrewClosestIdx : wld.tougeClosestIdx;
    let bestIdx = baseIdx;
    let bestDistSq = Infinity;
    for (let off = -30; off <= 30; off++) {
      const idx = isCS ? ((baseIdx + off + Ntot) % Ntot) : THREE.MathUtils.clamp(baseIdx + off, 0, N);
      const dx = st.x - tNodes[idx].x;
      const dz = st.z - tNodes[idx].z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) { bestDistSq = d2; bestIdx = idx; }
    }
    if (bestDistSq > 900) {
      for (let idx = 0; idx < Ntot; idx += 4) {
        const dx = st.x - tNodes[idx].x;
        const dz = st.z - tNodes[idx].z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestDistSq) { bestDistSq = d2; bestIdx = idx; }
      }
    }
    if (isCS) wld.corkscrewClosestIdx = bestIdx; else wld.tougeClosestIdx = bestIdx;
    const nd0 = tNodes[bestIdx];
    const fwdDot = (st.x - nd0.x) * nd0.tx + (st.z - nd0.z) * nd0.tz;
    const idxA = isCS ? ((fwdDot < 0 ? bestIdx - 1 + Ntot : bestIdx) % Ntot) : ((fwdDot < 0 && bestIdx > 0) ? bestIdx - 1 : Math.min(N - 1, bestIdx));
    const idxB = isCS ? ((idxA + 1) % Ntot) : (idxA + 1);
    const segA = tNodes[idxA];
    const segB = tNodes[idxB];
    const seg0 = tNodes[isCS ? ((idxA - 1 + Ntot) % Ntot) : Math.max(0, idxA - 1)];
    const seg3 = tNodes[isCS ? ((idxB + 1) % Ntot) : Math.min(N, idxB + 1)];
    const segDx = segB.x - segA.x;
    const segDz = segB.z - segA.z;
    const segLenSq = segDx * segDx + segDz * segDz || 1;
    const tSeg = THREE.MathUtils.clamp(((st.x - segA.x) * segDx + (st.z - segA.z) * segDz) / segLenSq, 0, 1);
    const t2 = tSeg * tSeg, t3 = t2 * tSeg;

    const cx = segA.x + segDx * tSeg;
    const cz = segA.z + segDz * tSeg;
    const cy = 0.5 * ((2 * segA.y) + (-seg0.y + segB.y) * tSeg + (2 * seg0.y - 5 * segA.y + 4 * segB.y - seg3.y) * t2 + (-seg0.y + 3 * segA.y - 3 * segB.y + seg3.y) * t3);
    const dcyDt = 0.5 * ((-seg0.y + segB.y) + 2 * (2 * seg0.y - 5 * segA.y + 4 * segB.y - seg3.y) * tSeg + 3 * (-seg0.y + 3 * segA.y - 3 * segB.y + seg3.y) * t2);
    const cw = segA.w + (segB.w - segA.w) * tSeg;
    const cbank = 0.5 * ((2 * segA.bank) + (-seg0.bank + segB.bank) * tSeg + (2 * seg0.bank - 5 * segA.bank + 4 * segB.bank - seg3.bank) * t2 + (-seg0.bank + 3 * segA.bank - 3 * segB.bank + seg3.bank) * t3);
    const cnx = segA.nx + (segB.nx - segA.nx) * tSeg;
    const cnz = segA.nz + (segB.nz - segA.nz) * tSeg;
    const nLen = Math.hypot(cnx, cnz) || 1;
    const nxU = cnx / nLen;
    const nzU = cnz / nLen;

    const latDist = (st.x - cx) * nxU + (st.z - cz) * nzU;
    const maxLat = cw * 0.5 + (isCS ? 4.8 : 1.02);
    resolveTrackGuardrail(cx, cz, nxU, nzU, latDist, maxLat, cbank);

    if (!isCS && bestIdx <= 1) {
      const backDot = (st.x - tNodes[0].x) * tNodes[0].tx + (st.z - tNodes[0].z) * tNodes[0].tz;
      if (backDot < -6) {
        st.x = tNodes[0].x - tNodes[0].tx * 6;
        st.z = tNodes[0].z - tNodes[0].tz * 6;
        st.vx *= 0.3; st.vz *= 0.3;
      }
    }

    const inGutter = !isCS && Math.abs(latDist) > cw * 0.41 && Math.abs(latDist) < cw * 0.52 && Math.abs(cbank) > 0.04 && Math.sign(latDist) === Math.sign(cbank);
    if (inGutter && speed > 6) {
      const hookPull = 6.2;
      st.vx -= hookPull * Math.sign(latDist) * nxU * dt;
      st.vz -= hookPull * Math.sign(latDist) * nzU * dt;
      if (!st.wasInGutter) {
        st.rollVel += Math.sign(latDist) * 0.46;
        st.pitchVel += 0.20;
        if (ev) ev.impactStrength = Math.max(ev.impactStrength, 0.22);
      }
      if (!inp.wheelDragActive && steerInput === 0) {
        st.steerAngle += Math.sign(latDist) * 0.012 * dt * 10;
      }
      st.wasInGutter = true;
    } else {
      st.wasInGutter = false;
    }

    st.trackBank = cbank;
    const bankHalf = isCS
      ? (cbank * THREE.MathUtils.clamp(latDist, -cw * 0.5 - 5.2, cw * 0.5 + 5.2))
      : (Math.sin(cbank) * THREE.MathUtils.clamp(latDist, -cw * 0.5, cw * 0.5) * 0.65);
    st.y = cy + bankHalf;
    const segLen = Math.sqrt(segLenSq);
    const slope = dcyDt / segLen;
    st.roadSlopeSin = slope / Math.hypot(1, slope);
    const segTx = segDx / segLen;
    const segTz = segDz / segLen;
    st.vx -= 9.81 * slope * segTx * dt;
    st.vz -= 9.81 * slope * segTz * dt;
    const bankPull = 9.81 * Math.sin(st.trackBank);
    st.vx -= bankPull * nxU * dt;
    st.vz -= bankPull * nzU * dt;

    const dhFwd = slope * (segTx * sinY + segTz * cosY);
    const bankLatSlope = isCS ? cbank : (Math.sin(cbank) * 0.65);
    const dhLeft = slope * (segTx * cosY - segTz * sinY) + bankLatSlope * (nxU * cosY - nzU * sinY);
    const tgtRoadPitch = -Math.atan(dhFwd);
    const tgtRoadRoll = Math.atan(dhLeft);
    st.roadPitch += (tgtRoadPitch - st.roadPitch) * Math.min(1, 18 * dt);
    st.roadRoll += (tgtRoadRoll - st.roadRoll) * Math.min(1, 18 * dt);

    if (isCS) {
      const sm = segA.s || 0;
      tel.tougeSector = sm < 480 ? 'Main Straight / T1 Crest' : (sm < 800 ? 'T2 Andretti Hairpin' : (sm < 1260 ? 'Turn 3 - 4' : (sm < 1820 ? 'Turn 5 - 6 Uphill' : (sm < 2140 ? 'Rahal Climb' : (sm < 2360 ? 'T8-8A The Corkscrew -20%' : (sm < 2680 ? 'T9 Rainey Curve' : (sm < 3020 ? 'Turn 10 Bowl' : 'T11 Final Hairpin')))))));
      const csCp = st.corkscrewCp || 0;
      if (csCp === 0 && sm >= 1000 && sm <= 1500) st.corkscrewCp = 1;
      else if (csCp === 1 && sm >= 2200 && sm <= 2700) st.corkscrewCp = 2;
      if (st.corkscrewCp === 2 && st.nurbLastIdx > Ntot * 0.85 && bestIdx < Ntot * 0.15 && vFwd > 1.0) {
        const lapSec = (nowMs - st.nurbStartTime) / 1000;
        if (lapSec > 30) {
          if (!st.nurbBestLap || lapSec < st.nurbBestLap) {
            st.nurbBestLap = lapSec;
            const mins = Math.floor(lapSec / 60);
            const secs = (lapSec % 60).toFixed(2).padStart(5, '0');
            tel.circuitBestText = `BEST ${mins}:${secs}`;
            if (!ctx.overrideFz && !ctx.isAi) UmouSettings.saveBestLap(wld.activeWorld, cp.carId || 'r33', lapSec);
          }
          st.nurbStartTime = nowMs;
          st.corkscrewCp = 0;
        }
      }
      st.nurbLastIdx = bestIdx;
    } else {
      tel.tougeSector = nd0.name;
    }
    tel.tougeAlt = Math.round(cy);
    tel.tougeSlope = slope;
  } else if (wld.activeWorld === 'nring' && wld.nringNodes && wld.nringNodes.length > 0) {
    // Nordschleife: closed 20.75 km loop, Catmull-Rom elevation, cross-section (crown/superelevation/bowl), 4-corner OBB armco walls
    const rNodes = wld.nringNodes;
    const N = rNodes.length;
    const RW = (i) => rNodes[((i % N) + N) % N];
    let bestIdx = wld.nringClosestIdx;
    let bestDistSq = Infinity;
    for (let off = -30; off <= 30; off++) {
      const idx = ((wld.nringClosestIdx + off) % N + N) % N;
      const dx = st.x - rNodes[idx].x;
      const dz = st.z - rNodes[idx].z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) { bestDistSq = d2; bestIdx = idx; }
    }
    if (bestDistSq > 900) { // lost track (teleport etc.) -> global search
      for (let idx = 0; idx < N; idx += 4) {
        const dx = st.x - rNodes[idx].x, dz = st.z - rNodes[idx].z, d2 = dx * dx + dz * dz;
        if (d2 < bestDistSq) { bestDistSq = d2; bestIdx = idx; }
      }
    }
    wld.nringClosestIdx = bestIdx;
    const nd0 = rNodes[bestIdx];
    const fwdDot = (st.x - nd0.x) * nd0.tx + (st.z - nd0.z) * nd0.tz;
    const iA = fwdDot >= 0 ? bestIdx : bestIdx - 1;
    const segA = RW(iA), segB = RW(iA + 1), seg0 = RW(iA - 1), seg3 = RW(iA + 2);
    const segDx = segB.x - segA.x;
    const segDz = segB.z - segA.z;
    const segLenSq = segDx * segDx + segDz * segDz || 1;
    const tSeg = THREE.MathUtils.clamp(((st.x - segA.x) * segDx + (st.z - segA.z) * segDz) / segLenSq, 0, 1);
    const t2 = tSeg * tSeg, t3 = t2 * tSeg;
    const cx = segA.x + segDx * tSeg;
    const cz = segA.z + segDz * tSeg;
    const cy = 0.5 * ((2 * segA.y) + (-seg0.y + segB.y) * tSeg + (2 * seg0.y - 5 * segA.y + 4 * segB.y - seg3.y) * t2 + (-seg0.y + 3 * segA.y - 3 * segB.y + seg3.y) * t3);
    const dcyDt = 0.5 * ((-seg0.y + segB.y) + 2 * (2 * seg0.y - 5 * segA.y + 4 * segB.y - seg3.y) * tSeg + 3 * (-seg0.y + 3 * segA.y - 3 * segB.y + seg3.y) * t2);
    const cw = segA.w + (segB.w - segA.w) * tSeg;
    const xs = { // interpolated cross-section at the car
      w: cw,
      e: segA.e + (segB.e - segA.e) * tSeg,
      crown: segA.crown + (segB.crown - segA.crown) * tSeg,
      bowl: segA.bowl + (segB.bowl - segA.bowl) * tSeg
    };
    const ckap = segA.kap + (segB.kap - segA.kap) * tSeg;
    const cnx = segA.nx + (segB.nx - segA.nx) * tSeg;
    const cnz = segA.nz + (segB.nz - segA.nz) * tSeg;
    const nLen = Math.hypot(cnx, cnz) || 1;
    const nxU = cnx / nLen;
    const nzU = cnz / nLen;

    const latDist = (st.x - cx) * nxU + (st.z - cz) * nzU;
    // cross-section: crown / superelevation / bowl; slope sampled across the track width of the car (~1.5 m)
    const latSlope = (nringCrossSlope(xs, latDist - 0.75) + nringCrossSlope(xs, latDist + 0.75)) * 0.5;
    st.trackBank = Math.atan(latSlope);
    const maxLat = (segA.bridge || segB.bridge) ? (cw * 0.5 + 1.18) : (cw * 0.5 + 2.35); // Bridge parapet (+1.2m) vs Armco (+2.4m)
    resolveTrackGuardrail(cx, cz, nxU, nzU, latDist, maxLat, st.trackBank);
    const onGrass = Math.abs(latDist) > cw * 0.5 + 1.0; // past the kerb strip
    if (onGrass && speed > 3) {
      st.vx *= (1 - 0.12 * dt);
      st.vz *= (1 - 0.12 * dt);
      st.rollVel += Math.sin(st.simTime * 70) * 0.25 * dt * 18;
      st.pitchVel += Math.cos(st.simTime * 95) * 0.18 * dt * 18;
    }

    // Karussell: inside concrete bowl -> extra centripetal support ("hook")
    const inBowl = (segA.karu || segB.karu) && Math.sign(latDist) === Math.sign(xs.bowl) && Math.abs(latDist) > cw * 0.08 && Math.abs(latDist) < cw * 0.5;
    if (inBowl && speed > 5) {
      const centre = Math.sign(latDist); // curve centre is on the low (inside) side
      const pull = Math.min(speed * speed * Math.abs(ckap), 7.5) * 0.3; // extra normal load of the dish (gravity part comes from the slope below)
      st.vx += pull * centre * nxU * dt;
      st.vz += pull * centre * nzU * dt;
      if (!st.wasInGutter) {
        st.rollVel += centre * 0.40;
        st.pitchVel += 0.18;
        if (ev) ev.impactStrength = Math.max(ev.impactStrength, 0.2);
      }
      st.wasInGutter = true;
    } else {
      st.wasInGutter = false;
    }

    const rawGroundY = cy + nringCross(xs, latDist);
    if (st.prevRoadYValid && st.nringRoadY !== undefined && speed > 30 && Math.abs(rawGroundY - st.nringRoadY) < 0.25) {
      st.nringRoadY += (rawGroundY - st.nringRoadY) * Math.min(1, 110 * dt);
    } else {
      st.nringRoadY = rawGroundY;
    }
    st.y = st.nringRoadY;
    st._nringCx = cx; st._nringCz = cz;
    st._nringNx = nxU; st._nringNz = nzU;
    st._nringXs = xs;
    st._nringKerb = (tSeg < 0.5 ? segA.kerb : segB.kerb) || 0;
    st._nringDist = segA.dist + (segB.dist - segA.dist) * tSeg;
    const segLen = Math.sqrt(segLenSq);
    const slope = dcyDt / segLen;
    st.roadSlopeSin = slope / Math.hypot(1, slope);
    const segTx = segDx / segLen;
    const segTz = segDz / segLen;
    st.vx -= 9.81 * slope * segTx * dt;
    st.vz -= 9.81 * slope * segTz * dt;
    const bankPull = 9.81 * Math.sin(st.trackBank);
    st.vx -= bankPull * nxU * dt;
    st.vz -= bankPull * nzU * dt;

    const dhFwd = slope * (segTx * sinY + segTz * cosY);
    const dhLeft = slope * (segTx * cosY - segTz * sinY) + latSlope * (nxU * cosY - nzU * sinY);
    st.roadPitch += (-Math.atan(dhFwd) - st.roadPitch) * Math.min(1, 12 * dt);
    st.roadRoll += (Math.atan(dhLeft) - st.roadRoll) * Math.min(1, 12 * dt);

    tel.nringSector = nd0.name;
    tel.nringAlt = Math.round(cy + (wld.nringYBase || 0));
    tel.nringSlope = slope;
    tel.nringKm = nd0.dist / 1000;
    tel.nringInBowl = inBowl && speed > 5;

    // Lap timing: T13 -> T13, only counted when the car has travelled the loop forwards
    if (!ctx.isAi) {
      const lapSec = (nowMs - st.nurbStartTime) / 1000;
      const crossedLine = st.nurbLastIdx > N * 0.95 && bestIdx < N * 0.05;
      if (crossedLine && lapSec <= 60) st.nurbStartTime = nowMs; // standing start: clock begins at the T13 line
      if (crossedLine && lapSec > 60) {
        if (!st.nurbBestLap || lapSec < st.nurbBestLap) {
          if (currentLapNodeTimes) bestLapNodeTimes = new Float32Array(currentLapNodeTimes);
          if (currentLapGhostSamples && currentLapGhostSamples.length > 10) bestLapGhostSamples = currentLapGhostSamples.slice();
        }
        currentLapGhostSamples = [];
        if (currentLapNodeTimes) currentLapNodeTimes.fill(0);
        const mins = Math.floor(lapSec / 60);
        const secs = (lapSec % 60).toFixed(2).padStart(5, '0');
        tel.nringLastText = `LAST ${mins}:${secs}`;
        if (!st.nringBestSec || lapSec < st.nringBestSec) {
          st.nringBestSec = lapSec;
          st.nurbBestLap = lapSec;
          tel.nringBestText = `BEST ${mins}:${secs}`;
          if (!ctx.overrideFz && !ctx.isAi) UmouSettings.saveBestLap('nring', cp.carId || 'r33', lapSec);
        }
        st.nurbStartTime = nowMs;
      }
    }
    st.nurbLastIdx = bestIdx;
  } else if (wld.activeWorld === 'custom' && wld.customNodes && wld.customNodes.length > 0) {
    const cNodes = wld.customNodes;
    const N = cNodes.length;
    const baseIdx = wld.customClosestIdx || 0;
    let bestIdx = baseIdx;
    let bestDistSq = Infinity;
    for (let off = -45; off <= 45; off++) {
      const idx = customClosed ? ((baseIdx + off + N) % N) : Math.max(0, Math.min(N - 1, baseIdx + off));
      const dx = st.x - cNodes[idx].x, dz = st.z - cNodes[idx].z, d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) { bestDistSq = d2; bestIdx = idx; }
    }
    if (bestDistSq > 900) {
      for (let idx = 0; idx < N; idx += 4) {
        const dx = st.x - cNodes[idx].x, dz = st.z - cNodes[idx].z, d2 = dx * dx + dz * dz;
        if (d2 < bestDistSq) { bestDistSq = d2; bestIdx = idx; }
      }
    }
    wld.customClosestIdx = bestIdx;
    const nd0 = cNodes[bestIdx];
    const fwdDot = (st.x - nd0.x) * nd0.tx + (st.z - nd0.z) * nd0.tz;
    const iA = fwdDot >= 0 ? bestIdx : (customClosed ? (bestIdx - 1 + N) % N : Math.max(0, bestIdx - 1));
    const iB = customClosed ? (iA + 1) % N : Math.min(N - 1, iA + 1);
    const segA = cNodes[iA], segB = cNodes[iB];
    const segDx = segB.x - segA.x, segDz = segB.z - segA.z;
    const segLenSq = segDx * segDx + segDz * segDz || 1;
    const tSeg = THREE.MathUtils.clamp(((st.x - segA.x) * segDx + (st.z - segA.z) * segDz) / segLenSq, 0, 1);
    const cx = segA.x + segDx * tSeg, cz = segA.z + segDz * tSeg;
    const cy = segA.y + (segB.y - segA.y) * tSeg;
    const cw = segA.w;
    const cbank = segA.bank + (segB.bank - segA.bank) * tSeg;
    const cnx = segA.nx + (segB.nx - segA.nx) * tSeg;
    const cnz = segA.nz + (segB.nz - segA.nz) * tSeg;
    const nLen = Math.hypot(cnx, cnz) || 1;
    const nxU = cnx / nLen, nzU = cnz / nLen;
    const latDist = (st.x - cx) * nxU + (st.z - cz) * nzU;
    resolveTrackGuardrail(cx, cz, nxU, nzU, latDist, cw * 0.5 + 2.35, cbank);
    st.trackBank = cbank;
    st.y = cy + Math.sin(cbank) * THREE.MathUtils.clamp(latDist, -cw * 0.5, cw * 0.5) * 0.85;
    const segLen = Math.sqrt(segLenSq);
    const dySeg = segB.y - segA.y;
    const slope = dySeg / segLen;
    const slopeSin = dySeg / Math.hypot(segLen, dySeg);
    st.roadSlopeSin = slopeSin;
    const segTx = segDx / segLen, segTz = segDz / segLen;
    st.vx -= 9.81 * slopeSin * segTx * dt;
    st.vz -= 9.81 * slopeSin * segTz * dt;
    const bankPull = 9.81 * Math.sin(cbank);
    st.vx -= bankPull * nxU * dt;
    st.vz -= bankPull * nzU * dt;
    const dhFwd = slope * (segTx * sinY + segTz * cosY);
    const dhLeft = slope * (segTx * cosY - segTz * sinY) + Math.sin(cbank) * 0.85 * (nxU * cosY - nzU * sinY);
    st.roadPitch += (-Math.atan(dhFwd) - st.roadPitch) * Math.min(1, 18 * dt);
    st.roadRoll += (Math.atan(dhLeft) - st.roadRoll) * Math.min(1, 18 * dt);
  } else if (wld.activeWorld === 'bayline' && typeof baylineNodes !== 'undefined' && baylineNodes.length > 0) {
    const lot = BAYLINE_DATA.paLot;
    const lotY = lot.y || 2.5;
    const inPaLot = st.x >= lot.xMin - 4 && st.x <= lot.xMax + 4 && st.z >= lot.zMin - 2 && st.z <= lot.zMax + 4 && Math.abs(st.y - lotY) < 4.5;
    if (inPaLot && baylineActiveRamp < 0) {
      st.y = lotY; st.trackBank = 0; st.roadPitch = 0; st.roadRoll = 0; st.roadSlopeSin = 0;
      const inGateZ = st.z >= 190.2 && st.z <= 197.8;
      const cExtX = Math.abs(sinY) * 2.25 + Math.abs(cosY) * 0.90;
      const cExtZ = Math.abs(cosY) * 2.25 + Math.abs(sinY) * 0.90;
      if (!inGateZ) {
        if (st.x - cExtX < lot.xMin + 0.4) { st.x = lot.xMin + 0.4 + cExtX; if (st.vx < 0) st.vx *= -0.18; }
        if (st.x + cExtX > lot.xMax - 0.4) { st.x = lot.xMax - 0.4 - cExtX; if (st.vx > 0) st.vx *= -0.18; }
      }
      if (st.z - cExtZ < lot.zMin + 0.4) { st.z = lot.zMin + 0.4 + cExtZ; if (st.vz < 0) st.vz *= -0.18; }
      if (st.z + cExtZ > lot.zMax - 0.4) { st.z = lot.zMax - 0.4 - cExtZ; if (st.vz > 0) st.vz *= -0.18; }
      const paBoxCols = baylineWorldGroup.userData.paBoxCols || [];
      for (let bi = 0; bi < paBoxCols.length; bi++) {
        const bx = paBoxCols[bi];
        const dxB = st.x - bx.x, dzB = st.z - bx.z;
        const hx = bx.hw + cExtX, hz = bx.hd + cExtZ;
        if (Math.abs(dxB) < hx && Math.abs(dzB) < hz) {
          const ox = hx - Math.abs(dxB), oz = hz - Math.abs(dzB);
          if (ox < oz) {
            st.x += dxB >= 0 ? ox : -ox;
            if ((dxB >= 0 && st.vx < 0) || (dxB < 0 && st.vx > 0)) st.vx *= -0.22;
          } else {
            st.z += dzB >= 0 ? oz : -oz;
            if ((dzB >= 0 && st.vz < 0) || (dzB < 0 && st.vz > 0)) st.vz *= -0.22;
          }
        }
      }
      const paCylCols = baylineWorldGroup.userData.paCylCols || [];
      for (let ci = 0; ci < paCylCols.length; ci++) {
        const cc = paCylCols[ci];
        if (Math.abs(st.y - cc.y) > 3.5) continue;
        const dxC = st.x - cc.x, dzC = st.z - cc.z, minR = cc.r + 1.0;
        const d2C = dxC * dxC + dzC * dzC;
        if (d2C < minR * minR && d2C > 1e-6) {
          const dC = Math.sqrt(d2C), nxC = dxC / dC, nzC = dzC / dC;
          st.x = cc.x + nxC * minR; st.z = cc.z + nzC * minR;
          const vn = st.vx * nxC + st.vz * nzC;
          if (vn < 0) { st.vx -= 1.25 * vn * nxC; st.vz -= 1.25 * vn * nzC; }
        }
      }
      // Enter merge ramp smoothly when exiting PA gate on the east side
      if (st.x > lot.xMax - 1.5 && inGateZ && baylineRampNodes[1]) {
        baylineActiveRamp = 1;
        baylineRampNodeIdx = 0;
      }
      tel.circuitSector = '大黒PA';
    } else {
      // Sequential ramp tracking (only search local +-18 window along active ramp so overpasses never snap!)
      let bestRamp = null, bestRampD2 = 144.0;
      if (baylineActiveRamp >= 0 && baylineRampNodes[baylineActiveRamp]) {
        const rArr = baylineRampNodes[baylineActiveRamp];
        const lo = Math.max(0, baylineRampNodeIdx - 18), hi = Math.min(rArr.length - 1, baylineRampNodeIdx + 18);
        let bi = baylineRampNodeIdx, bd2 = Infinity;
        for (let ri = lo; ri <= hi; ri++) {
          const dx = st.x - rArr[ri].x, dz = st.z - rArr[ri].z, dy = st.y - rArr[ri].y;
          const d2 = dx * dx + dz * dz + dy * dy * 4.0;
          if (d2 < bd2) { bd2 = d2; bi = ri; }
        }
        baylineRampNodeIdx = bi;
        bestRamp = { arr: rArr, idx: bi };
        bestRampD2 = bd2;
        if (baylineActiveRamp === 1 && bi <= 2 && st.x < lot.xMax - 2.0) { baylineActiveRamp = -1; bestRamp = null; }
        else if (baylineActiveRamp === 0 && st.x >= lot.xMin + 1.0) { baylineActiveRamp = -1; bestRamp = null; }
        else if (bi >= rArr.length - 4 && baylineActiveRamp === 1) {
          const dMainEnd = Math.hypot(st.x - (-185), st.z - 5.8);
          if (dMainEnd < 16.0) { baylineActiveRamp = -1; bestRamp = null; }
        }
      } else {
        // Check gore crash cushion colliders on mainline
        const paCylColsMain = baylineWorldGroup.userData.paCylCols || [];
        for (let ci = 3; ci < paCylColsMain.length; ci++) {
          const cc = paCylColsMain[ci];
          if (Math.abs(st.y - cc.y) > 3.5) continue;
          const dxC = st.x - cc.x, dzC = st.z - cc.z, minR = cc.r + 1.05;
          const d2C = dxC * dxC + dzC * dzC;
          if (d2C < minR * minR && d2C > 1e-6) {
            const dC = Math.sqrt(d2C), nxC = dxC / dC, nzC = dzC / dC;
            st.x = cc.x + nxC * minR; st.z = cc.z + nzC * minR;
            const vn = st.vx * nxC + st.vz * nzC;
            if (vn < 0) { st.vx -= 1.28 * vn * nxC; st.vz -= 1.28 * vn * nzC; }
          }
        }
        // Enter PA exit ramp (index 0) cleanly when steering into right diverge lane (z > 3.8)
        if (st.z > 3.8 && st.x > -1475 && st.x < -1270 && Math.abs(st.y - 14.5) < 5.0 && baylineRampNodes[0]) {
          const rArr = baylineRampNodes[0];
          for (let ri = 1; ri < Math.min(60, rArr.length); ri++) {
            const dx = st.x - rArr[ri].x, dz = st.z - rArr[ri].z, dy = st.y - rArr[ri].y;
            const d2 = dx * dx + dz * dz + dy * dy * 5.0;
            if (d2 < 85.0 && d2 < bestRampD2) {
              bestRampD2 = d2;
              bestRamp = { arr: rArr, idx: ri };
              baylineActiveRamp = 0;
              baylineRampNodeIdx = ri;
            }
          }
        }
      }
      const N = baylineNodes.length;
      const baseIdx = baylineClosestIdx || 0;
      let bestIdx = baseIdx, bestMainD2 = Infinity;
      for (let off = -65; off <= 65; off++) {
        const idx = (baseIdx + off + N) % N;
        const dx = st.x - baylineNodes[idx].x, dz = st.z - baylineNodes[idx].z, dy = st.y - baylineNodes[idx].y;
        const d2 = dx * dx + dz * dz + dy * dy * 4.0;
        if (d2 < bestMainD2) { bestMainD2 = d2; bestIdx = idx; }
      }
      if (bestMainD2 > 1200) {
        for (let idx = 0; idx < N; idx += 6) {
          const dx = st.x - baylineNodes[idx].x, dz = st.z - baylineNodes[idx].z, dy = st.y - baylineNodes[idx].y;
          const d2 = dx * dx + dz * dz + dy * dy * 4.0;
          if (d2 < bestMainD2) { bestMainD2 = d2; bestIdx = idx; }
        }
      }
      baylineClosestIdx = bestIdx;
      if (bestRamp) {
        const rArr = bestRamp.arr, ri = bestRamp.idx;
        const nd0 = rArr[ri];
        const fwdDot = (st.x - nd0.x) * nd0.tx + (st.z - nd0.z) * nd0.tz;
        const iA = fwdDot >= 0 ? Math.min(rArr.length - 2, ri) : Math.max(0, ri - 1);
        const segA = rArr[iA], segB = rArr[iA + 1];
        const segDx = segB.x - segA.x, segDz = segB.z - segA.z;
        const segLenSq = segDx * segDx + segDz * segDz || 1;
        const tSeg = THREE.MathUtils.clamp(((st.x - segA.x) * segDx + (st.z - segA.z) * segDz) / segLenSq, 0, 1);
        const cx = segA.x + segDx * tSeg, cz = segA.z + segDz * tSeg;
        const cy = segA.y + (segB.y - segA.y) * tSeg;
        const nxU = segA.nx + (segB.nx - segA.nx) * tSeg, nzU = segA.nz + (segB.nz - segA.nz) * tSeg;
        const nLen = Math.hypot(nxU, nzU) || 1;
        const latDist = (st.x - cx) * (nxU / nLen) + (st.z - cz) * (nzU / nLen);
        const atEnd = ri < 4 || ri > rArr.length - 5;
        const skipLeft = ((baylineActiveRamp === 0 && cx < -1398) || (baylineActiveRamp === 1 && cx > -232)) && latDist < 0;
        const skipGate = (baylineActiveRamp === 0 && ri > rArr.length - 4) || (baylineActiveRamp === 1 && ri < 3);
        if (!skipGate && !skipLeft) {
          resolveTrackGuardrail(cx, cz, nxU / nLen, nzU / nLen, latDist, segA.w * 0.5 + 0.08, 0);
        }
        const segLen = Math.sqrt(segLenSq);
        const rSlope = (segB.y - segA.y) / segLen;
        st.y = cy;
        st.trackBank = 0;
        st.roadSlopeSin = rSlope / Math.hypot(1, rSlope);
        const segTx = segDx / segLen, segTz = segDz / segLen;
        const dhFwd = rSlope * (segTx * sinY + segTz * cosY);
        st.roadPitch += (-Math.atan(dhFwd) - st.roadPitch) * Math.min(1, 14 * dt);
        st.roadRoll += (0 - st.roadRoll) * Math.min(1, 14 * dt);
        tel.circuitSector = segA.name;
      } else {
        const nd0 = baylineNodes[bestIdx];
        const fwdDot = (st.x - nd0.x) * nd0.tx + (st.z - nd0.z) * nd0.tz;
        const iA = fwdDot >= 0 ? bestIdx : (bestIdx - 1 + N) % N;
        const segA = baylineNodes[iA], segB = baylineNodes[(iA + 1) % N];
        const seg0 = baylineNodes[(iA - 1 + N) % N], seg3 = baylineNodes[(iA + 2) % N];
        const segDx = segB.x - segA.x, segDz = segB.z - segA.z;
        const segLenSq = segDx * segDx + segDz * segDz || 1;
        const tSeg = THREE.MathUtils.clamp(((st.x - segA.x) * segDx + (st.z - segA.z) * segDz) / segLenSq, 0, 1);
        const t2 = tSeg * tSeg, t3 = t2 * tSeg;
        const cx = segA.x + segDx * tSeg, cz = segA.z + segDz * tSeg;
        const cy = segA.y + (segB.y - segA.y) * tSeg;
        const dcyDt = segB.y - segA.y;
        const cbank = segA.bank + (segB.bank - segA.bank) * tSeg;
        const cnx = segA.nx + (segB.nx - segA.nx) * tSeg, cnz = segA.nz + (segB.nz - segA.nz) * tSeg;
        const nLen = Math.hypot(cnx, cnz) || 1;
        const nxU = cnx / nLen, nzU = cnz / nLen;
        const latDist = (st.x - cx) * nxU + (st.z - cz) * nzU;
        const nearJunction = ((cx > -1462 && cx < -1399) || (cx > -232 && cx < -183)) && Math.abs(cz) < 18 && latDist > 0;
        if (!nearJunction) {
          resolveTrackGuardrail(cx, cz, nxU, nzU, latDist, segA.w * 0.5 + 0.08, cbank);
        }
        st.trackBank = cbank;
        st.y = cy + Math.sin(cbank) * THREE.MathUtils.clamp(latDist, -segA.w * 0.5, segA.w * 0.5);
        const segLen = Math.sqrt(segLenSq);
        const slope = dcyDt / segLen;
        st.roadSlopeSin = slope / Math.hypot(1, slope);
        const segTx = segDx / segLen, segTz = segDz / segLen;
        st.vx -= 9.81 * slope * segTx * dt;
        st.vz -= 9.81 * slope * segTz * dt;
        const bankPull = 9.81 * Math.sin(cbank);
        st.vx -= bankPull * nxU * dt;
        st.vz -= bankPull * nzU * dt;
        const dhFwd = slope * (segTx * sinY + segTz * cosY);
        const dhLeft = slope * (segTx * cosY - segTz * sinY) + Math.sin(cbank) * (nxU * cosY - nzU * sinY);
        st.roadPitch += (-Math.atan(dhFwd) - st.roadPitch) * Math.min(1, 12 * dt);
        st.roadRoll += (Math.atan(dhLeft) - st.roadRoll) * Math.min(1, 12 * dt);
        tel.circuitSector = nd0.name;
        const lapSec = (nowMs - st.nurbStartTime) / 1000;
        if (st.nurbLastIdx > N * 0.90 && bestIdx < N * 0.10 && lapSec > 20) {
          if (!st.bestLapSec || lapSec < st.bestLapSec) {
            st.bestLapSec = lapSec;
            const mins = Math.floor(lapSec / 60);
            const secs = (lapSec % 60).toFixed(2).padStart(5, '0');
            tel.circuitBestText = `BEST ${mins}:${secs}`;
            if (!ctx.overrideFz && !ctx.isAi) UmouSettings.saveBestLap(wld.activeWorld, cp.carId || 'r33', lapSec);
          }
          st.nurbStartTime = nowMs;
        }
        st.nurbLastIdx = bestIdx;
      }
    }
  } else if (wld.activeWorld === 'shuto' && typeof shutoRoadObj !== 'undefined' && shutoRoadObj) {
    const q = shutoRoadObj.query(st.x, st.z, shutoQueryHint, st.y);
    if (q) {
      shutoQueryHint = q;
      const ndArr = shutoRoadObj.nodes[q.seg] || shutoNodes;
      const N = ndArr.length;
      const isClosed = (q.seg === 'main' || q.seg === 'main_in' || q.seg === 'oval_pa');
      const nd0 = ndArr[q.i];
      const fwdDot = (st.x - nd0.x) * nd0.tx + (st.z - nd0.z) * nd0.tz;
      let iA = fwdDot >= 0 ? q.i : (isClosed ? (q.i - 1 + N) % N : Math.max(0, q.i - 1));
      let iB = isClosed ? (iA + 1) % N : Math.min(N - 1, iA + 1);
      if (iA === iB && iA > 0) { iA--; }
      const segA = ndArr[iA], segB = ndArr[iB];
      const segDx = segB.x - segA.x, segDz = segB.z - segA.z;
      const segLenSq = segDx * segDx + segDz * segDz || 1;
      const tSeg = THREE.MathUtils.clamp(((st.x - segA.x) * segDx + (st.z - segA.z) * segDz) / segLenSq, 0, 1);
      const cx = segA.x + segDx * tSeg, cz = segA.z + segDz * tSeg;
      const iPrev = isClosed ? (iA - 1 + N) % N : Math.max(0, iA - 1);
      const iNext = isClosed ? (iB + 1) % N : Math.min(N - 1, iB + 1);
      const seg0 = ndArr[iPrev], seg3 = ndArr[iNext];
      const t2 = tSeg * tSeg, t3 = t2 * tSeg;
      const cy = 0.5 * ((2 * segA.y) + (-seg0.y + segB.y) * tSeg + (2 * seg0.y - 5 * segA.y + 4 * segB.y - seg3.y) * t2 + (-seg0.y + 3 * segA.y - 3 * segB.y + seg3.y) * t3);
      const cnx = segA.nx + (segB.nx - segA.nx) * tSeg, cnz = segA.nz + (segB.nz - segA.nz) * tSeg;
      const nLen = Math.hypot(cnx, cnz) || 1;
      const nxU = cnx / nLen, nzU = cnz / nLen;
      const latDist = (st.x - cx) * nxU + (st.z - cz) * nzU;
      const bA = Math.atan(segA.e || 0), bB = Math.atan(segB.e || 0);
      const cbank = bA + (bB - bA) * tSeg;
      const halfW = (segA.w + (segB.w - segA.w) * tSeg) * 0.5;

      st._camRoad = {
        cx, cz, nx: nxU, nz: nzU, halfW, wallOn: q.wallOn, y: cy,
        isTunnel: ((q.seg === 'main' || q.seg === 'main_in') && !!nd0.tun)
      };
      if (q.wallOn && Math.abs(latDist) <= halfW + 5.5) {
        const _pxBefore = st.x, _pzBefore = st.z;
        resolveTrackGuardrail(cx, cz, nxU, nzU, latDist, Math.max(1.2, halfW - 0.10), cbank);
        if (ev && (Math.abs(st.x - _pxBefore) > 1e-4 || Math.abs(st.z - _pzBefore) > 1e-4)) ev.colHitTag = `GUARD(${q.seg}[${q.i}] lat=${latDist.toFixed(2)} halfW=${halfW.toFixed(2)})`;
      } else if (Math.abs(latDist) > halfW + 1.2) {
        st.vx *= Math.exp(-1.6 * dt);
        st.vz *= Math.exp(-1.6 * dt);
        if (Math.abs(latDist) > halfW + 24.0) {
          const sp = (SHUTO_MAP.spawns && SHUTO_MAP.spawns[0]) || { x: -355.38, z: 1834.53, y: 0, yaw: -0.2439 };
          st.x = sp.x; st.z = sp.z; st.y = sp.y || 0;
          st.vx = 0; st.vz = 0; st.yaw = sp.yaw || 0; st.yawRate = 0;
          shutoQueryHint = null;
        }
      }

      if (SHUTO_MAP._extraColliders) {
        const exCols = SHUTO_MAP._extraColliders;
        for (let ei = 0; ei < exCols.length; ei++) {
          const ec = exCols[ei];
          if (Math.abs(st.y - ec.y) > 3.5) continue;
          const dxE = st.x - ec.x, dzE = st.z - ec.z;
          const minR = ec.r + 0.82;
          const d2E = dxE * dxE + dzE * dzE;
          if (d2E < minR * minR && d2E > 1e-6) {
            const dE = Math.sqrt(d2E);
            const nxE = dxE / dE, nzE = dzE / dE;
            st.x = ec.x + nxE * minR;
            st.z = ec.z + nzE * minR;
            const vn = st.vx * nxE + st.vz * nzE;
            if (vn < 0) {
              st.vx -= 1.03 * vn * nxE;
              st.vz -= 1.03 * vn * nzE;
              st.vx *= 0.72;
              st.vz *= 0.72;
              st.yawRate *= 0.5;
            }
            if (ev) ev.colHitTag = `EXCOL(${ei} r=${ec.r.toFixed(2)})`;
          }
        }
      }
      if (q.seg === 'pa' && SHUTO_MAP.facilities) {
        for (let fi = 0; fi < SHUTO_MAP.facilities.length; fi++) {
          const f = SHUTO_MAP.facilities[fi];
          const dxF = st.x - f.x, dzF = st.z - f.z;
          if (dxF * dxF + dzF * dzF > 2500) continue;
          const cyF = Math.cos(f.yaw), syF = Math.sin(f.yaw);
          const lx = dxF * cyF - dzF * syF, lz = dxF * syF + dzF * cyF;
          const hx = f.wid * 0.5 + 0.95, hz = f.len * 0.5 + 1.65;
          if (Math.abs(lx) < hx && Math.abs(lz) < hz) {
            const ox = hx - Math.abs(lx), oz = hz - Math.abs(lz);
            let plx = 0, plz = 0;
            if (ox < oz) plx = lx >= 0 ? ox : -ox; else plz = lz >= 0 ? oz : -oz;
            const wx = plx * cyF + plz * syF, wz = -plx * syF + plz * cyF;
            st.x += wx; st.z += wz;
            const nL = Math.hypot(wx, wz) || 1;
            const nxW = wx / nL, nzW = wz / nL;
            const vn = st.vx * nxW + st.vz * nzW;
            if (vn < 0) { st.vx -= 1.12 * vn * nxW; st.vz -= 1.12 * vn * nzW; }
            if (ev) ev.colHitTag = `FAC(${f.name})`;
          }
        }
        if (SHUTO_MAP._extraBoxColliders) {
          const bCols = SHUTO_MAP._extraBoxColliders;
          const ahw = 0.88, ahl = 2.15;
          const ca = Math.cos(st.yaw), sa = Math.sin(st.yaw);
          const axX = ca, axZ = -sa, azX = sa, azZ = ca;
          for (let bi = 0; bi < bCols.length; bi++) {
            const b = bCols[bi];
            const dxB = st.x - b.x, dzB = st.z - b.z;
            if (dxB * dxB + dzB * dzB > 49) continue;
            const cb = Math.cos(b.yaw), sb = Math.sin(b.yaw);
            const bxX = cb, bxZ = -sb, bzX = sb, bzZ = cb;
            let minOv = 1e9, minNx = 0, minNz = 0, hit = true;
            _pSatAxesX[0] = bxX; _pSatAxesZ[0] = bxZ;
            _pSatAxesX[1] = bzX; _pSatAxesZ[1] = bzZ;
            _pSatAxesX[2] = axX; _pSatAxesZ[2] = axZ;
            _pSatAxesX[3] = azX; _pSatAxesZ[3] = azZ;
            for (let ai = 0; ai < 4; ai++) {
              const ux = _pSatAxesX[ai], uz = _pSatAxesZ[ai];
              const dist = dxB * ux + dzB * uz;
              const rA = ahw * Math.abs(axX * ux + axZ * uz) + ahl * Math.abs(azX * ux + azZ * uz);
              const rB = b.hw * Math.abs(bxX * ux + bxZ * uz) + b.hl * Math.abs(bzX * ux + bzZ * uz);
              const ov = (rA + rB) - Math.abs(dist);
              if (ov <= 0) { hit = false; break; }
              if (ov < minOv) {
                minOv = ov;
                const sgn = dist >= 0 ? 1 : -1;
                minNx = ux * sgn;
                minNz = uz * sgn;
              }
            }
            if (hit) {
              st.x += minNx * minOv;
              st.z += minNz * minOv;
              const vn = st.vx * minNx + st.vz * minNz;
              if (vn < 0) { st.vx -= 1.12 * vn * minNx; st.vz -= 1.12 * vn * minNz; }
              if (ev) ev.colHitTag = `BOX(${bi} x=${b.x.toFixed(1)},z=${b.z.toFixed(1)})`;
            }
          }
        }
      }

      st.trackBank = cbank;
      st.y = cy + Math.sin(cbank) * THREE.MathUtils.clamp(latDist, -halfW, halfW);
      const segLen = Math.sqrt(segLenSq);
      const dyDt = 0.5 * ((-seg0.y + segB.y) + 2 * (2 * seg0.y - 5 * segA.y + 4 * segB.y - seg3.y) * tSeg + 3 * (-seg0.y + 3 * segA.y - 3 * segB.y + seg3.y) * t2);
      const slope = dyDt / Math.max(0.5, segLen);
      st.roadSlopeSin = slope / Math.hypot(1, slope);
      const segTx = segDx / segLen, segTz = segDz / segLen;
      st.vx -= 9.81 * slope * segTx * dt;
      st.vz -= 9.81 * slope * segTz * dt;
      const bankPull = 9.81 * Math.sin(cbank);
      st.vx -= bankPull * nxU * dt;
      st.vz -= bankPull * nzU * dt;
      const dhFwd = slope * (segTx * sinY + segTz * cosY);
      const dhLeft = slope * (segTx * cosY - segTz * sinY) + Math.sin(cbank) * (nxU * cosY - nzU * sinY);
      const pitchAlpha = 1 - Math.exp(-9.5 * dt);
      st.roadPitch += (-Math.atan(dhFwd) - st.roadPitch) * pitchAlpha;
      st.roadRoll += (Math.atan(dhLeft) - st.roadRoll) * pitchAlpha;

      const jLabels = SHUTO_MAP._jctGraph && SHUTO_MAP._jctGraph.labels;
      if (q.seg === 'pa') {
        tel.circuitSector = 'ウモウPA';
      } else if (q.seg === 'wangan') {
        const sW = q.dist !== undefined ? q.dist : (q.i * 2);
        tel.circuitSector = sW < 1200 ? '湾岸JCT分岐' : (sW < 3400 ? '湾岸超高速ストレート' : (sW < 5200 ? 'つばさベイブリッジ' : (sW < 7200 ? 'お台場ベイカーブ' : '本線合流JCT')));
      } else if (q.seg === 'main_in') {
        const sDistIn = 12000 - (q.dist !== undefined ? q.dist : (q.i * 2));
        const secObj = (SHUTO_MAP.sectors || []).find(s => sDistIn >= s.s0 && sDistIn < s.s1);
        tel.circuitSector = (secObj ? secObj.jp : '羽毛本線') + ' (内回り)';
        const Nm = ndArr.length;
        const cp = st.mainInCp || 0;
        if (cp === 0 && q.i >= 1400 && q.i <= 2400) st.mainInCp = 1;
        else if (cp === 1 && q.i >= 3000 && q.i <= 4000) st.mainInCp = 2;
        else if (cp === 2 && q.i >= 4600 && q.i <= 5400) st.mainInCp = 3;
        const lapSec = (nowMs - st.nurbStartTime) / 1000;
        if (st.nurbLastSeg === 'main_in' && st.mainInCp === 3 && st.nurbLastIdx > Nm * 0.90 && q.i < Nm * 0.10 && vFwd > 1.0 && lapSec > 35) {
          if (!st.bestLapSec || lapSec < st.bestLapSec) {
            st.bestLapSec = lapSec;
            const mins = Math.floor(lapSec / 60);
            const secs = (lapSec % 60).toFixed(2).padStart(5, '0');
            tel.circuitBestText = `BEST ${mins}:${secs}`;
            if (!ctx.overrideFz && !ctx.isAi) UmouSettings.saveBestLap('shuto', cp.carId || 'r33', lapSec);
          }
          st.nurbStartTime = nowMs;
          st.mainInCp = 0;
        }
        st.nurbLastIdx = q.i;
      } else if (q.seg !== 'main') {
        tel.circuitSector = (jLabels && jLabels[q.seg]) || q.seg;
      } else {
        shutoClosestIdx = q.i;
        const sDist = q.dist !== undefined ? q.dist : (q.i * 2);
        const secObj = (SHUTO_MAP.sectors || []).find(s => sDist >= s.s0 && sDist < s.s1);
        tel.circuitSector = secObj ? secObj.jp : '羽毛本線';
        const Nm = shutoNodes.length;
        const cp = st.shutoCp || 0;
        if (cp === 0 && q.i >= 1400 && q.i <= 2400) st.shutoCp = 1;
        else if (cp === 1 && q.i >= 3000 && q.i <= 4000) st.shutoCp = 2;
        else if (cp === 2 && q.i >= 4600 && q.i <= 5400) st.shutoCp = 3;
        const lapSec = (nowMs - st.nurbStartTime) / 1000;
        if (st.nurbLastSeg === 'main' && st.shutoCp === 3 && st.nurbLastIdx > Nm * 0.90 && q.i < Nm * 0.10 && vFwd > 1.0 && lapSec > 35) {
          if (!st.bestLapSec || lapSec < st.bestLapSec) {
            st.bestLapSec = lapSec;
            const mins = Math.floor(lapSec / 60);
            const secs = (lapSec % 60).toFixed(2).padStart(5, '0');
            tel.circuitBestText = `BEST ${mins}:${secs}`;
            if (!ctx.overrideFz && !ctx.isAi) UmouSettings.saveBestLap('shuto', cp.carId || 'r33', lapSec);
          }
          st.nurbStartTime = nowMs;
          st.shutoCp = 0;
        }
        st.nurbLastIdx = q.i;
      }
      st.nurbLastSeg = q.seg;
    }
  } else if (wld.activeWorld === 'circuit' && wld.circuitNodes && wld.circuitNodes.length > 0) {
    const cNodes = wld.circuitNodes;
    const N = cNodes.length;
    let bestIdx = wld.circuitClosestIdx;
    let bestDistSq = Infinity;
    const cBase = wld.circuitClosestIdx;
    for (let off = -45; off <= 45; off++) {
      const idx = (cBase + off + N) % N;
      const dx = st.x - cNodes[idx].x;
      const dz = st.z - cNodes[idx].z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) { bestDistSq = d2; bestIdx = idx; }
    }
    if (bestDistSq > 900) {
      for (let idx = 0; idx < N; idx += 3) {
        const dx = st.x - cNodes[idx].x, dz = st.z - cNodes[idx].z, d2 = dx * dx + dz * dz;
        if (d2 < bestDistSq) { bestDistSq = d2; bestIdx = idx; }
      }
    }
    wld.circuitClosestIdx = bestIdx;
    const nd0 = cNodes[bestIdx];
    const ndPrev = cNodes[(bestIdx - 1 + N) % N];
    const ndAfter = cNodes[(bestIdx + 1) % N];
    const fwdDot = (st.x - nd0.x) * nd0.tx + (st.z - nd0.z) * nd0.tz;
    const segA = fwdDot >= 0 ? nd0 : ndPrev;
    const segB = fwdDot >= 0 ? ndAfter : nd0;

    const segDx = segB.x - segA.x;
    const segDz = segB.z - segA.z;
    const segLenSq = segDx * segDx + segDz * segDz || 1;
    const tSeg = THREE.MathUtils.clamp(((st.x - segA.x) * segDx + (st.z - segA.z) * segDz) / segLenSq, 0, 1);

    const cx = segA.x + segDx * tSeg;
    const cz = segA.z + segDz * tSeg;
    const cy = segA.y + (segB.y - segA.y) * tSeg;
    const cw = segA.w + (segB.w - segA.w) * tSeg;
    const cbank = segA.bank + (segB.bank - segA.bank) * tSeg;
    const cnx = segA.nx + (segB.nx - segA.nx) * tSeg;
    const cnz = segA.nz + (segB.nz - segA.nz) * tSeg;
    const nLen = Math.hypot(cnx, cnz) || 1;
    const nxU = cnx / nLen;
    const nzU = cnz / nLen;

    const latDist = (st.x - cx) * nxU + (st.z - cz) * nzU;
    const maxLat = cw * 0.5 + 2.75;
    resolveTrackGuardrail(cx, cz, nxU, nzU, latDist, maxLat, cbank);

    if (Math.abs(latDist) > cw * 0.46 && speed > 5) {
      st.rollVel += Math.sin(st.simTime * 80) * 0.36 * dt * 18;
      st.pitchVel += Math.cos(st.simTime * 110) * 0.24 * dt * 18;
    }
    st.trackBank = latDist >= 0 ? cbank : cbank * 0.4;
    const nSegLen = Math.sqrt(segLenSq) || 1;
    const nSlope = (segB.y - segA.y) / nSegLen;
    const nTx = (segB.x - segA.x) / nSegLen, nTz = (segB.z - segA.z) / nSegLen;
    const nDhFwd = nSlope * (nTx * sinY + nTz * cosY);
    st.roadPitch += (-Math.atan(nDhFwd) - st.roadPitch) * Math.min(1, 14 * dt);
    st.roadRoll += (0 - st.roadRoll) * Math.min(1, 14 * dt);
    const bankLift = Math.sin(cbank) * Math.min(cw * 0.5, Math.max(-cw * 0.5, latDist));
    const targetY = cy + bankLift * (latDist >= 0 ? 1 : 0.4);
    st.y += (targetY - st.y) * Math.min(1, 35 * dt);
    const segLen = Math.sqrt(segLenSq);
    const slope = (segB.y - segA.y) / segLen;
    st.vx -= 9.81 * slope * segA.tx * dt;
    st.vz -= 9.81 * slope * segA.tz * dt;
    const bankPull = 9.81 * Math.sin(st.trackBank);
    st.vx -= bankPull * nxU * dt;
    st.vz -= bankPull * nzU * dt;

    tel.circuitSector = nd0.name;
    const lapSec = (nowMs - st.nurbStartTime) / 1000;
    if (st.nurbLastIdx > N * 0.88 && bestIdx < N * 0.12 && lapSec > 10) {
      if (!st.bestLapSec || lapSec < st.bestLapSec) {
        st.bestLapSec = lapSec;
        const mins = Math.floor(lapSec / 60);
        const secs = (lapSec % 60).toFixed(2).padStart(5, '0');
        tel.circuitBestText = `BEST ${mins}:${secs}`;
        if (!ctx.overrideFz && !ctx.isAi) UmouSettings.saveBestLap(wld.activeWorld, cp.carId || 'r33', lapSec);
      }
      st.nurbStartTime = nowMs;
    }
    st.nurbLastIdx = bestIdx;
  } else if (wld.activeWorld === 'docks' && st.x >= 392 && !wld.disableArenaBounds) {
    st.y = 0; st.trackBank = 0; st.roadPitch = 0; st.roadRoll = 0; st.roadSlopeSin = 0;
    st.z = THREE.MathUtils.clamp(st.z, -16.8, 16.8);
    if (st.x >= 1430 && st.dragLoopKm < 999) {
      st.x -= 1000;
      if (ev) ev.dragCamShiftX -= 1000;
      st.dragLoopKm += 1;
    } else if (st.x < 430 && st.dragLoopKm > 0) {
      st.x += 1000;
      if (ev) ev.dragCamShiftX += 1000;
      st.dragLoopKm -= 1;
    } else if (st.dragLoopKm >= 999) {
      st.x = Math.min(st.x, 1430);
    }
  } else if (!wld.disableArenaBounds) {
    const arenaHalf = wld.arenaHalf || ARENA_HALF;
    st.y = 0; st.trackBank = 0; st.roadPitch = 0; st.roadRoll = 0; st.roadSlopeSin = 0;
    st.x = Math.max(st.x, -arenaHalf + 3);
    if (Math.abs(st.z) > 22) {
      st.x = Math.min(st.x, arenaHalf - 3);
    }
    st.z = THREE.MathUtils.clamp(st.z, -arenaHalf + 3, arenaHalf - 3);
  }

  // 4-Wheel Individual Contact Patch Detection (tarmac / rumble kerb / grass / bowl profile)
  if (!st.wheelSurfaceMu) st.wheelSurfaceMu = [1, 1, 1, 1];
  if (!st.wheelGroundOffset) st.wheelGroundOffset = [0, 0, 0, 0];
  if (!st.wheelOnKerb) st.wheelOnKerb = [false, false, false, false];
  if (!st.wheelOnGrass) st.wheelOnGrass = [false, false, false, false];
  if (wld.activeWorld === 'nring' && wld.nringNodes && wld.nringNodes.length > 0) {
    const ndW = wld.nringNodes[wld.nringClosestIdx];
    const xsW = st._nringXs || ndW;
    const cxW = st._nringCx !== undefined ? st._nringCx : ndW.x;
    const czW = st._nringCz !== undefined ? st._nringCz : ndW.z;
    const nxW = st._nringNx !== undefined ? st._nringNx : ndW.nx;
    const nzW = st._nringNz !== undefined ? st._nringNz : ndW.nz;
    const kerbW = st._nringKerb !== undefined ? st._nringKerb : ndW.kerb;
    const distW = st._nringDist !== undefined ? st._nringDist : ndW.dist;
    const hwW = xsW.w * 0.5;
    const cLatC = (st.x - cxW) * nxW + (st.z - czW) * nzW;
    const baseCrossC = nringCross(xsW, cLatC);
    const baseSlopeC = nringCrossSlope(xsW, cLatC);
    for (let i = 0; i < 4; i++) {
      const w = WHEEL_OFFSETS[i];
      const wx = st.x + w.x * cosY + w.z * sinY;
      const wz = st.z - w.x * sinY + w.z * cosY;
      const wLat = (wx - cxW) * nxW + (wz - czW) * nzW;
      const absWL = Math.abs(wLat);
      const roadDelta = nringCross(xsW, wLat) - (baseCrossC + baseSlopeC * (wLat - cLatC));
      const onKerb = kerbW !== 0 && Math.sign(wLat) === kerbW && absWL >= hwW - 0.25 && absWL <= hwW + 0.95;
      const onGrassW = absWL > hwW + 1.0;
      st.wheelOnKerb[i] = onKerb;
      st.wheelOnGrass[i] = onGrassW;
      if (onGrassW) {
        st.wheelSurfaceMu[i] = 0.76;
        const vergeFrac = THREE.MathUtils.clamp((absWL - hwW) / 2.4, 0, 1);
        st.wheelGroundOffset[i] = roadDelta - 0.02 - 0.16 * vergeFrac;
        if (speed > 2.5) {
          st.wheelOmega[i] *= (1 - 0.06 * dt);
          st.rollVel += (w.isLeft ? -1 : 1) * Math.sin(st.simTime * 68 + i) * 0.14 * dt * 18;
        }
      } else if (onKerb) {
        st.wheelSurfaceMu[i] = w.isFront ? 1.04 : 1.01;
        const kFrac = THREE.MathUtils.clamp((absWL - (hwW - 0.25)) / 1.20, 0, 1);
        const rib = Math.max(0, Math.sin((distW + w.z) * 3.8)) * 0.016;
        st.wheelGroundOffset[i] = roadDelta + 0.032 + kFrac * 0.030 + rib;
        if (speed > 3.5) {
          st.rollVel += (w.isLeft ? 1 : -1) * rib * 2.4 * dt * 18;
          st.pitchVel += (w.isFront ? -1 : 1) * rib * 1.6 * dt * 18;
        }
      } else {
        st.wheelSurfaceMu[i] = w.isFront ? 1.09 : 1.12;
        st.wheelGroundOffset[i] = roadDelta;
      }
    }
  } else if ((wld.activeWorld === 'touge' && wld.tougeNodes && wld.tougeNodes.length > 0) ||
             (wld.activeWorld === 'corkscrew' && wld.corkscrewNodes && wld.corkscrewNodes.length > 0) ||
             (wld.activeWorld === 'circuit' && wld.circuitNodes && wld.circuitNodes.length > 0) ||
             (wld.activeWorld === 'custom' && wld.customNodes && wld.customNodes.length > 0)) {
    const ndW = wld.activeWorld === 'touge' ? wld.tougeNodes[wld.tougeClosestIdx] : (wld.activeWorld === 'corkscrew' ? wld.corkscrewNodes[wld.corkscrewClosestIdx] : (wld.activeWorld === 'custom' ? wld.customNodes[wld.customClosestIdx] : wld.circuitNodes[wld.circuitClosestIdx]));
    const nxW = ndW.nx, nzW = ndW.nz, hwW = ndW.w * 0.5;
    for (let i = 0; i < 4; i++) {
      const w = WHEEL_OFFSETS[i];
      const wx = st.x + w.x * cosY + w.z * sinY;
      const wz = st.z - w.x * sinY + w.z * cosY;
      const wLat = (wx - ndW.x) * nxW + (wz - ndW.z) * nzW;
      const absWL = Math.abs(wLat);
      const onKerb = wld.activeWorld !== 'custom' && absWL >= hwW - 0.25 && absWL <= hwW + 0.90;
      const onGrassW = absWL > hwW + 1.0;
      st.wheelOnKerb[i] = onKerb;
      st.wheelOnGrass[i] = onGrassW;
      if (onGrassW) {
        st.wheelSurfaceMu[i] = 0.76;
        st.wheelGroundOffset[i] = wld.activeWorld === 'custom' ? -0.02 : -0.045;
        if (speed > 2.5) st.wheelOmega[i] *= (1 - 0.06 * dt);
      } else if (onKerb) {
        st.wheelSurfaceMu[i] = 0.93;
        const kFrac = THREE.MathUtils.clamp((absWL - (hwW - 0.25)) / 1.15, 0, 1);
        const rib = Math.max(0, Math.sin((wx + wz) * 3.6)) * 0.016;
        st.wheelGroundOffset[i] = 0.030 + kFrac * 0.026 + rib;
        if (speed > 3.5) st.rollVel += (w.isLeft ? 1 : -1) * rib * 2.2 * dt * 18;
      } else {
        st.wheelSurfaceMu[i] = 1.0;
        st.wheelGroundOffset[i] = 0;
      }
    }
  } else {
    for (let i = 0; i < 4; i++) {
      st.wheelSurfaceMu[i] = 1.0;
      st.wheelGroundOffset[i] = 0;
      st.wheelOnKerb[i] = false;
      st.wheelOnGrass[i] = false;
    }
  }
  {
    const gO = st.wheelGroundOffset;
    const fMean = 0.5 * ((gO[0] || 0) + (gO[1] || 0));
    const rMean = 0.5 * ((gO[2] || 0) + (gO[3] || 0));
    const lMean = 0.5 * ((gO[0] || 0) + (gO[2] || 0));
    const rSideMean = 0.5 * ((gO[1] || 0) + (gO[3] || 0));
    const tgtOffPitch = THREE.MathUtils.clamp(-Math.atan2(fMean - rMean, Math.max(1.2, cp.wheelbase)), -0.35, 0.35);
    const tgtOffRoll = THREE.MathUtils.clamp(Math.atan2(lMean - rSideMean, Math.max(1.0, cp.trackWidth)), -0.35, 0.35);
    const offAlpha = 1 - Math.exp(-16.0 * dt);
    st.groundOffPitch = (st.groundOffPitch || 0) + (tgtOffPitch - (st.groundOffPitch || 0)) * offAlpha;
    st.groundOffRoll = (st.groundOffRoll || 0) + (tgtOffRoll - (st.groundOffRoll || 0)) * offAlpha;
  }

  // Pure Single-Equation Vertical Suspension Physics (no jump triggers, no airborne state machine):
  // Tire normal load & wheel liftoff emerge continuously from 1-sided spring-damper compression
  const groundY = st.y;
  const slopeRoadVy = vFwd * (st.roadSlopeSin || 0);
  let actualRoadVy = (st.prevRoadYValid && st.prevGroundY !== undefined)
    ? THREE.MathUtils.clamp((groundY - st.prevGroundY) / dt, -25, 25)
    : slopeRoadVy;
  if (wld.activeWorld === 'bayline' || wld.activeWorld === 'shuto') {
    actualRoadVy = THREE.MathUtils.clamp(actualRoadVy, slopeRoadVy - 0.35, slopeRoadVy + 0.35);
  }
  const roadVy = st.prevRoadYValid ? (wld.activeWorld === 'shuto' ? (0.85 * slopeRoadVy + 0.15 * actualRoadVy) : (0.35 * slopeRoadVy + 0.65 * actualRoadVy)) : slopeRoadVy;
  st.prevGroundY = groundY;
  if (st.prevRoadYValid) {
    const kCorner = isRealMode
      ? (0.5 * (setup.frontSpringNmm + setup.rearSpringNmm) * 1450)
      : 105000;
    const dampMul = isRealMode ? (0.5 * (setup.frontDamperRatio + setup.rearDamperRatio) * 1.38) : 1.32;
    const cBase = 2.0 * dampMul * Math.sqrt(kCorner * (cp.mass * 0.25));
    const sag0 = (cp.mass * 9.81) / (4 * kCorner);
    const bodyY = st.physY !== undefined ? st.physY : groundY;
    const comp = (groundY + sag0) - bodyY;
    const relVy = (st.vy || 0) - roadVy;
    const cEff = relVy > 0 ? (cBase * 1.25) : (cBase * 1.05);
    const bumpStopMul = comp > (sag0 + 0.08) ? 1.85 : 1.0;
    const fSpringTotal = comp > 0 ? Math.max(0, 4 * kCorner * bumpStopMul * comp - 4 * cEff * relVy) : 0;
    const aVert = (fSpringTotal - cp.mass * 9.81 - downforceTotal) / cp.mass;
    st.vy = (st.vy || 0) + aVert * dt;
    st.physY = bodyY + st.vy * dt;
    if (st.physY < groundY - 0.11) {
      st.physY = groundY - 0.11;
      if (st.vy < roadVy) st.vy = roadVy;
    }
    const eqLoad = Math.max(400, cp.mass * 9.81 + downforceTotal);
    // Tires remain in ground contact within normal suspension droop travel (90mm); only drop to 0 on true airborne crests
    const liftAboveGround = st.physY - groundY;
    const rawContactScale = liftAboveGround < 0.090
      ? THREE.MathUtils.clamp(fSpringTotal / eqLoad, 0.62, 1.35)
      : THREE.MathUtils.clamp(1.0 - (liftAboveGround - 0.090) / 0.045, 0.0, 0.62);
    st.contactScale = (st.contactScale !== undefined ? st.contactScale : 1.0) + (rawContactScale - (st.contactScale !== undefined ? st.contactScale : 1.0)) * Math.min(1, 24 * dt);
    // Smoothly lift chassis/tires above groundY only when suspension extends past droop sag
    const droopLift = st.physY - (groundY + sag0 * 0.75);
    st.y = droopLift > 0 ? (groundY + droopLift) : groundY;
    st.heave = THREE.MathUtils.clamp(st.physY - groundY, -0.055, sag0 * 0.75);
    if (fSpringTotal <= 1e-3) {
      st.pitchVel *= (1 - 1.8 * dt);
      st.rollVel *= (1 - 1.8 * dt);
    }
  } else {
    st.prevRoadYValid = true;
    st.physY = groundY;
    st.vy = roadVy;
    st.contactScale = 1.0;
    st.heave = 0;
  }
  st.prevRoadY = groundY;

  // Per-car redline-aware AT Transmission (theoretical gearMaxSpeeds + wheelspin inhibit + anti-hunting)
  let drivenAvgOmega = 0;
  for (let i = 0; i < 4; i++) drivenAvgOmega += driveWeight[i] * st.wheelOmega[i];
  const wheelSpeedKmh = Math.abs(drivenAvgOmega * cp.wheelRadius * 3.6);

  if (st.atCooldown > 0) st.atCooldown = Math.max(0, st.atCooldown - dt);
  if (!inp.manualTrans && st.shiftTimer <= 0 && st.atCooldown <= 0 && !wantReverse) {
    const groundKmh = speed * 3.6;
    const spanRpm = cp.redlineRpm - cp.idleRpm;
    // Sporty progressive upshift: smooth ~55% RPM at cruise, full 94% redline pull at WOT
    const thrCurve = Math.pow(THREE.MathUtils.clamp(rawThrottle, 0, 1), 0.85);
    const atUpBase = cp.atUpshiftBase !== undefined ? cp.atUpshiftBase : 0.60;
    const atUpSpan = cp.atUpshiftSpan !== undefined ? cp.atUpshiftSpan : 0.36;
    const upshiftRpm = cp.idleRpm + spanRpm * (atUpBase + thrCurve * atUpSpan);
    const curMaxKmh = cp.gearMaxSpeeds[st.gear - 1];
    const prevMaxKmh = st.gear > 1 ? cp.gearMaxSpeeds[st.gear - 2] : 0;
    const notExcessiveSpin = groundKmh > curMaxKmh * 0.56 || wheelSpeedKmh < curMaxKmh * 1.04;
    const holdGearInSlide = absSlipB > 0.14 && rawThrottle > 0.35 && st.rpm < cp.redlineRpm * 0.96;
    // Prevent unwanted upshift when briefly lifting throttle mid-corner
    const holdGearInCorner = Math.abs(st.steerAngle) > 0.14 && rawThrottle < 0.22 && st.rpm < cp.redlineRpm * 0.94;

    const nearLimiter = st.rpm >= cp.redlineRpm * 0.94;
    if (st.gear < 5 && !holdGearInCorner && footBrake < 0.12 && (groundKmh > curMaxKmh * 0.35 && ((st.rpm >= upshiftRpm && !holdGearInSlide && groundKmh > curMaxKmh * 0.45 && notExcessiveSpin) || (nearLimiter && rawThrottle > 0.35)))) {
      st.gear++;
      st.shiftTimer = 0.08;
      st.shiftDir = 1;
      st.atCooldown = 0.36;
      if (ev) {
        ev.shiftClunk = true;
        if (st.boost > 0.25 && st.rpm > 4800) ev.bovPop = true;
      }
    } else if (st.gear > 1) {
      const atKd = cp.atKickdown !== undefined ? cp.atKickdown : 0.72;
      const atBd = cp.atBrakeDown !== undefined ? cp.atBrakeDown : 0.56;
      const kickdownRpm = absSlipB > 0.14 ? cp.redlineRpm * Math.min(0.84, atKd + 0.06) : cp.redlineRpm * atKd;
      const kickdown = rawThrottle > 0.65 && st.rpm < kickdownRpm && groundKmh < prevMaxKmh * 0.90;
      const brakingDown = footBrake > 0.20 && st.rpm < cp.idleRpm + spanRpm * atBd && groundKmh < prevMaxKmh * 0.89;
      const decelDown = st.rpm < cp.idleRpm + spanRpm * 0.40 && groundKmh < prevMaxKmh * 0.82;
      if (kickdown || brakingDown || decelDown) {
        const nextRatio = cp.gearRatios[st.gear - 2] * cp.finalDrive;
        const projectedRpm = (Math.max(0, drivenAvgOmega) * nextRatio * 30) / Math.PI;
        if (projectedRpm < cp.redlineRpm * 0.93) { // Prevent over-rev downshift!
          st.gear--;
          st.shiftTimer = 0.11;
          st.shiftDir = -1;
          st.atCooldown = brakingDown ? 0.24 : 0.34;
          st.downshiftTargetRpm = THREE.MathUtils.clamp(projectedRpm, cp.idleRpm, cp.redlineRpm - 250);
          if (ev) ev.shiftClunk = true;
        }
      }
    }
  }

  // Drift Scoring Logic (with wall hit confiscation & grass penalty)
  const kmh = speed * 3.6;
  const driftAngleDeg = Math.abs(Math.atan2(vLat, Math.max(2.0, Math.abs(vFwd))) * 180 / Math.PI);
  const isDrifting = kmh > 18 && driftAngleDeg > 14 && driftAngleDeg < 82;
  const hitWall = !!(ev && ev.impactStrength > 0.15);

  tel.isDrifting = isDrifting && !hitWall;
  tel.driftAngleDeg = driftAngleDeg;
  if (hitWall) {
    if (st.currentCombo > 0) {
      ev.wallHitLost = Math.round(st.currentCombo);
    }
    st.currentCombo = 0;
    st.driftTimer = 0;
    st.comboMult = 1.0;
  } else if (isDrifting) {
    const grassCount = st.wheelOnGrass
      ? ((st.wheelOnGrass[0] ? 1 : 0) + (st.wheelOnGrass[1] ? 1 : 0) + (st.wheelOnGrass[2] ? 1 : 0) + (st.wheelOnGrass[3] ? 1 : 0))
      : 0;
    const grassMul = grassCount >= 4 ? 0.0 : (grassCount >= 2 ? 0.5 : 1.0);
    if (grassMul > 0) {
      st.driftTimer += dt;
      st.comboMult = Math.min(5.0, 1.0 + Math.floor(st.driftTimer / 1.5) * 0.5);
      st.currentCombo += driftAngleDeg * kmh * 0.045 * dt * st.comboMult * grassMul;
    }
  } else {
    if (st.currentCombo > 50) {
      const pts = Math.round(st.currentCombo);
      st.totalScore += pts;
      if (pts > st.bestCombo) st.bestCombo = pts;
      tel.scoreDirty = true;
    }
    st.currentCombo = 0;
    st.driftTimer = 0;
    st.comboMult = 1.0;
  }

  const trueGroundKmh = speed * 3.6;
  st.displaySpeedKmh += (trueGroundKmh - st.displaySpeedKmh) * Math.min(1, 20.0 * dt);

  if (st.x >= 392 && st.dragRunning) {
    const totalDistM = Math.max(0, st.dragLoopKm * 1000 + (st.x - 430));
    const elapsed = (nowMs - st.dragStartTime) / 1000;
    if (!st.dragTime0100 && kmh >= 100) st.dragTime0100 = elapsed;
    if (!st.dragTime400 && totalDistM >= 400) { st.dragTime400 = elapsed; tel.drag400Kmh = kmh; }
    if (!st.dragTime1000 && totalDistM >= 1000) { st.dragTime1000 = elapsed; tel.drag1000Kmh = kmh; }
  }

  const totalFzAll = Fz[0] + Fz[1] + Fz[2] + Fz[3];
  tel.avgSlipDeg = avgSlipDeg;
  tel.engineTorque = combustionT - frictionT;
  tel.powerKw = (tel.engineTorque * st.rpm) / 9549.3;
  tel.bodySlipDeg = speed > 1.5 ? (Math.atan2(vLat, Math.abs(vFwd)) * 180 / Math.PI) : 0;
  tel.maxSlip = maxWheelSlipIntensity;
  tel.frontPct = totalFzAll > 1e-3 ? Math.round(((Fz[0] + Fz[1]) / totalFzAll) * 100) : 50;
  tel.speed = speed;
  tel.kmh = kmh;
  tel.effThrottle = effThrottle;
  tel.throttle = throttle;
  tel.handBrake = handBrake;
  tel.handBrakeRaw = handBrakeRaw;
  tel.isReversing = wantReverse;
  tel.clutchState = st.clutchState;
  tel.clutchEngage = clutchEngage;
  tel.clutchSlipOmega = wE_new - (drivenAvgOmega * signedTotalRatio);
  tel.transRpm = Math.abs(drivenAvgOmega * signedTotalRatio * 30 / Math.PI);
  tel.transmittedTorque = clutchTorque;
  tel.manifoldPressureKpa = st.manifoldPressureKpa;
  tel.exhaustEnergy = exhaustEnergy;
  tel.exhaustTempC = st.exhaustTempC;
  tel.turboRpm = st.turboRpm;
  tel.bovVentFlow = st.bovVentFlow;
  tel.fuelCut = fuelCut;
  tel.totalWheelFrictionPower = totalWheelFrictionPower;
  tel.engineLoad = THREE.MathUtils.clamp(effThrottle * (0.4 + 0.6 * (st.manifoldPressureKpa / P_ATM)), 0, 1.5);
}

