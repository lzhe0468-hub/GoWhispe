// Two answers for T's laboratory, worked out with the same numbers the race uses:
// how far through a bend the nitrous can be opened, and how quick it is off the line.
import { performance, cornerSpeed, overLimit, brakeForce, KMH } from './Cars.js';
import { rearTyre, gripLeft } from './Drift.js';
import { tankPush } from './Setup.js';

const DT = 1/240, PUSH = .072;       // PUSH: what a flow of 1.0 gives, the same as in the controller
// The same bend for every setup and circuit: a flat quarter turn, entered on the centre line. Only the road width differs.
export const BEND = { radius: .066, angle: Math.PI/2 };
const AFTER = .06;                   // metres of straight that also have to be clean

// Slides in at the limit, holds that speed, and opens a full tank at a share of the bend.
// Returns the closest it gets to the outer rail: 0 stays on the centre line, 1 touches. path collects [distance, metres to the inside].
export function widest(setup, width, from, path) {
  const base = performance(setup), tyre = rearTyre(setup), length = BEND.radius*BEND.angle;
  const rail = width/2-.0020, apex = width/2-.0052;
  const held = share => ({ ...base, grip: base.grip*tyre.hold*share, aero: base.aero*tyre.hold*share });
  let v = cornerSpeed(held(1), 1/BEND.radius), s = 0, side = 0, wide = 0, yaw = 0, angle = 0, tank = 1, least = 0;
  while (s < length+AFTER) {
    const turn = s < length ? 1/BEND.radius : 0, spraying = s >= from*length && tank > 0;
    const push = spraying ? setup.thrust/1.5*tankPush(tank) : 0, car = held(gripLeft(push));
    angle += (tyre.angle-angle)*(1-Math.exp(-6.5*DT));
    if (s >= from*length) {
      if (spraying) tank -= DT/setup.duration;
      v += (Math.min(base.launch, base.power/v)+PUSH*1.5*push-base.air*v*v-(turn ? v*tyre.scrub*Math.min(1.3, angle/tyre.angle) : 0))*DT;
    }
    const over = turn ? overLimit(car, v, turn) : 0, slide = Math.max(0, Math.min(1, (over-.05)/.8));
    if (over > .05) {
      wide += v*v*turn*(1-1/(1+over))*DT;
      v -= .62*brakeForce({...car,aero:car.aero/tyre.grip}, v)*slide*DT;
    } else wide *= Math.exp(-14*DT);
    // In a slide the heading follows the steering alone, as in driftYaw.
    const want = turn ? .18*Math.max(-.4, Math.min(1, (apex-side)/.0045)) : 0;
    yaw += (want-yaw)*(1-Math.exp(-12*DT));
    side += (v*.82*Math.sin(yaw)-wide)*DT;
    least = Math.min(least, side);
    s += v*DT;
    path?.push([s, Math.max(-rail, side)]);
  }
  return -least/rail;
}

// The earliest share of the bend from which it still comes out clean, with a tenth of the room to the rail to spare.
const CLEAN = .9;
export function sprayPoint(setup, width = .025) {
  if (widest(setup, width, 0) < CLEAN) return 0;
  let low = 0, high = 1;
  for (let i = 0; i < 10; i++) { const mid = (low+high)/2; if (widest(setup, width, mid) < CLEAN) high = mid; else low = mid; }
  return high;
}

// Seconds from the grid to a speed in km/h, W and the nitrous held, with the 30 % the tank holds at the start.
export function launch(setup, goal = 100) {
  const car = performance(setup);
  let v = 0, t = 0, tank = .3, surge = .75;
  while (v*KMH < goal && t < 10) {
    const spraying = tank > 0, extra = spraying ? PUSH*setup.thrust*tankPush(tank) : surge > 0 ? .058 : 0;
    if (spraying) tank -= DT/setup.duration;
    surge -= DT;
    v += (Math.min(car.launch, car.power/Math.max(v, 1e-3))+extra-car.air*v*v)*DT;
    t += DT;
  }
  return t;
}

// The fastest it gets, in km/h: flat out on a level straight, then a full tank opened until it is empty.
export function topSpeed(setup) {
  const car = performance(setup), gain = (v, extra) => (Math.min(car.launch, car.power/v)+extra-car.air*v*v)*DT;
  let v = .1, most = 0;
  for (let t = 0; t < 12; t += DT) v += gain(v, 0);
  for (let tank = 1; tank > 0; tank -= DT/setup.duration) { v += gain(v, PUSH*setup.thrust*tankPush(tank)); most = Math.max(most, v); }
  return most*KMH;
}
