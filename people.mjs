import * as T from 'three';
import {headShape,headMaterial,scalpPoint} from './anatomical-head.mjs';

// Each horizontal ring specifies height, half-width, half-depth, and its
// fore/aft displacement in joint-local coordinates. The joint anchors stay
// fixed when the wearer changes posture. Positive Z faces the toy.
export const contours={
  jersey:[[-1,.65,.71,0],[-.94,.85,.86,0],[-.84,.88,.89,0],[-.36,.83,.93,.06],[.18,.9,.98,.03],[.54,1,.92,0],[.78,.99,.81,0],[.93,.79,.66,0],[1,.32,.41,0]],
  pelvis:[[-1,.40,.60,0],[-.75,.84,.90,0],[-.28,1,1,-.05],[.44,.91,.91,0],[.91,.80,.79,0],[1,.72,.73,0]],
  thigh:[[-1,.68,.71,0],[-.76,.92,.96,0],[-.24,1,1,.02],[.44,.81,.85,.035],[.86,.70,.73,0],[1,.53,.63,0]],
  calf:[[-1,.60,.62,0],[-.72,.82,.88,0],[-.30,.94,1,-.025],[.08,.91,.91,-.065],[.74,.60,.62,0],[1,.47,.50,0]],
  sleeve:[[-1,.6,.65,0],[-.70,.95,.91,0],[-.28,1,1,0],[.80,.86,.89,0],[.91,.87,.92,0],[1,.81,.84,0]],
  arm:[[-1,.70,.72,0],[-.76,.95,.95,0],[-.33,1,1,0],[.35,.85,.83,0],[.86,.72,.73,0],[1,.60,.61,0]],
  forearm:[[-1,.70,.72,0],[-.71,.98,.96,0],[-.27,1,1,0],[.40,.76,.77,0],[.89,.58,.63,0],[1,.47,.58,0]],
  head:[[-1,.20,.38,.10],[-.91,.44,.56,.12],[-.68,.71,.79,.105],[-.35,.88,.88,.08],[.00,.975,.97,.015],[.27,1,1,-.007],[.52,.97,.98,-.04],[.76,.81,.82,-.06],[.92,.53,.58,-.065],[1,.13,.17,-.055]],
  sneaker:[[-1,.71,.81,.015],[-.94,.90,.96,.023],[-.76,.98,1,.022],[-.54,1,1,.019],
    [-.31,.95,.97,.002],[-.08,.89,.87,-.055],[.20,.83,.71,-.16],[.57,.75,.49,-.29],[.82,.68,.38,-.36],[1,.54,.31,-.39]]
};
const models=new Map();
function loft(key){
  if(models.has(key))return models.get(key);
  const rings=contours[key],cols=24,pts=[],uv=[],idx=[];
  const rows=[[-1,0,0,rings[0][3]],...rings,[1,0,0,rings.at(-1)[3]]];
  rows.forEach(([y,w,d,z],j)=>{
    for(let i=0;i<=cols;i++){
      const a=i*2*Math.PI/cols;
      pts.push(w*Math.sin(a),y,d*Math.cos(a)+z);uv.push(i/cols,(y+1)*.5);
      if(j>0&&i<cols){
        const k=(j-1)*(cols+1)+i;idx.push(k,k+1,k+cols+2,k,k+cols+2,k+cols+1);
      }
    }
  });
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();g.userData.reusable=true;models.set(key,g);return g;
}
const ball=new T.SphereGeometry(1,18,12);ball.userData.reusable=true;
const fabric=new Map();
const pupil=new T.MeshStandardMaterial({color:0x271e21,roughness:.39});
const white=new T.MeshStandardMaterial({color:0xf4eee1,roughness:.56});
const iris=[0x60462d,0x634e3f,0x526d61,0x566e81].map(color=>new T.MeshStandardMaterial({color,roughness:.41}));
function dot(parent,mat,x,y,z,w,h,d){
  const m=new T.Mesh(ball,mat);m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m;
}
function textured(base,part,style){
  const key=[base.uuid,part,style].join(':');if(fabric.has(key))return fabric.get(key);
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256;const c=canvas.getContext('2d');
  c.fillStyle='#fff';c.fillRect(0,0,256,256);
  // The drawing wraps around the actual garment bands, so hems stay attached
  // to a bent arm, waistband or shoe rather than floating on its surface.
  if(part==='sneaker'){
    c.fillStyle='#7a858d';c.fillRect(0,205,256,51);
    c.fillStyle='#f8f4e7';c.fillRect(0,212,256,28);
    c.fillStyle='#c8d1cc';for(let x=0;x<256;x+=8)c.fillRect(x,239,3,17);
    for(const start of [0,256]){
      c.strokeStyle='#f5f1df';c.lineWidth=4;
      for(let i=0;i<3;i++){c.beginPath();c.moveTo(start-14-i*2,85+i*17);c.lineTo(start+14+i*2,91+i*17);c.stroke();}
    }
    c.strokeStyle='#f5f4dd';c.lineWidth=5;
    for(const x of [68,188]){
      c.beginPath();c.moveTo(x-23,155);c.quadraticCurveTo(x+1,165,x+19,137);c.stroke();
      c.fillStyle='#a4aaa5';c.fillRect(x-20,182,39,4);
    }
  }else{
    const end=part==='jersey'?239:part==='sleeve'?9:part==='pelvis'?15:231;
    if(style===1&&(part==='jersey'||part==='sleeve')){
      c.fillStyle='#aeafac';for(let i=50;i<231;i+=30)c.fillRect(0,i,256,9);
    }
    c.fillStyle='#b8bab8';c.fillRect(0,end,256,5);
    c.fillStyle='#dadbd6';for(let x=0;x<256;x+=6)c.fillRect(x,end+6,3,1);
    if(part==='jersey'){
      c.fillStyle='#bcc2c0';c.fillRect(0,0,256,12);
      if(style===2){for(const x of [0,255]){c.fillStyle='#b7bdbc';c.fillRect(x-24,82,48,39);c.fillStyle='#dfdfd4';c.fillRect(x-24,84,48,3);}}
      if(style===3){
        c.fillStyle='#bdc5c0';c.fillRect(0,18,256,48);
        c.fillStyle='#e4e5d8';c.fillRect(0,65,256,7);
      }
      if(style===4)for(const x of [-9,121,247]){
        c.fillStyle='#e9eadf';
        c.beginPath();c.moveTo(x,72);c.lineTo(x+11,87);c.lineTo(x,103);c.lineTo(x-11,87);c.fill();
      }
      if(style===5){
        c.fillStyle='#b9c2bf';c.fillRect(0,164,256,72);
        c.strokeStyle='#e4e7dc';c.lineWidth=2;c.strokeRect(13,66,22,26);
      }
    }
    if(part==='thigh'||part==='calf'){
      c.fillStyle='#b9bdbd';for(const x of [65,191])c.fillRect(x,0,2,256);
    }
    if(part==='pelvis'){c.fillStyle='#888e91';c.fillRect(0,6,256,14);}
  }
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=T.RepeatWrapping;
  const m=base.clone();m.map=tex;m.roughness=.84;fabric.set(key,m);return m;
}

export function bodyPart(parent,part,style=0){
  const {kind,point,half,direction}=part;
  let mat=part.material;
  if(['jersey','sleeve','pelvis','sneaker'].includes(kind)||part.denim)mat=textured(mat,kind,style);
  const mesh=new T.Mesh(contours[kind]?loft(kind):ball,mat);
  mesh.position.copy(point);mesh.scale.copy(half);
  if(direction)mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),direction);
  if(part.yaw)mesh.rotateY(part.yaw);
  if(part.pitch)mesh.rotateX(part.pitch);
  parent.add(mesh);return mesh;
}
// Exact support of a ring profile along a direction in scaled joint space.
export function support(kind,nx,ny,nz) {
  if(!contours[kind])return Math.hypot(nx,ny,nz);
  let far=-Infinity;
  for(const [y,w,d,z] of contours[kind])far=Math.max(far,ny*y+nz*z+Math.hypot(nx*w,nz*d));
  return far;
}
function hairMesh(scalp,style,type,features) {
  const key=['hair',type,features,style].join(':');if(models.has(key))return models.get(key);
  const xyz=[],uv=[],index=[],w=40,h=12;
  for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
    const a=i*2*Math.PI/w,front=Math.cos(a),u=j/h;
    const fringe=style===0?.082*Math.sin(a*3+.5):style===1?.060*Math.sin(a*8):style===5?.10*Math.cos(a*2):.038*Math.cos(a*5);
    const end=(style>=5?1.66:1.49)-.50*front+fringe;
    const lat=u*end,y=1.018*Math.cos(lat),[x,z]=scalp(y,i);
    const lift=(style===1?.062:.033)+.013*Math.sin(a*(style===1?14:9)+u*13);
    xyz.push(x+Math.sin(a)*lift*Math.sin(lat),y+.036+lift*Math.cos(lat),z+front*lift*Math.sin(lat));
    uv.push(i/w,1-u);
    if(i<w&&j<h){const n=j*(w+1)+i;index.push(n,n+w+1,n+1,n+1,n+w+1,n+w+2);}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals();g.userData.reusable=true;models.set(key,g);return g;
}
export function hairLocks(style){
  switch(style){
    case 2: return [-1,1].flatMap(s=>[
      [s*.74,.28,-.38,.22,.22,.22],[s*.78,.03,-.42,.17,.20,.18],[s*.80,-.22,-.48,.115,.20,.13]
    ]);
    case 3: return [[0,.49,-.83,.35,.30,.33],[0,.66,-.75,.25,.21,.29]];
    case 4: return [[0,.44,-.82,.24,.22,.26],[.08,.17,-1,.21,.31,.23],
      [.13,-.17,-1.04,.16,.25,.17],[.15,-.42,-.99,.10,.19,.13]];
    case 5: return [-1,1].flatMap(s=>[[s*.68,-.17,-.30,.205,.43,.29],[s*.56,-.42,-.51,.25,.24,.26]]);
    case 6: return [-1,1].flatMap(s=>Array.from({length:5},(_,i)=>
      [s*(.68+.032*Math.sin(i*2)),-i*.17+.15,-.53-i*.034,.217-i*.012,.27,.23-i*.01]));
    default: return [];
  }
}
const glassesRim=new T.TorusGeometry(1,.10,7,24);
glassesRim.userData.reusable=true;
function cartoonFace(g,skin,hair,eyes,expression,glasses,features){
  const squash=[.92,.97,.89,1][features%4];
  const head=new T.Mesh(loft('head'),skin);
  head.scale.set(squash,1,.90);
  g.add(head);
  function profileAt(y){
    const rings=contours.head;
    const i=rings.findIndex(ring=>ring[0]>=y);
    const b=rings[i<0?rings.length-1:Math.max(1,i)],a=rings[rings.indexOf(b)-1];
    const t=T.MathUtils.clamp((y-a[0])/(b[0]-a[0]),0,1);
    return [T.MathUtils.lerp(a[1],b[1],t)*squash,T.MathUtils.lerp(a[2],b[2],t)*.90,T.MathUtils.lerp(a[3],b[3],t)*.90];
  }
  function frontAt(x,y){
    const [w,d,z]=profileAt(y);
    return z+d*Math.sqrt(Math.max(0,1-(x/w)**2));
  }
  const y=.11,spacing=[.288,.323,.302,.313][features%4];
  eyes.position.y=y;
  for(const side of [-1,1]){
    const x=side*spacing,z=frontAt(x,y);
    const smiling=expression==='laughing';
    dot(eyes,pupil,x,0,z+.008,.071,smiling?.062:.092,.032).rotation.y=side*.27;
    dot(eyes,white,x-.014,.023,z+.033,.017,.017,.011);
    const brow=dot(g,hair,x,y+.177,frontAt(x,y+.177)+.013,.094,.022,.027);
    brow.rotation.z=side*(expression==='worried'?-.25:.12);
    dot(g,skin,side*squash*.897,-.097,-.053,.122,.166,.097);
    if(glasses){
      const rim=new T.Mesh(glassesRim,hair);
      rim.position.set(x,y,z+.068);rim.scale.set(.153,.128,.10);g.add(rim);
    }
  }
  if(glasses)dot(g,hair,0,y+.023,frontAt(0,y)+.018,.153,.014,.019);
  const noseY=-.094,noseWidth=[.092,.114,.104,.119][features%4];
  dot(g,skin,0,noseY,frontAt(0,noseY)+.002,noseWidth,.081,.078);
  const sign=expression==='worried'?-1:1;
  const breadth=expression==='laughing'?.141:.107;
  const key=['smile',features,expression].join(':');
  if(!models.has(key)){
    const curve=new T.CatmullRomCurve3([-1,-.50,0,.50,1].map(step=>{
      const x=step*breadth,y=-.366+sign*.041*step*step;
      return new T.Vector3(x,y,frontAt(x,y)+.005);
    }));
    const smile=new T.TubeGeometry(curve,12,.012,6);
    smile.userData.reusable=true;models.set(key,smile);
  }
  g.add(new T.Mesh(models.get(key),pupil));
  return (y,i)=>{
    const [w,d,z]=profileAt(y),angle=i*Math.PI/20;
    return [w*Math.sin(angle),z+d*Math.cos(angle)];
  };
}
export function faceFeatures(parent,{r,style,hair,skin,eyeColor=0,expression='neutral',adult=false,glasses=false,features=0,type=3}){
  const g=new T.Group();g.scale.setScalar(r);parent.add(g);
  const eyes=new T.Group();g.add(eyes);
  // Keep children's faces illustrated. The anatomy below the head still uses
  // real proportions and joint lengths. The adult driver has a separate face.
  const head=adult?headShape(type,features,true,expression):null;
  const scalp=head?(y,index)=>scalpPoint(head,y,index):cartoonFace(g,skin,hair,eyes,expression,glasses,features);
  const cap=new T.Mesh(hairMesh(scalp,style,adult?'adult':'child',features),hair);g.add(cap);
  if(style===1){
    for(let ring=0;ring<3;ring++)for(let i=0;i<20;i++){
      const index=(i*2+ring)%40,lat=.30+ring*.25;
      const y=Math.cos(lat),[x,z]=scalp(y,index);
      dot(g,hair,x,y+.046,z,.107,.106+.018*Math.sin(i*2.4),.108);
    }
  }
  for(const [x,y,z,w,h,d] of hairLocks(style)){
    const lock=dot(g,hair,x,y,z,w,h,d);
    lock.rotation.z=x*.12;
  }
  if(!head)return eyes;
  g.add(new T.Mesh(head.geometry,headMaterial(skin)));
  const [x,y,z,rx,ry,rz]=head.eye;
  eyes.position.y=y;
  for(const s of [-1,1]){
    const X=s*x,front=z+rz*.93;
    dot(eyes,white,X,0,z,rx*.96,ry*.96,rz*.96);
    dot(eyes,iris[eyeColor%iris.length],X,.003,front,.055,.057,.013);
    dot(eyes,pupil,X,.003,front+.010,.025,.029,.007);
    dot(eyes,white,X-.010,.017,front+.016,.008,.008,.003);
    if(glasses){
      const rim=new T.Mesh(glassesRim,hair);
      rim.position.set(X,y,front+.11);rim.scale.set(.199,.145,.15);
      g.add(rim);
    }
  }
  if(glasses)dot(g,hair,0,y+.04,z+rz+.115,.139,.017,.017);
  return eyes;
}
