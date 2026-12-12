'use strict';
let bestLapGhostSamples = null;
let ghostRecTimer = 0;
let currentLapNodeTimes = null;
let bestLapNodeTimes = null;
let lastDeltaSampleIdx = -1;
let aiPassAudio = null;
let aiPassWgSlots = [];
const AI_WG_MAX_SLOTS = 2;

function ensureGhostMesh() {
  if (nringGhostMesh) return nringGhostMesh;
  const gGroup = new THREE.Group();
  const gMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.32, depthWrite: false });
  const gBody = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.72, 4.55), gMat);
  gBody.position.y = 0.58;
  const gCab = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.42, 1.85), gMat);
  gCab.position.set(0, 1.06, -0.15);
  gGroup.add(gBody, gCab);
  gGroup.visible = false;
  nringWorldGroup.add(gGroup);
  nringGhostMesh = gGroup;
  return nringGhostMesh;
}

function updateProximityRadarAndDelta(dt) {
  const radarWrap = document.getElementById('proximity-radar-wrap');
  const radarCv = document.getElementById('proximity-radar-canvas');
  const deltaEl = document.getElementById('lap-delta-badge');

  if (radarWrap && radarCv) {
    const showRadar = !menuActive && !pauseActive && !spectateMode && activeWorld === 'nring' && racePhase !== 'intro' && racePhase !== 'finished' && nringAiCars.some(a => a.active);
    let hasNear = false;
    if (showRadar) {
      const pSin = Math.sin(state.yaw), pCos = Math.cos(state.yaw);
      const nearby = [];
      for (const ai of nringAiCars) {
        if (!ai.active) continue;
        const dx = ai.root.position.x - state.x;
        const dz = ai.root.position.z - state.z;
        const dist2 = dx * dx + dz * dz;
        if (dist2 < 28 * 28) {
          hasNear = true;
          const fwd = dx * pSin + dz * pCos;
          const left = dx * pCos - dz * pSin;
          nearby.push({ fwd, right: -left, dist: Math.sqrt(dist2) });
        }
      }
      if (hasNear) {
        const g = radarCv.getContext('2d');
        const W = radarCv.width, H = radarCv.height, cx = W * 0.5, cy = H * 0.5;
        const scale = (W * 0.46) / 28.0;
        g.clearRect(0, 0, W, H);
        g.strokeStyle = 'rgba(255,255,255,0.14)'; g.lineWidth = 1;
        g.beginPath(); g.arc(cx, cy, 12 * scale, 0, Math.PI * 2); g.stroke();
        g.beginPath(); g.arc(cx, cy, 24 * scale, 0, Math.PI * 2); g.stroke();
        g.fillStyle = '#f8fafc';
        g.fillRect(cx - 3.5, cy - 7, 7, 14);
        for (const n of nearby) {
          const px = cx + n.right * scale;
          const py = cy - n.fwd * scale;
          g.fillStyle = n.dist < 6.5 ? '#ef4444' : (n.dist < 13 ? '#f59e0b' : '#38bdf8');
          g.fillRect(px - 3.5, py - 7, 7, 14);
        }
      }
    }
    radarWrap.classList.toggle('hidden', !hasNear);
  }

  if (activeWorld === 'nring' && nringNodes.length > 0 && !menuActive && !pauseActive && !spectateMode && racePhase !== 'intro' && racePhase !== 'finished') {
    const N = nringNodes.length;
    const elapsed = (performance.now() - state.nurbStartTime) / 1000;
    if (!currentLapNodeTimes || currentLapNodeTimes.length !== N) currentLapNodeTimes = new Float32Array(N);
    const curIdx = Math.max(0, Math.min(N - 1, nringClosestIdx || 0));
    if (curIdx !== lastDeltaSampleIdx) {
      currentLapNodeTimes[curIdx] = elapsed;
      lastDeltaSampleIdx = curIdx;
    }
    if (deltaEl) {
      if (bestLapNodeTimes && bestLapNodeTimes[curIdx] > 0.1 && elapsed > 2.0) {
        const diff = elapsed - bestLapNodeTimes[curIdx];
        deltaEl.textContent = `${diff >= 0 ? '+' : ''}${diff.toFixed(2)}s`;
        deltaEl.className = `pointer-events-none fixed top-28 sm:top-32 inset-x-0 mx-auto w-fit z-25 glass rounded-[2px] px-3 py-0.5 mono text-xs font-black tracking-wider border ${diff <= 0 ? 'border-emerald-400/50 text-emerald-300' : 'border-rose-400/50 text-rose-300'}`;
        deltaEl.classList.remove('hidden');
      } else {
        deltaEl.classList.add('hidden');
      }
    }
    if (!nringRaceMode && powerMode !== 'ultra') {
      ghostRecTimer += dt;
      if (ghostRecTimer >= 0.08) {
        ghostRecTimer = 0;
        currentLapGhostSamples.push({ t: elapsed, x: state.x, y: state.y, z: state.z, yaw: state.yaw });
      }
      const gm = ensureGhostMesh();
      if (bestLapGhostSamples && bestLapGhostSamples.length > 2) {
        let gi = 0;
        while (gi < bestLapGhostSamples.length - 2 && bestLapGhostSamples[gi + 1].t < elapsed) gi++;
        const a = bestLapGhostSamples[gi], b = bestLapGhostSamples[gi + 1];
        const u = THREE.MathUtils.clamp((elapsed - a.t) / Math.max(0.01, b.t - a.t), 0, 1);
        gm.position.set(THREE.MathUtils.lerp(a.x, b.x, u), THREE.MathUtils.lerp(a.y, b.y, u), THREE.MathUtils.lerp(a.z, b.z, u));
        const dY = Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw));
        gm.rotation.y = a.yaw + dY * u;
        gm.visible = true;
      } else {
        gm.visible = false;
      }
    } else if (nringGhostMesh) {
      nringGhostMesh.visible = false;
    }
  } else if (deltaEl) {
    deltaEl.classList.add('hidden');
  }
}

