import * as T from 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js';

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
  ['Toddler',0xba68c8,.75,2.8,1.2,1.8], ['Preschooler',0xfd668b,.8,3.3,1.4,2],
  ['First grader',0x819bff,.9,3.8,1.6,2.2], ['Second grader',0x61dcfa,.95,4.2,1.7,2.3]
];
const cell = .25;
const probe = inch(29);
const sizes = {};
let parked = [], tiles = [], sequence = [], seated = false, tally = false, driver = false;
let azimuth = .66, altitude = .42, mode = '3d', stream, marks = [], session, hitSource, hit;
let groundY = 0, calibration = 0;

const scene = new T.Scene();
const root = new T.Group();
const model = new T.Group();
const board = new T.Group();
const kids = new T.Group();
root.add(model,board,kids);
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
  $('status').textContent = 'This browser could not start 3D. You can still play the original game.';
  throw new Error('WebGL unavailable');
}
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local');
screen.prepend(renderer.domElement);
screen.prepend($('video'));
const ray = new T.Raycaster();
const plane = new T.Plane(v(0,1,0),0);
const material = (color, options={}) => new T.MeshStandardMaterial({color,side:T.DoubleSide,...options});
const paint = material(0x54748e);
const glass = material(0x36596e,{transparent:true,opacity:.62,depthWrite:false});
const headlamp=material(0xe9f7ff);
const tailLamp=material(0xeb3839);
const alloy=material(0x9aa6ac);
const rubber = material(0x172027);
const tileSurface = material(0xd5fd69,{transparent:true,opacity:.56,depthWrite:false});
const tileGeometry = new T.BoxGeometry(cell-.018,.009,cell-.018);
const headGeometry = new T.SphereGeometry(1,12,8);
const reticle = new T.Mesh(new T.RingGeometry(.08,.1,24).rotateX(-Math.PI/2),
  new T.MeshBasicMaterial({color:0xd5fd69,side:T.DoubleSide}));
reticle.visible = false;
scene.add(reticle);

function box(group,w,h,d,x,y,z,mat) {
  const mesh = new T.Mesh(new T.BoxGeometry(w,h,d),mat);
  mesh.position.set(x,y,z);
  group.add(mesh);
  return mesh;
}
function clear(group) {
  group.traverse(mesh => {
    if (mesh.geometry && mesh.geometry !== tileGeometry && mesh.geometry !== headGeometry) mesh.geometry.dispose();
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
function candidate(x,z,piece) {
  return z >= piece.radius && fullyHidden(x,z,piece) &&
    parked.every(p => Math.hypot(x-p.x,z-p.z) >= piece.radius+p.radius);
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
  const values=[hoodWidth,hoodFront,hoodRear,hoodLength,eyeHeight,eyeSetback,-eyeOffset].map(value=>value/12);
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
      const x=sign*(bodyWidth/2-width/2);
      const y=diameter/2;
      const z=-inch(axle);
      const tire=new T.Mesh(new T.CylinderGeometry(y,y,width,24).rotateZ(Math.PI/2),rubber);
      const hub=new T.Mesh(new T.CylinderGeometry(y*.63,y*.63,width+.008,16).rotateZ(Math.PI/2),alloy);
      tire.position.set(x,y,z);
      hub.position.copy(tire.position);
      model.add(tire,hub);
    }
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

function rebuild(reset, realign = true) {
  clear(model);
  clear(board);
  tiles = [];
  buildVehicle();
  const depth = 9;
  for (let z=cell/2; z<depth; z+=cell) {
    for (let x=-3; x<=3; x+=cell) {
      if (!hidden(v(x,ft(1.8),z))) continue;
      const tile = new T.Mesh(tileGeometry,tileSurface);
      tile.position.set(x,.006,z);
      board.add(tile);
      tiles.push({x,z});
    }
  }
  const distance=blindDistance(probe);
  $('distance').textContent=distance===Infinity
    ? 'In this setup a 29 in target stays hidden beyond the 29.5 ft board.'
    : 'Modeled blind zone for a 29 in target directly ahead · '+(distance/.3048).toFixed(1)+' ft';
  if(reset) resetGame();
  if (mode === 'camera' && marks.length === 2) alignCamera();
  if (mode === 'xr' && session && reset && realign) restartAlignment();
}
function current() {
  const [name,color,w,h,sw,sh] = types[sequence[0]];
  return {name,color,radius:ft(seated?sw:w)/2,height:ft(seated?sh:h),seated};
}
function drawKid(piece,x,z) {
  const group = new T.Group();
  const {radius:r,height:h,color} = piece;
  const mat = material(color);
  box(group,r*1.4,h*.51,r*1.25,0,h*.39,0,mat);
  const head = new T.Mesh(headGeometry,mat);
  head.scale.set(r*.76,h*.17,r*.7);
  head.position.y = h*.83;
  group.add(head);
  for (const sign of [-1,1]) {
    box(group,r*.52,h*.28,r*.64,sign*r*.42,h*.14,piece.seated?r*.45:0,mat);
  }
  group.position.set(x,0,z);
  kids.add(group);
  parked.push({...piece,x,z,mat});
}
function options(piece) { return tiles.filter(({x,z}) => candidate(x,z,piece)); }
function say(message) {
  $('status').textContent = message;
  $('xrStatus').textContent = message;
}
function refresh() {
  const piece = current();
  for(const id of ['score','xrScore']) $(id).value = parked.length;
  for(const id of ['next','xrNext']) $(id).textContent = piece.name+' · '+(seated?'seated':'standing');
  const unplaced = mode !== '3d' && marks.length < 2;
  for (const button of document.querySelectorAll('[data-pack]')) button.disabled = unplaced || tally;
  for (const button of document.querySelectorAll('[data-finish]')) button.disabled = !parked.length || tally;
  for (const button of document.querySelectorAll('[data-stance]')) button.disabled = tally;
  for (const id of ['tally','xrTally']) $(id).hidden = !tally;
  board.visible = !driver;
}
function resetGame() {
  parked.forEach(piece => piece.mat.dispose());
  parked = [];
  clear(kids);
  sequence = [0,...Array.from({length:3},()=>Math.floor(Math.random()*types.length))];
  seated = false;
  tally = false;
  refresh();
  if(mode==='3d') say('Tap the yellow zone to hide the next kid. Drag to look around.');
  else if(marks.length===2) say('Aim at the yellow zone to hide the next kid.');
}
function place(x,z) {
  if (tally || (mode !== '3d' && marks.length < 2)) return;
  const piece = current();
  const target = options(piece).reduce((best,p) =>
    !best || Math.hypot(p.x-x,p.z-z)<Math.hypot(best.x-x,best.z-z)?p:best,null);
  if (!target) {
    seated = !seated;
    const otherFits = options(current()).length;
    seated = !seated;
    say(otherFits ? 'No room in this stance. Try switching stance.' : 'The next kid won’t fit. Show your tally or reset.');
    return;
  }
  if (Math.hypot(target.x-x,target.z-z) > cell*.74) {
    say('That spot is occupied or visible to the driver. Try an open spot.');
    return;
  }
  drawKid(piece,target.x,target.z);
  sequence.shift();
  sequence.push(Math.floor(Math.random()*types.length));
  refresh();
  say('Hidden! Keep packing the blind zone.');
}
function finish() {
  if(!parked.length || tally) return;
  tally = true;
  const counts = new Map();
  for (const {name,seated} of parked) {
    const label = name.toLowerCase()+(seated?' seated':' standing');
    counts.set(label,(counts.get(label)||0)+1);
  }
  for(const id of ['tally','xrTally']) $(id).textContent = 'You hid '+parked.length+
    (parked.length===1?' kid. ':' kids. ')+[...counts].map(([name,n])=>n+' '+name+(n===1?'':'s')).join(' · ');
  say('All of them were right in front of the hood.');
  refresh();
}
for (const button of document.querySelectorAll('[data-stance]')) button.onclick = () => {
  seated = !seated;
  refresh();
};
for(const button of document.querySelectorAll('[data-finish]')) button.onclick = finish;
for(const button of document.querySelectorAll('[data-reset]')) button.onclick = resetGame;
document.querySelector('[data-pack]').onclick = () => {
  const p = options(current())[0];
  if (p) place(p.x,p.z);
  else place(0,0);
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
function pick(x,y) {
  const point = pointerRay(x,y).intersectPlane(plane,v());
  if(point) {
    root.worldToLocal(point);
    place(point.x,point.z);
  }
}
let drag;
renderer.domElement.onpointerdown = e => {
  drag = {x:e.clientX,y:e.clientY,azimuth,altitude};
  renderer.domElement.setPointerCapture(e.pointerId);
};
renderer.domElement.onpointermove = e => {
  if(!drag || mode!=='3d' || driver) return;
  azimuth = drag.azimuth-(e.clientX-drag.x)*.009;
  altitude = T.MathUtils.clamp(drag.altitude+(e.clientY-drag.y)*.008,.14,1.48);
  setView();
};
renderer.domElement.onpointerup = e => {
  if(!drag) return;
  if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7) {
    if(mode==='camera' && marks.length<2) markCamera(e.clientX,e.clientY);
    else if (!driver) pick(e.clientX,e.clientY);
  }
  drag = null;
};
renderer.domElement.onpointercancel = () => { drag = null; };

function restartAlignment() {
  marks = [];
  root.visible = false;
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
  plane.constant = 0;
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
  $('mode').textContent = { '3d':'3D demo · playable without a camera',camera:'Camera overlay · keep the phone still after aligning',xr:'Ground-tracked AR' }[mode];
  scene.background = mode==='3d'?new T.Color(0x222d36):null;
  if(mode==='3d') {
    marks = [];
    setView();
    refresh();
    say('Tap the yellow zone to hide the next kid. Drag to look around.');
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
    say('Tap the yellow zone to hide the next kid. Realign if you move the phone.');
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
  plane.constant = -root.position.y;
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
    $('xrTap').textContent = 'Hide next kid';
    say('Aim at the yellow zone and tap Hide next kid.');
    refresh();
    return;
  }
  if(Math.abs(hit.y-groundY)>.18) {
    say('Aim at the pavement in the yellow zone.');
    return;
  }
  const point=root.worldToLocal(hit.clone());
  place(point.x,point.z);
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
  }
  renderer.render(scene,camera);
});