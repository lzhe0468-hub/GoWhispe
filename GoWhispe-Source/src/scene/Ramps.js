// Colour scales for the lab maps. Shader texture and on-screen legend use the same stops.
export const ramps = [
  ['Rainbow', ['#2a0a8f','#1230ff','#00a2ff','#00f0e0','#1fe05a','#b4f000','#ffe600','#ff9100','#ff2a12','#a00016']],
  ['Turbo', ['#30123b','#4145ab','#4675ed','#39a2fc','#1bcfd4','#24eca6','#61fc6c','#a4fc3b','#d1e834','#f3c63a','#fe9b2d','#f36315','#d93806','#b11901','#7a0402']],
  ['Spectral', ['#5e4fa2','#3288bd','#66c2a5','#abdda4','#e6f598','#ffffbf','#fee08b','#fdae61','#f46d43','#d53e4f','#9e0142']],
  ['Neon', ['#14063d','#4a12c4','#2a6bff','#12d9ff','#3dffb0','#f4ff5c','#ffb03a','#ff4f7b','#ff2bd6','#ffe3ff']]
];
export const BANDS = 16;
const rgb = hex => [1,3,5].map(i => parseInt(hex.slice(i,i+2),16));
export function sample(stops, t) {
  const u = Math.max(0,Math.min(1,t))*(stops.length-1), i = Math.min(stops.length-2,Math.floor(u));
  const a = rgb(stops[i]), b = rgb(stops[i+1]);
  return a.map((v,k) => Math.round(v+(b[k]-v)*(u-i)));
}
export function rampTexels(index, banded, width = 256) {
  const data = new Uint8Array(width*4);
  for (let i = 0; i < width; i++) {
    const t = (i+.5)/width;
    data.set([...sample(ramps[index][1], banded ? Math.floor(t*BANDS)/(BANDS-1) : t),255], i*4);
  }
  return data;
}
export function rampCss(index, banded) {
  const stops = ramps[index][1];
  if (!banded) return `linear-gradient(90deg,${stops.join(',')})`;
  return `linear-gradient(90deg,${Array.from({length:BANDS},(_,i)=>
    `rgb(${sample(stops,i/(BANDS-1))}) ${i*100/BANDS}% ${(i+1)*100/BANDS}%`).join(',')})`;
}
// Displayed ranges: [low, high].
export const ranges = { 1:[0,36], 3:[-1.2,1], 4:[-1.6,.8] };
