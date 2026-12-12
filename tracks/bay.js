'use strict';
function buildBaylineWorld() {
  if (baylineBuilt) return;
  baylineBuilt = true;
  const pts = BAYLINE_DATA.pts;
  const K = pts.length;
  const cr = (p0, p1, p2, p3, t) => {
    const t2 = t * t, t3 = t2 * t;
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  };
  const wrapK = (i) => ((i % K) + K) % K;
  const SUB = 60;
  const NN = K * SUB;
  let distAcc = 0;
  for (let j = 0; j < NN; j++) {
    const f = j / SUB;
    const i1 = Math.floor(f), t = f - i1;
    const p0 = pts[wrapK(i1 - 1)], p1 = pts[i1], p2 = pts[wrapK(i1 + 1)], p3 = pts[wrapK(i1 + 2)];
    const x = cr(p0.x, p1.x, p2.x, p3.x, t);
    const z = cr(p0.z, p1.z, p2.z, p3.z, t);
    const y = cr(p0.y || 0, p1.y || 0, p2.y || 0, p3.y || 0, t);
    const bankDeg = cr(p0.bank || 0, p1.bank || 0, p2.bank || 0, p3.bank || 0, t);
    if (j > 0) {
      const pr = baylineNodes[j - 1];
      distAcc += Math.hypot(x - pr.x, z - pr.z);
    }
    const inTun = y < -1.2;
    const onBridge = (x >= 1530 && x <= 2450 && Math.abs(z) < 60);
    const secName = inTun ? '海底沈埋トンネル'
      : (onBridge ? '横浜ベイブリッジ (61m)'
        : (x >= -1650 && x <= 500 && Math.abs(z) < 80 ? '大黒JCT 湾岸線直線'
          : (x < 600 && z < -1200 ? '本牧JCT 連続S字' : '湾岸線 高架区間')));
    baylineNodes.push({
      x, y, z, w: BAYLINE_DATA.width || 12.0,
      bank: (bankDeg * Math.PI) / 180,
      dist: distAcc, inTunnel: inTun, onBridge, name: secName,
      tx: 1, tz: 0, nx: 0, nz: 1
    });
  }
  const N = baylineNodes.length;
  for (let j = 0; j < N; j++) {
    const a = baylineNodes[(j - 1 + N) % N], b = baylineNodes[(j + 1) % N], nd = baylineNodes[j];
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1;
    nd.tx = dx / len; nd.tz = dz / len;
    nd.nx = -nd.tz; nd.nz = nd.tx;
  }

  const addRampPolyline = (poly, label, widthM = 7.8, registerRamp = true) => {
    const sub = 24;
    const out = [];
    const P = poly.length;
    for (let i = 0; i < P - 1; i++) {
      const a0 = poly[Math.max(0, i - 1)], a = poly[i], b = poly[i + 1], b1 = poly[Math.min(P - 1, i + 2)];
      for (let s = 0; s < sub; s++) {
        const t = s / sub;
        const rx = cr(a0[0], a[0], b[0], b1[0], t);
        const rz = cr(a0[1], a[1], b[1], b1[1], t);
        const ry = cr(a0[2] || 0, a[2] || 0, b[2] || 0, b1[2] || 0, t);
        out.push({ x: rx, y: ry, z: rz, w: widthM, bank: 0, name: label, tx: 1, tz: 0, nx: 0, nz: 1 });
      }
    }
    const last = poly[P - 1];
    out.push({ x: last[0], y: last[2] || 0, z: last[1], w: widthM, bank: 0, name: label, tx: 1, tz: 0, nx: 0, nz: 1 });
    for (let i = 0; i < out.length; i++) {
      const p0 = out[Math.max(0, i - 1)], p1 = out[Math.min(out.length - 1, i + 1)];
      const dx = p1.x - p0.x, dz = p1.z - p0.z, len = Math.hypot(dx, dz) || 1;
      out[i].tx = dx / len; out[i].tz = dz / len;
      out[i].nx = -out[i].tz; out[i].nz = out[i].tx;
    }
    if (registerRamp) baylineRampNodes.push(out);
    return out;
  };
  const exitRamp = addRampPolyline(BAYLINE_DATA.paExit, '大黒PA 分岐ランプ', 7.8, true);
  const mergeRamp = addRampPolyline(BAYLINE_DATA.paMerge, '大黒JCT ループランプ', 7.8, true);
  const k5Nodes = addRampPolyline(BAYLINE_DATA.k5Branch, 'K5 大黒線', 11.5, false);
  const eastNodes = addRampPolyline(BAYLINE_DATA.eastExtend, '湾岸線 東行き(鶴見つばさ橋)', 16.0, false);
  const k3Nodes = addRampPolyline(BAYLINE_DATA.k3Branch, 'K3 狩場線', 11.5, false);

  const OPP_OFF = -15.0;
  const oppNodes = baylineNodes.map(nd => ({
    x: nd.x + nd.nx * OPP_OFF,
    y: nd.y,
    z: nd.z + nd.nz * OPP_OFF,
    w: 12.0,
    bank: nd.bank,
    dist: nd.dist,
    inTunnel: nd.inTunnel,
    onBridge: nd.onBridge,
    tx: nd.tx, tz: nd.tz,
    nx: nd.nx, nz: nd.nz
  }));

  // High-detail 512x512 Asphalt Texture (aggregate grain + tire wear tracks + expansion joints)
  const maxAniso = (renderer && renderer.capabilities && renderer.capabilities.getMaxAnisotropy) ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;
  const aspCvs = document.createElement('canvas');
  aspCvs.width = 512; aspCvs.height = 512;
  const actx = aspCvs.getContext('2d');
  actx.fillStyle = '#20242c';
  actx.fillRect(0, 0, 512, 512);
  // Subtle darker tire-track wear along 3 lanes
  [85, 256, 427].forEach(lx => {
    const gr = actx.createLinearGradient(lx - 45, 0, lx + 45, 0);
    gr.addColorStop(0, 'rgba(12,15,20,0)');
    gr.addColorStop(0.5, 'rgba(10,13,18,0.28)');
    gr.addColorStop(1, 'rgba(12,15,20,0)');
    actx.fillStyle = gr;
    actx.fillRect(lx - 45, 0, 90, 512);
  });
  for (let k = 0; k < 24000; k++) {
    const v = 24 + Math.floor(Math.random() * 28);
    actx.fillStyle = `rgb(${v},${v+2},${v+5})`;
    actx.fillRect(Math.random() * 512, Math.random() * 512, 1.8, 1.8);
  }
  // Subtle expansion joint seam
  actx.fillStyle = 'rgba(10,12,16,0.45)';
  actx.fillRect(0, 254, 512, 3);
  const aspTex = new THREE.CanvasTexture(aspCvs);
  aspTex.wrapS = aspTex.wrapT = THREE.RepeatWrapping;
  aspTex.anisotropy = maxAniso;

  // Realistic 256x256 Cast Concrete Wall Texture (panel seams + aggregate grain)
  const wallCvs = document.createElement('canvas');
  wallCvs.width = 256; wallCvs.height = 256;
  const wctx = wallCvs.getContext('2d');
  wctx.fillStyle = '#8b95a5';
  wctx.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 7000; k++) {
    const v = 118 + Math.floor(Math.random() * 34);
    wctx.fillStyle = `rgb(${v},${v+4},${v+9})`;
    wctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  wctx.fillStyle = 'rgba(40,48,60,0.45)';
  for (let sx = 0; sx < 256; sx += 64) wctx.fillRect(sx, 0, 2, 256);
  wctx.fillRect(0, 128, 256, 2);
  const wallTex = new THREE.CanvasTexture(wallCvs);
  wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
  wallTex.anisotropy = maxAniso;

  const roadMat = new THREE.MeshStandardMaterial({ map: aspTex, roughness: 0.78, metalness: 0.08, side: THREE.DoubleSide });
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.72, metalness: 0.12, side: THREE.DoubleSide });
  const girderMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.65, metalness: 0.35 });
  const pierMat = new THREE.MeshStandardMaterial({ map: wallTex, color: 0x94a3b8, roughness: 0.78, metalness: 0.10 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.28, metalness: 0.75, side: THREE.DoubleSide });
  const laneMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const yellowMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const tunWallMat = new THREE.MeshStandardMaterial({ map: wallTex, color: 0x525d6e, roughness: 0.85, side: THREE.DoubleSide });
  const tunCeilMat = new THREE.MeshStandardMaterial({ color: 0x161a22, roughness: 0.9, side: THREE.DoubleSide });

  const isMainJuncOpening = (x, z) => ((x > -1462 && x < -1399) || (x > -232 && x < -183)) && Math.abs(z) < 18;

  const buildRibbon = (nodes, closed, withLines, isRamp = false) => {
    const cnt = nodes.length;
    const pos = [], uv = [], idx = [];
    for (let i = 0; i < cnt; i++) {
      const nd = nodes[i], hw = nd.w * 0.5, dy = Math.sin(nd.bank || 0) * hw;
      pos.push(nd.x - nd.nx * hw, nd.y - dy, nd.z - nd.nz * hw);
      pos.push(nd.x + nd.nx * hw, nd.y + dy, nd.z + nd.nz * hw);
      const uD = (nd.dist !== undefined ? nd.dist : i * 3) * 0.12;
      uv.push(0, uD, 1.0, uD);
    }
    const lim = closed ? cnt : cnt - 1;
    for (let i = 0; i < lim; i++) {
      const a = i * 2, b = a + 1, c = ((i + 1) % cnt) * 2, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, roadMat);
    m.receiveShadow = true;
    baylineWorldGroup.add(m);
    // Solid concrete box-girder soffit underneath elevated decks so underside is never transparent
    const soffPos = [], soffIdx = [];
    for (let i = 0; i < cnt; i++) {
      const nd = nodes[i], hw = Math.max(2.0, nd.w * 0.42), dy = Math.sin(nd.bank || 0) * hw;
      soffPos.push(nd.x - nd.nx * hw, nd.y - dy - 1.35, nd.z - nd.nz * hw);
      soffPos.push(nd.x + nd.nx * hw, nd.y + dy - 1.35, nd.z + nd.nz * hw);
    }
    for (let i = 0; i < lim; i++) {
      const a = i * 2, b = a + 1, c = ((i + 1) % cnt) * 2, d = c + 1;
      soffIdx.push(a, c, b, b, c, d);
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.Float32BufferAttribute(soffPos, 3));
    sGeo.setIndex(soffIdx); sGeo.computeVertexNormals();
    baylineWorldGroup.add(new THREE.Mesh(sGeo, girderMat));

    if (withLines) {
      for (const sgn of [-1, 1]) {
        const lPos = [], lIdx = [];
        let lv = 0;
        for (let i = 0; i < lim; i++) {
          const n0 = nodes[i], n1 = nodes[(i + 1) % cnt];
          const isJunc = closed && !isRamp && sgn > 0 && isMainJuncOpening(n0.x, n0.z);
          if (isJunc) continue;
          const offIn = (n0.w * 0.5 - 0.55) * sgn;
          const offOut = (n0.w * 0.5 - 0.36) * sgn;
          const y0 = n0.y + Math.sin(n0.bank || 0) * offIn + 0.025;
          const y1 = n1.y + Math.sin(n1.bank || 0) * offIn + 0.025;
          lPos.push(n0.x + n0.nx * offIn, y0, n0.z + n0.nz * offIn);
          lPos.push(n0.x + n0.nx * offOut, y0, n0.z + n0.nz * offOut);
          lPos.push(n1.x + n1.nx * offIn, y1, n1.z + n1.nz * offIn);
          lPos.push(n1.x + n1.nx * offOut, y1, n1.z + n1.nz * offOut);
          lIdx.push(lv, lv + 1, lv + 2, lv + 1, lv + 3, lv + 2);
          lv += 4;
        }
        if (lPos.length > 0) {
          const lg = new THREE.BufferGeometry();
          lg.setAttribute('position', new THREE.Float32BufferAttribute(lPos, 3));
          lg.setIndex(lIdx);
          baylineWorldGroup.add(new THREE.Mesh(lg, isRamp ? yellowMat : laneMat));
        }
      }
    }
  };
  buildRibbon(baylineNodes, true, true, false);
  buildRibbon(oppNodes, true, true, false);
  buildRibbon(exitRamp, false, true, true);
  buildRibbon(mergeRamp, false, true, true);
  buildRibbon(k5Nodes, false, true, false);
  buildRibbon(eastNodes, false, true, false);
  buildRibbon(k3Nodes, false, true, false);

  const soundPanelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.35, side: THREE.DoubleSide });
  const polySoundMat  = new THREE.MeshStandardMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.26, roughness: 0.18, metalness: 0.15, depthWrite: false, side: THREE.DoubleSide });
  const railDarkMat   = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.45, side: THREE.DoubleSide });
  const glareMat      = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.6, metalness: 0.25 });

  const buildBarriers = (nodes, closed, checkJunc) => {
    const cnt = nodes.length;
    const lim = closed ? cnt : cnt - 1;
    const bPos = [], bUv = [], bIdx = [];
    const rPos = [], rIdx = [], r2Pos = [], r2Idx = [];
    const spPos = [], spIdx = [], pcPos = [], pcIdx = [];
    const postNodes = [];
    let bv = 0, rv = 0, r2v = 0, spv = 0, pcv = 0;

    for (let i = 0; i < lim; i++) {
      const nd = nodes[i], nxt = nodes[(i + 1) % cnt];
      const hw = nd.w * 0.5 + 0.12, hwN = nxt.w * 0.5 + 0.12;
      for (const sgn of [-1, 1]) {
        if (checkJunc && sgn > 0 && isMainJuncOpening(nd.x, nd.z)) continue;
        if (!checkJunc && nodes === exitRamp && sgn < 0 && nd.z - 3.9 < 6.0 && nd.x < -1398) continue;
        if (!checkJunc && nodes === mergeRamp && sgn < 0 && nd.z - 3.9 < 6.0 && nd.x > -232) continue;

        const y0 = nd.y + Math.sin(nd.bank || 0) * (hw * sgn);
        const y1 = nxt.y + Math.sin(nxt.bank || 0) * (hwN * sgn);
        const x0 = nd.x + nd.nx * hw * sgn, z0 = nd.z + nd.nz * hw * sgn;
        const x1 = nxt.x + nxt.nx * hwN * sgn, z1 = nxt.z + nxt.nz * hwN * sgn;

        // 1) Lower Concrete Parapet (-1.6m .. +1.12m)
        bPos.push(x0, y0 - 1.6, z0, x0, y0 + 1.12, z0, x1, y1 - 1.6, z1, x1, y1 + 1.12, z1);
        bUv.push(i * 0.25, 0, i * 0.25, 1, (i + 1) * 0.25, 0, (i + 1) * 0.25, 1);
        bIdx.push(bv, bv + 1, bv + 2, bv + 1, bv + 3, bv + 2);
        bv += 4;

        // 2) Twin-tier Steel Guardrail / Coping (+1.12m .. +1.30m dark gap, +1.30m .. +1.62m steel beam)
        r2Pos.push(x0, y0 + 1.12, z0, x0, y0 + 1.30, z0, x1, y1 + 1.12, z1, x1, y1 + 1.30, z1);
        r2Idx.push(r2v, r2v + 1, r2v + 2, r2v + 1, r2v + 3, r2v + 2);
        r2v += 4;

        rPos.push(x0, y0 + 1.30, z0, x0, y0 + 1.62, z0, x1, y1 + 1.30, z1, x1, y1 + 1.62, z1);
        rIdx.push(rv, rv + 1, rv + 2, rv + 1, rv + 3, rv + 2);
        rv += 4;

        // 3) Urban Sound-Barrier Walls (3.1m total height with lower acoustic metal + upper tinted polycarbonate!)
        const isOuterWall = (nodes === baylineNodes && sgn > 0) || (nodes === oppNodes && sgn < 0);
        const isUrbanStretch = isOuterWall && !nd.inTunnel && !nd.onBridge && (nd.dist < 1600 || nd.dist > 7400);
        if (isUrbanStretch) {
          spPos.push(x0, y0 + 1.62, z0, x0, y0 + 2.35, z0, x1, y1 + 1.62, z1, x1, y1 + 2.35, z1);
          spIdx.push(spv, spv + 1, spv + 2, spv + 1, spv + 3, spv + 2);
          spv += 4;

          pcPos.push(x0, y0 + 2.35, z0, x0, y0 + 3.15, z0, x1, y1 + 2.35, z1, x1, y1 + 3.15, z1);
          pcIdx.push(pcv, pcv + 1, pcv + 2, pcv + 1, pcv + 3, pcv + 2);
          pcv += 4;
          if (i % 2 === 0) postNodes.push({ x: x0, y: y0, z: z0, yaw: Math.atan2(nd.tx, nd.tz), h: 3.18 });
        } else if (i % 3 === 0) {
          postNodes.push({ x: x0, y: y0, z: z0, yaw: Math.atan2(nd.tx, nd.tz), h: 1.65 });
        }
      }
    }
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
    bg.setAttribute('uv', new THREE.Float32BufferAttribute(bUv, 2));
    bg.setIndex(bIdx); bg.computeVertexNormals();
    baylineWorldGroup.add(new THREE.Mesh(bg, wallMat));
    const r2g = new THREE.BufferGeometry();
    r2g.setAttribute('position', new THREE.Float32BufferAttribute(r2Pos, 3));
    r2g.setIndex(r2Idx); r2g.computeVertexNormals();
    baylineWorldGroup.add(new THREE.Mesh(r2g, railDarkMat));
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
    rg.setIndex(rIdx); rg.computeVertexNormals();
    baylineWorldGroup.add(new THREE.Mesh(rg, railMat));

    if (spPos.length > 0) {
      const spg = new THREE.BufferGeometry();
      spg.setAttribute('position', new THREE.Float32BufferAttribute(spPos, 3));
      spg.setIndex(spIdx); spg.computeVertexNormals();
      baylineWorldGroup.add(new THREE.Mesh(spg, soundPanelMat));
    }
    if (pcPos.length > 0) {
      const pcg = new THREE.BufferGeometry();
      pcg.setAttribute('position', new THREE.Float32BufferAttribute(pcPos, 3));
      pcg.setIndex(pcIdx); pcg.computeVertexNormals();
      baylineWorldGroup.add(new THREE.Mesh(pcg, polySoundMat));
    }
    if (postNodes.length > 0) {
      const pDmy = new THREE.Object3D();
      const postIm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.18, 1.0, 0.22), girderMat, postNodes.length);
      postNodes.forEach((p, idx) => {
        pDmy.position.set(p.x, p.y + p.h * 0.5, p.z);
        pDmy.rotation.set(0, p.yaw, 0);
        pDmy.scale.set(1, p.h, 1);
        pDmy.updateMatrix();
        postIm.setMatrixAt(idx, pDmy.matrix);
      });
      postIm.instanceMatrix.needsUpdate = true;
      baylineWorldGroup.add(postIm);
    }
  };
  buildBarriers(baylineNodes, true, true);
  buildBarriers(oppNodes, true, false);
  buildBarriers(exitRamp, false, false);
  buildBarriers(mergeRamp, false, false);
  buildBarriers(k5Nodes, false, false);
  buildBarriers(eastNodes, false, false);
  buildBarriers(k3Nodes, false, false);

  // Diverge / Merge Gore Crash Cushions (Yellow impact attenuators at PA JCT noses)
  [[-1352, 8.2, 14.5], [-252, 8.2, 15.0]].forEach(([gx, gz, gy]) => {
    const cush = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.75, 1.0, 10), yellowMat);
    cush.position.set(gx, gy + 0.5, gz);
    baylineWorldGroup.add(cush);
  });

  const dmy = new THREE.Object3D();
  const medIndices = [];
  for (let j = 0; j < N; j += 2) {
    if (!baylineNodes[j].inTunnel) medIndices.push(j);
  }
  const medIm = new THREE.InstancedMesh(new THREE.BoxGeometry(2.8, 2.2, 12.0), wallMat, medIndices.length);
  const glareIm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.18, 0.68, 1.8), glareMat, medIndices.length);
  medIndices.forEach((j, idx) => {
    const nd = baylineNodes[j];
    const mx = nd.x + nd.nx * (OPP_OFF * 0.5), mz = nd.z + nd.nz * (OPP_OFF * 0.5);
    const yaw = Math.atan2(nd.tx, nd.tz);
    dmy.position.set(mx, nd.y + 0.05, mz);
    dmy.rotation.set(0, yaw, 0);
    dmy.scale.set(1, 1, 1);
    dmy.updateMatrix();
    medIm.setMatrixAt(idx, dmy.matrix);
    dmy.position.set(mx, nd.y + 1.48, mz);
    dmy.updateMatrix();
    glareIm.setMatrixAt(idx, dmy.matrix);
  });
  medIm.instanceMatrix.needsUpdate = true;
  glareIm.instanceMatrix.needsUpdate = true;
  baylineWorldGroup.add(medIm, glareIm);

  const roadClearFromOthers = (px, py, pz, minH = 14.0, skipArr = null) => {
    const arrays = [baylineNodes, oppNodes, exitRamp, mergeRamp, k5Nodes, eastNodes, k3Nodes];
    for (const arr of arrays) {
      if (arr === skipArr) continue;
      const step = arr === baylineNodes || arr === oppNodes ? 2 : 1;
      for (let k = 0; k < arr.length; k += step) {
        const o = arr[k];
        if (Math.hypot(px - o.x, pz - o.z) < minH && o.y < py + 1.5) return false;
      }
    }
    if (skipArr) {
      for (let k = 0; k < skipArr.length; k++) {
        const o = skipArr[k];
        if (Math.hypot(px - o.x, pz - o.z) < 12.0 && o.y < py - 2.5) return false;
      }
    }
    const lotP = BAYLINE_DATA.paLot;
    if (px > lotP.xMin - 12 && px < lotP.xMax + 12 && pz > lotP.zMin - 12 && pz < lotP.zMax + 12) return false;
    return true;
  };
  const pierPts = [];
  for (let j = 0; j < N; j += 12) {
    const nd = baylineNodes[j];
    if (!nd.inTunnel && !nd.onBridge && nd.y > 4.5) {
      const px = nd.x + nd.nx * (OPP_OFF * 0.5), pz = nd.z + nd.nz * (OPP_OFF * 0.5);
      if (roadClearFromOthers(px, nd.y, pz, 16.0, baylineNodes)) {
        pierPts.push({ x: px, y: nd.y, z: pz, yaw: Math.atan2(nd.tx, nd.tz), w: 20.0 });
      }
    }
  }
  [exitRamp, mergeRamp, k5Nodes, eastNodes, k3Nodes].forEach(arr => {
    const margin = (arr === exitRamp || arr === mergeRamp) ? 14 : 16;
    for (let j = margin; j < arr.length - margin; j += 10) {
      const nd = arr[j];
      if (nd.y > 4.5 && roadClearFromOthers(nd.x, nd.y, nd.z, 15.0, arr)) {
        pierPts.push({ x: nd.x, y: nd.y, z: nd.z, yaw: Math.atan2(nd.tx, nd.tz), w: Math.max(5.0, nd.w * 0.65) });
      }
    }
  });
  if (pierPts.length > 0) {
    const colIm = new THREE.InstancedMesh(new THREE.BoxGeometry(3.2, 1, 3.2), pierMat, pierPts.length);
    const capIm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1.8, 3.6), girderMat, pierPts.length);
    pierPts.forEach((p, idx) => {
      const h = Math.max(1, p.y - 1.2);
      dmy.rotation.set(0, p.yaw, 0);
      dmy.position.set(p.x, h * 0.5, p.z);
      dmy.scale.set(1, h, 1);
      dmy.updateMatrix(); colIm.setMatrixAt(idx, dmy.matrix);
      dmy.position.set(p.x, p.y - 1.4, p.z);
      dmy.scale.set(p.w, 1, 1);
      dmy.updateMatrix(); capIm.setMatrixAt(idx, dmy.matrix);
    });
    colIm.instanceMatrix.needsUpdate = true;
    capIm.instanceMatrix.needsUpdate = true;
    baylineWorldGroup.add(colIm, capIm);
  }

  const buildTunnelSpan = (dFrom, dTo) => {
    const span = baylineNodes.filter(n => n.dist >= dFrom && n.dist <= dTo);
    if (span.length < 3) return;
    const wPos = [], wIdx = [], cPos = [], cIdx = [];
    let wv = 0, cv = 0;
    const offL = OPP_OFF - 6.2, offR = 6.2, hWall = 5.95, hRoof = 5.80;
    for (let i = 0; i < span.length - 1; i++) {
      const n0 = span[i], n1 = span[i + 1];
      for (const off of [offL, offR]) {
        const x0 = n0.x + n0.nx * off, z0 = n0.z + n0.nz * off;
        const x1 = n1.x + n1.nx * off, z1 = n1.z + n1.nz * off;
        wPos.push(x0, n0.y - 1.2, z0, x0, n0.y + hWall, z0, x1, n1.y - 1.2, z1, x1, n1.y + hWall, z1);
        wIdx.push(wv, wv + 1, wv + 2, wv + 1, wv + 3, wv + 2);
        wv += 4;
      }
      cPos.push(
        n0.x + n0.nx * offL, n0.y + hRoof, n0.z + n0.nz * offL,
        n0.x + n0.nx * offR, n0.y + hRoof, n0.z + n0.nz * offR,
        n1.x + n1.nx * offL, n1.y + hRoof, n1.z + n1.nz * offL,
        n1.x + n1.nx * offR, n1.y + hRoof, n1.z + n1.nz * offR
      );
      cIdx.push(cv, cv + 1, cv + 2, cv + 1, cv + 3, cv + 2);
      cv += 4;
    }
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(wPos, 3));
    wg.setIndex(wIdx); wg.computeVertexNormals();
    baylineWorldGroup.add(new THREE.Mesh(wg, tunWallMat));
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
    cg.setIndex(cIdx); cg.computeVertexNormals();
    baylineWorldGroup.add(new THREE.Mesh(cg, tunCeilMat));
    [span[0], span[span.length - 1]].forEach(pn => {
      const pg = new THREE.Group();
      pg.position.set(pn.x + pn.nx * (OPP_OFF * 0.5), pn.y, pn.z + pn.nz * (OPP_OFF * 0.5));
      pg.rotation.y = Math.atan2(pn.tx, pn.tz);
      const hdr = new THREE.Mesh(new THREE.BoxGeometry(30.5, 2.4, 2.2), wallMat);
      hdr.position.set(0, 5.9, 0);
      const pColL = new THREE.Mesh(new THREE.BoxGeometry(2.4, 7.6, 2.4), wallMat); pColL.position.set(-14.2, 2.6, 0);
      const pColR = pColL.clone(); pColR.position.x = 14.2;
      const grn = new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.9, 2.3), new THREE.MeshBasicMaterial({ color: 0x16a34a }));
      grn.position.set(7.5, 5.8, 0);
      pg.add(hdr, pColL, pColR, grn);
      baylineWorldGroup.add(pg);
    });
  };
  {
    let tStart = -1;
    for (let j = 0; j < N; j++) {
      if (baylineNodes[j].inTunnel && tStart < 0) tStart = baylineNodes[j].dist;
      else if (!baylineNodes[j].inTunnel && tStart >= 0) {
        buildTunnelSpan(tStart, baylineNodes[j - 1].dist);
        tStart = -1;
      }
    }
  }

  // 3-lane dashed lane markings on BOTH player and opposing carriageways
  const dashGeo = new THREE.BoxGeometry(0.16, 0.025, 2.6);
  const dashCount = Math.floor(N / 5) * 4;
  const dashIm = new THREE.InstancedMesh(dashGeo, laneMat, dashCount);
  let di = 0;
  for (let j = 0; j < N && di + 3 < dashCount; j += 5) {
    for (const nd of [baylineNodes[j], oppNodes[j]]) {
      const yaw = Math.atan2(nd.tx, nd.tz);
      for (const latOff of [-1.75, 1.75]) {
        dmy.position.set(nd.x + nd.nx * latOff, nd.y + Math.sin(nd.bank) * latOff + 0.025, nd.z + nd.nz * latOff);
        dmy.rotation.set(0, yaw, 0);
        dmy.scale.set(1, 1, 1);
        dmy.updateMatrix();
        dashIm.setMatrixAt(di++, dmy.matrix);
      }
    }
  }
  dashIm.count = di;
  dashIm.instanceMatrix.needsUpdate = true;
  baylineWorldGroup.add(dashIm);

  // Shared median twin-arm sodium streetlights (strictly on median, zero floating lights!)
  const poleGeo = new THREE.BoxGeometry(0.22, 8.2, 0.22);
  const lampGeo = new THREE.BoxGeometry(2.6, 0.22, 0.44);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.65, roughness: 0.35 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfdba74 });
  const poleIndices = [], tunLightIndices = [];
  for (let j = 0; j < N; j += 16) {
    if (baylineNodes[j].inTunnel) tunLightIndices.push(j);
    else poleIndices.push(j);
  }
  const poleIm = new THREE.InstancedMesh(poleGeo, poleMat, poleIndices.length);
  const lampIm = new THREE.InstancedMesh(lampGeo, lampMat, poleIndices.length);
  poleIndices.forEach((j, idx) => {
    const nd = baylineNodes[j];
    const mx = nd.x + nd.nx * (OPP_OFF * 0.5), mz = nd.z + nd.nz * (OPP_OFF * 0.5);
    dmy.scale.set(1, 1, 1);
    dmy.rotation.set(0, Math.atan2(nd.tx, nd.tz), 0);
    dmy.position.set(mx, nd.y + 4.1, mz);
    dmy.updateMatrix(); poleIm.setMatrixAt(idx, dmy.matrix);
    dmy.position.set(mx, nd.y + 8.2, mz);
    dmy.updateMatrix(); lampIm.setMatrixAt(idx, dmy.matrix);
  });
  poleIm.instanceMatrix.needsUpdate = true;
  lampIm.instanceMatrix.needsUpdate = true;
  baylineWorldGroup.add(poleIm, lampIm);

  if (tunLightIndices.length > 0) {
    const tLampIm = new THREE.InstancedMesh(new THREE.BoxGeometry(1.6, 0.16, 2.8), lampMat, tunLightIndices.length * 2);
    let ti = 0;
    tunLightIndices.forEach(j => {
      for (const nd of [baylineNodes[j], oppNodes[j]]) {
        dmy.scale.set(1, 1, 1);
        dmy.rotation.set(0, Math.atan2(nd.tx, nd.tz), 0);
        dmy.position.set(nd.x, nd.y + 5.45, nd.z);
        dmy.updateMatrix(); tLampIm.setMatrixAt(ti++, dmy.matrix);
      }
    });
    tLampIm.instanceMatrix.needsUpdate = true;
    baylineWorldGroup.add(tLampIm);
  }

  // Curve Delineators ONLY where barriers exist (never in PA junction openings!)
  const delinPts = [];
  for (let j = 0; j < N; j += 8) {
    const nd = baylineNodes[j];
    if (isMainJuncOpening(nd.x, nd.z)) continue;
    delinPts.push(nd);
  }
  if (delinPts.length > 0) {
    const delIm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.24, 0.42), new THREE.MeshBasicMaterial({ color: 0xf97316 }), delinPts.length);
    delinPts.forEach((nd, idx) => {
      const hw = nd.w * 0.5 + 0.12;
      dmy.rotation.set(0, Math.atan2(nd.tx, nd.tz), 0);
      dmy.scale.set(1, 1, 1);
      dmy.position.set(nd.x + nd.nx * hw, nd.y + Math.sin(nd.bank) * hw + 0.96, nd.z + nd.nz * hw);
      dmy.updateMatrix();
      delIm.setMatrixAt(idx, dmy.matrix);
    });
    delIm.instanceMatrix.needsUpdate = true;
    baylineWorldGroup.add(delIm);
  }

  // Tunnel Jet Fans & Green Emergency Exit Signs inside Subsea Tunnel
  if (tunLightIndices.length > 0) {
    const jetMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.4 });
    const exitMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const jfIm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.55, 0.55, 2.8, 8), jetMat, tunLightIndices.length);
    const exIm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.18, 0.65, 1.4), exitMat, tunLightIndices.length);
    tunLightIndices.forEach((j, idx) => {
      const nd = baylineNodes[j];
      dmy.rotation.set(Math.PI * 0.5, Math.atan2(nd.tx, nd.tz), 0);
      dmy.scale.set(1, 1, 1);
      dmy.position.set(nd.x + nd.nx * 3.2, nd.y + 4.75, nd.z + nd.nz * 3.2);
      dmy.updateMatrix(); jfIm.setMatrixAt(idx, dmy.matrix);
      dmy.rotation.set(0, Math.atan2(nd.tx, nd.tz), 0);
      dmy.position.set(nd.x + nd.nx * 6.2, nd.y + 2.4, nd.z + nd.nz * 6.2);
      dmy.updateMatrix(); exIm.setMatrixAt(idx, dmy.matrix);
    });
    jfIm.instanceMatrix.needsUpdate = true;
    exIm.instanceMatrix.needsUpdate = true;
    baylineWorldGroup.add(jfIm, exIm);
  }

  // Authentic Japanese Shuto Expressway Green Overhead Gantry Signs
  const makeSignTex = (line1, line2, routeCode = 'B') => {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 160;
    const g = c.getContext('2d');
    g.fillStyle = '#046a38';
    g.fillRect(0, 0, 512, 160);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 6;
    g.strokeRect(8, 8, 496, 144);
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(54, 80, 30, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#046a38';
    g.font = 'bold 34px sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(routeCode, 54, 82);
    g.fillStyle = '#ffffff';
    g.textAlign = 'left';
    g.font = 'bold 38px sans-serif';
    g.fillText(line1, 102, 58);
    g.font = 'bold 26px sans-serif';
    g.fillStyle = '#fde047';
    g.fillText(line2, 102, 110);
    return new THREE.CanvasTexture(c);
  };
  const gantrySpecs = [
    { d: 180,   t1: '大黒PA 出口 500m', t2: '湾岸線 東行き / K5 大黒線', code: 'B' },
    { d: 1450,  t1: '横浜ベイブリッジ 80km/h', t2: '東京・羽田 方面  桁下55m', code: 'B' },
    { d: 4650,  t1: '川崎航路・本牧 海底トンネル', t2: 'ヘッドライト点灯  速度注意', code: 'B' },
    { d: 7750,  t1: '本牧JCT  K3 狩場線', t2: '湾岸線 大黒ふ頭 方面', code: 'B' },
  ];
  gantrySpecs.forEach(gs => {
    const nd = baylineNodes.find(n => n.dist >= gs.d);
    if (!nd) return;
    const gg = new THREE.Group();
    gg.position.set(nd.x, nd.y, nd.z);
    gg.rotation.y = Math.atan2(nd.tx, nd.tz);
    const pL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 7.6, 0.32), poleMat); pL.position.set(6.4, 3.8, 0);
    const pR = pL.clone(); pR.position.x = -6.4;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.38, 0.38), poleMat); beam.position.set(0, 7.4, 0);
    const signMat = new THREE.MeshBasicMaterial({ map: makeSignTex(gs.t1, gs.t2, gs.code), side: THREE.DoubleSide });
    const board = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 2.7), signMat);
    board.position.set(0, 6.9, 0.25);
    board.rotation.y = Math.PI;
    const boardBack = board.clone();
    boardBack.position.z = -0.25;
    boardBack.rotation.y = 0;
    gg.add(pL, pR, beam, board, boardBack);
    baylineWorldGroup.add(gg);
  });

  // YOKOHAMA BAY BRIDGE (860m double-deck truss, H-type 175m towers, 11-tier dual-plane fan cables, lower R357 deck)
  const towerMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.45, roughness: 0.30 });
  const towerBlueMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const cableMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.72, roughness: 0.28 });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const trussMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.55, roughness: 0.38 });

  const bridgeNodes = baylineNodes.filter(n => n.onBridge);
  if (bridgeNodes.length > 4) {
    const lPos = [], lIdx = [];
    for (let i = 0; i < bridgeNodes.length; i++) {
      const nd = bridgeNodes[i];
      const mx = nd.x + nd.nx * (OPP_OFF * 0.5), mz = nd.z + nd.nz * (OPP_OFF * 0.5);
      lPos.push(mx - nd.nx * 14.5, nd.y - 6.8, mz - nd.nz * 14.5);
      lPos.push(mx + nd.nx * 14.5, nd.y - 6.8, mz + nd.nz * 14.5);
    }
    for (let i = 0; i < bridgeNodes.length - 1; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      lIdx.push(a, b, c, b, d, c);
    }
    const ldg = new THREE.BufferGeometry();
    ldg.setAttribute('position', new THREE.Float32BufferAttribute(lPos, 3));
    ldg.setIndex(lIdx); ldg.computeVertexNormals();
    baylineWorldGroup.add(new THREE.Mesh(ldg, girderMat));

    const strutIm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.65, 7.2, 0.65), trussMat, Math.ceil(bridgeNodes.length / 2) * 2);
    let sti = 0;
    for (let i = 0; i < bridgeNodes.length && sti + 1 < strutIm.count; i += 2) {
      const nd = bridgeNodes[i];
      const mx = nd.x + nd.nx * (OPP_OFF * 0.5), mz = nd.z + nd.nz * (OPP_OFF * 0.5);
      for (const sgn of [-1, 1]) {
        dmy.position.set(mx + nd.nx * 14.2 * sgn, nd.y - 3.4, mz + nd.nz * 14.2 * sgn);
        dmy.rotation.set(0, 0, 0); dmy.scale.set(1, 1, 1); dmy.updateMatrix();
        strutIm.setMatrixAt(sti++, dmy.matrix);
      }
    }
    strutIm.count = sti;
    strutIm.instanceMatrix.needsUpdate = true;
    baylineWorldGroup.add(strutIm);
  }

  [1750, 2210].forEach(txPos => {
    const tnd = baylineNodes.find(n => Math.abs(n.x - txPos) < 15 && Math.abs(n.z) < 30);
    if (!tnd) return;
    const cxT = tnd.x + tnd.nx * (OPP_OFF * 0.5), czT = tnd.z + tnd.nz * (OPP_OFF * 0.5);
    const tg = new THREE.Group();
    tg.position.set(cxT, 0, czT);
    tg.rotation.y = Math.atan2(tnd.tx, tnd.tz);
    for (const sgn of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(3.4, 135, 4.2), towerMat);
      leg.position.set(16.0 * sgn, 67.5, 0);
      const legTop = new THREE.Mesh(new THREE.BoxGeometry(3.0, 40, 3.8), towerBlueMat);
      legTop.position.set(16.0 * sgn, 155, 0);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.95, 8, 8), beaconMat);
      beacon.position.set(16.0 * sgn, 176.0, 0);
      tg.add(leg, legTop, beacon);
    }
    [48, 118, 166].forEach((cyBeam, bi) => {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(35.0, 4.0, 4.0), bi === 2 ? towerBlueMat : towerMat);
      beam.position.set(0, cyBeam, 0);
      tg.add(beam);
    });
    baylineWorldGroup.add(tg);

    for (const sgn of [-1, 1]) {
      for (let tier = 1; tier <= 11; tier++) {
        const anchorY = 104 + tier * 6.0;
        const topPt = new THREE.Vector3(cxT + tnd.nx * 16.0 * sgn, anchorY, czT + tnd.nz * 16.0 * sgn);
        for (const dir of [-1, 1]) {
          const targetX = tnd.x + dir * (18 + tier * 17.5);
          const dnd = baylineNodes.find(n => Math.abs(n.x - targetX) < 12 && Math.abs(n.z) < 40);
          if (!dnd) continue;
          const dmx = dnd.x + dnd.nx * (OPP_OFF * 0.5), dmz = dnd.z + dnd.nz * (OPP_OFF * 0.5);
          const botPt = new THREE.Vector3(dmx + dnd.nx * 14.2 * sgn, dnd.y + 0.6, dmz + dnd.nz * 14.2 * sgn);
          const len = topPt.distanceTo(botPt);
          const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, len, 5), cableMat);
          cyl.position.copy(topPt).add(botPt).multiplyScalar(0.5);
          cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), botPt.clone().sub(topPt).normalize());
          baylineWorldGroup.add(cyl);
        }
      }
    }
  });

  // TSURUMI TSUBASA BRIDGE (1020m, 183m inverted-Y towers, emerald-green top illumination)
  const tsubasaGlowMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });
  [40, 88].forEach(ei => {
    const nd = eastNodes[ei];
    if (!nd) return;
    const tg = new THREE.Group();
    tg.position.set(nd.x, 0, nd.z);
    tg.rotation.y = Math.atan2(nd.tx, nd.tz);
    const legL = new THREE.Mesh(new THREE.BoxGeometry(3.2, 122, 4.0), towerMat);
    legL.position.set(6.5, 58, 0); legL.rotation.z = 0.095;
    const legR = new THREE.Mesh(new THREE.BoxGeometry(3.2, 122, 4.0), towerMat);
    legR.position.set(-6.5, 58, 0); legR.rotation.z = -0.095;
    const spire = new THREE.Mesh(new THREE.BoxGeometry(3.2, 66, 4.0), tsubasaGlowMat);
    spire.position.set(0, 150, 0);
    const bc = new THREE.Mesh(new THREE.SphereGeometry(1.0, 8, 8), beaconMat);
    bc.position.set(0, 184, 0);
    tg.add(legL, legR, spire, bc);
    baylineWorldGroup.add(tg);
    for (let tier = 1; tier <= 14; tier++) {
      const topPt = new THREE.Vector3(nd.x, 118 + tier * 4.4, nd.z);
      for (const dir of [-1, 1]) {
        const diIdx = Math.max(0, Math.min(eastNodes.length - 1, ei + dir * tier * 2));
        const dnd = eastNodes[diIdx];
        const botPt = new THREE.Vector3(dnd.x, dnd.y + 0.6, dnd.z);
        const len = topPt.distanceTo(botPt);
        if (len < 10) continue;
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, len, 5), cableMat);
        cyl.position.copy(topPt).add(botPt).multiplyScalar(0.5);
        cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), botPt.clone().sub(topPt).normalize());
        baylineWorldGroup.add(cyl);
      }
    }
  });

  // Ocean at y = 0.0m with clean cutout around subsea tunnel corridor
  const oceanMat = new THREE.MeshStandardMaterial({ color: 0x071526, roughness: 0.20, metalness: 0.58 });
  const addOceanRect = (x0, x1, z0, z1, yLevel = 0.0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), oceanMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set((x0 + x1) * 0.5, yLevel, (z0 + z1) * 0.5);
    baylineWorldGroup.add(m);
  };
  addOceanRect(-5400, 740,  -6900, 5100, 0.0);
  addOceanRect(2930,  6600, -6900, 5100, 0.0);
  addOceanRect(740,   2930, -1500, 5100, 0.0);
  addOceanRect(740,   2930, -6900, -1840, 0.0);
  addOceanRect(740,   2930, -1840, -1500, -22.5);
  // Watertight U-trough seawall embankments flanking the ocean cutout
  const seaWallMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 });
  [[740, 2930, -1500], [740, 2930, -1840]].forEach(([sx0, sx1, sz]) => {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(sx1 - sx0, 26, 4), seaWallMat);
    sw.position.set((sx0 + sx1) * 0.5, -10.5, sz);
    baylineWorldGroup.add(sw);
  });
  [[740, -1840, -1500], [2930, -1840, -1500]].forEach(([sx, sz0, sz1]) => {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(4, 26, sz1 - sz0), seaWallMat);
    sw.position.set(sx, -10.5, (sz0 + sz1) * 0.5);
    baylineWorldGroup.add(sw);
  });

  // Reclaimed Port Ground Pads
  const portMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.90 });
  const daikokuIsland = new THREE.Mesh(new THREE.BoxGeometry(1100, 2.3, 620), portMat); daikokuIsland.position.set(-760, 1.15, 220);
  const honmokuIsland = new THREE.Mesh(new THREE.BoxGeometry(1400, 2.3, 750), portMat); honmokuIsland.position.set(-350, 1.15, -1750);
  const shinkoLand = new THREE.Mesh(new THREE.BoxGeometry(920, 2.3, 860), portMat); shinkoLand.position.set(-1480, 1.15, -720);
  const kannaiLand = new THREE.Mesh(new THREE.BoxGeometry(1650, 2.3, 1250), portMat); kannaiLand.position.set(-1450, 1.15, -1450);
  const tsurumiLand = new THREE.Mesh(new THREE.BoxGeometry(1750, 2.3, 980), portMat); tsurumiLand.position.set(1650, 1.15, 780);
  const ogishimaLand = new THREE.Mesh(new THREE.BoxGeometry(1400, 2.3, 1100), portMat); ogishimaLand.position.set(3950, 1.15, 760);
  baylineWorldGroup.add(daikokuIsland, honmokuIsland, shinkoLand, kannaiLand, tsurumiLand, ogishimaLand);

  // Under-Viaduct Scenery: Concrete Pier Footings + Ground-Level Route 357 + Port Logistics Warehouses
  if (pierPts.length > 0) {
    const footIm = new THREE.InstancedMesh(new THREE.BoxGeometry(5.2, 2.6, 5.2), wallMat, pierPts.length);
    pierPts.forEach((p, idx) => {
      dmy.rotation.set(0, p.yaw, 0);
      dmy.position.set(p.x, 1.3, p.z);
      dmy.scale.set(1, 1, 1);
      dmy.updateMatrix(); footIm.setMatrixAt(idx, dmy.matrix);
    });
    footIm.instanceMatrix.needsUpdate = true;
    baylineWorldGroup.add(footIm);
  }
  // Ground-level Route 357 arterial road beneath Daikoku viaduct (y = 2.45m)
  const r357Road = new THREE.Mesh(new THREE.PlaneGeometry(1850, 14), new THREE.MeshStandardMaterial({ map: aspTex, roughness: 0.85 }));
  r357Road.rotation.x = -Math.PI / 2;
  r357Road.position.set(-725, 2.45, -7.5);
  baylineWorldGroup.add(r357Road);
  // Port Logistics Warehouses under/beside Daikoku & Honmoku viaducts
  const whMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78 });
  const whRoofMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.70 });
  [
    [-1260, 380, 130, 12, 48], [-1080, 380, 130, 12, 48], [-900, 380, 130, 12, 48],
    [-640, -120, 140, 14, 52], [-420, -120, 140, 14, 52], [-200, -120, 140, 14, 52],
    [-560, -1440, 120, 12, 44], [-340, -1480, 120, 12, 44]
  ].forEach(([wx, wz, ww, wh, wd]) => {
    const wMesh = new THREE.Mesh(new THREE.BoxGeometry(ww, wh, wd), whMat);
    wMesh.position.set(wx, 2.3 + wh * 0.5, wz);
    const wTop = new THREE.Mesh(new THREE.BoxGeometry(ww + 2, 1.2, wd + 2), whRoofMat);
    wTop.position.set(wx, 2.3 + wh + 0.6, wz);
    baylineWorldGroup.add(wMesh, wTop);
  });

  // Night-Only Simple Lighting Group (completely OFF in Daytime!)
  const nightOnlyGroup = new THREE.Group();
  nightOnlyGroup.visible = (typeof timeOfDay !== 'undefined' ? timeOfDay === 'night' : true);
  baylineWorldGroup.add(nightOnlyGroup);
  baylineWorldGroup.userData.nightOnlyGroup = nightOnlyGroup;

  // Clean untextured architectural building materials (no noisy window textures!)
  const bldgMats = [
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.18 }),
    new THREE.MeshStandardMaterial({ color: 0x263244, roughness: 0.52, metalness: 0.42 }),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.22 }),
  ];
  const winBlueMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
  const nightWarmMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
  const nightCoolMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
  const craneRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });

  // Minato Mirai 21 Landmarks
  const mmGroup = new THREE.Group();
  mmGroup.position.set(-1480, 0, -760);
  const lmMat = bldgMats[1];
  const lmBase = new THREE.Mesh(new THREE.BoxGeometry(58, 120, 58), lmMat); lmBase.position.y = 60;
  const lmMid  = new THREE.Mesh(new THREE.BoxGeometry(46, 100, 46), lmMat); lmMid.position.y = 170;
  const lmTop  = new THREE.Mesh(new THREE.BoxGeometry(34, 72, 34), lmMat); lmTop.position.y = 256;
  mmGroup.add(lmBase, lmMid, lmTop);
  const lmCrown = new THREE.Mesh(new THREE.BoxGeometry(36, 4, 36), new THREE.MeshBasicMaterial({ color: 0x38bdf8 })); lmCrown.position.set(-1480, 292, -760);
  const lmBc = new THREE.Mesh(new THREE.SphereGeometry(1.5, 8, 8), beaconMat); lmBc.position.set(-1480, 298, -760);
  nightOnlyGroup.add(lmCrown, lmBc);
  [[-95, 140, 32], [-150, 110, 28], [-200, 88, 26]].forEach(([qx, qh, qw]) => {
    const qt = new THREE.Mesh(new THREE.BoxGeometry(qw, qh, qw), bldgMats[2]);
    qt.position.set(qx, qh * 0.5, 45);
    mmGroup.add(qt);
    const qtop = new THREE.Mesh(new THREE.BoxGeometry(qw + 0.8, 2.2, qw + 0.8), nightWarmMat);
    qtop.position.set(-1480 + qx, qh, -760 + 45);
    nightOnlyGroup.add(qtop);
  });
  const icTower = new THREE.Mesh(new THREE.CylinderGeometry(18, 28, 140, 12, 1, false, 0, Math.PI), bldgMats[1]);
  icTower.position.set(95, 70, 80);
  mmGroup.add(icTower);

  // Cosmo Clock 21 Giant Ferris Wheel
  const wheelGroup = new THREE.Group();
  wheelGroup.position.set(-105, 64, 155);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(48, 1.8, 8, 36), new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
  const innerRim = new THREE.Mesh(new THREE.TorusGeometry(32, 1.1, 6, 24), new THREE.MeshBasicMaterial({ color: 0xf472b6 }));
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 4, 12), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
  hub.rotation.x = Math.PI * 0.5;
  wheelGroup.add(rim, innerRim, hub);
  for (let sp = 0; sp < 12; sp++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.7, 94, 0.7), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    spoke.rotation.z = (sp / 12) * Math.PI;
    wheelGroup.add(spoke);
  }
  const wheelLegL = new THREE.Mesh(new THREE.BoxGeometry(3.5, 72, 3.5), pierMat);
  wheelLegL.position.set(-16, -32, 0); wheelLegL.rotation.z = -0.24;
  const wheelLegR = wheelLegL.clone(); wheelLegR.position.x = 16; wheelLegR.rotation.z = 0.24;
  wheelGroup.add(wheelLegL, wheelLegR);
  mmGroup.add(wheelGroup);
  baylineWorldGroup.add(mmGroup);
  baylineWorldGroup.userData.cosmoWheel = wheelGroup;

  // Red Brick Warehouses, Marine Tower, Symbol Tower, JERA Twin Chimneys, Gas Tanks, Cranes, Ships
  const brickMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.78 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65 });
  [-1180, -1085].forEach(bxR => {
    const wh = new THREE.Group();
    wh.position.set(bxR, 2.3, -540);
    const body = new THREE.Mesh(new THREE.BoxGeometry(72, 14, 26), brickMat); body.position.y = 7;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(74, 4, 28), roofMat); roof.position.y = 16;
    wh.add(body, roof);
    baylineWorldGroup.add(wh);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(72.5, 1.2, 26.5), nightWarmMat);
    trim.position.set(bxR, 15.8, -540);
    nightOnlyGroup.add(trim);
  });
  const mtGroup = new THREE.Group();
  mtGroup.position.set(-960, 2.3, -1040);
  const mtShaft = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 7.5, 96, 8), towerMat); mtShaft.position.y = 48;
  const mtDeck = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 8.5, 8, 12), new THREE.MeshBasicMaterial({ color: 0x38bdf8 })); mtDeck.position.y = 92;
  const mtSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 2.0, 16, 6), beaconMat); mtSpire.position.y = 104;
  mtGroup.add(mtShaft, mtDeck, mtSpire);
  baylineWorldGroup.add(mtGroup);

  const symGroup = new THREE.Group();
  symGroup.position.set(340, 2.3, -1210);
  const symBody = new THREE.Mesh(new THREE.BoxGeometry(10, 58, 16), towerMat); symBody.position.y = 29;
  const symTop = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 6, 12), new THREE.MeshBasicMaterial({ color: 0xe0f2fe })); symTop.position.y = 58;
  symGroup.add(symBody, symTop);
  baylineWorldGroup.add(symGroup);

  [3760, 3835].forEach(jx => {
    const jg = new THREE.Group();
    jg.position.set(jx, 2.3, 420);
    const ch1 = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 7.0, 150, 12), towerMat); ch1.position.y = 75;
    const chRed = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.2, 40, 12), craneRedMat); chRed.position.y = 170;
    const jBc = new THREE.Mesh(new THREE.SphereGeometry(1.3, 8, 8), beaconMat); jBc.position.y = 192;
    jg.add(ch1, chRed, jBc);
    baylineWorldGroup.add(jg);
  });
  const sphereMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.45 });
  [[3640, 640], [3710, 650], [3780, 640], [1220, 660], [1295, 675], [1370, 660]].forEach(([sx, sz]) => {
    const sp = new THREE.Mesh(new THREE.SphereGeometry(18, 14, 10), sphereMat);
    sp.position.set(sx, 2.3 + 20, sz);
    baylineWorldGroup.add(sp);
  });
  [[-1200, 460], [-1050, 460], [-900, 460], [-740, 460], [-580, 460], [260, -1330], [100, -1350], [-80, -1350], [-260, -1350], [-420, -1350], [1680, 420], [1860, 420], [2040, 420]].forEach(([cxC, czC]) => {
    const cg = new THREE.Group();
    cg.position.set(cxC, 2.3, czC);
    const leg1 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 38, 1.6), craneRedMat); leg1.position.set(-6, 19, 0);
    const leg2 = leg1.clone(); leg2.position.x = 6;
    const boom = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 48), craneRedMat); boom.position.set(0, 32, 12);
    const topLight = new THREE.Mesh(new THREE.SphereGeometry(0.6, 6, 6), beaconMat); topLight.position.set(0, 39, 0);
    cg.add(leg1, leg2, boom, topLight);
    baylineWorldGroup.add(cg);
  });

  const ship = new THREE.Group();
  ship.position.set(1980, 0, 320);
  ship.rotation.y = Math.PI * 0.04;
  const hull = new THREE.Mesh(new THREE.BoxGeometry(36, 12, 210), new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.6 })); hull.position.y = 6;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(34, 1.5, 204), new THREE.MeshStandardMaterial({ color: 0x334155 })); deck.position.y = 12.5;
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(30, 24, 22), towerMat); bridge.position.set(0, 24, -72);
  const brWin = new THREE.Mesh(new THREE.BoxGeometry(28, 2.8, 22.5), winBlueMat); brWin.position.set(0, 32, -72);
  const cargo = new THREE.Mesh(new THREE.BoxGeometry(28, 11, 130), new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.6 })); cargo.position.set(0, 18.5, 18);
  ship.add(hull, deck, bridge, brWin, cargo);
  baylineWorldGroup.add(ship);
  baylineWorldGroup.userData.bayShip = ship;

  // Clean untextured city skyline (with zero road/ramp overlap) + simple night-only accent bands
  const isBldgClear = (bx, bz, rad) => {
    const lotP = BAYLINE_DATA.paLot;
    if (bx > lotP.xMin - rad - 30 && bx < lotP.xMax + rad + 30 && bz > lotP.zMin - rad - 30 && bz < lotP.zMax + rad + 30) return false;
    for (const arr of [baylineNodes, oppNodes, exitRamp, mergeRamp, k5Nodes, eastNodes, k3Nodes]) {
      const step = (arr === baylineNodes || arr === oppNodes) ? 3 : 1;
      for (let k = 0; k < arr.length; k += step) {
        const o = arr[k];
        if (Math.hypot(bx - o.x, bz - o.z) < rad + o.w * 0.5 + 16.0) return false;
      }
    }
    return true;
  };
  const bldgBuckets = [[], [], []];
  let seed = 1337;
  const srand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  for (let j = 0; j < N; j += 7) {
    const nd = baylineNodes[j];
    if (nd.inTunnel || nd.onBridge) continue;
    for (const side of [-1, 1]) {
      for (let row = 0; row < 2; row++) {
        const off = (row === 0 ? 52 : 122) + srand() * 48;
        const bx = nd.x + nd.nx * off * side + (srand() - 0.5) * 18;
        const bz = nd.z + nd.nz * off * side + (srand() - 0.5) * 18;
        const bw = 20 + Math.floor(srand() * 24);
        const bd = 20 + Math.floor(srand() * 24);
        const rad = Math.hypot(bw * 0.5, bd * 0.5);
        if (!isBldgClear(bx, bz, rad)) continue;
        const h = (row === 0 ? 28 : 46) + Math.floor(srand() * (row === 0 ? 78 : 112));
        bldgBuckets[Math.floor(srand() * 3)].push({ x: bx, z: bz, h, w: bw, d: bd });
      }
    }
  }
  [
    [-1650, -780,  460, 420, 65],
    [-1450, -1380, 620, 480, 75],
    [-680,  -950,  520, 360, 50],
    [1650,  780,   760, 420, 60],
    [-2650, -680,  420, 680, 55],
    [-720,  -2550, 920, 380, 55],
  ].forEach(([cxC, czC, rxC, rzC, cntC]) => {
    for (let k = 0; k < cntC; k++) {
      const bx = cxC + (srand() * 2 - 1) * rxC;
      const bz = czC + (srand() * 2 - 1) * rzC;
      const bw = 22 + Math.floor(srand() * 28);
      const bd = 22 + Math.floor(srand() * 28);
      const rad = Math.hypot(bw * 0.5, bd * 0.5);
      if (!isBldgClear(bx, bz, rad)) continue;
      const h = 36 + Math.floor(srand() * 125);
      bldgBuckets[k % 3].push({ x: bx, z: bz, h, w: bw, d: bd });
    }
  });

  const nightBands = [];
  const beaconList = [];
  bldgBuckets.forEach((arr, bi) => {
    if (arr.length === 0) return;
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), bldgMats[bi], arr.length);
    arr.forEach((b, idx) => {
      dmy.rotation.set(0, 0, 0);
      dmy.position.set(b.x, b.h * 0.5, b.z);
      dmy.scale.set(b.w, b.h, b.d);
      dmy.updateMatrix();
      im.setMatrixAt(idx, dmy.matrix);
      if (b.h > 45) nightBands.push(b);
      if (b.h > 85) beaconList.push(b);
    });
    im.instanceMatrix.needsUpdate = true;
    baylineWorldGroup.add(im);
  });
  if (nightBands.length > 0) {
    const nbWarm = new THREE.InstancedMesh(new THREE.BoxGeometry(1.01, 0.55, 1.01), nightWarmMat, nightBands.length);
    const nbCool = new THREE.InstancedMesh(new THREE.BoxGeometry(1.01, 0.55, 1.01), nightCoolMat, nightBands.length);
    nightBands.forEach((b, idx) => {
      dmy.rotation.set(0, 0, 0);
      dmy.position.set(b.x, b.h * 0.72, b.z); dmy.scale.set(b.w, 1, b.d); dmy.updateMatrix(); nbWarm.setMatrixAt(idx, dmy.matrix);
      dmy.position.set(b.x, b.h * 0.94, b.z); dmy.scale.set(b.w, 1, b.d); dmy.updateMatrix(); nbCool.setMatrixAt(idx, dmy.matrix);
    });
    nbWarm.instanceMatrix.needsUpdate = true;
    nbCool.instanceMatrix.needsUpdate = true;
    nightOnlyGroup.add(nbWarm, nbCool);
  }
  if (beaconList.length > 0) {
    const bcIm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.55, 6, 6), beaconMat, beaconList.length);
    beaconList.forEach((b, idx) => {
      dmy.rotation.set(0, 0, 0);
      dmy.position.set(b.x, b.h + 0.6, b.z); dmy.scale.set(1, 1, 1); dmy.updateMatrix();
      bcIm.setMatrixAt(idx, dmy.matrix);
    });
    bcIm.instanceMatrix.needsUpdate = true;
    nightOnlyGroup.add(bcIm);
  }

  // Daikoku PA Parking Lot at y = 2.5m (with zero-gap perimeter walls!)
  const lot = BAYLINE_DATA.paLot;
  const lotY = lot.y || 2.5;
  const lotW = lot.xMax - lot.xMin, lotD = lot.zMax - lot.zMin;
  const lotCx = (lot.xMin + lot.xMax) * 0.5, lotCz = (lot.zMin + lot.zMax) * 0.5;
  const paAspTex = aspTex.clone();
  paAspTex.needsUpdate = true;
  paAspTex.repeat.set(lotW / 12, lotD / 12);
  const lotMesh = new THREE.Mesh(new THREE.PlaneGeometry(lotW, lotD), new THREE.MeshStandardMaterial({ map: paAspTex, roughness: 0.86 }));
  lotMesh.rotation.x = -Math.PI / 2;
  lotMesh.position.set(lotCx, lotY + 0.01, lotCz);
  lotMesh.receiveShadow = true;
  baylineWorldGroup.add(lotMesh);

  // Gate is at z = 190.1 .. 197.9 (exitRamp & mergeRamp width=7.8 centered at z=194)
  const paWalls = [
    [lotCx, lot.zMin, lotW, 1.0],
    [lotCx, lot.zMax, lotW, 1.0],
    [lot.xMin, 251.45, 1.0, lot.zMax - 197.9],
    [lot.xMin, 187.55, 1.0, 5.1],
    [lot.xMax, 251.45, 1.0, lot.zMax - 197.9],
    [lot.xMax, 187.55, 1.0, 5.1],
  ];
  paWalls.forEach(([wx, wz, ww, wd]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(ww, 1.1, wd), wallMat);
    m.position.set(wx, lotY + 0.55, wz);
    baylineWorldGroup.add(m);
  });

  const stallGeo = new THREE.BoxGeometry(0.14, 0.02, 5.0);
  const stallZs = [206.0, 232.0, 237.0, 256.0];
  const stallCount = 104 * stallZs.length;
  const stallIm = new THREE.InstancedMesh(stallGeo, laneMat, stallCount);
  let si = 0;
  for (const sz of stallZs) {
    for (let sx = -1010; sx <= -750; sx += 2.5) {
      if (si >= stallCount) break;
      dmy.rotation.set(0, 0, 0); dmy.scale.set(1, 1, 1);
      dmy.position.set(sx, lotY + 0.02, sz); dmy.updateMatrix();
      stallIm.setMatrixAt(si++, dmy.matrix);
    }
  }
  stallIm.count = si;
  stallIm.instanceMatrix.needsUpdate = true;
  baylineWorldGroup.add(stallIm);

  const paBldg = new THREE.Mesh(new THREE.BoxGeometry(68, 7.0, 18), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 }));
  paBldg.position.set(-880, lotY + 3.5, 278);
  const paGlass = new THREE.Mesh(new THREE.BoxGeometry(56, 3.2, 0.4), winBlueMat);
  paGlass.position.set(-880, lotY + 2.1, 268.9);
  const paCanopy = new THREE.Mesh(new THREE.BoxGeometry(70, 0.5, 5.5), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 }));
  paCanopy.position.set(-880, lotY + 4.3, 266.5);
  const paSign = new THREE.Mesh(new THREE.BoxGeometry(30, 2.2, 0.5), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  paSign.position.set(-880, lotY + 8.2, 269);
  baylineWorldGroup.add(paBldg, paGlass, paCanopy, paSign);

  [-965, -880, -795].forEach(lx => {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 18, 6), poleMat);
    mast.position.set(lx, lotY + 9, 264.5);
    const head = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.6, 1.4), lampMat);
    head.position.set(lx, lotY + 18.2, 264.5);
    baylineWorldGroup.add(mast, head);
  });

  const meetStalls = [
    { car: jdmGroup, x: -955, z: 232.0, yaw: Math.PI },
    { car: coupeGroup, x: -948, z: 232.0, yaw: Math.PI },
    { car: crownGroup, x: -940, z: 232.0, yaw: 0 },
    { car: hatchGroup, x: -835, z: 232.0, yaw: Math.PI },
    { car: wagonrGroup, x: -828, z: 232.0, yaw: Math.PI },
  ];
  // Register solid PA colliders (building, canopy, 3 light masts, 5 meet cars, 2 gore crash cushions)
  // NOTE: the canopy is a roof 4m above the ground (no pillars), so it must NOT have a ground-level collider.
  baylineWorldGroup.userData.paBoxCols = [
    { x: -880, z: 278, hw: 34.5, hd: 9.5, y: lotY },
    ...meetStalls.map(ms => ({ x: ms.x, z: ms.z, hw: 1.05, hd: 2.25, y: lotY }))
  ];
  baylineWorldGroup.userData.paCylCols = [
    { x: -965, z: 264.5, r: 0.40, y: lotY },
    { x: -880, z: 264.5, r: 0.40, y: lotY },
    { x: -795, z: 264.5, r: 0.40, y: lotY },
    { x: -1352, z: 8.2, r: 1.25, y: 14.5 },
    { x: -252, z: 8.2, r: 1.25, y: 15.0 }
  ];
  meetStalls.forEach(ms => {
    if (!ms.car) return;
    const cl = ms.car.clone();
    cl.visible = true;
    cl.position.set(ms.x, lotY, ms.z);
    cl.rotation.y = ms.yaw;
    baylineWorldGroup.add(cl);
  });

  // Realistic Shuto Expressway Traffic:
  // 220 simulated vehicles (110 same-dir + 110 opposing) with IDM car-following & clustering,
  // rendered via a lightweight 32-car LOD Pool of EXISTING detailed car models (0 draw-call explosion!).
  const trPoolTemplates = [
    { id: 0, grp: jdmGroup,    hw: 0.92, hl: 2.18 },
    { id: 1, grp: coupeGroup,  hw: 0.89, hl: 2.12 },
    { id: 2, grp: crownGroup,  hw: 0.90, hl: 2.40 },
    { id: 3, grp: hatchGroup,  hw: 0.87, hl: 2.02 },
    { id: 4, grp: wagonrGroup, hw: 0.80, hl: 1.72 },
    { id: 5, grp: r33Group,    hw: 0.94, hl: 2.34 },
  ].filter(t => t.grp);

  const baylineTrafficPool = [[], [], [], [], [], []];
  if (!baylineWorldGroup.userData.trafficPoolGroup) {
    const pg = new THREE.Group();
    baylineWorldGroup.add(pg);
    baylineWorldGroup.userData.trafficPoolGroup = pg;
  }
  const poolGroup = baylineWorldGroup.userData.trafficPoolGroup;
  // 6 models x 6 clones = 36 pooled detailed cars (only nearby <=32 visible at once!)
  trPoolTemplates.forEach((tmpl, ti) => {
    for (let c = 0; c < 8; c++) {
      const rig = buildTrafficCarRig(tmpl);
      poolGroup.add(rig.mesh);
      baylineTrafficPool[ti].push(rig);
    }
  });
  baylineWorldGroup.userData.trafficPool = baylineTrafficPool;
  baylineWorldGroup.userData.trPoolTemplates = trPoolTemplates;

  const OPP_CNT = 110, SAME_CNT = 110;
  const lanes = [-3.5, 0.0, 3.5]; // -3.5: passing (right), 0: center, +3.5: cruising (left)
  const laneSpeeds = [138 / 3.6, 114 / 3.6, 95 / 3.6];
  const mPerNode = 14870 / N;

  // Seeded natural clustered distribution (realistic highway platoons & gaps)
  let tSeed = 4242;
  const tRand = () => { tSeed = (tSeed * 16807) % 2147483647; return (tSeed - 1) / 2147483646; };

  let oppF = 8.0;
  for (let k = 0; k < OPP_CNT; k++) {
    const tmplIdx = k % trPoolTemplates.length;
    const lIdx = k % 3;
    oppF = (oppF + (12 + tRand() * 34) / mPerNode) % N;
    baylineTrafficCars.push({
      tmplIdx,
      hw: trPoolTemplates[tmplIdx].hw,
      hl: trPoolTemplates[tmplIdx].hl,
      nodeF: oppF,
      laneOff: lanes[lIdx],
      baseSpeed: laneSpeeds[lIdx] + (tRand() - 0.5) * 3.5,
      speedMps: laneSpeeds[lIdx],
      hitTimer: 0, hitLat: 0, hitYaw: 0
    });
  }

  let sameF = 18.0;
  for (let k = 0; k < SAME_CNT; k++) {
    const tmplIdx = (k + 2) % trPoolTemplates.length;
    const lIdx = k % 3;
    // Platoon clustering: 30% tight cluster, 70% wider gap
    const gapM = (k % 3 === 0) ? (14 + tRand() * 14) : (26 + tRand() * 44);
    sameF = (sameF + gapM / mPerNode) % N;
    const bSpd = laneSpeeds[lIdx] + (tRand() - 0.5) * 4.0;
    baylineSameTrafficCars.push({
      tmplIdx,
      hw: trPoolTemplates[tmplIdx].hw,
      hl: trPoolTemplates[tmplIdx].hl,
      nodeF: sameF,
      laneOff: lanes[lIdx],
      targetLaneOff: lanes[lIdx],
      laneCooldown: tRand() * 5.0,
      baseSpeed: bSpd,
      speedMps: bSpd,
      hitTimer: 0, hitLat: 0, hitYaw: 0, hitLatVel: 0
    });
  }
}

// Lightweight 1-mesh-group LOD proxy pool for distant traffic (> 90m..260m)
