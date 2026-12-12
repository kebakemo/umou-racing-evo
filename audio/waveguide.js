'use strict';
class WaveguideEngineKernel {
  constructor(sr) {
    this.sr = sr || 48000;
    this.crankPhase = 0;
    this.rngState = 1234567;
    // Exhaust & Intake waveguide ring buffers (ZERO GC)
    this.cylFwd = Array.from({length: 6}, () => new Float32Array(512));
    this.cylBack = Array.from({length: 6}, () => new Float32Array(512));
    this.cylPtr = new Int32Array(6);
    this.fpFwd = new Float32Array(2048);
    this.fpBack = new Float32Array(2048);
    this.fpPtr = 0;
    this.tpFwd = new Float32Array(1024);
    this.tpBack = new Float32Array(1024);
    this.tpPtr = 0;

    // 5 Independent Spatial Emitter Propagation Ring Buffers (32768 smp = 0.68s = 234m at 48kHz)
    this.EMIT_MASK = 32767;
    this.emitBufs = Array.from({length: 5}, () => new Float32Array(32768));
    this.emitPtr = 0;

    // Per-emitter smoothed spatial path parameters (L, R, Ground, Wall, AirLP)
    this.sDelL = new Float32Array([480, 480, 480, 480, 480]);
    this.sDelR = new Float32Array([480, 480, 480, 480, 480]);
    this.sGainL = new Float32Array([0.5, 0.2, 0.2, 0.15, 0.15]);
    this.sGainR = new Float32Array([0.5, 0.2, 0.2, 0.15, 0.15]);
    this.sDelGnd = new Float32Array([520, 520, 520, 520, 520]);
    this.sGainGnd = new Float32Array([0.1, 0.05, 0.05, 0.04, 0.04]);
    this.sDelWall = new Float32Array([1400, 1400, 1400, 1400, 1400]);
    this.sGainWall = new Float32Array([0, 0, 0, 0, 0]);
    this.sAirAlpha = new Float32Array([0.85, 0.85, 0.85, 0.85, 0.85]);

    this.tDelL = new Float32Array([480, 480, 480, 480, 480]);
    this.tDelR = new Float32Array([480, 480, 480, 480, 480]);
    this.tGainL = new Float32Array([0.5, 0.2, 0.2, 0.15, 0.15]);
    this.tGainR = new Float32Array([0.5, 0.2, 0.2, 0.15, 0.15]);
    this.tDelGnd = new Float32Array([520, 520, 520, 520, 520]);
    this.tGainGnd = new Float32Array([0.1, 0.05, 0.05, 0.04, 0.04]);
    this.tDelWall = new Float32Array([1400, 1400, 1400, 1400, 1400]);
    this.tGainWall = new Float32Array([0, 0, 0, 0, 0]);
    this.tAirAlpha = new Float32Array([0.85, 0.85, 0.85, 0.85, 0.85]);

    this.lpAirL = new Float32Array(5);
    this.lpAirR = new Float32Array(5);

    // Filter & Resonator states
    this.lpExh = 0; this.lpExh2 = 0; this.lpExh3 = 0; this.lpExh4 = 0; this.lpGas = 0; this.lpWall = 0; this.lpTurb = 0;
    this.dcXL = 0; this.dcYL = 0; this.dcXR = 0; this.dcYR = 0;
    this.micHpXL = 0; this.micHpYL = 0; this.micHpXR = 0; this.micHpYR = 0;
    this.camWindLp = 0;
    this.helmX1 = 0; this.helmX2 = 0; this.helmY1 = 0; this.helmY2 = 0;
    this.inResX1 = 0; this.inResX2 = 0; this.inResY1 = 0; this.inResY2 = 0;
    this.turbPhase = 0; this.gearPhase = 0; this.bovPhase = 0;
    this.cylJitter = new Float32Array([1.0, 0.98, 1.02, 0.99, 1.01, 0.97]);
    this.cylPrevP = new Float32Array(6);
    this.popEnv = 0; this.overrunArm = 0; this.prevThrAudio = 0;
    this.bodyResX1 = 0; this.bodyResX2 = 0; this.bodyResY1 = 0; this.bodyResY2 = 0;
    this.subResX1 = 0; this.subResX2 = 0; this.subResY1 = 0; this.subResY2 = 0;
    this.fm42X1 = 0; this.fm42X2 = 0; this.fm42Y1 = 0; this.fm42Y2 = 0;
    this.fm195X1 = 0; this.fm195X2 = 0; this.fm195Y1 = 0; this.fm195Y2 = 0;
    this.fm420X1 = 0; this.fm420X2 = 0; this.fm420Y1 = 0; this.fm420Y2 = 0;
    this.fm740X1 = 0; this.fm740X2 = 0; this.fm740Y1 = 0; this.fm740Y2 = 0;
    this.flutterPhase = 0; this.vtEnv = 0; this.bpTurb = 0;

    // Smoothed engine parameters
    this.sRpm = 900; this.sThr = 0; this.sMap = 38; this.sBoost = -0.6;
    this.sTurboRpm = 0; this.sLoad = 0; this.sTransRpm = 900; this.sTransT = 0;
    this.sExhTemp = 320; this.sBov = 0; this.sCamWind = 0;
    this.tRpm = 900; this.tThr = 0; this.tMap = 38; this.tBoost = -0.6;
    this.tTurboRpm = 0; this.tLoad = 0; this.tTransRpm = 900; this.tTransT = 0;
    this.tExhTemp = 320; this.tBov = 0; this.tCamWind = 0;

    this.fuelCut = false; this.isMuted = false;
    this.gExh = 1; this.gInt = 0.08; this.gMech = 1; this.gGear = 1; this.gTurbo = 1;
    this.cylCount = 6; this.turboBlades = 10; this.gearTeeth = 14;
    this.cylLengthsM = [0.54, 0.52, 0.50, 0.50, 0.52, 0.54];
    this.cylGains = [1.01, 0.99, 1.02, 0.98, 1.01, 0.99];
    this.cylBrightness = [1.0, 1.0, 1.0, 1.0, 1.0, 1.0];
    this.cylPulseWidths = [2.15, 2.18, 2.12, 2.20, 2.14, 2.17];
    this.frontPipeM = 1.38; this.tailPipeM = 0.44;
    this.helmholtzHz = 118; this.intakeHelmholtzHz = 185; this.exhaustDamp = 0.84;
    this.warpFade = 0;
  }
  rand() {
    this.rngState = (this.rngState * 1664525 + 1013904223) | 0;
    return ((this.rngState >>> 0) / 4294967296) * 2 - 1;
  }
  readDelay(buf, ptr, mask, dSamples) {
    const d = Math.max(1, Math.min(mask - 2, dSamples));
    const i0 = Math.floor(d);
    const frac = d - i0;
    const idx0 = (ptr - i0) & mask;
    const idx1 = (ptr - i0 - 1) & mask;
    return buf[idx0] + (buf[idx1] - buf[idx0]) * frac;
  }
  applyState(d) {
    if (!d) return;
    this.tRpm = d.rpm; this.tThr = d.throttle; this.tMap = d.mapKpa || 101;
    this.tBoost = d.boost; this.tTurboRpm = d.turboRpm || 0;
    this.tLoad = d.engineLoad || 0; this.tTransRpm = d.transRpm || 900;
    this.tTransT = d.transmittedTorque || 0; this.tExhTemp = d.exhaustTempC || 320;
    this.tBov = d.bovVentFlow || 0;
    this.tCamWind = d.camWindSpeed || 0;
    this.fuelCut = !!d.fuelCut; this.isMuted = !!d.isMuted;
    if (d.resetSmooth) {
      this.sRpm = this.tRpm; this.sThr = this.tThr; this.sMap = this.tMap;
      this.sBoost = this.tBoost; this.sTurboRpm = this.tTurboRpm; this.sLoad = this.tLoad;
      this.sTransRpm = this.tTransRpm; this.sTransT = this.tTransT;
    }
    if (d.srcGains) {
      this.gExh = d.srcGains.exh;
      this.gInt = d.srcGains.int;
      this.gMech = d.srcGains.mech;
      this.gGear = d.srcGains.gear;
      this.gTurbo = d.srcGains.turbo;
    }
    if (d.profile) {
      const p = d.profile;
      this.cylCount = p.cylinders;
      this.turboBlades = p.turboBlades || 0;
      this.gearTeeth = p.gearTeeth ? p.gearTeeth[Math.max(0, Math.min(4, (d.gear || 1) - 1))] : 18;
      this.cylLengthsM = p.cylLengthsM;
      this.cylGains = p.cylGains;
      this.cylBrightness = p.cylBrightness || [1.0, 1.0, 1.0, 1.0, 1.0, 1.0];
      this.cylPulseWidths = p.cylPulseWidths;
      this.frontPipeM = p.frontPipeM;
      this.tailPipeM = p.tailPipeM;
      this.helmholtzHz = p.helmholtzHz;
      this.intakeHelmholtzHz = p.intakeHelmholtzHz;
      this.exhaustDamp = p.exhaustDamp;
    }
    if (d.spatial) {
      const sp = d.spatial;
      for (let e = 0; e < 5; e++) {
        this.tDelL[e] = sp.delL[e];
        this.tDelR[e] = sp.delR[e];
        this.tGainL[e] = sp.gainL[e];
        this.tGainR[e] = sp.gainR[e];
        this.tDelGnd[e] = sp.delGnd[e];
        this.tGainGnd[e] = sp.gainGnd[e];
        this.tDelWall[e] = sp.delWall[e];
        this.tGainWall[e] = sp.gainWall[e];
        this.tAirAlpha[e] = sp.airAlpha[e];
      }
      if (sp.warpReset) {
        // Snap delays immediately on camera cut / map warp + apply brief fade to prevent Doppler spike!
        for (let e = 0; e < 5; e++) {
          this.sDelL[e] = this.tDelL[e]; this.sDelR[e] = this.tDelR[e];
          this.sDelGnd[e] = this.tDelGnd[e]; this.sDelWall[e] = this.tDelWall[e];
        }
        this.warpFade = 1.0;
      }
    }
  }
  renderBlock(buf) {
    // Mono convenience wrapper (used by legacy mono callers/tests)
    const tmpR = new Float32Array(buf.length);
    this.renderStereoBlock(buf, tmpR);
    for (let i = 0; i < buf.length; i++) buf[i] = 0.5 * (buf[i] + tmpR[i]);
  }
  renderStereoBlock(outL, outR) {
    const n = outL.length;
    if (this.isMuted) { outL.fill(0); outR.fill(0); return; }
    const sr = this.sr;
    const FOUR_PI = Math.PI * 4;
    const TWO_PI = Math.PI * 2;
    const CYL_3 = [0, (Math.PI * 4) / 3, (Math.PI * 8) / 3];
    const CYL_4 = [0, Math.PI, Math.PI * 2, Math.PI * 3];
    const CYL_6 = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3, Math.PI * 2, (Math.PI * 8) / 3, (Math.PI * 10) / 3];
    const offsets = this.cylCount === 3 ? CYL_3 : this.cylCount === 6 ? CYL_6 : CYL_4;
    const nCyl = this.cylCount;
    const pLerp = Math.min(1, 35 / sr);
    const delLerp = Math.min(1, 55 / sr);

    const wH = TWO_PI * this.helmholtzHz / sr;
    const alphaH = Math.sin(wH) / (2 * 3.5);
    const invA0H = 1 / (1 + alphaH);
    const b0H = alphaH * invA0H * 0.85;
    const a1H = (-2 * Math.cos(wH)) * invA0H;
    const a2H = (1 - alphaH) * invA0H;

    const wIn = TWO_PI * this.intakeHelmholtzHz / sr;
    const alphaIn = Math.sin(wIn) / (2 * 1.05);
    const invA0In = 1 / (1 + alphaIn);
    const b0In = alphaIn * invA0In * 0.65;
    const a1In = (-2 * Math.cos(wIn)) * invA0In;
    const a2In = (1 - alphaIn) * invA0In;

    const micHpCoeff = 1 - (TWO_PI * 42) / sr;

    // Precompute Multi-Formant Exhaust & Chassis Resonance Bank outside sample loop (zero per-sample trig)
    const wBody = TWO_PI * 148 / sr, bwBody = Math.sin(wBody) * 0.30, a0B = 1 + bwBody;
    const b0B = bwBody / a0B, a1B = (-2 * Math.cos(wBody)) / a0B, a2B = (1 - bwBody) / a0B;
    const wSub = TWO_PI * 82 / sr, bwSub = Math.sin(wSub) * 0.42, a0S = 1 + bwSub;
    const b0S = bwSub / a0S, a1S = (-2 * Math.cos(wSub)) / a0S, a2S = (1 - bwSub) / a0S;
    const w42 = TWO_PI * 44 / sr, bw42 = Math.sin(w42) * 0.45, a042 = 1 + bw42;
    const b042 = bw42 / a042, a142 = (-2 * Math.cos(w42)) / a042, a242 = (1 - bw42) / a042;
    const w195 = TWO_PI * 195 / sr, bw195 = Math.sin(w195) * 0.28, a0195 = 1 + bw195;
    const b0195 = bw195 / a0195, a1195 = (-2 * Math.cos(w195)) / a0195, a2195 = (1 - bw195) / a0195;
    const w420 = TWO_PI * 420 / sr, bw420 = Math.sin(w420) * 0.26, a0420 = 1 + bw420;
    const b0420 = bw420 / a0420, a1420 = (-2 * Math.cos(w420)) / a0420, a2420 = (1 - bw420) / a0420;
    const w740 = TWO_PI * 740 / sr, bw740 = Math.sin(w740) * 0.24, a0740 = 1 + bw740;
    const b0740 = bw740 / a0740, a1740 = (-2 * Math.cos(w740)) / a0740, a2740 = (1 - bw740) / a0740;

    for (let i = 0; i < n; i++) {
      this.sRpm += (this.tRpm - this.sRpm) * pLerp;
      this.sThr += (this.tThr - this.sThr) * pLerp;
      this.sMap += (this.tMap - this.sMap) * pLerp;
      this.sBoost += (this.tBoost - this.sBoost) * pLerp;
      this.sTurboRpm += (this.tTurboRpm - this.sTurboRpm) * pLerp;
      this.sLoad += (this.tLoad - this.sLoad) * pLerp;
      this.sTransRpm += (this.tTransRpm - this.sTransRpm) * pLerp;
      this.sTransT += (this.tTransT - this.sTransT) * pLerp;
      this.sExhTemp += (this.tExhTemp - this.sExhTemp) * pLerp;
      this.sBov += (this.tBov - this.sBov) * pLerp;
      this.sCamWind += (this.tCamWind - this.sCamWind) * pLerp;

      const rpm = Math.max(400, this.sRpm);
      const rpmNorm = Math.min(1, Math.max(0, (rpm - 800) / 7400));
      const dPhase = ((rpm / 60) * TWO_PI) / sr;
      this.crankPhase += dPhase;
      if (this.crankPhase >= FOUR_PI) this.crankPhase -= FOUR_PI;

      const cSound = 331.3 * Math.sqrt(1 + Math.max(20, this.sExhTemp) / 273.15);
      const mapNorm = Math.max(0.78, Math.min(1.60, 0.68 + (this.sMap / 101.325) * 0.45));
      const fuelScale = this.fuelCut ? 0.54 : 1.0;

      const rawRnd = this.rand();
      this.lpTurb += 0.16 * (rawRnd - this.lpTurb);
      this.bpTurb += 0.38 * ((rawRnd - this.lpTurb) - this.bpTurb);

      // Overrun / lift-off arming for authentic exhaust crackles & pops
      if (this.sThr > 0.28 && rpm > 2600) {
        this.overrunArm = Math.min(1.0, this.overrunArm + 0.0004);
      } else {
        this.overrunArm = Math.max(0.0, this.overrunArm - 0.000018);
      }
      if ((this.sThr < 0.05 && rpm > 4400 && this.overrunArm > 0.45) || (this.fuelCut && rpm > 5600)) {
        const popProb = (this.fuelCut ? 0.00006 : 0.00003) * (0.3 + 0.7 * this.overrunArm);
        if ((this.rand() + 1.0) * 0.5 < popProb) {
          this.popEnv = Math.min(0.65, this.popEnv + 0.30 + 0.25 * Math.abs(this.rand()));
        }
      }
      this.popEnv *= 0.9945;
      this.prevThrAudio = this.sThr;

      // 1. Per-cylinder blowdown pressure pulses with cycle-to-cycle combustion jitter
      let jSum = 0;
      let intakePulse = 0;
      const Y_cyl = 1.0;
      const Y_fp = 2.6;

      this.lpGas += 0.095 * (rawRnd - this.lpGas);
      for (let c = 0; c < nCyl; c++) {
        let p = this.crankPhase - offsets[c];
        if (p < 0) p += FOUR_PI;
        if (p < this.cylPrevP[c]) {
          this.cylJitter[c] = (c % 2 === 0 ? 1.05 : 0.95) + this.rand() * (0.045 + 0.025 * (1.0 - rpmNorm));
          this.vtEnv = Math.min(1.0, this.vtEnv + 0.45);
        }
        this.cylPrevP[c] = p;
        let cylExh = 0;
        const pw = this.cylPulseWidths[c] || 2.15;
        if (p < pw) {
          const u = p / pw;
          // Physical unipolar exhaust blowdown puff (no synthetic sine-stack buzz):
          // steep valve opening + smooth pressure decay + organic combustion turbulence
          const br = this.cylBrightness[c] || 1.0;
          const rise = Math.min(1.0, u / (0.14 / Math.max(0.85, br)));
          const puff = rise * rise * (3.0 - 2.0 * rise) * Math.exp((-3.1 * br) * u);
          const subTail = Math.sin(Math.PI * u) * (0.55 - 0.35 * u);
          const turb = (this.lpGas * 0.28 + this.bpTurb * 0.12) * (0.30 + 0.70 * this.sThr);
          const rawPulse = (puff * (0.68 + 0.32 * this.sLoad) + subTail * 0.24 + turb * puff) * this.cylGains[c] * this.cylJitter[c] * mapNorm * fuelScale;
          const drv = 1.25 + 0.85 * this.sLoad + 0.35 * rpmNorm;
          const xDrv = rawPulse * drv;
          cylExh = Math.tanh(xDrv + 0.16 * xDrv * xDrv) / drv;
        }
        let pIn = p - 2.6;
        if (pIn < 0) pIn += FOUR_PI;
        if (pIn < 1.8) {
          const uIn = pIn / 1.8;
          intakePulse += Math.sin(Math.PI * uIn) * (0.18 + 0.82 * this.sThr) * this.cylGains[c];
        }

        const ptrC = this.cylPtr[c];
        const dC = (this.cylLengthsM[c] / cSound) * sr;
        const pArriving = this.readDelay(this.cylFwd[c], ptrC, 511, dC);
        const pRefBack = this.readDelay(this.cylBack[c], ptrC, 511, dC);
        this.cylFwd[c][ptrC] = cylExh + 0.24 * pRefBack;
        jSum += Y_cyl * pArriving;
        this.cylPtr[c] = (ptrC + 1) & 511;
      }

      // 2. Exhaust Waveguide Emitter [0]
      const dFp = (this.frontPipeM / cSound) * sr;
      const dTp = (this.tailPipeM / cSound) * sr;
      const fpBackArr = this.readDelay(this.fpBack, this.fpPtr, 2047, dFp);
      const pJunction = (2 * jSum + 2 * Y_fp * fpBackArr) / (nCyl * Y_cyl + Y_fp);

      for (let c = 0; c < nCyl; c++) {
        const ptrPrev = (this.cylPtr[c] - 1) & 511;
        const pArr = this.readDelay(this.cylFwd[c], ptrPrev, 511, (this.cylLengthsM[c] / cSound) * sr);
        this.cylBack[c][ptrPrev] = (pJunction - pArr) * 0.42;
      }

      const turbAtten = this.turboBlades > 0 ? (1.0 - 0.20 * Math.min(1, this.sTurboRpm / 130000)) : 1.0;
      const fpWave = (pJunction - fpBackArr) * this.exhaustDamp * turbAtten;
      this.fpFwd[this.fpPtr] = fpWave;
      const fpArr = this.readDelay(this.fpFwd, this.fpPtr, 2047, dFp);

      // 2-pole (-12 dB/oct) dynamic sports-muffler filter: preserves upper combustion growl/howl while taming harshness
      const isTurboMuffled = this.turboBlades > 0;
      const mufCutoff = isTurboMuffled
        ? (260 + rpmNorm * (520 + 620 * this.sThr) + this.sThr * 240)
        : (320 + rpmNorm * (680 + 820 * this.sThr) + this.sThr * 310);
      const mufAlpha = Math.min(0.45, (TWO_PI * mufCutoff) / sr);
      this.lpExh  += mufAlpha * (fpArr - this.lpExh);
      this.lpExh2 += mufAlpha * (this.lpExh - this.lpExh2);
      const helmOut = b0H * (this.lpExh - this.helmX2) - a1H * this.helmY1 - a2H * this.helmY2;
      this.helmX2 = this.helmX1; this.helmX1 = this.lpExh;
      this.helmY2 = this.helmY1; this.helmY1 = helmOut;
      if (rpm < 2200) this.popEnv *= 0.85;
      const popBurst = this.popEnv > 0.02 ? Math.min(0.50, this.popEnv * (0.45 + 0.55 * Math.abs(this.lpTurb))) : 0;
      const tpIn = this.lpExh2 - helmOut * 0.44 + popBurst * 0.42;

      this.tpFwd[this.tpPtr] = tpIn;
      const tpArr = this.readDelay(this.tpFwd, this.tpPtr, 1023, dTp);
      this.lpWall += 0.24 * (tpArr - this.lpWall);
      const rOpen = -0.50 * this.lpWall;
      this.tpBack[this.tpPtr] = rOpen;
      this.fpBack[this.fpPtr] = Math.tanh(rOpen * 0.28);
      const pipeRaw = tpArr - rOpen;

      // Multi-formant acoustic body & exhaust chamber resonances (75Hz punch, 148Hz body, 195Hz warmth, 420Hz growl, 740Hz scream)
      const bodyRes = b0B * (pipeRaw - this.bodyResX2) - a1B * this.bodyResY1 - a2B * this.bodyResY2;
      this.bodyResX2 = this.bodyResX1; this.bodyResX1 = pipeRaw; this.bodyResY2 = this.bodyResY1; this.bodyResY1 = bodyRes;
      const subRes = b0S * (pipeRaw - this.subResX2) - a1S * this.subResY1 - a2S * this.subResY2;
      this.subResX2 = this.subResX1; this.subResX1 = pipeRaw; this.subResY2 = this.subResY1; this.subResY1 = subRes;
      const fm42 = b042 * (pipeRaw - this.fm42X2) - a142 * this.fm42Y1 - a242 * this.fm42Y2;
      this.fm42X2 = this.fm42X1; this.fm42X1 = pipeRaw; this.fm42Y2 = this.fm42Y1; this.fm42Y1 = fm42;
      const fm195 = b0195 * (pipeRaw - this.fm195X2) - a1195 * this.fm195Y1 - a2195 * this.fm195Y2;
      this.fm195X2 = this.fm195X1; this.fm195X1 = pipeRaw; this.fm195Y2 = this.fm195Y1; this.fm195Y1 = fm195;
      const fm420 = b0420 * (pipeRaw - this.fm420X2) - a1420 * this.fm420Y1 - a2420 * this.fm420Y2;
      this.fm420X2 = this.fm420X1; this.fm420X1 = pipeRaw; this.fm420Y2 = this.fm420Y1; this.fm420Y1 = fm420;
      const fm740 = b0740 * (pipeRaw - this.fm740X2) - a1740 * this.fm740Y1 - a2740 * this.fm740Y2;
      this.fm740X2 = this.fm740X1; this.fm740X1 = pipeRaw; this.fm740Y2 = this.fm740Y1; this.fm740Y1 = fm740;

      const pulseMod = 0.45 + 0.55 * Math.min(1.5, Math.abs(pipeRaw) * 2.2);
      const airRush = this.bpTurb * pulseMod * (0.010 + 0.048 * rpmNorm * rpmNorm * (0.25 + 0.75 * this.sLoad));
      const lowGrowlWeight = Math.pow(Math.max(0.0, 1.0 - rpmNorm * 0.85), 1.15);
      const highSingWeight = Math.pow(Math.max(0.0, rpmNorm - 0.35) / 0.65, 1.25);
      const burbleOrder = nCyl === 4 ? 1.0 : (nCyl === 3 ? 0.5 : 1.5);
      const burbleLope = 1.0 + (0.20 * lowGrowlWeight + 0.08 * this.sLoad) * Math.sin(this.crankPhase * burbleOrder);
      const overrunBurble = (this.sThr < 0.05 && rpm > 3600)
        ? (0.14 * Math.max(0, Math.sin(this.crankPhase * 0.5 + 0.7)) * (0.4 + 0.6 * Math.abs(this.lpGas)))
        : 0;
      const idlePresence = 1.0 + 0.28 * (1.0 - rpmNorm * 0.80);
      const growlGain = 0.16 + 0.20 * this.sLoad;
      const howlGain = 0.08 + 0.22 * highSingWeight * (0.35 + 0.65 * this.sThr);
      const formantSum = fm42 * 0.45 + subRes * 0.65 + bodyRes * 0.48 + fm195 * 0.26 + fm420 * growlGain + fm740 * howlGain;
      const exhMixed = ((pipeRaw * 1.28 + formantSum * 0.65) * burbleLope) * idlePresence + airRush + (popBurst * 0.22 + overrunBurble * 0.12);
      const exhaustSig = Math.tanh(exhMixed * (0.95 + 0.38 * this.sLoad)) * this.gExh;

      this.fpPtr = (this.fpPtr + 1) & 2047;
      this.tpPtr = (this.tpPtr + 1) & 1023;

      // 3. Intake Emitter [1] (natural airbox whoosh & subtle induction texture, no boomy sine horn)
      const inAir = (this.lpTurb * 0.08 + this.bpTurb * 0.16) * (0.15 + 0.85 * this.sThr);
      const inSrc = intakePulse * (0.32 + 0.30 * rpmNorm) + inAir;
      const inRes = b0In * (inSrc - this.inResX2) - a1In * this.inResY1 - a2In * this.inResY2;
      this.inResX2 = this.inResX1; this.inResX1 = inSrc;
      this.inResY2 = this.inResY1; this.inResY1 = inRes;
      const intakeSig = Math.tanh((inRes * 0.55 + inAir * 0.85) * (0.15 + 0.85 * this.sThr)) * this.gInt;

      // 4. Mechanical Block Emitter [2] (valve-train ticks + damped block thump, no continuous synth sine)
      this.vtEnv *= 0.982;
      const vtClick = (this.bpTurb * 0.018 + this.lpGas * 0.012) * this.vtEnv * (0.45 + 0.85 * rpmNorm);
      const mechSig = vtClick * this.gMech;

      const gearFreq = Math.min(0.40 * sr, (this.sTransRpm / 60) * this.gearTeeth * 0.28);
      this.gearPhase += (TWO_PI * gearFreq) / sr;
      if (this.gearPhase >= TWO_PI) this.gearPhase -= TWO_PI;
      const gearSig = Math.sin(this.gearPhase) * (0.014 + 0.010 * rpmNorm) * Math.min(1, Math.abs(this.sTransT) / 280) * this.gGear;

      // 5. Turbo Emitter [3] (mostly broadband compressor air rush + subtle blade whistle)
      let turboSig = 0;
      if (this.turboBlades > 0 && this.sTurboRpm > 12000) {
        const fBpf = (this.sTurboRpm / 60) * this.turboBlades;
        const nyqFade = Math.max(0, Math.min(1, 1.0 - (fBpf / (0.42 * sr))));
        const fSafe = Math.min(fBpf, 0.40 * sr);
        this.turbPhase += (TWO_PI * fSafe) / sr;
        if (this.turbPhase >= TWO_PI) this.turbPhase -= TWO_PI;
        const boostNorm = Math.max(0, (this.sBoost + 0.15) / 1.4);
        turboSig = (Math.sin(this.turbPhase) * 0.022 * boostNorm * nyqFade + this.bpTurb * 0.048 * boostNorm * this.sThr) * this.gTurbo;
      }
      if (this.sBov > 0.02) {
        // Real RB26 Compressor Surge / Wastegate Flutter ("Stututu..." 15Hz chatter + pitch drop)
        this.flutterPhase += (TWO_PI * (13.5 + 5.5 * this.sBov)) / sr;
        if (this.flutterPhase >= TWO_PI) this.flutterPhase -= TWO_PI;
        const chatter = Math.pow(0.5 + 0.5 * Math.cos(this.flutterPhase), 2.1);
        this.bovPhase += (TWO_PI * (960 + 880 * this.sBov)) / sr;
        if (this.bovPhase >= TWO_PI) this.bovPhase -= TWO_PI;
        const surgeTone = Math.sin(this.bovPhase) * 0.32 + this.bpTurb * 0.55 + this.lpTurb * 0.25;
        turboSig += surgeTone * chatter * this.sBov * 0.18 * this.gTurbo;
      } else {
        this.flutterPhase = 0;
      }

      // Write 5 independent emitters into pre-allocated propagation ring buffers
      const ep = this.emitPtr;
      this.emitBufs[0][ep] = exhaustSig;
      this.emitBufs[1][ep] = intakeSig;
      this.emitBufs[2][ep] = mechSig;
      this.emitBufs[3][ep] = turboSig;
      this.emitBufs[4][ep] = gearSig;

      // Spatial Propagation + Virtual Stereo Camera Mic L/R Readout
      let mixL = 0, mixR = 0;
      for (let e = 0; e < 5; e++) {
        this.sDelL[e] += (this.tDelL[e] - this.sDelL[e]) * delLerp;
        this.sDelR[e] += (this.tDelR[e] - this.sDelR[e]) * delLerp;
        this.sGainL[e] += (this.tGainL[e] - this.sGainL[e]) * pLerp;
        this.sGainR[e] += (this.tGainR[e] - this.sGainR[e]) * pLerp;
        this.sDelGnd[e] += (this.tDelGnd[e] - this.sDelGnd[e]) * delLerp;
        this.sGainGnd[e] += (this.tGainGnd[e] - this.sGainGnd[e]) * pLerp;
        this.sDelWall[e] += (this.tDelWall[e] - this.sDelWall[e]) * delLerp;
        this.sGainWall[e] += (this.tGainWall[e] - this.sGainWall[e]) * pLerp;
        this.sAirAlpha[e] += (this.tAirAlpha[e] - this.sAirAlpha[e]) * pLerp;

        const eb = this.emitBufs[e];
        const dL = this.readDelay(eb, ep, this.EMIT_MASK, this.sDelL[e]);
        const dR = this.readDelay(eb, ep, this.EMIT_MASK, this.sDelR[e]);
        const gnd = this.readDelay(eb, ep, this.EMIT_MASK, this.sDelGnd[e]) * this.sGainGnd[e];
        const wal = this.sGainWall[e] > 0.001 ? this.readDelay(eb, ep, this.EMIT_MASK, this.sDelWall[e]) * this.sGainWall[e] : 0;

        const aAir = this.sAirAlpha[e];
        this.lpAirL[e] += aAir * ((dL * this.sGainL[e] + gnd + wal) - this.lpAirL[e]);
        this.lpAirR[e] += aAir * ((dR * this.sGainR[e] + gnd + wal) - this.lpAirR[e]);
        mixL += this.lpAirL[e];
        mixR += this.lpAirR[e];
      }
      this.emitPtr = (ep + 1) & this.EMIT_MASK;

      // High-speed Aerodynamic Wind (V^2.2 above ~100 km/h) & Tire-Road Rolling Rumble (V^1.3)
      if (this.sCamWind > 2.0) {
        const rawRnd = this.rand();
        this.camWindLp += 0.032 * (rawRnd - this.camWindLp); // smooth aerodynamic wind body (~240Hz)
        const roadLvl = Math.min(0.075, Math.pow(Math.max(0, this.sCamWind - 3) / 65, 1.3) * 0.075);
        const windLvl = Math.min(0.11, Math.pow(Math.max(0, this.sCamWind - 18) / 55, 2.2) * 0.11);
        mixL += this.camWindLp * (roadLvl + windLvl);
        mixR += this.camWindLp * (roadLvl * 0.92 - windLvl * 0.65);
      }

      // Warp / camera-cut crossfade
      let fadeMul = 1.0;
      if (this.warpFade > 0) {
        this.warpFade = Math.max(0, this.warpFade - 25 / sr);
        fadeMul = 1.0 - this.warpFade;
      }

      // Virtual Mic frequency response (42Hz subsonic rolloff) + Recording circuit soft peak guard
      const hpL = mixL - this.micHpXL + micHpCoeff * this.micHpYL;
      this.micHpXL = mixL; this.micHpYL = hpL;
      const hpR = mixR - this.micHpXR + micHpCoeff * this.micHpYR;
      this.micHpXR = mixR; this.micHpYR = hpR;

      const limL = Math.tanh(hpL * fadeMul * 0.70) / 0.70;
      const limR = Math.tanh(hpR * fadeMul * 0.70) / 0.70;
      const dcL = limL - this.dcXL + 0.995 * this.dcYL; this.dcXL = limL; this.dcYL = dcL;
      const dcR = limR - this.dcXR + 0.995 * this.dcYR; this.dcXR = limR; this.dcYR = dcR;

      outL[i] = Math.max(-0.98, Math.min(0.98, dcL * 0.92));
      outR[i] = Math.max(-0.98, Math.min(0.98, dcR * 0.92));
    }
  }
}

