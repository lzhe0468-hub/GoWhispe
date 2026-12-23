import * as THREE from 'three';
import { themes } from '../theme.js';

/* Home display "Command wall": a dark control room with one curved LED wall. The wall runs a radar over the
   chosen circuit. Everything it shows is real: the circuit's line, height and banking from its samples. */
const DARK = 0x090a0c;
const W = 4.9, H = 1.72, MID = -.88, BASE = .5, BACK = -2.35, BEND = .055;   // wall, in metres of the set
const PX = 600, CW = W * PX, CH = H * PX;                                      // its drawing
const RADAR = [1020, 560];                                                   // centre of the sweep on the drawing
const glsl = 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}';
const SANS = '"Segoe UI Variable Display","Segoe UI",Arial,sans-serif', RACE = '"GoWhispe Race","Segoe UI",Arial,sans-serif';

// off: how far left or right of the wall's middle the piece hangs.
function curved(width, height, off = 0) {
  const g = new THREE.PlaneGeometry(width, height, 64, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, BEND * (p.getX(i) + off) ** 2);
  return g;
}

// Red holds the circuit, green the instruments, blue the lettering. The shader gives each its colour and glow.
function draw(track) {
  const canvas = document.createElement('canvas'); canvas.width = CW; canvas.height = CH;
  const g = canvas.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, CW, CH);
  g.globalCompositeOperation = 'lighter'; g.lineJoin = g.lineCap = 'round';
  const [cx, cy] = RADAR, edge = 2040;
  const grid = (a) => { g.strokeStyle = g.fillStyle = `rgb(0,${Math.round(a * 255)},0)`; };
  const ink = (a) => { g.fillStyle = `rgb(0,0,${Math.round(a * 255)})`; };
  g.save(); g.beginPath(); g.rect(40, 150, edge - 40, CH - 150); g.clip();
  // Range rings, cross hair and a bearing scale.
  g.lineWidth = 3;
  for (const [r, a] of [[170, .3], [340, .3], [510, .3], [680, .3], [850, .22], [1020, .16]]) { grid(a); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke(); }
  grid(.24); g.beginPath(); g.moveTo(40, cy); g.lineTo(edge, cy); g.moveTo(cx, 150); g.lineTo(cx, CH); g.stroke();
  grid(.12); g.beginPath(); for (const s of [-1, 1]) for (const k of [-1, 1]) { g.moveTo(cx, cy); g.lineTo(cx + s * 1100, cy + k * 1100); } g.stroke();
  for (let d = 0; d < 360; d += 5) {
    const a = d * Math.PI / 180, r = 680, long = d % 30 ? (d % 10 ? 10 : 18) : 32;
    grid(d % 30 ? .4 : .75); g.lineWidth = d % 30 ? 3 : 5;
    g.beginPath(); g.moveTo(cx + r * Math.sin(a), cy - r * Math.cos(a)); g.lineTo(cx + (r + long) * Math.sin(a), cy - (r + long) * Math.cos(a)); g.stroke();
    if (d % 30 === 0) { grid(.7); g.font = `600 30px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(d).padStart(3, '0'), cx + (r + 66) * Math.sin(a), cy - (r + 66) * Math.cos(a)); }
  }
  g.restore();

  // Circuit.
  const P = track.samples.map((s) => s.position), side = (k) => [Math.min(...P.map((p) => p[k])), Math.max(...P.map((p) => p[k]))];
  const [x0, x1] = side(0), [y0, y1] = side(1), [z0, z1] = side(2);
  const scale = Math.min(1560 / (x1 - x0), 620 / (z1 - z0));
  const line = P.map(([x, , z]) => [cx + (x - (x0 + x1) / 2) * scale, cy - 10 + (z - (z0 + z1) / 2) * scale]);
  const path = () => { g.beginPath(); line.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); };
  g.shadowColor = '#f00'; g.shadowBlur = 46; g.strokeStyle = 'rgb(120,0,0)'; g.lineWidth = 14; path(); g.stroke();
  g.shadowBlur = 0; g.strokeStyle = '#f00'; g.lineWidth = 11; path(); g.stroke();

  // Right column: height range, steepest banking and the lap's elevation profile.
  const L = 2150, R = CW - 70;
  grid(.4); g.lineWidth = 3; g.beginPath(); g.moveTo(edge + 40, 246); g.lineTo(edge + 40, CH - 60); g.stroke();
  g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  const label = (text, x, y) => { grid(1); g.font = `600 34px ${SANS}`; g.fillText(text, x, y); };
  const number = (value, unit, x, y) => {
    ink(1); g.font = `600 92px ${SANS}`; g.fillText(value, x, y);
    const gap = g.measureText(value).width + 14; ink(.6); g.font = `600 42px ${SANS}`; g.fillText(unit, x + gap, y);
  };
  label('HEIGHT RANGE', L, 292); number(((y1 - y0) * 100).toFixed(1), 'cm', L, 386);
  label('MAX BANK', L, 470); number(Math.max(...track.samples.map((s) => Math.abs(s.bank_deg))).toFixed(0), '°', L, 564);
  label('ELEVATION', L, 648);
  const top = 690, low = 850, rise = P.map((p, i) => [L + i / (P.length - 1) * (R - L), low - (p[1] - y0) / (y1 - y0 || 1) * (low - top)]);
  g.beginPath(); rise.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.lineTo(R, low + 22); g.lineTo(L, low + 22); g.closePath(); grid(.22); g.fill();
  g.beginPath(); rise.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.strokeStyle = '#f00'; g.lineWidth = 7; g.stroke();

  const map = new THREE.CanvasTexture(canvas); map.anisotropy = 8;
  return { map, line, rise };
}

const SLOGAN = 'OUTRUN YOUR GHOST';
// The words hidden in the name, then the name.
const WORDS = ['GO', 'WHISPER', 'WHIP', 'GHOST', 'GOWHISPE'];
function tickerMap() {
  const canvas = document.createElement('canvas'); canvas.width = 2048; canvas.height = 64;
  const g = canvas.getContext('2d'); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.font = `42px ${RACE}`;
  const widths = WORDS.map((word) => g.measureText(word).width), gap = (2048 - widths.reduce((a, b) => a + b)) / WORDS.length;
  let x = gap / 4;
  WORDS.forEach((word, i) => {
    g.fillText(word, x, 34);
    // A slanted bar halfway to the next word.
    const m = x + widths[i] + gap / 2;
    g.globalAlpha = .55; g.beginPath(); g.moveTo(m + 3, 18); g.lineTo(m + 11, 18); g.lineTo(m - 3, 48); g.lineTo(m - 11, 48); g.fill(); g.globalAlpha = 1;
    x += widths[i] + gap;
  });
  const map = new THREE.CanvasTexture(canvas); map.wrapS = THREE.RepeatWrapping; map.anisotropy = 8;
  return map;
}
function sloganMap() {
  const canvas = document.createElement('canvas'); canvas.width = 2400; canvas.height = 220;
  const g = canvas.getContext('2d'); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'center';
  let size = 230; do g.font = `${size -= 4}px ${RACE}`; while (g.measureText(SLOGAN).width > 2360);
  g.fillText(SLOGAN, 1200, 116);
  const map = new THREE.CanvasTexture(canvas); map.anisotropy = 8;
  return map;
}

const SIZE = .84;   // the car, against the wall
export function createHomeWall(renderer, environment, tracks) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(DARK); scene.environment = environment; scene.environmentIntensity = .55;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x101114, .5));
  const glow = new THREE.DirectionalLight(0xffffff, 1.6); glow.position.set(-1.4, 1.5, -3); scene.add(glow);   // light of the wall on the car's back
  for (const [color, power, x, y, z] of [[0xffffff, 2.5, 2.4, 4.2, 3], [0xdfe6ff, .9, -4, 1.6, 2.4]]) {
    const l = new THREE.DirectionalLight(color, power); l.position.set(x, y, z); scene.add(l);
  }
  const tint = { value: new THREE.Color() }, time = { value: 0 }, map = { value: null }, spot = { value: new THREE.Vector2() }, words = { value: null };
  const set = new THREE.Group();

  const room = new THREE.Mesh(new THREE.PlaneGeometry(26, 8), new THREE.ShaderMaterial({
    uniforms: { tint }, vertexShader: glsl,
    fragmentShader: `varying vec3 w;uniform vec3 tint;void main(){
      float y=abs(w.y);vec2 d=max(abs(vec2(w.x-(${MID}),y-${(BASE + H / 2).toFixed(3)}))-vec2(${W / 2},${H / 2}),0.);
      float seam=smoothstep(.5,.495,abs(fract(w.x/1.4)-.5));
      gl_FragColor=vec4((vec3(.012,.0125,.015)+tint*.055*exp(-length(d)*2.6))*mix(.5,1.,seam),1.);
      #include <colorspace_fragment>
    }`,
  }));
  room.position.set(0, 4, BACK - .28); set.add(room);

  // Frame of the wall and the wall itself.
  const metal = new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: .5, metalness: .6, side: THREE.DoubleSide });
  const frame = new THREE.Mesh(curved(W + .09, H + .09), metal); frame.position.set(MID, BASE + H / 2, BACK - .03); set.add(frame);
  const screen = new THREE.Mesh(curved(W, H), new THREE.ShaderMaterial({
    uniforms: { tint, time, map, spot, words },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 u;uniform vec3 tint;uniform float time;uniform sampler2D map,words;uniform vec2 spot;
      const vec2 size=vec2(${CW.toFixed(1)},${CH.toFixed(1)});
      void main(){
        vec2 p=vec2(u.x,1.-u.y)*size,d=p-vec2(${RADAR.map((n) => n.toFixed(1))});
        vec3 k=texture2D(map,u).rgb;
        float r=length(d),field=step(p.x,2040.)*step(150.,p.y)*smoothstep(1180.,900.,r);
        // The beam turns clockwise; what it has passed glows on and fades.
        float behind=fract(time*.11-atan(d.x,-d.y)/6.2831853);
        float trail=exp(-behind*5.5)*field,beam=smoothstep(2.6,0.,behind*6.2831853*r)*field*step(4.,r);
        vec3 col=vec3(.0055,.0065,.0085)+tint*.016;
        col+=tint*trail*.12+mix(tint,vec3(1.),.35)*beam*.5;
        col+=tint*k.g*(.3+trail*.75);
        col+=mix(tint,vec3(1.),.22*k.r)*k.r*(p.x<2040.?.62+trail*.75:.85);
        col+=vec3(.86,.88,.9)*k.b*.82;
        // The car's echo.
        float e=length(p-spot),pulse=fract(time*.7);
        col+=vec3(1.)*smoothstep(15.,11.,e)+mix(tint,vec3(1.),.4)*(exp(-e*e/900.)*.7+smoothstep(4.,0.,abs(e-14.-pulse*60.))*(1.-pulse));
        // Running text along the lower edge.
        float row=(p.y-960.)/60.;
        if(row>0.&&row<1.){float t=texture2D(words,vec2((p.x+time*70.)/1920.,1.-row)).a;col=tint*.05+mix(tint,vec3(1.),.55)*t*.62;}
        // LED modules: fine dots while they can be resolved, and the joints between cabinets.
        vec2 dot_=abs(fract(p/6.)-.5);float fine=clamp(1.-fwidth(p.x)/3.,0.,1.);
        col*=1.-fine*.5*smoothstep(.28,.5,max(dot_.x,dot_.y));
        vec2 j=abs(fract(p/vec2(${(CW / 8).toFixed(2)},${(CH / 4).toFixed(2)}))-.5)*vec2(${(CW / 8).toFixed(2)},${(CH / 4).toFixed(2)});
        vec2 joint=smoothstep(vec2(${(CW / 16 - 4).toFixed(2)},${(CH / 8 - 4).toFixed(2)}),vec2(${(CW / 16 - 1).toFixed(2)},${(CH / 8 - 1).toFixed(2)}),j);
        col*=1.-.42*max(joint.x,joint.y);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  }));
  screen.position.set(MID, BASE + H / 2, BACK); set.add(screen);

  // The slogan stands in front of the wall's upper edge, so it covers part of the frame.
  const slogan = new THREE.Mesh(curved(3.1, 3.1 * 220 / 2400, -.42), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, toneMapped: false }));
  slogan.position.set(MID - .42, BASE + H - .02, BACK + .07);
  const cover = new THREE.Mesh(curved(3.1, 3.1 * 220 / 2400, -.42), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, depthWrite: false, opacity: .8 }));
  cover.position.set(MID - .402, BASE + H - .042, BACK + .035);
  cover.renderOrder = 1; slogan.renderOrder = 2; set.add(cover, slogan);

  // Desks of the crew in front of the wall, seen as dark shapes with lit edges.
  const lit = new THREE.MeshBasicMaterial({ toneMapped: false });
  for (const [x, turn] of [[-3.05, .3], [-1.9, .14], [1.35, -.2]]) {
    const desk = new THREE.Group(); desk.position.set(x, 0, BACK + .62); desk.rotation.y = turn;
    const top = new THREE.Mesh(new THREE.BoxGeometry(.98, .035, .3), metal); top.position.y = .3; desk.add(top);
    const body = new THREE.Mesh(new THREE.BoxGeometry(.9, .29, .2), metal); body.position.y = .145; desk.add(body);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(.98, .008, .004), lit); strip.position.set(0, .29, .152); desk.add(strip);
    for (const m of [-.25, .25]) { const s = new THREE.Mesh(new THREE.BoxGeometry(.4, .2, .015), metal); s.position.set(m, .44, .02); s.rotation.y = -m * .4; desk.add(s); }
    set.add(desk);
  }
  scene.add(set);
  const low = set.clone(); low.scale.y = -1; scene.add(low);

  const turnFloor = { value: 0 };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { tint, turn: turnFloor }, vertexShader: glsl,
    fragmentShader: `varying vec3 w;uniform vec3 tint;uniform float turn;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){
        float c=cos(turn),s=sin(turn);vec2 p=vec2(c*(w.x-.1)-s*w.z,s*(w.x-.1)+c*w.z);
        float under=1.-smoothstep(.45,1.2,length(p/vec2(.66,1.2))/${SIZE});
        float worn=n(w.xz*1.7)*.6+n(w.xz*5.)*.4;
        float lit=exp(-length((w.xz-vec2(${MID},${BACK}))*vec2(.42,.6)));
        vec3 col=mix(vec3(.013,.014,.017),vec3(.028,.03,.035),worn)+tint*lit*.075;
        col*=1.-.88*under;
        gl_FragColor=vec4(col,mix(.88,.7,smoothstep(.3,.7,worn))+.22*under);
        #include <colorspace_fragment>
      }`,
  }));
  floor.renderOrder = -10; scene.add(floor);

  const stand = new THREE.Group(); stand.scale.setScalar(SIZE); stand.position.x = .1; scene.add(stand);

  const drawn = {};
  const byId = Object.fromEntries(tracks.map(({ data }) => [data.id, data]));
  // The race lettering is a web font; draw again once it is there.
  function letter() { words.value = tickerMap(); slogan.material.map = cover.material.alphaMap = null; slogan.material.map = cover.material.map = sloganMap(); slogan.material.needsUpdate = cover.material.needsUpdate = true; }
  letter();
  document.fonts.load('200px "GoWhispe Race"', SLOGAN).then(letter);

  const camera = new THREE.PerspectiveCamera(30, 1, .1, 60), REST = -.5, FOV = 27.5;
  return function renderWall(car, reflection, size, now, trackId, turn) {
    const aspect = size.x / size.y, wide = aspect > 1.2;
    const plan = drawn[trackId] ??= draw(byId[trackId]);
    if (car.parent !== stand) stand.add(car, reflection);
    car.rotation.y = reflection.rotation.y = turnFloor.value = REST + turn + (wide ? 0 : .22);
    reflection.visible = true;
    time.value = now; tint.value.set(themes[trackId].main); lit.color.copy(tint.value).multiplyScalar(.8);
    glow.color.copy(tint.value).lerp(new THREE.Color(0xffffff), .45);
    map.value = plan.map;
    const at = now * 110 % plan.line.length, i = Math.floor(at), a = plan.line[i], b = plan.line[(i + 1) % plan.line.length];
    spot.value.set(a[0] + (b[0] - a[0]) * (at - i), a[1] + (b[1] - a[1]) * (at - i));
    camera.aspect = aspect;
    camera.fov = aspect >= 1.55 ? FOV : 2 * Math.atan(Math.tan(FOV * Math.PI / 360) * 1.55 / aspect * (aspect < 1 ? .74 : 1)) * 180 / Math.PI;
    // A tall page looks from further right, which brings the wall in behind the car.
    camera.position.set(wide ? .7 : 1.9, .55, wide ? 5.1 : 4.8); camera.lookAt(0, .7, 0); camera.updateProjectionMatrix();
    if (wide) camera.projectionMatrix.elements[8] -= .24;
    camera.projectionMatrix.elements[9] += wide ? .04 : aspect < .6 ? -.2 : .02;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    renderer.setScissorTest(false); renderer.setViewport(0, 0, size.x, size.y);
    renderer.render(scene, camera);
  };
}
