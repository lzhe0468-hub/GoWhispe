import { Color, Float32BufferAttribute, MeshBasicMaterial } from 'three';

// Paints of S. The factory black shifts colour with the viewing angle: near black square on, then violet, blue and teal.
// Tundra and Fog hold their colour and carry a pattern of square pixels, the same size as the lamps.
// shades: square on, first turn, second turn, grazing. dabs: the two pixel colours. pattern: 0 none, 1 from the tail, 2 from the ground.
const paints = {
  Factory: { shades: ['#07080c', '#1c0d42', '#0c3282', '#18a79f'], metal: .88, rough: .2, pattern: 0, dabs: ['#000', '#000'] },
  Tundra: { shades: ['#1d2521', '#222c27', '#303c35', '#6d776e'], metal: .28, rough: .46, pattern: 1, dabs: ['#48544b', '#8b8775'] },
  Fog: { shades: ['#1b1e21', '#22262a', '#343a3f', '#7d868d'], metal: .5, rough: .4, pattern: 2, dabs: ['#4d545a', '#8f989e'] },
};
export const sharkPaints = Object.keys(paints);
const setters = new WeakMap();

function chameleon(material) {
  const satin = material.roughness - paints.Factory.rough; // the lower flank is a little duller than the back
  const uniforms = { shades: { value: [] }, dabs: { value: [] }, pattern: { value: 0 } };
  setters.set(material, name => {
    const p = paints[name];
    uniforms.shades.value = p.shades.map(c => new Color(c));
    uniforms.dabs.value = p.dabs.map(c => new Color(c));
    uniforms.pattern.value = p.pattern;
    material.metalness = p.metal; material.roughness = p.rough + satin;
  });
  setters.get(material)('Factory');
  material.customProgramCacheKey = () => 'chameleon';
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 bodyAt, bodyFacing;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nbodyAt = position; bodyFacing = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec3 shades[4], dabs[2]; uniform int pattern; varying vec3 bodyAt, bodyFacing;
        float speck(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }`)
      .replace('#include <lights_physical_fragment>', `
        float turned = 1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.);
        vec3 shift = mix(shades[0], shades[1], smoothstep(.22, .55, turned));
        shift = mix(shift, shades[2], smoothstep(.55, .80, turned));
        shift = mix(shift, shades[3], smoothstep(.80, .98, turned));
        if (pattern > 0) {
          // Lay the grid on whichever plane the panel faces, so pixels stay square.
          vec3 f = abs(bodyFacing);
          vec2 at = (f.x > f.y && f.x > f.z ? bodyAt.zy : f.y > f.z ? bodyAt.zx : bodyAt.xy) / .19, cell = floor(at);
          float dense = pattern == 1 ? smoothstep(1.5, -10.5, bodyAt.z) * .62 : pow(smoothstep(3.5, .8, bodyAt.y), 1.6) * .85;
          float pick = speck(cell), on = step(pick, dense);
          vec2 inset = abs(fract(at) - .5);
          on *= step(max(inset.x, inset.y), .42) * (1. - smoothstep(.35, 1., max(fwidth(at.x), fwidth(at.y))) * .5);
          shift = mix(shift, speck(cell + 7.) < (pattern == 1 ? .12 : .30) ? dabs[1] : dabs[0], on * .8);
        }
        diffuseColor.rgb = shift;
        // A trace of its own light keeps the outline readable on the night tracks.
        totalEmissiveRadiance += shift * turned * turned * .12;
        #include <lights_physical_fragment>`);
  };
  material.needsUpdate = true;
}
const panels = root => {
  const found = new Set();
  root.traverse(o => { if (o.isMesh && /^Shark (back|belly)$/.test(o.material.name)) found.add(o.material); });
  return found;
};
// Prepare the body panels of S, once per loaded model. Clones share the materials.
export function paintShark(root) {
  for (const m of panels(root)) if (!setters.has(m)) chameleon(m);
  root.getObjectByName('RearCoverLight')?.traverse(o => { if (o.isMesh) fadeLight(o); });
}
// The line round the rear wheel cover glows softly behind the crown, towards the tail lamps, and dies away at both ends.
function fadeLight(mesh) {
  const p = mesh.geometry.attributes.position, shades = [], on = new Color('#c9401f'), off = new Color('#070405'), c = new Color();
  const ease = t => { t = Math.min(1, Math.max(0, t)); return t*t*(3-2*t); };
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getY(i)-1.86, p.getZ(i)+6.6)/Math.PI; // 0 at the front of the arch, 1 at the back
    c.lerpColors(off, on, ease((a-.12)/.5)*ease((1-a)/.26)); shades.push(c.r, c.g, c.b);
  }
  mesh.geometry.setAttribute('color', new Float32BufferAttribute(shades, 3));
  mesh.material = new MeshBasicMaterial({ name: 'Cover light', vertexColors: true });
}
export function setSharkPaint(root, name) { for (const m of panels(root)) setters.get(m)?.(name); }
