'use strict';
function initAudio() {
  if (audioCtx) {
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  audioCtx = new AC();
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});

  // iOS / iPadOS Safari silent-buffer unlock inside user gesture
  try {
    const unlockBuf = audioCtx.createBuffer(1, 1, audioCtx.sampleRate);
    const unlockSrc = audioCtx.createBufferSource();
    unlockSrc.buffer = unlockBuf;
    unlockSrc.connect(audioCtx.destination);
    unlockSrc.start(0);
  } catch (e) {}

  const comp = audioCtx.createDynamicsCompressor();
  comp.threshold.value = -10;
  comp.knee.value = 14;
  comp.ratio.value = 3.2;
  comp.attack.value = 0.004;
  comp.release.value = 0.14;
  masterComp = comp;

  const bassBoost = audioCtx.createBiquadFilter();
  bassBoost.type = 'lowshelf';
  bassBoost.frequency.value = 90;
  bassBoost.gain.value = 11.5;

  const micPresence = audioCtx.createBiquadFilter();
  micPresence.type = 'peaking';
  micPresence.frequency.value = 950;
  micPresence.Q.value = 0.85;
  micPresence.gain.value = 2.2;

  const airTame = audioCtx.createBiquadFilter();
  airTame.type = 'highshelf';
  airTame.frequency.value = 1800;
  airTame.gain.value = -8.2;

  masterGain = audioCtx.createGain();
  masterGain.gain.value = isMuted ? 0 : UmouSettings.get('volume',.72);

  cabinFilter = audioCtx.createBiquadFilter();
  cabinFilter.type = 'lowpass';
  cabinFilter.frequency.value = 18500;
  cabinFilter.Q.value = 0.65;

  // Dual Procedural Stereo Impulse Response (Outdoor + Tunnel Crossfade) with wet damping
  try {
    spatialConvolver = audioCtx.createConvolver();
    spatialWetGain = audioCtx.createGain();
    spatialWetGain.gain.value = 0.10;
    spatialDryGain = audioCtx.createGain();
    spatialDryGain.gain.value = 0.94;
    tunnelConvolver = audioCtx.createConvolver();
    tunnelConvolver.buffer = buildProceduralIR(audioCtx, 'tunnel');
    tunnelWetGain = audioCtx.createGain();
    tunnelWetGain.gain.value = 0.0;
    reverbDampLP = audioCtx.createBiquadFilter();
    reverbDampLP.type = 'lowpass';
    reverbDampLP.frequency.value = 3200;
    reverbDampLP.Q.value = 0.7;

    updateSpatialIR(activeWorld || 'docks');

    comp.connect(spatialDryGain);
    spatialDryGain.connect(bassBoost);
    comp.connect(spatialConvolver);
    spatialConvolver.connect(spatialWetGain);
    spatialWetGain.connect(reverbDampLP);
    comp.connect(tunnelConvolver);
    tunnelConvolver.connect(tunnelWetGain);
    tunnelWetGain.connect(reverbDampLP);
    reverbDampLP.connect(bassBoost);
  } catch (e) {
    comp.connect(bassBoost);
  }
  bassBoost.connect(micPresence);
  micPresence.connect(airTame);
  airTame.connect(cabinFilter);
  cabinFilter.connect(masterGain);
  masterGain.connect(audioCtx.destination);

  const bufSize = audioCtx.sampleRate * 2;
  noiseBufferGlobal = audioCtx.createBuffer(1, bufSize, audioCtx.sampleRate);
  const out = noiseBufferGlobal.getChannelData(0);
  for (let i = 0; i < bufSize; i++) out[i] = Math.random() * 2 - 1;

  window.__activeAudioMode = 'none'; // 'none' | 'worklet' | 'fallback'
  function stopFallbackEngine() {
    if (window.__fallbackProc) {
      try { window.__fallbackProc.onaudioprocess = null; window.__fallbackProc.disconnect(); } catch (e) {}
      window.__fallbackProc = null;
    }
    window.__fallbackKernel = null;
    if (window.__fallbackOsc) {
      try { window.__fallbackOsc.osc.stop(); window.__fallbackOsc.g.disconnect(); } catch (e) {}
      window.__fallbackOsc = null;
    }
    window.__engineFallbackActive = false;
  }
  function stopWorkletEngine() {
    if (window.__engineWorkletNode) {
      try { window.__engineWorkletNode.port.onmessage = null; window.__engineWorkletNode.disconnect(); } catch (e) {}
      window.__engineWorkletNode = null;
    }
  }

  function startFallbackEngine() {
    if (window.__activeAudioMode === 'worklet' || window.__activeAudioMode === 'fallback' || !audioCtx) return;
    window.__activeAudioMode = 'fallback';
    window.__engineFallbackActive = true;
    if (typeof audioCtx.createScriptProcessor === 'function') {
      const proc = audioCtx.createScriptProcessor(1024, 0, 2);
      window.__fallbackProc = proc;
      const kernel = new WaveguideEngineKernel(audioCtx.sampleRate);
      window.__fallbackKernel = kernel;
      proc.onaudioprocess = (ev) => {
        kernel.renderStereoBlock(ev.outputBuffer.getChannelData(0), ev.outputBuffer.getChannelData(1));
      };
      proc.connect(comp);
    } else {
      const osc = audioCtx.createOscillator();
      osc.type = 'sawtooth';
      const lp = audioCtx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 420;
      const g = audioCtx.createGain(); g.gain.value = 0.15;
      osc.connect(lp); lp.connect(g); g.connect(comp);
      osc.start();
      window.__fallbackOsc = { osc, lp, g };
    }
  }

  if (audioCtx.audioWorklet && typeof Blob !== 'undefined' && typeof AudioWorkletNode !== 'undefined') {
    try {
      const workletCode = WaveguideEngineKernel.toString() + `
        class EngineSynthProcessor extends AudioWorkletProcessor {
          constructor() {
            super();
            this.kernel = new WaveguideEngineKernel(sampleRate);
            this.port.onmessage = (e) => { this.kernel.applyState(e.data); };
          }
          process(inputs, outputs) {
            const out = outputs[0];
            if (!out || !out[0]) return true;
            if (out[1]) this.kernel.renderStereoBlock(out[0], out[1]);
            else this.kernel.renderBlock(out[0]);
            return true;
          }
        }
        registerProcessor('engine-synth-processor', EngineSynthProcessor);
      `;
      const blobUrl = URL.createObjectURL(new Blob([workletCode], { type: 'application/javascript' }));
      // Watchdog: if AudioWorklet hasn't loaded within 450ms, start fallback exclusively
      setTimeout(() => {
        if (window.__activeAudioMode === 'none') {
          startFallbackEngine();
        }
      }, 450);
      audioCtx.audioWorklet.addModule(blobUrl).then(() => {
        // If fallback started while Worklet was loading, cleanly tear down fallback before activating Worklet
        if (window.__activeAudioMode === 'fallback') {
          stopFallbackEngine();
        }
        const node = new AudioWorkletNode(audioCtx, 'engine-synth-processor', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] });
        node.onprocessorerror = () => {
          stopWorkletEngine();
          window.__activeAudioMode = 'none';
          startFallbackEngine();
        };
        node.connect(comp);
        window.__engineWorkletNode = node;
        window.__activeAudioMode = 'worklet';
        URL.revokeObjectURL(blobUrl);
      }).catch(() => {
        URL.revokeObjectURL(blobUrl);
        startFallbackEngine();
      });
    } catch (e) {
      startFallbackEngine();
    }
  } else {
    startFallbackEngine();
  }

}

function playBovOrPop(isPop) {
  if (!audioCtx || isMuted || !noiseBufferGlobal) return;
  const now = audioCtx.currentTime;
  if (isPop) {
    const osc = audioCtx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.085);
    const og = audioCtx.createGain();
    og.gain.setValueAtTime(0.14, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(og); og.connect(masterComp || masterGain);
    osc.start(now); osc.stop(now + 0.095);

    const nSrc = audioCtx.createBufferSource();
    nSrc.buffer = noiseBufferGlobal;
    const bp = audioCtx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(680, now);
    bp.frequency.exponentialRampToValueAtTime(140, now + 0.09);
    bp.Q.value = 1.6;
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.10);
    nSrc.connect(bp); bp.connect(g); g.connect(masterComp || masterGain);
    nSrc.start(now); nSrc.stop(now + 0.105);
  } else {
    // Physical BOV flutter proportional to released manifold pressure
    const boostScale = THREE.MathUtils.clamp(0.4 + Math.max(0, state.boost) * 0.7, 0.4, 1.3);
    for (let p = 0; p < 4; p++) {
      const t = now + p * 0.052;
      const nSrc = audioCtx.createBufferSource();
      nSrc.buffer = noiseBufferGlobal;
      const bp = audioCtx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2150 - p * 310, t);
      bp.Q.value = 4.2;
      const g = audioCtx.createGain();
      g.gain.setValueAtTime((0.06 * boostScale) / (p * 0.75 + 1), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.048);
      nSrc.connect(bp); bp.connect(g); g.connect(masterComp || masterGain);
      nSrc.start(t); nSrc.stop(t + 0.052);
    }
  }
}

function playShiftClunk() {
  if (!audioCtx || isMuted) return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(125, now);
  osc.frequency.exponentialRampToValueAtTime(52, now + 0.055);
  const g = audioCtx.createGain();
  g.gain.setValueAtTime(0.09, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
  osc.connect(g); g.connect(masterComp || masterGain);
  osc.start(now); osc.stop(now + 0.065);
}


const PASSBY_CAR_TYPES = [
  // 0: I6 Twin-Turbo (RB26 style)
  { baseMin: 86, baseMax: 106, harmMul: 2.0, subMul: 0.5, harmType: 'triangle', harmGain: 0.52, bodyHz: 135, lpPeak: 1450, spdMin: 46, spdMax: 74 },
  // 1: High-rev NA I4
  { baseMin: 126, baseMax: 152, harmMul: 2.0, subMul: 0.5, harmType: 'sawtooth', harmGain: 0.34, bodyHz: 175, lpPeak: 1750, spdMin: 42, spdMax: 66 },
  // 2: Deep V8 / Big Bore
  { baseMin: 62, baseMax: 78, harmMul: 1.5, subMul: 0.5, harmType: 'triangle', harmGain: 0.62, bodyHz: 95, lpPeak: 1100, spdMin: 44, spdMax: 70 },
  // 3: 3-Cyl Kei / Compact Turbo
  { baseMin: 110, baseMax: 134, harmMul: 1.5, subMul: 0.75, harmType: 'triangle', harmGain: 0.48, bodyHz: 155, lpPeak: 1480, spdMin: 36, spdMax: 56 },
  // 4: Flat / V6 Sport
  { baseMin: 98, baseMax: 122, harmMul: 3.0, subMul: 0.5, harmType: 'triangle', harmGain: 0.30, bodyHz: 145, lpPeak: 1620, spdMin: 48, spdMax: 76 }
];

let passByShaperCurve = null;
function getPassByShaperCurve() {
  if (passByShaperCurve) return passByShaperCurve;
  const n = 256;
  passByShaperCurve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    passByShaperCurve[i] = Math.tanh(1.75 * x + 0.22 * x * x);
  }
  return passByShaperCurve;
}

const ambientCarNextMs = [0, 0, 0, 0, 0];
function playMenuPassByCar(typeIdx) {
  if (!audioCtx || isMuted || !noiseBufferGlobal) return 3500;
  const spec = PASSBY_CAR_TYPES[typeIdx % PASSBY_CAR_TYPES.length];
  const t0 = audioCtx.currentTime + 0.03;
  const dir = Math.random() < 0.5 ? 1 : -1;
  const isVeryDistant = Math.random() < 0.48; // ~half of passes are far across the track
  const speedMs = spec.spdMin + Math.random() * (spec.spdMax - spec.spdMin);
  const totalDur = (isVeryDistant ? 6.8 : 5.2) + Math.random() * 2.6; // 5.2 - 9.4s
  const peakU = 0.46 + Math.random() * 0.10;
  const tPeak = t0 + totalDur * peakU;
  const tEnd = t0 + totalDur;

  const baseFreq = spec.baseMin + Math.random() * (spec.baseMax - spec.baseMin);
  const dopplerRatio = 1 + speedMs / 340;
  const fStart = baseFreq * 0.64 * dopplerRatio;
  const fPeakPre = baseFreq * 1.06 * dopplerRatio * 0.96;
  const fRecede = (baseFreq * 1.10) / dopplerRatio;

  const pan = audioCtx.createStereoPanner ? audioCtx.createStereoPanner() : null;
  const panSpan = isVeryDistant ? 0.62 : 0.88;
  if (pan) {
    pan.pan.setValueAtTime(-panSpan * dir, t0);
    pan.pan.linearRampToValueAtTime(0, tPeak);
    pan.pan.linearRampToValueAtTime(panSpan * dir, tEnd);
    pan.connect(masterComp || masterGain);
  }
  const dest = pan || (masterComp || masterGain);

  const osc1 = audioCtx.createOscillator();
  osc1.type = 'sawtooth';
  const osc2 = audioCtx.createOscillator();
  osc2.type = spec.harmType;
  const oscSub = audioCtx.createOscillator();
  oscSub.type = 'sine';

  // Occasional realistic upshift during approach or after pass-by
  const doShift = Math.random() < 0.55;
  const shiftU = doShift ? (Math.random() < 0.5 ? (0.30 + Math.random() * 0.08) : (0.64 + Math.random() * 0.08)) : -1;
  const schedulePitch = (osc, mul) => {
    osc.frequency.setValueAtTime(fStart * mul, t0);
    if (shiftU > 0 && shiftU < peakU) {
      const tSh = t0 + totalDur * shiftU;
      const fPreSh = fStart * Math.pow(fPeakPre / fStart, shiftU / peakU) * 1.08;
      osc.frequency.exponentialRampToValueAtTime(fPreSh * mul, tSh);
      osc.frequency.exponentialRampToValueAtTime(fPreSh * 0.76 * mul, tSh + 0.09);
      osc.frequency.exponentialRampToValueAtTime(fPeakPre * mul, tPeak - 0.25);
    } else {
      osc.frequency.exponentialRampToValueAtTime(fPeakPre * mul, tPeak - 0.25);
    }
    if (shiftU > peakU) {
      const tSh = t0 + totalDur * shiftU;
      osc.frequency.exponentialRampToValueAtTime(fRecede * 1.05 * mul, tSh);
      osc.frequency.exponentialRampToValueAtTime(fRecede * 0.78 * mul, tSh + 0.09);
      osc.frequency.exponentialRampToValueAtTime(fRecede * 0.88 * mul, tEnd);
    } else {
      osc.frequency.exponentialRampToValueAtTime(fRecede * mul, tPeak + 0.50);
      osc.frequency.exponentialRampToValueAtTime(fRecede * 1.04 * mul, tEnd);
    }
  };
  schedulePitch(osc1, 1.0);
  schedulePitch(osc2, spec.harmMul);
  schedulePitch(oscSub, spec.subMul);

  // Subtle mechanical combustion flutter LFO
  const lfo = audioCtx.createOscillator();
  lfo.frequency.value = 15 + Math.random() * 8;
  const lfoGain = audioCtx.createGain();
  lfoGain.gain.value = 18;
  lfo.connect(lfoGain);
  lfoGain.connect(osc1.detune);
  lfoGain.connect(osc2.detune);

  const g1 = audioCtx.createGain(); g1.gain.value = 0.78;
  const g2 = audioCtx.createGain(); g2.gain.value = spec.harmGain * 0.68;
  const gSub = audioCtx.createGain(); gSub.gain.value = 0.42;

  // Nonlinear exhaust saturation + muffler body resonance + distance air absorption
  const shaper = audioCtx.createWaveShaper();
  shaper.curve = getPassByShaperCurve();
  const bodyRes = audioCtx.createBiquadFilter();
  bodyRes.type = 'peaking';
  bodyRes.frequency.value = spec.bodyHz;
  bodyRes.Q.value = 1.6;
  bodyRes.gain.value = 4.5;

  const lp = audioCtx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 0.65;
  const farCut = isVeryDistant ? 115 : 145;
  const peakCut = isVeryDistant ? (480 + Math.random() * 260) : (spec.lpPeak + Math.random() * 220);
  lp.frequency.setValueAtTime(farCut, t0);
  lp.frequency.exponentialRampToValueAtTime(farCut * 2.1, t0 + totalDur * 0.28);
  lp.frequency.exponentialRampToValueAtTime(peakCut, tPeak);
  lp.frequency.exponentialRampToValueAtTime(farCut * 1.9, t0 + totalDur * 0.74);
  lp.frequency.exponentialRampToValueAtTime(farCut * 0.9, tEnd);

  const peakAmp = isVeryDistant ? (0.009 + Math.random() * 0.005) : (0.015 + Math.random() * 0.008);
  const N_CURVE = 72;
  const engCurve = new Float32Array(N_CURVE);
  const airCurve = new Float32Array(N_CURVE);
  const widthTerm = isVeryDistant ? 0.24 : 0.16;
  for (let k = 0; k < N_CURVE; k++) {
    const u = k / (N_CURVE - 1);
    const distTerm = (u - peakU) / widthTerm;
    const invDist = 1.0 / (1.0 + distTerm * distTerm);
    const edgeIn = Math.min(1.0, u / 0.16);
    const edgeOut = Math.min(1.0, (1.0 - u) / 0.18);
    const taper = (0.5 - 0.5 * Math.cos(Math.PI * edgeIn)) * (0.5 - 0.5 * Math.cos(Math.PI * edgeOut));
    const env = invDist * taper;
    const shiftDip = (shiftU > 0 && Math.abs(u - shiftU) < 0.018) ? 0.45 : 1.0;
    engCurve[k] = peakAmp * env * shiftDip;
    airCurve[k] = peakAmp * (isVeryDistant ? 0.22 : 0.38) * Math.pow(env, 1.2);
  }

  const engGain = audioCtx.createGain();
  engGain.gain.setValueAtTime(0, t0);
  engGain.gain.setValueCurveAtTime(engCurve, t0, totalDur);

  osc1.connect(g1); g1.connect(shaper);
  osc2.connect(g2); g2.connect(shaper);
  oscSub.connect(gSub); gSub.connect(shaper);
  shaper.connect(bodyRes);
  bodyRes.connect(lp);
  lp.connect(engGain);
  engGain.connect(dest);
  if (spatialConvolver && isVeryDistant) {
    const revSend = audioCtx.createGain();
    revSend.gain.value = 0.24;
    engGain.connect(revSend);
    revSend.connect(spatialConvolver);
  }

  osc1.start(t0); osc1.stop(tEnd + 0.04);
  osc2.start(t0); osc2.stop(tEnd + 0.04);
  oscSub.start(t0); oscSub.stop(tEnd + 0.04);
  lfo.start(t0); lfo.stop(tEnd + 0.04);

  const nSrc = audioCtx.createBufferSource();
  nSrc.buffer = noiseBufferGlobal;
  nSrc.loop = true;
  const bp = audioCtx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 0.80;
  bp.frequency.setValueAtTime(320, t0);
  bp.frequency.exponentialRampToValueAtTime(isVeryDistant ? 680 : 1200, tPeak);
  bp.frequency.exponentialRampToValueAtTime(240, tEnd);

  const nGain = audioCtx.createGain();
  nGain.gain.setValueAtTime(0, t0);
  nGain.gain.setValueCurveAtTime(airCurve, t0, totalDur);

  nSrc.connect(bp);
  bp.connect(nGain);
  nGain.connect(dest);
  nSrc.start(t0, Math.random() * 1.5); nSrc.stop(tEnd + 0.04);

  return totalDur * 1000;
}


let nextDistantRoamMs = 0;
let lastPassByStartMs = 0;
function playDistantCircuitCar() {
  if (!audioCtx || isMuted || !noiseBufferGlobal) return 22000;
  const spec = PASSBY_CAR_TYPES[Math.floor(Math.random() * PASSBY_CAR_TYPES.length)];
  const totalDur = 22.0 + Math.random() * 8.0; // 22 - 30s continuous distant stint
  const t0 = audioCtx.currentTime + 0.05;
  const tEnd = t0 + totalDur;
  const dir = Math.random() < 0.5 ? 1 : -1;

  const pan = audioCtx.createStereoPanner ? audioCtx.createStereoPanner() : null;
  if (pan) {
    pan.pan.setValueAtTime(-0.36 * dir, t0);
    pan.pan.linearRampToValueAtTime(0.36 * dir, tEnd);
    pan.connect(masterComp || masterGain);
  }
  const dest = pan || (masterComp || masterGain);

  const osc1 = audioCtx.createOscillator();
  osc1.type = 'sawtooth';
  const osc2 = audioCtx.createOscillator();
  osc2.type = spec.harmType;
  const oscSub = audioCtx.createOscillator();
  oscSub.type = 'sine';

  // Continuous distant circuit driving: multi-gear upshifts on straights + braking downshift blips for corners
  const baseFreq = spec.baseMin + Math.random() * (spec.baseMax - spec.baseMin);
  const pitchEvents = []; // { t, mul }
  const gainDips = [];    // { t, width, depth }
  let tCur = 0;
  let curMul = 0.72;
  while (tCur < totalDur - 1.2) {
    const r = Math.random();
    if (r < 0.58) {
      // Pull hard through a gear then crisp upshift
      const leg = 1.8 + Math.random() * 2.2;
      const tShift = Math.min(totalDur - 0.6, tCur + leg);
      const topMul = Math.min(1.55, curMul * (1.26 + Math.random() * 0.22));
      pitchEvents.push({ t: tShift, mul: topMul });
      gainDips.push({ t: tShift / totalDur, w: 0.008, d: 0.38 });
      curMul = Math.max(0.68, topMul * 0.72);
      pitchEvents.push({ t: Math.min(totalDur, tShift + 0.10), mul: curMul });
      tCur = tShift + 0.12;
    } else {
      // Corner entry: lift off + heel-toe downshift blip + corner exit acceleration
      const decelDur = 1.1 + Math.random() * 0.8;
      const tApex = Math.min(totalDur - 0.8, tCur + decelDur);
      const midDrop = Math.max(0.56, curMul * 0.78);
      const tBlip = tCur + decelDur * 0.55;
      pitchEvents.push({ t: tBlip - 0.05, mul: midDrop });
      pitchEvents.push({ t: tBlip + 0.04, mul: midDrop * 1.24 }); // rev-match blip!
      curMul = Math.max(0.60, midDrop * 0.92);
      pitchEvents.push({ t: tApex, mul: curMul });
      tCur = tApex;
    }
  }

  const applyTrajectory = (osc, mult) => {
    osc.frequency.setValueAtTime(baseFreq * 0.72 * mult, t0);
    for (const ev of pitchEvents) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, baseFreq * ev.mul * mult), t0 + ev.t);
    }
  };
  applyTrajectory(osc1, 1.0);
  applyTrajectory(osc2, spec.harmMul);
  applyTrajectory(oscSub, spec.subMul);

  const lfo = audioCtx.createOscillator();
  lfo.frequency.value = 14 + Math.random() * 7;
  const lfoGain = audioCtx.createGain();
  lfoGain.gain.value = 15;
  lfo.connect(lfoGain);
  lfoGain.connect(osc1.detune);
  lfoGain.connect(osc2.detune);

  const g1 = audioCtx.createGain(); g1.gain.value = 0.76;
  const g2 = audioCtx.createGain(); g2.gain.value = spec.harmGain * 0.58;
  const gSub = audioCtx.createGain(); gSub.gain.value = 0.45;

  const shaper = audioCtx.createWaveShaper();
  shaper.curve = getPassByShaperCurve();
  const lp = audioCtx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 0.65;
  lp.frequency.setValueAtTime(210, t0);
  lp.frequency.linearRampToValueAtTime(380 + Math.random() * 140, t0 + totalDur * 0.5);
  lp.frequency.linearRampToValueAtTime(200, tEnd);

  // Smooth crossfade-friendly envelope (3.5s fade-in, steady distant presence, 3.5s fade-out)
  const N_C = 96;
  const curve = new Float32Array(N_C);
  const peakAmp = 0.0062 + Math.random() * 0.0025;
  for (let k = 0; k < N_C; k++) {
    const u = k / (N_C - 1);
    const fadeIn = Math.min(1.0, u / 0.14);
    const fadeOut = Math.min(1.0, (1.0 - u) / 0.14);
    const swell = 0.76 + 0.24 * Math.sin(Math.PI * u * 3.0 + 0.5);
    let env = (0.5 - 0.5 * Math.cos(Math.PI * fadeIn)) * (0.5 - 0.5 * Math.cos(Math.PI * fadeOut)) * swell;
    for (const gd of gainDips) {
      if (Math.abs(u - gd.t) < gd.w) env *= gd.d;
    }
    curve[k] = peakAmp * env;
  }
  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(0, t0);
  gain.gain.setValueCurveAtTime(curve, t0, totalDur);

  osc1.connect(g1); g1.connect(shaper);
  osc2.connect(g2); g2.connect(shaper);
  oscSub.connect(gSub); gSub.connect(shaper);
  shaper.connect(lp);
  lp.connect(gain);
  gain.connect(dest);
  if (spatialConvolver) {
    const revSend = audioCtx.createGain();
    revSend.gain.value = 0.38;
    gain.connect(revSend);
    revSend.connect(spatialConvolver);
  }
  osc1.start(t0); osc1.stop(tEnd + 0.06);
  osc2.start(t0); osc2.stop(tEnd + 0.06);
  oscSub.start(t0); oscSub.stop(tEnd + 0.06);
  lfo.start(t0); lfo.stop(tEnd + 0.06);
  return totalDur * 1000;
}

function updateAmbientPassByAudio(nowMs) {
  if (!(menuActive || pauseActive) || !audioCtx || audioCtx.state !== 'running' || isMuted) {
    return;
  }
  if (ambientCarNextMs[0] <= 0) {
    // Stagger initial arrivals wide apart so they don't clump
    const initOffsets = [600, 4200, 8100, 12400, 16800];
    for (let i = 0; i < 5; i++) {
      ambientCarNextMs[i] = nowMs + initOffsets[i] + Math.random() * 1600;
    }
    nextDistantRoamMs = nowMs + 250;
    return;
  }
  for (let i = 0; i < 5; i++) {
    if (nowMs >= ambientCarNextMs[i]) {
      // Anti-clump guard: usually keep >=2.4s spacing, with ~25% chance to overlap/race together
      if (nowMs - lastPassByStartMs < 2400 && Math.random() < 0.75) {
        ambientCarNextMs[i] = nowMs + 2200 + Math.random() * 3800;
        continue;
      }
      const durMs = playMenuPassByCar(i);
      lastPassByStartMs = nowMs;
      ambientCarNextMs[i] = nowMs + durMs + (5500 + Math.random() * 11500);
    }
  }
  // Continuous crossfaded distant track runner (always audible far away with gear shifts)
  if (nowMs >= nextDistantRoamMs) {
    const roamDurMs = playDistantCircuitCar();
    nextDistantRoamMs = nowMs + roamDurMs * 0.84; // 16% overlap crossfade = uninterrupted distant running
  }
}

function playHandbrakeClick() {
  if (!audioCtx || isMuted || !noiseBufferGlobal) return;
  const now = audioCtx.currentTime;
  for (let r = 0; r < 2; r++) {
    const t = now + r * 0.028;
    const nSrc = audioCtx.createBufferSource();
    nSrc.buffer = noiseBufferGlobal;
    const bp = audioCtx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1850 + r * 350;
    bp.Q.value = 6.0;
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.02);
    nSrc.connect(bp); bp.connect(g); g.connect(masterComp || masterGain);
    nSrc.start(t); nSrc.stop(t + 0.024);
  }
}

function playImpactSound(intensity = 0.6) {
  if (!audioCtx || isMuted || !noiseBufferGlobal) return;
  const nowMs = performance.now();
  if (nowMs - lastImpactAudioTime < 180) return;
  lastImpactAudioTime = nowMs;
  const now = audioCtx.currentTime;
  const amp = THREE.MathUtils.clamp(intensity, 0.15, 1.0);
  const osc = audioCtx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(105, now);
  osc.frequency.exponentialRampToValueAtTime(34, now + 0.14);
  const og = audioCtx.createGain();
  og.gain.setValueAtTime(0.35 * amp, now);
  og.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
  osc.connect(og); og.connect(masterComp || masterGain);
  osc.start(now); osc.stop(now + 0.16);

  const nSrc = audioCtx.createBufferSource();
  nSrc.buffer = noiseBufferGlobal;
  const bp = audioCtx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 460;
  bp.Q.value = 1.5;
  const ng = audioCtx.createGain();
  ng.gain.setValueAtTime(0.28 * amp, now);
  ng.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
  nSrc.connect(bp); bp.connect(ng); ng.connect(masterComp || masterGain);
  nSrc.start(now); nSrc.stop(now + 0.14);
}

['pointerdown', 'touchstart', 'keydown'].forEach((evName) => {
  window.addEventListener(evName, () => {
    if (!audioCtx || audioCtx.state === 'suspended') initAudio();
  }, { passive: true });
});

document.getElementById('btn-mute').addEventListener('click', () => {
  initAudio();
  isMuted = !isMuted;
  document.getElementById('btn-mute').textContent = isMuted ? 'MUTE' : 'SND';
  if (audioCtx && masterGain) {
    masterGain.gain.setTargetAtTime(isMuted ? 0 : UmouSettings.get('volume',.72), audioCtx.currentTime, 0.04);
  }
});

