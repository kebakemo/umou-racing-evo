'use strict';
function resetCar() {
  spatialWarpPending = true;
  if (typeof mpState !== 'undefined' && mpState.active) {
    mpState.spawnGhostUntil = performance.now() + 2600;
    mpState.pendingWarpFlag = true;
    mpState.pendingHostWarpFlag = true;
  }
  if (activeWorld === 'circuit') { warpToDriftCircuit(); return; }
  if (activeWorld === 'touge') { warpToTouge(); return; }
  if (activeWorld === 'corkscrew') { warpToCorkscrew(); return; }
  if (activeWorld === 'bayline') { warpToBayline(); return; }
  if (activeWorld === 'shuto') { warpToShuto(); return; }
  if (activeWorld === 'nring') {
    if (nringRaceMode) { startNringRace(nringAiCount); return; }
    warpToNring(); return;
  }
  if (activeWorld === 'custom') { warpToCustom(); return; }
  resetDynamicState();
  state.x = 0; state.y = 0; state.z = 12;
  state.vx = 0; state.vz = 0;
  state.yaw = 0; state.yawRate = 0;
  state.steerAngle = 0;
  state.wheelOmega = [0, 0, 0, 0];
  state.wheelLatForce = [0, 0, 0, 0]; state.wheelLonForce = [0, 0, 0, 0];
  state.axLocal = 0; state.azLocal = 0;
  state.pitch = 0; state.pitchVel = 0;
  state.roll = 0; state.rollVel = 0;
  state.heave = 0; state.heaveVel = 0; state.heaveFzDelta = 0; state.prevRoadY = state.y; state.prevRoadVy = 0; state.prevRoadYValid = false; state.smoothRoadVyInit = false;
  state.airborne = false; state.vy = 0; state.physY = state.y; state.contactScale = 1.0;
  state.wheelSurfaceMu = [1, 1, 1, 1]; state.wheelGroundOffset = [0, 0, 0, 0]; state.wheelOnKerb = [false, false, false, false]; state.wheelOnGrass = [false, false, false, false];
  state.trackBank = 0; state.roadPitch = 0; state.roadRoll = 0; state.groundOffPitch = 0; state.groundOffRoll = 0; state.ebrakePressure = 0; state.clutchBlend = 1; state.frontAlignTorque = 0;
  state.rpm = CAR_PARAMS.idleRpm; state.turboRpm = CAR_PARAMS.maxTurboRpm > 0 ? 12000 : 0; state.manifoldPressureKpa = 38; state.exhaustTempC = 320; state.bovVentFlow = 0; state.boost = -0.62; state.clutchState = 'LOCKED'; state.isReverseGear = false; state.absActive = [false, false, false, false]; state.tcsFactor = 1.0;
  state.revCutTimer = 0; state.revLimiterActive = false; state.pedalPos = 0; state.manifoldThrottle = 0; state.shiftTimer = 0; state.shiftDir = 0; state.downshiftTargetRpm = 0; state.atCooldown = 0; state.displaySpeedKmh = 0; state.dragLoopKm = 0; state.dragRunning = false; state.gear = 1;
  state.wheelSpin = [0, 0, 0, 0]; state.wheelSteer = [0, 0, 0, 0];
  state.currentCombo = 0; state.comboMult = 1.0; state.driftTimer = 0;
}
document.getElementById('btn-reset').addEventListener('click', resetCar);

// Wheel positions in car local coords: (+X = left, +Z = forward)
const WHEEL_OFFSETS = [
  { x:  CAR_PARAMS.trackWidth / 2, z:  CAR_PARAMS.lf, isFront: true,  isLeft: true },  // FL
  { x: -CAR_PARAMS.trackWidth / 2, z:  CAR_PARAMS.lf, isFront: true,  isLeft: false }, // FR
  { x:  CAR_PARAMS.trackWidth / 2, z: -CAR_PARAMS.lr, isFront: false, isLeft: true },  // RL
  { x: -CAR_PARAMS.trackWidth / 2, z: -CAR_PARAMS.lr, isFront: false, isLeft: false }  // RR
];

const camPos = new THREE.Vector3(0, 4, 4);
const camLook = new THREE.Vector3(0, 1, 12);
const _camDesiredPos = new THREE.Vector3();
const _camDesiredLook = new THREE.Vector3();
const _droneRawPos = new THREE.Vector3();
const _droneDesLook = new THREE.Vector3();
const _droneFwd = new THREE.Vector3();
const _droneRight = new THREE.Vector3();
const _worldUpVec = new THREE.Vector3(0, 1, 0);

const selectTireEl = document.getElementById('select-tire');
const selectDriveEl = document.getElementById('select-drive');
const liveSettings = {
  tireCompound: selectTireEl ? selectTireEl.value : 'drift',
  drivetrain: selectDriveEl ? selectDriveEl.value : 'awd',
  setup: liveSetup
};
let userManualTire = false;
if (selectTireEl) selectTireEl.addEventListener('change', () => { userManualTire = true; liveSettings.tireCompound = selectTireEl.value; });
if (selectDriveEl) selectDriveEl.addEventListener('change', () => { liveSettings.drivetrain = selectDriveEl.value; });
let setupCacheVersion = 1;
if (selectCarEl) selectCarEl.addEventListener('change', () => {
  const v = selectCarEl.value;
  cc0Group.visible = (v === 'cc0' && cc0Loaded);
  jdmGroup.visible = (v === 'jdm') || (v === 'cc0' && !cc0Loaded);
  r33Group.visible = (v === 'r33');
  keiGroup.visible = (v === 'kei');
  hatchGroup.visible = (v === 'hatch');
  coupeGroup.visible = (v === 'coupe');
  crownGroup.visible = (v === 'crown');
  mitsuIGroup.visible = (v === 'mitsu_i' || v === 'mitsu_i_cup');
  mitsuICupAeroGroup.visible = (v === 'mitsu_i_cup');
  wagonrGroup.visible = (v === 'wagonr_custom');

  if (typeof syncCarRigOffsets === 'function') syncCarRigOffsets(v);
  const spec = CAR_ENGINE_SPECS[v] || CAR_ENGINE_SPECS.jdm;
  Object.assign(CAR_PARAMS, spec, { gearRatios: spec.gearRatios.slice() });
  CAR_PARAMS.gearMaxSpeeds = computeTheoreticalGearMaxSpeeds(CAR_PARAMS);

  if (selectDriveEl) {
    if (v === 'r33' || v === 'wagonr_custom') selectDriveEl.value = 'awd';
    else if (v === 'hatch') selectDriveEl.value = 'fwd';
    else if (v === 'jdm' || v === 'cc0' || v === 'kei' || v === 'coupe' || v === 'crown' || v === 'mitsu_i' || v === 'mitsu_i_cup') selectDriveEl.value = 'rwd';
    liveSettings.drivetrain = selectDriveEl.value;
  }

  if (modelStatusEl) {
    modelStatusEl.textContent = (v === 'cc0' && cc0Loaded) ? 'Sports Concept' : spec.statusText;
  }
  WHEEL_OFFSETS[0].x =  CAR_PARAMS.trackWidth / 2; WHEEL_OFFSETS[0].z =  CAR_PARAMS.lf;
  WHEEL_OFFSETS[1].x = -CAR_PARAMS.trackWidth / 2; WHEEL_OFFSETS[1].z =  CAR_PARAMS.lf;
  WHEEL_OFFSETS[2].x =  CAR_PARAMS.trackWidth / 2; WHEEL_OFFSETS[2].z = -CAR_PARAMS.lr;
  WHEEL_OFFSETS[3].x = -CAR_PARAMS.trackWidth / 2; WHEEL_OFFSETS[3].z = -CAR_PARAMS.lr;

  resetLiveSetupForCar(true);
  setupCacheVersion++;
  if (!menuActive && typeof activeWorld !== 'undefined') syncWorldVisibilityAndPanels(activeWorld);
  const drwEl = document.getElementById('tuning-drawer');
  if (drwEl && !drwEl.classList.contains('hidden')) renderTuningDrawer();
});
if (selectCarEl) selectCarEl.dispatchEvent(new Event('change'));

const _pRawFz = new Float64Array(4);
const _pFz = new Float64Array(4);
const _pDriveW = new Float64Array(4);
const _pWWFree = new Float64Array(4);
const _pIWheel = new Float64Array(4);
const _pWheelSpins = new Float64Array(4);
const _pLsdBiasTorque = new Float64Array(4);
const _pCollideCircles = [{ off: 0, r: 0 }, { off: 0, r: 0 }, { off: 0, r: 0 }];
const _pSatAxesX = new Float64Array(4);
const _pSatAxesZ = new Float64Array(4);
