import * as T from 'three';

export function makeNeighborhood() {
  const group=new T.Group();
  const cube=new T.BoxGeometry(1,1,1);
  const leaves=new T.IcosahedronGeometry(1,1);
  const trunk=new T.CylinderGeometry(.42,.65,1,7);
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
  function house(x,z,wall,shingle,turn,garage=false) {
    const direction=turn ? -1 : 1;
    const yaw=turn?Math.PI:0;
    const front=z+3.02*direction;
    box(0xa29b8e,x,.12,z,7.7,.26,6.20);
    box(wall,x,1.32,z,7.45,2.43,6);
    add(roof,shingle,x,2.51,z,8.01,1.57,6.55,yaw);
    box(0xede4d3,x,2.51,front,7.52,.085,.085);
    box(0xf1e6d5,x-direction*2.51,1.06,front,1.01,1.94,.10);
    box(0x414b50,x-direction*2.51,1.05,front+.059*direction,.83,1.83,.05);
    box(0xc9ae68,x-direction*2.83,1.03,front+.097*direction,.055,.054,.023);
    for(const offset of garage?[-1.12]:[.55,2.48,-1.1]) {
      const wx=x+direction*offset;
      box(0xf3e9d5,wx,1.49,front,.98,1.02,.09);
      box(0x6d8b97,wx,1.49,front+.056*direction,.85,.87,.04);
      box(0xe9e1d0,wx,1.49,front+.081*direction,.037,.89,.018);
      box(0xe9e1d0,wx,1.49,front+.081*direction,.85,.037,.018);
      box(0xf3e9d5,wx,1,front+.067*direction,1.05,.066,.15);
    }
    if(garage) {
      box(0x8c867e,x+direction*1.73,1.03,front+.042*direction,3.12,1.97,.11);
      box(0xd5cbb9,x+direction*1.73,1.03,front+.105*direction,2.94,1.84,.055);
      for(let i=1;i<=4;i++) box(0xb6a996,x+direction*1.73,.11+i*.37,
        front+.139*direction,2.90,.013,.016);
    }
    for(const offset of [-3.51,3.51]) shrub(x+offset,front+.40*direction,.42);
  }

  paving(0x7b9c65,0,0,118,90,-.032);
  paving(0x676e72,0,7.36,112,7.25,-.020);
  paving(0xbfc1b8,0,3.46,112,1.24,-.016);
  paving(0xbfc1b8,0,11.55,112,1.24,-.016);
  paving(0xb2b4aa,0,-3.06,3.78,13.72,-.014);
  // Driveway and sidewalk stay below the flat placement plane.
  for(const z of [-8.32,-6.02,-3.72,-1.42,.88,3.14]) {
    box(0x92978e,0,-.012,z,3.72,.005,.014);
  }
  for(let x=-50;x<=50;x+=1.53) {
    box(0xa5a89e,x,-.014,3.46,.012,.004,1.20);
    box(0xa5a89e,x,-.014,11.55,.012,.004,1.20);
  }
  // Homes face their respective sidewalks. The demo starts in front of the garage at x=0.
  house(-1.74,-12.94,0xdac4a7,0x555d62,false,true);
  house(-13,-12.1,0xd4b6a0,0x626368,false,true);
  house(10.5,-11.6,0xb9c3bc,0x4e5962,false,true);
  house(22,-13.3,0xdfcfc0,0x646263,false);
  house(-24,-13.6,0xcbb8a2,0x63656b,false);
  house(-14,19.1,0xd8c6b2,0x576067,true,true);
  house(-2.6,20.4,0xc9d1c6,0x536369,true);
  house(9.3,19.5,0xd5beb4,0x656268,true,true);
  house(22,20.2,0xcec1aa,0x545f66,true);
  for(const [x,z] of [[-11.28,-3.6],[12.23,-3.1],[-15.73,14.8],[7.57,14.98]]) {
    paving(0xb0b3aa,x,z,3.44,z<0?12.15:5.37,-.017);
  }
  for(const [x,z,size,color] of [
    [-5.3,-4.78,2.55,0x608752],[5.6,-4.15,2.9,0x6c975d],[-17.3,-5.8,2.5,0x719b5e],
    [15.4,-5,2.75,0x6a925a],[-8.1,15,2.85,0x78995e],[3.3,15.6,2.3,0x638951],
    [15,16.8,2.65,0x6e9659],[-21.3,13.4,2.64,0x739957],[25,13.5,2.8,0x6d9056],
    [-29,-4.2,2.8,0x6d9455],[30,-4,2.8,0x689454]
  ]) tree(x,z,size,color);
  for(const x of [-8.1,7.45,18.8,-19.4]) {
    box(0x767b79,x,.42,2.26,.055,.85,.055);
    box(0x373f45,x,.88,2.28,.19,.15,.29);
    box(0xb3574b,x+.10,.94,2.28,.019,.105,.025);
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
