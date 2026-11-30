import * as T from 'three';
import {headIndex,headColor,headTemplates,scalpRows,scalpSides,scalpMin,scalpMax} from './head-data.mjs';

// Reuse shared anatomical topology across age and facial variations. Hair
// uses the corresponding scalp surface so it follows the same proportions.
function unpack(data,unsigned=false){
  const view=new DataView(Uint8Array.from(atob(data),byte=>byte.charCodeAt(0)).buffer);
  return unsigned?Uint16Array.from({length:view.byteLength/2},(_,i)=>view.getUint16(i*2,true)):
    Float32Array.from({length:view.byteLength/2},(_,i)=>view.getInt16(i*2,true)/12000);
}
const triangles=new T.BufferAttribute(unpack(headIndex,true),1);
const colors=new T.BufferAttribute(unpack(headColor),3);
const decoded=new Map(),heads=new Map(),skins=new WeakMap();
function template(index){
  if(!decoded.has(index)){
    const {mesh,scalp,eye}=headTemplates[index];
    decoded.set(index,{mesh:unpack(mesh),scalp:unpack(scalp),eye});
  }
  return decoded.get(index);
}
export function headShape(type,family,adult,expression){
  const key=[type,family,adult,expression].join(':');
  if(!heads.has(key)){
    const child=[1,2,3,4][family%4],older=family%2?6:5;
    const a=template(adult?older:child),b=template(type<2?0:older);
    const amount=adult?0:[.50,.14,.025,.10,.19,.31,.43][type];
    const mix=(first,second)=>Float32Array.from(first,(value,i)=>T.MathUtils.lerp(value,second[i],amount));
    const mesh=mix(a.mesh,b.mesh);
    const brow=expression==='shocked'?.064:0,smile=expression==='laughing'?.037:expression==='worried'?-.027:0;
    if(brow||smile)for(let i=0;i<mesh.length;i+=3){
      const [x,y,z]=mesh.subarray(i,i+3),d=Math.abs(x);
      mesh[i+1]+=brow*Math.max(0,1-Math.abs(d-.31)*4)*Math.max(0,1-Math.abs(y-.075)*5)*Math.max(0,1-Math.abs(z-.65)*5);
      mesh[i+1]+=smile*Math.max(0,1-Math.abs(d-.19)*5)*Math.max(0,1-Math.abs(y+.45)*5)*Math.max(0,1-Math.abs(z-.69)*6);
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.BufferAttribute(mesh,3));
    const beard=adult?Float32Array.from(colors.array,(color,i)=>{
      const j=i-i%3,y=mesh[j+1],z=mesh[j+2];
      const stubble=T.MathUtils.smoothstep(-y,.47,.74)*T.MathUtils.smoothstep(z,.07,.45)*
        (1-T.MathUtils.smoothstep(-y,.89,1.08));
      return color*(1-stubble*(.23+i%3*.025));
    }):null;
    geometry.setAttribute('color',beard?new T.BufferAttribute(beard,3):colors);
    geometry.setIndex(triangles);geometry.computeVertexNormals();geometry.userData.reusable=true;
    heads.set(key,{geometry,scalp:mix(a.scalp,b.scalp),eye:mix(a.eye,b.eye)});
  }
  return heads.get(key);
}
export function scalpPoint(head,y,i){
  const row=T.MathUtils.clamp((y-scalpMin)/(scalpMax-scalpMin)*(scalpRows-1),0,scalpRows-1);
  const low=Math.min(Math.floor(row),scalpRows-2),col=i%scalpSides;
  const from=(low*scalpSides+col)*2,to=from+scalpSides*2;
  return [T.MathUtils.lerp(head.scalp[from],head.scalp[to],row-low),
    T.MathUtils.lerp(head.scalp[from+1],head.scalp[to+1],row-low)];
}
export function headMaterial(skin){
  if(!skins.has(skin)){
    const mat=skin.clone();
    mat.vertexColors=true;mat.side=T.FrontSide;
    skins.set(skin,mat);
  }
  return skins.get(skin);
}
