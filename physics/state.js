'use strict';
// ============================================================
// 7. VEHICLE DYNAMICS STATE & PHYSICS STEP
// ============================================================
const state = {
  x: 0, y: 0, z: 12,
  trackBank: 0,
  frontAlignTorque: 0,
  nurbStartTime: 0, nurbLastIdx: 0,
  vx: 0, vz: 0,       // world velocity (m/s)
  yaw: 0,             // radians (0 = +Z)
  yawRate: 0,         // rad/s
  steerAngle: 0,      // current front wheel angle
  wheelOmega: [0, 0, 0, 0], // FL, FR, RL, RR angular vel (rad/s)
  wheelLatForce: [0, 0, 0, 0], // Tire sidewall relaxation-filtered lateral force
  wheelLonForce: [0, 0, 0, 0], // Tire longitudinal relaxation-filtered force
  tireTemp: [65, 65, 65, 65], tireCoreTemp: [65, 65, 65, 65], brakeTemp: [60, 60, 60, 60],
  wasInGutter: false,
  axLocal: 0, azLocal: 0,
  pitch: 0, pitchVel: 0,
  roll: 0, rollVel: 0,
  heave: 0, heaveVel: 0, heaveFzDelta: 0, prevRoadY: 0, prevRoadVy: 0, prevRoadYValid: false,
  airborne: false, vy: 0,
  wheelSurfaceMu: [1, 1, 1, 1], wheelGroundOffset: [0, 0, 0, 0], wheelOnKerb: [false, false, false, false], wheelOnGrass: [false, false, false, false],
  roadPitch: 0, roadRoll: 0,
  ebrakePressure: 0, clutchBlend: 1, clutchState: 'LOCKED',
  isReverseGear: false, reverseHoldTime: 0, absActive: [false, false, false, false], tcsFactor: 1.0,
  rpm: 900,
  turboRpm: 12000,
  manifoldPressureKpa: 38,
  exhaustTempC: 320,
  bovVentFlow: 0,
  boost: -0.62,        // bar (-0.6 vacuum to +1.35 boost)
  revCutTimer: 0,
  revLimiterActive: false,
  pedalPos: 0,
  manifoldThrottle: 0,
  shiftTimer: 0,
  shiftDir: 0,
  downshiftTargetRpm: 0,
  atCooldown: 0,
  prevThrottle: 0,
  displaySpeedKmh: 0,
  dragLoopKm: 0,
  dragRunning: false,
  dragStartTime: 0,
  dragTime0100: null,
  dragTime400: null,
  dragTime1000: null,
  gear: 1,
  wheelSpin: [0, 0, 0, 0],
  wheelSteer: [0, 0, 0, 0],
  simTime: 0,
  totalScore: 0,
  bestCombo: 0,
  currentCombo: 0,
  comboMult: 1.0,
  driftTimer: 0
};

const nringSavedOverrides = { active: false, tire: null, tcs: null };
let courseToastTimer = null;
function showCourseToast(msg) {
  let el = document.getElementById('course-override-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'course-override-toast';
    el.className = 'fixed top-28 inset-x-0 mx-auto w-fit z-50 px-3.5 py-2 rounded-lg bg-slate-900/90 border border-amber-400/50 text-amber-200 text-xs font-bold shadow-xl pointer-events-none transition-opacity duration-300';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.style.opacity = '1';
  el.classList.remove('hidden');
  if (courseToastTimer) clearTimeout(courseToastTimer);
  courseToastTimer = setTimeout(() => {
    el.style.opacity = '0';
    setTimeout(() => { if (el.style.opacity === '0') el.classList.add('hidden'); }, 300);
  }, 2600);
}
function restoreNringOverrides() {
  if (!nringSavedOverrides.active) return;
  if (nringSavedOverrides.tire !== null && selectTireEl) {
    selectTireEl.value = nringSavedOverrides.tire;
    liveSettings.tireCompound = nringSavedOverrides.tire;
  }
  if (nringSavedOverrides.tcs !== null) {
    tcsEnabled = nringSavedOverrides.tcs;
    const btnTcsEl = document.getElementById('btn-tcs');
    if (btnTcsEl) togglePill(btnTcsEl, 'TCS', tcsEnabled);
    if (typeof indTcs !== 'undefined' && indTcs) {
      indTcs.className = tcsEnabled
        ? 'px-1.5 py-0.5 rounded bg-amber-500/25 text-amber-300 border border-amber-400/50 text-center'
        : 'px-1.5 py-0.5 rounded bg-slate-900/60 text-slate-600 border border-white/10 text-center';
    }
  }
  nringSavedOverrides.active = false;
}
function resetDynamicState() {
  state.keySteer=0;
  state.gear = 1;
  state.isReverseGear = false;
  state.reverseHoldTime = 0;
  state.rpm = CAR_PARAMS.idleRpm;
  state.turboRpm = CAR_PARAMS.maxTurboRpm > 0 ? 12000 : 0;
  state.manifoldPressureKpa = 38;
  state.boost = -0.62;
  state.exhaustTempC = 320;
  state.bovVentFlow = 0;
  state.pitch = 0; state.pitchVel = 0;
  state.roll = 0; state.rollVel = 0;
  state.axLocal = 0; state.azLocal = 0;
  state.absActive = [false, false, false, false];
  state.absPressure = [1, 1, 1, 1];
  state.tcsFactor = 1.0;
  state.pedalPos = 0;
  state.brakePedalPos = 0;
  state.manifoldThrottle = 0;
  state.shiftTimer = 0;
  state.shiftDir = 0;
  state.downshiftTargetRpm = 0;
  state.atCooldown = 0;
  state.revCutTimer = 0;
  state.revLimiterActive = false;
  state.currentCombo = 0;
  state.driftTimer = 0;
  state.comboMult = 1.0;
  state.clutchBlend = 1;
  state.clutchState = 'LOCKED';
  state.ebrakePressure = 0;
  state.frontAlignTorque = 0;
  wrongWayStreak = 0;
  state.etsTimer = 0.01; state.etsTargetPsi = 28; state.etsPressurePsi = 28; state.etsALsdPsi = 0; state.prevLatG = 0;
  for (let w = 0; w < 4; w++) skidPrevPos[w].valid = false;
}

function warpToDragStart() {
  restoreNringOverrides();
  resetDynamicState();
  spatialWarpPending = true;
  clearTireEffects();
  state.x = 424; state.z = -6;
  state.vx = 0; state.vz = 0;
  state.yaw = Math.PI / 2; state.yawRate = 0;
  state.heave = 0; state.heaveVel = 0; state.heaveFzDelta = 0; state.prevRoadYValid = false; state.smoothRoadVyInit = false;
  state.airborne = false; state.vy = 0; state.physY = state.y; state.contactScale = 1.0;
  state.steerAngle = 0;
  state.wheelOmega = [0, 0, 0, 0];
  state.wheelLatForce = [0, 0, 0, 0]; state.wheelLonForce = [0, 0, 0, 0];
  state.tireTemp = [45, 45, 45, 45];
  state.wasInGutter = false;
  state.dragLoopKm = 0;
  state.dragRunning = false;
  state.dragTime0100 = null; state.dragTime400 = null; state.dragTime1000 = null;
  document.getElementById('drag-0-100').textContent = '--.--s';
  document.getElementById('drag-400').textContent = '--.--s';
  document.getElementById('drag-1000').textContent = '--.--s';
  document.getElementById('drag-light').textContent = 'READY';
  document.getElementById('drag-light').className = 'mono text-[11px] font-black text-amber-400';
}

const BAYLINE_DATA = {"id":"bayline","name":"BAYLINE 首都高湾岸線・大黒PA (往復6車線)","lengthKm":14.87,"width":12.0,"pts":[{"x":-1650,"z":0,"y":15.0,"bank":0.04},{"x":-1350,"z":0,"y":15.0,"bank":-0.0},{"x":-1050,"z":0,"y":15.0,"bank":-0.0},{"x":-750,"z":0,"y":15.0,"bank":-0.0},{"x":-450,"z":0,"y":15.0,"bank":-0.0},{"x":-150,"z":0,"y":15.0,"bank":-0.0},{"x":150,"z":0,"y":15.0,"bank":-0.0},{"x":450,"z":0,"y":19.5,"bank":-0.0},{"x":800,"z":0,"y":31.0,"bank":-0.0},{"x":1150,"z":0,"y":43.5,"bank":-0.0},{"x":1480,"z":0,"y":55.0,"bank":-0.0},{"x":1750,"z":0,"y":60.2,"bank":-0.0},{"x":1980,"z":0,"y":61.0,"bank":-0.0},{"x":2210,"z":0,"y":60.2,"bank":-0.0},{"x":2440,"z":0,"y":56.5,"bank":0.1},{"x":2740,"z":-35,"y":46.5,"bank":0.45},{"x":3040,"z":-155,"y":35.0,"bank":0.77},{"x":3270,"z":-360,"y":24.0,"bank":1.24},{"x":3390,"z":-640,"y":16.0,"bank":1.55},{"x":3360,"z":-960,"y":14.0,"bank":0.77},{"x":3210,"z":-1270,"y":10.5,"bank":0.71},{"x":2950,"z":-1520,"y":1.5,"bank":0.47},{"x":2620,"z":-1690,"y":-10.0,"bank":0.33},{"x":2260,"z":-1775,"y":-17.0,"bank":0.18},{"x":1880,"z":-1795,"y":-18.0,"bank":0.03},{"x":1500,"z":-1785,"y":-17.5,"bank":0.13},{"x":1140,"z":-1720,"y":-11.5,"bank":0.37},{"x":800,"z":-1560,"y":-1.5,"bank":-0.0},{"x":460,"z":-1410,"y":10.5,"bank":-0.61},{"x":120,"z":-1380,"y":17.5,"bank":-2.15},{"x":-140,"z":-1540,"y":20.5,"bank":-0.76},{"x":-340,"z":-1790,"y":22.0,"bank":1.99},{"x":-620,"z":-1880,"y":20.5,"bank":3.34},{"x":-820,"z":-1640,"y":18.0,"bank":-1.71},{"x":-1080,"z":-1540,"y":17.0,"bank":-3.14},{"x":-1320,"z":-1740,"y":19.0,"bank":-1.95},{"x":-1420,"z":-2060,"y":21.5,"bank":2.39},{"x":-1720,"z":-2240,"y":20.0,"bank":3.04},{"x":-2040,"z":-2080,"y":17.5,"bank":2.77},{"x":-2120,"z":-1740,"y":15.5,"bank":2.63},{"x":-1920,"z":-1440,"y":15.0,"bank":-2.17},{"x":-1940,"z":-1100,"y":17.0,"bank":-1.78},{"x":-2160,"z":-800,"y":20.0,"bank":0.92},{"x":-2240,"z":-440,"y":20.5,"bank":2.48},{"x":-2060,"z":-140,"y":17.5,"bank":1.49},{"x":-1860,"z":-15,"y":15.4,"bank":1.69}],"paExit":[[-1460.0,5.8,15.0],[-1390.0,11.5,14.2],[-1310.0,30.0,12.0],[-1220.0,72.0,8.6],[-1135.0,130.0,5.2],[-1080.0,178.0,3.1],[-1045.0,194.0,2.5],[-1020.0,194.0,2.5]],"paMerge":[[-740.0,194.0,2.5],[-660.0,194.0,2.6],[-555.0,193.0,3.2],[-516.0,200.8,3.86],[-482.9,222.9,4.53],[-460.8,256.0,5.19],[-453.0,295.0,5.85],[-460.8,334.0,6.51],[-482.9,367.1,7.18],[-516.0,389.2,7.84],[-555.0,397.0,8.5],[-594.0,389.2,9.16],[-627.1,367.1,9.83],[-649.2,334.0,10.49],[-657.0,295.0,11.15],[-649.2,256.0,11.81],[-627.1,222.9,12.48],[-594.0,200.8,13.14],[-555.0,193.0,13.8],[-465.0,175.0,14.3],[-375.0,115.0,14.7],[-290.0,44.0,14.95],[-235.0,12.0,15.0],[-185.0,5.8,15.0]],"paLot":{"xMin":-1020,"xMax":-740,"zMin":185,"zMax":305,"y":2.5},"spawn":[-920,194.0],"k5Branch":[[-190.0,-32.0,15.5],[-10.0,-36.0,18.0],[180.0,-82.0,21.5],[340.0,-170.0,24.0],[450.0,-350.0,23.0],[490.0,-620.0,20.0],[480.0,-950.0,18.0]],"eastExtend":[[2660.0,32.0,49.0],[2920.0,95.0,48.0],[3250.0,230.0,52.0],[3580.0,390.0,57.0],[3920.0,560.0,57.0],[4260.0,730.0,52.0],[4600.0,900.0,40.0]],"k3Branch":[[180.0,-1355.0,17.8],[-20.0,-1290.0,21.5],[-240.0,-1180.0,25.0],[-480.0,-1060.0,26.5],[-760.0,-980.0,24.0],[-1080.0,-940.0,21.0]]};
const baylineWorldGroup = new THREE.Group();
baylineWorldGroup.visible = false;
scene.add(baylineWorldGroup);
const baylineNodes = [];
const baylineRampNodes = [];
const baylineTrafficCars = [];
const baylineSameTrafficCars = [];
let baylineBuilt = false;
let baylineClosestIdx = 0;
let baylineActiveRamp = -1;
let baylineRampNodeIdx = 0;

