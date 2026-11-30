export const directions=[[0,1],[1,0],[0,-1],[-1,0]];
export const reactionProps={water:'blaster',ball:'ball',blocks:'blocks',ears:'balloon',pinwheel:'pinwheel',plane:'plane'};
export const reactionLabels={water:'Water gun',ball:'Ball',blocks:'Block tower',ears:'Balloon',pinwheel:'Pinwheel',
  plane:'Paper plane',stand:'Stands up',play:'Playing'};
export const reactionInputs={ball:'water',blocks:'ball',ears:'blocks',pinwheel:'ears',plane:'pinwheel'};

// Positions are metres from the centre of the bumper. The solved turns also
// reserve space for the chain when filling in the rest of the driveway.
export const puzzles=[
  {name:'Tutorial · Renegade',vehicle:'2016 Jeep Renegade',seconds:60,actors:[
    {name:'Sana',kind:'water',type:0,x:0,z:.66,turn:2,solved:0},
    {name:'Remy',kind:'stand',accepts:'water',type:4,x:0,z:1.77,turn:0,solved:0}
  ]},
  {name:'Intermediate · Explorer',vehicle:'2019 Ford Explorer',seconds:50,actors:[
    {name:'Sana',kind:'water',type:0,x:-.29,z:.75,turn:2,solved:0},
    {name:'Kai',kind:'ball',type:0,x:-.29,z:1.80,turn:1,solved:0},
    {name:'Noor',kind:'blocks',type:0,x:-.29,z:2.85,turn:2,solved:1},
    {name:'Remy',kind:'stand',accepts:'blocks',type:4,x:.46,z:2.85,turn:0,solved:0}
  ]},
  {name:'Hard · Suburban',vehicle:'2023 Chevrolet Suburban',seconds:42,actors:[
    {name:'Sana',kind:'water',type:0,x:-.28,z:.72,turn:2,solved:0},
    {name:'Kai',kind:'ball',type:0,x:-.28,z:1.77,turn:3,solved:0},
    {name:'Noor',kind:'blocks',type:0,x:-.28,z:2.84,turn:2,solved:0},
    {name:'Ari',kind:'ears',type:0,x:-.28,z:3.92,turn:1,solved:0},
    {name:'Jules',kind:'pinwheel',type:0,x:-.28,z:4.98,turn:2,solved:1},
    {name:'Ellis',kind:'plane',type:0,x:.43,z:4.98,turn:0,solved:2},
    {name:'Remy',kind:'stand',accepts:'plane',type:6,x:.43,z:3.64,turn:0,solved:0}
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
  pinwheel:'a pinwheel gust',plane:'a paper plane'};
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
