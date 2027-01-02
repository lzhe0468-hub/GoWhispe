import {stormSky,buildGulfStorm} from './GulfStorm.js';
import {buildGulfLandmarks,taken} from './GulfLandmarks.js';
import * as T from 'three';

// A fictional Gulf waterfront. Geometry is authored in millimetres, like the track.
export function buildGulfCity(track,fog) {
  const root=new T.Group();
  root.name='Shadow | Gulf at dusk';
  root.scale.setScalar(.001);
  let seed=404;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const tau=Math.PI*2;
  const clock={value:0},alert={value:0},flash={value:0},strike={value:new T.Vector3(1,0,0)};
  const vertex=`
    varying vec3 world;
    void main(){
      world=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`;
  function surface(geo,body,sky=false){
    const mat=new T.ShaderMaterial({vertexShader:vertex,side:sky?T.BackSide:T.DoubleSide,
      depthWrite:!sky,uniforms:{time:clock,alert,flash,strike},fragmentShader:`
      uniform float time,alert;
      ${stormSky}
      varying vec3 world;
      void main(){
        vec3 ray=normalize(world-cameraPosition);
        vec3 sun=normalize(vec3(-.23,.105,1.));
        ${body}
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
    const mesh=new T.Mesh(geo,mat);
    root.add(mesh);
    return mesh;
  }
  const sky=surface(new T.SphereGeometry(6000,48,24),`
    float h=max(0.,ray.y);
    float d=length(ray-sun);
    vec3 col=mix(vec3(1.32,.35,.12),vec3(.23,.105,.32),smoothstep(.0,.29,h));
    col=mix(col,vec3(.034,.075,.235),smoothstep(.22,.83,h));
    float veil=sin(h*127.+ray.x*5.)*.5+sin(h*63.+ray.z*9.)*.5;
    col+=vec3(.21,.085,.055)*smoothstep(.35,.95,veil)*(1.-smoothstep(.15,.52,h));
    col+=vec3(1.,.4,.085)*(.015/(.013+d*d)+7.*(1.-smoothstep(.044,.046,d)));
    if(alert>.5)col=stormFront(ray);
  `,true);
  sky.renderOrder=-10;
  const sea=surface(new T.PlaneGeometry(8800,8800),`
    vec2 p=world.xz;
    p.y+=.014*sin(p.x*32.+p.y*11.)+.008*sin(p.x*51.-p.y*29.);
    float wave=sin(p.y*306.+sin(p.x*122.+time)*2.+time*1.6)
        +.6*sin(p.y*527.+p.x*56.-time*2.)+.5*sin(p.y*191.+p.x*97.+time);
    float horizon=pow(1.-abs(ray.y),4.);
    vec3 col=mix(vec3(.009,.112,.16),vec3(.45,.28,.38),horizon);
    col+=vec3(.008,.022,.032)*wave;
    float glint=abs(ray.x+.23+wave*.056);
    col+=vec3(2.,.78,.20)*exp(-glint*12.)*max(0.,ray.z)*(.23+smoothstep(.4,1.65,wave));
    col+=vec3(.05,.13,.18)*smoothstep(1.42,2.,wave);
    vec3 haze=vec3(1.32,.35,.12)+vec3(1.,.4,.085)*(.015/(.013+dot(ray-sun,ray-sun)));
    col=mix(col,haze,smoothstep(1.25,3.55,length(world.xz)));
    if(alert>.5){
      // Short steep seas under the wind: dark backs, torn white crests in long streaks, the whole surface pocked by rain.
      vec2 w=world.xz*11.,along=vec2(dot(w,vec2(.86,.51)),dot(w,vec2(-.51,.86)));float far=length(world.xz-cameraPosition.xz);
      float heave=fxFbm(along*vec2(1.15,.42)+vec2(-time*.75,time*.05)),chop=fxFbm(along*vec2(3.6,1.5)+vec2(-time*1.5,heave*2.));
      float steep=heave*.62+chop*.46,streak=fxFbm(along*vec2(1.3,9.)+vec2(-time*.9,0.));
      float foam=smoothstep(.575,.70,steep+.10*streak)*(.45+.75*fxNoise(w*9.+time))+.30*smoothstep(.60,.82,streak)*smoothstep(.46,.62,steep);
      col=mix(vec3(.010,.032,.040),vec3(.055,.115,.125),smoothstep(.34,.66,steep))+vec3(.16,.20,.215)*horizon*(.55+.6*steep);
      col=mix(col,vec3(.52,.60,.62),clamp(foam,0.,1.)*(1.-smoothstep(.9,2.6,far)));
      col+=vec3(.05,.06,.065)*step(.965,fxHash(floor(world.xz*620.)+floor(time*13.)))*(1.-smoothstep(.10,.45,far));
      col+=vec3(.45,.55,.85)*flash*(.06+.55*horizon*pow(max(0.,dot(normalize(vec3(ray.x,0.,ray.z)),strike)),3.)+.14*chop);
      col=mix(col,vec3(.200,.255,.272)+vec3(.35,.42,.6)*flash*.3,smoothstep(.55,2.3,length(world.xz)));
    }
  `);
  sea.rotation.x=-Math.PI/2;
  sea.position.y=-1;
  const air=new T.HemisphereLight(0xffe8fb,0x987489,1.18);root.add(air);
  const sun=new T.DirectionalLight(0xffc184,1.9);
  sun.position.set(-500,510,970);
  sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-1.14,right:1.14,bottom:-1.14,top:1.14,near:.025,far:3});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias=-.00035;
  sun.shadow.normalBias=.0007;
  sun.shadow.autoUpdate=false;
  sun.shadow.needsUpdate=true;
  root.add(sun);
  const fill=new T.DirectionalLight(0xa2cbff,.67);
  fill.position.set(370,280,-440);
  root.add(fill);

  // Batch repeated buildings and ornaments by geometry, not by district.
  const batches=new Map(),dummy=new T.Object3D();
  const cube=new T.BoxGeometry(),round=new T.CylinderGeometry(1,1,1,24);
  const ball=new T.SphereGeometry(1,20,14),cone=new T.CylinderGeometry(.06,1,1,16);
  const arch=new T.Shape();
  arch.moveTo(-.5,0);arch.lineTo(-.5,1);arch.lineTo(.5,1);arch.lineTo(.5,0);
  arch.lineTo(.39,0);arch.lineTo(.39,.48);
  arch.bezierCurveTo(.39,.70,.15,.81,0,.89);
  arch.bezierCurveTo(-.15,.81,-.39,.70,-.39,.48);
  arch.lineTo(-.39,0);arch.closePath();
  const arcade=new T.ExtrudeGeometry(arch,{depth:1,bevelEnabled:false,curveSegments:6});
  arcade.translate(0,0,-.5);
  const profile=[[0,0],[.91,0],[1,.22],[.98,.45],[.87,.62],[.67,.75],[.4,.86],[.14,.95],[0,1.06]];
  const domeGeo=new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),40);
  const solid=new T.MeshStandardMaterial({roughness:.69});
  const bright=new T.MeshBasicMaterial();
  let base=0,hush=false; // hush: a house is thought out but not built, so that all others stay as they were
  function add(g,c,x,y,z,w,h,d,ry=0,rz=0,mat=solid,rx=0){
    if(hush)return;
    if(!batches.has(g))batches.set(g,new Map());
    const m=batches.get(g);
    if(!m.has(mat))m.set(mat,[]);
    dummy.position.set(x,y+base,z);dummy.rotation.set(rx,ry,rz,'YXZ');
    dummy.scale.set(w,h,d);dummy.updateMatrix();
    m.get(mat).push([dummy.matrix.clone(),new T.Color(c)]);
  }
  const box=(x,y,z,w,h,d,c,mat=solid,ry=0)=>add(cube,c,x,y+h/2,z,w,h,d,ry,0,mat);
  const cyl=(x,y,z,r,h,c,mat=solid)=>add(round,c,x,y+h/2,z,r,h,r,0,0,mat);
  const ivory=0xfff4dc,gold=0xd39942,light=0xffcf77,teal=0x66f7ee;
  const path=track.samples.map(s=>s.position.map(n=>n*1000));
  const free=(x,z,r)=>path.every(([u,,v])=>(x-u)**2+(z-v)**2>(r+32)**2);
  // The canal divides the old city and the marina. Keep the road corridor open.
  box(-625,-18,0,1020,20,1630,0xd09a69);
  box(590,-19,-384,1050,21,820,0xb88462);
  box(865,-19,340,600,21,680,0xaf785a);
  box(-122,2,0,14,2,1630,0xf4d7aa);
  box(72,2,-384,14,2,820,0xf4d7aa);
  for(const [x,z,w,d] of [[-112,0,2,1630],[63,-384,2,820],[315,28,500,2],[563,316,2,580]]){
    box(x,1,z,w,2,d,light,bright);
  }
  // A ring of dry mountains round the harbour: one height field with ridges, ribs and gullies, cut by a gap towards the sun.
  {
    const hash=(x,y)=>{const v=Math.sin(x*127.1+y*311.7)*43758.5453;return v-Math.floor(v)};
    const noise=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,p=u*u*(3-2*u),q=v*v*(3-2*v);
      return (hash(i,j)*(1-p)+hash(i+1,j)*p)*(1-q)+(hash(i,j+1)*(1-p)+hash(i+1,j+1)*p)*q};
    const ridge=(x,y,n)=>{let sum=0,w=.55,keep=1;for(let k=0;k<n;k++){const v=(1-Math.abs(2*noise(x,y)-1))**2*keep;sum+=w*v;keep=Math.min(1,v*1.7);x=x*2.03+7.1;y=y*2.03+3.7;w*=.5}return sum};
    const step=(a,b,v)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t)};
    const spokes=520,rings=54,at=[],index=[],tint=[];
    for(let j=0;j<=rings;j++)for(let i=0;i<=spokes;i++){
      const a=tau*(i%spokes)/spokes,wave=60*noise(Math.cos(a)*3+5,Math.sin(a)*3+5),r=930+wave+(j/rings)**1.25*1500;
      const x=r*Math.cos(a),z=r*Math.sin(a),crest=ridge(x/520+3.1,z/520+8.4,6),ribs=ridge(x/150+1.7,z/150,3);
      const rise=step(930+wave,1370+wave,r)*(1-.35*step(1750,2430,r)),gap=1-.62*Math.exp(-(((Math.atan2(x,z)+.23+Math.PI*3)%tau-Math.PI)**2)/.05);
      at.push(x,-30+rise*gap*(95+470*crest+70*ribs)+(j===0?-25:0),z);
      const pale=noise(x/90,z/90)*.5+noise(x/27,z/27)*.5;tint.push(pale,crest,ribs);
      if(i&&j){const k=j*(spokes+1)+i;index.push(k-spokes-2,k-spokes-1,k-1,k-spokes-1,k,k-1)}
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(at,3));geo.setAttribute('rock',new T.Float32BufferAttribute(tint,3));geo.setIndex(index);geo.computeVertexNormals();
    // The first and the last spoke are the same place.
    const nn=geo.attributes.normal;for(let j=0;j<=rings;j++){const p=j*(spokes+1),q=p+spokes;nn.setXYZ(q,nn.getX(p),nn.getY(p),nn.getZ(p))}
    const rock=new T.Mesh(geo,new T.MeshStandardMaterial({color:0xffffff,roughness:1,side:T.DoubleSide}));
    rock.material.onBeforeCompile=s=>{
      s.uniforms.alert=alert;
      s.vertexShader='attribute vec3 rock;varying vec3 cliff,seam,up;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncliff=position;seam=rock;up=normal;');
      s.fragmentShader='uniform float alert;varying vec3 cliff,seam,up;\n'+s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        // Limestone over red marl. The beds dip a little and only show where the face is steep, scree lies on the rest.
        float steep=1.-smoothstep(.45,.88,normalize(up).y),bed=cliff.y*.017+cliff.x*.0021+cliff.z*.0014+seam.x*2.6+seam.y*.8;
        float line=smoothstep(.12,.46,abs(fract(bed)-.5))*.7+.3*seam.z;
        vec3 face=mix(vec3(.300,.168,.128),vec3(.470,.292,.212),seam.x)*(1.-.30*line*steep);
        vec3 scree=mix(vec3(.430,.282,.205),vec3(.545,.392,.290),seam.x);
        diffuseColor.rgb=mix(scree,face,steep)*(.80+.35*seam.z);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.30,.33,.37),alert);`);
    };
    rock.name='Mountains';root.add(rock);
  }
  function block(x,z,w,h,d){
    const c=[0xd8a26e,0xe9bb8c,0xb87b59,0xf2d6aa][Math.floor(random()*4)];
    box(x,2,z,w,h,d,c);
    box(x+w/2+.1,h*.55,z,1,10,5,0x906249);
    box(x-w/2-.1,h*.55,z,1,10,5,0x906249);
    box(x,2+h,z,w+3,3,d+3,ivory);
    box(x,5+h,z,w*.55,6,d*.55,c);
    for(let j=0;j<3;j++){
      const u=(j-1)*w*.26;
      box(x+u,h*.55,z+d/2+.2,4,9,1,light,bright);
      box(x+u,h*.55,z-d/2-.2,4,9,1,0x634854);
    }
  }
  for(let i=0;i<17;i++)for(let j=0;j<24;j++){
    const x=-165-i*56,z=-730+j*62;
    if(!free(x,z,35)|| (x>-850&&x<-470&&Math.abs(z)<245) ||
       (x>-520&&z>279&&z<660) ||random()<.19)continue;
    hush=taken(x,z);block(x,z,36+random()*14,26+random()*57,42);hush=false;
  }
  function dome(x,y,z,r){
    cyl(x,y,z,r*.91,r*.25,ivory);
    cyl(x,y+r*.2,z,r*.96,r*.055,gold);
    add(domeGeo,ivory,x,y+r*.24,z,r,r,r);
    cyl(x,y+r*1.25,z,r*.024,r*.26,gold);
    add(ball,gold,x,y+r*1.44,z,r*.06,r*.06,r*.06);
  }
  function minaret(x,z,h){
    cyl(x,3,z,13,h*.19,ivory);
    cyl(x,3,z,8,h*.8,ivory);
    for(const f of [.21,.59,.78]){
      cyl(x,h*f,z,12,4,gold);
      cyl(x,h*f+4,z,11,3,light,bright);
    }
    cyl(x,h*.79,z,5,h*.13,ivory);
    add(cone,gold,x,h*.96,z,7,h*.12,7);
    cyl(x,h,z,1,12,gold);
  }
  function gallery(x,z,n,alongZ=false){
    for(let i=0;i<n;i++){
      const u=(i-(n-1)/2)*23,X=alongZ?x:x+u,Z=alongZ?z+u:z;
      add(arcade,ivory,X,5,Z,23,33,9,alongZ?Math.PI/2:0);
      box(X,38,Z,alongZ?11:23,2,alongZ?23:11,light,bright);
      if(i%2===0)dome(X,40,Z,7);
    }
  }
  function sanctuary(x,z,elevation){
    box(x,2,z,310,elevation,282,0xc79064);
    for(let j=0;j<elevation-15;j+=30){
      box(x,j+12,z,314,3,286,ivory);
      for(const side of [-1,1])for(let k=-6;k<=6;k++){
        add(arcade,ivory,x+side*156,j+13,z+21*k,21,28,5,Math.PI/2);
        add(arcade,ivory,x+23*k,j+13,z+side*142,23,28,5);
      }
    }
    base=elevation;
    box(x,2,z,312,3,284,ivory);
    box(x,5,z,283,.4,252,0xd3b582);
    box(x,5.5,z,266,.4,238,ivory);
    box(x,6,z,155,52,130,ivory);
    box(x,58,z,160,4,134,gold);
    dome(x,62,z,59);
    for(const s of [-1,1]){
      gallery(x,z+s*119,12);
      gallery(x+s*138,z,10,true);
      for(const t of [-1,1]){
        minaret(x+s*138,z+t*119,178);
        dome(x+s*61,60,z+t*52,21);
      }
      for(let i=-5;i<=5;i++){
        box(x+13*i,16,z+s*65.2,7,29,1,0x673641);
        box(x+13*i,18,z+s*66,4,25,1,light,bright);
      }
    }
  }
  sanctuary(-295,465,96);
  base=0;
  sanctuary(-690,3,152);
  base=0;
  // Distinct west courtyard: a stepped octagonal drum and twin side pavilions.
  for(const side of [-1,1]){
    const x=-690+side*101;
    cyl(x,157,0,30,36,ivory);
    cyl(x,191,0,31,4,gold);
    dome(x,195,0,29);
    for(let j=-4;j<=4;j++){
      box(-690+side*78,166,j*13,2,30,8,0x314854);
      box(-690+side*79,170,j*13,1,21,4,light,bright);
    }
  }
  // A teal-and-gold lattice around the upper cornices.
  for(const [cx,cz,y] of [[-295,465,96],[-690,3,152]]){
    for(const sign of [-1,1]){
      box(cx,y+53,cz+sign*65.5,155,5,1,0x146071);
      box(cx+sign*78,y+53,cz,1,5,130,0x146071);
      for(let i=-10;i<=10;i++){
        add(cube,light,cx+i*7,y+55.5,cz+sign*66.2,3,3,.6,0,Math.PI/4,bright);
        add(cube,light,cx+sign*78.8,y+55.5,cz+i*6,3,3,.6,Math.PI/2,Math.PI/4,bright);
      }
    }
  }
  // Palm fronds use a folded, tapered mesh.
  const leaf=new T.BufferGeometry();
  leaf.setAttribute('position',new T.Float32BufferAttribute([0,0,0,.44,.22,-.14,.44,.31,0,.44,.22,.14,1,-.22,0],3));
  leaf.setIndex([0,2,1,0,3,2,1,2,4,2,3,4]);leaf.computeVertexNormals();
  const foliage=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:1});
  foliage.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{alert,time:clock});
    s.vertexShader='uniform float alert,time;\n'+s.vertexShader.replace('#include <project_vertex>',`
      vec4 leafAt=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        leafAt=instanceMatrix*leafAt;
        // Every frond streams downwind and shivers, its tip most of all.
        float tip=clamp(position.x,0.,1.),beat=sin(time*9.+instanceMatrix[3].x*.4+tip*3.)*.5+sin(time*15.+instanceMatrix[3].z)*.3;
        float calm=sin(time*1.1+instanceMatrix[3].x*.1)*.5;
        leafAt.xyz+=tip*tip*mix(vec3(.6,.3,.4)*calm,vec3(13.+3.*beat,2.5*beat+3.,8.+2.*beat),alert);
      #endif
      vec4 mvPosition=modelViewMatrix*leafAt;gl_Position=projectionMatrix*mvPosition;`);
  };
  function palm(x,z,y=3){
    const h=24+random()*23;
    cyl(x,y,z,1.5,h,0x75412d);
    for(let j=0;j<9;j++){
      const r=13+random()*9;
      add(leaf,j%2?0x206854:0x42845a,x,y+h,z,r,r,r,j*2.4,j%2?.22:0,foliage);
    }
  }
  for(let i=0;i<39;i++)for(const x of [-134,86]){
    const z=-710+i*37;
    if((x<0||z<9)&&free(x,z,22))palm(x,z);
  }
  for(let i=0;i<23;i++){
    const x=99+i*21;
    if(free(x,13,20))palm(x,13);
    if(free(581,50+i*25,20))palm(581,50+i*25);
  }
  // Mutrah-inspired waterfront. The front of each shop faces the water.
  const plaster=[0xfff7e4,0xe1c4a2,0xffe8c5,0xf4e6ce,0xfffbec];
  function house(x,z,angle,levels){
    const w=35+random()*11,h=levels*13+5;hush=taken(x,z);
    const face=plaster[Math.floor(random()*plaster.length)];
    const at=(u,y,v,W,H,D,c,m=solid)=>box(x+u*Math.cos(angle)+v*Math.sin(angle),
      y,z-u*Math.sin(angle)+v*Math.cos(angle),W,H,D,c,m,angle);
    at(0,2,0,w,h,39,face);
    at(0,h+2,0,w+2,2,41,ivory);
    at(3,h+4,-4,w*.59,5,18,face);
    for(let j=0;j<levels;j++){
      for(let k=-1;k<=1;k++){
        at(k*10,6+13*j,19.8,5.6,8,1,0x214758);
        at(k*10,6+13*j,-19.8,5.6,8,1,0x395269);
        at(k*10,14+13*j,20.3,7,1,2,ivory);
      }
      if(j>0){
        at(0,4+13*j,22,31,1.4,6,0x976545);
        at(0,9+13*j,24.6,31,.8,.9,0x774128);
        for(let k=-5;k<=5;k++)at(k*3,5+13*j,24.6,.55,4,.65,0x774128);
      }
    }
    at(0,14,22,33,1.8,6,random()<.5?0x21777a:0xb17046);hush=false;
  }
  for(let i=0;i<10;i++){
    for(let row=0;row<4;row++){
      const x=102+i*51,z=-57-row*54;
      if(free(x,z,32))house(x,z,0,2+Math.floor(random()*3));
    }
  }
  for(let j=-9;j<11;j++)for(let i=0;i<4;i++)
    house(649+i*53,j*52,-Math.PI/2,2+Math.floor(random()*3));
  for(let j=0;j<4;j++)for(let i=0;i<12;i++)
    house(117+i*53,-310-j*55,0,2+Math.floor(random()*3));
  // Stepped quay with stone paving, lamps, bronze rails and palm clusters.
  function quay(x,z,angle,n){
    const step=(u,v)=>[x+u*Math.cos(angle)+v*Math.sin(angle),z-u*Math.sin(angle)+v*Math.cos(angle)];
    function slab(u,y,v,w,h,d,c){
      const [X,Z]=step(u,v);box(X,y,Z,w,h,d,c,solid,angle);
    }
    slab(0,-3,-18,n*12,6,38,0xd3b18e);
    for(let j=0;j<n;j++){
      const u=(j-(n-1)/2)*12;
      slab(u,3,-10,11.8,.8,18,j%2?0xfae3bd:0xe8cda7);
      slab(u,3,-1,1.1,5,1.1,0x593d32);
      for(const y of [5,7])slab(u,y,-1,12,.45,.55,0x513e32);
      if(j%5===1){
        const [X,Z]=step(u,-5);
        cyl(X,3,Z,.65,16,0x473a37);
        cyl(X,19,Z,1.7,3,light,bright);
        cyl(X,22,Z,2,.7,gold);
      }
      if(j%6<3){
        const [X,Z]=step(u,-21-random()*10);
        if(free(X,Z,23))palm(X,Z,3);
      }
    }
  }
  quay(566,328,-Math.PI/2,53);
  quay(314,26,0,41);
  box(135,-9,560,545,11,280,0xc29e72);
  quay(135,420,Math.PI,45);
  quay(135,700,0,45);
  quay(407,560,Math.PI/2,20);
  for(let i=0;i<9;i++)for(let row=0;row<3;row++)
    house(-90+51*i,493+row*56,Math.PI,2+Math.floor(random()*3));
  for(const x of [15,315]){
    cyl(x,3,439,21,2,ivory);
    for(let i=0;i<8;i++)cyl(x+17*Math.cos(tau*i/8),5,439+17*Math.sin(tau*i/8),1,23,ivory);
    cyl(x,28,439,21,2,gold);
    add(domeGeo,gold,x,30,439,19,14,19);
  }
  // Observatory threaded through the open centre of the spiral.
  cyl(222,2,-73,14,293,0xe7c89e);
  for(let i=0;i<12;i++){
    const a=tau*i/12;
    cyl(222+14*Math.cos(a),2,-73+14*Math.sin(a),.75,294,gold);
  }
  for(const y of [86,142,198,254,296])cyl(222,y,-73,15,1.5,light,bright);
  cyl(222,298,-73,16,12,0x29546f);
  cyl(222,310,-73,17,2,teal,bright);
  add(cone,gold,222,327,-73,14,30,14);
  cyl(222,342,-73,1.1,18,ivory);
  // Private docks and moored boats.
  for(let i=0;i<5;i++){
    const x=112+i*92;
    if(!free(x,360,66))continue;
    box(x,0,365,9,4,110,0xb18663);
    for(const s of [-1,1])for(let j=0;j<2;j++){
      const X=x+20*s,Z=339+53*j;
      add(ball,ivory,X,2,Z,10,5,23);
      box(X,4,Z,14,5,26,0x25627b);
      box(X,9,Z,16,2,28,ivory);
      cyl(X,10,Z,1,12,ivory);
    }
  }
  const landmarks=buildGulfLandmarks({root,alert,add,box,cyl,cone,domeGeo,ball,arcade,bright});
  // Build one draw call per geometry/material pair.
  for(const [geo,materials] of batches)for(const [mat,items] of materials){
    const mesh=new T.InstancedMesh(geo,mat,items.length);
    items.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)});
    mesh.castShadow=mesh.receiveShadow=mat!==bright;
    root.add(mesh);
  }
  let storm=null;
  return {root,alert,get storm(){return storm},event(on){
    if(on&&!storm)storm=buildGulfStorm({root,track,clock,flash,strike});
    if(storm)storm.root.visible=on;
    alert.value=+on;flash.value=0;landmarks.storm(on);
    if(fog){fog.color.set(on?0x3c4b54:0xe59780);fog.density=on?.80:.49}
    sun.color.set(on?0x9fb6cc:0xffc184);sun.intensity=on?.62:1.9;
    air.color.set(on?0x7d98a8:0xffe8fb);air.groundColor.set(on?0x39464a:0x987489);air.intensity=on?.95:1.18;
    fill.intensity=on?.25:.67;
    bright.color.set(on?0xd9b68a:0xffffff);solid.color.set(on?0x8d9aa2:0xffffff);foliage.color.set(on?0x9aa8a4:0xffffff);
  },update(t,camera){
    clock.value=t;
    if(alert.value){
      storm.update(t);
      // Each stroke lights the town as well, and the grid does not like it.
      sun.intensity=.62+2.6*flash.value;air.intensity=.95+1.7*flash.value;
      bright.color.setScalar(Math.sin(t*.9)+Math.sin(t*2.3)>1.72?.25:.85);
    }
    sky.position.copy(camera.position).multiplyScalar(1000);
  }};
}
