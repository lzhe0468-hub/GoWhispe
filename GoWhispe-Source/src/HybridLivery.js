import * as T from 'three';

// Factory livery of H: white, one flat teal field cut on a slant across the tail, a gold hairline in front of it and
// a small number. One gesang flower lies across the cut in counterchange: white where it falls on teal, teal
// where it falls on white. From there the teal breaks up into loose petals that drift forward over the engine cover
// and give way to a halftone of tiny petals and dots, bent and torn by the wind, that fades out along the nose.
const LEAN = 28*Math.PI/180; // same lean as the pod emblems in Finish.js, so the cut runs over the edge of the pod
const FLOWER = { z: -1.22, y: -.80, r: 1.62 };   // centred on the cut, low, so that half of it opens above the edge of the pod
const TEXT = { front: 1.72, w: 1.0, y: -.36, h: .30 };
const rgb = hex => `vec3(${new T.Color(hex).toArray().map(v => v.toFixed(4)).join()})`;
const f = v => v.toFixed(4);
const STREAM = { z: -11, v: -2.2, w: 22.5, h: 6, px: 180 }; // sheet for one flank, seen from 45 degrees above; both sides use it
export const gold = '#c8a45c';

let label;
function lettering() {
  if (label) return label;
  const canvas = document.createElement('canvas'); canvas.width = 400; canvas.height = 120;
  const c = canvas.getContext('2d');
  c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.letterSpacing = '10px';
  c.font = '600 96px "Segoe UI",Arial,sans-serif'; c.fillText('H–03', 24, 62);
  label = new T.CanvasTexture(canvas); label.anisotropy = 8;
  return label;
}

// One notched petal, base at the origin, tip at +y.
function petalPath(c, l, w, bend, random) {
  c.beginPath(); c.moveTo(-w*.10, l*.12);
  c.bezierCurveTo(-w*.50, l*.34, -w*1.10+bend, l*.62, -w*.92+bend, l*.86);
  // The tip: three shallow teeth, uneven.
  const y = [.945+random()*.02, .905+random()*.02, .985, .925+random()*.02, .955+random()*.02].map(v => v*l);
  c.quadraticCurveTo(-w*.80+bend, l*.93, -w*.58+bend, y[0]); c.quadraticCurveTo(-w*.42+bend, y[0]+l*.004, -w*.30+bend, y[1]);
  c.quadraticCurveTo(-w*.12+bend, y[2]+l*.012, w*.08+bend, y[2]); c.quadraticCurveTo(w*.24+bend, y[2]-l*.004, w*.34+bend, y[3]);
  c.quadraticCurveTo(w*.50+bend, y[4]+l*.010, w*.66+bend, y[4]); c.quadraticCurveTo(w*.88+bend, l*.92, w*.95+bend, l*.84);
  c.bezierCurveTo(w*1.06+bend, l*.60, w*.50, l*.34, w*.10, l*.12); c.closePath();
}

let bloom;
// A flat cut of the flower, like a block print: notched petals, none quite alike, a few fine veins, a ring of stamens.
function flower() {
  if (bloom) return bloom;
  const size = 1024, canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
  const c = canvas.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, size, size);
  let seed = 29; const random = () => ((seed = Math.imul(seed, 1664525)+1013904223 >>> 0)/4294967296);
  c.translate(size/2, size/2); c.rotate(-.32); c.scale(1, .90); c.rotate(.16);
  const R = size*.485, order = [0, 3, 6, 1, 4, 7, 2, 5];
  for (const i of order) {
    const a = i*Math.PI/4+(random()-.5)*.10, l = R*(.90+random()*.10), w = l*(.292+random()*.040), bend = (random()-.5)*.10*l;
    c.save(); c.rotate(a);
    petalPath(c, l, w, bend, random);
    c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = R*.022; c.lineJoin = 'round'; c.stroke(); c.fill();
    c.lineCap = 'round';
    for (const [k, from, to] of [[-.52, .40, .70+random()*.08], [-.18, .30, .80+random()*.06], [.16, .32, .76+random()*.08], [.50, .42, .68+random()*.08]]) {
      c.lineWidth = R*.0095; c.beginPath(); c.moveTo(w*k*.45, l*from); c.quadraticCurveTo(w*k*.95+bend*.4, l*(from+to)/2, w*k+bend, l*to); c.stroke();
    }
    c.restore();
  }
  c.fillStyle = '#000'; c.beginPath(); c.arc(0, 0, R*.185, 0, 7); c.fill(); c.fillStyle = '#fff';
  for (let i = 0; i < 46; i++) { const a = i*2.39996, d = R*.150*Math.sqrt((i+.5)/46); c.beginPath(); c.arc(d*Math.cos(a), d*Math.sin(a), R*(.0085+.0035*(i/46)), 0, 7); c.fill(); }
  bloom = new T.CanvasTexture(canvas); bloom.anisotropy = 8;
  return bloom;
}

let sheet;
// Loose petals. Red: petal, blue: its folded, lighter half, green: gold.
function stream() {
  if (sheet) return sheet;
  const canvas = document.createElement('canvas'); canvas.width = STREAM.w*STREAM.px; canvas.height = STREAM.h*STREAM.px;
  const c = canvas.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, canvas.width, canvas.height);
  c.setTransform(STREAM.px, 0, 0, -STREAM.px, -STREAM.z*STREAM.px, (STREAM.v+STREAM.h)*STREAM.px);
  let seed = 7; const random = () => ((seed = Math.imul(seed, 1664525)+1013904223 >>> 0)/4294967296);
  const mix = (a, b, k) => a+(b-a)*Math.min(1, Math.max(0, k)), wide = () => random()+random()+random()-1.5;
  // Lines the petals follow, tail to nose: over the fin and past the cockpit to the nose, and over the pod to join it.
  const lines = [
    [[-8.8, 2.0], [-6.4, 2.45], [-4.0, 2.25], [-1.8, 1.42], [.6, 1.0], [3.4, 1.02], [6.5, .84], [10.8, .60]],
    [[-8.6, -.10], [-6.2, -.35], [-4.0, -.95], [-1.6, -.25], [.6, .15], [2.4, .42], [4.4, .52], [8.0, .50]],
  ].map(points => new T.CatmullRomCurve3(points.map(([z, v]) => new T.Vector3(z, v, 0))));
  const placed = [];
  for (const line of lines) {
    for (let i = 0; i < 420; i++) {
      const u = i < 160 ? random()*.42 : random(), at = line.getPoint(u), to = line.getTangent(u), k = (at.x+9)/19.8, off = wide()*mix(1.25, .42, k*1.3);
      const z = at.x-to.y*off, v = at.y+to.x*off, l = mix(1.42, .16, k*1.35)*(.55+.50*random());
      if (z > .2 || Math.hypot((z+1.2)/1.7, (v+1.35)/1.2) < 1 || z > .3 && z < 2.1 && v > -1.75 && v < -.5) continue; // the flower and the number
      if (placed.some(p => Math.hypot(p.z-z, (p.v-v)*1.6) < (p.l+l)*mix(.52, 1.25, k*1.5))) continue;
      placed.push({ z, v, l, a: Math.atan2(to.y, to.x)+wide()*mix(.36, .62, k) });
    }
  }
  placed.sort((a, b) => b.l-a.l);
  c.lineJoin = c.lineCap = 'round';
  for (const { z, v, l, a } of placed) {
    const gilt = random();
    c.save(); c.translate(z, v); c.rotate(a-Math.PI/2); c.scale(.42+.48*random(), 1); c.translate(0, -l*.55);
    const w = l*.34, bend = (random()-.5)*.75*l;
    petalPath(c, l, w, bend, random);
    c.lineWidth = .045; c.strokeStyle = '#000'; c.stroke();
    c.fillStyle = gilt < .16 ? '#0f0' : '#f00'; c.fill(); c.clip();
    if (random() < .5) { // folded along the middle
      const side = random() < .5 ? -1 : 1;
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(bend*.3, l*.5, bend, l*1.1); c.lineTo(side*l*2, l*1.1); c.lineTo(side*l*2, 0); c.closePath();
      c.fillStyle = gilt < .16 ? '#0f8' : '#f0f'; c.fill();
    }
    c.lineWidth = Math.max(.016, l*.019); c.strokeStyle = gilt > .16 && gilt < .62 ? '#0f0' : '#000';
    for (const [m, to] of [[-.50, .66], [0, .84], [.50, .70]]) {
      c.beginPath(); c.moveTo(w*m*.3, l*.20); c.quadraticCurveTo(w*m*.95+bend*.35, l*.5, w*m+bend, l*(to+.06*random())); c.stroke();
    }
    c.restore();
  }
  // The wake: rows of small marks, as in a halftone, but the rows wander. Size falls smoothly toward the nose and the edges.
  // Large marks are petals, small ones dots; teal turns to gold on the way.
  const mark = (z, v, size, angle, gild, petal) => {
    const tone = Math.round(255*Math.min(1, .62+.45*size));
    c.fillStyle = gild ? `rgb(0,${tone},0)` : `rgb(${tone},0,${random() < .28 ? tone : 0})`;
    c.save(); c.translate(z, v); c.rotate(angle);
    c.beginPath();
    if (petal) {
      const l = .235*size, w = l*(.15+.12*random());
      c.moveTo(-l*.5, 0); c.bezierCurveTo(-l*.15, w*.9, l*.25, w*1.25, l*.46, w*.62); c.lineTo(l*.38, w*.08); c.lineTo(l*.5, -w*.40);
      c.bezierCurveTo(l*.28, -w*1.2, -l*.15, -w*.8, -l*.5, 0);
    } else c.arc(0, 0, .034*size, 0, 7);
    c.fill(); c.restore();
  };
  const taken = [];
  const track = (points, z) => { let i = 1; while (i < points.length-1 && points[i][0] < z) i++; const [a, b] = [points[i-1], points[i]], k = Math.min(1, Math.max(0, (z-a[0])/(b[0]-a[0]))); return a[1]+(b[1]-a[1])*k*k*(3-2*k); };
  const row = (z, j) => track([[-1, 1.25], [1.5, 1.02], [4, .92], [7, .70], [10.6, .55]], z)+j*.118*track([[-1, .75], [2.5, 1.2], [6, .95], [10.6, .5]], z)
    +.13*(Math.sin(z*1.05+j*.34)+.55*Math.sin(z*2.3-j*.52+1.7))*track([[-1, .4], [3, 1], [10.6, .55]], z);
  for (let j = -7; j <= 7; j++) {
    for (let z = -1+random()*.2; z < 10.6; z += .125*(.75+.5*random())) {
      // Gusts: long slanted bands, dense and large in the middle, bare in between.
      const k = (z+1)/11.6, gust = .5+.5*Math.sin(z*1.9-j*.62+1.3*Math.sin(z*.8+j*.25));
      const size = track([[-1, .45], [1, 1.12], [3, .98], [6, .55], [10.6, .20]], z)*Math.min(1, 1.5*(1-Math.abs(j)/7.8))*(.42+.62*gust);
      if (size < .15 || random() > .30+.75*gust-.25*k) continue;
      const v = row(z, j)+(random()-.5)*.06, petal = random() < .78-.55*k, reach = petal ? .088*size+.018 : .034*size+.018;
      if (taken.some(p => Math.hypot(p[0]-z, (p[1]-v)*1.25) < p[2]+reach)) continue;
      taken.push([z, v, reach]);
      mark(z, v, size, Math.atan2(row(z+.05, j)-row(z-.05, j), .1)+(random()+random()-1)*.62, random() < .05+1.05*Math.pow(k, 1.5), petal);
    }
  }
  for (let i = 0; i < 40; i++) { // torn off the edges
    const z = .5+8*random(), j = (random() < .5 ? -1 : 1)*(7.4+3*random()*random());
    mark(z, row(z, j), .30+.38*random(), random()*6.3, random() < z/10, random() < .6);
  }
  sheet = new T.CanvasTexture(canvas); sheet.anisotropy = 8;
  return sheet;
}

// Shader lines that lay the stream over whatever is there.
const drift = (where, plain, fold, gilt) => `
      vec2 d=vec2((q.z-(${f(STREAM.z)}))/${f(STREAM.w)},((q.y-abs(q.x))*.70711-(${f(STREAM.v)}))/${f(STREAM.h)});
      vec3 loose=q.w>.12&&d.y>0.&&d.y<1.&&(${where})?texture2D(stream,d).rgb:vec3(0.);
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(${plain},${fold},loose.b),loose.r);
      gilt=loose.g;diffuseColor.rgb=mix(diffuseColor.rgb,mix(${rgb(gilt)},${rgb('#efdcae')},loose.b),gilt);`;
const gilding = 'metalnessFactor=mix(metalnessFactor,.35,gilt);roughnessFactor=mix(roughnessFactor,.28,gilt);';

// Returns shader lines for a material of H, or a plain colour for the metal accents. q is the point on the car.
export function hybridLivery(material) {
  if (material === 'HV Copper') return { tint: gold };
  if (material === 'Forged Carbon') return { // engine cover, fin and the dark stripe on the nose
    maps: { stream: stream() }, metal: gilding,
    code: `float gilt=0.;{${drift('abs(q.x)<2.6&&q.z<-2.&&q.y>2.2&&q.z>-8.4||abs(q.x)<1.2&&q.z>3.4&&q.y>1.&&q.y<3.64-q.z*.24', rgb('#2f978d'), rgb('#7cc7bd'), '#d2a750')}}`,
  };
  if (material !== 'Titanium Mist') return null;
  return {
    maps: { letters: lettering(), bloom: flower(), stream: stream() }, metal: gilding,
    code: `float gilt=0.;{float t=q.y*${f(Math.cos(LEAN))}-abs(q.x)*${f(Math.sin(LEAN))},s=q.z+t*.95,a=max(fwidth(s),.004);
      float field=1.-smoothstep(-a,a,s+1.55),line=smoothstep(-a,a,s+1.36)-smoothstep(-a,a,s+1.29);
      float tip=smoothstep(-a,a,q.z-10.15),ring=smoothstep(-a,a,q.z-9.99)-smoothstep(-a,a,q.z-10.05);
      vec2 b=vec2((q.z-(${f(FLOWER.z)}))/${f(FLOWER.r*2)}+.5,(t-(${f(FLOWER.y)}))/${f(FLOWER.r*2)}+.5);
      float petal=b.x>0.&&b.x<1.&&b.y>0.&&b.y<1.&&abs(q.x)>2.?texture2D(bloom,b).r*smoothstep(.10,.22,q.w):0.;
      field=mix(field,1.-field,petal);line*=(1.-petal)*step(.1,q.w);
      diffuseColor.rgb=mix(diffuseColor.rgb,${rgb('#0f6a66')},max(field,tip));
      diffuseColor.rgb=mix(diffuseColor.rgb,${rgb(gold)},max(line,ring));
      ${drift('petal<.5', `mix(${rgb('#0f6a66')},vec3(.92,.94,.93),field)`, `mix(${rgb('#5aa79e')},${rgb('#a9d3cb')},field)`, '#e0ab35')}
      vec2 e=vec2((q.x>0.?${f(TEXT.front)}-q.z:q.z-(${f(TEXT.front-TEXT.w)}))/${f(TEXT.w)},(t-(${f(TEXT.y)}))/${f(TEXT.h)});
      if(e.x>0.&&e.x<1.&&e.y>0.&&e.y<1.&&q.w>.05)diffuseColor.rgb=mix(diffuseColor.rgb,${rgb('#24504e')},texture2D(letters,e).a);}`,
  };
}
