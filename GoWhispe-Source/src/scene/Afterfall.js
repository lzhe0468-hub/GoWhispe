import * as T from 'three';
import { billow, flutter } from './Effects.js';

// The other face of track 03: the same city some weeks after everybody ran. Millimetres, one person is 7.4 high.
// Buildings are broken by a cut height per block that every facade material reads, so nothing is left floating.
export const ruin = `
  uniform float alert;varying vec3 facade;uniform float weatherTime;
  float rh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}
  float rn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rh(i),rh(i+vec2(1,0)),f.x),mix(rh(i+vec2(0,1)),rh(i+vec2(1,1)),f.x),f.y);}
  // Height above which a block is gone. Slanted, with a torn edge.
  float ruinCut(vec3 w){vec2 id=floor(w.xz/91.);float r=rh(id+3.);if(r>.58)return 9e4;
    vec2 q=w.xz-(id+.5)*91.;float a=rh(id+9.)*6.28;
    return mix(42.,190.,rh(id+5.))+dot(q,vec2(cos(a),sin(a)))*1.1+34.*rh(floor(w.xz/12.7))+15.*rh(floor(w.xz/4.3+w.y*.02))+4.*rn(w.xz*.9);}
  // 0 whole, 1 at the torn edge. Drops what is missing. Close below the edge only floors and columns still stand.
  float broken(vec3 w){if(alert<.5)return 0.;float left=ruinCut(w)-w.y;if(left<0.)discard;
    if(left<34.&&fract(w.y*.0925)>.26&&fract((w.x+w.z)*.085)>.2&&rn(w.xz*.2+w.y*.2)>left*.02)discard;
    return smoothstep(9.,0.,left);}`;

const HUMAN = 7.4;
// One walking corpse: head, chest, hips, two legs, two arms held out. swing says which way a limb goes and from what height it turns.
function corpse() {
  const at = [], normal = [], swing = [], tone = [], index = [];
  const cube = new T.BoxGeometry(1, 1, 1);
  const part = (w, h, d, x, y, z, s, pivot, c, tilt = 0) => {
    const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(tilt, 0, 0)), new T.Vector3(w, h, d)), g = cube.clone().applyMatrix4(m), from = at.length/3;
    at.push(...g.attributes.position.array); normal.push(...g.attributes.normal.array);
    for (let i = 0; i < 24; i++) { swing.push(s, pivot); tone.push(c); }
    for (const i of g.index.array) index.push(i+from);
  };
  part(.11, .135, .125, 0, .93, .03, 0, .85, 1); part(.23, .30, .13, 0, .70, 0, 0, .52, 0, .12); part(.20, .13, .13, 0, .51, -.01, 0, .5, .5);
  for (const s of [-1, 1]) {
    part(.085, .25, .10, s*.055, .36, 0, s, .49, .5); part(.075, .25, .085, s*.055, .12, -.01, s*1.25, .49, .5); part(.08, .04, .15, s*.055, .02, .03, s*1.25, .49, .3);
    part(.065, .065, .24, s*.15, .80, .13, s*3, .8, 0, -.12*s); part(.055, .055, .22, s*.14, .80+.02*s, .34, s*3, .8, 1, .08*s);
  }
  const g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3)); g.setAttribute('swing', new T.Float32BufferAttribute(swing, 2)); g.setAttribute('tone', new T.Float32BufferAttribute(tone, 1)); g.setIndex(index);
  return g;
}

export function buildAfterfall({ track, path, towers, time, alert }) {
  const root = new T.Group(); root.name = 'Afterfall'; root.visible = false;
  let seed = 88; const rand = () => ((seed = Math.imul(1664525, seed)+1013904223 >>> 0)/4294967296);
  const tau = Math.PI*2, dummy = new T.Object3D(), colour = new T.Color();
  const near = (x, z) => { let best = 1e9, y = 0; for (let i = 0; i < path.length; i += 2) { const d = Math.hypot(x-path[i][0], z-path[i][2]); if (d < best) { best = d; y = path[i][1]; } } return [best, y]; };
  const built = (x, z, r) => towers.some(([u, v, w, d]) => Math.abs(x-u) < w/2+r && Math.abs(z-v) < d/2+r);
  const cube = new T.BoxGeometry(), stuff = new T.MeshStandardMaterial({ roughness: .85, metalness: .15 });
  const solids = [], lamps = [];
  const box = (x, y, z, w, h, d, c, yaw = 0, roll = 0, pitch = 0) => { dummy.position.set(x, y, z); dummy.rotation.set(pitch, yaw, roll, 'YXZ'); dummy.scale.set(w, h, d); dummy.updateMatrix(); solids.push([dummy.matrix.clone(), c]); };

  // ---- Wrecks. Two streams that never got out of the city, nose to tail along the streets, some of them on their backs.
  const fires = [], smokes = [];
  function wreck(x, z, yaw, kind) {
    const c = Math.cos(yaw), s = Math.sin(yaw), burnt = rand() < .34, over = rand() < .13;
    const paint = burnt ? 0x15110f : [0x6b2320, 0x7d7f80, 0x2f3f52, 0x8a7a58, 0x3b3f3a, 0x9a9b98, 0x44302a][Math.floor(rand()*7)];
    const at = (dx, y, dz, w, h, d, col) => box(x+dx*c+dz*s, over ? 6.2-y : y, z-dx*s+dz*c, w, h, d, col, yaw, over ? Math.PI : 0);
    if (kind === 'bus') { at(0, 6.4, 0, 9.6, 10, 42, burnt ? 0x17120f : rand() < .5 ? 0x7a2a22 : 0x6f7a72); at(0, 8.2, 0, 9.9, 3.4, 38, 0x0c0e11); at(0, 11.7, 0, 8.6, .6, 40, 0x4a4642); }
    else { at(0, 2.7, 0, 7.2, 2.8, 17.6, paint); at(0, 4.9, -.8, 6.2, 2.4, 8.6, 0x0d0f12); at(0, 6.2, -.8, 5.8, .4, 7, paint); }
    for (const u of [-1, 1]) for (const v of [-1, 1]) at(u*3.4, 1.4, v*(kind === 'bus' ? 14 : 5.4), 1.3, 2.7, 2.8, 0x08080a);
    if (kind === 'police') { lamps.push([x-1.6*c, 6.9, z+1.6*s, 0], [x+1.6*c, 6.9, z-1.6*s, 1]); }
    if (burnt && rand() < .55) fires.push([x, 4, z, kind === 'bus' ? 11 : 6.5, kind === 'bus' ? 22 : 13, 1]);
  }
  for (let i = -8; i <= 8; i++) for (const along of [0, 1]) for (let u = -720; u < 720; u += 23+rand()*34) {
    const side = rand() < .5 ? -1 : 1, off = i*91+side*(7+rand()*6), x = along ? off : u, z = along ? u : off;
    const [d] = near(x, z); if (d > 330 || d < 9 || rand() < .3 || built(x, z, 4)) continue;
    const kind = rand() < .07 ? 'bus' : rand() < .09 ? 'police' : 'car';
    wreck(x, z, (along ? 0 : Math.PI/2)+(rand()-.5)*(rand() < .3 ? 2.4 : .35), kind);
  }

  // ---- Heaps of rubble that reach up to the road. The dead climb them.
  const crowd = [];
  const stand = (x, y, z, yaw, climb) => crowd.push([x, y, z, yaw, climb]);
  for (let i = 40; i < path.length; i += 47) {
    const [x, y, z] = path[i], r = track.samples[i].right, side = rand() < .5 ? -1 : 1; if (y > 125) continue;
    const top = y-2.5, foot = 26+top*.72, cx = x+r[0]*side*(foot*.42+31), cz = z+r[2]*side*(foot*.42+31);
    if (near(cx+r[0]*side*foot*.5, cz+r[2]*side*foot*.5)[0] < 34) continue;
    for (let k = 0; k < 150; k++) {
      const a = rand()*tau, f = Math.sqrt(rand()), q = foot*f, h = top*(1-f)**.85, s = 3+rand()*10, px = cx+q*Math.cos(a), pz = cz+q*Math.sin(a);
      if (near(px, pz)[0] < 26+s*.95) continue;
      box(px, h-s*.25, pz, s*(.6+rand()), s*.6, s*(.6+rand()), [0x3a3432, 0x4b4340, 0x2b2728, 0x5a4a42, 0x33383d][k%5], rand()*3, rand()-.5, rand()-.5);
      if (k%19 === 0) box(px, h+5, pz, .5, 15, .5, 0x6a3c28, 0, (rand()-.5)*1.4, (rand()-.5)*1.4);
    }
    for (let k = 0; k < 26; k++) { const a = rand()*tau, f = .12+.85*rand(), px = cx+foot*f*Math.cos(a), pz = cz+foot*f*Math.sin(a); if (near(px, pz)[0] < 26) continue; stand(px, top*(1-f)**.85+1, pz, Math.atan2(x-px, z-pz)+(rand()-.5)*.7, 1); }
    if (rand() < .5) fires.push([cx+foot*.4, 4, cz, 9, 20, 1]);
  }
  // Crowds in the streets, all of them turned towards the noise on the road.
  for (let i = 0; i < path.length; i += 3) for (let k = 0; k < 7; k++) {
    const [x, , z] = path[i], a = rand()*tau, d = 24+rand()**1.4*120, px = x+d*Math.cos(a), pz = z+d*Math.sin(a);
    if (built(px, pz, 2.5) || near(px, pz)[0] < 13) continue;
    stand(px, 0, pz, Math.atan2(x-px, z-pz)+(rand()-.5)*1.1, 0);
  }
  const body = corpse(), where = [], who = [];
  for (const [x, y, z, yaw, climb] of crowd) { where.push(x, y, z); who.push(yaw, rand(), climb, HUMAN*(.9+.22*rand())); }
  body.setAttribute('where', new T.InstancedBufferAttribute(new Float32Array(where), 3)); body.setAttribute('who', new T.InstancedBufferAttribute(new Float32Array(who), 4)); body.instanceCount = crowd.length;
  const dead = new T.Mesh(body, new T.ShaderMaterial({ uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, {}]), fog: true,
    vertexShader: `attribute vec2 swing;attribute float tone;attribute vec3 where;attribute vec4 who;uniform float time;varying vec3 col;
      #include <fog_pars_vertex>
      vec3 pitch(vec3 p,float h,float a){p.y-=h;p=vec3(p.x,p.y*cos(a)-p.z*sin(a),p.y*sin(a)+p.z*cos(a));p.y+=h;return p;}
      void main(){
        float s=who.y,step_=time*(2.2+1.6*s)+s*50.,limb=swing.x;vec3 p=position,n=normal;float a=0.;
        if(abs(limb)<2.)a=sin(step_)*limb*(.42+.3*who.z);else a=(-.22+.30*sin(time*(1.4+s)+limb+s*20.))-who.z*.75;
        if(limb!=0.){p=pitch(p,swing.y,a);n=pitch(n,0.,a);}
        // The whole body rolls from foot to foot, hangs its head and leans into the walk.
        float lean=.16+.18*s+who.z*.3;p=pitch(p,0.,lean*smoothstep(.2,1.,p.y));p.x+=.07*sin(step_)*p.y;
        if(tone>.9&&p.y>.75)p.x+=(s-.5)*.12;
        float go=fract(time*(.012+.02*s)+s*7.),rise=smoothstep(0.,.05,go)*(1.-smoothstep(.95,1.,go));p*=who.w;p.y-=(1.-rise)*who.w;p.z+=(go-.5)*(who.z>.5?0.:26.);
        float c=cos(who.x),d=sin(who.x);p=vec3(p.x*c+p.z*d,p.y,-p.x*d+p.z*c)+where;n=vec3(n.x*c+n.z*d,n.y,-n.x*d+n.z*c);
        vec3 cloth=mix(mix(vec3(.045,.05,.06),vec3(.17,.16,.14),fract(s*17.)),vec3(.15,.035,.03),step(.8,fract(s*31.)));vec3 skin=mix(vec3(.19,.21,.16),vec3(.27,.25,.21),fract(s*71.));
        col=mix(cloth*(tone>.4?.6:1.),skin,step(.9,tone));col=mix(col,vec3(.22,.015,.01),step(.62,fract(s*53.+position.x*3.))*step(.5,position.y)*.75);
        float up=.5+.5*n.y,key=max(0.,dot(n,normalize(vec3(.5,.35,.3)))),rim=max(0.,dot(n,normalize(vec3(-.7,.2,-.5))));
        col*=mix(vec3(.30,.14,.12),vec3(1.05,.55,.45),up)+key*vec3(1.15,.55,.32)+rim*vec3(1.5,.24,.10);
        vec4 mvPosition=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `varying vec3 col;
      #include <fog_pars_fragment>
      void main(){gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }` }));
  dead.material.uniforms.time = time; dead.frustumCulled = false; dead.name = 'The dead'; root.add(dead);

  // ---- Three towers that fell against their neighbours, and a helicopter that did not make it.
  const free = (x, z, r) => path.every(([u, , v]) => (x-u)**2+(z-v)**2 > r*r);
  const fallen = []; for (let k = 0; k < 400 && fallen.length < 5; k++) {
    const a = rand()*tau, r = 260+rand()*330, x = r*Math.cos(a), z = r*Math.sin(a), yaw = rand()*tau, tilt = .5+rand()*.35, long = 260+rand()*120;
    const tipX = x+Math.sin(yaw)*Math.sin(tilt)*long, tipZ = z+Math.cos(yaw)*Math.sin(tilt)*long;
    if (![0, .5, 1].every(t => free(x+(tipX-x)*t, z+(tipZ-z)*t, 74)) || fallen.some(f => Math.hypot(f.x-x, f.z-z) < 230)) continue;
    fallen.push({ x, z, yaw, tilt, long });
  }

  // ---- Fire in the streets and high up, smoke over the roofs, warning lights.
  for (const [x, z, , , h] of towers) if (Math.hypot(x, z) < 620 && rand() < .16) { const top = Math.min(h, 60+rand()*200); fires.push([x+(rand()-.5)*20, top, z+(rand()-.5)*20, 15+rand()*9, 34, .9]); }
  fires.sort(() => rand()-.5); fires.length = Math.min(fires.length, 78);
  for (const [x, y, z, w] of fires) if (w > 9 && smokes.length < 26) smokes.push([x, y+8, z, w*2.1, 150+rand()*170, .9]);
  for (let k = 0; k < 9; k++) { const a = k*tau/9+rand()*.4, r = 820+rand()*380; smokes.push([r*Math.cos(a), 60, r*Math.sin(a), 130+rand()*80, 900, 1]); }
  const flame = billow(root, time, fires, { fire: true, puffs: 9, speed: .85, wind: [.12, .05] }), smoke = billow(root, time, smokes, { puffs: 17, speed: .055, dark: '#0f0909', lit: '#7a2a14', wind: [.55, .22] });
  flame.visible = smoke.visible = true;
  const ash = flutter(root, time, { count: 1500, box: 300, size: [.3, .85], colours: [0x7a625a, 0x4a3b37, 0x927a70], speed: 9, wind: [22, 10], seed: 3, near: 9 });
  const ember = flutter(root, time, { count: 520, box: 260, size: [.3, .75], colours: [0xff7a24, 0xffae42, 0xff4a12], speed: -17, wind: [30, 13], glow: 2.6, seed: 4, near: 9 });
  const paper = flutter(root, time, { count: 110, box: 360, size: [1.1, 1.9], colours: [0x8a6f62, 0x6b544a, 0x9c8272], speed: 7, wind: [40, 20], seed: 6, near: 26 });
  ash.mesh.visible = ember.mesh.visible = paper.mesh.visible = true;

  const lampAt = new T.InstancedMesh(new T.BoxGeometry(2.6, 1.1, 1.3), new T.ShaderMaterial({ uniforms: { time }, vertexShader: 'varying float k,s;void main(){vec4 p=instanceMatrix*vec4(position,1.);k=float(gl_InstanceID%2);s=fract(sin(instanceMatrix[3].x*3.1)*91.);gl_Position=projectionMatrix*modelViewMatrix*p;}',
    fragmentShader: 'varying float k,s;uniform float time;void main(){float t=fract(time*1.1+s),on=k<.5?step(t,.5)*step(.35,fract(t*8.)):step(.5,t)*step(.35,fract(t*8.));gl_FragColor=vec4((k<.5?vec3(4.5,.12,.08):vec3(.12,.45,5.))*(on+.03),1.);\n#include <colorspace_fragment>\n}' }), Math.max(1, lamps.length));
  lamps.forEach(([x, y, z], i) => { dummy.position.set(x, y, z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); lampAt.setMatrixAt(i, dummy.matrix); }); lampAt.frustumCulled = false; root.add(lampAt);

  // Searchlight helicopter, the only thing up there that still works.
  const heli = new T.Group(), dark = new T.MeshStandardMaterial({ color: 0x23272b, roughness: .6 });
  const piece = (g, x, y, z, w, h, d, m = dark) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.scale.set(w, h, d); heli.add(o); return o; };
  piece(new T.SphereGeometry(1, 14, 10), 0, 0, 2, 5, 5.2, 10); piece(cube, 0, 1.2, -13, 1.8, 2, 20); piece(cube, 0, 4, -22.5, .7, 7, 3.4); piece(cube, 0, -5.6, 1, 8, .5, .5); for (const s of [-1, 1]) piece(cube, s*3.6, -6, 1, .5, .5, 15);
  const rotor = piece(cube, 0, 6.4, 1, 46, .25, 1.4), cross = piece(cube, 0, 6.4, 1, 1.4, .25, 46);
  const beam = new T.Mesh(new T.ConeGeometry(46, 330, 40, 1, true).translate(0, -165, 0), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    vertexShader: 'varying float h;varying vec3 n,v;void main(){h=-position.y/330.;n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
    fragmentShader: 'varying float h;varying vec3 n,v;void main(){float a=pow(abs(dot(n,v)),1.6)*(1.-h)*(1.-h)*.55;gl_FragColor=vec4(vec3(.95,.93,.85)*a,a);\n#include <colorspace_fragment>\n}' }));
  beam.position.set(0, -4, 6); heli.add(beam); root.add(heli);

  const mesh = new T.InstancedMesh(cube, stuff, solids.length); solids.forEach(([m, c], i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, colour.set(c)); }); root.add(mesh);
  return { root, fallen, count: crowd.length, update(t, camera) {
    for (const f of [ash, ember, paper]) f.follow(camera);
    const a = t*.16; heli.position.set(60+330*Math.cos(a), 330+16*Math.sin(t*.5), 30+300*Math.sin(a)); heli.rotation.set(.1, -a, .16, 'YXZ');
    rotor.rotation.y = cross.rotation.y = t*34; beam.rotation.set(.35+.28*Math.sin(t*.43), 0, .34*Math.sin(t*.31));
  } };
}
