const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const mix=(from,to,t)=>from+(to-from)*t;
function smooth(value,min,max){
  const t=clamp((value-min)/(max-min),0,1);
  return t*t*(3-2*t);
}

export function wheelPosition(car,x,z){
  const sin=Math.sin(car.yaw),cos=Math.cos(car.yaw);
  return {x:car.x+x*cos+z*sin,z:car.z-x*sin+z*cos};
}

// Integrate the rear axle at a fixed rate so both camera shots and replays
// share one route. The driver aims for the right lane, enters too fast and
// runs wide when the turn asks for more grip than the tyres can supply.
export function createDeparture({wheelbase,frontAxle,halfWidth,track,nearEdge,laneZ,curbZ,roadY=0,sidewalkY=.058}){
  const step=1/120,completeAt=5.25,rearAxle=frontAxle+wheelbase;
  const turnIn=nearEdge-.15-wheelbase;
  const cornerSteer=Math.min(.57,1.66*Math.atan(wheelbase/(laneZ-turnIn)));
  const wheels=[[-track,-frontAxle],[-track,-rearAxle],[track,-frontAxle],[track,-rearAxle]];
  const damp=(value,target,tau)=>mix(value,target,1-Math.exp(-step/tau));
  const groundAt=z=>roadY*smooth(z,nearEdge-.15,nearEdge+.06)+(sidewalkY-roadY)*smooth(z,curbZ-.10,curbZ+.10);
  const samples=[];
  let rearX=0,rearZ=-rearAxle,yaw=0,speed=0,acceleration=0,steer=0,lateral=0,pitch=0,roll=0;
  let turning=false,braking=false,acceleratingOut=false,curbAt=null;
  for(let i=0;i<=Math.round(completeAt/step);i++){
    const t=i*step,sin=Math.sin(yaw),cos=Math.cos(yaw);
    const car={x:rearX+rearAxle*sin,z:rearZ+rearAxle*cos,yaw,speed,steer,rearX,rearZ};
    const previous=samples.at(-1);
    const contact=wheels.map(([x,z])=>wheelPosition(car,x,z));
    const [lf,lr,rf,rr]=contact.map(point=>groundAt(point.z));
    if(curbAt===null&&contact.some(({z})=>z>=curbZ))curbAt=t;
    const targetPitch=-acceleration*.011+(lr+rr-lf-rf)/(2*wheelbase);
    const targetRoll=lateral*.007+(rf+rr-lf-lr)/(4*track);
    pitch=damp(pitch,targetPitch,.095);
    roll=damp(roll,targetRoll,.115);
    car.y=(lf+lr+rf+rr)/4-Math.sin(pitch)*(frontAxle+wheelbase/2);
    car.pitch=pitch;
    car.roll=roll;
    car.brake=braking&&!acceleratingOut?smooth(-acceleration,.35,3):0;
    const demand=speed*speed*Math.tan(steer)/wheelbase;
    const available=Math.sqrt(Math.max(8,49-.42*acceleration*acceleration));
    car.skid=smooth(Math.abs(demand)-available,.30,4.20);
    car.load=smooth(acceleration,-.85,5.3);
    car.wheelTravel=contact.map((point,j)=>{
      if(!previous)return 0;
      const prior=previous.contact[j];
      const driveSpin=j%2===1&&!turning?.10*car.load*(1-smooth(speed,1,5)):0;
      return previous.wheelTravel[j]+Math.hypot(point.x-prior.x,point.z-prior.z)*(1+driveSpin);
    });
    car.contact=contact;
    samples.push(car);

    if(rearZ>=turnIn)turning=true;
    const outerBumper=car.z+halfWidth*Math.abs(sin);
    if(turning&&outerBumper>=curbZ-2.05)braking=true;
    if(braking&&yaw>=1.48)acceleratingOut=true;
    const targetSpeed=braking?(acceleratingOut?13.7:5.15):(turning?8.4:8.8);
    const maxAcceleration=acceleratingOut?3:braking?5.8:5.7;
    acceleration=damp(acceleration,clamp((targetSpeed-speed)*3,-5.8,maxAcceleration),.13);
    speed=Math.max(0,speed+acceleration*step);

    // Steer toward a point down the lane. Braking brings the car back within
    // its grip limit, allowing the same steering to recover toward the centre.
    const heading=Math.PI/2+Math.atan2(rearZ-laneZ,8.3);
    const laneSteer=Math.atan(wheelbase*(heading-yaw)*2.1/Math.max(speed,2.2));
    steer=damp(steer,turning?clamp(laneSteer,-.25,cornerSteer):0,.15);
    const lateralLimit=Math.sqrt(Math.max(8,49-.42*acceleration*acceleration));
    lateral=damp(lateral,clamp(speed*speed*Math.tan(steer)/wheelbase,-lateralLimit,lateralLimit),.07);
    const yawStep=lateral/Math.max(speed,.4)*step;
    rearX+=speed*Math.sin(yaw+yawStep/2)*step;
    rearZ+=speed*Math.cos(yaw+yawStep/2)*step;
    yaw+=yawStep;
  }
  return {
    completeAt,curbAt,groundAt,
    at(t){
      const sample=clamp(t/step,0,samples.length-1);
      const from=samples[Math.floor(sample)],to=samples[Math.ceil(sample)];
      if(from===to)return from;
      const p=sample%1;
      return {x:mix(from.x,to.x,p),y:mix(from.y,to.y,p),z:mix(from.z,to.z,p),
        rearX:mix(from.rearX,to.rearX,p),rearZ:mix(from.rearZ,to.rearZ,p),yaw:mix(from.yaw,to.yaw,p),
        pitch:mix(from.pitch,to.pitch,p),roll:mix(from.roll,to.roll,p),steer:mix(from.steer,to.steer,p),
        speed:mix(from.speed,to.speed,p),load:mix(from.load,to.load,p),brake:mix(from.brake,to.brake,p),skid:mix(from.skid,to.skid,p),
        wheelTravel:from.wheelTravel.map((distance,j)=>mix(distance,to.wheelTravel[j],p))};
    },
  };
}

// Round the bumper corners so a prop only moves once the swept body reaches it.
export function firstDepartureContact(route,prop,{width,length}){
  const corner=.16,half=width/2-corner;
  for(let t=0;t<=route.completeAt;t+=1/120){
    const car=route.at(t),sin=Math.sin(car.yaw),cos=Math.cos(car.yaw);
    const dx=prop.x-car.x,dz=prop.z-car.z;
    const side=dx*cos-dz*sin,forward=dx*sin+dz*cos;
    const along=clamp(forward,-length+corner,-corner),across=clamp(side,-half,half);
    const normalSide=side-across,normalForward=forward-along;
    const distance=Math.hypot(normalSide,normalForward);
    if(distance>prop.radius+corner)continue;
    const normalX=distance?(normalSide*cos+normalForward*sin)/distance:sin;
    const normalZ=distance?(normalForward*cos-normalSide*sin)/distance:cos;
    const next=wheelPosition(route.at(t+.025),across,along),now=wheelPosition(car,across,along);
    const impactSpeed=Math.max(0,((next.x-now.x)*normalX+(next.z-now.z)*normalZ)/.025);
    return {time:t,normalX,normalZ,impactSpeed};
  }
  return null;
}
