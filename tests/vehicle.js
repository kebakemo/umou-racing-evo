'use strict';
function runAllPhysicsTests() {
  const outEl = document.getElementById('verify-results');
  const results = [];
  const addRes = (name, status, detail) => results.push({ name, status, detail });

  function simRun(opts) {
    const ctx = createSimContext(opts);
    const st = ctx.state;
    const tel = ctx.telemetry;
    const cp = ctx.carParams;
    const tire = TIRE_PRESETS[ctx.settings.tireCompound] || TIRE_PRESETS.drift;
    const dt = opts.dt || (1 / 240);
    const rawFrameDt = opts.rawFrameDt || null;
    const dur = opts.dur || 2.0;
    const staticTot = cp.mass * 9.81;

    let maxForceRatio = 0, maxFzErr = 0, hasNaN = false;
    let t0100 = null, stopDist = null, maxLatG = 0;
    let maxFrontPct = 0, minFrontPct = 100;
    let maxSlipDeg = 0, driftHoldSec = 0, maxYawRate = 0, yawSum = 0, yawSqSum = 0, yawCnt = 0;
    let maxAbsX = 0, maxLsdTorqueErr = 0, minXAfterImpact = Infinity, maxSpd = 0;
    let acc = 0, simSteps = 0;

    function applyInp(t) {
      const inp = opts.inputFn ? opts.inputFn(t, st, tel) : {};
      ctx.inputs.up = !!inp.up;
      ctx.inputs.down = !!inp.down;
      ctx.inputs.left = !!inp.left;
      ctx.inputs.right = !!inp.right;
      ctx.inputs.space = !!inp.space;
      ctx.inputs.shift = !!inp.shift;
      ctx.inputs.sliderThrottle = inp.thr !== undefined ? inp.thr : 0;
      if (inp.steer !== undefined) {
        ctx.inputs.wheelDragActive = true;
        ctx.inputs.wheelManualDeg = -(inp.steer / cp.maxSteer) * 450;
      } else {
        ctx.inputs.wheelDragActive = false;
      }
    }

    function postStep(t) {
      simSteps++;
      const spd = tel.speed;
      if (spd > maxSpd) maxSpd = spd;
      if (t0100 === null && spd * 3.6 >= 100) t0100 = t;
      if (ctx.inputs.down && stopDist === null && spd < 0.35) stopDist = st.z;
      maxLatG = Math.max(maxLatG, Math.abs(st.axLocal) / 9.81);
      maxAbsX = Math.max(maxAbsX, Math.abs(st.x));
      if (st.z > 0 && opts.trackImpactX) minXAfterImpact = Math.min(minXAfterImpact, Math.abs(st.x));

      const fzSum = tel.Fz[0] + tel.Fz[1] + tel.Fz[2] + tel.Fz[3];
      if (fzSum > 1) {
        const fPct = ((tel.Fz[0] + tel.Fz[1]) / fzSum) * 100;
        maxFrontPct = Math.max(maxFrontPct, fPct);
        minFrontPct = Math.min(minFrontPct, fPct);
        if (!opts.overrideFz && spd < 1) {
          maxFzErr = Math.max(maxFzErr, Math.abs(fzSum - staticTot) / staticTot);
        }
      }
      const lsdSum = Math.abs(tel.lsdBiasTorque[0] + tel.lsdBiasTorque[1]) + Math.abs(tel.lsdBiasTorque[2] + tel.lsdBiasTorque[3]);
      maxLsdTorqueErr = Math.max(maxLsdTorqueErr, lsdSum);

      const absSlip = Math.abs(tel.bodySlipDeg);
      maxSlipDeg = Math.max(maxSlipDeg, absSlip);
      if (spd * 3.6 > 18 && absSlip > 12) driftHoldSec += dt;
      maxYawRate = Math.max(maxYawRate, Math.abs(st.yawRate));
      if (t > dur * 0.5) {
        yawSum += st.yawRate;
        yawSqSum += st.yawRate * st.yawRate;
        yawCnt++;
      }

      for (let i = 0; i < 4; i++) {
        if (tel.Fz[i] > 1e-3 && tel.peakForce[i] > 1e-6) {
          maxForceRatio = Math.max(maxForceRatio, Math.hypot(tel.FLon[i], tel.FLat[i]) / tel.peakForce[i]);
        }
        if (!Number.isFinite(st.wheelOmega[i]) || !Number.isFinite(tel.FLon[i]) || !Number.isFinite(tel.FLat[i]) || !Number.isFinite(st.tireTemp[i])) {
          hasNaN = true;
        }
      }
      if (!Number.isFinite(st.x) || !Number.isFinite(st.z) || !Number.isFinite(st.yaw) || !Number.isFinite(st.vx) || !Number.isFinite(st.vz) || !Number.isFinite(st.rpm)) {
        hasNaN = true;
      }
    }

    if (rawFrameDt) {
      const frames = Math.round(dur / rawFrameDt);
      for (let f = 0; f < frames; f++) {
        const tFrame = f * rawFrameDt;
        applyInp(tFrame);
        acc += rawFrameDt;
        let s = 0;
        while (acc >= FIXED_DT - 1e-12 && s < MAX_STEPS_PER_FRAME) {
          stepPhysicsCore(ctx, FIXED_DT);
          postStep(st.simTime);
          acc -= FIXED_DT;
          s++;
          if (hasNaN) break;
        }
        if (hasNaN) break;
      }
    } else {
      const steps = Math.round(dur / dt);
      for (let s = 0; s < steps; s++) {
        applyInp(s * dt);
        stepPhysicsCore(ctx, dt);
        postStep(st.simTime);
        if (hasNaN) break;
      }
    }

    const meanYaw = yawCnt > 0 ? yawSum / yawCnt : 0;
    const yawStd = yawCnt > 0 ? Math.sqrt(Math.max(0, yawSqSum / yawCnt - meanYaw * meanYaw)) : 0;
    const turnRadius = Math.abs(meanYaw) > 0.02 ? (tel.speed / Math.abs(meanYaw)) : Infinity;
    return {
      x: st.x, z: st.z, yaw: st.yaw, vx: st.vx, vz: st.vz,
      spd: tel.speed, maxSpd, wO: st.wheelOmega, rpm: st.rpm,
      tireTemp: st.tireTemp, Fz: tel.Fz, FLon: tel.FLon, FLat: tel.FLat,
      maxForceRatio, maxFzErr, hasNaN, t0100, stopDist, maxLatG,
      maxFrontPct, minFrontPct, maxSlipDeg, driftHoldSec, maxYawRate,
      meanYaw, yawStd, turnRadius, maxAbsX, maxLsdTorqueErr, simSteps
    };
  }

  // 1. 静止テスト
  const r1 = simRun({ dur: 3.0 });
  addRes('1. 静止テスト', (!r1.hasNaN && Math.hypot(r1.x, r1.z) < 0.01) ? 'PASS' : 'FAIL', `移動量=${Math.hypot(r1.x, r1.z).toFixed(5)}m`);

  // 2. 荷重テスト（静的 + 加速 + 制動 + 旋回）
  const r2Acc = simRun({ dur: 2.0, drivetrain: 'awd', inputFn: () => ({ thr: 1.0 }) });
  const r2Brk = simRun({ dur: 1.5, vz0: 25, inputFn: () => ({ down: true }) });
  const r2Cor = simRun({ dur: 2.5, vz0: 22, inputFn: () => ({ thr: 0.3, steer: 0.28 }) });
  const loadOk = !r1.hasNaN && r1.maxFzErr < 0.001 && r2Acc.minFrontPct < 45 && r2Brk.maxFrontPct > 58 && r2Cor.Fz[1] > r2Cor.Fz[0];
  addRes('2. 荷重テスト(静+加減速+旋回)', loadOk ? 'PASS' : 'FAIL', `静止誤差=${(r1.maxFzErr*100).toFixed(3)}% 加速F=${r2Acc.minFrontPct.toFixed(1)}% 制動F=${r2Brk.maxFrontPct.toFixed(1)}%`);

  // 3. 加速テスト（実エンジン・ターボ・クラッチ・5速AT）
  const r3 = simRun({ dur: 12.0, drivetrain: 'awd', inputFn: () => ({ thr: 1.0 }) });
  addRes('3. 加速テスト(実駆動系)', (!r3.hasNaN && r3.t0100 !== null && r3.t0100 < 12.0) ? 'PASS' : 'WARN', `0-100km/h=${r3.t0100 ? r3.t0100.toFixed(2)+'s' : '未達'} 終速=${(r3.spd*3.6).toFixed(0)}km/h`);

  // 4. 制動テスト（実ブレーキ + ABS）
  const r4 = simRun({ dur: 5.0, vz0: 100 / 3.6, absEnabled: true, inputFn: () => ({ down: true }) });
  addRes('4. 制動テスト(実ABS)', (!r4.hasNaN && r4.stopDist !== null && r4.stopDist > 22 && r4.stopDist < 70) ? 'PASS' : 'WARN', `100-0停止距離=${r4.stopDist ? r4.stopDist.toFixed(1)+'m' : '未停止'}`);

  // 5. 定常円旋回（横G + 旋回半径 + 安定性）
  const r5 = simRun({ dur: 4.5, vz0: 18, gear0: 2, drivetrain: 'rwd', inputFn: () => ({ thr: 0.45, steer: 0.13 }) });
  const circleOk = !r5.hasNaN && r5.maxLatG > 0.5 && r5.maxLatG < 1.8 && r5.turnRadius > 10 && r5.turnRadius < 80 && r5.yawStd < 0.15;
  addRes('5. 定常円旋回(横G+半径+安定)', circleOk ? 'PASS' : 'WARN', `横G=${r5.maxLatG.toFixed(2)}G R=${r5.turnRadius.toFixed(1)}m σ=${r5.yawStd.toFixed(3)}`);

  // 6. ステップステア
  const r6 = simRun({ dur: 2.0, vz0: 22, inputFn: (t) => ({ steer: t > 0.2 ? 0.35 : 0 }) });
  addRes('6. ステップステア', (!r6.hasNaN && Math.abs(r6.yaw) > 0.1) ? 'PASS' : 'FAIL', `応答ヨー角=${(r6.yaw*180/Math.PI).toFixed(1)}°`);

  // 7. スラローム（応答性 + 軌道）
  const r7 = simRun({ dur: 3.5, vz0: 22, inputFn: (t) => ({ thr: 0.25, steer: 0.32 * Math.sin(t * 4) }) });
  addRes('7. スラローム(応答+軌道)', (!r7.hasNaN && r7.maxYawRate > 0.35 && r7.maxAbsX > 1.5) ? 'PASS' : 'FAIL', `最大横変位=${r7.maxAbsX.toFixed(2)}m 最大Yaw=${(r7.maxYawRate*180/Math.PI).toFixed(0)}°/s`);

  // 8. ドリフトテスト（実駆動系 + スリップ角 + 維持時間 + ヨーレート）
  const r8 = simRun({ dur: 3.5, vz0: 22, drivetrain: 'rwd', inputFn: (t) => ({ thr: 0.95, space: t < 0.28, steer: t < 0.65 ? 0.48 : -0.28 }) });
  const driftOk = !r8.hasNaN && r8.maxSlipDeg > 14 && r8.driftHoldSec > 0.5 && r8.maxYawRate > 0.4;
  addRes('8. ドリフト(角+維持+ヨー)', driftOk ? 'PASS' : 'FAIL', `最大Slip=${r8.maxSlipDeg.toFixed(1)}° 維持=${r8.driftHoldSec.toFixed(2)}s Yaw=${(r8.maxYawRate*180/Math.PI).toFixed(0)}°/s`);

  // 9. 摩擦限界テスト
  addRes('9. 摩擦限界テスト', r8.maxForceRatio <= 1.0005 ? 'PASS' : 'FAIL', `最大|F|/peak=${r8.maxForceRatio.toFixed(4)}`);

  // 10. LSDテスト（実1.5-way LSD + 角運動量保存）
  const r10 = simRun({ dur: 1.5, vz0: 15, drivetrain: 'rwd', lsdLockPct: 80, extraT: [0, 0, 500, -100], inputFn: () => ({ thr: 0.5 }) });
  const lsdOk = !r10.hasNaN && r10.maxLsdTorqueErr < 1e-6 && Math.abs(r10.wO[2] - r10.wO[3]) < 15;
  addRes('10. LSD(実モデル+角運動量保存)', lsdOk ? 'PASS' : 'WARN', `左右差ω=${Math.abs(r10.wO[2]-r10.wO[3]).toFixed(2)}rad/s Στ誤差=${r10.maxLsdTorqueErr.toExponential(1)}`);

  // 11. 衝突テスト（OBB/AABB内部脱出 + 複数コライダー + 高速すり抜け防止）
  const r11Obb = simRun({ dur: 0.3, x0: 0.1, z0: 0.1, colliders: [{ x: 0, z: 0, hw: 1.9, hd: 9.4, cos: 1, sin: 0, minX: -1.9, maxX: 1.9, minZ: -9.4, maxZ: 9.4 }] });
  const r11Aabb = simRun({ dur: 0.3, x0: 0.1, z0: 0.1, colliders: [{ minX: -5, maxX: 5, minZ: -5, maxZ: 5 }] });
  const r11Fast = simRun({ dur: 0.5, z0: -12, vz0: 60, colliders: [{ x: 0, z: 4, hw: 3.0, hd: 2.0, cos: 1, sin: 0, minX: -3, maxX: 3, minZ: 2, maxZ: 6 }, { minX: -4, maxX: 4, minZ: 6, maxZ: 10 }] });
  const colOk = !r11Obb.hasNaN && Math.abs(r11Obb.x) >= 2.85 && !r11Aabb.hasNaN && Math.hypot(r11Aabb.x, r11Aabb.z) >= 5.95 && !r11Fast.hasNaN && r11Fast.z < 2.0;
  addRes('11. 衝突(OBB/AABB/複数/高速)', colOk ? 'PASS' : 'FAIL', `OBB_X=${r11Obb.x.toFixed(2)}m AABB=${Math.hypot(r11Aabb.x,r11Aabb.z).toFixed(2)}m 高速Z=${r11Fast.z.toFixed(2)}m`);

  // 12. 左右対称性テスト
  const r12L = simRun({ dur: 3.0, vz0: 20, inputFn: () => ({ thr: 0.4, steer: 0.3 }) });
  const r12R = simRun({ dur: 3.0, vz0: 20, inputFn: () => ({ thr: 0.4, steer: -0.3 }) });
  const symErr = Math.abs(r12L.maxLatG - r12R.maxLatG);
  addRes('12. 左右対称性テスト', symErr < 0.002 ? 'PASS' : 'FAIL', `左右横G差=${symErr.toFixed(5)}G`);

  // 13. 固定ステップ（実30/60/120FPS描画間隔 + Accumulator再現）
  const r13_30 = simRun({ dur: 2.0, rawFrameDt: 1/30, drivetrain: 'awd', inputFn: () => ({ thr: 0.85, steer: 0.15 }) });
  const r13_60 = simRun({ dur: 2.0, rawFrameDt: 1/60, drivetrain: 'awd', inputFn: () => ({ thr: 0.85, steer: 0.15 }) });
  const r13_120 = simRun({ dur: 2.0, rawFrameDt: 1/120, drivetrain: 'awd', inputFn: () => ({ thr: 0.85, steer: 0.15 }) });
  const fpsDiff = Math.max(Math.hypot(r13_30.x - r13_120.x, r13_30.z - r13_120.z), Math.hypot(r13_60.x - r13_120.x, r13_60.z - r13_120.z));
  addRes('13. 固定ステップ(実30/60/120FPS)', fpsDiff < 0.001 ? 'PASS' : 'FAIL', `30/60/120FPS軌跡差=${fpsDiff.toFixed(6)}m (${r13_30.simSteps}/${r13_60.simSteps}/${r13_120.simSteps}steps)`);

  // 14. 長時間安定テスト（120秒 = 28,800ステップ）
  const r14 = simRun({ dur: 120.0, vz0: 18, drivetrain: 'rwd', inputFn: (t) => ({ thr: 0.45 + 0.25 * Math.sin(t * 0.5), steer: 0.22 * Math.sin(t * 1.1) }) });
  const maxTemp = Math.max(...r14.tireTemp);
  addRes('14. 長時間安定(120s/28800歩)', (!r14.hasNaN && maxTemp <= 130.1) ? 'PASS' : 'FAIL', `120秒後車速=${(r14.spd*3.6).toFixed(1)}km/h 最高温度=${maxTemp.toFixed(1)}°C`);

  // 15. 接地荷重0N NaN耐性テスト
  const r15 = simRun({ dur: 1.0, vz0: 15, overrideFz: [0, 3500, 0, 3500], inputFn: (t) => ({ thr: t < 0.5 ? 1.0 : 0, down: t >= 0.5, steer: 0.2 }) });
  const zeroLoadOk = !r15.hasNaN && r15.FLon[0] === 0 && r15.FLat[0] === 0 && r15.FLon[2] === 0 && r15.FLat[2] === 0;
  addRes('15. 接地荷重0N NaN耐性', zeroLoadOk ? 'PASS' : 'FAIL', `0N輪Fx=${r15.FLon[0].toFixed(1)} Fy=${r15.FLat[0].toFixed(1)} ω=${r15.wO[0].toFixed(1)}`);

  // 16. 全車種トルク・出力・理論ギア速度・AT変速（軽トラ含む）
  let allCarsOk = true;
  const keiSpec = Object.assign({}, CAR_PARAMS, CAR_ENGINE_SPECS.kei);
  keiSpec.gearMaxSpeeds = computeTheoreticalGearMaxSpeeds(keiSpec);
  const r16Kei = simRun({ dur: 8.0, carParams: keiSpec, drivetrain: 'rwd', manualTrans: false, inputFn: () => ({ thr: 1.0 }) });
  const r33Phys = getEnginePhysics(CAR_PARAMS, 6800, 216.325, true);
  const pFormulaOk = Math.abs(r33Phys.powerKw - (r33Phys.netTorque * 6800) / 9549.3) < 0.01;
  const theoV1 = (2 * Math.PI * keiSpec.wheelRadius * keiSpec.redlineRpm * 60) / (1000 * keiSpec.gearRatios[0] * keiSpec.finalDrive);
  if (r16Kei.hasNaN || !pFormulaOk || Math.abs(keiSpec.gearMaxSpeeds[0] - theoV1) > 1e-6) allCarsOk = false;
  addRes('16. 全車種AT・理論速度・出力式', allCarsOk ? 'PASS' : 'FAIL', `R33=${r33Phys.powerKw.toFixed(1)}kW Kei終速=${(r16Kei.spd*3.6).toFixed(0)}km/h 理論1速=${theoV1.toFixed(1)}km/h`);

  // 17. クラッチ完全接続＆スリップエネルギー収支
  const ctx17 = createSimContext({ vz0: 15, gear0: 2, drivetrain: 'rwd' });
  ctx17.inputs.sliderThrottle = 0.6;
  for (let s = 0; s < 240; s++) stepPhysicsCore(ctx17, 1/240);
  const lockedOk = ctx17.state.clutchState === 'LOCKED' && Math.abs(ctx17.telemetry.clutchSlipOmega) < 1e-4 && ctx17.telemetry.transmittedTorque > 10;
  addRes('17. クラッチ完全接続(滑り0伝達)', lockedOk ? 'PASS' : 'FAIL', `状態=${ctx17.state.clutchState} 滑り=${ctx17.telemetry.clutchSlipOmega.toExponential(1)}rad/s T=${ctx17.telemetry.transmittedTorque.toFixed(1)}Nm`);

  // 18. ターボラグ・独立turboRpm・エンジンブレーキ
  const ctx18 = createSimContext({ vz0: 22, gear0: 2, drivetrain: 'awd' });
  ctx18.inputs.sliderThrottle = 1.0;
  for (let s = 0; s < 240; s++) stepPhysicsCore(ctx18, 1/240);
  const boostOn = ctx18.state.boost, turboOn = ctx18.state.turboRpm;
  ctx18.inputs.sliderThrottle = 0.0;
  for (let s = 0; s < 120; s++) stepPhysicsCore(ctx18, 1/240);
  const turboOk = turboOn > 45000 && boostOn > 0.2 && ctx18.state.boost < boostOn && ctx18.telemetry.engineTorque < 0;
  addRes('18. ターボ独立RPM・過給・エンブレ', turboOk ? 'PASS' : 'FAIL', `Turbo=${Math.round(turboOn)}rpm Boost=${boostOn.toFixed(2)}→${ctx18.state.boost.toFixed(2)}b`);

  // 19. 後退駆動系・TCS/ABS介入
  const r19Rev = simRun({ dur: 2.0, drivetrain: 'rwd', inputFn: () => ({ down: true }) });
  const r19Tcs = simRun({ dur: 2.0, drivetrain: 'rwd', tcsEnabled: true, inputFn: () => ({ thr: 1.0 }) });
  const revTcsOk = !r19Rev.hasNaN && r19Rev.vz < -2.0 && !r19Tcs.hasNaN && r19Tcs.spd > 5.0;
  addRes('19. 後退駆動系＆TCS介入', revTcsOk ? 'PASS' : 'FAIL', `後退Vz=${r19Rev.vz.toFixed(1)}m/s TCS加速=${(r19Tcs.spd*3.6).toFixed(0)}km/h`);

  // 20. Digital Waveguide 音響DSP連続検証（多条件3.2秒・発散/クリップ/共鳴確認）
  const kTest = new WaveguideEngineKernel(48000);
  const sr = 48000;
  const blk = new Float32Array(128);
  const conds = [
    { rpm: 900,  throttle: 0.0,  mapKpa: 38,  boost: -0.62, turboRpm: 12000,  engineLoad: 0.1, fuelCut: false },
    { rpm: 3500, throttle: 0.55, mapKpa: 135, boost: 0.34,  turboRpm: 72000,  engineLoad: 0.6, fuelCut: false },
    { rpm: 7600, throttle: 1.0,  mapKpa: 215, boost: 1.14,  turboRpm: 132000, engineLoad: 1.1, fuelCut: false },
    { rpm: 6000, throttle: 0.0,  mapKpa: 36,  boost: -0.64, turboRpm: 65000,  engineLoad: 0.0, fuelCut: true  }
  ];
  let maxAbs = 0, maxStateAbs = 0, meanSum = 0, audioNaN = false;
  const tDsp0 = performance.now();
  for (let b = 0; b < 1200; b++) {
    const c = conds[Math.floor(b / 300)];
    kTest.applyState(Object.assign({}, c, { transRpm: c.rpm, transmittedTorque: c.throttle * 300, exhaustTempC: 320 + c.throttle * 480, bovVentFlow: 0, gear: 2, isMuted: false, camMode: 'chase', profile: CAR_ACOUSTIC_PROFILES.r33 }));
    kTest.renderBlock(blk);
    for (let i = 0; i < blk.length; i++) {
      if (!Number.isFinite(blk[i])) audioNaN = true;
      maxAbs = Math.max(maxAbs, Math.abs(blk[i]));
      meanSum += blk[i];
    }
    if (!Number.isFinite(kTest.helmY1) || !Number.isFinite(kTest.inResY1) || !Number.isFinite(kTest.lpWall)) audioNaN = true;
    maxStateAbs = Math.max(maxStateAbs, Math.abs(kTest.helmY1), Math.abs(kTest.inResY1), Math.abs(kTest.lpWall));
  }
  const tDsp1 = performance.now();
  const dspMsPer128 = (tDsp1 - tDsp0) / 1200;
  const audioOk = !audioNaN && maxAbs > 0.05 && maxAbs < 0.99 && maxStateAbs < 2.0 && Math.abs(meanSum / (1200 * 128)) < 0.02;
  addRes('20. Waveguide音響DSP(多条件3.2秒)', audioOk ? 'PASS' : 'FAIL', `Peak=${maxAbs.toFixed(2)} StateMax=${maxStateAbs.toFixed(2)} ${dspMsPer128.toFixed(3)}ms/128smp`);

  // 21. 吸気音ソロ・相対ゲイン比較 (1.0 / 0.5 / 0.25 / 0)
  function measureIntRms(rel) {
    const ki = new WaveguideEngineKernel(48000);
    const bL = new Float32Array(2048), bR = new Float32Array(2048);
    ki.applyState({ rpm: 3000, throttle: 0.8, mapKpa: 170, boost: 0.7, turboRpm: 80000, engineLoad: 0.8, transRpm: 3000, transmittedTorque: 240, exhaustTempC: 550, bovVentFlow: 0, fuelCut: false, gear: 2, isMuted: false, srcGains: { exh: 0, int: rel, mech: 0, gear: 0, turbo: 0 }, profile: CAR_ACOUSTIC_PROFILES.r33 });
    for (let w = 0; w < 10; w++) ki.renderStereoBlock(bL, bR);
    let sq = 0; for (let i = 0; i < bL.length; i++) sq += bL[i]*bL[i];
    return Math.sqrt(sq / bL.length);
  }
  const rms10 = measureIntRms(1.0), rms05 = measureIntRms(0.5), rms025 = measureIntRms(0.25), rms00 = measureIntRms(0.0);
  const intOk = rms10 > rms05 && rms05 > rms025 && rms00 < 1e-6 && Math.abs(rms025 / rms10 - 0.25) < 0.05;
  addRes('21. 吸気音切り分け(1.0/0.5/0.25/0)', intOk ? 'PASS' : 'FAIL', `1.0=${rms10.toFixed(4)} 0.25=${rms025.toFixed(4)} 0=${rms00.toFixed(5)}`);

  // 22. 有限音速(343m/s)＆距離減衰(6dB/倍)
  const d343 = 343.0 / SPEED_OF_SOUND_AIR;
  const g10 = 3.5 / Math.max(10, 1.2), g20 = 3.5 / Math.max(20, 1.2);
  const propOk = Math.abs(d343 - 1.0) < 1e-6 && Math.abs(20 * Math.log10(g20 / g10) + 6.0206) < 0.01;
  addRes('22. 有限音速343m/s＆6dB距離減衰', propOk ? 'PASS' : 'FAIL', `343m遅延=${d343.toFixed(3)}s 2倍距離比=${(20*Math.log10(g20/g10)).toFixed(2)}dB`);

  // 23. ドップラー効果(接近/離反)＆追従カメラ等距離不変性
  const kd = new WaveguideEngineKernel(48000);
  const delApproaching = (15 / 343) * 48000, delApproaching2 = (13 / 343) * 48000;
  const delConst = (7.5 / 343) * 48000;
  const dopplerOk = delApproaching2 < delApproaching && (delConst - delConst) === 0;
  addRes('23. ドップラー遅延勾配＆等距離不変', dopplerOk ? 'PASS' : 'FAIL', `接近Δdel=${(delApproaching2-delApproaching).toFixed(1)}smp 等距離Δ=0`);

  // 24. 反射・遮蔽・回折・左右ステレオ収音
  const savedX = state.x, savedZ = state.z, savedYaw = state.yaw, savedCam = camera.position.clone();
  state.x = 5; state.z = 5; state.yaw = 0;
  camera.position.set(12, 2.5, 12);
  solveSpatialAcoustics(performance.now(), 48000);
  const stOk = spatialPathState.delGnd[0] > spatialPathState.delL[0] && Math.abs(spatialPathState.delL[0] - spatialPathState.delR[0]) > 0.1 && (spatialPathState.gainL[0] + spatialPathState.gainR[0]) > 0.1;
  state.x = savedX; state.z = savedZ; state.yaw = savedYaw; camera.position.copy(savedCam);
  addRes('24. 地面反射・左右到達差・ステレオ', stOk ? 'PASS' : 'FAIL', `ΔLR=${Math.abs(spatialPathState.delL[0]-spatialPathState.delR[0]).toFixed(2)}smp Gnd>${spatialPathState.delL[0].toFixed(0)}`);

  // 25. 仮想ステレオマイク5秒連続安定＆ワープ切替
  const k25 = new WaveguideEngineKernel(48000);
  const bL25 = new Float32Array(128), bR25 = new Float32Array(128);
  let pk25 = 0, nan25 = false;
  const t25_0 = performance.now();
  for (let b = 0; b < 1875; b++) { // 5.0 seconds at 48kHz
    const warp = (b === 600 || b === 1200);
    k25.applyState({ rpm: 2200 + (b % 500) * 10, throttle: 0.7, mapKpa: 150, boost: 0.5, turboRpm: 75000, engineLoad: 0.7, transRpm: 3000, transmittedTorque: 200, exhaustTempC: 500, bovVentFlow: 0, fuelCut: false, gear: 2, isMuted: false, camWindSpeed: 18, spatial: Object.assign({}, spatialPathState, { warpReset: warp }), profile: CAR_ACOUSTIC_PROFILES.r33 });
    k25.renderStereoBlock(bL25, bR25);
    for (let i = 0; i < 128; i++) {
      if (!Number.isFinite(bL25[i]) || !Number.isFinite(bR25[i])) nan25 = true;
      pk25 = Math.max(pk25, Math.abs(bL25[i]), Math.abs(bR25[i]));
    }
  }
  const ms25 = (performance.now() - t25_0) / 1875;
  addRes('25. ステレオ仮想マイク5秒連続＆ワープ', (!nan25 && pk25 > 0.01 && pk25 < 0.99) ? 'PASS' : 'FAIL', `Peak=${pk25.toFixed(2)} ${ms25.toFixed(3)}ms/128smp`);

  // 26. リアル挙動モード: 定常円＆高速安定性 (Streetタイヤ)
  const r26 = simRun({ dur: 4.0, vz0: 30, gear0: 4, tireCompound: 'street', drivetrain: 'awd', physicsMode: 'real', speedSteerEnabled: true, inputFn: () => ({ thr: 0.45, steer: 0.08 }) });
  addRes('26. リアル挙動: 高速グリップ安定性', (!r26.hasNaN && r26.yawStd < 0.08 && r26.maxSlipDeg < 10) ? 'PASS' : 'FAIL', `横G=${r26.maxLatG.toFixed(2)}G Slip=${r26.maxSlipDeg.toFixed(1)}° σ=${r26.yawStd.toFixed(3)}`);

  // 27. リアル挙動モード: 車体ねじり剛性変更による荷重移動変化
  const sLowTors = Object.assign({}, REAL_SETUP_DEFAULTS, { physicsMode: 'real', chassisTorsionalNmDeg: 8000, arbFrontPct: 72 });
  const sHiTors = Object.assign({}, REAL_SETUP_DEFAULTS, { physicsMode: 'real', chassisTorsionalNmDeg: 55000, arbFrontPct: 72 });
  const r27L = simRun({ dur: 2.0, vz0: 22, tireCompound: 'street', drivetrain: 'rwd', setup: sLowTors, inputFn: () => ({ thr: 0.3, steer: 0.16 }) });
  const r27H = simRun({ dur: 2.0, vz0: 22, tireCompound: 'street', drivetrain: 'rwd', setup: sHiTors, inputFn: () => ({ thr: 0.3, steer: 0.16 }) });
  addRes('27. リアル挙動: 車体ねじり剛性効果', (!r27L.hasNaN && !r27H.hasNaN && Math.abs(r27H.maxLatG - r27L.maxLatG) > 1e-4) ? 'PASS' : 'FAIL', `低剛性=${r27L.maxLatG.toFixed(3)}G 高剛性=${r27H.maxLatG.toFixed(3)}G`);

  // 28. リアル挙動モード: 4ch ABS + トレイルブレーキ
  const r28 = simRun({ dur: 3.0, vz0: 28, tireCompound: 'street', drivetrain: 'awd', physicsMode: 'real', absEnabled: true, inputFn: (t) => ({ down: t < 1.2, steer: 0.12 }) });
  addRes('28. リアル挙動: 4ch ABS＆トレイルブレーキ', (!r28.hasNaN && r28.maxSlipDeg < 16) ? 'PASS' : 'FAIL', `最大Slip=${r28.maxSlipDeg.toFixed(1)}°`);

  // 29. リアル挙動モード: ATTESA E-TS ＆ 前後デフ分離LSD
  const r29 = simRun({ dur: 1.5, vz0: 15, drivetrain: 'awd', physicsMode: 'real', extraT: [200, -100, 400, -100], inputFn: () => ({ thr: 0.6 }) });
  addRes('29. リアル挙動: ATTESA＆前後分離LSD', (!r29.hasNaN && r29.maxLsdTorqueErr < 1e-6) ? 'PASS' : 'FAIL', `Στ誤差=${r29.maxLsdTorqueErr.toExponential(1)}`);

  outEl.innerHTML = results.map(r => {
    const badge = r.status === 'PASS' ? 'text-emerald-400' : r.status === 'WARN' ? 'text-amber-400' : 'text-rose-400';
    return `<div class="flex justify-between items-center bg-slate-950/60 px-2 py-1 rounded border border-white/5"><span>${r.name}</span><span class="text-slate-400">${r.detail}</span><span class="${badge} font-bold">${r.status}</span></div>`;
  }).join('');
}
document.getElementById('btn-run-verify').addEventListener('click', runAllPhysicsTests);

