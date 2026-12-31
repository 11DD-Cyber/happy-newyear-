import * as T from './three.js';
import {GLTFLoader} from './gltf.js';
const V=(...args)=>new T.Vector3(...args), pi=Math.PI, tau=2*pi;
export const ground=8.3;
export async function garden(scene,paint,shape,box,ball,beam,poleG,glowMap){
  const {scene:assets}=await new GLTFLoader().loadAsync('/park.glb');
  assets.traverse(o=>{
    if(!o.material)return;
    const m=o.material;
    m.color.set("#"+m.name);
    if(m.name==='ffe49b')m.emissive.set(0xffcf74);
    if(m.name==='edaa52'){m.metalness=.25;m.emissive.set(0x522000)}
    m.roughness=.61;
  });
  function model(name,x=0,y=0,z=0,yaw=0){
    const obj=assets.getObjectByName(name).clone();
    obj.position.set(x,y,z);obj.rotation.y=yaw;scene.add(obj);return obj;
  }
  const glowMaterial=new T.SpriteMaterial({map:new T.CanvasTexture(glowMap),transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:.50});
  function glow(x,y,z,size){
    const g=new T.Sprite(glowMaterial);g.position.set(x,y,z);g.scale.setScalar(size);scene.add(g);
  }
  const navy=0x152849,gold='#ffcd74',light='#fff1be',mint='#6af8f3',rose='#ff7693',cream=0xfff4d4;
  // Bake contact shadows, paths and warm pools of light into the snow.
  const atlas=document.createElement('canvas');atlas.width=atlas.height=1536;
  const c=atlas.getContext('2d');c.scale(40,40);c.translate(35,13);
  c.fillStyle='#829ccb';c.fillRect(-35,-13,39,39);
  function pool(x,z,r,color){
    const grad=c.createRadialGradient(x,z,0,x,z,r);
    grad.addColorStop(0,color);grad.addColorStop(1,color.slice(0,7)+'00');
    c.fillStyle=grad;c.fillRect(x-r,z-r,2*r,2*r);
  }
  c.lineCap='round';
  for(const [width,color] of [[4.6,'#667bb3'],[4.45,'#bbcae8'],[4.25,'#939bc3']]){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();
    c.moveTo(-15,21);c.quadraticCurveTo(-15,7,-21.8,1);c.lineTo(-22,-8);
    c.moveTo(-22,0);c.quadraticCurveTo(-13,14,-3,0);c.stroke();
  }
  for(let i=0;i<33000;i++){
    c.fillStyle=i%2?'#e0edff33':'#11235515';
    c.fillRect(Math.random()*38-35,Math.random()*38-13,.033,.033);
  }
  const lamps=[[-18.4,13],[-10.8,13],[-19,6],[-8,4],[-24.4,-5],[-19.6,-5],[-4,-3],[-4,3],[-24,10]];
  for(const [x,z] of lamps){
    model('lamp',x,ground,z);pool(x,z,4.3,'#ffbe71ee');pool(x,z,.91,'#30234caa');
    glow(x,ground+3.81,z,3.1);
  }
  for(const [x,z,yaw] of [[-28,0,pi/2],[-28,6.5,pi/2],[-5,12,-pi/2],[-11,-10,0],[-5,-10,0]]){
    const shop=model('lodge',x,ground,z,yaw);
    const [siding,awning]=x===-5?[0x174058,0x248983]:z>1?[0x16565b,0xb43351]:[0x763d52,0xaf203e];
    shop.traverse(o=>{
      if(o.material?.name==='7d3940')o.material=paint(siding);
      else if(o.material?.name==='d82743')o.material=paint(awning);
    });
    const scale=z>1?.96:1.09;
    shop.scale.set(1,scale,1);
    pool(x,z,5,'#181f4eff');
    pool(x+3*Math.sin(yaw),z+3*Math.cos(yaw),4,'#ffb959da');
    for(const s of [-1,1])glow(x+2.45*Math.sin(yaw)+s*1.52*Math.cos(yaw),ground+1.8,z+2.45*Math.cos(yaw)-s*1.52*Math.sin(yaw),2.8);
  }
  function string(a,b,dip,n){
    let prev;
    for(let j=0;j<=n;j++){
      const p=a.clone().lerp(b,j/n);p.y-=dip*Math.sin(pi*j/n);
      if(prev)beam(prev,p,.019,navy);
      ball(null,j%5?light:rose,p.x,p.y-.08,p.z,.072,.118,.072);
      if(j%3===0)glow(p.x,p.y-.08,p.z,.65);
      prev=p;
    }
  }
  for(const [i,j] of [[0,1],[2,3],[4,5],[6,7],[2,8],[8,0],[3,1]]){
    const at=k=>V(lamps[k][0],ground+4.47,lamps[k][1]);
    string(at(i),at(j),.99,19);
  }
  // Frosted firs with staggered boughs.
  const leaf=new T.ConeGeometry(1,1,7);
  function fir(x,z,h,festive){
    pool(x,z,h*.55,'#1c2557ca');
    shape(null,poleG,0x422036,x,ground+h*.13,z,h*.05,h*.26,h*.05);
    for(let j=0;j<6;j++){
      const rad=h*(.291-j*.039),y=ground+h*(.25+j*.121);
      shape(null,leaf,0x0b4a4e,x,y,z,rad,h*.4,rad,0,j);
      shape(null,leaf,0xd5eaff,x,y+h*.047,z,rad*.889,h*.38,rad*.889,0,j);
      if(festive)for(let i=0;i<24;i++){
        const a=i*tau/24+j;
        const bx=x+Math.cos(a)*rad*.94,bz=z+Math.sin(a)*rad*.94;
        const by=y-h*(.127+.024*Math.cos(4*a));
        ball(null,[gold,rose,light,mint][i%4],bx,by,bz,.097,.097,.097);
        if(i%4===0)glow(bx,by,bz,.58);
      }
    }
    if(festive){
      const star=new T.Shape();
      for(let i=0;i<10;i++){
        const r=i%2?.276:.647,a=i*pi/5+pi/2;
        star[i?'lineTo':'moveTo'](r*Math.cos(a),r*Math.sin(a));
      }
      shape(null,new T.ExtrudeGeometry(star,{depth:.1,bevelEnabled:false}),light,x,ground+h*1.087,z,1,1,1);
      glow(x,ground+h*1.087,z,3.4);
    }
  }
  fir(-15,-2,8.25,true);
  for(const [x,z,h] of [[-31,14,8],[-30,18,6],[-30,-7,7],[-16,-11,6],[-3,17,7],[-10,20,5],[-23,20,8]])fir(x,z,h,false);
  // An inlaid compass rose doubles as a launch pad.
  for(const [r,width] of [[2.26,.035],[2.04,.075],[1,.034]]){
    shape(null,new T.RingGeometry(r-width,r,64),light,-11,ground+.025,6,1,1,1,-pi/2);
  }
  for(let i=0;i<12;i++){
    const a=tau*i/12;
    box(null,gold,-11+1.54*sin(a),ground+.024,6+1.54*cos(a),.12,.022,i%3?.29:.73,0,a);
  }
  pool(-11,6,3,'#ffac52ed');
  // Observatory with four clock faces, pitched copper cap and illuminated dial.
  const dial=document.createElement('canvas');dial.width=dial.height=384;
  const ink=dial.getContext('2d');
  ink.translate(192,192);
  const base=ink.createRadialGradient(0,0,30,0,0,191);
  base.addColorStop(0,'#fffbd4');base.addColorStop(.87,'#ffcf6b');base.addColorStop(1,'#bd593b');
  ink.fillStyle=base;ink.fillRect(-192,-192,384,384);
  ink.fillStyle='#492038';ink.strokeStyle=ink.fillStyle;
  for(let j=0;j<60;j++){
    ink.fillRect(-2,-172,j%5?3:7,j%5?10:28);ink.rotate(pi/30);
  }
  ink.lineCap='round';ink.lineWidth=10;
  ink.beginPath();ink.moveTo(-43,-94);ink.lineTo(0,0);ink.lineTo(-8,-143);ink.stroke();
  const clockTexture=new T.CanvasTexture(dial);clockTexture.colorSpace=T.SRGBColorSpace;
  const clockFace=new T.MeshBasicMaterial({map:clockTexture});
  const stone=0x9c5755,tile=0x154269, snow=0xf2f7ff;
  function spire(x,y,z,h,r){
    for(let i=0;i<3;i++){
      const bottom=r*(1-i/3)**1.44,top=r*(1-(i+1)/3)**1.44;
      shape(null,new T.CylinderGeometry(top,bottom,h/3,8),tile,x,y+h*(i+.5)/3,z,1,1,1);
      shape(null,poleG,i?gold:snow,x,y+h*i/3,z,bottom*1.024,.129,bottom*1.024);
    }
    ball(null,light,x,y+h,z,.193,.244,.193);
    glow(x,y+h,z,2.3);
  }
  const tx=-7.64,tz=-17;
  box(null,stone,tx,10.2,tz,5.64,19.4,5.64);
  for(const k of [-1,1]){
    for(const j of [-1,1]){
      box(null,cream,tx+k*2.7,12,tz+j*2.7,.39,16.4,.39);
      spire(tx+k*2.69,20.55,tz+j*2.69,3.91,.862);
    }
  }
  for(const y of [10,11,13.7,14.19,19.47,20.26]){
    box(null,y===19.47?gold:snow,tx,y,tz,6.36,.216,6.36);
  }
  for(let j=0;j<4;j++){
    const a=j*pi/2;
    const face=new T.Mesh(new T.CircleGeometry(1.94,64),clockFace);
    face.position.set(tx+sin(a)*2.849,16.79,tz+cos(a)*2.849);face.rotation.y=a;scene.add(face);
    shape(null,new T.TorusGeometry(1.997,.095,8,48),gold,...face.position.toArray(),1,1,1,0,a);
    for(let i=-1;i<=1;i++)box(null,gold,tx+sin(a)*2.84+i*cos(a)*1.25,12.35,tz+cos(a)*2.84-sin(a)*i*1.25,.58,1.99,.09,0,a);
    glow(...face.position.toArray(),7);
  }
  spire(tx,20.4,tz,8.76,3.79);
  // Snow banks, wrapped presents, seating and stone paving.
  for(let i=0;i<108;i++){
    const a=i*2.4;
    const x=-15.32+Math.cos(a)*(i%2?2.36:1.83),z=-2+Math.sin(a)*1.8;
    ball(null,snow,x,ground+.051,z,.46,.108+i%4*.038,.4);
  }
  for(let i=0;i<12;i++){
    const a=i*.538,w=.38+i%3*.17,x=-15+cos(a)*1.86,z=-2+sin(a)*1.9;
    box(null,[0xee2443,0x207e82,0xd69440,0x674a9f][i%4],x,ground+w*.53,z,w,w,w);
    for(let j=0;j<2;j++)box(null,light,x,ground+w*.535,z,w*1.02,w*1.02,w*.166,0,j*pi/2);
    ball(null,gold,x,ground+w*1.09,z,.128,.089,.138);
  }
  for(const x of [-20.7,-10.86]){
    for(let i=0;i<4;i++){
      box(null,0x915345,x,ground+.55,16.9+.168*i,2.8,.144,.151);
      box(null,i===3?snow:0x915345,x,ground+.78+.162*i,17.51,2.8,.142,.121);
    }
    for(const k of [-1,1]){
      box(null,navy,x+k*1.06,ground+.59,17.37,.121,1.19,.17);
      box(null,navy,x+k*1.06,ground+.292,16.96,.126,.584,.167);
    }
  }
  for(const [x,z] of lamps){
    for(let i=0;i<5;i++)ball(null,0xdbeaff,x+.33*cos(i*1.2),ground+.022,z+.32*sin(i*1.2),.18,.084,.165);
  }
  c.strokeStyle='#2d42642b';c.lineWidth=.026;
  for(let k=-6;k<19;k++){
    for(let i=-2;i<3;i++){
      const x=-17.16+i*1.12+(k%2)*.55,z=k*.67+7.28;
      if(z>8&&z<19&&Math.abs(x+15)<2.38)c.strokeRect(x,z,1.11,.664);
    }
  }
  const tex=new T.CanvasTexture(atlas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  tex.repeat.x=33.52/38.4;
  const deck=new T.Mesh(new T.PlaneGeometry(33.52,38.4),new T.MeshBasicMaterial({map:tex}));
  deck.rotation.x=-pi/2;deck.position.set(-18.24,ground,6.2);scene.add(deck);
  box(null,0x6879a8,-18.24,7.35,6.2,33.52,1.845,38.4);
  // Split under the rails so supports and the descending track stay clear.
  for(const [ax,az,bx,bz] of [[-33,-11,-33,21],[-33,21,-2,21],[-33,-11,-2,-11],[-1.75,-11,-1.75,-3],[-1.75,3,-1.75,21]]){
    const a=V(ax,ground,az),b=V(bx,ground,bz);
    for(let j=0;j<=10;j++){
      const p=a.clone().lerp(b,j/10);
      box(null,navy,p.x,ground+.57,p.z,.15,1.14,.15);
      ball(null,gold,p.x,ground+1.21,p.z,.105,.105,.105);
    }
    for(const y of [.45,1.06])beam(a.clone().add(V(0,y,0)),b.clone().add(V(0,y,0)),.059,cream);
  }
  // Wheel, brass spokes, marquee lights and freely hanging gondolas.
  const center=V(-22,ground+12.08,-9),radius=8.38;
  const wheel=new T.Group();wheel.position.copy(center);scene.add(wheel);
  const bulbG=new T.SphereGeometry(.104,7,5);
  const bulbs=new T.InstancedMesh(bulbG,paint('#ffffff'),192);
  wheel.add(bulbs);
  for(let i=0;i<192;i++){
    const r=i%2?radius:radius-.61,a=i*pi/96;
    bulbs.setMatrixAt(i,new T.Matrix4().makeTranslation(r*cos(a),r*sin(a),.53));
    bulbs.setColorAt(i,new T.Color(i%2?light:(i%4?rose:mint)));
  }
  for(const r of [radius,radius-.61,2.19,1.96,1.31]){
    shape(wheel,new T.TorusGeometry(r,.078,8,112),r===radius?gold:cream,0,0,.28,1,1,1);
  }
  for(let j=0;j<24;j++){
    const a=j*pi/12;
    box(wheel,j%2?navy:0xfac074,3.91*cos(a),3.91*sin(a),0,8.02,.071,.101,0,0,a);
  }
  for(const s of [-1,1])for(const k of [-1,1]){
    beam(center.clone().add(V(0,0,k*.84)),V(-22+s*5.76,ground,-9+k*1.62),.26,navy);
  }
  ball(wheel,navy,0,0,.61,1.42,1.42,.61);
  ball(wheel,gold,0,0,.67,1.24,1.24,.62);
  ball(wheel,navy,0,0,.77,1.02,1.02,.63);
  for(let i=0;i<8;i++)box(wheel,light,0,0,1.41,.072,i%2?1.11:1.77,.073,0,0,i*pi/8);
  const gondolas=Array.from({length:12},(_,i)=>{
    const g=model('cabin');
    if(i%2)g.traverse(o=>{if(o.material?.name==='d82743')o.material=paint(0x077d9c)});
    return g;
  });
  function spin(frac){
    wheel.rotation.z=tau*frac;
    gondolas.forEach((g,i)=>{
      const a=tau*(frac+i/12);
      g.position.set(-22+radius*sin(a),center.y-radius*cos(a)-3.69,-7.75);
    });
  }
  spin(0);
  return {model,spin,cabin:gondolas[0],gondolas};
}
const {sin,cos}=Math;
