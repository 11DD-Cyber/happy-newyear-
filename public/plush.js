import * as T from './three.js';

// Paint straight onto the remeshed head. All markings use the same coordinates
// on the velvet undercoat and the individual fibres.
function faceMap(bunny){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1024;
  const ctx=canvas.getContext('2d');
  ctx.setTransform(512,0,0,-512,512,2.4*512);
  function oval(x,y,rx,ry,color,angle=0){
    ctx.fillStyle=color;
    ctx.beginPath();ctx.ellipse(x,y,rx,ry,angle,0,Math.PI*2);ctx.fill();
  }
  function blush(x,y,rx,ry,c){
    ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
    const g=ctx.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,c);g.addColorStop(.5,c+'ab');g.addColorStop(1,c+'00');
    oval(0,0,1,1,g);ctx.restore();
  }
  if(!bunny){
    for(const k of [-1,0,1])oval(k*.139,1.744,.043,k?.139:.185,'#db824d',k*.21);
    ctx.beginPath();ctx.moveTo(0,1.505);
    for(const s of [1,-1]){
      if(s===-1){ctx.lineTo(-.74,.54);ctx.lineTo(-.74,.955)}
      if(s===1){
        ctx.bezierCurveTo(.108,1.451,.076,1.133,.273,1.097);
        ctx.bezierCurveTo(.489,1.05,.485,.91,.74,.955);ctx.lineTo(.74,.54);
      }else{
        ctx.bezierCurveTo(-.485,.91,-.489,1.05,-.273,1.097);
        ctx.bezierCurveTo(-.076,1.133,-.108,1.451,0,1.505);
      }
    }
    ctx.fillStyle='#fff3dc';ctx.fill();
  }
  for(const s of [-1,1]){
    if(bunny)blush(s*.381,1.936,.133,.292,'#fb929d');
    else{
      ctx.beginPath();ctx.moveTo(s*.322,1.665);
      ctx.quadraticCurveTo(s*.54,1.867,s*.554,1.825);
      ctx.quadraticCurveTo(s*.609,1.739,s*.581,1.526);
      ctx.closePath();ctx.fillStyle='#ffac9c';ctx.fill();
    }
    blush(s*.405,1.036,.163,.097,'#fc8493');
    for(const k of [-1,1])oval(s*.409+k*.023,1.033,.007,.023,'#ffdcc9',-.29);
    ctx.beginPath();ctx.moveTo(0,1.079);
    ctx.bezierCurveTo(.008*s,1.038,.058*s,1.038,.079*s,1.072);
    ctx.strokeStyle='#522835';ctx.lineCap='round';ctx.lineWidth=.018;ctx.stroke();
    if(!bunny)for(const k of [-1,1]){
      ctx.beginPath();ctx.moveTo(.527*s,1.063+k*.025);ctx.lineTo(.609*s,1.058+k*.047);
      ctx.strokeStyle='#975337';ctx.lineWidth=.011;ctx.stroke();
    }
  }
  ctx.beginPath();ctx.moveTo(0,1.076);
  ctx.bezierCurveTo(-.1,1.138,-.006,1.138,.031,1.126);
  ctx.quadraticCurveTo(.071,1.113,0,1.076);
  ctx.fillStyle=bunny?'#aa4c55':'#633334';ctx.fill();
  oval(-.013,1.116,.01,.005,'#ffc49c');
  const tex=new T.CanvasTexture(canvas);
  return tex;
}
const vertexShader=`
varying vec3 xyz,n;
varying float fluff;
attribute float fibre;
void main(){
  xyz=position;
  n=normalMatrix*normal;
  fluff=fibre;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const fragmentShader=`
uniform sampler2D markings;
uniform bool bunny,head;
varying vec3 xyz,n;
varying float fluff;
void main(){
  vec3 nn=normalize(n);
  vec3 ivory=vec3(1.,.963,.902);
  vec3 c=bunny?ivory:vec3(1.,.698,.42);
  if(head&&xyz.z<-.018){
    vec4 ink=texture2D(markings,vec2(xyz.x*.5,(xyz.y-.4)*.5)+vec2(.5,0.));
    c=mix(c,ink.rgb,ink.a);
  }
  if(!head&&!bunny){
    float bib=1.-smoothstep(.91,1.,length(vec2(xyz.x/.314,(xyz.y-.36)/.295)));
    c=mix(c,ivory,xyz.z<-.16?bib:0.);
  }
  float lum=.77+.214*dot(nn,normalize(vec3(-.51,.8,.91)));
  float rim=pow(1.-max(0.,nn.z),2.);
  c=c*lum+vec3(.19,.155,.134)*rim;
  c*=.94+.13*fluff;
  if(head)c*=.82+.18*smoothstep(.63,.99,xyz.y);
  else c*=1.-.21*smoothstep(.38,.68,xyz.y);
  gl_FragColor=vec4(c,1.);
}`;

export function dress(model,name,body){
  const bunny=name==='berry';
  const markings=faceMap(bunny);
  for(const head of [true,false]){
    const part=model(name+(head?'Head':'Torso'));
    body.add(part);
    const material=new T.ShaderMaterial({uniforms:{markings:{value:markings},bunny:{value:bunny},head:{value:head}},vertexShader,fragmentShader});
    const meshes=[];
    part.traverse(o=>{if(o.isMesh)meshes.push(o)});
    for(const skin of meshes){
      skin.material=material;
      const geom=skin.geometry;
      const pos=geom.attributes.position, norm=geom.attributes.normal;
      geom.setAttribute('fibre',new T.BufferAttribute(new Float32Array(pos.count).fill(.46),1));
      const count=head?61000:14000;
      const positions=new Float32Array(count*6),normals=new Float32Array(count*6),fibres=new Float32Array(count*2);
      const indices=geom.index.array;
      const pt=new T.Vector3(),dir=new T.Vector3(),tmp=new T.Vector3();
      let seed=14868;
      const rand=()=> (seed=seed*16807%2147483647)/2147483647;
      for(let i=0;i<count;i++){
        const k=Math.floor(rand()*indices.length/3)*3;
        const a=Math.sqrt(rand()),b=rand();
        pt.set(0,0,0);dir.set(0,0,0);
        for(let j=0;j<3;j++){
          const w=j===0?1-a:j===1?a*(1-b):a*b;
          pt.addScaledVector(tmp.fromBufferAttribute(pos,indices[k+j]),w);
          dir.addScaledVector(tmp.fromBufferAttribute(norm,indices[k+j]),w);
        }
        dir.normalize();
        pt.toArray(positions,i*6);
        dir.toArray(normals,i*6);dir.toArray(normals,i*6+3);
        const height=.009+rand()*.019;
        pt.addScaledVector(dir,height);
        pt.y-=.008*rand();pt.x+=(rand()-.5)*.012;
        pt.toArray(positions,i*6+3);
        fibres[2*i]=rand()*.4;fibres[2*i+1]=rand()*1.34;
      }
      const lines=new T.BufferGeometry();
      lines.setAttribute('position',new T.BufferAttribute(positions,3));
      lines.setAttribute('normal',new T.BufferAttribute(normals,3));
      lines.setAttribute('fibre',new T.BufferAttribute(fibres,1));
      const fur=new T.LineSegments(lines,material);
      fur.onBeforeRender=(_,scene,camera)=>lines.setDrawRange(0,camera.position.distanceTo(skin.getWorldPosition(tmp))<5?count*2:count*.4);
      skin.add(fur);
    }
  }
}
