'use strict';
let nringRaceClass = 'gtr'; // 'gtr' | 'street'
const nringAiPools = { gtr: [], street: [] };
function initNringAiCars() {
  const buildPool = (cls, specs) => {
    if (nringAiPools[cls].length > 0) return;
    specs.forEach((sp) => {
      const root = new THREE.Group();
      root.visible = false;
      const chassis = new THREE.Group();
      root.add(chassis);
      const shadow = carContactShadowMesh.clone();
      shadow.material = carContactShadowMesh.material.clone();
      root.add(shadow);

      const srcMap = {
        r33: r33Group, jdm: jdmGroup, hatch: hatchGroup, coupe: coupeGroup,
        crown: crownGroup, mitsu_i: mitsuIGroup, wagonr_custom: wagonrGroup
      };
      const srcGroup = srcMap[sp.type] || jdmGroup;
      const clone = srcGroup.clone();
      clone.visible = true;
      if (sp.type === 'mitsu_i') {
        const aeroSub = clone.getObjectByName('mitsuICupAero');
        if (aeroSub) aeroSub.visible = !!sp.cupAero;
      }
      const brakeMat = new THREE.MeshStandardMaterial({ color: 0x7a0d12, emissive: 0xff1616, emissiveIntensity: 0.15, roughness: 0.12, metalness: 0.15 });
      let clonedPaintMat = null;
      clone.traverse((obj) => {
        if (!obj.isMesh) return;
        obj.castShadow = false;
        obj.receiveShadow = false;
        const m = obj.material;
        if (!m) return;
        if (m === jdmBrakeMat || m === r33BrakeMat || m === streetBrakeMat) {
          obj.material = brakeMat;
        } else if (streetPaintMats.includes(m) || (m.color && (m.clearcoat > 0.5 || m.metalness > 0.65) && m.roughness > 0.08 && m.roughness < 0.25 && m.color.getHex() !== 0xf8fafc && m.color.getHex() !== 0xf1f5f9 && m.color.getHex() !== 0xe8edf2)) {
          if (!clonedPaintMat) {
            clonedPaintMat = m.clone();
            clonedPaintMat.color.setHex(sp.color);
          }
          obj.material = clonedPaintMat;
        }
      });
      const aiWheels = ['FL', 'FR', 'RL', 'RR'].map((tag) => {
        const piv = clone.getObjectByName('aiWheel_' + tag);
        return piv ? { piv, spin: piv.getObjectByName('aiWheelSpin'), isFront: tag[0] === 'F' } : null;
      });
      chassis.add(clone);
      nringWorldGroup.add(root);
      nringAiPools[cls].push({
        carType: sp.cupAero ? 'mitsu_i_cup' : sp.type,
        wheels: aiWheels,
        wheelSpinAngle: 0,
        idxFloat: 0,
        offset: 0,
        vLat: 0,
        avoidOffset: 0,
        speed: 22,
        yaw: 0,
        pitch: 0,
        roll: 0,
        brakeOn: false,
        pace: sp.pace,
        aggro: sp.aggro,
        mass: sp.mass || 1480,
        arm: sp.arm || 1.36,
        rad: sp.rad || 0.87,
        passSide: 0,
        passTimer: 0,
        root,
        chassis,
        shadow,
        brakeMat,
        active: false
      });
    });
  };

  buildPool('gtr', [
    { type: 'r33', color: 0x1d3f72, pace: 1.05, aggro: 0.88, mass: 1540, arm: 1.44, rad: 0.89 },
    { type: 'r33', color: 0x2e1a3b, pace: 1.02, aggro: 0.78, mass: 1540, arm: 1.44, rad: 0.89 },
    { type: 'jdm', color: 0xd4d8de, pace: 0.99, aggro: 0.72, mass: 1280, arm: 1.32, rad: 0.86 },
    { type: 'r33', color: 0xb91c1c, pace: 0.97, aggro: 0.65, mass: 1540, arm: 1.44, rad: 0.89 },
    { type: 'jdm', color: 0xca8a04, pace: 0.94, aggro: 0.58, mass: 1280, arm: 1.32, rad: 0.86 }
  ]);
  buildPool('street', [
    { type: 'hatch',         color: 0xf8fafc, pace: 1.05, aggro: 0.82, mass: 1240, arm: 1.24, rad: 0.85 },
    { type: 'crown',         color: 0x111827, pace: 1.02, aggro: 0.74, mass: 1520, arm: 1.44, rad: 0.89 },
    { type: 'coupe',         color: 0xdc2626, pace: 1.00, aggro: 0.78, mass: 1220, arm: 1.24, rad: 0.85 },
    { type: 'wagonr_custom', color: 0xfacc15, pace: 0.98, aggro: 0.84, mass: 820,  arm: 1.02, rad: 0.76 },
    { type: 'mitsu_i',       color: 0xf472b6, pace: 0.95, aggro: 0.72, mass: 880,  arm: 1.02, rad: 0.76, cupAero: true }
  ]);

  const otherCls = nringRaceClass === 'street' ? 'gtr' : 'street';
  nringAiPools[otherCls].forEach(a => { a.active = false; a.root.visible = false; });
  nringAiCars.length = 0;
  nringAiPools[nringRaceClass].forEach(a => nringAiCars.push(a));
  nringAiBuilt = true;
}

function ensureAiPhysCtx(ai) {
  if (ai.physCtx) return ai.physCtx;
  const spec = (typeof CAR_ENGINE_SPECS !== 'undefined' && CAR_ENGINE_SPECS[ai.carType]) || CAR_PARAMS;
  const cp = Object.assign({}, CAR_PARAMS, spec);
  if (typeof computeTheoreticalGearMaxSpeeds === 'function') {
    cp.gearMaxSpeeds = computeTheoreticalGearMaxSpeeds(cp);
  }
  const drivetrain = ['r33','wagonr_custom'].includes(ai.carType) ? 'awd' : (ai.carType === 'hatch' ? 'fwd' : 'rwd');
  const ctx = createSimContext({
    carParams: cp,
    drivetrain,
    tireCompound: 'semislick',
    physicsMode: 'real',
    absEnabled: true,
    tcsEnabled: true,
    assistPct: 48,
    speedSteerEnabled: true,
    manualTrans: false
  });
  ctx.isAi = true;
  ctx.world.wet = wetRoad;
  ctx.world.activeWorld = 'nring';
  ctx.world.nringNodes = nringNodes;
  ctx.world.nringClosestIdx = 0;
  ctx.world.nringYBase = typeof NRING_DATA !== 'undefined' ? NRING_DATA.yBase : 0;
  ctx.world.disableArenaBounds = true;
  ai.physCtx = ctx;
  return ctx;
}

function syncAiPhysFromCourse(ai) {
  if (!nringBuilt || nringNodes.length === 0) return;
  const ctx = ensureAiPhysCtx(ai);
  ctx.world.activeWorld = 'nring';
  ctx.world.nringNodes = nringNodes;
  const N = nringNodes.length;
  const idxF = ((ai.idxFloat % N) + N) % N;
  const j0 = Math.floor(idxF) % N;
  const j1 = (j0 + 1) % N;
  const frac = idxF - Math.floor(idxF);
  const nA = nringNodes[j0], nB = nringNodes[j1];
  const cx = THREE.MathUtils.lerp(nA.x, nB.x, frac);
  const cy = THREE.MathUtils.lerp(nA.y, nB.y, frac);
  const cz = THREE.MathUtils.lerp(nA.z, nB.z, frac);
  const nx = THREE.MathUtils.lerp(nA.nx, nB.nx, frac);
  const nz = THREE.MathUtils.lerp(nA.nz, nB.nz, frac);
  const tx = THREE.MathUtils.lerp(nA.tx, nB.tx, frac);
  const tz = THREE.MathUtils.lerp(nA.tz, nB.tz, frac);
  const wx = cx + nx * (ai.offset || 0);
  const wz = cz + nz * (ai.offset || 0);
  const wy = cy + nringCross(nA, ai.offset || 0);
  const yaw = ai.yaw !== undefined ? ai.yaw : Math.atan2(tx, tz);
  const spd = Math.max(0, ai.speed || 0);
  const st = ctx.state;
  const cp = ctx.carParams;
  st.x = wx; st.y = wy; st.z = wz;
  st.vx = Math.sin(yaw) * spd;
  st.vz = Math.cos(yaw) * spd;
  st.vy = 0;
  st.yaw = yaw;
  st.yawRate = 0;
  st.steerAngle = 0;
  st.pitch = 0; st.pitchVel = 0;
  st.roll = 0; st.rollVel = 0;
  st.heave = 0; st.heaveVel = 0;
  st.prevRoadY = wy; st.prevRoadVy = 0; st.prevRoadYValid = true;
  st.airborne = false;
  st.speed = spd;
  st.displaySpeedKmh = spd * 3.6;
  const w0 = spd / Math.max(0.2, cp.wheelRadius);
  for (let wi = 0; wi < 4; wi++) {
    st.wheelOmega[wi] = w0;
    st.wheelSteer[wi] = 0;
    st.wheelGroundOffset[wi] = 0;
  }
  let gear = 1;
  const gms = cp.gearMaxSpeeds || [16, 27, 40, 54, 74];
  for (let g = 0; g < gms.length; g++) {
    if (spd * 3.6 > gms[g] * 0.85 && g < 4) gear = g + 2;
    else break;
  }
  st.gear = gear;
  const ratio = cp.gearRatios[Math.max(0, Math.min(4, gear - 1))] * cp.finalDrive;
  st.rpm = THREE.MathUtils.clamp((w0 * ratio * 30) / Math.PI, cp.idleRpm, cp.redlineRpm * 0.92);
  st.clutchBlend = 1; st.clutchState = 'LOCKED';
  st.shiftTimer = 0; st.shiftDir = 0;
  ctx.world.nringClosestIdx = j0;
  ai.wheelSpinAngle = 0;
  ctx.inputs.isRollingAutopilot = true;
  ctx.inputs.autopilotSteer = 0;
  ctx.inputs.sliderThrottle = 0;
  ctx.inputs.down = false;
  ctx.inputs.brakeAnalog = 0;
}

function spawnNringAiBattle() {
  if (!nringBuilt || nringNodes.length === 0) return;
  initNringAiCars();
  const N = nringNodes.length;
  const baseIdx = nringClosestIdx || 0;
  const offsetsM = [42, 92, 150, 215, 290];
  nringAiCars.forEach((ai, i) => {
    ai.active = i < nringAiCount;
    ai.root.visible = ai.active;
    if (!ai.active) return;
    const j = ((baseIdx + Math.round(offsetsM[i] / NRING_SPACING)) % N + N) % N;
    const nd = nringNodes[j];
    ai.idxFloat = j;
    ai.offset = (i % 2 === 0 ? -1.4 : 1.4);
    ai.avoidOffset = 0;
    ai.vLat = 0;
    ai.speed = Math.min(34, (nringAiMaxSpeed ? nringAiMaxSpeed[j] : 30) * 0.78);
    ai.yaw = Math.atan2(nd.tx, nd.tz);
    ai.pitch = 0;
    ai.roll = 0;
    ai.brakeOn = false;
    syncAiPhysFromCourse(ai);
  });
}

// Ghost Car (Time Attack Best Lap) & AI Pass-By Doppler Audio & Proximity Radar
let nringGhostMesh = null;
let currentLapGhostSamples = [];
