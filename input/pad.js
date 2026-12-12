'use strict';
function classifyGamepad(gp) {
  const id = (gp.id || '').toLowerCase();
  const isStd = gp.mapping === 'standard';
  if (id.includes('joy-con (l)') || (id.includes('joy-con') && id.includes('(l)'))) return { kind: 'joycon_l', badge: 'JOY-CON L', label: 'Nintendo Joy-Con (L)', isStd };
  if (id.includes('joy-con (r)') || (id.includes('joy-con') && id.includes('(r)'))) return { kind: 'joycon_r', badge: 'JOY-CON R', label: 'Nintendo Joy-Con (R)', isStd };
  if (id.includes('pro controller') || id.includes('057e') || id.includes('nintendo') || id.includes('joy-con')) return { kind: 'switch_pro', badge: 'SWITCH PRO', label: 'Nintendo Switch / Pro', isStd };
  if (id.includes('dualsense') || id.includes('054c') || id.includes('0ce6') || id.includes('0df2')) return { kind: 'ps', badge: 'PS5 PAD', label: 'PlayStation DualSense', isStd };
  if (id.includes('dualshock') || id.includes('wireless controller') || id.includes('09cc') || id.includes('05c4') || id.includes('ps4')) return { kind: 'ps', badge: 'PS4 PAD', label: 'PlayStation DualShock', isStd };
  if (id.includes('xbox') || id.includes('045e') || id.includes('xinput')) return { kind: 'xbox', badge: 'XBOX PAD', label: 'Xbox Controller', isStd };
  if (id.includes('backbone') || id.includes('kishi') || id.includes('gamesir') || id.includes('8bitdo') || id.includes('mfi') || id.includes('hori')) return { kind: 'mobile_bt', badge: 'MOBILE PAD', label: 'Mobile / BT Controller', isStd };
  return { kind: isStd ? 'standard' : 'generic_bt', badge: isStd ? 'PAD' : 'BT PAD', label: (gp.id || 'Bluetooth Controller').slice(0, 34), isStd };
}

function decodeHatSwitch(v) {
  if (v === undefined || v === null || v > 1.05 || v < -1.05) return { x: 0, y: 0 };
  const a = Math.round(((v + 1) / 2) * 7);
  const dirs = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
  const d = dirs[(a + 8) % 8]; return d ? { x: d[0], y: d[1] } : { x: 0, y: 0 };
}

function getPadRestAxes(gp) {
  const key = `${gp.index}:${gp.id}`;
  let rest = padRestAxesMap.get(key);
  if (!rest && gp.axes) {
    rest = Array.from(gp.axes, v => (v < -0.7 ? -1 : 0));
    padRestAxesMap.set(key, rest);
  }
  return rest || [];
}

function readNormTriggerAxis(gp, idx) {
  if (!gp || !gp.axes || idx >= gp.axes.length) return 0;
  const rest = getPadRestAxes(gp);
  const raw = gp.axes[idx];
  if (rest[idx] === -1) return Math.max(0, Math.min(1, (raw + 1) * 0.5));
  return Math.max(0, Math.min(1, raw));
}

function syncPadBadge() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  let firstPad = null, jcL = null, jcR = null;
  for (let i = 0; i < pads.length; i++) {
    const p = pads[i];
    if (!p || !p.connected) continue;
    if (!firstPad) firstPad = p;
    const k = classifyGamepad(p).kind;
    if (k === 'joycon_l' && !jcL) jcL = p;
    else if (k === 'joycon_r' && !jcR) jcR = p;
  }
  const hasPad = !!firstPad;
  padState.connected = hasPad;
  if (hudPadBadge) {
    hudPadBadge.classList.toggle('hidden', !hasPad);
    if (hasPad) {
      hudPadBadge.textContent = (jcL && jcR) ? 'JOY-CON L+R' : classifyGamepad(firstPad).badge;
    }
  }
  if (padStatusInfoEl && !hasPad) {
    const msg = '未接続 — Bluetooth/USBでコントローラーを接続し、いずれかのボタンを押してください';
    if (padLastStatusText !== msg) { padLastStatusText = msg; padStatusInfoEl.textContent = msg; }
  }
}
window.addEventListener('gamepadconnected', (e) => {
  if (e && e.gamepad) padRestAxesMap.delete(`${e.gamepad.index}:${e.gamepad.id}`);
  syncPadBadge();
  if (typeof showToast === 'function' && e && e.gamepad) {
    showToast(`🎮 接続: ${classifyGamepad(e.gamepad).label}`);
  }
});
window.addEventListener('gamepaddisconnected', (e) => {
  if (e && e.gamepad) padRestAxesMap.delete(`${e.gamepad.index}:${e.gamepad.id}`);
  syncPadBadge();
  if (!padState.connected) {
    padState.throttle = 0; padState.brake = 0; padState.ebrake = false; padState.clutch = false;
    if (padState.steerActive) { padState.steerActive = false; wheelDragActive = false; wheelManualDeg = 0; }
  }
});

function pollGamepad(nowMs) {
  if (!navigator.getGamepads) return;
  const dtPad = padLastPollMs ? Math.min(0.05, Math.max(0.001, (nowMs - padLastPollMs) * 0.001)) : 0.016;
  padLastPollMs = nowMs;
  const pads = navigator.getGamepads();
  let gp = null, jcL = null, jcR = null;
  for (let i = 0; i < pads.length; i++) {
    const p = pads[i];
    if (!p || !p.connected) continue;
    if (!gp) gp = p;
    const k = classifyGamepad(p).kind;
    if (k === 'joycon_l' && !jcL) jcL = p;
    else if (k === 'joycon_r' && !jcR) jcR = p;
  }
  if (!gp) {
    if (padState.connected) {
      padState.connected = false;
      if (hudPadBadge) hudPadBadge.classList.add('hidden');
      padState.throttle = 0; padState.brake = 0; padState.ebrake = false; padState.clutch = false;
      if (padState.steerActive) { padState.steerActive = false; wheelDragActive = false; wheelManualDeg = 0; }
    }
    return;
  }

  const btnPressed = (pad, idx) => !!(pad && pad.buttons && pad.buttons[idx] && pad.buttons[idx].pressed);
  const btnVal = (pad, idx) => (pad && pad.buttons && pad.buttons[idx]) ? (pad.buttons[idx].value || (pad.buttons[idx].pressed ? 1 : 0)) : 0;

  let rawX = 0, rawThr = 0, rawBrk = 0, rawEbrk = false, rawClu = false;
  let bShiftUp = false, bShiftDn = false, bCam = false, bPause = false, bReset = false;
  let isDigitalTrigger = false;
  let activeRumblePads = [gp];
  let badgeTxt = 'PAD', statusLabel = '';

  if (jcL && jcR) {
    // Dual Joy-Con (L + R) merged seamlessly
    badgeTxt = 'JOY-CON L+R';
    statusLabel = 'Nintendo Joy-Con (L + R 統合モード)';
    activeRumblePads = [jcL, jcR];
    const hatL = jcL.axes && jcL.axes.length > 9 ? decodeHatSwitch(jcL.axes[9]) : { x: 0, y: 0 };
    const axLx = jcL.axes && jcL.axes.length > 0 ? jcL.axes[0] : 0;
    rawX = Math.abs(axLx) > 0.08 ? axLx : hatL.x;
    rawThr = Math.max(btnVal(jcR, 7), btnVal(jcR, 15));
    rawBrk = Math.max(btnVal(jcL, 6), btnVal(jcL, 15));
    rawEbrk = btnPressed(jcR, 0) || btnPressed(jcR, 1);
    rawClu = btnPressed(jcR, 2);
    bShiftUp = btnPressed(jcR, 5) || btnPressed(jcR, 14);
    bShiftDn = btnPressed(jcL, 4) || btnPressed(jcL, 14);
    bCam = btnPressed(jcR, 3);
    bPause = btnPressed(jcR, 9) || btnPressed(jcR, 8);
    bReset = btnPressed(jcL, 8) || btnPressed(jcL, 9);
    isDigitalTrigger = true;
  } else {
    const info = classifyGamepad(gp);
    badgeTxt = info.badge;
    statusLabel = `${info.label} (${gp.mapping === 'standard' ? 'Standard' : 'BT-Direct'})`;
    const btns = gp.buttons || [];
    const axes = gp.axes || [];

    if (info.kind === 'joycon_l' || info.kind === 'joycon_r') {
      // Single Joy-Con held horizontally
      statusLabel = `${info.label} (単体横持ち)`;
      const hat = axes.length > 9 ? decodeHatSwitch(axes[9]) : { x: 0, y: 0 };
      const ax0 = axes.length > 0 ? axes[0] : 0;
      const ax1 = axes.length > 1 ? axes[1] : 0;
      if (Math.abs(hat.x) > 0.05 || Math.abs(hat.y) > 0.05) {
        rawX = info.kind === 'joycon_l' ? -hat.y : hat.y;
      } else if (Math.abs(ax1) > Math.abs(ax0) * 1.1 && Math.abs(ax1) > 0.08) {
        rawX = info.kind === 'joycon_l' ? -ax1 : ax1;
      } else {
        rawX = ax0;
      }
      rawThr = Math.max(btnVal(gp, 5), btnVal(gp, 15), btnVal(gp, 0));
      rawBrk = Math.max(btnVal(gp, 4), btnVal(gp, 14), btnVal(gp, 1));
      rawEbrk = btnPressed(gp, 2) || btnPressed(gp, 6) || btnPressed(gp, 7);
      rawClu = btnPressed(gp, 3);
      bShiftUp = btnPressed(gp, 7);
      bShiftDn = btnPressed(gp, 6);
      bCam = btnPressed(gp, 10) || btnPressed(gp, 11);
      bPause = btnPressed(gp, 9) || btnPressed(gp, 8);
      isDigitalTrigger = true;
    } else if (gp.mapping === 'standard') {
      // Standard mapping (PS4/PS5, Xbox, Switch Pro, Backbone, Kishi, MFi, Android/iOS BT)
      rawX = axes.length > 0 ? axes[0] : 0;
      const dpadSteer = (btnPressed(gp, 15) ? 1 : 0) - (btnPressed(gp, 14) ? 1 : 0);
      if (Math.abs(rawX) <= padDeadzone && dpadSteer !== 0) {
        padPrevDpadSteer += (dpadSteer - padPrevDpadSteer) * Math.min(1, 10 * dtPad);
        rawX = padPrevDpadSteer;
      } else {
        padPrevDpadSteer = 0;
      }
      rawThr = btnVal(gp, 7);
      rawBrk = btnVal(gp, 6);
      if (padRightStickDrive && axes.length >= 4) {
        const ry = axes[3];
        if (ry < -padDeadzone) rawThr = Math.max(rawThr, Math.min(1, (-ry - padDeadzone) / (1 - padDeadzone)));
        if (ry > padDeadzone) rawBrk = Math.max(rawBrk, Math.min(1, (ry - padDeadzone) / (1 - padDeadzone)));
      }
      rawEbrk = btnPressed(gp, 0);
      rawClu = btnPressed(gp, 1);
      bShiftUp = btnPressed(gp, 5);
      bShiftDn = btnPressed(gp, 4);
      bCam = btnPressed(gp, 3);
      bPause = btnPressed(gp, 9);
      bReset = btnPressed(gp, 8);
      isDigitalTrigger = (info.kind === 'switch_pro');
    } else {
      // Non-standard Bluetooth HID mapping (Android/Windows/Linux DirectInput PS/Xbox/Switch/Generic BT)
      rawX = axes.length > 0 ? axes[0] : 0;
      const hat = axes.length > 9 ? decodeHatSwitch(axes[9]) : { x: 0, y: 0 };
      if (Math.abs(rawX) <= padDeadzone && hat.x !== 0) {
        padPrevDpadSteer += (hat.x - padPrevDpadSteer) * Math.min(1, 10 * dtPad);
        rawX = padPrevDpadSteer;
      } else {
        padPrevDpadSteer = 0;
      }
      // Triggers: check button[7]/[6] AND resting=-1 axes (axes[4]/[3] or axes[5]/[2])
      const axR2 = info.kind === 'ps'
        ? Math.max(readNormTriggerAxis(gp, 4), readNormTriggerAxis(gp, 5))
        : Math.max(readNormTriggerAxis(gp, 5), readNormTriggerAxis(gp, 4));
      const axL2 = info.kind === 'ps'
        ? Math.max(readNormTriggerAxis(gp, 3), readNormTriggerAxis(gp, 2))
        : Math.max(readNormTriggerAxis(gp, 2), readNormTriggerAxis(gp, 3));
      rawThr = Math.max(btnVal(gp, 7), axR2);
      rawBrk = Math.max(btnVal(gp, 6), axL2);
      if (padRightStickDrive && axes.length >= 4) {
        const ry = axes[3];
        if (ry < -padDeadzone) rawThr = Math.max(rawThr, Math.min(1, (-ry - padDeadzone) / (1 - padDeadzone)));
        if (ry > padDeadzone) rawBrk = Math.max(rawBrk, Math.min(1, (ry - padDeadzone) / (1 - padDeadzone)));
      }
      if (info.kind === 'ps') {
        rawEbrk = btnPressed(gp, 1) || btnPressed(gp, 0);
        rawClu = btnPressed(gp, 2);
        bCam = btnPressed(gp, 3);
      } else {
        rawEbrk = btnPressed(gp, 0);
        rawClu = btnPressed(gp, 1);
        bCam = btnPressed(gp, 3) || btnPressed(gp, 2);
      }
      bShiftUp = btnPressed(gp, 5);
      bShiftDn = btnPressed(gp, 4);
      bPause = btnPressed(gp, 9) || btnPressed(gp, 11);
      bReset = btnPressed(gp, 8) || btnPressed(gp, 10);
      isDigitalTrigger = (info.kind === 'switch_pro');
    }
  }

  if (!padState.connected) padState.connected = true;
  if (hudPadBadge) {
    hudPadBadge.classList.remove('hidden');
    if (hudPadBadge.textContent !== badgeTxt) hudPadBadge.textContent = badgeTxt;
  }

  const absX = Math.abs(rawX);
  if (absX > padDeadzone) {
    const norm = Math.min(1, (absX - padDeadzone) / Math.max(0.01, 1 - padDeadzone));
    const curved = Math.sign(rawX) * Math.pow(norm, padSteerCurve) * (padMaxSteerPct / 100);
    padState.steerActive = true;
    wheelDragActive = true;
    wheelManualDeg = curved * 450;
  } else if (padState.steerActive) {
    padState.steerActive = false;
    wheelDragActive = false;
    wheelManualDeg = 0;
  }

  if (padDigitalSmooth && isDigitalTrigger) {
    const rUp = 5.8 * dtPad, rDn = 11.0 * dtPad;
    padState.throttle += (rawThr - padState.throttle) * Math.min(1, rawThr > padState.throttle ? rUp : rDn);
    padState.brake += (rawBrk - padState.brake) * Math.min(1, rawBrk > padState.brake ? rUp : rDn);
  } else {
    padState.throttle = rawThr;
    padState.brake = rawBrk;
  }
  padState.ebrake = rawEbrk;
  padState.clutch = rawClu;

  const edgeFlag = (idx, cur) => {
    const fired = cur && !padState.prevBtns[idx];
    padState.prevBtns[idx] = cur;
    return fired;
  };
  if(menuActive||builderActive)return;
  if (edgeFlag(5, bShiftUp)) shiftUp();
  if (edgeFlag(4, bShiftDn)) shiftDown();
  if (edgeFlag(3, bCam)) toggleCamera();
  if (edgeFlag(9, bPause)) { pauseActive ? closePauseMenu() : openPauseMenu(); }
  if (edgeFlag(8, bReset)) resetCar();

  if (padStatusInfoEl) {
    const sTxt = `接続中: ${statusLabel} | STR:${Math.round(rawX * 100)}% THR:${Math.round(padState.throttle * 100)}% BRK:${Math.round(padState.brake * 100)}%`;
    if (padLastStatusText !== sTxt) { padLastStatusText = sTxt; padStatusInfoEl.textContent = sTxt; }
  }

  if (padRumbleEnabled && (nowMs - padState.lastRumbleMs >= 100)) {
    let weak = 0, strong = 0;
    if (padPendingImpact > 0.1) {
      strong = Math.min(1.0, padPendingImpact * 0.9);
      weak = Math.min(1.0, padPendingImpact * 0.6);
    } else if (state.wheelOnKerb && (state.wheelOnKerb[0] || state.wheelOnKerb[1] || state.wheelOnKerb[2] || state.wheelOnKerb[3])) {
      weak = 0.35; strong = 0.15;
    } else if (telemetry.maxSlip > 0.25) {
      weak = Math.min(0.45, telemetry.maxSlip * 0.35);
      strong = Math.min(0.15, telemetry.maxSlip * 0.10);
    }
    padPendingImpact = 0;
    if (weak > 0.02 || strong > 0.02) {
      padState.lastRumbleMs = nowMs;
      for (const rPad of activeRumblePads) {
        try {
          if (rPad.vibrationActuator && typeof rPad.vibrationActuator.playEffect === 'function') {
            rPad.vibrationActuator.playEffect('dual-rumble', { startDelay: 0, duration: 95, weakMagnitude: weak, strongMagnitude: strong });
          } else if (rPad.hapticActuators && rPad.hapticActuators[0] && typeof rPad.hapticActuators[0].pulse === 'function') {
            rPad.hapticActuators[0].pulse(Math.max(weak, strong), 95);
          }
        } catch (_) {}
      }
    }
  } else if (nowMs - padState.lastRumbleMs >= 100) {
    padPendingImpact = 0;
  }
}

function activateKeyboardInputMode() {
  if (!selectTouchUi || selectTouchUi.value === 'off') return;
  mobileManualOverride = false;
  selectTouchUi.value = 'off';
  applyTouchVisibility();
  if (typeof syncInputModeButtons === 'function') syncInputModeButtons();
  if (typeof showToast === 'function' && !menuActive) showToast('⌨️ キーボード操作モードに切替');
}

keys.shift = false;
window.addEventListener('keydown', (e) => {
  initAudio();
  const tag = document.activeElement?.tagName;
  if (!['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) {
    const isDriveKey = ['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','ShiftLeft','ShiftRight','ControlLeft','ControlRight','KeyQ','KeyE','KeyC','KeyR'].includes(e.code);
    if (isDriveKey) activateKeyboardInputMode();
  }
  if (typeof preDriveStage !== 'undefined' && preDriveStage.active && preDriveStage.step === 'car') {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') { e.preventDefault(); triggerPreDriveCarSwitch(-1); return; }
    if (e.code === 'ArrowRight' || e.code === 'KeyD') { e.preventDefault(); triggerPreDriveCarSwitch(1); return; }
    if (e.code === 'Enter') { e.preventDefault(); document.getElementById('btn-pd-confirm-car')?.click(); return; }
  }
  if (e.code === 'KeyW' || e.code === 'ArrowUp') keys.up = true;
  if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.down = true;
  if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = true;
  if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = true;
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.shift = true;
  if (e.code === 'ControlLeft' || e.code === 'ControlRight') keys.clutch = true;
  if (e.code === 'Space') { keys.space = true; e.preventDefault(); }
  if (e.repeat) return;
  if (e.code === 'KeyC') toggleCamera();
  if (e.code === 'KeyL') setTimeOfDay(timeOfDay === 'day' ? 'sunset' : timeOfDay === 'sunset' ? 'night' : 'day');
  if (e.code === 'KeyF') cycleCamFilter();
  if (e.code === 'KeyN' && spectateMode) cycleSpectateTarget();
  if (e.code === 'KeyE') shiftUp();
  if (e.code === 'KeyQ') shiftDown();
  if (e.code === 'KeyR') resetCar();
  if (e.code === 'KeyM') document.getElementById('btn-mute').click();
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'KeyW' || e.code === 'ArrowUp') keys.up = false;
  if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.down = false;
  if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = false;
  if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = false;
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.shift = false;
  if (e.code === 'ControlLeft' || e.code === 'ControlRight') keys.clutch = false;
  if (e.code === 'Space') keys.space = false;
});

// True Multi-Touch Pointer + Touch Tracking (capture-free so concurrent pedal + steer never conflict on iOS/WebKit)
