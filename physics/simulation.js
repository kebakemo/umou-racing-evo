'use strict';
function createSimContext(opts) {
  const cp = Object.assign({}, CAR_PARAMS, opts.carParams || {});
  const wOff = [
    { x:  cp.trackWidth / 2, z:  cp.lf, isFront: true,  isLeft: true },
    { x: -cp.trackWidth / 2, z:  cp.lf, isFront: true,  isLeft: false },
    { x:  cp.trackWidth / 2, z: -cp.lr, isFront: false, isLeft: true },
    { x: -cp.trackWidth / 2, z: -cp.lr, isFront: false, isLeft: false }
  ];
  const vz0 = opts.vz0 || 0;
  const vx0 = opts.vx0 || 0;
  const w0 = vz0 / cp.wheelRadius;
  const st = {
    x: opts.x0 || 0, y: 0, z: opts.z0 || 0,
    vx: vx0, vz: vz0,
    yaw: opts.yaw0 || 0, yawRate: opts.yawRate0 || 0,
    steerAngle: opts.steer0 || 0,
    wheelOmega: opts.w0 ? opts.w0.slice() : [w0, w0, w0, w0],
    wheelLatForce: [0, 0, 0, 0],
    wheelLonForce: [0, 0, 0, 0],
    tireTemp: [65, 65, 65, 65], tireCoreTemp: [65, 65, 65, 65], brakeTemp: [60, 60, 60, 60],
    axLocal: 0, azLocal: 0,
    pitch: opts.pitch0 || 0, pitchVel: 0,
    roll: opts.roll0 || 0, rollVel: 0,
    heave: 0, heaveVel: 0, heaveFzDelta: 0, prevRoadY: 0, prevRoadVy: 0, prevRoadYValid: false,
    airborne: false, vy: 0,
    wheelSurfaceMu: [1, 1, 1, 1], wheelGroundOffset: [0, 0, 0, 0], wheelOnKerb: [false, false, false, false], wheelOnGrass: [false, false, false, false],
    trackBank: 0, roadPitch: 0, roadRoll: 0,
    ebrakePressure: 0, clutchBlend: 1, clutchState: 'LOCKED',
    isReverseGear: false, reverseHoldTime: 0, absActive: [false, false, false, false], tcsFactor: 1.0,
    turboRpm: cp.maxTurboRpm > 0 ? 12000 : 0, manifoldPressureKpa: 38, exhaustTempC: 320, bovVentFlow: 0,
    frontAlignTorque: 0,
    wasInGutter: false,
    rpm: opts.rpm0 || (vz0 > 1 ? Math.max(cp.idleRpm, (w0 * cp.gearRatios[0] * cp.finalDrive * 30) / Math.PI) : cp.idleRpm),
    boost: opts.boost0 !== undefined ? opts.boost0 : -0.6,
    revCutTimer: 0, revLimiterActive: false, pedalPos: 0, manifoldThrottle: 0,
    shiftTimer: 0, shiftDir: 0, downshiftTargetRpm: 0, atCooldown: 0,
    prevThrottle: 0, displaySpeedKmh: Math.hypot(vx0, vz0) * 3.6,
    dragLoopKm: 0, dragRunning: false, dragStartTime: 0,
    dragTime0100: null, dragTime400: null, dragTime1000: null,
    gear: opts.gear0 || 1,
    wheelSpin: [0, 0, 0, 0], wheelSteer: [0, 0, 0, 0], simTime: 0,
    totalScore: 0, bestCombo: 0, currentCombo: 0, comboMult: 1.0, driftTimer: 0
  };
  const tel = {
    Fz: [0, 0, 0, 0], FLon: [0, 0, 0, 0], FLat: [0, 0, 0, 0],
    alphaDeg: [0, 0, 0, 0], kappa: [0, 0, 0, 0], driveT: [0, 0, 0, 0],
            lsdBiasTorque: [0, 0, 0, 0], peakForce: [0, 0, 0, 0],
  wheelFrictionPower: [0, 0, 0, 0], wheelSlipSpeed: [0, 0, 0, 0], totalWheelFrictionPower: 0,
  clutchState: 'LOCKED', clutchEngage: 1, clutchSlipOmega: 0, transRpm: 900, transmittedTorque: 0,
  manifoldPressureKpa: 38, exhaustEnergy: 0, exhaustTempC: 320, turboRpm: 12000, bovVentFlow: 0,
  fuelCut: false, engineLoad: 0, gripPct: [0, 0, 0, 0],
    engineTorque: 0, powerKw: 0, bodySlipDeg: 0,
    maxSlip: 0, avgSlipDeg: 0, frontPct: 50,
    speed: 0, kmh: 0, driftAngleDeg: 0, isDrifting: false,
    effThrottle: 0, throttle: 0, handBrake: 0, handBrakeRaw: 0,
    isReversing: false, scoreDirty: false, steerText: '',
    tougeSector: '', tougeAlt: 0, tougeSlope: 0,
    circuitSector: '', circuitBestText: '', drag400Kmh: 0, drag1000Kmh: 0
  };
  const cList = opts.colliders || [];
  let cGrid = null;
  if (cList.length > 0) {
    cGrid = new Map();
    buildColliderGrid(cList, cGrid);
  }
  return {
    state: st,
    carParams: cp,
    wheelOffsets: wOff,
    inputs: {
      up: false, down: false, left: false, right: false, space: false, shift: false,
      sliderThrottle: 0, wheelDragActive: false, wheelManualDeg: 0,
      manualTrans: !!opts.manualTrans,
      assistPct: opts.assistPct !== undefined ? opts.assistPct : 0,
      lsdLockPct: opts.lsdLockPct !== undefined ? opts.lsdLockPct : 80,
      absEnabled: opts.absEnabled !== undefined ? opts.absEnabled : true,
      tcsEnabled: opts.tcsEnabled !== undefined ? opts.tcsEnabled : false,
      speedSteerEnabled: opts.speedSteerEnabled !== undefined ? opts.speedSteerEnabled : false
    },
    settings: {
      tireCompound: opts.tireCompound || liveSettings.tireCompound || 'drift',
      drivetrain: opts.drivetrain || liveSettings.drivetrain || 'rwd',
      setup: opts.setup || Object.assign({}, REAL_SETUP_DEFAULTS, {
        physicsMode: opts.physicsMode || 'existing', massKg: cp.mass, cgHeightM: cp.cgHeight,
        finalDrive: cp.finalDrive, maxBoostBar: cp.maxBoostBar, redlineRpm: cp.redlineRpm,
        gear1: cp.gearRatios[0], gear2: cp.gearRatios[1], gear3: cp.gearRatios[2],
        gear4: cp.gearRatios[3], gear5: cp.gearRatios[4], brakeTorqueNm: cp.brakeTorque,
        clutchMaxTorque: cp.clutchMaxTorque
      })
    },
    telemetry: tel,
    events: null,
    world: {
      activeWorld: opts.colliders ? 'docks' : 'none',
      colliders: cList,
      colliderGrid: cGrid,
      tougeNodes: [],
      circuitNodes: [],
      tougeClosestIdx: 0,
      circuitClosestIdx: 0,
      arenaHalf: 100000,
      disableArenaBounds: true
    },
    extraWheelTorque: opts.extraT || null,
    overrideFz: opts.overrideFz || null
  };
}

