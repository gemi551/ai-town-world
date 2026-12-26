import { PALETTE } from './palette.js';
import { HEAD_ANCHORS } from './char_head.js';

const PI=Math.PI,H=PI/2,TAU=PI*2;
const M=(T,c,r=.84,m=.03,x)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m,...x});
const sph=(T,r,w=16,h=12)=>new T.SphereGeometry(r,w,h);
const cap=(T,r,h=.56)=>new T.SphereGeometry(r,20,14,0,TAU,0,PI*h);
const tor=(T,r,t,rs=8,ts=24,a=TAU)=>new T.TorusGeometry(r,t,rs,ts,a);
const cyl=(T,rt,rb,h,s=12,o,ts,tl)=>new T.CylinderGeometry(rt,rb,h,s,1,o,ts,tl);
const box=(T,x,y,z)=>new T.BoxGeometry(x,y,z);

function A(T,p,g,m,pos,rot,sc,name){
  const o=new T.Mesh(g,m);
  if(name)o.name=name;
  if(pos)o.position.set(pos[0],pos[1],pos[2]);
  if(rot)o.rotation.set(rot[0],rot[1],rot[2]);
  if(sc)o.scale.set(sc[0],sc[1],sc[2]);
  o.castShadow=o.receiveShadow=true;
  p.add(o);
  return o;
}

function buildChen(T,g,cy){
  const d=M(T,'#3a5a7a',.86),k=M(T,'#284159',.88),b=M(T,PALETTE.brass,.28,.82);
  const st=M(T,'#362d24',.78),ln=M(T,'#7eb2cc',.16,.2,{transparent:true,opacity:.76});
  A(T,g,cap(T,.228),d,[0,cy-.028,-.008],0,[1.03,.86,1.02],'chen_cap');
  A(T,g,tor(T,.214,.014),k,[0,cy-.018,-.005],[H,0,0],[1.03,1.02,1]);
  A(T,g,cyl(T,.175,.185,.018,16,false,-PI*.45,PI*.9),k,[0,cy-.016,.135],[.2,0,0],[1.05,1,.82],'chen_bill');
  A(T,g,sph(T,.022,10,8),k,[0,cy+.162,-.008],0,[1,.65,1]);
  A(T,g,tor(T,.224,.013),st,[0,cy+.032,-.005],[H-.24,0,0],[1.03,1.02,1]);
  for(const s of[-1,1]){
    A(T,g,tor(T,.044,.009,10,18),b,[s*.058,cy+.034,.214],[-.32,s*.24,0],0,'chen_goggle');
    A(T,g,new T.CircleGeometry(.04,16),ln,[s*.058,cy+.035,.218],[-.32,s*.24,0]);
  }
  A(T,g,cyl(T,.007,.007,.036,8),b,[0,cy+.038,.22],[0,0,H]);
}

function buildLin(T,g,cy){
  const s=M(T,'#c9ae72',.9,0,{side:T.DoubleSide}),r=M(T,'#9c8248',.92),b=M(T,'#3a2d22',.85);
  A(T,g,cap(T,.216,.5),M(T,'#9b968c',.9),[0,cy-.045,-.02],0,[1.02,.65,1]);
  A(T,g,new T.ConeGeometry(.45,.17,28,1,true),s,[0,cy+.095,0],0,0,'lin_straw_hat');
  A(T,g,tor(T,.448,.011,8,32),r,[0,cy+.012,0],[H,0,0]);
  A(T,g,tor(T,.27,.008,6,28),r,[0,cy+.08,0],[H,0,0]);
  A(T,g,sph(T,.028,10,8),r,[0,cy+.178,0],0,[1,.65,1]);
  A(T,g,cyl(T,.2,.212,.045,20),b,[0,cy+.006,0]);
  A(T,g,tor(T,.205,.008,6,20,PI),b,[0,cy-.115,.028],[PI,0,0],[.96,1.04,.9],'lin_chin_tie');
  A(T,g,sph(T,.018,8,8),b,[0,cy-.326,.05]);
}

function buildSu(T,g,cy){
  const h=M(T,'#4a3022',.8),co=M(T,'#c96f55',.82),cr=M(T,'#f2e2ce',.84);
  A(T,g,cap(T,.222,.64),h,[0,.01,-.015],0,[1.05,.96,1.02],'su_hair');
  A(T,g,sph(T,.112),h,[0,cy-.05,-.232],0,[1.06,.96,.94],'su_bun');
  A(T,g,tor(T,.072,.014,8,18),cr,[0,cy-.05,-.172]);
  A(T,g,tor(T,.212,.036,10,26),co,[0,cy-.02,-.01],[1.28,0,0],[1.06,.99,.85],'su_scarf');
  A(T,g,tor(T,.216,.011,8,26),cr,[0,cy-.016,-.008],[1.28,0,0],[1.06,.99,.85]);
  for(const a of[-.7,-.35,.35,.7])A(T,g,sph(T,.016,8,6),cr,[Math.sin(a)*.22,cy+.018,Math.cos(a)*.19-.01]);
  const k=new T.Group();
  k.name='su_knot';k.position.set(0,cy+.072,.145);
  A(T,k,sph(T,.032,10,8),cr);
  for(const s of[-1,1])A(T,k,sph(T,.048,10,8),co,[s*.05,.01,-.01],[.2,s*.35,s*.38],[1.3,.52,.55]);
  g.add(k);
}

function buildYe(T,g,cy){
  const h=M(T,'#3b2a20',.86),cm=M(T,'#486b54',.85),tr=M(T,'#d4c39a',.82);
  A(T,g,cap(T,.22,.6),h,[0,.01,-.005],0,[1.04,.94,1],'ye_hair');
  for(const t of[[0,-.012,.198,.72,0,0],[-.085,-.016,.184,.62,-.35,.32],[.09,-.014,.18,.65,.38,-.28],[-.17,-.04,.11,.45,-.8,.75],[.175,-.038,.1,.42,.82,-.78],[.02,.028,.192,.95,.12,-.15]]){
    A(T,g,new T.ConeGeometry(.042,.11,7),h,[t[0],cy+t[1],t[2]],[t[3],t[4],t[5]],[.85,1,.65]);
  }
  const c=new T.Group();
  c.name='ye_back_cap';c.position.set(0,cy-.008,-.022);c.rotation.set(-.34,0,.09);
  A(T,c,cap(T,.226,.55),cm,0,0,[1.03,.84,1.03]);
  A(T,c,tor(T,.214,.013,8,22),tr,[0,.006,0],[H,0,0],[1.03,1.02,1]);
  A(T,c,cyl(T,.165,.175,.016,14,false,PI*.55,PI*.9),cm,[0,-.008,-.145],[-.15,0,0],[1.04,1,.85],'ye_bill');
  A(T,c,sph(T,.022,10,8),tr,[0,.19,0],0,[1,.65,1]);
  g.add(c);
}

function buildZhou(T,g,cy){
  const cl=M(T,'#3d4259',.84),br=M(T,PALETTE.brass,.25,.86);
  const gl=M(T,'#e8f1f5',.1,.1,{transparent:true,opacity:.22});
  const ey=HEAD_ANCHORS.eyesY,fz=HEAD_ANCHORS.frontZ+.02;
  A(T,g,cap(T,.216,.58),M(T,'#2a221d',.82),[0,.008,-.012],0,[1.03,.92,1]);
  A(T,g,cyl(T,.214,.218,.036,22),M(T,'#dcd6c8',.85),[0,cy-.016,-.006],0,[1.02,1,1]);
  A(T,g,box(T,.35,.155,.34),cl,[0,cy+.072,-.01],0,0,'zhou_scholar_cap');
  A(T,g,box(T,.39,.024,.38),cl,[0,cy+.152,-.01]);
  for(const s of[-1,1]){
    A(T,g,box(T,.034,.15,.012),cl,[s*.052,cy-.078,-.185],[.18,0,s*-.08]);
    A(T,g,tor(T,.043,.0055,8,22),br,[s*.068,ey,fz],0,0,'zhou_spectacle');
    A(T,g,new T.CircleGeometry(.04,18),gl,[s*.068,ey,fz]);
    A(T,g,cyl(T,.004,.004,.24,6),br,[s*.156,ey+.005,.095],[H,0,s*.44]);
  }
  A(T,g,cyl(T,.0045,.0045,.052,6),br,[0,ey+.008,fz+.002],[0,0,H]);
}

const B={c_chen:buildChen,c_lin:buildLin,c_su:buildSu,c_ye:buildYe,c_zhou:buildZhou};

export function buildCharHeadgear(THREE,residentId){
  const g=new THREE.Group();
  g.name=`char_headgear_${residentId||'default'}`;
  if(B[residentId])B[residentId](THREE,g,HEAD_ANCHORS.crownY);
  else A(THREE,g,cap(THREE,.22,.6),M(THREE,'#3d2e24',.86),[0,.01,-.008],0,[1.04,.94,1]);
  const geos=new Set(),mats=new Set();
  g.traverse(o=>{
    if(o.geometry)geos.add(o.geometry);
    if(Array.isArray(o.material))o.material.forEach(m=>{if(m)mats.add(m);});
    else if(o.material)mats.add(o.material);
  });
  let disposed=false;
  const dispose=()=>{
    if(disposed)return;
    disposed=true;
    for(const geo of geos)geo.dispose?.();
    for(const mat of mats)mat.dispose?.();
  };
  g.dispose=dispose;
  g.userData={...(g.userData||{}),dispose};
  return g;
}
