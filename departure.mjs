// Integrate the rear axle's path so body yaw follows its direction of travel.
// Curvature ramps up before the bend and back down as the car straightens.
export function createDeparture({wheelbase,rearAxle,approach}) {
  const curveLength=Math.max(8.0,wheelbase*2.35);
  const maxYaw=Math.PI/2;
  const ramp=.21;
  const rate=maxYaw/(1-ramp);
  const samples=160;
  const step=curveLength/samples;
  function yawAt(u){
    if(u<ramp)return rate*u*u/(2*ramp);
    if(u>1-ramp)return maxYaw-rate*(1-u)**2/(2*ramp);
    return rate*(u-ramp/2);
  }
  const points=[{x:0,z:approach-rearAxle}];
  for(let i=1;i<=samples;i++){
    const prior=points[i-1],angle=yawAt((i-.5)/samples);
    points.push({x:prior.x+Math.sin(angle)*step,z:prior.z+Math.cos(angle)*step});
  }
  const accelerate=1.16,cruise=2.9;
  const distanceAt=t=>t<accelerate?cruise*t*t/(2*accelerate):cruise*(t-accelerate/2);
  const completeAt=accelerate/2+(approach+curveLength)/cruise+3.25;
  return {
    completeAt,
    at(t){
      const distance=distanceAt(t);
      const into=distance-approach;
      if(into<=0)return {x:0,z:distance,yaw:0,steer:0,distance};
      if(into>=curveLength){
        const extra=into-curveLength,tail=extra+.073*extra*extra;
        return {x:points.at(-1).x+rearAxle+tail,z:points.at(-1).z,yaw:maxYaw,steer:0,
          distance:approach+curveLength+tail};
      }
      const u=into/curveLength, fractional=u*samples,index=Math.floor(fractional), mix=fractional-index;
      const a=points[index],b=points[index+1],yaw=yawAt(u);
      const curvature=rate*Math.min(1,u/ramp,(1-u)/ramp)/curveLength;
      return {x:a.x+(b.x-a.x)*mix+rearAxle*Math.sin(yaw),z:a.z+(b.z-a.z)*mix+rearAxle*Math.cos(yaw),
        yaw,steer:Math.atan(wheelbase*curvature),distance};
    }
  };
}
