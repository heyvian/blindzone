import {DataTexture,LinearFilter,Sprite,SpriteMaterial,SRGBColorSpace,Vector3} from 'three';

// Pose nodes are local to a child's draw group. Keep the group's position and
// heading intact so a reaction never changes the packing or the aim checks.
const poseNodes=['head','eyes','upper','hand','leftUpper','leftHand','toy','detail','spin','foam'];

function markerTexture(){
  const size=64,texels=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const radius=Math.hypot((x+.5)/size-.5,(y+.5)/size-.5);
    const edge=Math.min(radius-.25,.475-radius);
    const fill=Math.max(0,Math.min(1,Math.min(radius-.29,.435-radius)*size));
    const i=4*(y*size+x);
    texels[i]=35+220*fill;
    texels[i+1]=32+191*fill;
    texels[i+2]=28+84*fill;
    texels[i+3]=255*Math.max(0,Math.min(1,edge*size+.5));
  }
  const texture=new DataTexture(texels,size,size);
  texture.colorSpace=SRGBColorSpace;
  texture.minFilter=texture.magFilter=LinearFilter;
  texture.needsUpdate=true;
  return texture;
}

export function createPuzzleActivity(){
  const actors=new Map();
  const mutedMaterials=new Map();
  const cameraPoint=new Vector3();
  let ringMaterial;
  let markersVisible=true;

  function mutedMaterial(original){
    if(!original?.color?.isColor)return original;
    if(mutedMaterials.has(original))return mutedMaterials.get(original);
    const {h,s,l}=original.color.getHSL({},SRGBColorSpace);
    const muted=original.clone();
    muted.color.setHSL(h,s*.43,l*.86,SRGBColorSpace);
    if(original.map||original.vertexColors){
      // Apply the same treatment to pigments in maps and vertex colors after
      // Three has combined them with the base color. The originals stay shared.
      muted.onBeforeCompile=(shader,renderer)=>{
        original.onBeforeCompile.call(muted,shader,renderer);
        shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          float puzzleLuminance=dot(diffuseColor.rgb,vec3(0.2126,0.7152,0.0722));
          diffuseColor.rgb=mix(vec3(puzzleLuminance),diffuseColor.rgb,0.43);
        `);
      };
      const key=original.customProgramCacheKey();
      muted.customProgramCacheKey=()=>key+'|puzzle-muted';
    }
    mutedMaterials.set(original,muted);
    return muted;
  }

  function record(group){
    const paints=[];
    group.traverse(mesh=>{
      if(!mesh.isMesh)return;
      const original=mesh.material;
      // The contact shadow stays neutral and in the same place.
      if(mesh.geometry.type==='PlaneGeometry'&&original?.isMeshBasicMaterial&&original.transparent&&!original.depthWrite)return;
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
    return {paints,rest,active:null,moving:false,startedAt:0,pulse:1};
  }

  function restorePose(state){
    for(const {node,position,rotation,scale} of state.rest.values()){
      node.position.copy(position);
      node.rotation.copy(rotation);
      node.scale.copy(scale);
    }
    state.moving=false;
    state.pulse=1;
  }

  function activityRing(piece,state){
    const head=state.rest.get('head');
    if(!head)return null;
    if(!ringMaterial){
      ringMaterial=new SpriteMaterial({map:markerTexture(),transparent:true,depthWrite:false,toneMapped:false});
    }
    const marker=new Sprite(ringMaterial);
    marker.name='Puzzle activity marker';
    marker.raycast=()=>{};
    marker.renderOrder=5;
    marker.frustumCulled=false;
    const radius=(piece.headRadius??.11)*(piece.scale??1);
    marker.position.copy(head.position);
    marker.position.y+=radius*.28;
    marker.onBeforeRender=(renderer,scene,camera)=>{
      cameraPoint.setFromMatrixPosition(marker.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
      // Give the ring a screen-size floor for the widest puzzle board.
      const diameter=Math.max(radius*2.65,-cameraPoint.z*.031)*state.pulse;
      marker.scale.setScalar(diameter);
      marker.updateWorldMatrix(false,false);
    };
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
    if(state.marker)state.marker.visible=active&&markersVisible;
    if(!active)restorePose(state);
  }

  function setMarkersVisible(visible){
    if(markersVisible===visible)return;
    markersVisible=visible;
    for(const state of actors.values()){
      if(state.marker)state.marker.visible=state.active&&visible;
    }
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
    state.pulse=1+.25*Math.max(0,pop);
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
      ringMaterial?.map.dispose();
      ringMaterial?.dispose();
      ringMaterial=undefined;
    }
  }

  return {apply,update,clear,setMarkersVisible,isActive:piece=>Boolean(actors.get(piece.group)?.active)};
}
