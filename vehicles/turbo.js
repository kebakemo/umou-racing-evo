'use strict';
let jdmPaintMatRef = null, keiPaintMatRef = null, r33PaintMatRef = null;
const jdmWheels = { fl: null, fr: null, rl: null, rr: null };
let jdmBrakeMat = null;

function buildJdmCoupe() {
  // ============================================================
  // JDM DRIFT COUPE — Millimeter-Scale Part-by-Part Assembly (1 unit = 1000mm)
  // Overall: L 4380mm x W 1880mm x H 1265mm | WB 2580mm (F +1240, R -1340)
  // ============================================================
  const paintMat = jdmPaintMatRef = (typeof THREE.MeshPhysicalMaterial === 'function')
    ? new THREE.MeshPhysicalMaterial({ color: 0xe66418, roughness: 0.16, metalness: 0.78, reflectivity: 1.0, clearcoat: 1.0, clearcoatRoughness: 0.035, normalMap: AUTO_PART_TEX.flakeNormalTex, normalScale: new THREE.Vector2(0.14, 0.14), clearcoatNormalMap: AUTO_PART_TEX.orangePeelNormalTex, clearcoatNormalScale: new THREE.Vector2(0.08, 0.08), envMapIntensity: 1.35 })
    : new THREE.MeshStandardMaterial({ color: 0xe66418, roughness: 0.15, metalness: 0.78 });
  const carbonMat = new THREE.MeshStandardMaterial({ map: AUTO_PART_TEX.carbonTex, bumpMap: AUTO_PART_TEX.carbonTex, bumpScale: 0.004, roughness: 0.26, metalness: 0.38, envMapIntensity: 1.1 });

  function createIntercoolerTex() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, 0, 256, 64);
    for (let y = 0; y < 64; y += 4) {
      ctx.fillStyle = (y % 8 === 0) ? '#e2e8f0' : '#475569';
      ctx.fillRect(0, y, 256, 2);
    }
    for (let x = 16; x < 256; x += 24) {
      ctx.fillStyle = 'rgba(15,23,42,0.22)';
      ctx.fillRect(x, 0, 2, 64);
    }
    return new THREE.CanvasTexture(c);
  }
  const icCoreMat = new THREE.MeshStandardMaterial({ map: createIntercoolerTex(), metalness: 0.85, roughness: 0.28 });
  const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x1a2230, roughness: 0.62, metalness: 0.22, envMapIntensity: 0.65 });
  const seamMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.9 });
  const aluMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.24, metalness: 0.88 });
  const tiTipMat = new THREE.MeshStandardMaterial({ map: AUTO_PART_TEX.tiTex, roughness: 0.16, metalness: 0.92, envMapIntensity: 1.45 });
  const towMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3, metalness: 0.65 });
  const glassMat = (typeof THREE.MeshPhysicalMaterial === 'function')
    ? new THREE.MeshPhysicalMaterial({ color: 0x040508, roughness: 0.03, metalness: 0.02, clearcoat: 1.0, clearcoatRoughness: 0.02, reflectivity: 0.55, envMapIntensity: 0.28, side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({ color: 0x05070c, roughness: 0.05, metalness: 0.35, side: THREE.DoubleSide });
  const hlLensMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.04, metalness: 0.45, transparent: true, opacity: 0.28 });
  jdmGroup.userData.paintMat = paintMat;
  const cageMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28, metalness: 0.52 });
  const plateMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const plateTextMat = new THREE.MeshBasicMaterial({ color: 0x166534 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  const amberMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const revLightMat = new THREE.MeshStandardMaterial({ map: AUTO_PART_TEX.flutedLensTex, bumpMap: AUTO_PART_TEX.flutedLensTex, bumpScale: 0.002, color: 0xd8dee6, roughness: 0.08, metalness: 0.15, envMapIntensity: 1.5 });
  jdmBrakeMat = (typeof THREE.MeshPhysicalMaterial === 'function')
    ? new THREE.MeshPhysicalMaterial({ map: AUTO_PART_TEX.flutedLensTex, bumpMap: AUTO_PART_TEX.flutedLensTex, bumpScale: 0.002, color: 0x8a1016, emissive: 0xff1a1a, emissiveIntensity: 0.16, roughness: 0.08, metalness: 0.12, clearcoat: 1.0, clearcoatRoughness: 0.03, envMapIntensity: 1.75 })
    : new THREE.MeshStandardMaterial({ color: 0x7a0d12, emissive: 0xff1616, emissiveIntensity: 0.08, roughness: 0.10, metalness: 0.15 });

  // [Part 1] Sculpted Body Shell with Semicircular Wheelhouse Cutouts (F R420mm, R R410mm)
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-2.140, 0.260);
  bodyShape.lineTo(-1.750, 0.260);
  bodyShape.absarc(-1.340, 0.340, 0.410, Math.PI, 0, true);
  bodyShape.lineTo(-0.930, 0.240);
  bodyShape.lineTo(0.820, 0.240);
  bodyShape.absarc(1.240, 0.340, 0.420, Math.PI, 0, true);
  bodyShape.lineTo(1.660, 0.240);
  bodyShape.lineTo(2.130, 0.240);
  bodyShape.lineTo(2.225, 0.360); // Rounded lower bumper chin
  bodyShape.lineTo(2.195, 0.495); // Slanted bumper face
  bodyShape.lineTo(2.060, 0.565); // Sleek low nose leading edge
  bodyShape.lineTo(1.420, 0.735); // Long sculpted hood slope
  bodyShape.lineTo(0.840, 0.795);
  bodyShape.lineTo(-1.350, 0.820);
  bodyShape.lineTo(-2.075, 0.860); // Ducktail trunk lip
  bodyShape.lineTo(-2.185, 0.665);
  bodyShape.lineTo(-2.165, 0.340);
  bodyShape.closePath();
  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, { depth: 1.780, bevelEnabled: true, bevelThickness: 0.048, bevelSize: 0.038, bevelSegments: 3 });
  const lower = new THREE.Mesh(bodyGeo, paintMat);
  lower.rotation.y = -Math.PI / 2;
  lower.position.x = 0.890;
  lower.castShadow = true;
  lower.receiveShadow = true;
  jdmGroup.add(lower);

  // [Part 2] JDM Drift Coupe Front Bumper, Deep-Framed Intercooler Mouth, Side Intakes, Splitter & Tow Hook
  const grilleFrame = new THREE.Mesh(new THREE.BoxGeometry(1.180, 0.215, 0.036), darkTrimMat);
  grilleFrame.position.set(0, 0.348, 2.246);
  const icBack = new THREE.Mesh(new THREE.BoxGeometry(1.120, 0.185, 0.024), seamMat);
  icBack.position.set(0, 0.348, 2.256);
  const icCore = new THREE.Mesh(new THREE.BoxGeometry(0.900, 0.160, 0.022), icCoreMat);
  icCore.position.set(0, 0.348, 2.264);
  jdmGroup.add(grilleFrame, icBack, icCore);
  [-0.475, 0.475].forEach(px => {
    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.162, 0.028), aluMat);
    tank.position.set(px, 0.348, 2.263);
    jdmGroup.add(tank);
  });
  [-0.750, 0.750].forEach(sx => {
    const sideIntake = new THREE.Mesh(new THREE.BoxGeometry(0.260, 0.165, 0.034), darkTrimMat);
    sideIntake.position.set(sx, 0.348, 2.244);
    jdmGroup.add(sideIntake);
  });
  // Carbon Front Splitter (1940x35x360mm) + Support Rods + Tow Hook
  const lip = new THREE.Mesh(new THREE.BoxGeometry(1.940, 0.035, 0.360), carbonMat);
  lip.position.set(0, 0.210, 2.135);
  jdmGroup.add(lip);
  [-0.420, 0.420].forEach(rx => {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.165, 6), aluMat);
    rod.position.set(rx, 0.295, 2.250);
    rod.rotation.x = 0.22;
    jdmGroup.add(rod);
  });
  const towHook = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.010, 6, 12), towMat);
  towHook.rotation.x = Math.PI / 2;
  towHook.position.set(-0.620, 0.245, 2.275);
  jdmGroup.add(towHook);

  // [Part 3] Bold Parallel Rectangular JDM Coupe 3D Headlights + Flush Clear Glass Cover (Zero Textures)
  const hlInnerBlackMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.28, metalness: 0.70, envMapIntensity: 1.4, side: THREE.DoubleSide });
  const hlChromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.08, metalness: 0.96, envMapIntensity: 2.0, side: THREE.DoubleSide });
  const hlProjGlassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.04, metalness: 0.90, envMapIntensity: 2.0 });
  const hlDrlMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0xbae6fd, emissiveIntensity: 1.4, roughness: 0.12 });
  const hlMutedAmberMat = new THREE.MeshStandardMaterial({ color: 0xd97706, emissive: 0xb45309, emissiveIntensity: 0.40, roughness: 0.18, metalness: 0.22 });
  const hlGlassCoverMat = (typeof THREE.MeshPhysicalMaterial === 'function')
    ? new THREE.MeshPhysicalMaterial({ color: 0xdbeafe, roughness: 0.02, metalness: 0.10, transparent: true, opacity: 0.26, clearcoat: 1.0, clearcoatRoughness: 0.02, envMapIntensity: 2.1, depthWrite: false, side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.04, metalness: 0.65, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide });

  function evalJdmHL(sideSign, t, s, depthOffset) {
    // Tall, bold parallel rectangle (y = 0.465..0.602, ~13.7cm tall) wrapping smoothly at fender corner
    const smoothStep = (a, b, x) => {
      const k = Math.max(0, Math.min(1, (x - a) / (b - a)));
      return k * k * (3 - 2 * k);
    };
    const wrap = smoothStep(0.76, 0.98, t);
    const uFront = Math.min(1, t / 0.82);
    const uSide = Math.max(0, (t - 0.76) / 0.24);

    const yBot = 0.465;
    const yTop = 0.602;
    const y = yBot + (yTop - yBot) * s;

    // Smoothly follow bodyShape nose curve: (2.202,0.465)->(2.195,0.495)->(2.060,0.565)->(1.94,0.602) + 0.038 bevel
    let zFront;
    if (s < 0.28) {
      const k = s / 0.28;
      zFront = 2.240 - k * 0.007;
    } else if (s < 0.78) {
      const k = (s - 0.28) / 0.50;
      zFront = 2.233 - k * 0.130;
    } else {
      const k = (s - 0.78) / 0.22;
      zFront = 2.103 - k * 0.115;
    }
    const zSide = zFront - uSide * 0.110;
    const zBase = zFront * (1 - wrap) + zSide * wrap;

    const xFront = 0.400 + uFront * (0.895 - 0.400);
    const xSide = 0.905;
    const x = (xFront * (1 - wrap) + xSide * wrap) * sideSign;

    const nx = sideSign * wrap * 0.90;
    const ny = (0.35 + 0.45 * s) * (1 - wrap);
    const nz = (0.94 - 0.35 * s) * (1 - wrap * 0.75);
    const len = Math.hypot(nx, ny, nz) || 1;
    return [
      x + (nx / len) * depthOffset,
      y + (ny / len) * depthOffset,
      zBase + (nz / len) * depthOffset
    ];
  }

  function buildJdmHlLoft(sideSign, t0, t1, s0, s1, depthOffset, mat, nt = 24, ns = 12) {
    const pos = [], idx = [];
    for (let it = 0; it <= nt; it++) {
      const t = t0 + (it / nt) * (t1 - t0);
      for (let is = 0; is <= ns; is++) {
        const s = s0 + (is / ns) * (s1 - s0);
        const p = evalJdmHL(sideSign, t, s, depthOffset);
        pos.push(p[0], p[1], p[2]);
      }
    }
    const st = ns + 1;
    for (let it = 0; it < nt; it++) {
      for (let is = 0; is < ns; is++) {
        const a = it * st + is, b = a + 1, c = a + st, d = c + 1;
        if (sideSign > 0) idx.push(a, d, b, a, c, d);
        else idx.push(a, b, d, a, d, c);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return new THREE.Mesh(g, mat);
  }

  [-1, 1].forEach(sideSign => {
    // 1. Dark OEM Housing Bucket + Perimeter Gasket
    jdmGroup.add(buildJdmHlLoft(sideSign, 0.0, 1.0, -0.03, 1.03, 0.002, darkTrimMat, 24, 10));
    jdmGroup.add(buildJdmHlLoft(sideSign, 0.04, 0.96, 0.06, 0.94, 0.004, hlInnerBlackMat, 20, 8));

    // 2. Inner High-Beam Chrome Reflector Dish + Bulb Cap (t = 0.24)
    const pHi = evalJdmHL(sideSign, 0.24, 0.50, 0.007);
    const hiDish = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.025, 0.024, 20), hlChromeMat);
    hiDish.rotation.x = Math.PI / 2 - 0.42;
    hiDish.position.set(pHi[0], pHi[1], pHi[2]);
    const hiCap = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 12), hlChromeMat);
    hiCap.position.set(pHi[0], pHi[1] + 0.003, pHi[2] + 0.008);
    jdmGroup.add(hiDish, hiCap);

    // 3. Outer Low-Beam Projector Shroud + Smoked-Blue HID Dome (t = 0.54)
    const pLo = evalJdmHL(sideSign, 0.54, 0.50, 0.008);
    const loShroud = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.040, 0.024, 22), hlChromeMat);
    loShroud.rotation.x = Math.PI / 2 - 0.42;
    loShroud.position.set(pLo[0], pLo[1], pLo[2]);
    const loMask = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.026, 18), hlInnerBlackMat);
    loMask.rotation.x = Math.PI / 2 - 0.42;
    loMask.position.set(pLo[0], pLo[1], pLo[2] + 0.002);
    const loDome = new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 14), hlProjGlassMat);
    loDome.position.set(pLo[0], pLo[1] + 0.003, pLo[2] + 0.009);
    jdmGroup.add(loShroud, loMask, loDome);

    // 4. Outer Corner Amber Turn-Signal Reflector + Lower LED DRL Bar
    const pAmb = evalJdmHL(sideSign, 0.82, 0.50, 0.008);
    const ambBulb = new THREE.Mesh(new THREE.SphereGeometry(0.020, 12, 10), hlMutedAmberMat);
    ambBulb.position.set(pAmb[0], pAmb[1], pAmb[2]);
    jdmGroup.add(ambBulb);
    jdmGroup.add(buildJdmHlLoft(sideSign, 0.05, 0.88, 0.07, 0.14, 0.009, hlDrlMat, 16, 2));

    // 5. ONE Unified Glossy Clear Glass Cover flush over the entire housing!
    jdmGroup.add(buildJdmHlLoft(sideSign, 0.0, 1.0, 0.0, 1.0, 0.020, hlGlassCoverMat, 26, 12));
  });

  // [Part 4] Vented Carbon Hood Duct (aligned to exact 0.179 rad hood slope) & Hood Pins (Ø32mm)
  const hoodVent = new THREE.Mesh(new THREE.BoxGeometry(0.820, 0.026, 0.480), carbonMat);
  hoodVent.position.set(0, 0.772, 1.460);
  hoodVent.rotation.x = 0.255;
  jdmGroup.add(hoodVent);
  [-0.210, 0.0, 0.210].forEach(lx => {
    const louver = new THREE.Mesh(new THREE.BoxGeometry(0.170, 0.016, 0.055), darkTrimMat);
    louver.position.set(lx, 0.788, 1.460);
    louver.rotation.x = 0.42;
    jdmGroup.add(louver);
  });
  [-0.480, 0.480].forEach(px => {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.012, 10), aluMat);
    pin.position.set(px, 0.695, 1.880);
    jdmGroup.add(pin);
  });

  // [Part 5] Door Seams, Flush Door Handles, Fuel Lid, Side Skirts + Rear Fin & Canards
  [-0.930, 0.930].forEach(sx => {
    // Door cut lines (6mm recessed line) & flush handle (160x28x20mm)
    const doorRear = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.520, 0.012), seamMat);
    doorRear.position.set(sx, 0.530, -0.580);
    const doorFront = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.520, 0.012), seamMat);
    doorFront.position.set(sx, 0.530, 0.680);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.028, 0.160), darkTrimMat);
    handle.position.set(sx, 0.685, -0.340);
    // Carbon Canard & Side Skirt + Rear Aero Fin
    const canard = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.014, 0.280), carbonMat);
    canard.position.set(sx * 1.02, 0.345, 2.020);
    canard.rotation.z = sx > 0 ? -0.24 : 0.24;
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.120, 0.055, 1.720), carbonMat);
    skirt.position.set(sx * 0.99, 0.235, -0.055);
    const skirtFin = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.120, 0.220), carbonMat);
    skirtFin.position.set(sx * 1.04, 0.290, -0.800);
    // Aero Side Mirrors (Stalk + Housing + Mirror)
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.080, 0.028, 0.038), carbonMat);
    stalk.position.set(sx * 0.87, 0.840, 0.560);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.085, 0.110), carbonMat);
    mirror.position.set(sx * 0.94, 0.875, 0.550);
    jdmGroup.add(doorRear, doorFront, handle, canard, skirt, skirtFin, stalk, mirror);
  });
  // Fuel Filler Lid on Left Rear Quarter (Ø145mm)
  const fuelLid = new THREE.Mesh(new THREE.CylinderGeometry(0.0725, 0.0725, 0.012, 16), seamMat);
  fuelLid.rotation.z = Math.PI / 2;
  fuelLid.position.set(0.930, 0.700, -1.560);
  jdmGroup.add(fuelLid);

  // [Part 6] Widebody Riveted Overfenders & Dark Inner Fender Liners
  [
    [0.880, 1.240, 0.420], [-0.880, 1.240, 0.420],
    [0.890, -1.340, 0.410], [-0.890, -1.340, 0.410]
  ].forEach(([fx, fz, rad]) => {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(rad - 0.015, 0.052, 8, 18, Math.PI), paintMat);
    const jTub = new THREE.Mesh(new THREE.CylinderGeometry(rad - 0.02, rad - 0.02, 0.28, 16, 1, true, 0, Math.PI), darkTrimMat);
    jTub.rotation.z = Math.PI / 2; jTub.position.set(Math.sign(fx) * 0.74, 0.33, fz);
    const jWall = new THREE.Mesh(new THREE.CircleGeometry(rad - 0.02, 14, 0, Math.PI), darkTrimMat);
    jWall.rotation.y = fx > 0 ? Math.PI / 2 : -Math.PI / 2; jWall.position.set(Math.sign(fx) * 0.60, 0.33, fz);
    jdmGroup.add(jTub, jWall);
    arch.rotation.y = Math.PI / 2;
    arch.position.set(fx, 0.335, fz);
    jdmGroup.add(arch);
  });
  [
    [0.640, 1.240], [-0.640, 1.240],
    [0.640, -1.340], [-0.640, -1.340]
  ].forEach(([lx, lz]) => {
    const liner = new THREE.Mesh(new THREE.CylinderGeometry(0.400, 0.400, 0.360, 16, 1, false, 0, Math.PI), darkTrimMat);
    liner.rotation.z = Math.PI / 2;
    liner.rotation.x = Math.PI / 2;
    liner.position.set(lx, 0.350, lz);
    jdmGroup.add(liner);
  });

  // [Part 7] Tumblehome Cabin, Wipers, Bucket Seats, 4-Point Roll Cage & Steering Wheel
  const cabShape = new THREE.Shape();
  cabShape.moveTo(-1.460, 0.780);
  cabShape.lineTo(0.880, 0.760);
  cabShape.lineTo(0.280, 1.220);
  cabShape.lineTo(-0.580, 1.230);
  cabShape.closePath();
  const cabGeo = new THREE.ExtrudeGeometry(cabShape, { depth: 1.180, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.020, bevelSegments: 3 });
  const cabPos = cabGeo.attributes.position;
  for (let vi = 0; vi < cabPos.count; vi++) {
    const vy = cabPos.getY(vi);
    if (vy > 0.95) {
      const t = (vy - 0.95) / 0.30;
      const vz = cabPos.getZ(vi) - 0.59;
      cabPos.setZ(vi, 0.59 + vz * (1.0 - 0.14 * Math.min(1, t)));
    }
  }
  cabGeo.computeVertexNormals();
  const cabin = new THREE.Mesh(cabGeo, glassMat);
  cabin.rotation.y = -Math.PI / 2;
  cabin.position.x = 0.590;
  jdmGroup.add(cabin);

  // Flush Tapered Roof Cap + Painted A-Pillars & C-Pillars (proud of glass, zero poke-through)
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.180, 0.046, 0.900), paintMat);
  roofCap.position.set(0, 1.242, -0.150);
  roofCap.castShadow = true;
  jdmGroup.add(roofCap);
  [-0.585, 0.585].forEach(px => {
    const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.056, 0.770), paintMat);
    aPillar.position.set(px * 1.02, 1.016, 0.585);
    aPillar.rotation.x = 0.67;
    aPillar.rotation.z = px > 0 ? 0.16 : -0.16;
    const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.060, 1.030), paintMat);
    cPillar.position.set(px * 1.03, 1.022, -1.015);
    cPillar.rotation.x = -0.46;
    cPillar.rotation.z = px > 0 ? 0.16 : -0.16;
    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.440, 0.068), darkTrimMat);
    bPillar.position.set(px * 1.05, 1.005, -0.260);
    bPillar.rotation.z = px > 0 ? 0.16 : -0.16;
    jdmGroup.add(aPillar, bPillar, cPillar);
  });
  // Interior Dashboard & Center Console
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.280, 0.240, 0.340), darkTrimMat);
  dash.position.set(0, 0.780, 0.560);
  jdmGroup.add(dash);

  // Windshield Wipers (480mm blades)
  [-0.320, 0.220].forEach(wx => {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.480, 0.015, 0.022), darkTrimMat);
    wiper.position.set(wx, 0.825, 0.870);
    wiper.rotation.y = 0.18;
    jdmGroup.add(wiper);
  });

  // Interior: 2 Bucket Seats, 4-Point Roll Cage (Ø45mm) + Diagonal Bar, Steering Wheel
  [-0.360, 0.360].forEach(sx => {
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.420, 0.560, 0.140), darkTrimMat);
    seatBack.position.set(sx, 0.780, -0.260);
    seatBack.rotation.x = -0.22;
    const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.420, 0.120, 0.400), darkTrimMat);
    seatBase.position.set(sx, 0.520, -0.080);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.540, 8), cageMat);
    bar.position.set(sx * 1.22, 0.890, -0.540);
    jdmGroup.add(seatBack, seatBase, bar);
  });
  const crossBar = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.880, 8), cageMat);
  crossBar.rotation.z = Math.PI / 2;
  crossBar.position.set(0, 1.130, -0.540);
  const diagBar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.920, 8), cageMat);
  diagBar.rotation.z = Math.PI / 3.0;
  diagBar.position.set(0, 0.920, -0.540);
  const intWheel = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.020, 6, 14), darkTrimMat);
  intWheel.position.set(-0.360, 0.860, 0.340);
  intWheel.rotation.x = 0.32;
  jdmGroup.add(crossBar, diagBar, intWheel);

  // [Part 8] Rear Taillights, License Plate (330x165mm), 4-Fin Diffuser & Burnt-Titanium Twin Exhaust
  [-0.650, 0.650].forEach(lx => {
    const tlHousing = new THREE.Mesh(new THREE.BoxGeometry(0.500, 0.150, 0.060), darkTrimMat);
    tlHousing.position.set(lx, 0.640, -2.210);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.400, 0.075, 0.040), jdmBrakeMat);
    tl.position.set(lx, 0.650, -2.238);
    const revL = new THREE.Mesh(new THREE.BoxGeometry(0.120, 0.038, 0.040), revLightMat);
    revL.position.set(lx - Math.sign(lx) * 0.140, 0.595, -2.238);
    jdmGroup.add(tlHousing, tl, revL);
  });
  const rPlate = new THREE.Mesh(new THREE.BoxGeometry(0.330, 0.165, 0.015), plateMat);
  rPlate.position.set(0, 0.520, -2.228);
  const rPlateLine = new THREE.Mesh(new THREE.BoxGeometry(0.240, 0.045, 0.018), plateTextMat);
  rPlateLine.position.set(0, 0.505, -2.232);
  const rearDiff = new THREE.Mesh(new THREE.BoxGeometry(1.480, 0.140, 0.140), carbonMat);
  rearDiff.position.set(0, 0.255, -2.155);
  jdmGroup.add(rPlate, rPlateLine, rearDiff);
  [-0.480, -0.160, 0.160, 0.480].forEach(fx => {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.140, 0.220), carbonMat);
    fin.position.set(fx, 0.240, -2.160);
    jdmGroup.add(fin);
  });
  [-0.450, -0.580].forEach(ex => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.050, 0.280, 12), tiTipMat);
    pipe.rotation.x = Math.PI / 2 - 0.14;
    pipe.position.set(ex, 0.250, -2.215);
    const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.040, 0.040, 10), seamMat);
    bore.rotation.x = Math.PI / 2 - 0.14;
    bore.position.set(ex, 0.270, -2.345);
    jdmGroup.add(pipe, bore);
  });

  // [Part 9] Swan-Neck Carbon GT Wing (1900mm wide, 310mm chord)
  const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(1.900, 0.042, 0.310), carbonMat);
  wingBlade.position.set(0, 1.225, -2.040);
  wingBlade.rotation.x = 0.14;
  wingBlade.castShadow = true;
  jdmGroup.add(wingBlade);
  [-0.950, 0.950].forEach(ex => {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.220, 0.380), carbonMat);
    plate.position.set(ex, 1.205, -2.040);
    jdmGroup.add(plate);
  });
  [-0.480, 0.480].forEach(wx => {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.420, 0.150), aluMat);
    strut.position.set(wx, 1.020, -1.960);
    strut.rotation.x = -0.18;
    jdmGroup.add(strut);
  });

  // [Part 10] TE37-Style 6-Spoke Deep-Dish Wheels (Ø660mm x 265mm) + Ø355mm Rotors & 6-Pot Calipers
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
  const barrelMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.92, roughness: 0.14, side: THREE.DoubleSide });
  const spokeMat = new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.78, roughness: 0.25 });
  const rotorMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.86, roughness: 0.34 });
  const calMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.28, metalness: 0.42 });

  const jdmTireProfile = [
    new THREE.Vector2(0.215, -0.130),
    new THREE.Vector2(0.315, -0.132),
    new THREE.Vector2(0.330, -0.100),
    new THREE.Vector2(0.330,  0.100),
    new THREE.Vector2(0.315,  0.132),
    new THREE.Vector2(0.215,  0.130),
    new THREE.Vector2(0.215, -0.130)
  ];
  const jdmTireGeo = new THREE.LatheGeometry(jdmTireProfile, 26);

  function makeWheel(x, z, isLeft) {
    const pivot = new THREE.Group();
    pivot.name = 'aiWheel_' + (z >= 0 ? 'F' : 'R') + (isLeft ? 'L' : 'R');
    pivot.position.set(x, 0.330, z);

    // Stationary Red Brembo Caliper visible behind spokes
    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.135, 0.085), calMat);
    caliper.position.set(isLeft ? 0.025 : -0.025, 0.065, -0.115);
    pivot.add(caliper);

    const spin = new THREE.Group();
    spin.name = 'aiWheelSpin';
    const tire = new THREE.Mesh(jdmTireGeo, tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;

    // Open-ended Deep-Dish Polished Barrel + Dark Inner Backing
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.222, 0.222, 0.250, 22, 1, true), barrelMat);
    barrel.rotation.z = Math.PI / 2;
    const innerBack = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.215, 0.020, 18), tireMat);
    innerBack.rotation.z = Math.PI / 2;
    innerBack.position.x = isLeft ? -0.060 : 0.060;
    const wRotorMat = rotorMat.clone();
    pivot.userData.rotorMat = wRotorMat;
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.028, 18), wRotorMat);
    rotor.rotation.z = Math.PI / 2;
    rotor.position.x = isLeft ? 0.020 : -0.020;
    spin.add(tire, barrel, innerBack, rotor);

    // Recessed 6 TE37 Bronze Spokes + Center Hub
    const faceX = isLeft ? 0.082 : -0.082;
    for (let sp = 0; sp < 6; sp++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.415, 0.044), spokeMat);
      spoke.position.x = faceX;
      spoke.rotation.x = (sp * Math.PI) / 3;
      spin.add(spoke);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.045, 12), barrelMat);
    hub.rotation.z = Math.PI / 2;
    hub.position.x = faceX;
    spin.add(hub);
    for (let lg = 0; lg < 5; lg++) {
      const ang = (lg * Math.PI * 2) / 5;
      const lug = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.025, 6), aluMat);
      lug.rotation.z = Math.PI / 2;
      lug.position.set(faceX + (isLeft ? 0.015 : -0.015), Math.cos(ang) * 0.036, Math.sin(ang) * 0.036);
      spin.add(lug);
    }

    pivot.add(spin);
    pivot.userData.spin = spin;
    pivot.userData.isLeft = isLeft;
    pivot.userData.baseX = x;
    jdmGroup.add(pivot);
    return pivot;
  }

  jdmWheels.fl = makeWheel(0.880, 1.240, true);
  jdmWheels.fr = makeWheel(-0.880, 1.240, false);
  jdmWheels.rl = makeWheel(0.880, -1.340, true);
  jdmWheels.rr = makeWheel(-0.880, -1.340, false);
}
buildJdmCoupe();
jdmGroup.visible = false;
chassisGroup.add(jdmGroup);

// Procedural Japanese Kei Truck (軽トラック — Millimeter-Scale Custom Drift Spec)
// Overall: L 3395mm x W 1480mm x H 1765mm | WB 2200mm (F +1050, R -1150)
const keiGroup = new THREE.Group();
keiGroup.visible = false;
const keiWheels = { fl: null, fr: null, rl: null, rr: null };
let keiBrakeMat = null;

