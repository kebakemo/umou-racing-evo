'use strict';
function openMenuSubModal(kind) {
  if (!menuSubModalEl || !menuSubModalBodyEl || !menuSubModalTitleEl) return;
  menuSubModalEl.classList.remove('hidden');
  if (kind === 'device') {
    menuSubModalTitleEl.textContent = 'DEVICE SETTING';
    const curPm = (typeof powerMode !== 'undefined') ? powerMode : 'normal';
    menuSubModalBodyEl.innerHTML = `
      <div class="grid grid-cols-2 gap-2">
        <button id="ms-touch" class="hud-btn py-2 font-bold">タッチ操作</button>
        <button id="ms-kb" class="hud-btn py-2 font-bold">キーボード</button>
        <button id="ms-tod" class="hud-btn py-2 font-bold">${timeOfDay === 'night' ? '夜モード' : '昼モード'}</button>
        <button id="ms-flt" class="hud-btn py-2 font-bold">カラグレ: ${getCamFilterLabel(camFilterMode)}</button>
        <button id="ms-snd" class="hud-btn py-2 font-bold">サウンド切替</button>
        <button id="ms-mob" class="hud-btn py-2 font-bold">スマホUI切替</button>
      </div>
      <label class="flex flex-col gap-1 mt-1">
        <span class="mono text-[10px] text-emerald-400 font-bold">省電力・描画モード</span>
        <select id="ms-power-mode" class="bg-slate-900 border border-white/15 rounded-[2px] px-2.5 py-2 text-xs text-white font-bold">
          <option value="normal" ${curPm === 'normal' ? 'selected' : ''}>通常モード（標準画質 / フルFPS）</option>
          <option value="eco" ${curPm === 'eco' ? 'selected' : ''}>節電モード（30fps上限 / 影OFF / 解像度80%）</option>
          <option value="ultra" ${curPm === 'ultra' ? 'selected' : ''}>超絶スーパー節電モード（20fps / 待機10fps / 超低解像度）</option>
        </select>
      </label>
      <div class="text-[10px] mono text-slate-400">※ ゲームパッドは接続すると自動で有効になります</div>
    `;
    document.getElementById('ms-touch')?.addEventListener('click', () => { document.getElementById('btn-input-touch')?.click(); menuSubModalEl.classList.add('hidden'); });
    document.getElementById('ms-kb')?.addEventListener('click', () => { document.getElementById('btn-input-keyboard')?.click(); menuSubModalEl.classList.add('hidden'); });
    document.getElementById('ms-tod')?.addEventListener('click', (e) => { setTimeOfDay(timeOfDay === 'day' ? 'night' : 'day'); e.target.textContent = timeOfDay === 'night' ? '夜モード' : '昼モード'; });
    document.getElementById('ms-flt')?.addEventListener('click', (e) => { cycleCamFilter(); e.target.textContent = `カラグレ: ${getCamFilterLabel(camFilterMode)}`; });
    document.getElementById('ms-snd')?.addEventListener('click', () => document.getElementById('btn-mute')?.click());
    document.getElementById('ms-mob')?.addEventListener('click', () => document.getElementById('btn-mobile-ui')?.click());
    document.getElementById('ms-power-mode')?.addEventListener('change', (e) => {
      if (typeof applyPowerMode === 'function') applyPowerMode(e.target.value);
    });
  } else if (kind === 'car') {
    menuSubModalTitleEl.textContent = 'CAR SETTING';
    menuSubModalBodyEl.innerHTML = MENU_REGISTRY.quickOptions.map(q => {
      const sel = document.getElementById(q.targetSelectId);
      const cur = sel ? sel.value : q.options[0].value;
      const optsHtml = q.options.map(o => `<option value="${o.value}" ${o.value === cur ? 'selected' : ''}>${o.label}</option>`).join('');
      return `<label class="flex flex-col gap-1"><span class="mono text-[10px] text-slate-400">${q.label}</span><select data-target="${q.targetSelectId}" class="ms-car-sel bg-slate-900 border border-white/15 rounded px-2.5 py-2 text-xs text-white">${optsHtml}</select></label>`;
    }).join('') + `<button id="ms-open-tuning" class="hud-btn-accent py-2.5 font-black mt-1">🔧 詳細セッティング (SETUP)</button>`;
    menuSubModalBodyEl.querySelectorAll('.ms-car-sel').forEach(ms => {
      ms.addEventListener('change', () => {
        const target = document.getElementById(ms.getAttribute('data-target'));
        if (target) { target.value = ms.value; target.dispatchEvent(new Event('change')); }
        updateMenuHeroLabel();
      });
    });
    document.getElementById('ms-open-tuning')?.addEventListener('click', () => {
      menuSubModalEl.classList.add('hidden');
      openTuningDrawer(true);
    });
  } else {
    menuSubModalTitleEl.textContent = 'CREDIT';
    menuSubModalBodyEl.innerHTML = `
      <div class="space-y-2 text-[11px] leading-relaxed">
        <div class="font-bold text-orange-400">UMOU Racing EVO</div>
        <p>・240Hz固定ステップ Pacejka タイヤ物理 & 4ch油圧ABS / ATTESA E-TS 制御</p>
        <p>・Digital Waveguide リアルタイムエンジン／ターボ音響合成</p>
        <p>・Nyürünyürüring North Loop 20.75km 標高・バンクデータ: OpenStreetMap contributors (ODbL)</p>
        <p>・Three.js r128 · PeerJS · Barlow
        <a class="underline" href="NOTICES.txt" target="_blank" rel="noopener">ライセンス</a></p>
      </div>
    `;
  }
}
document.getElementById('btn-menu-device')?.addEventListener('click', () => openMenuSubModal('device'));
      let carStudioOpen = false;
let studioTab = 'car'; // 'car' | 'stance' | 'tune'
let studioCamMode = 'orbit'; // 'orbit' | 'front' | 'rear' | 'wheel'
let studioCustomYaw = null;
let studioCustomPitch = 0.22;
let studioRevHeld = false;
let studioBlipHeld = false;
let studioPedalFrac = 0;
const mainMenuAsideEl = document.getElementById('main-menu-aside');
const carStudioEl = document.getElementById('car-setting-studio');
const studioTabBodyEl = document.getElementById('studio-tab-body');

function openCarStudio(open = true) {
  carStudioOpen = !!open;
  if (mainMenuAsideEl) mainMenuAsideEl.classList.toggle('hidden', carStudioOpen);
  if (carStudioEl) {
    carStudioEl.classList.toggle('hidden', !carStudioOpen);
    carStudioEl.classList.toggle('flex', carStudioOpen);
  }
  if (carStudioOpen) {
    studioCamMode = 'static';
    studioCustomYaw = menuOrbitAngle;
    document.querySelectorAll('.studio-ang-btn').forEach(x => {
      x.classList.remove('border-orange-400/60', 'text-orange-300');
    });
    renderCarStudioTab();
  } else {
    studioRevHeld = false;
    studioBlipHeld = false;
  }
}

function applyCarPaintColor(hex) {
  const c = new THREE.Color(hex);
  if (typeof mpState !== 'undefined' && !mpState.active) UmouSettings.set('paint-'+selectCarEl.value,c.getHex());
  const curV = selectCarEl ? selectCarEl.value : 'r33';
  if (curV === 'r33' && r33PaintMatRef) r33PaintMatRef.color.copy(c);
  else if (curV === 'cc0' && cc0Loaded) cc0Group.userData.paintMat.color.copy(c);
  else if ((curV === 'jdm' || curV === 'cc0') && jdmPaintMatRef) jdmPaintMatRef.color.copy(c);
  else if (curV === 'hatch' && hatchGroup.userData.paintMat) hatchGroup.userData.paintMat.color.copy(c);
  else if (curV === 'coupe' && coupeGroup.userData.paintMat) coupeGroup.userData.paintMat.color.copy(c);
  else if (curV === 'crown' && crownGroup.userData.paintMat) crownGroup.userData.paintMat.color.copy(c);
  else if ((curV === 'mitsu_i' || curV === 'mitsu_i_cup') && mitsuIGroup.userData.paintMat) mitsuIGroup.userData.paintMat.color.copy(c);
  else if (curV === 'wagonr_custom' && wagonrGroup.userData.paintMat) wagonrGroup.userData.paintMat.color.copy(c);
  else if (curV === 'kei' && keiPaintMatRef) keiPaintMatRef.color.copy(c);
  if (curV === 'r33' && CAR_CAD_BLUEPRINTS && CAR_CAD_BLUEPRINTS.BCNR33_GT7_WIDEBODY) {
    CAR_CAD_BLUEPRINTS.BCNR33_GT7_WIDEBODY.meta.paintHex = hex;
  }
  if (typeof mpState !== 'undefined') {
    mpState.myColor = Number(hex);
    if (mpState.active && typeof mpPushProfileUpdate === 'function') mpPushProfileUpdate();
  }
}

function renderCarStudioTab() {
  if (!studioTabBodyEl) return;
  if (studioTab === 'car') {
    const carSel = document.getElementById('select-car');
    const drvSel = document.getElementById('select-drive');
    const tirSel = document.getElementById('select-tire');
    const paints = [
      { name: 'ミッドナイトパープル', hex: 0x2d183d },
      { name: 'ベイサイドブルー', hex: 0x1d4ed8 },
      { name: 'パールホワイト', hex: 0xe2e8f0 },
      { name: 'ガングレー', hex: 0x475569 },
      { name: 'アクティブレッド', hex: 0xb91c1c },
      { name: 'イエロー', hex: 0xca8a04 }
    ];
    studioTabBodyEl.innerHTML = `
      <div class="grid grid-cols-2 gap-2">
        <label class="flex flex-col gap-1">
          <span class="mono text-[10px] text-slate-400">車種</span>
          <select id="st-car" class="bg-slate-900 border border-white/15 rounded-[2px] px-2.5 py-2 text-xs text-white font-bold">
            ${MENU_REGISTRY.quickOptions[0].options.map(o => `<option value="${o.value}" ${carSel?.value===o.value?'selected':''}>${o.label}</option>`).join('')}
          </select>
        </label>
        <label class="flex flex-col gap-1">
          <span class="mono text-[10px] text-slate-400">駆動方式</span>
          <select id="st-drive" class="bg-slate-900 border border-white/15 rounded-[2px] px-2.5 py-2 text-xs text-white font-bold">
            <option value="awd" ${drvSel?.value==='awd'?'selected':''}>4WD (ATTESA)</option>
            <option value="rwd" ${drvSel?.value==='rwd'?'selected':''}>FR (後輪駆動)</option>
            <option value="fwd" ${drvSel?.value==='fwd'?'selected':''}>FF (前輪駆動)</option>
          </select>
        </label>
      </div>
      <label class="flex flex-col gap-1">
        <span class="mono text-[10px] text-slate-400">タイヤコンパウンド</span>
        <select id="st-tire" class="bg-slate-900 border border-white/15 rounded-[2px] px-2.5 py-2 text-xs text-white font-bold">
          <option value="drift" ${tirSel?.value==='drift'?'selected':''}>Drift</option>
          <option value="street" ${tirSel?.value==='street'?'selected':''}>Street</option>
          <option value="semislick" ${tirSel?.value==='semislick'?'selected':''}>Semi-Slick</option>
        </select>
      </label>
      <div class="flex flex-col gap-1.5 pt-1">
        <span class="mono text-[10px] text-slate-400">ボディカラー</span>
        <div class="grid grid-cols-6 gap-2">
          ${paints.map(p => `<button data-paint="${p.hex}" title="${p.name}" class="st-paint-btn h-8 rounded-lg border-2 border-white/25 hover:scale-105 transition" style="background:#${p.hex.toString(16).padStart(6,'0')}"></button>`).join('')}
        </div>
      </div>
    `;
    ['st-car', 'st-drive', 'st-tire'].forEach((id, idx) => {
      const targetId = ['select-car', 'select-drive', 'select-tire'][idx];
      document.getElementById(id)?.addEventListener('change', (e) => {
        const t = document.getElementById(targetId);
        if (t) { t.value = e.target.value; t.dispatchEvent(new Event('change')); }
        if (id === 'st-car') {
          const stDrv = document.getElementById('st-drive');
          if (stDrv && drvSel) stDrv.value = drvSel.value;
        }
        updateMenuHeroLabel();
      });
    });
    studioTabBodyEl.querySelectorAll('.st-paint-btn').forEach(b => {
      b.addEventListener('click', () => applyCarPaintColor(Number(b.getAttribute('data-paint'))));
    });
  } else if (studioTab === 'stance') {
    const rh = liveSetup.rideHeightMm || 0;
    const wo = liveSetup.wheelOffsetMm || 0;
    const fc = liveSetup.frontCamberDeg ?? -2.2;
    const rc = liveSetup.rearCamberDeg ?? -1.6;
    studioTabBodyEl.innerHTML = `
      <div class="grid grid-cols-3 gap-1.5">
        <button data-st-preset="stock" class="st-preset-btn hud-btn py-1.5 text-[10px] font-bold">純正 STOCK</button>
        <button data-st-preset="track" class="st-preset-btn hud-btn py-1.5 text-[10px] font-bold text-emerald-300 border-emerald-400/35">サーキット</button>
        <button data-st-preset="stance" class="st-preset-btn hud-btn py-1.5 text-[10px] font-bold text-orange-300 border-orange-400/40">シャコタン</button>
      </div>
      <label class="flex flex-col gap-1">
        <div class="flex justify-between"><span class="text-slate-300 font-bold">車高 (Ride Height)</span><span id="st-val-rh" class="mono text-orange-300 font-bold">${rh > 0 ? '+' : ''}${rh} mm</span></div>
        <input id="st-rng-rh" type="range" min="-45" max="25" step="1" value="${rh}" class="w-full accent-orange-500 cursor-pointer" />
      </label>
      <label class="flex flex-col gap-1">
        <div class="flex justify-between"><span class="text-slate-300 font-bold">ホイール出面 (Spacer)</span><span id="st-val-wo" class="mono text-sky-300 font-bold">${wo > 0 ? '+' : ''}${wo} mm</span></div>
        <input id="st-rng-wo" type="range" min="-10" max="35" step="1" value="${wo}" class="w-full accent-sky-400 cursor-pointer" />
      </label>
      <label class="flex flex-col gap-1">
        <div class="flex justify-between"><span class="text-slate-300 font-bold">フロントキャンバー</span><span id="st-val-fc" class="mono text-amber-300 font-bold">${fc.toFixed(1)}°</span></div>
        <input id="st-rng-fc" type="range" min="-8.0" max="0.0" step="0.2" value="${fc}" class="w-full accent-amber-400 cursor-pointer" />
      </label>
      <label class="flex flex-col gap-1">
        <div class="flex justify-between"><span class="text-slate-300 font-bold">リアキャンバー</span><span id="st-val-rc" class="mono text-amber-300 font-bold">${rc.toFixed(1)}°</span></div>
        <input id="st-rng-rc" type="range" min="-8.0" max="0.0" step="0.2" value="${rc}" class="w-full accent-amber-400 cursor-pointer" />
      </label>
    `;
    const bindStance = (id, valId, key, fmt) => {
      document.getElementById(id)?.addEventListener('input', (e) => {
        const v = parseFloat(e.target.value);
        liveSetup[key] = v;
        const vEl = document.getElementById(valId);
        if (vEl) vEl.textContent = fmt(v);
      });
    };
    bindStance('st-rng-rh', 'st-val-rh', 'rideHeightMm', v => `${v > 0 ? '+' : ''}${v} mm`);
    bindStance('st-rng-wo', 'st-val-wo', 'wheelOffsetMm', v => `${v > 0 ? '+' : ''}${v} mm`);
    bindStance('st-rng-fc', 'st-val-fc', 'frontCamberDeg', v => `${v.toFixed(1)}°`);
    bindStance('st-rng-rc', 'st-val-rc', 'rearCamberDeg', v => `${v.toFixed(1)}°`);
    studioTabBodyEl.querySelectorAll('.st-preset-btn').forEach(b => {
      b.addEventListener('click', () => {
        const p = b.getAttribute('data-st-preset');
        if (p === 'stock') { liveSetup.rideHeightMm = 0; liveSetup.wheelOffsetMm = 0; liveSetup.frontCamberDeg = -1.2; liveSetup.rearCamberDeg = -1.0; }
        else if (p === 'track') { liveSetup.rideHeightMm = -22; liveSetup.wheelOffsetMm = 14; liveSetup.frontCamberDeg = -3.4; liveSetup.rearCamberDeg = -2.2; }
        else { liveSetup.rideHeightMm = -42; liveSetup.wheelOffsetMm = 28; liveSetup.frontCamberDeg = -6.8; liveSetup.rearCamberDeg = -5.6; }
        renderCarStudioTab();
      });
    });
  } else {
    studioTabBodyEl.innerHTML = `
      <label class="flex flex-col gap-1">
        <div class="flex justify-between"><span class="text-slate-300 font-bold">LSDロック率</span><span id="st-val-lsd" class="mono text-sky-300 font-bold">${lsdLockPct}%</span></div>
        <input id="st-rng-lsd" type="range" min="0" max="100" step="5" value="${lsdLockPct}" class="w-full accent-sky-400 cursor-pointer" />
      </label>
      <label class="flex flex-col gap-1">
        <div class="flex justify-between"><span class="text-slate-300 font-bold">ステアアシスト</span><span id="st-val-ast" class="mono text-orange-300 font-bold">${assistPct}%</span></div>
        <input id="st-rng-ast" type="range" min="0" max="100" step="5" value="${assistPct}" class="w-full accent-orange-500 cursor-pointer" />
      </label>
      <label class="flex flex-col gap-1">
        <div class="flex justify-between"><span class="text-slate-300 font-bold">前後ブレーキバランス</span><span id="st-val-bb" class="mono text-rose-300 font-bold">${Math.round(liveSetup.brakeBiasFrontPct)}% F</span></div>
        <input id="st-rng-bb" type="range" min="45" max="75" step="1" value="${Math.round(liveSetup.brakeBiasFrontPct)}" class="w-full accent-rose-400 cursor-pointer" />
      </label>
      <button id="st-open-full-setup" class="hud-btn-accent py-2 font-black mt-1">🔧 すべての詳細セッティングを開く</button>
    `;
    document.getElementById('st-rng-lsd')?.addEventListener('input', (e) => {
      const r = document.getElementById('range-lsd');
      if (r) { r.value = e.target.value; r.dispatchEvent(new Event('input')); }
      const v = document.getElementById('st-val-lsd'); if (v) v.textContent = `${e.target.value}%`;
    });
    document.getElementById('st-rng-ast')?.addEventListener('input', (e) => {
      const r = document.getElementById('range-assist');
      if (r) { r.value = e.target.value; r.dispatchEvent(new Event('input')); }
      const v = document.getElementById('st-val-ast'); if (v) v.textContent = `${e.target.value}%`;
    });
    document.getElementById('st-rng-bb')?.addEventListener('input', (e) => {
      liveSetup.brakeBiasFrontPct = parseFloat(e.target.value);
      const v = document.getElementById('st-val-bb'); if (v) v.textContent = `${e.target.value}% F`;
    });
    document.getElementById('st-open-full-setup')?.addEventListener('click', () => openTuningDrawer(true));
  }
}

document.getElementById('btn-menu-car')?.addEventListener('click', () => openCarStudio(true));
document.getElementById('btn-studio-back')?.addEventListener('click', () => openCarStudio(false));
document.querySelectorAll('.studio-tab-btn').forEach(b => {
  b.addEventListener('click', () => {
    studioTab = b.getAttribute('data-studio-tab');
    document.querySelectorAll('.studio-tab-btn').forEach(x => {
      const act = x === b;
      x.className = act ? 'studio-tab-btn py-1.5 rounded-[2px] text-[11px] font-bold bg-orange-500 text-black' : 'studio-tab-btn py-1.5 rounded-[2px] text-[11px] font-bold text-zinc-400 hover:text-white';
    });
    renderCarStudioTab();
  });
});
document.querySelectorAll('.studio-ang-btn').forEach(b => {
  b.addEventListener('click', () => {
    studioCamMode = b.getAttribute('data-cam-ang');
    studioCustomYaw = studioCamMode === 'orbit' ? null : studioCustomYaw;
    document.querySelectorAll('.studio-ang-btn').forEach(x => {
      const act = x === b;
      x.classList.toggle('border-orange-400/60', act);
      x.classList.toggle('text-orange-300', act);
    });
  });
});
const btnStudioRev = document.getElementById('btn-studio-rev');
const btnStudioBlip = document.getElementById('btn-studio-blip');
const studioThrSlider = document.getElementById('studio-thr-slider');
const studioThrVal = document.getElementById('studio-thr-val');
if (studioThrSlider) {
  studioThrSlider.addEventListener('input', (e) => {
    initAudio();
    studioPedalFrac = parseFloat(e.target.value) / 100;
    if (studioThrVal) studioThrVal.textContent = `${e.target.value}%`;
  });
}
if (btnStudioBlip) {
  const startBlip = (e) => { e.preventDefault(); initAudio(); studioBlipHeld = true; };
  btnStudioBlip.addEventListener('mousedown', startBlip);
  btnStudioBlip.addEventListener('touchstart', startBlip, { passive: false });
}
if (btnStudioRev) {
  const startRev = (e) => { e.preventDefault(); initAudio(); studioRevHeld = true; };
  const stopRev = () => { studioRevHeld = false; studioBlipHeld = false; };
  btnStudioRev.addEventListener('mousedown', startRev);
  btnStudioRev.addEventListener('touchstart', startRev, { passive: false });
  window.addEventListener('mouseup', stopRev);
  window.addEventListener('touchend', stopRev);
  window.addEventListener('touchcancel', stopRev);
}
// Allow dragging on main menu background to orbit the car freely in Car Studio
const menuOverlayEl = document.getElementById('main-menu-overlay');
if (menuOverlayEl) {
  let dragStart = null;
  menuOverlayEl.addEventListener('pointerdown', (e) => {
    if (!menuActive || e.target !== menuOverlayEl) return;
    dragStart = { x: e.clientX, y: e.clientY, yaw: studioCustomYaw !== null ? studioCustomYaw : menuOrbitAngle, pitch: studioCustomPitch };
  });
  window.addEventListener('pointermove', (e) => {
    if (!dragStart) return;
    studioCamMode = 'static';
    studioCustomYaw = dragStart.yaw - (e.clientX - dragStart.x) * 0.008;
    document.querySelectorAll('.studio-ang-btn').forEach(x => x.classList.remove('border-orange-400/60', 'text-orange-300'));
    studioCustomPitch = THREE.MathUtils.clamp(dragStart.pitch + (e.clientY - dragStart.y) * 0.004, 0.05, 0.65);
  });
  window.addEventListener('pointerup', () => { dragStart = null; });
}
document.getElementById('btn-menu-credit')?.addEventListener('click', () => openMenuSubModal('credit'));
document.getElementById('btn-menu-submodal-close')?.addEventListener('click', () => menuSubModalEl?.classList.add('hidden'));

function updateMenuHeroLabel() {
  const carSel = document.getElementById('select-car');
  const carOpt = MENU_REGISTRY.quickOptions[0].options.find(o => o.value === (carSel ? carSel.value : 'r33'));
  const codeEl = document.getElementById('menu-hero-car-code');
  const specEl = document.getElementById('menu-hero-car-spec');
  if (codeEl && carOpt) codeEl.textContent = carOpt.code || carOpt.label;
  if (specEl && carOpt) specEl.textContent = carOpt.spec || '';
}

function openMainMenu() {
  window.evoScreen?.show();
  wetRoad = false;
  if (trackEdition) setClub(false);
  document.body.classList.remove('in-event');
  if (pauseActive && typeof closePauseMenu === 'function') closePauseMenu();
  clearAllInputs();
  if (typeof preDriveStage !== 'undefined') {
    preDriveStage.active = false;
    clearPreDriveOutgoing();
    preDriveStage.inAir = false;
  }
  menuSubMode = null;
  if (typeof openCarStudio === 'function') openCarStudio(false);
  menuActive = true;
  switchToDocks();
  resetCar();
  renderMainMenu();
  syncHudVisibilityForMenu();
}

document.getElementById('btn-open-menu').addEventListener('click', openMainMenu);

