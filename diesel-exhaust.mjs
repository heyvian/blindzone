import * as T from 'three';

const {smoothstep}=T.MathUtils;
const idleBeat=.48,idleLife=2.55,idleSlots=Math.ceil(idleLife/idleBeat);
const driveBeat=.14,driveLife=3.4,driveSlots=Math.ceil(driveLife/driveBeat);
const soot=new T.Color(0x211f23),ash=new T.Color(0x65616a);

function smokeTexture(){
  // Soft lobes give the cloud the same rounded silhouette as the toys and
  // trees. A shared stamp keeps the effect cheap on a phone.
  const size=96,rgba=new Uint8Array(size*size*4);
  const lobes=[[0,-.08,.68],[-.43,-.11,.49],[-.30,.34,.49],[.13,.39,.48],[.43,.14,.49],[.31,-.27,.49]];
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=(x+.5)/size*2-1,v=(y+.5)/size*2-1;
    const curl=.044*Math.sin(u*19+v*9)*Math.cos(v*16-u*12);
    let density=0;
    for(const [cx,cy,radius] of lobes){
      const edge=Math.hypot(u-cx,v-cy)/radius+curl;
      density=Math.max(density,1-smoothstep(edge,.45,1));
    }
    const index=(y*size+x)*4;
    rgba.fill(255,index,index+3);
    rgba[index+3]=Math.round(255*density);
  }
  const texture=new T.DataTexture(rgba,size,size);
  texture.minFilter=texture.magFilter=T.LinearFilter;
  texture.needsUpdate=true;
  return texture;
}

export function makeDieselExhaust(neighborhood){
  const group=new T.Group();
  group.name='diesel exhaust';
  group.visible=false;
  neighborhood.add(group);
  const puffs=[];
  const rotation=new T.Euler(0,0,0,'YXZ'),direction=new T.Vector3();

  function puffAt(slot,age,life,seed,driving){
    const puff=puffs[slot];
    puff.visible=age>=0&&age<life;
    if(!puff.visible)return null;
    const progress=age/life,spread=1-Math.exp(-age*(driving?.82:1.24));
    const wobble=Math.sin(seed*1.97);
    const width=(driving?.28+5.1*spread:.22+1.32*spread)*(1+.13*wobble);
    puff.scale.set(width,width*(driving?.82:.89),1);
    puff.material.rotation=seed*2.39+wobble*age*.28;
    puff.material.color.copy(soot).lerp(ash,progress*.78);
    puff.material.opacity=(driving?.79:.67)*smoothstep(age,0,.13)*(1-smoothstep(progress,.28,1));
    return puff;
  }

  function update(time,outlet,departure,cameraZ){
    group.visible=Boolean(outlet);
    if(!outlet)return 0;
    if(!puffs.length){
      const map=smokeTexture();
      for(let i=0;i<idleSlots+driveSlots;i++){
        const puff=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false}));
        puffs.push(puff);
        group.add(puff);
      }
    }
    const {tip,direction:tail}=outlet;
    const now=time/1000;
    const idleUntil=departure?departure.phaseAt/1000:now;
    const lastIdle=Math.floor(Math.min(now,idleUntil)/idleBeat);
    // Fade the idle plume out if a player orbits directly behind the tail.
    // From there it would otherwise sit between the camera and the puzzle.
    const idleVisibility=smoothstep(cameraZ-tip.z,.90,1.65);
    for(let slot=0;slot<idleSlots;slot++){
      const beat=lastIdle-slot,age=now-beat*idleBeat;
      const puff=puffAt(slot,idleVisibility?age:-1,idleLife,beat,false);
      // The idle plume drifts out along the rear quarter, behind the hood.
      // It stays low enough to leave the active kids and aim markers clear.
      if(!puff)continue;
      puff.material.opacity*=idleVisibility;
      puff.position.set(tip.x+.53*age,tip.y+.48*age,tip.z-.11*age);
      puff.position.addScaledVector(tail,.68*(1-Math.exp(-age*2))+.20*age);
    }
    const elapsed=departure?(time-departure.phaseAt)/1000:-driveLife;
    const lastDrive=departure?Math.floor(Math.min(elapsed,departure.route.completeAt-.55)/driveBeat):-1;
    for(let slot=0;slot<driveSlots;slot++){
      const beat=lastDrive-slot,born=beat*driveBeat,age=elapsed-born;
      const puff=puffAt(idleSlots+slot,beat<0?-1:age,driveLife,beat,true);
      if(!puff)continue;
      const car=departure.route.at(born);
      rotation.set(car.pitch,car.yaw,car.roll);
      direction.copy(tail).applyEuler(rotation);
      // Each puff leaves the tailpipe in world space. The turn curves the
      // trail while the older smoke spreads and drifts across the street.
      puff.position.copy(tip).applyEuler(rotation);
      puff.position.x+=car.x+Math.sin(beat*2.5)*age*.46;
      puff.position.y+=car.y+.52*age+.13*age*age;
      puff.position.z+=car.z+.81*age+Math.cos(beat*2.7)*age*.28;
      puff.position.addScaledVector(direction,(1.3+car.load)*(1-Math.exp(-age*1.8))+.52*age);
    }
    return smoothstep(elapsed,.72,3.15)*(1-smoothstep(elapsed,3.55,7.35));
  }

  return {update};
}
