// Follow the rear axle into the travel lane. The body yaws briefly ahead of
// the path through the turn, then the wheels straighten as it accelerates out.
export function createDeparture({wheelbase,rearAxle,approach,laneZ,curbZ}) {
  const maxYaw=Math.PI/2;
  const ramp=.21;
  const rate=maxYaw/(1-ramp);
  const samples=160;
  function yawAt(u){
    if(u<ramp)return rate*u*u/(2*ramp);
    if(u>1-ramp)return maxYaw-rate*(1-u)**2/(2*ramp);
    return rate*(u-ramp/2);
  }
  const points=[{x:0,z:0}];
  for(let i=1;i<=samples;i++){
    const prior=points[i-1],angle=yawAt((i-.5)/samples);
    points.push({x:prior.x+Math.sin(angle)/samples,z:prior.z+Math.cos(angle)/samples});
  }
  const arc=points.at(-1);
  const preferredLength=Math.max(8.0,wheelbase*2.35);
  const straight=Math.max(approach,laneZ+rearAxle-preferredLength*arc.z);
  const startZ=straight-rearAxle;
  const curveLength=(laneZ-startZ)/arc.z;
  const accelerate=.49,cruise=9.1;
  const distanceAt=t=>t<accelerate?cruise*t*t/(2*accelerate):cruise*(t-accelerate/2);
  const curbSlide=Number.isFinite(curbZ)?curbZ-laneZ+.51:0;
  const completeAt=accelerate/2+(straight+curveLength)/cruise+1.25;
  return {
    completeAt,
    at(t){
      const distance=distanceAt(t);
      const into=distance-straight;
      if(into<=0)return {x:0,y:0,z:distance,yaw:0,steer:0,distance,skid:0,wheelspin:0};
      if(into>=curveLength){
        const extra=into-curveLength,tail=extra+.035*extra*extra;
        const roll=Math.min(1,tail/8.8),angle=Math.PI*roll;
        const rearZ=laneZ+curbSlide*Math.sin(angle)**2;
        const slip=.22*Math.sin(2*angle),slope=curbSlide*Math.PI/8.8*Math.sin(2*angle);
        const yaw=Math.atan2(1,slope)+slip;
        const y=curbSlide?Math.max(0,Math.min(.12,(rearZ-curbZ+.14)*.28)):0;
        return {x:arc.x*curveLength+tail+rearAxle*Math.sin(yaw),y,z:rearZ+rearAxle*Math.cos(yaw),
          yaw,steer:-1.25*slip,distance:straight+curveLength+tail,
          skid:.75*(1-roll)+.18*Math.sin(angle)**2,wheelspin:curveLength*.38+roll*(2-roll)};
      }
      const u=into/curveLength, fractional=u*samples,index=Math.floor(fractional), mix=fractional-index;
      const slip=.55*Math.sin(Math.PI*u)**2;
      const a=points[index],b=points[index+1],yaw=yawAt(u)+slip;
      const curvature=rate*Math.min(1,u/ramp,(1-u)/ramp)/curveLength;
      return {x:(a.x+(b.x-a.x)*mix)*curveLength+rearAxle*Math.sin(yaw),y:0,
        z:startZ+(a.z+(b.z-a.z)*mix)*curveLength+rearAxle*Math.cos(yaw),
        yaw,steer:Math.atan(wheelbase*curvature)-1.7*slip,distance,
        skid:Math.max(Math.min(1,slip*2.9),.75*Math.max(0,(u-.65)/.35)),wheelspin:curveLength*.38*u*u};
    }
  };
}
