// Instruments of the G and H laboratory, after old cameras: a lens barrel with two rings as on a Hasselblad, knobs like the
// front of a zoom lens, a sector for the endplate, and pictures of the part alone. They only draw what the setup says.
const DIGITS = '"Segoe UI",Arial,sans-serif', RAD = Math.PI / 180, FULL = .8; // both wings share one scale, so they compare
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const line = (c, x1, y1, x2, y2, w, color) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineWidth = w; c.strokeStyle = color; c.stroke(); };
const PAINT = '#17181a', CUT = '#f1ede4', lit = K => K.lit || K.acc; // black lacquer, numbers filled with white and with the colour of the skin
// The marks turn, the pointer stays. Numbers and lines sit on the ring, the one under the pointer is the value.
const marks = put => { for (let i = 0; i <= FULL * 50; i++) put(i / 50, i % 5 === 0, i % 10 === 0); };
const figure = v => v ? v.toFixed(1).slice(1) : '0';

// ---- Rear wing: a lens barrel from above. Upper ring downforce, lower ring drag, the pointer between them.
export function drawBarrel(c, K, load, drag) {
  const X = 160, R = 157, STEP = 200 * RAD, L = X - R, W = 2 * R;
  c.save(); c.beginPath(); c.roundRect(L, 1, W, 110, 5); c.shadowColor = '#0006'; c.shadowBlur = 7; c.shadowOffsetY = 3; c.fillStyle = PAINT; c.fill(); c.shadowColor = '#0000'; c.shadowBlur = c.shadowOffsetY = 0; c.clip();
  const grip = (y, h, turn) => { c.fillStyle = '#0b0c0d'; c.fillRect(L, y, W, h); for (let i = -45; i <= 45; i++) { const q = i * 2 * RAD + (turn % (2 * RAD)); line(c, X + R * Math.sin(q), y + 1.5, X + R * Math.sin(q), y + h - 1.5, 2.6 * Math.cos(q) + .3, '#4d5155'); } };
  const ring = (y, h, turn, color, edge) => { // edge: the side of the ring its lines stand on
    c.textAlign = 'center';
    marks((v, mid, big) => { const q = v * STEP - turn; if (Math.abs(q) > 1.45) return; const x = X + R * Math.sin(q), k = Math.cos(q);
      line(c, x, edge > 0 ? y + h : y, x, (edge > 0 ? y + h : y) - edge * (mid ? 9 : 5), (mid ? 1.9 : 1.1) * (.35 + .65 * k), color + (mid ? '' : '99'));
      if (mid) { c.save(); c.translate(x, edge > 0 ? y + h - 14 : y + 26); c.scale(k, 1); c.font = (big ? '600 18px ' : '600 13px ') + DIGITS; c.fillStyle = big ? color : color + 'b0'; c.fillText(figure(v), 0, 0); c.restore(); } });
  };
  grip(1, 13, -load * STEP); grip(98, 13, -Math.max(-.03, drag ?? 0) * STEP);
  c.fillStyle = '#0b0c0d'; c.fillRect(L, 14, W, 1.5); c.fillRect(L, 96.5, W, 1.5);
  ring(15, 35, load * STEP, lit(K), 1); if (drag !== undefined) ring(62, 35, Math.max(-.03, drag) * STEP, CUT, -1);
  c.fillStyle = '#2b2d30'; c.fillRect(L, 50, W, 12); // the ring in the middle: black iron, a shade lighter than the lacquer
  c.fillStyle = '#ffffff1f'; c.fillRect(L, 50, W, 1); c.fillStyle = '#000000a0'; c.fillRect(L, 61, W, 1);
  const g = c.createLinearGradient(L, 0, L + W, 0); for (const [at, color] of [[0, '#000000d8'], [.13, '#00000070'], [.33, '#00000000'], [.41, '#ffffff26'], [.5, '#ffffff08'], [.68, '#00000008'], [.87, '#00000078'], [1, '#000000dd']]) g.addColorStop(at, color); c.fillStyle = g; c.fillRect(L, 0, W, 112);
  c.fillStyle = K.acc; c.beginPath(); c.moveTo(X, 46); c.lineTo(X + 7, 56); c.lineTo(X, 66); c.lineTo(X - 7, 56); c.fill();
  c.restore(); c.beginPath(); c.roundRect(L, 1, W, 110, 5); c.lineWidth = 1; c.strokeStyle = K.ink + '40'; c.stroke();
}

// ---- Nitrous flow, battery output: the front of a zoom lens. The outer ring carries the scale and stands still, the milled
// ring inside turns, and the glass in the middle takes on more colour the further it is turned.
export const ZOOM = { x: 74, y: 71, r: 66, from: .75 * Math.PI, sweep: 1.5 * Math.PI, w: 148, h: 145 };
export const zoomAt = (x, y) => { let a = Math.atan2(y - ZOOM.y, x - ZOOM.x) - ZOOM.from; while (a < -Math.PI / 4) a += 2 * Math.PI; return clamp(a / ZOOM.sweep, 0, 1); };
const mix = (a, b, k) => { const n = q => q.slice(1).match(/../g).map(h => parseInt(h, 16)), [p, q] = [n(a), n(b)]; return `rgb(${p.map((v, i) => Math.round(v + (q[i] - v) * k)).join()})`; };
// small: no room for numbers on the ring, the value stands beside it.
export function drawZoom(c, K, value, [min, max, step], home, small = false) {
  const { x: X, y: Y, r: R, from, sweep } = ZOOM, at = v => from + (v - min) / (max - min) * sweep, p = clamp((value - min) / (max - min), 0, 1), pale = !!K.lit;
  c.save(); c.translate(X, Y); c.textAlign = 'center'; c.textBaseline = 'middle';
  const round = (r, fill) => { c.beginPath(); c.arc(0, 0, r, 0, 7); c.fillStyle = fill; c.fill(); }, hoop = (r, w, color) => { c.beginPath(); c.arc(0, 0, r, 0, 7); c.lineWidth = w; c.strokeStyle = color; c.stroke(); };
  c.shadowColor = '#0006'; c.shadowBlur = 8; c.shadowOffsetY = 4; round(R, PAINT); c.shadowColor = '#0000'; c.shadowBlur = c.shadowOffsetY = 0;
  // Fixed ring.
  const sheen = c.createConicGradient(-2.3, 0, 0); for (const [q, k] of [[0, '#ffffff30'], [.12, '#ffffff05'], [.42, '#ffffff00'], [.52, '#ffffff1c'], [.64, '#ffffff00'], [.88, '#ffffff05'], [1, '#ffffff30']]) sheen.addColorStop(q, k); round(R, sheen); hoop(R - .5, 1, pale ? '#00000066' : '#ffffff4d');
  for (let v = min; v <= max; v += step) { const q = at(v), big = small ? v === min || v === max || v === home : v % 10 === 0, out = small ? big ? 61 : 55 : big ? 52.5 : 50.5, o = Math.cos(q), s = Math.sin(q); line(c, (small ? 49.5 : 47.5) * o, (small ? 49.5 : 47.5) * s, out * o, out * s, small ? big ? 3 : 1.7 : big ? 1.2 : .8, v === home ? lit(K) : CUT + (big ? '' : '99')); }
  if (!small) for (const v of [min, 80, 100, 120, max]) { const q = at(v); c.font = '600 9.5px ' + DIGITS; c.fillStyle = v === home ? lit(K) : CUT; c.fillText(v, 58.3 * Math.cos(q), 58.3 * Math.sin(q) + .5); }
  // Turning ring: milled rubber between two bare metal edges, one line that points at the scale.
  round(46.5, '#aeb2b5'); round(45.6, '#0b0c0d');
  c.save(); c.rotate(at(value)); for (let i = 0; i < 72; i++) { const q = (i + .5) / 72 * 2 * Math.PI, u = Math.cos(q), t = Math.sin(q); line(c, 34.5 * u, 34.5 * t, 45 * u, 45 * t, 1.5, '#53575b'); }
  c.fillStyle = '#0b0c0d'; c.fillRect(33, -3.6, 13, 7.2); c.fillStyle = lit(K); c.beginPath(); c.roundRect(34, small ? -2.6 : -1.5, 11.6, small ? 5.2 : 3, 1); c.fill(); c.restore();
  round(45.6, sheen); round(34, '#aeb2b5'); round(33, '#08090a');
  // Glass.
  const tint = mix(pale ? '#eadfce' : '#1d2023', K.acc, .1 + .9 * p), rim = mix(pale ? '#cdbfa9' : '#0c0e10', pale ? '#5e2106' : K.deep, .1 + .9 * p), g = c.createRadialGradient(-6, -8, 2, 0, 0, 31); g.addColorStop(0, tint); g.addColorStop(.55, tint); g.addColorStop(1, rim); round(31, g);
  for (const [x, y, q, k] of [[-10, -13, 17, '#ffffff52'], [11, 14, 11, '#ffffff1f']]) { const gleam = c.createRadialGradient(x, y, 0, x, y, q); gleam.addColorStop(0, k); gleam.addColorStop(1, '#ffffff00'); round(31, gleam); }
  hoop(31, 1, '#00000080');
  c.restore();
}

// ---- Endplate from above, drawn wide: only 0 to 12 degrees, spread over a quarter of a circle.
export const SECTOR = { x: 46, y: 226, r: 176, span: 84 };
export const sectorAngle = (x, y) => clamp(Math.atan2(SECTOR.y - y, x - SECTOR.x) / RAD / SECTOR.span, 0, 1) * 12;
export function drawSector(c, K, value) {
  const { x: X, y: Y, r: R, span } = SECTOR, at = v => -v / 12 * span * RAD; c.save(); c.translate(X, Y);
  const a = at(value), g = c.createConicGradient(a, 0, 0); g.addColorStop(0, K.acc + '9c'); g.addColorStop(clamp(-a / 2 / Math.PI, .001, 1), K.acc + '12'); g.addColorStop(1, K.acc + '12');
  if (value > 0) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R, a, 0); c.closePath(); c.fillStyle = g; c.fill(); }
  for (const r of [R / 3, R * 2 / 3]) { c.beginPath(); c.arc(0, 0, r, at(12), 0); c.lineWidth = 1; c.strokeStyle = K.ink + '40'; c.stroke(); }
  c.beginPath(); c.arc(0, 0, R, at(12), 0); c.lineWidth = 2; c.strokeStyle = K.ink + 'b0'; c.stroke();
  line(c, -16, 0, R + 12, 0, 1.6, K.ink + '80'); line(c, 0, 16, 0, -R - 12, 1.6, K.ink + '80');
  c.textAlign = 'center';
  for (let v = 0; v <= 12; v++) {
    const q = at(v), big = v % 3 === 0, s = Math.sin(q), o = Math.cos(q);
    line(c, R * o, R * s, (R + (big ? 13 : 8)) * o, (R + (big ? 13 : 8)) * s, big ? 2.6 : 1.4, K.ink + (big ? '' : '99'));
    if (big) { c.font = '600 19px ' + DIGITS; c.fillStyle = K.ink; c.fillText(v, (R + 30) * o, (R + 28) * s + 7 - (v ? 0 : 1)); }
  }
  c.rotate(a); c.fillStyle = K.ink; c.beginPath(); c.roundRect(-8, -4.5, 86, 9, 4.5); c.fill();
  c.fillStyle = K.acc; line(c, 86, 0, R - 14, 0, 4, K.acc); c.beginPath(); c.moveTo(R - 1, 0); c.lineTo(R - 21, -9); c.lineTo(R - 21, 9); c.fill();
  c.restore();
}

// ---- Pictures on the buttons: the part alone, all three to one scale. The sidepods from above, nose up, with the outline of
// the GW-01 model. The diffusers from behind, three times as high as they are, or nobody could tell them apart.
const both = d => d(1) + d(-1);
const PODS = [
  'M{1.25} -2.25L{2.86} -2.25Q{3.04} -2.25 {3.06} -2L{3.12} -.9C{3.13} .6 {3.05} 1.5 {2.7} 2.6C{2.42} 3.35 {2.1} 3.85 {1.73} 4.15L{1.25} 4.15Z',
  'M{1.27} -2.2L{3.44} -2.2Q{3.64} -2.2 {3.66} -1.95L{3.73} -.9C{3.74} .9 {3.55} 1.8 {3.12} 2.7C{2.8} 3.35 {2.4} 3.85 {1.9} 4.15L{1.27} 4.15Z',
  'M{1.3} -2.25L{3.88} -2.25Q{4.08} -2.25 {4.08} -2.02L{4.08} 1.4C{3.9} 2.1 {3.6} 2.6 {3.2} 3.05C{2.8} 3.55 {2.4} 3.95 {1.98} 4.15L{1.27} 4.15Z',
];
const SIDE = [3.0, 3.6, 4.0];
// Lines cut into the pod: the lip of the inlet and three cooling slots.
export const podArt = PODS.map((d, i) => `<svg viewBox="-4.5 -2.9 9 7.6" aria-hidden="true">` + both(q => `<path class="part" d="${d.replace(/\{([\d.]+)\}/g, (_, x) => (q * x).toFixed(2))}"/><path class="fence" d="M${(q * 1.25).toFixed(2)} -1.55H${(q * SIDE[i]).toFixed(2)}${[0, .72, 1.44].map(y => `M${(q * 1.95).toFixed(2)} ${(y - .35).toFixed(2)}L${(q * (SIDE[i] - .75)).toFixed(2)} ${y.toFixed(2)}`).join('')}"/>`) + '</svg>');
const TUNNEL = [null, { w: 3.3, out: 3.4, h: 2.7, n: 5 }, { w: 3.55, out: 4.15, h: 4.1, n: 7 }];
export const floorArt = TUNNEL.map(f => {
  const at = x => x.toFixed(2); let art = '<path class="part" d="M-4.1 -.3H4.1V-.95H-4.1Z"/>';
  if (f) { // the mouth of the tunnel: a lip along the top, upright fences under it
    const up = .3 + f.h, lip = up - .55; art = `<path class="part" d="M${-f.w} -.3L${-f.out} ${-up}H${f.out}L${f.w} -.3Z"/><path class="fence" d="M${at(-f.out * .97)} ${at(-lip)}H${at(f.out * .97)}`;
    for (let i = 1; i < f.n; i++) { const u = i / f.n * 2 - 1; art += `M${at(u * f.w)} -.3L${at(u * f.out)} ${at(-lip)}`; }
    art += '"/>';
  }
  return `<svg viewBox="-4.5 -5 9 5.9" aria-hidden="true">${art}<path class="ground" d="M-4.4 .3H4.4"/></svg>`;
});

// ---- Step response of the suspension, one second. y(params) gives the points of a curve, 0 to 1 and a little over.
export function drawStep(c, K, now, stock, long, high) {
  const X = 6, Y = high - 26, W = long - 12, H = (Y - 8) / 2.2, path = (pts, w, color, dash) => { c.beginPath(); pts.forEach((v, i) => c.lineTo(X + i / (pts.length - 1) * W, Y - v * H)); c.lineWidth = w; c.strokeStyle = color; c.setLineDash(dash); c.stroke(); c.setLineDash([]); };
  // The room under the curve carries a little of the colour, so that the picture has a body.
  const g = c.createLinearGradient(0, Y - H * 1.3, 0, Y); g.addColorStop(0, K.acc + '52'); g.addColorStop(1, K.acc + '08');
  c.beginPath(); c.moveTo(X, Y); now.forEach((v, i) => c.lineTo(X + i / (now.length - 1) * W, Y - v * H)); c.lineTo(X + W, Y); c.closePath(); c.fillStyle = g; c.fill();
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (let i = 0; i <= 10; i++) line(c, X + W * i / 10, Y, X + W * i / 10, Y - (i % 5 ? 6 : 11), i % 5 ? 1.2 : 2, K.ink + (i % 5 ? '80' : 'c0'));
  line(c, X, Y, X + W, Y, 1, K.ink + '66'); line(c, X, Y - H, X + W, Y - H, 1, K.ink + '2e');
  path(stock, 1.8, K.ink + 'b0', [2, 7]); path(now, 4, K.acc, []);
  c.font = '500 14px ' + DIGITS; c.fillStyle = K.dim; c.textAlign = 'left'; c.fillText('0', X, Y + 20); c.textAlign = 'right'; c.fillText('1 s', X + W, Y + 20);
}
