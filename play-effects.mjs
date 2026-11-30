import * as T from 'three';
import {makeProp,propSizes} from './play-props.mjs';

const pick=list=>list[Math.floor(Math.random()*list.length)];
const bright=[0xf1c451,0xe58a8b,0x8cc9b6,0x85add9,0xba9ac4];

// A short pulse acknowledges a successful placement.
export function makePlacementEffects(root) {
  const group=new T.Group();
  root.add(group);
  const ring=new T.RingGeometry(.90,1,40).rotateX(-Math.PI/2);
  const dot=new T.IcosahedronGeometry(.026,0);
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  let pulses=[];

  function place(target,combo){
    const color=combo?0xf5ca79:0xe9fff4;
    const mat=new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,depthWrite:false});
    const pulse=new T.Group();
    const ripple=new T.Mesh(ring,mat);
    ripple.position.y=.016;
    ripple.renderOrder=5;
    pulse.add(ripple);
    const sparks=[];
    if(!reduced.matches){
      const count=combo?9:6;
      for(let i=0;i<count;i++){
        const spark=new T.Mesh(dot,mat);
        spark.renderOrder=5;
        pulse.add(spark);
        sparks.push({spark,angle:2*Math.PI*i/count});
      }
    }
    pulse.position.set(target.x,0,target.z);
    group.add(pulse);
    pulses.push({start:performance.now(),pulse,ripple,sparks,mat,combo});
  }
  function remove({pulse,mat}){group.remove(pulse);mat.dispose();}
  function update(time){
    pulses=pulses.filter(entry=>{
      const {start,ripple,sparks,mat,combo}=entry;
      const progress=Math.min(1,Math.max(0,(time-start)/(combo?670:440)));
      if(progress===1){remove(entry);return false;}
      const radius=reduced.matches?.29:.10+(combo?.57:.36)*(1-(1-progress)**2);
      ripple.scale.setScalar(radius);
      mat.opacity=.92*(1-progress)**1.65;
      for(const {spark,angle} of sparks){
        spark.position.set(Math.cos(angle)*radius,.025+.21*Math.sin(progress*Math.PI),Math.sin(angle)*radius);
        spark.scale.setScalar(1-progress*.73);
      }
      return true;
    });
  }
  return {place,update,reset(){pulses.forEach(remove);pulses=[];}};
}

// Successful moves gradually fill the surrounding yards with play, using
// toys and chalk outside the obstacle solver to keep the puzzle readable.
export function makeYardDressing(){
  const group=new T.Group(),toys=new T.Group(),features=new T.Group(),canvas=document.createElement('canvas');
  canvas.width=1520;canvas.height=1120;
  const ink=canvas.getContext('2d'),texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  const chalk=new T.Mesh(new T.PlaneGeometry(19,14).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
  chalk.position.set(0,-.007,-2.65);
  chalk.renderOrder=1;
  group.add(chalk,toys,features);

  const small=['ball','truck','doll','chalk','blocks','boat','blaster','pinecone','book','dinosaur','plane','binoculars'];
  const large=['pool','bike','trike','wagon','scooter','hoop'];
  const zones=[[-6,-2.78,-3.7,1.72],[3,8,-8.9,-3.1],[-9,-3.1,-9.1,-4.0],[3,8.9,-1.8,2.8]];
  let marks=0,smallBag=[],largeBag=[],occupied=[],balloons=[],swing;
  function addToy(width){
    const big=marks%4===2;
    const bag=big?largeBag:smallBag;
    if(!bag.length)bag.push(...(big?large:small));
    const index=Math.floor(Math.random()*bag.length);
    const kind=bag[index];
    const [w,,d]=propSizes[kind];
    const scale=.84+Math.random()*.22, radius=Math.hypot(w,d)*scale*.5;
    for(let i=0;i<16;i++){
      const [west,east,back,front]=zones[(marks-1+Math.floor(i/5))%zones.length];
      const x=T.MathUtils.lerp(west,east,Math.random()),z=T.MathUtils.lerp(back,front,Math.random());
      if(Math.abs(x)<width*.5+radius+.43||Math.hypot(x+4.6,z+4.80)<radius+.76)continue;
      if(occupied.some(p=>Math.hypot(x-p.x,z-p.z)<radius+p.radius+.13))continue;
      const toy=makeProp(kind,pick(bright),scale);
      toy.position.set(x,-.029,z);
      toy.rotation.y=Math.random()*Math.PI*2;
      toys.add(toy);
      occupied.push({x,z,radius});
      bag.splice(index,1);
      return;
    }
  }
  function lineBetween(parent,start,end,radius,color){
    const line=new T.Mesh(new T.CylinderGeometry(radius,radius,start.distanceTo(end),7),
      new T.MeshStandardMaterial({color,roughness:.87}));
    line.position.copy(start).lerp(end,.5);
    line.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.clone().sub(start).normalize());
    parent.add(line);
  }
  function addSwing(){
    const branch=new T.Vector3(-5.36,1.78,-4.77);
    const tie=new T.Vector3(-4.59,2.30,-4.77);
    const limb=new T.Vector3(-4.97,2.30,-4.77);
    lineBetween(features,branch,limb,.092,0x74604b);
    lineBetween(features,limb,new T.Vector3(-4.15,2.30,-4.77),.074,0x74604b);
    swing=new T.Group();swing.position.copy(tie);features.add(swing);
    for(const x of [-.29,.29])lineBetween(swing,new T.Vector3(x,0,0),new T.Vector3(x,-1.86,0),.012,0xded5ba);
    const seat=new T.Mesh(new T.BoxGeometry(.68,.047,.30),new T.MeshStandardMaterial({color:0x947252,roughness:.88}));
    seat.position.y=-1.86;swing.add(seat);
  }
  function tieBalloons(){
    const count=3+Math.floor(Math.random()*2),offset=Math.random()*.3;
    for(let i=0;i<count;i++){
      const tied=new T.Group();tied.position.set(-6.69,1.18,2.32);features.add(tied);
      const a=i/count*Math.PI*2+offset,y=.67+.20*i;
      const balloon=new T.Mesh(new T.SphereGeometry(1,14,10),new T.MeshPhysicalMaterial({
        color:bright[(marks+i+1)%bright.length],roughness:.29,clearcoat:.50}));
      balloon.scale.set(.15,.182,.15);
      balloon.position.set(.27*Math.cos(a),y,.25*Math.sin(a));
      tied.add(balloon);
      lineBetween(tied,new T.Vector3(),balloon.position.clone().add(new T.Vector3(0,-.169,0)),.005,0xe8e0c7);
      balloons.push(tied);
    }
  }
  function addChalk(){
    const sidewalk=Math.random()<.57;
    ink.save();
    ink.beginPath();
    ink.rect(560,0,400,1095); // driveway reaches as far as the house
    ink.rect(0,999,1520,100); // public sidewalk
    ink.clip();
    ink.translate(sidewalk?60+Math.random()*1400:598+Math.random()*323,sidewalk?1025+Math.random()*42:70+Math.random()*965);
    ink.rotate((Math.random()-.5)*.68);
    ink.scale(.57+Math.random()*.75,.57+Math.random()*.75);
    ink.lineCap='round';ink.lineJoin='round';
    function line(points,color=pick(bright)){
      ink.strokeStyle='#'+color.toString(16).padStart(6,'0');
      ink.beginPath();
      points.forEach(([x,y],i)=>{
        const jitter=()=>Math.random()*2-1;
        if(i)ink.lineTo(x+jitter(),y+jitter());
        else ink.moveTo(x+jitter(),y+jitter());
      });
      ink.globalAlpha=.74;
      ink.lineWidth=3.4;
      ink.stroke();
      ink.globalAlpha=.30;
      ink.lineWidth=6.2;
      ink.stroke();
    }
    const curve=(steps,point)=>Array.from({length:steps+1},(_,i)=>point(i/steps));
    const design=Math.floor(Math.random()*5);
    if(design===0){
      line(curve(10,u=>{const a=u*2*Math.PI-Math.PI/2,r=Math.round(u*10)%2?12:30;return [r*Math.cos(a),r*Math.sin(a)];}));
    }else if(design===1){
      bright.slice(0,4).forEach((color,i)=>line(curve(20,u=>[(35-5*i)*Math.cos(u*Math.PI),-(35-5*i)*Math.sin(u*Math.PI)]),color));
    }else if(design===2){
      line(curve(32,u=>{const a=u*2*Math.PI,r=19+7*Math.cos(5*a);return [r*Math.cos(a),r*Math.sin(a)];}));
      line([[1,22],[1,38],[-8,30]],0x8cc9b6);
    }else if(design===3){
      for(let i=0;i<4;i++){
        const x=(i%2)*21-17,y=Math.floor(i/2)*27-21;
        line([[x,y],[x+21,y],[x+21,y+27],[x,y+27],[x,y]]);
      }
    }else{
      line(curve(23,u=>[65*u-33,Math.sin(u*11.2)*10+u*19-10]));
      line([[29,8],[37,12],[31,21]]);
    }
    ink.restore();
    texture.needsUpdate=true;
  }
  return {group,
    add(width){
      marks++;
      addChalk();
      if(toys.children.length<42)addToy(width);
      if(marks===2)tieBalloons();
      if(marks===4)addSwing();
    },
    update(time,still){
      const t=time*.001;
      if(swing)swing.rotation.x=still?0:.19*Math.sin(t*1.65);
      balloons.forEach((balloon,i)=>{
        balloon.rotation.z=still?0:.094*Math.sin(t*1.20+i*.58);
        balloon.rotation.x=still?0:.068*Math.sin(t*.92+i*.71);
      });
    },
    reset(){
      marks=0;occupied=[];smallBag=[];largeBag=[];
      toys.clear();
      features.traverse(object=>{if(object.isMesh){object.geometry.dispose();object.material.dispose();}});
      features.clear();swing=null;balloons=[];
      ink.clearRect(0,0,canvas.width,canvas.height);
      texture.needsUpdate=true;
    }
  };
}
