'use strict';
// Crossed, alpha-tested tree cards. All pines share one procedurally drawn canopy atlas.
const forestTextures=[];
function treeStand(width,height,count,broad=false){
  const key=+broad;
  if(!forestTextures[key]){
    const leaf=document.createElement('canvas');leaf.width=384;leaf.height=640;
    const c=leaf.getContext('2d');
    let seed=3521;
    const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    c.fillStyle='#463728';c.beginPath();c.moveTo(184,640);c.lineTo(192,23);c.lineTo(200,640);c.fill();
    for(let i=0;i<265;i++){
      const f=(265-i)/265, y=20+f*522;
      const reach=(broad?Math.sqrt(1-(2*f-1)**2):Math.pow(f,.79))*151;
      const x=192+reach*(rand()*.68+.32)*(i%2?1:-1);
      const lum=12+rand()*10+(1-f)*7+(x<192?4:0);
      c.strokeStyle='#342e25';c.lineWidth=2;
      c.beginPath();c.moveTo(192,y-28);c.lineTo(x,y);c.stroke();
      for(let j=0;j<90;j++){
        const t=rand(), r=(2+rand()*8)*(broad?1.8:.9);
        c.fillStyle='hsl('+(86+rand()*37)+', '+(20+rand()*21)+'%, '+(lum+rand()*9)+'%)';
        c.beginPath();
        c.ellipse(192+(x-192)*t+rand()*11-5,y-32+t*43+rand()*19,r,r*1.72,rand()-.5,0,Math.PI*2);c.fill();
      }
    }
    const tex=new THREE.CanvasTexture(leaf);tex.anisotropy=2;forestTextures[key]=tex;
  }
  const geo=new THREE.BufferGeometry(),pos=[],uv=[],idx=[];
  for(let n=0;n<2;n++){
    const a=n*Math.PI*.5+.3,x=width*.5*Math.cos(a),z=width*.5*Math.sin(a),h=height*.5;
    pos.push(-x,-h,-z,x,-h,z,x,h,z,-x,h,-z);
    uv.push(0,0,1,0,1,1,0,1);
    const i=n*4;idx.push(i,i+1,i+2,i,i+2,i+3);
  }
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(idx);geo.computeVertexNormals();
  const mat=new THREE.MeshLambertMaterial({map:forestTextures[key],emissive:0x0d1215,emissiveMap:forestTextures[key],alphaTest:.37,side:THREE.DoubleSide});
  return new THREE.InstancedMesh(geo,mat,count);
}
