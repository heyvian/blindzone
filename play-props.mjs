import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

// Width, height and depth of the unscaled prop, in metres. The character rig
// uses these measurements to reach for a toy and keeps the hand and object
// aligned when a pose is reused in the preview, scene or playgroup.
export const propSizes={
  ball:[.22,.22,.22],truck:[.19,.145,.27],doll:[.15,.08,.23],
  book:[.23,.055,.18],chalk:[.16,.038,.15],blocks:[.24,.13,.19],
  dinosaur:[.145,.16,.25],balloon:[.13,.22,.13],boat:[.15,.13,.22],pinecone:[.105,.105,.12],
  pinwheel:[.13,.19,.085],plane:[.20,.09,.15],bubbles:[.079,.14,.08],
  binoculars:[.14,.071,.096],bucket:[.24,.24,.24],blaster:[.085,.15,.29],
  scooter:[.30,.61,.66],trike:[.44,.56,.68],bike:[.40,.77,.95],
  pool:[1.26,.22,1.26],wagon:[.41,.27,.66],hoop:[.65,.035,.65]
};

const materials=new Map();
const color=(hex)=>{
  if(!materials.has(hex))materials.set(hex,new T.MeshStandardMaterial({color:hex,roughness:.72}));
  return materials.get(hex);
};
const charcoal=0x293835,cream=0xf4e4b9,blue=0x478ba6,water=0x6cbbc4;
const coral=0xe37f73,gold=0xe9b64e,mint=0x7dbca0,lavender=0xaf97ce;
const box=new RoundedBoxGeometry(1,1,1,2,.12);
const ball=new T.SphereGeometry(1,18,12);
const tube=new T.CylinderGeometry(1,1,1,18);
const tapered=new T.CylinderGeometry(1,.76,1,22);
const ring=new T.TorusGeometry(1,.095,8,36);
const disc=new T.CircleGeometry(1,24);
const triangle=new T.CylinderGeometry(1,1,1,3);
const bubbleGlass=new T.MeshStandardMaterial({color:0xd7f7eb,transparent:true,opacity:.41,roughness:.25,
  depthWrite:false,metalness:.12});
const droplets=new T.MeshStandardMaterial({color:0x91dce5,transparent:true,opacity:.89,roughness:.27,depthWrite:false});
for(const geometry of [box,ball,tube,tapered,ring,disc,triangle])geometry.userData.reusable=true;

export function waterDrops(points) {
  const group=new T.Group();
  for(const [x,y,z,r,stretch=1] of points){
    const mesh=new T.Mesh(ball,droplets);
    mesh.position.set(x,y,z);
    mesh.scale.set(r,r*stretch,r);
    group.add(mesh);
  }
  return group;
}

export function makeProp(kind,paint=coral,scale=1) {
  const group=new T.Group();
  group.scale.setScalar(scale);
  function mesh(geometry,hex,x,y,z,sx,sy,sz,parent=group) {
    const item=new T.Mesh(geometry,color(hex));
    item.position.set(x,y,z);
    item.scale.set(sx,sy,sz);
    parent.add(item);
    return item;
  }
  const block=(hex,x,y,z,w,h,d,parent)=>mesh(box,hex,x,y,z,w,h,d,parent);
  const round=(hex,x,y,z,w,h,d,parent)=>mesh(ball,hex,x,y,z,w,h,d,parent);
  const cylinder=(hex,x,y,z,w,h,d,parent)=>mesh(tube,hex,x,y,z,w,h,d,parent);
  function rod(hex,a,b,radius) {
    const start=new T.Vector3(...a),end=new T.Vector3(...b),delta=end.clone().sub(start);
    const mid=start.lerp(end,.5);
    const item=cylinder(hex,mid.x,mid.y,mid.z,radius,delta.length(),radius);
    item.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());
  }
  function wheel(x,y,z,radius,width,spoked=false) {
    mesh(ring,charcoal,x,y,z,radius,radius,width*5).rotateY(Math.PI/2);
    cylinder(cream,x,y,z,radius*.70,width*.79,radius*.70).rotateZ(Math.PI/2);
    if(spoked)for(let i=0;i<4;i++){
      const a=i*Math.PI/4;
      rod(blue,[x+width*.53,y-Math.cos(a)*radius*.62,z-Math.sin(a)*radius*.62],
        [x+width*.53,y+Math.cos(a)*radius*.62,z+Math.sin(a)*radius*.62],.004);
    }
  }
  switch(kind){
    case 'ball':
      round(paint,0,.106,0,.106,.106,.106);
      round(cream,0,.106,0,.107,.045,.107).rotateZ(.53);
      break;
    case 'truck':
      block(paint,0,.061,0,.16,.078,.24);
      block(blue,0,.106,.041,.123,.063,.092);
      block(cream,0,.113,.076,.104,.036,.026);
      for(const x of [-.078,.078])for(const z of [-.072,.072])wheel(x,.034,z,.030,.026);
      break;
    case 'doll':
      round(paint,0,.039,-.013,.045,.034,.067);
      round(0xc89064,0,.041,.061,.038,.035,.041);
      round(0x50382c,0,.062,.066,.04,.018,.03);
      for(const side of [-1,1]){
        round(0xc89064,side*.052,.026,-.013,.025,.019,.034);
        round(cream,side*.026,.024,-.094,.024,.023,.026);
      }
      break;
    case 'book': {
      const left=block(cream,-.054,.022,0,.109,.020,.159);
      const right=block(cream,.054,.022,0,.109,.020,.159);
      left.rotation.z=-.095;right.rotation.z=.095;
      block(paint,0,.011,0,.225,.014,.172);
      round(coral,-.059,.036,.025,.025,.002,.022);
      round(blue,.058,.036,-.023,.023,.002,.027);
      for(let i=0;i<3;i++)block(0x968371,.057,.035,.014+i*.013,.058,.002,.003);
      const page=new T.Group();
      page.position.set(0,.039,0);
      block(cream,.049,0,0,.100,.0028,.146,page);
      round(coral,.054,.002,.021,.019,.001,.024,page);
      group.add(page);
      group.userData.detail=page;
      break;
    }
    case 'chalk':
      for(let i=0;i<3;i++)cylinder([cream,coral,mint][i],(i-1)*.036,.013,-.015+.015*i,.011,.093,.011)
        .rotateZ(Math.PI/2+i*.17);
      mesh(ring,paint,0,.003,.047,.055,.047,.005).rotateX(-Math.PI/2);
      break;
    case 'chalk-stick':
      cylinder(paint,0,.023,0,.009,.047,.009).rotation.z=-.22;
      break;
    case 'blocks':
      block(paint,-.065,.035,.01,.097,.070,.085).rotateY(.18);
      block(gold,.062,.030,-.034,.089,.060,.086).rotateY(-.36);
      group.userData.detail=block(mint,-.067,.093,.013,.069,.046,.066);
      group.userData.detail.rotation.y=-.09;
      break;
    case 'dinosaur':
      round(paint,0,.071,-.011,.045,.041,.073);
      round(paint,0,.106,.068,.034,.056,.041).rotateX(-.4);
      round(paint,0,.121,.096,.033,.028,.029);
      round(paint,0,.049,-.088,.024,.019,.042).rotateX(-.35);
      for(const x of [-.026,.026])for(const z of [-.027,.036])round(blue,x,.027,z,.017,.028,.024);
      for(let i=0;i<4;i++)mesh(triangle,gold,0,.114-i*.008,-.016-i*.018,.017,.033,.013);
      break;
    case 'balloon':
      round(paint,0,.148,0,.064,.071,.062);
      round(paint,0,.075,0,.017,.012,.015);
      round(cream,-.028,.178,.050,.011,.019,.005).rotateZ(-.36);
      rod(cream,[0,.067,0],[.012,.039,-.006],.003);
      rod(cream,[.012,.039,-.006],[-.009,.003,.004],.003);
      break;
    case 'boat':
      round(paint,0,.021,0,.070,.022,.103);
      cylinder(charcoal,0,.065,0,.004,.092,.004);
      mesh(triangle,cream,.025,.071,0,.048,.012,.048).rotateX(Math.PI/2);
      break;
    case 'pinecone':
      round(0x8c5d3f,0,.048,0,.046,.046,.052);
      for(let i=0;i<7;i++){
        const a=i*2.4,y=.027+(i%3)*.019;
        round(0xb18259,.031*Math.sin(a),y,.041*Math.cos(a),.025,.014,.02);
      }
      break;
    case 'pinwheel': {
      cylinder(cream,0,.054,0,.006,.108,.006);
      const rotor=new T.Group();
      rotor.position.y=.126;group.add(rotor);
      for(let i=0;i<4;i++){
        const blade=new T.Group();blade.rotation.z=i*Math.PI/2;rotor.add(blade);
        mesh(triangle,[coral,gold,mint,lavender][i],.027,.019,0,.034,.009,.031,blade).rotateX(Math.PI/2);
      }
      round(cream,0,.126,.008,.014,.014,.014);
      group.userData.spin=rotor;
      break;
    }
    case 'plane':
      for(const side of [-1,1]){
        const wing=mesh(triangle,side>0?paint:cream,side*.041,.038,0,.065,.008,.075);
        wing.rotation.z=side*.2;
      }
      block(cream,0,.032,.008,.012,.022,.128);
      break;
    case 'bubbles': {
      cylinder(paint,0,.043,0,.005,.086,.005);
      mesh(ring,cream,0,.105,0,.028,.028,.034);
      const foam=new T.Group();
      foam.position.set(.009,.102,.035);group.add(foam);
      for(const [x,y,z,r] of [[0,0,0,.012],[.024,.016,.029,.016],[.040,.045,.056,.010]]){
        const bubble=new T.Mesh(ball,bubbleGlass);
        bubble.position.set(x,y,z);bubble.scale.setScalar(r);foam.add(bubble);
      }
      group.userData.foam=foam;
      break;
    }
    case 'binoculars':
      for(const x of [-.034,.034]){
        cylinder(paint,x,.030,0,.031,.088,.031).rotateX(Math.PI/2);
        round(blue,x,.031,.042,.027,.027,.010);
      }
      block(charcoal,0,.031,0,.073,.027,.043);
      break;
    case 'bucket':
      mesh(tapered,paint,0,.077,0,.103,.154,.103);
      mesh(disc,water,0,.155,0,.097,.097,1).rotateX(-Math.PI/2);
      mesh(ring,cream,0,.155,0,.103,.066,.056);
      break;
    case 'blaster': {
      block(mint,0,.098,-.014,.074,.070,.15);
      block(paint,0,.099,.085,.058,.051,.086);
      block(cream,0,.101,.131,.064,.053,.020);
      block(gold,0,.049,-.018,.045,.078,.059).rotateX(-.31);
      round(blue,0,.128,-.064,.042,.021,.059);
      const spray=waterDrops([[0,0,.010,.005],[.003,.002,.031,.006],[-.004,-.004,.061,.007],
        [.011,-.011,.092,.006],[-.008,-.017,.131,.007],[.015,-.024,.153,.005]]);
      spray.position.set(0,.104,.142);
      group.add(spray);
      group.userData.foam=spray;
      break;
    }
    case 'scooter':
      for(const z of [-.247,.26])wheel(0,.065,z,.055,.039);
      block(paint,0,.071,-.045,.109,.041,.488);
      rod(blue,[0,.088,.222],[0,.53,.166],.017);
      rod(charcoal,[-.136,.53,.166],[.136,.53,.166],.016);
      break;
    case 'bike':
    case 'trike': {
      const trike=kind==='trike',front=trike?.233:.304,back=trike?-.235:-.306;
      const r=trike?.115:.146,h=trike?.46:.65,s=trike?.32:.47;
      wheel(0,r,front,r*.9,.042,!trike);
      for(const x of trike?[-.177,.177]:[0])wheel(x,r,back,r*.9,.046,!trike);
      if(trike)rod(cream,[-.177,r,back],[.177,r,back],.016);
      rod(paint,[0,r,back],[0,s,-.11],.022);
      rod(paint,[0,s,-.11],[0,h-.10,front-.047],.022);
      rod(blue,[0,h-.10,front-.047],[0,r,front],.016);
      rod(paint,[0,.17,.005],[0,h-.10,front-.047],.018);
      rod(paint,[0,.17,.005],[0,r,back],.016);
      rod(cream,[0,h-.10,front-.047],[0,h,front-.084],.015);
      rod(charcoal,[-.182,h,front-.084],[.182,h,front-.084],.016);
      block(charcoal,0,s+.018,-.113,trike?.177:.116,.048,.151);
      break;
    }
    case 'pool':
      mesh(disc,water,0,.021,0,.57,.57,1).rotateX(-Math.PI/2);
      for(let i=0;i<3;i++)mesh(ring,[blue,mint,paint][i],0,.053+i*.056,0,.571,.571,.29).rotateX(-Math.PI/2);
      for(const [x,z] of [[-.23,.21],[.19,-.17],[.16,.28]])mesh(ring,cream,x,.024,z,.054,.043,.009).rotateX(-Math.PI/2);
      break;
    case 'wagon':
      block(paint,0,.125,-.055,.335,.121,.443);
      block(0xd1a17a,0,.185,-.067,.286,.009,.365);
      for(const x of [-.167,.167])for(const z of [-.199,.081])wheel(x,.058,z,.054,.035);
      rod(charcoal,[0,.109,.153],[0,.224,.294],.014);
      rod(charcoal,[-.057,.224,.294],[.057,.224,.294],.012);
      break;
    case 'hoop':
      mesh(ring,paint,0,.017,0,.305,.305,.19).rotateX(-Math.PI/2);
      break;
  }
  return group;
}
