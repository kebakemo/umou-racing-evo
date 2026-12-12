'use strict';
// ============================================================
// 8. CAMERA & OBSTACLE-AVOIDING DRONE CAM + RENDER LOOP
// ============================================================
const droneCam = new THREE.PerspectiveCamera(54, 16 / 9, 0.25, 450);
const dronePos = new THREE.Vector3(-8, 6, 4);
const dronePosVel = { x: 0, y: 0, z: 0 };
const droneTargetFiltered = new THREE.Vector3(-8, 6, 4);
const droneLook = new THREE.Vector3(0, 1, 12);
const droneLookVel = { x: 0, y: 0, z: 0 };
let droneInitialized = false;
let droneOrbitPhase = 0.4;
let droneDriftBias = 0;
let droneShotTimer = 0;
let droneShotIdx = 0;
let droneBankRoll = 0;
let droneMoveYaw = 0;
let droneSlipSmooth = 0;
let droneSpeedSmooth = 0;
let droneDriftActive = false;
let droneDriftMix = 0;
let droneSideOffset = 0;
let droneDistSmooth = 8.2;
let droneHeightSmooth = 3.2;
let droneVxSmooth = 0;
let droneVzSmooth = 0;

// Analytical Critically Damped Spring (Game Programming Gems 4 / SmoothDamp, zeta = 1.0)
function smoothDampScalar(current, target, velObj, key, smoothTime, maxSpeed, dt) {
  const st = Math.max(0.0001, smoothTime);
  const omega = 2.0 / st;
  const x = omega * dt;
  const exp = 1.0 / (1.0 + x + 0.48 * x * x + 0.235 * x * x * x);
  let change = current - target;
  const originalTo = target;
  const maxChange = maxSpeed * st;
  if (change > maxChange) change = maxChange;
  else if (change < -maxChange) change = -maxChange;
  target = current - change;
  const temp = (velObj[key] + omega * change) * dt;
  velObj[key] = (velObj[key] - omega * temp) * exp;
  let output = target + (change + temp) * exp;
  if ((originalTo - current > 0) === (output > originalTo)) {
    output = originalTo;
    velObj[key] = (output - originalTo) / Math.max(dt, 1e-4);
  }
  return output;
}

function shortestAngleDiff(from, to) {
  let d = (to - from + Math.PI) % (Math.PI * 2);
  if (d < 0) d += Math.PI * 2;
  return d - Math.PI;
}

function updateDroneCamera(dt) {
  const safeDt = Math.min(0.05, Math.max(1e-4, dt));
  const speed = Math.hypot(state.vx, state.vz);
  const sinY = Math.sin(state.yaw);
  const cosY = Math.cos(state.yaw);
  const vLatCar = state.vx * cosY - state.vz * sinY;
  const vFwdCar = state.vx * sinY + state.vz * cosY;
  const rawSlipRad = speed > 3 ? Math.atan2(vLatCar, Math.max(2, Math.abs(vFwdCar))) : 0;

  // 1. Low-pass filter car kinematics to remove curb/countersteer micro-jitter
  droneSpeedSmooth += (speed - droneSpeedSmooth) * (1 - Math.exp(-5.0 * safeDt));
  droneSlipSmooth += (rawSlipRad - droneSlipSmooth) * (1 - Math.exp(-6.5 * safeDt));
  droneVxSmooth += (state.vx - droneVxSmooth) * (1 - Math.exp(-7.0 * safeDt));
  droneVzSmooth += (state.vz - droneVzSmooth) * (1 - Math.exp(-7.0 * safeDt));

  const rawMoveYaw = speed > 3.5 ? Math.atan2(state.vx, state.vz) : state.yaw;
  if (!droneInitialized) {
    droneMoveYaw = rawMoveYaw;
  } else {
    const yawAlpha = 1 - Math.exp(-(speed > 3.5 ? 5.2 : 3.0) * safeDt);
    droneMoveYaw += shortestAngleDiff(droneMoveYaw, rawMoveYaw) * yawAlpha;
  }

  // 2. Schmitt-Trigger Hysteresis + Continuous Drift Blend (prevents rapid mode flipping)
  if (!droneDriftActive && droneSpeedSmooth > 7.0 && Math.abs(droneSlipSmooth) > 0.24) {
    droneDriftActive = true;
  } else if (droneDriftActive && (droneSpeedSmooth < 4.5 || Math.abs(droneSlipSmooth) < 0.14)) {
    droneDriftActive = false;
  }
  droneDriftMix += ((droneDriftActive ? 1 : 0) - droneDriftMix) * (1 - Math.exp(-2.8 * safeDt));

  if (droneDriftActive) {
    droneShotTimer += safeDt;
    if (droneShotTimer > 4.5) {
      droneShotTimer = 0;
      droneShotIdx = (droneShotIdx + 1) % 3;
    }
  } else {
    droneShotTimer = 0;
  }

  // 3. Cinema Shot Director with Continuous Outside-Orbit Transitions
  let desiredSide = 0;
  let desiredDist = 8.2;
  let desiredH = state.y + 3.2;
  let shotLabel = 'AUTONOMOUS';

  const sgn = Math.abs(droneSlipSmooth) > 0.05 ? Math.sign(droneSlipSmooth) : Math.sign(droneDriftBias || 1);
  droneDriftBias += ((droneDriftActive ? sgn : 0) - droneDriftBias) * (1 - Math.exp(-3.2 * safeDt));

  // Chase / Idle baseline
  let chaseSide, chaseDist, chaseH;
  if (droneSpeedSmooth < 2.5) {
    droneOrbitPhase += safeDt * 0.36;
    chaseSide = shortestAngleDiff(droneMoveYaw + Math.PI, state.yaw + droneOrbitPhase);
    chaseDist = 7.6;
    chaseH = state.y + 2.8 + Math.sin(droneOrbitPhase * 1.4) * 0.45;
  } else {
    droneOrbitPhase += safeDt * (0.28 + Math.min(0.18, droneSpeedSmooth * 0.005));
    chaseSide = Math.sin(droneOrbitPhase) * 0.38;
    chaseDist = 8.4 + Math.min(4.4, droneSpeedSmooth * 0.11);
    chaseH = state.y + 3.2 + Math.sin(droneOrbitPhase * 0.75) * 0.65 + Math.min(2.0, droneSpeedSmooth * 0.045);
  }

  // Drift shot parameters (all expressed as signed offset from moveYaw + PI so transitions swing around the outside)
  let driftSide = droneDriftBias * 1.05;
  let driftDist = 6.8;
  let driftH = state.y + 2.05;
  if (droneDriftActive) {
    if (droneShotIdx === 0) {
      driftSide = droneDriftBias * 1.05;
      driftDist = 6.8;
      driftH = state.y + 2.05;
      shotLabel = 'LOW SMOKE';
    } else if (droneShotIdx === 1) {
      driftSide = droneDriftBias * 2.15;
      driftDist = 8.8;
      driftH = state.y + 2.85;
      shotLabel = 'APEX LEAD';
    } else {
      driftSide = droneDriftBias * 0.65;
      driftDist = 10.6;
      driftH = state.y + 6.2;
      shotLabel = 'PRO CHASE';
    }
  }

  const _droneCarId = selectCarEl ? selectCarEl.value : 'r33';
  const _droneScale = (typeof CAR_CAM_SPECS !== 'undefined' && CAR_CAM_SPECS[_droneCarId]) ? CAR_CAM_SPECS[_droneCarId].droneScale : 1.0;
  const _droneTabletMul = document.body.classList.contains('tablet-ui') ? 0.90 : 1.0;
  desiredSide = chaseSide * (1 - droneDriftMix) + driftSide * droneDriftMix;
  desiredDist = (chaseDist * (1 - droneDriftMix) + driftDist * droneDriftMix) * _droneScale * _droneTabletMul;
  desiredH = chaseH * (1 - droneDriftMix) + driftH * droneDriftMix;

  const shotBlendAlpha = 1 - Math.exp(-2.5 * safeDt);
  droneSideOffset += (desiredSide - droneSideOffset) * shotBlendAlpha;
  droneDistSmooth += (desiredDist - droneDistSmooth) * shotBlendAlpha;
  droneHeightSmooth += (desiredH - droneHeightSmooth) * shotBlendAlpha;

  const targetAngle = droneMoveYaw + Math.PI + droneSideOffset;
  let dx = state.x + Math.sin(targetAngle) * droneDistSmooth;
  let dz = state.z + Math.cos(targetAngle) * droneDistSmooth;
  let targetH = droneHeightSmooth;
  let avoiding = false;

  if (activeWorld === 'docks' || activeWorld === 'drag') {
    for (let c = 0; c < colliders.length; c++) {
      const b = colliders[c];
      const bTop = b.maxY || 14.0;
      const cx = (b.minX + b.maxX) * 0.5;
      const cz = (b.minZ + b.maxZ) * 0.5;
      if (dx >= b.minX - 3.2 && dx <= b.maxX + 3.2 && dz >= b.minZ - 3.2 && dz <= b.maxZ + 3.2 && targetH < bTop + 2.8) {
        const rx = dx - cx;
        const rz = dz - cz;
        const rLen = Math.hypot(rx, rz) || 1;
        if (bTop - state.y < 14) {
          targetH = Math.max(targetH, bTop + 3.2);
        } else {
          dx += (rx / rLen) * 4.5;
          dz += (rz / rLen) * 4.5;
        }
        avoiding = true;
      }
      for (let s = 1; s <= 4; s++) {
        const f = s / 4;
        const px = state.x + (dx - state.x) * f;
        const pz = state.z + (dz - state.z) * f;
        const py = (state.y + 1.2) + (targetH - (state.y + 1.2)) * f;
        if (px >= b.minX - 1.8 && px <= b.maxX + 1.8 && pz >= b.minZ - 1.8 && pz <= b.maxZ + 1.8 && py < bTop + 2.0) {
          targetH = Math.max(targetH, bTop + 3.4);
          avoiding = true;
        }
      }
    }
  } else if (activeWorld === 'touge' && tougeNodes.length > 0) {
    const nd = tougeNodes[tougeClosestIdx];
    const progress = tougeClosestIdx / (tougeNodes.length - 1);
    const dLat = (dx - nd.x) * nd.nx + (dz - nd.z) * nd.nz;
    if (dLat > -1.0) {
      const push = (-7.5 - dLat);
      dx += nd.nx * push;
      dz += nd.nz * push;
      avoiding = true;
    }
    if (progress >= 0.67 && progress <= 0.76) {
      dx = state.x - nd.nx * 10.5 - nd.tx * 7.5;
      dz = state.z - nd.nz * 10.5 - nd.tz * 7.5;
      targetH = state.y + 3.2;
      avoiding = true;
    } else {
      targetH = Math.max(targetH, nd.y + 4.6);
    }
  } else if (activeWorld === 'nring' && nringNodes.length > 0) {
    const nd = nringNodes[nringClosestIdx];
    const dLat = (dx - nd.x) * nd.nx + (dz - nd.z) * nd.nz;
    const lim = nd.w * 0.5 + 1.6;
    if (Math.abs(dLat) > lim) {
      const push = Math.sign(dLat) * lim - dLat;
      dx += nd.nx * push;
      dz += nd.nz * push;
      avoiding = true;
    }
    targetH = Math.max(targetH, nd.y + 4.2);
  } else if (activeWorld === 'corkscrew' && corkscrewNodes.length > 0) {
    const nd = corkscrewNodes[corkscrewClosestIdx];
    const dLat = Math.abs((dx - nd.x) * nd.nx + (dz - nd.z) * nd.nz);
    if (dLat > nd.w * 0.5 + 4.0) {
      targetH = Math.max(targetH, nd.y + 7.5);
      avoiding = true;
    } else {
      targetH = Math.max(targetH, nd.y + 4.2);
    }
  } else if (activeWorld === 'shuto' && state._camRoad) {
    const cr = state._camRoad;
    targetH = Math.max(targetH, cr.y + 2.8);
    if (cr.inTunnel) {
      const tunMax = cr.y + (SHUTO_MAP.tunnel ? SHUTO_MAP.tunnel.roof_h : 6.0) - 0.85;
      if (targetH > tunMax) { targetH = tunMax; avoiding = true; }
    }
  } else if (activeWorld === 'circuit' && circuitNodes.length > 0) {
    const nd = circuitNodes[circuitClosestIdx];
    const dLat = Math.abs((dx - nd.x) * nd.nx + (dz - nd.z) * nd.nz);
    if (dLat > nd.w * 0.5 + 4.5) {
      targetH = Math.max(targetH, state.y + 12.5);
      avoiding = true;
    }
  }

  const clampedTargetY = Math.max(state.y + 2.2, targetH);
  const rawTargetPos = _droneRawPos.set(dx, clampedTargetY, dz);
  const desiredDroneLook = _droneDesLook.set(
    state.x + droneVxSmooth * 0.16,
    state.y + 0.92,
    state.z + droneVzSmooth * 0.16
  );

  // Snap cleanly on first frame, car reset, or course switch
  if (!droneInitialized || dronePos.distanceToSquared(rawTargetPos) > 100 * 100) {
    droneTargetFiltered.copy(rawTargetPos);
    dronePos.copy(rawTargetPos);
    dronePosVel.x = dronePosVel.y = dronePosVel.z = 0;
    droneLook.copy(desiredDroneLook);
    droneLookVel.x = droneLookVel.y = droneLookVel.z = 0;
    droneInitialized = true;
  } else {
    // 4. Double Damper Stage 1: pre-filter target so obstacle triggers don't impulse-shock the drone
    const preAlphaXZ = 1 - Math.exp(-9.0 * safeDt);
    const preAlphaY = 1 - Math.exp(-7.5 * safeDt);
    droneTargetFiltered.x += (rawTargetPos.x - droneTargetFiltered.x) * preAlphaXZ;
    droneTargetFiltered.y += (rawTargetPos.y - droneTargetFiltered.y) * preAlphaY;
    droneTargetFiltered.z += (rawTargetPos.z - droneTargetFiltered.z) * preAlphaXZ;
    if (droneTargetFiltered.y < state.y + 2.0) droneTargetFiltered.y = state.y + 2.0;

    // 5. Double Damper Stage 2: Critically Damped Spring flight (zero overshoot / oscillation)
    dronePos.x = smoothDampScalar(dronePos.x, droneTargetFiltered.x, dronePosVel, 'x', 0.28, 60, safeDt);
    dronePos.y = smoothDampScalar(dronePos.y, droneTargetFiltered.y, dronePosVel, 'y', 0.32, 35, safeDt);
    dronePos.z = smoothDampScalar(dronePos.z, droneTargetFiltered.z, dronePosVel, 'z', 0.28, 60, safeDt);

    if (dronePos.y < state.y + 1.8) {
      dronePos.y = state.y + 1.8;
      if (dronePosVel.y < 0) dronePosVel.y *= 0.25;
    }

    // 6. Gimbal-Stabilized Subject Tracking (fast critically damped look-at)
    droneLook.x = smoothDampScalar(droneLook.x, desiredDroneLook.x, droneLookVel, 'x', 0.12, 90, safeDt);
    droneLook.y = smoothDampScalar(droneLook.y, desiredDroneLook.y, droneLookVel, 'y', 0.14, 50, safeDt);
    droneLook.z = smoothDampScalar(droneLook.z, desiredDroneLook.z, droneLookVel, 'z', 0.12, 90, safeDt);
  }

  // 7. Cinema Gimbal Horizon Roll & Frame-Rate-Independent FOV
  const driftBank = THREE.MathUtils.clamp(-droneSlipSmooth * 0.13, -0.14, 0.14);
  const gripBank = THREE.MathUtils.clamp(-state.yawRate * 0.05, -0.09, 0.09);
  const targetBank = gripBank * (1 - droneDriftMix) + driftBank * droneDriftMix;
  droneBankRoll += (targetBank - droneBankRoll) * (1 - Math.exp(-4.0 * safeDt));

  const fwdDir = _droneFwd.subVectors(droneLook, dronePos).normalize();
  const rightDir = _droneRight.crossVectors(fwdDir, _worldUpVec).normalize();
  droneCam.up.set(0, 1, 0).addScaledVector(rightDir, Math.sin(droneBankRoll)).normalize();

  droneCam.position.copy(dronePos);
  droneCam.lookAt(droneLook);
  const targetFov = 54 + droneDriftMix * (droneShotIdx === 0 ? 7 : 2) + Math.min(11, droneSpeedSmooth * 0.22);
  droneCam.fov += (targetFov - droneCam.fov) * (1 - Math.exp(-4.2 * safeDt));
  droneCam.updateProjectionMatrix();


}

