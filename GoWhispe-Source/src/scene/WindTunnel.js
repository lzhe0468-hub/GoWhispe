import { leanLift } from './Cocoon.js';
import * as THREE from 'three';
import { fitAero, openWheel } from '../physics/Setup.js';
import { ranges, rampTexels } from './Ramps.js';
import { floorFlow, speedAt, floorSpan, STATIONS } from '../physics/Floor.js';

// Colours come from one lookup texture shared with the legend. low / high are the legend ends.
const palette = `
  uniform sampler2D ramp;
  vec3 contour(float v,float low,float high){
    return texture2D(ramp,vec2(clamp((v-low)/(high-low),.002,.998),.5)).rgb;
  }
  // Thin isolines every step.
  float isoline(float v,float stepSize){
    float level=v/stepSize,d=abs(fract(level-.5)-.5)/max(fwidth(level),1e-4);
    return mix(.6,1.,smoothstep(.5,1.4,d));
  }
`;
const span=mode=>ranges[mode].map(v=>v.toFixed(2)).join(',');
export function windTunnel(root, environment){
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x17181a);
  scene.environment=environment;
  const camera = new THREE.OrthographicCamera(-1,1,1,-1,.01,60);
  const kart = root.clone();
  kart.scale.setScalar(100);
  kart.position.set(0,0,0);
  kart.quaternion.identity();
  scene.add(kart,new THREE.HemisphereLight(0xe4f4ff,0x533fa6,1.8));
  const key=new THREE.DirectionalLight(0xffffff,2.6);
  key.position.set(4,6,3);
  scene.add(key);
  const texture=new THREE.DataTexture(rampTexels(0,false),256,1);
  texture.minFilter=texture.magFilter=THREE.NearestFilter;
  texture.needsUpdate=true;
  const ramp={value:texture};
  const uniforms={ramp,tail:{value:0},nose:{value:0},pod:{value:0},floorKit:{value:0},tick:{value:0},attack:{value:0},stall:{value:0},speed:{value:1}};
  const pressure = new THREE.ShaderMaterial({
    uniforms,side:THREE.DoubleSide,
    vertexShader:`
      varying vec3 n;
      varying vec3 p;
      void main(){
        p=(modelMatrix*vec4(position,1.)).xyz;
        n=normalize(transpose(mat3(viewMatrix))*normalMatrix*normal);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:palette+`
      varying vec3 n;
      varying vec3 p;
      uniform float attack,nose,pod,floorKit;
      void main(){
        vec3 normalDir=normalize(n)*(gl_FrontFacing?1.:-1.);
        float front=normalDir.z;
        float lid=smoothstep(.31,.39,p.y)*smoothstep(.5,.65,-p.z);
        float cp=.92*pow(max(front,0.),2.)-.28*(1.-front*front)-.36*max(-front,0.);
        cp+=lid*normalDir.y*(.24+.68*attack);
        float chin=smoothstep(.78,.91,p.z)*(1.-smoothstep(.21,.32,p.y));
        float flank=smoothstep(.16,.33,abs(p.x))*(1.-smoothstep(.23,.48,abs(p.z)))*(1.-smoothstep(.28,.38,p.y));
        float ramp=smoothstep(.62,.96,-p.z)*(1.-smoothstep(.12,.22,p.y));
        cp+=chin*normalDir.y*(.3+.28*nose)-.26*pod*flank-ramp*(.27+.26*floorKit);
        cp-=.34*exp(-pow(abs(p.y-.54)*9.,2.));
        gl_FragColor=vec4(contour(cp,${span(3)})*(.86+.14*normalDir.y),1.);
      }`
  });
  // Wing maps, one for the front and one for the rear. The pressure gap between the two faces is the wing's own downforce, the number behind −Cl:
  // about two thirds from suction below, one third from pressure above. Suction peaks near the leading edge.
  // In stall that peak collapses and the underside goes flat. The spread along the chord is an assumed shape.
  const wingMap=(lift,z0,z1)=>new THREE.ShaderMaterial({
    uniforms:{ramp,lift:{value:lift},stall:{value:0},chord:{value:new THREE.Vector2(z0,z1)}},side:THREE.DoubleSide,
    vertexShader:pressure.vertexShader,
    fragmentShader:palette+`
      varying vec3 n;
      varying vec3 p;
      uniform float lift,stall;
      uniform vec2 chord;
      void main(){
        vec3 normalDir=normalize(n)*(gl_FrontFacing?1.:-1.);
        float c=clamp((chord.x-p.z)/(chord.x-chord.y),0.,1.);
        float below=-1.1*lift*mix(1.7*exp(-3.*c)+.46,.75,stall);
        float above=.5*lift*(1.3-.6*c);
        float side=.12*max(normalDir.z,0.);
        float cp=mix(side,normalDir.y>0.?above:below,smoothstep(.12,.5,abs(normalDir.y)));
        gl_FragColor=vec4(contour(cp,${span(3)})*(.9+.1*normalDir.y),1.);
      }`
  });
  const wings={rear:wingMap(.28,-.8,-1.06),front:wingMap(.2,1.1,.8)};
  // Front tyres of G and H in Pro. The endplate vortex pushes their wake aside: the stronger the shield, the less red.
  const tyre=pressure.clone();
  tyre.uniforms={...uniforms,shield:{value:0}};
  tyre.fragmentShader=pressure.fragmentShader.replace('uniform float attack','uniform float shield,attack').replace('.92*pow(max(front,0.),2.)','.98*(1.-.45*shield)*pow(max(front,0.),2.)');
  // Underbody map. cpLine is the exact Cp list whose integral gives the readout.
  const under=new THREE.ShaderMaterial({
    side:THREE.DoubleSide,uniforms:{ramp,cpLine:{value:new Float32Array(STATIONS)}},
    vertexShader:pressure.vertexShader,
    fragmentShader:palette+`
      varying vec3 n;
      varying vec3 p;
      uniform float cpLine[${STATIONS}];
      void main(){
        vec3 normalDir=normalize(n)*(gl_FrontFacing?1.:-1.);
        float u=(${floorSpan.inlet.toFixed(3)}-p.z)/${(floorSpan.inlet-floorSpan.exit).toFixed(3)}*${(STATIONS-1).toFixed(1)};
        float shade=.55+.45*abs(normalDir.y);
        vec3 col=vec3(.31,.33,.37)*shade;
        if(normalDir.y<-.3 && p.y<.2 && u>=0. && u<=${(STATIONS-1).toFixed(1)}){
          float cp=0.;
          for(int i=0;i<${STATIONS};i++)cp+=cpLine[i]*max(0.,1.-abs(u-float(i)));
          col=contour(cp,${span(4)})*(.8+.2*shade);
          // Isobars every 0.2 Cp.
          col*=isoline(cp,.2);
        }
        gl_FragColor=vec4(col,1.);
      }`
  });
  const plain=new THREE.ShaderMaterial({
    side:THREE.DoubleSide,
    vertexShader:pressure.vertexShader,
    fragmentShader:`varying vec3 n;void main(){gl_FragColor=vec4(vec3(.17,.18,.20)*(.6+.4*abs(normalize(n).y)),1.);}`
  });
  const slate=plain.clone();
  slate.fragmentShader=plain.fragmentShader.replace('vec3(.17,.18,.20)','vec3(.40,.42,.46)');
  // clone() preserves traversal order. Follow cosmetic swaps without copying setup groups.
  const originals=[],solids=[],blades={rear:[],front:[]};
  root.traverse(o=>originals.push(o));
  let index=0;
  kart.traverse(o=>{
    const source=originals[index++];
    if(o.isLight || o.material?.transparent || o.material?.isShaderMaterial) o.visible=false;
    else if(o.isMesh){
      let wheel=false,blade=null;
      for(let q=o;q&&!wheel;q=q.parent){wheel=/^(Front|Rear)[LR]$/.test(q.name)&&q.name;if(/^(Tail0|Tail2|Adjustable wing)$/.test(q.name))blade='rear';else if(/^(Nose0|Nose2|NoseWing)$/.test(q.name))blade='front'}
      if(blade)blades[blade].push(o);
      solids.push([o,source,wheel,blade]);
    }
  });
  // The plane behind the car. The wide page has it in the colours of its skin and over the whole window.
  const planes=new Map(),usual=scene.background.clone();
  let grid=plane([0x55585c,0x2a2c2f],20);
  function plane(lines,size){
    const id=lines.join()+size;
    if(!planes.has(id)){const g=new THREE.GridHelper(size,size*4,...lines);planes.set(id,g);scene.add(g)}
    for(const [k,g] of planes)g.visible=k===id;
    return planes.get(id);
  }
  // Side-view illustration. Inlet, bypass acceleration and wake deficit are analytic masks.
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(18,5),new THREE.ShaderMaterial({
    uniforms,side:THREE.DoubleSide,
    vertexShader:`varying vec2 xy;
      void main(){
        vec4 w=modelMatrix*vec4(position,1.);
        xy=vec2(-w.z,w.y);
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader:palette+`
      varying vec2 xy;
      uniform float tick,attack,stall,speed,nose,pod,floorKit;
      float bell(vec2 v){ return exp(-dot(v,v)); }
      void main(){
        float x=xy.x,y=xy.y;
        float roof=bell(vec2(x*1.7,(y-.58)*4.));
        float fore=bell(vec2((x+1.13)*5.,(y-.19)*4.));
        float trail=smoothstep(.76,1.06,x)*exp(-max(0.,x-.9)*.69);
        float center=.25+(.13+.1*stall)*sin(5.*x-tick*2.)*trail+attack*.13;
        float wake=trail*exp(-pow(abs(y-center)/(.32+attack*.16+stall*.2),2.));
        float v=speed*(1.+.31*roof-.82*fore-.74*wake+.22*bell(vec2((x-.95)*6.,(y-.53)*9.)));
        float channel=bell(vec2((x-.57)*1.8,(y-.08)*13.));
        float flank=bell(vec2(x*2.1,(y-.27)*6.));
        v+=speed*(.17*nose*bell(vec2((x+.94)*6.,(y-.24)*10.))+.19*pod*flank+.22*floorKit*channel-.12*floorKit*wake);
        float h=y-.047*nose*fore-.048*pod*flank-.04*floorKit*channel-.31*bell(vec2(x*1.35,(y-.43)*1.9))-.13*attack*wake;
        float streak=pow(.5+.5*cos(h*184.),9.)*pow(.5+.5*sin(13.*x-tick*6.+floor(h*29.)*43.),3.);
        vec3 col=contour(v*25.,${span(1)})*.82+.46*streak;
        gl_FragColor=vec4(col,1.);
      }`
  }));
  sheet.rotation.y=Math.PI/2;
  sheet.position.set(-.9,2.5,0);
  scene.add(sheet);
  const wake=new THREE.Group();
  scene.add(wake);
  // Independent local, axisymmetric vortex cores. For swirl v_theta=r*Omega/(1+b),
  // b=(r/a)^2, Q=(v_theta/r)*dv_theta/dr=Omega^2*(1-b)/(1+b)^3.
  // Ignore axial gradients and interactions. Render the outer positive-Q contour,
  // colour it by centreline Q, normalized by (U_ref / L)^2.
  const cores=[];
  const slices=80, sides=24;
  for(const side of [-1,1]) for(const kind of ['wing','wheel','floor','nose']){
    const geometry=new THREE.BufferGeometry();
    const count=(slices+1)*(sides+1);
    const attr=()=>new THREE.BufferAttribute(new Float32Array(count*3),3);
    geometry.setAttribute('position',attr());
    geometry.setAttribute('color',attr());
    const indices=[];
    for(let i=0;i<slices;i++)for(let j=0;j<sides;j++){
      const k=i*(sides+1)+j;
      indices.push(k,k+1,k+sides+1,k+1,k+sides+2,k+sides+1);
    }
    geometry.setIndex(indices);
    const core=new THREE.Mesh(geometry,new THREE.ShaderMaterial({
      side:THREE.DoubleSide,vertexColors:true,
      vertexShader:`
        varying vec3 c;
        void main(){
          float shade=.55+.45*abs(normalize(normalMatrix*normal).z);
          c=color*shade;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec3 c;
        void main(){gl_FragColor=vec4(c,1.);}`
    }));
    core.frustumCulled=false;
    cores.push({geometry,kind,side,mesh:core});
    wake.add(core);
  }
  function updateCores(attack,speed,threshold,time,gt,swirl=0,plate=0){
    for(const {geometry,kind,side} of cores){
      if(swirl&&kind!=='nose')continue;
      const {position,color}=geometry.attributes;
      const wing=kind==='wing',wheel=kind==='wheel';
      for(let i=0;i<=slices;i++){
        const u=i/slices;
        const phase=11*u-2*time+(wheel?1:0);
        const fore=kind==='nose';
        const strength=wing?1.2+attack*1.6:wheel?1.75-.42*uniforms.pod.value:fore?(swirl?.62+.9*Math.sqrt(swirl):1.44+.56*uniforms.nose.value):1.24+.69*uniforms.floorKit.value;
        const omega=speed*strength*(1-.68*u)*(1+.07*Math.sin(phase));
        const q=omega*omega;
        let lo=0,hi=1;
        for(let j=0;j<12;j++){
          const b=(lo+hi)/2;
          if(q*(1-b)>threshold*(1+b)**3)lo=b;
          else hi=b;
        }
        const radius=Math.sqrt(lo)*(wing?.13:wheel?.104:.062)*(.46+.62*Math.sin(u*2.8))*Math.min(1,(1-u)*20,u*32);
        const x=side*((wing?(gt?.35+.02*uniforms.tail.value:.44+.06*uniforms.tail.value):wheel?(gt?.41:.53)+.04*uniforms.pod.value:fore?(gt?.425:.61)+.046*uniforms.nose.value+.107*(1-Math.exp(-45*u))+(swirl?.016*(plate-5)*(1-Math.exp(-4*u)):0):.28)+.09*u+.054*u*Math.cos(phase));
        const y=(wing?(gt?.398:.43)+.23*attack*u+(gt?.016:.044)*attack:wheel?.19:fore?.144:.082)+.066*u*Math.sin(phase);
        const z=fore?.88-u*1.82:-(wing?1.05:.88)-u*(wing?2.5:2.16);
        const t=4*Math.min(q/6,1);
        const channel=k=>Math.max(0,Math.min(1,1.5-Math.abs(t-k)));
        for(let j=0;j<=sides;j++){
          const a=j*2*Math.PI/sides,idx=i*(sides+1)+j;
          position.setXYZ(idx,x+radius*Math.cos(a),y+radius*Math.sin(a),z);
          if(swirl)color.setXYZ(idx,.86,.88,.92);
          else color.setXYZ(idx,channel(3),channel(2),channel(1));
        }
      }
      position.needsUpdate=color.needsUpdate=true;
      geometry.computeVertexNormals();
    }
  }
  // Streamlines below the car. Between the wheels and the nose they are contours of the
  // plane potential flow past cylinders (free stream plus one doublet each), so mass is
  // conserved sideways too. Pulses are released at a fixed rate and carried at the channel
  // speed: they stretch and run faster exactly where the air does.
  const LINES=27,PATH=200,FRONT=1.62,BACK=-1.75;
  const bodies=[[.53,.64,.125],[-.53,.64,.125],[.53,-.69,.14],[-.53,-.69,.14]];
  const stream=(x,z)=>bodies.reduce((sum,[cx,cz,r])=>sum-r*r*(x-cx)/Math.max(r*r,(x-cx)**2+(z-cz)**2),x);
  function lateral(psi,z){ // psi rises with x outside the cylinders
    let lo=-1.6,hi=1.6;
    for(let i=0;i<22;i++){const x=(lo+hi)/2;if(stream(x,z)<psi)lo=x;else hi=x;}
    return (lo+hi)/2;
  }
  const flowGeo=new THREE.BufferGeometry(),flowIndex=[];
  const flowPos=new Float32Array(LINES*(PATH+1)*6),flowEdge=new Float32Array(LINES*(PATH+1)*2);
  const flowTravel=new THREE.BufferAttribute(new Float32Array(LINES*(PATH+1)*2),1);
  const flowPhase=new Float32Array(LINES*(PATH+1)*2);
  const lineX=[];
  for(let n=0;n<LINES;n++){
    const psi=-.78+1.56*n/(LINES-1),row=[];
    for(let i=0;i<=PATH;i++)row.push(lateral(psi,FRONT+(BACK-FRONT)*i/PATH));
    lineX.push(row);
    for(let i=0;i<=PATH;i++){
      const z=FRONT+(BACK-FRONT)*i/PATH,k=n*(PATH+1)+i;
      const slope=(row[Math.min(PATH,i+1)]-row[Math.max(0,i-1)])/((BACK-FRONT)/PATH*(i&&i<PATH?2:1));
      const len=Math.hypot(1,slope),w=.0125;
      for(const side of [0,1]){
        const s=(side*2-1)*w;
        flowPos.set([row[i]+s/len,-.03,z-s*slope/len],(k*2+side)*3);
        flowEdge[k*2+side]=side*2-1;
        flowPhase[k*2+side]=(n*.618)%1;
      }
      if(i)flowIndex.push(k*2-2,k*2-1,k*2,k*2-1,k*2+1,k*2);
    }
  }
  flowGeo.setAttribute('position',new THREE.BufferAttribute(flowPos,3));
  flowGeo.setAttribute('edge',new THREE.BufferAttribute(flowEdge,1));
  flowGeo.setAttribute('phase',new THREE.BufferAttribute(flowPhase,1));
  flowGeo.setAttribute('travel',flowTravel);
  flowGeo.setIndex(flowIndex);
  const flow=new THREE.Mesh(flowGeo,new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{clock:{value:0}},
    vertexShader:`attribute float edge,travel,phase;varying float e,t,s;
      void main(){e=edge;t=travel;s=phase;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying float e,t,s;uniform float clock;
      void main(){
        float pulse=pow(fract((t-clock)*1.7+s),2.);
        float core=1.-smoothstep(.25,.62,abs(e));
        float ends=smoothstep(0.,.25,t);
        vec3 col=mix(vec3(.03,.04,.07),mix(vec3(.52,.55,.6),vec3(1.,.8,.16),pulse),core);
        gl_FragColor=vec4(col,ends*mix(.25+.5*pulse,.42+.58*pulse,core));
        #include <colorspace_fragment>
      }`
  }));
  flow.frustumCulled=false;
  flow.renderOrder=5;
  scene.add(flow);
  function updateFlow(floor){
    const dz=(FRONT-BACK)/PATH;
    for(let n=0;n<LINES;n++){
      let t=0;
      for(let i=0;i<=PATH;i++){
        const x=Math.abs(lineX[n][i]),z=FRONT-i*dz;
        const inside=1-Math.max(0,Math.min(1,(x-.36)/.12));
        if(i)t+=dz/(1+(speedAt(floor,z)-1)*inside);
        const k=(n*(PATH+1)+i)*2;
        flowTravel.array[k]=flowTravel.array[k+1]=t;
      }
    }
    flowTravel.needsUpdate=true;
  }
  // A depth pass prevents the translucent body from showing its internal parts.
  const ghost=new THREE.Group(),ghostParts=[];
  ghost.visible=false;scene.add(ghost);
  const tint=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{fade:{value:1},shade:{value:1}},
    vertexShader:`
      varying vec3 n;
      void main(){
        n=normalMatrix*normal;
        // Orthographic depth offset keeps the comparison behind the upright bike
        // without moving the projected tyre contact points.
        vec4 eye=modelViewMatrix*vec4(position,1.);
        eye.z-=3.;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      uniform float fade,shade;
      varying vec3 n;
      void main(){
        vec3 normal=normalize(n);
        float rim=pow(1.-abs(normal.z),3.);
        float light=.5+.5*normal.y;
        vec3 surface=mix(vec3(.31,.56,.72),vec3(.85,.96,1.),light)*shade;
        gl_FragColor=vec4(mix(surface,vec3(.75,.95,1.),rim),fade*(.12+.10*light+.73*rim));
      }`
  });
  function prepareGhost(){
    const glass=tint.clone();
    glass.uniforms.fade=tint.uniforms.fade;
    glass.uniforms.shade.value=.24;
    const depth=tint.clone();
    depth.colorWrite=false;depth.depthWrite=true;
    kart.updateMatrixWorld(true);
    kart.getObjectByName('GW-05').traverse(source=>{
      if(!source.isMesh)return;
      const dark=['T glass','T tyre','T graphite'].includes(source.material.name);
      for(const mat of [depth,dark?glass:tint]){
        const copy=new THREE.Mesh(source.geometry,mat);
        copy.matrixAutoUpdate=false;
        copy.matrix.copy(source.matrixWorld);
        copy.renderOrder=mat===depth?40:41;
        ghost.add(copy);ghostParts.push([copy,source]);
      }
    });
  }
  let lastSetup,floor,lastScale;
  return function render(renderer,rect,time,mode,settings,wind,azimuth,elevation,threshold,scale=[0,false],{rear,front}=settings,lean=0,opacity=0,look=null){
    grid=look?plane(look.lines,60):plane([0x55585c,0x2a2c2f],20);
    if(look)scene.background.setHex(look.background);else scene.background.copy(usual);
    if(look?.glass){
      // The page round the glass, then the car inside it.
      const before=renderer.getClearColor(new THREE.Color()),alpha=renderer.getClearAlpha();
      renderer.setScissor(0,0,innerWidth,innerHeight);renderer.setClearColor(look.outside,1);renderer.clear();renderer.setClearColor(before,alpha);
      rect=look.stage;
    }
    if(rect.width<1 || rect.height<1)return;
    if(lastScale!==scale){
      texture.image.data.set(rampTexels(...scale));
      texture.needsUpdate=true;
      lastScale=scale;
    }
    if(lastSetup!==settings){
      fitAero(kart,settings);
      kart.updateMatrixWorld(true);
      for(const end in blades){
        const box=new THREE.Box3();
        for(const o of blades[end]){
          let on=true;
          for(let q=o;q;q=q.parent)on&&=q.visible;
          if(on)box.expandByObject(o);
        }
        if(!box.isEmpty())wings[end].uniforms.chord.value.set(box.max.z,box.min.z);
      }
      floor=floorFlow(settings);
      under.uniforms.cpLine.value.set(floor.cp);
      updateFlow(floor);
      lastSetup=settings;
    }
    // −.5 one element, 0 stock, 1 cascade, from the same downforce as the numbers. O and S keep their three steps.
    uniforms.nose.value=!openWheel(settings.car)?settings.nose-1:(front.load-.2)/.2;
    uniforms.tail.value=settings.tail-1;
    uniforms.pod.value=settings.pod-1;
    uniforms.floorKit.value=settings.floor-1;
    uniforms.tick.value=time*wind/25;
    uniforms.attack.value=rear.load/.7;
    uniforms.stall.value=rear.stall;
    for(const [end,{load,stall}] of [['rear',rear],['front',front]]){wings[end].uniforms.lift.value=load;wings[end].uniforms.stall.value=stall}
    uniforms.speed.value=wind/25;
    sheet.visible=mode===1;
    // The pressure view also shows the two endplate vortices, in plain grey because the legend there is Cp.
    const swirl=mode===3&&openWheel(settings.car)&&front.vortex!==undefined?front.vortex:0;
    tyre.uniforms.shield.value=front.shield??0;
    wake.visible=mode===2||swirl>.02;
    for(const core of cores)core.mesh.visible=mode===2||core.kind==='nose';
    grid.visible=mode!==4&&elevation>0;
    flow.visible=mode===4;
    flow.material.uniforms.clock.value=time*wind/25*.55;
    if(wake.visible)updateCores(uniforms.attack.value,swirl?1:wind/25,swirl?.4:threshold,time,!openWheel(settings.car),swirl,settings.plate);
    for(const [part,source,wheel,blade] of solids){
      // The slice legend is speed, so the car stays grey there.
      part.material=mode===0?source.material:mode===1?slate:mode===4?(wheel?plain:under):blade&&openWheel(settings.car)?wings[blade]:wheel&&wheel[0]==='F'&&front.shield!==undefined?tyre:pressure;
      part.geometry=source.geometry;
      if(source.userData.finishOption)part.visible=source.visible;
    }
    ghost.visible=opacity>0&&lean!==0;
    grid.material.depthWrite=!ghost.visible;
    if(ghost.visible){
      if(!ghostParts.length)prepareGhost();
      for(const [copy,source] of ghostParts){
        copy.geometry=source.geometry;
        copy.visible=source.visible;
        for(let parent=source.parent;parent&&copy.visible;parent=parent.parent)copy.visible=parent.visible;
      }
      ghost.rotation.z=lean;
      ghost.position.y=leanLift(lean)*.001*kart.scale.x;
      // A side-on view foreshortens bank into a second belly under the bike.
      const separation=Math.hypot(Math.cos(azimuth),Math.sin(azimuth)*elevation/Math.hypot(6,elevation));
      tint.uniforms.fade.value=opacity*THREE.MathUtils.smoothstep(separation,.38,.76);
    }
    const angle=mode===1?Math.PI/2:azimuth;
    const focus=new THREE.Vector3(0,mode===4?.05:.29,mode===2?-1.2:mode===1?-.32:0);
    camera.position.set(6*Math.sin(angle),mode===1?0:elevation,6*Math.cos(angle)).add(focus);
    camera.lookAt(focus);
    const aspect=rect.width/rect.height;
    camera.top=Math.max(mode===1?.89:.96,(mode===2?2.68:mode===1?1.95:1.5)/aspect);
    // Keep a constant image scale while orbiting the T, including side views.
    if(settings.car===5)camera.top=Math.max(.94,1.24/aspect);
    camera.bottom=-camera.top;
    camera.right=camera.top*aspect;
    camera.left=-camera.right;
    camera.updateProjectionMatrix();
    if(look){
      // One scale for both directions, so that the car fills the free room and the plane runs on to every edge.
      const {left,right,top,bottom}=look.room,scale=(settings.car===5?1.42:1)*Math.min((right-left)/(2*(mode===1?1.95:mode===2?2.68:1.48)),(bottom-top)/(2*(mode===1?.86:.78)));
      const cx=(left+right)/2-rect.left,cy=(top+bottom)/2-rect.top;
      camera.left=-cx/scale;camera.right=(rect.width-cx)/scale;camera.top=cy/scale;camera.bottom=-(rect.height-cy)/scale;
      camera.updateProjectionMatrix();
    }
    const x=Math.round(rect.left),y=Math.round(innerHeight-rect.bottom);
    renderer.setViewport(x,y,rect.width,rect.height);
    renderer.setScissor(x,y,rect.width,rect.height);
    renderer.render(scene,camera);
  };
}