'use strict';
function bindTouch(id, prop) {
  const el = document.getElementById(id);
  if (!el) return;
  const activeIds = new Set();
  const activeTouchIds = new Set();
  const update = () => {
    const pressed = activeIds.size > 0 || activeTouchIds.size > 0;
    keys[prop] = pressed;
    el.classList.toggle('active', pressed);
  };
  el.addEventListener('touchstart', (e) => {
    e.preventDefault();
    initAudio();
    if (e.changedTouches) {
      for (let i = 0; i < e.changedTouches.length; i++) activeTouchIds.add(e.changedTouches[i].identifier);
    }
    update();
  }, { passive: false });
  const releaseTouch = (e) => {
    let changed = false;
    if (e.changedTouches) {
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (activeTouchIds.delete(e.changedTouches[i].identifier)) changed = true;
      }
    }
    if (!e.touches || e.touches.length === 0) {
      if (activeTouchIds.size > 0) { activeTouchIds.clear(); changed = true; }
    }
    if (changed) update();
  };
  el.addEventListener('touchend', releaseTouch, { passive: true });
  el.addEventListener('touchcancel', releaseTouch, { passive: true });
  window.addEventListener('touchend', releaseTouch, { passive: true });
  window.addEventListener('touchcancel', releaseTouch, { passive: true });
  el.addEventListener('contextmenu', (e) => { e.preventDefault(); });
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    initAudio();
    activeIds.add(e.pointerId);
    update();
  });
  const release = (e) => {
    if (activeIds.delete(e.pointerId)) update();
  };
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  (window.__touchResetters = window.__touchResetters || []).push(() => { activeIds.clear(); activeTouchIds.clear(); update(); });
}
(function bindAnalogGasPedal() {
  const gasEl = document.getElementById('t-gas');
  const gasFillEl = document.getElementById('t-gas-fill');
  const gasPctEl = document.getElementById('t-gas-pct');
  if (!gasEl) return;
  const gasPointers = new Map();
  const gasTouches = new Map();
  let cachedGasRect = null;
  let lastGasPctTxt = '';
  const refreshGasRect = () => { cachedGasRect = gasEl.getBoundingClientRect(); };
  window.addEventListener('resize', () => { cachedGasRect = null; });
  const calcGasFromClientY = (clientY) => {
    const r = cachedGasRect || (cachedGasRect = gasEl.getBoundingClientRect());
    if (!r || r.height <= 1) return 1.0;
    const fracFromBottom = THREE.MathUtils.clamp((r.bottom - clientY) / r.height, 0, 1);
    if (fracFromBottom >= 0.80) return 1.0;
    return THREE.MathUtils.clamp(0.06 + (fracFromBottom / 0.80) * 0.94, 0.06, 1.0);
  };
  const syncGasState = () => {
    let maxVal = 0;
    for (const v of gasPointers.values()) if (v > maxVal) maxVal = v;
    for (const v of gasTouches.values()) if (v > maxVal) maxVal = v;
    touchGasAnalog = maxVal;
    gasEl.classList.toggle('active', maxVal > 0);
    if (gasFillEl) gasFillEl.style.transform = `scaleY(${maxVal.toFixed(4)})`;
    if (gasPctEl) {
      const txt = maxVal > 0 ? `${Math.round(maxVal * 100)}%` : 'SLIDE / ACCEL';
      if (txt !== lastGasPctTxt) { lastGasPctTxt = txt; gasPctEl.textContent = txt; }
    }
  };
  gasEl.addEventListener('touchstart', (e) => {
    e.preventDefault();
    initAudio();
    refreshGasRect();
    if (e.changedTouches) {
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        gasTouches.set(t.identifier, calcGasFromClientY(t.clientY));
      }
    }
    syncGasState();
  }, { passive: false });
  const moveGasTouch = (e) => {
    if (!gasTouches.size || !e.changedTouches) return;
    let updated = false;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (gasTouches.has(t.identifier)) {
        gasTouches.set(t.identifier, calcGasFromClientY(t.clientY));
        updated = true;
      }
    }
    if (updated) syncGasState();
  };
  const endGasTouch = (e) => {
    let updated = false;
    if (e.changedTouches) {
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (gasTouches.delete(e.changedTouches[i].identifier)) updated = true;
      }
    }
    if ((!e.touches || e.touches.length === 0) && gasTouches.size > 0) {
      gasTouches.clear();
      updated = true;
    }
    if (updated) syncGasState();
  };
  window.addEventListener('touchmove', moveGasTouch, { passive: true });
  window.addEventListener('touchend', endGasTouch, { passive: true });
  window.addEventListener('touchcancel', endGasTouch, { passive: true });
  gasEl.addEventListener('contextmenu', (e) => { e.preventDefault(); });
  gasEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    initAudio();
    refreshGasRect();
    gasPointers.set(e.pointerId, calcGasFromClientY(e.clientY));
    syncGasState();
  });
  const moveGasPtr = (e) => {
    if (!gasPointers.has(e.pointerId)) return;
    gasPointers.set(e.pointerId, calcGasFromClientY(e.clientY));
    syncGasState();
  };
  const releaseGas = (e) => {
    if (gasPointers.delete(e.pointerId)) syncGasState();
  };
  window.addEventListener('pointermove', moveGasPtr);
  window.addEventListener('pointerup', releaseGas);
  window.addEventListener('pointercancel', releaseGas);
  window.__resetGasPedal = () => { gasPointers.clear(); gasTouches.clear(); syncGasState(); };
})();
bindTouch('t-brake', 'down');
bindTouch('t-ebrake', 'space');
bindTouch('t-clutch', 'clutch');
bindTouch('t-steer-left', 'left');
bindTouch('t-steer-right', 'right');

document.addEventListener('contextmenu', (e) => {
  if (!['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target?.tagName)) e.preventDefault();
});
document.addEventListener('selectstart', (e) => {
  if (!['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target?.tagName)) e.preventDefault();
});

function bindTapAction(id, fn) {
  const el = document.getElementById(id);
  if (!el) return;
  let lastFire = 0;
  const fire = (e) => {
    if (e) e.preventDefault();
    const now = performance.now();
    if (now - lastFire < 45) return;
    lastFire = now;
    initAudio();
    el.classList.add('active');
    fn();
  };
  el.addEventListener('touchstart', (e) => { e.preventDefault(); }, { passive: false });
  el.addEventListener('contextmenu', (e) => { e.preventDefault(); });
  el.addEventListener('pointerdown', fire);
  const unpress = () => el.classList.remove('active');
  el.addEventListener('pointerup', unpress);
  el.addEventListener('pointercancel', unpress);
  el.addEventListener('pointerleave', unpress);
  el.addEventListener('lostpointercapture', unpress);
  el.addEventListener('touchend', unpress, { passive: true });
  el.addEventListener('touchcancel', unpress, { passive: true });
}
const resetAllTouchInputs = () => {
  if (Array.isArray(window.__touchResetters)) window.__touchResetters.forEach(fn => { try { fn(); } catch (_) {} });
  if (typeof window.__resetGasPedal === 'function') window.__resetGasPedal();
};
window.addEventListener('blur', resetAllTouchInputs);
document.addEventListener('visibilitychange', () => { if (document.hidden) resetAllTouchInputs(); });
bindTapAction('t-shift-up', shiftUp);
bindTapAction('t-shift-down', shiftDown);

// Control Layout & Visibility Settings
const touchLayer = document.getElementById('touch-controls-layer');
const steerGroup = document.getElementById('ctrl-steer-group');
const pedalGroup = document.getElementById('ctrl-pedal-group');
const selectCtrlLayout = document.getElementById('select-ctrl-layout');
const selectTouchUi = document.getElementById('select-touch-ui');

function applyControlLayout() {
  const layout = selectCtrlLayout.value;
  if (layout === 'left-steer') {
    touchLayer.className = 'absolute bottom-3 left-3 right-3 z-20 flex flex-row justify-between items-end pointer-events-none';
    steerGroup.style.order = '1';
    pedalGroup.style.order = '3';
  } else if (layout === 'right-steer') {
    touchLayer.className = 'absolute bottom-3 left-3 right-3 z-20 flex flex-row justify-between items-end pointer-events-none';
    pedalGroup.style.order = '1';
    steerGroup.style.order = '3';
  } else {
    // center-steer (lift steering cleanly above round tachometer)
    touchLayer.className = 'absolute bottom-40 left-3 right-3 z-20 flex flex-row justify-around items-end pointer-events-none';
    steerGroup.style.order = '2';
    pedalGroup.style.order = '3';
  }
  const _mm = document.getElementById('main-menu-overlay');
  if (_mm && !_mm.classList.contains('hidden')) {
    touchLayer.classList.add('hidden');
    touchLayer.style.display = 'none';
  }
}
selectCtrlLayout.addEventListener('change', applyControlLayout);

const btnMobileUi = document.getElementById('btn-mobile-ui');
const mobileSteerBtns = document.getElementById('mobile-steer-buttons');
const btnMobileSteerMode = document.getElementById('btn-mobile-steer-mode');
const steerWheelWrapEl = document.getElementById('steer-wheel-wrap');
const isPhoneViewport = () => window.innerWidth <= 860 || (Math.min(window.innerWidth, window.innerHeight) <= 540 && window.innerWidth <= 960);
const isPortraitPhone = () => window.innerWidth <= 640 || (window.innerWidth < window.innerHeight && window.innerWidth <= 900);
let mobileManualOverride = null; // null = auto-detect from screen size
let mobileUiEnabled = isPhoneViewport();
let mobileSteerStyle = 'buttons'; // 'buttons' | 'joystick' | 'wheel'
if (mobileUiEnabled) selectTouchUi.value = 'mobile';

const isTabletViewport = () => {
  const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  return isTouch && !isPhoneViewport();
};
function syncMobileUiState() {
  const tabletActive = !mobileUiEnabled && isTabletViewport() && (!selectTouchUi || selectTouchUi.value !== 'off');
  document.body.classList.toggle('mobile-ui', mobileUiEnabled);
  document.body.classList.toggle('mobile-portrait', mobileUiEnabled && isPortraitPhone());
  document.body.classList.toggle('tablet-ui', tabletActive);
  if (btnMobileUi) {
    btnMobileUi.classList.toggle('border-orange-500/70', mobileUiEnabled);
    btnMobileUi.classList.toggle('text-orange-300', mobileUiEnabled);
    btnMobileUi.classList.toggle('bg-orange-500/20', mobileUiEnabled);
    btnMobileUi.textContent = mobileUiEnabled ? 'MOBILE: ON' : 'MOBILE';
  }
  const mobileJoyEl = document.getElementById('mobile-steer-joystick');
  if (mobileSteerBtns && steerWheelWrapEl && btnMobileSteerMode) {
    if (mobileUiEnabled) {
      btnMobileSteerMode.classList.remove('hidden');
      const useJoy = mobileSteerStyle === 'joystick';
      const useBtns = mobileSteerStyle === 'buttons';
      const useWheel = mobileSteerStyle === 'wheel';
      if (mobileJoyEl) {
        mobileJoyEl.classList.toggle('hidden', !useJoy);
        mobileJoyEl.classList.toggle('flex', useJoy);
      }
      mobileSteerBtns.classList.toggle('hidden', !useBtns);
      mobileSteerBtns.classList.toggle('flex', useBtns);
      steerWheelWrapEl.classList.toggle('hidden', !useWheel);
      btnMobileSteerMode.textContent = useJoy ? 'ステア: スティック' : (useBtns ? 'ステア: ◀▶' : 'ステア: ハンドル');
      const selStyle = document.getElementById('select-mobile-steer-style');
      if (selStyle && selStyle.value !== mobileSteerStyle) selStyle.value = mobileSteerStyle;
    } else {
      btnMobileSteerMode.classList.add('hidden');
      if (mobileJoyEl) {
        mobileJoyEl.classList.add('hidden');
        mobileJoyEl.classList.remove('flex');
      }
      mobileSteerBtns.classList.add('hidden');
      mobileSteerBtns.classList.remove('flex');
      steerWheelWrapEl.classList.remove('hidden');
    }
  }
}

if (btnMobileUi) {
  btnMobileUi.addEventListener('click', () => {
    mobileUiEnabled = !mobileUiEnabled;
    mobileManualOverride = mobileUiEnabled;
    if (mobileUiEnabled) {
      selectTouchUi.value = 'mobile';
      touchLayer.classList.remove('hidden');
    } else if (selectTouchUi.value === 'mobile') {
      selectTouchUi.value = 'on';
    }
    applyTouchVisibility();
  });
}
const selMobileSteerStyle = document.getElementById('select-mobile-steer-style');
if (selMobileSteerStyle) {
  selMobileSteerStyle.addEventListener('change', () => {
    mobileSteerStyle = selMobileSteerStyle.value;
    syncMobileUiState();
  });
}
if (btnMobileSteerMode) {
  btnMobileSteerMode.addEventListener('click', () => {
    mobileSteerStyle = mobileSteerStyle === 'joystick' ? 'buttons' : (mobileSteerStyle === 'buttons' ? 'wheel' : 'joystick');
    syncMobileUiState();
  });
}

// Virtual Analog Steering Joystick Logic
let joyActive = false;
let joySteerVal = 0;
let joyPointerId = null;
let joyOriginX = 0;
let joyOriginY = 0;
const joyPadEl = document.getElementById('mobile-steer-joystick');
const joyKnobEl = document.getElementById('joy-knob');
if (joyPadEl && joyKnobEl) {
  const updateJoy = (clientX, clientY) => {
    const maxTravel = Math.max(54, Math.min(115, joyPadEl.clientWidth * 0.34));
    let dx = clientX - joyOriginX;
    if (Math.abs(dx) > maxTravel) {
      joyOriginX = clientX - Math.sign(dx) * maxTravel;
      dx = clientX - joyOriginX;
    }
    const dy = clientY - joyOriginY;
    const clampedX = Math.max(-maxTravel, Math.min(maxTravel, dx));
    const clampedY = Math.max(-24, Math.min(24, dy));
    const dead = 5;
    const absX = Math.max(0, Math.abs(clampedX) - dead);
    const norm = absX / Math.max(1, maxTravel - dead);
    // Positive steerInput = LEFT (-dx), Negative = RIGHT (+dx)
    joySteerVal = norm > 0 ? -Math.sign(clampedX) * Math.pow(norm, 1.25) : 0;
    joyKnobEl.style.transition = 'none';
    joyKnobEl.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${clampedY.toFixed(1)}px, 0)`;
    joyKnobEl.style.borderColor = norm > 0.05 ? 'rgba(249, 115, 22, 0.95)' : 'rgba(255, 255, 255, 0.6)';
  };
  const resetJoy = (e) => {
    if (e && joyPointerId !== null && e.pointerId !== joyPointerId) return;
    joyActive = false;
    joySteerVal = 0;
    joyPointerId = null;
    joyPadEl.classList.remove('active');
    joyKnobEl.style.transition = 'transform 0.12s cubic-bezier(0.16, 1, 0.3, 1)';
    joyKnobEl.style.transform = 'translate3d(0px, 0px, 0)';
    joyKnobEl.style.borderColor = 'rgba(255, 255, 255, 0.6)';
  };
  let joyTouchId = null;
  joyPadEl.addEventListener('touchstart', (e) => {
    e.preventDefault();
    initAudio();
    const t = e.changedTouches && e.changedTouches[0];
    if (t) {
      joyActive = true;
      joyTouchId = t.identifier;
      joyOriginX = t.clientX;
      joyOriginY = t.clientY;
      joyPadEl.classList.add('active');
      updateJoy(t.clientX, t.clientY);
    }
  }, { passive: false });
  window.addEventListener('touchmove', (e) => {
    if (!joyActive || joyTouchId === null || !e.changedTouches) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === joyTouchId) { updateJoy(t.clientX, t.clientY); break; }
    }
  }, { passive: true });
  const endJoyTouch = (e) => {
    if (joyTouchId === null) return;
    if (e.changedTouches) {
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === joyTouchId) {
          joyTouchId = null;
          resetJoy();
          return;
        }
      }
    }
    if (!e.touches || e.touches.length === 0) { joyTouchId = null; resetJoy(); }
  };
  window.addEventListener('touchend', endJoyTouch, { passive: true });
  window.addEventListener('touchcancel', endJoyTouch, { passive: true });
  joyPadEl.addEventListener('contextmenu', (e) => { e.preventDefault(); });
  joyPadEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    initAudio();
    joyActive = true;
    joyPointerId = e.pointerId;
    joyOriginX = e.clientX;
    joyOriginY = e.clientY;
    joyPadEl.classList.add('active');
    updateJoy(e.clientX, e.clientY);
  });
  window.addEventListener('pointermove', (e) => {
    if (!joyActive || e.pointerId !== joyPointerId) return;
    updateJoy(e.clientX, e.clientY);
  });
  window.addEventListener('pointerup', resetJoy);
  window.addEventListener('pointercancel', resetJoy);
}

function applyTouchVisibility() {
  const _mmEl = document.getElementById('main-menu-overlay'); if (menuActive || (typeof spectateMode !== 'undefined' && spectateMode) || (_mmEl && !_mmEl.classList.contains('hidden'))) {
    touchLayer.classList.add('hidden');
    touchLayer.style.display = 'none';
    syncMobileUiState();
    return;
  }
  const mode = selectTouchUi.value;
  const isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  if (mode === 'mobile') {
    mobileUiEnabled = true;
    touchLayer.classList.remove('hidden');
  } else if (mode === 'off' || (mode === 'touch' && !isTouchDevice)) {
    if (mode === 'off') mobileUiEnabled = false;
    touchLayer.classList.add('hidden');
  } else {
    mobileUiEnabled = mobileManualOverride !== null ? mobileManualOverride : isPhoneViewport();
    touchLayer.classList.remove('hidden');
  }
  touchLayer.style.display = touchLayer.classList.contains('hidden') ? 'none' : '';
  syncMobileUiState();
}
      let pauseActive = false;
const pauseModalEl = document.getElementById('pause-menu-modal');
const btnPauseToggleEl = document.getElementById('btn-pause-toggle');
const btnPauseResumeEl = document.getElementById('btn-pause-resume');
const btnInputTouchEl = document.getElementById('btn-input-touch');
const btnInputKeyboardEl = document.getElementById('btn-input-keyboard');

function syncInputModeButtons() {
  const isKeyboardOnly = selectTouchUi.value === 'off';
  if (btnInputTouchEl) {
    btnInputTouchEl.className = !isKeyboardOnly
      ? 'hud-btn-accent py-1.5 text-xs font-black rounded'
      : 'hud-btn py-1.5 text-xs font-bold text-slate-300 rounded';
  }
  if (btnInputKeyboardEl) {
    btnInputKeyboardEl.className = isKeyboardOnly
      ? 'hud-btn-accent py-1.5 text-xs font-black rounded'
      : 'hud-btn py-1.5 text-xs font-bold text-slate-300 rounded';
  }
}
let pauseStartedAt = 0;
let builderStartedAt = 0;
function shiftLapTimersBy(deltaMs) {
  if (!(deltaMs > 0)) return;
  if (state.nurbStartTime > 0) state.nurbStartTime += deltaMs;
  if (typeof customStartTime !== 'undefined' && customStartTime > 0) customStartTime += deltaMs;
  if (state.dragRunning && state.dragStartTime > 0) state.dragStartTime += deltaMs;
}
let shutoAutoMode = 'off'; // 'off' | 'safe' | 'overtake'
let shutoAutoTargetLat = -3.25;
let shutoAutoWasActive = false;
let shutoAutoGoalLane = -3.25;
let shutoAutoLaneCooldown = 0;
let shutoAutoPlanState = null;
function syncShutoAutoUi() {
  const box = document.getElementById('pause-shuto-autopilot-box');
  if (box) box.classList.toggle('hidden', activeWorld !== 'shuto');
  const stEl = document.getElementById('pause-shuto-auto-status');
  if (stEl) {
    stEl.textContent = shutoAutoMode === 'safe' ? '安全運転 ON' : (shutoAutoMode === 'overtake' ? '爆速追い越し ON' : 'OFF');
    stEl.className = shutoAutoMode === 'off'
      ? 'mono text-[10px] font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-300'
      : (shutoAutoMode === 'safe'
        ? 'mono text-[10px] font-bold px-2 py-0.5 rounded bg-sky-500/25 text-sky-300 border border-sky-400/40'
        : 'mono text-[10px] font-bold px-2 py-0.5 rounded bg-orange-500/25 text-orange-300 border border-orange-400/40');
  }
  const mapBtn = [
    ['btn-shuto-auto-off', 'off'],
    ['btn-shuto-auto-safe', 'safe'],
    ['btn-shuto-auto-overtake', 'overtake']
  ];
  const fsdViz = document.getElementById('hud-fsd-viz');
  if (fsdViz) fsdViz.classList.toggle('hidden', activeWorld !== 'shuto' || shutoAutoMode === 'off');
  mapBtn.forEach(([id, md]) => {
    const b = document.getElementById(id);
    if (!b) return;
    b.classList.toggle('ring-2', shutoAutoMode === md);
    b.classList.toggle('ring-orange-400', shutoAutoMode === md);
  });
}
document.getElementById('btn-shuto-auto-off')?.addEventListener('click', () => { shutoAutoMode = 'off'; syncShutoAutoUi(); });
document.getElementById('btn-shuto-auto-safe')?.addEventListener('click', () => { shutoAutoMode = 'safe'; syncShutoAutoUi(); });
document.getElementById('btn-shuto-auto-overtake')?.addEventListener('click', () => { shutoAutoMode = 'overtake'; syncShutoAutoUi(); });

function openPauseMenu() {
  clearAllInputs();
  if (!pauseActive) pauseStartedAt = performance.now();
  pauseActive = true;
  if (pauseModalEl) pauseModalEl.classList.remove('hidden');
  syncInputModeButtons();
  syncShutoAutoUi();
}
function closePauseMenu() {
  if (pauseActive && pauseStartedAt > 0) {
    shiftLapTimersBy(performance.now() - pauseStartedAt);
    pauseStartedAt = 0;
  }
  pauseActive = false;
  if (pauseModalEl) pauseModalEl.classList.add('hidden');
}
if (btnPauseToggleEl) btnPauseToggleEl.addEventListener('click', () => pauseActive ? closePauseMenu() : openPauseMenu());
if (btnPauseResumeEl) btnPauseResumeEl.addEventListener('click', closePauseMenu);
if (pauseModalEl) {
  pauseModalEl.addEventListener('click', (e) => { if (e.target === pauseModalEl) closePauseMenu(); });
}
if (btnInputTouchEl) {
  btnInputTouchEl.addEventListener('click', () => {
    mobileManualOverride = null;
    const phone = isPhoneViewport();
    selectTouchUi.value = phone ? 'mobile' : 'on';
    applyTouchVisibility();
    syncInputModeButtons();
  });
}
if (btnInputKeyboardEl) {
  btnInputKeyboardEl.addEventListener('click', () => {
    mobileManualOverride = false;
    selectTouchUi.value = 'off';
    applyTouchVisibility();
    syncInputModeButtons();
  });
}
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (typeof builderActive !== 'undefined' && builderActive) return;
    if (typeof menuActive !== 'undefined' && menuActive) return;
    pauseActive ? closePauseMenu() : openPauseMenu();
  }
});
// Auto-close pause menu when picking a course, main menu, setup, or custom builder
['btn-open-menu', 'btn-tuning-toggle', 'btn-warp-docks', 'btn-warp-drag', 'btn-warp-circuit', 'btn-warp-touge', 'btn-warp-bayline', 'btn-warp-nring', 'btn-open-builder', 'btn-reset'].forEach((bid) => {
  const b = document.getElementById(bid);
  if (b) b.addEventListener('click', closePauseMenu);
});
syncInputModeButtons();

selectTouchUi.addEventListener('change', () => {
  if (selectTouchUi.value === 'mobile') mobileManualOverride = true;
  else if (selectTouchUi.value === 'on' || selectTouchUi.value === 'off') mobileManualOverride = false;
  applyTouchVisibility();
});
function onViewportResizeMobileCheck() {
  if (mobileManualOverride === null && selectTouchUi.value !== 'off') {
    const phone = isPhoneViewport();
    mobileUiEnabled = phone;
    selectTouchUi.value = phone ? 'mobile' : 'touch';
    applyTouchVisibility();
  } else {
    syncMobileUiState();
  }
}
window.addEventListener('resize', onViewportResizeMobileCheck);
window.addEventListener('orientationchange', onViewportResizeMobileCheck);
applyControlLayout();
applyTouchVisibility();

// Interactive Steering Wheel Drag Logic (Multi-turn up to +-450 deg)
const steerWheelWrap = document.getElementById('steer-wheel-wrap');
const steerWheelSvg = document.getElementById('steer-wheel-svg');
const steerAngleReadout = document.getElementById('steer-angle-readout');
let wheelDragActive = false;
let wheelDragPointerId = null;
let wheelLastPtrAngle = 0;
let wheelManualDeg = 0; // -450 to +450 (negative = left turn / CCW, positive = right turn / CW)

function getPointerAngleDeg(clientX, clientY) {
  const rect = steerWheelWrap.getBoundingClientRect();
  const cx = rect.left + rect.width * 0.5;
  const cy = rect.top + rect.height * 0.5;
  return Math.atan2(clientY - cy, clientX - cx) * (180 / Math.PI);
}

let wheelDragTouchId = null;
const startWheelDragAt = (clientX, clientY) => {
  initAudio();
  wheelDragActive = true;
  wheelLastPtrAngle = getPointerAngleDeg(clientX, clientY);
  wheelManualDeg = -(state.steerAngle / CAR_PARAMS.maxSteer) * 450;
};
const moveWheelDragAt = (clientX, clientY) => {
  const ang = getPointerAngleDeg(clientX, clientY);
  let delta = ang - wheelLastPtrAngle;
  if (delta > 180) delta -= 360;
  if (delta < -180) delta += 360;
  wheelLastPtrAngle = ang;
  wheelManualDeg = THREE.MathUtils.clamp(wheelManualDeg + delta, -450, 450);
};
steerWheelWrap.addEventListener('touchstart', (e) => {
  if (document.body.classList.contains('tablet-ui')) return;
  e.preventDefault();
  const t = e.changedTouches && e.changedTouches[0];
  if (t) {
    wheelDragTouchId = t.identifier;
    startWheelDragAt(t.clientX, t.clientY);
  }
}, { passive: false });
window.addEventListener('touchmove', (e) => {
  if (!wheelDragActive || wheelDragTouchId === null || !e.changedTouches) return;
  for (let i = 0; i < e.changedTouches.length; i++) {
    const t = e.changedTouches[i];
    if (t.identifier === wheelDragTouchId) { moveWheelDragAt(t.clientX, t.clientY); break; }
  }
}, { passive: true });
const endWheelTouch = (e) => {
  if (wheelDragTouchId === null) return;
  if (e.changedTouches) {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === wheelDragTouchId) {
        wheelDragTouchId = null;
        wheelDragActive = false;
        return;
      }
    }
  }
  if (!e.touches || e.touches.length === 0) { wheelDragTouchId = null; wheelDragActive = false; }
};
window.addEventListener('touchend', endWheelTouch, { passive: true });
window.addEventListener('touchcancel', endWheelTouch, { passive: true });
steerWheelWrap.addEventListener('contextmenu', (e) => { e.preventDefault(); });

steerWheelWrap.addEventListener('pointerdown', (e) => {
  if (document.body.classList.contains('tablet-ui')) return;
  e.preventDefault();
  wheelDragPointerId = e.pointerId;
  startWheelDragAt(e.clientX, e.clientY);
});

window.addEventListener('pointermove', (e) => {
  if (!wheelDragActive || e.pointerId !== wheelDragPointerId) return;
  moveWheelDragAt(e.clientX, e.clientY);
});

function endWheelDrag(e) {
  if (!wheelDragActive || (e && e.pointerId !== undefined && e.pointerId !== wheelDragPointerId)) return;
  wheelDragActive = false;
  wheelDragPointerId = null;
}
window.addEventListener('pointerup', endWheelDrag);
window.addEventListener('pointercancel', endWheelDrag);

