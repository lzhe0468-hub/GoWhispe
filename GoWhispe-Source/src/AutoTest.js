// Auto test: a machine drives one fixed line with different kits, so the lap times differ by the kit and not by the driver.
// The line comes from the best lap already saved for the ghost. Only the line is reused. Each kit brakes for its own limits.
// It compares kits in Pro. It cannot judge feel, and its lap times are not meant to match a person's.
import { createKartPhysicsController } from './physics/KartPhysicsController.js';
import { fields, openWheel, parts, stock, tune } from './physics/Setup.js';
import { KMH } from './physics/Cars.js';

const PLACES = 1500, STEP = 1/60;
// How close to the limit the driver brakes. The average of three keeps one lucky brake press from deciding.
export const MARGINS = [.94, .97, 1];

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
