import * as T from 'three';
import { billow } from './Effects.js';

// Track 01 is a model railway builder's desk. These are the things that lie round such a build: the sketch it was drawn
// on, bricks, tools and small change, a mug that still steams, and painted 1:87 figures who watch. Millimetres, desk top at 0.
export function buildDeskLife(track) {
  const root = new T.Group(); root.name = 'Desk life'; root.scale.setScalar(.001);
  let seed = 187; const rand = () => ((seed = Math.imul(1664525, seed)+1013904223 >>> 0)/4294967296);
  const time = { value: 0 }, tau = Math.PI*2, dummy = new T.Object3D(), batches = new Map(), tint = new T.Color();
  const path = track.samples.map(s => s.position.map(v => v*1000));
  const matt = new T.MeshStandardMaterial({ roughness: .78 }), gloss = new T.MeshStandardMaterial({ roughness: .24 }), metal = new T.MeshStandardMaterial({ roughness: .3, metalness: .9 });
  const cube = new T.BoxGeometry(), rod = new T.CylinderGeometry(1, 1, 1, 28), six = new T.CylinderGeometry(1, 1, 1, 6), cone = new T.CylinderGeometry(.06, 1, 1, 18), ball = new T.SphereGeometry(1, 18, 12);
  let ox = 0, oy = 0, oz = 0, turn = 0;
  const at = (x, y, z, yaw, build) => { [ox, oy, oz, turn] = [x, y, z, yaw]; build(); [ox, oy, oz, turn] = [0, 0, 0, 0]; };
  function add(g, m, c, x, y, z, w, h, d, ry = 0, rx = 0, rz = 0) {
    const cs = Math.cos(turn), sn = Math.sin(turn);
    dummy.position.set(ox+x*cs+z*sn, oy+y, oz-x*sn+z*cs); dummy.rotation.set(rx, ry+turn, rz, 'YXZ'); dummy.scale.set(w, h, d); dummy.updateMatrix();
    const key = g.uuid+m.uuid; if (!batches.has(key)) batches.set(key, { g, m, items: [] }); batches.get(key).items.push([dummy.matrix.clone(), c]);
  }
  const box = (x, y, z, w, h, d, c, m = matt, ry = 0) => add(cube, m, c, x, y+h/2, z, w, h, d, ry);
  const pole = (x, y, z, r, h, c, m = matt, g = rod) => add(g, m, c, x, y+h/2, z, r, h, r);
  function sheet(w, h, draw, x, y, z, yaw, tilt = 0) {
    const c = document.createElement('canvas'), k = 8; c.width = w*k; c.height = h*k; const p = c.getContext('2d'); p.scale(k, k); draw(p, w, h);
    const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    const m = new T.Mesh(new T.PlaneGeometry(w, h).rotateX(-Math.PI/2), new T.MeshStandardMaterial({ map, roughness: .92 })); m.position.set(x, y, z); m.rotation.set(tilt, yaw, 0, 'YXZ'); m.receiveShadow = true; root.add(m); return m;
  }
  const hand = '"Segoe Print","Bradley Hand","KaiTi","STKaiti",cursive';

  // ---- The sketch book, open at the plan of this very circuit.
  const plan = (p, w, h) => {
    p.fillStyle = '#efe8d6'; p.fillRect(0, 0, w, h); p.strokeStyle = '#9db7c6'; p.lineWidth = .09; for (let i = 0; i < w; i += 4) { p.beginPath(); p.moveTo(i, 0); p.lineTo(i, h); p.stroke(); } for (let i = 0; i < h; i += 4) { p.beginPath(); p.moveTo(0, i); p.lineTo(w, i); p.stroke(); }
    const s = w*.80/950, X = v => w/2+(v+45)*s, Z = v => h*.46+(v-34)*s;
    for (const [width, ink] of [[2.6, '#2b3a55'], [1.7, '#efe8d6'], [.25, '#c2452d']]) { p.beginPath(); path.forEach(([x, , z], i) => p[i ? 'lineTo' : 'moveTo'](X(x), Z(z))); p.closePath(); p.strokeStyle = ink; p.lineWidth = width; p.lineJoin = 'round'; p.stroke(); }
    p.fillStyle = '#2b3a55'; p.font = `4.2px ${hand}`; p.fillText('01 桌面过山车', 6, 8); p.font = `2.5px ${hand}`; p.fillText('3.73 m · 1:87', 6, 12);
    for (const [text, x, z, dx, dz] of [['猫！', -155, -115, 4, -9], ['台灯 360°', 355, -95, -20, -8], ['爬坡 23 cm', -430, -60, 2, 13], ['起点', -505, 155, 5, 3], ['鼠标垫弯', 330, 230, -8, 9]]) { p.fillText(text, X(x)+dx, Z(z)+dz); p.beginPath(); p.moveTo(X(x), Z(z)); p.lineTo(X(x)+dx*.8, Z(z)+dz*.8); p.strokeStyle = '#2b3a55'; p.lineWidth = .18; p.stroke(); }
    p.strokeStyle = '#c2452d'; p.lineWidth = .35; p.beginPath(); p.ellipse(X(-155), Z(-115), 7, 5, .2, 0, 7); p.stroke();
    p.fillStyle = '#8a4a2a22'; p.beginPath(); p.arc(w*.82, h*.86, 9, 0, 7); p.arc(w*.82, h*.86, 8.2, 0, 7, true); p.fill('evenodd');
  };
  at(-368, 0, 122, .07, () => { box(0, 0, 0, 82, 3.4, 116, 0x27415c); box(0, 3.4, 0, 79, 2.2, 113, 0xe9e2d0); for (let i = -13; i <= 13; i++) add(rod, metal, 0xb9bec4, -40, 3.6, i*4, 2.1, .5, 2.1, 0, 0, Math.PI/2); });
  sheet(76, 110, plan, -367, 5.75, 122, .07);
  // ---- Pencil, eraser with crumbs, knife, ruler.
  const pencil = (x, y, z, yaw, long, c) => at(x, y, z, yaw, () => { add(six, gloss, c, 0, 3.4, 0, 3.5, long, 3.5, 0, Math.PI/2); add(cone, matt, 0xe2bf8d, 0, 3.4, long/2+6, 3.4, 12, 3.4, 0, Math.PI/2); add(cone, matt, 0x222222, 0, 3.4, long/2+11, .9, 3, .9, 0, Math.PI/2); add(rod, metal, 0xd0b060, 0, 3.4, -long/2-4, 3.6, 8, 3.6, 0, Math.PI/2); add(rod, matt, 0xd98484, 0, 3.4, -long/2-11, 3.4, 7, 3.4, 0, Math.PI/2); });
  pencil(-362, 5.6, 128, 1.15, 92, 0xf0b429); pencil(20, 0, 30, 1.42, 128, 0x2f6fb0); pencil(-70, 0, 44, 1.66, 104, 0xb8322c);
  at(-352, 5.6, 82, .5, () => { box(0, 0, 0, 13, 9, 24, 0xf4f2ee); box(0, -.05, 4.5, 13.4, 9.3, 16, 0x2c62a8); });
  for (let i = 0; i < 40; i++) box(-350+34*(rand()-.5), 5.6, 98+22*(rand()-.5), .8+rand()*1.6, .5, .5, 0x9a9890, matt, rand()*3);
  at(-150, 0, 287, 0, () => { box(0, 0, 0, 300, 1.8, 21, 0xdcbf86); for (let i = 0; i <= 100; i++) box(-147+i*2.94, 1.8, i%10 ? i%5 ? -8.6 : -7.6 : -6.4, .35, .12, i%10 ? i%5 ? 3.4 : 5.4 : 7.8, 0x2a221a); });
  at(112, 0, 38, 1.2, () => { box(0, 0, 0, 9, 7, 112, 0xe2b22c, gloss); box(0, 1.4, 66, 6.4, 1, 24, 0xcfd4d8, metal); box(0, 6.8, 22, 6, 2.2, 12, 0x25272a); });
  // ---- Notes to oneself.
  const note = (x, y, z, yaw, paper, lines) => sheet(50, 50, p => { p.fillStyle = paper; p.fillRect(0, 0, 50, 50); p.fillStyle = '#0000000d'; p.fillRect(0, 0, 50, 9); p.fillStyle = '#2a2f3a'; p.font = `6.4px ${hand}`; lines.forEach((l, i) => p.fillText(l, 4.5, 17+i*9.5)); }, x, y, z, yaw, .05);
  at(-168, 0, 32, .12, () => box(0, 0, 0, 50, 7, 50, 0xf3d84f)); note(-168, 8.4, 32, .12, '#f7dd55', ['别压到猫', '灯柱绕两圈', '↑ 再高 5 mm']);
  note(498, 1.6, -92, -.2, '#8fd0e6', ['晚安', '明天试 02']); note(-520, 1.6, -262, .25, '#f3a5b4', ['补胎！', '螺丝 M2×6']);
  // ---- Small change, screws, dice.
  for (const [x, z, n, r, c] of [[178, 22, 5, 11, 0xd2a94a], [203, 30, 3, 9.5, 0xb9bec3], [189, 49, 1, 12, 0xc07a4a]]) for (let i = 0; i < n; i++) { const a = x+(rand()-.5)*1.6, b = z+(rand()-.5)*1.6; pole(a, i*1.9, b, r, 1.8, c, metal); pole(a, i*1.9+1.75, b, r*.86, .14, c, metal); }
  for (let i = 0; i < 17; i++) { const x = 228+rand()*52, z = 22+rand()*30-8, a = rand()*tau; add(rod, metal, 0xaeb4ba, x, 1.3, z, .95, 7, .95, a, Math.PI/2); add(rod, metal, 0xc9ced3, x+4*Math.sin(a), 1.7, z+4*Math.cos(a), 1.9, 1.5, 1.9, a, Math.PI/2); }
  const die = (x, z, yaw, c, dot) => at(x, 0, z, yaw, () => { box(0, 0, 0, 15, 15, 15, c, gloss); for (const [u, v] of [[-4, -4], [4, 4], [0, 0], [-4, 4], [4, -4]]) add(ball, gloss, dot, u, 14.9, v, 1.5, .5, 1.5); for (const [u, v] of [[-3.6, 3.6], [3.6, -3.6], [0, 0]]) add(ball, gloss, dot, u, 7.5+v, 7.45, 1.5, 1.5, .5); for (const v of [-3.8, 3.8]) for (const u of [-3.8, 0, 3.8]) add(ball, gloss, dot, 7.45, 7.5+v, u, .5, 1.5, 1.5); });
  die(-232, 26, .5, 0xf3f0e8, 0x1b1d22); die(-214, 48, 1.3, 0xb92f2a, 0xf5f2ea);
  // ---- The mug behind the lamp, a pot plant, a cup of pens, a puzzle cube, tape.
  const mug = new T.Mesh(new T.LatheGeometry([[0, 0], [33, 0], [37, 3], [38, 12], [38, 92], [36.4, 93.5], [34.8, 92], [34.8, 8], [0, 7]].map(p => new T.Vector2(...p)), 48), new T.MeshStandardMaterial({ color: 0x24344a, roughness: .3 }));
  const ear = new T.Mesh(new T.TorusGeometry(22, 4.6, 12, 30, Math.PI), mug.material); ear.position.set(37, 48, 0); ear.rotation.z = -Math.PI/2;
  const coffee = new T.Mesh(new T.CircleGeometry(34.6, 40).rotateX(-Math.PI/2), new T.MeshStandardMaterial({ color: 0x2b1409, roughness: .12 })); coffee.position.y = 78;
  const cup = new T.Group(); cup.add(mug, ear, coffee); cup.position.set(300, 0, -250); cup.rotation.y = 1.9; root.add(cup);
  const steam = billow(root, time, [[300, 88, -250, 17, 120, .30], [292, 88, -256, 13, 105, .24]], { puffs: 9, speed: .13, dark: '#a59a90', lit: '#f2e6d8', wind: [.12, .10] }); steam.visible = true;
  at(-262, 0, -258, 0, () => { add(cone, matt, 0xb8623f, 0, 21, 0, 31, -42, 31); pole(0, 38, 0, 33, 7, 0xc36b46); pole(0, 41, 0, 29, 2, 0x33241a); for (let i = 0; i < 26; i++) { const a = i*2.4, r = 5+i*.85, up = .35+i*.045; add(ball, matt, i%3 ? 0x5c8f63 : 0x7fae7c, r*Math.cos(a), 56-i*.42, r*Math.sin(a), 4.6, 2.6, 12, Math.atan2(Math.cos(a), Math.sin(a)), up-1.2); } });
  at(-190, 0, -262, 0, () => { const c = 0x3c4046; for (let i = 0; i < 30; i++) { const a = i*tau/30; box(27*Math.sin(a), 0, 27*Math.cos(a), 5.9, 82, 1.6, c, metal, a); } pole(0, 0, 0, 27, 3, c, metal);
    [[0xd8402f, .16, 6], [0x2f7fc0, -.12, -8], [0xf0b429, .1, 12], [0x2f9a62, -.2, 2], [0xe8e6e0, .05, -13]].forEach(([k, lean, u], i) => { add(six, gloss, k, u, 72, 10-i*5, 3.4, 128, 3.4, 0, lean, -lean*.8); add(cone, matt, 0xe2bf8d, u+Math.sin(lean*.8)*66, 140, 10-i*5+Math.sin(lean)*66, 3.3, 11, 3.3, 0, lean, -lean*.8); }); });
  at(498, 0, -214, .42, () => { const f = [0xc8322b, 0xf08a24, 0xf4d13a, 0x2f9a55, 0x2c62b8, 0xf2f0ea]; box(0, .5, 0, 56, 56, 56, 0x111214, gloss);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const u = (i-1)*18.8, v = (j-1)*18.8, k = () => f[Math.floor(rand()*6)]; box(u, 56.4, v, 16.6, .5, 16.6, k(), gloss); box(u, 28.5+v-8.3, 28.1, 16.6, 16.6, .5, k(), gloss); box(28.1, 28.5+u-8.3, v, .5, 16.6, 16.6, k(), gloss); box(-28.1, 28.5+u-8.3, v, .5, 16.6, 16.6, k(), gloss); } });
  { const roll = new T.Mesh(new T.LatheGeometry([[26, 0], [39, 0], [39, 18], [26, 18], [26, 0]].map(p => new T.Vector2(...p)), 48), new T.MeshStandardMaterial({ color: 0xd9b26a, roughness: .55 })); roll.position.set(502, 0, -10); root.add(roll); const core = new T.Mesh(new T.CylinderGeometry(26.2, 26.2, 18.2, 40, 1, true), new T.MeshStandardMaterial({ color: 0x8f6c42, side: T.DoubleSide })); core.position.set(502, 9, -10); root.add(core); }
  // A cable that wanders to the back edge, and paper clips.
  const wire = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([[-60, 2, 58], [-52, 2, 20], [40, 2, 6], [86, 2, -28], [70, 2, -92], [104, 2, -190], [96, 2, -302]].map(p => new T.Vector3(...p))), 120, 1.9, 8), new T.MeshStandardMaterial({ color: 0x17181b, roughness: .6 })); root.add(wire);
  const clip = new T.TubeGeometry(new T.CatmullRomCurve3([[3, 0, -9], [3, 0, 9], [0, 0, 12.5], [-3, 0, 9], [-3, 0, -10], [-.8, 0, -13], [1.6, 0, -10], [1.6, 0, 6], [0, 0, 8.4], [-1.6, 0, 6], [-1.6, 0, -6]].map(p => new T.Vector3(...p))), 70, .5, 6);
  for (let i = 0; i < 9; i++) add(clip, metal, [0xc3c8cd, 0xc3c8cd, 0xc7402f, 0x2f7fc0][i%4], 60+rand()*46, .6+(i%3)*.5, 44+rand()*18-6, 1, 1, 1, rand()*tau);

  // ---- Bricks: a grandstand at the start line and a tower for the marshal.
  const brick = (x, y, z, nx, nz, c, up = 9.6) => { box(x, y, z, nx*8-.2, up-.1, nz*8-.2, c, gloss); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) pole(x+(i-(nx-1)/2)*8, y+up-.1, z+(j-(nz-1)/2)*8, 2.4, 1.8, c, gloss); };
  const colours = [0xc8322b, 0xf4d13a, 0x2c62b8, 0xf2f0ea, 0x2f9a55, 0xf08a24], stand = [];
  for (let s = 0; s < 4; s++) for (let k = 0; k < 6; k++) for (let y = 0; y <= s; y++) if (y === s || y === s-1 || k === 0 || k === 5) brick(-462+s*12+4, y*9.6, 70+k*16, 2, 2, colours[(k+s*2+y)%6]);
  for (let s = 0; s < 4; s++) for (let k = 0; k < 9; k++) stand.push([-463+s*12, (s+1)*9.6+1.6, 64+k*10.6, -Math.PI/2+(rand()-.5)*.6]);
  at(-436, 0, 36, 0, () => { for (let y = 0; y < 7; y++) brick(0, y*9.6, 0, 2, 2, y%2 ? 0xf2f0ea : 0xc8322b); }); stand.push([-436, 69, 36, -1.4]);

  // ---- Figures on round bases, 20 high, painted in the colours of a model shop.
  const people = [...stand], clear = (x, y, z, r) => path.every(([u, v, w]) => Math.hypot(u-x, w-z) > r || v-y > 30);
  const line = (x0, z0, x1, z1, n, y, look) => { for (let i = 0; i < n; i++) { const f = (i+rand()*.7)/n, x = x0+(x1-x0)*f, z = z0+(z1-z0)*f+(rand()-.5)*5; if (clear(x, y, z, 19)) people.push([x, y, z, look+(rand()-.5)*.9]); } };
  line(-310, 219, 150, 219, 34, 0, 0); line(-300, 287, 180, 287, 15, 1.8, Math.PI); line(200, 176, 340, 214, 9, 3, .8); line(-300, 60, -300, 30, 3, 0, -1.5); line(-205, -20, -205, -78, 4, 0, 1.6); line(-100, 0, 110, 2, 12, 0, Math.PI); line(196, -70, 206, -150, 5, 0, 1.5); line(455, -160, 462, 150, 14, 0, -1.6);
  const cloth = [0xd23c32, 0x2f6fb8, 0xf0c23a, 0x2f9a62, 0xf0f0ec, 0x36383d, 0xe8803a, 0x8a4fa0, 0x5fb7c9], skin = [0xe9b894, 0xc98d63, 0x8a5a3c, 0xf0c9a8], hair = [0x2a1c14, 0x5a3a1e, 0xc79a4a, 0x151515, 0x8a8a88];
  for (const [x, y, z, yaw] of people) at(x, y, z, yaw, () => {
    const pick = list => list[Math.floor(rand()*list.length)], k = .94+rand()*.12, top = pick(cloth), legs = pick([0x2c3648, 0x3b3b40, 0x6a5a44, 0x1f2a3a]), face = pick(skin), wave = rand();
    pole(0, 0, 0, 4.4, .8, 0x3b5b3a); for (const s of [-1, 1]) { box(s*1.25, .8, 0, 1.9, 8.4*k, 2.1, legs); }
    box(0, 9*k, 0, 5, 6.2*k, 2.9, top); add(ball, matt, face, 0, 17.4*k, .1, 1.75, 2.1, 1.8); add(ball, matt, pick(hair), 0, 18.1*k, -.25, 1.85, 1.75, 1.8);
    for (const s of [-1, 1]) { const raised = wave > .45 && (s > 0 || wave > .75); add(rod, matt, top, s*(raised ? 3.5 : 3.1), (raised ? 17 : 12)*k, raised ? .4 : .2, .8, 6, .8, 0, 0, raised ? -s*.35 : s*.10); add(ball, matt, face, s*(raised ? 4.6 : 3.4), (raised ? 20.2 : 8.8)*k, .4, .85, .85, .85); if (raised && s > 0 && wave > .8) { pole(4.7, 20*k, .4, .16, 9, 0xe9dcc0); box(7.4, 25.6*k, .4, 5.4, 3.4, .16, pick(cloth)); } }
  });
  // Paper bunting over the grandstand and a chequered flag on a cocktail stick.
  at(-438, 0, 176, 0, () => { pole(0, 0, 0, .9, 78, 0xe2c79a); for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) box(3+i*4.6, 58+j*4.6, 0, 4.6, 4.6, .3, (i+j)%2 ? 0x15161a : 0xf4f3ee); pole(0, 0, 0, 6, 4, 0x8c5fc0); });

  for (const { g, m, items } of batches.values()) {
    const mesh = new T.InstancedMesh(g, m, items.length); items.forEach(([mx, c], i) => { mesh.setMatrixAt(i, mx); mesh.setColorAt(i, tint.set(c)); }); mesh.castShadow = mesh.receiveShadow = true; root.add(mesh);
  }
  for (const m of [mug, ear, wire]) m.castShadow = m.receiveShadow = true;
  return { root, people: people.length, update(t) { time.value = t; } };
}
