'use strict';
function buildMitsubishiIClassA(bp, targetGroup, wheelOut, cupAeroGroupOpt) {
  const MM = 0.001;
  const paintMat = (typeof THREE.MeshPhysicalMaterial === 'function')
    ? new THREE.MeshPhysicalMaterial({ color: bp.paintHex, roughness: 0.13, metalness: 0.45, clearcoat: 1.0, clearcoatRoughness: 0.035, normalMap: AUTO_PART_TEX.flakeNormalTex, normalScale: new THREE.Vector2(0.11, 0.11), clearcoatNormalMap: AUTO_PART_TEX.orangePeelNormalTex, clearcoatNormalScale: new THREE.Vector2(0.07, 0.07), envMapIntensity: 1.85, side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({ color: bp.paintHex, roughness: 0.16, metalness: 0.22, side: THREE.DoubleSide });
  streetPaintMats.push(paintMat);
  targetGroup.userData.paintMat = paintMat;
  const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x161b24, roughness: 0.52, metalness: 0.14, envMapIntensity: 0.6, side: THREE.DoubleSide });
  const shutLineMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.75, metalness: 0.1, side: THREE.DoubleSide });
  // Front & front-door glass: light green-tinted clear glass showing interior silhouette (matches real HA1W!)
  const frontClearGlassMat = (typeof THREE.MeshPhysicalMaterial === 'function')
    ? new THREE.MeshPhysicalMaterial({ color: 0x263b36, roughness: 0.04, metalness: 0.12, transparent: true, opacity: 0.56, clearcoat: 1.0, clearcoatRoughness: 0.02, reflectivity: 0.96, envMapIntensity: 2.0, side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({ color: 0x263b36, roughness: 0.08, metalness: 0.7, transparent: true, opacity: 0.58, side: THREE.DoubleSide });
  // Rear door & hatch glass: darker privacy tint
  const rearTintGlassMat = (typeof THREE.MeshPhysicalMaterial === 'function')
    ? new THREE.MeshPhysicalMaterial({ color: 0x0b1018, roughness: 0.04, metalness: 0.14, transparent: true, opacity: 0.88, clearcoat: 1.0, clearcoatRoughness: 0.02, reflectivity: 0.96, envMapIntensity: 2.0, side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({ color: 0x0b1018, roughness: 0.08, metalness: 0.84, side: THREE.DoubleSide });
  const visorMat = new THREE.MeshStandardMaterial({ color: 0x090d14, roughness: 0.12, metalness: 0.2, transparent: true, opacity: 0.78, side: THREE.DoubleSide });
  const interiorMat = new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.85, metalness: 0.05 });
  const chromeMat = new THREE.MeshStandardMaterial({ map: AUTO_PART_TEX.tiTex, color: 0xf8fafc, roughness: 0.08, metalness: 0.96, envMapIntensity: 1.7 });
  const tailRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, emissive: 0x991b1b, emissiveIntensity: 0.28, roughness: 0.12, metalness: 0.15, side: THREE.DoubleSide });
  const amberMat = new THREE.MeshStandardMaterial({ color: 0xd97706, emissive: 0xf59e0b, emissiveIntensity: 0.26, roughness: 0.12, metalness: 0.2, side: THREE.DoubleSide });
  const headLensMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const revMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, emissive: 0xffffff, emissiveIntensity: 0.22, roughness: 0.1, side: THREE.DoubleSide });
  const keiPlateMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const carbonMat = new THREE.MeshStandardMaterial({ map: AUTO_PART_TEX.carbonTex, roughness: 0.26, metalness: 0.38, side: THREE.DoubleSide });

  function catmull(p0, p1, p2, p3, t) {
    const t2 = t * t, t3 = t2 * t;
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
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

  // Master One-Motion Egg-Shell Stations (Plump front cheeks + fuller rear bumper + exact HA1W curvature)
  const EGG_STATIONS = [
    { z: -1.695, yTop: 0.720, yBelt: 0.720, yMid: 0.540, yBot: 0.300, wMid: 0.520, wBelt: 0.480, wRoof: 0.360, wBot: 0.430 },
    { z: -1.620, yTop: 1.080, yBelt: 1.005, yMid: 0.610, yBot: 0.245, wMid: 0.680, wBelt: 0.620, wRoof: 0.515, wBot: 0.595 },
    { z: -1.450, yTop: 1.435, yBelt: 1.045, yMid: 0.650, yBot: 0.205, wMid: 0.732, wBelt: 0.668, wRoof: 0.505, wBot: 0.660 },
    { z: -1.275, yTop: 1.520, yBelt: 1.050, yMid: 0.665, yBot: 0.190, wMid: 0.746, wBelt: 0.684, wRoof: 0.495, wBot: 0.685 },
    { z: -0.750, yTop: 1.585, yBelt: 1.015, yMid: 0.635, yBot: 0.188, wMid: 0.740, wBelt: 0.678, wRoof: 0.488, wBot: 0.680 },
    { z: -0.150, yTop: 1.600, yBelt: 0.975, yMid: 0.620, yBot: 0.188, wMid: 0.740, wBelt: 0.678, wRoof: 0.485, wBot: 0.680 },
    { z:  0.420, yTop: 1.480, yBelt: 0.915, yMid: 0.605, yBot: 0.188, wMid: 0.738, wBelt: 0.672, wRoof: 0.498, wBot: 0.680 },
    { z:  0.860, yTop: 1.185, yBelt: 0.870, yMid: 0.585, yBot: 0.192, wMid: 0.736, wBelt: 0.660, wRoof: 0.550, wBot: 0.678 },
    { z:  1.120, yTop: 0.920, yBelt: 0.845, yMid: 0.568, yBot: 0.198, wMid: 0.738, wBelt: 0.648, wRoof: 0.578, wBot: 0.678 },
    { z:  1.275, yTop: 0.810, yBelt: 0.805, yMid: 0.550, yBot: 0.202, wMid: 0.744, wBelt: 0.640, wRoof: 0.555, wBot: 0.676 },
    { z:  1.520, yTop: 0.675, yBelt: 0.675, yMid: 0.495, yBot: 0.215, wMid: 0.692, wBelt: 0.590, wRoof: 0.485, wBot: 0.625 },
    { z:  1.695, yTop: 0.490, yBelt: 0.490, yMid: 0.405, yBot: 0.245, wMid: 0.505, wBelt: 0.455, wRoof: 0.355, wBot: 0.440 }
  ];

  const fAxZ = 1.275, rAxZ = -1.275, rf = 0.310, rr = 0.314, archCY = 0.290;

  function evalEgg(z, s, outOffset = 0) {
    const st = sampleKeys(EGG_STATIONS, z);
    let yArch = st.yBot;
    const df = Math.abs(z - fAxZ), dr = Math.abs(z - rAxZ);
    if (df < rf) yArch = Math.max(yArch, archCY + Math.sqrt(Math.max(0, rf * rf - df * df)));
    if (dr < rr) yArch = Math.max(yArch, archCY + Math.sqrt(Math.max(0, rr * rr - dr * dr)));

    let x = 0, y = 0;
    if (s <= 0.22) {
      const t = s / 0.22;
      const ang = t * Math.PI * 0.5;
      x = st.wRoof * Math.sin(ang);
      const drop = (st.yTop - st.yBelt) * 0.10 + 0.032;
      y = st.yTop - drop * (1 - Math.cos(ang));
    } else if (s <= 0.46) {
      const t = (s - 0.22) / 0.24;
      const yTopEdge = st.yTop - ((st.yTop - st.yBelt) * 0.10 + 0.032);
      const bow = 0.024 * Math.sin(t * Math.PI);
      x = st.wRoof + (st.wBelt - st.wRoof) * Math.sin(t * Math.PI * 0.5) + bow;
      y = yTopEdge + (st.yBelt - yTopEdge) * t;
    } else if (s <= 0.72) {
      const t = (s - 0.46) / 0.26;
      const yMidEff = Math.max(yArch + 0.04, st.yMid);
      y = st.yBelt + (yMidEff - st.yBelt) * t;
      x = st.wBelt + (st.wMid - st.wBelt) * Math.sin(t * Math.PI * 0.5);
    } else {
      const t = (s - 0.72) / 0.28;
      const yMidEff = Math.max(yArch + 0.04, st.yMid);
      y = yMidEff + (yArch - yMidEff) * t;
      x = st.wMid + (st.wBot - st.wMid) * (t * t);
    }

    let zOut = z;
    if (z > 1.50) {
      const k = (z - 1.50) / (1.695 - 1.50);
      zOut += 0.046 * Math.sin(k * Math.PI) * (1 - Math.min(1, x / 0.68));
    } else if (z < -1.50) {
      const k = (-1.50 - z) / (1.695 - 1.50);
      zOut -= 0.038 * Math.sin(k * Math.PI) * (1 - Math.min(1, x / 0.68));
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

  function buildEggLoft(nz, ns, evalFn, mat, castShadow = true) {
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
  }

  // [1] Master White Pearl Egg-Shell Body (G2 continuous)
  buildEggLoft(64, 28, (u, v) => evalEgg(-1.695 + u * 3.390, v), paintMat, true);
  buildEggLoft(12, 20, (u, v) => {
    const edge = evalEgg(1.695, v);
    const r = 1 - u;
    const bulge = 0.062 * Math.sin(u * Math.PI * 0.5) * Math.sin(v * Math.PI);
    return [edge[0] * r, edge[1], edge[2] + bulge];
  }, paintMat, true);
  buildEggLoft(12, 20, (u, v) => {
    const edge = evalEgg(-1.695, v);
    const r = 1 - u;
    const bulge = 0.048 * Math.sin(u * Math.PI * 0.5) * Math.sin(v * Math.PI);
    return [edge[0] * r, edge[1], edge[2] - bulge];
  }, paintMat, true);

  // [2] Interior Cabin Silhouette (visible subtly through front & front-door clear green-tint glass!)
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.22, 0.36), interiorMat);
  dash.position.set(0, 0.88, 0.78);
  const steering = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.020, 8, 18), interiorMat);
  steering.rotation.x = 0.42; steering.position.set(-0.28, 1.02, 0.46);
  const rearViewMir = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.045, 0.028), interiorMat);
  rearViewMir.position.set(0, 1.38, 0.36);
  targetGroup.add(dash, steering, rearViewMir);
  for (const sx of [1, -1]) {
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.46, 0.14), interiorMat);
    seatBack.position.set(sx * 0.27, 1.02, -0.02); seatBack.rotation.x = -0.15;
    const headrest = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.14, 12), interiorMat);
    headrest.position.set(sx * 0.27, 1.32, -0.06);
    targetGroup.add(seatBack, headrest);
  }

  // [3] Flush 2-Tone Parametric Glazing + Thick Body-Colored Pillars & Visors (NO NORI!)
  // A. Front Windshield (z = 0.45 .. 1.13, strictly inside A-pillars: vMax = 0.86 so thick white A-pillars frame it!)
  buildEggLoft(20, 14, (u, v) => {
    const z = 0.45 + u * (1.13 - 0.45);
    const sMax = (0.205 - 0.045 * Math.pow(u, 2.2)) * 0.92;
    return evalEgg(z, v * sMax, 0.007);
  }, frontClearGlassMat, false);
  // Dark ceramic windshield border top & bottom
  buildEggLoft(6, 10, (u, v) => evalEgg(0.41 + u * 0.065, v * 0.19, 0.009), darkTrimMat, false);
  // Front Cowl Black Panel (narrowed strictly between headlights: s = 0 .. 0.185)
  buildEggLoft(8, 10, (u, v) => evalEgg(1.11 + u * 0.15, v * 0.185, 0.009), darkTrimMat, false);

  // B. Front Door + Quarter Window (z = -0.065 .. +0.94, light green clear glass)
  buildEggLoft(18, 10, (u, v) => {
    const z = -0.065 + u * (0.94 - (-0.065));
    const taperFront = u > 0.62 ? Math.pow((u - 0.62) / 0.38, 1.35) * 0.155 : 0;
    const s0 = 0.245 + taperFront;
    const s1 = 0.450;
    if (s0 >= s1) return evalEgg(z, s1, 0.006);
    return evalEgg(z, s0 + v * (s1 - s0), 0.007);
  }, frontClearGlassMat, false);

  // C. Rear Door Window (z = -1.28 .. -0.235, dark privacy glass)
  buildEggLoft(16, 10, (u, v) => {
    const z = -1.28 + u * (-0.235 - (-1.28));
    const taperRear = u < 0.28 ? Math.pow((0.28 - u) / 0.28, 1.45) * 0.155 : 0;
    const s0 = 0.245 + taperRear;
    const s1 = 0.450;
    return evalEgg(z, s0 + v * (s1 - s0), 0.007);
  }, rearTintGlassMat, false);

  // D. Thick Body-Colored B-Pillar seamlessly welded to roof & beltline (z = -0.245 .. -0.055)
  buildEggLoft(6, 10, (u, v) => evalEgg(-0.245 + u * 0.190, 0.220 + v * 0.245, 0.010), paintMat, true);
  // Subtle dark B-pillar edge moldings
  buildEggLoft(2, 8, (u, v) => evalEgg(-0.248 + u * 0.014, 0.240 + v * 0.215, 0.011), darkTrimMat, false);
  buildEggLoft(2, 8, (u, v) => evalEgg(-0.066 + u * 0.014, 0.240 + v * 0.215, 0.011), darkTrimMat, false);

  // E. Quarter-Window Divider Bar + Flush Smoke Door Visor + Beltline Molding
  buildEggLoft(3, 8, (u, v) => evalEgg(0.555 + u * 0.028 - v * 0.05, 0.265 + v * 0.185, 0.010), darkTrimMat, false);
  buildEggLoft(16, 4, (u, v) => evalEgg(-1.18 + u * 1.72, 0.238 + v * 0.032, 0.012), visorMat, false);
  buildEggLoft(18, 2, (u, v) => evalEgg(-1.28 + u * 2.22, 0.448 + v * 0.014, 0.010), darkTrimMat, false);

  // F. Rear Hatch Glass (wide rounded trapezoid, z = -1.605 .. -1.415, s = 0 .. 0.20) + Gloss Black Upper Spoiler
  buildEggLoft(14, 12, (u, v) => {
    const z = -1.605 + u * (-1.415 - (-1.605));
    const sMax = 0.205 - 0.025 * Math.pow(u, 1.8);
    return evalEgg(z, v * sMax, 0.0075);
  }, rearTintGlassMat, false);
  buildEggLoft(6, 10, (u, v) => evalEgg(-1.425 + u * 0.085, v * 0.215, 0.010), darkTrimMat, false);
  const pHmsl = evalEgg(-1.420, 0.0, 0.007);
  const hmsl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.014, 0.020), tailRedMat);
  hmsl.position.set(0, pHmsl[1], pHmsl[2]); hmsl.rotation.x = 0.35;
  targetGroup.add(hmsl);

  // [4] REAL HA1W Headlights: Large vertical-sweeping almond lamps right on the front fender/hood ridge (z = 1.14 .. 1.50, s = 0.20 .. 0.38)
  const hlGlassMat = (typeof THREE.MeshPhysicalMaterial === 'function')
    ? new THREE.MeshPhysicalMaterial({ color: 0xf1f5f9, roughness: 0.04, metalness: 0.08, transparent: true, opacity: 0.45, clearcoat: 1.0, clearcoatRoughness: 0.02, envMapIntensity: 2.0, side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.08, metalness: 0.5, transparent: true, opacity: 0.45, side: THREE.DoubleSide });
  const evalHL = (uL, vW, outM) => {
    const z = 1.50 - uL * 0.36;
    const tear = Math.sin(Math.pow(uL, 0.72) * Math.PI);
    const sCenter = 0.29 - 0.05 * uL;
    const sHalf = 0.016 + 0.105 * tear;
    const s = sCenter + (vW - 0.5) * 2.0 * sHalf;
    return evalEgg(z, s, outM * Math.sin(vW * Math.PI) * Math.sin(uL * Math.PI) + 0.0035);
  };
  buildEggLoft(14, 10, (u, v) => evalHL(u, v, 0.002), darkTrimMat, false);
  buildEggLoft(14, 10, (u, v) => evalHL(u, v, 0.022), hlGlassMat, false);
  for (const sx of [1, -1]) {
    const pLo = evalHL(0.50, 0.48, 0.007);
    const proj = new THREE.Mesh(new THREE.SphereGeometry(0.036, 14, 12), headLensMat);
    proj.scale.set(0.85, 0.85, 1.15);
    proj.position.set(sx * pLo[0], pLo[1], pLo[2]);
    const pHi = evalHL(0.74, 0.45, 0.007);
    const hiRef = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 12), chromeMat);
    hiRef.position.set(sx * pHi[0], pHi[1], pHi[2]);
    const pAmb = evalHL(0.28, 0.62, 0.007);
    const amb = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), amberMat);
    amb.position.set(sx * pAmb[0], pAmb[1], pAmb[2]);
    targetGroup.add(proj, hiRef, amb);
  }

  // [5] REAL HA1W Rear Tail Lamps: Clearly visible from BOTH rear & 3/4 side views (s = 0.17 .. 0.35, z = -1.615 .. -1.42)
  const evalTL = (uH, vW, outM) => {
    const z = -1.615 + uH * 0.195;
    const tear = Math.sin(Math.pow(uH, 0.70) * Math.PI);
    const sCenter = 0.255 - 0.03 * uH;
    const sHalf = 0.018 + 0.088 * tear;
    const s = sCenter + (vW - 0.5) * 2.0 * sHalf;
    return evalEgg(z, s, outM + 0.005);
  };
  buildEggLoft(12, 8, (u, v) => evalTL(u, v, 0.001), darkTrimMat, false);
  buildEggLoft(8, 8, (u, v) => evalTL(0.36 + u * 0.60, 0.14 + v * 0.72, 0.006), tailRedMat, false);
  buildEggLoft(4, 6, (u, v) => evalTL(0.15 + u * 0.21, 0.18 + v * 0.64, 0.006), amberMat, false);
  buildEggLoft(3, 6, (u, v) => evalTL(0.03 + u * 0.12, 0.22 + v * 0.56, 0.005), revMat, false);

  // [6] Front Grille (STRICTLY CENTERED inside |x| <= 0.36m — ZERO bumper corner black clipping!), Plate & Emblem
  const fPlateZ = 1.742;
  const gCenter = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.105, 0.020), darkTrimMat);
  gCenter.position.set(0, 0.305, 1.720);
  for (const sx of [1, -1]) {
    [0.295, 0.335].forEach((ly) => {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.012, 0.024), paintMat);
      slat.position.set(sx * 0.22, ly, 1.724);
      targetGroup.add(slat);
    });
  }
  const fPlate = new THREE.Mesh(new THREE.BoxGeometry(0.310, 0.155, 0.014), keiPlateMat);
  fPlate.position.set(0, 0.435, fPlateZ);
  const fEmblem = new THREE.Group();
  for (let d = 0; d < 3; d++) {
    const dm = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.010), chromeMat);
    const ang = (d === 0) ? Math.PI / 2 : (d === 1 ? -Math.PI / 6 : -5 * Math.PI / 6);
    dm.position.set(Math.cos(ang) * 0.016, Math.sin(ang) * 0.016, 0);
    dm.rotation.z = ang + Math.PI / 4;
    fEmblem.add(dm);
  }
  fEmblem.position.set(0, 0.560, 1.728); fEmblem.rotation.x = -0.34;
  // Curved hood shutline connecting headlights
  const hoodPts = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const ang = (t - 0.5) * Math.PI * 0.7;
    const xh = Math.sin(ang) * 0.44;
    const zh = 1.66 - Math.abs(Math.sin(ang)) * 0.16;
    const yh = 0.625 + Math.abs(Math.sin(ang)) * 0.085;
    hoodPts.push(new THREE.Vector3(xh, yh, zh));
  }
  const hoodCurve = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hoodPts), 18, 0.003, 5, false), shutLineMat);
  targetGroup.add(gCenter, fPlate, fEmblem, hoodCurve);

  // [7] Rear Hatch Pocket, Yellow Plate, Emblem, U-Shutline, Centered Lower Valance & Reflectors (ZERO rear corner clipping!)
  const rEmblem = fEmblem.clone();
  rEmblem.position.set(0, 0.920, -1.705); rEmblem.rotation.x = 0.12;
  const rPocket = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.185, 0.014), shutLineMat);
  rPocket.position.set(0, 0.745, -1.732);
  const rPlate = new THREE.Mesh(new THREE.BoxGeometry(0.310, 0.155, 0.014), keiPlateMat);
  rPlate.position.set(0, 0.745, -1.740);
  // Centered lower black bumper valance (strictly |x| <= 0.42m so rear corners remain pure white!)
  const rValance = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.075, 0.025), darkTrimMat);
  rValance.position.set(0, 0.285, -1.706); rValance.rotation.x = -0.18;
  for (const sx of [1, -1]) {
    const ref = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.016, 0.014), tailRedMat);
    ref.position.set(sx * 0.24, 0.335, -1.720);
    targetGroup.add(ref);
  }
  // Subtle rear muffler silencer + right tailpipe tucked cleanly under bumper
  const muf = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.38, 12), chromeMat);
  muf.rotation.z = Math.PI / 2; muf.position.set(0, 0.215, -1.55);
  const oemPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.12, 10, 1, true), chromeMat);
  oemPipe.rotation.x = Math.PI / 2 - 0.18; oemPipe.position.set(-0.24, 0.210, -1.64);
  // Roof antenna + Twin front wipers + Rear wiper
  const antP = evalEgg(0.55, 0.0, 0.002);
  const antMast = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.005, 0.21, 8), darkTrimMat);
  antMast.position.set(0, antP[1] + 0.085, antP[2] - 0.06); antMast.rotation.x = -0.58;
  [-0.14, 0.12].forEach((wx) => {
    const fw = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.014, 0.016), darkTrimMat);
    fw.position.set(wx, 0.875, 1.18); fw.rotation.y = 0.08;
    targetGroup.add(fw);
  });
  const rWip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.014, 0.016), darkTrimMat);
  rWip.position.set(-0.08, 1.075, -1.630);
  targetGroup.add(rEmblem, rPocket, rPlate, rValance, muf, oemPipe, antMast, rWip);

  // [8] Side Details: 2-Piece Body-Colored Mirrors, Painted Door Handles + Pockets, U-Sweep Character Line, Door Gaps & White Fuel Lid!
  const mirBase = evalEgg(0.55, 0.45);
  for (const sx of [1, -1]) {
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.024, 0.040), darkTrimMat);
    stalk.position.set(sx * (mirBase[0] + 0.024), mirBase[1] + 0.016, 0.53);
    const mirCap = new THREE.Mesh(new THREE.SphereGeometry(0.066, 14, 12), paintMat);
    mirCap.scale.set(1.25, 0.78, 0.96);
    mirCap.position.set(sx * (mirBase[0] + 0.092), mirBase[1] + 0.036, 0.50);
    const mirFace = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.062, 0.012), darkTrimMat);
    mirFace.position.set(sx * (mirBase[0] + 0.092), mirBase[1] + 0.036, 0.458);
    // Front & Rear door handles right below beltline
    [0.02, -0.78].forEach((hz) => {
      const pH = evalEgg(hz, 0.495, 0.005);
      const hPocket = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.044, 0.145), shutLineMat);
      hPocket.position.set(sx * (pH[0] - 0.002), pH[1], hz);
      const hGrip = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), paintMat);
      hGrip.scale.set(0.75, 0.75, 2.9);
      hGrip.position.set(sx * (pH[0] + 0.010), pH[1] + 0.003, hz);
      targetGroup.add(hPocket, hGrip);
    });
    // Key cylinder
    const pKey = evalEgg(0.02, 0.55, 0.003);
    const keyCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.010, 10), chromeMat);
    keyCyl.rotation.z = Math.PI / 2; keyCyl.position.set(sx * pKey[0], pKey[1], 0.02);
    // Side repeater marker
    const pSm = evalEgg(0.84, 0.55, 0.005);
    const sm = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), amberMat);
    sm.scale.set(0.55, 0.68, 1.35);
    sm.position.set(sx * pSm[0], pSm[1], 0.84);
    // Subtle U-sweep character crease & door shut lines on egg surface
    const swPts = [];
    for (let k = 0; k <= 18; k++) {
      const f = k / 18;
      const zs = -1.04 + f * 2.02;
      const uSw = Math.pow(Math.abs(f - 0.5) * 2.0, 2.2);
      const sSw = 0.94 - 0.24 * uSw;
      const ps = evalEgg(zs, sSw, 0.003);
      swPts.push(new THREE.Vector3(sx * ps[0], ps[1], ps[2]));
    }
    const swTube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(swPts), 22, 0.004, 5, false), paintMat);
    // Door vertical shutline at B-pillar
    const dPts = [];
    for (let k = 0; k <= 8; k++) {
      const pd = evalEgg(-0.155, 0.46 + 0.48 * (k / 8), 0.002);
      dPts.push(new THREE.Vector3(sx * pd[0], pd[1], pd[2]));
    }
    const dGap = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(dPts), 10, 0.0025, 4, false), shutLineMat);
    targetGroup.add(stalk, mirCap, mirFace, keyCyl, sm, swTube, dGap);
  }
  // Body-colored (White) fuel filler lid with thin dark perimeter ring on right rear (-X)
  const pFuel = evalEgg(-1.26, 0.50, 0.004);
  const fuelRing = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.008, 22), shutLineMat);
  fuelRing.rotation.z = Math.PI / 2; fuelRing.position.set(-pFuel[0], pFuel[1], -1.26);
  const fuelLid = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.011, 22), paintMat);
  fuelLid.rotation.z = Math.PI / 2; fuelLid.position.set(-pFuel[0] - 0.002, pFuel[1], -1.26);
  targetGroup.add(fuelRing, fuelLid);

  // Underbody floor + tight wheelhouse tubs
  const under = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.030, 2.75), darkTrimMat);
  under.position.set(0, 0.21, 0);
  targetGroup.add(under);
  [
    [fAxZ, rf,  bp.alignment.frontTrackMm * 0.5 * MM],
    [fAxZ, rf, -bp.alignment.frontTrackMm * 0.5 * MM],
    [rAxZ, rr,  bp.alignment.rearTrackMm * 0.5 * MM],
    [rAxZ, rr, -bp.alignment.rearTrackMm * 0.5 * MM]
  ].forEach(([wz, rArch, wx]) => {
    const tub = new THREE.Mesh(new THREE.CylinderGeometry(rArch - 0.016, rArch - 0.016, 0.18, 18, 1, true, 0, Math.PI), darkTrimMat);
    tub.rotation.z = Math.PI / 2; tub.position.set(wx * 0.84, archCY, wz);
    const wall = new THREE.Mesh(new THREE.CircleGeometry(rArch - 0.016, 16, 0, Math.PI), darkTrimMat);
    wall.rotation.y = wx > 0 ? Math.PI / 2 : -Math.PI / 2; wall.position.set(wx * 0.70, archCY, wz);
    targetGroup.add(tub, wall);
  });

  // Optional i-CUP Aero Kit
  if (cupAeroGroupOpt) {
    const lip = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.04, 0.16), carbonMat);
    lip.position.set(0, 0.19, 1.66);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.04, 0.20), carbonMat);
    wing.position.set(0, 1.48, -1.44); wing.rotation.x = -0.16;
    cupAeroGroupOpt.name = 'mitsuICupAero';
    cupAeroGroupOpt.add(lip, wing);
    targetGroup.add(cupAeroGroupOpt);
  }

  // [9] OEM Mitsubishi i Staggered Wheels & Sculpted 5-Hole Dish Wheel Covers
  const AL = bp.alignment;
  const tireMat = new THREE.MeshStandardMaterial({ map: AUTO_PART_TEX.tireTex, color: 0x16181d, roughness: 0.86, metalness: 0.03 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xe8edf2, metalness: 0.90, roughness: 0.14, side: THREE.DoubleSide });
  const spokeMat = new THREE.MeshStandardMaterial({ color: AL.spokeHex, metalness: 0.55, roughness: 0.24 });
  const calMat = new THREE.MeshStandardMaterial({ color: AL.caliperHex, roughness: 0.35, metalness: 0.3 });
  const rotorMat = new THREE.MeshStandardMaterial({ map: AUTO_PART_TEX.rotorTex, color: 0x9aa3af, metalness: 0.86, roughness: 0.32 });
  const holeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.88 });

  function makeIWheel(x, z, isLeft, diaMm, wMm, camberDeg) {
    const tireR = (diaMm * 0.5) * MM, tireHW = (wMm * 0.5) * MM, rimR = (AL.rimDiaMm * 0.5) * MM;
    const prof = [
      new THREE.Vector2(rimR - 0.004, -tireHW * 0.92),
      new THREE.Vector2(tireR * 0.94, -tireHW * 1.02),
      new THREE.Vector2(tireR, -tireHW * 0.84),
      new THREE.Vector2(tireR,  tireHW * 0.84),
      new THREE.Vector2(tireR * 0.94,  tireHW * 1.02),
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
    const cal = new THREE.Mesh(new THREE.BoxGeometry(0.040, rimR * 0.45, rimR * 0.30), calMat);
    cal.position.set(isLeft ? 0.016 : -0.016, rimR * 0.24, -rimR * 0.42);
    camberGroup.add(cal);
    const spin = new THREE.Group();
    spin.name = 'aiWheelSpin';
    const tire = new THREE.Mesh(new THREE.LatheGeometry(prof, 24), tireMat);
    tire.rotation.z = Math.PI / 2; tire.castShadow = true;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(rimR, rimR, wMm * MM * 0.9, 22, 1, true), new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.35, side: THREE.DoubleSide }));
    barrel.rotation.z = Math.PI / 2;
    const wRot = rotorMat.clone();
    pivot.userData.rotorMat = wRot;
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.72, rimR * 0.72, 0.020, 18), wRot);
    rotor.rotation.z = Math.PI / 2; rotor.position.x = isLeft ? 0.014 : -0.014;
    const outerLip = new THREE.Mesh(new THREE.TorusGeometry(rimR - 0.003, 0.009, 8, 24), rimMat);
    outerLip.rotation.y = Math.PI / 2; outerLip.position.x = isLeft ? tireHW * 0.84 : -tireHW * 0.84;
    const faceX = isLeft ? tireHW * 0.66 : -tireHW * 0.66;
    const coverDisc = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.96, rimR * 0.96, 0.016, 24), spokeMat);
    coverDisc.rotation.z = Math.PI / 2; coverDisc.position.x = faceX;
    spin.add(tire, barrel, rotor, outerLip, coverDisc);
    for (let sp = 0; sp < 5; sp++) {
      const ang = (sp * Math.PI * 2) / 5;
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.155, rimR * 0.155, 0.020, 14), holeMat);
      hole.rotation.z = Math.PI / 2;
      hole.position.set(faceX + (isLeft ? 0.002 : -0.002), Math.cos(ang) * rimR * 0.63, Math.sin(ang) * rimR * 0.63);
      spin.add(hole);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.022, 12), rimMat);
    hub.rotation.z = Math.PI / 2; hub.position.x = faceX + (isLeft ? 0.004 : -0.004);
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
  wheelOut.fl = makeIWheel( fX, fAxZ, true,  AL.frontTireDiaMm, AL.frontTireWMm, AL.frontCamberDeg);
  wheelOut.fr = makeIWheel(-fX, fAxZ, false, AL.frontTireDiaMm, AL.frontTireWMm, AL.frontCamberDeg);
  wheelOut.rl = makeIWheel( rX, rAxZ, true,  AL.rearTireDiaMm,  AL.rearTireWMm,  AL.rearCamberDeg);
  wheelOut.rr = makeIWheel(-rX, rAxZ, false, AL.rearTireDiaMm,  AL.rearTireWMm,  AL.rearCamberDeg);
}

buildMitsubishiIClassA(STREET_CAD_BLUEPRINTS.MITSU_I_HA1W, mitsuIGroup, mitsuIWheels, mitsuICupAeroGroup);
chassisGroup.add(mitsuIGroup);
buildStreetCadVehicle(STREET_CAD_BLUEPRINTS.WAGONR_CUSTOM, wagonrGroup, wagonrWheels, null);
chassisGroup.add(wagonrGroup);

// ============================================================
// AUTOMOTIVE CAD BLUEPRINT & PARAMETRIC SURFACE COMPILER (No UI — Pure Code CAD)
// Model: Nissan Skyline GT-R (BCNR33) — 4-View Blueprint Pixel-Measured Spec
// Full Smoke Glass (Zero Interior), Deep Recessed Grille/Intercooler, Exhaust Bumper Cutout
// ============================================================
const CAR_CAD_BLUEPRINTS = {
  BCNR33_GT7_WIDEBODY: {
    meta: { name: 'BCNR33 GT-R GT7 Widebody', paintHex: 0x1f123a, paintRoughness: 0.15, paintMetalness: 0.72 },
    chassis: {
      lengthMm: 4675, wheelbaseMm: 2720,
      frontAxleZMm: 1280, rearAxleZMm: -1440,
      frontArchRadiusMm: 358, rearArchRadiusMm: 358, archCenterYMm: 338
    },
    alignment: {
      frontTrackMm: 1690, rearTrackMm: 1718,
      frontCamberDeg: -2.5, rearCamberDeg: -1.8,
      tireDiameterMm: 658, tireWidthMm: 275, rimDiameterMm: 438, rimDepthMm: 252,
      spokeCount: 6, spokeColorHex: 0xd1d5db, caliperColorHex: 0xd97706, rotorDiameterMm: 332
    },
    // Pixel-Measured from 4-View Blueprint (4675mm x 1880mm Widebody x 1360mm)
    bodyStationsMm: [
      { z: -2375, yTop: 950, ySh: 895, yMid: 590, yBot: 335, wSh: 774, wMax: 826, wBot: 748, crown: 14 },
      { z: -2128, yTop: 965, ySh: 910, yMid: 595, yBot: 288, wSh: 816, wMax: 888, wBot: 808, crown: 20 },
      { z: -1836, yTop: 975, ySh: 920, yMid: 600, yBot: 242, wSh: 840, wMax: 932, wBot: 856, crown: 22 },
      { z: -1440, yTop: 975, ySh: 920, yMid: 610, yBot: 205, wSh: 852, wMax: 954, wBot: 886, crown: 22 }, // Rear Blister Peak
      { z:  -960, yTop: 968, ySh: 912, yMid: 585, yBot: 205, wSh: 840, wMax: 926, wBot: 860, crown: 14 },
      { z:  -240, yTop: 960, ySh: 904, yMid: 575, yBot: 205, wSh: 830, wMax: 912, wBot: 848, crown: 10 }, // Smooth Door Waist
      { z:   550, yTop: 955, ySh: 898, yMid: 575, yBot: 205, wSh: 832, wMax: 916, wBot: 850, crown: 12 },
      { z:   815, yTop: 952, ySh: 898, yMid: 575, yBot: 205, wSh: 834, wMax: 924, wBot: 855, crown: 18 }, // Cowl Base
      { z:  1280, yTop: 912, ySh: 862, yMid: 570, yBot: 205, wSh: 842, wMax: 950, wBot: 880, crown: 20 }, // Convex R33 Hood/Fender Arch
      { z:  1670, yTop: 874, ySh: 826, yMid: 552, yBot: 205, wSh: 816, wMax: 910, wBot: 840, crown: 18 },
      { z:  2020, yTop: 822, ySh: 776, yMid: 534, yBot: 212, wSh: 775, wMax: 846, wBot: 786, crown: 16 },
      { z:  2140, yTop: 788, ySh: 740, yMid: 528, yBot: 222, wSh: 746, wMax: 804, wBot: 748, crown: 17 },
      { z:  2280, yTop: 742, ySh: 692, yMid: 524, yBot: 240, wSh: 700, wMax: 736, wBot: 692, crown: 18 }  // Smooth Rounded Nose Corners
    ],
    // High-Density Smooth R33 Greenhouse & Window Stations (11 stations for silky curves)
    cabinStationsMm: [
      { z: -1680, y:  972, w: 745, bow: -22 },
      { z: -1440, y: 1086, w: 710, bow: -18 },
      { z: -1200, y: 1188, w: 674, bow: -14 },
      { z:  -940, y: 1282, w: 636, bow:  -6 },
      { z:  -700, y: 1332, w: 608, bow:   0 },
      { z:  -310, y: 1342, w: 598, bow:   0 }, // Roof Peak
      { z:   180, y: 1330, w: 606, bow:   0 }, // Front Roof Header (covered by painted roof)
      { z:   320, y: 1265, w: 630, bow:  10 }, // Windshield Top Edge
      { z:   520, y: 1130, w: 676, bow:  20 },
      { z:   680, y: 1030, w: 714, bow:  28 },
      { z:   815, y:  948, w: 748, bow:  34 }  // Cowl Base
    ],
    aero: {
      splitterFrontZMm: 2405, splitterRearZMm: 2040, splitterWidthMm: 1460, splitterHeightMm: 215, splitterThickMm: 42,
      sideSkirtWidthMm: 110, sideSkirtLengthMm: 1880, sideSkirtHeightMm: 205,
      wingSpanMm: 1520, wingChordMm: 245, wingHeightMm: 1085, wingZMm: -2290, wingAoADeg: 7.5,
      wingPedestalXMm: 695
    },
    lighting: {
      hlUStart: 0.36, hlUSpan: 0.56, hlVStart: 0.36, hlVSpan: 0.26,
      tailOuterXMm: 605, tailOuterDiaMm: 122, tailInnerXMm: 430, tailInnerDiaMm: 110, tailYMm: 758,
      intercoolerWMm: 760, intercoolerHMm: 165, grilleWMm: 560, grilleHMm: 74
    },
    // Left side in Rear View = +X (+495mm) in car coordinates!
    exhaust: { xMm: 495, yMm: 295, zMm: -2405, boreDiaMm: 116, tipLengthMm: 280, upsweepDeg: 6.0 }
  }
};

const r33Group = new THREE.Group();
r33Group.visible = true;
const r33Wheels = { fl: null, fr: null, rl: null, rr: null };
let r33BrakeMat = null;

