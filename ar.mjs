import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

import {vehicles,testSource,testChart} from './vehicles.mjs';

const $ = id => document.getElementById(id);
const ft = value => value * .3048;
const v = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
const presets = Object.fromEntries(vehicles.map(vehicle => [vehicle.name,vehicle]));
const inch = value => value * .0254;
let profile;
let hoodFaces = [];
const fields = [
  ['width','Hood width',2,9], ['hood','Front hood height',1,7], ['hoodRear','Rear hood height',1,7], ['length','Hood length',1,9],
  ['eyeHeight','Driver eye height',2,10], ['setback','Driver setback',2,12], ['offset','Driver offset',-4,4]
];
const types = [
  {name:'Toddler · age 2',standing:2.85,sitting:1.77,width:.82},
  {name:'Preschooler · age 4',standing:3.37,sitting:1.96,width:.88},
  {name:'Kindergartener · age 5',standing:3.61,sitting:2.03,width:.93},
  {name:'Grade schooler · age 6',standing:3.79,sitting:2.15,width:.98},
  {name:'Grade schooler · age 8',standing:4.2,sitting:2.34,width:1.03},
  {name:'Grade schooler · age 10',standing:4.58,sitting:2.52,width:1.1},
  {name:'Middle schooler · age 12',standing:4.95,sitting:2.7,width:1.22}
];
const searchStep = .125;
const probe = inch(29);
const sizes = {};
let parked = [], nextPerson, deck = [], seated = false, tally = false, driver = false;
let azimuth = .66, altitude = .42, mode = '3d', stream, marks = [], session, hitSource, hit;
let groundY = 0, calibration = 0;

const scene = new T.Scene();
const root = new T.Group();
const model = new T.Group();
const board = new T.Group();
const kids = new T.Group();
const carry=new T.Group();
const floor=new T.Mesh(new T.PlaneGeometry(70,70),new T.MeshStandardMaterial({color:0x2d3942,roughness:1}));
floor.rotation.x=-Math.PI/2;
floor.position.y=-.016;
scene.add(floor);
root.add(model,board,kids,carry);
scene.add(root,new T.HemisphereLight(0xeaf4ff,0x756452,2.3));
const sun = new T.DirectionalLight(0xffffff,2);
sun.position.set(5,10,4);
scene.add(sun);
const screen = $('screen');
const camera = new T.PerspectiveCamera(49,1,.04,180);
let renderer;
try {
  renderer = new T.WebGLRenderer({alpha:true,antialias:true});
} catch {
  $('status').textContent = 'This browser could not start 3D. Try a browser with WebGL support.';
  throw new Error('WebGL unavailable');
}
renderer.setPixelRatio(Math.min(devicePixelRatio,2.5));
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local');
screen.prepend(renderer.domElement);
screen.prepend($('video'));
const ray = new T.Raycaster();
const carryPlane = new T.Plane(v(0,1,0),0);
const material = (color, options={}) => new T.MeshStandardMaterial({color,side:T.DoubleSide,...options});
const paint = new T.MeshPhysicalMaterial({color:0x54748e,side:T.DoubleSide,roughness:.37,metalness:.26,clearcoat:.74,clearcoatRoughness:.26});
const glass = material(0x36596e,{transparent:true,opacity:.62,depthWrite:false});
const headlamp=material(0xe9f7ff);
const tailLamp=material(0xeb3839);
const alloy=material(0x9aa6ac);
const rubber = material(0x172027);
const wedgeSurface=new T.MeshBasicMaterial({color:0xe8f46d,transparent:true,opacity:.20,depthWrite:false,side:T.DoubleSide});
const wedgeEdge=new T.LineBasicMaterial({color:0xebfb8a,transparent:true,opacity:.51,depthWrite:false});
const sphere=new T.SphereGeometry(1,16,12);
const skins=[0xf2bd98,0xd99b72,0xb97c57,0x976040,0x79462b,0x58331f].map(c=>material(c));
const hairs=[0xa27442,0x5b3c23,0x372721,0x27201d,0x282222,0x1c1919].map(c=>material(c));
const shirts=[0xff7965,0x6dbbde,0xe3ad4e,0x9f81d7,0x509b78,0xd871a2,0xd7e8dd].map(c=>material(c));
const denim=material(0x395570),shoe=material(0xe4e3da),ink=material(0x28232a);
const tetherGeometry=new T.CylinderGeometry(.003,.003,.065,6);
const landing=new T.Mesh(new T.RingGeometry(.09,.108,30).rotateX(-Math.PI/2),
  new T.MeshBasicMaterial({color:0xd5fd69,side:T.DoubleSide}));
landing.visible=false;
carry.visible=false;
root.add(landing);
const reticle = new T.Mesh(new T.RingGeometry(.08,.1,24).rotateX(-Math.PI/2),
  new T.MeshBasicMaterial({color:0xd5fd69,side:T.DoubleSide}));
reticle.visible = false;
scene.add(reticle);

function box(group,w,h,d,x,y,z,mat) {
  const mesh = new T.Mesh(new RoundedBoxGeometry(w,h,d,2,Math.min(w,h,d)*.22),mat);
  mesh.position.set(x,y,z);
  group.add(mesh);
  return mesh;
}
function clear(group) {
  group.traverse(mesh => {
    if (mesh.geometry && mesh.geometry !== sphere) mesh.geometry.dispose();
  });
  group.clear();
}
function eye() { return v(sizes.offset,sizes.eyeHeight,-sizes.setback); }
const sightRay=new T.Ray();
const intersection=v();
function hidden(point) {
  sightRay.origin.copy(eye());
  sightRay.direction.copy(point).sub(sightRay.origin);
  const distance=sightRay.direction.length();
  sightRay.direction.normalize();
  return hoodFaces.some(([a,b,c]) =>
    sightRay.intersectTriangle(a,b,c,false,intersection) !== null &&
    intersection.distanceToSquared(sightRay.origin) < distance*distance-1e-8);
}
function fullyHidden(x,z,piece) {
  return [x-piece.radius,x+piece.radius].every(edge =>
    [z-piece.radius,z+piece.radius].every(depth => hidden(v(edge,piece.height,depth))));
}
function hasSpace(x,z,piece) {
  return z >= piece.radius && parked.every(p => Math.hypot(x-p.x,z-p.z) >= piece.radius+p.radius);
}
function candidate(x,z,piece) {
  return inForwardStrip(x,z,piece.radius,piece.height) && hasSpace(x,z,piece) && fullyHidden(x,z,piece);
}

for (const name of Object.keys(presets)) $('preset').add(new Option(name,name));
$('preset').add(new Option('Custom measurements','custom'));
for (const [key,label,min,max] of fields) {
  const field = document.createElement('label');
  field.textContent = label+' (ft)';
  const input = document.createElement('input');
  Object.assign(input,{id:key,type:'number',min,max,step:.001,required:true});
  input.addEventListener('change',() => {
    if (!input.validity.valid) {
      input.value = (sizes[key]/.3048).toFixed(2);
      say('Enter a value from '+min+' to '+max+' ft.');
      return;
    }
    sizes[key] = ft(input.valueAsNumber);
    $('preset').value = 'custom';
    rebuild(true);
  });
  field.append(input);
  $('fields').append(field);
}
function choose(name) {
  profile=presets[name];
  const {hoodWidth,hoodFront,hoodRear,hoodLength,eyeSetback,eyeOffset,cone}=profile;
  const eyeHeight = cone ? Math.max(
    29+(hoodFront-29)*(cone+eyeSetback)/cone,
    29+(hoodRear-29)*(cone+eyeSetback)/(cone+hoodLength)
  ) : Math.max(hoodFront,hoodRear)+13;
  const values=[hoodWidth,hoodFront,hoodRear,hoodLength,eyeHeight,eyeSetback,eyeOffset].map(value=>value/12);
  showVehicleData();
  fields.forEach(([key],i) => {
    $(key).value = values[i].toFixed(3);
    sizes[key] = ft(Number($(key).value));
  });
  $('preset').value = name;
  rebuild(true);
}
$('preset').onchange = () => {
  if ($('preset').value === 'custom') $('fields').parentElement.open = true;
  else choose($('preset').value);
};

function sections(stations, mat, recordHood = false) {
  const vertices = [];
  const rings = stations.map(([depth,width,bottom,top]) => [
    v(-width*.45,bottom,-depth),v(width*.45,bottom,-depth),
    v(width*.5,bottom+(top-bottom)*.35,-depth),
    v(width*.49,top-.035,-depth),v(width*.43,top,-depth),
    v(-width*.43,top,-depth),v(-width*.49,top-.035,-depth),
    v(-width*.5,bottom+(top-bottom)*.35,-depth)
  ]);
  function triangle(a,b,c) {
    vertices.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z);
    if(recordHood) hoodFaces.push([a,b,c]);
  }
  for(let i=0;i<rings.length-1;i++) {
    for(let j=0;j<8;j++) {
      const k=(j+1)%8;
      triangle(rings[i][j],rings[i][k],rings[i+1][k]);
      triangle(rings[i][j],rings[i+1][k],rings[i+1][j]);
    }
  }
  for(let j=1;j<7;j++) {
    triangle(rings[0][0],rings[0][j],rings[0][j+1]);
    triangle(rings.at(-1)[0],rings.at(-1)[j],rings.at(-1)[j+1]);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.computeVertexNormals();
  const mesh=new T.Mesh(geometry,mat);
  model.add(mesh);
  return mesh;
}

function buildVehicle() {
  const {width:w,hood:h,hoodRear:r,length:l}=sizes;
  const bodyWidth=inch(profile.width);
  const length=Math.max(inch(profile.length),l+.85);
  const pickup=profile.body==='pickup';
  const sedan=profile.body==='sedan';
  const bodyHeight=Math.max(inch(profile.height),r+.24);
  const diameter=inch(profile.tireDiameter);
  const sill=Math.min(h*.5,diameter*.58);
  const hoodWidth=w;
  const cabinStart=l;
  const cabinEnd=pickup?Math.min(length-.8,l+1.72):sedan?length*.77:length-.12;
  const belt=Math.min(bodyHeight-.17,Math.max(r,h*.94));
  paint.color.set(profile.color);
  hoodFaces=[];
  sections([[0,hoodWidth,sill,h],[l*.18,hoodWidth,sill,h+(r-h)*.18],
    [l,hoodWidth,sill,r]],paint,true);
  const tailTop=sedan?inch(37):pickup?inch(53):belt;
  if(pickup) {
    sections([[l,bodyWidth,sill,belt],[cabinEnd,bodyWidth,sill,belt]],paint);
    sections([[cabinEnd,bodyWidth*.98,sill,tailTop-.23],[length,bodyWidth*.95,sill,tailTop-.23]],paint);
    for(const sign of [-1,1]) box(model,.10,.22,length-cabinEnd,sign*(bodyWidth*.475-.05),tailTop-.11,-(cabinEnd+length)/2,paint);
    box(model,bodyWidth*.93,.22,.10,0,tailTop-.11,-length+.05,paint);
  } else {
    sections([[l,bodyWidth,sill,belt],[length*.88,bodyWidth,sill,tailTop],
      [length,bodyWidth*.92,sill,tailTop-.025]],paint);
  }
  const roofStart=cabinStart+Math.min((cabinEnd-cabinStart)*.32,profile.body==='van'?.52:.68);
  const roofEnd=Math.max(roofStart+.08,cabinEnd-(cabinEnd-cabinStart)*profile.rearSlope);
  sections([[cabinStart+.002,bodyWidth*.88,belt,belt+.045],
    [roofStart,bodyWidth*.77,belt,bodyHeight-.055],
    [roofEnd,bodyWidth*.77,belt,bodyHeight-.055],
    [cabinEnd,bodyWidth*.86,belt,belt+.045]],glass);
  sections([[roofStart,bodyWidth*.76,bodyHeight-.065,bodyHeight],
    [roofEnd,bodyWidth*.76,bodyHeight-.065,bodyHeight]],paint);
  const renegade = profile.name.includes('Renegade');
  const escalade = profile.name.includes('Escalade');
  if(renegade) {
    for(let i=-3;i<=3;i++) box(model,hoodWidth*.057,h*.16,.016,i*hoodWidth*.076,h*.84,.008,rubber);
  } else {
    box(model,hoodWidth*(escalade?.59:.53),h*(pickup?.29:.20),.016,0,h*.75,.008,rubber);
    const bars=pickup || escalade ? 3 : 1;
    for(let i=0;i<bars;i++) box(model,hoodWidth*.49,.013,.014,0,h*.70+i*.047,.023,alloy);
  }
  box(model,hoodWidth*.84,.08,.02,0,sill+.035,.01,rubber);
  for(const sign of [-1,1]) {
    if(renegade) {
      const lamp=new T.Mesh(new T.CylinderGeometry(.072,.072,.017,22).rotateX(Math.PI/2),headlamp);
      lamp.position.set(sign*hoodWidth*.369,h*.86,.009);
      model.add(lamp);
    } else {
      box(model,hoodWidth*(escalade?.075:.16),escalade?.23:.067,.017,sign*hoodWidth*.36,h*.85,.009,headlamp);
    }
    box(model,.18,.10,.09,sign*bodyWidth*.395,tailTop-.09,-length+.04,tailLamp);
    box(model,.15,.104,.19,sign*bodyWidth*.507,belt+.08,-cabinStart-.19,paint);
    const width=diameter*.34;
    for(const axle of [profile.frontAxle,profile.frontAxle+profile.wheelbase]) {
      const y=diameter/2;
      const z=-inch(axle);
      const x=sign*(bodyWidth/2-width*.58);
      const tireGeometry=new T.TorusGeometry(diameter*.361,diameter*.139,14,44);
      tireGeometry.scale(1,1,width/(diameter*.278));
      tireGeometry.rotateY(Math.PI/2);
      const tire=new T.Mesh(tireGeometry,rubber);
      tire.position.set(x,y,z);
      model.add(tire);
      const rim=new T.Mesh(new T.CylinderGeometry(y*.67,y*.67,width*.95,36).rotateZ(Math.PI/2),alloy);
      rim.position.copy(tire.position);
      model.add(rim);
      const insert=new T.Mesh(new T.CylinderGeometry(y*.59,y*.59,.018,32).rotateZ(Math.PI/2),rubber);
      const face=x+sign*width*.51;
      insert.position.set(face,y,z);
      model.add(insert);
      const spokeCount=pickup?6:5;
      for(let i=0;i<spokeCount;i++) {
        const angle=i*2*Math.PI/spokeCount;
        const spoke=box(model,.023,y*.46,y*.105,face+sign*.012,
          y+Math.cos(angle)*y*.34,z+Math.sin(angle)*y*.34,alloy);
        spoke.rotation.x=angle;
      }
      const hub=new T.Mesh(new T.CylinderGeometry(y*.17,y*.17,.038,20).rotateZ(Math.PI/2),alloy);
      hub.position.set(face+sign*.022,y,z);
      model.add(hub);
      const archGeometry=new T.TorusGeometry(y*1.075,.016,6,32,Math.PI);
      archGeometry.rotateY(Math.PI/2);
      const arch=new T.Mesh(archGeometry,rubber);
      arch.position.set(sign*(bodyWidth*.5+.005),y,z);
      model.add(arch);
    }
    const passengerLength=cabinEnd-cabinStart;
    for(const fraction of [.33,.64]) {
      const door=cabinStart+passengerLength*fraction;
      const handle=box(model,.021,.025,Math.min(.16,passengerLength*.11),
        sign*(bodyWidth*.496),belt-.12,-door,alloy);
      handle.rotation.z=sign*-.16;
      const pillarHeight=(bodyHeight-belt)*.91;
      const pillar=box(model,.055,pillarHeight,.045,sign*bodyWidth*.412,belt+pillarHeight*.5,-door,rubber);
      pillar.rotation.z=sign*.25;
    }
    box(model,.028,.075,Math.max(.1,cabinEnd-cabinStart-.25),sign*bodyWidth*.473,
      sill+.09,-(cabinStart+cabinEnd)/2,rubber);
  }
}

function blindDistance(height) {
  const x=sizes.offset;
  if(!hidden(v(x,height,.002))) return 0;
  if(hidden(v(x,height,9))) return Infinity;
  let near=0,far=9;
  for(let i=0;i<16;i++) {
    const middle=(near+far)/2;
    if(hidden(v(x,height,middle))) near=middle;
    else far=middle;
  }
  return far;
}

function showVehicleData() {
  const {length,width,height,wheelbase,source,cone}=profile;
  $('specs').textContent = [length,width,height].join(' × ')+' in (length × width × height) · '+wheelbase+' in wheelbase';
  $('specSource').href=source;
  $('testSource').href=testSource;
  $('testChart').href=testChart;
  $('relatedStudy').hidden = !profile.name.includes('Suburban');
  $('testResult').textContent=cone
    ? 'WTHR model-line reference · '+Math.floor(cone/12)+' ft '+cone%12+' in to see a 29 in cone with the driver seated normally.'
    : 'No cone distance is used to calibrate this preset. The sightline is estimated from the model geometry.';
}

const displayDepth = 9;
let forwardSlope = -Infinity;

function drawWedge() {
  const origin=eye();
  forwardSlope=-Infinity;
  // Intersect the hood with the vertical plane straight ahead of the driver's eye.
  for(const face of hoodFaces) {
    for(let i=0;i<3;i++) {
      const a=face[i], b=face[(i+1)%3];
      if(origin.x<Math.min(a.x,b.x) || origin.x>Math.max(a.x,b.x)) continue;
      const points=a.x===b.x?[a,b]:[a.clone().lerp(b,(origin.x-a.x)/(b.x-a.x))];
      for(const point of points) {
        if(point.z>origin.z) forwardSlope=Math.max(forwardSlope,(point.y-origin.y)/(point.z-origin.z));
      }
    }
  }

  const start=forwardCeiling(0);
  const end=forwardSlope<0 ? Math.min(displayDepth,-start/forwardSlope) : displayDepth;
  if(!Number.isFinite(start) || start<=0 || end<=0) return;
  const tip=Math.max(0,forwardCeiling(end));
  const half=sizes.width/2;
  const profile=tip<1e-6?[[0,0],[start,0],[0,end]]:[[0,0],[start,0],[tip,end],[0,end]];
  const count=profile.length;
  const positions=[-half,half].flatMap(x=>profile.flatMap(([y,z])=>[x,y,z]));
  const indices=[];
  for(let i=1;i<count-1;i++) indices.push(0,i+1,i,count,count+i,count+i+1);
  for(let i=0;i<count;i++) {
    const j=(i+1)%count;
    indices.push(i,j,j+count,i,j+count,i+count);
  }

  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);
  const volume=new T.Mesh(geometry,wedgeSurface);
  volume.renderOrder=3;
  board.add(volume);
  const outline=new T.LineSegments(new T.EdgesGeometry(geometry,14),wedgeEdge);
  outline.renderOrder=4;
  board.add(outline);
}
function forwardCeiling(z) {
  return sizes.eyeHeight + forwardSlope*(z+sizes.setback);
}
function inForwardStrip(x,z,radius=0,height=0) {
  return Math.abs(x)+radius<=sizes.width/2 && z-radius>=0 && z+radius<=displayDepth &&
    height<=Math.min(forwardCeiling(z-radius),forwardCeiling(z+radius));
}

function rebuild(reset, realign = true) {
  clear(model);
  clear(board);
  buildVehicle();
  drawWedge();
  const formatDistance=distance=>distance===Infinity?'over 29.5 ft':(distance/.3048).toFixed(1)+' ft';
  $('distance').textContent='Modeled reach straight ahead · ground '+formatDistance(blindDistance(0))+
    ' · 29 in target '+formatDistance(blindDistance(probe));
  if(reset) resetGame();
  if (mode === 'camera' && marks.length === 2) alignCamera();
  if (mode === 'xr' && session && reset && realign) restartAlignment();
}
function current() {
  return child(nextPerson, seated);
}
function child(person, seated) {
  const {name,standing,sitting,width}=types[person.type];
  return {...person,name,seated,standing:ft(standing),height:ft(seated?sitting:standing),
    radius:ft(width*1.14)/2,bodyWidth:ft(width)};
}
function refill() {
  if(!deck.length) {
    deck=types.map((_,i)=>i);
    for(let i=deck.length-1;i>0;i--) {
      const j=Math.floor(Math.random()*(i+1));
      [deck[i],deck[j]]=[deck[j],deck[i]];
    }
  }
  const type=deck.pop();
  const palette=Math.floor(Math.random()*skins.length);
  return {type,palette,hairStyle:Math.floor(Math.random()*4),shirt:Math.floor(Math.random()*shirts.length),
    shorts:Math.random()<.4};
}
function roundedPart(group,mat,x,y,z,w,h,d) {
  const mesh=new T.Mesh(sphere,mat);
  mesh.position.set(x,y,z);
  mesh.scale.set(w/2,h/2,d/2);
  group.add(mesh);
  return mesh;
}
function makeKid(piece,hanging=false) {
  const group=new T.Group();
  const body=new T.Group();
  group.add(body);
  const skin=skins[piece.palette];
  const hair=hairs[piece.palette];
  const shirt=shirts[piece.shirt];
  const pants=piece.shorts?shirt:denim;
  const h=piece.height;
  const w=piece.bodyWidth;
  const head=h*(piece.seated?.34:.24);
  const headY=h-head*.5;
  const hip=piece.seated ? h*.24 : h*.46;
  const shoulder=headY-head*.56;
  const torso=shoulder-hip;
  roundedPart(body,shirt,0,hip+torso*.47,0,w*.69,torso*1.34,w*.48);
  roundedPart(body,pants,0,hip,0,w*.6,h*.13,w*.47);
  roundedPart(body,skin,0,headY-.44*head,0,head*.31,head*.30,head*.31);
  roundedPart(body,skin,0,headY,0,head*.81,head*.93,head*.79);
  roundedPart(body,hair,0,headY+head*.25,-head*.085,head*.85,head*.5,head*.79);
  for(const side of [-1,1]) {
    roundedPart(body,skin,side*head*.374,headY-.045*head,0,head*.18,head*.23,head*.16);
    roundedPart(body,ink,side*head*.153,headY,head*.353,head*.06,head*.071,head*.037);
    if(piece.hairStyle===1) {
      roundedPart(body,hair,side*head*.36,headY+head*.06,-head*.13,head*.23,head*.54,head*.61);
    }
    if(piece.hairStyle===2) {
      roundedPart(body,hair,side*head*.39,headY+head*.24,-head*.21,head*.36,head*.35,head*.34);
    }
  }
  if(piece.hairStyle===3) roundedPart(body,hair,0,headY+.35*head,-head*.28,head*.52,head*.3,head*.5);
  roundedPart(body,skin,0,headY-.089*head,head*.374,head*.122,head*.106,head*.133);
  const arms=[],legs=[];
  for(const side of [-1,1]) {
    const arm=new T.Group();
    arm.position.set(side*w*.30,shoulder,0);
    arm.rotation.z=side*.10;
    body.add(arm);
    const armLength=piece.standing*.28;
    roundedPart(arm,shirt,0,-armLength*.16,0,w*.23,armLength*.40,w*.23);
    roundedPart(arm,skin,0,-armLength*.54,0,w*.17,armLength*.61,w*.17);
    roundedPart(arm,skin,0,-armLength*.83,0,w*.18,armLength*.23,w*.18);
    arms.push(arm);
    const leg=new T.Group();
    leg.position.set(side*w*.15,hip,0);
    body.add(leg);
    if(piece.seated) {
      const reach=piece.radius;
      roundedPart(leg,pants,0,-h*.08,reach*.21,w*.27,h*.21,reach*.78);
      roundedPart(leg,piece.shorts?skin:pants,side*w*.09,-h*.15,reach*.49,w*.21,h*.16,reach*.61);
      roundedPart(leg,shoe,side*w*.10,-hip+h*.06,reach*.72,w*.24,h*.12,reach*.45);
    } else {
      roundedPart(leg,pants,0,-hip*.30,0,w*.28,hip*.65,w*.31);
      roundedPart(leg,piece.shorts?skin:pants,0,-hip*.67,0,w*.21,hip*.56,w*.22);
      roundedPart(leg,shoe,0,-hip+h*.036,w*.082,w*.25,h*.072,w*.39);
    }
    legs.push(leg);
  }
  if(hanging) {
    body.position.y=-h-.06;
    const tether=new T.Mesh(tetherGeometry,ink);
    tether.position.y=-.03;
    group.add(tether);
    group.userData.rig={body,arms,legs};
  }
  return group;
}
function drawKid(piece,x,z,previous) {
  const group=makeKid(piece);
  group.position.set(x,0,z);
  if(previous) {
    group.rotation.y=previous.group.rotation.y;
    kids.remove(previous.group);
  } else group.rotation.y=Math.random()*.65-.325;
  kids.add(group);
  return {...piece,x,z,group};
}
function animateCarry(time) {
  if(!carry.visible) return;
  const rig=carry.children[0]?.userData.rig;
  if(!rig) return;
  const seconds=time*.001;
  carry.rotation.z=Math.sin(seconds*4.7)*.15;
  carry.rotation.x=Math.cos(seconds*4.1)*.10;
  rig.body.rotation.y=Math.sin(seconds*3.4)*.33;
  rig.arms.forEach((arm,i)=>{
    arm.rotation.z=(i===0?-1:1)*(.95+Math.sin(seconds*(i===0?8:9))*.63);
    arm.rotation.x=Math.cos(seconds*8.4+i)*.49;
  });
  rig.legs.forEach((leg,i)=>{
    leg.rotation.x=Math.sin(seconds*8+i*Math.PI)*.35;
    leg.rotation.z=(i===0?-1:1)*.11;
  });
}
function refreshCarry() {
  carry.clear();
  carry.add(makeKid(child(nextPerson,false),true));
}
function standingGround(x,y) {
  pointerRay(x,y);
  const top=current().standing+.26;
  carryPlane.constant=-(root.position.y+top*root.scale.y);
  const grip=ray.ray.intersectPlane(carryPlane,v());
  if(!grip) return null;
  root.worldToLocal(grip);
  return Math.abs(grip.x)<7 && grip.z>=-.35 && grip.z<=displayDepth+1 ? grip : null;
}
function aim(grip) {
  carry.visible=Boolean(grip && !tally && !driver && root.visible);
  landing.visible=carry.visible;
  if(!carry.visible) return;
  carry.position.copy(grip);
  landing.position.set(grip.x,.017,grip.z);
  landing.material.color.set(candidate(grip.x,grip.z,current())?0xd5fd69:0xff967f);
}
function toggleKid(piece) {
  if(tally) return;
  const replacement=child(piece,!piece.seated);
  parked[parked.indexOf(piece)]=drawKid(replacement,piece.x,piece.z,piece);
  const isHidden=fullyHidden(piece.x,piece.z,replacement);
  say(piece.name+(replacement.seated?' is sitting':' is standing')+
    (isHidden?' and is hidden.':' and is visible from the driver’s seat.'));
  refresh();
}
function pickedKid() {
  const picked=ray.intersectObjects(kids.children,true)[0]?.object;
  if(!picked) return null;
  return parked.find(piece=>piece.group.getObjectById(picked.id));
}

function nearestSpace() {
  const piece=current();
  for(let z=piece.radius;z<displayDepth;z+=searchStep) {
    for(let x=-3;x<=3;x+=searchStep) if(candidate(x,z,piece)) return {x,z};
  }
  return null;
}
function hiddenKids() {
  return parked.filter(piece=>fullyHidden(piece.x,piece.z,piece));
}
function say(message) {
  $('status').textContent = message;
  $('xrStatus').textContent = message;
}
function refresh() {
  const piece=current();
  const count=hiddenKids().length;
  for(const id of ['score','xrScore']) $(id).value=count;
  for(const id of ['next','xrNext']) $(id).textContent=piece.name+' · '+(seated?'sitting':'standing');
  const unplaced=mode!=='3d' && marks.length<2;
  for(const button of document.querySelectorAll('[data-pack]')) button.disabled=unplaced || tally || driver;
  for(const button of document.querySelectorAll('[data-finish]')) button.disabled=!parked.length || tally;
  for(const button of document.querySelectorAll('[data-stance],[data-skip]')) button.disabled=tally;
  for(const id of ['tally','xrTally']) $(id).hidden=!tally;
  board.visible=!driver;
  if(driver || tally || unplaced) aim(null);
}
function resetGame() {
  parked=[];
  kids.clear();
  deck=[];
  nextPerson={...refill(),type:0};
  deck=deck.filter(type=>type!==0);
  seated=false;
  tally=false;
  refreshCarry();
  aim(null);
  refresh();
  if(mode==='3d') say('Move to carry. Click or lift to place. Click a placed child to change posture.');
  else if(marks.length===2) say('Place the next child inside the wedge.');
}
function advance() {
  nextPerson=refill();
  refreshCarry();
  refresh();
}
function place(x,z) {
  if(tally || driver || (mode!=='3d' && marks.length<2)) return;
  const piece=current();
  if(!candidate(x,z,piece)) {
    say(inForwardStrip(x,z,piece.radius) && hasSpace(x,z,piece)
      ? 'The driver can see this child here. Try closer to the hood or choose sitting.'
      : 'Choose a clear spot within the forward strip.');
    return;
  }
  const placed=drawKid(piece,x,z);
  placed.group.position.y=.19;
  placed.dropAt=null;
  parked.push(placed);
  advance();
  say('Hidden. Click a placed child to sit or stand.');
}
function finish() {
  if(!parked.length || tally) return;
  tally=true;
  const count=hiddenKids().length;
  const visible=parked.length-count;
  for(const id of ['tally','xrTally']) $(id).textContent=count+' hidden · '+visible+' visible · '+parked.length+' placed';
  say('All '+parked.length+' were right in front of the hood.');
  refresh();
}
for(const button of document.querySelectorAll('[data-stance]')) button.onclick=()=>{
  seated=!seated;
  refresh();
};
for(const button of document.querySelectorAll('[data-skip]')) button.onclick=()=>{
  advance();
  say('Next child ready.');
};
for(const button of document.querySelectorAll('[data-finish]')) button.onclick=finish;
for(const button of document.querySelectorAll('[data-reset]')) button.onclick=resetGame;
document.querySelector('[data-pack]').onclick=()=>{
  const target=nearestSpace();
  if(target) place(target.x,target.z);
  else say('This child has no open space in that posture. Try sitting or choose the next child.');
};

function setView() {
  if (mode !== '3d') return;
  if(driver) {
    camera.position.copy(eye());
    camera.lookAt(sizes.offset,sizes.hood*.76,5);
  } else {
    const distance = 6.5 * Math.max(1, .85 / camera.aspect);
    camera.position.set(distance*Math.sin(azimuth)*Math.cos(altitude),distance*Math.sin(altitude),distance*Math.cos(azimuth)*Math.cos(altitude));
    camera.lookAt(0,.42,.35);
  }
  glass.visible = !driver;
  camera.updateMatrixWorld();
}
$('driver').onclick = () => {
  driver = !driver;
  $('driver').setAttribute('aria-pressed',String(driver));
  setView();
  refresh();
};
function pointerRay(x,y) {
  const bounds = screen.getBoundingClientRect();
  ray.setFromCamera(new T.Vector2((x-bounds.left)/bounds.width*2-1,1-(y-bounds.top)/bounds.height*2),camera);
  return ray.ray;
}
let drag;
const canvas=renderer.domElement;
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onpointerdown=e=>{
  if(!e.isPrimary) return;
  pointerRay(e.clientX,e.clientY);
  const piece=marks.length===2 || mode==='3d' ? pickedKid() : null;
  const grip=standingGround(e.clientX,e.clientY);
  drag={x:e.clientX,y:e.clientY,id:e.pointerId,azimuth,altitude,piece,
    orbit:mode==='3d' && !driver && (e.button===2 || e.shiftKey ||
      (!piece && (!grip || !inForwardStrip(grip.x,grip.z))))};
  canvas.setPointerCapture(e.pointerId);
  if(!drag.orbit && !piece) aim(grip);
};
canvas.onpointermove=e=>{
  if(!e.isPrimary) return;
  if(drag?.orbit) {
    aim(null);
    azimuth=drag.azimuth-(e.clientX-drag.x)*.009;
    altitude=T.MathUtils.clamp(drag.altitude+(e.clientY-drag.y)*.008,.14,1.48);
    setView();
  } else aim(standingGround(e.clientX,e.clientY));
};
canvas.onpointerup=e=>{
  if(!drag || e.pointerId!==drag.id) return;
  const gesture=drag;
  drag=null;
  const tap=Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)<8;
  if(mode==='camera' && marks.length<2) {
    if(tap) markCamera(e.clientX,e.clientY);
  } else if(tap && gesture.piece && !gesture.orbit) {
    toggleKid(gesture.piece);
  } else if(!gesture.orbit && !driver && !gesture.piece) {
    const grip=standingGround(e.clientX,e.clientY);
    if(grip) place(grip.x,grip.z);
  }
  aim(e.pointerType==='mouse'?standingGround(e.clientX,e.clientY):null);
};
canvas.onpointercancel=()=>{drag=null;aim(null);};
canvas.onpointerleave=()=>{if(!drag) aim(null);};

function restartAlignment() {
  marks = [];
  root.visible = false;
  aim(null);
  if(mode==='xr') {
    $('xrTap').textContent = 'Mark left corner';
    say('Face the front of the vehicle. Aim at the pavement below the left hood corner.');
  } else {
    $('placement').hidden = false;
    $('placement').textContent = 'Mark left corner';
    $('cross').hidden = false;
    say('Face the hood straight on. Tap the pavement below its left corner, then its right corner.');
  }
  refresh();
}
function setMode(next) {
  mode = next;
  model.visible = floor.visible = mode==='3d';
  aim(null);
  root.position.set(0,0,0);
  root.rotation.set(0,0,0);
  root.scale.setScalar(1);
  root.visible = true;
  driver = false;
  $('driver').setAttribute('aria-pressed','false');
  $('driver').disabled = mode!=='3d';
  $('placement').hidden = true;
  $('cross').hidden = true;
  $('scan').hidden = $('align').hidden = mode!=='camera';
  $('camera').textContent = mode==='camera'?'Stop camera':'Use camera';
  $('mode').textContent = { '3d':'3D demo · playable without a camera',camera:'Camera overlay · keep the phone still after aligning',xr:'Ground-tracked AR · dimensions in real-world units' }[mode];
  scene.background = mode==='3d'?new T.Color(0x222d36):null;
  if(mode==='3d') {
    marks = [];
    setView();
    refresh();
    say('Move to carry. Click or lift to place. Drag outside the wedge to orbit.');
  } else restartAlignment();
}
function stopCamera() {
  calibration++;
  stream?.getTracks().forEach(track=>track.stop());
  stream = null;
  $('video').srcObject = null;
  $('video').hidden = true;
}
$('camera').onclick = async () => {
  if(mode==='camera') {
    stopCamera();
    setMode('3d');
    return;
  }
  $('camera').disabled = $('ar').disabled = true;
  let opened;
  try {
    opened = await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
    stream = opened;
    const video = $('video');
    video.srcObject = stream;
    await video.play();
    video.hidden = false;
    setMode('camera');
  } catch {
    opened?.getTracks().forEach(track=>track.stop());
    stopCamera();
    say('Could not open the camera. You can continue in 3D.');
  } finally {
    $('camera').disabled = false;
    $('ar').disabled = !xrSupported;
  }
};
$('align').onclick = restartAlignment;
$('placement').onclick = () => {
  const bounds = screen.getBoundingClientRect();
  markCamera(bounds.left+bounds.width/2,bounds.top+bounds.height/2);
};
function markCamera(x,y) {
  if(mode!=='camera'||marks.length>=2) return;
  const bounds=screen.getBoundingClientRect();
  marks.push(new T.Vector2((x-bounds.left)/bounds.width*2-1,1-(y-bounds.top)/bounds.height*2));
  if(marks.length===1) {
    $('placement').textContent = 'Mark right corner';
    say('Now mark the pavement below the right hood corner.');
  } else if(marks[1].x-marks[0].x<.08) {
    restartAlignment();
    say('Mark the left corner first, with more space between the two marks.');
  } else {
    alignCamera();
    $('placement').hidden = $('cross').hidden = true;
    say('Overlay aligned. Keep the phone still, then release a child inside the wedge.');
    refresh();
  }
}
function alignCamera() {
  const middle = marks[0].clone().lerp(marks[1],.5);
  camera.position.set(0,0,0);
  camera.rotation.set(0,0,0);
  camera.updateMatrixWorld();
  const a = v(marks[0].x,middle.y,.3).unproject(camera);
  const b = v(marks[1].x,middle.y,.3).unproject(camera);
  const scale = (b.x-a.x)/sizes.width;
  root.position.copy(a).lerp(b,.5);
  root.scale.setScalar(scale);
  root.visible = true;
}
let detectorPromise;
function addScript(src) {
  return new Promise((resolve,reject) => {
    const script=document.createElement('script');
    script.src=src;
    script.onload=resolve;
    script.onerror=reject;
    document.head.append(script);
  });
}
$('scan').onclick = async () => {
  const scanId = ++calibration;
  $('scan').disabled = true;
  say('Looking for a parked car or truck in the camera…');
  try {
    detectorPromise ??= (async () => {
      await addScript('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js');
      await addScript('https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js');
      return window.cocoSsd.load({base:'lite_mobilenet_v2'});
    })().catch(error => { detectorPromise = undefined; throw error; });
    const detector = await detectorPromise;
    if(scanId!==calibration || mode!=='camera') return;
    const results=await detector.detect($('video'),15,.5);
    if(scanId!==calibration || mode!=='camera') return;
    const vehicle=results.filter(r=>r.class==='truck'||r.class==='car').sort((a,b)=>b.bbox[2]*b.bbox[3]-a.bbox[2]*a.bbox[3])[0];
    if(!vehicle) {
      say('No vehicle found. Choose a preset or enter your measurements.');
      return;
    }
    choose(vehicle.class==='truck'?'2019 Ford F-150 SuperCrew':'2014 Toyota Camry');
    restartAlignment();
    say('Suggested a '+vehicle.class+' preset. For SUVs, select the closest SUV preset. Then mark the two hood corners.');
  } catch {
    if(scanId===calibration) say('Vehicle detection is unavailable. Choose a preset or enter your measurements.');
  } finally {
    $('scan').disabled = false;
  }
};
let installPrompt;
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
});
$('androidInstall').onclick = async () => {
  if (installPrompt) {
    await installPrompt.prompt();
    installPrompt = undefined;
  } else $('installHelp').textContent = 'In Chrome, open the menu and choose Add to Home screen or Install app.';
};
$('iosInstall').onclick = () => {
  $('installHelp').textContent = 'In Safari, open Share, tap Add to Home Screen, and turn on Open as Web App if offered.';
};
let xrSupported = false;
navigator.xr?.isSessionSupported('immersive-ar').then(supported => {
  xrSupported = supported;
  $('ar').disabled = !supported;
}).catch(()=>{});
$('camera').disabled = !navigator.mediaDevices?.getUserMedia;
$('ar').onclick = async () => {
  $('ar').disabled = true;
  let opened;
  try {
    opened = await navigator.xr.requestSession('immersive-ar',{
      requiredFeatures:['hit-test','dom-overlay'],domOverlay:{root:$('arHud')}
    });
    session = opened;
    opened.addEventListener('end',() => {
      hitSource?.cancel();
      hitSource = hit = session = null;
      reticle.visible = false;
      $('arHud').classList.remove('active');
      setMode('3d');
      $('ar').disabled = !xrSupported;
      requestAnimationFrame(resize);
    },{once:true});
    stopCamera();
    $('arHud').classList.add('active');
    setMode('xr');
    await renderer.xr.setSession(opened);
    hitSource = await opened.requestHitTestSource({space:await opened.requestReferenceSpace('viewer')});
  } catch {
    if(opened) await opened.end().catch(()=>{});
    $('ar').disabled = !xrSupported;
    say('Ground-tracked AR could not start. Try the camera overlay or the 3D demo.');
  }
};
$('exit').onclick = () => session?.end();
$('arHud').addEventListener('beforexrselect',e=>e.preventDefault());
$('xrTap').onclick = () => {
  if (!hit) {
    say('Move the phone slowly and aim at the pavement until the green ring appears.');
    return;
  }
  if(marks.length<2) {
    marks.push(hit.clone());
    if(marks.length===1) {
      $('xrTap').textContent = 'Mark right corner';
      say('Aim at the pavement below the right hood corner.');
      return;
    }
    const across=marks[1].clone().sub(marks[0]);
    across.y=0;
    const width=across.length();
    if(width<.6 || width>3.2 || Math.abs(marks[1].y-marks[0].y)>.2) {
      restartAlignment();
      say('Mark two points on level pavement about one hood-width apart.');
      return;
    }
    root.position.copy(marks[0]).lerp(marks[1],.5);
    groundY = root.position.y;
    if (width >= ft(2) && width <= ft(9)) {
      sizes.width = width;
      $('width').value = (width/.3048).toFixed(2);
      $('preset').value = 'custom';
      rebuild(true, false);
    }
    root.rotation.y = Math.atan2(-across.z,across.x);
    root.updateMatrixWorld(true);
    const headset = renderer.xr.getCamera().getWorldPosition(v());
    if(root.worldToLocal(headset).z<0) root.rotation.y += Math.PI;
    root.visible = true;
    $('xrTap').textContent = 'Place or toggle';
    say('Aim at the wedge to place, or at a child to change posture.');
    refresh();
    return;
  }
  if(Math.abs(hit.y-groundY)>.18) {
    say('Aim at the pavement in the yellow zone.');
    return;
  }
  const headset=renderer.xr.getCamera().getWorldPosition(v());
  ray.set(headset,hit.clone().sub(headset).normalize());
  const piece=pickedKid();
  if(piece) toggleKid(piece);
  else {
    const point=root.worldToLocal(hit.clone());
    place(point.x,point.z);
  }
};
function resize() {
  if(renderer.xr.isPresenting) return;
  const {clientWidth:w,clientHeight:h}=screen;
  renderer.setSize(w,h,false);
  camera.aspect=w/h;
  camera.updateProjectionMatrix();
  if(mode==='camera' && marks.length===2) restartAlignment();
  setView();
}
new ResizeObserver(resize).observe(screen);
choose('2016 Cadillac Escalade');
setMode('3d');
resize();
renderer.setAnimationLoop((time,frame) => {
  if(frame && hitSource) {
    const pose = frame.getHitTestResults(hitSource)[0]?.getPose(renderer.xr.getReferenceSpace());
    hit = pose ? v(pose.transform.position.x,pose.transform.position.y,pose.transform.position.z) : null;
    reticle.visible = !!hit;
    if(hit) reticle.position.copy(hit);
    if(marks.length===2) {
      const point=hit && Math.abs(hit.y-groundY)<.18 ? root.worldToLocal(hit.clone()) : null;
      if(point) point.y=current().standing+.26;
      aim(point && point.z>=-.35 && point.z<=displayDepth+1 ? point : null);
    }
  }
  animateCarry(time);
  for(const piece of parked) {
    if(piece.group.position.y<=0) continue;
    piece.dropAt ??= time;
    const progress=Math.min(1,(time-piece.dropAt)/205);
    piece.group.position.y=.19*(1-progress*progress);
  }
  renderer.render(scene,camera);
});