'use strict';
function buildCarFromCadBlueprint(bp, targetGroup, wheelOut) {
  const MM = 0.001;
  const paintMat = r33PaintMatRef = (typeof THREE.MeshPhysicalMaterial === 'function')
    ? new THREE.MeshPhysicalMaterial({ color: bp.meta.paintHex, roughness: 0.17, metalness: 0.52, reflectivity: 0.92, clearcoat: 1.0, clearcoatRoughness: 0.035, normalMap: AUTO_PART_TEX.flakeNormalTex, normalScale: new THREE.Vector2(0.14, 0.14), clearcoatNormalMap: AUTO_PART_TEX.orangePeelNormalTex, clearcoatNormalScale: new THREE.Vector2(0.08, 0.08), envMapIntensity: 1.18, side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({ color: bp.meta.paintHex, roughness: bp.meta.paintRoughness, metalness: bp.meta.paintMetalness, side: THREE.DoubleSide });
  const carbonMat = new THREE.MeshStandardMaterial({ map: AUTO_PART_TEX.carbonTex, bumpMap: AUTO_PART_TEX.carbonTex, bumpScale: 0.004, roughness: 0.26, metalness: 0.38, envMapIntensity: 1.15, side: THREE.DoubleSide });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x11141a, roughness: 0.78, metalness: 0.08, envMapIntensity: 0.42, side: THREE.DoubleSide });
  const shutMat = new THREE.MeshStandardMaterial({ color: 0x05070c, roughness: 0.94, envMapIntensity: 0.2 });
  const chromeMat = new THREE.MeshStandardMaterial({ map: AUTO_PART_TEX.tiTex, color: 0xf1f5f9, roughness: 0.10, metalness: 0.95, envMapIntensity: 1.65 });
  const gtrBadgeMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });
  // FULL DARK SMOKE GLASS (Opaque glossy obsidian tint with crisp sky reflection — zero interior visible!)
  const fullSmokeGlassMat = (typeof THREE.MeshPhysicalMaterial === 'function')
    ? new THREE.MeshPhysicalMaterial({ color: 0x06080d, roughness: 0.04, metalness: 0.06, clearcoat: 1.0, clearcoatRoughness: 0.025, envMapIntensity: 0.62, side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({ color: 0x06080d, roughness: 0.06, metalness: 0.30, side: THREE.DoubleSide });
  const amberSignalMat = new THREE.MeshStandardMaterial({ map: AUTO_PART_TEX.flutedLensTex, bumpMap: AUTO_PART_TEX.flutedLensTex, bumpScale: 0.002, color: 0xb86208, emissive: 0xd97706, emissiveIntensity: 0.12, roughness: 0.08, metalness: 0.15, envMapIntensity: 1.6 });
  const tailStripMat = (typeof THREE.MeshPhysicalMaterial === 'function')
    ? new THREE.MeshPhysicalMaterial({ map: AUTO_PART_TEX.flutedLensTex, bumpMap: AUTO_PART_TEX.flutedLensTex, bumpScale: 0.002, color: 0x9c4d08, emissive: 0xb45309, emissiveIntensity: 0.10, roughness: 0.07, metalness: 0.14, clearcoat: 1.0, clearcoatRoughness: 0.03, envMapIntensity: 1.65 })
    : new THREE.MeshStandardMaterial({ color: 0x9c4d08, roughness: 0.10, metalness: 0.2 });
  const revMat = (typeof THREE.MeshPhysicalMaterial === 'function')
    ? new THREE.MeshPhysicalMaterial({ map: AUTO_PART_TEX.flutedLensTex, bumpMap: AUTO_PART_TEX.flutedLensTex, bumpScale: 0.002, color: 0xd4dae2, roughness: 0.06, metalness: 0.18, clearcoat: 1.0, clearcoatRoughness: 0.03, envMapIntensity: 1.75 })
    : new THREE.MeshStandardMaterial({ color: 0xd4dae2, roughness: 0.10, metalness: 0.2 });
  r33BrakeMat = (typeof THREE.MeshPhysicalMaterial === 'function')
    ? new THREE.MeshPhysicalMaterial({ map: AUTO_PART_TEX.rubyRoundTex, bumpMap: AUTO_PART_TEX.rubyRoundTex, bumpScale: 0.0025, color: 0x6e0b10, emissive: 0xff1616, emissiveIntensity: 0.08, roughness: 0.06, metalness: 0.12, clearcoat: 1.0, clearcoatRoughness: 0.025, envMapIntensity: 1.85 })
    : new THREE.MeshStandardMaterial({ map: AUTO_PART_TEX.rubyRoundTex, color: 0x6e0b10, emissive: 0xff1616, emissiveIntensity: 0.08, roughness: 0.10, metalness: 0.15 });

  function createSkylinePlateTex() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#090d16'; ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 4; ctx.strokeRect(4, 4, 248, 120);
    ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('BNL R33', 128, 66);
    return new THREE.CanvasTexture(c);
  }
  const skylinePlateMat = new THREE.MeshBasicMaterial({ map: createSkylinePlateTex() });

  const bodyStations = bp.bodyStationsMm.map(s => ({
    z: s.z * MM, yTop: s.yTop * MM, ySh: s.ySh * MM, yMid: s.yMid * MM, yBot: s.yBot * MM,
    wSh: s.wSh * MM, wMax: s.wMax * MM, wBot: s.wBot * MM, crown: s.crown * MM
  }));
  const cabStations = bp.cabinStationsMm.map(s => ({
    z: s.z * MM, y: s.y * MM, w: s.w * MM, bow: s.bow * MM
  }));

  function catmull1D(p0, p1, p2, p3, t) {
    const t2 = t * t, t3 = t2 * t;
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  }
  function sampleProfile(keys, z) {
    if (z <= keys[0].z) return keys[0];
    if (z >= keys[keys.length - 1].z) return keys[keys.length - 1];
    let idx = 0;
    while (idx < keys.length - 2 && keys[idx + 1].z < z) idx++;
    const k0 = keys[Math.max(0, idx - 1)], k1 = keys[idx], k2 = keys[idx + 1], k3 = keys[Math.min(keys.length - 1, idx + 2)];
    const t = (z - k1.z) / (k2.z - k1.z || 1);
    const out = { z };
    for (const prop of Object.keys(k1)) {
      if (prop !== 'z') out[prop] = catmull1D(k0[prop], k1[prop], k2[prop], k3[prop], t);
    }
    return out;
  }
  function buildSymmetricLoft(nu, nv, evalHalfPt, mat, castShadow = true) {
    [-1, 1].forEach(side => {
      const pos = [], uvs = [], idx = [];
      for (let iu = 0; iu <= nu; iu++) {
        const u = iu / nu;
        for (let iv = 0; iv <= nv; iv++) {
          const v = iv / nv;
          const p = evalHalfPt(u, v);
          pos.push(p[0] * side, p[1], p[2]);
          uvs.push(u, v);
        }
      }
      const stride = nv + 1;
      for (let iu = 0; iu < nu; iu++) {
        for (let iv = 0; iv < nv; iv++) {
          const a = iu * stride + iv, b = a + 1, c = a + stride, d = c + 1;
          if (side > 0) idx.push(a, d, b, a, c, d);
          else idx.push(a, b, d, a, d, c);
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
    });
  }
  function buildStripAlongCurve(ptsA, ptsB, mat) {
    [-1, 1].forEach(side => {
      const pos = [], idx = [];
      for (let i = 0; i < ptsA.length; i++) {
        pos.push(ptsA[i][0] * side, ptsA[i][1], ptsA[i][2]);
        pos.push(ptsB[i][0] * side, ptsB[i][1], ptsB[i][2]);
        if (i < ptsA.length - 1) {
          const b = i * 2;
          if (side > 0) idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
          else idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat);
      m.castShadow = true;
      targetGroup.add(m);
    });
  }

  const zMin = bodyStations[0].z, zMax = bodyStations[bodyStations.length - 1].z;
  const rf = bp.chassis.frontArchRadiusMm * MM, rr = bp.chassis.rearArchRadiusMm * MM;
  const fAxZ = bp.chassis.frontAxleZMm * MM, rAxZ = bp.chassis.rearAxleZMm * MM;
  const archCY = bp.chassis.archCenterYMm * MM;

  const sstep = (a, b, x) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a || 1e-5)));
    return t * t * (3 - 2 * t);
  };
  const boxMask = (u, u0, u1, fU, v, v0, v1, fV) =>
    sstep(u0, u0 + fU, u) * (1 - sstep(u1 - fU, u1, u)) *
    sstep(v0, v0 + fV, v) * (1 - sstep(v1 - fV, v1, v));

  function evalBodySide(z, v) {
    const s = sampleProfile(bodyStations, z);
    // Smooth wheel-arch cutout with bounded tangent (eliminates upper-fender shading creases)
    let yArch = s.yBot;
    const df = Math.abs(z - fAxZ), dr = Math.abs(z - rAxZ);
    const archSoft = 0.065;
    if (df < rf + archSoft) {
      const w = 1 - sstep(rf * 0.72, rf + archSoft, df);
      const cl = Math.min(rf * 0.94, df);
      const hA = archCY + Math.sqrt(Math.max(0, rf * rf - cl * cl));
      yArch = Math.max(yArch, s.yBot + (hA - s.yBot) * w);
    }
    if (dr < rr + archSoft) {
      const w = 1 - sstep(rr * 0.72, rr + archSoft, dr);
      const cl = Math.min(rr * 0.94, dr);
      const hA = archCY + Math.sqrt(Math.max(0, rr * rr - cl * cl));
      yArch = Math.max(yArch, s.yBot + (hA - s.yBot) * w);
    }

    const xBevel = 1.0, yTopBevel = 0.0, yBotBevel = 0.0;

    if (v <= 0.36) {
      const t = v / 0.36;
      const x = s.wSh * Math.sin(t * Math.PI * 0.5) * xBevel;
      const y = s.yTop + s.crown * Math.cos(t * Math.PI * 0.5) - (s.yTop - s.ySh) * (1 - Math.cos(t * Math.PI * 0.5)) + yTopBevel;
      return [x, y, z];
    } else {
      // Smooth C1-continuous bodyside cross-section (eliminates sharp mid-body crease at v=0.70)
      const uS = (v - 0.36) / 0.64;
      const uSmooth = uS * uS * (3 - 2 * uS);
      const sideBulge = Math.pow(Math.sin(uS * Math.PI), 0.85);
      const xBase = s.wSh * (1 - uSmooth) + s.wBot * uSmooth;
      const xPeakAdd = Math.max(0, s.wMax - 0.5 * (s.wSh + s.wBot)) * sideBulge;
      const x = (xBase + xPeakAdd) * xBevel;
      const y = s.ySh + (yArch - s.ySh) * (uSmooth * 0.38 + uS * 0.62) + yBotBevel;
      return [x, y, z];
    }
  }

  // [1] High-Resolution C1-Continuous Body Shell + Smooth Beveled Bumper Caps
  buildSymmetricLoft(96, 28, (u, v) => evalBodySide(zMin + u * (zMax - zMin), v), paintMat, true);

  // Front Bumper Cap with Tangent-Matched C1 Corner Fillet, Slant-Nose Profile & Zero-Seam Headlight Pocket
  buildSymmetricLoft(56, 40, (u, v) => {
    const edge = evalBodySide(zMax, v);
    const y = edge[1];
    const cornerR = 0.095;
    const th0 = 0.28; // matches body fender taper angle at zMax for seamless C1 join
    // Smooth automotive slant-nose side profile: zero hood lip overhang, peaks at bumper shelf, tucks smoothly at chin
    const noseProf = (0.08 + 0.92 * sstep(0.0, 0.62, v)) * (1.0 - 0.70 * sstep(0.68, 1.00, v));
    const xEnd = edge[0] - cornerR * Math.cos(th0);
    const zArcMax = cornerR * (1.0 - Math.sin(th0));
    let x, zWrap;
    if (u > 0.76) {
      const th = th0 + ((1.0 - u) / 0.24) * (Math.PI * 0.5 - th0);
      x = edge[0] - cornerR * (Math.cos(th0) - Math.cos(th));
      zWrap = cornerR * (Math.sin(th) - Math.sin(th0)) * noseProf;
    } else {
      const uIn = u / 0.76;
      x = xEnd * uIn;
      zWrap = (zArcMax + 0.042 * (1 - uIn * uIn)) * noseProf;
    }
    let zBulge = zWrap;
    // Upper GT-R Grille pocket
    const grilleV = sstep(0.36, 0.42, v) * (1 - sstep(0.53, 0.59, v));
    const grilleU = 1 - sstep(0.36, 0.42, u);
    zBulge -= 0.058 * grilleV * grilleU;
    // Exact Headlight-Contoured Pocket (stays behind corner lens all the way to u=0.975!)
    const uF = Math.max(0, Math.min(1, (x - 0.355) / 0.355));
    const yHlBot = 0.578 + 0.008 * uF * uF;
    const yHlTop = 0.668;
    const hlXMask = sstep(0.335, 0.362, x) * (1 - sstep(0.975, 1.00, u));
    const hlYMask = sstep(yHlBot - 0.011, yHlBot + 0.004, y) * (1 - sstep(yHlTop - 0.007, yHlTop + 0.005, y));
    const hlMask = hlXMask * hlYMask;
    const zHlPocket = (0.015 - 0.045 * uF) * (1 - sstep(0.96, 1.00, u));
    zBulge = zBulge * (1 - hlMask) + zHlPocket * hlMask;
    const shelfV = sstep(0.55, 0.62, v) * (1 - sstep(0.70, 0.76, v));
    zBulge += 0.016 * shelfV * (1 - 0.5 * u * u);
    zBulge -= 0.032 * sstep(0.80, 1.00, v) * (1 - sstep(0.78, 0.94, u));
    zBulge -= 0.088 * (1 - sstep(0.42, 0.50, u)) * sstep(0.70, 0.76, v) * (1 - sstep(0.92, 0.97, v));
    zBulge -= 0.056 * boxMask(u, 0.52, 0.78, 0.05, v, 0.72, 0.94, 0.05);
    return [x, y, zMax + zBulge];
  }, paintMat, true);

  // Sculpted Rear Trunk & Bumper Cap with C1-Continuous 5.5cm Corner Fillet (eliminates sharp vertical rear crease!)
  buildSymmetricLoft(36, 32, (u, v) => {
    const edge = evalBodySide(zMin, v);
    const cornerR = 0.055;
    let x, zWrap;
    if (u > 0.84) {
      const th = ((1.0 - u) / 0.16) * (Math.PI * 0.5);
      x = edge[0] - cornerR * (1 - Math.cos(th));
      zWrap = -cornerR * Math.sin(th);
    } else {
      const uIn = u / 0.84;
      x = (edge[0] - cornerR) * uIn;
      zWrap = -cornerR - 0.018 * (1 - uIn * uIn) * (0.35 + 0.65 * Math.sin(v * Math.PI));
    }
    let zOff = zWrap;
    const rearShelf = sstep(0.60, 0.67, v) * (1 - sstep(0.74, 0.80, v));
    zOff -= 0.022 * rearShelf * (1 - sstep(0.74, 0.90, u));
    zOff += 0.030 * (1 - sstep(0.22, 0.28, u)) * sstep(0.66, 0.72, v) * (1 - sstep(0.86, 0.91, v));
    return [x, edge[1], zMin + zOff];
  }, paintMat, true);

  // Door & Hood Panel Shutlines
  [-0.580, 0.660].forEach(zLine => {
    const ptsA = [], ptsB = [];
    for (let i = 0; i <= 8; i++) {
      const v = 0.34 + 0.58 * (i / 8);
      const pA = evalBodySide(zLine - 0.003, v), pB = evalBodySide(zLine + 0.003, v);
      ptsA.push([pA[0] + 0.003, pA[1], pA[2]]);
      ptsB.push([pB[0] + 0.003, pB[1], pB[2]]);
    }
    buildStripAlongCurve(ptsA, ptsB, shutMat);
  });

  // [2] Recessed Full-Smoke Greenhouse + Independent 3D Pillars, Roof Skin & Window Frames
  const czMin = cabStations[0].z, czMax = cabStations[cabStations.length - 1].z;
  function evalCabin(u, v) {
    const z = czMin + u * (czMax - czMin);
    const c = sampleProfile(cabStations, z);
    const roofRound = v > 0.86 ? 0.007 * Math.pow((v - 0.86) / 0.14, 2) : 0;
    return [c.w * v, c.y + 0.024 * (1 - v * v) - roofRound, z + c.bow * (1 - v * v)];
  }
  function evalR33SideWin(uCab, vSide) {
    const z = czMin + uCab * (czMax - czMin);
    const pTop = evalCabin(uCab, 0.996);
    const pBot = evalBodySide(z, 0.255);
    return [
      pTop[0] + (pBot[0] - pTop[0]) * vSide,
      pTop[1] + (pBot[1] - pTop[1]) * vSide - 0.010 * Math.pow(vSide, 1.6),
      pTop[2] + (pBot[2] - pTop[2]) * vSide
    ];
  }
  // 1) Recessed Front/Rear Glass (inset 12mm inside A/C-pillars & roof header for real 3D frame depth!)
  buildSymmetricLoft(40, 20, (u, v) => {
    const p = evalCabin(u, v);
    return [p[0] * 0.982, p[1] - 0.012, p[2] - (u > 0.72 ? 0.008 : (u < 0.30 ? -0.008 : 0))];
  }, fullSmokeGlassMat, false);
  // 2) Recessed Side Windows (inset 13mm inside upper rail, B-pillar, C-pillar & beltline!)
  buildSymmetricLoft(36, 12, (u, v) => {
    const p = evalR33SideWin(u, v);
    return [p[0] - 0.013, p[1] - 0.006 * (1 - v), p[2]];
  }, fullSmokeGlassMat, false);

  // 3) Independent Painted Roof Skin (extends forward to u=0.785 over curved front header — zero glass bleed!)
  buildSymmetricLoft(24, 16, (u, v) => {
    const p = evalCabin(0.28 + u * 0.505, v);
    return [p[0], p[1] + 0.005, p[2]];
  }, paintMat, true);

  // 4) Independent 3D Painted A-Pillars (proud +16mm over recessed windshield & side glass)
  buildSymmetricLoft(16, 4, (u, v) => {
    const uCab = 0.71 + 0.29 * u;
    const vCab = 0.89 + 0.12 * v;
    const p = evalCabin(uCab, vCab);
    return [p[0] + 0.004, p[1] + 0.004, p[2]];
  }, paintMat, true);

  // 5) Independent B-Pillar Divider (sits proud between front & rear side windows)
  const bTop = [], bBot = [];
  const uB = (-0.240 - czMin) / (czMax - czMin);
  const pBTop = evalR33SideWin(uB, 0.02), pBBot = evalR33SideWin(uB, 0.99);
  bTop.push([pBTop[0] - 0.004, pBTop[1], pBTop[2] - 0.028], [pBBot[0] - 0.004, pBBot[1], pBBot[2] - 0.028]);
  bBot.push([pBTop[0] - 0.004, pBTop[1], pBTop[2] + 0.028], [pBBot[0] - 0.004, pBBot[1], pBBot[2] + 0.028]);
  buildStripAlongCurve(bTop, bBot, darkMat);

  // 6) Smooth Upper Window Frame & Black Rubber Molding (36 segs, stands 14mm proud of recessed glass)
  const railT = [], railB = [], trimT = [], trimB = [], beltT = [], beltB = [];
  for (let i = 0; i <= 36; i++) {
    const u = 0.29 + 0.71 * (i / 36);
    const z = czMin + u * (czMax - czMin);
    const pTop = evalCabin(u, 1.006);
    const pBot = evalBodySide(z, 0.255);
    const aCorner = Math.exp(-Math.pow((u - 0.74) / 0.07, 2)) * 0.006;
    const drop = 0.022 + aCorner;
    const xFrac = 0.068;
    railT.push([pTop[0] + 0.004, pTop[1] + 0.004, pTop[2]]);
    railB.push([pTop[0] + (pBot[0] - pTop[0]) * xFrac + 0.004, pTop[1] - drop, pTop[2]]);
    trimT.push([pTop[0] + (pBot[0] - pTop[0]) * xFrac + 0.003, pTop[1] - drop + 0.002, pTop[2]]);
    trimB.push([pTop[0] + (pBot[0] - pTop[0]) * (xFrac + 0.024) - 0.002, pTop[1] - drop - 0.009, pTop[2]]);
  }
  buildStripAlongCurve(railT, railB, paintMat);
  buildStripAlongCurve(trimT, trimB, darkMat);

  // 7) Beltline Black Rubber Molding seated flush along side window sill (covers glass-to-door step)
  for (let i = 0; i <= 28; i++) {
    const u = 0.13 + 0.87 * (i / 28);
    const z = czMin + u * (czMax - czMin);
    const pBot = evalBodySide(z, 0.255);
    beltT.push([pBot[0] - 0.008, pBot[1] + 0.005, pBot[2]]);
    beltB.push([pBot[0] + 0.004, pBot[1] - 0.006, pBot[2]]);
  }
  buildStripAlongCurve(beltT, beltB, darkMat);

  // 8) Seamless Flush R33 C-Pillar Sail (rounded side-window fillets, proud of recessed glass, flush at body)
  buildSymmetricLoft(18, 16, (u, v) => {
    const sV = v * v * (3 - 2 * v);
    const topFillet = 0.055 * Math.pow(Math.max(0, 1 - v / 0.28), 2);
    const botFillet = -0.045 * Math.pow(Math.max(0, (v - 0.72) / 0.28), 2);
    const uFront = 0.30 - 0.13 * sV + topFillet + botFillet;
    const p = evalR33SideWin(u * uFront, v);
    const baseSink = 0.008 * (1 - u) * v;
    return [p[0] + 0.004 * (1 - 0.5 * v), p[1] + 0.004 * (1 - v) - baseSink, p[2]];
  }, paintMat, true);
  // Rear-glass outer C-pillar border (v=0.88..1.00, smooth rounded bevel into roof & side sail)
  buildSymmetricLoft(18, 6, (u, v) => {
    const uCab = 0.30 * u;
    const vCab = 0.88 + 0.12 * v;
    const p = evalCabin(uCab, vCab);
    return [p[0] + 0.004 * v, p[1] + 0.0045 * sstep(0, 1, v), p[2]];
  }, paintMat, true);

  // Sleek Aero Teardrop Side Mirrors & Flush Door Handles
  [-0.815, 0.815].forEach(sx => {
    const sgn = Math.sign(sx);
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.022, 0.036), darkMat);
    stalk.position.set(sx * 1.01, 0.972, 0.560);
    stalk.rotation.z = sgn * 0.20;
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.072, 0.092), paintMat);
    mir.position.set(sx * 1.085, 0.988, 0.552);
    mir.rotation.y = -sgn * 0.22;
    const mirGlass = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.056, 0.010), darkMat);
    mirGlass.position.set(sx * 1.085, 0.988, 0.506);
    mirGlass.rotation.y = -sgn * 0.22;
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.024, 0.140), darkMat);
    handle.position.set(sx * 1.08, 0.835, -0.320);
    // Front Fender Amber Side Marker & Red/Silver GT Badge (z = +0.875m)
    const fxMarker = (evalBodyXAtYZ(0.875, 0.665) + 0.004) * sgn;
    const sideMarker = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.026, 0.068), amberSignalMat);
    sideMarker.position.set(fxMarker, 0.665, 0.875);
    const fxBadge = (evalBodyXAtYZ(0.875, 0.540) + 0.004) * sgn;
    const gtBadge = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.032, 0.044), gtrBadgeMat);
    gtBadge.position.set(fxBadge, 0.540, 0.875);
    targetGroup.add(stalk, mir, mirGlass, handle, sideMarker, gtBadge);
  });

  // [3] Unified Single-Cover 3D PBR BCNR33 Series 3 Xenon Headlights (Seamless Polycarbonate Dome + Smooth Wrap)
  const L = bp.lighting;
  const r33LensMat = (typeof THREE.MeshPhysicalMaterial === 'function')
    ? new THREE.MeshPhysicalMaterial({ color: 0xdbeafe, roughness: 0.02, metalness: 0.12, clearcoat: 1.0, clearcoatRoughness: 0.02, envMapIntensity: 2.1, transparent: true, opacity: 0.28, side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.04, metalness: 0.70, transparent: true, opacity: 0.28, side: THREE.DoubleSide });
  const r33ReflectorMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.10, metalness: 0.95, envMapIntensity: 1.6, side: THREE.DoubleSide });
  const r33CornerChromeMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.65, envMapIntensity: 0.9, side: THREE.DoubleSide });
  const r33ProjectorGlassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.04, metalness: 0.90, envMapIntensity: 2.0 });
  const r33MutedAmberMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.32, metalness: 0.30, envMapIntensity: 0.7 });

  function evalBodyXAtYZ(z, yTarget) {
    let lo = 0.25, hi = 0.78;
    for (let it = 0; it < 10; it++) {
      const mid = 0.5 * (lo + hi);
      const pt = evalBodySide(z, mid);
      if (pt[1] > yTarget) lo = mid; else hi = mid;
    }
    return evalBodySide(z, 0.5 * (lo + hi))[0];
  }

  // Mathematically flush C1-continuous headlight curve locked to Front Bumper Cap (v=0.36..0.59) & Fender Shoulder!
  function evalHeadlightPt(sideSign, t, s, depthOffset) {
    const smoothStep = (a, b, x) => {
      const k = Math.max(0, Math.min(1, (x - a) / (b - a)));
      return k * k * (3 - 2 * k);
    };
    const wrap = smoothStep(0.48, 0.70, t);
    const uFront = Math.min(1, t / 0.58);
    const uSide = Math.max(0, (t - 0.55) / 0.45);

    // Exact Front Bumper Cap unrecessed Z profile (0.054 bulge, u_cap from 0.485 to 1.0)
    const uCap = 0.485 + uFront * (1.0 - 0.485);
    const zFront = zMax + 0.054 * (1 - uCap * uCap) * 0.96 - 0.014;
    const zSide = zMax - 0.008 - uSide * 0.178;
    const zBase = zFront * (1 - wrap) + zSide * wrap;

    // Horizontal, sleek R33 side headlight profile (no upswept triangle!)
    const yBotFront = 0.578 + 0.008 * (uFront * uFront);
    const yBotSide = 0.586 + 0.024 * (uSide * uSide);
    const yBot = yBotFront * (1 - wrap) + yBotSide * wrap;

    const yTopFront = 0.668;
    const yTopSide = 0.664 - 0.012 * uSide;
    const yTop = yTopFront * (1 - wrap) + yTopSide * wrap;

    const y = yBot + (yTop - yBot) * s;
    // At inner edge (t=0), tuck 4mm behind painted divider (x=0.350); on side, hug exact body X
    const xCorner = evalBodyXAtYZ(zBase, y);
    const xInner = 0.352 + 0.010 * (1 - s);
    const xFront = xInner + uFront * (xCorner - xInner);
    const x = (xFront * (1 - wrap) + xCorner * wrap) * sideSign;

    const archCurve = 0.011 * Math.sin(s * Math.PI) * Math.pow(Math.sin(Math.min(1, t) * Math.PI), 0.35);
    const nx = sideSign * (0.04 + 0.94 * smoothStep(0.38, 0.72, t));
    const nz = 0.98 * (1 - 0.88 * smoothStep(0.45, 0.82, t));
    const len = Math.hypot(nx, nz) || 1;
    return [
      x + (nx / len) * (depthOffset + archCurve),
      y,
      zBase + (nz / len) * (depthOffset + archCurve)
    ];
  }

  function buildHeadlightLoft(sideSign, t0, t1, s0, s1, depthOffset, mat, nt = 28, ns = 12) {
    const pos = [], uvs = [], idx = [];
    for (let it = 0; it <= nt; it++) {
      const ut = it / nt;
      const t = t0 + ut * (t1 - t0);
      for (let is = 0; is <= ns; is++) {
        const vs = is / ns;
        const s = s0 + vs * (s1 - s0);
        const p = evalHeadlightPt(sideSign, t, s, depthOffset);
        pos.push(p[0], p[1], p[2]);
        uvs.push(sideSign > 0 ? ut : (1 - ut), vs);
      }
    }
    const stride = ns + 1;
    for (let it = 0; it < nt; it++) {
      for (let is = 0; is < ns; is++) {
        const a = it * stride + is, b = a + 1, c = a + stride, d = c + 1;
        if (sideSign > 0) idx.push(a, d, b, a, c, d);
        else idx.push(a, b, d, a, d, c);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx); g.computeVertexNormals();
    return new THREE.Mesh(g, mat);
  }

  [-1, 1].forEach(sideSign => {
    // 1. Unified Dark OEM Housing Bucket + Thin Perimeter Gasket (t = 0..1)
    targetGroup.add(buildHeadlightLoft(sideSign, 0.0, 1.0, -0.03, 1.03, -0.010, darkMat, 28, 10));
    // Subtle inner divider rib BEHIND the unified outer lens cover
    targetGroup.add(buildHeadlightLoft(sideSign, 0.56, 0.58, 0.04, 0.96, -0.001, darkMat, 4, 6));

    // 2. Unified Subtle Chrome Inner Liner across both Front & Corner INSIDE the single clear cover
    targetGroup.add(buildHeadlightLoft(sideSign, 0.04, 0.96, 0.16, 0.84, -0.006, r33CornerChromeMat, 24, 8));
    const pAmb = evalHeadlightPt(sideSign, 0.72, 0.50, 0.002);
    const ambBulb = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 10), r33MutedAmberMat);
    ambBulb.position.set(pAmb[0], pAmb[1], pAmb[2]);
    targetGroup.add(ambBulb);

    // 3. Inner High-Beam Chrome Reflector Dish + Bulb Cap (t = 0.16)
    const pHi = evalHeadlightPt(sideSign, 0.16, 0.50, -0.002);
    const hiDish = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.022, 0.022, 18), r33ReflectorMat);
    hiDish.rotation.x = Math.PI / 2; hiDish.rotation.z = -sideSign * 0.18;
    hiDish.position.set(pHi[0], pHi[1], pHi[2]);
    const hiCap = new THREE.Mesh(new THREE.SphereGeometry(0.013, 12, 12), chromeMat);
    hiCap.position.set(pHi[0], pHi[1], pHi[2] + 0.007);
    targetGroup.add(hiDish, hiCap);

    // 4. Outer Xenon Projector Shroud + Smoked-Blue Glass HID Dome (t = 0.42)
    const pLo = evalHeadlightPt(sideSign, 0.42, 0.50, 0.000);
    const loShroud = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.036, 0.020, 20), r33ReflectorMat);
    loShroud.rotation.x = Math.PI / 2; loShroud.rotation.z = -sideSign * 0.26;
    loShroud.position.set(pLo[0], pLo[1], pLo[2]);
    const loMask = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.024, 16), darkMat);
    loMask.rotation.x = Math.PI / 2; loMask.rotation.z = -sideSign * 0.26;
    loMask.position.set(pLo[0], pLo[1], pLo[2] + 0.002);
    const loDome = new THREE.Mesh(new THREE.SphereGeometry(0.019, 14, 14), r33ProjectorGlassMat);
    loDome.position.set(pLo[0], pLo[1], pLo[2] + 0.008);
    targetGroup.add(loShroud, loMask, loDome);

    // 5. ONE Single Unified Glossy Clear Polycarbonate Cover flush with Hood Brow & Fender (t = 0.0..1.0)!
    targetGroup.add(buildHeadlightLoft(sideSign, 0.0, 1.0, 0.0, 1.0, 0.014, r33LensMat, 32, 12));
  });

  // [4] Deep-Recessed Grille, Intercooler, N1 Ducts, Brake Ducts + Signals & Enclosed Wheelhouse Tubs!
  const A = bp.aero;
  const hwLip = (A.splitterWidthMm * 0.5) * MM;
  const lipShape = new THREE.Shape();
  lipShape.moveTo(-hwLip, A.splitterRearZMm * MM);
  lipShape.quadraticCurveTo(-hwLip * 0.92, (A.splitterFrontZMm - 35) * MM, 0.0, A.splitterFrontZMm * MM);
  lipShape.quadraticCurveTo(hwLip * 0.92, (A.splitterFrontZMm - 35) * MM, hwLip, A.splitterRearZMm * MM);
  lipShape.lineTo(hwLip * 0.89, (A.splitterRearZMm - 35) * MM);
  lipShape.quadraticCurveTo(0.0, (A.splitterFrontZMm - 110) * MM, -hwLip * 0.89, (A.splitterRearZMm - 35) * MM);
  lipShape.closePath();
  const fLip = new THREE.Mesh(new THREE.ExtrudeGeometry(lipShape, { depth: A.splitterThickMm * MM, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 }), darkMat);
  fLip.rotation.x = Math.PI / 2;
  fLip.position.y = A.splitterHeightMm * MM;
  targetGroup.add(fLip);

  function createR33IcTex() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#94a3b8'; ctx.fillRect(0, 0, 256, 64);
    for (let y = 0; y < 64; y += 4) {
      ctx.fillStyle = (y % 8 === 0) ? '#e2e8f0' : '#334155';
      ctx.fillRect(0, y, 256, 2);
    }
    return new THREE.CanvasTexture(c);
  }
  const r33IcMat = new THREE.MeshStandardMaterial({ map: createR33IcTex(), metalness: 0.85, roughness: 0.25 });
  // Deep-set Intercooler, Front Plate, Upper Grille, N1 Ducts & Signals aligned to C1 Front Bumper Cap
  const icBack = new THREE.Mesh(new THREE.BoxGeometry((L.intercoolerWMm + 20) * MM, (L.intercoolerHMm + 20) * MM, 0.040), darkMat);
  icBack.position.set(0, 0.320, zMax - 0.010);
  const r33Ic = new THREE.Mesh(new THREE.BoxGeometry(L.intercoolerWMm * MM, L.intercoolerHMm * MM, 0.030), r33IcMat);
  r33Ic.position.set(0, 0.320, zMax + 0.020);
  const fPlate = new THREE.Mesh(new THREE.BoxGeometry(0.312, 0.136, 0.014), skylinePlateMat);
  fPlate.position.set(0, 0.422, zMax + 0.128);
  // Deep-set GT-R Upper Grille Mesh + Silver Trim + Emblem (aligned between headlights!)
  const uGrille = new THREE.Mesh(new THREE.BoxGeometry(L.grilleWMm * MM, L.grilleHMm * MM, 0.040), darkMat);
  uGrille.position.set(0, 0.630, zMax + 0.038);
  const grilleChrome = new THREE.Mesh(new THREE.BoxGeometry(L.grilleWMm * MM, 0.010, 0.030), chromeMat);
  grilleChrome.position.set(0, 0.592, zMax + 0.056);
  const gtrBadge = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.030, 0.015), gtrBadgeMat);
  gtrBadge.position.set(0, 0.630, zMax + 0.062);
  targetGroup.add(icBack, r33Ic, fPlate, uGrille, grilleChrome, gtrBadge);

  [-0.255, 0.255].forEach(nx => {
    const n1 = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.036, 0.035), darkMat);
    n1.position.set(nx, 0.515, zMax + 0.110);
    targetGroup.add(n1);
  });
  [-0.505, 0.505].forEach(dx => {
    const duct = new THREE.Mesh(new THREE.BoxGeometry(0.170, 0.105, 0.045), darkMat);
    duct.position.set(dx, 0.345, zMax + 0.022);
    const sig = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.024, 0.024), amberSignalMat);
    sig.position.set(dx + Math.sign(dx) * 0.032, 0.426, zMax + 0.088);
    targetGroup.add(duct, sig);
  });

  [-0.845, 0.845].forEach(sx => {
    const sideDiff = new THREE.Mesh(new THREE.BoxGeometry(A.sideSkirtWidthMm * MM, 0.056, A.sideSkirtLengthMm * MM), paintMat);
    sideDiff.position.set(sx, A.sideSkirtHeightMm * MM, -0.080);
    targetGroup.add(sideDiff);
  });

  // Full Matte-Black Underbody Floor Pan + Properly Oriented Upward Wheelhouse Arch Liners!
  const underbody = new THREE.Mesh(new THREE.BoxGeometry(1.180, 0.040, 4.400), darkMat);
  underbody.position.set(0, 0.215, -0.080);
  targetGroup.add(underbody);
  [
    [0.680, fAxZ, rf], [-0.680, fAxZ, rf],
    [0.695, rAxZ, rr], [-0.695, rAxZ, rr]
  ].forEach(([lx, lz, rArch]) => {
    // Upward-arching wheelhouse liner (thetaStart = 0, length = PI + rotZ = PI/2 -> strictly top half y >= archCY!)
    const tub = new THREE.Mesh(new THREE.CylinderGeometry(rArch - 0.008, rArch - 0.008, 0.360, 20, 1, true, 0, Math.PI), darkMat);
    tub.rotation.z = Math.PI / 2;
    tub.position.set(lx, archCY, lz);
    const innerWall = new THREE.Mesh(new THREE.CircleGeometry(rArch - 0.008, 18, 0, Math.PI), darkMat);
    innerWall.rotation.y = lx > 0 ? Math.PI / 2 : -Math.PI / 2;
    innerWall.position.set(lx > 0 ? lx - 0.180 : lx + 0.180, archCY, lz);
    targetGroup.add(tub, innerWall);
  });

  // [5] Detailed BCNR33 Rear: Sculpted 4-Round Afterburner Taillights, Combination Bars, Side Wrap, Plate Pocket, Double-Wall Muffler & Wing
  const r33TailRingMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const r33TailLensMat = new THREE.MeshPhysicalMaterial({ color: 0x7f1d1d, roughness: 0.06, metalness: 0.2, clearcoat: 1.0, envMapIntensity: 1.6 });

  // Clean Flush BCNR33 4-Round Ruby-Red Tail Lamps & Subtle Corner Combination Wrap (aligned to C1 rear cap)
  const zRearFace = zMin - 0.055;
  [-1, 1].forEach(sideSign => {
    const sideWrap = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.028, 0.085), tailStripMat);
    sideWrap.position.set(sideSign * 0.752, 0.674, zMin + 0.022);
    targetGroup.add(sideWrap);
  });
  [
    [-L.tailOuterXMm * MM, (L.tailOuterDiaMm * 0.5) * MM], [-L.tailInnerXMm * MM, (L.tailInnerDiaMm * 0.5) * MM],
    [ L.tailInnerXMm * MM, (L.tailInnerDiaMm * 0.5) * MM], [ L.tailOuterXMm * MM, (L.tailOuterDiaMm * 0.5) * MM]
  ].forEach(([tx, r]) => {
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.009, r + 0.009, 0.014, 24), darkMat);
    bezel.rotation.x = Math.PI / 2; bezel.position.set(tx, L.tailYMm * MM, zRearFace - 0.008);
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.016, 24), r33BrakeMat);
    lamp.rotation.x = Math.PI / 2; lamp.position.set(tx, L.tailYMm * MM, zRearFace - 0.013);
    targetGroup.add(bezel, lamp);
  });
  // Lower Combination Light Bars (Amber Outer Turn + Clear Reverse / Red Rear Fog) + Center SKYLINE Garnish
  [-0.518, 0.518].forEach(sx => {
    const stripAmber = new THREE.Mesh(new THREE.BoxGeometry(0.168, 0.030, 0.024), tailStripMat);
    stripAmber.position.set(sx + Math.sign(sx) * 0.088, 0.674, zRearFace - 0.012);
    const isLeft = sx > 0;
    const stripInner = new THREE.Mesh(new THREE.BoxGeometry(0.168, 0.030, 0.024), isLeft ? revMat : r33BrakeMat);
    stripInner.position.set(sx - Math.sign(sx) * 0.084, 0.674, zRearFace - 0.012);
    targetGroup.add(stripAmber, stripInner);
  });
  // Center Nissan Keyhole Emblem + GT-R Badge + License Plate Lamp Hood + SKYLINE Plate inside Recessed Pocket
  const nissanEmblem = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.014, 18), darkMat);
  nissanEmblem.rotation.x = Math.PI / 2; nissanEmblem.position.set(0, 0.775, zRearFace - 0.018);
  const r33RearBadge = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.034, 0.014), gtrBadgeMat);
  r33RearBadge.position.set(-0.245, 0.758, zRearFace - 0.018);
  const plateHood = new THREE.Mesh(new THREE.BoxGeometry(0.340, 0.020, 0.032), paintMat);
  plateHood.position.set(0, 0.595, zRearFace - 0.008);
  const r33Plate = new THREE.Mesh(new THREE.BoxGeometry(0.315, 0.150, 0.014), skylinePlateMat);
  r33Plate.position.set(0, 0.505, zRearFace + 0.004);
  targetGroup.add(nissanEmblem, r33RearBadge, plateHood, r33Plate);

  // Authentic BCNR33 Swept-Back Trunk-Integrated Rear Wing
  const wingY = A.wingHeightMm * MM;
  [-A.wingPedestalXMm * MM, A.wingPedestalXMm * MM].forEach(wx => {
    const pedShape = new THREE.Shape();
    pedShape.moveTo(-0.34, -0.13);
    pedShape.lineTo( 0.12, -0.13);
    pedShape.lineTo( 0.15,  0.03);
    pedShape.lineTo(-0.08,  0.03);
    pedShape.closePath();
    const pedGeo = new THREE.ExtrudeGeometry(pedShape, { depth: 0.044, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 });
    const ped = new THREE.Mesh(pedGeo, paintMat);
    ped.rotation.y = Math.PI / 2;
    ped.position.set(wx - 0.022, wingY - 0.01, A.wingZMm * MM);
    ped.castShadow = true;
    ped.name="factory-wing";
    targetGroup.add(ped);
  });
  const r33Wing = new THREE.Mesh(new THREE.BoxGeometry(A.wingSpanMm * MM, 0.032, A.wingChordMm * MM), paintMat);
  r33Wing.position.set(0, wingY, A.wingZMm * MM);
  r33Wing.rotation.x = THREE.MathUtils.degToRad(A.wingAoADeg);
  r33Wing.castShadow = true;
  r33Wing.name="factory-wing";

  // Exhaust Bumper Cutout Arch + Double-Walled Polished Cannon Muffler + Rear Tow Hook
  const E = bp.exhaust;
  const exCutout = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.060, 14, 1, false, 0, Math.PI), darkMat);
  exCutout.rotation.z = Math.PI / 2; exCutout.rotation.y = Math.PI / 2;
  exCutout.position.set(E.xMm * MM, (E.yMm + 15) * MM, zMin - 0.005);
  const r33Pipe = new THREE.Mesh(new THREE.CylinderGeometry((E.boreDiaMm * 0.5) * MM, (E.boreDiaMm * 0.5) * MM, E.tipLengthMm * MM, 18, 1, true), chromeMat);
  r33Pipe.rotation.x = Math.PI / 2 - THREE.MathUtils.degToRad(E.upsweepDeg);
  r33Pipe.position.set(E.xMm * MM, E.yMm * MM, E.zMm * MM);
  const r33PipeCore = new THREE.Mesh(new THREE.CylinderGeometry((E.boreDiaMm * 0.42) * MM, (E.boreDiaMm * 0.42) * MM, E.tipLengthMm * MM * 0.95, 16), darkMat);
  r33PipeCore.rotation.x = Math.PI / 2 - THREE.MathUtils.degToRad(E.upsweepDeg);
  r33PipeCore.position.set(E.xMm * MM, E.yMm * MM, E.zMm * MM + 0.004);
  targetGroup.add(r33Wing, exCutout, r33Pipe, r33PipeCore);

  // [6] Blueprint Wheels & Tires (Cambered Deep-Dish 5-Spoke + Gold Brembo)
  const AL = bp.alignment;
  const tireR = (AL.tireDiameterMm * 0.5) * MM;
  const tireHW = (AL.tireWidthMm * 0.5) * MM;
  const rimR = (AL.rimDiameterMm * 0.5) * MM;
  const r33TireMat = new THREE.MeshStandardMaterial({ map: AUTO_PART_TEX.tireTex, bumpMap: AUTO_PART_TEX.tireTex, bumpScale: 0.005, color: 0x16181d, roughness: 0.86, metalness: 0.03, envMapIntensity: 0.34 });
  const r33RimMat = new THREE.MeshStandardMaterial({ color: 0xe8edf2, metalness: 0.95, roughness: 0.10, envMapIntensity: 1.55, side: THREE.DoubleSide });
  const r33SpokeMat = new THREE.MeshStandardMaterial({ color: AL.spokeColorHex, metalness: 0.86, roughness: 0.22, envMapIntensity: 1.35 });
  const r33CalMat = (typeof THREE.MeshPhysicalMaterial === 'function')
    ? new THREE.MeshPhysicalMaterial({ color: AL.caliperColorHex, roughness: 0.20, metalness: 0.72, clearcoat: 0.75, clearcoatRoughness: 0.10, envMapIntensity: 1.35 })
    : new THREE.MeshStandardMaterial({ color: AL.caliperColorHex, roughness: 0.25, metalness: 0.65 });
  const r33RotorMat = new THREE.MeshStandardMaterial({ map: AUTO_PART_TEX.rotorTex, bumpMap: AUTO_PART_TEX.rotorTex, bumpScale: 0.003, color: 0x9aa3af, metalness: 0.88, roughness: 0.32, envMapIntensity: 1.20 });

  const r33TireProf = [
    new THREE.Vector2(rimR - 0.004, -tireHW * 0.94),
    new THREE.Vector2(rimR + 0.012, -tireHW),
    new THREE.Vector2(tireR - 0.018, -tireHW),
    new THREE.Vector2(tireR, -tireHW * 0.82),
    new THREE.Vector2(tireR,  tireHW * 0.82),
    new THREE.Vector2(tireR - 0.018,  tireHW),
    new THREE.Vector2(rimR + 0.012,  tireHW),
    new THREE.Vector2(rimR - 0.004,  tireHW * 0.94),
    new THREE.Vector2(rimR - 0.004, -tireHW * 0.94)
  ];
  const r33TireGeo = new THREE.LatheGeometry(r33TireProf, 28);

  function makeCadWheel(x, z, isLeft, camberDeg) {
    const pivot = new THREE.Group();
    pivot.name = 'aiWheel_' + (z >= 0 ? 'F' : 'R') + (isLeft ? 'L' : 'R');
    pivot.position.set(x, tireR, z);
    const camberGroup = new THREE.Group();
    camberGroup.rotation.z = THREE.MathUtils.degToRad(isLeft ? -camberDeg : camberDeg);
    pivot.add(camberGroup);

    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.132, 0.086), r33CalMat);
    caliper.position.set(isLeft ? 0.020 : -0.020, 0.065, -0.112);
    camberGroup.add(caliper);

    const spin = new THREE.Group();
    spin.name = 'aiWheelSpin';
    const tire = new THREE.Mesh(r33TireGeo, r33TireMat);
    tire.rotation.z = Math.PI / 2; tire.castShadow = true;
    const innerBarrelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.32, side: THREE.DoubleSide });
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(rimR, rimR, AL.rimDepthMm * MM, 26, 1, true), innerBarrelMat);
    barrel.rotation.z = Math.PI / 2;
    const back = new THREE.Mesh(new THREE.CylinderGeometry(rimR - 0.008, rimR - 0.008, 0.020, 20), r33TireMat);
    back.rotation.z = Math.PI / 2; back.position.x = isLeft ? -0.065 : 0.065;
    const wR33RotorMat = r33RotorMat.clone();
    pivot.userData.rotorMat = wR33RotorMat;
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry((AL.rotorDiameterMm * 0.5) * MM, (AL.rotorDiameterMm * 0.5) * MM, 0.026, 20), wR33RotorMat);
    rotor.rotation.z = Math.PI / 2; rotor.position.x = isLeft ? 0.016 : -0.016;
    spin.add(tire, barrel, back, rotor);

    const outerLip = new THREE.Mesh(new THREE.TorusGeometry(rimR - 0.003, 0.012, 10, 28), r33RimMat);
    outerLip.rotation.y = Math.PI / 2;
    outerLip.position.x = isLeft ? 0.118 : -0.118;
    spin.add(outerLip);

    const faceX = isLeft ? 0.072 : -0.072;
    for (let sp = 0; sp < AL.spokeCount; sp++) {
      const ang = (sp * Math.PI * 2) / AL.spokeCount;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.024, rimR * 0.94, 0.046), r33SpokeMat);
      spoke.position.set(faceX, Math.cos(ang) * rimR * 0.46, Math.sin(ang) * rimR * 0.46);
      spoke.rotation.x = ang;
      spin.add(spoke);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.042, 12), r33RimMat);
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
  // Lower body stance by 30mm relative to grounded wheels (leaves clean ~8mm fender gap, zero tub/ground clipping)
  const bodyDropY = -0.030;
  for (let ci = 0; ci < targetGroup.children.length; ci++) {
    targetGroup.children[ci].position.y += bodyDropY;
  }
  const ftX = (AL.frontTrackMm * 0.5) * MM;
  const rtX = (AL.rearTrackMm * 0.5) * MM;
  wheelOut.fl = makeCadWheel( ftX, fAxZ, true,  AL.frontCamberDeg);
  wheelOut.fr = makeCadWheel(-ftX, fAxZ, false, AL.frontCamberDeg);
  wheelOut.rl = makeCadWheel( rtX, rAxZ, true,  AL.rearCamberDeg);
  wheelOut.rr = makeCadWheel(-rtX, rAxZ, false, AL.rearCamberDeg);
}
buildCarFromCadBlueprint(CAR_CAD_BLUEPRINTS.BCNR33_GT7_WIDEBODY, r33Group, r33Wheels);
chassisGroup.add(r33Group);

// CC0 External Model (KenneyNL/Starter-Kit-Racing)
const cc0Group = new THREE.Group();
cc0Group.visible = false;
chassisGroup.add(cc0Group);
const cc0Wheels = { fl: null, fr: null, rl: null, rr: null };
let cc0Loaded = false;

const modelStatusEl = document.getElementById('model-status');
const selectCarEl = document.getElementById('select-car');

// Add front intercooler & twin exhausts to JDM Drift Coupe
(function enhanceJdmCoupe() {
  const icMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.25 });
  const ic = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.24, 0.12), icMat);
  ic.position.set(0, 0.34, 2.15);
  jdmGroup.add(ic);
  const exMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.2 });
  [-0.45, -0.58].forEach(ex => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.28, 12), exMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(ex, 0.25, -2.22);
    jdmGroup.add(pipe);
  });
})();

function buildInternalSportsModel() {
  const spPaint = cc0Group.userData.paintMat = new THREE.MeshPhysicalMaterial({ color: 0xe11d48, roughness: 0.14, metalness: 0.72, clearcoat: 1.0, clearcoatRoughness: 0.04 });
  const spDark = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.75, metalness: 0.15 });
  const spGlass = new THREE.MeshPhysicalMaterial({ color: 0x05080f, roughness: 0.04, metalness: 0.2, clearcoat: 1.0 });
  const spRim = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.88 });
  const spTire = new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.88 });
  const spHead = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const spTail = new THREE.MeshBasicMaterial({ color: 0xff1e38 });

  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.44, 4.32), spPaint);
  lower.position.set(0, 0.44, 0); lower.castShadow = true;
  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.70, 0.24, 1.35), spPaint);
  nose.position.set(0, 0.49, 1.42); nose.rotation.x = 0.08;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.42, 1.85), spGlass);
  cabin.position.set(0, 0.84, -0.15);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.06, 1.25), spPaint);
  roof.position.set(0, 1.06, -0.22);
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.80, 0.05, 0.45), spDark);
  splitter.position.set(0, 0.19, 2.04);
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.12, 0.35), spDark);
  diffuser.position.set(0, 0.22, -2.06);
  const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.05, 0.26), spDark);
  wingBlade.position.set(0, 0.94, -2.02);
  const wingPostL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.26, 0.14), spDark);
  wingPostL.position.set(0.46, 0.78, -2.00);
  const wingPostR = wingPostL.clone(); wingPostR.position.x = -0.46;
  const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, 0.08), spHead);
  hlL.position.set(0.58, 0.48, 2.15);
  const hlR = hlL.clone(); hlR.position.x = -0.58;
  const tlBar = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.07, 0.06), spTail);
  tlBar.position.set(0, 0.58, -2.16);
  cc0Group.add(lower, nose, cabin, roof, splitter, diffuser, wingBlade, wingPostL, wingPostR, hlL, hlR, tlBar);

  const mkSpWheel = (x, z, isLeft) => {
    const piv = new THREE.Group();
    piv.name = 'aiWheel_' + (z >= 0 ? 'F' : 'R') + (isLeft ? 'L' : 'R');
    piv.position.set(x, 0.33, z);
    piv.userData.isLeft = isLeft;
    const spin = new THREE.Group();
    spin.name = 'aiWheelSpin';
    const tMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.25, 22), spTire);
    tMesh.rotation.z = Math.PI / 2;
    const rMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.26, 14), spRim);
    rMesh.rotation.z = Math.PI / 2;
    spin.add(tMesh, rMesh);
    piv.add(spin);
    piv.userData.spin = spin;
    cc0Group.add(piv);
    return piv;
  };
  cc0Wheels.fl = mkSpWheel(0.84, 1.24, true);
  cc0Wheels.fr = mkSpWheel(-0.84, 1.24, false);
  cc0Wheels.rl = mkSpWheel(0.85, -1.34, true);
  cc0Wheels.rr = mkSpWheel(-0.85, -1.34, false);
  cc0Loaded = true;
  if (modelStatusEl) {
    modelStatusEl.textContent = '100% 内蔵プロシージャル3Dモデル稼働中';
    modelStatusEl.className = 'text-[10px] text-emerald-400 mono truncate';
  }
}
buildInternalSportsModel();

