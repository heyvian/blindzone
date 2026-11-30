import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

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
const eyeAdjustment={easy:-2.5,medium:0,hard:2.5};
let baselineEye=0;
let parked = [], nextPerson, deck = [], pose = 0, tally = false, driver = false;
let azimuth = .66, altitude = .42, mode = '3d', stream, marks = [], session, hitSource, hit;
let groundY = 0, calibration = 0;

const scene = new T.Scene();
const root = new T.Group();
const model = new T.Group();
const driverAvatar=new T.Group();
let cabinView=false;
const board = new T.Group();
const kids = new T.Group();
const carry=new T.Group();
const floor=new T.Mesh(new T.PlaneGeometry(70,70),new T.MeshStandardMaterial({color:0x2d3942,roughness:1}));
floor.rotation.x=-Math.PI/2;
floor.position.y=-.016;
scene.add(floor);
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
const wedgeSurface=new T.MeshBasicMaterial({color:0xe8f46d,transparent:true,opacity:.20,depthWrite:false,side:T.DoubleSide});
const wedgeEdge=new T.LineBasicMaterial({color:0xebfb8a,transparent:true,opacity:.51,depthWrite:false});
const sphere=new T.SphereGeometry(1,16,12);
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

function fits(target,piece) {
  const {x,z,base}=target;
  const height=base+piece.height;
  return [-piece.radius,piece.radius].every(dx=>[-piece.depth,piece.depth].every(dz=>
    inForwardStrip(x+dx,z+dz,0,height) && hidden(v(x+dx,height,z+dz))));
}
function overlaps(a,b) {
  return Math.abs(a.x-b.x)<a.radius+b.radius && Math.abs(a.z-b.z)<a.depth+b.depth;
}
function targetAt(x,z,piece) {
  const support=parked.filter(p=>Math.abs(p.x-x)<=p.radius && Math.abs(p.z-z)<=p.depth &&
    p.pose===3 && !parked.some(child=>child.support===p)).sort((a,b)=>b.base-a.base)[0];
  if(support && support.level<3 && (piece.pose===2 || (piece.pose===3 && support.level===1))) {
    return {x:support.x,z:support.z,base:support.base+support.supportHeight,level:support.level+1,support};
  }
  return {x,z,base:0,level:1,support:null};
}
function free(target,piece,ignore) {
  const lower=new Set();
  for(let support=target.support;support;support=support.support) lower.add(support);
  return parked.every(other=>other===ignore || lower.has(other) ||
    target.base>=other.base+other.height-.001 || target.base+piece.height<=other.base+.001 ||
    !overlaps({...piece,...target},other));
}
function candidate(target,piece,ignore) {
  return fits(target,piece) && free(target,piece,ignore);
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
  const high=large?.92:.89;
  const low=large?.55:taper?.38:.67;
  const upper=large?.298:taper?.284:.285;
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
    const barCount={chevrolet:2,shield:4,ford:2,mesh:2,gmc:3,honda:2,camry:2,hex:3,cascade:4}[kind];
    for(let i=1;i<=barCount;i++) {
      const section=i/(barCount+1);
      const width=(lower+(upper-lower)*section)*1.83*w;
      box(model,width,kind==='ford'?.057:kind==='honda'?.035:.016,.012,0,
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
  paint.color.set(profile.color);
  hoodFaces=[];
  sections([[0,hoodWidth,sill,h],[l*.18,hoodWidth,sill,h+(r-h)*.18],
    [l,hoodWidth,sill,r]],paint,true);
  const tailTop=sedan?inch(37):pickup?inch(53):belt;
  if(pickup) {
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
  sections([[cabinStart+.002,bodyWidth*.88,belt,belt+.045],
    [roofStart,bodyWidth*.86*roofWidth,belt,bodyHeight-.055],
    [roofEnd,bodyWidth*.86*roofWidth,belt,bodyHeight-.055],
    [cabinEnd,bodyWidth*.86,belt,belt+.045]],glass).userData.cabinShell=true;
  sections([[roofStart,bodyWidth*.85*roofWidth,bodyHeight-.065,bodyHeight],
    [roofEnd,bodyWidth*.85*roofWidth,bodyHeight-.065,bodyHeight]],paint).userData.cabinShell=true;
  nose(style,hoodWidth,h,sill);
  rear(style,bodyWidth,tailTop,belt,bodyHeight,length,sill);
  for(const sign of [-1,1]) {
    if(style.rails) {
      const railLength=(roofEnd-roofStart)*.88;
      box(model,.042,.027,railLength,sign*bodyWidth*.346,bodyHeight-.008,-(roofStart+roofEnd)/2,bumperTrim).userData.cabinShell=true;
    }
    const shoulderDepth=Math.max(.16,length-l-.20);
    box(model,.018,.027,shoulderDepth,sign*(bodyWidth*.474),belt*style.shoulder,-l-shoulderDepth/2,brightTrim);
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

  const faceZ=origin.z-.075;
  roundedPart(driverAvatar,driverClothes,origin.x,origin.y-.362,origin.z-.082,.42,.53,.263);
  roundedPart(driverAvatar,skins[2],origin.x,origin.y-.161,faceZ,.10,.162,.101);
  roundedPart(driverAvatar,skins[2],origin.x,origin.y-.026,faceZ,.172,.226,.184);
  roundedPart(driverAvatar,hairs[2],origin.x,origin.y+.057,faceZ-.020,.175,.115,.183);
  roundedPart(driverAvatar,skins[2],origin.x,origin.y-.030,origin.z+.015,.035,.057,.039);
  for(const sign of [-1,1]) {
    roundedPart(driverAvatar,ink,origin.x+sign*.034,origin.y,origin.z,.020,.012,.010);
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

const poses=['standing','bending','sitting','lying down'];
// Angles are measured from vertical, with positive z pointing toward the toy.
const jointAngles=[
  {back:0,thigh:178,shin:182,upper:173,fore:168},
  {back:72,thigh:166,shin:190,upper:153,fore:133},
  {back:7,thigh:86,shin:161,upper:159,fore:102},
  {back:90,thigh:270,shin:268,upper:125,fore:66}
];
function child(person,pose) {
  const {name,standing,width}=types[person.type];
  const tall=ft(standing), w=ft(width);
  const config=jointAngles[pose];
  const components=[];
  const extend=(a,length,angle)=>{
    const rad=angle*Math.PI/180;
    return v(a.x,a.y+Math.cos(rad)*length,a.z+Math.sin(rad)*length);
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
  const head=extend(neck,headRadius*.75,pose===1?43:pose===3?61:0);
  const feet=[];
  limb(shirt,hip,shoulder,w*.36,w*.235);
  orb(pants,hip,w*.285,tall*.051,w*.20);
  limb(skin,shoulder,head,headRadius*.34,headRadius*.36);
  orb(skin,head,headRadius*.83,headRadius,headRadius*.83);
  orb(hair,v(0,head.y+headRadius*.51,head.z-headRadius*.14),headRadius*.88,headRadius*.54,headRadius*.85);
  if(person.hairStyle===3) orb(hair,v(0,head.y+headRadius*.71,head.z-headRadius*.55),headRadius*.42,headRadius*.36,headRadius*.45);
  const wristZ=[];
  for(const side of [-1,1]) {
    const thigh=v(side*w*.145,hip.y,hip.z);
    const knee=extend(thigh,tall*.208,config.thigh);
    const ankle=extend(knee,tall*.206,config.shin);
    limb(pants,thigh,knee,w*.132,w*.142);
    limb(person.shorts?skin:denim,knee,ankle,w*.098,w*.098);
    feet.push(v(ankle.x,ankle.y-tall*.023,ankle.z+(pose===3?-.031:tall*.035)));
    const socket=v(side*w*.31,shoulder.y,shoulder.z);
    const elbow=extend(socket,tall*.151,config.upper);
    const wrist=extend(elbow,tall*.137,config.fore);
    limb(shirt,socket,socket.clone().lerp(elbow,.44),w*.118,w*.12);
    limb(skin,socket.clone().lerp(elbow,.43),elbow,w*.086,w*.086);
    limb(skin,elbow,wrist,w*.079,w*.078);
    orb(skin,wrist,w*.078,tall*.024,w*.078);
    wristZ.push(wrist.z);
    orb(skin,v(side*headRadius*.82,head.y,head.z),headRadius*.16,headRadius*.23,headRadius*.15);
    orb(ink,v(side*headRadius*.31,head.y+headRadius*.06,head.z+headRadius*.77),headRadius*.082,headRadius*.093,headRadius*.036);
    if(person.hairStyle===1 || person.hairStyle===2) {
      orb(hair,v(side*headRadius*.77,head.y+headRadius*.14,head.z-headRadius*.27),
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
  return {...person,name,pose,height:(top-bottom)*scale,depth:(far-near)*scale/2,
    radius:Math.max(...components.map(part=>Math.abs(part.point.x)+part.half.x))*scale,
    supportHeight:(shoulder.y+w*.235-bottom)*scale,head,headRadius,components,bottom,
    center:(near+far)/2,scale,toyZ:(Math.max(...wristZ)+far)/2};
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
  }
  const {head,headRadius:r}=piece;
  for(let i=-2;i<=2;i++) {
    const offset=expression==='laughing'?.035*i*i:expression==='worried'?-.023*i*i:0;
    roundedPart(rig,ink,i*r*.132,head.y-r*.37+offset*r,head.z+r*(.80-.025*Math.abs(i)),
      r*.18,r*(expression==='laughing'?.17:.066),r*.083);
  }
  if(piece.pose===3) {
    const toy=shirts[(piece.shirt+2)%shirts.length];
    roundedPart(rig,toy,0,piece.bottom+.036,piece.toyZ,.10,.052,.114);
    for(const side of [-1,1]) roundedPart(rig,ink,side*.045,piece.bottom+.018,piece.toyZ,.023,.037,.107);
  }
  return group;
}
let previewPiece;
function current() {
  if(previewPiece?.owner!==nextPerson || previewPiece.pose!==pose) {
    previewPiece={...child(nextPerson,pose),owner:nextPerson};
  }
  return previewPiece;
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
function drawKid(piece,target,previous) {
  const group=makeKid(piece,target.support?'laughing':'neutral');
  group.position.set(target.x,target.base,target.z);
  if(previous) kids.remove(previous.group);
  kids.add(group);
  const {x,z,base,level,support}=target;
  return {...piece,x,z,base,level,support,group};
}
function markSupport(piece) {
  kids.remove(piece.group);
  piece.group=makeKid(piece,'worried');
  piece.group.position.set(piece.x,piece.base,piece.z);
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
function aim(point) {
  hovered=point;
  carry.visible=Boolean(point && !tally && !driver && !cabinView && root.visible);
  landing.visible=carry.visible;
  if(!carry.visible) return;
  const piece=current();
  const target=targetAt(point.x,point.z,piece);
  carry.position.set(target.x,target.base,target.z);
  landing.position.set(target.x,.017,target.z);
  landing.material.color.set(candidate(target,piece)?0xd5fd69:0xff967f);
}
function cyclePose() {
  if(tally) return;
  pose=(pose+1)%poses.length;
  refreshCarry();
  aim(hovered);
  refresh();
}
function toggleKid(piece) {
  if(tally) return;
  if(piece.support || parked.some(other=>other.support===piece)) {
    say('This child is holding their pose for the stack.');
    return;
  }
  const next=child(piece,(piece.pose+1)%poses.length);
  if(!free(piece,next,piece) || piece.z<next.depth || Math.abs(piece.x)+next.radius>sizes.width/2) {
    say('This child needs more room to change pose.');
    return;
  }
  const replacement=drawKid(next,piece,piece);
  parked[parked.indexOf(piece)]=replacement;
  say(replacement.name+' · '+poses[replacement.pose]+(fits(replacement,replacement)?' · hidden':' · visible'));
  refresh();
}
function pickedKid() {
  const picked=ray.intersectObjects(kids.children,true)[0]?.object;
  if(!picked) return null;
  return parked.find(piece=>piece.group.getObjectById(picked.id));
}

function nearestSpace() {
  const piece=current();
  for(const floorPiece of parked) {
    const stack=targetAt(floorPiece.x,floorPiece.z,piece);
    if(stack.support && candidate(stack,piece)) return stack;
  }
  for(let z=piece.depth;z<displayDepth;z+=searchStep) {
    for(let x=-3;x<=3;x+=searchStep) {
      const target=targetAt(x,z,piece);
      if(candidate(target,piece)) return target;
    }
  }
  return null;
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
  const count=hiddenKids().length;
  for(const id of ['score','xrScore']) $(id).value=count;
  for(const id of ['next','xrNext']) $(id).textContent=piece.name+' · '+poses[pose];
  const unplaced=mode!=='3d' && marks.length<2;
  for(const button of document.querySelectorAll('[data-pack]')) button.disabled=unplaced || tally || driver || cabinView;
  for(const button of document.querySelectorAll('[data-finish]')) button.disabled=!parked.length || tally;
  for(const button of document.querySelectorAll('[data-stance],[data-skip]')) button.disabled=tally;
  for(const id of ['tally','xrTally']) $(id).hidden=!tally;
  board.visible=!driver && !cabinView;
  if(driver || cabinView || tally || unplaced) aim(null);
}
function resetGame() {
  parked=[];
  kids.clear();
  deck=[];
  nextPerson={...refill(),type:0};
  deck=deck.filter(type=>type!==0);
  pose=0;
  tally=false;
  refreshCarry();
  aim(null);
  refresh();
  if(mode==='3d') say('Aim the ghost, then click or tap to place. Press R or right-click to change pose.');
  else if(marks.length===2) say('Place the next child inside the wedge.');
}
function advance() {
  nextPerson=refill();
  refreshCarry();
  refresh();
  aim(hovered);
}
function place(x,z) {
  if(tally || driver || cabinView || (mode!=='3d' && marks.length<2)) return;
  const piece=current();
  const target=targetAt(x,z,piece);
  if(!candidate(target,piece)) {
    say(free(target,piece)?'This pose is visible here. Try a lower pose or move closer.':'Choose an open spot or aim a sitting or lying child over a lying child.');
    return;
  }
  const placed=drawKid(piece,target);
  parked.push(placed);
  if(target.support) markSupport(target.support);
  advance();
  say(target.level===3?'Triple stack. All three are hidden.':target.level===2?
    'Two hidden in one spot. Try two lying down with a sitter on top.':'Hidden. Click a placed child to change pose.');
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
  } else if(cabinView) {
    camera.position.set(-2.1,3.5,-.45);
    camera.lookAt(0,1.15,-sizes.setback-.38);
  } else {
    const distance = 6.5 * Math.max(1, .85 / camera.aspect);
    camera.position.set(distance*Math.sin(azimuth)*Math.cos(altitude),distance*Math.sin(altitude),distance*Math.cos(azimuth)*Math.cos(altitude));
    camera.lookAt(0,.42,.35);
  }
  syncView();
  camera.updateMatrixWorld();
}
function syncView() {
  model.visible=floor.visible=mode==='3d';
  driverAvatar.visible=mode==='3d' && !driver;
  glass.visible=!driver;
  for(const mesh of model.children) if(mesh.userData.cabinShell) mesh.visible=!cabinView;
  $('cabin').setAttribute('aria-pressed',String(cabinView));
  $('driver').setAttribute('aria-pressed',String(driver));
}
$('cabin').onclick=()=>{
  cabinView=!cabinView;
  driver=false;
  setView();
  refresh();
};
$('driver').onclick = () => {
  driver = !driver;
  cabinView=false;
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
  if(!e.isPrimary || e.button!==0 || cabinView) return;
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
  aim(null);
  root.position.set(0,0,0);
  root.rotation.set(0,0,0);
  root.scale.setScalar(1);
  root.visible = true;
  driver = false;
  cabinView=false;
  syncView();
  $('cabin').disabled=mode!=='3d';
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
  renderer.render(scene,camera);
});