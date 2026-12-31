// Poster letters of the twenties and neon signs of the sixties: narrow, tall, heavy, with cut corners. They are drawn
// from strokes, so they look the same on every computer. A letter is a list of lines on a grid 4 wide and 7 high.
const O = [[1, 0], [3, 0], [4, 1], [4, 6], [3, 7], [1, 7], [0, 6], [0, 1], [1, 0], [2, 0]];
const E = [[[4, 0], [0, 0], [0, 7], [4, 7]], [[0, 3.4], [3.5, 3.4]]], I = [[[0, 0], [0, 7]], [[4, 0], [4, 7]], [[.45, 5.35], [3.55, 1.65]]];
const LETTERS = {
  'А': [[[0, 7], [0, 1.5], [1.5, 0], [2.5, 0], [4, 1.5], [4, 7]], [[0, 4.5], [4, 4.5]]],
  'Б': [[[3.8, 0], [0, 0], [0, 7], [3, 7], [4, 6], [4, 4.2], [3, 3.2], [0, 3.2]]],
  'В': [[[3, 3.4], [3.7, 2.7], [3.7, .9], [2.9, 0], [0, 0], [0, 7], [3, 7], [4, 6], [4, 4.4], [3, 3.4], [0, 3.4]]],
  'Г': [[[3.8, 0], [0, 0], [0, 7]]], 'Д': [[[.8, 6], [1, 0], [3.7, 0], [3.7, 6]], [[-.2, 7.7], [-.2, 6], [4.6, 6], [4.6, 7.7]]],
  'Е': E, 'Ё': [...E, [[.6, -1.9], [1.6, -1.9]], [[2.4, -1.9], [3.4, -1.9]]], 'З': [[[0, 1.5], [0, 1], [1, 0], [3, 0], [4, 1], [4, 2.5], [3.1, 3.4], [4, 4.3], [4, 6], [3, 7], [1, 7], [0, 6], [0, 5.5]], [[1.4, 3.4], [3.3, 3.4]]],
  'И': I, 'Й': [...I, [[1, -1.9], [3, -1.9]]], 'К': [[[0, 0], [0, 7]], [[4, 0], [4, 1.3], [1.7, 3.5], [4, 5.7], [4, 7]], [[0, 3.5], [2, 3.5]]],
  'Л': [[[0, 7], [.9, 0], [4, 0], [4, 7]]], 'М': [[[0, 7], [0, 0], [2.5, 3.8], [5, 0], [5, 7]]], 'Н': [[[0, 0], [0, 7]], [[4, 0], [4, 7]], [[0, 3.5], [4, 3.5]]],
  'О': [O], 'П': [[[0, 7], [0, 0], [4, 0], [4, 7]]], 'Р': [[[0, 7], [0, 0], [3, 0], [4, 1], [4, 3.2], [3, 4.2], [0, 4.2]]],
  'С': [[[4, 1.9], [4, 1], [3, 0], [1, 0], [0, 1], [0, 6], [1, 7], [3, 7], [4, 6], [4, 5.1]]], 'Т': [[[-.2, 0], [4.2, 0]], [[2, 0], [2, 7]]],
  'У': [[[0, 0], [0, 2.8], [1, 3.9], [4, 3.9]], [[4, 0], [4, 6], [3, 7], [.5, 7]]], 'Ц': [[[0, 0], [0, 6.2], [4.9, 6.2], [4.9, 7.8]], [[4, 0], [4, 6.2]]],
  'Щ': [[[0, 0], [0, 6.2], [5.9, 6.2], [5.9, 7.8]], [[2.5, 0], [2.5, 6.2]], [[5, 0], [5, 6.2]]], 'Э': [[[0, 1.7], [0, 1], [1, 0], [3, 0], [4, 1], [4, 6], [3, 7], [1, 7], [0, 6], [0, 5.3]], [[1.4, 3.5], [4, 3.5]]],
  'Ь': [[[0, 0], [0, 7], [3, 7], [4, 6], [4, 4.4], [3, 3.4], [0, 3.4]]], 'Я': [[[4, 7], [4, 0], [1, 0], [0, 1], [0, 3.2], [1, 4.2], [4, 4.2]], [[2.2, 4.2], [0, 7]]],
  '!': [[[0, 0], [0, 3.5]], [[0, 6.2], [0, 7]]], '·': [[[0, 3], [0, 4.2]]],
};
const wide = ch => ch === ' ' ? 1.5 : Math.max(...LETTERS[ch].flat().map(p => p[0]), 0);
export const spelled = text => [...text].every(ch => ch === ' ' || LETTERS[ch]);

// Fits the text into a box. layers: [colour, weight, dx, dy], drawn one over the other; a weight of 1 is a full stroke.
export function letter(c, text, x, y, w, h, layers, heavy = 1.65) {
  const gap = .95, chars = [...text], long = chars.reduce((sum, ch) => sum+wide(ch)+heavy+gap, -gap), tall = /[ЁЙ]/.test(text) ? 2.1 : 0, deep = /[ДЦЩ]/.test(text) ? .5 : 0;
  const v = h/(7+heavy+tall+deep), u = Math.min(w/long, v*1.12); let at = x+(w-long*u)/2+heavy*u/2;
  c.save(); c.lineJoin = 'miter'; c.miterLimit = 3; c.lineCap = 'butt';
  const lines = []; for (const ch of chars) { if (ch !== ' ') for (const line of LETTERS[ch]) lines.push(line.map(([a, b]) => [at+a*u, y+(b+heavy/2+tall)*v])); at += (wide(ch)+heavy+gap)*u; }
  for (const [colour, weight, dx = 0, dy = 0] of layers) { c.strokeStyle = colour; c.lineWidth = heavy*Math.min(u, v)*weight; for (const line of lines) { c.beginPath(); line.forEach(([a, b], i) => {
    // Free ends are squared off so that the feet of a letter are full.
    const n = line[i === 0 ? 1 : i-1], end = i === 0 || i === line.length-1, l = Math.hypot(a-n[0], b-n[1]) || 1, more = end ? c.lineWidth/2/l : 0; c[i ? 'lineTo' : 'moveTo'](a+(a-n[0])*more+dx*u, b+(b-n[1])*more+dy*u); }); c.stroke(); } }
  c.restore();
}
