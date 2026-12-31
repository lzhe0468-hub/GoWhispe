import * as T from 'three';
import { statues } from './Sculpture.js';
import { SQUARE } from './WinterMetro.js';

// The big buildings and monuments of track 05. Each side of the circuit has one leading part:
//   behind the start straight   the main building of the Harbin Institute of Technology with its two side buildings
//   at the end of the straight  the Motherland on her hill
//   ahead of the hairpin        the cog wheel of the Druzhba sanatorium
//   in front                    the cinema with the winged roof, a ring circus, the mushroom tower of an airport
//   at the end of the back straight, on a hill, a saucer with a star tower, and a ministry stacked out of bars
// Inside: the plume of the conquerors of space in the middle, Gagarin on his square over the hairpin (WinterMetro.js), the workers in a switchback.
// The main building, the plume and the cinema stand on one axis, x = 108. Millimetres.
export const AXIS = 108;
export const SITES = { school: [AXIS, -450], mother: [830, -255], druzhba: [790, 95], cinema: [AXIS, 442], circus: [-330, 452], airport: [505, 474], saucer: [-790, -60], ministry: [-690, -455], plume: [118, 96], gagarin: [344, 152], workers: [-291, 118], tv: [-420, -1010] };

export function buildLandmarks(k) {
  const { add, box, pole, rod, place, sign, redStar, lamped, solid, metal, glow, cornice, campus, ice, flats, stone, cube, round, eight, roof, tent, star, needle, ball, cone, smoke } = k, tau = Math.PI*2;
  // An empty shape holds the place until the statue is ready.
  const statue = name => { const g = new T.BufferGeometry(), fill = ({ position, normal, index }) => { g.setAttribute('position', new T.BufferAttribute(position, 3)); g.setAttribute('normal', new T.BufferAttribute(normal, 3)); if (index) g.setIndex(new T.BufferAttribute(index, 1)); k.arrived?.(); }; if (k.carve) k.carve(name, fill); else fill(statues[name]()); return g; };
  const gold = new T.MeshStandardMaterial({ roughness: .3, metalness: .35, emissive: 0x7a4a00, emissiveIntensity: .8 });
  const V = (...p) => p.map(q => new T.Vector2(...q)), lathe = (n, ...p) => new T.LatheGeometry(V(...p), n);
  const WARM = 0xffd9a0, DARK = 0x2a3140;

  // ---- The Harbin Institute of Technology. Drawn in metres after photographs: 82 m to the star, 262 m from end to end.
  const tin = lamped(0xffffff, { rough: .48, metal: .25, tint: 0x9fc0ff, power: .10, from: [0, .2, 1], y: [0, 400], snow: .80, seams: true });
  const hips = new Map();
  function hip(w, d) { // a hipped roof with a ridge, one metre high
    const key = Math.round(w/d*20); if (!hips.has(key)) { const r = Math.max(0, .5-.5*d/w), p = [[-.5, 0, -.5], [.5, 0, -.5], [.5, 0, .5], [-.5, 0, .5], [-r, 1, 0], [r, 1, 0]], f = [3, 2, 5, 3, 5, 4, 1, 0, 4, 1, 4, 5, 2, 1, 5, 0, 3, 4];
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(f.flatMap(i => p[i]), 3)); g.computeVertexNormals(); hips.set(key, [g, r]); }
    return hips.get(key);
  }
  const M = 3.6, POD = 26; // millimetres in a metre, height of the terrace
  const CREAM = 0xe6b283, CHALK = 0xe9e4da, BRONZE = 0x8a5a36, GLASS = 0x1b2433;
  place(...SITES.school, 0, () => {
    const B = (x, y, z, w, h, d, c, mat) => box(x*M, POD+y*M, z*M, w*M, h*M, d*M, c, mat);
    const line = (a, b, t = .28) => rod(a[0]*M, POD+a[1]*M, a[2]*M, b[0]*M, POD+b[1]*M, b[2]*M, t*M, 0xffffff, cornice);
    let n = 0;
    // One window: glass, a white sill and a bronze cross. face: 0 front, 1 right, -1 left, 2 back.
    const pane = new T.CircleGeometry(1, 10, 0, Math.PI);
    function window(x, y, z, w, h, face, arch) {
      const lit = (n = (n*37+11)%101)%4 === 0, c = lit ? (n%3 ? 0xffd9a0 : 0xfff0cf) : GLASS, m = lit ? glow : solid, side = face === 1 || face === -1, s = face === 2 ? -1 : 1;
      const at = (dx, dy, out, ww, hh, t, col, mat) => side ? B(x+face*out, y+dy, z+dx, t, hh, ww, col, mat) : B(x+dx, y+dy, z+s*out, ww, hh, t, col, mat);
      at(0, 0, .02, w, h, .16, c, m);
      if (arch) add(pane, c, x*M, POD+(y+h)*M, (z+s*.11)*M, w/2*M, w/2*M, 1, m, face === 2 ? Math.PI : 0);
      if (face === 2) return;
      at(0, -.32, .16, w+.5, .3, .5, CHALK, solid); at(0, 0, .13, .16, h, .14, BRONZE, solid); at(0, h*.62, .13, w, .14, .14, BRONZE, solid);
    }
    const wide = (x0, x1, n, y, z, h, face = 0, w = 1.45, arch = false) => { for (let i = 0; i < n; i++) window(x0+(x1-x0)*(i+.5)/n, y, z, w, h, face, arch); };
    const deep = (z0, z1, n, y, x, h, face, w = 1.45) => { for (let i = 0; i < n; i++) window(x, y, z0+(z1-z0)*(i+.5)/n, w, h, face); };
    function covered(x, y, z, w, d, high, over = 1.1) {
      const W = w+2*over, D = d+2*over, along = W >= D, [g, r] = hip(along ? W : D, along ? D : W);
      B(x, y, z, W, .55, D, CHALK); add(g, 0x6f93b8, x*M, POD+(y+.55)*M, z*M, (along ? W : D)*M, high*M, (along ? D : W)*M, tin, along ? 0 : Math.PI/2);
      // At night a line of lamps follows every edge.
      const X = W/2, Z = D/2, Y = y+.35, top = y+.7+high, q = (a, b) => [x+a, Y, z+b], ridge = along ? [[x-r*W, top, z], [x+r*W, top, z]] : [[x, top, z-r*D], [x, top, z+r*D]];
      line(q(-X, Z), q(X, Z)); line(q(-X, -Z), q(-X, Z)); line(q(X, -Z), q(X, Z)); line(...ridge, .24);
      const ends = along ? [[-X, Z, 0], [-X, -Z, 0], [X, Z, 1], [X, -Z, 1]] : [[-X, -Z, 0], [X, -Z, 0], [-X, Z, 1], [X, Z, 1]];
      for (const [a, b, e] of ends) line([x+a, y+.6, z+b], ridge[e], .2);
    }
    // Four storeys of a side building: white ground floor, three floors of cream.
    function storeys(x, z0, z1, w, eave, bays, floors = 3) {
      const z = (z0+z1)/2, d = z1-z0; B(x, 0, z, w+.5, 4.4, d+.5, CHALK, solid); B(x, 4.4, z, w, eave-4.4, d, CREAM, campus); B(x, 4.4, z, w+.9, .35, d+.9, CHALK);
      const step = (eave-5.2)/floors; for (let f = 0; f <= floors; f++) { const y = f ? 5.4+step*(f-1) : 1.1, h = f ? Math.min(2.8, step*.62) : 2.4, zz = z1+(f ? 0 : .25);
        for (const [a, b, n] of bays) wide(x+a, x+b, n, y, zz, h); }
      return step;
    }
    // The terrace with its wall, lamps and stairs.
    B(0, -POD/M, -12, 272, POD/M, 80, 0x8f8a84); B(0, -.9, 27.8, 273, 1, 1.4, CHALK); for (let i = -13; i <= 13; i++) if (Math.abs(i) > 2) { B(i*10, 0, 27.8, 1.2, 1.7, 1.2, CHALK); add(ball, 0xffd7a0, i*36, POD+9.5, 27.8*M, 2.6, 2.6, 2.6, glow); }
    for (let i = 0; i < 7; i++) B(0, -POD/M, 27+i*1.1, 46-i*.5, POD/M*(1-(i+1)/8), 2.4, i%2 ? 0xb9b4ab : 0xa9a49b);

    // Two wings of the main building, five floors over a white one, the top row arched.
    for (const s of [-1, 1]) {
      const x = s*33.4; B(x, 0, -9, 43.7, 4.6, 18.5, CHALK); B(x, 4.6, -9, 43.2, 23.4, 18, CREAM, campus); B(x, 4.6, -9, 44, .35, 18.9, CHALK); B(x, 27.2, -9, 44.2, .8, 19, CREAM);
      wide(x-20, x+20, 15, 1.2, .25, 2.4); for (let f = 0; f < 5; f++) { wide(x-20, x+20, 15, 5.7+4.45*f, 0, f === 4 ? 2.1 : 2.75, 0, 1.45, f === 4); wide(x-20, x+20, 15, 5.7+4.45*f, -18, 2.6, 2); }
      deep(-16, -2, 4, 21, s*55, 2.6, s); for (const b of [-7.6, 6]) B(x+b, 4.8, .1, .35, 22.4, .5, 0xd8a566);
      covered(x, 28, -9, 43.2, 18, 6.2);
      for (let i = -1; i <= 1; i++) add(ball, 0x6f93b8, (x+i*12)*M, POD+30.6*M, -4.4*M, 1.1*M, 1.1*M, 1.6*M, tin);
      // Covered way, then the side building: Machinery on one hand, Electrical Engineering on the other.
      const L = s*60.4; storeys(L, -14, -3, 11.6, 16.6, [[-4.6, 4.6, 2]]); covered(L, 16.6, -8.5, 11.6, 11, 3.2, .3);
      const c = s*99; storeys(c-s*22.2, -3, 14, 22, 18.4, [[-9.6, 9.6, 7]]); storeys(c+s*22.2, -3, 14, 22, 18.4, [[-9.6, 9.6, 8]]);
      storeys(c, -4, 17, 23, 19.8, [[-10.6, -5.6, 2], [5.6, 10.6, 2]]); wide(c-4.8, c+4.8, 3, 1.1, 17.25, 2.4);
      for (let f = 0; f < 3; f++) { wide(c-4.8, c+4.8, 3, 5.4+4.87*f, 17, 3, 0, 1.8); B(c, 8.9+4.87*f, 17.05, 8.8, .8, .2, 0xc98f5e); } for (let i = 0; i < 4; i++) B(c-4.8+3.2*i, 4.8, 17.2, .7, 14.2, .7, CHALK);
      for (const e of [-1, 1]) { const X = c+e*33.2; for (let f = 0; f < 4; f++) deep(-1.5, 12.5, 4, f ? 5.4+4.4*(f-1) : 1.1, X, f ? 2.7 : 2.4, e); }
      covered(c-s*22.2, 18.4, 5.5, 22, 17, 4.6); covered(c+s*22.2, 18.4, 5.5, 22, 17, 4.6); covered(c, 19.8, 6.5, 23, 21, 6.4);
      // The wings that run back along the side street.
      B(c, 0, -20, 15, 4.4, 34, CHALK); B(c, 4.4, -20, 14.4, 10.6, 34, CREAM, campus); for (const e of [-1, 1]) for (let f = 0; f < 3; f++) deep(-36, -5, 9, f ? 5.6+4.8*(f-1) : 1.1, c+e*7.4, 2.6, e); covered(c, 15, -20, 14.4, 33, 4);
      storeys(c, -52, -36, 48, 20.8, [[-22, -9, 4], [9, 22, 4]]); for (const e of [-1, 1]) for (let f = 0; f < 4; f++) deep(-50, -38, 4, f ? 5.4+5*(f-1) : 1.1, c+e*24, 2.7, e); covered(c, 20.8, -44, 48, 16, 5.4);
    }
    // The tower: three steps, a white lantern, the lit mast and its star.
    B(0, 0, -9, 24, 43, 22, CREAM, campus); for (const x of [-11.2, -5.6, 5.6, 11.2]) B(x, 4.6, 2.05, 1.3, 37.6, .5, CREAM, campus);
    B(0, 42.4, -9, 26.4, .9, 24.4, CHALK); B(0, 43.3, -9, 27, .5, 25, 0x6f93b8); line([-13.4, 43.4, 3.4], [13.4, 43.4, 3.4]); for (const s of [-1, 1]) line([s*13.4, 43.4, -21.4], [s*13.4, 43.4, 3.4]);
    for (let f = 0; f < 8; f++) { const y = 9.6+4.05*f; wide(-4.6, 4.6, 3, y, 2, 2.8, 0, 1.8); for (const s of [-1, 1]) { window(s*8.4, y, 2, 1.6, 2.6, 0); deep(-18, 0, 4, y, s*12, 2.6, s); } if (f) B(0, y-1.05, 2.05, 8.6, .55, .12, 0xc98f5e); wide(-9, 9, 5, y, -20, 2.6, 2); }
    B(0, 43.6, -9, 17, 7, 16.6, CREAM, campus); wide(-3.6, 3.6, 3, 46, -.7, 2.6, 0, 1.6); for (const s of [-1, 1]) deep(-14, -4, 3, 46, s*8.5, 2.6, s);
    for (const s of [-1, 1]) { B(s*4.4, 43.9, .3, 6.4, 1.6, .7, 0xc98f52); B(s*2.6, 45, .3, 2.6, 1.2, .6, 0xc98f52); }
    add(star, 0xffc230, 0, POD+45.6*M, .9*M, 2*M, 2*M, 2.4, gold); B(0, 50.6, -9, 19, .8, 18.6, CHALK); line([-9.6, 50.9, .4], [9.6, 50.9, .4]);
    B(0, 51.4, -9, 10.4, 10, 10.4, CREAM, campus); for (let f = 0; f < 2; f++) { wide(-3, 3, 3, 53+4.1*f, -3.8, 2.7, 0, 1.3); for (const s of [-1, 1]) deep(-12, -6, 3, 53+4.1*f, s*5.2, 2.7, s); } for (const x of [-4.6, 4.6]) B(x, 51.4, -3.7, .9, 9.6, .4, 0xd8a566);
    B(0, 61.4, -9, 12.6, .8, 12.6, BRONZE); line([-6.4, 61.7, -2.6], [6.4, 61.7, -2.6]);
    for (const [r, y, s] of [[8.1, 51.4, 1], [5, 62.2, .62]]) for (const x of [-1, 1]) for (const z of [-1, 1]) { B(x*r, y, -9+z*r, 2.2*s, 3*s, 2.2*s, 0xc98f52); add(cone, 0xc98f52, x*r*M, POD+(y+3.6*s)*M, (-9+z*r)*M, 1.7*s*M, 1.6*s*M, 1.7*s*M, solid, 0, Math.PI); }
    pole(0, POD+62.2*M, -9*M, 3*M, 2.6*M, CHALK, campus, eight); pole(0, POD+64.8*M, -9*M, 2.2*M, 2.6*M, CHALK, campus, eight); pole(0, POD+67.4*M, -9*M, 2.5*M, .5*M, 0x242a33);
    pole(0, POD+67.9*M, -9*M, .62*M, 12*M, 0xbfe4ff, glow, needle); redStar(0, POD+81.4*M, -9*M, 2.1*M);
    // The portico, white.
    B(0, 0, 9, 45, 2.4, 17, 0xb9b4ab); for (let i = 0; i < 4; i++) B(0, 0, 18+i*1, 26, 2.4-(i+1)*.5, 1.6, 0xa9a49b);
    B(0, 2.4, 2.6, 30, 8, 1, 0xd9d2c4); for (let i = -2; i <= 2; i++) B(i*3.6, 2.6, 3.2, 2.7, 6.2, .3, i%2 ? 0xffc985 : 0xffe2b0, glow);
    for (const x of [-20.4, -17.4, 17.4, 20.4]) for (const z of [6, 14]) pole(x*M, POD+2.4*M, z*M, .8*M, 8.4*M, CHALK, campus); for (const x of [-11, -4, 4, 11]) for (const o of [0, .9]) pole((x+(x > 0 ? o : -o))*M, POD+2.4*M, 16.4*M, .62*M, 8.4*M, CHALK, campus);
    B(0, 10.8, 8.4, 45, 2, 14, CHALK, campus); B(0, 12.8, 8.4, 46, .5, 15, CHALK); B(0, 10.6, 10.4, 25.4, 5.8, 15, CHALK, campus); B(0, 16.4, 10.4, 26.4, .5, 16, CHALK); line([-13, 16.7, 18.5], [13, 16.7, 18.5], .24);
    B(0, 12.2, 17.98, 21, 2.6, .3, 0xd9ccb6, campus); // Two groups of ice, only at night.
    const hues = [0x7fd0ff, 0x9ab8ff, 0xffa8c8, 0x8af0dd, 0xffd28a];
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const a = i*tau/5, r = i === 5 ? 0 : 13, h = i === 5 ? 46 : 20+5*(i%3), x = s*250+r*Math.cos(a), z = 21*M+r*Math.sin(a)*.7, w = i === 5 ? 7 : 4.4; box(x, POD, z, w, h*.6, w, hues[(i+(s > 0 ? 2 : 0))%5], ice); add(tent, hues[(i+(s > 0 ? 2 : 0))%5], x, POD+h*.8, z, w*.55, h*.42, w*.55, ice); }
  });

  // ---- The conquerors of space: a rocket on a plume of titanium, in the middle of everything.
  place(...SITES.plume, 0, () => {
    const H = 318, bend = t => 46*(t**1.9)-34, half = t => 40*(1-t)**1.75+2.0, thick = t => 17*(1-t)**1.2+1.7, p = [], N = 40;
    // Each side keeps its own points, smooth from the foot to the tip and sharp at the edges.
    const ring = t => [[bend(t)-half(t)*1.0, 0], [bend(t)-half(t)*.12, thick(t)], [bend(t)+half(t)*.62, 0], [bend(t)-half(t)*.12, -thick(t)]].map(([x, z]) => [x, H*t, z]);
    const ix = []; for (let j = 0; j < 4; j++) for (let i = 0; i <= N; i++) { const a = ring(i/N), n = p.length/3; p.push(...a[j], ...a[(j+1)%4]); if (i < N) ix.push(n, n+2, n+1, n+1, n+2, n+3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
    const steel = lamped(0xffffff, { rough: .30, metal: .55, tint: 0xa8c8ff, power: .62, from: [.35, -.15, 1], y: [0, 380], snow: 0, bands: 5.2, both: true });
    add(g, 0xc6cfda, 0, 14, 0, 1, 1, 1, steel);
    const tip = [bend(1), 14+H, 0], lean = -.20; add(round, 0xd5dce6, tip[0]+1.6, tip[1]+8, 0, 2.7, 20, 2.7, steel, 0, 0, lean); add(cone, 0xd5dce6, tip[0]+5.2, tip[1]+24, 0, 2.7, 13, 2.7, steel, 0, 0, lean); for (let i = 0; i < 4; i++) add(cube, 0xaeb8c6, tip[0]-.2, tip[1]-1, 0, i%2 ? .7 : 9, 7, i%2 ? 9 : .7, steel, 0, 0, lean);
    add(ball, 0xff4a30, tip[0]+7, tip[1]+31.5, 0, 1.6, 1.6, 1.6, glow);
    // Granite steps, and the planets on their orbits in the paving.
    box(-6, 0, 0, 104, 8, 40, 0x7b7672); box(-6, 8, 0, 92, 6, 32, 0x8c8781); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) box(-44+i*9, 8.6, s*16.3, 5, 4.6, .8, i%2 ? 0xc79a5a : 0xa57a45);
    for (const [i, r] of [34, 46, 57, 67, 76].entries()) { add(new T.TorusGeometry(r, .55, 4, 80).rotateX(Math.PI/2), i%2 ? 0x86b4ff : 0xffcf8a, 0, 1.5, 0, 1, 1, 1, glow); const a = [2.5, .5, 5.2, 1.9, 4.1][i]; pole(r*Math.cos(a), 0, r*Math.sin(a), 1.1, 9, 0x8a8f98); add(ball, [0xd8b48a, 0xffc27a, 0x7fb4ff, 0xff7a55, 0xe8cf9a][i], r*Math.cos(a), 12, r*Math.sin(a), 3.2+.5*i, 3.2+.5*i, 3.2+.5*i, i%2 ? metal : glow); }
  });

  // ---- Gagarin, in the hairpin: the road goes round him.
  const steel = lamped(0xffffff, { rough: .34, metal: .5, tint: 0xb9d2ff, power: .55, from: [-.4, -.2, 1], y: [80, 270], snow: .15 });
  place(...SITES.gagarin, -Math.PI/2, () => {
    const S = SQUARE;
    const flute = lathe(40, [14, 0], [10.6, 7], [7.8, 22], [6.8, 48], [7, 74], [8.2, 94], [9.4, 100], [9.4, 103], [0, 103]), p = flute.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.round((Math.atan2(z, x)/tau+1)*40)%2 ? .90 : 1; p.setX(i, x*a); p.setZ(i, z*a); } flute.computeVertexNormals();
    pole(0, S-22, 0, 24, 25, 0x6d6a69); pole(0, S+3, 0, 19, 3, 0x7c7976); add(flute, 0xc2cad6, 0, S+6, 0, 1, 1, 1, steel); add(statue('gagarin'), 0xd4dbe6, 0, S+109, 0, 4.1, 4.1, 4.1, steel);
    add(ball, 0xb6beca, 12, S+11, 11, 5.6, 5.6, 5.6, steel); add(new T.TorusGeometry(26, .6, 4, 60).rotateX(Math.PI/2), 0xa9c8ff, 0, S+.8, 0, 1, 1, 1, glow);
  });

  // ---- The worker and the woman of the collective farm, on a tall pier inside a switchback.
  place(...SITES.workers, .35, () => {
    const amber = lamped(0xffffff, { rough: .75, tint: 0xff9a45, power: .62, from: [.3, -.3, 1], y: [0, 170], snow: .6 }), bright = lamped(0xffffff, { rough: .32, metal: .5, tint: 0xffc98a, power: .55, from: [.3, -.3, 1], y: [60, 250], snow: .1 });
    box(0, 0, 0, 42, 6, 30, 0x5d5450); box(0, 6, 0, 34, 14, 23, 0x3d2c28); box(0, 20, 0, 25, 92, 15, 0xc9b28f, amber);
    for (const [h, w] of [[84, 29], [66, 32], [48, 35]]) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) box((i-1)*w*.32, 6, s*(9+(84-h)*.09), 5.4, h, 3.4, 0xd8c29c, amber);
    for (const s of [-1, 1]) for (const [h, o] of [[78, 14.5], [56, 17.5]]) box(s*o, 6, 0, 3.4, h, 9, 0xd8c29c, amber); box(0, 112, 0, 28, 3, 17, 0xe2d2b0, amber);
    add(statue('workers'), 0xd6dbe2, 0, 115.4, 0, 2.5, 2.5, 2.5, bright);
  }, 1);

  // ---- The Motherland on her hill, straight ahead of the grid.
  place(...SITES.mother, -Math.PI/2-.12, () => {
    const hill = lathe(48, [215, -2], [170, 8], [120, 30], [74, 50], [40, 58], [0, 59]); add(hill, 0xb5a98c, 0, 0, 0, 1, 1, 1);
    const grey = lamped(0xffffff, { rough: .85, tint: 0xdfe6ff, power: .72, from: [-.35, -.35, 1], y: [40, 420], snow: .55 });
    box(0, 54, 0, 62, 9, 56, 0x9c9a96); box(0, 63, 0, 50, 4, 44, 0xaaa8a3); add(statue('motherland'), 0xc9c8c2, 0, 67, 0, 3.75, 3.75, 3.75, grey); add(ball, 0xff4a30, -6.4*3.75, 67+86.3*3.75, -3.65*3.75, 1.7, 1.7, 1.7, glow);
    // Stairs up the slope with lamps on both sides, and two walls of ruins with faces of stone.
    for (let i = 0; i < 26; i++) { const t = i/25, y = 1+56*(1-t)**1.25, z = 34+176*t; box(0, y-3, z, 30, 4, 8, i%2 ? 0xa3a19c : 0x918f8b); if (i%3 === 0) for (const s of [-1, 1]) { pole(s*19, y, z, .7, 9, 0x2a2f38); add(ball, 0xffd9a8, s*19, y+10, z, 1.9, 1.9, 1.9, glow); } }
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) add(cube, 0x84817c, s*(44+i*3), 26-i*2+4*(i%3), 112+i*13, 7, 34-3*i+7*(i%2), 14, solid, s*.24, 0, s*.07);
  });

  // ---- Druzhba: a cog wheel of rooms on three legs, glass domes on the roof.
  place(...SITES.druzhba, 0, () => {
    const pale = lamped(0xffffff, { rough: .8, tint: 0xffc489, power: .42, from: [-1, -.7, .2], y: [0, 230], snow: 1 });
    add(lathe(36, [30, 0], [25, 26], [30, 56], [58, 78], [84, 88], [84, 92], [0, 92]), 0xb3aca2, 0, 0, 0, 1, 1, 1, pale); for (let i = 0; i < 3; i++) { const a = i*tau/3+.4; rod(74*Math.cos(a), 0, 74*Math.sin(a), 58*Math.cos(a), 84, 58*Math.sin(a), 15, 0xa8a197, pale, cube, 24); }
    pole(0, 90, 0, 84, 74, 0x6d6a6c, solid, new T.CylinderGeometry(1, 1, 1, 48));
    for (let f = 0; f < 4; f++) for (let i = 0; i < 32; i++) { const a = (i+.5*(f%2))*tau/32, r = 90, y = 94+f*17.5, c = Math.cos(a), s = Math.sin(a), lit = (i*7+f*13)%5 < 2;
      add(cube, 0xc3bbb0, r*c, y+7, r*s, 17, 13.4, 11.4, pale, -a+(f%2 ? .28 : -.28)); add(cube, lit ? 0xffcf94 : 0x1c2532, (r+8.4)*c, y+7, (r+8.4)*s, 1.2, 8.6, 7.4, lit ? glow : solid, -a+(f%2 ? .28 : -.28)); }
    pole(0, 164, 0, 88, 5, 0xb9b1a6, pale, new T.CylinderGeometry(1, 1, 1, 48)); pole(0, 169, 0, 44, 13, 0xa39b91, pale, new T.CylinderGeometry(1, 1, 1, 24)); const dome = new T.SphereGeometry(1, 24, 10, 0, tau, 0, Math.PI/2);
    add(dome, 0xdfe9f5, 0, 182, 0, 30, 20, 30, steel); for (const a of [.5, 2.6, 4.7]) { pole(58*Math.cos(a), 169, 58*Math.sin(a), 14, 9, 0xb9b1a6, pale); add(dome, 0xf2ead9, 58*Math.cos(a), 178, 58*Math.sin(a), 14, 13, 14, steel); }
    add(new T.TorusGeometry(88.5, .9, 4, 90).rotateX(Math.PI/2), 0xff5a3a, 0, 169.5, 0, 1, 1, 1, glow); pole(0, 200, 0, 1, 34, 0xd0d6df, metal); add(ball, 0xff4a30, 0, 236, 0, 2, 2, 2, glow);
  });

  // ---- The cinema: two halls whose rows of seats rise outwards, under one roof that dips like a saddle.
  place(...SITES.cinema, Math.PI, () => {
    const W = 172, N = 36, top = u => 74+74*Math.abs(u)**1.8, low = u => 40+92*Math.abs(u)**1.55, deep = u => 58+26*Math.abs(u), grid = [], face = [], foot = [];
    const quad = (o, a, b, c, d) => o.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let i = 0; i < N; i++) { const u = -1+2*i/N, v = u+2/N, X = [u, v].map(q => q*W), Z = [u, v].map(deep), TY = [u, v].map(top), LY = [u, v].map(low), J = 8;
      for (let j = 0; j < J; j++) { const s = -1+2*j/J, e = s+2/J, sag = q => 9*(q*q-1); quad(grid, [X[0], TY[0]+sag(e), e*Z[0]], [X[1], TY[1]+sag(e), e*Z[1]], [X[1], TY[1]+sag(s), s*Z[1]], [X[0], TY[0]+sag(s), s*Z[0]]); }
      quad(foot, [X[0], LY[0], -Z[0]], [X[1], LY[1], -Z[1]], [X[1], LY[1], Z[1]], [X[0], LY[0], Z[0]]);
      for (const s of [1, -1]) { const q = [[X[0], LY[0], s*Z[0]], [X[1], LY[1], s*Z[1]], [X[1], TY[1], s*Z[1]], [X[0], TY[0], s*Z[0]]]; quad(face, ...(s > 0 ? q : [q[1], q[0], q[3], q[2]])); } }
    for (const s of [1, -1]) { const u = s, q = [[W*u, low(1), deep(1)], [W*u, low(1), -deep(1)], [W*u, top(1), -deep(1)], [W*u, top(1), deep(1)]]; quad(face, ...(s > 0 ? q : [q[1], q[0], q[3], q[2]])); }
    const make = p => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; };
    const shell = lamped(0xffffff, { rough: .85, tint: 0xffa869, power: .62, from: [0, -.45, 1], y: [10, 190], snow: 1, both: true });
    for (const g of [make(grid), make(face), make(foot)]) add(g, 0xc9bba8, 0, 10, 0, 1, 1, 1, shell);
    for (let i = -8; i <= 8; i++) for (const s of [-1, 1]) { const u = i/8.4, y = low(u)+10; box(u*W, 10, s*(deep(u)-13), 3.2, y-10, 5, 0xbfb09c, shell); }   // ribs under the rows
    for (let i = -10; i <= 10; i++) { const u = i/10.6; if (Math.abs(u) > .97) continue; rod(u*W, 10+low(u)*.98, -deep(u)*.96, u*W, 10+low(u)*.98, deep(u)*.96, 2.4, 0xa8998a, shell); }
    box(0, 0, 0, 2*W+60, 5, 190, 0x8a8580); box(0, 5, 0, 2*W+30, 5, 166, 0x9a958f); box(0, 10, -2, 250, 30, 84, 0x2a2623); box(0, 12, 40.4, 246, 24, .8, 0xffc98c, glow); for (let i = -20; i <= 20; i++) box(i*6, 10, 41.2, 1, 30, 1.6, 0x3a3532); box(0, 38, 60, 214, 3.4, 44, 0xd8cab4, shell); box(0, 41.4, 80, 150, 9, 1.6, 0x8c241a);
    k.mosaic('film', 0, 67.5, 65.6, 62, 20, 0); for (let i = -3; i <= 3; i++) box(i*20, 80, 52, 1, 22, 1, 0x4a4f58); sign('КОСМОС', 0, 103, 53, 132, 26, 0); sign('КИНОТЕАТР', 0, 45.9, 81.2, 80, 7.6, 0);
    for (const x of [-108, 108]) { box(x, 45, 60, 34, 27, 1.6, 0x4a2a26); k.mosaic(x < 0 ? 'sputnik' : 'pilot', x, 58.5, 61.2, 32, 25, 0); }
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { pole(s*(24+i*26), 5, 88, .8, 34, 0xc9ced6, metal); box(s*(24+i*26)+4.2, 28, 88, 8, 11, .5, i%2 ? 0xc33a2c : 0xd9a441); }
  });

  // ---- The circus: a crown of leaning concrete pillars round a drum.
  place(...SITES.circus, Math.PI*.93, () => {
    const pale = lamped(0xffffff, { rough: .85, tint: 0xffb673, power: .58, from: [0, -.5, 1], y: [0, 130], snow: .8, round: true });
    pole(0, 0, 0, 104, 6, 0x8d8883, solid, new T.CylinderGeometry(1, 1, 1, 48)); pole(0, 6, 0, 74, 20, 0xffc88a, glow, new T.CylinderGeometry(1, 1, 1, 48)); pole(0, 24, 0, 82, 6, 0xbfb3a2, pale, new T.CylinderGeometry(1, 1, 1, 48)); pole(0, 30, 0, 70, 50, 0x2a3040, solid, new T.CylinderGeometry(1, 1, 1, 48));
    for (let i = 1; i < 19; i++) { const a = (i+.5)*tau/20; for (const d of [-.09, .09]) { const b = a+d*.35, c = a+d*1.5; rod(76*Math.sin(b), 6, 76*Math.cos(b), 96*Math.sin(c), 96, 96*Math.cos(c), 6.4, 0xcbbfae, pale, cube, 10); } if (i%2) add(cube, 0xffb56a, 70.6*Math.sin(a), 55, 70.6*Math.cos(a), 10, 40, .8, glow, a); }
    add(new T.TorusGeometry(92, 4.6, 4, 60).rotateX(Math.PI/2), 0xc6baa8, 0, 90, 0, 1, 1.5, 1, pale); add(lathe(48, [92, 0], [70, 9], [34, 17], [0, 19]), 0xa59d92, 0, 88, 0, 1, 1, 1, pale); pole(0, 104, 0, 22, 12, 0xffd7a0, glow); pole(0, 116, 0, 25, 3, 0xb5a998, pale); redStar(0, 128, 0, 7);
    add(cube, 0xc0b4a3, 0, 78, 88, 40, 42, 12, pale); add(round, 0x5e3c22, 0, 52, 90, 21, 5, 21, lamped(0xffffff, { rough: .4, metal: .6, tint: 0xffa04f, power: .5, from: [0, -.3, 1], y: [0, 120], snow: 0 }), 0, Math.PI/2); k.mosaic('clown', 0, 52, 92.9, 29, 29, 0); sign('ЦИРК', 0, 85, 94.6, 34, 15, 0);
  });

  // ---- The airport of Zvartnots: a ring of slanted glass with a mushroom in the middle.
  place(...SITES.airport, 0, () => {
    const pale = lamped(0xffffff, { rough: .8, tint: 0xffc489, power: .5, from: [-.3, -.6, -1], y: [0, 230], snow: 1, round: true });
    add(lathe(64, [116, 0], [104, 34], [84, 38], [70, 22], [70, 0]), 0xb7ab9b, 0, 0, 0, 1, 1, 1, pale); for (let i = 0; i < 40; i++) { const a = i*tau/40, c = Math.cos(a), s = Math.sin(a); rod(117*c, 4, 117*s, 105*c, 33, 105*s, 9, 0xffcb92, glow, cube, 1.2); rod(118*c, 0, 118*s, 101*c, 41, 101*s, 2.6, 0xcbbfae, pale, cube, 6); }
    add(lathe(32, [15, 0], [10.5, 30], [9, 120], [11, 140], [30, 158], [41, 166], [43, 176], [38, 181], [38, 188], [24, 191], [22, 204], [26, 206], [24, 214], [0, 217]), 0xc6baa9, 0, 0, 0, 1, 1, 1, pale);
    for (const [y, r, h] of [[171, 42.6, 5], [184.500, 38.4, 4.4], [210, 25.6, 4.6]]) pole(0, y-h/2, 0, r, h, 0xffc98a, glow, new T.CylinderGeometry(1, 1, 1, 40, 1, true)); pole(0, 217, 0, 1.2, 40, 0xc9ced6, metal); add(ball, 0xff4a30, 0, 258, 0, 2.4, 2.4, 2.4, glow);
    for (let i = 0; i < 12; i++) { const a = (i+.5)*tau/12; rod(9*Math.cos(a), 138, 9*Math.sin(a), 39*Math.cos(a), 166, 39*Math.sin(a), 2.6, 0xd6cab8, pale, cube, 4); }
    sign('АЭРОПОРТ ЗВЕЗДА', 0, 51, -100, 130, 15, Math.PI); for (let i = -1; i <= 1; i += 2) rod(i*50, 38, -100, i*50, 46, -100, 1.4, 0x3a4048);
  });

  // ---- The saucer on the hill, with the star that can be seen from every corner.
  place(...SITES.saucer, Math.PI/2, () => {
    add(lathe(48, [300, -2], [240, 8], [176, 34], [120, 62], [92, 70], [0, 71]), 0xaea48a, 0, 0, 0, 1, 1, 1); const pale = lamped(0xffffff, { rough: .85, tint: 0xbfd0ff, power: .60, from: [.2, -.6, 1], y: [60, 320], snow: 1, round: true });
    add(lathe(64, [62, 0], [56, 14], [66, 24], [112, 46], [118, 53], [117, 62], [104, 70], [60, 80], [0, 86]), 0xb8b4ad, 0, 69, 0, 1, 1, 1, pale); pole(0, 116.5, 0, 116.4, 6.4, 0xffcf96, glow, new T.CylinderGeometry(1, 1, 1, 64, 1, true)); for (let i = 0; i < 48; i++) { const a = i*tau/48; add(cube, 0x57534f, 116.6*Math.sin(a), 119.8, 116.6*Math.cos(a), 2.4, 7.4, 1.8, solid, a); }
    box(-92, 60, -56, 34, 226, 20, 0xb4b0a9, pale); box(-64, 60, -56, 14, 206, 26, 0xa6a29b, pale); for (const s of [1, -1]) { add(star, 0xff3a26, -92, 250, -56+s*10.6, 14, 14, 3, glow); box(-92, 100, -56+s*10.3, 3, 120, .6, 0xff5a3a, glow); } add(ball, 0xff4a30, -92, 289, -56, 2.4, 2.4, 2.4, glow);
    for (let i = 0; i < 14; i++) { const t = i/13; box(0, 70-62*t**1.2-3, 78+170*t, 26, 4, 14, i%2 ? 0x9b9993 : 0x8b8984); if (i%2) for (const s of [-1, 1]) add(ball, 0xffd9a8, s*17, 76-62*t**1.2, 78+170*t, 2, 2, 2, glow); }
  });

  // ---- The ministry of roads: bars of offices stacked across each other like timber.
  place(...SITES.ministry, .35, () => {
    const c = 0xa39d95; for (const [x, z, h] of [[-46, -20, 196], [52, 18, 232], [4, 44, 150]]) box(x, 0, z, 26, h, 26, 0x8d8780, stone);
    for (const [x, z, y, w, d] of [[0, 18, 34, 170, 24], [0, 18, 114, 158, 24], [6, 18, 188, 128, 24], [-46, 10, 74, 24, 150], [52, 4, 74, 24, 138], [-46, 0, 154, 24, 118], [52, 14, 150, 24, 126]]) { box(x, y, z, w, 25, d, c, stone); box(x, y+25, z, w+2, 1.6, d+2, 0x77726c); }
    redStar(52, 244, 18, 8); for (const [x, z, y, w] of [[0, 30.4, 32, 168], [0, 30.4, 112, 156]]) box(x, y, z, w, 1.2, .8, 0xff5a34, glow); sign('МИР · ТРУД · МАЙ', 6, 223, 30, 120, 16, 0);
  });

  // ---- Far away: the television tower, three cooling towers with their steam.
  place(...SITES.tv, 0, () => {
    const pale = lamped(0xffffff, { rough: .8, tint: 0xffb072, power: .35, from: [0, -.5, 1], y: [0, 700], snow: .4, round: true });
    add(lathe(24, [64, 0], [38, 60], [27, 150], [20, 330], [17, 470], [0, 470]), 0xaaa59d, 0, 0, 0, 1, 1, 1, pale); for (const [y, r, h] of [[400, 34, 18], [424, 38, 14], [446, 30, 14]]) { pole(0, y, 0, r, h, 0x6a6d75, metal); pole(0, y+h*.3, 0, r+.6, h*.4, 0xffc98a, glow); }
    pole(0, 470, 0, 8, 120, 0xc9ced6, metal); pole(0, 590, 0, 4.4, 120, 0xb9402f, solid); pole(0, 710, 0, 2, 90, 0xd6dae0, metal); for (const y of [540, 640, 720, 800]) add(ball, 0xff3a26, 0, y, 0, y === 800 ? 6 : 9, 5, y === 800 ? 6 : 9, glow);
  });
  for (const [x, z, s] of [[-1010, 790, 1.1], [-880, 850, 1], [-985, 935, 1.2]]) place(x, z, 0, () => { add(lathe(36, [70, 0], [58, 44], [47, 100], [45, 122], [50, 156]), 0x99958f, 0, 0, 0, s, s, s, lamped(0xffffff, { rough: .9, tint: 0xff9a5a, power: .30, from: [1, -.3, -1], y: [0, 240], snow: .3, both: true, round: true })); add(new T.TorusGeometry(50*s, 1.6, 4, 40).rotateX(Math.PI/2), 0xff4a30, 0, 157*s, 0, 1, 1, 1, glow); smoke.push([x, 160*s, z, 3.2]); });
  place(-820, 940, 0, () => { pole(0, 0, 0, 11, 300, 0x9a5846, solid, k.needleWide); for (const q of [.95, .82, .69]) pole(0, 300*q-14, 0, 8, 16, 0xd9d4c8); add(ball, 0xff3a26, 0, 303, 0, 4, 4, 4, glow); smoke.push([-820, 300, 940, 1.6]); });
}

// Places where no tree, lamp or house may stand.
export function occupied(x, z, r = 0) {
  if (Math.abs(z+303) < 18+r || Math.abs(z-318) < 17+r || Math.abs(x+560) < 17+r || Math.abs(x-650) < 17+r) return true;
  if (x > AXIS-500-r && x < AXIS+500+r && z > -690-r && z < -322+r) return true;
  return [[...SITES.mother, 218], [...SITES.druzhba, 112], [...SITES.circus, 112], [...SITES.airport, 126], [...SITES.saucer, 235], [...SITES.ministry, 105], [...SITES.plume, 82], [...SITES.workers, 32],
    [AXIS, 442, 118], [AXIS-110, 442, 104], [AXIS+110, 442, 104], [344, -126, 44], [-396, 146, 46], [-176, 152, 50]].some(([u, v, q]) => Math.hypot(x-u, z-v) < q+r);
}
