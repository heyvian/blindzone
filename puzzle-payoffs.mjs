import * as T from 'three';
import {makeProp} from './play-props.mjs';

const {clamp,lerp,smoothstep}=T.MathUtils;
export const vehiclePayoffDuration={mudSplat:1430,bubbleCloud:2050,catHood:2600};
const hoodLanding=[.55,.20],hoodPerch=[.24,.63];

// Use points on the rendered vehicle so the windshield splat and the cat's
// paws meet real surfaces. The sightline check uses the same destinations.
export function vehiclePayoffRoute(kind,{hoodPoint,windshieldPoint},eye){
  if(kind==='mudSplat'){
    const glass=(u,v)=>windshieldPoint(.75+u*.25,.55+v*.42);
    const destination=glass(0,0);
    return {glass,destination,sight:destination};
  }
  if(kind==='bubbleCloud'){
    const destination=hoodPoint(-.19,.45).add(new T.Vector3(0,.64,.36));
    return {destination,sight:destination};
  }
  if(kind==='catHood'){
    const landing=hoodPoint(...hoodLanding),destination=hoodPoint(...hoodPerch);
    const shoulder=hoodPoint(.98,0).x+.19;
    const sight=destination.clone().add(new T.Vector3(0,.21,0));
    const stare=Math.atan2(eye.x-destination.x,eye.z-destination.z);
    return {destination,sight,landing,shoulder,stare,hoodPoint};
  }
  return null;
}

function mudTexture(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=160;
  const ctx=canvas.getContext('2d');
  function stain(x,y,rx,ry,tilt,color){
    ctx.fillStyle=color;
    ctx.beginPath();ctx.ellipse(x,y,rx,ry,tilt,0,Math.PI*2);ctx.fill();
  }
  stain(79,81,36,23,-.32,'#704630');
  for(let i=0;i<13;i++){
    const angle=i*2.40;
    const spread=26+(i%4)*5;
    const x=80+Math.cos(angle)*spread,y=80+Math.sin(angle)*spread;
    stain(x,y,25-i%5*3,4+i%3*2,angle,i%3?'#79482e':'#935b3a');
    const speck=spread+21+(i%3)*6;
    stain(80+Math.cos(angle)*speck,80+Math.sin(angle)*speck,3+(i%3),2,angle,'#8c563c');
  }
  stain(72,72,18,8,-.30,'#975e40');
  stain(89,90,13,7,.41,'#583926');
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  return texture;
}

// Mounted under the chain effects so retrying or leaving clears the whole
// payoff, including any prop that was handed off from the child's rig.
export function createVehiclePayoffs(root){
  const sphere=new T.SphereGeometry(1,12,8);
  const mudSplat=new T.Group();
  const clod=new T.Mesh(sphere,new T.MeshStandardMaterial({color:0x78482f,roughness:.86}));
  clod.scale.set(.105,.085,.10);
  const splatter=new T.Mesh(new T.PlaneGeometry(1,1,8,8),new T.MeshBasicMaterial({
    map:mudTexture(),transparent:true,alphaTest:.14,depthWrite:false,side:T.DoubleSide
  }));
  splatter.renderOrder=5;
  mudSplat.add(clod,splatter);

  // Give the bubble swarm a single batch so the gag can stay big on a phone.
  const bubbleCloud=new T.InstancedMesh(sphere,new T.MeshPhysicalMaterial({color:0xecffff,
    emissive:0x396d8e,emissiveIntensity:.4,roughness:.16,clearcoat:1,iridescence:.74,
    metalness:.24,transparent:true,opacity:.49,depthWrite:false}),84);
  bubbleCloud.frustumCulled=false;
  const colors=[0xcdf4ff,0xa8e9f1,0xffbbdf,0xe4d0ff,0xe8ffe1,0xffecbd];
  for(let i=0;i<bubbleCloud.instanceMatrix.count;i++)bubbleCloud.setColorAt(i,new T.Color(colors[i%colors.length]));
  const bubble=new T.Object3D();

  const catHood=makeProp('cat');
  const visuals={mudSplat,bubbleCloud,catHood};
  let active;

  function clear(){
    if(active?.kind==='mudSplat'&&active.toy?.userData.catapult){
      const {arm,mud}=active.toy.userData.catapult;
      arm.rotation.x=0;
      mud.visible=true;
    }
    if(active?.kind==='catHood'&&active.toy)active.toy.visible=true;
    active=null;
  }

  function start({kind,child,route,time}){
    const {toy,foam}=child.group.userData.motion;
    const origin=root.worldToLocal((kind==='bubbleCloud'?foam??toy:toy).getWorldPosition(new T.Vector3()));
    active={kind,toy,route,origin,time};
    if(kind==='mudSplat'){
      const {arm,mud}=toy.userData.catapult;
      arm.rotation.x=.83;
      active.origin=root.worldToLocal(mud.getWorldPosition(origin));
      arm.rotation.x=0;
      const {uv,position}=splatter.geometry.attributes;
      for(let i=0;i<position.count;i++){
        const pt=route.glass(uv.getX(i)-.5,uv.getY(i)-.5);
        position.setXYZ(i,pt.x,pt.y,pt.z+.007);
      }
      position.needsUpdate=true;
      splatter.geometry.computeBoundingSphere();
    }else if(kind==='catHood'){
      active.heldYaw=child.turn*Math.PI/2;
      toy.userData.model.getWorldScale(catHood.scale);
      toy.visible=false;
    }
  }

  function mudFlight(age){
    const {route,origin,toy}=active;
    const {arm,mud}=toy.userData.catapult;
    const flight=clamp((age-.19)/.78,0,1);
    arm.rotation.x=.83*smoothstep(age,.04,.21)*lerp(1,.67,smoothstep(age,.23,.80));
    mud.visible=age<.19;
    clod.visible=age>=.19&&flight<1;
    splatter.visible=flight>=1;
    clod.position.copy(origin).lerp(route.destination,flight);
    clod.position.y+=4*flight*(1-flight)*1.22;
    clod.rotation.z=flight*8.1;
  }

  function fillWithBubbles(age,moving){
    const {origin,route}=active;
    const burst=Math.min(age,2.38);
    bubbleCloud.count=0;
    for(let i=0;i<bubbleCloud.instanceMatrix.count;i++){
      const since=burst-i*.020;
      if(since<0)break;
      const progress=smoothstep(since,0,1.38+(i%9)*.091);
      const spread=progress*(.29+(i%7)*.091),angle=i*2.39996;
      const coil=(moving?Math.min(age,4)*1.10:2)+progress*2.32+angle;
      bubble.position.copy(origin).lerp(route.destination,progress);
      bubble.position.x+=Math.cos(coil)*spread;
      bubble.position.y+=Math.sin(coil)*spread*.59+progress*(i%4)*.156;
      bubble.position.z+=Math.cos(angle)*progress*.72;
      const size=(.036+(i%8)*.012)*smoothstep(since,0,.18);
      bubble.scale.setScalar(Math.max(.002,size));
      bubble.updateMatrix();
      bubbleCloud.setMatrixAt(bubbleCloud.count++,bubble.matrix);
    }
    bubbleCloud.instanceMatrix.needsUpdate=true;
  }

  function catEscape(age,moving){
    const {origin,route,heldYaw}=active;
    const {landing,destination,shoulder,stare,hoodPoint}=route;
    const {legs,tail,head}=catHood.userData.cat;
    // The cat skirts the crowd, then jumps from pavement to the hood and
    // turns toward the seated eye when it has all four paws on the car.
    const floor=new T.Vector3(shoulder,.008,origin.z-.17);
    const launch=new T.Vector3(shoulder,.008,.50);
    const hop=clamp((age-1.38)/.50,0,1);
    const trot=clamp((age-1.88)/.44,0,1);
    const run=clamp((age-.40)/.98,0,1);
    let yaw;
    if(age<.40){
      const drop=smoothstep(age,.05,.40);
      catHood.position.copy(origin).lerp(floor,drop);
      catHood.position.y+=Math.sin(drop*Math.PI)*.16;
      yaw=lerp(heldYaw,Math.PI*.55,drop);
    }else if(age<1.38){
      catHood.position.copy(floor).lerp(launch,run);
      catHood.position.y+=.025*Math.abs(Math.sin(run*25));
      yaw=Math.PI;
    }else if(age<1.88){
      catHood.position.copy(launch).lerp(landing,hop);
      catHood.position.y+=Math.sin(Math.PI*hop)*.98;
      yaw=Math.atan2(landing.x-launch.x,landing.z-launch.z);
    }else{
      catHood.position.copy(hoodPoint(lerp(hoodLanding[0],hoodPerch[0],trot),lerp(hoodLanding[1],hoodPerch[1],trot)));
      const heading=Math.atan2(destination.x-landing.x,destination.z-landing.z);
      const delta=stare-heading;
      yaw=heading+Math.atan2(Math.sin(delta),Math.cos(delta))*smoothstep(age,2.21,2.55);
    }
    const stride=age>.40&&age<2.32?1:0;
    catHood.rotation.set(0,yaw,0);
    for(const [i,leg] of legs.entries())leg.rotation.x=stride*Math.sin(age*29+(i%3===0?0:Math.PI))*.48;
    tail.rotation.y=moving?Math.sin(age*5.1)*.30:.10;
    head.rotation.x=age>2.31?-.12:0;
  }

  function update(time,moving){
    if(!active)return;
    const age=moving?Math.max(0,time-active.time)/1000:3;
    if(active.kind==='mudSplat')mudFlight(age);
    else if(active.kind==='bubbleCloud')fillWithBubbles(age,moving);
    else catEscape(age,moving);
  }

  return {visuals,start,clear,update};
}
