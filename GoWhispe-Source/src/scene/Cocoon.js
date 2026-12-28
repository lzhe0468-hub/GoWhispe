import * as THREE from 'three';
import { punch } from '../physics/Drift.js';
import { paintCocoon, prepareShell, tintGlass, cocoonPaints, numberFonts } from './CocoonPaint.js';
export { cocoonPaints, numberFonts };

// T, the enclosed two-wheeler: its garage options, how it leans, the rider's view, its marks on the road and its light trail.
// [name, spokes, rim, metalness, roughness]
export const cocoonRims = [['Factory', '#b4b8bd', '#e6e8ea', .6, .32], ['Blackout', '#1d1e21', '#3a3c40', .55, .38], ['Champagne', '#b49c74', '#e2cfa6', .75, .28],
  ['Storm', '#3a5272', '#d8c069', .5, .34], ['Lacquer', '#7d1f24', '#d8d2c8', .45, .28], ['Celadon', '#86a596', '#d9e2da', .3, .3]];
// Belly and arms: satin finish, metalness, roughness. Preserve saved colour indices.
export const cocoonFrames = [
  ['Graphite',       '#303134', .50, .42],
  ['Pearl',          '#dedcd6', .32, .37],
  ['Slate ink',      '#485361', .48, .41],
  ['Smoked bronze',  '#7e7064', .60, .42],
  ['Champagne mist', '#c1b5a0', .62, .39],
  ['Mist silver',    '#a2afb5', .59, .38],
  ['Pine grey',      '#546661', .47, .43],
  ['Heather grey',   '#827c89', .46, .40],
  ['Oxblood',        '#68474c', .42, .41],
  ['Rose titanium',  '#ab8879', .55, .40],
];
export const cocoonWheels = ['Arc vane', 'Silk spoke', 'Tri-blade'];

const wheelArt = [
  n => Array.from({ length: 9 }, (_, i) => `<path class="face" transform="rotate(${i*40})" d="M-1.5 -8C-1 -14 2 -19 7 -21.500L9.500 -20C5 -17 2 -13 1.500 -8Z"/>`).join(''),
  n => Array.from({ length: 22 }, (_, i) => `<path class="face" transform="rotate(${i*360/22})" d="M-.5 -5V-22H.5V-5Z"/>`).join(''),
  n => Array.from({ length: 3 }, (_, i) => `<path class="face" transform="rotate(${i*120})" d="M-3 -5C-3.500 -12 -2 -18 0 -22A22 22 0 0 1 14 -17C9 -14 5 -10 3.500 -5Z"/>`).join(''),
];
export const cocoonWheelIcon = j => `<svg viewBox="-28 -28 56 56" aria-hidden="true"><circle r="26.500" class="tyre"/>${wheelArt[j]()}<circle r="23.200" class="trim ring" stroke-width="1.800"/><circle r="4" class="hub"/></svg>`;

// Apply one configuration to every copy of the bike: [paint, wheel, rim colour, frame colour, number + 1 (0 = none), number font].
// The big canvases are made the first time the bike is really shown.
export function installCocoonFinish(roots) {
  const models = roots.map(r => r.getObjectByName('GW-05')), shared = new Map();
  for (const model of models) model.traverse(o => {
    if (!o.isMesh) return;
    if (!shared.has(o.material.name)) {
      const m = o.material.name === 'T shell' ? new THREE.MeshPhysicalMaterial({ name: 'T shell', clearcoat: .8, clearcoatRoughness: .07 }) : o.material.clone();
      shared.set(o.material.name, m);
    }
    o.material = shared.get(o.material.name);
  });
  const glass = shared.get('T glass'), nitro = nitroMaterial();
  glass.roughness = .34; glass.metalness = .2; prepareShell(shared.get('T shell'));
  const tint = tintGlass(glass);
  for (const model of models) for (const n of ['NitroLine', 'NitroInner']) model.getObjectByName(n).material = nitro;
  let last;
  return config => {
    const [paint, wheel, rim, frame, number, font] = config, key = config.join();
    if (key === last) return; last = key;
    const coat = paintCocoon(cocoonPaints[paint], number ? number-1 : null, font);
    nitro.uniforms.colour.value.set(coat.line); tint(coat.glass);
    const [, face, trim, metal, rough] = cocoonRims[rim], [, dark, dm, dr] = cocoonFrames[frame];
    Object.assign(shared.get('T spoke'), { metalness: metal, roughness: rough }).color.set(face);
    Object.assign(shared.get('T metal'), { metalness: .85, roughness: .26 }).color.set(trim);
    Object.assign(shared.get('T graphite'), { metalness: dm, roughness: dr }).color.set(dark);
    for (const model of models) for (const end of ['Front', 'Rear']) for (const side of 'LR') for (let s = 0; s < 3; s++) model.getObjectByName(`${end}Rim${s}${side}`).visible = s === wheel;
  };
}
// Lit up to the charge, dark beyond it. x of the UV runs from the tail to the nose.
function nitroMaterial() {
  return new THREE.ShaderMaterial({
    name: 'T nitro', uniforms: { from: { value: 0 }, charge: { value: .3 }, earning: { value: 0 }, burn: { value: 0 }, colour: { value: new THREE.Color('#ff5a26') } },
    vertexShader: 'varying float at;void main(){at=uv.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying float at;uniform float from,charge,earning,burn;uniform vec3 colour;
      void main(){
        float at=(at-from)/(1.-from);
        float lit=1.-smoothstep(charge-.004,charge+.004,at), next=(1.-smoothstep(charge+earning-.004,charge+earning+.004,at))-lit;
        gl_FragColor=vec4(mix(vec3(.05,.052,.056),colour*(1.25+burn*1.6),lit)+max(next,0.)*mix(colour,vec3(1.),.35)*.62,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

const TYRES = [[.82, 1.80], [1.08, 2.0]], ROUND = 2/2.1;
// How far the bike has to rise so that a round tyre rolls onto its shoulder instead of sinking into the road.
export function leanLift(angle) {
  const s = Math.sin(Math.abs(angle)), c = Math.cos(angle); let sum = 0;
  for (const [w, r] of TYRES) {
    let low = 0;
    for (let i = 0; i <= 12; i++) { const u = i/12*Math.PI/2; low = Math.min(low, r*.35*(1-Math.cos(u)**ROUND)*c-w*Math.sin(u)**ROUND*s); }
    sum += low;
  }
  return -sum/2;
}

export function createBike(model, scene, kartRoot) {
  const front = model.getObjectByName('Front'), rear = model.getObjectByName('Rear'), nitro = () => model.getObjectByName('NitroLine').material;
  const tail = model.getObjectByName('Tail_light').material, scale = kartRoot.scale;
  const cabin = new THREE.Group(); cabin.name = 'Cabin'; cabin.visible = false;
  // The rider's surroundings are drawn five times larger around the eye. The picture is the same and the camera's near plane stays where it is.
  const EYE = new THREE.Vector3(0, 5.30, 1.45), GROW = 5, turnRound = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
  const inner = new THREE.Group(); inner.position.copy(EYE).multiplyScalar(-1); cabin.add(inner);
  ['Cowl', 'Ledge', 'NitroInner'].forEach((n, i) => {
    const part = model.getObjectByName(n).clone(); part.visible = true; part.frustumCulled = false; part.renderOrder = 900+i; inner.add(part);
    // Drawn last of all, over the road and the weather.
    if (n === 'NitroInner') { const m = part.material.clone(); m.uniforms = { ...part.material.uniforms, from: { value: .66 } }; m.depthTest = false; m.transparent = true; part.material = m; }
    else part.material = new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false, transparent: true,
      uniforms: { base: { value: new THREE.Color(n === 'Cowl' ? '#0b0c0e' : '#15171a') } },
      vertexShader: 'varying vec3 n;varying vec3 p;void main(){n=normalize(normalMatrix*normal);vec4 v=modelViewMatrix*vec4(position,1.);p=normalize(v.xyz);gl_Position=projectionMatrix*v;}',
      fragmentShader: 'varying vec3 n;varying vec3 p;uniform vec3 base;void main(){float e=pow(1.-abs(dot(normalize(n),p)),3.);gl_FragColor=vec4(base+vec3(.05,.055,.065)*e,1.);\n#include <colorspace_fragment>\n}' });
  });
  scene.add(cabin);

  // One soft pool of shade. It stays on the road and follows the lean sideways.
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(.0085, .0185).rotateX(-Math.PI/2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    vertexShader: 'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 p;void main(){float r=length(p*vec2(1.,1.04));gl_FragColor=vec4(0.,0.,0.,.62*pow(1.-smoothstep(.12,1.,r),1.4));}' }));
  shade.name = 'Bike shade'; shade.position.y = .00045; shade.renderOrder = 2; shade.visible = false; kartRoot.add(shade);
  const marks = createMarks(), trail = createTrail();
  scene.add(marks.mesh, trail.mesh);
  let spin = 0, glow = 0, last = null, on = false;

  function pose(body, dt, state) {
    on = model.visible; shade.visible = false;
    if (!on) return;
    const lean = state.lean?.angle ?? 0, angle = state.driftAngle || 0;
    body.rotation.set(state.pitch?.angle || 0, angle, lean, 'YXZ');
    body.position.y = (state.hopHeight || 0)/scale.x+leanLift(lean)*.001;
    spin += state.speed*dt/(scale.x*.0019);
    front.rotation.set(spin, 0, 0); rear.rotation.x = spin;
    front.rotation.order = 'YXZ'; front.rotation.y = THREE.MathUtils.clamp((state.steerAngle || 0)*.35-angle*.55, -.30, .30);
    const u = nitro().uniforms, push = state.setup ? punch(state) : 0;
    if (u) {
      glow += (push-glow)*(1-Math.exp(-10*dt));
      u.charge.value = state.nitro; u.earning.value = state.drift?.on ? state.drift.charge : 0; u.burn.value = glow;
      // The lab and the garage share this material, so the tail light is only driven while racing.
      tail.emissiveIntensity = 1.5+glow*3+(state.pedal > 0 ? 1.2 : 0);
    }
  }
  const P = new THREE.Vector3(), R = new THREE.Vector3(), Q = new THREE.Quaternion();
  function road(dt, state, racing) {
    marks.fade(dt);
    shade.visible = on; shade.position.x = -Math.sin(state.lean?.angle ?? 0)*.0024; shade.rotation.y = state.driftAngle || 0;
    if (!racing || !on) { marks.lift(); trail.clear(); return; }
    const d = state.drift, hard = d?.on ? Math.min(1, Math.abs(state.driftAngle)/.30) : state.pedal > .6 && Math.abs(state.speed) > .05 ? .35 : 0;
    // Where the rear tyre meets the road. Leaning rolls the contact towards its shoulder.
    Q.copy(kartRoot.quaternion).multiply(model.parent.quaternion);
    P.set(0, 0, -.0048*scale.x).applyAxisAngle(R.set(0, 1, 0), state.driftAngle || 0).applyQuaternion(kartRoot.quaternion).add(kartRoot.position);
    if (hard > .05 && Math.abs(state.speed) > .02) marks.add(P, state.right, state.normal, .00027*(1+.2*hard), hard); else marks.lift();
    const push = punch(state);
    P.set(0, 4.2, -6.9).multiplyScalar(.001).applyMatrix4(model.parent.matrixWorld);
    trail.update(dt, P, state.right, Math.abs(state.speed) > .03 ? push : 0, nitro().uniforms?.colour.value);
  }
  // Seen from inside: the frame stays still and the world tilts.
  // shove: how far the push presses the rider back, shake: the fine tremble that comes with it.
  function seat(camera, show, shove = 0, shake = 0) {
    cabin.visible = show && on; if (show) shade.visible = false;
    if (!cabin.visible) return;
    const k = .001*scale.x*GROW;
    cabin.scale.setScalar(k); cabin.quaternion.copy(camera.quaternion).multiply(turnRound); cabin.position.copy(camera.position)
      .add(P.set(shake*.012*k, (shake*.02-shove*.10)*k, -shove*.34*k).applyQuaternion(camera.quaternion));
  }
  function reset() { marks.clear(); trail.clear(); }
  return { pose, road, seat, reset, cabin, get on() { return model.visible; } };
}

// Black strips on the road, one quad per frame of sliding. The oldest are reused.
function createMarks() {
  const MAX = 2200, geo = new THREE.BufferGeometry(), pos = new Float32Array(MAX*12), age = new Float32Array(MAX*4), side = new Float32Array(MAX*4), idx = [];
  for (let i = 0; i < MAX; i++) { idx.push(i*4, i*4+1, i*4+2, i*4+2, i*4+1, i*4+3); side.set([0, 1, 0, 1], i*4); }
  const P = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage), A = new THREE.BufferAttribute(age, 1).setUsage(THREE.DynamicDrawUsage);
  geo.setIndex(idx); geo.setAttribute('position', P); geo.setAttribute('ink', A); geo.setAttribute('side', new THREE.BufferAttribute(side, 1));
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide,
    vertexShader: 'attribute float ink,side;varying float k,s;void main(){k=ink;s=side;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying float k,s;void main(){float e=smoothstep(0.,.16,s)*smoothstep(1.,.84,s)*(.82+.18*smoothstep(.0,.2,abs(s-.5)));if(k<.01)discard;gl_FragColor=vec4(.006,.006,.008,.80*k*e);}' }));
  mesh.name = 'Tyre marks'; mesh.frustumCulled = false; mesh.renderOrder = 3;
  let at = 0, prev = null, clock = 0;
  const l = new THREE.Vector3(), r = new THREE.Vector3();
  return { mesh,
    add(p, right, normal, half, ink) {
      l.copy(p).addScaledVector(right, -half).addScaledVector(normal, .00009); r.copy(p).addScaledVector(right, half).addScaledVector(normal, .00009);
      const now = [l.x, l.y, l.z, r.x, r.y, r.z];
      if (prev && Math.hypot(now[0]-prev.p[0], now[2]-prev.p[2]) < .0004) return;
      if (prev && Math.hypot(now[0]-prev.p[0], now[1]-prev.p[1], now[2]-prev.p[2]) < .03) {
        pos.set(prev.p, at*12); pos.set(now, at*12+6); age.set([prev.ink, prev.ink, ink, ink], at*4);
        P.needsUpdate = A.needsUpdate = true; at = (at+1)%MAX;
      }
      prev = { p: now, ink };
    },
    lift() { prev = null; },
    // Slowly worn away. A few times a second is enough.
    fade(dt) { clock += dt; if (clock < .25) return; const f = Math.exp(-clock/38); clock = 0; for (let i = 0; i < age.length; i++) age[i] *= f; A.needsUpdate = true; },
    clear() { age.fill(0); A.needsUpdate = true; prev = null; },
  };
}

// A thin line of light drawn out of the tail while nitrous burns.
function createTrail() {
  const N = 40, geo = new THREE.BufferGeometry(), pos = new Float32Array(N*6), a = new Float32Array(N*2), idx = [];
  for (let i = 0; i < N-1; i++) idx.push(i*2, i*2+1, i*2+2, i*2+2, i*2+1, i*2+3);
  geo.setIndex(idx); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('k', new THREE.BufferAttribute(a, 1)); geo.setAttribute('across', new THREE.BufferAttribute(new Float32Array(N*2).map((_, i) => i%2*2-1), 1));
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { colour: { value: new THREE.Color('#ff5a26') } },
    vertexShader: 'attribute float k,across;varying float v,s,far;void main(){v=k;s=across;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);far=gl_Position.w;}',
    // A bright thread in a faint glow. It thins out before it reaches the camera.
    fragmentShader: 'varying float v,s,far;uniform vec3 colour;void main(){float d=abs(s),k=exp(-d*d*60.)*.95+exp(-d*d*6.)*.16;gl_FragColor=vec4(colour*1.5*k*v*smoothstep(.004,.0105,far),1.);}' }));
  mesh.name = 'Nitrous trail'; mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 4;
  const points = [];
  return { mesh, clear() { points.length = 0; mesh.visible = false; },
    update(dt, p, right, power, colour) {
      for (const q of points) q.life -= dt/.34;
      while (points.length && points.at(-1).life <= 0) points.pop();
      points.unshift({ p: p.clone(), r: right.clone(), life: 1, power }); if (points.length > N) points.pop();
      mesh.visible = points.some(q => q.power); if (!mesh.visible) return;
      if (colour) mesh.material.uniforms.colour.value.copy(colour);
      for (let i = 0; i < N; i++) {
        const q = points[Math.min(i, points.length-1)], w = .00026*(.5+.5*q.power)*Math.max(0, q.life);
        pos.set([q.p.x-q.r.x*w, q.p.y-q.r.y*w, q.p.z-q.r.z*w, q.p.x+q.r.x*w, q.p.y+q.r.y*w, q.p.z+q.r.z*w], i*6);
        a[i*2] = a[i*2+1] = i < points.length ? Math.max(0, q.life)*q.power : 0;
      }
      geo.attributes.position.needsUpdate = geo.attributes.k.needsUpdate = true;
    } };
}
