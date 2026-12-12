'use strict';
// ============================================================
// 6. INPUT HANDLING & CAMERA MODES
// ============================================================
const keys = { up: false, down: false, left: false, right: false, space: false, clutch: false };
let cameraMode = 'chase'; // 'chase' | 'hood' | 'bumper' | 'drone' | 'orbit'
let userCamFovBase = Number(UmouSettings.get('fov', 68));
if (!Number.isFinite(userCamFovBase) || userCamFovBase < 50 || userCamFovBase > 95) userCamFovBase = 68;
(function wireCamFovSlider() {
  const rng = document.getElementById('range-cam-fov');
  const val = document.getElementById('val-cam-fov');
  if (rng && val) {
    rng.value = String(userCamFovBase);
    val.textContent = userCamFovBase + '°';
    rng.addEventListener('input', () => {
      userCamFovBase = Number(rng.value) || 68;
      val.textContent = userCamFovBase + '°';
      UmouSettings.set('fov', userCamFovBase);
    });
  }
})();
(() => {
  const rngAi = document.getElementById('range-ai-pace');
  const valAi = document.getElementById('val-ai-pace');
  const hudAiBtn = document.getElementById('btn-hud-ai-pace');
  const savedPct = Number(UmouSettings.get('aiPace', 100));
  const applyAiPace = (pct) => {
    const p = Math.max(70, Math.min(140, Math.round(Number(pct) || 100)));
    window.__aiPaceScale = p / 100;
    if (rngAi) rngAi.value = String(p);
    if (valAi) valAi.textContent = `${p}%`;
    if (hudAiBtn) hudAiBtn.textContent = `AI ${p}%`;
    UmouSettings.set('aiPace', p);
  };
  applyAiPace(savedPct);
  if (rngAi) rngAi.addEventListener('input', () => applyAiPace(rngAi.value));
  if (hudAiBtn) {
    const presets = [80, 90, 100, 115, 130, 140, 70];
    hudAiBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const cur = Math.round((window.__aiPaceScale || 1) * 100);
      const next = presets.find(v => v > cur) || presets[0];
      applyAiPace(next);
    });
  }
  const rlBtn = document.getElementById('btn-toggle-racing-line');
  const syncRlBtn = () => {
    if (!rlBtn) return;
    rlBtn.textContent = `ニュル レコードライン: ${nringRacingLineEnabled ? 'ON' : 'OFF'}`;
    rlBtn.className = nringRacingLineEnabled
      ? 'hud-btn py-2 text-xs font-bold mono border-emerald-400/50 text-emerald-300 mt-1'
      : 'hud-btn py-2 text-xs font-bold mono border-white/15 text-slate-400 mt-1';
  };
  syncRlBtn();
  if (rlBtn) {
    rlBtn.addEventListener('click', () => {
      nringRacingLineEnabled = !nringRacingLineEnabled;
      UmouSettings.set('racingLine', !!nringRacingLineEnabled);
      syncRlBtn();
    });
  }
  window.__fxSpeedBlurEnabled = UmouSettings.get('fxSpeedBlur', true) !== false;
  window.__fxVignetteEnabled = UmouSettings.get('fxVignette', true) !== false;
  window.__fxGrainEnabled = UmouSettings.get('fxGrain', true) !== false;
  const wireFxBtn = (id, label, prop, settingKey) => {
    const el = document.getElementById(id);
    if (!el) return;
    const sync = () => {
      const on = !!window[prop];
      el.textContent = `${label}: ${on ? 'ON' : 'OFF'}`;
      el.className = on
        ? 'hud-btn py-1.5 text-[11px] font-bold mono border-emerald-400/50 text-emerald-300'
        : 'hud-btn py-1.5 text-[11px] font-bold mono border-white/15 text-slate-400';
    };
    sync();
    el.addEventListener('click', () => {
      window[prop] = !window[prop];
      UmouSettings.set(settingKey, !!window[prop]);
      sync();
    });
  };
  wireFxBtn('btn-toggle-fx-blur', 'ブラー', '__fxSpeedBlurEnabled', 'fxSpeedBlur');
  wireFxBtn('btn-toggle-fx-vignette', 'ビネット', '__fxVignetteEnabled', 'fxVignette');
  wireFxBtn('btn-toggle-fx-grain', 'グレイン', '__fxGrainEnabled', 'fxGrain');
})();
      const freeCam = {
  yaw: 0.45,
  pitch: 0.28,
  dist: 5.2,
  dragging: false,
  ptrId: null,
  lastX: 0,
  lastY: 0,
  pinchDist: 0
};
const bumperCamOffset = { yaw: 0, pitch: 0 };

function setCameraMode(mode) {
  if (cameraMode !== mode) spatialWarpPending = true;
  cameraMode = mode;
  const btn = document.getElementById('btn-cam');
  const topLabel = document.getElementById('btn-top-cam-label');
  const vig = document.getElementById('bumper-vignette');
  bumperCamOffset.yaw = 0;
  bumperCamOffset.pitch = 0;
  if (renderer.overhead) {
    const label=({hood:'2D NEAR',bumper:'2D WIDE'})[cameraMode] || '2D';
    if (btn) btn.textContent = 'CAM: '+label+' (C)';
    if (topLabel) topLabel.textContent = label;
    vig.classList.add('hidden');
    return;
  }
  if (cameraMode === 'hood') {
    if (btn) btn.textContent = 'CAM: HOOD (C)';
    if (topLabel) topLabel.textContent = 'HOOD';
    vig.classList.add('hidden');
  } else if (cameraMode === 'bumper') {
    if (btn) btn.textContent = 'CAM: BUMPER (C)';
    if (topLabel) topLabel.textContent = 'BUMPER';
    vig.classList.remove('hidden');
  } else if (cameraMode === 'drone') {
    if (btn) btn.textContent = 'CAM: DRONE (C)';
    if (topLabel) topLabel.textContent = 'DRONE';
    vig.classList.add('hidden');
  } else if (cameraMode === 'orbit') {
    if (btn) btn.textContent = 'CAM: ORBIT (C)';
    if (topLabel) topLabel.textContent = 'ORBIT';
    vig.classList.add('hidden');
  } else {
    if (btn) btn.textContent = 'CAM: CHASE (C)';
    if (topLabel) topLabel.textContent = 'CHASE';
    vig.classList.add('hidden');
  }
}
if(renderer.overhead)setCameraMode('chase');
function toggleCamera() {
  if(renderer.overhead)return setCameraMode(cameraMode==='chase'?'hood':cameraMode==='hood'?'bumper':'chase');
  const next = cameraMode === 'chase' ? 'hood' : cameraMode === 'hood' ? 'bumper' : cameraMode === 'bumper' ? 'drone' : cameraMode === 'drone' ? 'orbit' : 'chase';
  setCameraMode(next);
}
document.getElementById('btn-cam')?.addEventListener('click', toggleCamera);
document.getElementById('btn-top-cam')?.addEventListener('click', toggleCamera);

// Orbit Camera Drag / Pinch / Wheel ONLY active when explicitly switched to 'orbit' or in Course Builder
const activeCamPointers = new Map();
canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 && e.pointerType === 'mouse') return;
  const inBuilder = (typeof builderActive !== 'undefined' && builderActive);
  if (!inBuilder && cameraMode !== 'orbit') return;
  activeCamPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (activeCamPointers.size === 1) {
    freeCam.dragging = true;
    freeCam.ptrId = e.pointerId;
    freeCam.lastX = e.clientX;
    freeCam.lastY = e.clientY;
  } else if (activeCamPointers.size === 2) {
    const pts = Array.from(activeCamPointers.values());
    freeCam.pinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }
});
window.addEventListener('pointermove', (e) => {
  if (!activeCamPointers.has(e.pointerId)) return;
  const inBuilder = (typeof builderActive !== 'undefined' && builderActive);
  if (!inBuilder && cameraMode !== 'orbit') { activeCamPointers.clear(); freeCam.dragging = false; return; }
  activeCamPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (activeCamPointers.size === 2) {
    const pts = Array.from(activeCamPointers.values());
    const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    if (freeCam.pinchDist > 5) {
      freeCam.dist = THREE.MathUtils.clamp(freeCam.dist * (freeCam.pinchDist / Math.max(d, 10)), 2.4, 18.0);
    }
    freeCam.pinchDist = d;
  } else if (freeCam.dragging && e.pointerId === freeCam.ptrId) {
    const dx = e.clientX - freeCam.lastX;
    const dy = e.clientY - freeCam.lastY;
    freeCam.lastX = e.clientX;
    freeCam.lastY = e.clientY;
    if (inBuilder) {
      builderCam.yaw -= dx * 0.007;
      builderCam.pitch = THREE.MathUtils.clamp(builderCam.pitch + dy * 0.006, 0.06, 1.42);
    } else {
      freeCam.yaw -= dx * 0.0075;
      freeCam.pitch = THREE.MathUtils.clamp(freeCam.pitch + dy * 0.0065, 0.05, 1.38);
    }
  }
});
function endCamPointer(e) {
  activeCamPointers.delete(e.pointerId);
  if (e.pointerId === freeCam.ptrId) {
    freeCam.dragging = false;
    freeCam.ptrId = null;
  }
  if (activeCamPointers.size < 2) freeCam.pinchDist = 0;
}
window.addEventListener('pointerup', endCamPointer);
window.addEventListener('pointercancel', endCamPointer);
canvas.addEventListener('wheel', (e) => {
  const inBuilder = (typeof builderActive !== 'undefined' && builderActive);
  if (!inBuilder && cameraMode !== 'orbit') return;
  e.preventDefault();
  if (inBuilder) {
    builderCam.dist = THREE.MathUtils.clamp(builderCam.dist + e.deltaY * 0.35, 35, 1200);
    return;
  }
  freeCam.dist = THREE.MathUtils.clamp(freeCam.dist + e.deltaY * 0.004, 2.4, 18.0);
}, { passive: false });

const settingsPanel = document.getElementById('settings-panel');
function syncLeftPanelsVisibility() {}
function drawGearRatioGraph() {
  const cv = document.getElementById('gear-graph-canvas');
  const badgeEl = document.getElementById('gear-top-speed-badge');
  const listEl = document.getElementById('gear-speed-list');
  if (!cv || !CAR_PARAMS) return;
  const ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#070b12';
  ctx.fillRect(0, 0, W, H);

  const padL = 44, padR = 16, padT = 16, padB = 26;
  const gW = W - padL - padR, gH = H - padT - padB;
  const redRpm = CAR_PARAMS.redlineRpm || 8200;
  const idleRpm = CAR_PARAMS.idleRpm || 900;
  const ratios = CAR_PARAMS.gearRatios || [3.2, 1.9, 1.35, 1.0, 0.78];
  const fd = CAR_PARAMS.finalDrive || 4.10;
  const wr = CAR_PARAMS.wheelRadius || 0.329;
  const gearTops = ratios.map(r => (2 * Math.PI * wr * redRpm * 60) / (1000 * r * fd));
  const maxTop = gearTops[gearTops.length - 1] || 260;
  const yMax = Math.max(220, Math.ceil(maxTop / 40) * 40 + 20);

  ctx.strokeStyle = 'rgba(148,163,184,0.14)';
  ctx.lineWidth = 1;
  ctx.font = '10px JetBrains Mono, monospace';
  ctx.fillStyle = '#94a3b8';
  for (let spd = 0; spd <= yMax; spd += 60) {
    const y = padT + gH - (spd / yMax) * gH;
    ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + gW, y); ctx.stroke();
    ctx.fillText(`${spd}`, 6, y + 3);
  }
  for (let rpm = 0; rpm <= redRpm; rpm += 2000) {
    const x = padL + (rpm / redRpm) * gW;
    ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + gH); ctx.stroke();
    ctx.fillText(`${rpm}`, x - 12, H - 8);
  }

  const colors = ['#f97316', '#f59e0b', '#10b981', '#38bdf8', '#a78bfa'];
  ratios.forEach((r, gi) => {
    const topSpd = gearTops[gi];
    const x0 = padL + (idleRpm / redRpm) * gW;
    const y0 = padT + gH - ((topSpd * (idleRpm / redRpm)) / yMax) * gH;
    const x1 = padL + gW;
    const y1 = padT + gH - (topSpd / yMax) * gH;
    ctx.strokeStyle = colors[gi % colors.length];
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.fillStyle = colors[gi % colors.length];
    ctx.fillText(`${gi + 1}G`, x1 - 22, Math.max(padT + 10, y1 - 5));
    if (gi < ratios.length - 1) {
      const nextRatio = ratios[gi + 1];
      const dropRpm = redRpm * (nextRatio / r);
      const xDrop = padL + (dropRpm / redRpm) * gW;
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(xDrop, y1); ctx.stroke();
      ctx.restore();
    }
  });

  if (badgeEl) badgeEl.textContent = `理論最高速: ${Math.round(maxTop)} km/h (Final ${fd.toFixed(2)})`;
  if (listEl) {
    listEl.innerHTML = gearTops.map((spd, gi) =>
      `<div class="bg-slate-950/90 border border-white/10 rounded-lg py-1.5 px-1">
        <div class="text-[9px] text-slate-400">${gi + 1}速</div>
        <div class="font-black text-white">${Math.round(spd)}<span class="text-[9px] text-slate-400 ml-0.5">km/h</span></div>
      </div>`
    ).join('');
  }
}

document.querySelectorAll('.scat-btn').forEach(b => {
  b.addEventListener('click', () => {
    const cat = b.getAttribute('data-scat');
    document.querySelectorAll('.scat-btn').forEach(x => {
      const act = x === b;
      x.className = act
        ? 'scat-btn px-3 py-2.5 rounded-[2px] text-left text-xs font-bold border border-orange-500/50 bg-[#1e2634] text-white whitespace-nowrap'
        : 'scat-btn px-3 py-2.5 rounded-[2px] text-left text-xs font-bold border border-transparent text-zinc-400 hover:text-white hover:bg-white/[0.04] whitespace-nowrap';
    });
    document.querySelectorAll('.scat-pane').forEach(p => {
      const show = p.id === `scat-${cat}`;
      p.classList.toggle('hidden', !show);
      p.classList.toggle('flex', show);
    });
    if (cat === 'gear') drawGearRatioGraph();
  });
});

const bindFsStance = (id, valId, key, fmt) => {
  document.getElementById(id)?.addEventListener('input', (e) => {
    const v = parseFloat(e.target.value);
    liveSetup[key] = v;
    const vEl = document.getElementById(valId);
    if (vEl) vEl.textContent = fmt(v);
  });
};
bindFsStance('fs-rng-rh', 'fs-val-rh', 'rideHeightMm', v => `${v > 0 ? '+' : ''}${v} mm`);
bindFsStance('fs-rng-wo', 'fs-val-wo', 'wheelOffsetMm', v => `${v > 0 ? '+' : ''}${v} mm`);
bindFsStance('fs-rng-fc', 'fs-val-fc', 'frontCamberDeg', v => `${v.toFixed(1)}°`);
bindFsStance('fs-rng-rc', 'fs-val-rc', 'rearCamberDeg', v => `${v.toFixed(1)}°`);
document.getElementById('fs-rng-bb')?.addEventListener('input', (e) => {
  liveSetup.brakeBiasFront = parseFloat(e.target.value) / 100;
  const vEl = document.getElementById('fs-val-bb');
  if (vEl) vEl.textContent = `${e.target.value}% F`;
});

document.getElementById('btn-settings-toggle').addEventListener('click', () => {
  const willOpen = settingsPanel.classList.contains('hidden');
  if (willOpen) {
    document.getElementById('tuning-drawer')?.classList.add('hidden');
    const syncVal = (id, valId, v, fmt) => {
      const el = document.getElementById(id), vEl = document.getElementById(valId);
      if (el) el.value = v;
      if (vEl) vEl.textContent = fmt(v);
    };
    syncVal('fs-rng-rh', 'fs-val-rh', liveSetup.rideHeightMm || 0, v => `${v > 0 ? '+' : ''}${v} mm`);
    syncVal('fs-rng-wo', 'fs-val-wo', liveSetup.wheelOffsetMm || 0, v => `${v > 0 ? '+' : ''}${v} mm`);
    syncVal('fs-rng-fc', 'fs-val-fc', liveSetup.frontCamberDeg ?? -2.2, v => `${Number(v).toFixed(1)}°`);
    syncVal('fs-rng-rc', 'fs-val-rc', liveSetup.rearCamberDeg ?? -1.6, v => `${Number(v).toFixed(1)}°`);
    syncVal('fs-rng-bb', 'fs-val-bb', Math.round((liveSetup.brakeBiasFront || 0.62) * 100), v => `${v}% F`);
    drawGearRatioGraph();
  }
  settingsPanel.classList.toggle('hidden');
  syncLeftPanelsVisibility();
});
document.getElementById('btn-settings-close').addEventListener('click', () => {
  settingsPanel.classList.add('hidden');
  syncLeftPanelsVisibility();
});

function setTimeOfDay(mode) {
  timeOfDay = ['night','sunset'].includes(mode) ? mode : 'day';
  skyUniforms.uDusk.value = timeOfDay==='sunset'?1:0;
  const isNight = timeOfDay === 'night';
  skyUniforms.uNightMix.value = isNight ? 1.0 : 0.0;

  if (isNight) {
    sunOffsetVec.set(-90, 95, -75);
    sunLight.color.setHex(0x8bb4ff);
    sunLight.intensity = 0.42;
    hemiLight.color.setHex(0x25385c);
    hemiLight.groundColor.setHex(0x0b0f17);
    hemiLight.intensity = 0.38;
    scene.fog.color.setHex(0x090f1a);
    scene.background.setHex(0x090f1a);
    renderer.toneMappingExposure = 1.16;
    atmosUniforms.uAtmosScatterColor.value.setHex(0x3a5278);
  } else {
    sunOffsetVec.set(-115, 118, 82);
    sunLight.color.setHex(0xfff1dc);
    sunLight.intensity = 1.95;
    hemiLight.color.setHex(0xa2aeb8);
    hemiLight.groundColor.setHex(0x1e2126);
    hemiLight.intensity = 0.33;
    scene.fog.color.setHex(0x9faab4);
    scene.background.setHex(0x9faab4);
    renderer.toneMappingExposure = 0.90;
    atmosUniforms.uAtmosScatterColor.value.setHex(0xb0bac4);
  }
  if (mode === 'sunset') {
    sunOffsetVec.set(-84,29,123);
    sunLight.color.setHex(0xffaa63); sunLight.intensity=2.2;
    hemiLight.color.setHex(0x8eaadc); hemiLight.intensity=.54;
    hemiLight.groundColor.setHex(0x393442);
    scene.fog.color.setHex(0xbc8975); scene.background.setHex(0xb88674);
    atmosUniforms.uAtmosScatterColor.value.setHex(0xe69064);
    renderer.toneMappingExposure=.93;
  }
  if(wetRoad){sunLight.intensity*=.52; hemiLight.intensity*=1.33; scene.fog.color.lerp(new THREE.Color(0x526886),.4)}
  sunDirNorm.copy(sunOffsetVec).normalize();
  skyUniforms.uSunDir.value.copy(sunDirNorm);
  atmosUniforms.uAtmosSunDir.value.copy(sunDirNorm);

  for (const sp of headLightRig.spots) { sp.intensity = isNight ? 4.8 : 0.0; sp.visible = true; }
  for (const cn of headLightRig.cones) cn.visible = isNight;
  for (const fl of (headLightRig.flares || [])) fl.visible = isNight;
  if (headLightRig.groundPool) headLightRig.groundPool.visible = isNight;
  if (typeof baylineWorldGroup !== 'undefined' && baylineWorldGroup.userData && baylineWorldGroup.userData.nightOnlyGroup) {
    baylineWorldGroup.userData.nightOnlyGroup.visible = isNight;
  }
  if (typeof shutoRoadObj !== 'undefined' && shutoRoadObj && typeof shutoRoadObj.setNight === 'function') {
    shutoRoadObj.setNight(isNight ? 1 : 0);
  }
  if (typeof shutoWorldGroup !== 'undefined' && shutoWorldGroup.userData) {
    if (shutoWorldGroup.userData.nightOnlyGroup) shutoWorldGroup.userData.nightOnlyGroup.visible = isNight;
    if (shutoWorldGroup.userData.bldgMats) {
      const bIntens = isNight ? [0.82, 0.75, 0.65] : [0.0, 0.0, 0.0];
      shutoWorldGroup.userData.bldgMats.forEach((bm, idx) => { bm.emissiveIntensity = bIntens[idx] || 0; });
    }
  }

  rebuildEnvMap(isNight);
  roadFinish();
  patchSceneMaterialsForAtmos(scene);
freezeStaticGroup(docksWorldGroup);
freezeStaticGroup(circuitWorldGroup);
freezeStaticGroup(tougeWorldGroup);
  if (typeof applyCamColorGrade === 'function') applyCamColorGrade();
  renderer.shadowMap.needsUpdate = true;

  const btnTod = document.getElementById('btn-time-of-day');
  if (btnTod) {
    btnTod.textContent = timeOfDay.toUpperCase();
    btnTod.classList.toggle('text-amber-300', !isNight);
    btnTod.classList.toggle('border-amber-400/35', !isNight);
    btnTod.classList.toggle('text-sky-300', isNight);
    btnTod.classList.toggle('border-sky-400/40', isNight);
  }
}
document.getElementById('btn-time-of-day')?.addEventListener('click', () => {
  setTimeOfDay(timeOfDay === 'day' ? 'sunset' : timeOfDay === 'sunset' ? 'night' : 'day');
});

let camFilterMode = 'gt_real'; // 'gt_real' | 'wangan' | 'off'
function getCamFilterLabel(mode) {
  return mode === 'gt_real' ? 'GT REAL' : (mode === 'wangan' ? 'WANGAN' : 'GRADE OFF');
}
function applyCamColorGrade() {
  const mode = camFilterMode;
  const cv = document.getElementById('game-canvas');
  const grd = document.getElementById('real-cam-grade');
  const vig = document.getElementById('real-cam-vignette');
  const inStudio = typeof showcaseWorldGroup !== 'undefined' && showcaseWorldGroup.visible;
  const isNight = typeof timeOfDay !== 'undefined' && timeOfDay === 'night';
  const webglPostActive = (typeof postFxReady !== 'undefined' && postFxReady) && (typeof powerMode === 'undefined' || powerMode !== 'ultra');
  if (webglPostActive) {
    // WebGLポストプロセス側でHDRカラグレを完結させるため、CSS側の二重掛けを無効化
    if (cv) cv.style.filter = 'none';
    if (grd) grd.style.opacity = '0.0';
    if (vig) vig.style.opacity = '0.0';
    return;
  }
  // Ultra省電力モード／非PostFX環境向けCSSフォールバック
  if (cv) {
    if (mode === 'off') {
      cv.style.filter = 'none';
    } else if (inStudio) {
      cv.style.filter = mode === 'wangan'
        ? 'contrast(1.10) saturate(0.92) brightness(1.01)'
        : 'contrast(1.07) saturate(0.96) brightness(1.02)';
    } else if (isNight) {
      cv.style.filter = mode === 'wangan'
        ? 'contrast(1.18) saturate(0.94) brightness(1.02) hue-rotate(-4deg)'
        : 'contrast(1.14) saturate(0.92) brightness(1.03)';
    } else {
      cv.style.filter = mode === 'wangan'
        ? 'contrast(1.16) saturate(0.88) brightness(0.98) sepia(0.08) hue-rotate(-3deg)'
        : 'contrast(1.12) saturate(0.94) brightness(0.99)';
    }
  }
  if (grd) {
    if (mode === 'off' || inStudio) {
      grd.style.opacity = '0.0';
    } else if (isNight) {
      grd.style.background = mode === 'wangan'
        ? 'linear-gradient(180deg, rgba(16,64,112,0.24) 0%, rgba(12,24,44,0.10) 58%, rgba(255,140,60,0.16) 100%)'
        : 'linear-gradient(180deg, rgba(35,75,135,0.16) 0%, rgba(15,25,45,0.08) 60%, rgba(8,14,26,0.20) 100%)';
      grd.style.opacity = mode === 'wangan' ? '0.85' : '0.55';
    } else {
      grd.style.background = mode === 'wangan'
        ? 'linear-gradient(180deg, rgba(45,115,150,0.20) 0%, rgba(255,176,102,0.20) 55%, rgba(16,28,40,0.26) 100%)'
        : 'linear-gradient(180deg, rgba(135,175,225,0.12) 0%, rgba(255,212,165,0.10) 54%, rgba(18,28,44,0.18) 100%)';
      grd.style.opacity = mode === 'wangan' ? '0.85' : '0.58';
    }
  }
  if (vig) {
    vig.style.opacity = mode === 'off' ? '0.0' : (inStudio ? '0.22' : (mode === 'wangan' ? '0.85' : '0.58'));
  }
}
function setCamFilter(mode) {
  if (mode === 'real') mode = 'gt_real';
  else if (mode === 'film') mode = 'wangan';
  camFilterMode = mode;
  applyCamColorGrade();
  const btn = document.getElementById('btn-cam-filter');
  if (btn) {
    btn.textContent = getCamFilterLabel(mode);
    btn.classList.toggle('text-emerald-300', mode === 'gt_real');
    btn.classList.toggle('border-emerald-400/35', mode === 'gt_real');
    btn.classList.toggle('text-amber-300', mode === 'wangan');
    btn.classList.toggle('border-amber-400/35', mode === 'wangan');
    btn.classList.toggle('text-slate-400', mode === 'off');
  }
}
function cycleCamFilter() {
  setCamFilter(camFilterMode === 'gt_real' ? 'wangan' : (camFilterMode === 'wangan' ? 'off' : 'gt_real'));
}
document.getElementById('btn-cam-filter')?.addEventListener('click', cycleCamFilter);
setCamFilter('gt_real');

document.getElementById('btn-telemetry').addEventListener('click', () => {
  const tp = document.getElementById('telemetry-panel');
  const ts = document.getElementById('gt7-tire-silhouette');
  const show = tp.classList.contains('hidden');
  [tp, ts].forEach((el) => {
    if (!el) return;
    if (show) { el.classList.remove('hidden', 'sm:flex'); el.classList.add('flex'); }
    else { el.classList.add('hidden'); el.classList.remove('flex', 'sm:flex'); }
  });
});

// Assoluto-style Tuning & Assist Controls
let assistPct = 25;
let lsdLockPct = 80;
const GEAR_RATIO_PRESETS = [
  { label: '1 (超ショート 5.10)', finalDrive: 5.10 },
  { label: '2 (ショート 4.85)', finalDrive: 4.85 },
  { label: '3 (ジムカーナ 4.60)', finalDrive: 4.60 },
  { label: '4 (やや加速 4.35)', finalDrive: 4.35 },
  { label: '5 (標準 4.10)', finalDrive: 4.10 },
  { label: '6 (やや高速 3.85)', finalDrive: 3.85 },
  { label: '7 (高速ドリ 3.60)', finalDrive: 3.60 },
  { label: '8 (ロング 3.38)', finalDrive: 3.38 },
  { label: '9 (超ロング 3.15)', finalDrive: 3.15 },
  { label: '10 (最高速 2.92)', finalDrive: 2.92 }
];
let gearPresetIdx = 4; // 0-indexed -> Preset 5 (4.10)
let absEnabled = true;
let tcsEnabled = false;
let speedSteerEnabled = true;
let sliderThrottle = 0;
let touchGasAnalog = 0;

const rangeAssist = document.getElementById('range-assist');
const valAssist = document.getElementById('val-assist');
rangeAssist.addEventListener('input', () => {
  assistPct = Number(rangeAssist.value);
  valAssist.textContent = `${assistPct}%`;
});

const rangeLsd = document.getElementById('range-lsd');
const valLsd = document.getElementById('val-lsd');
rangeLsd.addEventListener('input', () => {
  lsdLockPct = Number(rangeLsd.value);
  valLsd.textContent = `${lsdLockPct}%`;
});

const rangeGearPreset = document.getElementById('range-gear-preset');
const valGearPreset = document.getElementById('val-gear-preset');
rangeGearPreset.addEventListener('input', () => {
  gearPresetIdx = Number(rangeGearPreset.value) - 1;
  const preset = GEAR_RATIO_PRESETS[gearPresetIdx];
  CAR_PARAMS.finalDrive = preset.finalDrive;
  CAR_PARAMS.gearMaxSpeeds = computeTheoreticalGearMaxSpeeds(CAR_PARAMS);
  valGearPreset.textContent = preset.label;
  if (typeof drawGearRatioGraph === 'function') drawGearRatioGraph();
});

function togglePill(btn, label, active) {
  btn.textContent = `${label}: ${active ? 'ON' : 'OFF'}`;
  btn.className = active
    ? 'px-2 py-1 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-bold'
    : 'px-2 py-1 rounded-md bg-slate-800 border border-white/15 text-slate-400 text-[10px] font-bold';
}
const indAbs = document.getElementById('ind-abs');
const indTcs = document.getElementById('ind-tcs');
const indEbrk = document.getElementById('ind-ebrk');
document.getElementById('btn-abs').addEventListener('click', (e) => {
  absEnabled = !absEnabled;
  togglePill(e.currentTarget, 'ABS', absEnabled);
  indAbs.className = absEnabled
    ? 'px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 text-center'
    : 'px-1.5 py-0.5 rounded bg-slate-800/80 text-slate-500 border border-white/10 text-center';
});
document.getElementById('btn-tcs').addEventListener('click', (e) => {
  tcsEnabled = !tcsEnabled;
  togglePill(e.currentTarget, 'TCS', tcsEnabled);
  indTcs.className = tcsEnabled
    ? 'px-1.5 py-0.5 rounded bg-amber-500/25 text-amber-300 border border-amber-400/50 text-center'
    : 'px-1.5 py-0.5 rounded bg-slate-800/80 text-slate-500 border border-white/10 text-center';
});
let manualTrans = true;
const btnMt = document.getElementById('btn-mt');
const hudTransMode = document.getElementById('hud-trans-mode');
btnMt.addEventListener('click', () => {
  manualTrans = !manualTrans;
  btnMt.textContent = manualTrans ? 'MT' : 'AT';
  btnMt.className = manualTrans
    ? 'px-1.5 py-1 rounded-md bg-orange-500/25 border border-orange-400/50 text-orange-300 text-[10px] font-bold'
    : 'px-1.5 py-1 rounded-md bg-sky-500/20 border border-sky-400/40 text-sky-300 text-[10px] font-bold';
  hudTransMode.textContent = manualTrans ? 'MT' : 'AT';
});

function shiftUp() {
  if (manualTrans && state.isReverseGear) {
    state.isReverseGear = false;
    state.reverseHoldTime = 0;
    state.gear = 1;
    playShiftClunk();
    return;
  }
  if (manualTrans && state.gear < 5) {
    state.gear++;
    state.shiftTimer = 0.14;
    state.shiftDir = 1;
    playShiftClunk();
    if (state.boost > 0.25 && state.rpm > 4800) playBovOrPop(true);
  }
}
function shiftDown() {
  if (manualTrans && !state.isReverseGear && state.gear === 1 && Math.hypot(state.vx, state.vz) < 3.2) {
    state.isReverseGear = true;
    state.reverseHoldTime = 0.35;
    playShiftClunk();
    return;
  }
  if (manualTrans && state.gear > 1) {
    state.gear--;
    state.shiftTimer = 0.13;
    state.shiftDir = -1;
    const dr = document.getElementById('select-drive').value;
    const avgW = dr === 'fwd'
      ? (state.wheelOmega[0] + state.wheelOmega[1]) * 0.5
      : dr === 'awd'
        ? (state.wheelOmega[0] + state.wheelOmega[1] + state.wheelOmega[2] + state.wheelOmega[3]) * 0.25
        : (state.wheelOmega[2] + state.wheelOmega[3]) * 0.5;
    const newRatio = CAR_PARAMS.gearRatios[state.gear - 1] * CAR_PARAMS.finalDrive;
    state.downshiftTargetRpm = THREE.MathUtils.clamp((Math.max(0, avgW) * newRatio * 30) / Math.PI, CAR_PARAMS.idleRpm, CAR_PARAMS.redlineRpm - 250);
    playShiftClunk();
  }
}
document.getElementById('btn-shift-up').addEventListener('click', shiftUp);
document.getElementById('btn-shift-down').addEventListener('click', shiftDown);

document.getElementById('btn-spdsteer').addEventListener('click', (e) => {
  speedSteerEnabled = !speedSteerEnabled;
  togglePill(e.currentTarget, '感応', speedSteerEnabled);
});
let ebrakeAutoClutch = true;
const btnEbrakeClutch = document.getElementById('btn-ebrake-clutch');
if (btnEbrakeClutch) {
  btnEbrakeClutch.addEventListener('click', () => {
    ebrakeAutoClutch = !ebrakeAutoClutch;
    btnEbrakeClutch.textContent = `サイド時クラッチ自動断: ${ebrakeAutoClutch ? 'ON' : 'OFF'}`;
    btnEbrakeClutch.className = ebrakeAutoClutch
      ? 'px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[9px] font-bold'
      : 'px-1.5 py-0.5 rounded bg-slate-800 border border-white/15 text-slate-400 text-[9px] font-bold';
  });
}

let padDeadzone = 0.08;
let padSteerCurve = 1.5;
let padMaxSteerPct = 100;
let padRumbleEnabled = true;
const rngPadDz = document.getElementById('range-pad-dz');
const valPadDz = document.getElementById('val-pad-dz');
if (rngPadDz) rngPadDz.addEventListener('input', () => {
  padDeadzone = Number(rngPadDz.value) / 100;
  if (valPadDz) valPadDz.textContent = `${rngPadDz.value}%`;
});
const rngPadCurve = document.getElementById('range-pad-curve');
const valPadCurve = document.getElementById('val-pad-curve');
if (rngPadCurve) rngPadCurve.addEventListener('input', () => {
  padSteerCurve = Number(rngPadCurve.value);
  if (valPadCurve) valPadCurve.textContent = padSteerCurve.toFixed(1);
});
const rngPadMaxSteer = document.getElementById('range-pad-maxsteer');
const valPadMaxSteer = document.getElementById('val-pad-maxsteer');
if (rngPadMaxSteer) rngPadMaxSteer.addEventListener('input', () => {
  padMaxSteerPct = Number(rngPadMaxSteer.value);
  if (valPadMaxSteer) valPadMaxSteer.textContent = `${padMaxSteerPct}%`;
});
const btnPadRumble = document.getElementById('btn-pad-rumble');
if (btnPadRumble) btnPadRumble.addEventListener('click', () => {
  padRumbleEnabled = !padRumbleEnabled;
  togglePill(btnPadRumble, '振動', padRumbleEnabled);
});

const padState = {
  connected: false,
  throttle: 0,
  brake: 0,
  ebrake: false,
  clutch: false,
  steerActive: false,
  prevBtns: [false, false, false, false, false, false, false, false, false, false],
  lastRumbleMs: 0
};
const hudPadBadge = document.getElementById('hud-pad-badge');
const padStatusInfoEl = document.getElementById('pad-status-info');
const btnPadRStick = document.getElementById('btn-pad-rstick');
const btnPadDigSmooth = document.getElementById('btn-pad-digsmooth');
let padRightStickDrive = false;
let padDigitalSmooth = true;
const padRestAxesMap = new Map();
let padLastPollMs = 0;
let padPrevDpadSteer = 0;
let padLastStatusText = '';

if (btnPadRStick) {
  btnPadRStick.addEventListener('click', () => {
    padRightStickDrive = !padRightStickDrive;
    btnPadRStick.textContent = padRightStickDrive ? '右スティック: ON' : '右スティック: OFF';
    btnPadRStick.className = padRightStickDrive
      ? 'px-2 py-1 rounded bg-sky-500/20 border border-sky-400/40 text-sky-300 text-[11px] font-bold'
      : 'px-2 py-1 rounded bg-slate-800 border border-white/15 text-slate-300 text-[11px] font-bold';
  });
}
if (btnPadDigSmooth) {
  btnPadDigSmooth.addEventListener('click', () => {
    padDigitalSmooth = !padDigitalSmooth;
    btnPadDigSmooth.textContent = padDigitalSmooth ? 'デジタル補正: ON' : 'デジタル補正: OFF';
    btnPadDigSmooth.className = padDigitalSmooth
      ? 'px-2 py-1 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[11px] font-bold'
      : 'px-2 py-1 rounded bg-slate-800 border border-white/15 text-slate-300 text-[11px] font-bold';
  });
}

