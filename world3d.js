// Math Quest 3D world: three.js scene built from the game's area maps, with real-time action combat.
// Art: Quaternius Universal Animation Library (CC0), Poly Haven textures and sky (CC0).
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import * as FX from './fx.js?v=6';
import {dress,sway} from './gear.js?v=6';
import {initParty} from './party.js?v=6';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const TS=2;// metres per map tile
let G,box,R,scene,cam,sun,hemi,clock,base,clips,TX={},envMap,low=false;
let cur=null,hero=null,petS=null,ens=[],shots=[],parts=[],props=null;
let party=null,elite=null,PR=1,slowT=0,fastF=0;
let yaw=Math.PI,pitch=.4,dist=7.4,slow=1,cast=null,fight=null,running=false,lastRegen=0,dead=0,others=new Map();
const keys={},joy={x:0,y:0,id:null},ui={};
const W=(x,y,h=0)=>new THREE.Vector3(x*TS,h,y*TS);
const rnd=s=>{let a=s>>>0;return()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
const TH={
 hub:{fog:0xc9c8bc,near:34,far:150,env:.72,sun:0xffd9a4,sunI:4,hemi:1.05,dir:[16,17,12],base:'grass',wall:'forest',tint:0xa8b86c,dust:0x6a5738,path:0x9a8c78,tree:'oak',leaf:0xb4c088,ridge:0x4a5a5c,grass:[0x8fae4a,15],exp:1.15,grade:0xfff3e0,
  skyc:{top:0x2f6db4,hor:0xdfe0d4,cloud:.85,cc:0xfff0dc},mote:{c:0xffe9b0,n:160,s:.55,v:[.35,.05,.15],blink:.7,a:.7}},
 w0:{fog:0x1d3436,near:9,far:62,env:0.5,sun:0x9fd8e0,sunI:2.4,hemi:1.8,dir:[-12,18,-14],base:'forest',wall:'forest',tint:0x93a894,dust:0x2c3328,path:0x7f8a84,tree:'dead',leaf:0x7fb09a,bark:0x74706a,glow:0x58ffc4,ridge:0x0c1a1e,grass:[0x4f9a7c,12],exp:1.3,grade:0xe6fff4,bloom:.5,
  skyc:{top:0x071420,hor:0x2c5250,stars:.9,cloud:.45,cc:0x3a5a5c},mote:{c:0x9affc8,n:260,s:.95,v:[.12,.1,.1],blink:1,a:2.2}},
 w1:{grey:0.85,fog:0xe0b27c,near:24,far:120,env:1,sun:0xffc07a,sunI:3.6,hemi:1.8,dir:[18,12,-10],base:'rock',wall:'rock',tint:0xf0cc98,dust:0xb98a52,path:0xc2a47c,tree:'ruin',ridge:0x8a5238,grass:[0xe0b45c,2],exp:.95,grade:0xfff0d8,
  skyc:{top:0x4a7aa8,hor:0xf4c48a,cloud:.35,cc:0xffe0b8},mote:{c:0xffdca0,n:420,s:.6,v:[2.6,.1,.9],a:.55}},
 w2:{grey:0.9,fog:0xb9cbdf,near:14,far:85,env:0.9,sun:0xffe6cc,sunI:2.5,hemi:1.5,dir:[-16,13,12],base:'rock',wall:'rock',tint:0xeef4fb,dust:0xdfe8f2,path:0x9ba6b4,tree:'pine',leaf:0xb4d0c8,bark:0x80705f,snow:1,ridge:0x8ba2bc,grass:[0xb8c4b8,1],exp:.92,grade:0xeaf2ff,
  skyc:{top:0x5f86b4,hor:0xdfe6ee,cloud:1,cc:0xf4f7fb},mote:{c:0xffffff,n:900,s:.85,v:[.9,-1.5,.4],solid:1,a:.95}},
 w3:{grey:0.8,fog:0x2c2148,near:12,far:78,env:0.6,sun:0xb9a4ff,sunI:2.4,hemi:2,dir:[10,18,-16],base:'rock',wall:'rock',tint:0xa294d0,dust:0x3a2f58,path:0x8a80a4,tree:'crystal',leaf:0xd06cf0,bark:0x75668c,glow:0xd070ff,ridge:0x140e28,grass:[0x9a6ce0,3],exp:1.12,grade:0xf2e8ff,bloom:.55,
  skyc:{top:0x0b0720,hor:0x5a3a86,stars:1.3,cloud:.6,cc:0x6a4aa0},mote:{c:0xc89aff,n:320,s:.85,v:[.05,.45,.05],blink:.8,a:2}},
 w4:{grey:0.3,fog:0x1a0e10,near:10,far:58,env:0.5,sun:0xff9a6a,sunI:1.8,hemi:1.9,dir:[-8,20,10],base:'cobble',wall:'rock',tint:0x8c8294,dust:0x3a2a2c,path:0xa08a88,tree:'wall',glow:0xff8a40,ridge:0x100808,exp:1.2,grade:0xffeade,bloom:.5,
  skyc:{top:0x060307,hor:0x2e0f0c,stars:.4,cloud:.8,cc:0x2a100c},mote:{c:0xff8a3a,n:380,s:.6,v:[.2,.9,.1],blink:.7,a:3}}};

/* ---------- loading ---------- */
export async function init(api,container){G=api;box=container;low=G.S.gfx==='low'||G.S.gfx==='auto'&&(matchMedia('(pointer:coarse)').matches||(navigator.hardwareConcurrency||8)<=4||(navigator.deviceMemory||8)<=4);
 R=new THREE.WebGLRenderer({antialias:!low,powerPreference:'high-performance'});R.setPixelRatio(PR=Math.min(devicePixelRatio,low?1.25:1.5));R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.05;
 R.domElement.id='cv3';R.domElement.setAttribute('aria-label','The 3D game world');box.prepend(R.domElement);
 scene=new THREE.Scene();cam=new THREE.PerspectiveCamera(55,1,.1,400);clock=new THREE.Clock();
 hemi=new THREE.HemisphereLight(0xdde8ff,0x3a3020,.5);scene.add(hemi);
 sun=new THREE.DirectionalLight(0xffffff,3);sun.castShadow=true;sun.shadow.autoUpdate=false;sun.shadow.radius=3;sun.shadow.mapSize.set(low?1024:2048,low?1024:2048);const sc=sun.shadow.camera;sc.left=sc.bottom=-22;sc.right=sc.top=22;sc.near=1;sc.far=90;sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;scene.add(sun,sun.target);
 const tl=new THREE.TextureLoader(),T=(n,col)=>new Promise(r=>tl.load(`assets/tex/${n}.jpg`,t=>{t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=low?2:8;if(col)t.colorSpace=THREE.SRGBColorSpace;r(t)}));
 const gl=new GLTFLoader();gl.setMeshoptDecoder(MeshoptDecoder);
 const [g,...tx]=await Promise.all([gl.loadAsync('assets/models/hero.glb'),...['grass','forest','cobble','rock'].flatMap(n=>[T(n+'_col',1),T(n+'_nor')]),new HDRLoader().loadAsync('assets/tex/sky.hdr').then(h=>{h.mapping=THREE.EquirectangularReflectionMapping;TX.hdr=h})]);
 ['grass','forest','cobble','rock'].forEach((n,i)=>{TX[n]=tx[i*2];TX[n+'N']=tx[i*2+1]});
 const pm=new THREE.PMREMGenerator(R);envMap=pm.fromEquirectangular(TX.hdr).texture;
 base=g.scene;clips=Object.fromEntries(g.animations.map(a=>[a.name,a]));
 const bb=new THREE.Box3().setFromObject(base);base.userData.k=1.8/(bb.max.y-bb.min.y);
 FX.opt.a2c=!low;FX.opt.low=low;pool=FX.lightPool(scene,low?3:6);PP=FX.post(R,scene,cam,low);buildUI();bindInput();new ResizeObserver(()=>size()).observe(box);party=initParty(G,{addOther,moveOther,dropOther,self,eliteState,netElite,netHit,netKill,say},box);new ResizeObserver(size).observe(box);size();
 return{party,show,hide,fight:startFight,active:()=>running,addOther,moveOther,dropOther,others:()=>others};}

const size=()=>{const w=box.clientWidth,h=box.clientHeight;if(!w||!h)return;R.setSize(w,h,false);if(PP)PP.size(w,h,PR);cam.aspect=w/h;cam.updateProjectionMatrix()};

/* ---------- characters ---------- */
const mat=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.6,...o});
function rig(main,joint,opt={}){const md=SkeletonUtils.clone(base);md.scale.setScalar(base.userData.k*(opt.s||1));const o=new THREE.Group();o.add(md);
 o.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false;const ms=(Array.isArray(m.material)?m.material:[m.material]).map(x=>x.name==='M_Joints'?joint:main);m.material=ms.length>1?ms:ms[0]}});
 const mx=new THREE.AnimationMixer(md),acts={};for(const n in clips)acts[n]=mx.clipAction(clips[n]);
 const c={o,md,mx,acts,cur:null,lock:0,bone:n=>md.getObjectByName(n)};c.play=(n,{once=false,fade=.18,ts=1}={})=>{const a=acts[n];if(!a)return;if(c.cur===a&&!once)return;a.reset();a.timeScale=ts;a.setLoop(once?THREE.LoopOnce:THREE.LoopRepeat);a.clampWhenFinished=once;if(c.cur&&c.cur!==a)c.cur.crossFadeTo(a,fade,false);a.play();c.cur=a;c.curN=n};if(opt.look)dress(c,opt.look);if(!opt.look||opt.look.t!=='hero')FX.fadeChar(o);return c}
function sword(){const g=new THREE.Group(),m=mat(0xd8dde6,{metalness:1,roughness:.25,envMapIntensity:1.4});
 const blade=new THREE.Mesh(new THREE.BoxGeometry(.05,.95,.014),m);blade.position.y=.62;const tip=new THREE.Mesh(new THREE.ConeGeometry(.036,.12,4),m);tip.position.y=1.15;tip.rotation.y=Math.PI/4;tip.scale.z=.3;
 const guard=new THREE.Mesh(new THREE.BoxGeometry(.24,.04,.05),mat(0xb88a3a,{metalness:1,roughness:.35}));guard.position.y=.13;
 const grip=new THREE.Mesh(new THREE.CylinderGeometry(.022,.022,.2,8),mat(0x2a1a12));
 g.add(blade,tip,guard,grip);g.traverse(x=>x.castShadow=true);return g}
const labels=[],lv=new THREE.Vector3();
function label(txt,col='#f2e6c8',size=64){const c=document.createElement('canvas'),x=c.getContext('2d');x.font=`700 ${size}px Cinzel, Georgia, serif`;const w=Math.ceil(x.measureText(txt).width)+24;c.width=w;c.height=size*1.4;x.font=`700 ${size}px Cinzel, Georgia, serif`;x.textAlign='center';x.textBaseline='middle';x.lineWidth=size/7;x.strokeStyle='rgba(0,0,0,.85)';x.strokeText(txt,w/2,c.height/2);x.fillStyle=col;x.fillText(txt,w/2,c.height/2);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthWrite:false,transparent:true}));s.scale.set(w/c.height*.42,.42,1);s.renderOrder=5;labels.push(s);return s}
function marker(ch){const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.fillStyle='#ffd25a';x.strokeStyle='#4a2c00';x.lineWidth=10;x.beginPath();x.arc(64,64,50,0,7);x.fill();x.stroke();x.fillStyle='#3a2400';x.font='900 80px Georgia';x.textAlign='center';x.textBaseline='middle';x.fillText(ch,64,70);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthTest:false,transparent:true}));s.scale.setScalar(.55);s.renderOrder=9;return s}
const svgTex=(svg,vb)=>{const t=new THREE.Texture();const im=new Image();im.onload=()=>{t.image=im;t.needsUpdate=true};im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(' ')}" width="256" height="${Math.round(256*vb[3]/vb[2])}">${svg}</svg>`);t.colorSpace=THREE.SRGBColorSpace;return t};

/* ---------- area building ---------- */
function noiseRock(r,seed,det=low?2:5){const g=new THREE.IcosahedronGeometry(1,det),p=g.attributes.position,uv=g.attributes.uv,nr=g.attributes.normal,v=new THREE.Vector3(),f=rnd(seed),o=[f()*9,f()*9,f()*9],cut=[0,1,2,3,4,5,6].map(()=>[new THREE.Vector3(f()-.5,(f()-.35)*.8,f()-.5).normalize(),.62+f()*.22]);
 for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).normalize();let k=1+.16*Math.sin(v.x*2.1+o[0])*Math.sin(v.y*2.6+o[1])*Math.sin(v.z*1.9+o[2]);for(const[n,d]of cut){const c=v.dot(n);if(c*k>d)k+=(d/c-k)*.85}k+=.025*Math.sin(v.x*9+o[1])*Math.sin(v.y*11+o[2])*Math.sin(v.z*8+o[0])+.012*Math.sin(v.x*23+v.y*19)*Math.sin(v.z*27);v.multiplyScalar(k);p.setXYZ(i,v.x*r,v.y*.8*r,v.z*r)}
 // smooth normals shared by position, and box-mapped texture per face
 const acc=new Map(),key=i=>Math.round(p.getX(i)*2e3)+','+Math.round(p.getY(i)*2e3)+','+Math.round(p.getZ(i)*2e3),a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
 for(let i=0;i<p.count;i+=3){a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1).sub(a);c.fromBufferAttribute(p,i+2).sub(a);b.cross(c);const x=Math.abs(b.x),y=Math.abs(b.y),z=Math.abs(b.z);for(let j=i;j<i+3;j++){const k=key(j),t=acc.get(k);t?t.add(b):acc.set(k,b.clone());const X=p.getX(j)/r*.45,Y=p.getY(j)/r*.45,Z=p.getZ(j)/r*.45;y>=x&&y>=z?uv.setXY(j,X,Z):x>=z?uv.setXY(j,Z,Y):uv.setXY(j,X,Y)}}
 for(let i=0;i<p.count;i++){a.copy(acc.get(key(i))).normalize();nr.setXYZ(i,a.x,a.y,a.z)}return g}
function blobGeo(seed,n=4){const f=rnd(seed),parts=[];for(let i=0;i<n;i++){const g=noiseRock(.9+f()*.6,seed*7+i);g.translate((f()-.5)*1.6,(f()-.2)*1.1,(f()-.5)*1.6);parts.push(g)}return mergeGeometries(parts)}
const cvTex=(w,hh,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=hh;draw(c.getContext('2d'),w,hh);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t};
function inst(geo,m,list){const im=new THREE.InstancedMesh(geo,m,Math.max(1,list.length));im.count=list.length;im.castShadow=true;im.receiveShadow=true;list.forEach((mx,i)=>im.setMatrixAt(i,mx));return im}
const M4=(x,y,z,s,ry=0,sy=s)=>new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,ry,0)),new THREE.Vector3(s,sy,s));

const live=[];let calm=0;
let ridge=null,dome=null,mote=null,pool=null,PP=null,shake=0;
const SUN=new THREE.Vector3(14,26,10);
function buildArea(A){if(props){scene.remove(props);props.traverse(o=>{if(o.geometry)o.geometry.dispose()})}props=new THREE.Group();scene.add(props);
 live.length=0;calm=performance.now()+6000;const th=TH[A.id]||TH.hub,f=rnd(911+(A.wi+2)*31),g=A.g,Wd=A.w,Hd=A.h,at=(x,y)=>x<0||y<0||x>=Wd||y>=Hd?'#':g[y][x];
 SUN.set(...th.dir).normalize().multiplyScalar(34);scene.environment=envMap;scene.environmentIntensity=th.env;scene.fog=new THREE.Fog(th.fog,th.near,th.far);scene.background=new THREE.Color(th.fog);
 for(const o of[ridge,dome,mote])if(o)scene.remove(o);dome=FX.sky({...th.skyc,dir:SUN,sun:th.sun});scene.add(dome);ridge=null;{ridge=FX.ridges(31+A.wi*7,Wd/2*TS,Hd/2*TS,th.fog,th.ridge);scene.add(ridge)}
 mote=FX.motes(th.mote,low);scene.add(mote);
 sun.color.set(th.sun);sun.intensity=th.sunI;hemi.intensity=th.hemi;hemi.color.set(th.skyc.top).lerp(new THREE.Color(0xffffff),.45);hemi.groundColor.set(th.dust||0x3a3020);R.toneMappingExposure=th.exp||1;PP.look(th);
 // ground, rising into hills outside the map
 const PAD=9,gw=Wd+PAD*2,gh=Hd+PAD*2,geo=new THREE.PlaneGeometry(gw*TS,gh*TS,gw*2,gh*2);geo.rotateX(-Math.PI/2);geo.translate((Wd/2)*TS,0,(Hd/2)*TS);
 const hill=(x,z)=>{const e=Math.max(-x,x-Wd,-z,z-Hd);return A.id==='w4'||e<=0?0:e*.34*(1+.5*Math.sin(x*.5+z*.3))+Math.min(1,e)*.3*Math.sin(x*1.3)*Math.cos(z*1.1)};
 const p=geo.attributes.position,mask=new Float32Array(p.count*3);
 for(let i=0;i<p.count;i++){const x=p.getX(i)/TS,z=p.getZ(i)/TS;let path=0,wall=0,wet=0,n=0;for(const[dx,dz]of[[-.5,-.5],[0,-.5],[-.5,0],[0,0]]){const c=at(Math.floor(x+dx),Math.floor(z+dz));n++;if(c==='=')path++;if(c==='#')wall++;if(c==='~')wet++}
  mask[i*3]=path/n;mask[i*3+1]=wall/n;mask[i*3+2]=wet/n;const h=wall/n>.6?(.4+Math.sin(x*1.7)*Math.cos(z*1.3)*.35+f()*.15)*wall/n:0;p.setY(i,h-(wet/n)*.5+hill(x,z))}
 geo.setAttribute('mask',new THREE.BufferAttribute(mask,3));geo.computeVertexNormals();
 const gm=new THREE.Mesh(geo,FX.groundMat(TX,th));gm.receiveShadow=true;gm.renderOrder=5;props.add(gm);
 // water, with stone curbs
 const wl=[],curb=[];for(let y=0;y<Hd;y++)for(let x=0;x<Wd;x++)if(at(x,y)==='~'){wl.push(M4((x+.5)*TS,-.08,(y+.5)*TS,1));for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]])if(at(x+dx,y+dy)!=='~')curb.push(M4((x+.5+dx*.5)*TS,.12,(y+.5+dy*.5)*TS,1,dx?Math.PI/2:0))}
 let wat=null;if(wl.length){const wg=new THREE.PlaneGeometry(TS,TS);wg.rotateX(-Math.PI/2);wat=A.id==='w4'?FX.water(0xff6a30,0x3a0a06):A.id==='w2'?FX.water(0xc4dcf0,0x16364a):A.id==='hub'?FX.water(0x9fc4dc,0x0e3440):FX.water(th.skyc.hor,0x0a1c22);const wi=inst(wg,wat,wl);wi.castShadow=wi.receiveShadow=false;props.add(wi);
  if(A.id==='hub'){const cg=new THREE.BoxGeometry(TS+.4,.5,.42);props.add(inst(cg,FX.solid({map:TX.rock,normalMap:TX.rockN,color:0xc0bab0,roughness:.9},.85),curb));const s=FX.sigilStone(TX);s.position.set(14.5*TS,0,7*TS);props.add(s);s.traverse(o=>{if(o.userData.spin)live.push(o)})}
  else props.add(inst(noiseRock(1,61,2),FX.rockMat(TX,th),curb.flatMap(()=>[]).concat(wl.flatMap((m,i)=>[]),curb.map(m=>{const v=new THREE.Vector3().setFromMatrixPosition(m);return M4(v.x+(f()-.5)*.7,-.1,v.z+(f()-.5)*.7,.35+f()*.35,f()*6,.3+f()*.3)}))))}
 // walls: rocks, trees, ruins, crystals or masonry
 const wallTiles=[];for(let y=-PAD;y<Hd+PAD;y++)for(let x=-PAD;x<Wd+PAD;x++){if(at(x,y)!=='#')continue;const dirs=[[1,0],[-1,0],[0,1],[0,-1]].filter(([a,b])=>at(x+a,y+b)!=='#'),far=x<-2||y<-2||x>=Wd+2||y>=Hd+2;if(far&&f()<.62)continue;wallTiles.push({x,y,dirs,edge:dirs.length>0,far})}
 const rockM=FX.rockMat(TX,th),rocks=[0,1,2].map(i=>noiseRock(1,i*13+A.wi*5+20)),rl=[[],[],[]],tr=th.tree,K={};const put=(k,m)=>(K[k]||(K[k]=[])).push(m);
 for(const t of wallTiles){const cx=(t.x+.5)*TS,cz=(t.y+.5)*TS,hy=hill(t.x+.5,t.y+.5),r=f();
  if(tr==='wall'){put('block',M4(cx,t.edge?1.9:1.7,cz,1,0,t.edge?1.05:.95));if(t.edge){put('cap',M4(cx,3.95,cz,1));put('mer',M4(cx-.5,4.45,cz-.5,1));if((t.x+t.y)%9===0)put('tow',M4(cx,0,cz,1))}
   for(const[dx,dy]of t.dirs){const q=f(),px=cx+dx*1.01,pz=cz+dy*1.01,ry=Math.atan2(dx,dy);if(q<.1){const o=FX.torch(px,1.75,pz,ry);props.add(o)}else if(q<.17)put('ban',M4(cx+dx*1.1,2.15,cz+dy*1.1,1,ry));else if(q<.3)put('butt',M4(px,1.9,pz,1,ry))}continue}
  if(r<(tr==='oak'?.14:tr==='dead'?.28:.36)||!t.edge&&!t.far&&r<(tr==='oak'?.22:.5)){const k=Math.floor(f()*3);rl[k].push(new THREE.Matrix4().compose(new THREE.Vector3(cx+(f()-.5)*.8,.1+hy,cz+(f()-.5)*.8),new THREE.Quaternion().setFromEuler(new THREE.Euler(f()*.4,f()*6,f()*.3)),new THREE.Vector3(1.1+f()*.9,1+f()*1.2,1.1+f()*.9)));if(tr==='oak'&&f()<.6)put('bush',M4(cx+(f()-.5),hy,cz+(f()-.5),.8+f()*.5,f()*6));continue}
  const s=.85+f()*.55,ry=f()*6,ox=cx+(f()-.5)*.6,oz=cz+(f()-.5)*.6,v=Math.floor(f()*3);
  if(tr==='oak'){put('tree'+v,M4(ox,hy,oz,s*1.12,ry,s*1.15));if(t.edge&&f()<.4)put('bush',M4(ox+(f()-.5)*1.4,hy,oz+(f()-.5)*1.4,.6+f()*.5,f()*6))}
  else if(tr==='dead')put('tree'+v,M4(ox,hy,oz,s*1.15,ry,s*1.25));
  else if(tr==='pine')put('pine'+(v%2),M4(ox,hy,oz,s*1.15,ry,s*1.3));
  else if(tr==='ruin'){const q=f();if(q<.42)put('col',M4(ox,hy*.8,oz,s*1.05,ry));else if(q<.8)put('brk',M4(ox,hy*.8,oz,s*1.1,ry));else if(q<.9)put('arch',M4(ox,hy*.8,oz,s,ry));else{const m=M4(ox,.45+hy,oz,s,ry);m.multiply(new THREE.Matrix4().makeRotationZ(Math.PI/2));put('col',m)}}
  else if(tr==='crystal'){if(f()<.62)put('cry'+(v%2),M4(ox,hy,oz,s*(.8+f()*.7),ry,s*(.8+f()*1.1)));else put('tree'+v,M4(ox,hy,oz,s*1.05,ry,s*1.2))}}
 rl.forEach((l,i)=>l.length&&props.add(inst(rocks[i],rockM,l)));
 const add=(k,geo,m,o={})=>{const l=K[k];if(!l||!l.length)return;const im=inst(geo,m,l);if(o.tone){const c=new THREE.Color();l.forEach((_,i)=>{const b=.72+f()*.5;c.setRGB(b*(1+f()*o.tone),b,b*(1-f()*o.tone*.5));im.setColorAt(i,c)})}if(o.noShadow)im.castShadow=false;im.userData.max=o.max;props.add(im);return im};
 const bark=FX.solid({map:TX.rock,normalMap:TX.rockN,color:th.bark||0x8a6c54,roughness:1,envMapIntensity:.7},.9);
 if(tr==='oak'||tr==='dead'||tr==='crystal'){const bare=tr!=='oak',lm=FX.foliage({map:FX.leafTex(),color:th.leaf,vertexColors:true},{sway:.045,near:true});for(let v=0;v<3;v++){if(!K['tree'+v])continue;const t=FX.tree(11+v*7+A.wi,{bare,cards:low?8:15});add('tree'+v,t.wood,bark);add('tree'+v,t.leaf,lm,{tone:.25});
   if(v===0&&K.bush){const b=t.leaf.clone();b.computeBoundingBox();const q=b.boundingBox;b.translate(-(q.min.x+q.max.x)/2,-q.min.y-.9,-(q.min.z+q.max.z)/2);b.scale(.42,.36,.42);add('bush',b,FX.foliage({map:FX.leafTex(),color:th.leaf,vertexColors:true},{sway:.02}),{tone:.3})}}}
 if(tr==='pine')for(let v=0;v<2;v++){const t=FX.pine(5+v*3);add('pine'+v,t.wood,bark);add('pine'+v,t.leaf,FX.foliage({map:FX.needleTex(),color:th.leaf,vertexColors:true,alphaTest:.35},{sway:.02,near:true}),{tone:.08})}
 if(tr==='ruin'){const sm=FX.solid({map:TX.rock,normalMap:TX.rockN,color:0xf2cf9c,roughness:.95},.85);add('col',FX.column(3),sm);add('brk',FX.column(8,1),sm);add('arch',FX.arch(),sm)}
 if(tr==='crystal'){const cm=FX.solid({color:0xa47cff,vertexColors:true,emissive:0x5a24d8,emissiveIntensity:.32,roughness:.18,metalness:.25,envMapIntensity:3});add('cry0',FX.crystal(4),cm);add('cry1',FX.crystal(9),cm);(K.cry0||[]).forEach((m,i)=>{if(i%4===0){const v=new THREE.Vector3().setFromMatrixPosition(m),l=new THREE.PointLight(0x9a6cff,9,10,2);l.position.set(v.x,1.6,v.z);props.add(l)}})}
 if(tr==='wall'){const uv=(g,a,b)=>{const u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*a,u.getY(i)*b);return g},bm=new THREE.MeshStandardMaterial({map:TX.cobble,normalMap:TX.cobbleN,color:0x8b7f92,roughness:.95}),tm=FX.solid({map:TX.rock,normalMap:TX.rockN,color:0x8a8098,roughness:.9},.8);
  add('block',uv(new THREE.BoxGeometry(TS,3.7,TS),.9,1.65),bm);add('cap',new THREE.BoxGeometry(TS+.18,.28,TS+.18),tm);add('mer',new THREE.BoxGeometry(.8,.8,.8),tm);{const a=new THREE.CylinderGeometry(1.15,1.35,7.5,10);a.translate(0,3.75,0);const c=new THREE.ConeGeometry(1.6,3.2,10);c.translate(0,9.1,0);const d=new THREE.CylinderGeometry(1.5,1.2,.5,10);d.translate(0,7.4,0);add('tow',mergeGeometries([a,c,d]),tm)}const b=new THREE.BoxGeometry(.5,3.8,.44);add('butt',b,tm);const bn=new THREE.PlaneGeometry(1,2.1);add('ban',bn,FX.banner('#5a1420'))}
 // ground cover
 const tiles=[];for(let y=0;y<Hd;y++)for(let x=0;x<Wd;x++){const c=at(x,y);if(c==='.'||c==='*')tiles.push([x,y,c,[[1,0],[-1,0],[0,1],[0,-1]].some(([a,b])=>at(x+a,y+b)==='#')])}
 if(th.grass){const[col,n]=th.grass,gl=[],fl=[];for(const[x,y,c,e]of tiles){const k=Math.round(n*(low?.35:1)*(e?1.4:.65+f()*.7));for(let i=0;i<k;i++)gl.push(M4((x+f())*TS,0,(y+f())*TS,.5+f()*.45,f()*6,(e?.7:.45)+f()*.5));if(A.id==='hub'&&f()<(e?.5:.16))for(let i=0;i<3;i++)fl.push(M4((x+f())*TS,0,(y+f())*TS,.45+f()*.3,f()*6,.6+f()*.4))}
  K.gr=gl;K.fl=fl;add('gr',FX.grassGeo(),FX.foliage({map:FX.grassTex(),color:col},{sway:.06,tall:true}),{tone:.3,noShadow:true,max:low?24:60});const fi=add('fl',FX.grassGeo(),FX.foliage({map:FX.flowerTex(),color:0xb8b4ac},{sway:.05,tall:true}),{noShadow:true,max:low?30:60});if(fi){const C=[0xfff2d8,0xffd0e0,0xd8c0ff,0xffe08a].map(c=>new THREE.Color(c));fl.forEach((_,i)=>fi.setColorAt(i,C[Math.floor(i/3)%4]))}}
 {const pb=[];for(const[x,y,,e]of tiles)if(f()<(e?.7:.16))pb.push(M4((x+f())*TS,0,(y+f())*TS,.07+f()*.2,f()*6,.06+f()*.16));if(pb.length)props.add(inst(noiseRock(1,77,1),rockM,pb))}
 if(A.id==='w0'||A.id==='w3'){const[s,c]=FX.mushrooms(f),l=[];for(const[x,y,,e]of tiles)if(e&&f()<.2){const X=(x+.3+f()*.4)*TS,Z=(y+.3+f()*.4)*TS;l.push(M4(X,0,Z,.9+f()*.8,f()*6));if(l.length%3===0){const q=new THREE.PointLight(th.glow,7,7,2);q.position.set(X,.7,Z);props.add(q)}}K.mu=l;add('mu',s,new THREE.MeshStandardMaterial({color:0xcfd8c8,roughness:.8}));add('mu',c,new THREE.MeshStandardMaterial({color:th.glow,emissive:th.glow,emissiveIntensity:1.3,roughness:.5}))}
 for(let y=0;y<Hd;y++)for(let x=0;x<Wd;x++)if(at(x,y)==='H')props.add(FX.house(TX,(x+1.5)*TS,(y+1)*TS,f));
 if(A.id==='hub')for(const[x,z]of[[9.6,3.6],[19.4,3.6],[9.6,10.4],[19.4,10.4],[13.6,12],[15.4,10.6]])props.add(FX.lamp(x*TS,z*TS));
 if(A.id==='w1'||A.id==='w2'){let n=0;for(const[x,y,,e]of tiles)if(e&&f()<.05&&n++<16)props.add(FX.lamp((x+.5)*TS,(y+.5)*TS))}
 const tiles3=FX.tile(props,low?28:36);cur={A,th,id:A.id,ents:new Map(),wat,tiles:tiles3,lamps:props.children.filter(o=>o.userData.lamp),fr:0};for(const e of A.ents)buildEnt(e);
 ens.forEach(e=>scene.remove(e.c.o));ens=[];for(const r of A.roam)if(!r.dead)addRoamer(r);addElite(A);pool.adopt(scene);
 // open on the best view: the square in Haven, the road ahead elsewhere
 yaw=A.id==='hub'?.25:-.75;pitch=.36;H.face=A.id==='hub'?Math.PI:Math.PI/2}
// a bright arc that follows the blade
function slash(){const g=new THREE.RingGeometry(.75,1.55,28,1,-1.15,2.3);const c=new Float32Array(g.attributes.position.count*4),n=29;for(let i=0;i<c.length/4;i++){const t=(i%n)/(n-1),o=i>=n?1:0;c.set([1,1,1,(1-t)*(o?.75:.08)],i*4)}g.setAttribute('color',new THREE.BufferAttribute(c,4));g.rotateX(-Math.PI/2);const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:new THREE.Color(G.WPC[G.S.up.w]).multiplyScalar(1.6),vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}));const p=G.S.pos;m.position.copy(W(p.x,p.y,1.15));m.rotation.set(.22,H.face-Math.PI/2,0,'YXZ');scene.add(m);arcs.push({m,t:.26})}
let arcs=[];
function updateArcs(dt){for(const a of arcs){a.t-=dt;a.m.material.opacity=Math.max(0,a.t/.26);a.m.rotation.y-=dt*5;if(a.t<=0){scene.remove(a.m);a.m.geometry.dispose();a.m.material.dispose()}}arcs=arcs.filter(a=>a.t>0)}

const wardMat=c=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{c:{value:new THREE.Color(c)}},vertexShader:"varying float r;void main(){vec4 p=modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*normal);r=1.-abs(dot(n,normalize(-p.xyz)));gl_Position=projectionMatrix*p;}",fragmentShader:"uniform vec3 c;varying float r;void main(){gl_FragColor=vec4(c,.02+.4*pow(r,3.5));}"});
const NPCC={arch:[0x30284a,0xd4a24c],schol:[0x4a2a3a,0xc9a8ff],smith:[0x4a3424,0xc87533],carto:[0x24464e,0x9fd8c8],keeper:[0x5a4424,0xb8e070],lore:[0x2a2a30,0xe8c36a]};
function buildEnt(e){const grp=new THREE.Group(),p=W(e.x+.5,e.y+.5);grp.position.copy(p);const rec={e,g:grp};let lab=null;
 if(e.t==='npc'&&e.k!=='dummy'||e.t==='guard'||e.t==='boss'){
  if(e.t==='npc'){const[c1,c2]=NPCC[e.k]||NPCC.lore;const c=rig(mat(c1),mat(c2),{look:{t:'npc',cloth:'#'+c1.toString(16).padStart(6,'0'),trim:'#'+c2.toString(16).padStart(6,'0'),smith:e.k==='smith',beard:{arch:0xb8b0a4,smith:0x3a2214,keeper:0x6a4a2c}[e.k]||(e.k==='lore'&&e.wi%2?0x8a8278:0),n:e.k==='lore'?e.wi:({arch:0,schol:1,smith:2,carto:3,keeper:4}[e.k]||0)}});grp.add(c.o);c.play(e.k==='smith'?'Sword_Idle':'Idle_Talking_Loop');rec.c=c;
   const nm=e.k==='lore'?G.LORE[e.wi][0]:(G.ART[e.k]||{}).name||'';lab=label(nm);lab.position.y=2.25;grp.add(lab);rec.mk=marker('!');rec.mk.position.y=2.75;rec.mk.visible=false;grp.add(rec.mk);rec.mkc='!'}
  else{const m=G.monOf(e.i),boss=e.t==='boss';const c=rig(mat(0x0b0910,{roughness:.3,metalness:.3,emissive:new THREE.Color(m[1]),emissiveIntensity:.12}),mat(m[1],{emissive:new THREE.Color(m[1]),emissiveIntensity:2.2}),{s:boss?1.7:1.25,look:{t:'foe',glow:m[1],v:boss?3:e.i%3,big:boss}});grp.add(c.o);c.play('Sword_Idle');rec.c=c;
   const ward=new THREE.Mesh(new THREE.SphereGeometry(boss?2:1.3,24,16),wardMat(m[1]));ward.position.y=boss?1.7:1.2;c.o.add(ward);rec.ward=ward;
   const l=new THREE.PointLight(m[1],5,6,2);l.position.y=1.5;c.o.add(l);lab=label(m[0],'#ffb3b3');lab.position.y=boss?3.6:2.7;c.o.add(lab);rec.foe={name:m[0],col:m[1],boss}}}
 else if(e.t==='portal'){const on=e.home||G.unlocked(e.wi*7),col=e.home?0x58a8ff:on?[0x30e8a0,0xffa030,0x50b0ff,0xa458ff,0xff4a28][e.wi]:0x333333;
  const ring=new THREE.Mesh(new THREE.TorusGeometry(1.2,.22,12,40),FX.solid({map:TX.rock,normalMap:TX.rockN,color:0xa8a2ac},.8));ring.position.y=1.45;
  const disk=new THREE.Mesh(new THREE.CircleGeometry(1.05,40),FX.portal(col,on));disk.position.y=1.45;
  {const sg=new THREE.BoxGeometry(.5,.34,.62),sl=[];for(let i=0;i<15;i++){const a=i/15*6.283;sl.push(new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a)*1.32,1.45+Math.sin(a)*1.32,0),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,0,a+Math.PI/2)),new THREE.Vector3(1,1+(i%3)*.16,1)))}sl.push(new THREE.Matrix4().makeScale(5,.7,1.6));grp.add(inst(sg,ring.material,sl))}grp.add(ring,disk);ring.castShadow=true;if(on){const l=new THREE.PointLight(col,8,8,2);l.position.set(0,1.5,.6);grp.add(l)}rec.spin=disk;lab=label(e.home?'Haven':G.WORLDS[e.wi].name,on?'#f2e6c8':'#9a8f80',52);lab.position.y=3.1;grp.add(lab)}
 else if(e.t==='chest'){const wood=new THREE.MeshStandardMaterial({map:TX.rock,color:0x7a5230,roughness:.8}),trim=mat(0xc9a040,{metalness:1,roughness:.35});
  const b=new THREE.Mesh(new THREE.BoxGeometry(1,.6,.65),wood);b.position.y=.3;const lid=new THREE.Group();lid.position.set(0,.6,-.32);const lm=new THREE.Mesh(new THREE.BoxGeometry(1,.25,.65),wood);lm.position.set(0,.12,.32);lid.add(lm);
  const band=new THREE.Mesh(new THREE.BoxGeometry(1.04,.08,.69),trim);band.position.y=.45;grp.add(b,lid,band);grp.traverse(o=>o.castShadow=true);rec.lid=lid;rec.chest=1}
 else if(e.t==='item'){const s=new THREE.Mesh(new THREE.OctahedronGeometry(.18),new THREE.MeshBasicMaterial({color:0xfff3c4}));s.position.y=.9;const l=new THREE.PointLight(0xffe08a,6,5,2);l.position.y=1;grp.add(s,l);rec.item=s}
 else if(e.t==='gate'){const iron=mat(0x2a2a30,{metalness:.9,roughness:.4});for(let k=-3;k<=3;k++){const b=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,3.2,6),iron);b.position.set(k*.28,1.6,0);b.castShadow=true;grp.add(b)}const top=new THREE.Mesh(new THREE.BoxGeometry(2.2,.2,.2),iron);top.position.y=3.2;grp.add(top);
  const rune=new THREE.Mesh(new THREE.TorusGeometry(.4,.05,8,30),new THREE.MeshBasicMaterial({color:0xff9a50}));rune.position.set(0,1.8,.1);grp.add(rune);rec.gate=1;
  const dx=G.free(cur.A,e.x+.5,e.y-1)?0:1;if(dx)grp.rotation.y=Math.PI/2}
 else if(e.t==='board'){const wood=mat(0x5a3e28);const b=new THREE.Mesh(new THREE.BoxGeometry(1.6,1,.08),mat(0xd9c9a0));b.position.y=1.5;const p1=new THREE.Mesh(new THREE.BoxGeometry(.12,2,.12),wood);p1.position.set(-.75,1,0);const p2=p1.clone();p2.position.x=.75;grp.add(b,p1,p2);grp.traverse(o=>o.castShadow=true);lab=label('Quest board',undefined,48);lab.position.y=2.4;grp.add(lab)}
 else if(e.k==='dummy'){const wood=mat(0x7a5a38);const p1=new THREE.Mesh(new THREE.CylinderGeometry(.09,.1,1.8,8),wood);p1.position.y=.9;const arm=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,1.1,8),wood);arm.rotation.z=Math.PI/2;arm.position.y=1.35;const sack=new THREE.Mesh(new THREE.SphereGeometry(.24,12,10),mat(0xc9b080));sack.position.y=1.8;grp.add(p1,arm,sack);grp.traverse(o=>o.castShadow=true);lab=label('Training dummy',undefined,44);lab.position.y=2.4;grp.add(lab)}
 props.add(grp);cur.ents.set(e,rec)}

function addRoamer(r){const wi=cur.A.wi,m=r.m,c=rig(mat(0x0b0910,{roughness:.35,metalness:.3,emissive:new THREE.Color(m[1]),emissiveIntensity:.1}),mat(m[1],{emissive:new THREE.Color(m[1]),emissiveIntensity:1.8}),{s:.95,look:{t:'foe',glow:m[1],v:Math.max(0,G.WORLDS[wi].mons.indexOf(m))}});
 c.o.position.copy(W(r.x,r.y));scene.add(c.o);c.play('Walk_Loop');const mx=40+15*wi;const lab=label(m[0],'#ffb3b3',44);lab.position.y=2.2;c.o.add(lab);
 ens.push({c,r,kind:'roam',wi,x:r.x,y:r.y,hp:mx,mx,name:m[0],col:m[1],st:'wander',t:0,cd:1.5,wx:r.x,wy:r.y,face:0,dead:0})}

/* ---------- show/hide and loop ---------- */
function show(){const A=G.ensureArea();if(hero&&hero.arm!==G.S.up.a){scene.remove(hero.o);hero=null}if(!hero){hero=rig(mat(0),mat(0),{look:{t:'hero',cloth:'#3a2e3c',cape:'#5a1f26',armor:G.ARMC[G.S.up.a],trim:'#b08a48'}});hero.arm=G.S.up.a;const sw=sword();const h=hero.bone('hand_r');sw.scale.setScalar(1/base.userData.k);sw.rotation.set(Math.PI/2,0,0);sw.position.set(0,.06/base.userData.k,0);h&&h.add(sw);hero.sw=sw;scene.add(hero.o);hero.play('Idle_Loop');hero.hp=G.maxHp()}
 if(!cur||cur.id!==A.id||cur.A!==A){buildArea(A);fight=null;closeCast();ui.ebar.hidden=true}
 refreshEnts();refreshPet();running=true;box.classList.add('w3');R.setAnimationLoop(loop);snapCam();hudHero()}
function hide(){running=false;R.setAnimationLoop(null);closeCast()}
function refreshEnts(){if(!cur)return;for(const[e,r]of cur.ents){if(r.foe){const done=G.cleared(e.i);r.ward.visible=!done||fight&&fight.e===e;r.g.visible=true;r.c.o.traverse(o=>{if(o.isMesh){const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>{if(m.isShaderMaterial)return;m.transparent=done&&!(fight&&fight.e===e);m.opacity=m.transparent?.35:1})}})}
  if(r.gate)r.g.visible=!G.gateOpen(e.wi);if(r.chest)r.lid.rotation.x=G.S.chest[e.id]?-1.9:0;if(r.item)r.g.visible=G.itemOn(e)}}
function refreshPet(){const P=G.pet();if(petS){scene.remove(petS);petS=null}if(!P)return;petS=new THREE.Sprite(new THREE.SpriteMaterial({map:svgTex(P.svg(),[-50,-92,100,98]),transparent:true}));petS.scale.set(1.1,1.08,1);petS.center.set(.5,.06);petS.userData={x:G.S.pos.x-.8,y:G.S.pos.y,fly:P.fly};scene.add(petS)}
function snapCam(){const p=G.S.pos;camTarget.copy(W(p.x,p.y,1.3));placeCam(1)}
const camTarget=new THREE.Vector3(),camPos=new THREE.Vector3();
function placeCam(k){const p=G.S.pos,t=W(p.x,p.y,1.55);camTarget.lerp(t,k);const off=new THREE.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));let dd=dist;const A=cur&&cur.A,wall=A&&(A.id==="hub"?"Hh":A.id==="w4"?"#":"");if(wall)for(let s=.6;s<dist+.4;s+=.3){const x=Math.floor((camTarget.x+off.x*s)/TS),y=Math.floor((camTarget.z+off.z*s)/TS),c=(A.g[y]||[])[x];if(c&&wall.includes(c)&&camTarget.y+off.y*s<(A.id==="hub"?6:4)){dd=Math.max(1.6,s-.5);break}}camPos.copy(camTarget).addScaledVector(off,dd);cam.position.lerp(camPos,k);cam.lookAt(camTarget)}

// loading hiccups do not count: judge speed only after a land has settled
function adapt(d){if(performance.now()<calm){slowT=.016;fastF=0;return}if(document.hidden||d>.3)return;slowT=slowT*.97+d*.03;if(++fastF>90&&slowT>.031&&PR>.6){fastF=0;PR=Math.max(.6,PR*.8);if(PR<.75)PP.cheap();R.setPixelRatio(PR);size()}}
const farOff2=r=>{const p=G.S.pos,far=Math.hypot(r.g.position.x-p.x*TS,r.g.position.z-p.y*TS)>(low?34:48);r.c.o.visible=!far;return far};
const farOff=o=>{const a=o.position,p=G.S.pos,far=Math.hypot(a.x-p.x*TS,a.z-p.y*TS)>(low?34:48);o.visible=!far;return far};
function loop(){const raw0=clock.getDelta();adapt(raw0);const raw=Math.min(.05,raw0);if(!running)return;const paused=G.DL.on||!document.getElementById('modal').hidden||document.hidden;const dt=paused?0:raw*(cast?.06:slow);const hd=paused||cast?0:raw;
 const A=cur.A;updateHero(A,hd,raw);for(const e of ens)if(e.open>0){e.open-=dt;if(e.open<=0||e.dead){e.open=0;if(e.rec)e.rec.ward.visible=true;hudFoe()}}for(const r of cur.ents.values())if(r.wob){r.wob=Math.max(0,r.wob-raw*1.6);r.g.rotation.z=Math.sin(r.wob*18)*.16*r.wob}for(const e of ens)e.kind==='elite'?updateElite(e,document.hidden?0:raw,paused,A):updateFoe(e,dt,A);ens=ens.filter(e=>!(e.dead&&e.gone));
 updateShots(dt);updateParts(raw);for(const e of ens)if(!farOff(e.c.o))e.c.mx.update(e.kind==='elite'&&party.size()>1?raw:dt);
 for(const[e,r]of cur.ents){if(r.c&&!(r.c.o.parent===r.g&&farOff2(r)))r.c.mx.update(paused?0:raw);if(r.spin)r.spin.rotation.z+=raw*.6;if(r.item&&r.g.visible){r.item.rotation.y+=raw*2;r.item.position.y=.9+Math.sin(clock.elapsedTime*3)*.1}
  if(r.mk){const ch=e.k==='keeper'&&!G.S.pets.length?'!':G.qMark(G.gk(e));r.mk.visible=!!ch;if(ch&&ch!==r.mkc){r.g.remove(r.mk);r.mk=marker(ch);r.mk.position.y=2.75;r.g.add(r.mk);r.mkc=ch}if(r.mk.visible)r.mk.position.y=2.75+Math.sin(clock.elapsedTime*3)*.06}
  if(r.c&&e.t==='npc'){const d=Math.hypot(G.S.pos.x-e.x-.5,G.S.pos.y-e.y-.5);if(d<4)turnTo(r.c.o,Math.atan2(G.S.pos.x-e.x-.5,G.S.pos.y-e.y-.5),raw*4)}}
 updatePet(raw);for(const o of others.values())updateOther(o,raw);
 const T0=clock.elapsedTime,spd=r=>({Sprint_Loop:3.3,Jog_Fwd_Loop:2.2,Walk_Loop:.9,Roll:2}[r.curN]||0);sway(hero,spd(hero),T0,raw);for(const e of ens)sway(e.c,spd(e.c),T0+e.x,raw);for(const o of others.values())sway(o.c,spd(o.c),T0,raw);for(const r of cur.ents.values())if(r.c)sway(r.c,0,T0,raw);
 const p=G.S.pos;{const g=W(Math.round(p.x),Math.round(p.y));sun.position.copy(g).add(SUN);sun.target.position.copy(g)}
 if(props.userData.n!==cur.ents.size*1e3+ens.length){props.userData.n=cur.ents.size*1e3+ens.length;pool.adopt(scene)}
 placeCam(1-Math.pow(.0001,raw));if(shake>0){shake=Math.max(0,shake-raw*2.2);cam.position.x+=Math.sin(T0*71)*shake*.16;cam.position.y+=Math.sin(T0*93)*shake*.12}
 FX.time.value=T0;if(cur.wat)cur.wat.uniforms.t.value=T0;mote.material.uniforms.ctr.value.copy(camTarget);mote.material.uniforms.px.value=box.clientHeight*PR;dome.position.copy(cam.position);{const c=R.domElement;FX.view.value.set(c.width,c.height,cam.position.distanceTo(camTarget))}{const c=hero.o.position,lim=cur.id==='hub'?1e3:Math.min(cur.th.far*1.05,low?58:130);for(const t of cur.tiles){const s=t.boundingSphere;t.visible=Math.hypot(s.center.x-c.x,s.center.z-c.z)-s.radius<(t.userData.max||lim)}for(const l of cur.lamps)l.visible=Math.hypot(l.position.x-c.x,l.position.z-c.z)<(low?32:55);sun.shadow.needsUpdate=cur.fr++%(low?3:2)===0}for(const o of live){o.rotation.y+=raw*.8;const g=o.parent.position,n=Math.hypot(cam.position.x-g.x,cam.position.z-g.z)>5.5;for(const q of o.parent.children)if(q===o||q.isSprite)q.visible=n}updateArcs(raw);if(cur.fr%3===0){for(let k=labels.length-1;k>=0;k--){const s=labels[k];let r=s;while(r.parent)r=r.parent;if(r!==scene){s.material.opacity=1;labels.splice(k,1);continue}s.getWorldPosition(lv);s.material.opacity=THREE.MathUtils.smoothstep(lv.distanceTo(cam.position),3.5,6)}}pool.update(hero.o.position,T0);PP.render();updateFloat();
 if(!paused){const nb=G.nearest(A);G.Wd.near=nb;const pr=document.getElementById('prompt');if(nb&&!cast){pr.innerHTML=`<kbd>E</kbd> ${G.what(nb)}`;pr.hidden=false;ui.actB.hidden=false}else{pr.hidden=true;ui.actB.hidden=true}}
 if(performance.now()-lastRegen>1000){lastRegen=performance.now();if(!fight&&!ens.some(e=>e.st==='chase'||e.st==='wind')&&hero.hp<G.maxHp()&&!dead){hero.hp=Math.min(G.maxHp(),hero.hp+Math.ceil(G.maxHp()*.08));hudHero()}if(Math.random()<.2)G.save()}}
const turnTo=(o,a,k)=>{let d=a-o.rotation.y;d=Math.atan2(Math.sin(d),Math.cos(d));o.rotation.y+=d*Math.min(1,k)};

/* ---------- hero ---------- */
const H={roll:0,atk:0,hurt:0,vx:0,vy:0,face:0};
function updateHero(A,dt,raw){const p=G.S.pos;if(dead){hero.o.position.copy(W(p.x,p.y));return}
 let ix=(keys.r?1:0)-(keys.l?1:0)+joy.x,iz=(keys.d?1:0)-(keys.u?1:0)+joy.y;const il=Math.hypot(ix,iz);if(il>1){ix/=il;iz/=il}
 const mx=ix*Math.cos(yaw)+iz*Math.sin(yaw),mz=-ix*Math.sin(yaw)+iz*Math.cos(yaw);// camera-relative
 if(H.roll>0){H.roll-=dt;const sp=4.2*dt;step(A,p,H.vx*sp,H.vy*sp);if(H.roll<=0)hero.play('Idle_Loop')}
 else if(H.atk>0){H.atk-=dt;if(H.atk<=0)hero.play('Idle_Loop')}
 else if(dt>0){const m=Math.hypot(mx,mz),run=keys.sh&&m>.1,sp=(run?3.3:2.2)*Math.min(1,m)*dt;if(m>.08){step(A,p,mx/m*sp,mz/m*sp);H.face=Math.atan2(mx,mz);hero.play(run?'Sprint_Loop':m<.5?'Walk_Loop':'Jog_Fwd_Loop')}else if(H.hurt<=0)hero.play(fight||ens.some(e=>e.st==='chase')?'Sword_Idle':'Idle_Loop')}
 if(H.hurt>0)H.hurt-=raw;turnTo(hero.o,H.face,raw*12);hero.o.position.copy(W(p.x,p.y));if(raw)hero.mx.update(cast?raw*.2:dt||0)}
function step(A,p,dx,dy){const nx=p.x+dx,ny=p.y+dy;if(G.free(A,nx,p.y))p.x=nx;if(G.free(A,p.x,ny))p.y=ny;p.f=dx<0?-1:1}
function roll(){if(dead||H.roll>0||cast)return;let ix=(keys.r?1:0)-(keys.l?1:0)+joy.x,iz=(keys.d?1:0)-(keys.u?1:0)+joy.y;let mx=ix*Math.cos(yaw)+iz*Math.sin(yaw),mz=-ix*Math.sin(yaw)+iz*Math.cos(yaw);const m=Math.hypot(mx,mz);if(m<.1){mx=Math.sin(H.face);mz=Math.cos(H.face)}else{mx/=m;mz/=m}
 H.vx=mx;H.vy=mz;H.face=Math.atan2(mx,mz);H.roll=.6;H.atk=0;hero.play('Roll',{once:true,fade:.06,ts:1.35});G.sfx('tick')}
function attack(){if(dead||H.roll>0||H.atk>0||cast)return;H.atk=.62;hero.play('Sword_Attack',{once:true,fade:.06,ts:1.4});G.sfx('zap');const t=target(1.8);if(t)H.face=Math.atan2(t.x-G.S.pos.x,t.y-G.S.pos.y);setTimeout(slash,170);
 setTimeout(()=>{if(dead)return;let hit=0;for(const e of ens){if(e.dead)continue;const dx=e.x-G.S.pos.x,dy=e.y-G.S.pos.y,d=Math.hypot(dx,dy);if(d>1.7)continue;const fwd=(dx*Math.sin(H.face)+dy*Math.cos(H.face))/(d||1);if(fwd<.2)continue;
  hit=1;const n=swordDmg();if(e.kind==='elite'&&fight)continue;if(e.kind!=='roam'&&!(e.open>0)){float(e,'Warded: cast first','ward');G.sfx('nope');continue}
  if(e.kind!=='roam'&&--e.cuts<=0)e.open=.01;if(e.kind==='elite')eliteHit(Math.round(n*.6),true,true);else hurtFoe(e,e.kind==='roam'?n:Math.round(n*.6),'#e8e0d0')}
  if(!hit)swingAtEnt()},260)}
const swordDmg=()=>10+G.S.up.w*3+G.pp('d');
// things that are not fighting: the training dummy and resting guardians
function swingAtEnt(){for(const[e,r]of cur.ents){if(e.t!=='guard'&&e.t!=='boss'&&e.k!=='dummy')continue;if(fight&&fight.e===e)continue;const dx=e.x+.5-G.S.pos.x,dy=e.y+.5-G.S.pos.y,d=Math.hypot(dx,dy);if(d>1.8||(dx*Math.sin(H.face)+dy*Math.cos(H.face))/(d||1)<.2)continue;const who={c:{o:r.g}};
  if(e.k==='dummy'){float(who,'-'+swordDmg(),'dmg');burst(W(e.x+.5,e.y+.5,1.3),'#c9b080',14,2.5);G.sfx('hit');r.wob=1}else if(!G.cleared(e.i)){float(who,'Press E to challenge','ward');G.sfx('nope')}return}}
function target(range=9){let best=null,bd=range;for(const e of ens){if(e.dead||(e.kind==='elite'?!!fight:e.kind!=='roam'&&!(fight&&fight.en===e)))continue;const d=Math.hypot(e.x-G.S.pos.x,e.y-G.S.pos.y);if(d<bd){bd=d;best=e}}return best}
function hurtHero(n,from){if(dead||H.roll>0.05)return float(hero,'Dodged','ward');hero.hp=Math.max(0,hero.hp-n);H.hurt=.35;shake=.8;if(H.atk<=0&&H.roll<=0)hero.play('Hit_Chest',{once:true,fade:.05});G.sfx('thud');float(hero,'-'+n,'hurt');ui.flash.classList.remove('on');void ui.flash.offsetWidth;ui.flash.classList.add('on');hudHero();
 if(hero.hp<=0){dead=1;hero.play('Death01',{once:true});G.sfx('lose');closeCast();setTimeout(respawn,2600)}}
function respawn(){const A=cur.A;dead=0;hero.hp=G.maxHp();G.S.pos.x=A.spawn.x+.5;G.S.pos.y=A.spawn.y+.5;if(fight){const en=fight.en;en.hp=en.mx;en.st='idle';en.x=en.hx;en.y=en.hy;fight=null;ui.ebar.hidden=true;refreshEnts()}if(awake()&&party.size()<2)resetElite();
 for(const e of ens)if(e.kind==='roam'&&!e.dead){e.st='wander';e.hp=e.mx}hero.play('Idle_Loop');snapCam();hudHero();G.toast('You fell, but your coins are safe. Strengthen your armor at the Forge, or study first.')}

/* ---------- foes ---------- */
function startFight(i){const A=cur.A,ent=A.ents.find(e=>(e.t==='guard'||e.t==='boss')&&e.i===i);if(!ent)return;const rec=cur.ents.get(ent),wi=Math.floor(i/7),boss=ent.t==='boss';
 const mx=Math.round((150+45*wi)*(boss?1.7:1));let en=ens.find(x=>x.ent===ent);
 if(!en){scene.attach(rec.c.o);en={c:rec.c,kind:boss?'boss':'guard',ent,wi,x:ent.x+.5,y:ent.y+.5,hx:ent.x+.5,hy:ent.y+.5,hp:mx,mx,name:rec.foe.name,col:rec.foe.col,st:'idle',t:0,cd:1.2,dead:0,rec};ens.push(en)}
 en.hp=mx;en.st='chase';en.dead=0;en.gone=0;fight={i,e:ent,en,wi,boss,right:0,tries:0,earned:0,streak:0,d:Math.min(5,wi+1+(boss?1:0)),n:0};
 G.sfx('start');refreshEnts();ui.ebar.hidden=false;hudFoe();G.toast(`${en.name} wakes! Cast a correct spell (F) to break its ward, then use your sword.`)}
function updateFoe(e,dt,A){if(e.dead){e.t-=dt;if(e.t<=0&&!e.gone){e.gone=1;if(e.kind==='roam')scene.remove(e.c.o);else{e.st='idle';e.dead=0;e.gone=1;resetGuard(e)}}return}
 if(!dt)return;const p=G.S.pos,dx=p.x-e.x,dy=p.y-e.y,d=Math.hypot(dx,dy);e.t-=dt;e.cd-=dt;
 if(e.kind!=='roam'&&!(fight&&fight.en===e))return;
 if(e.st==='wander'){if(e.t<=0){const R0=e.r.r;e.wx=R0.x0+.5+Math.random()*(R0.x1-R0.x0);e.wy=R0.y0+.5+Math.random()*(R0.y1-R0.y0);e.t=3+Math.random()*3}moveFoe(e,e.wx-e.x,e.wy-e.y,.8*dt,A);e.c.play(Math.hypot(e.wx-e.x,e.wy-e.y)>.3?'Walk_Loop':'Idle_Loop');if(d<5&&!dead){e.st='chase';G.sfx('tick')}}
 else if(e.st==='chase'){if(dead){e.st=e.kind==='roam'?'wander':'idle';return}if(e.kind==='roam'&&d>9){e.st='wander';return}
  if(d>1.25){moveFoe(e,dx,dy,(e.kind==='boss'?1.35:1.6)*dt,A);e.c.play('Jog_Fwd_Loop')}else{e.c.play('Sword_Idle');if(e.cd<=0){e.st='wind';e.t=e.kind==='boss'?1.1:.85;e.slam=e.kind==='boss'&&(++e.n||(e.n=1))%3===0;tele(e)}}
  turnTo(e.c.o,Math.atan2(dx,dy),dt*8)}
 else if(e.st==='wind'){turnTo(e.c.o,Math.atan2(dx,dy),dt*6);glow(e,1-Math.max(0,e.t)/1);if(e.t<=0){e.st='strike';e.t=.5;e.c.play(e.slam?'Sword_Attack':'Punch_Cross',{once:true,fade:.05,ts:1.3});
   const hit=G.foeHit(e.wi,e.kind==='boss',e.kind);if(e.slam){burst(W(e.x,e.y,.2),e.col,26,6);if(d<3.2)hurtHero(Math.round(hit*1.4))}else if(d<1.75)hurtHero(hit);glow(e,0);if(e.tel){scene.remove(e.tel);e.tel=null}}}
 else if(e.st==='strike'){if(e.t<=0){e.st='chase';e.cd=(e.kind==='roam'?1.8:e.kind==='boss'?1.6:2)+Math.random()}}
 else if(e.st==='stagger'){if(e.t<=0)e.st='chase';if(e.tel){scene.remove(e.tel);e.tel=null}glow(e,0)}
 e.c.o.position.copy(W(e.x,e.y))}
function moveFoe(e,dx,dy,sp,A){const d=Math.hypot(dx,dy);if(d<.05)return;const stuck=!G.free(A,e.x,e.y),ok=(x,y)=>stuck||G.free(A,x,y);const nx=e.x+dx/d*sp,ny=e.y+dy/d*sp;if(ok(nx,e.y))e.x=nx;if(ok(e.x,ny))e.y=ny}
function tele(e){const r=e.slam?3.2:1.6,g=new THREE.RingGeometry(r*.85,r,40);g.rotateX(-Math.PI/2);const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0xff3344,transparent:true,opacity:.7,depthWrite:false}));m.position.copy(W(e.x,e.y,.05));if(!e.slam){m.position.copy(W(e.x+(G.S.pos.x-e.x)*.55,e.y+(G.S.pos.y-e.y)*.55,.05))}scene.add(m);e.tel=m}
function glow(e,k){e.c.o.traverse(o=>{if(o.isMesh){const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>{if(!m.emissive)return;if(m.userData.e0==null)m.userData.e0=m.emissiveIntensity;m.emissiveIntensity=m.userData.e0+k*3})}})}
function resetGuard(e){e.hp=e.mx;e.x=e.hx;e.y=e.hy;e.c.o.position.copy(W(e.x,e.y));e.c.play('Sword_Idle');e.c.o.rotation.y=0;const rec=e.rec;if(rec)rec.g.attach(e.c.o);ens=ens.filter(x=>x!==e)}
function hurtFoe(e,n,col){shake=Math.max(shake,.3);if(e.kind==='elite')return eliteHit(n,true);e.hp=Math.max(0,e.hp-n);float(e,'-'+n,'dmg');burst(W(e.x,e.y,1.2),col||e.col,14,2.5);if(e.st!=='wind'){e.c.play('Hit_Chest',{once:true,fade:.05});e.st='stagger';e.t=.35}G.sfx('hit');if(fight&&fight.en===e)hudFoe();if(e.hp<=0)killFoe(e)}
function killFoe(e){e.dead=1;e.t=2.2;e.c.play('Death01',{once:true});if(e.tel){scene.remove(e.tel);e.tel=null}G.sfx('win');
 if(e.kind==='roam'){e.r.dead=1;const c=3+e.wi;G.S.coins+=c;G.gainXp(6);G.qEv('kill',e.wi);G.renderCoins();G.save();G.toast(`${e.name} is driven off. +${c} coins`)}
 else{const f=fight;fight=null;ui.ebar.hidden=true;setTimeout(()=>{const r=G.award3d(f.i,f.right,f.tries,f.earned);refreshEnts();results(f,r)},1400)}}
function results(f,r){const stars='★'.repeat(r.st)+'☆'.repeat(3-r.st);
 G.modal(`<p class="k">${f.boss?'Boss defeated':'Guardian defeated'}</p><h2 id="mT">${G.monOf(f.i)[0]} falls</h2><p class="bigstars" aria-label="${r.st} of 3 stars">${stars}</p><p>${f.right} of ${f.tries} spells cast correctly. You earned ${f.earned+r.bonus} coins.${r.st<3?' Get 90% correct for three stars.':''}</p><div class="row">${r.story?`<button type="button" class="go" id="r3s">Continue the story</button>`:`<button type="button" class="go" id="r3k">Keep exploring</button><button type="button" class="ghost" id="r3a">Fight again</button>`}</div>`);
 const b=id=>document.getElementById(id);if(b('r3s'))b('r3s').onclick=()=>{G.closeModal();G.playScene(f.wi===4?'end':'w'+f.wi)};if(b('r3k'))b('r3k').onclick=()=>G.closeModal();if(b('r3a'))b('r3a').onclick=()=>{G.closeModal();startFight(f.i)}}

/* ---------- champions: tough foes meant for a party ---------- */
const CHAMP=['The Gloom Colossus','The Dune Tyrant','The Glacier Sentinel','The Storm Regent','The Crownless Titan'];
function addElite(A){elite=null;if(A.wi<0||!A.rooms)return;const r=A.rooms[0],wi=A.wi;let b=null,bd=-1;
 for(let y=r.y0+1;y<r.y1;y++)for(let x=r.x0+1;x<r.x1;x++){if(!G.free(A,x+.5,y+.5))continue;const dn=Math.min(...A.ents.map(e=>Math.hypot(e.x-x,e.y-y)));if(dn<2)continue;const d=Math.hypot(x-A.spawn.x,y-A.spawn.y);if(d>bd){bd=d;b=[x+.5,y+.5]}}if(!b)return;
 const col=G.WORLDS[wi].boss[1],c=rig(mat(0x0c0a10,{roughness:.28,metalness:.6,emissive:new THREE.Color(col),emissiveIntensity:.06}),mat(col,{emissive:new THREE.Color(col),emissiveIntensity:2.2}),{s:1.75,look:{t:'foe',glow:col,v:3,big:1}});
 const l=new THREE.PointLight(col,4,8,2);l.position.y=3.1;c.o.add(l);const lab=label(CHAMP[wi],'#ffd25a',56);lab.position.y=3.9;c.o.add(lab);const l2=label('Champion · bring a party','#e6dcff',40);l2.position.y=3.45;l2.scale.multiplyScalar(.75);c.o.add(l2);
 c.o.position.copy(W(b[0],b[1]));c.o.rotation.y=Math.atan2(A.spawn.x-b[0],A.spawn.y-b[1]);scene.add(c.o);c.play('Sword_Idle');
 const mx=420+130*wi;elite={c,kind:'elite',wi,x:b[0],y:b[1],hx:b[0],hy:b[1],nx:b[0],ny:b[1],hp:mx,mx,name:CHAMP[wi],col,st:'idle',t:0,cd:1.5,n:0,dead:0,mine:0,seen:0};ens.push(elite)}
const awake=()=>elite&&!elite.dead&&elite.st!=='idle';
const busy=()=>!!cast||G.DL.on||!document.getElementById('modal').hidden;
function wakeElite(){const e=elite;if(!e||e.st!=='idle')return;const n=1+party.allies().length;e.mx=Math.round((420+130*e.wi)*(1+.4*(n-1)));e.hp=e.mx;e.st='chase';e.cd=1.2;G.sfx('start');G.toast(e.name+' awakens!');hudFoe()}
function eliteHit(dm,own,blade){const e=elite;if(!e||e.dead)return;if(own){if(!blade)e.mine++;party.send('h',{d:dm,s:+!!blade})}else if(!blade)breakWard(e);
 const boss=party.isBoss();if(boss)wakeElite();float(e,'-'+dm,'dmg');burst(W(e.x,e.y,1.8),own?e.col:'#b8f0cf',16,2.8);G.sfx('hit');
 e.hp=Math.max(boss?0:1,e.hp-dm);hudFoe();if(boss&&e.hp<=0){party.send('k',{});eliteDown()}}
function eliteDown(){const e=elite;if(!e||e.dead)return;e.dead=1;e.hp=0;e.t=90;e.at=performance.now();clearTel(e);glow(e,0);e.c.play('Death01',{once:true});G.sfx('win');burst(W(e.x,e.y,1.5),e.col,40,5);hudFoe();
 if(!e.mine)return;e.mine=0;const S=G.S,day=new Date().toDateString(),k='w'+e.wi;if(!S.champ||typeof S.champ!=='object')S.champ={};const first=S.champ[k]!==day,c=first?60+25*e.wi:10+5*e.wi;S.champ[k]=day;S.coins+=c;G.gainXp(first?60:15);G.renderCoins();G.save();
 const al=party.names();setTimeout(()=>{if(cast||G.DL.on||!document.getElementById('modal').hidden){G.toast(e.name+' falls! +'+c+' coins');return}
  G.modal('<p class="k">Champion defeated</p><h2 id="mT">'+e.name+' falls</h2><p>'+(al.length?'You fought beside '+al.map(G.esc).join(', ')+'. ':'You did it alone, which few ever manage. ')+'You earned '+c+' coins.</p><p class="note">'+(first?'Come back tomorrow for the full reward again.':'You already had today\u2019s full reward here.')+'</p>')},1800)}
function resetElite(){const e=elite;if(!e||e.dead)return;clearTel(e);glow(e,0);e.st='idle';e.hp=e.mx;e.mine=0;e.x=e.nx=e.hx;e.y=e.ny=e.hy;e.c.play('Sword_Idle');e.c.o.position.copy(W(e.x,e.y));hudFoe()}
function reviveElite(){const e=elite;e.dead=0;e.st='idle';resetElite()}
const clearTel=e=>{if(e.tel){scene.remove(e.tel);e.tel=null}};
function players(){const L=[];if(!dead)L.push({x:G.S.pos.x,y:G.S.pos.y,b:busy()&&party.size()>1});for(const o of party.allies())if(!o.dead)L.push({x:o.x,y:o.y,b:o.busy||o.away});return L}
function windUp(e,tx,ty,slam){e.st='wind';e.slam=slam;e.t=slam?1.25:.95;e.tx=tx;e.ty=ty;clearTel(e);const r=slam?3.6:2,g=new THREE.RingGeometry(r*.88,r,48);g.rotateX(-Math.PI/2);const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0xff3344,transparent:true,opacity:.75,depthWrite:false}));m.position.copy(slam?W(e.x,e.y,.06):W(tx,ty,.06));scene.add(m);e.tel=m}
function updateElite(e,raw,paused,A){
 if(e.dead){e.t-=raw;if(e.t<=0)reviveElite();return}
 const team=party.size()>1,dt=team?raw:paused?0:raw*(cast?.2:1);if(!dt)return;
 const p=G.S.pos;if(!e.seen&&Math.hypot(p.x-e.x,p.y-e.y)<6){e.seen=1;G.toast(e.name+' is a champion: very tough alone. Cast a spell to wake it, or press Party to team up first.')}
 const boss=party.isBoss();e.t-=dt;e.cd-=dt;
 if(e.st==='idle')return;
 if(!boss){const k=Math.min(1,dt*7);e.x+=(e.nx-e.x)*k;e.y+=(e.ny-e.y)*k}
 const L=players();let t=null,bd=1e9;for(const q of L){const d=Math.hypot(q.x-e.x,q.y-e.y)+(q.b?100:0);if(d<bd){bd=d;t=q}}
 if(boss&&(!L.length||!L.some(q=>Math.hypot(q.x-e.hx,q.y-e.hy)<14))){resetElite();G.toast(e.name+' returns to its post, healed.');return}
 if(e.st==='chase'&&t){const dx=t.x-e.x,dy=t.y-e.y,d=Math.hypot(dx,dy);turnTo(e.c.o,Math.atan2(dx,dy),dt*6);
  if(boss){if(d>1.7&&!t.b){moveFoe(e,dx,dy,1.75*dt,A);e.c.play('Jog_Fwd_Loop')}else{e.c.play('Sword_Idle');if(e.cd<=0&&!t.b){e.n++;windUp(e,t.x,t.y,e.n%2===0)}}}
  else e.c.play(Math.hypot(e.nx-e.x,e.ny-e.y)>.12?'Jog_Fwd_Loop':'Sword_Idle')}
 else if(e.st==='wind'){glow(e,1-Math.max(0,e.t));if(!e.slam)turnTo(e.c.o,Math.atan2(e.tx-e.x,e.ty-e.y),dt*8);if(e.t<=0){e.st='strike';e.t=.6;clearTel(e);glow(e,0);e.c.play(e.slam?'Sword_Attack':'Punch_Cross',{once:true,fade:.05,ts:1.2});
   const hit=Math.round(G.foeHit(e.wi,true,'boss')*(e.slam?1.5:1.25)),R0=e.slam?1.8:1;burst(W(e.slam?e.x:e.tx,e.slam?e.y:e.ty,.2),e.col,24,5);
   const d=Math.hypot(p.x-(e.slam?e.x:e.tx),p.y-(e.slam?e.y:e.ty));if(d<R0+.15){if(team&&busy())float(hero,'Shielded','ward');else hurtHero(hit)}}}
 else if(e.st==='strike'&&e.t<=0){e.st='chase';e.cd=1.3+Math.random()*.8}
 e.c.o.position.copy(W(e.x,e.y))}
/* network hooks used by party.js */
function self(){if(!hero||!G.S.pos||!cur)return null;const s=heroState();return{...s,a:cur.id,h:Math.round(hero.hp/G.maxHp()*100),c:busy(),k:!!dead,v:document.hidden||!running}}
function eliteState(){const e=elite;if(!e||e.dead)return null;return{x:+e.x.toFixed(1),y:+e.y.toFixed(1),h:e.hp,m:e.mx,s:e.st,n:e.n,l:+!!e.slam,tx:+(e.tx||0).toFixed(1),ty:+(e.ty||0).toFixed(1)}}
function netElite(a,d){const e=elite;if(!e||!cur||a!==cur.id)return;const n=v=>Number.isFinite(+v)?+v:0;if(e.dead){if(performance.now()-e.at<6000)return;e.dead=0}
 e.nx=n(d.x);e.ny=n(d.y);e.mx=Math.max(1,Math.min(5000,n(d.m)));e.hp=Math.max(0,Math.min(e.mx,n(d.h)));
 if(d.s==='idle'){if(e.st!=='idle'){const m=e.mx;resetElite();e.hp=e.mx=m}}
 else{if(e.st==='idle'){e.st='chase';e.n=n(d.n);e.x=e.nx;e.y=e.ny;G.sfx('start');G.toast(e.name+' awakens!')}if(d.s==='wind'&&n(d.n)!==e.n){e.n=n(d.n);windUp(e,n(d.tx),n(d.ty),!!d.l);e.t=Math.max(.45,e.t-.25)}}hudFoe()}
function netHit(dm,_,blade){eliteHit(dm,false,blade)}
function netKill(){eliteDown()}
function say(id,txt){const o=id==null?hero:(others.get(id)||{}).c;if(!o)return;if(o.sayS){o.o.remove(o.sayS);clearTimeout(o.sayT)}const s=label(txt,'#fff7dc',56);s.position.y=2.75;o.o.add(s);o.sayS=s;G.sfx('tick');o.sayT=setTimeout(()=>{o.o.remove(s);if(o.sayS===s)o.sayS=null},3600)}

/* ---------- casting ---------- */
function openCast(){if(cast||dead||G.DL.on)return;const t=target(fight?14:9);if(!t){G.toast('No foe in sight. Cast when a creature or guardian is near.');return}
 const L=t.kind==='roam'||t.kind==='elite'?G.bossTopics(t.wi):fight.boss?G.bossTopics(fight.wi):[G.nodeTopic(fight.i)],d=t.kind==='roam'?Math.min(5,t.wi+1):t.kind==='elite'?Math.min(5,t.wi+2):fight.d;
 const q=G.makeQ(L,d);cast={q,t,ctx:fight&&fight.en===t?fight:null};hero.play('Spell_Simple_Shoot',{once:true,ts:.2});H.face=Math.atan2(t.x-G.S.pos.x,t.y-G.S.pos.y);
 ui.cq.innerHTML=G.qHtml(q);ui.ci.value='';ui.cfb.textContent='';ui.cfb.className='cfb';ui.cast.hidden=false;ui.ci.placeholder=q.kind==='time'?'Like 3:45':'Your answer';if(!matchMedia('(pointer:coarse)').matches)setTimeout(()=>ui.ci.focus(),30);G.sfx('power',0,.6)}
function closeCast(){cast=null;if(ui.cast)ui.cast.hidden=true;slow=1}
function submitCast(){if(!cast||cast.done)return;const c=cast,raw=ui.ci.value;if(!raw.trim())return;const r=G.gradeQ(c.q,raw,c.ctx||H);if(r.err){ui.cfb.textContent=r.err;ui.cfb.className='cfb bad';G.sfx('nope');return}
 c.done=1;const f=c.ctx;if(f){f.tries++;if(r.ok)f.right++;f.earned+=r.coins}
 if(r.ok){H.streak=(H.streak||0)+1;ui.cfb.textContent=`Correct! +${r.coins} coins`;ui.cfb.className='cfb ok';if(r.heal){hero.hp=Math.min(G.maxHp(),hero.hp+r.heal);float(hero,'+'+r.heal,'heal');hudHero()}
  setTimeout(()=>{closeCast();hero.play('Spell_Simple_Shoot',{once:true,ts:1.4});H.atk=.5;const dm=G.dmg()+G.pp('d')+Math.min(H.streak-1,4)*2;setTimeout(()=>shoot(c.t,dm,H.streak),220)},380)}
 else{H.streak=0;ui.cfb.innerHTML=`Not quite. The answer is <b>${r.show}</b>.${r.hint?' '+r.hint:''}`;ui.cfb.className='cfb bad';G.sfx('wrong');setTimeout(()=>{closeCast();float(hero,'Fizzled','ward')},2400)}}
function breakWard(e){if(e.kind==="roam")return;if(!(e.open>0))float(e,"Ward broken!","combo");e.open=6;e.cuts=3;if(e.rec)e.rec.ward.visible=false;hudFoe()}
function shoot(t,dm,streak){const col=new THREE.Color(G.WPC[G.S.up.w]),o=new THREE.Mesh(new THREE.SphereGeometry(.22,16,12),new THREE.MeshBasicMaterial({color:col}));o.add(FX.halo(col,1.6),new THREE.PointLight(col,14,7,2));pool.adopt(o);
 const h=hero.bone('hand_r'),p=new THREE.Vector3();h?h.getWorldPosition(p):p.copy(hero.o.position).setY(1.3);o.position.copy(p);scene.add(o);shots.push({o,t,dm,streak,col})}
function updateShots(dt){for(const s of shots){const tp=W(s.t.x,s.t.y,1.2),v=tp.clone().sub(s.o.position),d=v.length(),sp=22*(dt||0)/(cast?.06:1);if(d<.4||s.t.dead){scene.remove(s.o);s.done=1;if(!s.t.dead){breakWard(s.t);hurtFoe(s.t,s.dm,'#'+s.col.getHexString());if(s.streak>2)float(s.t,`Combo ×${s.streak}`,'combo')}continue}s.o.position.addScaledVector(v.normalize(),Math.min(d,sp));if(Math.random()<.6)spark(s.o.position,s.col,.4)}shots=shots.filter(s=>!s.done)}

/* ---------- particles and floating text ---------- */
const pg=new THREE.SphereGeometry(1,6,4);
function spark(p,col,life=.6){const m=new THREE.Mesh(pg,new THREE.MeshBasicMaterial({color:col,transparent:true}));m.position.copy(p);m.scale.setScalar(.06+Math.random()*.05);scene.add(m);parts.push({m,v:new THREE.Vector3((Math.random()-.5),(Math.random()-.2),(Math.random()-.5)).multiplyScalar(1.2),life,l0:life})}
function burst(p,col,n=14,sp=3){for(let i=0;i<n;i++){spark(p,col,.5+Math.random()*.5);parts[parts.length-1].v.multiplyScalar(sp)}}
function updateParts(dt){for(const q of parts){q.life-=dt;q.m.position.addScaledVector(q.v,dt);q.v.y-=dt*2;q.m.material.opacity=Math.max(0,q.life/q.l0);if(q.life<=0){scene.remove(q.m);q.m.material.dispose()}}parts=parts.filter(q=>q.life>0)}
const floats=[];function float(who,txt,cls){const el=document.createElement('div');el.className='f3 '+cls;el.textContent=txt;ui.fl.append(el);floats.push({el,who,t:0})}
function updateFloat(){const v=new THREE.Vector3(),w=box.clientWidth,h=box.clientHeight;for(const f of floats){f.t+=1/60;const o=f.who===hero?hero.o:f.who.c.o;v.copy(o.position);v.y+=2.3+f.t*1.2;v.project(cam);f.el.style.transform=`translate(${(v.x*.5+.5)*w}px,${(-v.y*.5+.5)*h}px) translate(-50%,-50%) scale(${f.t<.15?.6+f.t*3:1})`;f.el.style.opacity=f.t>.9?Math.max(0,1-(f.t-.9)*4):1;if(f.t>1.2){f.el.remove();f.dead=1}}for(let i=floats.length-1;i>=0;i--)if(floats[i].dead)floats.splice(i,1)}
function updatePet(dt){if(!petS)return;const u=petS.userData,p=G.S.pos,dx=p.x-u.x,dy=p.y-u.y,d=Math.hypot(dx,dy);if(d>5){u.x=p.x-.7;u.y=p.y}else if(d>1){const s=Math.min(d*2.6,6)*dt;u.x+=dx/d*s;u.y+=dy/d*s}petS.position.copy(W(u.x,u.y,u.fly?.5+Math.sin(clock.elapsedTime*3)*.12:0))}

/* ---------- party members (other players) ---------- */
function addOther(id,info){if(others.has(id))return;const c=rig(mat(0),mat(0),{look:{t:'ally',cloth:'#2a3446',cape:['#1f3d5a','#2c5238','#5a4a1f'][others.size%3],armor:'#8f98a3',trim:'#b08a48'}});const lab=label(info.name||'Ally','#b8f0cf',48);lab.position.y=2.25;c.o.add(lab);scene.add(c.o);c.play('Idle_Loop');others.set(id,{c,x:info.x||0,y:info.y||0,tx:info.x||0,ty:info.y||0,a:info.a,face:0,anim:'Idle_Loop'})}
function moveOther(id,s){const o=others.get(id);if(!o)return;o.tx=s.x;o.ty=s.y;o.a=s.a;o.face=s.f;o.anim=s.n||'Idle_Loop';}
function dropOther(id){const o=others.get(id);if(o){scene.remove(o.c.o);others.delete(id)}}
function updateOther(o,dt){const vis=cur&&o.a===cur.id;o.c.o.visible=vis;if(!vis)return;o.x+=(o.tx-o.x)*Math.min(1,dt*8);o.y+=(o.ty-o.y)*Math.min(1,dt*8);o.c.o.position.copy(W(o.x,o.y));turnTo(o.c.o,o.face,dt*10);o.c.play(o.anim);o.c.mx.update(dt)}
export function heroState(){return hero&&G.S.pos?{x:+G.S.pos.x.toFixed(2),y:+G.S.pos.y.toFixed(2),a:G.S.pos.a,f:+H.face.toFixed(2),n:hero.curN}:null}
export function fightInfo(){return fight?{i:fight.i,hp:fight.en.hp,mx:fight.en.mx}:null}

/* ---------- HUD and input ---------- */
function hudHero(){if(!hero)return;ui.hhp.style.width=(hero.hp/G.maxHp()*100)+'%';ui.htx.textContent=`${hero.hp} / ${G.maxHp()}`;ui.hlv.textContent='Lv '+G.lvl()}
function hudFoe(){const a=awake();ui.ebar.hidden=!fight&&!a;if(!fight&&!a)return;const e=fight?fight.en:elite;ui.esm.textContent=e.open>0?'Ward broken! Three sword strikes before it returns.':fight?'Warded. Press F and answer correctly to break it.':party.size()>1?'Champion. Keep it busy while a friend casts.':'Champion. Dodge the red rings, then press F to cast.';ui.enm.textContent=e.name;ui.ehp.style.width=(e.hp/e.mx*100)+'%';ui.etx.textContent=`${e.hp} / ${e.mx}`}
function buildUI(){const h=s=>{const d=document.createElement('div');d.innerHTML=s.trim();return d.firstChild};
 ui.hb=h(`<div class="h3bar"><span class="nm">Seeker <i id="h3lv"></i></span><div class="bar"><i id="h3hp"></i><em id="h3tx"></em></div></div>`);
 ui.ebar=h(`<div class="e3bar" hidden><span class="nm" id="e3nm"></span><div class="bar"><i id="e3hp"></i><em id="e3tx"></em></div><small>Warded: only math spells break it. Press F to cast.</small></div>`);
 ui.cast=h(`<form class="cast3" hidden autocomplete="off"><p class="k">Cast a spell</p><div id="c3q" class="c3q"></div><div class="row"><input id="c3i" inputmode="text" aria-label="Your answer"><button type="submit" class="go">Cast</button></div><p id="c3fb" class="cfb" aria-live="polite"></p><div class="c3pad">${['7','8','9','−','⌫','4','5','6','/','.','1','2','3',':','0'].map(k=>`<button type="button" data-k="${k}">${k}</button>`).join('')}</div></form>`);
 ui.fl=h(`<div class="fl3" aria-hidden="true"></div>`);ui.flash=h(`<div class="flash3" aria-hidden="true"></div>`);
 ui.tc=h(`<div class="tc3"><div class="joy3" id="joy3"><i></i></div><div class="btn3"><button type="button" id="b3cast" class="go">Cast</button><button type="button" id="b3atk">Sword</button><button type="button" id="b3roll">Roll</button></div></div>`);
 box.append(ui.hb,ui.ebar,ui.fl,ui.flash,ui.cast,ui.tc);ui.actB=document.getElementById('actBtn');
 const $=id=>document.getElementById(id);Object.assign(ui,{hhp:$('h3hp'),htx:$('h3tx'),hlv:$('h3lv'),enm:$('e3nm'),ehp:$('e3hp'),etx:$('e3tx'),esm:ui.ebar.querySelector('small'),cq:$('c3q'),ci:$('c3i'),cfb:$('c3fb')});
 ui.cast.addEventListener('submit',e=>{e.preventDefault();submitCast()});
 ui.cast.querySelector('.c3pad').addEventListener('click',e=>{const k=e.target.dataset.k;if(!k)return;if(k==='⌫')ui.ci.value=ui.ci.value.slice(0,-1);else ui.ci.value+=k==='−'?'-':k});
 $('b3cast').onclick=openCast;$('b3atk').onclick=attack;$('b3roll').onclick=roll}
function bindInput(){const map={ArrowUp:'u',KeyW:'u',ArrowDown:'d',KeyS:'d',ArrowLeft:'l',KeyA:'l',ArrowRight:'r',KeyD:'r',ShiftLeft:'sh',ShiftRight:'sh'};
 addEventListener('keydown',e=>{if(!running||G.S.view!=='map')return;if(e.target.closest&&e.target.closest('input,textarea,select'))return;if(G.DL.on||!document.getElementById('modal').hidden)return;
  if(map[e.code]){keys[map[e.code]]=1;e.preventDefault();return}
  if(e.code==='Space'){e.preventDefault();roll()}else if(e.code==='KeyJ')attack();else if(e.code==='KeyF'){e.preventDefault();openCast()}else if(e.code==='KeyE'){const n=G.nearest(cur.A);if(n){Object.keys(keys).forEach(k=>keys[k]=0);G.interact(n)}}else if(e.code==='KeyQ')yaw+=.3;else if(e.code==='KeyR')yaw-=.3});
 addEventListener('keyup',e=>{if(map[e.code])keys[map[e.code]]=0});addEventListener('blur',()=>Object.keys(keys).forEach(k=>keys[k]=0));
 addEventListener('keydown',e=>{if(e.key==='Escape'&&cast&&!cast.done){closeCast();hero.play('Idle_Loop')}});
 const cv=R.domElement;let drag=null;
 cv.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,moved:0,id:e.pointerId,t:e.pointerType};cv.setPointerCapture(e.pointerId)});
 cv.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>0)drag.moved+=Math.abs(dx)+Math.abs(dy);if(drag.moved<9&&drag.t==="mouse"){drag.x=e.clientX;drag.y=e.clientY;return}yaw-=dx*.006;pitch=Math.min(1.2,Math.max(.25,pitch+dy*.004));drag.x=e.clientX;drag.y=e.clientY});
 cv.addEventListener('pointerup',e=>{if(drag&&drag.moved<9&&drag.t==='mouse'&&e.button===0)attack();drag=null});
 cv.addEventListener('wheel',e=>{e.preventDefault();dist=Math.min(14,Math.max(4.5,dist+e.deltaY*.01))},{passive:false});
 cv.addEventListener('contextmenu',e=>e.preventDefault());
 const jz=document.getElementById('joy3'),knob=jz.firstElementChild;
 jz.addEventListener('pointerdown',e=>{joy.id=e.pointerId;jz.setPointerCapture(e.pointerId);jm(e)});jz.addEventListener('pointermove',e=>{if(e.pointerId===joy.id)jm(e)});
 const end=()=>{joy.id=null;joy.x=joy.y=0;knob.style.transform=''};jz.addEventListener('pointerup',end);jz.addEventListener('pointercancel',end);
 function jm(e){const r=jz.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let x=(e.clientX-cx)/(r.width/2),y=(e.clientY-cy)/(r.height/2);const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}joy.x=x;joy.y=y;knob.style.transform=`translate(${x*30}px,${y*30}px)`}}
export function dbg(){return{dead,slow,cast:!!cast,ans:cast&&cast.q.a,kind:cast&&cast.q.kind,show:cast&&cast.q.show,fight:!!fight,hp:hero&&hero.hp,el:elite&&{st:elite.st,hp:elite.hp,mx:elite.mx,x:elite.x,y:elite.y,dead:elite.dead,n:elite.n},oth:[...others.values()].map(o=>[o.x,o.y,o.anim]),ens:ens.map(e=>({k:e.kind,st:e.st,t:+e.t.toFixed(2),cd:+e.cd.toFixed(2),d:+Math.hypot(e.x-G.S.pos.x,e.y-G.S.pos.y).toFixed(2)}))}}
export function pump(ms){return new Promise(r=>{const end=performance.now()+ms;const go=()=>{if(running)loop();if(performance.now()<end)setTimeout(go,16);else r(dbg())};go()})}

export function look(y,p,d){yaw=y;pitch=p;dist=d}
export const parts3=()=>({scene,cur,dome,mote,props,sun,hero,R,PP,size});
export function perf(n=60){const gl=R.getContext(),px=new Uint8Array(4);const t=performance.now();for(let i=0;i<n;i++){PP.render();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)}const ms=+((performance.now()-t)/n).toFixed(1);R.info.autoReset=false;R.info.reset();PP.render();const o={ms,calls:R.info.render.calls,tris:R.info.render.triangles,low,PR};R.info.autoReset=true;return o}
