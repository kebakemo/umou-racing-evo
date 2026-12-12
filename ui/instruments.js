'use strict';
const instruments=(()=>{
  const box=document.createElement('div');
  box.id='instrument';
  box.innerHTML=`<div id="revTrack"><div></div></div><div class="readout"><div class="ev-speed">0</div><div class="ev-speedunit">km/h</div><div class="ev-gear">1</div><div class="ev-drive">AT</div><div class="ev-rpm">900 RPM</div></div><div class="ev-pedals"><i></i><b></b></div>`;
  document.getElementById('tacho-cluster').appendChild(box);
  const el=n=>box.querySelector(n),speed=el('.ev-speed'),gear=el('.ev-gear'),trans=el('.ev-drive'),rpm=el('.ev-rpm'),th=el('b'),bk=el('i'),rev=el('#revTrack div');
  const button=document.createElement('button');
  document.getElementById('btn-pause-resume').before(button);
  button.className='hud-btn px-3 py-2 text-xs';
  let simple=!!UmouSettings.get('minimal',true);
  function set(){
    document.body.classList.toggle('cleanHUD',simple);
    button.textContent=simple?'メーター切替 · 数字':'メーター切替 · 針';
  }
  button.onclick=()=>{simple=!simple;set();UmouSettings.set('minimal',simple)};
  set();
  return ()=>{
    if(!simple||menuActive||spectateMode)return;
    const n=Math.max(0,state.rpm/(liveSetup.redlineRpm||8000));
    box.classList.toggle('shift-now',n>.927);
    speed.textContent=Math.round(state.displaySpeedKmh||0);
    const g=telemetry.isReversing?'R':String(state.gear);
    if(gear.textContent!==g){
      gear.textContent=g;gear.animate([{transform:'scale(1.27)'},{transform:'none'}],{duration:185});
    }
    trans.textContent=manualTrans?'MT':'AT';
    rpm.textContent=Math.round(state.rpm)+' RPM';
    rev.style.transform='scaleX('+Math.min(1,n)+')';
    th.style.transform='scaleX('+(state.pedalPos||0)+')';
    bk.style.transform='scaleX('+(state.brakePedalPos||0)+')';
  };
})();
