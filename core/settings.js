'use strict';
var menuActive = true;
let wetRoad = false, trackEdition = false;
const GAME_VERSION = 'EVO 1.0';
const UmouSettings = (() => {
  const KEY = 'umou_settings_v1';
  const DEFAULTS = {
    version: 1,
    fov: 68,
    aiPace: 100,
    racingLine: true,
    lang: 'auto',
    powerMode: 'normal',
    mpName: '',
    fxSpeedBlur: true,
    fxVignette: true,
    fxGrain: true,
    bests: {}
  };
  let cache = null;
  function load() {
    if (cache) return cache;
    let obj = null;
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') obj = parsed;
      }
    } catch (_) {}
    if (!obj) {
      obj = Object.assign({}, DEFAULTS, { bests: {} });
      try {
        const oldFov = localStorage.getItem('umou_fov');
        if (oldFov !== null && Number.isFinite(Number(oldFov))) obj.fov = Number(oldFov);
        const oldAi = localStorage.getItem('umou_ai_pace');
        if (oldAi !== null && Number.isFinite(Number(oldAi))) obj.aiPace = Number(oldAi);
        const oldRl = localStorage.getItem('umou_racing_line');
        if (oldRl !== null) obj.racingLine = oldRl !== '0';
        const oldLang = localStorage.getItem('umou_lang');
        if (oldLang) obj.lang = oldLang;
        const oldPwr = localStorage.getItem('drift_sim_power_mode_v1');
        if (oldPwr) obj.powerMode = oldPwr;
        const oldMp = localStorage.getItem('apex_mp_name');
        if (oldMp) obj.mpName = oldMp;
        localStorage.setItem(KEY, JSON.stringify(obj));
        ['umou_fov', 'umou_ai_pace', 'umou_racing_line', 'umou_lang', 'drift_sim_power_mode_v1', 'apex_mp_name'].forEach(k => {
          try { localStorage.removeItem(k); } catch (_) {}
        });
      } catch (_) {}
    } else {
      obj = Object.assign({}, DEFAULTS, obj);
      if (!obj.bests || typeof obj.bests !== 'object') obj.bests = {};
    }
    cache = obj;
    return cache;
  }
  function save() {
    if (!cache) return;
    try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch (_) {}
  }
  return {
    get(k, fallback) {
      const d = load();
      return (d[k] !== undefined && d[k] !== null) ? d[k] : fallback;
    },
    set(k, v) {
      const d = load();
      d[k] = v;
      save();
    },
    getBestLap(worldId, carId) {
      if (!worldId || !carId) return 0;
      const d = load();
      carId += (trackEdition ? '-clubsport' : '') + (wetRoad ? '-wet' : '');
      const w = d.bests && d.bests[worldId];
      const val = w && Number(w[carId]);
      return (Number.isFinite(val) && val > 0) ? val : 0;
    },
    saveBestLap(worldId, carId, sec) {
      if (!worldId || !carId || !Number.isFinite(sec) || sec <= 0) return;
      const d = load();
      carId += (trackEdition ? '-clubsport' : '') + (wetRoad ? '-wet' : '');
      if (!d.bests || typeof d.bests !== 'object') d.bests = {};
      if (!d.bests[worldId] || typeof d.bests[worldId] !== 'object') d.bests[worldId] = {};
      const prev = Number(d.bests[worldId][carId]);
      if (!Number.isFinite(prev) || prev <= 0 || sec < prev) {
        d.bests[worldId][carId] = Number(sec.toFixed(3));
        save();
      }
    }
  };
})();
function formatBestLapText(sec) {
  if (!Number.isFinite(sec) || sec <= 0) return 'BEST --:--.--';
  const mins = Math.floor(sec / 60);
  const secs = (sec % 60).toFixed(2).padStart(5, '0');
  return `BEST ${mins}:${secs}`;
}
(function syncVersionLabels() {
  try {
    document.title = `UMOU Racing ${GAME_VERSION} // Pacejka Tire Physics`;
    const badge = document.getElementById('game-ver-badge');
    if (badge) badge.textContent = GAME_VERSION;
    const lt = document.getElementById('loading-title');
    if (lt) lt.innerHTML = `UMOU Racing <span class="text-orange-400">${GAME_VERSION}</span>`;
  } catch (_) {}
})();
const _bootLogLines = [];
let _bootLastPct = 0;
function reportBootProgress(pct, statusText, detailText, stepLabel) {
  const p = Math.max(0, Math.min(100, Number(pct) || 0));
  _bootLastPct = Math.max(_bootLastPct, p);
  const bar = document.getElementById('loading-bar');
  const pctEl = document.getElementById('loading-pct');
  const stEl = document.getElementById('loading-status');
  const detEl = document.getElementById('loading-detail');
  const stepEl = document.getElementById('loading-step');
  const logEl = document.getElementById('loading-log');
  if (bar) bar.style.width = `${p.toFixed(1)}%`;
  if (pctEl) pctEl.textContent = `${Math.round(p)}%`;
  if (stEl && statusText) stEl.textContent = statusText;
  if (detEl && detailText) detEl.textContent = detailText;
  if (stepEl && stepLabel) stepEl.textContent = stepLabel;
  if (logEl && statusText) {
    const line = `[${String(Math.round(p)).padStart(3, ' ')}%] ${statusText}${detailText ? ' — ' + detailText : ''}`;
    if (_bootLogLines[_bootLogLines.length - 1] !== line) {
      _bootLogLines.push(line);
      if (_bootLogLines.length > 4) _bootLogLines.shift();
      logEl.innerHTML = _bootLogLines.map((l, idx) =>
        `<div class="${idx === _bootLogLines.length - 1 ? 'text-zinc-300' : 'text-zinc-500'} truncate">${l}</div>`
      ).join('');
    }
  }
}
window.addEventListener('error', (ev) => {
  const stEl = document.getElementById('loading-status');
  const detEl = document.getElementById('loading-detail');
  const scrEl = document.getElementById('loading-screen');
  if (scrEl && !scrEl.classList.contains('hidden')) {
    if (stEl) stEl.textContent = `起動エラー (${Math.round(_bootLastPct)}%付近で停止)`;
    if (detEl) detEl.textContent = String((ev && ev.message) || 'Unknown script error');
    if (stEl) stEl.classList.add('text-rose-400');
  }
});
reportBootProgress(4, 'コアエンジン初期化中...', 'Pacejkaタイヤモデル・車両諸元をロード', 'STEP 01/10');

