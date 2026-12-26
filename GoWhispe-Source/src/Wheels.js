import * as T from 'three';
import {mergeGeometries,toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js';

/* Wheel designs. Each one is a list of blades and rings in fractions of the rim radius,
   so the 3D wheel and its garage icon come from the same numbers.
   S inherits O's gt designs in saved order. Index 0 is always the factory wheel. */
const line=(a,b)=>t=>a+(b-a)*t;
const bow=(a,m,b)=>t=>t<.5?a+(m-a)*t*2:m+(b-m)*(t*2-1);
const fan=(n,make)=>Array.from({length:n},(_,i)=>make(i*2*Math.PI/n,i)).flat();

const sets={
  open:[
    ['Factory'],
    ['Cyclone',{blades:[
      ...fan(12,a=>({a,r:[.3,1],turn:t=>.72*t**1.35,w:bow(.05,.036,.052)})),
      ...fan(12,a=>({a:a+.3,r:[.6,1],turn:t=>.36*t**1.15,w:line(.008,.026),accent:true})),
    ],rings:[[.955,1.03],[.27,.35,true]]}],
    ['Starburst',{blades:[
      ...fan(6,a=>({a,r:[.28,.62],turn:()=>0,w:line(.115,.062)})),
      ...fan(6,a=>[-1,1].map(s=>({a,r:[.56,1],turn:t=>s*.25*t**.85,w:line(.05,.04)}))),
      ...fan(6,a=>({a:a+Math.PI/6,r:[.3,1],turn:()=>0,w:bow(.012,.034,.008),accent:true,depth:-.02})),
    ],rings:[[.955,1.03]],bolts:[12,.99]}],
    ['Lattice',{blades:[
      ...fan(10,a=>[-1,1].map(s=>({a,r:[.3,1],turn:t=>s*.63*t,w:line(.034,.027),depth:s*.007}))),
    ],rings:[[.94,1.03],[.27,.36]],bolts:[30,.985],studs:[10,.655]}],
    ['Halo disc',{blades:[
      ...fan(9,a=>({a,r:[.3,.93],turn:t=>.4*t,w:line(.08,.215),depth:-.012})),
      ...fan(9,a=>({a:a+.36,r:[.42,.92],turn:t=>.4*(t*.76+.17),w:bow(.008,.016,.008),accent:true,depth:.018})),
    ],rings:[[.93,1.03],[.27,.36,true],[.6,.625,true]]}],
  ],
  gt:[
    ['Factory'],
    ['Vortex',{blades:[
      ...fan(10,a=>({a,r:[.2,1],turn:t=>.78*t**1.25,w:bow(.062,.044,.066)})),
      ...fan(10,a=>({a:a+.42,r:[.56,1],turn:t=>.44*t**1.1,w:line(.007,.024),accent:true})),
    ],rings:[[.965,1.025],[.16,.245,true]]}],
    ['Lace',{blades:[
      ...fan(12,a=>[-1,1].map(s=>({a,r:[.2,1],turn:t=>s*.785*t,w:line(.03,.022),depth:s*.007}))),
    ],rings:[[.945,1.025],[.16,.27]],bolts:[36,.985],studs:[12,.467,12,.733]}],
    ['Crown',{blades:[
      ...fan(5,a=>[-1,1].map(s=>({a,r:[.2,1],turn:t=>s*(.2+.17*Math.sin(t*Math.PI*.5)),w:bow(.062,.036,.052)}))),
      ...fan(5,a=>({a,r:[.42,.97],turn:()=>0,w:bow(.006,.05,.006),accent:true,depth:-.018})),
      ...fan(5,a=>[-1,1].map(s=>({a:a+Math.PI/5,r:[.66,1],turn:t=>s*(.2-.2*(1-t)**1.6),w:line(.018,.026)}))),
    ],rings:[[.96,1.025]],bolts:[10,.99],studs:[5,.42]}],
    ['Blossom',{blades:[
      ...fan(8,a=>[-1,1].map(s=>({a,r:[.2,1],turn:t=>s*.375*Math.sin(Math.PI*t**.9)**.8,w:bow(.036,.027,.036)}))),
      ...fan(8,a=>[-1,1].map(s=>({a,r:[.4,.9],turn:t=>s*.17*Math.sin(Math.PI*t),w:line(.012,.018),accent:true}))),
    ],rings:[[.95,1.025],[.16,.25]],bolts:[16,.988]}],
  ],
};
// S: an eight-piece shroud on the original eight spokes, inside the polished lip.
// Sections run from the vent to the perimeter: radius, sweep, depth from h.
const fins={
  sections:[[.605,-.23,-.045],[.625,-.215,-.022],[.725,-.15,.002],
    [.852,-.018,.016],[.918,.072,.009],[.935,.095,-.007]],
  // Fraction of one sector. Leave a narrow reveal between adjacent covers.
  edges:[.025,.05,.13,.21,.31,.41,.51,.61,.71,.81,.875,.905,.95,.975],
};
sets.shark=[...sets.gt,['Aero fins',{cover:fins}]];

// Slots 0–4 remain compatible with the original garage. Each chassis then
// has its own series. The same curves drive the metalwork and the picker.
export const classicWheelCount=sets.open.length-1;
const straight=()=>0;
const fork=(a,r,angle,w)=>[-1,1].map(s=>({a,r,turn:t=>s*angle(t),w}));

// G: short, stiff spokes, a directional three-arm rim and a vented disc.
sets.petrol=[...sets.open,
  ['Sprint five',{blades:[
    ...fan(5,a=>({a,r:[.29,.98],turn:t=>.17*t,w:bow(.152,.088,.137)})),
    ...fan(5,a=>({a:a+.065,r:[.52,.94],turn:t=>.10*t,w:line(.009,.046),accent:true,depth:.013})),
  ],rings:[[.29,.385],[.93,1.025],[.892,.93,true]]}],
  ['Delta',{blades:[
    ...fan(3,a=>fork(a,[.29,.955],bow(.145,.21,.38),bow(.094,.125,.084))),
    ...fan(3,a=>({a,r:[.31,.67],turn:straight,w:line(.08,.022),accent:true,depth:.014})),
  ],rings:[[.29,.39],[.89,1.025],[.852,.89,true]],bolts:[12,.956]}],
  ['Rotor',{blades:[
    ...fan(14,a=>({a,r:[.46,.932],turn:t=>.31*t,w:line(.076,.092)})),
    ...fan(7,a=>({a,r:[.54,.88],turn:line(.053,.275),w:line(.036,.013),accent:true,depth:.013})),
  ],rings:[[.28,.49],[.49,.526,true],[.885,1.025]],bolts:[7,.96]}],
];

// H: six hollow petals around the centre lock, or a swept double fan.
sets.hybrid=[...sets.open,
  ['Gesang',{blades:[
    ...fan(6,a=>fork(a,[.302,.955],t=>.325*Math.sin(Math.PI*t),bow(.055,.037,.055))),
    ...fan(6,a=>({a,r:[.31,.77],turn:straight,w:bow(.024,.05,.008),accent:true,depth:.008})),
  ],rings:[[.266,.363,true],[.92,1.025]],studs:[6,.93]}],
  ['Tidal arc',{blades:[
    ...fan(9,a=>({a,r:[.28,.94],turn:t=>.84*t**1.5,w:bow(.09,.046,.078)})),
    ...fan(9,a=>({a:a+.26,r:[.36,.935],turn:t=>.60*t**1.55,w:line(.015,.036),accent:true})),
  ],rings:[[.27,.36],[.89,.965],[.965,1.022,true]]}],
];

// O: a broad machined face, split Y spokes, a two-piece cross lace and
// long vanes swept back from the hub. Keep a polished step at the lip.
sets.coupe=[...sets.gt,
  ['Grand five',{blades:[
    ...fan(5,a=>({a,r:[.18,.966],turn:straight,w:bow(.12,.098,.158)})),
    ...fan(5,a=>fork(a,[.42,.92],line(.056,.108),line(.012,.022)).map(b=>({...b,accent:true,depth:.012}))),
  ],rings:[[.16,.267],[.902,.974],[.974,1.024,true]]}],
  ['Wishbone',{blades:[
    ...fan(7,a=>({a,r:[.16,.61],turn:straight,w:line(.079,.048)})),
    ...fan(7,a=>fork(a,[.53,.966],t=>.238*t**1.16,line(.047,.032))),
  ],rings:[[.163,.242,true],[.94,1.025]],bolts:[14,.979]}],
  ['Heritage mesh',{blades:[
    ...fan(10,a=>fork(a,[.21,.87],line(0,.942),line(.034,.022)).map((b,i)=>({...b,depth:i ? .009 : -.009}))),
  ],rings:[[.15,.273],[.273,.302,true],[.82,.91],[.91,1.024,true]],bolts:[30,.865]}],
  ['Long sweep',{blades:[
    ...fan(8,a=>({a,r:[.18,.958],turn:t=>.5*(2*t-t*t),w:bow(.062,.104,.058)})),
    ...fan(8,a=>({a:a+.235,r:[.38,.94],turn:t=>.27*(2*t-t*t)+.095,w:line(.009,.038),accent:true,depth:.012})),
  ],rings:[[.155,.248],[.924,.985],[.985,1.025,true]]}],
];
export const wheelNames=kind=>sets[kind].map(s=>s[0]);
export const coversStock=(kind,style)=>!!sets[kind][style][1]?.cover;

// Surface point of a blade: t runs hub to lip, u across its width.
function track(b,t,R=1){
  const at=k=>{const r=(b.r[0]+(b.r[1]-b.r[0])*k)*R,a=b.a+b.turn(k);return [r*Math.sin(a),r*Math.cos(a)]};
  const [z,y]=at(t),[z0,y0]=at(Math.max(0,t-.02)),[z1,y1]=at(Math.min(1,t+.02));
  const l=Math.hypot(z1-z0,y1-y0);
  return {z,y,nz:(y1-y0)/l,ny:-(z1-z0)/l};
}
const STEPS=16;
function blade(b,R,face,thick){
  const rows=[];
  for(let i=0;i<=STEPS;i++){
    const t=i/STEPS,p=track(b,t,R),w=Math.max(b.w(t)*R,.004),c=Math.min(w*.42,.022*R);
    const f=face((b.r[0]+(b.r[1]-b.r[0])*t))+(b.depth??0)*R;
    rows.push([[-w,f-thick],[-w,f-c],[-w+c,f],[w-c,f],[w,f-c],[w,f-thick]].map(([u,x])=>[x,p.y+p.ny*u,p.z+p.nz*u]));
  }
  const out=[];
  const quad=(a,b,c,d)=>out.push(...a,...b,...c,...a,...c,...d);
  for(let i=0;i<STEPS;i++)for(let j=0;j<5;j++)quad(rows[i][j],rows[i][j+1],rows[i+1][j+1],rows[i+1][j]);
  return out;
}
function turn(profile,seg=72){
  const out=[];
  for(let k=0;k<seg;k++){
    const a=k*2*Math.PI/seg,b=(k+1)*2*Math.PI/seg;
    for(let i=0;i<profile.length;i++){
      const [x0,r0]=profile[i],[x1,r1]=profile[(i+1)%profile.length];
      const p=[x0,r0*Math.cos(a),r0*Math.sin(a)],q=[x1,r1*Math.cos(a),r1*Math.sin(a)];
      const s=[x1,r1*Math.cos(b),r1*Math.sin(b)],u=[x0,r0*Math.cos(b),r0*Math.sin(b)];
      out.push(...p,...q,...s,...p,...s,...u);
    }
  }
  return out;
}
function studs(n,r,size,x,off=0){
  const out=[];
  for(let i=0;i<n;i++){
    const a=i*2*Math.PI/n+off,cy=r*Math.cos(a),cz=r*Math.sin(a);
    const g=new T.CylinderGeometry(size*.72,size,size*.9,8).rotateZ(-Math.PI/2).translate(x,cy,cz).toNonIndexed();
    out.push(...g.attributes.position.array);g.dispose();
  }
  return out;
}
function solid(points,mirror){
  if(mirror)for(let i=0;i<points.length;i+=9){
    // Reflect across the wheel plane and swap two corners to keep faces outward.
    for(let j=0;j<9;j+=3)points[i+j]*=-1;
    for(let j=0;j<3;j++)[points[i+3+j],points[i+6+j]]=[points[i+6+j],points[i+3+j]];
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  return toCreasedNormals(g,.6);
}
// Every triangle above is wound for an outward +x face; check the sign once and flip if needed.
function outward(points){
  for(let i=0;i<points.length;i+=9)for(let j=0;j<3;j++)[points[i+3+j],points[i+6+j]]=[points[i+6+j],points[i+3+j]];
  return points;
}

const cache=new Map();
// The swept edge and two metal inlays follow the same surface. No coplanar decals.
function coverGeometry({sections,edges},R,h,d){
  const main=[],trim=[],pitch=Math.PI/4;
  const quad=(out,a,b,c,e)=>out.push(...a,...b,...c,...a,...c,...e);
  for(let k=0;k<8;k++){
    const point=(i,j,back)=>{
      const [r,sweep,x]=sections[i],u=edges[j],a=(k+u)*pitch+sweep;
      const bevel=j===0||j===edges.length-1 ? .018 : 0;
      const depth=back ? -.115 : x+.013*(1-u)-bevel;
      return [h+depth,r*R*Math.cos(a),r*R*Math.sin(a)];
    };
    for(let i=0;i<sections.length-1;i++)for(let j=0;j<edges.length-1;j++){
      const [a,b,c,e]=[point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1)];
      const [A,B,C,E]=[point(i,j,true),point(i+1,j,true),point(i+1,j+1,true),point(i,j+1,true)];
      const inlay=(j===1&&i>=1&&i<=3)||(j===11&&i>=2&&i<=3);
      quad(inlay?trim:main,a,b,c,e);
      quad(main,A,E,C,B);
      if(!i)quad(main,A,a,e,E);
      if(i===sections.length-2)quad(main,B,C,c,b);
      if(!j)quad(main,A,B,b,a);
      if(j===edges.length-2)quad(main,E,e,c,C);
    }
  }
  return {main:solid(main,d<0),trim:solid(trim,d<0)};
}

// R rim radius, h half tyre width, d side (+1 or -1).
export function wheelGeometry(kind,style,R,h,d){
  const key=[kind,style,R.toFixed(3),h,d].join();
  if(cache.has(key))return cache.get(key);
  const spec=sets[kind][style][1],gt=kind==='gt'||kind==='coupe'||kind==='shark';
  if(spec.cover){
    const result=coverGeometry(spec.cover,R,h,d);
    cache.set(key,result);
    return result;
  }
  const thick=gt?.085:.062;
  // Gently dished: the hub sits deeper than the lip. The caliper fills the space behind.
  const face=r=>h+(gt?.004+.05*r**2:.004+.026*r**2);
  const main=[],trim=[];
  for(const b of spec.blades)(b.accent?trim:main).push(...outward(blade(b,R,face,thick)));
  for(const [r0,r1,accent] of spec.rings){
    const f=face(r1)+.012*R,c=Math.min((r1-r0)*.3,.02)*R;
    (accent?trim:main).push(...outward(turn([[f-thick,r0*R],[f-c,r0*R],[f,r0*R+c],[f,r1*R-c],[f-c,r1*R],[f-thick,r1*R]].reverse())));
  }
  if(spec.bolts)trim.push(...studs(spec.bolts[0],spec.bolts[1]*R,.017*R,face(1)+.02*R));
  for(let i=0;i<(spec.studs?.length??0);i+=2)trim.push(...studs(spec.studs[i],spec.studs[i+1]*R,.026*R,face(spec.studs[i+1])+.012*R,Math.PI/spec.studs[i]*(sets[kind][style][0]==='Crown'?0:1)));
  const result={main:solid(main,d<0),trim:trim.length?solid(trim,d<0):null};
  cache.set(key,result);
  return result;
}

// Garage button picture drawn from the same blades.
export function wheelIcon(kind,style){
  const spec=sets[kind][style][1];
  const factory=kind==='shark'
    ?{blades:fan(8,a=>({a:a+Math.PI/8,r:[.2,.95],turn:()=>0,w:line(.1,.07)})),rings:[[.93,1.03]]}
    :kind==='hybrid'
    ?{blades:fan(6,a=>fork(a,[.23,.93],line(0,.09),line(.04,.045))),rings:[[.71,1.03]]}
    :kind==='gt'||kind==='coupe'
    ?{blades:fan(5,a=>[-1,1].map(s=>({a,r:[.2,1],turn:t=>s*(.05+.17*t),w:line(.08,.04)}))),rings:[[.95,1.03]]}
    :{blades:fan(10,a=>({a,r:[.3,1],turn:t=>.21*t,w:line(.055,.055)})),rings:[[.95,1.03]]};
  const {blades,rings,bolts}=spec?.cover?factory:spec??factory;
  if(spec?.cover){
    const rows=spec.cover.sections;
    rings.push([rows[0][0],rows.at(-1)[0]]);
    blades.push(...fan(8,a=>({a,r:[rows[0][0],rows.at(-1)[0]],turn:line(rows[0][1],rows.at(-1)[1]),w:line(.035,.065),accent:true})));
  }
  const n=v=>(v*24).toFixed(1);
  const shape=b=>{
    const l=[],r=[];
    for(let i=0;i<=8;i++){const p=track(b,i/8),w=b.w(i/8);l.push(n(p.z+p.nz*w)+' '+n(-p.y-p.ny*w));r.unshift(n(p.z-p.nz*w)+' '+n(-p.y+p.ny*w))}
    return 'M'+l.concat(r).join('L')+'Z';
  };
  const path=accent=>blades.filter(b=>!!b.accent===accent).map(shape).join('');
  const accents=`<path class="trim" d="${path(true)}"/>`;
  const bands=rings.map(([a,b,c])=>`<circle r="${n((a+b)/2)}" class="${c?'trim':'face'} ring" stroke-width="${n(b-a)}"/>`).join('');
  return `<svg viewBox="-28 -28 56 56" aria-hidden="true"><circle r="26.500" class="tyre"/><path class="face" d="${path(false)}"/>${spec?.cover?bands+accents:accents+bands}${bolts?`<circle r="${n(bolts[1])}" class="bolts" stroke-dasharray="1 ${(2*Math.PI*bolts[1]*24/bolts[0]-1).toFixed(3)}"/>`:''}<circle r="${['open','petrol','hybrid'].includes(kind)?5:3.6}" class="hub"/></svg>`;
}

// Fixed multi-piston caliper: a chamfered arc with piston bosses, cooling slots and lettering.
let script;
function lettering(){
  if(script)return script;
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;
  const c=canvas.getContext('2d');
  c.font='italic 900 78px Arial,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff';
  c.fillText('GoWhispe',256,52,490);
  const map=new T.CanvasTexture(canvas);map.anisotropy=8;map.colorSpace=T.SRGBColorSpace;
  return script=new T.MeshStandardMaterial({map,alphaTest:.45,roughness:.4,metalness:.1});
}
// side: +1 when the caliper sits ahead of the axle, -1 behind it.
export function buildCaliper(gt,R,h,d,side,paint){
  const r0=(gt?.55:.66)*R,r1=(gt?.89:.985)*R,x0=h-(gt?.44:.215),x1=h-(gt?.128:.07),span=gt?.62:.66,c=.03*R;
  const group=new T.Group(),N=20,out=[];
  const section=[[x0,r0],[x1-c,r0],[x1,r0+c],[x1,r1-c],[x1-c,r1],[x0,r1]];
  const point=([x,r],a)=>[x,r*Math.sin(a),r*Math.cos(a)];
  const quad=(p,q,s,u)=>out.push(...p,...q,...s,...p,...s,...u);
  for(let i=0;i<N;i++){
    const a=-span+2*span*i/N,b=-span+2*span*(i+1)/N;
    for(let j=0;j<6;j++){const k=(j+1)%6;quad(point(section[j],a),point(section[k],a),point(section[k],b),point(section[j],b))}
  }
  for(const [a,flip] of [[-span,false],[span,true]])for(let j=1;j<5;j++){
    const tri=[section[0],section[j],section[j+1]].map(p=>point(p,a));
    out.push(...(flip?tri:tri.reverse()).flat());
  }
  // Mirror to the right side of the car and to the right side of the axle.
  const place=g=>{
    const m=new T.Matrix4().makeScale(d,1,side);
    g.applyMatrix4(m);
    if(d*side<0){const p=g.attributes.position.array;for(let i=0;i<p.length;i+=9)for(let j=0;j<3;j++)[p[i+3+j],p[i+6+j]]=[p[i+6+j],p[i+3+j]]}
    return toCreasedNormals(g,.5);
  };
  const raw=new T.BufferGeometry();raw.setAttribute('position',new T.Float32BufferAttribute(out,3));
  const body=new T.Mesh(place(raw),paint);
  const bosses=[],slots=[];
  const mid=(r0+r1)/2;
  const bare=g=>{const n=g.toNonIndexed();n.deleteAttribute('uv');n.deleteAttribute('normal');g.dispose();return n};
  for(const a of [-.78,.78]){
    const y=mid*Math.sin(a*span),z=mid*Math.cos(a*span),s=(r1-r0)*.25;
    bosses.push(bare(new T.CylinderGeometry(s*.8,s,.03*R,20).rotateZ(-Math.PI/2).translate(x1+.008*R,y,z)));
    slots.push(bare(new T.CylinderGeometry(s*.42,s*.42,.034*R,6).rotateZ(-Math.PI/2).translate(x1+.012*R,y,z)));
  }
  const metal=new T.Mesh(place(mergeGeometries(bosses)),new T.MeshStandardMaterial({color:0xc9ced6,metalness:.8,roughness:.25}));
  const dark=new T.Mesh(place(mergeGeometries(slots)),new T.MeshStandardMaterial({color:0x15171b,metalness:.4,roughness:.5}));
  const long=mid*span*1.1;
  const text=new T.Mesh(new T.PlaneGeometry(long,long*.1875),lettering());
  // Lettering runs along the arc and reads upright from outside on both sides.
  text.rotation.set(0,d*Math.PI/2,0);
  text.rotateZ(-d*side*Math.PI/2);
  text.position.set(d*(x1+.006),0,side*mid);
  group.add(body,metal,dark,text);
  group.traverse(m=>{m.userData.finishOption=true});
  return group;
}
