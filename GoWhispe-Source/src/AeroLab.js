// The laboratory of G and H: the car on its endless plane in the middle, front wing on the left, rear wing on the right.
// Every drawing reads the same setup the race uses. Garage.js owns the setup, the view of the car and the pages of O, S and T.
import { t } from './i18n.js';
import { tune, stock, parts, suspension } from './physics/Setup.js';
import { floorFlow } from './physics/Floor.js';
import { noses, tails } from './physics/Wing.js';

// A skin is a background and one strong colour. The rest follows from the background.
const night = { bg: '#060708', ink: '#ffffff', dim: '#8f959c', off: '#4a4f55', rule: '#2b3035', trace: '#dfe4e8', shape: '#d3d8dc', air: [196, 204, 214], go: 'linear-gradient(#fbfcfd,#c6cbd0)', goink: '#0a0b0c',
  jet: ['#3c65ab', '#8fb4ee', '#ffffff'], warn: '#e8a33c', plane: { background: 0x060708, lines: [0x55585c, 0x2a2c2f] } };
const silver = { ...night, bg: '#b4b9bf', ink: '#0d1013', dim: '#474e55', off: '#868d94', rule: '#8e959c', trace: '#14181c', shape: '#22272c', air: [52, 60, 70], go: 'linear-gradient(#22272c,#090b0d)', goink: '#ffffff',
  jet: ['#2d5cb5', '#6f9ff0', '#ffffff'], warn: '#a85300', glass: true, plane: { background: 0x0b0d10, outside: 0xb4b9bf, lines: [0x5a6067, 0x2b2f34] } };
// Danger is red, unless red is already the colour of the skin. Then it is amber.
export const skins = {
  carmine: { ...night, name: 'Black and carmine', acc: '#c8324f', deep: '#5a0f22', glow: '#c0284a', red: '#ffb347', fast: [228, 98, 122], dot: ['#060708', '#a81f3d'] },
  red: { ...night, name: 'Black and red', acc: '#ff2a2f', deep: '#8c0a12', glow: '#ff1f2a', red: '#ffb347', fast: [255, 96, 92], dot: ['#060708', '#e8151d'] },
  blue: { ...night, name: 'Black and blue', acc: '#6489c9', deep: '#2f4c80', glow: '#3f69b4', red: '#e0452f', fast: [130, 180, 235], dot: ['#060708', '#4f7cc4'] },
  silver: { ...silver, name: 'Silver and blue', acc: '#2356b0', deep: '#143a80', glow: '#2356b0', red: '#c4231a', fast: [24, 78, 180], dot: ['#c3c8cd', '#2356b0'] },
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rgb = (p, a) => `rgba(${p.join()},${a})`;
const hex = a => Math.round(clamp(a, 0, 1) * 255).toString(16).padStart(2, '0');
const DIGITS = '"Segoe UI",Arial,sans-serif', START = Math.PI * 5 / 6, SWEEP = Math.PI * 4 / 3;
// key: what it changes, range, step.
const ANGLE = { pitch: [0, 12, 1], plate: [0, 12, 1], wing: [0, 20, 1], shot: [60, 150, 5], spring: [60, 150, 5], damping: [35, 110, 5] };

// Every drawing has a size of its own and is fitted into the room it gets.
function fit(canvas, w, h) {
  const W = canvas.clientWidth, H = canvas.clientHeight, k = Math.min(W / w, H / h) || 1, c = canvas.getContext('2d');
  if (canvas.width !== W * 2 || canvas.height !== H * 2) { canvas.width = W * 2; canvas.height = H * 2; }
  canvas.fitted = { k, x: (W - w * k) / 2, y: (H - h * k) / 2 };
  c.setTransform(1, 0, 0, 1, 0, 0); c.shadowColor = '#0000'; c.shadowBlur = 0; c.setLineDash([]); c.clearRect(0, 0, W * 2, H * 2);
  c.setTransform(2 * k, 0, 0, 2 * k, 2 * canvas.fitted.x, 2 * canvas.fitted.y);
  return c;
}
const spot = (canvas, e) => { const r = canvas.getBoundingClientRect(), f = canvas.fitted; return [(e.clientX - r.left - f.x) / f.k, (e.clientY - r.top - f.y) / f.k]; };

// ---- Front wing: a fixed black dial, a thin band up to the needle, danger marks where this wing stalls.
function drawDial(canvas, K, v0, max, from) {
  const c = fit(canvas, 320, 262), R = 136, ang = v => START + v / max * SWEEP; c.translate(160, 150); c.textAlign = 'center';
  const arc = (r, a, b, w, color) => { c.beginPath(); c.arc(0, 0, r, a, b); c.lineWidth = w; c.strokeStyle = color; c.stroke(); };
  const well = c.createRadialGradient(0, -30, 20, 0, 0, R); well.addColorStop(0, '#121518'); well.addColorStop(1, '#030404');
  c.beginPath(); c.arc(0, 0, R, START - .13, START + SWEEP + .13); c.closePath(); c.fillStyle = well; c.fill();
  const rim = c.createLinearGradient(0, -R, 0, R * .6); [[0, '#f4f6f8'], [.18, '#8b9299'], [.55, '#33383d'], [1, '#0a0b0c']].forEach(z => rim.addColorStop(...z));
  arc(R, START - .13, START + SWEEP + .13, 2.4, rim); arc(R - 11, ang(0), ang(max), 10, '#0f141b');
  const band = c.createLinearGradient(-R, 0, R, 0); band.addColorStop(0, K.deep); band.addColorStop(1, K.acc);
  c.save(); c.shadowColor = K.glow; c.shadowBlur = 9; arc(R - 11, ang(0), ang(Math.max(v0, .01)), 10, band); c.restore();
  for (let v = 0; v <= max * 2; v++) {
    const a = v / 2, long = a % 3 === 0, mid = v % 2 === 0, q = ang(a), hot = a > from + .01, r = R - (long ? 24 : mid ? 16 : 12);
    c.beginPath(); c.moveTo(r * Math.cos(q), r * Math.sin(q)); c.lineTo((R - 6) * Math.cos(q), (R - 6) * Math.sin(q));
    c.lineWidth = long ? 2.6 : 1.2; c.strokeStyle = hot ? K.red : long ? '#fff' : '#ffffffb0'; c.stroke();
    if (long) { c.font = '600 18px ' + DIGITS; c.fillStyle = hot ? K.red : '#f3f5f7'; c.fillText(a, (R - 42) * Math.cos(q), (R - 42) * Math.sin(q) + 6); }
  }
  // The needle is a short bar of light at the rim.
  c.save(); c.rotate(ang(v0)); c.shadowColor = '#fff'; c.shadowBlur = 12;
  const light = c.createLinearGradient(R - 31, 0, R, 0); light.addColorStop(0, '#fff0'); light.addColorStop(.3, '#fff'); c.fillStyle = light;
  c.beginPath(); c.moveTo(R - 31, -1); c.lineTo(R - 1, -2.4); c.lineTo(R - 1, 2.4); c.lineTo(R - 31, 1); c.fill(); c.restore();
  c.font = '600 58px ' + DIGITS; c.fillStyle = '#fff'; const text = String(Math.round(v0)), w = c.measureText(text).width;
  c.fillText(text, 0, 18); c.font = '400 30px ' + DIGITS; c.textAlign = 'left'; c.fillText('°', w / 2 + 2, 0);
}

// ---- Endplates: a hill. Its height is the top speed, so the best angle is the top.
function drawHill(canvas, K, x0, max, value, span) {
  const c = fit(canvas, 320, 118), L = 8, W = 304, base = 110, H = 90, v = [...Array(max * 2 + 1).keys()].map(e => value(e / 2)), peak = Math.max(...v);
  const y = k => base - H + clamp((peak - k) / span, 0, 1) * H, x = e => L + e / max * W;
  const trace = () => { c.beginPath(); v.forEach((k, i) => c[i ? 'lineTo' : 'moveTo'](x(i / 2), y(k))); };
  trace(); c.lineTo(x(max), base); c.lineTo(x(0), base); c.closePath();
  const fill = c.createLinearGradient(0, base - H, 0, base); fill.addColorStop(0, K.glow + '80'); fill.addColorStop(1, K.glow + '00'); c.fillStyle = fill; c.fill();
  trace(); c.strokeStyle = K.trace; c.lineWidth = 1.9; c.lineJoin = 'round'; c.stroke();
  c.fillStyle = K.rule; c.fillRect(L, base, W, 1);
  const here = value(x0), near = peak - here < 1.6; c.shadowColor = near ? K.glow : K.warn; c.shadowBlur = 10;
  c.fillStyle = near ? K.ink : K.warn; c.beginPath(); c.arc(x(x0), y(here), 6.5, 0, 7); c.fill();
}

// ---- Rear wing from the side with smoke round it. The air leaves upward, so the wing is pressed down. Past the stall it
// tears off below. A drawing that follows the model's downforce and stall, not a flow solution.
const section = (x, y, l, a) => { const p = new Path2D(`M0 0C${l * .12} ${l * .15} ${l * .55} ${l * .17} ${l} 0C${l * .6} ${l * .02} ${l * .25} ${-l * .06} 0 0Z`), q = new Path2D(); q.addPath(p, new DOMMatrix().translate(x, y).rotate(a)); return q; };
const foils = [[[-50, 2, 100, -3]], [[-60, 5, 78, -3], [14, 1, 54, -19]], [[-66, 9, 64, -1], [-6, 8, 48, -15], [38, -4, 38, -33]]];
const SMOKE = { top: 8, len: 190 };
function drawSmoke(canvas, K, v0, setup, basic) {
  const c = fit(canvas, 262, 206), rear = basic ? setup.basic.rear : setup.rear, stall = rear.stall, from = basic ? 99 : tails[setup.tail].stall, cx = 112, cy = 102;
  const soft = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  c.save(); c.beginPath(); c.rect(0, 0, 226, 206); c.clip();
  for (let i = 0; i < 15; i++) {
    const y0 = cy - 91 + i * 13, off = y0 - cy, near = Math.exp(-(off * off) / 2400), under = off > -2, fast = under ? near : near * .25; c.beginPath();
    for (let x = -4; x <= 230; x += 3) {
      const u = (x - cx) / 62, past = soft((u + .9) / 2.6), bulge = near * Math.exp(-u * u * 1.1) * (under ? 13 : -15);
      const torn = under && stall > .02 ? stall * soft((u + .15) * 1.3) * Math.exp(-(off * off) / 3600) : 0;
      c[x < 0 ? 'moveTo' : 'lineTo'](x, y0 + bulge - past * near * rear.load * 74 * (1 - .72 * stall * (under ? 1 : .35)) + torn * (9 * Math.sin(x * .16 + i * 1.9) + 5 * Math.sin(x * .31 + i * 3.7)));
    }
    const mix = k => K.air.map((q, n) => Math.round(q + (K.fast[n] - q) * fast * k)), g = c.createLinearGradient(0, 0, 226, 0);
    g.addColorStop(0, rgb(K.air, .04)); g.addColorStop(.3, rgb(mix(1), .46 + .5 * fast));
    g.addColorStop(.75, under && stall > .05 ? K.red + hex(.3 + .55 * near * stall) : rgb(mix(.6), .42 + .45 * fast)); g.addColorStop(1, rgb(K.air, 0));
    c.strokeStyle = g; c.lineWidth = 1.7; c.stroke();
  }
  c.translate(cx, cy); c.scale(1.12, 1.12); c.rotate(-v0 * Math.PI / 180);
  const metal = c.createLinearGradient(0, -26, 0, 18); metal.addColorStop(0, K.glass ? '#0d1013' : '#fff'); metal.addColorStop(.45, K.glass ? '#4d545b' : '#b9c0c6'); metal.addColorStop(1, K.glass ? '#1a1e22' : '#4c5258');
  c.shadowColor = '#000'; c.shadowBlur = K.glass ? 4 : 12; c.fillStyle = metal; for (const f of foils[setup.tail]) c.fill(section(...f)); c.restore();
  // Angle tape at the edge.
  const y = v => SMOKE.top + SMOKE.len - v / 20 * SMOKE.len;
  for (let v = 0; v <= 20; v++) { const l = v % 5 === 0; c.fillStyle = v > from ? K.red : l ? K.ink : K.ink + '80'; c.fillRect(l ? 238 : 246, y(v) - .7, l ? 18 : 10, l ? 2 : 1.2); }
  c.save(); c.shadowColor = K.glow; c.shadowBlur = 10; c.fillStyle = K.ink; c.beginPath(); c.moveTo(232, y(v0)); c.lineTo(222, y(v0) - 6); c.lineTo(222, y(v0) + 6); c.fill(); c.restore();
}

// ---- Balance: a fine scale under the car. Left is the front letting go first, right the rear.
function drawLevel(canvas, K, lean, words) {
  const c = fit(canvas, 400, 62), flat = Math.abs(lean) < .15, mid = 200, w = 164, y = 22, x = mid + lean * w, ink = K.glass ? '#ffffff' : K.ink, warn = K.glass ? '#f0a93f' : K.warn;
  for (let i = -20; i <= 20; i++) { const l = i % 10 === 0; c.fillStyle = Math.abs(i) <= 3 ? (K.glass ? '#7ba3e6' : K.acc) : ink + (l ? 'd0' : '60'); c.fillRect(mid + i / 20 * w - .6, y - (l ? 10 : 6), l ? 2 : 1.2, l ? 20 : 12); }
  c.fillStyle = '#3a4046'; c.fillRect(mid - w, y + 13, 2 * w, 1);
  c.save(); c.shadowColor = flat ? K.glow : warn; c.shadowBlur = 14; c.fillStyle = flat ? ink : warn; c.beginPath(); c.roundRect(x - 2.5, y - 19, 5, 38, 2.5); c.fill(); c.restore();
  c.textAlign = 'center'; c.font = '500 15px "Segoe UI","Microsoft YaHei",sans-serif';
  [[mid - w + 14, !flat && lean < 0], [mid, flat], [mid + w - 14, !flat && lean > 0]].forEach(([tx, on], i) => { c.fillStyle = on ? (flat ? ink : warn) : '#8f959c'; c.fillText(words[i], tx, y + 37); });
}

// ---- A knurled wheel seen from the front. It rolls sideways under a fixed line of light.
function drawWheel(canvas, K, v, [min, max, step], home) {
  const c = fit(canvas, 300, 76), x = 6, y = 11, w = 288, h = 54, r = w / 2, mid = x + r;
  c.save(); c.shadowColor = K.glass ? '#0006' : '#000c'; c.shadowBlur = 14; c.shadowOffsetY = 5; c.beginPath(); c.roundRect(x, y, w, h, 9); c.fillStyle = '#222'; c.fill(); c.restore();
  c.save(); c.beginPath(); c.roundRect(x, y, w, h, 9); c.clip();
  const g = c.createLinearGradient(x, 0, x + w, 0); [[0, '#020303'], [.16, '#1a1d20'], [.36, '#4d5359'], [.5, '#8f979e'], [.64, '#4d5359'], [.84, '#1a1d20'], [1, '#020303']].forEach(z => g.addColorStop(...z)); c.fillStyle = g; c.fillRect(x, y, w, h);
  for (let k = min; k <= max; k += step) {
    const q = (k - v) / (max - min) * 3.4; if (Math.abs(q) > 1.5) continue;
    const X = mid + Math.sin(q) * r; c.globalAlpha = Math.cos(q); c.fillStyle = '#0a0d0f'; c.fillRect(X - 1, y, 2 * Math.cos(q) + .6, h);
    if (k === home) { c.fillStyle = K.glass ? '#8fb4ee' : K.acc; c.fillRect(X - 1, y, 2.6, h); } // stock
  }
  c.globalAlpha = 1; const shade = c.createLinearGradient(0, y, 0, y + h); shade.addColorStop(0, '#fff4'); shade.addColorStop(.12, '#fff0'); shade.addColorStop(.8, '#0000'); shade.addColorStop(1, '#0009'); c.fillStyle = shade; c.fillRect(x, y, w, h); c.restore();
  c.shadowColor = K.glass ? '#8fb4ee' : K.glow; c.shadowBlur = 10; c.fillStyle = '#fff'; c.beginPath(); c.roundRect(mid - 1.6, y - 8, 3.2, h + 16, 1.6); c.fill();
}
function drawNozzle(canvas, K, flow) {
  const c = fit(canvas, 220, 76), x = 6, y = 38, power = flow / 100, len = 120 + 60 * (power - .6);
  const m = c.createLinearGradient(0, y - 20, 0, y + 20); m.addColorStop(0, '#eef2f5'); m.addColorStop(.5, '#8a949c'); m.addColorStop(1, '#3a4248'); c.fillStyle = m;
  c.beginPath(); [[0, -13], [30, -13], [44, -20], [44, 20], [30, 13], [0, 13]].forEach(([a, b], i) => c[i ? 'lineTo' : 'moveTo'](x + a, y + b)); c.fill();
  [[1, 1], [.62, .8], [.3, .55]].forEach(([a, b], i) => {
    const g = c.createLinearGradient(x + 46, 0, x + 46 + len * b, 0), q = 15 * power * a; g.addColorStop(0, K.jet[i]); g.addColorStop(1, K.jet[i] + '00'); c.fillStyle = g;
    c.beginPath(); c.moveTo(x + 46, y - q); c.quadraticCurveTo(x + 46 + len * b * .6, y - q * .9, x + 46 + len * b, y); c.quadraticCurveTo(x + 46 + len * b * .6, y + q * .9, x + 46, y + q); c.fill();
  });
}
function drawResponse(canvas, K, setup) {
  const c = fit(canvas, 220, 76);
  for (const params of [stock, setup]) {
    const s = { angle: 0, rate: 0 }; c.beginPath(); c.moveTo(4, 70); c.strokeStyle = params === stock ? K.dim : K.acc; c.setLineDash(params === stock ? [5, 5] : []); c.lineWidth = params === stock ? 1.4 : 2.4;
    for (let i = 1; i <= 240; i++) { suspension(s, 1 / 240, 1, params); c.lineTo(4 + i * 212 / 240, 70 - 40 * s.angle); } c.stroke();
  }
}

// ---- Pictures on the choices. Wings from the side, sidepods from above with the nose to the left, the floor from the side.
const blade = (x, y, l, a) => `<path transform="translate(${x} ${y}) rotate(${a})" d="M0 0C${l * .12} ${l * .15} ${l * .55} ${l * .17} ${l} 0C${l * .6} ${l * .02} ${l * .25} ${-l * .06} 0 0Z"/>`;
const wingArt = [blade(26, 24, 50, -8), blade(17, 28, 40, -5) + blade(54, 23, 32, -22), blade(12, 32, 34, -3) + blade(43, 29, 28, -19) + blade(67, 18, 23, -38)].map(p => `<svg viewBox="0 0 100 40" aria-hidden="true">${p}</svg>`);
const podArt = [8, 14, 14].map((w, i) => {
  const wide = i === 2, side = q => `<path d="M30 ${34 + q * 5}C34 ${34 + q * (w + 5)} 40 ${34 + q * (w + 6)} 52 ${34 + q * (w + 5)}C64 ${34 + q * (w + 3)} 72 ${34 + q * 6} 82 ${34 + q * 4}L30 ${34 + q * 4}Z"/><path class="air" d="M12 ${34 + q * (wide ? 19 : w + 8)}C26 ${34 + q * (wide ? 19 : w + 9)} 34 ${34 + q * (w + 10)} 50 ${34 + q * (w + 10)}S74 ${34 + q * (wide ? w + 17 : w + 4)} 92 ${34 + q * (wide ? w + 18 : 9)}"/>`;
  return `<svg viewBox="0 0 104 68" aria-hidden="true"><path d="M6 34C16 30 24 29 34 29L84 30L92 32L92 36L84 38L34 39C24 39 16 38 6 34Z"/>${side(-1)}${side(1)}</svg>`;
});
const floorArt = [0, 1, 2].map(floor => {
  const f = floorFlow({ ...tune({ floor }), air: .95 }), n = f.z.length, p = f.height.map((h, j) => (8 + j / (n - 1) * 88).toFixed(1) + ' ' + (43 - (h - 1) * 36).toFixed(1)).join('L');
  return `<svg viewBox="0 0 104 68" aria-hidden="true"><path class="pull" d="M${p}L96 58L8 58Z"/><path d="M${p}L96 14L8 14Z"/><path class="ground" d="M4 59H100"/></svg>`;
});
const art = { nose: wingArt, tail: wingArt, pod: podArt, floor: floorArt };

const choices = key => { const [, title, names] = parts.find(p => p[0] === key); return `<div class="kinds" role="group" aria-label="${title}">${names.map((name, i) => `<button data-wide="${key}" data-choice="${i}">${art[key][i]}<span>${name}</span></button>`).join('')}</div>`; };
const control = (key, name) => { const [min, max] = ANGLE[key]; return `<canvas data-control="${key}" tabindex="0" role="slider" aria-label="${name}" aria-valuemin="${min}" aria-valuemax="${max}"></canvas>`; };
export const markup = `
  <div class="wide">
    <i class="glass" aria-hidden="true"></i>
    <section class="front"><h2>Front wing</h2>${choices('nose')}
      <div class="dial">${control('pitch', 'Front wing angle')}<span data-tip="pitch">Pitch</span></div>
      <div class="fact plate"><span data-tip="plate">Endplate outwash</span><output data-out="plate"></output></div>
      <div class="hill">${control('plate', 'Endplate outwash')}</div>
      <p class="ends"><span>Wake gets in</span><span>Vortex costs more</span></p>
      <p class="only-pro">The two front wing angles work in Pro</p></section>
    <section class="rear"><h2>Rear wing</h2>${choices('tail')}
      <div class="figure"><output data-out="wing"></output><span data-tip="wing">Wing angle</span></div>
      <div class="smoke">${control('wing', 'Rear wing angle')}</div>
      <div class="fact"><span>Rear downforce</span><output data-out="press"></output></div><i class="bar"><i></i></i></section>
    <section class="pods"><h2>Sidepods</h2>${choices('pod')}</section>
    <section class="floor"><h2>Diffuser</h2>${choices('floor')}</section>
    <div class="foot"><div><output data-out="top"></output><span data-tip="top">Top speed</span><small data-tip="cd" data-live data-out="cd"></small></div>
      <canvas data-draw="level" role="img"></canvas><div><output data-out="grip"></output><span data-tip="grip">Fast corner grip</span><small data-tip="cl" data-live data-out="cl"></small></div></div>
    <section class="below"><nav><button data-drawer="0">Power</button><button data-drawer="1">Chassis</button></nav>
      <div class="drawer" data-page="0"><div>${control('shot', 'Nitrous flow rate')}<p class="fact"><span data-tip="flow">Nitrous flow rate</span><output data-out="shot"></output></p></div>
        <div><canvas data-draw="nozzle" aria-hidden="true"></canvas><p>One bottle per race · Hold W + Shift</p></div></div>
      <div class="drawer" data-page="1"><div>${control('spring', 'Spring stiffness')}<p class="fact"><span>Spring stiffness</span><output data-out="spring"></output></p></div>
        <div>${control('damping', 'Damping ratio ζ')}<p class="fact"><span>Damping ratio ζ</span><output data-out="damping"></output></p></div>
        <div><canvas data-draw="response" aria-hidden="true"></canvas><p>Step response · dashed is stock</p></div></div></section>
  </div>`;

const SKIN = 'gowhispe.lab.skin.v1';
// change(key, value): asks the garage for a new setting. It answers with show(setup).
export function createAeroLab(panel, { change, bindWheel }) {
  const root = panel.querySelector('.wide'), at = q => root.querySelector(q), out = k => at(`[data-out="${k}"]`);
  const controls = Object.fromEntries([...root.querySelectorAll('[data-control]')].map(c => [c.dataset.control, c]));
  const dots = document.createElement('div'); dots.className = 'skins'; dots.setAttribute('role', 'group');
  let name = 'carmine', setup = null, basic = false, drawer = 0, held = '', time = 0;
  try { const kept = localStorage.getItem(SKIN); if (Object.hasOwn(skins, kept)) name = kept; } catch { /* not kept */ }
  const shown = {}; // the drawings glide to the value the setup has
  for (const id in skins) {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.skin = id; b.style.background = `linear-gradient(135deg,${skins[id].dot[0]} 50%,${skins[id].dot[1]} 50%)`;
    b.onclick = () => { name = id; try { localStorage.setItem(SKIN, id); } catch { /* not kept */ } dress(); draw(); }; dots.append(b);
  }
  function dress() {
    const K = skins[name];
    for (const k of ['bg', 'ink', 'dim', 'off', 'rule', 'shape', 'acc', 'glow', 'go', 'goink', 'red', 'warn']) panel.style.setProperty('--' + k, K[k]);
    panel.classList.toggle('glassy', !!K.glass);
    for (const b of dots.children) { b.setAttribute('aria-pressed', String(b.dataset.skin === name)); b.title = t(skins[b.dataset.skin].name); b.setAttribute('aria-label', b.title); }
  }
  const speedKept = new Map();
  function draw() {
    if (!setup || !root.clientWidth || panel.hidden) return;
    const K = skins[name], v = k => shown[k] ?? setup[k];
    drawDial(controls.pitch, K, v('pitch'), 12, noses[setup.nose].stall);
    // The hill needs the top speed at every angle. Kept until another part of the car changes.
    const id = JSON.stringify(parts.map(p => setup[p[0]]).concat(setup.car, setup.pitch, setup.wing));
    if (speedKept.id !== id) { speedKept.id = id; speedKept.at = [...Array(13).keys()].map(plate => 320 * tune({ ...setup, plate }).top); }
    const speed = e => { const a = Math.min(11, Math.floor(e)), k = e - a; return speedKept.at[a] * (1 - k) + speedKept.at[a + 1] * k; };
    drawHill(controls.plate, K, v('plate'), 12, speed, 46);
    drawSmoke(controls.wing, K, v('wing'), setup, basic);
    const loose = basic ? clamp(setup.basic.balance / .035 * .15, -1, 1) : setup.oversteer;
    drawLevel(at('[data-draw="level"]'), K, loose, [t('Pushes'), t('Even'), t('Slides')]);
    if (drawer === 0) { drawWheel(controls.shot, K, v('shot'), ANGLE.shot, 100); drawNozzle(at('[data-draw="nozzle"]'), K, v('shot')); }
    else { drawWheel(controls.spring, K, v('spring'), ANGLE.spring, 100); drawWheel(controls.damping, K, v('damping'), ANGLE.damping, 70); drawResponse(at('[data-draw="response"]'), K, setup); }
  }
  function show(next, isBasic) {
    setup = next; basic = isBasic; const aero = basic ? setup.basic : setup, percent = x => { const d = Math.round((x - 1) * 1000) / 10; return (d > 0 ? '+' : '') + (basic ? d.toFixed(1) : Math.round(d)) + '%'; };
    root.classList.toggle('basic', basic);
    for (const k in ANGLE) { if (shown[k] === undefined || k === held) shown[k] = shown[k] ?? setup[k]; controls[k].setAttribute('aria-valuenow', setup[k]); }
    for (const b of root.querySelectorAll('[data-wide]')) b.setAttribute('aria-pressed', String(setup[b.dataset.wide] === +b.dataset.choice));
    for (const b of root.querySelectorAll('[data-drawer]')) b.setAttribute('aria-pressed', String(+b.dataset.drawer === drawer));
    for (const p of root.querySelectorAll('[data-page]')) p.hidden = +p.dataset.page !== drawer;
    const stalled = aero.rear.stall > .05, dial = at('.dial span'), nose = !basic && setup.front.stall > .05;
    dial.textContent = t(nose ? 'Stalled' : 'Pitch'); dial.classList.toggle('danger', nose);
    const wing = at('.figure span'); wing.textContent = t(stalled ? 'Stalled' : 'Wing angle'); wing.classList.toggle('danger', stalled);
    out('plate').textContent = setup.plate + '°'; out('wing').textContent = setup.wing + '°'; out('press').textContent = aero.rear.load.toFixed(2);
    const bar = at('.bar i'); bar.style.width = clamp(aero.rear.load / .8, 0, 1) * 100 + '%'; bar.classList.toggle('danger', stalled);
    const top = Math.round(320 * aero.top); out('top').innerHTML = basic ? percent(aero.top) : `${top}<small>km/h</small>`;
    out('grip').textContent = percent(aero.grip); out('grip').classList.toggle('worse', aero.grip < .995);
    out('cd').textContent = 'Cd ' + aero.cd.toFixed(3); out('cl').textContent = '−Cl ' + aero.load.toFixed(3);
    out('shot').innerHTML = `${setup.duration.toFixed(1)}<small>${t('s to empty')}</small>`; out('spring').innerHTML = `${setup.spring}<small>%</small>`; out('damping').textContent = (setup.damping / 100).toFixed(2);
    draw();
  }
  const set = (key, value) => { const [min, max, step] = ANGLE[key]; change(key, clamp(min + Math.round((value - min) / step) * step, min, max)); };
  // Where on each drawing a value sits. The wheels move by how far they are pushed.
  const read = {
    pitch: (c, e) => { const [x, y] = spot(c, e); let q = Math.atan2(y - 150, x - 160) - START; while (q < -.9) q += 2 * Math.PI; return clamp(q / SWEEP, 0, 1) * 12; },
    plate: (c, e) => (spot(c, e)[0] - 8) / 304 * 12,
    wing: (c, e) => (SMOKE.top + SMOKE.len - spot(c, e)[1]) / SMOKE.len * 20,
  };
  for (const key in controls) {
    const c = controls[key], [min, max, step] = ANGLE[key]; let from = 0, start = 0;
    const move = e => { const v = clamp(read[key] ? read[key](c, e) : start - (spot(c, e)[0] - from) / 288 * (max - min) * .85, min, max); shown[key] = v; set(key, v); draw(); };
    c.onpointerdown = e => { if (e.button) return; c.setPointerCapture(e.pointerId); held = key; from = spot(c, e)[0]; start = setup[key]; if (read[key]) move(e); };
    c.onpointermove = e => { if (held === key) move(e); };
    c.onlostpointercapture = () => { if (held === key) held = ''; };
    bindWheel(c, direction => set(key, setup[key] + direction * step));
  }
  for (const b of root.querySelectorAll('[data-wide]')) b.onclick = () => change(b.dataset.wide, +b.dataset.choice);
  for (const b of root.querySelectorAll('[data-drawer]')) b.onclick = () => { drawer = +b.dataset.drawer; show(setup, basic); };
  addEventListener('resize', draw);
  dress();
  return {
    dots, show, draw,
    language() { dress(); if (setup) show(setup, basic); },
    // The plane behind the car: colours from the skin and the room the car may fill, in page pixels.
    look() {
      const stage = at('.glass').getBoundingClientRect(), foot = at('.foot').getBoundingClientRect(), K = skins[name];
      return { ...K.plane, glass: !!K.glass, stage, room: { left: stage.left, right: stage.right, top: stage.top + 46, bottom: foot.top } };
    },
    reset() { for (const k in ANGLE) delete shown[k]; },
    tick(now) {
      const passed = now - time; time = now; if (!setup) return; let moved = false;
      for (const k in ANGLE) {
        if (k === held || shown[k] === undefined || shown[k] === setup[k]) continue;
        const left = (setup[k] - shown[k]) * -Math.exp(-passed / 55); shown[k] = Math.abs(left) < (ANGLE[k][1] - ANGLE[k][0]) * .002 ? setup[k] : setup[k] + left; moved = true;
      }
      if (moved) draw();
    },
    key(e) {
      const key = e.target.dataset?.control; if (!key || e.target !== controls[key]) return;
      const [min, max, step] = ANGLE[key], move = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
      if (move) { e.preventDefault(); set(key, setup[key] + move * step); } else if (e.key === 'Home') { e.preventDefault(); set(key, min); } else if (e.key === 'End') { e.preventDefault(); set(key, max); }
    },
  };
}
