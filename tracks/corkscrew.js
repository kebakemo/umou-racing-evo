'use strict';
// ============================================================
// 2C-2. CORKSCREW GP CIRCUIT (GT2 Laguna Seca-Inspired 3.60km Closed Loop, 11 Turns, 55m Elev, -18% Corkscrew)
// ============================================================
const corkscrewNodes = [];
let corkscrewClosestIdx = 0;
let corkscrewBuilt = false;

function buildCorkscrewWorld() {
  if (corkscrewBuilt) return;
  corkscrewBuilt = true;
  corkscrewNodes.length = 0;

  // 27 periodic Catmull-Rom control points (x, z, y, w, bank) scaled 1.04x -> 3,600m closed loop
  const sc = 1.04;
  const ctrl = [
    [ 180*sc,  -40*sc,  3.5, 14.5,  0.00], // 0: Start/Finish line
    [ 165*sc,  140*sc,  5.5, 14.5,  0.00], // 1: Main straight mid
    [ 115*sc,  310*sc,  7.8, 14.5,  0.02], // 2: T1 Crest (fast blind left kink)
    [  20*sc,  430*sc,  2.4, 15.5,  0.03], // 3: T2 Andretti Hairpin entry
    [ -70*sc,  475*sc,  2.0, 15.5,  0.04], // 4: T2 Andretti apex 1
    [-115*sc,  395*sc,  2.2, 15.0,  0.04], // 5: T2 Andretti apex 2 / exit
    [ -85*sc,  255*sc,  3.2, 13.5, -0.02], // 6: Chute to T3
    [-145*sc,  160*sc,  3.8, 13.5, -0.03], // 7: T3 right-hander
    [-225*sc,  185*sc,  4.8, 13.5,  0.00], // 8: Chute to T4
    [-280*sc,  110*sc,  5.8, 13.5, -0.01], // 9: T4 right-hander
    [-245*sc,  -45*sc,  8.5, 13.5,  0.00], // 10: Straight to T5
    [-295*sc, -185*sc, 12.5, 13.5,  0.04], // 11: T5 uphill left
    [-430*sc, -245*sc, 19.5, 13.5,  0.02], // 12: Climb toward T6
    [-565*sc, -205*sc, 27.5, 13.5,  0.05], // 13: T6 fast uphill left
    [-625*sc, -320*sc, 39.0, 13.5,  0.01], // 14: Rahal Straight climb mid
    [-605*sc, -460*sc, 53.5, 13.5,  0.00], // 15: Rahal crest approach
    [-582*sc, -522*sc, 58.3, 13.5,  0.05], // 16: T8 Corkscrew blind crest (tight LEFT)
    [-535*sc, -525*sc, 48.8, 13.5, -0.02], // 17: Mid-Corkscrew plunge (-20%!)
    [-492*sc, -568*sc, 39.2, 13.5, -0.07], // 18: T8A Corkscrew tight RIGHT exit
    [-365*sc, -638*sc, 30.8, 13.5,  0.02], // 19: Chute to Rainey
    [-205*sc, -620*sc, 23.8, 13.5,  0.06], // 20: T9 Rainey Curve (downhill left)
    [ -75*sc, -525*sc, 15.0, 13.5,  0.02], // 21: Downhill to T10
    [  30*sc, -445*sc,  8.5, 13.5, -0.05], // 22: T10 fast right bowl
    [ 125*sc, -490*sc,  5.5, 13.5, -0.02], // 23: Approach to T11
    [ 225*sc, -460*sc,  3.5, 14.0,  0.03], // 24: T11 Final Hairpin entry
    [ 250*sc, -365*sc,  3.2, 14.5,  0.03], // 25: T11 Hairpin apex
    [ 215*sc, -230*sc,  3.4, 14.5,  0.00]  // 26: Exit onto Main Straight
  ];

  const catmull = (p0, p1, p2, p3, t) => {
    const t2 = t * t, t3 = t2 * t;
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  };

  const M = ctrl.length, sub = 40, dense = [];
  for (let i = 0; i < M; i++) {
    const p0 = ctrl[(i - 1 + M) % M], p1 = ctrl[i], p2 = ctrl[(i + 1) % M], p3 = ctrl[(i + 2) % M];
    for (let j = 0; j < sub; j++) {
      const t = j / sub;
      dense.push([0, 1, 2, 3, 4].map(k => catmull(p0[k], p1[k], p2[k], p3[k], t)));
    }
  }

  const sArr = [0];
  for (let i = 1; i < dense.length; i++) {
    sArr.push(sArr[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
  }
  const totalLen = sArr[sArr.length - 1] + Math.hypot(dense[0][0] - dense[dense.length - 1][0], dense[0][1] - dense[dense.length - 1][1]);

  const N = Math.round(totalLen / 2.0);
  const ds = totalLen / N;
  const raw = [];
  let di = 0;
  for (let i = 0; i < N; i++) {
    const ts = i * ds;
    while (di < sArr.length - 1 && sArr[di + 1] < ts) di++;
    const s0 = sArr[di], s1 = (di + 1 < sArr.length) ? sArr[di + 1] : totalLen;
    const p0 = dense[di], p1 = dense[(di + 1) % dense.length];
    const f = (ts - s0) / Math.max(1e-6, s1 - s0);
    raw.push({
      x: p0[0] + (p1[0] - p0[0]) * f,
      z: p0[1] + (p1[1] - p0[1]) * f,
      y: p0[2] + (p1[2] - p0[2]) * f,
      w: p0[3] + (p1[3] - p0[3]) * f,
      bank: p0[4] + (p1[4] - p0[4]) * f,
      s: ts
    });
  }

  // Periodic Gaussian smoothing on y and bank
  let ys = raw.map(r => r.y), bs = raw.map(r => r.bank);
  for (let pass = 0; pass < 4; pass++) {
    const ny = ys.slice(), nb = bs.slice();
    for (let i = 0; i < N; i++) {
      ny[i] = 0.2 * (ys[(i - 2 + N) % N] + ys[(i - 1 + N) % N] + ys[i] + ys[(i + 1) % N] + ys[(i + 2) % N]);
      nb[i] = 0.2 * (bs[(i - 2 + N) % N] + bs[(i - 1 + N) % N] + bs[i] + bs[(i + 1) % N] + bs[(i + 2) % N]);
    }
    ys = ny; bs = nb;
  }
  for (let i = 0; i < N; i++) {
    const p0 = raw[(i - 1 + N) % N], p1 = raw[(i + 1) % N];
    const tx0 = p1.x - p0.x, tz0 = p1.z - p0.z;
    const tl = Math.hypot(tx0, tz0) || 1;
    const tx = tx0 / tl, tz = tz0 / tl;
    const nx = tz, nz = -tx;
    const dX = p1.x - p0.x, dZ = p1.z - p0.z;
    const kap = ((raw[i].x - p0.x) * (p1.z - raw[i].z) - (raw[i].z - p0.z) * (p1.x - raw[i].x)) / Math.pow(Math.hypot(dX, dZ) * 0.5 || 1, 3);
    corkscrewNodes.push({ x: raw[i].x, z: raw[i].z, y: ys[i], w: raw[i].w, bank: bs[i], s: raw[i].s, tx, tz, nx, nz, kap });
  }

  const roadPos = [], roadIdx = [], roadUv = [];
  const linePos = [], lineIdx = [];
  const kerbPos = [], kerbIdx = [], kerbCol = [];
  const gravPos = [], gravIdx = [];
  const hillPos = [], hillIdx = [];
  let rv = 0, lv = 0, kv = 0, gv = 0, hv = 0;

  for (let i = 0; i < N; i++) {
    const n0 = corkscrewNodes[i], n1 = corkscrewNodes[(i + 1) % N];
    const hw0 = n0.w * 0.5, hw1 = n1.w * 0.5;
    const b0 = hw0 * n0.bank, b1 = hw1 * n1.bank;
    roadPos.push(
      n0.x - n0.nx * hw0, n0.y - b0 + 0.01, n0.z - n0.nz * hw0,
      n0.x + n0.nx * hw0, n0.y + b0 + 0.01, n0.z + n0.nz * hw0,
      n1.x - n1.nx * hw1, n1.y - b1 + 0.01, n1.z - n1.nz * hw1,
      n1.x + n1.nx * hw1, n1.y + b1 + 0.01, n1.z + n1.nz * hw1
    );
    roadUv.push(0, n0.s * 0.1, 1, n0.s * 0.1, 0, n1.s * 0.1, 1, n1.s * 0.1);
    roadIdx.push(rv, rv + 1, rv + 2, rv + 1, rv + 3, rv + 2);
    rv += 4;

    for (const sgn of [-1, 1]) {
      const o0 = sgn * (hw0 - 0.35), o1 = sgn * (hw1 - 0.35);
      const wL = 0.18;
      linePos.push(
        n0.x + n0.nx * (o0 - wL), n0.y + o0 * n0.bank + 0.025, n0.z + n0.nz * (o0 - wL),
        n0.x + n0.nx * (o0 + wL), n0.y + o0 * n0.bank + 0.025, n0.z + n0.nz * (o0 + wL),
        n1.x + n1.nx * (o1 - wL), n1.y + o1 * n1.bank + 0.025, n1.z + n1.nz * (o1 - wL),
        n1.x + n1.nx * (o1 + wL), n1.y + o1 * n1.bank + 0.025, n1.z + n1.nz * (o1 + wL)
      );
      lineIdx.push(lv, lv + 1, lv + 2, lv + 1, lv + 3, lv + 2);
      lv += 4;
    }

    if (Math.abs(n0.kap) > 0.0028 || (n0.s >= 2160 && n0.s <= 2310)) {
      const isRed = Math.floor(i / 2) % 2 === 0;
      const cr = isRed ? 0.88 : 0.96, cg = isRed ? 0.15 : 0.96, cb = isRed ? 0.15 : 0.96;
      for (const sgn of [-1, 1]) {
        const i0 = sgn * hw0, o0 = sgn * (hw0 + 0.95);
        const i1 = sgn * hw1, o1 = sgn * (hw1 + 0.95);
        kerbPos.push(
          n0.x + n0.nx * i0, n0.y + i0 * n0.bank + 0.035, n0.z + n0.nz * i0,
          n0.x + n0.nx * o0, n0.y + o0 * n0.bank + 0.055, n0.z + n0.nz * o0,
          n1.x + n1.nx * i1, n1.y + i1 * n1.bank + 0.035, n1.z + n1.nz * i1,
          n1.x + n1.nx * o1, n1.y + o1 * n1.bank + 0.055, n1.z + n1.nz * o1
        );
        for (let k = 0; k < 4; k++) kerbCol.push(cr, cg, cb);
        if (sgn > 0) kerbIdx.push(kv, kv + 1, kv + 2, kv + 1, kv + 3, kv + 2);
        else kerbIdx.push(kv, kv + 2, kv + 1, kv + 1, kv + 2, kv + 3);
        kv += 4;
      }
    }

    for (const sgn of [-1, 1]) {
      const gi0 = sgn * (hw0 + 0.85), go0 = sgn * (hw0 + 5.2);
      const gi1 = sgn * (hw1 + 0.85), go1 = sgn * (hw1 + 5.2);
      gravPos.push(
        n0.x + n0.nx * gi0, n0.y + gi0 * n0.bank - 0.03, n0.z + n0.nz * gi0,
        n0.x + n0.nx * go0, n0.y + go0 * n0.bank - 0.06, n0.z + n0.nz * go0,
        n1.x + n1.nx * gi1, n1.y + gi1 * n1.bank - 0.03, n1.z + n1.nz * gi1,
        n1.x + n1.nx * go1, n1.y + go1 * n1.bank - 0.06, n1.z + n1.nz * go1
      );
      if (sgn > 0) gravIdx.push(gv, gv + 1, gv + 2, gv + 1, gv + 3, gv + 2);
      else gravIdx.push(gv, gv + 2, gv + 1, gv + 1, gv + 2, gv + 3);
      gv += 4;

      // Keep outer hillside skirt compact (15m) so parallel infield corridors never overlap
      const ho0 = sgn * (hw0 + 16.5), ho1 = sgn * (hw1 + 16.5);
      const rise = sgn > 0 ? 1.8 : -2.2;
      hillPos.push(
        n0.x + n0.nx * go0, n0.y + go0 * n0.bank - 0.08, n0.z + n0.nz * go0,
        n0.x + n0.nx * ho0, n0.y + rise, n0.z + n0.nz * ho0,
        n1.x + n1.nx * go1, n1.y + go1 * n1.bank - 0.08, n1.z + n1.nz * go1,
        n1.x + n1.nx * ho1, n1.y + rise, n1.z + n1.nz * ho1
      );
      if (sgn > 0) hillIdx.push(hv, hv + 1, hv + 2, hv + 1, hv + 3, hv + 2);
      else hillIdx.push(hv, hv + 2, hv + 1, hv + 1, hv + 2, hv + 3);
      hv += 4;
    }
  }

  const addMesh = (pos, idx, mat, uv, col) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    corkscrewWorldGroup.add(m);
  };

  // Golden desert valley floor beneath the entire circuit (y = 0.8m)
  const baseFloor = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), new THREE.MeshStandardMaterial({ color: 0xae8b4e, roughness: 0.96 }));
  baseFloor.rotation.x = -Math.PI / 2;
  baseFloor.position.set(-180, 0.8, -80);
  baseFloor.receiveShadow = true;
  corkscrewWorldGroup.add(baseFloor);

  addMesh(roadPos, roadIdx, new THREE.MeshStandardMaterial({ name:'roadSkin',color: 0x262930, roughness: 0.84, metalness: 0.05, side: THREE.DoubleSide }), roadUv);
  addMesh(linePos, lineIdx, new THREE.MeshBasicMaterial({ color: 0xf1f5f9, side: THREE.DoubleSide }));
  addMesh(kerbPos, kerbIdx, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, side: THREE.DoubleSide }));
  addMesh(gravPos, gravIdx, new THREE.MeshStandardMaterial({ color: 0xc9b182, roughness: 0.96, side: THREE.DoubleSide }));
  addMesh(hillPos, hillIdx, new THREE.MeshStandardMaterial({ color: 0xb69256, roughness: 0.94, side: THREE.DoubleSide }));

  // Start/Finish Gantry + Checkered Line at Node 0
  const sf0 = corkscrewNodes[0];
  const sfYaw = Math.atan2(sf0.tx, sf0.tz);
  const sfArch = new THREE.Group();
  sfArch.position.set(sf0.x, sf0.y, sf0.z);
  sfArch.rotation.y = sfYaw;
  const sfMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.55 });
  const sfBar = new THREE.Mesh(new THREE.BoxGeometry(sf0.w + 3.0, 1.3, 1.4), sfMat);
  sfBar.position.y = 5.6;
  const sfSign = new THREE.Mesh(new THREE.BoxGeometry(sf0.w + 1.6, 0.85, 1.5), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
  sfSign.position.y = 5.6;
  const sfL = new THREE.Mesh(new THREE.BoxGeometry(0.7, 5.8, 1.2), sfMat); sfL.position.set(-(sf0.w * 0.5 + 1.2), 2.9, 0);
  const sfR = new THREE.Mesh(new THREE.BoxGeometry(0.7, 5.8, 1.2), sfMat); sfR.position.set( (sf0.w * 0.5 + 1.2), 2.9, 0);
  sfArch.add(sfBar, sfSign, sfL, sfR);
  corkscrewWorldGroup.add(sfArch);

  // Tire-Arch Pedestrian Bridge over Main Straight (s ~ 160m)
  const brNd = corkscrewNodes[Math.min(N - 1, 80)];
  const brGrp = new THREE.Group();
  brGrp.position.set(brNd.x, brNd.y, brNd.z);
  brGrp.rotation.y = Math.atan2(brNd.tx, brNd.tz);
  const tireArch = new THREE.Mesh(new THREE.TorusGeometry(brNd.w * 0.5 + 1.4, 1.25, 12, 28, Math.PI), new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 }));
  tireArch.position.y = 1.6;
  const brWalk = new THREE.Mesh(new THREE.BoxGeometry(brNd.w + 4.4, 0.9, 2.2), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 }));
  brWalk.position.y = 5.4;
  brGrp.add(tireArch, brWalk);
  corkscrewWorldGroup.add(brGrp);

  // Main Grandstand along Pit Straight outside
  const gsNd = corkscrewNodes[Math.min(N - 1, 20)];
  const gs = new THREE.Mesh(new THREE.BoxGeometry(10, 6.5, 58), new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7 }));
  gs.position.set(gsNd.x - gsNd.nx * 24, gsNd.y + 3.2, gsNd.z - gsNd.nz * 24);
  gs.rotation.y = Math.atan2(gsNd.tx, gsNd.tz);
  corkscrewWorldGroup.add(gs);

  // Brake Marker Boards before Andretti (s=380,430,480) & Corkscrew (s=2000,2050,2100)
  [380, 430, 480, 2000, 2050, 2100].forEach((sm, bi) => {
    const ni = Math.min(N - 1, Math.round(sm / ds));
    const nd = corkscrewNodes[ni];
    const lbl = ['150', '100', '50'][bi % 3];
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 96;
    const cx = cv.getContext('2d');
    cx.fillStyle = '#f8fafc'; cx.fillRect(0, 0, 128, 96);
    cx.strokeStyle = '#dc2626'; cx.lineWidth = 8; cx.strokeRect(4, 4, 120, 88);
    cx.fillStyle = '#0f172a'; cx.font = '900 52px sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.fillText(lbl, 64, 50);
    const signMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv) });
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.0, 0.08), signMat);
    const sgn = bi < 3 ? -1 : 1;
    const sx = nd.x + nd.nx * sgn * (nd.w * 0.5 + 2.4);
    const sz = nd.z + nd.nz * sgn * (nd.w * 0.5 + 2.4);
    board.position.set(sx, nd.y + 1.5, sz);
    board.rotation.y = Math.atan2(nd.tx, nd.tz) + Math.PI;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 6), new THREE.MeshStandardMaterial({ color: 0x475569 }));
    pole.position.set(sx, nd.y + 0.75, sz);
    corkscrewWorldGroup.add(board, pole);
  });

  // Iconic Corkscrew Blind-Crest Sighting Landmarks (T8 Tire Wall + Aiming Oak Trees + Drop Banner)
  const csTopNd = corkscrewNodes[Math.min(N - 1, Math.round(2185 / ds))];
  if (csTopNd) {
    // Red & white tire barrier outside T8 crest (straight ahead as you crest blind!)
    const twMatR = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.78 });
    const twMatW = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 });
    const twGeo = new THREE.CylinderGeometry(0.55, 0.55, 1.15, 10);
    for (let ti = -5; ti <= 5; ti++) {
      const lat = -(csTopNd.w * 0.5 + 3.8);
      const fwd = ti * 1.35 + 4.0;
      const bx = csTopNd.x + csTopNd.nx * lat + csTopNd.tx * fwd;
      const bz = csTopNd.z + csTopNd.nz * lat + csTopNd.tz * fwd;
      const tm = new THREE.Mesh(twGeo, (Math.abs(ti) % 2 === 0) ? twMatR : twMatW);
      tm.position.set(bx, csTopNd.y + 0.55, bz);
      corkscrewWorldGroup.add(tm);
    }
    // Large aiming oak trees behind the T8 crest (the famous GT2 steering reference!)
    const aimMat = new THREE.MeshStandardMaterial({ color: 0x3f5428, roughness: 0.90 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.95 });
    for (let oi = 0; oi < 3; oi++) {
      const ox = csTopNd.x - csTopNd.nx * (csTopNd.w * 0.5 + 11.5 + oi * 4.5) + csTopNd.tx * (2.0 + oi * 6.5);
      const oz = csTopNd.z - csTopNd.nz * (csTopNd.w * 0.5 + 11.5 + oi * 4.5) + csTopNd.tz * (2.0 + oi * 6.5);
      const oy = csTopNd.y - 0.5;
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.7, 4.2, 7), trunkMat);
      tr.position.set(ox, oy + 2.1, oz);
      const cr = new THREE.Mesh(new THREE.DodecahedronGeometry(4.4 - oi * 0.4, 1), aimMat);
      cr.position.set(ox, oy + 5.8, oz);
      cr.scale.set(1.25, 0.88, 1.25);
      corkscrewWorldGroup.add(tr, cr);
    }
  }
  // "THE CORKSCREW -20% DROP" Warning Arch / Side Sign at s = 2145m
  const csEntryNd = corkscrewNodes[Math.min(N - 1, Math.round(2145 / ds))];
  if (csEntryNd) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#f97316'; ctx.lineWidth = 8; ctx.strokeRect(4, 4, 504, 120);
    ctx.fillStyle = '#f97316'; ctx.font = '900 42px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('THE CORKSCREW', 256, 54);
    ctx.fillStyle = '#f8fafc'; ctx.font = '800 32px sans-serif';
    ctx.fillText('BLIND CREST  -20% DROP', 256, 102);
    const signMesh = new THREE.Mesh(
      new THREE.BoxGeometry(csEntryNd.w + 2.4, 1.45, 0.35),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv) })
    );
    const archGrp = new THREE.Group();
    archGrp.position.set(csEntryNd.x, csEntryNd.y, csEntryNd.z);
    archGrp.rotation.y = Math.atan2(csEntryNd.tx, csEntryNd.tz);
    signMesh.position.y = 5.6;
    const pMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 });
    const pL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.8, 0.45), pMat); pL.position.set(-(csEntryNd.w * 0.5 + 1.1), 2.9, 0);
    const pR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.8, 0.45), pMat); pR.position.set( (csEntryNd.w * 0.5 + 1.1), 2.9, 0);
    archGrp.add(signMesh, pL, pR);
    corkscrewWorldGroup.add(archGrp);
  }

  // California Scrub Oak Trees (InstancedMesh)
  const treeMat = new THREE.MeshStandardMaterial({ color: 0x4b5d33, roughness: 0.90 });
  const treeGeo = new THREE.DodecahedronGeometry(2.6, 0);
  const treeInst = new THREE.InstancedMesh(treeGeo, treeMat, 96);
  const dummy = new THREE.Object3D();
  for (let ti = 0; ti < 96; ti++) {
    const ni = Math.floor((ti / 96) * N);
    const nd = corkscrewNodes[ni];
    const sgn = (ti % 2 === 0) ? 1 : -1;
    const dist = nd.w * 0.5 + 10 + (ti % 4) * 2.2;
    dummy.position.set(nd.x + nd.nx * sgn * dist, nd.y + 1.4, nd.z + nd.nz * sgn * dist);
    dummy.scale.set(1.0 + (ti % 3) * 0.25, 0.85 + (ti % 4) * 0.2, 1.0 + (ti % 3) * 0.25);
    dummy.updateMatrix();
    treeInst.setMatrixAt(ti, dummy.matrix);
  }
  treeInst.instanceMatrix.needsUpdate = true;
  corkscrewWorldGroup.add(treeInst);
}

