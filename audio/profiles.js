'use strict';
// ============================================================
// 5. MULTI-LAYER VEHICLE AUDIO ENGINE (EXHAUST + INTAKE + TURBO + TIRE + WIND)
// ============================================================
let audioCtx = null;
let masterGain = null;
let masterComp = null;

let noiseBufferGlobal = null;
let isMuted = !!UmouSettings.get('muted',false);
let lastImpactAudioTime = 0;
let prevHandbrakeAudio = false;

const CAR_ACOUSTIC_PROFILES = {
  r33: {
    carId: 'r33', cylinders: 6,
    // RB26DETT: deeply muffled twin-turbo + 60.5mm front pipe + JASMA resonator (warm, zero chiptune buzz)
    cylLengthsM:    [0.52, 0.48, 0.50, 0.52, 0.48, 0.50],
    cylGains:       [1.01, 0.99, 1.02, 1.01, 0.99, 1.02],
    cylBrightness:  [0.98, 0.97, 0.98, 0.98, 0.97, 0.98],
    cylPulseWidths: [2.36, 2.38, 2.35, 2.38, 2.36, 2.35],
    frontPipeM: 1.62, tailPipeM: 0.66, helmholtzHz: 62, intakeHelmholtzHz: 185,
    exhaustDamp: 0.88, turboBlades: 10, gearTeeth: [14, 19, 24, 28, 32]
  },
  jdm: {
    carId: 'jdm', cylinders: 4,
    cylLengthsM:    [0.46, 0.44, 0.45, 0.47],
    cylGains:       [1.01, 0.98, 1.02, 0.99],
    cylBrightness:  [0.99, 0.97, 0.99, 0.98],
    cylPulseWidths: [2.38, 2.40, 2.36, 2.40],
    frontPipeM: 1.44, tailPipeM: 0.58, helmholtzHz: 78, intakeHelmholtzHz: 175,
    exhaustDamp: 0.85, turboBlades: 9, gearTeeth: [13, 18, 23, 27, 31]
  },
  kei: {
    carId: 'kei', cylinders: 3,
    cylLengthsM:    [0.34, 0.35, 0.345],
    cylGains:       [1.00, 0.98, 1.01],
    cylBrightness:  [1.02, 0.99, 1.01],
    cylPulseWidths: [2.35, 2.38, 2.32],
    frontPipeM: 0.92, tailPipeM: 0.28, helmholtzHz: 158, intakeHelmholtzHz: 230,
    exhaustDamp: 0.80, turboBlades: 0, gearTeeth: [12, 17, 22, 26, 30]
  },
  cc0: {
    carId: 'cc0', cylinders: 4,
    cylLengthsM:    [0.48, 0.46, 0.47, 0.49],
    cylGains:       [1.00, 0.98, 1.02, 0.99],
    cylBrightness:  [1.01, 0.99, 1.01, 0.98],
    cylPulseWidths: [2.20, 2.24, 2.18, 2.22],
    frontPipeM: 1.38, tailPipeM: 0.52, helmholtzHz: 88, intakeHelmholtzHz: 188,
    exhaustDamp: 0.83, turboBlades: 9, gearTeeth: [14, 19, 24, 28, 32]
  },
  hatch: {
    carId: 'hatch', cylinders: 4,
    cylLengthsM:    [0.44, 0.43, 0.45, 0.44],
    cylGains:       [1.00, 0.99, 1.01, 0.99],
    cylBrightness:  [1.01, 1.00, 1.01, 0.99],
    cylPulseWidths: [2.24, 2.26, 2.22, 2.25],
    frontPipeM: 1.18, tailPipeM: 0.38, helmholtzHz: 142, intakeHelmholtzHz: 210,
    exhaustDamp: 0.84, turboBlades: 0, gearTeeth: [13, 18, 23, 27, 31]
  },
  coupe: {
    carId: 'coupe', cylinders: 4,
    cylLengthsM:    [0.45, 0.43, 0.44, 0.46],
    cylGains:       [1.01, 0.98, 1.02, 0.99],
    cylBrightness:  [1.02, 1.00, 1.02, 1.00],
    cylPulseWidths: [2.18, 2.22, 2.16, 2.20],
    frontPipeM: 1.32, tailPipeM: 0.50, helmholtzHz: 96, intakeHelmholtzHz: 205,
    exhaustDamp: 0.82, turboBlades: 0, gearTeeth: [14, 19, 24, 28, 32]
  },
  crown: {
    carId: 'crown', cylinders: 6,
    cylLengthsM:    [0.54, 0.53, 0.55, 0.52, 0.54, 0.53],
    cylGains:       [1.00, 0.99, 1.01, 0.98, 1.00, 0.99],
    cylBrightness:  [0.98, 0.97, 0.99, 0.97, 0.98, 0.98],
    cylPulseWidths: [2.28, 2.30, 2.26, 2.31, 2.28, 2.29],
    frontPipeM: 1.58, tailPipeM: 0.62, helmholtzHz: 66, intakeHelmholtzHz: 168,
    exhaustDamp: 0.88, turboBlades: 0, gearTeeth: [14, 19, 24, 28, 33]
  },
  mitsu_i: {
    carId: 'mitsu_i', cylinders: 3,
    cylLengthsM:    [0.33, 0.34, 0.335],
    cylGains:       [1.00, 0.98, 1.01],
    cylBrightness:  [1.01, 0.99, 1.00],
    cylPulseWidths: [2.32, 2.35, 2.30],
    frontPipeM: 0.84, tailPipeM: 0.26, helmholtzHz: 150, intakeHelmholtzHz: 222,
    exhaustDamp: 0.83, turboBlades: 7, gearTeeth: [12, 17, 22, 26, 30]
  },
  mitsu_i_cup: {
    carId: 'mitsu_i_cup', cylinders: 3,
    cylLengthsM:    [0.33, 0.34, 0.335],
    cylGains:       [1.01, 0.99, 1.02],
    cylBrightness:  [1.03, 1.00, 1.02],
    cylPulseWidths: [2.26, 2.29, 2.24],
    frontPipeM: 0.86, tailPipeM: 0.30, helmholtzHz: 142, intakeHelmholtzHz: 215,
    exhaustDamp: 0.80, turboBlades: 9, gearTeeth: [12, 17, 22, 26, 30]
  },
  wagonr_custom: {
    carId: 'wagonr_custom', cylinders: 3,
    cylLengthsM:    [0.36, 0.35, 0.37],
    cylGains:       [1.02, 0.98, 1.02],
    cylBrightness:  [1.03, 1.00, 1.02],
    cylPulseWidths: [2.22, 2.26, 2.20],
    frontPipeM: 1.06, tailPipeM: 0.46, helmholtzHz: 86, intakeHelmholtzHz: 205,
    exhaustDamp: 0.78, turboBlades: 9, gearTeeth: [12, 17, 22, 26, 30]
  }
};

let spatialConvolver = null, spatialWetGain = null, spatialDryGain = null;
let tunnelConvolver = null, tunnelWetGain = null, reverbDampLP = null, cabinFilter = null;
let lastIrWorld = '';
function buildProceduralIR(ctx, worldName) {
  const sr = ctx.sampleRate;
  const isTunnel = worldName === 'tunnel';
  const isDocks = worldName === 'docks';
  const dur = isTunnel ? 1.05 : (isDocks ? 0.44 : 0.26);
  const len = Math.floor(sr * dur);
  const buf = ctx.createBuffer(2, len, sr);
  const tapsL = isTunnel
    ? [[0.008, 0.52], [0.019, 0.44], [0.033, 0.36], [0.054, 0.29], [0.082, 0.22], [0.125, 0.16], [0.185, 0.11]]
    : (isDocks
      ? [[0.013, 0.44], [0.028, 0.32], [0.046, 0.23], [0.072, 0.15], [0.110, 0.09]]
      : [[0.016, 0.24], [0.039, 0.12], [0.071, 0.06]]);
  const tapsR = isTunnel
    ? [[0.011, 0.50], [0.023, 0.42], [0.039, 0.34], [0.061, 0.27], [0.091, 0.20], [0.138, 0.14], [0.198, 0.10]]
    : (isDocks
      ? [[0.017, 0.41], [0.034, 0.30], [0.053, 0.21], [0.081, 0.14], [0.121, 0.08]]
      : [[0.021, 0.22], [0.047, 0.11], [0.080, 0.05]]);
  const decay = isTunnel ? 3.9 : (isDocks ? 10.5 : 17.5);
  const tailAmp = isTunnel ? 0.15 : (isDocks ? 0.085 : 0.032);
  for (let c = 0; c < 2; c++) {
    const ch = buf.getChannelData(c);
    const taps = c === 0 ? tapsL : tapsR;
    for (let k = 0; k < taps.length; k++) {
      const idx = Math.min(len - 1, Math.floor(taps[k][0] * sr));
      ch[idx] += taps[k][1];
    }
    let seed = c === 0 ? 135792468 : 246813579;
    let lp = 0;
    const lpAlpha = isTunnel ? 0.28 : (isDocks ? 0.45 : 0.55);
    for (let i = 1; i < len; i++) {
      seed = (seed * 1664525 + 1013904223) | 0;
      const n = ((seed >>> 0) / 4294967296) * 2 - 1;
      lp += (n - lp) * lpAlpha;
      const tSec = i / sr;
      ch[i] += lp * Math.exp(-decay * tSec) * tailAmp;
    }
  }
  return buf;
}

function updateSpatialIR(worldName) {
  if (!audioCtx || !spatialConvolver || lastIrWorld === worldName) return;
  lastIrWorld = worldName;
  spatialConvolver.buffer = buildProceduralIR(audioCtx, worldName);
  if (spatialWetGain) {
    spatialWetGain.gain.setTargetAtTime(worldName === 'docks' ? 0.10 : 0.04, audioCtx.currentTime, 0.08);
  }
}

function syncAudioListenerFromCamera(cam) {
  if (!audioCtx || !audioCtx.listener || !cam) return;
  const l = audioCtx.listener;
  const t = audioCtx.currentTime;
  cam.updateMatrixWorld();
  const me = cam.matrixWorld.elements;
  const fx = -me[8], fy = -me[9], fz = -me[10];
  const ux = me[4], uy = me[5], uz = me[6];
  if (l.positionX && l.forwardX && l.upX) {
    l.positionX.setValueAtTime(cam.position.x, t);
    l.positionY.setValueAtTime(cam.position.y, t);
    l.positionZ.setValueAtTime(cam.position.z, t);
    l.forwardX.setValueAtTime(fx, t);
    l.forwardY.setValueAtTime(fy, t);
    l.forwardZ.setValueAtTime(fz, t);
    l.upX.setValueAtTime(ux, t);
    l.upY.setValueAtTime(uy, t);
    l.upZ.setValueAtTime(uz, t);
  } else {
    if (typeof l.setPosition === 'function') l.setPosition(cam.position.x, cam.position.y, cam.position.z);
    if (typeof l.setOrientation === 'function') l.setOrientation(fx, fy, fz, ux, uy, uz);
  }
}

// Reusable DSP kernel (used directly on main-thread fallback AND serialized to AudioWorklet)

  const audioDebugState = {
  exh: 1, int: 1, mech: 1, gear: 1, turbo: 1,
  intakeRelGain: 0.10 // subtle natural airbox induction
};

