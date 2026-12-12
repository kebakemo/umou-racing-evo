'use strict';
// ============================================================
// 7C. LIVE TUNING / SETTING MODE CONTROLLER (Extensible Schema)
// ============================================================
let activeTuningTab = 'behavior';
const TUNING_SCHEMA = [
  {
    id: 'behavior', label: '挙動',
    items: [
      { type: 'select', key: 'physicsMode', label: '物理挙動プロファイル', options: [
        { value: 'real', label: 'リアル挙動 (グリップ・物理精密)' },
        { value: 'existing', label: '既存挙動 (標準ドリフト)' }
      ]},
      { type: 'domSelect', targetId: 'select-drive', label: '駆動方式', options: [
        { value: 'awd', label: '4WD (ATTESA E-TS)' },
        { value: 'rwd', label: 'FR (後輪駆動)' },
        { value: 'fwd', label: 'FF (前輪駆動)' }
      ]},
      { type: 'range', key: 'awdFrontBiasBase', label: 'ATTESA 基準フロント配分', min: 0.00, max: 0.50, step: 0.02, unit: '', fmt: v => `${Math.round(v*100)}:${Math.round((1-v)*100)}` },
      { type: 'range', key: 'awdTransferGain', label: 'ATTESA トルク配分応答', min: 0.00, max: 2.00, step: 0.05, unit: 'x', fmt: v => v.toFixed(2) },
      { type: 'domRange', targetId: 'range-assist', label: 'ステアアシスト', min: 0, max: 100, step: 5, unit: '%' },
      { type: 'domToggle', targetId: 'btn-spdsteer', label: '速度感応ステア' }
    ]
  },
  {
    id: 'tires', label: 'タイヤ',
    items: [
      { type: 'domSelect', targetId: 'select-tire', label: 'コンパウンド', options: [
        { value: 'street', label: 'Street (スポーツラジアル)' },
        { value: 'semislick', label: 'Semi-Slick (Sタイヤ)' },
        { value: 'drift', label: 'Drift Spec' }
      ]},
      { type: 'range', key: 'tireMuMul', label: 'グリップ倍率 (μ)', min: 0.65, max: 1.45, step: 0.02, unit: 'x', fmt: v => v.toFixed(2) },
      { type: 'range', key: 'tireStiffMul', label: 'コーナリング剛性倍率', min: 0.65, max: 1.50, step: 0.02, unit: 'x', fmt: v => v.toFixed(2) },
      { type: 'range', key: 'tirePressureKpa', label: 'タイヤ空気圧', min: 150, max: 290, step: 5, unit: ' kPa', fmt: v => Math.round(v) },
      { type: 'range', key: 'frontCamberDeg', label: 'フロントキャンバー角', min: -5.0, max: 0.0, step: 0.1, unit: '°', fmt: v => v.toFixed(1) },
      { type: 'range', key: 'rearCamberDeg', label: 'リアキャンバー角', min: -5.0, max: 0.0, step: 0.1, unit: '°', fmt: v => v.toFixed(1) },
      { type: 'range', key: 'frontToeDeg', label: 'フロントトー角 (+イン/-アウト)', min: -0.50, max: 0.50, step: 0.02, unit: '°', fmt: v => v.toFixed(2) },
      { type: 'range', key: 'rearToeDeg', label: 'リアトー角 (+イン/-アウト)', min: -0.50, max: 0.50, step: 0.02, unit: '°', fmt: v => v.toFixed(2) }
    ]
  },
  {
    id: 'chassis', label: '足回り',
    items: [
      { type: 'range', key: 'massKg', label: '車重', min: 700, max: 2100, step: 10, unit: ' kg', fmt: v => Math.round(v) },
      { type: 'range', key: 'chassisTorsionalNmDeg', label: '車体ねじり剛性', min: 8000, max: 60000, step: 1000, unit: ' Nm/°', fmt: v => Math.round(v).toLocaleString() },
      { type: 'range', key: 'frontSpringNmm', label: 'フロントスプリング', min: 30, max: 200, step: 2, unit: ' N/mm', fmt: v => Math.round(v) },
      { type: 'range', key: 'rearSpringNmm', label: 'リアスプリング', min: 30, max: 200, step: 2, unit: ' N/mm', fmt: v => Math.round(v) },
      { type: 'range', key: 'frontDamperRatio', label: 'フロント減衰比', min: 0.25, max: 1.40, step: 0.02, unit: '', fmt: v => v.toFixed(2) },
      { type: 'range', key: 'rearDamperRatio', label: 'リア減衰比', min: 0.25, max: 1.40, step: 0.02, unit: '', fmt: v => v.toFixed(2) },
      { type: 'range', key: 'arbFrontPct', label: 'スタビライザー前後配分', min: 25, max: 75, step: 1, unit: '% F', fmt: v => Math.round(v) },
      { type: 'range', key: 'cgHeightM', label: '重心高', min: 0.35, max: 0.65, step: 0.01, unit: ' m', fmt: v => v.toFixed(2) },
      { type: 'range', key: 'aeroDownforceMul', label: 'ダウンフォース倍率', min: 0.0, max: 2.5, step: 0.05, unit: 'x', fmt: v => v.toFixed(2) },
      { type: 'range', key: 'aeroDragMul', label: '空気抵抗倍率', min: 0.5, max: 1.6, step: 0.05, unit: 'x', fmt: v => v.toFixed(2) }
    ]
  },
  {
    id: 'engine', label: '動力',
    items: [
      { type: 'range', key: 'maxBoostBar', label: '最大ブースト圧', min: 0.00, max: 2.00, step: 0.05, unit: ' bar', fmt: v => v.toFixed(2) },
      { type: 'range', key: 'turboResponseMul', label: 'ターボ応答性', min: 0.40, max: 2.00, step: 0.05, unit: 'x', fmt: v => v.toFixed(2) },
      { type: 'range', key: 'redlineRpm', label: 'レブリミット', min: 6000, max: 9500, step: 100, unit: ' RPM', fmt: v => Math.round(v) },
      { type: 'range', key: 'finalDrive', label: 'ファイナルギア比', min: 2.90, max: 5.40, step: 0.05, unit: '', fmt: v => v.toFixed(2) },
      { type: 'range', key: 'gear1', label: '1速ギア比', min: 2.20, max: 4.50, step: 0.05, unit: '', fmt: v => v.toFixed(2) },
      { type: 'range', key: 'gear2', label: '2速ギア比', min: 1.40, max: 3.00, step: 0.03, unit: '', fmt: v => v.toFixed(2) },
      { type: 'range', key: 'gear3', label: '3速ギア比', min: 1.00, max: 2.20, step: 0.02, unit: '', fmt: v => v.toFixed(2) },
      { type: 'range', key: 'gear4', label: '4速ギア比', min: 0.75, max: 1.50, step: 0.02, unit: '', fmt: v => v.toFixed(2) },
      { type: 'range', key: 'gear5', label: '5速ギア比', min: 0.55, max: 1.20, step: 0.02, unit: '', fmt: v => v.toFixed(2) },
      { type: 'range', key: 'clutchMaxTorque', label: 'クラッチ容量', min: 350, max: 1800, step: 25, unit: ' Nm', fmt: v => Math.round(v) }
    ]
  },
  {
    id: 'brakes', label: '制動/LSD',
    items: [
      { type: 'range', key: 'brakeTorqueNm', label: 'ブレーキ総制動力', min: 1500, max: 5500, step: 100, unit: ' Nm', fmt: v => Math.round(v) },
      { type: 'range', key: 'brakeBiasFrontPct', label: '前後ブレーキバランス', min: 45, max: 75, step: 1, unit: '% F', fmt: v => Math.round(v) },
      { type: 'domToggle', targetId: 'btn-abs', label: 'ABS 制御' },
      { type: 'range', key: 'absTargetSlip', label: 'ABS 目標スリップ率', min: 0.05, max: 0.25, step: 0.01, unit: '', fmt: v => v.toFixed(2) },
      { type: 'domToggle', targetId: 'btn-tcs', label: 'TCS トラクション制御' },
      { type: 'range', key: 'tcsSlipThresh', label: 'TCS 介入しきい値', min: 0.05, max: 0.35, step: 0.01, unit: '', fmt: v => v.toFixed(2) },
      { type: 'range', key: 'frontLsdLockPct', label: 'フロントLSDロック率', min: 0, max: 100, step: 5, unit: '%', fmt: v => Math.round(v) },
      { type: 'range', key: 'rearLsdLockPct', label: 'リアLSDロック率', min: 0, max: 100, step: 5, unit: '%', fmt: v => Math.round(v) },
      { type: 'range', key: 'lsdPreloadNm', label: 'LSD イニシャルトルク', min: 0, max: 180, step: 5, unit: ' Nm', fmt: v => Math.round(v) },
      { type: 'range', key: 'lsdAccelRamp', label: 'LSD 加速側効き', min: 0.10, max: 1.20, step: 0.05, unit: '', fmt: v => v.toFixed(2) },
      { type: 'range', key: 'lsdDecelRamp', label: 'LSD 減速側効き', min: 0.05, max: 0.90, step: 0.05, unit: '', fmt: v => v.toFixed(2) }
    ]
  }
];

function renderTuningDrawer() {
  const badge = document.getElementById('tuning-mode-badge');
  if (badge) {
    const isR = liveSetup.physicsMode === 'real';
    badge.textContent = isR ? '[リアル挙動]' : '[既存挙動]';
    badge.className = `mono text-[10px] ml-1 ${isR ? 'text-emerald-400' : 'text-amber-400'}`;
  }
  const tabsEl = document.getElementById('tuning-tabs');
  if (tabsEl) {
    tabsEl.innerHTML = TUNING_SCHEMA.map(t => {
      const act = t.id === activeTuningTab;
      return `<button data-ttab="${t.id}" class="py-1.5 text-center border-b-2 ${act ? 'border-orange-500 text-white bg-white/5' : 'border-transparent text-slate-400 hover:text-slate-200'}">${t.label}</button>`;
    }).join('');
    tabsEl.querySelectorAll('[data-ttab]').forEach(btn => {
      btn.addEventListener('click', () => { activeTuningTab = btn.getAttribute('data-ttab'); renderTuningDrawer(); });
    });
  }
  const bodyEl = document.getElementById('tuning-body');
  const tabObj = TUNING_SCHEMA.find(t => t.id === activeTuningTab) || TUNING_SCHEMA[0];
  if (!bodyEl || !tabObj) return;

  bodyEl.innerHTML = tabObj.items.map((it, idx) => {
    if (it.type === 'select' || it.type === 'domSelect') {
      const cur = it.type === 'select' ? liveSetup[it.key] : (document.getElementById(it.targetId)?.value || '');
      const opts = it.options.map(o => `<option value="${o.value}" ${o.value === cur ? 'selected' : ''}>${o.label}</option>`).join('');
      return `<label class="flex flex-col gap-1">
        <span class="text-[10px] text-slate-300 font-semibold">${it.label}</span>
        <select data-tidx="${idx}" class="tun-ctrl bg-slate-900 border border-white/15 rounded-sm px-2 py-1 text-[11px] text-white focus:outline-none focus:border-orange-500">${opts}</select>
      </label>`;
    } else if (it.type === 'domToggle') {
      const srcBtn = document.getElementById(it.targetId);
      return `<div class="flex items-center justify-between py-0.5">
        <span class="text-[10px] text-slate-300 font-semibold">${it.label}</span>
        <button data-tidx="${idx}" class="tun-toggle px-2.5 py-0.5 rounded-sm bg-slate-800 hover:bg-slate-700 border border-white/15 mono text-[10px] text-emerald-300">${srcBtn ? srcBtn.textContent : 'TOGGLE'}</button>
      </div>`;
    } else {
      const val = it.type === 'domRange' ? Number(document.getElementById(it.targetId)?.value || 0) : Number(liveSetup[it.key]);
      const disp = it.fmt ? it.fmt(val) : `${val}`;
      return `<div class="flex flex-col gap-0.5">
        <div class="flex justify-between items-center text-[10px]">
          <span class="text-slate-300 font-semibold">${it.label}</span>
          <span id="tun-val-${idx}" class="mono text-orange-400 font-bold">${disp}${it.unit || ''}</span>
        </div>
        <div class="flex items-center gap-1.5">
          <button data-tidx="${idx}" data-dir="-1" class="tun-step w-5 h-5 rounded-sm bg-slate-800 hover:bg-slate-700 border border-white/15 text-slate-200 font-bold leading-none">−</button>
          <input data-tidx="${idx}" type="range" min="${it.min}" max="${it.max}" step="${it.step}" value="${val}" class="tun-range flex-1 h-1.5 accent-orange-500 cursor-pointer" />
          <button data-tidx="${idx}" data-dir="1" class="tun-step w-5 h-5 rounded-sm bg-slate-800 hover:bg-slate-700 border border-white/15 text-slate-200 font-bold leading-none">+</button>
        </div>
      </div>`;
    }
  }).join('');

  const applyValue = (it, idx, nextVal) => {
    const clamped = THREE.MathUtils.clamp(Math.round(nextVal / it.step) * it.step, it.min, it.max);
    if (it.type === 'domRange') {
      const el = document.getElementById(it.targetId);
      if (el) { el.value = clamped; el.dispatchEvent(new Event('input')); }
    } else {
      liveSetup[it.key] = clamped;
    }
    const rng = bodyEl.querySelector(`input.tun-range[data-tidx="${idx}"]`);
    const vEl = document.getElementById(`tun-val-${idx}`);
    if (rng) rng.value = clamped;
    if (vEl) vEl.textContent = `${it.fmt ? it.fmt(clamped) : clamped}${it.unit || ''}`;
  };

  bodyEl.querySelectorAll('select.tun-ctrl').forEach(sel => {
    sel.addEventListener('change', () => {
      const it = tabObj.items[Number(sel.getAttribute('data-tidx'))];
      if (it.type === 'select') {
        liveSetup[it.key] = sel.value;
        renderTuningDrawer();
      } else {
        const target = document.getElementById(it.targetId);
        if (target) { target.value = sel.value; target.dispatchEvent(new Event('change')); }
      }
    });
  });
  bodyEl.querySelectorAll('button.tun-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      const it = tabObj.items[Number(btn.getAttribute('data-tidx'))];
      const target = document.getElementById(it.targetId);
      if (target) { target.click(); btn.textContent = target.textContent; }
    });
  });
  bodyEl.querySelectorAll('input.tun-range').forEach(rng => {
    rng.addEventListener('input', () => {
      const idx = Number(rng.getAttribute('data-tidx'));
      applyValue(tabObj.items[idx], idx, Number(rng.value));
    });
  });
  bodyEl.querySelectorAll('button.tun-step').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.getAttribute('data-tidx'));
      const it = tabObj.items[idx];
      const cur = it.type === 'domRange' ? Number(document.getElementById(it.targetId)?.value || 0) : Number(liveSetup[it.key]);
      applyValue(it, idx, cur + Number(btn.getAttribute('data-dir')) * it.step);
    });
  });
}

function openTuningDrawer(forceOpen) {
  const drw = document.getElementById('tuning-drawer');
  if (!drw) return;
  const show = forceOpen !== undefined ? forceOpen : drw.classList.contains('hidden');
  if (show) settingsPanel.classList.add('hidden');
  drw.classList.toggle('hidden', !show);
  if (show) renderTuningDrawer();
  syncLeftPanelsVisibility();
}
document.getElementById('btn-tuning-toggle').addEventListener('click', () => openTuningDrawer());
document.getElementById('btn-tuning-close').addEventListener('click', () => openTuningDrawer(false));
document.getElementById('btn-tuning-reset').addEventListener('click', () => { resetLiveSetupForCar(true); renderTuningDrawer(); });

renderMainMenu();
syncHudVisibilityForMenu();

const CAR_CAM_SPECS = {
  r33:           { hoodFwd: 0.58, hoodY: 1.16, hoodLookDrop: 1.50, bumperFwd: 2.40, bumperY: 0.72, chaseDistScale: 1.00, chaseHOff:  0.00, orbitY: 0.72, droneScale: 1.00 },
  jdm:           { hoodFwd: 0.56, hoodY: 1.10, hoodLookDrop: 1.48, bumperFwd: 2.24, bumperY: 0.66, chaseDistScale: 0.97, chaseHOff: -0.04, orbitY: 0.68, droneScale: 0.97 },
  cc0:           { hoodFwd: 0.48, hoodY: 0.98, hoodLookDrop: 1.42, bumperFwd: 2.24, bumperY: 0.58, chaseDistScale: 0.95, chaseHOff: -0.08, orbitY: 0.58, droneScale: 0.95 },
  hatch:         { hoodFwd: 0.62, hoodY: 1.18, hoodLookDrop: 1.52, bumperFwd: 1.96, bumperY: 0.72, chaseDistScale: 0.92, chaseHOff:  0.02, orbitY: 0.74, droneScale: 0.92 },
  coupe:         { hoodFwd: 0.54, hoodY: 1.12, hoodLookDrop: 1.48, bumperFwd: 2.13, bumperY: 0.66, chaseDistScale: 0.95, chaseHOff: -0.04, orbitY: 0.68, droneScale: 0.95 },
  crown:         { hoodFwd: 0.60, hoodY: 1.20, hoodLookDrop: 1.52, bumperFwd: 2.42, bumperY: 0.74, chaseDistScale: 1.03, chaseHOff:  0.04, orbitY: 0.76, droneScale: 1.03 },
  mitsu_i:       { hoodFwd: 0.76, hoodY: 1.24, hoodLookDrop: 1.54, bumperFwd: 1.76, bumperY: 0.70, chaseDistScale: 0.84, chaseHOff:  0.08, orbitY: 0.80, droneScale: 0.86 },
  mitsu_i_cup:   { hoodFwd: 0.76, hoodY: 1.24, hoodLookDrop: 1.54, bumperFwd: 1.76, bumperY: 0.70, chaseDistScale: 0.84, chaseHOff:  0.08, orbitY: 0.80, droneScale: 0.86 },
  wagonr_custom: { hoodFwd: 0.82, hoodY: 1.22, hoodLookDrop: 1.54, bumperFwd: 1.76, bumperY: 0.74, chaseDistScale: 0.85, chaseHOff:  0.06, orbitY: 0.82, droneScale: 0.87 },
  kei:           { hoodFwd: 1.54, hoodY: 1.24, hoodLookDrop: 1.54, bumperFwd: 1.74, bumperY: 0.74, chaseDistScale: 0.86, chaseHOff:  0.06, orbitY: 0.80, droneScale: 0.87 },
};
let camChaseYaw = 0, camChaseY = 0, camChaseDist = 5.45, camChaseRoadPitch = 0, camChaseInit = false, camOrbitY = 0, camOrbitInit = false, camBumperY = 0, camBumperPitch = 0, camBumperInit = false, camHoodY = 0, camHoodPitch = 0, camHoodInit = false, prevCamRx = 0, prevCamRz = 0;
let menuCamInit = false;
const menuCamPos = new THREE.Vector3();
const menuCamLook = new THREE.Vector3();
const menuTgtPos = new THREE.Vector3();
const menuTgtLook = new THREE.Vector3();
const devState = {
  unlocked: false,
  freeFly: false,
  showColliders: false,
  flySpeed: 65,
  camPos: new THREE.Vector3(-264, 18, 1480),
  yaw: 0,
  pitch: -0.22,
  dragging: false,
  lastX: 0,
  lastY: 0,
  colGroup: null,
  carBoxMesh: null
};
