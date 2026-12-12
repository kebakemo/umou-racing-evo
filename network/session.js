'use strict';
function destroyMpSession(silentMsg = '') {
  if (mpState.bc) {
    try {
      if (mpState.role === 'host') mpState.bc.postMessage({ to: '*', from: mpState.myId, pkt: { t: 'host_closed' } });
      else mpState.bc.postMessage({ to: 'HOST', from: mpState.myId, pkt: { t: 'leave', id: mpState.myId } });
      mpState.bc.close();
    } catch (e) {}
    mpState.bc = null;
  }
  if (mpState.heartbeatTimer) { clearInterval(mpState.heartbeatTimer); mpState.heartbeatTimer = 0; }
  if (mpState.role === 'host') {
    mpBroadcast({ t: 'host_closed' });
  } else if (mpState.hostConn) {
    mpSend(mpState.hostConn, { t: 'leave', id: mpState.myId });
  }
  for (const entry of mpState.conns.values()) {
    try { entry.conn.close(); } catch (e) {}
  }
  mpState.conns.clear();
  if (mpState.hostConn) { try { mpState.hostConn.close(); } catch (e) {} mpState.hostConn = null; }
  stopPublicBeacon();
  if (mpState.peer) { try { mpState.peer.destroy(); } catch (e) {} mpState.peer = null; }
  for (const rem of mpState.remotes.values()) disposeRemoteMesh(rem);
  mpState.remotes.clear();
  mpState.players.clear();
  mpState.active = false;
  mpState.role = null;
  mpState.phase = 'idle';
  mpState.roomCode = '';
  mpState.myReady = false;
  mpState.seqOut = 0;
  mpState.lastPoseSentMs = 0;
  mpState.lastWorldSentMs = 0;
  mpState.lastTrafficSentMs = 0;
  mpState.trafficSeqOut = 0;
  mpState.trafficSeqIn = -1;
  mpState.trafficSnap = null;
  if (mpHudEl) mpHudEl.classList.add('hidden');
  if (mpCountdownEl) mpCountdownEl.classList.add('hidden');
  if (silentMsg) { mpState.statusMsg = silentMsg; mpState.statusErr = true; }
  if (menuActive && menuSubMode === 'multiplayer') renderMpLobbyView();
}

function startMpHeartbeat() {
  if (mpState.heartbeatTimer) clearInterval(mpState.heartbeatTimer);
  mpState.heartbeatTimer = setInterval(() => {
    if (!mpState.active) return;
    const now = performance.now();
    if (mpState.role === 'host') {
      let changed = false;
      for (const [pid, entry] of mpState.conns.entries()) {
        if (now - entry.lastSeen > 22000) {
          try { entry.conn.close(); } catch (e) {}
          mpState.conns.delete(pid);
          mpState.players.delete(pid);
          changed = true;
        }
      }
      if (changed) {
        syncRemoteMeshes();
        mpBroadcast(mpRosterPayload());
        if (menuActive && menuSubMode === 'multiplayer') renderMpLobbyView();
      } else {
        mpBroadcast(mpRosterPayload());
      }
    } else if (mpState.role === 'guest') {
      if (mpState.lastHostSeenMs && now - mpState.lastHostSeenMs > 22000) {
        destroyMpSession('ホストとの接続が切断されました');
        menuActive = true;
        menuSubMode = 'multiplayer';
        syncHudVisibilityForMenu();
        renderMainMenu();
        return;
      }
      if (mpState.hostConn && mpState.hostConn.open) {
        mpSend(mpState.hostConn, { t: 'ping', ts: now });
      }
    }
  }, 1200);
}

function beginMpSessionOnClient(course, mode, laps, collision, countdownRemainMs) {
  mpState.course = course;
  mpState.mode = mode;
  mpState.laps = laps;
  mpState.collision = collision;
  mpState.trafficSeqIn = -1;
  mpState.trafficSeqOut = 0;
  mpState.trafficSnap = null;
  mpState.lastTrafficSentMs = 0;
  mpState.phase = countdownRemainMs > 100 ? 'countdown' : 'racing';
  mpState.countdownEndMs = performance.now() + Math.max(0, countdownRemainMs);
  mpState.raceStartMs = mpState.countdownEndMs;

  menuActive = false;
  carStudioOpen = false;
  pauseActive = false;
  spectateMode = false;
  activeGameMode = mode === 'race' ? 'race' : 'drift';
  if (carStudioEl) carStudioEl.classList.add('hidden');
  if (menuOverlayEl) menuOverlayEl.classList.add('hidden');

  const chosenPhys = mpState.physicsMode || liveSetup.physicsMode;
  warpToMpCourse(course, () => {
    if (chosenPhys === 'real' || chosenPhys === 'existing') {
      liveSetup.physicsMode = chosenPhys;
      if (typeof setupCacheVersion !== 'undefined') setupCacheVersion++;
      if (typeof syncTuningUiFromState === 'function') syncTuningUiFromState();
    }
    applyMpSpawnPose();
    syncRemoteMeshes();
    syncHudVisibilityForMenu();
    if (mpHudEl) mpHudEl.classList.remove('hidden');
    const roomEl = document.getElementById('mp-hud-room');
    if (roomEl) roomEl.textContent = `${mpState.roomName || ('ROOM: ' + mpState.roomCode)} (${mpState.roomCode})`;
    mpToast(mode === 'race' ? `オンラインレース (${laps}周) 開始！` : 'オンラインフリーラン開始！');
  });
}

function mpCreateRoom(retryLeft = 3) {
  if (typeof window.Peer === 'undefined') {
    mpState.statusMsg = 'PeerJSライブラリの読み込みに失敗しました。通信環境をご確認ください。';
    mpState.statusErr = true;
    renderMpLobbyView();
    return;
  }
  const rnEl0 = document.getElementById('mp-room-name-input');
  const crsEl0 = document.getElementById('mp-pre-course');
  const mdEl0 = document.getElementById('mp-pre-mode');
  const pubEl0 = document.getElementById('mp-pre-public');
  const maxEl0 = document.getElementById('mp-pre-maxp');
  const colEl0 = document.getElementById('mp-pre-collision');
  const lapEl0 = document.getElementById('mp-pre-laps');
  if (rnEl0) mpState.roomName = rnEl0.value.trim().slice(0, 20);
  if (crsEl0) mpState.course = crsEl0.value;
  if (mdEl0) mpState.mode = mdEl0.value;
  if (pubEl0) mpState.isPublic = (pubEl0.value === '1');
  if (maxEl0) mpState.maxPlayers = Number(maxEl0.value) || MP_MAX_PLAYERS;
  if (colEl0) mpState.collision = (colEl0.value === '1');
  if (lapEl0) mpState.laps = Number(lapEl0.value) || 1;
  if (mpState.course === 'drag' || mpState.course === 'touge') mpState.laps = 1;
  const savedName = mpState.roomName;
  const savedPub = mpState.isPublic;
  const savedMax = mpState.maxPlayers || MP_MAX_PLAYERS;
  destroyMpSession();
  const code = genMpCode();
  mpState.role = 'host';
  mpState.phase = 'connecting';
  mpState.roomCode = code;
  mpState.roomName = savedName || `${mpState.myName}のルーム`;
  mpState.isPublic = !!savedPub;
  mpState.maxPlayers = Math.max(2, Math.min(MP_MAX_PLAYERS, Number(savedMax) || MP_MAX_PLAYERS));
  mpState.statusMsg = `ルーム「${mpState.roomName}」(${code}) を作成中...`;
  mpState.statusErr = false;
  renderMpLobbyView();

  const peer = new window.Peer(MP_PREFIX + code, {
    host: '0.peerjs.com',
    port: 443,
    path: '/',
    secure: true,
    config: {
      iceCandidatePoolSize: 8,
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' },
        { urls: 'stun:stun3.l.google.com:19302' },
        { urls: 'stun:stun.cloudflare.com:3478' }
      ]
    }
  });
  mpState.peer = peer;

  const createTimer = setTimeout(() => {
    if (mpState.peer === peer && mpState.phase === 'connecting') {
      destroyMpSession('P2Pサーバー(0.peerjs.com)への接続がタイムアウトしました。通信環境やブラウザ制限をご確認いただくか、下の「同一端末マルチ」をお試しください。');
    }
  }, 7500);

  peer.on('open', (id) => {
    clearTimeout(createTimer);
    if (mpState.peer !== peer) return;
    mpState.active = true;
    mpState.phase = 'lobby';
    mpState.myId = id;
    mpState.mySlot = 0;
    mpState.statusMsg = mpState.isPublic
      ? `公開ルーム作成完了！「${mpState.roomName}」(コード: ${code})`
      : `ルーム作成完了！コード「${code}」を仲間に共有してください`;
    syncPublicBeacon();
    mpState.statusErr = false;
    mpState.players.set(id, {
      id, slot: 0, name: mpState.myName,
      car: selectCarEl ? selectCarEl.value : 'r33',
      color: mpState.myColor, ready: true, pingMs: 0, isHost: true,
      lap: 1, prog: 0, fin: false, finMs: 0
    });
    startMpHeartbeat();
    renderMpLobbyView();
  });

  peer.on('disconnected', () => {
    if (mpState.peer === peer && mpState.active && !peer.destroyed) {
      try { peer.reconnect(); } catch (e) {}
    }
  });

  peer.on('error', (err) => {
    clearTimeout(createTimer);
    if (mpState.peer !== peer) return;
    if (err && err.type === 'unavailable-id' && retryLeft > 0) {
      mpCreateRoom(retryLeft - 1);
      return;
    }
    mpState.statusMsg = `通信エラー: ${err?.type || err?.message || '接続できませんでした'}`;
    mpState.statusErr = true;
    mpState.phase = 'idle';
    mpState.active = false;
    renderMpLobbyView();
  });

  peer.on('connection', (conn) => {
    if (mpState.peer !== peer) return;
    conn.on('open', () => {
      if (mpState.players.size >= (mpState.maxPlayers || MP_MAX_PLAYERS)) {
        mpSend(conn, { t: 'room_full' });
        setTimeout(() => { try { conn.close(); } catch (e) {} }, 250);
        return;
      }
      const usedSlots = new Set(Array.from(mpState.players.values()).map(p => p.slot));
      let freeSlot = 0;
      const maxP = mpState.maxPlayers || MP_MAX_PLAYERS;
      while (usedSlots.has(freeSlot) && freeSlot < maxP) freeSlot++;
      if (freeSlot >= maxP) {
        mpSend(conn, { t: 'room_full' });
        setTimeout(() => { try { conn.close(); } catch (e) {} }, 250);
        return;
      }
      mpState.conns.set(conn.peer, { conn, slot: freeSlot, lastSeen: performance.now(), pingMs: 0 });
    });

    conn.on('data', (pkt) => {
      if (!pkt || typeof pkt !== 'object') return;
      const entry = mpState.conns.get(conn.peer);
      if (entry) entry.lastSeen = performance.now();

      const nowH = performance.now();
      if (pkt.t === 'hello') {
        if (mpState.players.has(conn.peer)) return;
        if (mpState.players.size >= (mpState.maxPlayers || MP_MAX_PLAYERS)) {
          mpSend(conn, { t: 'room_full' });
          setTimeout(() => { try { conn.close(); } catch (e) {} }, 200);
          return;
        }
        const slot = entry ? entry.slot : 1;
        const rawCar = String(pkt.car || 'r33');
        const pObj = {
          id: conn.peer, slot,
          name: mpSanitizeName(pkt.name),
          car: MP_ALLOWED_CARS.has(rawCar) ? rawCar : 'r33',
          color: (mpSanitizeNum(pkt.color, 0, 0xffffff, 0xe2e8f0) | 0),
          ready: false, pingMs: 0, isHost: false,
          lap: 1, prog: 0, fin: false, finMs: 0
        };
        mpState.players.set(conn.peer, pObj);
        mpSend(conn, {
          t: 'welcome',
          youId: conn.peer, slot,
          roomName: mpState.roomName, isPublic: !!mpState.isPublic, maxPlayers: mpState.maxPlayers || MP_MAX_PLAYERS,
          course: mpState.course, mode: mpState.mode, laps: mpState.laps, collision: mpState.collision,
          phase: mpState.phase,
          countdownRemainMs: Math.max(0, mpState.countdownEndMs - nowH),
          players: Array.from(mpState.players.values())
        });
        syncRemoteMeshes();
        mpBroadcast(mpRosterPayload());
        mpAddChat('SYSTEM', `${pObj.name} が参加しました (${mpState.players.size}/${mpState.maxPlayers || MP_MAX_PLAYERS})`, slot);
        if (menuActive && menuSubMode === 'multiplayer') renderMpLobbyView();
      } else if (pkt.t === 'profile') {
        const pl = mpState.players.get(conn.peer);
        if (pl && entry) {
          if (!entry.rl) entry.rl = { lastPoseMs: 0, lastChatMs: 0, lastProfMs: 0, strikes: 0, lastX: null, lastZ: null, lastPoseT: 0, verifiedLap: 1 };
          if (nowH - entry.rl.lastProfMs < 250) return;
          entry.rl.lastProfMs = nowH;
          if (pkt.name !== undefined) pl.name = mpSanitizeName(pkt.name);
          if (pkt.car !== undefined) { const c = String(pkt.car); if (MP_ALLOWED_CARS.has(c)) pl.car = c; }
          if (pkt.color !== undefined) pl.color = (mpSanitizeNum(pkt.color, 0, 0xffffff, pl.color) | 0);
          if (pkt.ready !== undefined) pl.ready = !!pkt.ready;
          syncRemoteMeshes();
          mpBroadcast(mpRosterPayload());
          if (menuActive && menuSubMode === 'multiplayer') renderMpLobbyView();
        }
      } else if (pkt.t === 'pose') {
        let rem = mpState.remotes.get(conn.peer);
        if (!rem) { syncRemoteMeshes(); rem = mpState.remotes.get(conn.peer); }
        const pl = mpState.players.get(conn.peer);
        if (rem && typeof pkt.seq === 'number' && Number.isFinite(pkt.seq) && pkt.seq > rem.lastSeq) {
          const vPose = mpValidateGuestPose(entry, pl, rem, pkt, nowH);
          if (!vPose) {
            if (entry && entry.rl && entry.rl.strikes >= 8) {
              mpAddChat('ANTI-CHEAT', `${pl ? pl.name : 'Guest'} をチート検知により切断しました`, pl ? pl.slot : 1);
              try { conn.close(); } catch (e) {}
            }
            return;
          }
          rem.lastSeq = pkt.seq;
          rem.snapBuf.push({ t: nowH, ...vPose });
          if (rem.snapBuf.length > 6) rem.snapBuf.shift();
          if (pl) {
            pl.lap = vPose.lap;
            pl.prog = vPose.prog;
            pl.fin = vPose.fin;
            pl.finMs = vPose.finMs;
          }
        }
      } else if (pkt.t === 'ping') {
        if (entry) {
          if (!entry.rl) entry.rl = { lastPoseMs: 0, lastChatMs: 0, lastProfMs: 0, strikes: 0, lastX: null, lastZ: null, lastPoseT: 0, verifiedLap: 1 };
          if (nowH - (entry.rl.lastPingInMs || 0) < 200) return;
          entry.rl.lastPingInMs = nowH;
        }
        mpSend(conn, { t: 'pong', ts: mpSanitizeNum(pkt.ts, 0, 1e15, nowH) });
      } else if (pkt.t === 'chat') {
        if (entry) {
          if (!entry.rl) entry.rl = { lastPoseMs: 0, lastChatMs: 0, lastProfMs: 0, strikes: 0, lastX: null, lastZ: null, lastPoseT: 0, verifiedLap: 1 };
          if (nowH - entry.rl.lastChatMs < 450) return;
          entry.rl.lastChatMs = nowH;
        }
        const pl = mpState.players.get(conn.peer);
        const nm = pl ? pl.name : 'Driver';
        const sl = pl ? pl.slot : 1;
        const cleanTxt = mpSanitizeChat(pkt.text);
        if (!cleanTxt) return;
        mpAddChat(nm, cleanTxt, sl);
        mpBroadcast({ t: 'chat', name: nm, text: cleanTxt, slot: sl }, conn.peer);
      } else if (pkt.t === 'leave') {
        const pl = mpState.players.get(conn.peer);
        if (pl) mpAddChat('SYSTEM', `${pl.name} が退出しました`, pl.slot);
        mpState.conns.delete(conn.peer);
        mpState.players.delete(conn.peer);
        syncRemoteMeshes();
        mpBroadcast(mpRosterPayload());
        if (menuActive && menuSubMode === 'multiplayer') renderMpLobbyView();
      }
    });

    conn.on('error', () => {
      try { conn.close(); } catch (e) {}
    });

    conn.on('close', () => {
      const pl = mpState.players.get(conn.peer);
      if (pl) mpAddChat('SYSTEM', `${pl.name} が切断しました`, pl.slot);
      mpState.conns.delete(conn.peer);
      mpState.players.delete(conn.peer);
      syncRemoteMeshes();
      mpBroadcast(mpRosterPayload());
      if (menuActive && menuSubMode === 'multiplayer') renderMpLobbyView();
    });
  });
}

function mpJoinRoom(rawCode) {
  if (typeof window.Peer === 'undefined') {
    mpState.statusMsg = 'PeerJSライブラリの読み込みに失敗しました。通信環境をご確認ください。';
    mpState.statusErr = true;
    renderMpLobbyView();
    return;
  }
  const code = String(rawCode || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length < 4) {
    mpState.statusMsg = '5桁のルームコードを入力してください';
    mpState.statusErr = true;
    renderMpLobbyView();
    return;
  }
  destroyMpSession();
  mpState.role = 'guest';
  mpState.phase = 'connecting';
  mpState.roomCode = code;
  mpState.statusMsg = `ルーム ${code} に接続中...`;
  mpState.statusErr = false;
  renderMpLobbyView();

  const peer = new window.Peer(undefined, {
    config: {
      iceCandidatePoolSize: 8,
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' },
        { urls: 'stun:stun3.l.google.com:19302' },
        { urls: 'stun:stun.cloudflare.com:3478' }
      ]
    }
  });
  mpState.peer = peer;

  const connectTimer = setTimeout(() => {
    if (mpState.peer === peer && mpState.phase === 'connecting') {
      destroyMpSession('接続がタイムアウトしました。コードを確認して再試行してください。');
    }
  }, 10000);

  peer.on('open', (id) => {
    if (mpState.peer !== peer) return;
    mpState.myId = id;
    const conn = peer.connect(MP_PREFIX + code, { reliable: false, serialization: 'json' });
    mpState.hostConn = conn;

    conn.on('open', () => {
      if (mpState.peer !== peer) return;
      mpState.lastHostSeenMs = performance.now();
      mpSend(conn, {
        t: 'hello',
        name: mpState.myName,
        car: selectCarEl ? selectCarEl.value : 'r33',
        color: mpState.myColor
      });
    });

    conn.on('data', (pkt) => {
      if (!pkt || typeof pkt !== 'object') return;
      mpState.lastHostSeenMs = performance.now();

      if (pkt.t === 'room_full') {
        clearTimeout(connectTimer);
        destroyMpSession('このルームは満員 (6/6) です');
        return;
      }
      if (pkt.t === 'welcome') {
        clearTimeout(connectTimer);
        mpState.active = true;
        mpState.myId = pkt.youId;
        mpState.mySlot = pkt.slot;
        mpState.course = pkt.course;
        mpState.mode = pkt.mode;
        mpState.laps = pkt.laps;
        mpState.collision = !!pkt.collision;
        mpState.players.clear();
        (pkt.players || []).forEach(p => mpState.players.set(p.id, p));
        startMpHeartbeat();
        if (pkt.phase === 'racing' || pkt.phase === 'countdown') {
          beginMpSessionOnClient(pkt.course, pkt.mode, pkt.laps, !!pkt.collision, pkt.countdownRemainMs || 0);
        } else {
          mpState.phase = 'lobby';
          mpState.statusMsg = `ルーム ${code} に参加しました！`;
          mpState.statusErr = false;
          renderMpLobbyView();
        }
      } else if (pkt.t === 'roster') {
        mpState.course = pkt.course;
        mpState.mode = pkt.mode;
        mpState.laps = pkt.laps;
        mpState.collision = !!pkt.collision;
        mpState.players.clear();
        (pkt.players || []).forEach(p => mpState.players.set(p.id, p));
        syncRemoteMeshes();
        if (menuActive && menuSubMode === 'multiplayer') renderMpLobbyView();
      } else if (pkt.t === 'start') {
        mpState.players.clear();
        (pkt.players || []).forEach(p => mpState.players.set(p.id, p));
        const me = mpState.players.get(mpState.myId);
        if (me) mpState.mySlot = me.slot;
        beginMpSessionOnClient(pkt.course, pkt.mode, pkt.laps, !!pkt.collision, pkt.countdownMs || 3200);
      } else if (pkt.t === 'world') {
        const now = performance.now();
        const wList = Array.isArray(pkt.list) ? pkt.list.slice(0, MP_MAX_PLAYERS) : [];
        for (const item of wList) {
          if (!item || item.id === mpState.myId) continue;
          let rem = mpState.remotes.get(item.id);
          if (!rem) { syncRemoteMeshes(); rem = mpState.remotes.get(item.id); }
          if (rem && typeof item.seq === 'number' && Number.isFinite(item.seq) && item.seq > rem.lastSeq) {
            const sx = mpSanitizeNum(item.x, -25000, 25000, NaN);
            const sy = mpSanitizeNum(item.y, -500, 1500, NaN);
            const sz = mpSanitizeNum(item.z, -25000, 25000, NaN);
            if (!Number.isFinite(sx) || !Number.isFinite(sy) || !Number.isFinite(sz)) continue;
            rem.lastSeq = item.seq;
            const lastSnap = rem.snapBuf.length ? rem.snapBuf[rem.snapBuf.length - 1] : null;
            if (item.warp || (lastSnap && Math.hypot(sx - lastSnap.x, sz - lastSnap.z) > 18.0)) {
              rem.snapBuf.length = 0;
            }
            rem.snapBuf.push({
              t: now,
              x: sx, y: sy, z: sz,
              yaw: mpWrapAnglePi(item.yaw),
              pitch: mpSanitizeNum(item.pitch, -1.5, 1.5, 0),
              roll: mpSanitizeNum(item.roll, -1.5, 1.5, 0),
              vx: mpSanitizeNum(item.vx, -145, 145, 0),
              vz: mpSanitizeNum(item.vz, -145, 145, 0),
              steer: mpSanitizeNum(item.steer, -1.2, 1.2, 0),
              brk: !!item.brk,
              spd: mpSanitizeNum(item.spd, 0, 145, 0)
            });
            if (rem.snapBuf.length > 6) rem.snapBuf.shift();
          }
          const pl = mpState.players.get(item.id);
          if (pl) {
            pl.lap = item.lap || 1;
            pl.prog = item.prog || 0;
            pl.fin = !!item.fin;
            pl.finMs = item.finMs || 0;
          }
        }
      } else if (pkt.t === 'traffic') {
        if (typeof pkt.seq === 'number' && Number.isFinite(pkt.seq) && (pkt.seq > (mpState.trafficSeqIn ?? -1) || pkt.seq <= 3 || (mpState.trafficSnap && mpState.trafficSnap.c !== pkt.c))) {
          mpState.trafficSeqIn = pkt.seq;
          mpState.trafficSnap = { c: pkt.c, t: performance.now(), d: pkt.d, dOpp: pkt.dOpp };
        }
      } else if (pkt.t === 'pong') {
        mpState.pingMs = Math.max(1, Math.round(performance.now() - (pkt.ts || performance.now())));
        const pEl = document.getElementById('mp-hud-ping');
        if (pEl) pEl.textContent = `${mpState.pingMs}ms`;
      } else if (pkt.t === 'chat') {
        mpAddChat(pkt.name, pkt.text, pkt.slot);
      } else if (pkt.t === 'host_closed') {
        clearTimeout(connectTimer);
        destroyMpSession('ホストがルームを解散しました');
        menuActive = true;
        menuSubMode = 'multiplayer';
        syncHudVisibilityForMenu();
        renderMainMenu();
      }
    });

    conn.on('error', () => {
      try { conn.close(); } catch (e) {}
    });

    conn.on('close', () => {
      clearTimeout(connectTimer);
      if (mpState.active && mpState.peer && !mpState.peer.destroyed && mpState.roomCode) {
        mpToast('通信が一時的に途切れました。再接続を試行中...');
        setTimeout(() => {
          if (!mpState.active || !mpState.peer || mpState.peer.destroyed) return;
          if (mpState.hostConn && mpState.hostConn.open) return;
          try {
            const reConn = mpState.peer.connect(MP_PREFIX + mpState.roomCode, { reliable: false, serialization: 'json' });
            mpState.hostConn = reConn;
            reConn.on('open', () => {
              mpState.lastHostSeenMs = performance.now();
              reConn.send({ t: 'hello', name: mpState.myName, car: selectCarEl ? selectCarEl.value : 'r33', color: mpState.myColor });
              mpToast('ホストへ再接続しました！');
            });
          } catch (e) {}
        }, 2000);
      }
    });
  });

  peer.on('disconnected', () => {
    if (mpState.peer === peer && mpState.active && !peer.destroyed) {
      try { peer.reconnect(); } catch (e) {}
    }
  });

  peer.on('error', (err) => {
    clearTimeout(connectTimer);
    destroyMpSession(`接続エラー: ${err?.type || err?.message || 'ルームが見つかりません'}`);
  });
}

function mpCreateLocalRoom() {
  if (typeof BroadcastChannel === 'undefined') {
    mpState.statusMsg = 'このブラウザはBroadcastChannelに対応していません';
    mpState.statusErr = true;
    renderMpLobbyView();
    return;
  }
  destroyMpSession();
  const code = 'LOCAL';
  const myId = 'bc-host-' + Math.random().toString(36).slice(2, 8);
  mpState.role = 'host';
  mpState.active = true;
  mpState.phase = 'lobby';
  mpState.roomCode = code;
  mpState.myId = myId;
  mpState.mySlot = 0;
  mpState.statusMsg = '同一端末マルチ(BroadcastChannel)起動中！別タブ/別ウィンドウで「同一端末に参加」を押してください';
  mpState.statusErr = false;
  mpState.players.set(myId, {
    id: myId, slot: 0, name: mpState.myName,
    car: selectCarEl ? selectCarEl.value : 'r33',
    color: mpState.myColor, ready: true, pingMs: 0, isHost: true,
    lap: 1, prog: 0, fin: false, finMs: 0
  });
  const bc = new BroadcastChannel('apexnight-mp-local-v1');
  mpState.bc = bc;
  bc.onmessage = (ev) => {
    const msg = ev.data;
    if (!msg || (msg.to !== 'HOST' && msg.to !== '*') || msg.from === myId) return;
    const from = msg.from;
    const pkt = msg.pkt;
    if (!pkt) return;
    let entry = mpState.conns.get(from);
    if (!entry && pkt.t === 'hello') {
      if (mpState.players.size >= (mpState.maxPlayers || MP_MAX_PLAYERS)) {
        bc.postMessage({ to: from, from: myId, pkt: { t: 'room_full' } });
        return;
      }
      const used = new Set(Array.from(mpState.players.values()).map(p => p.slot));
      let sl = 0; while (used.has(sl) && sl < MP_MAX_PLAYERS) sl++;
      const vConn = { open: true, send: (o) => bc.postMessage({ to: from, from: myId, pkt: o }), close: () => {} };
      entry = { conn: vConn, slot: sl, lastSeen: performance.now(), pingMs: 0 };
      mpState.conns.set(from, entry);
    }
    if (entry) entry.lastSeen = performance.now();
    if (pkt.t === 'hello') {
      const sl = entry ? entry.slot : 1;
      const pObj = {
        id: from, slot: sl, name: String(pkt.name || 'Driver').slice(0, 12),
        car: String(pkt.car || 'r33'), color: Number(pkt.color ?? 0xe2e8f0),
        ready: false, pingMs: 0, isHost: false, lap: 1, prog: 0, fin: false, finMs: 0
      };
      mpState.players.set(from, pObj);
      entry.conn.send({
        t: 'welcome', youId: from, slot: sl,
        course: mpState.course, mode: mpState.mode, laps: mpState.laps, collision: mpState.collision,
        phase: mpState.phase, countdownRemainMs: Math.max(0, mpState.countdownEndMs - performance.now()),
        players: Array.from(mpState.players.values())
      });
      syncRemoteMeshes();
      mpBroadcast(mpRosterPayload());
      if (menuActive && menuSubMode === 'multiplayer') renderMpLobbyView();
    } else if (pkt.t === 'profile') {
      const pl = mpState.players.get(from);
      if (pl) {
        if (pkt.name !== undefined) pl.name = String(pkt.name).slice(0, 12);
        if (pkt.car !== undefined) pl.car = String(pkt.car);
        if (pkt.color !== undefined) pl.color = Number(pkt.color);
        if (pkt.ready !== undefined) pl.ready = !!pkt.ready;
        syncRemoteMeshes(); mpBroadcast(mpRosterPayload());
        if (menuActive && menuSubMode === 'multiplayer') renderMpLobbyView();
      }
    } else if (pkt.t === 'pose') {
      let rem = mpState.remotes.get(from);
      if (!rem) { syncRemoteMeshes(); rem = mpState.remotes.get(from); }
      if (rem && typeof pkt.seq === 'number' && pkt.seq > rem.lastSeq) {
        rem.lastSeq = pkt.seq;
        rem.snapBuf.push({ t: performance.now(), x:+pkt.x||0, y:+pkt.y||0, z:+pkt.z||0, yaw:+pkt.yaw||0, pitch:+pkt.pitch||0, roll:+pkt.roll||0, vx:+pkt.vx||0, vz:+pkt.vz||0, steer:+pkt.steer||0, brk:!!pkt.brk, spd:+pkt.spd||0 });
        if (rem.snapBuf.length > 6) rem.snapBuf.shift();
      }
    } else if (pkt.t === 'ping') {
      if (entry) entry.conn.send({ t: 'pong', ts: pkt.ts });
    } else if (pkt.t === 'chat') {
      const pl = mpState.players.get(from);
      mpAddChat(pl ? pl.name : 'Driver', pkt.text, pl ? pl.slot : 1);
      mpBroadcast({ t: 'chat', name: pl ? pl.name : 'Driver', text: String(pkt.text || '').slice(0, 80), slot: pl ? pl.slot : 1 }, from);
    } else if (pkt.t === 'leave') {
      mpState.conns.delete(from); mpState.players.delete(from);
      syncRemoteMeshes(); mpBroadcast(mpRosterPayload());
      if (menuActive && menuSubMode === 'multiplayer') renderMpLobbyView();
    }
  };
  startMpHeartbeat();
  renderMpLobbyView();
}

function mpJoinLocalRoom() {
  if (typeof BroadcastChannel === 'undefined') {
    mpState.statusMsg = 'このブラウザはBroadcastChannelに対応していません';
    mpState.statusErr = true;
    renderMpLobbyView();
    return;
  }
  destroyMpSession();
  const myId = 'bc-guest-' + Math.random().toString(36).slice(2, 8);
  mpState.role = 'guest';
  mpState.phase = 'connecting';
  mpState.roomCode = 'LOCAL';
  mpState.myId = myId;
  mpState.statusMsg = '同一端末ホストに接続中...';
  mpState.statusErr = false;
  renderMpLobbyView();
  const bc = new BroadcastChannel('apexnight-mp-local-v1');
  mpState.bc = bc;
  const vHostConn = { open: true, send: (o) => bc.postMessage({ to: 'HOST', from: myId, pkt: o }), close: () => {} };
  mpState.hostConn = vHostConn;
  const tmr = setTimeout(() => {
    if (mpState.bc === bc && mpState.phase === 'connecting') {
      destroyMpSession('同一端末ホストが見つかりません。別タブで「同一端末ルーム作成」を先に押してください。');
    }
  }, 3000);
  bc.onmessage = (ev) => {
    const msg = ev.data;
    if (!msg || (msg.to !== myId && msg.to !== '*') || msg.from === myId) return;
    const pkt = msg.pkt;
    if (!pkt) return;
    mpState.lastHostSeenMs = performance.now();
    if (pkt.t === 'room_full') { clearTimeout(tmr); destroyMpSession('満員 (6/6) です'); return; }
    if (pkt.t === 'welcome') {
      clearTimeout(tmr);
      mpState.active = true; mpState.myId = pkt.youId; mpState.mySlot = pkt.slot;
      if (pkt.roomName) mpState.roomName = String(pkt.roomName).slice(0, 20); if (pkt.isPublic !== undefined) mpState.isPublic = !!pkt.isPublic; if (pkt.maxPlayers) mpState.maxPlayers = Math.max(2, Math.min(MP_MAX_PLAYERS, Number(pkt.maxPlayers)));
        mpState.course = pkt.course; mpState.mode = pkt.mode; mpState.laps = pkt.laps; mpState.collision = !!pkt.collision;
      mpState.players.clear(); (pkt.players || []).forEach(p => mpState.players.set(p.id, p));
      startMpHeartbeat();
      if (pkt.phase === 'racing' || pkt.phase === 'countdown') beginMpSessionOnClient(pkt.course, pkt.mode, pkt.laps, !!pkt.collision, pkt.countdownRemainMs || 0);
      else { mpState.phase = 'lobby'; mpState.statusMsg = '同一端末ルームに参加しました！'; mpState.statusErr = false; renderMpLobbyView(); }
    } else if (pkt.t === 'roster') {
      if (pkt.roomName) mpState.roomName = String(pkt.roomName).slice(0, 20); if (pkt.isPublic !== undefined) mpState.isPublic = !!pkt.isPublic; if (pkt.maxPlayers) mpState.maxPlayers = Math.max(2, Math.min(MP_MAX_PLAYERS, Number(pkt.maxPlayers)));
        mpState.course = pkt.course; mpState.mode = pkt.mode; mpState.laps = pkt.laps; mpState.collision = !!pkt.collision;
      mpState.players.clear(); (pkt.players || []).forEach(p => mpState.players.set(p.id, p));
      syncRemoteMeshes(); if (menuActive && menuSubMode === 'multiplayer') renderMpLobbyView();
    } else if (pkt.t === 'start') {
      mpState.players.clear(); (pkt.players || []).forEach(p => mpState.players.set(p.id, p));
      const me = mpState.players.get(mpState.myId); if (me) mpState.mySlot = me.slot;
      beginMpSessionOnClient(pkt.course, pkt.mode, pkt.laps, !!pkt.collision, pkt.countdownMs || 3200);
    } else if (pkt.t === 'world') {
      const now = performance.now();
      for (const item of (pkt.list || [])) {
        if (item.id === mpState.myId) continue;
        let rem = mpState.remotes.get(item.id);
        if (!rem) { syncRemoteMeshes(); rem = mpState.remotes.get(item.id); }
        if (rem && typeof item.seq === 'number' && item.seq > rem.lastSeq) {
          rem.lastSeq = item.seq;
          rem.snapBuf.push({ t: now, x:+item.x||0, y:+item.y||0, z:+item.z||0, yaw:+item.yaw||0, pitch:+item.pitch||0, roll:+item.roll||0, vx:+item.vx||0, vz:+item.vz||0, steer:+item.steer||0, brk:!!item.brk, spd:+item.spd||0 });
          if (rem.snapBuf.length > 6) rem.snapBuf.shift();
        }
      }
    } else if (pkt.t === 'traffic') {
        if (typeof pkt.seq === 'number' && Number.isFinite(pkt.seq) && (pkt.seq > (mpState.trafficSeqIn ?? -1) || pkt.seq <= 3 || (mpState.trafficSnap && mpState.trafficSnap.c !== pkt.c))) {
          mpState.trafficSeqIn = pkt.seq;
          mpState.trafficSnap = { c: pkt.c, t: performance.now(), d: pkt.d, dOpp: pkt.dOpp };
        }
      } else if (pkt.t === 'pong') {
      mpState.pingMs = Math.max(1, Math.round(performance.now() - (pkt.ts || performance.now())));
      const pEl = document.getElementById('mp-hud-ping'); if (pEl) pEl.textContent = `${mpState.pingMs}ms`;
    } else if (pkt.t === 'chat') {
      mpAddChat(pkt.name, pkt.text, pkt.slot);
    } else if (pkt.t === 'host_closed') {
      clearTimeout(tmr); destroyMpSession('ホストがルームを解散しました');
      menuActive = true; menuSubMode = 'multiplayer'; syncHudVisibilityForMenu(); renderMainMenu();
    }
  };
  vHostConn.send({ t: 'hello', name: mpState.myName, car: selectCarEl ? selectCarEl.value : 'r33', color: mpState.myColor });
}

function mpHostStartSession() {
  if (mpState.role !== 'host' || !mpState.active) return;
  const countdownMs = mpState.mode === 'race' ? 3400 : 1200;
  const payload = {
    t: 'start',
    course: mpState.course,
    mode: mpState.mode,
    laps: mpState.laps,
    collision: mpState.collision,
    countdownMs,
    players: Array.from(mpState.players.values())
  };
  mpBroadcast(payload);
  beginMpSessionOnClient(mpState.course, mpState.mode, mpState.laps, mpState.collision, countdownMs);
}

