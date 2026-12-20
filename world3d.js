// Math Quest 3D world: three.js scene built from the game's area maps, with real-time action combat.
// Art: Quaternius Universal Animation Library (CC0), Poly Haven textures and sky (CC0).
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import {dress,sway} from './gear.js';
import {initParty} from './party.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const TS=2;// metres per map tile
let G,box,R,scene,cam,sun,hemi,clock,base,clips,TX={},envMap,low=false;
let cur=null,hero=null,petS=null,ens=[],shots=[],parts=[],props=null;
let party=null,elite=null,PR=1,slowT=0,fastF=0;
let yaw=Math.PI,pitch=.62,dist=8.5,slow=1,cast=null,fight=null,running=false,lastRegen=0,dead=0,others=new Map();
const keys={},joy={x:0,y:0,id:null},ui={};
const W=(x,y,h=0)=>new THREE.Vector3(x*TS,h,y*TS);
const rnd=s=>{let a=s>>>0;return()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
const TH={
 hub:{sky:'hdr',fog:0xc7d6e2,near:35,far:120,env:1,sun:0xfff0d8,sunI:2.2,hemi:.5,base:'grass',wall:'forest',tint:0x9fc27a,tree:'oak'},
 w0:{sky:0x18282a,fog:0x1f3335,near:8,far:60,env:.3,sun:0xa8e0d0,sunI:1.2,hemi:.35,base:'forest',wall:'forest',tint:0x9fb8a6,tree:'dead',glow:0x7fffd0},
 w1:{sky:0xd9b27c,fog:0xd2ab78,near:22,far:95,env:.8,sun:0xffd6a8,sunI:3.2,hemi:.5,base:'rock',wall:'rock',tint:0xf0cf98,tree:'ruin'},
 w2:{sky:0xb6c9de,fog:0xc8d6e6,near:12,far:70,env:.8,sun:0xe6efff,sunI:2.2,hemi:.6,base:'rock',wall:'rock',tint:0xf2f6fc,tree:'pine'},
 w3:{sky:0x1c1430,fog:0x2a2040,near:10,far:65,env:.35,sun:0xc9a8ff,sunI:1.4,hemi:.35,base:'rock',wall:'rock',tint:0x8f80b0,tree:'crystal',glow:0xc9a0ff},
 w4:{sky:0x120a0e,fog:0x1c1015,near:8,far:55,env:.25,sun:0xff9a6a,sunI:1,hemi:.3,base:'cobble',wall:'rock',tint:0x908894,tree:'wall',glow:0xff9a50}};

/* ---------- loading ---------- */
export async function init(api,container){G=api;box=container;low=G.S.gfx==='low'||G.S.gfx==='auto'&&(matchMedia('(pointer:coarse)').matches||(navigator.hardwareConcurrency||8)<=4||(navigator.deviceMemory||8)<=4);
 R=new THREE.WebGLRenderer({antialias:!low,powerPreference:'high-performance'});R.setPixelRatio(PR=Math.min(devicePixelRatio,low?1.25:1.5));R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.05;
 R.domElement.id='cv3';R.domElement.setAttribute('aria-label','The 3D game world');box.prepend(R.domElement);
 scene=new THREE.Scene();cam=new THREE.PerspectiveCamera(55,1,.1,400);clock=new THREE.Clock();
 hemi=new THREE.HemisphereLight(0xdde8ff,0x3a3020,.5);scene.add(hemi);
 sun=new THREE.DirectionalLight(0xffffff,3);sun.castShadow=true;sun.shadow.mapSize.set(low?1024:2048,low?1024:2048);const sc=sun.shadow.camera;sc.left=sc.bottom=-22;sc.right=sc.top=22;sc.near=1;sc.far=90;sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;scene.add(sun,sun.target);
 const tl=new THREE.TextureLoader(),T=(n,col)=>new Promise(r=>tl.load(`assets/tex/${n}.jpg`,t=>{t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=low?2:8;if(col)t.colorSpace=THREE.SRGBColorSpace;r(t)}));
 const gl=new GLTFLoader();gl.setMeshoptDecoder(MeshoptDecoder);
 const [g,...tx]=await Promise.all([gl.loadAsync('assets/models/hero.glb'),...['grass','forest','cobble','rock'].flatMap(n=>[T(n+'_col',1),T(n+'_nor')]),new HDRLoader().loadAsync('assets/tex/sky.hdr').then(h=>{h.mapping=THREE.EquirectangularReflectionMapping;TX.hdr=h})]);
 ['grass','forest','cobble','rock'].forEach((n,i)=>{TX[n]=tx[i*2];TX[n+'N']=tx[i*2+1]});
 const pm=new THREE.PMREMGenerator(R);envMap=pm.fromEquirectangular(TX.hdr).texture;
 base=g.scene;clips=Object.fromEntries(g.animations.map(a=>[a.name,a]));
 const bb=new THREE.Box3().setFromObject(base);base.userData.k=1.8/(bb.max.y-bb.min.y);
 buildUI();bindInput();party=initParty(G,{addOther,moveOther,dropOther,self,eliteState,netElite,netHit,netKill,say},box);new ResizeObserver(size).observe(box);size();
 return{party,show,hide,fight:startFight,active:()=>running,addOther,moveOther,dropOther,others:()=>others};}

const size=()=>{const w=box.clientWidth,h=box.clientHeight;if(!w||!h)return;R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()};

/* ---------- characters ---------- */
const mat=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.6,...o});
function rig(main,joint,opt={}){const md=SkeletonUtils.clone(base);md.scale.setScalar(base.userData.k*(opt.s||1));const o=new THREE.Group();o.add(md);
 o.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false;const ms=(Array.isArray(m.material)?m.material:[m.material]).map(x=>x.name==='M_Joints'?joint:main);m.material=ms.length>1?ms:ms[0]}});
 const mx=new THREE.AnimationMixer(md),acts={};for(const n in clips)acts[n]=mx.clipAction(clips[n]);
 const c={o,md,mx,acts,cur:null,lock:0,bone:n=>md.getObjectByName(n)};c.play=(n,{once=false,fade=.18,ts=1}={})=>{const a=acts[n];if(!a)return;if(c.cur===a&&!once)return;a.reset();a.timeScale=ts;a.setLoop(once?THREE.LoopOnce:THREE.LoopRepeat);a.clampWhenFinished=once;if(c.cur&&c.cur!==a)c.cur.crossFadeTo(a,fade,false);a.play();c.cur=a;c.curN=n};if(opt.look)dress(c,opt.look);return c}
function sword(){const g=new THREE.Group(),m=mat(0xd8dde6,{metalness:1,roughness:.25,envMapIntensity:1.4});
 const blade=new THREE.Mesh(new THREE.BoxGeometry(.05,.95,.014),m);blade.position.y=.62;const tip=new THREE.Mesh(new THREE.ConeGeometry(.036,.12,4),m);tip.position.y=1.15;tip.rotation.y=Math.PI/4;tip.scale.z=.3;
 const guard=new THREE.Mesh(new THREE.BoxGeometry(.24,.04,.05),mat(0xb88a3a,{metalness:1,roughness:.35}));guard.position.y=.13;
 const grip=new THREE.Mesh(new THREE.CylinderGeometry(.022,.022,.2,8),mat(0x2a1a12));
 g.add(blade,tip,guard,grip);g.traverse(x=>x.castShadow=true);return g}
function label(txt,col='#f2e6c8',size=64){const c=document.createElement('canvas'),x=c.getContext('2d');x.font=`700 ${size}px Cinzel, Georgia, serif`;const w=Math.ceil(x.measureText(txt).width)+24;c.width=w;c.height=size*1.4;x.font=`700 ${size}px Cinzel, Georgia, serif`;x.textAlign='center';x.textBaseline='middle';x.lineWidth=size/7;x.strokeStyle='rgba(0,0,0,.85)';x.strokeText(txt,w/2,c.height/2);x.fillStyle=col;x.fillText(txt,w/2,c.height/2);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthWrite:false,transparent:true}));s.scale.set(w/c.height*.42,.42,1);s.renderOrder=5;return s}
function marker(ch){const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.fillStyle='#ffd25a';x.strokeStyle='#4a2c00';x.lineWidth=10;x.beginPath();x.arc(64,64,50,0,7);x.fill();x.stroke();x.fillStyle='#3a2400';x.font='900 80px Georgia';x.textAlign='center';x.textBaseline='middle';x.fillText(ch,64,70);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthTest:false,transparent:true}));s.scale.setScalar(.55);s.renderOrder=9;return s}
const svgTex=(svg,vb)=>{const t=new THREE.Texture();const im=new Image();im.onload=()=>{t.image=im;t.needsUpdate=true};im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(' ')}" width="256" height="${Math.round(256*vb[3]/vb[2])}">${svg}</svg>`);t.colorSpace=THREE.SRGBColorSpace;return t};

/* ---------- area building ---------- */
function noiseRock(r,seed){const g=new THREE.IcosahedronGeometry(1,low?3:6),p=g.attributes.position,uv=g.attributes.uv,nr=g.attributes.normal,v=new THREE.Vector3(),f=rnd(seed),o=[f()*9,f()*9,f()*9],cut=[0,1,2,3,4,5,6].map(()=>[new THREE.Vector3(f()-.5,(f()-.35)*.8,f()-.5).normalize(),.62+f()*.22]);
 for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).normalize();let k=1+.16*Math.sin(v.x*2.1+o[0])*Math.sin(v.y*2.6+o[1])*Math.sin(v.z*1.9+o[2]);for(const[n,d]of cut){const c=v.dot(n);if(c*k>d)k+=(d/c-k)*.85}k+=.025*Math.sin(v.x*9+o[1])*Math.sin(v.y*11+o[2])*Math.sin(v.z*8+o[0])+.012*Math.sin(v.x*23+v.y*19)*Math.sin(v.z*27);v.multiplyScalar(k);p.setXYZ(i,v.x*r,v.y*.8*r,v.z*r)}
 // smooth normals shared by position, and box-mapped texture per face
 const acc=new Map(),key=i=>Math.round(p.getX(i)*2e3)+','+Math.round(p.getY(i)*2e3)+','+Math.round(p.getZ(i)*2e3),a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
 for(let i=0;i<p.count;i+=3){a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1).sub(a);c.fromBufferAttribute(p,i+2).sub(a);b.cross(c);const x=Math.abs(b.x),y=Math.abs(b.y),z=Math.abs(b.z);for(let j=i;j<i+3;j++){const k=key(j),t=acc.get(k);t?t.add(b):acc.set(k,b.clone());const X=p.getX(j)/r*.45,Y=p.getY(j)/r*.45,Z=p.getZ(j)/r*.45;y>=x&&y>=z?uv.setXY(j,X,Z):x>=z?uv.setXY(j,Z,Y):uv.setXY(j,X,Y)}}
 for(let i=0;i<p.count;i++){a.copy(acc.get(key(i))).normalize();nr.setXYZ(i,a.x,a.y,a.z)}return g}
function blobGeo(seed,n=4){const f=rnd(seed),parts=[];for(let i=0;i<n;i++){const g=noiseRock(.9+f()*.6,seed*7+i);g.translate((f()-.5)*1.6,(f()-.2)*1.1,(f()-.5)*1.6);parts.push(g)}return mergeGeometries(parts)}
const cvTex=(w,hh,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=hh;draw(c.getContext('2d'),w,hh);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t};
let leafT=null,grassT=null;
const leafTex=()=>leafT||(leafT=cvTex(256,256,(x,w,h)=>{const f=rnd(42);for(let i=0;i<150;i++){const px=20+f()*216,py=20+f()*216,a=f()*6.28,l=14+f()*16;const g=60+f()*70;x.save();x.translate(px,py);x.rotate(a);x.fillStyle=`rgb(${g*.55|0},${g+40|0},${g*.35|0})`;x.beginPath();x.ellipse(0,0,l,l*.42,0,0,7);x.fill();x.strokeStyle='rgba(20,40,10,.5)';x.lineWidth=1.2;x.beginPath();x.moveTo(-l,0);x.lineTo(l,0);x.stroke();x.restore()}}));
const grassTex=()=>grassT||(grassT=cvTex(128,128,(x,w,h)=>{const f=rnd(7);for(let i=0;i<110;i++){const bx=4+f()*120,ht=40+f()*84,lean=(f()-.5)*30,g=70+f()*70;x.strokeStyle=`rgb(${g*.62|0},${g*.82+22|0},${g*.36|0})`;x.lineWidth=1+f()*1.6;x.beginPath();x.moveTo(bx,128);x.quadraticCurveTo(bx+lean*.3,128-ht*.6,bx+lean,128-ht);x.stroke()}}));
function cardCluster(seed,n=26,r=1.3){const f=rnd(seed),gs=[];for(let i=0;i<n;i++){const g=new THREE.PlaneGeometry(1.5,1.5);const d=new THREE.Vector3(f()-.5,f()-.35,f()-.5).normalize();g.lookAt(d);g.rotateZ(f()*6);const off=d.clone().multiplyScalar(r*(.35+f()*.65));g.translate(off.x,off.y,off.z);const nn=g.attributes.normal;for(let k=0;k<nn.count;k++){const v=new THREE.Vector3(g.attributes.position.getX(k),g.attributes.position.getY(k),g.attributes.position.getZ(k)).normalize();nn.setXYZ(k,v.x,v.y,v.z)}gs.push(g)}return mergeGeometries(gs)}
function grassGeo(){const gs=[];for(let i=0;i<3;i++){const g=new THREE.PlaneGeometry(.9,.55);g.translate(0,.275,0);g.rotateY(i*Math.PI/3);gs.push(g)}const m=mergeGeometries(gs),n=m.attributes.normal;for(let k=0;k<n.count;k++)n.setXYZ(k,0,1,0);return m}
const twoSide=m=>{m.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace("#include <normal_fragment_begin>","float faceDirection=1.0;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;")};m.customProgramCacheKey=()=>"two";return m};
function inst(geo,m,list){const im=new THREE.InstancedMesh(geo,m,Math.max(1,list.length));im.count=list.length;im.castShadow=true;im.receiveShadow=true;list.forEach((mx,i)=>im.setMatrixAt(i,mx));return im}
const M4=(x,y,z,s,ry=0,sy=s)=>new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,ry,0)),new THREE.Vector3(s,sy,s));

function groundMat(th){const m=new THREE.MeshStandardMaterial({map:TX[th.base],normalMap:TX[th.base+'N'],roughness:.95,envMapIntensity:th.env});
 m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,{tB:{value:TX.cobble},tC:{value:TX[th.wall]},tint:{value:new THREE.Color(th.tint)}});
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 mask;varying vec3 vM;varying vec2 vW;').replace('#include <begin_vertex>','#include <begin_vertex>\nvM=mask;vW=position.xz;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D tB,tC;uniform vec3 tint;varying vec3 vM;varying vec2 vW;').replace('#include <map_fragment>',`vec2 uw=vW/5.;vec3 ca=texture2D(map,uw).rgb*tint;vec3 cb=texture2D(tB,uw*1.3).rgb;vec3 cc=texture2D(tC,uw*.7).rgb*tint*.8;vec3 col=mix(ca,cb,smoothstep(.25,.75,vM.r));col=mix(col,cc,smoothstep(.3,.8,vM.g));col*=1.-.25*vM.b;diffuseColor.rgb*=col;`).replace('#include <normal_fragment_maps>','vec3 mapN=texture2D(normalMap,vW/5.).xyz*2.-1.;mapN.xy*=normalScale;normal=normalize(tbn*mapN);').replace('vNormalMapUv','vW/5.')};
 m.customProgramCacheKey=()=>'ground'+th.base+th.wall;return m}

function buildArea(A){if(props){scene.remove(props);props.traverse(o=>{if(o.geometry)o.geometry.dispose()})}props=new THREE.Group();scene.add(props);
 const th=TH[A.id]||TH.hub,f=rnd(911+(A.wi+2)*31),g=A.g,Wd=A.w,Hd=A.h,at=(x,y)=>x<0||y<0||x>=Wd||y>=Hd?'#':g[y][x];
 scene.background=th.sky==='hdr'?TX.hdr:new THREE.Color(th.sky);scene.environment=envMap;scene.environmentIntensity=th.env;scene.fog=new THREE.Fog(th.fog,th.near,th.far);
 sun.color.set(th.sun);sun.intensity=th.sunI;hemi.intensity=th.hemi;hemi.color.set(th.sun);
 // ground with a margin of wall around the map
 const PAD=8,gw=Wd+PAD*2,gh=Hd+PAD*2,geo=new THREE.PlaneGeometry(gw*TS,gh*TS,gw*2,gh*2);geo.rotateX(-Math.PI/2);geo.translate((Wd/2)*TS,0,(Hd/2)*TS);
 const p=geo.attributes.position,mask=new Float32Array(p.count*3);
 for(let i=0;i<p.count;i++){const x=p.getX(i)/TS,z=p.getZ(i)/TS;let path=0,wall=0,wet=0,n=0;for(const[dx,dz]of[[-.5,-.5],[0,-.5],[-.5,0],[0,0]]){const c=at(Math.floor(x+dx),Math.floor(z+dz));n++;if(c==='=')path++;if(c==='#')wall++;if(c==='~')wet++}
  mask[i*3]=path/n;mask[i*3+1]=wall/n;mask[i*3+2]=wet/n;const h=wall/n>.6?(.4+Math.sin(x*1.7)*Math.cos(z*1.3)*.35+f()*.15)*wall/n:0;p.setY(i,h-(wet/n)*.5)}
 geo.setAttribute('mask',new THREE.BufferAttribute(mask,3));geo.computeVertexNormals();
 const gm=new THREE.Mesh(geo,groundMat(th));gm.receiveShadow=true;props.add(gm);
 // water
 const water=new THREE.MeshPhysicalMaterial({color:A.id==='w4'?0x3a1628:0x2a5a68,roughness:.04,metalness:0,transparent:true,opacity:.92,envMapIntensity:.9,clearcoat:1});
 const wl=[];for(let y=0;y<Hd;y++)for(let x=0;x<Wd;x++)if(at(x,y)==='~')wl.push(M4((x+.5)*TS,-.18,(y+.5)*TS,1));
 if(wl.length){const wg=new THREE.PlaneGeometry(TS,TS);wg.rotateX(-Math.PI/2);const wi=inst(wg,water,wl);wi.castShadow=false;props.add(wi);const curb=[];for(let y=0;y<Hd;y++)for(let x=0;x<Wd;x++)if(at(x,y)==='~')for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]])if(at(x+dx,y+dy)!=='~'){const cx=(x+.5+dx*.5)*TS,cz=(y+.5+dy*.5)*TS;curb.push(new THREE.Matrix4().compose(new THREE.Vector3(cx,.2,cz),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,dx?Math.PI/2:0,0)),new THREE.Vector3(1,1,1)))}const cg=new THREE.BoxGeometry(TS+.35,.55,.35);props.add(inst(cg,new THREE.MeshStandardMaterial({map:TX.cobble,normalMap:TX.cobbleN,color:0xb8b0a4,roughness:.85}),curb))}
 // walls: props per theme
 const wallTiles=[];for(let y=-PAD;y<Hd+PAD;y++)for(let x=-PAD;x<Wd+PAD;x++){const c=at(x,y);if(c!=='#')continue;const edge=[[1,0],[-1,0],[0,1],[0,-1]].some(([a,b])=>{const n=at(x+a,y+b);return n!=='#'});const far=x<-2||y<-2||x>=Wd+2||y>=Hd+2;if(far&&f()<.55)continue;wallTiles.push({x,y,edge})}
 const rockM=new THREE.MeshStandardMaterial({map:TX.rock,normalMap:TX.rockN,color:new THREE.Color(th.tint).multiplyScalar(A.id==='w2'?1:.85),roughness:.9});
 const rocks=[0,1,2].map(i=>noiseRock(1,i*13+A.wi*5+20)),rl=[[],[],[]];
 const tr=th.tree,trunkM=new THREE.MeshStandardMaterial({map:TX.rock,normalMap:TX.rockN,color:0x6a4e38,roughness:.95});
 const leafM=twoSide(new THREE.MeshStandardMaterial({map:leafTex(),alphaTest:.5,side:THREE.DoubleSide,color:A.id==='hub'?0x7d8f5e:A.id==='w0'?0x6a9a88:0xa0b890,roughness:.85}));
 const trunks=[],leaves=[],pines=[],pillars=[],crystals=[],blocks=[];
 for(const t of wallTiles){const cx=(t.x+.5)*TS,cz=(t.y+.5)*TS,r=f();
  if(tr==='wall'){blocks.push(M4(cx,1.8,cz,1,0,1));continue}
  if(r<(tr==='oak'?.16:tr==='dead'?.3:.42)||!t.edge&&r<(tr==='oak'?.25:.6)){const k=Math.floor(f()*3);rl[k].push(new THREE.Matrix4().compose(new THREE.Vector3(cx+(f()-.5)*.8,.1,cz+(f()-.5)*.8),new THREE.Quaternion().setFromEuler(new THREE.Euler(f()*.4,f()*6,f()*.3)),new THREE.Vector3(1.1+f()*.9,1+f()*1.2,1.1+f()*.9)));continue}
  const s=.8+f()*.5,ry=f()*6,ox=cx+(f()-.5)*.6,oz=cz+(f()-.5)*.6;
  if(tr==='oak'){trunks.push(M4(ox,0,oz,s,ry,s*1.1));leaves.push(M4(ox,3.4*s,oz,s*1.25,ry))}
  else if(tr==='dead'){trunks.push(M4(ox,0,oz,s*.9,ry,s*.95));leaves.push(M4(ox,3.4*s,oz,s*1.1,ry,s*.8))}
  else if(tr==='pine'){trunks.push(M4(ox,0,oz,s*.7,ry,s));pines.push(M4(ox,0,oz,s,ry,s*1.15))}
  else if(tr==='ruin'){pillars.push(M4(ox,0,oz,s,ry,.6+f()*1.6))}
  else if(tr==='crystal'){crystals.push(new THREE.Matrix4().compose(new THREE.Vector3(ox,.6,oz),new THREE.Quaternion().setFromEuler(new THREE.Euler((f()-.5)*.6,ry,(f()-.5)*.6)),new THREE.Vector3(.5*s,(1.5+f()*2)*s,.5*s)))}}
 rl.forEach((l,i)=>l.length&&props.add(inst(rocks[i],rockM,l)));
 if(trunks.length){const tg=new THREE.CylinderGeometry(.12,.24,4,7);tg.translate(0,2,0);props.add(inst(tg,trunkM,trunks))}
 if(leaves.length){const lg=cardCluster(5+A.wi*3,tr==='dead'?10:34,tr==='dead'?1.1:1.6);const li=inst(lg,leafM,leaves);props.add(li)}
 if(pines.length){const parts=[];for(let i=0;i<4;i++){const c=new THREE.ConeGeometry(1.5-i*.3,1.8,9);c.translate(0,1.6+i*1.05,0);parts.push(c)}props.add(inst(mergeGeometries(parts),new THREE.MeshStandardMaterial({color:0x2c4a40,roughness:.95,map:TX.forest}),pines))}
 if(pillars.length){const pg=new THREE.CylinderGeometry(.42,.5,3,10);pg.translate(0,1.5,0);props.add(inst(pg,new THREE.MeshStandardMaterial({map:TX.cobble,normalMap:TX.cobbleN,color:0xe6c99a,roughness:.9}),pillars))}
 if(crystals.length){const cg=new THREE.OctahedronGeometry(1,0);props.add(inst(cg,new THREE.MeshPhysicalMaterial({color:0xb48cff,emissive:0x5a2aa0,emissiveIntensity:.8,roughness:.15,metalness:.1,clearcoat:1}),crystals))}
 if(blocks.length){const bg=new THREE.BoxGeometry(TS,3.6,TS);const bm=new THREE.MeshStandardMaterial({map:TX.rock,normalMap:TX.rockN,color:0x6a6070,roughness:.9});props.add(inst(bg,bm,blocks))}
 // ground clutter on walkable tiles
 const tufts=[];for(let y=0;y<Hd;y++)for(let x=0;x<Wd;x++){const c=at(x,y);if((c==='.'||c==='*')&&f()<(c==='*'?1:.18))for(let k=0;k<(c==='*'?4:1);k++)tufts.push(M4((x+f())*TS,0,(y+f())*TS,.25+f()*.25,f()*6,.2+f()*.3))}
 if(A.id==='hub'||A.id==='w0'){const gl=[];for(let y=0;y<Hd;y++)for(let x=0;x<Wd;x++){const c=at(x,y);if(c==='.'||c==='*')for(let k=0;k<(low?4:10);k++)gl.push(M4((x+f())*TS,0,(y+f())*TS,.55+f()*.4,f()*6,.35+f()*.45))}const gm2=inst(grassGeo(),twoSide(new THREE.MeshStandardMaterial({map:grassTex(),alphaTest:.45,side:THREE.DoubleSide,color:A.id==='hub'?0x8a9560:0x5a8070,roughness:1})),gl);gm2.castShadow=false;props.add(gm2)}
 else if(tufts.length&&A.id!=='w4')props.add(inst(noiseRock(1,77),rockM,tufts.map(m=>m.scale(new THREE.Vector3(.5,.5,.5)))))
 // houses (hub) and fountain
 for(let y=0;y<Hd;y++)for(let x=0;x<Wd;x++)if(at(x,y)==='H')props.add(house(x,y,f));
 // glow lights in dark lands
 if(th.glow){for(let k=0;k<10;k++){const l=new THREE.PointLight(th.glow,6,9,2);l.position.set(f()*Wd*TS,1.2,f()*Hd*TS);props.add(l)}}
 cur={A,th,id:A.id,ents:new Map()};for(const e of A.ents)buildEnt(e);
 ens.forEach(e=>scene.remove(e.c.o));ens=[];for(const r of A.roam)if(!r.dead)addRoamer(r);addElite(A)}

function house(x,y,f){const g=new THREE.Group(),w=3*TS-.6,d=2*TS-.4,h=3.2;g.position.set(x*TS+w/2+.3,0,y*TS+d/2+.2);
 const plaster=new THREE.MeshStandardMaterial({color:0xd9ccb0,roughness:.95,map:TX.forest,normalMap:TX.rockN,normalScale:new THREE.Vector2(.3,.3)});plaster.map=null;
 const body=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),plaster);body.position.y=h/2;const baseM=new THREE.Mesh(new THREE.BoxGeometry(w+.1,.7,d+.1),new THREE.MeshStandardMaterial({map:TX.cobble,normalMap:TX.cobbleN,color:0xaaa498}));baseM.position.y=.35;
 const beam=new THREE.MeshStandardMaterial({color:0x4a3222,roughness:.8});const beams=[];for(const bx of[-w/2,-w/6,w/6,w/2]){const b=new THREE.Mesh(new THREE.BoxGeometry(.18,h,.18),beam);b.position.set(bx,h/2,d/2+.02);beams.push(b)}
 const roofC=[0x7a2f2f,0x2f4a6e,0x3e5a2e][Math.floor(f()*3)],rs=new THREE.Shape();rs.moveTo(-d/2-.5,0);rs.lineTo(0,2.1);rs.lineTo(d/2+.5,0);rs.lineTo(-d/2-.5,0);
 const roof=new THREE.Mesh(new THREE.ExtrudeGeometry(rs,{depth:w+.8,bevelEnabled:false}),new THREE.MeshStandardMaterial({color:roofC,roughness:.85,map:TX.rock}));roof.rotation.y=Math.PI/2;roof.position.set(-w/2-.4,h,0);
 const door=new THREE.Mesh(new THREE.BoxGeometry(.9,1.8,.08),beam);door.position.set(0,.9,d/2+.05);
 const win=new THREE.MeshStandardMaterial({color:0xffd38a,emissive:0xff9a30,emissiveIntensity:.55});const ws=[-w/3,w/3].map(wx=>{const m=new THREE.Mesh(new THREE.BoxGeometry(.7,.6,.06),win);m.position.set(wx,1.9,d/2+.04);return m});
 const chim=new THREE.Mesh(new THREE.BoxGeometry(.5,1.6,.5),new THREE.MeshStandardMaterial({map:TX.cobble,color:0x8a8078}));chim.position.set(w/3,h+1.4,-d/6);
 g.add(body,baseM,...beams,roof,door,...ws,chim);g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});const l=new THREE.PointLight(0xffb060,4,7,2);l.position.set(0,1.9,d/2+1);g.add(l);return g}

const wardMat=c=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{c:{value:new THREE.Color(c)}},vertexShader:"varying float r;void main(){vec4 p=modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*normal);r=1.-abs(dot(n,normalize(-p.xyz)));gl_Position=projectionMatrix*p;}",fragmentShader:"uniform vec3 c;varying float r;void main(){gl_FragColor=vec4(c,.02+.4*pow(r,3.5));}"});
const NPCC={arch:[0x30284a,0xd4a24c],schol:[0x4a2a3a,0xc9a8ff],smith:[0x4a3424,0xc87533],carto:[0x24464e,0x9fd8c8],keeper:[0x5a4424,0xb8e070],lore:[0x2a2a30,0xe8c36a]};
function buildEnt(e){const grp=new THREE.Group(),p=W(e.x+.5,e.y+.5);grp.position.copy(p);const rec={e,g:grp};let lab=null;
 if(e.t==='npc'&&e.k!=='dummy'||e.t==='guard'||e.t==='boss'){
  if(e.t==='npc'){const[c1,c2]=NPCC[e.k]||NPCC.lore;const c=rig(mat(c1),mat(c2),{look:{t:'npc',cloth:'#'+c1.toString(16).padStart(6,'0'),trim:'#'+c2.toString(16).padStart(6,'0'),smith:e.k==='smith',beard:{arch:0xb8b0a4,smith:0x3a2214,keeper:0x6a4a2c}[e.k]||(e.k==='lore'&&e.wi%2?0x8a8278:0),n:e.k==='lore'?e.wi:({arch:0,schol:1,smith:2,carto:3,keeper:4}[e.k]||0)}});grp.add(c.o);c.play(e.k==='smith'?'Sword_Idle':'Idle_Talking_Loop');rec.c=c;
   const nm=e.k==='lore'?G.LORE[e.wi][0]:(G.ART[e.k]||{}).name||'';lab=label(nm);lab.position.y=2.25;grp.add(lab);rec.mk=marker('!');rec.mk.position.y=2.75;rec.mk.visible=false;grp.add(rec.mk);rec.mkc='!'}
  else{const m=G.monOf(e.i),boss=e.t==='boss';const c=rig(mat(0x0b0910,{roughness:.3,metalness:.3,emissive:new THREE.Color(m[1]),emissiveIntensity:.12}),mat(m[1],{emissive:new THREE.Color(m[1]),emissiveIntensity:2.2}),{s:boss?1.7:1.25,look:{t:'foe',glow:m[1],v:boss?3:e.i%3,big:boss}});grp.add(c.o);c.play('Sword_Idle');rec.c=c;
   const ward=new THREE.Mesh(new THREE.SphereGeometry(boss?2:1.3,24,16),wardMat(m[1]));ward.position.y=boss?1.7:1.2;c.o.add(ward);rec.ward=ward;
   const l=new THREE.PointLight(m[1],5,6,2);l.position.y=1.5;c.o.add(l);lab=label(m[0],'#ffb3b3');lab.position.y=boss?3.6:2.7;c.o.add(lab);rec.foe={name:m[0],col:m[1],boss}}}
 else if(e.t==='portal'){const on=e.home||G.unlocked(e.wi*7),col=e.home?0x9fd8ff:on?[0x7fffd0,0xffc070,0xbfe4ff,0xc9a0ff,0xff7a5a][e.wi]:0x333333;
  const ring=new THREE.Mesh(new THREE.TorusGeometry(1.2,.22,12,40),new THREE.MeshStandardMaterial({map:TX.rock,normalMap:TX.rockN,color:0x8a8490}));ring.position.y=1.45;
  const disk=new THREE.Mesh(new THREE.CircleGeometry(1.05,40),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:on?.55:.85,side:THREE.DoubleSide}));disk.position.y=1.45;
  grp.add(ring,disk);ring.castShadow=true;if(on){const l=new THREE.PointLight(col,8,8,2);l.position.set(0,1.5,.6);grp.add(l)}rec.spin=disk;lab=label(e.home?'Haven':G.WORLDS[e.wi].name,on?'#f2e6c8':'#9a8f80',52);lab.position.y=3.1;grp.add(lab)}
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
function placeCam(k){const p=G.S.pos,t=W(p.x,p.y,1.35);camTarget.lerp(t,k);const off=new THREE.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));let dd=dist;const A=cur&&cur.A,wall=A&&(A.id==="hub"?"Hh":A.id==="w4"?"#":"");if(wall)for(let s=.6;s<dist+.4;s+=.3){const x=Math.floor((camTarget.x+off.x*s)/TS),y=Math.floor((camTarget.z+off.z*s)/TS),c=(A.g[y]||[])[x];if(c&&wall.includes(c)&&camTarget.y+off.y*s<(A.id==="hub"?6:4)){dd=Math.max(1.6,s-.5);break}}camPos.copy(camTarget).addScaledVector(off,dd);cam.position.lerp(camPos,k);cam.lookAt(camTarget)}

function adapt(d){if(document.hidden||d>.3)return;slowT=slowT*.97+d*.03;if(++fastF>90&&slowT>.031&&PR>.6){fastF=0;PR=Math.max(.6,PR*.8);R.setPixelRatio(PR);size()}}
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
 const p=G.S.pos;sun.position.copy(W(p.x,p.y)).add(new THREE.Vector3(14,26,10));sun.target.position.copy(W(p.x,p.y));
 placeCam(1-Math.pow(.0001,raw));R.render(scene,cam);updateFloat();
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
function attack(){if(dead||H.roll>0||H.atk>0||cast)return;H.atk=.62;hero.play('Sword_Attack',{once:true,fade:.06,ts:1.4});G.sfx('zap');const t=target(1.8);if(t)H.face=Math.atan2(t.x-G.S.pos.x,t.y-G.S.pos.y);
 setTimeout(()=>{if(dead)return;let hit=0;for(const e of ens){if(e.dead)continue;const dx=e.x-G.S.pos.x,dy=e.y-G.S.pos.y,d=Math.hypot(dx,dy);if(d>1.7)continue;const fwd=(dx*Math.sin(H.face)+dy*Math.cos(H.face))/(d||1);if(fwd<.2)continue;
  hit=1;const n=swordDmg();if(e.kind==='elite'&&fight)continue;if(e.kind!=='roam'&&!(e.open>0)){float(e,'Warded: cast first','ward');G.sfx('nope');continue}
  if(e.kind!=='roam'&&--e.cuts<=0)e.open=.01;if(e.kind==='elite')eliteHit(Math.round(n*.6),true,true);else hurtFoe(e,e.kind==='roam'?n:Math.round(n*.6),'#e8e0d0')}
  if(!hit)swingAtEnt()},260)}
const swordDmg=()=>10+G.S.up.w*3+G.pp('d');
// things that are not fighting: the training dummy and resting guardians
function swingAtEnt(){for(const[e,r]of cur.ents){if(e.t!=='guard'&&e.t!=='boss'&&e.k!=='dummy')continue;if(fight&&fight.e===e)continue;const dx=e.x+.5-G.S.pos.x,dy=e.y+.5-G.S.pos.y,d=Math.hypot(dx,dy);if(d>1.8||(dx*Math.sin(H.face)+dy*Math.cos(H.face))/(d||1)<.2)continue;const who={c:{o:r.g}};
  if(e.k==='dummy'){float(who,'-'+swordDmg(),'dmg');burst(W(e.x+.5,e.y+.5,1.3),'#c9b080',14,2.5);G.sfx('hit');r.wob=1}else if(!G.cleared(e.i)){float(who,'Press E to challenge','ward');G.sfx('nope')}return}}
function target(range=9){let best=null,bd=range;for(const e of ens){if(e.dead||(e.kind==='elite'?!!fight:e.kind!=='roam'&&!(fight&&fight.en===e)))continue;const d=Math.hypot(e.x-G.S.pos.x,e.y-G.S.pos.y);if(d<bd){bd=d;best=e}}return best}
function hurtHero(n,from){if(dead||H.roll>0.05)return float(hero,'Dodged','ward');hero.hp=Math.max(0,hero.hp-n);H.hurt=.35;if(H.atk<=0&&H.roll<=0)hero.play('Hit_Chest',{once:true,fade:.05});G.sfx('thud');float(hero,'-'+n,'hurt');ui.flash.classList.remove('on');void ui.flash.offsetWidth;ui.flash.classList.add('on');hudHero();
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
function hurtFoe(e,n,col){if(e.kind==='elite')return eliteHit(n,true);e.hp=Math.max(0,e.hp-n);float(e,'-'+n,'dmg');burst(W(e.x,e.y,1.2),col||e.col,14,2.5);if(e.st!=='wind'){e.c.play('Hit_Chest',{once:true,fade:.05});e.st='stagger';e.t=.35}G.sfx('hit');if(fight&&fight.en===e)hudFoe();if(e.hp<=0)killFoe(e)}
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
function shoot(t,dm,streak){const col=new THREE.Color(G.WPC[G.S.up.w]),o=new THREE.Mesh(new THREE.SphereGeometry(.22,16,12),new THREE.MeshBasicMaterial({color:col}));const l=new THREE.PointLight(col,10,6,2);o.add(l);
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
export function perf(n=60){const gl=R.getContext(),px=new Uint8Array(4);const t=performance.now();for(let i=0;i<n;i++){R.render(scene,cam);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)}return{ms:+((performance.now()-t)/n).toFixed(1),calls:R.info.render.calls,tris:R.info.render.triangles,low}}
