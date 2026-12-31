import * as T from 'three';

// Statues for the monuments. A body is blended out of tapered limbs, like clay, and then cut into a smooth mesh
// (surface nets). Measures are metres of the real statue, feet at y = 0, looking towards +z.
const mix = (a, b, t) => a+(b-a)*t, clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// parts: [x1,y1,z1,r1, x2,y2,z2,r2, blend]. Each one melts into what is there already.
function clay(parts, folds) {
  return (x, y, z) => {
    let d = 1e3;
    for (const [ax, ay, az, ar, bx, by, bz, br, k = 1] of parts) {
      const ux = bx-ax, uy = by-ay, uz = bz-az, t = clamp(((x-ax)*ux+(y-ay)*uy+(z-az)*uz)/(ux*ux+uy*uy+uz*uz+1e-9), 0, 1);
      const e = Math.hypot(x-ax-ux*t, y-ay-uy*t, z-az-uz*t)-mix(ar, br, t), h = clamp(.5+.5*(d-e)/k, 0, 1);
      d = mix(d, e, h)-k*h*(1-h);
    }
    return folds ? d+folds(x, y, z) : d;
  };
}

function cut(field, [x0, y0, z0], [x1, y1, z1], step) {
  const nx = Math.ceil((x1-x0)/step)+1, ny = Math.ceil((y1-y0)/step)+1, nz = Math.ceil((z1-z0)/step)+1, v = new Float32Array(nx*ny*nz);
  const at = (i, j, k) => i+nx*(j+ny*k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx;) {
    const d = field(x0+i*step, y0+j*step, z0+k*step); // far from the surface the next few points need no work
    for (let n = Math.max(1, Math.floor((Math.abs(d)-1.5*step-.6*step)/step)); n > 0 && i < nx; n--, i++) v[at(i, j, k)] = d;
  }
  const id = new Int32Array(v.length).fill(-1), pos = [], normal = [], index = [];
  const edges = []; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) edges.push([a, a|b]);
  for (let k = 0; k < nz-1; k++) for (let j = 0; j < ny-1; j++) for (let i = 0; i < nx-1; i++) {
    const c = q => v[at(i+(q & 1), j+(q >> 1 & 1), k+(q >> 2))]; let n = 0, X = 0, Y = 0, Z = 0;
    for (const [a, b] of edges) { const p = c(a), q = c(b); if (p < 0 === q < 0) continue; const t = p/(p-q); n++;
      X += mix(a & 1, b & 1, t); Y += mix(a >> 1 & 1, b >> 1 & 1, t); Z += mix(a >> 2, b >> 2, t); }
    if (!n) continue;
    id[at(i, j, k)] = pos.length/3; const x = x0+(i+X/n)*step, y = y0+(j+Y/n)*step, z = z0+(k+Z/n)*step, e = step*.6; pos.push(x, y, z);
    const g = [field(x+e, y, z)-field(x-e, y, z), field(x, y+e, z)-field(x, y-e, z), field(x, y, z+e)-field(x, y, z-e)], l = Math.hypot(...g) || 1; normal.push(g[0]/l, g[1]/l, g[2]/l);
  }
  // One square for every grid edge that goes through the surface.
  for (let k = 1; k < nz-1; k++) for (let j = 1; j < ny-1; j++) for (let i = 1; i < nx-1; i++) {
    const here = v[at(i, j, k)] < 0;
    for (const [n, a, b] of [[at(i+1, j, k), [0, 1, 0], [0, 0, 1]], [at(i, j+1, k), [0, 0, 1], [1, 0, 0]], [at(i, j, k+1), [1, 0, 0], [0, 1, 0]]]) {
      if (v[n] < 0 === here) continue;
      const q = (s, t) => id[at(i-s*a[0]-t*b[0], j-s*a[1]-t*b[1], k-s*a[2]-t*b[2])], p = [q(0, 0), q(1, 0), q(1, 1), q(0, 1)];
      if (p.some(w => w < 0)) continue;
      index.push(...(here ? [p[0], p[1], p[2], p[0], p[2], p[3]] : [p[0], p[2], p[1], p[0], p[3], p[2]]));
    }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3)); g.setIndex(index); return g;
}

// A few flat-sided things that would melt in clay: blades and tools.
function join(...list) {
  const pos = [], normal = [], index = [];
  for (const g of list) { const base = pos.length/3, p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); normal.push(n.getX(i), n.getY(i), n.getZ(i)); }
    if (g.index) for (const i of g.index.array) index.push(base+i); else for (let i = 0; i < p.count; i++) index.push(base+i); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3)); g.setIndex(index); return g;
}
const Y = new T.Vector3(0, 1, 0);
function blade(from, to, wide, thick, end = .3) {
  const a = new T.Vector3(...from), b = new T.Vector3(...to), g = new T.CylinderGeometry(wide*end, wide, a.distanceTo(b), 4).scale(1, 1, thick/wide);
  return g.applyQuaternion(new T.Quaternion().setFromUnitVectors(Y, b.clone().sub(a).normalize())).translate((a.x+b.x)/2, (a.y+b.y)/2, (a.z+b.z)/2);
}

// Steel plates instead of clay: every face flat.
const plates = g => { const f = g.toNonIndexed(); f.computeVertexNormals(); return f; };

// The Motherland of Volgograd: a long step, the sword up, the other arm calling behind her, the shawl in the wind.
function motherland() {
  const body = clay([
    [0, 26, 0, 4.7, -7.4, 1.4, -8, 3.6, 2.2], [0, 26, 0, 4.7, 6.6, 1.4, 7.6, 3.2, 2.2],                                   // a leg far back, a leg far ahead
    [-1, 21, -2.4, 4.2, -2.4, 3.4, -13.5, 2.4, 3], [2.4, 21, -1.4, 4.2, 9.6, 5, -10.5, 2, 3], [4, 17, -3, 3.4, 15.4, 9.4, -14, .9, 2.4],   // the dress, blown back in three waves
    [-3.6, 15, 1.4, 2.6, -8.8, 3, 1.4, 1.9, 2.2], [1.4, 16, 3.4, 3, 1.8, 3, 3.4, 2.2, 2.4],
    [0, 26, 0, 4.2, .5, 32, .9, 3.6, 2], [.5, 32, .9, 3.6, .9, 37, 1.5, 4.5, 1.6], [-5, 39.7, 1.2, 2.3, 5.8, 39.2, .2, 2.3, 2], [-1.7, 36.2, 4.3, 1.9, 2.9, 36, 4.1, 1.9, 1],
    [.6, 40, 1.4, 1.7, 1.2, 44.6, 2.1, 1.45, 1], [1.7, 47.4, 3, 2.3, 1.9, 45.7, 3.6, 1.7, .5], [1.2, 48.6, 1.4, 2.7, -.4, 47.6, -1.6, 2, .7], [-.4, 47.6, -1.6, 1.8, -2, 44.4, -4.6, .9, .8],   // neck, head turned to her side, hair
    [-6, 40.2, 1.2, 2.2, -10.8, 48.6, .4, 1.75, 1.2], [-10.8, 48.6, .4, 1.75, -9, 57.6, -.4, 1.35, .8], [-9, 57.8, -.4, 1.6, -8.6, 60.2, -.5, 1.45, .5],
    [6.6, 39.6, 0, 2.2, 14.6, 41.8, -2.4, 1.7, 1.2], [14.6, 41.8, -2.4, 1.7, 22.4, 40.6, -6, 1.15, .8], [22.4, 40.6, -6, 1.2, 25.4, 42.6, -7.2, .5, .5], [22.4, 40.6, -6, 1, 26, 40.4, -7.6, .45, .5],
    [3, 39.6, -2, 1.9, 9, 37.4, -9, 1.5, 1.4], [9, 37.4, -9, 1.5, 17, 33.4, -15.6, .7, 1.2], [-1, 38.6, -2.4, 1.8, 3, 31, -11.4, 1.2, 1.4], [3, 31, -11.4, 1.2, 9, 25, -17.4, .5, 1],   // the shawl
  ], (x, y, z) => .85*(.5-Math.abs(Math.sin(Math.atan2(z+3, x-1)*5.5+y*.13)))*clamp((30-y)/9, 0, 1)*clamp(y/2+1, 0, 1)+.30*Math.sin(x*1.5+y*1.25-z*.4)*clamp((y-27)/4, 0, 1)*clamp((39-y)/3, 0, 1));
  return join(cut(body, [-14, -1.6, -20], [28, 63, 13], .72), blade([-8.6, 60, -.5], [-6.4, 86, -3.6], 1.35, .45), blade([-11.6, 61.6, -.5], [-5.6, 62.1, -.9], .55, .55, 1));
}

// Gagarin on his jet of steel: straight, arms a little away from the body, about to leave.
function gagarin() {
  const body = clay([
    [-.9, 6.5, 0, 1, -.62, .5, 0, .62, .5], [.9, 6.5, 0, 1, .62, .5, 0, .62, .5], [-.7, .3, .5, .55, .7, .3, .5, .55, .3],
    [0, 6.6, 0, 1.35, 0, 9.4, .15, 1.75, .8], [-1.7, 10, .05, .85, 1.7, 10, .05, .85, .8],
    [-2.1, 10, 0, .75, -3.2, 7.8, -.35, .6, .5], [-3.2, 7.8, -.35, .6, -3.9, 5.8, -.1, .46, .3], [-3.9, 5.8, -.1, .46, -4.1, 5, 0, .4, .2],
    [2.1, 10, 0, .75, 3.2, 7.8, -.35, .6, .5], [3.2, 7.8, -.35, .6, 3.9, 5.8, -.1, .46, .3], [3.9, 5.8, -.1, .46, 4.1, 5, 0, .4, .2],
    [-.55, 11, .1, .62, .55, 11, .1, .62, .3], [0, 11.6, .15, .5, 0, 12.5, .2, .82, .25],
  ]);
  return plates(cut(body, [-5.2, -.5, -2.6], [5.2, 13.8, 2.6], .42));
}

// Worker and Kolkhoz Woman: both stride towards +x with one arm up, tools together at the top.
function workers() {
  const body = clay([
    [0, 9.6, 1.7, 1.9, 4.1, 6.8, 1.9, 1.45, 1], [4.1, 6.8, 1.9, 1.35, 5.2, .7, 1.9, .85, .8], [5.2, .5, 1.9, .7, 6.8, .4, 1.9, .55, .4], [0, 9.6, 1.7, 1.9, -3.2, 5.2, 1.7, 1.3, 1], [-3.2, 5.2, 1.7, 1.3, -7.4, .9, 1.7, .8, .8],
    [0, 9.8, 1.7, 1.8, 1.8, 15, 1.7, 2.15, 1], [2, 16.2, 1.6, 1, 2.8, 18.4, 1.5, 1.35, .6], [2, 15.6, .6, 1, 3.6, 19, .3, .85, .8], [3.6, 19, .3, .85, 4.6, 22.4, .1, .68, .5],
    [1.5, 15.4, 3.2, 1, -1.6, 13.9, 4, .85, .8], [-1.6, 13.9, 4, .85, -4.8, 13.2, 3.9, .62, .5],
    [-.2, 9.6, -1.8, 1.9, 3.7, 4.6, -1.8, 1.9, 1.2], [3.7, 4.4, -1.8, 1.2, 4.6, .6, -1.8, .75, .8], [-.2, 9.6, -1.8, 2, -4.6, 3.6, -1.8, 1.8, 1.4], [-4.6, 3.6, -1.8, 1, -7, .8, -1.8, .7, .8], [-.6, 7, -1.8, 2, -6.6, 5.4, -2, .9, 1.4],
    [-.1, 9.8, -1.8, 1.6, 1.5, 14.6, -1.8, 1.8, 1], [1.8, 15.8, -1.7, .9, 2.6, 17.8, -1.6, 1.25, .6], [2, 18.2, -1.6, 1.1, .6, 17.6, -1.8, .8, .4], [1.8, 15.1, -.8, .9, 3.4, 18.8, -.6, .75, .8], [3.4, 18.8, -.6, .75, 4.5, 22, -.4, .6, .5],
    [1.2, 14.9, -3.2, .9, -1.8, 13.4, -4, .75, .8], [-1.8, 13.4, -4, .75, -5, 12.8, -3.9, .55, .5], [0, 14.2, -1, 1, -5, 15.2, -1, .8, 1.2], [-5, 15.2, -1, .8, -9.6, 14.2, -.6, .4, 1],
  ], (x, y, z) => .16*Math.sin(x*2.2-y*1.2)*clamp((9-y)/3, 0, 1)*(z < 0 ? 1 : .3));
  const sickle = new T.TorusGeometry(2.1, .26, 6, 18, 4.1).rotateZ(-.6).translate(5.8, 25.2, -.5);
  return join(plates(cut(body, [-10.6, -.6, -5.4], [8, 23.6, 5.4], .92)), blade([4.5, 21.6, .2], [5.6, 25.4, .3], .32, .32, 1), blade([4, 25.9, .3], [7.2, 25, .3], .75, .75, 1), sickle);
}

// Plain arrays, so that a worker can hand them over.
const plain = make => () => { const g = make(), a = g.attributes; return { position: new Float32Array(a.position.array), normal: new Float32Array(a.normal.array), index: g.index ? new Uint32Array(g.index.array) : null }; };
export const statues = { motherland: plain(motherland), gagarin: plain(gagarin), workers: plain(workers) };
