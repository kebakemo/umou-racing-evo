'use strict';

const nringWorldGroup = new THREE.Group();
nringWorldGroup.visible = false;
scene.add(nringWorldGroup);
const nringNodes = [];
let nringAiIdealOffset = null;
let nringAiMaxSpeed = null;
let nringAiCount = 3; // 0 | 3 | 5
const nringAiCars = [];
let nringAiBuilt = false;
let nringBuilt = false;
let nringClosestIdx = 0;
const NRING_SPACING = 2.0; // densified node spacing (m)

// Road cross-section height relative to the centreline at signed lateral offset s (+ = +n side).
// e: one-sided crossfall (+ raises +n side), crown: roof-shaped drainage fall, bowl: signed concrete-dish depth.
function nringCross(nd, s) {
  const hw = nd.w * 0.5;
  const sc = Math.max(-hw, Math.min(hw, s));
  let h = nd.e * sc - nd.crown * Math.abs(sc);
  if (nd.bowl !== 0 && Math.sign(sc) === Math.sign(nd.bowl)) {
    const a0 = hw * 0.15;
    const u = (Math.abs(sc) - a0) / (hw - a0);
    if (u > 0) h -= Math.abs(nd.bowl) * Math.pow(u, 1.6);
  }
  return h;
}
// d(height)/d(s) at offset s (0 beyond the road edge)
function nringCrossSlope(nd, s) {
  const hw = nd.w * 0.5;
  if (Math.abs(s) >= hw) return 0;
  let g = nd.e - nd.crown * Math.sign(s);
  if (nd.bowl !== 0 && Math.sign(s) === Math.sign(nd.bowl)) {
    const a0 = hw * 0.15;
    const u = (Math.abs(s) - a0) / (hw - a0);
    if (u > 0) g -= Math.sign(s) * Math.abs(nd.bowl) * 1.6 * Math.pow(u, 0.6) / (hw - a0);
  }
  return g;
}

function buildNringWorld() {
  if (nringBuilt) return;
  nringBuilt = true;
  const D = NRING_DATA;
  const K = D.x.length;

  // ---- 1. Decode control points ----
  const cx = new Float32Array(K), cz = new Float32Array(K), cy = new Float32Array(K);
  let ax = 0, az = 0, ay = 0;
  for (let i = 0; i < K; i++) {
    ax += D.x[i]; az += D.z[i]; ay += D.y[i];
    cx[i] = ax / 10; cz[i] = az / 10; cy[i] = ay / (D.yScale || 10);
  }
  // Smooth 1cm quantization ripple on elevation without altering crests/compressions
  const cySmooth = new Float32Array(K);
  for (let i = 0; i < K; i++) {
    cySmooth[i] = 0.25 * cy[(i - 1 + K) % K] + 0.5 * cy[i] + 0.25 * cy[(i + 1) % K];
  }
  cy.set(cySmooth);
  const sectorAt = new Array(K);
  for (let s = 0; s < D.sectors.length; s++) {
    const i0 = D.sectors[s][0];
    const i1 = s + 1 < D.sectors.length ? D.sectors[s + 1][0] : K;
    for (let i = i0; i < i1; i++) sectorAt[i] = D.sectors[s][1];
  }
  const bridgeAt = new Uint8Array(K);
  D.bridges.forEach(([a, b]) => { for (let i = Math.max(0, a - 2); i <= Math.min(K - 1, b + 2); i++) bridgeAt[i] = 1; });

  // ---- 2. Densify: closed centripetal Catmull-Rom (uniform control spacing -> parameter ~ arc length) ----
  const spline = new THREE.CatmullRomCurve3(Array.from({ length: K }, (_, i) => new THREE.Vector3(cx[i], 0, cz[i])), true, 'centripetal', 0.5);
  const SUB = 3; // 6 m / 3 = 2 m
  const NN = K * SUB;
  const wrapK = (i) => ((i % K) + K) % K;
  const cr = (p0, p1, p2, p3, t) => {
    const t2 = t * t, t3 = t2 * t;
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  };
  const tmpV = new THREE.Vector3();
  let distAcc = 0;
  for (let j = 0; j < NN; j++) {
    const f = j / SUB;
    const i1 = Math.floor(f), t = f - i1;
    const i0 = wrapK(i1 - 1), i2 = wrapK(i1 + 1), i3 = wrapK(i1 + 2);
    spline.getPoint(j / NN, tmpV);
    const nd = {
      x: tmpV.x, z: tmpV.z,
      y: cr(cy[i0], cy[i1], cy[i2], cy[i3], t),
      w: (D.w[i1] + (D.w[i2] - D.w[i1]) * t) / 10,
      e: (D.e[i1] + (D.e[i2] - D.e[i1]) * t) / 1000,
      bowl: (D.bw[i1] + (D.bw[i2] - D.bw[i1]) * t) / 100,
      crown: 0,
      name: sectorAt[i1],
      bridge: bridgeAt[i1] === 1,
      dist: 0, tx: 0, tz: 1, nx: 1, nz: 0, kap: 0, karu: false, kerb: 0
    };
    nd.crown = 0.022 * Math.max(0, Math.min(1, 1 - Math.abs(nd.e) / 0.03)) * (Math.abs(nd.bowl) > 0.05 ? 0 : 1);
    nd.karu = Math.abs(nd.bowl) > 0.15;
    if (j > 0) { const p = nringNodes[j - 1]; distAcc += Math.hypot(nd.x - p.x, nd.z - p.z); }
    nd.dist = distAcc;
    nringNodes.push(nd);
  }
  const N = nringNodes.length;
  const NW = (i) => nringNodes[((i % N) + N) % N];
  for (let j = 0; j < N; j++) {
    const a = NW(j - 2), b = NW(j + 2), nd = nringNodes[j];
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1;
    nd.tx = dx / len; nd.tz = dz / len;
    nd.nx = -nd.tz; nd.nz = nd.tx;
  }
  // Signed curvature (+ = turning toward +n side)
  for (let j = 0; j < N; j++) {
    const a = NW(j - 3), b = NW(j + 3), nd = nringNodes[j];
    const cross = a.tx * b.tz - a.tz * b.tx;
    const dot = a.tx * b.tx + a.tz * b.tz;
    nd.kap = Math.atan2(cross, dot) / (6 * NRING_SPACING);
  }
  // Enhance corner superelevation (banking) smoothly from curvature so corners support high-speed turn-in
  const smoothKap = new Float32Array(N);
  for (let j = 0; j < N; j++) {
    let sum = 0;
    for (let k = -4; k <= 4; k++) sum += NW(j + k).kap;
    smoothKap[j] = sum / 9;
  }
  const rawBank = new Float32Array(N);
  for (let j = 0; j < N; j++) {
    const nd = nringNodes[j];
    const sk = smoothKap[j];
    if (nd.karu) {
      rawBank[j] = Math.max(-0.06, Math.min(0.06, nd.e * 1.4));
    } else {
      const slopeAt = (NW(j + 4).y - NW(j - 4).y) / (8 * NRING_SPACING);
      const downhillAmt = slopeAt < -0.015 ? Math.min(1.0, (-slopeAt - 0.015) / 0.065) : 0.0;
      const kapThresh = downhillAmt > 0 ? 0.0025 : 0.004;
      const kapExcess = Math.max(0, Math.abs(sk) - kapThresh);
      const cornerFactor = Math.min(1.0, kapExcess * 120.0);
      const downhillExtra = -Math.sign(sk) * downhillAmt * cornerFactor * 0.075;
      const kapBank = -Math.sign(sk) * Math.min(0.12, kapExcess * 4.4) + downhillExtra;
      const isOffCamber = nd.e * sk > 0.0001;
      const blended = (isOffCamber && downhillAmt < 0.2)
        ? (nd.e * 0.35 + kapBank * 0.5)
        : (isOffCamber ? (kapBank * 0.95) : (nd.e * 2.2 + kapBank * 0.85));
      const maxBank = 0.135 + downhillAmt * 0.060; // up to ~11 deg inward banking on steep downhill corners
      rawBank[j] = Math.max(-maxBank, Math.min(maxBank, blended));
    }
  }
  for (let j = 0; j < N; j++) {
    let sum = 0;
    for (let k = -2; k <= 2; k++) sum += rawBank[((j + k) % N + N) % N];
    const nd = nringNodes[j];
    nd.e = sum / 5;
    nd.crown = 0.022 * Math.max(0, Math.min(1, 1 - Math.abs(nd.e) / 0.03)) * (Math.abs(nd.bowl) > 0.05 ? 0 : 1);
  }
  // Kerbs on the inside of corners tighter than R=110 m (+1 = +n side, -1 = -n side)
  for (let j = 0; j < N; j++) {
    const nd = nringNodes[j];
    if (Math.abs(nd.kap) > 1 / 110 && !nd.karu) nd.kerb = Math.sign(nd.kap);
  }

  // ---- 3. Spatial hash of nodes (40 m cells) ----
  const CELL = 40;
  const grid = new Map();
  const gkey = (gx, gz) => gx * 100003 + gz;
  for (let j = 0; j < N; j++) {
    const nd = nringNodes[j];
    const k = gkey(Math.floor(nd.x / CELL), Math.floor(nd.z / CELL));
    let arr = grid.get(k);
    if (!arr) { arr = []; grid.set(k, arr); }
    arr.push(j);
  }
  function nearestRoad(px, pz) {
    const gx = Math.floor(px / CELL), gz = Math.floor(pz / CELL);
    let best = Infinity, bi = -1;
    for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
      const arr = grid.get(gkey(gx + ox, gz + oz));
      if (!arr) continue;
      for (let q = 0; q < arr.length; q++) {
        const nd = nringNodes[arr[q]];
        const d2 = (px - nd.x) * (px - nd.x) + (pz - nd.z) * (pz - nd.z);
        if (d2 < best) { best = d2; bi = arr[q]; }
      }
    }
    return { d: Math.sqrt(best), i: bi };
  }

  // ---- 4. Seeded RNG ----
  let seed = 20832;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

  // ---- 5. High-Detail Procedural PBR Textures (Albedo + Bump + Roughness) ----
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4);
  function makeTex(w, h, draw, wrapS) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = wrapS || THREE.ClampToEdgeWrapping; t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAniso;
    return t;
  }
  const asphaltTex = makeTex(512, 1024, (g, w, h) => {
    g.fillStyle = '#2d3036'; g.fillRect(0, 0, w, h);
    // Pass 1: Longitudinal tarmac paving lanes & subtle weathering wash
    for (let lx = 0; lx < 4; lx++) {
      const tone = 38 + Math.floor(rnd() * 8);
      g.fillStyle = `rgba(${tone},${tone + 1},${tone + 3},0.16)`;
      g.fillRect(lx * (w * 0.25), 0, w * 0.25, h);
    }
    // Pass 2: Minimal subtle tarmac repairs (no busy patchwork)
    for (let k = 0; k < 2; k++) {
      const px = 40 + rnd() * (w - 180), py = rnd() * h, pw = 60 + rnd() * 110, ph = 90 + rnd() * 180;
      const tone = Math.floor(34 + rnd() * 10);
      g.fillStyle = `rgba(${tone},${tone + 1},${tone + 2},0.20)`;
      g.fillRect(px, py, pw, ph);
    }
    // Pass 3: Multi-scale mineral aggregate (coarse basalt + medium granite + fine quartz)
    for (let k = 0; k < 26000; k++) {
      const coarse = k < 4200;
      const v = coarse ? (24 + Math.floor(rnd() * 24)) : (34 + Math.floor(rnd() * 46));
      const warm = rnd() < 0.25 ? 2 : 0;
      const sz = coarse ? 2.5 : (rnd() < 0.75 ? 1.3 : 2.0);
      g.fillStyle = `rgb(${v + warm},${v + 1},${v + 3 - warm})`;
      g.fillRect(rnd() * w, rnd() * h, sz, sz);
    }
    // Pass 4: Subtle hairline cracks & light marble debris outside line
    g.strokeStyle = 'rgba(14,15,18,0.28)'; g.lineWidth = 1.1;
    for (let k = 0; k < 3; k++) {
      g.beginPath();
      let cxp = 28 + rnd() * (w - 56), cyp = rnd() * h;
      g.moveTo(cxp, cyp);
      for (let s = 0; s < 6; s++) { cxp += (rnd() - 0.5) * 28; cyp += 22 + rnd() * 35; g.lineTo(cxp, cyp); }
      g.stroke();
    }
    for (let k = 0; k < 900; k++) {
      const mx = rnd() < 0.5 ? (22 + rnd() * 55) : (w - 77 + rnd() * 55);
      g.fillStyle = 'rgba(14,15,18,0.45)';
      g.fillRect(mx, rnd() * h, 2, 4);
    }
    // Pass 5: Rubbered-in racing grooves + weathered edge lines
    [124, 388].forEach((gx) => {
      const grd = g.createLinearGradient(gx - 64, 0, gx + 64, 0);
      grd.addColorStop(0, 'rgba(8,10,13,0)');
      grd.addColorStop(0.5, 'rgba(8,10,13,0.38)');
      grd.addColorStop(1, 'rgba(8,10,13,0)');
      g.fillStyle = grd; g.fillRect(gx - 64, 0, 128, h);
    });
    g.fillStyle = '#d3d8de'; g.fillRect(8, 0, 11, h); g.fillRect(w - 19, 0, 11, h);
    for (let k = 0; k < 240; k++) {
      g.fillStyle = 'rgba(42,46,52,0.62)';
      g.fillRect(rnd() < 0.5 ? 8 + rnd() * 11 : w - 19 + rnd() * 11, rnd() * h, 3, 5);
    }
  });
  const asphaltBumpTex = makeTex(512, 512, (g, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 26000; k++) {
      const v = 58 + Math.floor(rnd() * 140);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(rnd() * w, rnd() * h, k < 4000 ? 2.5 : 1.5, k < 4000 ? 2.5 : 1.5);
    }
    g.strokeStyle = 'rgba(60,60,60,0.45)'; g.lineWidth = 1.2;
    for (let k = 0; k < 3; k++) {
      g.beginPath();
      let cxp = rnd() * w, cyp = rnd() * h;
      g.moveTo(cxp, cyp);
      for (let s = 0; s < 5; s++) { cxp += (rnd() - 0.5) * 32; cyp += 20 + rnd() * 35; g.lineTo(cxp, cyp); }
      g.stroke();
    }
  });
  const asphaltRoughTex = makeTex(256, 256, (g, w, h) => {
    g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, w, h);
    [62, 194].forEach((gx) => {
      const grd = g.createLinearGradient(gx - 36, 0, gx + 36, 0);
      grd.addColorStop(0, 'rgba(115,115,115,0)');
      grd.addColorStop(0.5, 'rgba(95,95,95,0.72)');
      grd.addColorStop(1, 'rgba(115,115,115,0)');
      g.fillStyle = grd; g.fillRect(gx - 36, 0, 72, h);
    });
    for (let k = 0; k < 7000; k++) {
      const v = 165 + Math.floor(rnd() * 82);
      g.fillStyle = `rgba(${v},${v},${v},0.38)`;
      g.fillRect(rnd() * w, rnd() * h, 2, 2);
    }
  });
  const concreteTex = makeTex(256, 512, (g, w, h) => {
    g.fillStyle = '#7b7f84'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 10000; k++) {
      const v = 96 + Math.floor(rnd() * 54);
      g.fillStyle = `rgb(${v},${v + 1},${v + 2})`;
      g.fillRect(rnd() * w, rnd() * h, 2, 2);
    }
    // Brushed trowel lines & slab joints with damp grime seepage
    for (let k = 0; k < 420; k++) {
      g.fillStyle = 'rgba(255,255,255,0.05)';
      g.fillRect(rnd() * w, rnd() * h, 18 + rnd() * 30, 1);
    }
    for (let y = 0; y < h; y += 64) {
      g.fillStyle = '#34383d'; g.fillRect(0, y, w, 4);
      g.fillStyle = 'rgba(24,22,18,0.28)'; g.fillRect(0, y + 4, w, 10);
    }
    g.fillStyle = '#42464c'; g.fillRect(w / 2 - 2, 0, 4, h);
    // Rubber scrub marks in Karussell banking dish
    const dish = g.createLinearGradient(w * 0.18, 0, w * 0.78, 0);
    dish.addColorStop(0, 'rgba(16,18,22,0)');
    dish.addColorStop(0.5, 'rgba(16,18,22,0.32)');
    dish.addColorStop(1, 'rgba(16,18,22,0)');
    g.fillStyle = dish; g.fillRect(w * 0.18, 0, w * 0.6, h);
  });
  const vergeGrassTex = makeTex(512, 512, (g, w, h) => {
    g.fillStyle = '#223020'; g.fillRect(0, 0, w, h);
    // Damp soil & gravel shoulder near track edge
    const edgeGrad = g.createLinearGradient(0, 0, w, 0);
    edgeGrad.addColorStop(0, 'rgba(72,60,44,0.62)');
    edgeGrad.addColorStop(0.24, 'rgba(32,52,22,0.32)');
    edgeGrad.addColorStop(1, 'rgba(14,38,14,0.18)');
    g.fillStyle = edgeGrad; g.fillRect(0, 0, w, h);
    // Moss & soil organic patches
    for (let k = 0; k < 24; k++) {
      const px = rnd() * w, py = rnd() * h, pr = 24 + rnd() * 56;
      const mg = g.createRadialGradient(px, py, 4, px, py, pr);
      mg.addColorStop(0, rnd() < 0.6 ? 'rgba(14,44,14,0.42)' : 'rgba(54,48,30,0.32)');
      mg.addColorStop(1, 'rgba(14,44,14,0)');
      g.fillStyle = mg; g.fillRect(px - pr, py - pr, pr * 2, pr * 2);
    }
    // Directional grass blades & micro-turf
    for (let k = 0; k < 18000; k++) {
      const r = 24 + Math.floor(rnd() * 22);
      const gr = 36 + Math.floor(rnd() * 32);
      const b = 20 + Math.floor(rnd() * 16);
      g.fillStyle = `rgb(${r},${gr},${b})`;
      g.fillRect(rnd() * w, rnd() * h, 1.5, 3.5);
    }
    // Gravel pebbles & dry straw tufts
    for (let k = 0; k < 1800; k++) {
      g.fillStyle = rnd() < 0.45 ? 'rgba(98,86,62,0.48)' : 'rgba(20,42,14,0.55)';
      g.fillRect(rnd() * w, rnd() * h, 2, 2);
    }
  }, THREE.RepeatWrapping);
  const armcoTex = makeTex(256, 256, (g, w, h) => {
    // Corrugated W-beam galvanized steel shading
    const beam = g.createLinearGradient(0, 0, 0, h);
    beam.addColorStop(0.0, '#7d848c');
    beam.addColorStop(0.22, '#cfd5dc');
    beam.addColorStop(0.50, '#687078');
    beam.addColorStop(0.78, '#c6ccd4');
    beam.addColorStop(1.0, '#707780');
    g.fillStyle = beam; g.fillRect(0, 0, w, h);
    // Galvanized zinc spangle & brushed streaks + tire rub marks
    for (let k = 0; k < 1200; k++) {
      g.fillStyle = rnd() < 0.65 ? 'rgba(255,255,255,0.07)' : 'rgba(24,28,34,0.16)';
      g.fillRect(rnd() * w, rnd() * h, 12 + rnd() * 38, 2);
    }
    for (let k = 0; k < 8; k++) {
      g.fillStyle = 'rgba(18,20,24,0.22)';
      g.fillRect(rnd() * w, h * (0.2 + rnd() * 0.55), 18 + rnd() * 42, 4);
    }
    // Bolt heads + subtle rust drip every panel seam
    for (let x = 16; x < w; x += 64) {
      g.fillStyle = 'rgba(92,58,36,0.32)';
      g.fillRect(x, h * 0.22, 3, 18);
      g.fillRect(x, h * 0.78, 3, 16);
      g.fillStyle = '#424850';
      g.fillRect(x, h * 0.2, 4, 6);
      g.fillRect(x, h * 0.76, 4, 6);
    }
  }, THREE.RepeatWrapping);

  // ---- 6. Road, verge, kerbs, armco, skirts (strip geometry) ----
  const roadPos = [], roadUv = [], stripIdx = [];
  const vergeLPos = [], vergeRPos = [], vergeUv = [];
  const railL1 = [], railL2 = [], railR1 = [], railR2 = [], railUv = [];
  const skirtLPos = [], skirtRPos = [];
  const karuPos = [], karuUv = [], karuIdx = [];
  const kerbPos = [], kerbCol = [];
  const bridgePos = [], bridgeIdx = [];
  const RAIL_OFF = 2.4;   // armco distance from road edge (m)
  const RC = 9; // road vertices across the width (shows crown / bowl shape)
  const roadIdx = [];
  for (let j = 0; j <= N; j++) {
    const nd = NW(j);
    const hw = nd.w * 0.5;
    const P = (s, dy) => [nd.x + nd.nx * s, nd.y + nringCross(nd, s) + dy, nd.z + nd.nz * s];
    for (let c = 0; c < RC; c++) {
      const sOff = hw - (2 * hw * c) / (RC - 1);
      roadPos.push(...P(sOff, 0));
      roadUv.push(c / (RC - 1), nd.dist / 14);
    }
    vergeLPos.push(...P(hw + RAIL_OFF, -0.18), ...P(hw, -0.02));
    vergeRPos.push(...P(-hw, -0.02), ...P(-hw - RAIL_OFF, -0.18));
    vergeUv.push(1, nd.dist / 6, 0, nd.dist / 6);
    const rl = hw + RAIL_OFF, rr = -hw - RAIL_OFF;
    // 3-tier stacked galvanized Armco W-beam (0.18m..1.18m) matching real Nürburgring barriers
    railL1.push(...P(rl, 0.16), ...P(rl, 0.66)); railL2.push(...P(rl, 0.68), ...P(rl, 1.18));
    railR1.push(...P(rr, 0.66), ...P(rr, 0.16)); railR2.push(...P(rr, 1.18), ...P(rr, 0.68));
    railUv.push(nd.dist / 4, 0, nd.dist / 4, 1);
    skirtLPos.push(...P(hw + 10, -3.2), ...P(hw + RAIL_OFF, -0.2));
    skirtRPos.push(...P(-hw - RAIL_OFF, -0.2), ...P(-hw - 10, -3.2));
    if (j < N) {
      const b = j * 2;
      stripIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      const r = j * RC;
      for (let c = 0; c < RC - 1; c++) roadIdx.push(r + c, r + c + 1, r + RC + c, r + c + 1, r + RC + c + 1, r + RC + c);
    }
    // Concrete dish overlay (Karussell / Mini-Karussell) on the inside, following the bowl curve
    if (nd.karu && j < N) {
      const nb = NW(j + 1);
      const side = Math.sign(nd.bowl);
      const base = karuPos.length / 3;
      const KC = 6;
      [nd, nb].forEach((m) => {
        const mhw = m.w * 0.5;
        for (let c = 0; c < KC; c++) {
          const sOff = side * (mhw * 0.12 + (mhw * 0.88 * c) / (KC - 1));
          karuPos.push(m.x + m.nx * sOff, m.y + nringCross(m, sOff) + 0.025, m.z + m.nz * sOff);
          karuUv.push(c / (KC - 1), m.dist / 8);
        }
      });
      for (let c = 0; c < KC - 1; c++) karuIdx.push(base + c, base + c + 1, base + KC + c, base + c + 1, base + KC + c + 1, base + KC + c);
    }
    // Red/white kerbs: separate quads (crisp colours)
    if (nd.kerb !== 0 && j < N) {
      const nb = NW(j + 1);
      const side = nd.kerb;
      const red = Math.floor(nd.dist / 2.2) % 2 === 0;
      const col = red ? [0.56, 0.15, 0.14] : [0.74, 0.73, 0.70];
      const quad = [];
      [nd, nb].forEach((m) => {
        const mhw = m.w * 0.5;
        const L = (s, dy) => [m.x + m.nx * s, m.y + nringCross(m, s) + dy, m.z + m.nz * s];
        quad.push(L(side * (mhw - 0.25), 0.03), L(side * (mhw + 0.95), 0.06));
      });
      // two triangles
      [quad[0], quad[1], quad[2], quad[1], quad[3], quad[2]].forEach((v) => { kerbPos.push(...v); kerbCol.push(...col); });
    }
    // Concrete parapets on bridges
    if (nd.bridge && j < N) {
      const nb = NW(j + 1);
      [1, -1].forEach((side) => {
        const base = bridgePos.length / 3;
        [nd, nb].forEach((m) => {
          const s = side * (m.w * 0.5 + 1.2);
          bridgePos.push(m.x + m.nx * s, m.y - 0.2, m.z + m.nz * s, m.x + m.nx * s, m.y + 1.15, m.z + m.nz * s);
        });
        bridgeIdx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
      });
    }
  }
  const addMesh = (pos, idx, mat, uv = null, receive = false, colors = null) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    if (colors) g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    if (idx) g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = receive;
    nringWorldGroup.add(m);
    return m;
  };
  addMesh(roadPos, roadIdx, new THREE.MeshStandardMaterial({ name:'roadSkin',map: asphaltTex, bumpMap: asphaltBumpTex, bumpScale: 0.055, roughnessMap: asphaltRoughTex, roughness: 0.92, metalness: 0.05, side: THREE.DoubleSide }), roadUv, true);
  if (karuPos.length) addMesh(karuPos, karuIdx, new THREE.MeshStandardMaterial({ map: concreteTex, bumpMap: concreteTex, bumpScale: 0.045, roughness: 0.88, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }), karuUv, true);
  if (kerbPos.length) addMesh(kerbPos, null, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, side: THREE.DoubleSide }), null, true, kerbCol);
  const grassMat = new THREE.MeshStandardMaterial({ map: vergeGrassTex, bumpMap: vergeGrassTex, bumpScale: 0.04, roughness: 0.95, side: THREE.DoubleSide });
  addMesh(vergeLPos, stripIdx, grassMat, vergeUv, true);
  addMesh(vergeRPos, stripIdx, grassMat, vergeUv, true);
  const skirtMat = new THREE.MeshStandardMaterial({ map: vergeGrassTex, color: 0x6f9468, roughness: 0.97, side: THREE.DoubleSide });
  addMesh(skirtLPos, stripIdx, skirtMat, vergeUv, true);
  addMesh(skirtRPos, stripIdx, skirtMat, vergeUv, true);
  const armcoMat = new THREE.MeshStandardMaterial({ map: armcoTex, bumpMap: armcoTex, bumpScale: 0.03, color: 0xe6ebf0, roughness: 0.34, metalness: 0.68, side: THREE.DoubleSide });
  [railL1, railL2, railR1, railR2].forEach((r) => addMesh(r, stripIdx, armcoMat, railUv));

  // FIA Debris Catch Fence behind Armco (angled top overhang + chain-link mesh + posts, matching photo)
  {
    const fenceTex = makeTex(128, 128, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.strokeStyle = 'rgba(42,48,56,0.72)';
      g.lineWidth = 1.6;
      for (let x = -h; x < w + h; x += 10) {
        g.beginPath(); g.moveTo(x, 0); g.lineTo(x + h, h); g.stroke();
        g.beginPath(); g.moveTo(x + h, 0); g.lineTo(x, h); g.stroke();
      }
      g.strokeStyle = 'rgba(180,190,200,0.55)';
      g.lineWidth = 2.0;
      g.beginPath(); g.moveTo(0, 3); g.lineTo(w, 3); g.moveTo(0, h - 3); g.lineTo(w, h - 3); g.stroke();
    }, THREE.RepeatWrapping);
    const fLVert = [], fLAng = [], fRVert = [], fRAng = [], fUv = [], fIdx = [];
    for (let j = 0; j <= N; j++) {
      const nd = NW(j);
      const hw = nd.w * 0.5;
      const fl = hw + RAIL_OFF + 0.35, fr = -hw - RAIL_OFF - 0.35;
      const flIn = hw + RAIL_OFF - 0.35, frIn = -hw - RAIL_OFF + 0.35;
      const P = (s, dy) => [nd.x + nd.nx * s, nd.y + nringCross(nd, s) + dy, nd.z + nd.nz * s];
      fLVert.push(...P(fl, 1.15), ...P(fl, 2.85));
      fLAng.push(...P(fl, 2.85), ...P(flIn, 3.55));
      fRVert.push(...P(fr, 2.85), ...P(fr, 1.15));
      fRAng.push(...P(frIn, 3.55), ...P(fr, 2.85));
      fUv.push(nd.dist / 3.0, 0, nd.dist / 3.0, 1);
      if (j < N) { const b = j * 2; fIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
    }
    const fenceMat = new THREE.MeshLambertMaterial({ map: fenceTex, alphaTest: 0.32, transparent: false, side: THREE.DoubleSide });
    [fLVert, fLAng, fRVert, fRAng].forEach((arr) => addMesh(arr, fIdx, fenceMat, fUv));

    // Galvanized vertical + angled catch-fence posts every 8m
    const fPostMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });
    const fPostStep = 4; // every 8m
    const fCnt = Math.floor(N / fPostStep) * 2;
    const vPosts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.055, 2.95, 6), fPostMat, fCnt);
    const aPosts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.04, 0.045, 1.02, 6), fPostMat, fCnt);
    const dm = new THREE.Object3D();
    let fk = 0;
    for (let j = 0; j < N && fk < fCnt; j += fPostStep) {
      const nd = nringNodes[j];
      const yawP = Math.atan2(nd.tx, nd.tz);
      [1, -1].forEach((side) => {
        const s = side * (nd.w * 0.5 + RAIL_OFF + 0.35);
        const by = nd.y + nringCross(nd, s);
        dm.position.set(nd.x + nd.nx * s, by + 1.45, nd.z + nd.nz * s);
        dm.rotation.set(0, yawP, 0);
        dm.updateMatrix();
        vPosts.setMatrixAt(fk, dm.matrix);

        const sMid = side * (nd.w * 0.5 + RAIL_OFF);
        dm.position.set(nd.x + nd.nx * sMid, by + 3.20, nd.z + nd.nz * sMid);
        dm.rotation.set(0, yawP, side * 0.78);
        dm.updateMatrix();
        aPosts.setMatrixAt(fk, dm.matrix);
        fk++;
      });
    }
    vPosts.count = fk; aPosts.count = fk;
    nringWorldGroup.add(vPosts, aPosts);
  }
  if (bridgePos.length) addMesh(bridgePos, bridgeIdx, new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.9, side: THREE.DoubleSide }));

  // Armco posts (instanced, every 4 m on both sides)
  {
    const postGeo = new THREE.BoxGeometry(0.12, 1.1, 0.12);
    const cnt = Math.floor(N / 2) * 2;
    const posts = new THREE.InstancedMesh(postGeo, new THREE.MeshLambertMaterial({ color: 0x8a9096 }), cnt);
    const dm = new THREE.Object3D();
    let k = 0;
    for (let j = 0; j < N && k < cnt; j += 2) {
      const nd = nringNodes[j];
      [1, -1].forEach((side) => {
        const s = side * (nd.w * 0.5 + RAIL_OFF + 0.12);
        dm.position.set(nd.x + nd.nx * s, nd.y + nringCross(nd, s) + 0.45, nd.z + nd.nz * s);
        dm.rotation.set(0, Math.atan2(nd.tx, nd.tz), 0);
        dm.updateMatrix();
        posts.setMatrixAt(k++, dm.matrix);
      });
    }
    posts.count = k;
    nringWorldGroup.add(posts);
  }

  // ---- 7. Terrain heightfield (Eifel hills): IDW far field + hard clamp below road within 38 m ----
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const nd of nringNodes) { minX = Math.min(minX, nd.x); maxX = Math.max(maxX, nd.x); minZ = Math.min(minZ, nd.z); maxZ = Math.max(maxZ, nd.z); }
  const MARGIN = 320, TC = 20;
  const tx0 = Math.floor((minX - MARGIN) / TC) * TC, tz0 = Math.floor((minZ - MARGIN) / TC) * TC;
  const TW = Math.ceil((maxX + MARGIN - tx0) / TC) + 1, TH = Math.ceil((maxZ + MARGIN - tz0) / TC) + 1;
  // coarse far field (80 m) by IDW over decimated nodes
  const CC = 80, CW = Math.ceil((TW * TC) / CC) + 2, CH = Math.ceil((TH * TC) / CC) + 2;
  const coarse = new Float32Array(CW * CH);
  const dec = [];
  for (let j = 0; j < N; j += 12) dec.push(nringNodes[j]);
  for (let gz = 0; gz < CH; gz++) for (let gx = 0; gx < CW; gx++) {
    const px = tx0 + gx * CC, pz = tz0 + gz * CC;
    let ws = 0, ys = 0;
    for (let q = 0; q < dec.length; q++) {
      const d2 = (px - dec[q].x) ** 2 + (pz - dec[q].z) ** 2 + 400;
      const wgt = 1 / (d2 * d2);
      ws += wgt; ys += wgt * dec[q].y;
    }
    coarse[gz * CW + gx] = ys / ws;
  }
  const sampleCoarse = (px, pz) => {
    const fx = (px - tx0) / CC, fz = (pz - tz0) / CC;
    const ix = Math.max(0, Math.min(CW - 2, Math.floor(fx))), iz = Math.max(0, Math.min(CH - 2, Math.floor(fz)));
    const ux = fx - ix, uz = fz - iz;
    const a = coarse[iz * CW + ix], b = coarse[iz * CW + ix + 1], c = coarse[(iz + 1) * CW + ix], d = coarse[(iz + 1) * CW + ix + 1];
    return (a * (1 - ux) + b * ux) * (1 - uz) + (c * (1 - ux) + d * ux) * uz;
  };
  const hf = new Float32Array(TW * TH);
  for (let gz = 0; gz < TH; gz++) for (let gx = 0; gx < TW; gx++) {
    const px = tx0 + gx * TC, pz = tz0 + gz * TC;
    const ridge = Math.abs(Math.sin(px * 0.0016 + 0.7) * Math.cos(pz * 0.0014 - 0.4));
    const hills = Math.sin(px * 0.0021 + 1.3) * Math.cos(pz * 0.0017) * 28 + ridge * 34 + Math.sin(px * 0.0063 + pz * 0.0041) * 8;
    hf[gz * TW + gx] = sampleCoarse(px, pz) + hills + 6;
  }
  // Stamp road clearance: cap = y_node - 1.5 + 0.45 * max(0, d - 38)
  const STAMP_R = 110, CLR = 38;
  const rCells = Math.ceil(STAMP_R / TC);
  for (let j = 0; j < N; j++) {
    const nd = nringNodes[j];
    const gcx = Math.round((nd.x - tx0) / TC), gcz = Math.round((nd.z - tz0) / TC);
    for (let oz = -rCells; oz <= rCells; oz++) {
      const gz = gcz + oz; if (gz < 0 || gz >= TH) continue;
      for (let ox = -rCells; ox <= rCells; ox++) {
        const gx = gcx + ox; if (gx < 0 || gx >= TW) continue;
        const px = tx0 + gx * TC, pz = tz0 + gz * TC;
        const d = Math.hypot(px - nd.x, pz - nd.z);
        if (d > STAMP_R) continue;
        const cap = nd.y - 1.9 + 0.45 * Math.max(0, d - CLR);
        const id = gz * TW + gx;
        if (hf[id] > cap) hf[id] = cap;
      }
    }
  }
  const sampleHF = (px, pz) => {
    const fx = (px - tx0) / TC, fz = (pz - tz0) / TC;
    const ix = Math.max(0, Math.min(TW - 2, Math.floor(fx))), iz = Math.max(0, Math.min(TH - 2, Math.floor(fz)));
    const ux = fx - ix, uz = fz - iz;
    const a = hf[iz * TW + ix], b = hf[iz * TW + ix + 1], c = hf[(iz + 1) * TW + ix], d = hf[(iz + 1) * TW + ix + 1];
    return (a * (1 - ux) + b * ux) * (1 - uz) + (c * (1 - ux) + d * ux) * uz;
  };
  {
    const tPos = new Float32Array(TW * TH * 3), tCol = new Float32Array(TW * TH * 3);
    for (let gz = 0; gz < TH; gz++) for (let gx = 0; gx < TW; gx++) {
      const id = gz * TW + gx, px = tx0 + gx * TC, pz = tz0 + gz * TC;
      tPos[id * 3] = px; tPos[id * 3 + 1] = hf[id]; tPos[id * 3 + 2] = pz;
      const v = 0.78 + 0.22 * Math.sin(px * 0.013 + pz * 0.009) * Math.cos(pz * 0.021);
      const elevTint = Math.max(0, Math.min(1, (hf[id] + 40) / 180));
      tCol[id * 3] = (0.10 + 0.035 * elevTint) * v; tCol[id * 3 + 1] = (0.16 + 0.045 * elevTint) * v; tCol[id * 3 + 2] = (0.085 + 0.025 * elevTint) * v;
    }
    const tIdx = new Uint32Array((TW - 1) * (TH - 1) * 6);
    let q = 0;
    for (let gz = 0; gz < TH - 1; gz++) for (let gx = 0; gx < TW - 1; gx++) {
      const a = gz * TW + gx, b = a + 1, c = a + TW, d = c + 1;
      tIdx[q++] = a; tIdx[q++] = c; tIdx[q++] = b; tIdx[q++] = b; tIdx[q++] = c; tIdx[q++] = d;
    }
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(tPos, 3));
    tg.setAttribute('color', new THREE.BufferAttribute(tCol, 3));
    tg.setIndex(new THREE.BufferAttribute(tIdx, 1));
    tg.computeVertexNormals();
    const terrain = new THREE.Mesh(tg, new THREE.MeshLambertMaterial({ vertexColors: true }));
    terrain.receiveShadow = false;
    nringWorldGroup.add(terrain);
  }

  // ---- 8. Eifel Mountains, Castle, Dense Forest & Trackside Props (strictly zero road clipping) ----
  {
    const dm = new THREE.Object3D();
    // 8A. Distant Eifel Mountain Peaks (base radius 55..85m, guaranteed >= baseR + 55m from ANY road node!)
    const mtns = [];
    for (let t = 0; t < 800 && mtns.length < 75; t++) {
      const nd = nringNodes[Math.floor(rnd() * N)];
      const side = rnd() < 0.5 ? 1 : -1;
      const rBase = 48 + rnd() * 32;
      const off = side * (rBase + 115 + rnd() * 220);
      const px = nd.x + nd.nx * off + (rnd() - 0.5) * 50;
      const pz = nd.z + nd.nz * off + (rnd() - 0.5) * 50;
      // Full-track exact clearance check (never relies on local hash radius!)
      let minD2 = Infinity;
      for (let q = 0; q < N; q += 4) {
        const dx = px - nringNodes[q].x, dz = pz - nringNodes[q].z;
        const d2 = dx * dx + dz * dz;
        if (d2 < minD2) minD2 = d2;
      }
      const reqDist = rBase + 90;
      if (minD2 < reqDist * reqDist) continue;
      const py = sampleHF(px, pz);
      const hPeak = 46 + rnd() * 64;
      mtns.push({ x: px, y: py - 14, z: pz, r: rBase, h: hPeak, rot: rnd() * Math.PI });
    }
    if (mtns.length > 0) {
      const mtnMesh = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 7), new THREE.MeshLambertMaterial({ color: 0x1a261b }), mtns.length);
      mtns.forEach((m, k) => {
        dm.position.set(m.x, m.y + m.h * 0.5, m.z);
        dm.scale.set(m.r, m.h, m.r * (0.85 + (k % 3) * 0.12));
        dm.rotation.set(0, m.rot, 0);
        dm.updateMatrix();
        mtnMesh.setMatrixAt(k, dm.matrix);
      });
      nringWorldGroup.add(mtnMesh);
      // Nürburg Castle Silhouette perched on the highest placed Eifel peak
      let bestM = mtns[0];
      for (const m of mtns) if (m.y + m.h > bestM.y + bestM.h) bestM = m;
      const castle = new THREE.Group();
      castle.position.set(bestM.x, bestM.y + bestM.h - 4, bestM.z);
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0x5c5852, roughness: 0.92 });
      const keep = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 6.5, 22, 8), stoneMat);
      keep.position.y = 11;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(22, 9, 18), stoneMat);
      wall.position.set(4, 4.5, 2);
      castle.add(keep, wall);
      nringWorldGroup.add(castle);
    }

    // 8B. Dense Eifel Forest (5,400 trees, guaranteed >= 8.5m outside Armco on ALL track segments)
    const spr = [], brd = [];
    const want = 5400;
    for (let t = 0; t < want * 3 && spr.length + brd.length < want; t++) {
      const nd = nringNodes[Math.floor(rnd() * N)];
      const side = rnd() < 0.5 ? 1 : -1;
      const off = side * (nd.w * 0.5 + 10.5 + Math.pow(rnd(), 1.55) * 145);
      const px = nd.x + nd.nx * off + (rnd() - 0.5) * 14, pz = nd.z + nd.nz * off + (rnd() - 0.5) * 14;
      const nr = nearestRoad(px, pz);
      if (nr.i >= 0 && nr.d < nringNodes[nr.i].w * 0.5 + RAIL_OFF + 8.5) continue;
      const py = sampleHF(px, pz);
      const sc = 1.0 + rnd() * 0.95;
      (rnd() < 0.72 ? spr : brd).push({ x: px, y: py, z: pz, sc });
    }
    const sprMesh = treeStand(8,16,spr.length);
    const tmpCol = new THREE.Color();
    spr.forEach((p, k) => {
      dm.position.set(p.x, p.y + 7.5 * p.sc - 0.5, p.z); dm.scale.set(p.sc, p.sc, p.sc); dm.rotation.set(0, 0, 0); dm.updateMatrix();
      sprMesh.setMatrixAt(k, dm.matrix);
      tmpCol.setScalar(.55+(k%6)*.08);
      sprMesh.setColorAt(k, tmpCol);
    });
    if (sprMesh.instanceColor) sprMesh.instanceColor.needsUpdate = true;
    nringWorldGroup.add(sprMesh);
    const brdMesh = treeStand(11,13,brd.length,true);
    brd.forEach((p, k) => {
      dm.position.set(p.x, p.y + 5.5 * p.sc, p.z); dm.scale.set(p.sc, p.sc * 1.15, p.sc); dm.updateMatrix();
      brdMesh.setMatrixAt(k, dm.matrix);
      tmpCol.setScalar(.55+(k%6)*.08);
      brdMesh.setColorAt(k, tmpCol);
    });
    if (brdMesh.instanceColor) brdMesh.instanceColor.needsUpdate = true;
    nringWorldGroup.add(brdMesh);

    // 8C. Trackside Marshal Posts & Corner Tire Barriers (strictly outside Armco & verified via nearestRoad)
    const hutMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.78 });
    const hutRoofMat = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.7 });
    const hutStep = Math.max(120, Math.floor(N / 16));
    for (let j = 140; j < N - 80; j += hutStep) {
      const nd = NW(j);
      const side = (j / hutStep) % 2 === 0 ? 1 : -1;
      const s = side * (nd.w * 0.5 + RAIL_OFF + 4.2);
      const px = nd.x + nd.nx * s, pz = nd.z + nd.nz * s;
      const nr = nearestRoad(px, pz);
      if (nr.i >= 0 && nr.d < nringNodes[nr.i].w * 0.5 + RAIL_OFF + 3.2) continue;
      const py = nd.y + nringCross(nd, s);
      const hut = new THREE.Group();
      hut.position.set(px, py, pz);
      hut.rotation.y = Math.atan2(nd.tx, nd.tz);
      const box = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 2.4), hutMat);
      box.position.y = 1.1;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.25, 2.7), hutRoofMat);
      roof.position.y = 2.3;
      hut.add(box, roof);
      nringWorldGroup.add(hut);
    }

    const tireWMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.85 });
    const tireRMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.85 });
    for (let j = 60; j < N - 40; j += 28) {
      const nd = NW(j);
      if (Math.abs(nd.kap) < 0.011) continue;
      const side = nd.kap > 0 ? -1 : 1; // outside of corner
      const s = side * (nd.w * 0.5 + RAIL_OFF + 1.4);
      const px = nd.x + nd.nx * s, pz = nd.z + nd.nz * s;
      const nr = nearestRoad(px, pz);
      if (nr.i >= 0 && nr.d < nringNodes[nr.i].w * 0.5 + RAIL_OFF + 1.0) continue;
      const py = nd.y + nringCross(nd, s);
      const stack = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 3.2), (j % 56 === 0) ? tireRMat : tireWMat);
      stack.position.set(px, py + 0.45, pz);
      stack.rotation.y = Math.atan2(nd.tx, nd.tz);
      nringWorldGroup.add(stack);
    }
  }

  // ---- 9. Signage: corner names, km boards, T13 start/finish ----
  const labelTex = (text, bg, fg, w = 256, h = 64, font = 'bold 30px sans-serif') => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = fg; g.lineWidth = 4; g.strokeRect(3, 3, w - 6, h - 6);
    g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 1, w - 16);
    return new THREE.CanvasTexture(c);
  };
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.7 });
  const placeBoard = (j, side, tex, bw, bh, hgt) => {
    const nd = NW(j);
    const s = side * (nd.w * 0.5 + RAIL_OFF + 1.4);
    const px = nd.x + nd.nx * s, pz = nd.z + nd.nz * s, py = nd.y + nringCross(nd, s);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
    board.position.set(px, py + hgt, pz);
    board.rotation.y = Math.atan2(nd.tx, nd.tz) + Math.PI; // face oncoming driver
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, hgt, 6), poleMat);
    pole.position.set(px, py + hgt * 0.5 - bh * 0.5, pz);
    nringWorldGroup.add(board, pole);
  };
  D.sectors.forEach(([ci, name]) => {
    const j = ci * SUB;
    const nd = NW(j + 15);
    const side = nd.kap > 0 ? -1 : 1; // outside of the coming bend
    placeBoard(j + 15, side, labelTex(name, '#0f172a', '#f8fafc'), 3.6, 0.9, 2.6);
  });
  for (let km = 1; km <= 20; km++) {
    let j = 0;
    while (j < N - 1 && nringNodes[j].dist < km * 1000) j++;
    placeBoard(j, 1, labelTex(String(km), '#f8fafc', '#111827', 64, 64, 'bold 40px sans-serif'), 0.8, 0.8, 1.4);
  }
  {
    const n0 = nringNodes[0];
    const yaw = Math.atan2(n0.tx, n0.tz);
    // start/finish line
    const line = new THREE.Mesh(new THREE.PlaneGeometry(n0.w, 0.6), new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
    line.rotation.set(-Math.PI / 2, 0, yaw);
    line.position.set(n0.x, n0.y + 0.03, n0.z);
    nringWorldGroup.add(line);
    // gantry
    const gantry = new THREE.Group();
    gantry.position.set(n0.x, n0.y, n0.z);
    gantry.rotation.y = yaw;
    const steel = new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.6, roughness: 0.4 });
    const span = n0.w + 2 * RAIL_OFF + 2;
    [-1, 1].forEach((s) => { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.5, 7, 0.5), steel); leg.position.set(s * span / 2, 3.5, 0); leg.castShadow = true; gantry.add(leg); });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(span, 1.6, 0.6), steel);
    beam.position.y = 7.4; beam.castShadow = true; gantry.add(beam);
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(span - 1, 1.3), new THREE.MeshBasicMaterial({ map: labelTex('NYÜRÜNYÜRÜRING  •  T-13', '#065f46', '#f8fafc', 512, 64, 'bold 34px sans-serif'), side: THREE.DoubleSide }));
    banner.position.set(0, 7.4, -0.32); banner.rotation.y = Math.PI; gantry.add(banner);
    nringWorldGroup.add(gantry);
    // T13 grandstand (set safely 11.5m behind left armco so steps & roof never clip the course!)
    const stand = new THREE.Group();
    stand.position.set(n0.x + n0.nx * (n0.w * 0.5 + RAIL_OFF + 11.5), n0.y, n0.z + n0.nz * (n0.w * 0.5 + RAIL_OFF + 11.5));
    stand.rotation.y = yaw;
    const standMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.8 });
    for (let r = 0; r < 6; r++) { const step = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.6, 44), standMat); step.position.set(-r * 1.9, 0.3 + r * 0.6, 0); stand.add(step); }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(12, 0.3, 46), new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.6 }));
    roof.position.set(-5.2, 7.2, 0); stand.add(roof);
    nringWorldGroup.add(stand);
  }
  // 9B. Iconic Straight Overpass Bridges (Antoniusbuche / Pflanzgarten / Doettinger Hoehe)
  [
    { j: Math.min(N - 20, Math.floor(N * 0.06)), text: 'UMOU Racing  •  NYÜRÜ', bg: '#78350f', fg: '#fef3c7' },
    { j: Math.min(N - 20, Math.floor(N * 0.54)), text: 'NIGHT FOREST  •  20.75KM', bg: '#1e293b', fg: '#e2e8f0' },
    { j: Math.min(N - 20, Math.floor(N * 0.88)), text: 'DOKKAN STRAIGHT  •  FULL THROTTLE', bg: '#1e3a8a', fg: '#f8fafc' }
  ].forEach((b) => {
    const nd = NW(b.j);
    const yaw = Math.atan2(nd.tx, nd.tz);
    const span = nd.w + 2 * RAIL_OFF + 4.4;
    const br = new THREE.Group();
    br.position.set(nd.x, nd.y, nd.z);
    br.rotation.y = yaw;
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.4 });
    [-1, 1].forEach((s) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.65, 7.2, 0.65), steelMat);
      leg.position.set(s * span * 0.5, 3.6, 0);
      br.add(leg);
    });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(span + 0.8, 1.5, 1.1), steelMat);
    deck.position.y = 7.2;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(span - 1.2, 1.25), new THREE.MeshBasicMaterial({ map: labelTex(b.text, b.bg, b.fg, 512, 64, 'bold 30px sans-serif'), side: THREE.DoubleSide }));
    sign.position.set(0, 7.2, -0.57); sign.rotation.y = Math.PI;
    const signBack = sign.clone();
    signBack.position.z = 0.57; signBack.rotation.y = 0;
    br.add(deck, sign, signBack);
    nringWorldGroup.add(br);
  });

  // ---- 10. Minimap ----
  const mmC = document.getElementById('nring-minimap');
  if (mmC) {
    const W = mmC.width, H = mmC.height, pad = 6;
    const sc = Math.min((W - pad * 2) / (maxX - minX), (H - pad * 2) / (maxZ - minZ));
    const ox = pad + ((W - pad * 2) - (maxX - minX) * sc) / 2 - minX * sc;
    const oz = pad + ((H - pad * 2) - (maxZ - minZ) * sc) / 2 - minZ * sc;
    window.__nringMM = { sc, ox, oz };
    const g = mmC.getContext('2d');
    g.clearRect(0, 0, W, H);
    g.strokeStyle = '#94a3b8'; g.lineWidth = 2.2; g.beginPath();
    for (let j = 0; j <= N; j += 8) { const nd = NW(j); const mx = nd.x * sc + ox, my = nd.z * sc + oz; if (j === 0) g.moveTo(mx, my); else g.lineTo(mx, my); }
    g.closePath(); g.stroke();
    g.fillStyle = '#f8fafc'; g.fillRect(nringNodes[0].x * sc + ox - 2, nringNodes[0].z * sc + oz - 2, 4, 4);
    window.__nringMinimapBase = g.getImageData(0, 0, W, H);
  }

  freezeStaticGroup(nringWorldGroup);
  // ---- 11. AI Optimal Out-In-Out Racing Line & Crest-Aware Speed Profile ----
  nringAiIdealOffset = new Float32Array(N);
  nringAiMaxSpeed = new Float32Array(N);
  const rawIdeal = new Float32Array(N);
  for (let j = 0; j < N; j++) {
    let sk = 0;
    for (let k = -5; k <= 5; k++) sk += NW(j + k).kap;
    sk /= 11;
    let skAhead = 0;
    for (let k = 12; k <= 28; k += 2) skAhead += NW(j + k).kap;
    skAhead /= 9;
    let skBehind = 0;
    for (let k = -24; k <= -10; k += 2) skBehind += NW(j + k).kap;
    skBehind /= 8;

    const nd = nringNodes[j];
    const safeHalf = Math.max(1.8, nd.w * 0.5 - 1.55);
    const apexAmt = Math.max(-1, Math.min(1, sk * 95));
    const straightWeight = Math.max(0, 1.0 - Math.min(1, Math.abs(sk) * 140));
    const entrySwing = -Math.max(-1, Math.min(1, skAhead * 85)) * 0.78 * straightWeight;
    const exitUnwind = -Math.max(-1, Math.min(1, skBehind * 75)) * 0.65 * straightWeight;
    rawIdeal[j] = Math.max(-1, Math.min(1, apexAmt + entrySwing + exitUnwind)) * safeHalf * .68;

    const absKap = Math.max(0.0005, Math.abs(sk));
    const bankBonus = 1.0 + Math.min(0.24, Math.abs(nd.e) * 1.45);
    const kVert = (NW(j - 4).y - 2 * nd.y + NW(j + 4).y) / 64.0;
    const crestUnload = kVert < 0 ? Math.max(0.72, 1.0 + kVert * 38.0) : Math.min(1.12, 1.0 + kVert * 16.0);
    const muAi = .92 * crestUnload;
    const vCorner = Math.sqrt((muAi * 9.81 * bankBonus) / absKap);
    nringAiMaxSpeed[j] = Math.min(76.0, Math.max(14.5, vCorner));
  }
  // 2-pass Gaussian-like smoothing on racing line so Out-In-Out transitions flow cleanly
  for (let pass = 0; pass < 2; pass++) {
    const srcArr = pass === 0 ? rawIdeal : nringAiIdealOffset;
    const dstArr = pass === 0 ? nringAiIdealOffset : rawIdeal;
    for (let j = 0; j < N; j++) {
      let sum = 0;
      for (let k = -6; k <= 6; k++) sum += srcArr[((j + k) % N + N) % N];
      dstArr[j] = sum / 13;
    }
    if (pass === 1) nringAiIdealOffset.set(rawIdeal);
  }
  // Backwards braking & speed-dependent acceleration pass
  for (let pass = 0; pass < 3; pass++) {
    for (let j = N - 1; j >= 0; j--) {
      const nxt = (j + 1) % N;
      const nd = nringNodes[j], ndNxt = nringNodes[nxt];
      const grade = (ndNxt.y - nd.y) / NRING_SPACING;
      const effBrake = Math.max(5.2, 7.6 + grade * 9.81);
      const vAllow = Math.sqrt(nringAiMaxSpeed[nxt] * nringAiMaxSpeed[nxt] + 2 * effBrake * NRING_SPACING);
      if (nringAiMaxSpeed[j] > vAllow) nringAiMaxSpeed[j] = vAllow;
    }
    for (let j = 0; j < N; j++) {
      const nxt = (j + 1) % N;
      const aMax = Math.max(2.8, 8.6 - nringAiMaxSpeed[j] * 0.072);
      const vAcc = Math.sqrt(nringAiMaxSpeed[j] * nringAiMaxSpeed[j] + 2 * aMax * NRING_SPACING);
      if (nringAiMaxSpeed[nxt] > vAcc) nringAiMaxSpeed[nxt] = vAcc;
    }
  }
  initNringRacingLine();
}

// Dynamic Speed-Aware Racing Line Ribbon (GT7 / Forza Horizon Style)
const NRING_RL_SEGS = 140; // 280m lookahead
let nringRacingLineMesh = null;
let nringRacingLinePos = null;
let nringRacingLineCol = null;
let nringRacingLineTex = null;
let nringRacingLineEnabled = UmouSettings.get('racingLine', true) !== false;
let nringRlLastIdx = -999;

function initNringRacingLine() {
  if (nringRacingLineMesh) {
    nringWorldGroup.remove(nringRacingLineMesh);
    nringRacingLineMesh.geometry.dispose();
    nringRacingLineMesh.material.dispose();
    nringRacingLineMesh = null;
  }
  if (!nringNodes.length || !nringAiIdealOffset || !nringAiMaxSpeed) return;
  const vCount = (NRING_RL_SEGS + 1) * 2;
  nringRacingLinePos = new Float32Array(vCount * 3);
  nringRacingLineCol = new Float32Array(vCount * 3);
  const uvArr = new Float32Array(vCount * 2);
  const idxArr = new Uint16Array(NRING_RL_SEGS * 6);
  for (let k = 0; k <= NRING_RL_SEGS; k++) {
    uvArr[k * 4 + 0] = 0; uvArr[k * 4 + 1] = k * 0.5;
    uvArr[k * 4 + 2] = 1; uvArr[k * 4 + 3] = k * 0.5;
    if (k < NRING_RL_SEGS) {
      const b = k * 2, o = k * 6;
      idxArr[o + 0] = b; idxArr[o + 1] = b + 2; idxArr[o + 2] = b + 1;
      idxArr[o + 3] = b + 1; idxArr[o + 4] = b + 2; idxArr[o + 5] = b + 3;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(nringRacingLinePos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(nringRacingLineCol, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  geo.setIndex(new THREE.BufferAttribute(idxArr, 1));

  if (!nringRacingLineTex) {
    const cv = document.createElement('canvas');
    cv.width = 64; cv.height = 128;
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, 64, 128);
    // Crisp side borders + directional forward chevron (GT7 / Forza style)
    // Soft continuous ribbon base + gentle directional chevrons (no high-contrast shimmer)
    ctx.fillStyle = 'rgba(255,255,255,0.42)';
    ctx.fillRect(10, 0, 44, 128);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(6, 0, 4, 128);
    ctx.fillRect(54, 0, 4, 128);
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.beginPath();
    ctx.moveTo(32, 26);
    ctx.lineTo(50, 68);
    ctx.lineTo(50, 88);
    ctx.lineTo(32, 48);
    ctx.lineTo(14, 88);
    ctx.lineTo(14, 68);
    ctx.closePath();
    ctx.fill();
    nringRacingLineTex = new THREE.CanvasTexture(cv);
    nringRacingLineTex.wrapS = THREE.ClampToEdgeWrapping;
    nringRacingLineTex.wrapT = THREE.RepeatWrapping;
    nringRacingLineTex.anisotropy = 4;
  }
  const mat = new THREE.MeshBasicMaterial({
    map: nringRacingLineTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.74,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
    side: THREE.DoubleSide
  });
  nringRacingLineMesh = new THREE.Mesh(geo, mat);
  nringRacingLineMesh.frustumCulled = false;
  nringRacingLineMesh.renderOrder = 3;
  nringWorldGroup.add(nringRacingLineMesh);
  nringRlLastIdx = -999;
}

let nringRlSmoothSpeed = 0;
function updateNringRacingLine(nowMs, dt) {
  const rlDt = (dt > 0 && dt < 0.25) ? dt : (1 / 60);
  if (!nringRacingLineMesh) return;
  const show = activeWorld === 'nring' && nringBuilt && nringRacingLineEnabled && !spectateMode && nringNodes.length > 0 && nringAiIdealOffset && nringAiMaxSpeed;
  nringRacingLineMesh.visible = show;
  if (!show) return;

  const N = nringNodes.length;
  const baseIdx = ((nringClosestIdx - 2) % N + N) % N;
  const vRaw = Math.hypot(state.vx, state.vz);
  nringRlSmoothSpeed += (vRaw - nringRlSmoothSpeed) * (1 - Math.exp(-10.46 * rlDt));
  const vPlayer = nringRlSmoothSpeed;
  const halfW = 0.56;
  const pos = nringRacingLinePos;
  const col = nringRacingLineCol;
  const geo = nringRacingLineMesh.geometry;
  const needPos = baseIdx !== nringRlLastIdx;

  // Gentle, non-strobing chevron drift
  if (nringRacingLineTex) {
    nringRacingLineTex.offset.y = -((nowMs * 0.00075) % 1);
  }

  for (let k = 0; k <= NRING_RL_SEGS; k++) {
    const j = (baseIdx + k) % N;
    const nd = nringNodes[j];
    if (needPos) {
      const lat = nringAiIdealOffset[j];
      const latL = lat - halfW;
      const latR = lat + halfW;
      const yL = nd.y + nringCross(nd, latL) + 0.105;
      const yR = nd.y + nringCross(nd, latR) + 0.105;
      const pOff = k * 6;
      pos[pOff + 0] = nd.x + nd.nx * latL;
      pos[pOff + 1] = yL;
      pos[pOff + 2] = nd.z + nd.nz * latL;
      pos[pOff + 3] = nd.x + nd.nx * latR;
      pos[pOff + 4] = yR;
      pos[pOff + 5] = nd.z + nd.nz * latR;
    }

    // Smooth, flicker-free speed-aware braking color (Green -> Yellow -> Red)
    const vMax = nringAiMaxSpeed[j];
    const jFwd = (j + 4) % N;
    const dv = nringAiMaxSpeed[jFwd] - vMax;
    const exitBlend = dv > 0.2 ? Math.min(1, (dv - 0.2) / 1.2) : 0;
    const excess = vPlayer - vMax;

    let heat = 0;
    if (excess > -4.0) {
      const rawHeat = Math.min(1.0, (excess + 4.0) / 11.5);
      heat = rawHeat * (1.0 - exitBlend * 0.68);
    }

    let r, g, b;
    if (heat <= 0.5) {
      const t = heat * 2.0;
      r = 0.12 + (0.96 - 0.12) * t;
      g = 0.88 + (0.80 - 0.88) * t;
      b = 0.42 + (0.10 - 0.42) * t;
    } else {
      const t = (heat - 0.5) * 2.0;
      r = 0.96 + (0.98 - 0.96) * t;
      g = 0.80 + (0.14 - 0.80) * t;
      b = 0.10 + (0.12 - 0.10) * t;
    }
    // Smooth tip fade at far horizon (k > NRING_RL_SEGS - 12)
    if (k > NRING_RL_SEGS - 12) {
      const fade = (NRING_RL_SEGS - k) / 12;
      r *= fade; g *= fade; b *= fade;
    }
    const cOff = k * 6;
    col[cOff + 0] = r; col[cOff + 1] = g; col[cOff + 2] = b;
    col[cOff + 3] = r; col[cOff + 4] = g; col[cOff + 5] = b;
  }
  if (needPos) {
    geo.attributes.position.needsUpdate = true;
    nringRlLastIdx = baseIdx;
  }
  geo.attributes.color.needsUpdate = true;
}

