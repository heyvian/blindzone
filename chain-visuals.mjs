import * as T from 'three';
import {makeProp,waterDrops} from './play-props.mjs';
import {directionAt} from './visibility-puzzle.mjs';

const {lerp,smoothstep}=T.MathUtils;

export function createChainVisuals(root){
  const group=new T.Group();
  group.name='Chain reactions';
  root.add(group);

  const water=new T.Group();
  const spray=waterDrops([[0,0,.08,.078],[.051,.057,0,.045],[-.054,.031,-.026,.049],
    [.095,.102,-.085,.030],[-.091,.081,-.102,.037],[.012,.06,-.16,.034]]);
  const wetRing=new T.Mesh(new T.RingGeometry(.105,.134,26).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:0xb7f3ff,transparent:true,depthWrite:false}));
  water.add(spray,wetRing);
  const ball=makeProp('ball',0xf7684e,1.43);
  for(const part of ball.children)part.position.y-=.106;

  const blocks=new T.Group();
  const cube=new T.BoxGeometry(.105,.105,.105);
  const colors=[0xf2b449,0xed775b,0x68bca7,0x949be6];
  const bricks=colors.map(color=>new T.Mesh(cube,new T.MeshStandardMaterial({color,roughness:.64})));
  const houseStack=[[-.056,.009],[.056,.009],[-.056,.061],[.056,.061],[-.056,.113],[.056,.113],[0,.168]];
  const houseBricks=houseStack.map((_,index)=>{
    const isRoof=index===houseStack.length-1;
    const piece=makeProp(isRoof?'house-roof':'house-block',colors[index%colors.length],1.28);
    if(!isRoof)piece.scale.set(1.34,.68,1.40);
    piece.name='house debris '+index;
    return piece;
  });
  blocks.add(...bricks,...houseBricks);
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
  const lecture=new T.Group();
  const lectureBook=makeProp('book',0x7760a2,1.48);
  const dot=new T.SphereGeometry(1,12,8);
  const syllables=[0xa48acb,0xba9ad4,0xd9bee9].map(color=>{
    const phrase=new T.Group();
    const ink=new T.MeshBasicMaterial({color,transparent:true,depthWrite:false});
    for(const [x,y,z,r] of [[-.044,0,.017,.021],[0,.033,0,.026],[.048,.012,-.026,.018]]){
      const bead=new T.Mesh(dot,ink);
      bead.position.set(x,y,z);
      bead.scale.set(r*.84,r,r);
      phrase.add(bead);
    }
    phrase.userData.ink=ink;
    return phrase;
  });
  const startled=new T.Group();
  const tick=new T.BoxGeometry(.009,.061,.009);
  const highlight=new T.MeshBasicMaterial({color:0xffe5ae});
  for(const side of [-1,1]){
    const mark=new T.Mesh(tick,highlight);
    mark.position.set(side*.037,.027,0);
    mark.rotation.z=-side*.54;
    startled.add(mark);
  }
  lecture.add(lectureBook,...syllables,startled);
  const plane=makeProp('plane',0xffdf88,1.88);
  const dino=new T.Group();
  const dinosaur=makeProp('dinosaur',0x83bd55,1.98);
  const roars=[0xcbe87e,0xe8f3a2,0xf4ffd5].map(color=>new T.Mesh(ring,
    new T.MeshBasicMaterial({color,transparent:true,depthWrite:false})));
  dino.add(dinosaur,...roars);

  const bucket=makeProp('bucket',0xef775e,1.12);
  const blockCatch=new T.Group();
  const blockCrown=makeProp('blocks',0xf25b46,1.35);
  const houseCrown=makeProp('house-blocks',0xe48760,1.24);
  blockCatch.add(blockCrown,houseCrown);
  const balloonCatch=makeProp('balloon',0xf35882,1.55);
  const planeCatch=makeProp('plane',0xffdf88,1.66);
  const dinoCatch=makeProp('dinosaur',0x83bd55,1.76);
  const visuals={water,ball,blocks,ears,pinwheel,lecture,plane,dino,bucket,blockCatch,balloonCatch,planeCatch,dinoCatch};
  for(const [kind,object] of Object.entries(visuals)){
    object.name='chain-'+kind;
    object.userData.effect=kind;
    group.add(object);
  }

  let covering,flinching;
  function show(kind){
    for(const object of group.children)object.visible=object.userData.effect===kind;
  }
  function flinch(motion,value){
    if(flinching&&flinching!==motion)flinching.chainStartle=0;
    flinching=motion;
    if(motion)motion.chainStartle=value;
  }
  function clear(){
    show(null);
    if(covering){covering.chainCoverEars=0;covering=null;}
    flinch(null,0);
  }
  function play({kind,source,target,reach,progress,moving,quiet=false}){
    show(kind);
    if(covering&&kind!=='ears'){covering.chainCoverEars=0;covering=null;}
    if(flinching&&kind!=='lecture')flinch(null,0);
    const heading=source.aim??source.turn;
    const [dx,dz]=directionAt(heading);
    const yaw=heading*Math.PI/2;
    const travel=moving?progress:Math.round(progress);
    const energy=quiet?.56:1;
    const height=source.height;
    const position=(object,distance,y,side=0)=>
      object.position.set(source.x+dx*distance+dz*side,y,source.z+dz*distance-dx*side);

    switch(kind){
      case 'water': {
        const burst=moving?smoothstep(progress,.72,.98):travel;
        position(spray,reach*travel,Math.min(.29,height*.54)+.12*Math.sin(Math.PI*travel));
        spray.rotation.set(0,yaw,.48*burst);
        spray.scale.set(1+burst*1.5,1+burst*.65,1-.72*burst).multiplyScalar(quiet?.88:1.12);
        wetRing.visible=Boolean(target&&burst>0);
        position(wetRing,reach,.018);
        wetRing.scale.setScalar((quiet?.96:1.35)+burst*.65);
        wetRing.material.opacity=.8-.43*burst;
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
        const isHouse=source.activity?.prop==='house-blocks';
        for(const brick of bricks)brick.visible=!isHouse;
        for(const brick of houseBricks)brick.visible=isHouse;
        const pieces=isHouse?houseBricks:bricks;
        for(const [i,brick] of pieces.entries()){
          const [restX,restY]=isHouse?houseStack[i]:[(i-1.5)*.039,.054];
          const side=lerp(restX,(i-(pieces.length-1)/2)*.15,scatter);
          const hop=moving?Math.sin(Math.PI*scatter)*(.13+i*.045):0;
          position(brick,shove+scatter*(.10+i*.082),lerp(restY,.042,scatter)+hop,side);
          brick.rotation.set(scatter*(1.2+i*.7),yaw+scatter*.44*i,scatter*(i-1.5)*1.3);
        }
        for(const [i,wave] of soundWaves.entries()){
          const beat=moving?Math.max(0,Math.min(1,progress*1.52-.23*i)):(.30+i*.28);
          position(wave,reach*beat,.19+i*.026);
          wave.rotation.y=yaw;
          wave.scale.setScalar(.72+beat*1.38);
          wave.material.opacity=(beat>0?1:0)*(1-.75*beat)*energy;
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
        const destination=target?.puzzleKind==='lecture'?Math.max(.17,target.height*.5):.53;
        position(ears,reach*travel,lerp(Math.min(.23,height*.5),destination,travel)+lift,drift);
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
          streak.material.opacity=beat>0?(1-.59*beat)*energy:0;
        }
        break;
      }
      case 'lecture': {
        const ahem=moving?Math.sin(Math.PI*smoothstep(progress,0,.32)):0;
        position(lectureBook,Math.min(.19,reach*.16),Math.min(.17,height*.39)+ahem*.061);
        lectureBook.rotation.set(-.28-ahem*.41,yaw,.09-ahem*.12,'YXZ');
        for(const [i,phrase] of syllables.entries()){
          const beat=moving?smoothstep(progress,.08+i*.14,.70+i*.15):.36+i*.27;
          position(phrase,reach*beat,Math.min(.33,height*.68)+.024*i,(i-1)*.036);
          phrase.rotation.y=yaw;
          phrase.scale.setScalar(.64+beat*.77);
          phrase.userData.ink.opacity=beat>0?(1-.63*beat)*energy:0;
        }
        const surprise=moving?smoothstep(progress,.59,.79):1;
        startled.visible=Boolean(target&&!quiet&&surprise>0);
        const targetMotion=target?.group?.userData.motion;
        const recoil=moving&&!quiet?smoothstep(progress,.56,.68)*(1-smoothstep(progress,.70,.96)):0;
        flinch(recoil>0?targetMotion:null,recoil);
        if(startled.visible){
          const head=targetMotion?.head;
          if(head){
            head.getWorldPosition(startled.position);
            group.worldToLocal(startled.position);
            startled.position.y+=(target.headRadius??.11)*(target.scale??1)+.064;
          }else startled.position.set(target.x,target.height+.08,target.z);
          startled.rotation.y=target.turn*Math.PI/2;
          startled.scale.setScalar(.68+.32*surprise);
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
      case 'dino': {
        const stomp=moving?Math.sin(Math.PI*smoothstep(progress,0,.42)):0;
        const shake=moving?Math.sin(progress*28)*(1-progress):0;
        position(dinosaur,Math.min(.31,reach*.28),.012+stomp*.12);
        dinosaur.rotation.set(-.58*stomp,yaw+.16*shake,.24*shake,'YXZ');
        for(const [i,roar] of roars.entries()){
          const beat=moving?smoothstep(progress,.16+i*.13,.72+i*.12):.36+i*.26;
          position(roar,reach*beat,.16+i*.025);
          roar.rotation.y=yaw;
          roar.scale.setScalar(.62+beat*1.94);
          roar.material.opacity=beat>0?(1-.72*beat)*energy:0;
        }
        break;
      }
    }
  }
  function award({kind,child,head,source}){
    clear();
    const yaw=child.turn*Math.PI/2;
    if(kind==='water'){
      show('bucket');
      bucket.position.copy(head);
      bucket.position.y+=.13;
      bucket.rotation.set(0,yaw,Math.PI);
    }else if(kind==='blocks'){
      show('blockCatch');
      houseCrown.visible=source?.activity?.prop==='house-blocks';
      blockCrown.visible=!houseCrown.visible;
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
    }else if(kind==='dino'){
      show('dinoCatch');
      dinoCatch.position.copy(head);
      dinoCatch.position.y+=.02;
      dinoCatch.rotation.set(-.27,yaw+.40,.15,'YXZ');
    }
  }

  clear();
  return {group,clear,play,award};
}
