'use strict';
function syncCarVisuals(pose) {
  const p = pose || state;
  steerWheelSvg.style.transform = `rotate(${liveEvents.steerWheelDeg.toFixed(1)}deg)`;
  const brkEmissive = liveEvents.brakeLightOn ? 2.6 : (timeOfDay === 'night' ? 0.92 : timeOfDay === 'sunset' ? .53 : .12);
  if (jdmBrakeMat) jdmBrakeMat.emissiveIntensity = brkEmissive;
  if (keiBrakeMat) keiBrakeMat.emissiveIntensity = brkEmissive;
  if (r33BrakeMat) r33BrakeMat.emissiveIntensity = brkEmissive;
  if (streetBrakeMat) streetBrakeMat.emissiveIntensity = brkEmissive;
  if (typeof exhaustFlameMesh !== 'undefined') {
    if (liveEvents.bovPop || state.revLimiterActive) window.__flameUntil = performance.now() + 120;
    const flameOn = (window.__flameUntil || 0) > performance.now() && powerMode !== 'ultra';
    exhaustFlameMesh.visible = flameOn;
    if (flameOn) {
      const flScale = 0.7 + Math.random() * 0.7;
      exhaustFlameMesh.scale.set(0.85, flScale, 0.85);
      exhaustFlameMat.opacity = 0.65 + Math.random() * 0.35;
    }
  }
  if (liveEvents.impactStrength > 0.18) {
    emitSparks(p.x, p.y, p.z, Math.min(18, Math.round(liveEvents.impactStrength * 16)), state.vx, state.vz);
  }

  const bodyHeave = THREE.MathUtils.clamp(p.heave || 0, -0.030, 0.026);
  const rideOffsetM = THREE.MathUtils.clamp((liveSetup.rideHeightMm || 0) * 0.001, -0.055, 0.035);
  const wheelOffsetM = THREE.MathUtils.clamp((liveSetup.wheelOffsetMm || 0) * 0.001, -0.015, 0.045);
  const fCamRad = THREE.MathUtils.degToRad(liveSetup.frontCamberDeg ?? -2.2);
  const rCamRad = THREE.MathUtils.degToRad(liveSetup.rearCamberDeg ?? -1.6);
  const totalRoadPitch = (p.roadPitch || 0) + (p.groundOffPitch || 0);
  const totalRoadRoll = (p.roadRoll || 0) + (p.groundOffRoll || 0);
  const gOffArr = state.wheelGroundOffset;
  const gMeanOff = gOffArr ? 0.25 * ((gOffArr[0] || 0) + (gOffArr[1] || 0) + (gOffArr[2] || 0) + (gOffArr[3] || 0)) : 0;
  carRoot.position.set(p.x, p.y + gMeanOff, p.z);
  carRoot.rotation.y = p.yaw;
  chassisGroup.position.y = bodyHeave + rideOffsetM;
  chassisGroup.rotation.x = (p.pitch || 0) + totalRoadPitch;
  chassisGroup.rotation.z = (p.roll || 0) + totalRoadRoll;
  if (carContactShadowMesh) {
    carContactShadowMesh.position.y = 0.032;
    carContactShadowMesh.rotation.x = -Math.PI / 2 + totalRoadPitch;
    carContactShadowMesh.rotation.z = totalRoadRoll;
    const baseAo = timeOfDay === 'night' ? 0.62 : 0.88;
    carContactShadowMesh.material.opacity = THREE.MathUtils.clamp(baseAo - bodyHeave * 2.5, 0.40, 0.94);
  }

  const jwArr = [jdmWheels.fl, jdmWheels.fr, jdmWheels.rl, jdmWheels.rr];
  const kwArr = [keiWheels.fl, keiWheels.fr, keiWheels.rl, keiWheels.rr];
  const rwArr = [r33Wheels.fl, r33Wheels.fr, r33Wheels.rl, r33Wheels.rr];
  const cwArr = [cc0Wheels.fl, cc0Wheels.fr, cc0Wheels.rl, cc0Wheels.rr];
  const stArrs = [
    [hatchWheels.fl, hatchWheels.fr, hatchWheels.rl, hatchWheels.rr],
    [coupeWheels.fl, coupeWheels.fr, coupeWheels.rl, coupeWheels.rr],
    [crownWheels.fl, crownWheels.fr, crownWheels.rl, crownWheels.rr],
    [mitsuIWheels.fl, mitsuIWheels.fr, mitsuIWheels.rl, mitsuIWheels.rr],
    [wagonrWheels.fl, wagonrWheels.fr, wagonrWheels.rl, wagonrWheels.rr]
  ];
  const applyWheelSusp = (w, idx) => {
    if (w.userData.baseY === undefined) w.userData.baseY = w.position.y;
    if (w.userData.baseX === undefined) w.userData.baseX = w.position.x;
    const isLeft = w.userData.isLeft !== undefined ? w.userData.isLeft : (w.userData.baseX >= 0);
    w.position.x = w.userData.baseX + (isLeft ? wheelOffsetM : -wheelOffsetM);
    const camRad = idx < 2 ? fCamRad : rCamRad;
    if (w.userData.camberGroup) {
      w.userData.camberGroup.rotation.z = isLeft ? -camRad : camRad;
    }
    const gOff = state.wheelGroundOffset ? (state.wheelGroundOffset[idx] || 0) : 0;
    const planeOff = gMeanOff - w.position.z * (p.groundOffPitch || 0) + w.position.x * (p.groundOffRoll || 0);
    const residualOff = gOff - planeOff;
    const travel = THREE.MathUtils.clamp(-bodyHeave - rideOffsetM + residualOff + w.position.z * (p.pitch || 0) - w.position.x * (p.roll || 0), -0.16, 0.16);
    w.position.y = w.userData.baseY + travel;
  };
  for (let i = 0; i < 4; i++) {
    const isFront = i < 2;
    if (jwArr[i]) {
      if (isFront) jwArr[i].rotation.y = state.wheelSteer[i];
      jwArr[i].userData.spin.rotation.x = state.wheelSpin[i];
      applyWheelSusp(jwArr[i], i);
    }
    if (kwArr[i]) {
      if (isFront) kwArr[i].rotation.y = state.wheelSteer[i];
      kwArr[i].userData.spin.rotation.x = state.wheelSpin[i];
      applyWheelSusp(kwArr[i], i);
    }
    if (rwArr[i]) {
      if (isFront) rwArr[i].rotation.y = state.wheelSteer[i];
      rwArr[i].userData.spin.rotation.x = state.wheelSpin[i];
      applyWheelSusp(rwArr[i], i);
    }
    const bGlow = state.brakeTemp ? THREE.MathUtils.clamp((state.brakeTemp[i] - 310) / 520, 0, 1) : 0;
    for (let s = 0; s < stArrs.length; s++) {
      const sw = stArrs[s][i];
      if (sw) {
        if (isFront) sw.rotation.y = state.wheelSteer[i];
        sw.userData.spin.rotation.x = state.wheelSpin[i];
        applyWheelSusp(sw, i);
        if (sw.userData.rotorMat) {
          sw.userData.rotorMat.emissive.setRGB(1.0, 0.22 + 0.30 * bGlow, 0.02);
          sw.userData.rotorMat.emissiveIntensity = bGlow * 2.6;
        }
      }
    }
    [jwArr[i], rwArr[i]].forEach((wh) => {
      if (wh && wh.userData && wh.userData.rotorMat) {
        wh.userData.rotorMat.emissive.setRGB(1.0, 0.22 + 0.30 * bGlow, 0.02);
        wh.userData.rotorMat.emissiveIntensity = bGlow * 2.6;
      }
    });
    if (cwArr[i]) {
      if (isFront) cwArr[i].rotation.y = state.wheelSteer[i];
      if (cwArr[i].userData && cwArr[i].userData.spin) cwArr[i].userData.spin.rotation.x = state.wheelSpin[i]; else cwArr[i].rotation.x = state.wheelSpin[i];
      applyWheelSusp(cwArr[i], i);
    }
  }
}

// Cached DOM References & Telemetry State (decoupled from 240Hz physics loop!)
const UI = {
  fz:   ['fl', 'fr', 'rl', 'rr'].map(t => document.getElementById(`fz-${t}`)),
  grip: ['fl', 'fr', 'rl', 'rr'].map(t => document.getElementById(`grip-${t}`)),
  temp: ['fl', 'fr', 'rl', 'rr'].map(t => document.getElementById(`temp-${t}`)),
  speed: document.getElementById('hud-speed'),
  gear:  document.getElementById('hud-gear'),
  rpm:   document.getElementById('hud-rpm'),
  boost: document.getElementById('hud-boost'),
  tachoNeedle: document.getElementById('tacho-needle'),
  speedNeedle: document.getElementById('speed-needle'),
  driftBadge: document.getElementById('drift-badge'),
  driftPoints: document.getElementById('drift-points'),
  driftMult: document.getElementById('drift-mult'),
  driftAngle: document.getElementById('drift-angle-live'),
  scoreTotal: document.getElementById('score-total'),
  wallHitMsg: document.getElementById('wall-hit-msg'),
  scoreBest: document.getElementById('score-best'),
  dragPanel: document.getElementById('drag-panel'),
  dragDist: document.getElementById('drag-dist'),
  drag0100: document.getElementById('drag-0-100'),
  drag400: document.getElementById('drag-400'),
  drag1000: document.getElementById('drag-1000'),
  telSlip: document.getElementById('tel-slip'),
  telG: document.getElementById('tel-g'),
  telWt: document.getElementById('tel-wt'),
  tougeGutter: document.getElementById('touge-gutter'),
  tougeSector: document.getElementById('touge-sector'),
  tougeAlt: document.getElementById('touge-alt'),
  tougeGrade: document.getElementById('touge-grade'),
  tougeTime: document.getElementById('touge-time'),
  tougeBest: document.getElementById('touge-best'),
  tougeMinimap: document.getElementById('touge-minimap'),
  baylineSector: document.getElementById('bayline-sector'),
  baylineBest: document.getElementById('bayline-best'),
  baylineTime: document.getElementById('bayline-time'),
  customTime: document.getElementById('custom-time'),
  customBest: document.getElementById('custom-best'),
  circuitSector: document.getElementById('circuit-sector'),
  circuitLapTime: document.getElementById('circuit-lap-time'),
  circuitBestLap: document.getElementById('circuit-best-lap'),
  circuitMinimap: document.getElementById('circuit-minimap'),
  baylineMinimap: document.getElementById('bayline-minimap'),
  nringSector: document.getElementById('nring-sector'),
  nringKm: document.getElementById('nring-km'),
  nringAlt: document.getElementById('nring-alt'),
  nringGrade: document.getElementById('nring-grade'),
  nringTime: document.getElementById('nring-time'),
  nringBest: document.getElementById('nring-best'),
  nringLast: document.getElementById('nring-last'),
  nringBowl: document.getElementById('nring-bowl'),
  nringMinimap: document.getElementById('nring-minimap'),
  gt7RevTicks: document.getElementById('gt7-rev-ticks'),
  gt7TachoArc: document.getElementById('gt7-tacho-arc'),
  gt7SpeedArc: document.getElementById('gt7-speed-arc'),
  gt7BoostArc: document.getElementById('gt7-boost-arc'),
  gt7SteerDot: document.getElementById('gt7-steer-dot'),
  gt7BrkBar: document.getElementById('gt7-brk-bar'),
  gt7AbsBar: document.getElementById('gt7-abs-bar'),
  gt7ThrBar: document.getElementById('gt7-thr-bar'),
  gt7TcsBar: document.getElementById('gt7-tcs-bar'),
  gt7Odo: document.getElementById('gt7-odo'),
  gt7TireCompF: document.getElementById('gt7-tire-comp-f'),
  gt7TireCompR: document.getElementById('gt7-tire-comp-r'),
  gt7Tires: ['fl', 'fr', 'rl', 'rr'].map(tKey => document.getElementById(`gt7-tire-${tKey}`)),
  indAbs: document.getElementById('ind-abs'),
  indTcs: document.getElementById('ind-tcs'),
  indCsa: document.getElementById('ind-csa'),
  tunTelSpd: document.getElementById('tun-tel-spd'),
  hudWrongWay: document.getElementById('hud-wrong-way')
};

var telemetry = {
  Fz: [0, 0, 0, 0], FLon: [0, 0, 0, 0], FLat: [0, 0, 0, 0],
  alphaDeg: [0, 0, 0, 0], kappa: [0, 0, 0, 0], driveT: [0, 0, 0, 0],         lsdBiasTorque: [0, 0, 0, 0], peakForce: [0, 0, 0, 0],
  wheelFrictionPower: [0, 0, 0, 0], wheelSlipSpeed: [0, 0, 0, 0], totalWheelFrictionPower: 0,
  clutchState: 'LOCKED', clutchEngage: 1, clutchSlipOmega: 0, transRpm: 900, transmittedTorque: 0,
  manifoldPressureKpa: 38, exhaustEnergy: 0, exhaustTempC: 320, turboRpm: 12000, bovVentFlow: 0,
  fuelCut: false, engineLoad: 0,
  gripPct: [0, 0, 0, 0], engineTorque: 0, powerKw: 0, bodySlipDeg: 0,
  maxSlip: 0, avgSlipDeg: 0, frontPct: 50,
  speed: 0, kmh: 0, driftAngleDeg: 0, isDrifting: false,
  effThrottle: 0, throttle: 0, handBrake: 0, handBrakeRaw: false,
  isReversing: false, scoreDirty: false, steerText: '',
  tougeSector: '', tougeAlt: 0, tougeSlope: 0,
  circuitSector: '', circuitBestText: '',
  nringSector: '', nringAlt: 0, nringSlope: 0, nringKm: 0, nringInBowl: false, nringBestText: '', nringLastText: '',
  drag400Kmh: 0, drag1000Kmh: 0,
  lastSlowHudMs: 0, prevClass: {}
};

function setClassIfChanged(key, el, cls) {
  if (el && telemetry.prevClass[key] !== cls) {
    el.className = cls;
    telemetry.prevClass[key] = cls;
  }
}

let naviRangeMeters = 320;
const naviCanvasEl = document.getElementById('course-navi-canvas');
const naviNextTurnEl = document.getElementById('navi-next-turn');
const btnNaviZoomEl = document.getElementById('btn-navi-zoom');
if (btnNaviZoomEl) {
  btnNaviZoomEl.addEventListener('click', () => {
    naviRangeMeters = naviRangeMeters === 320 ? 520 : naviRangeMeters === 520 ? 200 : 320;
    btnNaviZoomEl.textContent = `${naviRangeMeters}m`;
  });
}
function updateCourseNavi() {
  if (!naviCanvasEl) return;
  const ctx = naviCanvasEl.getContext('2d');
  const W = naviCanvasEl.width, H = naviCanvasEl.height;
  const cx = W * 0.5, cy = H * 0.54;
  const scale = (W * 0.48) / (naviRangeMeters * 0.5);
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
  ctx.lineWidth = 1;
  for (const r of [W * 0.22, W * 0.42]) {
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  }

  const cosY = Math.cos(state.yaw);
  const sinY = Math.sin(state.yaw);
  const toNavi = (wx, wz) => {
    const dx = wx - state.x;
    const dz = wz - state.z;
    const right = -dx * cosY + dz * sinY;
    const fwd = dx * sinY + dz * cosY;
    return [cx + right * scale, cy - fwd * scale];
  };

  let nextTurnText = '--';
  if ((activeWorld === 'nring' && nringNodes.length > 0) ||
      (activeWorld === 'touge' && tougeNodes.length > 0) ||
      (activeWorld === 'corkscrew' && corkscrewNodes.length > 0) ||
      (activeWorld === 'circuit' && circuitNodes.length > 0) ||
      (activeWorld === 'shuto' && shutoNodes.length > 0) ||
      (activeWorld === 'custom' && customNodes.length > 0)) {
    let nodes = activeWorld === 'nring' ? nringNodes : activeWorld === 'touge' ? tougeNodes : activeWorld === 'corkscrew' ? corkscrewNodes : activeWorld === 'bayline' ? baylineNodes : activeWorld === 'shuto' ? shutoNodes : activeWorld === 'custom' ? customNodes : circuitNodes;
    let isLoop = activeWorld === 'custom' ? customClosed : (activeWorld !== 'touge' && activeWorld !== 'corkscrew');
    let curIdx = activeWorld === 'nring' ? nringClosestIdx : activeWorld === 'touge' ? tougeClosestIdx : activeWorld === 'corkscrew' ? corkscrewClosestIdx : activeWorld === 'bayline' ? baylineClosestIdx : activeWorld === 'shuto' ? shutoClosestIdx : activeWorld === 'custom' ? customClosestIdx : circuitClosestIdx;

    if (activeWorld === 'shuto' && typeof shutoRoadObj !== 'undefined' && shutoRoadObj && shutoRoadObj.nodes) {
      if (shutoQueryHint && shutoQueryHint.seg && shutoRoadObj.nodes[shutoQueryHint.seg] && shutoRoadObj.nodes[shutoQueryHint.seg].length > 0) {
        nodes = shutoRoadObj.nodes[shutoQueryHint.seg];
        curIdx = Math.max(0, Math.min(nodes.length - 1, shutoQueryHint.i || 0));
        isLoop = (shutoQueryHint.seg === 'main' || shutoQueryHint.seg === 'main_in' || shutoQueryHint.seg === 'oval_pa');
      }
    }

    // Draw Shuto secondary segments (Wangan + ウモウPA + PA apron box) underneath active route
    if (activeWorld === 'shuto' && typeof shutoRoadObj !== 'undefined' && shutoRoadObj && shutoRoadObj.nodes) {
      const drawSubSeg = (arr, col, wM, stepN) => {
        if (!arr || arr.length < 2) return;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = col;
        ctx.lineWidth = Math.max(6, wM * scale * 1.35);
        ctx.beginPath();
        let started = false;
        for (let k = 0; k < arr.length; k += stepN) {
          const [px, py] = toNavi(arr[k].x, arr[k].z);
          if (!started) { ctx.moveTo(px, py); started = true; }
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.restore();
      };
      const drawSubCulled = (arr, col, wM, stepN) => {
        if (!arr || arr.length < 2) return;
        ctx.save();
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.strokeStyle = col;
        ctx.lineWidth = Math.max(5.5, wM * scale * 1.3);
        ctx.beginPath();
        let penDown = false;
        for (let k = 0; k < arr.length; k += stepN) {
          const nd = arr[k];
          if (Math.abs(nd.x - state.x) > 1700 || Math.abs(nd.z - state.z) > 1700) { penDown = false; continue; }
          const [px, py] = toNavi(nd.x, nd.z);
          if (!penDown) { ctx.moveTo(px, py); penDown = true; } else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.restore();
      };
      if (nodes !== shutoNodes) drawSubCulled(shutoNodes, 'rgba(71, 85, 105, 0.72)', 11.5, 10);
      if (nodes !== shutoRoadObj.nodes.wangan) drawSubCulled(shutoRoadObj.nodes.wangan, 'rgba(56, 189, 248, 0.45)', 11.5, 10);
      ['main_in', 'wangan_in', 'east_out', 'east_in', 'yokohane_out', 'yokohane_in', 'c1_link_out', 'c1_link_in', 'oval_pa', 'oval_r_oi', 'oval_r_oo', 'oval_r_ii', 'oval_r_io'].forEach(sid => {
        const sArr = shutoRoadObj.nodes[sid];
        if (!sArr || nodes === sArr) return;
        const col = sid === 'oval_pa' ? 'rgba(34, 197, 94, 0.7)' : (sid.indexOf('c1_link') === 0 ? 'rgba(250, 204, 21, 0.5)' : 'rgba(56, 189, 248, 0.42)');
        drawSubCulled(sArr, col, sid.indexOf('c1_link') === 0 ? 8.5 : 11.5, sid === 'oval_pa' ? 4 : 10);
      });
      if (SHUTO_MAP._ovalPa) {
        const op = SHUTO_MAP._ovalPa;
        if (Math.abs(op.cx - state.x) < 1700 && Math.abs(op.cz - state.z) < 1700) {
          const [opx, opy] = toNavi(op.cx, op.cz);
          ctx.save(); ctx.fillStyle = '#4ade80'; ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('P 海上PA', opx, opy + 3);
          ctx.restore();
        }
      }
      if (shutoRoadObj.nodes.pa && shutoRoadObj.nodes.pa.length > 210) {
        if (nodes !== shutoRoadObj.nodes.pa) drawSubSeg(shutoRoadObj.nodes.pa, 'rgba(34, 197, 94, 0.55)', 10.0, 3);
        const paC = shutoRoadObj.nodes.pa[210];
        const [pax, pay] = toNavi(paC.x, paC.z);
        if (pax > -30 && pax < W + 30 && pay > -30 && pay < H + 30) {
          ctx.save();
          ctx.translate(pax, pay);
          const paYawRel = Math.atan2(paC.tx, paC.tz) - state.yaw;
          ctx.rotate(-paYawRel);
          const bw = Math.max(12, 42 * scale * 1.15);
          const bh = Math.max(24, 150 * scale * 1.1);
          ctx.fillStyle = 'rgba(34, 197, 94, 0.25)';
          ctx.strokeStyle = 'rgba(74, 222, 128, 0.85)';
          ctx.lineWidth = 1.4;
          ctx.fillRect(-bw * 0.5, -bh * 0.5, bw, bh);
          ctx.strokeRect(-bw * 0.5, -bh * 0.5, bw, bh);
          ctx.restore();
          ctx.save();
          ctx.fillStyle = '#4ade80';
          ctx.font = 'bold 9px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('P ウモウPA', pax, pay - 8);
          ctx.restore();
        }
      }
    }

    const N = nodes.length;
    const step = activeWorld === 'nring' ? 2 : 1;
    const span = activeWorld === 'nring' ? 190 : activeWorld === 'touge' ? 90 : 140;

    const pts = [];
    for (let off = -Math.floor(span * 0.45); off <= span; off += step) {
      let idx = curIdx + off;
      if (isLoop) idx = ((idx % N) + N) % N;
      else if (idx < 0 || idx >= N) continue;
      const nd = nodes[idx];
      const [px, py] = toNavi(nd.x, nd.z);
      pts.push({ px, py, nd });
    }
    if (pts.length > 1) {
      const roadPx = Math.max(9.0, (pts[0].nd.w || 12) * scale * 1.45);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.92)';
      ctx.lineWidth = roadPx + 3.0;
      ctx.beginPath();
      pts.forEach((p, idx) => idx === 0 ? ctx.moveTo(p.px, p.py) : ctx.lineTo(p.px, p.py));
      ctx.stroke();

      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = roadPx;
      ctx.beginPath();
      pts.forEach((p, idx) => idx === 0 ? ctx.moveTo(p.px, p.py) : ctx.lineTo(p.px, p.py));
      ctx.stroke();

      ctx.strokeStyle = activeWorld === 'nring' ? 'rgba(74, 222, 128, 0.78)' : 'rgba(249, 115, 22, 0.85)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      pts.forEach((p, idx) => idx === 0 ? ctx.moveTo(p.px, p.py) : ctx.lineTo(p.px, p.py));
      ctx.stroke();

      let maxKap = 0, maxKapDist = 0, maxKapSign = 0;
      let accDist = 0;
      let prevNd = nodes[curIdx];
      for (let off = 1; off <= 120; off++) {
        let idx = curIdx + off;
        if (isLoop) idx = ((idx % N) + N) % N;
        else if (idx >= N) break;
        const nd = nodes[idx];
        accDist += Math.hypot(nd.x - prevNd.x, nd.z - prevNd.z);
        prevNd = nd;
        if (accDist > 260) break;
        if (accDist >= 4) {
          const k = nd.kap || 0;
          if (Math.abs(k) > maxKap) {
            maxKap = Math.abs(k);
            maxKapSign = Math.sign(k);
            maxKapDist = Math.round(accDist);
          }
        }
      }
      let jctGuide = null;
      if (activeWorld === 'shuto' && typeof SHUTO_MAP !== 'undefined' && SHUTO_MAP._jctGraph) {
        const curSegId = (shutoQueryHint && shutoQueryHint.seg) || 'main';
        const exits = SHUTO_MAP._jctGraph.exits[curSegId] || [];
        let bestJctDist = 9999;
        for (const ex of exits) {
          let dNodes = ex.idx - curIdx;
          if (isLoop && dNodes < 0) dNodes += N;
          if (dNodes >= 0 && dNodes <= 420) {
            const ndTarget = nodes[ex.idx % N];
            const dReal = (ndTarget && nodes[curIdx] && ndTarget.dist !== undefined && nodes[curIdx].dist !== undefined && ex.idx >= curIdx)
              ? Math.round(ndTarget.dist - nodes[curIdx].dist)
              : Math.round(dNodes * 2.0);
            if (dReal >= 0 && dReal <= 800 && dReal < bestJctDist) {
              bestJctDist = dReal;
              jctGuide = { label: ex.label, dist: dReal, lane: ex.side < 0 ? '左車線' : '右車線' };
            }
          }
        }
        if (!jctGuide && !isLoop && SHUTO_MAP._jctGraph.merges[curSegId]) {
          const mg = SHUTO_MAP._jctGraph.merges[curSegId];
          const remM = Math.max(0, Math.round((N - 1 - curIdx) * 2.0));
          if (remM <= 650) jctGuide = { label: `${mg.label}合流`, dist: remM, lane: mg.side < 0 ? '左合流' : '右合流' };
        }
      }
      if (jctGuide && (jctGuide.dist <= 550 || maxKap <= 0.011)) {
        nextTurnText = `${jctGuide.label} ${jctGuide.dist}m｜${jctGuide.lane}`;
      } else if (maxKap > 0.011) {
        const arrow = maxKapSign > 0 ? '↰' : '↱';
        nextTurnText = `${arrow} ${maxKapDist}m`;
      } else {
        nextTurnText = '↑ STR';
      }
    }
  } else if (typeof arenaObstacles !== 'undefined' && arenaObstacles.length > 0) {
    ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
    for (const ob of arenaObstacles) {
      const [px, py] = toNavi(ob.x, ob.z);
      if (px < -10 || px > W + 10 || py < -10 || py > H + 10) continue;
      ctx.fillRect(px - 2.5, py - 2.5, 5, 5);
    }
    nextTurnText = 'YARD';
  }
  if (naviNextTurnEl) naviNextTurnEl.textContent = nextTurnText;

  // Multiplayer Room Players on Navi (using mpState.remotes)
  if (typeof mpState !== 'undefined' && mpState.active && mpState.players && mpState.remotes) {
    const maxR = W * 0.44;
    mpState.players.forEach((pl, pid) => {
      if (pid === mpState.myId) return;
      const rem = mpState.remotes.get(pid);
      if (!rem || !Number.isFinite(rem.x) || !Number.isFinite(rem.z)) return;
      let [px, py] = toNavi(rem.x, rem.z);
      const dx = px - cx, dy = py - cy;
      const distPx = Math.hypot(dx, dy);
      let clamped = false;
      if (distPx > maxR) {
        px = cx + (dx / distPx) * maxR;
        py = cy + (dy / distPx) * maxR;
        clamped = true;
      }
      const col = MP_SLOT_COLORS[(pl.slot || 0) % MP_SLOT_COLORS.length];
      ctx.save();
      ctx.beginPath();
      ctx.arc(px, py, clamped ? 3.5 : 4.2, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = '#0f172a';
      ctx.stroke();
      ctx.fillStyle = 'rgba(248,250,252,0.92)';
      ctx.font = 'bold 8px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(pl.name || ('P' + ((pl.slot || 0) + 1))).slice(0, 4), px, py - 6);
      ctx.restore();
    });
  }

  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#f97316';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, -7.5);
  ctx.lineTo(5.2, 5.5);
  ctx.lineTo(0, 2.8);
  ctx.lineTo(-5.2, 5.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

// ============================================================
// NÜRBURGRING SMART RIVAL AI (Zero-Clip Spline + TTC Overtake)
// ============================================================
