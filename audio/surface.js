'use strict';
// All signals pass through the main compressor and master mute.
function evoTone(hz,duration=.065,delay=0){
  if (!audioCtx || isMuted || !masterGain) return;
  const start=audioCtx.currentTime+delay, tone=audioCtx.createOscillator(), level=audioCtx.createGain();
  tone.frequency.value=hz; tone.type='sine';
  level.gain.setValueAtTime(.0001,start);
  level.gain.exponentialRampToValueAtTime(.075,start+.007);
  level.gain.exponentialRampToValueAtTime(.0001,start+duration);
  tone.connect(level);level.connect(masterComp||masterGain);
  tone.start(start);tone.stop(start+duration+.01);
}
let roadSound;
function makeSurfaceBand(hz,q,pan){
  const src=audioCtx.createBufferSource(), eq=audioCtx.createBiquadFilter(), level=audioCtx.createGain();
  src.buffer=noiseBufferGlobal;src.loop=true;
  eq.type='bandpass';eq.Q.value=q;eq.frequency.value=hz;level.gain.value=0;
  src.connect(eq);eq.connect(level);
  if(audioCtx.createStereoPanner){
    const spatial=audioCtx.createStereoPanner();spatial.pan.value=pan;
    level.connect(spatial);spatial.connect(masterComp||masterGain);
  }else level.connect(masterComp||masterGain);
  src.start(0,Math.random()*src.buffer.duration);
  return (volume,freq=hz)=>{
    const t=audioCtx.currentTime;
    level.gain.setTargetAtTime(volume,t,.045);
    eq.frequency.setTargetAtTime(freq,t,.05);
  };
}
function updateRoadSound(){
  if(!audioCtx || !noiseBufferGlobal || !masterGain)return;
  if(!roadSound) roadSound=[makeSurfaceBand(165,1.6,0),makeSurfaceBand(1080,10,-.68),makeSurfaceBand(1030,9,.68),makeSurfaceBand(4200,.72,0)];
  const driving=!menuActive&&!pauseActive&&!builderActive&&!spectateMode&&!isMuted;
  const v=driving?Math.hypot(state.vx,state.vz):0;
  const clamp=n=>Math.max(0,Math.min(n,1)), s=clamp(v/63);
  const slip=i=>Math.hypot((telemetry.alphaDeg[i]||0)/11,(telemetry.kappa[i]||0)/.36);
  const dirt=(state.wheelSurfaceMu||[]).some(n=>n<.9);
  roadSound[0](s*(dirt?.28:.085),90+s*310);
  for(let side=0;side<2;side++){
    const load=clamp(Math.max(slip(side),slip(side+2))-.55)*clamp(v/6);
    roadSound[side+1](load*(wetRoad?.086:.21),820+side*36+210*load+s*280+Math.sin(state.simTime*28)*12);
  }
  const tunnel=activeWorld==='shuto'&&shutoQueryHint?.inTunnel;
  roadSound[3](wetRoad&&driving&&!tunnel?.023+s*.083:0);
}
