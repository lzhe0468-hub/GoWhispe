import * as T from 'three';

// Weather and fire shared by the circuits. Sizes are millimetres, like the scenes they stand in. Every effect is one draw
// call that moves on the graphics card, starts hidden and costs nothing until it is shown.
const quad = () => { const g = new T.InstancedBufferGeometry(), p = new T.PlaneGeometry(); g.index = p.index; g.setAttribute('position', p.attributes.position); g.setAttribute('uv', p.attributes.uv); return g; };
export const noise2 = `
  float fxHash(vec2 p){return fract(sin(dot(p,vec2(41.31,289.7)))*43758.5453);}
  float fxNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(fxHash(i),fxHash(i+vec2(1,0)),f.x),mix(fxHash(i+vec2(0,1)),fxHash(i+vec2(1,1)),f.x),f.y);}
  float fxFbm(vec2 p){float s=0.,w=.5;for(int i=0;i<4;i++){s+=w*fxNoise(p);p=p*2.07+vec2(5.3,1.7);w*=.5;}return s;}`;
const random = (seed) => () => ((seed = Math.imul(seed, 1664525)+1013904223 >>> 0)/4294967296);

// Pieces of paper, petals or ash that turn as they fall, in a box round the camera that never empties.
export function flutter(root, time, { count = 900, box = 420, size = [3, 5], colours, speed = 26, wind = [30, 12], glow = 0, seed = 5, near = 14 }) {
  const rand = random(seed), g = quad(), at = [], odd = [], dye = [], c = new T.Color();
  for (let i = 0; i < count; i++) { at.push(rand(), rand(), rand()); odd.push(rand(), rand(), size[0]+(size[1]-size[0])*rand(), rand()); c.set(colours[Math.floor(rand()*colours.length)]); dye.push(c.r, c.g, c.b); }
  g.setAttribute('at', new T.InstancedBufferAttribute(new Float32Array(at), 3)); g.setAttribute('odd', new T.InstancedBufferAttribute(new Float32Array(odd), 4)); g.setAttribute('dye', new T.InstancedBufferAttribute(new Float32Array(dye), 3));
  g.instanceCount = count;
  const eye = { value: new T.Vector3() }, amount = { value: 1 };
  const mesh = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false, uniforms: { time, eye, amount, glow: { value: glow } },
    vertexShader: `attribute vec3 at,dye;attribute vec4 odd;uniform float time,amount;uniform vec3 eye;varying vec3 col;varying float a,lit;varying vec2 q;
      vec3 turn(vec3 p,vec3 k,float r){return p*cos(r)+cross(k,p)*sin(r)+k*dot(k,p)*(1.-cos(r));}
      void main(){
        float fall=${speed.toFixed(1)}*(.6+.8*odd.x);
        vec3 drift=vec3(${wind[0].toFixed(1)},-fall,${wind[1].toFixed(1)})*time+vec3(sin(time*1.3+odd.x*40.),0.,cos(time*1.1+odd.y*40.))*9.;
        vec3 c=(fract(at+(drift-eye)/${box.toFixed(1)}+.5)-.5)*${box.toFixed(1)};
        vec3 k=normalize(vec3(odd.x-.5,odd.y-.3,odd.w-.5));float r=time*(1.5+4.*odd.y)+odd.x*30.;
        vec3 p=turn(vec3(position.x*odd.z,position.y*odd.z*.72,0.),k,r),n=turn(vec3(0.,0.,1.),k,r);
        float d=length(c);a=step(odd.w,amount)*smoothstep(${near.toFixed(1)},${(near*2.2).toFixed(1)},d)*(1.-smoothstep(${(box*.36).toFixed(1)},${(box*.49).toFixed(1)},d));
        lit=.55+.45*abs(n.y)+.25*n.x;col=dye;q=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(eye+c+p,1.);}`,
    fragmentShader: `varying vec3 col;varying float a,lit;varying vec2 q;uniform float glow;void main(){if(a<.02)discard;gl_FragColor=vec4(col*(lit+glow),a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` }));
  mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 6; root.add(mesh);
  return { mesh, amount, follow(camera) { eye.value.copy(camera.position).multiplyScalar(1000); } };
}

// Smoke or fire from many places at once. from: [x, y, z, width, height, strength]. fire burns, smoke rises and leans.
export function billow(root, time, from, { fire = false, puffs = 14, dark = '#17120f', lit = '#5a3a2c', wind = [.5, .16], speed = .16, seed = 9, level }) {
  const rand = random(seed), g = quad(), at = [], shape = [], odd = [];
  for (const [x, y, z, w, h, s = 1] of from) for (let k = 0; k < puffs; k++) { at.push(x, y, z); shape.push(w, h, s); odd.push((k+rand()*.8)/puffs, rand(), rand()); }
  for (const [name, list] of [['at', at], ['shape', shape], ['odd', odd]]) g.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(list), 3));
  g.instanceCount = at.length/3;
  const mesh = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: fire ? T.AdditiveBlending : T.NormalBlending,
    uniforms: { time, dark: { value: new T.Color(dark) }, lit: { value: new T.Color(lit) }, level: level ?? { value: 1 } },
    vertexShader: `attribute vec3 at,shape,odd;uniform float time;varying vec2 q;varying float age,kind,strong;
      void main(){
        age=fract(time*${speed.toFixed(3)}*(.75+.5*odd.y)+odd.x);kind=odd.z;strong=shape.z;q=uv-.5;
        float grow=${fire ? 'mix(1.,.35,age)' : 'mix(.45,2.7,age)'}*shape.x;
        vec3 c=at+vec3(0.,shape.y*${fire ? 'age' : 'pow(age,.8)'},0.)+vec3(${wind[0].toFixed(2)},0.,${wind[1].toFixed(2)})*shape.y*age*age;
        c.xz+=(vec2(odd.y,odd.z)-.5)*shape.x*${fire ? '.9' : '.6'}+vec2(sin(time*1.7+odd.y*20.),cos(time*1.3+odd.z*20.))*shape.x*.08;
        float r=odd.z*6.28+time*.25*(odd.y-.5);mat2 m=mat2(cos(r),-sin(r),sin(r),cos(r));
        vec4 v=modelViewMatrix*vec4(c,1.);v.xy+=${fire ? 'q*vec2(.8,1.5)' : 'm*q'}*grow*length(modelViewMatrix[0].xyz);
        gl_Position=projectionMatrix*v;}`,
    fragmentShader: `varying vec2 q;varying float age,kind,strong;uniform float time,level;uniform vec3 dark,lit;${noise2}
      void main(){
        float r=length(q)*2.;if(r>1.)discard;
        ${fire ? `float n=fxFbm(q*vec2(4.,3.)+vec2(kind*9.,-time*2.6));float body=smoothstep(.95,.1,r+.75*(n-.45));
          float a=body*smoothstep(0.,.12,age)*(1.-smoothstep(.35,1.,age))*strong*level;
          vec3 col=mix(vec3(1.5,.26,.03),vec3(2.1,1.25,.42),smoothstep(.45,1.,body*(1.-age*.7)));gl_FragColor=vec4(col*a,a);`
    : `float n=fxFbm(q*3.2+vec2(kind*13.,time*.12)+kind*5.);float body=smoothstep(1.,.15,r+.9*(n-.42));
          float a=body*smoothstep(0.,.10,age)*(1.-smoothstep(.45,1.,age))*.62*strong*level;
          vec3 col=mix(dark,lit,clamp(.75*(1.-age)*(1.-age)+.55*(n-.4)-q.y*.5,0.,1.));gl_FragColor=vec4(col,a);`}
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = fire ? 5 : 4; root.add(mesh);
  return mesh;
}

// Heavy rain: streaks with width and depth in a box round the camera, in metres. light brightens them, for lightning.
export function downpour(root, time, { count = 6500, box = .42, fall = .62, wind = [.17, .11], length = .0085, width = .00016, colour = [.62, .74, .86], alpha = .34, light = { value: 0 }, seed = 21 }) {
  const rand = random(seed), g = quad(), at = [];
  for (let i = 0; i < count; i++) at.push(rand(), rand(), rand(), rand());
  g.setAttribute('at', new T.InstancedBufferAttribute(new Float32Array(at), 4)); g.instanceCount = count;
  const f = v => v.toFixed(5), mesh = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { time, light },
    vertexShader: `attribute vec4 at;uniform float time;varying vec2 q;varying float a;
      void main(){
        float quick=.8+.45*at.w;vec3 v=vec3(${f(wind[0])},${f(-fall)},${f(wind[1])})*quick,gust=vec3(sin(time*.7+at.x*3.),0.,cos(time*.5+at.z*3.))*.018;
        vec3 p=(fract(at.xyz+(v*time+gust-cameraPosition)/${f(box)}+.5)-.5)*${f(box)};
        vec4 c=viewMatrix*vec4(cameraPosition+p,1.);vec3 along=normalize(mat3(viewMatrix)*v),side=normalize(cross(along,c.xyz));
        float near=smoothstep(.012,.045,-c.z);a=near*(1.-smoothstep(${f(box*.30)},${f(box*.49)},length(p)))*(.35+.65*fract(at.w*7.3));q=uv;
        c.xyz+=along*position.y*${f(length)}*(.55+.9*fract(at.w*3.7))+side*position.x*${f(width)}*(1.+1.5*at.w);
        gl_Position=projectionMatrix*c;}`,
    fragmentShader: `varying vec2 q;varying float a;uniform float light;void main(){float s=smoothstep(0.,.5,q.x)*smoothstep(1.,.5,q.x)*smoothstep(0.,.35,q.y)*smoothstep(1.,.8,q.y);
      gl_FragColor=vec4(vec3(${colour.map(f)})*(1.+1.6*light),a*s*${f(alpha)}*(1.+light));}` }));
  mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 7; root.add(mesh);
  return mesh;
}
// Rings where drops hit the road. samples: the circuit.
export function splashes(root, time, track, { count = 9000, seed = 8 } = {}) {
  const rand = random(seed), g = quad(), at = [], ax = [], az = [], n = track.samples.length, w = track.track_width_m;
  for (let i = 0; i < count; i++) {
    const f = rand()*n, a = track.samples[Math.floor(f)], b = track.samples[(Math.floor(f)+1)%n], t = f%1, u = (rand()-.5)*w;
    at.push(...[0, 1, 2].map(k => (a.position[k]+(b.position[k]-a.position[k])*t+a.right[k]*u+a.normal[k]*.00035)*1000), rand());
    ax.push(...a.right); az.push(...a.tangent);
  }
  g.setAttribute('at', new T.InstancedBufferAttribute(new Float32Array(at), 4)); g.setAttribute('ax', new T.InstancedBufferAttribute(new Float32Array(ax), 3)); g.setAttribute('az', new T.InstancedBufferAttribute(new Float32Array(az), 3)); g.instanceCount = count;
  const mesh = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { time },
    vertexShader: 'attribute vec4 at;attribute vec3 ax,az;uniform float time;varying vec2 q;varying float age;void main(){age=fract(time*(1.6+at.w)+at.w*17.);q=position.xy*2.;float r=mix(.15,.80,age)*(.6+.8*at.w);gl_Position=projectionMatrix*modelViewMatrix*vec4(at.xyz+ax*q.x*r+az*q.y*r,1.);}',
    fragmentShader: 'varying vec2 q;varying float age;void main(){float r=length(q);float a=smoothstep(.62,.88,r)*smoothstep(1.,.92,r)*(1.-age)*(1.-age)*.5;if(a<.01)discard;gl_FragColor=vec4(.72,.84,.95,a);}' }));
  mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 3; root.add(mesh);
  return mesh;
}
