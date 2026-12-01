import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {makeProp} from './play-props.mjs';

const colors=[0xf17d83,0xfdce64,0x6bbde8,0xa994ee,0xf7a465,0x83cba2];
const sites=[[1.87,.34],[-1.88,.18],[2.42,1.32],[-2.44,1.40],[2.65,2.50],[-2.69,2.55],
  [3.73,.43],[-3.74,.47],[3.81,1.83],[-3.76,1.93],[2.74,-1.53],[-2.79,-1.54]];
const themes={
  plane:[['paper-stack',2,1.5],['plane',12,1.48],['paper-crumple',7,1.09]],
  blaster:[['towel',1,1.05],['balloon-bucket',2,1.28],['blaster',3,1.30],['water-balloon',9,1.12]],
  blocks:[['fort-block',6,1.15],['blocks',4,1.4],['house-roof',2,1.46]],
  book:[['book',8,1.48],['quill',4,1.4],['paper-stack',2,1.34]],
  seedlings:[['seedlings',5,1.57],['watering-can',2,1.32],['pinecone',3,1.24]],
  skateboard:[['skateboard',3,1.1],['scooter',1,1.04],['chalk',3,1.2]],
  tablet:[['tablet',1,1.55],['paper-stack',4,1.29],['paper-crumple',3,1.16]],
  clipboard:[['clipboard',2,1.44],['paper-stack',4,1.42],['chalk',2,1.34]],
  bucket:[['bucket',3,1.39],['boat',3,1.44],['water-balloon',4,.94]],
  balloon:[['balloon',5,1.5],['water-balloon',5,1.14],['hoop',2,.85]],
  bubbles:[['bubbles',4,1.5],['bucket',2,1.17],['towel',1,1.08]],
  truck:[['truck',4,1.51],['blocks',5,1.20]],
  ball:[['ball',6,1.4],['hoop',2,.70],['chalk',2,1.20]],
  dinosaur:[['dinosaur',4,1.43],['pinecone',3,1.31],['blocks',2,1.22]],
  pinwheel:[['pinwheel',6,1.56],['chalk',2,1.34]],
  catapult:[['catapult',2,1.38],['fort-block',3,1.08],['bucket',2,1.23]],
  cat:[['towel',2,.85],['ball',4,.85],['paper-crumple',5,1.08]],
  'desk-bell':[['desk-bell',4,1.32],['blocks',3,1.22]],
  story:[['binoculars',2,1.57],['book',3,1.44],['dinosaur',3,1.32]],
};
const finishThemes={beanstalk:'seedlings',placard:'clipboard',bookCatch:'book',
  balloonCatch:'balloon',dinoCatch:'dinosaur',mudSplat:'catapult',bubbleCloud:'bubbles',catHood:'cat'};

function seedRandom(seed){
  return ()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
}

// Hundreds of loose objects can appear over a long chain. Batch the static
// props in each arrival by material and animate the group as a single unit.
function batchToys(group){
  group.updateMatrixWorld(true);
  const materials=new Map();
  group.traverseVisible(mesh=>{
    if(!mesh.isMesh)return;
    if(!materials.has(mesh.material))materials.set(mesh.material,[]);
    const geometry=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();
    geometry.applyMatrix4(mesh.matrixWorld);
    materials.get(mesh.material).push(geometry);
  });
  group.clear();
  for(const [material,parts] of materials){
    const geometry=mergeGeometries(parts);
    for(const part of parts)part.dispose();
    group.add(new T.Mesh(geometry,material));
  }
}

export function makePuzzleYard(){
  const group=new T.Group(),found=new Map();
  group.name='Puzzle yard toys';
  let level=0,seed=0;
  const setPieces=new Set();

  function add(index,kind,{prop,payoff}={}){
    if(found.has(index))return false;
    const order=found.size;
    const [x,z]=sites[order%sites.length];
    const random=seedRandom(seed+Math.imul(index+1,4787));
    const theme=finishThemes[payoff]??(prop==='house-blocks'?'blocks':prop==='watering-can'?'seedlings':
      kind==='story'?'story':prop);
    const recipe=themes[theme]??[['chalk',3,1.4],['ball',3,1.21]];
    const patch=new T.Group(),inventory={};
    let total=0;
    function place(toy,x,y,z,scale,turn){
      const object=makeProp(toy,colors[(order+total++)%colors.length],scale);
      object.position.set(x,y,z);
      object.rotation.y=turn;
      if(object.userData.foam)object.userData.foam.visible=false;
      patch.add(object);
      inventory[toy]=(inventory[toy]??0)+1;
    }
    for(const [toy,count,scale] of recipe){
      const quantity=count+(level>=5&&count>=4?Math.ceil(count*.45):0);
      for(let i=0;i<quantity;i++){
        // Keep all clutter outside the visibility strip and off the road.
        // A spiral with seeded offsets leaves room for each separate object.
        const angle=total*2.39996+random()*.37,radius=.12+Math.sqrt(total)*.166;
        const px=Math.sign(x)*T.MathUtils.clamp(Math.abs(x)+Math.cos(angle)*radius,1.56,5.4);
        const pz=Math.min(3.10,z+Math.sin(angle)*radius);
        place(toy,px,-.023,pz,scale*(.78+random()*.43),random()*Math.PI*2);
      }
    }
    if(payoff==='beanstalk'){
      place('cow',4.15,-.025,-2.76,1.08,-.82);
      place('giant-footprint',3.21,-.027,-.56,1.43,-.43);
    }
    if(theme==='skateboard'){
      place('quarter-pipe',3.46,-.025,2.25,1.12,Math.PI*.5);
      place('hopscotch',2.00,-.012,1.32,.96,.28);
    }
    if(level>=5&&order%2===0){
      const side=order%4===0?1:-1;
      const row=Math.floor(order/4);
      const ride=['bike','scooter','skateboard'][Math.floor(order/2)%3];
      place(ride,side*(3.51+.53*row),-.024,2.96-row*.79,.95,.64*(row+1)*side);
      place('hopscotch',side*(1.79+.35*row),-.011,2.66-1.34*row,.83,side*.20);
    }
    if(level>=5&&order>=5&&!setPieces.has('window')&&(theme==='plane'||theme==='balloon')){
      setPieces.add('window');
      const decorations=theme==='plane'?['plane','paper-stack','plane']:['balloon','towel','balloon'];
      for(const [i,toy] of decorations.entries())place(toy,.46+(i-1)*.31,3.09,-9.73+(i%2)*.05,1.14,(i-1)*.69);
    }
    batchToys(patch);
    patch.name='Yard play area '+index;
    patch.userData={kidIndex:index,theme,inventory};
    patch.position.y=-.32;
    group.add(patch);
    found.set(index,{patch,addedAt:performance.now()});
    return true;
  }

  function update(time,still){
    for(const {patch,addedAt} of found.values()){
      const p=still?1:T.MathUtils.clamp((time-addedAt)/510,0,1);
      patch.position.y=-.32*(1-p)**3+Math.sin(p*Math.PI)*(1-p)*.18;
    }
  }

  function reset({level:index=0,seed:nextSeed=0}={}){
    level=index;
    seed=nextSeed;
    for(const {patch} of found.values())for(const mesh of patch.children)mesh.geometry.dispose();
    found.clear();
    setPieces.clear();
    group.clear();
  }

  return {group,add,update,reset};
}
