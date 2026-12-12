'use strict';
// Reuse the full simulation on devices without a WebGL context.
function createDrivingRenderer(surface) {
  const force2D = new URLSearchParams(location.search).get('view') === '2d';
  if (!force2D) {
    const settings = {alpha:false,antialias:true,depth:true,stencil:true,powerPreference:'high-performance'};
    const gl = surface.getContext('webgl2',settings) || surface.getContext('webgl',settings)
      || surface.getContext('webgl2') || surface.getContext('webgl');
    if (gl) return new THREE.WebGLRenderer({canvas:surface,context:gl,antialias:true});
  }
  const ctx=surface.getContext('2d',{alpha:false});
  const noop=()=>{};
  const palette=['#d94227','#ffbe36','#277fe3','#52c9a8','#b99aec','#ededec'];
  let ratio=1;
  const rect=(x,y,w,h,color,r=0)=>{
    ctx.fillStyle=color;
    if (!r || !ctx.roundRect) return ctx.fillRect(x,y,w,h);
    ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();
  };
  function disk(x,y,r,color) {
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
  }
  function car(x,z,angle,paint,brake=false,player=false) {
    ctx.save();ctx.translate(x,z);ctx.rotate(-angle);ctx.scale(-1,-1);
    const compact=player && /kei|mitsu|wagonr/.test(selectCarEl.value);
    if(compact)ctx.scale(.86,.8);
    rect(-.86,-2.04,2,4.78,'#04090d80',.39);
    for(const sx of [-1,1]) {
      for(const sy of [-1,1])rect(sx*.86-.13,sy*1.38-.37,.26,.74,'#080b10',.05);
      rect(sx*.94-.12,-.55,.24,.13,paint,.06);
    }
    rect(-.92,-2.26,1.84,4.52,'#10141c',.35);
    rect(-.89,-2.23,1.78,4.39,paint,.33);
    const glint=ctx.createLinearGradient(-.89,0,.89,0);
    for(const [v,c] of [[0,'#0008'],[.1,'#fff6'],[.28,'#fff1'],[.8,'#1111'],[1,'#0205138c']]) glint.addColorStop(v,c);
    rect(-.89,-2.23,1.78,4.39,glint,.33);
    rect(-.775,-1.13,1.55,2.72,'#101d2b',.28);
    rect(-.718,-1.04,1.436,.74,'#3c586b',.2);
    rect(-.68,-.45,1.36,1.42,paint,.2);
    rect(-.68,-.45,1.36,1.42,glint,.2);
    rect(-.55,-.42,1.1,.04,'#ffffff88');
    if(player && selectCarEl.value==='kei')rect(-.76,.08,1.52,1.91,'#49515e',.12);
    if(player && (trackEdition||selectCarEl.value==='r33'))rect(-.89,1.81,1.78,.15,'#1c222c',.05);
    for(const s of [-1,1]){
      rect(.56*s-.22,-2.12,.44,.14,'#fcfded',.06);
      rect(.55*s-.24,2,.48,.16,brake?'#ff2100':'#9c1610',.04);
      if(brake)disk(.56*s,2.18,.35,'#ff331566');
    }
    ctx.restore();
  }
  function paint() {
    const id=selectCarEl.value;
    const mat=id==='r33'?r33PaintMatRef:id==='kei'?keiPaintMatRef:id==='jdm'?jdmPaintMatRef:
      ({hatch:hatchGroup,coupe:coupeGroup,crown:crownGroup,mitsu_i:mitsuIGroup,mitsu_i_cup:mitsuIGroup,wagonr_custom:wagonrGroup,cc0:cc0Group})[id]?.userData.paintMat;
    return '#'+(mat?.color?.getHexString()||'dce1eb');
  }
  function road(nodes,focus,radius,highway,closed) {
    const pieces=[];
    for(let i=0;i<nodes.length;i++){
      const a=nodes[i];
      if(Math.abs(a.x-focus.x)>radius || Math.abs(a.z-focus.z)>radius) continue;
      const b=nodes[i+1]||(closed?nodes[0]:null);
      if(!b) continue;
      const l=Math.hypot(b.x-a.x,b.z-a.z);
      if(l<.001 || l>80)continue;
      pieces.push({a,l,theta:Math.atan2(b.z-a.z,b.x-a.x),w:a.w||10,i});
    }
    for (const {a,l,theta,w,i} of pieces) {
      ctx.save();ctx.translate(a.x,a.z);ctx.rotate(theta);
      rect(-.55,-w/2-.62,l+1.1,w+1.24,highway?'#9ba4ae':i%4<2?'#e5e2d3':'#cb4539');
      if(!highway && i%3===0)for(const s of [-1,1]){
        const y=s*(w*.5+4+Math.cos(i*3)*1.6);
        disk(1,y+.6,2.8,'#142a246b');disk(0,y,2.4,'#17372e');disk(-.5,y-.4,1.76,'#2f5840');
      }
      ctx.restore();
    }
    for(const {a,l,theta,w,i} of pieces){
      ctx.save();ctx.translate(a.x,a.z);ctx.rotate(theta);
      rect(-.62,-w/2,l+1.24,w,wetRoad?'#344552':'#454951');
      for(const s of [-1,1]){
        rect(-.45,s*(w/2-.29),l+.9,.125,'#eeeae3');
        rect(-.45,s*w*.15,l+.9,.54,'#1018261c');
        if(highway&&i%4<2)rect(-.08,s*w*.156,l+.16,.11,'#c7d1d7');
      }
      if(!highway&&i===0)for(let j=0;j<24;j++)rect(.39*(j%2),w*(j/24-.5),.4,w/24,'#fff');
      ctx.restore();
    }
  }
  function render(world) {
    if(world!==scene || document.body.classList.contains('at-home'))return;
    const W=surface.width,H=surface.height;
    ctx.setTransform(1,0,0,1,0,0);
    const night=timeOfDay==='night',hw=activeWorld==='shuto';
    if(menuActive||carStudioOpen) {
      const x=W*(W>H ? .32 : .5),y=H*(W>H ? .46 : .27);
      const light=ctx.createRadialGradient(x,y,0,x,y,.6*W);
      light.addColorStop(0,'#465261');light.addColorStop(1,'#0c1119');
      rect(0,0,W,H,light);
      ctx.save();ctx.translate(x,y);
      const s=Math.min(W*.093,H*.117);
      ctx.scale(s,s);disk(0,0,2.84,'#e0f4ff25');disk(0,0,2.82,'#212b39');
      const angle=carStudioOpen ? ({front:0,rear:Math.PI,wheel:Math.PI/2})[studioCamMode] ?? (studioCustomYaw??menuOrbitAngle) : 1.08;
      car(0,0,angle,paint(),false,true);ctx.restore();
    } else {
      const rivals=activeWorld==='nring'?nringAiCars.filter(a=>a.active):[];
      const watched=spectateMode?rivals[spectateCarIdx%rivals.length]?.root:null;
      const focus=watched?.position||state,yaw=watched?.rotation.y??state.yaw;
      const zoom=cameraMode==='hood'?1.35:cameraMode==='bumper' ? .6 : 1;
      const scale=zoom*Math.min(W/33,H/(39+Math.min(65,Math.hypot(state.vx,state.vz)*.85)));
      const r=Math.hypot(W,H)/scale+18;
      const yard=activeWorld==='docks'||activeWorld==='drag';
      rect(0,0,W,H,yard?'#575d62':hw?'#1a3845':'#476648');
      ctx.save();ctx.translate(W/2,H*.71);ctx.rotate(yaw);ctx.scale(-scale,-scale);ctx.translate(-focus.x,-focus.z);
      if(yard){
        for(let i=Math.floor((focus.x-r)/8)*8;i<focus.x+r;i+=8)rect(i,focus.z-r,.1,2*r,'#ffffff25');
        if(focus.x>300){rect(400,-18,1200,36,'#343740');rect(400,-.08,1200,.16,'#fbeab3')}
        for(const b of colliders){
          if(b.minX>focus.x+r||b.maxX<focus.x-r||b.minZ>focus.z+r||b.maxZ<focus.z-r)continue;
          rect(b.minX,b.minZ,b.maxX-b.minX,b.maxZ-b.minZ,'#303239');
          rect(b.minX+.15,b.minZ+.15,b.maxX-b.minX-.3,b.maxZ-b.minZ-.3,'#975445');
        }
      } else if(hw) {
        const seg=shutoQueryHint?.seg||'main';
        for(const [k,list] of Object.entries(shutoRoadObj?.nodes||{}))if(k!==seg)road(list,focus,r,true,false);
        road(shutoRoadObj?.nodes[seg]||shutoNodes,focus,r,true,false);
        for(const b of SHUTO_MAP._extraBoxColliders||[]){
          if(Math.abs(focus.x-b.x)>r || Math.abs(focus.z-b.z)>r)continue;
          ctx.save();ctx.translate(b.x,b.z);ctx.rotate(-b.yaw);rect(-b.hw,-b.hl,b.hw*2,b.hl*2,'#717b83');ctx.restore();
        }
        for(const c of window.__shutoVisCand||[])if(c.d2<r*r)car(c.px,c.pz,c.yaw,palette[c.cIdx%6],c.braking);
      } else {
        const path={circuit:circuitNodes,corkscrew:corkscrewNodes,touge:tougeNodes,nring:nringNodes,bayline:baylineNodes,custom:customNodes}[activeWorld];
        if(path)road(path,focus,r,false,activeWorld!=='touge');
      }
      if(night)rect(focus.x-r,focus.z-r,r*2,r*2,'#0008206b');
      const rival=(root,i)=>car(root.position.x,root.position.z,root.rotation.y,palette[i%6]);
      rivals.forEach((a,i)=>rival(a.root,i));
      if(mpState.active)for(const rem of mpState.remotes.values())if(rem.root?.visible)rival(rem.root,3);
      if(!watched){
        car(state.x,state.z,state.yaw,paint(),liveEvents.brakeLightOn,true);
        ctx.translate(state.x,state.z);ctx.rotate(-state.yaw);
        ctx.beginPath();ctx.moveTo(-.5,-3.14);ctx.lineTo(0,-2.68);ctx.lineTo(.5,-3.14);ctx.strokeStyle='#ff692d';ctx.lineWidth=.2;ctx.stroke();
      }
      ctx.restore();
      if(wetRoad)for(let i=0;i<180;i++)rect((i*517)%W,(i*941+performance.now()*.8)%H,1,11,'#e2ecff51');
    }
    if(!menuActive&&!carStudioOpen)return;
    const text='2D  /  '+(force2D?'俯瞰モード':'WebGL が利用できないため俯瞰表示');
    ctx.textAlign='center';ctx.font='bold '+Math.max(11,Math.round(H*.016))+'px sans-serif';
    const tw=ctx.measureText(text).width;
    rect(W*.5-tw/2-10,H-29,tw+20,23,'#080c12cc',4);ctx.fillStyle='#f0f2f5';ctx.fillText(text,W*.5,H-13);
  }
  return {overhead:true,render,shadowMap:{},capabilities:{getMaxAnisotropy:()=>1,isWebGL2:false},
    info:{render:{calls:0,triangles:0}},setPixelRatio(v){ratio=Math.min(1.5,v)},
    setSize(w,h){surface.width=Math.ceil(w*ratio);surface.height=Math.ceil(h*ratio)},
    getDrawingBufferSize(v){return v.set(surface.width,surface.height)},
    clear:noop,compile:noop,setViewport:noop,setRenderTarget:noop,setScissorTest:noop};
}
