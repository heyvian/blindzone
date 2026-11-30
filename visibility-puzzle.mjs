export const directions=[[0,1],[1,0],[0,-1],[-1,0]];
export function directionAt(turn){
  const yaw=turn*Math.PI/2;
  return directions[turn]??[Math.sin(yaw),Math.cos(yaw)];
}
export const reactionProps={water:'blaster',ball:'ball',blocks:'blocks',ears:'balloon',pinwheel:'pinwheel',lecture:'book',plane:'plane',dino:'dinosaur'};
export const reactionLabels={water:'Water gun',ball:'Ball',blocks:'Block tower',ears:'Balloon',pinwheel:'Pinwheel',
  lecture:'Reading',plane:'Paper plane',dino:'Dinosaur',stand:'Stands up',play:'Playing'};
export const reactionInputs={ball:'water',blocks:'ball',ears:'blocks',pinwheel:'ears',lecture:'ears',plane:'pinwheel',dino:'plane'};

// Positions are metres from the centre of the bumper. The solved turns also
// reserve space for the chain when filling in the rest of the driveway.
export const puzzles=[
  {name:'Tutorial · Renegade',vehicle:'2016 Jeep Renegade',seconds:60,guests:['kelly','fawn','solveig','alix'],actors:[
    {name:'Sana',kind:'water',type:0,pose:2,x:0,z:.66,turn:2,solved:0},
    {name:'Remy',kind:'stand',accepts:'water',type:4,pose:4,x:0,z:1.77,turn:0,solved:0,
      goal:'stand up in a bucket helmet'}
  ]},
  {name:'Intermediate · Explorer',vehicle:'2019 Ford Explorer',seconds:50,guests:['alix'],actors:[
    {name:'Sana',kind:'water',type:0,pose:2,x:-.29,z:.75,turn:2,solved:0},
    {name:'Kai',kind:'ball',type:0,pose:2,x:-.29,z:1.80,turn:1,solved:0},
    {name:'Victoria',character:'victoria',kind:'blocks',type:1,x:-.29,z:2.85,turn:2,solved:1},
    {name:'Solveig',character:'solveig',kind:'stand',accepts:'blocks',type:3,x:.46,z:2.85,turn:0,solved:0,
      payoff:'beanstalk',goal:'grow a beanstalk into the driver’s view'}
  ],decoys:[
    {name:'June',kind:'ball',type:0,x:.40,z:.75,turn:2}
  ],detours:[
    {from:'Sana',turn:1,to:'June'}
  ]},
  {name:'Hard · Suburban',vehicle:'2023 Chevrolet Suburban',seconds:42,guests:['odin','fawn'],actors:[
    {name:'Sana',kind:'water',type:0,pose:2,x:-.28,z:.72,turn:2,solved:0},
    {name:'Kai',kind:'ball',type:0,pose:2,x:-.28,z:1.77,turn:3,solved:0},
    {name:'Victoria',character:'victoria',kind:'blocks',type:1,pose:2,x:-.28,z:2.84,turn:2,solved:0},
    {name:'Ari',kind:'ears',type:0,pose:2,x:-.28,z:3.92,turn:1,solved:0},
    {name:'Alix',character:'alix',kind:'lecture',type:1,pose:4,x:-.28,z:4.98,turn:2,solved:1},
    {name:'Ellis',kind:'plane',accepts:'lecture',type:0,x:.43,z:4.98,turn:0,solved:2},
    {name:'Leila',kind:'stand',accepts:'plane',type:6,pose:4,x:.43,z:3.64,turn:0,solved:0,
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
    {name:'Sana',kind:'water',type:0,pose:2,x:-.36,z:.78,turn:2,solved:0},
    {name:'Kai',kind:'ball',type:0,pose:2,x:-.36,z:1.91,turn:2,solved:1},
    {name:'Noor',kind:'blocks',type:0,x:.46,z:1.91,turn:2,solved:0},
    {name:'Ari',kind:'ears',type:0,x:.46,z:2.82,turn:2,solved:3},
    {name:'Jules',kind:'pinwheel',type:0,x:-.36,z:2.82,turn:2,solved:0},
    {name:'Ellis',kind:'plane',type:0,x:-.36,z:4.38,turn:2,solved:1},
    {name:'Nia',kind:'dino',type:0,x:.46,z:4.38,turn:0,solved:2},
    {name:'Sam',kind:'stand',accepts:'dino',type:0,pose:2,x:.46,z:3.62,turn:0,solved:0,jump:.36,
      goal:'jump into view when the dinosaur roars'}
  ],decoys:[
    {name:'Bea',kind:'ball',type:0,x:.46,z:.78,turn:2},
    {name:'Milo',kind:'dino',type:0,x:-.36,z:5.55,turn:2}
  ],detours:[
    {from:'Sana',turn:1,to:'Bea'},
    {from:'Ellis',turn:0,to:'Milo'}
  ]}
];

export function phoneCall(random=Math.random){
  const pick=list=>list[Math.floor(random()*list.length)];
  const [event,prop,delay]=pick([
    ['the parking awards','the Golden Wheel Clamp','The winner is still circling the lot.'],
    ['the drive-through ribbon cutting','the giant scissors','Someone ordered a ribbon with extra pickles.'],
    ['the driveway committee','the scale model of my driveway','They brought a model of your model.'],
    ['the car loan seminar','the inflatable calculator','A balloon payment floated into the ceiling fan.'],
    ['the traffic cone fundraiser','the ceremonial traffic cone','Two donors want naming rights to the median.']
  ]);
  return [
    [`Are you coming to ${event}?`, `Yes. I’ve got ${prop}.`],
    ['How soon can you leave?', pick(['I’m in the car. The car is almost emotionally ready.', 'Soon. I’m waiting for the seat to remember me.'])],
    ['Is there any traffic?', 'There will be if people keep calling me.'],
    [delay, 'Great. An emergency that respects my schedule.'],
    [`Should I tell them ${prop} is coming?`, 'Tell them it’s in transit. I’m technically sitting on a road-adjacent surface.'],
    ['They asked if you can join over the phone.', 'Do I sound like I bought heated cup holders to join over the phone?'],
    ['I could do your introduction.', pick(['Just describe me as approaching from the west. Make it sound inevitable.', 'Tell them I’m delayed by an unexpected amount of driveway.'])],
    ['They’ve taken your spot.', 'Put my name on another spot. Names don’t need parking permits.'],
    ['Should we start without you?', 'The car has remote start. The meeting does not.'],
    ['What should I tell the room?', pick(['Say I’m one unnecessarily large vehicle away.', 'Say I’m yielding to absolutely nothing for a moment.'])],
    ['Are you actually moving yet?', 'I have visually confirmed the existence of a road.'],
    ['Right. I’ll tell them you’re leaving.', 'Five minutes. Tell them five. Hang up before it becomes four.']
  ];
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

function projectedTarget(actors,from){
  const source=actors[from],heading=source.aim??source.turn;
  const [dx,dz]=directionAt(heading);
  let to=-1,nearest=reactionReach(source.puzzleKind);
  for(const [index,target] of actors.entries()){
    if(index===from)continue;
    const x=target.x-source.x,z=target.z-source.z;
    const along=x*dx+z*dz,across=Math.abs(x*dz-z*dx);
    const [lateral,forward]=directionAt((target.turn-heading+4)%4);
    const halfWidth=Math.abs(forward)*target.radius+Math.abs(lateral)*target.depth;
    if(along>0&&along<nearest&&across<halfWidth+.055){to=index;nearest=along;}
  }
  return to;
}

// Layout checks use the authored headings. Play uses the chosen recipient and
// stops at the next kid who is ready to aim.
export function traceReaction(actors,{direct=false}={}){
  const steps=[],used=new Set();
  let from=actors.findIndex(actor=>actor.puzzleKind==='water');
  while(from>=0){
    used.add(from);
    const source=actors[from];
    if(direct&&source.aimedAt==null)return {steps,outcome:'ready',next:from};
    const to=direct?source.aimedAt:projectedTarget(actors,from);
    steps.push({from,to,kind:source.puzzleKind});
    if(!actors[to])return {steps,outcome:'miss'};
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
