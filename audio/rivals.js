'use strict';
function estimateAiDrivetrain(spd, isBraking, carType) {
  const s = Math.max(0, spd);
  const gearTops = [18, 30, 44, 58, 78];
  let gear = 1;
  for (let g = 0; g < gearTops.length; g++) {
    if (s > gearTops[g] && g < 4) gear = g + 2;
    else break;
  }
  const prevTop = gear > 1 ? gearTops[gear - 2] : 0;
  const curTop = gearTops[gear - 1];
  const span = Math.max(8, curTop - prevTop);
  const frac = THREE.MathUtils.clamp((s - prevTop * 0.72) / (curTop - prevTop * 0.72), 0.18, 0.96);
  const redline = carType === 'kei' ? 7600 : (carType === 'r33' ? 8200 : 7500);
  const idle = 1200;
  const rpm = idle + frac * (redline - idle);
  const throttle = isBraking ? 0.04 : THREE.MathUtils.clamp(0.38 + (s / 65) * 0.54, 0.35, 0.94);
  return { gear, rpm, throttle, redline };
}

function createAiWgSlot() {
  try {
    const node = new AudioWorkletNode(audioCtx, 'engine-synth-processor', {
      numberOfInputs: 0,
      numberOfOutputs: 1,
      outputChannelCount: [2]
    });
    const g = audioCtx.createGain();
    g.gain.value = 0;
    let panner = null;
    if (typeof audioCtx.createPanner === 'function') {
      panner = audioCtx.createPanner();
      panner.panningModel = 'HRTF';
      panner.distanceModel = 'inverse';
      panner.refDistance = 6.0;
      panner.maxDistance = 95.0;
      panner.rolloffFactor = 1.05;
    }
    node.connect(g);
    if (panner) {
      g.connect(panner);
      panner.connect(masterComp || masterGain);
    } else {
      g.connect(masterComp || masterGain);
    }
    const slot = {
      node, gain: g, panner, targetId: null, broken: false,
      spatial: {
        delL: new Float32Array([48, 48, 48, 48, 48]),
        delR: new Float32Array([48, 48, 48, 48, 48]),
        gainL: new Float32Array([0.65, 0.25, 0.25, 0.18, 0.18]),
        gainR: new Float32Array([0.65, 0.25, 0.25, 0.18, 0.18]),
        delGnd: new Float32Array([64, 64, 64, 64, 64]),
        gainGnd: new Float32Array([0.12, 0.06, 0.06, 0.04, 0.04]),
        delWall: new Float32Array([320, 320, 320, 320, 320]),
        gainWall: new Float32Array([0, 0, 0, 0, 0]),
        airAlpha: new Float32Array([0.85, 0.85, 0.85, 0.85, 0.85]),
        warpReset: true
      }
    };
    node.onprocessorerror = () => {
      slot.broken = true;
      try { g.gain.value = 0; node.disconnect(); } catch (_) {}
    };
    return slot;
  } catch (_) {
    return null;
  }
}

function muteAllAiPassAudio() {
  if (!audioCtx) return;
  const tNow = audioCtx.currentTime;
  if (aiPassAudio) aiPassAudio.gain.gain.setTargetAtTime(0, tNow, 0.05);
  for (let si = 0; si < aiPassWgSlots.length; si++) {
    const sl = aiPassWgSlots[si];
    sl.gain.gain.setTargetAtTime(0, tNow, 0.05);
    if (!sl.broken) {
      try { sl.node.port.postMessage({ isMuted: true, rpm: 900, throttle: 0, boost: -0.6 }); } catch (_) {}
    }
    sl.targetId = null;
  }
}

function updateAiPassByAudio() {
  if (!audioCtx || isMuted || pauseActive || menuActive || (activeWorld !== 'nring' && activeWorld !== 'shuto') || powerMode === 'ultra') {
    muteAllAiPassAudio();
    return;
  }
  const candidates = [];
  if (activeWorld === 'nring') {
    for (let i = 0; i < nringAiCars.length; i++) {
      const ai = nringAiCars[i];
      if (!ai.active || ai.speed <= 4) continue;
      const dx = ai.root.position.x - camera.position.x;
      const dz = ai.root.position.z - camera.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 52) {
        const aVx = Math.sin(ai.yaw) * ai.speed - state.vx;
        const aVz = Math.cos(ai.yaw) * ai.speed - state.vz;
        const relV = (aVx * (-dx) + aVz * (-dz)) / Math.max(0.5, dist);
        const aSt = ai.physCtx ? ai.physCtx.state : null;
        const aTel = ai.physCtx ? ai.physCtx.telemetry : null;
        candidates.push({
          id: 'nring_' + i,
          dist, spd: ai.speed, relV,
          carType: ai.carType || 'r33',
          isBraking: !!ai.brakeOn,
          x: ai.root.position.x, y: ai.root.position.y + 0.6, z: ai.root.position.z,
          realRpm: aSt ? aSt.rpm : null,
          realGear: aSt ? aSt.gear : null,
          realBoost: aSt ? aSt.boost : null,
          realThrottle: aTel ? aTel.effThrottle : null,
          realTurboRpm: aTel ? aTel.turboRpm : null,
          realBov: aTel ? aTel.bovVentFlow : null,
          realFuelCut: aTel ? aTel.fuelCut : false,
          realLoad: aTel ? aTel.engineLoad : null
        });
      }
    }
  } else if (activeWorld === 'shuto' && typeof shutoTrafficCars !== 'undefined') {
    for (let ti = 0; ti < shutoTrafficCars.length; ti++) {
      const tc = shutoTrafficCars[ti];
      if (!tc.mesh || !tc.mesh.visible) continue;
      const spd = tc.speedMps || 20;
      if (spd <= 4) continue;
      const px = tc.mesh.position.x, py = tc.mesh.position.y, pz = tc.mesh.position.z;
      const dx = px - camera.position.x, dy = py - camera.position.y, dz = pz - camera.position.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < 52) {
        const yaw = tc.mesh.rotation.y || 0;
        const aVx = Math.sin(yaw) * spd - state.vx;
        const aVz = Math.cos(yaw) * spd - state.vz;
        const relV = (aVx * (-dx) + aVz * (-dz)) / Math.max(0.5, dist);
        candidates.push({
          id: 'shuto_' + ti,
          dist, spd, relV,
          carType: tc.carId || 'crown',
          isBraking: false,
          x: px, y: py + 0.6, z: pz
        });
      }
    }
  }
  if (candidates.length === 0) {
    muteAllAiPassAudio();
    return;
  }
  candidates.sort((a, b) => a.dist - b.dist);

  // Use WaveguideEngineKernel AudioWorklet slots when active (identical engine sound to player!)
  const canUseWorklet = (window.__activeAudioMode === 'worklet' && typeof AudioWorkletNode !== 'undefined');
  if (canUseWorklet) {
    const tNow = audioCtx.currentTime;
    if (aiPassAudio) aiPassAudio.gain.gain.setTargetAtTime(0, tNow, 0.05);
    while (aiPassWgSlots.length < AI_WG_MAX_SLOTS) {
      const sl = createAiWgSlot();
      if (!sl) break;
      aiPassWgSlots.push(sl);
    }
    if (aiPassWgSlots.length > 0 && !aiPassWgSlots[0].broken) {
      for (let si = 0; si < aiPassWgSlots.length; si++) {
        const sl = aiPassWgSlots[si];
        if (sl.broken) continue;
        const c = candidates[si];
        if (!c) {
          sl.gain.gain.setTargetAtTime(0, tNow, 0.05);
          sl.node.port.postMessage({ isMuted: true, rpm: 900, throttle: 0, boost: -0.6 });
          sl.targetId = null;
          continue;
        }
        if (sl.panner) {
          const p = sl.panner;
          if (p.positionX) {
            p.positionX.setValueAtTime(c.x, tNow);
            p.positionY.setValueAtTime(c.y, tNow);
            p.positionZ.setValueAtTime(c.z, tNow);
          } else if (typeof p.setPosition === 'function') {
            p.setPosition(c.x, c.y, c.z);
          }
        }
        const switched = (sl.targetId !== c.id);
        sl.targetId = c.id;
        const prof = CAR_ACOUSTIC_PROFILES[c.carType] || CAR_ACOUSTIC_PROFILES.r33;
        const dtInfo = estimateAiDrivetrain(c.spd, c.isBraking, c.carType);
        const useRealRpm = (c.realRpm !== null && Number.isFinite(c.realRpm));
        const baseRpm = useRealRpm ? c.realRpm : dtInfo.rpm;
        const baseGear = (c.realGear !== null && c.realGear !== undefined) ? c.realGear : dtInfo.gear;
        const baseThr = (c.realThrottle !== null && c.realThrottle !== undefined) ? c.realThrottle : dtInfo.throttle;
        const doppler = THREE.MathUtils.clamp(1.0 / (1.0 - THREE.MathUtils.clamp(c.relV, -65, 65) / 340), 0.78, 1.28);
        const airAlpha = THREE.MathUtils.clamp(Math.exp(-c.dist * 0.018), 0.25, 0.94);
        for (let e = 0; e < 5; e++) sl.spatial.airAlpha[e] = airAlpha;
        sl.spatial.warpReset = switched;
        const hasTurbo = (prof.turboBlades || 0) > 0;
        const rpmNorm = THREE.MathUtils.clamp((baseRpm - 1200) / (dtInfo.redline - 1200), 0, 1);
        const boost = (c.realBoost !== null && c.realBoost !== undefined) ? c.realBoost : (hasTurbo ? (-0.45 + baseThr * rpmNorm * 1.45) : -0.35);
        const amp = Math.pow(Math.max(0, 1.0 - c.dist / 52.0), 1.35) * (sl.panner ? 0.55 : 0.32);
        sl.gain.gain.setTargetAtTime(amp, tNow, switched ? 0.06 : 0.03);
        sl.node.port.postMessage({
          rpm: baseRpm * doppler,
          throttle: baseThr,
          mapKpa: 101.3 + boost * 100,
          boost,
          turboRpm: (c.realTurboRpm !== null && c.realTurboRpm !== undefined) ? c.realTurboRpm : (hasTurbo ? (18000 + Math.max(0, boost + 0.3) * 78000) : 0),
          engineLoad: (c.realLoad !== null && c.realLoad !== undefined) ? c.realLoad : (0.15 + baseThr * 0.75),
          transRpm: baseRpm,
          transmittedTorque: baseThr * 260,
          exhaustTempC: 420 + rpmNorm * 420,
          bovVentFlow: (c.realBov !== null && c.realBov !== undefined) ? c.realBov : ((c.isBraking && hasTurbo) ? 0.45 : 0),
          fuelCut: !!c.realFuelCut,
          gear: baseGear,
          isMuted: false,
          resetSmooth: switched,
          camWindSpeed: 0,
          srcGains: { exh: 1.0, int: 0.12, mech: 0.35, gear: 0.22, turbo: hasTurbo ? 0.65 : 0.0 },
          spatial: sl.spatial,
          profile: prof
        });
      }
      return;
    }
  }

  // Fallback oscillator pass-by (when AudioWorklet is unavailable)
  const best = candidates[0];
  if (best.dist < 42 && best.spd > 8) {
    if (!aiPassAudio) {
      const oscFund = audioCtx.createOscillator();
      oscFund.type = 'triangle';
      const oscHarm = audioCtx.createOscillator();
      oscHarm.type = 'sine';
      const shaper = audioCtx.createWaveShaper();
      const curve = new Float32Array(256);
      for (let si = 0; si < 256; si++) {
        const x = (si * 2) / 255 - 1;
        curve[si] = Math.tanh(x * 2.4 + 0.25 * x * x);
      }
      shaper.curve = curve;
      const bp = audioCtx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.1;
      const lp = audioCtx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 620;
      const g = audioCtx.createGain();
      g.gain.value = 0;
      let panner = null;
      if (typeof audioCtx.createPanner === 'function') {
        panner = audioCtx.createPanner();
        panner.panningModel = 'HRTF';
        panner.distanceModel = 'inverse';
        panner.refDistance = 5.0;
        panner.maxDistance = 90.0;
        panner.rolloffFactor = 1.15;
      }
      oscFund.connect(shaper);
      oscHarm.connect(shaper);
      shaper.connect(bp);
      bp.connect(lp);
      lp.connect(g);
      if (panner) {
        g.connect(panner);
        panner.connect(masterComp || masterGain);
      } else {
        g.connect(masterComp || masterGain);
      }
      oscFund.start();
      oscHarm.start();
      aiPassAudio = { oscFund, oscHarm, bp, lp, gain: g, panner };
    }
    const tNow = audioCtx.currentTime;
    if (aiPassAudio.panner) {
      const p = aiPassAudio.panner;
      if (p.positionX) {
        p.positionX.setValueAtTime(best.x, tNow);
        p.positionY.setValueAtTime(best.y, tNow);
        p.positionZ.setValueAtTime(best.z, tNow);
      } else if (typeof p.setPosition === 'function') {
        p.setPosition(best.x, best.y, best.z);
      }
    }
    const prof = CAR_ACOUSTIC_PROFILES[best.carType] || CAR_ACOUSTIC_PROFILES.r33;
    const cylOrder = (prof.cylinders || 6) * 0.5;
    const dtInfo = estimateAiDrivetrain(best.spd, best.isBraking, best.carType);
    const doppler = THREE.MathUtils.clamp(1.0 / (1.0 - THREE.MathUtils.clamp(best.relV, -65, 65) / 340), 0.78, 1.28);
    const fireHz = (dtInfo.rpm / 60) * cylOrder * doppler;
    const amp = Math.pow(Math.max(0, 1.0 - best.dist / 42.0), 1.5) * (aiPassAudio.panner ? 0.24 : 0.16);
    const airCutHz = Math.max(260, (420 + best.spd * 14) * Math.exp(-best.dist * 0.022));
    aiPassAudio.oscFund.frequency.setTargetAtTime(fireHz, tNow, 0.025);
    aiPassAudio.oscHarm.frequency.setTargetAtTime(fireHz * 2.0, tNow, 0.025);
    aiPassAudio.bp.frequency.setTargetAtTime((prof.helmholtzHz || 110) * 2.4 + best.spd * 5.0, tNow, 0.03);
    aiPassAudio.lp.frequency.setTargetAtTime(airCutHz, tNow, 0.03);
    aiPassAudio.gain.gain.setTargetAtTime(amp, tNow, 0.03);
  } else if (aiPassAudio) {
    aiPassAudio.gain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.05);
  }
}

