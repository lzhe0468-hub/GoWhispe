import * as THREE from 'three';
import { fitAero } from '../physics/Setup.js';

const palette = `
  vec3 contour(float t){
    return clamp(1.5-abs(4.*clamp(t,0.,1.)-vec3(3.,2.,1.)),0.,1.);
  }
`;
export function windTunnel(root, environment){
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x071328);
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
  const uniforms={tail:{value:0},nose:{value:0},pod:{value:0},floorKit:{value:0},tick:{value:0},attack:{value:0},speed:{value:1}};
  const pressure = new THREE.ShaderMaterial({
    uniforms,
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
        vec3 normalDir=normalize(n);
        float front=normalDir.z;
        float lid=smoothstep(.31,.39,p.y)*smoothstep(.5,.65,-p.z);
        float cp=.92*pow(max(front,0.),2.)-.28*(1.-front*front)-.36*max(-front,0.);
        cp+=lid*normalDir.y*(.24+.68*attack);
        float chin=smoothstep(.78,.91,p.z)*(1.-smoothstep(.21,.32,p.y));
        float flank=smoothstep(.16,.33,abs(p.x))*(1.-smoothstep(.23,.48,abs(p.z)))*(1.-smoothstep(.28,.38,p.y));
        float ramp=smoothstep(.62,.96,-p.z)*(1.-smoothstep(.12,.22,p.y));
        cp+=chin*normalDir.y*(.3+.28*nose)-.26*pod*flank-ramp*(.27+.26*floorKit);
        cp-=.34*exp(-pow(abs(p.y-.54)*9.,2.));
        gl_FragColor=vec4(contour(.5+.5*cp)*(.88+.12*normalDir.y),1.);
      }`
  });
  const solids=[];
  kart.traverse(o=>{
    if(o.isLight || o.material?.transparent || o.material?.isShaderMaterial) o.visible=false;
    else if(o.isMesh)solids.push([o,o.material]);
  });
  const grid=new THREE.GridHelper(20,80,0x3db9d4,0x1c3659);
  scene.add(grid);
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
      uniform float tick,attack,speed,nose,pod,floorKit;
      float bell(vec2 v){ return exp(-dot(v,v)); }
      void main(){
        float x=xy.x,y=xy.y;
        float roof=bell(vec2(x*1.7,(y-.58)*4.));
        float fore=bell(vec2((x+1.13)*5.,(y-.19)*4.));
        float trail=smoothstep(.76,1.06,x)*exp(-max(0.,x-.9)*.69);
        float center=.25+.13*sin(5.*x-tick*2.)*trail+attack*.13;
        float wake=trail*exp(-pow(abs(y-center)/(.32+attack*.16),2.));
        float v=speed*(1.+.31*roof-.82*fore-.74*wake+.22*bell(vec2((x-.95)*6.,(y-.53)*9.)));
        float channel=bell(vec2((x-.57)*1.8,(y-.08)*13.));
        float flank=bell(vec2(x*2.1,(y-.27)*6.));
        v+=speed*(.17*nose*bell(vec2((x+.94)*6.,(y-.24)*10.))+.19*pod*flank+.22*floorKit*channel-.12*floorKit*wake);
        float h=y-.047*nose*fore-.048*pod*flank-.04*floorKit*channel-.31*bell(vec2(x*1.35,(y-.43)*1.9))-.13*attack*wake;
        float streak=pow(.5+.5*cos(h*184.),9.)*pow(.5+.5*sin(13.*x-tick*6.+floor(h*29.)*43.),3.);
        vec3 col=contour(v*25./36.)*.82+.46*streak;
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
      fragmentShader:palette+`
        varying vec3 c;
        void main(){gl_FragColor=vec4(c,1.);}`
    }));
    core.frustumCulled=false;
    cores.push({geometry,kind,side});
    wake.add(core);
  }
  function updateCores(attack,speed,threshold,time,gt){
    for(const {geometry,kind,side} of cores){
      const {position,color}=geometry.attributes;
      const wing=kind==='wing',wheel=kind==='wheel';
      for(let i=0;i<=slices;i++){
        const u=i/slices;
        const phase=11*u-2*time+(wheel?1:0);
        const fore=kind==='nose';
        const strength=wing?1.2+attack*1.6:wheel?1.75-.42*uniforms.pod.value:fore?1.44+.56*uniforms.nose.value:1.24+.69*uniforms.floorKit.value;
        const omega=speed*strength*(1-.68*u)*(1+.07*Math.sin(phase));
        const q=omega*omega;
        let lo=0,hi=1;
        for(let j=0;j<12;j++){
          const b=(lo+hi)/2;
          if(q*(1-b)>threshold*(1+b)**3)lo=b;
          else hi=b;
        }
        const radius=Math.sqrt(lo)*(wing?.13:wheel?.104:.062)*(.46+.62*Math.sin(u*2.8))*Math.min(1,(1-u)*20,u*32);
        const x=side*((wing?(gt?.35+.02*uniforms.tail.value:.44+.06*uniforms.tail.value):wheel?(gt?.41:.53)+.04*uniforms.pod.value:fore?(gt?.425:.61)+.046*uniforms.nose.value+.107*(1-Math.exp(-45*u)):.28)+.09*u+.054*u*Math.cos(phase));
        const y=(wing?(gt?.398:.43)+.23*attack*u+(gt?.016:.044)*attack:wheel?.19:fore?.144:.082)+.066*u*Math.sin(phase);
        const z=fore?.88-u*1.82:-(wing?1.05:.88)-u*(wing?2.5:2.16);
        const t=4*Math.min(q/6,1);
        const channel=k=>Math.max(0,Math.min(1,1.5-Math.abs(t-k)));
        for(let j=0;j<=sides;j++){
          const a=j*2*Math.PI/sides,idx=i*(sides+1)+j;
          position.setXYZ(idx,x+radius*Math.cos(a),y+radius*Math.sin(a),z);
          color.setXYZ(idx,channel(3),channel(2),channel(1));
        }
      }
      position.needsUpdate=color.needsUpdate=true;
      geometry.computeVertexNormals();
    }
  }
  let lastSetup;
  return function render(renderer,rect,time,mode,settings,wind,azimuth,elevation,threshold){
    if(rect.width<1 || rect.height<1)return;
    if(lastSetup!==settings){
      fitAero(kart,settings);
      lastSetup=settings;
    }
    uniforms.nose.value=settings.nose-1;
    uniforms.tail.value=settings.tail-1;
    uniforms.pod.value=settings.pod-1;
    uniforms.floorKit.value=settings.floor-1;
    uniforms.tick.value=time*wind/25;
    uniforms.attack.value=settings.wing/20*(1+.32*uniforms.tail.value)+.09*uniforms.tail.value;
    uniforms.speed.value=wind/25;
    sheet.visible=mode===1;
    wake.visible=mode===2;
    if(wake.visible)updateCores(uniforms.attack.value,wind/25,threshold,time,settings.car===2);
    for(const [part,mat] of solids)part.material=mode===0?mat:pressure;
    const angle=mode===1?Math.PI/2:azimuth;
    const focus=new THREE.Vector3(0,.29,mode===2?-1.2:mode===1?-.32:0);
    camera.position.set(6*Math.sin(angle),mode===1?0:elevation,6*Math.cos(angle)).add(focus);
    camera.lookAt(focus);
    const aspect=rect.width/rect.height;
    camera.top=Math.max(mode===1?.89:.96,(mode===2?2.68:mode===1?1.95:1.5)/aspect);
    camera.bottom=-camera.top;
    camera.right=camera.top*aspect;
    camera.left=-camera.right;
    camera.updateProjectionMatrix();
    const x=Math.round(rect.left),y=Math.round(innerHeight-rect.bottom);
    renderer.setViewport(x,y,rect.width,rect.height);
    renderer.setScissor(x,y,rect.width,rect.height);
    renderer.render(scene,camera);
  };
}