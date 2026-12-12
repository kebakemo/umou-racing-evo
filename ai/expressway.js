'use strict';
function stepShutoTraffic(dt) {
  if (!shutoBuilt || shutoNodes.length === 0) return;
  const pool = shutoWorldGroup.userData.trafficPool;
  if (!pool) return;
  if (typeof activeGameMode !== 'undefined' && activeGameMode === 'timeattack') {
    resetTrafficVisualPools(shutoWorldGroup);
    return;
  }
  const proxies = ensureTrafficProxyPool(shutoWorldGroup, 40);
  const N = shutoNodes.length;
  const wNodes = shutoRoadObj.nodes.wangan || [];
  const Nw = wNodes.length;
  const mPerNode = 12000 / N;
  const stepPerM = N / 12000;
  const isNight = (timeOfDay === 'night');
  repairTrafficArrayState(shutoTrafficCars, N, true);

  for (let ti = 0; ti < pool.length; ti++) {
    for (let ci = 0; ci < pool[ti].length; ci++) pool[ti][ci].used = false;
  }
  for (let pi = 0; pi < proxies.length; pi++) proxies[pi].used = false;

  const visCandidates = window.__shutoVisCand || (window.__shutoVisCand = []);
  let visCnt = 0;
  const _sNode = window.__shutoSNode || (window.__shutoSNode = {});

  const sampleSmoothNode = (nodeF, segId) => {
    const segNodes = (segId && shutoRoadObj.nodes[segId] && shutoRoadObj.nodes[segId].length > 3) ? shutoRoadObj.nodes[segId] : null;
    const arr = segNodes || ((segId === 'wangan' && Nw > 3) ? wNodes : shutoNodes);
    const len = arr.length;
    const closed = (arr === shutoNodes || segId === 'main_in' || segId === 'oval_pa');
    const safeF = Number.isFinite(nodeF) ? nodeF : 0;
    const i1 = closed ? (((Math.floor(safeF) % len) + len) % len) : Math.max(0, Math.min(len - 2, Math.floor(safeF)));
    const i0 = closed ? ((i1 - 1 + len) % len) : Math.max(0, i1 - 1);
    const i2 = closed ? ((i1 + 1) % len) : Math.min(len - 1, i1 + 1);
    const i3 = closed ? ((i1 + 2) % len) : Math.min(len - 1, i1 + 2);
    const t = closed ? (safeF - Math.floor(safeF)) : THREE.MathUtils.clamp(safeF - i1, 0, 1);
    const t2 = t * t, t3 = t2 * t;
    const p0 = arr[i0], p1 = arr[i1], p2 = arr[i2], p3 = arr[i3];
    const cx = p1.x + (p2.x - p1.x) * t;
    const cz = p1.z + (p2.z - p1.z) * t;
    const cy = 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
    const nx = p1.nx + (p2.nx - p1.nx) * t, nz = p1.nz + (p2.nz - p1.nz) * t;
    const tx = p1.tx + (p2.tx - p1.tx) * t, tz = p1.tz + (p2.tz - p1.tz) * t;
    const tLen = Math.hypot(tx, tz) || 1;
    const nLen = Math.hypot(nx, nz) || 1;
    const segLen = Math.max(0.5, Math.hypot(p2.x - p1.x, p2.z - p1.z));
    const slope = (p2.y - p1.y) / segLen;
    const b1 = Math.atan(p1.e || 0), b2 = Math.atan(p2.e || 0);
    const bank = b1 + (b2 - b1) * t;
    _sNode.cx=cx; _sNode.cy=cy; _sNode.cz=cz; _sNode.tx=tx/tLen; _sNode.tz=tz/tLen; _sNode.nx=nx/nLen; _sNode.nz=nz/nLen; _sNode.slope=slope; _sNode.bank=bank;
    return _sNode;
  };

  const laneIdxOf = (lat) => lat < -1.75 ? 0 : (lat > 1.75 ? 2 : 1);
  const segBuckets = window.__shutoSegBuckets || (window.__shutoSegBuckets = {});
  for (const k in segBuckets) { segBuckets[k][0].length = 0; segBuckets[k][1].length = 0; segBuckets[k][2].length = 0; }
  for (let i = 0; i < shutoTrafficCars.length; i++) {
    if (isNight ? ((i % 9) >= 4) : ((i % 3) === 2)) continue;
    const c = shutoTrafficCars[i];
    const sid = c.seg || 'main';
    let sb = segBuckets[sid];
    if (!sb) sb = segBuckets[sid] = [[], [], []];
    sb[laneIdxOf(c.targetLaneOff)].push(c);
  }
  for (const k in segBuckets) {
    const sb = segBuckets[k];
    sb[0].sort((a, c) => a.nodeF - c.nodeF);
    sb[1].sort((a, c) => a.nodeF - c.nodeF);
    sb[2].sort((a, c) => a.nodeF - c.nodeF);
  }
  const buckets = segBuckets.main || (segBuckets.main = [[], [], []]);
  const wBuckets = segBuckets.wangan || (segBuckets.wangan = [[], [], []]);

  const findLaneNeighbors = (arr, nodeF, segId) => {
    const M = arr.length;
    if (M === 0) return { dF: 999, dB: 999, aheadSpd: 99, behindSpd: 0 };
    let lo = 0, hi = M;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (arr[mid].nodeF < nodeF) lo = mid + 1; else hi = mid;
    }
    if (segId !== 'main' && segId !== 'main_in' && segId !== 'oval_pa') {
      const nextCar = lo < M ? arr[lo] : null;
      const prevCar = lo > 0 ? arr[lo - 1] : null;
      const dF = nextCar ? (nextCar.nodeF - nodeF) * 2.0 : 999;
      const dB = prevCar ? (nodeF - prevCar.nodeF) * 2.0 : 999;
      return { dF, dB, aheadSpd: nextCar ? nextCar.speedMps : 99, behindSpd: prevCar ? prevCar.speedMps : 0 };
    }
    const nextCar = arr[lo % M];
    const prevCar = arr[(lo - 1 + M) % M];
    const dF = ((nextCar.nodeF - nodeF + N) % N) * mPerNode;
    const dB = ((nodeF - prevCar.nodeF + N) % N) * mPerNode;
    return { dF, dB, aheadSpd: nextCar.speedMps, behindSpd: prevCar.speedMps };
  };

  const computeIdmAccel = (v, v0, gap, dv, T, aMax, bComf) => {
    const vDes = Math.max(2.0, v0);
    const s0 = 3.2;
    const sStar = s0 + Math.max(0, v * T + (v * dv) / (2.0 * Math.sqrt(aMax * bComf)));
    const ratio = v / vDes;
    const aFree = aMax * (1.0 - ratio * ratio * ratio * ratio);
    const aInt = -aMax * (sStar / Math.max(0.5, gap)) * (sStar / Math.max(0.5, gap));
    return THREE.MathUtils.clamp(aFree + aInt, -8.5, aMax);
  };

  const pSeg = (shutoQueryHint && shutoQueryHint.seg && shutoRoadObj.nodes[shutoQueryHint.seg]) ? shutoQueryHint.seg : 'main';
  const pOnHwy = (pSeg === 'main' || pSeg === 'main_in' || pSeg === 'wangan' || pSeg === 'wangan_in');
  const pArrH = shutoRoadObj.nodes[pSeg] || shutoNodes;
  const pIdx = (shutoQueryHint && shutoQueryHint.seg === pSeg) ? Math.max(0, Math.min(pArrH.length - 1, shutoQueryHint.i)) : (shutoClosestIdx || 0);
  const ndP = pArrH[pIdx] || shutoNodes[0];
  const pLat = (shutoQueryHint && shutoQueryHint.seg === pSeg) ? shutoQueryHint.lat : ((state.x - ndP.x) * ndP.nx + (state.z - ndP.z) * ndP.nz);
  const pSpd = Math.hypot(state.vx, state.vz);
  const pSpinning = Math.abs(state.yawRate) > 0.65;
  const pHeightOk = Math.abs(state.y - ndP.y) < 3.8;

  const mainHazards = [];
  const mainInHazards = [];
  const wanganHazards = [];
  const wanganInHazards = [];
  if (pOnHwy && pHeightOk) {
    const hSelf = { idx: pIdx, lat: pLat, x: state.x, z: state.z, spd: pSpd, spinning: pSpinning };
    if (pSeg === 'wangan') wanganHazards.push(hSelf);
    else if (pSeg === 'wangan_in') wanganInHazards.push(hSelf);
    else if (pSeg === 'main_in') mainInHazards.push(hSelf);
    else mainHazards.push(hSelf);
  }
  if (typeof mpState !== 'undefined' && mpState.active && mpState.remotes) {
    const remMain = collectTrafficHazardsOnNodes(shutoNodes, true, 10.5);
    for (let ri = 0; ri < remMain.length; ri++) mainHazards.push(remMain[ri]);
    if (Nw > 3) {
      const remWang = collectTrafficHazardsOnNodes(wNodes, false, 10.5);
      for (let ri = 0; ri < remWang.length; ri++) wanganHazards.push(remWang[ri]);
    }
  }

  const hasLineOfSight = (scX, scZ, nNow, arr, len, closed, iNow, hIdx, dAhead, ownAheadGap) => {
    const maxSight = isNight ? 80.0 : 95.0;
    if (dAhead <= 3.0 || dAhead > maxSight) return false;
    if (ownAheadGap > 2.0 && ownAheadGap < dAhead - 2.8) return false;
    const ndH = arr[hIdx];
    if (!ndH) return false;
    const dx = ndH.x - scX, dz = ndH.z - scZ;
    const dist = Math.hypot(dx, dz) || 1;
    const dotSight = (dx * nNow.tx + dz * nNow.tz) / dist;
    if (dotSight < 0.80) return false;
    const midStep = Math.round((dAhead * 0.5) / (closed ? mPerNode : 2.0));
    const iMid = closed ? ((iNow + midStep) % len) : Math.min(len - 1, iNow + midStep);
    const ndM = arr[iMid];
    if (ndM && (ndM.tx * nNow.tx + ndM.tz * nNow.tz) < 0.72) return false;
    return true;
  };

  const isMpGuestS = (typeof mpState !== 'undefined' && mpState.active && mpState.role === 'guest');
  const mpSnapS = (isMpGuestS && mpState.trafficSnap && mpState.trafficSnap.c === 'shuto') ? mpState.trafficSnap : null;
  if (isMpGuestS) {
    const dS = mpSnapS ? mpSnapS.d : null;
    for (let i = 0; i < shutoTrafficCars.length; i++) {
      const sc = shutoTrafficCars[i];
      if (dS && i * 5 + 4 < dS.length) {
        const b = i * 5;
        const rawF = dS[b] * 0.01, rawL = dS[b + 1] * 0.01, rawSpd = dS[b + 2] * 0.1, rawYaw = dS[b + 3] * 0.001;
        if (Number.isFinite(rawF) && Number.isFinite(rawL) && Number.isFinite(rawSpd) && Number.isFinite(rawYaw)) {
          const flags = dS[b + 4];
          sc.speedMps = THREE.MathUtils.clamp(rawSpd, 0, 80);
          sc.blinkerDir = (flags & 3) === 1 ? 1 : ((flags & 3) === 2 ? -1 : 0);
          sc.brkLightTimer = (flags & 4) ? 0.2 : 0;
          const tgtSeg = ((flags & 8) && Nw > 0) ? 'wangan' : 'main';
          if (sc.seg !== tgtSeg) { sc.seg = tgtSeg; sc.nodeF = rawF; }
          let diff = rawF - sc.nodeF;
          if (sc.seg === 'main' || sc.seg === 'main_in') { if (diff > N * 0.5) diff -= N; else if (diff < -N * 0.5) diff += N; }
          sc.nodeF = (Math.abs(diff) > 25) ? rawF : ((sc.seg === 'main' || sc.seg === 'main_in') ? (((sc.nodeF + sc.speedMps * dt * stepPerM + diff * Math.min(1, 10 * dt)) % N + N) % N) : THREE.MathUtils.clamp(sc.nodeF + sc.speedMps * dt * 0.5 + diff * Math.min(1, 10 * dt), 0, Math.max(0, Nw - 2)));
          sc.laneOff += (rawL - sc.laneOff) * Math.min(1, 10 * dt);
          sc.smoothLaneYaw = (sc.smoothLaneYaw || 0) + (rawYaw - (sc.smoothLaneYaw || 0)) * Math.min(1, 10 * dt);
        }
      } else {
        if (sc.seg === 'wangan' && Nw > 0) sc.nodeF = Math.min(Nw - 2, sc.nodeF + sc.speedMps * dt * 0.5);
        else sc.nodeF = ((sc.nodeF + sc.speedMps * dt * stepPerM) % N + N) % N;
      }
      const gArr = (sc.seg === 'wangan' && Nw > 3) ? wNodes : shutoNodes;
      const gNd = gArr[Math.max(0, Math.min(gArr.length - 1, Math.floor(sc.nodeF)))];
      if (gNd && ((gNd.x - state.x) * (gNd.x - state.x) + (gNd.z - state.z) * (gNd.z - state.z)) > 110000) continue;
      const s = sampleSmoothNode(sc.nodeF, sc.seg);
      const lat = sc.laneOff;
      const px = s.cx + s.nx * lat, pz = s.cz + s.nz * lat;
      const py = s.cy + Math.sin(s.bank) * lat;
      sc.wheelSpin = ((sc.wheelSpin || 0) + sc.speedMps * dt / 0.33) % (Math.PI * 2);
      const rPitch = -Math.atan(s.slope);
      sc.smoothPitch = (sc.smoothPitch !== undefined) ? (sc.smoothPitch + (rPitch - sc.smoothPitch) * Math.min(1, 6.0 * dt)) : rPitch;
      sc.smoothRoll = (sc.smoothRoll !== undefined) ? (sc.smoothRoll + (s.bank - sc.smoothRoll) * Math.min(1, 6.0 * dt)) : s.bank;
      const d2 = (px - state.x) * (px - state.x) + (pz - state.z) * (pz - state.z);
      if (d2 < 67600) {
        let vc = visCandidates[visCnt]; if (!vc) { vc = {}; visCandidates[visCnt] = vc; }
        vc.d2 = d2; vc.tmplIdx = sc.tmplIdx; vc.px = px; vc.py = py; vc.pz = pz;
        vc.yaw = Math.atan2(s.tx, s.tz) + (sc.smoothLaneYaw || 0);
        vc.pitch = sc.smoothPitch; vc.roll = sc.smoothRoll;
        vc.roadPitch = sc.smoothPitch; vc.roadRoll = sc.smoothRoll;
        vc.accelPitch = sc.brkLightTimer > 0 ? 0.018 : 0; vc.dynRoll = -(sc.smoothLaneYaw || 0) * 0.16;
        vc.suspHeave = Math.sin(sc.nodeF * 0.9) * 0.012;
        vc.wheelSpin = sc.wheelSpin; vc.steer = THREE.MathUtils.clamp(-(sc.smoothLaneYaw || 0) * 1.4, -0.42, 0.42);
        vc.blinkerDir = sc.blinkerDir || 0; vc.braking = (sc.brkLightTimer > 0);
        visCnt++;
      }
      if (d2 < 36.0) resolveTrafficObbCollision(sc, px, py, pz, s.tx, s.tz, s.nx, s.nz, s.tx * sc.speedMps, s.tz * sc.speedMps);
    }
  } else {
  const nowT = performance.now() * 0.001;
  const _trafTick = (stepShutoTraffic._tick = ((stepShutoTraffic._tick || 0) + 1) & 3);
  const _pHint = (typeof shutoQueryHint !== 'undefined' && shutoQueryHint && shutoQueryHint.seg) ? shutoQueryHint : null;
  const _justRecycled = [];
  for (let i = 0; i < shutoTrafficCars.length; i++) {
    if (isNight ? ((i % 9) >= 4) : ((i % 3) === 2)) continue;
    const sc = shutoTrafficCars[i];
    if (sc.laneCooldown > 0) sc.laneCooldown -= dt;
    if (sc.hitTimer > 0) {
      sc.hitTimer = Math.max(0, sc.hitTimer - dt);
      sc.hitLatVel = (sc.hitLatVel || 0) * Math.exp(-2.8 * dt);
      sc.hitLat = (sc.hitLat + sc.hitLatVel * dt) * Math.exp(-0.85 * dt);
      sc.hitYaw *= Math.exp(-1.5 * dt);
    }

    const pSeed = (i * 37 + sc.tmplIdx * 13) % 12;
    const isSporty = (pSeed % 4 === 0);
    const isCautious = (pSeed % 5 === 1);
    const idmT = isSporty ? 0.85 : (isCautious ? 1.55 : 1.18 + (pSeed % 3) * 0.08);
    const idmA = isSporty ? 3.1 : (isCautious ? 1.9 : 2.5);
    const idmB = isSporty ? 3.4 : (isCautious ? 2.5 : 2.9);
    const mobPolite = isSporty ? 0.16 : (isCautious ? 0.68 : 0.38);
    const curveLatGMax = isSporty ? 0.90 : (isCautious ? 0.72 : 0.82);
    const humanSpeedDrift = Math.sin(nowT * (0.14 + (pSeed % 5) * 0.03) + i * 1.7) * 1.8 + (isSporty ? 3.2 : (isCautious ? -2.6 : 0));
    const laneWander = Math.sin(nowT * (0.28 + (pSeed % 4) * 0.07) + i * 2.3) * 0.16 + ((pSeed - 5.5) * 0.022);

    const isMainInSeg = (sc.seg === 'main_in' && shutoRoadObj.nodes.main_in);
    const isExtraSeg = (sc.seg && sc.seg !== 'main' && sc.seg !== 'main_in' && sc.seg !== 'wangan' && shutoRoadObj.nodes[sc.seg]);
    const onWangan = (sc.seg === 'wangan' && Nw > 3);
    const isOpenSeg = onWangan || isExtraSeg;
    const curArr = isMainInSeg ? shutoRoadObj.nodes.main_in : (isExtraSeg ? shutoRoadObj.nodes[sc.seg] : (onWangan ? wNodes : shutoNodes));
    const curLen = curArr.length;
    const is2LaneSeg = (sc.seg && sc.seg.indexOf('c1_link') === 0);
    const curBuckets = segBuckets[sc.seg || 'main'] || buckets;
    const curHazards = (sc.seg === 'wangan') ? wanganHazards : (sc.seg === 'wangan_in' ? wanganInHazards : (isMainInSeg ? mainInHazards : mainHazards));

    const iNow = isOpenSeg ? Math.max(0, Math.min(curLen - 2, Math.floor(sc.nodeF))) : (((Math.floor(sc.nodeF) % N) + N) % N);
    const nNow = curArr[iNow];
    // Dynamic Player-Bubble Traffic Recycling & 1/4-rate far-car CPU culling
    const dxP = nNow.x - state.x, dzP = nNow.z - state.z;
    const d2P = dxP * dxP + dzP * dzP;
    if (_pHint && sc.seg === _pHint.seg && d2P > 130000) {
      let dNodeP = sc.nodeF - _pHint.i;
      if (!isOpenSeg) { if (dNodeP < -curLen * 0.5) dNodeP += curLen; if (dNodeP > curLen * 0.5) dNodeP -= curLen; }
      if (_justRecycled.length < 2 && (dNodeP < -170 || dNodeP > 310)) {
        const targetOff = 100 + ((i * 41 + _trafTick * 29) % 190); // +200m .. +580m ahead
        const newF = isOpenSeg ? (_pHint.i + targetOff) : (((_pHint.i + targetOff) % curLen + curLen) % curLen);
        if (!isOpenSeg || (newF > 22 && newF < curLen - 24)) {
          const rLanes = is2LaneSeg ? [-2.1, 2.1] : [-3.5, 0.0, 3.5];
          let bestL = null, bestGap = 0;
          for (let li = 0; li < rLanes.length; li++) {
            const candL = rLanes[(li + i) % rLanes.length];
            const nbR = findLaneNeighbors(curBuckets[laneIdxOf(candL)], newF, sc.seg);
            let clash = false;
            for (let jr = 0; jr < _justRecycled.length; jr++) {
              if (Math.abs(_justRecycled[jr].l - candL) < 2.2 && Math.abs(_justRecycled[jr].f - newF) < 30) { clash = true; break; }
            }
            if (!clash && nbR.dF > 52 && nbR.dB > 38) {
              const gScore = Math.min(nbR.dF, nbR.dB);
              if (gScore > bestGap) { bestGap = gScore; bestL = candL; }
            }
          }
          if (bestL !== null) {
            sc.nodeF = newF;
            sc.laneOff = bestL;
            sc.targetLaneOff = bestL;
            sc.lcActive = false;
            const rSpd = is2LaneSeg ? (bestL > 0 ? 122 / 3.6 : 82 / 3.6) : (bestL > 1.75 ? 148 / 3.6 : (bestL < -1.75 ? 85 / 3.6 : 112 / 3.6));
            sc.baseSpeed = rSpd;
            sc.speedMps = rSpd;
            _justRecycled.push({ f: newF, l: bestL });
          }
        }
      }
    }
    const mergeToConnectedSeg = (car, fromSeg, fromArr) => {
      const jGraph = SHUTO_MAP._jctGraph;
      const mInfo = jGraph && jGraph.merges ? jGraph.merges[fromSeg] : null;
      if (!mInfo || !shutoRoadObj.nodes[mInfo.toSeg]) return false;
      const tgtArr = shutoRoadObj.nodes[mInfo.toSeg];
      const tLen = tgtArr.length;
      const sEnd = sampleSmoothNode(Math.min(fromArr.length - 1.5, car.nodeF), fromSeg);
      const wx = sEnd.cx + sEnd.nx * car.laneOff, wz = sEnd.cz + sEnd.nz * car.laneOff;
      const baseI = Math.max(0, Math.min(tLen - 1, mInfo.toIdx));
      const pm = tgtArr[baseI];
      const isTgtClosed = (mInfo.toSeg === 'main' || mInfo.toSeg === 'main_in' || mInfo.toSeg === 'oval_pa');
      let newF = baseI + ((wx - pm.x) * pm.tx + (wz - pm.z) * pm.tz) * 0.5;
      newF = isTgtClosed ? (((newF % tLen) + tLen) % tLen) : THREE.MathUtils.clamp(newF, 4, Math.max(4, tLen - 16));
      const rawLat = (wx - pm.x) * pm.nx + (wz - pm.z) * pm.nz;
      const tgt2Lane = mInfo.toSeg.indexOf('c1_link') === 0;
      const candTgtLanes = tgt2Lane ? [-2.1, 2.1] : [-3.5, 0.0, 3.5];
      let bestLane = THREE.MathUtils.clamp(rawLat, tgt2Lane ? -2.4 : -3.8, tgt2Lane ? 2.4 : 3.8);
      const tBuckets = segBuckets[mInfo.toSeg] || [[], [], []];
      const nbM = findLaneNeighbors(tBuckets[laneIdxOf(bestLane)], newF, mInfo.toSeg);
      if (nbM.dF < 16) {
        for (const cl of candTgtLanes) {
          const nbAlt = findLaneNeighbors(tBuckets[laneIdxOf(cl)], newF, mInfo.toSeg);
          if (nbAlt.dF > nbM.dF) { bestLane = cl; break; }
        }
      }
      const nbFinal = findLaneNeighbors(tBuckets[laneIdxOf(bestLane)], newF, mInfo.toSeg);
      if (nbFinal.dF < 28) car.speedMps = Math.min(car.speedMps, Math.max(8.0, nbFinal.aheadSpd * 0.95));
      car.seg = mInfo.toSeg;
      car.nodeF = newF;
      car.laneOff = THREE.MathUtils.clamp(rawLat, -5.0, 5.0);
      car.targetLaneOff = bestLane;
      car.lcActive = Math.abs(car.laneOff - bestLane) > 0.4;
      if (car.lcActive) {
        car.lcStartLane = car.laneOff;
        car.lcPreDelay = 0;
        car.lcT = 0;
        car.lcDur = 2.2;
        car.blinkerDir = (bestLane - car.laneOff) > 0 ? -1 : 1;
      }
      return true;
    };
    if (d2P > 130000 && (i & 3) !== _trafTick) {
      if (isExtraSeg || onWangan) {
        sc.nodeF += sc.speedMps * dt * 0.5;
        if (sc.nodeF >= curLen - 8) {
          if (!mergeToConnectedSeg(sc, sc.seg, curArr)) sc.nodeF = 14;
        }
      } else {
        sc.nodeF = ((sc.nodeF + sc.speedMps * dt * stepPerM) % N + N) % N;
      }
      continue;
    }
    const iLook = isOpenSeg ? Math.min(curLen - 1, iNow + 22) : ((iNow + Math.round(45 * stepPerM)) % N);
    const nLook = curArr[iLook];
    const dotC = THREE.MathUtils.clamp(nNow.tx * nLook.tx + nNow.tz * nLook.tz, -1, 1);
    const curveAng = Math.acos(dotC);
    const curveKap = curveAng / 45.0;
    const vCurveCap = curveKap > 0.0024 ? Math.sqrt((curveLatGMax * 9.81) / curveKap) : 99.0;
    const v0 = Math.max(12.0, Math.min(sc.hitTimer > 0 ? sc.baseSpeed * 0.45 : (sc.baseSpeed + humanSpeedDrift), vCurveCap));

    const ownNb = findLaneNeighbors(curBuckets[laneIdxOf(sc.targetLaneOff)], sc.nodeF + 0.0001, sc.seg);
    let minGapM = Math.max(0.5, ownNb.dF - 4.8);
    let aheadSpd = ownNb.aheadSpd;

    let hazardAhead = false;
    let emergencyAvoid = false;
    let hazardLat = 0;
    let hazardAvoidDir = 0;
    let emergencyBrake = false;
    let closestHazD = 999;
    const scPosX = nNow.x + nNow.nx * sc.laneOff;
    const scPosZ = nNow.z + nNow.nz * sc.laneOff;

    for (let hi = 0; hi < curHazards.length; hi++) {
      const hz = curHazards[hi];
      const dAhead = onWangan ? ((hz.idx - sc.nodeF) * 2.0) : (((hz.idx - sc.nodeF + N) % N) * mPerNode);
      const isHaz = (hz.spd < 20.0 || hz.spinning || hz.spd < sc.speedMps * 0.72);
      if (!isHaz || dAhead <= 3.2 || dAhead >= 96.0) continue;
      if (Math.abs(hz.lat - sc.targetLaneOff) >= 3.1) continue;
      if (!hasLineOfSight(scPosX, scPosZ, nNow, curArr, curLen, !onWangan, iNow, hz.idx, dAhead, ownNb.dF)) continue;
      if (dAhead < closestHazD) {
        closestHazD = dAhead;
        hazardAhead = true;
        hazardLat = hz.lat;
        hazardAvoidDir = (hz.lat >= sc.targetLaneOff) ? -1 : 1;
        if (dAhead < 52.0) emergencyAvoid = true;
      }
      if (dAhead - 5.0 < minGapM) {
        minGapM = Math.max(0.5, dAhead - 5.0);
        aheadSpd = Math.max(0, hz.spd * 0.85);
      }
      if (dAhead < 24.0) emergencyBrake = true;
    }

    let idmAccel = computeIdmAccel(sc.speedMps, v0, minGapM, sc.speedMps - aheadSpd, idmT, idmA, idmB);
    if (emergencyBrake) idmAccel = Math.min(idmAccel, -7.2);

    const wantWanganExit = (!isOpenSeg && sc.wantsWangan && ((sc.seg === 'main' && Nw > 30 && sc.nodeF >= 5255 && sc.nodeF < 5325) || (isMainInSeg && shutoRoadObj.nodes.wangan_in && sc.nodeF >= 5500 && sc.nodeF < 5575)) && sc.targetLaneOff > -2.5);
    const wantOvertake = (minGapM < 50 && idmAccel < idmA * 0.55 && sc.speedMps > aheadSpd + 1.4 && sc.laneCooldown <= 0);
    const wantReturnCruise = (!isSporty && !wantWanganExit && sc.laneOff > 1.5 && minGapM > 65 && sc.laneCooldown <= 0 && (pSeed % 3 === 0));

    if (!sc.lcActive && (hazardAhead || wantWanganExit || wantOvertake || wantReturnCruise) && sc.hitTimer <= 0) {
      let candLanes = is2LaneSeg ? [sc.laneOff >= 0 ? -2.1 : 2.1] : (wantWanganExit ? [sc.laneOff > 1.0 ? 0.0 : -3.5] : (sc.laneOff > 1.0 ? [0.0] : (Math.abs(sc.laneOff) < 1.0 ? [3.5, -3.5] : [0.0])));
      if (hazardAhead && hazardAvoidDir !== 0 && !wantWanganExit) {
        candLanes = candLanes.sort((la, lb) => Math.abs((la - sc.laneOff) - hazardAvoidDir * 3.5) - Math.abs((lb - sc.laneOff) - hazardAvoidDir * 3.5));
      }
      for (const candLane of candLanes) {
        if (hazardAhead && Math.abs(hazardLat - candLane) < 2.6) continue;
        const candNb = findLaneNeighbors(curBuckets[laneIdxOf(candLane)], sc.nodeF, sc.seg);
        const gapF = Math.max(0.5, candNb.dF - 4.8);
        const gapB = Math.max(0.5, candNb.dB - 4.8);
        const aNewFol = computeIdmAccel(candNb.behindSpd, candNb.behindSpd + 2.0, gapB, candNb.behindSpd - sc.speedMps, 1.2, 2.5, 3.0);
        const safeFol = emergencyAvoid ? (aNewFol >= -5.2 && gapB >= 6.0) : (aNewFol >= -3.2 && gapB >= 16.0);
        const safeFront = emergencyAvoid ? (gapF >= 9.0) : (gapF >= 22.0);
        if (!safeFol || !safeFront) continue;
        const aNewSelf = computeIdmAccel(sc.speedMps, v0, gapF, sc.speedMps - candNb.aheadSpd, idmT, idmA, idmB);
        const incentive = (aNewSelf - idmAccel) - mobPolite * Math.max(0, -aNewFol);
        if (hazardAhead || wantWanganExit || incentive > 0.20 || (wantReturnCruise && gapF > 55 && gapB > 28)) {
          sc.lcActive = true;
          sc.lcEmergency = emergencyAvoid;
          sc.lcStartLane = sc.laneOff;
          sc.targetLaneOff = candLane;
          sc.lcPreDelay = emergencyAvoid ? 0.06 : (isSporty ? 1.15 : 1.55);
          sc.lcT = 0;
          sc.lcDur = emergencyAvoid ? 1.15 : (isSporty ? 2.65 : (isCautious ? 3.85 : 3.25));
          sc.laneCooldown = emergencyAvoid ? 3.5 : (isSporty ? 8.5 : 14.0);
          sc.blinkerDir = (candLane - sc.lcStartLane) > 0 ? -1 : 1;
          break;
        }
      }
    }

    let laneYawOff = 0;
    let latAccelEst = 0;
    if (sc.lcActive) {
      if (sc.lcPreDelay > 0) {
        sc.lcPreDelay -= dt;
      } else {
        const dur = sc.lcDur || 3.2;
        sc.lcT += dt / dur;
        if (sc.lcT >= 1.0) {
          sc.lcActive = false;
          sc.lcEmergency = false;
          sc.laneOff = sc.targetLaneOff;
          sc.blinkerDir = 0;
        } else {
          const u = sc.lcT;
          const u2 = u * u, u3 = u2 * u;
          const qCurve = u3 * (10.0 - 15.0 * u + 6.0 * u2);
          const dqDu = 30.0 * u2 * (1.0 - 2.0 * u + u2);
          const dLatDt = (sc.targetLaneOff - sc.lcStartLane) * dqDu / dur;
          sc.laneOff = sc.lcStartLane + (sc.targetLaneOff - sc.lcStartLane) * qCurve;
          const ld = THREE.MathUtils.clamp(sc.speedMps * 0.60, 12.0, 26.0);
          const uLook = Math.min(1.0, u + (ld / Math.max(8.0, sc.speedMps * dur)));
          const ul2 = uLook * uLook, ul3 = ul2 * uLook;
          const latLook = sc.lcStartLane + (sc.targetLaneOff - sc.lcStartLane) * (ul3 * (10.0 - 15.0 * uLook + 6.0 * ul2));
          const eLat = latLook - sc.laneOff;
          const ppYaw = -Math.atan2(2.0 * eLat, ld);
          const kinYaw = -Math.atan2(dLatDt, Math.max(8.0, sc.speedMps));
          const maxYaw = sc.lcEmergency ? 0.34 : 0.14;
          laneYawOff = THREE.MathUtils.clamp(kinYaw * 0.65 + ppYaw * 0.35, -maxYaw, maxYaw);
          latAccelEst = (dLatDt - (sc.prevDLatDt || 0)) / Math.max(1e-4, dt);
          sc.prevDLatDt = dLatDt;
        }
      }
    } else {
      sc.blinkerDir = 0;
      sc.prevDLatDt = 0;
    }
    const yawSmoothRate = (sc.lcActive && sc.lcEmergency) ? 10.5 : 4.2;
    sc.smoothLaneYaw = (sc.smoothLaneYaw || 0) + (laneYawOff - (sc.smoothLaneYaw || 0)) * Math.min(1, yawSmoothRate * dt);

    sc.speedMps = Math.max(0, sc.speedMps + idmAccel * dt);
    sc.wheelSpin = ((sc.wheelSpin || 0) + sc.speedMps * dt / 0.33) % (Math.PI * 2);

    if (isExtraSeg || onWangan) {
      sc.nodeF += sc.speedMps * dt * 0.5;
      if (sc.nodeF >= curLen - 8) {
        if (!mergeToConnectedSeg(sc, sc.seg, curArr)) sc.nodeF = 14;
      }
    } else {
      sc.nodeF = ((sc.nodeF + sc.speedMps * dt * stepPerM) % N + N) % N;
      if (!isMainInSeg && sc.wantsWangan && Nw > 30 && sc.nodeF >= 5330 && sc.nodeF <= 5342 && sc.laneOff < -1.0) {
        const sDiv = sampleSmoothNode(sc.nodeF, 'main');
        const wx = sDiv.cx + sDiv.nx * sc.laneOff, wz = sDiv.cz + sDiv.nz * sc.laneOff;
        const wk = Math.max(0, Math.min(Nw - 2, Math.round(sc.nodeF - 5320)));
        const pw = wNodes[wk];
        sc.seg = 'wangan';
        sc.nodeF = THREE.MathUtils.clamp(wk + ((wx - pw.x) * pw.tx + (wz - pw.z) * pw.tz) * 0.5, 0, Math.max(0, Nw - 2));
        sc.laneOff = THREE.MathUtils.clamp((wx - pw.x) * pw.nx + (wz - pw.z) * pw.nz, -3.5, 3.5);
        sc.targetLaneOff = (i % 2 === 0) ? 0.0 : -3.5;
      } else if (isMainInSeg && sc.wantsWangan && shutoRoadObj.nodes.wangan_in && sc.nodeF >= 5576 && sc.nodeF <= 5590 && sc.laneOff < -1.0) {
        const wInArr = shutoRoadObj.nodes.wangan_in;
        const sDiv = sampleSmoothNode(sc.nodeF, 'main_in');
        const wx = sDiv.cx + sDiv.nx * sc.laneOff, wz = sDiv.cz + sDiv.nz * sc.laneOff;
        const wk = Math.max(0, Math.min(wInArr.length - 2, Math.round(sc.nodeF - 5570)));
        const pw = wInArr[wk];
        sc.seg = 'wangan_in';
        sc.nodeF = THREE.MathUtils.clamp(wk + ((wx - pw.x) * pw.tx + (wz - pw.z) * pw.tz) * 0.5, 0, Math.max(0, wInArr.length - 2));
        sc.laneOff = THREE.MathUtils.clamp((wx - pw.x) * pw.nx + (wz - pw.z) * pw.nz, -3.5, 3.5);
        sc.targetLaneOff = (i % 2 === 0) ? 0.0 : -3.5;
      }
    }

    const approxD2 = (nNow.x - state.x) * (nNow.x - state.x) + (nNow.z - state.z) * (nNow.z - state.z);
    if (approxD2 > 110000) continue;
    const s = sampleSmoothNode(sc.nodeF, sc.seg);
    const lat = sc.laneOff + (sc.lcActive ? 0 : laneWander) + sc.hitLat;
    const px = s.cx + s.nx * lat, pz = s.cz + s.nz * lat;
    const py = s.cy + Math.sin(s.bank) * lat;
    const roadPitch = -Math.atan(s.slope);
    const roadRoll = s.bank;
    const accelPitch = THREE.MathUtils.clamp(-idmAccel * 0.0085, -0.042, 0.036);
    const curveSign = (nNow.tx * nLook.nz - nNow.tz * nLook.nx) >= 0 ? 1 : -1;
    const curveLatG = sc.speedMps * sc.speedMps * curveKap * curveSign;
    const dynRoll = THREE.MathUtils.clamp((curveLatG + latAccelEst) * 0.0082, -0.065, 0.065);
    sc.smoothRoadPitch = (sc.smoothRoadPitch !== undefined) ? (sc.smoothRoadPitch + (roadPitch - sc.smoothRoadPitch) * Math.min(1, 7.0 * dt)) : roadPitch;
    sc.smoothRoadRoll = (sc.smoothRoadRoll !== undefined) ? (sc.smoothRoadRoll + (roadRoll - sc.smoothRoadRoll) * Math.min(1, 7.0 * dt)) : roadRoll;
    sc.smoothAccelPitch = (sc.smoothAccelPitch !== undefined) ? (sc.smoothAccelPitch + (accelPitch - sc.smoothAccelPitch) * Math.min(1, 7.5 * dt)) : accelPitch;
    sc.smoothDynRoll = (sc.smoothDynRoll !== undefined) ? (sc.smoothDynRoll + (dynRoll - sc.smoothDynRoll) * Math.min(1, 7.5 * dt)) : dynRoll;
    const suspHeave = Math.sin(sc.nodeF * 0.9 + i) * 0.014 - Math.abs(sc.smoothAccelPitch) * 0.15;
    const curveSteer = THREE.MathUtils.clamp(-curveKap * curveSign * 2.6, -0.25, 0.25);
    const steer = THREE.MathUtils.clamp(-(sc.smoothLaneYaw || 0) * 1.45 + curveSteer, -0.45, 0.45);
    if (idmAccel < -2.2 || emergencyBrake || sc.speedMps < 1.0) sc.brkLightTimer = 0.25;
    else if (sc.brkLightTimer > 0) sc.brkLightTimer = Math.max(0, sc.brkLightTimer - dt);

    const d2 = (px - state.x) * (px - state.x) + (pz - state.z) * (pz - state.z);
    if (d2 < 102400) {
      let vc = visCandidates[visCnt];
      if (!vc) { vc = {}; visCandidates[visCnt] = vc; }
      vc.d2 = d2; vc.tmplIdx = sc.tmplIdx; vc.cIdx = (sc._cIdx !== undefined ? sc._cIdx : (i % 12)); vc.px = px; vc.py = py; vc.pz = pz;
      vc.yaw = Math.atan2(s.tx, s.tz) + sc.smoothLaneYaw + sc.hitYaw;
      vc.roadPitch = sc.smoothRoadPitch; vc.roadRoll = sc.smoothRoadRoll;
      vc.accelPitch = sc.smoothAccelPitch; vc.dynRoll = sc.smoothDynRoll;
      vc.suspHeave = suspHeave; vc.wheelSpin = sc.wheelSpin; vc.steer = steer;
      vc.pitch = sc.smoothRoadPitch + sc.smoothAccelPitch; vc.roll = sc.smoothRoadRoll + sc.smoothDynRoll;
      vc.blinkerDir = sc.blinkerDir || 0;
      vc.braking = (sc.brkLightTimer > 0);
      visCnt++;
    }
    if (d2 < 36.0) {
      resolveTrafficObbCollision(sc, px, py, pz, s.tx, s.tz, s.nx, s.nz, s.tx * sc.speedMps, s.tz * sc.speedMps);
    }
  }
  }
  visCandidates.length = visCnt;
  visCandidates.sort((u, v) => u.d2 - v.d2);
  const blinkOn = (Math.floor(performance.now() / 320) & 1) === 0;
  let detUsed = 0, proxyIdx = 0;
  for (let i = 0; i < visCnt; i++) {
    const vc = visCandidates[i];
    let placed = false;
    const _trPal = [0xe2e8f0, 0x1d4ed8, 0xb91c1c, 0x1f2937, 0xd97706, 0x2d183d, 0x15803d, 0x64748b, 0xeab308, 0x0f766e, 0x991b1b, 0x94a3b8];
    const fixedColHex = _trPal[(vc.cIdx || 0) % _trPal.length];
    if (vc.d2 < 36100 && detUsed < 32) {
      const bucket = pool[vc.tmplIdx];
      if (bucket) {
        let slot = null;
        for (let bi = 0; bi < bucket.length; bi++) { if (!bucket[bi].used) { slot = bucket[bi]; break; } }
        if (slot) {
          if (slot.paintMat && slot._lastColor !== fixedColHex) {
            slot.paintMat.color.setHex(fixedColHex);
            slot._lastColor = fixedColHex;
          }
          applyTrafficRigMotion(slot, vc, isNight, blinkOn);
          detUsed++;
          placed = true;
        }
      }
    }
    if (!placed && proxyIdx < proxies.length) {
      const pr = proxies[proxyIdx++];
      pr.used = true;
      pr.body.material = pr.bodyMats[(vc.cIdx || 0) % pr.bodyMats.length];
      pr.mesh.visible = true;
      pr.mesh.position.set(vc.px, vc.py, vc.pz);
      pr.mesh.rotation.set(vc.pitch, vc.yaw, vc.roll);
      if (pr.beam) pr.beam.visible = isNight;
    }
  }
  for (let ti = 0; ti < pool.length; ti++) {
    for (let ci = 0; ci < pool[ti].length; ci++) {
      if (!pool[ti][ci].used) pool[ti][ci].mesh.visible = false;
    }
  }
  for (let pi = proxyIdx; pi < proxies.length; pi++) proxies[pi].mesh.visible = false;
}

let lastShutoSpawnId = 'pa1';
