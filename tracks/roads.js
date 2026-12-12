'use strict';
// ---- UMOU EXPRESSWAY (羽毛高速) Loader, Map Data, Traffic & Warp ----
/* UMOU EXPRESSWAY loader — Three.js r128, realistic Bayline-matched materials & walls */
(function(g){
function expandCorridors(map){
  if(!map.corridors||map._corridorsExpanded)return;
  map._corridorsExpanded=true;
  const segById={};
  map.segments.forEach(s=>segById[s.id]=s);
  // Smooth out legacy flat-pinned elevation steps on main (PA1 exit +1km & C1 return) before building tapers
  if(segById.main&&Array.isArray(segById.main.y)){
    const my=segById.main.y;
    if(my.length>1603&&Math.abs(my[1597]-my[1596])>0.12){
const yA=my[1595],yB=my[1602];
for(let k=1596;k<=1601;k++)my[k]=yA+(yB-yA)*((k-1595)/(1602-1595));
    }
    if(my.length>3490&&Math.abs(my[3487]-my[3486])>0.12){
const yA=my[3476],yB=my[3489];
for(let k=3477;k<=3488;k++)my[k]=yA+(yB-yA)*((k-3476)/(3489-3476));
    }
  }

  const resampleUniform=(ctrl,stepM)=>{
    const clean=[];
    for(let i=0;i<ctrl.length;i++){
if(!clean.length||Math.hypot(ctrl[i][0]-clean[clean.length-1][0],ctrl[i][1]-clean[clean.length-1][1])>0.5){
  clean.push(ctrl[i]);
}
    }
    const M=clean.length;
    const dense=[];
    const sub=24;
    for(let i=0;i<M-1;i++){
const p1=clean[i],p2=clean[i+1];
const p0=i>0?clean[i-1]:[p1[0]*2-p2[0],p1[1]*2-p2[1],p1[2]*2-p2[2]];
const p3=(i+2<M)?clean[i+2]:[p2[0]*2-p1[0],p2[1]*2-p1[1],p2[2]*2-p1[2]];
const d01=Math.pow(Math.max(1e-3,Math.hypot(p1[0]-p0[0],p1[1]-p0[1])),0.5);
const d12=Math.pow(Math.max(1e-3,Math.hypot(p2[0]-p1[0],p2[1]-p1[1])),0.5);
const d23=Math.pow(Math.max(1e-3,Math.hypot(p3[0]-p2[0],p3[1]-p2[1])),0.5);
const t0=0,t1=d01,t2=t1+d12,t3=t2+d23;
const lerpP=(a,b,ta,tb,t)=>{
  const w=Math.abs(tb-ta)>1e-6?(t-ta)/(tb-ta):0;
  return [a[0]+(b[0]-a[0])*w,a[1]+(b[1]-a[1])*w,a[2]+(b[2]-a[2])*w];
};
const kEnd=(i===M-2)?sub:sub-1;
for(let s=0;s<=kEnd;s++){
  const t=t1+(s/sub)*(t2-t1);
  const A1=lerpP(p0,p1,t0,t1,t),A2=lerpP(p1,p2,t1,t2,t),A3=lerpP(p2,p3,t2,t3,t);
  const B1=lerpP(A1,A2,t0,t2,t),B2=lerpP(A2,A3,t1,t3,t);
  dense.push(lerpP(B1,B2,t1,t2,t));
}
    }
    const sArr=[0];
    for(let k=1;k<dense.length;k++)sArr.push(sArr[k-1]+Math.hypot(dense[k][0]-dense[k-1][0],dense[k][1]-dense[k-1][1]));
    const total=sArr[sArr.length-1];
    const n=Math.max(20,Math.round(total/stepM)+1);
    const outX=[],outZ=[],outY=[];
    let j=0;
    for(let k=0;k<n;k++){
const s=(k/(n-1))*total;
while(j<sArr.length-2&&sArr[j+1]<s)j++;
const span=Math.max(1e-6,sArr[j+1]-sArr[j]);
const a=(s-sArr[j])/span;
outX.push(dense[j][0]+(dense[j+1][0]-dense[j][0])*a);
outZ.push(dense[j][1]+(dense[j+1][1]-dense[j][1])*a);
outY.push(dense[j][2]+(dense[j+1][2]-dense[j][2])*a);
    }
    return {n,x:outX,z:outZ,y:outY,total};
  };

  const tangAt=(seg,idx)=>{
    const m=seg.n,j=seg.closed?(idx+3)%m:Math.min(m-1,idx+3),h=seg.closed?(idx-3+m)%m:Math.max(0,idx-3);
    let dx=seg.x[j]-seg.x[h],dz=seg.z[j]-seg.z[h];
    const len=Math.hypot(dx,dz)||1;dx/=len;dz/=len;
    return [dx,dz,-dz,dx];
  };

  // Build exact flush-edge parallel taper nodes locked to parent segment (0.000m vertical step, 0.000m asphalt overlap!)
  const buildFlushTaper=(jct,wNom,isStart)=>{
    const pSeg=segById[jct.seg];
    const T=jct.taperN||40;
    const sd=jct.side; // -1 = left of parent, +1 = right of parent
    const txArr=[],tzArr=[],tyArr=[],twArr=[],teArr=[];
    for(let k=0;k<=T;k++){
const frac=isStart?(k/T):((T-k)/T);
const wi=Math.max(0.18,wNom*frac);
const pIdx=isStart?(jct.idx+k):(jct.idx-T+k);
const idxC=pSeg.closed?((pIdx+pSeg.n)%pSeg.n):Math.max(0,Math.min(pSeg.n-1,pIdx));
const [ptx,ptz,pnx,pnz]=tangAt(pSeg,idxC);
const pHalf=pSeg.w[idxC]*0.5;
const pEdgeLat=sd*pHalf;
const bCenterLat=sd*(pHalf+wi*0.5);
const pEdgeY=pSeg.y[idxC]+(pSeg.e[idxC]||0)*pEdgeLat;
const be=(pSeg.e[idxC]||0);
// Match branch inner edge height (-sd * wi/2) to parent outer edge height (pEdgeY) identically!
const by=pEdgeY-be*(-sd*wi*0.5);
txArr.push(pSeg.x[idxC]+pnx*bCenterLat);
tzArr.push(pSeg.z[idxC]+pnz*bCenterLat);
tyArr.push(by);
twArr.push(wi);
teArr.push(be);
    }
    return {x:txArr,z:tzArr,y:tyArr,w:twArr,e:teArr,side:sd,T};
  };

  const makeSegWithTapers=(id,midPts,wNom,jStart,jEnd,extra)=>{
    const sTap=jStart?buildFlushTaper(jStart,wNom,true):null;
    const eTap=jEnd?buildFlushTaper(jEnd,wNom,false):null;
    const X=[],Z=[],Y=[],W=[],E=[];
    const sT=sTap?sTap.T:0, eT=eTap?eTap.T:0;
    if(sTap){
for(let k=0;k<sTap.x.length-1;k++){X.push(sTap.x[k]);Z.push(sTap.z[k]);Y.push(sTap.y[k]);W.push(sTap.w[k]);E.push(sTap.e[k]);}
    }
    const dyStart=sTap?(sTap.y[sTap.y.length-1]-midPts.y[0]):0;
    const dyEnd=eTap?(eTap.y[0]-midPts.y[midPts.n-1]):0;
    const blendN=Math.min(36,Math.floor(midPts.n*0.4));
    for(let k=0;k<midPts.n;k++){
let yk=midPts.y[k];
if(sTap&&k<blendN){const t=k/blendN;const w=1-(t*t*(3-2*t));yk+=dyStart*w;}
if(eTap&&k>=midPts.n-blendN){const t=(midPts.n-1-k)/blendN;const w=1-(t*t*(3-2*t));yk+=dyEnd*w;}
X.push(midPts.x[k]);Z.push(midPts.z[k]);Y.push(yk);W.push(wNom);E.push(null);
    }
    if(eTap){
for(let k=1;k<eTap.x.length;k++){X.push(eTap.x[k]);Z.push(eTap.z[k]);Y.push(eTap.y[k]);W.push(eTap.w[k]);E.push(eTap.e[k]);}
    }
    // Gentle 8-pass Y smoothing around taper transition seams (keeps flush taper endpoints pinned)
    for(let pass=0;pass<8;pass++){
const Yc=Y.slice();
if(sTap&&sT>=2&&sT+30<Y.length-1){
  for(let i=sT;i<=sT+28;i++)Y[i]=Yc[i-1]*0.25+Yc[i]*0.5+Yc[i+1]*0.25;
}
if(eTap&&Y.length-1-eT-28>1){
  const endI=Y.length-1-eT;
  for(let i=endI-28;i<=endI;i++)Y[i]=Yc[i-1]*0.25+Yc[i]*0.5+Yc[i+1]*0.25;
}
    }
    const n=X.length;
    // Curvature-floor relaxation on interior (never touches flush tapers [0..sT+2] or [n-1-eT-2..n-1])
    const lockA=sT+1, lockB=n-1-eT-1;
    if(lockB-lockA>12){
for(let pass=0;pass<400;pass++){
  let any=false;
  for(let i=lockA;i<=lockB;i++){
    const i0=Math.max(0,i-4),i1=Math.min(n-1,i+4);
    const ax=X[i]-X[i0],az=Z[i]-Z[i0],bx=X[i1]-X[i],bz=Z[i1]-Z[i];
    const la=Math.hypot(ax,az)||1,lb=Math.hypot(bx,bz)||1;
    const dAng=Math.acos(Math.max(-1,Math.min(1,(ax*bx+az*bz)/(la*lb))));
    const R=(la+lb)*0.5/Math.max(1e-4,dAng);
    if(R<120.0){
      const mx=(X[i-1]+X[i+1])*0.5,mz=(Z[i-1]+Z[i+1])*0.5,my=(Y[i-1]+Y[i+1])*0.5;
      X[i]=X[i]*0.55+mx*0.45;Z[i]=Z[i]*0.55+mz*0.45;Y[i]=Y[i]*0.65+my*0.35;
      any=true;
    }
  }
  if(!any)break;
}
// Uniformly re-space interior [lockA-1..lockB+1] if relaxed
const subN=lockB-lockA+3;
const sA=[0];
for(let k=1;k<subN;k++)sA.push(sA[k-1]+Math.hypot(X[lockA-1+k]-X[lockA-2+k],Z[lockA-1+k]-Z[lockA-2+k]));
const tot=sA[subN-1];
if(tot>4){
  const rX=X.slice(lockA-1,lockB+2),rZ=Z.slice(lockA-1,lockB+2),rY=Y.slice(lockA-1,lockB+2);
  let jj=0;
  for(let k=1;k<subN-1;k++){
    const s=(k/(subN-1))*tot;
    while(jj<subN-2&&sA[jj+1]<s)jj++;
    const sp=Math.max(1e-6,sA[jj+1]-sA[jj]),aa=(s-sA[jj])/sp;
    X[lockA-1+k]=rX[jj]+(rX[jj+1]-rX[jj])*aa;
    Z[lockA-1+k]=rZ[jj]+(rZ[jj+1]-rZ[jj])*aa;
    Y[lockA-1+k]=rY[jj]+(rY[jj+1]-rY[jj])*aa;
  }
}
    }
    const kap=[],tun=[],eOut=[];
    for(let i=0;i<n;i++){
const iP=Math.max(0,i-6),iN=Math.min(n-1,i+6);
const tx0=X[i]-X[iP],tz0=Z[i]-Z[iP];
const tx1=X[iN]-X[i],tz1=Z[iN]-Z[i];
const l0=Math.hypot(tx0,tz0)||1,l1=Math.hypot(tx1,tz1)||1;
const cross=(tx0*tz1-tz0*tx1)/(l0*l1);
const kVal=Math.asin(Math.max(-0.99,Math.min(0.99,cross)))/12.0;
kap.push(kVal);
const eCurv=Math.max(-0.042,Math.min(0.042,-kVal*2.5));
if(E[i]!==null){
  eOut.push(E[i]);
}else{
  // Smooth blend of crossfall over 15 nodes after start taper and before end taper
  let b=1.0,eEdge=0;
  if(sTap&&i<sT+16){b=(i-sT)/16;eEdge=sTap.e[sT];}
  else if(eTap&&i>n-1-eT-16){b=(n-1-eT-i)/16;eEdge=eTap.e[0];}
  b=Math.max(0,Math.min(1,b));
  eOut.push(eEdge*(1-b)+eCurv*b);
}
const u=i/(n-1);
const inRng=extra&&extra.tunnelRange?(u>=extra.tunnelRange[0]&&u<=extra.tunnelRange[1]):false;
tun.push((inRng||Y[i]<2.5)?1:0);
    }
    // Wall opening: outer wall only off at very tip [0..3], inner wall off for entire taper [0..sT] and [n-1-eT..n-1]!
    const offL=[[0,2],[n-3,n-1]], offR=[[0,2],[n-3,n-1]];
    if(sTap){if(sTap.side<0)offR.push([0,sT]);else offL.push([0,sT]);}
    if(eTap){if(eTap.side<0)offR.push([n-1-eT,n-1]);else offL.push([n-1-eT,n-1]);}
    return {
id,n,closed:false,x:X,z:Z,y:Y,w:W,e:eOut,kap,tun,
jStart:jStart||null,jEnd:jEnd||null,
taperStartN:sT,taperEndN:eT,
bridgeRange:extra&&extra.bridgeRange||null,
wall:{L:{off_idx:offL},R:{off_idx:offR}}
    };
  };

  Object.keys(map.corridors).forEach(cid=>{
    const spec=map.corridors[cid];
    const base=resampleUniform(spec.ctrl,spec.stepM||2.0);
    const segOut=makeSegWithTapers(cid+'_out',base,spec.w,spec.jctOutStart,spec.jctOutEnd,spec);
    segById[segOut.id]=segOut;

    const n=base.n,sep=spec.sep||16.0,side=spec.oppSide||-1;
    const uMin=spec.uMin||0.08,uMax=spec.uMax||0.92;
    const iMin=Math.max(6,Math.round(uMin*(n-1))),iMax=Math.min(n-7,Math.round(uMax*(n-1)));
    const ptOff=(idx)=>{
let tx=base.x[idx+4]-base.x[idx-4],tz=base.z[idx+4]-base.z[idx-4];
const L=Math.hypot(tx,tz)||1;tx/=L;tz/=L;
return [base.x[idx]+(-tz)*sep*side,base.z[idx]+tx*sep*side,base.y[idx]];
    };
    const startRamp=resampleUniform((spec.inStartCtrl||[]).concat([ptOff(iMax),ptOff(Math.max(iMin,iMax-18))]),spec.stepM||2.0);
    const endRamp=resampleUniform([ptOff(Math.min(iMax,iMin+18)),ptOff(iMin)].concat(spec.inEndCtrl||[]),spec.stepM||2.0);
    const oppX=[],oppZ=[],oppY=[];
    for(let k=0;k<startRamp.n-1;k++){oppX.push(startRamp.x[k]);oppZ.push(startRamp.z[k]);oppY.push(startRamp.y[k]);}
    for(let idx=iMax-18;idx>=iMin+18;idx--){const p=ptOff(idx);oppX.push(p[0]);oppZ.push(p[1]);oppY.push(p[2]);}
    for(let k=1;k<endRamp.n;k++){oppX.push(endRamp.x[k]);oppZ.push(endRamp.z[k]);oppY.push(endRamp.y[k]);}
    const oppBase={n:oppX.length,x:oppX,z:oppZ,y:oppY};
    const segOpp=makeSegWithTapers(cid+'_in',oppBase,spec.w,spec.jctInStart,spec.jctInEnd,spec);
    segById[segOpp.id]=segOpp;
    map.segments.push(segOut,segOpp);

    // Oval PA + 4 flush-edge tangent-aligned ramps (connected to both east_out & east_in!)
    if(spec.ovalPa){
const opCfg=spec.ovalPa;
const iMid=Math.round(segOut.n*(opCfg.uMid||0.22));
const [tx,tz,nx,nz]=tangAt(segOut,iMid);
const latOff=opCfg.latOff||-225.0;
const op={
  cx:segOut.x[iMid]+nx*latOff,
  cz:segOut.z[iMid]+nz*latOff,
  y:opCfg.y||5.0,
  rx:opCfg.rx||140.0,
  rz:opCfg.rz||95.0,
  yaw:Math.atan2(tz,tx),
  w:opCfg.w||20.0
};
const pN=360,px=[],pz=[],py=[],pw=[],pe=[],pk=[],ptun=[];
const cy=Math.cos(op.yaw),sy=Math.sin(op.yaw);
// Sample dense ellipse first, then resample at uniform arc-length (~2.07m/node)
const dN=1440, dS=new Float64Array(dN+1), dX=new Float64Array(dN+1), dZ=new Float64Array(dN+1);
for(let i=0;i<=dN;i++){
  const th=(i/dN)*Math.PI*2;
  const lx=Math.cos(th)*op.rx,lz=Math.sin(th)*op.rz;
  dX[i]=op.cx+lx*cy-lz*sy;
  dZ[i]=op.cz+lx*sy+lz*cy;
  if(i>0)dS[i]=dS[i-1]+Math.hypot(dX[i]-dX[i-1],dZ[i]-dZ[i-1]);
}
const totalEll=dS[dN];
let di=0;
for(let i=0;i<pN;i++){
  const targetS=(i/pN)*totalEll;
  while(di<dN-1&&dS[di+1]<targetS)di++;
  const segLen=Math.max(1e-6,dS[di+1]-dS[di]);
  const t=(targetS-dS[di])/segLen;
  px.push(dX[di]+(dX[di+1]-dX[di])*t);
  pz.push(dZ[di]+(dZ[di+1]-dZ[di])*t);
  py.push(op.y);
  pw.push(op.w);
  pe.push(0);
  pk.push(0.011);
  ptun.push(0);
}
const ovalSeg={
  id:'oval_pa',n:pN,closed:true,
  x:px,z:pz,y:py,w:pw,e:pe,kap:pk,tun:ptun,
  wall:{L:{off_idx:[]},R:{off_idx:[]}}
};
segById.oval_pa=ovalSeg;
map.segments.push(ovalSeg);
map._ovalPa=op;

const outIdxIn=Math.max(80,iMid-205),outIdxOut=Math.min(segOut.n-80,iMid+205);
const closestOn=(seg,px0,pz0)=>{
  let bi=80,bd=1e18;
  for(let k=80;k<seg.n-80;k++){const d=(seg.x[k]-px0)**2+(seg.z[k]-pz0)**2;if(d<bd){bd=d;bi=k;}}
  return bi;
};
const inIdxIn=closestOn(segOpp,segOut.x[Math.min(segOut.n-100,iMid+265)],segOut.z[Math.min(segOut.n-100,iMid+265)]);
const inIdxOut=closestOn(segOpp,segOut.x[Math.max(100,iMid-285)],segOut.z[Math.max(100,iMid-285)]);

const TP_MAIN=55; // 110m parallel taper on highway matching 1st PA
const TP_OVAL=30; // 62m parallel taper on uniform 360-node oval_pa
segOut.wall.R.off_idx.push([outIdxIn,outIdxIn+TP_MAIN],[outIdxOut-TP_MAIN,outIdxOut]);
segOpp.wall.R.off_idx.push([inIdxIn,inIdxIn+TP_MAIN],[inIdxOut-TP_MAIN,inIdxOut]);
ovalSeg.wall.L.off_idx.push([33,63],[117,147],[213,243],[297,327]);

const addFlushOvalRamp=(rid,sSeg,sIdx,sSide,sTP,eSeg,eIdx,eSide,eTP,midCtrl)=>{
  const jS={seg:sSeg.id,idx:sIdx,side:sSide,taperN:sTP};
  const jE={seg:eSeg.id,idx:eIdx,side:eSide,taperN:eTP};
  const sTap=buildFlushTaper(jS,9.0,true);
  const eTap=buildFlushTaper(jE,9.0,false);
  const sEndIdx=sSeg.closed?((sIdx+sTP)%sSeg.n):Math.min(sSeg.n-1,sIdx+sTP);
  const eStartIdx=eSeg.closed?((eIdx-eTP+eSeg.n)%eSeg.n):Math.max(0,eIdx-eTP);
  const [stx,stz]=tangAt(sSeg,sEndIdx);
  const [etx,etz]=tangAt(eSeg,eStartIdx);
  const p0=[sTap.x[sTP],sTap.z[sTP],sTap.y[sTP]];
  const p4=[eTap.x[0],eTap.z[0],eTap.y[0]];
  const span=Math.hypot(p4[0]-p0[0],p4[1]-p0[1]);
  const arm=Math.min(38,Math.max(16,span*0.24));
  const p1=[p0[0]+stx*arm,p0[1]+stz*arm,p0[2]];
  const p3=[p4[0]-etx*arm,p4[1]-etz*arm,p4[2]];
  const mid=midCtrl||[];
  const rPts=resampleUniform([p0,p1].concat(mid).concat([p3,p4]),2.0);
  if(!mid.length){
    for(let k=0;k<rPts.n;k++){
      const u=Math.max(0,Math.min(1,(k-14)/Math.max(1,rPts.n-29)));
      const su=u*u*(3-2*u);
      rPts.y[k]=p0[2]+(p4[2]-p0[2])*su;
    }
  }
  const segR=makeSegWithTapers(rid,rPts,9.0,jS,jE,null);
  map.segments.push(segR);
  map._ovalNosePairs=map._ovalNosePairs||[];
  map._ovalNosePairs.push([rid,sTP,sSeg.id,sEndIdx,sSide],[rid,segR.n-1-eTP,eSeg.id,eStartIdx,eSide]);
};

// east_out -> oval_pa (exit R sea side with 110m taper, gentle +5.8m flyover over east_out & east_in)
const yOiBridge=Math.max(segOut.y[outIdxIn],segOpp.y[inIdxOut])+5.8;
const oiS=outIdxIn+TP_MAIN;
addFlushOvalRamp('oval_r_oi',segOut,outIdxIn,1,TP_MAIN,ovalSeg,243,-1,TP_OVAL,[
  [segOut.x[oiS]+tx*142+nx*44,segOut.z[oiS]+tz*142+nz*44,yOiBridge],
  [segOut.x[oiS]+tx*205+nx*(-28),segOut.z[oiS]+tz*205+nz*(-28),yOiBridge],
  [op.cx-tx*185+nx*38,op.cz-tz*185+nz*38,10.0]
]);
// oval_pa -> east_out (gentle +5.8m flyover over east_in & east_out -> R sea side 110m taper)
const yOoBridge=Math.max(segOut.y[outIdxOut],segOpp.y[inIdxIn])+5.8;
const ooE=outIdxOut-TP_MAIN;
addFlushOvalRamp('oval_r_oo',ovalSeg,297,-1,TP_OVAL,segOut,outIdxOut,1,TP_MAIN,[
  [op.cx+tx*185+nx*38,op.cz+tz*185+nz*38,10.0],
  [segOut.x[ooE]-tx*205+nx*(-28),segOut.z[ooE]-tz*205+nz*(-28),yOoBridge],
  [segOut.x[ooE]-tx*142+nx*44,segOut.z[ooE]-tz*142+nz*44,yOoBridge]
]);
// east_in -> oval_pa (110m highway taper + smooth S-curve to oval_pa)
addFlushOvalRamp('oval_r_ii',segOpp,inIdxIn,1,TP_MAIN,ovalSeg,63,-1,TP_OVAL,[]);
// oval_pa -> east_in (smooth S-curve back to 110m highway taper)
addFlushOvalRamp('oval_r_io',ovalSeg,117,-1,TP_OVAL,segOpp,inIdxOut,1,TP_MAIN,[]);

if(!map._ovalSignsAdded){
  map._ovalSignsAdded=true;
  const mkOvSign=(seg,idx)=>{
    const [stx,stz]=tangAt(seg,idx);
    return {seg:seg.id,s:idx*2,x:seg.x[idx],y:seg.y[idx],z:seg.z[idx],yaw:Math.atan2(stx,stz),w:10.5,h:3.4,clear:5.8,color:'green',lines:['海ほたる オーバルPA →','OVAL PA EXIT 180m →'],jct:true};
  };
  map.signs.push(mkOvSign(segOut,Math.max(30,outIdxIn-90)),mkOvSign(segOpp,Math.max(30,inIdxIn-90)));
}
    }
  });

  // Build opposite-direction (inbound) highway carriageways: main_in (12.0km) & wangan_in (8.5km)
  if(segById.main&&!segById.main_in){
    const mainS=segById.main, nM=mainS.n;
    const tangWide=(seg,idx,win=8)=>{
const m=seg.n, j=seg.closed?(idx+win)%m:Math.min(m-1,idx+win), h=seg.closed?(idx-win+m)%m:Math.max(0,idx-win);
let dx=seg.x[j]-seg.x[h], dz=seg.z[j]-seg.z[h];
const l=Math.hypot(dx,dz)||1; dx/=l; dz/=l;
return [dx,dz,-dz,dx];
    };
    const liftAtMainI=(mi)=>{
const sb=(a,b,r,h)=>{
  if(mi<=a||mi>=b)return 0;
  if(mi<a+r){const u=(mi-a)/r;return h*0.5*(1-Math.cos(Math.PI*u));}
  if(mi>b-r){const u=(b-mi)/r;return h*0.5*(1-Math.cos(Math.PI*u));}
  return h;
};
return Math.max(sb(130,740,145,7.2),sb(3240,3880,145,7.2));
    };
    const mx=[],mz=[],my=[],mw=[],me=[],mk=[],mtun=[];
    for(let k=0;k<nM;k++){
const mi=nM-1-k;
const [,,nx,nz]=tangWide(mainS,mi,8);
const lift=liftAtMainI(mi);
mx.push(mainS.x[mi]+nx*16.0);
mz.push(mainS.z[mi]+nz*16.0);
my.push(mainS.y[mi]+lift);
mw.push(mainS.w[mi]);
me.push(-(mainS.e[mi]||0));
mk.push(-(mainS.kap[mi]||0));
mtun.push(lift>0.5?0:(mainS.tun?mainS.tun[mi]:0));
    }
    for(let pass=0;pass<4;pass++){
const tx=mx.slice(),tz=mz.slice(),ty=my.slice();
for(let i=0;i<nM;i++){
  const i0=(i-1+nM)%nM, i1=(i+1)%nM;
  mx[i]=tx[i0]*0.25+tx[i]*0.5+tx[i1]*0.25;
  mz[i]=tz[i0]*0.25+tz[i]*0.5+tz[i1]*0.25;
  my[i]=ty[i0]*0.25+ty[i]*0.5+ty[i1]*0.25;
}
    }
    const mainIn={
id:'main_in',n:nM,closed:true,x:mx,z:mz,y:my,w:mw,e:me,kap:mk,tun:mtun,
wall:{L:{off_idx:[]},R:{off_idx:[]}}
    };
    segById.main_in=mainIn;
    map.segments.push(mainIn);

    if(segById.wangan){
const wS=segById.wangan, Nw=wS.n;
const sJctIdx=nM-1-420; // mainI=420 -> mainIn[5579]
const eJctIdx=nM-1-5200; // mainI=5200 -> mainIn[799]
const TP_W=55;
mainIn.wall.L.off_idx.push([sJctIdx,sJctIdx+TP_W],[eJctIdx-TP_W,eJctIdx]);
const wOffPt=(wk,liftY=0)=>{
  const [,,nx,nz]=tangWide(wS,wk,8);
  return [wS.x[wk]+nx*16.0,wS.z[wk]+nz*16.0,wS.y[wk]+liftY];
};
const sTapEnd=(sJctIdx+TP_W)%nM;
const [stx,stz,snx,snz]=tangWide(mainIn,sTapEnd,6);
const sP0=[mx[sTapEnd]-snx*12.0,mz[sTapEnd]-snz*12.0,my[sTapEnd]];
const sP1=[sP0[0]+stx*85-snx*22,sP0[1]+stz*85-snz*22,sP0[2]];
const iWEnd=Nw-280;
const startRamp=resampleUniform([sP0,sP1,wOffPt(iWEnd+40,6.2),wOffPt(iWEnd-30,3.1),wOffPt(iWEnd-100,0.0)],2.0);

const eTapStart=(eJctIdx-TP_W+nM)%nM;
const [etx,etz,enx,enz]=tangWide(mainIn,eTapStart,6);
const ePEnd=[mx[eTapStart]-enx*12.0,mz[eTapStart]-enz*12.0,my[eTapStart]];
const ePMid2=[ePEnd[0]-etx*85-enx*22,ePEnd[1]-etz*85-enz*22,Math.max(ePEnd[2]+3.5,mainS.y[5290]+7.2)];
const iWStart=280;
const endRamp=resampleUniform([wOffPt(iWStart+100,0.0),wOffPt(iWStart+30,3.5),wOffPt(iWStart-40,7.2),ePMid2,ePEnd],2.0);

const wiX=[],wiZ=[],wiY=[];
for(let k=0;k<startRamp.n-1;k++){wiX.push(startRamp.x[k]);wiZ.push(startRamp.z[k]);wiY.push(startRamp.y[k]);}
for(let wk=iWEnd-100;wk>=iWStart+100;wk--){const p=wOffPt(wk);wiX.push(p[0]);wiZ.push(p[1]);wiY.push(p[2]);}
for(let k=1;k<endRamp.n;k++){wiX.push(endRamp.x[k]);wiZ.push(endRamp.z[k]);wiY.push(endRamp.y[k]);}
const jWS={seg:'main_in',idx:sJctIdx,side:-1,taperN:TP_W};
const jWE={seg:'main_in',idx:eJctIdx,side:-1,taperN:TP_W};
const wInSeg=makeSegWithTapers('wangan_in',{n:wiX.length,x:wiX,z:wiZ,y:wiY},12.0,jWS,jWE,null);
segById.wangan_in=wInSeg;
map.segments.push(wInSeg);
    }
  }

  // Unified JCT / PA connection graph (Single Source of Truth for Navi, Traffic merge, & Lap validation)
  const segLabelMap={
    main:'羽毛本線(外回り)',main_in:'羽毛本線(内回り)',wangan:'湾岸線(東行き)',wangan_in:'湾岸線(西行き)',
    pa:'ウモウPA',oval_pa:'海ほたるPA',
    east_out:'東関東方面(下り)',east_in:'東関東方面(上り)',
    yokohane_out:'横羽線(下り)',yokohane_in:'横羽線(上り)',
    c1_link_out:'C1連絡線(外回り)',c1_link_in:'C1連絡線(内回り)',
    oval_r_oi:'海ほたるPA',oval_r_oo:'東関東道合流',oval_r_ii:'海ほたるPA',oval_r_io:'東関東道合流'
  };
  const jctExits={}, jctMerges={};
  const regJct=(segId,jStart,jEnd)=>{
    if(jStart&&jStart.seg){
if(!jctExits[jStart.seg])jctExits[jStart.seg]=[];
const lbl=segId==='wangan'?'湾岸JCT':(segId==='pa'?'ウモウPA':(segLabelMap[segId]||segId));
jctExits[jStart.seg].push({idx:jStart.idx,side:jStart.side,toSeg:segId,label:lbl});
    }
    if(jEnd&&jEnd.seg){
jctMerges[segId]={toSeg:jEnd.seg,toIdx:jEnd.idx,side:jEnd.side,taperN:jEnd.taperN||40,label:segLabelMap[jEnd.seg]||jEnd.seg};
    }
  };
  map.segments.forEach(s=>{
    if(s.jStart||s.jEnd)regJct(s.id,s.jStart,s.jEnd);
  });
  // Fixed main <-> pa and main <-> wangan connections
  regJct('pa',{seg:'main',idx:595,side:-1,taperN:45},{seg:'main',idx:1005,side:-1,taperN:45});
  regJct('wangan',{seg:'main',idx:5335,side:-1,taperN:65},{seg:'main',idx:265,side:-1,taperN:65});
  Object.keys(jctExits).forEach(k=>jctExits[k].sort((a,b)=>a.idx-b.idx));
  map._jctGraph={exits:jctExits,merges:jctMerges,labels:segLabelMap};
}
function prep(seg){
  const n=seg.n,o=[];let d=0;
  const xs=seg.x.slice(),zs=seg.z.slice(),ys=seg.y.slice(),ws=seg.w.slice();

  // Nürburgring-style uniform arc-length Centripetal Catmull-Rom smoothing for (x, z, y, w)
  const resampleRange=(i0,i1)=>{
    const count=i1-i0+1;
    if(count<4)return;
    // Build cumulative chord length along [i0..i1]
    const sArr=new Float64Array(count);
    for(let k=1;k<count;k++){
sArr[k]=sArr[k-1]+Math.hypot(xs[i0+k]-xs[i0+k-1],zs[i0+k]-zs[i0+k-1]);
    }
    const totalL=sArr[count-1];
    if(totalL<1e-3)return;
    // Helper: evaluate Catmull-Rom at arc-length s
    const evalCR=(arr,s)=>{
let lo=0,hi=count-1;
while(lo<hi-1){const mid=(lo+hi)>>1;if(sArr[mid]<=s)lo=mid;else hi=mid;}
const ds=sArr[hi]-sArr[lo];
const t=ds>1e-6?(s-sArr[lo])/ds:0;
const p0=arr[i0+Math.max(0,lo-1)],p1=arr[i0+lo],p2=arr[i0+hi],p3=arr[i0+Math.min(count-1,hi+1)];
const t2=t*t,t3=t2*t;
return 0.5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t2+(-p0+3*p1-3*p2+p3)*t3);
    };
    const nx=new Float64Array(count),nz=new Float64Array(count),ny=new Float64Array(count),nw=new Float64Array(count);
    for(let k=0;k<count;k++){
const s=(k/(count-1))*totalL;
nx[k]=evalCR(xs,s);
nz[k]=evalCR(zs,s);
ny[k]=evalCR(ys,s);
nw[k]=evalCR(ws,s);
    }
    for(let k=1;k<count-1;k++){
xs[i0+k]=nx[k];zs[i0+k]=nz[k];ys[i0+k]=ny[k];ws[i0+k]=nw[k];
    }
  };

  if(seg.id==='pa'){
    // Make PA apron [155..265] dead-straight at exact uniform spacing so 42m deck never folds triangles
    const xA=xs[155],zA=zs[155],xB=xs[265],zB=zs[265];
    for(let k=155;k<=265;k++){
const u=(k-155)/110;
xs[k]=xA+(xB-xA)*u;
zs[k]=zA+(zB-zA)*u;
    }
    // Uniformly resample entry [50..158] and exit [262..370] ramps with Catmull-Rom
    resampleRange(50,158);
    resampleRange(262,370);
    // Smooth transitions at ramp ends (x, z, w) while keeping apron [155..265] & main-junction [0..50, 370..420] exact
    for(let pass=0;pass<4;pass++){
const tx=xs.slice(),tz=zs.slice(),tw=ws.slice();
for(let k=50;k<=370;k++){
  if(k>=156&&k<=264)continue;
  xs[k]=tx[k-1]*0.25+tx[k]*0.5+tx[k+1]*0.25;
  zs[k]=tz[k-1]*0.25+tz[k]*0.5+tz[k+1]*0.25;
  if(k>=56&&k<=364)ws[k]=tw[k-1]*0.25+tw[k]*0.5+tw[k+1]*0.25;
}
    }
  }else if(seg.id==='wangan'){
    // Uniform arc-length resample interior of wangan [86..4002]
    resampleRange(86,4002);
  }

  // Smooth elevation y (like buildNringWorld) while pinning junction & PA flat apron heights
  const isPinned=(i)=>{
    if(seg.id==='pa')return i<=58||(i>=153&&i<=267)||i>=n-59;
    if(seg.id==='wangan')return i<=90||i>=n-91||(i>=660&&i<=705)||(i>=840&&i<=885)||(i>=2440&&i<=2485)||(i>=2580&&i<=2625);
    if(seg.id==='main')return (i>=195&&i<=290)||(i>=320&&i<=365)||(i>=450&&i<=495)||(i>=585&&i<=650)||(i>=950&&i<=1015)||(i>=1430&&i<=1475)||(i>=1560&&i<=1605)||(i>=3460&&i<=3505)||(i>=3620&&i<=3665)||(i>=4410&&i<=4455)||(i>=4600&&i<=4645)||(i>=5315&&i<=5410);
    if(seg.id==='oval_pa')return true;
    if(seg.taperStartN&&i<=seg.taperStartN)return true;
    if(seg.taperEndN&&i>=n-1-seg.taperEndN)return true;
    return i<=24||i>=n-25;
  };
  for(let pass=0;pass<6;pass++){
    const tmp=ys.slice();
    for(let i=0;i<n;i++){
if(isPinned(i))continue;
const i0=seg.closed?(i-1+n)%n:Math.max(0,i-1);
const i1=seg.closed?(i+1)%n:Math.min(n-1,i+1);
ys[i]=tmp[i0]*0.25+tmp[i]*0.5+tmp[i1]*0.25;
    }
  }

  // Wide-window tangents (j-3 .. j+3, just like Nürburgring!) so normals never jitter
  for(let i=0;i<n;i++){
    const j=seg.closed?(i+3)%n:Math.min(i+3,n-1),h=seg.closed?(i-3+n)%n:Math.max(i-3,0);
    let tx=xs[j]-xs[h],tz=zs[j]-zs[h];const l=Math.hypot(tx,tz)||1;tx/=l;tz/=l;
    if(i>0)d+=Math.hypot(xs[i]-xs[i-1],zs[i]-zs[i-1]);
    o.push({x:xs[i],z:zs[i],y:ys[i],w:ws[i],e:seg.e[i],kap:seg.kap[i],tun:(seg.tun&&seg.tun[i])?1:0,tx,tz,nx:-tz,nz:tx,dist:d});
  }
  const inR=(rs,i)=>rs.some(r=>i>=r[0]&&i<=r[1]);
  const off=seg.wall;
  if(seg.id!=='main'&&seg.id!=='pa'&&seg.id!=='oval_pa'){
    // Smooth any vertical grade kink at JCT taper boundaries (preserve taper endpoints)
    const tS=seg.taperStartN||0, tE=seg.taperEndN||0;
    const ysSm=o.map(p=>p.y);
    for(let pass=0;pass<4;pass++){
const nxt=ysSm.slice();
for(let i=Math.max(2,tS-12);i<=Math.min(n-3,tS+35);i++){
  if(i<=tS)continue;
  nxt[i]=(ysSm[i-1]+ysSm[i]*2+ysSm[i+1])*0.25;
}
for(let i=Math.max(2,n-1-tE-35);i<=Math.min(n-5,n-1-tE+16);i++){
  nxt[i]=(ysSm[i-1]+ysSm[i]*2+ysSm[i+1])*0.25;
}
for(let i=0;i<n;i++)ysSm[i]=nxt[i];
    }
    for(let i=0;i<n;i++)o[i].y=ysSm[i];
    const rawT=o.map(p=>p.tun);
    for(let i=0;i<n;i++){
if(o[i].y<2.5){for(let k=Math.max(0,i-8);k<=Math.min(n-1,i+8);k++)rawT[k]=1;}
    }
    for(let i=0;i<n;i++)o[i].tun=rawT[i];
  }
  o.forEach((p,i)=>{p.wallL=!inR(off.L.off_idx,i);p.wallR=!inR(off.R.off_idx,i);});
  return o;
}
function build(THREE,map,opt){
  opt=opt||{};const G=new THREE.Group();G.name='ShutoRoad';
  expandCorridors(map);const nodes={};map.segments.forEach(s=>nodes[s.id]=prep(s));
  // Dynamic Road-to-Road Wall Clearance: automatically suppress any wall vertex that falls inside another road deck
  const segListIds=Object.keys(nodes);
  const isPointInOtherDeck=(wx,wy,wz,selfId,margin)=>{
    for(let bIdx=0;bIdx<segListIds.length;bIdx++){
const idB=segListIds[bIdx];
if(idB===selfId)continue;
const ndB=nodes[idB];
for(let j=0;j<ndB.length;j+=8){
  const b=ndB[j];
  const dx=wx-b.x,dz=wz-b.z;
  if(dx*dx+dz*dz>1600)continue;
  const k0=Math.max(0,j-6),k1=Math.min(ndB.length-1,j+6);
  for(let k=k0;k<=k1;k++){
    const p=ndB[k];
    const ddx=wx-p.x,ddz=wz-p.z;
    const fw=ddx*p.tx+ddz*p.tz;
    if(Math.abs(fw)>1.35)continue;
    const lat=ddx*p.nx+ddz*p.nz;
    const dy=wy-(p.y+p.e*lat);
    if(Math.abs(lat)<p.w*0.5+margin&&dy>-1.3&&dy<2.3)return true;
  }
}
    }
    return false;
  };
  map.segments.forEach(segA=>{
    const ndA=nodes[segA.id];
    const nA=ndA.length;
    const jM=(segA.id==='oval_pa'||segA.id.startsWith('oval_r_'))?18:45;
    const isJctNode=(idx)=>{
if(segA.taperStartN&&idx<=segA.taperStartN+jM)return true;
if(segA.taperEndN&&idx>=nA-1-segA.taperEndN-jM)return true;
const wl=segA.wall&&segA.wall.L&&segA.wall.L.off_idx||[];
const wr=segA.wall&&segA.wall.R&&segA.wall.R.off_idx||[];
for(let r=0;r<wl.length;r++)if(idx>=wl[r][0]-jM&&idx<=wl[r][1]+jM)return true;
for(let r=0;r<wr.length;r++)if(idx>=wr[r][0]-jM&&idx<=wr[r][1]+jM)return true;
return false;
    };
    for(let i=0;i<nA;i++){
if(!isJctNode(i))continue;
const a=ndA[i];
[-1,1].forEach(sd=>{
  const on=sd<0?a.wallL:a.wallR;
  if(!on)return;
  const ha=Math.max(0.2,a.w*0.5-0.08);
  const wx=a.x+a.nx*sd*ha,wz=a.z+a.nz*sd*ha,wy=a.y+a.e*(sd*ha);
  if(isPointInOtherDeck(wx,wy,wz,segA.id,0.12)){
    if(sd<0)a.wallL=false;else a.wallR=false;
  }
});
    }
  });
  const mats={};
  const cv=(w,h,f,isData)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;if(!isData&&THREE.sRGBEncoding)t.encoding=THREE.sRGBEncoding;return t;};

  // Seamless 512x512 highway asphalt texture (balanced dark charcoal gray)
  const roadTex=cv(512,512,(c,w,h)=>{
    c.fillStyle='#383b41';c.fillRect(0,0,w,h);
    const u=m=>(6+m)/12*w;
    [-3.5,0,3.5].forEach(lc=>{
const lx=u(lc),gr=c.createLinearGradient(lx-44,0,lx+44,0);
gr.addColorStop(0,'rgba(20,22,26,0)');gr.addColorStop(0.5,'rgba(18,20,24,0.30)');gr.addColorStop(1,'rgba(20,22,26,0)');
c.fillStyle=gr;c.fillRect(lx-44,0,88,h);
    });
    for(let s=0;s<60;s++){
c.fillStyle=s%2===0?'rgba(24,26,30,0.11)':'rgba(76,80,86,0.07)';
c.fillRect(Math.random()*w,0,1+Math.random()*2.5,h);
    }
    for(let i=0;i<46000;i++){
const v=48+(Math.random()*16|0);
const px=Math.random()*w,py=Math.random()*h;
c.fillStyle=`rgb(${v},${v+1},${v+2})`;
c.fillRect(px,py,1,1);
    }
    c.fillStyle='#c8cdd2';c.fillRect(u(-5.25)-4,0,8,h);c.fillRect(u(5.25)-4,0,8,h);
    c.fillStyle='#c4c9ce';[-1.75,1.75].forEach(l=>c.fillRect(u(l)-3,0,6,h*0.44));
  });

  const paTex=cv(256,256,(c,w,h)=>{
    c.fillStyle='#3b3e44';c.fillRect(0,0,w,h);
    for(let s=0;s<28;s++){
c.fillStyle=s%2===0?'rgba(24,26,30,0.10)':'rgba(76,80,86,0.06)';
c.fillRect(Math.random()*w,0,1+Math.random()*2,h);
    }
    for(let i=0;i<16000;i++){
const v=50+(Math.random()*15|0),px=Math.random()*w,py=Math.random()*h;
c.fillStyle=`rgb(${v},${v+1},${v+2})`;
c.fillRect(px,py,1,1);
    }
  });

  // Weathered cast concrete parapet texture (rain streaks, exhaust soot, concrete mottling, formwork joints)
  const wallTex=cv(256,256,(c,w,h)=>{
    c.fillStyle='#a6acb4';c.fillRect(0,0,w,h);
    for(let m=0;m<18;m++){
const mx=Math.random()*w,my=Math.random()*h,mr=18+Math.random()*38;
const mg=c.createRadialGradient(mx,my,2,mx,my,mr);
mg.addColorStop(0,'rgba(72,78,86,0.12)');mg.addColorStop(1,'rgba(72,78,86,0)');
c.fillStyle=mg;c.fillRect(mx-mr,my-mr,mr*2,mr*2);
    }
    for(let i=0;i<9000;i++){const v=148+(Math.random()*26|0);c.fillStyle=`rgb(${v},${v+1},${v+3})`;c.fillRect(Math.random()*w,Math.random()*h,1,1);}
    for(let r=0;r<42;r++){
const rx=Math.random()*w,rh=30+Math.random()*120,rw=1+Math.random()*2.5;
const rg=c.createLinearGradient(0,0,0,rh);
rg.addColorStop(0,'rgba(48,54,62,0.22)');rg.addColorStop(1,'rgba(48,54,62,0)');
c.fillStyle=rg;c.fillRect(rx,0,rw,rh);
    }
    const ao=c.createLinearGradient(0,h,0,h*0.26);
    ao.addColorStop(0,'rgba(36,40,46,0.46)');ao.addColorStop(0.45,'rgba(46,52,60,0.18)');ao.addColorStop(1,'rgba(46,52,60,0)');
    c.fillStyle=ao;c.fillRect(0,h*0.26,w,h*0.74);
    c.fillStyle='rgba(58,64,74,0.26)';
    for(let sx=0;sx<w;sx+=64)c.fillRect(sx,0,2,h);
    c.fillStyle='rgba(64,70,80,0.18)';
    c.fillRect(0,128,w,1.5);
  });

  // Weathered metallic acoustic sound-barrier panel texture (deeper ribs + exhaust/rain grime)
  const soundTex=cv(256,256,(c,w,h)=>{
    c.fillStyle='#646c76';c.fillRect(0,0,w,h);
    for(let sx=0;sx<w;sx+=12){
c.fillStyle='rgba(34,38,44,0.46)';c.fillRect(sx,0,3.5,h);
c.fillStyle='rgba(150,158,168,0.24)';c.fillRect(sx+3.5,0,2,h);
    }
    for(let r=0;r<32;r++){
const rx=Math.random()*w,rh=35+Math.random()*110;
const rg=c.createLinearGradient(0,0,0,rh);
rg.addColorStop(0,'rgba(30,34,40,0.24)');rg.addColorStop(1,'rgba(30,34,40,0)');
c.fillStyle=rg;c.fillRect(rx,0,2+Math.random()*3,rh);
    }
    const sg=c.createLinearGradient(0,h,0,h*0.35);
    sg.addColorStop(0,'rgba(26,30,36,0.44)');sg.addColorStop(1,'rgba(26,30,36,0)');
    c.fillStyle=sg;c.fillRect(0,h*0.35,w,h*0.65);
    c.fillStyle='rgba(36,40,48,0.52)';
    c.fillRect(0,126,w,4);
    c.fillRect(0,0,w,5);
    c.fillRect(0,h-5,w,5);
  });

  const roadRoughTex=cv(256,256,(c,w,h)=>{
    c.fillStyle='#a8a8a8';c.fillRect(0,0,w,h);
    for(let i=0;i<22000;i++){
const v=135+(Math.random()*48|0);
const px=Math.random()*w,py=Math.random()*h;
c.fillStyle=`rgb(${v},${v},${v})`;
c.fillRect(px,py,1,1);
    }
    const u=m=>(6+m)/12*w;
    [-3.5,0,3.5].forEach(lc=>{
const lx=u(lc),gr=c.createLinearGradient(lx-36,0,lx+36,0);
gr.addColorStop(0,'rgba(120,120,120,0)');gr.addColorStop(0.5,'rgba(92,92,92,0.45)');gr.addColorStop(1,'rgba(120,120,120,0)');
c.fillStyle=gr;c.fillRect(lx-36,0,72,h);
    });
  },true);
  mats.road=new THREE.MeshStandardMaterial({name:'roadSkin',map:roadTex,roughnessMap:roadRoughTex,bumpMap:roadRoughTex,bumpScale:0.0045,color:0xf2f3f4,roughness:0.88,metalness:0.02,envMapIntensity:0.26,side:THREE.DoubleSide});
  const roadTex2L=cv(512,512,(c,w,h)=>{
    c.fillStyle='#383b41';c.fillRect(0,0,w,h);
    const u=m=>(4.25+m)/8.5*w;
    [-2.1,2.1].forEach(lc=>{
const lx=u(lc),gr=c.createLinearGradient(lx-44,0,lx+44,0);
gr.addColorStop(0,'rgba(20,22,26,0)');gr.addColorStop(0.5,'rgba(18,20,24,0.30)');gr.addColorStop(1,'rgba(20,22,26,0)');
c.fillStyle=gr;c.fillRect(lx-44,0,88,h);
    });
    for(let s=0;s<40;s++){
c.fillStyle=s%2===0?'rgba(24,26,30,0.11)':'rgba(76,80,86,0.07)';
c.fillRect(Math.random()*w,0,1+Math.random()*2.5,h);
    }
    for(let i=0;i<36000;i++){
const v=48+(Math.random()*16|0);
c.fillStyle=`rgb(${v},${v+1},${v+2})`;
c.fillRect(Math.random()*w,Math.random()*h,1,1);
    }
    c.fillStyle='#c8cdd2';c.fillRect(u(-3.75)-4,0,8,h);c.fillRect(u(3.75)-4,0,8,h);
    c.fillStyle='#c4c9ce';c.fillRect(u(0)-3,0,6,h*0.44);
  });
  roadTex2L.repeat.set(1,1);
  mats.road2L=new THREE.MeshStandardMaterial({name:'roadSkin',map:roadTex2L,roughnessMap:roadRoughTex,bumpMap:roadRoughTex,bumpScale:0.0045,color:0xf2f3f4,roughness:0.88,metalness:0.02,envMapIntensity:0.26,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  mats.tunShell=new THREE.MeshLambertMaterial({color:0x141820,side:THREE.DoubleSide});
  mats.tunLed=new THREE.MeshBasicMaterial({color:new THREE.Color(0xffb347).multiplyScalar(2.1)});
  mats.pa=new THREE.MeshStandardMaterial({map:paTex,roughnessMap:roadRoughTex,bumpMap:roadRoughTex,bumpScale:0.004,color:0xf0f1f2,roughness:0.88,metalness:0.02,envMapIntensity:0.25,side:THREE.DoubleSide});
  mats.conc=new THREE.MeshStandardMaterial({map:wallTex,color:0xc6ccd4,roughness:.82,metalness:.06});
  mats.wall=new THREE.MeshStandardMaterial({map:wallTex,color:0xcad0d8,roughness:.78,metalness:.06,side:THREE.DoubleSide});
  mats.dark=new THREE.MeshStandardMaterial({color:0x363e4a,roughness:.78,metalness:.25,side:THREE.DoubleSide});
  mats.steel=new THREE.MeshStandardMaterial({color:0x8a94a0,roughness:.44,metalness:.55});
  mats.post=new THREE.MeshStandardMaterial({color:0x9ca5b0,roughness:.50,metalness:.44});
  mats.rail=new THREE.MeshStandardMaterial({color:0xd0d8e0,roughness:.30,metalness:.68,envMapIntensity:1.25,side:THREE.DoubleSide});
  mats.railDark=new THREE.MeshStandardMaterial({color:0x8c95a0,roughness:.65,metalness:.25,side:THREE.DoubleSide});
  mats.sound=new THREE.MeshStandardMaterial({map:soundTex,color:0xa2aab2,roughness:.64,metalness:.24,side:THREE.DoubleSide});
  mats.poly=new THREE.MeshStandardMaterial({color:0x88b4cc,roughness:.25,metalness:.15,transparent:true,opacity:0.42,side:THREE.DoubleSide});
  mats.lamp=new THREE.MeshBasicMaterial({color:0xffb85c});
  mats.tun=new THREE.MeshBasicMaterial({color:0xffbe6b});
  const markTex=cv(128,128,(c,w,h)=>{
    c.fillStyle='#cfd3cc';c.fillRect(0,0,w,h);
    for(let i=0;i<2400;i++){
const v=148+(Math.random()*58|0);
c.fillStyle=`rgba(${v},${v+1},${v-2},0.35)`;
c.fillRect(Math.random()*w,Math.random()*h,1.2,1.2);
    }
    c.fillStyle='rgba(44,48,54,0.12)';
    for(let i=0;i<120;i++)c.fillRect(Math.random()*w,Math.random()*h,2,2);
  });
  mats.mark=new THREE.MeshStandardMaterial({map:markTex,color:0xc8ccc6,roughness:.86,metalness:.02,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
  mats.edge=new THREE.MeshStandardMaterial({color:0xc29e38,roughness:.82,metalness:.02,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
  mats.branchRoad=new THREE.MeshStandardMaterial({name:'roadSkin',map:roadTex,color:0xb8bec6,roughness:.86,metalness:.04,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1});
  mats.branchPa=new THREE.MeshStandardMaterial({map:paTex,color:0xb2b8c0,roughness:.88,metalness:.03,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1});

  const mk=(pos,idx,uv,mat,name)=>{const gm=new THREE.BufferGeometry();gm.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));if(uv)gm.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));gm.setIndex(idx);gm.computeVertexNormals();const m=new THREE.Mesh(gm,mat);m.name=name;if(name.endsWith('-road')){m.receiveShadow=true;}G.add(m);return m;};
  const Y=(p,lat)=>p.y+p.e*lat;
  const COLS=5;

  // Pre-index parent road nodes for exact zero-gap taper snapping (main, wangan, east_out, east_in, oval_pa)
  const parentIds=['main','main_in','wangan','wangan_in','east_out','east_in','oval_pa'].filter(id=>nodes[id]&&nodes[id].length);
  const findParentFor=(px,pz,py,selfId)=>{
    let bd=1e18,best=null;
    for(let pi=0;pi<parentIds.length;pi++){
const pid=parentIds[pi];
if(pid===selfId)continue;
const pNd=nodes[pid];
let bm=null,lbd=1e18;
for(let i=0;i<pNd.length;i+=6){
  const dx=px-pNd[i].x,dz=pz-pNd[i].z,d=dx*dx+dz*dz;
  if(d<lbd){lbd=d;bm=i;}
}
if(bm===null||lbd>2500)continue;
for(let i=Math.max(0,bm-6);i<=Math.min(pNd.length-1,bm+6);i++){
  const q=pNd[i],dx=px-q.x,dz=pz-q.z,d=dx*dx+dz*dz;
  if(d<bd&&Math.abs(py-q.y)<2.0){bd=d;best=q;}
}
    }
    return best;
  };

  map.segments.forEach(seg=>{
    const nd=nodes[seg.id],n=nd.length,pos=[],uv=[],idx=[],isMain=seg.id==='main',use2L=(seg.id.indexOf('c1_link')===0||seg.id.indexOf('oval_r_')===0),isNewHwy=(seg.id.indexOf('east_')===0||seg.id.indexOf('yokohane_')===0||use2L),isHwy=(isMain||seg.id==='wangan'||isNewHwy);
    const cnt=seg.closed?n+1:n;
    const taperLim=seg.id==='pa'?62:92;
    for(let k=0;k<cnt;k++){
const p=nd[k%n];
const inTaper=(!isMain&&!seg.closed)&&(k<taperLim||k>n-taperLim-1);
let latL=-p.w*0.5,latR=p.w*0.5,tuckDy=0,tuckSide=0;
if(inTaper){
  const mp=findParentFor(p.x,p.z,p.y,seg.id);
  if(mp){
    const latToM=(p.x-mp.x)*mp.nx+(p.z-mp.z)*mp.nz;
    if(latToM<0){
      const neededR=(-mp.w*0.5)-latToM+0.25;
      if(neededR>latR&&neededR-latR<3.2){latR=neededR;tuckDy=-0.012;tuckSide=1;}
    }else{
      const neededL=(mp.w*0.5)-latToM-0.25;
      if(neededL<latL&&latL-neededL<3.2){latL=neededL;tuckDy=-0.012;tuckSide=-1;}
    }
  }
}
for(let c=0;c<COLS;c++){
  const f=c/(COLS-1),lat=latL+(latR-latL)*f;
  const tuckF=tuckSide>0?Math.max(0,(f-0.45)/0.55):(tuckSide<0?Math.max(0,(0.55-f)/0.55):0);
  const yOff=tuckDy!==0?tuckDy*tuckF:0;
  pos.push(p.x+p.nx*lat,Y(p,lat)+yOff,p.z+p.nz*lat);
  // Preserve constant lane width on narrow wangan taper ramps instead of squishing 3 lanes into 2m
  const uCoord=isMain?f:((seg.id==='wangan'||isNewHwy)?(use2L?(p.w>=8.2?f:(0.5+(lat/8.5))):(p.w>=11.4?f:(0.5+(lat/12.0)))):lat/6);
  uv.push(uCoord,isHwy?p.dist/12:p.dist/6);
}
    }
    for(let k=0;k<cnt-1;k++)for(let c=0;c<COLS-1;c++){const a=k*COLS+c,b=a+1,d=a+COLS,e=d+1;idx.push(a,b,d,b,e,d);}
    if(seg.closed){const L=nd[n-1].dist+Math.hypot(nd[0].x-nd[n-1].x,nd[0].z-nd[n-1].z);for(let c=0;c<COLS;c++)uv[(n*COLS+c)*2+1]=L/12;}
    mk(pos,idx,uv,isMain?mats.road:(use2L?mats.road2L:(isHwy?mats.branchRoad:mats.branchPa)),seg.id+'-road');

    // Deck box-girder skirt (elevated)
    const sp=[],si=[];let q=0;
    for(let k=0;k<(seg.closed?n:n-1);k+=1){const a=nd[k],b=nd[(k+1)%n];if(a.y<1.2&&b.y<1.2)continue;
[-1,1].forEach(sd=>{const aOn=sd<0?a.wallL:a.wallR,bOn=sd<0?b.wallL:b.wallR;if(!isMain&&(!aOn||!bOn))return;const la=sd*a.w/2,lb=sd*b.w/2,t=1.75;
  sp.push(a.x+a.nx*la,Y(a,la),a.z+a.nz*la,b.x+b.nx*lb,Y(b,lb),b.z+b.nz*lb,b.x+b.nx*lb*0.74,Y(b,lb)-t,b.z+b.nz*lb*0.74,a.x+a.nx*la*0.74,Y(a,la)-t,a.z+a.nz*la*0.74);
  si.push(q,q+1,q+2,q,q+2,q+3);q+=4;});}
    if(sp.length)mk(sp,si,null,mats.dark,seg.id+'-skirt');

    // BAYLINE-style 3-tier barriers (zero gap: seated at w/2 - 0.08, extending down -1.65m) + urban sound walls
    const bPos=[],bUv=[],bIdx=[],r2Pos=[],r2Idx=[],rPos=[],rIdx=[],spPos=[],spIdx=[],pcPos=[],pcIdx=[],postNodes=[];
    let bv=0,r2v=0,rv=0,spv=0,pcv=0;
    [-1,1].forEach(sd=>{
for(let k=0;k<(seg.closed?n:n-1);k++){
  const a=nd[k],b=nd[(k+1)%n];
  const aOn=sd<0?a.wallL:a.wallR, bOn=sd<0?b.wallL:b.wallR;
  const on=aOn&&bOn;
  if(aOn!==bOn){
    const ep=aOn?a:b;
    const eLat=sd*Math.max(0.2,ep.w*0.5-0.08);
    const ex=ep.x+ep.nx*eLat,ez=ep.z+ep.nz*eLat,ey=Y(ep,eLat);
    if(!isPointInOtherDeck(ex,ey,ez,seg.id,0.45)){
      const cap=new THREE.Mesh(new THREE.BoxGeometry(0.42,1.25,0.48),mats.wall);
      cap.position.set(ex,ey+0.55,ez);cap.rotation.y=Math.atan2(ep.tx,ep.tz);G.add(cap);
    }
  }
  if(!on)continue;
  // Seat inner face slightly inside deck edge (-0.08m) to eliminate any road-to-wall gap
  const ha=Math.max(0.2,a.w*0.5-0.08),hb=Math.max(0.2,b.w*0.5-0.08);
  const la=sd*ha,lb=sd*hb,ti=0.32;
  const x0=a.x+a.nx*la,z0=a.z+a.nz*la,y0=Y(a,la);
  const x1=b.x+b.nx*lb,z1=b.z+b.nz*lb,y1=Y(b,lb);
  const x0o=x0+a.nx*sd*ti,z0o=z0+a.nz*sd*ti;
  const x1o=x1+b.nx*sd*ti,z1o=z1+b.nz*sd*ti;
  const botOff=(a.y<1.2&&b.y<1.2)?-0.35:-1.65;

  // 1) Clean Light-Gray Concrete Parapet (inner face + top cap + outer face, +1.05m)
  bPos.push(x0,y0+botOff,z0,x0,y0+1.05,z0,x1,y1+botOff,z1,x1,y1+1.05,z1);
  bUv.push(k*0.25,0,k*0.25,1,(k+1)*0.25,0,(k+1)*0.25,1);
  bIdx.push(bv,bv+1,bv+2,bv+1,bv+3,bv+2);bv+=4;
  bPos.push(x0,y0+1.05,z0,x0o,y0+1.05,z0o,x1,y1+1.05,z1,x1o,y1+1.05,z1o);
  bUv.push(k*0.25,0,k*0.25,0.2,(k+1)*0.25,0,(k+1)*0.25,0.2);
  bIdx.push(bv,bv+1,bv+2,bv+1,bv+3,bv+2);bv+=4;
  bPos.push(x0o,y0+1.05,z0o,x0o,y0+botOff,z0o,x1o,y1+1.05,z1o,x1o,y1+botOff,z1o);
  bUv.push(k*0.25,1,k*0.25,0,(k+1)*0.25,1,(k+1)*0.25,0);
  bIdx.push(bv,bv+1,bv+2,bv+1,bv+3,bv+2);bv+=4;

  // 2) Shuto-style Tall Ribbed Sound-Barrier Walls on urban/approach/inner-loop stretches (like left side of photo),
  //    and clean galvanized top rail (+1.05..+1.22m) on open bay/bridge stretches (like right side of photo)
  const isMainLike=(seg.id==='main'||seg.id==='main_in');
  const sDist=seg.id==='main_in'?(12000-a.dist):a.dist;
  const inTun=isMainLike&&!!a.tun;
  const onBr=isMainLike&&sDist>=3800&&sDist<=5450;
  const isUrban=isMainLike&&!inTun&&!onBr&&sd<0&&((sDist>1250&&sDist<3720)||(sDist>5450&&sDist<6780)||(sDist>7920&&sDist<11850));
  if(isUrban){
    spPos.push(x0,y0+1.05,z0,x0,y0+2.95,z0,x1,y1+1.05,z1,x1,y1+2.95,z1);
    spIdx.push(spv,spv+1,spv+2,spv+1,spv+3,spv+2);spv+=4;
    rPos.push(x0,y0+2.95,z0,x0,y0+3.08,z0,x1,y1+2.95,z1,x1,y1+3.08,z1);
    rIdx.push(rv,rv+1,rv+2,rv+1,rv+3,rv+2);rv+=4;
    if(k%6===0)postNodes.push({x:x0,y:y0+1.05,z:z0,yaw:Math.atan2(a.tx,a.tz),h:2.05});
  }else{
    rPos.push(x0,y0+1.05,z0,x0,y0+1.22,z0,x1,y1+1.05,z1,x1,y1+1.22,z1);
    rIdx.push(rv,rv+1,rv+2,rv+1,rv+3,rv+2);rv+=4;
    if(k%10===0)postNodes.push({x:x0,y:y0+1.05,z:z0,yaw:Math.atan2(a.tx,a.tz),h:0.20});
  }
}
    });
    if(bPos.length)mk(bPos,bIdx,bUv,mats.wall,seg.id+'-walls');
    if(rPos.length)mk(rPos,rIdx,null,mats.rail,seg.id+'-rail');
    if(spPos.length){
const spUv=[];
for(let i=0;i<spPos.length/12;i++){spUv.push(0,0,0,1,1,0,1,1);}
mk(spPos,spIdx,spUv,mats.sound,seg.id+'-sound');
    }
    if(postNodes.length){
const pIm=new THREE.InstancedMesh(new THREE.BoxGeometry(0.16,1,0.20),mats.post,postNodes.length);
const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),V=new THREE.Vector3(),S=new THREE.Vector3(),Ax=new THREE.Vector3(0,1,0);
postNodes.forEach((p,idx)=>{Q.setFromAxisAngle(Ax,p.yaw);V.set(p.x,p.y+p.h*0.5,p.z);S.set(1,p.h,1);M.compose(V,Q,S);pIm.setMatrixAt(idx,M);});
G.add(pIm);
    }
  });

  // Gore nose wall connectors sealing the 1.5m-1.9m gap at PA & Wangan JCT noses
  {
    const nosePairs=[
['pa',55,'main',645],
['pa',365,'main',955],
['wangan',85,'main',5405],
['wangan',4003,'main',200]
    ];
    const gPos=[],gUv=[],gIdx=[],grPos=[],grIdx=[];let gv=0,grv=0;
    const cushMat=new THREE.MeshStandardMaterial({color:0xd99b1e,roughness:0.55,metalness:0.15});
    const allNoses=nosePairs.map(p=>[p[0],p[1],p[2],p[3],-1]).concat(map._ovalNosePairs||[]);
    allNoses.forEach(([bSeg,bK,mSeg,mK,sd])=>{
const b=(nodes[bSeg]||[])[bK], m=(nodes[mSeg]||[])[mK];
if(!b||!m)return;
const sgn=sd<0?-1:1;
const bx=b.x-b.nx*sgn*(b.w*0.5-0.08), bz=b.z-b.nz*sgn*(b.w*0.5-0.08), by=Y(b,-sgn*(b.w*0.5-0.08));
const mx=m.x+m.nx*sgn*(m.w*0.5-0.08), mz=m.z+m.nz*sgn*(m.w*0.5-0.08), my=Y(m,sgn*(m.w*0.5-0.08));
const dx=mx-bx, dz=mz-bz, len=Math.hypot(dx,dz)||1;
const nx=-dz/len*0.28, nz=dx/len*0.28;
// Concrete parapet bridge
gPos.push(bx,by-1.65,bz, bx,by+1.12,bz, mx,my-1.65,mz, mx,my+1.12,mz);
gUv.push(0,0,0,1,1,0,1,1);gIdx.push(gv,gv+1,gv+2,gv+1,gv+3,gv+2);gv+=4;
gPos.push(bx,by+1.12,bz, bx+nx,by+1.12,bz+nz, mx,my+1.12,mz, mx+nx,my+1.12,mz+nz);
gUv.push(0,0,0,0.2,1,0,1,0.2);gIdx.push(gv,gv+1,gv+2,gv+1,gv+3,gv+2);gv+=4;
gPos.push(bx+nx,by+1.12,bz+nz, bx+nx,by-1.65,bz+nz, mx+nx,my+1.12,mz+nz, mx+nx,my-1.65,mz+nz);
gUv.push(0,1,0,0,1,1,1,0);gIdx.push(gv,gv+1,gv+2,gv+1,gv+3,gv+2);gv+=4;
// Steel guardrail top strip
grPos.push(bx,by+1.12,bz, bx,by+1.62,bz, mx,my+1.12,mz, mx,my+1.62,mz);
grIdx.push(grv,grv+1,grv+2,grv+1,grv+3,grv+2);grv+=4;
// Yellow gore nose attenuator cushion
const cx=(bx+mx)*0.5, cy=(by+my)*0.5, cz=(bz+mz)*0.5;
const cm=new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.8,len*0.85),1.15,0.65),cushMat);
cm.position.set(cx,cy+0.57,cz);cm.rotation.y=Math.atan2(-dz,dx);G.add(cm);
map._extraColliders = map._extraColliders || [];
map._extraColliders.push({ x: cx, z: cz, y: cy, r: Math.min(0.55, Math.max(0.35, len * 0.22)), h: 2.0 });
    });
    if(gPos.length)mk(gPos,gIdx,gUv,mats.wall,'gore-nose-walls');
    if(grPos.length)mk(grPos,grIdx,null,mats.rail,'gore-nose-rails');
  }

  // Piers
  if(map.piers.length){
    const pg=new THREE.BoxGeometry(2.6,1,2.6),bg=new THREE.BoxGeometry(11,1.6,2.2);
    const pm=new THREE.InstancedMesh(pg,mats.conc,map.piers.length),bm=new THREE.InstancedMesh(bg,mats.conc,map.piers.length),M=new THREE.Matrix4(),Q=new THREE.Quaternion(),V=new THREE.Vector3(),S=new THREE.Vector3(),Ax=new THREE.Vector3(0,1,0);
    map.piers.forEach((p,k)=>{
const a=nodes[p.seg][p.i],h=Math.max(a.y-1.7-p.bottom,0.5);
Q.setFromAxisAngle(Ax,Math.atan2(a.tx,a.tz));
V.set(a.x,p.bottom+h/2,a.z);S.set(1,h,1);M.compose(V,Q,S);pm.setMatrixAt(k,M);
V.set(a.x,a.y-1.0,a.z);const w=Math.min(a.w+0.5,40)/11;S.set(w,1,1);M.compose(V,Q,S);bm.setMatrixAt(k,M);
    });
    G.add(pm);G.add(bm);
  }
  // Corridor, Oval PA & Ramp Bridge Piers (2 InstancedMeshes total -> zero FPS hit!)
  {
    const cPiers=[];
    const pierSids=['main_in','wangan_in','east_out','east_in','yokohane_out','yokohane_in','c1_link_out','c1_link_in','oval_pa','oval_r_oi','oval_r_oo','oval_r_ii','oval_r_io'];
    pierSids.forEach(sid=>{
const arr=nodes[sid]; if(!arr)return;
const step=(sid==='oval_pa'||sid.startsWith('oval_r_'))?24:44;
for(let i=28;i<arr.length-28;i+=step){
  const a=arr[i];
  if(!a||a.tun||a.y<4.0)continue;
  // Skip if another road deck is directly underneath
  let blocked=false;
  for(let bIdx=0;bIdx<segListIds.length&&!blocked;bIdx++){
    const bid=segListIds[bIdx]; if(bid===sid)continue;
    const bArr=nodes[bid];
    for(let j=0;j<bArr.length;j+=12){
      const b=bArr[j];
      const dx=a.x-b.x,dz=a.z-b.z;
      if(dx*dx+dz*dz<144&&b.y<a.y-0.5){blocked=true;break;}
    }
  }
  if(!blocked)cPiers.push(a);
}
    });
    if(cPiers.length){
const pg=new THREE.BoxGeometry(2.2,1,2.2),bg=new THREE.BoxGeometry(10,1.4,2.0);
const pm=new THREE.InstancedMesh(pg,mats.conc,cPiers.length),bm=new THREE.InstancedMesh(bg,mats.conc,cPiers.length);
const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),V=new THREE.Vector3(),S=new THREE.Vector3(),Ax=new THREE.Vector3(0,1,0);
cPiers.forEach((a,k)=>{
  const bot=-2.5,h=Math.max(a.y-1.5-bot,0.5);
  Q.setFromAxisAngle(Ax,Math.atan2(a.tx,a.tz));
  V.set(a.x,bot+h/2,a.z);S.set(1,h,1);M.compose(V,Q,S);pm.setMatrixAt(k,M);
  V.set(a.x,a.y-0.95,a.z);S.set(Math.min(a.w+0.4,30)/10,1,1);M.compose(V,Q,S);bm.setMatrixAt(k,M);
});
G.add(pm,bm);
    }
  }

  // Tunnel
  {const T=map.tunnel,nd=nodes.main,tp=[],ti=[],lp=[];let q=0;
    for(let k=Math.floor(T.s0/2);k<Math.floor(T.s1/2);k++){
const a=nd[k],b=nd[k+1],hw=a.w/2+0.9;
const P=(p,lat,h)=>[p.x+p.nx*lat,p.y+h,p.z+p.nz*lat];
const ring=[[-hw,0],[-hw,T.roof_h],[hw,T.roof_h],[hw,0]];
for(let r=0;r<3;r++){const A=P(a,ring[r][0],ring[r][1]),A2=P(a,ring[r+1][0],ring[r+1][1]),B=P(b,ring[r][0],ring[r][1]),B2=P(b,ring[r+1][0],ring[r+1][1]);
  tp.push(...A,...B,...B2,...A2);ti.push(q,q+1,q+2,q,q+2,q+3);q+=4;}
if(k%T.light_every===0){const c=P(a,0,T.roof_h-0.2);const o=[a.nx*3.5,a.nz*3.5];lp.push([c[0]-o[0],c[1],c[2]-o[1]],[c[0]+o[0],c[1],c[2]+o[1]]);}
    }
    mk(tp,ti,null,mats.dark,'tunnel');
    const lg=new THREE.BoxGeometry(0.5,0.2,6),li=new THREE.InstancedMesh(lg,mats.tun,lp.length),M=new THREE.Matrix4();
    lp.forEach((p,k)=>{M.makeTranslation(p[0],p[1],p[2]);li.setMatrixAt(k,M);});G.add(li);
  }

  // Subsea Tunnel Shells & Continuous LED Strips (InstancedMesh) + Cable-Stayed Gate Bridge Towers
  const tunLedList=[];
  map.segments.forEach(seg=>{
    const nd=nodes[seg.id];
    if(!nd||nd.length<4)return;
    const tP=[],tI=[];let tq=0;
    for(let i=0;i<nd.length-1;i++){
const a=nd[i],b=nd[i+1];
if(!a.tun||!b.tun)continue;
const hwA=a.w*0.5+0.9,hwB=b.w*0.5+0.9,hT=6.4;
const alx=a.x-a.nx*hwA,alz=a.z-a.nz*hwA,arx=a.x+a.nx*hwA,arz=a.z+a.nz*hwA;
const blx=b.x-b.nx*hwB,blz=b.z-b.nz*hwB,brx=b.x+b.nx*hwB,brz=b.z+b.nz*hwB;
// Left wall, roof, right wall
tP.push(alx,a.y,alz, alx,a.y+hT,alz, blx,b.y+hT,blz, blx,b.y,blz);
tI.push(tq,tq+1,tq+2,tq,tq+2,tq+3);tq+=4;
tP.push(alx,a.y+hT,alz, arx,a.y+hT,arz, brx,b.y+hT,brz, blx,b.y+hT,blz);
tI.push(tq,tq+1,tq+2,tq,tq+2,tq+3);tq+=4;
tP.push(arx,a.y+hT,arz, arx,a.y,arz, brx,b.y,brz, brx,b.y+hT,brz);
tI.push(tq,tq+1,tq+2,tq,tq+2,tq+3);tq+=4;
if(i%8===0){
  tunLedList.push({x:a.x,y:a.y+hT-0.25,z:a.z,yaw:Math.atan2(a.tx,a.tz)});
}
    }
    if(tP.length){
const tg=new THREE.BufferGeometry();
tg.setAttribute('position',new THREE.Float32BufferAttribute(tP,3));
tg.setIndex(tI);tg.computeVertexNormals();
G.add(new THREE.Mesh(tg,mats.tunShell));
    }
    if(seg.bridgeRange){
const iT1=Math.round(nd.length*(seg.bridgeRange[0]+0.06));
const iT2=Math.round(nd.length*(seg.bridgeRange[1]-0.06));
[iT1,iT2].forEach(ti=>{
  const p=nd[Math.max(0,Math.min(nd.length-1,ti))];
  const tMat=new THREE.MeshLambertMaterial({color:0xdbe4ef});
  const tw=new THREE.Mesh(new THREE.BoxGeometry(2.6,68,2.6),tMat);
  tw.position.set(p.x+p.nx*(p.w*0.5+1.4),p.y+22,p.z+p.nz*(p.w*0.5+1.4));
  const tw2=new THREE.Mesh(new THREE.BoxGeometry(2.6,68,2.6),tMat);
  tw2.position.set(p.x-p.nx*(p.w*0.5+1.4),p.y+22,p.z-p.nz*(p.w*0.5+1.4));
  const cb=new THREE.Mesh(new THREE.BoxGeometry(p.w+4.2,2.2,2.6),tMat);
  cb.position.set(p.x,p.y+54,p.z);cb.rotation.y=Math.atan2(p.tx,p.tz);
  G.add(tw,tw2,cb);
});
    }
  });
  if(tunLedList.length){
    const tlIm=new THREE.InstancedMesh(new THREE.BoxGeometry(1.8,0.16,3.4),mats.tunLed,tunLedList.length);
    const tM=new THREE.Matrix4(),tQ=new THREE.Quaternion(),tV=new THREE.Vector3(),tS=new THREE.Vector3(1,1,1),tY=new THREE.Vector3(0,1,0);
    tunLedList.forEach((p,idx)=>{tQ.setFromAxisAngle(tY,p.yaw);tV.set(p.x,p.y,p.z);tM.compose(tV,tQ,tS);tlIm.setMatrixAt(idx,tM);});
    G.add(tlIm);
  }
  // Concrete Tunnel Portals (坑口ポータル) & Portal Amber/Green Warning Lights
  {
    const portals=[];
    map.segments.forEach(seg=>{
const nd=nodes[seg.id];if(!nd||nd.length<10)return;
for(let i=2;i<nd.length-2;i++){
  const a=nd[i], prev=nd[i-1];
  const aT=(seg.id==='main')?(a.dist>=map.tunnel.s0&&a.dist<=map.tunnel.s1):!!a.tun;
  const pT=(seg.id==='main')?(prev.dist>=map.tunnel.s0&&prev.dist<=map.tunnel.s1):!!prev.tun;
  if(aT&&!pT)portals.push({a,isEntry:true});
  else if(!aT&&pT)portals.push({a:prev,isEntry:false});
}
    });
    const portConcMat=new THREE.MeshStandardMaterial({map:wallTex,color:0x78828e,roughness:0.88});
    const portLipMat=new THREE.MeshBasicMaterial({color:0x22c55e});
    portals.forEach(({a,isEntry})=>{
const pg=new THREE.Group();
pg.position.set(a.x,a.y,a.z);
pg.rotation.y=Math.atan2(a.tx,a.tz);
const pw=a.w+2.8;
const topBeam=new THREE.Mesh(new THREE.BoxGeometry(pw,2.4,3.6),portConcMat);
topBeam.position.set(0,6.6,0);
const colL=new THREE.Mesh(new THREE.BoxGeometry(1.4,7.6,3.6),portConcMat);
colL.position.set(-pw*0.5+0.7,3.8,0);
const colR=new THREE.Mesh(new THREE.BoxGeometry(1.4,7.6,3.6),portConcMat);
colR.position.set(pw*0.5-0.7,3.8,0);
const lip=new THREE.Mesh(new THREE.BoxGeometry(pw-2.2,0.28,0.4),portLipMat);
lip.position.set(0,5.55,isEntry?-1.85:1.85);
pg.add(topBeam,colL,colR,lip);
G.add(pg);
    });
  }

  // Lamps — SKIP sides where wallL/wallR is OFF (so no lamp poles spawn inside PA or JCT gore openings!)
  const lampList=[];{const L=map.lamps.main,nd=nodes.main;
    for(let s=0;s<12000;s+=L.every_m){
if(L.skip.some(r=>s>=r[0]&&s<=r[1]))continue;
const a=nd[s/2];
[-1,1].forEach(sd=>{
  if((sd<0&&!a.wallL)||(sd>0&&!a.wallR))return;
  lampList.push([a.x+a.nx*sd*(a.w/2+0.65),a.y,a.z+a.nz*sd*(a.w/2+0.65),sd,a.nx,a.nz]);
});
    }
    ['east_out','east_in','yokohane_out','yokohane_in','c1_link_out','c1_link_in'].forEach(sid=>{
const sNd=nodes[sid]||[];
for(let i=24;i<sNd.length-24;i+=30){
  const a=sNd[i];if(!a||a.tun)continue;
  [-1,1].forEach(sd=>{
    if((sd<0&&!a.wallL)||(sd>0&&!a.wallR))return;
    lampList.push([a.x+a.nx*sd*(a.w/2+0.65),a.y,a.z+a.nz*sd*(a.w/2+0.65),sd,a.nx,a.nz]);
  });
}
    });
    const wNd=nodes.wangan||[];
    for(let k=20;k<wNd.length-20;k+=Math.round(L.every_m/2)){
if(k>895&&k<1205)continue;
const a=wNd[k];
[-1,1].forEach(sd=>{
  if((sd<0&&!a.wallL)||(sd>0&&!a.wallR))return;
  lampList.push([a.x+a.nx*sd*(a.w/2+0.65),a.y,a.z+a.nz*sd*(a.w/2+0.65),sd,a.nx,a.nz]);
});
    }
  }
  {const pg=new THREE.BoxGeometry(0.18,map.lamps.main.height,0.18);
    const ag=new THREE.BoxGeometry(0.10,0.10,1.65);
    const pm=new THREE.InstancedMesh(pg,mats.steel,lampList.length),am=new THREE.InstancedMesh(ag,mats.steel,lampList.length),hm=new THREE.InstancedMesh(new THREE.BoxGeometry(0.38,0.12,0.95),mats.lamp,lampList.length),M=new THREE.Matrix4(),Q=new THREE.Quaternion(),V=new THREE.Vector3(),S=new THREE.Vector3(1,1,1),h=map.lamps.main.height;
    lampList.forEach((l,k)=>{
const ix=-l[3]*(l[4]||0),iz=-l[3]*(l[5]||1),yawA=Math.atan2(ix,iz);
M.makeTranslation(l[0],l[1]+h/2,l[2]);pm.setMatrixAt(k,M);
Q.setFromEuler(new THREE.Euler(-0.18,yawA,0,'YXZ'));
V.set(l[0]+ix*0.78,l[1]+h+0.12,l[2]+iz*0.78);
M.compose(V,Q,S);am.setMatrixAt(k,M);
Q.setFromEuler(new THREE.Euler(0,yawA,0,'YXZ'));
V.set(l[0]+ix*1.45,l[1]+h+0.22,l[2]+iz*1.45);
M.compose(V,Q,S);hm.setMatrixAt(k,M);
    });G.add(pm);G.add(am);G.add(hm);
    const mg=new THREE.BoxGeometry(0.4,map.lamps.pa_mast_h,0.4),hg=new THREE.BoxGeometry(2.6,0.35,2.6),mm=new THREE.InstancedMesh(mg,mats.steel,map.lamps.pa_masts.length),mh=new THREE.InstancedMesh(hg,mats.lamp,map.lamps.pa_masts.length);
    const paNdL = nodes.pa || [];
    const paBaseY = (paNdL[210] && paNdL[210].y !== undefined) ? paNdL[210].y : 3.5;
    const shutoExtraCols = map._extraColliders = map._extraColliders || [];
    map.lamps.pa_masts.forEach((p,k)=>{
const mx=p[0], mz=p[1];
// pa_masts sit outside the PA concrete parapet (|lat| > 21m), so omit inner-protruding pole collider
M.makeTranslation(mx,paBaseY+map.lamps.pa_mast_h/2,mz);mm.setMatrixAt(k,M);
M.makeTranslation(mx,paBaseY+map.lamps.pa_mast_h,mz);mh.setMatrixAt(k,M);
    });G.add(mm);G.add(mh);
    // Warm radial ground light pools directly under every highway lamp & PA mast (1 InstancedMesh!)
    const poolCv=document.createElement('canvas');poolCv.width=128;poolCv.height=128;
    const pc=poolCv.getContext('2d');
    const gr=pc.createRadialGradient(64,64,2,64,64,62);
    gr.addColorStop(0,'rgba(255,212,140,0.48)');
    gr.addColorStop(0.45,'rgba(255,184,92,0.22)');
    gr.addColorStop(1,'rgba(255,184,92,0)');
    pc.fillStyle=gr;pc.fillRect(0,0,128,128);
    const poolTex=new THREE.CanvasTexture(poolCv);
    const poolMat=new THREE.MeshBasicMaterial({map:poolTex,transparent:true,opacity:1.0,blending:THREE.AdditiveBlending,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
    const allPools=lampList.filter((_,idx)=>idx%2===0).map(l=>[l[0]-l[3]*3.2,l[1]+0.06,l[2],28,28]);
    map.lamps.pa_masts.forEach(p=>allPools.push([p[0],paBaseY+0.06,p[1],38,38]));
    const poolIm=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),poolMat,allPools.length);
    const Mp=new THREE.Matrix4(),Qp=new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI*0.5,0,0)),Vp=new THREE.Vector3(),Sp=new THREE.Vector3();
    allPools.forEach((p,idx)=>{Vp.set(p[0],p[1],p[2]);Sp.set(p[3],p[4],1);Mp.compose(Vp,Qp,Sp);poolIm.setMatrixAt(idx,Mp);});
    G.add(poolIm);
    G.userData.lampPoolMat=poolMat;
  }

  // Bridge towers + cables
  {const B=map.bridge,nd=nodes.main,steel=mats.steel,lp=[];
    B.towers.forEach(t=>{const a=nd[t.s/2],yaw=Math.atan2(a.tx,a.tz);
[-1,1].forEach(sd=>{const m=new THREE.Mesh(new THREE.BoxGeometry(3.2,B.tower_h+8,3.2),steel);m.position.set(a.x+a.nx*sd*B.leg_lat,a.y+B.tower_h/2,a.z+a.nz*sd*B.leg_lat);m.rotation.y=yaw;G.add(m);});
B.crossbeams.forEach(h=>{const m=new THREE.Mesh(new THREE.BoxGeometry(B.leg_lat*2,2.2,2.6),steel);m.position.set(a.x,a.y+h,a.z);m.rotation.y=yaw;G.add(m);});
for(let off=B.cable_s_off[0];off<=B.cable_s_off[B.cable_s_off.length-1];off+=B.fan_step){
  if(Math.abs(off)<40)continue;const k=Math.round((t.s+off)/2),d=nd[k];
  [-1,1].forEach(sd=>{lp.push(a.x+a.nx*sd*B.leg_lat,a.y+B.tower_h-8,a.z+a.nz*sd*B.leg_lat,d.x+d.nx*sd*(d.w/2+0.6),d.y+1,d.z+d.nz*sd*(d.w/2+0.6));});
}
    });
    const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute(lp,3));G.add(new THREE.LineSegments(lg,new THREE.LineBasicMaterial({color:0xb8c3cf})));
    B.towers.forEach(t=>{const a=nd[t.s/2];const m=new THREE.Mesh(new THREE.SphereGeometry(1.1,8,6),new THREE.MeshBasicMaterial({color:0xd92626}));m.position.set(a.x,a.y+B.tower_h+4,a.z);G.add(m);});
  }
  // Tsubasa-style Cable-Stayed Bridge on Wangan JCT branch
  if(map.wangan_bridge && nodes.wangan && nodes.wangan.length){
    const WB=map.wangan_bridge,nd=nodes.wangan,lp=[];
    const whiteTowerMat=new THREE.MeshStandardMaterial({color:0xc8cfd8,roughness:0.45,metalness:0.28});
    const redBandMat=new THREE.MeshStandardMaterial({color:0xb83228,roughness:0.50,metalness:0.22});
    WB.towers.forEach(t=>{
const a=nd[t.k];if(!a)return;
const yaw=Math.atan2(a.tx,a.tz);
[-1,1].forEach(sd=>{
  const m=new THREE.Mesh(new THREE.BoxGeometry(2.6,WB.tower_h+6,2.8),whiteTowerMat);
  m.position.set(a.x+a.nx*sd*WB.leg_lat,a.y+WB.tower_h/2,a.z+a.nz*sd*WB.leg_lat);m.rotation.y=yaw;G.add(m);
  const topBand=new THREE.Mesh(new THREE.BoxGeometry(2.75,4.5,2.95),redBandMat);
  topBand.position.set(a.x+a.nx*sd*WB.leg_lat,a.y+WB.tower_h-2.5,a.z+a.nz*sd*WB.leg_lat);topBand.rotation.y=yaw;G.add(topBand);
});
WB.crossbeams.forEach(h=>{
  const m=new THREE.Mesh(new THREE.BoxGeometry(WB.leg_lat*2,2.0,2.4),whiteTowerMat);
  m.position.set(a.x,a.y+h,a.z);m.rotation.y=yaw;G.add(m);
});
for(let off=WB.cable_k_off[0];off<=WB.cable_k_off[1];off+=WB.fan_step){
  if(Math.abs(off)<14)continue;
  const k=Math.max(0,Math.min(nd.length-1,t.k+off)),d=nd[k];
  [-1,1].forEach(sd=>{lp.push(a.x+a.nx*sd*WB.leg_lat,a.y+WB.tower_h-6,a.z+a.nz*sd*WB.leg_lat,d.x+d.nx*sd*(d.w/2+0.5),d.y+1.0,d.z+d.nz*sd*(d.w/2+0.5));});
}
const bcn=new THREE.Mesh(new THREE.SphereGeometry(1.0,8,6),new THREE.MeshBasicMaterial({color:0xd92626}));
bcn.position.set(a.x,a.y+WB.tower_h+3.5,a.z);G.add(bcn);
    });
    if(lp.length){const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute(lp,3));G.add(new THREE.LineSegments(lg,new THREE.LineBasicMaterial({color:0xd2dce8})));}
  }

  // Signs (realistic retroreflective highway green/blue/amber + dark backing plate + full corridor signage!)
  const signMats=[];
  const extraSigns=[];
  const qAddSign=(segId,kIdx,color,l1,l2,w=9.8,h=3.2)=>{
    const arr=nodes[segId]; if(!arr||!arr.length)return;
    const k=Math.max(0,Math.min(arr.length-1,kIdx));
    const a=arr[k];
    extraSigns.push({seg:segId,s:k*2,x:a.x,y:a.y,z:a.z,w,h,clear:5.6,color,lines:[l1,l2]});
  };
  qAddSign('main',120,'green','[B] 湾岸線・羽田方面','WANGAN / HANEDA · 80km/h');
  qAddSign('main',2640,'green','← 海ほたる・木更津方面','EAST LINE / OVAL PA');
  qAddSign('main',4520,'green','← [K1] 横羽線 羽田・横浜','YOKOHANE LINE 160m');
  qAddSign('wangan',120,'green','[B] 湾岸線 鶴見つばさ橋','BAYSHORE ROUTE · 80km/h');
  qAddSign('wangan',2340,'green','← 東関東道・海ほたるPA','OVAL PA / BAY LINE 200m');
  qAddSign('east_out',250,'green','東関東道 湾岸連絡線','EAST CORRIDOR · 80km/h');
  qAddSign('east_out',2880,'amber','海底トンネル 進入注意','SUBSEA TUNNEL 250m · LIGHTS ON');
  qAddSign('east_out',4260,'green','[B] 首都高 本線合流','MAIN LINE MERGE 240m →');
  qAddSign('east_in',920,'amber','海底トンネル 進入注意','SUBSEA TUNNEL 250m · LIGHTS ON');
  qAddSign('east_in',4220,'amber','急カーブ注意 速度落とせ','SHARP CURVE 60km/h');
  qAddSign('east_in',4840,'green','[B] 湾岸線 本線合流','WANGAN MERGE 200m →');
  qAddSign('yokohane_out',160,'amber','海底トンネル 進入注意','YOKOHANE TUNNEL 240m');
  qAddSign('yokohane_out',1600,'green','[B] 湾岸線 合流','WANGAN MERGE 240m →');
  qAddSign('yokohane_in',160,'amber','海底トンネル 進入注意','YOKOHANE TUNNEL 240m');
  qAddSign('yokohane_in',2360,'green','[K1] 首都高 本線合流','MAIN LINE MERGE 240m →');
  qAddSign('c1_link_out',140,'green','[C1] 都心環状 連絡線','C1 INNER LOOP LINK');
  qAddSign('c1_link_out',1430,'green','[C1] 本線合流 銀座方面','MAIN MERGE 240m →');
  qAddSign('c1_link_in',160,'amber','海底トンネル 進入注意','C1 TUNNEL 240m · LIGHTS ON');
  qAddSign('c1_link_in',1760,'green','[C1] 本線合流','MAIN MERGE 260m →');

  const signBackMat=new THREE.MeshStandardMaterial({color:0x1e293b,roughness:0.75,metalness:0.35});
  map.signs.concat(extraSigns).forEach(s=>{
    const segNd=nodes[s.seg||'main']||nodes.main;
    const a=segNd[Math.min(segNd.length-1,Math.max(0,Math.round(s.s/2)))];
    if(!a)return;
    const inTun=(s.seg==='main')?(a.dist>=map.tunnel.s0&&a.dist<=map.tunnel.s1):!!a.tun;
    const c=document.createElement('canvas');c.width=512;c.height=170;const x=c.getContext('2d');
    x.fillStyle=s.color==='blue'?'#0e3b6e':(s.color==='amber'?'#92400e':'#0e4f2c');x.fillRect(0,0,512,170);
    x.strokeStyle=s.color==='amber'?'#fde047':'#dfe4de';x.lineWidth=6;x.strokeRect(6,6,500,158);
    x.fillStyle='#ebefe8';x.textAlign='center';x.font='bold 42px sans-serif';x.fillText(s.lines[0],256,74);
    x.font='bold 32px sans-serif';x.fillText(s.lines[1]||'',256,134);
    const t=new THREE.CanvasTexture(c);
    const sm=new THREE.MeshStandardMaterial({map:t,emissiveMap:t,emissive:0xffffff,emissiveIntensity:inTun?0.45:0.20,roughness:0.45,metalness:0.08});
    signMats.push(sm);
    const clr=inTun?4.2:s.clear;
    const sh=inTun?1.7:s.h;
    const sw=inTun?7.2:s.w;
    const yawS=Math.atan2(-a.tx,-a.tz);
    const m=new THREE.Mesh(new THREE.PlaneGeometry(sw,sh),sm);
    m.position.set(a.x,a.y+clr+sh/2,a.z);m.rotation.y=yawS;G.add(m);
    const back=new THREE.Mesh(new THREE.BoxGeometry(sw+0.12,sh+0.12,0.14),signBackMat);
    back.position.set(a.x+a.tx*0.09,a.y+clr+sh/2,a.z+a.tz*0.09);back.rotation.y=yawS;G.add(back);
    if(!inTun){
[-1,1].forEach(sd=>{const p=new THREE.Mesh(new THREE.BoxGeometry(0.45,clr+sh,0.45),mats.steel);p.position.set(a.x+a.nx*sd*(a.w/2+1.1),a.y+(clr+sh)/2,a.z+a.nz*sd*(a.w/2+1.1));G.add(p);});
const bar=new THREE.Mesh(new THREE.BoxGeometry(0.36,0.36,a.w+2.2),mats.steel);bar.position.set(a.x,a.y+clr+sh,a.z);bar.rotation.y=Math.atan2(a.nx,a.nz);G.add(bar);
    }
  });

  // PA facilities (weathered concrete/metal panels + rain streaks, vents & window band)
  const paFacadeTex=cv(512,256,(c,w,h)=>{
    c.fillStyle='#8c95a0';c.fillRect(0,0,w,h);
    for(let x=0;x<w;x+=32){
c.fillStyle='rgba(44,50,58,0.32)';c.fillRect(x,0,2,h);
c.fillStyle='rgba(210,218,226,0.14)';c.fillRect(x+2,0,1.5,h);
    }
    for(let y=0;y<h;y+=48){
c.fillStyle='rgba(44,50,58,0.28)';c.fillRect(0,y,w,2);
for(let r=0;r<12;r++){
  const rx=Math.random()*w,rh=12+Math.random()*30;
  const rg=c.createLinearGradient(0,y,0,y+rh);
  rg.addColorStop(0,'rgba(36,42,50,0.22)');rg.addColorStop(1,'rgba(36,42,50,0)');
  c.fillStyle=rg;c.fillRect(rx,y,2+Math.random()*2,rh);
}
    }
    c.fillStyle='rgba(24,30,38,0.52)';c.fillRect(28,58,140,34);
    c.fillStyle='rgba(36,42,50,0.42)';
    for(let lv=0;lv<32;lv+=4)c.fillRect(220,56+lv,56,2);
    const ao=c.createLinearGradient(0,h,0,h*0.52);
    ao.addColorStop(0,'rgba(20,24,30,0.56)');ao.addColorStop(1,'rgba(20,24,30,0)');
    c.fillStyle=ao;c.fillRect(0,h*0.52,w,h*0.48);
  });
  const glowMats=[];
  map.facilities.forEach(f=>{
    const isVend=f.name.includes('VENDING');
    const bodyMat=isVend
? new THREE.MeshStandardMaterial({color:0x3a4350,roughness:0.82,metalness:0.12})
: new THREE.MeshStandardMaterial({map:paFacadeTex,color:0xd0d6de,roughness:0.78,metalness:0.10});
    const m=new THREE.Mesh(new THREE.BoxGeometry(f.wid,f.h,f.len),bodyMat);
    m.position.set(f.x,f.y+f.h/2-0.3,f.z);m.rotation.y=f.yaw;m.castShadow=true;m.receiveShadow=true;G.add(m);
    // Subtle lit window / machine front strip facing the PA apron (-x in local frame)
    const stripCol=isVend?(f.color==='#2a6fdb'?0x5898e0:0xd46055):0xffe4b5;
    const stripMat=new THREE.MeshStandardMaterial({color:stripCol,emissive:stripCol,emissiveIntensity:0.42,roughness:0.35});
    const strip=new THREE.Mesh(new THREE.BoxGeometry(0.18,f.h*0.52,f.len*0.86),stripMat);
    const nxF=Math.cos(f.yaw),nzF=-Math.sin(f.yaw);
    strip.position.set(f.x+nxF*(f.wid*0.5+0.05),f.y+f.h*0.48,f.z+nzF*(f.wid*0.5+0.05));
    strip.rotation.y=f.yaw;G.add(strip);
    glowMats.push([stripMat,0.45]);
  });

  // ---- UMOU PA: ONE stall layout drives painted lines, blue bays, parked meet cars and their colliders ----
  {const p=[],pUv=[],ix=[];let q=0;const ep=[],eUv=[],ei=[];let eq=0;const bp=[],bi=[];let bq=0;
    const paNd=nodes.pa||[];
    const paC=paNd[210]||{x:-301.45,z:1559.81,y:3.5,tx:-0.2484,tz:0.9687,nx:-0.9687,nz:-0.2484};
    const paApY=paC.y;
    const toW=(s,lat)=>({x:paC.x+paC.tx*s+paC.nx*lat,z:paC.z+paC.tz*s+paC.nz*lat});
    const paLayout={
blocks:{L1:-84,L2:12,R1:-78,R2:16},
CNT:20,PITCH:2.8,SLOPE:0.4515,
carIds:['L1A3','L1A11','L2A8','L1B6','L2B5','L2B15','R1R5','R1R12','R2R3'],
blueIds:['L2A0','L2A1'],
stalls:[],byId:{}
    };
    const baseLines=(map.markings&&map.markings.lines)?map.markings.lines.slice(0,26):[];
    const allLines=baseLines.slice();
    const CNT=paLayout.CNT,PITCH=paLayout.PITCH,SLOPE=paLayout.SLOPE;
    const yawBase=Math.atan2(paC.tx,paC.tz);
    const yawAng=Math.atan2(paC.tx*SLOPE+paC.nx,paC.tz*SLOPE+paC.nz);
    const addStall=(id,s,lat,yaw,w,l)=>{
const pt=toW(s,lat);
const st={id,x:pt.x,z:pt.z,y:paApY,yaw,w,l};
paLayout.stalls.push(st);paLayout.byId[id]=st;
    };
    ['L1','L2'].forEach(bk=>{
const s0=paLayout.blocks[bk],s1=s0+CNT*PITCH;
const sp0=toW(s0,-8.1),sp1=toW(s1,-8.1);
allLines.push([sp0.x,sp0.z,sp1.x,sp1.z,0.18,'mark']);
for(let i=0;i<=CNT;i++){
  const si=s0+i*PITCH,a=toW(si,-13.6),b=toW(si,-2.6);
  allLines.push([a.x,a.z,b.x,b.z,(i===0||i===CNT)?0.20:0.16,'mark']);
  if(i<CNT){
    const sc=si+PITCH*0.5;
    addStall(bk+'A'+i,sc,-10.85,yawBase+Math.PI*0.5,2.4,5.0);
    addStall(bk+'B'+i,sc,-5.35,yawBase-Math.PI*0.5,2.4,5.0);
  }
}
    });
    ['R1','R2'].forEach(bk=>{
const s0=paLayout.blocks[bk];
for(let i=0;i<=CNT;i++){
  const si=s0+i*PITCH,a=toW(si,4.5),b=toW(si+9.0*SLOPE,13.5);
  allLines.push([a.x,a.z,b.x,b.z,0.16,'edge']);
  if(i<CNT){
    const sc=si+PITCH*0.5+4.5*SLOPE;
    addStall(bk+'R'+i,sc,9.0,yawAng,2.4,5.2);
  }
}
    });
    paLayout.blueIds.forEach(id=>{
const st=paLayout.byId[id];if(!st)return;
const sx=Math.sin(st.yaw),cz=Math.cos(st.yaw),rx=cz,rz=-sx,hw=st.w*0.44,hl=st.l*0.46,yb=paApY+0.048;
bp.push(
  st.x-rx*hw-sx*hl,yb,st.z-rz*hw-cz*hl,
  st.x+rx*hw-sx*hl,yb,st.z+rz*hw-cz*hl,
  st.x+rx*hw+sx*hl,yb,st.z+rz*hw+cz*hl,
  st.x-rx*hw+sx*hl,yb,st.z-rz*hw+cz*hl
);
bi.push(bq,bq+1,bq+2,bq,bq+2,bq+3);bq+=4;
    });
    allLines.forEach(l=>{
const dx=l[2]-l[0],dz=l[3]-l[1],L=Math.hypot(dx,dz)||1,nx=-dz/L*l[4]/2,nz=dx/L*l[4]/2,y=paApY+0.055;
const P=l[5]==='edge'?ep:p,UV=l[5]==='edge'?eUv:pUv,I=l[5]==='edge'?ei:ix,o=l[5]==='edge'?eq:q;
P.push(l[0]-nx,y,l[1]-nz,l[0]+nx,y,l[1]+nz,l[2]+nx,y,l[3]+nz,l[2]-nx,y,l[3]-nz);
UV.push(0,0, 1,0, 1,L*0.45, 0,L*0.45);
I.push(o,o+1,o+2,o,o+2,o+3);
if(l[5]==='edge')eq+=4;else q+=4;
    });
    const mk2=(P,I,m,ro,UV)=>{const gm=new THREE.BufferGeometry();gm.setAttribute('position',new THREE.Float32BufferAttribute(P,3));if(UV)gm.setAttribute('uv',new THREE.Float32BufferAttribute(UV,2));gm.setIndex(I);gm.computeVertexNormals();const me=new THREE.Mesh(gm,m);me.renderOrder=ro||2;G.add(me);};
    if(bp.length)mk2(bp,bi,new THREE.MeshBasicMaterial({color:0x2563eb,transparent:true,opacity:0.62,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),1);
    mk2(p,ix,mats.mark,2,pUv);if(ep.length)mk2(ep,ei,mats.edge,2,eUv);
    map._paLayout=paLayout;
  }

  // Lighting helpers
  const hemi=new THREE.HemisphereLight(0x3a4a7a,0x101018,.55),dir=new THREE.DirectionalLight(0x8fa4ff,.35);dir.position.set(-400,800,300);G.add(hemi);G.add(dir);
  function setNight(f){
    const e=map.env,N=e.night,D=e.day,lerp=(a,b)=>a+(b-a)*f,col=(a,b)=>new THREE.Color(a).lerp(new THREE.Color(b),f);
    mats.lamp.color.setHex(f>.5?0xffe0a3:0x4b525c);if(f>.5)mats.lamp.color.multiplyScalar(2.15);mats.tun.color.setHex(0xffd28a).multiplyScalar(1.95);const rEnv=0.26+0.68*f;mats.road.envMapIntensity=rEnv;mats.road2L.envMapIntensity=rEnv;mats.pa.envMapIntensity=rEnv*0.95;
    if(G.userData.lampPoolMat)G.userData.lampPoolMat.opacity=f>.5?0.95:0.0;
    hemi.color.copy(col(D.hemi[0],N.hemi[0]));hemi.groundColor.copy(col(D.hemi[1],N.hemi[1]));hemi.intensity=lerp(D.hemi[2],N.hemi[2]);
    dir.color.copy(col(D.sun[0],N.moon[0]));dir.intensity=lerp(D.sun[1],N.moon[1]);
    glowMats.forEach(g=>g[0].emissiveIntensity=g[1]*(0.15+0.85*f));
    signMats.forEach(sm=>sm.emissiveIntensity=0.04+0.18*f);
    return {sky:col(D.sky,N.sky),fog:col(D.fog,N.fog),near:lerp(D.fogNear,N.fogNear),far:lerp(D.fogFar,N.fogFar)};
  }

  // Surface query
  const CELL=40,hash=new Map(),key=(i,j)=>i*100003+j;
  Object.keys(nodes).forEach(id=>nodes[id].forEach((p,i)=>{const k=key(Math.floor(p.x/CELL),Math.floor(p.z/CELL));let a=hash.get(k);if(!a)hash.set(k,a=[]);a.push([id,i]);}));
  function query(x,z,hint,yCar){
    let best=null,bs=1e18;
    // Fast-path: check local window around hint.i on walled non-junction road stretches (avoids 240Hz spatial hash scans)
    if(hint&&hint.seg&&nodes[hint.seg]){
const hNd=nodes[hint.seg],hLen=hNd.length,hClosed=(hint.seg==='main'||hint.seg==='main_in'||hint.seg==='oval_pa');
for(let off=-6;off<=6;off++){
  const k=hClosed?((hint.i+off+hLen)%hLen):Math.max(0,Math.min(hLen-1,hint.i+off));
  const p=hNd[k];
  if(!p.wallL||!p.wallR)continue;
  const dx=x-p.x,dz=z-p.z,fw=dx*p.tx+dz*p.tz;
  if(Math.abs(fw)>2.2)continue;
  const lat=dx*p.nx+dz*p.nz;
  if(Math.abs(lat)>p.w*0.5+4.8)continue;
  if(yCar!==undefined&&Math.abs(Y(p,lat)-yCar)>3.0)continue;
  const sc=fw*fw*0.1;
  if(sc<bs){bs=sc;best={seg:hint.seg,i:k,p,lat,fw};}
}
if(best){
  const p=best.p,nd=nodes[best.seg],n=nd.length,q=nd[(best.i+1)%n];
  const half=p.w*0.5,wallOn=best.lat<0?p.wallL:p.wallR;
  return {seg:best.seg,i:best.i,lat:best.lat,w:p.w,half,y:Y(p,best.lat),yc:p.y,bank:Math.atan(p.e),slope:(q.y-p.y)/2,kap:p.kap,inTunnel:!!p.tun,tx:p.tx,tz:p.tz,nx:p.nx,nz:p.nz,wallOn,dist:p.dist,
    clampLat:wallOn?half+1.5:Infinity,onRoad:Math.abs(best.lat)<=half};
}
    }
    const cx=Math.floor(x/CELL),cz=Math.floor(z/CELL),R=1;
    for(let i=-R;i<=R;i++)for(let j=-R;j<=R;j++){const a=hash.get(key(cx+i,cz+j));if(!a)continue;
for(const [id,k] of a){const p=nodes[id][k],dx=x-p.x,dz=z-p.z,d2=dx*dx+dz*dz;if(d2>100*100)continue;
  const lat=dx*p.nx+dz*p.nz,fw=dx*p.tx+dz*p.tz;if(Math.abs(fw)>2.6)continue;
  const over=Math.max(Math.abs(lat)-p.w/2,0);let sc=over*over*4+fw*fw*0.1;
  if(yCar!==undefined){const dy=Math.abs(Y(p,lat)-yCar);sc+=(dy>3.2?(350+dy*12):dy*0.8);}
  const bothWalls=!!(p.wallL&&p.wallR);
  if(p.w<5.0)sc+=(5.0-p.w)*18.0;
  if(hint&&hint.seg===id&&Math.abs(lat)<=p.w*0.5+4.8)sc-=((bothWalls&&p.w>=6.0)?250.0:6.5);
  if(sc<bs){bs=sc;best={seg:id,i:k,p,lat,fw};}}}
    if(!best)return null;const p=best.p,nd=nodes[best.seg],n=nd.length,q=nd[(best.i+1)%n];
    const half=p.w/2,wallOn=best.lat<0?p.wallL:p.wallR;
    return {seg:best.seg,i:best.i,lat:best.lat,w:p.w,half,y:Y(p,best.lat),yc:p.y,bank:Math.atan(p.e),slope:(q.y-p.y)/2,kap:p.kap,inTunnel:!!p.tun,tx:p.tx,tz:p.tz,nx:p.nx,nz:p.nz,wallOn,dist:p.dist,
clampLat:wallOn?half+1.5:Infinity,onRoad:Math.abs(best.lat)<=half};
  }
  return {group:G,nodes,query,setNight,mats,map};
}
g.ShutoRoad={build};
})(typeof window!=='undefined'?window:globalThis);

