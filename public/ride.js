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
scene.fog=new T.FogExp2(0xcfbcdf,.0068);
scene.add(new T.HemisphereLight(0xffe8ee,0x999adf,1.85));
const sun=new T.DirectionalLight(0xffd4a1,2.25);
sun.position.set(-70,55,-40);
scene.add(sun);

// Paint the sky in view directions so the horizon stays fixed on steep drops.
const sky=new T.Mesh(new T.SphereGeometry(520,48,28),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,
  vertexShader:'varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 dir;
  void main(){
    vec3 d=normalize(dir);
    vec3 c=mix(vec3(1.,.69,.53),vec3(.65,.54,.79),smoothstep(.0,.24,d.y));
    c=mix(c,vec3(.12,.225,.51),smoothstep(.18,.62,d.y));
    c=mix(c,vec3(.025,.055,.21),smoothstep(.5,1.,d.y));
    float m=length(d-normalize(vec3(-.36,.44,-1.)));
    c+=vec3(.48,.32,.12)*exp(-m*6.);
    c=mix(c,vec3(1.,.98,.86),1.-smoothstep(.069,.071,m));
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
 [0,8,0],[0,8,-11],[0,15,-31],[1,37,-63],[4,40,-75],
 [12,36,-85],[22,9,-101],[32,4,-105],[49,7,-100],
 [61,15,-78],[55,17,-58],[31,6,-35],[26,5,-15],[44,13,9],
 [65,9,30],[57,5,53],[28,9,67],[-6,24,65],[-32,27,51],
 [-52,6,36],[-65,4,12],[-58,12,-16],[-39,18,-19],[-26,12,2],
 [-23,7,23],[-10,8,31],[-1,8,20],[0,8,9]
].map(p=>V(...p)),true);
path.arcLengthDivisions=3500;
const length=path.getLength();
function frame(s){
  const t=((s/length)%1+1)%1, p=path.getPointAt(t), f=path.getTangentAt(t);
  const ahead=path.getTangentAt((t+2/length)%1);
  const bank=T.MathUtils.clamp(f.clone().cross(ahead).y*4,-.65,.65);
  const right=f.clone().cross(up).normalize().applyAxisAngle(f,-bank);
  const u=right.clone().cross(f).normalize();
  const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(right,u,f.clone().negate()));
  return {p,f,right,u,q};
}
const route=[];
for(let i=0;i<Math.ceil(length);i++){
  const {p,q,right}=frame(i*length/Math.ceil(length));
  route.push(p);
  box(null,0x643e42,...p.toArray(),2.55,.17,.29).quaternion.copy(q);
  if(i%8===0){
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
box(null,0xc1d8fc,0,-.6,0,600,1,600);
shape(null,poleG,0x67b8dc,30,-.1,-61,40,.21,54);
// Broken ridgelines and faceted snowfields
for(let layer=0;layer<2;layer++){
  const vertices=[],colors=[],n=170, rows=[];
  for(let j=0;j<=5;j++){
    rows[j]=[];
    for(let i=0;i<n;i++){
      const a=i*2*PI/n, b=a+j*.009;
      const r=145+layer*64-j*12+random()*11;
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
function pine(x,z,h){
  shape(null,poleG,0x493344,x,h*.2,z,h*.046,h*.4,h*.046);
  shape(null,poleG,0x9eb6de,x,.005,z,h*.34,.02,h*.29);
  for(let j=0;j<3;j++){
    const width=h*(.28-.048*j),y=h*(.35+.215*j);
    shape(null,pineG,0x154359,x,y,z,width,h*.47,width);
    shape(null,pineG,snow,x,y+h*.06,z,width*.91,h*.425,width*.91);
  }
}
for(let i=0;i<1100;i++){
  const x=random()*250-125,z=random()*270-150;
  if(((x-30)/40)**2+((z+61)/54)**2<1 || route.some(v=>Math.hypot(v.x-x,v.z-z)<4)) continue;
  pine(x,z,3+random()*12);
}
for(const [x,z] of [[-14,-27],[-23,-39],[15,20],[8,39],[-48,12],[41,40],[74,-89],[-14,-75]]){
  box(null,0x794344,x,3,z,9,6,7);
  for(const side of [-1,1]){
    box(null,snow,x+side*2.6,7,z,6.6,.62,9,0,0,-side*.53);
    for(const k of [-3,0,3]) box(null,gold,x+k,3.4,z+side*3.51,1.55,2,.1);
    for(const k of [-2,2]) box(null,gold,x+side*4.51,3.4,z+k,.1,2,1.7);
  }
  box(null,0x794344,x,6,z,5,4,6.95);
}
// Boarding platform, garlands and lamps
box(null,0x6c4542,-5,7.7,1,7.6,1,15);
for(let i=0;i<30;i++) box(null,0xb38264,-5,8.2,i*.5-6.25,7.6,.2,.47);
for(const x of [-8.6,1.65]){
  for(let i=0;i<4;i++){
    const z=i*4-6;
    box(null,steel,x,10,z,.18,4,.18);
    box(null,gold,x,12,z,.55,.85,.55);
    shape(null,pineG,steel,x,12.65,z,.55,.5,.55);
  }
}
for(let i=0;i<34;i++){
  const x=-8.6+10.25*i/33;
  const y=12-1.25*Math.sin(i*PI/33);
  ball(null,i%3?gold:'#ff6642',x,y,-6,.105,.135,.105);
  if(i) beam(V(x-10.25/33,12-1.25*Math.sin((i-1)*PI/33),-6),V(x,y,-6),.023,steel);
}
for(const [x,z] of [[-7,-5],[-7.3,6.8]]) {
  for(let j=0;j<3;j++){
    shape(null,pineG,0x17534b,x,9.75+j,z,1.65-j*.3,2.9,1.65-j*.3);
    for(let k=0;k<16;k++){
      const a=k*PI/8;
      ball(null,k%2?gold:'#ff6050',x+(1.25-j*.23)*Math.cos(a),9.05+j+.13*Math.sin(3*a),z+(1.25-j*.23)*Math.sin(a),.085,.085,.085);
    }
  }
  ball(null,gold,x,13.35,z,.24,.33,.24);
}
const glowMap=document.createElement('canvas');
glowMap.width=glowMap.height=64;
const ctx=glowMap.getContext('2d'),grad=ctx.createRadialGradient(32,32,0,32,32,32);
grad.addColorStop(0,'#fff6c4');
grad.addColorStop(.22,'#ffac4788');
grad.addColorStop(1,'#ff873300');
ctx.fillStyle=grad; ctx.fillRect(0,0,64,64);
const lightMat=new T.SpriteMaterial({map:new T.CanvasTexture(glowMap),blending:T.AdditiveBlending,depthWrite:false,transparent:true});
for(const items of batches.values()){
  if(items[0].material===paint(gold)){
    for(const obj of items){
      if(obj.scale.x<.12)continue;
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

const car=new T.Group(), rider=new T.Group();
scene.add(car,rider);
box(car,red,0,.52,0,1.92,.38,2.55);
box(car,red,0,.89,-1.2,1.94,.7,.22);
box(car,0xffae36,0,1.23,-1.2,1.97,.09,.25);
box(car,steel,0,.87,.7,1.63,1.15,.3);
box(car,steel,0,1.34,-.82,1.84,.09,.1);
for(const sign of [-1,1]){
  box(car,red,sign*.91,.83,0,.16,.65,2.38);
  box(car,0xffbd55,sign*.91,1.16,0,.19,.07,2.38);
}
const boots=[];
for(const side of [-1,1]){
  boots.push(ball(rider,steel,side*.18,.14,-.05,.17,.15,.25));
  ball(rider,0xcf3821,side*.39,.61,0,.15,.29,.16);
  ball(rider,steel,side*.4,.42,-.07,.145,.15,.15);
}
ball(rider,0xe94926,0,.57,0,.42,.48,.38);
ball(rider,0xffc358,0,.95,0,.44,.15,.42);
ball(rider,0x173052,0,1.28,0,.5,.5,.48);
ball(rider,0xfff4de,0,1.22,-.23,.43,.36,.34);
for(const side of [-1,1]) ball(rider,0x13142b,side*.16,1.28,-.545,.046,.069,.045);
ball(rider,0xff9b18,0,1.15,-.57,.107,.054,.083);
ball(rider,0xcb202a,0,1.63,0,.48,.34,.48);
ball(rider,snow,0,1.53,0,.536,.115,.52);
ball(rider,snow,0,2,0,.154,.16,.154);
box(rider,0xffb526,.16,.76,.408,.18,.46,.081,0,0,.22);
const shade=shape(scene,poleG,0x735049,0,8.308,0,.48,.01,.32);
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

let riding=false,walking=false,first=true,distance=0,speed=0,lean=0,score=0,elapsed=0;
const keys=new Set();
const controls={arrowleft:'a',arrowright:'d',arrowup:'w',arrowdown:'s'};
function key(e){return controls[e.key.toLowerCase()]||e.key.toLowerCase()}
onkeydown=e=>{
  if(e.code==='Space'){e.preventDefault();if(!e.repeat) board()}
  else if(key(e)==='v'&&!e.repeat) first=!first;
  else keys.add(key(e));
};
onkeyup=e=>keys.delete(key(e));
onblur=()=>keys.clear();
for(const btn of document.querySelectorAll('[data-key]')){
  btn.onpointerdown=e=>{btn.setPointerCapture(e.pointerId);keys.add(btn.dataset.key)};
  btn.onlostpointercapture=()=>keys.delete(btn.dataset.key);
  btn.oncontextmenu=e=>e.preventDefault();
}
function ui(){
  $('view').hidden=$('hud').hidden=!riding;
  $('board').textContent=riding?'返回车站':'走到车旁';
  $('info').textContent=riding?'左右倾身摘星　↑ 加速　↓ 刹车':'WASD 移动 · 靠近红车后按空格上车';
  $('meter').style.width='0';
}
function station(finished=false){
  riding=walking=false;
  rider.visible=shade.visible=true;
  $('info').hidden=false;
  rider.position.set(-3.8,8.32,4.5);
  rider.rotation.set(0,-.65,0);
  car.position.copy(frame(0).p);car.quaternion.copy(frame(0).q);
  stars.forEach(star=>star.mesh.visible=true);
  ui();
  if(finished) $('info').textContent='安全到站！  ★ '+score+' / 14　·　再来一圈？';
}
function near(){return rider.position.x>-2.6&&Math.abs(rider.position.z)<1.9}
function board(){
  if(riding) return station();
  if(!near()){walking=true;return}
  riding=true;walking=false;shade.visible=false;
  distance=score=lean=elapsed=0;speed=5;
  ui();
}
$('board').onclick=board;
$('view').onclick=()=>first=!first;
station();
function walk(dt,dx,dz,t){
  if(dx||dz)walking=false;
  const pos=rider.position;
  const step=walking?V(-1.8,8.32,0).sub(pos):V(dx,0,dz);
  if(step.lengthSq()>.01){
    rider.rotation.y=Math.atan2(-step.x,-step.z);
    pos.addScaledVector(step.normalize(),dt*4.6);
    pos.x=T.MathUtils.clamp(pos.x,-6,-1.75);
    pos.z=T.MathUtils.clamp(pos.z,-5.8,7.5);
  }
  boots.forEach((foot,i)=>foot.position.z=-.05+(step.lengthSq()?Math.sin(t*14+i*PI)*.16:0));
  shade.position.set(pos.x,8.31,pos.z);
  $('board').textContent=near()?'上车出发':walking?'前往车旁…':'走到车旁';
  if(walking&&near()){walking=false;$('info').textContent='按空格出发 · V 切换视角'}
  camera.up.copy(up);
  camera.position.set(pos.x*.83-1,11.7,pos.z+5.6);
  camera.lookAt(pos.x*.72,10.15,pos.z-2.3);
}
function ride(dt,dx,dz){
  const {p,u,f,right,q}=frame(distance);
  elapsed+=dt;
  const accel=-9.81*f.y-.005*speed*speed+(dz<0?6:dz>0?-15:0);
  speed=T.MathUtils.clamp(speed+accel*dt,distance<86?10:12,34);
  if(distance>length-26) speed=Math.min(speed,4+(length-distance)*.48);
  lean+=(dx-lean)*(1-Math.exp(-8*dt));
  car.position.copy(p);car.quaternion.copy(q);
  rider.visible=!first;
  rider.position.copy(p).addScaledVector(u,.65).addScaledVector(right,.42*lean);
  rider.quaternion.copy(q);rider.rotateZ(-lean*.31);
  camera.up.copy(u);
  camera.position.copy(p).addScaledVector(u,first?1.96:3.5).addScaledVector(f,first ? .04 : -5.3).addScaledVector(right,lean*.6);
  const target=frame(distance+(first?6:4));
  camera.lookAt(target.p.addScaledVector(target.u,first?1.57:1.05).addScaledVector(right,.73*lean));
  for(const star of stars){
    if(star.mesh.visible&&Math.abs(star.at-distance)<2.6&&star.side*lean>.38){
      star.mesh.visible=false;score++;
      $('score').animate([{transform:'scale(1.35)',background:'#e69826'},{transform:'scale(1)'}],350);
    }
  }
  $('score').textContent='★  '+score+' / 14';
  $('speed').textContent=Math.round(speed*3.6)+' km/h';
  $('info').hidden=elapsed>5;
  $('meter').style.width=100*distance/length+'%';
  distance+=speed*dt;
  if(distance>=length)station(true);
}
const clock=new T.Clock();
renderer.setAnimationLoop(()=>{
  const dt=Math.min(clock.getDelta(),.08), t=clock.elapsedTime;
  const dx=Number(keys.has('d'))-Number(keys.has('a')), dz=Number(keys.has('s'))-Number(keys.has('w'));
  if(riding)ride(dt,dx,dz);
  else {$('info').hidden=false;walk(dt,dx,dz,t)}
  sky.position.copy(camera.position);
  flurry.position.copy(camera.position);
  for(let i=1;i<flakes.length;i+=3){flakes[i]-=dt*1.8;if(flakes[i]<-36)flakes[i]=36}
  snowGeo.attributes.position.needsUpdate=true;
  renderer.render(scene,camera);
});
