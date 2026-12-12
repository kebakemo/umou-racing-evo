'use strict';
function buildCrownClassASedan(bp, targetGroup, wheelOut) {
  const MM = 0.001;
  // Natural automotive clearcoat (smooth reflections without harsh zebra artifacts!)
  const paintMat = (typeof THREE.MeshPhysicalMaterial === 'function')
    ? new THREE.MeshPhysicalMaterial({ color: bp.paintHex, roughness: 0.15, metalness: 0.52, clearcoat: 1.0, clearcoatRoughness: 0.035, normalMap: AUTO_PART_TEX.flakeNormalTex, normalScale: new THREE.Vector2(0.12, 0.12), clearcoatNormalMap: AUTO_PART_TEX.orangePeelNormalTex, clearcoatNormalScale: new THREE.Vector2(0.07, 0.07), envMapIntensity: 1.80, side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({ color: bp.paintHex, roughness: 0.20, metalness: 0.24, envMapIntensity: 1.0, side: THREE.DoubleSide });
  streetPaintMats.push(paintMat);
  targetGroup.userData.paintMat = paintMat;

  const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x10151e, roughness: 0.52, metalness: 0.16, envMapIntensity: 0.55, side: THREE.DoubleSide });
  const mattePlasticMat = new THREE.MeshStandardMaterial({ color: 0x171c26, roughness: 0.78, metalness: 0.08, envMapIntensity: 0.35, side: THREE.DoubleSide });
  const grilleMeshMat = new THREE.MeshStandardMaterial({ map: AUTO_PART_TEX.carbonTex, bumpMap: AUTO_PART_TEX.carbonTex, bumpScale: 0.003, color: 0x1b212c, roughness: 0.45, metalness: 0.40, envMapIntensity: 0.75, side: THREE.DoubleSide });
  const shutMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.82, side: THREE.DoubleSide });
  const chromeMat = (typeof THREE.MeshPhysicalMaterial === 'function')
    ? new THREE.MeshPhysicalMaterial({ map: AUTO_PART_TEX.tiTex, color: 0xf8fafc, roughness: 0.08, metalness: 0.94, clearcoat: 0.6, envMapIntensity: 1.5, side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({ map: AUTO_PART_TEX.tiTex, color: 0xf8fafc, roughness: 0.10, metalness: 0.94, envMapIntensity: 1.45, side: THREE.DoubleSide });
  const blackChromeMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.16, metalness: 0.86, envMapIntensity: 1.35, side: THREE.DoubleSide });
  const glassMat = (typeof THREE.MeshPhysicalMaterial === 'function')
    ? new THREE.MeshPhysicalMaterial({ color: 0x040508, roughness: 0.03, metalness: 0.02, transparent: true, opacity: 0.92, clearcoat: 1.0, clearcoatRoughness: 0.02, reflectivity: 0.55, envMapIntensity: 0.28, side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({ color: 0x0e1522, roughness: 0.10, metalness: 0.35, transparent: true, opacity: 0.78, side: THREE.DoubleSide });
  const clearPolyMat = (typeof THREE.MeshPhysicalMaterial === 'function')
    ? new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.05, metalness: 0.06, transparent: true, opacity: 0.34, clearcoat: 0.9, clearcoatRoughness: 0.05, envMapIntensity: 1.4, side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.10, metalness: 0.40, transparent: true, opacity: 0.36, side: THREE.DoubleSide });
  const rubyTailCoverMat = (typeof THREE.MeshPhysicalMaterial === 'function')
    ? new THREE.MeshPhysicalMaterial({ map: AUTO_PART_TEX.flutedLensTex, color: 0xb91c1c, roughness: 0.08, metalness: 0.10, transparent: true, opacity: 0.56, clearcoat: 0.9, clearcoatRoughness: 0.05, envMapIntensity: 1.35, side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({ map: AUTO_PART_TEX.flutedLensTex, color: 0xb91c1c, roughness: 0.12, transparent: true, opacity: 0.62, side: THREE.DoubleSide });
  const interiorMat = new THREE.MeshStandardMaterial({ color: 0x181e29, roughness: 0.88 });
  const headHidMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xe0f2fe, emissiveIntensity: 0.65, roughness: 0.06, metalness: 0.2 });
  const ledBarMat = new THREE.MeshBasicMaterial({ color: 0xf0f9ff });
  const amberMat = new THREE.MeshStandardMaterial({ map: AUTO_PART_TEX.flutedLensTex, color: 0xd97706, emissive: 0xf59e0b, emissiveIntensity: 0.32, roughness: 0.10, metalness: 0.22, side: THREE.DoubleSide });
  const revMat = new THREE.MeshStandardMaterial({ map: AUTO_PART_TEX.flutedLensTex, color: 0xf1f5f9, emissive: 0xffffff, emissiveIntensity: 0.30, roughness: 0.08, metalness: 0.18, side: THREE.DoubleSide });
  const fogMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfef08a, emissiveIntensity: 0.42, roughness: 0.08 });
  const refRedMat = new THREE.MeshStandardMaterial({ map: AUTO_PART_TEX.flutedLensTex, color: 0xb91c1c, emissive: 0x7f1d1d, emissiveIntensity: 0.28, roughness: 0.12 });

  function makeCrownPlateTex() {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 6; ctx.strokeRect(4, 4, 248, 120);
    ctx.fillStyle = '#15803d';
    ctx.font = 'bold 24px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('品川 300', 128, 38);
    ctx.font = 'bold 46px monospace';
    ctx.fillText('ち 18-00', 128, 96);
    return new THREE.CanvasTexture(c);
  }
  const plateTex = makeCrownPlateTex();
  const plateMat = plateTex
    ? new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.35, metalness: 0.05 })
    : new THREE.MeshBasicMaterial({ color: 0xf8fafc });

  function catmull(p0, p1, p2, p3, t) {
    const s = 0.24;
    const m1 = s * (p2 - p0), m2 = s * (p3 - p1);
    const t2 = t * t, t3 = t2 * t;
    return (2*t3 - 3*t2 + 1)*p1 + (t3 - 2*t2 + t)*m1 + (-2*t3 + 3*t2)*p2 + (t3 - t2)*m2;
  }
  function sampleKeys(keys, z) {
    if (z <= keys[0].z) return keys[0];
    if (z >= keys[keys.length - 1].z) return keys[keys.length - 1];
    let i = 0;
    while (i < keys.length - 2 && z > keys[i + 1].z) i++;
    const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(keys.length - 1, i + 2)];
    const t = (z - k1.z) / (k2.z - k1.z || 1);
    const o = { z };
    for (const p of Object.keys(k1)) if (p !== 'z') o[p] = catmull(k0[p], k1[p], k2[p], k3[p], t);
    return o;
  }
  const smoothstep = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

  // Refined Executive FR Sedan Proportions (Shorter sleek front overhang z=+2.28m, wider 1.30m roof, sharper lights!)
  const CROWN_STATIONS = [
    { z: -2.420, yTop: 0.885, yBelt: 0.875, yMid: 0.610, yBot: 0.305, wMid: 0.785, wBelt: 0.745, wRoof: 0.640, wBot: 0.725 },
    { z: -2.260, yTop: 0.915, yBelt: 0.905, yMid: 0.612, yBot: 0.255, wMid: 0.855, wBelt: 0.802, wRoof: 0.665, wBot: 0.790 },
    { z: -1.960, yTop: 0.950, yBelt: 0.938, yMid: 0.618, yBot: 0.218, wMid: 0.886, wBelt: 0.822, wRoof: 0.665, wBot: 0.822 },
    { z: -1.680, yTop: 0.985, yBelt: 0.948, yMid: 0.622, yBot: 0.210, wMid: 0.896, wBelt: 0.828, wRoof: 0.660, wBot: 0.840 },
    { z: -1.510, yTop: 1.075, yBelt: 0.950, yMid: 0.625, yBot: 0.205, wMid: 0.902, wBelt: 0.832, wRoof: 0.655, wBot: 0.852 },
    { z: -0.980, yTop: 1.395, yBelt: 0.946, yMid: 0.605, yBot: 0.205, wMid: 0.892, wBelt: 0.824, wRoof: 0.648, wBot: 0.832 },
    { z: -0.250, yTop: 1.460, yBelt: 0.938, yMid: 0.595, yBot: 0.205, wMid: 0.890, wBelt: 0.822, wRoof: 0.645, wBot: 0.828 },
    { z:  0.280, yTop: 1.438, yBelt: 0.932, yMid: 0.595, yBot: 0.205, wMid: 0.890, wBelt: 0.822, wRoof: 0.648, wBot: 0.828 },
    { z:  1.000, yTop: 0.942, yBelt: 0.922, yMid: 0.592, yBot: 0.205, wMid: 0.895, wBelt: 0.826, wRoof: 0.695, wBot: 0.838 },
    { z:  1.340, yTop: 0.902, yBelt: 0.882, yMid: 0.585, yBot: 0.205, wMid: 0.902, wBelt: 0.830, wRoof: 0.708, wBot: 0.850 },
    { z:  1.800, yTop: 0.825, yBelt: 0.802, yMid: 0.555, yBot: 0.212, wMid: 0.882, wBelt: 0.812, wRoof: 0.702, wBot: 0.825 },
    { z:  2.120, yTop: 0.740, yBelt: 0.718, yMid: 0.520, yBot: 0.228, wMid: 0.848, wBelt: 0.785, wRoof: 0.680, wBot: 0.790 },
    { z:  2.280, yTop: 0.645, yBelt: 0.625, yMid: 0.475, yBot: 0.250, wMid: 0.785, wBelt: 0.730, wRoof: 0.635, wBot: 0.725 }
  ];

  const fAxZ = 1.340, rAxZ = -1.510, rf = 0.360, rr = 0.360, archCY = 0.334;

  function evalCrown(z, s, outOffset = 0) {
    const st = sampleKeys(CROWN_STATIONS, z);
    let yArch = st.yBot;
    const df = Math.abs(z - fAxZ), dr = Math.abs(z - rAxZ);
    if (df < rf) yArch = Math.max(yArch, archCY + Math.sqrt(Math.max(0, rf * rf - df * df)));
    if (dr < rr) yArch = Math.max(yArch, archCY + Math.sqrt(Math.max(0, rr * rr - dr * dr)));

    let x = 0, y = 0;
    if (s <= 0.22) {
      const t = s / 0.22;
      const ang = t * Math.PI * 0.5;
      x = st.wRoof * Math.sin(ang);
      const drop = (st.yTop - st.yBelt) * 0.06 + 0.022;
      y = st.yTop - drop * (1 - Math.cos(ang));
    } else if (s <= 0.46) {
      const t = (s - 0.22) / 0.24;
      const sm = t * t * (3 - 2 * t);
      const yTopEdge = st.yTop - ((st.yTop - st.yBelt) * 0.06 + 0.022);
      const bow = 0.014 * Math.sin(t * Math.PI);
      x = st.wRoof + (st.wBelt - st.wRoof) * Math.sin(t * Math.PI * 0.5) + bow;
      y = yTopEdge + (st.yBelt - yTopEdge) * sm;
    } else if (s <= 0.72) {
      const t = (s - 0.46) / 0.26;
      const sm = t * t * (3 - 2 * t);
      const yMidEff = Math.max(yArch + 0.045, st.yMid);
      y = st.yBelt + (yMidEff - st.yBelt) * sm;
      x = st.wBelt + (st.wMid - st.wBelt) * Math.sin(t * Math.PI * 0.5);
    } else {
      const t = (s - 0.72) / 0.28;
      const sm = t * t * (3 - 2 * t);
      const yMidEff = Math.max(yArch + 0.045, st.yMid);
      y = yMidEff + (yArch - yMidEff) * sm;
      x = st.wMid + (st.wBot - st.wMid) * (t * t);
    }

    let zOut = z;
    if (z > 2.10) {
      const k = (z - 2.10) / (2.28 - 2.10);
      zOut += 0.028 * Math.sin(k * Math.PI) * (1 - Math.min(1, x / 0.85));
    } else if (z < -2.22) {
      const k = (-2.22 - z) / (2.42 - 2.22);
      zOut -= 0.022 * Math.sin(k * Math.PI) * (1 - Math.min(1, x / 0.85));
    }

    if (outOffset !== 0) {
      const nx = s < 0.15 ? s / 0.15 * 0.4 : 1.0;
      const ny = s < 0.22 ? 0.9 : (s < 0.46 ? 0.45 : 0.05);
      const len = Math.hypot(nx, ny) || 1;
      x += (nx / len) * outOffset;
      y += (ny / len) * outOffset;
    }
    return [x, y, zOut];
  }

  function buildCrownLoft(nz, ns, evalFn, mat, castShadow = true, fullSpan = false) {
    if (!fullSpan) {
      for (const side of [1, -1]) {
        const pos = [], uvs = [], idx = [];
        for (let iz = 0; iz <= nz; iz++) {
          const u = iz / nz;
          for (let is = 0; is <= ns; is++) {
            const v = is / ns;
            const p = evalFn(u, v);
            pos.push(p[0] * side, p[1], p[2]);
            uvs.push(u, v);
          }
        }
        const stride = ns + 1;
        for (let iz = 0; iz < nz; iz++) {
          for (let is = 0; is < ns; is++) {
            const a = iz * stride + is, b = a + 1, c = a + stride, d = c + 1;
            if (side === 1) idx.push(a, b, d, a, d, c);
            else idx.push(a, d, b, a, c, d);
          }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        g.setIndex(idx);
        g.computeVertexNormals();
        const m = new THREE.Mesh(g, mat);
        m.castShadow = castShadow;
        m.receiveShadow = true;
        targetGroup.add(m);
      }
    } else {
      const pos = [], uvs = [], idx = [];
      const nsFull = ns * 2;
      for (let iz = 0; iz <= nz; iz++) {
        const u = iz / nz;
        for (let j = 0; j <= nsFull; j++) {
          const frac = j / nsFull;
          const side = frac < 0.5 ? -1 : 1;
          const v = Math.abs(frac - 0.5) * 2.0;
          const p = evalFn(u, v);
          pos.push(p[0] * side, p[1], p[2]);
          uvs.push(u, frac);
        }
      }
      const stride = nsFull + 1;
      for (let iz = 0; iz < nz; iz++) {
        for (let j = 0; j < nsFull; j++) {
          const a = iz * stride + j, b = a + 1, c = a + stride, d = c + 1;
          idx.push(a, d, b, a, c, d);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat);
      m.castShadow = castShadow;
      m.receiveShadow = true;
      targetGroup.add(m);
    }
  }

  const crownFrontZ = 2.280 + 0.028 + 0.026; // ~2.334m
  const crownRearZ  = -2.420 - 0.022 - 0.020; // ~-2.462m
  const getCrownFrontCapZ = (xAbs) => {
    const r = Math.min(1.0, xAbs / 0.78);
    return 2.280 + 0.028 * (1 - r) + 0.026 * Math.sqrt(Math.max(0, 1 - r * r));
  };
  const getCrownRearCapZ = (xAbs) => {
    const r = Math.min(1.0, xAbs / 0.78);
    return -2.420 - 0.022 * (1 - r) - 0.020 * Math.sqrt(Math.max(0, 1 - r * r));
  };

  // [1] Master 3-Box FR Sedan Body Shell (-2.420 to +2.280 -> L=4.70m, balanced overhangs!)
  buildCrownLoft(72, 28, (u, v) => evalCrown(-2.420 + u * 4.700, v), paintMat, true, true);
  buildCrownLoft(14, 22, (u, v) => {
    const edge = evalCrown(2.280, v);
    const r = 1 - u;
    const bulge = 0.026 * Math.sin(u * Math.PI * 0.5) * Math.sin(v * Math.PI);
    return [edge[0] * r, edge[1], edge[2] + bulge];
  }, paintMat, true);
  buildCrownLoft(14, 22, (u, v) => {
    const edge = evalCrown(-2.420, v);
    const r = 1 - u;
    const bulge = 0.020 * Math.sin(u * Math.PI * 0.5) * Math.sin(v * Math.PI);
    return [edge[0] * r, edge[1], edge[2] - bulge];
  }, paintMat, true);

  // [2] Interior Cabin Silhouette
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.16, 0.30), interiorMat);
  dash.position.set(0, 0.90, 0.54);
  const steering = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.018, 8, 16), interiorMat);
  steering.rotation.x = 0.38; steering.position.set(-0.32, 1.00, 0.28);
  targetGroup.add(dash, steering);
  for (const sx of [1, -1]) {
    [0.00, -0.74].forEach((sz) => {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.12), interiorMat);
      seat.position.set(sx * 0.28, 0.95, sz); seat.rotation.x = -0.14;
      const hr = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.11, 12), interiorMat);
      hr.position.set(sx * 0.28, 1.20, sz - 0.04);
      targetGroup.add(seat, hr);
    });
  }

  // [3] Flush 3-Box Glazing, Gloss-Black B-Pillar & Chrome Window Surround
  buildCrownLoft(20, 16, (u, v) => {
    const z = 0.30 + u * (1.00 - 0.30);
    return evalCrown(z, v * (0.215 - 0.025 * Math.pow(u, 2.0)), 0.008);
  }, glassMat, false, true);
  buildCrownLoft(20, 16, (u, v) => {
    const z = -1.64 + u * (-1.00 - (-1.64));
    return evalCrown(z, v * (0.215 - 0.020 * Math.pow(1 - u, 2.0)), 0.008);
  }, glassMat, false, true);
  buildCrownLoft(18, 12, (u, v) => {
    const z = -0.16 + u * (0.84 - (-0.16));
    const taper = u > 0.65 ? Math.pow((u - 0.65) / 0.35, 1.3) * 0.15 : 0;
    return evalCrown(z, (0.245 + taper) + v * (0.445 - (0.245 + taper)), 0.008);
  }, glassMat, false);
  buildCrownLoft(18, 12, (u, v) => {
    const z = -1.34 + u * (-0.28 - (-1.34));
    const taper = u < 0.25 ? Math.pow((0.25 - u) / 0.25, 1.3) * 0.14 : 0;
    return evalCrown(z, (0.245 + taper) + v * (0.445 - (0.245 + taper)), 0.008);
  }, glassMat, false);
  buildCrownLoft(5, 8, (u, v) => evalCrown(-0.285 + u * 0.130, 0.230 + v * 0.225, 0.011), darkTrimMat, false);
  buildCrownLoft(22, 2, (u, v) => evalCrown(-1.38 + u * 2.24, 0.448 + v * 0.015, 0.013), chromeMat, false);
  buildCrownLoft(22, 2, (u, v) => evalCrown(-1.38 + u * 2.24, 0.225 + v * 0.014, 0.013), chromeMat, false);
  const sf = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.075, 4), paintMat);
  sf.scale.set(0.55, 1.0, 2.2); sf.rotation.x = -0.22; sf.position.set(0, 1.442, -0.88);
  targetGroup.add(sf);

  // [4] Sleek Proportioned Chrome-Framed Crown Grille + Lower Intake + Fog Lamps + Framed Plate
  const gFrame = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.185, 0.024), chromeMat);
  gFrame.position.set(0, 0.540, crownFrontZ - 0.006);
  const gMesh = new THREE.Mesh(new THREE.BoxGeometry(0.67, 0.148, 0.026), grilleMeshMat);
  gMesh.position.set(0, 0.540, crownFrontZ - 0.002);
  [-0.042, -0.014, 0.014, 0.042].forEach((sy) => {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.008, 0.030), chromeMat);
    slat.position.set(0, 0.540 + sy, crownFrontZ + 0.001);
    targetGroup.add(slat);
  });
  const crest = new THREE.Group();
  const cShield = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.042, 0.010), darkTrimMat);
  const cRing = new THREE.Mesh(new THREE.BoxGeometry(0.060, 0.048, 0.008), chromeMat);
  crest.add(cRing, cShield);
  [-0.014, 0, 0.014].forEach((cx, ci) => {
    const pt = new THREE.Mesh(new THREE.ConeGeometry(0.007, ci === 1 ? 0.020 : 0.015, 4), chromeMat);
    pt.position.set(cx, 0.004, 0.006);
    crest.add(pt);
  });
  crest.position.set(0, 0.545, crownFrontZ + 0.016);

  const fLowG = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.082, 0.024), grilleMeshMat);
  fLowG.position.set(0, 0.305, crownFrontZ - 0.018);
  const fPlateFrame = new THREE.Mesh(new THREE.BoxGeometry(0.336, 0.168, 0.012), chromeMat);
  fPlateFrame.position.set(0, 0.365, crownFrontZ + 0.004);
  const fPlate = new THREE.Mesh(new THREE.BoxGeometry(0.320, 0.154, 0.014), plateMat);
  fPlate.position.set(0, 0.365, crownFrontZ + 0.007);
  targetGroup.add(gFrame, gMesh, crest, fLowG, fPlateFrame, fPlate);
  for (const sx of [1, -1]) {
    const fx = 0.56, fz = getCrownFrontCapZ(fx) - 0.004;
    const fogPocket = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.018, 16), darkTrimMat);
    fogPocket.rotation.x = Math.PI / 2; fogPocket.rotation.z = -sx * 0.22;
    fogPocket.position.set(sx * fx, 0.320, fz);
    const fogBez = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.006, 8, 18), chromeMat);
    fogBez.rotation.y = sx * 0.22;
    fogBez.position.set(sx * fx, 0.320, fz + 0.012);
    const fogL = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.016, 16), fogMat);
    fogL.rotation.x = Math.PI / 2; fogL.rotation.z = -sx * 0.22;
    fogL.position.set(sx * fx, 0.320, fz + 0.008);
    targetGroup.add(fogPocket, fogBez, fogL);
  }

  // Helper: find surface point on evalCrown(z, s) at target height yTarget (keeps lamp edges level & flush, zeroつり目!)
  function evalCrownAtY(z, yTarget, sGuess = 0.50) {
    let lo = 0.28, hi = 0.72;
    for (let it = 0; it < 14; it++) {
      const mid = 0.5 * (lo + hi);
      const pm = evalCrown(z, mid);
      if (pm[1] > yTarget) lo = mid; else hi = mid;
    }
    return evalCrown(z, 0.5 * (lo + hi));
  }

  // [5] Level, Slightly Higher Executive Crown Headlights (non-つり目, zero corner seam!)
  const evalCrownHL = (uL, vH, outM) => {
    const sFront = 0.545 - vH * 0.115; // s = 0.43 .. 0.545 (slightly higher, sleek ~6.5cm height)
    const edge0 = evalCrown(2.280, sFront);
    if (uL <= 0.62) {
      const uf = uL / 0.62;
      const xMin = 0.40;
      const x = xMin + uf * (edge0[0] - xMin);
      const r = 1.0 - (x / Math.max(0.1, edge0[0]));
      const zCap = edge0[2] + 0.026 * Math.sin(r * Math.PI * 0.5) * Math.sin(sFront * Math.PI);
      const nx = 0.72 * uf, nz = Math.sqrt(Math.max(0.05, 1 - nx * nx));
      return [x + outM * nx, edge0[1], zCap + outM * nz];
    } else {
      const us = (uL - 0.62) / 0.38;
      const z = 2.280 - us * 0.17;
      // Keep Y level (non-つり目) by sampling the body surface at the exact front-edge height!
      const p = evalCrownAtY(z, edge0[1] + us * 0.004, sFront);
      const nx = 0.72 + 0.28 * us, nz = Math.sqrt(Math.max(0.0, 1 - nx * nx));
      return [p[0] + outM * nx, p[1], p[2] + outM * nz];
    }
  };
  buildCrownLoft(16, 8, (u, v) => evalCrownHL(u, v, 0.004), blackChromeMat, false);
  buildCrownLoft(16, 8, (u, v) => evalCrownHL(u, v, 0.015), clearPolyMat, false);
  for (const sx of [1, -1]) {
    const pLo = evalCrownHL(0.22, 0.50, 0.008);
    const pHi = evalCrownHL(0.45, 0.52, 0.008);
    const pAm = evalCrownHL(0.76, 0.50, 0.008);
    const shroud1 = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.0045, 8, 16), chromeMat);
    shroud1.rotation.y = sx * 0.16;
    shroud1.position.set(sx * pLo[0], pLo[1], pLo[2] + 0.003);
    const proj1 = new THREE.Mesh(new THREE.SphereGeometry(0.023, 14, 12), headHidMat);
    proj1.position.set(sx * pLo[0], pLo[1], pLo[2]);
    const shroud2 = new THREE.Mesh(new THREE.TorusGeometry(0.023, 0.0045, 8, 14), chromeMat);
    shroud2.rotation.y = sx * 0.28;
    shroud2.position.set(sx * pHi[0], pHi[1], pHi[2] + 0.003);
    const proj2 = new THREE.Mesh(new THREE.SphereGeometry(0.019, 12, 12), headHidMat);
    proj2.position.set(sx * pHi[0], pHi[1], pHi[2]);
    const amb = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 10), amberMat);
    amb.position.set(sx * pAm[0], pAm[1], pAm[2]);
    const pLedA = evalCrownHL(0.06, 0.14, 0.009);
    const pLedB = evalCrownHL(0.62, 0.16, 0.009);
    const ledBar = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * pLedA[0], pLedA[1], pLedA[2]),
      new THREE.Vector3(sx * pLedB[0], pLedB[1], pLedB[2])
    ]), 8, 0.004, 5, false), ledBarMat);
    targetGroup.add(shroud1, proj1, shroud2, proj2, amb, ledBar);
  }

  // [6] Rear Executive Deck & Sleek Full-Width Horizontal Crown Tail/Brake Lamps (s = 0.48 .. 0.58 -> refined ~10.5cm height!)
  const tSpoil = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.022, 0.090), paintMat);
  tSpoil.position.set(0, 0.905, -2.355); tSpoil.rotation.x = -0.14;
  const rChromeBar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.020, 0.016), chromeMat);
  rChromeBar.position.set(0, 0.765, crownRearZ - 0.005);
  const rCrest = crest.clone();
  rCrest.position.set(0, 0.818, crownRearZ - 0.010);
  const rPlateFrame = new THREE.Mesh(new THREE.BoxGeometry(0.336, 0.168, 0.012), chromeMat);
  rPlateFrame.position.set(0, 0.655, crownRearZ - 0.009);
  const rPlate = new THREE.Mesh(new THREE.BoxGeometry(0.320, 0.154, 0.014), plateMat);
  rPlate.position.set(0, 0.655, crownRearZ - 0.012);
  targetGroup.add(tSpoil, rChromeBar, rCrest, rPlateFrame, rPlate);

  const evalCrownTL = (uW, vH, outM) => {
    const sY = 0.58 - vH * 0.10;
    const edge = evalCrown(-2.420, sY);
    if (uW <= 0.68) {
      const uf = uW / 0.68;
      const xMin = 0.335; // Narrowed horizontal width slightly so it doesn't look like 海苔眉
      const x = xMin + uf * (edge[0] - xMin);
      const r = 1.0 - (x / Math.max(0.1, edge[0]));
      const zCap = edge[2] - 0.020 * Math.sin(r * Math.PI * 0.5) * Math.sin(sY * Math.PI);
      const nx = 0.72 * uf, nz = Math.sqrt(Math.max(0.05, 1 - nx * nx));
      return [x + outM * nx, edge[1], zCap - outM * nz];
    } else {
      const us = (uW - 0.68) / 0.32;
      const z = -2.420 + us * 0.20;
      const p = evalCrownAtY(z, edge[1], sY);
      const nx = 0.72 + 0.28 * us, nz = Math.sqrt(Math.max(0.0, 1 - nx * nx));
      return [p[0] + outM * nx, p[1], p[2] - outM * nz];
    }
  };
  buildCrownLoft(16, 8, (u, v) => evalCrownTL(u, v, 0.004), blackChromeMat, false);
  buildCrownLoft(14, 6, (u, v) => evalCrownTL(0.03 + u * 0.94, 0.40 + v * 0.52, 0.010), streetBrakeMat, false);
  buildCrownLoft(6, 5, (u, v) => evalCrownTL(0.04 + u * 0.34, 0.08 + v * 0.28, 0.010), revMat, false);
  buildCrownLoft(6, 5, (u, v) => evalCrownTL(0.44 + u * 0.48, 0.08 + v * 0.28, 0.010), amberMat, false);
  buildCrownLoft(16, 8, (u, v) => evalCrownTL(u, v, 0.017), rubyTailCoverMat, false);

  const rDiff = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.064, 0.026), mattePlasticMat);
  rDiff.position.set(0, 0.295, crownRearZ + 0.020);
  targetGroup.add(rDiff);
  for (const sx of [1, -1]) {
    const rx = 0.46, rz = getCrownRearCapZ(rx);
    const rRef = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.016, 0.014), refRedMat);
    rRef.position.set(sx * rx, 0.335, rz - 0.006);
    const exPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.18, 16, 1, true), chromeMat);
    exPipe.rotation.x = Math.PI / 2; exPipe.scale.set(1.25, 1.0, 0.85);
    exPipe.position.set(sx * 0.48, 0.265, rz + 0.032);
    const exLip = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.004, 8, 18), chromeMat);
    exLip.scale.set(1.25, 0.85, 1.0);
    exLip.position.set(sx * 0.48, 0.265, rz - 0.056);
    const exIn = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.16, 14), darkTrimMat);
    exIn.rotation.x = Math.PI / 2; exIn.scale.set(1.25, 1.0, 0.85);
    exIn.position.set(sx * 0.48, 0.265, rz + 0.034);
    targetGroup.add(rRef, exPipe, exLip, exIn);
  }

  // [7] Side Details: Mirrors w/ Signal Strip, Chrome-Accent Door Handles & Shoulder Crease
  const mirBase = evalCrown(0.68, 0.45);
  for (const sx of [1, -1]) {
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.060, 0.024, 0.042), darkTrimMat);
    stalk.position.set(sx * (mirBase[0] + 0.026), mirBase[1] + 0.018, 0.66);
    const mirCap = new THREE.Mesh(new THREE.SphereGeometry(0.066, 14, 12), paintMat);
    mirCap.scale.set(1.25, 0.78, 0.96);
    mirCap.position.set(sx * (mirBase[0] + 0.098), mirBase[1] + 0.036, 0.63);
    const mirSig = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.010, 0.014), amberMat);
    mirSig.position.set(sx * (mirBase[0] + 0.105), mirBase[1] + 0.036, 0.688);
    [0.06, -0.82].forEach((hz) => {
      const pH = evalCrown(hz, 0.52, 0.008);
      const hGrip = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), paintMat);
      hGrip.scale.set(0.75, 0.70, 3.4);
      hGrip.position.set(sx * pH[0], pH[1], hz);
      const hChr = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.007, 0.135), chromeMat);
      hChr.position.set(sx * (pH[0] + 0.004), pH[1] + 0.008, hz);
      targetGroup.add(hGrip, hChr);
    });
    const crPts = [];
    for (let k = 0; k <= 18; k++) {
      const zc = -1.65 + (k / 18) * 3.25;
      const pc = evalCrown(zc, 0.54, 0.003);
      crPts.push(new THREE.Vector3(sx * pc[0], pc[1], pc[2]));
    }
    const crease = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(crPts), 22, 0.003, 4, false), shutMat);
    targetGroup.add(stalk, mirCap, mirSig, crease);
  }

  // Underbody & tight wheelhouse tubs
  const under = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.035, 4.00), mattePlasticMat);
  under.position.set(0, 0.21, 0);
  targetGroup.add(under);
  [
    [fAxZ, rf,  bp.alignment.frontTrackMm * 0.5 * MM],
    [fAxZ, rf, -bp.alignment.frontTrackMm * 0.5 * MM],
    [rAxZ, rr,  bp.alignment.rearTrackMm * 0.5 * MM],
    [rAxZ, rr, -bp.alignment.rearTrackMm * 0.5 * MM]
  ].forEach(([wz, rArch, wx]) => {
    const tub = new THREE.Mesh(new THREE.CylinderGeometry(rArch - 0.018, rArch - 0.018, 0.22, 18, 1, true, 0, Math.PI), mattePlasticMat);
    tub.rotation.z = Math.PI / 2; tub.position.set(wx * 0.82, archCY, wz);
    const wall = new THREE.Mesh(new THREE.CircleGeometry(rArch - 0.018, 16, 0, Math.PI), mattePlasticMat);
    wall.rotation.y = wx > 0 ? Math.PI / 2 : -Math.PI / 2; wall.position.set(wx * 0.68, archCY, wz);
    targetGroup.add(tub, wall);
  });

  // [8] 18-inch Crown Luxury 5-Twin-Spoke Alloy Wheels + Drilled Rotors & Metallic Calipers
  const AL = bp.alignment;
  const tireMat = new THREE.MeshStandardMaterial({ map: AUTO_PART_TEX.tireTex, bumpMap: AUTO_PART_TEX.tireTex, bumpScale: 0.004, color: 0x16181d, roughness: 0.86, metalness: 0.03 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.94, roughness: 0.09, side: THREE.DoubleSide });
  const spokeMat = new THREE.MeshStandardMaterial({ color: AL.spokeHex, metalness: 0.90, roughness: 0.14 });
  const calMat = new THREE.MeshStandardMaterial({ color: AL.caliperHex, roughness: 0.26, metalness: 0.52 });
  const rotorMat = new THREE.MeshStandardMaterial({ map: AUTO_PART_TEX.rotorTex, bumpMap: AUTO_PART_TEX.rotorTex, bumpScale: 0.003, color: 0x9aa3af, metalness: 0.88, roughness: 0.28 });

  function makeCrownWheel(x, z, isLeft, diaMm, wMm, camberDeg) {
    const tireR = (diaMm * 0.5) * MM, tireHW = (wMm * 0.5) * MM, rimR = (AL.rimDiaMm * 0.5) * MM;
    const prof = [
      new THREE.Vector2(rimR - 0.004, -tireHW * 0.92),
      new THREE.Vector2(tireR * 0.95, -tireHW * 1.02),
      new THREE.Vector2(tireR, -tireHW * 0.84),
      new THREE.Vector2(tireR,  tireHW * 0.84),
      new THREE.Vector2(tireR * 0.95,  tireHW * 1.02),
      new THREE.Vector2(rimR - 0.004,  tireHW * 0.92),
      new THREE.Vector2(rimR - 0.004, -tireHW * 0.92)
    ];
    const pivot = new THREE.Group();
    pivot.name = 'aiWheel_' + (z >= 0 ? 'F' : 'R') + (isLeft ? 'L' : 'R');
    pivot.position.set(x, tireR, z);
    const camberGroup = new THREE.Group();
    const camRad = THREE.MathUtils.degToRad(camberDeg);
    camberGroup.rotation.z = isLeft ? -camRad : camRad;
    pivot.add(camberGroup);
    const cal = new THREE.Mesh(new THREE.BoxGeometry(0.044, rimR * 0.48, rimR * 0.32), calMat);
    cal.position.set(isLeft ? 0.018 : -0.018, rimR * 0.25, -rimR * 0.44);
    camberGroup.add(cal);
    const spin = new THREE.Group();
    spin.name = 'aiWheelSpin';
    const tire = new THREE.Mesh(new THREE.LatheGeometry(prof, 26), tireMat);
    tire.rotation.z = Math.PI / 2; tire.castShadow = true;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(rimR, rimR, wMm * MM * 0.92, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.78, roughness: 0.28, side: THREE.DoubleSide }));
    barrel.rotation.z = Math.PI / 2;
    const wRot = rotorMat.clone();
    pivot.userData.rotorMat = wRot;
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.76, rimR * 0.76, 0.022, 20), wRot);
    rotor.rotation.z = Math.PI / 2; rotor.position.x = isLeft ? 0.015 : -0.015;
    const outerLip = new THREE.Mesh(new THREE.TorusGeometry(rimR - 0.003, 0.010, 8, 26), rimMat);
    outerLip.rotation.y = Math.PI / 2; outerLip.position.x = isLeft ? tireHW * 0.85 : -tireHW * 0.85;
    spin.add(tire, barrel, rotor, outerLip);

    const faceX = isLeft ? tireHW * 0.68 : -tireHW * 0.68;
    for (let sp = 0; sp < 5; sp++) {
      const baseA = (sp * Math.PI * 2) / 5;
      [-0.12, 0.12].forEach((da) => {
        const ang = baseA + da;
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.018, rimR * 0.92, 0.020), spokeMat);
        spoke.position.set(faceX, Math.cos(ang) * rimR * 0.49, Math.sin(ang) * rimR * 0.49);
        spoke.rotation.x = ang;
        spin.add(spoke);
      });
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.032, 16), rimMat);
    hub.rotation.z = Math.PI / 2; hub.position.x = faceX;
    spin.add(hub);
    camberGroup.add(spin);
    pivot.userData.spin = spin;
    pivot.userData.camberGroup = camberGroup;
    pivot.userData.isLeft = isLeft;
    pivot.userData.baseX = x;
    targetGroup.add(pivot);
    return pivot;
  }
  const fX = (AL.frontTrackMm * 0.5) * MM, rX = (AL.rearTrackMm * 0.5) * MM;
  wheelOut.fl = makeCrownWheel( fX, fAxZ, true,  AL.frontTireDiaMm, AL.frontTireWMm, AL.frontCamberDeg);
  wheelOut.fr = makeCrownWheel(-fX, fAxZ, false, AL.frontTireDiaMm, AL.frontTireWMm, AL.frontCamberDeg);
  wheelOut.rl = makeCrownWheel( rX, rAxZ, true,  AL.rearTireDiaMm,  AL.rearTireWMm,  AL.rearCamberDeg);
  wheelOut.rr = makeCrownWheel(-rX, rAxZ, false, AL.rearTireDiaMm,  AL.rearTireWMm,  AL.rearCamberDeg);
}

buildCrownClassASedan(STREET_CAD_BLUEPRINTS.CROWN_25_FR, crownGroup, crownWheels);
chassisGroup.add(crownGroup);
// ============================================================
// MITSUBISHI i (HA1W) — DEDICATED CLASS-A MONOCOQUE EGG-SHELL BUILDER (V2: 50-Point Precision)
// Single G2-continuous streamlined surface + 2-tone glazing + silhouette cabin + zero nori/clipping
// ============================================================
