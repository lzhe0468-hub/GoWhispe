import * as T from 'three';

// What stands between the road of 04 and the mountains. The road climbs far above the old houses, so each side has one tall
// lead of its own: a white tent mosque (after Faisal, Islamabad), a white domed mosque (after Hazrat Sultan, Astana), a tower
// with an opening and a ring (after Kingdom Centre, Riyadh, and the Museum of the Future, Dubai) and a sail out at sea (after
// Burj Al Arab, Dubai). Millimetres. Outlines follow photographs, heights within one building follow published figures, the
// buildings are not to one scale among each other. Nothing is written on them: the strokes on the ring are not letters.
export const SITES = [
  { name: 'tent', x: -330, z: -420, clear: 150 },
  { name: 'domes', x: 470, z: -640, clear: 140 },
  { name: 'tower', x: 790, z: -30, clear: 74 },
  { name: 'ring', x: 672, z: 128, clear: 78 },
  { name: 'twist', x: 800, z: 250, clear: 50 },
  { name: 'blade', x: 690, z: -190, clear: 46 },
  { name: 'sail', x: 150, z: 850, clear: 0 },
];
export const taken = (x, z) => SITES.some(s => Math.max(Math.abs(s.x-x), Math.abs(s.z-z)) < s.clear);
const white = 0xfffdf6, pale = 0xf1ece0, gold = 0xd9a441, lamp = 0xffd58a;

// Triangles from points. Every triangle has its own corners, so that edges stay sharp, unless smooth is set.
function solidOf(tris, smooth) {
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(tris.flat(2), 3));
  if (smooth) { const n = smooth(tris.flat()); geo.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); } else geo.computeVertexNormals();
  return geo;
}
// Rings of points, one above the other.
function loft(rings, cap = true) {
  const t = [];
  for (let j = 1; j < rings.length; j++) { const a = rings[j-1], b = rings[j], n = a.length; for (let i = 0; i < n; i++) { const k = (i+1)%n; t.push([a[i], b[i], a[k]], [a[k], b[i], b[k]]); } }
  if (cap) { const e = rings.at(-1), y = e.reduce((s, p) => s.map((v, i) => v+p[i]/e.length), [0, 0, 0]); e.forEach((p, i) => t.push([p, y, e[(i+1)%e.length]])); }
  return t;
}

export function buildGulfLandmarks({ root, alert, add, box, cyl, cone, domeGeo, ball, arcade, bright }) {
  // One program for all of them. kind: 0 marble, 1 glass with floors and lit rooms, 2 steel with strokes of light.
  const mats = [];
  function skin(color, kind, options = {}) {
    const mat = new T.MeshStandardMaterial({ color, roughness: kind ? .30 : .62, metalness: kind === 2 ? .30 : 0, side: T.DoubleSide });
    const own = { kind: { value: kind }, rib: { value: options.rib ?? 0 } };
    mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, own, { alert });
      s.vertexShader = 'varying vec3 spot,out3;\n'+s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nspot=position;out3=normal;');
      s.fragmentShader = `varying vec3 spot,out3;uniform float kind,rib,alert;
        float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        `+s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 o=normalize(out3);float round=atan(o.z,o.x),side=abs(o.x)>abs(o.z)?spot.z:spot.x;
        if(kind<.5){
          float r=abs(fract(side/max(rib,.01))-.5);diffuseColor.rgb*=1.-step(.01,rib)*.30*smoothstep(.30,.42,r)*(1.-smoothstep(.2,.9,fwidth(side/max(rib,.01))));
        }else if(kind<1.5){
          // Glass: the evening sky in it, warm towards the horizon, blue above. Thin dark floor lines, a few rooms with light on.
          vec3 view=normalize(vViewPosition),back=reflect(-view,normal);float up=dot(back,(viewMatrix*vec4(0.,1.,0.,0.)).xyz),rim=pow(1.-abs(dot(view,normal)),3.);
          vec3 heaven=mix(vec3(.80,.46,.34),vec3(.10,.27,.50),smoothstep(-.60,.15,up+spot.y*.0012));
          diffuseColor.rgb=mix(diffuseColor.rgb,heaven,(.34+.4*rim)*(1.-.7*alert));
          vec2 cell=vec2(side/5.2,spot.y/5.4),f=fract(cell);float near=1.-smoothstep(.25,.9,max(fwidth(cell.x),fwidth(cell.y)));
          diffuseColor.rgb*=1.-near*(.42*step(.84,f.y)+.16*step(.93,f.x));
          float room=step(.87,h1(floor(cell)))*step(f.x,.93)*step(f.y,.84);
          totalEmissiveRadiance+=heaven*.10*(1.-.7*alert)+vec3(1.,.70,.36)*mix(.07,room*.75,near)*(1.-.45*alert);
        }else{
          // Bands that run round the ring and swing, with gaps: windows cut like strokes of a brush.
          float a=atan(spot.y,spot.x),w=sin(a*7.+spot.z*.16)*.9+sin(a*13.-spot.z*.11)*.5,line=abs(fract((spot.z+w*3.4)/10.5)-.5);
          float cut=smoothstep(.13+.10*sin(a*19.+floor((spot.z+w*3.4)/10.5)*2.),.05,line)*step(.24,h1(vec2(floor(a*9.),floor((spot.z+w*3.4)/10.5))));
          diffuseColor.rgb*=1.-.55*cut;totalEmissiveRadiance+=vec3(1.,.78,.46)*cut*(1.05-.4*alert);
        }`);
    };
    mat.customProgramCacheKey = () => 'gulf landmark'; mats.push(mat); return mat;
  }
  const marble = skin(white, 0), ribbed = skin(white, 0, { rib: 7 }), glass = skin(0x24507a, 1), clear = skin(0x4f8aa8, 1), steel = skin(0xc9ccd0, 2);
  function put(geo, mat, x, y, z, turn = 0) { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = turn; m.castShadow = m.receiveShadow = true; root.add(m); return m; }
  const at = name => SITES.find(s => s.name === name);

  { // White tent on a terrace. Eight faces fall from the top to the corners and to the raised middle of each side.
    const { x, z } = at('tent'), base = 122, h = 108, half = 88;
    for (const [w, y, high] of [[276, 0, 50], [246, 50, 38], [216, 88, 34]]) {
      box(x, y, z, w, high, w, pale); box(x, y+high-3, z, w+4, 3, w+4, white);
      for (const s of [-1, 1]) for (let i = -4; i <= 4; i++) { add(arcade, white, x+i*w/9.6, y+4, z+s*w/2, w/10, high-9, 4); add(arcade, white, x+s*w/2, y+4, z+i*w/9.6, w/10, high-9, 4, Math.PI/2); }
    }
    const top = [0, h, 0], t = [], open = [];
    for (let i = 0; i < 4; i++) {
      const r = (k, d, y) => [d*Math.cos(k*Math.PI/4), y, d*Math.sin(k*Math.PI/4)], c0 = r(2*i+1, half*1.34, 0), c1 = r(2*i+3, half*1.34, 0), mid = r(2*i+2, half*1.02, h*.50), inner = r(2*i+2, half*.80, h*.46);
      t.push([top, mid, c0], [top, c1, mid]); open.push([inner, r(2*i+1, half*1.16, 0), r(2*i+3, half*1.16, 0)]);
    }
    put(solidOf(t), ribbed, x, base, z); put(solidOf(open), clear, x, base, z);
    cyl(x, base+h-2, z, 1.2, 17, gold); add(ball, gold, x, base+h+16, z, 3, 3, 3);
    // Four pencils: a slim shaft, a collar, a long point. 90 to 40 against the tent.
    const r = (q, y) => Array.from({ length: 8 }, (_, i) => [q*Math.cos(i*Math.PI/4), y, q*Math.sin(i*Math.PI/4)]), H = h*2.2;
    const pencil = solidOf(loft([r(8.6, 0), r(7.2, H*.62), r(9.6, H*.635), r(9.6, H*.665), r(6.4, H*.68), r(5.4, H*.76), r(.3, H)]));
    for (const a of [-1, 1]) for (const b of [-1, 1]) { put(pencil, marble, x+a*97, base, z+b*97); cyl(x+a*97, base+H*.64, z+b*97, 9.9, 2.6, lamp, bright); cyl(x+a*97, base+H-1, z+b*97, .7, 12, gold); }
  }

  { // White domes: one large, eight small, a tall porch on each long side, four minarets with two balconies.
    const { x, z } = at('domes'), k = 2.9;
    const dome = (X, Y, Z, q) => { cyl(X, Y, Z, q*.93, q*.34, white); cyl(X, Y+q*.10, Z, q*.945, q*.12, lamp, bright); cyl(X, Y+q*.34, Z, q*.99, q*.07, gold); add(domeGeo, white, X, Y+q*.40, Z, q, q*1.06, q); cyl(X, Y+q*1.5, Z, q*.03, q*.30, gold); };
    box(x, 0, z, 262, 66, 222, pale); box(x, 63, z, 268, 4, 228, white);
    for (const s of [-1, 1]) { for (let i = -5; i <= 5; i++) add(arcade, white, x+i*23, 8, z+s*112, 23, 52, 5); for (let i = -4; i <= 4; i++) add(arcade, white, x+s*132, 8, z+i*23.5, 23, 52, 5, Math.PI/2); }
    box(x, 67, z, 176, 62, 128, white); box(x, 126, z, 181, 5, 133, pale); box(x, 131, z, 104, 20, 98, white);
    for (const s of [-1, 1]) {
      box(x, 67, z+s*66, 54, 80, 12, white); add(arcade, pale, x, 69, z+s*73, 46, 70, 4); box(x, 72, z+s*72.5, 20, 42, 1, lamp, bright);
      for (let i = -3; i <= 3; i++) if (Math.abs(i) > 1) for (const y of [78, 102]) box(x+i*25, y, z+s*64.6, 9, 16, 1, lamp, bright);
      for (let i = -2; i <= 2; i++) for (const y of [78, 102]) box(x+s*88.6, y, z+i*23, 1, 16, 8, lamp, bright);
      for (const q of [-1, 0, 1]) if (q) dome(x+s*68, 131, z+q*44, 17); else dome(x+s*69, 131, z, 13);
      dome(x+s*27, 131, z+56, 9); dome(x+s*27, 131, z-56, 9);
    }
    dome(x, 149, z, 41);
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      const X = x+a*112, Z = z+b*92, H = 77*k;
      box(X, 67, Z, 21, H*.17, 21, white); cyl(X, 67+H*.17, Z, 7.6, H*.34, white); cyl(X, 67+H*.51, Z, 12, 3, gold); cyl(X, 67+H*.525, Z, 11, 4, lamp, bright);
      cyl(X, 67+H*.54, Z, 6.4, H*.22, white); cyl(X, 67+H*.76, Z, 10, 3, gold); cyl(X, 67+H*.775, Z, 9, 4, lamp, bright); cyl(X, 67+H*.79, Z, 4.8, H*.09, white); add(cone, white, X, 67+H*.94, Z, 6, H*.13, 6); cyl(X, 67+H, Z, .8, 9, gold);
    }
  }

  { // Tower with the opening: an almond in plan, its roof line dips into a pointed curve, a bridge closes the top.
    const { x, z } = at('tower'), a = 50, b = 25, H = 420, gap = 27, low = H*.69, n = 48, rows = 30, t = [];
    const thick = u => b*Math.sqrt(Math.max(0, 1-(u/a)**2)), roof = u => Math.abs(u) >= gap ? H : low+(H*.955-low)*Math.abs(u/gap)**1.7;
    const cols = [...new Set([...Array(n+1).keys()].map(i => -a*Math.cos(Math.PI*i/n)).concat(-gap, gap))].sort((p, q) => p-q), faces = [];
    for (let i = 1; i < cols.length; i++) {
      const u = cols[i-1], v = cols[i], mid = (u+v)/2, top = w => Math.abs(mid) < gap ? low+(H*.955-low)*Math.min(1, Math.abs(w/gap))**1.7 : H;
      for (const s of [-1, 1]) for (let j = 0; j < rows; j++) { const p = (w, k) => [w, top(w)*k/rows, s*thick(w)]; faces.push([p(u, j), p(u, j+1), p(v, j)], [p(v, j), p(u, j+1), p(v, j+1)]); }
      t.push([[u, top(u), -thick(u)], [u, top(u), thick(u)], [v, top(v), -thick(v)]], [[v, top(v), -thick(v)], [u, top(u), thick(u)], [v, top(v), thick(v)]]);
    }
    for (const s of [-1, 1]) { const u = s*gap, d = thick(u); t.push([[u, H*.955, -d], [u, H*.955, d], [u, H, -d]], [[u, H, -d], [u, H*.955, d], [u, H, d]]); }
    const almond = pts => pts.flatMap(([u, , w]) => { const q = [u/a/a, 0, w/b/b], l = Math.hypot(...q) || 1; return q.map(v => v/l); });
    const turn = Math.PI/2-.35; put(solidOf(faces, almond), glass, x, 0, z, turn); put(solidOf(t), marble, x, 0, z, turn);
    const bridge = new T.BoxGeometry(gap*2+2, 9, 15); put(bridge, marble, x, H-5, z, turn);
    box(x, 0, z, 118, 26, 96, pale); box(x, 24, z, 122, 3, 100, lamp, bright);
  }

  { // The ring on its green hill, its opening towards the road.
    const { x, z } = at('ring'), geo = new T.TorusGeometry(50, 17.5, 28, 72), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), f = 1+.22*(1-Y/68)*.5; p.setXYZ(i, X*1.04*f, Y*1.02+(Y < 0 ? 4 : 0), p.getZ(i)*1.5*f); }
    geo.computeVertexNormals(); put(geo, steel, x, 104, z, Math.PI/2-.25);
    add(ball, 0x54804f, x, 0, z, 82, 46, 74); cyl(x, 0, z, 86, 5, pale);
  }

  { // Two slimmer neighbours: one turns as it rises, one is cut like a crystal.
    const square = (q, y, a, c = 1) => Array.from({ length: 4 }, (_, i) => [q*Math.cos(a+i*Math.PI/2)*c, y, q*Math.sin(a+i*Math.PI/2)]), { x, z } = at('twist');
    put(solidOf(loft(Array.from({ length: 41 }, (_, i) => square(29-5*i/40, i*7.1, i/40*Math.PI/2)))), clear, x, 0, z);
    const B = at('blade'), six = (q, y, lean) => Array.from({ length: 6 }, (_, i) => [q*Math.cos(i*Math.PI/3)*.8+lean, y, q*Math.sin(i*Math.PI/3)]);
    const e = six(25, 255, -3).map(([X, Y, Z]) => [X, Y+X*1.1, Z]); put(solidOf(loft([six(27, 0, 0), six(34, 120, 2), e])), glass, B.x, 0, B.z, .5);
  }

  { // The sail on its own island. Mast behind, two wings of rooms, white cloth between their front edges.
    const { x, z } = at('sail'), H = 300, wide = y => 74*(1-(y/H)**1.75)**.72+3, open = y => 37*(1-(y/H)**1.9)**.8+2, n = 36, wings = [], cloth = [];
    for (let j = 0; j < n; j++) {
      const y0 = H*j/n, y1 = H*(j+1)/n, c = (y, s) => [wide(y), y, s*open(y)], m = y => [0, y, 0];
      for (const s of [-1, 1]) wings.push([m(y0), m(y1), c(y0, s)], [c(y0, s), m(y1), c(y1, s)]);
      const f = (y, k) => { const s = -1+2*k/8; return [wide(y)+17*(1-s*s)*(1-(y/H)**2), y, s*open(y)]; };
      for (let k = 0; k < 8; k++) cloth.push([f(y0, k), f(y1, k), f(y0, k+1)], [f(y0, k+1), f(y1, k), f(y1, k+1)]);
    }
    const turn = Math.PI-.55; put(solidOf(wings), clear, x, 6, z, turn); put(solidOf(cloth), marble, x, 6, z, turn);
    // White ribs of the frame, the mast, the round deck high on the front.
    const P = (u, y, v) => [x+u*Math.cos(turn)+v*Math.sin(turn), y+6, z-u*Math.sin(turn)+v*Math.cos(turn)];
    for (const s of [-1, 1]) for (let j = 0; j < 24; j++) { const a = P(wide(H*j/24), H*j/24, s*open(H*j/24)), b = P(wide(H*(j+1)/24), H*(j+1)/24, s*open(H*(j+1)/24)), d = new T.Vector3(b[0]-a[0], b[1]-a[1], b[2]-a[2]), l = d.length(), q = new T.Mesh(rod, marble); q.position.set((a[0]+b[0])/2, (a[1]+b[1])/2, (a[2]+b[2])/2); q.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); q.scale.set(2, l, 2); root.add(q); }
    const mast = P(-4, 0, 0); cyl(mast[0], 4, mast[2], 3.2, H+14, white); cyl(mast[0], H+16, mast[2], 1.2, 46, white);
    const deck = P(wide(212)+15, 212, 0); cyl(deck[0], deck[1], deck[2], 13, 2.4, white); cyl(deck[0], deck[1]+2.5, deck[2], 11, .6, 0x4f7f62);
    const isle = P(36, 0, 0); cyl(isle[0], -6, isle[2], 84, 12, 0xd9bf98); cyl(isle[0], 5, isle[2], 80, 2, pale); cyl(isle[0], 4, isle[2], 85, 1.6, lamp, bright);
  }
  // The storm takes the colour out of them too.
  const clean = mats.map(m => m.color.clone());
  return { storm(on) { mats.forEach((m, i) => m.color.copy(clean[i]).multiplyScalar(on ? .56 : 1)); } };
}
const rod = new T.CylinderGeometry(1, 1, 1, 6);
