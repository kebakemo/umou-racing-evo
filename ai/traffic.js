'use strict';
function getSharedTrafficHeadlightAssets() {
  if (window.__sharedTrafficHlAssets) return window.__sharedTrafficHlAssets;
  const hlBeamCv = document.createElement('canvas'); hlBeamCv.width = 128; hlBeamCv.height = 256;
  const hbc = hlBeamCv.getContext('2d');
  hbc.clearRect(0, 0, 128, 256);
  [-1, 1].forEach((sd) => {
    const cx0 = 64 + sd * 20;
    const gr = hbc.createRadialGradient(cx0, 232, 3, cx0 + sd * 8, 90, 128);
    gr.addColorStop(0.0, 'rgba(255, 246, 224, 0.68)');
    gr.addColorStop(0.28, 'rgba(255, 242, 212, 0.34)');
    gr.addColorStop(0.65, 'rgba(235, 242, 255, 0.11)');
    gr.addColorStop(1.0, 'rgba(235, 242, 255, 0)');
    hbc.fillStyle = gr;
    hbc.beginPath();
    hbc.moveTo(cx0 - 9, 244);
    hbc.lineTo(cx0 + 9, 244);
    hbc.lineTo(cx0 + 46 + sd * 10, 10);
    hbc.lineTo(cx0 - 46 + sd * 10, 10);
    hbc.closePath();
    hbc.fill();
  });
  const hlBeamTex = new THREE.CanvasTexture(hlBeamCv);
  const hlBeamMat = new THREE.MeshBasicMaterial({ map: hlBeamTex, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const hlBeamGeo = new THREE.PlaneGeometry(5.8, 18.0);
  const hlGlowCv = document.createElement('canvas'); hlGlowCv.width = 64; hlGlowCv.height = 64;
  const hgc = hlGlowCv.getContext('2d');
  const hgg = hgc.createRadialGradient(32, 32, 2, 32, 32, 31);
  hgg.addColorStop(0, 'rgba(255, 252, 238, 0.98)');
  hgg.addColorStop(0.35, 'rgba(255, 240, 204, 0.48)');
  hgg.addColorStop(1, 'rgba(255, 240, 204, 0)');
  hgc.fillStyle = hgg; hgc.fillRect(0, 0, 64, 64);
  const hlGlowTex = new THREE.CanvasTexture(hlGlowCv);
  const hlGlowMat = new THREE.MeshBasicMaterial({ map: hlGlowTex, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const hlGlowGeo = new THREE.PlaneGeometry(0.76, 0.50);
  const hlGeo = new THREE.BoxGeometry(0.28, 0.13, 0.08);
  const hlMat = new THREE.MeshBasicMaterial({ color: 0xfff8e6 });
  const blinkerGeo = new THREE.BoxGeometry(0.18, 0.11, 0.16);
  const blinkerMatL = new THREE.MeshBasicMaterial({ color: 0xff9f1a });
  const blinkerMatR = new THREE.MeshBasicMaterial({ color: 0xff9f1a });
  window.__sharedTrafficHlAssets = { hlBeamMat, hlBeamGeo, hlGlowMat, hlGlowGeo, hlGeo, hlMat, blinkerGeo, blinkerMatL, blinkerMatR };
  return window.__sharedTrafficHlAssets;
}

function buildTrafficCarRig(tmpl, colorHex) {
  const assets = getSharedTrafficHeadlightAssets();
  const cl = tmpl.grp.clone();
  cl.visible = false;
  cl.rotation.order = 'YXZ';
  const wheels = ['FL', 'FR', 'RL', 'RR'].map((tag) => {
    const piv = cl.getObjectByName('aiWheel_' + tag);
    return piv ? { piv, spin: piv.getObjectByName('aiWheelSpin'), isFront: tag[0] === 'F' } : null;
  });
  const wheelSet = new Set(wheels.filter(Boolean).map(w => w.piv));
  const bodyGrp = new THREE.Group();
  bodyGrp.name = 'trafficBodySusp';
  const moveKids = [];
  for (let i = 0; i < cl.children.length; i++) {
    const ch = cl.children[i];
    if (!wheelSet.has(ch)) moveKids.push(ch);
  }
  for (let i = 0; i < moveKids.length; i++) bodyGrp.add(moveKids[i]);
  cl.add(bodyGrp);

  const hw = tmpl.hw * 0.86, hl = tmpl.hl * 0.95;
  const bFL = new THREE.Mesh(assets.blinkerGeo, assets.blinkerMatL); bFL.position.set( hw, 0.56,  hl); bFL.visible = false;
  const bRL = new THREE.Mesh(assets.blinkerGeo, assets.blinkerMatL); bRL.position.set( hw, 0.62, -hl); bRL.visible = false;
  const bFR = new THREE.Mesh(assets.blinkerGeo, assets.blinkerMatR); bFR.position.set(-hw, 0.56,  hl); bFR.visible = false;
  const bRR = new THREE.Mesh(assets.blinkerGeo, assets.blinkerMatR); bRR.position.set(-hw, 0.62, -hl); bRR.visible = false;

  let slotBrkMat = null;
  let slotPaintMat = null;
  const paintRefs = [
    typeof r33PaintMatRef !== 'undefined' ? r33PaintMatRef : null,
    typeof jdmPaintMatRef !== 'undefined' ? jdmPaintMatRef : null,
    typeof keiPaintMatRef !== 'undefined' ? keiPaintMatRef : null,
    (typeof hatchGroup !== 'undefined' && hatchGroup.userData) ? hatchGroup.userData.paintMat : null,
    (typeof coupeGroup !== 'undefined' && coupeGroup.userData) ? coupeGroup.userData.paintMat : null,
    (typeof crownGroup !== 'undefined' && crownGroup.userData) ? crownGroup.userData.paintMat : null,
    (typeof mitsuIGroup !== 'undefined' && mitsuIGroup.userData) ? mitsuIGroup.userData.paintMat : null,
    (typeof wagonrGroup !== 'undefined' && wagonrGroup.userData) ? wagonrGroup.userData.paintMat : null
  ].filter(Boolean);
  bodyGrp.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const m = obj.material;
    if (m === jdmBrakeMat || m === keiBrakeMat || m === r33BrakeMat || m === streetBrakeMat) {
      if (!slotBrkMat) { slotBrkMat = m.clone(); slotBrkMat.emissiveIntensity = 0.08; }
      obj.material = slotBrkMat;
    } else if (colorHex !== undefined && (paintRefs.includes(m) || (typeof streetPaintMats !== 'undefined' && streetPaintMats.includes(m)))) {
      if (!slotPaintMat) { slotPaintMat = m.clone(); slotPaintMat.color.setHex(colorHex); }
      obj.material = slotPaintMat;
    }
  });

  const hlZ = tmpl.hl - 0.03;
  const hlX = hw * 0.72;
  const hlY = 0.62;
  const hlL = new THREE.Mesh(assets.hlGeo, assets.hlMat); hlL.position.set( hlX, hlY, hlZ);
  const hlR = new THREE.Mesh(assets.hlGeo, assets.hlMat); hlR.position.set(-hlX, hlY, hlZ);
  const glL = new THREE.Mesh(assets.hlGlowGeo, assets.hlGlowMat); glL.position.set( hlX, hlY, hlZ + 0.05);
  const glR = new THREE.Mesh(assets.hlGlowGeo, assets.hlGlowMat); glR.position.set(-hlX, hlY, hlZ + 0.05);
  const beam = new THREE.Mesh(assets.hlBeamGeo, assets.hlBeamMat);
  beam.rotation.x = -Math.PI * 0.5;
  beam.position.set(0, 0.08, tmpl.hl + 7.4);
  const hlGrp = new THREE.Group();
  hlGrp.add(hlL, hlR, glL, glR, beam);
  hlGrp.visible = (timeOfDay === 'night');
  bodyGrp.add(bFL, bRL, bFR, bRR, hlGrp);

  return { mesh: cl, bodyGrp, wheels, bL: [bFL, bRL], bR: [bFR, bRR], brkMat: slotBrkMat, paintMat: slotPaintMat, _lastColor: -1, hlGrp, used: false };
}

function applyTrafficRigMotion(slot, vc, isNight, blinkOn) {
  slot.used = true;
  slot.mesh.visible = true;
  slot.mesh.position.set(vc.px, vc.py, vc.pz);
  slot.mesh.rotation.set(vc.roadPitch !== undefined ? vc.roadPitch : vc.pitch, vc.yaw, vc.roadRoll !== undefined ? vc.roadRoll : vc.roll);
  if (slot.bodyGrp) {
    slot.bodyGrp.position.y = vc.suspHeave || 0;
    slot.bodyGrp.rotation.set(vc.accelPitch || 0, 0, vc.dynRoll || 0);
  }
  if (slot.wheels) {
    const spin = vc.wheelSpin || 0;
    const steer = vc.steer || 0;
    for (let wi = 0; wi < slot.wheels.length; wi++) {
      const w = slot.wheels[wi];
      if (!w) continue;
      if (w.spin) w.spin.rotation.x = spin;
      if (w.isFront && w.piv) w.piv.rotation.y = steer;
    }
  }
  const bDir = vc.blinkerDir || 0;
  if (slot.bL) { slot.bL[0].visible = (bDir > 0 && blinkOn); slot.bL[1].visible = (bDir > 0 && blinkOn); }
  if (slot.bR) { slot.bR[0].visible = (bDir < 0 && blinkOn); slot.bR[1].visible = (bDir < 0 && blinkOn); }
  if (slot.brkMat) slot.brkMat.emissiveIntensity = vc.braking ? 2.6 : (isNight ? 0.85 : 0.08);
  if (slot.hlGrp) slot.hlGrp.visible = isNight;
}

function collectTrafficHazardsOnNodes(nodesArr, isClosed, maxSearchRadiusM) {
  const out = [];
  const len = nodesArr.length;
  if (len === 0) return out;
  const proj = (px, py, pz, vx, vz, yawRate, hintIdx) => {
    let bestI = -1, bestD2 = 1e9;
    if (typeof hintIdx === 'number' && hintIdx >= 0 && hintIdx < len) {
      const win = 32;
      for (let k = -win; k <= win; k++) {
        const ii = isClosed ? ((hintIdx + k + len) % len) : Math.max(0, Math.min(len - 1, hintIdx + k));
        const nd = nodesArr[ii];
        const d2 = (px - nd.x) * (px - nd.x) + (pz - nd.z) * (pz - nd.z);
        if (d2 < bestD2) { bestD2 = d2; bestI = ii; }
      }
    }
    if (bestI < 0 || bestD2 > 400) {
      const step = len > 400 ? 4 : 1;
      for (let ii = 0; ii < len; ii += step) {
        const nd = nodesArr[ii];
        const d2 = (px - nd.x) * (px - nd.x) + (pz - nd.z) * (pz - nd.z);
        if (d2 < bestD2) { bestD2 = d2; bestI = ii; }
      }
      if (step > 1 && bestI >= 0) {
        const base = bestI;
        for (let k = -step; k <= step; k++) {
          const ii = isClosed ? ((base + k + len) % len) : Math.max(0, Math.min(len - 1, base + k));
          const nd = nodesArr[ii];
          const d2 = (px - nd.x) * (px - nd.x) + (pz - nd.z) * (pz - nd.z);
          if (d2 < bestD2) { bestD2 = d2; bestI = ii; }
        }
      }
    }
    if (bestI < 0) return null;
    const nd = nodesArr[bestI];
    if (Math.abs(py - nd.y) > 3.8) return null;
    const lat = (px - nd.x) * nd.nx + (pz - nd.z) * nd.nz;
    if (Math.abs(lat) > (maxSearchRadiusM || 18.0)) return null;
    return {
      idx: bestI,
      lat,
      x: px, z: pz,
      spd: Math.hypot(vx || 0, vz || 0),
      spinning: Math.abs(yawRate || 0) > 0.65
    };
  };
  if (typeof mpState !== 'undefined' && mpState.active && mpState.remotes) {
    for (const [, rem] of mpState.remotes.entries()) {
      if (!rem || !rem.root || !rem.root.visible) continue;
      if (!Number.isFinite(rem.x) || !Number.isFinite(rem.z)) continue;
      const buf = rem.snapBuf;
      const last = (buf && buf.length > 0) ? buf[buf.length - 1] : null;
      const vx = last ? last.vx : 0, vz = last ? last.vz : 0;
      const h = proj(rem.x, rem.y || 0, rem.z, vx, vz, 0, rem._lastRoadIdx);
      if (h) { rem._lastRoadIdx = h.idx; out.push(h); }
    }
  }
  return out;
}

function repairTrafficArrayState(arr, maxNodes, isClosed) {
  if (!Array.isArray(arr)) return;
  for (let i = 0; i < arr.length; i++) {
    const c = arr[i];
    if (!c) continue;
    if (!Number.isFinite(c.nodeF) || c.nodeF < 0 || c.nodeF >= maxNodes) {
      c.nodeF = ((i * 19.7) % Math.max(1, maxNodes - 2));
      if (!isClosed && c.seg === 'wangan') { c.seg = 'main'; }
    }
    if (!Number.isFinite(c.speedMps) || c.speedMps < 0 || c.speedMps > 90) c.speedMps = c.baseSpeed || 28;
    if (!Number.isFinite(c.laneOff) || Math.abs(c.laneOff) > 12) c.laneOff = 0;
    if (!Number.isFinite(c.targetLaneOff) || Math.abs(c.targetLaneOff) > 12) c.targetLaneOff = c.laneOff;
    if (!Number.isFinite(c.smoothLaneYaw)) c.smoothLaneYaw = 0;
    if (!Number.isFinite(c.hitLat)) c.hitLat = 0;
    if (!Number.isFinite(c.hitLatVel)) c.hitLatVel = 0;
    if (!Number.isFinite(c.hitYaw)) c.hitYaw = 0;
    if (!Number.isFinite(c.wheelSpin)) c.wheelSpin = 0;
    if (c.lcActive && (!Number.isFinite(c.lcT) || !Number.isFinite(c.lcDur) || c.lcDur <= 0)) {
      c.lcActive = false; c.lcT = 0; c.blinkerDir = 0;
    }
  }
}

function resetTrafficVisualPools(worldGroup) {
  if (!worldGroup || !worldGroup.userData) return;
  const pool = worldGroup.userData.trafficPool;
  if (pool) {
    for (let ti = 0; ti < pool.length; ti++) {
      for (let ci = 0; ci < pool[ti].length; ci++) {
        pool[ti][ci].used = false;
        pool[ti][ci].mesh.visible = false;
      }
    }
  }
  const prx = worldGroup.userData.trafficProxyPool;
  if (prx) {
    for (let pi = 0; pi < prx.length; pi++) {
      prx[pi].used = false;
      prx[pi].mesh.visible = false;
    }
  }
}

function ensureTrafficProxyPool(parentGroup, count) {
  if (parentGroup.userData.trafficProxyPool) return parentGroup.userData.trafficProxyPool;
  const pg = new THREE.Group();
  parentGroup.add(pg);
  const assets = getSharedTrafficHeadlightAssets();
  const bodyGeo = new THREE.BoxGeometry(1.78, 0.72, 4.24);
  const cabinGeo = new THREE.BoxGeometry(1.48, 0.52, 2.15);
  const lightGeo = new THREE.BoxGeometry(0.36, 0.16, 0.10);
  const palette = [0xe2e8f0, 0x1d4ed8, 0xb91c1c, 0x1f2937, 0xd97706, 0x2d183d, 0x15803d, 0x64748b, 0xeab308, 0x0f766e, 0x991b1b, 0x94a3b8];
  const bodyMats = palette.map(c => new THREE.MeshLambertMaterial({ color: c }));
  const glassMat = new THREE.MeshLambertMaterial({ color: 0x171b22 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff8e2 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2b1f });
  const proxies = [];
  for (let i = 0; i < count; i++) {
    const g = new THREE.Group();
    g.visible = false;
    g.rotation.order = 'YXZ';
    const body = new THREE.Mesh(bodyGeo, bodyMats[0]);
    body.position.y = 0.58;
    const cabin = new THREE.Mesh(cabinGeo, glassMat);
    cabin.position.set(0, 1.12, -0.15);
    const hlL = new THREE.Mesh(lightGeo, headMat); hlL.position.set( 0.62, 0.58,  2.14);
    const hlR = new THREE.Mesh(lightGeo, headMat); hlR.position.set(-0.62, 0.58,  2.14);
    const tlL = new THREE.Mesh(lightGeo, tailMat); tlL.position.set( 0.62, 0.64, -2.14);
    const tlR = new THREE.Mesh(lightGeo, tailMat); tlR.position.set(-0.62, 0.64, -2.14);
    const beam = new THREE.Mesh(assets.hlBeamGeo, assets.hlBeamMat);
    beam.rotation.x = -Math.PI * 0.5;
    beam.position.set(0, 0.06, 10.6);
    beam.visible = (timeOfDay === 'night');
    g.add(body, cabin, hlL, hlR, tlL, tlR, beam);
    pg.add(g);
    proxies.push({ mesh: g, body, bodyMats, hlL, hlR, beam, used: false });
  }
  parentGroup.userData.trafficProxyPool = proxies;
  return proxies;
}

// Exact 2D OBB (Separating Axis Theorem) vs Player & Yielding Rigid-Body Impulse Response
function resolveTrafficObbCollision(carObj, px, py, pz, cTx, cTz, cNx, cNz, cVx, cVz) {
  if (Math.abs(state.y - py) > 2.2) return;
  const dx = state.x - px, dz = state.z - pz;
  if (dx * dx + dz * dz > 28.0) return;

  const pSin = Math.sin(state.yaw), pCos = Math.cos(state.yaw);
  const pFwdX = pSin, pFwdZ = pCos;
  const pRightX = pCos, pRightZ = -pSin;
  const pHw = 0.92, pHl = 2.24;
  const tHw = carObj.hw || 0.90, tHl = carObj.hl || 2.15;

  const axes = [
    [pRightX, pRightZ], [pFwdX, pFwdZ],
    [cNx, cNz], [cTx, cTz]
  ];
  let minOverlap = Infinity;
  let colNx = 0, colNz = 1;

  for (let a = 0; a < 4; a++) {
    const ax = axes[a][0], az = axes[a][1];
    const distProj = Math.abs(dx * ax + dz * az);
    const rA = pHw * Math.abs(pRightX * ax + pRightZ * az) + pHl * Math.abs(pFwdX * ax + pFwdZ * az);
    const rB = tHw * Math.abs(cNx * ax + cNz * az) + tHl * Math.abs(cTx * ax + cTz * az);
    const overlap = (rA + rB) - distProj;
    if (overlap <= 0) return;
    if (overlap < minOverlap) {
      minOverlap = overlap;
      const s = (dx * ax + dz * az) >= 0 ? 1 : -1;
      colNx = ax * s; colNz = az * s;
    }
  }

  // Softer positional separation: traffic car yields more (player 36%, traffic 64%)
  state.x += colNx * minOverlap * 0.36;
  state.z += colNz * minOverlap * 0.36;
  carObj.hitLat = THREE.MathUtils.clamp(carObj.hitLat + (-colNx * cNx - colNz * cNz) * minOverlap * 0.64, -4.8, 4.8);

  const rVx = state.vx - cVx, rVz = state.vz - cVz;
  const vRelN = rVx * colNx + rVz * colNz;
  if (vRelN >= 0) return;

  // Softer yielding inelastic impulse (traffic absorbs/deflects rather than acting like a concrete block)
  const e = 0.20;
  const mRatio = 0.34;
  const jN = -(1 + e) * vRelN * mRatio;

  state.vx += colNx * jN;
  state.vz += colNz * jN;

  const colTx = -colNz, colTz = colNx;
  const vRelT = rVx * colTx + rVz * colTz;
  const jT = THREE.MathUtils.clamp(-vRelT * 0.16, -Math.abs(jN) * 0.22, Math.abs(jN) * 0.22);
  state.vx += colTx * jT;
  state.vz += colTz * jT;

  const cOffX = -colNx * pHw, cOffZ = -colNz * pHl;
  const torqueY = (cOffX * (colNz * jN + colTz * jT) - cOffZ * (colNx * jN + colTx * jT));
  state.yawRate += THREE.MathUtils.clamp(torqueY * 0.10, -2.0, 2.0);

  // Traffic car yields strongly laterally & spins slightly with slower recovery
  const latImp = (-colNx * cNx - colNz * cNz) * jN;
  carObj.hitLatVel = THREE.MathUtils.clamp((carObj.hitLatVel || 0) + latImp * 1.05, -8.5, 8.5);
  carObj.hitYaw = THREE.MathUtils.clamp((carObj.hitYaw || 0) + latImp * 0.068, -0.48, 0.48);
  const fwdImp = (-colNx * cTx - colNz * cTz) * jN;
  carObj.speedMps = Math.max(3.5, carObj.speedMps + fwdImp * 0.65);
  carObj.hitTimer = 3.8;

  if (-vRelN > 3.2 && typeof emitSparks === 'function') {
    const sx = (state.x + px) * 0.5, sz = (state.z + pz) * 0.5;
    emitSparks(sx, state.y + 0.35, sz, Math.min(14, Math.floor(-vRelN * 1.2)), state.vx, state.vz);
  }
}

function stepBaylineTraffic(dt) {
  if (!baylineBuilt || baylineNodes.length === 0) return;
  const pool = baylineWorldGroup.userData.trafficPool;
  if (!pool) return;
  if (typeof activeGameMode !== 'undefined' && activeGameMode === 'timeattack') {
    resetTrafficVisualPools(baylineWorldGroup);
    return;
  }
  const proxies = ensureTrafficProxyPool(baylineWorldGroup, 40);
  const N = baylineNodes.length;
  const OPP_OFF = -15.0;
  const stepPerM = N / 14870;
  const mPerNode = 14870 / N;
  const isNight = (timeOfDay === 'night');
  repairTrafficArrayState(baylineTrafficCars, N, true);
  repairTrafficArrayState(baylineSameTrafficCars, N, true);

  for (let ti = 0; ti < pool.length; ti++) {
    for (let ci = 0; ci < pool[ti].length; ci++) pool[ti][ci].used = false;
  }
  for (let pi = 0; pi < proxies.length; pi++) proxies[pi].used = false;

  const visCandidates = window.__bayVisCand || (window.__bayVisCand = []);
  let visCnt = 0;
  const _bNode = window.__baySNode || (window.__baySNode = {});

  const sampleSmoothNode = (nodeF) => {
    const safeF = Number.isFinite(nodeF) ? nodeF : 0;
    const i1 = ((Math.floor(safeF) % N) + N) % N;
    const i0 = (i1 - 1 + N) % N, i2 = (i1 + 1) % N, i3 = (i1 + 2) % N;
    const t = safeF - Math.floor(safeF);
    const t2 = t * t, t3 = t2 * t;
    const p0 = baylineNodes[i0], p1 = baylineNodes[i1], p2 = baylineNodes[i2], p3 = baylineNodes[i3];
    const cx = p1.x + (p2.x - p1.x) * t;
    const cz = p1.z + (p2.z - p1.z) * t;
    const cy = 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
    const nx = p1.nx + (p2.nx - p1.nx) * t, nz = p1.nz + (p2.nz - p1.nz) * t;
    const tx = p1.tx + (p2.tx - p1.tx) * t, tz = p1.tz + (p2.tz - p1.tz) * t;
    const tLen = Math.hypot(tx, tz) || 1;
    const nLen = Math.hypot(nx, nz) || 1;
    const segLen = Math.max(0.5, Math.hypot(p2.x - p1.x, p2.z - p1.z));
    const slope = (p2.y - p1.y) / segLen;
    const bank = p1.bank + (p2.bank - p1.bank) * t;
    _bNode.cx=cx; _bNode.cy=cy; _bNode.cz=cz; _bNode.tx=tx/tLen; _bNode.tz=tz/tLen; _bNode.nx=nx/nLen; _bNode.nz=nz/nLen; _bNode.slope=slope; _bNode.bank=bank;
    return _bNode;
  };

  const laneIdxOf = (lat) => lat < -1.75 ? 0 : (lat > 1.75 ? 2 : 1);
  const oppBuckets = [[], [], []];
  for (let i = 0; i < baylineTrafficCars.length; i++) oppBuckets[laneIdxOf(baylineTrafficCars[i].laneOff)].push(baylineTrafficCars[i]);
  for (let b = 0; b < 3; b++) oppBuckets[b].sort((a, c) => a.nodeF - c.nodeF);

  const sameBuckets = [[], [], []];
  for (let i = 0; i < baylineSameTrafficCars.length; i++) sameBuckets[laneIdxOf(baylineSameTrafficCars[i].targetLaneOff)].push(baylineSameTrafficCars[i]);
  for (let b = 0; b < 3; b++) sameBuckets[b].sort((a, c) => a.nodeF - c.nodeF);

  const pOnMain = (typeof baylineActiveRamp === 'undefined' || baylineActiveRamp < 0);
  const pIdx = baylineClosestIdx || 0;
  const ndP = baylineNodes[pIdx];
  const pLat = pOnMain ? ((state.x - ndP.x) * ndP.nx + (state.z - ndP.z) * ndP.nz) : 999;
  const pSpd = Math.hypot(state.vx, state.vz);
  const pSpinning = Math.abs(state.yawRate) > 0.65;
  const pHeightOk = Math.abs(state.y - ndP.y) < 3.8;

  const bayHazards = [];
  if (pOnMain && pHeightOk) {
    bayHazards.push({ idx: pIdx, lat: pLat, x: state.x, z: state.z, spd: pSpd, spinning: pSpinning });
  }
  if (typeof mpState !== 'undefined' && mpState.active && mpState.remotes) {
    const remBay = collectTrafficHazardsOnNodes(baylineNodes, true, 22.0);
    for (let ri = 0; ri < remBay.length; ri++) bayHazards.push(remBay[ri]);
  }

  const hasBayLOS = (scX, scZ, nNow, iNow, hIdx, dAhead, ownAheadGap) => {
    const maxSight = isNight ? 80.0 : 95.0;
    if (dAhead <= 3.0 || dAhead > maxSight) return false;
    if (ownAheadGap > 2.0 && ownAheadGap < dAhead - 2.8) return false;
    const ndH = baylineNodes[hIdx];
    if (!ndH) return false;
    const dx = ndH.x - scX, dz = ndH.z - scZ;
    const dist = Math.hypot(dx, dz) || 1;
    if ((dx * nNow.tx + dz * nNow.tz) / dist < 0.80) return false;
    const iMid = (iNow + Math.round(dAhead * 0.5 * stepPerM)) % N;
    const ndM = baylineNodes[iMid];
    if (ndM && (ndM.tx * nNow.tx + ndM.tz * nNow.tz) < 0.72) return false;
    return true;
  };

  const isMpGuest = (typeof mpState !== 'undefined' && mpState.active && mpState.role === 'guest');
  const mpSnap = (isMpGuest && mpState.trafficSnap && mpState.trafficSnap.c === 'bayline') ? mpState.trafficSnap : null;
  if (isMpGuest) {
    const dOpp = mpSnap ? mpSnap.dOpp : null;
    for (let i = 0; i < baylineTrafficCars.length; i++) {
      const tc = baylineTrafficCars[i];
      if (dOpp && i * 2 + 1 < dOpp.length) {
        const tgtNodeF = dOpp[i * 2] * 0.01;
        const rawSpd = dOpp[i * 2 + 1] * 0.1;
        if (Number.isFinite(tgtNodeF) && Number.isFinite(rawSpd)) {
          tc.speedMps = THREE.MathUtils.clamp(rawSpd, 0, 80);
          let diff = tgtNodeF - tc.nodeF;
          if (diff > N * 0.5) diff -= N; else if (diff < -N * 0.5) diff += N;
          tc.nodeF = (Math.abs(diff) > 25) ? tgtNodeF : (((tc.nodeF - tc.speedMps * dt * stepPerM + diff * Math.min(1, 10 * dt)) % N + N) % N);
        }
      } else {
        tc.nodeF = ((tc.nodeF - tc.speedMps * dt * stepPerM) % N + N) % N;
      }
      const s = sampleSmoothNode(tc.nodeF);
      const lat = OPP_OFF + tc.laneOff;
      const px = s.cx + s.nx * lat, pz = s.cz + s.nz * lat;
      const py = s.cy + Math.sin(s.bank) * lat;
      tc.wheelSpin = ((tc.wheelSpin || 0) + tc.speedMps * dt / 0.33) % (Math.PI * 2);
      tc.smoothPitch = (tc.smoothPitch !== undefined) ? (tc.smoothPitch + (Math.atan(s.slope) - tc.smoothPitch) * Math.min(1, 6.0 * dt)) : Math.atan(s.slope);
      tc.smoothRoll = (tc.smoothRoll !== undefined) ? (tc.smoothRoll + (-s.bank - tc.smoothRoll) * Math.min(1, 6.0 * dt)) : -s.bank;
      const d2 = (px - state.x) * (px - state.x) + (pz - state.z) * (pz - state.z);
      if (d2 < 67600) {
        let vc = visCandidates[visCnt]; if (!vc) { vc = {}; visCandidates[visCnt] = vc; }
        vc.d2 = d2; vc.tmplIdx = tc.tmplIdx; vc.px = px; vc.py = py; vc.pz = pz;
        vc.yaw = Math.atan2(-s.tx, -s.tz);
        vc.pitch = tc.smoothPitch; vc.roll = tc.smoothRoll;
        vc.roadPitch = tc.smoothPitch; vc.roadRoll = tc.smoothRoll;
        vc.accelPitch = 0; vc.dynRoll = 0; vc.suspHeave = Math.sin(tc.nodeF * 0.9) * 0.012;
        vc.wheelSpin = tc.wheelSpin; vc.steer = 0;
        vc.blinkerDir = 0; vc.braking = false;
        visCnt++;
      }
      if (d2 < 36.0) resolveTrafficObbCollision(tc, px, py, pz, -s.tx, -s.tz, -s.nx, -s.nz, -s.tx * tc.speedMps, -s.tz * tc.speedMps);
    }
    const dSame = mpSnap ? mpSnap.d : null;
    for (let i = 0; i < baylineSameTrafficCars.length; i++) {
      const sc = baylineSameTrafficCars[i];
      if (dSame && i * 5 + 4 < dSame.length) {
        const b = i * 5;
        const tgtNodeF = dSame[b] * 0.01, tgtLane = dSame[b + 1] * 0.01, rawSpd = dSame[b + 2] * 0.1, tgtYaw = dSame[b + 3] * 0.001;
        if (Number.isFinite(tgtNodeF) && Number.isFinite(tgtLane) && Number.isFinite(rawSpd) && Number.isFinite(tgtYaw)) {
          const flags = dSame[b + 4];
          sc.speedMps = THREE.MathUtils.clamp(rawSpd, 0, 80);
          sc.blinkerDir = (flags & 3) === 1 ? 1 : ((flags & 3) === 2 ? -1 : 0);
          sc.brkLightTimer = (flags & 4) ? 0.2 : 0;
          let diff = tgtNodeF - sc.nodeF;
          if (diff > N * 0.5) diff -= N; else if (diff < -N * 0.5) diff += N;
          sc.nodeF = (Math.abs(diff) > 25) ? tgtNodeF : (((sc.nodeF + sc.speedMps * dt * stepPerM + diff * Math.min(1, 10 * dt)) % N + N) % N);
          sc.laneOff += (tgtLane - sc.laneOff) * Math.min(1, 10 * dt);
          sc.smoothLaneYaw = (sc.smoothLaneYaw || 0) + (tgtYaw - (sc.smoothLaneYaw || 0)) * Math.min(1, 10 * dt);
        }
      } else {
        sc.nodeF = ((sc.nodeF + sc.speedMps * dt * stepPerM) % N + N) % N;
      }
      const s = sampleSmoothNode(sc.nodeF);
      const lat = sc.laneOff;
      const px = s.cx + s.nx * lat, pz = s.cz + s.nz * lat;
      const py = s.cy + Math.sin(s.bank) * lat;
      sc.wheelSpin = ((sc.wheelSpin || 0) + sc.speedMps * dt / 0.33) % (Math.PI * 2);
      const rPitch = -Math.atan(s.slope);
      sc.smoothPitch = (sc.smoothPitch !== undefined) ? (sc.smoothPitch + (rPitch - sc.smoothPitch) * Math.min(1, 6.0 * dt)) : rPitch;
      sc.smoothRoll = (sc.smoothRoll !== undefined) ? (sc.smoothRoll + (s.bank - sc.smoothRoll) * Math.min(1, 6.0 * dt)) : s.bank;
      const d2 = (px - state.x) * (px - state.x) + (pz - state.z) * (pz - state.z);
      if (d2 < 102400) {
        let vc = visCandidates[visCnt]; if (!vc) { vc = {}; visCandidates[visCnt] = vc; }
        vc.d2 = d2; vc.tmplIdx = sc.tmplIdx; vc.cIdx = (sc._cIdx !== undefined ? sc._cIdx : (i % 12)); vc.px = px; vc.py = py; vc.pz = pz;
        vc.yaw = Math.atan2(s.tx, s.tz) + (sc.smoothLaneYaw || 0);
        vc.pitch = sc.smoothPitch; vc.roll = sc.smoothRoll;
        vc.roadPitch = sc.smoothPitch; vc.roadRoll = sc.smoothRoll;
        vc.accelPitch = sc.brkLightTimer > 0 ? 0.018 : 0; vc.dynRoll = -(sc.smoothLaneYaw || 0) * 0.16;
        vc.suspHeave = Math.sin(sc.nodeF * 0.9) * 0.012;
        vc.wheelSpin = sc.wheelSpin; vc.steer = THREE.MathUtils.clamp(-(sc.smoothLaneYaw || 0) * 1.4, -0.42, 0.42);
        vc.blinkerDir = sc.blinkerDir || 0; vc.braking = (sc.brkLightTimer > 0); vc.inTunnel = !!(s.tun || (nNow && nNow.tun));
        visCnt++;
      }
      if (d2 < 36.0) resolveTrafficObbCollision(sc, px, py, pz, s.tx, s.tz, s.nx, s.nz, s.tx * sc.speedMps, s.tz * sc.speedMps);
    }
  } else {
  for (let b = 0; b < 3; b++) {
    const arr = oppBuckets[b];
    const M = arr.length;
    for (let i = 0; i < M; i++) {
      const tc = arr[i];
      if (tc.hitTimer > 0) {
        tc.hitTimer = Math.max(0, tc.hitTimer - dt);
        tc.hitLatVel = (tc.hitLatVel || 0) * Math.exp(-2.8 * dt);
        tc.hitLat = (tc.hitLat + tc.hitLatVel * dt) * Math.exp(-0.85 * dt);
        tc.hitYaw *= Math.exp(-1.5 * dt);
      }
      let tgtSpd = tc.hitTimer > 0 ? tc.baseSpeed * 0.45 : tc.baseSpeed;
      if (M > 1) {
        const other = arr[(i - 1 + M) % M];
        const gapM = ((tc.nodeF - other.nodeF + N) % N) * mPerNode - 4.8;
        if (gapM > 0 && gapM < 50) {
          const sStar = 10.0 + tc.speedMps * 1.1;
          if (gapM < sStar) tgtSpd = Math.min(tgtSpd, other.speedMps * Math.max(0.25, gapM / sStar));
        }
      }
      for (let hi = 0; hi < bayHazards.length; hi++) {
        const hz = bayHazards[hi];
        if (Math.abs(hz.lat - (OPP_OFF + tc.laneOff)) < 3.0) {
          const dOpp = ((tc.nodeF - hz.idx + N) % N) * mPerNode;
          if (dOpp > 4 && dOpp < 65) tgtSpd = Math.min(tgtSpd, dOpp < 25 ? 0 : tc.baseSpeed * 0.45);
        }
      }
      const prevSpd = tc.speedMps;
      tc.speedMps += (tgtSpd - tc.speedMps) * Math.min(1, 2.2 * dt);
      const oppAccel = (tc.speedMps - prevSpd) / Math.max(1e-4, dt);
      tc.wheelSpin = ((tc.wheelSpin || 0) + tc.speedMps * dt / 0.33) % (Math.PI * 2);
      tc.nodeF = ((tc.nodeF - tc.speedMps * dt * stepPerM) % N + N) % N;

      const s = sampleSmoothNode(tc.nodeF);
      const lat = OPP_OFF + tc.laneOff + tc.hitLat;
      const px = s.cx + s.nx * lat, pz = s.cz + s.nz * lat;
      const py = s.cy + Math.sin(s.bank) * lat;
      const rPitch = Math.atan(s.slope), rRoll = -s.bank;
      const accelPitch = THREE.MathUtils.clamp(-oppAccel * 0.008, -0.04, 0.035);
      tc.smoothPitch = (tc.smoothPitch !== undefined) ? (tc.smoothPitch + (rPitch - tc.smoothPitch) * Math.min(1, 6.0 * dt)) : rPitch;
      tc.smoothRoll = (tc.smoothRoll !== undefined) ? (tc.smoothRoll + (rRoll - tc.smoothRoll) * Math.min(1, 6.0 * dt)) : rRoll;

      const d2 = (px - state.x) * (px - state.x) + (pz - state.z) * (pz - state.z);
      if (d2 < 67600) {
        let vc = visCandidates[visCnt]; if (!vc) { vc = {}; visCandidates[visCnt] = vc; }
        vc.d2 = d2; vc.tmplIdx = tc.tmplIdx; vc.px = px; vc.py = py; vc.pz = pz;
        vc.yaw = Math.atan2(-s.tx, -s.tz) + tc.hitYaw;
        vc.roadPitch = tc.smoothPitch; vc.roadRoll = tc.smoothRoll;
        vc.accelPitch = accelPitch; vc.dynRoll = 0; vc.suspHeave = Math.sin(tc.nodeF * 0.9) * 0.012;
        vc.wheelSpin = tc.wheelSpin; vc.steer = 0;
        vc.pitch = tc.smoothPitch + accelPitch; vc.roll = tc.smoothRoll;
        vc.blinkerDir = 0; vc.braking = oppAccel < -2.0;
        visCnt++;
      }
      if (d2 < 36.0) resolveTrafficObbCollision(tc, px, py, pz, -s.tx, -s.tz, -s.nx, -s.nz, -s.tx * tc.speedMps, -s.tz * tc.speedMps);
    }
  }

  const findLaneNeighbors = (arr, nodeF) => {
    const M = arr.length;
    if (M === 0) return { dF: 999, dB: 999, aheadSpd: 99, behindSpd: 0 };
    let lo = 0, hi = M;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (arr[mid].nodeF < nodeF) lo = mid + 1; else hi = mid;
    }
    const nextCar = arr[lo % M];
    const prevCar = arr[(lo - 1 + M) % M];
    const dF = ((nextCar.nodeF - nodeF + N) % N) * mPerNode;
    const dB = ((nodeF - prevCar.nodeF + N) % N) * mPerNode;
    return { dF, dB, aheadSpd: nextCar.speedMps, behindSpd: prevCar.speedMps };
  };

  const computeIdmAccel = (v, v0, gap, dv, T, aMax, bComf) => {
    const vDes = Math.max(2.0, v0);
    const s0 = 3.2;
    const sStar = s0 + Math.max(0, v * T + (v * dv) / (2.0 * Math.sqrt(aMax * bComf)));
    const ratio = v / vDes;
    const aFree = aMax * (1.0 - ratio * ratio * ratio * ratio);
    const aInt = -aMax * (sStar / Math.max(0.5, gap)) * (sStar / Math.max(0.5, gap));
    return THREE.MathUtils.clamp(aFree + aInt, -8.5, aMax);
  };

  for (let i = 0; i < baylineSameTrafficCars.length; i++) {
    const sc = baylineSameTrafficCars[i];
    if (sc.laneCooldown > 0) sc.laneCooldown -= dt;
    if (sc.hitTimer > 0) {
      sc.hitTimer = Math.max(0, sc.hitTimer - dt);
      sc.hitLatVel = (sc.hitLatVel || 0) * Math.exp(-2.8 * dt);
      sc.hitLat = (sc.hitLat + sc.hitLatVel * dt) * Math.exp(-0.85 * dt);
      sc.hitYaw *= Math.exp(-1.5 * dt);
    }

    const pSeed = (i * 37 + sc.tmplIdx * 13) % 12;
    const nowT = performance.now() * 0.001;
    const isSporty = (pSeed % 4 === 0);
    const isCautious = (pSeed % 5 === 1);
    const idmT = isSporty ? 0.85 : (isCautious ? 1.55 : 1.18 + (pSeed % 3) * 0.08);
    const idmA = isSporty ? 3.1 : (isCautious ? 1.9 : 2.5);
    const idmB = isSporty ? 3.4 : (isCautious ? 2.5 : 2.9);
    const mobPolite = isSporty ? 0.16 : (isCautious ? 0.68 : 0.38);
    const curveLatGMax = isSporty ? 0.90 : (isCautious ? 0.72 : 0.82);
    const humanSpeedDrift = Math.sin(nowT * (0.14 + (pSeed % 5) * 0.03) + i * 1.7) * 1.8 + (isSporty ? 3.2 : (isCautious ? -2.6 : 0));
    const laneWander = (pSeed - 5.5) * 0.015;

    const iNow = ((Math.floor(sc.nodeF) % N) + N) % N;
    const iLook = (iNow + Math.round(48 * stepPerM)) % N;
    const nNow = baylineNodes[iNow], nLook = baylineNodes[iLook];
    const dotC = THREE.MathUtils.clamp(nNow.tx * nLook.tx + nNow.tz * nLook.tz, -1, 1);
    const curveAng = Math.acos(dotC);
    const curveKap = curveAng / 48.0;
    const vCurveCap = curveKap > 0.0024 ? Math.sqrt((curveLatGMax * 9.81) / curveKap) : 99.0;
    const laneTargetBase = is2LaneSeg
      ? (sc.targetLaneOff > 0 ? 122 / 3.6 : 82 / 3.6)
      : (sc.targetLaneOff > 1.75 ? 148 / 3.6 : (sc.targetLaneOff < -1.75 ? 85 / 3.6 : 112 / 3.6));
    const effBase = laneTargetBase + (pSeed - 5.5) * 0.42;
    sc.baseSpeed = laneTargetBase;
    const v0 = Math.max(12.0, Math.min(sc.hitTimer > 0 ? effBase * 0.45 : (effBase + humanSpeedDrift), vCurveCap));

    const ownArr = sameBuckets[laneIdxOf(sc.targetLaneOff)];
    const ownNb = findLaneNeighbors(ownArr, sc.nodeF + 0.0001);
    let minGapM = Math.max(0.5, ownNb.dF - 4.8);
    let aheadSpd = ownNb.aheadSpd;

    let hazardAhead = false;
    let emergencyAvoid = false;
    let hazardLat = 0;
    let hazardAvoidDir = 0;
    let emergencyBrake = false;
    let closestHazD = 999;
    const scPosX = nNow.x + nNow.nx * sc.laneOff;
    const scPosZ = nNow.z + nNow.nz * sc.laneOff;

    for (let hi = 0; hi < bayHazards.length; hi++) {
      const hz = bayHazards[hi];
      const dAhead = ((hz.idx - sc.nodeF + N) % N) * mPerNode;
      const isHaz = (hz.spd < 20.0 || hz.spinning || hz.spd < sc.speedMps * 0.72);
      if (!isHaz || dAhead <= 3.2 || dAhead >= 96.0) continue;
      if (Math.abs(hz.lat - sc.targetLaneOff) >= 3.1) continue;
      if (!hasBayLOS(scPosX, scPosZ, nNow, iNow, hz.idx, dAhead, ownNb.dF)) continue;
      if (dAhead < closestHazD) {
        closestHazD = dAhead;
        hazardAhead = true;
        hazardLat = hz.lat;
        hazardAvoidDir = (hz.lat >= sc.targetLaneOff) ? -1 : 1;
        if (dAhead < 52.0) emergencyAvoid = true;
      }
      if (dAhead - 5.0 < minGapM) {
        minGapM = Math.max(0.5, dAhead - 5.0);
        aheadSpd = Math.max(0, hz.spd * 0.85);
      }
      if (dAhead < 24.0) emergencyBrake = true;
    }

    let idmAccel = computeIdmAccel(sc.speedMps, v0, minGapM, sc.speedMps - aheadSpd, idmT, idmA, idmB);
    if (emergencyBrake) idmAccel = Math.min(idmAccel, -7.2);

    const wantOvertake = (minGapM < 50 && idmAccel < idmA * 0.55 && sc.speedMps > aheadSpd + 1.4 && sc.laneCooldown <= 0);
    const wantReturnCruise = (!isSporty && sc.laneOff < -1.5 && minGapM > 65 && sc.laneCooldown <= 0 && (pSeed % 3 === 0));
    if (!sc.lcActive && (hazardAhead || wantOvertake || wantReturnCruise) && sc.hitTimer <= 0) {
      let candLanes = sc.laneOff > 1.0 ? [0.0] : (Math.abs(sc.laneOff) < 1.0 ? [-3.5, 3.5] : [0.0]);
      if (hazardAhead && hazardAvoidDir !== 0) {
        candLanes = candLanes.sort((la, lb) => Math.abs((la - sc.laneOff) - hazardAvoidDir * 3.5) - Math.abs((lb - sc.laneOff) - hazardAvoidDir * 3.5));
      }
      for (const candLane of candLanes) {
        if (hazardAhead && Math.abs(hazardLat - candLane) < 2.6) continue;
        const candNb = findLaneNeighbors(sameBuckets[laneIdxOf(candLane)], sc.nodeF);
        const gapF = Math.max(0.5, candNb.dF - 4.8);
        const gapB = Math.max(0.5, candNb.dB - 4.8);
        const aNewFol = computeIdmAccel(candNb.behindSpd, candNb.behindSpd + 2.0, gapB, candNb.behindSpd - sc.speedMps, 1.2, 2.5, 3.0);
        const safeFol = emergencyAvoid ? (aNewFol >= -5.2 && gapB >= 6.0) : (aNewFol >= -3.2 && gapB >= 16.0);
        const safeFront = emergencyAvoid ? (gapF >= 9.0) : (gapF >= 22.0);
        if (!safeFol || !safeFront) continue;
        const aNewSelf = computeIdmAccel(sc.speedMps, v0, gapF, sc.speedMps - candNb.aheadSpd, idmT, idmA, idmB);
        const incentive = (aNewSelf - idmAccel) - mobPolite * Math.max(0, -aNewFol);
        if (hazardAhead || incentive > 0.20 || (wantReturnCruise && gapF > 55 && gapB > 28)) {
          sc.lcActive = true;
          sc.lcEmergency = emergencyAvoid;
          sc.lcStartLane = sc.laneOff;
          sc.targetLaneOff = candLane;
          sc.lcPreDelay = emergencyAvoid ? 0.06 : (isSporty ? 1.15 : 1.55);
          sc.lcT = 0;
          sc.lcDur = emergencyAvoid ? 1.15 : (isSporty ? 2.65 : (isCautious ? 3.85 : 3.25));
          sc.laneCooldown = emergencyAvoid ? 3.5 : (isSporty ? 8.5 : 14.0);
          sc.blinkerDir = (candLane - sc.lcStartLane) > 0 ? 1 : -1;
          break;
        }
      }
    }

    let laneYawOff = 0;
    let latAccelEst = 0;
    if (sc.lcActive) {
      if (sc.lcPreDelay > 0) {
        sc.lcPreDelay -= dt;
      } else {
        const dur = sc.lcDur || 3.2;
        sc.lcT += dt / dur;
        if (sc.lcT >= 1.0) {
          sc.lcActive = false;
          sc.lcEmergency = false;
          sc.laneOff = sc.targetLaneOff;
          sc.blinkerDir = 0;
        } else {
          const u = sc.lcT;
          const u2 = u * u, u3 = u2 * u;
          const qCurve = u3 * (10.0 - 15.0 * u + 6.0 * u2);
          const dqDu = 30.0 * u2 * (1.0 - 2.0 * u + u2);
          const dLatDt = (sc.targetLaneOff - sc.lcStartLane) * dqDu / dur;
          sc.laneOff = sc.lcStartLane + (sc.targetLaneOff - sc.lcStartLane) * qCurve;
          const ld = THREE.MathUtils.clamp(sc.speedMps * 0.60, 12.0, 26.0);
          const uLook = Math.min(1.0, u + (ld / Math.max(8.0, sc.speedMps * dur)));
          const ul2 = uLook * uLook, ul3 = ul2 * uLook;
          const latLook = sc.lcStartLane + (sc.targetLaneOff - sc.lcStartLane) * (ul3 * (10.0 - 15.0 * uLook + 6.0 * ul2));
          const eLat = latLook - sc.laneOff;
          const ppYaw = -Math.atan2(2.0 * eLat, ld);
          const kinYaw = -Math.atan2(dLatDt, Math.max(8.0, sc.speedMps));
          const maxYaw = sc.lcEmergency ? 0.34 : 0.14;
          laneYawOff = THREE.MathUtils.clamp(kinYaw * 0.65 + ppYaw * 0.35, -maxYaw, maxYaw);
          latAccelEst = (dLatDt - (sc.prevDLatDt || 0)) / Math.max(1e-4, dt);
          sc.prevDLatDt = dLatDt;
        }
      }
    } else {
      sc.blinkerDir = 0;
      sc.prevDLatDt = 0;
    }
    const yawSmoothRate = (sc.lcActive && sc.lcEmergency) ? 10.5 : 4.2;
    sc.smoothLaneYaw = (sc.smoothLaneYaw || 0) + (laneYawOff - (sc.smoothLaneYaw || 0)) * Math.min(1, yawSmoothRate * dt);

    sc.speedMps = Math.max(0, sc.speedMps + idmAccel * dt);
    sc.wheelSpin = ((sc.wheelSpin || 0) + sc.speedMps * dt / 0.33) % (Math.PI * 2);
    sc.nodeF = ((sc.nodeF + sc.speedMps * dt * stepPerM) % N + N) % N;

    const s = sampleSmoothNode(sc.nodeF);
    const lat = sc.laneOff + (sc.lcActive ? 0 : laneWander) + sc.hitLat;
    const px = s.cx + s.nx * lat, pz = s.cz + s.nz * lat;
    const py = s.cy + Math.sin(s.bank) * lat;
    const roadPitch = -Math.atan(s.slope);
    const roadRoll = s.bank;
    const accelPitch = THREE.MathUtils.clamp(-idmAccel * 0.0085, -0.042, 0.036);
    const curveSign = (nNow.tx * nLook.nz - nNow.tz * nLook.nx) >= 0 ? 1 : -1;
    const curveLatG = sc.speedMps * sc.speedMps * curveKap * curveSign;
    const dynRoll = THREE.MathUtils.clamp((curveLatG + latAccelEst) * 0.0082, -0.065, 0.065);
    sc.smoothRoadPitch = (sc.smoothRoadPitch !== undefined) ? (sc.smoothRoadPitch + (roadPitch - sc.smoothRoadPitch) * Math.min(1, 7.0 * dt)) : roadPitch;
    sc.smoothRoadRoll = (sc.smoothRoadRoll !== undefined) ? (sc.smoothRoadRoll + (roadRoll - sc.smoothRoadRoll) * Math.min(1, 7.0 * dt)) : roadRoll;
    sc.smoothAccelPitch = (sc.smoothAccelPitch !== undefined) ? (sc.smoothAccelPitch + (accelPitch - sc.smoothAccelPitch) * Math.min(1, 7.5 * dt)) : accelPitch;
    sc.smoothDynRoll = (sc.smoothDynRoll !== undefined) ? (sc.smoothDynRoll + (dynRoll - sc.smoothDynRoll) * Math.min(1, 7.5 * dt)) : dynRoll;
    const suspHeave = Math.sin(sc.nodeF * 0.9 + i) * 0.014 - Math.abs(sc.smoothAccelPitch) * 0.15;
    const curveSteer = THREE.MathUtils.clamp(-curveKap * curveSign * 2.6, -0.25, 0.25);
    const steer = THREE.MathUtils.clamp(-(sc.smoothLaneYaw || 0) * 1.45 + curveSteer, -0.45, 0.45);
    if (idmAccel < -2.2 || emergencyBrake || sc.speedMps < 1.0) sc.brkLightTimer = 0.25;
    else if (sc.brkLightTimer > 0) sc.brkLightTimer = Math.max(0, sc.brkLightTimer - dt);

    const d2 = (px - state.x) * (px - state.x) + (pz - state.z) * (pz - state.z);
    if (d2 < 67600) {
      let vc = visCandidates[visCnt]; if (!vc) { vc = {}; visCandidates[visCnt] = vc; }
      vc.d2 = d2; vc.tmplIdx = sc.tmplIdx; vc.px = px; vc.py = py; vc.pz = pz;
      vc.yaw = Math.atan2(s.tx, s.tz) + sc.smoothLaneYaw + sc.hitYaw;
      vc.roadPitch = sc.smoothRoadPitch; vc.roadRoll = sc.smoothRoadRoll;
      vc.accelPitch = sc.smoothAccelPitch; vc.dynRoll = sc.smoothDynRoll;
      vc.suspHeave = suspHeave; vc.wheelSpin = sc.wheelSpin; vc.steer = steer;
      vc.pitch = sc.smoothRoadPitch + sc.smoothAccelPitch; vc.roll = sc.smoothRoadRoll + sc.smoothDynRoll;
      vc.blinkerDir = sc.blinkerDir || 0;
      vc.braking = (sc.brkLightTimer > 0);
      visCnt++;
    }
    if (d2 < 36.0) resolveTrafficObbCollision(sc, px, py, pz, s.tx, s.tz, s.nx, s.nz, s.tx * sc.speedMps, s.tz * sc.speedMps);
  }
  }
  visCandidates.length = visCnt;
  visCandidates.sort((u, v) => u.d2 - v.d2);
  const blinkOn = (Math.floor(performance.now() / 320) & 1) === 0;
  let detUsed = 0, proxyIdx = 0;
  for (let i = 0; i < visCnt; i++) {
    const vc = visCandidates[i];
    let placed = false;
    const maxDetCars = (typeof isMobileLike !== 'undefined' && isMobileLike) ? 18 : 26;
    if (vc.d2 < 25600 && detUsed < maxDetCars) {
      const bucket = pool[vc.tmplIdx];
      if (bucket) {
        let slot = null;
        for (let bi = 0; bi < bucket.length; bi++) { const cand = bucket[(bi + (vc.cIdx || 0)) % bucket.length]; if (!cand.used) { slot = cand; break; } }
        if (slot) {
          applyTrafficRigMotion(slot, vc, isNight || !!vc.inTunnel, blinkOn);
          detUsed++;
          placed = true;
        }
      }
    }
    if (!placed && proxyIdx < proxies.length) {
      const pr = proxies[proxyIdx++];
      pr.used = true;
      pr.body.material = pr.bodyMats[(vc.tmplIdx * 5 + (vc.cIdx || 0) * 2) % pr.bodyMats.length];
      pr.mesh.visible = true;
      pr.mesh.position.set(vc.px, vc.py, vc.pz);
      pr.mesh.rotation.set(vc.pitch, vc.yaw, vc.roll);
      if (pr.beam) pr.beam.visible = isNight;
    }
  }
  for (let ti = 0; ti < pool.length; ti++) {
    for (let ci = 0; ci < pool[ti].length; ci++) {
      if (!pool[ti][ci].used) pool[ti][ci].mesh.visible = false;
    }
  }
  for (let pi = proxyIdx; pi < proxies.length; pi++) proxies[pi].mesh.visible = false;

  if (baylineWorldGroup.userData.cosmoWheel) {
    baylineWorldGroup.userData.cosmoWheel.rotation.z += 0.08 * dt;
  }
  if (baylineWorldGroup.userData.bayShip) {
    const sh = baylineWorldGroup.userData.bayShip;
    sh.position.z -= 7.5 * dt;
    if (sh.position.z < -750) sh.position.z = 750;
  }
}

function warpToBayline() { return warpToShuto(); }
function _legacyWarpToBaylineUnused() {
  spatialWarpPending = true;
  restoreNringOverrides();
  resetDynamicState();
  clearTireEffects();
  buildBaylineWorld();
  hideNring();
  activeWorld = 'bayline';
  liveSetup.physicsMode = 'real';
  docksWorldGroup.visible = false;
  circuitWorldGroup.visible = false;
  tougeWorldGroup.visible = false;
  baylineWorldGroup.visible = true;
  if (typeof shutoWorldGroup !== 'undefined') shutoWorldGroup.visible = false;
  const bpt = document.getElementById('bayline-panel-title'); if (bpt) bpt.textContent = 'BAYLINE 湾岸線';
  const _effFarB = (typeof getEffectiveCameraFar === 'function') ? getEffectiveCameraFar(2800) : 2800;
  if (camera.far !== _effFarB) { camera.far = _effFarB; camera.updateProjectionMatrix(); }
  scene.fog.density = 0.00038;
  document.getElementById('drag-panel').classList.add('hidden');
  document.getElementById('circuit-panel').classList.add('hidden');
  document.getElementById('touge-panel').classList.add('hidden');
  const bp = document.getElementById('bayline-panel'); if (bp) bp.classList.remove('hidden');
  if (typeof buildBaylineMinimapCache === 'function') buildBaylineMinimapCache();
  baylineClosestIdx = 0;
  baylineActiveRamp = -1;
  baylineRampNodeIdx = 0;
  const sp = BAYLINE_DATA.spawn || [-920, 194.0];
  const lotY = (BAYLINE_DATA.paLot && BAYLINE_DATA.paLot.y) || 2.5;
  state.x = sp[0]; state.z = sp[1]; state.y = lotY;
  state.vx = 0; state.vz = 0;
  state.yaw = Math.PI * 0.5;
  state.yawRate = 0;
  state.heave = 0; state.heaveVel = 0; state.heaveFzDelta = 0; state.prevRoadYValid = false; state.smoothRoadVyInit = false;
  state.airborne = false; state.vy = 0; state.physY = lotY; state.contactScale = 1.0;
  state.steerAngle = 0;
  state.wheelOmega = [0, 0, 0, 0];
  state.wheelLatForce = [0, 0, 0, 0]; state.wheelLonForce = [0, 0, 0, 0];
  state.nurbStartTime = performance.now();
  state.nurbLastIdx = 0;
  // Cluster ~18 traffic cars near the player's spawn so the highway is immediately lively!
  if (shutoTrafficCars && shutoTrafficCars.length && shutoRoadObj && shutoRoadObj.nodes) {
    const pSeg = (sp.seg && shutoRoadObj.nodes[sp.seg]) ? sp.seg : 'main';
    const targetSeg = (pSeg === 'pa') ? 'main' : ((pSeg === 'oval_pa') ? 'east_out' : pSeg);
    const tArr = shutoRoadObj.nodes[targetSeg] || shutoNodes;
    const tLen = tArr.length;
    const baseK = (pSeg === 'pa') ? 750 : ((pSeg === 'oval_pa') ? 980 : (sp.k || 0));
    const tClosed = (targetSeg === 'main');
    const tLanes = (targetSeg.indexOf('c1_link') === 0) ? [-2.1, 2.1] : [-3.5, 0.0, 3.5];
    let placed = 0;
    for (let ci = 0; ci < shutoTrafficCars.length && placed < 20; ci++) {
      const tc = shutoTrafficCars[ci];
      if (tc.seg !== targetSeg && !(targetSeg === 'main' && ci < 20)) continue;
      const dOff = (placed - 3) * 18 + (placed % 3) * 5; // -54..+310 nodes (-108m..+620m, >40m/lane)
      const nk = tClosed ? (((baseK + dOff) % tLen + tLen) % tLen) : THREE.MathUtils.clamp(baseK + dOff, 16, tLen - 24);
      tc.seg = targetSeg;
      tc.nodeF = nk;
      const tLane = tLanes[placed % tLanes.length];
      tc.laneOff = tLane;
      tc.targetLaneOff = tLane;
      tc.lcActive = false;
      const lSpd = (targetSeg.indexOf('c1_link') === 0) ? (tLane > 0 ? 122 / 3.6 : 82 / 3.6) : (tLane > 1.75 ? 148 / 3.6 : (tLane < -1.75 ? 85 / 3.6 : 112 / 3.6));
      tc.baseSpeed = lSpd;
      tc.speedMps = lSpd;
      placed++;
    }
  }
}

