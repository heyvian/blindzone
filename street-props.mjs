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
function warningFigure(){
  const sign=new T.Group();
  sign.name='Slow Down flag figure';
  const plastic=new T.MeshStandardMaterial({color:0xa6db22,roughness:.44});
  const body=new T.Shape();
  body.moveTo(-.24,.022);
  body.quadraticCurveTo(-.28,.023,-.24,.073);
  body.quadraticCurveTo(-.207,.18,-.13,.29);
  body.lineTo(-.113,.435);
  body.quadraticCurveTo(-.325,.426,-.315,.49);
  body.quadraticCurveTo(-.314,.55,-.234,.533);
  body.lineTo(-.096,.514);
  body.quadraticCurveTo(-.04,.59,.045,.579);
  body.quadraticCurveTo(.196,.573,.163,.427);
  body.quadraticCurveTo(.112,.364,.138,.283);
  body.quadraticCurveTo(.201,.174,.208,.089);
  body.quadraticCurveTo(.279,.078,.254,.031);
  body.quadraticCurveTo(.22,.014,.143,.025);
  body.quadraticCurveTo(.104,.031,.096,.078);
  body.quadraticCurveTo(.062,.199,-.01,.234);
  body.quadraticCurveTo(-.059,.205,-.126,.077);
  body.quadraticCurveTo(-.136,.023,-.171,.022);
  body.closePath();
  const mold=new T.ExtrudeGeometry(body,{depth:.082,bevelThickness:.022,bevelSize:.020,bevelSegments:3,curveSegments:8});
  mold.translate(0,0,-.041);
  sign.add(new T.Mesh(mold,plastic));

  function moldedPart(material,x,y,z,w,h,d){
    const part=new T.Mesh(sphere,material);
    part.position.set(x,y,z);part.scale.set(w,h,d);sign.add(part);
    return part;
  }
  const red=surface(0xe33326),ink=surface(0x263622);
  moldedPart(plastic,.016,.667,0,.113,.112,.078);
  moldedPart(plastic,-.084,.654,0,.035,.030,.062);
  moldedPart(red,.027,.756,0,.112,.040,.080);
  moldedPart(red,-.039,.741,0,.137,.016,.077).rotation.z=.12;
  for(const [x,z] of [[-.203,-.018],[.189,.012]]){
    moldedPart(plastic,x,.037,z,.075,.034,.084);
  }

  const canvas=document.createElement('canvas');
  canvas.width=256;canvas.height=128;
  const context=canvas.getContext('2d');
  context.fillStyle='#e53a21';context.fillRect(30,14,196,14);
  context.textAlign='center';context.fillStyle='#1c291a';context.font='900 76px sans-serif';
  context.fillText('SLOW!',128,111,248);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const lettering=new T.MeshStandardMaterial({map,alphaTest:.45,roughness:.6});
  for(const side of [-1,1]){
    moldedPart(ink,-.033,.695,side*.071,.012,.016,.007);
    const face=new T.Mesh(new T.PlaneGeometry(.235,.118),lettering);
    face.rotation.y=side===1?0:Math.PI;
    face.position.set(.002,.337,side*.065);sign.add(face);
  }

  const hand=new T.Vector3(-.266,.485,.016),mast=new T.Vector3(-.518,1.111,.016);
  const poleLength=hand.distanceTo(mast);
  const pole=new T.Mesh(new T.CylinderGeometry(.011,.013,poleLength,8),surface(0xf1e7cb));
  pole.position.copy(hand).lerp(mast,.5);
  pole.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),mast.clone().sub(hand).normalize());
  sign.add(pole);
  const pennant=new T.Shape();
  pennant.moveTo(mast.x,mast.y);
  pennant.lineTo(-.750,.908);
  pennant.quadraticCurveTo(-.584,.957,-.446,.934);
  pennant.closePath();
  const flag=new T.Mesh(new T.ShapeGeometry(pennant),new T.MeshStandardMaterial({color:0xff6216,side:T.DoubleSide,roughness:.78}));
  flag.position.z=mast.z;sign.add(flag);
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
// The sign and bin stand at fixed spots on the sidewalk. The departing car's
// swept path determines when it clips them, so the wide turn causes the gag.
export function makeDepartureProps(curbZ,sidewalkY){
  return [
    {kind:'sign',group:warningFigure(),x:4.25,z:curbZ+.18,radius:.25},
    {kind:'bin',group:wheelieBin(),x:5.95,z:curbZ+.31,radius:.24},
  ].map(prop=>{
    prop.group.position.set(prop.x,sidewalkY,prop.z);
    return {...prop,y:sidewalkY};
  });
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
