'use strict';
function buildStreetCadVehicle(bp, targetGroup, wheelOut, cupAeroGroupOpt) {
  const MM = 0.001;
  const paintMat = (typeof THREE.MeshPhysicalMaterial === 'function')
    ? new THREE.MeshPhysicalMaterial({ color: bp.paintHex, roughness: bp.paintRoughness, metalness: Math.max(0.45, bp.paintMetalness), clearcoat: 1.0, clearcoatRoughness: 0.035, normalMap: AUTO_PART_TEX.flakeNormalTex, normalScale: new THREE.Vector2(0.12, 0.12), clearcoatNormalMap: AUTO_PART_TEX.orangePeelNormalTex, clearcoatNormalScale: new THREE.Vector2(0.07, 0.07), envMapIntensity: 1.90, side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({ color: bp.paintHex, roughness: bp.paintRoughness + 0.06, metalness: bp.paintMetalness, side: THREE.DoubleSide });
  streetPaintMats.push(paintMat);
  targetGroup.userData.paintMat = paintMat;
  const carbonMat = new THREE.MeshStandardMaterial({ map: AUTO_PART_TEX.carbonTex, bumpMap: AUTO_PART_TEX.carbonTex, bumpScale: 0.004, roughness: 0.26, metalness: 0.38, envMapIntensity: 1.15, side: THREE.DoubleSide });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x11141a, roughness: 0.78, metalness: 0.08, envMapIntensity: 0.42, side: THREE.DoubleSide });
  const chromeMat = new THREE.MeshStandardMaterial({ map: AUTO_PART_TEX.tiTex, color: 0xf1f5f9, roughness: 0.10, metalness: 0.95, envMapIntensity: 1.65 });
  const fullSmokeGlassMat = (typeof THREE.MeshPhysicalMaterial === 'function')
    ? new THREE.MeshPhysicalMaterial({ color: 0x090d16, roughness: 0.05, metalness: 0.16, clearcoat: 1.0, clearcoatRoughness: 0.02, reflectivity: 0.96, envMapIntensity: 2.0, side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({ color: 0x0b101b, roughness: 0.08, metalness: 0.84, envMapIntensity: 1.6, side: THREE.DoubleSide });
  const amberSignalMat = new THREE.MeshStandardMaterial({ map: AUTO_PART_TEX.flutedLensTex, color: 0xb86208, emissive: 0xd97706, emissiveIntensity: 0.14, roughness: 0.08, metalness: 0.15 });
  const headLensMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const revMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, emissive: 0xffffff, emissiveIntensity: 0.16, roughness: 0.1 });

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
    while (idx < keys.length - 2 && z > keys[idx + 1].z) idx++;
    const k0 = keys[Math.max(0, idx - 1)], k1 = keys[idx], k2 = keys[idx + 1], k3 = keys[Math.min(keys.length - 1, idx + 2)];
    const t = (z - k1.z) / (k2.z - k1.z || 1);
    const out = { z };
    for (const prop of Object.keys(k1)) {
      if (prop !== 'z') out[prop] = catmull1D(k0[prop], k1[prop], k2[prop], k3[prop], t);
    }
    return out;
  }
  function buildSymmetricLoft(nu, nv, evalHalfPt, mat, castShadow = true) {
    for (const side of [1, -1]) {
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
  function buildStripAlongCurve(ptsA, ptsB, mat) {
    for (const side of [1, -1]) {
      const pos = [], idx = [];
      for (let i = 0; i < ptsA.length; i++) {
        pos.push(ptsA[i][0] * side, ptsA[i][1], ptsA[i][2]);
        pos.push(ptsB[i][0] * side, ptsB[i][1], ptsB[i][2]);
      }
      for (let i = 0; i < ptsA.length - 1; i++) {
        const b = i * 2;
        if (side === 1) idx.push(b, b + 1, b + 3, b, b + 3, b + 2);
        else idx.push(b, b + 3, b + 1, b, b + 2, b + 3);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat);
      targetGroup.add(m);
    }
  }

  const zMin = bodyStations[0].z, zMax = bodyStations[bodyStations.length - 1].z;
  const rf = bp.chassis.frontArchRadiusMm * MM, rr = bp.chassis.rearArchRadiusMm * MM;
  const fAxZ = bp.chassis.frontAxleZMm * MM, rAxZ = bp.chassis.rearAxleZMm * MM;
  const archCY = bp.chassis.archCenterYMm * MM;

  function evalBodySide(z, v) {
    const s = sampleProfile(bodyStations, z);
    let yArch = s.yBot;
    const df = Math.abs(z - fAxZ), dr = Math.abs(z - rAxZ);
    if (df < rf) yArch = Math.max(yArch, archCY + Math.sqrt(Math.max(0, rf * rf - df * df)));
    if (dr < rr) yArch = Math.max(yArch, archCY + Math.sqrt(Math.max(0, rr * rr - dr * dr)));
    if (v <= 0.36) {
      const t = v / 0.36;
      const x = s.wSh * Math.sin(t * Math.PI * 0.5);
      const y = s.yTop + s.crown * Math.cos(t * Math.PI * 0.5) - (s.yTop - s.ySh) * (1 - Math.cos(t * Math.PI * 0.5));
      return [x, y, z];
    } else if (v <= 0.70) {
      const t = (v - 0.36) / 0.34;
      const yMid = Math.max(yArch + 0.045, s.yMid);
      const y = s.ySh + (yMid - s.ySh) * t;
      let x = s.wSh + (s.wMax - s.wSh) * Math.sin(t * Math.PI * 0.5);
      if (bp.style === 'mitsu_i' && z > -1.02 && z < 1.08) {
        const doorFade = Math.sin(((z + 1.02) / 2.10) * Math.PI);
        x -= 0.010 * doorFade * Math.sin(t * Math.PI);
      }
      return [x, y, z];
    } else {
      const t = (v - 0.70) / 0.30;
      const yMid = Math.max(yArch + 0.045, s.yMid);
      const y = yMid + (yArch - yMid) * t;
      const x = s.wMax + (s.wBot - s.wMax) * (t * t);
      return [x, y, z];
    }
  }
  function evalBodyXAtYZ(z, yTarget) {
    let lo = 0.36, hi = 1.0;
    for (let it = 0; it < 10; it++) {
      const mid = 0.5 * (lo + hi);
      const pt = evalBodySide(z, mid);
      if (pt[1] > yTarget) lo = mid; else hi = mid;
    }
    return evalBodySide(z, 0.5 * (lo + hi))[0];
  }

  // [1] Sculpted Body Loft + Front/Rear Caps
  buildSymmetricLoft(52, 22, (u, v) => evalBodySide(zMin + u * (zMax - zMin), v), paintMat, true);
  const isMitsuI = bp.style === 'mitsu_i';
  buildSymmetricLoft(14, 22, (u, v) => {
    const edge = evalBodySide(zMax, v);
    const x = edge[0] * u;
    const bulge = (isMitsuI ? 0.082 : 0.048) * (1 - u * u) * Math.sin(v * Math.PI);
    let recess = 0;
    if (!isMitsuI && v > 0.60 && v < 0.92 && u < 0.52) {
      const st = v < 0.64 ? (v - 0.60) / 0.04 : 1.0;
      const su = u < 0.44 ? 1.0 : (0.52 - u) / 0.08;
      recess = 0.070 * st * su;
    }
    return [x, edge[1], zMax + bulge - recess];
  }, paintMat, true);
  buildSymmetricLoft(14, 22, (u, v) => {
    const edge = evalBodySide(zMin, v);
    const x = edge[0] * u;
    const bulge = (isMitsuI ? 0.052 : 0.032) * (1 - u * u) * Math.sin(v * Math.PI);
    return [x, edge[1], zMin - bulge];
  }, paintMat, true);

  // Wagon R Carbon Hood overlay
  if (bp.style === 'wagonr') {
    buildSymmetricLoft(10, 10, (u, v) => {
      const z = 0.86 + u * 0.78;
      const p = evalBodySide(z, v * 0.30);
      return [p[0], p[1] + 0.005, p[2]];
    }, carbonMat, false);
  }

  // [2] Full-Smoke Greenhouse (Watertight Windshield + Side Glass + Rear Glass) + Pillars + Beltline
  const czMin = cabStations[0].z, czMax = cabStations[cabStations.length - 1].z;
  function evalCabin(u, v) {
    const z = czMin + u * (czMax - czMin);
    const c = sampleProfile(cabStations, z);
    const x = c.w * v;
    const arch = (bp.style === 'mitsu_i' ? 0.048 : 0.022) * Math.cos(v * Math.PI * 0.5);
    const zArc = c.bow * (1 - v * v);
    return [x, c.y + arch, z + zArc];
  }
  // Full center glass / roof dome (u=0..1, v=0..1, inset 4mm so pillars/roof never clip)
  buildSymmetricLoft(28, 12, (u, v) => {
    const p = evalCabin(u, v * 0.985);
    return [p[0], p[1] - 0.004, p[2]];
  }, fullSmokeGlassMat, false);
  // Side windows loft (cleanly tapered tumblehome, inset 4mm)
  buildSymmetricLoft(24, 14, (u, v) => {
    const z = czMin + u * (czMax - czMin);
    const pTop = evalCabin(u, 0.982);
    const pBot = evalBodySide(z, bp.style === 'mitsu_i' ? 0.22 : 0.24);
    const midBow = (bp.style === 'mitsu_i' ? 0.022 : 0.032) * Math.sin(v * Math.PI);
    const x = pTop[0] + (pBot[0] - pTop[0]) * v + midBow - 0.004;
    const y = pTop[1] + (pBot[1] - pTop[1]) * v - 0.003;
    const zCurve = pTop[2] + (pBot[2] - pTop[2]) * v;
    return [x, y, zCurve];
  }, fullSmokeGlassMat, false);
  // Painted roof panel
  const roofU0 = bp.style === 'mitsu_i' ? 0.20 : (bp.style === 'wagonr' || bp.style === 'hatch') ? 0.14 : 0.28;
  const roofUSpan = bp.style === 'mitsu_i' ? 0.48 : (bp.style === 'wagonr' || bp.style === 'hatch') ? 0.62 : 0.44;
  buildSymmetricLoft(22, 8, (u, v) => {
    const p = evalCabin(roofU0 + u * roofUSpan, v);
    return [p[0], p[1] + 0.007, p[2]];
  }, paintMat, true);
  // Windshield upper black ceramic header band for Mitsubishi i
  if (bp.style === 'mitsu_i') {
    buildSymmetricLoft(6, 8, (u, v) => {
      const p = evalCabin(0.66 + u * 0.055, v * 0.95);
      return [p[0], p[1] + 0.006, p[2] + 0.002];
    }, darkMat, false);
  }
  // Continuous outer body-colored arch frame (A-pillar -> roof rail -> C-pillar)
  if (bp.style === 'mitsu_i' || bp.style === 'hatch') {
    const archOut = [], archIn = [];
    for (let i = 0; i <= 24; i++) {
      const u = i / 24;
      const pO = evalCabin(u, 1.026);
      const pI = evalCabin(u, bp.style === 'mitsu_i' ? 0.865 : 0.905);
      archOut.push([pO[0] + 0.006, pO[1] + 0.005, pO[2]]);
      archIn.push([pI[0] + 0.004, pI[1] + 0.005, pI[2]]);
    }
    buildStripAlongCurve(archOut, archIn, paintMat);
  }

  // A & C Pillars + B-Pillar + Window Visor/Sash + Beltline Trim (proud of glass)
  const aOut = [], aIn = [], cOut = [], cIn = [];
  for (let i = 0; i <= 10; i++) {
    const uA = 0.70 + 0.30 * (i / 10);
    const pAo = evalCabin(uA, 1.025), pAi = evalCabin(uA, 0.89);
    aOut.push([pAo[0] + 0.005, pAo[1] + 0.007, pAo[2] + 0.004]);
    aIn.push([pAi[0] + 0.004, pAi[1] + 0.007, pAi[2] + 0.004]);
    const uC = 0.32 * (i / 10);
    const pCo = evalCabin(uC, 1.025), pCi = evalCabin(uC, bp.style === 'mitsu_i' ? 0.78 : 0.85);
    cOut.push([pCo[0] + 0.005, pCo[1] + 0.007, pCo[2] - 0.004]);
    cIn.push([pCi[0] + 0.004, pCi[1] + 0.007, pCi[2] - 0.004]);
  }
  buildStripAlongCurve(aOut, aIn, paintMat);
  buildStripAlongCurve(cOut, cIn, paintMat);

  const uB = ((bp.bPillarZMm * MM) - czMin) / (czMax - czMin);
  const pBTop = evalCabin(uB, 1.00), pBBot = evalBodySide(bp.bPillarZMm * MM, bp.style === 'mitsu_i' ? 0.22 : 0.24);
  const bHalfW = bp.style === 'mitsu_i' ? 0.054 : 0.034;
  const bBow = bp.style === 'mitsu_i' ? 0.022 : 0.032;
  const bA = [], bB = [];
  for (let k = 0; k <= 8; k++) {
    const vk = k / 8;
    const xk = pBTop[0] + (pBBot[0] - pBTop[0]) * vk + bBow * Math.sin(vk * Math.PI) + 0.008;
    const yk = pBTop[1] + (pBBot[1] - pBTop[1]) * vk;
    const zk = pBTop[2] + (pBBot[2] - pBTop[2]) * vk;
    const hw = bHalfW + 0.010 * vk;
    bA.push([xk, yk, zk - hw]);
    bB.push([xk, yk, zk + hw]);
  }
  buildStripAlongCurve(bA, bB, bp.style === 'mitsu_i' ? paintMat : darkMat);
  if (bp.style === 'mitsu_i') {
    // Dark window visor & upper sash trim along side windows (u = 0.14 .. 0.74)
    const visT = [], visB = [];
    for (let i = 0; i <= 14; i++) {
      const u = 0.14 + 0.62 * (i / 14);
      const p = evalCabin(u, 0.99);
      visT.push([p[0] + 0.016, p[1] - 0.012, p[2]]);
      visB.push([p[0] + 0.022, p[1] - 0.048, p[2]]);
    }
    buildStripAlongCurve(visT, visB, darkMat);
  }

  const beltT = [], beltB = [];
  for (let i = 0; i <= 16; i++) {
    const u = i / 16;
    const z = czMin + u * (czMax - czMin);
    const pBot = evalBodySide(z, bp.style === 'mitsu_i' ? 0.22 : 0.24);
    beltT.push([pBot[0] + 0.009, pBot[1] + 0.018, pBot[2]]);
    beltB.push([pBot[0] + 0.009, pBot[1] - 0.004, pBot[2]]);
  }
  buildStripAlongCurve(beltT, beltB, bp.style === 'crown' ? chromeMat : darkMat);

  // Mirrors & Door Handles (style-aware)
  if (bp.style === 'mitsu_i') {
    // Angled A-pillar quarter-window vertical divider bar (curved to stay proud of glass)
    const uQTop = (0.52 - czMin) / (czMax - czMin);
    const qT = evalCabin(uQTop, 0.995), qB = evalBodySide(0.60, 0.22);
    const qA = [], qB2 = [];
    for (let k = 0; k <= 6; k++) {
      const vk = k / 6;
      const xk = qT[0] + (qB[0] - qT[0]) * vk + 0.022 * Math.sin(vk * Math.PI) + 0.008;
      const yk = qT[1] + (qB[1] - qT[1]) * vk;
      const zk = qT[2] + (qB[2] - qT[2]) * vk;
      qA.push([xk, yk, zk - 0.015]); qB2.push([xk, yk, zk + 0.015]);
    }
    buildStripAlongCurve(qA, qB2, darkMat);
    // Body-colored rounded wing mirrors on dark mounting stalks at quarter-window base
    const mirBase = evalBodySide(0.56, 0.22);
    for (const sx of [1, -1]) {
      const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.026, 0.044), darkMat);
      stalk.position.set(sx * (mirBase[0] + 0.026), mirBase[1] + 0.030, 0.54);
      const mirCap = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 12), paintMat);
      mirCap.scale.set(1.22, 0.82, 0.96);
      mirCap.position.set(sx * (mirBase[0] + 0.092), mirBase[1] + 0.052, 0.51);
      const mirFace = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.065, 0.014), darkMat);
      mirFace.position.set(sx * (mirBase[0] + 0.092), mirBase[1] + 0.052, 0.465);
      // Front & Rear painted grip door handles right under beltline (updated to match new 960..1035mm beltline)
      [0.02, -0.78].forEach((hz, hi) => {
        const hy = hi === 0 ? 0.875 : 0.915;
        const hx = evalBodyXAtYZ(hz, hy);
        const hPocket = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.044, 0.145), darkMat);
        hPocket.position.set(sx * (hx + 0.002), hy, hz);
        const hGrip = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.032, 0.132), paintMat);
        hGrip.position.set(sx * (hx + 0.014), hy + 0.003, hz);
        targetGroup.add(hPocket, hGrip);
      });
      const keyX = evalBodyXAtYZ(0.02, 0.78) + 0.006;
      const keyCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.010, 10), chromeMat);
      keyCyl.rotation.z = Math.PI / 2;
      keyCyl.position.set(sx * keyX, 0.78, 0.02);
      const smX = evalBodyXAtYZ(0.84, 0.77) + 0.008;
      const sm = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), amberSignalMat);
      sm.scale.set(0.55, 0.70, 1.35);
      sm.position.set(sx * smX, 0.77, 0.84);
      [-0.155, 0.60].forEach((dz) => {
        const dT = [], dB = [];
        for (let k = 0; k <= 8; k++) {
          const yy = 0.25 + 0.64 * (k / 8);
          const xx = evalBodyXAtYZ(dz, yy) + 0.005;
          dT.push([xx, yy, dz - 0.004]); dB.push([xx, yy, dz + 0.004]);
        }
        buildStripAlongCurve(dT, dB, darkMat);
      });
      targetGroup.add(stalk, mirCap, mirFace, keyCyl, sm);
    }
    const fcZ = -1.26, fcY = 0.905;
    const fcX = evalBodyXAtYZ(fcZ, fcY) + 0.008;
    const fuelRing = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.012, 20), darkMat);
    fuelRing.rotation.z = Math.PI / 2; fuelRing.rotation.y = -0.06;
    fuelRing.position.set(-fcX, fcY, fcZ);
    const fuelLid = new THREE.Mesh(new THREE.CylinderGeometry(0.060, 0.060, 0.015, 20), paintMat);
    fuelLid.rotation.z = Math.PI / 2; fuelLid.rotation.y = -0.06;
    fuelLid.position.set(-fcX - 0.002, fcY, fcZ);
    targetGroup.add(fuelRing, fuelLid);
  } else {
    const mirZ = (bp.bodyStationsMm[bp.bodyStationsMm.length - 4].z * MM) * 0.75 + 0.35;
    const mirBase = evalBodySide(mirZ, 0.28);
    for (const sx of [1, -1]) {
      const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.020, 0.034), darkMat);
      stalk.position.set(sx * (mirBase[0] + 0.025), mirBase[1] + 0.018, mirZ);
      const mir = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.068, 0.088), paintMat);
      mir.position.set(sx * (mirBase[0] + 0.095), mirBase[1] + 0.036, mirZ - 0.018);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.022, 0.130), bp.style === 'crown' ? chromeMat : darkMat);
      handle.position.set(sx * (evalBodyXAtYZ(bp.bPillarZMm * MM - 0.15, mirBase[1] - 0.12) + 0.006), mirBase[1] - 0.12, bp.bPillarZMm * MM - 0.15);
      targetGroup.add(stalk, mir, handle);
    }
  }

  // [3] Inner Wheelhouse Tubs + Underbody
  const underL = (zMax - zMin) * 0.92;
  const under = new THREE.Mesh(new THREE.BoxGeometry(bp.alignment.frontTrackMm * MM * 0.72, 0.035, underL), darkMat);
  under.position.set(0, bodyStations[3].yBot + 0.01, (zMax + zMin) * 0.5);
  targetGroup.add(under);
  [
    [fAxZ, rf,  bp.alignment.frontTrackMm * 0.5 * MM],
    [fAxZ, rf, -bp.alignment.frontTrackMm * 0.5 * MM],
    [rAxZ, rr,  bp.alignment.rearTrackMm * 0.5 * MM],
    [rAxZ, rr, -bp.alignment.rearTrackMm * 0.5 * MM]
  ].forEach(([wz, rArch, wx]) => {
    const tubR = rArch - 0.016;
    const tub = new THREE.Mesh(new THREE.CylinderGeometry(tubR, tubR, 0.22, 18, 1, true, 0, Math.PI), darkMat);
    tub.rotation.z = Math.PI / 2;
    tub.position.set(wx * 0.82, archCY, wz);
    const innerWall = new THREE.Mesh(new THREE.CircleGeometry(tubR, 16, 0, Math.PI), darkMat);
    innerWall.rotation.y = wx > 0 ? Math.PI / 2 : -Math.PI / 2;
    innerWall.position.set(wx * 0.68, archCY, wz);
    targetGroup.add(tub, innerWall);
  });

  // [4] Style-Specific Lighting, Grilles, Aero & Exhaust
  const halfW = bp.bodyStationsMm[bp.bodyStationsMm.length - 1].wMax * MM;
  const fYMid = bp.bodyStationsMm[bp.bodyStationsMm.length - 1].yMid * MM;
  const fYTop = bp.bodyStationsMm[bp.bodyStationsMm.length - 1].yTop * MM;
  const rYMid = bp.bodyStationsMm[0].yMid * MM;
  const rYTop = bp.bodyStationsMm[0].yTop * MM;
  const rW = bp.bodyStationsMm[0].wSh * MM;

  if (bp.style === 'crown') {
    // Signature Chrome-Framed Vertical-Bar Crown Grille + Quad Headlights + Horizontal Luxury Tail Lamps
    const gFrame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.25, 0.05), chromeMat);
    gFrame.position.set(0, fYMid + 0.08, zMax + 0.032);
    const gCore = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.20, 0.06), darkMat);
    gCore.position.set(0, fYMid + 0.08, zMax + 0.036);
    const gEmblem = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.018, 12), chromeMat);
    gEmblem.rotation.x = Math.PI / 2; gEmblem.position.set(0, fYMid + 0.09, zMax + 0.068);
    targetGroup.add(gFrame, gCore, gEmblem);
    for (const sx of [1, -1]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.10, 0.05), headLensMat);
      hl.position.set(sx * 0.54, fYTop - 0.09, zMax + 0.015); hl.rotation.y = sx * 0.16;
      const tlOuter = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.05), streetBrakeMat);
      tlOuter.position.set(sx * (rW - 0.21), rYTop - 0.14, zMin - 0.024);
      const tlRev = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.052), revMat);
      tlRev.position.set(sx * (rW - 0.44), rYTop - 0.14, zMin - 0.025);
      const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.18, 14, 1, true), chromeMat);
      ex.rotation.x = Math.PI / 2; ex.position.set(sx * 0.54, 0.23, zMin - 0.04);
      targetGroup.add(hl, tlOuter, tlRev, ex);
    }
  } else if (bp.style === 'mitsu_i') {
    const keiPlateMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const shutMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 });
    // Helper to query exact front/rear surface Z including cap bulge
    const getMitsuFrontZ = (yTarget, xTarget) => {
      const wMax = evalBodyXAtYZ(zMax, yTarget) || 0.50;
      const u = Math.min(1.0, Math.abs(xTarget) / Math.max(0.15, wMax));
      return zMax + 0.082 * (1 - u * u) * 0.85;
    };
    const getMitsuRearZ = (yTarget, xTarget) => {
      const wMax = evalBodyXAtYZ(zMin, yTarget) || 0.52;
      const u = Math.min(1.0, Math.abs(xTarget) / Math.max(0.15, wMax));
      return zMin - 0.052 * (1 - u * u) * 0.85;
    };

    // [i-A] Sculpted U-Sweep Side Character Line (matching 905..1045mm beltline)
    const sweepT = [], sweepB = [];
    for (let i = 0; i <= 22; i++) {
      const f = i / 22;
      const zs = -1.04 + f * 2.08;
      const uSweep = Math.pow(Math.abs(f - 0.5) * 2.0, 2.2);
      const yLine = 0.265 + 0.365 * uSweep;
      const xSurf = evalBodyXAtYZ(zs, yLine) + 0.010;
      sweepT.push([xSurf, yLine + 0.018, zs]);
      sweepB.push([xSurf + 0.012, yLine - 0.008, zs]);
    }
    buildStripAlongCurve(sweepT, sweepB, paintMat);

    // [i-B] Rear Hatch: Rounded Black-Trimmed Rear Glass, Flush Roof Spoiler + HMSL, Wiper, Hatch Pocket, Yellow Plate & Diffuser
    // Rear glass upper ceramic trim frame flush with rear cabin surface
    const rSpZ = evalCabin(0.165, 0)[2];
    const rSpY = evalCabin(0.165, 0)[1];
    const rSpoil = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.042, 0.14), darkMat);
    rSpoil.position.set(0, rSpY - 0.005, rSpZ - 0.01); rSpoil.rotation.x = 0.24;
    const hmsl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.018, 0.026), streetBrakeMat);
    hmsl.position.set(0, rSpY + 0.005, rSpZ - 0.082);
    // Rear wiper resting cleanly on rear glass bottom
    const rWipZ = evalCabin(0.022, 0)[2] - 0.016;
    const rWiperArm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.014, 0.016), darkMat);
    rWiperArm.position.set(-0.10, 1.055, rWipZ); rWiperArm.rotation.z = 0.04;
    const rWiperHub = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.022, 10), darkMat);
    rWiperHub.rotation.x = Math.PI / 2; rWiperHub.position.set(0.02, 1.050, rWipZ);
    // Rear Three-Diamond Chrome Emblem proud of rear cap surface
    const rEmblem = new THREE.Group();
    rEmblem.position.set(0, 0.905, getMitsuRearZ(0.905, 0) - 0.014);
    for (let d = 0; d < 3; d++) {
      const dm = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.024, 0.012), chromeMat);
      const ang = (d === 0) ? Math.PI / 2 : (d === 1 ? -Math.PI / 6 : -5 * Math.PI / 6);
      dm.position.set(Math.cos(ang) * 0.017, Math.sin(ang) * 0.017, 0);
      dm.rotation.z = ang + Math.PI / 4;
      rEmblem.add(dm);
    }
    // Rear Hatch License Plate Pocket + Yellow Kei Plate + Shutlines
    const rPlZ = getMitsuRearZ(0.735, 0);
    const rPlatePocket = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.195, 0.022), darkMat);
    rPlatePocket.position.set(0, 0.735, rPlZ - 0.006);
    const rPlate = new THREE.Mesh(new THREE.BoxGeometry(0.320, 0.160, 0.014), keiPlateMat);
    rPlate.position.set(0, 0.735, rPlZ - 0.016);
    for (const sx of [1, -1]) {
      const hLine = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.36, 0.014), shutMat);
      hLine.position.set(sx * 0.27, 0.78, getMitsuRearZ(0.78, 0.27) - 0.004);
      targetGroup.add(hLine);
    }
    const rHatchLine = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.008, 0.014), shutMat);
    rHatchLine.position.set(0, 0.595, getMitsuRearZ(0.595, 0) - 0.006);
    // Trapezoidal Lower Rear Bumper Diffuser + Twin Red Reflectors + Silver Muffler Silencer + Right Tailpipe
    const rDifZ = getMitsuRearZ(0.32, 0) - 0.006;
    const rDiff = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.120, 0.048), darkMat);
    rDiff.position.set(0, 0.315, rDifZ); rDiff.rotation.x = -0.18;
    const refL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.022, 0.018), streetBrakeMat);
    refL.position.set( 0.28, 0.345, rDifZ - 0.022);
    const refR = refL.clone(); refR.position.x = -0.28;
    const mufflerBox = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.40, 12), chromeMat);
    mufflerBox.rotation.z = Math.PI / 2;
    mufflerBox.position.set(0, 0.21, -1.52);
    const oemPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.14, 12, 1, true), chromeMat);
    oemPipe.rotation.x = Math.PI / 2 - 0.18;
    oemPipe.position.set(-0.28, 0.21, rDifZ + 0.03);
    targetGroup.add(rSpoil, hmsl, rWiperArm, rWiperHub, rEmblem, rPlatePocket, rPlate, rHatchLine, rDiff, refL, refR, mufflerBox, oemPipe);

    // [i-C] Flush Curved Teardrop Tail Lamps clearly visible on outer C-pillar corner (proud of cabin & body!)
    const evalTailSurf = (uH, vW) => {
      const uCab = 0.015 + uH * 0.165;
      const pEdge = evalCabin(uCab, 1.00);
      const y = 1.02 + uH * 0.40;
      const tear = Math.sin(Math.pow(uH, 0.72) * Math.PI);
      const wLamp = 0.046 + 0.115 * tear;
      const xOuter = pEdge[0] + 0.024;
      const x = xOuter - vW * wLamp;
      const zWrap = pEdge[2] - 0.048 * (1.0 - vW) - 0.018 * vW;
      return [x, y, zWrap - 0.018 * Math.sin(vW * Math.PI)];
    };
    buildSymmetricLoft(12, 8, (u, v) => {
      const p = evalTailSurf(u, v);
      return [p[0] + (v < 0.5 ? 0.010 : -0.010), p[1], p[2] + 0.006];
    }, darkMat, false);
    buildSymmetricLoft(10, 8, (u, v) => {
      const p = evalTailSurf(0.32 + u * 0.64, 0.12 + v * 0.76);
      return [p[0], p[1], p[2] - 0.008];
    }, streetBrakeMat, false);
    buildSymmetricLoft(4, 6, (u, v) => {
      const p = evalTailSurf(0.14 + u * 0.18, 0.16 + v * 0.68);
      return [p[0], p[1], p[2] - 0.008];
    }, amberSignalMat, false);
    buildSymmetricLoft(3, 6, (u, v) => {
      const p = evalTailSurf(0.03 + u * 0.11, 0.22 + v * 0.56);
      return [p[0], p[1], p[2] - 0.007];
    }, revMat, false);

    // [i-D] Front Cowl Panel + Twin Wipers + Roof Antenna + Lower Grille + Side Louvers + Underlip + Yellow Plate + Emblem
    buildSymmetricLoft(8, 8, (u, v) => {
      const zc = 1.02 + u * 0.24;
      const p = evalBodySide(zc, v * 0.23);
      return [p[0] * 0.88, p[1] + 0.014, p[2] + 0.008];
    }, darkMat, false);
    [-0.14, 0.12].forEach((wx) => {
      const fWiper = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.014, 0.018), darkMat);
      fWiper.position.set(wx, 0.865, 1.19); fWiper.rotation.y = 0.08;
      targetGroup.add(fWiper);
    });
    const antZ = 0.56, antY = evalCabin((antZ - czMin) / (czMax - czMin), 0)[1];
    const antBase = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.018, 0.050), darkMat);
    antBase.position.set(0, antY + 0.004, antZ); antBase.rotation.x = 0.28;
    const antMast = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.24, 8), darkMat);
    antMast.position.set(0, antY + 0.105, antZ - 0.08); antMast.rotation.x = -0.58;
    const fEmblem = new THREE.Group();
    for (let d = 0; d < 3; d++) {
      const dm = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.024, 0.012), chromeMat);
      const ang = (d === 0) ? Math.PI / 2 : (d === 1 ? -Math.PI / 6 : -5 * Math.PI / 6);
      dm.position.set(Math.cos(ang) * 0.017, Math.sin(ang) * 0.017, 0);
      dm.rotation.z = ang + Math.PI / 4;
      fEmblem.add(dm);
    }
    fEmblem.position.set(0, 0.585, getMitsuFrontZ(0.585, 0) + 0.014);
    fEmblem.rotation.x = -0.35;
    const fHoodLine = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.007, 0.014), shutMat);
    fHoodLine.position.set(0, 0.635, getMitsuFrontZ(0.635, 0) + 0.008);
    const fgZ = getMitsuFrontZ(0.32, 0) + 0.004;
    const gLow = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.125, 0.036), darkMat);
    gLow.position.set(0, 0.315, fgZ);
    for (const sx of [1, -1]) {
      [0.295, 0.340].forEach((ly) => {
        const lFin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.014, 0.040), paintMat);
        lFin.position.set(sx * 0.24, ly, fgZ + 0.004);
        targetGroup.add(lFin);
      });
    }
    const fLip = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.028, 0.044), darkMat);
    fLip.position.set(0, 0.235, fgZ - 0.006);
    const fPlate = new THREE.Mesh(new THREE.BoxGeometry(0.310, 0.155, 0.014), keiPlateMat);
    fPlate.position.set(0, 0.445, getMitsuFrontZ(0.445, 0) + 0.015);
    targetGroup.add(antBase, antMast, fEmblem, fHoodLine, gLow, fLip, fPlate);

    // [i-E] Vertical-Sweeping Almond Headlights tucked cleanly along hood/fender ridge (vCenter=0.28..0.38!)
    const hlGlassMat = (typeof THREE.MeshPhysicalMaterial === 'function')
      ? new THREE.MeshPhysicalMaterial({ color: 0xe2e8f0, roughness: 0.04, metalness: 0.08, transmission: 0.62, transparent: true, opacity: 0.56, clearcoat: 1.0, clearcoatRoughness: 0.02, envMapIntensity: 2.0, side: THREE.DoubleSide })
      : new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.08, metalness: 0.5, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
    const evalAlmondHL = (uL, vW, depthOut) => {
      const z = 1.54 - uL * 0.42;
      const taper = Math.sin(Math.pow(uL, 0.80) * Math.PI);
      const vCenter = 0.27 + 0.09 * uL;
      const vHalf = 0.018 + 0.078 * taper;
      const vBody = vCenter + (vW - 0.5) * 2.0 * vHalf;
      const p = evalBodySide(z, vBody);
      const dome = depthOut * Math.sin(vW * Math.PI) * Math.sin(uL * Math.PI);
      return [p[0] + dome * 0.48, p[1] + dome * 0.82, p[2] + dome * 0.48];
    };
    buildSymmetricLoft(12, 8, (u, v) => evalAlmondHL(u, v, 0.004), darkMat, false);
    buildSymmetricLoft(12, 8, (u, v) => evalAlmondHL(u, v, 0.018), hlGlassMat, false);
    for (const sx of [1, -1]) {
      const pLo = evalAlmondHL(0.45, 0.48, 0.007);
      const proj = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.028, 0.022, 16), headLensMat);
      proj.rotation.x = Math.PI / 2 - 0.58; proj.rotation.z = -sx * 0.28;
      proj.position.set(sx * pLo[0], pLo[1], pLo[2]);
      const pHi = evalAlmondHL(0.70, 0.52, 0.007);
      const hiRef = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 12), chromeMat);
      hiRef.position.set(sx * pHi[0], pHi[1], pHi[2]);
      const pAmb = evalAlmondHL(0.26, 0.62, 0.007);
      const amb = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 10), amberSignalMat);
      amb.position.set(sx * pAmb[0], pAmb[1], pAmb[2]);
      targetGroup.add(proj, hiRef, amb);
    }

    if (cupAeroGroupOpt) {
      const lip = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.05, 0.18), carbonMat);
      lip.position.set(0, 0.20, zMax + 0.06);
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.20, 0.045, 0.24), carbonMat);
      wing.position.set(0, 1.48, -1.42); wing.rotation.x = -0.16;
      const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.16, 14, 1, true), chromeMat);
      ex.rotation.x = Math.PI / 2; ex.position.set(0, 0.24, zMin - 0.04);
      cupAeroGroupOpt.name = 'mitsuICupAero';
      cupAeroGroupOpt.add(lip, wing, ex);
      targetGroup.add(cupAeroGroupOpt);
    }
  } else if (bp.style === 'wagonr') {
    // Classic CT/MC Wagon R Super-Custom: Intercooler, Wide Aero Lip, Side Skirts, Big Roof Wing, Cannon Muffler
    const ic = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.17, 0.06), new THREE.MeshStandardMaterial({ map: AUTO_PART_TEX.tiTex, color: 0xe2e8f0, metalness: 0.88, roughness: 0.22 }));
    ic.position.set(0, 0.24, zMax + 0.036);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.055, 0.22), carbonMat);
    lip.position.set(0, 0.12, zMax + 0.06);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.055, 0.34), carbonMat);
    wing.position.set(0, 1.54, zMin + 0.06); wing.rotation.x = -0.22;
    const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.24, 16, 1, true), chromeMat);
    cannon.rotation.x = Math.PI / 2; cannon.rotation.z = 0.14;
    cannon.position.set(-0.46, 0.17, zMin - 0.06);
    targetGroup.add(ic, lip, wing, cannon);
    for (const sx of [1, -1]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.05), headLensMat);
      hl.position.set(sx * 0.48, fYTop - 0.09, zMax + 0.025);
      const sig = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.05), amberSignalMat);
      sig.position.set(sx * 0.64, fYTop - 0.09, zMax + 0.020);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.15, 0.05), streetBrakeMat);
      tl.position.set(sx * 0.50, 0.28, zMin - 0.028);
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 2.25), carbonMat);
      skirt.position.set(sx * 0.77, 0.13, -0.05);
      targetGroup.add(hl, sig, tl, skirt);
    }
  } else if (bp.style === 'hatch') {
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.18, 0.05), darkMat);
    grille.position.set(0, fYMid - 0.06, zMax + 0.036);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.045, 0.16), carbonMat);
    lip.position.set(0, 0.21, zMax + 0.04);
    const roofWing = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.045, 0.24), carbonMat);
    roofWing.position.set(0, 1.38, -1.78); roofWing.rotation.x = -0.14;
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.16, 14, 1, true), chromeMat);
    ex.rotation.x = Math.PI / 2; ex.position.set(-0.48, 0.24, zMin - 0.04);
    targetGroup.add(grille, lip, roofWing, ex);
    for (const sx of [1, -1]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.095, 0.05), headLensMat);
      hl.position.set(sx * 0.50, fYTop - 0.08, zMax + 0.015); hl.rotation.y = sx * 0.22;
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.05), streetBrakeMat);
      tl.position.set(sx * (rW - 0.20), rYTop - 0.14, zMin - 0.024);
      targetGroup.add(hl, tl);
    }
  } else if (bp.style === 'coupe') {
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.16, 0.05), darkMat);
    grille.position.set(0, fYMid - 0.08, zMax + 0.035);
    const ducktail = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.075, 0.16), paintMat);
    ducktail.position.set(0, rYTop + 0.02, zMin + 0.05); ducktail.rotation.x = -0.26;
    targetGroup.add(grille, ducktail);
    for (const sx of [1, -1]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.085, 0.05), headLensMat);
      hl.position.set(sx * 0.50, fYTop - 0.07, zMax + 0.014); hl.rotation.y = sx * 0.24;
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.10, 0.05), streetBrakeMat);
      tl.position.set(sx * (rW - 0.22), rYTop - 0.13, zMin - 0.024);
      const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.16, 14, 1, true), chromeMat);
      ex.rotation.x = Math.PI / 2; ex.position.set(sx * 0.48, 0.21, zMin - 0.04);
      targetGroup.add(hl, tl, ex);
    }
  }

  // [5] R33-Style Cambered Deep-Dish Wheels + Brake Rotors + Calipers
  const AL = bp.alignment;
  const tireMat = new THREE.MeshStandardMaterial({ map: AUTO_PART_TEX.tireTex, bumpMap: AUTO_PART_TEX.tireTex, bumpScale: 0.005, color: 0x16181d, roughness: 0.86, metalness: 0.03, envMapIntensity: 0.34 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xe8edf2, metalness: 0.94, roughness: 0.12, envMapIntensity: 1.5, side: THREE.DoubleSide });
  const spokeMat = new THREE.MeshStandardMaterial({ color: AL.spokeHex, metalness: 0.84, roughness: 0.22, envMapIntensity: 1.3 });
  const calMat = new THREE.MeshStandardMaterial({ color: AL.caliperHex, roughness: 0.24, metalness: 0.42 });
  const rotorMat = new THREE.MeshStandardMaterial({ map: AUTO_PART_TEX.rotorTex, color: 0x9aa3af, metalness: 0.88, roughness: 0.32 });

  function makeStreetCadWheel(x, z, isLeft, diaMm, wMm, camberDeg) {
    const tireR = (diaMm * 0.5) * MM;
    const tireHW = (wMm * 0.5) * MM;
    const rimR = (AL.rimDiaMm * 0.5) * MM;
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

    const cal = new THREE.Mesh(new THREE.BoxGeometry(0.044, rimR * 0.55, rimR * 0.36), calMat);
    cal.position.set(isLeft ? 0.018 : -0.018, rimR * 0.28, -rimR * 0.48);
    camberGroup.add(cal);

    const spin = new THREE.Group();
    spin.name = 'aiWheelSpin';
    const tire = new THREE.Mesh(new THREE.LatheGeometry(prof, 24), tireMat);
    tire.rotation.z = Math.PI / 2; tire.castShadow = true;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(rimR, rimR, wMm * MM * 0.9, 22, 1, true), new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.72, roughness: 0.34, side: THREE.DoubleSide }));
    barrel.rotation.z = Math.PI / 2;
    const back = new THREE.Mesh(new THREE.CylinderGeometry(rimR - 0.006, rimR - 0.006, 0.020, 18), tireMat);
    back.rotation.z = Math.PI / 2; back.position.x = isLeft ? -tireHW * 0.45 : tireHW * 0.45;
    const wRot = rotorMat.clone();
    pivot.userData.rotorMat = wRot;
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.74, rimR * 0.74, 0.022, 18), wRot);
    rotor.rotation.z = Math.PI / 2; rotor.position.x = isLeft ? 0.015 : -0.015;
    const outerLip = new THREE.Mesh(new THREE.TorusGeometry(rimR - 0.003, 0.010, 8, 24), rimMat);
    outerLip.rotation.y = Math.PI / 2; outerLip.position.x = isLeft ? tireHW * 0.86 : -tireHW * 0.86;
    spin.add(tire, barrel, back, rotor, outerLip);

    const faceX = isLeft ? tireHW * 0.62 : -tireHW * 0.62;
    if (bp.style === 'mitsu_i') {
      // Item 59: OEM Mitsubishi i 5-hole dish wheel cover + 5 dark vent cutouts + center cap
      const coverDisc = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.97, rimR * 0.97, 0.016, 24), spokeMat);
      coverDisc.rotation.z = Math.PI / 2;
      coverDisc.position.x = faceX;
      spin.add(coverDisc);
      const holeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 });
      for (let sp = 0; sp < 5; sp++) {
        const ang = (sp * Math.PI * 2) / 5;
        const hole = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.16, rimR * 0.16, 0.020, 14), holeMat);
        hole.rotation.z = Math.PI / 2;
        hole.position.set(faceX + (isLeft ? 0.002 : -0.002), Math.cos(ang) * rimR * 0.62, Math.sin(ang) * rimR * 0.62);
        spin.add(hole);
      }
    } else {
      for (let sp = 0; sp < AL.spokeCount; sp++) {
        const ang = (sp * Math.PI * 2) / AL.spokeCount;
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.020, rimR * 0.92, 0.032), spokeMat);
        spoke.position.set(faceX, Math.cos(ang) * rimR * 0.48, Math.sin(ang) * rimR * 0.48);
        spoke.rotation.x = ang;
        spin.add(spoke);
      }
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.036, 12), rimMat);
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
  wheelOut.fl = makeStreetCadWheel( fX, fAxZ, true,  AL.frontTireDiaMm, AL.frontTireWMm, AL.frontCamberDeg);
  wheelOut.fr = makeStreetCadWheel(-fX, fAxZ, false, AL.frontTireDiaMm, AL.frontTireWMm, AL.frontCamberDeg);
  wheelOut.rl = makeStreetCadWheel( rX, rAxZ, true,  AL.rearTireDiaMm,  AL.rearTireWMm,  AL.rearCamberDeg);
  wheelOut.rr = makeStreetCadWheel(-rX, rAxZ, false, AL.rearTireDiaMm,  AL.rearTireWMm,  AL.rearCamberDeg);
}

buildStreetCadVehicle(STREET_CAD_BLUEPRINTS.HATCH_20_FF, hatchGroup, hatchWheels, null);
chassisGroup.add(hatchGroup);
buildStreetCadVehicle(STREET_CAD_BLUEPRINTS.COUPE_20_FR, coupeGroup, coupeWheels, null);
chassisGroup.add(coupeGroup);
// ============================================================
// CLASSIC CROWN-STYLE 3-BOX FR SEDAN (GRS180/200 Inspired) — CLASS-A BUILDER
// 4840x1780x1470mm | WB 2850mm | Chrome Crown Grille | Quad Projector Lamps | Chrome Window Trim | Dual Exhaust
// (100% independent of BCNR33 CAD compiler)
// ============================================================
