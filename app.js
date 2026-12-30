import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

const $=i=>document.getElementById(i), V=(x,y,z)=>new T.Vector3(x,z,-y);   // plan metres (x along the front, y to the back, z up)
const small=Math.min(innerWidth,innerHeight)<600, calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const R=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
R.setPixelRatio(Math.min(devicePixelRatio,small?1.6:2));R.toneMapping=T.AgXToneMapping;R.shadowMap.enabled=true;R.shadowMap.type=T.PCFShadowMap;R.shadowMap.autoUpdate=false;
$('v').append(R.domElement);
const S=new T.Scene(),C=new T.PerspectiveCamera(42,1,.6,1600),O=new OrbitControls(C,R.domElement);
O.enableDamping=!calm;O.dampingFactor=.08;O.maxPolarAngle=1.52;O.minDistance=6;O.maxDistance=190;O.zoomSpeed=.8;
const pm=new T.PMREMGenerator(R);S.environment=pm.fromScene(new RoomEnvironment(),.04).texture;
const sun=new T.DirectionalLight('#ffe9cc',3.2);sun.castShadow=true;sun.shadow.mapSize.set(small?2048:4096,small?2048:4096);sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;
Object.assign(sun.shadow.camera,{left:-42,right:42,top:36,bottom:-36,near:1,far:170});S.add(sun,sun.target);sun.target.position.copy(V(10,-2,0));
const sky=new T.HemisphereLight('#cfe2f2','#8f8672',.9);S.add(sky);
const lamp=[0,1,2].map(()=>{const l=new T.PointLight('#ffd9ad',0,11,1.6);S.add(l);return l});
const G={};let P,mode='outside',eve=false,walk=null;

const el=R.domElement;
/* sky dome */
const dome=new T.Mesh(new T.SphereGeometry(1200,32,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{a:{value:new T.Color()},b:{value:new T.Color()}},vertexShader:'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 p;uniform vec3 a,b;void main(){gl_FragColor=vec4(mix(a,b,pow(clamp(p.y*1.6,0.,1.),.6)),1.);\n#include <colorspace_fragment>\n}'}));S.add(dome);

function setLight(){
  const inside=!!walk;
  document.body.classList.toggle('eve',eve);document.body.classList.toggle('in',inside);
  sun.color.set(eve?'#ff9d5c':'#ffe9cc');sun.intensity=eve?.5:3.2;sun.position.copy(sun.target.position).add(eve?V(-60,-40,16):V(-48,-52,58));
  sky.intensity=eve?.35:.9;sky.color.set(eve?'#6f7fae':'#cfe2f2');S.environmentIntensity=inside?(eve?.4:.85):(eve?.22:.55);
  dome.material.uniforms.a.value.set(eve?'#e8a274':'#e3edf2');dome.material.uniforms.b.value.set(eve?'#2c3a63':'#6fa3cc');S.fog=new T.Fog(eve?'#a98078':'#dbe6ec',170,900);
  R.toneMappingExposure=inside?1.15:eve?1.25:1.05;
  glow.forEach(m=>m.emissiveIntensity=eve||inside?m.userData.e*(eve?2.2:1.2):.25);
  panes.forEach(m=>{m.emissive.set('#ffc583');m.emissiveIntensity=eve?.9:0});
  lamp.forEach((l,i)=>l.intensity=inside?(eve?16:7)*(i?0:1):0);
  R.shadowMap.needsUpdate=true;
}
const glow=[],panes=[],cut=new T.Plane(new T.Vector3(0,-1,0),99);let planted;

/* loading, with the bytes counted */
const files={ground: 4307146, first: 4626538, outside: 6740574},got={};
self.createImageBitmap=undefined;   // load the pictures inside the models as plain images, which the page's rules allow
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
async function get(k){
  const r=await fetch(k+'.json');if(!r.ok)throw Error(k+' '+r.status);
  const rd=r.body.getReader(),parts=[];let n=0;
  for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);n+=value.length;got[k]=n;
    const a=Object.values(got).reduce((x,y)=>x+y,0),t=Object.values(files).reduce((x,y)=>x+y,0);$('pb').firstElementChild.style.width=Math.min(98,a/t*100)+'%';$('pt').textContent='Loading the building, '+Math.min(99,Math.round(a/t*100))+'%'}
  const s=atob(JSON.parse(await new Blob(parts).text())),u=new Uint8Array(s.length);for(let i=0;i<u.length;i++)u[i]=s.charCodeAt(i);
  const g=await loader.parseAsync(u.buffer,'');return g.scene;
}
function prep(root,k){
  const tl=new T.TextureLoader();
  root.traverse(o=>{if(!o.isMesh)return;const m=o.material,n=m.name;let p=o.parent;while(p&&p.parent!==root&&p.parent)p=p.parent;
    m.side=T.DoubleSide;m.shadowSide=T.DoubleSide;const clear=m.transparent||/glass|sheer|crys|smoke/.test(n);
    o.castShadow=!clear&&!/ground|ctx/.test(o.name);o.receiveShadow=!clear;
    if(m.map){m.map.anisotropy=8}
    if(/led|spot|lin$|shade|sign|lit/.test(n)&&!/linen|line$/.test(n)){if(!m.emissive.getHex())m.emissive.set('#ffd9a8');m.userData.e=/shade|sign/.test(n)?.7:1.6;glow.push(m)}
    if(k==='outside'&&/^W_(glass|room|curt)/.test(n)){if(/glass/.test(n)){m.transparent=true;m.opacity=.55;m.color.set('#53656b');m.roughness=.08;m.metalness=.3;m.envMapIntensity=2}panes.push(m)}
    if(/glass|sheer/.test(n))m.depthWrite=false;
    if(/^[gf](wall|floor|ceil)__/.test(o.name)&&o.geometry.attributes.uv1){const t=tl.load('ao/'+o.name+'.webp',()=>{});t.flipY=false;t.channel=1;const c=m.clone();c.userData=m.userData;c.aoMap=t;c.aoMapIntensity=1;o.material=c}
  });
  const by={};root.children.slice().forEach(c=>{const key=(c.name||'').replace(/__.*/,'');by[key]=c});return by;
}
/* palms and trees, simple shapes repeated */
function plants(ins){
  const mk=(parts)=>{const pos=[],col=[];const add=(a,b,c,h)=>{pos.push(...a,...b,...c);const k=new T.Color(h);for(let i=0;i<3;i++)col.push(k.r,k.g,k.b)};parts(add);const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.computeVertexNormals();return g};
  let sd=7;const rn=()=>(sd=(sd*16807)%2147483647)/2147483647;
  const trunk=(add,H,r0,r1,c)=>{for(let i=0;i<7;i++){const a=i/7*6.283,b=(i+1)/7*6.283,p=(t,r,y)=>[Math.cos(t)*r,y,Math.sin(t)*r];add(p(a,r0,0),p(a,r1,H),p(b,r0,0),c);add(p(b,r0,0),p(a,r1,H),p(b,r1,H),c)}};
  const palm=H=>mk(add=>{trunk(add,H,.19,.11,'#8f8370');const g=['#4c7431','#5f8a3b','#3d6329'];
    for(let k=0;k<20;k++){const az=k*2.399,e0=1.25-1.75*Math.pow(k/20,.9),L=2.8;let p=[0,H,0],e=e0;for(let i=0;i<7;i++){const st=L/7,q=[p[0]+Math.cos(az)*Math.cos(e)*st,p[1]+Math.sin(e)*st,p[2]+Math.sin(az)*Math.cos(e)*st],w=t=>.44*Math.sin(Math.PI*Math.min(1,.12+t*.88)),s=[-Math.sin(az),0,Math.cos(az)];
      for(const d of[1,-1]){const a=w(i/7),b=w((i+1)/7),A=[p[0]+s[0]*a*d,p[1]-a*.55,p[2]+s[2]*a*d],B=[q[0]+s[0]*b*d,q[1]-b*.55,q[2]+s[2]*b*d];add(p,q,A,g[k%3]);add(q,B,A,g[(k+1)%3])}p=q;e-=.28}}});
  const tree=()=>mk(add=>{trunk(add,1.5,.07,.04,'#6d5a45');const g=['#4a7a30','#5c8d3c','#3d6829','#6b9a48'];for(let i=0;i<230;i++){const a=rn()*6.283,u=rn()*2-1,r=Math.pow(rn(),.4),s=Math.sqrt(1-u*u),c=[Math.cos(a)*s*r*.95,2.05+u*r*.85,Math.sin(a)*s*r*.95],w=.2+.14*rn(),v=()=>c.map(x=>x+(rn()-.5)*2*w);add(v(),v(),v(),g[i%4])}});
  const geo={palm0:palm(8.7),palm1:palm(6.4),palm2:palm(5),tree:tree()},grp=new T.Group(),mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.75}),d=new T.Object3D();
  for(const k in geo)for(const near of[1,0]){const l=ins.filter(i=>i[0]===k&&(Math.hypot(i[1][0]-10,i[1][1]+5)<48)==near);if(!l.length)continue;const m=new T.InstancedMesh(geo[k],mat,l.length);l.forEach((i,j)=>{d.position.copy(V(...i[1]));d.scale.setScalar(i[2]);d.rotation.y=i[3];d.updateMatrix();m.setMatrixAt(j,d.matrix)});m.castShadow=!!near;m.receiveShadow=!!near;m.frustumCulled=false;m.userData.near=near;grp.add(m)}
  return grp;
}

/* views */
const views={outside:[['Front',[-5.6,-19.5,2.2],[11,-1,3.2]],['Entrance',[17.6,-15,2.2],[16.2,0,2.6]],['Corner',[33.4,-25,3.6],[15.5,-1,3.4]],['Gate',[35.2,-15.6,2.1],[17.5,-6.6,2.6]],['Back',[30,18,2.6],[8,6,3.4]],['Above',[41,-37,26],[12.5,-3.5,.5]]],
 'first-floor':[['Whole floor',[11,-9.5,27],[11,2.6,3.3]],['Lounge end',[25.5,-8,15],[17,2.4,3.3]],['Lagoon end',[-5.5,-8,16],[4,3.4,3.3]]],
 'ground-floor':[['Whole floor',[11.8,-8.5,23.5],[11.8,2.5,0]],['Reception',[17.5,-5,9],[17,2.2,0]],['Lagoon end',[-4,-6,13],[4.5,3.6,0]]]};
let fly=null;
function goto(p,t,now){hideTag();const a=V(...p),b=V(...t);if(innerWidth<innerHeight&&mode!=='outside'&&p[2]>20){b.copy(V(t[0]+2.2,t[1],t[2]));a.copy(V(t[0]+14,t[1],t[2]+45))}else if(innerWidth<innerHeight){a.sub(b).multiplyScalar(Math.min(2.1,1.55*Math.sqrt(innerHeight/innerWidth))).add(b)}
  if(now||calm){C.position.copy(a);O.target.copy(b);fly=null}else fly={p0:C.position.clone(),t0:O.target.clone(),p1:a,t1:b,s:performance.now()}}
function show(){
  const w=walk?walk.f:null,o=mode==='outside'&&!walk;
  G.o.ebody.visible=G.o.eroof.visible=o;const gr=!o&&(w?w==='g':true),fi=w?w==='f':mode==='first-floor';
  for(const k in G.g)G.g[k].visible=gr;for(const k in G.f)G.f[k].visible=fi;if(G.g.gceil)G.g.gceil.visible=w==='g';if(G.f.fceil)G.f.fceil.visible=w==='f';
  if(G.g.gcap)G.g.gcap.visible=mode==='ground-floor'&&!w;if(G.f.fcap)G.f.fcap.visible=mode==='first-floor'&&!w;
  R.clippingPlanes=!o&&!w?[cut]:[];cut.constant=mode==='first-floor'?5.451:2.151;planted.children.forEach(m=>{if(m.userData.near)m.visible=o});
}
function setMode(m,now){
  if(!views[m])m='outside';leave(true);mode=m;show();[...$('tabs').children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===m));
  $('sub').replaceChildren(...views[m].map((v,i)=>{const b=document.createElement('button');b.textContent=v[0];b.setAttribute('aria-pressed',i===0);b.onclick=()=>{[...$('sub').children].forEach(x=>x.setAttribute('aria-pressed',x===b));goto(v[1],v[2])};return b}));
  const f=m==='outside'?null:m==='first-floor'?'f':'g';setFloor(f);
  $('hint').textContent=f?(mouse?'Point at a room to see its name. Click to step inside.':'Tap a room to see its name.'):'Drag to turn, scroll or pinch to zoom.';
  O.minDistance=f?3:6;goto(views[m][0][1],views[m][0][2],now);setLight();
}
/* room names: shown for the room under the mouse, or the room that was tapped */
const tag=$('tag'),mouse=matchMedia('(hover:hover) and (pointer:fine)').matches,full=n=>n==='Bath'?'Bathroom':n;
let floor=null,press=null,downs=0;const ray=new T.Raycaster();
const inside=(r,x,y)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const[a,b]=r[i],[u,v]=r[j];if((b>y)!==(v>y)&&x<(u-a)*(y-b)/(v-b)+a)c=!c}return c};
function roomAt(cx,cy){   // follow the line of sight down through the open top of the floor, and stop at the first wall
  if(!floor)return -1;ray.setFromCamera(new T.Vector2(cx/innerWidth*2-1,1-cy/innerHeight*2),C);const o=ray.ray.origin,d=ray.ray.direction,z=floor==='f'?3.3:0;if(d.y>-.02)return -1;
  let t=Math.max(0,(z+2.15-o.y)/d.y),k=-1;const end=(z-o.y)/d.y;
  for(;t<=end;t+=.06){const x=o.x+d.x*t,y=-(o.z+d.z*t);if(P[floor].walls.some(w=>inside(w,x,y)))break;
    let best=1e9,n=-1;P[floor].rooms.forEach(([,b],i)=>{const a=(b[2]-b[0])*(b[3]-b[1]);if(x>b[0]&&x<b[2]&&y>b[1]&&y<b[3]&&a<best){best=a;n=i}});if(n>=0)k=n}
  return k}
function hideTag(){tag.hidden=true;el.style.cursor=''}
function showTag(i,x,y,touch){
  if(i<0)return hideTag();const n=full(P[floor].rooms[i][0]);
  if(tag.dataset.i!==floor+i+touch){tag.dataset.i=floor+i+touch;const b=document.createElement('b');b.textContent=n;tag.replaceChildren(b);
    if(touch){const g=document.createElement('button');g.textContent='Step inside';g.setAttribute('aria-label','Step inside '+n);const f=floor;g.onclick=()=>enter(f,i);tag.append(g)}}
  tag.className=touch?'tap':'';tag.hidden=false;const w=tag.offsetWidth/2+10;
  tag.style.left=Math.max(w,Math.min(innerWidth-w,x))+'px';tag.style.top=Math.max(tag.offsetHeight+12,y-(touch?26:18))+'px';if(!touch)el.style.cursor='pointer'}
function setFloor(f){floor=f;hideTag();document.body.classList.toggle('floor',!!f);const q=$('room');q.classList.toggle('kb',!!f);q.hidden=!f;
  if(f){const o=new Option('Go to a room','');q.replaceChildren(o,...P[f].rooms.map(([t],k)=>new Option(full(t),k)));q.value=''}}

/* walking inside */
const starts={g:{Reception:[18.7,2.35,14.6,1.6],Corridor:[18.6,3.85,6,3.85],Stair:[19.8,3.6,22.4,1.0],Lobby:[6.2,3.85,5,3.6]},f:{'Guest lounge':[19.3,2.8,16.6,-.4],Terrace:[20.6,-.65,24,-.8],Stair:[19.7,3.6,22,2],Lobby:[19.2,3.95,2,3.95]}};
const solid=(f,x,y)=>{const D=P[f];const inp=(r)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const[a,b]=r[i],[u,v]=r[j];if((b>y)!==(v>y)&&x<(u-a)*(y-b)/(v-b)+a)c=!c}return c};
  if(D.win.some(w=>x>w[0]&&x<w[2]&&y>w[1]&&y<w[3]))return true;if(D.walls.some(inp)&&!D.holes.some(inp))return true;
  if(f==='g')return y<.3||y>7.6||x<.3||x>23.3||(x>19.36&&x<23.4&&y<3.2);return x<-1.4||x>23.4||y<-1.15||y>8.95||(x>20.15&&y>.05&&y<3.2)};
const free=(f,x,y)=>{for(let a=0;a<8;a++)if(solid(f,x+.2*Math.cos(a*.785),y+.2*Math.sin(a*.785)))return false;return true};
function enter(f,i){
  const[n,b]=P[f].rooms[i];let s=starts[f][n];
  if(!s){const cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2;const bed=P[f].beds.find(q=>q[0]>b[0]&&q[0]<b[2]&&q[1]>b[1]&&q[1]<b[3]),[tx,ty]=bed||[cx,cy];let best=[-1];for(let x=b[0]+.45;x<b[2]-.3;x+=.25)for(let y=b[1]+.45;y<b[3]-.3;y+=.25){if(!free(f,x,y))continue;const d=Math.hypot(x-tx,y-ty);if(d>best[0]&&P[f].door.every(q=>Math.hypot(q[0]-x,q[1]-y)>.95)&&P[f].stuff.every(q=>x<q[0]-.18||x>q[2]+.18||y<q[1]-.18||y>q[3]+.18))best=[d,x,y]}s=[best[1]??cx,best[2]??cy,tx,ty]}
  walk={f,i,x:s[0],y:s[1],h:Math.atan2(s[3]-s[1],s[2]-s[0]),t:-.06};mode=f==='g'?'ground-floor':'first-floor';[...$('tabs').children].forEach(q=>q.setAttribute('aria-pressed',q.dataset.m===mode));
  O.enabled=false;C.near=.08;C.fov=innerWidth<innerHeight?78:66;C.updateProjectionMatrix();setFloor(null);$('sub').hidden=true;$('exit').hidden=$('pad').hidden=$('room').hidden=false;
  $('room').replaceChildren(...P[f].rooms.map(([t],k)=>{return new Option(full(t),k)}));$('room').value=i;$('hint').textContent='Drag to look around. Arrow keys, or click the floor, to walk.';
  show();setLight();light();
}
function light(){const z=(walk.f==='f'?3.3:0)+2.45;const r=P[walk.f].rooms.find(([,b])=>walk.x>b[0]&&walk.x<b[2]&&walk.y>b[1]&&walk.y<b[3]);if(r){const b=r[1];lamp[0].position.copy(V((b[0]+b[2])/2,(b[1]+b[3])/2,z));const k=P[walk.f].rooms.indexOf(r);if(+$('room').value!==k)$('room').value=k}}
function leave(q){if(!walk)return;walk=null;O.enabled=true;C.near=.6;C.fov=42;C.updateProjectionMatrix();$('sub').hidden=false;$('exit').hidden=$('pad').hidden=$('room').hidden=true;if(!q)setMode(mode,true)}
$('exit').onclick=()=>leave();$('room').onchange=e=>{if(e.target.value!=='')enter(walk?walk.f:floor,+e.target.value)};
const key={};const K={ArrowUp:'f',w:'f',W:'f',ArrowDown:'b',s:'b',S:'b',ArrowLeft:'l',ArrowRight:'r',a:'sl',A:'sl',d:'sr',D:'sr'};
addEventListener('keydown',e=>{if(e.target.tagName==='SELECT')return;if(e.key==='Escape')leave();if(K[e.key]&&walk){key[K[e.key]]=1;e.preventDefault()}});addEventListener('keyup',e=>{if(K[e.key])key[K[e.key]]=0});addEventListener('blur',()=>{for(const k in key)key[k]=0});
for(const b of $('pad').children){const k=b.dataset.k;b.onpointerdown=e=>{key[k]=1;b.setPointerCapture(e.pointerId)};b.onpointerup=b.onpointercancel=()=>key[k]=0;b.onclick=e=>{if(!e.detail)step(k,.35)}}
let drag=null;
el.addEventListener('pointerdown',e=>{downs++;press=floor&&downs===1&&e.button===0?{x:e.clientX,y:e.clientY}:null});
el.addEventListener('pointermove',e=>{if(!floor)return;if(press&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>8){press=null;hideTag()}
  if(e.pointerType==='mouse'){if(e.buttons){if(!press)hideTag()}else showTag(roomAt(e.clientX,e.clientY),e.clientX,e.clientY,false)}});
el.addEventListener('pointerup',e=>{downs=Math.max(0,downs-1);const p=press;press=null;if(!p||!floor)return;const i=roomAt(e.clientX,e.clientY);if(e.pointerType==='mouse'){if(i>=0){drag=null;enter(floor,i)}}else showTag(i,e.clientX,e.clientY,true)});
el.addEventListener('pointercancel',()=>{downs=0;press=null});el.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')hideTag()});el.addEventListener('wheel',hideTag,{passive:true});
el.addEventListener('pointerdown',e=>{if(walk){drag={x:e.clientX,y:e.clientY,m:0};el.setPointerCapture(e.pointerId)}else fly=null});
el.addEventListener('pointermove',e=>{if(!walk||!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.m+=Math.abs(dx)+Math.abs(dy);drag.x=e.clientX;drag.y=e.clientY;walk.h+=dx*.0042;walk.t=Math.max(-1.1,Math.min(1,walk.t+dy*.0042))});
el.addEventListener('pointerup',e=>{if(walk&&drag&&drag.m<8){const r=new T.Raycaster();r.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),C);const z0=walk.f==='f'?3.3:0,d=r.ray.direction;if(d.y<-.03){const t=(z0-r.ray.origin.y)/d.y,p=r.ray.at(t,new T.Vector3());walk.to=[p.x,-p.z]}}drag=null});
function move(dx,dy){if(free(walk.f,walk.x+dx,walk.y+dy)){walk.x+=dx;walk.y+=dy;return true}if(free(walk.f,walk.x+dx,walk.y)){walk.x+=dx;return Math.abs(dx)>.002}if(free(walk.f,walk.x,walk.y+dy)){walk.y+=dy;return Math.abs(dy)>.002}return false}
function step(k,d){const c=Math.cos(walk.h),s=Math.sin(walk.h);if(k==='f')move(c*d,s*d);if(k==='b')move(-c*d,-s*d);if(k==='sl')move(-s*d,c*d);if(k==='sr')move(s*d,-c*d);if(k==='l')walk.h+=d*.9;if(k==='r')walk.h-=d*.9}
$('light').onclick=()=>{eve=!eve;$('light').setAttribute('aria-pressed',eve);setLight()};
$('tabs').onclick=e=>{const m=e.target.dataset?.m;if(m){if(location.hash==='#'+m)setMode(m);else location.hash=m}};
addEventListener('hashchange',()=>P&&setMode(location.hash.slice(1)||'outside'));
function size(){R.setSize(innerWidth,innerHeight);C.aspect=innerWidth/innerHeight;C.updateProjectionMatrix()}addEventListener('resize',size);size();
let last=performance.now();const q=new T.Vector3();
function frame(now){
  const dt=Math.min(.05,(now-last)/1000);last=now;
  if(walk){for(const k in key)if(key[k]){step(k,(k==='l'||k==='r'?1.7:1.8)*dt);walk.to=null}
    if(walk.to){const dx=walk.to[0]-walk.x,dy=walk.to[1]-walk.y,d=Math.hypot(dx,dy),m=Math.min(d,2.2*dt);if(d<.06||!move(dx/d*m,dy/d*m))walk.to=null}
    light();C.position.copy(V(walk.x,walk.y,(walk.f==='f'?3.3:0)+1.58));q.copy(V(Math.cos(walk.h)*Math.cos(walk.t),Math.sin(walk.h)*Math.cos(walk.t),Math.sin(walk.t)));C.lookAt(q.add(C.position))}
  else{if(fly){let t=Math.min(1,(now-fly.s)/1300);const e=t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;C.position.lerpVectors(fly.p0,fly.p1,e);O.target.lerpVectors(fly.t0,fly.t1,e);if(t===1)fly=null}O.update();if(C.position.y<.6)C.position.y=.6}
  R.render(S,C);
}
try{
  const[p,g,f,o]=await Promise.all([fetch('plan.json').then(r=>r.json()),get('ground'),get('first'),get('outside')]);
  P=p;planted=plants(p.ins);S.add(g,f,o,planted);G.g=prep(g,'ground');G.f=prep(f,'first');G.o=prep(o,'outside');
  setMode(location.hash.slice(1)||'outside',true);R.setAnimationLoop(frame);$('load').style.opacity=0;setTimeout(()=>$('load').hidden=true,520);
  window.view={roomAt,C,V,enter,setMode,P,get walk(){return walk},R};
}catch(e){$('pt').textContent='The model did not load. Refresh the page to try again.';console.error(e)}
