// Pressure along the wings of G and H, by the panel method of Hess and Smith. The outline of every element is cut into short
// straight panels. Each carries a source, and each element one circulation. The strengths are solved so that no air goes
// through the skin and the air leaves every sharp trailing edge smoothly (Kutta). All elements feel each other, so the slots
// work as they should. The road is a mirror image below the front wing.
// It is air without friction. Two things come from it: the shape of the pressure for the lab map, and how the downforce moves
// with the angle and the number of elements, which Wing.js hands to the car on the track. Stall needs friction and is laid on
// top there.
const PANELS = 36, rad = Math.PI/180;
// The sections the laboratory draws: [x, y, chord, angle]. y upward, air from the left, the hollow side on top.
export const sections = [[[-50, 2, 100, 3]], [[-60, 5, 78, 3], [14, 1, 54, 19]], [[-66, 9, 64, 1], [-6, 8, 48, 15], [38, -4, 38, 33]]];

// One wing section: 10 % thick with 6 % camber downwards, sharp at the back. Points run from the trailing edge along the
// underside to the nose and back along the top.
function outline([x0, y0, chord, angle], turn) {
  const a = angle*rad, p = [];
  for (let i = 0; i <= PANELS; i++) {
    const t = 2*Math.PI*i/PANELS, c = .5*(1+Math.cos(t)), half = .5*(.2969*Math.sqrt(c)-.126*c-.3516*c*c+.2843*c**3-.1036*c**4);
    const line = -4*.06*c*(1-c), y = line+(i <= PANELS/2 ? -1 : 1)*half;
    const X = x0+chord*(c*Math.cos(a)-y*Math.sin(a)), Y = -y0+chord*(c*Math.sin(a)+y*Math.cos(a));
    p.push([X*Math.cos(turn)-Y*Math.sin(turn), X*Math.sin(turn)+Y*Math.cos(turn)]);
  }
  return p;
}
// Velocity at a point from a panel with source strength 1 and from one with vortex strength 1.
function pull(x, y, [x1, y1], [x2, y2], self) {
  const l = Math.hypot(x2-x1, y2-y1), c = (x2-x1)/l, s = (y2-y1)/l, u = (x-x1)*c+(y-y1)*s, v = -(x-x1)*s+(y-y1)*c;
  const log = -.5*Math.log(((u-l)**2+v*v)/(u*u+v*v)), ang = self ? Math.PI : Math.atan2(v, u-l)-Math.atan2(v, u), k = 1/(2*Math.PI);
  const su = log*k, sv = ang*k; return [su*c-sv*s, su*s+sv*c, sv*c+su*s, sv*s-su*c];
}
function gauss(A, b) {
  const n = b.length;
  for (let i = 0; i < n; i++) {
    let p = i; for (let r = i+1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]];
    for (let r = i+1; r < n; r++) { const f = A[r][i]/A[i][i]; if (!f) continue; for (let c = i; c < n; c++) A[r][c] -= f*A[i][c]; b[r] -= f*b[i]; }
  }
  for (let i = n-1; i >= 0; i--) { for (let c = i+1; c < n; c++) b[i] -= A[i][c]*b[c]; b[i] /= A[i][i]; }
  return b;
}
// shapes: outlines. ground: height of the road, or null. Returns for every panel its middle, its normal and Cp.
export function panelFlow(shapes, ground = null) {
  const panels = shapes.flatMap((s, e) => s.slice(1).map((q, i) => { const p = s[i], l = Math.hypot(q[0]-p[0], q[1]-p[1]); return { p, q, e, x: (p[0]+q[0])/2, y: (p[1]+q[1])/2, t: [(q[0]-p[0])/l, (q[1]-p[1])/l], l, first: i === 0, last: i === s.length-2 }; }));
  // The normal points into the air, whichever way the points run.
  for (const [e, s] of shapes.entries()) { let area = 0; s.forEach((a, i) => { const b = s[(i+1)%s.length]; area += a[0]*b[1]-b[0]*a[1]; }); for (const k of panels) if (k.e === e) k.n = area > 0 ? [k.t[1], -k.t[0]] : [-k.t[1], k.t[0]]; }
  const n = panels.length, m = shapes.length, V = panels.map((a, i) => panels.map((b, j) => {
    const side = (b.n[0]*-b.t[1]+b.n[1]*b.t[0]), v = pull(a.x, a.y, b.p, b.q, i === j); // on its own panel the air is on the side of the normal
    if (i === j && side < 0) { const w = pull(a.x, a.y, b.q, b.p, true); v[0] = w[0]; v[1] = w[1]; v[2] = -w[2]; v[3] = -w[3]; }
    if (ground !== null) { const w = pull(a.x, 2*ground-a.y, b.p, b.q, false); v[0] += w[0]; v[1] -= w[1]; v[2] += w[2]; v[3] -= w[3]; }
    return v;
  }));
  const A = [], rhs = [];
  panels.forEach((a, i) => { const row = V[i].map(v => v[0]*a.n[0]+v[1]*a.n[1]); for (let e = 0; e < m; e++) row.push(panels.reduce((s, b, j) => b.e === e ? s+V[i][j][2]*a.n[0]+V[i][j][3]*a.n[1] : s, 0)); A.push(row); rhs.push(-a.n[0]); });
  for (let e = 0; e < m; e++) {
    const ends = [panels.findIndex(k => k.e === e && k.first), panels.findIndex(k => k.e === e && k.last)];
    const row = panels.map((_, j) => ends.reduce((s, i) => s+V[i][j][0]*panels[i].t[0]+V[i][j][1]*panels[i].t[1], 0));
    for (let f = 0; f < m; f++) row.push(panels.reduce((s, b, j) => b.e === f ? s+ends.reduce((q, i) => q+V[i][j][2]*panels[i].t[0]+V[i][j][3]*panels[i].t[1], 0) : s, 0));
    A.push(row); rhs.push(-ends.reduce((s, i) => s+panels[i].t[0], 0));
  }
  const k = gauss(A, rhs);
  panels.forEach((a, i) => { let u = a.t[0]; panels.forEach((b, j) => { const v = V[i][j]; u += k[j]*(v[0]*a.t[0]+v[1]*a.t[1])+k[n+b.e]*(v[2]*a.t[0]+v[3]*a.t[1]); }); a.cp = 1-u*u; });
  return panels;
}
// Span, whole chord and endplate height. Spans, endplates and the chord of the twin wings are measured on G's model. The other
// chords follow the sections above, so that the wing that is solved, drawn in the lab and driven is one and the same.
const sizes = {
  rear: [[7.4, 1.88, .9], [7.9, 2.35, 1.9], [8.3, 2.56, 2.57]],
  front: [[10.2, 1.97, .64], [11.7, 2.46, 1.08], [12.1, 2.67, 1.52]],
};
// Downforce of the real, finite wing. A section alone stands for an endless wing. On a short one the air escapes round the
// ends and the flow meets the wing at a smaller angle: Cl = cl / (1 + slope / (pi AR)), Prandtl's lifting line. Endplates act
// like extra span, AR (1 + 1.9 h/b), the usual handbook rule. The result is Cl times area, so only ratios between wings count.
export function wingLift(elements, angle, front) {
  const [span, chord, plate] = sizes[front ? 'front' : 'rear'][elements], cl = a => wingPressure(elements, a, front).gap;
  const slope = (cl(12)-cl(4))/(8*rad), ratio = span/chord*(1+1.9*plate/span);
  return span*chord*cl(angle)/(1+slope/(Math.PI*ratio));
}
export const STATIONS = 32;
const memory = new Map();
// Cp along the whole wing for the map, from the leading edge (0) to the trailing edge (1): what the underside has, what the top
// has. gap: the downforce of the whole section per chord, added up over every panel. The map scales it to the load in Wing.js.
export function wingPressure(elements, angle, front) {
  const key = [elements, angle, front].join(); if (memory.has(key)) return memory.get(key);
  const shapes = sections[elements].map(s => outline(s, angle*rad)), all = shapes.flat(), low = Math.min(...all.map(p => p[1])), from = Math.min(...all.map(p => p[0])), to = Math.max(...all.map(p => p[0]));
  const panels = panelFlow(shapes, front ? low-26 : null), below = [], above = [];
  const read = (top, c) => { // mean over what covers this place: where two elements overlap, the eye sees the lower one from below and the upper one from above
    const x = from+(to-from)*c; let best = null;
    for (const p of panels) { if ((p.n[1] > 0) !== top || Math.abs(x-p.x) > Math.abs(p.q[0]-p.p[0])/2+1e-6) continue; if (!best || (top ? p.y > best.y : p.y < best.y)) best = p; }
    return best?.cp ?? null;
  };
  for (const [list, top] of [[below, false], [above, true]]) { let was = 0; for (let i = 0; i < STATIONS; i++) { const v = read(top, (i+.5)/STATIONS); was = v ?? was; list.push(was); } }
  const gap = panels.reduce((s, p) => s+p.cp*p.n[1]*p.l, 0)/(to-from), result = { below, above, gap };
  if (memory.size > 200) memory.clear(); memory.set(key, result); return result;
}
