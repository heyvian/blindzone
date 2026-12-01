import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {makeNeighborhood,road} from './neighborhood.mjs';
import {traceSilhouette} from './silhouette.mjs';

import {vehicles,testSource,testChart} from './vehicles.mjs';
import {exterior} from './exterior.mjs';
import {buildCoachwork,outdoorReflections} from './coachwork.mjs';
import {bodyPart,faceFeatures,hairLocks,support as shapeSupport,contours as bodyContours} from './people.mjs';
import {makePlacementEffects,makeYardDressing} from './play-effects.mjs';
import {makeGameAudio} from './game-audio.mjs';
import {makeProp,propSizes,waterDrops} from './play-props.mjs';
import {floorGrip,heldGrip,playStep,reachBudget,twoHands} from './play-choreography.mjs';
import {makeDepartureProps,makeStreetProps} from './street-props.mjs';
import {createDeparture,firstDepartureContact,wheelPosition} from './departure.mjs';
import {makeDieselExhaust} from './diesel-exhaust.mjs';
import {directions,directionAt,distanceBetween,nearbyTargets,puzzles,phoneCall,reactionDeadEnd,reactionFailure,reactionHint,reactionProps,reactionSuccess,traceReaction} from './visibility-puzzle.mjs';
import {createChainVisuals,beanstalkHeight} from './chain-visuals.mjs';
import {vehiclePayoffDuration,vehiclePayoffRoute} from './puzzle-payoffs.mjs';
import {createPuzzleActivity} from './puzzle-activity.mjs';
import {createPuzzleFullscreen} from './puzzle-fullscreen.mjs';
import {makePuzzleYard} from './puzzle-yard.mjs';
import {namedCast} from './named-cast.mjs';
import {styleCharacterPart,addCharacterClothes} from './character-clothes.mjs';

// The campaign asks players to get the driver's attention before
// the driver leaves. The packing sandbox asks how much play can disappear
// below the same hood. Switching cameras shows the same space to both sides.
// All modes build the scene in metres, with the front of the hood at Z=0,
// positive Z forward, and pavement at Y=0. The hood, seated eye and posed
// bodies determine visibility. Animation and yard decoration stage the joke.
const $ = id => document.getElementById(id);
const nativeGame=document.documentElement.hasAttribute('data-native-game');
const ft = value => value * .3048;
const v = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
const presets = Object.fromEntries(vehicles.map(vehicle => [vehicle.name,vehicle]));
const inch = value => value * .0254;
let profile;
let coachwork;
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
const driverPitch=T.MathUtils.degToRad(-12);
const endingCountTime=1250,endingGlanceTime=1950,departureCutAt=.38;
const driverVerticalFov=70,driverHorizontalFov=100;
let baselineEye=0;
let parked = [], nextPerson, pose = 0, facing = 0, tally = false, driver = false;
let crowdSeed=0, layoutSeed=0, nextInCrowd;
let roundStarted=false, reviewVisible=false;
let azimuth = .66, altitude = .42, mode = '3d', stream, marks = [], session, hitSource, hit;
let viewZoom=1;
let driverLookYaw=0,driverLookPitch=0;
let groundY = 0, calibration = 0;
let groupFocus=null;

const scene = new T.Scene();
scene.environment=outdoorReflections();
scene.environmentIntensity=.65;
const root = new T.Group();
const model = new T.Group();
const driverAvatar=new T.Group();
const board = new T.Group();
const kids = new T.Group();
const streetProps=new T.Group();
let obstacles=[];
const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
const carry=new T.Group();
const neighborhood=makeNeighborhood();
const curbsideProps=makeDepartureProps(road.farEdge,road.sidewalkY);
neighborhood.add(...curbsideProps.map(({group})=>group));
const yardDressing=makeYardDressing();
const puzzleYard=makePuzzleYard();
// The yard dresses the scene. Its bonus HUD stays hidden during the campaign.
neighborhood.add(yardDressing.group,puzzleYard.group);
const placementEffects=makePlacementEffects(root);
const gameAudio=makeGameAudio($('sound'));
const sky=new T.Color(0xbcd9e5);
const neighborhoodFog=new T.Fog(0xbcd9e5,23,68);
const dieselExhaust=makeDieselExhaust(neighborhood);
const sootHaze=new T.Color(0x444047);
let exhaustHaze=0;
scene.add(neighborhood);
root.add(model,driverAvatar,board,kids,carry,streetProps);
scene.add(root,new T.HemisphereLight(0xeaf4ff,0x756452,2.3));
const sun = new T.DirectionalLight(0xffffff,2);
sun.position.set(5,10,4);
scene.add(sun);
const screen = $('screen');
const stage=screen.closest('.stage');
const puzzleFullscreen=createPuzzleFullscreen(stage,$('puzzleFullscreen'),$('puzzleRotate'),pauseForRotation,{standalone:nativeGame});
let rotationWaiting=false,appActive=true;
const touchDefault=window.matchMedia('(pointer: coarse)');
let touchInput=touchDefault.matches;
let aimedTarget=null;
const camera = new T.PerspectiveCamera(49,1,.04,180);
let renderer;
try {
  renderer = new T.WebGLRenderer({alpha:true,antialias:true});
} catch {
  if(nativeGame)$('appLoading').textContent='3D could not start on this device. Close the game and try again.';
  else{
    $('play').removeAttribute('data-home');
    $('status').textContent='This browser could not start 3D. Try a browser with WebGL support.';
  }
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


const tailLamp=material(0xeb3839);
const alloy=material(0x9aa6ac);
const brightTrim=material(0xc0c5c8,{metalness:.52,roughness:.28});
const bumperTrim=material(0x283138);


const tanSeat=material(0x9f7350),clothSeat=material(0x484b50),dashMaterial=material(0x22262c);
const displayMaterial=material(0x48788d,{emissive:0x183348,emissiveIntensity:.53});
const officeVest=material(0x223a4c),officeShirt=material(0xbdd9eb),shirtCollar=material(0xe4eff5);
const officeSlacks=material(0x484b50),officeLogo=material(0x74b0a7);
const interiorGlass=new T.MeshPhysicalMaterial({color:0xb8d3d8,roughness:.15,
  transparent:true,opacity:.08,depthWrite:false,side:T.DoubleSide});
const rubber = material(0x172027);
const wedgeSurface=new T.MeshBasicMaterial({color:0xb7efab,transparent:true,opacity:.20,depthWrite:false,side:T.DoubleSide});
const wedgeEdge=new T.LineBasicMaterial({color:0xc9f6ba,transparent:true,opacity:.51,depthWrite:false});
const sphere=new T.SphereGeometry(1,14,10);
const skins=[0xf2bd98,0xd99b72,0xb97c57,0x976040,0x79462b,0x58331f].map(c=>material(c));
const namedSkins=new Map(Object.values(namedCast).map(({look})=>[look.skinColor,material(look.skinColor)]));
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
  // A redraw owns its generated geometry. Shared body shapes and toy
  // primitives stay in their module caches for the next child or round.
  group.traverse(mesh => {
    if (mesh.geometry && mesh.geometry !== sphere && !mesh.geometry.userData.reusable) mesh.geometry.dispose();
  });
  group.clear();
}
function eye() { return v(sizes.offset,sizes.eyeHeight,-sizes.setback); }


function footprint(piece,turn=0) {
  if(!directions[turn]){
    const {left,right,near,far}=pieceEnvelope(piece,turn);
    return [Math.max(-left,right),Math.max(-near,far)];
  }
  return turn%2 ? [piece.depth,piece.radius] : [piece.radius,piece.depth];
}
function pieceEnvelope(piece,turn){
  if(piece.envelopes[turn])return piece.envelopes[turn];
  const parts=solidParts(flatTarget(0,0,turn),piece);
  return piece.envelopes[turn]={left:Math.min(...parts.map(p=>p.x-p.w)),right:Math.max(...parts.map(p=>p.x+p.w)),
    near:Math.min(...parts.map(p=>p.z-p.d)),far:Math.max(...parts.map(p=>p.z+p.d))};
}
// Compare the whole posed body with the sloping sightline. Project each part
// along the wedge plane's normal, so a foot or a lock of hair at the far end
// can break the silhouette even when the child's centre fits. The cached
// result depends on the pose, heading and sightline slope.
function fits(target,piece) {
  const {x,z,base,turn=0}=target;
  const hull=pieceEnvelope(piece,turn);
  if(hull.slope!==forwardSlope){
    const [sin,cos]=directionAt(turn);
    hull.slope=forwardSlope;hull.ceiling=-Infinity;
    for(const p of piece.bounds){
      const depth=-sin*p.x+cos*p.z;
      const r=shapeSupport(p.kind,...p.axes.map(a=>a.y-forwardSlope*(-sin*a.x+cos*a.z)));
      hull.ceiling=Math.max(hull.ceiling,p.y-forwardSlope*depth+r);
    }
  }
  return x+hull.left>=-sizes.width/2 && x+hull.right<=sizes.width/2 &&
    z+hull.near>=0 && z+hull.far<=displayDepth && base+hull.ceiling<=forwardCeiling(z)+.0001;
}
function solidParts(target,piece) {
  const turn=target.turn??0;
  const [sin,cos]=directionAt(turn);
  return piece.bounds.map(part=>{
    let w=turn%2?part.d:part.w,d=turn%2?part.w:part.d;
    if(!directions[turn]){
      const across=part.axes.map(a=>cos*a.x+sin*a.z),along=part.axes.map(a=>-sin*a.x+cos*a.z);
      w=Math.max(shapeSupport(part.kind,...across),shapeSupport(part.kind,...across.map(value=>-value)));
      d=Math.max(shapeSupport(part.kind,...along),shapeSupport(part.kind,...along.map(value=>-value)));
    }
    return {x:target.x+cos*part.x+sin*part.z,y:target.base+part.y,z:target.z-sin*part.x+cos*part.z,
      w,h:part.h,d,index:part.index};
  });
}
function free(target,piece,ignore) {
  const [width,depth]=footprint(piece,target.turn);
  let parts;
  if(mode==='3d' && obstacles.some(({bounds})=>bounds.some(block=>
    Math.abs(target.x-block.x)<width+block.w && Math.abs(target.z-block.z)<depth+block.d &&
    collides(parts??=solidParts(target,piece),[block],.002))))return false;
  return parked.every(other=>{
    if(other===ignore || target.base>=other.base+other.height-.001 ||
      target.base+piece.height<=other.base+.001) return true;
    const [otherWidth,otherDepth]=footprint(other,other.turn);
    if(Math.abs(target.x-other.x)>=width+otherWidth+.016 || Math.abs(target.z-other.z)>=depth+otherDepth+.016) return true;
    parts??=solidParts(target,piece);
    return !parts.some(a=>other.parts.some(b=>
      Math.abs(a.x-b.x)<a.w+b.w-.009 && Math.abs(a.y-b.y)<a.h+b.h-.009 &&
      Math.abs(a.z-b.z)<a.d+b.d-.009));
  });
}
// Run the simpler floor/obstacle test only after testing the sightline. An open
// spot and a hidden spot are different pieces of feedback for the player.
function candidate(target,piece,ignore) {
  if(target.actors)return allowed(target.actors);
  return fits(target,piece) && free(target,piece,ignore);
}
function flatTarget(x,z,turn=0) {
  return {x,z,turn,base:0};
}
function atJoint(actor,point){
  const {piece,target}=actor,turn=target.turn??0;
  const [s,c]=directionAt(turn);
  const x=point.x*piece.scale,z=(point.z-piece.center)*piece.scale;
  return v(target.x+c*x+s*z,target.base+(point.y-piece.bottom)*piece.scale,target.z-s*x+c*z);
}
function jointAt(actor,world){
  const {piece,target}=actor,turn=target.turn??0;
  const [s,c]=directionAt(turn),x=world.x-target.x,z=world.z-target.z;
  return v((c*x-s*z)/piece.scale,(world.y-target.base)/piece.scale+piece.bottom,(s*x+c*z)/piece.scale+piece.center);
}
function toyPoint(actor){
  const p=actor.piece,b=p.bucket;
  return atJoint(actor,b?v(b.x,p.bottom+b.height+b.radius*b.lean*.74,b.z):
    v(p.toyX,p.bottom+(p.propHeight??.05)*.77,p.toyZ));
}
function groupActor(piece,target,original=null){
  return {piece,target,original,parts:solidParts(target,piece)};
}
function bodyContact(a,b){
  // Rounded-volume narrow phase. Corners of limb bounding boxes are empty.
  const x=(a.x-b.x)/(a.w+b.w),z=(a.z-b.z)/(a.d+b.d);
  const r=1-x*x-z*z;
  return r<=0?0:(a.h+b.h)*Math.sqrt(r);
}
function collides(parts,other,slack=.011){
  return parts.some(a=>other.some(b=>Math.abs(a.y-b.y)+slack<bodyContact(a,b)));
}
function allowed(actors){
  const prior=new Set(actors.map(a=>a.original));
  for(let i=0;i<actors.length;i++){
    const a=actors[i];
    if(Math.abs(a.target.base)>.002 || !fits(a.target,a.piece))return false;
    if(mode==='3d' && obstacles.some(prop=>collides(a.parts,prop.bounds,.002)))return false;
    if(parked.some(o=>!prior.has(o)&&collides(a.parts,o.parts)))return false;
    if(actors.slice(0,i).some(b=>collides(a.parts,b.parts)))return false;
  }
  return true;
}
function spaceShared(actors){
  // Union of the posed children's overhead footprint rectangles, in square metres.
  const rects=actors.map(({piece,target})=>{
    const h=piece.envelopes[target.turn];
    return [target.x+h.left,target.x+h.right,target.z+h.near,target.z+h.far];
  });
  const cuts=[...new Set(rects.flatMap(r=>r.slice(0,2)))].sort((a,b)=>a-b);
  let union=0;
  for(let i=1;i<cuts.length;i++){
    const x=(cuts[i]+cuts[i-1])*.5;
    const strips=rects.filter(r=>r[0]<x&&r[1]>x).sort((a,b)=>a[2]-b[2]);
    let extent=-Infinity,span=0;
    for(const r of strips){span+=Math.max(0,r[3]-Math.max(r[2],extent));extent=Math.max(extent,r[3]);}
    union+=(cuts[i]-cuts[i-1])*span;
  }
  return rects.reduce((sum,r)=>sum+(r[1]-r[0])*(r[3]-r[2]),0)-union;
}
function propose(actors,kind,title,action,anchor){
  if(!allowed(actors))return null;
  const saved=spaceShared(actors);
  if(saved<.006)return null;
  if(actors.length===3 && saved-spaceShared(actors.slice(0,-1))<.003)return null;
  const last=actors.at(-1);
  return {...last.target,piece:last.piece,partner:anchor,actors,kind,title,action,saved};
}
function retargetHands(actor,targets){
  const p=actor.piece;
  const hip=atJoint(actor,v());
  const hands=targets.map(pt=>pt?jointAt(actor,pt):null);
  const look=hands.filter(Boolean).reduce((sum,pt)=>sum.add(pt),v()).multiplyScalar(1/hands.filter(Boolean).length).sub(p.head);
  const role={...p.role,hands,lookYaw:T.MathUtils.clamp(Math.atan2(look.x,Math.max(.025,look.z)),-.67,.67),
    lookPitch:T.MathUtils.clamp(Math.atan2(-look.y,Math.hypot(look.x,look.z)),.06,.75)};
  const updated=groupActor(child(p,p.pose,role),{...actor.target},actor.original);
  // An arm reaching sideways shifts the silhouette's centre. Keep the pelvis
  // planted at its original world position throughout the articulation.
  const shift=hip.sub(atJoint(updated,v()));
  updated.target.x+=shift.x;updated.target.z+=shift.z;
  if(actor.target.base)updated.target.base+=shift.y;
  updated.parts=solidParts(updated.target,updated.piece);
  return updated;
}
// A playgroup earns space by bringing grounded bodies and hands to one prop.
// Try several natural orientations and poses, and accept only arrangements
// that actually clear the wedge, obstacles, and every other child's geometry.
function buildPlaygroup(host,piece){
  const old=host.playgroup;
  if(old && (old.kind!=='play'||old.members.length>=3))return null;
  const bases=old?old.members.map(p=>groupActor(p,p,p)):[
    groupActor(child(host,host.pose===4?2:host.pose||2,{kind:'host'}),flatTarget(host.x,host.z,host.turn),host)
  ];
  let lead=bases[0];
  const goal=toyPoint(lead),bucket=Boolean(lead.piece.bucket);
  if(!old&&!bucket){
    lead=retargetHands(lead,[null,goal]);bases[0]=lead;
    // Pin the shared toy to the handoff point for every member of this group.
    const localToy=jointAt(lead,goal);
    lead.piece.toyX=localToy.x;lead.piece.toyZ=localToy.z;
  }
  const baseTurn=lead.target.turn;
  const prefs=piece.pose===3?[3,2]:[2,3];
  for(const posture of prefs){
    const guest=child(piece,posture,{kind:'helper',fold:1,shareToy:true});
    for(const direction of [1,3,2,0]){
      const turn=(baseTurn+direction)%4;
      const rim=bucket?lead.piece.bucket.radius*.65:.042;
      const handGoal=goal.clone().add(v(-[0,1,0,-1][turn]*rim,0,-[1,0,-1,0][turn]*rim));
      for(const gap of [.040,.093,.144,.185,-.015]){
        const target=flatTarget(handGoal.x,handGoal.z,turn);
        let helper=groupActor(guest,target);
        const wrist=atJoint(helper,guest.wrists[direction===3?1:0]);
        target.x+=handGoal.x-wrist.x-[0,1,0,-1][turn]*gap;
        target.z+=handGoal.z-wrist.z-[1,0,-1,0][turn]*gap;
        const side=direction===3?1:0;
        helper=retargetHands(helper,side?[null,handGoal]:[handGoal,null]);
        if(atJoint(helper,helper.piece.wrists[side]).distanceTo(handGoal)>.082)continue;
        const names=piece.nickname+' and '+lead.piece.nickname;
        const [title,action]=sharedActivities[lead.piece.activity.prop]??['Playmates',' reach for the same toy.'];
        const plan=propose([...bases,helper],'play',title,names+action,host);
        if(plan)return plan;
      }
    }
  }
  return null;
}
let groupCache=new Map();
function groupFor(host,piece){
  if(!groupCache.has(host))groupCache.set(host,new Map());
  const results=groupCache.get(host);
  if(results.has(piece))return results.get(piece);
  const plan=buildPlaygroup(host,piece);
  results.set(piece,plan);return plan;
}
function targetAt(x,z,piece,assist=true) {
  if(assist){
    // The cursor selects a participant. The same group solver is used by touch,
    // the AR reticle and the explicit combo button.
    const nearest=parked.filter(p=>Math.hypot(p.x-x,p.z-z)<Math.max(.32,Math.min(.55,p.depth+.10)))
      .sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))[0];
    if(nearest){
      const plan=groupFor(nearest,piece);
      if(plan)return plan;
    }
  }
  return flatTarget(x,z,facing);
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
  $('sceneVehicle').textContent=name;
  const {hoodWidth,hoodFront,hoodRear,hoodLength,eyeSetback,eyeOffset}=profile;
  // A cone result from another trim or driver cannot locate this occupant.
  // Start with an explicit roof clearance that can be replaced by a measurement.
  const eyeHeight=profile.height-(profile.body==='sedan'?8.5:10);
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
  clearEnding();
  suggestedTarget=null;
  groupCache.clear();
  moveCheck=null;
  if(auto)auto.search=null;
  else if(!tally)nextCheck=findMove(nextPerson,false);
  sizes.eyeHeight=baselineEye+inch(eyeAdjustment[$('difficulty').value]);
  $('eyeHeight').value=(sizes.eyeHeight/.3048).toFixed(3);
  rebuild(false);
  if(tally){roundRecord='';startEstimate(hiddenKids().length);}
  setView();
  refresh();
  aim(hovered);
  say('Driver eye height updated. The wedge and hidden count reflect the new sightline.');
};

function buildVehicle() {
  hoodFaces=[];
  coachwork=buildCoachwork(profile,sizes,exterior[profile.name],paint,hoodFaces,
    Math.max(sizes.eyeHeight,baselineEye+inch(eyeAdjustment.hard)));
  const glass=coachwork.userData.windshield;
  glass.userData.exteriorMaterial=glass.material;
  model.add(coachwork);
}

function blindDistance(height) {
  const start=forwardCeiling(0);
  if(!Number.isFinite(start) || height>=start)return 0;
  return forwardSlope<0?(height-start)/forwardSlope:Infinity;
}
// The reporting graphic shares the selected car's eye point and sightline
// with the board. Its limits keep very long custom measurements legible.
function updateResearchSightline(){
  const visibleAt=blindDistance(0),edge=Math.min(12,visibleAt);
  const back=-Math.max(inch(profile.length),sizes.setback+.40);
  const roof=Math.max(inch(profile.height),sizes.hoodRear+.23);
  const end=Math.max(1.35,edge)+.38;
  const scale=Math.min(588/(end-back),104/Math.max(roof,sizes.eyeHeight));
  const left=(640-(end-back)*scale)/2;
  const x=z=>left+(z-back)*scale,y=h=>145-h*scale;
  const at=(z,h)=>x(z).toFixed(1)+' '+y(h).toFixed(1);
  const line=(id,path)=>$(id).setAttribute('d',path);
  line('sightGround','M24 145H616');
  const tip=forwardCeiling(0);
  const edgeY=Number.isFinite(tip)?Math.max(0,Math.min(sizes.eyeHeight,forwardCeiling(edge))):0;
  $('sightWedge').setAttribute('visibility',edge>.01?'visible':'hidden');
  line('sightWedge','M'+at(0,0)+'L'+at(0,Math.max(0,tip))+'L'+at(edge,edgeY)+'L'+at(edge,0)+'Z');
  const cowl=-sizes.length,hoodTop=Math.max(.18,sizes.hood),axle=-inch(profile.frontAxle);
  const wheelbase=inch(profile.wheelbase),radius=inch(profile.tireDiameter)*.5;
  const wheel=profile.estimated?radius:Math.min(.42,radius);
  const cabBack=profile.body==='pickup'?back+(0-back)*.32:back+.51;
  const cabFront=Math.min(cowl-.13,Math.max(cabBack+.48,-sizes.setback+.13));
  const tail=profile.body==='suv'||profile.body==='van'?roof*.78:sizes.hoodRear*.89;
  const topNear=roof-(profile.body==='van'?.09:.04);
  const floor=profile.estimated?radius*1.45:.17;
  const body=[at(back,floor),at(back,tail),at(cabBack,roof),at(cabFront,topNear),
    at(cowl,sizes.hoodRear),at(0,hoodTop),at(0,floor+.02)];
  const wheels=[axle,axle-wheelbase].map(z=>'M'+at(z-wheel,wheel)+'a'+wheel*scale+' '+wheel*scale+
    ' 0 1 0 '+(2*wheel*scale)+' 0a'+wheel*scale+' '+wheel*scale+' 0 1 0 '+(-2*wheel*scale)+' 0');
  line('sightBody','M'+body.join('L')+'Z'+wheels.join(''));
  line('sightRay','M'+at(-sizes.setback,sizes.eyeHeight)+'L'+at(edge,edgeY));
  const childZ=edge*.29,childHeight=.86;
  $('sightChild').setAttribute('visibility',edge>.78&&forwardCeiling(childZ)>=childHeight?'visible':'hidden');
  $('sightChild').setAttribute('transform','translate('+at(childZ,0)+') scale('+(childHeight*scale/100)+')');
  const eyeX=x(-sizes.setback),eyeY=y(sizes.eyeHeight);
  $('sightEye').setAttribute('cx',eyeX);$('sightEye').setAttribute('cy',eyeY);
  $('sightEyeLabel').setAttribute('x',eyeX-5);$('sightEyeLabel').setAttribute('y',eyeY-11);
  $('sightWedgeLabel').setAttribute('x',x(edge*.39));$('sightWedgeLabel').setAttribute('y',169);
  $('sightWedgeLabel').setAttribute('visibility',edge*scale>=70?'visible':'hidden');
  const distance=Number.isFinite(visibleAt)?(visibleAt/.3048).toFixed(1)+' ft':'beyond the diagram';
  $('sightlineCaption').textContent=profile.name+' · Ground first visible '+distance+
    (Number.isFinite(visibleAt)?' in front of the hood.':'.');
}

function showVehicleData() {
  const {length,width,height,wheelbase,source,cone,estimated}=profile;
  $('specs').textContent = (estimated?'Estimated lifted build · ':'')+
    [length,width,height].join(' × ')+' in (length × width × height) · '+wheelbase+' in wheelbase';
  $('specSource').href=source;
  $('specSource').textContent=estimated?'Base vehicle reference':'Vehicle specifications';
  $('modelDimensions').textContent=estimated
    ?'The lift, tyre size, bodywork and seated eye position are estimates for this modified build. The score uses the modeled hood-width wedge.'
    :'Exterior dimensions follow model-year specifications. The bodywork, hood profile and eye position are reconstructions. The score counts children whose modeled bodies fit in the straight, hood-width wedge.';
  $('testSource').href=testSource;
  $('testChart').href=testChart;
  $('relatedStudy').hidden = !profile.name.includes('Suburban');
  $('testResult').textContent=cone
    ? 'WTHR model-line reference · '+Math.floor(cone/12)+' ft '+cone%12+' in to see a 29 in cone with the driver seated normally.'
    : 'No cone distance is used to calibrate this preset. The sightline is estimated from the model geometry.';
}

const displayDepth = 9;
let forwardSlope = -Infinity;

// Find the ray tangent to the rendered hood in the plane directly ahead of
// the seated eye. The highest slope clears every point on that slice. Extend
// the result across the hood's width to model forward visibility as one strip.
// Dragging to look around changes the camera while the scoring eye stays fixed.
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
let calmFace,shockedFace,driverHead,driverEyes,driverPhone;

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
      matrices.push({matrix:new T.Matrix4().multiplyMatrices(transform,part.matrix),rings:bodyContours[part.kind]});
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
// Give the same immediate feedback in every view. Outline only the exposed
// silhouette at the boundary so interior parts do not produce a wireframe.
function showVisibility(preview=null,canPlace=true,previewVisible=false) {
  const visible=visiblePlaced.length>0 || previewVisible;
  const signal=$('visibility');
  const label=driver?'Driver’s view · drag to look':visible?'Child crosses the sightline':!canPlace?'Space occupied':preview?'Fully inside the wedge':'Hood blind zone';
  if(signal.textContent!==label)signal.textContent=label;
  signal.dataset.state=visible||!canPlace?'outside':'inside';
  wedgeSurface.color.set(puzzle?.phase==='setup'?0xe1e1e1:visible || !canPlace?pastelRed:pastelGreen);
  wedgeEdge.color.set(visible || !canPlace?0xffada7:0xc9f6ba);
  if(calmFace) calmFace.visible=!visible;
  if(shockedFace) shockedFace.visible=visible;
  const groups=previewVisible?[...visiblePlaced.map(piece=>piece.group),preview]:visiblePlaced.map(piece=>piece.group);
  contours(driver?[]:groups);
}

// Dress the fixed, seated eye with recognizable cockpit geometry. Keep the
// wheel and dash below the view over the hood and anchor the mirror to the
// windshield so different presets do not share a floating mirror location.
function buildCabin() {
  clear(driverAvatar);
  const origin=eye();
  const width=inch(profile.width);
  const cowl=-sizes.length;
  const seatX=T.MathUtils.clamp(Math.abs(origin.x),width*.19,width*.29);
  const leather=profile.name.includes('Escalade')?tanSeat:clothSeat;
  const seatBase=Math.min(origin.y-.74,sizes.hoodRear-.11);
  const seatsZ=origin.z-.15;
  const dashZ=Math.max(cowl-.12,origin.z+.47);
  const upper=Number.isFinite(forwardSlope)?origin.y+forwardSlope*(dashZ-origin.z):origin.y-.22;
  const dashTop=Math.min(origin.y-.22,upper-.046);
  const dashWidth=width*.79;
  box(model,width*.85,.06,Math.max(1.60,dashZ-seatsZ+1.04),0,seatBase-.372,seatsZ-.28,dashMaterial);
  box(model,dashWidth,.16,.19,0,dashTop-.082,dashZ,dashMaterial);
  box(model,dashWidth*.96,.020,.04,0,dashTop-.09,dashZ-.091,brightTrim);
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

  const wheelZ=Math.min(dashZ-.125,origin.z+.44);
  const rimRadius=.155;
  const wheelY=Math.min(origin.y-.333,dashTop+.030);
  const wheel=new T.Mesh(new T.TorusGeometry(rimRadius,.018,10,46),rubber);
  wheel.position.set(origin.x,wheelY,wheelZ);
  wheel.rotation.x=-.18;
  model.add(wheel);
  box(model,.124,.091,.058,origin.x,wheelY,wheelZ,dashMaterial);
  box(model,rimRadius*1.86,.027,.029,origin.x,wheelY-.009,wheelZ,dashMaterial);
  box(model,.027,.119,.031,origin.x,wheelY-.068,wheelZ+.013,dashMaterial).rotation.x=-.18;
  const clusterY=Math.min(dashTop+.019,wheelY+.163);
  box(model,.254,.090,.071,origin.x,clusterY,dashZ-.028,dashMaterial);
  for(const sign of [-1,1]) {
    const gauge=new T.Mesh(new T.TorusGeometry(.031,.003,7,24),displayMaterial);
    gauge.position.set(origin.x+sign*.064,clusterY,dashZ-.068);
    model.add(gauge);
    box(model,.004,.029,.004,gauge.position.x,clusterY+.003,gauge.position.z-.004,tailLamp).rotation.z=sign*.63;
  }
  const mirror=coachwork.userData.mirrorAnchor;
  box(model,.185,.054,.027,mirror.x,mirror.y-.037,mirror.z-.071,rubber);

  calmFace=new T.Group();
  shockedFace=new T.Group();
  driverHead=new T.Group();
  driverAvatar.add(driverHead);
  driverHead.add(calmFace,shockedFace);
  const r=.117,headAt=v(origin.x,origin.y+r*.115,origin.z-r*.66);
  dressOfficeDriver(origin);
  roundedPart(driverAvatar,skins[1],origin.x,origin.y-.151,headAt.z,.10,.162,.101);
  driverHead.position.copy(headAt);
  driverEyes=[[calmFace,'neutral'],[shockedFace,'shocked']].map(([group,expression])=>
    faceFeatures(group,{r,style:0,hair:hairs[2],skin:skins[1],eyeColor:1,expression,adult:true}));
  for(const sign of [-1,1]) {
    const shoulder=v(origin.x+sign*.173,origin.y-.245,origin.z-.071);
    const elbow=v(origin.x+sign*.195,origin.y-.431,origin.z+.104);
    const hand=v(origin.x+sign*.144,wheelY+.044,wheelZ-.016);
    driverLimb(shoulder,elbow,officeShirt,.068,'sleeve');
    driverLimb(elbow,elbow.clone().lerp(hand,.88),officeShirt,.056);
    driverLimb(elbow.clone().lerp(hand,.87),hand,skins[1],.044);
    const cuff=box(driverAvatar,.087,.080,.030,0,0,0,shirtCollar);
    cuff.position.copy(elbow.clone().lerp(hand,.83));
    cuff.quaternion.setFromUnitVectors(v(0,0,1),hand.clone().sub(elbow).normalize());
    roundedPart(driverAvatar,skins[1],hand.x,hand.y,hand.z,.079,.069,.058);
    const hip=v(origin.x+sign*.105,seatBase+.067,seatsZ+.054);
    const knee=v(origin.x+sign*.116,seatBase+.018,origin.z+.29);
    driverLimb(hip,knee,officeSlacks,.074,'thigh');
    driverLimb(knee,v(knee.x,knee.y-.30,origin.z+.41),officeSlacks,.057,'calf');
  }

  shockedFace.visible=false;
  driverPhone=new T.Group();
  driverPhone.position.set(origin.x-.143,wheelY+.103,wheelZ-.023);
  driverPhone.rotation.x=-.32;
  box(driverPhone,.066,.119,.011,0,0,0,rubber);
  box(driverPhone,.057,.105,.003,0,0,-.006,displayMaterial);
  driverPhone.visible=false;
  driverAvatar.add(driverPhone);
  const belt=box(driverAvatar,.036,.40,.012,origin.x-.012,origin.y-.348,origin.z+.061,rubber);
  belt.rotation.z=.56;
}
// The joke casts the driver as an energy-office commuter late for a meeting.
// A company vest over an open collar reads through the glass at street-view scale.
function dressOfficeDriver(origin) {
  const torso=new T.Group();
  torso.position.copy(origin);
  driverAvatar.add(torso);
  bodyPart(torso,{kind:'jersey',point:v(0,-.365,-.083),
    half:v(.211,.258,.133),material:officeVest},1);

  // Lay the shirt opening and collar points over the rounded chest.
  const shirt=new T.BufferGeometry();
  shirt.setAttribute('position',new T.Float32BufferAttribute([
    -.051,-.133,-.020, .051,-.133,-.020, .056,-.222,.038,
    -.051,-.133,-.020, .056,-.222,.038,-.056,-.222,.038,
    -.056,-.222,.038, .056,-.222,.038, 0,-.324,.058,
    -.048,-.128,-.018,-.083,-.170,.020,-.028,-.211,.045,
     .048,-.128,-.018, .028,-.211,.045, .083,-.170,.020
  ],3));
  shirt.computeVertexNormals();
  shirt.addGroup(0,9,0);
  shirt.addGroup(9,6,1);
  torso.add(new T.Mesh(shirt,[officeShirt,shirtCollar]));
  box(torso,.007,.051,.006,0,-.251,.047,shirtCollar).rotation.x=-.19;
  box(torso,.008,.018,.007,0,-.333,.055,alloy);

  // Small embroidered mark for an unnamed employer.
  box(torso,.017,.017,.004,.104,-.228,.038,officeLogo).rotation.z=Math.PI/4;
  for(const y of [-.222,-.232])box(torso,.027,.0035,.004,.130,y,.035,shirtCollar);
}
function driverLimb(a,b,mat,radius,kind='forearm') {
  const length=b.clone().sub(a).length();
  const mid=a.clone().lerp(b,.5);
  bodyPart(driverAvatar,{kind,material:mat,point:mid,half:v(radius,length*.5+.018,radius),
    direction:b.clone().sub(a).normalize()});
}

function rebuild(reset, realign = true) {
  clear(model);
  clear(board);
  buildVehicle();
  drawWedge();
  updateResearchSightline();
  buildCabin();
  syncView();
  const formatDistance=distance=>distance===Infinity?'over 29.5 ft':(distance/.3048).toFixed(1)+' ft';
  $('distance').textContent='Ground first visible '+formatDistance(blindDistance(0))+
    ' ahead · 29 in cone '+formatDistance(blindDistance(probe));
  if(reset) resetGame();
  if (mode === 'camera' && marks.length === 2) alignCamera();
  if (mode === 'xr' && session && reset && realign) restartAlignment();
}

const poses=['standing','reaching down','sitting','lying on belly','lying on back'];
const activities=[
  [['pinwheel','holding a pinwheel'],['binoculars','looking through toy binoculars'],['bubbles','blowing bubbles'],
    ['plane','flying a paper plane'],['blaster','aiming a water blaster']],
  [['bucket','splashing in a bucket'],['ball','scooping up a ball'],['truck','picking up a toy truck'],['pinecone','collecting a pinecone']],
  [['chalk','drawing with chalk'],['blocks','stacking blocks'],['book','looking at a picture book'],
    ['doll','rocking a doll'],['boat','sailing a toy boat'],['plane','swooshing a plane'],['blaster','spraying water']],
  [['truck','pushing a toy truck'],['dinosaur','walking a toy dinosaur'],['chalk','drawing with chalk'],
    ['book','looking at a picture book'],['doll','playing with a doll'],['blaster','spraying water']],
  [['plane','swooshing a plane overhead'],['doll','lifting a doll overhead'],['book','holding a picture book overhead']]
];
const sharedActivities={
  bucket:['Bucket brigade',' share the bucket handle.'],
  ball:['Passing practice',' reach for the same ball.'],
  truck:['Pit crew',' reach for the same toy truck.'],
  pinecone:['Nature club',' have spotted the same pinecone.'],
  doll:['Doll clinic',' lean in to look after one doll.'],
  blocks:['Building site',' work on a block tower together.'],
  chalk:['Chalk crew',' draw in the same little patch of pavement.'],
  book:['Story corner',' look at the same picture book.'],
  boat:['Harbor crew',' play with the same toy boat.'],
  dinosaur:['Dino dig',' investigate the same dinosaur.']
};
// Angles are measured from vertical, with positive z toward the prop.
const standingVariants=[
  {back:0,thigh:178,shin:182,upper:173,fore:168,spread:.11},
  {back:3,thigh:176,shin:181,upper:169,fore:152,spread:.38},
  {back:-2,thigh:177,shin:183,upper:173,fore:162,spread:.23}
];
const sittingVariants=[
  {label:'sitting cross-legged',back:13,thigh:85,shin:91,upper:151,fore:121,spread:.90,fold:1.98},
  {label:'kneeling',back:20,thigh:137,shin:271,upper:149,fore:123,spread:.23,fold:.03},
  {label:'sitting with legs out',back:10,thigh:88,shin:90,upper:157,fore:128,spread:.22,fold:0}
];
const bellyVariants=[
  {back:90,thigh:270,shin:268,upper:125,fore:66,spread:.08},
  {back:83,thigh:270,shin:266,upper:130,fore:53,spread:.21},
  {back:90,thigh:270,shin:271,upper:106,fore:79,spread:.29}
];
const backVariants=[
  {back:275,thigh:90,shin:90,spread:.13},
  {back:276,thigh:90,shin:91,spread:.22},
  {back:274,thigh:87,shin:91,spread:.32}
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
  const splash=waterDrops([[0,.012,0,.009],[.024,.032,.009,.009,1.4],[-.022,.046,.022,.007,1.4],
    [.012,.057,-.023,.007],[-.034,.015,-.019,.008]]);
  splash.position.set(x,y+height*.84,z);
  splash.userData.channel='foam';
  rig.add(splash);
  return splash;
}
function reachArm(shoulder,target,pole,upper,lower) {
  // Clamp the wrist to the two-bone reach before locating the elbow. The pole
  // chooses which way the elbow bends so reaching hands stay on their toys.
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
const poseCache=new WeakMap();
function child(person,pose,role=null){
  const identity=person.identity??person;
  if(role?.hands)return buildChild(identity,pose,role);
  let entries=poseCache.get(identity);
  if(!entries){entries=new Map();poseCache.set(identity,entries);}
  const key=[pose,role?.kind,role?.fold,role?.shareToy].join('/');
  if(!entries.has(key))entries.set(key,buildChild(identity,pose,role));
  return entries.get(key);
}
// The age chooses a representative stature. Build, hair, clothing and play
// style vary independently, and every posture reuses that body's limb lengths.
// The same component layout drives the render, collision and ghost silhouette.
function buildChild(person,pose,role) {
  const {age,cm:baseHeight,width}=types[person.type];
  const cm=Math.round(baseHeight*(person.heightScale??1));
  const tall=cm/100, w=ft(width)*(person.build??1);
  const upperWidth=w*(person.shoulders??1),hipWidth=w*(person.hips??1);
  const torsoDepth=w*(person.torsoDepth??1);
  const reaching=pose===1;
  const variant=person.variants?.[pose]??0;
  const [prop,label]=person.puzzlePose===pose
    ? [person.puzzleToy,person.puzzleLabel??'playing with a '+person.puzzleToy]
    : activities[pose][person.activities?.[pose]??0];
  const activity={prop,label,held:pose===0||pose===4||
    ((pose===2||pose===3)&&(prop==='blaster'||prop==='doll'))||(pose===2&&['plane','bubbles','cat'].includes(prop))};
  const contact=floorGrip[prop]??[0,.048,0];
  const propScale=(prop==='ball'?.84:.82)+tall*.12;
  const stance=age<=2?[46,101,211]:age<=6?[57,111,207]:[67,121,202];
  let config=reaching
    ? {back:stance[0]+(variant-1)*5,thigh:stance[1]+(variant-1)*3,
      shin:stance[2]-(variant-1)*2,spread:.29+variant*.11,fold:.13}
    : [standingVariants,null,sittingVariants,bellyVariants,backVariants][pose][variant];
  if(pose===3)config={...config,back:[75,82,78][variant],thigh:270};
  if(role?.kind==='helper' && pose===2)config={...sittingVariants[role.fold??1],back:32};
  if(role?.kind==='host' && pose===2)config={...sittingVariants[0],back:18,spread:1.00};
  const bucket=prop==='bucket'?{x:(variant-1)*w*.17,z:0,radius:Math.min(.115,.083+tall*.018),
    height:Math.min(.22,.115+tall*.055),lean:[.79,1,.86][variant]}:null;
  const components=[];
  const extend=(a,length,angle,yaw=0)=>{
    const rad=angle*Math.PI/180;
    return v(a.x+Math.sin(yaw)*Math.sin(rad)*length,a.y+Math.cos(rad)*length,a.z+Math.cos(yaw)*Math.sin(rad)*length);
  };
  function orb(material,point,x,y,z,kind,opts={}) {
    components.push({material,point,half:v(x,y,z),kind,...opts});
  }
  function limb(material,a,b,rx,rz,kind,opts={}) {
    const length=b.clone().sub(a).length();
    const half=v(rx,length/2+.013,rz);
    const direction=b.clone().sub(a).normalize();
    components.push({material,point:a.clone().lerp(b,.5),half,direction,kind,...opts});
  }
  const skin=namedSkins.get(person.skinColor)??skins[person.palette];
  const hair=hairs[person.hairColor??person.palette], shirt=shirts[person.shirt];
  const pants=denim;
  const hip=v();
  const shoulder=extend(hip,tall*.276,config.back);
  const headRadius=tall*(person.type<2?.113:.093)*(person.headBuild??1);
  const neck=extend(shoulder,tall*.047,config.back);
  const head=extend(neck,headRadius*.75,pose===4?290:reaching?107:pose===3?61:0);
  const headPitch=role?.lookPitch??(pose===4?-1.51:reaching?(age<=2?.48:age<=6?.56:.63):
    role?.kind==='helper'?.34:pose===3?.20:pose===2?.16:0);
  const headYaw=role?.lookYaw??(variant-1)*.08;
  const headPoint=(x,y,z)=>v(x,y,z).applyAxisAngle(v(1,0,0),headPitch).applyAxisAngle(v(0,1,0),headYaw).add(head);
  const feet=[];
  limb(shirt,hip,shoulder,upperWidth*.37,torsoDepth*.245,'jersey');
  orb(pants,hip,hipWidth*.293,tall*.055,torsoDepth*.21,'pelvis');
  limb(skin,shoulder,head,headRadius*.34,headRadius*.36);
  orb(skin,head,headRadius*.98,headRadius*1.08,headRadius*.97,'head',{pitch:headPitch,yaw:headYaw,proxy:true});
  orb(skin,headPoint(0,-headRadius*.094,headRadius*.865),
    headRadius*.115,headRadius*.08,headRadius*.082,'nose',{proxy:true});
  if(person.character!=='odin')orb(hair,headPoint(0,headRadius*.34,-headRadius*.08),headRadius*.90,headRadius*.82,headRadius*.90,'hairHull',{proxy:true});
  for(const [x,y,z,rx,ry,rz] of hairLocks(person.hairStyle,person.character)){
    orb(hair,headPoint(x*headRadius,y*headRadius,z*headRadius),
      rx*headRadius,ry*headRadius,rz*headRadius,'braid',{proxy:true,pitch:headPitch,yaw:headYaw});
  }
  const wrists=[],arms=[];
  const propZ=shoulder.z+tall*(reaching?.075:.115);
  if(bucket)bucket.z=propZ;
  for(const side of [-1,1]) {
    const thigh=v(side*hipWidth*.145,hip.y,hip.z);
    // From the belly, the thighs open outward and the sneakers extend behind
    // the ankles with the soles up. One relaxed bent knee adds asymmetry.
    const prone=pose===3;
    const curl=prone&&variant!==0&&side===(variant===1?1:-1);
    const shin=prone?(curl?317:269):config.shin;
    const legYaw=prone?-side*(.12+.065*variant):side*config.spread;
    const shinYaw=prone?-side*(curl?.30:.12):-side*(config.fold??0);
    const knee=extend(thigh,tall*.208,config.thigh+(prone&&curl?5:0),legYaw);
    const ankle=extend(knee,tall*.206,shin,shinYaw);
    if(person.shorts){
      const hem=thigh.clone().lerp(knee,.77);
      limb(pants,thigh,hem,w*.157,w*.168,'thigh',{denim:true});
      limb(skin,hem.clone().lerp(thigh,.06),knee,w*.123,w*.132,'thigh');
    }else limb(pants,thigh,knee,w*.151,w*.160,'thigh',{denim:true});
    orb(person.shorts?skin:pants,knee,w*.101,w*.100,w*.102);
    limb(person.shorts?skin:denim,knee,ankle,w*.105,w*.105,'calf',{denim:!person.shorts});
    const flatLegs=pose===4||config.label==='sitting with legs out';
    const kneeling=config.label==='kneeling';
    const crossLegs=config.label==='sitting cross-legged';
    const pitch=prone?Math.PI+(curl?.54:-.08):flatLegs?-.99-side*.055:crossLegs?-.22:kneeling?.32:0;
    const yaw=prone?shinYaw:kneeling?Math.PI+side*.12:
      crossLegs?Math.atan2(ankle.x-knee.x,ankle.z-knee.z):side*.11;
    const collar=v(0,tall*.024,-tall*.031).applyAxisAngle(v(1,0,0),pitch).applyAxisAngle(v(0,1,0),yaw);
    feet.push({point:ankle.clone().sub(collar),ankle,pitch,yaw});
    if(reaching) orb(pants,knee,w*.115,w*.122,w*.118);
    const socket=v(side*upperWidth*.31,shoulder.y,shoulder.z);
    let elbow,wrist;
    if(role?.hands?.[side===1?1:0]) {
      [elbow,wrist]=reachArm(socket,role.hands[side===1?1:0],v(side*.86,-.40,-.34),tall*.151,tall*.137);
    } else if(pose===4){
      const raised=side===1||prop==='book';
      const grip=raised?v(side*w*.22,shoulder.y+tall*.183,shoulder.z+tall*.065):
        v(side*w*.41,shoulder.y-tall*.005,shoulder.z+tall*.13);
      [elbow,wrist]=reachArm(socket,grip,v(side*.9,.03,.53),tall*.151,tall*.137);
    } else if(prop==='cat'){
      const grip=v(.095*side,shoulder.y-tall*.17,shoulder.z+tall*.14);
      [elbow,wrist]=reachArm(socket,grip,v(side*.83,-.46,-.30),tall*.151,tall*.137);
    } else if(activity.held && pose!==3 && (side===1||prop==='binoculars')){
      const binoculars=prop==='binoculars';
      const target=v(side*(binoculars?.039:w*.25),binoculars?head.y+headRadius*.11:
        shoulder.y-tall*(prop==='plane'||prop==='blaster'?.062:.12),
      binoculars?head.z+headRadius*.85+.050:shoulder.z+tall*(prop==='blaster'?.213:.157));
      if(prop==='bubbles')target.copy(headPoint(0,-headRadius*.366,headRadius*.79)).add(v(w*.109,-.059,.077));
      [elbow,wrist]=reachArm(socket,target,v(side*.78,-.53,-.32),tall*.151,tall*.137);
    } else if(bucket) {
      const ground=ankle.y-tall*.054;
      const grip=bucket.radius*.56;
      const target=side===1?v(bucket.x+bucket.radius*.21,ground+bucket.height+.014,bucket.z+.013):
        v(bucket.x-grip,ground+bucket.height+bucket.radius*bucket.lean*.78,bucket.z-.01);
      [elbow,wrist]=reachArm(socket,target,v(side*.83,-.081,-.55),tall*.151,tall*.137);
    } else if(reaching){
      const ground=ankle.y-tall*.054;
      const target=v(prop==='pinecone'&&side===-1?thigh.x:side*propSizes[prop][0]*propScale*.40,
        prop==='pinecone'&&side===-1?knee.y+.033:ground+contact[1]*propScale+.011,
        prop==='pinecone'&&side===-1?knee.z-.026:propZ+contact[2]*propScale);
      [elbow,wrist]=reachArm(socket,target,v(side*.85,-.13,-.51),tall*.151,tall*.137);
    } else if(pose===3){
      const drop=socket.y+tall*.05-w*.084,dx=side*tall*(.033+.009*variant);
      elbow=v(socket.x+dx,socket.y-drop,socket.z+Math.sqrt(Math.max(0,(tall*.151)**2-drop*drop-dx*dx)));
      const dy=tall*.008,sideStep=-side*tall*(.045+.011*variant);
      wrist=v(elbow.x+sideStep,elbow.y+dy,elbow.z+Math.sqrt((tall*.137)**2-sideStep*sideStep-dy*dy));
      if(side===1&&!role?.hands){
        const wristY=activity.held?wrist.y+.012:Math.max(wrist.y,-tall*.065+contact[1]*propScale+.008);
        [elbow,wrist]=reachArm(socket,v(wrist.x,wristY,wrist.z),v(.62,-.74,-.12),tall*.151,tall*.137);
      }
    } else {
      elbow=extend(socket,tall*.151,config.upper);
      wrist=extend(elbow,tall*.137,config.fore+(side===1&&variant===2?-8:0));
      if(pose===2&&side===1){
        const floor=Math.min(-tall*.055,ankle.y-tall*.054,knee.y-w*.102);
        const grip=v(w*.085,floor+contact[1]*propScale+.012,wrist.z+tall*.030);
        [elbow,wrist]=reachArm(socket,grip,v(.79,-.39,-.38),tall*.151,tall*.137);
      }else if(pose===2){
        const grip=thigh.clone().lerp(knee,.68).add(v(-w*.02,tall*.032,.012));
        [elbow,wrist]=reachArm(socket,grip,v(-.84,-.27,-.38),tall*.151,tall*.137);
      }
    }
    const armStart=components.length;
    limb(shirt,socket,socket.clone().lerp(elbow,.47),w*.125,w*.13,'sleeve');
    const longSleeve=person.longSleeves?shirt:skin;
    const cuff={sleeved:person.longSleeves};
    limb(longSleeve,socket.clone().lerp(elbow,.40),elbow,w*.092,w*.090,'arm',cuff);
    orb(longSleeve,elbow,w*.072,w*.076,w*.072,'elbow',cuff);
    limb(longSleeve,elbow,wrist,w*.085,w*.081,'forearm',cuff);
    orb(skin,wrist,w*.080,tall*.024,w*.085,'palm');
    const grip=v(side*w*.026,-tall*.012,reaching?-.004:tall*.006);
    for(let j=0;j<4;j++)orb(skin,wrist.clone().add(grip).add(v((j-1.5)*w*.037,0,tall*.010)),
      w*.020,tall*(.014-.002*Math.abs(j-1)),w*.027,'finger');
    orb(skin,wrist.clone().add(v(-side*w*.068,0,tall*.008)),w*.032,tall*.012,w*.036,'thumb');
    arms.push({start:armStart,end:components.length,socket,elbow,wrist,side});
    wrists.push(wrist);
    orb(skin,headPoint(side*headRadius*.80,-headRadius*.24,-headRadius*.13),
      headRadius*.16,headRadius*.23,headRadius*.15,'ear',{proxy:true});
  }
  for(const {point,ankle,pitch,yaw} of feet){
    orb(person.shorts?skin:pants,ankle,w*.074,tall*.026,w*.076,'ankle');
    orb(shirts[(person.shirt+3)%shirts.length],point,w*.126,tall*.034,tall*.065,'sneaker',{pitch,yaw});
  }
  for(const part of components){
    const {half,direction,pitch,yaw}=part;
    const fit=person.garmentFit?.[part.kind];
    if(fit)half.multiply(v(...fit));
    part.axes=[v(half.x,0,0),v(0,half.y,0),v(0,0,half.z)];
    if(direction){const q=new T.Quaternion().setFromUnitVectors(v(0,1,0),direction);part.axes.forEach(a=>a.applyQuaternion(q));}
    if(pitch)part.axes.forEach(a=>a.applyAxisAngle(v(1,0,0),pitch));
    if(yaw)part.axes.forEach(a=>a.applyAxisAngle(v(0,1,0),yaw));
  }
  const reach=(part,axis,sign)=>shapeSupport(part.kind,...part.axes.map(a=>sign*a[axis]));
  const bottom=Math.min(...components.map(p=>p.point.y-reach(p,'y',-1)));
  const top=Math.max(...components.map(p=>p.point.y+reach(p,'y',1)));
  const near=Math.min(...components.map(p=>p.point.z-reach(p,'z',-1)));
  const far=Math.max(...components.map(p=>p.point.z+reach(p,'z',1)));
  const scale=pose===0?tall/(top-bottom):child(person,0).scale;
  const center=(near+far)/2;
  const bounds=components.map(({point,axes,kind},index)=>{
    axes=axes.map(axis=>axis.clone().multiplyScalar(scale));
    const radius=axis=>Math.max(shapeSupport(kind,...axes.map(a=>a[axis])),shapeSupport(kind,...axes.map(a=>-a[axis])));
    return {x:point.x*scale,y:(point.y-bottom)*scale,z:(point.z-center)*scale,axes,kind,index,
      w:radius('x'),h:radius('y'),d:radius('z')};
  });
  const envelopes=[0,1,2,3].map(turn=>{
    const parts=solidParts(flatTarget(0,0,turn),{bounds});
    return {left:Math.min(...parts.map(p=>p.x-p.w)),right:Math.max(...parts.map(p=>p.x+p.w)),
      near:Math.min(...parts.map(p=>p.z-p.d)),far:Math.max(...parts.map(p=>p.z+p.d))};
  });
  const poseLabel=reaching?label:config.label??poses[pose];
  const toyX=reaching?0:wrists[1].x-contact[0]*propScale;
  const toyZ=reaching?propZ:wrists[1].z-contact[2]*propScale;
  return {...person,identity:person,role,age,cm,pose,poseLabel,activity,bucket,height:(top-bottom)*scale,
    depth:Math.max(-envelopes[0].near,envelopes[0].far),radius:Math.max(-envelopes[0].left,envelopes[0].right),
    head,headRadius,headPitch,headYaw,components,bottom,
    center,scale,toyX,toyZ,propScale,propHeight:propSizes[prop][1]*propScale,
    shoulder,wrists,arms,bodyWidth:w,bounds,envelopes,skin};
}
function makeKid(piece,expression='neutral') {
  const group=new T.Group();
  const rig=new T.Group();
  rig.position.set(0,-piece.bottom*piece.scale,-piece.center*piece.scale);
  rig.scale.setScalar(piece.scale);
  group.add(rig);
  const active=piece.role?.hands||piece.role?.shareToy?[]:piece.arms
    .filter(arm=>arm.side===1||piece.activity.prop==='balloon'||twoHands(piece.pose,piece.activity.prop));
  const channel=active.length?new Map(active.flatMap(arm=>Array.from({length:arm.end-arm.start},(_,i)=>
    [arm.start+i,arm.side===1?(i<3?'upper':'hand'):(i<3?'leftUpper':'leftHand')]))):null;
  for(const [index,part] of piece.components.entries()) {
    const mesh=bodyPart(rig,part,piece.outfit);
    if(piece.character)styleCharacterPart(mesh,part,piece.character);
    mesh.visible=!part.proxy;
    mesh.userData.silhouette=part.kind??true;
    if(part.kind==='head'||part.kind==='ear')mesh.userData.channel='head';
    if(channel?.has(index))mesh.userData.channel=channel.get(index);
  }
  if(piece.character)addCharacterClothes(rig,piece,piece.character);
  const face=new T.Group();face.position.copy(piece.head);face.rotation.set(piece.headPitch,piece.headYaw,0,'YXZ');
  face.userData.channel='head';
  rig.add(face);
  group.userData.speechMouth=face;
  const eyes=faceFeatures(face,{r:piece.headRadius,style:piece.hairStyle,eyeColor:piece.eyeColor,
    skin:piece.skin,hair:hairs[piece.hairColor??piece.palette],expression,
    glasses:piece.glasses,features:piece.features,type:piece.type,character:piece.character});
  group.userData.eyes=eyes;
  eyes.userData.channel='eyes';
  group.userData.rig=rig;
  group.userData.arms=active;
  if(!piece.role?.shareToy){
    if(piece.bucket)group.userData.foam=addBucket(rig,piece);
    else {
      const {prop,held}=piece.activity;
      const lightToys={beachball:0xffd14d,foamPage:0xb4a7dc,foamPlane:0xb4a7dc,foamTruck:0xb4a7dc,squeak:0x8ac8bc};
      const color=lightToys[piece.puzzleOutput]??shirts[(piece.shirt+2)%shirts.length].color.getHex();
      const item=makeProp(prop==='chalk'?'chalk-stick':prop,color,piece.propScale);
      item.userData.channel='toy';
      if(held){
        const grip=twoHands(piece.pose,prop)?piece.wrists[0].clone().lerp(piece.wrists[1],.5):piece.wrists[1];
        const anchor=v(...heldGrip[prop]).multiplyScalar(piece.propScale);
        if(piece.pose===4)item.rotation.x=prop==='book'?Math.PI-.22:-.20;
        if(prop==='doll'&&piece.pose===2)item.rotation.y=.93;
        item.position.copy(grip).sub(anchor.applyQuaternion(item.quaternion));
      }else{
        item.position.set(piece.toyX,piece.bottom,piece.toyZ);
        if(prop==='chalk'){
          const kit=makeProp('chalk',color,piece.propScale);
          kit.position.set(piece.toyX-.053,piece.bottom,piece.toyZ+.056);rig.add(kit);
        }
      }
      if(item.userData.detail)item.userData.detail.userData.channel='detail';
      if(item.userData.spin){
        item.userData.spin.userData.channel='spin';
        group.userData.rotor=item.userData.spin;
      }
      if(item.userData.foam){
        item.userData.foam.userData.channel='foam';
        group.userData.foam=item.userData.foam;
      }
      rig.add(item);
      group.userData.prop=item;
    }
  }
  group.updateMatrixWorld(true);
  const silhouette=[];
  group.traverse(part=>{
    if(part.userData.silhouette) silhouette.push({matrix:part.matrixWorld.clone(),kind:part.userData.silhouette});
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
function person(type,rng=Math.random) {
  const random=limit=>Math.floor(rng()*limit);
  return {type,palette:random(skins.length),hairStyle:random(7),shirt:random(shirts.length),
    shorts:rng()<.4,build:[.78,.91,1.04,1.21,1.39][random(5)],
    shoulders:[.88,1,1.12][random(3)],hips:[.88,1,1.12][random(3)],
    torsoDepth:[.87,1,1.16][random(3)],headBuild:[.96,1,1.05][random(3)],
    hairColor:random(hairs.length),eyeColor:random(4),outfit:random(6),features:random(3),glasses:rng()<.18,
    nickname:names[random(names.length)],line:random(4),
    variants:poses.map(()=>random(3)),activities:activities.map(list=>random(list.length)),phase:rng()*19};
}
function shuffle(items,rng=Math.random) {
  for(let i=items.length-1;i>0;i--) {
    const j=Math.floor(rng()*(i+1));
    [items[i],items[j]]=[items[j],items[i]];
  }
  return items;
}
// Deal a stable but shuffled lineup to demand the same sort of planning as a
// block-packing game. A same-lineup retry reuses this stream and its obstacles.
function crowd(seed) {
  let deck=[];
  const recent=[];
  const rng=seededRandom(seed);
  return ()=>{
    if(!deck.length)deck=shuffle(types.map((_,i)=>i),rng);
    const child=person(deck.pop(),rng);
    if(recent.includes(child.nickname)){
      const available=names.filter(name=>!recent.includes(name));
      child.nickname=available[Math.floor(rng()*available.length)];
    }
    recent.push(child.nickname);
    if(recent.length>4)recent.shift();
    return child;
  };
}
function seededRandom(seed){
  return ()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
}
function roundedPart(group,mat,x,y,z,w,h,d) {
  const mesh=new T.Mesh(sphere,mat);
  mesh.position.set(x,y,z);
  mesh.scale.set(w/2,h/2,d/2);
  group.add(mesh);
  return mesh;
}
// Batch the static body by material while keeping head and arm joints free
// to move. This keeps a driveway full of detailed children practical to draw.
function mergeAvatar(avatar,piece) {
  avatar.updateMatrixWorld(true);
  const {arms,eyes,prop,rig,rotor,foam}=avatar.userData;
  // Finale props keep their moving pieces and the incoming hit point. Give
  // them the same hand/pavement pivot as the props that can be batched flat.
  const articulated=Boolean(prop?.userData.receive);
  const propRotation=articulated?prop.getWorldQuaternion(new T.Quaternion()):null;
  const propScale=articulated?prop.getWorldScale(v()):null;
  const pivots={head:rig.localToWorld(piece.head.clone()),eyes:eyes.getWorldPosition(v())};
  if(eyes.userData.mouth)pivots.mouth=eyes.userData.mouth.getWorldPosition(v());
  for(const arm of arms){
    pivots[arm.side===1?'upper':'leftUpper']=rig.localToWorld(arm.socket.clone());
    pivots[arm.side===1?'hand':'leftHand']=rig.localToWorld(arm.elbow.clone());
  }
  if(prop?.userData.channel==='toy')pivots.toy=prop.getWorldPosition(v());
  if(prop?.userData.detail)pivots.detail=prop.userData.detail.getWorldPosition(v());
  if(rotor)pivots.spin=rotor.getWorldPosition(v());
  if(foam)pivots.foam=foam.getWorldPosition(v());
  const byMaterial=new Map();
  function collect(node,channel='body'){
    if(!node.visible||(articulated&&node===prop))return;
    channel=node.userData.channel??channel;
    if(node.geometry){
      if(!byMaterial.has(channel))byMaterial.set(channel,new Map());
      const materials=byMaterial.get(channel);
      if(!materials.has(node.material))materials.set(node.material,[]);
      const geo=node.geometry.clone().applyMatrix4(node.matrixWorld);
      const pivot=pivots[channel];
      if(pivot)geo.translate(-pivot.x,-pivot.y,-pivot.z);
      materials.get(node.material).push(geo);
    }
    for(const descendant of node.children)collect(descendant,channel);
  }
  collect(avatar);
  avatar.clear();
  delete avatar.userData.rig;delete avatar.userData.eyes;
  delete avatar.userData.arms;delete avatar.userData.prop;delete avatar.userData.rotor;delete avatar.userData.foam;
  delete avatar.userData.speechMouth;
  const motion={};
  for(const [key,pivot] of Object.entries(pivots)){
    const group=new T.Group();
    const parent=key==='eyes'||key==='mouth'?'head':
      key==='detail'||key==='spin'||key==='foam'&&pivots.toy?'toy':null;
    group.position.copy(pivot);
    if(parent&&motion[parent])group.position.sub(pivots[parent]);
    (motion[parent]??avatar).add(group);
    motion[key]=group;
  }
  for(const [channel,materials] of byMaterial){
    const target=motion[channel]??avatar;
    for(const [mat,parts] of materials){
      const indexed=parts[0].index!==null;
      const mixed=parts.some(geometry=>(geometry.index!==null)!==indexed);
      const compatible=mixed?parts.map(geometry=>geometry.index?geometry.toNonIndexed():geometry):parts;
      const geometry=mergeGeometries(compatible);
      if(mixed)for(const part of compatible)if(!parts.includes(part))part.dispose();
      for(const part of parts)part.dispose();
      if(geometry)target.add(new T.Mesh(geometry,mat));
    }
  }
  if(articulated){
    prop.position.set(0,0,0);
    prop.quaternion.copy(propRotation);
    prop.scale.copy(propScale);
    motion.toy.add(prop);
    motion.toy.userData.receive=prop.userData.receive;
    motion.toy.userData.catapult=prop.userData.catapult;
    motion.toy.userData.model=prop;
  }
  motion.toyRest=motion.toy?.position.clone();
  motion.detailRest=motion.detail?.position.clone();
  motion.foamRest=motion.foam?.position.clone();
  for(const arm of arms){
    const right=arm.side===1,upperNode=motion[right?'upper':'leftUpper'],handNode=motion[right?'hand':'leftHand'];
    const shoulder=upperNode.position.clone(),elbow=handNode.position.clone(),wrist=arm.wrist.clone().multiplyScalar(piece.scale)
      .add(v(0,-piece.bottom*piece.scale,-piece.center*piece.scale));
    motion[right?'arm':'leftArm']={shoulder,wrist,upper:elbow.clone().sub(shoulder),lower:wrist.clone().sub(elbow),upperNode,handNode};
  }
  avatar.userData.motion=motion;
  return avatar;
}
function drawKid(piece,target,previous,expression='neutral') {
  const group=mergeAvatar(makeKid(piece,expression),piece);
  if(target.base<.01){
    const shadow=new T.Mesh(groundDecal,groundShade);
    shadow.position.y=.002;shadow.scale.set(piece.radius*2.4,1,piece.depth*2.16);
    shadow.raycast=()=>{};group.add(shadow);
  }
  group.position.set(target.x,target.base,target.z);
  group.rotation.y=(target.turn??0)*Math.PI/2;
  if(previous) {
    clear(previous.group);
    kids.remove(previous.group);
  }
  kids.add(group);
  return {...placedChild(piece,target),group};
}
function placedChild(piece,target) {
  const {x,z,base,turn}=target;
  return {...piece,x,z,base,turn,parts:solidParts(target,piece)};
}
const groundDecal=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
groundDecal.userData.reusable=true;
const shadeCanvas=document.createElement('canvas');shadeCanvas.width=shadeCanvas.height=64;
const shadeContext=shadeCanvas.getContext('2d'),fade=shadeContext.createRadialGradient(32,32,0,32,32,32);
fade.addColorStop(0,'rgba(27,36,30,.35)');fade.addColorStop(.53,'rgba(27,36,30,.20)');fade.addColorStop(1,'rgba(27,36,30,0)');
shadeContext.fillStyle=fade;shadeContext.fillRect(0,0,64,64);
const groundShade=new T.MeshBasicMaterial({map:new T.CanvasTexture(shadeCanvas),transparent:true,depthWrite:false});
const ghostMaterials=new Map(),activeGhostMaterials=new Map();
let hovered=null;
const groupPreview=new T.Group();
root.add(groupPreview);
let shownPlan=null;
function ghostKid(piece,expression='neutral',active=false) {
  const preview=makeKid(piece,expression);
  const materials=active?activeGhostMaterials:ghostMaterials;
  const used=new Set();
  preview.traverse(mesh=>{
    if(!mesh.material)return;
    if(!materials.has(mesh.material)){
      const mat=mesh.material.clone();
      Object.assign(mat,{transparent:true,opacity:.58,depthWrite:false});
      materials.set(mesh.material,mat);
    }
    mesh.material=materials.get(mesh.material);mesh.renderOrder=6;
    if(active)used.add(mesh.material);
  });
  if(active){
    preview.userData.pulseMaterials=used;
    preview.userData.headRadius=piece.headRadius;
  }
  return preview;
}
function refreshCarry(plan=null) {
  if(shownPlan)for(const a of shownPlan.actors)if(a.original)a.original.group.visible=true;
  shownPlan=plan;
  groupPreview.clear();carry.clear();
  if(plan){
    for(const a of plan.actors.slice(0,-1)){
      a.original.group.visible=false;
      const ghost=ghostKid(a.piece,'laughing');
      ghost.position.set(a.target.x,a.target.base,a.target.z);
      ghost.rotation.y=a.target.turn*Math.PI/2;groupPreview.add(ghost);
    }
  }
  carry.add(ghostKid(plan?.piece??current(),plan?'laughing':'neutral',true));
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
  if(!suggestedTarget && pickedKid())return null;
  return point;
}
let suggestedTarget=null;
const partnerRing=new T.Mesh(new T.RingGeometry(.22,.242,32).rotateX(-Math.PI/2),
  new T.MeshBasicMaterial({color:0x8bdcff,depthTest:false,transparent:true,opacity:.82,side:T.DoubleSide}));
partnerRing.renderOrder=10;
partnerRing.visible=false;
root.add(partnerRing);
function comboHint(target) {
  const text=target?.actors?target.title+' · '+target.action:'';
  for(const id of ['comboHint','xrComboHint']){
    $(id).textContent=text;$(id).hidden=!text;
  }
  partnerRing.visible=Boolean(target?.actors && !driver && !tally && !auto);
  if(partnerRing.visible)partnerRing.position.set(target.partner.x,.021,target.partner.z);
}
function findCombo(piece) {
  // Try an existing pair first so the path to a third child is discoverable.
  const groups=[...parked].sort((a,b)=>(b.playgroup?.members.length??1)-(a.playgroup?.members.length??1));
  for(const partner of groups){
    const plan=groupFor(partner,piece);
    if(plan)return plan;
  }
  return null;
}
function previewCombo() {
  if(!parked.length||!roundInPlay()||auto||moveCheck||tally||driver||!root.visible)return;
  endGesture();
  if(suggestedTarget?.actors){
    commitPlacement(suggestedTarget,suggestedTarget.piece??current());aim(null);return;
  }
  const search=[current(),child(nextPerson,2),child(nextPerson,3)];
  for(const piece of new Set(search)){
    const target=findCombo(piece);
    if(!target)continue;
    suggestedTarget=target;
    frameSuggestion(target);
    aim(null);refresh();
    say(target.title+' · '+target.action+' Select Place playgroup to keep it.');
    return;
  }
  say('No shared playgroup fits this child here. Find a move can look for a solo spot.');
}
function frameSuggestion(target){
  if(mode!=='3d')return;
  const actors=target.actors??[{target,piece:target.piece??current()}];
  const x=actors.reduce((sum,a)=>sum+a.target.x,0)/actors.length;
  const z=actors.reduce((sum,a)=>sum+a.target.z,0)/actors.length;
  const height=Math.max(...actors.map(a=>a.target.base+a.piece.height));
  const extent=Math.max(...actors.map(a=>Math.hypot(a.target.x-x,a.target.z-z)+Math.max(a.piece.depth,a.piece.radius)));
  groupFocus={x,z,y:height*.41,distance:Math.max(2.45,height*2.3,extent*3.6)};
  setView();
}
function refreshComboControls() {
  for(const button of document.querySelectorAll('[data-combo]')) {
    button.hidden=!parked.length;
    button.disabled=Boolean(!roundInPlay() || auto || moveCheck || tally || driver || !root.visible);
    button.textContent=suggestedTarget?.actors?'Place playgroup':'Find playgroup';
    button.setAttribute('aria-pressed',String(Boolean(suggestedTarget?.actors)));
  }
}
// A touch preview stays on the pavement after the finger lifts. Pose and
// rotation can be adjusted independently, and only Place commits the preview.
// Desktop clicking and the immersive AR reticle keep their direct interaction.
function refreshTouchTools(){
  const show=touchInput&&roundInPlay()&&!driver&&!tally&&root.visible&&mode!=='xr'&&
    (mode==='3d'||marks.length===2);
  $('touchTools').hidden=!show;
  stage.dataset.touch=String(show);
  $('touchPlace').disabled=!show||!aimedTarget||Boolean(auto||moveCheck);
  $('touchPlace').textContent=aimedTarget?.actors?'Place group':'Place';
}

function aim(point) {
  hovered=point;
  carry.visible=Boolean(roundInPlay()&&(point||suggestedTarget)&&!auto&&!moveCheck&&!tally&&!driver&&root.visible);
  landing.visible=carry.visible;
  if(!carry.visible) {
    aimedTarget=null;
    refreshTouchTools();
    if(shownPlan)refreshCarry();
    comboHint(null);
    showVisibility();
    return;
  }
  const target=suggestedTarget??targetAt(point.x,point.z,current());
  const plan=target.actors?target:null;
  if(shownPlan!==plan){
    if(plan)endGesture();
    refreshCarry(plan);
  }
  const piece=target.piece??current();
  carry.position.set(target.x,target.base,target.z);
  carry.rotation.y=(target.turn??0)*Math.PI/2;
  landing.position.set(target.x,.017,target.z);
  const hidden=fits(target,piece);
  const valid=plan?true:hidden && free(target,piece);
  aimedTarget=valid?target:null;
  refreshTouchTools();
  comboHint(valid?target:null);
  landing.material.color.set(valid?0xc9f6ba:0xff827f);
  showVisibility(carry,valid,!hidden);
}
function cyclePose() {
  if(!roundInPlay()||tally||auto||moveCheck)return;
  const point=hovered??(touchInput?suggestedTarget:null);
  suggestedTarget=null;
  groupCache.clear();
  pose=(pose+1)%poses.length;
  refreshCarry();
  aim(point);
  refresh();
}
function rotatePiece() {
  if(!roundInPlay()||tally||auto||moveCheck)return;
  const point=hovered??(touchInput?suggestedTarget:null);
  suggestedTarget=null;
  facing=(facing+1)%4;
  aim(point);
  refresh();
}
function toggleKid(piece) {
  if(auto||moveCheck) return;
  if(tally) return;
  if(piece.playgroup){
    say(piece.playgroup.title+' · '+piece.playgroup.action);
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
  groupCache.clear();
  nextCheck=findMove(nextPerson,false);
  say(replacement.nickname+' · '+replacement.poseLabel+(fits(replacement,replacement)?' · hidden':' · visible'));
  refresh();
}
function pickedKid() {
  const picked=ray.intersectObjects(kids.children,true)[0]?.object;
  if(!picked) return null;
  const moving=gesture?.actors.find(a=>a.live.getObjectById(picked.id));
  if(moving)return moving.member;
  return parked.find(piece=>piece.group.getObjectById(picked.id));
}

function nearestSpace(piece=current(),rotate=false,vary=false,spacing=searchStep) {
  const spots=[];
  for(const turn of rotate?[0,1,2,3]:[facing]) {
    const {left,right,near,far}=piece.envelopes[turn];
    const minX=-sizes.width/2-left, maxX=sizes.width/2-right;
    if(minX>maxX)continue;
    const count=Math.max(1,Math.ceil((maxX-minX)/spacing));
    const columns=Array.from({length:count},(_,i)=>minX+(maxX-minX)*(i+.5)/count);
    if(vary)shuffle(columns);
    search: for(let z=-near+.002;z+far<=displayDepth;z+=spacing) {
      if(!fits(flatTarget(columns[0],z,turn),piece) && forwardSlope<=0)break;
      for(const x of columns) {
        const target=flatTarget(x,z,turn);
        if(!candidate(target,piece)) continue;
        spots.push(target);
        break search;
      }
    }
  }
  spots.sort((a,b)=>a.z-b.z);
  if(!vary || !spots.length)return spots[0]??null;
  return shuffle(spots.filter(spot=>spot.z<=spots[0].z+.5))[0];
}

function introduction(piece) {
  const n=piece.nickname,age=piece.age;
  const lines=['I’m '+n+'. I’m '+age+' years old.',n+', age '+age+'.',
    'My name is '+n+', and I’m '+age+'.','I’m '+age+' years old. My name is '+n+'.'];
  return lines[piece.line??0];
}
// The speech bubble belongs to the child in play. Project its mouth through
// the same camera to maintain that connection when the child lies or turns.
function updateSpeech() {
  const show=roundInPlay()&&!auto&&!tally&&!driver&&root.visible&&(mode==='3d'||marks.length===2);
  const bubble=$('speech');
  bubble.hidden=!show || mode==='xr';
  $('xrSpeech').hidden=!show || mode!=='xr';
  if(bubble.hidden) return;
  let left=50,top=26;
  let tail=0;
  if(carry.visible) {
    const {speechMouth,headRadius}=carry.children[0].userData;
    const p=speechMouth.localToWorld(v(0,-headRadius*.42,headRadius*.81)).project(camera);
    if(p.z>=-1 && p.z<=1) {
      const x=50*(p.x+1),inset=(bubble.offsetWidth/2+9)/screen.clientWidth*100;
      left=T.MathUtils.clamp(x,inset,100-inset);
      tail=T.MathUtils.clamp((x-left)*screen.clientWidth/100,-bubble.offsetWidth*.45,bubble.offsetWidth*.45);
      top=T.MathUtils.clamp(50*(1-p.y)-3.5,12,96);
    }
  }
  bubble.style.left=left+'%';
  bubble.style.top=top+'%';
  bubble.style.setProperty('--tail-x','calc(50% + '+tail+'px)');
  bubble.classList.toggle('aiming',carry.visible);
}
function updatePuzzleDriverSpeech(){
  const bubble=$('puzzleDriverSpeech');
  bubble.hidden=mode!=='3d'||!puzzle||puzzle.phase==='left'||puzzle.phase==='intro'||!bubble.firstChild;
  if(!bubble.hidden)bubble.toggleAttribute('data-in-seat',driver);
}
// Pulse the ghost and its marker on touch as a pending-placement cue without
// changing the model's size or hiding its fit against the edge of the wedge.
function updateGhost(time){
  if(!carry.visible)return;
  const pulse=touchInput&&!reducedMotion.matches?(1+Math.sin(time*.0039))*.5:.35;
  for(const mat of carry.children[0].userData.pulseMaterials)mat.opacity=.50+pulse*.23;
  landing.scale.setScalar(1+pulse*.09);
}

let auto=null;
let moveCheck=null;
let nextCheck=null;
let demoFramed=false;
let ending=null;
let usedAuto=false;
let roundRecord='';
let estimate=null;
let puzzle=null;
let packingPreset;
const puzzleProgressKey='blind-zone-campaign';
const nextCastLine=new Map();
let unlockedPuzzle=0;
try{unlockedPuzzle=Math.max(0,puzzles.findIndex(level=>level.vehicle===localStorage.getItem(puzzleProgressKey)));}catch{}
const puzzleAim=new T.Mesh(new T.RingGeometry(.83,1,48).rotateX(-Math.PI/2),
  new T.MeshBasicMaterial({color:0xffc565,transparent:true,opacity:.83,depthWrite:false,side:T.DoubleSide}));
const chainVisuals=createChainVisuals(root);
const puzzleActivity=createPuzzleActivity();
root.add(puzzleAim);
puzzleAim.visible=false;
for(const [index,level] of puzzles.entries())$('puzzleLevel').add(new Option(level.name,index));

function puzzleFit(piece,target,others,hidden=true){
  const h=pieceEnvelope(piece,target.turn);
  if(target.x+h.left< -sizes.width/2||target.x+h.right>sizes.width/2||
    target.z+h.near<0||target.z+h.far>displayDepth||(hidden&&!fits(target,piece)))return false;
  let parts;
  return others.every(other=>{
    if(other===piece)return true;
    const o=pieceEnvelope(other,other.turn);
    if(target.x+h.right<=other.x+o.left||target.x+h.left>=other.x+o.right||
      target.z+h.far<=other.z+o.near||target.z+h.near>=other.z+o.far)return true;
    return !collides(parts??=solidParts(target,piece),other.parts);
  });
}
// Each sampled target is tried once per shape. A gap that can't fit a child
// won't open up as the board gets more crowded.
function* puzzleTargets(piece){
  const spacing=.075,end=Math.min(displayDepth,blindDistance(0));
  for(let front=.003;front<end;front+=spacing){
    for(const [turn,hull] of piece.envelopes.entries()){
      const left=-sizes.width/2-hull.left+.003,right=sizes.width/2-hull.right-.003;
      const z=front-hull.near;
      if(left>right||z+hull.far>end||!fits(flatTarget(left,z,turn),piece))continue;
      const columns=Math.max(1,Math.ceil((right-left)/spacing));
      for(let col=0;col<=columns;col++)yield flatTarget(left+(right-left)*col/columns,z,turn);
    }
  }
}
function puzzleFinish(piece,level,others){
  // Score the thing the driver actually notices. The child only needs room
  // to rise when their body, rather than a prop, breaks the hood sightline.
  const goal=level.actors.at(-1);
  const route=vehiclePayoffRoute(goal.payoff,coachwork.userData,eye());
  if(route)return route.sight.y>forwardCeiling(route.sight.z)?{route}:null;
  if(goal.payoff==='beanstalk'){
    const pot=atJoint({piece,target:piece},v(piece.toyX,piece.bottom+.07,piece.toyZ));
    return pot.y+beanstalkHeight>forwardCeiling(pot.z)?{pot}:null;
  }
  const standing=child(piece,0),rise=goal.jump??0;
  // Kelly turns toward the seated driver as she stands. Reserve that stance
  // with the others so the sign can go up in a crowded driveway.
  const grounded=goal.payoff==='placard'?{...piece,turn:turnToward(piece,eye())}:piece;
  const target={...grounded,base:piece.base+rise};
  if(!puzzleFit(standing,grounded,others,false)||fits(target,standing)||(rise&&!fits(grounded,standing)))return null;
  return {standing,grounded,target,rise};
}
function makePuzzleLayout(level){
  const rng=seededRandom(level.seed);
  // Fit the authored actors at rest and in their reserved turns before
  // adding extras. Reserve the goal's standing or jumping space as well,
  // so the crowded driveway leaves a way to perform the final reaction.
  const planned=[],solution=[];
  const activeToys=new Set(Object.values(reactionProps));
  function puzzlePerson(type,pose,kind,character,toy){
    const profile=namedCast[character],bodyType=profile?.type??type;
    const identity=person(bodyType,rng);
    if(profile){
      const seed=[...character].reduce((code,letter)=>Math.imul(code,31)+letter.charCodeAt(0),7);
      Object.assign(identity,person(bodyType,seededRandom(seed)),{shorts:false,glasses:false},profile.look,
        {character,nickname:profile.name});
    }
    const prop=toy??(kind==='watering'?reactionProps[kind]:profile?.prop??reactionProps[kind]);
    if(prop){
      identity.puzzleToy=prop;
      identity.puzzleLabel=kind==='watering'?'Watering her seedlings':toy==='bubbles'?'Blowing bubbles':profile?.action;
      identity.puzzlePose=pose;
    }else for(const stance of [0,pose]){
      const options=activities[stance];
      if(activeToys.has(options[identity.activities[stance]][0])){
        identity.activities[stance]=options.findIndex(([toy])=>!activeToys.has(toy));
      }
    }
    return identity;
  }
  const actors=[...level.actors,...(level.decoys??[])];
  for(const {name,kind,type,x,z,turn,solved=turn,accepts,output,cue,response,recap,pose=3,character,toy,payoff} of actors){
    const identity=puzzlePerson(type,pose,kind,character,toy);
    identity.nickname=name;
    const piece=child(identity,pose);
    const initial=flatTarget(x,z,turn),goal=flatTarget(x,z,solved);
    if(!puzzleFit(piece,initial,planned)||!puzzleFit(piece,goal,solution))return null;
    const reaction={puzzleKind:kind,puzzleInput:accepts,puzzleOutput:output,puzzleCue:cue,puzzleResponse:response,puzzleRecap:recap,puzzlePayoff:payoff};
    planned.push({...placedChild(piece,initial),...reaction});
    solution.push({...placedChild(piece,goal),...reaction});
  }
  const goalIndex=level.actors.length-1,last=solution[goalIndex];
  const finish=puzzleFinish(planned[goalIndex],level,planned.filter((_,index)=>index!==goalIndex));
  const solvedFinish=puzzleFinish(last,level,solution.filter(actor=>actor!==last));
  if(!finish||!solvedFinish)return null;
  const reserved=[...planned,...solution];
  if(solvedFinish.standing)reserved.push(placedChild(solvedFinish.standing,solvedFinish.grounded));
  if(finish.rise)reserved.push(placedChild(finish.standing,finish.target));
  const route=planned.map((actor,index)=>({...actor,aimedAt:index<goalIndex?index+1:undefined}));
  if(traceReaction(route).outcome!=='finish')return null;
  const links=level.actors.slice(0,-1).map((_,from)=>[from,from+1,from-1]);
  for(const detour of level.detours??[]){
    const from=planned.findIndex(actor=>actor.nickname===detour.from),to=planned.findIndex(actor=>actor.nickname===detour.to);
    if(from<0||to<0)return null;
    const branch=route.slice();
    branch[from]={...route[from],aimedAt:to};
    if(traceReaction(branch).next!==to)return null;
    links.push([from,to,from-1]);
    if(detour.mismatch){
      const next=planned.findIndex(actor=>actor.nickname===detour.mismatch);
      branch[to]={...branch[to],aimedAt:next};
      if(traceReaction(branch).outcome!=='mismatch')return null;
      links.push([to,next,from]);
    }
  }
  // Adding a closer bystander can push a needed target out of the four aim
  // markers. Keep both the winning route and intentional dead ends reachable.
  const connected=board=>links.every(([from,to,previous])=>nearbyTargets(board,from,previous).includes(to));
  if(!connected(planned))return null;
  function reserveBystander(piece,target){
    if(!puzzleFit(piece,target,reserved))return null;
    const extra={...placedChild(piece,target),puzzleKind:'play'};
    if(!connected([...planned,extra]))return null;
    planned.push(extra);reserved.push(extra);
    return extra;
  }
  // Give the recurring characters a place before filling gaps with extras.
  for(const character of level.guests??[]){
    const {type}=namedCast[character];
    const placed=[3,2].some(pose=>{
      const piece=child(puzzlePerson(type,pose,'play',character),pose);
      for(const target of puzzleTargets(piece))if(reserveBystander(piece,target))return true;
      return false;
    });
    if(!placed)return null;
  }
  // Cycle through body shapes until none fits the remaining sampled space.
  const shapes=[[2,3],[1,2],[0,4],[1,4],[0,2],[0,3],[0,2],[0,3],
    [0,1],[0,2],[0,2],[0,2],[0,4],[0,4]];
  const fillers=shapes.map(([type,pose])=>{
    const piece=child(puzzlePerson(type,pose,'play'),pose);
    return {piece,targets:puzzleTargets(piece)};
  });
  const puzzleNames=[...names,...'Alba Anya Ben Cam Cato Cleo Dani Eden Emi Finn Gemma Hugo Izzy Jo Kian Kit Lara Lou Mae Mira Nia Ola Oona Pip Quin Rae Rumi Suki Taj Tess Val Wren Zara'.split(' ')];
  const nicknames=shuffle(puzzleNames.filter(name=>!planned.some(child=>child.nickname===name)),rng);
  while(fillers.length){
    const filler=fillers.shift(),{piece,targets}=filler;
    let next;
    while(!(next=targets.next()).done){
      const extra=reserveBystander(piece,next.value);
      if(!extra)continue;
      extra.nickname=nicknames.shift()??('Child '+(planned.length+1));
      fillers.push(filler);
      break;
    }
  }
  return planned;
}
function setPuzzleControls(active){
  for(const id of ['puzzleToolbar','puzzleHeader','puzzleControls'])$(id).hidden=!active;
  for(const id of ['sceneVehicle','packingControls','vehicleSetup','bestScore'])$(id).hidden=active;
  puzzleFullscreen.setAvailable(active);
  if(active)renderer.domElement.setAttribute('aria-describedby','puzzleRotateInstruction puzzleTutorialNote puzzleKeyboardHint');
  else renderer.domElement.removeAttribute('aria-describedby');
  stage.closest('.layout').toggleAttribute('data-puzzle',active);
  if(!active){
    $('puzzleBrief').hidden=true;
    $('puzzleEndpoints').hidden=true;
    $('puzzleGuide').hidden=true;
    $('puzzleAimMarks').hidden=true;
    $('puzzleAimMarks').replaceChildren();
    $('puzzleTutorialCue').hidden=true;
    screen.removeAttribute('data-aiming');
    setPuzzleDriverLine('');
    $('puzzleDriverSpeech').hidden=true;
  }
}
function startPuzzle(index){
  $('puzzleReview').close();
  setPuzzleDriverLine('');
  gameAudio.stopPhone();
  gameAudio.setUrgency(0);
  clearPuzzleReaction();
  puzzleYard.reset({level:index,seed:puzzles[index].seed});
  if(puzzle)puzzleActivity.clear();
  const level=puzzles[index];
  const introAccepted=puzzle?.index===index&&puzzle.introAccepted===true;
  const previousTrail=puzzle?.index===index?puzzle.trail:[];
  if(!puzzle)packingPreset={name:profile.name,height:$('difficulty').value,
    measurements:$('preset').value==='custom'?{...sizes}:null,eye:baselineEye};
  puzzle=null;
  puzzleAim.visible=false;
  roundStarted=false;
  $('difficulty').value='medium';
  choose(level.vehicle);
  const layout=makePuzzleLayout(level);
  if(!layout){
    leavePuzzle();
    say('This puzzle layout is unavailable.');
    return;
  }
  clear(streetProps);obstacles=[];
  parked=layout.map(spec=>drawKid(spec,spec));
  // The mission counts everyone who started in the blind zone, including
  // the child who might rise into view to stop the driver.
  const hiddenAtStart=hiddenKids().length;
  const boardEnd=Math.max(...parked.map(piece=>piece.z+piece.envelopes[piece.turn].far));
  const boardHeight=Math.max(...parked.map(piece=>piece.height))+.12;
  const vehicleBounds=new T.Box3().setFromObject(coachwork,true);
  if(index!==puzzles.length-1)vehicleBounds.min.z=Math.max(vehicleBounds.min.z,driverHead.position.z-.55);
  const startIndex=0;
  const goalIndex=level.actors.length-1;
  const finish=level.actors[goalIndex];
  const goalPose=puzzleFinish(parked[goalIndex],level,parked.filter((_,i)=>i!==goalIndex));
  const goalSpace=goalPose.standing?[...solidParts(goalPose.grounded,goalPose.standing),...solidParts(goalPose.target,goalPose.standing)]:[];
  const tutorial=level.tutorial?.map(({target,note})=>({index:parked.findIndex(piece=>piece.nickname===target),note}));
  puzzle={index,level,boardEnd,boardHeight,vehicleBounds,startIndex,goalIndex,hiddenAtStart,selected:startIndex,moved:false,
    phase:'intro',introAccepted,deadline:null,goalSpace,tutorial,tutorialStep:0,
    call:phoneCall(),beat:-1,trail:previousTrail,active:new Set(),discovered:new Set(),nearby:[],marks:[],
    toyCount:level.actors.length+(level.decoys?.length??0)-1};
  $('puzzleAimMarks').replaceChildren();
  setPuzzleControls(true);
  $('puzzlePatience').hidden=Boolean(tutorial)||index>=2;
  $('patience').value=1;
  $('puzzleLevel').value=index;
  $('puzzleGoal').textContent=`Get ${finish.name} to ${finish.goal}.`;
  $('puzzleHiddenCount').textContent=hiddenAtStart;
  $('puzzleGoalName').textContent=finish.name;
  $('puzzleGoalPin').setAttribute('aria-label',`Goal. ${finish.name}.`);
  $('puzzleKeyboardHint').textContent=tutorial?'Press Enter to follow the prompt. Press Backspace at the gold arrow to go back.':
    'Use arrow keys to choose a target and Enter to aim. Press Backspace to go back one kid.';
  updatePuzzleYardProgress();
  azimuth=Math.min(.86,.45*camera.aspect);altitude=.97;
  $('puzzleStatus').textContent='';
  $('puzzleTrail').hidden=true;
  $('puzzleCharacter').hidden=true;
  const {host,line}=level.intro;
  $('puzzleBriefPortrait').src=`./cast/${host}.webp`;
  $('puzzleBriefName').textContent=namedCast[host].name;
  $('puzzleBriefLine').textContent=`“${line.replace('{count}',hiddenAtStart)}”`;
  $('acceptPuzzleBrief').textContent=tutorial?'Start tutorial':'Start level';
  $('puzzleBrief').hidden=introAccepted;
  updatePuzzleTargets();
  refresh();setView();
  updatePuzzlePause();
  if(!stage.hasAttribute('data-immersive'))stage.scrollIntoView({block:'start'});
  focusPuzzle();
}
function focusPuzzle(){
  const entry=puzzle?.phase==='intro'&&!puzzle.introAccepted?$('acceptPuzzleBrief'):renderer.domElement;
  entry.focus({preventScroll:true});
}
function leavePuzzle(){
  $('puzzleReview').close();
  gameAudio.stopPhone();
  clearPuzzleReaction();
  puzzleActivity.clear();
  puzzleYard.reset();
  puzzle=null;
  puzzleAim.visible=false;
  setPuzzleControls(false);
  $('driver').disabled=false;
  $('difficulty').value=packingPreset.height;
  azimuth=.66;altitude=.42;
  choose(packingPreset.name);
  if(packingPreset.measurements){
    Object.assign(sizes,packingPreset.measurements);
    baselineEye=packingPreset.eye;
    $('preset').value='custom';
    for(const [key] of fields)$(key).value=(sizes[key]/.3048).toFixed(3);
    rebuild(true);
  }
  restartRound(false);
}
function updatePuzzleEndpointPins(){
  const overlay=$('puzzleEndpoints');
  const opening=puzzle?.phase==='intro'||puzzle?.phase==='setup'&&puzzle.winAt==null&&!puzzle.moved&&!puzzle.tutorial;
  overlay.hidden=!opening||driver||mode!=='3d';
  if(overlay.hidden)return;
  const {clientWidth:width,clientHeight:height}=screen;
  const pin=$('puzzleGoalPin'),point=puzzleHead(parked[puzzle.goalIndex]).project(camera);
  pin.hidden=Math.abs(point.x)>1||Math.abs(point.y)>1||Math.abs(point.z)>1;
  if(pin.hidden)return;
  const x=(point.x+1)*width/2,y=(1-point.y)*height/2;
  const margin=pin.offsetWidth+17,verticalInset=pin.offsetHeight/2+4;
  const labelY=T.MathUtils.clamp(y,verticalInset,height-verticalInset);
  pin.dataset.side=width-x<margin?'left':'right';
  pin.style.left=x+'px';
  pin.style.top=labelY+'px';
  pin.style.setProperty('--pin-tail-offset',y-labelY+'px');
}
function updatePuzzleYardProgress(){
  const count=puzzle.discovered.size;
  const full=count===puzzle.toyCount&&puzzle.phase==='seen';
  const hint=puzzle.phase==='setup'?' · Fill the yard for a star.':'';
  $('puzzleYardProgress').textContent=`Yard toys ${count}/${puzzle.toyCount}`+hint;
  $('puzzleYardStar').hidden=!full;
}
function discoverPuzzleToys(indices){
  // Backtracking can undo an aim, while the yard keeps the credit for an
  // activated child. Exploring a dead end can still earn the yard star.
  const before=puzzle.discovered.size;
  for(const index of indices){
    if(puzzle.discovered.has(index))continue;
    const piece=parked[index];
    const payoff=index===puzzle.goalIndex?puzzle.level.actors[index].payoff:null;
    puzzleYard.add(index,piece.puzzleKind,{prop:piece.activity.prop,payoff});
    if(index!==puzzle.startIndex)puzzle.discovered.add(index);
  }
  if(puzzle.discovered.size!==before)updatePuzzleYardProgress();
}
function updatePuzzleCall(progress){
  if(!$('puzzlePatience').hidden)$('patience').value=1-T.MathUtils.clamp(progress,0,1);
  const beat=Math.min(puzzle.call.length-1,Math.floor(Math.max(0,progress)*puzzle.call.length));
  if(beat===puzzle.beat)return;
  puzzle.beat=beat;
  puzzle.urgency=Math.floor(4*beat/puzzle.call.length);
  const [caller,reply]=puzzle.call[beat];
  gameAudio.setUrgency(beat/(puzzle.call.length-1));
  gameAudio.phone(puzzle.urgency,caller.length+reply.length);
  setPuzzleDriverLine(reply);
}
function setPuzzleDriverLine(line,transcribe=true){
  const bubble=$('puzzleDriverSpeech'),quote=line?`“${line}”`:'';
  if(bubble.textContent===quote)return;
  if(line&&transcribe){
    // Reserve the final line breaks up front. The words appear in order
    // while the inset and the width stay steady beside the aiming targets.
    const words=quote.split(' '),delay=Math.min(62,640/words.length);
    bubble.replaceChildren(...words.flatMap((word,index)=>{
      const span=document.createElement('span');
      span.textContent=word;
      span.style.animationDelay=`${index*delay}ms`;
      return index?[' ',span]:[span];
    }));
  }else bubble.textContent=quote;
  // Read the complete caption as one announcement.
  $('puzzleDriverAnnouncement').textContent=quote;
  if(line)popPuzzleText(bubble);
}
function popPuzzleText(element){
  if(reducedMotion.matches)return;
  for(const animation of element.getAnimations())if(animation.id==='puzzle-text')animation.cancel();
  element.animate([{scale:.97,opacity:.81},{scale:1.022,opacity:1,offset:.64},{scale:1,opacity:1}],
    {duration:230,easing:'ease-out'}).id='puzzle-text';
}
function nextPuzzleLevel(){
  return puzzle.phase==='seen'&&puzzle.index+1<puzzles.length?puzzle.index+1:null;
}
function advancePuzzle(){
  const next=nextPuzzleLevel();
  if(next!==null)startPuzzle(next);
}
function showPuzzleReviewChain(won){
  const {steps,outcome}=puzzle.plan;
  // The last aimed handoff can be a mismatch or run out of time. Recount
  // completed reactions and describe that attempt separately from them.
  const interrupted=!won&&['mismatch','loop','finish'].includes(outcome);
  const completed=interrupted?steps.slice(0,-1):steps;
  const actors=steps.length?[parked[puzzle.startIndex],...completed.map(({to})=>parked[to])]:[];
  const lines=actors.map(actor=>actor.puzzleRecap?`${actor.nickname} ${actor.puzzleRecap}`:reactionSuccess(actor));
  $('puzzleReview').toggleAttribute('data-long-chain',lines.length>=5);
  const list=$('puzzleReviewSteps');
  list.replaceChildren(...lines.map(line=>{
    const item=document.createElement('li');
    item.textContent=line;
    return item;
  }));
  list.hidden=lines.length===0;
  const attempt=$('puzzleReviewAttempt');
  const last=interrupted?steps.at(-1):null;
  let summary=steps.length?'':'The chain stopped before the first reaction.';
  if(last){
    const target=parked[last.to];
    if(outcome==='mismatch')summary=reactionFailure(parked[last.from],target);
    else if(outcome==='loop')summary=`The reaction circled back to ${target.nickname}.`;
    else if(outcome==='finish')summary=`The driver left before ${target.nickname} could finish the chain.`;
  }
  attempt.textContent=summary;
  attempt.hidden=!summary;
  $('puzzleReviewHint').hidden=won;
  if(won)return;

  const sender=parked[puzzle.selected];
  const previous=parked[puzzle.previous];
  let hint=reactionHint(sender);
  if(outcome==='finish'&&last)hint=puzzle.winAt!=null?`Can you get to ${parked[last.to].nickname} before the driver leaves?`:
    `Is there a turn that leaves room for ${parked[last.to].nickname} to finish?`;
  else if(previous&&!puzzleCanContinue(sender))hint=`Follow the gold arrow back to ${previous.nickname} and try another branch.`;
  $('puzzleReviewHintText').textContent=hint;
}
function showPuzzleReview(){
  const won=puzzle.phase==='seen';
  const review=$('puzzleReview');
  const name=parked[puzzle.goalIndex].nickname;
  const vehicle=puzzle.level.name.split(' · ')[1];
  const hidden=won?puzzle.hiddenAtStart:hiddenKids().length;
  const kids=hidden===1?'kid':'kids';
  review.dataset.outcome=won?'seen':'left';
  $('puzzleReviewTitle').textContent=won?(puzzle.index===puzzles.length-1?'Final boss cleared':'Level complete'):'The driver left';
  $('puzzleReviewCount').textContent=won?`${hidden} hidden ${kids} protected.`:`${hidden} ${kids} still hidden.`;
  $('puzzleReviewOutcome').textContent=won?`${name} got the driver’s attention before the ${vehicle} moved.`:
    `From behind the ${vehicle}’s hood, the driveway looked empty.`;
  const count=puzzle.discovered.size;
  $('puzzleReviewYard').textContent=(won&&count===puzzle.toyCount?'★ Yard full · ':'')+`Yard toys ${count}/${puzzle.toyCount}`;
  showPuzzleReviewChain(won);
  const next=nextPuzzleLevel(),nextButton=$('puzzleReviewNext'),retry=$('puzzleReviewRetry');
  nextButton.hidden=next===null;
  if(next!==null)nextButton.textContent='Next level · '+puzzles[next].name.split(' · ')[1];
  const advance=won&&next!==null;
  nextButton.classList.toggle('primary',advance);
  retry.classList.toggle('primary',!advance);
  review.showModal();
  review.scrollTop=0;
  (advance?nextButton:retry).focus({preventScroll:true});
}
function dismissPuzzleReview(){
  $('puzzleReview').close();
  $('puzzleResult').focus({preventScroll:true});
}
function showPuzzleCharacter(piece,line){
  const profile=namedCast[piece.character],caption=$('puzzleCharacter');
  // Keep the last cast line available to read while the chain visits extras.
  if(!profile){puzzle.castCaption=null;return;}
  caption.hidden=false;
  // A new visit gets the next line. Rendering again keeps the current one.
  if(line==null&&puzzle.castCaption?.piece!==piece){
    const index=nextCastLine.get(piece.character)??0;
    puzzle.castCaption={piece,line:profile.lines[index]};
    nextCastLine.set(piece.character,(index+1)%profile.lines.length);
  }
  const portrait=`./cast/${piece.character}.webp`;
  if($('puzzlePortrait').getAttribute('src')!==portrait)$('puzzlePortrait').src=portrait;
  $('puzzleCharacterName').textContent=`${piece.nickname} · ${piece.identity.puzzleLabel??profile.action}`;
  $('puzzleCharacterLine').textContent=`“${line??puzzle.castCaption.line}”`;
}
function turnToward(piece,target){
  return (Math.atan2(target.x-piece.x,target.z-piece.z)/(Math.PI/2)+4)%4;
}
function currentTutorialStep(){
  return puzzle.tutorial?.[puzzle.tutorialStep];
}
function puzzleCanContinue(sender){
  const path=new Set(puzzle.plan.steps.map(({from})=>from));
  const signal=sender.puzzleOutput??sender.puzzleKind;
  return puzzle.nearby.some(index=>!path.has(index)&&parked[index].puzzleInput===signal);
}
function updatePuzzleTargets(){
  puzzle.nearby=nearbyTargets(parked,puzzle.selected,puzzle.previous);
  if(puzzle.previous!=null)puzzle.nearby.push(puzzle.previous);
  // The walkthrough uses real moves, with a single choice at each step.
  if(puzzle.tutorial){
    const wanted=currentTutorialStep()?.index;
    puzzle.nearby=puzzle.nearby.filter(index=>index===wanted);
  }
}
function puzzleHead(piece){
  return atJoint({piece,target:piece},piece.head);
}
function updatePuzzleAimMarks(){
  const layer=$('puzzleAimMarks'),cue=$('puzzleTutorialCue');
  const editable=puzzle?.phase==='setup'&&puzzle.winAt==null&&!driver&&mode==='3d';
  screen.toggleAttribute('data-aiming',editable);
  layer.hidden=!editable;
  if(layer.hidden){cue.hidden=true;return;}
  const indices=puzzle.nearby;
  for(let i=puzzle.marks.length;i<indices.length;i++){
    const node=document.createElement('span');
    node.className='puzzle-aim-mark';
    layer.append(node);
    puzzle.marks.push({node});
  }
  const {clientWidth:width,clientHeight:height}=screen;
  const teaching=currentTutorialStep()?.index;
  let demonstration;
  for(const [slot,mark] of puzzle.marks.entries()){
    const index=indices[slot];
    const point=index===undefined?null:puzzleHead(parked[index]).project(camera);
    mark.index=index;
    mark.node.hidden=!point||Math.abs(point.x)>1||Math.abs(point.y)>1||Math.abs(point.z)>1;
    if(mark.node.hidden)continue;
    mark.x=(point.x+1)*width/2;
    mark.y=(1-point.y)*height/2;
    mark.node.style.left=`${mark.x}px`;
    mark.node.style.top=`${mark.y}px`;
    mark.node.toggleAttribute('data-back',index===puzzle.previous);
    mark.node.toggleAttribute('data-focus',index===puzzle.keyFocus);
    if(index===teaching)demonstration=mark;
  }
  // Anchor the prompt to the playable target so it follows the board camera.
  cue.hidden=!demonstration;
  if(demonstration){
    cue.style.left=`${demonstration.x}px`;
    cue.style.top=`${demonstration.y}px`;
    cue.toggleAttribute('data-touch',touchInput);
    cue.toggleAttribute('data-flip',demonstration.x>=48);
    cue.toggleAttribute('data-back',demonstration.index===puzzle.previous);
  }
}
function updatePuzzleControls(){
  const intro=puzzle.phase==='intro';
  puzzleFullscreen.setPlaying(intro||puzzle.phase==='setup'&&puzzle.winAt==null);
  const editable=puzzle.phase==='setup'&&puzzle.winAt==null&&!driver;
  const lesson=editable?currentTutorialStep():null;
  const goingBack=lesson!=null&&lesson.index===puzzle.previous;
  const revealing=puzzle.revealAt!=null;
  for(const [index,option] of Array.from($('puzzleLevel').options).entries())option.disabled=index>unlockedPuzzle;
  const next=nextPuzzleLevel();
  $('puzzleNext').hidden=revealing||next===null;
  if(next!==null)$('puzzleNext').textContent='Next level · '+puzzles[next].name.split(' · ')[1];
  $('driver').disabled=intro||puzzle.phase==='left'||revealing||puzzle.phase==='setup'&&Boolean(puzzle.tutorial||puzzle.winAt!=null);
  const result=$('puzzleResult');
  result.hidden=intro||puzzle.phase==='setup'||revealing||Boolean(ending&&ending.phase!=='result');
  if(!result.hidden)result.textContent=puzzle.phase==='seen'?'The driver stopped':'The driver left';
  $('puzzleRetry').classList.toggle('primary',!result.hidden&&next===null);
  const piece=parked[puzzle.selected];
  if(intro&&!puzzle.introAccepted)$('puzzleCharacter').hidden=true;
  else showPuzzleCharacter(puzzle.phase==='seen'?parked[puzzle.goalIndex]:piece);
  const guide=$('puzzleGuide');
  const deadEnd=editable&&!lesson&&puzzle.previous!=null&&!puzzleCanContinue(piece);
  const mismatch=editable&&!lesson&&puzzle.plan.outcome==='mismatch'?puzzle.plan.steps.at(-1):null;
  guide.hidden=!editable&&!intro;
  guide.toggleAttribute('data-back',goingBack);
  guide.toggleAttribute('data-dead-end',deadEnd||mismatch!==null);
  $('puzzleStatus').hidden=Boolean(lesson||mismatch);
  $('puzzleAimKey').hidden=!editable||Boolean(lesson)||!puzzle.nearby.some(index=>index!==puzzle.previous);
  $('puzzleBackKey').hidden=!editable||Boolean(lesson)||puzzle.previous==null;
  puzzleAim.visible=editable;
  let instruction='Get ready';
  if(editable){
    const focused=parked[puzzle.keyFocus];
    instruction=`Choose a nearby target for ${piece.nickname}`;
    if(deadEnd)instruction=`${piece.nickname}’s branch fizzled`;
    else if(mismatch)instruction=`${parked[mismatch.to].nickname} barely reacted`;
    if(lesson)instruction=`${touchInput?'Tap':'Click'} ${parked[lesson.index].nickname}${goingBack?' to go back':''}`;
    if(focused)instruction=`${puzzle.keyFocus===puzzle.previous?'Back to':'Aim at'} ${focused.nickname} · Enter`;
    puzzleAim.position.set(piece.x,.018,piece.z);
    puzzleAim.scale.setScalar(T.MathUtils.clamp(piece.radius+.15,.25,.38));
  }
  const prompt=$('puzzleRotateInstruction');
  const note=$('puzzleTutorialNote');
  const early=puzzle.index===1;
  let guidance=lesson?.note??'';
  if(deadEnd)guidance=reactionDeadEnd(piece)+(early?' Tap the gold arrow to go back.':'');
  else if(mismatch)guidance=reactionFailure(piece,parked[mismatch.to])+(early?' Try another blue target.':'');
  const changed=prompt.textContent!==instruction||note.textContent!==guidance;
  if(prompt.textContent!==instruction)prompt.textContent=instruction;
  if(note.textContent!==guidance)note.textContent=guidance;
  note.hidden=!guidance;
  if(changed&&!guide.hidden)popPuzzleText(prompt.parentElement);
  updatePuzzleAimMarks();
}
function puzzleIsEditable(time){
  return puzzle?.phase==='setup'&&puzzle.winAt==null&&puzzle.rotationPausedAt==null&&!driver&&time<(puzzle.deadline??Infinity);
}
function tapPuzzleChild(piece){
  const time=performance.now();
  if(!piece||!puzzleIsEditable(time))return;
  const index=parked.indexOf(piece);
  if(!puzzle.nearby.includes(index)){
    if(!puzzle.tutorial&&index!==puzzle.selected)$('puzzleStatus').textContent=`${piece.nickname} is outside this move. Try a marked kid near ${parked[puzzle.selected].nickname}.`;
    return;
  }
  if(puzzle.tutorial){
    puzzle.tutorialStep++;
    // The driver's call reacts to progress while the player learns at their own pace.
    updatePuzzleCall(puzzle.tutorialStep/(puzzle.tutorial.length+1));
  }
  puzzle.keyFocus=undefined;
  if(index===puzzle.previous){
    delete piece.aimedAt;
    delete parked[puzzle.selected].aimedAt;
    gameAudio.cue('select');
    recomputePuzzlePath(time);
    updatePuzzleControls();
    followPuzzleChild(time);
  }else aimPuzzleChild(index,time);
}
function aimPuzzleChild(index,time){
  const piece=parked[puzzle.selected],recipient=parked[index];
  const turn=turnToward(piece,recipient),target=flatTarget(piece.x,piece.z,turn);
  // A kid with room to pivot turns their whole body. In a tight spot, the
  // reaction turns with their head and toy while their feet stay put.
  if(puzzleFit(piece,target,parked)&&!collides(solidParts(target,piece),puzzle.goalSpace)){
    Object.assign(piece,placedChild(piece,target));
    piece.group.rotation.y=piece.turn*Math.PI/2;
    puzzle.boardEnd=Math.max(puzzle.boardEnd,piece.z+pieceEnvelope(piece,piece.turn).far);
    piece.aim=null;
  }else piece.aim=turn;
  piece.aimedAt=index;
  gameAudio.cue('aim');
  puzzle.moved=true;
  updateActivityClearance();
  const reactionTime=performance.now();
  recomputePuzzlePath(reactionTime,true);
  updatePuzzleControls();
  if(puzzle.winAt!=null)updatePuzzleEndpointPins();
  followPuzzleChild(time);
  if(puzzle.preview?.start===reactionTime)tickPuzzlePreview(reactionTime);
}
function showPuzzleTrail(label){
  const text=$('puzzleTrail');
  text.hidden=puzzle.trail.length<2;
  if(!text.hidden)text.textContent=label+' · '+puzzle.trail.join(' → ');
}
function clearPuzzleReaction(){
  chainVisuals.clear();
  if(puzzle?.movingToy){puzzle.movingToy.visible=true;puzzle.movingToy=null;}
}
function beginPuzzlePreview({from,to,kind}){
  clearPuzzleReaction();
  const source=parked[from];
  if(kind==='lecture'&&source.character==='alix')showPuzzleCharacter(source,'Now I have to read the whole sentence again. That’s the third time.');
  if(['ball','blocks','ears','plane','truck','watering','skate'].includes(kind)){
    puzzle.movingToy=source.group.userData.motion.toy;
    if(puzzle.movingToy)puzzle.movingToy.visible=false;
  }
  const volume=puzzle.active.has(to)?1:.40;
  gameAudio.reaction(source.puzzleOutput==='squeak'?'squeak':kind,
    source.puzzleOutput?.startsWith('foam')?volume*.58:volume);
}
function recomputePuzzlePath(time,shot=false){
  // Trace from the starter after each aim. The reachable path drives colour,
  // the next selected child and the trail. Preview the latest handoff so
  // players can see the effect of each experiment immediately.
  const plan=traceReaction(parked);
  const last=plan.steps.at(-1);
  const target=parked[last?.to];
  const reached=plan.outcome==='finish';
  const finish=reached&&puzzleFinish(target,puzzle.level,parked.filter(piece=>piece!==target));
  const path=plan.steps.map(step=>step.from);
  if(plan.outcome==='ready')path.push(plan.next);
  puzzle.selected=path.at(-1)??puzzle.startIndex;
  puzzle.previous=path.at(-2);
  updatePuzzleTargets();

  const active=new Set(path);
  if(finish)active.add(last.to);
  const source=parked[last?.from];
  discoverPuzzleToys(active);
  puzzle.active=active;
  const firstLook=!puzzle.plan;
  puzzle.plan=plan;
  for(const [index,piece] of parked.entries())puzzleActivity.apply(piece,active.has(index),time);
  if(firstLook&&puzzle.trail.length>1)showPuzzleTrail('Last chain');
  else{
    puzzle.trail=path.map(index=>parked[index].nickname);
    if(finish)puzzle.trail.push(target.nickname);
    showPuzzleTrail('Live chain');
  }

  clearPuzzleReaction();
  const beat=last&&['water','watering','lecture','fish','clipboard'].includes(last.kind)?900:780;
  puzzle.preview=shot&&last?{step:last,start:time,beat,shown:false}:null;
  puzzle.winAt=finish?time+beat:null;
  const current=parked[puzzle.selected];
  let status='';
  if(finish){
    status=reactionSuccess(target);
  }else if(reached){
    status=`${target.nickname} reacted. Try a turn that leaves room to get into view.`;
  }else if(plan.outcome==='ready'){
    status=reactionSuccess(current);
  }else if(plan.outcome==='loop'){
    status=`The reaction circled back to ${target.nickname}. Try another target.`;
  }else if(plan.outcome==='mismatch'){
    status=reactionFailure(source,target);
  }else if(target){
    status=`${target.nickname} barely reacts. Try another target for ${current.nickname}.`;
  }
  $('puzzleStatus').textContent=status;
}
function tickPuzzlePreview(time){
  const preview=puzzle.preview;
  if(!preview)return;
  const progress=Math.max(0,time-preview.start)/preview.beat;
  if(progress>=1){
    clearPuzzleReaction();
    puzzle.preview=null;
    showPuzzleCharacter(parked[puzzle.selected]);
    return;
  }
  if(!preview.shown){preview.shown=true;beginPuzzlePreview(preview.step);}
  const {from,to,kind}=preview.step;
  const source=parked[from],target=parked[to];
  const reach=distanceBetween(source,target);
  if(driver)chainVisuals.clear();
  else chainVisuals.play({kind,source,target,reach,progress,moving:!reducedMotion.matches,quiet:!puzzle.active.has(to)});
}
function showPuzzleReveal(time){
  puzzle.revealAt=null;
  // Give the tutorial sign a readable beat from the seat in either motion mode.
  puzzle.reviewAt=time+(puzzle.tutorial?1450:reducedMotion.matches?0:950);
  setPuzzleDriverLine(puzzle.revealLine,false);
  groupFocus=null;
  driver=true;driverLookYaw=driverLookPitch=0;
  if(puzzle.payoffSight){
    const gaze=puzzle.payoffSight.clone().sub(eye());
    driverLookYaw=-Math.atan2(gaze.x,gaze.z);
    driverLookPitch=Math.atan2(gaze.y,Math.hypot(gaze.x,gaze.z))-driverPitch;
  }
  setView();refresh();
}
function finishPuzzle(time){
  const step=puzzle.plan.steps.at(-1);
  const target=parked[step.to];
  const goal=puzzle.level.actors[puzzle.goalIndex];
  const hasSign=goal.payoff==='placard';
  clearPuzzleReaction();
  const finish=puzzleFinish(target,puzzle.level,parked.filter(piece=>piece!==target));
  let childSeen=target;
  if(finish.standing){
    puzzleActivity.clear(target);
    const {puzzleKind,puzzleInput,puzzlePayoff,puzzleResponse,puzzleRecap}=target;
    childSeen={...drawKid(finish.standing,finish.target,target,hasSign?'stern':'laughing'),puzzleKind,puzzleInput,puzzlePayoff,puzzleResponse,puzzleRecap};
    parked[step.to]=childSeen;
  }
  if(hasSign)childSeen.group.userData.motion.toy.visible=false;
  puzzle.boardHeight=Math.max(puzzle.boardHeight,childSeen.base+childSeen.height+.12);
  puzzleActivity.apply(childSeen,true,time);
  puzzle.follow=null;
  const crown=atJoint({piece:childSeen,target:childSeen},childSeen.head.clone().add(v(0,childSeen.headRadius,0)));
  const prize={kind:goal.payoff,child:childSeen,head:crown,route:finish.route,pot:finish.pot,time};
  puzzle.payoffSight=finish.route?.sight??(hasSign?crown:null);
  if(finish.rise&&!reducedMotion.matches){
    puzzle.jump={prize,start:time,rise:finish.rise};
    childSeen.group.position.y-=finish.rise;
  }else chainVisuals.award(prize);
  puzzle.phase='seen';
  if(puzzle.index===unlockedPuzzle&&puzzle.index+1<puzzles.length){
    unlockedPuzzle++;
    try{localStorage.setItem(puzzleProgressKey,puzzles[unlockedPuzzle].vehicle);}catch{}
  }
  discoverPuzzleToys([step.to]);
  puzzle.preview=null;
  gameAudio.setScene('quiet');
  gameAudio.stopPhone();
  setPuzzleDriverLine('');
  puzzle.revealLine=goal.driver;
  gameAudio.reaction(prize.kind);
  gameAudio.cue('win');
  if(reducedMotion.matches)showPuzzleReveal(time);
  else{
    puzzle.revealAt=time+(vehiclePayoffDuration[prize.kind]??(finish.pot?1400:1140));
    groupFocus=finish.pot?{x:finish.pot.x,y:1.24,z:finish.pot.z,distance:3.5}:
      {x:childSeen.x,y:childSeen.base+childSeen.height*.58,z:childSeen.z,distance:2.35};
    if(finish.route){
      // Frame the launch and the vehicle together, before cutting to the seat.
      const endpoint=finish.route.destination;
      const focus=crown.clone().lerp(endpoint,.52);
      groupFocus={x:focus.x,y:focus.y+.28,z:focus.z,distance:Math.max(3.4,crown.distanceTo(endpoint)*1.20)};
    }
    driver=false;
    viewZoom=1;
    setView();refresh();
  }
  $('puzzleStatus').textContent=reactionSuccess(target)+' The driver stopped.';
}
function pauseForRotation(waiting){
  rotationWaiting=waiting;
  updatePuzzlePause();
}
function updatePuzzlePause(){
  if(!puzzle)return;
  const waiting=rotationWaiting||(nativeGame&&(!appActive||document.hidden));
  if(waiting===(puzzle.rotationPausedAt!=null))return;
  const now=performance.now();
  if(waiting){
    puzzle.rotationPausedAt=now;
    gameAudio.stopPhone();
  }else if(puzzle.rotationPausedAt!=null){
    // Rotation and app switches both take the controls away. Use one pause
    // clock so overlapping interruptions never extend the same round twice.
    const delay=now-puzzle.rotationPausedAt;
    if(puzzle.deadline!=null)puzzle.deadline+=delay;
    if(puzzle.introAt!=null)puzzle.introAt+=delay;
    if(puzzle.follow?.from)puzzle.follow.start+=delay;
    if(puzzle.preview)puzzle.preview.start+=delay;
    if(puzzle.winAt!=null)puzzle.winAt+=delay;
    if(puzzle.revealAt!=null)puzzle.revealAt+=delay;
    if(puzzle.reviewAt!=null)puzzle.reviewAt+=delay;
    if(puzzle.jump)puzzle.jump.start+=delay;
    puzzle.rotationPausedAt=null;
    if(!$('puzzleReview').open)focusPuzzle();
  }
}
function tickPuzzle(time){
  if(!puzzle||puzzle.phase==='left'||puzzle.rotationPausedAt!=null)return;
  if(puzzle.phase==='intro'){
    // Players can read the host's line before the overview or phone call starts.
    if(!puzzle.introAccepted)return;
    // Give the player the overview and starter close-up before the timed
    // levels start spending the driver's patience.
    puzzle.introAt??=time;
    if(time-puzzle.introAt<760)return;
    if(!puzzle.follow)followPuzzleChild(performance.now(),530);
    if(puzzle.follow.from)return;
    puzzle.phase='setup';
    recomputePuzzlePath(time);
    refresh();
    if(!puzzle.tutorial)puzzle.deadline=performance.now()+puzzle.level.seconds*1000;
    updatePuzzleCall(0);
    updatePuzzleEndpointPins();
    return;
  }
  if(puzzle.phase==='seen'){
    if(puzzle.jump){
      const {prize,start,rise}=puzzle.jump;
      const progress=T.MathUtils.smoothstep(time-start,0,440);
      const offset=rise*(progress-1);
      prize.child.group.position.y=prize.child.base+offset;
      chainVisuals.award({...prize,head:prize.head.clone().add(v(0,offset,0))});
      if(progress===1)puzzle.jump=null;
    }
    if(puzzle.revealAt!=null&&time>=puzzle.revealAt)showPuzzleReveal(time);
    if(puzzle.reviewAt!=null&&time>=puzzle.reviewAt){
      puzzle.reviewAt=null;
      showPuzzleReview();
    }
    return;
  }
  const deadline=puzzle.deadline??Infinity;
  if(puzzle.deadline!=null)updatePuzzleCall(1-(deadline-time)/(puzzle.level.seconds*1000));
  // Compare scheduled times so a single late frame observing both events
  // still gives the win to a final reaction that completed before departure.
  if(puzzle.winAt!=null&&time>=puzzle.winAt&&puzzle.winAt<deadline){
    finishPuzzle(time);
    return;
  }
  if(time>=deadline){
    puzzle.phase='left';
    setPuzzleDriverLine('');
    updatePuzzleYardProgress();
    gameAudio.stopPhone();
    puzzleAim.visible=false;
    clearPuzzleReaction();
    puzzle.active.clear();
    puzzleActivity.clear();
    tally=true;
    $('puzzleStatus').textContent='';
    startEnding();
    return;
  }
  tickPuzzlePreview(time);
}
function startAuto() {
  if(!root.visible || driver || (mode!=='3d' && marks.length<2)) return;
  if(auto) {
    stopAuto();
    refresh();
    say('Back to you. The driver can wait another minute.');
    return;
  }
  clearEnding();
  roundStarted=true;
  moveCheck=null;
  nextCheck=null;
  tally=false;
  usedAuto=true;
  roundRecord='';
  estimate=null;
  groupFocus=null;setView();
  suggestedTarget=null;
  auto={time:0,search:null,lastPiece:null};
  aim(null);
  refresh();
  say('Of course. The entire neighborhood picked today to play outside.');
}
function stopAuto() {
  if(!auto)return;
  auto=null;
  groupCache.clear();
  refreshCarry();
}
function availablePartners(vary) {
  // Give unfinished playgroups first refusal. Try one host per group.
  const seen=new Set();
  const candidates=vary?shuffle([...parked]):parked;
  return candidates.filter(host=>{
    const group=host.playgroup;
    if(!group)return true;
    if(group.members.length>=3 || seen.has(group))return false;
    seen.add(group);
    return true;
  }).sort((a,b)=>Number(Boolean(b.playgroup))-Number(Boolean(a.playgroup)));
}
function* findMove(identity,vary) {
  const stances=poses.map((_,index)=>index);
  const [first,...alternates]=vary?shuffle(stances):[pose,...stances.filter(index=>index!==pose)];
  const preferred=child(identity,first);
  const trySoloFirst=!vary || Math.random()<.28;
  if(trySoloFirst){
    const target=nearestSpace(preferred,true,vary);
    if(target)return {target,piece:preferred};
    yield;
  }
  const partners=availablePartners(vary);
  for(const index of [first,first===2?3:2]){
    const piece=child(identity,index);
    for(const host of partners.slice(0,index===first?5:3)){
      const target=groupFor(host,piece);
      if(target)return {target,piece:target.piece};
      yield;
    }
  }
  for(const index of trySoloFirst?alternates:[first,...alternates]){
    const piece=child(identity,index), target=nearestSpace(piece,true,vary);
    if(target)return {target,piece};
    yield;
  }
  // Retry tighter floor positions and the rest of the groups before ending the round.
  for(const index of [first,...alternates]){
    const piece=child(identity,index),target=nearestSpace(piece,true,vary,searchStep/2);
    if(target)return {target,piece};
    yield;
  }
  for(const index of [2,3]){
    const piece=child(identity,index);
    for(const host of partners){
      const target=groupFor(host,piece);
      if(target)return {target,piece:target.piece};
      yield;
    }
  }
  return null;
}
function searchSlice(search){
  let step;
  const deadline=performance.now()+7;
  do {step=search.next();} while(!step.done && performance.now()<deadline);
  return step;
}
function tickAuto(time) {
  if(!auto || time<auto.time)return;
  auto.search??=findMove(nextPerson,true);
  const step=searchSlice(auto.search);
  if(!step.done)return;

  auto.search=null;
  if(!step.value){
    stopAuto();
    finish(true);
    return;
  }
  const {target,piece}=step.value;
  applyPlacement(target,piece);
  auto.lastPiece=piece;
  auto.time=time+(target.actors?850:90);
  if(target.actors)say(target.title+' · '+target.action);
  nextPerson=nextInCrowd();
  refresh();
}
// Use the placement search as a hint. Frame its proposed pose and orientation
// for the player to confirm, or let the round finish if the lineup is blocked.
function checkMove(){
  if(!roundInPlay()||auto||moveCheck||tally||driver||!root.visible)return;
  if(suggestedTarget){
    commitPlacement(suggestedTarget,suggestedTarget.piece??current());
    return;
  }
  moveCheck=nextCheck??findMove(nextPerson,false);
  nextCheck=null;
  aim(null);
  refresh();
  say('Checking poses, rotations and playgroups…');
}
function tickMoveCheck(){
  if(!moveCheck)return;
  const step=searchSlice(moveCheck);
  if(!step.done)return;
  moveCheck=null;
  if(!step.value){finish(true);return;}
  const {target,piece}=step.value;
  if(!target.actors){pose=piece.pose;facing=target.turn;refreshCarry();}
  suggestedTarget=target;
  frameSuggestion(target);
  aim(null);
  refresh();
  say(target.actors?target.title+' · '+target.action+' Choose Place here to confirm.':
    'Found a spot. The ghost shows the pose and rotation. Choose Place here to keep it.');
}
function tickNextCheck(){
  if(!nextCheck||auto||moveCheck||tally||driver||!root.visible)return;
  const step=searchSlice(nextCheck);
  if(!step.done)return;
  nextCheck=null;
  if(!step.value)finish(true);
}

function hiddenKids() {
  return parked.filter(piece=>fits(piece,piece));
}
function say(message) {
  $('status').textContent = message;
  $('xrStatus').textContent = message;
}
function refresh() {
  gameAudio.setScene(tally||(puzzle&&puzzle.phase!=='setup')?'quiet':puzzle?'puzzle':roundInPlay()?'packing':'menu');
  const piece=auto?auto.lastPiece:current();
  refreshComboControls();
  visiblePlaced=parked.filter(piece=>!fits(piece,piece));
  updateActivityClearance();
  const count=parked.length-visiblePlaced.length;
  for(const id of ['score','xrScore']) $(id).value=count;
  if(puzzle){
    const number=$('puzzleScore').firstElementChild;
    if(number.textContent!==String(count))number.textContent=count;
  }
  const best=personalBest();
  $('bestScore').textContent=best?'Your best '+best:'No score yet';
  const poseText=auto?(piece?piece.nickname+' · '+piece.poseLabel:'Dealing the crowd…'):piece.poseLabel;
  for(const id of ['next','xrNext']) $(id).textContent=poseText;
  const activity=piece&&!piece.role?.shareToy&&piece.activity.label!==piece.poseLabel?piece.activity.label:'';
  $('activity').textContent=activity;
  if(activity)$('xrNext').textContent+=' · '+activity;
  if(!auto)for(const id of ['speech','xrSpeech']) $(id).textContent=introduction(piece);
  $('pieceLabel').textContent=auto?'Last placed':'Child in play';
  const unplaced=mode!=='3d' && marks.length<2;
  for(const button of document.querySelectorAll('[data-auto]')) {
    button.disabled=unplaced || driver;
    button.textContent=auto?'Stop auto-fill':'Auto-fill wedge';
  }
  for(const button of document.querySelectorAll('[data-pack]')){
    button.disabled=!roundInPlay()||unplaced||tally||driver||Boolean(auto||moveCheck);
    button.textContent=moveCheck?'Checking moves…':suggestedTarget?'Place here':'Find a move';
  }
  for(const button of document.querySelectorAll('[data-finish]')) button.disabled=!parked.length || tally || Boolean(auto||moveCheck);
  for(const button of document.querySelectorAll('[data-stance],[data-rotate]')) button.disabled=!roundInPlay()||tally||Boolean(auto||moveCheck);
  for(const id of ['tally','xrTally']) $(id).hidden=!tally;
  $('resultBox').hidden=$('xrResearch').hidden=!tally;
  $('revealDriver').hidden=mode!=='3d';
  $('replayEnding').hidden=mode!=='3d'||!tally||(ending&&ending.phase!=='result');
  $('recordLine').hidden=!tally||!roundRecord;
  $('recordLine').textContent=roundRecord;
  showEstimate();
  if(tally)updateTally(count);
  updateDriverAside();
  refreshRoundPanel();
  refreshTouchTools();
  if(puzzle)updatePuzzleControls();
  board.visible=!driver;
  if(driver || tally || unplaced) aim(null);
  else if(carry.visible) aim(hovered);
  else showVisibility();
}
function resetGame(repeat=false) {
  clearEnding();
  endGesture();
  auto=null;
  moveCheck=null;
  nextCheck=null;
  driver=false;
  usedAuto=false;
  roundRecord='';
  estimate=null;
  suggestedTarget=null;
  groupCache.clear();
  if(shownPlan)refreshCarry();
  demoFramed=false;
  groupFocus=null;
  visiblePlaced=[];
  parked=[];
  clear(kids);
  yardDressing.reset();
  placementEffects.reset();
  if(!repeat){
    crowdSeed=Math.floor(Math.random()*4294967296);
    layoutSeed=Math.floor(Math.random()*4294967296);
  }
  nextInCrowd=crowd(crowdSeed);
  nextPerson=nextInCrowd();
  pose=0;
  facing=0;
  viewZoom=1;
  setObstacles();
  tally=false;
  refreshCarry();
  aim(null);
  refresh();
  if(mode==='3d') {
    setView();
    say(touchInput?'Tap or drag to aim, then use Pose, Rotate or Place.':
      'Aim the ghost, then click to place. Press R or right-click to change pose.');
  }
  else if(marks.length===2) say('Place the next child inside the wedge.');
}
function roundInPlay(){return !puzzle&&(mode!=='3d'||roundStarted);}
function beginRound(){
  roundStarted=true;
  aim(v(0,0,Math.max(.38,current().depth+.07)));
  refresh();
  say(touchInput?'Tap or drag to aim. You can lift your finger before you change pose, rotate or place.':
    'Aim at the green wedge and click to place. Change pose if the child is visible.');
  if(touchInput)stage.scrollIntoView({block:'start'});
  else canvas.focus({preventScroll:true});
}
function restartRound(repeat){
  roundStarted=false;
  resetGame(repeat);
  if(mode==='3d'){
    screen.closest('.stage').scrollIntoView({block:'start'});
    $('startPuzzle').focus({preventScroll:true});
  }
}
function refreshRoundPanel(){
  const home=mode==='3d'&&!roundStarted&&!driver&&!puzzle;
  $('play').toggleAttribute('data-home',home);
  $('roundIntro').hidden=!home;
  if(nativeGame)$('appContinue').hidden=unlockedPuzzle===0;
  $('driver').hidden=home;
  $('packingMenu').hidden=mode!=='3d'||!roundStarted||Boolean(puzzle);
  $('roundReview').hidden=mode!=='3d'||!reviewVisible||Boolean(puzzle);
  if(reviewVisible&&!puzzle){
    const count=parked.length-visiblePlaced.length;
    $('roundReviewTitle').textContent=visiblePlaced.length?'The driver spotted a kid.':hiddenKidsTitle(count);
    $('roundOutcome').textContent=visiblePlaced.length?'The driver stopped before pulling away.':count
      ?'From the driver’s seat, the driveway looked empty.'
      :'There was nowhere for the next child to hide.';
    $('roundTotal').textContent=$('tally').textContent;
  }
}
function hiddenKidsTitle(count){return count+(count===1?' kid':' kids')+' out of sight.';}
function advance() {
  suggestedTarget=null;
  groupCache.clear();
  nextPerson=nextInCrowd();
  facing=0;
  nextCheck=findMove(nextPerson,false);
  refreshCarry();
  refresh();
  aim(hovered);
}
function place(x,z) {
  if(!roundInPlay()||auto||moveCheck||tally||driver||(mode!=='3d'&&marks.length<2))return;
  const piece=current();
  const target=targetAt(x,z,piece);
  if(!candidate(target,piece)) {
    say(free(target,piece)?'Stop! The driver can see them here. Try a lower pose or move closer.':'Choose an open spot or aim beside a playmate to try a combo.');
    return;
  }
  commitPlacement(target,piece);
}
function commitPlacement(target,piece) {
  suggestedTarget=null;
  if(!candidate(target,target.piece??piece)){say('That group no longer fits here.');refresh();return;}
  applyPlacement(target,target.piece??piece);
  advance();
  say(target.actors?target.title+' · '+target.action+' '+formatShare(target.saved):
    'One more child off the driver’s radar. Aim near a playmate or choose Find playgroup.');
}
function formatShare(saved){return 'Their floor footprints overlap by '+saved.toFixed(2)+' m².';}
function applyPlacement(target,piece){
  endGesture();
  if(shownPlan)refreshCarry();
  groupCache.clear();
  placementEffects.place(target,Boolean(target.actors));
  gameAudio.cue('place',Boolean(target.actors));
  if(mode==='3d')yardDressing.add(sizes.width);
  const group=recordPlacement(target,piece,drawKid);
  if(group)beginGesture(group);
}
function recordPlacement(target,piece,makeChild) {
  if(!target.actors){parked.push(makeChild(piece,target));return null;}
  const group={kind:target.kind,title:target.title,action:target.action,saved:target.saved,members:[]};
  target.actors.forEach(a=>{
    const fresh=makeChild(a.piece,a.target,a.original,'laughing');
    const member=a.original??fresh;
    if(a.original)Object.assign(member,fresh);
    else parked.push(member);
    member.playgroup=group;group.members.push(member);
  });
  return group;
}

// A playmate reaches in, makes contact, and the other child acknowledges them.
// Feet, pelvis and load-bearing torsos remain anchored. The IK chain keeps
// upper-arm and forearm lengths fixed throughout the motion.
let gesture=null;
function endGesture(){
  if(!gesture)return;
  for(const {member,live} of gesture.actors){
    kids.remove(live);member.group.visible=true;
  }
  gesture=null;
}
// Let new playmates reach for their shared activity after placement. Test the
// motion path before showing it so a successful combo still reads as a fit.
function beginGesture(group){
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const actors=[];
  for(const [i,member] of group.members.entries()){
    const index=member.role?.hands?.[0]?0:member.role?.hands?.[1]?1:(member.variants[2]%2);
    const arm=member.arms[index];
    const final=arm.wrist.clone(),rest=final.clone().lerp(arm.socket,.31);
    rest.x+=arm.side*member.bodyWidth*.18;
    rest.y+=member.cm*.00034;
    // Try a smaller gesture when a neighbour or the wedge is close.
    let windup=null;
    for(const gain of [1,.45]){
      const start=final.clone().lerp(rest,gain),others=group.members.filter(m=>m!==member);
      const pathClear=[.34,.67,1].every(t=>{
        const goal=final.clone().lerp(start,t);
        const hands=member.arms.map((a,j)=>j===index?goal:a.wrist);
        const moved=child(member,member.pose,{...member.role,hands});
        const target={...member},fixed=atJoint(groupActor(member,member),v());
        const at=atJoint(groupActor(moved,target),v());
        target.x+=fixed.x-at.x;target.z+=fixed.z-at.z;target.base+=fixed.y-at.y;
        const parts=solidParts(target,moved);
        return fits(target,moved)&&!others.some(o=>collides(parts,o.parts))&&
          !parked.some(o=>o.playgroup!==group&&collides(parts,o.parts));
      });
      if(pathClear){windup=start;break;}
    }
    const live=makeKid(member,'laughing');live.position.copy(member.group.position);live.rotation.copy(member.group.rotation);
    member.group.visible=false;kids.add(live);
    actors.push({member,live,arm,windup,final,delay:i*.17});
  }
  gesture={actors,start:performance.now()};
}
function updateGesture(time){
  if(!gesture)return;
  const elapsed=(time-gesture.start)/1000;
  if(elapsed>1.40){endGesture();return;}
  for(const {member,live,arm,windup,final,delay} of gesture.actors){
    const t=T.MathUtils.clamp((elapsed-delay)/.83,0,1);
    const blink=Math.max(0,1-Math.abs(t-.76)*20);
    live.userData.eyes.scale.y=1-blink*.85;
    if(!windup)continue;
    const wrist=final.clone().lerp(windup,1-t*t*(3-2*t));
    const [elbow,hand]=reachArm(arm.socket,wrist,v(arm.side*.86,-.4,-.34),member.cm*.00151,member.cm*.00137);
    const meshes=live.userData.rig.children,start=arm.start;
    function setSegment(mesh,a,b){
      mesh.position.copy(a).lerp(b,.5);
      mesh.quaternion.setFromUnitVectors(v(0,1,0),b.clone().sub(a).normalize());
    }
    setSegment(meshes[start],arm.socket,arm.socket.clone().lerp(elbow,.47));
    setSegment(meshes[start+1],arm.socket.clone().lerp(elbow,.40),elbow);
    meshes[start+2].position.copy(elbow);setSegment(meshes[start+3],elbow,hand);
    const shift=hand.sub(final);
    for(let j=start+4;j<arm.end;j++)meshes[j].position.copy(member.components[j].point).add(shift);
  }
}
// Choose playmates after each board change and budget the range of movement
// using the surrounding children, obstacles and the sloped visibility plane.
// The animator can then leave a crowded placement quiet and make open play
// more expressive without solving collision or reshuffling poses every frame.
function updateActivityClearance(){
  const half=sizes.width*.5,normal=Math.hypot(1,forwardSlope);
  for(const piece of parked){
    const motion=piece.group.userData.motion;
    if(!motion)continue;
    const [width,depth]=footprint(piece,piece.turn);
    motion.neighbors=parked.filter(other=>other!==piece)
      .map(other=>{
        const dx=other.x-piece.x,dz=other.z-piece.z;
        const angle=Math.atan2(dx,dz)-piece.turn*Math.PI/2;
        return {other,distance:Math.hypot(dx,dz),angle:Math.atan2(Math.sin(angle),Math.cos(angle))};
      }).filter(n=>n.distance<1.75&&Math.abs(n.angle)<1.55)
      .sort((a,b)=>a.distance-b.distance).slice(0,2);
    motion.incoming=null;
    const nearby=parked.filter(other=>{
      const [w,d]=footprint(other,other.turn);
      return other!==piece&&Math.abs(piece.x-other.x)<width+w+.08&&Math.abs(piece.z-other.z)<depth+d+.08;
    }).flatMap(other=>other.parts);
    if(mode==='3d')for(const {bounds} of obstacles)nearby.push(...bounds);
    function gain(moves,amplitude){
      let margin=amplitude;
      for(const part of piece.parts){
        if(!moves(part.index))continue;
        const {x,y,z,w,h,d}=part;
        margin=Math.min(margin,half-Math.abs(x)-w,z-d,displayDepth-z-d,
          (forwardCeiling(z)-y-h-Math.abs(forwardSlope)*d)/normal);
        for(const other of nearby){
          const gap=Math.max(Math.abs(x-other.x)-w-other.w,Math.abs(y-other.y)-h-other.h,
            Math.abs(z-other.z)-d-other.d);
          margin=Math.min(margin,Math.max(0,gap+.006));
        }
      }
      return T.MathUtils.clamp(margin/amplitude,0,1);
    }
    const order=motion.leftArm?piece.arms:[piece.arms[1]];
    motion.headGain=gain(index=>['head','ear','hairHull','braid','nose'].includes(piece.components[index]?.kind),.045);
    motion.handGain=motion.arm?gain(index=>order.some(arm=>index>=arm.start&&index<arm.end),
      reachBudget(piece.activity.prop)):0;
    if(['blaster','bubbles'].includes(piece.activity.prop)){
      motion.sprayTarget=motion.neighbors.find(n=>Math.abs(n.angle)<1.19&&n.distance<(piece.activity.prop==='blaster'?1.45:1.20));
    }
  }
  for(const piece of parked){
    const target=piece.group.userData.motion?.sprayTarget;
    const receiver=target?.other.group.userData.motion;
    if(receiver&&(!receiver.incoming||receiver.incoming.distance>target.distance)){
      receiver.incoming={source:piece,distance:target.distance};
    }
  }
}
function blinkAt(t,period){
  return 1-.88*Math.max(0,1-Math.abs(t%period-.16)/.105);
}
const playDrops=new T.SphereGeometry(1,9,7),particleCapacity=180;
const waterSprays=new T.InstancedMesh(playDrops,new T.MeshStandardMaterial({color:0x64c4ef,
  roughness:.24,emissive:0x255a75,emissiveIntensity:.42,transparent:true,opacity:.87,depthWrite:false}),particleCapacity);
const bubbleSprays=new T.InstancedMesh(playDrops,new T.MeshPhysicalMaterial({color:0xc9f5ff,
  roughness:.18,metalness:.26,transparent:true,opacity:.68,depthWrite:false}),particleCapacity);
const particle=new T.Object3D();
for(const spray of [waterSprays,bubbleSprays]){
  spray.count=0;spray.frustumCulled=false;spray.raycast=()=>{};
  root.add(spray);
}
// Send lightweight water and bubbles from the toy toward a nearby playmate.
// The droplets are visual, and their arcs use different speeds and weights.
function directedPlay(piece,foam,target,t){
  const water=piece.activity.prop==='blaster',spray=water?waterSprays:bubbleSprays;
  const phase=t%(water?3.68:4.24);
  if(phase>(water?.86:1.81)||spray.count>=particleCapacity)return;
  const source=root.worldToLocal(foam.getWorldPosition(v()));
  const forward=v(Math.sin(piece.turn*Math.PI/2),0,Math.cos(piece.turn*Math.PI/2));
  const end=target?v(target.other.x,target.other.base+target.other.height*.57,target.other.z):
    source.clone().addScaledVector(forward,water?.58:.45).add(v(0,water?-.13:.19,0));
  const travel=water?T.MathUtils.clamp(source.distanceTo(end)*.36,.19,.50):1.28;
  for(let i=0;i<(water?9:6)&&spray.count<particleCapacity;i++){
    const age=phase-i*(water?.044:.105),f=age/travel;
    if(f<0||f>1)continue;
    const drift=Math.sin(i*2.4+f*2.7)*(water?.023:.045)*f;
    const arc=(water?.13:.24)*Math.sin(f*Math.PI*.95);
    particle.position.copy(source).lerp(end,f).add(v(drift,arc,drift*.62));
    const r=(water?.009:.016)*(1+(i%3)*.26);
    particle.scale.set(r,r*(water?1.52:1),r);
    particle.updateMatrix();spray.setMatrixAt(spray.count++,particle.matrix);
  }
}
function movePlayingArm(arm,target){
  const {shoulder,upper,lower,upperNode,handNode}=arm;
  const [joint,hand]=reachArm(shoulder,target,upper,upper.length(),lower.length());
  upperNode.quaternion.setFromUnitVectors(upper.clone().normalize(),joint.clone().sub(shoulder).normalize());
  handNode.position.copy(joint);
  // Keep the solved wrist position intact. Held props use the returned point
  // to follow the palm when a reach has been clamped.
  handNode.quaternion.setFromUnitVectors(lower.clone().normalize(),hand.clone().sub(joint).normalize());
  return hand;
}
// Move the toy (or its page or loose block) and solve each participating arm
// around its own grip. The forearm and upper arm keep their original length.
function animatePlay(piece,motion,frame,range){
  const {arm,leftArm,toy,toyRest,detail,detailRest}=motion;
  if(!arm)return;
  const isPage=frame.page!==undefined;
  const movingDetail=Boolean(detail)&&(!piece.activity.held&&(piece.activity.prop==='blocks'||frame.detail)||isPage);
  const midpoint=leftArm?leftArm.wrist.clone().lerp(arm.wrist,.5):arm.wrist;
  const pivot=piece.activity.held||!toy?midpoint:
    movingDetail?toyRest.clone().add(detailRest):toyRest;
  const shift=v(),rotation=new T.Quaternion();
  function setup(amount){
    shift.set(frame.x,frame.y,frame.z).multiplyScalar(amount);
    rotation.setFromEuler(new T.Euler(frame.pitch*amount,frame.yaw*amount,
      (isPage?frame.page*Math.PI*.76:frame.roll)*amount,'YXZ'));
  }
  const transformed=point=>point.clone().sub(pivot).applyQuaternion(rotation).add(pivot).add(shift);
  const withinReach=limb=>!limb||transformed(limb.wrist).distanceTo(limb.shoulder)<=
    limb.upper.length()+limb.lower.length()-.001;
  setup(range);
  // Keep the hand on the object if this body cannot reach the full stroke.
  if(!withinReach(arm)||!withinReach(leftArm)){
    let low=0,high=range;
    for(let i=0;i<5;i++){
      const trial=(low+high)/2;
      setup(trial);
      if(withinReach(arm)&&withinReach(leftArm))low=trial;
      else high=trial;
    }
    setup(low);
  }
  const grip=transformed(arm.wrist);
  const actual=movePlayingArm(arm,grip);
  if(leftArm)movePlayingArm(leftArm,transformed(leftArm.wrist));
  if(!toy)return;
  if(movingDetail){
    if(!isPage)detail.position.copy(detailRest).add(shift);
    detail.quaternion.copy(rotation);
  }else{
    toy.position.copy(transformed(toyRest));
    // Hand-held objects follow the solved grip if the arm reaches its limit.
    // Ground toys keep their pavement contact through a push.
    if(piece.activity.held&&!leftArm)toy.position.add(actual.sub(grip));
    toy.quaternion.copy(rotation);
  }
}
function updateIdle(time){
  const t=time*.001,still=reducedMotion.matches;
  waterSprays.count=bubbleSprays.count=0;
  for(const piece of parked){
    const active=!puzzle||puzzleActivity.isActive(piece);
    if(!active&&!((piece.character||piece.aim!=null)&&puzzle.phase==='setup'))continue;
    const motion=piece.group.userData.motion;
    if(!motion||!piece.group.visible)continue;
    const {head,eyes,mouth,spin,foam,foamRest}=motion;
    const local=t+(piece.phase??0);
    const energy=still?0:active?1:.42;
    const headAmount=(motion.headGain??0)*energy,handAmount=(motion.handGain??0)*energy;
    const activity=piece.activity.prop;
    const attention=local/2.4,lookers=motion.neighbors??[];
    const neighbor=lookers[Math.floor(attention)%Math.max(1,lookers.length)];
    const glance=T.MathUtils.smoothstep(Math.sin((attention%1)*Math.PI),.37,.92);
    const spraying=activity==='blaster'||activity==='bubbles';
    const target=motion.sprayTarget;
    const sprayPhase=local%(activity==='blaster'?3.68:4.24);
    const aimPlay=spraying&&target&&sprayPhase<1.64;
    const look=aimPlay?target:neighbor;
    const attentionGain=aimPlay?.93*(1-T.MathUtils.smoothstep(sprayPhase,1.13,1.64)):glance;
    const peerHeight=look?look.other.height*.63+look.other.base-piece.height*.76-piece.base:0;
    head.rotation.x=headAmount*(.057*Math.sin(local*2.45)-T.MathUtils.clamp(peerHeight*.9,-.24,.24)*attentionGain);
    head.rotation.y=headAmount*(look?T.MathUtils.clamp(look.angle,-.55,.55)*attentionGain:.19*Math.sin(local*1.46));
    head.rotation.z=headAmount*.093*Math.sin(local*1.66);
    if(motion.incoming){
      const {source,distance}=motion.incoming;
      const water=source.activity.prop==='blaster';
      const arrival=water?T.MathUtils.clamp(distance*.36,.19,.50):1.28;
      const beat=(t+source.phase)%(water?3.68:4.24)-arrival;
      const response=T.MathUtils.smoothstep(beat,0,.14)*(1-T.MathUtils.smoothstep(beat,.24,.87));
      const angle=Math.atan2(source.x-piece.x,source.z-piece.z)-piece.turn*Math.PI/2;
      head.rotation.y+=headAmount*response*.40*Math.sin(angle);
      head.rotation.x-=headAmount*response*(water?.21:.11);
      head.rotation.z-=headAmount*response*.12*Math.sin(angle);
    }
    eyes.scale.y=still?1:blinkAt(local,3.4+(piece.phase??0)%2.25);
    if(mouth){
      const cadence=(local%4.5)/4.5;
      const speaking=1-T.MathUtils.smoothstep(cadence,.62,.78);
      mouth.scale.y=still?.72:.42+speaking*(.39+.41*Math.sin(local*13.7)**2);
    }
    const turnOffset=piece.aim==null?0:((piece.aim-piece.turn+6)%4-2)*Math.PI/2;
    const aimYaw=puzzle&&piece.aimedAt!=null?T.MathUtils.clamp(turnOffset,-.92,.92):
      target?T.MathUtils.clamp(target.angle,-.92,.92):0;
    const aimPitch=target?T.MathUtils.clamp(Math.atan2(piece.base+piece.height*.62-
      target.other.base-target.other.height*.57,target.distance),-.34,.44):0;
    const frame=playStep(activity,piece.pose,local,aimYaw,aimPitch);
    animatePlay(piece,motion,frame,handAmount);
    if(motion.chainCoverEars&&motion.leftArm&&motion.arm){
      for(const [side,arm] of [[-1,motion.leftArm],[1,motion.arm]]){
        const ear=motion.head.position.clone().add(v(side*piece.headRadius*piece.scale*.9,-.028,-.012));
        movePlayingArm(arm,arm.wrist.clone().lerp(ear,motion.chainCoverEars));
      }
    }
    if(activity==='binoculars')head.rotation.y=frame.yaw*handAmount;
    if(spin)spin.rotation.z=still?0:local*3.8+.65*Math.sin(local*1.97);
    if(foam&&spraying){
      foam.visible=false;
      if(!still&&!ending&&!puzzle)directedPlay(piece,foam,target,local);
    }else if(foam){
      const burst=frame.splash??0;
      foam.visible=!still&&frame.splash!==null&&handAmount>.11;
      foam.position.copy(foamRest);
      foam.position.y+=Math.sin(burst*Math.PI)*.147*handAmount;
      foam.position.z+=.083*burst;
      foam.scale.setScalar(.72+burst*.96);
    }
    if(puzzle){
      puzzleActivity.update(piece,time,!still);
      if(piece.aim!=null)head.rotation.y+=T.MathUtils.clamp(turnOffset,-.98,.98);
      if(!still&&motion.chainStartle){
        head.position.y-=.017*motion.chainStartle;
        head.rotation.x+=.24*motion.chainStartle;
        head.rotation.z-=.10*motion.chainStartle;
      }
      if(puzzle.phase==='seen'&&piece.puzzlePayoff==='placard')head.lookAt(root.localToWorld(eye()));
    }
  }
  if(waterSprays.count)waterSprays.instanceMatrix.needsUpdate=true;
  if(bubbleSprays.count)bubbleSprays.instanceMatrix.needsUpdate=true;
  if(driverHead){
    const onCall=puzzle?.phase==='setup';
    const agitation=onCall?puzzle.urgency??0:0;
    driverPhone.visible=Boolean(onCall);
    driverPhone.rotation.z=still?0:.12+Math.sin(t*(4+agitation*2))*.014*agitation;
    const steering=ending?.phase==='drive'?(ending.car?.steer??0):0;
    driverHead.rotation.y=onCall?-.16:still?0:.36*steering+.055*Math.sin(t*1.29);
    driverHead.rotation.x=onCall?.24+(still?0:.06*Math.sin(t*(2+agitation))):
      still?0:.038*Math.sin(t*1.53)+.10*(ending?.car?.brake??0);
    for(const eyes of driverEyes)eyes.scale.y=still?1:blinkAt(t+.27,4.6);
  }
  for(const prop of obstacles)prop.animate?.(t,still,ending?.phase==='drive');
}
function finish(exhausted=false) {
  if((!parked.length && !exhausted) || tally) return;
  tally=true;
  nextCheck=null;
  suggestedTarget=null;
  groupFocus=null;demoFramed=true;setView();
  const count=hiddenKids().length;
  roundRecord=saveRoundScore(count);
  startEstimate(count);
  say(!parked.length?'There was nowhere for the next child to hide.':
    count<parked.length?'The driver spotted a kid. The meeting can wait.':
      hiddenKidsTitle(count)+' Apparently the driveway looks clear.');
  refresh();
  if(mode==='3d')startEnding();
}
function updateTally(count) {
  const groups=new Set(parked.map(piece=>piece.playgroup).filter(Boolean)).size;
  const summary=count+' hidden · '+(parked.length-count)+' visible · '+groups+
    (groups===1?' playgroup.':' playgroups.');
  for(const id of ['tally','xrTally']) $(id).textContent=summary;
}
function scoreKey(){
  const geometry=fields.map(([key])=>Math.round(sizes[key]*1000)).join('/');
  return 'blindzone.best.v1/'+mode+'/'+profile?.name+'/'+geometry;
}
function personalBest(){
  try{return Number(localStorage.getItem(scoreKey()))||0;}
  catch{return 0;}
}
function saveRoundScore(count){
  if(usedAuto)return 'Auto-fill round.';
  const best=personalBest();
  if(count>best){
    try{localStorage.setItem(scoreKey(),String(count));}
    catch{return '';}
    return 'New personal best for this setup.';
  }
  if(best===0)return '';
  if(count===best)return 'You matched your personal best.';
  const gap=best-count;
  return gap+' '+(gap===1?'child':'children')+' shy of your personal best.';
}
// Estimate a round's potential with two example passes over the same lineup
// and obstacles. Players can rerun the layout and try to beat that benchmark.
function startEstimate(score){
  estimate={best:score,score,trial:0,search:null,next:crowd(crowdSeed),board:[],cache:new Map(),done:false};
}
function* benchmarkMove(identity,trial){
  const order=trial?[3,2,4,1,0]:[2,3,4,1,0];
  const partners=availablePartners(false).slice(0,4);
  for(const index of order.slice(0,2)){
    const piece=child(identity,index);
    for(const host of partners){
      const target=groupFor(host,piece);
      if(target)return {target,piece:target.piece};
      yield;
    }
  }
  for(const index of order){
    const piece=child(identity,index),target=nearestSpace(piece,true);
    if(target)return {target,piece};
    yield;
  }
  return null;
}
function tickEstimate(){
  if(!estimate||estimate.done)return;
  // The solver reads the current board. Substitute the benchmark board only
  // during the synchronous search slice, so rendering and input keep the round.
  const liveParked=parked,liveCache=groupCache;
  parked=estimate.board;groupCache=estimate.cache;
  try{
    estimate.search??=benchmarkMove(estimate.next(),estimate.trial);
    const step=searchSlice(estimate.search);
    if(!step.done)return;
    estimate.search=null;
    if(step.value){
      const {target,piece}=step.value;
      recordPlacement(target,piece,placedChild);
      groupCache.clear();
      estimate.best=Math.max(estimate.best,parked.length);
    }else if(++estimate.trial<2){
      estimate.board=[];
      estimate.cache=new Map();
      estimate.next=crowd(crowdSeed);
    }else {
      estimate.done=true;
      estimate.board=[];
      estimate.cache.clear();
    }
  }finally{
    parked=liveParked;groupCache=liveCache;
  }
  if(estimate.done)showEstimate();
}
function showEstimate(){
  const result=$('potential'), xr=$('xrPotential');
  result.hidden=xr.hidden=!tally||!estimate;
  if(!tally||!estimate)return;
  const {score,best,done}=estimate;
  const message=!done?'Estimating this round’s potential…':best?
    Math.round(score/best*100)+'% of estimated potential · '+score+' of '+best+' children hidden.':
    'Estimated potential · 0 children hidden.';
  if(result.textContent!==message)result.textContent=xr.textContent=$('roundPotential').textContent=message;
}

function setObstacles(){
  clear(streetProps);
  obstacles=makeStreetProps({width:sizes.width,length:Math.min(5,blindDistance(0)),ceiling:forwardCeiling,rng:seededRandom(layoutSeed)});
  for(const obstacle of obstacles)streetProps.add(obstacle.group);
}
const inflatables=new T.Group();
const vinylMaterials=new WeakMap();
root.add(inflatables);
const departureMarks=new T.Group();
neighborhood.add(departureMarks);
const tyreMarkMaterial=new T.MeshBasicMaterial({color:0x212629,vertexColors:true,
  transparent:true,opacity:.85,depthWrite:false,side:T.DoubleSide});

// Sample the scrubbing front tyres along the route and reveal their tracks as the car
// moves. Clip each strip to the exposed asphalt between the sidewalks.
function makeTyreMarks(route){
  const wheels=coachwork.userData.wheels.filter(wheel=>wheel.front);
  const step=.035,positions=[],colors=[],counts=[0];
  const left=road.x-road.length/2,right=road.x+road.length/2;
  function tread(car,wheel){
    const {x,z}=wheel.steering.position;
    const centre=wheelPosition(car,x,z),yaw=car.yaw+car.steer;
    return [-.25,0,.25].map(offset=>{
      const treadOffset=wheel.radius*offset;
      return {x:centre.x+treadOffset*Math.cos(yaw),z:centre.z-treadOffset*Math.sin(yaw),alpha:offset===0?car.skid:0};
    });
  }
  let previous=route.at(0);
  for(let i=1;i<=Math.ceil(route.completeAt/step);i++){
    const next=route.at(i*step);
    if(previous.skid||next.skid)for(const wheel of wheels){
      const from=tread(previous,wheel),to=tread(next,wheel);
      for(let side=0;side<2;side++){
        const corners=[from[side],to[side],to[side+1],from[side+1]];
        if(corners.every(p=>p.z<=road.nearEdge)||corners.every(p=>p.z>=road.farEdge))continue;
        for(const corner of [0,1,2,0,2,3]){
          const {x,z,alpha}=corners[corner];
          positions.push(T.MathUtils.clamp(x,left,right),road.y+.002,
            T.MathUtils.clamp(z,road.nearEdge,road.farEdge));
          colors.push(1,1,1,alpha);
        }
      }
    }
    counts.push(positions.length/3);
    previous=next;
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,4));
  geometry.setDrawRange(0,0);
  departureMarks.add(new T.Mesh(geometry,tyreMarkMaterial));
  return {geometry,step,counts};
}

function endingCaption(title,line,impact=false) {
  const caption=$('endingCaption');
  caption.hidden=false;
  caption.dataset.impact=String(impact);
  caption.toggleAttribute('data-driver',ending?.phase==='glance');
  $('endingTitle').textContent=title;
  $('endingLine').textContent=line;
}
function updateDriverAside(){
  const aside=$('driverAside');
  aside.hidden=Boolean(puzzle||ending)||!driver||!parked.length;
  if(!aside.hidden)aside.textContent=visiblePlaced.length?'Wait. Where did they come from?':
    'Looks clear from up here. Must be a very quiet neighborhood.';
}
function clearEnding(){
  reviewVisible=false;
  if(!ending)return;
  gameAudio.stopEngine();
  for(const {piece} of ending.paths)piece.group.visible=true;
  inflatables.clear();
  clear(departureMarks);
  for(const {group,x,y,z} of ending.roadside){group.position.set(x,y,z);group.rotation.set(0,0,0);}
  for(const vehicle of [model,driverAvatar]){
    vehicle.position.set(0,0,0);
    vehicle.rotation.set(0,0,0);
  }
  for(const wheel of coachwork.userData.wheels){
    wheel.steering.position.y=wheel.radius;
    wheel.steering.rotation.y=0;
    wheel.roll.rotation.x=0;
  }
  coachwork.userData.brakeLamps.emissiveIntensity=0;
  for(const obstacle of obstacles){
    obstacle.group.visible=true;
    obstacle.group.position.set(obstacle.x,0,obstacle.z);
    obstacle.group.rotation.set(0,obstacle.turn*Math.PI/2,0);
    obstacle.kick=null;
  }
  $('endingCaption').hidden=true;
  ending=null;
}
function startEnding(){
  if(mode!=='3d'||!tally)return;
  clearEnding();
  endGesture();
  const paths=visiblePlaced.length?[]:parked.map(piece=>({piece}));
  const width=inch(profile.width),wheelbase=inch(profile.wheelbase);
  const route=paths.length?createDeparture({wheelbase,frontAxle:inch(profile.frontAxle),halfWidth:width/2,
    track:Math.abs(coachwork.userData.wheels[0].steering.position.x),nearEdge:road.nearEdge,
    laneZ:(road.z+road.farEdge)/2,curbZ:road.farEdge,roadY:road.y,sidewalkY:road.sidewalkY}):null;
  const marks=paths.length?makeTyreMarks(route):null;
  const roadside=route?curbsideProps.map(prop=>({...prop,
    impact:firstDepartureContact(route,prop,{width,length:Math.max(inch(profile.length),sizes.length+.85)}),struck:false})):[];
  ending={paths,route,wheelbase,marks,roadside,lastPhysics:0,phaseAt:performance.now(),phase:'count',reduced:reducedMotion.matches};
  // Campaign players have just seen the crowded driveway. On timeout, cut
  // straight to what the driver can see. The sandbox first shows its count.
  if(puzzle?.phase==='left'){
    showEndingGlance(ending.phaseAt);
    return;
  }
  driver=false;
  driverLookYaw=driverLookPitch=0;
  setView();
  refresh();
  const hidden=hiddenKids().length;
  endingCaption(hiddenKidsTitle(hidden),hidden?'From the driveway, they’re right there. Now look over the hood.':
    'See what the driver can spot over the hood.');
}
function showEndingGlance(time){
  ending.phase='glance';
  ending.phaseAt=time;
  driver=true;
  driverLookYaw=driverLookPitch=0;
  setView();
  refresh();
  endingCaption('Driver',visiblePlaced.length?'“Wait. There’s someone right in front of me.”':
    '“Nothing in my way. And somehow I’m still late.”');
}
// Exchange the cast for vinyl doubles, preserving each outfit and pose. Only
// the doubles get the rubbery impact animation, which leaves the ground clean.
function inflatableCopy(original){
  const standIn=new T.Group();
  original.updateWorldMatrix(true,true);
  const inverse=original.matrixWorld.clone().invert();
  original.traverseVisible(part=>{
    if(!part.isMesh||part.material===groundShade)return;
    if(!vinylMaterials.has(part.material)){
      const vinyl=part.material.clone();
      if(vinyl.isMeshStandardMaterial){vinyl.roughness=.28;vinyl.metalness=.04;}
      vinylMaterials.set(part.material,vinyl);
    }
    const copy=new T.Mesh(part.geometry,vinylMaterials.get(part.material));
    copy.matrixAutoUpdate=false;
    copy.matrix.multiplyMatrices(inverse,part.matrixWorld);
    standIn.add(copy);
  });
  standIn.position.copy(original.position);
  standIn.rotation.copy(original.rotation);
  standIn.scale.copy(original.scale);
  inflatables.add(standIn);
  original.visible=false;
  return standIn;
}
function swapInflatables(){
  const children=ending.paths.map(({piece})=>{
    const [width,depth]=footprint(piece,piece.turn);
    const group=inflatableCopy(piece.group);
    return {group,restScale:group.scale.clone(),kind:'child',turn:piece.turn,
      x:piece.x,z:piece.z,side:Math.sign(piece.x)||1,inflatable:true,
      bounds:[{w:width,h:piece.height*.5,d:depth}]};
  });
  const loose=obstacles.map(obstacle=>{
    if(!obstacle.animate)return obstacle;
    const group=inflatableCopy(obstacle.group);
    return {...obstacle,group,restScale:group.scale.clone(),inflatable:true};
  });
  ending.loose=[...loose,...children];
}
// Sweep the moving bumper against each prop's footprint. The first contact
// kicks it outward, and damping settles the bounce and spin as the car leaves.
function moveLooseProps(car,t,still){
  const sin=Math.sin(car.yaw),cos=Math.cos(car.yaw),bodyWidth=inch(profile.width)*.5;
  for(const obstacle of ending.loose){
    const object=obstacle.group,air=obstacle.inflatable;
    const ext=obstacle.bounds[0];
    if(!obstacle.kick){
      const dx=obstacle.x-car.x,dz=obstacle.z-car.z;
      const ahead=dx*sin+dz*cos,lateral=dx*cos-dz*sin;
      const width=Math.abs(cos)*ext.w+Math.abs(sin)*ext.d;
      const depth=Math.abs(sin)*ext.w+Math.abs(cos)*ext.d;
      if(Math.abs(lateral)>bodyWidth+width||ahead>depth+.025||ahead< -inch(profile.length))continue;
      const sign=Math.abs(lateral)>.07?Math.sign(lateral):obstacle.side;
      const variation=.5+.5*Math.sin(obstacle.x*8.7+obstacle.z*3.3);
      const slide=air?3.65+variation*2.1:ext.h>.31?1.68:Math.max(1.6,3.0-ext.w-ext.d);
      const forward=air?1.05+variation*1.7:.78;
      const impactGain=T.MathUtils.clamp(car.speed/6,.24,1.15)*(air?1.20:1);
      obstacle.kick={t,vx:(cos*sign*slide+sin*forward)*impactGain,
        vz:(-sin*sign*slide+cos*forward)*impactGain,sign,variation,impactGain};
      gameAudio.impact(obstacle.kind,air);
    }
    const {t:start,vx,vz,sign,variation,impactGain}=obstacle.kick,age=still?3:Math.min(3,Math.max(0,t-start));
    const drag=1-Math.exp(-age*(air?1.68:1.75)),ball=obstacle.kind==='ball';
    const bounce=still?0:Math.abs(Math.sin(age*(air?5.8:10.6)))*Math.exp(-age*(air?1.58:3.8))*
      (air?.97+variation*.56:.26)*impactGain;
    object.rotation.y=obstacle.turn*Math.PI/2+sign*drag*(air?2.4+variation*2.6:1.72)*impactGain;
    object.rotation.x=drag*(ball?6.3:air?2.2+variation*3.0:.43)*impactGain;
    object.rotation.z=sign*drag*(ball?3.9:air?4.4+variation*3.5:1.43)*impactGain;
    const rise=(Math.abs(Math.sin(object.rotation.z))*Math.min(Math.max(ext.w,ext.h),.50)+
      Math.abs(Math.sin(object.rotation.x))*Math.min(ext.d,.45))*(ball?0:.70);
    object.position.set(obstacle.x+vx*drag,bounce+rise,obstacle.z+vz*drag);
    if(air){
      const squash=still?0:.37*Math.exp(-age*2.8)*Math.sin(age*17);
      object.scale.set(1+squash*.47,1-squash,1-squash*.59).multiply(obstacle.restScale);
      if(age>2.45)object.visible=false;
    }
  }
}
function tickEnding(time){
  if(!ending)return;
  if(ending.phase==='result'){
    if(!ending.reviewed&&time-ending.settledAt>=2000){
      ending.reviewed=true;
      reviewVisible=true;
      refreshRoundPanel();
      if(!puzzle&&screen.getBoundingClientRect().bottom>100)$('roundReviewTitle').focus({preventScroll:true});
    }
    return;
  }
  const elapsed=time-ending.phaseAt;
  if(ending.phase==='count'){
    if(elapsed>=endingCountTime)showEndingGlance(time);
    return;
  }
  if(ending.phase==='glance'){
    if(elapsed<endingGlanceTime)return;
    if(!ending.route){
      ending.phase='result';
      ending.settledAt=time;
      endingCaption(parked.length?'The car stayed parked.':'Nobody was in the blind zone.',
        parked.length?'The driver saw a child and stopped before pulling away.':'The next child was too large to hide in this setup.');
      if(parked.length)gameAudio.cue('win');
      refresh();
      return;
    }
    ending.phase='drive';
    ending.phaseAt=time;
    swapInflatables();
  }
  // Give the stationary glance its own clock. The moving cockpit and the
  // exterior shot then share one drive clock, including the curb impacts.
  const t=ending.reduced?ending.route.completeAt:(time-ending.phaseAt)/1000;
  if(driver&&t>=departureCutAt){
    driver=false;
    refresh();
    board.visible=false;
    endingCaption('The driver pulls away.','“If I catch the light, I can still make it.”');
    setView();
  }
  const car=ending.route.at(t);
  ending.car=car;
  if(!ending.reduced&&t<ending.route.completeAt){
    const level=1-T.MathUtils.smoothstep(t,ending.route.completeAt-1,ending.route.completeAt);
    gameAudio.engine(car.speed,car.load,level,profile.name===puzzles.at(-1).vehicle);
    gameAudio.tyreScrub(car.skid,car.speed);
  }
  if(ending.route.curbAt!==null&&t>=ending.route.curbAt&&!ending.curbHit){
    ending.curbHit=true;
    gameAudio.impact('curb');
    endingCaption('The turn runs wide.','The driver brakes as the front tyres climb the curb.',true);
  }
  for(const item of ending.roadside){
    const hit=item.impact;
    if(!hit||t<hit.time)continue;
    if(!item.struck){
      item.struck=true;
      gameAudio.impact(item.kind);
    }
    const age=ending.reduced?2:t-hit.time;
    if(item.kind==='sign'){
      // The thin plastic figure folds onto the curb ahead of the outer tyre.
      const fallen=T.MathUtils.smoothstep(age,0,.15);
      const tip=fallen*Math.PI/2,slide=fallen*Math.min(.11,hit.impactSpeed*.018);
      item.group.position.set(item.x+hit.normalX*slide,item.y+.092*Math.sin(tip),item.z+hit.normalZ*slide);
      item.group.rotation.set(tip,fallen*Math.atan2(hit.normalX,hit.normalZ),0,'YXZ');
      continue;
    }
    const slide=(1-Math.exp(-age*4.6))*Math.min(.59,hit.impactSpeed*.16);
    const tip=T.MathUtils.smoothstep(age,0,.40)*Math.PI/2;
    const bounce=ending.reduced?0:Math.abs(Math.sin(age*13))*Math.exp(-age*7)*.13;
    item.group.position.set(item.x+hit.normalX*slide,item.y+item.radius*Math.sin(tip)*.72+bounce,item.z+hit.normalZ*slide);
    item.group.rotation.set(hit.normalZ*tip,.31*slide,-hit.normalX*tip,'YXZ');
  }
  for(const vehicle of [model,driverAvatar]){
    vehicle.position.set(car.x,car.y,car.z);
    vehicle.rotation.set(car.pitch,car.yaw,car.roll,'YXZ');
  }
  if(driver)setView();
  coachwork.userData.brakeLamps.emissiveIntensity=car.brake*.95;
  const turn=Math.tan(car.steer);
  for(const [index,wheel] of coachwork.userData.wheels.entries()){
    const {position}=wheel.steering;
    position.y=wheel.radius;
    const world=model.localToWorld(position.clone());
    position.y+=T.MathUtils.clamp(ending.route.groundAt(world.z)+wheel.radius-world.y,-.14,.14);
    wheel.steering.rotation.y=wheel.front?Math.atan2(ending.wheelbase*turn,ending.wheelbase-position.x*turn):0;
    wheel.roll.rotation.x=car.wheelTravel[index]/wheel.radius;
  }
  const {geometry,step,counts}=ending.marks;
  geometry.setDrawRange(0,counts[Math.min(counts.length-1,Math.floor(t/step))]);
  for(let next=ending.lastPhysics+.08;next<t;next+=.08){
    moveLooseProps(ending.route.at(next),next,ending.reduced);
  }
  moveLooseProps(car,t,ending.reduced);
  ending.lastPhysics=t;
  if(t>=ending.route.completeAt){
    gameAudio.stopEngine();
    gameAudio.cue('left');
    inflatables.clear();
    ending.phase='result';
    ending.settledAt=time;
    const count=ending.paths.length;
    endingCaption(hiddenKidsTitle(count),
      '“They came out of nowhere.”',true);
    refresh();
    board.visible=false;
    if(puzzle?.phase==='left'){
      $('puzzleStatus').textContent='The driver pulled away. Retry the same layout to try another chain.';
      showPuzzleReview();
    }
  }
}
function updateDieselExhaust(time){
  const outlet=mode==='3d'&&puzzle&&!driver&&!reducedMotion.matches?coachwork.userData.exhaust:null;
  const departure=ending?.route&&(ending.phase==='drive'||ending.phase==='result')?ending:null;
  const haze=dieselExhaust.update(time,outlet,departure,camera.position.z);
  if(haze===exhaustHaze)return;
  // Only the loss cutaway gets street-wide haze. Restore the sunny scene
  // as the smoke disperses, including when a player retries mid-cloud.
  neighborhoodFog.near=T.MathUtils.lerp(23,1,haze);
  neighborhoodFog.far=T.MathUtils.lerp(68,21,haze);
  neighborhoodFog.color.copy(sky).lerp(sootHaze,haze*.88);
  if(mode==='3d')scene.background=haze?neighborhoodFog.color:sky;
  exhaustHaze=haze;
}
for(const button of document.querySelectorAll('[data-auto]')) button.onclick=startAuto;
for(const button of document.querySelectorAll('[data-combo]')) button.onclick=previewCombo;
for(const button of document.querySelectorAll('[data-stance]')) button.onclick=cyclePose;
for(const button of document.querySelectorAll('[data-rotate]')) button.onclick=rotatePiece;
$('touchPlace').onclick=()=>{
  if(!aimedTarget||$('touchPlace').disabled)return;
  commitPlacement(aimedTarget,aimedTarget.piece??current());
};
window.addEventListener('keydown',event=>{
  if(event.repeat||event.ctrlKey||event.metaKey||event.altKey||
    event.target.closest('input, select, textarea, [contenteditable]'))return;
  if(event.key.toLowerCase()==='r')cyclePose();
  if(event.key.toLowerCase()==='q'){
    if(!puzzle)rotatePiece();
  }
  if(event.code==='Space'&&event.target===canvas&&roundInPlay()&&!tally&&!driver&&!auto&&!moveCheck){
    event.preventDefault();
    if(suggestedTarget)commitPlacement(suggestedTarget,suggestedTarget.piece??current());
    else if(hovered)place(hovered.x,hovered.z);
  }
});
for(const button of document.querySelectorAll('[data-finish]')) button.onclick=()=>finish();
for(const button of document.querySelectorAll('[data-reset]')) button.onclick=()=>restartRound(false);
for(const button of document.querySelectorAll('[data-pack]')) button.onclick=checkMove;

function followPuzzleChild(time,duration=230){
  if(puzzle.follow?.index===puzzle.selected){setView();return;}
  viewZoom=1;
  puzzle.follow={index:puzzle.selected,start:time,duration,distance:puzzle.cameraDistance,
    from:reducedMotion.matches?null:puzzle.cameraFocus?.clone()};
  setView();
}

function framePuzzleBoard() {
  const truck=puzzle.vehicleBounds;
  const front=puzzle.boardEnd+.28;
  const focus=v(0,.52,(truck.min.z+front)/2);
  const follow=puzzle.follow;
  const outward=v(Math.sin(azimuth)*Math.cos(altitude),Math.sin(altitude),Math.cos(azimuth)*Math.cos(altitude));
  const right=v(Math.cos(azimuth),0,-Math.sin(azimuth));
  const up=outward.clone().cross(right);
  const height=Math.tan(T.MathUtils.degToRad(camera.fov/2))*(follow?.82:.92);
  const width=height*camera.aspect;
  let distance=0;
  function fit(point,padding=0){
    point.sub(focus);
    const clearance=Math.max((Math.abs(point.dot(right))+padding)/width,(Math.abs(point.dot(up))+padding)/height);
    distance=Math.max(distance,point.dot(outward)+clearance);
  }
  if(follow){
    const heads=[follow.index,...puzzle.nearby].map(index=>puzzleHead(parked[index]));
    focus.copy(heads[0]).lerp(new T.Box3().setFromPoints(heads).getCenter(v()),.60);
    distance=2.25;
    for(const head of heads)fit(head,.19);
  }else{
    const board=new T.Box3(v(-sizes.width/2,0,0),v(sizes.width/2,puzzle.boardHeight,front));
    for(const {min,max} of [truck,board]){
      for(const x of [min.x,max.x])for(const y of [min.y,max.y])for(const z of [min.z,max.z])fit(v(x,y,z));
    }
  }
  if(follow?.from){
    const t=T.MathUtils.smoothstep((puzzle.rotationPausedAt??performance.now())-follow.start,0,follow.duration);
    focus.lerpVectors(follow.from,focus,t);
    distance=T.MathUtils.lerp(follow.distance??distance,distance,t);
    if(t===1)follow.from=null;
  }
  puzzle.cameraFocus=focus;
  puzzle.cameraDistance=distance;
  camera.position.copy(focus).addScaledVector(outward,distance*viewZoom);
  camera.lookAt(focus);
}

function setView() {
  if (mode !== '3d'){
    updatePuzzleEndpointPins();
    return;
  }
  const horizontalLimit=driver?T.MathUtils.radToDeg(2*Math.atan(Math.tan(T.MathUtils.degToRad(driverHorizontalFov/2))/camera.aspect)):0;
  const readingSign=driver&&puzzle?.phase==='seen'&&parked[puzzle.goalIndex].puzzlePayoff==='placard';
  // Frame the lettering and Kelly's face without moving the scoring eye.
  const verticalLimit=readingSign?Math.max(25,T.MathUtils.radToDeg(2*Math.atan(.23/camera.aspect))):driverVerticalFov;
  const viewField=driver?Math.min(verticalLimit,horizontalLimit):49;
  if(camera.fov!==viewField){camera.fov=viewField;camera.updateProjectionMatrix();}
  const revealing=puzzle?.revealAt!=null;
  $('puzzleOverview').hidden=puzzle?.phase!=='setup'||!(puzzle.follow||viewZoom!==1)||driver||revealing;
  $('overview').hidden=Boolean(puzzle)||!(groupFocus||viewZoom!==1)||driver||Boolean(ending);
  if(driver) {
    // The default aim is a slight glance down the road. Cap both axes of the
    // rectilinear view so a wide screen cannot stretch the cockpit excessively.
    // Drag-look swivels around exactly the point that defines the blind wedge.
    const pitch=driverPitch+driverLookPitch;
    const seat=eye(),ahead=seat.clone().add(v(-Math.sin(driverLookYaw)*Math.cos(pitch),
      Math.sin(pitch),Math.cos(driverLookYaw)*Math.cos(pitch)));
    if(ending?.phase==='drive'){
      model.localToWorld(seat);
      model.localToWorld(ahead);
    }
    camera.position.copy(seat);
    camera.lookAt(ahead);
  } else if(ending?.phase==='drive'||(ending?.phase==='result'&&ending.paths.length)){
    const overhead=7*Math.max(0,1.04/camera.aspect-1);
    camera.position.set(0,6.8+overhead,road.farEdge+3.27);
    camera.lookAt(4.2,.45,road.z-1.26);
  } else if(groupFocus){
    const {x,y,z,distance}=groupFocus;
    const d=distance*Math.max(1,.8/camera.aspect)*viewZoom;
    camera.position.set(x+d*Math.sin(azimuth)*Math.cos(altitude),y+d*Math.sin(altitude),z+d*Math.cos(azimuth)*Math.cos(altitude));
    camera.lookAt(x,y,z);
  } else if(puzzle){
    framePuzzleBoard();
  } else {
    const span=demoFramed?Math.max(2,...parked.map(piece=>piece.z+piece.depth)):0;
    const focusZ=demoFramed?(span-inch(profile.length))/2:.35;
    const framing=demoFramed?(span+inch(profile.length))*.85:0;
    const distance=Math.max(6.5,framing)*Math.max(1,.85/camera.aspect)*viewZoom;
    camera.position.set(distance*Math.sin(azimuth)*Math.cos(altitude),distance*Math.sin(altitude),
      focusZ+distance*Math.cos(azimuth)*Math.cos(altitude));
    camera.lookAt(0,.42,focusZ);
  }
  syncView();
  camera.updateMatrixWorld();
  updatePuzzleEndpointPins();
  updatePuzzleAimMarks();
}
function syncView() {
  model.visible=neighborhood.visible=mode==='3d';
  streetProps.visible=mode==='3d';
  driverAvatar.visible=mode==='3d' && !driver;
  puzzleActivity.setMarkersVisible(mode==='3d'&&!driver);
  const glass=coachwork.userData.windshield;
  glass.material=driver?interiorGlass:glass.userData.exteriorMaterial;
  glass.visible=!driver||sizes.setback>sizes.length+.15;

  $('driver').setAttribute('aria-pressed',String(driver));
  $('driver').textContent=driver?'Street view':'Driver’s view';
  $('revealDriver').textContent=driver?'Back to street view':'Take the driver’s seat';
}
$('driver').onclick = () => {
  clearEnding();
  driver = !driver;
  driverLookYaw=driverLookPitch=0;
  if(driver){stopAuto();moveCheck=null;}
  setView();
  refresh();
};
$('revealDriver').onclick=()=>{
  const inEnding=ending!==null;
  if(inEnding){
    clearEnding();
    driver=true;
    driverLookYaw=driverLookPitch=0;
    setView();
    refresh();
  }else $('driver').click();
  screen.closest('.stage').scrollIntoView({block:'start'});
  $('driver').focus({preventScroll:true});
};
$('replayEnding').onclick=startEnding;
$('startRound').onclick=beginRound;
function launchPuzzle(event,index){
  if(event.pointerType)touchInput=event.pointerType==='touch';
  puzzleFullscreen.enter();
  startPuzzle(index);
}
$('startPuzzle').onclick=event=>launchPuzzle(event,0);
if(nativeGame){
  const info=$('appInfo');
  $('appContinue').onclick=event=>launchPuzzle(event,unlockedPuzzle);
  $('openAppInfo').onclick=()=>info.showModal();
  $('closeAppInfo').onclick=()=>info.close();
  window.blindZoneSetActive=active=>{
    appActive=active;
    updatePuzzlePause();
  };
  document.addEventListener('visibilitychange',updatePuzzlePause);
  window.blindZoneBack=()=>{
    if(info.open)info.close();
    else if($('puzzleRotate').open)$('puzzleRotate').querySelector('button').click();
    else if($('puzzleReview').open)dismissPuzzleReview();
    else if(puzzle)leavePuzzle();
    else return false;
    return true;
  };
}
$('acceptPuzzleBrief').onclick=()=>{
  if(puzzle?.phase!=='intro'||puzzle.introAccepted)return;
  puzzle.introAccepted=true;
  $('puzzleBrief').hidden=true;
  focusPuzzle();
};
$('puzzleGoalPin').onclick=()=>tapPuzzleChild(parked[puzzle?.goalIndex]);
$('puzzleLevel').onchange=event=>startPuzzle(Number(event.target.value));
$('puzzleRetry').onclick=()=>startPuzzle(puzzle.index);
$('puzzleNext').onclick=$('puzzleReviewNext').onclick=advancePuzzle;
$('puzzleReviewRetry').onclick=()=>startPuzzle(puzzle.index);
$('puzzleReview').addEventListener('cancel',event=>{
  event.preventDefault();
  dismissPuzzleReview();
});
$('leavePuzzle').onclick=leavePuzzle;
$('packingMenu').onclick=()=>restartRound(false);
$('startDemo').onclick=startAuto;
$('retryRound').onclick=()=>restartRound(true);
$('newRound').onclick=()=>restartRound(false);
$('reviewRound').onclick=()=>{
  clearEnding();
  driver=false;
  setView();
  refresh();
};
function showWholeBoard(){
  groupFocus=null;
  if(puzzle)puzzle.follow=null;
  viewZoom=1;
  setView();
}
$('overview').onclick=$('puzzleOverview').onclick=showWholeBoard;
function pointerRay(x,y) {
  const bounds = screen.getBoundingClientRect();
  ray.setFromCamera(new T.Vector2((x-bounds.left)/bounds.width*2-1,1-(y-bounds.top)/bounds.height*2),camera);
  return ray.ray;
}
function markedPuzzleChild(event,bounds,radius){
  let nearest=null;
  for(const mark of puzzle.marks){
    if(mark.node.hidden)continue;
    const distance=Math.hypot(mark.x+bounds.left-event.clientX,mark.y+bounds.top-event.clientY);
    if(distance>=radius)continue;
    nearest=parked[mark.index];radius=distance;
  }
  return nearest;
}
function pickedPuzzleChild(event){
  const bounds=screen.getBoundingClientRect();
  const touch=event.pointerType==='touch';
  const hit=markedPuzzleChild(event,bounds,19)??pickedKid()??(touch?markedPuzzleChild(event,bounds,22):null);
  if(hit)return hit;
  // Leave a little room around small models when the whole driveway is in view.
  let radius=event.pointerType==='touch'?14:7,nearest=null;
  for(const piece of parked){
    const head=piece.group.userData.motion.head.getWorldPosition(v()).project(camera);
    if(Math.abs(head.x)>1||Math.abs(head.y)>1||Math.abs(head.z)>1)continue;
    const x=bounds.left+(head.x+1)*bounds.width/2;
    const y=bounds.top+(1-head.y)*bounds.height/2;
    const distance=Math.hypot(x-event.clientX,y-event.clientY);
    if(distance>=radius)continue;
    nearest=piece;radius=distance;
  }
  return nearest;
}
let drag;
let pinch=null;
const fingers=new Map();
const pinchSpan=()=>{
  const [a,b]=fingers.values();
  return Math.hypot(a.x-b.x,a.y-b.y);
};
const canvas=renderer.domElement;
touchDefault.addEventListener('change',()=>{
  touchInput=touchDefault.matches;
  refreshTouchTools();
});
canvas.tabIndex=0;
canvas.setAttribute('aria-label','Driveway scene');
canvas.addEventListener('keydown',event=>{
  if(!puzzleIsEditable(performance.now())||event.ctrlKey||event.metaKey||event.altKey)return;
  const key=event.key;
  if(!['ArrowLeft','ArrowUp','ArrowRight','ArrowDown','Enter',' ','Backspace'].includes(key))return;
  event.preventDefault();
  const choices=puzzle.nearby;
  if(!choices.length)return;
  if(key==='Enter'||key===' '||key==='Backspace'){
    if(event.repeat)return;
    const initial=puzzle.tutorial?choices[0]:choices.find(index=>index!==puzzle.previous);
    tapPuzzleChild(parked[key==='Backspace'?puzzle.previous:puzzle.keyFocus??initial]);
    return;
  }else{
    const step=key==='ArrowLeft'||key==='ArrowUp'?-1:1;
    const index=choices.indexOf(puzzle.keyFocus);
    puzzle.keyFocus=choices[index<0?(step>0?0:choices.length-1):(index+choices.length+step)%choices.length];
  }
  updatePuzzleControls();
});
canvas.addEventListener('wheel',event=>{
  if(mode!=='3d'||driver||ending||puzzle?.phase==='intro'||event.ctrlKey)return;
  event.preventDefault();
  const delta=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?screen.clientHeight:1);
  viewZoom=T.MathUtils.clamp(viewZoom*Math.exp(delta*.0012),.48,2.15);
  setView();
  aim(pointerAim(event.clientX,event.clientY));
},{passive:false});
canvas.oncontextmenu=e=>{
  e.preventDefault();
  cyclePose();
  aim(pointerAim(e.clientX,e.clientY));
};
canvas.onpointerdown=e=>{
  if(puzzle?.phase==='intro'||ending&&ending.phase!=='result')return;
  const touch=e.pointerType==='touch';
  if(touch){
    touchInput=true;
    refreshTouchTools();
    if(mode==='3d'&&!driver&&!ending){
      fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      canvas.setPointerCapture(e.pointerId);
      if(fingers.size===2){
        // A second finger promotes aiming or orbit to pinch zoom. Keep the
        // world-space preview anchored even as the camera moves.
        pinch={span:Math.max(1,pinchSpan()),zoom:viewZoom};
        drag=null;
      }
      if(pinch)return;
    }
  }else if(touchInput&&!touchDefault.matches){
    touchInput=false;
    refreshTouchTools();
  }
  if(!e.isPrimary || e.button!==0) return;
  if(mode==='3d'&&driver){
    drag={x:e.clientX,y:e.clientY,id:e.pointerId,look:true,yaw:driverLookYaw,pitch:driverLookPitch};
    canvas.setPointerCapture(e.pointerId);
    return;
  }
  suggestedTarget=null;
  refreshComboControls();
  for(const button of document.querySelectorAll('[data-pack]')){
    if(!moveCheck)button.textContent='Find a move';
  }
  pointerRay(e.clientX,e.clientY);
  const piece=puzzle
    ?(puzzleIsEditable(performance.now())?pickedPuzzleChild(e):null)
    :(marks.length===2||mode==='3d'?pickedKid():null);
  const grip=groundPoint(e.clientX,e.clientY);
  drag={x:e.clientX,y:e.clientY,id:e.pointerId,azimuth,altitude,piece,touch,tapRadius:puzzle&&touch?12:8,
    orbit:mode==='3d' && !driver && (puzzle||e.shiftKey ||
      (!piece && (!grip || !inForwardStrip(grip.x,grip.z))))};
  canvas.setPointerCapture(e.pointerId);
  if(!drag.orbit && !piece) aim(grip);
};
canvas.onpointermove=e=>{
  if(ending&&ending.phase!=='result')return;
  if(fingers.has(e.pointerId)){
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pinch){
      if(fingers.size>=2){
        viewZoom=T.MathUtils.clamp(pinch.zoom*pinch.span/Math.max(1,pinchSpan()),.48,2.15);
        setView();
      }
      return;
    }
  }
  if(!e.isPrimary) return;
  if(drag?.look){
    driverLookYaw=T.MathUtils.clamp(drag.yaw+(e.clientX-drag.x)*.005,-.74,.74);
    driverLookPitch=T.MathUtils.clamp(drag.pitch-(e.clientY-drag.y)*.004,-.28,.20);
    setView();
  }else if(drag?.orbit) {
    if(puzzle){
      if(!drag.orbiting&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<drag.tapRadius)return;
      drag.orbiting=true;
    }else if(!drag.touch)aim(null);
    azimuth=drag.azimuth-(e.clientX-drag.x)*.009;
    altitude=T.MathUtils.clamp(drag.altitude+(e.clientY-drag.y)*.008,.14,1.48);
    setView();
  } else if(e.pointerType==='touch') {
    if(drag&&!drag.piece)aim(groundPoint(e.clientX,e.clientY));
  } else aim(pointerAim(e.clientX,e.clientY));
};
canvas.onpointerup=e=>{
  fingers.delete(e.pointerId);
  if(pinch){if(!fingers.size)pinch=null;return;}
  if(!drag || e.pointerId!==drag.id) return;
  const gesture=drag;
  drag=null;
  if(gesture.look)return;
  const tap=!gesture.orbiting&&Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)<gesture.tapRadius;
  if(puzzle){
    if(tap)tapPuzzleChild(gesture.piece);
    return;
  }
  if(mode==='camera' && marks.length<2) {
    if(tap) markCamera(e.clientX,e.clientY);
  } else if(tap && gesture.piece && !gesture.orbit && !driver) {
    toggleKid(gesture.piece);
  } else if(!gesture.orbit && !driver && !gesture.piece) {
    const grip=groundPoint(e.clientX,e.clientY);
    if(gesture.touch)aim(grip);
    else if(grip)place(grip.x,grip.z);
  }
  if(!gesture.touch)aim(pointerAim(e.clientX,e.clientY));
};
canvas.onpointercancel=e=>{
  fingers.delete(e.pointerId);
  if(!fingers.size)pinch=null;
  if(drag?.id===e.pointerId)drag=null;
  if(e.pointerType!=='touch')aim(null);
};
canvas.onpointerleave=e=>{if(!drag&&e.pointerType!=='touch')aim(null);};

function restartAlignment() {
  // Two points along the parked hood's front edge establish direction and
  // ground contact. Their calibrated span uses metres in either AR mode.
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
  // Each view starts from the same metre-scale board. Camera alignment or a
  // tracked floor pose then places that board relative to the real vehicle.
  clearEnding();
  mode = next;
  if(next!=='3d'){camera.fov=49;camera.updateProjectionMatrix();}
  estimate=null;
  viewZoom=1;
  groupFocus=null;$('overview').hidden=true;
  suggestedTarget=null;
  stopAuto();
  moveCheck=null;
  nextCheck=null;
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
    if(!parked.length)aim(v(0,0,Math.max(.38,current().depth+.07)));
    say('Aim the ghost to place. R or right-click changes pose. Drag outside the wedge to orbit.');
  } else {
    updatePuzzleEndpointPins();
    restartAlignment();
  }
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
  // The two screen marks set translation and apparent hood width at one
  // chosen depth. This is a fixed overlay, so moving the phone loses alignment.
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
if(!nativeGame)navigator.xr?.isSessionSupported('immersive-ar').then(supported => {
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
    // XR hits carry world coordinates. Use their horizontal separation to
    // measure the hood and their midpoint to anchor the pavement plane.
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
    say('Aim at level pavement within the wedge.');
    return;
  }
  const headset=renderer.xr.getCamera().getWorldPosition(v());
  ray.set(headset,hit.clone().sub(headset).normalize());
  const piece=pickedKid();
  if(piece) {
    toggleKid(piece);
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
if(nativeGame)$('appLoading').hidden=true;
renderer.setAnimationLoop((time,frame) => {
  if(frame && hitSource) {
    const pose = frame.getHitTestResults(hitSource)[0]?.getPose(renderer.xr.getReferenceSpace());
    hit = pose ? v(pose.transform.position.x,pose.transform.position.y,pose.transform.position.z) : null;
    reticle.visible = !!hit;
    if(hit) reticle.position.copy(hit);
    if(marks.length===2) {
      let point=hit && Math.abs(hit.y-groundY)<.18 ? root.worldToLocal(hit.clone()) : null;
      if(point) {
        const headset=renderer.xr.getCamera().getWorldPosition(v());
        ray.set(headset,hit.clone().sub(headset).normalize());
        const support=pickedKid();
        if(support && !suggestedTarget)point=null;
      }
      aim(point && point.z>=-.35 && point.z<=displayDepth+1 ? point : null);
    }
  }
  // Resolve moves, deadlines and endings before applying the visual reactions
  // and projecting the UI through the updated camera.
  tickAuto(time);
  tickMoveCheck();
  tickNextCheck();
  tickPuzzle(time);
  tickEnding(time);
  updateDieselExhaust(time);
  if(puzzleAim.visible){
    const pulse=reducedMotion.matches?0:Math.sin(time*.004);
    puzzleAim.scale.setScalar(T.MathUtils.clamp(parked[puzzle.selected].radius+.15,.25,.38)*(1+.035*pulse));
    puzzleAim.material.opacity=.83+.065*pulse;
  }
  if(puzzle?.follow?.from&&puzzle.rotationPausedAt==null&&!driver)setView();
  tickEstimate();
  updateGesture(time);
  updateIdle(time);
  placementEffects.update(time);
  if(puzzle)chainVisuals.update(time,!reducedMotion.matches,
    puzzle.phase==='setup'&&puzzle.winAt==null&&!driver?parked[puzzle.selected]:null);
  if(mode==='3d'){
    yardDressing.update(time,reducedMotion.matches);
    puzzleYard.update(time,reducedMotion.matches);
  }
  camera.updateMatrixWorld();
  updateGhost(time);
  updateSpeech();
  updatePuzzleDriverSpeech();
  renderer.render(scene,camera);
});
