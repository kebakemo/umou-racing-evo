'use strict';
function buildKeiTruck() {
  const whiteMat = keiPaintMatRef = (typeof THREE.MeshPhysicalMaterial === 'function')
    ? new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.18, metalness: 0.35, clearcoat: 1.0, clearcoatRoughness: 0.04, normalMap: AUTO_PART_TEX.flakeNormalTex, normalScale: new THREE.Vector2(0.10, 0.10), clearcoatNormalMap: AUTO_PART_TEX.orangePeelNormalTex, clearcoatNormalScale: new THREE.Vector2(0.06, 0.06), envMapIntensity: 1.75 })
    : new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.30, metalness: 0.18 });
  keiGroup.userData.paintMat = whiteMat;
  const bedFloorMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85, metalness: 0.25 });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.65 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.30, metalness: 0.82 });
  const glassMat = (typeof THREE.MeshPhysicalMaterial === 'function')
    ? new THREE.MeshPhysicalMaterial({ color: 0x040508, roughness: 0.03, metalness: 0.02, clearcoat: 1.0, clearcoatRoughness: 0.02, reflectivity: 0.55, envMapIntensity: 0.28, side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({ color: 0x05070c, roughness: 0.05, metalness: 0.35, side: THREE.DoubleSide });
  [[-0.62, 0.30, 1.15], [0.62, 0.30, 1.15], [-0.62, 0.30, -1.12], [0.62, 0.30, -1.12]].forEach(([kx, ky, kz]) => {
    const kTub = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.285, 0.20, 14, 1, true, 0, Math.PI), blackMat);
    kTub.rotation.z = Math.PI / 2; kTub.position.set(kx, ky, kz);
    const kWall = new THREE.Mesh(new THREE.CircleGeometry(0.285, 12, 0, Math.PI), blackMat);
    kWall.rotation.y = kx > 0 ? Math.PI / 2 : -Math.PI / 2; kWall.position.set(kx - Math.sign(kx) * 0.10, ky, kz);
    keiGroup.add(kTub, kWall);
  });
  const plateYelMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 }); // Japanese Kei Yellow Plate!
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const workLightMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  const amberMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  keiBrakeMat = (typeof THREE.MeshPhysicalMaterial === 'function')
    ? new THREE.MeshPhysicalMaterial({ map: AUTO_PART_TEX.flutedLensTex, color: 0x7a0d12, emissive: 0xff1616, emissiveIntensity: 0.08, roughness: 0.10, metalness: 0.12, clearcoat: 1.0, clearcoatRoughness: 0.04, envMapIntensity: 1.6 })
    : new THREE.MeshStandardMaterial({ color: 0x7a0d12, emissive: 0xff1616, emissiveIntensity: 0.08, roughness: 0.12 });

  // [Part 1] Ladder Frame Chassis + Exposed Aluminum Fuel Tank (420x260x240mm)
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.380, 0.160, 3.350), blackMat);
  frame.position.set(0, 0.340, 0);
  const fuelTank = new THREE.Mesh(new THREE.BoxGeometry(0.240, 0.260, 0.420), steelMat);
  fuelTank.position.set(0.580, 0.340, -0.220);
  keiGroup.add(frame, fuelTank);

  // [Part 2] Sloped Cab-Over Cabin Profile (ExtrudeGeometry) + Door Seams
  const cabShape = new THREE.Shape();
  cabShape.moveTo(0.420, 0.420);
  cabShape.lineTo(1.620, 0.420);
  cabShape.lineTo(1.665, 0.920);
  cabShape.lineTo(1.425, 1.545);
  cabShape.lineTo(0.460, 1.565);
  cabShape.closePath();
  const cabGeo = new THREE.ExtrudeGeometry(cabShape, { depth: 1.440, bevelEnabled: true, bevelThickness: 0.030, bevelSize: 0.030, bevelSegments: 2 });
  const cab = new THREE.Mesh(cabGeo, whiteMat);
  cab.rotation.y = -Math.PI / 2;
  cab.position.x = 0.720;
  cab.castShadow = true;
  cab.receiveShadow = true;
  keiGroup.add(cab);

  // [Part 3] Windshield, Wipers (400mm), Side Windows & Tall Bracket Mirrors (flush outside cab)
  const wsFrame = new THREE.Mesh(new THREE.BoxGeometry(1.310, 0.485, 0.014), blackMat);
  wsFrame.position.set(0, 1.240, 1.576);
  wsFrame.rotation.x = -0.367;
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.275, 0.455, 0.016), glassMat);
  windshield.position.set(0, 1.240, 1.580);
  windshield.rotation.x = -0.367;
  keiGroup.add(wsFrame, windshield);
  [-0.280, 0.220].forEach(wx => {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.400, 0.015, 0.020), blackMat);
    wiper.position.set(wx, 1.030, 1.635);
    keiGroup.add(wiper);
  });
  [-0.752, 0.752].forEach(mx => {
    const swFrame = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.415, 0.675), blackMat);
    swFrame.position.set(mx - Math.sign(mx) * 0.001, 1.240, 0.960);
    const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.390, 0.650), glassMat);
    sideWin.position.set(mx + Math.sign(mx) * 0.002, 1.240, 0.960);
    keiGroup.add(swFrame);
    const armTop = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.024, 0.024), blackMat);
    armTop.position.set(mx + Math.sign(mx) * 0.065, 1.240, 1.380);
    const armBot = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.024, 0.024), blackMat);
    armBot.position.set(mx + Math.sign(mx) * 0.065, 1.020, 1.380);
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.210, 0.115), blackMat);
    mir.position.set(mx + Math.sign(mx) * 0.135, 1.130, 1.380);
    const dHandle = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.032, 0.120), blackMat);
    dHandle.position.set(mx + Math.sign(mx) * 0.015, 0.850, 0.720);
    keiGroup.add(sideWin, armTop, armBot, mir, dHandle);
  });

  // [Part 4] Front Bumper, Chin Spoiler, Grille, Retro Headlights & Yellow Kei Plate (330x165mm)
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.520, 0.160, 0.160), blackMat);
  bumper.position.set(0, 0.360, 1.690);
  const chin = new THREE.Mesh(new THREE.BoxGeometry(1.500, 0.065, 0.220), blackMat);
  chin.position.set(0, 0.240, 1.720);
  chin.rotation.x = 0.20;
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.760, 0.160, 0.040), blackMat);
  grille.position.set(0, 0.640, 1.675);
  const fPlate = new THREE.Mesh(new THREE.BoxGeometry(0.330, 0.165, 0.015), plateYelMat);
  fPlate.position.set(0.220, 0.360, 1.775);
  keiGroup.add(bumper, chin, grille, fPlate);
  [-0.520, 0.520].forEach((hx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.240, 0.145, 0.050), headMat);
    hl.position.set(hx, 0.660, 1.675);
    const ind = new THREE.Mesh(new THREE.BoxGeometry(0.090, 0.080, 0.050), amberMat);
    ind.position.set(hx + Math.sign(hx) * 0.160, 0.520, 1.675);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.260, 0.100, 0.055), keiBrakeMat);
    tl.position.set(hx, 0.440, -1.730);
    const mudflap = new THREE.Mesh(new THREE.BoxGeometry(0.220, 0.210, 0.025), blackMat);
    mudflap.position.set(hx * 1.32, 0.215, -1.520);
    keiGroup.add(hl, ind, tl, mudflap);
  });

  // [Part 5] Headache Rack ("鳥居") with Twin LED Work Lights
  [-0.680, 0.680].forEach(rx => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.850, 0.042), whiteMat);
    post.position.set(rx, 1.150, 0.360);
    keiGroup.add(post);
  });
  const rackTop = new THREE.Mesh(new THREE.BoxGeometry(1.420, 0.052, 0.052), whiteMat);
  rackTop.position.set(0, 1.560, 0.360);
  keiGroup.add(rackTop);
  [-0.360, 0.360].forEach(lx => {
    const wLamp = new THREE.Mesh(new THREE.BoxGeometry(0.110, 0.075, 0.060), workLightMat);
    wLamp.position.set(lx, 1.620, 0.350);
    keiGroup.add(wLamp);
  });

  // [Part 6] Cargo Bed (荷台), Ribbed Side/Tail Gates, Latches, Yellow Rear Plate & Cannon Exhaust
  const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(1.480, 0.080, 2.050), bedFloorMat);
  bedFloor.position.set(0, 0.540, -0.680);
  bedFloor.receiveShadow = true;
  keiGroup.add(bedFloor);
  [-0.710, 0.710].forEach((sx) => {
    const gate = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.340, 2.050), whiteMat);
    gate.position.set(sx, 0.740, -0.680);
    gate.castShadow = true;
    keiGroup.add(gate);
    // 2 Horizontal Press Ribs + 2 Metal Latches
    [0.670, 0.810].forEach(ry => {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.025, 1.980), steelMat);
      rib.position.set(sx + Math.sign(sx) * 0.030, ry, -0.680);
      keiGroup.add(rib);
    });
    [-1.560, 0.240].forEach(lz => {
      const latch = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.095, 0.035), steelMat);
      latch.position.set(sx + Math.sign(sx) * 0.032, 0.740, lz);
      keiGroup.add(latch);
    });
  });
  const tailGate = new THREE.Mesh(new THREE.BoxGeometry(1.480, 0.340, 0.055), whiteMat);
  tailGate.position.set(0, 0.740, -1.680);
  tailGate.castShadow = true;
  const rPlateKei = new THREE.Mesh(new THREE.BoxGeometry(0.330, 0.165, 0.015), plateYelMat);
  rPlateKei.position.set(0, 0.430, -1.735);
  const keiPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.360, 10), steelMat);
  keiPipe.rotation.x = Math.PI / 2 - 0.12;
  keiPipe.rotation.z = 0.18;
  keiPipe.position.set(-0.480, 0.260, -1.720);
  keiGroup.add(tailGate, rPlateKei, keiPipe);

  // Spare Drift Tires in the Cargo Bed!
  const spareMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
  [[-0.360, -0.350], [0.360, -0.350]].forEach(([tx, tz]) => {
    const sp = new THREE.Mesh(new THREE.TorusGeometry(0.240, 0.090, 10, 18), spareMat);
    sp.rotation.x = Math.PI / 2;
    sp.position.set(tx, 0.670, tz);
    sp.castShadow = true;
    keiGroup.add(sp);
  });

  // [Part 7] 4-Spoke Watanabe-Style 12-inch Deep-Dish Wheels (Ø540mm x 200mm)
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.78, roughness: 0.22 });
  const centerMat = new THREE.MeshStandardMaterial({ color: 0x374151, metalness: 0.62, roughness: 0.38 });
  const keiTireProfile = [
    new THREE.Vector2(0.170, -0.098),
    new THREE.Vector2(0.258, -0.100),
    new THREE.Vector2(0.270, -0.075),
    new THREE.Vector2(0.270,  0.075),
    new THREE.Vector2(0.258,  0.100),
    new THREE.Vector2(0.170,  0.098),
    new THREE.Vector2(0.170, -0.098)
  ];
  const keiTireGeo = new THREE.LatheGeometry(keiTireProfile, 22);

  function makeKeiWheel(x, z, isLeft) {
    const pivot = new THREE.Group();
    pivot.name = 'aiWheel_' + (z >= 0 ? 'F' : 'R') + (isLeft ? 'L' : 'R');
    pivot.position.set(x, 0.270, z);
    const spin = new THREE.Group();
    spin.name = 'aiWheelSpin';
    const tire = new THREE.Mesh(keiTireGeo, tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.195, 18, 1, true), rimMat);
    barrel.rotation.z = Math.PI / 2;
    const back = new THREE.Mesh(new THREE.CylinderGeometry(0.170, 0.170, 0.020, 14), tireMat);
    back.rotation.z = Math.PI / 2;
    back.position.x = isLeft ? -0.040 : 0.040;
    spin.add(tire, barrel, back);
    const faceX = isLeft ? 0.068 : -0.068;
    for (let sp = 0; sp < 4; sp++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.310, 0.042), centerMat);
      spoke.position.x = faceX;
      spoke.rotation.x = (sp * Math.PI) / 4;
      spin.add(spoke);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.036, 10), rimMat);
    hub.rotation.z = Math.PI / 2;
    hub.position.x = faceX;
    spin.add(hub);
    pivot.add(spin);
    pivot.userData.spin = spin;
    pivot.userData.isLeft = isLeft;
    pivot.userData.baseX = x;
    keiGroup.add(pivot);
    return pivot;
  }
  keiWheels.fl = makeKeiWheel(0.700, 1.050, true);
  keiWheels.fr = makeKeiWheel(-0.700, 1.050, false);
  keiWheels.rl = makeKeiWheel(0.700, -1.050, true);
  keiWheels.rr = makeKeiWheel(-0.700, -1.050, false);
}
buildKeiTruck();
chassisGroup.add(keiGroup);

// ============================================================
// STREET CUP & KEI SPECIALS — R33-STYLE PARAMETRIC CAD COMPILER
// (Independent from BCNR33 CAD compiler so R33 model is 100% untouched)
// ============================================================
const hatchGroup = new THREE.Group(); hatchGroup.visible = false;
const coupeGroup = new THREE.Group(); coupeGroup.visible = false;
const crownGroup = new THREE.Group(); crownGroup.visible = false;
const mitsuIGroup = new THREE.Group(); mitsuIGroup.visible = false;
const mitsuICupAeroGroup = new THREE.Group(); mitsuICupAeroGroup.visible = false;
const wagonrGroup = new THREE.Group(); wagonrGroup.visible = false;

const hatchWheels = { fl: null, fr: null, rl: null, rr: null };
const coupeWheels = { fl: null, fr: null, rl: null, rr: null };
const crownWheels = { fl: null, fr: null, rl: null, rr: null };
const mitsuIWheels = { fl: null, fr: null, rl: null, rr: null };
const wagonrWheels = { fl: null, fr: null, rl: null, rr: null };

let streetBrakeMat = (typeof THREE.MeshPhysicalMaterial === 'function')
  ? new THREE.MeshPhysicalMaterial({ map: AUTO_PART_TEX.flutedLensTex, color: 0x7a0d12, emissive: 0xff1616, emissiveIntensity: 0.08, roughness: 0.10, metalness: 0.12, clearcoat: 1.0, clearcoatRoughness: 0.04, envMapIntensity: 1.6 })
  : new THREE.MeshStandardMaterial({ color: 0x7a0d12, emissive: 0xff1616, emissiveIntensity: 0.08, roughness: 0.12 });
const streetPaintMats = [];

const STREET_CAD_BLUEPRINTS = {
  HATCH_20_FF: {
    style: 'hatch',
    paintHex: 0x2563eb, paintRoughness: 0.14, paintMetalness: 0.56,
    chassis: { frontAxleZMm: 1060, rearAxleZMm: -1540, frontArchRadiusMm: 338, rearArchRadiusMm: 338, archCenterYMm: 315 },
    alignment: {
      frontTrackMm: 1530, rearTrackMm: 1530, frontCamberDeg: -1.4, rearCamberDeg: -1.2,
      frontTireDiaMm: 630, frontTireWMm: 215, rearTireDiaMm: 630, rearTireWMm: 215,
      rimDiaMm: 432, spokeCount: 5, spokeHex: 0xd4d4d8, caliperHex: 0xdc2626
    },
    bodyStationsMm: [
      { z: -2140, yTop: 940, ySh: 890, yMid: 580, yBot: 265, wSh: 710, wMax: 775, wBot: 705, crown: 14 },
      { z: -1860, yTop: 952, ySh: 902, yMid: 590, yBot: 220, wSh: 765, wMax: 845, wBot: 775, crown: 16 },
      { z: -1540, yTop: 956, ySh: 906, yMid: 600, yBot: 200, wSh: 785, wMax: 872, wBot: 800, crown: 16 },
      { z:  -920, yTop: 948, ySh: 896, yMid: 570, yBot: 200, wSh: 770, wMax: 850, wBot: 785, crown: 10 },
      { z:  -120, yTop: 938, ySh: 886, yMid: 560, yBot: 200, wSh: 768, wMax: 848, wBot: 784, crown: 10 },
      { z:   580, yTop: 926, ySh: 874, yMid: 555, yBot: 200, wSh: 775, wMax: 860, wBot: 794, crown: 16 },
      { z:  1060, yTop: 882, ySh: 830, yMid: 545, yBot: 205, wSh: 782, wMax: 870, wBot: 802, crown: 22 },
      { z:  1540, yTop: 810, ySh: 760, yMid: 525, yBot: 215, wSh: 745, wMax: 818, wBot: 755, crown: 22 },
      { z:  1880, yTop: 715, ySh: 668, yMid: 495, yBot: 235, wSh: 660, wMax: 720, wBot: 665, crown: 20 }
    ],
    cabinStationsMm: [
      { z: -1920, y:  945, w: 670, bow: -18 },
      { z: -1580, y: 1320, w: 595, bow: -12 },
      { z:  -950, y: 1375, w: 585, bow:   0 },
      { z:  -220, y: 1380, w: 585, bow:   0 },
      { z:   280, y: 1350, w: 595, bow:   8 },
      { z:   640, y: 1120, w: 665, bow:  22 },
      { z:   910, y:  905, w: 725, bow:  32 }
    ],
    bPillarZMm: -260
  },
  COUPE_20_FR: {
    style: 'coupe',
    paintHex: 0xdc2626, paintRoughness: 0.13, paintMetalness: 0.60,
    chassis: { frontAxleZMm: 1220, rearAxleZMm: -1350, frontArchRadiusMm: 342, rearArchRadiusMm: 345, archCenterYMm: 318 },
    alignment: {
      frontTrackMm: 1520, rearTrackMm: 1540, frontCamberDeg: -2.0, rearCamberDeg: -1.6,
      frontTireDiaMm: 636, frontTireWMm: 225, rearTireDiaMm: 636, rearTireWMm: 235,
      rimDiaMm: 438, spokeCount: 6, spokeHex: 0x334155, caliperHex: 0xef4444
    },
    bodyStationsMm: [
      { z: -2160, yTop: 865, ySh: 815, yMid: 540, yBot: 255, wSh: 730, wMax: 795, wBot: 720, crown: 14 },
      { z: -1820, yTop: 880, ySh: 830, yMid: 550, yBot: 205, wSh: 775, wMax: 855, wBot: 785, crown: 18 },
      { z: -1350, yTop: 892, ySh: 842, yMid: 565, yBot: 190, wSh: 798, wMax: 892, wBot: 818, crown: 20 },
      { z:  -650, yTop: 880, ySh: 830, yMid: 535, yBot: 190, wSh: 765, wMax: 842, wBot: 776, crown: 12 },
      { z:   150, yTop: 874, ySh: 822, yMid: 530, yBot: 190, wSh: 765, wMax: 845, wBot: 778, crown: 14 },
      { z:   720, yTop: 872, ySh: 822, yMid: 535, yBot: 190, wSh: 782, wMax: 868, wBot: 796, crown: 18 },
      { z:  1220, yTop: 835, ySh: 788, yMid: 525, yBot: 192, wSh: 792, wMax: 885, wBot: 812, crown: 22 },
      { z:  1680, yTop: 772, ySh: 726, yMid: 495, yBot: 200, wSh: 750, wMax: 826, wBot: 758, crown: 22 },
      { z:  2050, yTop: 668, ySh: 625, yMid: 465, yBot: 220, wSh: 665, wMax: 725, wBot: 665, crown: 18 }
    ],
    cabinStationsMm: [
      { z: -1580, y:  885, w: 695, bow: -20 },
      { z: -1080, y: 1125, w: 620, bow: -12 },
      { z:  -540, y: 1245, w: 568, bow:   0 },
      { z:  -120, y: 1255, w: 562, bow:   0 },
      { z:   280, y: 1215, w: 575, bow:  10 },
      { z:   580, y: 1030, w: 645, bow:  22 },
      { z:   820, y:  872, w: 710, bow:  32 }
    ],
    bPillarZMm: -180
  },
  CROWN_25_FR: {
    style: 'crown',
    paintHex: 0xf3f6fa, paintRoughness: 0.11, paintMetalness: 0.28,
    chassis: { frontAxleZMm: 1340, rearAxleZMm: -1510, frontArchRadiusMm: 362, rearArchRadiusMm: 362, archCenterYMm: 334 },
    alignment: {
      frontTrackMm: 1535, rearTrackMm: 1545, frontCamberDeg: -0.8, rearCamberDeg: -1.0,
      frontTireDiaMm: 668, frontTireWMm: 230, rearTireDiaMm: 668, rearTireWMm: 240,
      rimDiaMm: 464, spokeCount: 10, spokeHex: 0xe2e8f0, caliperHex: 0x475569
    },
    bodyStationsMm: [
      { z: -2480, yTop: 935, ySh: 888, yMid: 590, yBot: 270, wSh: 755, wMax: 810, wBot: 745, crown: 12 },
      { z: -2140, yTop: 952, ySh: 904, yMid: 595, yBot: 225, wSh: 800, wMax: 865, wBot: 802, crown: 14 },
      { z: -1510, yTop: 960, ySh: 912, yMid: 605, yBot: 208, wSh: 818, wMax: 892, wBot: 830, crown: 16 },
      { z:  -780, yTop: 952, ySh: 904, yMid: 585, yBot: 208, wSh: 812, wMax: 882, wBot: 820, crown: 12 },
      { z:     0, yTop: 948, ySh: 900, yMid: 580, yBot: 208, wSh: 812, wMax: 882, wBot: 820, crown: 12 },
      { z:   780, yTop: 942, ySh: 894, yMid: 585, yBot: 208, wSh: 816, wMax: 888, wBot: 826, crown: 16 },
      { z:  1340, yTop: 915, ySh: 868, yMid: 580, yBot: 208, wSh: 816, wMax: 892, wBot: 828, crown: 18 },
      { z:  1880, yTop: 868, ySh: 820, yMid: 565, yBot: 215, wSh: 785, wMax: 848, wBot: 788, crown: 18 },
      { z:  2340, yTop: 780, ySh: 735, yMid: 545, yBot: 245, wSh: 720, wMax: 770, wBot: 710, crown: 14 }
    ],
    cabinStationsMm: [
      { z: -1750, y:  958, w: 740, bow: -18 },
      { z: -1350, y: 1245, w: 660, bow: -10 },
      { z:  -880, y: 1388, w: 610, bow:   0 },
      { z:  -220, y: 1398, w: 604, bow:   0 },
      { z:   320, y: 1378, w: 612, bow:   6 },
      { z:   650, y: 1165, w: 682, bow:  18 },
      { z:   920, y:  942, w: 745, bow:  28 }
    ],
    bPillarZMm: -240
  },
  MITSU_I_HA1W: {
    style: 'mitsu_i',
    paintHex: 0xf4f6f9, paintRoughness: 0.12, paintMetalness: 0.22,
    chassis: { frontAxleZMm: 1275, rearAxleZMm: -1275, frontArchRadiusMm: 310, rearArchRadiusMm: 314, archCenterYMm: 290 },
    alignment: {
      frontTrackMm: 1280, rearTrackMm: 1265, frontCamberDeg: -0.3, rearCamberDeg: -0.7,
      frontTireDiaMm: 578, frontTireWMm: 145, rearTireDiaMm: 586, rearTireWMm: 175,
      rimDiaMm: 392, spokeCount: 5, spokeHex: 0xe2e8f0, caliperHex: 0x475569
    },
    bodyStationsMm: [
      { z: -1690, yTop: 990, ySh: 930, yMid: 615, yBot: 275, wSh: 560, wMax: 645, wBot: 565, crown: 24 },
      { z: -1510, yTop: 1035, ySh: 978, yMid: 645, yBot: 215, wSh: 660, wMax: 738, wBot: 675, crown: 26 },
      { z: -1275, yTop: 1045, ySh: 990, yMid: 660, yBot: 195, wSh: 682, wMax: 752, wBot: 695, crown: 26 },
      { z:  -550, yTop: 1005, ySh: 952, yMid: 630, yBot: 190, wSh: 678, wMax: 744, wBot: 686, crown: 16 },
      { z:   120, yTop:  960, ySh: 908, yMid: 615, yBot: 190, wSh: 676, wMax: 744, wBot: 686, crown: 18 },
      { z:   760, yTop:  905, ySh: 855, yMid: 595, yBot: 195, wSh: 666, wMax: 742, wBot: 684, crown: 26 },
      { z:  1275, yTop:  825, ySh: 778, yMid: 560, yBot: 205, wSh: 642, wMax: 742, wBot: 672, crown: 34 },
      { z:  1695, yTop:  660, ySh: 610, yMid: 435, yBot: 225, wSh: 495, wMax: 590, wBot: 515, crown: 32 }
    ],
    cabinStationsMm: [
      { z: -1625, y: 1035, w: 505, bow: -24 },
      { z: -1430, y: 1445, w: 488, bow: -18 },
      { z:  -820, y: 1575, w: 472, bow:  -4 },
      { z:  -140, y: 1595, w: 468, bow:   0 },
      { z:   420, y: 1475, w: 482, bow:  16 },
      { z:   860, y: 1185, w: 545, bow:  30 },
      { z:  1235, y:  865, w: 605, bow:  44 }
    ],
    bPillarZMm: -155
  },
  WAGONR_CUSTOM: {
    style: 'wagonr',
    paintHex: 0xfacc15, paintRoughness: 0.14, paintMetalness: 0.42,
    chassis: { frontAxleZMm: 1120, rearAxleZMm: -1240, frontArchRadiusMm: 298, rearArchRadiusMm: 298, archCenterYMm: 275 },
    alignment: {
      frontTrackMm: 1380, rearTrackMm: 1390, frontCamberDeg: -3.2, rearCamberDeg: -2.8,
      frontTireDiaMm: 550, frontTireWMm: 195, rearTireDiaMm: 550, rearTireWMm: 195,
      rimDiaMm: 382, spokeCount: 6, spokeHex: 0xfacc15, caliperHex: 0xef4444
    },
    bodyStationsMm: [
      { z: -1720, yTop: 935, ySh: 895, yMid: 560, yBot: 165, wSh: 705, wMax: 760, wBot: 715, crown: 8 },
      { z: -1520, yTop: 942, ySh: 902, yMid: 565, yBot: 138, wSh: 725, wMax: 795, wBot: 750, crown: 10 },
      { z: -1240, yTop: 945, ySh: 905, yMid: 570, yBot: 132, wSh: 732, wMax: 812, wBot: 768, crown: 10 },
      { z:  -500, yTop: 938, ySh: 898, yMid: 545, yBot: 132, wSh: 722, wMax: 778, wBot: 742, crown: 6 },
      { z:   350, yTop: 932, ySh: 892, yMid: 545, yBot: 132, wSh: 722, wMax: 778, wBot: 742, crown: 8 },
      { z:   840, yTop: 924, ySh: 882, yMid: 545, yBot: 132, wSh: 728, wMax: 795, wBot: 755, crown: 10 },
      { z:  1120, yTop: 895, ySh: 855, yMid: 540, yBot: 132, wSh: 734, wMax: 814, wBot: 770, crown: 12 },
      { z:  1460, yTop: 840, ySh: 802, yMid: 520, yBot: 135, wSh: 718, wMax: 785, wBot: 742, crown: 12 },
      { z:  1690, yTop: 775, ySh: 740, yMid: 490, yBot: 140, wSh: 695, wMax: 752, wBot: 710, crown: 10 }
    ],
    cabinStationsMm: [
      { z: -1640, y:  942, w: 690, bow: -8 },
      { z: -1460, y: 1475, w: 645, bow: -4 },
      { z:  -750, y: 1510, w: 640, bow:  0 },
      { z:   150, y: 1505, w: 640, bow:  0 },
      { z:   620, y: 1455, w: 645, bow:  6 },
      { z:   860, y: 1185, w: 675, bow: 14 },
      { z:  1020, y:  915, w: 705, bow: 20 }
    ],
    bPillarZMm: -350
  }
};

