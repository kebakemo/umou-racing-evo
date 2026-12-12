'use strict';
function setRaceLights(count, greenOut = false) {
  for (let i = 0; i < 5; i++) {
    const el = document.getElementById(`race-light-${i}`);
    if (!el) continue;
    if (greenOut) {
      el.style.background = '#22c55e';
      el.style.boxShadow = '0 0 14px #22c55e';
    } else if (i < count) {
      el.style.background = '#ef4444';
      el.style.boxShadow = '0 0 16px #ef4444';
    } else {
      el.style.background = '#1e293b';
      el.style.boxShadow = 'none';
    }
  }
}

function setRaceCinemaHud(inCinema) {
  const cTop = document.getElementById('race-cinema-top');
  const cBot = document.getElementById('race-cinema-bottom');
  if (cTop) cTop.classList.toggle('hidden', !inCinema);
  if (cBot) cBot.classList.toggle('hidden', !inCinema);
  ['hud-top-left', 'hud-top-right', 'tacho-cluster', 'touch-controls-layer', 'nring-mode-hud'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    if (inCinema) {
      el.classList.add('hidden');
      el.style.display = 'none';
    } else if (!menuActive) {
      if (id !== 'touch-controls-layer' && id !== 'nring-mode-hud') el.classList.remove('hidden');
      el.style.display = '';
    }
  });
  if (!inCinema && !menuActive && typeof applyTouchVisibility === 'function') applyTouchVisibility();
}

function exitNringSpecialModes() {
  nringRaceMode = false;
  document.body.classList.remove('race-active');
  setRaceCinemaHud(false);
  racePhase = 'idle';
  spectateMode = false;
  nringAiCount = 0;
  for (const a of nringAiCars) { a.active = false; a.root.visible = false; }
  carRoot.visible = true;
  if (raceStartOverlayEl) raceStartOverlayEl.classList.add('hidden');
  const finEl = document.getElementById('race-finish-overlay');
  if (finEl) finEl.classList.add('hidden');
  if (raceFinishAnimId) { cancelAnimationFrame(raceFinishAnimId); raceFinishAnimId = 0; }
  if (nringModeHudEl) nringModeHudEl.classList.add('hidden');
  if (btnWatchNextEl) btnWatchNextEl.classList.add('hidden');
  const btnR = document.getElementById('btn-nring-race');
  const btnW = document.getElementById('btn-nring-watch');
  if (btnR) btnR.textContent = 'RACE';
  if (btnW) btnW.textContent = 'WATCH';
  if (!menuActive && typeof applyTouchVisibility === 'function') applyTouchVisibility();
}

function startNringRace(count = nringAiCount || 3) {
  count = count === 5 ? 5 : 3; window.raceField = count;
  if (activeWorld !== 'nring' || !nringBuilt) {
    window.__pendingNringAction = 'race';
    warpToNring();
    return;
  }
  exitNringSpecialModes();
  nringAiCount = count;
  if (nringAiCount === 0) {
    nringAiCount = 3;
    const btnAi = document.getElementById('btn-nring-ai');
    if (btnAi) btnAi.textContent = 'AI: 3台';
  }
  if (nringRaceClass === 'street' && selectCarEl) {
    const streetAllowed = ['hatch', 'coupe', 'crown', 'mitsu_i', 'mitsu_i_cup', 'wagonr_custom', 'kei'];
    if (!streetAllowed.includes(selectCarEl.value)) {
      selectCarEl.value = 'hatch';
      selectCarEl.dispatchEvent(new Event('change'));
    }
  }
  initNringAiCars();
  const N = nringNodes.length;
  const playerGridIdx = ((N - 125) % N + N) % N; // Rolling start shifted 1 corner forward: Final-Chicane -> T13 -> GO! at Queen's Corner
  nringClosestIdx = playerGridIdx;
  const pNd = nringNodes[playerGridIdx];
  const pLat = -1.85;
  const rollSpeed = 24.5; // ~88 km/h rolling start
  state.x = pNd.x + pNd.nx * pLat;
  state.z = pNd.z + pNd.nz * pLat;
  state.y = pNd.y + nringCross(pNd, pLat);
  state.physY = state.y;
  state.vy = 0;
  state.prevRoadYValid = false;
  state.smoothRoadVyInit = false;
  state.contactScale = 1.0;
  state.heave = 0; state.heaveVel = 0; state.heaveFzDelta = 0;
  state.pitch = 0; state.pitchVel = 0;
  state.roll = 0; state.rollVel = 0;
  state.yaw = Math.atan2(pNd.tx, pNd.tz);
  state.vx = Math.sin(state.yaw) * rollSpeed;
  state.vz = Math.cos(state.yaw) * rollSpeed;
  spatialWarpPending = true;
  resetDynamicState();
  state.yawRate = 0;
  state.steerAngle = 0;
  state.isReverseGear = false;
  state.ebrakePressure = 0;
  state.brakePedalPos = 0;
  state.pedalPos = 0;
  state.tcsFactor = 1.0;
  state.wheelLatForce = [0, 0, 0, 0];
  state.wheelLonForce = [0, 0, 0, 0];
  state.dFzBumpFilt = [0, 0, 0, 0];
  window.__aiPaceTracker = { cornerRatio: 0.92, straightRatio: 0.96 };
  state.gear = 3;
  state.rpm = 4600;
  if (state.wheelOmega) state.wheelOmega.fill(rollSpeed / CAR_PARAMS.wheelRadius);
  state.nurbStartTime = performance.now();
  state.nurbLastIdx = playerGridIdx;
  const _savedNringBest = UmouSettings.getBestLap('nring', (typeof CAR_PARAMS !== 'undefined' && CAR_PARAMS.carId) || 'r33');
  state.nurbBestLap = _savedNringBest > 0 ? _savedNringBest : null;
  state.nringBestSec = _savedNringBest > 0 ? _savedNringBest : 0;
  if (typeof telemetry !== 'undefined') telemetry.nringBestText = _savedNringBest > 0 ? formatBestLapText(_savedNringBest) : '';
  playerPrevRaceIdx = playerGridIdx;
  playerRaceProg = -245; // negative nodes before GO! line -> crosses 0 at Queen's Corner

  nringAiCars.forEach((ai, i) => {
    ai.active = i < nringAiCount;
    ai.root.visible = ai.active;
    if (!ai.active) return;
    const slotOffsetM = 11 + i * 9.5;
    const j = (playerGridIdx + Math.round(slotOffsetM / NRING_SPACING)) % N;
    const nd = nringNodes[j];
    ai.idxFloat = j;
    ai.raceProg = -245 + Math.round(slotOffsetM / NRING_SPACING);
    ai.gridOffset = (i % 2 === 0 ? 1.85 : -1.85);
    ai.offset = ai.gridOffset;
    ai.avoidOffset = 0;
    ai.vLat = 0;
    ai.speed = rollSpeed;
    ai.yaw = Math.atan2(nd.tx, nd.tz);
    ai.pitch = 0;
    ai.roll = 0;
    ai.brakeOn = false;
    ai.lap = 0;
    syncAiPhysFromCourse(ai);
    const wx0 = nd.x + nd.nx * ai.offset;
    const wz0 = nd.z + nd.nz * ai.offset;
    const wy0 = nd.y + nringCross(nd, ai.offset);
    ai.root.position.set(wx0, wy0, wz0);
    ai.root.rotation.y = ai.yaw;
  });

  nringRaceMode = true;
  document.body.classList.add('race-active');
  racePhase = 'intro';
  racePhaseTimer = 0;
  raceLightsLit = 0;
  setRaceLights(0, false);
  if (raceStartOverlayEl) raceStartOverlayEl.classList.remove('hidden');
  if (raceLightsBoxEl) raceLightsBoxEl.classList.add('hidden');
  setRaceCinemaHud(true);
  const cinemaGridEl = document.getElementById('race-cinema-grid');
  if (cinemaGridEl) cinemaGridEl.textContent = `STARTING GRID  •  POS ${nringAiCount + 1} / ${nringAiCount + 1}`;
  if (raceStartBannerEl) {
    raceStartBannerEl.textContent = 'ROLLING START // AUTOPILOT';
    raceStartBannerEl.className = 'glass rounded-md px-4 py-1.5 text-[11px] mono font-bold tracking-[0.22em] text-amber-300 border border-amber-400/35 uppercase';
  }
  if (nringModeHudEl) nringModeHudEl.classList.remove('hidden');
  if (nringModeBadgeEl) { nringModeBadgeEl.textContent = 'RACE'; nringModeBadgeEl.className = 'font-black text-emerald-300'; }
  if (btnWatchNextEl) btnWatchNextEl.classList.add('hidden');
  const btnR = document.getElementById('btn-nring-race');
  if (btnR) btnR.textContent = 'RESTART';
}

function startNringWatch(count = nringAiCount || 3) {
  count = count === 5 ? 5 : 3; window.raceField = count;
  if (activeWorld !== 'nring' || !nringBuilt) {
    window.__pendingNringAction = 'watch';
    warpToNring();
    return;
  }
  if (spectateMode) {
    exitNringSpecialModes();
    return;
  }
  exitNringSpecialModes();
  nringAiCount = count;
  if (nringAiCount === 0) {
    nringAiCount = 3;
    const btnAi = document.getElementById('btn-nring-ai');
    if (btnAi) btnAi.textContent = 'AI: 3台';
  }
  initNringAiCars();
  const N = nringNodes.length;
  const spreadM = [20, 95, 185, 290, 410];
  nringAiCars.forEach((ai, i) => {
    ai.active = i < nringAiCount;
    ai.root.visible = ai.active;
    if (!ai.active) return;
    const j = Math.round(spreadM[i] / NRING_SPACING) % N;
    const nd = nringNodes[j];
    ai.idxFloat = j;
    ai.offset = (i % 2 === 0 ? -1.4 : 1.4);
    ai.avoidOffset = 0;
    ai.vLat = 0;
    ai.speed = Math.min(44, (nringAiMaxSpeed ? nringAiMaxSpeed[j] : 36) * 0.85);
    ai.yaw = Math.atan2(nd.tx, nd.tz);
    ai.pitch = 0;
    ai.roll = 0;
    ai.brakeOn = false;
    ai.lap = 0;
    syncAiPhysFromCourse(ai);
  });

  spectateMode = true;
  spectateCarIdx = 0;
  spectateAngleIdx = 0;
  spectateTimer = 0;
  carRoot.visible = false;
  if (nringModeHudEl) nringModeHudEl.classList.remove('hidden');
  if (nringModeBadgeEl) { nringModeBadgeEl.textContent = 'WATCH'; nringModeBadgeEl.className = 'font-black text-violet-300'; }
  if (btnWatchNextEl) btnWatchNextEl.classList.remove('hidden');
  const btnW = document.getElementById('btn-nring-watch');
  if (btnW) btnW.textContent = 'EXIT';
  if (typeof applyTouchVisibility === 'function') applyTouchVisibility();
}

function cycleSpectateTarget() {
  if (!spectateMode) return;
  const activeList = nringAiCars.filter(a => a.active);
  if (activeList.length === 0) return;
  spectateCarIdx = (spectateCarIdx + 1) % activeList.length;
  spectateAngleIdx = (spectateAngleIdx + 1) % SPECTATE_ANGLE_NAMES.length;
  spectateTimer = 0;
}

document.getElementById('btn-nring-race')?.addEventListener('click', () => startNringRace());
document.getElementById('btn-nring-watch')?.addEventListener('click', () => startNringWatch());
document.getElementById('btn-watch-next')?.addEventListener('click', cycleSpectateTarget);
document.getElementById('btn-mode-exit')?.addEventListener('click', exitNringSpecialModes);

function updateNringRaceAndSpectate(dt) {
  if (activeWorld !== 'nring') return;
  if (spectateMode) {
    spectateTimer += dt;
    if (spectateTimer >= 7.5) cycleSpectateTarget();
    const activeList = nringAiCars.filter(a => a.active);
    const targetAi = activeList[spectateCarIdx % Math.max(1, activeList.length)];
    if (targetAi && nringModeInfoEl) {
      const rem = Math.max(0, 7.5 - spectateTimer).toFixed(0);
      nringModeInfoEl.textContent = `CAR #${(spectateCarIdx % activeList.length) + 1} (${Math.round(targetAi.speed * 3.6)} km/h) • ${SPECTATE_ANGLE_NAMES[spectateAngleIdx]} • ${rem}s`;
    }
    return;
  }
  if (!nringRaceMode) return;
  if (racePhase === 'intro' || racePhase === 'countdown' || racePhase === 'racing') {
    const Np = nringNodes.length;
    if (Np > 0) {
      let dP = nringClosestIdx - playerPrevRaceIdx;
      if (dP < -Np * 0.5) dP += Np;
      if (dP > Np * 0.5) dP -= Np;
      playerRaceProg += dP;
      playerPrevRaceIdx = nringClosestIdx;
    }
  }
  racePhaseTimer += dt;
  if (racePhase === 'intro') {
    const cSecEl = document.getElementById('race-cinema-sector');
    const cPosEl = document.getElementById('race-cinema-pos');
    if (cSecEl && telemetry.nringSector) cSecEl.textContent = `${telemetry.nringSector.toUpperCase()}  •  ROLLING`;
    if (cPosEl) cPosEl.textContent = `${Math.round(Math.hypot(state.vx, state.vz) * 3.6)} KM/H`;
    if (racePhaseTimer >= 6.5) {
      racePhase = 'countdown';
      racePhaseTimer = 0;
      raceLightsLit = 0;
      setRaceCinemaHud(false);
      if (raceLightsBoxEl) raceLightsBoxEl.classList.remove('hidden');
      if (raceStartBannerEl) {
        raceStartBannerEl.textContent = '3';
        raceStartBannerEl.className = 'rounded-[2px] px-3 py-0.5 text-sm sm:text-base mono font-black tracking-[0.2em] text-white border border-white/25 bg-[#0b0d10]/70';
      }
    }
  } else if (racePhase === 'countdown') {
    const lit = Math.min(5, Math.floor(racePhaseTimer / 0.68) + 1);
    if (lit !== raceLightsLit) {
      raceLightsLit = lit;
      evoTone(600,0.11);
      setRaceLights(lit, false);
    }
    if (raceStartBannerEl) {
      const secLeft = Math.max(1, Math.ceil(3.80 - racePhaseTimer));
      raceStartBannerEl.textContent = `${secLeft}`;
    }
    if (racePhaseTimer >= 3.80) {
      racePhase = 'racing';
      evoTone(1120,0.38);
      racePhaseTimer = 0;
      raceStartClockMs = performance.now();
      state.nurbStartTime = raceStartClockMs;
      playerPrevRaceIdx = nringClosestIdx;
      setRaceLights(5, true);
      if (raceStartBannerEl) {
        raceStartBannerEl.textContent = 'START!';
        raceStartBannerEl.className = 'rounded-[2px] px-3.5 py-0.5 text-sm sm:text-base mono font-black tracking-[0.24em] text-emerald-300 border border-emerald-400/60 bg-emerald-950/75 uppercase';
      }
    }
  } else if (racePhase === 'racing') {
    if (racePhaseTimer > 0.85 && raceStartOverlayEl && !raceStartOverlayEl.classList.contains('hidden')) {
      raceStartOverlayEl.classList.add('hidden');
    }
    const N = nringNodes.length;

    let pos = 1, total = 1;
    for (const ai of nringAiCars) {
      if (!ai.active) continue;
      total++;
      if ((ai.raceProg !== undefined ? ai.raceProg : -N) > playerRaceProg) pos++;
    }
    const curLap = Math.min(raceTotalLaps, Math.floor(Math.max(0, playerRaceProg) / N) + 1);
    if (nringModeInfoEl) nringModeInfoEl.textContent = `POS ${pos} / ${total}  •  LAP ${curLap}/${raceTotalLaps}`;

    // Check Finish Line on Final Lap!
    if (playerRaceProg >= raceTotalLaps * N) {
      racePhase = 'finished';
      evoTone(880,.22);evoTone(1320,.36,.16);
      const totalSec = racePhaseTimer;
      const bestSec = state.nurbBestLap ? state.nurbBestLap : totalSec;
      showGrandRaceFinish(pos, total, totalSec, bestSec);
    }
  }
}

function fmtRaceClock(sec) {
  const m = Math.floor(sec / 60);
  const s = (sec % 60).toFixed(3).padStart(6, '0');
  return `${m}:${s}`;
}
function showGrandRaceFinish(pos, total, totalSec, bestSec) {
  const ov = document.getElementById('race-finish-overlay');
  if (!ov) return;
  const ord = pos === 1 ? '1ST PLACE' : pos === 2 ? '2ND PLACE' : pos === 3 ? '3RD PLACE' : `${pos}TH PLACE`;
  const rkEl = document.getElementById('race-finish-rank');
  const subEl = document.getElementById('race-finish-sub');
  const totEl = document.getElementById('race-finish-total');
  const bstEl = document.getElementById('race-finish-best');
  if (rkEl) {
    rkEl.textContent = ord;
    rkEl.className = pos === 1
      ? 'text-4xl sm:text-5xl font-black tracking-wider text-amber-300'
      : (pos <= 3 ? 'text-4xl sm:text-5xl font-black tracking-wider text-sky-300' : 'text-4xl sm:text-5xl font-black tracking-wider text-white');
  }
  if (subEl) subEl.textContent = `NYÜRÜNYÜRÜRING NORTH LOOP  •  ${raceTotalLaps} ${raceTotalLaps === 1 ? 'LAP' : 'LAPS'}  (${pos} / ${total})`;
  if (totEl) totEl.textContent = fmtRaceClock(totalSec);
  if (bstEl) bstEl.textContent = fmtRaceClock(bestSec);
  ov.classList.remove('hidden');

  // Fireworks & Gold/White Confetti Celebration
  const cv = document.getElementById('race-finish-confetti');
  if (cv) {
    cv.width = window.innerWidth;
    cv.height = window.innerHeight;
    const ctx2 = cv.getContext('2d');
    const parts = [];
    const colors = ['#fbbf24', '#f97316', '#ffffff', '#38bdf8', '#fde047', '#fb7185'];
    const spawnBurst = (bx, by, n) => {
      for (let i = 0; i < n; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 2.0 + Math.random() * 8.5;
        parts.push({
          x: bx, y: by,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 2.5,
          w: 5 + Math.random() * 6,
          h: 3 + Math.random() * 5,
          rot: Math.random() * 6.28,
          vr: (Math.random() - 0.5) * 0.25,
          col: colors[i % colors.length],
          life: 1.0
        });
      }
    };
    spawnBurst(cv.width * 0.25, cv.height * 0.35, 65);
    spawnBurst(cv.width * 0.75, cv.height * 0.35, 65);
    spawnBurst(cv.width * 0.50, cv.height * 0.22, 80);
    let tick = 0;
    const drawConfetti = () => {
      if (racePhase !== 'finished') return;
      ctx2.clearRect(0, 0, cv.width, cv.height);
      tick++;
      if (tick % 48 === 0 && tick < 260) {
        spawnBurst(cv.width * (0.2 + Math.random() * 0.6), cv.height * (0.18 + Math.random() * 0.3), 45);
      }
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.14;
        p.vx *= 0.985;
        p.rot += p.vr;
        p.life -= 0.0065;
        if (p.life <= 0 || p.y > cv.height + 20) { parts.splice(i, 1); continue; }
        ctx2.save();
        ctx2.globalAlpha = Math.max(0, p.life);
        ctx2.translate(p.x, p.y);
        ctx2.rotate(p.rot);
        ctx2.fillStyle = p.col;
        ctx2.fillRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h);
        ctx2.restore();
      }
      raceFinishAnimId = requestAnimationFrame(drawConfetti);
    };
    raceFinishAnimId = requestAnimationFrame(drawConfetti);
  }
}
document.getElementById('btn-finish-retry')?.addEventListener('click', () => {
  startNringRace();
});
document.getElementById('btn-finish-menu')?.addEventListener('click', () => {
  exitNringSpecialModes();
  openMainMenu();
});

document.getElementById('btn-nring-ai')?.addEventListener('click', () => {
  nringAiCount = nringAiCount === 3 ? 5 : (nringAiCount === 5 ? 0 : 3);
  const btn = document.getElementById('btn-nring-ai');
  if (btn) btn.textContent = nringAiCount === 0 ? 'AI: OFF' : `AI: ${nringAiCount}台`;
  if (activeWorld === 'nring') spawnNringAiBattle();
});

