'use strict';
function stepNringAiPhysics(dt) {
  if (activeWorld !== 'nring' || !nringBuilt || nringNodes.length === 0 || nringAiCount <= 0) return;
  for (let i = 0; i < nringAiCars.length; i++) {
    const ai = nringAiCars[i];
    if (!ai.active || !ai.physCtx) continue;
    ai.physCtx.world.wet = wetRoad;
    stepPhysicsCore(ai.physCtx, dt);
  }
}

function stepNringAi(dt) {
  if (activeWorld !== 'nring' || !nringBuilt || nringNodes.length === 0 || nringAiCount <= 0) {
    for (let i = 0; i < nringAiCars.length; i++) nringAiCars[i].root.visible = false;
    return;
  }
  if (!nringAiBuilt) spawnNringAiBattle();
  const N = nringNodes.length;

  const pIdx = Math.max(0, Math.min(N - 1, nringClosestIdx || 0));
  const pNd = nringNodes[pIdx];
  const pOffset = (state.x - pNd.x) * pNd.nx + (state.z - pNd.z) * pNd.nz;
  const pSpeed = Math.hypot(state.vx, state.vz);
  let pSlipDrag = 1.0;
  if (pSpeed > 22.0 && !spectateMode) {
    for (let k = 0; k < nringAiCars.length; k++) {
      const aiS = nringAiCars[k];
      if (!aiS.active) continue;
      let dN = aiS.idxFloat - pIdx;
      if (dN < -N * 0.5) dN += N;
      if (dN > N * 0.5) dN -= N;
      const ds = dN * NRING_SPACING;
      if (ds >= 6.0 && ds <= 36.0 && Math.abs(aiS.offset - pOffset) < 1.55) {
        const eff = 1.0 - (ds - 6.0) / 30.0;
        pSlipDrag = Math.min(pSlipDrag, 1.0 - 0.28 * eff);
      }
    }
  }
  liveWorldRef.slipstreamDragFactor = pSlipDrag;
  const aiHoldingGrid = nringRaceMode && (racePhase === 'intro' || racePhase === 'countdown');

  // Adaptive Player-Matched Pace + Real-Time User AI Strength Multiplier
  const aiPaceScale = window.__aiPaceScale || 1.0;
  if (!window.__aiPaceTracker) window.__aiPaceTracker = { cornerRatio: 1.0, straightRatio: 1.02 };
  const pTracker = window.__aiPaceTracker;
  if (!spectateMode && !aiHoldingGrid && pSpeed > 8.0 && Math.abs(state.yawRate) < 0.95 && nringAiMaxSpeed && nringAiMaxSpeed[pIdx] > 10.0) {
    const instRatio = THREE.MathUtils.clamp(pSpeed / nringAiMaxSpeed[pIdx], 0.78, 1.30);
    if (Math.abs(pNd.kap) > 0.008) {
      pTracker.cornerRatio += (instRatio - pTracker.cornerRatio) * Math.min(1, dt * 1.35);
    } else if (Math.abs(pNd.kap) < 0.004) {
      pTracker.straightRatio += (instRatio - pTracker.straightRatio) * Math.min(1, dt * 1.35);
    }
  }
  const activeAiList = spectateMode ? nringAiCars.filter(a => a.active) : null;
  const specAi = (spectateMode && activeAiList && activeAiList.length > 0) ? activeAiList[spectateCarIdx % activeAiList.length] : null;
  let cullRefX = state.x, cullRefZ = state.z;
  if (specAi) {
    const sj = ((Math.floor(specAi.idxFloat) % N) + N) % N;
    const snd = nringNodes[sj];
    cullRefX = snd ? snd.x : specAi.root.position.x;
    cullRefZ = snd ? snd.z : specAi.root.position.z;
  }

  for (let i = 0; i < nringAiCars.length; i++) {
    const ai = nringAiCars[i];
    if (!ai.active) { ai.root.visible = false; continue; }

    const j0 = ((Math.floor(ai.idxFloat) % N) + N) % N;
    const nd = nringNodes[j0];
    const hw = nd.w * 0.5;
    const safeLim = Math.max(1.2, hw - 1.15);

    const lookNodes = Math.max(3, Math.min(16, Math.round(ai.speed * 0.34 / NRING_SPACING)));
    const jLook = (j0 + lookNodes) % N;
    const idealLine = nringAiIdealOffset ? nringAiIdealOffset[jLook] : 0;
    const rawCurveMax = nringAiMaxSpeed ? nringAiMaxSpeed[j0] : 40;
    const baseCurveMax = nringRaceClass === 'street' ? Math.min(rawCurveMax, 52.8) : rawCurveMax;
    const cornerBlend = THREE.MathUtils.clamp(Math.abs(nd.kap) / 0.014, 0, 1);
    const matchedRatio = THREE.MathUtils.lerp(pTracker.straightRatio, pTracker.cornerRatio, cornerBlend);
    // Subtle gap-aware racecraft (keeps pack competitive without unnatural teleporting)
    let pGapNodes = j0 - pIdx;
    if (pGapNodes < -N * 0.5) pGapNodes += N;
    if (pGapNodes > N * 0.5) pGapNodes -= N;
    const pGapM = pGapNodes * NRING_SPACING;
    let gapPaceMod = 1.0;
    if (!spectateMode && !aiHoldingGrid) {
      if (pGapM > 95) gapPaceMod = THREE.MathUtils.clamp(1.0 - (pGapM - 95) / 1200, 0.88, 1.0);
      else if (pGapM < -25) gapPaceMod = THREE.MathUtils.clamp(1.0 + (-pGapM - 25) / 480, 1.0, 1.18);
    }
    const balancedPace = THREE.MathUtils.lerp(ai.pace, matchedRatio, .32) * THREE.MathUtils.clamp(gapPaceMod,.94,1.06);
    const effectivePace = Math.min(1.08, (UmouSettings.get('adaptive',false) ? balancedPace : ai.pace) * aiPaceScale) * (wetRoad ? .81 : 1);
    let targetSpeed = baseCurveMax * effectivePace;

    if (ai.passTimer > 0) ai.passTimer = Math.max(0, ai.passTimer - dt);
    else ai.passSide = 0;

    // Collect all nearby cars (ahead, beside, and slightly behind)
    const obsList = [];
    const pushObs = (oIdxFloat, oOffset, oSpeed) => {
      let dNodes = oIdxFloat - ai.idxFloat;
      if (dNodes < -N * 0.5) dNodes += N;
      if (dNodes > N * 0.5) dNodes -= N;
      const ds = dNodes * NRING_SPACING;
      if (ds >= -24.0 && ds <= 85.0) obsList.push({ ds, off: oOffset, spd: oSpeed });
    };
    if (!spectateMode) pushObs(pIdx, pOffset, pSpeed);
    for (let k = 0; k < nringAiCars.length; k++) {
      if (k === i || !nringAiCars[k].active) continue;
      pushObs(nringAiCars[k].idxFloat, nringAiCars[k].offset, nringAiCars[k].speed);
    }

    let desiredOffset = idealLine;
    let closestAhead = null;
    let fastestBehind = null;
    let sidePush = 0;
    let inSlipstream = false;
    const isInBrakingZone = ai.brakeOn || (baseCurveMax < ai.speed - 2.0);
    const isOffTrackEdge = Math.abs(ai.offset) > hw - 1.25;

    // Collect extended rear awareness for Blue Flag / Sportsmanship yielding
    if (!aiHoldingGrid) {
      const checkBehind = (oIdxFloat, oOffset, oSpeed) => {
        let dNodes = oIdxFloat - ai.idxFloat;
        if (dNodes < -N * 0.5) dNodes += N;
        if (dNodes > N * 0.5) dNodes -= N;
        const ds = dNodes * NRING_SPACING;
        if (ds < -2.0 && ds >= -46.0) {
          const closeRate = oSpeed - ai.speed;
          if (closeRate > 7.5) {
            if (!fastestBehind || ds > fastestBehind.ds) fastestBehind = { ds, off: oOffset, spd: oSpeed, closeRate };
          }
        }
      };
      if (!spectateMode) checkBehind(pIdx, pOffset, pSpeed);
      for (let k = 0; k < nringAiCars.length; k++) {
        if (k === i || !nringAiCars[k].active) continue;
        checkBehind(nringAiCars[k].idxFloat, nringAiCars[k].offset, nringAiCars[k].speed);
      }
    }

    for (let m = 0; m < obsList.length; m++) {
      const ob = obsList[m];
      const dLat = ob.off - ai.offset;
      const absDLat = Math.abs(dLat);
      // 1. Side-by-side spatial awareness (Always leave at least a car's width: 2.75m)
      if (ob.ds >= -4.8 && ob.ds <= 5.0 && absDLat < 2.75) {
        const pushDir = dLat >= 0 ? -1 : 1;
        const needed = (2.75 - absDLat) * pushDir;
        if (Math.abs(needed) > Math.abs(sidePush)) sidePush = needed;
      }
      // 2. Closest obstacle in our current path ahead
      if (ob.ds > 1.8 && absDLat < 2.55) {
        if (!closestAhead || ob.ds < closestAhead.ds) closestAhead = ob;
      }
      // 3. Aerodynamic slipstream behind a car on fast sections
      if (ob.ds >= 6.0 && ob.ds <= 34.0 && absDLat < 1.35 && ai.speed > 30.0) {
        inSlipstream = true;
      }
    }

    // Sportsmanship Rule A (FIA Blue Flag): Yield racing line smoothly to clearly faster car approaching from behind
    if (fastestBehind && !isInBrakingZone && !closestAhead) {
      const dLatB = fastestBehind.off - ai.offset;
      if (Math.abs(dLatB) < 2.4) {
        // Move smoothly off the ideal line toward whichever side gives the faster car the cleanest racing line
        const yieldDir = Math.abs(dLatB) > 0.45 ? (dLatB > 0 ? -1 : 1) : (idealLine >= 0 ? -1 : 1);
        desiredOffset = THREE.MathUtils.clamp(idealLine + yieldDir * 2.8, -safeLim, safeLim);
        if (Math.abs(nd.kap) < 0.008 && fastestBehind.ds > -20) {
          targetSpeed *= 0.94; // Gentle lift on straight/exit to let faster car pass cleanly
        }
      }
    }

    // Sportsmanship Rule B (Safe Re-join): If recovering near track edge, hold edge until rear traffic clears
    if (isOffTrackEdge && fastestBehind && fastestBehind.ds > -32) {
      desiredOffset = ai.offset;
    }

    if (inSlipstream && !aiHoldingGrid) {
      targetSpeed *= 1.045;
    }

    const isLaneBlocked = (candOff) => {
      if (candOff < -safeLim + 0.1 || candOff > safeLim - 0.1) return true;
      for (let m = 0; m < obsList.length; m++) {
        const ob = obsList[m];
        // Reserve the lane for an entire lane change, including fast cars coming from behind.
        const future = ob.ds + (ob.spd - ai.speed) * (wetRoad ? 1.55 : 1.1);
        if (Math.max(ob.ds,future) >= -5.2 && Math.min(ob.ds,future) <= 22 && Math.abs(ob.off-candOff)<2.45) return true;
      }
      return false;
    };

    if (closestAhead && !aiHoldingGrid) {
      const ds = closestAhead.ds;
      const relV = ai.speed - closestAhead.spd;
      const ttc = ds / Math.max(0.5, relV);
      const wantsPass = !isInBrakingZone && (relV > 0.7 || ttc < 3.8 || closestAhead.spd < 10.0);
      if (wantsPass) {
        const candL = THREE.MathUtils.clamp(closestAhead.off - 2.95, -safeLim, safeLim);
        const candR = THREE.MathUtils.clamp(closestAhead.off + 2.95, -safeLim, safeLim);
        const lOk = !isLaneBlocked(candL) && (closestAhead.off - (-safeLim) >= 2.55);
        const rOk = !isLaneBlocked(candR) && (safeLim - closestAhead.off >= 2.55);

        if (ai.passSide === -1 && lOk) {
          desiredOffset = candL;
          ai.passTimer = Math.max(ai.passTimer, 0.8);
        } else if (ai.passSide === 1 && rOk) {
          desiredOffset = candR;
          ai.passTimer = Math.max(ai.passTimer, 0.8);
        } else if (lOk || rOk) {
          const nextCornerLine = nringAiIdealOffset ? nringAiIdealOffset[(j0 + 22) % N] : 0;
          const scoreL = lOk ? ((closestAhead.off - candL) - Math.abs(candL - nextCornerLine) * 0.35 + (ai.aggro || 0.5) * 0.2) : -99;
          const scoreR = rOk ? ((candR - closestAhead.off) - Math.abs(candR - nextCornerLine) * 0.35 + (ai.aggro || 0.5) * 0.2) : -99;
          if (scoreL >= scoreR) {
            ai.passSide = -1; ai.passTimer = 1.4; desiredOffset = candL;
          } else {
            ai.passSide = 1; ai.passTimer = 1.4; desiredOffset = candR;
          }
        }
      }

      // Follow safely if pass lane is blocked or still closing fast
      const safeGap = 5.0 + ai.speed * (wetRoad ? .55 : .31) + Math.max(0,relV) ** 2 / (wetRoad ? 13 : 19);
      if (ds < safeGap + 15 && Math.abs(desiredOffset - closestAhead.off) < 2.2) {
        const followFactor = THREE.MathUtils.clamp((ds - safeGap) / 15.0, 0.0, 1.0);
        targetSpeed = Math.min(targetSpeed, Math.max(0,closestAhead.spd + Math.min(5*followFactor,(ds-safeGap)*.56)));
      }
    } else if (ai.passSide !== 0 && ai.passTimer > 0) {
      // Hold pass lane briefly after clearing car so we don't chop across its nose
      desiredOffset = THREE.MathUtils.clamp(idealLine + ai.passSide * 2.2, -safeLim, safeLim);
    }

    if (sidePush !== 0) {
      desiredOffset = THREE.MathUtils.clamp(ai.offset + sidePush, -safeLim, safeLim);
    }

    if (aiHoldingGrid) {
      desiredOffset = THREE.MathUtils.clamp(ai.gridOffset !== undefined ? ai.gridOffset : (i % 2 === 0 ? 1.85 : -1.85), -safeLim, safeLim);
    }
    const desiredAvoid = desiredOffset - idealLine;
    ai.avoidOffset += (desiredAvoid - ai.avoidOffset) * Math.min(1, dt * 3.6);
    const targetOffset = aiHoldingGrid
      ? THREE.MathUtils.clamp(ai.gridOffset !== undefined ? ai.gridOffset : ai.offset, -safeLim, safeLim)
      : THREE.MathUtils.clamp(idealLine + ai.avoidOffset, -safeLim, safeLim);

    const ctx = ensureAiPhysCtx(ai);
    const st = ctx.state;
    const cp = ctx.carParams;
    const curSpd = Math.hypot(st.vx, st.vz);
    st.speed = curSpd;

    // Full competitive cornering pace (with slight off-line margin in tight corners)
    targetSpeed *= 1.02;
    if (!aiHoldingGrid && Math.abs(ai.offset - idealLine) > 2.2 && Math.abs(nd.kap) > 0.010) {
      targetSpeed *= 0.95;
    }

    // Forward braking lookahead (late-braking at 9.6 m/s^2 with ABS + semislick tires)
    if (!aiHoldingGrid && nringAiMaxSpeed) {
      const lookBrkNodes = Math.max(8, Math.min(102, Math.round((curSpd * 2.6 + 16) / NRING_SPACING)));
      let aheadLim = targetSpeed;
      for (let bn = 2; bn <= lookBrkNodes; bn += 2) {
        const bIdx = (j0 + bn) % N;
        const rawB = nringAiMaxSpeed[bIdx] || 50;
        const bLim = (nringRaceClass === 'street' ? Math.min(rawB, 54.0) : rawB) * effectivePace * 1.02;
        const distM = bn * NRING_SPACING;
        const safeApproach = Math.sqrt(bLim * bLim + 2.0 * (wetRoad ? 5.2 : 7.4) * distM);
        if (safeApproach < aheadLim) aheadLim = safeApproach;
      }
      targetSpeed = Math.min(targetSpeed, aheadLim);
    }

    let goalSpeed = targetSpeed;
    if (aiHoldingGrid) {
      const gridCurveCap = nringAiMaxSpeed ? nringAiMaxSpeed[j0] : 34.0;
      let rollSpd = Math.min(24.0, gridCurveCap * 0.85);
      if (closestAhead && closestAhead.ds < 14.0) {
        const gapScale = THREE.MathUtils.clamp((closestAhead.ds - 7.5) / 6.5, 0.0, 1.0);
        rollSpd = Math.min(rollSpd, closestAhead.spd * (0.80 + 0.20 * gapScale));
      }
      goalSpeed = rollSpd;
    } else {
      const maxAiClsSpd = (nringRaceClass === 'street' ? 54.0 : 77.5) * Math.max(0.85, aiPaceScale);
      goalSpeed = Math.min(goalSpeed, maxAiClsSpd);
    }

    // Physical Ackermann Pure-Pursuit + Yaw-Rate Damping + Speed-Sensitive Steer Ceiling
    const steerLookM = THREE.MathUtils.clamp(curSpd * 0.48 + 6.9, 9.0, 32.0);
    const jSteer = (j0 + Math.max(3, Math.round(steerLookM / NRING_SPACING))) % N;
    const ndSteer = nringNodes[jSteer];
    const aimX = ndSteer.x + ndSteer.nx * targetOffset;
    const aimZ = ndSteer.z + ndSteer.nz * targetOffset;
    const aimDist = Math.max(6.0, Math.hypot(aimX - st.x, aimZ - st.z));
    const aimYaw = Math.atan2(aimX - st.x, aimZ - st.z);
    let yawErr = aimYaw - st.yaw;
    while (yawErr > Math.PI) yawErr -= Math.PI * 2;
    while (yawErr < -Math.PI) yawErr += Math.PI * 2;
    const wb = cp.wheelbase || 2.72;
    const ppCurv = (2.0 * Math.sin(THREE.MathUtils.clamp(yawErr, -1.2, 1.2))) / aimDist;
    const spdFactor = 1.0 / (1.0 + Math.pow(Math.max(0, curSpd - 6) / 13.5, 1.45));
    const maxWheelRad = Math.min(0.45, (cp.maxSteer || 0.68) * Math.max(0.11, spdFactor));
    const wheelAngleCmd = THREE.MathUtils.clamp(Math.atan(wb * ppCurv) * 1.31 - st.yawRate * 0.024, -maxWheelRad, maxWheelRad);
    const steerCmd = THREE.MathUtils.clamp(wheelAngleCmd / 0.45, -1.0, 1.0);

    // Full-attack Throttle & Late-Braking controller (WOT whenever accelerating, slip-aware modulation)
    const spdErr = goalSpeed - curSpd;
    const vFwdAi = st.vx * Math.sin(st.yaw) + st.vz * Math.cos(st.yaw);
    const vLatAi = st.vx * Math.cos(st.yaw) - st.vz * Math.sin(st.yaw);
    const absSlipAi = curSpd > 5.0 ? Math.abs(Math.atan2(-vLatAi, Math.max(4.0, vFwdAi))) : 0;
    let thrCmd = 0;
    let brkCmd = 0;
    if (spdErr >= -0.35) {
      thrCmd = aiHoldingGrid
        ? THREE.MathUtils.clamp(0.22 + spdErr * 0.28, 0.0, 1.0)
        : THREE.MathUtils.clamp(0.48 + spdErr * 0.55, 0.0, 1.0);
      if (absSlipAi > 0.16 && curSpd > 14) {
        thrCmd *= THREE.MathUtils.clamp(1.0 - (absSlipAi - 0.16) * 2.5, 0.35, 1.0);
      }
    } else {
      brkCmd = THREE.MathUtils.clamp((-spdErr - 0.35) * 0.38, 0.0, 1.0);
    }
    ctx.inputs.isRollingAutopilot = true;
    ctx.inputs.autopilotSteer = steerCmd;
    ctx.inputs.sliderThrottle = thrCmd;
    ctx.inputs.down = brkCmd > 0.05;
    ctx.inputs.brakeAnalog = brkCmd;
    ctx.inputs.up = false;
    ai.brakeOn = brkCmd > 0.08;

    // Sync AI course progress & track-relative coordinates from real 240Hz physics state
    const cIdx = ((ctx.world.nringClosestIdx ?? j0) % N + N) % N;
    const nA = nringNodes[cIdx];
    const nB = nringNodes[(cIdx + 1) % N];
    const dxN = st.x - nA.x, dzN = st.z - nA.z;
    const lonM = dxN * nA.tx + dzN * nA.tz;
    const newIdxFloat = ((cIdx + lonM / NRING_SPACING) % N + N) % N;
    let dIdxProg = newIdxFloat - ai.idxFloat;
    if (dIdxProg < -N * 0.5) dIdxProg += N;
    if (dIdxProg > N * 0.5) dIdxProg -= N;
    const prevIdx = ai.idxFloat;
    ai.idxFloat = newIdxFloat;
    if (!aiHoldingGrid && prevIdx > N * 0.9 && ai.idxFloat < N * 0.1) ai.lap = (ai.lap || 0) + 1;
    ai.raceProg = (ai.raceProg !== undefined ? ai.raceProg : 0) + dIdxProg;
    ai.offset = dxN * nA.nx + dzN * nA.nz;
    ai.vLat = st.vx * nA.nx + st.vz * nA.nz;
    ai.speed = curSpd;
    ai.yaw = st.yaw;
    ai.pitch = st.pitch + st.roadPitch;
    ai.roll = st.roll + st.roadRoll;
    ai.heave = st.heave;

    const wx = st.x, wy = st.y, wz = st.z;

    // Mass-Weighted 3-Circle Car-to-Car Collision (exact yaw torque sign, door-rubbing friction & sparks)
    const dyP = Math.abs(state.y - wy);
    if (!spectateMode && dyP < 1.8 && Math.abs(state.x - wx) < 5.5 && Math.abs(state.z - wz) < 5.5) {
      const pFx = Math.sin(state.yaw), pFz = Math.cos(state.yaw);
      const aFx = Math.sin(st.yaw), aFz = Math.cos(st.yaw);
      const pCid = CAR_PARAMS.carId || 'r33';
      const pArm = pCid === 'kei' ? 0.96 : (pCid === 'mitsu_i' || pCid === 'mitsu_i_cup' || pCid === 'wagonr_custom') ? 1.02 : (pCid === 'hatch' || pCid === 'coupe') ? 1.24 : (pCid === 'r33' || pCid === 'crown') ? 1.44 : 1.32;
      const pRad = pCid === 'kei' ? 0.74 : (pCid === 'mitsu_i' || pCid === 'mitsu_i_cup' || pCid === 'wagonr_custom') ? 0.76 : (pCid === 'hatch' || pCid === 'coupe') ? 0.85 : (pCid === 'r33' || pCid === 'crown') ? 0.89 : 0.86;
      const aArm = ai.arm || 1.36, aRad = ai.rad || 0.87, minD = pRad + aRad;
      let bestOv = 0, bestNx = 0, bestNz = 0, bestParmX = 0, bestParmZ = 0, bestAarmX = 0, bestAarmZ = 0, hitX = wx, hitZ = wz;
      for (let ps = -1; ps <= 1; ps += 1) {
        const px = state.x + pFx * pArm * ps, pz = state.z + pFz * pArm * ps;
        for (let as = -1; as <= 1; as += 1) {
          const ax = wx + aFx * aArm * as, az = wz + aFz * aArm * as;
          const dx = px - ax, dz = pz - az;
          const d2 = dx * dx + dz * dz;
          if (d2 < minD * minD) {
            const d = Math.max(0.08, Math.sqrt(d2));
            const ov = minD - d;
            if (ov > bestOv) {
              bestOv = ov;
              bestNx = dx / d; bestNz = dz / d;
              bestParmX = pFx * pArm * ps; bestParmZ = pFz * pArm * ps;
              bestAarmX = aFx * aArm * as; bestAarmZ = aFz * aArm * as;
              hitX = (px + ax) * 0.5; hitZ = (pz + az) * 0.5;
            }
          }
        }
      }
      if (bestOv > 0) {
        const mP = liveSetup ? (liveSetup.massKg || CAR_PARAMS.mass || 1540) : 1540;
        const mA = cp.mass || ai.mass || 1480;
        const invP = 1.0 / mP, invA = 1.0 / mA, invSum = invP + invA;
        const sepP = invP / invSum, sepA = invA / invSum;
        state.x += bestNx * (bestOv + 0.004) * sepP;
        state.z += bestNz * (bestOv + 0.004) * sepP;
        st.x -= bestNx * (bestOv + 0.004) * sepA;
        st.z -= bestNz * (bestOv + 0.004) * sepA;

        const rvx = state.vx - st.vx, rvz = state.vz - st.vz;
        const vn = rvx * bestNx + rvz * bestNz;
        if (vn < 0) {
          const rest = (-vn) > 2.8 ? 0.16 : 0.03;
          const jTotal = -(1 + rest) * vn / invSum;
          const jP = jTotal * invP;
          const jA = jTotal * invA;
          state.vx += bestNx * jP;
          state.vz += bestNz * jP;
          st.vx -= bestNx * jA;
          st.vz -= bestNz * jA;
          const txN = -bestNz, tzN = bestNx;
          const vt = rvx * txN + rvz * tzN;
          const jtTotal = THREE.MathUtils.clamp(-vt / invSum * 0.06, -Math.abs(jTotal) * 0.22, Math.abs(jTotal) * 0.22);
          const jtP = jtTotal * invP, jtA = jtTotal * invA;
          state.vx += txN * jtP;
          state.vz += tzN * jtP;
          st.vx -= txN * jtA;
          st.vz -= tzN * jtA;
          const jPx = bestNx * jP + txN * jtP, jPz = bestNz * jP + tzN * jtP;
          const pCrossJ = bestParmZ * jPx - bestParmX * jPz;
          state.yawRate += (pCrossJ * mP) / (CAR_PARAMS.Iz || 2600) * 0.45;
          const jAx = -bestNx * jA - txN * jtA, jAz = -bestNz * jA - tzN * jtA;
          const aCrossJ = bestAarmZ * jAx - bestAarmX * jAz;
          st.yawRate += (aCrossJ * mA) / (cp.Iz || 2400) * 0.45;
          if (Math.abs(vn) > 1.2) {
            liveEvents.impactStrength = Math.max(liveEvents.impactStrength, THREE.MathUtils.clamp(Math.abs(vn) / 14, 0.12, 0.90));
            if (Math.abs(vn) > 2.4 && typeof emitSparks === 'function') emitSparks(hitX, wy + 0.45, hitZ, 12, state.vx, state.vz);
          }
        }
      }
    }

    const camDist2 = (st.x - cullRefX) * (st.x - cullRefX) + (st.z - cullRefZ) * (st.z - cullRefZ);
    if (ai !== specAi && camDist2 > 450 * 450) {
      ai.root.visible = false;
      continue;
    }
    ai.root.visible = true;

    const roadSlope = (nB.y - nA.y) / NRING_SPACING;
    if (ai.wheels) {
      const avgW = (Math.abs(st.wheelOmega[0]) + Math.abs(st.wheelOmega[1]) + Math.abs(st.wheelOmega[2]) + Math.abs(st.wheelOmega[3])) * 0.25;
      ai.wheelSpinAngle = ((ai.wheelSpinAngle || 0) + avgW * dt) % (Math.PI * 200);
      const AI_W_OFF = [
        { x:  0.78, z:  1.35 },
        { x: -0.78, z:  1.35 },
        { x:  0.78, z: -1.37 },
        { x: -0.78, z: -1.37 }
      ];
      for (let wi = 0; wi < 4; wi++) {
        const aw = ai.wheels[wi];
        if (!aw) continue;
        if (aw.baseY === undefined) aw.baseY = aw.piv.position.y;
        if (aw.isFront) aw.piv.rotation.y = st.wheelSteer ? (st.wheelSteer[wi] || st.steerAngle) : st.steerAngle;
        if (aw.spin) aw.spin.rotation.x = ai.wheelSpinAngle;
        const wo = AI_W_OFF[wi];
        const gOff = st.wheelGroundOffset ? (st.wheelGroundOffset[wi] || 0) : 0;
        const travel = THREE.MathUtils.clamp(-st.heave + wo.z * st.pitch - wo.x * st.roll + gOff, -0.14, 0.14);
        aw.piv.position.y = aw.baseY + travel;
      }
    }

    ai.root.position.set(st.x, st.y, st.z);
    ai.root.rotation.y = st.yaw;
    ai.chassis.position.y = st.heave;
    ai.chassis.rotation.x = st.pitch + st.roadPitch;
    ai.chassis.rotation.z = st.roll + st.roadRoll;
    ai.shadow.rotation.x = -Math.PI / 2 - Math.asin(THREE.MathUtils.clamp(roadSlope, -0.35, 0.35));
    ai.shadow.rotation.z = nA.e;
    ai.shadow.material.opacity = timeOfDay === 'night' ? 0.60 : 0.85;
    ai.brakeMat.emissiveIntensity = ai.brakeOn ? 2.5 : (timeOfDay === 'night' ? 0.90 : 0.08);
  }
  // Pairwise AI <-> AI Physical Separation & Momentum Exchange (in real world-space physics!)
  for (let i = 0; i < nringAiCars.length; i++) {
    const a = nringAiCars[i];
    if (!a.active || !a.physCtx) continue;
    const stA = a.physCtx.state;
    for (let k = i + 1; k < nringAiCars.length; k++) {
      const b = nringAiCars[k];
      if (!b.active || !b.physCtx) continue;
      const stB = b.physCtx.state;
      const dx = stB.x - stA.x, dz = stB.z - stA.z;
      const d2 = dx * dx + dz * dz;
      const minSep = 2.4;
      if (d2 < minSep * minSep && Math.abs(stB.y - stA.y) < 1.8) {
        const d = Math.max(0.1, Math.sqrt(d2));
        const nxSep = dx / d, nzSep = dz / d;
        const ov = minSep - d;
        stA.x -= nxSep * ov * 0.5; stA.z -= nzSep * ov * 0.5;
        stB.x += nxSep * ov * 0.5; stB.z += nzSep * ov * 0.5;
        const rvx = stB.vx - stA.vx, rvz = stB.vz - stA.vz;
        const vn = rvx * nxSep + rvz * nzSep;
        if (vn < 0) {
          const j = -0.55 * vn;
          stA.vx -= nxSep * j; stA.vz -= nzSep * j;
          stB.vx += nxSep * j; stB.vz += nzSep * j;
        }
      }
    }
  }
}

// ============================================================
// RACE MODE (Grid Start + 5-Red-Light Countdown) & SPECTATOR WATCH MODE
// ============================================================
var nringRaceMode = false;
var racePhase = 'idle'; // 'idle' | 'intro' | 'countdown' | 'racing' | 'finished'
var racePhaseTimer = 0;
var raceTotalLaps = 1;
var playerRaceProg = 0;
var playerPrevRaceIdx = 0;
var raceStartClockMs = 0;
var raceFinishAnimId = 0;
var raceLightsLit = 0;
var spectateMode = false;
var spectateCarIdx = 0;
var spectateAngleIdx = 0;
var spectateTimer = 0;
var SPECTATE_ANGLE_NAMES = ['ローチェイス', 'フロント3/4', 'ヘリ俯瞰', 'ボンネット'];

var raceStartOverlayEl = document.getElementById('race-start-overlay');
var raceStartBannerEl = document.getElementById('race-start-banner');
var raceLightsBoxEl = document.getElementById('race-lights-box');
var nringModeHudEl = document.getElementById('nring-mode-hud');
var nringModeBadgeEl = document.getElementById('nring-mode-badge');
var nringModeInfoEl = document.getElementById('nring-mode-info');
var btnWatchNextEl = document.getElementById('btn-watch-next');

