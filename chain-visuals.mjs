import * as T from 'three';
import {makeProp,waterDrops} from './play-props.mjs';

const forward=[[0,1],[1,0],[0,-1],[-1,0]];
const {lerp,smoothstep}=T.MathUtils;

export function createChainVisuals(root){
  const group=new T.Group();
  group.name='Chain reactions';
  root.add(group);

  const water=waterDrops([[0,0,.08,.071],[.051,.057,0,.035],[-.054,.031,-.026,.042],
    [.095,.102,-.085,.023],[-.091,.081,-.102,.027],[.012,.06,-.13,.026]]);
  const ball=makeProp('ball',0xf7684e,1.43);
  for(const part of ball.children)part.position.y-=.106;

  const blocks=new T.Group();
  const cube=new T.BoxGeometry(.105,.105,.105);
  const colors=[0xf2b449,0xed775b,0x68bca7,0x949be6];
  const bricks=colors.map(color=>new T.Mesh(cube,new T.MeshStandardMaterial({color,roughness:.64})));
  blocks.add(...bricks);
  const arc=2.28;
  const ring=new T.TorusGeometry(.18,.017,6,19,arc).rotateZ((Math.PI-arc)/2).rotateX(Math.PI/2);
  const soundWaves=[0xff784d,0xffb94d,0xffdf8b].map(color=>new T.Mesh(ring,
    new T.MeshBasicMaterial({color,transparent:true,depthWrite:false})));
  blocks.add(...soundWaves);

  const ears=makeProp('balloon',0xf35882,1.73);
  const pinwheel=new T.Group();
  const spinner=makeProp('pinwheel',0xf7b848,1.77);
  const breeze=new T.CatmullRomCurve3([
    new T.Vector3(-.025,0,-.10),new T.Vector3(.017,.011,-.045),
    new T.Vector3(.029,.02,.032),new T.Vector3(-.014,0,.115)
  ]);
  const streakTube=new T.TubeGeometry(breeze,12,.012,5,false);
  const streaks=[0xb2eee3,0xe0fff5,0x88d9cd].map(color=>new T.Mesh(streakTube,
    new T.MeshBasicMaterial({color,transparent:true,depthWrite:false})));
  pinwheel.add(spinner,...streaks);
  const plane=makeProp('plane',0xffdf88,1.88);

  const bucket=makeProp('bucket',0xef775e,1.12);
  const blockCatch=makeProp('blocks',0xf25b46,1.35);
  const balloonCatch=makeProp('balloon',0xf35882,1.55);
  const planeCatch=makeProp('plane',0xffdf88,1.66);
  const visuals={water,ball,blocks,ears,pinwheel,plane,bucket,blockCatch,balloonCatch,planeCatch};
  for(const [kind,object] of Object.entries(visuals)){
    object.name='chain-'+kind;
    object.userData.effect=kind;
    group.add(object);
  }

  let covering;
  function show(kind){
    for(const object of group.children)object.visible=object.userData.effect===kind;
  }
  function clear(){
    show(null);
    if(covering){covering.chainCoverEars=0;covering=null;}
  }
  function play({kind,source,reach,progress,moving}){
    show(kind);
    if(covering&&kind!=='ears'){covering.chainCoverEars=0;covering=null;}
    const [dx,dz]=forward[source.turn];
    const yaw=source.turn*Math.PI/2;
    const travel=moving?progress:Math.round(progress);
    const height=source.height;
    const position=(object,distance,y,side=0)=>
      object.position.set(source.x+dx*distance+dz*side,y,source.z+dz*distance-dx*side);

    switch(kind){
      case 'water': {
        const burst=moving?smoothstep(progress,.72,.98):travel;
        position(water,reach*travel,Math.min(.29,height*.54)+.12*Math.sin(Math.PI*travel));
        water.rotation.set(0,yaw,.48*burst);
        water.scale.set(1+burst*1.5,1+burst*.65,1-.72*burst);
        break;
      }
      case 'ball': {
        const roll=moving?smoothstep(progress,.12,1):travel;
        const drop=(1-smoothstep(travel,0,.28))*Math.max(.08,height*.36);
        const bounce=moving?Math.abs(Math.sin(roll*Math.PI*3))*.13*(1-roll):0;
        position(ball,reach*roll,.152+drop+bounce);
        ball.rotation.set(0,yaw,0);
        ball.rotateX(roll*reach/.152);
        break;
      }
      case 'blocks': {
        const scatter=moving?smoothstep(progress,0,.68):1;
        const shove=Math.min(.42,reach*.40);
        for(const [i,brick] of bricks.entries()){
          const side=(i-1.5)*lerp(.039,.15,scatter);
          const hop=moving?Math.sin(Math.PI*scatter)*(.13+i*.045):0;
          position(brick,shove+scatter*(.10+i*.082),.054+hop,side);
          brick.rotation.set(scatter*(1.2+i*.7),yaw+.44*i,scatter*(i-1.5)*1.3);
        }
        for(const [i,wave] of soundWaves.entries()){
          const beat=moving?Math.max(0,Math.min(1,progress*1.52-.23*i)):(.30+i*.28);
          position(wave,reach*beat,.19+i*.026);
          wave.rotation.y=yaw;
          wave.scale.setScalar(.72+beat*1.38);
          wave.material.opacity=(beat>0?1:0)*(1-.75*beat);
        }
        break;
      }
      case 'ears': {
        const motion=source.group?.userData.motion;
        if(covering&&covering!==motion)covering.chainCoverEars=0;
        covering=motion;
        if(covering)covering.chainCoverEars=moving?smoothstep(progress,0,.22):1;
        const drift=moving?Math.sin(progress*Math.PI*2)*.086:0;
        const lift=moving?Math.sin(progress*Math.PI)*.27:0;
        position(ears,reach*travel,lerp(Math.min(.23,height*.5),.53,travel)+lift,drift);
        ears.rotation.set(-.38*Math.sin(Math.PI*travel),yaw,.24*Math.sin(travel*2*Math.PI));
        break;
      }
      case 'pinwheel': {
        const spinup=moving?smoothstep(progress,0,.34):1;
        position(spinner,Math.min(.25,reach*.24),.052+.05*spinup);
        spinner.rotation.set(-.48,yaw,.11*spinup,'YXZ');
        spinner.userData.spin.rotation.z=moving?Math.PI*8*progress**1.6:Math.PI*.2;
        for(const [i,streak] of streaks.entries()){
          const beat=moving?smoothstep(progress,.1+i*.14,.78+i*.09):(.34+i*.24);
          position(streak,reach*beat,.20+i*.037,(i-1)*.12);
          streak.rotation.y=yaw+(i-1)*.16;
          streak.scale.setScalar(.85+beat*.53);
          streak.material.opacity=beat>0?1-.59*beat:0;
        }
        break;
      }
      case 'plane': {
        const glide=moving?smoothstep(progress,.04,.98):travel;
        const climb=moving?Math.sin(Math.PI*glide)*.53:0;
        const bank=moving?Math.PI*2*smoothstep(progress,.16,.84):0;
        position(plane,reach*glide,lerp(Math.min(.34,height*.53),.48,glide)+climb);
        plane.rotation.set(-.35*Math.cos(Math.PI*glide),yaw,bank,'YXZ');
        break;
      }
    }
  }
  function award({kind,child,head}){
    clear();
    const yaw=child.turn*Math.PI/2;
    if(kind==='water'){
      show('bucket');
      bucket.position.copy(head);
      bucket.position.y+=.13;
      bucket.rotation.set(0,yaw,Math.PI);
    }else if(kind==='blocks'){
      show('blockCatch');
      blockCatch.position.copy(head);
      blockCatch.rotation.set(0,yaw,.11);
    }else if(kind==='ears'){
      show('balloonCatch');
      balloonCatch.position.copy(head);
      balloonCatch.position.x+=.11*Math.cos(yaw);
      balloonCatch.position.z-=.11*Math.sin(yaw);
      balloonCatch.rotation.set(0,yaw,-.37);
    }else if(kind==='plane'){
      show('planeCatch');
      planeCatch.position.copy(head);
      planeCatch.position.y+=.025;
      planeCatch.rotation.set(-.16,yaw-.52,.12,'YXZ');
    }
  }

  clear();
  return {group,clear,play,award};
}
