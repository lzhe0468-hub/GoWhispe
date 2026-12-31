import * as T from 'three';
import { billow, flutter } from './Effects.js';
import { assemble } from './Parts.js';

// The other face of track 03: the same city some weeks after everybody ran. Millimetres, one person is 7.4 high.
// Nobody is left. What tells the story are the things: broken concrete, cars that never got out, tankers that burn.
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

const PAINT = 0xffffff, GLASS = 0x0b0e12, TYRE = 0x0a0a0b, STEEL = 0x55585c;
const slice = (points, wide, x = 0) => { const s = new T.Shape(points.map(p => new T.Vector2(...p))); return new T.ExtrudeGeometry(s, { depth: wide, bevelEnabled: false }).translate(0, 0, -wide/2).rotateY(-Math.PI/2).translate(x, 0, 0); }; // outline seen from the side: [z, y]
const block = (w, h, d, x, y, z, ry = 0) => new T.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), wheel = (r, w, x, z) => new T.CylinderGeometry(r, r, w, 10).rotateZ(Math.PI/2).translate(x, r, z);
const wheels = (r, x, ...zs) => zs.flatMap(z => [-1, 1].map(s => [wheel(r, 1.3, s*x, z), TYRE]));
// The bonnet is open, a door hangs out, the glass is gone.
const saloon = () => assemble([[slice([[-8.8, 1.3], [-8.9, 3.3], [-8, 3.9], [-4.8, 4.1], [4.2, 4.1], [8.2, 3.5], [8.9, 2.8], [8.8, 1.3]], 7.2), PAINT], [slice([[-4.9, 4], [-3.2, 5.9], [1.9, 6], [4.2, 4]], 6), GLASS], [slice([[-3.4, 5.8], [-3, 6.2], [1.8, 6.3], [2.2, 5.9]], 5.9), PAINT],
  ...[-1, 1].flatMap(s => [[slice([[-1, 4], [-.8, 6], [-.4, 6], [-.4, 4]], .3, s*3), PAINT], [block(1.3, .8, .3, s*2.6, 3, 8.95), 0x9a9486], [block(1.2, .7, .3, s*2.7, 3.1, -8.95), 0x4a0d0a]]), [block(6.6, .3, 4.2, 0, 5.1, 5.7).rotateX(-.02), PAINT], [block(.3, 2.8, 3.8, 5, 3.1, 1.4, .75), PAINT], ...wheels(1.4, 3.3, -5.5, 5.5)], .34);
const van = () => assemble([[slice([[-10, 1.5], [-10.1, 8.4], [-9.4, 9], [5.4, 9], [7.4, 5.4], [10, 4.7], [10.2, 1.5]], 7.8), PAINT], [slice([[5, 5.4], [5.2, 8.2], [5.9, 8], [7.2, 5.5]], 7.95), GLASS], [block(7, 2.7, .3, 0, 7, 6.5).rotateX(0), GLASS], [block(8, .8, 19.6, 0, 3.4, -.1), 0x3a3c40], [block(.3, 5.8, 3.6, 5.5, 4.9, -9.2, 1.1), PAINT], ...wheels(1.6, 3.6, -6, 6.4)], .3);
// A petrol tanker: tractor, drum with its hoops, ladder, and the hole it burns from.
const tanker = () => assemble([[slice([[14.6, 2], [14.6, 11], [19.6, 11.4], [21.6, 7.2], [25.2, 6.4], [25.6, 2]], 8.4), PAINT], [slice([[19.4, 7.4], [19.3, 10.6], [20, 10.4], [21.3, 7.4]], 8.6), GLASS], [block(7.4, 2.9, .3, 0, 9, 20.7), GLASS], [block(9, 1.4, 1.2, 0, 2.6, 25.6), STEEL], ...[-1, 1].map(s => [new T.CylinderGeometry(.5, .5, 8, 6).translate(s*3.9, 13, 14), STEEL]),
  [new T.CylinderGeometry(5.2, 5.2, 34, 18).rotateX(Math.PI/2).scale(1.05, .95, 1).translate(0, 9, -4.6), 0xb9b4aa], ...[-1, 1].map(s => [new T.SphereGeometry(5.2, 14, 8).scale(1.05, .95, .32).translate(0, 9, -4.6+s*17), 0xa39e94]), ...[-14, -7, 0, 7].map(z => [new T.CylinderGeometry(5.45, 5.45, .7, 18).rotateX(Math.PI/2).scale(1.05, .95, 1).translate(0, 9, z-4.6), STEEL]),
  [block(11.1, 1.5, 30, 0, 9, -4.6), 0xa8301f], [block(2.6, .4, 30, 0, 14.2, -4.6), STEEL], [block(3.4, .8, 3.4, 0, 14.4, 0), STEEL], [block(6, 1.6, 33, 0, 3.4, -4.6), 0x1c1d20], [new T.SphereGeometry(3, 8, 6).scale(.4, 1, 1.5).translate(5.1, 9.6, -9), 0x050403], ...wheels(2.2, 3.7, -18, -13, -8, 11.6, 16.4, 22)], .16);
// Broken concrete: three stones, and a floor slab with a torn edge and its iron showing.
const stone = (seed, fine) => { const g = new T.IcosahedronGeometry(1, fine), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], h = Math.sin(Math.round(x*9)*3.1+Math.round(y*9)*5.7+Math.round(z*9)*7.3+seed*9)*.5+.5, k = .62+.5*h; p.setXYZ(i, x*k, y*k*.8, z*k); } g.computeVertexNormals(); return g; };
const floorSlab = () => { const edge = [[-.5, -.5], [.42, -.5], [.5, -.3], [.36, -.12], [.48, .06], [.30, .22], [.40, .38], [.12, .5], [-.1, .40], [-.32, .5], [-.5, .42]], s = new T.Shape(edge.map(p => new T.Vector2(...p))); const g = new T.ExtrudeGeometry(s, { depth: .10, bevelEnabled: false }).rotateX(-Math.PI/2);
  return assemble([[g, 0x8c847b], ...[-.3, -.12, .06, .22, .34].map((z, i) => [new T.CylinderGeometry(.008, .008, .34, 4).rotateZ(Math.PI/2-.25*(i%3-1)).translate(.52, .05, -z), 0x6a3a22])]); };

export function buildAfterfall({ track, path, towers, time, alert }) {
  const root = new T.Group(); root.name = 'Afterfall'; root.visible = false;
  let seed = 88; const rand = () => ((seed = Math.imul(1664525, seed)+1013904223 >>> 0)/4294967296);
  const tau = Math.PI*2, dummy = new T.Object3D(), colour = new T.Color();
  const near = (x, z) => { let best = 1e9, y = 0; for (let i = 0; i < path.length; i += 2) { const d = Math.hypot(x-path[i][0], z-path[i][2]); if (d < best) { best = d; y = path[i][1]; } } return [best, y]; };
  const built = (x, z, r) => towers.some(([u, v, w, d]) => Math.abs(x-u) < w/2+r && Math.abs(z-v) < d/2+r);
  const cube = new T.BoxGeometry(), stuff = new T.MeshStandardMaterial({ roughness: .85, metalness: .15 });
  const solids = [], lamps = [], sets = new Map(), painted = new T.MeshStandardMaterial({ roughness: .62, metalness: .25, vertexColors: true, side: T.DoubleSide }), rough = new T.MeshStandardMaterial({ roughness: .95 });
  const CAR = saloon(), VAN = van(), TANKER = tanker(), SLAB = floorSlab(), STONES = [stone(1, 1), stone(2, 1), stone(3, 1)], PEBBLES = [stone(4, 0), stone(5, 0), stone(6, 0)];
  const put = (g, x, y, z, w, h, d, c, yaw = 0, pitch = 0, roll = 0, mat = painted) => { dummy.position.set(x, y, z); dummy.rotation.set(pitch, yaw, roll, 'YXZ'); dummy.scale.set(w, h, d); dummy.updateMatrix(); if (!sets.has(g)) sets.set(g, [mat, []]); sets.get(g)[1].push([dummy.matrix.clone(), c]); };
  const GREYS = [0x6b625b, 0x7d736a, 0x574f4a, 0x8a7d70, 0x625d5c];
  const box = (x, y, z, w, h, d, c, yaw = 0, roll = 0, pitch = 0) => { dummy.position.set(x, y, z); dummy.rotation.set(pitch, yaw, roll, 'YXZ'); dummy.scale.set(w, h, d); dummy.updateMatrix(); solids.push([dummy.matrix.clone(), c]); };

  // ---- Wrecks. Two streams that never got out of the city, nose to tail along the streets, some of them on their backs.
  const fires = [], smokes = [];
  function wreck(x, z, yaw, kind) {
    const c = Math.cos(yaw), s = Math.sin(yaw), burnt = rand() < .34, over = rand() < .13;
    const paint = burnt ? 0x15110f : [0x6b2320, 0x7d7f80, 0x2f3f52, 0x8a7a58, 0x3b3f3a, 0x9a9b98, 0x44302a][Math.floor(rand()*7)];
    const at = (dx, y, dz, w, h, d, col) => box(x+dx*c+dz*s, over ? 6.2-y : y, z-dx*s+dz*c, w, h, d, col, yaw, over ? Math.PI : 0);
    if (kind === 'bus') { at(0, 6.4, 0, 9.6, 10, 42, burnt ? 0x17120f : rand() < .5 ? 0x7a2a22 : 0x6f7a72); at(0, 8.2, 0, 9.9, 3.4, 38, 0x0c0e11); at(0, 11.7, 0, 8.6, .6, 40, 0x4a4642); }
    else if (over) put(kind === 'van' ? VAN : CAR, x, kind === 'van' ? 9 : 6.3, z, 1, 1, 1, paint, yaw, 0, Math.PI-.06+.12*rand()); else put(kind === 'van' ? VAN : CAR, x, 0, z, 1, burnt ? .93 : 1, 1, paint, yaw, 0, rand() < .2 ? .06 : 0);
    if (kind === 'bus') for (const u of [-1, 1]) for (const v of [-1, 1]) at(u*3.4, 1.4, v*(kind === 'bus' ? 14 : 5.4), 1.3, 2.7, 2.8, 0x08080a);
    if (kind === 'police') { lamps.push([x-1.6*c, 6.9, z+1.6*s, 0], [x+1.6*c, 6.9, z-1.6*s, 1]); }
    if (burnt && rand() < .55) fires.push([x, 4, z, kind === 'bus' ? 11 : 6.5, kind === 'bus' ? 22 : 13, 1]);
  }
  for (let i = -8; i <= 8; i++) for (const along of [0, 1]) for (let u = -720; u < 720; u += 23+rand()*34) {
    const side = rand() < .5 ? -1 : 1, off = i*91+side*(7+rand()*6), x = along ? off : u, z = along ? u : off;
    const [d] = near(x, z); if (d > 330 || d < 9 || rand() < .16 || built(x, z, 4)) continue;
    const kind = rand() < .06 ? 'bus' : rand() < .09 ? 'police' : rand() < .22 ? 'van' : 'car';
    wreck(x, z, (along ? 0 : Math.PI/2)+(rand()-.5)*(rand() < .3 ? 2.4 : .35), kind);
  }

  // ---- Tankers. Some lie by the road where everybody passes them, the fuel around them still burns.
  const scorch = [];
  function burn(x, y, z, yaw, size) { // a pool of fire that ran away from the hole
    const c = Math.cos(yaw), s = Math.sin(yaw); scorch.push([x, y, z, 30*size]);
    for (let k = 0; k < 11; k++) { const u = (rand()-.5)*44*size, v = 5+rand()*17*size, w = 8+rand()*9; fires.push([x+v*c+u*s, y+2, z-v*s+u*c, w*size, (22+22*rand())*size, 1]); }
    fires.push([x, y+8, z, 20*size, 56*size, 1]); smokes.push([x, y+30, z, 34*size, 330, 1.25]);
  }
  const tankers = [], pools = [];
  function crash(x, y, z, yaw, side, pitch = 0) { tankers.push([x, z]); put(TANKER, x, y+(side ? 5.4 : 0), z, 1, 1, 1, [0xa53a24, 0x2f5a78, 0xc08a2c, 0x6d7466][tankers.length%4], yaw, pitch, side ? Math.PI/2*side*.94 : 0); pools.push([x, y, z, yaw+(side < 0 ? Math.PI : 0), 1]); }

  // ---- Heaps of rubble that reach up to the road: stones, floor slabs, girders, and what was parked underneath.
  const heaps = [];
  for (let i = 40; i < path.length; i += 47) {
    const [x, y, z] = path[i], r = track.samples[i].right, side = rand() < .5 ? -1 : 1; if (y > 125) continue;
    const top = y-2.5, foot = 26+top*.72, cx = x+r[0]*side*(foot*.42+31), cz = z+r[2]*side*(foot*.42+31);
    if (near(cx+r[0]*side*foot*.5, cz+r[2]*side*foot*.5)[0] < 34) continue; heaps.push([cx, cz, foot, top]);
    const hill = f => top*(1-f)**.85;
    for (let k = 0; k < 210; k++) {
      const a = rand()*tau, f = Math.sqrt(rand()), q = foot*f, s = 1.6+7.5*rand()**2.2, px = cx+q*Math.cos(a), pz = cz+q*Math.sin(a); if (near(px, pz)[0] < 24+s*1.5) continue;
      put((s > 3.2 ? STONES : PEBBLES)[k%3], px, hill(f)-s*.15, pz, s*(.8+.7*rand()), s*(.7+.5*rand()), s*(.8+.7*rand()), GREYS[k%5], rand()*tau, rand()*3, rand()*3, rough);
    }
    for (let k = 0; k < 15; k++) { const a = rand()*tau, f = .15+.75*rand(), s = 14+16*rand(), px = cx+foot*f*Math.cos(a), pz = cz+foot*f*Math.sin(a); if (near(px, pz)[0] < 24+s*.75) continue; put(SLAB, px, hill(f)+1.5, pz, s, s*.62, s*(.6+.5*rand()), GREYS[(k+2)%5], rand()*tau, (rand()-.5)*1.3, (rand()-.5)*1.3); }
    for (let k = 0; k < 7; k++) { const a = rand()*tau, f = .1+.6*rand(), l = 20+20*rand(), px = cx+foot*f*Math.cos(a), pz = cz+foot*f*Math.sin(a), t = [(rand()-.5)*1.5, (rand()-.5)*1.5]; if (near(px, pz)[0] < 24+l*.55) continue; const Y = hill(f)+5, yaw = rand()*tau; box(px, Y, pz, 1.9, l, .5, 0x4a3128, yaw, ...t); box(px, Y, pz, .4, l, 2.1, 0x3c2822, yaw, ...t); } // girders
    if (foot > 40) for (let k = 0; k < 3; k++) { const a = rand()*tau, f = .5+.35*rand(), px = cx+foot*f*Math.cos(a), pz = cz+foot*f*Math.sin(a); if (near(px, pz)[0] < 37) continue; put(k ? CAR : VAN, px, hill(f)+1.2, pz, 1, .72, 1, [0x6b2320, 0x7d7f80, 0x8a7a58][k], a+1.2, -.32+.2*rand(), .5-rand()); }
    if (rand() < .5) fires.push([cx+foot*.4, 4, cz, 9, 20, 1]);
  }
  // Loose stones and slabs in the streets.
  for (let i = 0; i < path.length; i += 2) for (let k = 0; k < 6; k++) {
    const [x, , z] = path[i], a = rand()*tau, d = 20+rand()**1.3*130, px = x+d*Math.cos(a), pz = z+d*Math.sin(a), s = .7+3.4*rand()**3; if (built(px, pz, 2) || near(px, pz)[0] < 13+s) continue;
    put(PEBBLES[(i+k)%3], px, s*.3, pz, s*(.8+.6*rand()), s, s, GREYS[(i+k)%5], rand()*tau, rand()*3, 0, rough); if (k === 0 && rand() < .16 && near(px, pz)[0] > 32) put(SLAB, px+3, .4, pz, 12+9*rand(), 8, 12, GREYS[k%5], rand()*tau, .12-.24*rand(), .2*rand());
  }
  // One tanker about every half metre, on the clear ground next to the road, and a few further off.
  for (let i = 20, side = 1; i < path.length; i += 150, side = -side) for (const s of [side, -side]) for (const d of [44, 56, 72]) {
    const [x, y, z] = path[i], r = track.samples[i].right, px = x+r[0]*s*d, pz = z+r[2]*s*d; if (y > 110 || near(px, pz)[0] < 38 || built(px, pz, 24) || heaps.some(([u, v, f]) => Math.hypot(px-u, pz-v) < f*.8+20) || tankers.some(([u, v]) => Math.hypot(px-u, pz-v) < 170)) continue;
    crash(px, 0, pz, Math.atan2(r[0]*s, r[2]*s)+Math.PI/2+(rand()-.5)*.9, [0, 1, -1][tankers.length%3]); break;
  }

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
  fires.sort(() => rand()-.5); fires.length = Math.min(fires.length, 74); // the tankers come on top of these
  for (const [x, y, z, w] of fires) if (w > 9 && smokes.length < 22) smokes.push([x, y+8, z, w*2.1, 150+rand()*170, .9]);
  for (const p of pools) burn(...p);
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
  for (const [g, [mat, list]] of sets) { const o = new T.InstancedMesh(g, mat, list.length); list.forEach(([m, c], i) => { o.setMatrixAt(i, m); o.setColorAt(i, colour.set(c)); }); o.frustumCulled = false; root.add(o); }
  // Soot under the fires, and the light they throw on the road from both sides.
  const soot = new T.InstancedMesh(new T.CircleGeometry(1, 24).rotateX(-Math.PI/2), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time }, vertexShader: 'varying vec2 q;varying float s;void main(){q=uv*2.-1.;s=instanceMatrix[3].x;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 q;varying float s;uniform float time;void main(){float r=length(q),f=.75+.15*sin(time*9.+s)+.10*sin(time*23.+s*3.);gl_FragColor=vec4(mix(vec3(1.4,.42,.08)*f,vec3(.012,.008,.007),smoothstep(.05,.62,r)),(1.-smoothstep(.55,1.,r))*.86);\n#include <colorspace_fragment>\n}' }), Math.max(1, scorch.length));
  scorch.forEach(([x, y, z, r], i) => { dummy.position.set(x, y+.6, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(r, 1, r); dummy.updateMatrix(); soot.setMatrixAt(i, dummy.matrix); }); soot.frustumCulled = false; soot.renderOrder = 2; root.add(soot);
  return { root, fallen, tankers, update(t, camera) {
    for (const f of [ash, ember, paper]) f.follow(camera);
    const a = t*.16; heli.position.set(60+330*Math.cos(a), 330+16*Math.sin(t*.5), 30+300*Math.sin(a)); heli.rotation.set(.1, -a, .16, 'YXZ');
    rotor.rotation.y = cross.rotation.y = t*34; beam.rotation.set(.35+.28*Math.sin(t*.43), 0, .34*Math.sin(t*.31));
  } };
}
