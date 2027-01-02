// Auto test: a machine drives one fixed line with different kits, so the lap times differ by the kit and not by the driver.
// The line comes from the best lap already saved for the ghost. Only the line is reused. Each kit brakes for its own limits.
// It compares kits in Pro. It cannot judge feel, and its lap times are not meant to match a person's.
import { createKartPhysicsController } from './physics/KartPhysicsController.js';
import { fields, openWheel, parts, stock, tune } from './physics/Setup.js';
import { KMH } from './physics/Cars.js';
import { rearTyre } from './physics/Drift.js';

const PLACES = 1500, STEP = 1/60;
// How close to the limit the driver brakes. The average of three keeps one lucky brake press from deciding.
// It keeps a little room: brakes and bends share the same grip now, so a driver exactly on the limit slides.
export const MARGINS = [.90, .93, .96];

const place = (d, length) => Math.floor(((d%length+length)%length)/length*PLACES)%PLACES;

// Ghost frames are world positions, 30 a second. This turns them into the sideways offset at each place on the lap.
// Returns null when the frames do not belong to this circuit.
export function lineFromGhost(frames, game, length) {
  const line = Array(PLACES).fill(null), p = game.state.position.clone();
  const gap = d => game.sampleTrackAtArcLength(d).position.distanceToSquared(p);
  let at = null;
  for (const frame of frames) {
    p.fromArray(frame, 1);
    let from = at === null ? 0 : at-.01, to = at === null ? length : at+.03, best = from;
    for (let step = at === null ? .005 : .001; step > 1e-6; step /= 8) {
      let least = Infinity;
      for (let d = from; d <= to; d += step) { const g = gap(d); if (g < least) { least = g; best = d; } }
      from = best-step; to = best+step;
    }
    at = best;
    const road = game.sampleTrackAtArcLength(at), side = p.clone().sub(road.position).dot(road.right);
    if (gap(at) > .03**2) return null;
    line[place(at, length)] = side;
  }
  const known = line.map((v, i) => v === null ? -1 : i).filter(i => i >= 0);
  if (known.length < 100) return null;
  known.forEach((a, k) => {
    const b = known[(k+1)%known.length], n = (b-a+PLACES)%PLACES;
    for (let i = 1; i < n; i++) line[(a+i)%PLACES] = line[a]+(line[b]-line[a])*i/n;
  });
  return line;
}

// One flying lap. W stays down and only the brake key slows the car, as its designer drives.
function lap(game, length, edge, line, kit, margin, hits) {
  const s = game.state;
  game.clearTouchKeys(); game.setBrakeHeld(false);
  s.setup = tune(kit);
  game.resetToStart(); game.notifyLightsOut();
  game.setTouchKey('forward', true);
  let top = 0, brake = 0, held = false, flying = false;
  for (let i = 0; i < 12000 && s.lapTimes.length < 2; i++) {
    if (s.lapTimes.length === 1 && !flying) { flying = true; hits.n = 0; }
    const want = line ? Math.max(-edge, Math.min(edge, line[place(s.s+.012, length)])) : 0;
    const e = s.lateralOffset-want+.12*s.lateralVel, safe = game.safeSpeed(margin);
    game.setTouchKey('left', e > .0008);
    game.setTouchKey('right', e < -.0008);
    held = s.speed > safe*(held ? .99 : 1.01);
    game.setBrakeHeld(held);
    game.stepPhysics(STEP);
    if (flying) { top = Math.max(top, s.speed); if (held) brake += STEP; }
  }
  return { time: s.lapTimes[1], top: top*KMH, brake, hits: hits.n };
}

const same = (a, b) => Object.keys(stock).every(k => k === 'shot' || a[k] === b[k]); // no nitrous is used
// Stock, the kit on the car now, then that kit with one part changed at a time.
// Starting from the current kit matters: a front wing shows its worth only together with a big rear wing.
export function kitsToTest(current) {
  const now = Object.fromEntries(Object.keys(stock).map(k => [k, current[k]])), list = [{ ...stock }, now];
  for (const [key] of parts) for (const v of [0, 1, 2]) list.push({ ...now, [key]: v });
  // O has no front wing angles.
  for (const [key, , min, max] of fields) for (const step of { pitch: [-3, 3], plate: [-4, 4], wing: [-4, 4] }[key] ?? []) {
    if (key === 'wing' || openWheel(current.car)) list.push({ ...now, [key]: Math.min(max, Math.max(min, now[key]+step)) });
  }
  return list.filter((kit, i) => list.findIndex(k => same(k, kit)) === i);
}

// Runs in its own world. The car on the page, its records and its ghost are never touched.
export async function autoTest({ track, road, car, kits, frames, onStep = () => true }) {
  const game = await createKartPhysicsController(track, {}, road, false), length = track.total_length_m;
  const hits = { n: 0 }, edge = (track.track_width_m || .022)/2-.0032;
  try {
    game.onRailImpact(() => hits.n++);
    const line = frames ? lineFromGhost(frames, game, length) : null, rows = [];
    for (const kit of kits) {
      const laps = [];
      for (const m of MARGINS) {
        laps.push(lap(game, length, edge, line, { ...kit, car }, m, hits));
        if (await onStep((rows.length+laps.length/MARGINS.length)/kits.length) === false) return null;
      }
      const mean = k => laps.reduce((a, l) => a+l[k], 0)/laps.length;
      rows.push({ kit, time: mean('time'), top: Math.max(...laps.map(l => l.top)), brake: mean('brake'), hits: laps.reduce((a, l) => a+l.hits, 0) });
    }
    return { line: Boolean(line), rows };
  } finally { game.world.free(); }
}

// T: the same line, but this driver slides and sprays. Every setup is driven in two ways, because which flow is quicker
// depends on where it is sprayed: from the middle of a bend, or only once the bike is straight.
const TIGHT = 4, FROM = .4;          // 1/m of a bend worth sliding through, and the tank level it waits for before a spray
// Several drivers per setup, from careful to bold, short slides and long ones. One driver alone is a matter of luck.
const RIDERS = [.94, .98, 1.02].flatMap(margin => [3.5, 5].flatMap(tight => [1.4, 2].map(long => ({ margin, tight, long }))));

// How far through its bend each place on the lap is, 0 to 1. Outside the bends 2.
function bendProgress(game, length) {
  const inside = Array.from({ length: PLACES }, (_, i) => Math.abs(game.sampleTrackAtArcLength(i*length/PLACES).turn) > TIGHT);
  const out = Array(PLACES).fill(2), zero = inside.indexOf(false);
  for (let i = 0, from = -1; i <= PLACES; i++) {
    const here = i < PLACES && inside[(zero+i)%PLACES];
    if (here && from < 0) from = i;
    if (!here && from >= 0) { for (let k = from; k < i; k++) out[(zero+k)%PLACES] = (k-from)/(i-from); from = -1; }
  }
  return out;
}

function bikeLap(game, length, line, progress, kit, early, { margin, tight, long }, hits) {
  const s = game.state;
  game.clearTouchKeys(); game.setBrakeHeld(false); game.setNitroHeld(false);
  s.setup = tune(kit);
  game.resetToStart(); game.notifyLightsOut();
  const tyre = rearTyre(s.setup), grip = Math.sqrt(tyre.hold / tyre.grip);
  let rest = 0, open = false, flying = false;
  for (let i = 0; i < 12000 && s.lapTimes.length < 3; i++) {
    if (s.lapTimes.length === 1 && !flying) { flying = true; hits.n = 0; }
    const ahead = game.sampleTrackAtArcLength(s.s+Math.max(.02, s.speed*.12)).turn, bend = Math.abs(ahead) > tight ? Math.sign(ahead) : 0;
    const want = line ? line[place(s.s+.012, length)] : bend*.0045, e = s.lateralOffset-want+.12*s.lateralVel;
    const safe = game.safeSpeed(margin*(s.drift.on || bend ? grip : 1));
    let steer = e > .0008 ? -1 : e < -.0008 ? 1 : 0;
    if (s.drift.on && s.drift.time > long) rest = 24;
    if (rest > 0) rest--;
    else if (bend) {
      if (!s.drift.on) game.tapDrift();
      steer = s.drift.on && s.drift.dir === bend && bend*e > .0008 ? -bend : bend; // steering out opens the slide back onto the line
    }
    const at = progress[place(s.s, length)], level = s.nitro;
    if (level >= FROM) open = true; else if (level <= .02) open = false;
    let go = s.speed < safe, spray = go && at > 1 && s.speed < safe*.9;
    // The early sprayer accepts being a little over the limit, as a person does who trusts the bike.
    if (at <= 1) { spray = early && at >= .5 && s.speed < safe*1.1; go ||= spray && open; }
    const brake = !(spray && open) && s.speed > safe*1.03;
    game.setTouchKey('left', steer < 0); game.setTouchKey('right', steer > 0);
    game.setTouchKey('forward', go); game.setBrakeHeld(brake); game.setNitroHeld(spray && open);
    game.stepPhysics(STEP);
  }
  game.setNitroHeld(false); game.setBrakeHeld(false);
  return { time: (s.lapTimes[1]+s.lapTimes[2])/2, hits: hits.n/2 };
}

const bikeKeys = ['rearFriction', 'brakeSensitivity', 'shot'];
// The setup on the bike now, then one of its three settings changed at a time.
export function bikeKitsToTest(current) {
  const now = Object.fromEntries(bikeKeys.map(k => [k, current[k]])), list = [now];
  for (const [key, values] of [['shot', [60, 75, 100, 125, 150]], ['rearFriction', [80, 100, 120, 150]], ['brakeSensitivity', [70, 100, 130]]])
    for (const v of values) list.push({ ...now, [key]: v });
  return list.filter((kit, i) => list.findIndex(k => bikeKeys.every(x => k[x] === kit[x])) === i);
}

export async function bikeTest({ track, road, kits, frames, onStep = () => true }) {
  const game = await createKartPhysicsController(track, {}, road, false), length = track.total_length_m, hits = { n: 0 };
  try {
    game.onRailImpact(() => hits.n++);
    const line = frames ? lineFromGhost(frames, game, length) : null, progress = bendProgress(game, length), rows = [];
    for (const kit of kits) {
      const row = { kit };
      for (const way of ['bend', 'exit']) {
        const laps = [];
        for (const rider of RIDERS) laps.push(bikeLap(game, length, line, progress, { ...kit, car: 5 }, way === 'bend', rider, hits));
        const done = laps.filter(l => Number.isFinite(l.time)), mean = k => done.reduce((a, l) => a+l[k], 0)/done.length;
        row[way] = { time: mean('time'), hits: mean('hits'), laps: done.length };
        if (await onStep((rows.length+(way === 'bend' ? .5 : 1))/kits.length) === false) return null;
      }
      rows.push(row);
    }
    return { line: Boolean(line), rows };
  } finally { game.world.free(); }
}
