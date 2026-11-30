import * as T from 'three';

const epsilon=1e-7;

function discSection(matrix,normal,constant) {
  const e=matrix.elements;
  const local=new T.Vector3(
    e[0]*normal.x+e[1]*normal.y+e[2]*normal.z,
    e[4]*normal.x+e[5]*normal.y+e[6]*normal.z,
    e[8]*normal.x+e[9]*normal.y+e[10]*normal.z
  );
  const length=local.length();
  if(length<epsilon) return null;
  const distance=(normal.x*e[12]+normal.y*e[13]+normal.z*e[14]+constant)/length;
  if(Math.abs(distance)>=1) return null;
  local.multiplyScalar(1/length);
  const center=local.clone().multiplyScalar(-distance);
  const tangent=new T.Vector3(Math.abs(local.x)<.8?1:0,Math.abs(local.x)<.8?0:1,0);
  tangent.cross(local).normalize();
  const bitangent=local.clone().cross(tangent);
  const radius=Math.sqrt(1-distance*distance);
  return Array.from({length:24},(_,i)=>{
    const phi=i*Math.PI/12;
    return center.clone().addScaledVector(tangent,radius*Math.cos(phi))
      .addScaledVector(bitangent,radius*Math.sin(phi)).applyMatrix4(matrix);
  });
}

// Clip a segment to a set of half spaces f(point) <= 0.
export function clipInterval(distances,start=0,end=1) {
  for(const [a,b] of distances) {
    if(a>epsilon && b>epsilon) return null;
    if(a<=epsilon && b<=epsilon) continue;
    const cut=a/(a-b);
    if(a>epsilon) start=Math.max(start,cut);
    else end=Math.min(end,cut);
    if(end-start<=epsilon) return null;
  }
  return [start,end];
}
function coverage(a,b,polygon,normal) {
  const distances=polygon.map((p,i)=>{
    const q=polygon[(i+1)%polygon.length];
    const edge=q.clone().sub(p);
    const inward=normal.clone().cross(edge);
    return [inward.dot(p.clone().sub(a))+4*epsilon,inward.dot(p.clone().sub(b))+4*epsilon];
  });
  return clipInterval(distances);
}
export function exposedSegments(polygons,normal,limits) {
  const segments=[];
  for(let i=0;i<polygons.length;i++) {
    const polygon=polygons[i];
    for(let j=0;j<polygon.length;j++) {
      const a=polygon[j], b=polygon[(j+1)%polygon.length];
      const clip=clipInterval(limits.map(({normal:n,constant:c})=>[n.dot(a)+c,n.dot(b)+c]));
      if(!clip) continue;
      let spans=[clip];
      for(let k=0;k<polygons.length && spans.length;k++) {
        if(k===i) continue;
        const covered=coverage(a,b,polygons[k],normal);
        if(!covered) continue;
        spans=spans.flatMap(([start,end])=>{
          if(covered[1]<=start || covered[0]>=end) return [[start,end]];
          const ends=[];
          if(covered[0]-start>epsilon) ends.push([start,covered[0]]);
          if(end-covered[1]>epsilon) ends.push([covered[1],end]);
          return ends;
        });
      }
      for(const [start,end] of spans) segments.push(a.clone().lerp(b,start),a.clone().lerp(b,end));
    }
  }
  return segments;
}

// Each wedge face cuts through the posed components. Take only the exposed
// edge of the union so the player sees one contour at the visibility boundary
// even when the line crosses multiple pieces of clothing or anatomy.
export function traceSilhouette(matrices,planes) {
  return planes.flatMap(({normal,constant},index)=>{
    const polygons=matrices.map(part=>part.rings?profileSection(part,normal,constant):discSection(part.matrix,normal,constant)).filter(Boolean);
    return exposedSegments(polygons,normal,planes.filter((_,i)=>i!==index));
  });
}

function profileSection({matrix,rings},normal,constant){
  const e=matrix.elements,k=normal.x*e[12]+normal.y*e[13]+normal.z*e[14]+constant;
  const n=new T.Vector3(e[0]*normal.x+e[1]*normal.y+e[2]*normal.z,
    e[4]*normal.x+e[5]*normal.y+e[6]*normal.z,e[8]*normal.x+e[9]*normal.y+e[10]*normal.z);
  if(Math.abs(k)>n.length()*1.55)return null;
  const cuts=[],steps=24;
  let prev=null;
  function edge(a,b){
    const da=n.dot(a)+k,db=n.dot(b)+k;
    if((da>0)!==(db>0))cuts.push(a.clone().lerp(b,da/(da-db)).applyMatrix4(matrix));
  }
  for(const [y,w,d,z] of rings){
    const row=Array.from({length:steps},(_,i)=>{
      const a=i*2*Math.PI/steps;return new T.Vector3(w*Math.sin(a),y,d*Math.cos(a)+z);
    });
    for(let i=0;i<steps;i++){
      const j=(i+1)%steps;edge(row[i],row[j]);
      if(prev){edge(prev[i],row[i]);edge(prev[i],row[j]);}
    }
    prev=row;
  }
  if(cuts.length<3)return null;
  const a=new T.Vector3(Math.abs(normal.x)<.8?1:0,Math.abs(normal.x)<.8?0:1,0).cross(normal).normalize();
  const b=normal.clone().cross(a).normalize();
  const vertices=cuts.map(p=>({p,x:p.dot(a),y:p.dot(b)})).sort((p,q)=>p.x-q.x||p.y-q.y);
  const side=(p,q,r)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x);
  function hull(points){
    const h=[];for(const p of points){while(h.length>1&&side(h.at(-2),h.at(-1),p)<=epsilon)h.pop();h.push(p);}
    h.pop();return h;
  }
  const loop=[...hull(vertices),...hull(vertices.reverse())].map(v=>v.p);
  return loop.length>2?loop:null;
}
