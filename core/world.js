'use strict';
function getShutoSpawnPoint(spawnId) {
  const nd = shutoRoadObj && shutoRoadObj.nodes ? shutoRoadObj.nodes : {};
  const mk = (segId, idx, latOff = 0) => {
    const arr = nd[segId];
    if (!arr || !arr.length) return null;
    const p = arr[Math.max(0, Math.min(arr.length - 1, idx))];
    return { x: p.x + p.nx * latOff, z: p.z + p.nz * latOff, y: p.y + (p.e || 0) * latOff, yaw: Math.atan2(p.tx, p.tz), seg: segId, k: idx };
  };
  if (spawnId === 'main_in') return mk('main_in', 5400, -3.5);
  if (spawnId === 'wangan_in') return mk('wangan_in', 1800, 0.0);
  if (spawnId === 'oval_pa') return mk('oval_pa', 180, -3.5) || mk('oval_pa', 90, -3.5);
  if (spawnId === 'wangan') return mk('wangan', 1450, 0.0);
  if (spawnId === 'cbd') return mk('main', 4200, -3.5);
  if (spawnId === 'bridge') return mk('main', 2080, -3.5);
  return null;
}
function warpToShuto(spawnId) {
  if (spawnId) lastShutoSpawnId = spawnId;
  const useSpawnId = spawnId || lastShutoSpawnId || 'pa1';
  spatialWarpPending = true;
  restoreNringOverrides();
  resetDynamicState();
  clearTireEffects();
  buildShutoWorld();
  resetTrafficVisualPools(shutoWorldGroup);
  if (shutoNodes.length > 0) {
    repairTrafficArrayState(shutoTrafficCars, shutoNodes.length, true);
  }
  hideNring();
  activeWorld = 'shuto';
  liveSetup.physicsMode = 'real';
  syncWorldVisibilityAndPanels('shuto');
  if (shutoRoadObj && typeof shutoRoadObj.setNight === 'function') {
    shutoRoadObj.setNight(timeOfDay === 'night' ? 1 : 0);
  }
  const _effFarS = (typeof getEffectiveCameraFar === 'function') ? getEffectiveCameraFar(1550) : 1550;
  if (camera.far !== _effFarS) { camera.far = _effFarS; camera.updateProjectionMatrix(); }
  scene.fog.density = 0.00050;
  const bpt = document.getElementById('bayline-panel-title'); if (bpt) bpt.textContent = 'UMOU EXPRESSWAY 羽毛高速';
  shutoClosestIdx = 0;
  shutoQueryHint = null;
  const spList = SHUTO_MAP.spawns || [];
  const spIdx = (typeof mpState !== 'undefined' && mpState.active && typeof mpState.mySlot === 'number') ? (mpState.mySlot % Math.max(1, spList.length)) : 0;
  let sp = ((typeof mpState === 'undefined' || !mpState.active) ? getShutoSpawnPoint(useSpawnId) : null) || spList[spIdx] || { x: -355.38, z: 1834.53, y: 0.0, yaw: -0.2439 };
  if (sp.seg) shutoQueryHint = { seg: sp.seg, i: sp.k || 0 };
  if (typeof activeGameMode !== 'undefined' && activeGameMode === 'timeattack' && (typeof mpState === 'undefined' || !mpState.active) && shutoNodes.length > 5985) {
    const ndTa = shutoNodes[5980];
    sp = { x: ndTa.x, z: ndTa.z, y: ndTa.y, yaw: Math.atan2(ndTa.tx, ndTa.tz) };
  }
  state.x = sp.x; state.z = sp.z; state.y = sp.y || 0;
  state.vx = 0; state.vz = 0;
  state.yaw = sp.yaw !== undefined ? sp.yaw : 0;
  state.yawRate = 0;
  state.heave = 0; state.heaveVel = 0; state.heaveFzDelta = 0; state.prevRoadYValid = false; state.smoothRoadVyInit = false;
  state.airborne = false; state.vy = 0; state.physY = state.y; state.contactScale = 1.0;
  state.steerAngle = 0;
  state.wheelOmega = [0, 0, 0, 0];
  state.wheelLatForce = [0, 0, 0, 0]; state.wheelLonForce = [0, 0, 0, 0];
  state.nurbStartTime = performance.now();
  state.nurbLastIdx = sp.k !== undefined ? sp.k : (activeGameMode === 'timeattack' ? 5980 : 0);
  state.nurbLastSeg = sp.seg || 'main';
  state.shutoCp = 0;
  state.mainInCp = 0;
  state.shutoVisitedBackHalf = false;
  telemetry.circuitBestText = state.bestLapSec ? `BEST ${Math.floor(state.bestLapSec / 60)}:${(state.bestLapSec % 60).toFixed(2).padStart(5, '0')}` : 'BEST --:--.--';
}

function hideNring() {
  if (typeof exitNringSpecialModes === 'function') exitNringSpecialModes();
  nringWorldGroup.visible = false;
  if (typeof hideCustom === 'function') hideCustom();
  document.getElementById('nring-panel').classList.add('hidden');
  const _effFarN = (typeof getEffectiveCameraFar === 'function') ? getEffectiveCameraFar(950) : 950;
  if (camera.far !== _effFarN) { camera.far = _effFarN; camera.updateProjectionMatrix(); }
  scene.fog.density = 0.0013;
}
function switchToDocks() {
  spatialWarpPending = true;
  restoreNringOverrides();
  resetDynamicState();
  clearTireEffects();
  hideNring();
  activeWorld = 'docks';
  liveSetup.physicsMode = activeGameMode === 'drift' ? 'existing' : 'real';
  syncWorldVisibilityAndPanels('docks');
  state.y = 0;
}

function syncWorldVisibilityAndPanels(targetWorld) {
  docksWorldGroup.visible = (targetWorld === 'docks' || targetWorld === 'drag');
  circuitWorldGroup.visible = (targetWorld === 'circuit');
  tougeWorldGroup.visible = (targetWorld === 'touge');
  if (typeof corkscrewWorldGroup !== 'undefined') corkscrewWorldGroup.visible = (targetWorld === 'corkscrew');
  if (typeof baylineWorldGroup !== 'undefined') baylineWorldGroup.visible = (targetWorld === 'bayline');
  if (typeof shutoWorldGroup !== 'undefined') shutoWorldGroup.visible = (targetWorld === 'shuto');
  nringWorldGroup.visible = (targetWorld === 'nring');
  if (typeof customWorldGroup !== 'undefined') customWorldGroup.visible = (targetWorld === 'custom');
  if (targetWorld !== 'custom' && typeof hideCustom === 'function') hideCustom();
  if (targetWorld !== 'nring' && typeof exitNringSpecialModes === 'function') exitNringSpecialModes();

  document.getElementById('drag-panel')?.classList.toggle('hidden', targetWorld !== 'docks');
  document.getElementById('circuit-panel')?.classList.toggle('hidden', targetWorld !== 'circuit');
  document.getElementById('touge-panel')?.classList.toggle('hidden', targetWorld !== 'touge' && targetWorld !== 'corkscrew');
  document.getElementById('bayline-panel')?.classList.toggle('hidden', targetWorld !== 'bayline' && targetWorld !== 'shuto');
  document.getElementById('nring-panel')?.classList.toggle('hidden', targetWorld !== 'nring');
  document.getElementById('custom-panel')?.classList.toggle('hidden', targetWorld !== 'custom');

  const tTitle = document.getElementById('touge-title');
  if (tTitle) tTitle.textContent = targetWorld === 'corkscrew' ? 'CORKSCREW GP 3.60km' : 'TOUGE DOWNHILL 3.4km';
  const curCarId = (typeof CAR_PARAMS !== 'undefined' && CAR_PARAMS.carId) || (typeof selectedCarId !== 'undefined' ? selectedCarId : 'r33');
  const savedBest = UmouSettings.getBestLap(targetWorld, curCarId);
  const bestFmt = formatBestLapText(savedBest);
  const tBest = document.getElementById('touge-best');
  if (tBest) {
    tBest.classList.toggle('hidden', targetWorld !== 'corkscrew');
    tBest.textContent = targetWorld === 'corkscrew' ? bestFmt : 'BEST --:--.--';
  }
  const cBest = document.getElementById('circuit-best-lap');
  if (cBest) cBest.textContent = targetWorld === 'circuit' ? bestFmt : 'BEST --:--.--';
  const bBest = document.getElementById('bayline-best');
  if (bBest) bBest.textContent = (targetWorld === 'bayline' || targetWorld === 'shuto') ? bestFmt : 'BEST --:--.--';
  if (typeof telemetry !== 'undefined') {
    telemetry.circuitBestText = (savedBest > 0 && targetWorld !== 'nring') ? bestFmt : '';
    telemetry.nringBestText = (savedBest > 0 && targetWorld === 'nring') ? bestFmt : '';
  }
  state.bestLapSec = (targetWorld !== 'nring' && targetWorld !== 'corkscrew' && savedBest > 0) ? savedBest : 0;
  state.nurbBestLap = ((targetWorld === 'corkscrew' || targetWorld === 'nring') && savedBest > 0) ? savedBest : null;
  state.nringBestSec = (targetWorld === 'nring' && savedBest > 0) ? savedBest : 0;
  state.corkscrewCp = 0;
  state.shutoCp = 0;
  state.mainInCp = 0;
  state.nringRoadY = undefined;
}

function warpToDriftCircuit() {
  spatialWarpPending = true;
  restoreNringOverrides();
  resetDynamicState();
  clearTireEffects();
  buildDriftCircuitWorld();
  hideNring();
  activeWorld = 'circuit';
  liveSetup.physicsMode = activeGameMode === 'drift' ? 'existing' : 'real';
  syncWorldVisibilityAndPanels('circuit');
  circuitClosestIdx = 0;
  const n0 = circuitNodes[0];
  state.x = n0.x; state.z = n0.z; state.y = n0.y;
  state.vx = 0; state.vz = 0;
  state.yaw = Math.atan2(n0.tx, n0.tz);
  state.yawRate = 0;
  state.heave = 0; state.heaveVel = 0; state.heaveFzDelta = 0; state.prevRoadYValid = false; state.smoothRoadVyInit = false;
  state.airborne = false; state.vy = 0; state.physY = state.y; state.contactScale = 1.0;
  state.steerAngle = 0;
  state.wheelOmega = [0, 0, 0, 0];
  state.wheelLatForce = [0, 0, 0, 0]; state.wheelLonForce = [0, 0, 0, 0];
  state.nurbStartTime = performance.now();
  state.nurbLastIdx = 0;
}

function warpToTouge() {
  spatialWarpPending = true;
  restoreNringOverrides();
  resetDynamicState();
  clearTireEffects();
  buildTougeWorld();
  hideNring();
  activeWorld = 'touge';
  liveSetup.physicsMode = activeGameMode === 'drift' ? 'existing' : 'real';
  syncWorldVisibilityAndPanels('touge');
  tougeClosestIdx = 0;
  const n0 = tougeNodes[0];
  state.x = n0.x; state.z = n0.z; state.y = n0.y;
  state.vx = 0; state.vz = 0;
  state.yaw = Math.atan2(n0.tx, n0.tz);
  state.yawRate = 0;
  state.heave = 0; state.heaveVel = 0; state.heaveFzDelta = 0; state.prevRoadYValid = false; state.smoothRoadVyInit = false;
  state.airborne = false; state.vy = 0; state.physY = state.y; state.contactScale = 1.0;
  state.steerAngle = 0;
  state.wheelOmega = [0, 0, 0, 0];
  state.wheelLatForce = [0, 0, 0, 0]; state.wheelLonForce = [0, 0, 0, 0];
  state.nurbStartTime = performance.now();
}

function warpToCorkscrew() {
  spatialWarpPending = true;
  restoreNringOverrides();
  resetDynamicState();
  clearTireEffects();
  buildCorkscrewWorld();
  hideNring();
  activeWorld = 'corkscrew';
  liveSetup.physicsMode = activeGameMode === 'drift' ? 'existing' : 'real';
  syncWorldVisibilityAndPanels('corkscrew');
  corkscrewClosestIdx = 0;
  const n0 = corkscrewNodes[0];
  state.x = n0.x; state.z = n0.z; state.y = n0.y;
  state.vx = 0; state.vz = 0;
  state.yaw = Math.atan2(n0.tx, n0.tz);
  state.yawRate = 0;
  state.heave = 0; state.heaveVel = 0; state.heaveFzDelta = 0; state.prevRoadYValid = false; state.smoothRoadVyInit = false;
  state.airborne = false; state.vy = 0; state.physY = state.y; state.contactScale = 1.0;
  state.steerAngle = 0;
  state.wheelOmega = [0, 0, 0, 0];
  state.wheelLatForce = [0, 0, 0, 0]; state.wheelLonForce = [0, 0, 0, 0];
  state.nurbStartTime = performance.now();
  state.nurbLastIdx = 0;
}

document.getElementById('btn-warp-docks').addEventListener('click', () => { switchToDocks(); resetCar(); });
document.getElementById('btn-warp-drag').addEventListener('click', () => { switchToDocks(); warpToDragStart(); });
document.getElementById('btn-warp-circuit').addEventListener('click', warpToDriftCircuit);
document.getElementById('btn-warp-touge').addEventListener('click', warpToTouge);

document.getElementById('btn-warp-shuto')?.addEventListener('click', () => {
  runWithLoadingScreen('UMOU EXPRESSWAY', '羽毛高速・湾岸JCT・ウモウPAを生成中...', '首都高C1・つばさ橋・交通流を準備中...', warpToShuto);
});

const loadingScreenEl = document.getElementById('loading-screen');
const loadingBarEl = document.getElementById('loading-bar');
const loadingPctEl = document.getElementById('loading-pct');
const loadingStatusEl = document.getElementById('loading-status');
const loadingTitleEl = document.getElementById('loading-title');
let _loadCurPct = 0, _loadTargetPct = 0, _loadAnimRaf = 0, _loadHideTimer = 0, _loadFadePending = false;
function _stepLoadingBar() {
  _loadAnimRaf = 0;
  const diff = _loadTargetPct - _loadCurPct;
  if (Math.abs(diff) < 0.35) {
    _loadCurPct = _loadTargetPct;
  } else {
    _loadCurPct += diff * 0.48;
    _loadAnimRaf = requestAnimationFrame(_stepLoadingBar);
  }
  if (loadingBarEl) loadingBarEl.style.width = `${_loadCurPct.toFixed(1)}%`;
  if (loadingPctEl) loadingPctEl.textContent = `${Math.round(_loadCurPct)}%`;
  if (_loadFadePending && _loadCurPct >= 99.5) {
    _loadFadePending = false;
    if (loadingScreenEl) {
      loadingScreenEl.classList.add('opacity-0', 'pointer-events-none');
      clearTimeout(_loadHideTimer);
      _loadHideTimer = setTimeout(() => {
        if (loadingScreenEl.classList.contains('opacity-0')) loadingScreenEl.classList.add('hidden');
      }, 300);
    }
  }
}
function setLoadingState(pct, statusText, titleText, detailText, stepLabel) {
  clearTimeout(_loadHideTimer);
  _loadFadePending = false;
  if (loadingTitleEl && titleText) {
    if (titleText.startsWith('UMOU Racing ')) {
      const ver = titleText.slice('UMOU Racing '.length);
      loadingTitleEl.innerHTML = `UMOU Racing <span class="text-orange-400">${ver}</span>`;
    } else {
      loadingTitleEl.textContent = titleText;
    }
  }
  if (loadingStatusEl && statusText) {
    loadingStatusEl.classList.remove('text-rose-400');
    loadingStatusEl.textContent = statusText;
  }
  const detEl = document.getElementById('loading-detail');
  if (detEl && detailText) detEl.textContent = detailText;
  const stepEl = document.getElementById('loading-step');
  if (stepEl && stepLabel) stepEl.textContent = stepLabel;
  if (typeof reportBootProgress === 'function' && statusText) {
    reportBootProgress(pct, statusText, detailText || '', stepLabel || '');
  }
  if (pct < _loadCurPct) {
    _loadCurPct = Math.max(0, pct - 4);
  }
  _loadTargetPct = THREE.MathUtils.clamp(pct, 0, 100);
  if (loadingScreenEl) {
    loadingScreenEl.classList.remove('hidden', 'opacity-0', 'pointer-events-none');
  }
  if (!_loadAnimRaf) _loadAnimRaf = requestAnimationFrame(_stepLoadingBar);
}
function hideLoadingScreen() {
  if (!loadingScreenEl) return;
  _loadTargetPct = 100;
  _loadFadePending = true;
  if (!_loadAnimRaf) _loadAnimRaf = requestAnimationFrame(_stepLoadingBar);
}
function runWithLoadingScreen(titleText, status1, status2, buildFn, afterFn) {
  _bootLogLines.length = 0;
  setLoadingState(12, status1, titleText, 'ワールド切替・既存ジオメトリ整理中...', 'STEP 01/05');
  requestAnimationFrame(() => {
    setLoadingState(34, status2, titleText, 'コースメッシュ・照明・交通流データを展開中...', 'STEP 02/05');
    requestAnimationFrame(() => {
      setTimeout(() => {
        setLoadingState(58, status2, titleText, '路面コライダー・AIルートを構築中...', 'STEP 03/05');
        if (buildFn) buildFn();
        setLoadingState(84, 'シェーダー・環境マップ最適化中...', titleText, 'GPUパイプライン事前コンパイルを実行中...', 'STEP 04/05');
        try { if (typeof renderer !== 'undefined' && renderer.compile) renderer.compile(scene, camera); } catch (e) {}
        setLoadingState(100, 'コース準備完了', titleText, '全モジュール準備完了 — まもなく開始します', 'STEP 05/05');
        setTimeout(() => {
          if (afterFn) afterFn();
          hideLoadingScreen();
        }, 220);
      }, 24);
    });
  });
}

function warpToNring() {
  if (!nringBuilt) {
    _bootLogLines.length = 0;
    setLoadingState(18, 'ニュルニュルブリンク北コース (20.8km) 生成開始...', 'NYÜRÜNYÜRÜRING NORTH LOOP', '標高プロファイル・地形メッシュを構築中...', 'STEP 01/04');
    requestAnimationFrame(() => {
      setTimeout(() => {
        setLoadingState(52, '路面・縁石・トラックサイドを構築中...', 'NYÜRÜNYÜRÜRING NORTH LOOP', 'バリア・森林インスタンス・看板を配置中...', 'STEP 02/04');
        warpToNringCore();
        setLoadingState(86, 'シェーダーコンパイル中...', 'NYÜRÜNYÜRÜRING NORTH LOOP', 'GPUパイプライン最適化を実行中...', 'STEP 03/04');
        try { if (typeof renderer !== 'undefined' && renderer.compile) renderer.compile(scene, camera); } catch (e) {}
        setLoadingState(100, 'コース準備完了', 'NYÜRÜNYÜRÜRING NORTH LOOP', '20.75km 北コース準備完了', 'STEP 04/04');
        setTimeout(() => {
          hideLoadingScreen();
          const act = window.__pendingNringAction;
          window.__pendingNringAction = null;
          if (act === 'race') startNringRace(window.raceField);
          else if (act === 'watch') startNringWatch(window.raceField);
          if (typeof window.__pendingMpWarpCallback === 'function') {
            const cb = window.__pendingMpWarpCallback;
            window.__pendingMpWarpCallback = null;
            cb();
          }
        }, 180);
      }, 24);
    });
    return;
  }
  warpToNringCore();
  const act = window.__pendingNringAction;
  window.__pendingNringAction = null;
  if (typeof window.__pendingMpWarpCallback === 'function') {
    const cb = window.__pendingMpWarpCallback;
    window.__pendingMpWarpCallback = null;
    cb();
  }
  if (act === 'race') startNringRace(window.raceField);
  else if (act === 'watch') startNringWatch(window.raceField);
}
function warpToNringCore() {
  if (typeof exitNringSpecialModes === 'function') exitNringSpecialModes();
  spatialWarpPending = true;
  clearTireEffects();
  resetDynamicState();
  buildNringWorld();
  activeWorld = 'nring';
  liveSetup.physicsMode = 'real';
  if (!nringSavedOverrides.active) {
    nringSavedOverrides.active = true;
    nringSavedOverrides.tire = selectTireEl ? selectTireEl.value : liveSettings.tireCompound;
    nringSavedOverrides.tcs = tcsEnabled;
  }
  const changedMsgs = [];
  if (selectTireEl && selectTireEl.value === 'drift') {
    selectTireEl.value = 'street';
    liveSettings.tireCompound = 'street';
    changedMsgs.push('Streetタイヤ');
  }
  if (!tcsEnabled) {
    tcsEnabled = true;
    const btnTcsEl = document.getElementById('btn-tcs');
    if (btnTcsEl) togglePill(btnTcsEl, 'TCS', true);
    if (typeof indTcs !== 'undefined' && indTcs) {
      indTcs.className = 'px-1.5 py-0.5 rounded bg-amber-500/25 text-amber-300 border border-amber-400/50 text-center';
    }
    changedMsgs.push('TCS ON');
  }
  if (changedMsgs.length > 0) {
    showCourseToast(`ニュルニュル用に ${changedMsgs.join(' / ')} に変更しました`);
  }
  syncWorldVisibilityAndPanels('nring');
  scene.fog.density = 0.0021;
  patchSceneMaterialsForAtmos(nringWorldGroup);
  // grid slot a few metres before the T13 line
  nringClosestIdx = nringNodes.length - 6;
  spawnNringAiBattle();
  const n0 = nringNodes[nringClosestIdx];
  state.x = n0.x; state.z = n0.z; state.y = n0.y;
  state.vx = 0; state.vz = 0;
  state.yaw = Math.atan2(n0.tx, n0.tz);
  state.yawRate = 0;
  state.heave = 0; state.heaveVel = 0; state.heaveFzDelta = 0; state.prevRoadYValid = false; state.smoothRoadVyInit = false;
  state.airborne = false; state.vy = 0; state.physY = state.y; state.contactScale = 1.0;
  state.steerAngle = 0;
  state.wheelOmega = [0, 0, 0, 0];
  state.wheelLatForce = [0, 0, 0, 0]; state.wheelLonForce = [0, 0, 0, 0];
  state.wasInGutter = false;
  state.nurbStartTime = performance.now();
  state.nurbLastIdx = 0;
}
document.getElementById('btn-warp-nring').addEventListener('click', warpToNring);

