import * as T from 'three';
import {makeProp} from './play-props.mjs';

const toys={
  water:['blaster',2.15],ball:['ball',2.15],blocks:['blocks',2.3],ears:['balloon',2.65],
  pinwheel:['pinwheel',3.05],lecture:['book',2.75],plane:['plane',2.8],dino:['dinosaur',2.35],
  tablet:['tablet',2.7],clipboard:['clipboard',2.7],truck:['truck',2.5],watering:['watering-can',2.5],
  fish:['bucket',2.4],bell:['desk-bell',3.4],story:['binoculars',2.8],finish:['wagon',1.04]
};
const prizes={beanstalk:['seedlings',2.7],placard:['clipboard',2.7],bookCatch:['book',2.3],
  balloonCatch:['balloon',2.8],dinoCatch:['dinosaur',2.5],mudSplat:['catapult',1.9],
  bubbleCloud:['bubbles',3.45],catHood:['plane',3.05]};
const colors=[0xe87686,0xf0bf51,0x5abccc,0xad8bd9,0xe69162];

// Use the outer driveway shoulders where a close camera crops the lawns.
const shoulderSlots=[[2.03,-.55],[-2.10,-.35],[2.14,.80],[-2.13,.92]];
const lawnSlots=[[2.9,-2.05],[-2.91,-1.17],[3.11,-.92],[-3.05,-.16],[2.97,.16],
  [-2.98,.82],[3.12,1.20],[-3.15,1.83],[2.98,2.26],[-3.03,2.78]];

// Yard toys record discovered reactions around the edges of the driveway.
// Using the child's index keeps one reward per discovery across backtracks.
export function makePuzzleYard(){
  const group=new T.Group(),found=new Map();
  group.name='Puzzle yard toys';
  let compact=false;

  function add(index,kind,{prop,inputProp,payoff}={}){
    if(found.has(index))return false;
    const order=found.size;
    const shoulder=compact?shoulderSlots[order]:null;
    const [x,z]=shoulder??lawnSlots[order%lawnSlots.length];
    const lawnRow=Math.floor(order/lawnSlots.length),ground=shoulder?-.012:-.03;
    const [defaultToy,scale]=prizes[payoff]??toys[kind]??toys.finish;
    const toyKind=defaultToy==='blocks'&&(prop==='house-blocks'||inputProp==='house-blocks')?'house-blocks':defaultToy;
    const toy=makeProp(toyKind,colors[order%colors.length],scale);
    toy.name=`Yard toy ${index}: ${toyKind}`;
    toy.userData.kidIndex=index;
    toy.userData.toyKind=toyKind;
    toy.position.set(x+Math.sign(x)*lawnRow*1.1,ground,z);
    toy.rotation.y=Math.sign(x)*(order%3*.26-.61);
    if(toy.userData.foam)toy.userData.foam.visible=false;
    group.add(toy);
    found.set(index,{toy,scale,ground,addedAt:performance.now()});
    return true;
  }

  function update(time,still){
    for(const {toy,scale,ground,addedAt} of found.values()){
      const p=still?1:T.MathUtils.clamp((time-addedAt)/460,0,1);
      const lift=Math.sin(p*Math.PI)*(1-p);
      toy.position.y=ground+.28*lift;
      toy.scale.setScalar(scale*(.58+.42*p+.60*lift));
      if(toy.userData.spin)toy.userData.spin.rotation.z=still?0:time*.002;
    }
  }

  function reset({compact:closeView=false}={}){
    compact=closeView;
    found.clear();
    group.clear();
  }

  return {group,add,update,reset};
}
