import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// The working end of the command room: two robot arms that change wheels, tyres in their three colours, a tool chest,
// gas bottles, a nose cone on trestles and the marks on the floor. Metres of the set, desks are .33 high.
export function pitCrew(set, back, lit) {
  const steel = (color, roughness = .5, metalness = .45) => new T.MeshStandardMaterial({ color, roughness, metalness });
  const orange = steel(0xe8571c, .38, .15), dark = steel(0x15191e, .45, .5), alloy = steel(0x59616a, .3, .75), rubber = steel(0x0d0f12, .82, 0), red = steel(0x64170f, .42, .25), white = steel(0xb9bdc2, .5, .1), blue = steel(0x1f3f63, .4, .3);
  const band = [0xff3a2a, 0xf5c52c, 0xe9ecef].map(color => new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(.62) })), paint = new T.MeshBasicMaterial({ color: 0x6b6f74, transparent: true, opacity: .5, depthWrite: false }), warn = new T.MeshBasicMaterial({ color: 0x9c6a14, transparent: true, opacity: .55, depthWrite: false });
  const fixed = new T.Group();
  const put = (p, g, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); p.add(o); return o; };
  const box = (p, m, x, y, z, w, h, d, r = 0) => put(p, r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d), m, x, y, z);
  const pipe = (p, m, x, y, z, r, h, rx = 0, rz = 0, r2 = r) => put(p, new T.CylinderGeometry(r2, r, h, 28), m, x, y, z, rx, 0, rz);
  const hose = (p, points, r, m = rubber) => put(p, new T.TubeGeometry(new T.CatmullRomCurve3(points.map(v => new T.Vector3(...v))), 26, r, 7), m, 0, 0, 0);

  // ---- a wheel, lying or standing: slick, coloured ring, ten spokes
  const tread = new T.LatheGeometry([[.074, -.052], [.118, -.055], [.133, -.045], [.138, -.02], [.138, .02], [.133, .045], [.118, .055], [.074, .052], [.074, -.052]].map(p => new T.Vector2(...p)), 40);
  function wheel(p, x, y, z, rx, rz, kind, rim = true) {
    const g = new T.Group(); g.position.set(x, y, z); g.rotation.set(rx, 0, rz); p.add(g); put(g, tread, rubber, 0, 0, 0);
    for (const s of [-1, 1]) put(g, new T.TorusGeometry(.108, .0042, 6, 44), band[kind], 0, s*.0555, 0, Math.PI/2);
    if (rim) { put(g, new T.CylinderGeometry(.075, .075, .09, 30, 1, true), alloy, 0, 0, 0); pipe(g, alloy, 0, .03, 0, .02, .05); for (let i = 0; i < 10; i++) { const a = i*Math.PI/5, o = box(g, alloy, .046*Math.cos(a), .036, .046*Math.sin(a), .058, .012, .012); o.rotation.y = -a; } }
    return g;
  }
  // Two stacks and a rack beside them.
  for (const [x, z, n, kind] of [[-1.12, .50, 4, 0], [-.83, .40, 3, 1], [2.02, 1.02, 4, 2], [2.31, .92, 3, 0]]) for (let i = 0; i < n; i++) wheel(fixed, x+.008*Math.sin(i*5+x), .056+i*.112, back+z, 0, 0, kind);
  { const g = new T.Group(); g.position.set(.62, 0, back+.42); g.rotation.y = -.1; fixed.add(g);
    for (const s of [-1, 1]) for (const d of [-.1, .1]) box(g, alloy, s*.46, .355, d, .022, .71, .022); for (const y of [.09, .42]) { for (const d of [-.075, .075]) box(g, alloy, 0, y, d, .92, .018, .018); for (let i = 0; i < 6; i++) wheel(g, -.375+i*.15, y+.142, 0, 0, Math.PI/2, y < .2 ? 1 : i < 3 ? 0 : 2); } for (const s of [-1, 1]) for (const d of [-.1, .1]) pipe(g, rubber, s*.46, .018, d, .02, .016, Math.PI/2); }

  // ---- tool chest, bottles, jack, nose cone on trestles
  { const g = new T.Group(); g.position.set(-2.5, 0, back+1.18); g.rotation.y = .34; fixed.add(g); box(g, red, 0, .25, 0, .46, .40, .26, .012); box(g, dark, 0, .462, 0, .48, .018, .28, .006); for (let i = 0; i < 5; i++) { box(g, red, 0, .10+i*.074, .131, .43, .062, .008, .003); box(g, alloy, 0, .118+i*.074, .139, .36, .007, .008); }
    for (const s of [-1, 1]) for (const d of [-1, 1]) pipe(g, rubber, s*.19, .028, d*.1, .028, .022, 0, Math.PI/2); box(g, alloy, -.12, .482, .02, .15, .02, .06, .006); pipe(g, orange, .10, .49, .03, .02, .10, Math.PI/2); pipe(g, alloy, .10, .49, .10, .012, .06, Math.PI/2); box(g, dark, .10, .47, -.03, .026, .05, .03); }
  for (const [x, z, m] of [[2.62, .55, blue], [2.76, .60, white], [-3.42, .62, blue]]) { pipe(fixed, m, x, .30, back+z, .06, .56); put(fixed, new T.SphereGeometry(.06, 20, 12, 0, 7, 0, 1.57), m, x, .58, back+z); pipe(fixed, alloy, x, .66, back+z, .014, .06); box(fixed, alloy, x, .68, back+z, .05, .014, .02); }
  hose(fixed, [[2.62, .69, back+.55], [2.5, .5, back+.7], [2.2, .02, back+1.25], [1.5, .014, back+1.45], [.9, .014, back+1.3]], .009, orange);
  hose(fixed, [[-.55, .02, back+.98], [-1.0, .014, back+1.22], [-1.7, .014, back+1.1], [-2.35, .014, back+1.3]], .010);
  { const g = new T.Group(); g.position.set(-3.62, 0, back+1.35); g.rotation.y = .7; fixed.add(g); for (const s of [-1, 1]) { for (const d of [-1, 1]) { const l = box(g, alloy, s*.17, .13, d*.055, .018, .27, .018); l.rotation.x = -d*.36; } box(g, alloy, s*.17, .255, 0, .05, .02, .2); }
    const nose = put(g, new T.CylinderGeometry(.018, .06, .46, 20), orange, 0, .315, 0, 0, 0, Math.PI/2); nose.scale.set(.7, 1, 1); box(g, dark, .2, .285, 0, .10, .009, .52, .003); box(g, orange, .225, .30, 0, .06, .007, .52, .003); for (const d of [-1, 1]) box(g, orange, .2, .305, d*.262, .14, .07, .008, .003); }

  // ---- the box on the floor
  const flat = (m, x, z, w, d, r = 0) => { const o = put(fixed, new T.PlaneGeometry(w, d), m, x, .0035, back+z, -Math.PI/2, 0, r); o.renderOrder = -9; };
  for (const z of [1.52, 3.55]) flat(paint, .1, z, 2.9, .035); for (const x of [-1.35, 1.55]) flat(paint, x, 2.53, .035, 2.03);
  for (let i = 0; i < 13; i++) flat(warn, -1.2+i*.2, 1.40, .055, .16, -.6);

  // Everything that stands still becomes one mesh per finish.
  fixed.updateMatrixWorld(true); const batches = new Map();
  fixed.traverse(o => { if (!o.isMesh) return; const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!batches.has(o.material)) batches.set(o.material, []); batches.get(o.material).push(g); });
  for (const [m, geos] of batches) { const mesh = new T.Mesh(mergeGeometries(geos), m); if (m.transparent) mesh.renderOrder = -9; set.add(mesh); }

  // ---- robot arms: base, shoulder, elbow, wrist. Named joints, so the mirror image in the floor can be posed as well.
  function robot(name, x, z, yaw) {
    const base = new T.Group(); base.position.set(x, 0, back+z); base.rotation.y = yaw; set.add(base);
    box(base, dark, 0, .02, 0, .30, .04, .30, .01); for (const s of [-1, 1]) for (const d of [-1, 1]) pipe(base, alloy, s*.12, .044, d*.12, .012, .012); pipe(base, dark, 0, .085, 0, .105, .10, 0, 0, .092);
    const joint = (p, id, y, zz = 0) => { const g = new T.Group(); g.name = name+id; g.position.set(0, y, zz); p.add(g); return g; };
    const spin = joint(base, 'spin', .135); pipe(spin, orange, 0, .035, 0, .092, .08); box(spin, orange, 0, .10, -.015, .15, .12, .13, .03);
    const shoulder = joint(spin, 'shoulder', .15); pipe(shoulder, dark, 0, 0, 0, .062, .185, 0, Math.PI/2); box(shoulder, orange, 0, .19, 0, .082, .36, .086, .034); for (const s of [-1, 1]) box(shoulder, dark, s*.043, .19, 0, .006, .20, .04, .002);
    hose(shoulder, [[.05, .02, -.05], [.075, .16, -.075], [.06, .30, -.07], [.03, .38, -.03]], .011);
    const elbow = joint(shoulder, 'elbow', .38); pipe(elbow, dark, 0, 0, 0, .05, .15, 0, Math.PI/2); box(elbow, orange, 0, .012, .13, .068, .078, .30, .028); pipe(elbow, alloy, 0, .012, .30, .029, .10, Math.PI/2); box(elbow, lit, 0, .053, .12, .02, .003, .15);
    const wrist = joint(elbow, 'wrist', .012, .36); pipe(wrist, dark, 0, 0, 0, .033, .085, 0, Math.PI/2); const hand = joint(wrist, 'hand', 0, .05); pipe(hand, alloy, 0, 0, 0, .042, .04, Math.PI/2); for (let i = 0; i < 3; i++) { const a = i*Math.PI*2/3, f = box(hand, dark, .062*Math.cos(a), .062*Math.sin(a), .035, .016, .016, .11, .004); f.rotation.z = a; box(hand, dark, .036*Math.cos(a), .036*Math.sin(a), .012, .06, .018, .018).rotation.z = a; }
    return hand;
  }
  const first = robot('armA-', -.42, .74, .15); wheel(first, 0, 0, .085, Math.PI/2, 0, 0);
  // Stand clear of the right desk, chair and floor hose. Sweep across the front of the station.
  const second = robot('armB-', 1.51, 1.76, -1.59); pipe(second, orange, 0, 0, .06, .024, .10, Math.PI/2); pipe(second, alloy, 0, 0, .135, .016, .06, Math.PI/2);

  // Slow, with a rest at each end of the way, the way such arms wait for the next job.
  const joints = [], ids = ['spin', 'shoulder', 'elbow', 'wrist', 'hand'];
  const POSES = { 'armA-': [[-.55, .22, .10, .35, 0], [.62, .60, -.18, .10, 1.2], [.25, .05, .62, -.35, 2.4], [-.9, .42, .22, .12, .6]], 'armB-': [[.16, -.22, .19, .13, 0], [-.15, -.09, .15, -.1, 0], [.03, -.33, .12, .18, 3.1]] };
  const smooth = x => x*x*x*(x*(6*x-15)+10);
  return {
    // roots: the set and its mirror image
    mirror(roots) { for (const root of roots) for (const arm of Object.keys(POSES)) joints.push([arm, ids.map(id => root.getObjectByName(arm+id))]); },
    update(now) {
      for (const [arm, parts] of joints) {
        const list = POSES[arm], run = now/(arm === 'armA-' ? 5.2 : 6.7)+(arm === 'armA-' ? 0 : .4), i = Math.floor(run), f = smooth(Math.min(1, (run-i)/.62)), a = list[i%list.length], b = list[(i+1)%list.length], v = a.map((x, k) => x+(b[k]-x)*f);
        parts[0].rotation.y = v[0]; parts[1].rotation.x = v[1]; parts[2].rotation.x = v[2]; parts[3].rotation.x = v[3]; parts[4].rotation.z = v[4];
      }
    },
  };
}
