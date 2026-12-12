'use strict';
// Event selection and showroom. The 3D view only runs while it is visible.
const evo = (() => {
  const $ = id => document.getElementById(id);
  const icons={
    race:'M5 22V3m0 1c6-5 9 4 16 0v11c-6 4-10-5-16 0M5 9c6-5 10 4 16 0M10 3v11m6-9v11',
    drive:'M2 20 9 4h6l7 16H2ZM12 4v3m0 3v2m0 4v4',
    timeattack:'M10 2h4m-2 0v3m7 0 2 2m-1-1-2 2M12 5a8 8 0 1 1-.01 0M12 13l4-4',
    drift:'M3 18l3-9h12l3 9H3ZM4 18v2m16-2v2M6 15h2m8 0h2M2 6c4 2 4-4 9-3m1 3c4 1 5-4 10-3',
    multiplayer:'M12 2a10 10 0 1 1-.01 0ZM2 12h20M12 2a17 17 0 0 1 0 20 17 17 0 0 1 0-20Z',
    audio:'M3 9h4l5-4v14l-5-4H3zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
    mute:'M3 9h4l5-4v14l-5-4H3zm13 1 5 5m0-5-5 5',
    settings:'M3 6h6m4 0h8M3 12h11m4 0h3M3 18h3m4 0h11M9 4v4h4V4zm5 6v4h4v-4zm-8 6v4h4v-4z',
    expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
    garage:'M3 21V8l9-5 9 5v13M6 21V10h12v11M6 14h12M6 18h12',
    next:'M3 12h17m-7-7 7 7-7 7',close:'M5 5l14 14M5 19 19 5',
    pad:'M7 6h10q3 0 4 6l1 6q-1 4-6-2H8q-6 6-6 1l1-6q1-5 4-5ZM6 11h4m-2-2v4m7-1h.4m2-2h.4'
  };
  const icon=n=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[n]}"/></svg>`;
  const modes=[
    ['race','QUICK RACE','クイックレース','北コースで最大5台のAIと競う','レース設定へ'],
    ['drive','FREE DRIVE','フリー走行','羽毛高速、峠、サーキットを自由に走る','コースを選ぶ'],
    ['timeattack','TIME ATTACK','タイムアタック','車種ごとのベストラップに挑戦','タイム計測へ'],
    ['drift','DRIFT','ドリフト','コーナーをつないでコンボを伸ばす','ドリフト設定へ'],
    ['multiplayer','ONLINE','オンライン','ルームを作成して仲間と走る','ロビーへ']
  ];
  const title=`<div class="ev-logo"><img src="assets/mark.svg" alt="">UMOU <em>RACING</em><small>EVO</small></div>`;
  const home=document.createElement('main');
  home.id='evHome';
  const setup=document.createElement('section');
  setup.id='evGrid';setup.hidden=true;
  const modal=document.createElement('dialog');modal.id='evSettings';
  document.body.append(home,setup,modal);
  const btn=(id,n,label)=>`<button id="${id}" title="${label}" aria-label="${label}">${icon(n)}</button>`;
  home.innerHTML=`<div class="ev-bg"></div><header>${title}<nav>
    <button id="evGarage">${icon('garage')}ガレージ</button>
    ${btn('evSound',isMuted?'mute':'audio','サウンド切替')+btn('evOptions','settings','設定')+btn('evFull','expand','全画面')}</nav></header>
    <article><div id="evLabel"></div><h1 id="evName"></h1><p id="evDesc"></p>
    <button class="ev-go" id="evEnter"></button></article>
    <div class="ev-bottom"><div class="ev-tabs">${modes.map(([n,t,j],i)=>`<button data-ev="${i}">${icon(n)}<span><b>${t}</b><small>${j}</small></span></button>`).join('')}</div>
    <footer><span><kbd>←</kbd><kbd>→</kbd> モード選択　 <kbd>ENTER</kbd> 決定</span>
    <button id="evHelp">${icon('pad')} 操作方法</button><button id="evCredit">CREDITS</button><small>VER. 1.0</small></footer></div>`;
  let index=0, lastPad=0, active=false;
  const cars=MENU_REGISTRY.quickOptions[0].options;
  let course,weather='sunset',mt=UmouSettings.get('evoMT',false),number=5, laps=1,spawn='pa1';
  const routes={race:['nring'],timeattack:['corkscrew','nring','circuit','touge','shuto','custom'],drive:['shuto','touge','circuit','corkscrew','nring','docks','drag','custom'],drift:['circuit','touge','docks','corkscrew','drag','custom']};
  const trackNames={nring:'ノースループ',shuto:'羽毛高速',circuit:'ドリフトパーク',touge:'峠ダウンヒル',docks:'埠頭コンテナヤード',drag:'港湾ドラッグ',corkscrew:'コークスクリュー GP',custom:'コースエディタ'};
  const mode=()=>modes[index][0];
  function choose(i){
    index=(i+5)%5;
    const [n,t,j,d,a]=modes[index];
    $('evLabel').textContent=(n==='multiplayer'?'MULTIPLAYER':'SINGLE PLAYER')+'   /   0'+(index+1);
    $('evName').textContent=t;
    $('evDesc').textContent=d;
    $('evEnter').innerHTML=a+icon('next');
    home.querySelectorAll('[data-ev]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.ev===index));
    home.querySelector('article').animate([{opacity:.12,transform:'translateX(-12px)'},{opacity:1,transform:'none'}],{duration:240});
  }
  function show(){
    active=false;setup.hidden=true;home.hidden=false;
    document.body.classList.add('at-home');
    document.body.classList.remove('ev-ready');
    updateRoadSound();
    if(audioCtx)updateAudio();
    $('evSound').innerHTML=icon(isMuted?'mute':'audio');
    clearAllInputs();
  }
  function hide(){
    home.hidden=true;setup.hidden=true;active=false;
    document.body.classList.remove('at-home','ev-ready');
  }
  function garage(){
    hide();openCarStudio(true);
    studioCustomYaw=state.yaw+.8;studioCustomPitch=.25;
  }
  function enter(){
    hide();
    if(mode()==='multiplayer'){menuSubMode='multiplayer';renderMainMenu();return;}
    course=routes[mode()][0];weather=mode()==='drive'?'night':'sunset';
    active=true;setup.hidden=false;menuOrbitAngle=state.yaw+.75;
    document.body.classList.add('ev-ready');grid();
  }
  const options=(list,val)=>list.map(([id,l])=>`<option value="${id}" ${id==val?'selected':''}>${l}</option>`).join('');
  function row(label,id,list,val){return `<label>${label}<select id="${id}">${options(list,val)}</select></label>`}
  function grid(){
    const race=mode()==='race', cid=selectCarEl.value, car=cars.find(c=>c.value===cid);
    const street=!['r33','jdm','cc0'].includes(cid);
    const best=UmouSettings.getBestLap(course,cid);
    const drive={awd:'4WD',rwd:'RWD',fwd:'FWD'}[liveSettings.drivetrain];
    const before=$('evSheet')?.scrollTop||0;
    setup.innerHTML=`<button id="evBack">←　戻る</button><div id="evCarInfo">
      <span>${drive}　/　${CAR_PARAMS.mass.toLocaleString()} kg　/　${CAR_PARAMS.displacementL.toFixed(2)} L</span>
      <h2>${car.code}</h2><div class="ev-swatches">${MP_PAINTS.map(p=>`<button aria-label="${p.name}" data-hex="${p.hex}" style="background:#${p.hex.toString(16).padStart(6,'0')}"></button>`).join('')}</div></div>
    <div id="evSheet"><h2>${modes[index][1]}</h2>
    <div class="ev-track"><div><small>${race?(street?'STREET CUP':'TURBO CUP'):'COURSE'}</small>
    <strong>${trackNames[course]}</strong><small>${course==='drag'?'1,000 m':MENU_REGISTRY.courses[course].spec}${best?' · PB '+formatBestLapText(best):''}</small></div>${buildCourseMapSvg(course)}</div>
    ${race?'':row('コース','evRoute',routes[mode()].map(id=>[id,trackNames[id]]),course)}
    ${course==='shuto'?row('スタート','evSpawn',[['pa1','ウモウ PA'],['main_in','本線 内回り'],['wangan_in','湾岸線 西行き'],['oval_pa','海上オーバル PA'],['wangan','湾岸線 東行き'],['bridge','ベイブリッジ'],['cbd','都心環状 C1']],spawn):''}
    ${row('車種','evCar',cars.map(c=>[c.value,c.label]),cid)}
    ${['r33','jdm','coupe'].includes(cid)&&mode()!=='drift'?row('仕様','evClub',[[0,'標準'],[1,'Club Sport  /  軽量・エアロ装着']],+trackEdition):''}
    ${row('変速','evTrans',[[0,'AT　オートマチック'],[1,'MT　マニュアル']],+mt)}
    ${row('コンディション','evTime',[['day','昼間　/　ドライ'],['sunset','夕暮れ　/　ドライ'],['night','夜間　/　ドライ'],['rain','雨天　/　ウェット']],weather)}
    ${race?row('対戦車','evRivals',[[3,'AI  3台'],[5,'AI  5台']],number)+row('周回数','evLaps',[[1,'1 LAP'],[2,'2 LAPS'],[3,'3 LAPS']],laps)+row('AI ペース','evPace',[...new Set([80,90,100,110,Math.round(window.__aiPaceScale*100)])].sort((a,b)=>a-b).map(x=>[x,x+' %']),Math.round(window.__aiPaceScale*100)):''}
    <div class="ev-actions">${race?'<button id="evWatch">観戦</button>':''}<button class="ev-go" id="evStart">${course==='custom'?'エディタを開く':'スタート'} ${icon('next')}</button></div></div>`;
    $('evSheet').scrollTop=before;
    $('evCarInfo').querySelector('span').textContent=drive+'　/　'+liveSetup.massKg.toLocaleString()+' kg　/　'+CAR_PARAMS.displacementL.toFixed(2)+' L';
    $('evBack').onclick=()=>{if(trackEdition)setClub(false);wetRoad=false;show()};
    $('evStart').onclick=()=>start(false);
    if(race)$('evWatch').onclick=()=>start(true);
    setup.querySelectorAll('[data-hex]').forEach(b=>b.onclick=()=>applyCarPaintColor(+b.dataset.hex));
  }
  setup.onchange=e=>{
    const id=e.target.id,v=e.target.value;
    if(id==='evRoute')course=v;
    if(id==='evSpawn')spawn=v;
    if(id==='evTime'){weather=v;wetRoad=v==='rain'}
    if(id==='evRivals')number=+v;
    if(id==='evLaps')laps=+v;
    if(id==='evTrans'){mt=!!+v;UmouSettings.set('evoMT',mt)}
    if(id==='evPace'){$('range-ai-pace').value=v;$('range-ai-pace').dispatchEvent(new Event('input'))}
    if(id==='evClub')setClub(!!+v);
    if(id==='evCar'){
      if(trackEdition)setClub(false);
      selectCarEl.value=v;selectCarEl.dispatchEvent(new Event('change'));menuOrbitAngle=state.yaw+.82;
    }
    evoTone(500);grid();
    $(id)?.focus({preventScroll:true});
  };
  function start(watch){
    if(!active)return;
    hide();clearAllInputs();initAudio();setTransmissionMode(mt);
    wetRoad=weather==='rain';
    preDriveStage.mode=mode();
    if(mode()==='race'){
      const kind=['r33','jdm','cc0'].includes(selectCarEl.value)?'race':'street';
      raceTotalLaps=laps;
      preDriveStage.pendingLaunch={kind:'race',count:number,act:watch?'watch':kind+number};
    }else preDriveStage.pendingLaunch={kind:'course',cid:course,spawnId:spawn};
    document.body.classList.add('in-event');
    launchFromPreDrive(wetRoad?'day':weather);
  }
  function preferences(help){
    modal.innerHTML=`<header><h2>${help?'CONTROLS':'SETTINGS'}</h2>${btn('evClose','close','閉じる')}</header>
    ${help?`<dl>${[['アクセル / ブレーキ・後退','W / S ・ ↑ / ↓'],['ステアリング','A / D ・ ← / →'],['シフトダウン / アップ','Q / E'],['サイドブレーキ','SPACE'],['クラッチ','CTRL'],['視点 / 時間帯','C / L'],['リセット / ポーズ','R / ESC'],['サウンド切替','M']].map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl><p>スマホは横向き推奨。ポーズ画面でタッチ操作を選べます。ゲームパッドは左スティックで操舵、左右トリガーで制動・加速。</p>`:
    row('描画品質','evQuality',[['normal','高画質'],['eco','軽量'],['ultra','最軽量']],powerMode)+
    row('AI のペース補正','evAdapt',[[0,'固定'],[1,'プレイヤーに合わせる']],+UmouSettings.get('adaptive',false))+
    `<label>音量<input id="evVol" type="range" min="0" max="100" value="${UmouSettings.get('volume',.72)*100}"></label>
    <button id="evDetail">入力機器・画面設定　→</button>`}`;
    $('evClose').onclick=()=>modal.close();
    if(!help){
      $('evQuality').onchange=e=>applyPowerMode(e.target.value);
      $('evAdapt').onchange=e=>UmouSettings.set('adaptive',!!+e.target.value);
      $('evVol').oninput=e=>{
        const volume=e.target.value/100;UmouSettings.set('volume',volume);
        if(isMuted)$('btn-mute').click();
        if(masterGain)masterGain.gain.setTargetAtTime(volume,audioCtx.currentTime,.03);
      };
      $('evVol').onchange=()=>evoTone(900,.2);
      $('evDetail').onclick=()=>{modal.close();openMenuSubModal('device')};
    }
    modal.showModal();
  }
  $('evHelp').onclick=()=>preferences(true);$('evOptions').onclick=()=>preferences(false);
  $('evGarage').onclick=garage;$('evEnter').onclick=enter;
  $('evCredit').onclick=()=>openMenuSubModal('credit');$('evFull').onclick=toggleGameFullscreen;
  $('evSound').onclick=()=>$('btn-mute').click();
  $('btn-mute').addEventListener('click',()=>{UmouSettings.set('muted',isMuted);$('evSound').innerHTML=icon(isMuted?'mute':'audio')});
  $('btn-studio-back').addEventListener('click',show);
  $('btn-menu-back').addEventListener('click',show);
  $('btn-open-menu').addEventListener('click',show);
  home.querySelectorAll('[data-ev]').forEach(b=>b.onclick=()=>+b.dataset.ev===index?enter():choose(+b.dataset.ev));
  document.addEventListener('click',e=>{if(e.target.closest('#evHome button,#evGrid button,#evSettings button'))evoTone(e.target.closest('.ev-go')?790:450)},true);
  function action(k){
    if(modal.open||!menuSubModalEl.classList.contains('hidden'))return;
    if(!home.hidden){
      if(k==='Enter')enter();
      if(k==='ArrowRight'||k==='ArrowLeft'){choose(index+(k==='ArrowRight'?1:-1));evoTone(490)}
    }else if(active){
      if(k==='Escape')$('evBack').click();
      if(k==='Enter')start(false);
      if(k==='ArrowRight'||k==='ArrowLeft'){
        const car=$('evCar');car.selectedIndex=(car.selectedIndex+cars.length+(k==='ArrowRight'?1:-1))%cars.length;
        car.dispatchEvent(new Event('change'));
      }
    }else if(k==='Escape'&&carStudioOpen)$('btn-studio-back').click();
  }
  window.addEventListener('keydown',e=>{
    if(menuActive){
      if(e.target.closest('select,input,textarea')&&e.key!=='Escape'){e.stopImmediatePropagation();return}
      if(e.key==='Escape'&&!menuSubModalEl.classList.contains('hidden')){$('btn-menu-submodal-close').click();return}
      if(modal.open||!menuSubModalEl.classList.contains('hidden'))return;
      if(home.hidden&&!active&&!carStudioOpen)return;
      if(e.key==='Tab'||(e.key==='Enter'&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible')))return;
      e.stopImmediatePropagation();if(!e.repeat){initAudio();action(e.key)}
    }else if(pauseActive&&e.key!=='Escape'&&!mpState.active)e.stopImmediatePropagation();
  },true);
  let padLatch=false;
  function pad(now){
    if(now-lastPad<45)return;
    lastPad=now;
    const p=Array.from(navigator.getGamepads?.()||[]).find(Boolean);if(!p)return;
    const k=p.buttons[0]?.pressed?'Enter':p.buttons[1]?.pressed?'Escape':p.buttons[14]?.pressed||p.axes[0]<-.65?'ArrowLeft':p.buttons[15]?.pressed||p.axes[0]>.65?'ArrowRight':'';
    if(k&&!padLatch)action(k);padLatch=!!k;
  }
  selectCarEl.addEventListener('change',()=>{
    if(!mpState.active){
      UmouSettings.set('evCar',selectCarEl.value);
      const color=UmouSettings.get('paint-'+selectCarEl.value,null);
      if(color!=null)applyCarPaintColor(color);
    }
  });
  const saved=UmouSettings.get('evCar','r33');
  if(cars.some(c=>c.value===saved))selectCarEl.value=saved;
  selectCarEl.dispatchEvent(new Event('change'));
  if(saved==='r33'&&UmouSettings.get('paint-r33',null)==null)applyCarPaintColor(0xe2e8f0);
  choose(0);show();
  return {show,hide,pad};
})();
function evoPad(now){evo.pad(now)}

window.evoScreen=evo;
