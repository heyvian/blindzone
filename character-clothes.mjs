import * as T from 'three';

const width=256;
const height=256;
const cache=new Map();

// The body meshes meet at the front of each garment's UV wrap.
function front(context,draw){
  for(const seam of [0,width]){
    context.save();
    context.translate(seam,0);
    draw(context);
    context.restore();
  }
}
function ellipse(context,x,y,rx,ry,fill,angle=0){
  context.beginPath();
  context.ellipse(x,y,rx,ry,angle,0,Math.PI*2);
  context.fillStyle=fill;
  context.fill();
}
function stitch(context,x,y,w,h,color){
  context.strokeStyle=color;
  context.lineWidth=2;
  context.setLineDash([3,3]);
  context.strokeRect(x,y,w,h);
  context.setLineDash([]);
}
function knit(context){
  for(let y=12;y<height;y+=9)for(let x=0;x<width;x+=8){
    context.strokeStyle='#b1b2a8';
    context.lineWidth=1.4;
    context.beginPath();
    context.moveTo(x-3,y-3);context.lineTo(x,y+2);context.lineTo(x+3,y-3);
    context.stroke();
  }
  for(const x of [32,96,160,224]){
    context.strokeStyle='#a2a496';
    context.lineWidth=6;
    for(let y=19;y<230;y+=24){
      context.beginPath();
      context.moveTo(x-5,y);context.bezierCurveTo(x+17,y+9,x-17,y+15,x+5,y+24);
      context.stroke();
    }
  }
  for(const y of [0,236]){
    context.fillStyle='#707866';context.fillRect(0,y,width,20);
    context.fillStyle='#b8b9a8';
    for(let x=0;x<width;x+=5)context.fillRect(x,y,1,20);
  }
}
function corduroy(context){
  context.fillStyle='#beb1a0';context.fillRect(0,0,width,height);
  for(let x=0;x<width;x+=9){
    context.fillStyle='#797167';context.fillRect(x,0,2,height);
    context.fillStyle='#f3e5cc';context.fillRect(x+3,0,3,height);
  }
  context.fillStyle='#796e61';context.fillRect(0,232,width,7);
}
function star(context,x,y,size,fill){
  context.beginPath();
  context.moveTo(x,y-size);context.lineTo(x+size*.28,y-size*.22);
  context.lineTo(x+size,y);context.lineTo(x+size*.28,y+size*.22);
  context.lineTo(x,y+size);context.lineTo(x-size*.28,y+size*.22);
  context.lineTo(x-size,y);context.lineTo(x-size*.28,y-size*.22);
  context.closePath();context.fillStyle=fill;context.fill();
}
function fawnPrint(context,x,y,scale){
  context.save();
  context.translate(x,y);
  context.scale(scale,scale);
  const outline='#5c405b', fur='#dc936f', muzzle='#fff0d8';
  ellipse(context,0,0,41,39,'#d6c2f3');
  ellipse(context,-23,-18,10,17,outline,-.55);
  ellipse(context,23,-18,10,17,outline,.55);
  ellipse(context,-23,-19,7,13,fur,-.55);
  ellipse(context,23,-19,7,13,fur,.55);
  ellipse(context,0,-1,25,24,outline);
  ellipse(context,0,-2,22,21,fur);
  ellipse(context,0,11,16,9,muzzle);
  for(const x of [-10,10]){
    ellipse(context,x,-2,4.5,6.7,outline);
    ellipse(context,x+1,-4,1.7,2.2,'#fff');
    ellipse(context,x*1.55,8,4,2.3,'#ef9daa');
  }
  for(const x of [-6,0,6])ellipse(context,x,-14,1.8,2.2,muzzle);
  ellipse(context,0,7,3.7,2.8,outline);
  star(context,-35,-23,7,'#fbc97e');
  star(context,33,17,8,'#faf0b7');
  context.restore();
}
function fawnTee(context){
  front(context,ctx=>fawnPrint(ctx,0,122,1.14));
  // A smaller repeat on the back reads when the child lies in the driveway.
  fawnPrint(context,width/2,105,.83);
  context.fillStyle='#d7aecc';context.fillRect(0,234,width,6);
}
function skirtPrint(context){
  const panels=['#b4cbed','#edb1cc','#a8d7cf','#eee1a8'];
  for(let x=0;x<width;x+=32){
    context.fillStyle=panels[(x/32)%panels.length];context.fillRect(x,0,32,height);
    context.fillStyle='#806b8c';context.fillRect(x,0,2,height);
    star(context,x+17,78+(x/32%3)*38,7,'#fdf3d7');
    context.fillStyle='#fff1de';context.fillRect(x,231,32,7);
  }
  context.fillStyle='#81728e';context.fillRect(0,0,width,20);
}
function floral(context){
  for(let row=0;row<5;row++)for(let col=0;col<6;col++){
    const x=12+col*44+(row%2)*16,y=21+row*47+Math.sin(col*3)*6;
    const petal=['#f58093','#88a6ef','#f4ae61'][(row+col*2)%3];
    for(const offset of [-width,0,width]){
      context.strokeStyle='#719b83';context.lineWidth=2.7;
      context.beginPath();context.moveTo(x+offset,y+16);context.quadraticCurveTo(x+offset-5,y+8,x+offset,y);context.stroke();
      ellipse(context,x-5+offset,y+12,2.8,5.5,'#79a48e',-.72);
      for(let i=0;i<5;i++){
        const a=i*2*Math.PI/5;
        ellipse(context,x+offset+Math.cos(a)*4.7,y+Math.sin(a)*4.7,3.9,3.4,petal,a);
      }
      ellipse(context,x+offset,y,2.7,2.7,'#f9dba2');
    }
  }
  context.fillStyle='#e7adab';context.fillRect(0,236,width,5);
}
function jeans(context){
  context.fillStyle='#d9dde0';context.fillRect(0,0,width,height);
  for(const x of [62,188]){
    context.fillStyle='#87939c';context.fillRect(x,0,3,height);
    context.strokeStyle='#e2d1b3';context.lineWidth=1.4;context.setLineDash([5,3]);
    context.beginPath();context.moveTo(x+5,0);context.lineTo(x+5,height);context.stroke();
    context.setLineDash([]);
  }
  context.fillStyle='#a0a6ae';context.fillRect(0,228,width,7);
}
function cardigan(context){
  knit(context);
  front(context,ctx=>{
    ctx.fillStyle='#fff2d8';
    ctx.beginPath();ctx.moveTo(-28,0);ctx.lineTo(28,0);ctx.lineTo(16,66);ctx.lineTo(14,210);
    ctx.lineTo(-14,210);ctx.lineTo(-16,66);ctx.closePath();ctx.fill();
    for(const x of [-29,14]){
      ctx.fillStyle='#817280';ctx.fillRect(x,20,15,194);
      ctx.fillStyle='#b5a4b1';ctx.fillRect(x+2,20,3,194);
    }
    for(let y=76;y<211;y+=26)ellipse(ctx,22,y,3.2,4,'#f8dda4');
    for(const x of [-46,31]){
      ctx.fillStyle='#a596a1';ctx.fillRect(x,156,19,26);
      stitch(ctx,x+2,160,15,19,'#d4bec8');
    }
  });
}
function streetJacket(context){
  context.fillStyle='#3d5062';context.fillRect(0,0,width,height);
  context.fillStyle='#bad8d9';context.fillRect(0,15,width,36);
  context.fillStyle='#e5d7b8';context.fillRect(0,52,width,8);
  context.fillStyle='#70819d';context.fillRect(0,158,width,57);
  context.fillStyle='#f3ca68';context.fillRect(0,206,width,8);
  front(context,ctx=>{
    ctx.fillStyle='#293641';ctx.fillRect(2,30,6,180);
    ctx.fillStyle='#ebdfc1';ctx.fillRect(4,34,2,170);
    ctx.fillStyle='#f3ca68';ctx.fillRect(2,92,8,14);
    for(const x of [-33,17])stitch(ctx,x,111,16,25,'#f6e7c4');
  });
  for(let y=218;y<238;y+=10)for(let x=(y%20)*.5;x<width;x+=20){
    context.fillStyle='#d2e5e1';context.fillRect(x,y,10,10);
  }
}
function streetSleeve(context){
  context.fillStyle='#70819d';context.fillRect(0,0,width,height);
  context.fillStyle='#3d5062';context.fillRect(0,0,width,31);
  context.fillStyle='#bad8d9';context.fillRect(0,34,width,51);
  context.fillStyle='#f3ca68';context.fillRect(0,85,width,8);
}
function cargo(context){
  jeans(context);
  for(const x of [48,172]){
    context.fillStyle='#8e959b';context.fillRect(x,78,39,65);
    stitch(context,x+2,83,35,56,'#e7d9ad');
    context.fillStyle='#68747a';context.fillRect(x-2,74,43,13);
    context.fillStyle='#f3cc74';context.fillRect(x+16,84,7,15);
  }
}
function plainBand(context){
  context.fillStyle='#cdccbc';context.fillRect(0,24,width,23);
  context.fillRect(0,224,width,13);
  context.fillStyle='#f5e7bb';context.fillRect(0,50,width,4);
}

const wardrobe={
  solveig:{top:[0xe5ad6c,knit],lower:[0x967455,corduroy],shoes:0xd2c0a7,long:true},
  fawn:{top:[0xffd1e2,fawnTee],sleeves:[0xffd1e2,plainBand],lower:[0x776788,jeans],shoes:0xd1b7f4},
  victoria:{top:[0xf8dec7,floral],lower:[0x495d82,jeans],shoes:0xe5cab6,slim:true},
  kelly:{top:[0xd2acc3,cardigan],sleeves:[0xd2acc3,knit],lower:[0x6f768f,jeans],shoes:0xdcc2b3,long:true},
  alix:{top:[0x9acabf,streetJacket],sleeves:[0x9acabf,streetSleeve],lower:[0x7c7f95,cargo],shoes:0xe1dabf,long:true},
  odin:{top:[0x8fa06c,plainBand],lower:[0x646c68,jeans],shoes:0xadb3a2}
};
function clothMaterial(color,pattern){
  const key=color+'-'+(pattern?.name??'plain');
  if(cache.has(key))return cache.get(key);
  const material=new T.MeshStandardMaterial({color,roughness:.85,side:T.DoubleSide});
  if(pattern){
    const canvas=document.createElement('canvas');
    canvas.width=width;canvas.height=height;
    const context=canvas.getContext('2d');
    context.fillStyle='#fff';context.fillRect(0,0,width,height);
    pattern(context);
    const texture=new T.CanvasTexture(canvas);
    texture.colorSpace=T.SRGBColorSpace;
    texture.wrapS=T.RepeatWrapping;
    material.map=texture;
  }
  cache.set(key,material);
  return material;
}

export function styleCharacterPart(mesh,part,outfitKey){
  const outfit=wardrobe[outfitKey?.toLowerCase()];
  if(!outfit)return;
  const {kind}=part;
  if(kind==='jersey')mesh.material=clothMaterial(...outfit.top);
  else if(kind==='sleeve'||outfit.long&&(part.sleeved||kind==='arm'||kind==='forearm')){
    mesh.material=clothMaterial(...(outfit.sleeves??outfit.top));
  }else if(kind==='pelvis'||part.denim){
    mesh.material=clothMaterial(...outfit.lower);
    if(outfit.slim&&part.denim){mesh.scale.x*=.94;mesh.scale.z*=.94;}
  }else if(kind==='sneaker'){
    const key=outfit.shoes+'-laced';
    if(!cache.has(key)){
      const sneaker=mesh.material.clone();
      sneaker.color.setHex(outfit.shoes);
      cache.set(key,sneaker);
    }
    mesh.material=cache.get(key);
  }
}

let skirt;
function skirtMesh(){
  if(skirt)return skirt;
  const rows=[[-1,1.37],[-.75,1.28],[-.24,1.03],[0,.86]];
  const cols=32,positions=[],uvs=[],indices=[];
  for(const [j,[y,radius]] of rows.entries())for(let i=0;i<=cols;i++){
    const turn=i/cols,a=turn*2*Math.PI;
    const pleat=y<-.24?1+.06*Math.cos(a*12):1;
    positions.push(Math.sin(a)*radius*pleat,y,Math.cos(a)*radius*pleat);
    uvs.push(turn,y+1);
    if(j&&i<cols){
      const n=(j-1)*(cols+1)+i;
      indices.push(n,n+1,n+cols+2,n,n+cols+2,n+cols+1);
    }
  }
  skirt=new T.BufferGeometry();
  skirt.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  skirt.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  skirt.setIndex(indices);
  skirt.computeVertexNormals();
  skirt.userData.reusable=true;
  return skirt;
}

export function addCharacterClothes(rig,piece,outfitKey){
  if(outfitKey?.toLowerCase()!=='fawn')return;
  const pelvis=piece.components.find(part=>part.kind==='pelvis');
  const legs=piece.components.filter(part=>part.kind==='thigh'&&part.denim);
  if(!pelvis||legs.length!==2)return;
  const down=legs[0].direction.clone().add(legs[1].direction).normalize();
  const mesh=new T.Mesh(skirtMesh(),clothMaterial(0xdfc3e6,skirtPrint));
  mesh.position.copy(pelvis.point).addScaledVector(down,-pelvis.half.y*.64);
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0,-1,0),down);
  mesh.scale.set(pelvis.half.x*1.03,piece.cm*.00167,pelvis.half.z*1.14);
  rig.add(mesh);
}
