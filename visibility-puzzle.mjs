export const directions=[[0,1],[1,0],[0,-1],[-1,0]];
export const reactionProps={water:'blaster',ball:'ball',blocks:'blocks',ears:'balloon',pinwheel:'pinwheel',lecture:'book',plane:'plane',dino:'dinosaur'};
export const reactionLabels={water:'Water gun',ball:'Ball',blocks:'Block tower',ears:'Balloon',pinwheel:'Pinwheel',
  lecture:'Reading',plane:'Paper plane',dino:'Dinosaur',stand:'Stands up',play:'Playing'};
export const reactionInputs={ball:'water',blocks:'ball',ears:'blocks',pinwheel:'ears',lecture:'ears',plane:'pinwheel',dino:'plane'};

// Positions are metres from the centre of the bumper. The solved turns also
// reserve space for the chain when filling in the rest of the driveway.
export const puzzles=[
  {name:'Tutorial · Renegade',vehicle:'2016 Jeep Renegade',seconds:60,guests:['kelly','fawn','solveig','alix'],actors:[
    {name:'Sana',kind:'water',type:0,x:0,z:.66,turn:2,solved:0},
    {name:'Remy',kind:'stand',accepts:'water',type:4,x:0,z:1.77,turn:0,solved:0,
      goal:'stand up in a bucket helmet'}
  ]},
  {name:'Intermediate · Explorer',vehicle:'2019 Ford Explorer',seconds:50,guests:['solveig','alix'],actors:[
    {name:'Sana',kind:'water',type:0,x:-.29,z:.75,turn:2,solved:0},
    {name:'Kai',kind:'ball',type:0,x:-.29,z:1.80,turn:1,solved:0},
    {name:'Victoria',character:'victoria',kind:'blocks',type:1,x:-.29,z:2.85,turn:2,solved:1},
    {name:'Zuri',kind:'stand',accepts:'blocks',type:4,x:.46,z:2.85,turn:0,solved:0,
      goal:'stand up balancing a block tower on their head'}
  ],decoys:[
    {name:'June',kind:'ball',type:0,x:.40,z:.75,turn:2}
  ],detours:[
    {from:'Sana',turn:1,to:'June'}
  ]},
  {name:'Hard · Suburban',vehicle:'2023 Chevrolet Suburban',seconds:42,guests:['odin','fawn'],actors:[
    {name:'Sana',kind:'water',type:0,x:-.28,z:.72,turn:2,solved:0},
    {name:'Kai',kind:'ball',type:0,x:-.28,z:1.77,turn:3,solved:0},
    {name:'Victoria',character:'victoria',kind:'blocks',type:1,x:-.28,z:2.84,turn:2,solved:0},
    {name:'Ari',kind:'ears',type:0,x:-.28,z:3.92,turn:1,solved:0},
    {name:'Alix',character:'alix',kind:'lecture',type:1,x:-.28,z:4.98,turn:2,solved:1},
    {name:'Ellis',kind:'plane',accepts:'lecture',type:0,x:.43,z:4.98,turn:0,solved:2},
    {name:'Leila',kind:'stand',accepts:'plane',type:6,x:.43,z:3.64,turn:0,solved:0,
      goal:'stand up to catch the paper plane'}
  ],decoys:[
    {name:'Bea',kind:'ball',type:0,x:.46,z:.72,turn:2},
    {name:'Milo',kind:'blocks',type:0,x:.46,z:1.77,turn:2}
  ],detours:[
    {from:'Sana',turn:1,to:'Bea'},
    {from:'Kai',turn:1,to:'Milo'}
  ]},
  {name:'Final boss · Lifted Super Duty',vehicle:'Lifted Ford Super Duty',seconds:40,
    guests:['kelly','odin','solveig'],actors:[
    {name:'Sana',kind:'water',type:0,x:-.36,z:.78,turn:2,solved:0},
    {name:'Kai',kind:'ball',type:0,x:-.36,z:1.91,turn:2,solved:1},
    {name:'Noor',kind:'blocks',type:0,x:.46,z:1.91,turn:2,solved:0},
    {name:'Ari',kind:'ears',type:0,x:.46,z:3.06,turn:2,solved:3},
    {name:'Jules',kind:'pinwheel',type:0,x:-.36,z:3.06,turn:2,solved:0},
    {name:'Ellis',kind:'plane',type:0,x:-.36,z:4.19,turn:2,solved:1},
    {name:'Nia',kind:'dino',type:0,x:.46,z:4.19,turn:2,solved:0},
    {name:'Sam',kind:'stand',accepts:'dino',type:6,x:.46,z:5.55,turn:0,solved:0,
      goal:'stand up to see what made the dinosaur roar'}
  ],decoys:[
    {name:'Bea',kind:'ball',type:0,x:.46,z:.78,turn:2},
    {name:'Milo',kind:'dino',type:0,x:-.36,z:5.55,turn:2}
  ],detours:[
    {from:'Sana',turn:1,to:'Bea'},
    {from:'Ellis',turn:0,to:'Milo'}
  ]}
];

const calls=[
  [
    ['Are you still at home?', 'I’m in the car.'],
    ['Do you have the slides?', 'They’re on my phone. I’m getting in now.'],
    ['Everyone’s here except you.', 'I’m on my way.']
  ],[
    ['Should we start without you?', 'Just wait a minute.'],
    ['Can we put you on speaker?', 'No, I’ll be there in person.'],
    ['You said that five minutes ago.', 'It’s barely been two.']
  ],[
    ['We’re moving this up the agenda.', 'I heard you the first time.'],
    ['They’re asking where you are.', 'Tell them I’m driving. In a second.'],
    ['We can circle back when you get here.', 'It’s my meeting. Don’t circle back.']
  ],[
    ['What should I tell the room?', 'Five minutes. I’ll be there in five.'],
    ['So are you leaving now?', 'Yes. Give me five minutes.'],
    ['I’ll ask them to hold.', 'Fine. I’ll be there in five.']
  ]
];

export function phoneCall(random=Math.random){
  return calls.map(beat=>beat[Math.floor(random()*beat.length)]);
}

const reactionDistances={water:2.25,blocks:1.45,ears:2.05,plane:2.25};
export function reactionReach(kind){return reactionDistances[kind]??1.65;}

const reactionTriggers={water:'a splash',ball:'a rolling ball',blocks:'the block tower crash',ears:'a released balloon',
  pinwheel:'a pinwheel gust',lecture:'a stern lecture',plane:'a paper plane',dino:'the dinosaur’s roar'};
export function reactionFailure(source,target){
  const expected=target.puzzleInput??reactionInputs[target.puzzleKind];
  return source.nickname+' sent '+reactionTriggers[source.puzzleKind]+'. '+target.nickname+
    ' needs '+reactionTriggers[expected]+' to react.';
}

// The first child in the toy's path receives it. Each child reacts once, so a
// loop or a blocked shot has the same outcome whenever a lineup is repeated.
export function traceReaction(actors){
  const steps=[],used=new Set();
  let from=actors.findIndex(actor=>actor.puzzleKind==='water');
  while(from>=0){
    used.add(from);
    const source=actors[from];
    const [dx,dz]=directions[source.turn];
    let to=-1,nearest=reactionReach(source.puzzleKind);
    for(const [index,target] of actors.entries()){
      if(index===from)continue;
      const x=target.x-source.x,z=target.z-source.z;
      const along=x*dx+z*dz,across=Math.abs(x*dz-z*dx);
      const halfWidth=(target.turn%2===source.turn%2)?target.radius:target.depth;
      if(along>0&&along<nearest&&across<halfWidth+.055){to=index;nearest=along;}
    }
    steps.push({from,to,kind:source.puzzleKind});
    if(to<0)return {steps,outcome:'miss'};
    if(used.has(to))return {steps,outcome:'loop'};
    const target=actors[to],recipient=target.puzzleKind;
    const expected=target.puzzleInput??reactionInputs[recipient];
    if(expected&&source.puzzleKind!==expected)return {steps,outcome:'mismatch'};
    if(recipient==='stand')return {steps,outcome:'stand'};
    if(!Object.hasOwn(reactionProps,recipient))return {steps,outcome:'blocked'};
    from=to;
  }
  return {steps,outcome:'miss'};
}
