import {enterQuiz,leaveQuiz,syncQuiz,expanded} from './cabin-quiz.js';
import {dress} from './plush.js';
import {garden,ground} from './garden.js';
import {connect,net} from './multiplayer.js';
import {stations,near,allowed,spawn} from './park.js';
import * as T from './three.js';

const $ = id => document.getElementById(id);
const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
const scene = new T.Scene(), camera = new T.PerspectiveCamera(69,1,.045,650);
const renderer = new T.WebGLRenderer({antialias:true, powerPreference:'high-performance'});
document.body.append(renderer.domElement);
function resize(){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
  renderer.setSize(innerWidth,innerHeight);
  camera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
}
resize();
addEventListener('resize',resize);
let seed=784;
const random=()=> (seed=seed*16807%2147483647)/2147483647;
const PI=Math.PI, up=V(0,1,0);
scene.fog=new T.FogExp2(0x635a99,.0093);
scene.add(new T.HemisphereLight(0xbfd7ff,0x8c9ae7,1.54));
const sun=new T.DirectionalLight(0xffd4a1,1.72);
sun.position.set(10,35,50);
scene.add(sun);

// Paint the sky in view directions so the horizon stays fixed on steep drops.
const sky=new T.Mesh(new T.SphereGeometry(520,48,28),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,
  vertexShader:'varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 dir;
  void main(){
    vec3 d=normalize(dir);
    vec3 c=mix(vec3(1.,.52,.44),vec3(.28,.24,.58),smoothstep(.0,.24,d.y));
    c=mix(c,vec3(.035,.097,.31),smoothstep(.18,.62,d.y));
    c=mix(c,vec3(.009,.026,.14),smoothstep(.5,1.,d.y));
    float m=length(d-normalize(vec3(.29,.49,-1.)));
    c+=vec3(.48,.32,.12)*exp(-m*6.);
    c=mix(c,vec3(1.,.98,.86),1.-smoothstep(.069,.071,m));
    float wave=.48+.12*sin(5.*d.x+3.*d.z)+.034*sin(d.x*15.);
    float aurora=exp(-abs(d.y-wave)*13.)*(.65+.35*sin(d.x*98.+d.z*21.));
    c+=vec3(.0,.38,.28)*aurora;
    vec2 v=vec2(atan(d.x,d.z),asin(d.y))*117.;
    float stars=fract(sin(dot(floor(v),vec2(41.31,71.12)))*4365.);
    c+=smoothstep(.967,1.,stars)*(1.-smoothstep(.01,.17,length(fract(v)-.5)));
    gl_FragColor=vec4(c,1.);
  }`
}));
scene.add(sky);
const boxG=new T.BoxGeometry(), ballG=new T.SphereGeometry(1,16,12);
const pineG=new T.ConeGeometry(1,1,8), poleG=new T.CylinderGeometry(1,1,1,8);
const materials=new Map(), batches=new Map();
function paint(color){
  if(!materials.has(color)) materials.set(color,typeof color==='string'
    ? new T.MeshBasicMaterial({color})
    : new T.MeshStandardMaterial({color,flatShading:true}));
  return materials.get(color);
}
function shape(parent,geo,color,x,y,z,w,h,d,rx=0,ry=0,rz=0){
  const mesh=new T.Mesh(geo,paint(color));
  mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.rotation.set(rx,ry,rz);
  if(parent) parent.add(mesh);
  else {
    const key=geo.id+':'+mesh.material.id;
    if(!batches.has(key)) batches.set(key,[]);
    batches.get(key).push(mesh);
  }
  return mesh;
}
const box=(...args)=>shape(args.shift(),boxG,...args);
const ball=(...args)=>shape(args.shift(),ballG,...args);
function beam(a,b,r,color){
  const mid=a.clone().lerp(b,.5);
  const obj=shape(null,poleG,color,...mid.toArray(),r,a.distanceTo(b),r);
  obj.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize());
}
const snow=0xe4f3ff, gold='#ffdf89', steel=0x274469, red=0xb91e30;
const path=new T.CatmullRomCurve3([
 [0,8,0],[0,8,-11],[0,15,-31],[1,49,-63],[4,55,-73],
 [9,51,-81],[16,13,-94],[24,4,-101],[32,3,-105],[49,7,-100],
 [61,15,-78],[55,17,-58],[31,6,-35],[26,5,-15],[44,13,9],
 [65,9,30],[57,5,53],[28,9,67],[-6,24,65],[-32,27,51],
 [-52,6,36],[-65,4,12],[-64,12,-19],[-52,19,-27],[-44,20,-14],[-43,20,4],[-42,16,19],
 [-39,7,32],[-10,8,39],[-1,8,20],[0,8,9]
].map(p=>V(...p)),true);
path.arcLengthDivisions=3500;
const length=path.getLength();
// Anchor the heartline roll to the straight above the western forest.
function atZ(z){
  let i=0;
  while(i<1000){
    const v=path.getPointAt(i/1000);
    if(v.x> -51&&v.x< -36&&v.z>=z&&v.z<30)return length*i/1000;
    i++;
  }
  throw Error('Missing roll anchor');
}
const rollStart=atZ(-18),rollEnd=atZ(24);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
function twist(s){
  return 2*PI*T.MathUtils.smootherstep(s,rollStart,rollEnd);
}
function frame(s){
  const t=((s/length)%1+1)%1, p=path.getPointAt(t), f=path.getTangentAt(t);
  const ahead=path.getTangentAt((t+2/length)%1);
  const bank=T.MathUtils.clamp(f.clone().cross(ahead).y*5.8,-.91,.91);
  const right=f.clone().cross(up).normalize().applyAxisAngle(f,-bank+twist(s));
  const u=right.clone().cross(f).normalize();
  const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(right,u,f.clone().negate()));
  // Keep the riders' centre close to the axis during the inversion.
  if(s>rollStart&&s<rollEnd){
    const levelUp=u.clone().applyAxisAngle(f,-twist(s));
    p.addScaledVector(levelUp,1.65).addScaledVector(u,-1.65);
  }
  return {p,f,right,u,q};
}
const route=[];
for(let i=0;i<Math.ceil(length);i++){
  const {p,q,right}=frame(i*length/Math.ceil(length));
  route.push(p);
  box(null,0x643e42,...p.toArray(),2.55,.17,.29).quaternion.copy(q);
  if(i%8===0&&(i<rollStart-2||i>rollEnd+2)){
    for(const sign of [-1,1]){
      const edge=p.clone().addScaledVector(right,sign*.88);
      beam(edge,V(edge.x+sign*right.x,-.6,edge.z+sign*right.z),.18,steel);
      ball(null,gold,...edge.addScaledVector(right,sign*.36).toArray(),.115,.115,.115);
    }
  }
}
for(const sign of [-1,1]){
  const curve=new T.CatmullRomCurve3(route.map((_,i)=>{
    const {p,right,u}=frame(i*length/route.length);
    return p.addScaledVector(right,sign*.84).addScaledVector(u,.14);
  }),true);
  scene.add(new T.Mesh(new T.TubeGeometry(curve,1050,.105,8,true),paint(0xf09b43)));
}
// Arctic gates, an illuminated ice tube and an open roll cage.
const gates=new T.TorusGeometry(4.52,.085,7,44);
const railBand=new T.TorusGeometry(4.55,.22,7,44);
function trackPoint(s,x,y){
  const {p,right,u}=frame(s);
  return p.addScaledVector(right,x).addScaledVector(u,y);
}
const tunnelStart=length*.298,tunnelEnd=tunnelStart+61;
const tubeCenters=[];
for(let s=tunnelStart;s<=tunnelEnd;s+=2)tubeCenters.push(trackPoint(s,0,1.6));
const ice=new T.TubeGeometry(new T.CatmullRomCurve3(tubeCenters),60,5.12,12,false);
scene.add(new T.Mesh(ice,new T.MeshStandardMaterial({
  color:0x18245f,emissive:0x100f35,side:T.DoubleSide,flatShading:true,roughness:.26
})));
const stripColors=['#73faff','#ffe789','#ff86d4','#78adff'];
for(const [from,to,gap] of [[tunnelStart,tunnelEnd,4],[rollStart-3,rollEnd+4,6],[125,162,8]]){
  let j=0;
  for(let s=from;s<to;s+=gap,j++){
    const {p,u,q}=frame(s);
    const center=p.addScaledVector(u,1.6);
    const color=stripColors[Math.floor(j/3)%4];
    shape(null,railBand,0x25416a,...center.toArray(),1.04,1.04,1).quaternion.copy(q);
    shape(null,gates,color,...center.toArray(),1,1,1).quaternion.copy(q);
    if(s+gap<to){
      for(const side of [-1,1]){
        const x=side*3.72;
        beam(trackPoint(s,x,-.74),trackPoint(s+gap,x,-.74),.072,color);
        beam(trackPoint(s,x,3.96),trackPoint(s+gap,x,3.96),.066,0x142a4a);
      }
    }
  }
}
// Camera-local streaks avoid a full-screen postprocessing pass on phones.
const trails=new Float32Array(78*6),seeds=[];
for(let i=0;i<78;i++)seeds.push([i*2.4,random(),random()]);
const lines=new T.BufferGeometry();
lines.setAttribute('position',new T.BufferAttribute(trails,3));
const streaks=new T.LineSegments(lines,new T.LineBasicMaterial({
  color:0xc5faff,transparent:true,opacity:.43,blending:T.AdditiveBlending,depthWrite:false
}));
streaks.frustumCulled=false;streaks.visible=false;scene.add(streaks);
let steady=reduced.matches;
function labelMode(){$('steady').textContent=steady?'平稳模式':'极速模式'}
labelMode();
$('steady').onclick=()=>{steady=!steady;labelMode()};
function rush(speed,distance){
  const power=steady?0:T.MathUtils.smoothstep(speed,65,142);
  const wide=69+power*18;
  if(Math.abs(camera.fov-wide)>.01){camera.fov=wide;camera.updateProjectionMatrix()}
  streaks.visible=power>.05;
  if(!streaks.visible)return;
  streaks.position.copy(camera.position);streaks.quaternion.copy(camera.quaternion);
  streaks.material.opacity=.48*power;
  seeds.forEach(([angle,phase,r],i)=>{
    const z=1.3+((phase+distance*.095)%1)*3.8;
    const x=Math.cos(angle)*(1.43+r)*camera.aspect,y=Math.sin(angle)*(1.43+r);
    trails.set([x,y,-z,x,y,-z-(.36+r)*power],i*6);
  });
  lines.attributes.position.needsUpdate=true;
}
// Broken ridgelines and faceted snowfields
for(let layer=0;layer<2;layer++){
  const vertices=[],colors=[],n=170, rows=[];
  for(let j=0;j<=5;j++){
    rows[j]=[];
    for(let i=0;i<n;i++){
      const a=i*2*PI/n, b=a+j*.009;
      const r=175+layer*64-j*12+random()*11;
      const height=48+layer*30+14*Math.sin(9*a)+10*Math.cos(17*a)+6*Math.sin(34*a);
      rows[j].push(V(r*Math.sin(b),(height+random()*19)*(1-j*.22)-3,r*Math.cos(b)-18));
    }
  }
  function face(a,b,c,j){
    const shade=new T.Color(j<1?0xffefed:j===1?0xbbcdef:0x7189bd);
    shade.multiplyScalar(.7+random()*.4);
    for(const v of [a,b,c]){vertices.push(...v.toArray());colors.push(...shade.toArray())}
  }
  for(let j=0;j<5;j++) for(let i=0;i<n;i++){
    const k=(i+1)%n,a=rows[j][i],b=rows[j][k],c=rows[j+1][i],d=rows[j+1][k];
    face(a,c,b,j);face(c,d,b,j+random()*.8);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  scene.add(new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true})));
}
// Alpine terrain and ice share a height datum. The railway clearance is cut
// into the snow before trees, contact shadows and drifts are scattered.
function snowLevel(x,z){
  const {sin,cos,hypot,max}=Math;
  const shore=hypot((x-32)*.93,(z+62)*.73)-32+sin(x*.32)*2+cos(z*.22)*3;
  const plaza=hypot(max(-x-35,0,x+1.48),max(-z-13,0,z-25.4));
  if(plaza===0)return 8.17;
  const hill=1.8+sin(.108*x)*cos(.132*z)*1.6+.74*cos(z*.197+x*.135)+.36*sin(.41*x-.22*z);
  const valley=hill+max(0,hypot(x,z+20)-77)*.136;
  return max(8.17-.59*plaza+.38*sin(z*.51)*Math.min(1,plaza),Math.min(shore*.58,valley));
}
const turf=new T.PlaneGeometry(310,310,242,242);
turf.rotateX(-PI/2);
const loc=turf.attributes.position, colors=[];
for(let i=0;i<loc.count;i++){
  const x=loc.getX(i),z=loc.getZ(i);
  let y=snowLevel(x,z);
  if(x>-73&&x<72&&z>-116&&z<80)for(const p of route){
    const dx=p.x-x,dz=p.z-z;
    if(dx*dx+dz*dz<22)y=Math.min(y,p.y-1.52+.084*(dx*dx+dz*dz));
  }
  loc.setY(i,y);
  const k=.93+.054*Math.sin(.38*x+.5*z)+random()*.025;
  colors.push(.56*k,.706*k,k);
}
turf.setAttribute('color',new T.Float32BufferAttribute(colors,3));
turf.computeVertexNormals();
scene.add(new T.Mesh(turf,new T.MeshStandardMaterial({vertexColors:true,roughness:1})));
const lake=new T.Mesh(new T.PlaneGeometry(275,268), new T.ShaderMaterial({
  vertexShader:`varying vec3 point;
  void main(){point=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);}`,
  fragmentShader:`varying vec3 point;
  void main(){
    vec3 v=normalize(cameraPosition-point);
    vec2 p=point.xz;
    float wave=sin(p.x*.91+sin(p.y*3.3))*sin(p.y*4.1+p.x*.35)*.032;
    float spec=pow(max(0.,dot(v,normalize(vec3(-.27,.48,.91)))),38.);
    vec3 blue=mix(vec3(.061,.147,.365),vec3(.23,.736,.831),.37+.26*cos(p.x*.17+sin(p.y*.12))+.09*sin(.51*p.y));
    blue+=spec*vec3(.97,.69,.41)*(.55+wave*12.)+wave;
    blue+=.14*pow(1.-abs(v.y),2.);
    gl_FragColor=vec4(blue,1.);
  }`
}));
lake.rotation.x=-PI/2; lake.position.y=.17;scene.add(lake);

function branchGeometry(tiers,count){
  const pts=[],rgb=[];
  function tri(a,b,c,color,shade){
    for(const p of [a,b,c]){
      pts.push(...p);rgb.push(color.r*shade,color.g*shade,color.b*shade);
    }
  }
  for(let j=0;j<tiers;j++){
    const f=j/tiers, base=.078+f*.73;
    const radius=.277*(1-f*.76), height=.38-f*.119;
    const n=count*2;
    const branch=Array.from({length:n},(_,i)=>[
      i*2*PI/n+j*1.93,radius*(i%2===0?.67+random()*.09:.88+random()*.18),
      base+(i%2===0?.048:0)+random()*.018
    ]);
    const pt=(i,shrink,dy)=>[Math.sin(branch[i][0])*branch[i][1]*shrink,branch[i][2]+dy,Math.cos(branch[i][0])*branch[i][1]*shrink];
    for(let i=0;i<n;i++){
      const k=(i+1)%n;
      const top=[0,base+height,0];
      const shade=.7+.29*random();
      const frost=new T.Color(j===tiers-1?0xfffaff:0xcadeff);
      const deep=new T.Color(0x10354a);
      tri(pt(i,1,0),pt(k,1,0),top,deep,shade);
      tri(pt(i,.97,.041),pt(k,.97,.041),[0,top[1]+.035,0],frost,shade);
      tri(pt(i,1,0),pt(k,1,0),pt(k,.94,.02),deep,.59);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.computeVertexNormals();
  return geo;
}
const treeGeos=[branchGeometry(7,9),branchGeometry(5,7),branchGeometry(4,6)];
const trees=[[],[],[]];
for(let i=0;i<1440;i++){
  const x=random()*240-120,z=random()*248-142;
  if((x>-39&&x<5&&z>-17&&z<30)||route.some(p=>(p.x-x)**2+(p.z-z)**2<18))continue;
  const h=2.7+random()**2*11,y=snowLevel(x,z);
  if(y<1.1)continue;
  const type=Math.hypot(x,z)>72?2:i%2;
  trees[type].push(new T.Matrix4().makeScale(h,h,h).setPosition(x,y-.36,z));
}
for(const [i,items] of trees.entries()){
  const obj=new T.InstancedMesh(treeGeos[i],new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),items.length);
  items.forEach((m,j)=>obj.setMatrixAt(j,m));scene.add(obj);
}
// Ice shelves, shoreline boulders and distant warm village windows
for(let i=0;i<95;i++){
  const a=i*.438;
  const x=32+Math.sin(a)*(22+random()*11),z=-62+Math.cos(a)*(32+random()*14);
  const r=.29+random()*1.73;
  if(snowLevel(x,z)<.1)ball(null,0x9fddff,x,.17,z,r,.12,r*.61);
}
for(const [x,z] of [[-14,-27],[-23,-39],[15,20],[8,39],[-48,12],[41,40],[74,-89],[-14,-75],[-23,39],[-14,49],[-32,48],[31,26]]){
  const y=snowLevel(x,z);
  box(null,0x62314a,x,y+2.7,z,8,5.6,6);
  for(const side of [-1,1]){
    box(null,snow,x+side*2.32,y+6,z,5.7,.67,7.45,0,0,-side*.51);
    for(const k of [-2.45,0,2.45]) box(null,gold,x+k,y+2.86,z+side*3.01,1.15,1.61,.1);
    for(const k of [-1.34,1.34]) box(null,gold,x+side*4.01,y+2.86,z+k,.1,1.72,1.66);
  }
}
const glowMap=document.createElement('canvas');
glowMap.width=glowMap.height=64;
const ctx=glowMap.getContext('2d'),grad=ctx.createRadialGradient(32,32,0,32,32,32);
grad.addColorStop(0,'#fff6c4');
grad.addColorStop(.22,'#ffac4788');
grad.addColorStop(1,'#ff873300');
ctx.fillStyle=grad; ctx.fillRect(0,0,64,64);
const lightMat=new T.SpriteMaterial({map:new T.CanvasTexture(glowMap),blending:T.AdditiveBlending,depthWrite:false,transparent:true});
const park=await garden(scene,paint,shape,box,ball,beam,poleG,glowMap);
for(const items of batches.values()){
  if(items[0].material===paint(gold)){
    for(const obj of items){
      if(obj.scale.x<.5||obj.scale.x>2)continue;
      const glow=new T.Sprite(lightMat);
      glow.position.copy(obj.position);
      const size=obj.scale.x*5;
      glow.scale.set(size,size,1);scene.add(glow);
    }
  }
  const mesh=new T.InstancedMesh(items[0].geometry,items[0].material,items.length);
  items.forEach((obj,i)=>{obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix)});
  scene.add(mesh);
}
batches.clear();

const car=park.model('sled');
car.position.set(0,8,0);
const actors=['berry','mint'].map(name=>{
  const root=new T.Group(), body=park.model(name);
  dress(park.model,name,body);
  const feet=[-.19,.19].map(x=>park.model(name+'Boot',x,0,0));
  root.add(body,...feet);scene.add(root);
  const shadow=new T.Mesh(new T.PlaneGeometry(1.69,1.24),new T.MeshBasicMaterial({
    color:0x170e38,map:new T.CanvasTexture(glowMap),transparent:true,opacity:.83,depthWrite:false
  }));
  shadow.rotation.x=-PI/2;scene.add(shadow);
  const wings=[-1,1].map(side=>{
    const wing=park.model('wing',side*.236,.667,.28);
    root.add(wing);return wing;
  });
  const halo=shape(root,new T.TorusGeometry(.386,.023,8,48),'#ffe597',0,2.48,0,1,1,1,Math.PI/2);
  const dust=new T.BufferGeometry();
  const tail=new Float32Array(64*3);
  dust.setAttribute('position',new T.BufferAttribute(tail,3));
  const trail=new T.Points(dust,new T.PointsMaterial({map:new T.CanvasTexture(glowMap),size:.15,color:name==='berry'?0xffcf8f:0x99fffb,transparent:true,opacity:.8,blending:T.AdditiveBlending,depthWrite:false}));
  scene.add(trail);
  return {root,body,feet,shadow,wings,halo,tail,trail};
});
const starShape=new T.Shape();
for(let i=0;i<10;i++){
  const r=i%2?.22:.47,a=i*PI/5+PI/2;
  starShape[i?'lineTo':'moveTo'](Math.cos(a)*r,Math.sin(a)*r);
}
starShape.closePath();
const starGeo=new T.ExtrudeGeometry(starShape,{depth:.12,bevelThickness:.035,bevelSize:.04,bevelSegments:1});
const stars=Array.from({length:14},(_,i)=>{
  const at=42+i*(length-75)/13, side=[1,-1,-1,1,1,-1,1][i%7];
  const {p,right,u,q}=frame(at);
  const mesh=new T.Mesh(starGeo,paint('#ffde46'));
  mesh.position.copy(p).addScaledVector(right,side*1.03).addScaledVector(u,1.9);
  mesh.quaternion.copy(q);
  const rim=new T.Mesh(starGeo,paint('#ff891b'));
  rim.scale.set(1.15,1.15,.7);rim.position.z=-.11;mesh.add(rim);
  scene.add(mesh);
  return {at,side,mesh};
});
const flakes=new Float32Array(2700);
for(let i=0;i<flakes.length;i++) flakes[i]=random()*72-36;
const snowGeo=new T.BufferGeometry();
snowGeo.setAttribute('position',new T.BufferAttribute(flakes,3));
const flurry=new T.Points(snowGeo,new T.PointsMaterial({size:.075,color:0xffffff,transparent:true,opacity:.8}));
scene.add(flurry);

const pos=spawn(0), keys=new Set();
let trip=null, orbit=0, elevation=.149, first=false, lean=0, score=0, lastStart=0, hint='', hintEnd=0;
$('swap').hidden=net.connected;
$('swap').onclick=()=>{
  if(net.connected||trip)return;
  net.player=1-net.player;
  $('swap').textContent=net.player?'换小兔':'换小猫';
};
const places=Object.keys(stations);
for(const id of places){
  const button=document.createElement('button');
  button.innerHTML=stations[id].title+'<b></b>';button.id=id;
  button.title='传送到'+stations[id].title;
  button.onclick=()=>teleport(id);
  $('places').append(button);
}
function teleport(id){
  if(trip || $('room').open)return;
  const station=stations[id], train=id==='train';
  const offset=net.connected?(net.player? .81 : -.81):0;
  clearInput();
  if(portrait)toggleView();
  landing=false;
  climbTo=0;
  orbit=train?-PI/2:0;
  elevation=.24;
  Object.assign(pos,{
    x:station.x+(train?0:offset),z:station.z+(train?offset:0),
    yaw:orbit,height:0
  });
  net.action='cancel';
  hint='已到达 · '+station.title;
  hintEnd=performance.now()+1450;
}
function closest(){return places.find(id=>near(pos,id))}
function board(){
  if(trip){
    if(!net.connected)endTrip();
    else if(trip.id==='wheel'&&net.action!=='exit')net.action='exit';
    return;
  }
  const id=closest();
  if(!id)return;
  if(net.connected){
    net.action=net.state?.people[net.player].ready===id&&net.action!=='cancel'?'cancel':id;
  }else begin({id,start:Date.now()+400});
}
let landing=false, climbTo=0, portrait=false;
function toggleView(){
  portrait=!portrait;
  $('portrait').textContent=portrait?'返回跟随':'✧ 合照';
  $('save').hidden=!portrait;
}
$('portrait').onclick=toggleView;
$('save').onclick=()=>{
  renderer.render(scene,camera);
  renderer.domElement.toBlob(blob=>{
    if(!blob)return;
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);
    a.download='星雪乐园-'+Date.now()+'.png';a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),15000);
  });
};
function fly(){
  if(trip||net.connected&&!net.state)return;
  if(portrait)toggleView();
  net.action='cancel';
  if(!pos.height){pos.height=.02;climbTo=8;landing=false}
  else {landing=!landing;climbTo=0}
}
$('fly').onclick=fly;
function flight(dt,dx,dz){
  const step=V(dx,0,dz).applyAxisAngle(up,orbit);
  const lift=Number(keys.has('up'))-Number(keys.has('down'));
  if(lift||dx||dz)landing=false;
  if(lift)climbTo=0;
  if(landing&&!allowed(pos.x,pos.z)){
    const dest=V(-14-pos.x,0,12-pos.z);
    step.copy(dest);
  }
  if(step.lengthSq()){
    step.normalize().multiplyScalar(dt*(pos.height<3?5:13));
    pos.x=T.MathUtils.clamp(pos.x+step.x,-76,76);
    pos.z=T.MathUtils.clamp(pos.z+step.z,-110,76);
    pos.yaw=Math.atan2(-step.x,-step.z);
  }
  // Clear the wheel, roofline and the coaster as the character glides past.
  const low=allowed(pos.x,pos.z);
  let floor=low?0:8.25;
  if(Math.hypot(pos.x+15,pos.z+2)<3)floor=9.8;
  const wheelDistance=Math.hypot(Math.max(0,Math.abs(pos.x+22)-10.8),pos.z+8.4);
  if(!landing&&wheelDistance<6&&pos.z< -3)floor=Math.max(floor,22);
  if(landing&&!low&&pos.z< -6)floor=Math.max(floor,22);
  if(!low)for(const v of route){
    if(Math.hypot(v.x-pos.x,v.z-pos.z)<4.5)floor=Math.max(floor,v.y-ground+4);
  }
  const auto=landing?-1:pos.height<climbTo?1:0;
  const rate=lift||auto;
  const safe=floor>pos.height?Math.min(floor,pos.height+dt*14):floor;
  pos.height=T.MathUtils.clamp(pos.height+rate*dt*8.2,safe,54);
  if(pos.height>=climbTo)climbTo=0;
  if(pos.height===0){landing=false;orbit=0}
}
function flutter(a,air,t){
  a.halo.visible=air;
  a.halo.position.y=2.481+Math.sin(t*3)*.055;
  a.wings.forEach((wing,k)=>{
    const side=k?1:-1;
    const other=actors[0]===a?actors[1]:actors[0];
    const close=other.root.visible&&other.root.position.distanceTo(a.root.position)<2.86;
    const inside=close&&(other.root.position.x-a.root.position.x)*side*(portrait?-1:1)>0;
    const scale=air?(inside&&!portrait?.65:1.19):.586;
    wing.scale.set(side*scale,scale,scale);
    wing.rotation.z=side*(air?-.16+.165*Math.sin(t*6.9):-.22+.056*Math.sin(t*3));
    wing.rotation.y=side*(air?-.23+.18*Math.cos(t*6.9):-.21);
  });
  a.trail.visible=air&&!portrait;
  if(!air){a.tail.fill(0);return}
  const {x,y,z}=a.root.position;
  if(!a.tail[1])for(let i=0;i<192;i+=3)a.tail.set([x,y+.75,z],i);
  a.tail.copyWithin(6,0,186);
  for(const k of [-1,1]){
    const point=a.root.localToWorld(V(k*(1+random()*.45),.8+random()*.42,.32));
    a.tail.set(point.toArray(),k===1?3:0);
  }
  a.trail.geometry.attributes.position.needsUpdate=true;
  a.trail.frustumCulled=false;
}
// Keep taps that begin and end between frames. Poll held keys for continuous movement.
const inputMap={KeyW:'w',KeyA:'a',KeyS:'s',KeyD:'d',ArrowUp:'w',ArrowDown:'s',ArrowLeft:'a',ArrowRight:'d',Space:'up',ShiftLeft:'down',ShiftRight:'down',KeyF:'f',KeyV:'v'};
const held=new Map(),taps=new Map();
function press(source,key){
  held.set(source,key);
  if('wasd'.includes(key)&&!trip)taps.set(key,.115);
}
function clearInput(){
  held.clear();taps.clear();keys.clear();
}
function sampleInput(dt){
  keys.clear();
  for(const key of held.values())keys.add(key);
  for(const [key,time] of taps){
    keys.add(key);
    if(time<=dt)taps.delete(key);
    else taps.set(key,time-dt);
  }
  for(const btn of document.querySelectorAll('[data-key]'))btn.classList.toggle('on',keys.has(btn.dataset.key));
}
window.addEventListener('keydown',e=>{
  if($('room').open||(e.target.closest?.('#quiz')&&e.code==='Space')||e.ctrlKey||e.altKey||e.metaKey)return;
  const key=inputMap[e.code]||inputMap['Key'+e.key.toUpperCase()];
  if(!key)return;
  e.preventDefault();
  if(e.repeat)return;
  if(key==='f')fly();
  else if(key==='v')first=!first;
  else if(key==='up'&&!pos.height)board();
  else press(e.code||key,key);
},true);
window.addEventListener('keyup',e=>held.delete(e.code||e.key.toLowerCase()),true);
window.addEventListener('blur',clearInput);
document.addEventListener('visibilitychange',clearInput);
$('invite').addEventListener('click',clearInput);
for(const btn of document.querySelectorAll('[data-key]')){
  btn.onpointerdown=e=>{btn.setPointerCapture(e.pointerId);press(e.pointerId,btn.dataset.key)};
  btn.onlostpointercapture=e=>held.delete(e.pointerId);
  btn.oncontextmenu=e=>e.preventDefault();
}
$('board').onclick=board;
$('view').onclick=()=>first=!first;
const canvas=renderer.domElement;
// Pick the wheel, carriage or compass without stealing camera drags.
const ray=new T.Raycaster();
const wheelTarget=new T.Mesh(new T.CircleGeometry(9.45,48),new T.MeshBasicMaterial({side:T.DoubleSide}));
wheelTarget.position.set(-22,ground+12.08,-8);wheelTarget.updateMatrixWorld();
const launchPad=new T.Mesh(new T.CircleGeometry(2.35,48),wheelTarget.material);
launchPad.rotation.x=-PI/2;launchPad.position.set(-11,ground+.03,6);launchPad.updateMatrixWorld();
function pick(e){
  if(trip||portrait)return;
  const rect=canvas.getBoundingClientRect();
  ray.setFromCamera({x:(e.clientX-rect.left)*2/rect.width-1,y:1-(e.clientY-rect.top)*2/rect.height},camera);
  const hit=ray.intersectObjects([car,wheelTarget,launchPad,...park.gondolas],true)[0];
  if(!hit)return;
  if(hit.object===launchPad)return 'show';
  for(let obj=hit.object;obj;obj=obj.parent)if(obj===car)return 'train';
  return 'wheel';
}
let drag,dragStart;
canvas.onpointerup=e=>{
  if(dragStart&&drag) {
    const id=pick(e);
    if(id)teleport(id);
  }
};
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=dragStart=[e.clientX,e.clientY]};
canvas.onlostpointercapture=()=>drag=null;
canvas.onpointermove=e=>{
  if(!drag){canvas.style.cursor=pick(e)?'pointer':'grab';return}
  if(trip)return;
  if(dragStart){
    if(Math.hypot(e.clientX-dragStart[0],e.clientY-dragStart[1])<6)return;
    dragStart=null;
  }
  orbit-=(e.clientX-drag[0])*.006;
  elevation=T.MathUtils.clamp(elevation+(e.clientY-drag[1])*.004,.05,.82);
  drag=[e.clientX,e.clientY];
};
function begin(next){
  if(trip)endTrip();
  if(portrait)toggleView();
  if(next.id==='wheel'){
    document.body.classList.add('in-wheel');
    enterQuiz();
  }
  trip=next;lastStart=next.start;clearInput();score=0;lean=0;
  stars.forEach(star=>star.mesh.visible=true);
  for(const a of actors){
    a.feet.forEach(foot=>{foot.position.z=0;foot.position.y=0});
    a.body.position.y=0;
  }
}
function endTrip(){
  if(trip.id==='wheel'){
    document.body.classList.remove('in-wheel');
    leaveQuiz();camera.clearViewOffset();
  }
  if(trip.id==='train'){
    camera.fov=69;camera.updateProjectionMatrix();
    streaks.visible=false;
  }
  hint=trip.id==='train'?'安全到站　★ '+score+' / 14':'旅程结束 · 继续逛逛吧';
  hintEnd=performance.now()+4200;
  trip=null;park.spin(0);car.position.set(0,8,0);car.rotation.set(0,0,0);
  $('meter').style.width='0';
  for(const a of actors){a.root.position.set(0,0,0);a.root.scale.setScalar(1)}
  pos.lean=0;
}
function walk(dt,dx,dz,t){
  if((dx||dz)&&portrait)toggleView();
  if(pos.height)flight(dt,dx,dz);
  else if(dx||dz){
    const step=V(dx,0,dz).applyAxisAngle(up,orbit).normalize().multiplyScalar(dt*5.25);
    pos.yaw=Math.atan2(-step.x,-step.z);
    if(allowed(pos.x+step.x,pos.z))pos.x+=step.x;
    if(allowed(pos.x,pos.z+step.z))pos.z+=step.z;
  }
  actors.forEach(({root,body,feet,shadow},i)=>{
    const p=i===net.player?pos:net.state?.people[i];
    root.visible=shadow.visible=!!p&&(i===net.player||Date.now()+net.offset-p.seen<4500);
    actors[i].trail.visible=false;
    if(!root.visible)return;
    const air=p.height>0;
    shadow.visible=!air;
    const target=V(p.x,ground+(p.height||0)+(air?.11*Math.sin(t*3):0),p.z);
    const moving=root.position.distanceTo(target)>.013;
    root.position.lerp(target,i===net.player||!root.position.y?1:1-Math.exp(-15*dt));
    root.rotation.set(0,portrait?PI:p.yaw,0);
    if(air&&!portrait)root.rotateX(-.165);
    flutter(actors[i],air,t);
    shadow.position.set(root.position.x,ground+.02,root.position.z);
    const phase=moving&&!air&&!portrait?Math.sin(t*15):0;
    feet.forEach((foot,k)=>{foot.position.z=(k?1:-1)*phase*.183;foot.position.y=Math.max(0,(k?1:-1)*phase*.128)});
    body.position.y=moving?.079*Math.abs(phase):.014*Math.sin(t*2.6);
    body.rotation.z=phase*.064;
  });
  camera.up.copy(up);
  const focus=V(pos.x,ground+1.32+pos.height,pos.z);
  const arm=V(0,Math.sin(elevation),Math.cos(elevation)).applyAxisAngle(up,orbit);
  let range=camera.aspect<1?7:6.65;
  if(pos.height)arm.set(0,Math.sin(elevation+.37),Math.cos(elevation+.37)).applyAxisAngle(up,orbit);
  for(let d=1.9;!pos.height&&d<range;d+=.24){
    const x=focus.x+arm.x*d,z=focus.z+arm.z*d;
    if((x< -25&&z>-4&&z<11)||(x>-8&&z>8&&z<16)||Math.hypot(x+15,z+2)<2||z< -7.8){range=d-.25;break}
  }
  camera.position.copy(focus).addScaledVector(arm,range);
  camera.lookAt(focus.add(V(0,pos.height?.28:1.06,0)));
  if(portrait){
    const other=actors[1-net.player].root;
    const together=other.visible&&other.position.distanceTo(actors[net.player].root.position)<4.25;
    const center=actors[net.player].root.position.clone();
    if(together)center.lerp(other.position,.5);
    if(together){
      const spread=pos.height?1.684:.913;
      for(const [i,a] of actors.entries()){
        a.root.position.set(center.x+(i?spread:-spread),center.y,center.z);
        a.shadow.position.x=a.root.position.x;a.shadow.position.z=center.z;
        a.root.rotateY(i?-.16:.16);
      }
    }
    center.y+=1.18;
    camera.position.copy(center).add(V(0,.28,together?Math.max(pos.height?4.51:3.45,(pos.height?5.45:3.18)/camera.aspect):Math.max(2.92,1.89/camera.aspect)));
    camera.lookAt(center);
  }
  const id=closest(),peer=net.state?.people[1-net.player],me=net.state?.people[net.player];
  for(const k of places){
    const s=stations[k];
    const distance=Math.round(Math.hypot(pos.x-s.x,pos.z-s.z));
    $(k).lastChild.textContent=peer?.ready===k?'等你':distance+' m';
    $(k).classList.toggle('on',id===k);
  }
  $('places').hidden=portrait;
  $('board').hidden=!id||portrait;
  $('fly').textContent=pos.height?(landing?'取消降落':'降落'):'✦ 展翅飞行';
  $('ascend').hidden=$('descend').hidden=!pos.height;
  $('board').textContent=me?.ready&&me.ready===id&&net.action!=='cancel'?'取消准备':id?(net.connected?'准备 · ':'体验 · ')+stations[id].title:'';
  $('info').textContent=portrait?'星雪纪念照':pos.height?(landing?'正在返回安全落点':Math.round(pos.height)+' m　·　'+(innerWidth<680?'拖动转向':'空格上升　Shift 下降　F 降落')):me?.ready?'已准备，等对方到这里确认':peer?.ready?'对方在等你 · '+stations[peer.ready].title:
    performance.now()<hintEnd?hint:innerWidth<680?'拖动转视角 · 点设施传送':'WASD 移动　·　拖动转视角　·　点设施传送';
}
// Integrate downhill acceleration once, then sample the same timeline on both devices.
const samples=[0];
for(let v=6,s=0;s<length;){
  v=T.MathUtils.clamp(v+(-9.81*frame(s).f.y-.003*v*v)/60,s<86?10:13,35);
  if(s>length-28)v=Math.min(v,5+(length-s)*.47);
  s+=v/60;samples.push(s);
}
function train(frac,dt,dx){
  const offset=frac*(samples.length-1),index=Math.min(samples.length-2,Math.floor(offset));
  const distance=T.MathUtils.lerp(samples[index],samples[index+1],offset-index);
  const {p,u,f,right,q}=frame(distance);
  car.position.copy(p);car.quaternion.copy(q);
  lean+=(dx-lean)*(1-Math.exp(-9*dt));pos.lean=lean;
  const seat=i=>net.connected?(i?1:-1)*.546:0;
  actors.forEach(({root},i)=>{
    const axis=i===net.player?lean:net.state?.people[i].lean||0;
    root.scale.setScalar(.8);root.visible=(net.connected||i===net.player)&&(!first||i!==net.player);
    root.position.copy(p).addScaledVector(u,.773).addScaledVector(right,seat(i)+.12*axis);
    root.quaternion.copy(q);root.rotateZ(-axis*.244);
  });
  const cameraUp=steady?u.clone().applyAxisAngle(f,-twist(distance)):u;
  camera.up.copy(cameraUp);
  const shift=first?seat(net.player)+lean*.43:lean*.35;
  camera.position.copy(p).addScaledVector(u,first?2.12:3.75).addScaledVector(f,first?.39:-5.82).addScaledVector(right,shift);
  const lookDistance=distance+(first?6:4);
  const target=frame(lookDistance);
  if(steady){
    // Stabilize the horizon without changing the physical car or its timing.
    if(first){
      camera.position.copy(p).addScaledVector(u,2.12).addScaledVector(f,.55).addScaledVector(right,shift);
      camera.lookAt(camera.position.clone().addScaledVector(f,6).addScaledVector(cameraUp,-.42));
    }else{
      camera.position.copy(path.getPointAt(distance/length)).addScaledVector(cameraUp,3.75).addScaledVector(f,-5.82);
      camera.lookAt(path.getPointAt(lookDistance/length%1).addScaledVector(cameraUp,1.05));
    }
  }else camera.lookAt(target.p.addScaledVector(target.u,first?1.57:1.05).addScaledVector(right,shift));
  for(const star of stars){
    if(star.mesh.visible&&Math.abs(star.at-distance)<3&&star.side*lean>.38){
      star.mesh.visible=false;score++;
      $('score').animate([{transform:'scale(1.35)',background:'#e69826'},{transform:'scale(1)'}],350);
    }
  }
  $('score').textContent='★  '+score+' / 14';
  const rate=net.connected?1:1+.46*(Number(keys.has('w'))-Number(keys.has('s')));
  const speed=(samples[index+1]-samples[index])*(samples.length-1)/34*3.6*rate;
  $('speed').textContent=Math.round(speed)+' km/h';
  rush(speed,distance);
  const stage=distance>rollStart-18&&distance<rollEnd?'星环翻转':distance>tunnelStart-12&&distance<tunnelEnd?'极光隧道':
    distance>85&&distance<141?'冰湖俯冲':distance>length-27?'即将到站':'';
  if(stage)$('info').textContent=stage;
}
function wheel(frac){
  if(expanded()){
    const mobile=innerWidth<=740&&innerHeight>innerWidth;
    const shift=mobile?Math.min(innerHeight*.22,$('quiz').offsetHeight*.57):0;
    camera.setViewOffset(innerWidth,innerHeight,mobile?0:-Math.min(innerWidth*.166,192),shift,innerWidth,innerHeight);
  }else if(camera.view?.enabled)camera.clearViewOffset();
  park.spin(frac-Math.sin(frac*2*PI)/(2*PI));
  const center=park.cabin.position;
  actors.forEach(({root},i)=>{
    root.visible=net.connected||i===net.player;
    root.scale.setScalar(.86);root.position.copy(center).add(V(i?.642:-.642,.954,0));
    root.rotation.set(0,PI+(i?-.164:.164),0);
  });
  camera.up.copy(up);
  if(first){
    camera.position.copy(center).add(V(0,2.47,.72));
    camera.lookAt(-14,ground,16);
  }else{
    camera.position.copy(center).add(V(-.12,2.16,Math.max(4.67,2.75/camera.aspect)));
    camera.lookAt(center.clone().add(V(0,1.91,0)));
  }
}
const sparkPositions=new Float32Array(420*3);
const sparks=new T.BufferGeometry();
sparks.setAttribute('position',new T.BufferAttribute(sparkPositions,3));
for(let i=0;i<420;i++){
  const y=1-i/210,r=Math.sqrt(1-y*y);
  sparkPositions.set([r*Math.cos(i*2.4),y,r*Math.sin(i*2.4)],3*i);
}
const bursts=Array.from({length:7},(_,i)=>{
  const g=new T.Points(sparks,new T.PointsMaterial({color:[0xffbd67,0xff6688,0x55fff4][i%3],size:.22,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  g.visible=false;scene.add(g);return g;
});
function show(frac){
  actors.forEach(({root},i)=>{
    root.visible=net.connected||i===net.player;
    root.position.set(-11+(i?.68:-.68),ground,6);root.rotation.set(0,0,0);
  });
  camera.up.copy(up);camera.position.set(-11,ground+1.01,10);camera.lookAt(-11,ground+3.39,4);
  bursts.forEach((g,i)=>{
    const age=(frac*13-i*.51)%3.57;
    g.visible=age>=0&&age<2.66;
    if(!g.visible)return;
    g.position.set(-11+Math.sin(i*4)*14,ground+20+Math.cos(i*5)*5-age*age,-19-i%3*4);
    g.scale.setScalar(7*(1-Math.exp(-age*2.6)));
    g.material.opacity=1-age/2.66;
  });
}
const clock=new T.Clock();
connect(pos);
renderer.setAnimationLoop(()=>{
  const dt=Math.min(clock.getDelta(),.08), t=clock.elapsedTime,now=Date.now()+net.offset;
  sampleInput(dt);
  const dx=Number(keys.has('d'))-Number(keys.has('a')), dz=Number(keys.has('s'))-Number(keys.has('w'));
  if(net.state?.trip&&net.state.trip.start>lastStart)begin(net.state.trip);
  const until=net.state?.midnight-now;
  const celebrating=until<=0 && until>-13000;
  if(celebrating && lastStart<net.state.midnight){
    if(trip)endTrip();
    begin({id:'show',start:net.state.midnight});
  }
  $('midnight').hidden=!(until<=60000&&until>-13000);
  if(!$('midnight').hidden)$('midnight').textContent=until>0?'跨年倒计时　'+Math.ceil(until/1000):'新 年 快 乐';
  if(trip?.id==='train'&&!net.connected&&now>trip.start){
    trip.start+=dt*1000*dz*.46;
  }
  if(trip?.id==='wheel'){
    if(net.connected&&!net.state?.trip)endTrip();
    else syncQuiz();
  }else if(trip&&now>=trip.start+stations[trip.id].duration)endTrip();
  for(const g of bursts)g.visible=false;
  $('portrait').hidden=$('flight').hidden=!!trip;
  $('swap').hidden=net.connected||!!trip||portrait;
  $('view').hidden=!trip||trip.id==='show';
  $('steady').hidden=$('hud').hidden=trip?.id!=='train';
  $('invite').hidden=!!trip;
  for(const k of ['w','s'])document.querySelector('[data-key='+k+']').style.visibility=trip&&net.connected?'hidden':'visible';
  $('move').hidden=!!trip&&trip.id!=='train';
  $('info').hidden=false;
  if(trip){
    const progress=Math.max(0,(now-trip.start)/stations[trip.id].duration);
    const frac=trip.id==='wheel'?progress%1:progress;
    $('places').hidden=true;$('board').hidden=net.connected&&trip.id!=='wheel';$('board').textContent=trip.id==='wheel'&&net.connected?'一起下车':'返回乐园';
    $('info').hidden=trip.id==='wheel';
    $('info').textContent=now<trip.start?'即将出发':trip.id==='train'?(net.connected?'左右倾身收星 · V 切换视角':'左右摘星 · 上下变速 · V 切换视角'):stations[trip.id].title;
    $('meter').style.width=100*frac+'%';
    for(const a of actors){a.shadow.visible=false;a.body.rotation.z=0;flutter(a,false,t);a.wings.forEach(w=>w.visible=false)}
    if(trip.id==='train')train(frac,dt,dx);
    if(trip.id==='wheel')wheel(frac);
    if(trip.id==='show')show(frac);
  }else {for(const a of actors)a.wings.forEach(w=>w.visible=true);walk(dt,dx,dz,t)}
  sky.position.copy(camera.position);
  flurry.position.copy(camera.position);
  for(let i=1;i<flakes.length;i+=3){flakes[i]-=dt*1.8;if(flakes[i]<-36)flakes[i]=36}
  snowGeo.attributes.position.needsUpdate=true;
  renderer.render(scene,camera);
});
