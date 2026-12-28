import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

// All fixtures share the wall's mirrored group. Batch the small fittings by finish.
export function pitStations(set,back,lit){
  const parts=new T.Group(),steel=(color,roughness=.5,metalness=.45)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const alloy=steel(0x434951,.34,.68),dark=steel(0x14181d),cloth=steel(0x242932,.84,0),rubber=steel(0x090c10,.73,.05);
  const lamp=new T.MeshBasicMaterial({color:0x758087}),amber=new T.MeshBasicMaterial({color:0xb86c32});
  function add(parent,geo,mat,x,y,z){
    const mesh=new T.Mesh(geo,mat);mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  }
  const box=(p,m,x,y,z,w,h,d,r)=>add(p,r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),m,x,y,z);
  function wire(p,points,r=.004,m=rubber){
    const curve=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));
    add(p,new T.TubeGeometry(curve,18,r,6,false),m,0,0,0);
  }
  // A single, low-rate atlas. The trace is illustrative, the track outline is sampled.
  const canvas=document.createElement('canvas');canvas.width=1152;canvas.height=192;
  const c=canvas.getContext('2d'),map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const glass=new T.MeshBasicMaterial({map,toneMapped:false});
  const shadow=document.createElement('canvas');shadow.width=shadow.height=64;
  const ctx=shadow.getContext('2d'),grad=ctx.createRadialGradient(32,32,0,32,32,32);
  grad.addColorStop(0,'#000d');grad.addColorStop(1,'#0000');ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);
  const shade=new T.MeshBasicMaterial({map:new T.CanvasTexture(shadow),transparent:true,depthWrite:false});
  function contact(p,x,z,w,d){
    const plane=add(p,new T.PlaneGeometry(w,d),shade,x,.002,z);
    plane.rotation.x=-Math.PI/2;plane.renderOrder=-11;
  }
  for(const x of [-3.64,1.88]){
    box(parts,alloy,x,1.39,back-.18,.065,2.78,.12);
    box(parts,dark,x,1.36,back-.11,.042,2.7,.028);
    for(let j=0;j<7;j++)box(parts,alloy,x,.15+j*.37,back-.085,.058,.018,.025);
  }
  for(const y of [.38,1.17,2.38])box(parts,rubber,-.8,y,back-.265,10,.013,.015);
  for(const z of [back+.2,back+1.25]){
    box(parts,dark,-.9,2.47,z,8,.084,.18);
    for(let i=-3;i<2;i++)box(parts,lamp,i+.22,2.422,z,.76,.008,.075);
  }
  for(const [index,x,turn] of [[0,-3.04,.3],[1,-1.88,.12],[2,1.32,-.24]]){
    const desk=new T.Group();desk.position.set(x,0,back+.68);desk.rotation.y=turn;parts.add(desk);
    contact(desk,0,.1,1.5,.78);
    box(desk,alloy,0,.30,0,1.04,.032,.43,.008);
    box(desk,dark,0,.32,0,1.04,.012,.43);
    box(desk,lit,0,.306,.217,.88,.002,.002);
    box(desk,rubber,0,.23,-.115,.96,.07,.08);
    for(const s of [-1,1]){
      box(desk,dark,.395*s,.15,0,.206,.29,.37,.012);
      box(desk,alloy,.395*s,.022,0,.213,.025,.384);
      for(let j=0;j<10;j++)box(desk,rubber,.395*s,.065+j*.012,.187,.16,.006,.008);
      for(let j=0;j<3;j++)box(desk,j===2?amber:lit,.395*s-.05+j*.02,.249,.188,.009,.005,.005);
      const mx=s*.227;
      box(desk,alloy,mx,.394,-.08,.028,.145,.035);
      box(desk,rubber,mx,.332,-.08,.131,.009,.08);
      const screen=new T.Group();desk.add(screen);screen.position.set(mx,.449,-.056);screen.rotation.y=-s*.14;
      box(screen,rubber,0,0,0,.439,.227,.026,.009);
      box(screen,alloy,0,-.109,.014,.419,.006,.003);
      box(screen,lit,.19,-.109,.017,.009,.003,.002);
      const face=new T.PlaneGeometry(.414,.195),uv=face.attributes.uv;
      for(let i=0;i<4;i++)uv.setX(i,(uv.getX(i)+(index+(s>0?1:0))%3)/3);
      add(screen,face,glass,0,.003,.014);
      wire(desk,[[mx,.44,-.09],[mx+.055,.38,-.15],[mx,.32,-.18],[mx,.24,-.115]]);
    }
    box(desk,rubber,0,.33,.113,.32,.012,.105,.004);
    for(let j=0;j<4;j++)for(let k=0;k<14;k++)
      box(desk,k===13?alloy:cloth,-.143+k*.022,.34,.08+j*.022,.019,.006,.017);
    box(desk,dark,.29,.344,.114,.115,.038,.105,.007);
    for(let i=0;i<4;i++)box(desk,i?alloy:amber,.25+i*.025,.366,.12,.016,.006,.018);
    wire(desk,[[.33,.36,.09],[.33,.42,.09],[.32,.467,.09]],.004,alloy);
    // Headset, suspended by the left return of the console.
    wire(desk,[[-.49,.292,.215],[-.48,.342,.196],[-.426,.358,.195],[-.37,.341,.20],[-.36,.28,.22]],.009,cloth);
    for(const dx of [-.49,-.36])box(desk,rubber,dx,.277,.228,.042,.075,.053,.018);
    wire(desk,[[-.36,.27,.235],[-.344,.246,.269],[-.29,.25,.274]]);
    if(index!==1){
      const seat=new T.Group();desk.add(seat);seat.position.set(index===0?.18:-.10,0,.45);seat.rotation.y=index===0?-.36:.43;
      contact(seat,0,0,.7,.6);
      box(seat,alloy,0,.11,0,.038,.19,.038);
      for(let i=0;i<5;i++){
        const leg=new T.Group();leg.rotation.y=i*Math.PI*.4;seat.add(leg);
        box(leg,alloy,0,.047,.085,.024,.018,.19);
        box(leg,rubber,0,.023,.17,.041,.04,.049,.012);
      }
      box(seat,cloth,0,.205,0,.27,.066,.25,.028);
      box(seat,dark,0,.347,.113,.215,.30,.058,.028).rotation.x=.15;
      box(seat,cloth,0,.508,.14,.18,.081,.063,.026);
      box(seat,alloy,0,.349,.15,.035,.21,.012);
      for(const s of [-1,1]){
        box(seat,cloth,s*.105,.372,.09,.047,.21,.085,.019).rotation.z=-s*.12;
        box(seat,dark,s*.146,.25,0,.022,.108,.022);
        box(seat,rubber,s*.146,.304,0,.033,.024,.135,.01);
      }
    }
  }
  parts.updateMatrixWorld(true);
  const batches=new Map();
  parts.traverse(o=>{
    if(!o.isMesh)return;
    const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry;
    g.applyMatrix4(o.matrixWorld);
    if(!batches.has(o.material))batches.set(o.material,[]);
    batches.get(o.material).push(g);
  });
  for(const [mat,geos] of batches){
    const mesh=new T.Mesh(mergeGeometries(geos),mat);
    if(mat===shade)mesh.renderOrder=-11;
    set.add(mesh);
  }
  let previous,stamp=-1;
  return (now,id,plan)=>{
    const frame=Math.floor(now*5);
    if(previous===id&&stamp===frame)return;
    previous=id;stamp=frame;
    c.fillStyle='#081016';c.fillRect(0,0,1152,192);
    for(let j=0;j<3;j++){
      c.save();c.translate(j*384,0);
      c.font='bold 24px Consolas';c.fillStyle='#a3aeb7';
      c.fillText(['SPEED   /   REF','TYRE   /   STATUS',id.toUpperCase()][j],15,31);
      c.strokeStyle='#26323a';c.lineWidth=2;
      for(let i=0;i<5;i++){c.beginPath();c.moveTo(14,48+i*32);c.lineTo(370,48+i*32);c.stroke()}
      c.strokeStyle=lit.color.getStyle();c.lineWidth=4;c.globalAlpha=.76;
      if(j===0){
        c.beginPath();
        for(let i=0;i<350;i++){const a=i*.044+now*.52;c.lineTo(16+i,105+34*Math.sin(a)+17*Math.sin(2.6*a)+7*Math.sin(5*a))}
        c.stroke();
      }else if(j===1){
        for(let i=0;i<4;i++){
          c.strokeRect(34+i%2*72,57+Math.floor(i/2)*66,34,46);
          c.fillStyle=i===3?'#bc8357':'#668597';c.fillRect(193,57+i*31,108+28*Math.sin(i+now*.35),13);
        }
      }else{
        c.beginPath();for(const [x,y] of plan.line)c.lineTo(16+x*.16,35+y*.15);c.closePath();c.stroke();
      }
      c.restore();
    }
    map.needsUpdate=true;
  };
}
