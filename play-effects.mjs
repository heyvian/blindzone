import * as T from 'three';
import {makeProp,propSizes} from './play-props.mjs';

const pick=list=>list[Math.floor(Math.random()*list.length)];
const bright=[0xf1c451,0xe58a8b,0x8cc9b6,0x85add9,0xba9ac4];

// A short sound and pulse acknowledge a successful placement. These signals
// are purely decorative and never change a floor position or the score.
export function makePlacementEffects(root,soundButton) {
  const group=new T.Group();
  root.add(group);
  const ring=new T.RingGeometry(.90,1,40).rotateX(-Math.PI/2);
  const dot=new T.IcosahedronGeometry(.026,0);
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  let pulses=[],audio,muted=false,nextImpact=0,rattle,phoneBus;

  function unlockAudio(){
    if(muted)return;
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio)return;
    try{
      audio??=new Audio();
      if(audio.state!=='running')audio.resume().catch(()=>{});
    }catch{}
  }
  document.addEventListener('pointerdown',unlockAudio,{passive:true});
  document.addEventListener('keydown',unlockAudio);
  soundButton.onclick=()=>{
    muted=!muted;
    if(muted)stopPhone();
    else unlockAudio();
    soundButton.textContent=muted?'Sound off':'Sound on';
    soundButton.setAttribute('aria-pressed',String(!muted));
  };

  function chime(combo){
    if(muted||audio?.state!=='running')return;
    const tones=combo?[523.25,659.25,783.99]:[440,659.25];
    const now=audio.currentTime;
    tones.forEach((pitch,index)=>{
      const start=now+index*.047,osc=audio.createOscillator(),volume=audio.createGain();
      osc.type='sine';
      osc.frequency.setValueAtTime(pitch,start);
      volume.gain.setValueAtTime(.0001,start);
      volume.gain.exponentialRampToValueAtTime(index===0?.075:.047,start+.014);
      volume.gain.exponentialRampToValueAtTime(.0001,start+.16);
      osc.connect(volume);volume.connect(audio.destination);
      osc.start(start);osc.stop(start+.17);
    });
  }
  function stopPhone(){
    phoneBus?.disconnect();
    phoneBus=null;
  }
  // Keep the cadence of a call as the driver's voice gives way to engine revs.
  function phone(beat,variation){
    if(muted||!audio)return;
    stopPhone();
    phoneBus=audio.createGain();
    phoneBus.connect(audio.destination);
    function voice(time,duration,{motor=false,pitch,strength}){
      if(strength<=0)return;
      const osc=audio.createOscillator(),filter=audio.createBiquadFilter(),shape=audio.createGain();
      osc.type=motor?'sawtooth':'triangle';
      filter.type=motor?'lowpass':'bandpass';
      filter.Q.value=motor?.8:2.7;
      filter.frequency.setValueAtTime(motor?325:pitch*4.3,time);
      filter.frequency.exponentialRampToValueAtTime(motor?710:pitch*3.4,time+duration*.65);
      osc.frequency.setValueAtTime(pitch,time);
      osc.frequency.exponentialRampToValueAtTime(pitch*(motor?2.3:1.21),time+duration*.59);
      osc.frequency.exponentialRampToValueAtTime(pitch*(motor?1.28:.81),time+duration);
      shape.gain.setValueAtTime(.0001,time);
      shape.gain.exponentialRampToValueAtTime(strength,time+(motor?.08:.018));
      shape.gain.exponentialRampToValueAtTime(.0001,time+duration);
      osc.connect(filter);filter.connect(shape);shape.connect(phoneBus);
      osc.start(time);osc.stop(time+duration+.01);
      osc.onended=()=>{osc.disconnect();filter.disconnect();shape.disconnect();};
    }
    const now=audio.currentTime+.02,inflection=variation%13;
    for(let syllable=0;syllable<3+(inflection%2);syllable++){
      voice(now+syllable*.115,.105+(syllable%2)*.02,{pitch:218+inflection*3+syllable*8,strength:.065});
    }
    const machine=beat*.25;
    for(let syllable=0;syllable<3;syllable++){
      const at=now+.56+syllable*(.14+machine*.10);
      voice(at,.136,{pitch:151+inflection*2-syllable*7,strength:.078*(1-machine)});
      voice(at,.205+machine*.19,{motor:true,pitch:47+beat*6+syllable*5,strength:.07*machine});
    }
  }
  function reaction(kind,strength=1){
    if(muted||audio?.state!=='running')return;
    const notes={
      water:[['sine',680,460,0,.14],['triangle',740,230,.61,.19]],
      ball:[['triangle',328,145,.08,.20],['sine',275,132,.34,.15],['triangle',196,112,.54,.12]],
      blocks:[['triangle',502,167,0,.10],['square',432,228,.11,.12],['sawtooth',168,286,.27,.25],['square',294,135,.48,.23]],
      ears:[['sine',734,388,0,.12],['triangle',301,789,.18,.30],['sine',914,642,.44,.22]],
      pinwheel:[['triangle',272,512,0,.12],['triangle',458,763,.13,.13],['sine',890,561,.29,.29]],
      lecture:[['triangle',206,139,0,.149],['sine',173,126,.19,.107],
        ['triangle',226,195,.32,.079],['triangle',186,134,.43,.149]],
      story:[['triangle',208,317,0,.14],['triangle',345,279,.142,.112],['triangle',246,186,.28,.22]],
      plane:[['triangle',391,741,0,.15],['sine',672,1101,.16,.24],['sine',1029,497,.40,.23]],
      dino:[['sine',100,62,0,.17],['triangle',185,318,.14,.29],['sawtooth',263,88,.35,.32]],
      bucket:[['triangle',439,286,0,.19],['sine',217,141,.046,.17]],
      blockCatch:[['triangle',568,313,0,.15],['sine',401,212,.078,.21]],
      balloonCatch:[['triangle',592,810,0,.12],['sine',748,512,.14,.28]],
      planeCatch:[['triangle',328,519,0,.11],['sine',605,331,.085,.24]],
      dinoCatch:[['triangle',184,432,0,.15],['square',403,148,.14,.24]]
    };
    const now=audio.currentTime;
    for(const [wave,pitch,fall,delay,duration] of notes[kind]){
      const start=now+delay,osc=audio.createOscillator(),gain=audio.createGain();
      osc.type=wave;
      osc.frequency.setValueAtTime(pitch,start);
      osc.frequency.exponentialRampToValueAtTime(fall,start+duration);
      gain.gain.setValueAtTime(.0001,start);
      gain.gain.exponentialRampToValueAtTime(.064*strength,start+.012);
      gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
      osc.connect(gain);gain.connect(audio.destination);
      osc.start(start);osc.stop(start+duration+.01);
      osc.onended=()=>{osc.disconnect();gain.disconnect();};
    }
  }
  // Each first contact gets a quiet, short toy sound. Stagger close contacts
  // so a packed driveway sounds like a succession of bounces and clatters.
  function impact(kind,inflatable){
    if(muted||audio?.state!=='running')return;
    const now=audio.currentTime,start=Math.max(now,nextImpact);
    if(start-now>.13)return;
    nextImpact=start+.049;
    const gain=audio.createGain();
    gain.connect(audio.destination);
    if(inflatable||kind==='ball'){
      const rubber=[{pitch:inflatable?155:121,delay:0,level:.16,time:.20},
        {pitch:inflatable?189:144,delay:.116,level:.045,time:.10}];
      for(const {pitch,delay,level,time} of rubber){
        const at=start+delay,voice=audio.createOscillator(),envelope=audio.createGain();
        voice.type=inflatable?'triangle':'sine';
        voice.frequency.setValueAtTime(pitch,at);
        voice.frequency.exponentialRampToValueAtTime(pitch*.41,at+time);
        envelope.gain.setValueAtTime(.0001,at);
        envelope.gain.exponentialRampToValueAtTime(level,at+.009);
        envelope.gain.exponentialRampToValueAtTime(.0001,at+time);
        voice.connect(envelope);envelope.connect(gain);
        voice.start(at);voice.stop(at+time+.005);
      }
      return;
    }
    if(!rattle){
      rattle=audio.createBuffer(1,Math.ceil(audio.sampleRate*.18),audio.sampleRate);
      const samples=rattle.getChannelData(0);
      for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
    }
    const source=audio.createBufferSource(),filter=audio.createBiquadFilter();
    source.buffer=rattle;filter.type='bandpass';
    filter.frequency.setValueAtTime(['trike','scooter','wagon'].includes(kind)?1550:760,start);
    filter.Q.value=1.4;
    gain.gain.setValueAtTime(.17,start);
    gain.gain.exponentialRampToValueAtTime(.001,start+.063);
    gain.gain.exponentialRampToValueAtTime(.055,start+.074);
    gain.gain.exponentialRampToValueAtTime(.0001,start+.146);
    source.connect(filter);filter.connect(gain);
    source.start(start);source.stop(start+.15);
  }
  function squeal(){
    if(muted||audio?.state!=='running')return;
    const start=audio.currentTime;
    for(const [pitch,level] of [[710,.075],[1170,.036]]){
      const voice=audio.createOscillator(),gain=audio.createGain();
      voice.type='triangle';
      voice.frequency.setValueAtTime(pitch,start);
      voice.frequency.exponentialRampToValueAtTime(pitch*1.58,start+.21);
      voice.frequency.exponentialRampToValueAtTime(pitch*.68,start+.78);
      gain.gain.setValueAtTime(.0001,start);
      gain.gain.exponentialRampToValueAtTime(level,start+.065);
      gain.gain.exponentialRampToValueAtTime(level*.47,start+.51);
      gain.gain.exponentialRampToValueAtTime(.0001,start+.79);
      voice.connect(gain);gain.connect(audio.destination);
      voice.start(start);voice.stop(start+.80);
      voice.onended=()=>{voice.disconnect();gain.disconnect();};
    }
  }

  function place(target,combo){
    chime(combo);
    const color=combo?0xf5ca79:0xe9fff4;
    const mat=new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,depthWrite:false});
    const pulse=new T.Group();
    const ripple=new T.Mesh(ring,mat);
    ripple.position.y=.016;
    ripple.renderOrder=5;
    pulse.add(ripple);
    const sparks=[];
    if(!reduced.matches){
      const count=combo?9:6;
      for(let i=0;i<count;i++){
        const spark=new T.Mesh(dot,mat);
        spark.renderOrder=5;
        pulse.add(spark);
        sparks.push({spark,angle:2*Math.PI*i/count});
      }
    }
    pulse.position.set(target.x,0,target.z);
    group.add(pulse);
    pulses.push({start:performance.now(),pulse,ripple,sparks,mat,combo});
  }
  function remove({pulse,mat}){group.remove(pulse);mat.dispose();}
  function update(time){
    pulses=pulses.filter(entry=>{
      const {start,ripple,sparks,mat,combo}=entry;
      const progress=Math.min(1,Math.max(0,(time-start)/(combo?670:440)));
      if(progress===1){remove(entry);return false;}
      const radius=reduced.matches?.29:.10+(combo?.57:.36)*(1-(1-progress)**2);
      ripple.scale.setScalar(radius);
      mat.opacity=.92*(1-progress)**1.65;
      for(const {spark,angle} of sparks){
        spark.position.set(Math.cos(angle)*radius,.025+.21*Math.sin(progress*Math.PI),Math.sin(angle)*radius);
        spark.scale.setScalar(1-progress*.73);
      }
      return true;
    });
  }
  return {place,impact,squeal,phone,stopPhone,reaction,update,reset(){pulses.forEach(remove);pulses=[];nextImpact=0;}};
}

// Successful moves gradually fill the surrounding yards with play, using
// toys and chalk outside the obstacle solver to keep the puzzle readable.
export function makeYardDressing(){
  const group=new T.Group(),toys=new T.Group(),features=new T.Group(),canvas=document.createElement('canvas');
  canvas.width=1520;canvas.height=1120;
  const ink=canvas.getContext('2d'),texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  const chalk=new T.Mesh(new T.PlaneGeometry(19,14).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
  chalk.position.set(0,-.007,-2.65);
  chalk.renderOrder=1;
  group.add(chalk,toys,features);

  const small=['ball','truck','doll','chalk','blocks','boat','blaster','pinecone','book','dinosaur','plane','binoculars'];
  const large=['pool','bike','trike','wagon','scooter','hoop'];
  const zones=[[-6,-2.78,-3.7,1.72],[3,8,-8.9,-3.1],[-9,-3.1,-9.1,-4.0],[3,8.9,-1.8,2.8]];
  let marks=0,smallBag=[],largeBag=[],occupied=[],balloons=[],swing;
  function addToy(width){
    const big=marks%4===2;
    const bag=big?largeBag:smallBag;
    if(!bag.length)bag.push(...(big?large:small));
    const index=Math.floor(Math.random()*bag.length);
    const kind=bag[index];
    const [w,,d]=propSizes[kind];
    const scale=.84+Math.random()*.22, radius=Math.hypot(w,d)*scale*.5;
    for(let i=0;i<16;i++){
      const [west,east,back,front]=zones[(marks-1+Math.floor(i/5))%zones.length];
      const x=T.MathUtils.lerp(west,east,Math.random()),z=T.MathUtils.lerp(back,front,Math.random());
      if(Math.abs(x)<width*.5+radius+.43||Math.hypot(x+4.6,z+4.80)<radius+.76)continue;
      if(occupied.some(p=>Math.hypot(x-p.x,z-p.z)<radius+p.radius+.13))continue;
      const toy=makeProp(kind,pick(bright),scale);
      toy.position.set(x,-.029,z);
      toy.rotation.y=Math.random()*Math.PI*2;
      toys.add(toy);
      occupied.push({x,z,radius});
      bag.splice(index,1);
      return;
    }
  }
  function lineBetween(parent,start,end,radius,color){
    const line=new T.Mesh(new T.CylinderGeometry(radius,radius,start.distanceTo(end),7),
      new T.MeshStandardMaterial({color,roughness:.87}));
    line.position.copy(start).lerp(end,.5);
    line.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.clone().sub(start).normalize());
    parent.add(line);
  }
  function addSwing(){
    const branch=new T.Vector3(-5.36,1.78,-4.77);
    const tie=new T.Vector3(-4.59,2.30,-4.77);
    const limb=new T.Vector3(-4.97,2.30,-4.77);
    lineBetween(features,branch,limb,.092,0x74604b);
    lineBetween(features,limb,new T.Vector3(-4.15,2.30,-4.77),.074,0x74604b);
    swing=new T.Group();swing.position.copy(tie);features.add(swing);
    for(const x of [-.29,.29])lineBetween(swing,new T.Vector3(x,0,0),new T.Vector3(x,-1.86,0),.012,0xded5ba);
    const seat=new T.Mesh(new T.BoxGeometry(.68,.047,.30),new T.MeshStandardMaterial({color:0x947252,roughness:.88}));
    seat.position.y=-1.86;swing.add(seat);
  }
  function tieBalloons(){
    const count=3+Math.floor(Math.random()*2),offset=Math.random()*.3;
    for(let i=0;i<count;i++){
      const tied=new T.Group();tied.position.set(-6.69,1.18,2.32);features.add(tied);
      const a=i/count*Math.PI*2+offset,y=.67+.20*i;
      const balloon=new T.Mesh(new T.SphereGeometry(1,14,10),new T.MeshPhysicalMaterial({
        color:bright[(marks+i+1)%bright.length],roughness:.29,clearcoat:.50}));
      balloon.scale.set(.15,.182,.15);
      balloon.position.set(.27*Math.cos(a),y,.25*Math.sin(a));
      tied.add(balloon);
      lineBetween(tied,new T.Vector3(),balloon.position.clone().add(new T.Vector3(0,-.169,0)),.005,0xe8e0c7);
      balloons.push(tied);
    }
  }
  function addChalk(){
    const sidewalk=Math.random()<.57;
    ink.save();
    ink.beginPath();
    ink.rect(560,0,400,1095); // driveway reaches as far as the house
    ink.rect(0,999,1520,100); // public sidewalk
    ink.clip();
    ink.translate(sidewalk?60+Math.random()*1400:598+Math.random()*323,sidewalk?1025+Math.random()*42:70+Math.random()*965);
    ink.rotate((Math.random()-.5)*.68);
    ink.scale(.57+Math.random()*.75,.57+Math.random()*.75);
    ink.lineCap='round';ink.lineJoin='round';
    function line(points,color=pick(bright)){
      ink.strokeStyle='#'+color.toString(16).padStart(6,'0');
      ink.beginPath();
      points.forEach(([x,y],i)=>{
        const jitter=()=>Math.random()*2-1;
        if(i)ink.lineTo(x+jitter(),y+jitter());
        else ink.moveTo(x+jitter(),y+jitter());
      });
      ink.globalAlpha=.74;
      ink.lineWidth=3.4;
      ink.stroke();
      ink.globalAlpha=.30;
      ink.lineWidth=6.2;
      ink.stroke();
    }
    const curve=(steps,point)=>Array.from({length:steps+1},(_,i)=>point(i/steps));
    const design=Math.floor(Math.random()*5);
    if(design===0){
      line(curve(10,u=>{const a=u*2*Math.PI-Math.PI/2,r=Math.round(u*10)%2?12:30;return [r*Math.cos(a),r*Math.sin(a)];}));
    }else if(design===1){
      bright.slice(0,4).forEach((color,i)=>line(curve(20,u=>[(35-5*i)*Math.cos(u*Math.PI),-(35-5*i)*Math.sin(u*Math.PI)]),color));
    }else if(design===2){
      line(curve(32,u=>{const a=u*2*Math.PI,r=19+7*Math.cos(5*a);return [r*Math.cos(a),r*Math.sin(a)];}));
      line([[1,22],[1,38],[-8,30]],0x8cc9b6);
    }else if(design===3){
      for(let i=0;i<4;i++){
        const x=(i%2)*21-17,y=Math.floor(i/2)*27-21;
        line([[x,y],[x+21,y],[x+21,y+27],[x,y+27],[x,y]]);
      }
    }else{
      line(curve(23,u=>[65*u-33,Math.sin(u*11.2)*10+u*19-10]));
      line([[29,8],[37,12],[31,21]]);
    }
    ink.restore();
    texture.needsUpdate=true;
  }
  return {group,
    add(width){
      marks++;
      addChalk();
      if(toys.children.length<42)addToy(width);
      if(marks===2)tieBalloons();
      if(marks===4)addSwing();
    },
    update(time,still){
      const t=time*.001;
      if(swing)swing.rotation.x=still?0:.19*Math.sin(t*1.65);
      balloons.forEach((balloon,i)=>{
        balloon.rotation.z=still?0:.094*Math.sin(t*1.20+i*.58);
        balloon.rotation.x=still?0:.068*Math.sin(t*.92+i*.71);
      });
    },
    reset(){
      marks=0;occupied=[];smallBag=[];largeBag=[];
      toys.clear();
      features.traverse(object=>{if(object.isMesh){object.geometry.dispose();object.material.dispose();}});
      features.clear();swing=null;balloons=[];
      ink.clearRect(0,0,canvas.width,canvas.height);
      texture.needsUpdate=true;
    }
  };
}
