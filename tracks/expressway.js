'use strict';
const shutoWorldGroup = new THREE.Group();
shutoWorldGroup.visible = false;
scene.add(shutoWorldGroup);

let shutoBuilt = false;
let shutoRoadObj = null;
let shutoNodes = [];
let shutoQueryHint = null;
let shutoClosestIdx = 0;
const shutoTrafficCars = [];

function buildShutoWorld() {
  if (shutoBuilt) return;
  shutoBuilt = true;
  shutoRoadObj = ShutoRoad.build(THREE, SHUTO_MAP, { night: timeOfDay === 'night' ? 1 : 0 });
  shutoRoadObj.group.traverse(obj => {
    if (obj.isHemisphereLight || obj.isDirectionalLight) obj.intensity = 0;
  });
  shutoWorldGroup.add(shutoRoadObj.group);
  shutoNodes = shutoRoadObj.nodes.main || [];

  // ---- Tokyo Bay Sea, Reclaimed Land, City Skyline & Realistic PA Exit/Merge Props ----
  const envGroup = new THREE.Group();
  const nightOnlyGroup = new THREE.Group();
  nightOnlyGroup.visible = (timeOfDay === 'night');
  shutoWorldGroup.add(envGroup);
  shutoWorldGroup.add(nightOnlyGroup);
  shutoWorldGroup.userData.nightOnlyGroup = nightOnlyGroup;

  // Deep realistic Tokyo Bay sea (y = -1.2, low metalness so missing envMap never turns water brown)
  const seaCv = document.createElement('canvas'); seaCv.width = 256; seaCv.height = 256;
  const seaCtx = seaCv.getContext('2d');
  seaCtx.fillStyle = '#0b2f52'; seaCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const a = 0.06 + Math.random() * 0.10;
    seaCtx.fillStyle = `rgba(56,128,192,${a.toFixed(2)})`;
    seaCtx.fillRect(Math.random() * 256, Math.random() * 256, 12 + Math.random() * 20, 1.4);
  }
  const seaTex = new THREE.CanvasTexture(seaCv);
  seaTex.wrapS = seaTex.wrapT = THREE.RepeatWrapping;
  seaTex.repeat.set(150, 150);
  if (THREE.sRGBEncoding) seaTex.encoding = THREE.sRGBEncoding;
  const sbCv = document.createElement('canvas'); sbCv.width = 256; sbCv.height = 256;
  const sbCtx = sbCv.getContext('2d');
  sbCtx.fillStyle = '#808080'; sbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const v = 96 + (Math.random() * 68 | 0);
    sbCtx.fillStyle = `rgba(${v},${v},${v},0.34)`;
    sbCtx.fillRect(Math.random() * 256, Math.random() * 256, 10 + Math.random() * 18, 1.6);
  }
  const seaBumpTex = new THREE.CanvasTexture(sbCv);
  seaBumpTex.wrapS = seaBumpTex.wrapT = THREE.RepeatWrapping;
  seaBumpTex.repeat.set(150, 150);
  // World-space Tunnel Cutout Mask on seaMat so ocean plane NEVER slices inside subsea tunnels!
  const tmCv = document.createElement('canvas'); tmCv.width = 1024; tmCv.height = 2048;
  const tmCtx = tmCv.getContext('2d');
  tmCtx.fillStyle = '#ffffff'; tmCtx.fillRect(0, 0, 1024, 2048);
  tmCtx.fillStyle = '#000000';
  const tmX0 = 300, tmW = 1400, tmZ0 = -2200, tmH = 4900;
  for (const [sid, arr] of Object.entries(shutoRoadObj.nodes)) {
    for (let i = 0; i < arr.length; i++) {
      const nd = arr[i];
      const inT = (sid === 'main') ? (nd.dist >= SHUTO_MAP.tunnel.s0 && nd.dist <= SHUTO_MAP.tunnel.s1) : !!nd.tun;
      if (!inT || nd.y > 1.8) continue;
      const px = ((nd.x - tmX0) / tmW) * 1024;
      const pz = ((nd.z - tmZ0) / tmH) * 2048;
      const hwPx = Math.max(2.6, (nd.w * 0.42 / tmW) * 1024);
      const hhPx = Math.max(2.2, (nd.w * 0.42 / tmH) * 2048);
      tmCtx.fillRect(px - hwPx, pz - hhPx, hwPx * 2, hhPx * 2);
    }
  }
  const tunMaskTex = new THREE.CanvasTexture(tmCv);
  const seaMat = new THREE.MeshStandardMaterial({ map: seaTex, bumpMap: isMobileLike ? null : seaBumpTex, bumpScale: 0.06, color: 0x104474, roughness: 0.24, metalness: 0.12, envMapIntensity: 1.05 });
  seaMat.customProgramCacheKey = () => 'shuto-sea-tun-mask';
  seaMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTunMask = { value: tunMaskTex };
    shader.vertexShader = 'varying vec3 vSeaWPos;\n' + shader.vertexShader.replace(
      '#include <worldpos_vertex>',
      '#include <worldpos_vertex>\n  vSeaWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;'
    );
    shader.fragmentShader = 'uniform sampler2D uTunMask;\nvarying vec3 vSeaWPos;\n' + shader.fragmentShader.replace(
      '#include <clipping_planes_fragment>',
      '#include <clipping_planes_fragment>\n  if (vSeaWPos.x > 300.0 && vSeaWPos.x < 1700.0 && vSeaWPos.z > -2200.0 && vSeaWPos.z < 2700.0) {\n    vec2 mUv = vec2((vSeaWPos.x - 300.0) / 1400.0, 1.0 - (vSeaWPos.z + 2200.0) / 4900.0);\n    if (texture2D(uTunMask, mUv).r < 0.5) discard;\n  }'
    );
  };
  const seaMesh = new THREE.Mesh(new THREE.PlaneGeometry(18000, 18000), seaMat);
  seaMesh.rotation.x = -Math.PI / 2;
  seaMesh.position.set(500, -1.2, 600);
  shutoWorldGroup.userData.seaMesh = seaMesh;
  envGroup.add(seaMesh);

  // Reclaimed land & weathered concrete seawalls (top at y = -0.35)
  const landMat = new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.96, metalness: 0.02 });
  const seawallMat = new THREE.MeshStandardMaterial({ color: 0x4b525c, roughness: 0.88, metalness: 0.05 });
  const addIsland = (x0, x1, z0, z1) => {
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(w, 1.4, d), landMat);
    deck.position.set(cx, -1.05, cz);
    envGroup.add(deck);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(w + 3.2, 1.56, d + 3.2), seawallMat);
    rim.position.set(cx, -1.16, cz);
    envGroup.add(rim);
  };
  addIsland(-3420, -470, -1340, 1520);

  // Rotated, full-coverage Reclaimed Artificial Island & Seawall for Smooth Compact ウモウPA (pa[210], y=3.5m)
  {
    const paNdIsl = shutoRoadObj.nodes.pa || [];
    const pMid = paNdIsl[210];
    if (pMid) {
      const pYaw = Math.atan2(pMid.tx, pMid.tz);
      const pDeck = new THREE.Mesh(new THREE.BoxGeometry(84, 4.6, 280), landMat);
      pDeck.position.set(pMid.x + pMid.nx * -10.0, 0.85, pMid.z + pMid.nz * -10.0);
      pDeck.rotation.y = pYaw;
      envGroup.add(pDeck);
      const pRim = new THREE.Mesh(new THREE.BoxGeometry(90, 4.8, 286), seawallMat);
      pRim.position.set(pMid.x + pMid.nx * -10.0, 0.65, pMid.z + pMid.nz * -10.0);
      pRim.rotation.y = pYaw;
      envGroup.add(pRim);
    }
  }

  // Mask continuous mainline left-edge white line at ALL 4 diverge/merge zones & draw authentic dashed guide lines!
  {
    const mNdM = shutoNodes;
    const maskPos = [], maskIdx = [], dashPos = [], dashIdx = [];
    let mq = 0, dq = 0;
    const pushQuad = (P, I, qRef, ax, az, ay, bx, bz, by, w, yOff) => {
      const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1;
      const nx = -dz / L * w * 0.5, nz = dx / L * w * 0.5;
      const y = (ay + by) * 0.5 + yOff;
      P.push(ax - nx, y, az - nz, ax + nx, y, az + nz, bx + nx, y, bz + nz, bx - nx, y, bz - nz);
      I.push(qRef, qRef + 1, qRef + 2, qRef, qRef + 2, qRef + 3);
      return qRef + 4;
    };
    const jctRanges = [[590, 645], [955, 1010], [5320, 5405], [200, 285]];
    jctRanges.forEach(([i0, i1]) => {
      for (let k = i0; k < i1; k++) {
        const a = mNdM[k % mNdM.length], b = mNdM[(k + 1) % mNdM.length];
        if (!a || !b) continue;
        const ax = a.x - a.nx * 5.25, az = a.z - a.nz * 5.25;
        const bx = b.x - b.nx * 5.25, bz = b.z - b.nz * 5.25;
        mq = pushQuad(maskPos, maskIdx, mq, ax, az, a.y, bx, bz, b.y, 0.48, 0.025);
        if (((k - i0) % 4) < 2) {
          dq = pushQuad(dashPos, dashIdx, dq, ax, az, a.y, bx, bz, b.y, 0.22, 0.044);
        }
      }
    });
    if (maskPos.length) {
      const mg = new THREE.BufferGeometry();
      mg.setAttribute('position', new THREE.Float32BufferAttribute(maskPos, 3));
      mg.setIndex(maskIdx); mg.computeVertexNormals();
      const mm = new THREE.Mesh(mg, new THREE.MeshStandardMaterial({ color: 0x13161a, roughness: 0.88, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
      mm.renderOrder = 1; envGroup.add(mm);
    }
    if (dashPos.length) {
      const dg = new THREE.BufferGeometry();
      dg.setAttribute('position', new THREE.Float32BufferAttribute(dashPos, 3));
      dg.setIndex(dashIdx); dg.computeVertexNormals();
      const dm = new THREE.Mesh(dg, shutoRoadObj.mats.mark);
      dm.renderOrder = 3; envGroup.add(dm);
    }
  }

  // Realistic PA Diverge, Tapered Exit Ramp (proper scale at pa[500..650]) & Merge Gore
  {
    const paNd = shutoRoadObj.nodes.pa || [];
    const mNd = shutoNodes;
    const gorePos = [], goreIdx = [];
    let gq = 0;
    const addQuad = (ax, az, ay, bx, bz, by, w) => {
      const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1;
      const nx = -dz / L * w * 0.5, nz = dx / L * w * 0.5;
      const y = (ay + by) * 0.5 + 0.045;
      gorePos.push(ax - nx, y, az - nz, ax + nx, y, az + nz, bx + nx, y, bz + nz, bx - nx, y, bz - nz);
      goreIdx.push(gq, gq + 1, gq + 2, gq, gq + 2, gq + 3);
      gq += 4;
    };

    const addArrow = (pp, cLat, len = 3.8, yawOff = 0) => {
      if (!pp) return;
      const ax = pp.x + pp.nx * cLat, az = pp.z + pp.nz * cLat;
      const cs = Math.cos(yawOff), sn = Math.sin(yawOff);
      const fx = pp.tx * cs - pp.tz * sn, fz = pp.tx * sn + pp.tz * cs;
      const rx = -fz, rz = fx;
      addQuad(ax, az, pp.y, ax + fx * len, az + fz * len, pp.y, 0.34);
      addQuad(ax + fx * (len * 0.62) - rx * 0.92, az + fz * (len * 0.62) - rz * 0.92, pp.y, ax + fx * (len + 0.25), az + fz * (len + 0.25), pp.y, 0.30);
      addQuad(ax + fx * (len * 0.62) + rx * 0.92, az + fz * (len * 0.62) + rz * 0.92, pp.y, ax + fx * (len + 0.25), az + fz * (len + 0.25), pp.y, 0.30);
    };
    const addDiamond = (pp, cLat) => {
      if (!pp) return;
      const cx = pp.x + pp.nx * cLat, cz = pp.z + pp.nz * cLat;
      const p0x = cx + pp.tx * 2.4, p0z = cz + pp.tz * 2.4;
      const p1x = cx + pp.nx * 0.78, p1z = cz + pp.nz * 0.78;
      const p2x = cx - pp.tx * 2.4, p2z = cz - pp.tz * 2.4;
      const p3x = cx - pp.nx * 0.78, p3z = cz - pp.nz * 0.78;
      addQuad(p0x, p0z, pp.y, p1x, p1z, pp.y, 0.18);
      addQuad(p1x, p1z, pp.y, p2x, p2z, pp.y, 0.18);
      addQuad(p2x, p2z, pp.y, p3x, p3z, pp.y, 0.18);
      addQuad(p3x, p3z, pp.y, p0x, p0z, pp.y, 0.18);
    };

    // 1) New Compact PA Entry Diverge Gore (main 590..645 vs pa 0..55)
    for (let k = 28; k <= 55; k += 4) {
      const pm = mNd[590 + k], pp = paNd[k];
      if (!pm || !pp) continue;
      const mx = pm.x - pm.nx * (pm.w * 0.5 - 0.1), mz = pm.z - pm.nz * (pm.w * 0.5 - 0.1);
      const px = pp.x + pp.nx * (pp.w * 0.5 - 0.1), pz = pp.z + pp.nz * (pp.w * 0.5 - 0.1);
      if (Math.hypot(mx - px, mz - pz) > 0.5) addQuad(mx, mz, pm.y, px, pz, pp.y, 0.72);
    }

    // 1b) PA Entry Ramp guidance arrows (pa 60..130)
    [65, 95, 122].forEach(k => addArrow(paNd[k], 0.0, 3.4, 0));

    // 1c) Smooth Compact PA Apron Aisles, Crosswalks, Stop Lines (pa 155..265, w=42m, lat=-21..+21)
    for (let k = 158; k < 262; k += 6) {
      const pp = paNd[k], pn = paNd[k + 3];
      if (!pp || !pn) continue;
      addQuad(pp.x + pp.nx * 0.5, pp.z + pp.nz * 0.5, pp.y, pn.x + pn.nx * 0.5, pn.z + pn.nz * 0.5, pn.y, 0.14);
    }
    [164, 210, 252].forEach(k => {
      addArrow(paNd[k],  17.5, 3.6, 0);
      addArrow(paNd[k],   0.5, 3.2, 0);
      addArrow(paNd[k], -17.5, 3.4, 0);
    });
    [172, 210].forEach(ck => {
      const pp = paNd[ck]; if (!pp) return;
      for (let lat = -20.2; lat <= -14.8; lat += 0.95) {
        const bx = pp.x + pp.nx * lat, bz = pp.z + pp.nz * lat;
        addQuad(bx - pp.tx * 1.3, bz - pp.tz * 1.3, pp.y, bx + pp.tx * 1.3, bz + pp.tz * 1.3, pp.y, 0.42);
      }
      const pStop = paNd[ck - 3];
      if (pStop) addQuad(pStop.x + pStop.nx * -20.6, pStop.z + pStop.nz * -20.6, pStop.y, pStop.x + pStop.nx * -14.4, pStop.z + pStop.nz * -14.4, pStop.y, 0.32);
      addDiamond(paNd[ck - 8], -17.5);
    });

    // 2) PA Exit Funnel (pa 265..305) & Exit Merge Gore (pa 365..420 vs main 955..1010)
    for (let k = 265; k <= 298; k += 4) {
      const pp = paNd[k], pn = paNd[k + 4];
      if (!pp || !pn) continue;
      const f0 = Math.max(3.5, pp.w * 0.5 - 0.5), f1 = Math.max(3.5, pn.w * 0.5 - 0.5);
      addQuad(pp.x + pp.nx * -f0, pp.z + pp.nz * -f0, pp.y, pn.x + pp.nx * -f1, pn.z + pn.nz * -f1, pn.y, 0.34);
      addQuad(pp.x + pp.nx *  f0, pp.z + pp.nz *  f0, pp.y, pn.x + pn.nx *  f1, pn.z + pn.nz *  f1, pn.y, 0.34);
    }
    [282, 315, 348].forEach(k => addArrow(paNd[k], 0.0, 3.6, 0));
    for (let k = 365; k <= 392; k += 4) {
      const pm = mNd[590 + k], pp = paNd[k];
      if (!pm || !pp) continue;
      const mx = pm.x - pm.nx * (pm.w * 0.5 - 0.1), mz = pm.z - pm.nz * (pm.w * 0.5 - 0.1);
      const px = pp.x + pp.nx * (pp.w * 0.5 - 0.1), pz = pp.z + pp.nz * (pp.w * 0.5 - 0.1);
      if (Math.hypot(mx - px, mz - pz) > 0.5) addQuad(mx, mz, pm.y, px, pz, pp.y, 0.72);
    }

    if (gorePos.length) {
      const gg = new THREE.BufferGeometry();
      gg.setAttribute('position', new THREE.Float32BufferAttribute(gorePos, 3));
      gg.setIndex(goreIdx); gg.computeVertexNormals();
      const gm = new THREE.Mesh(gg, shutoRoadObj.mats.mark);
      gm.renderOrder = 3; envGroup.add(gm);
    }

    // 3) Accessible Blue Bays (pa 202, 206, lat=-11.2) + Concrete Wheel Stops (-9.3, -7.7)
    {
      const blueMat = new THREE.MeshBasicMaterial({ color: 0x1b4f8c, transparent: true, opacity: 0.78, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const bayGeo = new THREE.PlaneGeometry(5.2, 2.8);
      [202, 206].forEach(bk => {
        const pp = paNd[bk]; if (!pp) return;
        const bm = new THREE.Mesh(bayGeo, blueMat);
        bm.position.set(pp.x + pp.nx * -11.2, pp.y + 0.048, pp.z + pp.nz * -11.2);
        bm.rotation.order = 'YXZ'; bm.rotation.set(-Math.PI * 0.5, Math.atan2(pp.tx, pp.tz), 0);
        bm.renderOrder = 3; envGroup.add(bm);
      });
      const stopMats = [];
      for (let k = 168; k <= 246; k += 2) {
        if (k > 200 && k < 214) continue;
        const pp = paNd[k]; if (!pp) continue;
        [-9.3, -7.7].forEach(sLat => stopMats.push({ x: pp.x + pp.nx * sLat, y: pp.y + 0.06, z: pp.z + pp.nz * sLat, yaw: Math.atan2(pp.tx, pp.tz) }));
      }
      if (stopMats.length) {
        const wsIm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.12, 1.5), new THREE.MeshStandardMaterial({ color: 0x828992, roughness: 0.88 }), stopMats.length);
        const dm = new THREE.Object3D();
        stopMats.forEach((st, idx) => { dm.position.set(st.x, st.y, st.z); dm.rotation.set(0, st.yaw, 0); dm.updateMatrix(); wsIm.setMatrixAt(idx, dm.matrix); });
        envGroup.add(wsIm);
      }
    }

    // 4) Road Decals
    {
      const makeRoadDecal = (text, subText, fgCol, wWorld, hWorld) => {
        const cv = document.createElement('canvas'); cv.width = 512; cv.height = 512;
        const c = cv.getContext('2d');
        c.fillStyle = fgCol; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = 'bold 170px "Noto Sans JP", sans-serif'; c.fillText(text, 256, subText ? 192 : 256);
        if (subText) { c.font = 'bold 115px "Noto Sans JP", sans-serif'; c.fillText(subText, 256, 384); }
        c.globalCompositeOperation = 'destination-out';
        for (let i = 0; i < 320; i++) {
          c.fillStyle = 'rgba(0,0,0,0.14)';
          c.fillRect(Math.random() * 512, Math.random() * 512, 1.5 + Math.random() * 2.5, 5 + Math.random() * 14);
        }
        c.globalCompositeOperation = 'source-over';
        const tx = new THREE.CanvasTexture(cv);
        tx.anisotropy = 8;
        if (THREE.sRGBEncoding) tx.encoding = THREE.sRGBEncoding;
        return { geo: new THREE.PlaneGeometry(wWorld, hWorld), mat: new THREE.MeshBasicMaterial({ map: tx, transparent: true, opacity: 0.90, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }) };
      };
      const placeDecal = (dec, pp, lat) => {
        if (!pp) return;
        const m = new THREE.Mesh(dec.geo, dec.mat);
        m.position.set(pp.x + pp.nx * lat, pp.y + 0.055, pp.z + pp.nz * lat);
        m.rotation.order = 'YXZ'; m.rotation.set(-Math.PI * 0.5, Math.atan2(pp.tx, pp.tz) + Math.PI, 0);
        m.renderOrder = 4; envGroup.add(m);
      };
      placeDecal(makeRoadDecal('減速', 'SLOW', '#d8dde2', 3.2, 4.8), paNd[105], 0.0);
      placeDecal(makeRoadDecal('止まれ', null, '#d8dde2', 3.0, 3.8), paNd[167], -17.5);
      placeDecal(makeRoadDecal('止まれ', null, '#d8dde2', 3.0, 3.8), paNd[205], -17.5);
      placeDecal(makeRoadDecal('出口', 'EXIT', '#d8dde2', 3.4, 4.6), paNd[290], 0.0);
    }

    // 5) Crash cushions at PA & Wangan JCT Noses
    const drumMat = new THREE.MeshStandardMaterial({ color: 0xc99614, roughness: 0.48, metalness: 0.1 });
    const drumStripeMat = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.6 });
    const placeNoseCushion = (pm, pp, forwardSign) => {
      if (!pm || !pp) return;
      const nxM = pm.x - pm.nx * pm.w * 0.5, nzM = pm.z - pm.nz * pm.w * 0.5;
      const nxP = pp.x + pp.nx * pp.w * 0.5, nzP = pp.z + pp.nz * pp.w * 0.5;
      const cx = (nxM + nxP) * 0.5, cz = (nzM + nzP) * 0.5, cy = (pm.y + pp.y) * 0.5;
      SHUTO_MAP._extraColliders = SHUTO_MAP._extraColliders || [];
      SHUTO_MAP._extraColliders.push({ x: cx, z: cz, y: cy, r: 0.52, h: 2.5 });
      for (let d = 0; d < 3; d++) {
        const off = d * 1.1 * forwardSign;
        const bx = cx + pp.tx * off, bz = cz + pp.tz * off;
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.45, 0.92, 10), drumMat);
        drum.position.set(bx, cy + 0.46, bz);
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.22, 10), drumStripeMat);
        band.position.set(bx, cy + 0.50, bz);
        envGroup.add(drum, band);
      }
    };
    placeNoseCushion(mNd[590 + 55], paNd[55], -1);
    placeNoseCushion(mNd[590 + 365], paNd[365], 1);

    // Wangan JCT Diverge & Merge Gore Markings + Crash Cushions
    const wNd = shutoRoadObj.nodes.wangan || [];
    const wSeg = (SHUTO_MAP.segments || []).find(s => s.id === 'wangan');
    if (wNd.length && wSeg && wSeg.jct) {
      const jct = wSeg.jct;
      const jPos = [], jIdx = []; let jq = 0;
      const addJQ = (ax, az, ay, bx, bz, by, w) => {
        const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1;
        const nx = -dz / L * w * 0.5, nz = dx / L * w * 0.5;
        const y = (ay + by) * 0.5 + 0.046;
        jPos.push(ax - nx, y, az - nz, ax + nx, y, az + nz, bx + nx, y, bz + nz, bx - nx, y, bz - nz);
        jIdx.push(jq, jq + 1, jq + 2, jq, jq + 2, jq + 3); jq += 4;
      };
      for (let k = 4; k <= jct.divNoseK; k += 4) {
        const pm = mNd[(jct.divMain0 + k) % mNd.length], pm2 = mNd[(jct.divMain0 + k + 2) % mNd.length];
        const pw = wNd[k];
        if (pm && pm2 && k < jct.divNoseK - 18) addJQ(pm.x - pm.nx * 5.85, pm.z - pm.nz * 5.85, pm.y, pm2.x - pm2.nx * 5.85, pm2.z - pm2.nz * 5.85, pm2.y, 0.24);
        if (pm && pw && k >= jct.divNoseK - 26) {
          const mx = pm.x - pm.nx * (pm.w * 0.5 - 0.1), mz = pm.z - pm.nz * (pm.w * 0.5 - 0.1);
          const wx = pw.x + pw.nx * (pw.w * 0.5 - 0.1), wz = pw.z + pw.nz * (pw.w * 0.5 - 0.1);
          if (Math.hypot(mx - wx, mz - wz) > 0.45) addJQ(mx, mz, pm.y, wx, wz, pw.y, 0.65);
        }
      }
      for (let k = jct.mrgNoseK; k <= wNd.length - 4; k += 4) {
        const mOff = k - jct.mrgNoseK;
        const pm = mNd[(jct.mrgMainStart + mOff) % mNd.length], pm2 = mNd[(jct.mrgMainStart + mOff + 2) % mNd.length];
        const pw = wNd[k];
        if (pm && pm2 && k > jct.mrgNoseK + 26) addJQ(pm.x - pm.nx * 5.85, pm.z - pm.nz * 5.85, pm.y, pm2.x - pm2.nx * 5.85, pm2.z - pm2.nz * 5.85, pm2.y, 0.24);
        if (pm && pw && k <= jct.mrgNoseK + 26) {
          const mx = pm.x - pm.nx * (pm.w * 0.5 - 0.1), mz = pm.z - pm.nz * (pm.w * 0.5 - 0.1);
          const wx = pw.x + pw.nx * (pw.w * 0.5 - 0.1), wz = pw.z + pw.nz * (pw.w * 0.5 - 0.1);
          if (Math.hypot(mx - wx, mz - wz) > 0.45) addJQ(mx, mz, pm.y, wx, wz, pw.y, 0.65);
        }
      }
      if (jPos.length) {
        const jg = new THREE.BufferGeometry();
        jg.setAttribute('position', new THREE.Float32BufferAttribute(jPos, 3));
        jg.setIndex(jIdx); jg.computeVertexNormals();
        const jm = new THREE.Mesh(jg, shutoRoadObj.mats.mark);
        jm.renderOrder = 3; envGroup.add(jm);
      }
      placeNoseCushion(mNd[jct.divMainEnd], wNd[jct.divNoseK], -1);
      placeNoseCushion(mNd[jct.mrgMainStart], wNd[jct.mrgNoseK], 1);
    }

    // Realistic ウモウPA Architecture using EXACT paNd[210] frame (zero sign mismatch!)
    if (SHUTO_MAP.facilities && SHUTO_MAP.facilities[0] && paNd[210]) {
      const shop = SHUTO_MAP.facilities[0];
      const pS = paNd[210];
      const sYaw = Math.atan2(pS.tx, pS.tz);
      const sBaseY = pS.y;

      // Sidewalk tile apron cleanly bridging PA left wall (-21.0) to Shop front (-25.0)
      const curbMat = new THREE.MeshStandardMaterial({ color: 0x626a76, roughness: 0.84 });
      const curb = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.24, 72), curbMat);
      curb.position.set(pS.x + pS.nx * -23.0, sBaseY + 0.12, pS.z + pS.nz * -23.0);
      curb.rotation.y = sYaw;
      curb.receiveShadow = true;
      envGroup.add(curb);

      // Entrance canopy projecting from Shop front (-25.0) over sidewalk (-22.6)
      const canopyMat = new THREE.MeshStandardMaterial({ color: 0x353b44, roughness: 0.62, metalness: 0.32 });
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.38, 60), canopyMat);
      canopy.position.set(pS.x + pS.nx * -23.2, sBaseY + 4.35, pS.z + pS.nz * -23.2);
      canopy.rotation.y = sYaw;
      canopy.castShadow = true;
      canopy.receiveShadow = true;
      envGroup.add(canopy);
      const colGeo = new THREE.CylinderGeometry(0.16, 0.16, 4.3, 8);
      const colMat = shutoRoadObj.mats.steel;
      for (let offZ = -26; offZ <= 26; offZ += 13) {
        const col = new THREE.Mesh(colGeo, colMat);
        col.position.set(pS.x + pS.nx * -21.8 + pS.tx * offZ, sBaseY + 2.15, pS.z + pS.nz * -21.8 + pS.tz * offZ);
        envGroup.add(col);
      }

      // 2nd floor glass observation lounge & rooftop cap seated directly on Shop
      const pgCv = document.createElement('canvas'); pgCv.width = 256; pgCv.height = 128;
      const pgc = pgCv.getContext('2d');
      const pgg = pgc.createLinearGradient(0, 0, 0, 128);
      pgg.addColorStop(0, '#162230'); pgg.addColorStop(0.65, '#223344'); pgg.addColorStop(1, '#121c26');
      pgc.fillStyle = pgg; pgc.fillRect(0, 0, 256, 128);
      pgc.fillStyle = '#5a6674';
      for (let mx = 0; mx < 256; mx += 32) pgc.fillRect(mx, 0, 3, 128);
      pgc.fillRect(0, 0, 256, 5); pgc.fillRect(0, 62, 256, 3); pgc.fillRect(0, 122, 256, 6);
      const paGlassTex = new THREE.CanvasTexture(pgCv);
      paGlassTex.wrapS = paGlassTex.wrapT = THREE.RepeatWrapping;
      paGlassTex.repeat.set(4, 1);
      if (THREE.sRGBEncoding) paGlassTex.encoding = THREE.sRGBEncoding;
      const glassMat = new THREE.MeshStandardMaterial({ map: paGlassTex, color: 0x263848, emissive: 0xffd79e, emissiveIntensity: 0.18, roughness: 0.14, metalness: 0.65, envMapIntensity: 1.35 });
      const upperFloor = new THREE.Mesh(new THREE.BoxGeometry(shop.wid * 0.78, 3.2, shop.len * 0.76), glassMat);
      upperFloor.position.set(shop.x, sBaseY + shop.h + 1.3, shop.z);
      upperFloor.rotation.y = sYaw;
      envGroup.add(upperFloor);
      const roofCap = new THREE.Mesh(new THREE.BoxGeometry(shop.wid * 0.84, 0.55, shop.len * 0.80), canopyMat);
      roofCap.position.set(shop.x, sBaseY + shop.h + 3.15, shop.z);
      roofCap.rotation.y = sYaw;
      roofCap.castShadow = roofCap.receiveShadow = true;
      envGroup.add(roofCap);
      const hvacMat = new THREE.MeshStandardMaterial({ color: 0x6b737e, roughness: 0.72, metalness: 0.25 });
      [-14, 0, 14].forEach((hz, hi) => {
        const hv = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.15, hi === 1 ? 3.2 : 2.0), hvacMat);
        hv.position.set(shop.x + pS.tx * hz, sBaseY + shop.h + 4.0, shop.z + pS.tz * hz);
        hv.rotation.y = sYaw;
        hv.castShadow = hv.receiveShadow = true;
        envGroup.add(hv);
      });

      // Realistic Japanese PA Main Signboard mounted cleanly above canopy
      const paSignCv = document.createElement('canvas'); paSignCv.width = 1024; paSignCv.height = 192;
      const psc = paSignCv.getContext('2d');
      psc.fillStyle = '#1d242c'; psc.fillRect(0, 0, 1024, 192);
      psc.strokeStyle = '#c26d1f'; psc.lineWidth = 5; psc.strokeRect(10, 10, 1004, 172);
      psc.fillStyle = '#e5e7eb'; psc.textAlign = 'center'; psc.textBaseline = 'middle';
      psc.font = 'bold 64px "Noto Sans JP", sans-serif';
      psc.fillText('ウモウ PA   24H REST & CAFE', 512, 98);
      const paSignTex = new THREE.CanvasTexture(paSignCv);
      if (THREE.sRGBEncoding) paSignTex.encoding = THREE.sRGBEncoding;
      const paSignYaw = Math.atan2(pS.nx, pS.nz);
      const paSignBack = new THREE.Mesh(
        new THREE.BoxGeometry(11.8, 2.15, 0.24),
        new THREE.MeshStandardMaterial({ color: 0x262d36, roughness: 0.65, metalness: 0.3 })
      );
      paSignBack.position.set(pS.x + pS.nx * -21.18, sBaseY + 5.75, pS.z + pS.nz * -21.18);
      paSignBack.rotation.y = paSignYaw;
      paSignBack.castShadow = true;
      const paSignBoard = new THREE.Mesh(
        new THREE.PlaneGeometry(11.4, 1.92),
        new THREE.MeshStandardMaterial({ map: paSignTex, emissiveMap: paSignTex, emissive: 0xffe8cc, emissiveIntensity: 0.12, roughness: 0.65, metalness: 0.05 })
      );
      paSignBoard.position.set(pS.x + pS.nx * -21.02, sBaseY + 5.75, pS.z + pS.nz * -21.02);
      paSignBoard.rotation.y = paSignYaw;
      envGroup.add(paSignBack, paSignBoard);

      // Planter trees cleanly on sidewalk (-22.8) with stone planter curbs & multi-cluster foliage
      const treeOffsets = [-32, -18, -6, 6, 18, 32];
      const Mbol = new THREE.Matrix4(), Qbol = new THREE.Quaternion(), Vbol = new THREE.Vector3(), Sbol = new THREE.Vector3();
      const lfCv = document.createElement('canvas'); lfCv.width = 128; lfCv.height = 128;
      const lfc = lfCv.getContext('2d');
      lfc.fillStyle = '#3c4a38'; lfc.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 1400; i++) {
        const g = 34 + (Math.random() * 44 | 0);
        lfc.fillStyle = `rgb(${(g * 0.72) | 0},${g},${(g * 0.68) | 0})`;
        lfc.beginPath(); lfc.arc(Math.random() * 128, Math.random() * 128, 1.5 + Math.random() * 2.5, 0, Math.PI * 2); lfc.fill();
      }
      const leafTex = new THREE.CanvasTexture(lfCv);
      if (THREE.sRGBEncoding) leafTex.encoding = THREE.sRGBEncoding;
      const trCurbIm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.74, 0.78, 0.44, 12), new THREE.MeshStandardMaterial({ color: 0x6e757d, roughness: 0.88 }), treeOffsets.length);
      const trTrunkIm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.22, 2.4, 10), new THREE.MeshStandardMaterial({ color: 0x3b3026, roughness: 0.94 }), treeOffsets.length);
      const leafClusters = [
        [0, 3.25, 0, 1.05, 0.95, 1.05],
        [-0.58, 2.88, 0.35, 0.82, 0.78, 0.82],
        [0.56, 2.92, -0.32, 0.80, 0.76, 0.80],
        [0.24, 3.00, 0.55, 0.76, 0.72, 0.76],
        [-0.28, 3.55, -0.22, 0.74, 0.70, 0.74]
      ];
      const trLeafIm = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.0, 1), new THREE.MeshStandardMaterial({ map: leafTex, bumpMap: leafTex, bumpScale: 0.08, color: 0xd8dfd5, roughness: 0.90 }), treeOffsets.length * leafClusters.length);
      trCurbIm.castShadow = false; trCurbIm.receiveShadow = true;
      trTrunkIm.castShadow = false; trTrunkIm.receiveShadow = false;
      trLeafIm.castShadow = false; trLeafIm.receiveShadow = false;
      const leafPalette = [new THREE.Color(0x4c6848), new THREE.Color(0x5c7854), new THREE.Color(0x415a3e)];
      treeOffsets.forEach((offZ, idx) => {
        const bx = pS.x + pS.nx * -22.8 + pS.tx * offZ, bz = pS.z + pS.nz * -22.8 + pS.tz * offZ;
        Mbol.makeTranslation(bx, sBaseY + 0.32, bz); trCurbIm.setMatrixAt(idx, Mbol);
        Mbol.makeTranslation(bx, sBaseY + 1.4, bz); trTrunkIm.setMatrixAt(idx, Mbol);
        const rotY = idx * 1.15;
        const cr = Math.cos(rotY), sr = Math.sin(rotY);
        leafClusters.forEach((cl, ci) => {
          const lx = cl[0] * cr - cl[2] * sr, lz = cl[0] * sr + cl[2] * cr;
          Vbol.set(bx + lx, sBaseY + cl[1], bz + lz);
          Qbol.setFromEuler(new THREE.Euler(ci * 0.4, rotY + ci, 0));
          Sbol.set(cl[3], cl[4], cl[5]);
          Mbol.compose(Vbol, Qbol, Sbol);
          const flatIdx = idx * leafClusters.length + ci;
          trLeafIm.setMatrixAt(flatIdx, Mbol);
          trLeafIm.setColorAt(flatIdx, leafPalette[(idx + ci) % leafPalette.length]);
        });
      });
      if (trLeafIm.instanceColor) trLeafIm.instanceColor.needsUpdate = true;
      envGroup.add(trCurbIm, trTrunkIm, trLeafIm);
    }

  }

  // Spatial check so NO building overlaps any road / PA / Wangan / ramp
  const roadNodesAll = [];
  Object.keys(shutoRoadObj.nodes).forEach(k => {
    const arr = shutoRoadObj.nodes[k];
    if (Array.isArray(arr)) for (let i = 0; i < arr.length; i++) roadNodesAll.push(arr[i]);
  });
  const rCell = 60, rHash = new Map();
  const rKey = (i, j) => i * 100003 + j;
  for (let i = 0; i < roadNodesAll.length; i += 2) {
    const p = roadNodesAll[i];
    const k = rKey(Math.floor(p.x / rCell), Math.floor(p.z / rCell));
    let arr = rHash.get(k);
    if (!arr) { arr = []; rHash.set(k, arr); }
    arr.push(p);
  }
  const isClearOfRoad = (bx, bz, radius) => {
    const cx = Math.floor(bx / rCell), cz = Math.floor(bz / rCell);
    const minR = radius + 16.0;
    for (let i = -2; i <= 2; i++) {
      for (let j = -2; j <= 2; j++) {
        const arr = rHash.get(rKey(cx + i, cz + j));
        if (!arr) continue;
        for (let m = 0; m < arr.length; m++) {
          const p = arr[m];
          const d = Math.hypot(bx - p.x, bz - p.z);
          if (d < (p.w * 0.5 + minR)) return false;
        }
      }
    }
    return true;
  };

  // Zero-overdraw City Skyline (opaque emissiveMap windows toggled via setNight)
  const winCv = document.createElement('canvas'); winCv.width = 128; winCv.height = 256;
  const wCtx = winCv.getContext('2d');
  wCtx.fillStyle = '#000000'; wCtx.fillRect(0, 0, 128, 256);
  for (let wy = 6; wy < 252; wy += 8) {
    for (let wx = 4; wx < 124; wx += 8) {
      const r = Math.random();
      if (r < 0.30) {
        wCtx.fillStyle = r < 0.17 ? '#d9b57e' : (r < 0.25 ? '#8ab4d8' : '#dfd2b8');
        wCtx.fillRect(wx, wy, 4, 4);
      }
    }
  }
  const winTex = new THREE.CanvasTexture(winCv);
  winTex.wrapS = winTex.wrapT = THREE.RepeatWrapping;
  const isN = (timeOfDay === 'night');
  const bldgMats = [
    new THREE.MeshLambertMaterial({ color: 0x222831, emissiveMap: winTex, emissive: 0xffffff, emissiveIntensity: isN ? 0.85 : 0.0 }),
    new THREE.MeshLambertMaterial({ color: 0x191e26, emissiveMap: winTex, emissive: 0xffffff, emissiveIntensity: isN ? 0.78 : 0.0 }),
    new THREE.MeshLambertMaterial({ color: 0x2a2f39, emissiveMap: winTex, emissive: 0xffffff, emissiveIntensity: isN ? 0.68 : 0.0 }),
  ];
  shutoWorldGroup.userData.bldgMats = bldgMats;
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xd92020 });
  const craneRedMat = new THREE.MeshStandardMaterial({ color: 0xb8332a, roughness: 0.55, metalness: 0.3 });
  const craneWhiteMat = new THREE.MeshStandardMaterial({ color: 0xd0d6de, roughness: 0.55, metalness: 0.2 });
  const Mc = new THREE.Matrix4();
  let pSeed = 4242;
  const pRand = () => { pSeed = (pSeed * 16807) % 2147483647; return (pSeed - 1) / 2147483646; };

  const bldgBuckets = [[], [], []];
  const beaconList = [];
  let cSeed = 918273;
  const cRand = () => { cSeed = (cSeed * 16807) % 2147483647; return (cSeed - 1) / 2147483646; };

  for (let gx = -3280; gx <= -540; gx += 105) {
    for (let gz = -1240; gz <= 1440; gz += 105) {
      if (cRand() < 0.20) continue;
      const bx = gx + (cRand() - 0.5) * 44;
      const bz = gz + (cRand() - 0.5) * 44;
      const bw = 24 + cRand() * 34;
      const bd = 24 + cRand() * 34;
      const rad = Math.hypot(bw, bd) * 0.5;
      if (!isClearOfRoad(bx, bz, rad)) continue;
      const inCbd = (bx > -2500 && bx < -700 && bz > -950 && bz < 300);
      const bh = inCbd ? (42 + Math.pow(cRand(), 1.35) * 185) : (24 + Math.pow(cRand(), 1.5) * 105);
      const bucket = Math.floor(cRand() * 3) % 3;
      bldgBuckets[bucket].push({ x: bx, z: bz, w: bw, d: bd, h: bh, ry: (cRand() < 0.25 ? cRand() * 0.3 : 0) });
      if (bh > 95) beaconList.push({ x: bx, y: bh - 0.35 + 0.8, z: bz });
    }
  }

  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), V4 = new THREE.Vector3(), S4 = new THREE.Vector3(), Yax = new THREE.Vector3(0, 1, 0);
  // Spatial chunking compatible with Three.js r128 (per-chunk boundingSphere for safe frustum culling)
  bldgBuckets.forEach((arr, bi) => {
    if (!arr.length) return;
    const chunks = new Map();
    arr.forEach(b => {
      const gx = Math.floor((b.x + 3400) / 750);
      const gz = Math.floor((b.z + 1400) / 750);
      const ck = `${gx}_${gz}`;
      let list = chunks.get(ck);
      if (!list) { list = { gx, gz, items: [] }; chunks.set(ck, list); }
      list.items.push(b);
    });
    chunks.forEach(({ gx, gz, items }) => {
      const cx = -3400 + (gx + 0.5) * 750;
      const cz = -1400 + (gz + 0.5) * 750;
      const cGeo = boxGeo.clone();
      cGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 90, 0), 620);
      const im = new THREE.InstancedMesh(cGeo, bldgMats[bi], items.length);
      im.position.set(cx, 0, cz);
      items.forEach((b, idx) => {
        Q4.setFromAxisAngle(Yax, b.ry);
        V4.set(b.x - cx, b.h * 0.5 - 0.35, b.z - cz);
        S4.set(b.w, b.h, b.d);
        M4.compose(V4, Q4, S4);
        im.setMatrixAt(idx, M4);
      });
      im.instanceMatrix.needsUpdate = true;
      envGroup.add(im);
    });
  });

  if (beaconList.length > 0) {
    const bIm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.9, 6, 6), beaconMat, beaconList.length);
    beaconList.forEach((p, idx) => {
      M4.makeTranslation(p.x, p.y, p.z);
      bIm.setMatrixAt(idx, M4);
    });
    nightOnlyGroup.add(bIm);
  }

  // ---- Grand Tokyo Bay Scenery ----
  {
    // 1) Oi / Shinagawa Container Port Artificial Island (x: 820..1920, z: -1240..-740)
    addIsland(820, 1920, -1240, -740);
    for (let cx = 940; cx <= 1740; cx += 160) {
      const cz = -1210;
      if (!isClearOfRoad(cx, cz, 32)) continue;
      const g = new THREE.Group(); g.position.set(cx, -0.35, cz);
      [-10, 10].forEach(lx => {
        const legF = new THREE.Mesh(new THREE.BoxGeometry(1.8, 38, 1.8), craneRedMat); legF.position.set(lx, 19, -10);
        const legB = new THREE.Mesh(new THREE.BoxGeometry(1.8, 38, 1.8), craneWhiteMat); legB.position.set(lx, 19, 10);
        g.add(legF, legB);
      });
      const boom = new THREE.Mesh(new THREE.BoxGeometry(24, 2.4, 58), craneRedMat); boom.position.set(0, 36, -12);
      g.add(boom);
      envGroup.add(g);
      const tb = new THREE.Mesh(new THREE.SphereGeometry(0.85, 6, 6), beaconMat);
      tb.position.set(cx, 39.5, cz);
      nightOnlyGroup.add(tb);
    }
    const contCols = [0x992b24, 0x1d4d82, 0x245e3c, 0xc26c1d];
    const contBuckets = [[], [], [], []];
    for (let cx = 880; cx <= 1860; cx += 26) {
      for (let cz = -1130; cz <= -790; cz += 16) {
        if (pRand() < 0.38 || !isClearOfRoad(cx, cz, 12)) continue;
        const stacks = 1 + Math.floor(pRand() * 3);
        for (let s = 0; s < stacks; s++) {
          contBuckets[Math.floor(pRand() * 4)].push({ x: cx, y: -0.35 + 1.3 + s * 2.6, z: cz });
        }
      }
    }
    const cBoxGeo = new THREE.BoxGeometry(12.0, 2.6, 2.5);
    contBuckets.forEach((arr, bi) => {
      if (!arr.length) return;
      const im = new THREE.InstancedMesh(cBoxGeo, new THREE.MeshStandardMaterial({ color: contCols[bi], roughness: 0.72 }), arr.length);
      arr.forEach((p, idx) => { Mc.makeTranslation(p.x, p.y, p.z); im.setMatrixAt(idx, Mc); });
      envGroup.add(im);
    });

    // 2) Odaiba Waterfront Island & Illuminated Giant Ferris Wheel (x: 1320..2020, z: -320..+160)
    addIsland(1320, 2020, -320, 160);
    const fwSpot = { x: 1680, z: -80 };
    if (isClearOfRoad(fwSpot.x, fwSpot.z, 55)) {
      const fwG = new THREE.Group(); fwG.position.set(fwSpot.x, -0.35, fwSpot.z);
      const fwSteel = new THREE.MeshStandardMaterial({ color: 0x9aa4b2, roughness: 0.45, metalness: 0.45 });
      const legL = new THREE.Mesh(new THREE.BoxGeometry(2.6, 72, 2.6), fwSteel); legL.position.set(-18, 32, 0); legL.rotation.z = -0.26;
      const legR = new THREE.Mesh(new THREE.BoxGeometry(2.6, 72, 2.6), fwSteel); legR.position.set(18, 32, 0); legR.rotation.z = 0.26;
      const rimMesh = new THREE.Mesh(new THREE.TorusGeometry(52, 1.4, 8, 36), fwSteel); rimMesh.position.set(0, 62, 0);
      fwG.add(legL, legR, rimMesh);
      envGroup.add(fwG);
      const glowRing = new THREE.Mesh(new THREE.TorusGeometry(52, 0.95, 6, 36), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      glowRing.position.set(fwSpot.x, 61.65, fwSpot.z);
      const innerRing = new THREE.Mesh(new THREE.TorusGeometry(34, 0.65, 6, 28), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
      innerRing.position.set(fwSpot.x, 61.65, fwSpot.z);
      nightOnlyGroup.add(glowRing, innerRing);
      const gondIm = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 2.8, 2.4), new THREE.MeshBasicMaterial({ color: 0xfef08a }), 24);
      for (let gIdx = 0; gIdx < 24; gIdx++) {
        const ang = (gIdx / 24) * Math.PI * 2;
        Mc.makeTranslation(fwSpot.x + Math.cos(ang) * 52, 61.65 + Math.sin(ang) * 52, fwSpot.z);
        gondIm.setMatrixAt(gIdx, Mc);
      }
      nightOnlyGroup.add(gondIm);
    }

    // 3) Kawasaki / Ogishima Industrial LNG Spheres & Smokestacks
    const lngMat = new THREE.MeshStandardMaterial({ color: 0xd6dce4, roughness: 0.42, metalness: 0.35 });
    for (let lx = 220; lx <= 440; lx += 65) {
      const lz = -1260;
      if (!isClearOfRoad(lx, lz, 24)) continue;
      const sph = new THREE.Mesh(new THREE.SphereGeometry(16, 14, 10), lngMat);
      sph.position.set(lx, 15, lz);
      envGroup.add(sph);
    }
    [200, 330, 460].forEach(sx => {
      const sz = -1340;
      if (!isClearOfRoad(sx, sz, 15)) return;
      const st1 = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 4.2, 68, 10), craneWhiteMat); st1.position.set(sx, 34, sz);
      const st2 = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.6, 16, 10), craneRedMat); st2.position.set(sx, 58, sz);
      envGroup.add(st1, st2);
      const sb = new THREE.Mesh(new THREE.SphereGeometry(0.95, 6, 6), beaconMat); sb.position.set(sx, 69, sz);
      nightOnlyGroup.add(sb);
    });

    // 4) Tokyo Bay Cargo Ships
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x1e252e, roughness: 0.72 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x6b2c26, roughness: 0.78 });
    [
      { x: -1150, z: 2350, yaw: 0.35 },
      { x: 2250, z: -550, yaw: -0.20 },
      { x: 2480, z: 120, yaw: 0.65 },
      { x: -1950, z: 2650, yaw: -0.45 }
    ].forEach(sp => {
      if (!isClearOfRoad(sp.x, sp.z, 65)) return;
      const sg = new THREE.Group(); sg.position.set(sp.x, -1.2, sp.z); sg.rotation.y = sp.yaw;
      const hull = new THREE.Mesh(new THREE.BoxGeometry(22, 10, 118), hullMat); hull.position.set(0, 4.5, 0);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(20, 1.4, 112), deckMat); deck.position.set(0, 9.8, 0);
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(16, 14, 14), craneWhiteMat); bridge.position.set(0, 17, -42);
      const bGlow = new THREE.Mesh(new THREE.BoxGeometry(16.4, 2.2, 2.0), new THREE.MeshBasicMaterial({ color: 0xffe4b5 })); bGlow.position.set(0, 21, -35.2);
      sg.add(hull, deck, bridge, bGlow);
      envGroup.add(sg);
    });

    // 4a) Rich ウモウPA Surroundings: Waterfront Boardwalk, Greenbelt Trees, Landmark Tower, West Pier & Kombinat Nightscape
    {
      const paNdS = shutoRoadObj.nodes.pa || [];
      const pMidS = paNdS[210];
      if (pMidS) {
        const pYawS = Math.atan2(pMidS.tx, pMidS.tz), paY0 = pMidS.y;
        const deckMesh = new THREE.Mesh(
          new THREE.BoxGeometry(7.2, 0.35, 200),
          new THREE.MeshStandardMaterial({ color: 0x5c4028, roughness: 0.88 })
        );
        deckMesh.position.set(pMidS.x + pMidS.nx * 25.5, paY0 + 0.05, pMidS.z + pMidS.nz * 25.5);
        deckMesh.rotation.y = pYawS;
        envGroup.add(deckMesh);

        const railMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 1.05, 200),
          craneWhiteMat
        );
        railMesh.position.set(pMidS.x + pMidS.nx * 28.8, paY0 + 0.68, pMidS.z + pMidS.nz * 28.8);
        railMesh.rotation.y = pYawS;
        envGroup.add(railMesh);

        const promLamps = [];
        for (let k = 160; k <= 255; k += 15) {
          const pn = paNdS[k]; if (!pn) continue;
          promLamps.push([pn.x + pn.nx * 28.0, pn.z + pn.nz * 28.0]);
        }
        if (promLamps.length) {
          const plPost = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.10, 0.12, 3.4, 6), shutoRoadObj.mats.steel, promLamps.length);
          const plHead = new THREE.InstancedMesh(new THREE.SphereGeometry(0.28, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffd28a }), promLamps.length);
          promLamps.forEach((pt, idx) => {
            Mc.makeTranslation(pt[0], paY0 + 1.7, pt[1]); plPost.setMatrixAt(idx, Mc);
            Mc.makeTranslation(pt[0], paY0 + 3.45, pt[1]); plHead.setMatrixAt(idx, Mc);
          });
          envGroup.add(plPost);
          nightOnlyGroup.add(plHead);
        }

        const paTreePts = [];
        for (let k = 155; k <= 265; k += 10) {
          const pn = paNdS[k]; if (!pn) continue;
          paTreePts.push([pn.x + pn.nx * -43.5, pn.z + pn.nz * -43.5]);
        }
        if (paTreePts.length) {
          const ptTrunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.30, 3.2, 6), new THREE.MeshStandardMaterial({ color: 0x4b3b2c, roughness: 0.9 }), paTreePts.length);
          const ptLeaf = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(2.3, 0), new THREE.MeshStandardMaterial({ color: 0x24492b, roughness: 0.85 }), paTreePts.length);
          paTreePts.forEach((pt, idx) => {
            Mc.makeTranslation(pt[0], paY0 + 1.6, pt[1]); ptTrunk.setMatrixAt(idx, Mc);
            Mc.makeTranslation(pt[0], paY0 + 4.2, pt[1]); ptLeaf.setMatrixAt(idx, Mc);
          });
          envGroup.add(ptTrunk, ptLeaf);
        }

        const pTw = paNdS[252];
        if (pTw) {
          const twX = pTw.x + pTw.nx * -43.5, twZ = pTw.z + pTw.nz * -43.5;
          const paTower = new THREE.Mesh(new THREE.BoxGeometry(4.2, 28, 4.2), new THREE.MeshStandardMaterial({ color: 0x2a323d, roughness: 0.5 }));
          paTower.position.set(twX, paY0 + 14, twZ); paTower.rotation.y = pYawS;
          const paTwRing = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.2, 5.6), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
          paTwRing.position.set(twX, paY0 + 24.5, twZ); paTwRing.rotation.y = pYawS;
          const paTwBcn = new THREE.Mesh(new THREE.SphereGeometry(0.8, 6, 6), beaconMat);
          paTwBcn.position.set(twX, paY0 + 29.0, twZ);
          envGroup.add(paTower);
          nightOnlyGroup.add(paTwRing, paTwBcn);
        }
      }

      // West Yokohama / Daikoku Port & Petrochemical Kombinat Island right across from NEW PA (x: -1160..-640, z: 1320..1860)
      addIsland(-1160, -640, 1320, 1860);
      const kTankMat = new THREE.MeshStandardMaterial({ color: 0xd0d7df, roughness: 0.48, metalness: 0.3 });
      const kPipeMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.65, metalness: 0.35 });
      for (let tz = 1380; tz <= 1780; tz += 95) {
        const t1 = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 18, 16), kTankMat); t1.position.set(-760, 8.6, tz);
        const t2 = new THREE.Mesh(new THREE.SphereGeometry(13, 12, 10), kTankMat); t2.position.set(-880, 12.6, tz + 25);
        envGroup.add(t1, t2);
      }
      for (let rz = 1400; rz <= 1780; rz += 130) {
        const rTower = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.0, 52, 10), kPipeMat); rTower.position.set(-1010, 25.6, rz);
        const stack1 = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 3.6, 66, 10), craneWhiteMat); stack1.position.set(-1090, 32.6, rz + 30);
        const stack2 = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.5, 16, 10), craneRedMat); stack2.position.set(-1090, 57.6, rz + 30);
        envGroup.add(rTower, stack1, stack2);
        const sb = new THREE.Mesh(new THREE.SphereGeometry(0.85, 6, 6), beaconMat); sb.position.set(-1090, 66.5, rz + 30);
        nightOnlyGroup.add(sb);
      }
      for (let cz = 1400; cz <= 1780; cz += 130) {
        const g = new THREE.Group(); g.position.set(-665, -0.35, cz); g.rotation.y = -Math.PI * 0.5;
        [-9, 9].forEach(lx => {
          const lf = new THREE.Mesh(new THREE.BoxGeometry(1.6, 36, 1.6), craneRedMat); lf.position.set(lx, 18, -9);
          const lb = new THREE.Mesh(new THREE.BoxGeometry(1.6, 36, 1.6), craneWhiteMat); lb.position.set(lx, 18, 9);
          g.add(lf, lb);
        });
        const bm = new THREE.Mesh(new THREE.BoxGeometry(22, 2.2, 54), craneRedMat); bm.position.set(0, 34, -10);
        g.add(bm); envGroup.add(g);
        const cb = new THREE.Mesh(new THREE.SphereGeometry(0.8, 6, 6), beaconMat); cb.position.set(-665, 37.5, cz);
        nightOnlyGroup.add(cb);
      }
      const kLightPts = [];
      for (let kx = -1120; kx <= -680; kx += 48) {
        for (let kz = 1360; kz <= 1820; kz += 52) {
          if (pRand() < 0.35) continue;
          kLightPts.push([kx, 8 + pRand() * 34, kz]);
        }
      }
      if (kLightPts.length) {
        const klIm = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, 1.4, 1.4), new THREE.MeshBasicMaterial({ color: 0xffb347 }), kLightPts.length);
        kLightPts.forEach((pt, idx) => { Mc.makeTranslation(pt[0], pt[1], pt[2]); klIm.setMatrixAt(idx, Mc); });
        nightOnlyGroup.add(klIm);
      }

      // Harbor Yacht / Cruiser & Tugboat moored near PA East Promenade
      const yachtSpot = { x: -245, z: 1890 };
      if (isClearOfRoad(yachtSpot.x, yachtSpot.z, 26)) {
        const yg = new THREE.Group(); yg.position.set(yachtSpot.x, -1.2, yachtSpot.z); yg.rotation.y = -0.24;
        const yHull = new THREE.Mesh(new THREE.BoxGeometry(8, 4.5, 38), craneWhiteMat); yHull.position.set(0, 2.2, 0);
        const yCab = new THREE.Mesh(new THREE.BoxGeometry(6.5, 4.2, 18), new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: 0xffe4b5, emissiveIntensity: 0.65 })); yCab.position.set(0, 6.2, -2);
        yg.add(yHull, yCab); envGroup.add(yg);
      }
    }

    // 4b) Haneda-Style Coastal Airport Runway, Control Tower & Approach Lights North of Wangan Straight (z: -1950..-1740)
    addIsland(680, 2180, -1960, -1730);
    {
      const rwDeck = new THREE.Mesh(new THREE.BoxGeometry(1380, 0.25, 54), new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.9 }));
      rwDeck.position.set(1430, -0.24, -1845);
      envGroup.add(rwDeck);
      const rwDashIm = new THREE.InstancedMesh(new THREE.BoxGeometry(26, 0.08, 1.4), new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }), 22);
      for (let ri = 0; ri < 22; ri++) { Mc.makeTranslation(800 + ri * 60, -0.08, -1845); rwDashIm.setMatrixAt(ri, Mc); }
      envGroup.add(rwDashIm);
      const appLightIm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.95, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff4d4d }), 24);
      for (let ai = 0; ai < 24; ai++) { Mc.makeTranslation(420 + ai * 26, 0.8, -1845); appLightIm.setMatrixAt(ai, Mc); }
      nightOnlyGroup.add(appLightIm);
      // Control Tower
      const ctBase = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 6.2, 54, 10), craneWhiteMat); ctBase.position.set(1120, 27, -1765);
      const ctCab = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 6.5, 7, 10), new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: 0x38bdf8, emissiveIntensity: 0.55 })); ctCab.position.set(1120, 56, -1765);
      envGroup.add(ctBase, ctCab);
    }

    // 4c) Offshore Wind Turbines along East Tokyo Bay & Tsubasa Bridge Sea (10 turbines)
    {
      const wtMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 });
      const wtSpots = [
        [3040, -1100], [3080, -820], [3120, -540], [3120, -260], [3060, 40],
        [2980, 320], [2760, 540], [2440, 680], [2100, 720], [1760, 680]
      ];
      wtSpots.forEach(([wx, wz]) => {
        if (!isClearOfRoad(wx, wz, 28)) return;
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.2, 76, 8), wtMat);
        mast.position.set(wx, 37, wz);
        const nac = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.2, 8.5), wtMat);
        nac.position.set(wx, 75.5, wz);
        envGroup.add(mast, nac);
        for (let b = 0; b < 3; b++) {
          const bl = new THREE.Mesh(new THREE.BoxGeometry(1.4, 34, 0.5), wtMat);
          const ang = b * (Math.PI * 2 / 3) + 0.4;
          bl.position.set(wx + Math.cos(ang) * 17, 75.5 + Math.sin(ang) * 17, wz + 4.4);
          bl.rotation.z = ang - Math.PI * 0.5;
          envGroup.add(bl);
        }
        const wBeac = new THREE.Mesh(new THREE.SphereGeometry(0.95, 6, 6), beaconMat);
        wBeac.position.set(wx, 78.2, wz);
        nightOnlyGroup.add(wBeac);
      });
    }

    // 4d) Makuhari / Odaiba East Waterfront High-Rises along Wangan South-East (x: 1850..2480, z: -420..+160 & x: 750..1550, z: +460..+880)
    {
      addIsland(750, 1550, 460, 880);
      const eastBldgs = [];
      for (let ex = 820; ex <= 1480; ex += 110) {
        for (let ez = 520; ez <= 820; ez += 110) {
          if (!isClearOfRoad(ex, ez, 28) || pRand() < 0.25) continue;
          eastBldgs.push({ x: ex, z: ez, w: 30 + pRand() * 26, d: 30 + pRand() * 26, h: 45 + pRand() * 120 });
        }
      }
      for (let ex = 1380; ex <= 1960; ex += 120) {
        for (let ez = -280; ez <= 120; ez += 120) {
          if (Math.hypot(ex - 1680, ez - (-80)) < 95) continue;
          if (!isClearOfRoad(ex, ez, 28) || pRand() < 0.25) continue;
          eastBldgs.push({ x: ex, z: ez, w: 28 + pRand() * 24, d: 28 + pRand() * 24, h: 40 + pRand() * 110 });
        }
      }
      if (eastBldgs.length) {
        const ebIm = new THREE.InstancedMesh(boxGeo, bldgMats[1], eastBldgs.length);
        eastBldgs.forEach((b, idx) => {
          Q4.setFromAxisAngle(Yax, 0);
          V4.set(b.x, b.h * 0.5 - 0.35, b.z);
          S4.set(b.w, b.h, b.d);
          M4.compose(V4, Q4, S4);
          ebIm.setMatrixAt(idx, M4);
        });
        envGroup.add(ebIm);
      }
    }

    // 5) CBD Ground-Level Streetlight Grid (warm orange night city glow beneath viaducts, 1 InstancedMesh!)
    const slPts = [];
    for (let gx = -2950; gx <= -620; gx += 78) {
      for (let gz = -1120; gz <= 1200; gz += 78) {
        if (cRand() < 0.35) continue;
        slPts.push([gx, gz]);
      }
    }
    if (slPts.length) {
      const slIm = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 0.5, 1.5), new THREE.MeshBasicMaterial({ color: 0xffa43b }), slPts.length);
      slPts.forEach((p, idx) => { Mc.makeTranslation(p[0], 3.8, p[1]); slIm.setMatrixAt(idx, Mc); });
      nightOnlyGroup.add(slIm);
    }
  }

  // Realistic Landmark Radio Tower in CBD
  const towerSpot = { x: -1650, z: -220 };
  if (isClearOfRoad(towerSpot.x, towerSpot.z, 26)) {
    const tw = new THREE.Group();
    tw.position.set(towerSpot.x, -0.35, towerSpot.z);
    const twSteel = new THREE.MeshStandardMaterial({ color: 0x8f3322, roughness: 0.55, metalness: 0.40 });
    const twWhite = new THREE.MeshStandardMaterial({ color: 0xbec5ce, roughness: 0.55, metalness: 0.30 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(7, 20, 120, 4), twSteel);
    base.position.y = 60; base.rotation.y = Math.PI / 4;
    const mid = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 7, 100, 4), twWhite);
    mid.position.y = 170; mid.rotation.y = Math.PI / 4;
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 2.2, 55, 8), twSteel);
    spire.position.y = 247;
    const obs = new THREE.Mesh(new THREE.BoxGeometry(20, 10, 20), new THREE.MeshStandardMaterial({ color: 0x1c2430, roughness: 0.45 }));
    obs.position.y = 128;
    tw.add(base, mid, spire, obs);
    envGroup.add(tw);
    const twGlow = new THREE.Mesh(new THREE.BoxGeometry(20.6, 3.6, 20.6), new THREE.MeshBasicMaterial({ color: 0xd97326 }));
    twGlow.position.set(towerSpot.x, 128, towerSpot.z);
    const twTop = new THREE.Mesh(new THREE.SphereGeometry(1.6, 8, 8), beaconMat);
    twTop.position.set(towerSpot.x, 275, towerSpot.z);
    nightOnlyGroup.add(twGlow, twTop);
  }

  // ---- Additional Shuto & Tokyo Bay Landmarks (Lightweight Instanced / Grouped) ----
  {
    // A) Kaze-no-Tou (風の塔) Aqua-Line Ventilation Island near Oval PA
    if (SHUTO_MAP._ovalPa) {
      const op = SHUTO_MAP._ovalPa;
      const kx = op.cx + 380, kz = op.cz - 240;
      if (isClearOfRoad(kx, kz, 65)) {
        const kBase = new THREE.Mesh(new THREE.CylinderGeometry(42, 46, 8, 16), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 }));
        kBase.position.set(kx, 3.6, kz);
        const kMat = new THREE.MeshStandardMaterial({ color: 0xdbe4ef, roughness: 0.45, metalness: 0.25 });
        const t1 = new THREE.Mesh(new THREE.CylinderGeometry(7, 9, 88, 12), kMat); t1.position.set(kx - 14, 44, kz);
        const t2 = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 7.5, 68, 12), kMat); t2.position.set(kx + 14, 34, kz);
        const ring1 = new THREE.Mesh(new THREE.CylinderGeometry(7.3, 7.3, 3.2, 12), new THREE.MeshBasicMaterial({ color: 0x38bdf8 })); ring1.position.set(kx - 14, 82, kz);
        const b1 = new THREE.Mesh(new THREE.SphereGeometry(1.1, 6, 6), beaconMat); b1.position.set(kx - 14, 89, kz);
        envGroup.add(kBase, t1, t2);
        nightOnlyGroup.add(ring1, b1);
      }
    }

    // B) Tokyo Skytree-style Tall Broadcast Spire (Northeast: x=-920, z=1180)
    if (isClearOfRoad(-920, 1180, 42)) {
      const stMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.4, metalness: 0.4 });
      const st1 = new THREE.Mesh(new THREE.CylinderGeometry(10, 22, 160, 6), stMat); st1.position.set(-920, 80, 1180);
      const st2 = new THREE.Mesh(new THREE.CylinderGeometry(4, 10, 160, 6), stMat); st2.position.set(-920, 240, 1180);
      const st3 = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 2.5, 75, 6), stMat); st3.position.set(-920, 355, 1180);
      const deck1 = new THREE.Mesh(new THREE.CylinderGeometry(16, 14, 10, 12), new THREE.MeshBasicMaterial({ color: 0x38bdf8 })); deck1.position.set(-920, 215, 1180);
      const deck2 = new THREE.Mesh(new THREE.CylinderGeometry(10, 9, 7, 12), new THREE.MeshBasicMaterial({ color: 0xa855f7 })); deck2.position.set(-920, 295, 1180);
      const stBcn = new THREE.Mesh(new THREE.SphereGeometry(1.8, 8, 8), beaconMat); stBcn.position.set(-920, 394, 1180);
      envGroup.add(st1, st2, st3);
      nightOnlyGroup.add(deck1, deck2, stBcn);
    }

    // C) Yokohama Minato Mirai Landmark Tower Silhouette (Southwest: x=-2320, z=-1560)
    if (isClearOfRoad(-2320, -1560, 48)) {
      const lmMat = new THREE.MeshLambertMaterial({ color: 0x26303d, emissiveMap: winTex, emissive: 0xffffff, emissiveIntensity: isN ? 0.85 : 0.0 });
      bldgMats.push(lmMat);
      const lm1 = new THREE.Mesh(new THREE.BoxGeometry(44, 150, 44), lmMat); lm1.position.set(-2320, 75, -1560);
      const lm2 = new THREE.Mesh(new THREE.BoxGeometry(32, 95, 32), lmMat); lm2.position.set(-2320, 195, -1560);
      const lmTop = new THREE.Mesh(new THREE.BoxGeometry(20, 35, 20), lmMat); lmTop.position.set(-2320, 258, -1560);
      const lmBcn = new THREE.Mesh(new THREE.SphereGeometry(1.4, 6, 6), beaconMat); lmBcn.position.set(-2320, 278, -1560);
      envGroup.add(lm1, lm2, lmTop);
      nightOnlyGroup.add(lmBcn);
    }

    // D) Tokyo Bay Navigation Channel Buoys (16 buoys, 1 InstancedMesh)
    const buoyPts = [
      [-950, 2050], [-820, 2220], [1980, -680], [2180, -420],
      [2360, -180], [2540, 80], [-1520, 2480], [-1740, 2680],
      [620, -1520], [820, -1480], [3100, -1420], [3260, -1180]
    ].filter(([bx, bz]) => isClearOfRoad(bx, bz, 18));
    if (buoyPts.length) {
      const bGeo = new THREE.CylinderGeometry(0.9, 1.4, 3.2, 8);
      const rBuoys = buoyPts.filter((_, i) => i % 2 === 0);
      const gBuoys = buoyPts.filter((_, i) => i % 2 === 1);
      if (rBuoys.length) {
        const rIm = new THREE.InstancedMesh(bGeo, new THREE.MeshBasicMaterial({ color: 0xef4444 }), rBuoys.length);
        rBuoys.forEach(([bx, bz], i) => { Mc.makeTranslation(bx, 1.2, bz); rIm.setMatrixAt(i, Mc); });
        nightOnlyGroup.add(rIm);
      }
      if (gBuoys.length) {
        const gIm = new THREE.InstancedMesh(bGeo, new THREE.MeshBasicMaterial({ color: 0x22c55e }), gBuoys.length);
        gBuoys.forEach(([bx, bz], i) => { Mc.makeTranslation(bx, 1.2, bz); gIm.setMatrixAt(i, Mc); });
        nightOnlyGroup.add(gIm);
      }
    }

    // E) Shuto-Style Yellow Curve Chevron Signs (線形誘導標) on Sharp Curves (1 InstancedMesh!)
    const chevList = [];
    ['east_in', 'yokohane_in', 'c1_link_in', 'oval_pa'].forEach(sid => {
      const arr = shutoRoadObj.nodes[sid]; if (!arr) return;
      for (let k = 12; k < arr.length - 12; k += 10) {
        const a = arr[k], b = arr[k + 2]; if (!a || !b) continue;
        const ang = Math.acos(Math.max(-1, Math.min(1, a.tx * b.tx + a.tz * b.tz)));
        if (ang > 0.085) {
          const turnSign = (a.tx * b.tz - a.tz * b.tx) > 0 ? 1 : -1; // outer wall side
          const sd = -turnSign;
          chevList.push({
            x: a.x + a.nx * sd * (a.w * 0.5 + 0.15),
            y: a.y + 1.45,
            z: a.z + a.nz * sd * (a.w * 0.5 + 0.15),
            yaw: Math.atan2(-a.tx, -a.tz)
          });
        }
      }
    });
    if (chevList.length) {
      const cCv = document.createElement('canvas'); cCv.width = 64; cCv.height = 64;
      const cc = cCv.getContext('2d');
      cc.fillStyle = '#0f172a'; cc.fillRect(0, 0, 64, 64);
      cc.fillStyle = '#facc15';
      cc.beginPath(); cc.moveTo(14, 10); cc.lineTo(42, 32); cc.lineTo(14, 54); cc.lineTo(26, 54); cc.lineTo(54, 32); cc.lineTo(26, 10); cc.closePath(); cc.fill();
      const cTex = new THREE.CanvasTexture(cCv);
      const cMat = new THREE.MeshStandardMaterial({ map: cTex, emissiveMap: cTex, emissive: 0xffffff, emissiveIntensity: 0.45 });
      const cIm = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 0.85, 0.12), cMat, chevList.length);
      chevList.forEach((c, idx) => {
        Q4.setFromAxisAngle(Yax, c.yaw);
        V4.set(c.x, c.y, c.z);
        S4.set(1, 1, 1);
        M4.compose(V4, Q4, S4);
        cIm.setMatrixAt(idx, M4);
      });
      envGroup.add(cIm);
    }
  }

  // New Maritime Oval PA (海ほたる・オーバルPA): Central Island, Observation Deck, Curved Stalls & Parked Cars
  if (SHUTO_MAP._ovalPa && shutoRoadObj.nodes.oval_pa && shutoRoadObj.nodes.oval_pa.length > 20) {
    const op = SHUTO_MAP._ovalPa;
    const ovNd = shutoRoadObj.nodes.oval_pa;
    const cyO = Math.cos(op.yaw), syO = Math.sin(op.yaw);
    // Central island platform inside the oval loop
    const islShape = new THREE.Shape();
    const islRx = Math.max(20, op.rx - op.w * 0.5 - 2.0), islRz = Math.max(15, op.rz - op.w * 0.5 - 2.0);
    for (let k = 0; k < 48; k++) {
      const th = (k / 48) * Math.PI * 2;
      const px = Math.cos(th) * islRx, pz = Math.sin(th) * islRz;
      if (k === 0) islShape.moveTo(px, pz); else islShape.lineTo(px, pz);
    }
    islShape.closePath();
    const islGeo = new THREE.ExtrudeGeometry(islShape, { depth: 7.2, bevelEnabled: false });
    const islMesh = new THREE.Mesh(islGeo, new THREE.MeshLambertMaterial({ color: 0x2b323c }));
    islMesh.rotation.x = Math.PI * 0.5;
    islMesh.rotation.z = -op.yaw;
    islMesh.position.set(op.cx, op.y + 0.05, op.cz);
    envGroup.add(islMesh);

    // Central 24H Sea Cafe + Observation Tower
    const cafeMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
    const cafeWinMat = new THREE.MeshBasicMaterial({ color: 0xffe4b5 });
    const cafeBody = new THREE.Mesh(new THREE.BoxGeometry(44, 8.5, 22), cafeMat);
    cafeBody.position.set(op.cx, op.y + 4.25, op.cz);
    cafeBody.rotation.y = op.yaw;
    const cafeWin = new THREE.Mesh(new THREE.BoxGeometry(40, 3.2, 22.3), cafeWinMat);
    cafeWin.position.set(op.cx, op.y + 4.4, op.cz);
    cafeWin.rotation.y = op.yaw;
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 5.2, 34, 12), new THREE.MeshLambertMaterial({ color: 0x475569 }));
    tower.position.set(op.cx, op.y + 17.0, op.cz);
    const towerCap = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 6.2, 4.0, 12), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    towerCap.position.set(op.cx, op.y + 34.5, op.cz);
    envGroup.add(cafeBody, cafeWin, tower, towerCap);
    SHUTO_MAP._extraBoxColliders = SHUTO_MAP._extraBoxColliders || [];
    SHUTO_MAP._extraBoxColliders.push({ x: op.cx, z: op.cz, y: op.y, yaw: op.yaw, hw: islRx * 0.88, hl: islRz * 0.88 });

    // Curved parking stalls & 6 parked cars along outer apron of Oval PA
    const ovTemplates = [
      { grp: r33Group, hw: 0.94, hl: 2.34 },
      { grp: jdmGroup, hw: 0.92, hl: 2.18 },
      { grp: coupeGroup, hw: 0.89, hl: 2.12 },
      { grp: hatchGroup, hw: 0.87, hl: 2.02 },
      { grp: crownGroup, hw: 0.90, hl: 2.40 }
    ].filter(t => t.grp);
    const stallMarkMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const stallGeo = new THREE.PlaneGeometry(0.16, 4.8);
    const ovStallIndices = [70, 76, 82, 88, 94, 100, 195, 201, 207, 213, 219, 225];
    ovStallIndices.forEach((oi, idx) => {
      const nd = ovNd[oi % ovNd.length];
      if (!nd) return;
      const yawS = Math.atan2(nd.tx, nd.tz);
      const sx = nd.x + nd.nx * 5.8, sz = nd.z + nd.nz * 5.8;
      const lineM = new THREE.Mesh(stallGeo, stallMarkMat);
      lineM.rotation.order = 'YXZ';
      lineM.rotation.set(-Math.PI * 0.5, yawS, 0);
      lineM.position.set(sx, nd.y + 0.06, sz);
      envGroup.add(lineM);
      if (idx % 2 === 0 && ovTemplates.length > 0) {
        const tmpl = ovTemplates[(idx >> 1) % ovTemplates.length];
        const mc = tmpl.grp.clone();
        mc.visible = true;
        mc.position.set(nd.x + nd.nx * 6.5, nd.y, nd.z + nd.nz * 6.5);
        mc.rotation.set(0, yawS, 0);
        envGroup.add(mc);
        SHUTO_MAP._extraBoxColliders.push({ x: mc.position.x, z: mc.position.z, y: nd.y, yaw: yawS, hw: tmpl.hw, hl: tmpl.hl });
      }
    });
  }

  // Parked Meet Cars inside ウモウPA parking bays (with OBB colliders, clear of aisles & exit funnel)
  {
    const paNdMeet = shutoRoadObj.nodes.pa || [];
    const meetTemplates = [
      { grp: r33Group,    hw: 0.94, hl: 2.34 },
      { grp: jdmGroup,    hw: 0.92, hl: 2.18 },
      { grp: coupeGroup,  hw: 0.89, hl: 2.12 },
      { grp: hatchGroup,  hw: 0.87, hl: 2.02 },
      { grp: crownGroup,  hw: 0.90, hl: 2.40 }
    ].filter(t => t.grp);
    if (paNdMeet.length > 250 && meetTemplates.length > 0 && SHUTO_MAP._paLayout) {
      SHUTO_MAP._extraBoxColliders = SHUTO_MAP._extraBoxColliders || [];
      const paLay = SHUTO_MAP._paLayout;
      paLay.carIds.forEach((id, idx) => {
        const sp = paLay.byId[id]; if (!sp) return;
        const tmpl = meetTemplates[idx % meetTemplates.length];
        const mc = tmpl.grp.clone();
        mc.visible = true;
        mc.position.set(sp.x, sp.y, sp.z);
        mc.rotation.set(0, sp.yaw, 0);
        envGroup.add(mc);
        SHUTO_MAP._extraBoxColliders.push({ x: sp.x, z: sp.z, y: sp.y, yaw: sp.yaw, hw: tmpl.hw, hl: tmpl.hl });
      });
    }
  }

  // Freeze all static meshes so matrixWorld is never recomputed per frame!
  freezeStaticGroup(shutoRoadObj.group);
  freezeStaticGroup(envGroup);
  freezeStaticGroup(nightOnlyGroup);

  const trPoolTemplates = [
    { id: 0, grp: jdmGroup,    hw: 0.92, hl: 2.18 },
    { id: 1, grp: coupeGroup,  hw: 0.89, hl: 2.12 },
    { id: 2, grp: crownGroup,  hw: 0.90, hl: 2.40 },
    { id: 3, grp: hatchGroup,  hw: 0.87, hl: 2.02 },
    { id: 4, grp: wagonrGroup, hw: 0.80, hl: 1.72 },
    { id: 5, grp: r33Group,    hw: 0.94, hl: 2.34 },
  ].filter(t => t.grp);

  const shutoTrafficPool = [[], [], [], [], [], []];
  const pg = new THREE.Group();
  shutoWorldGroup.add(pg);
  shutoWorldGroup.userData.trafficPoolGroup = pg;

  const trCarPalette = [
    0xe2e8f0, 0x1d4ed8, 0xb91c1c, 0x1f2937, 0xd97706, 0x2d183d,
    0x15803d, 0x64748b, 0xeab308, 0x0f766e, 0x991b1b, 0x94a3b8
  ];
  trPoolTemplates.forEach((tmpl, ti) => {
    for (let c = 0; c < 9; c++) {
      const col = trCarPalette[(ti * 5 + c * 2) % trCarPalette.length];
      const rig = buildTrafficCarRig(tmpl, col);
      pg.add(rig.mesh);
      shutoTrafficPool[ti].push(rig);
    }
  });
  shutoWorldGroup.userData.trafficPool = shutoTrafficPool;

  const N = shutoNodes.length;
  const mPerNode = 12000 / Math.max(1, N);
  // Left-hand traffic (Japan): -3.5 = left cruising, 0.0 = center, +3.5 = right passing
  const lanes = [-3.5, 0.0, 3.5];
  const laneSpeeds = [85 / 3.6, 112 / 3.6, 148 / 3.6];
  const CAR_CNT = 72;

  let tSeed = 7719;
  const tRand = () => { tSeed = (tSeed * 16807) % 2147483647; return (tSeed - 1) / 2147483646; };

  let curF = 16.0;
  for (let k = 0; k < CAR_CNT; k++) {
    const tmplIdx = (k + 1) % trPoolTemplates.length;
    const lIdx = k % 3;
    const gapM = (k % 3 === 0) ? (14 + tRand() * 14) : (26 + tRand() * 44);
    curF = (curF + gapM / mPerNode) % N;
    const bSpd = laneSpeeds[lIdx] + (tRand() - 0.5) * 4.0;
    shutoTrafficCars.push({
      _cIdx: (k * 7 + lIdx * 3) % 12,
      tmplIdx,
      hw: trPoolTemplates[tmplIdx].hw,
      hl: trPoolTemplates[tmplIdx].hl,
      nodeF: curF,
      laneOff: lanes[lIdx],
      targetLaneOff: lanes[lIdx],
      laneCooldown: tRand() * 5.0,
      baseSpeed: bSpd,
      speedMps: bSpd,
      hitTimer: 0, hitLat: 0, hitYaw: 0, hitLatVel: 0,
      seg: 'main',
      wantsWangan: (k % 3 === 0)
    }
  );
  }
// Additional traffic on new dual-carriageway corridors (East Loop, Yokohane, Central C1 2-lane)
  ['main_in', 'wangan', 'wangan_in', 'east_out', 'east_in', 'yokohane_out', 'yokohane_in', 'c1_link_out', 'c1_link_in'].forEach((sid, sIdx) => {
    const arrS = shutoRoadObj.nodes[sid] || [];
    if (arrS.length < 60) return;
    const is2L = (sid.indexOf('c1_link') === 0);
    const sLanes = is2L ? [-2.1, 2.1] : [-3.5, 0.0, 3.5];
    const cntS = (sid === 'main_in') ? 36 : ((sid === 'wangan' || sid === 'wangan_in') ? 12 : 6);
    for (let k = 0; k < cntS; k++) {
      const tmplIdx = (k + sIdx) % trPoolTemplates.length;
      const lIdx = k % sLanes.length;
      const nodeF = 30 + (k / cntS) * Math.max(10, arrS.length - 60);
      const bSpd = (is2L ? (lIdx === 0 ? 82 / 3.6 : 122 / 3.6) : laneSpeeds[lIdx % 3]) + (tRand() - 0.5) * 3.0;
      shutoTrafficCars.push({
        _cIdx: (k * 5 + sIdx * 3) % 12,
        seg: sid,
        tmplIdx,
        hw: trPoolTemplates[tmplIdx].hw,
        hl: trPoolTemplates[tmplIdx].hl,
        nodeF,
        laneOff: sLanes[lIdx],
        targetLaneOff: sLanes[lIdx],
        baseSpeed: bSpd,
        speedMps: bSpd,
        laneCooldown: tRand() * 4.0,
        hitTimer: 0, hitLat: 0, hitLatVel: 0, hitYaw: 0,
        blinkerDir: 0, lcActive: false, lcT: 0, lcPreDelay: 0, brkLightTimer: 0,
        wantsWangan: (sid === 'main_in' && (k % 3 === 0))
      });
    }
  });
}

