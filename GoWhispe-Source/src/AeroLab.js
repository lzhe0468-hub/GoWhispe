// The laboratory of G and H: the car on its endless plane in the middle, front wing on the left, rear wing on the right.
// Every drawing reads the same setup the race uses. Garage.js owns the setup, the view of the car and the pages of O, S and T.
import { t } from './i18n.js';
import { tune, stock, parts, suspension } from './physics/Setup.js';
import { floorFlow } from './physics/Floor.js';
import { noses, tails } from './physics/Wing.js';

// A skin is a background and one strong colour. The rest follows from the background.
const night = { bg: '#060708', ink: '#ffffff', dim: '#8f959c', off: '#4a4f55', rule: '#2b3035', trace: '#dfe4e8', shape: '#d3d8dc', air: [196, 204, 214], go: 'linear-gradient(#fbfcfd,#c6cbd0)', goink: '#0a0b0c',
  jet: ['#3c65ab', '#8fb4ee', '#ffffff'], warn: '#e8a33c', plane: { background: 0x060708, lines: [0x55585c, 0x2a2c2f] } };
const silver = { ...night, bg: '#b4b9bf', ink: '#0d1013', dim: '#474e55', off: '#868d94', rule: '#8e959c', trace: '#14181c', shape: '#22272c', air: [52, 60, 70], go: 'linear-gradient(#22272c,#090b0d)', goink: '#ffffff',
  jet: ['#2d5cb5', '#6f9ff0', '#ffffff'], warn: '#a85300', glass: true, plane: { background: 0x0b0d10, outside: 0xb4b9bf, lines: [0x5a6067, 0x2b2f34] } };
// Danger is red, unless red is already the colour of the skin. Then it is amber.
export const skins = {
  carmine: { ...night, name: 'Black and carmine', acc: '#c8324f', deep: '#5a0f22', glow: '#c0284a', red: '#ffb347', fast: [228, 98, 122], dot: ['#060708', '#a81f3d'] },
  red: { ...night, name: 'Black and red', acc: '#ff2a2f', deep: '#8c0a12', glow: '#ff1f2a', red: '#ffb347', fast: [255, 96, 92], dot: ['#060708', '#e8151d'] },
  blue: { ...night, name: 'Black and blue', acc: '#6489c9', deep: '#2f4c80', glow: '#3f69b4', red: '#e0452f', fast: [130, 180, 235], dot: ['#060708', '#4f7cc4'] },
  silver: { ...silver, name: 'Silver and blue', acc: '#2356b0', deep: '#143a80', glow: '#2356b0', red: '#c4231a', fast: [24, 78, 180], dot: ['#c3c8cd', '#2356b0'] },
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rgb = (p, a) => `rgba(${p.join()},${a})`;
const hex = a => Math.round(clamp(a, 0, 1) * 255).toString(16).padStart(2, '0');
const DIGITS = '"Segoe UI",Arial,sans-serif', START = Math.PI * 5 / 6, SWEEP = Math.PI * 4 / 3;
// key: what it changes, range, step.
const ANGLE = { pitch: [0, 12, 1], plate: [0, 12, 1], wing: [0, 20, 1], shot: [60, 150, 5], spring: [60, 150, 5], damping: [35, 110, 5] };

// Every drawing has a size of its own and is fitted into the room it gets.
function fit(canvas, w, h) {
  const W = canvas.clientWidth, H = canvas.clientHeight, k = Math.min(W / w, H / h) || 1, c = canvas.getContext('2d');
  if (canvas.width !== W * 2 || canvas.height !== H * 2) { canvas.width = W * 2; canvas.height = H * 2; }
  canvas.fitted = { k, x: (W - w * k) / 2, y: (H - h * k) / 2 };
  c.setTransform(1, 0, 0, 1, 0, 0); c.shadowColor = '#0000'; c.shadowBlur = 0; c.setLineDash([]); c.clearRect(0, 0, W * 2, H * 2);
  c.setTransform(2 * k, 0, 0, 2 * k, 2 * canvas.fitted.x, 2 * canvas.fitted.y);
  return c;
}
const spot = (canvas, e) => { const r = canvas.getBoundingClientRect(), f = canvas.fitted; return [(e.clientX - r.left - f.x) / f.k, (e.clientY - r.top - f.y) / f.k]; };

// ---- Front wing: a fixed black dial, a thin band up to the needle, danger marks where this wing stalls.
function drawOutwash(canvas,K,value){
  const c=fit(canvas,320,262),R=114,a=-value*Math.PI/180;
  c.translate(160,131);
  const color=K.acc;
  c.beginPath();c.arc(0,0,R,0,Math.PI*2);
  c.strokeStyle=K.dim;c.lineWidth=3;c.stroke();
  c.beginPath();c.moveTo(-127,0);c.lineTo(127,0);c.moveTo(0,-127);c.lineTo(0,127);
  c.lineWidth=2.5;c.strokeStyle=K.ink+'80';c.stroke();
  c.beginPath();c.moveTo(0,0);c.arc(0,0,R,a,0);c.closePath();
  c.fillStyle=color;c.globalAlpha=.55;c.fill();c.globalAlpha=1;
  c.save();c.rotate(a);
  for(let x=-108;x<-10;x+=15){
    c.beginPath();c.arc(x,0,2.8,0,7);c.fillStyle=color;c.fill();
  }
  c.beginPath();c.moveTo(0,0);c.lineTo(139,0);c.strokeStyle=color;c.lineWidth=4;c.stroke();
  c.beginPath();c.moveTo(143,0);c.lineTo(126,-8);c.lineTo(126,8);c.fill();
  c.beginPath();c.arc(0,0,7,0,7);c.fill();c.restore();
  c.textAlign='center';c.font='600 43px '+DIGITS;c.fillStyle=K.ink;c.fillText(Math.round(value)+'°',48,55);
}
function drawDial(canvas, K, v0, max, from, nose, plate=false) {
  const c = fit(canvas, 320, 262), R = 136, ang = v => START + v / max * SWEEP; c.translate(160, 150); c.textAlign = 'center';
  const arc = (r, a, b, w, color) => { c.beginPath(); c.arc(0, 0, r, a, b); c.lineWidth = w; c.strokeStyle = color; c.stroke(); };
  arc(R,START-.09,START+SWEEP+.09,2.5,K.ink+'80');
  arc(R-11,ang(0),ang(max),9,K.ink+'22');
  if(v0>0)arc(R-11,ang(0),ang(v0),9,K.acc);
  for (let v = 0; v <= max * 2; v++) {
    const a = v / 2, long = a % 3 === 0, mid = v % 2 === 0, q = ang(a), hot = a > from + .01, r = R - (long ? 24 : mid ? 16 : 12);
    c.beginPath(); c.moveTo(r * Math.cos(q), r * Math.sin(q)); c.lineTo((R - 6) * Math.cos(q), (R - 6) * Math.sin(q));
    c.lineWidth = long ? 2.6 : 1.2; c.strokeStyle = hot ? K.acc : long ? K.ink : K.ink+'99'; c.stroke();
    if (long) { c.font = '600 18px ' + DIGITS; c.fillStyle = hot ? K.acc : K.ink; c.fillText(a, (R - 42) * Math.cos(q), (R - 42) * Math.sin(q) + 6); }
  }
  // The needle is a short bar of light at the rim.
  c.save(); c.rotate(ang(v0));
  const light = c.createLinearGradient(R - 31, 0, R, 0); light.addColorStop(0,K.acc); light.addColorStop(.7,K.ink); c.fillStyle = light;
  c.beginPath(); c.moveTo(R - 31, -1); c.lineTo(R - 1, -2.4); c.lineTo(R - 1, 2.4); c.lineTo(R - 31, 1); c.fill(); c.restore();
  c.font='600 73px '+DIGITS;c.fillStyle=K.ink;c.fillText(Math.round(v0)+'°',5,51);
  c.save();c.translate(0,-48);c.scale(.77,.77);wingIcon(c,K,v0,nose,plate,true);c.restore();
}
function wingIcon(c,K,v,nose,plate,mini){
  const metal=K.ink;
  if(!plate){
    c.rotate(-v*Math.PI/180);
    foils[nose].forEach((f,i)=>{c.fillStyle=i===nose && nose>0?K.acc:metal;c.fill(section(...f))});
    return;
  }
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    const a=v*Math.PI/180;
    for(let i=0;i<=nose;i++){
      const y=-25+50*i/(nose+1);
      c.fillStyle=metal;c.beginPath();c.roundRect(2,y,54+(y+30)*Math.tan(a),50/(nose+1)-2,2);c.fill();
    }
    c.translate(56,-30);c.rotate(-a);c.fillStyle=K.acc;c.beginPath();c.roundRect(-3,-3,7,66,3);c.fill();c.restore();
  }
}
function wingView(canvas,K,v,nose,plate){
  const c=fit(canvas,160,124);
  c.save();c.translate(80,52);
  if(!plate){
    for(let i=-2;i<=2;i++){
      c.beginPath();c.moveTo(-78,16*i);c.bezierCurveTo(-28,16*i+7,13,16*i+5,78,16*i-10-v);c.strokeStyle=K.ink+'35';c.lineWidth=1;c.stroke();
    }
  }
  wingIcon(c,K,v,nose,plate,false);c.restore();
  for(let i=0;i<=12;i++){
    c.fillStyle=i===Math.round(v)?K.acc:K.ink+'66';
    const h=i===Math.round(v)?16:i%3?5:9;c.fillRect(14+11*i-1,108-h/2,h===16?4:1.5,h);
  }
}

// ---- Rear wing from the side with smoke round it. The air leaves upward, so the wing is pressed down. Past the stall it
// tears off below. A drawing that follows the model's downforce and stall, not a flow solution.
const section = (x, y, l, a) => { const p = new Path2D(`M0 0C${l * .12} ${l * .15} ${l * .55} ${l * .17} ${l} 0C${l * .6} ${l * .02} ${l * .25} ${-l * .06} 0 0Z`), q = new Path2D(); q.addPath(p, new DOMMatrix().translate(x, y).rotate(a)); return q; };
const foils = [[[-50, 2, 100, -3]], [[-60, 5, 78, -3], [14, 1, 54, -19]], [[-66, 9, 64, -1], [-6, 8, 48, -15], [38, -4, 38, -33]]];
const SMOKE = { top: 8, len: 190 };
function drawSmoke(canvas, K, v0, setup, basic) {
  const c = fit(canvas, 262, 206), rear = basic ? setup.basic.rear : setup.rear, stall = rear.stall, from = basic ? 99 : tails[setup.tail].stall, cx = 112, cy = 102;
  const soft = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  c.save(); c.beginPath(); c.rect(0, 0, 226, 206); c.clip();
  for (let i = 0; i < 9; i++) {
    const y0 = cy - 80 + i * 20, off = y0 - cy, near = Math.exp(-(off * off) / 2400), under = off > -2, fast = under ? near : near * .25; c.beginPath();
    for (let x = -4; x <= 230; x += 3) {
      const u = (x - cx) / 62, past = soft((u + .9) / 2.6), bulge = near * Math.exp(-u * u * 1.1) * (under ? 13 : -15);
      const torn = under && stall > .02 ? stall * soft((u + .15) * 1.3) * Math.exp(-(off * off) / 3600) : 0;
      c[x < 0 ? 'moveTo' : 'lineTo'](x, y0 + bulge - past * near * rear.load * 74 * (1 - .72 * stall * (under ? 1 : .35)) + torn * (9 * Math.sin(x * .16 + i * 1.9) + 5 * Math.sin(x * .31 + i * 3.7)));
    }
    const mix = k => K.air.map((q, n) => Math.round(q + (K.fast[n] - q) * fast * k)), g = c.createLinearGradient(0, 0, 226, 0);
    g.addColorStop(0, rgb(K.air, .04)); g.addColorStop(.3, rgb(mix(1), .46 + .5 * fast));
    g.addColorStop(.75, under && stall > .05 ? K.red + hex(.3 + .55 * near * stall) : rgb(mix(.6), .42 + .45 * fast)); g.addColorStop(1, rgb(K.air, 0));
    c.strokeStyle = g; c.lineWidth = 1.7; c.stroke();
  }
  c.translate(cx, cy); c.scale(1.12, 1.12); c.rotate(-v0 * Math.PI / 180);
  const metal=K.ink;
  c.shadowColor = '#000'; c.shadowBlur = K.glass ? 4 : 12; c.fillStyle = metal; for (const f of foils[setup.tail]) c.fill(section(...f)); c.restore();
  // Angle tape at the edge.
  const y = v => SMOKE.top + SMOKE.len - v / 20 * SMOKE.len;
  for (let v = 0; v <= 20; v++) { const l = v % 5 === 0; c.fillStyle = v > from ? K.red : l ? K.ink : K.ink + '80'; c.fillRect(l ? 238 : 246, y(v) - .7, l ? 18 : 10, l ? 2 : 1.2); }
  c.fillStyle=K.acc;c.beginPath();c.roundRect(229,y(v0)-2.2,30,4.4,2);c.fill();
}

// ---- Balance: a fine scale under the car. Left is the front letting go first, right the rear.
function drawLevel(canvas, K, lean, words) {
  const c=fit(canvas,360,46), mid=180, w=145, x=mid+lean*w, flat=Math.abs(lean)<.15;
  const accent=flat?K.acc:K.warn;
  c.fillStyle=K.ink+'38';c.fillRect(mid-w,12,w*2,1);
  c.fillStyle=K.ink+'74';
  for(let i=-4;i<=4;i++){
    const h=i%2?4:8;
    c.fillRect(mid+i*w/4-.5,12.5-h/2,1,h);
  }
  c.fillStyle=accent;c.fillRect(Math.min(mid,x),11.5,Math.abs(x-mid),2);
  c.beginPath();c.roundRect(x-2,4,4,17,2);c.fill();
  c.textAlign='center';c.font='500 14px "Segoe UI","Microsoft YaHei",sans-serif';
  Array.from(words).forEach((word,i)=>{
    c.fillStyle=i===(flat?1:lean<0?0:2)?K.ink:K===skins.copper?K.dim:'#bbc2ca';
    c.fillText(word,mid+(i-1)*131,39);
  });
}

// Brushed face and fine fluting on the short cylinder.
function drawWheel(canvas,K,v,[min,max,step],home){
  const c=fit(canvas,240,128),pi=Math.PI;
  c.translate(120,64);
  const oval=(x,y,rx,ry,fill)=>{
    c.beginPath();c.ellipse(x,y,rx,ry,0,0,2*pi);c.fillStyle=fill;c.fill()
  };
  const metal=(a,b,colors)=>{
    const g=c.createLinearGradient(a,0,b,0);
    colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));return g
  };
  const steel=metal(-48,48,[K.dim,K.bg,K.dim,K.bg,K.dim]);
  oval(0,9,49,45,steel);c.fillStyle=steel;c.fillRect(-49,-7,98,16);
  for(let i=0;i<49;i++){
    const u=i*pi/49,xx=49*Math.cos(u),yy=44*Math.sin(u);
    c.fillStyle=K.ink+'55';c.fillRect(xx-1,yy-8,1.2,16);
  }
  oval(0,-7,49,44,K.dim);oval(0,-7,47,42,K.bg);
  const face=c.createRadialGradient(-18,-43,3,3,-3,55);
  face.addColorStop(0,K.ink+'2b');face.addColorStop(1,K.ink+'05');
  oval(0,-7,46,41,face);
  const angle=x=>pi*(.78+1.44*(x-min)/(max-min));
  for(let n=min;n<=max;n+=step){
    const a=angle(n),l=n===home?10:((n-min)%(step*2)===0?7:4);
    c.strokeStyle=n<=v?K.acc:K.dim;c.lineWidth=n===home?2.7:1.5;
    c.beginPath();c.moveTo(59*Math.cos(a),53*Math.sin(a)-4);c.lineTo((59+l)*Math.cos(a),(53+l)*Math.sin(a)-4);c.stroke()
  }
  c.save();c.translate(0,-7);c.scale(1,.89);c.rotate(angle(v));c.fillStyle=K.acc;
  c.beginPath();c.roundRect(25,-2,18,4,2);c.fill();c.restore();
  c.textAlign='center';c.fillStyle=K.ink;c.font='500 14px '+DIGITS;
  const fmt=x=>home===70?(x/100).toFixed(2):x;
  c.fillText(fmt(min),-78,41);c.fillText(fmt(max),78,41);
}
// The blocks indicate the selected motor output, not the initial battery level.
export function drawMotor(canvas, output, K={acc:'#55e7ce',dim:'#99b2be',ink:'#eefbff'}) {
  const c=fit(canvas,220,76);
  c.save();
  c.strokeStyle=K.dim; c.lineWidth=2;
  c.beginPath(); c.roundRect(5,18,114,40,6); c.stroke();
  c.fillStyle=K.dim; c.fillRect(120,30,4,16);
  for(let i=0;i<10;i++){
    c.fillStyle=K.acc; c.globalAlpha=i<Math.round(output/15)?1:.16;
    c.fillRect(12+i*10.2,24,7.8,28);
  }
  c.globalAlpha=1; c.strokeStyle=K.acc;
  for(const x of [133,141]){
    c.beginPath(); c.moveTo(x,32); c.lineTo(x+5,38); c.lineTo(x,44); c.stroke();
  }
  c.beginPath(); c.arc(182,38,26,0,Math.PI*2); c.stroke();
  c.fillStyle=K.ink; c.beginPath(); c.moveTo(187,20); c.lineTo(170,41);
  c.lineTo(181,41); c.lineTo(177,56); c.lineTo(194,35); c.lineTo(183,35); c.fill();
  c.restore();
}
function drawNozzle(canvas,K,flow){
  const c=fit(canvas,230,122),p=clamp((flow-60)/90,0,1);
  const hue=K.acc;
  function port(w,h,fill){
    c.beginPath();c.roundRect(115-w/2,61-h/2,w,h,h/2);c.fillStyle=fill;c.fill();
  }
  port(186,74,K.dim);port(182,70,K.bg);port(166,54,hue);
  c.globalAlpha=1-p;c.fillStyle=K.bg;port(166,54,K.bg);c.globalAlpha=1;
  c.fillStyle=p>.52?K.bg:K.ink;c.font='italic 700 28px '+DIGITS;c.textAlign='center';c.fillText('N₂O',115,71);
}
function drawResponse(canvas, K, setup) {
  const c = fit(canvas, 220, 76);
  c.setLineDash([]);
  c.strokeStyle=K.ink+'23';c.lineWidth=.8;c.beginPath();
  for(let x=4;x<=216;x+=26.5){c.moveTo(x,6);c.lineTo(x,70)}
  for(let y=6;y<=70;y+=16){c.moveTo(4,y);c.lineTo(216,y)}
  c.stroke();
  for (const params of [stock, setup]) {
    const s = { angle: 0, rate: 0 }; c.beginPath(); c.moveTo(4, 70); c.strokeStyle = params === stock ? K.ink + '32' : K.acc; c.setLineDash(params === stock ? [3, 6] : []); c.lineWidth = params === stock ? 1 : 2.4;
    for (let i = 1; i <= 240; i++) { suspension(s, 1 / 240, 1, params); c.lineTo(4 + i * 212 / 240, 70 - 40 * s.angle); } c.stroke();
  }
}

// ---- Pictures on the choices. Wings from the side, sidepods from above with the nose to the left, the floor from the side.
const blade = (x, y, l, a) => `<path transform="translate(${x} ${y}) rotate(${a})" d="M0 0C${l * .12} ${l * .15} ${l * .55} ${l * .17} ${l} 0C${l * .6} ${l * .02} ${l * .25} ${-l * .06} 0 0Z"/>`;
const wingArt = [blade(26, 24, 50, -8), blade(17, 28, 40, -5) + blade(54, 23, 32, -22), blade(12, 32, 34, -3) + blade(43, 29, 28, -19) + blade(67, 18, 23, -38)].map(p => `<svg viewBox="0 0 100 40" aria-hidden="true">${p}</svg>`);
const podArt = [8, 14, 14].map((w, i) => {
  const wide = i === 2, side = q => `<path d="M30 ${34 + q * 5}C34 ${34 + q * (w + 5)} 40 ${34 + q * (w + 6)} 52 ${34 + q * (w + 5)}C64 ${34 + q * (w + 3)} 72 ${34 + q * 6} 82 ${34 + q * 4}L30 ${34 + q * 4}Z"/><path class="air" d="M12 ${34 + q * (wide ? 19 : w + 8)}C26 ${34 + q * (wide ? 19 : w + 9)} 34 ${34 + q * (w + 10)} 50 ${34 + q * (w + 10)}S74 ${34 + q * (wide ? w + 17 : w + 4)} 92 ${34 + q * (wide ? w + 18 : 9)}"/>`;
  return `<svg viewBox="0 0 104 68" aria-hidden="true"><path d="M6 34C16 30 24 29 34 29L84 30L92 32L92 36L84 38L34 39C24 39 16 38 6 34Z"/>${side(-1)}${side(1)}</svg>`;
});
const floorArt = [0, 1, 2].map(floor => {
  const f = floorFlow({ ...tune({ floor }), air: .95 }), n = f.z.length, p = f.height.map((h, j) => (8 + j / (n - 1) * 88).toFixed(1) + ' ' + (43 - (h - 1) * 36).toFixed(1)).join('L');
  return `<svg viewBox="0 0 104 68" aria-hidden="true"><path class="pull" d="M${p}L96 58L8 58Z"/><path d="M${p}L96 14L8 14Z"/><path class="ground" d="M4 59H100"/></svg>`;
});
const art = { nose: wingArt, tail: wingArt, pod: podArt, floor: floorArt };

const choices = key => { const [, title, names] = parts.find(p => p[0] === key); return `<div class="kinds" role="group" aria-label="${title}">${names.map((name, i) => `<button data-wide="${key}" data-choice="${i}">${art[key][i]}<span>${name}</span></button>`).join('')}</div>`; };
const control = (key, name) => { const [min, max] = ANGLE[key]; return `<canvas data-control="${key}" tabindex="0" role="slider" aria-label="${name}" aria-valuemin="${min}" aria-valuemax="${max}"></canvas>`; };
export const markup = `
  <div class="wide">
    <i class="glass" aria-hidden="true"></i>
    <section class="front"><h2>Front wing</h2>${choices('nose')}
      <div class="twins">
        <div class="dial">${control('pitch','Front wing angle')}<span data-tip="pitch">Pitch</span></div>
        <div class="dial">${control('plate','Endplate outwash')}<span data-tip="plate">Endplate outwash</span></div>
        ${['pitch','plate'].map(key=>`<div class="trimWing"><canvas data-sketch="${key}"></canvas><div><button type="button" data-nudge="${key}" aria-label="−1°">−</button><output data-out="${key}"></output><button type="button" data-nudge="${key}" aria-label="+1°">+</button></div></div>`).join('')}
      </div>
      <p class="only-pro">The two front wing angles work in Pro</p></section>
    <section class="rear"><h2>Rear wing</h2>${choices('tail')}
      <div class="figure"><output data-out="wing"></output><span data-tip="wing">Wing angle</span></div>
      <div class="smoke">${control('wing', 'Rear wing angle')}</div>
      <div class="fact"><span>Rear downforce</span><output data-out="press"></output></div><i class="bar"><i></i></i></section>
    <section class="pods"><h2>Sidepods</h2>${choices('pod')}</section>
    <section class="floor"><h2>Diffuser</h2>${choices('floor')}</section>
    <div class="foot"><div><output data-out="top"></output><span data-tip="top">Top speed</span><small data-tip="cd" data-live data-out="cd"></small></div>
      <canvas data-draw="level" role="img"></canvas><div><output data-out="grip"></output><span data-tip="grip">Fast corner grip</span><small data-tip="cl" data-live data-out="cl"></small></div></div>
    <section class="below"><nav><button data-drawer="0">Power</button><button data-drawer="1">Chassis</button></nav>
      <div class="drawer" data-page="0"><div>${control('shot', 'Nitrous flow rate')}<p class="fact"><span data-live data-tip="flow"></span><output data-out="shot"></output></p></div>
        <div><canvas data-draw="nozzle" aria-hidden="true"></canvas><p data-live class="energy-help"></p></div></div>
      <div class="drawer" data-page="1"><div>${control('spring', 'Spring stiffness')}<p class="fact"><span>Spring stiffness</span><output data-out="spring"></output></p></div>
        <div>${control('damping', 'Damping ratio ζ')}<p class="fact"><span>Damping ratio ζ</span><output data-out="damping"></output></p></div>
        <div><canvas data-draw="response" aria-hidden="true"></canvas></div></div></section>
  </div>`;

const SKIN='gowhispe.lab.skin.v1';
skins.copper=Object.assign({},skins.carmine,{acc:'#ea8050',deep:'#643527',glow:'#ba613c',fast:[253,152,104],dot:['#1d2125','#ea8050'],name:'Titanium / Copper'});
skins.ice=Object.assign({},skins.blue,{acc:'#65c9c3',deep:'#234b5a',glow:'#2e8987',fast:[123,221,210],dot:['#182633','#65c9c3'],name:'Graphite / Ice'});
delete skins.red;delete skins.silver;
Object.assign(skins.copper,{bg:'#d2ccbf',ink:'#24221f',dim:'#514e48',off:'#918b81',rule:'#aaa398',shape:'#383631',air:[62,58,54],trace:'#363330',go:silver.go,goink:'#fff',acc:'#ac400d',warn:'#943604',red:'#b02d16',glow:'#ff8844',dot:['#d2ccbf','#d96022'],plane:{background:0xd2ccbf,lines:[0xb7b1a5,0xc5beb1]}});
for(const K of Object.values(skins)){
  if(K===skins.carmine) K.acc='#ec516b';
  K.red=K.warn=K.glow=K.acc;
  K.dot=[K.bg,K.acc];
  K.fast=K.acc.slice(1).match(/../g).map(h=>parseInt(h,16));
  K.go=K.acc;K.goink=K.bg;
}
export function createAeroLab(panel, { change, bindWheel }) {
  const root = panel.querySelector('.wide'), at = q => root.querySelector(q), out = k => at(`[data-out="${k}"]`);
  const controls = Object.fromEntries([...root.querySelectorAll('[data-control]')].map(c => [c.dataset.control, c]));
  const dots = document.createElement('div'); dots.className = 'skins'; dots.setAttribute('role', 'group');
  let name = 'carmine', setup = null, basic = false, drawer = 0, held = '', time = 0;
  const preferred={};
  function skinFor(car) {
    if(preferred[car]) return preferred[car];
    try {
      const saved=localStorage.getItem(SKIN+'.'+car) ?? localStorage.getItem(SKIN);
      if(Object.hasOwn(skins,saved))return saved;
      if(saved==='red')return 'carmine';
      if(saved==='silver')return 'blue';
    } catch { /* storage unavailable */ }
    return car===3?'ice':'copper';
  }
  const shown = {}; // the drawings glide to the value the setup has
  for (const id in skins) {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.skin = id; b.style.background = `linear-gradient(135deg,${skins[id].dot[0]} 50%,${skins[id].dot[1]} 50%)`;
    b.onclick = () => { name = id; preferred[setup.car]=id; try { localStorage.setItem(SKIN+"."+setup.car,id); } catch { /* session only */ } dress(); draw(); }; dots.append(b);
  }
  function dress() {
    const K = skins[name];
    for (const k of ['bg', 'ink', 'dim', 'off', 'rule', 'shape', 'acc', 'glow', 'go', 'goink', 'red', 'warn']) panel.style.setProperty('--' + k, K[k]);
    panel.dataset.finish=name;panel.classList.toggle('glassy', !!K.glass);panel.classList.toggle('warm',name==='copper');
    for (const b of dots.children) { b.setAttribute('aria-pressed', String(b.dataset.skin === name)); b.title = t(skins[b.dataset.skin].name); b.setAttribute('aria-label', b.title); }
  }

  function draw() {
    if (!setup || !root.clientWidth || panel.hidden) return;
    const K = skins[name], v = k => shown[k] ?? setup[k];
    drawDial(controls.pitch, K, v('pitch'), 12, noses[setup.nose].stall, setup.nose);
    drawDial(controls.plate,K,v('plate'),12,12,setup.nose,true);
    wingView(at('[data-sketch="pitch"]'),K,v('pitch'),setup.nose,false);
    drawOutwash(at('[data-sketch="plate"]'),K,v('plate'));
    drawSmoke(controls.wing, K, v('wing'), setup, basic);
    const loose = basic ? clamp(setup.basic.balance / .035 * .15, -1, 1) : setup.oversteer;
    drawLevel(at('[data-draw="level"]'), K, loose, [t('Pushes'), t('Even'), t('Slides')]);
    if (drawer === 0) { drawWheel(controls.shot, K, v('shot'), ANGLE.shot, 100); const canvas=at('[data-draw="nozzle"]');
      if(setup.car===3)drawMotor(canvas,v('shot'),K);
      else drawNozzle(canvas,K,v('shot')); }
    else { drawWheel(controls.spring, K, v('spring'), ANGLE.spring, 100); drawWheel(controls.damping, K, v('damping'), ANGLE.damping, 70); drawResponse(at('[data-draw="response"]'), K, setup); }
  }
  function show(next, isBasic) {
    if(setup?.car!==next.car){name=skinFor(next.car);dress();}
    setup = next; basic = isBasic; const aero = basic ? setup.basic : setup, percent = x => { const d = Math.round((x - 1) * 1000) / 10; return (d > 0 ? '+' : '') + (basic ? d.toFixed(1) : Math.round(d)) + '%'; };
    root.classList.toggle('basic', basic);
    for (const k in ANGLE) { if (shown[k] === undefined || k === held) shown[k] = shown[k] ?? setup[k]; controls[k].setAttribute('aria-valuenow', setup[k]); }
    for (const b of root.querySelectorAll('[data-wide]')) b.setAttribute('aria-pressed', String(setup[b.dataset.wide] === +b.dataset.choice));
    for (const b of root.querySelectorAll('[data-drawer]')) b.setAttribute('aria-pressed', String(+b.dataset.drawer === drawer));
    for (const p of root.querySelectorAll('[data-page]')) p.hidden = +p.dataset.page !== drawer;
    const stalled = aero.rear.stall > .05, dial = at('.dial span'), nose = !basic && setup.front.stall > .05;
    dial.textContent = t(nose ? 'Stalled' : 'Pitch'); dial.classList.toggle('danger', nose);
    const wing = at('.figure span'); wing.textContent = t(stalled ? 'Stalled' : 'Wing angle'); wing.classList.toggle('danger', stalled);
    out('pitch').textContent=setup.pitch+'°';out('plate').textContent = setup.plate + '°'; out('wing').textContent = setup.wing + '°'; out('press').textContent = aero.rear.load.toFixed(2);
    const bar = at('.bar i'); bar.style.width = clamp(aero.rear.load / .8, 0, 1) * 100 + '%'; bar.classList.toggle('danger', stalled);
    const top = Math.round(320 * aero.top); out('top').innerHTML = basic ? +(100*aero.top).toFixed(1)+'%' : `${top}<small>km/h</small>`;
    out('grip').textContent = +(100*aero.grip).toFixed(1)+'%'; out('grip').classList.toggle('worse', aero.grip < .995);
    out('cd').textContent = 'Cd ' + aero.cd.toFixed(3); out('cl').textContent = '−Cl ' + aero.load.toFixed(3);
    const hybrid=setup.car===3, label=at('[data-page="0"] [data-tip]');
    label.dataset.tip=hybrid?'motor':'flow';
    label.textContent=t(hybrid?'Motor output':'Nitrous flow rate');
    controls.shot.setAttribute('aria-label',label.textContent);
    at('[data-draw="nozzle"]').title=t(hybrid?'Brake to charge · W + Shift':'One bottle per race · Hold W + Shift');
    at('.energy-help').textContent=setup.shot+'%';
    out('shot').innerHTML = `${setup.duration.toFixed(1)}<small>${t(hybrid?'s full':'s to empty')}</small>`; out('spring').innerHTML = `${setup.spring}<small>%</small>`; out('damping').textContent = (setup.damping / 100).toFixed(2);
    draw();
  }
  const set = (key, value) => { const [min, max, step] = ANGLE[key]; change(key, clamp(min + Math.round((value - min) / step) * step, min, max)); };
  // Where on each drawing a value sits. The wheels move by how far they are pushed.
  const read = {
    pitch: (c, e) => { const [x, y] = spot(c, e); let q = Math.atan2(y - 150, x - 160) - START; while (q < -.9) q += 2 * Math.PI; return clamp(q / SWEEP, 0, 1) * 12; },
    plate: (c,e)=>read.pitch(c,e),
    wing: (c, e) => (SMOKE.top + SMOKE.len - spot(c, e)[1]) / SMOKE.len * 20,
  };
  for(const b of root.querySelectorAll('[data-nudge]')){
    const k=b.dataset.nudge;
    b.onclick=()=>set(k,setup[k]+(b.textContent==='+'?1:-1));
  }
  for(const c of root.querySelectorAll('[data-sketch]')){
    const k=c.dataset.sketch;
    const shift=e=>{
      const [x,y]=spot(c,e);
      if(k==='pitch')return set(k,(x-14)/11);
      if(Math.abs(x-160)>24)set(k,Math.atan2(x<160?y-131:131-y,Math.abs(x-160))*180/Math.PI);
    };
    c.onpointerdown=e=>{if(!e.button){c.setPointerCapture(e.pointerId);shift(e)}};
    c.onpointermove=e=>{if(c.hasPointerCapture(e.pointerId))shift(e)};
    bindWheel(c,d=>set(k,setup[k]+d));
  }
  for (const key in controls) {
    const c = controls[key], [min, max, step] = ANGLE[key]; let from = 0, start = 0, rotary = false;
    const turn = e => {
      const [x,y]=spot(c,e);
      let a=Math.atan2((y-60)/53,(x-120)/59)/Math.PI;
      if(a<.5)a+=2;
      return min+(max-min)*(a-.78)/1.44;
    };
    const move = e => { const v = clamp(read[key] ? read[key](c, e) : rotary ? turn(e) : start + (spot(c,e)[0]-from)/170*(max-min), min, max); shown[key] = v; set(key, v); draw(); };
    c.onpointerdown = e => { if (e.button) return; c.setPointerCapture(e.pointerId); held = key; from = spot(c, e)[0]; start = setup[key];
      const [x,y]=spot(c,e), radius=Math.hypot((x-120)/59,(y-60)/53);
      rotary=!read[key] && radius>.62 && radius<1.26;
      if (read[key] || rotary) move(e); };
    c.onpointermove = e => { if (held === key) move(e); };
    c.onlostpointercapture = () => { if (held === key) held = ''; };
    bindWheel(c, direction => set(key, setup[key] + direction * step));
  }
  for (const b of root.querySelectorAll('[data-wide]')) b.onclick = () => change(b.dataset.wide, +b.dataset.choice);
  for (const b of root.querySelectorAll('[data-drawer]')) b.onclick = () => { drawer = +b.dataset.drawer; show(setup, basic); };
  addEventListener('resize', draw);
  dress();
  return {
    dots, show, draw,
    language() { dress(); if (setup) show(setup, basic); },
    // The plane behind the car: colours from the skin and the room the car may fill, in page pixels.
    look() {
      const stage = at('.glass').getBoundingClientRect(), foot = at('.foot').getBoundingClientRect(), K = skins[name];
      return { ...K.plane, glass: !!K.glass, stage, room: { left: stage.left, right: stage.right, top: stage.top + 46, bottom: foot.top } };
    },
    reset() { for (const k in ANGLE) delete shown[k]; },
    tick(now) {
      const passed = now - time; time = now; if (!setup) return; let moved = false;
      for (const k in ANGLE) {
        if (k === held || shown[k] === undefined || shown[k] === setup[k]) continue;
        const left = (setup[k] - shown[k]) * -Math.exp(-passed / 55); shown[k] = Math.abs(left) < (ANGLE[k][1] - ANGLE[k][0]) * .002 ? setup[k] : setup[k] + left; moved = true;
      }
      if (moved) draw();
    },
    key(e) {
      const key = e.target.dataset?.control; if (!key || e.target !== controls[key]) return;
      const [min, max, step] = ANGLE[key], move = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
      if (move) { e.preventDefault(); set(key, setup[key] + move * step); } else if (e.key === 'Home') { e.preventDefault(); set(key, min); } else if (e.key === 'End') { e.preventDefault(); set(key, max); }
    },
  };
}
