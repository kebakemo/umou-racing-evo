'use strict';
// ============================================================
// 7B. EXTENSIBLE MAIN MENU REGISTRY & SHOWCASE CONTROLLER
// ============================================================
let activeGameMode = 'drift'; // 'drift' | 'timeattack'
let selectedMenuCourse = 'docks';
let menuOrbitAngle = 0.58;

const MENU_REGISTRY = {
  modes: [
    {
      id: 'drive',
      num: '01',
      label: 'DRIVE',
      jp: 'ドライブ',
      allowedCourses: ['shuto', 'touge', 'nring', 'docks', 'custom'],
      defaultCourse: 'shuto'
    },
    {
      id: 'drift',
      num: '02',
      label: 'DRIFT',
      jp: 'ドリフト',
      allowedCourses: ['docks', 'drag', 'circuit', 'touge', 'custom'],
      defaultCourse: 'docks'
    },
    {
      id: 'timeattack',
      num: '03',
      label: 'TIME ATTACK',
      jp: 'タイムアタック',
      allowedCourses: ['nring', 'shuto', 'touge', 'circuit', 'custom'],
      defaultCourse: 'nring'
    },
    {
      id: 'setting',
      num: '04',
      label: 'SETTING',
      jp: 'セッティング',
      allowedCourses: ['docks', 'drag', 'circuit', 'touge', 'nring', 'shuto', 'custom'],
      defaultCourse: 'shuto'
    }
  ],
  courses: {
    docks:   { id: 'docks',   num: '01', name: 'Docks Container Yard',    jp: '埠頭コンテナヤード',         spec: '800 x 800 m',   warp: () => { switchToDocks(); resetCar(); } },
    drag:    { id: 'drag',    num: '02', name: 'Harbor Drag Strip',       jp: '港湾ドラッグコース',         spec: '1,000 m',  warp: () => { switchToDocks(); warpToDragStart(); } },
    circuit: { id: 'circuit', num: '03', name: 'Ebisu-Style Drift Park',  jp: '専用ドリフトコース',         spec: '1.45 km',       warp: () => { warpToDriftCircuit(); } },
    touge:   { id: 'touge',   num: '04', name: 'Mountain Pass Downhill',  jp: '峠ダウンヒル',               spec: '3.40 km',       warp: () => { warpToTouge(); } },
    nring:   { id: 'nring',   num: '05', name: 'Nyürünyürüring North Loop',jp: 'ニュルニュルブリンク北コース', spec: '20.75 km',      warp: () => { warpToNring(); } },
    shuto:   { id: 'shuto',   num: '06', name: 'UMOU EXPRESSWAY',          jp: '羽毛高速 (湾岸JCT・ウモウPA)', spec: '20.18 km',      warp: () => { warpToShuto(); } },
    corkscrew: { id: 'corkscrew', num: '07', name: 'Corkscrew GP Circuit',   jp: 'コークスクリュー GP',         spec: '3.60 km / 55m高低差', warp: () => { warpToCorkscrew(); } },
    custom:  { id: 'custom',  num: '06', name: 'Custom Track Studio',     jp: 'コース自作モード',         spec: 'Spline / Bank / Elev', warp: () => { openCourseBuilder(); } }
  },
  quickOptions: [
    {
      id: 'car',
      label: 'VEHICLE',
      targetSelectId: 'select-car',
      options: [
        { value: 'r33', label: 'BNL R33', code: 'BNL R33 WIDEBODY', spec: '2,568 CC TWIN-TURBO I6 / 1,540 KG / AWD' },
        { value: 'jdm', label: 'JDM Coupe', code: 'JDM DRIFT COUPE', spec: '1,998 CC TURBO / 1,280 KG' },
        { value: 'cc0', label: 'Sports', code: 'CAR CONCEPT', spec: '2,400 CC / 1,280 KG' },
        { value: 'hatch', label: 'スポーツハッチ', code: 'STREET HATCH 2.0', spec: '1,998 CC NA 170 PS / 1,240 KG / FF' },
        { value: 'coupe', label: 'ライトウェイトクーペ', code: 'LIGHTWEIGHT FR COUPE', spec: '1,998 CC NA 185 PS / 1,220 KG / FR' },
        { value: 'crown', label: 'クラウン風セダン', code: 'CLASSIC CROWN SEDAN', spec: '2,499 CC I6/V6 NA 203 PS / 1,520 KG / FR' },
        { value: 'mitsu_i', label: '三菱 i (純正)', code: 'MITSUBISHI i (HA1W)', spec: '659 CC 3B20 TURBO 64 PS / 900 KG / MR' },
        { value: 'mitsu_i_cup', label: '三菱 i-CUP', code: 'MITSUBISHI i-CUP SPEC', spec: '659 CC 3B20 TUNED 150 PS / 880 KG / MR' },
        { value: 'wagonr_custom', label: '超カスタム ワゴンR 旧型', code: 'CUSTOM WAGON R (CT/MC)', spec: '658 CC K6A HIGH-BOOST 165 PS / 820 KG / 4WD' },
        { value: 'kei', label: '軽トラ', code: 'KEI TRUCK DRIFT', spec: '658 CC NA / 760 KG' }
      ]
    },
    {
      id: 'tire',
      label: 'TIRE',
      targetSelectId: 'select-tire',
      options: [
        { value: 'drift', label: 'Drift' },
        { value: 'street', label: 'Street' },
        { value: 'semislick', label: 'Slick' }
      ]
    },
    {
      id: 'drive',
      label: 'DRIVE',
      targetSelectId: 'select-drive',
      options: [
        { value: 'awd', label: '4WD' },
        { value: 'rwd', label: 'FR' },
        { value: 'fwd', label: 'FF' }
      ]
    }
  ],
  extraActions: [
    { id: 'verify', label: 'PHYSICS & AUDIO VERIFY', onClick: () => document.getElementById('btn-verify').click() },
    { id: 'mute',   label: 'SOUND TOGGLE', onClick: () => document.getElementById('btn-mute').click() }
  ]
};

function syncHudVisibilityForMenu() {
  if (!menuActive) window.evoScreen?.hide();
  const hideIds = ['hud-top-left', 'hud-top-right', 'tacho-cluster', 'touch-controls-layer'];
  hideIds.forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    if (menuActive) {
      el.classList.add('hidden');
      el.style.display = 'none';
    } else {
      el.classList.remove('hidden');
      el.style.display = '';
    }
  });
  const menuEl = document.getElementById('main-menu-overlay');
  if (menuEl) menuEl.classList.toggle('hidden', !menuActive || (typeof preDriveStage !== 'undefined' && preDriveStage.active));
  const pdEl = document.getElementById('pre-drive-overlay');
  if (pdEl) pdEl.classList.toggle('hidden', !(menuActive && typeof preDriveStage !== 'undefined' && preDriveStage.active));
  if (!menuActive && typeof applyTouchVisibility === 'function') applyTouchVisibility();

  const modePill = document.getElementById('hud-mode-pill');
  const scoreCard = document.getElementById('score-card');
  if (modePill) modePill.classList.toggle('hidden', activeGameMode !== 'timeattack');
  document.body.classList.toggle('timeattack-active', activeGameMode === 'timeattack');
  if (scoreCard) scoreCard.classList.toggle('hidden', activeGameMode === 'timeattack' || activeGameMode === 'race' || activeGameMode === 'watch');

  if (menuActive) {
    if (typeof preDriveStage !== 'undefined' && !preDriveStage.inAir && state.y > 0.5) state.y = 0;
    showcaseWorldGroup.visible = true;
    showcaseWorldGroup.position.set(state.x, 0, state.z);
    if (typeof carRoot !== 'undefined') carRoot.visible = true;
    docksWorldGroup.visible = false;
    circuitWorldGroup.visible = false;
    tougeWorldGroup.visible = false;
  if (typeof corkscrewWorldGroup !== 'undefined') corkscrewWorldGroup.visible = false;
  if (typeof baylineWorldGroup !== 'undefined') baylineWorldGroup.visible = false;
    nringWorldGroup.visible = false;
    if (typeof customWorldGroup !== 'undefined') customWorldGroup.visible = false;
    if (typeof baylineWorldGroup !== 'undefined') baylineWorldGroup.visible = false;
    if (typeof shutoWorldGroup !== 'undefined') shutoWorldGroup.visible = false;
    skyDomeMesh.visible = false;
    valleyMistMesh.visible = false;
    scene.background.setHex(0x162034);
    scene.fog.color.setHex(0x162034);
    scene.fog.density = 0.00015;
    hemiLight.color.setHex(0xffffff);
    hemiLight.groundColor.setHex(0x596578);
    hemiLight.intensity = .82;
    sunLight.color.setHex(0xffffff);
    sunLight.intensity = 1.35;
    renderer.toneMappingExposure = 1.04;
    rebuildEnvMap('studio');
    if (typeof applyCamColorGrade === 'function') applyCamColorGrade();
  } else {
    showcaseWorldGroup.visible = false;
    skyDomeMesh.visible = true;
    valleyMistMesh.visible = (powerMode !== 'ultra');
    if (typeof setTimeOfDay === 'function') setTimeOfDay(timeOfDay);
    if (typeof applyCamColorGrade === 'function') applyCamColorGrade();
  }
}

let menuSubMode = null; // null | 'timeattack' | 'race' | 'drift'
const menuPrimaryEl = document.getElementById('menu-primary-view');
const menuCourseEl = document.getElementById('menu-course-view');
const menuCardTitleEl = document.getElementById('menu-card-title');
const btnMenuBackEl = document.getElementById('btn-menu-back');
const menuSubModalEl = document.getElementById('menu-submodal');
const menuSubModalTitleEl = document.getElementById('menu-submodal-title');
const menuSubModalBodyEl = document.getElementById('menu-submodal-body');

function renderMainMenu() {
  updateMenuHeroLabel();
  if (!menuSubMode) {
    if (menuCardTitleEl) menuCardTitleEl.textContent = 'GAME MODE';
    if (btnMenuBackEl) btnMenuBackEl.classList.add('hidden');
    if (menuPrimaryEl) menuPrimaryEl.classList.remove('hidden');
    if (menuCourseEl) { menuCourseEl.classList.add('hidden'); menuCourseEl.classList.remove('flex'); }
    return;
  }
  if (btnMenuBackEl) btnMenuBackEl.classList.remove('hidden');
  if (menuPrimaryEl) menuPrimaryEl.classList.add('hidden');
  if (menuCourseEl) { menuCourseEl.classList.remove('hidden'); menuCourseEl.classList.add('flex'); }

  if (menuSubMode === 'multiplayer') {
    if (menuCardTitleEl) menuCardTitleEl.textContent = 'ONLINE MULTIPLAYER';
    if (typeof renderMpLobbyView === 'function') renderMpLobbyView();
    if (typeof mpState !== 'undefined' && !mpState.active && !mpState.scanningPublic && (!mpState.lastPublicScanMs || performance.now() - mpState.lastPublicScanMs > 12000)) {
      if (typeof mpScanPublicRooms === 'function') mpScanPublicRooms();
    }
    return;
  }
}

var preDriveStage = {
  active: false,
  mode: 'timeattack', // 'timeattack' | 'drift' | 'race'
  step: 'car',        // 'car' | 'trans' | 'course' | 'time'
  pendingLaunch: null,
  inAir: false,
  fallVy: 0,
  heaveVel: 0,
  outgoing: null
};

