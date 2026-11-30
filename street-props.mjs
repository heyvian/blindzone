import * as T from 'three';
import {makeProp,propSizes} from './play-props.mjs';

const colors=[0xe79580,0x64aeb1,0xe8b95d,0xa98ebb,0x80b999];
const petSizes={dog:[.48,.60,.65],cat:[.38,.48,.50]};
const sphere=new T.SphereGeometry(1,20,13);
const tip=new T.CylinderGeometry(.52,1,1,10);
sphere.userData.reusable=tip.userData.reusable=true;
const surfaces=new Map();
function surface(hex){
  if(!surfaces.has(hex))surfaces.set(hex,new T.MeshStandardMaterial({color:hex,roughness:.87}));
  return surfaces.get(hex);
}
let warningInk;
function warningSign(){
  if(!warningInk){
    const canvas=document.createElement('canvas');
    canvas.width=256;canvas.height=320;
    const context=canvas.getContext('2d');
    context.fillStyle='#f7d75c';context.fillRect(0,0,256,320);
    context.strokeStyle='#283026';context.lineWidth=12;context.strokeRect(8,8,240,304);
    context.textAlign='center';context.fillStyle='#252b24';context.font='bold 64px sans-serif';
    context.fillText('SLOW',128,93);
    context.fillRect(32,118,192,6);
    context.font='bold 38px sans-serif';
    context.fillText('CHILDREN',128,189,203);context.fillText('AT PLAY',128,241);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    warningInk=new T.MeshBasicMaterial({map});
  }
  const sign=new T.Group();
  sign.name='Children at play sign';
  for(const side of [-1,1]){
    const frame=new T.Mesh(new T.BoxGeometry(.54,.81,.044),surface(0xdeaa34));
    frame.position.set(0,.40,side*.085);frame.rotation.x=side*.21;sign.add(frame);
    const face=new T.Mesh(new T.PlaneGeometry(.51,.72),warningInk);
    face.rotation.y=side===1?0:Math.PI;
    face.position.z=side*.024;frame.add(face);
  }
  return sign;
}
function wheelieBin(){
  const group=new T.Group();group.name='Curbside rubbish bin';
  const body=new T.Mesh(new T.CylinderGeometry(.27,.21,.69,4),surface(0x326857));
  body.rotation.y=Math.PI/4;body.position.y=.40;group.add(body);
  const lid=new T.Mesh(new T.BoxGeometry(.43,.07,.45),surface(0x28332b));
  lid.position.y=.774;group.add(lid);
  for(const x of [-.19,.19]){
    const wheel=new T.Mesh(new T.CylinderGeometry(.09,.09,.05,12),surface(0x262c2a));
    wheel.rotation.z=Math.PI/2;wheel.position.set(x,.09,-.14);group.add(wheel);
  }
  return group;
}
export function makeDepartureProps(route,curbZ){
  const items=[];
  for(let time=0;time<route.completeAt&&items.length<2;time+=.02){
    const car=route.at(time),last=items.at(-1);
    if(car.z<curbZ+.03||car.z>curbZ+.65||(last&&time<last.time+.13))continue;
    const group=last?wheelieBin():warningSign();
    const x=car.x,z=curbZ+.21;
    group.position.set(x,0,z);
    items.push({kind:last?'bin':'sign',group,x,z,time,struck:false});
  }
  return items;
}
function animal(kind,variant){
  const cat=kind==='cat';
  const palettes=cat?[[0xb6815a,0xa0613f,0xf1dac0],[0x68787a,0x4d5a5d,0xddddd1]]:
    [[0xc18956,0x885936,0xe7caa1],[0x826353,0x503b37,0xe0ae88],[0xc3b7a1,0x66605c,0xf0dbc1]];
  const [coat,trim,chest]=palettes[variant%palettes.length];
  const black=0x2d2928,pink=0x9a625d;
  const group=new T.Group(),torso=new T.Group(),head=new T.Group(),tail=new T.Group();
  group.add(torso,head,tail);
  if(cat)group.scale.setScalar(.75);
  function orb(parent,color,x,y,z,w,h,d){
    const mesh=new T.Mesh(sphere,surface(color));
    mesh.position.set(x,y,z);mesh.scale.set(w,h,d);parent.add(mesh);return mesh;
  }
  orb(torso,coat,0,.179,-.054,.134,.174,.174);
  orb(torso,chest,0,.298,.047,.106,.142,.100);
  if(!cat)orb(torso,0xb04c34,0,.380,.060,.104,.024,.103);
  for(const side of [-1,1]){
    orb(group,coat,side*.066,.101,.136,.046,.092,.040);
    orb(group,chest,side*.066,.035,.160,.048,.034,.061);
  }
  head.position.set(0,.437,.064);
  orb(head,coat,0,.032,.007,.109,.098,.110);
  orb(head,chest,0,.010,.105,cat?.073:.065,.044,cat?.041:.063);
  orb(head,black,0,.029,cat?.137:.151,.025,.016,.020);
  const eyes=[];
  for(const side of [-1,1]){
    eyes.push(orb(head,black,side*.046,.055,.096,.014,.012,.013));
    if(cat){
      const ear=new T.Mesh(tip,surface(trim));
      ear.position.set(side*.073,.128,-.010);
      ear.scale.set(.041,.092,.031);ear.rotation.z=-side*.23;head.add(ear);
      orb(head,pink,side*.071,.13,.009,.021,.033,.014);
    }else orb(head,trim,side*.098,.015,-.024,.044,.094,.050).rotation.z=side*.22;
  }
  tail.position.set(.089,.052,-.143);
  orb(tail,trim,cat?.048:.049,.014,-.074,.043,.035,.117).rotation.y=-.57;
  if(cat)orb(tail,trim,.091,.025,-.137,.045,.029,.053).rotation.x=.21;
  const phase=variant*.93;
  function animate(t,still,leaving){
    const time=t+phase;
    const gain=still?0:1;
    head.rotation.y=gain*(.31*Math.sin(time*1.22)+.12*Math.sin(time*2.57));
    head.rotation.x=gain*.084*Math.sin(time*2.12);
    tail.rotation.y=gain*(cat?.28:.52)*Math.sin(time*(leaving?9:cat?2.2:5.1));
    tail.rotation.x=gain*.09*Math.sin(time*3.1);
    torso.scale.y=1+gain*.023*Math.sin(time*2.8);
    const blink=gain*Math.max(0,1-Math.abs(time%4.1-.17)/.095);
    for(const eye of eyes)eye.scale.y=.012*(1-.9*blink);
  }
  return {group,animate};
}

// A seeded handful of small pets and toys changes the placement puzzle each
// round. A retry preserves this layout. The inflatable pool stays in the yard
// dressing because its footprint would dominate the playable strip.
export function makeStreetProps({width,length,ceiling,rng=Math.random}){
  const kinds=['dog','cat','ball','truck','blocks','bucket','scooter','trike','wagon'];
  const choice=items=>items[Math.floor(rng()*items.length)];
  const results=[];
  const count=choice([1,1,2,2,2,3]);
  for(let attempt=0;attempt<54&&results.length<count;attempt++){
    const kind=choice(kinds),pet=Boolean(petSizes[kind]);
    if(results.some(prop=>prop.kind===kind||(pet&&prop.animate)))continue;
    const turn=Math.floor(rng()*4);
    const [w,h,d]=petSizes[kind]??propSizes[kind];
    const wide=(turn%2?d:w)*.5,depth=(turn%2?w:d)*.5;
    const corridor=width*.5-wide-.04;
    if(corridor<=0||depth+.12>length*.7)continue;
    const x=(rng()*2-1)*corridor;
    const z=depth+.24+rng()*Math.max(0,Math.min(length*.69,4.6)-depth-.24);
    if(z+depth>length||ceiling(z+depth)<h+.021)continue;
    if(results.some(other=>{
      const b=other.bounds[0];
      return Math.abs(x-b.x)<wide+b.w+.15&&Math.abs(z-b.z)<depth+b.d+.15;
    }))continue;
    const {group,animate}=pet?animal(kind,Math.floor(rng()*17)):{group:makeProp(kind,choice(colors))};
    group.position.set(x,0,z);group.rotation.y=turn*Math.PI/2;
    const bounds=[{x,y:h*.49,z,w:wide,h:h*.55,d:depth}];
    results.push({kind,group,x,z,side:Math.sign(x)||1,bounds,animate,turn});
  }
  return results;
}
