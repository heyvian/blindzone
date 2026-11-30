// Original eight-bar score. Each phrase lists a bass MIDI note, a chord,
// and the melody's eighth-note positions. The second pass changes the fills.
const phrases=[
  [45,[57,60,64,66],[[0,69],[3,72],[4,76],[6,78]]],
  [41,[57,60,64,67],[[1,76],[2,72],[4,67],[7,69]]],
  [50,[57,60,65,69],[[0,74],[2,72],[3,69],[6,65]]],
  [52,[56,62,65,68],[[0,68],[3,71],[5,74],[7,77]]],
  [45,[57,60,64,66],[[0,76],[2,72],[4,69],[7,66]]],
  [48,[59,62,64,67],[[1,67],[3,71],[4,74],[6,76]]],
  [47,[57,62,65,69],[[0,77],[2,74],[3,71],[6,69]]],
  [52,[56,62,64,70],[[0,68],[2,70],[4,71],[5,68],[7,64]]]
];
const pitch=note=>440*2**((note-69)/12);

export function createScore({audio,bus,tone,noise}){
  let timer,next,step=0,scene='menu',urgency=0;

  function play(time,beat,bar){
    const [bass,chord,melody]=phrases[bar%phrases.length];
    const tense=scene==='puzzle'?urgency:0;
    const full=scene!=='menu';
    if(beat===0||beat===4||(full&&beat===7)){
      const note=bass+(beat===4?7:beat===7?12:0);
      tone(bus,time,.24,pitch(note),.087,{wave:'triangle',end:pitch(note)*.98});
    }
    if(beat===2||beat===5){
      for(const [i,note] of chord.entries()){
        tone(bus,time+i*.012,.22,pitch(note),.026,{wave:'triangle'});
      }
    }
    const theme=melody.find(([at])=>at===beat);
    if(theme){
      const note=theme[1]+(bar%16>=8&&beat>=6&&bar%2===0?-12:0);
      tone(bus,time,.27,pitch(note),.061);
      tone(bus,time,.077,pitch(note+12),.018,{wave:'triangle'});
    }
    if(full&&(beat===2||beat===6))noise(bus,time,.063,1450,.045,{q:1.1});
    if(full&&(beat===0||beat===4))tone(bus,time,.11,99,.056,{end:50});
    if(tense>=.35&&(beat%2===1||tense>=.75)){
      noise(bus,time,.053,4120,.028+tense*.035,{q:.85});
    }
    if(tense>=.65&&beat===7){
      tone(bus,time,.23,pitch(bass-5),.045,{wave:'triangle'});
    }
  }

  function schedule(){
    // Schedule a little ahead on the audio clock so a busy driveway render
    // can miss a screen frame while the beat keeps playing.
    const now=audio.currentTime;
    if(next<now-.1)next=now+.025;
    while(next<now+.15){
      const beat=step%8;
      play(next,beat,Math.floor(step/8));
      const bpm=scene==='menu'?92:scene==='packing'?99:103+urgency*27;
      next+=30/bpm*(beat%2===0?1.14:.86);
      step++;
    }
  }

  return {
    start(){
      if(timer!==undefined)return;
      next=audio.currentTime+.045;
      schedule();
      timer=setInterval(schedule,34);
    },
    stop(){clearInterval(timer);timer=undefined;},
    setScene(value){scene=value;},
    setUrgency(value){urgency=value;}
  };
}
