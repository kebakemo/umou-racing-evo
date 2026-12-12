'use strict';
// Camera-facing precipitation. One draw call, no per-frame geometry allocation.
const rainGeo=new THREE.BufferGeometry();
const drops=new Float32Array(960*6);
const rainPos=new THREE.BufferAttribute(drops,3);
rainGeo.setAttribute('position',rainPos);
const rainField=new THREE.LineSegments(rainGeo,new THREE.LineBasicMaterial({color:0xc9e4ff,transparent:true,opacity:.25,depthWrite:false,fog:false}));
rainField.frustumCulled=false;
rainField.visible=false;scene.add(rainField);
for(let i=0;i<drops.length;i+=6){
  drops[i]=Math.random()*29-14.5;drops[i+1]=Math.random()*15-6;drops[i+2]=Math.random()*29-14.5;
}
function updateAtmosphere(now,dt){
  rainField.visible=wetRoad&&!menuActive&&!builderActive&&!(activeWorld==='shuto'&&shutoQueryHint?.inTunnel);
  if(!rainField.visible||pauseActive)return;
  rainField.position.copy(camera.position);
  const count=powerMode==='normal'?960:340;
  rainGeo.setDrawRange(0,count*2);
  for(let i=0;i<count*6;i+=6){
    const fall=13+(i%11);
    drops[i+1]-=dt*fall;
    if(drops[i+1]<-4){
      drops[i+1]+=15;drops[i]=Math.random()*29-14.5;drops[i+2]=Math.random()*29-14.5;
    }
    drops[i+3]=drops[i]+(state.vx-1.2)*.009;
    drops[i+4]=drops[i+1]+fall*.014;
    drops[i+5]=drops[i+2]+state.vz*.009;
  }
  rainPos.needsUpdate=true;
}

function roadFinish(){
  scene.traverseVisible(obj=>{
    const m=obj.material;
    if(!m||m.name!=='roadSkin')return;
    if(!m.userData.dry)m.userData.dry={roughness:m.roughness,metalness:m.metalness,level:m.envMapIntensity,color:m.color.clone()};
    const base=m.userData.dry;
    m.roughness=wetRoad?.32:base.roughness;
    m.metalness=wetRoad?.16:base.metalness;
    m.envMapIntensity=wetRoad?1.26:base.level;
    m.color.copy(base.color).multiplyScalar(wetRoad?.65:1);
  });
}
