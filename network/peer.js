'use strict';
function escHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function genMpCode() {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let out = '';
  for (let i = 0; i < 5; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

const mpState = {
  active: false,
  role: null, // 'host' | 'guest'
  phase: 'idle', // 'idle' | 'connecting' | 'lobby' | 'countdown' | 'racing'
  roomCode: '',
  roomName: '',
  isPublic: false,
  maxPlayers: 16,
  pubPeer: null,
  publicRooms: [],
  scanningPublic: false,
  peer: null,
  hostConn: null,
  conns: new Map(), // host: peerId -> { conn, slot, lastSeen, pingMs }
  players: new Map(), // id -> { id, slot, name, car, color, ready, pingMs, isHost, lap, prog, fin, finMs }
  remotes: new Map(), // id -> { mesh, wheels, brakeMat, shadow, labelSprite, snapBuf, lastSeq, x, y, z, yaw, pitch, roll, vx, vz, speed, wheelSpinAngle, car, color, name }
  myId: '',
  mySlot: 0,
  myName: UmouSettings.get('mpName', '') || ('Driver-' + Math.floor(100 + Math.random() * 900)),
  myColor: 0xe2e8f0,
  myReady: false,
  course: 'docks',
  mode: 'freerun', // 'freerun' | 'race'
  laps: 1,
  collision: false, // false = ghost, true = clean contact
  statusMsg: '',
  statusErr: false,
  seqOut: 0,
  lastPoseSentMs: 0,
  lastWorldSentMs: 0, lastTrafficSentMs: 0, trafficSeqOut: 0, trafficSeqIn: -1, trafficSnap: null,
  lastHeartbeatMs: 0,
  lastPingMs: 0,
  pingMs: 0,
  countdownEndMs: 0,
  raceStartMs: 0,
  spawnGhostUntil: 0,
  myLap: 1,
  myProg: 0,
  myFin: false,
  myFinMs: 0,
  prevNodeIdx: 0,
  lastHostSeenMs: 0,
  chatLog: [],
  heartbeatTimer: 0,
  standingsOpen: false,
  chatOpen: false
};

const MP_ALLOWED_CARS = new Set(['r33', 'jdm', 'kei', 'cc0', 'hatch', 'coupe', 'crown', 'mitsu_i', 'mitsu_i_cup', 'wagonr_custom']);
const MP_ALLOWED_COURSES = new Set(MP_COURSE_LIST.map(c => c.id));
function mpWrapAnglePi(a) {
  let x = Number(a);
  if (!Number.isFinite(x)) return 0;
  x = ((x + Math.PI) % (Math.PI * 2) + (Math.PI * 2)) % (Math.PI * 2) - Math.PI;
  return x;
}
function mpSanitizeNum(v, min, max, fallback = 0) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return n < min ? min : (n > max ? max : n);
}
function mpSanitizeName(v) {
  return String(v || 'Driver').replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 12) || 'Driver';
}
function mpSanitizeChat(v) {
  return String(v || '').replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 80);
}
function mpValidateGuestPose(entry, pl, rem, pkt, nowMs) {
  if (!entry || !pl) return null;
  if (!entry.rl) entry.rl = { lastPoseMs: 0, lastChatMs: 0, lastProfMs: 0, strikes: 0, lastX: null, lastZ: null, lastPoseT: 0, verifiedLap: 1 };
  const rl = entry.rl;
  if (nowMs - rl.lastPoseMs < 18) return null;
  rl.lastPoseMs = nowMs;

  const x = mpSanitizeNum(pkt.x, -25000, 25000, NaN);
  const y = mpSanitizeNum(pkt.y, -500, 1500, NaN);
  const z = mpSanitizeNum(pkt.z, -25000, 25000, NaN);
  const vx = mpSanitizeNum(pkt.vx, -145, 145, 0);
  const vz = mpSanitizeNum(pkt.vz, -145, 145, 0);
  const spd = mpSanitizeNum(pkt.spd, 0, 145, Math.hypot(vx, vz));
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
    rl.strikes++;
    return null;
  }

  if (mpState.phase === 'countdown') {
    const gp = getMpGridPose(mpState.course, pl.slot);
    if (Math.hypot(x - gp.x, z - gp.z) > 4.5) {
      rl.strikes++;
      return null;
    }
  } else if (rl.lastX !== null && (nowMs - (mpState.raceStartMs || 0) > 3500)) {
    const dtS = Math.max(0.02, (nowMs - rl.lastPoseT) * 0.001);
    const dist = Math.hypot(x - rl.lastX, z - rl.lastZ);
    const impliedSpd = dist / dtS;
    if ((dist > 45 && dtS < 0.5) || impliedSpd > 140) {
      rl.strikes++;
      if (rl.strikes === 5) mpAddChat('ANTI-CHEAT', `${pl.name} に異常速度/テレポートを検知`, pl.slot);
      return null;
    }
  }
  rl.lastX = x; rl.lastZ = z; rl.lastPoseT = nowMs;
  rl.strikes = Math.max(0, rl.strikes - 0.05);

  let lap = mpSanitizeNum(pkt.lap, 1, 99, 1) | 0;
  let prog = mpSanitizeNum(pkt.prog, 0, 1e7, 0);
  let fin = !!pkt.fin;
  let finMs = mpSanitizeNum(pkt.finMs, 0, 3600000, 0);
  if (mpState.mode === 'race' && mpState.phase === 'racing') {
    if (lap > rl.verifiedLap + 1) lap = rl.verifiedLap;
    else rl.verifiedLap = Math.max(rl.verifiedLap, lap);
    const minLapMs = mpState.course === 'nring' ? 120000 : (mpState.course === 'bayline' || mpState.course === 'shuto' ? 65000 : 12000);
    if (fin && (nowMs - mpState.raceStartMs) < minLapMs * mpState.laps) {
      fin = false; finMs = 0;
      rl.strikes++;
    }
  }

  return {
    x, y, z, vx, vz, spd,
    yaw: mpWrapAnglePi(pkt.yaw),
    pitch: mpSanitizeNum(pkt.pitch, -1.5, 1.5, 0),
    roll: mpSanitizeNum(pkt.roll, -1.5, 1.5, 0),
    steer: mpSanitizeNum(pkt.steer, -1.2, 1.2, 0),
    brk: !!pkt.brk,
    lap, prog, fin, finMs
  };
}

const mpHudEl = document.getElementById('mp-ingame-hud');
const mpCountdownEl = document.getElementById('mp-countdown');
const mpCountdownTextEl = document.getElementById('mp-countdown-text');

function mpToast(msg) {
  const el = document.getElementById('mp-hud-toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(mpToast._t);
  mpToast._t = setTimeout(() => el.classList.add('hidden'), 3200);
}

function mpAddChat(name, text, slot) {
  const cleanName = String(name || 'Driver').slice(0, 14);
  const cleanText = String(text || '').slice(0, 80);
  if (!cleanText) return;
  mpState.chatLog.push({ name: cleanName, text: cleanText, color: MP_SLOT_COLORS[(slot || 0) % MP_SLOT_COLORS.length] });
  if (mpState.chatLog.length > 24) mpState.chatLog.shift();
  const logEl = document.getElementById('mp-hud-chat-log');
  if (logEl) {
    logEl.innerHTML = mpState.chatLog.map(m => `<div><span class="font-bold" style="color:${m.color}">${escHtml(m.name)}:</span> <span>${escHtml(m.text)}</span></div>`).join('');
    logEl.scrollTop = logEl.scrollHeight;
  }
  mpToast(`${cleanName}: ${cleanText}`);
}

function makeNameplateSprite(name, slot) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 48;
  const ctx = c.getContext('2d');
  const label = String(name || 'Driver').slice(0, 12);
  const dotCol = MP_SLOT_COLORS[(slot || 0) % 6];
  ctx.font = '600 22px system-ui, -apple-system, sans-serif';
  const tw = ctx.measureText(label).width;
  const startX = Math.max(18, (256 - (tw + 16)) * 0.5);
  // Clean floating text with subtle shadow and small slot dot (no heavy bordered box)
  ctx.fillStyle = dotCol;
  ctx.beginPath();
  ctx.arc(startX + 4, 24, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = 'rgba(0,0,0,0.88)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 1;
  ctx.fillStyle = 'rgba(248,250,252,0.95)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, startX + 14, 24);
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(1.25, 0.24, 1);
  sp.position.set(0, 1.66, 0);
  return sp;
}

function disposeRemoteMesh(rem) {
  if (!rem) return;
  if (rem.root && rem.root.parent) rem.root.parent.remove(rem.root);
  if (rem.root) {
    rem.root.traverse((o) => {
      if (o.material) {
        if (o.material.map && o.isSprite) o.material.map.dispose();
        if (o.material !== jdmBrakeMat && o.material !== r33BrakeMat && o.material !== streetBrakeMat && o.material !== keiBrakeMat) {
          // Keep shared base textures, dispose cloned material safely
          if (typeof o.material.dispose === 'function' && o.userData && o.userData.clonedMat) o.material.dispose();
        }
      }
    });
  }
}

function buildRemotePlayerMesh(player) {
  const root = new THREE.Group();
  root.rotation.order = 'YXZ';
  const chassis = new THREE.Group();
  chassis.rotation.order = 'YXZ';
  root.add(chassis);
  const shadow = carContactShadowMesh.clone();
  shadow.material = carContactShadowMesh.material.clone();
  shadow.userData.clonedMat = true;
  root.add(shadow);

  const srcMap = {
    r33: r33Group, jdm: jdmGroup, cc0: (cc0Loaded ? cc0Group : jdmGroup),
    hatch: hatchGroup, coupe: coupeGroup, crown: crownGroup,
    mitsu_i: mitsuIGroup, mitsu_i_cup: mitsuIGroup,
    wagonr_custom: wagonrGroup, kei: keiGroup
  };
  const srcGroup = srcMap[player.car] || r33Group;
  const clone = srcGroup.clone();
  clone.visible = true;
  if (player.car === 'mitsu_i' || player.car === 'mitsu_i_cup') {
    const aeroSub = clone.getObjectByName('mitsuICupAero');
    if (aeroSub) aeroSub.visible = (player.car === 'mitsu_i_cup');
  }

  const brakeMat = new THREE.MeshStandardMaterial({ color: 0x7a0d12, emissive: 0xff1616, emissiveIntensity: 0.15, roughness: 0.12, metalness: 0.15 });
  let clonedPaintMat = null;
  const paintHex = player.color ?? 0xe2e8f0;
  const basePaintRefs = [r33PaintMatRef, jdmPaintMatRef, keiPaintMatRef, hatchGroup.userData.paintMat, coupeGroup.userData.paintMat, crownGroup.userData.paintMat, mitsuIGroup.userData.paintMat, wagonrGroup.userData.paintMat];

  clone.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = false;
    obj.receiveShadow = false;
    const m = obj.material;
    if (!m) return;
    if (m === jdmBrakeMat || m === r33BrakeMat || m === streetBrakeMat || m === keiBrakeMat) {
      obj.material = brakeMat;
    } else if (basePaintRefs.includes(m) || streetPaintMats.includes(m)) {
      if (!clonedPaintMat) {
        clonedPaintMat = m.clone();
        clonedPaintMat.color.setHex(paintHex);
      }
      obj.material = clonedPaintMat;
      obj.userData.clonedMat = true;
    }
  });

  const wheels = ['FL', 'FR', 'RL', 'RR'].map((tag) => {
    const piv = clone.getObjectByName('aiWheel_' + tag);
    return piv ? { piv, spin: piv.getObjectByName('aiWheelSpin'), isFront: tag[0] === 'F' } : null;
  });

  chassis.add(clone);
  const labelSprite = makeNameplateSprite(player.name, player.slot);
  if (labelSprite) root.add(labelSprite);
  scene.add(root);

  return {
    root, chassis, shadow, brakeMat, wheels, labelSprite,
    car: player.car, color: paintHex, name: player.name, slot: player.slot,
    snapBuf: [], lastSeq: -1,
    x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, vx: 0, vz: 0, speed: 0, wheelSpinAngle: 0
  };
}

function syncRemoteMeshes() {
  for (const [pid, rem] of mpState.remotes.entries()) {
    const pl = mpState.players.get(pid);
    if (!pl || pid === mpState.myId) {
      disposeRemoteMesh(rem);
      mpState.remotes.delete(pid);
    }
  }
  for (const [pid, pl] of mpState.players.entries()) {
    if (pid === mpState.myId) continue;
    const existing = mpState.remotes.get(pid);
    if (!existing || existing.car !== pl.car || existing.color !== pl.color || existing.name !== pl.name || existing.slot !== pl.slot) {
      if (existing) disposeRemoteMesh(existing);
      const built = buildRemotePlayerMesh(pl);
      if (existing) {
        built.snapBuf = existing.snapBuf;
        built.lastSeq = existing.lastSeq;
        built.x = existing.x; built.y = existing.y; built.z = existing.z;
        built.yaw = existing.yaw;
      }
      built.root.visible = (mpState.phase === 'countdown' || mpState.phase === 'racing');
      mpState.remotes.set(pid, built);
    } else {
      existing.root.visible = (mpState.phase === 'countdown' || mpState.phase === 'racing');
    }
  }
}

function getMpGridPose(courseId, slotIdx) {
  const col = slotIdx % 2 === 0 ? -2.1 : 2.1;
  const row = Math.floor(slotIdx / 2);
  const backM = row * 7.5;
  if (courseId === 'nring' && nringBuilt && nringNodes.length > 0) {
    const N = nringNodes.length;
    const baseIdx = ((N - 245) % N + N) % N;
    const idx = ((baseIdx - row * 4) % N + N) % N;
    const nd = nringNodes[idx];
    const lat = col * 0.95;
    return {
      x: nd.x + nd.nx * lat,
      y: nd.y + nringCross(nd, lat),
      z: nd.z + nd.nz * lat,
      yaw: Math.atan2(nd.tx, nd.tz),
      nodeIdx: idx
    };
  }
  if (courseId === 'circuit' && circuitNodes && circuitNodes.length > 0) {
    const N = circuitNodes.length;
    const idx = ((N - Math.round(backM / 2.5)) % N + N) % N;
    const nd = circuitNodes[idx];
    return { x: nd.x + nd.nx * col, y: nd.y, z: nd.z + nd.nz * col, yaw: Math.atan2(nd.tx, nd.tz), nodeIdx: idx };
  }
  if (courseId === 'touge' && tougeNodes && tougeNodes.length > 0) {
    const nd = tougeNodes[0];
    const nx = -nd.tz, nz = nd.tx;
    return {
      x: nd.x - nd.tx * backM + nx * (col * 0.72),
      y: nd.y,
      z: nd.z - nd.tz * backM + nz * (col * 0.72),
      yaw: Math.atan2(nd.tx, nd.tz),
      nodeIdx: 0
    };
  }
  if (courseId === 'bayline' && baylineBuilt && baylineNodes.length > 0) {
    const N = baylineNodes.length;
    const idx = ((N - row * 4) % N + N) % N;
    const nd = baylineNodes[idx];
    const lat = col * 0.95;
    return { x: nd.x + nd.nx * lat, y: nd.y + Math.sin(nd.bank || 0) * lat, z: nd.z + nd.nz * lat, yaw: Math.atan2(nd.tx, nd.tz), nodeIdx: idx };
  }
  if (courseId === 'shuto' && shutoBuilt && shutoNodes.length > 0) {
    const N = shutoNodes.length;
    const idx = ((N - row * 4) % N + N) % N;
    const nd = shutoNodes[idx];
    const lat = col * 0.95;
    return { x: nd.x + nd.nx * lat, y: nd.y + (nd.e || 0) * lat, z: nd.z + nd.nz * lat, yaw: Math.atan2(nd.tx, nd.tz), nodeIdx: idx };
  }
  if (courseId === 'drag') {
    return { x: 424 - backM, y: 0, z: -6 + col * 0.9, yaw: Math.PI / 2, nodeIdx: 0 };
  }
  // docks default
  return { x: col, y: 0, z: -backM, yaw: 0, nodeIdx: 0 };
}

function applyMpSpawnPose() {
  const gp = getMpGridPose(mpState.course, mpState.mySlot);
  state.x = gp.x; state.y = gp.y; state.z = gp.z;
  state.physY = gp.y; state.vy = 0;
  state.vx = 0; state.vz = 0;
  state.yaw = gp.yaw; state.yawRate = 0;
  state.pitch = 0; state.roll = 0; state.heave = 0; state.heaveVel = 0;
  state.prevRoadYValid = false; state.smoothRoadVyInit = false;
  state.contactScale = 1.0;
  spatialWarpPending = true;
  resetDynamicState();
  mpState.spawnGhostUntil = performance.now() + 2600;
  mpState.myLap = 1;
  mpState.myProg = 0;
  mpState.myFin = false;
  mpState.myFinMs = 0;
  mpState.prevNodeIdx = gp.nodeIdx || 0;
}

function warpToMpCourse(courseId, afterWarp) {
  const c = MENU_REGISTRY.courses[courseId] || MENU_REGISTRY.courses.docks;
  if (courseId === 'nring' && !nringBuilt) {
    window.__pendingMpWarpCallback = afterWarp;
    c.warp();
    return;
  }
  c.warp();
  if (afterWarp) afterWarp();
}

function mpSend(conn, obj) {
  if (!conn || !conn.open) return false;
  try {
    if (conn.dataChannel && conn.dataChannel.bufferedAmount > 49152 && (obj.t === 'pose' || obj.t === 'world' || obj.t === 'traffic')) return false;
    conn.send(obj);
    return true;
  } catch (e) {
    return false;
  }
}

function mpBroadcast(obj, excludePeerId = null) {
  for (const [pid, entry] of mpState.conns.entries()) {
    if (pid !== excludePeerId) mpSend(entry.conn, obj);
  }
}

function mpRosterPayload() {
  return {
    t: 'roster',
    roomName: mpState.roomName,
    isPublic: !!mpState.isPublic,
    maxPlayers: mpState.maxPlayers || MP_MAX_PLAYERS,
    course: mpState.course,
    mode: mpState.mode,
    laps: mpState.laps,
    collision: mpState.collision,
    physicsMode: mpState.physicsMode || liveSetup.physicsMode || 'real',
    phase: mpState.phase,
    countdownEndMs: mpState.countdownEndMs,
    players: Array.from(mpState.players.values())
  };
}

const MP_ICE_CONFIG = {
  iceCandidatePoolSize: 8,
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun3.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' }
  ]
};
let mpPubBc = null;
function ensurePubBroadcastListener() {
  if (mpPubBc || typeof BroadcastChannel === 'undefined') return;
  try {
    mpPubBc = new BroadcastChannel('umou-pub-rooms-v1');
    mpPubBc.onmessage = (ev) => {
      const msg = ev && ev.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.t === 'pub_query' && mpState.active && mpState.role === 'host' && mpState.isPublic) {
        mpPubBc.postMessage({
          t: 'pub_announce',
          code: mpState.roomCode,
          name: mpState.roomName || (mpState.myName + 'のルーム'),
          host: mpState.myName,
          course: mpState.course,
          mode: mpState.mode,
          count: mpState.players.size,
          max: mpState.maxPlayers || MP_MAX_PLAYERS,
          local: (mpState.roomCode === 'LOCAL')
        });
      } else if (msg.t === 'pub_announce' && msg.code) {
        if (!mpState.publicRooms.some(r => r.code === msg.code)) {
          mpState.publicRooms.push({
            code: String(msg.code).slice(0, 12),
            name: String(msg.name || 'OPEN ROOM').slice(0, 20),
            host: String(msg.host || 'Host').slice(0, 12),
            course: String(msg.course || 'docks'),
            mode: String(msg.mode || 'freerun'),
            count: Number(msg.count) || 1,
            max: Number(msg.max) || MP_MAX_PLAYERS
          });
          if (menuActive && menuSubMode === 'multiplayer' && !mpState.active) renderMpLobbyView();
        }
      }
    };
  } catch (e) {}
}
ensurePubBroadcastListener();

function stopPublicBeacon() {
  if (mpState.pubPeer) { try { mpState.pubPeer.destroy(); } catch (e) {} mpState.pubPeer = null; }
}

function syncPublicBeacon() {
  if (!mpState.active || mpState.role !== 'host' || !mpState.isPublic || typeof window.Peer === 'undefined') {
    stopPublicBeacon();
    return;
  }
  if (mpPubBc) {
    try {
      mpPubBc.postMessage({
        t: 'pub_announce',
        code: mpState.roomCode,
        name: mpState.roomName || (mpState.myName + 'のルーム'),
        host: mpState.myName,
        course: mpState.course,
        mode: mpState.mode,
        count: mpState.players.size,
        max: mpState.maxPlayers || MP_MAX_PLAYERS
      });
    } catch (_) {}
  }
  if (mpState.pubPeer && !mpState.pubPeer.destroyed) return;
  let slotTry = 1;
  const tryClaim = () => {
    if (!mpState.active || mpState.role !== 'host' || !mpState.isPublic || slotTry > MP_PUB_SLOTS) return;
    const pubId = MP_PUB_PREFIX + slotTry;
    slotTry++;
    const bp = new window.Peer(pubId, { host: '0.peerjs.com', port: 443, path: '/', secure: true, config: MP_ICE_CONFIG });
    mpState.pubPeer = bp;
    bp.on('disconnected', () => {
      if (mpState.pubPeer === bp && mpState.active && mpState.isPublic && !bp.destroyed) {
        try { bp.reconnect(); } catch (_) {}
      }
    });
    bp.on('connection', (c) => {
      c.on('data', (pkt) => {
        if (pkt && pkt.t === 'probe') {
          try {
            c.send({
              t: 'probe_info',
              code: mpState.roomCode,
              name: mpState.roomName || (mpState.myName + 'のルーム'),
              host: mpState.myName,
              course: mpState.course,
              mode: mpState.mode,
              count: mpState.players.size,
              max: mpState.maxPlayers || MP_MAX_PLAYERS
            });
          } catch (_) {}
          setTimeout(() => { try { c.close(); } catch (_) {} }, 350);
        }
      });
    });
    bp.on('error', (err) => {
      if (mpState.pubPeer === bp) {
        try { bp.destroy(); } catch (_) {}
        mpState.pubPeer = null;
        if (err && err.type === 'unavailable-id') tryClaim();
      }
    });
  };
  tryClaim();
}

function mpScanPublicRooms() {
  if (mpState.scanningPublic) return;
  mpState.scanningPublic = true;
  mpState.lastPublicScanMs = performance.now();
  mpState.publicRooms = [];
  if (mpPubBc) {
    try { mpPubBc.postMessage({ t: 'pub_query' }); } catch (_) {}
  }
  if (typeof window.Peer === 'undefined') {
    mpState.scanningPublic = false;
    if (menuActive && menuSubMode === 'multiplayer' && !mpState.active) renderMpLobbyView();
    return;
  }
  if (menuActive && menuSubMode === 'multiplayer' && !mpState.active) renderMpLobbyView();
  const scanner = new window.Peer(undefined, { host: '0.peerjs.com', port: 443, path: '/', secure: true, config: MP_ICE_CONFIG });
  let finished = 0;
  let closed = false;
  const finishScan = () => {
    if (closed) return;
    closed = true;
    clearTimeout(overallTimer);
    mpState.scanningPublic = false;
    try { scanner.destroy(); } catch (_) {}
    if (menuActive && menuSubMode === 'multiplayer' && !mpState.active) renderMpLobbyView();
  };
  const doneOne = () => {
    finished++;
    if (finished >= MP_PUB_SLOTS) finishScan();
  };
  const overallTimer = setTimeout(finishScan, 7000);
  scanner.on('open', () => {
    for (let k = 1; k <= MP_PUB_SLOTS; k++) {
      const c = scanner.connect(MP_PUB_PREFIX + k, { reliable: true, serialization: 'json' });
      let slotDone = false;
      const finSlot = () => { if (!slotDone) { slotDone = true; clearTimeout(tmr); doneOne(); } };
      const tmr = setTimeout(() => { try { c.close(); } catch (_) {} finSlot(); }, 4500);
      c.on('open', () => { try { c.send({ t: 'probe' }); } catch (_) {} });
      c.on('data', (pkt) => {
        if (pkt && pkt.t === 'probe_info' && pkt.code) {
          if (!mpState.publicRooms.some(r => r.code === pkt.code)) {
            mpState.publicRooms.push({
              code: String(pkt.code).slice(0, 12),
              name: String(pkt.name || 'OPEN ROOM').slice(0, 20),
              host: String(pkt.host || 'Host').slice(0, 12),
              course: String(pkt.course || 'docks'),
              mode: String(pkt.mode || 'freerun'),
              count: Number(pkt.count) || 1,
              max: Number(pkt.max) || MP_MAX_PLAYERS
            });
            if (menuActive && menuSubMode === 'multiplayer' && !mpState.active) renderMpLobbyView();
          }
          setTimeout(() => { try { c.close(); } catch (_) {} finSlot(); }, 100);
        }
      });
      c.on('error', finSlot);
    }
  });
  scanner.on('error', (err) => {
    if (err && err.type === 'peer-unavailable') {
      doneOne();
      return;
    }
    finishScan();
  });
}

