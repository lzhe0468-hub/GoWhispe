import * as T from 'three';
import { billow, downpour, splashes, noise2 } from './Effects.js';

// The storm of track 04: a turning cloud base with rain hanging from it, forked lightning that lights the clouds and the
// town, waterspouts over the harbour and one tornado full of sand and planks behind the old city. Millimetres.
export const stormSky = `
  uniform float flash;uniform vec3 strike;${noise2}
  vec3 stormFront(vec3 d){
    float h=max(0.,d.y);vec2 p=d.xz/(.13+h);
    // The base turns slowly round the cell and is folded where air is drawn in.
    float r=length(p-vec2(-1.2,2.)),turn=.55*exp(-r*.35)+time*.012;vec2 q=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*(p-vec2(-1.2,2.));
    float roll=fxFbm(q*.75+vec2(time*.02,0.)),fold=fxFbm(q*vec2(2.2,1.4)+roll*2.4-time*.03),fine=fxFbm(q*6.+fold*2.);
    float cloud=roll*.5+fold*.38+fine*.2;
    vec3 low=vec3(.235,.300,.320),deep=vec3(.030,.042,.058);
    vec3 col=mix(low,mix(deep,vec3(.17,.21,.24),smoothstep(.36,.78,cloud)),smoothstep(.0,.17,h));
    col=mix(col,deep*.8,smoothstep(.30,1.,h)*.6);
    // A shelf: a dark lip all along the horizon with light behind it.
    vec2 rim=d.xz/max(length(d.xz),1e-4);float az=atan(d.z,d.x),lip=.115+.035*fxNoise(rim*3.+9.)+.02*fxNoise(rim*11.+vec2(30.,time*.05));
    col*=1.-.55*smoothstep(lip-.012,lip+.018,h)*(1.-smoothstep(lip+.03,lip+.19,h));
    // Rain hangs from the base in slanting curtains.
    float az2=atan(-d.z,-d.x)+20.;
    float veil=mix(fxFbm(vec2(az*13.+h*3.5,h*2.2+time*.35))*fxNoise(vec2(az*3.1+time*.01,3.)),
      fxFbm(vec2(az2*13.+h*3.5,h*2.2+time*.35))*fxNoise(vec2(az2*3.1+time*.01,3.)),smoothstep(1.9,2.7,abs(az)));
    col=mix(col,vec3(.115,.150,.170),smoothstep(.20,.52,veil)*(1.-smoothstep(lip*.7,lip*1.35,h)));
    // Lightning glows through the cloud around the place where it strikes.
    float near=max(0.,dot(normalize(vec3(d.x,0.,d.z)),strike));
    col+=vec3(.60,.70,1.)*flash*(.10+.95*pow(near,9.)*exp(-h*2.6)+.35*pow(near,2.)*smoothstep(.42,.75,cloud));
    return col;
  }`;

const random = (seed) => () => ((seed = Math.imul(seed, 1664525)+1013904223 >>> 0)/4294967296);

// One bolt as a flat band that turns to the viewer: a trunk of ever smaller kinks and branches that die out.
function fork(rand, height) {
  const at = [], next = [], data = [], index = [];
  const run = (a, b, wild, depth) => { let line = [a, b]; for (let k = 0; k < depth; k++) { const out = []; for (let i = 0; i+1 < line.length; i++) { const p = line[i], q = line[i+1], m = p.map((v, j) => (v+q[j])/2+(rand()-.5)*wild*(j === 1 ? .3 : 1)); out.push(p, m); } out.push(line.at(-1)); line = out; wild *= .54; } return line; };
  const band = (line, wide, from, to) => {
    const start = at.length/3, n = line.length;
    line.forEach((p, i) => { const q = line[Math.min(n-1, i+1)], o = line[Math.max(0, i-1)], dir = q.map((v, j) => v-o[j]); for (const s of [-1, 1]) { at.push(...p); next.push(...dir); data.push(s, wide*(from === 0 ? 1-.35*i/n : 1-i/n*.85), from+(to-from)*i/(n-1)); } if (i) { const k = start+i*2; index.push(k-2, k-1, k, k, k-1, k+1); } });
  };
  const trunk = run([0, height, 0], [(rand()-.5)*420, 0, (rand()-.5)*420], 330, 6); band(trunk, 1, 0, 1);
  for (let k = 0; k < 9; k++) {
    const i = Math.floor((.1+.75*rand())*trunk.length), p = trunk[i], t = i/trunk.length, long = height*(.14+.3*rand())*(1-t*.4), a = rand()*6.28;
    const branch = run(p, [p[0]+Math.cos(a)*long*.85, p[1]-long*(.5+.5*rand()), p[2]+Math.sin(a)*long*.85], long*.34, 5); band(branch, .42, t, Math.min(1, t+.4));
    if (rand() < .6) { const j = Math.floor(branch.length*(.3+.4*rand())), o = branch[j]; band(run(o, [o[0]+Math.cos(a+1)*long*.45, o[1]-long*.4, o[2]+Math.sin(a+1)*long*.45], long*.2, 4), .24, t+.15, Math.min(1, t+.5)); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(at, 3)); g.setAttribute('next', new T.Float32BufferAttribute(next, 3)); g.setAttribute('data', new T.Float32BufferAttribute(data, 3)); g.setIndex(index);
  return g;
}

export function buildGulfStorm({ root: city, track, clock, flash, strike }) {
  const root = new T.Group(); root.name = 'Gulf storm'; root.visible = false; city.add(root);
  const rand = random(717), tau = Math.PI*2;

  // ---- Lightning -----------------------------------------------------------------------------------------------------
  const reach = { value: 0 }, power = { value: 0 }, bolts = [];
  const spark = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, fog: false, uniforms: { reach, power },
    vertexShader: 'attribute vec3 next,data;varying float s,w,t;void main(){vec4 p=modelViewMatrix*vec4(position,1.);vec3 d=normalize(mat3(modelViewMatrix)*next),o=normalize(cross(d,p.xyz));s=data.x;w=data.y;t=data.z;p.xyz+=o*data.x*(.010+.034*data.y)*-p.z*.36;gl_Position=projectionMatrix*p;}',
    fragmentShader: 'varying float s,w,t;uniform float reach,power;void main(){if(t>reach)discard;float r=abs(s),core=smoothstep(.20,.05,r),glow=exp(-r*r*7.)*(1.-r);float a=power*(.25+.75*w);gl_FragColor=vec4((vec3(1.,1.,1.)*core*3.2+vec3(.42,.52,1.)*glow*.85)*a,1.);\n#include <colorspace_fragment>\n}' });
  for (let i = 0; i < 7; i++) { const mesh = new T.Mesh(fork(rand, 1250+300*rand()), spark); mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = -5; root.add(mesh); bolts.push(mesh); }
  let nextAt = 0, began = -9, bolt = null, beats = [];
  function lightning(t) {
    if (nextAt-t > 12 || t < began) nextAt = t;               // the clock was set back
    if (t >= nextAt) {
      began = t; nextAt = t+1.1+rand()**1.7*6.5; if (bolt) bolt.visible = false;
      bolt = bolts[Math.floor(rand()*bolts.length)]; const a = rand()*tau, r = 1500+rand()*1300;
      bolt.position.set(r*Math.cos(a), 0, r*Math.sin(a)); bolt.rotation.y = rand()*tau; bolt.visible = true; strike.value.set(Math.cos(a), 0, Math.sin(a));
      // One to four return strokes, each shorter.
      beats = [0]; while (beats.length < 4 && rand() < .68) beats.push(beats.at(-1)+.055+rand()*.10);
    }
    const s = t-began; let p = 0;
    beats.forEach((b, i) => { if (s >= b+.045) p = Math.max(p, Math.exp(-(s-b-.045)*(i === beats.length-1 ? 9 : 22))*(1-i*.14)); });
    reach.value = Math.min(1, s/.045); power.value = s < .045 ? .22 : p; flash.value = s < .045 ? .06 : p;
    if (s > .9 && bolt) bolt.visible = false;
  }

  // ---- Funnels: [x, z, height, foot, top, sand] ------------------------------------------------------------------------
  const FUNNELS = [[70, 850, 760, 15, 150, 0], [-40, -960, 820, 18, 170, 0], [-640, -560, 700, 24, 180, 1], [980, 900, 860, 16, 160, 0]];
  const skin = new T.PlaneGeometry(1, 1, 72, 90), groups = [];
  const lean = `uniform float time;uniform vec4 shape;uniform float id;
    // The column bends and wanders, more at the top.
    vec2 axis(float v){return vec2(sin(v*2.6+time*.31+id*2.)*.13+v*v*.16,cos(v*2.1-time*.27+id)*.11)*v*shape.x+vec2(sin(time*.11+id*3.),cos(time*.09+id))*46.;}
    float wide(float v){return mix(shape.y,shape.z,pow(v,2.1))+shape.y*1.1*exp(-v*26.)+shape.z*1.3*smoothstep(.86,1.,v);}`;
  FUNNELS.forEach(([x, z, h, foot, top, sand], i) => {
    const group = new T.Group(); group.position.set(x, 0, z); root.add(group); groups.push(group);
    const shared = { time: clock, shape: { value: new T.Vector4(h, foot, top, sand) }, id: { value: i }, flash };
    for (const layer of [0, 1]) {
      const mesh = new T.Mesh(skin, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: layer ? T.FrontSide : T.BackSide, uniforms: { ...shared, layer: { value: layer } },
        vertexShader: `${lean}uniform float layer;varying vec2 q;varying vec3 n,e;void main(){float v=uv.y,a=uv.x*6.28319;q=vec2(uv.x,v);vec2 c=axis(v);float r=wide(v)*(layer>.5?1.:.8);
          vec3 p=vec3(c.x+r*cos(a),v*shape.x,c.y-r*sin(a));n=normalize(normalMatrix*vec3(cos(a),.18,-sin(a)));vec4 m=modelViewMatrix*vec4(p,1.);e=normalize(-m.xyz);gl_Position=projectionMatrix*m;}`,
        fragmentShader: `varying vec2 q;varying vec3 n,e;uniform float time,flash,layer;uniform vec4 shape;${noise2}
          float band(vec2 p){float a=fract(p.x);return mix(fxFbm(vec2(a*5.,p.y)),fxFbm(vec2(a*5.-5.,p.y)),smoothstep(.75,1.,a));}
          void main(){float v=q.y,spin=time*(.55+.9*(1.-v));
            float twist=band(vec2(q.x-spin+v*2.2,v*7.-time*.5)),fine=band(vec2(q.x*2.-spin*1.7+v*5.,v*24.-time*1.6));
            float face=abs(dot(normalize(n),normalize(e))),body=smoothstep(.05,.75,face);
            float a=body*(.50+.75*twist)*(.62+.5*fine)*smoothstep(0.,.03,v)*(1.-smoothstep(.80,1.,v));
            vec3 wet=mix(vec3(.105,.130,.145),vec3(.40,.47,.50),smoothstep(.30,.78,twist*.65+fine*.45)),dust=mix(vec3(.16,.105,.065),vec3(.56,.40,.25),smoothstep(.30,.78,twist*.65+fine*.45));
            vec3 col=mix(wet,mix(dust,wet,smoothstep(.45,.95,v)),shape.w)*(.72+.5*n.x);col+=vec3(.55,.65,.9)*flash*(.35+.6*(1.-face));
            gl_FragColor=vec4(col,clamp(a,0.,.94)*(layer>.5?.9:.75));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }` }));
      mesh.frustumCulled = false; mesh.renderOrder = 2+layer; group.add(mesh);
    }
    // What it tears up: planks and leaves inside sand, sheets of water at sea.
    const g = new T.InstancedBufferGeometry(), base = new T.BoxGeometry(1, 1, 1), count = sand ? 420 : 160, odd = []; g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('normal', base.attributes.normal);
    for (let k = 0; k < count; k++) odd.push(rand(), rand(), rand(), rand()); g.setAttribute('odd', new T.InstancedBufferAttribute(new Float32Array(odd), 4)); g.instanceCount = count;
    const bits = new T.Mesh(g, new T.ShaderMaterial({ uniforms: shared, vertexShader: `${lean}attribute vec4 odd;varying float s;void main(){float v=pow(fract(odd.x+time*(.03+.05*odd.y)),1.3)*.62,a=odd.y*6.28-time*(2.6-1.7*v);vec2 c=axis(v);float r=wide(v)*(1.05+odd.z*1.5)+6.;float t=time*(3.+5.*odd.w)+odd.x*30.;
        vec3 p=position*vec3(2.+7.*odd.w,.7+odd.z,1.4+2.*odd.x)*${sand ? '1.2' : '.55'};p.xy=mat2(cos(t),-sin(t),sin(t),cos(t))*p.xy;p.yz=mat2(cos(t*.7),-sin(t*.7),sin(t*.7),cos(t*.7))*p.yz;s=.4+.6*odd.z;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p+vec3(c.x+r*cos(a),v*shape.x+4.,c.y-r*sin(a)),1.);}`,
      fragmentShader: `varying float s;uniform float flash;void main(){gl_FragColor=vec4(${sand ? 'vec3(.17,.11,.07)' : 'vec3(.42,.50,.54)'}*s*(1.+2.*flash),1.);\n#include <colorspace_fragment>\n}` }));
    bits.frustumCulled = false; group.add(bits);
  });
  const foot = [], sandy = [];
  for (const [x, z, , r, , sand] of FUNNELS) for (let k = 0; k < 9; k++) { const a = k*tau/9; (sand ? sandy : foot).push([x+Math.cos(a)*r*2.4, 2, z+Math.sin(a)*r*2.4, 48, 85, .95]); }
  const spray = billow(root, clock, foot, { puffs: 9, speed: .55, dark: '#5d6d74', lit: '#c4d2d8', wind: [.35, .2] }), dust = billow(root, clock, sandy, { puffs: 13, speed: .42, dark: '#4a3424', lit: '#b08a5e', wind: [.35, .2] });
  spray.visible = dust.visible = true;

  // ---- Rain: near streaks, a deeper veil, and rings on the road ----------------------------------------------------------
  const rain = [downpour(root, clock, { light: flash }), downpour(root, clock, { count: 5200, box: 1.15, fall: .85, wind: [.26, .17], length: .021, width: .00034, alpha: .17, light: flash, seed: 5 }), splashes(root, clock, track)];
  for (const m of rain) m.visible = true;
  return { root, funnels: FUNNELS, update: lightning };
}
