'use strict';
const spatialPathState = {
  delL: new Float32Array(5), delR: new Float32Array(5),
  gainL: new Float32Array(5), gainR: new Float32Array(5),
  delGnd: new Float32Array(5), gainGnd: new Float32Array(5),
  delWall: new Float32Array(5), gainWall: new Float32Array(5),
  airAlpha: new Float32Array(5),
  warpReset: false
};
let spatialWarpPending = false;
let prevCamPosAudio = { x: 0, y: 4, z: 4, tMs: 0 };
let lastSpatialSolveMs = 0;

function solveSpatialAcoustics(nowMs, sr) {
  const sinY = Math.sin(state.yaw), cosY = Math.cos(state.yaw);
  const camX = camera.position.x, camY = camera.position.y, camZ = camera.position.z;
  // Live camera forward & right vectors from actual camera.matrixWorld (never stale camLook!)
  camera.updateMatrixWorld();
  const me = camera.matrixWorld.elements;
  let fwdX = -me[8], fwdY = -me[9], fwdZ = -me[10];
  const fLen = Math.hypot(fwdX, fwdY, fwdZ) || 1;
  fwdX /= fLen; fwdY /= fLen; fwdZ /= fLen;
  let rgtX = -fwdZ, rgtZ = fwdX;
  const rLen = Math.hypot(rgtX, rgtZ) || 1;
  rgtX /= rLen; rgtZ /= rLen;

  // Stereo virtual camera mic pair (±0.11m spacing)
  const micHalf = 0.11;
  const micLX = camX - rgtX * micHalf, micLY = camY, micLZ = camZ - rgtZ * micHalf;
  const micRX = camX + rgtX * micHalf, micRY = camY, micRZ = camZ + rgtZ * micHalf;

  const refDist = 3.5, minDist = 1.2;
  const gndY = state.y;

  // Find nearest container/warehouse wall face in Docks for 1st-order Image Source Reflection & Occlusion
  let nearWall = null;
  if (activeWorld === 'docks' && colliderGrid) {
    const midX = (state.x + camX) * 0.5, midZ = (state.z + camZ) * 0.5;
    const bkt = colliderGrid.get(`${Math.floor(midX / COLLIDER_CELL)},${Math.floor(midZ / COLLIDER_CELL)}`);
    if (bkt && bkt.length > 0) {
      let bestD2 = 1600; // max 40m
      for (let bi = 0; bi < bkt.length; bi++) {
        const bx = colliders[bkt[bi]];
        const cx = (bx.minX + bx.maxX) * 0.5, cz = (bx.minZ + bx.maxZ) * 0.5;
        const d2 = (cx - midX) * (cx - midX) + (cz - midZ) * (cz - midZ);
        if (d2 < bestD2) { bestD2 = d2; nearWall = bx; }
      }
    }
  }

  for (let e = 0; e < 5; e++) {
    const em = EMITTER_LOCAL[e];
    const ex = state.x + em.x * cosY + em.z * sinY;
    const ey = state.y + em.y;
    const ez = state.z - em.x * sinY + em.z * cosY;
    const edx = em.dx * cosY + em.dz * sinY;
    const edy = em.dy;
    const edz = -em.dx * sinY + em.dz * cosY;

    // Direct path to Left & Right mic capsules
    const vLx = micLX - ex, vLy = micLY - ey, vLz = micLZ - ez;
    const dL = Math.hypot(vLx, vLy, vLz) || 0.1;
    const vRx = micRX - ex, vRy = micRY - ey, vRz = micRZ - ez;
    const dR = Math.hypot(vRx, vRy, vRz) || 0.1;
    const dMid = 0.5 * (dL + dR);

    spatialPathState.delL[e] = (dL / SPEED_OF_SOUND_AIR) * sr;
    spatialPathState.delR[e] = (dR / SPEED_OF_SOUND_AIR) * sr;

    const pGainL = refDist / Math.max(dL, minDist);
    const pGainR = refDist / Math.max(dR, minDist);

    // Emitter radiation directivity + Virtual Mic Cardioid (0.55 + 0.45 * cos(theta))
    const emitDotL = (edx * vLx + edy * vLy + edz * vLz) / dL;
    const emitDirL = (1 - em.dirBias) + em.dirBias * Math.max(-0.3, emitDotL);
    const micDotL = (-vLx * fwdX - vLy * fwdY - vLz * fwdZ) / dL;
    const cardL = 0.55 + 0.45 * micDotL;

    const emitDotR = (edx * vRx + edy * vRy + edz * vRz) / dR;
    const emitDirR = (1 - em.dirBias) + em.dirBias * Math.max(-0.3, emitDotR);
    const micDotR = (-vRx * fwdX - vRy * fwdY - vRz * fwdZ) / dR;
    const cardR = 0.55 + 0.45 * micDotR;

    // Car-body / hood occlusion + Obstacle UTD-lite edge diffraction
    let occGain = 1.0;
    let airAlpha = Math.exp(-dMid * 0.0045);
    if (e === 1 || e === 2 || e === 3) {
      // Front engine bay / intake occluded when mic is behind car
      const behindFactor = Math.max(0, -(sinY * (camX - state.x) + cosY * (camZ - state.z)) / Math.max(1, dMid));
      occGain *= (1.0 - behindFactor * 0.35);
      airAlpha *= (1.0 - behindFactor * 0.25);
    }
    if (nearWall && nearWall.minX !== undefined) {
      const tMid = 0.5;
      const px = ex + (camX - ex) * tMid, pz = ez + (camZ - ez) * tMid, py = ey + (camY - ey) * tMid;
      const wMaxY = nearWall.maxY || 8.0;
      if (px >= nearWall.minX && px <= nearWall.maxX && pz >= nearWall.minZ && pz <= nearWall.maxZ && py < wMaxY) {
        // Occluded by container/warehouse -> UTD-inspired edge diffraction over top edge
        const edgeClear = Math.max(0.2, wMaxY - py);
        occGain *= 0.32 / (1.0 + edgeClear * 0.25);
        airAlpha *= 0.45;
      }
    }

    spatialPathState.gainL[e] = pGainL * emitDirL * cardL * occGain;
    spatialPathState.gainR[e] = pGainR * emitDirR * cardR * occGain;
    spatialPathState.airAlpha[e] = Math.max(0.08, Math.min(0.98, airAlpha));

    // 1st-order Ground Reflection (Image Source y_img = 2*gndY - ey)
    const eyImg = 2 * gndY - ey;
    const dGnd = Math.hypot(camX - ex, camY - eyImg, camZ - ez);
    spatialPathState.delGnd[e] = (dGnd / SPEED_OF_SOUND_AIR) * sr;
    spatialPathState.gainGnd[e] = (refDist / Math.max(dGnd, minDist)) * 0.36 * occGain;

    // 1st-order Container Wall Reflection (Image Source across nearest finite face)
    let walGain = 0, walDel = spatialPathState.delGnd[e];
    if (nearWall && nearWall.minX !== undefined) {
      const wxC = (nearWall.minX + nearWall.maxX) * 0.5, wzC = (nearWall.minZ + nearWall.maxZ) * 0.5;
      const dxW = ex - wxC, dzW = ez - wzC;
      const wallX = dxW >= 0 ? nearWall.maxX : nearWall.minX;
      const wallZ = dzW >= 0 ? nearWall.maxZ : nearWall.minZ;
      if (Math.abs(ex - wallX) < Math.abs(ez - wallZ)) {
        const exImg = 2 * wallX - ex;
        const tHit = (wallX - exImg) / ((camX - exImg) || 1e-4);
        const zHit = ez + (camZ - ez) * tHit;
        const yHit = ey + (camY - ey) * tHit;
        if (tHit > 0 && tHit < 1 && zHit >= nearWall.minZ && zHit <= nearWall.maxZ && yHit >= 0 && yHit <= (nearWall.maxY || 8)) {
          const dW = Math.hypot(camX - exImg, camY - ey, camZ - ez);
          walDel = (dW / SPEED_OF_SOUND_AIR) * sr;
          walGain = (refDist / Math.max(dW, minDist)) * 0.28;
        }
      } else {
        const ezImg = 2 * wallZ - ez;
        const tHit = (wallZ - ezImg) / ((camZ - ezImg) || 1e-4);
        const xHit = ex + (camX - ex) * tHit;
        const yHit = ey + (camY - ey) * tHit;
        if (tHit > 0 && tHit < 1 && xHit >= nearWall.minX && xHit <= nearWall.maxX && yHit >= 0 && yHit <= (nearWall.maxY || 8)) {
          const dW = Math.hypot(camX - ex, camY - ey, camZ - ezImg);
          walDel = (dW / SPEED_OF_SOUND_AIR) * sr;
          walGain = (refDist / Math.max(dW, minDist)) * 0.28;
        }
      }
    }
    if (walGain === 0 && activeWorld === 'shuto' && typeof shutoQueryHint !== 'undefined' && shutoQueryHint && shutoQueryHint.nx !== undefined && shutoQueryHint.half) {
      const qH = shutoQueryHint;
      const wallSide = qH.lat >= 0 ? 1 : -1;
      const dToWall = Math.max(0.6, qH.half - Math.abs(qH.lat));
      if (dToWall < 7.5 || qH.inTunnel) {
        const wNx = qH.nx * wallSide, wNz = qH.nz * wallSide;
        const imgShift = 2 * dToWall;
        const exImg = ex + wNx * imgShift;
        const ezImg = ez + wNz * imgShift;
        const dW = Math.hypot(camX - exImg, camY - ey, camZ - ezImg);
        walDel = (dW / SPEED_OF_SOUND_AIR) * sr;
        const prox = THREE.MathUtils.clamp(1.0 - dToWall / 7.5, 0.15, 1.0);
        walGain = (refDist / Math.max(dW, minDist)) * (qH.inTunnel ? 0.34 : 0.24) * prox;
      }
    }
    spatialPathState.delWall[e] = walDel;
    spatialPathState.gainWall[e] = walGain;
  }
  spatialPathState.warpReset = spatialWarpPending;
  spatialWarpPending = false;
}

let lastAfterfireSimTime = -10;
function updateAudio() {
  const carId = selectCarEl ? selectCarEl.value : 'r33';
  const profile = CAR_ACOUSTIC_PROFILES[carId] || CAR_ACOUSTIC_PROFILES.r33;
  updateSpatialIR(activeWorld || 'docks');
  if (audioCtx && !isMuted) {
    syncAudioListenerFromCamera(camera);
    const tNow = audioCtx.currentTime;
    const inTun = activeWorld === 'shuto' && typeof shutoQueryHint !== 'undefined' && shutoQueryHint && !!shutoQueryHint.inTunnel;
    let wallProx = 0;
    if (activeWorld === 'shuto' && typeof shutoQueryHint !== 'undefined' && shutoQueryHint && shutoQueryHint.half) {
      const dWall = Math.max(0, shutoQueryHint.half - Math.abs(shutoQueryHint.lat || 0));
      wallProx = THREE.MathUtils.clamp(1.0 - dWall / 3.8, 0, 1);
    }
    if (tunnelWetGain) {
      const tgtTunWet = inTun ? 0.34 : (wallProx * 0.085);
      tunnelWetGain.gain.setTargetAtTime(tgtTunWet, tNow, 0.11);
    }
    if (spatialWetGain) {
      const baseWet = activeWorld === 'docks' ? 0.10 : 0.04;
      const tgtOpenWet = inTun ? 0.03 : (baseWet + wallProx * 0.07);
      spatialWetGain.gain.setTargetAtTime(tgtOpenWet, tNow, 0.11);
    }
    if (cabinFilter) {
      const tgtCabHz = (typeof cameraMode !== 'undefined' && cameraMode === 'bumper') ? 3400 : (typeof cameraMode !== 'undefined' && cameraMode === 'hood') ? 9500 : 18500;
      cabinFilter.frequency.setTargetAtTime(tgtCabHz, tNow, 0.06);
    }
  }

  const nowMs = performance.now();
  const sr = audioCtx ? audioCtx.sampleRate : 48000;
  let camWindSpeed = 0;
  if (nowMs - prevCamPosAudio.tMs > 10) {
    const dtC = Math.max(0.01, (nowMs - prevCamPosAudio.tMs) / 1000);
    const camJump = Math.hypot(camera.position.x - prevCamPosAudio.x, camera.position.y - prevCamPosAudio.y, camera.position.z - prevCamPosAudio.z);
    camWindSpeed = (spatialWarpPending || camJump > 4.0) ? 0 : Math.min(95, camJump / dtC);
    prevCamPosAudio.x = camera.position.x; prevCamPosAudio.y = camera.position.y; prevCamPosAudio.z = camera.position.z;
    prevCamPosAudio.tMs = nowMs;
  }
  if (nowMs - lastSpatialSolveMs >= 32 || spatialWarpPending) {
    lastSpatialSolveMs = nowMs;
    solveSpatialAcoustics(nowMs, sr);
  }

  const audioPayload = {
    rpm: state.rpm,
    throttle: telemetry.effThrottle,
    mapKpa: telemetry.manifoldPressureKpa,
    boost: state.boost,
    turboRpm: telemetry.turboRpm,
    engineLoad: telemetry.engineLoad,
    transRpm: telemetry.transRpm,
    transmittedTorque: telemetry.transmittedTorque,
    exhaustTempC: telemetry.exhaustTempC,
    bovVentFlow: telemetry.bovVentFlow,
    fuelCut: telemetry.fuelCut,
    gear: state.gear,
    isMuted: isMuted || pauseActive || spectateMode || (menuActive && !carStudioOpen),
    camWindSpeed,
    srcGains: {
      exh: audioDebugState.exh,
      int: audioDebugState.int * audioDebugState.intakeRelGain,
      mech: audioDebugState.mech,
      gear: audioDebugState.gear,
      turbo: audioDebugState.turbo
    },
    spatial: spatialPathState,
    profile
  };

  if (window.__engineWorkletNode) {
    window.__engineWorkletNode.port.postMessage(audioPayload);
    spatialPathState.warpReset = false;
  } else if (window.__fallbackKernel) {
    window.__fallbackKernel.applyState(audioPayload);
    spatialPathState.warpReset = false;
  } else if (window.__fallbackOsc && audioCtx) {
    const { osc, g } = window.__fallbackOsc;
    const f = (state.rpm / 60) * (profile.cylinders * 0.5);
    osc.frequency.setTargetAtTime(Math.max(20, f), audioCtx.currentTime, 0.03);
    g.gain.setTargetAtTime(isMuted ? 0 : (0.08 + telemetry.effThrottle * 0.12), audioCtx.currentTime, 0.03);
  }

  if (telemetry.handBrakeRaw && !prevHandbrakeAudio) playHandbrakeClick();
  prevHandbrakeAudio = !!telemetry.handBrakeRaw;

  if (audioCtx && !isMuted) {
    if (telemetry.throttle < 0.04 && state.rpm > 6200 && telemetry.exhaustEnergy > 0.28 && (state.simTime - lastAfterfireSimTime) > 3.2) {
      lastAfterfireSimTime = state.simTime;
      playBovOrPop(true);
    }
  }
}

