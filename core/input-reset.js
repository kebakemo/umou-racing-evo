'use strict';
function clearAllInputs() {
  keys.up = keys.down = keys.left = keys.right = keys.space = keys.shift = keys.clutch = false;
  sliderThrottle = 0;
  touchGasAnalog = 0;
  if (typeof window.__resetGasPedal === 'function') window.__resetGasPedal();
  if (window.__touchResetters) window.__touchResetters.forEach(fn => fn());
  wheelDragActive = false;
  wheelDragPointerId = null;
}
window.addEventListener('blur', clearAllInputs);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (!menuActive && !builderActive && !mpState.active && !pauseActive) openPauseMenu();
    if (audioCtx) audioCtx.suspend().catch(()=>{});
    clearAllInputs();
  } else {
    lastTime = 0;
    physicsAcc = 0;
    prevCamPosAudio.tMs = performance.now();
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    if (window.__engineWorkletNode) {
      window.__engineWorkletNode.port.postMessage({ resetSmooth: true });
    }
  }
});

const verifyModal = document.getElementById('verify-modal');
let verifyOpen = false;
const perfStats = { ftSamples: [], lastVerifyHudMs: 0 };
const verifyUI = {
  fps: document.getElementById('vf-fps'),
  avgFps: document.getElementById('vf-avg-fps'),
  lowFps: document.getElementById('vf-low-fps'),
  ft: document.getElementById('vf-ft'),
  pt: document.getElementById('vf-pt'),
  rt: document.getElementById('vf-rt'),
  dc: document.getElementById('vf-dc'),
  tris: document.getElementById('vf-tris'),
  objs: document.getElementById('vf-objs'),
  steps: document.getElementById('vf-steps'),
  disc: document.getElementById('vf-disc'),
  telLive: document.getElementById('verify-tel-live')
};
function countSceneObjects(root) {
  let cnt = 0;
  root.traverse(() => { cnt++; });
  return cnt;
}
document.querySelectorAll('.aud-src-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const k = btn.getAttribute('data-src');
    audioDebugState[k] = audioDebugState[k] > 0 ? 0 : 1;
    const on = audioDebugState[k] > 0;
    const labels = { exh: '排気', int: '吸気', mech: '機械', gear: 'ギア', turbo: 'ターボ' };
    btn.textContent = `${labels[k]}:${on ? 'ON' : 'OFF'}`;
    btn.className = on
      ? 'aud-src-btn px-2 py-0.5 rounded bg-emerald-500/25 text-emerald-300 border border-emerald-400/40'
      : 'aud-src-btn px-2 py-0.5 rounded bg-slate-800 text-slate-500 border border-white/10';
  });
});
document.querySelectorAll('.aud-int-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    audioDebugState.intakeRelGain = Number(btn.getAttribute('data-intgain'));
    document.querySelectorAll('.aud-int-btn').forEach((b) => {
      b.className = b === btn
        ? 'aud-int-btn px-2 py-0.5 rounded bg-sky-500/30 text-sky-300 border border-sky-400/50'
        : 'aud-int-btn px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-white/15';
    });
  });
});
document.getElementById('btn-verify').addEventListener('click', () => {
  verifyOpen = true;
  perfStats.lastVerifyHudMs = 0;
  verifyModal.classList.remove('hidden');
});
document.getElementById('btn-close-verify').addEventListener('click', () => {
  verifyOpen = false;
  verifyModal.classList.add('hidden');
});

