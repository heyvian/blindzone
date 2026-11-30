import * as T from 'three';

const nearSidewalk=3.46,farSidewalk=11.55,sidewalkWidth=1.24;
export const road={
  x:20,z:7.36,length:190,width:7.25,y:-.020,
  nearEdge:nearSidewalk+sidewalkWidth/2,farEdge:farSidewalk-sidewalkWidth/2,sidewalkY:.058
};

// This fictional Calgary-area suburb puts everyday places to play right next
// to a large garage and driveway. Coordinate the house fronts and road with the
// ending route, and keep the pavement flat beneath the measured wedge.
export function makeNeighborhood() {
  const group=new T.Group();
  const cube=new T.BoxGeometry(1,1,1);
  const leaves=new T.IcosahedronGeometry(1,1);
  const trunk=new T.CylinderGeometry(.42,.65,1,7);
  const needles=new T.ConeGeometry(1,1,10);
  const disc=new T.CircleGeometry(1,18).rotateX(-Math.PI/2);
  const roof=new T.BufferGeometry();
  roof.setAttribute('position',new T.Float32BufferAttribute([
    -.5,0,-.5, .5,0,-.5, 0,1,-.5,
    -.5,0,.5, 0,1,.5, .5,0,.5,
    -.5,0,-.5, 0,1,-.5, 0,1,.5, -.5,0,-.5, 0,1,.5, -.5,0,.5,
    .5,0,-.5, .5,0,.5, 0,1,.5, .5,0,-.5, 0,1,.5, 0,1,-.5
  ],3));
  roof.computeVertexNormals();
  const batches=new Map();
  const marker=new T.Object3D();
  function add(geometry,color,x,y,z,w,h,d,yaw=0) {
    const key=geometry.id+':'+color;
    if(!batches.has(key)) batches.set(key,{geometry,color,matrices:[]});
    marker.position.set(x,y,z);
    marker.rotation.set(0,yaw,0);
    marker.scale.set(w,h,d);
    marker.updateMatrix();
    batches.get(key).matrices.push(marker.matrix.clone());
  }
  function box(color,x,y,z,w,h,d,yaw=0) {
    add(cube,color,x,y,z,w,h,d,yaw);
  }
  function paving(color,x,z,w,d,y=-.027) {
    box(color,x,y-.035,z,w,.07,d);
  }
  function tree(x,z,size,color) {
    add(disc,0x6b895c,x+.20,-.025,z+.12,size*.71,1,size*.52);
    add(trunk,0x76604d,x,size*.41,z,size*.13,size*.84,size*.14);
    add(leaves,color,x-.18,size*.96,z,size*.60,size*.56,size*.57,.43);
    add(leaves,color,x+.20,size*1.14,z-.12,size*.53,size*.64,size*.53,.82);
    add(leaves,0x729859,x+.28,size*.87,z+.23,size*.40,size*.45,size*.41,.09);
  }
  function shrub(x,z,r) {
    add(leaves,0x73955d,x,r*.33,z,r,r*.65,r*.82,.30);
  }
  function spruce(x,z,size){
    add(trunk,0x716054,x,size*.32,z,size*.061,size*.65,size*.062);
    for(let i=0;i<4;i++){
      const radius=size*(.23-i*.043);
      add(needles,[0x406956,0x4b765e,0x537c62,0x5b8164][i],
        x,size*(.43+i*.18),z,radius,size*(.50-i*.036),radius,i*.31);
    }
  }
  function house(x,z,wall,shingle,turn,garage=false) {
    const direction=turn ? -1 : 1;
    const yaw=turn?Math.PI:0;
    const front=z+3.02*direction;
    box(0xa29b8e,x,.12,z,7.7,.26,6.20);
    const floor=garage?4.58:2.55;
    box(wall,x,(floor+.12)*.5,z,7.45,floor-.10,6);
    add(roof,shingle,x,floor,z,8.01,1.57,6.55,yaw);
    if(garage){
      const gableX=x+direction*1.52;
      add(roof,shingle,gableX,4.59,z+direction*.68,4.46,1.35,5.75,yaw);
      add(roof,wall,gableX,4.59,z+direction*.71,4.24,1.16,5.61,yaw);
      const siding=new T.Color(wall).multiplyScalar(.93).getHex();
      for(let i=0;i<13;i++)box(siding,x,2.57+i*.146,front,7.42,.009,.019);
      box(0xe9e2d4,x,4.57,front,7.52,.12,.12);
      for(const offset of [-2.12,1.5]){
        const wx=x+direction*offset;
        box(0xf1e9db,wx,3.54,front,1.52,1.13,.105);
        box(0x65818c,wx,3.55,front+.061*direction,1.38,.99,.03);
        for(const mullion of [-.23,.23])box(0xf0e8d9,wx+mullion,3.55,front+.082*direction,.033,.99,.025);
        box(0xf0e8d9,wx,3.06,front+.091*direction,1.56,.048,.11);
      }
    }
    box(0xede4d3,x,2.51,front,7.52,.085,.085);
    box(0xf1e6d5,x-direction*2.51,1.06,front,1.01,1.94,.10);
    box(0x414b50,x-direction*2.51,1.05,front+.059*direction,.83,1.83,.05);
    box(0xc9ae68,x-direction*2.83,1.03,front+.097*direction,.055,.054,.023);
    for(const offset of garage?[]:[.55,2.48,-1.1]) {
      const wx=x+direction*offset;
      box(0xf3e9d5,wx,1.49,front,.98,1.02,.09);
      box(0x6d8b97,wx,1.49,front+.056*direction,.85,.87,.04);
      box(0xe9e1d0,wx,1.49,front+.081*direction,.037,.89,.018);
      box(0xe9e1d0,wx,1.49,front+.081*direction,.85,.037,.018);
      box(0xf3e9d5,wx,1,front+.067*direction,1.05,.066,.15);
    }
    if(garage) {
      const doorX=x+direction*1.04,doorColor=0xa9a6a0;
      box(0xe7ddcc,doorX,1.16,front+.049*direction,4.91,2.22,.11);
      box(doorColor,doorX,1.14,front+.105*direction,4.68,2.08,.055);
      for(let i=1;i<=4;i++) box(0x888780,doorX,.12+i*.405,front+.139*direction,4.61,.018,.016);
      for(let i=0;i<6;i++)box(0x607984,doorX+(i-2.5)*.72,1.94,front+.136*direction,.57,.225,.020);
      box(0x565a58,doorX,1.08,front+.148*direction,.26,.047,.035);
      box(0xbdb1a3,x-direction*2.62,.13,front+.33*direction,1.45,.24,.66);
      box(0xe9dfd1,x-direction*2.61,2.21,front+.33*direction,1.56,.14,.83);
    }
    for(const offset of [-3.51,3.51]) shrub(x+offset,front+.40*direction,.42);
  }

  paving(0x849d67,18,0,200,126,-.032);
  paving(0x676e72,road.x,road.z,road.length,road.width,road.y);
  paving(0xbfc1b8,road.x,nearSidewalk,road.length,sidewalkWidth,-.016);
  paving(0xbfc1b8,road.x,farSidewalk,road.length,sidewalkWidth,road.sidewalkY);
  paving(0xb2b4aa,0,-3.06,5.03,13.72,-.014);
  // Driveway and sidewalk stay below the flat placement plane.
  for(const z of [-8.32,-6.02,-3.72,-1.42,.88,3.14]) {
    box(0x92978e,0,-.012,z,4.98,.005,.014);
  }
  box(0x92978e,0,-.011,-3.04,.015,.006,13.64);
  for(let x=-68;x<=111;x+=1.53) {
    box(0xa5a89e,x,-.014,3.46,.012,.004,1.20);
    box(0xa5a89e,x,road.sidewalkY+.002,farSidewalk,.012,.004,1.20);
  }
  // Homes face their respective sidewalks. The demo starts in front of the garage at x=0.
  house(-1.04,-12.94,0xa39d88,0x4f5658,false,true);
  house(-13,-12.1,0xd4b6a0,0x626368,false,true);
  house(10.5,-11.6,0xb9c3bc,0x4e5962,false,true);
  house(22,-13.3,0xdfcfc0,0x646263,false);
  house(-24,-13.6,0xcbb8a2,0x63656b,false);
  house(-14,19.1,0xd8c6b2,0x576067,true,true);
  house(-2.6,20.4,0xa9ad9e,0x536369,true,true);
  house(9.3,19.5,0xd5beb4,0x656268,true,true);
  house(22,20.2,0xcec1aa,0x545f66,true);
  house(32.9,-12.8,0x898e88,0x525b60,false,true);
  house(34.8,20.4,0xa89c8b,0x566064,true,true);
  house(46,19.9,0xa8aaaa,0x586165,true,true);
  for(const [x,z] of [[-11.96,-3.6],[11.54,-3.1],[-15.04,14.8],[-3.64,15],[8.26,14.98],[33.94,-3.5],[33.76,15.1],[44.96,15]]) {
    paving(0xb0b3aa,x,z,4.74,z<0?12.15:5.37,-.017);
  }
  for(const [x,z,size,color] of [
    [-5.3,-4.78,2.30,0x77925a],[-17.3,-5.8,2.5,0x719b5e],
    [15.4,-5,2.75,0x6a925a],[-8.1,15,2.85,0x78995e],[3.3,15.6,2.3,0x638951],
    [15,16.8,2.65,0x6e9659],[-21.3,13.4,2.64,0x739957],[25,13.5,2.8,0x6d9056],
    [-29,-4.2,2.8,0x6d9455],[30,-4,2.8,0x689454]
  ]) tree(x,z,size,color);
  for(const [x,z,size] of [[5.8,-4.45,3.2],[-8.4,-7,3.9],[8.2,15.7,3.6],[19.2,-5.9,4.1],[-20.4,16.7,3.7],[27.5,14.7,3.6],[40.8,15.7,3.4]])spruce(x,z,size);
  for(const [x,z,w,h] of [[-22,39,19,3.4],[5,43,28,4.7],[35,46,25,5.8],[54,43,20,4.4]]){
    add(leaves,0x829897,x,-.42,z,w,h,10);
  }
  paving(0xb8b6aa,-7.15,2.22,2.12,.87,-.014);
  for(const x of [-7.65,-6.72]) {
    box(0x7c827f,x,.33,2.26,.10,.65,.10);
    box(0xaaa9a1,x,.89,2.26,.83,.59,.31);
    box(0xc5c5b9,x,1.20,2.26,.88,.043,.36);
    for(let col=0;col<3;col++)for(let row=0;row<3;row++){
      const dx=x+(col-1)*.249,y=.70+row*.166;
      box(0x898d86,dx,y,2.425,.237,.149,.016);
      box(0xc9c9be,dx+.08,y,2.438,.025,.027,.014);
    }
  }
  for(const {geometry,color,matrices} of batches.values()) {
    const material=new T.MeshStandardMaterial({color,roughness:.98,side:geometry===roof?T.DoubleSide:T.FrontSide});
    const mesh=new T.InstancedMesh(geometry,material,matrices.length);
    matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));
    mesh.instanceMatrix.needsUpdate=true;
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  return group;
}
