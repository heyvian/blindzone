import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {fasciaArt,grilles} from './vehicle-art.mjs';

// Build each vehicle around its length, wheelbase, width and height, with
// model-specific body and trim details. Capture hood faces while meshing
// them so the real rendered hood is also the input to the sightline.
// Each pair locates the lower and upper end of a window pillar, measured as
// a fraction of the body length from the bumper. A is relative to the cowl.
// The intervening panes define the greenhouse, including the pickup backlight
// and the Camry's separate trunk. Belt values shape the lower window reveal.
const profiles={
  '2016 Cadillac Escalade': {color:0x2d3238,a:.105,b:[.56,.56],c:[.75,.755],d:[.985,.944],belt:[0,.005,.014,.02],roof:.87,round:.11,hip:.034,arch:.021,spokes:7,split:.14},
  '2023 Chevrolet Suburban':{color:0x43655c,a:.138,b:[.527,.54],c:[.718,.729],d:[.986,.942],belt:[0,.007,.030,.055],roof:.89,round:.14,hip:.055,arch:.026,spokes:6,split:.22},
  '2019 Ford F-150 SuperCrew':{color:0xa34236,a:.113,b:[.482,.479],c:null,d:[.672,.657],belt:[0,-.060,.010,.012],roof:.89,round:.095,hip:.056,arch:.020,spokes:6,split:.08},
  'Lifted Ford Super Duty':{color:0x26303a,a:.097,b:[.493,.486],c:null,d:[.671,.660],belt:[0,-.028,.009,.008],roof:.93,round:.066,hip:.041,arch:.045,spokes:8,split:.065,tread:true},
  '2019 Ford Explorer':{color:0x496783,a:.145,b:[.565,.584],c:[.755,.744],d:[.989,.904],belt:[0,.010,.039,.092],roof:.84,round:.17,hip:.047,arch:.041,spokes:5,split:.22},
  '2016 Jeep Renegade':{color:0xc54933,a:.102,b:[.571,.578],c:[.795,.769],d:[.975,.922],belt:[0,.016,.026,.055],roof:.89,round:.16,hip:.052,arch:.070,spokes:5,split:.04},
  '2019 GMC Terrain':{color:0x527485,a:.146,b:[.535,.563],c:[.733,.726],d:[.977,.880],belt:[0,.002,.027,.127],roof:.82,round:.17,hip:.053,arch:.038,spokes:6,split:.18},
  '2019 Honda Odyssey':{color:0x607e9a,a:.173,b:[.527,.553],c:[.741,.73],d:[.974,.905],belt:[0,.010,-.085,-.046],roof:.86,round:.23,hip:.059,arch:.014,spokes:5,split:.27},
  '2014 Toyota Camry':{color:0x829094,a:.162,b:[.564,.568],c:null,d:[.820,.712],belt:[0,.005,.035,.045],roof:.80,round:.18,hip:.035,arch:.015,spokes:5,split:.16},
  '2019 Subaru Forester':{color:0x588394,a:.135,b:[.555,.566],c:[.762,.763],d:[.984,.912],belt:[0,-.007,.012,.072],roof:.86,round:.17,hip:.058,arch:.044,spokes:5,split:.23},
  '2019 Hyundai Tucson':{color:0x9a4852,a:.143,b:[.545,.56],c:[.756,.745],d:[.973,.861],belt:[0,.009,.049,.138],roof:.81,round:.20,hip:.061,arch:.039,spokes:5,split:.26},
  '2019 Honda CR-V':{color:0x597483,a:.149,b:[.532,.562],c:[.736,.70],d:[.980,.866],belt:[0,.01,.056,.15],roof:.82,round:.21,hip:.066,arch:.048,spokes:5,split:.19}
};
// Plan-view width at the nose, front arch, front doors, rear arch and tail.
// The second row sets the crown and tumblehome of the roof at A/B/C/D.
const outlines={
  shield:[[.976,1,.996,1,.975],[.99,1,1,.988]],
  chevrolet:[[.95,1,.984,1,.969],[.97,1,1,.985]],
  ford:[[.978,1,.993,1,.985],[.96,1,1,.98]],
  mesh:[[.916,1,.97,1,.927],[.94,1,.986,.91]],
  slots:[[.946,1,.98,1,.95],[.98,1,1,.974]],
  gmc:[[.906,1,.977,1,.918],[.94,1,.98,.88]],
  hondaVan:[[.841,.999,.985,1,.914],[.89,.995,1,.956]],
  honda:[[.872,1,.96,1,.89],[.91,1,.955,.865]],
  camry:[[.877,1,.974,.996,.934],[.91,1,.954,.875]],
  hex:[[.911,1,.984,1,.93],[.945,1,.994,.941]],
  cascade:[[.865,1,.96,1,.877],[.911,1,.948,.854]]
};
const vec=(x,y,z)=>new T.Vector3(x,y,z);
const mix=T.MathUtils.lerp;
const clamp=T.MathUtils.clamp;
const surface=(color,roughness,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide});
const plastic=surface(0x262d33,.66);
const seam=surface(0x263037,.63);
const tires=surface(0x24282b,.86);
const treadRubber=surface(0x343940,.91);
const wheelDark=surface(0x383e45,.41,.56);
const wheelFace=surface(0xc0c6ca,.23,.78);
const rotor=surface(0x767e82,.46,.57);
const chrome=surface(0xd4d9dc,.17,.84);
const red=surface(0xb32636,.18,.18);
red.emissive.setHex(0xd71b0e);
red.emissiveIntensity=0;
const daylight=surface(0xe2f1f1,.20,.36);
const amber=surface(0xbf7a32,.25,.22);
const clearGlass=new T.MeshPhysicalMaterial({color:0x9ab6bc,roughness:.13,metalness:.13,
  transparent:true,opacity:.36,depthWrite:false,side:T.DoubleSide});
const privacyGlass=surface(0x293b49,.16,.38);
const mirror=surface(0xb0c2cd,.1,.9);
const frameSteel=surface(0x30353c,.64,.22);
const suspensionSteel=surface(0x7a848d,.46,.57);
const dampers=surface(0x657d91,.38,.45);

function grid(parent,mat,cols,rows,at,triangles) {
  const xyz=[],uv=[],idx=[],points=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const p=at(i/cols,j/rows);xyz.push(p.x,p.y,p.z);uv.push(i/cols,j/rows);points.push(p);
  }
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const a=j*(cols+1)+i,b=a+1,d=a+cols+1,e=d+1;idx.push(a,b,e,a,e,d);
    if(triangles)triangles.push([points[a],points[b],points[e]],[points[a],points[e],points[d]]);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();
  const mesh=new T.Mesh(g,mat);parent.add(mesh);return mesh;
}
function tube(parent,points,mat,r=.01) {
  const curve=new T.CatmullRomCurve3(points);
  parent.add(new T.Mesh(new T.TubeGeometry(curve,Math.max(4,points.length*2),r,6,false),mat));
}
function oval(parent,mat,x,y,z,rx,ry,rz) {
  const m=new T.Mesh(new T.SphereGeometry(1,20,10),mat);
  m.position.set(x,y,z);m.scale.set(rx,ry,rz);parent.add(m);return m;
}
function block(parent,mat,x,y,z,w,h,d){
  const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat);
  mesh.position.set(x,y,z);parent.add(mesh);return mesh;
}
function rod(parent,mat,a,b,radius){
  const axis=b.clone().sub(a);
  const mesh=new T.Mesh(new T.CylinderGeometry(radius,radius,axis.length(),10),mat);
  mesh.position.copy(a).lerp(b,.5);
  mesh.quaternion.setFromUnitVectors(vec(0,1,0),axis.normalize());
  parent.add(mesh);
}
function patch(parent,mat,a,b,c,d) {
  grid(parent,mat,3,2,(u,v)=>a.clone().lerp(b,u).lerp(d.clone().lerp(c,u),v));
}
function samples(count,fn){return Array.from({length:count+1},(_,i)=>fn(i/count));}
function curve(keys,x){
  for(let i=1;i<keys.length;i++)if(x<=keys[i][0]){
    const [a,b]=keys.slice(i-1,i+1);return mix(a[1],b[1],clamp((x-a[0])/(b[0]-a[0]||1),0,1));
  }
  return keys.at(-1)[1];
}

function tireLugs(parent,s,x,y,z,R,half){
  const vertices=[];
  function quad(a,b,c,d){
    if(s>0)vertices.push(...a,...d,...b,...b,...d,...c);
    else vertices.push(...a,...b,...d,...b,...c,...d);
  }
  const point=(offset,angle,r)=>[x+s*half*offset,y+r*Math.cos(angle),z+r*Math.sin(angle)];
  for(let i=0;i<38;i++)for(const lane of [-1,0,1]){
    const center=lane*.53,angle=2*Math.PI*(i+Math.abs(lane)*.30)/38;
    const a=(t,r)=>point(center-.22,angle+t-.018*lane,r),b=(t,r)=>point(center+.22,angle+t+.018*lane,r);
    for(const [start,end] of [[-.053,0],[0,.053]]){
      quad(a(start,R),b(start,R),b(end,R),a(end,R));
      quad(a(start,R*.964),a(start,R),a(end,R),a(end,R*.964));
      quad(b(start,R),b(start,R*.964),b(end,R*.964),b(end,R));
    }
    quad(a(-.053,R),a(-.053,R*.964),b(-.053,R*.964),b(-.053,R));
    quad(b(.053,R),b(.053,R*.964),a(.053,R*.964),a(.053,R));
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.computeVertexNormals();
  parent.add(new T.Mesh(geometry,treadRubber));
}

function wheel(parent,s,x,y,z,R,design){
  const half=R*(design.tread?.37:.30),surfaceR=R*(design.tread?.974:1);
  function radial(a,r,offset){return vec(x+s*offset,y+r*Math.cos(a),z+r*Math.sin(a));}
  // A broad, nearly cylindrical tread and a rounded shoulder meet a recessed rim.
  const contour=[[-1,.60],[-1,.83],[-.92,.945],[-.72,.992],[-.53,1],[.53,1],[.72,.992],[.92,.945],[1,.83],[.97,.65]];
  for(let i=1;i<contour.length;i++){
    const [a,b]=contour.slice(i-1,i+1);
    grid(parent,tires,64,1,(u,v)=>radial(u*2*Math.PI,surfaceR*mix(a[1],b[1],v),half*mix(a[0],b[0],v)));
  }
  if(design.tread)tireLugs(parent,s,x,y,z,R,half);
  const rim=design.tread?.55:design.spokes===7?.73:.68;
  for(const [inner,outer,offset,mat] of [[0,rim,.49,wheelDark],[.15,.49,.68,rotor],[rim-.032,rim,.99,chrome],[0,.18,1.03,wheelFace],[0,.075,1.04,wheelDark]]){
    grid(parent,mat,48,1,(u,v)=>radial(u*2*Math.PI,R*mix(inner,outer,v),half*offset));
  }
  for(let i=0;i<design.spokes;i++){
    const a=i*Math.PI*2/design.spokes;
    for(const t of [-1,1]){
      grid(parent,wheelFace,3,5,(u,v)=>{
        const r=mix(.14,rim-.018,v);
        const angle=a+v*.08+t*(design.split*v*v+.032)+(u-.5)*mix(.24,.085,v);
        return radial(angle,r*R,half*(.98+.12*Math.sin(v*Math.PI)-.07*Math.abs(2*u-1)));
      });
    }
    oval(parent,chrome,x+s*half*1.06,y+R*.101*Math.cos(a),z+R*.101*Math.sin(a),.006,.009,.009);
  }
}

function liftedChassis(parent,axles,L,R,sill,track){
  const frameY=sill-.08;
  const frameWidth=track*.59;
  for(const side of [-1,1]){
    const x=side*frameWidth;
    block(parent,frameSteel,x,frameY,-L*.51,.10,.17,L*.87);
    block(parent,frameSteel,x*.91,frameY-.045,-L*.51,.16,.10,L*.73);
  }
  for(const distance of [axles[0]-.42,(axles[0]+axles[1])/2,axles[1]+.36])
    block(parent,frameSteel,0,frameY-.04,-distance,frameWidth*2.18,.09,.14);
  for(const [index,distance] of axles.entries()){
    const z=-distance,offset=index===0?-.14:0;
    rod(parent,frameSteel,vec(-track*.95,R,z),vec(track*.95,R,z),.056);
    oval(parent,frameSteel,offset,R-.015,z,.173,.149,.126);
    oval(parent,suspensionSteel,offset,R-.015,z+.089,.103,.115,.045);
    const driveZ=index===0?-L*.47:-L*.56;
    rod(parent,frameSteel,vec(offset,R,z),vec(0,frameY-.025,driveZ),.037);
    for(const side of [-1,1]){
      const x=side*track*.73;
      const springBottom=R+.035,springTop=sill+.19;
      rod(parent,suspensionSteel,vec(x,R,z-.09),vec(x*.86,springTop,z+.075),.025);
      rod(parent,dampers,vec(x,R+.085,z-.063),vec(x*.90,sill+.085,z+.039),.049);
      const coil=samples(46,t=>{
        const angle=2*Math.PI*5*t;
        return vec(x+Math.cos(angle)*.077,mix(springBottom,springTop,t),z+.075+Math.sin(angle)*.077);
      });
      tube(parent,coil,suspensionSteel,.014);
      rod(parent,frameSteel,vec(x,R-.044,z+.04),vec(x*.71,frameY-.025,z+(index===0?-.64:.59)),.045);
    }
  }
}

function batchOpaque(group) {
  group.updateMatrixWorld(true);
  const bins=new Map();
  for(const mesh of [...group.children]) {
    if(!mesh.isMesh||mesh.material.transparent)continue;
    const geom=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();
    geom.applyMatrix4(mesh.matrix);
    if(!bins.has(mesh.material))bins.set(mesh.material,[]);
    bins.get(mesh.material).push(geom);group.remove(mesh);mesh.geometry.dispose();
  }
  for(const [mat,geometries] of bins) {
    group.add(new T.Mesh(mergeGeometries(geometries),mat));
    for(const g of geometries)g.dispose();
  }
}

export function buildCoachwork(p,sizes,style,paint,hoodFaces,topEye=sizes.eyeHeight) {
  const g=new T.Group(),k=profiles[p.name],inch=.0254;
  g.userData.wheels=[];
  g.userData.brakeLamps=red;
  const W=p.width*inch/2,L=Math.max(p.length*inch,sizes.length+.85);
  const H=Math.max(p.height*inch,sizes.hoodRear+.24),R=p.tireDiameter*inch/2;
  // Keep the roof and glass constructible even with very long custom hoods.
  const hood=sizes.length, q=hood/L, axles=[p.frontAxle*inch,(p.frontAxle+p.wheelbase)*inch];
  const pickup=p.body==='pickup',sedan=p.body==='sedan',van=p.body==='van',lifted=style.lifted;
  const fender=R*(lifted?1.23:1.07)+.018, sill=R*(lifted?1.45:pickup?1.01:sedan?.55:van?.63:.83);
  const wheelTrack=W-R*(lifted?.19:.34)-.018;
  const tailH=pickup?sizes.hoodRear*.98:sedan?H*.64:sizes.hoodRear+k.belt[3];
  const B=Math.max(k.b[0],q+(1-q)*.25),C=k.c?Math.max(k.c[0],B+.07):null;
  const D=Math.max(k.d[0],(C??B)+.075),end=Math.min(.995,D);
  const beltKeys=[[0,sizes.hood],[q,sizes.hoodRear],[B,sizes.hoodRear+k.belt[1]],
    ...(C?[[C,sizes.hoodRear+k.belt[2]]]:[]),[end,sizes.hoodRear+k.belt[3]],[1,tailH]];
  // The Odyssey's sliding-door glass drops just behind the B pillar.
  if(van)beltKeys.splice(3,0,[B+.055,sizes.hoodRear+k.belt[2]]);
  const waist=d=>curve(beltKeys,d/L);
  const [plan,crown]=outlines[van?'hondaVan':style.grille];
  const taper=d=>curve([[0,plan[0]],[.10,mix(plan[0],plan[1],.86)],[axles[0]/L,plan[1]],[.50,plan[2]],[axles[1]/L,plan[3]],[.93,mix(plan[3],plan[4],.38)],[1,plan[4]]],d/L);
  const bend=(d,u)=>k.round*1.55*Math.pow(Math.abs(u),3.3)*(Math.max(0,1-d/(L*.105))-Math.max(0,1-(L-d)/(L*.095)));
  const topWidth=d=>d<=hood?mix(Math.min(W*.99,sizes.width*.5),W*.925*taper(hood),d/hood):W*.925*taper(d);
  const zAt=(d,u)=>-d-bend(d,u);
  const lower=d=>{
    const dx=Math.min(...axles.map(a=>Math.abs(a-d)));
    return dx<fender?Math.max(sill,R+Math.sqrt(Math.max(0,fender*fender-dx*dx))):sill;
  };
  const sideWidth=(d,t)=>{
    const z=d/L,door=clamp((d-axles[0])/R,0,1)*clamp((axles[1]-d)/R,0,1);
    const ridge=(pickup||style.grille==='shield'?.70:.57+.17*z);
    const sculpt=k.hip*door*(.50*Math.exp(-((t-ridge)**2)/.007)-.43*Math.exp(-((t-.29-.12*z)**2)/.017));
    return W*taper(d)*curve([[0,.933],[.12,.976],[.48,.997],[.73,1],[.86,.988],[1,.946]],t)+sculpt;
  };
  function sideAt(d,t,s,offset=0){
    const bot=lower(d),top=Math.max(bot+.018,waist(d)-.026);
    const x=t>.86?mix(sideWidth(d,.86),topWidth(d),(t-.86)/.14):sideWidth(d,t);
    return vec(s*(x+offset),mix(bot,top,t),zAt(d,1));
  }
  paint.color.set(k.color);
  // Split at the axle endpoints so the wheel openings have vertical returns.
  const stations=[0,L,hood,...samples(75,u=>u*L)];
  for(const a of axles){
    for(const sign of [-1,1])stations.push(a+sign*(fender+.001));
    stations.push(...samples(32,u=>a+fender*Math.cos(u*Math.PI)));
  }
  const ds=[...new Set(stations.filter(d=>d>=0&&d<=L))].sort((a,b)=>a-b);
  const yRows=[0,.06,.12,.20,.28,.36,.44,.52,.60,.68,.73,.78,.82,.86,.91,.96,1];
  for(const s of [-1,1]){
    grid(g,paint,ds.length-1,yRows.length-1,(u,v)=>sideAt(ds[Math.round(u*(ds.length-1))],yRows[Math.round(v*(yRows.length-1))],s));
    for(const a of axles) {
      const arc=samples(32,u=>a+fender*Math.cos(u*Math.PI));
      const lip=(u,v)=>{
        const d=arc[Math.round(u*32)],angle=u*Math.PI;
        return vec(s*(sideWidth(d,.14)+.005-v*.018),R+(fender+v*k.arch)*Math.sin(angle),-a-(fender+v*k.arch)*Math.cos(angle));
      };
      grid(g,k.arch>.029?plastic:paint,32,3,lip);
      grid(g,plastic,32,1,(u,v)=>{const p=lip(u,0);p.x-=s*v*.18;return p;});
      grid(g,plastic,32,2,(u,v)=>{
        const angle=Math.PI*u,r=fender*v,p=lip(u,0);
        return vec(p.x-s*.215,R+r*Math.sin(angle),-a-r*Math.cos(angle));
      });
      const steering=new T.Group(),roll=new T.Group();
      steering.position.set(s*wheelTrack,R,-a);
      steering.add(roll);g.add(steering);
      wheel(roll,s,0,0,0,R,k);
      batchOpaque(roll);
      g.userData.wheels.push({steering,roll,radius:R,front:a===axles[0]});
    }
    const lo=axles[0]+fender,hi=axles[1]-fender;
    if(hi>lo)grid(g,k.arch>.03||pickup?plastic:paint,18,2,(u,v)=>sideAt(mix(lo,hi,u),v*.13,s,.009));
  }
  const hoodAt=(u,t)=>{
    const d=t*hood,x=u*topWidth(d);
    // Broad stamped hood, with a shallow valley between each shoulder and the crown.
    const channel=.73-.16*t;
    const depression=.026*Math.pow(Math.abs(u),7)+.019*Math.exp(-Math.pow((Math.abs(u)-channel)/.058,2)) * Math.sin(Math.PI*t);
    return vec(x,waist(d)-depression,zAt(d,u));
  };
  grid(g,paint,20,10,(u,t)=>hoodAt(2*u-1,t),hoodFaces);
  g.userData.hoodPoint=hoodAt;
  for(const s of [-1,1])tube(g,samples(15,t=>hoodAt(s*.965,t)),seam,.004);
  function face(front,u,t,offset=0){
    const d=front?0:L,wall=sideAt(d,t,1),wid=wall.x;
    const top=front?hoodAt(u,0).y:waist(L)-.026*Math.pow(Math.abs(u),7);
    const roll=(.043*Math.sin(Math.PI*t*2.2)-.028*(1-t)**3)*(1-Math.abs(u)**4);
    return vec(u*wid,mix(sill,top,t),zAt(d,u)+(front?1:-1)*(roll+offset));
  }
  for(const front of [true,false]){
    grid(g,paint,38,18,(u,t)=>face(front,u*2-1,t));
    grid(g,plastic,30,2,(u,t)=>face(front,u*2-1,.008+t*.087,.003));
    grid(g,fasciaArt(style.grille,style.tail,!front),38,18,(u,t)=>face(front,(front?1:-1)*(u*2-1),t,.0045));
    tube(g,samples(38,u=>face(front,(2*u-1)*.963,.112,.007)),plastic,.015);
  }
  if(lifted){
    liftedChassis(g,axles,L,R,sill,wheelTrack);
    const pipe=vec(W*.80,sill-.20,-L+.35),tip=vec(W*1.02,sill-.16,-L-.011);
    const direction=tip.clone().sub(pipe).normalize();
    rod(g,chrome,pipe,tip,.063);
    rod(g,plastic,tip,tip.clone().addScaledVector(direction,.005),.048);
    g.userData.exhaust={tip,direction};
    block(g,frameSteel,0,sill+.035,-.071,W*1.76,.133,.24);
    block(g,chrome,0,sill+.086,.038,W*1.65,.031,.042);
    for(const s of [-1,1]){
      block(g,plastic,s*W*.88,sill+.032,-.137,.217,.166,.255);
      tube(g,[vec(s*.25,sill-.045,.024),vec(s*.25,sill-.103,.075),vec(s*.15,sill-.112,.076),
        vec(s*.143,sill-.052,.027)],frameSteel,.018);
    }
  }
  const grille=grilles[style.grille];
  if(grille){
    const [a,b,hi,lo,bars]=grille;
    for(let i=1;i<=bars;i++){
      const t=i/(bars+1),span=mix(b,a,t)-.035,y=mix(lo,hi,t);
      const depth=style.grille==='ford'?.024:style.grille==='shield'?.017:.009;
      // Leave the central medallion protruding between the two grille wings.
      for(const s of [-1,1]){
        grid(g,chrome,16,4,(u,v)=>{
          const x=s*mix(.102,span,u);
          return face(true,x,y+.024*u*u+depth*(v-.5),.009+.009*Math.sin(Math.PI*v));
        });
      }
    }
  }
  for(const s of [-1,1]){
    const lightPath=(points,mat,r)=>tube(g,points.map(([x,y])=>face(true,s*x,y,.012)),mat,r);
    if(lifted){
      lightPath([[.746,.931],[.921,.922],[.935,.565],[.783,.519],[.757,.579]],daylight,.015);
      for(const y of [.663,.800]){
        const p=face(true,s*.834,y,.014);
        oval(g,chrome,p.x,p.y,p.z,.065,.037,.017);
      }
    }else if(style.lamps==='vertical'){
      lightPath([[.858,.943],[.890,.82],[.882,.56],[.852,.34]],daylight,.013);
      for(let j=0;j<4;j++){
        const p=face(true,s*.806,.864-j*.066,.010);
        oval(g,chrome,p.x,p.y,p.z,.034,.016,.011);
      }
    }else if(style.lamps==='bracket'||style.lamps==='hook'){
      lightPath([[.73,.918],[.927,.913],[.935,.604],[.85,.586]],daylight,.009);
    }else if(style.lamps==='split'){
      lightPath([[.62,.918],[.83,.930],[.945,.934]],daylight,.013);
      lightPath([[.828,.68],[.913,.698]],chrome,.017);
    }else if(style.lamps!=='round'){
      lightPath([[.59,.828],[.764,.867],[.944,.938]],chrome,.009);
    }
    if(style.lamps!=='round')lightPath([[.944,.822],[.945,.872]],amber,.007);
  }
  function windowBottom(d,s){return vec(s*topWidth(d),waist(d)-.025,zAt(d,1));}
  const A=q;
  const noseDrop=sedan||van?.09:style.grille==='slots'?.033:.059;
  const eyeBand=clamp((topEye-sizes.hoodRear)/(H-noseDrop-.038-sizes.hoodRear),.15,1);
  const availableRun=sizes.setback-hood;
  // The raked glass needs space in front of the highest seated eye.
  const rake=availableRun>.15?Math.min(k.a,Math.max(.026,(availableRun-.14)/(L*eyeBand))):k.a;
  const Ar=Math.min(B-.025,q+rake);
  const Br=Math.max(Ar+.025,k.b[1]),Cr=C?Math.max(Br+.055,k.c[1]):null;
  const Dr=Math.min(end-.009,Math.max((Cr??Br)+.035,k.d[1]));
  const endDrop=sedan?.136:van?.099:pickup?.026:style.grille==='cascade'||style.tail==='pillar'?.105:.054;
  const top=d=>curve([[Ar,H-noseDrop],[mix(Ar,Br,.45),H-noseDrop*.27],[Br,H],
    [Cr??(Br+Dr)/2,H-endDrop*.14],[Dr,H-endDrop]],d/L);
  const upper=(d,s)=>vec(s*W*k.roof*curve([[Ar,crown[0]],[Br,crown[1]],[Cr??(Br+Dr)/2,crown[2]],[Dr,crown[3]]],d/L),top(d)-.038,-d);
  const corners=[[A,Ar],[B,Br],...(C?[[C,Cr]]:[]),[end,Dr]];
  function pane(s,base,cap){
    return [windowBottom(base[0]*L,s),windowBottom(base[1]*L,s),upper(cap[1]*L,s),upper(cap[0]*L,s)];
  }
  for(const s of [-1,1]) {
    for(let j=0;j<corners.length-1;j++){
      const [a,ar]=corners[j],[b,br]=corners[j+1];
      // Lower edge follows the sculpted shoulder over the sliding door.
      const skin=(u,v)=>windowBottom(mix(a,b,u)*L,s).lerp(upper(mix(ar,br,u)*L,s),v);
      grid(g,j===0?clearGlass:privacyGlass,20,5,skin);
      tube(g,samples(18,u=>skin(u,0)),chrome,.009);
      tube(g,samples(12,u=>skin(u,1)),seam,.011);
      if(j<2){
        const dd=(b-.027)*L;
        const h=sideAt(dd,.84,s,.008);
        oval(g,pickup?plastic:chrome,h.x,h.y,h.z,.021,.017,.081);
      }
      if(j===0 && (van||style.grille==='hex'||style.tail==='pillar')){
        const foot=skin(.13,.025),tip=skin(.03,.74);
        tube(g,[foot,tip],plastic,.013);
      }
      if(j===corners.length-2 && (style.grille==='gmc'||style.grille==='cascade'||style.tail==='pillar')){
        const glassTip=[skin(.55,.02),skin(.995,.02),skin(.995,.37),skin(.91,.43)];
        glassTip.forEach(pt=>pt.x+=s*.006);
        patch(g,paint,...glassTip);tube(g,[glassTip[0],glassTip[3]],chrome,.007);
      }
    }
    for(let i=0;i<corners.length;i++){
      const [base,cap]=corners[i],last=i===corners.length-1;
      const wb=(last?(sedan?.175:.110):i===0?.048:.061)/L;
      const pts=pane(s,[i===0?base:base-wb,last?base:base+wb],[i===0?cap:cap-wb,last?cap:cap+wb]);
      for(const pt of pts)pt.x+=s*.013;
      patch(g,last||!i?paint:plastic,...pts);
      if(i<corners.length-1){
        const d=base*L;
        tube(g,[sideAt(d,1,s,.004),sideAt(d+.046,.81,s,.004),sideAt(d+.07,.45,s,.004),sideAt(d+.042,.10,s,.004)],seam,.005);
      }
    }
    // Continuous shoulder reflection, sweeping towards the tail on crossovers.
    const flank=samples(34,u=>sideAt(mix(axles[0]+fender*.66,L*.96,u),.81+.04*Math.cos(u*4),s,.002));
    tube(g,flank,paint,k.hip*.19);
    const mount=windowBottom((A+.047)*L,s);
    if(lifted){
      const x=s*(W+.234),y=mount.y+.167,z=mount.z-.058;
      for(const height of [-.051,.065])
        rod(g,plastic,mount.clone().add(vec(0,.076+height,0)),vec(x,y+height,z),.024);
      block(g,plastic,x,y,z,.219,.294,.120);
      block(g,mirror,x,y+.040,z-.063,.192,.173,.014);
      oval(g,mirror,x,y-.098,z-.067,.090,.041,.014);
      block(g,amber,x+s*.104,y+.034,z+.033,.020,.066,.057);
    }else{
      tube(g,[mount,vec(s*(W+.047),mount.y+.085,mount.z-.045)],plastic,.026);
      const mirrorAt=(u,t)=>{
        const angle=u*2*Math.PI,e=Math.max(.12,Math.sin(t*Math.PI)**.34);
        return vec(s*(W+.083)+.112*e*Math.sign(Math.cos(angle))*Math.abs(Math.cos(angle))**.63,
          mount.y+.098+.077*(2*t-1),mount.z-.047+.085*e*Math.sin(angle));
      };
      grid(g,paint,24,8,mirrorAt);
      oval(g,mirror,s*(W+.083),mount.y+.10,mount.z-.123,.091,.055,.013);
    }
    if(van)tube(g,[sideAt(L*.72,.83,s,.007),sideAt(L*.79,.84,s,.007),sideAt(L*.91,.84,s,.007)],seam,.010);
    if(style.grille==='shield'||style.grille==='chevrolet'||pickup){
      const run=samples(18,u=>sideAt(mix(axles[0]+fender+.018,axles[1]-fender-.018,u),.12,s,.025));
      tube(g,run,plastic,.035);
      tube(g,run.map(pt=>pt.clone().add(vec(s*.027,.011,0))),chrome,.009);
    }
    // The lens wraps onto the fender following the front corner radius.
    const lampTop=style.lamps==='vertical'?.94:.975;
    const start=face(true,s*.963,lampTop,.006);
    const last=sideAt(style.lamps==='round'?.19:style.lamps==='vertical'?.30:.45,.97,s,.005);
    const endLight=last.clone().add(vec(s*.005,-.026,.024));
    const low=face(true,s*.968,style.lamps==='vertical'?.53:.78,.006);
    if(style.lamps!=='round'){
      patch(g,wheelDark,start,last,endLight,low);
      tube(g,[start,last],chrome,.009);
    }
    const lampLength=style.tail==='blade'?.13:style.tail==='truck'?.22:.38;
    grid(g,red,16,4,(u,t)=>{
      const d=L-lampLength*u;
      const low=style.tail==='blade'?.35+.35*u:.68+.17*u;
      return sideAt(d,mix(low,.946-.025*u,t),s,.008);
    });
  }
  function across(base,cap,u,t) {
    const s=2*u-1, d=mix(base,cap,t)*L;
    const lo=windowBottom(base*L,1),hi=upper(cap*L,1);
    return vec(s*mix(lo.x,hi.x,t),mix(waist(base*L),hi.y,t)+.019*(1-s*s),
      mix(zAt(base*L,s),-cap*L,t)+(cap>base?1:-1)*.039*(1-s*s)*Math.sin(Math.PI*t));
  }
  g.userData.windshieldPoint=(u,t)=>across(A,Ar,u,t);
  g.userData.windshield=grid(g,clearGlass,18,8,g.userData.windshieldPoint);
  g.userData.mirrorAnchor=across(A,Ar,.5,.87);
  grid(g,paint,28,12,(u,t)=>across(end,Dr,u,t));
  const backGlass=(u,t)=>{
    const z=.032+.91*t, margin=(sedan?.091:pickup?.05:.065)+.014*Math.abs(2*t-1)**5;
    const pt=across(end,Dr,mix(margin,1-margin,u),z);
    pt.z-=.008;return pt;
  };
  grid(g,privacyGlass,24,10,backGlass);
  if(!pickup&&!sedan)tube(g,samples(8,u=>backGlass(.35+u*.37,.058+.026*u)),plastic,.009);
  tube(g,samples(10,u=>across(end,Dr,.398+.204*u,.984)),red,.010);
  for(const [base,cap] of [[A,Ar],[end,Dr]]){
    for(const t of [0,1])tube(g,samples(16,u=>across(base,cap,u,t)),seam,.012);
    for(const u of [0,1])tube(g,samples(8,t=>across(base,cap,u,t)),paint,.027);
  }
  for(const start of [.05,.49])tube(g,samples(8,u=>across(A,Ar,start+.42*u,.091-.054*u)),plastic,.007);
  grid(g,paint,18,22,(u,t)=>{
    const d=mix(Ar,Dr,t)*L,s=u*2-1,p=upper(d,1);
    return vec(p.x*s,p.y+.039*(1-Math.pow(Math.abs(s),5)),-d);
  });
  if(lifted){
    const markerDepth=(Ar+.035)*L;
    for(const x of [-.54,-.27,0,.27,.54])
      oval(g,amber,x,top(markerDepth)+.008,-markerDepth,.061,.021,.041);
  }
  if(style.rails)for(const s of [-1,1])tube(g,samples(18,t=>{
    const d=mix(Ar+.019,Dr-.016,t)*L;
    return vec(s*W*k.roof*.81,top(d)+.025*Math.min(1,t*12,(1-t)*12),-d);
  }),plastic,.019);
  if(pickup){
    const front=end*L+.045, floor=tailH-.41;
    const bed=(u,t)=>vec(W*.88*(2*u-1),floor,-mix(front,L-.065,t));
    grid(g,plastic,2,4,bed);
    for(let i=1;i<12;i++)tube(g,[bed(i/12,.02),bed(i/12,.98)],plastic,.014);
    for(const s of [-1,1]){
      grid(g,plastic,18,1,(u,t)=>{const d=mix(front,L,u);return vec(s*W*.89,mix(floor,waist(d),t),zAt(d,.95));});
      grid(g,plastic,18,2,(u,t)=>{const d=mix(front,L,u);return vec(s*mix(W*.89,topWidth(d),t),waist(d)-.012,zAt(d,mix(.95,1,t)));});
    }
    for(const d of [front,L-.075])grid(g,plastic,18,3,(u,t)=>{
      const x=2*u-1;return vec(x*W*.88,mix(floor,waist(d)-.023,t),zAt(d,x));
    });
    for(const s of [-1,1]){
      const d=front+.04;
      tube(g,[sideAt(d,.05,s,.005),sideAt(d,.46,s,.005),sideAt(d,.99,s,.005)],seam,.008);
    }
  } else {
    grid(g,paint,18,10,(u,t)=>{
      const d=mix(end*L,L,t),s=2*u-1;
      return vec(s*topWidth(d),waist(d)-.026*Math.pow(Math.abs(s),7),zAt(d,s));
    });
    if(!sedan){
      grid(g,paint,16,3,(u,t)=>{
        const a=across(end,Dr,u,1);
        return vec(a.x,a.y+.021+.018*Math.sin(Math.PI*t),a.z-t*.091);
      });
      if(style.tail==='blade'||style.tail==='pillar')for(const s of [-1,1]){
        const a=windowBottom(end*L,s),b=upper(Dr*L,s);
        tube(g,[a.clone().add(vec(s*.008,.02,-.034)),b.clone().add(vec(s*.008,-.025,-.034))],red,.028);
      }
    }
  }
  batchOpaque(g);
  const shadow=new T.Mesh(new T.PlaneGeometry(W*2.42,L*1.09),contactShadow());
  shadow.rotation.x=-Math.PI/2;shadow.position.set(0,-.008,-L/2);g.add(shadow);
  return g;
}

let shade;
function contactShadow(){
  if(shade)return shade;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const c=canvas.getContext('2d'),pixels=c.createImageData(128,128);
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    const edge=(Math.abs((x-63.5)/64)**5+Math.abs((y-63.5)/64)**5)**.2;
    pixels.data[(y*128+x)*4+3]=Math.round(122*(1-T.MathUtils.smoothstep(edge,.59,1)));
  }
  c.putImageData(pixels,0,0);
  shade=new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false});
  return shade;
}

export function outdoorReflections() {
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;
  const c=canvas.getContext('2d'),gradient=c.createLinearGradient(0,0,0,128);
  for(const [t,color] of [[0,'#9ebcda'],[.34,'#dce8ed'],[.48,'#fbfaf0'],[.50,'#647466'],[.57,'#526351'],[.63,'#96978a'],[1,'#73736e']])gradient.addColorStop(t,color);
  c.fillStyle=gradient;c.fillRect(0,0,256,128);
  c.fillStyle='#f8faf4';c.fillRect(18,31,61,7);c.fillRect(155,40,67,5);
  const t=new T.CanvasTexture(canvas);t.mapping=T.EquirectangularReflectionMapping;t.colorSpace=T.SRGBColorSpace;
  return t;
}
