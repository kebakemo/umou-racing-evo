'use strict';
// ============================================================
// 1. TIRE & VEHICLE PHYSICS CONSTANTS (Pacejka Magic Formula)
// ============================================================
const TIRE_PRESETS = {
  drift: {
    name: 'Drift Spec',
    B_lat: 10.6, C_lat: 1.18, D_mu: 1.24, E_lat: 0.28,
    B_lon: 12.4, C_lon: 1.50, E_lon: 0.26,
    rearGripMul: 0.95,
    loadExp: 0.10
  },
  street: {
    name: 'Street',
    B_lat: 13.2, C_lat: 1.22, D_mu: 1.44, E_lat: 0.10,
    B_lon: 14.5, C_lon: 1.55, E_lon: 0.15,
    rearGripMul: 1.07,
    loadExp: 0.08
  },
  semislick: {
    name: 'Semi-Slick',
    B_lat: 15.5, C_lat: 1.24, D_mu: 1.65, E_lat: 0.05,
    B_lon: 16.5, C_lon: 1.58, E_lon: 0.10,
    rearGripMul: 1.04,
    loadExp: 0.07
  }
};

const REAL_SETUP_DEFAULTS = {
  physicsMode: 'existing',      // 'existing' | 'real'
  // 1. Behavior & Drivetrain
  awdFrontBiasBase: 0.42,       // 0.00 .. 0.50 (ATTESA base front split 40:60)
  awdTransferGain: 1.00,        // 0.0 .. 2.0
  // 2. Tires & Alignment
  tireMuMul: 1.02,              // 0.60 .. 1.50
  tireStiffMul: 0.96,           // 0.60 .. 1.60
  tirePressureKpa: 220,         // 140 .. 300 kPa
  rideHeightMm: 0,              // -45 .. +25 mm
  wheelOffsetMm: 0,             // -10 .. +35 mm
  frontCamberDeg: -2.2,         // -8.0 .. 0.0 deg
  rearCamberDeg: -1.6,          // -8.0 .. 0.0 deg
  frontToeDeg: 0.04,            // -0.50 (out) .. +0.50 (in) deg
  rearToeDeg: 0.22,             // -0.50 .. +0.50 deg
  // 3. Suspension & Chassis Rigidity
  massKg: 1540,                 // 700 .. 2200 kg
  izScale: 1.00,                // 0.70 .. 1.40
  chassisTorsionalNmDeg: 26000, // 8000 .. 60000 Nm/deg
  frontSpringNmm: 78,           // 30 .. 220 N/mm
  rearSpringNmm: 64,            // 30 .. 220 N/mm
  frontDamperRatio: 0.68,       // 0.25 .. 1.40
  rearDamperRatio: 0.64,        // 0.25 .. 1.40
  arbFrontPct: 66,              // 25 .. 75 %
  cgHeightM: 0.48,              // 0.35 .. 0.65 m
  aeroDownforceMul: 1.00,       // 0.00 .. 2.50
  aeroDragMul: 1.00,            // 0.50 .. 1.80
  // 4. Engine, Turbo & Gearbox
  maxBoostBar: 1.26,            // 0.00 .. 2.20 bar
  turboResponseMul: 1.00,       // 0.40 .. 2.00
  redlineRpm: 8000,             // 6000 .. 9500 RPM
  finalDrive: 4.10,             // 2.80 .. 5.50
  gear1: 3.21, gear2: 1.93, gear3: 1.30, gear4: 1.00, gear5: 0.75,
  clutchMaxTorque: 980,         // 350 .. 1800 Nm
  // 5. Brakes, Diff & Electronics
  brakeTorqueNm: 3200,          // 1500 .. 5500 Nm
  brakeBiasFrontPct: 71,        // 45 .. 75 %
  absTargetSlip: 0.09,          // 0.05 .. 0.25
  tcsSlipThresh: 0.14,          // 0.04 .. 0.35
  frontLsdLockPct: 25,          // 0 .. 100 %
  rearLsdLockPct: 50,           // 0 .. 100 %
  lsdPreloadNm: 55,             // 0 .. 180 Nm
  lsdAccelRamp: 0.65,           // 0.10 .. 1.20
  lsdDecelRamp: 0.28            // 0.05 .. 0.90
};
const liveSetup = Object.assign({}, REAL_SETUP_DEFAULTS);
function resetLiveSetupForCar(keepMode) {
  const prevMode = liveSetup.physicsMode;
  Object.assign(liveSetup, REAL_SETUP_DEFAULTS, {
    massKg: CAR_PARAMS.mass,
    cgHeightM: CAR_PARAMS.cgHeight,
    maxBoostBar: CAR_PARAMS.maxBoostBar,
    redlineRpm: CAR_PARAMS.redlineRpm,
    finalDrive: CAR_PARAMS.finalDrive,
    gear1: CAR_PARAMS.gearRatios[0],
    gear2: CAR_PARAMS.gearRatios[1],
    gear3: CAR_PARAMS.gearRatios[2],
    gear4: CAR_PARAMS.gearRatios[3],
    gear5: CAR_PARAMS.gearRatios[4],
    clutchMaxTorque: CAR_PARAMS.clutchMaxTorque || 980,
    brakeTorqueNm: CAR_PARAMS.brakeTorque || 3100,
    brakeBiasFrontPct: CAR_PARAMS.carId === 'r33'
      ? 71
      : Math.round(Math.max(0.62, Math.min(0.72, (CAR_PARAMS.lr / Math.max(1.5, CAR_PARAMS.wheelbase)) + 0.13)) * 100)
  });
  if (keepMode) liveSetup.physicsMode = prevMode;
  if (typeof setupCacheVersion !== "undefined") setupCacheVersion++;
}

const CAR_ENGINE_SPECS = {
  r33: {
    carId: 'r33', cylinders: 6, firingOrder: [1, 5, 3, 6, 2, 4],
    mass: 1540, Iz: 2780, lf: 1.28, lr: 1.44, wheelbase: 2.72, trackWidth: 1.704, cgHeight: 0.48,
    gearRatios: [2.95, 1.82, 1.24, 0.94, 0.70], finalDrive: 3.70, brakeTorque: 3100, aeroDrag: 0.45,
    displacementL: 2.568, compressionRatio: 8.5,
    engineInertia: 0.22, drivetrainInertia: 0.10, clutchMaxTorque: 980,
    reverseRatio: 3.16, turboBlades: 10, maxTurboRpm: 135000, turboInertia: 0.00012,
    torqueScale: 0.96, maxBoostBar: 1.26, idleRpm: 900, redlineRpm: 8000,
    vePeakRpm: 5900, vePeak: 0.95, baseBmepBar: 10.05, isApprox: false,
    aeroClFrontA: 0.14, aeroClRearA: 0.24,
    steerRateMul: 1.00, yawDampMul: 1.00, atUpshiftBase: 0.64, atUpshiftSpan: 0.34, atKickdown: 0.76, atBrakeDown: 0.58, atStallRpm: 2900,
    statusText: 'BNL R33 (1540kg / WB 2720mm / TWIN-TURBO)'
  },
  jdm: {
    carId: 'jdm', cylinders: 4, firingOrder: [1, 3, 4, 2],
    mass: 1280, Iz: 2320, lf: 1.24, lr: 1.34, wheelbase: 2.58, trackWidth: 1.56, cgHeight: 0.49,
    gearRatios: [2.98, 1.88, 1.30, 0.96, 0.71], finalDrive: 3.75, brakeTorque: 3100, aeroDrag: 0.44,
    displacementL: 1.998, compressionRatio: 8.8,
    engineInertia: 0.19, drivetrainInertia: 0.08, clutchMaxTorque: 960,
    reverseRatio: 3.35, turboBlades: 9, maxTurboRpm: 145000, turboInertia: 0.00010,
    torqueScale: 0.92, maxBoostBar: 1.18, idleRpm: 900, redlineRpm: 8200,
    vePeakRpm: 5900, vePeak: 0.93, baseBmepBar: 10.6, isApprox: true,
    aeroClFrontA: 0.12, aeroClRearA: 0.28,
    steerRateMul: 1.15, yawDampMul: 0.94, atUpshiftBase: 0.56, atUpshiftSpan: 0.32, atKickdown: 0.68, atBrakeDown: 0.52, atStallRpm: 2650,
    statusText: 'JDM Drift Coupe (1280kg / 2.0L Turbo)'
  },
  kei: {
    carId: 'kei', cylinders: 3, firingOrder: [1, 2, 3],
    mass: 760, Iz: 1280, lf: 1.05, lr: 1.15, wheelbase: 2.20, trackWidth: 1.40, cgHeight: 0.56,
    gearRatios: [3.35, 2.08, 1.40, 1.02, 0.78], finalDrive: 3.85, brakeTorque: 2100, aeroDrag: 0.52,
    displacementL: 0.658, compressionRatio: 10.5,
    engineInertia: 0.12, drivetrainInertia: 0.05, clutchMaxTorque: 360,
    reverseRatio: 3.72, turboBlades: 0, maxTurboRpm: 0, turboInertia: 0.0001,
    torqueScale: 0.25, maxBoostBar: 0.0, idleRpm: 1050, redlineRpm: 7200,
    vePeakRpm: 4800, vePeak: 0.88, baseBmepBar: 9.8, isApprox: true,
    aeroClFrontA: -0.04, aeroClRearA: 0.01,
    steerRateMul: 1.12, yawDampMul: 0.95, atUpshiftBase: 0.60, atUpshiftSpan: 0.36, atKickdown: 0.74, atBrakeDown: 0.54, atStallRpm: 2400,
    statusText: '軽トラ (760kg / 660cc NA)'
  },
  cc0: {
    carId: 'cc0', cylinders: 4, firingOrder: [1, 3, 4, 2],
    mass: 1280, Iz: 2320, lf: 1.24, lr: 1.34, wheelbase: 2.58, trackWidth: 1.56, cgHeight: 0.49,
    gearRatios: [2.96, 1.85, 1.28, 0.95, 0.70], finalDrive: 3.70, brakeTorque: 3100, aeroDrag: 0.43,
    displacementL: 2.400, compressionRatio: 10.2,
    engineInertia: 0.19, drivetrainInertia: 0.08, clutchMaxTorque: 950,
    reverseRatio: 3.25, turboBlades: 9, maxTurboRpm: 130000, turboInertia: 0.00011,
    torqueScale: 1.0, maxBoostBar: 1.46, idleRpm: 900, redlineRpm: 8200,
    vePeakRpm: 6200, vePeak: 0.94, baseBmepBar: 11.8, isApprox: true,
    aeroClFrontA: 0.13, aeroClRearA: 0.26,
    steerRateMul: 1.10, yawDampMul: 0.96, atUpshiftBase: 0.65, atUpshiftSpan: 0.34, atKickdown: 0.76, atBrakeDown: 0.58, atStallRpm: 2950,
    statusText: 'Sports Concept (1280kg / 2.4L Turbo)'
  },
  hatch: {
    carId: 'hatch', cylinders: 4, firingOrder: [1, 3, 4, 2],
    mass: 1240, Iz: 2150, lf: 1.06, lr: 1.54, wheelbase: 2.60, trackWidth: 1.53, cgHeight: 0.50,
    gearRatios: [3.05, 1.90, 1.32, 0.98, 0.75], finalDrive: 3.90, brakeTorque: 2750, aeroDrag: 0.46,
    displacementL: 1.998, compressionRatio: 11.2,
    engineInertia: 0.17, drivetrainInertia: 0.07, clutchMaxTorque: 640,
    reverseRatio: 3.45, turboBlades: 0, maxTurboRpm: 0, turboInertia: 0.0001,
    torqueScale: 0.72, maxBoostBar: 0.0, idleRpm: 800, redlineRpm: 7400,
    vePeakRpm: 6200, vePeak: 0.96, baseBmepBar: 11.4, isApprox: true,
    aeroClFrontA: 0.03, aeroClRearA: 0.06,
    steerRateMul: 1.08, yawDampMul: 1.04, atUpshiftBase: 0.62, atUpshiftSpan: 0.35, atKickdown: 0.74, atBrakeDown: 0.56, atStallRpm: 2500,
    statusText: 'スポーツハッチ (1240kg / 2.0L NA 170PS / FF)'
  },
  coupe: {
    carId: 'coupe', cylinders: 4, firingOrder: [1, 3, 4, 2],
    mass: 1220, Iz: 2100, lf: 1.22, lr: 1.35, wheelbase: 2.57, trackWidth: 1.52, cgHeight: 0.45,
    gearRatios: [3.12, 1.94, 1.34, 0.99, 0.76], finalDrive: 3.88, brakeTorque: 2850, aeroDrag: 0.44,
    displacementL: 1.998, compressionRatio: 12.0,
    engineInertia: 0.16, drivetrainInertia: 0.07, clutchMaxTorque: 680,
    reverseRatio: 3.40, turboBlades: 0, maxTurboRpm: 0, turboInertia: 0.0001,
    torqueScale: 0.78, maxBoostBar: 0.0, idleRpm: 820, redlineRpm: 7600,
    vePeakRpm: 6600, vePeak: 0.97, baseBmepBar: 11.8, isApprox: true,
    aeroClFrontA: 0.06, aeroClRearA: 0.10,
    steerRateMul: 1.18, yawDampMul: 0.90, atUpshiftBase: 0.68, atUpshiftSpan: 0.31, atKickdown: 0.80, atBrakeDown: 0.62, atStallRpm: 2800,
    statusText: 'ライトウェイトクーペ (1220kg / 2.0L NA 185PS / FR)'
  },
  crown: {
    carId: 'crown', cylinders: 6, firingOrder: [1, 5, 3, 6, 2, 4],
    mass: 1520, Iz: 2760, lf: 1.34, lr: 1.51, wheelbase: 2.85, trackWidth: 1.56, cgHeight: 0.49,
    gearRatios: [3.18, 1.88, 1.28, 0.94, 0.72], finalDrive: 3.58, brakeTorque: 3000, aeroDrag: 0.43,
    displacementL: 2.499, compressionRatio: 11.5,
    engineInertia: 0.21, drivetrainInertia: 0.09, clutchMaxTorque: 760,
    reverseRatio: 3.28, turboBlades: 0, maxTurboRpm: 0, turboInertia: 0.0001,
    torqueScale: 0.74, maxBoostBar: 0.0, idleRpm: 680, redlineRpm: 7000,
    vePeakRpm: 5800, vePeak: 0.95, baseBmepBar: 11.2, isApprox: true,
    aeroClFrontA: 0.04, aeroClRearA: 0.08,
    steerRateMul: 0.88, yawDampMul: 1.12, atUpshiftBase: 0.52, atUpshiftSpan: 0.40, atKickdown: 0.68, atBrakeDown: 0.48, atStallRpm: 2100,
    statusText: 'クラウン風セダン (1520kg / 2.5L 6気筒 203PS / FR)'
  },
  mitsu_i: {
    carId: 'mitsu_i', cylinders: 3, firingOrder: [1, 2, 3],
    mass: 900, Iz: 1520, lf: 1.275, lr: 1.275, wheelbase: 2.55, trackWidth: 1.31, cgHeight: 0.52,
    gearRatios: [3.22, 1.92, 1.28, 0.94, 0.73], finalDrive: 4.05, brakeTorque: 2250, aeroDrag: 0.48,
    displacementL: 0.659, compressionRatio: 8.8,
    engineInertia: 0.12, drivetrainInertia: 0.05, clutchMaxTorque: 420,
    reverseRatio: 3.60, turboBlades: 7, maxTurboRpm: 145000, turboInertia: 0.00008,
    torqueScale: 0.40, maxBoostBar: 0.85, idleRpm: 950, redlineRpm: 7200,
    vePeakRpm: 5600, vePeak: 0.91, baseBmepBar: 10.6, isApprox: false,
    aeroClFrontA: -0.01, aeroClRearA: 0.02,
    steerRateMul: 1.04, yawDampMul: 1.06, atUpshiftBase: 0.58, atUpshiftSpan: 0.36, atKickdown: 0.72, atBrakeDown: 0.52, atStallRpm: 2500,
    statusText: '三菱 i (HA1W / 900kg / 660cc 3B20ターボ 64PS / MR)'
  },
  mitsu_i_cup: {
    carId: 'mitsu_i_cup', cylinders: 3, firingOrder: [1, 2, 3],
    mass: 880, Iz: 1490, lf: 1.275, lr: 1.275, wheelbase: 2.55, trackWidth: 1.34, cgHeight: 0.50,
    gearRatios: [3.10, 1.88, 1.28, 0.95, 0.74], finalDrive: 3.90, brakeTorque: 2650, aeroDrag: 0.46,
    displacementL: 0.659, compressionRatio: 8.5,
    engineInertia: 0.11, drivetrainInertia: 0.05, clutchMaxTorque: 560,
    reverseRatio: 3.55, turboBlades: 9, maxTurboRpm: 165000, turboInertia: 0.00009,
    torqueScale: 0.64, maxBoostBar: 1.55, idleRpm: 1050, redlineRpm: 8200,
    vePeakRpm: 6800, vePeak: 0.94, baseBmepBar: 12.2, isApprox: true,
    aeroClFrontA: 0.03, aeroClRearA: 0.07,
    steerRateMul: 1.16, yawDampMul: 0.94, atUpshiftBase: 0.68, atUpshiftSpan: 0.31, atKickdown: 0.80, atBrakeDown: 0.62, atStallRpm: 3200,
    statusText: '三菱 i-CUP (880kg / 3B20ターボ改 150PS / MR)'
  },
  wagonr_custom: {
    carId: 'wagonr_custom', cylinders: 3, firingOrder: [1, 2, 3],
    mass: 820, Iz: 1420, lf: 1.12, lr: 1.24, wheelbase: 2.36, trackWidth: 1.36, cgHeight: 0.52,
    gearRatios: [3.15, 1.90, 1.30, 0.96, 0.74], finalDrive: 3.90, brakeTorque: 2650, aeroDrag: 0.48,
    displacementL: 0.658, compressionRatio: 8.4,
    engineInertia: 0.11, drivetrainInertia: 0.05, clutchMaxTorque: 600,
    reverseRatio: 3.55, turboBlades: 9, maxTurboRpm: 170000, turboInertia: 0.00009,
    torqueScale: 0.68, maxBoostBar: 1.60, idleRpm: 1100, redlineRpm: 8500,
    vePeakRpm: 7000, vePeak: 0.95, baseBmepBar: 12.4, isApprox: true,
    aeroClFrontA: 0.04, aeroClRearA: 0.09,
    steerRateMul: 1.14, yawDampMul: 0.96, atUpshiftBase: 0.67, atUpshiftSpan: 0.32, atKickdown: 0.78, atBrakeDown: 0.60, atStallRpm: 3300,
    statusText: '超カスタム ワゴンR 旧型 (820kg / K6A改 165PS / 4WD)'
  }
};

const NRING_ORIG_ENGINE_SPECS = {
  r33: { engineInertia: 0.32, drivetrainInertia: 0.14, turboInertia: 0.00018, maxBoostBar: 0.85, vePeakRpm: 5600, vePeak: 0.94, baseBmepBar: 9.5 },
  jdm: { engineInertia: 0.28, drivetrainInertia: 0.11, turboInertia: 0.00015, maxBoostBar: 1.35, vePeakRpm: 5800, vePeak: 0.92, baseBmepBar: 11.4 },
  kei: { engineInertia: 0.16, drivetrainInertia: 0.06, turboInertia: 0.00010, maxBoostBar: 0.0,  vePeakRpm: 4800, vePeak: 0.88, baseBmepBar: 9.8 },
  cc0: { engineInertia: 0.27, drivetrainInertia: 0.11, turboInertia: 0.00016, maxBoostBar: 1.35, vePeakRpm: 5900, vePeak: 0.93, baseBmepBar: 11.2 },
  hatch: { engineInertia: 0.18, drivetrainInertia: 0.08, turboInertia: 0.00010, maxBoostBar: 0.0, vePeakRpm: 6200, vePeak: 0.96, baseBmepBar: 11.4 },
  coupe: { engineInertia: 0.17, drivetrainInertia: 0.08, turboInertia: 0.00010, maxBoostBar: 0.0, vePeakRpm: 6600, vePeak: 0.97, baseBmepBar: 11.8 },
  crown: { engineInertia: 0.22, drivetrainInertia: 0.10, turboInertia: 0.00010, maxBoostBar: 0.0, vePeakRpm: 5800, vePeak: 0.95, baseBmepBar: 11.2 },
  mitsu_i: { engineInertia: 0.13, drivetrainInertia: 0.06, turboInertia: 0.00009, maxBoostBar: 0.85, vePeakRpm: 5600, vePeak: 0.91, baseBmepBar: 10.6 },
  mitsu_i_cup: { engineInertia: 0.12, drivetrainInertia: 0.06, turboInertia: 0.00010, maxBoostBar: 1.55, vePeakRpm: 6800, vePeak: 0.94, baseBmepBar: 12.2 },
  wagonr_custom: { engineInertia: 0.12, drivetrainInertia: 0.06, turboInertia: 0.00010, maxBoostBar: 1.60, vePeakRpm: 7000, vePeak: 0.95, baseBmepBar: 12.4 }
};
function computeTheoreticalGearMaxSpeeds(cp) {
  return cp.gearRatios.map(g => (2 * Math.PI * cp.wheelRadius * cp.redlineRpm * 60) / (1000 * g * cp.finalDrive));
}

const CAR_PARAMS = {
  carId: 'r33',
  mass: 1540,          // kg (BCNR33 V-Spec)
  Iz: 2780,            // yaw inertia (kg*m^2)
  wheelbase: 2.72,     // m (2720mm)
  lf: 1.28,            // CG to front axle (m)
  lr: 1.44,            // CG to rear axle (m)
  trackWidth: 1.704,   // m (matches R33 visual F 1690 / R 1718mm)
  cgHeight: 0.48,      // m
  wheelRadius: 0.33,   // m
  wheelInertia: 1.25,  // kg*m^2
  maxSteer: 0.68,      // ~39 deg drift angle kit
  engineInertia: 0.22, // kg*m^2 lightweight flywheel + crank
  drivetrainInertia: 0.10, // trans + propshaft + diff + halfshafts equivalent
  clutchMaxTorque: 980,
  finalDrive: 3.70,
  gearRatios: [2.95, 1.82, 1.24, 0.94, 0.70],
  reverseRatio: 3.16,
  gearMaxSpeeds: [62, 108, 162, 224, 305], // overwritten below via formula
  idleRpm: 900,
  redlineRpm: 8000,
  maxBoostBar: 1.26,   // +1.26 bar twin-turbo boost
  torqueScale: 0.96,
  cylinders: 6,
  displacementL: 2.568,
  compressionRatio: 8.5,
  turboBlades: 10,
  maxTurboRpm: 135000,
  turboInertia: 0.00018,
  vePeakRpm: 5600,
  vePeak: 0.94,
  baseBmepBar: 9.5,
  frontShare: 0.35,
  rearShare: 0.65,
  clutchStiffness: 62,
  pitchStiffness: 48,
  pitchDamping: 12.6,
  rollStiffness: 62,
  rollDamping: 12.4,
  brakeTorque: 3100,
  ebrakeTorque: 3700,
  aeroClFrontA: 0.14,
  aeroClRearA: 0.24,
  aeroDrag: 0.45,
  rollingRes: 0.015
};
CAR_PARAMS.gearMaxSpeeds = computeTheoreticalGearMaxSpeeds(CAR_PARAMS);

// Physical Engine Model: Volumetric Efficiency, MAP, Indicated Combustion Torque, Internal Friction & Pumping Loss
function getEnginePhysics(cp, rpm, mapKpa, fuelOn) {
  const P_ATM = 101.325;
  const disp = cp.displacementL || 2.568;
  const cr = cp.compressionRatio || 8.5;
  const vePeakRpm = cp.vePeakRpm || cp.redlineRpm * 0.70;
  const vePeak = cp.vePeak || 0.92;
  const rpmNorm = THREE.MathUtils.clamp((rpm - cp.idleRpm) / Math.max(2000, cp.redlineRpm - cp.idleRpm), 0, 1.1);
  // Smooth volumetric efficiency bell curve (low-end scavenging + peak mid/high + high-rpm breathing taper)
  const dist = (rpm - vePeakRpm) / Math.max(1500, cp.redlineRpm * 0.55);
  const ve = THREE.MathUtils.clamp(vePeak * (1.0 - 0.24 * dist * dist) + 0.04 * Math.sin(rpmNorm * Math.PI), 0.52, 0.98);
  const compEff = 1.0 + (cr - 8.5) * 0.022;
  const mapRatio = Math.max(0.25, mapKpa / P_ATM);
  // Theoretical 4-stroke indicated torque: T = (BMEP * V_d) / (4 * pi)
  const bmepPa = (cp.baseBmepBar || 10.6) * 1e5 * (ve / vePeak) * mapRatio * compEff;
  const indicatedTorque = fuelOn ? (bmepPa * (disp * 1e-3)) / (4 * Math.PI) : 0;
  // Internal mechanical friction (bearings/rings/valvetrain) + pumping loss (throttle vacuum)
  const omega = (rpm * Math.PI) / 30;
  const mechFriction = (4.2 + 0.011 * omega) * (disp / 2.5);
  const pumpingLoss = Math.max(0, P_ATM - mapKpa) * 0.14 * (disp / 2.5);
  const frictionTorque = mechFriction + pumpingLoss;
  const netTorque = indicatedTorque - frictionTorque;
  const powerKw = (netTorque * rpm) / 9549.3;
  return { ve, indicatedTorque, frictionTorque, netTorque, powerKw };
}

// Pacejka Magic Formula: y(x) = D * sin(C * atan(B*x - E*(B*x - atan(B*x))))
function pacejka(x, B, C, D, E) {
  const Bx = B * x;
  return D * Math.sin(C * Math.atan(Bx - E * (Bx - Math.atan(Bx))));
}

