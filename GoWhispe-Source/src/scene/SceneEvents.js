import * as T from 'three';

// One controller per game. No storage, listeners, or clocks owned by individual effects.
export function sceneEvents(){
  const modes={suzuka_gp:'normal',shadow:'normal',winter:'normal'};
  let current, city, running=false, picked=false, remaining=0, active=null;
  function show(on){
    active=on?current:null;
    city?.event?.(on);
  }
  function sync(){
    remaining=0;
    picked=false;
    show(modes[current]==='fixed');
  }
  return {
    get active(){return active},
    get(id){return Object.hasOwn(modes,id)?modes[id]:'normal'},
    set(id,mode){
      if(!Object.hasOwn(modes,id))return;
      modes[id]=['random','fixed'].includes(mode)?mode:'normal';
      if(current===id)sync();
    },
    enter(id,next){
      show(false);current=id;city=next;running=false;sync();
    },
    reset(){running=false;sync()},
    prepare(){sync();picked=modes[current]==='random' && Math.random()<.2},
    start(){running=true;if(picked){show(true);remaining=24}picked=false},
    tick(dt){if(running && remaining>0 && (remaining-=dt)<=0)show(false)}
  };
}

// Sky-only sheet lightning, with thinner branching discharges against the horizon.
export const stormSky=`
  uniform float alert,weatherTime;
  float hashStorm(vec2 p){return fract(sin(dot(p,vec2(41.3,73.5)))*4137.51);}
  float stormNoise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hashStorm(i),hashStorm(i+vec2(1,0)),f.x),
      mix(hashStorm(i+vec2(0,1)),hashStorm(i+1.),f.x),f.y);
  }
  vec3 front(vec3 d,bool sea){
    vec2 p=d.xz/(.22+max(0.,d.y))*1.6+weatherTime*vec2(.032,.015);
    float cloud=stormNoise(p)*.56+stormNoise(p*2.6)*.27+stormNoise(p*6.2)*.12+stormNoise(p*15.)*.05;
    vec3 edge=sea?vec3(.48,.57,.64):vec3(.64,.024,.032);
    vec3 shade=sea?vec3(.024,.047,.095):vec3(.034,.004,.065);
    vec3 sky=mix(edge,shade,smoothstep(.0,.46,d.y+.52*(cloud-.42)));
    float arc=atan(d.x,d.z)*1.91;
    float x=fract(arc+.035*stormNoise(vec2(65.*d.y,2.))+.09*stormNoise(vec2(15.*d.y,4.)))-.5;
    float flash=exp(-mod(weatherTime+floor(arc)*1.7+8.,8.)*4.);
    float bolt=min(abs(x),abs(x-.46*max(.25-d.y,0.))+.001);
    sky+=vec3(.58,.64,1.)*flash*(.28+3.*exp(-bolt*260.))*
      smoothstep(.02,.12,d.y)*(1.-smoothstep(.24,.52,d.y));
    return sky*(1.25-.72*cloud);
  }`;

// Rain veils and drifting ash, in a camera-relative volume. One call, no per-frame uploads.
export function precipitation(root,sea,time){
  const g=new T.BufferGeometry(),p=[];
  for(let i=0;i<(sea?1250:350);i++){
    const x=Math.sin(i*731)*270,y=(i*47)%156,z=Math.cos(i*311)*270;
    p.push(x,y,z,x+(sea?2:.45),y+(sea?8:.55),z);
  }
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  const lines=new T.LineSegments(g,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{time},
    vertexShader:`uniform float time; varying float a;
    void main(){
      vec3 q=position;
      q.x+=mod(time*24.+floor(q.z),270.)-135.;
      q.y+=mod(time*${sea?'-98.':'8.'}+q.z*.4,156.)-156.;
      a=smoothstep(35.,100.,length(q))*(1.-smoothstep(70.,135.,abs(q.y)));
      gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);
    }`,
    fragmentShader:`varying float a;void main(){gl_FragColor=vec4(${sea?'.75,.86,1.,.25':'1.,.37,.16,.69'}*a);}`
  }));
  root.add(lines);lines.frustumCulled=false;lines.visible=false;return lines;
}
