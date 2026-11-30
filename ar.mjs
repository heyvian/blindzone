import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {makeNeighborhood} from './neighborhood.mjs';
import {traceSilhouette} from './silhouette.mjs';

import {vehicles,testSource,testChart} from './vehicles.mjs';
import {exterior,lampShapes,rearShapes} from './exterior.mjs';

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
// Rounded representative stature from the CDC median stature-for-age curves.
const types = [[2,86,0.82],[4,102,0.88],[5,109,0.93],[6,116,0.98],[8,127,1.03],[10,138,1.1],[12,150,1.22]].map(([age,cm,width])=>({age,cm,width}));
const searchStep = .125;
const probe = inch(29);
const sizes = {};
const eyeAdjustment={easy:-2.5,medium:0,hard:2.5};
let baselineEye=0;
let parked = [], nextPerson, deck = [], pose = 0, tally = false, driver = false;
let azimuth = .66, altitude = .42, mode = '3d', stream, marks = [], session, hitSource, hit;
let groundY = 0, calibration = 0;

const scene = new T.Scene();
const root = new T.Group();
const model = new T.Group();
const driverAvatar=new T.Group();
const board = new T.Group();
const kids = new T.Group();
const carry=new T.Group();
const neighborhood=makeNeighborhood();
const sky=new T.Color(0xbcd9e5);
const neighborhoodFog=new T.Fog(0xbcd9e5,23,68);
scene.add(neighborhood);
root.add(model,driverAvatar,board,kids,carry);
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
const glass = material(0x36596e,{transparent:true,opacity:.41,depthWrite:false});
const headlamp=material(0xe9f7ff);
const tailLamp=material(0xeb3839);
const alloy=material(0x9aa6ac);
const brightTrim=material(0xc0c5c8,{metalness:.52,roughness:.28});
const bumperTrim=material(0x283138);
const goldBadge=material(0xc29b42,{metalness:.48});
const plate=material(0xb3b7ad);
const tanSeat=material(0x9f7350),clothSeat=material(0x484b50),dashMaterial=material(0x22262c);
const displayMaterial=material(0x48788d,{emissive:0x183348,emissiveIntensity:.53});
const driverClothes=material(0x447784);
const rubber = material(0x172027);
const wedgeSurface=new T.MeshBasicMaterial({color:0xb7efab,transparent:true,opacity:.20,depthWrite:false,side:T.DoubleSide});
const wedgeEdge=new T.LineBasicMaterial({color:0xc9f6ba,transparent:true,opacity:.51,depthWrite:false});
const sphere=new T.SphereGeometry(1,14,10);
const skins=[0xf2bd98,0xd99b72,0xb97c57,0x976040,0x79462b,0x58331f].map(c=>material(c));
const hairs=[0xa27442,0x5b3c23,0x372721,0x27201d,0x282222,0x1c1919].map(c=>material(c));
const shirts=[0xff7965,0x6dbbde,0xe3ad4e,0x9f81d7,0x509b78,0xd871a2,0xd7e8dd].map(c=>material(c));
const denim=material(0x395570),shoe=material(0xe4e3da),ink=material(0x28232a);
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


function footprint(piece,turn=0) {
  return turn%2 ? [piece.depth,piece.radius] : [piece.radius,piece.depth];
}
function fits(target,piece) {
  const {x,z,base}=target;
  const [width,depth]=footprint(piece,target.turn);
  const height=base+piece.height;
  return [-width,width].every(dx=>[-depth,depth].every(dz=>
    inForwardStrip(x+dx,z+dz,0,height) && hidden(v(x+dx,height,z+dz))));
}
function solidParts(target,piece) {
  const turn=target.turn??0;
  const cos=[1,0,-1,0][turn],sin=[0,1,0,-1][turn];
  return piece.bounds.map(part=>({
    x:target.x+cos*part.x+sin*part.z,y:target.base+part.y,z:target.z-sin*part.x+cos*part.z,
    w:turn%2?part.d:part.w,h:part.h,d:turn%2?part.w:part.d
  }));
}
function free(target,piece,ignore) {
  const lower=new Set();
  for(let support=target.support;support;support=support.support) lower.add(support);
  const [width,depth]=footprint(piece,target.turn);
  let parts;
  return parked.every(other=>{
    if(other===ignore || lower.has(other) || target.base>=other.base+other.height-.001 ||
      target.base+piece.height<=other.base+.001) return true;
    const [otherWidth,otherDepth]=footprint(other,other.turn);
    if(Math.abs(target.x-other.x)>=width+otherWidth+.016 || Math.abs(target.z-other.z)>=depth+otherDepth+.016) return true;
    parts??=solidParts(target,piece);
    return !parts.some(a=>other.parts.some(b=>
      Math.abs(a.x-b.x)<a.w+b.w-.009 && Math.abs(a.y-b.y)<a.h+b.h-.009 &&
      Math.abs(a.z-b.z)<a.d+b.d-.009));
  });
}
function candidate(target,piece,ignore) {
  return free(target,piece,ignore) && fits(target,piece);
}
function flatTarget(x,z,turn=0) {
  return {x,z,turn,base:0,level:1,support:null};
}
function targetAt(x,z,piece,assist=true) {
  const adjacent=parked.filter(p=>Math.abs(p.x-x)<p.radius+p.depth*.4 && Math.abs(p.z-z)<p.depth+p.radius*.4);
  const support=adjacent.findLast(p=>p.pose===3 && !parked.some(child=>child.support===p));
  if(support && support.level<3 && (piece.pose===2 || (piece.pose===3 && support.level===1))) {
    const stack={...flatTarget(support.x,support.z,support.turn),base:support.base+support.supportHeight,
      level:support.level+1,support,partner:support};
    const [wide]=footprint(piece,stack.turn);
    const inset=Math.min(.075,Math.max(0,Math.abs(stack.x)+wide-sizes.width/2+.006));
    for(const x of [stack.x,stack.x-Math.sign(stack.x)*inset]) {
      const aligned={...stack,x};
      if(candidate(aligned,piece)) return aligned;
    }
  }
  const target=flatTarget(x,z);
  if(!assist || !piece.pose) return target;
  let partner;
  let closest=Infinity;
  for(const other of parked) {
    if(!other.pose || other.level!==1) continue;
    const distance=Math.hypot(other.x-x,other.z-z);
    if(distance<.55 && distance<closest) {
      partner=other;
      closest=distance;
    }
  }
  if(!partner) return target;

  // Try facing a nearby player first so hands and toys can occupy a shared space.
  const facing=(Math.round(Math.atan2(partner.x-x,partner.z-z)/(Math.PI/2))+4)%4;
  for(const shift of [0,.055,.11]) {
    const angle=facing*Math.PI/2;
    for(const turn of [facing,(facing+1)%4,(facing+3)%4]) {
      const trial={...flatTarget(x-Math.sin(angle)*shift,z-Math.cos(angle)*shift,turn),partner};
      if(candidate(trial,piece)) return trial;
    }
  }
  return target;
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
    if(key==='eyeHeight') {
      baselineEye=sizes.eyeHeight;
      $('difficulty').value='medium';
    }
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
  baselineEye=inch(eyeHeight);
  const adjustedEye=eyeHeight+eyeAdjustment[$('difficulty').value || 'medium'];
  const values=[hoodWidth,hoodFront,hoodRear,hoodLength,adjustedEye,eyeSetback,eyeOffset].map(value=>value/12);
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

$('difficulty').onchange=()=>{
  sizes.eyeHeight=baselineEye+inch(eyeAdjustment[$('difficulty').value]);
  $('eyeHeight').value=(sizes.eyeHeight/.3048).toFixed(3);
  rebuild(false);
  setView();
  refresh();
  aim(hovered);
  say('Driver eye height updated. The wedge and hidden count reflect the new sightline.');
};

function sections(stations, mat, recordHood = false, openTop = false) {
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
      if(openTop && j===4) continue;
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


function fascia(points,w,h,z,mat,sign=1,yOffset=0) {
  const outline=new T.Shape();
  points.forEach(([x,y],i)=>outline[i?'lineTo':'moveTo'](sign*w*x,yOffset+h*y));
  outline.closePath();
  const mesh=new T.Mesh(new T.ShapeGeometry(outline),mat);
  mesh.position.z=z;
  model.add(mesh);
}
function nose(style,w,h,sill) {
  const kind=style.grille;
  const chrome=brightTrim;
  const depth=.021;
  const taper=kind==='camry'||kind==='cascade';
  const large=['shield','ford','gmc','chevrolet'].includes(kind);
  const high=kind==='shield'?.944:large?.92:.89;
  const low=kind==='shield'?.49:large?.55:taper?.38:profile.body==='van'?.70:.67;
  const upper=kind==='shield'?.316:large?.298:taper?.284:profile.body==='van'?.265:.285;
  const lower=taper?.226:kind==='shield'?.231:upper*.90;
  if(kind==='slots') {
    for(let i=-3;i<=3;i++) {
      box(model,w*.063,h*.17,.021,i*w*.075,h*.841,.015,chrome);
      box(model,w*.043,h*.143,.022,i*w*.075,h*.841,.030,rubber);
    }
  } else {
    const grille=[[-upper,high],[upper,high],[upper*1.02,high-.05],[lower,low],
      [0,kind==='shield'?low-.029:low],[-lower,low],[-upper*1.02,high-.05]];
    fascia(grille,w,h,depth,chrome);
    fascia(grille.map(([x,y])=>[x*.946,(high+low)/2+(y-(high+low)/2)*.88]),w,h,depth+.005,rubber);
    const barCount={chevrolet:2,shield:5,ford:2,mesh:2,gmc:3,honda:2,camry:2,hex:3,cascade:4}[kind];
    for(let i=1;i<=barCount;i++) {
      const section=i/(barCount+1);
      const width=(lower+(upper-lower)*section)*1.83*w;
      box(model,width,kind==='ford'?.057:kind==='shield'?.024:kind==='honda'?.035:.016,.012,0,
        h*(low+(high-low)*section),depth+.013,chrome);
    }
    const badge=new T.Mesh(new T.SphereGeometry(1,12,8),kind==='chevrolet'?goldBadge:chrome);
    badge.scale.set(w*(kind==='chevrolet'?.045:.035),h*.025,.012);
    badge.position.set(0,h*(low+(high-low)*.56),depth+.032);
    model.add(badge);
  }
  const intake=[[-.34,.46],[.34,.46],[.30,.36],[-.30,.36]];
  fascia(intake,w,Math.max(.13,h-sill),depth-.004,rubber,1,sill*.77);
  box(model,w*.83,.053,.062,0,sill+.032,.020,bumperTrim);
  for(const side of [-1,1]) {
    if(style.lamps==='round') {
      const rim=new T.Mesh(new T.CylinderGeometry(.083,.083,.025,32).rotateX(Math.PI/2),chrome);
      const lens=new T.Mesh(new T.CylinderGeometry(.064,.064,.031,32).rotateX(Math.PI/2),headlamp);
      rim.position.set(side*w*.374,h*.851,.016);
      lens.position.copy(rim.position);
      lens.position.z+=.011;
      model.add(rim,lens);
    } else {
      const points=lampShapes[style.lamps];
      fascia(points.map(([x,y])=>[x*.985,y*.989]),w,h,depth-.003,rubber,side);
      fascia(points,w,h,depth+.014,headlamp,side);
    }
    const fog=style.lamps==='vertical'?.011:.026;
    box(model,w*.055,fog,.017,side*w*.343,sill+(h-sill)*.32,.033,headlamp);
  }
}
function rear(style,w,tail,belt,roof,length,sill) {
  const tall=['blade','pillar'].includes(style.tail);
  const rearHeight=tall?roof:tail;
  for(const side of [-1,1]) {
    const points=rearShapes[style.tail];
    fascia(points,w,rearHeight,-length-.014,rubber,side);
    const mid=points.reduce((sum,[x])=>sum+x,0)/points.length;
    fascia(points.map(([x,y])=>[mid+(x-mid)*.87,y*.987]),w,rearHeight,-length-.021,tailLamp,side);
    if(style.tail==='cross') {
      for(const tilt of [-.60,.60]) box(model,.014,tail*.13,.025,side*w*.39,tail*.727,-length-.028,headlamp).rotation.z=tilt;
    }
    box(model,w*.10,.023,.024,side*w*.34,sill+.112,-length-.032,tailLamp);
  }
  box(model,w*.86,.069,.081,0,sill+.047,-length-.02,bumperTrim);
  box(model,.27,.123,.022,0,Math.min(tail*.72,belt-.13),-length-.029,rubber);
  box(model,.22,.085,.016,0,Math.min(tail*.72,belt-.13),-length-.044,plate);
}


const referenceBody = {
  '2016 Cadillac Escalade': {
    paint:0x243646, front:[.86,.98,.992,1,1,.98,.95,.88],
    shoulder:[.94,.98,.985,1,.995,.98,.97,.94],
    roof:[.083,.22,.49,.72,.88,.965], canopy:[.87,.88,.88,.89,.87,.82],
    roofY:[.30,.97,1,1,.98,.78], sides:[.97,.99,1,1,.99,.98],
    glazing:[.99,.96,.98,.97,.95,.96], rearGate:.935, square:true
  },
  '2019 Honda Odyssey': {
    paint:0x62788b, front:[.82,.96,1,1,.99,.98,.94,.85],
    shoulder:[.88,.945,.965,.96,.94,.98,.995,.945],
    roof:[.005,.24,.40,.57,.82,.952], canopy:[.779,.86,.9,.925,.92,.78],
    roofY:[.055,.91,1,1,.974,.71], sides:[.91,.95,.95,.98,.97,.91],
    glazing:[.95,1,.94,.78,.80,.88], rearGate:.92, square:false
  }
};
function vehicleStation(values,t) {
  const scaled=Math.max(0,Math.min(1,t))*(values.length-1);
  const i=Math.min(values.length-2,Math.floor(scaled));
  return values[i]+(values[i+1]-values[i])*(scaled-i);
}
function carSurface(rings,mat,close=false) {
  const xyz=[];
  function face(a,b,c) { xyz.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z); }
  const n=rings[0].length;
  for(let i=1;i<rings.length;i++) {
    for(let j=0;j<n;j++) {
      const k=(j+1)%n;
      face(rings[i-1][j],rings[i-1][k],rings[i][k]);
      face(rings[i-1][j],rings[i][k],rings[i][j]);
    }
  }
  if(close) {
    for(let j=1;j<n-1;j++) {
      face(rings[0][0],rings[0][j],rings[0][j+1]);
      face(rings.at(-1)[0],rings.at(-1)[j+1],rings.at(-1)[j]);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geometry.computeVertexNormals();
  model.add(new T.Mesh(geometry,mat));
}
function crease(points,mat,width=.009) {
  const line=new T.CatmullRomCurve3(points);
  model.add(new T.Mesh(new T.TubeGeometry(line,32,width,5,false),mat));
}
function buildReferenceShell(ref,l,w,h,r,length,width,roof,belt,sill,diameter) {
  const axles=[inch(profile.frontAxle),inch(profile.frontAxle+profile.wheelbase)];
  const radius=diameter*.55;
  const depths=Array.from({length:57},(_,i)=>length*i/56);
  depths.push(l,l*.25,l*.78);
  for(const axle of axles) for(let i=-7;i<=7;i++) depths.push(axle+radius*i/7);
  const station=depths.filter(d=>d>=0 && d<=length).sort((a,b)=>a-b);
  const cross=station.map(d=>{
    const t=d/length;
    const fore=d<=l;
    const alongHood=d/l;
    const top=fore?h+(r-h)*alongHood:belt;
    const span=fore?
      (w+(width-w)*alongHood)*vehicleStation(ref.front,alongHood):
      width*vehicleStation(ref.shoulder,(d-l)/(length-l));
    const capSill=sill*(t<.19?.82:.97);
    const arch=Math.max(...axles.map(axle=>{
      const delta=Math.abs(d-axle);
      return delta<radius?diameter*.49+Math.sqrt(radius*radius-delta*delta):capSill;
    }));
    const bottom=Math.max(capSill,Math.min(top-.10,arch));
    return {d,top,span,bottom,arch,capSill};
  });
  const left=[],right=[];
  for(const row of cross) {
    const {d,top,span,bottom}=row;
    for(const sign of [-1,1]) {
      const strip=sign===-1?left:right;
      strip.push([v(sign*span*.455,bottom,-d),v(sign*span*.496,bottom+.03,-d),
        v(sign*span*.50,top-.192,-d),v(sign*span*.476,top-.043,-d),v(sign*span*.425,top,-d)]);
    }
  }
  carSurface(left,paint);
  carSurface(right,paint);
  const hood=cross.filter(row=>row.d<=l).map(({d,top,span})=>
    [v(-span*.434,top,-d),v(-span*.23,top-.002,-d),v(span*.23,top-.002,-d),v(span*.434,top,-d),
      v(span*.434,top-.023,-d),v(-span*.434,top-.023,-d)]);
  carSurface(hood,paint,true);
  const front=cross[0],back=cross.at(-1);
  for(const row of [front,back]) {
    const {d,top,span,capSill}=row;
    const lip=d===0?.037:.026;
    carSurface([[
      v(-span*.421,capSill,-d),v(span*.421,capSill,-d),
      v(span*.489,capSill+.15,-d),v(span*.482,top-.075,-d),v(span*.414,top,-d),
      v(-span*.414,top,-d),v(-span*.482,top-.075,-d),v(-span*.489,capSill+.15,-d)
    ],[
      v(-span*.443,capSill+.01,-d+(d===0?lip:-lip)),v(span*.443,capSill+.01,-d+(d===0?lip:-lip)),
      v(span*.461,top-.11,-d),v(span*.418,top-.02,-d),v(-span*.418,top-.02,-d),v(-span*.461,top-.11,-d),
      v(-span*.461,top-.12,-d),v(-span*.449,capSill+.02,-d)
    ]],paint,true);
  }
  const cabinDepth=length-l;
  const canopy=ref.roof.map((fraction,i)=>{
    const d=l+cabinDepth*fraction;
    const top=belt+(roof-belt)*ref.roofY[i];
    const span=width*ref.canopy[i];
    const sillY=belt-.022+(roof-belt)*(ref.glazing[i]-1)*.61;
    return {d,top,span,sillY,baseWidth:width*ref.sides[i]};
  });
  const glassRings=canopy.map(({d,top,span,sillY,baseWidth})=>[
    v(-baseWidth*.463,sillY,-d),v(baseWidth*.463,sillY,-d),v(span*.45,top-.023,-d),
    v(-span*.45,top-.023,-d)]);
  carSurface(glassRings,glass,true);
  const roofRings=canopy.slice(1,-1).map(({d,top,span})=>[
    v(-span*.45,top-.053,-d),v(span*.45,top-.053,-d),v(span*.455,top-.032,-d),
    v(span*.385,top,-d),v(-span*.385,top,-d),v(-span*.455,top-.032,-d)]);
  carSurface(roofRings,paint,true);
  for(const sign of [-1,1]) {
    crease(canopy.map(({d,sillY,baseWidth})=>v(sign*(baseWidth*.463+.003),sillY+.006,-d)),brightTrim,.008);
    crease(canopy.slice(1,-1).map(({d,top,span})=>v(sign*span*.451,top-.038,-d)),bumperTrim,.017);
    for(const i of [1,2,3,4,5]) {
      const {d,top,span,sillY,baseWidth}=canopy[i];
      const thickness=i===5?.054:.035;
      carSurface([d-thickness,d+thickness].map(z=>[
        v(sign*baseWidth*.468,sillY,-z),v(sign*span*.46,top-.038,-z),
        v(sign*span*.434,top-.038,-z),v(sign*baseWidth*.442,sillY,-z)
      ]),i===5?paint:bumperTrim,true);
    }
    const y=belt*.80;
    crease([v(sign*width*.435,y,-l*.16),v(sign*width*.478,y+.026,-l*.73),
      v(sign*width*.49,y+.018,-length*.51),v(sign*width*.456,y+.09,-length*.92)],paint,.025);
    for(const d of [l+cabinDepth*.31,l+cabinDepth*.60]) {
      crease([v(sign*width*.479,belt-.075,-d),v(sign*width*.497,belt-.30,-d-.029),
        v(sign*width*.465,sill+.11,-d-.065)],bumperTrim,.004);
    }
    for(const d of axles) {
      const trim=[];
      for(let i=0;i<=18;i++) {
        const a=Math.PI*i/18;
        trim.push(v(sign*width*.496,diameter*.49+Math.sin(a)*radius,-d+Math.cos(a)*radius));
      }
      crease(trim,ref.square?paint:bumperTrim,.019);
    }
  }
}

function buildVehicle() {
  const {width:w,hood:h,hoodRear:r,length:l}=sizes;
  const style=exterior[profile.name];
  const [windshield,backlight,roofWidth]=style.roof;
  brightTrim.color.set(style.chrome);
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
  const reference=referenceBody[profile.name];
  paint.color.set(reference?.paint??profile.color);
  hoodFaces=[];
  sections([[0,hoodWidth,sill,h],[l*.18,hoodWidth,sill,h+(r-h)*.18],
    [l,hoodWidth,sill,r]],paint,true).visible=!reference;
  const tailTop=sedan?inch(37):pickup?inch(53):belt;
  if(reference) {
    buildReferenceShell(reference,l,w,h,r,length,bodyWidth,bodyHeight,belt,sill,diameter);
  } else if(pickup) {
    sections([[l,bodyWidth,sill,belt],[cabinEnd,bodyWidth,sill,belt]],paint,false,true);
    sections([[cabinEnd,bodyWidth*.98,sill,tailTop-.23],[length,bodyWidth*.95,sill,tailTop-.23]],paint);
    for(const sign of [-1,1]) box(model,.10,.22,length-cabinEnd,sign*(bodyWidth*.475-.05),tailTop-.11,-(cabinEnd+length)/2,paint);
    box(model,bodyWidth*.93,.22,.10,0,tailTop-.11,-length+.05,paint);
  } else {
    sections([[l,bodyWidth,sill,belt],[cabinEnd,bodyWidth*.96,sill,belt]],paint,false,true);
    sections([[cabinEnd,bodyWidth*.96,sill,tailTop],[length,bodyWidth*.92,sill,tailTop-.025]],paint);
  }
  const roofStart=cabinStart+(cabinEnd-cabinStart)*windshield;
  const roofEnd=Math.max(roofStart+.08,cabinStart+(cabinEnd-cabinStart)*backlight);
  if(!reference) {
    sections([[cabinStart+.002,bodyWidth*.88,belt,belt+.045],
    [roofStart,bodyWidth*.86*roofWidth,belt,bodyHeight-.055],
    [roofEnd,bodyWidth*.86*roofWidth,belt,bodyHeight-.055],
    [cabinEnd,bodyWidth*.86,belt,belt+.045]],glass);
  sections([[roofStart,bodyWidth*.85*roofWidth,bodyHeight-.065,bodyHeight],
    [roofEnd,bodyWidth*.85*roofWidth,bodyHeight-.065,bodyHeight]],paint);
  }
  nose(style,hoodWidth,h,sill);
  rear(style,bodyWidth,tailTop,belt,bodyHeight,length,sill);
  for(const sign of [-1,1]) {
    if(style.rails) {
      const railLength=(roofEnd-roofStart)*.88;
      box(model,.042,.027,railLength,sign*bodyWidth*.346,bodyHeight-.008,-(roofStart+roofEnd)/2,bumperTrim);
    }
    const shoulderDepth=Math.max(.16,length-l-.20);
    if(!reference) box(model,.018,.027,shoulderDepth,sign*(bodyWidth*.474),belt*style.shoulder,-l-shoulderDepth/2,brightTrim);
    if(profile.body==='van') {
      box(model,.021,.024,.68,sign*bodyWidth*.486,belt-.12,-l-1.42,bumperTrim);
      box(model,.023,.032,.34,sign*bodyWidth*.479,belt-.21,-l-1.03,brightTrim).rotation.x=.22;
    }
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
      if(!reference) model.add(arch);
      else archGeometry.dispose();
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
      pillar.visible=!reference;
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



const pastelGreen=0xb7efab;
const pastelRed=0xff827f;
let contourKey='';
const cutLine=new T.LineSegments(new T.BufferGeometry(),
  new T.LineBasicMaterial({color:0xff4e63,depthTest:false,transparent:true,opacity:.97}));
cutLine.visible=false;
cutLine.renderOrder=14;
root.add(cutLine);
let visiblePlaced=[];
let calmFace,shockedFace;

function contours(groups) {
  if(!groups.length || !Number.isFinite(forwardSlope)) {
    contourKey='';
    cutLine.visible=false;
    return;
  }
  const key=groups.map(group=>[group.children[0]?.id??group.id,group.position.x.toFixed(3),
    group.position.y.toFixed(3),group.position.z.toFixed(3),group.rotation.y].join(',')).join('|')+
    ';'+sizes.width+';'+forwardSlope+';'+forwardCeiling(0);
  if(key===contourKey) return;
  contourKey=key;
  root.updateMatrixWorld(true);
  const inverse=new T.Matrix4().copy(root.matrixWorld).invert();
  const matrices=[];
  for(const group of groups) {
    const avatar=group===carry?carry.children[0]:group;
    if(!avatar) continue;
    const transform=new T.Matrix4().multiplyMatrices(inverse,avatar.matrixWorld);
    for(const part of avatar.userData.silhouette??[]) {
      matrices.push(new T.Matrix4().multiplyMatrices(transform,part));
    }
  }
  const slope=forwardSlope;
  const frontHeight=forwardCeiling(0);
  const half=sizes.width/2;
  const end=slope<0?Math.min(displayDepth,-frontHeight/slope):displayDepth;
  const planes=[
    {normal:v(0,1,-slope),constant:-frontHeight},
    {normal:v(1),constant:-half},{normal:v(-1),constant:-half},
    {normal:v(0,0,-1),constant:0},{normal:v(0,0,1),constant:-end}
  ];
  const points=traceSilhouette(matrices,planes).flatMap(p=>[p.x,p.y+.002,p.z]);
  cutLine.visible=points.length>0;
  if(cutLine.visible) {
    cutLine.geometry.dispose();
    cutLine.geometry=new T.BufferGeometry();
    cutLine.geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
  }
}
function showVisibility(preview=null,canPlace=true,previewVisible=false) {
  const visible=visiblePlaced.length>0 || previewVisible;
  wedgeSurface.color.set(visible || !canPlace?pastelRed:pastelGreen);
  wedgeEdge.color.set(visible || !canPlace?0xffada7:0xc9f6ba);
  if(calmFace) calmFace.visible=!visible;
  if(shockedFace) shockedFace.visible=visible;
  const groups=previewVisible?[...visiblePlaced.map(piece=>piece.group),preview]:visiblePlaced.map(piece=>piece.group);
  contours(driver?[]:groups);
}

function buildCabin() {
  clear(driverAvatar);
  const origin=eye();
  const width=inch(profile.width);
  const roof=inch(profile.height);
  const cowl=-sizes.length;
  const seatX=T.MathUtils.clamp(Math.abs(origin.x),width*.19,width*.29);
  const leather=profile.name.includes('Escalade')?tanSeat:clothSeat;
  const seatBase=Math.min(origin.y-.74,sizes.hoodRear-.11);
  const seatsZ=origin.z-.15;
  const dashZ=Math.max(cowl-.23,origin.z+.30);
  const upper=Number.isFinite(forwardSlope)?origin.y+forwardSlope*(dashZ-origin.z):origin.y-.22;
  const dashTop=Math.min(origin.y-.22,upper-.046);
  const dashWidth=width*.79;
  box(model,width*.85,.06,Math.max(1.60,dashZ-seatsZ+1.04),0,seatBase-.372,seatsZ-.28,dashMaterial);
  box(model,dashWidth,.16,.26,0,dashTop-.082,dashZ,dashMaterial);
  box(model,dashWidth*.96,.020,.05,0,dashTop-.09,dashZ-.132,brightTrim);
  const consoleWidth=profile.body==='pickup'?.32:.22;
  box(model,consoleWidth,.17,Math.max(.42,dashZ-seatsZ),
    0,seatBase+.11,(seatsZ+dashZ)/2,dashMaterial);
  const tallDisplay=['shield','chevrolet','ford','gmc'].includes(exterior[profile.name].grille);
  box(model,tallDisplay?.221:.162,tallDisplay?.123:.092,.027,0,dashTop-.095,dashZ-.146,dashMaterial);
  box(model,tallDisplay?.183:.133,tallDisplay?.086:.063,.013,0,dashTop-.091,dashZ-.163,displayMaterial);
  for(let i=0;i<3;i++) box(model,.018,.013,.008,(i-1)*.038,dashTop-.158,dashZ-.161,brightTrim);

  for(const sign of [-1,1]) {
    const x=sign*seatX;
    const seatW=Math.min(.48,width*.235);
    box(model,seatW,.146,.46,x,seatBase,seatsZ,leather);
    const back=box(model,seatW*.92,.53,.15,x,seatBase+.32,seatsZ-.185,leather);
    back.rotation.x=-.17;
    box(model,seatW*.61,.173,.145,x,seatBase+.643,seatsZ-.231,leather);
    for(const bolsterSide of [-1,1]) {
      box(model,.060,.072,.36,x+bolsterSide*seatW*.44,seatBase+.065,seatsZ+.03,leather);
    }
    for(let i=0;i<3;i++) box(model,.122,.010,.013,sign*width*.274,
      dashTop-.049+i*.019,dashZ-.145,rubber);
  }
  const backRow=profile.body==='van'?seatsZ-.89:seatsZ-.75;
  const rearSeats=profile.body==='van'?[[-seatX,.43],[seatX,.43]]:[[0,width*.73]];
  for(const [x,w] of rearSeats) {
    box(model,w,.148,.45,x,seatBase+.021,backRow,leather);
    box(model,w,.49,.151,x,seatBase+.31,backRow-.17,leather).rotation.x=-.16;
  }
  for(const side of [-1,1]) {
    box(model,.059,.037,.038,side*.053,seatBase+.201,seatsZ+.034,rubber);
  }

  const wheelZ=origin.z+.272;
  const rimRadius=.155;
  const wheelY=Math.min(origin.y-.35,dashTop-.13);
  const wheel=new T.Mesh(new T.TorusGeometry(rimRadius,.018,10,46),rubber);
  wheel.position.set(origin.x,wheelY,wheelZ);
  wheel.rotation.x=-.18;
  model.add(wheel);
  box(model,.124,.091,.058,origin.x,wheelY,wheelZ,dashMaterial);
  box(model,rimRadius*1.86,.027,.029,origin.x,wheelY-.009,wheelZ,dashMaterial);
  box(model,.027,.119,.031,origin.x,wheelY-.068,wheelZ+.013,dashMaterial).rotation.x=-.18;
  const clusterY=Math.min(dashTop-.045,wheelY+.18);
  box(model,.254,.090,.071,origin.x,clusterY,dashZ-.123,dashMaterial);
  for(const sign of [-1,1]) {
    const gauge=new T.Mesh(new T.TorusGeometry(.031,.003,7,24),displayMaterial);
    gauge.position.set(origin.x+sign*.064,clusterY,dashZ-.164);
    model.add(gauge);
    box(model,.004,.029,.004,gauge.position.x,clusterY+.003,gauge.position.z-.004,tailLamp).rotation.z=sign*.63;
  }
  if(roof-dashTop>.34) {
    box(model,.185,.055,.026,0,roof-.105,cowl-.06,rubber);
  }

  calmFace=new T.Group();
  shockedFace=new T.Group();
  driverAvatar.add(calmFace,shockedFace);
  const faceZ=origin.z-.075;
  roundedPart(driverAvatar,driverClothes,origin.x,origin.y-.362,origin.z-.082,.42,.53,.263);
  roundedPart(driverAvatar,skins[2],origin.x,origin.y-.161,faceZ,.10,.162,.101);
  roundedPart(driverAvatar,skins[2],origin.x,origin.y-.026,faceZ,.172,.226,.184);
  roundedPart(driverAvatar,hairs[2],origin.x,origin.y+.057,faceZ-.020,.175,.115,.183);
  roundedPart(driverAvatar,skins[2],origin.x,origin.y-.030,origin.z+.015,.035,.057,.039);
  for(const sign of [-1,1]) {
    roundedPart(calmFace,ink,origin.x+sign*.034,origin.y,origin.z+.011,.020,.012,.010);
    roundedPart(shockedFace,shoe,origin.x+sign*.035,origin.y+.005,origin.z+.010,.038,.033,.014);
    roundedPart(shockedFace,ink,origin.x+sign*.035,origin.y+.007,origin.z+.019,.014,.018,.009);
    roundedPart(shockedFace,hairs[2],origin.x+sign*.039,origin.y+.036,origin.z+.010,.040,.010,.009).rotation.z=sign*.19;
    roundedPart(driverAvatar,skins[2],origin.x+sign*.091,origin.y-.022,faceZ,.036,.054,.043);
    const shoulder=v(origin.x+sign*.173,origin.y-.245,origin.z-.071);
    const elbow=v(origin.x+sign*.195,origin.y-.431,origin.z+.104);
    const hand=v(origin.x+sign*.144,wheelY+.044,wheelZ-.016);
    driverLimb(shoulder,elbow,driverClothes,.067);
    driverLimb(elbow,hand,skins[2],.049);
    roundedPart(driverAvatar,skins[2],hand.x,hand.y,hand.z,.079,.069,.058);
    const hip=v(origin.x+sign*.105,seatBase+.067,seatsZ+.054);
    const knee=v(origin.x+sign*.116,seatBase+.018,origin.z+.29);
    driverLimb(hip,knee,denim,.074);
    driverLimb(knee,v(knee.x,knee.y-.30,origin.z+.41),denim,.057);
  }
  roundedPart(calmFace,ink,origin.x,origin.y-.062,origin.z+.008,.026,.005,.010);
  roundedPart(shockedFace,ink,origin.x,origin.y-.060,origin.z+.010,.031,.036,.012);
  shockedFace.visible=false;
  const belt=box(driverAvatar,.036,.40,.012,origin.x-.012,origin.y-.348,origin.z+.050,rubber);
  belt.rotation.z=.56;
}
function driverLimb(a,b,mat,radius) {
  const length=b.clone().sub(a).length();
  const mid=a.clone().lerp(b,.5);
  const mesh=roundedPart(driverAvatar,mat,mid.x,mid.y,mid.z,radius*2,length+.056,radius*2);
  mesh.quaternion.setFromUnitVectors(v(0,1,0),b.clone().sub(a).normalize());
}

function rebuild(reset, realign = true) {
  clear(model);
  clear(board);
  buildVehicle();
  drawWedge();
  buildCabin();
  syncView();
  const formatDistance=distance=>distance===Infinity?'over 29.5 ft':(distance/.3048).toFixed(1)+' ft';
  $('distance').textContent='Modeled reach straight ahead · ground '+formatDistance(blindDistance(0))+
    ' · 29 in target '+formatDistance(blindDistance(probe));
  if(reset) resetGame();
  if (mode === 'camera' && marks.length === 2) alignCamera();
  if (mode === 'xr' && session && reset && realign) restartAlignment();
}

const poses=['standing','picking up a bucket','sitting','lying on belly'];
// Angles are measured from vertical, with positive z toward the prop.
const standingVariants=[
  {back:0,thigh:178,shin:182,upper:173,fore:168,spread:.11},
  {back:3,thigh:176,shin:181,upper:169,fore:152,spread:.38},
  {back:-2,thigh:177,shin:183,upper:173,fore:162,spread:.23}
];
const sittingVariants=[
  {label:'sitting cross-legged',back:13,thigh:85,shin:91,upper:151,fore:121,spread:.90,fold:1.98},
  {label:'kneeling',back:27,thigh:150,shin:270,upper:148,fore:118,spread:.22,fold:.04},
  {label:'sitting with legs out',back:10,thigh:88,shin:90,upper:157,fore:128,spread:.22,fold:0}
];
const bellyVariants=[
  {back:90,thigh:270,shin:268,upper:125,fore:66,spread:.08},
  {back:83,thigh:270,shin:266,upper:130,fore:53,spread:.21},
  {back:90,thigh:270,shin:271,upper:106,fore:79,spread:.29}
];
const bucketWall=new T.CylinderGeometry(1,.73,1,18,1,true);
const bucketBottom=new T.CylinderGeometry(.74,.73,.045,18);
const bucketRim=new T.TorusGeometry(1,.045,6,24).rotateX(-Math.PI/2);
const bucketHandle=new T.TorusGeometry(1,.033,6,18,Math.PI);
const bucketWater=new T.CircleGeometry(1,24).rotateX(-Math.PI/2);
function addBucket(rig,piece) {
  const {bucket, bottom:y}=piece;
  const plastic=shirts[(piece.shirt+3)%shirts.length];
  function part(geometry,mat,x,level,z,w,h,d) {
    const mesh=new T.Mesh(geometry,mat);
    mesh.position.set(x,level,z);
    mesh.scale.set(w,h,d);
    rig.add(mesh);
  }
  const {x,z,radius,height,lean}=bucket;
  part(bucketWall,plastic,x,y+height*.5,z,radius,height,radius);
  part(bucketBottom,plastic,x,y+height*.021,z,radius,height,radius);
  part(bucketRim,plastic,x,y+height,z,radius,radius,radius);
  part(bucketWater,displayMaterial,x,y+height*.78,z,radius*.927,1,radius*.927);
  part(bucketHandle,alloy,x,y+height,z,radius,radius*lean,radius);
}
function reachArm(shoulder,target,pole,upper,lower) {
  const delta=target.clone().sub(shoulder);
  const distance=Math.min(upper+lower-.001,Math.max(Math.abs(upper-lower)+.001,delta.length()));
  const axis=delta.normalize();
  const reach=shoulder.clone().addScaledVector(axis,distance);
  const along=(upper*upper-lower*lower+distance*distance)/(2*distance);
  const side=pole.clone().addScaledVector(axis,-pole.dot(axis)).normalize();
  const elbow=shoulder.clone().addScaledVector(axis,along)
    .addScaledVector(side,Math.sqrt(Math.max(0,upper*upper-along*along)));
  return [elbow,reach];
}
function child(person,pose) {
  const {age,cm,width}=types[person.type];
  const tall=cm/100, w=ft(width)*(person.build??1);
  const reaching=pose===1;
  const variant=person.variants?.[pose]??0;
  const stance=age<=2?[53,102,217]:age<=6?[66,113,210]:[78,124,204];
  const config=reaching
    ? {back:stance[0]+(variant-1)*5,thigh:stance[1]+(variant-1)*3,
      shin:stance[2]-(variant-1)*2,spread:.29+variant*.11,fold:.13}
    : [standingVariants,null,sittingVariants,bellyVariants][pose][variant];
  const bucket=reaching?{x:(variant-1)*w*.17,z:0,radius:Math.min(.115,.083+tall*.018),
    height:Math.min(.22,.115+tall*.055),lean:[.79,1,.86][variant]}:null;
  const components=[];
  const extend=(a,length,angle,yaw=0)=>{
    const rad=angle*Math.PI/180;
    return v(a.x+Math.sin(yaw)*Math.sin(rad)*length,a.y+Math.cos(rad)*length,a.z+Math.cos(yaw)*Math.sin(rad)*length);
  };
  function orb(material,point,x,y,z) {
    components.push({material,point,half:v(x,y,z)});
  }
  function limb(material,a,b,rx,rz) {
    const length=b.clone().sub(a).length();
    const half=v(rx,length/2+.013,rz);
    const direction=b.clone().sub(a).normalize();
    components.push({material,point:a.clone().lerp(b,.5),half,direction});
  }
  const skin=skins[person.palette], hair=hairs[person.palette], shirt=shirts[person.shirt];
  const pants=person.shorts?shirt:denim;
  const hip=v();
  const shoulder=extend(hip,tall*.276,config.back);
  const headRadius=tall*(person.type<2?.113:.093);
  const neck=extend(shoulder,tall*.047,config.back);
  const head=extend(neck,headRadius*.75,reaching?95:pose===3?61:0);
  const headPitch=reaching?(age<=2?.39:age<=6?.57:.69):0;
  const headPoint=(x,y,z)=>v(head.x+x,head.y+Math.cos(headPitch)*y-Math.sin(headPitch)*z,
    head.z+Math.sin(headPitch)*y+Math.cos(headPitch)*z);
  const feet=[];
  limb(shirt,hip,shoulder,w*.36,w*.235);
  orb(pants,hip,w*.285,tall*.051,w*.20);
  limb(skin,shoulder,head,headRadius*.34,headRadius*.36);
  orb(skin,head,headRadius*.83,headRadius,headRadius*.83);
  orb(hair,headPoint(0,headRadius*.51,-headRadius*.14),headRadius*.88,headRadius*.54,headRadius*.85);
  if(person.hairStyle===3) orb(hair,headPoint(0,headRadius*.71,-headRadius*.55),headRadius*.42,headRadius*.36,headRadius*.45);
  const wrists=[];
  if(bucket) bucket.z=shoulder.z+tall*.115;
  for(const side of [-1,1]) {
    const thigh=v(side*w*.145,hip.y,hip.z);
    const knee=extend(thigh,tall*.208,config.thigh,side*config.spread);
    const ankle=extend(knee,tall*.206,config.shin,-side*(config.fold??0));
    limb(pants,thigh,knee,w*.132,w*.142);
    limb(person.shorts?skin:denim,knee,ankle,w*.098,w*.098);
    feet.push(v(ankle.x,ankle.y-tall*.023,ankle.z+(pose===3?-.031:tall*.035)));
    if(reaching) orb(pants,knee,w*.115,w*.122,w*.118);
    const socket=v(side*w*.31,shoulder.y,shoulder.z);
    let elbow,wrist;
    if(reaching) {
      const ground=ankle.y-tall*.054;
      const grip=bucket.radius*.56;
      const target=v(bucket.x+side*grip,
        ground+bucket.height+bucket.radius*bucket.lean*.83,bucket.z-.01);
      [elbow,wrist]=reachArm(socket,target,v(side*.83,-.081,-.55),tall*.151,tall*.137);
    } else {
      elbow=extend(socket,tall*.151,config.upper);
      wrist=extend(elbow,tall*.137,config.fore+(side===1&&variant===2?-8:0));
    }
    limb(shirt,socket,socket.clone().lerp(elbow,.44),w*.118,w*.12);
    limb(skin,socket.clone().lerp(elbow,.43),elbow,w*.086,w*.086);
    limb(skin,elbow,wrist,w*.079,w*.078);
    orb(skin,wrist,w*.078,tall*.024,w*.078);
    wrists.push(wrist);
    orb(skin,headPoint(side*headRadius*.82,0,0),headRadius*.16,headRadius*.23,headRadius*.15);
    orb(ink,headPoint(side*headRadius*.31,headRadius*.06,headRadius*.77),headRadius*.082,headRadius*.093,headRadius*.036);
    if(person.hairStyle===1 || person.hairStyle===2) {
      orb(hair,headPoint(side*headRadius*.77,headRadius*.14,-headRadius*.27),
        headRadius*.22,headRadius*(person.hairStyle===1?.64:.28),headRadius*.51);
    }
  }
  for(const foot of feet) orb(shoe,foot,w*.118,tall*.031,tall*.068);
  function extent(part,axis) {
    const along=part.direction?.[axis]??(axis==='y'?1:0);
    const across=axis==='z'?part.half.z:part.half.x;
    const radial=axis==='y'?Math.max(part.half.x,part.half.z):across;
    return part.direction
      ? Math.hypot(along*part.half.y,Math.sqrt(Math.max(0,1-along*along))*radial)
      : part.half[axis];
  }
  const bottom=Math.min(...components.map(part=>part.point.y-extent(part,'y')));
  const top=Math.max(...components.map(part=>part.point.y+extent(part,'y')));
  const near=Math.min(...components.map(part=>part.point.z-extent(part,'z')));
  const far=Math.max(...components.map(part=>part.point.z+extent(part,'z')));
  const scale=pose===0?tall/(top-bottom):child(person,0).scale;
  return {...person,age,cm,pose,poseLabel:config.label??poses[pose],bucket,height:(top-bottom)*scale,depth:(far-near)*scale/2,
    radius:Math.max(...components.map(part=>Math.abs(part.point.x)+part.half.x))*scale,
    supportHeight:(shoulder.y+w*.235-bottom)*scale,head,headRadius,headPitch,components,bottom,
    center:(near+far)/2,scale,toyZ:Math.min(far-.045,Math.max(...wrists.map(p=>p.z))+.068),
    bounds:components.filter(part=>part.material!==ink).map(part=>({
      x:part.point.x*scale,y:(part.point.y-bottom)*scale,z:(part.point.z-(near+far)/2)*scale,
      w:extent(part,'x')*scale,h:extent(part,'y')*scale,d:extent(part,'z')*scale
    }))};
}
function makeKid(piece,expression='neutral') {
  const group=new T.Group();
  const rig=new T.Group();
  rig.position.set(0,-piece.bottom*piece.scale,-piece.center*piece.scale);
  rig.scale.setScalar(piece.scale);
  group.add(rig);
  for(const {material,point,half,direction} of piece.components) {
    const mesh=roundedPart(rig,material,point.x,point.y,point.z,half.x*2,half.y*2,half.z*2);
    if(direction) mesh.quaternion.setFromUnitVectors(v(0,1,0),direction);
    mesh.userData.silhouette=material!==ink;
  }
  const {head,headRadius:r}=piece;
  for(let i=-2;i<=2;i++) {
    const offset=expression==='laughing'?.035*i*i:expression==='worried'?-.023*i*i:0;
    const y=-r*.37+offset*r,z=r*(.80-.025*Math.abs(i));
    roundedPart(rig,ink,i*r*.132,head.y+y*Math.cos(piece.headPitch)-z*Math.sin(piece.headPitch),
      head.z+y*Math.sin(piece.headPitch)+z*Math.cos(piece.headPitch),
      r*.18,r*(expression==='laughing'?.17:.066),r*.083);
  }
  if(piece.bucket) addBucket(rig,piece);
  else if(piece.pose!==0) {
    const x=0,z=piece.toyZ,y=piece.bottom;
    const toy=shirts[(piece.shirt+2)%shirts.length];
    if(piece.toy==='doll') {
      roundedPart(rig,toy,x,y+.026,z,.060,.050,.079);
      roundedPart(rig,skins[(piece.palette+2)%skins.length],x,y+.037,z+.054,.051,.055,.051);
      for(const side of [-1,1]) {
        roundedPart(rig,toy,x+side*.032,y+.020,z+.005,.040,.027,.023);
        roundedPart(rig,shoe,x+side*.018,y+.017,z-.043,.027,.026,.040);
      }
    } else {
      roundedPart(rig,toy,x,y+.034,z,.10,.052,.114);
      roundedPart(rig,displayMaterial,x,y+.061,z-.003,.067,.039,.064);
      for(const side of [-1,1]) for(const end of [-1,1]) {
        roundedPart(rig,ink,x+side*.048,y+.018,z+end*.037,.024,.036,.036);
      }
    }
  }
  group.updateMatrixWorld(true);
  const silhouette=[];
  group.traverse(part=>{
    if(part.userData.silhouette) silhouette.push(part.matrixWorld.clone());
  });
  group.userData.silhouette=silhouette;
  return group;
}
let previewPiece;
function current() {
  if(previewPiece?.owner!==nextPerson || previewPiece.pose!==pose) {
    previewPiece={...child(nextPerson,pose),owner:nextPerson};
  }
  return previewPiece;
}
const names=['Ari','Zuri','River','Sana','Remy','Noor','Jules','Kai','Amara','Sage','Sam','Mika','Téo','Imani','Avery','Nico','Sol','Leila','Ellis','Rowan','Yuna','Paz'];
function person(type,compact=false) {
  const random=limit=>Math.floor(Math.random()*limit);
  return {type,palette:random(skins.length),hairStyle:random(4),shirt:random(shirts.length),
    shorts:Math.random()<.4,build:compact?.82:[.78,.91,1.04,1.21,1.39][random(5)],
    toy:Math.random()<.5?'doll':'car',nickname:names[random(names.length)],line:random(4),
    variants:poses.map(()=>random(3))};
}
function refill() {
  if(!deck.length) {
    deck=types.map((_,i)=>i);
    for(let i=deck.length-1;i>0;i--) {
      const j=Math.floor(Math.random()*(i+1));
      [deck[i],deck[j]]=[deck[j],deck[i]];
    }
  }
  return person(deck.pop());
}
function roundedPart(group,mat,x,y,z,w,h,d) {
  const mesh=new T.Mesh(sphere,mat);
  mesh.position.set(x,y,z);
  mesh.scale.set(w/2,h/2,d/2);
  group.add(mesh);
  return mesh;
}
function mergeAvatar(avatar) {
  avatar.updateMatrixWorld(true);
  const byMaterial=new Map();
  avatar.traverse(mesh=>{
    if(!mesh.geometry) return;
    if(!byMaterial.has(mesh.material)) byMaterial.set(mesh.material,[]);
    byMaterial.get(mesh.material).push(mesh.geometry.clone().applyMatrix4(mesh.matrixWorld));
  });
  avatar.clear();
  for(const [mat,parts] of byMaterial) {
    const geometry=mergeGeometries(parts);
    for(const part of parts) part.dispose();
    if(geometry) avatar.add(new T.Mesh(geometry,mat));
  }
  return avatar;
}
function drawKid(piece,target,previous) {
  const group=mergeAvatar(makeKid(piece,target.partner?'laughing':'neutral'));
  group.position.set(target.x,target.base,target.z);
  group.rotation.y=(target.turn??0)*Math.PI/2;
  if(previous) {
    clear(previous.group);
    kids.remove(previous.group);
  }
  kids.add(group);
  const {x,z,base,level,support,turn}=target;
  return {...piece,x,z,base,level,support,turn,group,parts:solidParts(target,piece)};
}
function reaction(piece,expression) {
  clear(piece.group);
  kids.remove(piece.group);
  piece.group=mergeAvatar(makeKid(piece,expression));
  piece.group.position.set(piece.x,piece.base,piece.z);
  piece.group.rotation.y=(piece.turn??0)*Math.PI/2;
  kids.add(piece.group);
}
const ghostMaterials=new Map();
let hovered=null;
function refreshCarry() {
  carry.clear();
  const preview=makeKid(current());
  preview.traverse(mesh=>{
    if(!mesh.material) return;
    if(!ghostMaterials.has(mesh.material)) {
      const mat=mesh.material.clone();
      Object.assign(mat,{transparent:true,opacity:.42,depthWrite:false});
      ghostMaterials.set(mesh.material,mat);
    }
    mesh.material=ghostMaterials.get(mesh.material);
    mesh.renderOrder=6;
  });
  carry.add(preview);
}
function groundPoint(x,y) {
  pointerRay(x,y);
  carryPlane.constant=-root.position.y;
  const point=ray.ray.intersectPlane(carryPlane,v());
  if(!point) return null;
  root.worldToLocal(point);
  return Math.abs(point.x)<7 && point.z>=-.35 && point.z<=displayDepth+1 ? point : null;
}
function pointerAim(x,y) {
  const point=groundPoint(x,y);
  const childUnderPointer=pickedKid();
  if(childUnderPointer && targetAt(childUnderPointer.x,childUnderPointer.z,current()).support) {
    return v(childUnderPointer.x,0,childUnderPointer.z);
  }
  return point;
}
let suggestedTarget=null;
const partnerRing=new T.Mesh(new T.RingGeometry(.22,.242,32).rotateX(-Math.PI/2),
  new T.MeshBasicMaterial({color:0x8bdcff,depthTest:false,transparent:true,opacity:.82,side:T.DoubleSide}));
partnerRing.renderOrder=10;
partnerRing.visible=false;
root.add(partnerRing);
function comboHint(target) {
  const partner=target?.partner;
  const text=!partner?'':target.support
    ? (target.level===3?'Three-child stack':'Two-child stack')+' · on '+partner.nickname+'’s back'
    : 'Playgroup · tuck beside '+partner.nickname;
  for(const id of ['comboHint','xrComboHint']) {
    $(id).textContent=text;
    $(id).hidden=!text;
  }
  partnerRing.visible=Boolean(partner && !driver && !tally && !auto);
  if(partnerRing.visible) partnerRing.position.set(partner.x,.021,partner.z);
}
function findCombo(piece) {
  for(const partner of parked) {
    const stack=targetAt(partner.x,partner.z,piece);
    if(stack.support) return stack;
  }
  for(const partner of parked) {
    if(!partner.pose || partner.level!==1) continue;
    for(const distance of [.16,.23,.31,.40,.49]) {
      for(let i=0;i<8;i++) {
        const angle=i*Math.PI/4;
        const target=targetAt(partner.x+Math.sin(angle)*distance,partner.z+Math.cos(angle)*distance,piece);
        if(target.partner && candidate(target,piece)) return target;
      }
    }
  }
  return null;
}
function previewCombo() {
  if(auto || tally || driver || !root.visible) return;
  const piece=current();
  if(suggestedTarget) {
    const target=suggestedTarget;
    suggestedTarget=null;
    if(candidate(target,piece)) {
      commitPlacement(target,piece);
      aim(null);
      return;
    }
  }
  if(!parked.length) {
    say('Place a child first. Try one lying down close to the hood.');
    return;
  }
  if(!piece.pose) {
    say('Change from standing to a play pose. Try lying down or sitting.');
    return;
  }
  suggestedTarget=findCombo(piece);
  if(!suggestedTarget) {
    say('No combo fits this pose. Try a different pose or a shorter child.');
    return;
  }
  aim(null);
  refreshComboControls();
  say('Blue ring marks the partner. Select Place combo to confirm.');
}
function refreshComboControls() {
  for(const button of document.querySelectorAll('[data-combo]')) {
    button.disabled=Boolean(auto || tally || driver || !root.visible);
    button.textContent=suggestedTarget?'Place combo':'Find combo';
    button.setAttribute('aria-pressed',String(Boolean(suggestedTarget)));
  }
}

function aim(point) {
  hovered=point;
  carry.visible=Boolean((point || suggestedTarget) && !auto && !tally && !driver && root.visible);
  landing.visible=carry.visible;
  if(!carry.visible) {
    comboHint(null);
    showVisibility();
    return;
  }
  const piece=current();
  const target=suggestedTarget??targetAt(point.x,point.z,piece);
  carry.position.set(target.x,target.base,target.z);
  carry.rotation.y=(target.turn??0)*Math.PI/2;
  landing.position.set(target.x,.017,target.z);
  const hidden=fits(target,piece);
  const valid=hidden && free(target,piece);
  comboHint(valid?target:null);
  landing.material.color.set(valid?0xc9f6ba:0xff827f);
  showVisibility(carry,valid,!hidden);
}
function cyclePose() {
  if(tally || auto) return;
  suggestedTarget=null;
  pose=(pose+1)%poses.length;
  refreshCarry();
  aim(hovered);
  refresh();
}
function toggleKid(piece) {
  if(auto) return;
  if(tally) return;
  if(piece.support || parked.some(other=>other.support===piece)) {
    say('This child is holding their pose for the stack.');
    return;
  }
  const next=child(piece,(piece.pose+1)%poses.length);
  const [width,depth]=footprint(next,piece.turn);
  if(!free(piece,next,piece) || piece.z<depth || Math.abs(piece.x)+width>sizes.width/2) {
    say('This child needs more room to change pose.');
    return;
  }
  const replacement=drawKid(next,piece,piece);
  parked[parked.indexOf(piece)]=replacement;
  say(replacement.nickname+' · '+replacement.poseLabel+(fits(replacement,replacement)?' · hidden':' · visible'));
  refresh();
}
function pickedKid() {
  const picked=ray.intersectObjects(kids.children,true)[0]?.object;
  if(!picked) return null;
  return parked.find(piece=>piece.group.getObjectById(picked.id));
}

function nearestSpace(piece=current(),rotate=false) {
  for(const floorPiece of parked) {
    const stack=targetAt(floorPiece.x,floorPiece.z,piece);
    if(stack.support && candidate(stack,piece)) return stack;
  }
  let best=null;
  for(const turn of rotate?[0,1,2,3]:[0]) {
    const [width,depth]=footprint(piece,turn);
    search: for(let z=depth+.002;z<displayDepth;z+=searchStep) {
      if(piece.height>forwardCeiling(z+depth)) break;
      for(let x=-sizes.width/2+width+.002;x<sizes.width/2-width;x+=searchStep) {
        const target=flatTarget(x,z,turn);
        if(candidate(target,piece)) {
          if(!best || z<best.z) best=target;
          break search;
        }
      }
    }
  }
  if(best) return best;
  return null;
}

function introduction(piece) {
  const n=piece.nickname,age=piece.age;
  const lines=['I’m '+n+'. I’m '+age+' years old.',n+', age '+age+'.',
    'My name is '+n+', and I’m '+age+'.','I’m '+age+' years old. My name is '+n+'.'];
  return lines[piece.line??0];
}
function updateSpeech() {
  const show=!auto && !tally && !driver && root.visible && (mode==='3d' || marks.length===2);
  const bubble=$('speech');
  bubble.hidden=!show || mode==='xr';
  $('xrSpeech').hidden=!show || mode!=='xr';
  if(bubble.hidden) return;
  let left=50,top=26;
  if(carry.visible) {
    const p=root.localToWorld(v(carry.position.x,carry.position.y+current().height+.10,carry.position.z)).project(camera);
    if(p.z>=-1 && p.z<=1) {
      left=Math.max(18,Math.min(82,50*(p.x+1)));
      top=Math.max(17,Math.min(92,50*(1-p.y)));
    }
  }
  bubble.style.left=left+'%';
  bubble.style.top=top+'%';
  bubble.classList.toggle('aiming',carry.visible);
}

let auto=null;
let demoFramed=false;
function startAuto() {
  if(!root.visible || driver || (mode!=='3d' && marks.length<2)) return;
  if(auto) {
    auto=null;
    refresh();
    say('Auto-fill stopped. You can keep placing children.');
    return;
  }
  tally=false;
  auto={time:0};
  aim(null);
  refresh();
  say('Filling the wedge with compact poses. Tap Stop to take over.');
}
function tickAuto(time) {
  if(!auto || time<auto.time) return;
  auto.time=time+55;
  for(let i=0;i<2;i++) {
    const personToPlace=person(0,true);
    const options=[2,3,1,0].map(index=>child(personToPlace,index));
    let best=null;
    for(const piece of options) {
      const trial=nearestSpace(piece,true);
      if(!trial) continue;
      const [width,depth]=footprint(piece,trial.turn);
      const cost=(trial.support?-.4:0)+width*depth+trial.z*.035+piece.height*.025;
      if(!best || cost<best.cost) best={piece,trial,cost};
    }
    if(!best) {
      auto=null;
      if(parked.length) {
        demoFramed=true;
        setView();
        finish();
      }
      else refresh();
      say(parked.length?'Auto-fill placed '+parked.length+' children. Look from the driver’s seat to see what disappears.':
        'The demo found no space for the smallest child in this setup.');
      return;
    }
    const {piece,trial}=best;
    parked.push(drawKid(piece,trial));
    if(trial.partner) reaction(trial.partner,trial.support?'worried':'laughing');
  }
  refresh();
}

function hiddenKids() {
  return parked.filter(piece=>fits(piece,piece));
}
function say(message) {
  $('status').textContent = message;
  $('xrStatus').textContent = message;
}
function refresh() {
  const piece=current();
  refreshComboControls();
  visiblePlaced=parked.filter(piece=>!fits(piece,piece));
  const count=parked.length-visiblePlaced.length;
  for(const id of ['score','xrScore']) $(id).value=count;
  for(const id of ['next','xrNext']) $(id).textContent=piece.poseLabel;
  for(const id of ['speech','xrSpeech']) $(id).textContent=introduction(piece);
  const unplaced=mode!=='3d' && marks.length<2;
  for(const button of document.querySelectorAll('[data-auto]')) {
    button.disabled=unplaced || driver;
    button.textContent=auto?'Stop auto-fill':'Auto-fill wedge';
  }
  for(const button of document.querySelectorAll('[data-pack]')) button.disabled=unplaced || tally || driver || Boolean(auto);
  for(const button of document.querySelectorAll('[data-finish]')) button.disabled=!parked.length || tally || Boolean(auto);
  for(const button of document.querySelectorAll('[data-stance],[data-skip]')) button.disabled=tally || Boolean(auto);
  for(const id of ['tally','xrTally']) $(id).hidden=!tally;
  board.visible=!driver;
  if(driver || tally || unplaced) aim(null);
  else if(carry.visible) aim(hovered);
  else showVisibility();
}
function resetGame() {
  auto=null;
  suggestedTarget=null;
  demoFramed=false;
  visiblePlaced=[];
  parked=[];
  clear(kids);
  deck=[];
  nextPerson=person(0);
  deck=deck.filter(type=>type!==0);
  pose=0;
  tally=false;
  refreshCarry();
  aim(null);
  refresh();
  if(mode==='3d') {
    setView();
    say('Aim the ghost, then click or tap to place. Press R or right-click to change pose.');
  }
  else if(marks.length===2) say('Place the next child inside the wedge.');
}
function advance() {
  suggestedTarget=null;
  nextPerson=refill();
  refreshCarry();
  refresh();
  aim(hovered);
}
function place(x,z) {
  if(auto || tally || driver || (mode!=='3d' && marks.length<2)) return;
  const piece=current();
  const target=targetAt(x,z,piece);
  if(!candidate(target,piece)) {
    say(free(target,piece)?'This pose is visible here. Try a lower pose or move closer.':'Choose an open spot or aim a sitting or lying child over a lying child.');
    return;
  }
  commitPlacement(target,piece);
}
function commitPlacement(target,piece) {
  suggestedTarget=null;
  const placed=drawKid(piece,target);
  parked.push(placed);
  if(target.partner) reaction(target.partner,target.support?'worried':'laughing');
  advance();
  say(target.level===3?'Triple stack. All three are hidden.':target.level===2?
    'Two hidden in one spot. Try two lying down with a sitter on top.':target.partner?
      'Playgroup combo. '+piece.nickname+' made room beside '+target.partner.nickname+'.':'Hidden. Click a placed child to change pose.');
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
for(const button of document.querySelectorAll('[data-auto]')) button.onclick=startAuto;
for(const button of document.querySelectorAll('[data-combo]')) button.onclick=previewCombo;
for(const button of document.querySelectorAll('[data-stance]')) button.onclick=cyclePose;
window.addEventListener('keydown',event=>{
  if(!event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey && event.key.toLowerCase()==='r' &&
    !event.target.closest('input, select, textarea, [contenteditable]')) cyclePose();
});
for(const button of document.querySelectorAll('[data-skip]')) button.onclick=()=>{
  advance();
  say('Next child ready.');
};
for(const button of document.querySelectorAll('[data-finish]')) button.onclick=finish;
for(const button of document.querySelectorAll('[data-reset]')) button.onclick=resetGame;
document.querySelector('[data-pack]').onclick=()=>{
  const target=nearestSpace();
  if(target) place(target.x,target.z);
  else say('This child has no open space in that posture. Try a lower pose or choose the next child.');
};

function setView() {
  if (mode !== '3d') return;
  if(driver) {
    camera.position.copy(eye());
    camera.lookAt(sizes.offset,sizes.hood*.76,5);
  } else {
    const span=demoFramed?Math.max(2,...parked.map(piece=>piece.z+piece.depth)):0;
    const focusZ=demoFramed?(span-inch(profile.length))/2:.35;
    const distance=Math.max(6.5,demoFramed?(span+inch(profile.length))*.85:0)*Math.max(1,.85/camera.aspect);
    camera.position.set(distance*Math.sin(azimuth)*Math.cos(altitude),distance*Math.sin(altitude),
      focusZ+distance*Math.cos(azimuth)*Math.cos(altitude));
    camera.lookAt(0,.42,focusZ);
  }
  syncView();
  camera.updateMatrixWorld();
}
function syncView() {
  model.visible=neighborhood.visible=mode==='3d';
  driverAvatar.visible=mode==='3d' && !driver;
  glass.visible=!driver;
  $('driver').setAttribute('aria-pressed',String(driver));
}
$('driver').onclick = () => {
  driver = !driver;
  if(driver) auto=null;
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
canvas.oncontextmenu=e=>{
  e.preventDefault();
  cyclePose();
  aim(pointerAim(e.clientX,e.clientY));
};
canvas.onpointerdown=e=>{
  if(!e.isPrimary || e.button!==0) return;
  suggestedTarget=null;
  refreshComboControls();
  pointerRay(e.clientX,e.clientY);
  const piece=marks.length===2 || mode==='3d' ? pickedKid() : null;
  const grip=groundPoint(e.clientX,e.clientY);
  drag={x:e.clientX,y:e.clientY,id:e.pointerId,azimuth,altitude,piece,
    orbit:mode==='3d' && !driver && (e.shiftKey ||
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
  } else aim(pointerAim(e.clientX,e.clientY));
};
canvas.onpointerup=e=>{
  if(!drag || e.pointerId!==drag.id) return;
  const gesture=drag;
  drag=null;
  const tap=Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)<8;
  if(mode==='camera' && marks.length<2) {
    if(tap) markCamera(e.clientX,e.clientY);
  } else if(tap && gesture.piece && !gesture.orbit) {
    const support=gesture.piece;
    if(targetAt(support.x,support.z,current()).support) place(support.x,support.z);
    else toggleKid(support);
  } else if(!gesture.orbit && !driver && !gesture.piece) {
    const grip=groundPoint(e.clientX,e.clientY);
    if(grip) place(grip.x,grip.z);
  }
  aim(e.pointerType==='mouse'?pointerAim(e.clientX,e.clientY):null);
};
canvas.onpointercancel=()=>{drag=null;aim(null);};
canvas.onpointerleave=()=>{if(!drag) aim(null);};

function restartAlignment() {
  marks = [];
  root.visible = false;
  suggestedTarget=null;
  refreshComboControls();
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
  suggestedTarget=null;
  auto=null;
  aim(null);
  root.position.set(0,0,0);
  root.rotation.set(0,0,0);
  root.scale.setScalar(1);
  root.visible = true;
  driver = false;
  syncView();
  $('driver').disabled = mode!=='3d';
  $('placement').hidden = true;
  $('cross').hidden = true;
  $('scan').hidden = $('align').hidden = mode!=='camera';
  $('camera').textContent = mode==='camera'?'Stop camera':'Use camera';
  $('mode').textContent = { '3d':'3D demo · playable without a camera',camera:'Camera overlay · keep the phone still after aligning',xr:'Ground-tracked AR · dimensions in real-world units' }[mode];
  scene.background=mode==='3d'?sky:null;
  scene.fog=mode==='3d'?neighborhoodFog:null;
  if(mode==='3d') {
    marks = [];
    setView();
    refresh();
    say('Aim the ghost to place. R or right-click changes pose. Drag outside the wedge to orbit.');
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
  if(piece) {
    if(targetAt(piece.x,piece.z,current()).support) place(piece.x,piece.z);
    else toggleKid(piece);
  } else {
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
      if(point) {
        const headset=renderer.xr.getCamera().getWorldPosition(v());
        ray.set(headset,hit.clone().sub(headset).normalize());
        const support=pickedKid();
        if(support && targetAt(support.x,support.z,current()).support) point.set(support.x,0,support.z);
      }
      aim(point && point.z>=-.35 && point.z<=displayDepth+1 ? point : null);
    }
  }
  tickAuto(time);
  camera.updateMatrixWorld();
  updateSpeech();
  renderer.render(scene,camera);
});