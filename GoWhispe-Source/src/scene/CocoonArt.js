// Paint of T. The shell is unrolled: x runs from the tail to the nose, y goes once around, starting and ending under the keel.
// Points are given as (z, a) in model units: z along the bike, a around it. a = 0 is the crown, +a the left side, ±π the keel.
import shape from '../../models/GW-05.json';
const TAIL = shape.tail, NOSE = shape.nose;
export const W = 4096, H = 3072;
const X = z => (z-TAIL)/(NOSE-TAIL)*W, Y = a => (1-(a+Math.PI)/(2*Math.PI))*H;
const UNIT = W/(NOSE-TAIL); // pixels per model unit along the bike. Around it a unit is about three quarters of that.

const smooth = t => { t = Math.min(1, Math.max(0, t)); return t*t*t*(t*(6*t-15)+10); };
const lerp = (a, b, t) => a+(b-a)*t;
function random(seed) { let s = seed; return () => { s = (s*16807)%2147483647; return (s-1)/2147483646; }; }
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i+2), 16));
function ramp(stops, t) { // colours at even steps, blended without a seam
  const x = Math.min(.9999, Math.max(0, t))*(stops.length-1), i = Math.floor(x), f = x-i, a = hex(stops[i]), b = hex(stops[i+1]);
  return `rgb(${a.map((v, k) => Math.round(Math.sqrt(lerp(v*v, b[k]**2, f)))).join()})`;
}
function along(c, path, from = TAIL, to = NOSE, n = 240) {
  c.beginPath();
  for (let i = 0; i <= n; i++) { const z = lerp(from, to, i/n); c[i ? 'lineTo' : 'moveTo'](X(z), Y(path(z))); }
}
// Both canvases are drawn alike. The second holds roughness (green) and metalness (blue).
const both = (c, m, colour, rough, metal, draw) => {
  c.fillStyle = c.strokeStyle = colour; draw(c);
  m.fillStyle = m.strokeStyle = `rgb(0,${Math.round(rough*255)},${Math.round(metal*255)})`; draw(m);
};
const fill = c => c.fillRect(0, 0, W, H);
const SQUEEZE = H/(2*Math.PI)/2.0/UNIT; // how much shorter a unit is around the shell than along it, on the average girth
// One thread. It thins out at both ends and its strength may change on the way, so nothing starts or stops bluntly.
function strand(c, m, path, { from = TAIL, to = NOSE, w = .012, colour, alpha = 1, metal = 235, rough = 66, fade = .16, end = fade, wave }) {
  const n = Math.max(24, Math.round((to-from)*9)), P = [];
  for (let i = 0; i <= n; i++) { const z = lerp(from, to, i/n); P.push([X(z), Y(path(z))]); }
  for (const [ctx, ink] of [[c, colour], [m, `rgb(0,${rough},${metal})`]]) {
    ctx.fillStyle = ink; ctx.globalAlpha = alpha; ctx.beginPath(); const back = [];
    for (let i = 0; i <= n; i++) {
      const a = P[Math.max(0, i-1)], b = P[Math.min(n, i+1)], l = Math.hypot(b[0]-a[0], b[1]-a[1]) || 1, t = i/n;
      const h = w*UNIT/2*Math.min(1, t/fade, (1-t)/end)**.7*(wave ? .72+.28*Math.sin(t*wave[0]+wave[1]) : 1)+.28, nx = -(b[1]-a[1])/l*h, ny = (b[0]-a[0])/l*h;
      ctx[i ? 'lineTo' : 'moveTo'](P[i][0]+nx, P[i][1]+ny); back.unshift([P[i][0]-nx, P[i][1]-ny]);
    }
    for (const q of back) ctx.lineTo(...q);
    ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
  }
}
// Where the edge of the glass runs, measured around the shell.
function glass(z) {
  const g = shape.glass; if (z <= g[0][0]) return 0; if (z >= g.at(-1)[0]) return Math.PI/2;
  const i = g.findIndex(p => p[0] > z), [z0, a0] = g[i-1], [z1, a1] = g[i]; return lerp(a0, a1, (z-z0)/(z1-z0));
}
const rim = z => glass(Math.min(z, 6.0)); // beyond this the edge turns across the nose
const beside = z => { let sum = 0; for (let i = -4; i <= 4; i++) sum += rim(z+i*.25); return Math.max(sum/9, rim(z)-.06); }; // the same edge, with its sharp start eased
// One gesture for all the paints. u, from -1 to 1, is the place across the bundle. On the left it starts at the right of the tail, crosses the
// back right behind the glass, where it is widest, and runs along the edge of the glass to the nose. On the right a lighter one answers it.
const fan = z => .20+.36*(1-smooth((z+3.6)/7.2));
const flow = (u, side, open = 1) => z => {
  const a = side*(beside(z)+.13+(u+1)*fan(z)*open)+.016*Math.sin(z*1.1+u*5);
  return side > 0 ? lerp(-1.22+u*.09, a, smooth((z-TAIL)/5.2)) : a;
};

// glass: the tint of the canopy, deep over the roof and light along the front edge, like a graduated visor.
export const paints = {
  // White silk. A breath of woven sheen all over, a bundle of some ninety threads in three weights, widest on the back, half as many on the right.
  Silk: { base: '#d6d9dd', glass: ['#1d242c', '#4b5763'], ink: '#2b2e33', draw(c, m) {
    both(c, m, '#d6d9dd', .32, .02, fill);
    const r = random(31);
    for (let i = 0; i < 620; i++) { // the cloth: hairlines hardly darker or lighter than the ground
      const a0 = (r()*2-1)*Math.PI, bend = (r()-.5)*.3, z0 = lerp(TAIL, NOSE-2, r());
      strand(c, m, z => a0+bend*Math.sin(z*.4+a0), { from: z0, to: Math.min(NOSE, z0+2+6*r()), w: .006, colour: r() < .5 ? '#f4f6f8' : '#b3bac2', alpha: .28, metal: 60, rough: 60, fade: .4 });
    }
    const bundle = (count, right) => {
      for (let i = 0; i < count; i++) {
        const u = (i+.5+(r()-.5)*.7)/count*2-1, kind = r(), edge = 1-.45*Math.abs(u);
        const long = r() < .72, from = right ? -4.6+3.6*r() : TAIL+.05+(long ? 0 : 2.5*r()), to = NOSE-(long ? .03+.5*r()**2 : .5+2.6*r()), run = v => flow(v, right ? -1 : 1, right ? .8 : 1);
        const [w, colour, alpha] = kind < .55 ? [.015, '#858d97', .95] : kind < .86 ? [.028, '#6d757f', .97] : [.046, '#565e68', 1];
        strand(c, m, run(u), { from, to, w, colour, alpha: alpha*edge, fade: .13, end: .05, wave: [5+6*r(), 6*r()] });
        if (kind > .55) strand(c, m, run(u-(kind < .86 ? .05 : .08)), { from: from+.2, to: to-.15, w: .010, colour: '#ffffff', end: .06, alpha: 1, metal: 200, rough: 50, fade: .3 }); // the light on its upper edge
      }
    };
    bundle(86, false); bundle(40, true);
  } },
  // Pearl white with one unbroken spectrum, laid down as fine threads. The band frays at its edges and in front, and a few colours answer on the right.
  Spectrum: { base: '#dddbd7', glass: ['#1f1e2f', '#454463'], ink: '#26262b', draw(c, m) {
    both(c, m, '#dddbd7', .26, .04, fill);
    const stops = ['#46427a', '#3f6796', '#45949b', '#8fb48f', '#d9bd74', '#d0835a', '#a6434f'], r = random(47);
    for (let i = 0; i < 260; i++) { const u = i/259*2-1; for (const [ctx, colour] of [[c, ramp(stops, i/259)], [m, 'rgb(0,70,60)']]) { ctx.strokeStyle = colour; ctx.lineWidth = 6; along(ctx, flow(u, 1), TAIL, 5.2-1.6*Math.abs(u)); ctx.stroke(); } }
    for (let i = 0; i < 230; i++) { // the grain of the band, and its threads running on past the solid part
      const u = r()*2.16-1.08, k = (u+1)/2, inside = Math.abs(u) < 1;
      strand(c, m, flow(u, 1), { from: inside ? TAIL : TAIL+3*r(), to: NOSE-.03-2.2*r()**2, w: .008+.014*r(), colour: ramp(stops, k+(r()-.5)*.05), alpha: inside ? .95 : .7, metal: 70, rough: 70, fade: .25 });
      if (inside && r() < .5) strand(c, m, flow(u, 1), { from: TAIL+3*r(), to: 1+3.4*r(), w: .005, colour: r() < .6 ? '#ffffff' : '#2d2b45', alpha: .22, metal: 70, rough: 60, fade: .35 });
    }
    for (let i = 0; i < 54; i++) { const u = (i+.5)/54*2-1; strand(c, m, flow(u, -1, .8), { from: -2.4+3.2*r(), to: NOSE-.03-1.4*r()**2, w: .010+.013*r(), colour: ramp(stops, (u+1)/2), alpha: .85, metal: 70, rough: 70, fade: .3 }); }
  } },
  // Storm blue and a pale yellow discharge, both low in saturation: a white-hot core, a soft halo, and branches down to hairs.
  Volt: { base: '#304a68', glass: ['#101c2e', '#253f58'], ink: '#e8d694', line: '#ffd76a', draw(c, m) {
    both(c, m, '#304a68', .32, .38, fill);
    const r = random(11);
    for (let i = 0; i < 1500; i++) { // slanting rain in the lacquer, darker towards the keel and the tail
      const a0 = (r()*2-1)*Math.PI, z0 = lerp(TAIL, NOSE-1, r()), deep = Math.abs(a0)/Math.PI*.8+(NOSE-z0)/(NOSE-TAIL)*.45;
      strand(c, m, z => a0+(z-z0)*.12, { from: z0, to: z0+.6+2.6*r(), w: .008+.05*r()**3, colour: r() < deep*.75 ? '#16233a' : '#6f93b4', alpha: .16, metal: 100, rough: 78, fade: .45 });
    }
    bolt(c, m, r, [-6.85, .95], [5.4, 1.42], .075, 0); bolt(c, m, r, [-6.85, -1.0], [2.6, -1.72], .050, 0); bolt(c, m, r, [3.4, 1.42], [6.2, 1.15], .026, 1); bolt(c, m, r, [2.2, -1.5], [6.2, -1.15], .030, 1);
  } },
  // Celadon with the double crackle of old Ge ware, "gold thread and iron wire": a wide dark net, and a fine golden one inside it.
  Celadon: { base: '#7b9f8e', glass: ['#162822', '#41625a'], ink: '#2f4640', draw(c, m) {
    both(c, m, '#7b9f8e', .18, .02, fill);
    const r = random(5);
    for (let i = 0; i < 1300; i++) { c.fillStyle = r() < .5 ? 'rgba(206,224,208,.045)' : 'rgba(84,124,112,.045)'; c.beginPath(); c.ellipse(X(lerp(TAIL, NOSE, r())), r()*H, 50+240*r(), 30+110*r(), 3*r(), 0, 7); c.fill(); }
    const wideNet = [], fineNet = []; split([[0, 0], [W, 0], [W, H], [0, H]], 0, r, wideNet, 360, 9); split([[0, 0], [W, 0], [W, H], [0, H]], 0, r, fineNet, 120, 13);
    const crack = ([p, q], width, colour, alpha, metal) => {
      const l = Math.hypot(q[0]-p[0], q[1]-p[1]), nx = -(q[1]-p[1])/l, ny = (q[0]-p[0])/l, k = [.045*l*(r()-.5)*2, .045*l*(r()-.5)*2];
      for (const [ctx, ink] of [[c, colour], [m, `rgb(0,80,${metal})`]]) { ctx.strokeStyle = ink; ctx.globalAlpha = alpha; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(...p);
        ctx.bezierCurveTo(lerp(p[0], q[0], .33)+nx*k[0], lerp(p[1], q[1], .33)+ny*k[0], lerp(p[0], q[0], .67)+nx*k[1], lerp(p[1], q[1], .67)+ny*k[1], ...q); ctx.stroke(); } c.globalAlpha = m.globalAlpha = 1; };
    for (const k of fineNet) crack(k, 2.0+1.0*r(), '#a37a35', .50+.40*r(), 170);
    for (const k of wideNet) { crack(k, 9, '#b9d0c0', .26, 4); crack(k, 3.6+2.2*r(), '#1f3630', .86+.14*r(), 20); }
  } },
  // Graphite with embers carried from the tail: a combed halftone, large and hot at the tail, shrinking to dust towards the nose. A thinner breath of it on the right.
  Embers: { base: '#1a1b1f', glass: ['#1f1412', '#673a24'], ink: '#c9c6c1', draw(c, m) {
    both(c, m, '#1a1b1f', .36, .5, fill);
    const r = random(23), stops = ['#3a1618', '#7f2a1f', '#c9502b', '#ec8a4c', '#f6c08c'];
    for (let i = 0; i < 420; i++) { const a0 = (r()*2-1)*Math.PI, z0 = lerp(TAIL, NOSE-2, r()); strand(c, m, z => a0+.10*Math.sin(z*.5), { from: z0, to: z0+2+4*r(), w: .007, colour: r() < .5 ? '#2c2e34' : '#0f1013', alpha: .5, metal: 150, rough: 80, fade: .4 }); }
    const field = (path, rows, length, start, scale) => {
      for (let j = 0; j < rows; j++) {
        const u = (j+.5)/rows*2-1, reach = length*(1-Math.abs(u)**1.8*.55)*(.90+.20*r());
        for (let d = (j%2)*.055; d < reach; d += .110) {
          const z = start+d; if (z > NOSE-.1) break;
          const left = 1-d/reach, a = path(u)(z), size = scale*left**1.05*(1-.40*Math.abs(u))*(.90+.20*r())*UNIT; if (size < .9) continue;
          const angle = Math.atan2(Y(path(u)(z+.1))-Y(a), X(.1)-X(0)), heat = left**.85*(1-.38*Math.abs(u));
          for (const [ctx, ink] of [[c, ramp(stops, heat)], [m, 'rgb(0,84,70)']]) { ctx.fillStyle = ink; ctx.beginPath(); ctx.ellipse(X(z), Y(a), size, Math.max(.8, size*SQUEEZE*.55), angle, 0, 7); ctx.fill(); }
        }
      }
    };
    field(u => flow(u, 1, 1.25), 58, 13.8, TAIL, .050);
    field(u => flow(u, -1), 26, 7.4, -.2, .026);
  } },
};
// A discharge: a jagged main channel by midpoint displacement, forks that fork again, and at the end only hairs.
function bolt(c, m, r, from, to, width, level) {
  let line = [from, to];
  for (let k = 0; k < (level ? 5 : 7); k++) {
    const next = [line[0]];
    for (let i = 1; i < line.length; i++) { const [z0, a0] = line[i-1], [z1, a1] = line[i], l = Math.hypot(z1-z0, (a1-a0)*2); next.push([(z0+z1)/2+(r()-.5)*l*.16, (a0+a1)/2+(r()-.5)*l*.17], line[i]); }
    line = next;
  }
  const n = line.length-1, draw = (w, colour, alpha, metal) => {
    const up = [], down = []; line.forEach(([z, a], i) => { const h = w*(1-i/n)**.75*(.7+.6*r())/2; up.push([X(z), Y(a+h)-.35]); down.unshift([X(z), Y(a-h)+.35]); });
    for (const [ctx, ink] of [[c, colour], [m, `rgb(0,70,${metal})`]]) { ctx.fillStyle = ink; ctx.globalAlpha = alpha; ctx.beginPath(); up.concat(down).forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...p)); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1; }
  };
  if (level < 2) { draw(width*5, '#7ea3c2', .10, 90); draw(width*2.6, '#b9c08e', .14, 90); }
  draw(width, level > 1 ? '#bdb074' : '#dcc672', level > 2 ? .75 : 1, 60);
  if (level < 2) draw(width*.34, '#fbf3cf', 1, 30);
  if (level < 4) for (let i = 3; i < n-2; i += Math.round((level ? 5 : 9)+r()*(level ? 9 : 13))) {
    const [z, a] = line[i], side = r() < .5 ? -1 : 1, reach = (level ? .45 : 1.1)+(level ? .9 : 2.0)*r();
    if (z+reach < NOSE-.1) bolt(c, m, r, [z, a], [z+reach, a+side*reach*(.12+.26*r())], width*(.30+.18*r())*(1-i/n*.7), level+1);
  }
}
// Crackle: cut a cell in two again and again, each time at another slant. A new crack always ends on an older one, as in fired glaze.
function split(cell, depth, r, out, grain, deepest) {
  const xs = cell.map(p => p[0]), ys = cell.map(p => p[1]/SQUEEZE), w = Math.max(...xs)-Math.min(...xs), h = Math.max(...ys)-Math.min(...ys);
  if (Math.max(w, h) < grain*(.75+.9*r()) || depth > deepest) return;
  const n = cell.length, len = cell.map((p, i) => Math.hypot(cell[(i+1)%n][0]-p[0], (cell[(i+1)%n][1]-p[1])/SQUEEZE)), i = len.indexOf(Math.max(...len));
  let j = i, best = -1; len.forEach((l, k) => { const apart = Math.min((k-i+n)%n, (i-k+n)%n), v = l*(.1+apart)**1.5*(.8+.4*r()); if (k !== i && v > best) { best = v; j = k; } });
  const at = k => { const t = .32+.36*r(), p = cell[k], q = cell[(k+1)%n]; return [lerp(p[0], q[0], t), lerp(p[1], q[1], t)]; }, p = at(i), q = at(j);
  out.push([p, q, depth]);
  const [a, b, pa, pb] = i < j ? [i, j, p, q] : [j, i, q, p];
  split([pa, ...cell.slice(a+1, b+1), pb], depth+1, r, out, grain, deepest); split([pb, ...cell.slice(b+1), ...cell.slice(0, a+1), pa], depth+1, r, out, grain, deepest);
}

// Draws one paint and its finish on two canvases that make(w, h) supplies. The finish is half the size.
export function drawPaint(name, make) {
  const paint = make(W, H), finish = make(W/2, H/2), options = { willReadFrequently: true }, c = paint.getContext('2d', options), m = finish.getContext('2d', options);
  m.scale(.5, .5); paints[name].draw(c, m); return [paint, finish];
}
