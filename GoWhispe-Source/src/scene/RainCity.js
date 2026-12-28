import {stormSky,precipitation} from './SceneEvents.js';
import * as T from 'three';

// Original night waterfront, measured in the same millimetres as the circuit.
export function buildRainCity(track,fog) {
  const root=new T.Group();
  root.name='Suzuka | Night crossing';
  root.scale.setScalar(.001);
  const time={value:0},alert={value:0};
  let seed=309;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const path=track.samples.map(s=>s.position.map(n=>n*1000));
  const safe=(x,z,r)=>path.every(([u,,v])=>(x-u)**2+(z-v)**2>(r+34)**2);
  const dummy=new T.Object3D(),batches=new Map();
  const cube=new T.BoxGeometry(),rod=new T.CylinderGeometry(1,1,1,8);
  const steel=new T.MeshStandardMaterial({metalness:.32,roughness:.55});
  const glow=new T.MeshBasicMaterial(),glass=new T.MeshBasicMaterial();
  const pink=0xff3178,cyan=0x27e7f7,amber=0xffad59,lime=0x9ff9cd;
  const lit=[pink,cyan,amber,lime,0xff5140,0xb178ff];
  function piece(g,m,c,x,y,z,w,h,d,angle=0,q=null,parent=root){
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);
    if(q) dummy.quaternion.copy(q);else dummy.rotation.set(0,angle,0);
    dummy.updateMatrix();
    const key=[g.uuid,m.uuid,parent.uuid].join('/');
    if(!batches.has(key))batches.set(key,{g,m,parent,items:[]});
    batches.get(key).items.push([dummy.matrix.clone(),new T.Color(c)]);
  }
  const box=(x,y,z,w,h,d,c,m=steel,a=0,parent=root)=>piece(cube,m,c,x,y,z,w,h,d,a,null,parent);
  function beam(a,b,r,c,m=steel,parent=root){
    const A=new T.Vector3(...a),B=new T.Vector3(...b),mid=A.clone().lerp(B,.5);
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),B.clone().sub(A).normalize());
    piece(rod,m,c,mid.x,mid.y,mid.z,r,A.distanceTo(B),r,0,q,parent);
  }
  // Facade cells are stable in building coordinates, including the rooftop plant.
  glass.onBeforeCompile=s=>{
    s.uniforms.alert=alert;
    s.vertexShader='varying vec3 facade;\n'+s.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nfacade=(instanceMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader='uniform float alert; varying vec3 facade;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 grid=vec2((facade.x+facade.z)*.25,facade.y*.185);
      vec2 f=fract(grid);
      float cell=fract(sin(dot(floor(grid),vec2(4.173,73.14)))*4217.53);
      float line=fract(sin(floor(grid.y)*31.25)*345.13);
      float pane=smoothstep(.08,.19,f.x)*smoothstep(.18,.32,f.y)*(1.-smoothstep(.83,.97,f.y));
      vec3 tint=mix(vec3(.095,.47,.56),vec3(.85,.40,.15),step(.78,cell));
      float light=pane*step(.68,cell*.8+line*.33)*(.1+line*.72);
      diffuseColor.rgb=diffuseColor.rgb*(.4+.48*f.y)+tint*light;
      if(alert>.5){
        float district=step(.55,fract(sin(dot(floor(facade.xz/100.),vec2(38.,17.)))*712.));
        diffuseColor.rgb=vec3(.018,.006,.03)+district*light*vec3(.75,.085,.032);
      }
    `);
  };
  const sky=new T.Mesh(new T.SphereGeometry(5600,40,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,vertexShader:`
    varying vec3 dir;
    void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    uniforms:{alert,weatherTime:time},fragmentShader:`${stormSky} varying vec3 dir;
    void main(){
      vec3 d=normalize(dir);
      vec3 mist=mix(vec3(.025,.113,.14),vec3(.11,.034,.094),.5+.5*sin(d.x*5.+d.z*2.));
      vec3 col=mix(mist,vec3(.005,.012,.034),smoothstep(.04,.78,d.y));
      if(alert>.5)col=front(d,false);
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`}));
  sky.renderOrder=-10;root.add(sky);
  root.add(new T.HemisphereLight(0x9ce6ff,0xb2549b,1.24));
  const key=new T.DirectionalLight(0xccedff,1.28);
  key.position.set(400,640,240);root.add(key);
  const rim=new T.DirectionalLight(0xff417c,1.1);
  rim.position.set(-600,180,-310);root.add(rim);
  box(0,-5,0,3600,9,3600,0x162031);
  for(let i=-11;i<=11;i++){
    for(const side of [-1,1]){
      box(i*91+side*5,0,0,.55,.35,2150,side>0?0x846646:0x427586,glow);
      box(0,.1,i*91+side*5,2150,.35,.6,side>0?0x644454:0x235865,glow);
    }
  }

  // Vertical shop signs, drawn locally so the standalone game needs no fonts or image downloads.
  const words=['夜間営業','青葉通り','中央電器','東都通信','星野写真','深夜食堂','雨音珈琲','光学研究所','湾岸線','映画館','地下鉄','北辰銀行'];
  const signs=words.map((word,i)=>{
    const canvas=document.createElement('canvas');canvas.width=128;canvas.height=512;
    const ctx=canvas.getContext('2d');
    const color='#'+lit[i%lit.length].toString(16).padStart(6,'0');
    ctx.fillStyle='#091222';ctx.fillRect(0,0,128,512);
    if(i%3===1){ctx.fillStyle=color;ctx.fillRect(0,0,128,512);}
    ctx.strokeStyle=color;ctx.lineWidth=4;ctx.strokeRect(6,6,116,500);
    if(i%3===0)ctx.strokeRect(12,12,104,488);
    ctx.fillStyle=i%3===1?'#081326':color;ctx.shadowColor=color;ctx.shadowBlur=i%3===1?0:10;
    ctx.font='bold 79px "Yu Gothic","Microsoft YaHei",sans-serif';
    ctx.textAlign='center';ctx.textBaseline='middle';
    [...word].forEach((ch,j)=>ctx.fillText(ch,64,242+(j-(word.length-1)/2)*86));
    ctx.font='bold 24px Arial';ctx.fillText('N / '+(i+11),64,476);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    const mat=new T.MeshBasicMaterial({map,color:new T.Color(1.6,1.6,1.6)});
    mat.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{alert,weatherTime:time});
      s.fragmentShader='uniform float alert,weatherTime;\n'+s.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        if(alert>.5){
          float strip=floor(vMapUv.y*31.);
          float cut=fract(sin(strip*49.)*51.);
          diffuseColor.rgb*=cut<.34?.012:.61;
          if(cut>.92)diffuseColor.rgb=vec3(.8,.035,.01)*(.6+.3*sin(weatherTime*3.));
        }`);
    };
    return mat;
  });
  const plane=new T.PlaneGeometry();
  function sign(x,y,z,h,angle,i){
    box(x,y,z,h/4+1,h+1,2,0x182634,steel,angle);
    for(const a of [angle,angle+Math.PI]){
      piece(plane,signs[i%signs.length],0xffffff,x+1.1*Math.sin(a),y,z+1.1*Math.cos(a),h/4,h,1,a);
    }
  }
  function tower(x,z,w,h,d){
    const accent=lit[Math.floor(rand()*lit.length)];
    const deep=[0x193349,0x142633,0x26344c,0x243343,0x282841][Math.floor(rand()*5)];
    box(x,h/2,z,w,h,d,deep,glass);
    box(x,h+1,z,w+1,2,d+1,0x394252);
    box(x,h+6,z,w*.58,9,d*.56,0x253649);
    if(Math.sin(x+z)>.2){
      for(let i=1;i<=3;i++)box(x-w*.28,h+9+i*2,z,w*.28,2,d*.28,0x32495f);
      box(x-w*.28,h+16,z,w*.29,.7,d*.29,accent,glow);
    }
    if(rand()<.56){
      beam([x,h,z],[x,h+28,z],.82,0x526473);
      box(x,h+28,z,1.9,2,1.9,0xff243b,glow);
    }
    if(rand()<.46)box(x,h-2,z,w+1,.9,d+1,accent,glow);
    if(rand()<.35)box(x+w/2,h*.68,z-d/2,1,h*.61,1,accent,glow);
    if(Math.hypot(x,z)<760){
      for(let k=-1;k<=1;k++){
        const offset=k*w*.28;
        box(x+offset,h+4,z-d*.32,w*.19,7,d*.21,0x526173);
        box(x+offset,h+8,z-d*.32,w*.14,1,d*.17,0x1c2834);
      }
      for(const side of [-1,1]){
        box(x+side*w*.33,h*.5,z+d*.5,1.4,h,1.8,0x283e51);
        box(x+side*w*.5,h*.5,z+d*.31,2,h,2,0x304855);
      }
      const i=Math.floor(rand()*words.length),H=Math.min(h*.72,43+rand()*47);
      const a=Math.atan2(-x,-z);
      const side=Math.abs(x)>Math.abs(z);
      const face=side?Math.sign(-x)*Math.PI/2:z>0?Math.PI:0;
      sign(x+Math.sin(face)*(w/2+3),Math.min(h*.67,145),z+Math.cos(face)*(d/2+3),H,face,i);
      box(x,13,z,w+2,3,d+2,accent,glow);
      if(rand()<.22)sign(x,h+21,z,39,a,i+3);
      for(let j=1;j<4;j++)box(x-w/2,h*j*.22,z,4,1,d*.89,0x46556b);
    }
  }
  // Reserve open axes for the wheel, broadcast tower and moving train.
  for(let i=-12;i<=12;i++)for(let j=-11;j<=11;j++){
    const x=i*91+45,z=j*91+45;
    if((x>120&&Math.abs(z-174)<60)||Math.hypot(x-274,z-428)<188||Math.hypot(x+408,z-306)<134)continue;
    if(rand()<.11)continue;
    const w=39+rand()*31,d=41+rand()*29;
    if(!safe(x,z,Math.hypot(w,d)/2+6))continue;
    const far=Math.hypot(x,z)>630;
    tower(x,z,w,far?128+rand()*386:67+rand()*196,d);
  }
  // Narrow shopfronts face the racing line at the start, the esses and the return.
  for(let i=8;i<path.length;i+=31){
    const [x,y,z]=path[i], [rx,,rz]=track.samples[i].right;
    const [tx,,tz]=track.samples[i].tangent;
    for(const side of [-1,1]){
      const X=x+rx*side*41,Z=z+rz*side*41;
      if(!safe(X,Z,5)||(X>120&&Math.abs(Z-174)<19))continue;
      if(i>60 && (i>680 && i<1130 ? rand()<.72 : rand()<.26))continue;
      const h=23+rand()*23;
      const c=lit[(i+(side+1))%lit.length];
      beam([X,0,Z],[X,y+h,Z],.74,0x344453);
      sign(X,y+h*.48,Z,h,Math.atan2(-tx-rx*side*.6,-tz-rz*side*.6),Math.floor(i/31)*5+(side+1));
      box(X,y+h+1,Z,2,1.5,2,c,glow);
    }
  }
  // Paired lightboxes frame the downhill approach without narrowing the road.
  sign(447,61,60,43,-2.25,6);
  sign(511,55,106,45,-2.35,11);
  // A red-and-white lattice transmitter on the western skyline.
  const tx=-408,tz=306;
  for(let i=0;i<12;i++){
    const y=i*32,r=56*Math.pow(1-i/12,2.3)+3,r2=56*Math.pow(1-(i+1)/12,2.3)+3;
    const c=i%4<3?0xfc5225:0xffdfb7;
    for(let k=0;k<4;k++){
      const corner=(n,R,Y)=>[tx+R*Math.cos(n*Math.PI/2+.78),Y,tz+R*Math.sin(n*Math.PI/2+.78)];
      beam(corner(k,r,y),corner(k,r2,y+32),2,c,glow);
      beam(corner(k,r,y),corner(k+1,r2,y+32),.9,c,glow);
      beam(corner(k+1,r,y),corner(k,r2,y+32),.9,c,glow);
      beam(corner(k,r,y),corner(k+1,r,y),1,c,glow);
    }
  }
  for(const y of [161,288]){
    const w=y===161?55:30;
    box(tx,y,tz,w,14,w,0x4a1d29,glass);
    for(const j of [-7,7])box(tx,y+j,tz,w+1,2,w+1,amber,glow);
  }
  beam([tx,384,tz],[tx,452,tz],1.7,0xff4333,glow);
  // Ferris wheel faces the S-curves. Cabins counter-rotate on their pivots.
  const wheel=new T.Group();
  wheel.position.set(274,142,428);root.add(wheel);
  const cabins=new T.InstancedMesh(cube,glow,28);
  cabins.frustumCulled=false;
  wheel.add(cabins);
  const tau=Math.PI*2;
  for(const z of [-7,7]){
    for(const r of [105,115]){
      const ring=new T.Mesh(new T.TorusGeometry(r,1,6,96),new T.MeshBasicMaterial({color:r===105?pink:cyan}));
      ring.position.z=z;wheel.add(ring);
    }
    for(const s of [-1,1])beam([274+s*63,0,428+z*3],[274,142,428+z],3.8,0x8195ac);
  }
  for(let i=0;i<28;i++){
    const a=i*tau/28,x=Math.cos(a)*114,y=Math.sin(a)*114;
    beam([0,0,0],[x,y,0],.61,i%2?0x4c8cba:0xff7498,glow,wheel);
    cabins.setColorAt(i,new T.Color(i%3?cyan:pink));
  }
  // Independent light rail across the downhill pit straight.
  const railZ=174;
  for(const x of [189,295,374,565,657,763]){
    if(!safe(x,railZ,7))continue;
    box(x,37,railZ,7,74,10,0x47536a);
    box(x,72,railZ,17,5,22,0x344a61);
  }
  box(490,76,railZ,560,5,21,0x28374a);
  for(const side of [-1,1]){
    box(490,79,railZ+side*5,560,1.3,1.2,0xc4d7ec);
    box(490,76,railZ+side*10.6,560,.75,.5,cyan,glow);
  }
  for(const x of [104,872]){
    box(x,100,railZ,236,38,34,0x293342,glass);
    box(x,105,railZ,237,2,35,pink,glow);
  }
  const train=new T.Group();root.add(train);
  // Flat cabs, articulated short cars, double doors and roof equipment.
  for(let i=0;i<4;i++){
    const x=56*i;
    const car=(dx,y,w,h,d,c,m=steel)=>box(x+dx,y,railZ,w,h,d,c,m,0,train);
    car(0,89,54,15,15,0xc9dfed);
    car(0,91,54.3,8.6,15.5,0x071726);
    car(0,85.3,54.6,2.4,15.7,0x00b5c8,glow);
    car(0,83.6,54.5,.6,15.8,pink,glow);
    car(0,96.3,53,1.3,15.3,0x4684a4);
    car(0,98,17,2.4,11,0x586479);
    for(const side of [-1,1]){
      car(side*17,81.4,9,1.8,13,0x0d1220);
      car(side*13,89,9,14,15.9,0x145567);
      car(side*13,90.8,7.6,7.3,16,0x83eded,glow);
      car(side*13,89,.5,14,16.3,0x112b3c);
      for(const offset of [3.7,21.6]){
        car(side*offset,91,6.5,6.3,15.75,0xffde97,glow);
        if(offset>20)car(side*offset,89.3,2.3,3,15.95,0x474152);
      }
    }
    if(i<3)car(28,89,2,13,12,0x111927);
    if(i===0||i===3){
      const end=i===0?-1:1;
      car(end*27.3,91,1,8,14,0x092739);
      car(end*27.9,94,.5,1.5,7,amber,glow);
      for(const side of [-1,1])box(x+end*27.6,85,railZ+side*5,1,1.7,2,end>0?0xfff5bf:pink,glow,0,train);
    }
  }
  // Cross-braced cable gantries over the market streets.
  for(const i of [93,228,341,517,624,1317]){
    const [x,y,z]=path[i];
    const [rx,,rz]=track.samples[i].right;
    const posts=[-1,1].map(d=>[x+rx*35*d,y+54,z+rz*35*d]);
    if(!posts.every(([X,,Z])=>safe(X,Z,0)))continue;
    for(const [X,Y,Z] of posts)beam([X,0,Z],[X,Y,Z],.8,0x425062);
    for(let k=0;k<4;k++){
      const p=v=>[x+rx*v,y+44+k*2.6+v*v*.0028,z+rz*v];
      for(let j=-35;j<35;j+=10)beam(p(j),p(j+10),.2,0x233848);
    }
  }
  // Hanging utility cables just above the buildings.
  for(let i=-5;i<=5;i++){
    for(let j=0;j<3;j++){
      const z=i*100+j*3;
      for(let k=0;k<12;k++){
        const p=n=>[n*105-630,322+20*Math.cos(n*Math.PI/3)+i*6,z];
        beam(p(k),p(k+1),.55,0x172639);
      }
    }
  }
  for(const {g,m,parent,items} of batches.values()){
    const mesh=new T.InstancedMesh(g,m,items.length);
    items.forEach(([mx,c],i)=>{mesh.setMatrixAt(i,mx);mesh.setColorAt(i,c)});
    parent.add(mesh);
  }
  // Two services keep the crossing busy even on a late start. Share all geometry.
  const following=train.clone();
  root.add(following);
  let lastTime=-Infinity,serviceTime=0;
  // Camera-relative rain. Segments wrap in a bounded volume around the driver.
  const drops=[];
  for(let i=0;i<4300;i++){
    const x=rand()-.5,y=rand()-.5,z=rand()-.5;
    drops.push(x,y,z,x,y,z);
  }
  const rainGeo=new T.BufferGeometry();
  rainGeo.setAttribute('position',new T.Float32BufferAttribute(drops,3));
  const rain=new T.LineSegments(rainGeo,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{time},
    vertexShader:`uniform float time;varying float alpha;
    void main(){
      vec3 p=position;
      vec3 d=vec3(.086,-.48,.073)*time;
      vec3 anchor=p;
      p=(fract(anchor+(d-cameraPosition)/.38+.5)-.5)*.38;
      p+=float(gl_VertexID%2)*vec3(.00094,-.0054,.0008);
      vec3 v=mat3(viewMatrix)*p;
      alpha=.43*smoothstep(.016,.055,-v.z)*(1.-smoothstep(.095,.18,-v.z));
      gl_Position=projectionMatrix*vec4(v,1.);
    }`,
    fragmentShader:`varying float alpha;
      void main(){gl_FragColor=vec4(.36,.68,.91,alpha);}`
  }));
  rain.frustumCulled=false;root.add(rain);
  const ash=precipitation(root,false,time);
  return {root,event(on){
    alert.value=+on;ash.visible=on;
    fog?.color.set(on?0x582035:0x285362);
    key.color.set(on?0xd9caff:0xccedff);
    rim.color.set(on?0xff3415:0xff417c);
    glow.color.set(on?0xe67178:0xffffff);
  },update(t,camera){
    if(ash.visible){
      ash.position.copy(camera.position).multiplyScalar(1000);
      glow.color.setRGB(.78+.2*Math.sin(t*3.),.13,.17);
    }
    time.value=t;
    sky.position.copy(camera.position).multiplyScalar(1000);
    wheel.rotation.z=t*.105;
    for(let i=0;i<28;i++){
      const a=i*tau/28;
      dummy.rotation.set(0,0,-wheel.rotation.z);
      dummy.position.set(114*Math.cos(a)-5*Math.sin(wheel.rotation.z),
        114*Math.sin(a)-5*Math.cos(wheel.rotation.z),0);
      dummy.scale.set(9,9,12);
      dummy.updateMatrix();
      cabins.setMatrixAt(i,dummy.matrix);
    }
    cabins.instanceMatrix.needsUpdate=true;
    if(t-lastTime>1 || t<lastTime) serviceTime=0;
    else serviceTime+=t-lastTime;
    lastTime=t;
    train.position.x=(serviceTime*190+194)%760+16;
    following.position.x=(serviceTime*190+574)%760+16;
  }};
}
