import * as T from 'three';
import { drawMosaic } from './Mosaic.js';
import { letter } from './Lettering.js';

// The hairpin of track 05 runs under Gagarin square. The road itself is not touched. The square is raised around it in
// terraces of stone, like the Cascade of Yerevan. Below there is a hall like a metro station, and its roof is glass.
export const SQUARE = 72;                       // height of the square at the statue
const OVER = 21;                                // the square follows the road, this far above it
const FIRST = 505, LAST = 645, WALL = 19.5, SLOT = 16.4, EDGE = 36, STEP = 11, STEPS = 4; // samples of the road, half widths
export const underSquare = (x, z, r = 0) => Math.hypot(x-338, z-148) < 172+r && x > 240-r;

export function buildMetro(k, track) {
  const { add, rod, sign, mosaic, lamped, solid, glow, ball, cube, round, metal, random } = k;
  let along = 0; const way = track.samples.map((s, i) => { const [x, y, z] = s.position.map(n => n*1000), l = Math.hypot(s.tangent[0], s.tangent[2]), p = track.samples[i-1]?.position; if (p) along += Math.hypot(x-p[0]*1000, z-p[2]*1000); return { x, y, z, tx: s.tangent[0]/l, tz: s.tangent[2]/l, u: along }; });
  const at = (i, o) => [way[i].x-way[i].tz*o, way[i].z+way[i].tx*o]; // o > 0 is the inside of the bend
  // A ribbon along the road between two lines given as [offset, height]. Heights may follow the road.
  function ribbon(a, b, from = FIRST, to = LAST, step = 2) {
    const p = [], uv = [], q = (f, i) => { const [o, y] = f(i), [x, z] = at(i, o); return [x, y, z]; };
    for (let i = from; i < to; i += step) { const j = Math.min(to, i+step), [A, B, C, D] = [q(a, i), q(b, i), q(b, j), q(a, j)], [u, v] = [way[i].u, way[j].u]; p.push(...A, ...B, ...C, ...A, ...C, ...D); uv.push(u/88, 0, u/88, 1, v/88, 1, u/88, 0, v/88, 1, v/88, 0); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
  }
  const flat = (...quads) => { const p = []; for (const [a, b, c, d] of quads) p.push(...a, ...b, ...c, ...a, ...c, ...d); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; };
  const here = (g, c, m) => add(g, c, 0, 0, 0, 1, 1, 1, m), h = i => way[i].y+OVER;

  // ---- the hall ----
  const wall = document.createElement('canvas'); wall.width = 2048; wall.height = 512; const c = wall.getContext('2d');
  c.fillStyle = '#e4d6bd'; c.fillRect(0, 0, 2048, 512); for (let i = 0; i < 260; i++) { c.strokeStyle = `rgba(${i%2 ? '150,120,90' : '255,250,238'},${.05+.12*random()})`; c.lineWidth = 1+3*random(); const x = 2048*random(), y = 512*random(); c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x+40, y+30*random(), x+70, y-40*random(), x+130, y+50*random()); c.stroke(); }
  ['rocket', 'atom', 'pilot', 'sputnik'].forEach((kind, i) => { const x = i*512;
    c.save(); c.beginPath(); c.moveTo(x+148, 400); c.lineTo(x+148, 190); c.arc(x+256, 190, 108, Math.PI, 0); c.lineTo(x+364, 400); c.closePath(); c.fillStyle = '#b98a3e'; c.fill(); c.clip(); drawMosaic(c, kind, x+158, 84, 196, 306, 6, random); c.restore();
    c.lineWidth = 9; c.strokeStyle = '#b98a3e'; c.beginPath(); c.moveTo(x+148, 400); c.lineTo(x+148, 190); c.arc(x+256, 190, 108, Math.PI, 0); c.lineTo(x+364, 400); c.closePath(); c.stroke();
    for (const o of [0, 440]) { const g = c.createLinearGradient(x+o, 0, x+o+72, 0); g.addColorStop(0, '#5d1f1a'); g.addColorStop(.35, '#a4463a'); g.addColorStop(1, '#54201b'); c.fillStyle = g; c.fillRect(x+o, 40, 72, 400); c.fillStyle = '#c99a4a'; c.fillRect(x+o-6, 34, 84, 22); c.fillRect(x+o-6, 424, 84, 18); } });
  c.fillStyle = '#2c2a30'; c.fillRect(0, 440, 2048, 72); c.fillStyle = '#c99a4a'; c.fillRect(0, 436, 2048, 6); c.fillStyle = '#8c2a20'; c.fillRect(0, 0, 2048, 30); c.fillStyle = '#e0b65c'; c.fillRect(0, 28, 2048, 6);
  const map = new T.CanvasTexture(wall); map.wrapS = T.RepeatWrapping; map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  const marble = new T.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffe0b4, emissiveIntensity: .40, roughness: .38, side: T.DoubleSide }), vault = new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0x8a6c42, emissiveIntensity: .8, roughness: .8, side: T.DoubleSide }), always = new T.MeshBasicMaterial();
  for (const s of [-1, 1]) {
    here(ribbon(i => [s*WALL, way[i].y-7], i => [s*WALL, h(i)-9]), 0xffffff, marble); here(ribbon(i => [s*WALL, -1], i => [s*WALL, way[i].y-7]), 0x2f2d33, vault);
    here(ribbon(i => [s*WALL, h(i)-9], i => [s*(WALL-1.6), h(i)-4.2]), 0xe9dcc2, vault); here(ribbon(i => [s*(WALL-1.6), h(i)-4.2], i => [s*SLOT, h(i)-1.4]), 0xe9dcc2, vault); here(ribbon(i => [s*(WALL-.5), h(i)-9.6], i => [s*(WALL-.5), h(i)-8.6]), 0xffd9a0, always);
    for (let i = FIRST+3; i < LAST; i += 6) { const [x, z] = at(i, s*(WALL-2.1)); add(ball, 0xfff3da, x, h(i)-11.8, z, 1.25, 1.25, 1.25, always); add(cube, 0x8a6a34, x, h(i)-10, z, .5, 2, .5, metal); }
  }
  here(ribbon(i => [-WALL, way[i].y-6.8], i => [WALL, way[i].y-6.8]), 0x3a383e, vault);

  // ---- the glass and its ribs ----
  const glass = new T.MeshPhysicalMaterial({ color: 0xcfe6f2, roughness: .06, metalness: 0, transparent: true, opacity: .17, side: T.DoubleSide, depthWrite: false }), arch = n => { const a = Math.PI*(1-n/6); return [SLOT*Math.cos(a), 9*Math.sin(a)-.6]; };
  for (let n = 0; n < 6; n++) here(ribbon(i => [arch(n)[0], h(i)+arch(n)[1]], i => [arch(n+1)[0], h(i)+arch(n+1)[1]]), 0xffffff, glass);
  for (let i = FIRST, j = 0; i <= LAST; i += 5, j++) for (let n = 0; n < 6; n++) { const [a, b] = [arch(n), arch(n+1)], [x, z] = at(i, a[0]), [u, v] = at(i, b[0]), w = j%4 ? .7 : 1.5; rod(x, h(i)+a[1], z, u, h(i)+b[1], v, w, j%4 ? 0xdfe4ea : 0xb98a3e, metal, cube, w); }
  for (const n of [0, 2, 4, 6]) here(ribbon(i => [arch(n)[0]-.45, h(i)+arch(n)[1]+.3], i => [arch(n)[0]+.45, h(i)+arch(n)[1]+.3]), 0xdfe4ea, metal);

  // ---- the square and its terraces ----
  const tuff = lamped(0xffffff, { rough: .88, tint: 0xffb878, power: .52, from: [0, .2, 1], y: [0, 96], snow: 1, both: true, bands: 5.5 });
  const paving = 0xd9c6ac, cheek = 0xd3ad8c, line = [], level = [];
  for (let i = FIRST; i <= LAST; i += 2) { line.push(new T.Vector2(...at(i, SLOT))); level.push(h(i)); } const faces = T.ShapeUtils.triangulateShape(line, []), deck = new T.BufferGeometry(); deck.setAttribute('position', new T.Float32BufferAttribute(line.flatMap((p, n) => [p.x, level[n], p.y]), 3)); deck.setIndex(faces.flat()); deck.computeVertexNormals();
  if (deck.attributes.normal.getY(0) < 0) { deck.setIndex(faces.flatMap(([a, b, d]) => [a, d, b])); deck.computeVertexNormals(); } here(deck.toNonIndexed(), paving, tuff);
  here(ribbon(i => [-SLOT, h(i)], i => [-EDGE, h(i)]), paving, tuff);
  for (let n = 0; n < STEPS; n++) { const o = EDGE+STEP*n, up = i => h(i)*(1-n/STEPS), next = i => h(i)*(1-(n+1)/STEPS); here(ribbon(i => [-o, up(i)], i => [-o, next(i)]), cheek, tuff); if (n < STEPS-1) here(ribbon(i => [-o, next(i)], i => [-o-STEP, next(i)]), paving, tuff);
    here(ribbon(i => [-o+1.4, up(i)+1.5], i => [-o-.5, up(i)+1.5]), 0xe9dcc6, tuff); here(ribbon(i => [-o-.5, up(i)+1.5], i => [-o-.5, up(i)-.6]), 0xe9dcc6, tuff);
    if (n < STEPS-1) { here(ribbon(i => [-o-4.6, next(i)+2.2], i => [-o-.6, next(i)+2.2]), n%2 ? 0xb9a88e : 0xc9b79c, tuff); here(ribbon(i => [-o-4.6, next(i)], i => [-o-4.6, next(i)+2.2]), n%2 ? 0xa8977d : 0xb5a48a, tuff); }
    for (let i = FIRST+6; i < LAST; i += 14) { const [x, z] = at(i, -o+4); if (n === 0) { add(round, 0x2c323a, x, up(i)+7, z, .4, 14, .4); add(ball, 0xffe0b0, x, up(i)+15, z, 1.7, 1.7, 1.7, glow); } } }
  // A stair up the terraces, straight towards the statue.
  for (const i of [566, 598]) { const t = way[i], a = Math.atan2(t.tz, -t.tx); for (let n = 0; n < 22; n++) { const q = n/21, [x, z] = at(i, -EDGE+1-STEP*STEPS*q); add(cube, n%2 ? 0xe2d3bb : 0xd0bfa4, x, h(i)*(1-q)/2, z, 17, Math.max(1, h(i)*(1-q)), 2.6, tuff, a); } }

  // ---- both ends: a cut through the terraces, the mouth of the tunnel, wing walls that rise beside the road ----
  const M = document.createElement('canvas'); M.width = M.height = 256; const m = M.getContext('2d'); letter(m, 'М', 16, 16, 224, 224, [['#571008', 1.18], ['#e8371f', .92], ['#ffd2b8', .18]]);
  for (const [i, out] of [[FIRST, -1], [LAST, 1]]) {
    const t = way[i], H = h(i), P = (o, y) => { const [x, z] = at(i, o); return [x, y, z]; }, ry = Math.atan2(t.tx*out, t.tz*out), quads = [[P(-WALL, -1), P(-EDGE, -1), P(-EDGE, H), P(-WALL, H)], [P(WALL, -1), P(WALL+3, -1), P(WALL+3, H), P(WALL, H)]];
    for (let n = 0; n < STEPS-1; n++) quads.push([P(-EDGE-STEP*n, -1), P(-EDGE-STEP*(n+1), -1), P(-EDGE-STEP*(n+1), H*(1-(n+1)/STEPS)), P(-EDGE-STEP*n, H*(1-(n+1)/STEPS))]); here(flat(...quads), cheek, tuff);
    const F = (o, y, w, h, d, col, mat, off = 1.6) => { const [x, z] = at(i, o); add(cube, col, x+t.tx*out*off, y, z+t.tz*out*off, w, h, d, mat, ry); };
    for (const s of [-1, 1]) { F(s*(WALL+2.6), (H+t.y)/2+2, 6, H-t.y+20, 6, 0xe6d8bf, tuff); F(s*(WALL+2.6), H+12, 7.6, 2, 7.6, 0xb98a3e, metal); const [x, z] = at(i, s*(WALL+2.6)); add(ball, 0xffe6bc, x+t.tx*out*1.6, H+16, z+t.tz*out*1.6, 3, 3, 3, glow); }
    F(0, H+4.5, WALL*2+6, 6.5, 5, 0xe6d8bf, tuff); F(0, H+8.6, WALL*2+8, 1.4, 6.4, 0xb98a3e, metal);
    const [x, z] = at(i, 0); sign('ПЛОЩАДЬ ГАГАРИНА', x+t.tx*out*4.3, H+4.6, z+t.tz*out*4.3, 36, 5, ry); k.plate(Object.assign(new T.CanvasTexture(M), { colorSpace: T.SRGBColorSpace }), x+t.tx*out*2.2, H+16.6, z+t.tz*out*2.2, 14, 14, ry, true);
    const far = i+out*22; for (const s of [-1, 1]) { const lo = Math.min(i, far), hi = Math.max(i, far), rise = j => mix(way[j].y+2.4, H, (1-Math.abs(j-i)/22)**1.6); here(ribbon(j => [s*(WALL-1.2), way[j].y-9], j => [s*(WALL-1.2), rise(j)], lo, hi, 2), cheek, tuff); here(ribbon(j => [s*(WALL+1.2), way[j].y-9], j => [s*(WALL+1.2), rise(j)], lo, hi, 2), cheek, tuff); here(ribbon(j => [s*(WALL-1.6), rise(j)+.4], j => [s*(WALL+1.6), rise(j)+.4], lo, hi, 2), 0xe9dcc6, tuff); }
  }
  function mix(a, b, t) { return a+(b-a)*t; }
  // The front between the two mouths, seen from the long bends: one great mosaic.
  const [a, b] = [at(FIRST, WALL+3), at(LAST, WALL+3)], w = Math.hypot(b[0]-a[0], b[1]-a[1]), ry = Math.atan2(-(b[1]-a[1]), b[0]-a[0])+Math.PI, nx = Math.sin(ry), nz = Math.cos(ry), side = nx < 0 ? 1 : -1;
  here(flat([[a[0], -1, a[1]], [b[0], -1, b[1]], [b[0], h(LAST), b[1]], [a[0], h(FIRST), a[1]]]), cheek, tuff);
  mosaic('pilot', (a[0]+b[0])/2+nx*side*.8, 42, (a[1]+b[1])/2+nz*side*.8, w*.66, 52, side > 0 ? ry : ry+Math.PI);
}
