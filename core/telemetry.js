'use strict';
const FIXED_DT = 1 / 240;
const MAX_STEPS_PER_FRAME = 24;
let physicsAcc = 0;
let lastTime = 0;
let shadowFrameParity = 0;
let wrongWayStreak = 0;
let wallHitUntilMs = 0;
let wallHitLostPts = 0;
let padPendingImpact = 0;
// ============================================================
// ULTRA-DETAILED TELEMETRY & EVENT RECORDER (Start/Stop/Copy)
// ============================================================
let logRecording = false;
let logStartMs = 0;
let logHeader = '';
let logSamples = [];
let logSkipCnt = 0;
let logEvents = [];
let logStats = null;
let logPrevState = { gear: 1, rev: false, wallT: 0, kerb: 0, grass: 0, abs: 0, spin: false, unload: false };

const btnLogRec = document.getElementById('btn-log-rec');
const logRecDot = document.getElementById('log-rec-dot');
const logRecLabel = document.getElementById('log-rec-label');
const btnLogCopy = document.getElementById('btn-log-copy');
const logCopyModal = document.getElementById('log-copy-modal');
const logCopyTA = document.getElementById('log-copy-textarea');
const logCopyStatus = document.getElementById('log-copy-status');

function updateLogButtonsUI() {
  if (logRecLabel) {
    if (logRecording) {
      const sec = ((performance.now() - logStartMs) / 1000).toFixed(1);
      logRecLabel.textContent = `STOP ${sec}s (${logSamples.length})`;
    } else {
      logRecLabel.textContent = 'REC';
    }
  }
  if (logRecDot) {
    logRecDot.className = logRecording
      ? 'w-2 h-2 rounded-sm bg-rose-500 animate-pulse'
      : 'w-2 h-2 rounded-full bg-rose-500';
  }
  if (btnLogRec) {
    btnLogRec.classList.toggle('border-rose-500/80', logRecording);
    btnLogRec.classList.toggle('text-rose-300', logRecording);
  }
  if (btnLogCopy) {
    const hasData = !logRecording && logSamples.length > 0;
    btnLogCopy.classList.toggle('hidden', !hasData);
    if (hasData) btnLogCopy.textContent = `COPY (${logSamples.length})`;
  }
}

function startTelemetryLog() {
  logRecording = true;
  logStartMs = performance.now();
  logSamples = [];
  logEvents = [];
  logStats = { maxKmh: 0, maxLatG: 0, maxBrakeG: 0, maxYawRate: 0, maxSlipDeg: 0, minContactScale: 99, wallHits: 0 };
  logPrevState = { gear: state.gear, rev: !!state.isReverseGear, wallT: wallHitUntilMs, kerb: 0, grass: 0, abs: 0, spin: false, unload: false };
  const s = liveSettings.setup || REAL_SETUP_DEFAULTS;
  logHeader = [
    `# UMOU Racing ULTRA-DETAILED TELEMETRY LOG`,
    `timestamp=${new Date().toISOString()}`,
    `world=${activeWorld} | mode=${activeGameMode} | car=${selectCarEl ? selectCarEl.value : 'r33'} | drive=${liveSettings.drivetrain} | tire=${liveSettings.tireCompound} | trans=${manualTrans ? 'MT' : 'AT'}`,
    `assists: CSA=${document.getElementById('range-assist')?.value || 50}% | ABS=${absEnabled} | TCS=${tcsEnabled} | SpeedSteer=${speedSteerEnabled} | LSD=${document.getElementById('range-lsd')?.value || 80}% | GearPreset=${document.getElementById('range-gear-preset')?.value || 5}`,
    `setup: physicsMode=${s.physicsMode} | awdBase=${s.awdFrontBiasBase} | awdGain=${s.awdTransferGain} | fToe=${s.frontToeDeg} | rToe=${s.rearToeDeg} | fCam=${s.frontCamberDeg} | rCam=${s.rearCamberDeg} | rideMm=${s.rideHeightMm} | arbF=${s.arbFrontPct}% | spr=${s.frontSpringNmm}/${s.rearSpringNmm}`
  ].join('\n');
  updateLogButtonsUI();
}

function stopTelemetryLog() {
  logRecording = false;
  updateLogButtonsUI();
}

function buildTelemetryLogText() {
  const durSec = logSamples.length > 0 ? ((performance.now() - logStartMs) / 1000).toFixed(2) : '0.00';
  const stSummary = logStats || { maxKmh: 0, maxLatG: 0, maxBrakeG: 0, maxYawRate: 0, maxSlipDeg: 0, minContactScale: 1, wallHits: 0 };
  const summary = [
    `[SUMMARY]`,
    `samples=${logSamples.length} | events=${logEvents.length} | maxKmh=${stSummary.maxKmh.toFixed(1)} | maxLatG=${stSummary.maxLatG.toFixed(2)} | maxBrakeG=${stSummary.maxBrakeG.toFixed(2)} | maxYawRate=${stSummary.maxYawRate.toFixed(2)} | maxSlipDeg=${stSummary.maxSlipDeg.toFixed(1)} | minContactScale=${stSummary.minContactScale.toFixed(3)} | wallHits=${stSummary.wallHits}`
  ].join('\n');
  const evBlock = `[EVENTS]\n` + (logEvents.length > 0 ? logEvents.join('\n') : '(none)');
  const cols = [
    't_s','dt_ms','world','sector','km','kmh','vFwd','vLat','yawDeg','yawRate','bodySlipDeg',
    'pitchDeg','rollDeg','heaveMm','physY','groundY','contactScale','slopePct','bankDeg',
    'inUp','inDn','inL','inR','joySteer','pedal','brakePedal','ebrake','steerWhlDeg','tireDeg',
    'gear','rpm','boostBar','clutch','awdF','axG','azG','tcsFac',
    'Fz_FL','Fz_FR','Fz_RL','Fz_RR',
    'aDeg_FL','aDeg_FR','aDeg_RL','aDeg_RR',
    'kap_FL','kap_FR','kap_RL','kap_RR',
    'FLat_FL','FLat_FR','FLat_RL','FLat_RR',
    'FLon_FL','FLon_FR','FLon_RL','FLon_RR',
    'temp_FL','temp_FR','temp_RL','temp_RR',
    'mu_FL','mu_FR','mu_RL','mu_RR',
    'absMask','kerbMask','grassMask','posX','posZ','shutoSeg','shutoIdx','shutoLat','shutoWall'
  ].join('\t');
  return `${logHeader}\n\n${summary}\n\n${evBlock}\n\n[SAMPLES_TSV]\n${cols}\n${logSamples.join('\n')}`;
}

function recordTelemetryLogFrame(nowMs, realDt) {
  if (!logRecording) return;
  if (logSamples.length >= 18000) { stopTelemetryLog(); return; }
  const tSec = ((nowMs - logStartMs) / 1000).toFixed(3);
  const sinY = Math.sin(state.yaw), cosY = Math.cos(state.yaw);
  const vFwd = state.vx * sinY + state.vz * cosY;
  const vLat = state.vx * cosY - state.vz * sinY;
  const spd = Math.hypot(vFwd, vLat);
  const kmh = spd * 3.6;
  const bodySlipDeg = spd > 1.5 ? (Math.atan2(-vLat, Math.max(1.5, Math.abs(vFwd))) * 180 / Math.PI) : 0;
  const axG = (state.axLocal || 0) / 9.81;
  const azG = (state.azLocal || 0) / 9.81;
  const absB = Math.abs(bodySlipDeg);

  if (kmh > logStats.maxKmh) logStats.maxKmh = kmh;
  if (Math.abs(axG) > logStats.maxLatG) logStats.maxLatG = Math.abs(axG);
  if (-azG > logStats.maxBrakeG) logStats.maxBrakeG = -azG;
  if (Math.abs(state.yawRate) > logStats.maxYawRate) logStats.maxYawRate = Math.abs(state.yawRate);
  if (absB > logStats.maxSlipDeg) logStats.maxSlipDeg = absB;
  const cs = state.contactScale !== undefined ? state.contactScale : 1.0;
  if (cs < logStats.minContactScale) logStats.minContactScale = cs;

  // Discrete events
  const kerbM = (state.wheelOnKerb ? ((state.wheelOnKerb[0]?1:0)|(state.wheelOnKerb[1]?2:0)|(state.wheelOnKerb[2]?4:0)|(state.wheelOnKerb[3]?8:0)) : 0);
  const grassM = (state.wheelOnGrass ? ((state.wheelOnGrass[0]?1:0)|(state.wheelOnGrass[1]?2:0)|(state.wheelOnGrass[2]?4:0)|(state.wheelOnGrass[3]?8:0)) : 0);
  const absM = (state.absActive ? ((state.absActive[0]?1:0)|(state.absActive[1]?2:0)|(state.absActive[2]?4:0)|(state.absActive[3]?8:0)) : 0);

  if (state.gear !== logPrevState.gear || !!state.isReverseGear !== logPrevState.rev) {
    logEvents.push(`${tSec}s	SHIFT	${logPrevState.rev?'R':logPrevState.gear} -> ${state.isReverseGear?'R':state.gear}	kmh=${kmh.toFixed(1)}	rpm=${Math.round(state.rpm)}`);
    logPrevState.gear = state.gear; logPrevState.rev = !!state.isReverseGear;
  }
  if (liveEvents.colHitTag && liveEvents.colHitTag !== logPrevState.colTag) {
    logEvents.push(`${tSec}s\tCOL_HIT\t${liveEvents.colHitTag}\tkmh=${kmh.toFixed(1)}\tpos=(${state.x.toFixed(2)},${state.z.toFixed(2)})`);
  }
  logPrevState.colTag = liveEvents.colHitTag || '';
  if (wallHitUntilMs > logPrevState.wallT) {
    logStats.wallHits++;
    logEvents.push(`${tSec}s	WALL_HIT	kmh=${kmh.toFixed(1)}	slip=${bodySlipDeg.toFixed(1)}deg	sector=${telemetry.nringSector || activeWorld}`);
    logPrevState.wallT = wallHitUntilMs;
  }
  if (kerbM !== logPrevState.kerb) {
    logEvents.push(`${tSec}s	KERB	mask=${kerbM}	kmh=${kmh.toFixed(1)}`);
    logPrevState.kerb = kerbM;
  }
  if (grassM !== logPrevState.grass) {
    logEvents.push(`${tSec}s	GRASS	mask=${grassM}	kmh=${kmh.toFixed(1)}`);
    logPrevState.grass = grassM;
  }
  if (absM !== logPrevState.abs) {
    logEvents.push(`${tSec}s	ABS	mask=${absM}	kmh=${kmh.toFixed(1)}`);
    logPrevState.abs = absM;
  }
  if (absB > 25 && !logPrevState.spin) {
    logEvents.push(`${tSec}s	HIGH_SLIP	slip=${bodySlipDeg.toFixed(1)}deg	kmh=${kmh.toFixed(1)}	yawRate=${state.yawRate.toFixed(2)}`);
    logPrevState.spin = true;
  } else if (absB < 12) {
    logPrevState.spin = false;
  }
  if (cs < 0.5 && !logPrevState.unload) {
    logEvents.push(`${tSec}s	UNLOAD	contactScale=${cs.toFixed(3)}	kmh=${kmh.toFixed(1)}`);
    logPrevState.unload = true;
  } else if (cs > 0.75) {
    logPrevState.unload = false;
  }

  const sector = activeWorld === 'nring' ? (telemetry.nringSector || '-') : (activeWorld === 'touge' ? (telemetry.tougeSector || '-') : (activeWorld === 'circuit' ? (telemetry.circuitSector || '-') : activeWorld));
  const km = activeWorld === 'nring' ? (telemetry.nringKm || 0).toFixed(3) : '0.000';
  const rad2deg = 180 / Math.PI;
  const Fz = telemetry.Fz, aD = telemetry.alphaDeg, kap = telemetry.kappa, fL = telemetry.FLat, fN = telemetry.FLon, tp = state.tireTemp, mu = state.wheelSurfaceMu;
  const row = [
    tSec, (realDt * 1000).toFixed(1), activeWorld, sector, km,
    kmh.toFixed(1), vFwd.toFixed(2), vLat.toFixed(2), (state.yaw * rad2deg).toFixed(1), state.yawRate.toFixed(3), bodySlipDeg.toFixed(1),
    ((state.pitch || 0) * rad2deg).toFixed(2), ((state.roll || 0) * rad2deg).toFixed(2), ((state.heave || 0) * 1000).toFixed(1),
    (state.physY !== undefined ? state.physY : state.y).toFixed(3), state.y.toFixed(3), cs.toFixed(3),
    ((state.roadSlopeSin || 0) * 100).toFixed(2), ((state.trackBank || 0) * rad2deg).toFixed(2),
    keys.up?1:0, keys.down?1:0, keys.left?1:0, keys.right?1:0, (typeof joySteerVal !== 'undefined' ? joySteerVal : 0).toFixed(2),
    (state.pedalPos || 0).toFixed(2), (state.brakePedalPos || 0).toFixed(2), (state.ebrakePressure || 0).toFixed(2),
    Math.round(-(state.steerAngle / CAR_PARAMS.maxSteer) * 450), (state.steerAngle * rad2deg).toFixed(2),
    state.isReverseGear ? 'R' : state.gear, Math.round(state.rpm), (state.boost || 0).toFixed(2),
    telemetry.clutchState || 'LOCKED', (state.awdFrontShare !== undefined ? state.awdFrontShare : 0.42).toFixed(2),
    axG.toFixed(2), azG.toFixed(2), (state.tcsFactor !== undefined ? state.tcsFactor : 1).toFixed(2),
    Math.round(Fz[0]), Math.round(Fz[1]), Math.round(Fz[2]), Math.round(Fz[3]),
    aD[0].toFixed(1), aD[1].toFixed(1), aD[2].toFixed(1), aD[3].toFixed(1),
    kap[0].toFixed(3), kap[1].toFixed(3), kap[2].toFixed(3), kap[3].toFixed(3),
    Math.round(fL[0]), Math.round(fL[1]), Math.round(fL[2]), Math.round(fL[3]),
    Math.round(fN[0]), Math.round(fN[1]), Math.round(fN[2]), Math.round(fN[3]),
    Math.round(tp[0]), Math.round(tp[1]), Math.round(tp[2]), Math.round(tp[3]),
    mu[0].toFixed(2), mu[1].toFixed(2), mu[2].toFixed(2), mu[3].toFixed(2),
    absM, kerbM, grassM,
    state.x.toFixed(2), state.z.toFixed(2),
    (typeof shutoQueryHint !== 'undefined' && shutoQueryHint) ? shutoQueryHint.seg : '-',
    (typeof shutoQueryHint !== 'undefined' && shutoQueryHint) ? shutoQueryHint.i : -1,
    (typeof shutoQueryHint !== 'undefined' && shutoQueryHint && shutoQueryHint.lat !== undefined) ? shutoQueryHint.lat.toFixed(2) : '0',
    (typeof shutoQueryHint !== 'undefined' && shutoQueryHint) ? (shutoQueryHint.wallOn ? 1 : 0) : 0
  ].join('\t');
  if ((logSamples.length === 0) || ((logSkipCnt = (logSkipCnt || 0) + 1) % 4 === 0)) logSamples.push(row);
  if ((logSamples.length & 7) === 0) updateLogButtonsUI();
}

if (btnLogRec) {
  btnLogRec.addEventListener('click', () => {
    if (logRecording) stopTelemetryLog();
    else startTelemetryLog();
  });
}
if (btnLogCopy) {
  btnLogCopy.addEventListener('click', async () => {
    const txt = buildTelemetryLogText();
    let copied = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(txt);
        copied = true;
      }
    } catch (_) {}
    if (copied) {
      btnLogCopy.textContent = 'COPIED!';
      setTimeout(updateLogButtonsUI, 1400);
    } else if (logCopyModal && logCopyTA) {
      logCopyTA.value = txt;
      logCopyModal.classList.remove('hidden');
      logCopyTA.focus();
      logCopyTA.select();
      if (logCopyStatus) logCopyStatus.textContent = `${logSamples.length}サンプル / ${txt.length}文字`;
    }
  });
}
document.getElementById('btn-log-modal-close')?.addEventListener('click', () => logCopyModal?.classList.add('hidden'));
document.getElementById('btn-log-modal-copy')?.addEventListener('click', () => {
  if (!logCopyTA) return;
  logCopyTA.focus();
  logCopyTA.select();
  try { document.execCommand('copy'); if (logCopyStatus) logCopyStatus.textContent = 'コピーしました！'; } catch (_) {}
});

// powerMode declared earlier at renderer init
