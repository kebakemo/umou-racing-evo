'use strict';
// ============================================================
// 2E. CUSTOM COURSE BUILDER & 3D TRACK GENERATOR
// ============================================================
const customWorldGroup = new THREE.Group();
customWorldGroup.visible = false;
scene.add(customWorldGroup);
const customNodes = [];
let customClosestIdx = 0;
let customClosed = true;
let customRoadWidth = 11.0;
let customTotalLen = 0;
let customStartTime = 0;
let customLastIdx = 0;
let customBestSec = null;

const CUSTOM_PRESETS = {
  oval: {
    closed: true, width: 13.0,
    pts: [
      { x: -120, z: -180, y: 0, bank: 0 },
      { x: 120, z: -180, y: 0, bank: 0 },
      { x: 240, z: -90, y: 2, bank: 7.0 },
      { x: 240, z: 90, y: 2, bank: 7.0 },
      { x: 120, z: 180, y: 0, bank: 0 },
      { x: -120, z: 180, y: 0, bank: 0 },
      { x: -240, z: 90, y: 2, bank: 7.0 },
      { x: -240, z: -90, y: 2, bank: 7.0 }
    ]
  },
  tech: {
    closed: true, width: 11.0,
    pts: [
      { x: -180, z: -220, y: 0, bank: 0 },
      { x: 40, z: -220, y: 0, bank: 0 },
      { x: 220, z: -180, y: 3, bank: 5.5 },
      { x: 260, z: -40, y: 6, bank: 6.0 },
      { x: 120, z: 20, y: 4, bank: -5.0 },
      { x: 180, z: 170, y: 2, bank: 6.0 },
      { x: 20, z: 240, y: 0, bank: 4.0 },
      { x: -110, z: 110, y: 3, bank: -4.5 },
      { x: -240, z: 160, y: 5, bank: 6.5 },
      { x: -280, z: -40, y: 2, bank: 5.0 }
    ]
  },
  touge: {
    closed: false, width: 10.5,
    pts: [
      { x: -320, z: -320, y: 48, bank: 0 },
      { x: -160, z: -300, y: 42, bank: 4.5 },
      { x: -60, z: -200, y: 35, bank: -5.5 },
      { x: -180, z: -90, y: 28, bank: 6.5 },
      { x: -40, z: 10, y: 21, bank: -5.0 },
      { x: 140, z: -20, y: 15, bank: 5.5 },
      { x: 220, z: 110, y: 10, bank: 6.0 },
      { x: 100, z: 220, y: 5, bank: -5.0 },
      { x: 240, z: 320, y: 0, bank: 2.0 },
      { x: 380, z: 330, y: 0, bank: 0 }
    ]
  },
  megahill: {
    closed: true, width: 12.0,
    pts: [
      { x: -240, z: -260, y: 0, bank: 0 },
      { x: 40, z: -260, y: 80, bank: 0 },
      { x: 260, z: -180, y: 210, bank: 9.0 },
      { x: 300, z: 20, y: 120, bank: 10.0 },
      { x: 140, z: 160, y: -60, bank: -8.0 },
      { x: -40, z: 260, y: 150, bank: 8.5 },
      { x: -260, z: 160, y: 40, bank: 9.0 },
      { x: -320, z: -80, y: -20, bank: 6.0 }
    ]
  }
};
let builderActive = false;
let builderCamFocus = 'overview'; // 'overview' | 'point'
const builderCam = { yaw: 0.65, pitch: 0.48, dist: 520, look: new THREE.Vector3(0, 20, 0) };

let builderPts = JSON.parse(JSON.stringify(CUSTOM_PRESETS.tech.pts));
let builderClosed = true;
let builderWidth = 11.0;
let builderSelectedIdx = 0;
try {
  const saved = localStorage.getItem('drift_sim_custom_track_v1');
  if (saved) {
    const parsed = JSON.parse(saved);
    if (Array.isArray(parsed.pts) && parsed.pts.length >= 3) {
      builderPts = parsed.pts;
      builderClosed = !!parsed.closed;
      builderWidth = Number(parsed.width) || 11.0;
    }
  }
} catch (_) {}

function saveBuilderToStorage() {
  try {
    localStorage.setItem('drift_sim_custom_track_v1', JSON.stringify({ pts: builderPts, closed: builderClosed, width: builderWidth }));
  } catch (_) {}
}

function hideCustom() {
  customWorldGroup.visible = false;
  const cp = document.getElementById('custom-panel');
  if (cp) cp.classList.add('hidden');
}

function buildCustomWorld() {
  // Dispose old meshes
  while (customWorldGroup.children.length > 0) {
    const ch = customWorldGroup.children.pop();
    if (ch.geometry) ch.geometry.dispose();
  }
  customNodes.length = 0;
  if (builderPts.length < 3) return;
  customClosed = builderClosed;
  customRoadWidth = builderWidth;

  const K = builderPts.length;
  const vecs = builderPts.map(p => new THREE.Vector3(p.x, p.y || 0, p.z));
  const curve = new THREE.CatmullRomCurve3(vecs, customClosed, 'centripetal', 0.5);
  const approxLen = curve.getLength();
  const SPACING = 3.0;
  const N = Math.max(40, Math.round(approxLen / SPACING));

  // Build arc-length-aligned bank samples from control points
  const ctrlU = new Float64Array(K);
  for (let i = 0; i < K; i++) {
    // Find closest u on curve for control point i
    let bestU = customClosed ? (i / K) : (i / (K - 1));
    let bestD = Infinity;
    for (let s = 0; s <= 120; s++) {
      const tu = s / 120;
      const tp = curve.getPointAt(tu);
      const d = (tp.x - builderPts[i].x) ** 2 + (tp.z - builderPts[i].z) ** 2;
      if (d < bestD) { bestD = d; bestU = tu; }
    }
    ctrlU[i] = bestU;
  }

  let distAcc = 0;
  for (let j = 0; j < N; j++) {
    const u = customClosed ? (j / N) : (j / (N - 1));
    const pt = curve.getPointAt(u);
    // Smoothly interpolate bank from nearest bracketing control points in u
    let bankDeg = 0;
    let wSum = 0;
    for (let i = 0; i < K; i++) {
      let du = Math.abs(u - ctrlU[i]);
      if (customClosed) du = Math.min(du, 1 - du);
      const wgt = Math.exp(-(du * du) / Math.max(0.004, (0.7 / K) ** 2));
      bankDeg += (builderPts[i].bank || 0) * wgt;
      wSum += wgt;
    }
    bankDeg = wSum > 1e-6 ? (bankDeg / wSum) : 0;
    if (j > 0) distAcc += Math.hypot(pt.x - customNodes[j - 1].x, pt.z - customNodes[j - 1].z);
    customNodes.push({
      x: pt.x, z: pt.z, y: pt.y,
      w: customRoadWidth,
      bank: (bankDeg * Math.PI) / 180,
      dist: distAcc,
      tx: 0, tz: 1, nx: 1, nz: 0, kap: 0
    });
  }
  customTotalLen = distAcc;
  const NW = (i) => customClosed ? customNodes[((i % N) + N) % N] : customNodes[Math.max(0, Math.min(N - 1, i))];
  for (let j = 0; j < N; j++) {
    const a = NW(j - 1), b = NW(j + 1), nd = customNodes[j];
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1;
    nd.tx = dx / len; nd.tz = dz / len;
    nd.nx = -nd.tz; nd.nz = nd.tx;
  }
  for (let j = 0; j < N; j++) {
    const a = NW(j - 2), b = NW(j + 2), nd = customNodes[j];
    nd.kap = Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz) / (4 * SPACING);
  }

  // Build Road Ribbon + White Edge Lines + Armco Guardrails + Ground Plane
  const segCount = customClosed ? N : (N - 1);
  const roadPos = [], roadIdx = [], linePos = [], lineIdx = [], railPos = [], railIdx = [], skirtPos = [], skirtIdx = [];
  const hw = customRoadWidth * 0.5;
  const railW = hw + 2.4;
  const skirtW = hw + 24.0;
  for (let j = 0; j < N; j++) {
    const nd = customNodes[j];
    const bH = Math.sin(nd.bank) * hw * 0.85;
    // Road left / right
    roadPos.push(nd.x - nd.nx * hw, nd.y - bH, nd.z - nd.nz * hw);
    roadPos.push(nd.x + nd.nx * hw, nd.y + bH, nd.z + nd.nz * hw);
    // Grass shoulder & terrain skirt at road level (prevents floating highway look!)
    const bR = Math.sin(nd.bank) * railW * 0.85;
    skirtPos.push(nd.x - nd.nx * skirtW, nd.y - bR - 2.2, nd.z - nd.nz * skirtW);
    skirtPos.push(nd.x - nd.nx * railW, nd.y - bR - 0.04, nd.z - nd.nz * railW);
    skirtPos.push(nd.x - nd.nx * hw, nd.y - bH - 0.02, nd.z - nd.nz * hw);
    skirtPos.push(nd.x + nd.nx * hw, nd.y + bH - 0.02, nd.z + nd.nz * hw);
    skirtPos.push(nd.x + nd.nx * railW, nd.y + bR - 0.04, nd.z + nd.nz * railW);
    skirtPos.push(nd.x + nd.nx * skirtW, nd.y + bR - 2.2, nd.z + nd.nz * skirtW);
    // Armco rails
    railPos.push(nd.x - nd.nx * railW, nd.y - bR, nd.z - nd.nz * railW);
    railPos.push(nd.x - nd.nx * railW, nd.y - bR + 0.72, nd.z - nd.nz * railW);
    railPos.push(nd.x + nd.nx * railW, nd.y + bR, nd.z + nd.nz * railW);
    railPos.push(nd.x + nd.nx * railW, nd.y + bR + 0.72, nd.z + nd.nz * railW);
    // Centerline dash
    linePos.push(nd.x - nd.nx * 0.14, nd.y + 0.025, nd.z - nd.nz * 0.14);
    linePos.push(nd.x + nd.nx * 0.14, nd.y + 0.025, nd.z + nd.nz * 0.14);
  }
  for (let j = 0; j < segCount; j++) {
    const a = j, b = customClosed ? ((j + 1) % N) : (j + 1);
    const ra = a * 2, rb = b * 2;
    roadIdx.push(ra, rb, ra + 1, ra + 1, rb, rb + 1);
    if (j % 3 !== 2) lineIdx.push(ra, rb, ra + 1, ra + 1, rb, rb + 1);
    const wa = a * 4, wb = b * 4;
    railIdx.push(wa, wb, wa + 1, wa + 1, wb, wb + 1);
    railIdx.push(wa + 2, wa + 3, wb + 2, wa + 3, wb + 3, wb + 2);
    const sa = a * 6, sb = b * 6;
    skirtIdx.push(sa, sb, sa + 1, sa + 1, sb, sb + 1);
    skirtIdx.push(sa + 1, sb + 1, sa + 2, sa + 2, sb + 1, sb + 2);
    skirtIdx.push(sa + 3, sb + 3, sa + 4, sa + 4, sb + 3, sb + 4);
    skirtIdx.push(sa + 4, sb + 4, sa + 5, sa + 5, sb + 4, sb + 5);
  }
  const mkMesh = (pos, idx, mat) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return new THREE.Mesh(g, mat);
  };
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.85, metalness: 0.05, side: THREE.DoubleSide });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, side: THREE.DoubleSide });
  const railMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.45, metalness: 0.6, side: THREE.DoubleSide });
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x1e3a24, roughness: 0.95 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), grassMat);
  ground.rotation.x = -Math.PI * 0.5;
  let minNodeY = 0;
  for (let j = 0; j < N; j++) if (customNodes[j].y < minNodeY) minNodeY = customNodes[j].y;
  ground.position.y = Math.min(-180, minNodeY - 40);
  const rMesh = mkMesh(roadPos, roadIdx, roadMat);
  const lMesh = mkMesh(linePos, lineIdx, lineMat);
  const wMesh = mkMesh(railPos, railIdx, railMat);
  rMesh.receiveShadow = true;

  // Start/Finish Gantry
  const n0 = customNodes[0];
  const gantry = new THREE.Group();
  const pillarGeo = new THREE.BoxGeometry(0.45, 5.2, 0.45);
  const gantryMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.5 });
  const pL = new THREE.Mesh(pillarGeo, gantryMat);
  pL.position.set(-hw - 0.5, 2.6, 0);
  const pR = new THREE.Mesh(pillarGeo, gantryMat);
  pR.position.set(hw + 0.5, 2.6, 0);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(customRoadWidth + 1.5, 0.7, 0.5), gantryMat);
  beam.position.set(0, 5.1, 0);
  gantry.add(pL, pR, beam);
  gantry.position.set(n0.x, n0.y, n0.z);
  gantry.rotation.y = Math.atan2(n0.tx, n0.tz);

  const sMesh = mkMesh(skirtPos, skirtIdx, grassMat);
  sMesh.receiveShadow = true;
  customWorldGroup.add(ground, sMesh, rMesh, lMesh, wMesh, gantry);
  if (builderActive && builderPts[builderSelectedIdx]) {
    const sp = builderPts[builderSelectedIdx];
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 34, 12), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    beacon.position.set(sp.x, (sp.y || 0) + 17, sp.z);
    const ring = new THREE.Mesh(new THREE.RingGeometry(5.5, 8.0, 24), new THREE.MeshBasicMaterial({ color: 0xf97316, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.set(sp.x, (sp.y || 0) + 0.6, sp.z);
    customWorldGroup.add(beacon, ring);
  }
}

function warpToCustom() {
  if (builderPts.length < 3) return;
  spatialWarpPending = true;
  clearTireEffects();
  buildCustomWorld();
  if (customNodes.length === 0) return;
  activeWorld = 'custom';
  syncWorldVisibilityAndPanels('custom');
  scene.fog.density = 0.0015;
  const lenEl = document.getElementById('custom-len-label');
  if (lenEl) lenEl.textContent = `${(customTotalLen / 1000).toFixed(2)} km (${customClosed ? '周回' : '一本道'})`;

  customClosestIdx = 0;
  const n0 = customNodes[0];
  state.x = n0.x; state.z = n0.z; state.y = n0.y;
  state.vx = 0; state.vz = 0;
  state.yaw = Math.atan2(n0.tx, n0.tz);
  state.yawRate = 0;
  state.heave = 0; state.heaveVel = 0; state.heaveFzDelta = 0; state.prevRoadYValid = false; state.smoothRoadVyInit = false;
  state.airborne = false; state.vy = 0; state.physY = state.y; state.contactScale = 1.0;
  state.steerAngle = 0;
  state.wheelOmega = [0, 0, 0, 0];
  state.wheelLatForce = [0, 0, 0, 0]; state.wheelLonForce = [0, 0, 0, 0];
  state.wasInGutter = false;
  customStartTime = performance.now();
  customLastIdx = 0;
}

// Builder Studio UI Interactions
const builderModal = document.getElementById('course-builder-modal');
const builderCanvas = document.getElementById('builder-canvas');
const builderStatsEl = document.getElementById('builder-stats');
const chkBuilderClosed = document.getElementById('chk-builder-closed');
const rngBuilderWidth = document.getElementById('rng-builder-width');
const valBuilderWidth = document.getElementById('val-builder-width');
const rngBuilderElev = document.getElementById('rng-builder-elev');
const valBuilderElev = document.getElementById('val-builder-elev');
const rngBuilderBank = document.getElementById('rng-builder-bank');
const valBuilderBank = document.getElementById('val-builder-bank');
const lblBuilderSel = document.getElementById('lbl-builder-sel');
const BUILDER_RANGE = 500; // +-500m (1000x1000m)

function syncBuilderInputs() {
  chkBuilderClosed.checked = builderClosed;
  rngBuilderWidth.value = builderWidth;
  valBuilderWidth.textContent = `${builderWidth.toFixed(1)} m`;
  if (builderPts.length > 0) {
    builderSelectedIdx = Math.max(0, Math.min(builderPts.length - 1, builderSelectedIdx));
    const p = builderPts[builderSelectedIdx];
    lblBuilderSel.textContent = `選択ポイント: #${builderSelectedIdx + 1} / ${builderPts.length}`;
    rngBuilderElev.value = p.y;
    valBuilderElev.textContent = `${p.y} m`;
    rngBuilderBank.value = p.bank || 0;
    valBuilderBank.textContent = `${(p.bank || 0).toFixed(1)}°`;
  } else {
    lblBuilderSel.textContent = 'ポイントをクリックして配置';
  }
  drawBuilderCanvas();
  if (builderActive) refreshBuilder3D(false);
}
function refreshBuilder3D(recenter) {
  if (builderPts.length >= 3) {
    buildCustomWorld();
  }
  if (builderCamFocus === 'point' && builderPts[builderSelectedIdx]) {
    const sp = builderPts[builderSelectedIdx];
    builderCam.look.set(sp.x, sp.y || 0, sp.z);
    if (recenter) builderCam.dist = 150;
  } else if (builderPts.length > 0) {
    let sx = 0, sy = 0, sz = 0;
    for (const p of builderPts) { sx += p.x; sy += (p.y || 0); sz += p.z; }
    builderCam.look.set(sx / builderPts.length, sy / builderPts.length, sz / builderPts.length);
    if (recenter) builderCam.dist = 520;
  }
}

function drawBuilderCanvas() {
  if (!builderCanvas) return;
  const ctx = builderCanvas.getContext('2d');
  const W = builderCanvas.width, H = builderCanvas.height;
  const toPx = (wx, wz) => [W * 0.5 + (wx / BUILDER_RANGE) * (W * 0.46), H * 0.5 + (wz / BUILDER_RANGE) * (H * 0.46)];
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#020617';
  ctx.fillRect(0, 0, W, H);

  // 100m grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
  ctx.lineWidth = 1;
  for (let m = -500; m <= 500; m += 100) {
    const [gx, gy] = toPx(m, m);
    ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
  }

  let lenMeters = 0;
  if (builderPts.length >= 2) {
    const vecs = builderPts.map(p => new THREE.Vector3(p.x, 0, p.z));
    const curve = new THREE.CatmullRomCurve3(vecs, builderClosed && builderPts.length >= 3, 'centripetal', 0.5);
    lenMeters = curve.getLength();
    const samples = curve.getPoints(Math.max(60, builderPts.length * 16));
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = Math.max(6, builderWidth * 0.65);
    ctx.beginPath();
    samples.forEach((pt, idx) => {
      const [px, py] = toPx(pt.x, pt.z);
      idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    });
    ctx.stroke();

    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    samples.forEach((pt, idx) => {
      const [px, py] = toPx(pt.x, pt.z);
      idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    });
    ctx.stroke();
  }

  // Control points
  builderPts.forEach((p, idx) => {
    const [px, py] = toPx(p.x, p.z);
    const isSel = idx === builderSelectedIdx;
    const isStart = idx === 0;
    ctx.fillStyle = isStart ? '#f97316' : (isSel ? '#38bdf8' : '#e2e8f0');
    ctx.beginPath();
    ctx.arc(px, py, isSel ? 7.5 : 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 10px monospace';
    ctx.fillText(isStart ? 'S' : `${idx + 1}`, px + 8, py - 5);
  });
  builderStatsEl.textContent = `ポイント: ${builderPts.length} | 全長: ${(lenMeters / 1000).toFixed(2)} km | ${builderClosed ? '周回' : '一本道'}`;
}

let builderDragIdx = -1;
const canvasToWorld = (e) => {
  const r = builderCanvas.getBoundingClientRect();
  const nx = ((e.clientX - r.left) / r.width - 0.5) / 0.46;
  const nz = ((e.clientY - r.top) / r.height - 0.5) / 0.46;
  return { x: Math.round(THREE.MathUtils.clamp(nx * BUILDER_RANGE, -480, 480)), z: Math.round(THREE.MathUtils.clamp(nz * BUILDER_RANGE, -480, 480)) };
};
builderCanvas.addEventListener('contextmenu', (e) => e.preventDefault());
builderCanvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  const w = canvasToWorld(e);
  let hit = -1, bestD = 26;
  builderPts.forEach((p, i) => {
    const d = Math.hypot(p.x - w.x, p.z - w.z);
    if (d < bestD) { bestD = d; hit = i; }
  });
  if (e.button === 2) {
    if (hit >= 0 && builderPts.length > 3) {
      builderPts.splice(hit, 1);
      builderSelectedIdx = Math.max(0, hit - 1);
      saveBuilderToStorage();
      syncBuilderInputs();
    }
    return;
  }
  if (hit >= 0) {
    builderSelectedIdx = hit;
    builderDragIdx = hit;
    try { builderCanvas.setPointerCapture(e.pointerId); } catch (_) {}
  } else {
    const prev = builderPts[builderPts.length - 1] || { y: 0, bank: 0 };
    builderPts.push({ x: w.x, z: w.z, y: prev.y, bank: 0 });
    builderSelectedIdx = builderPts.length - 1;
    builderDragIdx = builderSelectedIdx;
    saveBuilderToStorage();
  }
  syncBuilderInputs();
});
builderCanvas.addEventListener('pointermove', (e) => {
  if (builderDragIdx < 0) return;
  const w = canvasToWorld(e);
  builderPts[builderDragIdx].x = w.x;
  builderPts[builderDragIdx].z = w.z;
  drawBuilderCanvas();
  if (builderActive && builderPts.length >= 3) refreshBuilder3D(false);
});
const endBuilderDrag = () => {
  if (builderDragIdx >= 0) { builderDragIdx = -1; saveBuilderToStorage(); }
};
builderCanvas.addEventListener('pointerup', endBuilderDrag);
builderCanvas.addEventListener('pointercancel', endBuilderDrag);

chkBuilderClosed.addEventListener('change', () => { builderClosed = chkBuilderClosed.checked; saveBuilderToStorage(); syncBuilderInputs(); });
rngBuilderWidth.addEventListener('input', () => { builderWidth = parseFloat(rngBuilderWidth.value); saveBuilderToStorage(); syncBuilderInputs(); });
rngBuilderElev.addEventListener('input', () => {
  if (builderPts[builderSelectedIdx]) builderPts[builderSelectedIdx].y = parseFloat(rngBuilderElev.value);
  saveBuilderToStorage(); syncBuilderInputs();
});
rngBuilderBank.addEventListener('input', () => {
  if (builderPts[builderSelectedIdx]) builderPts[builderSelectedIdx].bank = parseFloat(rngBuilderBank.value);
  saveBuilderToStorage(); syncBuilderInputs();
});
document.getElementById('btn-builder-undo').addEventListener('click', () => {
  if (builderPts.length > 0) builderPts.pop();
  saveBuilderToStorage(); syncBuilderInputs();
});
document.getElementById('btn-builder-del').addEventListener('click', () => {
  if (builderPts.length > 1) builderPts.splice(builderSelectedIdx, 1);
  saveBuilderToStorage(); syncBuilderInputs();
});
document.getElementById('btn-builder-clear').addEventListener('click', () => {
  builderPts = []; builderSelectedIdx = 0; saveBuilderToStorage(); syncBuilderInputs();
});
const loadPreset = (key) => {
  const pr = CUSTOM_PRESETS[key];
  builderPts = JSON.parse(JSON.stringify(pr.pts));
  builderClosed = pr.closed; builderWidth = pr.width; builderSelectedIdx = 0;
  saveBuilderToStorage(); syncBuilderInputs();
};
document.getElementById('btn-preset-oval').addEventListener('click', () => loadPreset('oval'));
document.getElementById('btn-preset-tech').addEventListener('click', () => loadPreset('tech'));
document.getElementById('btn-preset-touge').addEventListener('click', () => loadPreset('touge'));
document.getElementById('btn-builder-export').addEventListener('click', () => {
  const json = JSON.stringify({ pts: builderPts, closed: builderClosed, width: builderWidth });
  if (navigator.clipboard) navigator.clipboard.writeText(json).catch(() => {});
  prompt('コースJSON（コピーして保存できます）:', json);
});
document.getElementById('btn-builder-import').addEventListener('click', () => {
  const txt = prompt('コースJSONを貼り付けてください:');
  if (!txt) return;
  try {
    const parsed = JSON.parse(txt);
    if (Array.isArray(parsed.pts) && parsed.pts.length >= 3) {
      builderPts = parsed.pts; builderClosed = !!parsed.closed; builderWidth = Number(parsed.width) || 11.0;
      saveBuilderToStorage(); syncBuilderInputs();
    }
  } catch (_) { alert('JSONの形式が正しくありません'); }
});

const btnBuilderCamView = document.getElementById('btn-builder-cam-view');
if (btnBuilderCamView) {
  btnBuilderCamView.addEventListener('click', () => {
    builderCamFocus = builderCamFocus === 'overview' ? 'point' : 'overview';
    btnBuilderCamView.textContent = builderCamFocus === 'overview' ? '視点: 全体俯瞰' : '視点: ポイント注目';
    refreshBuilder3D(true);
  });
}
const btnMegaHill = document.getElementById('btn-preset-megahill');
if (btnMegaHill) btnMegaHill.addEventListener('click', () => loadPreset('megahill'));

function openCourseBuilder() {
  if (!builderActive) builderStartedAt = performance.now();
  builderActive = true;
  docksWorldGroup.visible = false;
  circuitWorldGroup.visible = false;
  tougeWorldGroup.visible = false;
  if (typeof corkscrewWorldGroup !== 'undefined') corkscrewWorldGroup.visible = false;
  if (typeof baylineWorldGroup !== 'undefined') baylineWorldGroup.visible = false;
  if (typeof shutoWorldGroup !== 'undefined') shutoWorldGroup.visible = false;
  nringWorldGroup.visible = false;
  customWorldGroup.visible = true;
  scene.fog.density = 0.00036;
  builderModal.classList.remove('hidden');
  syncBuilderInputs();
  refreshBuilder3D(true);
}
document.getElementById('btn-open-builder').addEventListener('click', openCourseBuilder);
document.getElementById('btn-custom-edit-hud').addEventListener('click', openCourseBuilder);
document.getElementById('btn-builder-close').addEventListener('click', () => {
  if (builderActive && builderStartedAt > 0) {
    shiftLapTimersBy(performance.now() - builderStartedAt);
    builderStartedAt = 0;
  }
  builderActive = false;
  builderModal.classList.add('hidden');
  if (activeWorld !== 'custom') {
    syncWorldVisibilityAndPanels(activeWorld);
  }
});
document.getElementById('btn-builder-drive').addEventListener('click', () => {
  if (builderPts.length < 3) { alert('最低3つのポイントを配置してください'); return; }
  if (builderActive && builderStartedAt > 0) {
    shiftLapTimersBy(performance.now() - builderStartedAt);
    builderStartedAt = 0;
  }
  builderActive = false;
  builderModal.classList.add('hidden');
  warpToCustom();
});

document.getElementById('btn-drag-tree').addEventListener('click', () => {
  warpToDragStart();
  const lightEl = document.getElementById('drag-light');
  lightEl.textContent = '● 3';
  lightEl.className = 'mono text-[11px] font-black text-amber-400';
  setTimeout(() => { lightEl.textContent = '●● 2'; }, 600);
  setTimeout(() => { lightEl.textContent = '●●● 1'; }, 1200);
  setTimeout(() => {
    lightEl.textContent = 'GREEN GO!';
    lightEl.className = 'mono text-[11px] font-black text-emerald-400';
    state.dragRunning = true;
    state.dragStartTime = performance.now();
  }, 1800);
});

