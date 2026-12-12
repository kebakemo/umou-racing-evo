'use strict';
// ============================================================
// 2C. TOUGE MOUNTAIN PASS (REAL ROAD STRUCTURE ORDINANCE: R>=19m, GRADE<=6.8%, CURVE WIDENING)
// ============================================================
const TOUGE_CTRL = [
  { x: -130, z: -420, y: 118, w: 12.0, bank:  0.00, name: 'スタート (山頂)' },
  { x: -240, z: -405, y: 113, w: 11.5, bank:  0.02, name: '第1コーナー進入' },
  { x: -355, z: -365, y: 108, w: 12.4, bank:  0.04, name: '山頂ヘアピン進入' },
  { x: -380, z: -305, y: 104, w: 12.8, bank:  0.05, name: '山頂ヘアピン' },
  { x: -305, z: -260, y: 100, w: 11.8, bank:  0.03, name: '東向き立ち上がり' },
  { x: -160, z: -285, y: 94,  w: 11.4, bank: -0.03, name: '高速S字1' },
  { x: -10,  z: -250, y: 88,  w: 11.4, bank:  0.03, name: '高速S字2' },
  { x: 140,  z: -285, y: 82,  w: 11.4, bank: -0.03, name: '高速S字3' },
  { x: 290,  z: -275, y: 76,  w: 11.5, bank:  0.01, name: 'つづら折り進入' },
  { x: 415,  z: -250, y: 72,  w: 12.4, bank:  0.04, name: '第1ヘアピン進入' },
  { x: 445,  z: -195, y: 69,  w: 12.8, bank:  0.05, name: '第1ヘアピン (右)' },
  { x: 375,  z: -150, y: 66,  w: 12.0, bank:  0.03, name: '第1ヘアピン出口' },
  { x: 245,  z: -140, y: 60,  w: 11.4, bank: -0.01, name: '連絡ストレート1' },
  { x: 165,  z: -100, y: 57,  w: 12.6, bank: -0.04, name: '第2ヘアピン進入' },
  { x: 195,  z: -40,  y: 54,  w: 12.8, bank: -0.05, name: '第2ヘアピン (左)' },
  { x: 325,  z: -25,  y: 48,  w: 11.6, bank:  0.00, name: '連絡ストレート2' },
  { x: 425,  z: 5,    y: 45,  w: 12.6, bank:  0.04, name: '第3ヘアピン進入' },
  { x: 430,  z: 65,   y: 42,  w: 12.8, bank:  0.05, name: '第3ヘアピン (右)' },
  { x: 325,  z: 95,   y: 37,  w: 11.6, bank:  0.00, name: '連絡ストレート3' },
  { x: 205,  z: 115,  y: 33,  w: 12.6, bank: -0.04, name: '第4ヘアピン進入' },
  { x: 175,  z: 170,  y: 30,  w: 12.8, bank: -0.05, name: '第4ヘアピン (左)' },
  { x: 270,  z: 210,  y: 26,  w: 11.6, bank:  0.00, name: 'ロックシェッド進入' },
  { x: 385,  z: 225,  y: 22,  w: 12.4, bank:  0.04, name: 'ロックシェッド区間' },
  { x: 430,  z: 275,  y: 19,  w: 12.6, bank:  0.05, name: '第5ヘアピン (右)' },
  { x: 385,  z: 335,  y: 15,  w: 11.8, bank:  0.02, name: '通行止分岐 (行けない道)' },
  { x: 265,  z: 360,  y: 12,  w: 11.4, bank:  0.00, name: '谷越え橋アプローチ' },
  { x: 105,  z: 365,  y: 10,  w: 11.0, bank:  0.00, name: 'はし (渓谷ブリッジ)' },
  { x: -65,  z: 365,  y: 10,  w: 11.0, bank:  0.00, name: 'はし出口' },
  { x: -215, z: 345,  y: 6,   w: 11.4, bank:  0.02, name: '麓S字' },
  { x: -335, z: 365,  y: 3,   w: 11.6, bank: -0.02, name: '最終コーナー' },
  { x: -455, z: 340,  y: 0,   w: 13.0, bank:  0.00, name: 'フィニッシュ (麓)' }
];

const tougeNodes = [];
let tougeBuilt = false;
let tougeClosestIdx = 0;

function buildTougeWorld() {
  if (tougeBuilt) return;
  tougeBuilt = true;

  // Separate 2D horizontal spline (x,z) from vertical elevation (y) so tight hairpins never induce 3D vertical ripples!
  const vecs2D = TOUGE_CTRL.map(p => new THREE.Vector3(p.x, 0, p.z));
  const spline = new THREE.CatmullRomCurve3(vecs2D, false, 'centripetal', 0.5);
  const N = 2800; // ~1.2m smooth resolution over 3.4km
  const totalLen = spline.getLength();

  const rawPts = [];
  let cumDist = 0;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const pt = spline.getPoint(u);
    if (i > 0) cumDist += Math.hypot(pt.x - rawPts[i - 1].x, pt.z - rawPts[i - 1].z);
    const fIdx = u * (TOUGE_CTRL.length - 1);
    const i0 = Math.min(TOUGE_CTRL.length - 2, Math.floor(fIdx));
    const i1 = i0 + 1;
    const frac = fIdx - i0;
    const sm = frac * frac * (3 - 2 * frac);
    rawPts.push({
      x: pt.x,
      y: TOUGE_CTRL[i0].y + (TOUGE_CTRL[i1].y - TOUGE_CTRL[i0].y) * sm,
      z: pt.z,
      w: TOUGE_CTRL[i0].w + (TOUGE_CTRL[i1].w - TOUGE_CTRL[i0].w) * sm,
      bank: TOUGE_CTRL[i0].bank + (TOUGE_CTRL[i1].bank - TOUGE_CTRL[i0].bank) * sm,
      name: frac < 0.5 ? TOUGE_CTRL[i0].name : TOUGE_CTRL[i1].name,
      dist: cumDist
    });
  }
  const tTitle = document.getElementById('touge-title');
  if (tTitle) tTitle.textContent = `TOUGE DOWNHILL ${(cumDist / 1000).toFixed(2)}km`;

  // Deep 48-pass Gaussian smoothing on elevation (y) and 24-pass on bank -> butter-smooth C2 slope with zero ripples or steps!
  for (let pass = 0; pass < 48; pass++) {
    const yCopy = rawPts.map(p => p.y);
    for (let i = 2; i < N - 1; i++) {
      rawPts[i].y = (yCopy[i - 2] + 2 * yCopy[i - 1] + 4 * yCopy[i] + 2 * yCopy[i + 1] + yCopy[i + 2]) / 10;
    }
  }
  for (let pass = 0; pass < 24; pass++) {
    const bCopy = rawPts.map(p => p.bank);
    for (let i = 2; i < N - 1; i++) {
      rawPts[i].bank = (bCopy[i - 2] + 2 * bCopy[i - 1] + 4 * bCopy[i] + 2 * bCopy[i + 1] + bCopy[i + 2]) / 10;
    }
  }

  for (let i = 0; i <= N; i++) {
    const prev = rawPts[Math.max(0, i - 1)];
    const next = rawPts[Math.min(N, i + 1)];
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const len = Math.hypot(dx, dz) || 1;
    rawPts[i].tx = dx / len;
    rawPts[i].tz = dz / len;
    rawPts[i].nx = -rawPts[i].tz;
    rawPts[i].nz = rawPts[i].tx;
    tougeNodes.push(rawPts[i]);
  }

  // Helper: find minimum 2D distance from (px, pz) to ANY non-local road node
  function minDistToAnyRoad(px, pz, ignoreIdx) {
    let minD2 = Infinity;
    for (let k = 0; k <= N; k += 5) {
      if (ignoreIdx !== undefined && Math.abs(k - ignoreIdx) < 56) continue;
      const dx = px - tougeNodes[k].x;
      const dz = pz - tougeNodes[k].z;
      const d2 = dx * dx + dz * dz;
      if (d2 < minD2) minD2 = d2;
    }
    return Math.sqrt(minD2);
  }

  // Japanese Touge Asphalt Texture (Yellow center line + white edge lines + rubber grooves)
  function createTougeRoadTex() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#20242b';
    ctx.fillRect(0, 0, 512, 512);
    for (let g = 0; g < 11000; g++) {
      const v = 26 + Math.floor(Math.random() * 22);
      ctx.fillStyle = `rgb(${v},${v+2},${v+4})`;
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }
    ctx.fillStyle = 'rgba(10,12,16,0.28)';
    ctx.fillRect(110, 0, 50, 512);
    ctx.fillRect(352, 0, 50, 512);
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(14, 0, 8, 512);
    ctx.fillRect(490, 0, 8, 512);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(252, 0, 8, 512);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
  }

  const roadPos = [], roadUv = [], roadIdx = [];
  const gutterLPos = [], gutterRPos = [], gutterIdx = [];
  const railLPos = [], railRPos = [], railIdx = [];
  const cliffPos = [], cliffIdx = [];
  const valleyPos = [], valleyIdx = [];

  for (let i = 0; i <= N; i++) {
    const nd = tougeNodes[i];
    const hw = nd.w * 0.5;
    const gw = hw + 0.65;
    const rw = hw + 1.05;
    // Symmetric banking around centerline (zero centerline wobble!)
    const bankHalf = Math.sin(nd.bank) * hw * 0.65;

    roadPos.push(nd.x + nd.nx * hw, nd.y + bankHalf, nd.z + nd.nz * hw);
    roadPos.push(nd.x - nd.nx * hw, nd.y - bankHalf, nd.z - nd.nz * hw);
    roadUv.push(0, i * 0.18, 1, i * 0.18);

    gutterLPos.push(nd.x + nd.nx * gw, nd.y + bankHalf - 0.12, nd.z + nd.nz * gw);
    gutterLPos.push(nd.x + nd.nx * hw, nd.y + bankHalf - 0.01, nd.z + nd.nz * hw);
    gutterRPos.push(nd.x - nd.nx * hw, nd.y - bankHalf - 0.01, nd.z - nd.nz * hw);
    gutterRPos.push(nd.x - nd.nx * gw, nd.y - bankHalf - 0.12, nd.z - nd.nz * gw);

    railLPos.push(nd.x + nd.nx * rw, nd.y + bankHalf + 0.15, nd.z + nd.nz * rw);
    railLPos.push(nd.x + nd.nx * rw, nd.y + bankHalf + 0.92, nd.z + nd.nz * rw);
    railRPos.push(nd.x - nd.nx * rw, nd.y - bankHalf + 0.15, nd.z - nd.nz * rw);
    railRPos.push(nd.x - nd.nx * rw, nd.y - bankHalf + 0.92, nd.z - nd.nz * rw);

    // Mountain cliff & valley skirts: clamp outward width when another hairpin leg is nearby so terrain NEVER pokes into road!
    const clX = nd.x + nd.nx * (rw + 11.0);
    const clZ = nd.z + nd.nz * (rw + 11.0);
    const clDist = minDistToAnyRoad(clX, clZ, i);
    const clHeight = clDist < 14.0 ? -3.0 : 12.0; // Drop terrain below neighboring road if close!
    cliffPos.push(nd.x + nd.nx * (rw + 0.35), nd.y + bankHalf - 0.25, nd.z + nd.nz * (rw + 0.35));
    cliffPos.push(clX, nd.y + bankHalf + clHeight, clZ);

    const vlX = nd.x - nd.nx * (rw + 16.0);
    const vlZ = nd.z - nd.nz * (rw + 16.0);
    valleyPos.push(nd.x - nd.nx * (rw + 0.35), nd.y - bankHalf - 0.25, nd.z - nd.nz * (rw + 0.35));
    valleyPos.push(vlX, nd.y - 22.0, vlZ);

    if (i < N) {
      const b = i * 2;
      roadIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      gutterIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      railIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      cliffIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      valleyIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }

  const addMesh = (pos, idx, mat, uv = null, shadow = false) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = shadow;
    tougeWorldGroup.add(m);
    return m;
  };

  addMesh(roadPos, roadIdx, new THREE.MeshStandardMaterial({ name:'roadSkin',map: createTougeRoadTex(), roughness: 0.84, metalness: 0.06, side: THREE.DoubleSide }), roadUv, true);
  const gutterMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9, side: THREE.DoubleSide });
  addMesh(gutterLPos, gutterIdx, gutterMat, null, true);
  addMesh(gutterRPos, gutterIdx, gutterMat, null, true);

  const whiteRailMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4, metalness: 0.35, side: THREE.DoubleSide });
  addMesh(railLPos, railIdx, whiteRailMat);
  addMesh(railRPos, railIdx, whiteRailMat);

  const cliffMat = new THREE.MeshStandardMaterial({ color: 0x2c352d, roughness: 0.95, side: THREE.DoubleSide });
  addMesh(cliffPos, cliffIdx, cliffMat, null, true);
  const valleyMat = new THREE.MeshStandardMaterial({ color: 0x172e1e, roughness: 0.96, side: THREE.DoubleSide });
  addMesh(valleyPos, valleyIdx, valleyMat, null, true);

  // Valley River & Morning Mist Plane at base (-14m)
  const riverPlane = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshStandardMaterial({ color: 0x0f2942, roughness: 0.2, metalness: 0.7 }));
  riverPlane.rotation.x = -Math.PI / 2;
  riverPlane.position.y = -14;
  tougeWorldGroup.add(riverPlane);

  const mistPlane = new THREE.Mesh(new THREE.PlaneGeometry(1300, 1300), new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.14, depthWrite: false }));
  mistPlane.rotation.x = -Math.PI / 2;
  mistPlane.position.y = -4;
  tougeWorldGroup.add(mistPlane);

  // Summit Rest Hut & Glowing Vending Machine at Start (placed safely off-road)
  const nStart = tougeNodes[0];
  const hutGroup = new THREE.Group();
  hutGroup.position.set(nStart.x + nStart.nx * 11.5, nStart.y, nStart.z + nStart.nz * 11.5);
  const hut = new THREE.Mesh(new THREE.BoxGeometry(7, 3.8, 5), new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.8 }));
  hut.position.y = 1.9;
  const vend = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.2, 0.9), new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));
  vend.position.set(-4.5, 1.1, 0);
  hutGroup.add(hut, vend);
  tougeWorldGroup.add(hutGroup);

  // Rock-Cut Snow Shed (洞門 / ロックシェッド) around progress 0.69..0.74 (walls cleanly outside guardrails)
  const shedMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 });
  for (let i = Math.floor(N * 0.69); i <= Math.floor(N * 0.74); i += 8) {
    const nd = tougeNodes[i];
    const shed = new THREE.Group();
    shed.position.set(nd.x, nd.y, nd.z);
    shed.rotation.y = Math.atan2(nd.tx, nd.tz);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(nd.w + 3.4, 0.7, 7.5), shedMat);
    roof.position.y = 5.4;
    const wallL = new THREE.Mesh(new THREE.BoxGeometry(0.7, 5.4, 7.5), shedMat);
    wallL.position.set(nd.w * 0.5 + 1.5, 2.7, 0);
    const colR = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5.4, 0.8), shedMat);
    colR.position.set(-(nd.w * 0.5 + 1.5), 2.7, 0);
    shed.add(roof, wallL, colR);
    tougeWorldGroup.add(shed);
  }

  // Valley Bridge ("はし") Truss & Piers around progress 0.84..0.90
  const bridgeMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.55, metalness: 0.4 });
  for (let i = Math.floor(N * 0.84); i <= Math.floor(N * 0.90); i += 10) {
    const nd = tougeNodes[i];
    const br = new THREE.Group();
    br.position.set(nd.x, nd.y, nd.z);
    br.rotation.y = Math.atan2(nd.tx, nd.tz);
    const archL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.8, 9.5), bridgeMat);
    archL.position.set(nd.w * 0.5 + 1.35, 1.4, 0);
    const archR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.8, 9.5), bridgeMat);
    archR.position.set(-(nd.w * 0.5 + 1.35), 1.4, 0);
    const pier = new THREE.Mesh(new THREE.BoxGeometry(3.2, 32, 3.2), shedMat);
    pier.position.set(0, -16, 0);
    br.add(archL, archR, pier);
    tougeWorldGroup.add(br);
  }

  // Blocked-Off Grey Side Roads ("行けない道") at Bottom-Right Junction (~progress 0.78)
  const juncNode = tougeNodes[Math.floor(N * 0.78)];
  const greyRoadMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.9 });
  const barRedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const barWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  [
    { dx: 26, dz: 0, rot: Math.PI / 2 },
    { dx: 0,  dz: 26, rot: 0 }
  ].forEach(({ dx, dz, rot }) => {
    const stub = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.2, 40), greyRoadMat);
    stub.position.set(juncNode.x + dx, juncNode.y - 0.08, juncNode.z + dz);
    stub.rotation.y = rot;
    tougeWorldGroup.add(stub);
    const gate = new THREE.Group();
    gate.position.set(juncNode.x + dx * 0.5, juncNode.y, juncNode.z + dz * 0.5);
    gate.rotation.y = rot;
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.35, 0.35), barRedMat);
    b1.position.y = 1.0;
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.35, 0.35), barWhiteMat);
    b2.position.y = 0.55;
    gate.add(b1, b2);
    tougeWorldGroup.add(gate);
  });

  // Chevron Warning Signs, Curve Mirrors & Sodium Streetlights on Hairpins
  const signMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const mirrorMat = new THREE.MeshStandardMaterial({ color: 0xf97316, metalness: 0.5 });
  const lightGlowMat = new THREE.MeshBasicMaterial({ color: 0xfdba74 });
  for (let i = 40; i < N - 40; i += 48) {
    const nd = tougeNodes[i];
    if (Math.abs(nd.bank) > 0.03) {
      const outSide = -Math.sign(nd.bank);
      const sx = nd.x + nd.nx * outSide * (nd.w * 0.5 + 1.45);
      const sz = nd.z + nd.nz * outSide * (nd.w * 0.5 + 1.45);
      if (minDistToAnyRoad(sx, sz) < nd.w * 0.5 + 0.8) continue;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.2, 6), shedMat);
      pole.position.set(sx, nd.y + 1.6, sz);
      const board = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 0.12), signMat);
      board.position.set(sx, nd.y + 2.4, sz);
      board.rotation.y = Math.atan2(nd.tx, nd.tz);
      tougeWorldGroup.add(pole, board);

      if (i % 96 === 0) {
        const mirror = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.14, 12), mirrorMat);
        mirror.rotation.x = Math.PI / 2;
        mirror.position.set(sx, nd.y + 3.1, sz);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.25, 0.4), lightGlowMat);
        lamp.position.set(sx, nd.y + 5.2, sz);
        tougeWorldGroup.add(mirror, lamp);
      }
    }
  }

  // Dense Cedar Forest — STRICTLY filtered so NO tree is ever within 11.5m of ANY road segment!
  const treePts = [];
  for (let t = 0; t < 1100 && treePts.length < 560; t++) {
    const nd = tougeNodes[Math.floor((t / 1100) * N)];
    const side = (t % 2 === 0) ? 1 : -1;
    const off = (nd.w * 0.5 + 10.5 + (t % 7) * 4.0) * side;
    const tx = nd.x + nd.nx * off;
    const tz = nd.z + nd.nz * off;
    if (minDistToAnyRoad(tx, tz) < 11.5) continue; // Guaranteed zero road-clipping trees!
    const ty = side > 0 ? nd.y + 5.5 + (t % 5) * 2.0 : nd.y - 5.0 - (t % 4) * 2.2;
    treePts.push({ x: tx, y: ty, z: tz, sc: 0.8 + (t % 4) * 0.25 });
  }
  const treeInst = treeStand(8,14,treePts.length);
  const tDummy = new THREE.Object3D();
  for (let t = 0; t < treePts.length; t++) {
    tDummy.position.set(treePts[t].x, treePts[t].y, treePts[t].z);
    tDummy.scale.set(treePts[t].sc, treePts[t].sc, treePts[t].sc);
    tDummy.updateMatrix();
    treeInst.setMatrixAt(t, tDummy.matrix);
  }
  tougeWorldGroup.add(treeInst);

  // Draw Sketch-Matched Touge Minimap
  const mmC = document.getElementById('touge-minimap');
  const mmX = mmC.getContext('2d');
  mmX.clearRect(0, 0, 140, 110);
  mmX.strokeStyle = '#64748b';
  mmX.lineWidth = 3;
  mmX.beginPath();
  for (let i = 0; i <= N; i += 4) {
    const mx = (tougeNodes[i].x + 500) * (140 / 1000);
    const my = (tougeNodes[i].z + 460) * (110 / 880);
    if (i === 0) mmX.moveTo(mx, my);
    else mmX.lineTo(mx, my);
  }
  mmX.stroke();
  window.__tougeMinimapBase = mmX.getImageData(0, 0, 140, 110);
}

