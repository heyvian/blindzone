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
function loft(key,rings=contours[key]){
  if(models.has(key))return models.get(key);
  const cols=24,pts=[],uv=[],idx=[];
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
const haircuts={
  solveig:{depth:1.59,sweep:.05,lift:.052},
  fawn:{depth:1.72,sweep:.035,lift:.044},
  victoria:{depth:1.67,sweep:-.155,lift:.074},
  kelly:{depth:1.63,sweep:.082,lift:.063},
  alix:{depth:1.81,sweep:-.16,lift:.064}
};
function hairMesh(scalp,style,type,features,character) {
  const cut=haircuts[character];
  const key=['hair',type,features,cut?character:style].join(':');if(models.has(key))return models.get(key);
  const w=40,h=12,baseLift=cut?.lift??(style===1?.062:.033);
  const [,crownZ]=scalp(1,w/4);
  const xyz=[0,1.054+baseLift,crownZ],uv=[.5,1],index=[];
  for(let i=0;i<w;i++)index.push(0,i+1,i+2);
  for(let j=1;j<=h;j++)for(let i=0;i<=w;i++){
    const a=i*2*Math.PI/w,front=Math.cos(a),u=j/h;
    const fringe=style===0?.082*Math.sin(a*3+.5):style===1?.060*Math.sin(a*8):style===5?.10*Math.cos(a*2):.038*Math.cos(a*5);
    const end=cut?cut.depth-.58*front+cut.sweep*Math.sin(a): (style>=5?1.66:1.49)-.50*front+fringe;
    const lat=u*end,y=1.018*Math.cos(lat),[x,z]=scalp(y,i);
    const lift=baseLift+(cut?.006*Math.cos(a*11+u*3):.013*Math.sin(a*(style===1?14:9)+u*13));
    xyz.push(x+Math.sin(a)*lift*Math.sin(lat),y+.036+lift*Math.cos(lat),z+front*lift*Math.sin(lat));
    uv.push(i/w,1-u);
    if(i<w&&j<h){const n=1+(j-1)*(w+1)+i;index.push(n,n+w+1,n+1,n+1,n+w+1,n+w+2);}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals();g.userData.reusable=true;models.set(key,g);return g;
}
const namedLocks={
  solveig:Array.from({length:8},(_,i)=>[
    -.79-.047*(i%2)-.035*Math.sin(i*.67),.26-i*.211,-.44+i*.094,
    .186-i*.010,.179-i*.006,.185-i*.009
  ]),
  fawn:[[-.35,-.55,-.69,.40,.67,.22],[.35,-.55,-.69,.40,.67,.22],
    [-.77,-.43,-.43,.22,.89,.28],[.77,-.43,-.43,.22,.89,.28]],
  victoria:[[0,-.34,-.68,.74,.75,.30],...[-1,1].flatMap(side=>[
    [side*.77,.18,-.40,.28,.49,.30],[side*.78,-.21,-.50,.25,.54,.28],
    [side*.70,-.69,-.58,.24,.53,.25]
  ])],
  kelly:[[-.37,-.27,-.69,.43,.43,.22],[.37,-.27,-.69,.43,.43,.22],...[-1,1].flatMap(side=>[
    [side*.79,.16,-.39,.22,.38,.26],[side*.75,-.08,-.44,.21,.34,.25],
    [side*.80,-.36,-.46,.20,.26,.24],[side*.72,-.53,-.47,.20,.23,.24]
  ])],
  alix:[[0,-.53,-.70,.68,.70,.26],...[-1,1].flatMap(side=>[
    [side*.76,-.19,-.43,.26,.52,.34],[side*.81,-.66,-.48,.23,.44,.27],
    [side*.69,-1.02,-.44,.25,.43,.25],[side*.75,-1.40,-.35,.18,.35,.20],
    [side*.66,-1.67,-.29,.13,.23,.15]
  ])],
  odin:[]
};
export function hairLocks(style,character){
  if(Object.hasOwn(namedLocks,character))return namedLocks[character];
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
const braidHair=new T.MeshStandardMaterial({color:0xb45531,roughness:.69});
const braidShade=new T.MeshStandardMaterial({color:0x974428,roughness:.71});
const braidTie=new T.MeshStandardMaterial({color:0xe5b855,roughness:.65});
const namedHair={
  solveig:braidHair,
  fawn:new T.MeshStandardMaterial({color:0x201c21,roughness:.61}),
  victoria:new T.MeshStandardMaterial({color:0x211c23,roughness:.57}),
  alix:new T.MeshStandardMaterial({color:0x674127,roughness:.64})
};
let victoriaHair;
function texturedVictoriaHair(){
  if(victoriaHair)return victoriaHair;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
  const context=canvas.getContext('2d');
  context.fillStyle='#27222a';context.fillRect(0,0,256,256);
  context.lineCap='round';
  // Layer short, uneven ripples over longer waves. The same texture wraps
  // the cap and locks, keeping their silhouettes and part line intact.
  for(let i=0;i<64;i++)for(let row=0;row<5;row++){
    const x=4*i+2*Math.sin(i*2.14+row),y=52*row+13*Math.sin(i*2.39);
    const wave=4+2*Math.sin(i*1.81+row*.84);
    context.strokeStyle=['#16141a','#3d3540','#312b35','#211d25'][Math.abs(i*7+row*3)%4];
    context.lineWidth=1.7+(i%3)*.52;
    for(const offset of [-256,0,256]){
      const start=x+offset;
      context.beginPath();context.moveTo(start,y-17);
      context.bezierCurveTo(start-wave*2,y-2,start+wave*1.8,y+10,start+wave*.35,y+24);
      context.quadraticCurveTo(start-wave*1.8,y+42,start+wave*.5,y+56);
      context.stroke();
    }
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping;
  const relief=new T.CanvasTexture(canvas);relief.wrapS=T.RepeatWrapping;
  victoriaHair=new T.MeshStandardMaterial({map,bumpMap:relief,bumpScale:.035,roughness:.75});
  return victoriaHair;
}
const frames={
  odin:new T.MeshStandardMaterial({color:0x161719,roughness:.42}),
  kelly:new T.MeshStandardMaterial({color:0x473e32,roughness:.46}),
  alix:new T.MeshStandardMaterial({color:0x592d46,roughness:.44})
};
const sportsLens=new T.MeshStandardMaterial({color:0x202c38,roughness:.24});
const fawnHead=contours.head.map(([y,w,d,z])=>[
  y,w*(y===-.68?1.07:y===-.35?1.055:1),d,z
]);
const straightHairProfile=[
  [-1,.36,.38,0],[-.95,.68,.65,0],[-.80,.84,.83,0],[-.52,.93,.93,0],
  [-.16,1,1,0],[.30,.99,.96,0],[.65,.86,.81,0],[.87,.62,.64,0],[1,.18,.25,0]
];

function accessoryTube(key,points,thickness,closed=false){
  if(!models.has(key)){
    const curve=new T.CatmullRomCurve3(points,closed);
    const geometry=new T.TubeGeometry(curve,points.length,thickness,6,closed);
    geometry.userData.reusable=true;
    models.set(key,geometry);
  }
  return models.get(key);
}
function characterGlasses(g,character,features,spacing,y,frontAt){
  const material=frames[character],key='eyewear:'+character+':'+features;
  const sporty=character==='odin',upswept=character==='alix';
  const bridgeY=y+(sporty?.089:.031);
  let bridgeWidth=.10;
  for(const side of [-1,1]){
    const points=[];
    if(sporty){
      // The sloped ends wrap close around the front contour toward the ears.
      const top=[],bottom=[],positions=[],indices=[];
      for(let i=0;i<=12;i++){
        const t=i/12,x=side*(.065+.72*t),curve=Math.sin(Math.PI*t);
        const upper=y+.08+.055*curve-.033*t;
        const lower=y+.045-.158*curve-.05*t;
        top.push(new T.Vector3(x,upper,frontAt(x,upper)+.082));
        bottom.push(new T.Vector3(x,lower,frontAt(x,lower)+.082));
      }
      for(let i=0;i<top.length;i++){
        positions.push(...top[i],...bottom[i]);
        if(i+1===top.length)continue;
        const a=i*2;
        if(side===1)indices.push(a,a+1,a+2,a+2,a+1,a+3);
        else indices.push(a,a+2,a+1,a+2,a+3,a+1);
      }
      const lensKey=key+':lens:'+side;
      if(!models.has(lensKey)){
        const lens=new T.BufferGeometry();
        lens.setAttribute('position',new T.Float32BufferAttribute(positions,3));
        lens.setIndex(indices);
        lens.computeVertexNormals();
        lens.userData.reusable=true;
        models.set(lensKey,lens);
      }
      g.add(new T.Mesh(models.get(lensKey),sportsLens));
      points.push(...top,...bottom.reverse());
      bridgeWidth=.077;
    }else{
      const center=spacing+.021,width=upswept?.205:.192,height=upswept?.116:.119;
      const round=value=>Math.sign(value)*Math.abs(value)**.68;
      for(let i=0;i<24;i++){
        const angle=i*Math.PI/12,horizontal=round(Math.cos(angle)),vertical=round(Math.sin(angle));
        const x=side*(center+horizontal*width+(upswept?.024:0)*horizontal*vertical);
        const zY=y+height*vertical+(upswept?.05:.009)*horizontal;
        points.push(new T.Vector3(x,zY,frontAt(x,zY)+.073));
      }
      bridgeWidth=center-width+.014;
    }
    g.add(new T.Mesh(accessoryTube(key+':rim:'+side,points,sporty?.028:.021,true),material));
    const outer=points.reduce((edge,point)=>Math.abs(point.x)>Math.abs(edge.x)?point:edge);
    const temple=[outer,new T.Vector3(side*.916,outer.y-.043,outer.z*.43),new T.Vector3(side*.945,outer.y-.060,-.065)];
    g.add(new T.Mesh(accessoryTube(key+':temple:'+side,temple,.023),material));
  }
  const bridge=[-1,0,1].map(step=>{
    const x=step*bridgeWidth,height=bridgeY-.028*Math.abs(step);
    return new T.Vector3(x,height,frontAt(x,height)+.072);
  });
  g.add(new T.Mesh(accessoryTube(key+':bridge',bridge,sporty?.035:.019),material));
}
function talkingMouth(g,features,frontAt){
  const y=-.356,z=frontAt(0,y)+.029,key='mouth:odin:'+features;
  if(!models.has(key)){
    const points=[0,0,0],triangles=[],segments=24;
    for(let i=0;i<segments;i++){
      const angle=i*2*Math.PI/segments,sine=Math.sin(angle);
      const x=.105*Math.cos(angle),dy=(sine>=0?.030:.045)*sine+.015*(x/.105)**2;
      points.push(x,dy,frontAt(x,y+dy)+.029-z);
      triangles.push(0,i+1,(i+1)%segments+1);
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
    geometry.setIndex(triangles);
    geometry.computeVertexNormals();
    geometry.userData.reusable=true;
    models.set(key,geometry);
  }
  const mouth=new T.Group();
  mouth.name='Talking mouth';
  mouth.position.set(0,y,z);
  mouth.userData.channel='mouth';
  mouth.add(new T.Mesh(models.get(key),pupil));
  g.add(mouth);
  return mouth;
}
function cartoonFace(g,skin,hair,eyes,expression,glasses,features,character){
  const squash=[.92,.97,.89,1][features%4];
  const rings=character==='fawn'?fawnHead:contours.head;
  const head=new T.Mesh(loft(character==='fawn'?'head:fawn':'head',rings),skin);
  head.scale.set(squash,1,.90);
  g.add(head);
  function profileAt(y){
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
  const stern=expression==='stern',smiling=expression==='laughing';
  eyes.position.y=y;
  for(const side of [-1,1]){
    const x=side*spacing,z=frontAt(x,y);
    dot(eyes,pupil,x,0,z+.008,.071,smiling?.062:stern?.073:.092,.032).rotation.y=side*.27;
    dot(eyes,white,x-.014,.023,z+.033,.017,.017,.011);
    const fullerBrow=character==='victoria';
    const browY=y+(stern?.136:.177);
    const brow=dot(g,hair,x,browY,frontAt(x,browY)+.013,fullerBrow?.110:.094,fullerBrow?.031:.022,.027);
    brow.rotation.z=side*(stern?.42:expression==='worried'?-.25:.12);
    dot(g,skin,side*squash*.897,-.097,-.053,.122,.166,.097);
    if(glasses&&!frames[character]){
      const rim=new T.Mesh(glassesRim,hair);
      rim.position.set(x,y,z+.068);rim.scale.set(.153,.128,.10);g.add(rim);
    }
  }
  if(frames[character])characterGlasses(g,character,features,spacing,y,frontAt);
  else if(glasses)dot(g,hair,0,y+.023,frontAt(0,y)+.018,.153,.014,.019);
  const noseY=-.094,noseWidth=[.092,.114,.104,.119][features%4];
  dot(g,skin,0,noseY,frontAt(0,noseY)+.002,noseWidth,.081,.078);
  if(character==='odin')eyes.userData.mouth=talkingMouth(g,features,frontAt);
  else{
    const sign=stern||expression==='worried'?-1:1;
    const breadth=smiling?.141:stern?.129:.107;
    const key=['smile',features,expression,character==='fawn'?'fawn':''].join(':');
    if(!models.has(key)){
      const curve=new T.CatmullRomCurve3([-1,-.50,0,.50,1].map(step=>{
        const x=step*breadth,y=-.366+sign*.041*step*step;
        return new T.Vector3(x,y,frontAt(x,y)+.005);
      }));
      const smile=new T.TubeGeometry(curve,12,stern?.015:.012,6);
      smile.userData.reusable=true;models.set(key,smile);
    }
    g.add(new T.Mesh(models.get(key),pupil));
  }
  return (y,i)=>{
    const [w,d,z]=profileAt(y),angle=i*Math.PI/20;
    return [w*Math.sin(angle),z+d*Math.cos(angle)];
  };
}
export function faceFeatures(parent,{r,style,hair,skin,eyeColor=0,expression='neutral',adult=false,glasses=false,features=0,type=3,character}){
  const g=new T.Group();g.scale.setScalar(r);parent.add(g);
  const eyes=new T.Group();g.add(eyes);
  if(!Object.hasOwn(namedLocks,character))character=undefined;
  // Keep children's faces illustrated. The anatomy below the head still uses
  // real proportions and joint lengths. The adult driver has a separate face.
  const head=adult?headShape(type,features,true,expression):null;
  const hairMaterial=namedHair[character]||hair;
  const scalp=head?(y,index)=>scalpPoint(head,y,index):cartoonFace(g,skin,hairMaterial,eyes,expression,glasses,features,character);
  const strands=character==='victoria'?texturedVictoriaHair():hairMaterial;
  if(character!=='odin'){
    const cap=new T.Mesh(hairMesh(scalp,style,adult?'adult':'child',features,character),strands);
    if(haircuts[character])cap.name='Hair ('+character+')';
    g.add(cap);
  }
  if(style===1&&!namedLocks[character]){
    for(let ring=0;ring<3;ring++)for(let i=0;i<20;i++){
      const index=(i*2+ring)%40,lat=.30+ring*.25;
      const y=Math.cos(lat),[x,z]=scalp(y,index);
      dot(g,hair,x,y+.046,z,.107,.106+.018*Math.sin(i*2.4),.108);
    }
  }
  const locks=hairLocks(style,character);
  for(const [i,[x,y,z,w,h,d]] of locks.entries()){
    let lock;
    if(character==='fawn'&&i>=2){
      lock=new T.Mesh(loft('hair:straightLock',straightHairProfile),hairMaterial);
      lock.position.set(x,y,z);
      lock.scale.set(w,h,d);
      g.add(lock);
    }else{
      lock=dot(g,character==='solveig'&&i%2?braidShade:strands,x,y,z,w,h,d);
    }
    lock.rotation.z=x*.12;
    if(character==='solveig'&&i===locks.length-1)dot(g,braidTie,x,y-.063,z,w*.95,.031,d*.95).name='Braid tie';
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
