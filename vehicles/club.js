'use strict';
// Club Sport is an optional trim. Keep all original cars and their own engines.
const clubParts=new THREE.Group();
const carbon=new THREE.MeshStandardMaterial({color:0x11151d,metalness:.59,roughness:.33});
const edge=new THREE.MeshStandardMaterial({color:0xff4515,metalness:.36,roughness:.22});
function addClubPanel(size,pos,material=carbon,pitch=0){
  const panel=new THREE.Mesh(new THREE.BoxGeometry(...size),material);
  panel.position.set(...pos);panel.castShadow=true;panel.rotation.x=pitch;clubParts.add(panel);
}
addClubPanel([2.02,.047,.35],[0,1.48,-2],carbon,.14);
addClubPanel([1.92,.045,.46],[0,.14,2.18]);
addClubPanel([1.92,.018,.024],[0,.148,2.411],edge);
for(const side of [-1,1]){
  addClubPanel([.034,.31,.08],[.62*side,1.315,-1.96],carbon,-.3);
  addClubPanel([.024,.17,.43],[side,1.46,-2.02]);
  addClubPanel([.104,.075,1.99],[side*.938,.156,-.07]);
  addClubPanel([.014,.022,1.99],[side*.991,.137,-.07],edge);
}
chassisGroup.add(clubParts);clubParts.visible=false;
let clubBackup;
function setClub(on){
  if(on===trackEdition)return;
  trackEdition=on;clubParts.visible=on;
  r33Group.children.filter(x=>x.name==="factory-wing").forEach(x=>x.visible=!on);
  if(on){
    clubBackup={...liveSetup};
    const compact=selectCarEl.value!=='r33';
    clubParts.scale.set(compact?.93:1,compact?.92:1,compact?.936:1);
    Object.assign(liveSetup,{
      massKg:CAR_PARAMS.mass-(compact?68:96),rideHeightMm:-18,
      izScale:.94,frontSpringNmm:103,rearSpringNmm:87,frontDamperRatio:.78,rearDamperRatio:.73,
      aeroDownforceMul:1.83,aeroDragMul:1.085,finalDrive:CAR_PARAMS.finalDrive*1.06
    });
  }else if(clubBackup)Object.assign(liveSetup,clubBackup);
  setupCacheVersion++;
}
