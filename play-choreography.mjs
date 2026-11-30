// Prop anchors are in the toy's own coordinates. Held toys start with the
// grip in the palm. Ground toys meet the reaching hand at these contact points.
export const heldGrip={
  pinwheel:[0,.054,0],binoculars:[0,.029,-.004],bubbles:[0,.049,0],
  plane:[0,.036,-.043],blaster:[0,.050,-.024],doll:[0,.038,-.022],book:[0,.013,-.064]
};
export const floorGrip={
  ball:[0,.148,-.061],truck:[0,.108,-.042],boat:[0,.058,-.073],
  dinosaur:[0,.112,-.019],pinecone:[0,.079,0],book:[.078,.041,.011],
  blocks:[-.067,.121,.013],chalk:[0,.034,0]
};
export const twoHands=(pose,prop)=>pose===1&&(prop==='ball'||prop==='truck')||
  prop==='binoculars'||pose===4&&prop==='book';

const ease=(x)=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
const hold=(t,start,up,down,end)=>ease((t-start)/(up-start))*(1-ease((t-down)/(end-down)));
const circle=2*Math.PI;
const step=(x,y,z,pitch=0,yaw=0,roll=0)=>({x,y,z,pitch,yaw,roll});
const limits={
  plane:.125,doll:.073,truck:.117,boat:.107,chalk:.057,bucket:.098,
  blocks:.105,dinosaur:.091,blaster:.100,bubbles:.068,ball:.108,
  book:.065,pinecone:.071,pinwheel:.038,binoculars:.034
};
export const reachBudget=prop=>limits[prop]??.065;

// Each action defines a readable cycle with rests and speed changes. The rig
// applies this transform to the grip at the same time as the toy or page.
export function playStep(prop,pose,time,aimYaw=0,aimPitch=0){
  if(pose===1&&(prop==='ball'||prop==='truck'||prop==='pinecone')){
    const t=time%3.5,pickup=hold(t,.29,.98,1.47,2.48);
    return step(0,pickup*(prop==='pinecone'?.065:.096),-pickup*.038);
  }
  switch(prop){
    case 'plane': {
      const a=time*circle*.71;
      return step(.099*Math.sin(a),.050*Math.cos(a),.045*Math.sin(a+.89),
        -.16*Math.cos(a),.26*Math.sin(a),-.36*Math.sin(a));
    }
    case 'doll': {
      const a=time*circle*.46;
      return step(.038*Math.sin(a),.023*Math.sin(a*2)+.013,.012*Math.cos(a),
        .08*Math.cos(a),.18*Math.sin(a),.22*Math.sin(a));
    }
    case 'truck':
    case 'boat': {
      const t=time%2.75,push=hold(t,.28,.98,1.32,2.40);
      return step(0,0,push*(prop==='truck'?.113:.098),0,prop==='boat'?push*.17:0);
    }
    case 'chalk': {
      const t=time%2.5;
      const sweep=hold(t,.22,1.02,1.16,1.94);
      const lift=hold(t,1.05,1.22,1.71,2.06);
      return step(-.047*sweep,.022*lift,.038*sweep,0,.18*sweep);
    }
    case 'blocks': {
      const t=time%3.28,lift=hold(t,.23,.82,1.16,1.87);
      const across=hold(t,.57,1.34,1.89,2.76);
      return step(.083*across,.055*lift,-.015*across,0,.19*across);
    }
    case 'book': {
      const t=time%4.20;
      const page=hold(t,.54,1.32,1.69,2.47);
      if(pose===4)return step(0,.018*Math.sin(time*2.4),.023*page,.085*page);
      return {...step(0,0,0),page};
    }
    case 'dinosaur': {
      const t=time%3.20,stride=hold(t,.22,1.63,1.79,2.88);
      const gait=Math.max(0,Math.sin(time*circle*2.6))*hold(t,.23,.44,1.52,1.76);
      return step(.024*stride,.033*gait,.069*stride,.24*gait,-.07*stride,.17*gait);
    }
    case 'bucket': {
      const t=time%1.87,dip=hold(t,.19,.54,.74,.96),flick=hold(t,.78,.95,1.07,1.50);
      return {...step(-.025*dip,.061*flick-.065*dip,-.024*dip+.040*flick),
        splash:t>=.84&&t<=1.38?(t-.84)/.54:null};
    }
    case 'blaster': {
      const t=time%3.68,aim=1-ease((t-.67)/.91)*ease((3.68-t)/.84);
      const recoil=hold(t,.11,.18,.23,.37);
      return step(Math.sin(aimYaw)*.048*aim,.026*aim-.019,-.019*recoil,
        aimPitch*aim,aimYaw*aim);
    }
    case 'bubbles': {
      const t=time%4.24,raise=1-ease((t-.36)/.70)*ease((4.24-t)/1.02);
      return step(Math.sin(aimYaw)*.023*raise,-.056*(1-raise),-.019*(1-raise),0,aimYaw*.60*raise);
    }
    case 'binoculars': {
      const pan=Math.sin(time*1.41);
      return step(.026*pan,0,0,.027*Math.cos(time*1.49),.22*pan);
    }
    case 'pinwheel': {
      const a=time*circle*.34;
      return step(.027*Math.sin(a),.026*(1-Math.cos(a))*.5,0,0,0,.15*Math.sin(a));
    }
    default:return step(0,0,0);
  }
}
