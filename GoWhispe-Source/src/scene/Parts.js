import * as T from 'three';

// Several shapes in one mesh. Each part has a tint: white takes the paint of the single car, the rest stays as it is.
export function assemble(parts, dent = 0) {
  const at = [], dye = [], c = new T.Color(), h = (x, y, z) => { const v = Math.sin(x*12.99+y*78.2+z*37.7)*43758.5; return v-Math.floor(v)-.5; };
  for (const [g, tint] of parts) { const f = g.index ? g.toNonIndexed() : g, p = f.attributes.position; c.set(tint); for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], q = [x, y, z].map(v => Math.round(v*2)); at.push(x+dent*h(...q), y+dent*h(q[1], q[2], q[0]), z+dent*h(q[2], q[0], q[1])); dye.push(c.r, c.g, c.b); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(at, 3)); g.setAttribute('color', new T.Float32BufferAttribute(dye, 3)); g.computeVertexNormals(); return g;
}
