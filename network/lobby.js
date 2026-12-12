'use strict';
function renderMpLobbyView() {
  if (!menuCourseEl) return;
  const curCar = selectCarEl ? selectCarEl.value : 'r33';
  const carOpts = MENU_REGISTRY.quickOptions[0].options.map(o => `<option value="${o.value}" ${o.value === curCar ? 'selected' : ''}>${escHtml(o.label)}</option>`).join('');
  const courseOpts = MP_COURSE_LIST.map(c => `<option value="${c.id}" ${c.id === mpState.course ? 'selected' : ''}>${escHtml(c.label)}</option>`).join('');

  let bodyHtml = `
    <div class="w-full p-3.5 rounded-[2px] bg-[#101318] border border-white/15 space-y-3">
      <div class="grid grid-cols-2 gap-2.5">
        <label class="flex flex-col gap-1">
          <span class="mono text-xs text-zinc-300 font-bold">ニックネーム</span>
          <input id="mp-name-input" type="text" maxlength="12" value="${escHtml(mpState.myName)}" class="bg-slate-900 border border-white/20 rounded-[2px] px-3 py-2 text-sm text-white font-bold outline-none" />
        </label>
        <label class="flex flex-col gap-1">
          <span class="mono text-xs text-zinc-300 font-bold">使用車種</span>
          <select id="mp-car-select" class="bg-slate-900 border border-white/20 rounded-[2px] px-3 py-2 text-sm text-white font-bold">${carOpts}</select>
        </label>
      </div>
      <div class="grid grid-cols-2 gap-2.5 items-center">
        <label class="flex flex-col gap-1">
          <span class="mono text-xs text-zinc-300 font-bold">シフト (AT/MT)</span>
          <select id="mp-trans-select" class="bg-slate-900 border border-white/20 rounded-[2px] px-3 py-2 text-sm text-white font-bold">
            <option value="mt" ${manualTrans ? 'selected' : ''}>MT (マニュアル)</option>
            <option value="at" ${!manualTrans ? 'selected' : ''}>AT (オートマ)</option>
          </select>
        </label>
        <label class="flex flex-col gap-1">
          <span class="mono text-xs text-zinc-300 font-bold">挙動プロファイル</span>
          <select id="mp-physics-select" class="bg-slate-900 border border-white/20 rounded-[2px] px-3 py-2 text-sm text-white font-bold">
            <option value="real" ${(mpState.physicsMode || liveSetup.physicsMode) === 'real' ? 'selected' : ''}>リアル挙動 (グリップ精密)</option>
            <option value="existing" ${(mpState.physicsMode || liveSetup.physicsMode) === 'existing' ? 'selected' : ''}>既存挙動 (標準ドリフト)</option>
          </select>
        </label>
      </div>
      <div class="flex items-center justify-between gap-2 pt-1">
        <span class="mono text-xs text-zinc-300 font-bold">ボディカラー</span>
        <div class="flex items-center gap-2 flex-wrap justify-end">
          ${MP_PAINTS.map(p => `<button data-mp-color="${p.hex}" title="${p.name}" class="mp-color-btn w-7 h-7 rounded-sm border-2 ${mpState.myColor === p.hex ? 'border-orange-400 scale-110' : 'border-white/25'}" style="background:#${p.hex.toString(16).padStart(6, '0')}"></button>`).join('')}
        </div>
      </div>
    </div>`;

  if (!mpState.active) {
    const pubHtml = mpState.publicRooms.length > 0
      ? mpState.publicRooms.map(r => {
          const cObj = MP_COURSE_LIST.find(c => c.id === r.course);
          return `<div class="flex items-center justify-between gap-2 px-2 py-1.5 rounded bg-slate-900/90 border border-emerald-500/25 text-[11px]">
            <div class="min-w-0 flex-1">
              <div class="font-bold text-white truncate">${escHtml(r.name)} <span class="mono text-[10px] text-emerald-300">(${r.count}/${r.max}人)</span></div>
              <div class="mono text-[9px] text-slate-400 truncate">${escHtml(cObj ? cObj.label : r.course)} | HOST: ${escHtml(r.host)}</div>
            </div>
            <button data-pub-join="${escHtml(r.code)}" class="mp-pub-join-btn px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[10px] shrink-0">参加</button>
          </div>`;
        }).join('')
      : `<div class="text-[10px] mono text-slate-500 py-1">${mpState.scanningPublic ? '公開ルームを検索中...' : '「公開ルーム検索」でオープン中の部屋を探せます'}</div>`;

    bodyHtml += `
      <div class="w-full p-4 rounded-[2px] bg-[#14171d] border border-white/15 space-y-3">
        <div class="text-sm font-black text-white border-b border-white/15 pb-1.5">ルームを作成（ホスト設定）</div>
        <div class="grid grid-cols-2 gap-2.5 text-xs">
          <label class="flex flex-col gap-1 col-span-2">
            <span class="text-xs text-zinc-300 font-bold">ルーム名 (任意)</span>
            <input id="mp-room-name-input" type="text" maxlength="20" value="${escHtml(mpState.roomName || (mpState.myName + 'のルーム'))}" placeholder="例: 深夜の湾岸ドライブ" class="bg-slate-900 border border-white/20 rounded-[2px] px-3 py-2.5 text-sm text-white font-bold outline-none" />
          </label>
          <label class="flex flex-col gap-1 col-span-2">
            <span class="text-xs text-zinc-300 font-bold">コース</span>
            <select id="mp-pre-course" class="bg-slate-900 border border-white/20 rounded-[2px] px-3 py-2.5 text-sm text-white font-bold">${courseOpts}</select>
          </label>
          <label class="flex flex-col gap-1">
            <span class="text-xs text-zinc-300 font-bold">ルール</span>
            <select id="mp-pre-mode" class="bg-slate-900 border border-white/20 rounded-[2px] px-3 py-2.5 text-sm text-white font-bold">
              <option value="freerun" ${mpState.mode === 'freerun' ? 'selected' : ''}>フリーラン・ドリフト</option>
              <option value="race" ${mpState.mode === 'race' ? 'selected' : ''}>オンラインレース</option>
            </select>
          </label>
          <label class="flex flex-col gap-1">
            <span class="text-xs text-zinc-300 font-bold">車両接触</span>
            <select id="mp-pre-collision" class="bg-slate-900 border border-white/20 rounded-[2px] px-3 py-2.5 text-sm text-white font-bold">
              <option value="0" ${!mpState.collision ? 'selected' : ''}>ゴースト (接触なし)</option>
              <option value="1" ${mpState.collision ? 'selected' : ''}>あり (クリーンバトル)</option>
            </select>
          </label>
          <label class="flex flex-col gap-1">
            <span class="text-xs text-zinc-300 font-bold">公開設定</span>
            <select id="mp-pre-public" class="bg-slate-900 border border-white/20 rounded-[2px] px-3 py-2.5 text-sm text-white font-bold">
              <option value="0" ${!mpState.isPublic ? 'selected' : ''}>限定公開 (コード招待)</option>
              <option value="1" ${mpState.isPublic ? 'selected' : ''}>オープン (誰でも参加可)</option>
            </select>
          </label>
          <label class="flex flex-col gap-1">
            <span class="text-xs text-zinc-300 font-bold">最大人数</span>
            <select id="mp-pre-maxp" class="bg-slate-900 border border-white/20 rounded-[2px] px-3 py-2.5 text-sm text-white font-bold">
              ${[2, 4, 6, 8, 12, 16].map(n => `<option value="${n}" ${(mpState.maxPlayers || 16) === n ? 'selected' : ''}>最大 ${n} 人</option>`).join('')}
            </select>
          </label>
          ${mpState.mode === 'race' ? `
          <label class="flex flex-col gap-1 col-span-2">
            <span class="text-xs text-zinc-300 font-bold">${(mpState.course === 'drag' || mpState.course === 'touge') ? 'レース形式 (一本道コースのため1本勝負)' : '周回数'}</span>
            ${(mpState.course === 'drag' || mpState.course === 'touge')
              ? `<select id="mp-pre-laps" class="bg-slate-900 border border-white/20 rounded-[2px] px-3 py-2.5 text-sm text-white font-bold"><option value="1" selected>1本勝負 (ゴール到達)</option></select>`
              : `<select id="mp-pre-laps" class="bg-slate-900 border border-white/20 rounded-[2px] px-3 py-2.5 text-sm text-white font-bold">${[1, 2, 3, 5].map(l => `<option value="${l}" ${mpState.laps === l ? 'selected' : ''}>${l}周</option>`).join('')}</select>`}
          </label>` : ''}
        </div>
        <button id="mp-btn-create" ${mpState.phase === 'connecting' ? 'disabled' : ''} class="w-full py-3.5 px-5 rounded-[2px] bg-emerald-500 hover:bg-emerald-400 active:scale-[0.99] disabled:opacity-50 text-slate-950 font-black text-base tracking-wide shadow-lg transition">この設定でルームを作成 (最大${mpState.maxPlayers || 16}人)</button>
        <div class="flex items-center gap-2">
          <input id="mp-join-code" type="text" maxlength="6" placeholder="ルームコード (例: K7M9P)" class="flex-1 bg-slate-900 border border-white/20 rounded-[2px] px-3 py-3 mono text-sm text-white uppercase tracking-widest outline-none" />
          <button id="mp-btn-join" ${mpState.phase === 'connecting' ? 'disabled' : ''} class="px-5 py-3 rounded-[2px] bg-sky-500 hover:bg-sky-400 active:scale-[0.98] disabled:opacity-50 text-slate-950 font-black text-sm">参加 (GUEST)</button>
        </div>
        <div class="pt-2 border-t border-white/10 space-y-2">
          <div class="flex items-center justify-between">
            <span class="mono text-xs text-emerald-300 font-bold">OPEN ROOMS (公開ルーム)</span>
            <button id="mp-btn-scan-public" ${mpState.scanningPublic ? 'disabled' : ''} class="px-3 py-2 rounded bg-slate-800 hover:bg-slate-700 border border-emerald-400/40 mono text-xs text-emerald-300 font-bold">${mpState.scanningPublic ? '検索中...' : '公開ルーム検索'}</button>
          </div>
          <div class="space-y-1.5 max-h-36 overflow-y-auto">${pubHtml}</div>
        </div>
        <div class="pt-2 border-t border-white/10 grid grid-cols-2 gap-2">
          <button id="mp-btn-local-host" ${mpState.phase === 'connecting' ? 'disabled' : ''} class="py-3 px-3 rounded-[2px] bg-slate-800 hover:bg-slate-700 border border-white/20 text-xs mono text-slate-200 font-bold">同一端末ルーム作成</button>
          <button id="mp-btn-local-join" ${mpState.phase === 'connecting' ? 'disabled' : ''} class="py-3 px-3 rounded-[2px] bg-slate-800 hover:bg-slate-700 border border-white/20 text-xs mono text-sky-300 font-bold">同一端末に参加</button>
        </div>
        ${mpState.phase === 'connecting' ? `<button id="mp-btn-cancel" class="w-full py-2.5 rounded-[2px] bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-rose-300 text-sm font-bold">接続をキャンセル</button>` : ''}
        ${mpState.statusMsg ? `<div class="mono text-xs ${mpState.statusErr ? 'text-rose-400' : 'text-emerald-300'}">${escHtml(mpState.statusMsg)}</div>` : ''}
      </div>`;
  } else {
    const isHost = mpState.role === 'host';
    const curMax = mpState.maxPlayers || MP_MAX_PLAYERS;
    const pArr = Array.from(mpState.players.values()).sort((a, b) => a.slot - b.slot);
    const slotsHtml = Array.from({ length: curMax }, (_, i) => {
      const p = pArr.find(x => x.slot === i);
      if (!p) {
        return `<div class="flex items-center justify-between px-2 py-1 rounded bg-slate-950/50 border border-white/5 text-[10px] mono text-slate-500"><span>#${i + 1} 空き</span><span>---</span></div>`;
      }
      const carLabel = (MENU_REGISTRY.quickOptions[0].options.find(o => o.value === p.car) || { label: p.car }).label;
      const badge = p.isHost ? '<span class="text-orange-400 font-bold">HOST</span>' : (p.ready ? '<span class="text-emerald-400 font-bold">OK</span>' : '<span class="text-slate-400">WAIT</span>');
      return `<div class="flex items-center justify-between px-2 py-1 rounded bg-slate-900/90 border border-white/10 text-[10px] mono">
        <span class="truncate max-w-[70%]"><span class="font-bold" style="color:${MP_SLOT_COLORS[i % MP_SLOT_COLORS.length]}">#${i + 1}</span> ${escHtml(p.name)} <span class="text-slate-400 text-[9px]">(${escHtml(carLabel)})</span></span>
        <span>${badge}</span>
      </div>`;
    }).join('');

    bodyHtml += `
      <div class="w-full p-2.5 rounded-[2px] bg-[#14171d] border border-emerald-500/40 space-y-2">
        <div class="flex items-center justify-between gap-2">
          <div class="min-w-0">
            <div class="text-xs font-black text-white truncate">${escHtml(mpState.roomName || ('ROOM ' + mpState.roomCode))} <span class="mono text-[10px] px-1.5 py-0.5 rounded ${mpState.isPublic ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-300'}">${mpState.isPublic ? 'OPEN' : 'PRIVATE'}</span></div>
            <div class="flex items-center gap-1.5 mt-0.5">
              <span class="mono text-[10px] text-slate-400">CODE:</span>
              <span class="mono text-xs font-black tracking-widest text-emerald-300">${escHtml(mpState.roomCode)}</span>
              <button id="mp-btn-copy" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-white/15 mono text-[9px] text-slate-200">コピー</button>
            </div>
          </div>
          <span class="mono text-xs font-bold text-white shrink-0">${mpState.players.size} / ${curMax} 人</span>
        </div>
        ${isHost ? `<div class="grid grid-cols-3 gap-1.5 text-[10px]">
          <input id="mp-host-roomname" type="text" maxlength="20" value="${escHtml(mpState.roomName)}" placeholder="ルーム名" class="bg-slate-900 border border-white/15 rounded-[2px] px-2 py-1 text-white font-bold outline-none" />
          <select id="mp-host-public" class="bg-slate-900 border border-white/15 rounded-[2px] px-1.5 py-1 text-white font-bold">
            <option value="0" ${!mpState.isPublic ? 'selected' : ''}>限定公開</option>
            <option value="1" ${mpState.isPublic ? 'selected' : ''}>オープン</option>
          </select>
          <select id="mp-host-maxp" class="bg-slate-900 border border-white/15 rounded-[2px] px-1.5 py-1 text-white font-bold">
            ${[2, 4, 6, 8, 12, 16].map(n => `<option value="${n}" ${curMax === n ? 'selected' : ''}>最大${n}人</option>`).join('')}
          </select>
        </div>` : ''}
        <div class="grid grid-cols-2 gap-1.5 text-[11px]">
          <select id="mp-host-course" ${!isHost ? 'disabled' : ''} class="bg-slate-900 border border-white/15 rounded-[2px] px-2 py-1 text-white font-bold disabled:opacity-75">${courseOpts}</select>
          <select id="mp-host-mode" ${!isHost ? 'disabled' : ''} class="bg-slate-900 border border-white/15 rounded-[2px] px-2 py-1 text-white font-bold disabled:opacity-75">
            <option value="freerun" ${mpState.mode === 'freerun' ? 'selected' : ''}>フリーラン・ドリフト</option>
            <option value="race" ${mpState.mode === 'race' ? 'selected' : ''}>オンラインレース</option>
          </select>
        </div>
        <div class="flex items-center justify-between gap-2 text-[11px]">
          <select id="mp-host-collision" ${!isHost ? 'disabled' : ''} class="bg-slate-900 border border-white/15 rounded-[2px] px-2 py-1 text-white font-bold disabled:opacity-75 flex-1">
            <option value="0" ${!mpState.collision ? 'selected' : ''}>車両接触: ゴースト (接触なし)</option>
            <option value="1" ${mpState.collision ? 'selected' : ''}>車両接触: あり (クリーンバトル)</option>
          </select>
          ${mpState.mode === 'race' ? `<select id="mp-host-laps" ${!isHost ? 'disabled' : ''} class="bg-slate-900 border border-white/15 rounded-[2px] px-2 py-1 text-white font-bold disabled:opacity-75">
            ${[1, 2, 3, 5].map(l => `<option value="${l}" ${mpState.laps === l ? 'selected' : ''}>${l}周</option>`).join('')}
          </select>` : ''}
        </div>
        <div class="grid grid-cols-2 gap-1 max-h-40 overflow-y-auto">${slotsHtml}</div>
        <div class="flex items-center gap-2 pt-1">
          ${isHost
            ? `<button id="mp-btn-start" class="flex-1 py-3.5 rounded-[2px] bg-orange-500 hover:bg-orange-400 text-slate-950 font-black text-sm tracking-wider">全員で出走！ (START)</button>`
            : `<button id="mp-btn-ready" class="flex-1 py-3.5 rounded-[2px] ${mpState.myReady ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-white border border-white/20'} font-black text-sm">${mpState.myReady ? '準備OK (解除)' : '準備OK (READY)'}</button>`
          }
          <button id="mp-btn-leave" class="px-4 py-3.5 rounded-[2px] bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-rose-300 font-bold text-sm">${isHost ? '解散' : '退出'}</button>
        </div>
      </div>`;
  }

  menuCourseEl.innerHTML = bodyHtml;

  const nameEl = document.getElementById('mp-name-input');
  if (nameEl) {
    nameEl.addEventListener('change', () => {
      mpState.myName = nameEl.value.trim().slice(0, 12) || 'Driver';
      UmouSettings.set('mpName', mpState.myName);
      mpPushProfileUpdate();
    });
  }
  const physSel = document.getElementById('mp-physics-select');
  if (physSel) physSel.addEventListener('change', () => {
    mpState.physicsMode = physSel.value === 'existing' ? 'existing' : 'real';
    liveSetup.physicsMode = mpState.physicsMode;
    if (typeof setupCacheVersion !== 'undefined') setupCacheVersion++;
    if (typeof syncTuningUiFromState === 'function') syncTuningUiFromState();
  });
  const mpTransSel = document.getElementById('mp-trans-select');
  if (mpTransSel) {
    mpTransSel.addEventListener('change', () => {
      manualTrans = (mpTransSel.value === 'mt');
      if (btnMt) {
        btnMt.textContent = manualTrans ? 'MT' : 'AT';
        btnMt.className = manualTrans
          ? 'px-1.5 py-1 rounded-md bg-orange-500/25 border border-orange-400/50 text-orange-300 text-[10px] font-bold'
          : 'px-1.5 py-1 rounded-md bg-sky-500/20 border border-sky-400/40 text-sky-300 text-[10px] font-bold';
      }
      if (hudTransMode) hudTransMode.textContent = manualTrans ? 'MT' : 'AT';
    });
  }
  const carSel = document.getElementById('mp-car-select');
  if (carSel) {
    carSel.addEventListener('change', () => {
      if (selectCarEl) { selectCarEl.value = carSel.value; selectCarEl.dispatchEvent(new Event('change')); }
      applyCarPaintColor(mpState.myColor);
      updateMenuHeroLabel();
      mpPushProfileUpdate();
    });
  }
  menuCourseEl.querySelectorAll('.mp-color-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      mpState.myColor = Number(btn.getAttribute('data-mp-color'));
      applyCarPaintColor(mpState.myColor);
      mpPushProfileUpdate();
      renderMpLobbyView();
    });
  });

  const rnPre = document.getElementById('mp-room-name-input');
  if (rnPre) rnPre.addEventListener('input', () => { mpState.roomName = rnPre.value.trim().slice(0, 20); });
  const pubPre = document.getElementById('mp-pre-public');
  if (pubPre) pubPre.addEventListener('change', () => { mpState.isPublic = (pubPre.value === '1'); });
  const maxPre = document.getElementById('mp-pre-maxp');
  if (maxPre) maxPre.addEventListener('change', () => { mpState.maxPlayers = Number(maxPre.value) || 16; renderMpLobbyView(); });
  const preCourse = document.getElementById('mp-pre-course');
  if (preCourse) preCourse.addEventListener('change', () => { mpState.course = preCourse.value; if (mpState.course === 'drag' || mpState.course === 'touge') mpState.laps = 1; renderMpLobbyView(); });
  const preMode = document.getElementById('mp-pre-mode');
  if (preMode) preMode.addEventListener('change', () => { mpState.mode = preMode.value; renderMpLobbyView(); });
  const preLaps = document.getElementById('mp-pre-laps');
  if (preLaps) preLaps.addEventListener('change', () => { mpState.laps = Number(preLaps.value) || 1; });
  const preCol = document.getElementById('mp-pre-collision');
  if (preCol) preCol.addEventListener('change', () => { mpState.collision = (preCol.value === '1'); });
  const scanBtn = document.getElementById('mp-btn-scan-public');
  if (scanBtn) scanBtn.addEventListener('click', () => mpScanPublicRooms());
  menuCourseEl.querySelectorAll('.mp-pub-join-btn').forEach(btn => {
    btn.addEventListener('click', () => mpJoinRoom(btn.getAttribute('data-pub-join') || ''));
  });
  const hrnEl = document.getElementById('mp-host-roomname');
  if (hrnEl) hrnEl.addEventListener('change', () => { mpState.roomName = hrnEl.value.trim().slice(0, 20) || (mpState.myName + 'のルーム'); mpBroadcast(mpRosterPayload()); renderMpLobbyView(); });
  const hpubEl = document.getElementById('mp-host-public');
  if (hpubEl) hpubEl.addEventListener('change', () => { mpState.isPublic = (hpubEl.value === '1'); syncPublicBeacon(); mpBroadcast(mpRosterPayload()); renderMpLobbyView(); });
  const hmaxEl = document.getElementById('mp-host-maxp');
  if (hmaxEl) hmaxEl.addEventListener('change', () => { mpState.maxPlayers = Math.max(mpState.players.size, Number(hmaxEl.value) || 16); mpBroadcast(mpRosterPayload()); renderMpLobbyView(); });
  const createBtn = document.getElementById('mp-btn-create');
  if (createBtn) createBtn.addEventListener('click', () => mpCreateRoom());
  const joinBtn = document.getElementById('mp-btn-join');
  if (joinBtn) joinBtn.addEventListener('click', () => {
    const codeEl = document.getElementById('mp-join-code');
    mpJoinRoom(codeEl ? codeEl.value : '');
  });
  const localHostBtn = document.getElementById('mp-btn-local-host');
  if (localHostBtn) localHostBtn.addEventListener('click', () => mpCreateLocalRoom());
  const localJoinBtn = document.getElementById('mp-btn-local-join');
  if (localJoinBtn) localJoinBtn.addEventListener('click', () => mpJoinLocalRoom());
  const cancelBtn = document.getElementById('mp-btn-cancel');
  if (cancelBtn) cancelBtn.addEventListener('click', () => destroyMpSession('接続をキャンセルしました'));
  const copyBtn = document.getElementById('mp-btn-copy');
  if (copyBtn) copyBtn.addEventListener('click', () => {
    if (navigator.clipboard) navigator.clipboard.writeText(mpState.roomCode).catch(() => {});
    copyBtn.textContent = 'コピー済!';
    setTimeout(() => { copyBtn.textContent = 'コピー'; }, 1400);
  });
  const hcEl = document.getElementById('mp-host-course');
  if (hcEl) hcEl.addEventListener('change', () => { mpState.course = hcEl.value; if (mpState.course === 'drag' || mpState.course === 'touge') mpState.laps = 1; mpBroadcast(mpRosterPayload()); renderMpLobbyView(); });
  const hmEl = document.getElementById('mp-host-mode');
  if (hmEl) hmEl.addEventListener('change', () => { mpState.mode = hmEl.value; mpBroadcast(mpRosterPayload()); renderMpLobbyView(); });
  const hcolEl = document.getElementById('mp-host-collision');
  if (hcolEl) hcolEl.addEventListener('change', () => { mpState.collision = hcolEl.value === '1'; mpBroadcast(mpRosterPayload()); });
  const hlapEl = document.getElementById('mp-host-laps');
  if (hlapEl) hlapEl.addEventListener('change', () => { mpState.laps = Number(hlapEl.value) || 1; mpBroadcast(mpRosterPayload()); });

  const startBtn = document.getElementById('mp-btn-start');
  if (startBtn) startBtn.addEventListener('click', () => mpHostStartSession());
  const readyBtn = document.getElementById('mp-btn-ready');
  if (readyBtn) readyBtn.addEventListener('click', () => {
    mpState.myReady = !mpState.myReady;
    mpPushProfileUpdate();
    renderMpLobbyView();
  });
  const leaveBtn = document.getElementById('mp-btn-leave');
  if (leaveBtn) leaveBtn.addEventListener('click', () => { destroyMpSession(); renderMpLobbyView(); });
}

function mpPushProfileUpdate() {
  const curCar = selectCarEl ? selectCarEl.value : 'r33';
  if (mpState.role === 'host' && mpState.active) {
    const me = mpState.players.get(mpState.myId);
    if (me) { me.name = mpState.myName; me.car = curCar; me.color = mpState.myColor; }
    mpBroadcast(mpRosterPayload());
  } else if (mpState.role === 'guest' && mpState.active && mpState.hostConn) {
    mpSend(mpState.hostConn, { t: 'profile', name: mpState.myName, car: curCar, color: mpState.myColor, ready: mpState.myReady });
  }
}

// In-Game MP HUD Listeners
document.getElementById('mp-hud-toggle-list')?.addEventListener('click', () => {
  mpState.standingsOpen = !mpState.standingsOpen;
  document.getElementById('mp-hud-standings')?.classList.toggle('hidden', !mpState.standingsOpen);
});
document.getElementById('mp-hud-toggle-chat')?.addEventListener('click', () => {
  mpState.chatOpen = !mpState.chatOpen;
  document.getElementById('mp-hud-chat-box')?.classList.toggle('hidden', !mpState.chatOpen);
});
document.getElementById('mp-hud-toggle-menu')?.addEventListener('click', () => {
  document.getElementById('mp-hud-room-menu')?.classList.toggle('hidden');
});
document.getElementById('mp-hud-lobby')?.addEventListener('click', () => {
  mpState.phase = 'lobby';
  if (mpHudEl) mpHudEl.classList.add('hidden');
  if (mpCountdownEl) mpCountdownEl.classList.add('hidden');
  menuActive = true;
  menuSubMode = 'multiplayer';
  syncHudVisibilityForMenu();
  renderMainMenu();
});
document.getElementById('mp-hud-leave')?.addEventListener('click', () => {
  destroyMpSession();
  menuActive = true;
  menuSubMode = null;
  syncHudVisibilityForMenu();
  renderMainMenu();
});
document.querySelectorAll('.mp-emote-btn').forEach(b => {
  b.addEventListener('click', () => sendMpChat(b.getAttribute('data-mp-emote')));
});
document.getElementById('mp-hud-chat-send')?.addEventListener('click', () => {
  const inp = document.getElementById('mp-hud-chat-input');
  if (inp && inp.value.trim()) { sendMpChat(inp.value.trim()); inp.value = ''; }
});
function sendMpChat(txt) {
  const clean = String(txt || '').trim().slice(0, 80);
  if (!clean || !mpState.active) return;
  mpAddChat(mpState.myName, clean, mpState.mySlot);
  if (mpState.role === 'host') mpBroadcast({ t: 'chat', name: mpState.myName, text: clean, slot: mpState.mySlot });
  else if (mpState.hostConn) mpSend(mpState.hostConn, { t: 'chat', text: clean });
}
window.addEventListener('beforeunload', () => { if (mpState.active) destroyMpSession(); });

function stepMultiplayer(now, dt, simRunning) {
  if (mpState.active && (mpState.phase === 'racing' || mpState.phase === 'countdown')) {
    if (CAR_PARAMS.maxBoostBar > 2.35) CAR_PARAMS.maxBoostBar = 2.35;
    if (CAR_PARAMS.mass < 650) CAR_PARAMS.mass = 650;
    if (!Number.isFinite(state.vx) || !Number.isFinite(state.vz) || Math.hypot(state.vx, state.vz) > 145) {
      const sC = Math.hypot(state.vx, state.vz) || 1;
      state.vx = (state.vx / sC) * 140; state.vz = (state.vz / sC) * 140;
    }
  }
  if (!mpState.active || (mpState.phase !== 'countdown' && mpState.phase !== 'racing')) return;

  // 1. Countdown lock
  if (mpState.phase === 'countdown') {
    const rem = mpState.countdownEndMs - now;
    if (rem > 0) {
      if (mpCountdownEl) mpCountdownEl.classList.remove('hidden');
      if (mpCountdownTextEl) mpCountdownTextEl.textContent = String(Math.ceil(rem / 1000));
      state.vx = 0; state.vz = 0; state.pedalPos = 0;
    } else {
      mpState.phase = 'racing';
      if (mpCountdownTextEl) mpCountdownTextEl.textContent = 'GO!';
      setTimeout(() => { if (mpCountdownEl) mpCountdownEl.classList.add('hidden'); }, 750);
    }
  }

  // 2. Track lap/progress in MP Race
  if (mpState.mode === 'race' && mpState.phase === 'racing' && !mpState.myFin) {
    if ((mpState.course === 'bayline' && baylineBuilt && baylineNodes.length > 0) || (mpState.course === 'shuto' && shutoBuilt && shutoNodes.length > 0)) {
      const arrN = mpState.course === 'bayline' ? baylineNodes : shutoNodes;
      const cur = mpState.course === 'bayline' ? (baylineClosestIdx || 0) : (shutoClosestIdx || 0);
      const N = arrN.length;
      if (mpState.prevNodeIdx > N * 0.8 && cur < N * 0.2) mpState.myLap++;
      mpState.prevNodeIdx = cur;
      mpState.myProg = (mpState.myLap - 1) * N + cur;
      if (mpState.myLap > mpState.laps) {
        mpState.myFin = true;
        mpState.myFinMs = Math.round(now - mpState.raceStartMs);
        mpToast('ゴール！');
      }
    } else if (mpState.course === 'nring' && nringBuilt && nringNodes.length > 0) {
      const N = nringNodes.length;
      const cur = nringClosestIdx || 0;
      if (mpState.prevNodeIdx > N * 0.8 && cur < N * 0.2) mpState.myLap++;
      mpState.prevNodeIdx = cur;
      mpState.myProg = (mpState.myLap - 1) * N + cur;
      if (mpState.myLap > mpState.laps) {
        mpState.myFin = true;
        mpState.myFinMs = Math.round(now - mpState.raceStartMs);
        mpToast(`ゴール！ タイム ${(mpState.myFinMs / 1000).toFixed(2)}s`);
      }
    } else if (mpState.course === 'touge' && tougeNodes && tougeNodes.length > 0) {
      const N = tougeNodes.length;
      const cur = tougeClosestIdx || 0;
      mpState.myProg = cur;
      if (cur >= N - 8) {
        mpState.myFin = true;
        mpState.myFinMs = Math.round(now - mpState.raceStartMs);
        mpToast(`ゴール！ タイム ${(mpState.myFinMs / 1000).toFixed(2)}s`);
      }
    } else if (mpState.course === 'drag') {
      mpState.myProg = Math.max(0, state.x - 424);
      if (state.x >= 1424) {
        mpState.myFin = true;
        mpState.myFinMs = Math.round(now - mpState.raceStartMs);
        mpToast(`ゴール！ タイム ${(mpState.myFinMs / 1000).toFixed(2)}s`);
      }
    } else if (mpState.course === 'circuit' && circuitNodes && circuitNodes.length > 0) {
      const N = circuitNodes.length;
      const cur = circuitClosestIdx || 0;
      if (mpState.prevNodeIdx > N * 0.8 && cur < N * 0.2) mpState.myLap++;
      mpState.prevNodeIdx = cur;
      mpState.myProg = (mpState.myLap - 1) * N + cur;
      if (mpState.myLap > mpState.laps) {
        mpState.myFin = true;
        mpState.myFinMs = Math.round(now - mpState.raceStartMs);
        mpToast(`ゴール！ タイム ${(mpState.myFinMs / 1000).toFixed(2)}s`);
      }
    }
  }

  // 3. Send local pose (30Hz) & Host world snapshot (25Hz)
  if (now - mpState.lastPoseSentMs >= 33) {
    mpState.lastPoseSentMs = now;
    mpState.seqOut++;
    const spd = Math.hypot(state.vx, state.vz);
    const isWarpPose = !!mpState.pendingWarpFlag;
    mpState.pendingWarpFlag = false;
    const myPose = {
      t: 'pose', seq: mpState.seqOut, warp: isWarpPose,
      x: +state.x.toFixed(3), y: +state.y.toFixed(3), z: +state.z.toFixed(3),
      yaw: +mpWrapAnglePi(state.yaw).toFixed(4),
      pitch: +((state.pitch || 0) + (state.roadPitch || 0)).toFixed(3),
      roll: +((state.roll || 0) + (state.roadRoll || 0)).toFixed(3),
      vx: +state.vx.toFixed(2), vz: +state.vz.toFixed(2),
      steer: +(state.steerAngle || 0).toFixed(3),
      brk: (state.brakePedalPos > 0.1 || state.ebrakePressure > 0.1),
      spd: +spd.toFixed(2),
      lap: mpState.myLap, prog: mpState.myProg, fin: mpState.myFin, finMs: mpState.myFinMs
    };
    if (mpState.role === 'guest' && mpState.hostConn) {
      mpSend(mpState.hostConn, myPose);
    } else if (mpState.role === 'host') {
      const me = mpState.players.get(mpState.myId);
      if (me) { me.lap = mpState.myLap; me.prog = mpState.myProg; me.fin = mpState.myFin; me.finMs = mpState.myFinMs; }
    }
  }

  const worldIntv = mpState.players.size > 8 ? 55 : 40;
  if (mpState.role === 'host' && now - mpState.lastWorldSentMs >= worldIntv) {
    mpState.lastWorldSentMs = now;
    const spd = Math.hypot(state.vx, state.vz);
    const isWarpHost = !!mpState.pendingHostWarpFlag;
    mpState.pendingHostWarpFlag = false;
    const list = [{
      id: mpState.myId, seq: mpState.seqOut, warp: isWarpHost,
      x: +state.x.toFixed(3), y: +state.y.toFixed(3), z: +state.z.toFixed(3),
      yaw: +mpWrapAnglePi(state.yaw).toFixed(4),
      pitch: +((state.pitch || 0) + (state.roadPitch || 0)).toFixed(3),
      roll: +((state.roll || 0) + (state.roadRoll || 0)).toFixed(3),
      vx: +state.vx.toFixed(2), vz: +state.vz.toFixed(2),
      steer: +(state.steerAngle || 0).toFixed(3),
      brk: (state.brakePedalPos > 0.1 || state.ebrakePressure > 0.1),
      spd: +spd.toFixed(2),
      lap: mpState.myLap, prog: mpState.myProg, fin: mpState.myFin, finMs: mpState.myFinMs
    }];
    for (const [pid, rem] of mpState.remotes.entries()) {
      const last = rem.snapBuf[rem.snapBuf.length - 1];
      const pl = mpState.players.get(pid);
      if (last) {
        list.push({
          id: pid, seq: rem.lastSeq,
          x: +last.x.toFixed(3), y: +last.y.toFixed(3), z: +last.z.toFixed(3),
          yaw: +last.yaw.toFixed(4), pitch: +last.pitch.toFixed(3), roll: +last.roll.toFixed(3),
          vx: +last.vx.toFixed(2), vz: +last.vz.toFixed(2),
          steer: +last.steer.toFixed(3), brk: !!last.brk, spd: +last.spd.toFixed(2),
          lap: pl ? pl.lap : 1, prog: pl ? pl.prog : 0, fin: pl ? pl.fin : false, finMs: pl ? pl.finMs : 0
        });
      }
    }
    mpBroadcast({ t: 'world', list });
  }

  // 3b. Host broadcasts authoritative traffic snapshot (12.5Hz) on Bayline / Shuto
  if (mpState.role === 'host' && (mpState.course === 'bayline' || mpState.course === 'shuto') && now - (mpState.lastTrafficSentMs || 0) >= 80) {
    mpState.lastTrafficSentMs = now;
    mpState.trafficSeqOut = (mpState.trafficSeqOut || 0) + 1;
    if (mpState.course === 'shuto' && shutoBuilt && shutoTrafficCars.length > 0) {
      const d = new Array(shutoTrafficCars.length * 5);
      for (let i = 0; i < shutoTrafficCars.length; i++) {
        const sc = shutoTrafficCars[i];
        const b = i * 5;
        d[b]     = Math.round(sc.nodeF * 100);
        d[b + 1] = Math.round(sc.laneOff * 100);
        d[b + 2] = Math.round(sc.speedMps * 10);
        d[b + 3] = Math.round((sc.smoothLaneYaw || 0) * 1000);
        d[b + 4] = (sc.blinkerDir > 0 ? 1 : (sc.blinkerDir < 0 ? 2 : 0)) | ((sc.brkLightTimer > 0) ? 4 : 0) | (sc.seg === 'wangan' ? 8 : 0);
      }
      mpBroadcast({ t: 'traffic', c: 'shuto', seq: mpState.trafficSeqOut, d });
    } else if (mpState.course === 'bayline' && baylineBuilt && baylineSameTrafficCars.length > 0) {
      const d = new Array(baylineSameTrafficCars.length * 5);
      for (let i = 0; i < baylineSameTrafficCars.length; i++) {
        const sc = baylineSameTrafficCars[i];
        const b = i * 5;
        d[b]     = Math.round(sc.nodeF * 100);
        d[b + 1] = Math.round(sc.laneOff * 100);
        d[b + 2] = Math.round(sc.speedMps * 10);
        d[b + 3] = Math.round((sc.smoothLaneYaw || 0) * 1000);
        d[b + 4] = (sc.blinkerDir > 0 ? 1 : (sc.blinkerDir < 0 ? 2 : 0)) | ((sc.brkLightTimer > 0) ? 4 : 0);
      }
      const dOpp = new Array(baylineTrafficCars.length * 2);
      for (let i = 0; i < baylineTrafficCars.length; i++) {
        const tc = baylineTrafficCars[i];
        dOpp[i * 2]     = Math.round(tc.nodeF * 100);
        dOpp[i * 2 + 1] = Math.round(tc.speedMps * 10);
      }
      mpBroadcast({ t: 'traffic', c: 'bayline', seq: mpState.trafficSeqOut, d, dOpp });
    }
  }

  // 4. Interpolate & animate all remote vehicles smoothly (75ms buffer + bounded dead reckoning)
  const renderT = now - 75;
  const lerpAng = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
  for (const [pid, rem] of mpState.remotes.entries()) {
    const buf = rem.snapBuf;
    if (buf.length === 0) { rem.root.visible = false; continue; }
    rem.root.visible = true;
    let tx = rem.x, ty = rem.y, tz = rem.z, tyaw = rem.yaw, tp = rem.pitch, tr = rem.roll, tsteer = 0, tbrk = false, tspd = rem.speed;
    if (buf.length === 1 || renderT <= buf[0].t) {
      const s = buf[0];
      tx = s.x; ty = s.y; tz = s.z; tyaw = s.yaw; tp = s.pitch; tr = s.roll; tsteer = s.steer; tbrk = s.brk; tspd = s.spd;
    } else if (renderT >= buf[buf.length - 1].t) {
      const s = buf[buf.length - 1];
      const extSec = Math.min(0.18, (renderT - s.t) / 1000) * 0.85;
      tx = s.x + s.vx * extSec; ty = s.y; tz = s.z + s.vz * extSec;
      tyaw = s.yaw; tp = s.pitch; tr = s.roll; tsteer = s.steer; tbrk = s.brk; tspd = s.spd;
    } else {
      let i = 0;
      while (i < buf.length - 2 && buf[i + 1].t < renderT) i++;
      const s0 = buf[i], s1 = buf[i + 1];
      const span = Math.max(1, s1.t - s0.t);
      const alpha = THREE.MathUtils.clamp((renderT - s0.t) / span, 0, 1);
      if (Math.hypot(s1.x - s0.x, s1.z - s0.z) > 15.0) {
        tx = s1.x; ty = s1.y; tz = s1.z; tyaw = s1.yaw; tp = s1.pitch; tr = s1.roll;
      } else {
        tx = THREE.MathUtils.lerp(s0.x, s1.x, alpha);
        ty = THREE.MathUtils.lerp(s0.y, s1.y, alpha);
        tz = THREE.MathUtils.lerp(s0.z, s1.z, alpha);
        tyaw = lerpAng(s0.yaw, s1.yaw, alpha);
        tp = THREE.MathUtils.lerp(s0.pitch, s1.pitch, alpha);
        tr = THREE.MathUtils.lerp(s0.roll, s1.roll, alpha);
      }
      tsteer = THREE.MathUtils.lerp(s0.steer, s1.steer, alpha);
      tbrk = s1.brk; tspd = s1.spd;
    }
    rem.x = tx; rem.y = ty; rem.z = tz; rem.yaw = tyaw; rem.pitch = tp; rem.roll = tr; rem.speed = tspd;
    rem.root.position.set(tx, ty, tz);
    rem.root.rotation.set(0, tyaw, 0);
    rem.chassis.rotation.set(tp, 0, tr);
    if (rem.brakeMat) rem.brakeMat.emissiveIntensity = tbrk ? 1.85 : 0.16;
    rem.wheelSpinAngle = (rem.wheelSpinAngle + (tspd / 0.32) * dt) % (Math.PI * 2);
    for (const w of rem.wheels) {
      if (!w) continue;
      if (w.isFront) w.piv.rotation.y = tsteer;
      if (w.spin) w.spin.rotation.x = rem.wheelSpinAngle;
    }

    // Optional clean contact collision (only after 2.6s spawn ghosting)
    if (simRunning && mpState.collision && now > mpState.spawnGhostUntil) {
      const dx = state.x - tx, dz = state.z - tz;
      const dist = Math.hypot(dx, dz);
      const minSep = 1.95;
      if (dist > 0.05 && dist < minSep && Math.abs(state.y - ty) < 1.8) {
        const nx = dx / dist, nz = dz / dist;
        const overlap = minSep - dist;
        state.x += nx * overlap * 0.55;
        state.z += nz * overlap * 0.55;
        const relVn = state.vx * nx + state.vz * nz;
        if (relVn < 0) {
          const imp = Math.min(7.5, -relVn * 0.85);
          state.vx += nx * imp;
          state.vz += nz * imp;
        }
      }
    }
  }

  // 5. Update compact in-game HUD
  const cntEl = document.getElementById('mp-hud-count');
  if (cntEl) cntEl.textContent = `${mpState.players.size}/${mpState.maxPlayers || MP_MAX_PLAYERS}P`;
  if (mpState.standingsOpen) {
    const stEl = document.getElementById('mp-hud-standings');
    if (stEl) {
      const ranked = Array.from(mpState.players.values()).sort((a, b) => {
        if (a.fin && b.fin) return a.finMs - b.finMs;
        if (a.fin !== b.fin) return a.fin ? -1 : 1;
        return (b.prog || 0) - (a.prog || 0);
      });
      stEl.innerHTML = ranked.map((p, idx) => `<div class="flex items-center justify-between">
        <span><b style="color:${MP_SLOT_COLORS[p.slot % 6]}">${idx + 1}.</b> ${escHtml(p.name)}${p.id === mpState.myId ? ' (あなた)' : ''}</span>
        <span class="text-slate-400">${p.fin ? (p.finMs / 1000).toFixed(2) + 's' : (mpState.mode === 'race' ? `L${p.lap || 1}/${mpState.laps}` : 'RUN')}</span>
      </div>`).join('');
    }
  }
}

