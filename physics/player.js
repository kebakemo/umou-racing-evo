'use strict';
const liveEvents = {
  bovPop: false, bovRelease: false, shiftClunk: false, impactStrength: 0, wallHitLost: 0,
  brakeLightOn: false, steerWheelDeg: 0, dragCamShiftX: 0,
  smokeList: Array.from({ length: 64 }, () => ({ x: 0, y: 0, z: 0, intensity: 0, vx: 0, vz: 0, groundY: 0, temp: 75 })),
  smokeCount: 0,
  skidList: Array.from({ length: 64 }, () => ({ wheelIdx: 0, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 })),
  skidCount: 0,
  skidResetMask: 0
};
const liveInputs = {
  up: false, down: false, left: false, right: false, space: false, shift: false, clutch: false,
  brakeAnalog: 0, ebrakeAutoClutch: true,
  sliderThrottle: 0, wheelDragActive: false, wheelManualDeg: 0,
  manualTrans: false, assistPct: 25, lsdLockPct: 80,
  absEnabled: true, tcsEnabled: false, speedSteerEnabled: true
};
const liveWorldRef = {
  activeWorld: 'docks', colliders, colliderGrid, tougeNodes, corkscrewNodes, circuitNodes, nringNodes, customNodes, customClosestIdx: 0,
  tougeClosestIdx: 0, corkscrewClosestIdx: 0, circuitClosestIdx: 0, nringClosestIdx: 0, nringYBase: NRING_DATA.yBase, arenaHalf: ARENA_HALF
};
function stepPhysics(dt) {
  liveEvents.bovPop = false;
  liveEvents.bovRelease = false;
  liveEvents.shiftClunk = false;
  liveEvents.impactStrength = 0;
  liveEvents.wallHitLost = 0;
  liveEvents.colHitTag = '';
  liveEvents.dragCamShiftX = 0;
  liveEvents.smokeCount = 0;
  liveEvents.skidCount = 0;
  liveEvents.skidResetMask = 0;

  liveInputs.up = keys.up;
  liveInputs.down = keys.down;
  liveInputs.left = keys.left;
  liveInputs.right = keys.right;
  liveInputs.space = keys.space || padState.ebrake;
  liveInputs.shift = keys.shift;
  liveInputs.clutch = keys.clutch || padState.clutch;
  liveInputs.brakeAnalog = Math.max(keys.down ? 1 : 0, padState.brake);
  liveInputs.ebrakeAutoClutch = ebrakeAutoClutch;

  // Rolling Start Autopilot (Continuous damped pure-pursuit -> laser-straight, zero weaving)
  let rollingAutoActive = false;
  liveInputs.isRollingAutopilot = false;
  liveInputs.autopilotSteer = (typeof joyActive !== 'undefined' && joyActive) ? joySteerVal : null;
  if (nringRaceMode && (racePhase === 'intro' || racePhase === 'countdown') && nringNodes.length > 0) {
    rollingAutoActive = true;
    liveInputs.isRollingAutopilot = true;
    const N = nringNodes.length;
    const jLook = (nringClosestIdx + 6) % N; // 12m crisp tracking lookahead
    const ndC = nringNodes[nringClosestIdx];
    const ndL = nringNodes[jLook];
    const tgtX = ndL.x + ndL.nx * -1.85;
    const tgtZ = ndL.z + ndL.nz * -1.85;
    const tgtYaw = Math.atan2(tgtX - state.x, tgtZ - state.z);
    let yawErr = tgtYaw - state.yaw;
    while (yawErr > Math.PI) yawErr -= Math.PI * 2;
    while (yawErr < -Math.PI) yawErr += Math.PI * 2;
    const curSpd = Math.hypot(state.vx, state.vz);
    const maxCurveSpd = nringAiMaxSpeed
      ? Math.min(
          nringAiMaxSpeed[nringClosestIdx],
          nringAiMaxSpeed[(nringClosestIdx + 6) % N],
          nringAiMaxSpeed[(nringClosestIdx + 12) % N]
        )
      : 34.0;
    let targetRollSpd = Math.min(24.5, maxCurveSpd * 0.86);
    // Lock formation gap to nearest AI car ahead so player never lags behind the rolling pack
    if (nringAiCars && nringAiCars.length > 0) {
      let nearestDs = Infinity, nearestAi = null;
      for (let k = 0; k < nringAiCars.length; k++) {
        const ai = nringAiCars[k];
        if (!ai.active) continue;
        let dN = ai.idxFloat - nringClosestIdx;
        if (dN < -N * 0.5) dN += N;
        if (dN > N * 0.5) dN -= N;
        const ds = dN * NRING_SPACING;
        if (ds > 0.5 && ds < nearestDs) { nearestDs = ds; nearestAi = ai; }
      }
      if (nearestAi) {
        if (nearestDs > 11.5) {
          targetRollSpd = Math.min(31.0, nearestAi.speed + Math.min(7.5, (nearestDs - 10.5) * 0.65));
        } else if (nearestDs < 8.0 && Math.abs(nearestAi.offset - (-1.85)) < 2.2) {
          const gapScale = THREE.MathUtils.clamp((nearestDs - 4.5) / 3.5, 0.0, 1.0);
          targetRollSpd = Math.min(targetRollSpd, nearestAi.speed * (0.75 + 0.25 * gapScale));
        } else {
          targetRollSpd = Math.max(targetRollSpd, nearestAi.speed);
        }
      }
    }
    // Road curvature feed-forward + pure-pursuit yaw error + lateral-error trim
    const latNow = (state.x - ndC.x) * ndC.nx + (state.z - ndC.z) * ndC.nz;
    const latErr = -1.85 - latNow;
    const kapFF = ((ndC.kap || 0) * 0.5 + (ndL.kap || 0) * 0.5) * 3.8;
    const steerCmd = (yawErr * 2.1 + kapFF + latErr * 0.08 - state.yawRate * 0.16) / 0.45;
    liveInputs.autopilotSteer = THREE.MathUtils.clamp(steerCmd, -1.0, 1.0);
    liveInputs.left = false;
    liveInputs.right = false;
    liveInputs.up = curSpd < targetRollSpd;
    liveInputs.down = curSpd > targetRollSpd + 0.8;
    liveInputs.brakeAnalog = liveInputs.down ? THREE.MathUtils.clamp((curSpd - targetRollSpd) * 0.22, 0.25, 0.85) : 0;
    liveInputs.shift = curSpd > targetRollSpd - 2.0;
    liveInputs.space = false;
    liveInputs.clutch = false;
  }
  let shutoAutoActive = false;
  if (!rollingAutoActive && activeWorld === 'shuto' && shutoAutoMode !== 'off' && shutoRoadObj && typeof shutoRoadObj.query === 'function') {
    const qA = shutoRoadObj.query(state.x, state.z, shutoQueryHint, state.y);
    if (qA && shutoRoadObj.nodes[qA.seg]) {
      shutoAutoActive = true;
      rollingAutoActive = true;
      liveInputs.isRollingAutopilot = true;
      const ndArr = shutoRoadObj.nodes[qA.seg];
      const N_seg = ndArr.length;
      const isClosed = (qA.seg === 'main' || qA.seg === 'main_in' || qA.seg === 'oval_pa');
      const isOvertake = (shutoAutoMode === 'overtake');
      const curSpd = Math.hypot(state.vx, state.vz);
      const sinY = Math.sin(state.yaw), cosY = Math.cos(state.yaw);
      const ndC = ndArr[qA.i];

      const halfSafe = Math.max(1.5, qA.half - 2.35);
      if (!shutoAutoWasActive) {
        shutoAutoTargetLat = THREE.MathUtils.clamp(qA.lat, -halfSafe, halfSafe);
        shutoAutoGoalLane = shutoAutoTargetLat;
        shutoAutoLaneCooldown = 0.25;
        shutoAutoWasActive = true;
      }
      if (shutoAutoLaneCooldown > 0) shutoAutoLaneCooldown -= dt;

      // STAGE 1: Curvature Speed Envelope (punchy cornering, only brake when truly needed)
      let vCurveCap = 99.0;
      const latGCap = isOvertake ? 7.6 : 5.3;
      for (const offK of [4, 8, 13, 19, 27, 37, 49, 63, 79, 94]) {
        const kk = isClosed ? ((qA.i + offK) % N_seg) : Math.min(N_seg - 1, qA.i + offK);
        const kn = ndArr[kk];
        if (kn) {
          const kAbs = Math.abs(kn.kap || 0);
          const vCorner = Math.sqrt(latGCap / Math.max(0.0005, kAbs));
          const dAhead = offK * 2.0;
          const vAllow = Math.sqrt(vCorner * vCorner + 2.0 * 6.4 * Math.max(0, dAhead - 12));
          if (vAllow < vCurveCap) vCurveCap = vAllow;
        }
      }
      let vCruise = Math.min(isOvertake ? 56.0 : 29.0, vCurveCap);
      if (qA.half < 5.2) vCruise = Math.min(vCruise, isOvertake ? 38.0 : 25.0);
      if (!isClosed && (N_seg - 1 - qA.i) < 42) vCruise = Math.min(vCruise, 21.0);

      // STAGE 2: Vector-Space Perception & Multi-Agent Prediction
      const isNightAuto = (typeof timeOfDay !== 'undefined' && timeOfDay === 'night');
      const agents = [];
      if (typeof shutoTrafficCars !== 'undefined' && shutoTrafficCars.length) {
        for (let ti = 0; ti < shutoTrafficCars.length; ti++) {
          if (isNightAuto ? ((ti % 9) >= 4) : ((ti % 3) === 2)) continue;
          const tc = shutoTrafficCars[ti];
          const tArr = shutoRoadObj.nodes[tc.seg];
          if (!tArr || tArr.length < 3) continue;
          const tClosed = (tc.seg === 'main' || tc.seg === 'main_in' || tc.seg === 'oval_pa');
          const i0 = tClosed ? (((Math.floor(tc.nodeF) % tArr.length) + tArr.length) % tArr.length) : THREE.MathUtils.clamp(Math.floor(tc.nodeF), 0, tArr.length - 2);
          const i1 = tClosed ? ((i0 + 1) % tArr.length) : Math.min(tArr.length - 1, i0 + 1);
          const tf = tc.nodeF - Math.floor(tc.nodeF);
          const p0 = tArr[i0], p1 = tArr[i1];
          const wy = p0.y + (p1.y - p0.y) * tf;
          if (Math.abs(wy - state.y) > 3.2) continue;

          const cx = p0.x + (p1.x - p0.x) * tf;
          const cz = p0.z + (p1.z - p0.z) * tf;
          const nx = p0.nx + (p1.nx - p0.nx) * tf;
          const nz = p0.nz + (p1.nz - p0.nz) * tf;
          const wx = cx + nx * tc.laneOff;
          const wz = cz + nz * tc.laneOff;
          const dx = wx - state.x, dz = wz - state.z;
          const fwd = dx * sinY + dz * cosY;
          const side = -dx * cosY + dz * sinY;
          if (fwd < -24 || fwd > 200 || Math.abs(side) > 22) continue;

          let ds = fwd;
          if (tc.seg === qA.seg) {
            let dNode = tc.nodeF - qA.i;
            if (isClosed) { if (dNode < -N_seg * 0.5) dNode += N_seg; if (dNode > N_seg * 0.5) dNode -= N_seg; }
            ds = dNode * 2.0;
          }
          const tcSpd = tc.speedMps || 20;
          const tcLatNow = (tc.seg === qA.seg) ? tc.laneOff : (qA.lat + side);
          const tcLatTarget = (tc.seg === qA.seg && tc.targetLaneOff !== undefined) ? tc.targetLaneOff : tcLatNow;
          const isChangingLane = !!(tc.lcActive || tc.blinkerDir) && Math.abs(tcLatTarget - tcLatNow) > 0.35;
          const vLatOther = isChangingLane ? THREE.MathUtils.clamp((tcLatTarget - tcLatNow) / 1.8, -1.8, 1.8) : 0;

          agents.push({
            ds, fwd, side, spd: tcSpd,
            latNow: tcLatNow, latTarget: tcLatTarget, vLat: vLatOther,
            isChangingLane
          });
        }
      }

      // STAGE 3: Tight-Gap Filtering & Minimum-Jerk Lattice Rollout (includes lane-splitting lines in overtake!)
      let candLanes = qA.half >= 5.2
        ? (isOvertake ? [-3.25, -1.6, 0.0, 1.6, 3.25] : [-3.25, 0.0, 3.25])
        : [-halfSafe * 0.52, halfSafe * 0.52];
      if (qA.seg === 'pa') candLanes = [0.0];
      if (qA.seg === 'oval_pa') candLanes = isOvertake ? [-3.25, -1.6, 0.0] : [-3.25, 0.0];
      candLanes = candLanes.map(l => THREE.MathUtils.clamp(l, -halfSafe, halfSafe));

      const HORIZON_STEPS = [0.0, 0.35, 0.75, 1.2, 1.7, 2.2];
      const curGoalIdx = candLanes.reduce((bi, l, idx) => Math.abs(l - shutoAutoGoalLane) < Math.abs(candLanes[bi] - shutoAutoGoalLane) ? idx : bi, 0);
      const latClearThreshold = isOvertake ? 2.05 : 2.35;

      const evalLaneRollout = (targetLat, idx) => {
        let cost = 0, minClearAhead = 200, leadSpd = 99, blocked = false;
        const tChange = isOvertake ? 1.15 : 2.0;
        const d0 = qA.lat, dDelta = targetLat - d0;

        for (let hi = 0; hi < HORIZON_STEPS.length; hi++) {
          const t = HORIZON_STEPS[hi];
          const tau = Math.min(1.0, t / tChange);
          const sJerk = tau * tau * tau * (10 + tau * (-15 + 6 * tau));
          const egoLatT = d0 + dDelta * sJerk;
          const egoDistT = curSpd * t;
          if (Math.abs(egoLatT) > halfSafe + 0.15) cost += 5000;

          for (let ai = 0; ai < agents.length; ai++) {
            const ag = agents[ai];
            const agLatT = ag.vLat !== 0
              ? (ag.vLat > 0 ? Math.min(ag.latTarget, ag.latNow + ag.vLat * t) : Math.max(ag.latTarget, ag.latNow + ag.vLat * t))
              : ag.latNow;
            const agDistT = ag.ds + ag.spd * t;
            const gapS = agDistT - egoDistT;
            const gapLat = Math.abs(agLatT - egoLatT);

            if (gapLat < latClearThreshold) {
              if (gapS > -5.5 && gapS < (isOvertake ? 7.5 : 12.0)) {
                if (idx !== curGoalIdx) { blocked = true; cost += 1e6; }
                else cost += 2500 / Math.max(0.5, Math.abs(gapS));
              }
              if (t === 0 && gapS >= -4.2 && gapS < minClearAhead) {
                minClearAhead = gapS; leadSpd = ag.spd;
              }
            }
            if (t > 0 && gapLat < latClearThreshold + 0.15 && gapS > 0 && gapS < Math.max(18, curSpd * 0.9)) {
              const effGap = gapS - curSpd * 0.2 * t;
              if (effGap < minClearAhead) { minClearAhead = Math.max(1.0, effGap); leadSpd = Math.min(leadSpd, ag.spd); }
            }
          }
        }
        cost -= Math.min(170, minClearAhead) * 1.5;
        if (!isOvertake && idx === 0) cost -= 22;
        if (isOvertake && Math.abs(Math.abs(targetLat) - 1.6) < 0.2) cost += 14;
        if (idx === curGoalIdx) cost -= (isOvertake ? 16 : 28);
        if (idx !== curGoalIdx && minClearAhead < Math.max(24, curSpd * 0.65)) cost += 350;
        return { cost, minClearAhead, leadSpd, blocked };
      };

      const rollouts = candLanes.map((l, idx) => evalLaneRollout(l, idx));
      if (shutoAutoLaneCooldown <= 0) {
        let bestIdx = curGoalIdx, bestCost = rollouts[curGoalIdx].cost;
        for (let li = 0; li < candLanes.length; li++) {
          if (!rollouts[li].blocked && rollouts[li].cost < bestCost - 10) {
            bestCost = rollouts[li].cost; bestIdx = li;
          }
        }
        if (bestIdx !== curGoalIdx) {
          shutoAutoGoalLane = candLanes[bestIdx];
          shutoAutoLaneCooldown = isOvertake ? 0.75 : 2.5;
        }
      }
      shutoAutoGoalLane = THREE.MathUtils.clamp(shutoAutoGoalLane, -halfSafe, halfSafe);

      const maxLatRate = isOvertake ? 2.6 : 1.4;
      shutoAutoTargetLat += THREE.MathUtils.clamp(shutoAutoGoalLane - shutoAutoTargetLat, -maxLatRate * dt, maxLatRate * dt);

      // STAGE 4: Crisp Accel / Brake Longitudinal Control (Tight-gap aware!)
      const activeIdx = candLanes.reduce((bi, l, idx) => Math.abs(l - shutoAutoTargetLat) < Math.abs(candLanes[bi] - shutoAutoTargetLat) ? idx : bi, 0);
      const physIdx = candLanes.reduce((bi, l, idx) => Math.abs(l - qA.lat) < Math.abs(candLanes[bi] - qA.lat) ? idx : bi, 0);
      let fDist = rollouts[activeIdx].minClearAhead, fSpd = rollouts[activeIdx].leadSpd;
      if (Math.abs(qA.lat - candLanes[activeIdx]) > 0.65 && rollouts[physIdx].minClearAhead < fDist) {
        fDist = rollouts[physIdx].minClearAhead; fSpd = rollouts[physIdx].leadSpd;
      }
      const coneW = isOvertake ? 1.98 : 2.15;
      for (let ai = 0; ai < agents.length; ai++) {
        const ag = agents[ai];
        if (ag.fwd > -3.2 && ag.fwd < 160 && Math.abs(ag.side) < coneW && ag.fwd < fDist) {
          fDist = ag.fwd; fSpd = ag.spd;
        }
        if (ag.vLat !== 0 && ag.fwd > 0 && ag.fwd < 80) {
          const tIntercept = ag.fwd / Math.max(5.0, curSpd - ag.spd + 8.0);
          const predSide = ag.side + ag.vLat * Math.min(1.8, tIntercept);
          if (Math.abs(predSide) < coneW + 0.25 && ag.fwd < fDist) { fDist = ag.fwd; fSpd = Math.min(fSpd, ag.spd); }
        }
      }

      const netGap = Math.max(0.5, fDist - 4.9);
      const relClosing = Math.max(0, curSpd - fSpd);
      const ttc = relClosing > 0.5 ? (netGap / relClosing) : 99;
      const vFollowKin = Math.sqrt(Math.max(0, fSpd * fSpd + 2.0 * 7.2 * Math.max(0, netGap - (isOvertake ? 6.0 : 11.5))));
      let tgtSpd = vCruise;
      if (netGap < 160.0) tgtSpd = Math.min(tgtSpd, vFollowKin);
      const safeGap = (isOvertake ? 10.5 : 20.0) + curSpd * (isOvertake ? 0.38 : 0.85);
      const emergencyAeb = (netGap < 8.5 && relClosing > 1.5) || (ttc < 1.25 && netGap < 38.0);
      if (netGap < safeGap) {
        const gapRatio = THREE.MathUtils.clamp((netGap - 5.0) / safeGap, 0.0, 1.0);
        tgtSpd = Math.min(tgtSpd, fSpd * (0.88 + 0.16 * gapRatio));
      }
      if (emergencyAeb) tgtSpd = Math.min(tgtSpd, Math.max(0, Math.min(fSpd * 0.85, vFollowKin)));

      // STAGE 5: Laser-Straight Interpolated Pure-Pursuit + Understeer-Compensated MPC Steering
      const lookDistM = THREE.MathUtils.clamp(curSpd * 0.72, 16.0, 44.0);
      const lookFloat = lookDistM * 0.5;
      const k0Off = Math.floor(lookFloat);
      const kFrac = lookFloat - k0Off;
      const k0 = isClosed ? ((qA.i + k0Off) % N_seg) : Math.min(N_seg - 1, qA.i + k0Off);
      const k1 = isClosed ? ((k0 + 1) % N_seg) : Math.min(N_seg - 1, k0 + 1);
      const ndL0 = ndArr[k0], ndL1 = ndArr[k1];
      const lx = ndL0.x + (ndL1.x - ndL0.x) * kFrac;
      const lz = ndL0.z + (ndL1.z - ndL0.z) * kFrac;
      const lnx = ndL0.nx + (ndL1.nx - ndL0.nx) * kFrac;
      const lnz = ndL0.nz + (ndL1.nz - ndL0.nz) * kFrac;
      const lkap = (ndL0.kap || 0) + ((ndL1.kap || 0) - (ndL0.kap || 0)) * kFrac;

      const tgtX = lx + lnx * shutoAutoTargetLat;
      const tgtZ = lz + lnz * shutoAutoTargetLat;
      const tgtYaw = Math.atan2(tgtX - state.x, tgtZ - state.z);
      let yawErr = tgtYaw - state.yaw;
      while (yawErr > Math.PI) yawErr -= Math.PI * 2;
      while (yawErr < -Math.PI) yawErr += Math.PI * 2;

      const latTrim = THREE.MathUtils.clamp((qA.lat - shutoAutoTargetLat) * 0.045, -0.14, 0.14);
      const wallMargin = qA.half - 1.9;
      const wallPush = Math.abs(qA.lat) > wallMargin ? Math.sign(qA.lat) * THREE.MathUtils.clamp((Math.abs(qA.lat) - wallMargin) * 0.35, 0, 0.42) : 0;
      const wb = (typeof CAR_PARAMS !== 'undefined' && CAR_PARAMS.wheelbase) ? CAR_PARAMS.wheelbase : 2.72;
      const kapBlend = (ndC.kap || 0) * 0.35 + lkap * 0.65;
      const kapFF = -kapBlend * wb * (1.0 + 0.00018 * curSpd * curSpd);
      const yawRateRef = -curSpd * (ndC.kap || 0);
      const steerCmd = (yawErr * 1.45 + latTrim + wallPush + kapFF - (state.yawRate - yawRateRef) * 0.28) / 0.45;

      liveInputs.autopilotSteer = THREE.MathUtils.clamp(steerCmd, -1.0, 1.0);
      liveInputs.left = false;
      liveInputs.right = false;
      const brkThresh = isOvertake ? 2.2 : 1.8;
      liveInputs.up = !emergencyAeb && curSpd < tgtSpd + 0.4;
      liveInputs.down = emergencyAeb || curSpd > tgtSpd + brkThresh;
      liveInputs.brakeAnalog = emergencyAeb ? 1.0 : (liveInputs.down ? THREE.MathUtils.clamp((curSpd - tgtSpd - brkThresh * 0.5) * 0.32, 0.38, 1.0) : 0);
      liveInputs.shift = false;
      liveInputs.space = false;
      liveInputs.clutch = false;

      shutoAutoPlanState = {
        status: emergencyAeb ? 'AEB BRAKE' : (Math.abs(shutoAutoGoalLane - shutoAutoTargetLat) > 0.35 ? 'LANE CHANGE' : 'FSD CRUISE'),
        tgtSpdKmh: Math.round(tgtSpd * 3.6),
        egoLat: qA.lat,
        goalLat: shutoAutoGoalLane,
        halfW: qA.half,
        kap: kapBlend,
        agents: agents.slice(0, 12)
      };
    }
  } else if (shutoAutoMode === 'off') {
    shutoAutoWasActive = false;
    shutoAutoPlanState = null;
  }
  liveInputs.sliderThrottle = rollingAutoActive ? 0 : Math.max(sliderThrottle, padState.throttle, touchGasAnalog);
  liveInputs.wheelDragActive = rollingAutoActive ? false : wheelDragActive;
  liveInputs.wheelManualDeg = wheelManualDeg;
  liveInputs.manualTrans = manualTrans;
  liveInputs.assistPct = assistPct;
  liveInputs.lsdLockPct = lsdLockPct;
  liveInputs.absEnabled = absEnabled;
  liveInputs.tcsEnabled = tcsEnabled;
  liveInputs.speedSteerEnabled = speedSteerEnabled;
  if(rollingAutoActive)liveInputs.manualTrans=false;
  if (typeof mpState !== 'undefined' && mpState.active && mpState.phase === 'countdown') {
    liveInputs.up = false;
    liveInputs.down = false;
    liveInputs.space = false;
    liveInputs.sliderThrottle = 0;
    liveInputs.brakeAnalog = 1.0;
  }

  liveWorldRef.wet = wetRoad;
  liveWorldRef.activeWorld = activeWorld;
  liveWorldRef.tougeClosestIdx = tougeClosestIdx;
  liveWorldRef.corkscrewClosestIdx = corkscrewClosestIdx;
  liveWorldRef.circuitClosestIdx = circuitClosestIdx;
  liveWorldRef.nringClosestIdx = nringClosestIdx;
  liveWorldRef.customNodes = customNodes;
  liveWorldRef.customClosestIdx = customClosestIdx;

  stepPhysicsCore({
    state,
    carParams: CAR_PARAMS,
    wheelOffsets: WHEEL_OFFSETS,
    inputs: liveInputs,
    settings: liveSettings,
    telemetry,
    events: liveEvents,
    world: liveWorldRef,
    nowMs: performance.now()
  }, dt);

  tougeClosestIdx = liveWorldRef.tougeClosestIdx;
  corkscrewClosestIdx = liveWorldRef.corkscrewClosestIdx;
  circuitClosestIdx = liveWorldRef.circuitClosestIdx;
  nringClosestIdx = liveWorldRef.nringClosestIdx;
  customClosestIdx = liveWorldRef.customClosestIdx;

  if (liveEvents.dragCamShiftX !== 0) {
    camPos.x += liveEvents.dragCamShiftX;
    camLook.x += liveEvents.dragCamShiftX;
  }
  if (liveEvents.bovPop) playBovOrPop(true);
  if (liveEvents.bovRelease) playBovOrPop(false);
  if (liveEvents.shiftClunk) playShiftClunk();
  if (liveEvents.impactStrength > 0) {
    playImpactSound(liveEvents.impactStrength);
    if (liveEvents.impactStrength > padPendingImpact) padPendingImpact = liveEvents.impactStrength;
  }
  if (liveEvents.wallHitLost > 0) {
    wallHitLostPts = liveEvents.wallHitLost;
    wallHitUntilMs = performance.now() + 1000;
  }
  if (window.__gt7OdoKm === undefined) window.__gt7OdoKm = 0;
  window.__gt7OdoKm += (Math.hypot(state.vx, state.vz) * dt) / 1000;
  for (let i = 0; i < liveEvents.smokeCount; i++) {
    const s = liveEvents.smokeList[i];
    spawnSmoke(s.x, s.y, s.z, s.intensity, s.vx, s.vz, s.groundY, s.temp);
  }
  if (liveEvents.skidResetMask) {
    for (let w = 0; w < 4; w++) {
      if (liveEvents.skidResetMask & (1 << w)) skidPrevPos[w].valid = false;
    }
  }
  for (let i = 0; i < liveEvents.skidCount; i++) {
    const sk = liveEvents.skidList[i];
    const prev = skidPrevPos[sk.wheelIdx];
    if (!prev.valid) {
      prev.x = sk.x; prev.y = sk.y; prev.z = sk.z; prev.valid = true;
    } else {
      const dx = sk.x - prev.x;
      const dz = sk.z - prev.z;
      const dist = Math.hypot(dx, dz);
      if (dist >= 0.40) {
        const midX = (prev.x + sk.x) * 0.5;
        const midY = (prev.y + sk.y) * 0.5;
        const midZ = (prev.z + sk.z) * 0.5;
        const segYaw = Math.atan2(dx, dz);
        addSkidMark(midX, midY, midZ, segYaw, sk.pitch, sk.roll, dist + 0.08);
        prev.x = sk.x; prev.y = sk.y; prev.z = sk.z;
      }
    }
  }
}

const renderPose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, roadPitch: 0, roadRoll: 0, groundOffPitch: 0, groundOffRoll: 0, heave: 0 };
const prevRenderPose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, roadPitch: 0, roadRoll: 0, groundOffPitch: 0, groundOffRoll: 0, heave: 0, valid: false };
