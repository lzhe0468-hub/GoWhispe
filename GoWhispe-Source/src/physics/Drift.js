// The two-wheeler T: leaning, drifting and the nitrous it earns. No other car uses this file.
// Arcade tuning, chosen for feel. Not measured vehicle data.
//
// Tap the drift key, then steer into a bend: the rear steps out and stays out while the steering is held. Steering the
// other way opens the line, and swaps sides once the road has turned the other way. Letting go straightens the bike.
// A clean finish turns what was earned into nitrous. Touching the rail loses it.

import { PEDAL, KMH } from './Cars.js';

// Rear tyre of the kit. hold: how much more cornering a slide allows. angle: how far the rear steps out, in radians.
// scrub: speed lost per second at full angle. charge: how fast the slide earns nitrous.
export const tyres = [
  { hold: 1.14*1.36, angle: .36, scrub: .42, charge: .7 },
  { hold: 1.14, angle: .48, scrub: .30, charge: 1 },
  { hold: 1.14*.72, angle: .62, scrub: .18, charge: 2 },
];
// Relative game settings, not measured coefficients. Keep the original stock point.
export const LEAN_MAX = .79; // stock upright-to-bank limit in radians
const curves = Array.from({length:71}, (_,i) => {
  // Beyond 120% cornering and steering stay fixed. A drift drags more and earns less nitrous, down to half at 150%.
  const extra = Math.max(0, i-40)/30;
  const x = Math.min(1,(i-20)/20), side = tyres[x<0?2:0];
  const mix = k => tyres[1][k] + Math.abs(x)*(side[k]-tyres[1][k]);
  // Scale lateral capacity and the tangent of the lean limit together.
  // Keep the stock drift bonus, without changing the brake force.
  const hold=mix('hold'), grip=hold/tyres[1].hold;
  return {hold, grip, lean:x===0?LEAN_MAX:Math.atan(Math.tan(LEAN_MAX)*grip), angle:mix('angle'), scrub:mix('scrub')+.36*extra, charge:mix('charge')-.2*extra,
    start:.24+.06*x, recovery:5+2*x, exitResponse:.6*x};
});
export const rearTyre = setup => curves[(setup.rearFriction ?? (120-20*(setup.slip ?? 1)))-80];
// Seconds from touching the brake to full force. 100 % is what 130 % was up to 2.3.2. The force itself never changes.
export const brakeTravel = setup => PEDAL * 2 ** ((70 - (setup.brakeSensitivity ?? 100)) / 50);
// What the rider feels right now: 1 is the push of a half full tank at stock. The shove after a clean slide counts as well.
export const punch = state => state.spraying ? state.setup.thrust / 1.5 * state.tankPush : state.boostActive > 0 ? .55 : 0;
// A tyre has one lot of grip. What pushes the bike forward is not there for the bend: the circle of forces, as a game setting.
const SHARE = .4;
export const gripLeft = push => Math.sqrt(1 - Math.min(.95, SHARE * push) ** 2);
const ARM = .9;                     // seconds a tap waits for the steering
const STOP = .14;                   // share of top speed needed to keep a slide
const LET_GO = .16, SWAP = .10;     // seconds without steering before it ends, and of opposite steering before it swaps
const STRAIGHT = .32;               // seconds without a bend before the bike stands up by itself
const EARN = .14;                   // reference tank per second in a proper bend
const FIRST = .3;                   // nitrous on the grid. The rest has to be earned.

export const freshDrift = () => ({ armed: 0, on: false, dir: 0, time: 0, idle: 0, counter: 0, flat: 0, charge: 0, chain: 0, last: 0, result: 0 });
export function resetBike(state) { state.drift = freshDrift(); state.lean = { angle: 0, rate: 0 }; state.nitro = FIRST; }
export function tapDrift(state) { if (state.drift && !state.drift.on) state.drift.armed = ARM; }

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function finish(state, clean) {
  const d = state.drift;
  if (!d.on) return;
  d.on = false; d.armed = 0;
  const good = clean && d.time > .35; // with a full tank there is nothing to add, but it is still a clean slide
  d.last = good ? d.charge : 0;
  d.result = good ? 1 : -1; // shown by the page, which sets it back to 0
  if (good) {
    state.nitro = Math.min(1, state.nitro + d.last);
    state.boostActive = Math.max(state.boostActive, Math.min(.62, .22 + .24 * d.time));
  }
  d.charge = 0; d.time = 0; d.chain = 0;
}
// The rail ends a slide and takes what it had earned.
export const failDrift = state => finish(state, false);

// Before the speed step. Returns how much more cornering the tyres hold right now.
export function driftHold(state, setup) { return state.drift?.on ? rearTyre(setup).hold : rearTyre(setup).grip; }

export function stepDrift(state, { dt, steer, turn, top, setup, live }) {
  const d = state.drift, tyre = rearTyre(setup), pace = Math.abs(state.speed) / top;
  d.armed = Math.max(0, d.armed - dt);
  if (!live) { if (d.on) finish(state, false); return; }
  if (!d.on) {
    if (d.armed > 0 && steer && pace > tyre.start) {
      Object.assign(d, { on: true, dir: steer, time: 0, idle: 0, counter: 0, flat: 0, charge: 0, chain: 1, armed: 0 });
      state.hopVel = Math.max(state.hopVel, .0045);
    }
    return;
  }
  d.time += dt;
  d.idle = steer ? 0 : d.idle + dt;
  d.counter = steer === -d.dir ? d.counter + dt : 0;
  d.flat = d.dir * turn > .9 ? 0 : d.flat + dt;
  // A bend the other way: swing across and keep what was earned.
  if (d.counter > SWAP && d.dir * turn < .3) { d.dir = -d.dir; d.counter = 0; d.flat = 0; d.time = Math.min(d.time, 1); d.chain++; }
  if (d.idle > LET_GO || d.flat > STRAIGHT || pace < STOP) { finish(state, true); return; }
  const bend = clamp(d.dir * turn / 2.2, .2, 1), angle = Math.abs(state.driftAngle);
  // Only scale newly earned charge. No change to tank consumption or the clean exit boost.
  const fast = clamp((Math.abs(state.speed) * KMH - 150) / 100, 0, 1);
  const earnScale = 1 - .25 * fast;
  d.charge = Math.min(1 - state.nitro, d.charge + EARN * tyre.charge * clamp(pace / .6, 0, 1.15) * bend * clamp(angle / tyre.angle, 0, 1) * dt * earnScale);
  // Holding on for too long costs more and more speed.
  state.speed -= state.speed * tyre.scrub * clamp(angle / tyre.angle, 0, 1.3) * (1 + Math.max(0, d.time - 1.6) * .8) * dt;
}

// Heading of the path, positive to the left, and the angle of the body on top of it.
export function driftYaw(state, { steer, apex, dt, setup }) {
  const d = state.drift, tyre = rearTyre(setup);
  const want = d.on ? -d.dir * tyre.angle * (steer === d.dir ? 1 : steer ? .45 : .7) : 0;
  state.driftAngle += (want - state.driftAngle) * (1 - Math.exp(-(d.on ? 6.5 : tyre.recovery) * dt));
  if (!d.on) return null;
  if (steer === d.dir) return -d.dir * .18 * clamp((apex - d.dir * state.lateralOffset) / .0045, -.4, 1);
  return d.dir * (steer ? .13 : .03);
}

// The body shows the grip: the angle is the share of the cornering limit in use. It swings over, it does not snap.
export function stepLean(state, { dt, steer, load, bank, setup, basic }) {
  const d = state.drift, still = clamp(Math.abs(state.speed) / .03, 0, 1);
  const limit = rearTyre(setup).lean;
  let want = clamp(load + .30 * steer, -1, 1) * limit;
  if (d.on) want = d.dir * Math.max(.42 * (limit / LEAN_MAX), Math.abs(want) * .86);
  want = clamp(want - bank * .5, -limit, limit) * still;
  const w = basic ? 10.5 : 8.5, n = Math.ceil(dt * 120), s = state.lean;
  for (let i = 0; i < n; i++) { s.rate += ((want - s.angle) * w * w - 1.75 * w * s.rate) * dt / n; s.angle += s.rate * dt / n; }
  if (Math.abs(s.angle)>limit) { s.angle=Math.sign(s.angle)*limit; s.rate=0; }
}
