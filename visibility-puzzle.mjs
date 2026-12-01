export const directions=[[0,1],[1,0],[0,-1],[-1,0]];
export function directionAt(turn){
  const yaw=turn*Math.PI/2;
  return directions[turn]??[Math.sin(yaw),Math.cos(yaw)];
}
export const reactionProps={
  tablet:'tablet',story:'story',lecture:'book',truck:'truck',watering:'watering-can',water:'blaster',
  clipboard:'clipboard',ball:'ball',blocks:'blocks',ears:'balloon',pinwheel:'pinwheel',
  plane:'plane',dino:'dinosaur',fish:'bucket',bell:'desk-bell',skate:'skateboard'
};
const signals={
  tablet:'a cartoon siren',story:'a booming shout',lecture:'loose pages',truck:'a rolling toy truck',
  watering:'a pour from the watering can',water:'a splash',clipboard:'a flying rescue plan',
  ball:'a rubber ball',blocks:'a tumbling block',ears:'a squealing balloon',pinwheel:'a gust from the pinwheel',
  plane:'a paper plane',dino:'a dinosaur roar',fish:'a giant flapping fish',bell:'a loud bell ring',
  beachball:'a soft beach ball',foamPage:'a foam page',foamPlane:'a foam plane',foamTruck:'a foam truck',squeak:'a tiny squeak',
  skate:'a rolling skateboard'
};

export function distanceBetween(source,target){
  return Math.hypot(target.x-source.x,target.z-source.z);
}

export const aimReach=1.02;
// Offer the four nearest children in range. The previous child is excluded
// from these slots because the UI gives backtracking its own marker.
export function nearbyTargets(actors,from,previous){
  return actors.flatMap((target,index)=>{
    if(index===from||index===previous)return [];
    const distance=distanceBetween(actors[from],target);
    return distance<=aimReach?[{index,distance}]:[];
  }).sort((a,b)=>a.distance-b.distance).slice(0,4).map(({index})=>index);
}

// Each level starts at actors[0] and ends at its last actor. A child's kind
// defines the outgoing reaction and default toy. Named kids can bring their
// signature props. The next child must accept the outgoing signal. A decoy
// can change that signal, like a beach ball rolling away too softly to topple
// wooden blocks.
// Coordinates are metres from the bumper. Turns reserve room for poses, and
// seconds set the driver's patience independently of the vehicle's geometry.
// The small-car tutorial gives players a wrong turn to undo before the
// timed levels ask them to spot and solve their own dead ends.
export const puzzles=[
  {name:'Tutorial · Camry',vehicle:'2014 Toyota Camry',seed:184,intro:{host:'fawn',
    line:'I made a kid disappear in my cartoon by drawing a hood over them. This Camry just did it to {count} of us. Cue the siren.'},actors:[
    {name:'Fawn',character:'fawn',kind:'tablet',x:-.37,z:.70,turn:2,
      response:'hits play on a cartoon ambulance. It has a siren roughly the size of a bus.'},
    {name:'Kelly',character:'kelly',kind:'finish',accepts:'tablet',pose:4,x:.36,z:1.34,turn:0,payoff:'placard',
      cue:'has a pop-up STOP sign packed flat. She opens it when she hears a siren.',
      response:'hears the siren, turns to face the driver, and raises her STOP sign.',goal:'raise her STOP sign',
      driver:'That sign just unfolded into an entire traffic department.'}
  ],decoys:[
    {name:'Ari',kind:'ears',accepts:'tablet',type:0,pose:2,x:.33,z:.44,turn:2,
      cue:'is holding a balloon by the neck and covers their ears when a siren sounds.',
      response:'startles at the siren and gets ready to let go of the balloon.'}
  ],detours:[{from:'Fawn',to:'Ari',mismatch:'Kelly'}],tutorial:[
    {target:'Ari',note:'Fawn’s gold ring marks who’s aiming. Pick the blue target.'},
    {target:'Kelly',note:'The siren startled Ari. Try sending the balloon toward Kelly.'},
    {target:'Fawn',note:'Dead end! Kelly needs a siren. Use the gold arrow.'},
    {target:'Kelly',note:'Try the other branch. Fawn’s siren can get Kelly to raise her sign.'}
  ]},
  {name:'Level 2 · CR-V',vehicle:'2019 Honda CR-V',seconds:57,seed:321,intro:{host:'odin',
    line:'I played hide-and-seek with a moose. I spotted its antlers over the shed. The driver’s missing {count} kids. Any of you got antlers?'},actors:[
    {name:'Odin',character:'odin',kind:'story',x:-.36,z:.78,turn:2,
      response:'demonstrates how a moose yells into a megaphone.'},
    {name:'Kai',kind:'ball',accepts:'story',type:0,x:-.36,z:1.68,turn:1,
      cue:'has a rubber ball balanced on one finger. A loud shout could startle him.',
      response:'jolts at the shout and drops his rubber ball. It bounces like it has stairs to climb.'},
    {name:'Alix',character:'alix',kind:'finish',accepts:'ball',pose:4,x:.43,z:1.68,turn:0,payoff:'bookCatch',
      cue:'has an open book big enough to catch a runaway ball.',
      response:'snaps her book around the ball like a bookmark and stands to complain.',goal:'catch the ball in her book',
      driver:'Did that kid just use a hardcover as a baseball mitt?'}
  ]},
  {name:'Level 3 · Renegade',vehicle:'2016 Jeep Renegade',seconds:54,seed:230,intro:{host:'victoria',
    line:'I lowered the window in my block house so the dog could see out. How many blocks do I take off a Jeep that hides {count} kids?'},actors:[
    {name:'Alix',character:'alix',kind:'lecture',x:-.32,z:.8,turn:2,
      response:'speed-reads so fast that loose pages peel off the book.'},
    {name:'Ellis',kind:'plane',accepts:'lecture',type:0,x:-.32,z:1.66,turn:1,
      cue:'can fold a loose page into a plane before it hits the ground.',
      response:'folds a loose page midair and sends it corkscrewing away.'},
    {name:'Victoria',character:'victoria',kind:'blocks',accepts:'plane',x:-.32,z:2.51,turn:2,
      cue:'balanced the last roof block on a ledge a paper plane could snag.',
      response:'watches the plane snag the roof and pull an entire subdivision off its foundations.'},
    {name:'Jules',kind:'finish',accepts:'blocks',type:3,pose:3,x:.42,z:2.51,turn:2,payoff:'mudSplat',toy:'catapult',
      cue:'is lying beside a mud-loaded catapult. A falling roof block could hit its trigger.',
      response:'watches the roof block hit the catapult lever. The mud lands on the windshield.',goal:'launch mud onto the windshield',
      driver:'Was that mud? I specifically asked for the underbody wash.'}
  ]},
  {name:'Level 4 · Explorer',vehicle:'2019 Ford Explorer',seconds:50,seed:207,intro:{host:'solveig',
    line:'When my braid floats over my goggles, I tie it back so I can see. This hood is hiding {count} kids. Can you tie a hood back?'},actors:[
    {name:'Mika',kind:'truck',type:0,pose:2,x:-.29,z:.75,turn:2,
      response:'pushes a toy truck whose tiny suspension thinks it’s doing a monster-truck jump.'},
    {name:'Kai',kind:'ball',accepts:'truck',type:0,pose:2,x:-.29,z:1.68,turn:2,
      cue:'has a rubber ball perched on a cradle the truck bumper could bump.',
      response:'watches the truck pop the rubber ball out of its cradle like a loading dock cannon.'},
    {name:'Victoria',character:'victoria',kind:'blocks',accepts:'ball',x:-.29,z:2.61,turn:2,
      cue:'left a gap right at rubber-ball height under her tall stack of houses.',
      response:'loses the bottom block to the ball and launches the roof like a ski jumper.'},
    {name:'Solveig',character:'solveig',kind:'finish',accepts:'blocks',x:.46,z:2.85,turn:0,payoff:'beanstalk',
      cue:'has a sealed seed pot that needs a falling block to crack it open.',
      response:'grows a three-metre beanstalk the moment the roof cracks her pot.',goal:'grow a beanstalk into the driver’s view',
      driver:'Is that a tree? How long was I on the phone?'}
  ],decoys:[
    {name:'June',kind:'ball',accepts:'truck',output:'beachball',type:0,x:.42,z:.75,turn:2,
      cue:'has a beach ball that the truck can nudge.',
      response:'sends a beach ball wobbling away. It’s much too soft to topple wood.'}
  ],detours:[{from:'Mika',to:'June'}]},
  {name:'Level 5 · Escalade',vehicle:'2016 Cadillac Escalade',seconds:46,seed:299,intro:{host:'kelly',
    line:'On my safety plan, you get a sticker when I spot you. If the driver did the head count, they’d have {count} stickers left over.'},actors:[
    {name:'Solveig',character:'solveig',kind:'watering',x:-.31,z:.83,turn:2,
      recap:'pours a reservoir into the bucket.',
      response:'tips a watering can that seems to contain an entire municipal reservoir.'},
    {name:'Kai',kind:'fish',accepts:'watering',type:0,pose:2,x:-.31,z:1.75,turn:2,
      cue:'is peering into a nearly full bucket. A pour would tip it over the brim.',
      recap:'loses a giant fish from the bucket.',
      response:'sees the bucket overflow and a fish the size of a throw pillow flop out.'},
    {name:'Ellis',kind:'ball',accepts:'fish',type:0,x:-.31,z:2.67,turn:2,
      cue:'has a rubber ball teetering on a tray. A slap from a fish tail could knock it loose.',
      recap:'loses a ball to the fish’s tail.',
      response:'watches the fish swat the rubber ball off the tray like a seal at halftime.'},
    {name:'Ari',kind:'pinwheel',accepts:'ball',type:0,x:-.31,z:3.58,turn:2,
      cue:'has a giant pinwheel with a paddle low enough for a rolling ball to hit.',
      recap:'gets the pinwheel spinning like a fan.',
      response:'gets a ball right on the bottom paddle. The pinwheel goes into industrial fan mode.'},
    {name:'Kelly',character:'kelly',kind:'finish',accepts:'pinwheel',pose:2,x:.42,z:3.20,turn:2,payoff:'bubbleCloud',toy:'bubbles',
      cue:'is sitting with a freshly dipped bubble wand. All she needs is a big gust.',
      recap:'fills the driveway with bubbles.',
      response:'holds the wand in the gust and fills the whole driveway with bubbles.',goal:'send a cloud of bubbles over the hood',
      driver:'Am I in a car wash? I didn’t put it in neutral.'}
  ],decoys:[
    {name:'Bea',kind:'fish',accepts:'watering',output:'squeak',type:0,pose:2,x:.45,z:.83,turn:2,
      cue:'has a bucket with a tiny rubber bath toy.',
      recap:'gets a tiny squeak from the bath toy.',
      response:'floats a rubber bath toy out. It makes one small squeak and sits there.'}
  ],detours:[{from:'Solveig',to:'Bea'}]},
  {name:'Level 6 · Suburban',vehicle:'2023 Chevrolet Suburban',seconds:42,seed:227,intro:{host:'alix',
    line:'I read that your brain fills in the blind spot in your eye. I think this driver filled in the whole driveway and left out {count} kids.'},actors:[
    {name:'Victoria',character:'victoria',kind:'blocks',x:-.3,z:.83,turn:2,
      recap:'sends her roof block sliding.',
      response:'takes the bottom block from a teetering tower and lets the roof skate down it.'},
    {name:'Noor',kind:'bell',accepts:'blocks',type:0,x:-.3,z:1.75,turn:1,
      cue:'has a desk bell a falling block can ring.',
      recap:'gets a block right on the desk bell.',
      response:'gets a block square on the desk bell. It rings like every doorbell in the city.'},
    {name:'Alix',character:'alix',kind:'lecture',accepts:'bell',x:-.3,z:2.67,turn:2,
      cue:'is halfway through a sentence with a loose page balanced in the book.',
      recap:'flings pages when the bell rings.',
      response:'jumps at the ding and flings loose pages out of the book.'},
    {name:'Ellis',kind:'plane',accepts:'lecture',type:0,x:-.3,z:3.6,turn:1,
      cue:'can fold one of Alix’s loose pages before it lands.',
      recap:'folds a page into a paper plane.',
      response:'folds a loose page and sends the plane nose-first toward a screen.'},
    {name:'Fawn',character:'fawn',kind:'tablet',accepts:'plane',x:-.3,z:4.49,turn:2,
      cue:'has a big play button on the tablet. The nose of a paper plane could tap it.',
      recap:'gets a plane on Play. Siren!',
      response:'gets a paper plane right on Play. A cartoon siren erupts from the screen.'},
    {name:'Ari',kind:'ears',accepts:'tablet',type:0,x:.45,z:4.49,turn:0,
      cue:'is holding a weather balloon by the neck and covers their ears when a siren sounds.',
      recap:'lets the weather balloon squeal away.',
      response:'covers their ears and lets the weather balloon squeal away.'},
    {name:'Leila',kind:'finish',accepts:'ears',type:6,pose:4,x:.29,z:3.57,turn:0,payoff:'balloonCatch',
      cue:'wears a balloon string loop on one wrist and can snag the loose balloon.',
      recap:'lifts the runaway weather balloon.',
      response:'snags the balloon as it inflates into the world’s smallest weather station.',goal:'lift the runaway weather balloon',
      driver:'Is the weather happening in my driveway?'}
  ],decoys:[
    {name:'Bea',kind:'bell',accepts:'blocks',output:'squeak',type:0,x:.46,z:.83,turn:2,
      cue:'has a little rubber squeaker that a block can press.',
      recap:'gets one polite squeak.',
      response:'gets one polite squeak out of the toy. Even the dog would ignore it.'},
    {name:'Milo',kind:'lecture',accepts:'bell',output:'foamPage',type:0,x:.46,z:1.75,turn:2,
      cue:'made a book with thick foam pages.',
      recap:'drops a floppy foam page.',
      response:'flips out one floppy foam page. It flops straight to the ground.'}
  ],detours:[{from:'Victoria',to:'Bea'},{from:'Noor',to:'Milo'}]},
  {name:'Level 7 · F-150',vehicle:'2019 Ford F-150 SuperCrew',seconds:41,seed:253,intro:{host:'fawn',
    line:'A boy looked at his phone through my whole cartoon, then asked what he missed. This driver can start with {count} kids.'},actors:[
    {name:'Sana',kind:'water',type:0,pose:2,x:-.36,z:.78,turn:2,
      recap:'fires the water gun.',
      response:'squirts a quick jet from the water gun.'},
    {name:'Fawn',character:'fawn',kind:'tablet',accepts:'water',x:-.36,z:1.73,turn:2,
      cue:'has a big cartoon alarm button right where a splash could tap it.',
      recap:'gets a droplet on the dinosaur alarm.',
      response:'watches a water droplet hit Play on a cartoon dinosaur alarm.'},
    {name:'Nia',kind:'dino',accepts:'tablet',type:0,x:.46,z:1.73,turn:0,
      cue:'has a toy dinosaur that roars back at a loud alarm.',
      recap:'gets a roar out of the dinosaur.',
      response:'gets a roar out of the toy that sounds like a leaf blower learning to sing.'},
    {name:'Odin',character:'odin',kind:'story',accepts:'dino',pose:2,x:.42,z:2.65,turn:2,
      cue:'has been practising a dinosaur impression and needs to hear the original.',
      recap:'roars louder than the toy.',
      response:'answers the toy roar so loudly that the impression itself needs a warning label.'},
    {name:'Noor',kind:'bell',accepts:'story',type:0,x:-.44,z:2.65,turn:0,
      cue:'has a desk bell to ring when somebody gets too loud.',
      recap:'rings the quiet-please bell.',
      response:'hits the quiet-please bell. It comes out louder than the dinosaur.'},
    {name:'Jules',kind:'ears',accepts:'bell',type:0,pose:2,x:-.36,z:3.59,turn:2,
      cue:'has a balloon pinched shut and will let go at a sudden bell.',
      recap:'fumbles the balloon at the bell.',
      response:'fumbles the balloon, which takes off with a very long raspberry.'},
    {name:'Ellis',kind:'plane',accepts:'ears',type:0,x:.46,z:3.91,turn:0,
      cue:'has a plane balanced in the path of the balloon’s escaping air.',
      recap:'lets the balloon launch a paper plane.',
      response:'lets the balloon’s air send the paper plane up like it has a jet engine.'},
    {name:'Sam',kind:'finish',accepts:'plane',type:0,pose:2,x:.53,z:4.81,turn:0,payoff:'catHood',toy:'cat',
      cue:'is holding a cat that’s about one low flyby away from looking for high ground.',
      recap:'lets go. The cat jumps onto the hood.',
      response:'lets go when the paper plane lands in their lap. The cat bolts onto the hood and stares down the driver.',goal:'get the cat to jump onto the hood',
      driver:'Why is there a cat on my hood? Why do I feel like I owe it money?'}
  ],decoys:[
    {name:'Bea',kind:'skate',accepts:'water',type:0,x:.46,z:.78,turn:2,
      cue:'has a little skateboard propped on a slippery chalk block.',
      recap:'sends a skateboard rolling.',
      response:'watches the splash loosen the skateboard. It rolls off like it has somewhere to be.'},
    {name:'Milo',kind:'plane',accepts:'ears',output:'foamPlane',type:0,x:-.36,z:4.49,turn:2,
      cue:'has a foam plane light enough to lift in a gust.',
      recap:'gets a foam plane up for an inch.',
      response:'gets the foam plane up for about an inch. It folds over and lands on its nose.'}
  ],detours:[{from:'Sana',to:'Bea'},{from:'Jules',to:'Milo'}]},
  {name:'Final boss · Lifted Super Duty',vehicle:'Lifted Ford Super Duty',seconds:40,seed:253,intro:{host:'odin',
    line:'I once hid a whole class behind a dinosaur. Took me all morning to get it to sit down. This truck hid {count} kids just by parking.'},
    actors:[
      {name:'Kelly',character:'kelly',kind:'clipboard',x:-.36,z:.83,turn:2,
        recap:'flings her laminated rescue plan.',
        response:'pulls out the laminated rescue plan. Static electricity shoots it off the clipboard.'},
      {name:'Kai',kind:'truck',accepts:'clipboard',type:0,pose:2,x:-.36,z:1.76,turn:2,
        cue:'has a toy truck with its oversized Go button sticking out.',
        recap:'gets a plan on Go. Truck away!',
        response:'gets the laminated plan on the Go button and the little truck takes off.'},
      {name:'Noor',kind:'blocks',accepts:'truck',type:0,x:.46,z:1.76,turn:0,
        cue:'built a block stack on a little ramp just big enough for the truck bumper.',
        recap:'loses the block ramp to the truck.',
        response:'watches the truck bump the ramp and all the blocks fall in order like very thick dominoes.'},
      {name:'Ari',kind:'bell',accepts:'blocks',type:0,x:.46,z:2.69,turn:0,
        cue:'has a desk bell right at the bottom of the block ramp.',
        recap:'gets a block on the bell.',
        response:'gets a falling block on the bell. It sounds like the start of a wrestling match.'},
      {name:'Odin',character:'odin',kind:'story',accepts:'bell',x:-.36,z:2.69,turn:2,
        cue:'is waiting for a bell so he can announce his imaginary dinosaur wrestling match.',
        recap:'booms “DINOSAUR WRESTLING!”',
        response:'announces DINOSAUR WRESTLING in a voice big enough to need its own postcode.'},
      {name:'Ellis',kind:'ears',accepts:'story',type:0,pose:2,x:-.36,z:3.6,turn:2,
        cue:'is holding a loose balloon and startles easily at a loud shout.',
        recap:'drops a squealing balloon.',
        response:'lets go at the announcement and the balloon blasts a raspberry across the driveway.'},
      {name:'Nia',kind:'dino',accepts:'ears',type:0,x:.46,z:3.92,turn:0,
        cue:'has an electronic dinosaur with a sound sensor that can hear a balloon squeal.',
        recap:'gets a roar back from the dinosaur.',
        response:'gets a roar from the dinosaur as the balloon screams past its sound sensor.'},
      {name:'Sam',kind:'finish',accepts:'dino',type:0,pose:2,x:.46,z:4.57,turn:0,jump:.36,payoff:'dinoCatch',
        cue:'knows the dinosaur roar means the walk-on music just started.',
        recap:'jumps into view with the dinosaur.',
        response:'jumps with the toy dinosaur like a wrestling champion hoisting a belt.',goal:'jump into view with the dinosaur',
        driver:'Is that a dinosaur wrestler? Put me down for ringside.'}
  ],decoys:[
      {name:'Bea',kind:'truck',accepts:'clipboard',output:'foamTruck',type:0,x:.46,z:.83,turn:2,
        cue:'has a soft foam truck with a play button on the roof.',
        recap:'launches a floppy foam truck.',
        response:'nudges the little foam truck. It crumples at the first bump.'},
      {name:'Milo',kind:'dino',accepts:'ears',output:'squeak',type:0,x:-.36,z:4.54,turn:2,
        cue:'has a rubber dinosaur with a squeaker.',
        recap:'gets a tiny dinosaur squeak.',
        response:'gets a tiny squeak out of the dinosaur. The wrestler never hears it.'}
  ],detours:[{from:'Kelly',to:'Bea'},{from:'Ellis',to:'Milo'}]}
];

// Choose the errand and its prop once per call. Recurring details make the
// improvised lines sound like one conversation as the driver gets impatient.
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

const signal=source=>source.puzzleOutput??source.puzzleKind;
export function reactionFailure(source,target){
  const cue=target.puzzleCue??'keeps playing.';
  return `${source.nickname} sends ${signals[signal(source)]}. ${target.nickname} ${cue}`;
}
export function reactionSuccess(target){
  return `${target.nickname} ${target.puzzleResponse}`;
}
export function reactionHint(source){
  return `Who nearby could react to ${source.nickname} sending ${signals[signal(source)]}?`;
}
export function reactionDeadEnd(source){
  return `${source.nickname} can send ${signals[signal(source)]}, but none of the kids nearby are set up to react.`;
}

// The first actor is the starter. Each handoff needs a nearby recipient and
// the specific signal their toy, pose or reaction is primed to respond to.
export function traceReaction(actors){
  const steps=[],used=new Set();
  let from=0;
  while(actors[from]){
    used.add(from);
    const source=actors[from];
    if(source.aimedAt==null)return {steps,outcome:'ready',next:from};
    const to=source.aimedAt,target=actors[to];
    if(!target||distanceBetween(source,target)>aimReach)return {steps,outcome:'miss'};
    steps.push({from,to,kind:source.puzzleKind});
    if(used.has(to))return {steps,outcome:'loop'};
    if(!target.puzzleInput||signal(source)!==target.puzzleInput)return {steps,outcome:'mismatch'};
    if(target.puzzleKind==='finish')return {steps,outcome:'finish'};
    from=to;
  }
  return {steps,outcome:'miss'};
}
