export const directions=[[0,1],[1,0],[0,-1],[-1,0]];
export function directionAt(turn){
  const yaw=turn*Math.PI/2;
  return directions[turn]??[Math.sin(yaw),Math.cos(yaw)];
}
export const reactionProps={water:'blaster',ball:'ball',blocks:'blocks',ears:'balloon',pinwheel:'pinwheel',lecture:'book',plane:'plane',dino:'dinosaur'};
export const reactionLabels={water:'Water gun',ball:'Ball',blocks:'Block tower',ears:'Balloon',pinwheel:'Pinwheel',
  lecture:'Reading',plane:'Paper plane',dino:'Dinosaur',stand:'Stands up',play:'Playing'};
export const reactionInputs={ball:'water',blocks:'ball',ears:'blocks',pinwheel:'ears',lecture:'ears',plane:'pinwheel',dino:'plane'};

export function distanceBetween(source,target){
  return Math.hypot(target.x-source.x,target.z-source.z);
}

export function nearbyTargets(actors,from,previous){
  // Keep nearby toys and the goal playable in a full driveway. Fill the
  // remaining brackets with the closest bystanders.
  return actors.map((target,index)=>({index,distance:distanceBetween(actors[from],target),bystander:target.puzzleKind==='play'}))
    .filter(({index,distance})=>index!==from&&index!==previous&&distance<=1.30)
    .sort((a,b)=>a.bystander-b.bystander||a.distance-b.distance).slice(0,4).map(({index})=>index);
}

// Positions are metres from the centre of the bumper. The solved turns also
// reserve space for the chain when filling in the rest of the driveway.
export const puzzles=[
  {name:'Tutorial · Camry',vehicle:'2014 Toyota Camry',seconds:60,seed:184,actors:[
    {name:'Sana',kind:'water',type:0,pose:2,x:-.29,z:.48,turn:2,solved:0},
    {name:'Remy',kind:'stand',accepts:'water',type:4,pose:4,x:.34,z:1.41,turn:0,solved:0,
      cue:'will pop up if a big splash startles them.',
      response:'pops up at the splash and ends up wearing a bucket.',goal:'pop up in a bucket helmet'}
  ]},
  {name:'Level 2 · CR-V',vehicle:'2019 Honda CR-V',seconds:57,seed:322,actors:[
    {name:'Sana',kind:'water',type:0,pose:2,x:-.35,z:.55,turn:2,solved:0},
    {name:'Kai',kind:'ball',type:0,pose:3,x:-.35,z:1.47,turn:2,solved:1},
    {name:'Zuri',kind:'stand',accepts:'ball',type:4,pose:4,x:.42,z:1.58,turn:0,solved:0,
      cue:'is waiting to field a rolling rubber ball.',
      response:'stands and catches the ball with a ridiculous one-handed save.',goal:'stand up to catch the runaway ball'}
  ]},
  {name:'Level 3 · Renegade',vehicle:'2016 Jeep Renegade',seconds:54,seed:230,actors:[
    {name:'Sana',kind:'water',type:0,pose:2,x:-.35,z:.60,turn:2,solved:0},
    {name:'Kai',kind:'ball',type:0,pose:2,x:-.35,z:1.53,turn:2,solved:0},
    {name:'Noor',kind:'blocks',type:0,pose:3,x:-.35,z:2.46,turn:2,solved:1},
    {name:'Jules',kind:'stand',accepts:'blocks',type:3,pose:4,x:.35,z:2.50,turn:0,solved:0,
      cue:'is building a castle. The falling blocks are the missing bit of roof.',
      response:'catches the falling roof and wears it like a crown.',goal:'rise wearing the roof of a tiny castle'}
  ]},
  {name:'Level 4 · Explorer',vehicle:'2019 Ford Explorer',seconds:50,seed:207,guests:['alix'],actors:[
    {name:'Sana',kind:'water',type:0,pose:2,x:-.29,z:.75,turn:2,solved:0},
    {name:'Kai',kind:'ball',type:0,pose:2,x:-.29,z:1.80,turn:1,solved:0},
    {name:'Victoria',character:'victoria',kind:'blocks',type:1,x:-.29,z:2.85,turn:2,solved:1},
    {name:'Solveig',character:'solveig',kind:'stand',accepts:'blocks',type:3,x:.46,z:2.85,turn:0,solved:0,
      cue:'has a sealed seed pot. A falling house block can crack it open.',
      response:'gets a seed pot cracked open by a falling house block.',
      payoff:'beanstalk',goal:'grow a beanstalk into the driver’s view'}
  ],decoys:[
    {name:'June',kind:'ball',output:'beachball',type:0,x:.40,z:.75,turn:2}
  ],detours:[
    {from:'Sana',to:'June'}
  ]},
  {name:'Level 5 · Escalade',vehicle:'2016 Cadillac Escalade',seconds:46,seed:299,guests:['kelly'],actors:[
    {name:'Sana',kind:'water',type:0,pose:2,x:-.29,z:.72,turn:2,solved:0},
    {name:'Kai',kind:'ball',type:0,pose:2,x:-.29,z:1.77,turn:3,solved:0},
    {name:'Noor',kind:'blocks',type:0,pose:3,x:-.29,z:2.76,turn:2,solved:0},
    {name:'Ari',kind:'ears',type:0,pose:2,x:-.29,z:3.44,turn:1,solved:0},
    {name:'Amara',kind:'stand',accepts:'ears',type:5,pose:4,x:.43,z:4.20,turn:0,solved:0,
      cue:'is watching for a loose balloon string to grab.',
      response:'springs up to grab the loose balloon string.',goal:'reach up and catch the runaway balloon'}
  ],decoys:[{name:'Bea',kind:'ball',output:'beachball',type:0,x:.46,z:.72,turn:2}],
    detours:[{from:'Sana',to:'Bea'}]},
  {name:'Level 6 · Suburban',vehicle:'2023 Chevrolet Suburban',seconds:42,seed:230,guests:['odin','fawn'],actors:[
    {name:'Sana',kind:'water',type:0,pose:2,x:-.28,z:.72,turn:2,solved:0},
    {name:'Kai',kind:'ball',type:0,pose:2,x:-.28,z:1.77,turn:3,solved:0},
    {name:'Victoria',character:'victoria',kind:'blocks',type:1,pose:2,x:-.28,z:2.84,turn:2,solved:0},
    {name:'Ari',kind:'ears',type:0,pose:2,x:-.28,z:3.92,turn:1,solved:0},
    {name:'Alix',character:'alix',kind:'lecture',type:1,pose:4,x:-.28,z:4.98,turn:2,solved:1},
    {name:'Ellis',kind:'plane',accepts:'lecture',type:0,x:.43,z:4.98,turn:0,solved:2,
      cue:'needs a loose page to fold into a plane.',response:'folds a page from Alix’s paper storm into a plane.'},
    {name:'Leila',kind:'stand',accepts:'plane',type:6,pose:4,x:.43,z:3.72,turn:0,solved:0,
      cue:'is spotting paper planes. She’ll get up for a flyby.',response:'leaps to clear her imaginary runway.',
      goal:'stand up to catch the paper plane'}
  ],decoys:[
    {name:'Bea',kind:'ball',output:'beachball',type:0,x:.46,z:.72,turn:2},
    {name:'Milo',kind:'blocks',output:'foam',type:0,x:.46,z:1.77,turn:2}
  ],detours:[
    {from:'Sana',to:'Bea'},
    {from:'Kai',to:'Milo'}
  ]},
  {name:'Level 7 · F-150',vehicle:'2019 Ford F-150 SuperCrew',seconds:41,seed:253,guests:['odin','fawn'],actors:[
    {name:'Sana',kind:'water',type:0,pose:2,x:-.36,z:.78,turn:2,solved:0},
    {name:'Kai',kind:'ball',type:0,pose:2,x:-.36,z:1.91,turn:2,solved:1},
    {name:'Noor',kind:'blocks',type:0,x:.46,z:1.91,turn:2,solved:0},
    {name:'Ari',kind:'ears',type:0,x:.39,z:2.82,turn:2,solved:3},
    {name:'Jules',kind:'pinwheel',type:0,x:-.36,z:2.82,turn:2,solved:0},
    {name:'Ellis',kind:'plane',type:0,x:-.36,z:3.98,turn:2,solved:1},
    {name:'Nia',kind:'dino',type:0,x:.46,z:4.31,turn:0,solved:0},
    {name:'Sam',kind:'stand',accepts:'dino',type:4,pose:4,x:.43,z:5.39,turn:0,solved:0,
      cue:'has been hunting a dinosaur all afternoon. The roar gets Sam to stand.',
      response:'stands up to see the dinosaur behind that ridiculous roar.',goal:'stand up to find the roaring dinosaur'}
  ],decoys:[
    {name:'Bea',kind:'ball',output:'beachball',type:0,x:.46,z:.78,turn:2},
    {name:'Milo',kind:'dino',output:'squeak',type:0,x:-.36,z:5.12,turn:2}
  ],detours:[{from:'Sana',to:'Bea'},{from:'Ellis',to:'Milo'}]},
  {name:'Final boss · Lifted Super Duty',vehicle:'Lifted Ford Super Duty',seconds:40,seed:253,
    guests:['kelly','odin','solveig'],actors:[
    {name:'Sana',kind:'water',type:0,pose:2,x:-.36,z:.78,turn:2,solved:0},
    {name:'Kai',kind:'ball',type:0,pose:2,x:-.36,z:1.91,turn:2,solved:1},
    {name:'Noor',kind:'blocks',type:0,x:.46,z:1.91,turn:2,solved:0},
    {name:'Ari',kind:'ears',type:0,x:.46,z:2.82,turn:2,solved:3},
    {name:'Jules',kind:'pinwheel',type:0,x:-.36,z:2.82,turn:2,solved:0},
    {name:'Ellis',kind:'plane',type:0,x:-.36,z:3.98,turn:2,solved:1},
    {name:'Nia',kind:'dino',type:0,x:.46,z:4.38,turn:0,solved:2},
    {name:'Sam',kind:'stand',accepts:'dino',type:0,pose:2,x:.46,z:3.62,turn:0,solved:0,jump:.36,
      cue:'is listening for a dinosaur. Its roar makes Sam jump high enough to be seen.',
      response:'jumps at the roar, high enough to clear the hood.',
      goal:'jump into view when the dinosaur roars'}
  ],decoys:[
    {name:'Bea',kind:'ball',output:'beachball',type:0,x:.46,z:.78,turn:2},
    {name:'Milo',kind:'dino',output:'squeak',type:0,x:-.36,z:5.12,turn:2}
  ],detours:[
    {from:'Sana',to:'Bea'},
    {from:'Ellis',to:'Milo'}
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

const reactionTriggers={water:'a splash',ball:'a rubber ball',blocks:'a tumbling tower of wooden blocks',ears:'a squealing loose balloon',
  pinwheel:'a gust of wind',lecture:'a flurry of loose pages',plane:'a paper plane',dino:'a dinosaur roar',
  beachball:'a soft beach ball',foam:'a pile of soft foam blocks',squeak:'a tiny squeak'};
const reactionCues={ball:'drops the ball when their hands get wet.',blocks:'needs a solid ball to knock the tower over.',
  ears:'covers their ears and lets go when the wooden tower crashes.',pinwheel:'has a pinwheel that needs a gust to spin.',
  lecture:'looks up when a squealing balloon skims the book.',plane:'is holding a paper plane that needs a gust to take off.',
  dino:'roars when a paper plane buzzes the dinosaur.'};
const reactionResponses={...reactionCues,blocks:'loses the tower when the rubber ball bowls into it.',
  pinwheel:'spins the pinwheel when the escaping balloon blows past.',plane:'launches the paper plane on the pinwheel’s gust.'};
const decoyResponses={beachball:'drops a beach ball that’s too soft to topple a wooden tower.',
  foam:'topples a foam tower. The blocks land with a muffled little thud.',
  squeak:'squeezes the dinosaur and gets a little squeak.'};
const signal=source=>source.puzzleOutput??source.puzzleKind;
export function reactionFailure(source,target){
  const cue=target.puzzleCue??reactionCues[target.puzzleKind];
  return `${source.nickname} sends ${reactionTriggers[signal(source)]}. ${target.nickname} ${cue}`;
}
export function reactionSuccess(target){
  return `${target.nickname} ${target.puzzleResponse??decoyResponses[target.puzzleOutput]??reactionResponses[target.puzzleKind]}`;
}

// A chain continues until a kid is ready to aim, a prop can't trigger the
// next reaction, or the goal enters the driver's view.
export function traceReaction(actors){
  const steps=[],used=new Set();
  let from=actors.findIndex(actor=>actor.puzzleKind==='water');
  while(from>=0){
    used.add(from);
    const source=actors[from];
    if(source.aimedAt==null)return {steps,outcome:'ready',next:from};
    const to=source.aimedAt;
    steps.push({from,to,kind:source.puzzleKind});
    if(!actors[to])return {steps,outcome:'miss'};
    if(used.has(to))return {steps,outcome:'loop'};
    const target=actors[to],recipient=target.puzzleKind;
    const expected=target.puzzleInput??reactionInputs[recipient];
    if(expected&&signal(source)!==expected)return {steps,outcome:'mismatch'};
    if(recipient==='stand')return {steps,outcome:'stand'};
    if(!Object.hasOwn(reactionProps,recipient))return {steps,outcome:'blocked'};
    from=to;
  }
  return {steps,outcome:'miss'};
}
