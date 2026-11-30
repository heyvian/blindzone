import {Mesh,MeshBasicMaterial,RingGeometry,SRGBColorSpace} from 'three';

// Pose nodes are local to a child's draw group. Keep the group's position and
// heading intact so a reaction never changes the packing or the aim checks.
const poseNodes=['head','eyes','upper','hand','leftUpper','leftHand','toy','detail','spin','foam'];

export function createPuzzleActivity(){
  const actors=new Map();
  const mutedMaterials=new Map();
  let ringGeometry,ringMaterial;

  function mutedMaterial(original){
    if(!original?.color?.isColor)return original;
    if(mutedMaterials.has(original))return mutedMaterials.get(original);
    const {h,s,l}=original.color.getHSL({},SRGBColorSpace);
    // Leave neutral materials intact, including the shared ground decal.
    if(s<.015)return original;
    const muted=original.clone();
    muted.color.setHSL(h,s*.8,l*.92,SRGBColorSpace);
    mutedMaterials.set(original,muted);
    return muted;
  }

  function record(group){
    const paints=[];
    group.traverse(mesh=>{
      if(!mesh.isMesh)return;
      const original=mesh.material;
      if(Array.isArray(original)){
        const muted=original.map(mutedMaterial);
        if(muted.some((material,i)=>material!==original[i]))paints.push({mesh,original,muted});
      }else{
        const muted=mutedMaterial(original);
        if(muted!==original)paints.push({mesh,original,muted});
      }
    });
    const motion=group.userData.motion;
    const rest=new Map();
    if(motion){
      for(const key of poseNodes){
        const node=motion[key];
        if(node)rest.set(key,{node,position:node.position.clone(),rotation:node.rotation.clone(),scale:node.scale.clone()});
      }
    }
    return {paints,rest,active:null,moving:false,startedAt:0};
  }

  function restorePose(state){
    for(const {node,position,rotation,scale} of state.rest.values()){
      node.position.copy(position);
      node.rotation.copy(rotation);
      node.scale.copy(scale);
    }
    state.moving=false;
  }

  function activityRing(piece,state){
    const head=state.rest.get('head');
    if(!head)return null;
    if(!ringGeometry){
      ringGeometry=new RingGeometry(.78,1,32).rotateX(-Math.PI/2);
      ringGeometry.userData.reusable=true;
      ringMaterial=new MeshBasicMaterial({color:0xffc565,opacity:.88,transparent:true,depthWrite:false,toneMapped:false});
    }
    const marker=new Mesh(ringGeometry,ringMaterial);
    marker.name='Puzzle activity marker';
    marker.raycast=()=>{};
    marker.renderOrder=5;
    const radius=Math.max(.115,Math.min(.17,(piece.headRadius??.11)*(piece.scale??1)*1.48));
    marker.scale.setScalar(radius);
    marker.position.set(head.position.x,.009-piece.group.position.y,head.position.z);
    piece.group.add(marker);
    return marker;
  }

  function apply(piece,active,time){
    const {group}=piece;
    if(!group)return;
    let state=actors.get(group);
    if(!state){state=record(group);actors.set(group,state);}
    if(state.active===active)return;
    for(const {mesh,original,muted} of state.paints)mesh.material=active?original:muted;
    state.active=active;
    state.startedAt=time;
    if(active&&!state.marker)state.marker=activityRing(piece,state);
    if(state.marker)state.marker.visible=active;
    if(!active)restorePose(state);
  }

  function update(piece,time,moving){
    const state=actors.get(piece.group);
    if(!state?.active)return;
    if(!moving){
      if(state.moving)restorePose(state);
      return;
    }
    const head=state.rest.get('head');
    if(!head)return;
    state.moving=true;
    const eyes=state.rest.get('eyes');
    const elapsed=Math.max(0,(time-state.startedAt)*.001);
    const pop=Math.exp(-5.2*elapsed)*Math.sin(elapsed*18);
    const tantrum=piece.puzzleKind==='blocks';
    const beat=Math.sin(elapsed*(tantrum?18:8.4)+(piece.phase??0));
    const lift=Math.min(.037,(piece.headRadius??.12)*.37);
    head.node.position.y=head.position.y+lift*(Math.max(0,pop)+.23*beat);
    head.node.rotation.x=head.rotation.x-.27*pop+.065*beat;
    head.node.rotation.y=head.rotation.y+.14*pop+(tantrum?.19:.12)*beat;
    head.node.rotation.z=head.rotation.z+.21*pop+.065*Math.sin(elapsed*7.4);
    if(eyes){
      const blink=1-.76*Math.max(0,1-Math.abs(elapsed%2.8-.91)/.10);
      eyes.node.scale.y=eyes.scale.y*blink*(1+.16*Math.max(0,pop));
    }
  }

  function clear(piece){
    const groups=piece?[piece.group]:actors.keys();
    for(const group of groups){
      const state=actors.get(group);
      if(!state)continue;
      for(const {mesh,original} of state.paints)mesh.material=original;
      state.marker?.removeFromParent();
      restorePose(state);
      actors.delete(group);
    }
    if(actors.size===0){
      for(const material of mutedMaterials.values())material.dispose();
      mutedMaterials.clear();
      ringGeometry?.dispose();
      ringMaterial?.dispose();
      ringGeometry=ringMaterial=undefined;
    }
  }

  return {apply,update,clear,isActive:piece=>Boolean(actors.get(piece.group)?.active)};
}
