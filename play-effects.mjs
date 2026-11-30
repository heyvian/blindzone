import * as T from 'three';

const pick=list=>list[Math.floor(Math.random()*list.length)];
const bright=[0xf1c451,0xe58a8b,0x8cc9b6,0x85add9,0xba9ac4];

export function makePlacementEffects(root,soundButton) {
  const group=new T.Group();
  root.add(group);
  const ring=new T.RingGeometry(.90,1,40).rotateX(-Math.PI/2);
  const dot=new T.IcosahedronGeometry(.026,0);
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  let pulses=[],audio,muted=false;

  function unlockAudio(){
    if(muted)return;
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio)return;
    try{
      audio??=new Audio();
      if(audio.state!=='running')audio.resume().catch(()=>{});
    }catch{}
  }
  document.addEventListener('pointerdown',unlockAudio,{passive:true});
  document.addEventListener('keydown',unlockAudio);
  soundButton.onclick=()=>{
    muted=!muted;
    if(!muted)unlockAudio();
    soundButton.textContent=muted?'Sound off':'Sound on';
    soundButton.setAttribute('aria-pressed',String(!muted));
  };

  function chime(combo){
    if(muted||audio?.state!=='running')return;
    const tones=combo?[523.25,659.25,783.99]:[440,659.25];
    const now=audio.currentTime;
    tones.forEach((pitch,index)=>{
      const start=now+index*.047,osc=audio.createOscillator(),volume=audio.createGain();
      osc.type='sine';
      osc.frequency.setValueAtTime(pitch,start);
      volume.gain.setValueAtTime(.0001,start);
      volume.gain.exponentialRampToValueAtTime(index===0?.075:.047,start+.014);
      volume.gain.exponentialRampToValueAtTime(.0001,start+.16);
      osc.connect(volume);volume.connect(audio.destination);
      osc.start(start);osc.stop(start+.17);
    });
  }

  function place(target,combo){
    chime(combo);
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

export function makeYardDressing(){
  const group=new T.Group(),toys=new T.Group(),canvas=document.createElement('canvas');
  canvas.width=1408;canvas.height=576;
  const ink=canvas.getContext('2d'),texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  const chalk=new T.Mesh(new T.PlaneGeometry(12,4.8).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
  chalk.position.set(0,-.007,1.95);
  chalk.renderOrder=1;
  group.add(chalk,toys);

  const colors=bright.map(color=>new T.MeshStandardMaterial({color,roughness:.68}));
  const dark=new T.MeshStandardMaterial({color:0x36433e,roughness:.9});
  const toyBox=new T.BoxGeometry(1,1,1);
  const toyBall=new T.SphereGeometry(1,16,10);
  const wheel=new T.CylinderGeometry(1,1,1,13).rotateZ(Math.PI/2);
  let marks=0;
  function shape(toy,geometry,mat,x,y,z,w,h,d){
    const mesh=new T.Mesh(geometry,mat);
    mesh.position.set(x,y,z);mesh.scale.set(w,h,d);
    toy.add(mesh);
    return mesh;
  }
  function addToy(width){
    const toy=new T.Group(),sign=Math.random()<.5?-1:1,mat=pick(colors);
    toy.position.set(sign*(Math.max(2.02,width*.5+.36)+Math.random()*.97),0,-.16+Math.random()*3.04);
    toy.rotation.y=Math.random()*Math.PI*2;
    switch(Math.floor(Math.random()*4)){
      case 0:
        shape(toy,toyBox,mat,0,.065,0,.15,.083,.23);
        shape(toy,toyBox,pick(colors),0,.123,-.021,.108,.049,.098);
        for(const x of [-.084,.084])for(const z of [-.072,.072])shape(toy,wheel,dark,x,.041,z,.027,.041,.041);
        break;
      case 1:
        for(let i=0;i<3;i++){
          shape(toy,toyBox,pick(colors),.11*i-.13,.05,.022*i,.096,.092,.095).rotation.y=i*.19;
        }
        break;
      case 2:
        shape(toy,toyBox,mat,0,.046,0,.17,.044,.51);
        shape(toy,toyBox,mat,0,.085,.22,.048,.08,.052);
        for(const z of [-.199,.195])shape(toy,wheel,dark,0,.034,z,.11,.034,.034);
        break;
      default:
        shape(toy,toyBall,mat,0,.112,0,.112,.112,.112);
        shape(toy,toyBall,pick(colors),0,.115,0,.113,.044,.113);
    }
    toys.add(toy);
  }
  function addChalk(){
    const sidewalk=Math.random()<.57;
    ink.save();
    ink.beginPath();
    ink.rect(480,0,448,576); // driveway
    ink.rect(0,394,1408,140); // public sidewalk
    ink.clip();
    ink.translate(sidewalk?75+Math.random()*1258:522+Math.random()*364,sidewalk?432+Math.random()*65:115+Math.random()*398);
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
      if(marks%2===1 && toys.children.length<24)addToy(width);
    },
    reset(){
      marks=0;
      toys.clear();
      ink.clearRect(0,0,canvas.width,canvas.height);
      texture.needsUpdate=true;
    }
  };
}
