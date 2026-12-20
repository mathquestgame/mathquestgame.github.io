// Dresses the bare CC0 mannequin: shapes and paints clothing into the body mesh, then fixes armor,
// hoods, cloaks and horns to its bones. Sizes are metres in the rest pose (arms out, facing +z).
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const C=c=>new THREE.Color(c);
let info=null;// per-mesh vertex facts, read once
function read(md){info={};md.updateMatrixWorld(true);const v=new THREE.Vector3();
 md.traverse(m=>{if(!m.isSkinnedMesh)return;const p=m.geometry.attributes.position,si=m.geometry.attributes.skinIndex,sw=m.geometry.attributes.skinWeight,n=p.count,b=[],w=new Float32Array(n*3);let l0=1e9,l1=-1e9,w0=1e9,w1=-1e9;
  for(let i=0;i<n;i++){let k=0;for(let j=1;j<4;j++)if(sw.getComponent(i,j)>sw.getComponent(i,k))k=j;b.push(m.skeleton.bones[si.getComponent(i,k)].name);m.getVertexPosition(i,v);m.localToWorld(v);v.toArray(w,i*3);const x=p.getX(i);if(x<l0)l0=x;if(x>l1)l1=x;if(v.x<w0)w0=v.x;if(v.x>w1)w1=v.x}
  info[m.name]={b,w,k:(l1-l0)/(w1-w0)}})}
const part=n=>/Head/.test(n)?'head':/neck/.test(n)?'neck':/spine|clavicle|pelvis/.test(n)?'torso':/upperarm/.test(n)?'arm':/lowerarm/.test(n)?'fore':/thigh/.test(n)?'thigh':/calf/.test(n)?'calf':/foot|ball/.test(n)?'boot':'hand';
const noise=(x,y,z)=>Math.sin(x*31+y*17)*Math.sin(y*29-z*23)*Math.sin(z*37+x*13);
const shaped=new Map();
// pal: colour per part; fat: metres added per part; rough: surface lumpiness
function shape(m,key,pal,fat,rough){const id=key+m.name;if(shaped.has(id))return shaped.get(id);const I=info[m.name],g=m.geometry.clone(),p=g.attributes.position,nr=g.attributes.normal,n=p.count,P=new Float32Array(n*3),col=new Float32Array(n*3),c=new THREE.Color();
 for(let i=0;i<n;i++){let q=part(I.b[i]);const x=I.w[i*3],y=I.w[i*3+1],z=I.w[i*3+2];if(q==='calf'&&y<.42)q='boot';if(q==='fore'&&Math.abs(x)>.6)q='cuff';if(q==='thigh'&&y>.78)q='torso';
  const z0=noise(x,y,z),f=((fat[q]??fat.all??0)+z0*rough)*I.k;P[i*3]=p.getX(i)+nr.getX(i)*f;P[i*3+1]=p.getY(i)+nr.getY(i)*f;P[i*3+2]=p.getZ(i)+nr.getZ(i)*f;
  c.set(pal[q]??pal.torso);const s=1+z0*.22+(q==='torso'&&y<1.05?-.12:0);col[i*3]=c.r*s;col[i*3+1]=c.g*s;col[i*3+2]=c.b*s}
 g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('color',new THREE.BufferAttribute(col,3));shaped.set(id,g);return g}

const std=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.6,...o});
const cloth=c=>std(c,{roughness:.95,side:THREE.DoubleSide}),metal=c=>std(c,{metalness:.9,roughness:.34,side:THREE.DoubleSide}),leather=c=>std(c,{roughness:.7});
const mesh=(g,m,x=0,y=0,z=0)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);return o};
function fix(md,bone,o){const b=md.getObjectByName(bone);if(!b)return;md.add(o);o.updateMatrixWorld(true);b.attach(o);o.traverse(x=>{if(x.isMesh){x.castShadow=x.receiveShadow=true;x.frustumCulled=false}});return o}
const both=f=>{f(1,'l');f(-1,'r')};
const Y=.13;// the head's centre sits this far above its bone

function cape(md,c,{len=1.02,ragged=0,w0=.2,w1=.36}={}){const nx=18,ny=14,g=new THREE.PlaneGeometry(1,1,nx,ny),p=g.attributes.position;
 for(let i=0;i<p.count;i++){const u=p.getX(i)*2,v=.5-p.getY(i),w=w0+(w1-w0)*v,fold=Math.sin(u*9)*.022*(.25+v);const drop=ragged?v*(1-ragged*.28*Math.abs(Math.sin(u*7.3+1)*Math.cos(u*3.1))):v;p.setXYZ(i,u*w,-drop*len,-.03-.09*v-.07*(1-u*u)*(1-v*.5)+fold+(1-v)*Math.abs(u)*.07)}
 g.computeVertexNormals();const pivot=new THREE.Group();pivot.position.set(0,1.49,-.075);const m=mesh(g,cloth(c));pivot.add(m);fix(md,'spine_03',pivot);return m}
function hood(md,c){const m=cloth(c),s=new THREE.SphereGeometry(.172,24,18,Math.PI/2+.72,Math.PI*2-1.44,0,Math.PI*.8),p=s.attributes.position;for(let i=0;i<p.count;i++){const z=p.getZ(i),y=p.getY(i);if(z<0)p.setZ(i,z*(1.12+Math.max(0,y)*1.6));p.setY(i,y*1.14)}s.computeVertexNormals();
 fix(md,'Head',mesh(s,m,0,1.575+Y-.005,.012));mantle(md,m)}
function mantle(md,m){const pts=[[.095,.05],[.125,0],[.2,-.045],[.265,-.12],[.285,-.2]].map(([x,y])=>new THREE.Vector2(x,y));const o=mesh(new THREE.LatheGeometry(pts,28),m,0,1.535,-.02);o.scale.z=.68;fix(md,'spine_03',o)}
function skirt(md,c,hem,r){const g=new THREE.CylinderGeometry(.165,r,1.03-hem,36,8,true),p=g.attributes.position,h=1.03-hem;for(let i=0;i<p.count;i++){const a=Math.atan2(p.getZ(i),p.getX(i)),v=.5-p.getY(i)/h,k=1+Math.sin(a*11)*.06*v;p.setX(i,p.getX(i)*k);p.setZ(i,p.getZ(i)*k*.82)}g.computeVertexNormals();fix(md,'pelvis',mesh(g,cloth(c),0,hem+h/2,-.02))}
function belt(md,c,bk){const g=new THREE.Group(),t=mesh(new THREE.CylinderGeometry(.172,.176,.055,32,1,true),std(c,{roughness:.65,side:THREE.DoubleSide}));t.scale.z=.82;g.add(t,mesh(new THREE.BoxGeometry(.065,.06,.02),metal(bk),0,0,.145),mesh(new THREE.BoxGeometry(.07,.09,.05),leather(c),.13,-.04,.09));g.position.set(0,1.03,-.015);fix(md,'pelvis',g)}
function armor(md,c,trim){const m=metal(c),t=metal(trim);
 both((s,n)=>{const a=new THREE.Group();for(let k=0;k<3;k++){const o=mesh(new THREE.SphereGeometry(.112-.012*k,20,10,0,Math.PI*2,0,Math.PI*.46),k?m:t,s*(.045*k),-.012*k,0);o.rotation.z=-s*(.35+.22*k);a.add(o)}a.position.set(s*.205,1.445,-.065);fix(md,'upperarm_'+n,a);
  const v=mesh(new THREE.CylinderGeometry(.05,.064,.19,18,1,true),m,s*.63,1.44,-.07);v.rotation.z=s*Math.PI/2;fix(md,'lowerarm_'+n,v);
  fix(md,'calf_'+n,mesh(new THREE.CylinderGeometry(.078,.062,.3,18,1,true,-1.35,2.7),m,s*.09,.33,.012));const k=mesh(new THREE.SphereGeometry(.062,14,10),t,s*.09,.53,.035);k.scale.z=.7;fix(md,'calf_'+n,k)});
 const cp=[[.13,.15],[.165,.1],[.183,.02],[.172,-.08],[.15,-.17]].map(([x,y])=>new THREE.Vector2(x,y)),o=mesh(new THREE.LatheGeometry(cp,30),m,0,1.325,.0);o.scale.z=.8;fix(md,'spine_03',o);const rg=mesh(new THREE.BoxGeometry(.012,.26,.012),t,0,1.31,.147);fix(md,'spine_03',rg)}
function helm(md,c,trim){const m=metal(c),t=metal(trim),g=new THREE.Group();const d=mesh(new THREE.SphereGeometry(.137,26,16,0,Math.PI*2,0,Math.PI*.5),m);d.scale.set(.95,1.12,1.12);
 const low=mesh(new THREE.CylinderGeometry(.132,.115,.15,26,1,true,.62,Math.PI*2-1.24),m,0,-.072,0);low.scale.z=1.14;const brow=mesh(new THREE.CylinderGeometry(.138,.138,.022,28,1,true),t);brow.scale.z=1.14;
 const nose=mesh(new THREE.BoxGeometry(.018,.1,.014),t,0,-.04,.152);const ridge=mesh(new THREE.TorusGeometry(.143,.008,6,24,Math.PI),t,0,0,0);ridge.rotation.y=Math.PI/2;ridge.scale.set(1.1,1.1,1);
 g.add(d,low,brow,nose,ridge);g.position.set(0,1.575+Y+.02,.012);fix(md,'Head',g)}
function face(md,beard,eye){const g=new THREE.Group(),w=std(0xe9e4da,{roughness:.3}),d=std(0x14100c,{roughness:.2});both(s=>{const e=mesh(new THREE.SphereGeometry(.0125,10,8),w,s*.036,0,.108);const i=mesh(new THREE.SphereGeometry(.0072,8,8),d,s*.036,0,.117);const b=mesh(new THREE.BoxGeometry(.036,.007,.01),std(beard||0x2a1c12,{roughness:1}),s*.037,.024,.112);b.rotation.z=-s*.12;g.add(e,i,b)});
 const n=mesh(new THREE.ConeGeometry(.014,.045,6),std(eye||0xa9795a,{roughness:.75}),0,-.018,.12);n.rotation.x=-.3;g.add(n);
 if(beard){const b=mesh(new THREE.SphereGeometry(.075,16,12),std(beard,{roughness:1}),0,-.098,.062);b.scale.set(.92,1.25,.62);g.add(b);const mo=mesh(new THREE.BoxGeometry(.07,.012,.02),std(beard,{roughness:1}),0,-.045,.115);g.add(mo)}
 g.position.set(0,1.575+Y,0);fix(md,'Head',g)}
function eyes(md,c){const m=new THREE.MeshBasicMaterial({color:c}),g=new THREE.Group();both(s=>{const e=mesh(new THREE.SphereGeometry(.016,10,8),m,s*.038,0,.112);e.scale.set(1.5,.6,.6);e.rotation.z=s*.35;g.add(e)});g.position.set(0,1.575+Y,0);fix(md,'Head',g)}
function horns(md,c,k=1,curl=1){const m=std(c,{roughness:.55});both(s=>{const cv=new THREE.CatmullRomCurve3([[.07,.06,.02],[.15*k,.13*k,0],[.19*k,.26*k,.03*curl],[.13*k,.37*k,.09*curl]].map(a=>new THREE.Vector3(a[0]*s,a[1],a[2])));const g=new THREE.TubeGeometry(cv,14,.028*k,8),p=g.attributes.position,ce=new THREE.Vector3();for(let i=0;i<=14;i++){cv.getPointAt(i/14,ce);const f=1-.93*i/14;for(let j=0;j<=8;j++){const q=i*9+j;p.setXYZ(q,ce.x+(p.getX(q)-ce.x)*f,ce.y+(p.getY(q)-ce.y)*f,ce.z+(p.getZ(q)-ce.z)*f)}}g.computeVertexNormals();fix(md,'Head',mesh(g,m,0,1.6+Y*.6,0))})}
function spikes(md,c,k=1){const m=std(c,{roughness:.6});const add=(b,x,y,z,r,h,rx,rz)=>{const o=mesh(new THREE.ConeGeometry(r*k,h*k,7),m,x,y,z);o.rotation.set(rx,0,rz);fix(md,b,o)};
 both((s,n)=>{add('upperarm_'+n,s*.2,1.55,-.07,.035,.2,0,-s*.25);add('upperarm_'+n,s*.28,1.53,-.08,.028,.15,0,-s*.4);add('lowerarm_'+n,s*.56,1.51,-.09,.022,.15,-.3,-s*.5);add('lowerarm_'+n,s*.65,1.5,-.09,.018,.11,-.3,-s*.5);add('calf_'+n,s*.09,.5,.09,.024,.13,1.1,0)});
 [[1.46,.17],[1.35,.2],[1.23,.17],[1.1,.13]].forEach(([y,h])=>add(y>1.25?'spine_03':'spine_01',0,y,-.17,.028,h,-1.9,0))}
function claws(md,c){const m=std(c,{roughness:.4});both((s,n)=>{for(let i=-1;i<2;i++){const o=mesh(new THREE.ConeGeometry(.011,.12,6),m,s*.96,1.43,-.07+i*.035);o.rotation.z=-s*Math.PI/2;fix(md,'hand_'+n,o)}})}

const SKIN=['#c99270','#8d5a3c','#e0b08c','#6b4330','#b57a54'];
/* look: {t:'hero'|'ally'|'npc'|'foe', ...} */
export function dress(c,look){const md=c.md,k=md.scale.x;md.scale.setScalar(1);md.updateMatrixWorld(true);if(!info)read(md);let pal,fat,rough=.004,key,cp=null;
 const body=(main,joint)=>md.traverse(m=>{if(m.isSkinnedMesh&&info[m.name]){const j=/_2$/.test(m.name);m.geometry=shape(m,key,pal,j?{...fat,all:(fat.all||0)*.8}:fat,rough);m.material=j&&joint?joint:main}});
 if(look.t==='hero'||look.t==='ally'){const al=look.t==='ally';key='kn'+look.cloth;pal={head:'#17141a',neck:'#2a2622',torso:look.cloth,arm:look.cloth,fore:'#3a2a1e',cuff:'#2e2118',hand:'#2e2118',thigh:'#2b2723',calf:'#2b2723',boot:'#2a1c13'};fat={head:-.004,torso:.016,arm:.018,fore:.014,cuff:.014,hand:.003,thigh:.018,calf:.014,boot:.018,neck:.01};
  const main=std(0xffffff,{vertexColors:true,roughness:.85});body(main);armor(md,look.armor,look.trim);helm(md,look.armor,look.trim);belt(md,0x3a2616,look.trim);skirt(md,look.cloth,.66,.235);cp=cape(md,look.cape,{len:1.0});if(al)eyes(md,0xb8f0cf)}
 else if(look.t==='npc'){const sk=SKIN[look.n%SKIN.length];key='np'+look.n+look.cloth;pal={head:sk,neck:sk,hand:sk,torso:look.cloth,arm:look.cloth,fore:look.cloth,cuff:look.trim,thigh:'#2b2723',calf:'#2b2723',boot:'#2a1c13'};fat={torso:.022,arm:.026,fore:.03,cuff:.034,thigh:.018,calf:.014,boot:.018};
  body(std(0xffffff,{vertexColors:true,roughness:.88}));face(md,look.beard,sk);belt(md,0x3a2616,look.trim);if(look.smith){skirt(md,0x4a3020,.5,.22);const hair=mesh(new THREE.SphereGeometry(.128,20,12,0,Math.PI*2,0,Math.PI*.46),std(look.beard,{roughness:1}),0,1.575+Y+.02,-.014);fix(md,'Head',hair)}else{hood(md,look.hood||look.cloth);skirt(md,look.cloth,.07,.31)}}
 else{const g=C(look.glow),v=look.v||0;key='fo'+look.glow+v+(look.big?1:0);const dk=C('#1b171b').lerp(g,.1),bn=v===2?'#4a4038':'#262026';pal={torso:dk,head:v===2?'#b9ab92':dk,hand:bn,fore:bn,cuff:bn,boot:bn,calf:dk};fat={all:.012,torso:look.big?.045:.02,arm:look.big?.045:.022,fore:look.big?.04:.018,thigh:.03,head:.004,hand:.006};rough=look.big?.02:.014;
  body(std(0xffffff,{vertexColors:true,roughness:.6,metalness:.1,emissive:g,emissiveIntensity:.025}),std(look.glow,{emissive:g,emissiveIntensity:look.big?1.5:1.1,roughness:.5}));eyes(md,g.clone().lerp(C('#fff'),.45));const bone=v===2?0xcabb9c:0x3a3230;
  if(v===0){const h=C('#100e14').lerp(g,.07);hood(md,h);cp=cape(md,h,{len:1.15,ragged:1,w1:.46});skirt(md,h,.3,.3);claws(md,bone)}else if(v===1){spikes(md,bone);horns(md,bone,.75,-1);claws(md,bone)}else if(v===2){horns(md,bone,1,1);spikes(md,bone,.8);cp=cape(md,'#1a1318',{len:.8,ragged:1.4})}
  else{horns(md,0x2c2624,1.35,1);spikes(md,0x2c2624,1.35);armor(md,0x2a2830,look.glow);cp=cape(md,C('#140d12').lerp(g,.06),{len:1.12,ragged:1.2,w1:.42});claws(md,0x2c2624)}}
 merge(md,cp);md.scale.setScalar(k);c.cape=cp;return c}
// fewer draw calls: pieces of one material on one bone become one mesh
function merge(md,cp){md.updateMatrixWorld(true);const inv=new THREE.Matrix4();md.traverse(b=>{if(!b.isBone)return;const by=new Map(),roots=b.children.filter(x=>!x.isBone&&!(cp&&cp.parent===x));if(!roots.length)return;inv.copy(b.matrixWorld).invert();
  for(const r of roots)r.traverse(m=>{if(!m.isMesh)return;const k=m.material.type+m.material.color.getHex()+m.material.roughness+(m.material.metalness||0)+m.material.side;if(!by.has(k))by.set(k,{mat:m.material,g:[]});by.get(k).g.push(m.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv,m.matrixWorld)))});
  roots.forEach(r=>b.remove(r));for(const{mat,g}of by.values()){const x=new THREE.Mesh(g.length>1?mergeGeometries(g):g[0],mat);x.castShadow=x.receiveShadow=true;x.frustumCulled=false;b.add(x)}})}
export function sway(c,speed,t,dt){if(!c.cape)return;const w=.08+Math.min(1.15,speed*.3)+Math.sin(t*2.1)*.03+Math.sin(t*9)*.035*Math.min(1,speed);c.cape.rotation.x+=(w-c.cape.rotation.x)*Math.min(1,dt*6)}
