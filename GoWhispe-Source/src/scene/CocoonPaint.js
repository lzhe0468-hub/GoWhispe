import * as THREE from 'three';
import { paints, drawPaint } from './CocoonArt.js';
import PaintWorker from './cocoon.worker.js?worker&inline';

// Puts the paint and the race number of T on its shell. The drawings themselves are in CocoonArt.js.
// ---- race numbers ----
// Five hands, drawn here so that they look the same on every computer. Skeletons on a 4 x 6 field, y down.
const bones = {
  0: [[[1, 0], [3, 0], [4, 1], [4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0]]], 1: [[[.8, 1.2], [2.2, 0], [2.2, 6]]],
  2: [[[0, 1], [1, 0], [3, 0], [4, 1], [4, 2.2], [0, 6], [4, 6]]], 3: [[[0, 0], [4, 0], [2, 2.6], [3, 2.6], [4, 3.6], [4, 5], [3, 6], [1, 6], [0, 5]]],
  4: [[[3, 6], [3, 0], [0, 4.2], [4, 4.2]]], 5: [[[4, 0], [.4, 0], [.2, 2.6], [3, 2.6], [4, 3.6], [4, 5], [3, 6], [1, 6], [0, 5]]],
  6: [[[3.6, 0], [1.6, 0], [0, 2.2], [0, 5], [1, 6], [3, 6], [4, 5], [4, 3.6], [3, 2.7], [0, 2.7]]], 7: [[[0, 0], [4, 0], [1.4, 6]]],
  8: [[[1, 0], [3, 0], [4, 1], [4, 1.9], [3, 2.8], [1, 2.8], [0, 1.9], [0, 1], [1, 0]], [[1, 2.8], [0, 3.8], [0, 5], [1, 6], [3, 6], [4, 5], [4, 3.8], [3, 2.8]]],
  9: [[[.4, 6], [2.4, 6], [4, 3.8], [4, 1], [3, 0], [1, 0], [0, 1], [0, 2.4], [1, 3.3], [4, 3.3]]],
};
const dots = ['01110 10001 10011 10101 11001 10001 01110', '00100 01100 00100 00100 00100 00100 01110', '01110 10001 00001 00110 01000 10000 11111', '11110 00001 00001 01110 00001 00001 11110',
  '00010 00110 01010 10010 11111 00010 00010', '11111 10000 11110 00001 00001 10001 01110', '00110 01000 10000 11110 10001 10001 01110', '11111 00001 00010 00100 01000 01000 01000',
  '01110 10001 10001 01110 10001 10001 01110', '01110 10001 10001 01111 00001 00010 01100'];
// Continuous curves for the round face, in a 40 by 60 design space.
const roundDigits = [
  'M20 0 C-7 0 -7 60 20 60 S47 0 20 0Z',
  'M7 12 L22 0 V60',
  'M0 15 C3 -8 40 -4 40 14 C40 26 30 32 0 60 H40',
  'M2 9 C15 -8 39 0 37 14 Q36 28 17 28 C47 25 48 60 21 60 Q8 60 0 50',
  'M31 60 V0 L0 41 H41',
  'M37 0 H5 L2 28 C17 16 40 21 40 40 C40 61 14 67 0 51',
  'M34 2 C14 -7 0 12 0 36 C0 68 40 67 40 41 C40 18 6 18 1 36',
  'M0 0 H40 Q15 32 11 60',
  'M20 28 C-5 28 -5 0 20 0 S45 28 20 28 C-7 28 -7 60 20 60 S47 28 20 28Z',
  'M6 58 C26 67 40 48 40 24 C40 -8 0 -7 0 19 C0 42 34 42 39 24'
];
// Blackletter numerals. Broad vertical strokes, diamond terminals and cut counters.
const gothicDigits = [
  'M-1 12 L22 -3 42 7 42 48 18 63 -1 53Z M12 7 L12 46 28 55 29 53 29 14 14 5Z',
  'M0 10 L17 -3 28 5 38 0 39 4 27 12 27 49 34 54 40 50 42 53 27 63 14 56 3 61 1 58 14 49 14 12 9 8 2 13Z',
  'M-2 12 L14 -3 33 2 41 -2 39 22 8 47 Q18 43 33 50 L43 43 37 61 Q20 55 12 57 L-2 64 1 48 26 24 26 12 9 7 1 16Z',
  'M-2 12 L13 -3 31 2 42 -2 38 20 25 28 42 35 41 47 18 63 -2 55 6 45 24 55 28 51 28 38 10 31 27 19 27 12 9 7 1 16Z',
  'M39 -3 L37 35 45 31 42 43 37 44 37 53 42 56 29 64 19 57 24 52 24 44 -3 44 0 33 29 1Z M24 14 L6 35 24 35Z',
  'M0 4 L12 -3 Q26 3 43 -2 L35 11 7 9 6 25 20 18 41 27 41 47 18 63 -2 55 6 45 24 55 28 51 28 34 15 28 0 33Z',
  'M41 3 L14 13 12 29 26 19 42 27 42 48 19 63 -1 53 -1 18 22 2 36 -3Z M12 34 L12 46 27 55 29 53 29 33 20 28Z',
  'M-3 17 L3 -2 Q20 4 32 1 L43 -3 40 11 24 37 24 51 30 55 16 64 5 56 12 49 13 38 35 12 12 9 5 12 1 19Z',
  'M0 10 L22 -3 41 6 41 19 28 28 42 35 42 48 18 63 -2 53 -2 40 12 31 0 24Z M12 6 L12 18 23 26 29 21 29 13 15 5Z M16 33 L11 38 11 47 26 56 29 53 29 41Z',
  'M-1 12 L22 -3 42 7 42 42 19 59 4 63 -1 57 27 47 29 31 15 41 -1 33Z M12 7 L12 27 21 32 29 26 29 14 14 5Z'
];
export const numberFonts = ['Sprint', 'Round', 'Thread', 'Pixel', 'Gothic'];
export function drawNumber(c, text, font, ink, w, h) {
  c.clearRect(0, 0, w, h); c.fillStyle = c.strokeStyle = ink;
  const u = h*.72/6, gap = u*1.5, wide = text.length*4*u+(text.length-1)*gap;
  c.save(); c.translate((w-wide)/2, h*.14);
  if (font === 0) c.transform(1, 0, -.20, 1, u*.6, 0);
  [...text].forEach((d, i) => {
    c.save(); c.translate(i*(4*u+gap), 0);
    if (font === 4 || font === 1) {
      c.scale(u/10,u/10);
      if (font === 4) c.fill(new Path2D(gothicDigits[d]),'evenodd');
      else {
        c.lineJoin=c.lineCap='round'; c.lineWidth=10;
        c.stroke(new Path2D(roundDigits[d]));
      }
    } else if (font === 3) dots[d].split(' ').forEach((row, y) => [...row].forEach((on, x) => { if (+on) c.fillRect(x*.82*u, y*.87*u, .72*u, .77*u); }));
    else {
      const trace = () => { for (const line of bones[d]) { c.beginPath(); line.forEach(([x, y], k) => c[k ? 'lineTo' : 'moveTo'](x*u, y*u)); c.stroke(); } };
      c.lineCap = 'butt'; c.lineJoin = font === 0 ? 'miter' : 'round'; c.miterLimit = 3;
      if (font === 0) { c.lineWidth = u*1.25; trace(); }
      else for (const [k, clear] of [[1.5, 0], [1.24, 1], [.86, 0], [.60, 1], [.22, 0]]) { // three parallel threads
        c.lineWidth = u*k; c.globalCompositeOperation = clear ? 'destination-out' : 'source-over'; trace();
      }
      c.globalCompositeOperation = 'source-over';
    }
    c.restore();
  });
  c.restore();
}

export const cocoonPaints = Object.keys(paints);
let surface, worker, ticket = 0;
function surfaces() {
  if (surface) return surface;
  const texture = (image, colour) => {
    const map = new THREE.Texture(image); map.flipY = false; map.wrapT = THREE.RepeatWrapping; map.anisotropy = 8; map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter;
    if (colour) map.colorSpace = THREE.SRGBColorSpace; return map;
  };
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 680;
  const number = texture(canvas, true); number.wrapT = THREE.ClampToEdgeWrapping;
  return surface = { paint: texture(null, true), finish: texture(null, false), number, pen: canvas.getContext('2d'), drawn: '', shown: '' };
}
function put(images) {
  [surface.paint, surface.finish].forEach((map, i) => { map.dispose(); map.image?.close?.(); map.image = images[i]; map.needsUpdate = true; });
}
function request(name) {
  const mine = ++ticket, here = () => { if (mine === ticket) put(drawPaint(name, (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h }))); };
  try {
    if (!worker) {
      worker = new PaintWorker();
      worker.onmessage = ({ data }) => { if (data.ticket === ticket) put([data.paint, data.finish]); else { data.paint.close(); data.finish.close(); } };
    }
    worker.onerror = () => { worker = { postMessage() { throw 0; } }; here(); }; // no worker here: draw on the page, once with a pause
    worker.postMessage({ name, ticket: mine });
  } catch { here(); }
}
const plain = base => [base, 'rgb(0,80,10)'].map(colour => { const c = document.createElement('canvas'); c.width = c.height = 4; const g = c.getContext('2d'); g.fillStyle = colour; g.fillRect(0, 0, 4, 4); return c; });
// The shell's material, ready to be compiled before anything has been drawn for it.
export function prepareShell(material) {
  const s = surfaces(); put(plain('#d6d9dd')); s.number.needsUpdate = true;
  Object.assign(material, { map: s.paint, roughnessMap: s.finish, metalnessMap: s.finish, roughness: 1, metalness: 1 });
  material.color.set('#fff');
  // The number is projected from the side, so the curve of the shell does not bend it. It reads the right way on both sides.
  material.onBeforeCompile = shader => {
    shader.uniforms.numberMap = { value: s.number };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 shellAt, shellFacing;').replace('#include <begin_vertex>', '#include <begin_vertex>\nshellAt = position; shellFacing = normal;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 shellAt, shellFacing; uniform sampler2D numberMap;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float flank = sign(shellAt.x);
        vec2 plate = vec2(.5 - flank * (shellAt.z - (flank > 0. ? 2.55 : 1.5)) / 2.6, .5 - (shellAt.y - (flank > 0. ? 2.88 : 2.92)) / 1.726);
        float numberInk = 0.;
        if (abs(shellFacing.x) > .2 && all(greaterThan(plate, vec2(0.))) && all(lessThan(plate, vec2(1.)))) {
          vec4 n = texture2D(numberMap, plate); diffuseColor.rgb = mix(diffuseColor.rgb, n.rgb, n.a); numberInk = n.a;
        }`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1. - numberInk; roughnessFactor = mix(roughnessFactor, .38, numberInk);');
  };
  material.needsUpdate = true;
}
// Tinted glass instead of plain black. Returns a function that sets the two ends of the tint.
export function tintGlass(material) {
  const deep = { value: new THREE.Color() }, light = { value: new THREE.Color() };
  material.color.set('#fff');
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { tintDeep: deep, tintLight: light });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 glassAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nglassAt = position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 glassAt; uniform vec3 tintDeep, tintLight;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float rimTint = pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.2);
        diffuseColor.rgb = mix(tintDeep, tintLight, clamp(.85 * smoothstep(5.2, 3.7, glassAt.y) * smoothstep(.5, 5.5, glassAt.z) + .45 * rimTint, 0., 1.));`);
  };
  return ([a, b]) => { deep.value.set(a); light.value.set(b); };
}
// Repaint only what changed. number is null for a clean shell. A plain coat stands in until the first paint is ready.
export function paintCocoon(name, number, font) {
  const s = surfaces(), p = paints[name];
  if (s.drawn !== name) {
    if (!s.drawn) put(plain(p.base));
    s.drawn = name; request(name);
  }
  const text = number === null ? '' : String(number).padStart(2, '0'), key = [text, font, p.ink].join();
  if (s.shown !== key) { drawNumber(s.pen, text, font, p.ink, 1024, 680); s.number.needsUpdate = true; s.shown = key; }
  return { line: p.line ?? '#ff5a26', glass: p.glass };
}
