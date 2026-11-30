import * as T from 'three';
import {makeProp,waterDrops} from './play-props.mjs';
import {directionAt} from './visibility-puzzle.mjs';

const {lerp,smoothstep}=T.MathUtils;
const sinBeat=(progress,moving)=>moving?Math.sin(progress*Math.PI):0;
export const beanstalkHeight=3.05;

// The puzzle decides which handoffs work. Stage them here with exaggerated
// objects that travel from the actual toy or mouth to the next child. Give
// players a concrete thing to follow through the crowd, even in a failed move.
export function createChainVisuals(root){
  const group=new T.Group();
  group.name='Chain reactions';
  root.add(group);

  const water=new T.Group();
  const spray=waterDrops([[0,0,.08,.078],[.051,.057,0,.045],[-.054,.031,-.026,.049],
    [.095,.102,-.085,.030],[-.091,.081,-.102,.037],[.012,.06,-.16,.034]]);
  const jet=waterDrops(Array.from({length:26},(_,i)=>[0,0,0,.017+(i%5)*.006,1.15]));
  const wetRing=new T.Mesh(new T.RingGeometry(.105,.134,26).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:0xb7f3ff,transparent:true,depthWrite:false}));
  water.add(spray,jet,wetRing);
  const ball=makeProp('ball',0xf7684e,1.43);
  for(const part of ball.children)part.position.y-=.106;

  const blocks=new T.Group();
  const cube=new T.BoxGeometry(.105,.105,.105);
  const colors=[0xf2b449,0xed775b,0x68bca7,0x949be6];
  const bricks=colors.map(color=>new T.Mesh(cube,new T.MeshStandardMaterial({color,roughness:.64})));
  const houseStack=Array.from({length:13},(_,i)=>[(i<4?(i%2?1:-1)*.042:Math.sin(i*1.74)*.072),
    i<4?.037+Math.floor(i/2)*.070:.12+(i-3)*.079]);
  const houseBricks=houseStack.map((_,index)=>{
    const isRoof=index===houseStack.length-1;
    const piece=makeProp(isRoof?'house-roof':'house-block',colors[index%colors.length],1.28);
    if(!isRoof)piece.scale.set(1.34,.68,1.40);
    piece.name='house debris '+index;
    return piece;
  });
  blocks.add(...bricks,...houseBricks);
  const tower=new T.Group();
  tower.name='Victoria’s teetering tower';
  for(const [i,brick] of houseBricks.entries()){
    const piece=brick.clone(),[x,y]=houseStack[i];
    piece.position.set(x,y,.032*Math.sin(i*2.7));
    piece.rotation.y=.22*Math.sin(i*2.1);
    tower.add(piece);
  }
  tower.visible=false;
  root.add(tower);
  const arc=2.28;
  const ring=new T.TorusGeometry(.18,.017,6,19,arc).rotateZ((Math.PI-arc)/2).rotateX(Math.PI/2);
  const soundWaves=[0xff784d,0xffb94d,0xffdf8b].map(color=>new T.Mesh(ring,
    new T.MeshBasicMaterial({color,transparent:true,depthWrite:false})));
  blocks.add(...soundWaves);

  const ears=new T.Group();
  ears.add(makeProp('balloon',0xf35882,1.73),makeProp('balloon',0xffce66,1.2),makeProp('balloon',0x8ed6c0,1.12));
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
  const paper=new T.PlaneGeometry(.12,.16);
  const pages=Array.from({length:9},(_,i)=>new T.Mesh(paper,new T.MeshBasicMaterial({
    color:i%3===0?0xe5d5fa:0xfff6de,side:T.DoubleSide
  })));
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
  lecture.add(lectureBook,...syllables,...pages,startled);
  const plane=makeProp('plane',0xffdf88,1.88);
  const dino=new T.Group();
  const dinosaur=makeProp('dinosaur',0x83bd55,1.98);
  const roars=[0xcbe87e,0xe8f3a2,0xf4ffd5].map(color=>new T.Mesh(ring,
    new T.MeshBasicMaterial({color,transparent:true,depthWrite:false})));
  dino.add(dinosaur,...roars);

  const fish=new T.Group();
  const fishOrange=new T.MeshStandardMaterial({color:0xff9a33,roughness:.54});
  const fishFins=new T.MeshStandardMaterial({color:0xfc674d,roughness:.52});
  const eyeWhite=new T.MeshBasicMaterial({color:0xfffbdf}),eyeDark=new T.MeshBasicMaterial({color:0x242b27});
  function oval(parent,material,x,y,z,w,h,d){
    const mesh=new T.Mesh(dot,material);
    mesh.position.set(x,y,z);mesh.scale.set(w,h,d);parent.add(mesh);
    return mesh;
  }
  oval(fish,fishOrange,0,0,0,.251,.144,.096);
  const tail=new T.Group();tail.position.x=-.206;fish.add(tail);
  for(const side of [-1,1])oval(tail,fishFins,-.098,side*.068,0,.126,.053,.033).rotation.z=-side*.55;
  oval(fish,fishFins,-.02,.122,0,.104,.050,.026).rotation.z=.16;
  oval(fish,fishFins,.224,-.050,0,.058,.032,.038);
  for(const side of [-1,1]){
    oval(fish,eyeWhite,.125,.057,side*.082,.057,.064,.024);
    oval(fish,eyeDark,.146,.061,side*.105,.024,.035,.010);
  }
  const truck=makeProp('truck',0xf5aa55,1.54);
  const can=makeProp('watering-can',0x58aea4,1.05);
  const watering=new T.Group();
  const pour=waterDrops(Array.from({length:27},(_,i)=>[0,0,0,.013+i%3*.008,1.6]));
  watering.add(can,pour);
  const tablet=new T.Group(),story=new T.Group(),bell=new T.Group();
  function soundRings(group,colors){
    return colors.map(color=>{
      const wave=new T.Mesh(ring,new T.MeshBasicMaterial({color,transparent:true,depthWrite:false}));
      group.add(wave);
      return wave;
    });
  }
  const alarm=soundRings(tablet,[0xff5755,0xffb35b,0x84dffe,0xeeeeff]);
  const shout=soundRings(story,[0xef835c,0xffc663,0xffed9e]);
  const ding=soundRings(bell,[0xfbe68d,0xfffbda,0xfbc865,0xffecac]);
  const ambulance=makeProp('truck',0xf6f2de,.83);
  const beacon=oval(ambulance,new T.MeshBasicMaterial({color:0xf64950}),0,.163,.029,.041,.022,.029);
  tablet.add(ambulance);
  const clipboard=new T.Group();
  const mapPaper=new T.Mesh(paper,new T.MeshBasicMaterial({color:0xfff0ae,side:T.DoubleSide}));
  clipboard.add(mapPaper);
  for(const [x,y,w,h] of [[0,.024,.070,.010],[-.031,.003,.009,.05],[.031,-.002,.009,.06]]){
    const line=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:0x448b71,side:T.DoubleSide}));
    line.position.set(x,y,.001);
    clipboard.add(line);
  }
  const placard=new T.Group();
  const signCanvas=document.createElement('canvas');signCanvas.width=256;signCanvas.height=144;
  const ink=signCanvas.getContext('2d');
  ink.fillStyle='#f6f27a';ink.fillRect(0,0,256,144);
  ink.strokeStyle='#273f33';ink.lineWidth=9;ink.strokeRect(7,7,242,130);
  ink.fillStyle='#a63135';ink.textAlign='center';ink.font='900 78px sans-serif';ink.fillText('STOP',128,85,220);
  ink.fillStyle='#273f33';ink.font='bold 21px sans-serif';ink.fillText('RESCUE PLAN',128,115);
  const signMap=new T.CanvasTexture(signCanvas);signMap.colorSpace=T.SRGBColorSpace;
  const sign=new T.Group(),signFace=new T.PlaneGeometry(.72,.405),signInk=new T.MeshBasicMaterial({map:signMap});
  for(const side of [-1,1]){
    const face=new T.Mesh(signFace,signInk);
    face.position.z=side*.002;
    face.rotation.y=side===1?0:Math.PI;
    sign.add(face);
  }
  const signHandle=new T.Mesh(new T.CylinderGeometry(.012,.012,1,8),new T.MeshStandardMaterial({color:0x476752}));
  placard.add(sign,signHandle);
  const kite=new T.Group(),sail=new T.Group();
  const tips=[[0,.36],[-.26,.13],[0,-.42],[.26,.13]];
  for(const [i,color] of [0xff6e65,0xf2d55d,0x61bdaf,0xece5bd].entries()){
    const a=tips[i],b=tips[(i+1)%4];
    const panel=new T.BufferGeometry();
    panel.setAttribute('position',new T.Float32BufferAttribute([0,0,.06,...a,0,...b,0],3));
    panel.computeVertexNormals();
    sail.add(new T.Mesh(panel,new T.MeshStandardMaterial({color,roughness:.83,side:T.DoubleSide})));
  }
  const tailRibbon=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([
    new T.Vector3(0,-.41,0),new T.Vector3(.06,-.54,.06),new T.Vector3(-.06,-.68,-.043),new T.Vector3(.11,-.83,.02)
  ]),16,.014,5,false),new T.MeshStandardMaterial({color:0xffb454}));
  sail.add(tailRibbon);
  const kiteLine=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3(),new T.Vector3()]),
    new T.LineBasicMaterial({color:0xf1dfb3}));
  kiteLine.frustumCulled=false;
  kite.add(sail,kiteLine);
  const bookCatch=new T.Group(),catchBook=makeProp('book',0x725ba1,2.3);
  const caughtBall=makeProp('ball',0xf29146,1.21);
  catchBook.rotation.x=Math.PI/3.1;
  caughtBall.position.set(.031,.044,.053);
  bookCatch.add(catchBook,caughtBall);
  const beanstalk=new T.Group();
  const vinePath=new T.CatmullRomCurve3(Array.from({length:32},(_,i)=>{
    const t=i/31;
    return new T.Vector3(.05*Math.sin(t*21)*t,beanstalkHeight*t,.045*Math.sin(t*16)*t);
  }));
  const vineGreen=new T.MeshStandardMaterial({color:0x399638,roughness:.73});
  beanstalk.add(new T.Mesh(new T.TubeGeometry(vinePath,44,.018,7,false),vineGreen));
  const leafGreen=new T.MeshStandardMaterial({color:0x8cce4a,roughness:.68});
  for(let i=1;i<=11;i++){
    const point=vinePath.getPoint(i/12),side=i%2?1:-1;
    oval(beanstalk,leafGreen,point.x+side*.096,point.y+.035,point.z,.114,.018,.067)
      .rotation.set(.17*side,Math.sin(i)*1.25,side*.31);
  }
  const tip=vinePath.getPoint(1);
  oval(beanstalk,leafGreen,tip.x,tip.y,tip.z,.068,.088,.055);
  const blockCatch=new T.Group();
  const blockCrown=makeProp('blocks',0xf25b46,1.35);
  const houseCrown=makeProp('house-blocks',0xe48760,1.24);
  blockCatch.add(blockCrown,houseCrown);
  const balloonCatch=makeProp('balloon',0xf35882,1.55);
  const planeCatch=makeProp('plane',0xffdf88,1.66);
  const dinoCatch=makeProp('dinosaur',0x83bd55,1.76);
  const visuals={water,ball,blocks,ears,pinwheel,lecture,plane,dino,truck,watering,fish,tablet,story,bell,clipboard,
    beanstalk,placard,kite,bookCatch,blockCatch,balloonCatch,planeCatch,dinoCatch};
  for(const [kind,object] of Object.entries(visuals)){
    object.name='chain-'+kind;
    object.userData.effect=kind;
    group.add(object);
  }

  let covering,flinching,awardMotion,builder,builderAt=0;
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
    tower.visible=false;
    awardMotion=null;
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
    const sourceRig=source.group?.userData.motion,targetRig=target?.group?.userData.motion;
    const anchor=(node,actor,y)=>node?root.worldToLocal(node.getWorldPosition(new T.Vector3())):
      new T.Vector3(actor.x,actor.base+y,actor.z);
    const prop=anchor(sourceRig?.toy,source,.11);
    const emitsFromHead=kind==='story';
    const origin=emitsFromHead?anchor(sourceRig?.mouth??sourceRig?.head,source,height*.8):prop;
    const receiveAtHead=target?.puzzleKind==='stand'||target?.puzzleKind==='story'||target?.puzzleKind==='play';
    const end=target?anchor(receiveAtHead?targetRig?.head:targetRig?.toy??targetRig?.head,target,target.height*.56):origin;
    function send(object,t,lift=0,side=0,start=origin,stop=end){
      object.position.lerpVectors(start,stop,t);
      object.position.x+=dz*side;
      object.position.y+=lift;
      object.position.z-=dx*side;
    }
    function pulse(rings,amplitude){
      for(const [i,wave] of rings.entries()){
        const beat=moving?smoothstep(progress,i*.11,.73+i*.08):.28+i*.19;
        send(wave,beat,.10+i*.013);
        wave.rotation.y=yaw;
        wave.scale.setScalar((.30+beat*amplitude)*(source.puzzleOutput==='squeak'?.39:1));
        wave.material.opacity=beat>0?(1-.63*beat)*energy:0;
      }
    }
    const position=(object,distance,y,side=0)=>
      object.position.set(source.x+dx*distance+dz*side,y,source.z+dz*distance-dx*side);

    switch(kind){
      case 'water': {
        const muzzle=anchor(sourceRig?.foam,source,.16);
        const burst=moving?smoothstep(progress,.72,.98):travel;
        send(spray,travel,.065*Math.sin(Math.PI*travel),0,muzzle);
        spray.rotation.set(0,yaw,.48*burst);
        spray.scale.set(1+burst*1.95,1+burst*.92,1-.68*burst).multiplyScalar(quiet?.86:1.34);
        for(const [i,drop] of jet.children.entries()){
          const stream=i%3,lag=Math.floor(i/3)*.060+stream*.023;
          const t=moving?travel-lag:1-lag;
          drop.visible=t>=0&&(!quiet||i%2===0);
          if(!drop.visible)continue;
          const wave=(stream-1)*(.035+.095*t)+.041*Math.sin(i*2.2);
          send(drop,t,.13*Math.sin(Math.PI*t)+.034*Math.cos(i*3.1)*t,wave*t,muzzle);
          drop.rotation.set(1.1,yaw,.45*Math.sin(i));
        }
        wetRing.visible=Boolean(target&&burst>0);
        position(wetRing,reach,.018);
        wetRing.scale.setScalar((quiet?.96:1.35)+burst*.65);
        wetRing.material.opacity=.8-.43*burst;
        break;
      }
      case 'ball': {
        const light=source.puzzleOutput==='beachball';
        const roll=moving?smoothstep(progress,.12,1):travel;
        const drop=(1-smoothstep(travel,0,.28))*Math.max(0,prop.y);
        const bounce=moving?Math.abs(Math.sin(roll*Math.PI*4))*(light?.53:.34)*(1-roll):0;
        send(ball,roll,.125+drop+bounce,0,new T.Vector3(prop.x,0,prop.z));
        ball.scale.setScalar(light?1.82:1.43);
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
          if(i===pieces.length-1){
            const fly=moving?smoothstep(progress,.06,.98):1;
            send(brick,fly,lerp(restY,.033,fly)+(moving?.48*Math.sin(Math.PI*fly):0));
          }else position(brick,shove+scatter*(.10+i*.046),lerp(restY,.042,scatter)+hop,side*.54);
          brick.rotation.set(scatter*(1.2+i*.7),yaw+scatter*.44*i,scatter*(i-1.5)*1.3);
        }
        for(const [i,wave] of soundWaves.entries()){
          const beat=moving?Math.max(0,Math.min(1,progress*1.52-.23*i)):(.30+i*.28);
          send(wave,beat,.10+i*.026);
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
        send(ears,travel,lift,drift);
        ears.rotation.set(-.38*Math.sin(Math.PI*travel),yaw,.24*Math.sin(travel*2*Math.PI));
        for(const [i,balloon] of ears.children.entries()){
          const bob=moving?Math.sin(progress*16+i):i-1;
          balloon.position.set((i-1)*.20*travel,.065*i+.105*bob*travel,-.14*i*travel);
          balloon.rotation.z=.24*bob;
        }
        break;
      }
      case 'pinwheel': {
        const spinup=moving?smoothstep(progress,0,.34):1;
        position(spinner,Math.min(.25,reach*.24),.052+.05*spinup);
        spinner.rotation.set(-.48,yaw,.11*spinup,'YXZ');
        spinner.userData.spin.rotation.z=moving?Math.PI*8*progress**1.6:Math.PI*.2;
        for(const [i,streak] of streaks.entries()){
          const beat=moving?smoothstep(progress,.1+i*.14,.78+i*.09):(.34+i*.24);
          send(streak,beat,.105+i*.037,(i-1)*.08);
          streak.rotation.y=yaw+(i-1)*.16;
          streak.scale.setScalar(.85+beat*.53);
          streak.material.opacity=beat>0?(1-.59*beat)*energy:0;
        }
        break;
      }
      case 'lecture': {
        const ahem=moving?Math.sin(Math.PI*smoothstep(progress,0,.32)):0;
        lectureBook.position.copy(prop);
        lectureBook.position.y+=ahem*.041;
        lectureBook.visible=!sourceRig?.toy;
        lectureBook.rotation.set(-.28-ahem*.41,yaw,.09-ahem*.12,'YXZ');
        lectureBook.userData.detail.rotation.z=(moving?(progress*12)%1:.62)*Math.PI;
        for(const [i,page] of pages.entries()){
          const foam=source.puzzleOutput==='foamPage';
          const fly=moving?smoothstep(progress,.09+i*.053,.51+i*.053):.28+i*.062;
          page.visible=fly>0&&(!foam||i===0);
          send(page,foam?fly*.25:fly,(foam?.038:.31)*Math.sin(fly*Math.PI)+i*.015,.17*Math.sin(i*2.24)*fly);
          page.rotation.set(.44+fly*4.8,yaw+i*.41,fly*3.6+i*.9);
        }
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
        const loop=moving?Math.sin(glide*Math.PI*2)*.32:0;
        const foam=source.puzzleOutput==='foamPlane';
        send(plane,glide*(foam?.31:1),(foam?climb*.11:climb)+.055,loop*(foam?.28:1));
        plane.scale.set(foam?.74:1.88,foam?.33:1.88,foam?.92:1.88);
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
          send(roar,beat,.16+i*.025);
          roar.rotation.y=yaw;
          roar.scale.setScalar((.62+beat*1.94)*(source.puzzleOutput==='squeak'?.38:1));
          roar.material.opacity=beat>0?(1-.72*beat)*energy:0;
        }
        break;
      }
      case 'tablet':
        send(ambulance,0,.105+(moving?.12*Math.sin(Math.PI*progress):.08));
        ambulance.rotation.set(.45*sinBeat(progress,moving),yaw,0);
        beacon.visible=!moving||Math.floor(progress*14)%2===0;
        pulse(alarm,2.0);
        break;
      case 'story':
        pulse(shout,2.36);
        break;
      case 'bell':
        pulse(ding,1.56);
        break;
      case 'truck': {
        const foam=source.puzzleOutput==='foamTruck';
        const drive=moving?smoothstep(progress,.04,.98):travel;
        const jump=moving&&!foam?.24*Math.sin(Math.PI*drive):0;
        send(truck,drive*(foam?.27:1),jump,0,new T.Vector3(prop.x,0,prop.z),new T.Vector3(end.x,0,end.z));
        truck.rotation.set(-.67*Math.sin(drive*Math.PI*2),yaw,.12*sinBeat(progress,moving),'YXZ');
        truck.scale.set(1.54,foam?.39:1.54,1.54);
        break;
      }
      case 'watering': {
        can.position.copy(prop);
        can.rotation.set(.83*(moving?smoothstep(progress,0,.24):1),yaw,.11,'YXZ');
        const nozzle=new T.Vector3(0,.13,.16).applyEuler(can.rotation).add(prop);
        for(const [i,drop] of pour.children.entries()){
          const t=(moving?progress:1)-i*.025;
          drop.visible=t>0;
          if(t>0)send(drop,t,.22*Math.sin(Math.PI*t),(i%3-1)*.065*t,nozzle);
        }
        break;
      }
      case 'fish': {
        const flop=moving?smoothstep(progress,.08,.97):travel;
        const hop=moving?Math.sin(Math.PI*flop)*.62:0;
        send(fish,flop,.16+hop,(moving?.10*Math.sin(flop*Math.PI*2):0));
        fish.rotation.set(.49*sinBeat(progress,moving),yaw+Math.PI/2,.6+2*Math.PI*flop,'YXZ');
        fish.scale.setScalar(source.puzzleOutput==='squeak'?.25:1);
        tail.rotation.y=moving?Math.sin(progress*37)*.8:0;
        break;
      }
      case 'clipboard': {
        const dart=moving?smoothstep(progress,.05,.98):travel;
        send(clipboard,dart,.07+.32*Math.sin(dart*Math.PI));
        clipboard.rotation.set(-.8+dart*.64,yaw,6.3*dart,'YXZ');
        clipboard.scale.setScalar(1.45);
        break;
      }
    }
  }
  // After the sightline check passes, stage the payoff at the winning child.
  // The scene can then show the same object from the driver's seat.
  function award({kind,child,head,source,pot,time}){
    clear();
    const yaw=child.turn*Math.PI/2;
    if(kind==='beanstalk'){
      show('beanstalk');
      beanstalk.position.copy(pot);
      beanstalk.scale.y=.001;
      awardMotion={time};
    }else if(kind==='placard'){
      show('placard');
      placard.position.copy(head).add(new T.Vector3(0,.17,0));
      placard.rotation.y=Math.atan2(-child.x,-child.z);
      sign.scale.set(.2,.85,1);
      awardMotion={time,child,head};
    }else if(kind==='kite'){
      show('kite');
      sail.position.copy(head).add(new T.Vector3(.19,.44,.15));
      sail.rotation.y=Math.atan2(-child.x,-child.z);
      awardMotion={time,child,head};
    }else if(kind==='blockCatch'){
      show('blockCatch');
      houseCrown.visible=source?.activity?.prop==='house-blocks';
      blockCrown.visible=!houseCrown.visible;
      blockCatch.position.copy(head);
      blockCatch.rotation.set(0,yaw,.11);
    }else if(kind==='balloonCatch'){
      show('balloonCatch');
      balloonCatch.position.copy(head);
      balloonCatch.position.x+=.11*Math.cos(yaw);
      balloonCatch.position.z-=.11*Math.sin(yaw);
      balloonCatch.rotation.set(0,yaw,-.37);
    }else if(kind==='bookCatch'){
      show('bookCatch');
      bookCatch.position.copy(head).add(new T.Vector3(.11,.04,0));
      bookCatch.rotation.set(-.15,yaw,.23);
    }else if(kind==='planeCatch'){
      show('planeCatch');
      planeCatch.position.copy(head);
      planeCatch.position.y+=.025;
      planeCatch.rotation.set(-.16,yaw-.52,.12,'YXZ');
    }else if(kind==='dinoCatch'){
      show('dinoCatch');
      dinoCatch.position.copy(head);
      dinoCatch.position.y+=.02;
      dinoCatch.rotation.set(-.27,yaw+.40,.15,'YXZ');
    }
  }

  function prizeHand(child){
    const arm=child.group.userData.motion.arm;
    if(!arm)return new T.Vector3(child.x,child.base+child.height*.55,child.z);
    const wrist=arm.lower.clone().applyQuaternion(arm.handNode.quaternion).add(arm.handNode.position);
    return root.worldToLocal(child.group.localToWorld(wrist));
  }

  function update(time,moving,current){
    if(builder!==current){builder=current;builderAt=time;}
    tower.visible=builder?.character==='victoria'&&builder.puzzleKind==='blocks';
    if(tower.visible){
      const toy=builder.group.userData.motion.toy;
      root.worldToLocal(toy.getWorldPosition(tower.position));
      const age=(time-builderAt)/1000;
      const rise=moving?smoothstep(age,0,.44):1;
      tower.scale.set(1,Math.max(.10,rise),1);
      tower.rotation.z=moving?Math.sin(age*9)*.145*rise:.075;
      tower.rotation.x=moving?Math.sin(age*7)*.062*rise:0;
    }
    if(!awardMotion)return;
    const age=Math.max(0,time-awardMotion.time)/1000;
    if(beanstalk.visible){
      const grow=moving?smoothstep(age,.06,1.12):1;
      beanstalk.scale.y=Math.max(.001,grow);
      beanstalk.rotation.z=moving?Math.sin(age*5.4)*.046*grow:.02;
    }else if(placard.visible){
      const open=moving?smoothstep(age,.04,.48):1;
      sign.scale.set(.08+.92*open,.81+.19*open,1);
      sign.rotation.z=moving?Math.sin(age*17)*.13*Math.exp(-4*age):.02;
      const hand=placard.worldToLocal(root.localToWorld(prizeHand(awardMotion.child)));
      const base=new T.Vector3(0,-.19,.014);
      const upright=base.clone().sub(hand);
      signHandle.position.copy(hand).lerp(base,.5);
      signHandle.scale.y=upright.length();
      signHandle.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),upright.normalize());
    }else if(kite.visible){
      const {child,head}=awardMotion,open=moving?smoothstep(age,0,.75):1;
      const sway=moving?Math.sin(age*4.8)*.13:0;
      sail.position.copy(head).add(new T.Vector3(.19+sway,.18+.48*open,.15));
      sail.scale.setScalar(.25+.75*open);
      sail.rotation.z=.14+sway;
      const hand=prizeHand(child),end=sail.position;
      const positions=kiteLine.geometry.attributes.position;
      positions.setXYZ(0,hand.x,hand.y,hand.z);
      positions.setXYZ(1,(hand.x+end.x)*.5,(hand.y+end.y)*.5-.06,(hand.z+end.z)*.5+.09);
      positions.setXYZ(2,end.x,end.y,end.z);
      positions.needsUpdate=true;
    }
  }

  clear();
  return {group,clear,play,award,update};
}
