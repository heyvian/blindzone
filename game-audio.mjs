import {createScore} from './game-score.mjs';

// All instrument, speech and effect waveforms are synthesized here.
const reactionTones={
  water:[[580,420,0,.11],[860,390,.27,.17]],
  ball:[[284,116,.04,.15],[231,113,.26,.11],[187,95,.43,.09]],
  blocks:[[568,405,.04,.08],[737,508,.13,.07],[428,308,.21,.15]],
  ears:[[732,595,0,.11],[385,970,.15,.33],[862,671,.46,.14]],
  pinwheel:[[362,585,0,.16],[586,846,.14,.24],[862,589,.31,.19]],
  lecture:[[216,144,0,.14],[172,138,.17,.12],[232,196,.30,.10],[184,136,.43,.18]],
  story:[[199,287,0,.14],[324,267,.14,.13],[240,182,.29,.24]],
  tablet:[[480,1100,0,.26],[1075,480,.24,.28],[540,980,.51,.20]],
  truck:[[160,260,.04,.23],[330,217,.25,.26],[208,90,.57,.15]],
  skate:[[320,137,.28,.15]],
  watering:[[552,462,.02,.25],[338,215,.48,.28]],
  fish:[[216,675,.04,.21],[647,307,.22,.28],[240,117,.53,.16]],
  bell:[[1540,1430,0,.46],[2400,2190,.043,.28],[778,764,.12,.34]],
  clipboard:[[394,606,0,.22],[585,797,.27,.18],[202,141,.65,.11]],
  plane:[[398,628,0,.17],[616,1055,.14,.23],[985,463,.38,.22]],
  dino:[[157,205,.04,.19],[244,78,.18,.33]],
  beanstalk:[[164,310,0,.27],[275,510,.18,.24],[404,880,.35,.32],[620,1060,.56,.35]],
  placard:[[205,346,.01,.19],[439,638,.16,.21],[683,972,.34,.27]],
  mudSplat:[[484,246,.12,.14],[260,95,.97,.19]],
  bubbleCloud:[[520,670,.06,.16],[655,830,.19,.12],[990,590,.41,.16],[1170,750,.66,.14],[852,420,.86,.14]],
  catHood:[[475,639,.34,.10],[217,116,1.85,.12],[562,371,2.35,.27]],
  bookCatch:[[190,98,0,.22],[366,512,.15,.18]],
  squeak:[[865,1480,0,.11],[1310,700,.09,.11]],
  balloonCatch:[[592,930,0,.14],[910,573,.14,.25]],
  dinoCatch:[[173,405,0,.16],[424,169,.14,.22]]
};
const reactionNoise={
  water:[[.02,.31,2650,.24],[.23,.35,3900,.19],[.53,.22,1320,.16]],
  blocks:[[.045,.13,1060,.17],[.14,.14,1400,.15],[.25,.15,875,.13]],
  ears:[[.12,.23,2400,.12]],
  pinwheel:[[.02,.38,1600,.12]],
  plane:[[.03,.38,1900,.14]],
  skate:[[.02,.39,1040,.12],[.35,.11,1500,.12]],
  dino:[[.07,.39,550,.23]],
  lecture:[[.04,.39,2750,.15],[.16,.24,3930,.12]],
  watering:[[.06,.58,2250,.15],[.56,.25,1160,.13]],
  fish:[[.08,.22,1340,.19],[.61,.11,1020,.18]],
  clipboard:[[.03,.53,2840,.13]],
  mudSplat:[[.19,.58,1600,.16],[.96,.23,760,.36]],
  bubbleCloud:[[.02,.65,2100,.08]],
  catHood:[[.40,.07,1130,.14],[.61,.06,1430,.14],[.85,.06,1130,.14],[1.13,.08,1430,.14],[1.87,.15,570,.21]]
};

export function makeGameAudio(soundButton){
  let audio,master,music,effects,score,whiteNoise,phoneBus,motor,scrub;
  let nextImpact=0,phoneDucksUntil=0,scene='menu',urgency=0,muted=false;
  try{muted=localStorage.getItem('blind-zone-sound')==='off';}catch{}

  const allowed=()=>!muted&&!document.hidden;
  const audible=()=>allowed()&&audio?.state==='running';

  function soundLabel(){
    soundButton.textContent=muted?'Sound off':'Sound on';
    soundButton.setAttribute('aria-pressed',String(!muted));
  }
  function connectGain(bus,level){
    const gain=audio.createGain();
    gain.gain.value=level;
    gain.connect(bus);
    return gain;
  }
  function initialize(Audio){
    audio=new Audio();
    const compressor=audio.createDynamicsCompressor();
    compressor.threshold.value=-16;
    compressor.ratio.value=4;
    compressor.connect(audio.destination);
    // Keep the score separate so the phone can duck it as the dialogue ramps
    // up. The shared master handles mute and browsers that suspend audio.
    master=connectGain(compressor,0);
    music=connectGain(master,0);
    effects=connectGain(master,1);
    score=createScore({audio,bus:music,tone,noise});
    score.setScene(scene);
    score.setUrgency(urgency);
    audio.addEventListener('statechange',syncOutput);
  }
  function unlock(){
    if(!allowed())return;
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio)return;
    try{
      if(!audio){initialize(Audio);syncOutput();}
      if(audio.state!=='running')audio.resume().then(syncOutput).catch(()=>{});
    }catch{}
  }
  function syncOutput(){
    if(!score)return;
    const now=audio.currentTime;
    const playing=audible(),scoring=playing&&scene!=='quiet';
    master.gain.setTargetAtTime(playing?.86:0,now,.027);
    music.gain.cancelScheduledValues(now);
    const ducking=scoring&&phoneDucksUntil>now;
    music.gain.setTargetAtTime(scoring?(ducking?.23:.57):0,now,.075);
    if(ducking)music.gain.setTargetAtTime(.57,phoneDucksUntil,.22);
    if(scoring)score.start();
    else score.stop();
  }
  function stopPhone(){
    if(!phoneBus)return;
    phoneBus.disconnect();
    phoneBus=null;
    phoneDucksUntil=0;
    syncOutput();
  }
  function visibilityChanged(){
    if(!allowed()){
      stopPhone();
      stopEngine();
    }
    syncOutput();
  }
  soundLabel();
  document.addEventListener('pointerup',unlock,{passive:true,capture:true});
  document.addEventListener('keydown',unlock,true);
  document.addEventListener('visibilitychange',visibilityChanged);
  soundButton.onclick=()=>{
    muted=!muted;
    try{localStorage.setItem('blind-zone-sound',muted?'off':'on');}catch{}
    soundLabel();
    if(muted)visibilityChanged();
    else {unlock();syncOutput();}
  };

  function envelope(bus,time,duration,level,attack=.009){
    const shape=connectGain(bus,.0001);
    shape.gain.setValueAtTime(.0001,time);
    shape.gain.exponentialRampToValueAtTime(Math.max(.0001,level),time+Math.min(attack,duration*.35));
    shape.gain.exponentialRampToValueAtTime(.0001,time+duration);
    return shape;
  }
  function tone(bus,time,duration,pitch,level,{wave='sine',end=pitch,filter=0,q=1,attack}={}){
    const voice=audio.createOscillator(),shape=envelope(bus,time,duration,level,attack);
    voice.type=wave;
    voice.frequency.setValueAtTime(pitch,time);
    if(end!==pitch)voice.frequency.exponentialRampToValueAtTime(end,time+duration);
    const color=filter?audio.createBiquadFilter():null;
    if(color){
      color.type='bandpass';
      color.frequency.value=filter;
      color.Q.value=q;
      voice.connect(color);color.connect(shape);
    }else voice.connect(shape);
    voice.start(time);voice.stop(time+duration+.008);
    voice.onended=()=>{voice.disconnect();color?.disconnect();shape.disconnect();};
  }
  function noiseBuffer(){
    if(!whiteNoise){
      whiteNoise=audio.createBuffer(1,audio.sampleRate,audio.sampleRate);
      const samples=whiteNoise.getChannelData(0);
      for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
    }
    return whiteNoise;
  }
  function noise(bus,time,duration,pitch,level,{end=pitch,q=1.2,attack,tail=0}={}){
    const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),shape=envelope(bus,time,duration,level,attack);
    source.buffer=noiseBuffer();
    filter.type='bandpass';
    filter.Q.value=q;
    filter.frequency.setValueAtTime(pitch,time);
    filter.frequency.exponentialRampToValueAtTime(end,time+duration);
    if(tail){
      shape.gain.setValueAtTime(.0001,time+duration);
      shape.gain.setTargetAtTime(level*.38,time+duration,.017);
      shape.gain.setTargetAtTime(.0001,time+duration+.035,.032);
    }
    source.connect(filter);filter.connect(shape);
    source.start(time,Math.random()*Math.max(0,whiteNoise.duration-duration-tail),duration+tail);
    source.onended=()=>{source.disconnect();filter.disconnect();shape.disconnect();};
  }

  function cue(kind,extra=false){
    if(!audible())return;
    const t=audio.currentTime;
    if(kind==='select'||kind==='aim'){
      tone(effects,t,.073,kind==='aim'?408:585,kind==='aim'?.069:.045,{end:kind==='aim'?710:492});
      return;
    }
    if(kind==='place'){
      noise(effects,t,.065,620,.09);
      tone(effects,t,.13,330,.084,{wave:'triangle',end:254});
      if(extra)tone(effects,t+.092,.19,660,.086,{wave:'triangle'});
      return;
    }
    const notes=kind==='win'?(extra?[440,523.25,659.25,880,1046.5]:[440,523.25,659.25,880]):[392,329.63,293.66];
    for(const [i,pitch] of notes.entries()){
      const at=t+.17+i*.12;
      tone(effects,at,.30,pitch,.13,{wave:'triangle'});
      tone(effects,at,.13,pitch*2,.034);
    }
    if(kind==='win')tone(effects,t+.17,.46,220,.11,{wave:'triangle'});
  }
  function reaction(kind,strength=1){
    if(!audible())return;
    const now=audio.currentTime;
    for(const [pitch,end,delay,duration] of reactionTones[kind]??[]){
      tone(effects,now+delay,duration,pitch,.104*strength,{wave:'triangle',end});
    }
    for(const [delay,duration,pitch,level] of reactionNoise[kind]??[]){
      noise(effects,now+delay,duration,pitch,level*strength,{end:pitch*.6});
    }
  }
  function phone(beat,variation){
    // Early syllables sound like a conversation. Layer in engine-like tones
    // as patience runs down, giving later levels another cue for departure.
    if(!audio||!allowed())return;
    stopPhone();
    phoneBus=connectGain(effects,1);
    const now=audio.currentTime+.02,inflection=variation%13,machine=beat*.28;
    phoneDucksUntil=now+1.42;
    syncOutput();
    const syllables=3+(inflection%2);
    for(let i=0;i<syllables;i++){
      const pitch=231+inflection*3+i*12,at=now+i*.119;
      tone(phoneBus,at,.106,pitch,.083,{wave:'triangle',end:pitch*.79,filter:730+i*102,q:.85});
      tone(phoneBus,at,.075,pitch*2,.022,{end:pitch*1.64});
    }
    for(let i=0;i<3;i++){
      const at=now+.52+i*(.137+machine*.12),pitch=154+inflection*2-i*9;
      tone(phoneBus,at,.155,pitch,.12*(1-machine),{wave:'triangle',end:pitch*.75});
      if(machine>0){
        tone(phoneBus,at,.21+machine*.17,53+beat*7+i*6,.16*machine,
          {wave:'sawtooth',end:87+beat*13+i*7,filter:270+i*155,q:.65,attack:.05});
      }
    }
  }
  function impact(kind,inflatable){
    if(!audible())return;
    const now=audio.currentTime,start=Math.max(now,nextImpact);
    if(start-now>.13)return;
    nextImpact=start+.039;
    if(kind==='curb'){
      tone(effects,start,.17,107,.24,{wave:'triangle',end:51});
      noise(effects,start+.012,.13,425,.16,{end:260});
      return;
    }
    if(inflatable||kind==='ball'){
      tone(effects,start,.18,inflatable?171:143,.23,{wave:inflatable?'triangle':'sine',end:62});
      tone(effects,start+.10,.088,203,.056,{end:114});
      if(inflatable)noise(effects,start+.017,.073,1970,.13,{end:1110});
      return;
    }
    const curb=kind==='sign'||kind==='bin';
    const pitch=kind==='sign'?1220:kind==='bin'?565:['trike','scooter','wagon'].includes(kind)?1540:760;
    noise(effects,start,curb?.21:.10,pitch,curb?.45:.26,{end:pitch*.62,tail:.10});
    if(curb){
      tone(effects,start,.16,pitch*.54,.20,{wave:'triangle',end:pitch*.37});
      noise(effects,start+.13,.17,pitch*.83,.22,{end:pitch*.45});
    }
  }
  function tyreScrub(slip,speed){
    if(!audible())return;
    const time=audio.currentTime;
    if(!scrub){
      if(slip<.04)return;
      const gain=connectGain(effects,0),filter=audio.createBiquadFilter();
      filter.type='bandpass';filter.Q.value=1.35;
      const grit=audio.createBufferSource(),squeak=audio.createOscillator();
      grit.buffer=noiseBuffer();grit.loop=true;
      squeak.type='triangle';squeak.frequency.value=680;
      grit.connect(filter);filter.connect(gain);squeak.connect(gain);
      grit.start();squeak.start();
      scrub={gain,filter,grit,squeak};
    }
    scrub.gain.gain.setTargetAtTime(.14*slip*Math.min(1,speed/4),time,.055);
    scrub.filter.frequency.setTargetAtTime(1010+speed*116,time,.075);
    scrub.squeak.frequency.setTargetAtTime(440+speed*47+135*slip,time,.075);
  }
  function engine(speed,load,level,heavy){
    if(!audible())return;
    const time=audio.currentTime;
    const pitch=(heavy?27:39)+speed*(heavy?4.4:5.6)+load*27;
    if(!motor){
      const filter=audio.createBiquadFilter();
      filter.type='lowpass';
      filter.Q.value=1.9;
      const gain=connectGain(effects,.0001);
      filter.connect(gain);
      const voices=['sawtooth','triangle'].map((type,i)=>{
        const voice=audio.createOscillator();
        voice.type=type;
        voice.frequency.value=pitch*(i?1.53:1);
        voice.connect(filter);
        voice.start();
        return voice;
      });
      motor={filter,gain,voices};
    }
    motor.voices[0].frequency.setTargetAtTime(pitch,time,.072);
    motor.voices[1].frequency.setTargetAtTime(pitch*1.53,time,.073);
    motor.filter.frequency.setTargetAtTime(115+pitch*3.5+load*185,time,.065);
    motor.gain.gain.setTargetAtTime(level*(.086+load*.10),time,.068);
  }
  function stopEngine(){
    if(scrub){
      const {gain,filter,grit,squeak}=scrub,time=audio.currentTime;
      scrub=null;
      gain.gain.setTargetAtTime(0,time,.047);
      grit.stop(time+.20);squeak.stop(time+.20);
      grit.onended=()=>{grit.disconnect();squeak.disconnect();filter.disconnect();gain.disconnect();};
    }
    if(!motor)return;
    const {gain,filter,voices}=motor,time=audio.currentTime;
    motor=null;
    gain.gain.setTargetAtTime(.0001,time,.06);
    for(const voice of voices)voice.stop(time+.28);
    voices[0].onended=()=>{voices.forEach(voice=>voice.disconnect());filter.disconnect();gain.disconnect();};
  }

  return {
    cue,phone,stopPhone,reaction,impact,tyreScrub,engine,stopEngine,
    setScene(value){
      if(value===scene)return;
      scene=value;score?.setScene(value);syncOutput();
    },
    setUrgency(value){urgency=value;score?.setUrgency(value);}
  };
}
