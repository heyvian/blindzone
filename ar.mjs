import * as T from 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js';

const $ = id => document.getElementById(id);
const ft = value => value * .3048;
const v = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
const presets = {
  'Cadillac Escalade': [6.5,4.8,10.17], 'Ford F150': [6.4,4.6,9.58],
  'Ford Explorer': [6.1,4.2,8.42], 'Jeep Renegade': [5.6,3.9,7.08],
  'GMC Terrain': [6,3.8,5.67], 'Honda Odyssey': [6.1,3.6,5.67], 'Toyota Camry': [5.8,2.8,3.25]
};
const fields = [
  ['width','Hood width',2,9], ['hood','Hood height',1,7], ['length','Hood length',1,9],
  ['eyeHeight','Driver eye height',2,10], ['setback','Driver setback',2,12], ['offset','Driver offset',-4,4]
];
const types = [
  ['Toddler',0xba68c8,.75,2.8,1.2,1.8], ['Preschooler',0xfd668b,.8,3.3,1.4,2],
  ['First grader',0x819bff,.9,3.8,1.6,2.2], ['Second grader',0x61dcfa,.95,4.2,1.7,2.3]
];
const cell = .25;
const probe = ft(2);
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
const material = (color, options={}) => new T.MeshStandardMaterial({color,...options});
const paint = material(0x54748e);
const glass = material(0x243c50);
const rubber = material(0x172027);
const stripe = material(0xd5fd69,{roughness:1});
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
function hoodBox() {
  return new T.Box3(v(-sizes.width/2,0,-sizes.length),v(sizes.width/2,sizes.hood,0));
}
function hidden(point) {
  const origin = eye();
  const direction = point.clone().sub(origin);
  const distance = direction.length();
  const hit = new T.Ray(origin,direction.normalize()).intersectBox(hoodBox(),v());
  return hit !== null && hit.distanceTo(origin) < distance;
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
  Object.assign(input,{id:key,type:'number',min,max,step:.01,required:true});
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
  const [width,hood,distance] = presets[name];
  const setback = 7;
  const eyeHeight = hood + setback*(hood-2)/distance;
  const values = [width,hood,4.8,eyeHeight,setback,-width*.23];
  fields.forEach(([key],i) => {
    $(key).value = values[i].toFixed(2);
    sizes[key] = ft(Number($(key).value));
  });
  $('preset').value = name;
  rebuild(true);
}
$('preset').onchange = () => {
  if ($('preset').value === 'custom') $('fields').parentElement.open = true;
  else choose($('preset').value);
};

function rebuild(reset, realign = true) {
  clear(model);
  clear(board);
  tiles = [];
  const {width:w,hood:h,length:l} = sizes;
  box(model,w,h*.72,l,0,h*.64,-l/2,paint);
  box(model,w*.98,.13,.19,0,h*.32,.015,glass);
  for (const sign of [-1,1]) {
    box(model,w*.26,.14,.025,sign*w*.34,h*.71,.015,stripe);
    for (const z of [-l*.53,-l-2.2]) {
      const tire = new T.Mesh(new T.CylinderGeometry(.37,.37,.24,21).rotateZ(Math.PI/2),rubber);
      tire.position.set(sign*w*.43,.37,z);
      model.add(tire);
    }
  }
  box(model,w,h*.72,2.75,0,h*.64,-l-1.375,paint);
  box(model,w*.86,.52,1.65,0,h+.22,-l-1.12,glass);
  box(model,w*.9,.11,1.72,0,h+.53,-l-1.12,paint);
  const theoretical = sizes.eyeHeight > h ? sizes.setback*(h-probe)/(sizes.eyeHeight-h) : Infinity;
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
  const extendsPastBoard = hidden(v(sizes.offset,probe,9));
  $('distance').textContent = extendsPastBoard
    ? 'A 2 ft silhouette remains hidden beyond the 29.5 ft board.'
    : Number.isFinite(theoretical) && theoretical > 0 && hidden(v(sizes.offset,probe,.01))
      ? 'A 2 ft silhouette directly ahead of the driver stays hidden for about '+(theoretical/.3048).toFixed(1)+' ft.'
      : 'The hood does not create a 2 ft-high blind zone directly ahead of the driver.';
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
    choose(vehicle.class==='truck'?'Ford F150':'Toyota Camry');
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
choose('Cadillac Escalade');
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