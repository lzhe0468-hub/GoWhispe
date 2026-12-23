import {fitAero,tune} from './physics/Setup.js';
import { t, onLanguageChange } from './i18n.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const prefix = 'deskrace.ghost.v1.';
const cache = new Map();
function read(key) {
  if (cache.has(key)) return cache.get(key);
  try { return localStorage.getItem(prefix + key); }
  catch { return cache.get(key); }
}
function save(key, value) {
  try { localStorage.setItem(prefix + key, value); cache.delete(key); return true; }
  catch { cache.set(key,value); return false; }
}

function loadLap(track) {
  try {
    const lap = JSON.parse(read(track));
    if (lap.time > 2.5 && Array.isArray(lap.frames) && lap.frames.length >= 2 &&
        lap.frames[0][0] === 0 && lap.frames.at(-1)[0] === lap.time &&
        lap.frames.every((f,i,a) => Array.isArray(f) && f.length === 8 && f.every(Number.isFinite) &&
          (!i || f[0] > a[i-1][0]) && Math.abs(Math.hypot(...f.slice(4))-1) < 0.001)) return lap;
  } catch { /* Missing or damaged record. */ }
  return null;
}

// Bake solid parts once. No lights, particle emitters, shadows or physics bodies.
function hologram(chassis) {
  chassis.updateWorldMatrix(true,true);
  const inverse = chassis.matrixWorld.clone().invert();
  const parts = [];
  chassis.traverseVisible(part => {
    if (!part.isMesh || part.material.transparent || part.material.isShaderMaterial) return;
    const geo = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
    for (const name in geo.attributes) if (!['position','normal'].includes(name)) geo.deleteAttribute(name);
    parts.push(geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse,part.matrixWorld)));
  });
  const mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.ShaderMaterial({
    transparent:true, depthWrite:false,
    vertexShader:`
      varying float edge;
      void main(){
        vec4 p = modelViewMatrix * vec4(position,1.);
        edge = pow(1. - abs(dot(normalize(normalMatrix*normal),normalize(p.xyz))),2.);
        gl_Position = projectionMatrix*p;
      }`,
    fragmentShader:`
      varying float edge;
      void main(){
        gl_FragColor = vec4(.05+edge*.55,1.25,2.,.16+.35*edge+.05*sin(gl_FragCoord.y*1.65));
        #include <colorspace_fragment>
      }`
  }));
  mesh.name = 'Best lap ghost';
  mesh.visible = false;
  return mesh;
}

export function createBestLapGhost(kart, controls, initialTrack, state) {
  const template=kart.chassisGroup.clone();
  template.visible=true;
  const mesh = hologram(template);
  function syncKit(lap){
    fitAero(template,tune(lap?.setup));
    const next=hologram(template);
    mesh.geometry.dispose();
    mesh.geometry=next.geometry;
    next.material.dispose();
  }
  mesh.scale.copy(kart.kartRoot.scale);
  const p = new THREE.Vector3(), q = new THREE.Quaternion();
  let enabled = read('enabled') === '1';
  let track, best, epoch, completed, frames, cursor, temporary, interval;
  function refresh() {
    for (const button of controls) {
      button.setAttribute('aria-checked', String(enabled));
      button.querySelector('small').textContent = (best ? best.time.toFixed(3)+' s' : t('No record')) +
        (temporary ? ' · '+t('Session only') : '');
    }
  }
  function toggle() {
    enabled = !enabled;
    save('enabled',enabled ? '1':'0');
    if (!enabled) mesh.visible = false;
    refresh();
  }
  for (const button of controls) button.addEventListener('click',toggle);

  function begin(s) {
    epoch = s.lapEpoch;
    completed = s.lapTimes.length;
    cursor = 0;
    interval = 1/30;
    frames = s.lapEligible ? [[0,...s.position.toArray(),...s.quaternion.toArray()]] : [];
    mesh.visible = false;
  }
  function select(id,s) {
    track = id;
    best = loadLap(track);
    if(best)syncKit(best);
    temporary = cache.has(track);
    begin(s);
    refresh();
  }
  select(initialTrack,state);
  onLanguageChange(refresh);

  function update(s) {
    if (epoch !== s.lapEpoch) begin(s);
    mesh.visible = false;
    if (s.autopilot || s.countdownLocked || s.victoryCruise) return;
    const crossed = completed !== s.lapTimes.length;
    const time = crossed ? s.lastLapTime : s.currentLapTime;
    if (frames.length && (crossed || time-frames.at(-1)[0] >= interval-1e-7)) {
      const body = kart.chassisGroup;
      p.copy(body.position).multiply(mesh.scale).applyQuaternion(s.quaternion).add(s.position);
      q.copy(s.quaternion).multiply(body.quaternion).normalize();
      frames.push([time,...p.toArray(),...q.toArray()]);
      // Bound storage for long laps while retaining the full interval.
      if (frames.length > 3600) {
        frames = frames.filter((_,i)=>i%2===0);
        interval *= 2;
      }
    }
    if (crossed) {
      if (s.lastLapValid && frames.length > 1 && (!best || time < best.time)) {
        const stored = loadLap(track);
        if (stored && stored.time <= time) best = stored;
        else {
          best = { time, frames, setup:s.setup };
          temporary = !save(track,JSON.stringify(best));
        }
        syncKit(best);
        refresh();
      }
      begin(s);
      if (frames.length) frames[0] = [0,...p.toArray(),...q.toArray()];
    }
    const t = s.currentLapTime;
    if (!enabled || !best || !s.lapEligible || !s.raceClockActive || s.raceFinished || t > best.time) return;
    const a = best.frames;
    while (cursor < a.length-2 && a[cursor+1][0] < t) cursor++;
    const left = a[cursor], right = a[cursor+1];
    const u = (t-left[0])/(right[0]-left[0]);
    mesh.position.fromArray(left,1).lerp(p.fromArray(right,1),u);
    mesh.quaternion.fromArray(left,4).slerp(q.fromArray(right,4),u);
    mesh.visible = true;
  }
  return {mesh,select,update,toggle,get best(){return best}};
}
