'use strict';
function clearPreDriveOutgoing() {
  if (preDriveStage.outgoing && preDriveStage.outgoing.root) {
    scene.remove(preDriveStage.outgoing.root);
    preDriveStage.outgoing = null;
  }
}

function spawnPreDriveOutgoingCar(carId) {
  clearPreDriveOutgoing();
  const srcMap = {
    r33: r33Group, jdm: jdmGroup, cc0: (cc0Loaded ? cc0Group : jdmGroup),
    hatch: hatchGroup, coupe: coupeGroup, crown: crownGroup,
    mitsu_i: mitsuIGroup, mitsu_i_cup: mitsuIGroup,
    wagonr_custom: wagonrGroup, kei: keiGroup
  };
  const srcGroup = srcMap[carId] || r33Group;
  const root = new THREE.Group();
  const chassis = new THREE.Group();
  root.add(chassis);
  const clone = srcGroup.clone();
  clone.visible = true;
  if (carId === 'mitsu_i' || carId === 'mitsu_i_cup') {
    const aeroSub = clone.getObjectByName('mitsuICupAero');
    if (aeroSub) aeroSub.visible = (carId === 'mitsu_i_cup');
  }
  const wheels = ['FL', 'FR', 'RL', 'RR'].map((tag) => {
    const piv = clone.getObjectByName('aiWheel_' + tag);
    return piv ? { piv, spin: piv.getObjectByName('aiWheelSpin'), isFront: tag[0] === 'F' } : null;
  });
  chassis.add(clone);
  scene.add(root);
  preDriveStage.outgoing = {
    root, chassis, wheels,
    x: state.x, y: Math.max(0, state.y), z: state.z,
    yaw: state.yaw, speed: 2.8, steer: 0, wheelSpin: 0, timer: 0
  };
}

function setTransmissionMode(isMt) {
  manualTrans = !!isMt;
  if (btnMt) {
    btnMt.textContent = manualTrans ? 'MT' : 'AT';
    btnMt.className = manualTrans
      ? 'px-1.5 py-1 rounded-md bg-orange-500/25 border border-orange-400/50 text-orange-300 text-[10px] font-bold'
      : 'px-1.5 py-1 rounded-md bg-sky-500/20 border border-sky-400/40 text-sky-300 text-[10px] font-bold';
  }
  if (hudTransMode) hudTransMode.textContent = manualTrans ? 'MT' : 'AT';
}

function buildCourseMapSvg(cid) {
  let pts = [];
  if (cid === 'nring' && typeof NRING_DATA !== 'undefined' && NRING_DATA.x) {
    let ax = 0, az = 0;
    const step = Math.max(1, Math.floor(NRING_DATA.x.length / 130));
    for (let i = 0; i < NRING_DATA.x.length; i++) {
      ax += NRING_DATA.x[i]; az += NRING_DATA.z[i];
      if (i % step === 0) pts.push([ax / 10, az / 10]);
    }
  } else if (cid === 'touge' && typeof tougeNodes !== 'undefined' && tougeNodes.length > 2) {
    const step = Math.max(1, Math.floor(tougeNodes.length / 90));
    for (let i = 0; i < tougeNodes.length; i += step) pts.push([tougeNodes[i].x, tougeNodes[i].z]);
  } else if (cid === 'circuit' && typeof circuitNodes !== 'undefined' && circuitNodes.length > 2) {
    const step = Math.max(1, Math.floor(circuitNodes.length / 90));
    for (let i = 0; i < circuitNodes.length; i += step) pts.push([circuitNodes[i].x, circuitNodes[i].z]);
  } else if (cid === 'bayline' && typeof BAYLINE_DATA !== 'undefined' && BAYLINE_DATA.pts) {
    const allPts = BAYLINE_DATA.pts.map(p => [p.x, p.z]);
    const rampE = (BAYLINE_DATA.paExit || []).map(p => [p[0], p[1]]);
    const rampM = (BAYLINE_DATA.paMerge || []).map(p => [p[0], p[1]]);
    const brK5 = (BAYLINE_DATA.k5Branch || []).map(p => [p[0], p[1]]);
    const brEast = (BAYLINE_DATA.eastExtend || []).map(p => [p[0], p[1]]);
    const brK3 = (BAYLINE_DATA.k3Branch || []).map(p => [p[0], p[1]]);
    const comb = allPts.concat(rampE, rampM, brK5, brEast, brK3);
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, z] of comb) {
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
    const w = maxX - minX, h = maxZ - minZ, pad = 7, vw = 140 - pad * 2, vh = 80 - pad * 2;
    const sc = Math.min(vw / Math.max(1, w), vh / Math.max(1, h));
    const ox = pad + (vw - w * sc) * 0.5, oy = pad + (vh - h * sc) * 0.5;
    const toD = (arr, cl) => arr.map(([x, z], i) => `${i === 0 ? 'M' : 'L'}${(ox + (x - minX) * sc).toFixed(1)},${(oy + (z - minZ) * sc).toFixed(1)}`).join(' ') + (cl ? ' Z' : '');
    const sp = BAYLINE_DATA.spawn || [-920, 194.0];
    const sx = ox + (sp[0] - minX) * sc, sy = oy + (sp[1] - minZ) * sc;
    const lot = BAYLINE_DATA.paLot || { xMin: -1020, xMax: -740, zMin: 185, zMax: 305 };
    const lx = ox + (lot.xMin - minX) * sc, ly = oy + (lot.zMin - minZ) * sc;
    const lw = Math.max(3, (lot.xMax - lot.xMin) * sc), lh = Math.max(2, (lot.zMax - lot.zMin) * sc);
    return `<svg viewBox="0 0 140 80" class="w-full h-20 rounded-lg bg-slate-900/90 border border-white/10">
      <path d="${toD(brK5, false)}" fill="none" stroke="#64748b" stroke-width="1.3" stroke-linecap="round"/>
      <path d="${toD(brEast, false)}" fill="none" stroke="#64748b" stroke-width="1.3" stroke-linecap="round"/>
      <path d="${toD(brK3, false)}" fill="none" stroke="#64748b" stroke-width="1.3" stroke-linecap="round"/>
      <path d="${toD(allPts, true)}" fill="none" stroke="#f97316" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="${toD(rampE, false)}" fill="none" stroke="#38bdf8" stroke-width="1.6" stroke-linecap="round"/>
      <path d="${toD(rampM, false)}" fill="none" stroke="#38bdf8" stroke-width="1.6" stroke-linecap="round"/>
      <rect x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" width="${lw.toFixed(1)}" height="${lh.toFixed(1)}" rx="0.8" fill="#38bdf8" fill-opacity="0.45"/>
      <circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="3.0" fill="#22c55e" stroke="#0f172a" stroke-width="1"/>
    </svg>`;
  } else if (cid === 'shuto' && typeof SHUTO_MAP !== 'undefined' && SHUTO_MAP.segments) {
    const mainSeg = SHUTO_MAP.segments.find(s => s.id === 'main');
    const paSeg = SHUTO_MAP.segments.find(s => s.id === 'pa');
    const wSeg = SHUTO_MAP.segments.find(s => s.id === 'wangan');
    const allPts = [], paPts = [], wPts = [];
    if (mainSeg) for (let i = 0; i < mainSeg.n; i += 24) allPts.push([mainSeg.x[i], mainSeg.z[i]]);
    if (paSeg) for (let i = 0; i < paSeg.n; i += 10) paPts.push([paSeg.x[i], paSeg.z[i]]);
    if (wSeg) for (let i = 0; i < wSeg.n; i += 18) wPts.push([wSeg.x[i], wSeg.z[i]]);
    const evalCR2 = (pts, u) => {
      const M = pts.length, f = Math.max(0, Math.min(M - 1.0001, u * (M - 1)));
      const i1 = Math.floor(f), t = f - i1, t2 = t * t, t3 = t2 * t;
      const p0 = pts[Math.max(0, i1 - 1)], p1 = pts[i1], p2 = pts[Math.min(M - 1, i1 + 1)], p3 = pts[Math.min(M - 1, i1 + 2)];
      const cr = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      return [cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1])];
    };
    const corrLines = [];
    let ovPts = [];
    if (SHUTO_MAP.corridors) {
      Object.keys(SHUTO_MAP.corridors).forEach(k => {
        const spC = SHUTO_MAP.corridors[k];
        if (!spC || !spC.ctrl) return;
        const arr = [];
        for (let s = 0; s <= 44; s++) arr.push(evalCR2(spC.ctrl, s / 44));
        corrLines.push({ k, arr, tun: spC.tunnelRange });
        if (spC.ovalPa) {
          const uM = spC.ovalPa.uMid || 0.22;
          const pM = evalCR2(spC.ctrl, uM);
          const pA = evalCR2(spC.ctrl, Math.max(0, uM - 0.02)), pB = evalCR2(spC.ctrl, Math.min(1, uM + 0.02));
          let tx = pB[0] - pA[0], tz = pB[1] - pA[1];
          const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
          const nx = -tz, nz = tx, lat = spC.ovalPa.latOff || -155;
          const cx = pM[0] + nx * lat, cz = pM[1] + nz * lat;
          const rx = spC.ovalPa.rx || 115, rz = spC.ovalPa.rz || 68;
          for (let a = 0; a < 20; a++) {
            const th = (a / 20) * Math.PI * 2;
            const lx = Math.cos(th) * rx, lz = Math.sin(th) * rz;
            ovPts.push([cx + lx * tx - lz * tz, cz + lx * tz + lz * tx]);
          }
        }
      });
    }
    let comb = allPts.concat(paPts, wPts, ovPts);
    corrLines.forEach(c => { comb = comb.concat(c.arr); });
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, z] of comb) {
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
    const w = maxX - minX, h = maxZ - minZ, pad = 6, vw = 140 - pad * 2, vh = 80 - pad * 2;
    const sc = Math.min(vw / Math.max(1, w), vh / Math.max(1, h));
    const ox = pad + (vw - w * sc) * 0.5, oy = pad + (vh - h * sc) * 0.5;
    const toD = (arr, cl) => arr.map(([x, z], i) => `${i === 0 ? 'M' : 'L'}${(ox + (x - minX) * sc).toFixed(1)},${(oy + (z - minZ) * sc).toFixed(1)}`).join(' ') + (cl ? ' Z' : '');
    const sp = (SHUTO_MAP.spawns && SHUTO_MAP.spawns[0]) || { x: -355, z: 1834 };
    const sx = ox + (sp.x - minX) * sc, sy = oy + (sp.z - minZ) * sc;
    const corrSvg = corrLines.map(c => {
      const col = c.k === 'c1_link' ? '#facc15' : '#38bdf8';
      const wid = c.k === 'c1_link' ? '1.3' : '1.6';
      if (c.tun) {
        const i0 = Math.floor(c.tun[0] * (c.arr.length - 1)), i1 = Math.ceil(c.tun[1] * (c.arr.length - 1));
        return `<path d="${toD(c.arr, false)}" fill="none" stroke="${col}" stroke-width="${wid}" stroke-linecap="round"/><path d="${toD(c.arr.slice(i0, i1 + 1), false)}" fill="none" stroke="#a78bfa" stroke-width="1.6" stroke-dasharray="2.5 2" stroke-linecap="round"/>`;
      }
      return `<path d="${toD(c.arr, false)}" fill="none" stroke="${col}" stroke-width="${wid}" stroke-linecap="round"/>`;
    }).join('');
    const ovSvg = ovPts.length > 2 ? `<path d="${toD(ovPts, true)}" fill="#22c55e" fill-opacity="0.35" stroke="#22c55e" stroke-width="1.4"/>` : '';
    return `<svg viewBox="0 0 140 80" class="w-full h-20 rounded-lg bg-slate-900/90 border border-white/10">
      ${corrSvg}
      ${ovSvg}
      <path d="${toD(allPts, true)}" fill="none" stroke="#f97316" stroke-width="2.0" stroke-linejoin="round"/>
      <path d="${toD(wPts, false)}" fill="none" stroke="#38bdf8" stroke-width="1.7" stroke-linecap="round"/>
      <path d="${toD(paPts, false)}" fill="none" stroke="#22c55e" stroke-width="1.8" stroke-linecap="round"/>
      <circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="2.8" fill="#22c55e" stroke="#0f172a" stroke-width="1"/>
    </svg>`;
  } else if (cid === 'corkscrew') {
    pts = [[180,-40],[165,140],[115,310],[20,430],[-70,475],[-115,395],[-85,255],[-145,160],[-225,185],[-280,110],[-245,-45],[-295,-185],[-430,-245],[-565,-205],[-625,-310],[-605,-455],[-575,-525],[-505,-540],[-450,-585],[-340,-640],[-205,-620],[-75,-525],[30,-445],[125,-490],[225,-460],[250,-365],[215,-230]];
  } else if (cid === 'custom' && typeof customNodes !== 'undefined' && customNodes.length > 2) {
    const step = Math.max(1, Math.floor(customNodes.length / 90));
    for (let i = 0; i < customNodes.length; i += step) pts.push([customNodes[i].x, customNodes[i].z]);
  } else if (cid === 'drag') {
    return `<svg viewBox="0 0 140 80" class="w-full h-20 rounded-lg bg-slate-900/90 border border-white/10">
      <line x1="14" y1="40" x2="126" y2="40" stroke="#f97316" stroke-width="4" stroke-linecap="round"/>
      <line x1="22" y1="32" x2="22" y2="48" stroke="#38bdf8" stroke-width="2.5"/>
      <circle cx="22" cy="40" r="3.5" fill="#22c55e"/>
      <circle cx="122" cy="40" r="3.5" fill="#ef4444"/>
    </svg>`;
  } else {
    // Docks Container Yard schematic
    return `<svg viewBox="0 0 140 80" class="w-full h-20 rounded-lg bg-slate-900/90 border border-white/10">
      <rect x="12" y="10" width="116" height="60" rx="6" fill="none" stroke="#475569" stroke-width="1.5" stroke-dasharray="3 3"/>
      <rect x="26" y="20" width="22" height="10" rx="1.5" fill="#334155"/>
      <rect x="26" y="48" width="22" height="10" rx="1.5" fill="#334155"/>
      <rect x="88" y="22" width="24" height="12" rx="1.5" fill="#334155"/>
      <path d="M58 58 Q70 24 84 44 T106 52" fill="none" stroke="#f97316" stroke-width="2.8" stroke-linecap="round"/>
      <circle cx="58" cy="58" r="3.2" fill="#22c55e"/>
    </svg>`;
  }
  if (pts.length < 2) {
    return `<svg viewBox="0 0 140 80" class="w-full h-20 rounded-lg bg-slate-900/90 border border-white/10"><text x="70" y="44" text-anchor="middle" fill="#64748b" font-size="10">CUSTOM</text></svg>`;
  }
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const [x, z] of pts) {
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  const span = Math.max(1, maxX - minX, maxZ - minZ);
  const w = maxX - minX, h = maxZ - minZ;
  const pad = 10, vw = 140 - pad * 2, vh = 80 - pad * 2;
  const sc = Math.min(vw / Math.max(1, w), vh / Math.max(1, h));
  const ox = pad + (vw - w * sc) * 0.5;
  const oy = pad + (vh - h * sc) * 0.5;
  const dStr = pts.map(([x, z], i) => `${i === 0 ? 'M' : 'L'}${(ox + (x - minX) * sc).toFixed(1)},${(oy + (z - minZ) * sc).toFixed(1)}`).join(' ') + (cid === 'touge' ? '' : ' Z');
  const sx = ox + (pts[0][0] - minX) * sc, sy = oy + (pts[0][1] - minZ) * sc;
  return `<svg viewBox="0 0 140 80" class="w-full h-20 rounded-lg bg-slate-900/90 border border-white/10">
    <path d="${dStr}" fill="none" stroke="#f97316" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>
    <circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="3.4" fill="#22c55e" stroke="#0f172a" stroke-width="1"/>
  </svg>`;
}

function getPreDriveCarOptions() {
  const all = MENU_REGISTRY.quickOptions[0].options;
  if (preDriveStage.mode === 'race') {
    const streetSet = ['hatch', 'coupe', 'crown', 'mitsu_i', 'mitsu_i_cup', 'wagonr_custom', 'kei'];
    const gtrSet = ['r33', 'jdm', 'cc0'];
    const allowed = (nringRaceClass === 'street') ? streetSet : gtrSet;
    return all.filter(o => allowed.includes(o.value));
  }
  return all;
}

function ensureEligiblePreDriveCar() {
  const opts = getPreDriveCarOptions();
  if (!selectCarEl || opts.length === 0) return;
  if (!opts.some(o => o.value === selectCarEl.value)) {
    selectCarEl.value = opts[0].value;
    selectCarEl.dispatchEvent(new Event('change'));
  }
}

function updatePreDriveCarInfo() {
  const opts = getPreDriveCarOptions();
  const val = selectCarEl ? selectCarEl.value : 'r33';
  const idx = Math.max(0, opts.findIndex(o => o.value === val));
  const opt = opts[idx] || opts[0];
  const nm = document.getElementById('pd-car-name');
  const sp = document.getElementById('pd-car-spec');
  const ix = document.getElementById('pd-car-index');
  if (nm) nm.textContent = opt.label;
  if (sp) sp.textContent = opt.spec || opt.code || '';
  if (ix) ix.textContent = `${idx + 1} / ${opts.length}`;
}

function triggerPreDriveCarSwitch(dir) {
  const opts = getPreDriveCarOptions();
  const curVal = selectCarEl ? selectCarEl.value : 'r33';
  const curIdx = Math.max(0, opts.findIndex(o => o.value === curVal));
  const nextIdx = (curIdx + dir + opts.length) % opts.length;
  const nextVal = opts[nextIdx].value;

  // 1. Spawn outgoing clone of current car at center so it physically drives off to the right
  spawnPreDriveOutgoingCar(curVal);

  // 2. Immediately swap active car to nextVal high above, falling under real gravity so it lands right behind the outgoing car's tail
  if (selectCarEl) {
    selectCarEl.value = nextVal;
    selectCarEl.dispatchEvent(new Event('change'));
  }
  if (typeof carRoot !== 'undefined') carRoot.visible = true;
  state.x = 0; state.z = 0; state.yaw = 0;
  state.y = 5.2; state.heave = 0.03; state.pitch = 0.025; state.roll = 0;
  state.pitchVel = 0; state.rollVel = 0;
  state.wheelSteer = [0, 0, 0, 0];
  preDriveStage.inAir = true;
  preDriveStage.fallVy = 0;
  preDriveStage.heaveVel = 0;
  updatePreDriveCarInfo();
  initAudio();
  if (typeof playShiftClunk === 'function') playShiftClunk();
}

function renderPreDriveCourseStep() {
  const box = document.getElementById('pd-course-container');
  if (!box) return;
  if (preDriveStage.mode === 'race') {
    const mapSvg = buildCourseMapSvg('nring');
    box.innerHTML = `
      <div class="flex flex-col sm:flex-row items-center gap-3 bg-[#151a23] border border-white/15 border-t-white/25 rounded-[2px] p-3.5">
        <div class="w-full sm:w-48 shrink-0">${mapSvg}</div>
        <div class="flex-1 text-center sm:text-left">
          <div class="text-sm sm:text-base font-black italic tracking-wide text-slate-100">ニュルニュルブリンク北コース</div>
          <div class="mono text-[10px] text-slate-400">Nyürünyürüring North Loop // 20.75 km</div>
          <div class="flex items-center justify-center sm:justify-start gap-1.5 mt-2.5">
            <span class="mono text-[10px] text-slate-300 font-bold mr-1">周回数:</span>
            ${[1, 2, 3, 5].map(lp => `<button data-pd-lap="${lp}" class="pd-lap-btn px-2.5 py-1 rounded-[2px] text-xs mono font-bold border ${raceTotalLaps === lp ? 'bg-orange-500/25 border-orange-400 text-orange-300' : 'bg-[#0c0f15] border-white/15 text-slate-400 hover:text-white'}">${lp}周</button>`).join('')}
          </div>
        </div>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button data-pd-race="race3" class="umou-card py-3 px-4 text-left flex items-center justify-between group">
          <div><div class="text-sm font-black italic text-slate-100 group-hover:text-orange-400">ROLLING RACE (3 AI)</div><div class="text-[10px] text-slate-400">ローリングスタート・3台</div></div>
          <span class="umou-arrow mono text-xs text-orange-400 font-bold">START →</span>
        </button>
        <button data-pd-race="race5" class="umou-card py-3 px-4 text-left flex items-center justify-between group">
          <div><div class="text-sm font-black italic text-slate-100 group-hover:text-orange-400">ROLLING RACE (5 AI)</div><div class="text-[10px] text-slate-400">ローリングスタート・5台</div></div>
          <span class="umou-arrow mono text-xs text-orange-400 font-bold">START →</span>
        </button>
        <button data-pd-race="street3" class="umou-card py-3 px-4 text-left flex items-center justify-between group">
          <div><div class="text-sm font-black italic text-slate-100 group-hover:text-orange-400">STREET CUP (3 AI)</div><div class="text-[10px] text-slate-400">普通車クラス (~190km/h)</div></div>
          <span class="umou-arrow mono text-xs text-orange-400 font-bold">START →</span>
        </button>
        <button data-pd-race="street5" class="umou-card py-3 px-4 text-left flex items-center justify-between group">
          <div><div class="text-sm font-black italic text-slate-100 group-hover:text-orange-400">STREET CUP (5 AI)</div><div class="text-[10px] text-slate-400">普通車＋カスタム軽勢</div></div>
          <span class="umou-arrow mono text-xs text-orange-400 font-bold">START →</span>
        </button>
      </div>
      <button data-pd-race="watch" class="w-full py-2.5 px-4 rounded-[2px] bg-[#11151d] hover:bg-[#1a202c] border border-white/12 text-center text-xs font-bold text-slate-300 transition">AI観戦モード (WATCH) →</button>
    `;
    box.querySelectorAll('.pd-lap-btn').forEach(lb => {
      lb.addEventListener('click', () => { raceTotalLaps = Number(lb.getAttribute('data-pd-lap')) || 1; renderPreDriveCourseStep(); });
    });
    box.querySelectorAll('[data-pd-race]').forEach(rb => {
      rb.addEventListener('click', () => {
        initAudio();
        const act = rb.getAttribute('data-pd-race');
        preDriveStage.pendingLaunch = { kind: 'race', act };
        if (act === 'watch') {
          nringRaceClass = 'gtr';
          preDriveStage.step = 'time';
        } else {
          nringRaceClass = (act === 'street3' || act === 'street5') ? 'street' : 'gtr';
          ensureEligiblePreDriveCar();
          preDriveStage.step = 'car';
        }
        renderPreDriveStage();
      });
    });
    return;
  }

  const courses = preDriveStage.mode === 'drive'
    ? ['shuto', 'corkscrew', 'nring', 'docks', 'touge', 'custom']
    : (preDriveStage.mode === 'timeattack'
      ? ['shuto', 'corkscrew', 'nring', 'docks', 'touge', 'circuit', 'custom']
      : ['shuto', 'corkscrew', 'nring', 'docks', 'touge', 'circuit', 'drag', 'custom']);
  box.innerHTML = `
    <div class="flex items-center justify-between border-b border-white/10 pb-2">
      <div class="border-b border-white/10 pb-1.5">
        <div class="text-base font-black italic tracking-wide text-slate-100">コース選択</div>
        <div class="text-[11px] text-slate-400">走行するステージを選んでください</div>
      </div>
    </div>
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
      ${courses.map(cid => {
        const c = MENU_REGISTRY.courses[cid];
        if (!c) return '';
        return `<button data-pd-course="${cid}" class="umou-card p-3 text-left flex flex-col gap-2 group">
          <div class="bg-[#0b0e14] border border-white/10 rounded-[2px] p-1">${buildCourseMapSvg(cid)}</div>
          <div class="flex items-center justify-between gap-2">
            <div class="min-w-0">
              <div class="text-sm font-black text-slate-100 group-hover:text-orange-400 truncate">${c.jp}</div>
              <div class="mono text-[10px] text-slate-400 truncate">${c.name}</div>
            </div>
            <span class="umou-arrow mono text-[10px] text-orange-400 font-bold shrink-0 bg-orange-500/10 border border-orange-500/25 px-1.5 py-0.5 rounded-[2px]">${c.spec} →</span>
          </div>
        </button>`;
      }).join('')}
    </div>
  `;
  box.querySelectorAll('[data-pd-course]').forEach(cb => {
    cb.addEventListener('click', () => {
      initAudio();
      const cid = cb.getAttribute('data-pd-course');
      if (cid === 'shuto' && preDriveStage.mode !== 'timeattack') {
        preDriveStage.pendingLaunch = { kind: 'course', cid, spawnId: lastShutoSpawnId || 'pa1' };
        preDriveStage.step = 'shuto_spawn';
      } else {
        preDriveStage.pendingLaunch = { kind: 'course', cid };
        preDriveStage.step = 'time';
      }
      renderPreDriveStage();
    });
  });
}

function launchFromPreDrive(tod) {
  const job = preDriveStage.pendingLaunch;
  clearPreDriveOutgoing();
  preDriveStage.active = false;
  preDriveStage.pendingLaunch = null;
  menuActive = false;
  if (typeof setTimeOfDay === 'function') setTimeOfDay(tod);
  if (job && job.kind === 'race') {
    const act = job.act;
    activeGameMode = act === 'watch' ? 'watch' : 'race';
    syncHudVisibilityForMenu();
    if (act === 'watch') {
      nringRaceClass = 'gtr'; nringAiCount = job.count || 3;
      const bAi = document.getElementById('btn-nring-ai'); if (bAi) bAi.textContent = 'AI: '+nringAiCount+'台';
      startNringWatch();
    } else {
      nringRaceClass = (act === 'street3' || act === 'street5') ? 'street' : 'gtr';
      nringAiCount = (act === 'race5' || act === 'street5') ? 5 : 3;
      const bAi = document.getElementById('btn-nring-ai'); if (bAi) bAi.textContent = `AI: ${nringAiCount}台`;
      startNringRace();
    }
  } else {
    const cid = (job && job.cid) || 'docks';
    activeGameMode = preDriveStage.mode === 'timeattack' ? 'timeattack' : (preDriveStage.mode === 'drive' ? 'drive' : 'drift');
    selectedMenuCourse = cid;
    const course = MENU_REGISTRY.courses[cid] || MENU_REGISTRY.courses.docks;
    if (!userManualTire && selectTireEl) {
      const autoT = (activeGameMode === 'timeattack' || activeGameMode === 'race' || activeGameMode === 'drive') ? 'street' : 'drift';
      selectTireEl.value = autoT;
      liveSettings.tireCompound = autoT;
    }
    if (activeGameMode === 'timeattack') { state.totalScore = 0; state.currentCombo = 0; }
    if (cid === 'custom' || cid === 'nring') {
      course.warp();
      syncHudVisibilityForMenu();
    } else {
      const spId = (job && job.spawnId) || 'pa1';
      runWithLoadingScreen(
        course.name.toUpperCase(),
        `${course.jp} (${course.spec}) 地形・道路データを生成中...`,
        '交通流・シェーダーを最適化中...',
        () => { if (cid === 'shuto') warpToShuto(spId); else course.warp(); syncHudVisibilityForMenu(); }
      );
    }
  }
}

function renderPreDriveShutoSpawnStep() {
  const box = document.getElementById('pd-shuto-spawn-container');
  if (!box) return;
  const spots = [
    { id: 'pa1',       title: 'ウモウ PA (第1パーキング)',     sub: 'PA駐車場内から本線(外回り)へ合流してスタート', tag: '標準 / PA1' },
    { id: 'main_in',   title: '本線 内回り (反対車線)',        sub: '2層高架・対向12kmの本線内回りからスタート',   tag: '反対車線 / INBOUND' },
    { id: 'wangan_in', title: '湾岸線 西行き (反対車線)',      sub: '8.5km 湾岸線・反対車線ストレートからスタート', tag: '反対車線 / WEST' },
    { id: 'oval_pa',   title: '海ほたる オーバル PA (第2PA)',   sub: '東京湾上の海上オーバルPAからスタート',       tag: '海上 / PA2' },
    { id: 'wangan',    title: '湾岸線 東行き ストレート',      sub: '8.2km 超高速ストレート区間からスタート',     tag: '最高速 / WANGAN' },
    { id: 'bridge',    title: 'ベイブリッジ',                  sub: '斜張橋・海上高架エリアからスタート',         tag: '橋梁 / BRIDGE' },
    { id: 'cbd',       title: '都心環状 C1 (銀座・都心部)',     sub: 'ビル群を抜けるテクニカル高架区間',           tag: '都心 / C1' }
  ];
  box.innerHTML = `
    <div class="border-b border-white/15 pb-2">
      <div class="text-base font-black italic tracking-wide text-slate-100">羽毛高速 スタート地点を選択</div>
      <div class="text-[11px] text-slate-400">どこから走り始めるか選んでください</div>
    </div>
    <div class="grid grid-cols-1 gap-2">
      ${spots.map(sp => `
        <button data-shuto-spawn="${sp.id}" class="umou-card p-3 text-left flex items-center justify-between gap-3 group">
          <div class="min-w-0">
            <div class="text-sm font-black text-slate-100 group-hover:text-orange-400">${sp.title}</div>
            <div class="text-[11px] text-slate-400">${sp.sub}</div>
          </div>
          <span class="mono text-[10px] font-bold text-orange-400 bg-orange-500/10 border border-orange-500/25 px-2 py-0.5 rounded-[2px] shrink-0">${sp.tag} →</span>
        </button>
      `).join('')}
    </div>
  `;
  box.querySelectorAll('[data-shuto-spawn]').forEach(btn => {
    btn.addEventListener('click', () => {
      initAudio();
      const spId = btn.getAttribute('data-shuto-spawn') || 'pa1';
      lastShutoSpawnId = spId;
      if (!preDriveStage.pendingLaunch) preDriveStage.pendingLaunch = { kind: 'course', cid: 'shuto' };
      preDriveStage.pendingLaunch.spawnId = spId;
      preDriveStage.step = 'time';
      renderPreDriveStage();
    });
  });
}

function renderPreDriveStage() {
  const badge = document.getElementById('pd-mode-badge');
  if (badge) badge.textContent = preDriveStage.mode === 'timeattack' ? 'TIME ATTACK' : (preDriveStage.mode === 'race' ? 'RACE' : (preDriveStage.mode === 'drive' ? 'DRIVE' : 'DRIFT'));
  ['car', 'trans', 'course', 'shuto_spawn', 'time'].forEach(stName => {
    const el = document.getElementById('pd-step-' + stName);
    if (!el) return;
    const isCur = (preDriveStage.step === stName);
    el.classList.toggle('hidden', !isCur);
    if (isCur) {
      el.classList.remove('pd-step-anim');
      void el.offsetWidth;
      el.classList.add('pd-step-anim');
    }
  });
  const pillsEl = document.getElementById('pd-step-pills');
  if (pillsEl) {
    const order = preDriveStage.mode === 'race'
      ? [['course', '1. レース'], ['car', '2. 車種'], ['trans', '3. AT/MT'], ['time', '4. 昼/夜']]
      : [['car', '1. 車種'], ['trans', '2. AT/MT'], ['course', '3. コース'], ['time', '4. 昼/夜']];
    pillsEl.innerHTML = order.map(([k, lbl], idx) =>
      `${idx > 0 ? '<span class="text-slate-600">/</span>' : ''}<span data-pd-pill="${k}" class="${preDriveStage.step === k ? 'text-orange-400' : 'text-slate-500'}">${lbl}</span>`
    ).join('');
  }
  if (preDriveStage.step === 'car') updatePreDriveCarInfo();
  if (preDriveStage.step === 'course') renderPreDriveCourseStep();
  if (preDriveStage.step === 'shuto_spawn') renderPreDriveShutoSpawnStep();
  syncHudVisibilityForMenu();
}

function enterPreDriveStage(mode) {
  clearPreDriveOutgoing();
  const menuEl = document.getElementById('main-menu-overlay');
  const pdEl = document.getElementById('pre-drive-overlay');
  const finishEnter = () => {
    if (menuEl) menuEl.classList.remove('menu-leaving');
    preDriveStage.active = true;
    preDriveStage.mode = mode;
    preDriveStage.step = (mode === 'race') ? 'course' : 'car';
    preDriveStage.pendingLaunch = null;
    preDriveStage.inAir = false;
    preDriveStage.fallVy = 0;
    preDriveStage.heaveVel = 0;
    state.x = 0; state.y = 0; state.z = 0; state.yaw = 0;
    state.pitch = 0; state.roll = 0; state.heave = 0;
    state.pitchVel = 0; state.rollVel = 0;
    state.wheelSteer = [0, 0, 0, 0];
    if (pdEl) pdEl.classList.add('pd-entering');
    renderPreDriveStage();
    requestAnimationFrame(() => { if (pdEl) pdEl.classList.remove('pd-entering'); });
  };
  if (menuEl && !menuEl.classList.contains('hidden')) {
    menuEl.classList.add('menu-leaving');
    setTimeout(finishEnter, 230);
  } else {
    finishEnter();
  }
}

function updatePreDriveStage(dt) {
  if (!menuActive || !preDriveStage.active) return;

  // 1. Physical drive-away of the outgoing car (steering slightly right & accelerating forward-right)
  const out = preDriveStage.outgoing;
  if (out) {
    out.timer += dt;
    out.steer += (-0.24 - out.steer) * Math.min(1, 14 * dt);
    out.speed += 12.5 * dt;
    const yawRate = (out.speed / 2.72) * Math.tan(out.steer);
    out.yaw += yawRate * dt;
    out.x += Math.sin(out.yaw) * out.speed * dt;
    out.z += Math.cos(out.yaw) * out.speed * dt;
    out.wheelSpin += (out.speed / 0.33) * dt;
    out.root.position.set(out.x, out.y, out.z);
    out.root.rotation.y = out.yaw;
    out.chassis.rotation.x = -0.022 * Math.min(1, out.timer * 6);
    out.chassis.rotation.z = 0.014 * Math.min(1, out.timer * 5);
    for (let i = 0; i < 4; i++) {
      const w = out.wheels[i];
      if (!w) continue;
      if (w.isFront) w.piv.rotation.y = out.steer;
      if (w.spin) w.spin.rotation.x = out.wheelSpin;
    }
    if (out.timer > 1.25) clearPreDriveOutgoing();
  }

  // 2. Physical gravity drop + real spring-damper suspension compression on incoming car
  if (preDriveStage.inAir) {
    preDriveStage.fallVy -= 20.0 * dt;
    state.y += preDriveStage.fallVy * dt;
    if (state.y <= 0) {
      state.y = 0;
      preDriveStage.inAir = false;
      preDriveStage.heaveVel = preDriveStage.fallVy * 0.42;
      state.pitchVel = 0.32;
      state.rollVel = (Math.random() - 0.5) * 0.18;
      preDriveStage.fallVy = 0;
      if (typeof playImpactSound === 'function') playImpactSound(0.42);
    }
  } else {
    // Real 2nd-order spring-damper bounce & settle
    const omega0 = 17.0, zeta = 0.42;
    const accH = -(omega0 * omega0) * (state.heave || 0) - 2.0 * zeta * omega0 * preDriveStage.heaveVel;
    preDriveStage.heaveVel += accH * dt;
    state.heave = THREE.MathUtils.clamp((state.heave || 0) + preDriveStage.heaveVel * dt, -0.085, 0.055);
    state.pitchVel = (state.pitchVel || 0) + (-140 * (state.pitch || 0) - 11 * (state.pitchVel || 0)) * dt;
    state.pitch = (state.pitch || 0) + state.pitchVel * dt;
    state.rollVel = (state.rollVel || 0) + (-140 * (state.roll || 0) - 11 * (state.rollVel || 0)) * dt;
    state.roll = (state.roll || 0) + state.rollVel * dt;
  }
}

document.getElementById('btn-pd-prev')?.addEventListener('click', () => triggerPreDriveCarSwitch(-1));
document.getElementById('btn-pd-next')?.addEventListener('click', () => triggerPreDriveCarSwitch(1));
document.getElementById('btn-pd-confirm-car')?.addEventListener('click', () => {
  clearPreDriveOutgoing();
  state.x = 0; state.y = 0; state.z = 0; state.yaw = 0; state.heave = 0; state.pitch = 0; state.roll = 0;
  state.pitchVel = 0; state.rollVel = 0;
  state.wheelSteer = [0, 0, 0, 0];
  preDriveStage.inAir = false;
  preDriveStage.fallVy = 0;
  preDriveStage.heaveVel = 0;
  preDriveStage.step = 'trans';
  renderPreDriveStage();
});
document.getElementById('btn-pd-trans-at')?.addEventListener('click', () => {
  setTransmissionMode(false);
  preDriveStage.step = (preDriveStage.mode === 'race') ? 'time' : 'course';
  renderPreDriveStage();
});
document.getElementById('btn-pd-trans-mt')?.addEventListener('click', () => {
  setTransmissionMode(true);
  preDriveStage.step = (preDriveStage.mode === 'race') ? 'time' : 'course';
  renderPreDriveStage();
});
document.getElementById('btn-pd-time-day')?.addEventListener('click', () => { initAudio(); launchFromPreDrive('day'); });
document.getElementById('btn-pd-time-night')?.addEventListener('click', () => { initAudio(); launchFromPreDrive('night'); });

document.getElementById('btn-pd-back')?.addEventListener('click', () => {
  if (preDriveStage.mode === 'race') {
    if (preDriveStage.step === 'time') {
      preDriveStage.step = (preDriveStage.pendingLaunch && preDriveStage.pendingLaunch.act === 'watch') ? 'course' : 'trans';
      renderPreDriveStage();
      return;
    } else if (preDriveStage.step === 'trans') {
      preDriveStage.step = 'car';
      renderPreDriveStage();
      return;
    } else if (preDriveStage.step === 'car') {
      preDriveStage.step = 'course';
      renderPreDriveStage();
      return;
    }
  } else if (preDriveStage.step === 'time') {
    preDriveStage.step = (preDriveStage.pendingLaunch && preDriveStage.pendingLaunch.cid === 'shuto') ? 'shuto_spawn' : 'course';
    renderPreDriveStage();
    return;
  } else if (preDriveStage.step === 'shuto_spawn') {
    preDriveStage.step = 'course';
    renderPreDriveStage();
    return;
  } else if (preDriveStage.step === 'course') {
    preDriveStage.step = 'trans';
    renderPreDriveStage();
    return;
  } else if (preDriveStage.step === 'trans') {
    preDriveStage.step = 'car';
    renderPreDriveStage();
    return;
  }
  {
    preDriveStage.active = false;
    clearPreDriveOutgoing();
    preDriveStage.inAir = false;
    state.x = 0; state.y = 0; state.z = 0; state.yaw = 0; state.heave = 0; state.pitch = 0;
    state.wheelSteer = [0, 0, 0, 0];
    menuSubMode = null;
    renderMainMenu();
    syncHudVisibilityForMenu();
  }
});

document.querySelectorAll('.sketch-mode-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const m = btn.getAttribute('data-sketch-mode');
    if (m === 'drive' || m === 'timeattack' || m === 'race' || m === 'drift') {
      enterPreDriveStage(m);
    } else {
      menuSubMode = m;
      renderMainMenu();
    }
  });
});
if (btnMenuBackEl) btnMenuBackEl.addEventListener('click', () => { menuSubMode = null; renderMainMenu(); });

