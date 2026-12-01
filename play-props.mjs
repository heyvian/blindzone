import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

// Width, height and depth of the unscaled prop, in metres. The character rig
// uses these measurements to reach for a toy and keeps the hand and object
// aligned when a pose is reused in the preview, scene or playgroup.
export const propSizes={
  ball:[.22,.22,.22],truck:[.19,.145,.27],doll:[.15,.08,.23],
  book:[.23,.055,.18],chalk:[.16,.038,.15],blocks:[.24,.13,.19],
  seedlings:[.27,.24,.20],tablet:[.24,.055,.18],clipboard:[.24,.06,.19],
  'watering-can':[.18,.18,.29],'desk-bell':[.17,.095,.17],
  story:[0,0,0],
  'house-blocks':[.25,.26,.18],'house-block':[.09,.09,.09],'house-roof':[.23,.11,.15],
  dinosaur:[.145,.16,.25],balloon:[.13,.22,.13],boat:[.15,.13,.22],pinecone:[.105,.105,.12],
  pinwheel:[.13,.19,.085],plane:[.20,.09,.15],bubbles:[.079,.14,.08],
  catapult:[.25,.16,.37],cat:[.20,.29,.50],
  binoculars:[.14,.071,.096],bucket:[.24,.24,.24],blaster:[.085,.15,.29],
  scooter:[.30,.61,.66],trike:[.44,.56,.68],bike:[.40,.77,.95],skateboard:[.18,.08,.50],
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
const crinkle=new T.IcosahedronGeometry(1,0);
const rampProfile=new T.Shape();
rampProfile.moveTo(0,0);
rampProfile.quadraticCurveTo(.62,0,.75,.54);
rampProfile.lineTo(.90,.54);
rampProfile.lineTo(.90,0);
rampProfile.closePath();
const ramp=new T.ExtrudeGeometry(rampProfile,{depth:.90,bevelEnabled:false,curveSegments:9});
ramp.translate(-.45,0,-.45);
const bubbleGlass=new T.MeshStandardMaterial({color:0xd7f7eb,transparent:true,opacity:.41,roughness:.25,
  depthWrite:false,metalness:.12});
const droplets=new T.MeshStandardMaterial({color:0x91dce5,transparent:true,opacity:.89,roughness:.27,depthWrite:false});
for(const geometry of [box,ball,tube,tapered,ring,disc,triangle,crinkle,ramp])geometry.userData.reusable=true;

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
  function rod(hex,a,b,radius,parent=group) {
    const start=new T.Vector3(...a),end=new T.Vector3(...b),delta=end.clone().sub(start);
    const mid=start.lerp(end,.5);
    const item=cylinder(hex,mid.x,mid.y,mid.z,radius,delta.length(),radius,parent);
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
  function ink(hex,x,y,z,w,d){
    return mesh(disc,hex,x,y,z,w,d,1).rotateX(-Math.PI/2);
  }
  function stroke(hex,points,y,width){
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],[ex,ez]=points[i];
      const dx=ex-x,dz=ez-z;
      const mark=block(hex,(x+ex)/2,y,(z+ez)/2,width,.0016,Math.hypot(dx,dz)+width*.35);
      mark.rotation.y=Math.atan2(dx,dz);
    }
  }
  function tool(x,y,z,heading,hex,length){
    const pen=new T.Group();
    pen.position.set(x,y,z);
    pen.rotation.y=heading;
    block(hex,0,0,-length*.38,.009,.009,length*.76,pen);
    block(charcoal,0,0,-length*.81,.005,.006,length*.12,pen);
    group.add(pen);
    group.userData.detail=pen;
  }
  function roof(y){
    mesh(triangle,0xc95950,0,y,0,.129,.134,.069).rotateX(-Math.PI/2);
    for(const z of [-.071,.071])block(0xf38167,0,y-.034,z,.209,.009,.008);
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
    case 'seedlings': {
      block(0x669386,0,.014,-.011,.252,.026,.170);
      block(0x45694f,0,.027,-.012,.216,.011,.135);
      for(const side of [-1,1])block(0x84ad93,side*.123,.030,-.011,.012,.026,.174);
      block(0x84ad93,0,.030,-.090,.240,.026,.010);
      for(const [i,x,z] of [[0,-.080,-.020],[1,-.009,-.032],[2,.076,.026]]){
        const pot=new T.Group();
        pot.position.set(x,.025,z);
        const potColor=[0xd98166,0xe7b75e,0xf0a380][i];
        mesh(tapered,potColor,0,.028,0,.034,.057,.034,pot);
        cylinder(potColor,0,.055,0,.037,.010,.037,pot);
        cylinder(0x6e4a38,0,.060,0,.030,.004,.030,pot);
        const height=[.124,.190,.173][i];
        const stem=i===0?0x51854e:0x9d7554;
        rod(stem,[0,.058,0],[.009,height,0],i===0?.004:.005,pot);
        for(const [side,leafY] of [[-1,height-.032],[1,height-.010]]){
          rod(stem,[0,leafY-.012,0],[side*.024,leafY,.008],.003,pot);
          const leaf=round(side<0?0x6ca355:0xa0c967,side*.020,leafY,.003,.031,.008,.014,pot);
          leaf.rotation.z=side*.54;
          leaf.rotation.y=side*.51;
        }
        round(0x87b95c,.013,height+.003,-.004,.018,.012,.017,pot);
        block(cream,-.022,.068,-.006,.007,.039,.018,pot).rotation.z=.20;
        group.add(pot);
        if(i===2)group.userData.detail=pot;
      }
      break;
    }
    case 'tablet': {
      block(paint,0,.012,0,.239,.024,.178);
      block(0x284550,0,.024,0,.222,.012,.162);
      block(0xe8e6ca,0,.032,0,.201,.005,.143);
      block(0xb9e2df,-.027,.035,.016,.126,.002,.087);
      // Fawn's original animation frame and a strip of pose thumbnails.
      ink(0x4d4775,-.029,.037,.015,.035,.032);
      ink(0xf4ba9d,-.029,.038,.020,.026,.025);
      for(const x of [-.039,-.019]){
        ink(0x393551,x,.039,.019,.006,.009);
        ink(0xfff3de,x-.001,.040,.022,.0025,.0035);
        ink(0xee8d92,x,.039,.007,.006,.002);
      }
      for(const x of [-.043,-.026,-.011]){
        const bang=mesh(triangle,0x4d4775,x,.040,.040,.017,.0015,.017);
        bang.rotation.y=.45;
      }
      stroke(0xb65b69,[[-.035,.003],[-.028,-.001],[-.022,.003]],.040,.003);
      for(const [i,z] of [[0,.041],[1,.012],[2,-.017]]){
        block([0xefbfbe,0xabc9ea,0xf4c786][i],.064,.035,z,.045,.002,.024);
        ink(0x76648a,.060+i*.004,.038,z,.009,.008);
      }
      block(0x729492,-.003,.036,-.048,.159,.003,.007);
      for(const x of [-.060,-.034,-.008,.018,.044])block(0xeff2c9,x,.039,-.048,.010,.003,.006);
      tool(.069,.046,.026,.91,0xe6f5f0,.094);
      break;
    }
    case 'clipboard': {
      block(0xb67f5c,0,.009,0,.235,.018,.188);
      block(0xfff2ce,0,.022,0,.208,.010,.164);
      block(0x81999d,0,.031,-.073,.080,.015,.021);
      block(cream,0,.041,-.077,.045,.010,.014);
      block(0xc4d69b,-.028,.028,.013,.123,.002,.101);
      block(0x597b84,-.032,.030,.007,.112,.002,.037);
      for(const x of [-.070,-.054,-.038])block(0xf8e4ad,x,.032,.007,.006,.002,.033);
      block(coral,.008,.033,.008,.026,.004,.015);
      block(0xaa5863,.007,.035,.008,.011,.002,.012);
      stroke(0x3b9b74,[[-.077,-.029],[-.051,-.029],[-.051,.046],[-.017,.046]],.032,.006);
      stroke(0x3b9b74,[[-.025,.038],[-.016,.046],[-.025,.053]],.032,.005);
      ink(0x479a80,.065,.030,.023,.024,.024);
      stroke(0xffffdc,[[.052,.021],[.061,.012],[.079,.031]],.033,.005);
      for(const z of [-.014,-.028])block(0x9a8d70,.064,.029,z,.051,.002,.005);
      tool(.067,.044,-.006,1.46,0xe6ae56,.109);
      break;
    }
    case 'story':
      break;
    case 'watering-can': {
      cylinder(paint,0,.062,-.032,.079,.119,.079);
      cylinder(0x44676a,0,.123,-.030,.042,.007,.042);
      mesh(ring,paint,0,.119,-.074,.058,.085,.071);
      rod(paint,[0,.050,.026],[0,.114,.137],.018);
      round(gold,0,.123,.148,.029,.025,.018);
      for(const x of [-.012,0,.012])round(0x607477,x,.123,.163,.004,.005,.003);
      break;
    }
    case 'desk-bell':
      cylinder(charcoal,0,.016,0,.078,.029,.078);
      round(gold,0,.035,0,.065,.044,.065);
      cylinder(cream,0,.080,0,.010,.028,.010);
      break;
    case 'house-blocks': {
      for(const [i,y] of [[0,.025],[1,.077],[2,.129]]){
        const seam=i===1?.029:-.022;
        block([paint,0xe6ae64,0xf4cf8d][i],(-.110+seam)/2,y,0,.110+seam-.003,.049,.130);
        block([0xe4a35c,0xf0c17d,paint][i],(.110+seam)/2,y,0,.110-seam-.003,.049,.130);
      }
      roof(.191);
      for(const side of [-1,1]){
        block(0x4a8895,.014,.034,side*.067,.047,.067,.010);
        block(0xe5f0bc,-.054,.097,side*.067,.033,.033,.007);
        block(0x886653,-.054,.097,side*.072,.021,.021,.005);
      }
      group.userData.detail=block(gold,.089,.021,-.082,.043,.041,.036);
      group.userData.detail.rotation.y=-.18;
      break;
    }
    case 'house-block':
      block(paint,0,.039,0,.082,.078,.082);
      block(cream,0,.043,.042,.035,.034,.005);
      break;
    case 'house-roof':
      roof(.035);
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
    case 'catapult': {
      const wood=0xbe844e;
      for(const x of [-.10,.10]){
        block(wood,x,.022,0,.045,.044,.37);
        rod(wood,[x,.032,-.084],[0,.093,0],.021);
      }
      cylinder(charcoal,0,.093,0,.014,.24,.014).rotateZ(Math.PI/2);
      const arm=new T.Group(),release=new T.Object3D();
      arm.position.y=.093;group.add(arm);
      block(0xe2ad61,0,0,0,.057,.027,.32,arm);
      block(0xdf563c,0,.021,.131,.105,.026,.047,arm);
      cylinder(wood,0,.018,-.145,.066,.041,.066,arm);
      const mud=round(0x765039,0,.050,-.145,.052,.035,.051,arm);
      release.position.set(0,.04,.13);arm.add(release);
      group.userData.catapult={arm,mud};
      group.userData.receive=release;
      break;
    }
    case 'cat': {
      const fur=0xd68543,stripe=0x9c512d,muzzle=0xffe2b7;
      round(fur,0,.141,-.032,.082,.086,.178);
      round(muzzle,0,.093,.025,.060,.043,.13);
      for(const z of [-.147,-.092,-.036])round(stripe,0,.196,z,.069,.035,.019);
      const head=new T.Group();head.position.set(0,.20,.13);group.add(head);
      round(fur,0,0,.007,.092,.083,.077,head);
      for(const side of [-1,1]){
        const ear=mesh(triangle,fur,side*.061,.080,.007,.032,.091,.027,head);
        ear.rotation.z=-side*.23;
        const inner=mesh(triangle,0xde9a86,side*.062,.082,.025,.021,.058,.015,head);
        inner.rotation.z=ear.rotation.z;
        round(muzzle,side*.027,-.029,.067,.035,.025,.021,head);
        round(0xbae084,side*.044,.024,.069,.026,.024,.012,head);
        round(charcoal,side*.044,.024,.080,.006,.019,.004,head);
        round(0xfff8df,side*.051,.031,.082,.004,.004,.003,head);
        for(const y of [-.039,-.025,.004])rod(0xe6c9a5,[side*.042,-.028,.079],[side*.116,y,.069],.002,head);
      }
      round(0x69403f,0,-.019,.091,.013,.009,.006,head);
      round(0x84a691,0,.145,.087,.074,.027,.065);
      round(gold,0,.111,.136,.015,.019,.008);
      const legs=[];
      for(const z of [-.140,.091])for(const x of [-.052,.052]){
        const leg=new T.Group();leg.position.set(x,.135,z);group.add(leg);legs.push(leg);
        round(fur,0,-.049,0,.025,.060,.027,leg);
        round(muzzle,0,-.107,.008,.028,.027,.035,leg);
      }
      const tail=new T.Group();tail.position.set(0,.16,-.173);group.add(tail);
      const curl=[[0,0,0],[.028,.045,-.094],[.039,.121,-.149],[.021,.179,-.151],[-.020,.186,-.126]];
      for(let i=1;i<curl.length;i++){
        rod(i%2?fur:stripe,curl[i-1],curl[i],.021-i*.002,tail);
        round(i%2?fur:stripe,...curl[i],.020,.020,.020,tail);
      }
      const receive=new T.Object3D();receive.position.set(-.135,.032,.08);group.add(receive);
      group.userData.receive=receive;
      group.userData.cat={legs,tail,head};
      break;
    }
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
    case 'paper-stack':
      for(let i=0;i<6;i++)block(i%2?0xfffcf0:0xe1e5f3,0,.007*i+.005,0,.172,.009,.24).rotateY(.04*Math.sin(i*2));
      break;
    case 'paper-crumple':
      mesh(crinkle,0xfff7e5,0,.048,0,.066,.056,.061).rotation.set(.31,.52,.28);
      break;
    case 'water-balloon':
      round(paint,0,.058,0,.068,.052,.078);
      round(paint,-.068,.030,.016,.021,.014,.020);
      break;
    case 'balloon-bucket':
      mesh(tapered,paint,0,.094,0,.119,.188,.119);
      mesh(ring,cream,0,.186,0,.119,.061,.061).rotateX(-Math.PI/2);
      for(let i=0;i<7;i++)round([coral,gold,mint,blue][i%4],Math.cos(i*2.4)*.069,.17+(i%3)*.027,Math.sin(i*2.4)*.069,.043,.044,.047);
      break;
    case 'towel':
      block(paint,0,.011,0,.39,.021,.61);
      for(const z of [-.22,-.185,.185,.22])block(cream,0,.023,z,.348,.007,.018);
      break;
    case 'fort-block':
      block(paint,0,.135,0,.44,.27,.27);
      for(const x of [-.112,.112])cylinder(cream,x,.282,0,.062,.029,.060);
      break;
    case 'quill':
      rod(cream,[0,.016,-.15],[0,.035,.185],.007);
      for(const side of [-1,1])for(let i=0;i<5;i++){
        const barb=round(paint,side*.029,.035,i*.04-.011,.036,.011,.074);
        barb.rotateY(-side*.39);
      }
      break;
    case 'cow':
      round(0xfff4db,0,.63,-.04,.33,.32,.59);
      for(const [x,y,z,w,h,d] of [[-.269,.73,-.14,.093,.174,.24],[.18,.85,.08,.17,.11,.21],[.26,.62,-.23,.115,.19,.15]])
        round(charcoal,x,y,z,w,h,d);
      for(const x of [-.190,.190])for(const z of [-.34,.25]){
        block(0xfff4db,x,.265,z,.137,.49,.133);
        block(charcoal,x,.057,z,.142,.115,.148);
      }
      round(0xfff4db,0,.72,.56,.205,.22,.21);
      round(0xe3a394,0,.596,.737,.185,.106,.107);
      for(const side of [-1,1]){
        round(charcoal,side*.116,.746,.734,.028,.031,.021);
        round(charcoal,side*.249,.872,.505,.105,.048,.066).rotateZ(side*.27);
        round(0x8a5254,side*.064,.62,.827,.021,.014,.010);
      }
      rod(0xfff4db,[0,.76,-.553],[-.17,.41,-.68],.026);
      round(charcoal,-.17,.407,-.688,.050,.059,.043);
      break;
    case 'giant-footprint':
      ink(0x6c694a,0,.010,0,.23,.52).rotateZ(-.22);
      for(let i=0;i<5;i++)ink(0x6c694a,(i-2)*.114,.010,.45-.024*i,.081-.007*i,.14-.012*i);
      break;
    case 'skateboard':
      block(paint,0,.059,0,.146,.031,.46);
      block(charcoal,0,.078,0,.129,.007,.410);
      for(const z of [-.164,.168]){
        rod(charcoal,[-.078,.033,z],[.078,.033,z],.009);
        for(const x of [-.072,.072])wheel(x,.031,z,.029,.022);
      }
      break;
    case 'quarter-pipe':
      mesh(ramp,0xcf9b62,0,0,0,1,1,1);
      rod(blue,[.30,.552,-.48],[.30,.552,.48],.017);
      for(const z of [-.455,.455])block(paint,.26,.174,z,.24,.075,.013);
      break;
    case 'hopscotch': {
      for(let i=0;i<5;i++){
        const z=i*.29-.58;
        for(const x of i%2?[-.14,.14]:[0])stroke([coral,cream,mint][i%3],
          [[x-.132,z-.13],[x+.132,z-.13],[x+.132,z+.13],[x-.132,z+.13],[x-.132,z-.13]],.006,.012);
      }
      break;
    }
  }
  return group;
}
