import * as THREE from 'three';
import { t, onLanguageChange } from './i18n.js';
import { missingShadows } from './scene/HomePlace.js';

// Home page: the whole circuit from the air. A drone lifts off at the start line, climbs until everything is in the frame
// and circles. Drag to look around, wheel to go closer. The line of the road is drawn over the picture, so it can be
// followed behind houses and mountains, with a light that runs round it in racing direction.
const LIFT = 2.6, LAP = 14, ROUND = 75;           // seconds: take-off, one lap of the light, one circle of the drone
const FOV = 40;
// How far each place looks good from, how steep, which way it starts, and how much of its haze stays.
const LOOKS = {
  coaster: { far: 1.0, steep: .72, from: .5, haze: 1 },
  // 02 has the Milky Way. Where the drone faces it, it comes down, opens the lens and lifts its eyes: from .. lift.
  apex_gp: { far: 1.0, steep: .62, from: -.90, haze: .5, sky: { at: -.90, steep: .33, fov: 58, lift: .235 } },
  suzuka_gp: { far: 1.0, steep: .82, from: .6, haze: .3 },
  shadow: { far: 1.0, steep: .66, from: .4, haze: .45 },
  winter: { far: 1.0, steep: .74, from: .7, haze: .35 },
};

// Short names for the picture. The data of the first three circuits describes the objects on the desk they were laid around.
const NAMES = {
  coaster: ['Stand climb', 'Cat helix', 'Mic underpass', 'Lamp corkscrew', 'Mouse mat curve', ''],
  apex_gp: ['T1 hairpin climb', 'S-chicane', 'Stupa carousel', 'Parabolica overpass', 'Spoon hairpin', ''],
  suzuka_gp: ['T1-7 Esses', 'T8-11 Degner', 'T12-14 Spoon', '130R crossover', 'T16-18 Chicane', ''],
};

export function createDroneView({ camera, composer, renderer, scene, bokehPass, preview, surprised }) {
  const page = document.querySelector('.showcase-layout');
  const button = document.createElement('button');
  button.type = 'button'; button.id = 'open-drone';
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.500 10.500h5v3.500h-5zM9.500 11L6 7.500M14.500 11L18 7.500M9.500 13.500L6 17M14.500 13.500L18 17"/><path d="M3 7.500h6M15 7.500h6M3 17h6M15 17h6"/></svg><span></span>';
  const box = document.createElement('div');
  box.id = 'drone-view'; box.hidden = true;
  box.innerHTML = `<canvas aria-hidden="true"></canvas>
    <p><b></b><span></span></p>
    <div class="drone-bar"><small></small><button type="button" id="drone-event" aria-pressed="false"></button><button type="button" id="drone-close"></button></div>`;
  page.append(button, box);
  const canvas = box.querySelector('canvas'), pen = canvas.getContext('2d');
  const [name, facts] = [box.querySelector('b'), box.querySelector('p span')], hint = box.querySelector('small');
  const surprise = box.querySelector('#drone-event'), close = box.querySelector('#drone-close');

  let on = false, began = 0, now = 0, track = null, look = LOOKS.coaster, frame = null;
  let turn = 0, tilt = 0, zoom = 1, steer = 0, hand = -1e9, drag = null;
  const middle = new THREE.Vector3(), eye = new THREE.Vector3(), aim = new THREE.Vector3(), first = new THREE.Vector3(), p = new THREE.Vector3();
  let reach = .5, line = [], clear = .006, open = 0, lens = FOV;

  function measure(next) {
    track = next; look = LOOKS[track.id] ?? LOOKS.coaster;
    line = track.samples.map(s => new THREE.Vector3(...s.position));
    const bounds = new THREE.Box3().setFromPoints(line);
    bounds.getCenter(middle); reach = Math.hypot(bounds.max.x-bounds.min.x, bounds.max.z-bounds.min.z)/2;
  }
  function label() {
    button.querySelector('span').textContent = t('Full view'); button.title = t('See the whole circuit from a drone');
    close.textContent = t('Back · Esc'); hint.textContent = t('Drag to look around · wheel to zoom');
    surprise.textContent = t('Surprise scene');
    surprise.hidden = track?.id === 'coaster';
    if (track) { name.textContent = document.getElementById('home-track-name').textContent; facts.textContent = track.total_length_m.toFixed(2)+' m'; }
  }
  onLanguageChange(label);
  function show(value) {
    on = value; box.hidden = !on; page.classList.toggle('droning', on);
    preview?.(null); surprise.setAttribute('aria-pressed', String(!!surprised?.()));
    if (on) { began = -1; turn = tilt = steer = 0; zoom = 1; hand = -1e9; close.focus({ preventScroll: true }); } else button.focus({ preventScroll: true });
  }
  button.onclick = () => show(true);
  close.onclick = () => show(false);
  surprise.onclick = () => { const next = surprise.getAttribute('aria-pressed') !== 'true'; surprise.setAttribute('aria-pressed', String(next)); preview?.(next); };
  window.addEventListener('keydown', e => {
    if (!on) return;
    if (e.key === 'Escape') { e.preventDefault(); show(false); }
    if (!(['Enter', ' ', 'Tab'].includes(e.key) && box.contains(e.target))) e.preventDefault();
    e.stopImmediatePropagation();
    if (['Enter', ' '].includes(e.key) && box.contains(e.target)) { e.preventDefault(); e.target.click(); }
  }, true);
  canvas.onpointerdown = e => { canvas.setPointerCapture(e.pointerId); drag = [e.clientX, e.clientY]; };
  canvas.onpointermove = e => {
    if (!drag) return;
    steer -= (e.clientX-drag[0])*.005; tilt = THREE.MathUtils.clamp(tilt+(e.clientY-drag[1])*.003, -.38, .5);
    drag = [e.clientX, e.clientY]; hand = now;
  };
  canvas.onlostpointercapture = () => { drag = null; };
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoom = THREE.MathUtils.clamp(zoom*Math.exp(e.deltaY*.0011), .42, 1.35); hand = now; }, { passive: false });

  const ease = x => x*x*x*(x*(6*x-15)+10);
  function fly(time, state) {
    if (began < 0) { began = now = time; first.copy(state.position); }
    const dt = Math.min(.1, time-now); now = time;
    // It circles by itself and waits for a while after a hand has moved it.
    if (!drag && time-hand > 4) turn += dt*2*Math.PI/ROUND;
    const up = ease(Math.min(1, (time-began)/LIFT)), a = look.from+turn+steer;
    open = look.sky ? THREE.MathUtils.smoothstep(Math.cos(a-look.sky.at), -.1, .85) : 0;
    lens = camera.aspect < 1 ? 56 : THREE.MathUtils.lerp(FOV, look.sky?.fov ?? FOV, open*up);
    const steep = THREE.MathUtils.clamp(THREE.MathUtils.lerp(look.steep, look.sky?.steep ?? look.steep, open)+tilt, .16, 1.45);
    const wide = Math.min(1, camera.aspect/1.35), far = reach*look.far*zoom/(Math.tan(THREE.MathUtils.lerp(FOV, lens, .8)*Math.PI/360)*wide)*(1.02+.06*open);
    const flat = far*Math.cos(steep);
    eye.set(middle.x+flat*Math.sin(a), middle.y+far*Math.sin(steep), middle.z+flat*Math.cos(a));
    p.copy(first).addScaledVector(state.tangent, -.05); p.y += .03;
    camera.position.lerpVectors(p, eye, up); camera.position.y += Math.sin(up*Math.PI)*.05;
    aim.lerpVectors(first, middle, up);
    // Whatever hangs between the drone and the circuit, a ceiling lamp or a tower, is cut away.
    clear = Math.max(.006, (far-reach*1.3)*.86*up);
    camera.up.set(0, 1, 0); camera.lookAt(aim);
    if (open) camera.rotateX(look.sky.lift*open*up);
  }

  function draw(time) {
    const ratio = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
    if (canvas.width !== Math.round(W*ratio) || canvas.height !== Math.round(H*ratio)) { canvas.width = Math.round(W*ratio); canvas.height = Math.round(H*ratio); }
    pen.setTransform(ratio, 0, 0, ratio, 0, 0); pen.clearRect(0, 0, W, H);
    const fade = THREE.MathUtils.smoothstep(time-began, LIFT*.55, LIFT); if (!fade) return;
    const at = i => { p.copy(line[(i+line.length)%line.length]); p.y += .002; p.project(camera); return p.z < 1 ? [(p.x+1)*W/2, (1-p.y)*H/2] : null; };
    const points = line.map((_, i) => at(i)), n = points.length;
    const path = (from, count) => { let open = false; pen.beginPath(); for (let i = 0; i <= count; i++) { const q = points[(from+i+n)%n]; if (!q) { open = false; continue; } pen[open ? 'lineTo' : 'moveTo'](...q); open = true; } };
    pen.lineJoin = pen.lineCap = 'round'; pen.globalAlpha = fade;
    path(0, n); pen.strokeStyle = '#05070a80'; pen.lineWidth = 5; pen.stroke(); path(0, n); pen.strokeStyle = '#f2f6fac0'; pen.lineWidth = 1.8; pen.stroke();
    // The light: a long tail that thins out.
    const head = Math.floor((time-began)/LAP*n)%n, tail = Math.round(n*.11), hud = getComputedStyle(document.documentElement).getPropertyValue('--hud') || '#58ede7';
    for (let k = 0; k < 10; k++) { path(head-Math.round(tail*(1-k/10)), Math.ceil(tail/10)+1); pen.globalAlpha = fade*((k+1)/10)**1.6; pen.strokeStyle = hud; pen.lineWidth = 2+4*(k+1)/10; pen.stroke(); }
    pen.globalAlpha = fade;
    const spot = points[head]; if (spot) { pen.beginPath(); pen.arc(...spot, 4.5, 0, 7); pen.fillStyle = '#fff'; pen.shadowColor = hud; pen.shadowBlur = 16; pen.fill(); pen.shadowBlur = 0; }
    // Names stand above the road on a thin pole. Near ones step aside.
    pen.font = '600 14px "Segoe UI","Microsoft YaHei",sans-serif'; pen.textAlign = 'center'; pen.textBaseline = 'middle';
    const taken = [], marks = [{ i: 0, text: t('Start'), main: true }];
    for (const sector of track.sectors ?? []) {
      const of = track.samples.filter(s => s.sector === sector.id); if (!of.length || /Start|G915/i.test(sector.name)) continue;
      marks.push({ i: of[Math.floor(of.length/2)].index, text: t(NAMES[track.id]?.[sector.id-1] ?? sector.name) });
    }
    for (const mark of marks) {
      const q = points[mark.i]; if (!q) continue;
      const w = pen.measureText(mark.text).width+20; let y = q[1]-(mark.main ? 54 : 40);
      for (let tries = 0; tries < 6 && taken.some(o => Math.abs(o.x-q[0]) < (o.w+w)/2+6 && Math.abs(o.y-y) < 30); tries++) y -= 31;
      taken.push({ x: q[0], y, w });
      pen.beginPath(); pen.moveTo(...q); pen.lineTo(q[0], y+13); pen.strokeStyle = '#f2f6fa99'; pen.lineWidth = 1; pen.stroke();
      pen.beginPath(); pen.arc(...q, mark.main ? 4 : 2.6, 0, 7); pen.fillStyle = mark.main ? '#ff5a26' : '#f2f6fa'; pen.fill();
      pen.beginPath(); pen.roundRect(q[0]-w/2, y-13, w, 26, 6); pen.fillStyle = mark.main ? '#ff5a26' : '#0d1014c8'; pen.fill();
      pen.fillStyle = '#fff'; pen.fillText(mark.text, q[0], y+.5);
    }
  }

  label();
  return {
    get on() { return on; },
    close() { if (on) show(false); },
    // before(): moves the sky and the rain along with this camera.
    render(time, state, next, before) {
      if (next !== track || next.id !== track?.id) { measure(next); began = -1; turn = steer = tilt = 0; label(); }
      fly(time, state);
      const { fov, near } = camera, thick = scene.fog?.density;
      camera.fov = lens; camera.near = clear; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      if (thick) scene.fog.density = thick*look.haze;
      try {
        before?.(); missingShadows(scene);
        if (thick) scene.fog.density = scene.fog.density === thick*look.haze ? thick*look.haze : scene.fog.density*look.haze;
        bokehPass.uniforms.aperture.value = bokehPass.uniforms.maxblur.value = 0;
        composer.render(); draw(time);
      } finally {
        if (thick) scene.fog.density = thick;
        camera.fov = fov; camera.near = near; camera.updateProjectionMatrix();
      }
    },
  };
}
