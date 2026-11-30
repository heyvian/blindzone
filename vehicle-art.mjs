// Normalized coordinates follow the front elevation: x is half the body width,
// y runs from the bottom of the bumper to the leading edge of the hood.
import * as T from 'three';

const artCache = new Map();
export const grilles={
  shield:[.66,.56,.962,.383,5],chevrolet:[.80,.72,.91,.38,4],ford:[.69,.66,.95,.46,2],
  mesh:[.62,.53,.90,.59,3],gmc:[.63,.53,.93,.46,4],honda:[.62,.44,.85,.66,2],
  camry:[.59,.42,.88,.72,2],hex:[.57,.42,.92,.53,3],cascade:[.54,.40,.96,.40,5]
};
export function fasciaArt(kind, tail, rear=false) {
  const key=[kind,tail,rear].join('/');
  if(artCache.has(key)) return artCache.get(key);
  const canvas=document.createElement('canvas');
  canvas.width=1024; canvas.height=512;
  const c=canvas.getContext('2d');
  c.translate(512,512); c.scale(512,-512);
  c.lineJoin='round'; c.lineCap='round';
  function path(points) {
    c.beginPath();
    points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
    c.closePath();
  }
  function fill(points,color,stroke,width=.009) {
    path(points); c.fillStyle=color; c.fill();
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
  }
  function line(points,color,width) {
    c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function oval(x,y,rx,ry,color) {
    c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=color;c.fill();
  }
  function finish(colors) {
    const g=c.createLinearGradient(0,.98,0,.24);
    for(const [t,color] of colors)g.addColorStop(t,color);
    return g;
  }
  const chrome=finish([[0,'#f6fafc'],[.18,'#878e94'],[.34,'#f4f8f9'],[.51,'#56636d'],[.73,'#d4dadd'],[1,'#88949b']]);
  const lens=finish([[0,'#414950'],[.24,'#b2c1c9'],[.34,'#34414d'],[.60,'#747e87'],[1,'#171e25']]);
  function word(s,x,y,width,height,color,italic=false) {
    c.save();c.translate(x,y);c.scale(1,-1);
    c.font=(italic?'italic ':'')+'bold 100px Arial';c.textAlign='center';c.textBaseline='middle';
    c.scale(width/c.measureText(s).width,height/78);c.fillStyle=color;c.fillText(s,0,0);c.restore();
  }
  function badge(x,y,size) {
    c.save();c.translate(x,y);c.scale(size,size);
    if(kind==='shield') {
      const shield=[[-1,.58],[1,.58],[.83,-.26],[0,-.72],[-.83,-.26]];
      fill(shield,'#202226','#e5e9e6',.14);
      for(let i=0;i<4;i++) for(let j=0;j<2;j++) {
        const X=-.77+i*.39,Y=.05+j*.24;
        fill([[X,Y],[X+.33,Y],[X+.33,Y+.17],[X,Y+.17]],['#bd3936','#ddbd60','#6793b3','#c9aa54'][(i+j)%4]);
      }
    } else if(kind==='chevrolet') {
      fill([[-1,.18],[-.28,.18],[-.22,.46],[.47,.46],[.42,.18],[1,.18],[.87,-.18],[.32,-.18],[.26,-.42],[-.46,-.42],[-.40,-.18],[-1.12,-.18]],'#cfa14f','#c6d0d4',.09);
    } else if(kind==='gmc') word('GMC',0,0,2,.79,'#d64c4b');
    else if(kind==='honda') {
      fill([[-.85,.67],[.85,.67],[.72,-.63],[-.72,-.63]],'#23323a','#e3e8e9',.11);
      fill([[-.53,.48],[-.34,.48],[-.21,.04],[.21,.04],[.34,.48],[.53,.48],[.39,-.47],[.23,-.47],[.16,-.17],[-.16,-.17],[-.23,-.47],[-.39,-.47]],'#f2f4f2');
    } else if(kind==='ford'||kind==='mesh'){
      oval(0,0,1,.57,'#c2ced3');oval(0,0,.91,.47,'#1c446b');word('Ford',0,.01,1.43,.54,'#edf3f6',true);
    } else if(kind==='slots') word('Jeep',0,0,1.8,.70,'#e1e4df');
    else {
      oval(0,0,1,.61,'#dce2e5');oval(0,0,.83,.46,kind==='hex'?'#234568':'#27323a');
      if(kind==='hex') for(const [x,y,r] of [[-.40,.10,.17],[.08,-.14,.09],[.16,.21,.085],[.42,.08,.09],[.57,-.15,.08],[.06,-.32,.07]]) {
        fill([[x-r,y],[x-.03,y+.04],[x,y+r],[x+.03,y+.04],[x+r,y],[x+.03,y-.04],[x,y-r],[x-.03,y-.04]],'#ecf1f3');
      } else if(kind==='camry') {oval(0,0,.30,.47,'#e4e7e9');oval(0,.02,.15,.35,'#26343a');}
      else word('H',0,0,1.07,.74,'#e0e5e7',true);
    }
    c.restore();
  }
  if(rear) {
    const plateY=kind==='ford'?.43:.53;
    fill([[-.195,plateY-.096],[.195,plateY-.096],[.216,plateY+.092],[-.216,plateY+.092]],'#3c4650');
    fill([[-.126,plateY-.065],[.126,plateY-.065],[.126,plateY+.055],[-.126,plateY+.055]],'#dfdfcb','#71777a',.005);
    word('BLIND ZONE',0,plateY-.007,.201,.035,'#394450');
    badge(0,.83,.060);
    for(const side of [-1,1]) {
      c.save();c.scale(side,1);
      const p=tail==='blade'?[[.79,.99],[.92,.99],[.93,.25],[.82,.28]]:
        tail==='pillar'?[[.52,.84],[.82,.84],[.85,.99],[.95,.99],[.95,.67],[.60,.68]]:
        tail==='cross'?[[.62,.85],[.89,.85],[.89,.60],[.62,.60]]:
        tail==='truck'||tail==='tall'?[[.73,.93],[.945,.93],[.94,.39],[.75,.43]]:
        [[.48,.88],[.74,.89],[.94,.95],[.935,.67],[.78,.61],[.71,.71],[.55,.73]];
      fill(p,'#9b1925','#481b26',.012);path(p);c.clip();
      for(let i=0;i<6;i++)line([[.45,.68+i*.042],[.76,.68+i*.042],[.97,.75+i*.040]],'#ec4b52',.014);
      if(tail==='blade')line([[.855,.27],[.855,1]],'#ff6568',.038);
      if(tail==='cross')for(const k of [-1,1])line([[.756-k*.09,.63],[.756+k*.09,.82]],'#ffc3a9',.024);
      c.restore();
      line([[side*.60,.11],[side*.89,.13]],'#a92731',.023);
    }
  } else {
    const grille=grilles[kind];
    const intake=kind==='camry'?.68:.56;
    fill([[-intake*.82,.32],[intake*.82,.32],[intake,.12],[-intake,.12]],'#1d252a','#687077',.012);
    for(let i=0;i<3;i++)line([[-intake*.84,.16+i*.047],[intake*.84,.16+i*.047]],'#4b545a',.010);
    if(grille) {
      const [a,b,top,bottom,bars]=grille;
      const mid=bottom+(top-bottom)*.50;
      const outer=[[-a+.05,top],[a-.05,top],[a,top-.045],[a-.02,mid+.02],[b,bottom+.035],[0,bottom],[-b,bottom+.035],[-a+.02,mid+.02],[-a,top-.045]];
      fill(outer,'#172027',chrome,.035);
      c.save();path(outer);c.clip();
      for(let x=-a;x<a;x+=.022)line([[x,bottom],[x+.028,top]],'#46505a',.005);
      for(let y=bottom+.02;y<top;y+=.038)line([[-a,y],[a,y]],'#3e484e',.006);
      for(let i=1;i<=bars;i++) {
        const y=bottom+(top-bottom)*i/(bars+1);
        const thick=kind==='ford'?.067:kind==='shield'?.032:kind==='honda'?.033:.022;
        const points=[[-a,y+.025],[-a*.7,y+.007],[0,y],[a*.7,y+.007],[a,y+.025]];
        line(points,'#59666f',thick);line(points.map(([x,y])=>[x,y+.007]),chrome,thick*.54);
      }
      c.restore();
      badge(0,mid,kind==='gmc'?.126:kind==='chevrolet'?.13:.087);
    } else {
      badge(0,.965,.085);
      for(let i=-3;i<=3;i++) {
        const x=i*.15;
        fill([[x-.043,.85],[x+.043,.85],[x+.048,.82],[x+.040,.52],[x-.040,.52],[x-.048,.82]],'#212930',chrome,.015);
        line([[x-.017,.55],[x-.017,.82]],'#424b51',.014);
      }
    }
    for(const side of [-1,1]) {
      c.save();c.scale(side,1);
      if(kind==='slots'){
        oval(.79,.72,.157,.174,'#333b40');oval(.79,.72,.128,.149,chrome);oval(.79,.72,.102,.123,lens);
        oval(.77,.75,.050,.039,'#e1ebec');
      } else {
        const shape=kind==='shield'?[[.69,.95],[.86,.94],[.92,.87],[.916,.54],[.86,.30],[.81,.33],[.81,.58],[.73,.66]]:
          kind==='ford'?[[.70,.92],[.96,.91],[.96,.50],[.75,.47],[.73,.58],[.85,.61],[.85,.78],[.70,.79]]:
          kind==='gmc'||kind==='chevrolet'?[[.60,.94],[.96,.96],[.96,.59],[.84,.55],[.84,.82],[.65,.80]]:
          [[.50,.84],[.70,.89],[.965,.976],[.95,.79],[.84,.70],[.62,.73]];
        fill(shape,lens,'#323d47',.016);
        c.save();path(shape);c.clip();
        if(kind==='shield'){
          for(let n=0;n<4;n++){oval(.812,.864-n*.067,.054,.032,'#252d34');oval(.81,.87-n*.067,.036,.017,'#e8f0f3');}
          line([[.86,.94],[.893,.83],[.882,.54],[.852,.34]],'#f1fbfb',.030);
        } else {
          for(let j=0;j<3;j++){oval(.68+j*.085,.828+j*.008,.041,.047,'#1f2b35');oval(.68+j*.085,.84+j*.008,.027,.022,'#e7f0f2');}
          line(shape.slice(0,4),'#eff7f7',.020);
          if(kind==='ford'||kind==='gmc')line(shape.slice(2,6),'#e4edf1',.025);
        }
        line([[.94,.78],[.945,.88]],'#dd9947',.018);
        c.restore();
      }
      const fogY=kind==='shield'?.20:.25;
      fill([[.68,fogY+.105],[.90,fogY+.116],[.87,fogY-.068],[.67,fogY-.055]],'#202930','#576066',.010);
      line([[.715,fogY],[.843,fogY+.011]],'#bacbd3',.024);
      c.restore();
    }
  }
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace; texture.anisotropy=4;
  const material=new T.MeshStandardMaterial({map:texture,transparent:true,alphaTest:.35,
    side:T.DoubleSide,roughness:.31,metalness:.26,depthWrite:false});
  artCache.set(key,material);
  return material;
}
