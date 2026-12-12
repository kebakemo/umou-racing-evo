'use strict';
let lastPowerRenderMs = 0;
let ultraNaviCounter = 0;
const selectPowerModeEl = document.getElementById('select-power-mode');
const powerModeBadgeEl = document.getElementById('power-mode-badge');
const powerModeDescEl = document.getElementById('power-mode-desc');

function getEffectiveCameraFar(baseFar) {
  if (powerMode === 'ultra') return Math.min(baseFar, 420);
  if (powerMode === 'eco') return Math.min(baseFar, 680);
  return baseFar;
}

function applyPowerMode(mode, skipSave) {
  powerMode = (mode === 'eco' || mode === 'ultra') ? mode : 'normal';
  if (selectPowerModeEl && selectPowerModeEl.value !== powerMode) {
    selectPowerModeEl.value = powerMode;
  }
  if (powerMode === 'ultra') {
    renderer.setPixelRatio(0.50);
    renderer.shadowMap.enabled = false;
    sunLight.castShadow = false;
    camera.far = 420;
    skyDomeMesh.scale.setScalar(0.42);
    smokeMesh.visible = false;
    valleyMistMesh.visible = false;
    if (powerModeBadgeEl) {
      powerModeBadgeEl.textContent = '超絶節電';
      powerModeBadgeEl.className = 'mono text-[10px] px-2 py-0.5 rounded-[2px] border border-emerald-400/50 bg-emerald-500/20 text-emerald-300 font-bold';
    }
    if (powerModeDescEl) {
      powerModeDescEl.textContent = '20fps制限・待機10fps・解像度0.5x・影/煙/霧/PiP全OFFでバッテリー消費を最小限に抑えます。';
    }
  } else if (powerMode === 'eco') {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobileLike ? 0.80 : 0.95));
    renderer.shadowMap.enabled = false;
    sunLight.castShadow = false;
    camera.far = 680;
    skyDomeMesh.scale.setScalar(0.72);
    smokeMesh.visible = true;
    valleyMistMesh.visible = (activeWorld === 'touge' || activeWorld === 'nring');
    if (powerModeBadgeEl) {
      powerModeBadgeEl.textContent = '節電 30FPS';
      powerModeBadgeEl.className = 'mono text-[10px] px-2 py-0.5 rounded-[2px] border border-sky-400/40 bg-sky-500/15 text-sky-300 font-bold';
    }
    if (powerModeDescEl) {
      powerModeDescEl.textContent = '30fps上限・影OFF・解像度80%で発熱と消費電力を抑えます。';
    }
  } else {
    renderer.setPixelRatio(getNormalPixelRatio());
    renderer.shadowMap.enabled = true;
    sunLight.castShadow = true;
    renderer.shadowMap.needsUpdate = true;
    camera.far = 950;
    skyDomeMesh.scale.setScalar(1.0);
    smokeMesh.visible = true;
    valleyMistMesh.visible = (activeWorld === 'touge' || activeWorld === 'nring');
    if (powerModeBadgeEl) {
      powerModeBadgeEl.textContent = '通常';
      powerModeBadgeEl.className = 'mono text-[10px] px-2 py-0.5 rounded-[2px] border border-white/15 bg-white/5 text-zinc-300 font-bold';
    }
    if (powerModeDescEl) {
      powerModeDescEl.textContent = '標準の描画品質とフレームレートで動作します。';
    }
  }
  handleResize();
  if (typeof applyCamColorGrade === 'function') applyCamColorGrade();
  if (!skipSave) {
    UmouSettings.set('powerMode', powerMode);
  }
}
if (selectPowerModeEl) {
  selectPowerModeEl.addEventListener('change', () => applyPowerMode(selectPowerModeEl.value));
}
const savedPowerMode = UmouSettings.get('powerMode', 'normal');
if (savedPowerMode && savedPowerMode !== 'normal') applyPowerMode(savedPowerMode, true);

// ============================================================
