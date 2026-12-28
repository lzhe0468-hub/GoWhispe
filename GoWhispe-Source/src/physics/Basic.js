// Basic mode: the driving of v2.0, kept as it was. Hold W, steer with A and D.
// Speeds come from each circuit's racing_profile and there is no corner limit,
// so for a driver who steers well a kit mostly matters through its drag. New handling work belongs to Pro (Cars.js).
import { MathUtils } from 'three';

export const BASIC_KMH = 102.35 * 3.6; // v2.0 dial: 0.204 m/s reads as 75 km/h
export const BASIC_FULL = 104 / BASIC_KMH; // speed at which its bar is full, m/s

export function basicCar(profile, setup, pace) {
  return {
    top: setup.basic.top * (profile?.manualMaxSpeed ?? 0.195) * pace,
    boost: (profile?.boostMaxSpeed ?? 0.289) * pace,
    cruise: (profile?.autopilotCruiseSpeed ?? 0.204) * pace,
    accel: profile?.manualAccel ?? 0.204,
    steer: (profile?.steerResponseRate ?? 11.5) * setup.response,
    curb: (profile?.curbGripPenalty ?? 0.12) * setup.curb,
    lookahead: Boolean(profile?.useLookaheadAutopilot),
  };
}

// Tangent change over six samples. Reads the same bend differently on each circuit, which is why Pro replaced it.
export function basicCurvatures(tangents, rights) {
  const N = tangents.length, raw = new Float32Array(N), smooth = new Float32Array(N), weights = [1, 2, 3, 2, 1];
  for (let i = 0; i < N; i++) {
    raw[i] = tangents[(i + 3) % N].clone().sub(tangents[(i - 3 + N) % N]).dot(rights[i]) * 8;
  }
  for (let i = 0; i < N; i++) {
    let sum = 0;
    for (let k = -2; k <= 2; k++) sum += raw[(i + k + N) % N] * weights[k + 2];
    smooth[i] = sum / 9;
  }
  return smooth;
}

const slopeDelta = (slope) => MathUtils.clamp(slope > 0 ? -slope * 0.68 : -slope * 0.42, -0.25, 0.18);

// Autopilot speed after one step. curvatureAt(distance) looks ahead along the road.
export function basicAutoSpeed(state, frame, car, dt, length, curvatureAt) {
  const s = ((state.s % length) + length) % length;
  let slowdown;
  if (car.lookahead) {
    const peak = Math.max(
      Math.abs(frame.signedCurvature),
      Math.abs(curvatureAt(0.05)) * 0.92,
      Math.abs(curvatureAt(0.13)) * 0.78,
      Math.abs(curvatureAt(0.22)) * 0.56
    );
    slowdown = MathUtils.clamp((peak / 1.45) * 0.36, 0, 0.38);
  } else {
    const cat = MathUtils.smoothstep(s, 0.40, 0.56) * (1 - MathUtils.smoothstep(s, 1.20, 1.38));
    const lamp = MathUtils.smoothstep(s, 1.46, 1.64) * (1 - MathUtils.smoothstep(s, 2.34, 2.52));
    const c = MathUtils.clamp((s - 0.46) / 0.86, 0, 1), l = MathUtils.clamp((s - 1.50) / 0.98, 0, 1);
    slowdown = Math.max(
      cat * (0.34 * Math.exp(-Math.pow((c - 0.24) / 0.26, 2)) + 0.14 * (1 - c) + 0.045 * Math.sin(c * Math.PI * 3)),
      lamp * (0.36 * Math.exp(-Math.pow((l - 0.38) / 0.28, 2)) + 0.12 * (1 - l) + 0.05 * Math.cos(l * Math.PI * 2.5)),
      MathUtils.clamp(Math.abs(frame.signedCurvature) / 1.25, 0, 1) * 0.24
    );
  }
  const cadence = 0.032 * Math.sin(s * 11.2) + 0.021 * Math.cos(s * 18.7);
  const factor = MathUtils.clamp(1 - slowdown + slopeDelta(frame.slope) + cadence, 0.56, 1.14);
  const target = state.boostActive > 0 && (frame.sector === 6 || state.victoryCruise) ? car.boost * 0.90 : car.cruise * factor;
  const accel = MathUtils.clamp((target - state.speed) * 4.2, -0.95, 0.54);
  return MathUtils.clamp(state.speed + (accel - frame.slope * 0.16) * dt, 0, car.boost);
}

// Speed after one step with the player driving.
export function basicSpeed(state, frame, car, throttle, dt) {
  const setup = state.setup, aero = setup.basic, v = state.speed, thrust = setup.thrust * (state.tankPush ?? 1);
  const slope = MathUtils.clamp(1 + slopeDelta(frame.slope) * 0.45, 0.88, 1.10);
  const aeroSpeed = Math.min(1, Math.max(0, v) * aero.top / car.top);
  const turnLoad = Math.min(1, Math.abs(frame.signedCurvature) / 8);
  const corner = 1 + (aero.grip / aero.top - 1) * aeroSpeed ** 2 * turnLoad;
  const ceiling = (state.boostActive > 0
    ? car.boost * aero.top * (state.spraying ? 1 + 0.3 * (thrust - 1) : 1)
    : car.top) * slope * corner;
  const ease = (speed) => MathUtils.lerp(speed, ceiling, 1 - Math.exp(-8.5 * dt));
  if (throttle === 0) {
    // Coast: rolling and engine drag plus air. Never more than the speed left, so the car settles at rest.
    const a = Math.abs(v);
    const drag = state.raceFinished ? 0.40 : 0.018 + 0.058 * (aero.cd / 0.571) * (a / car.top) ** 2;
    const rolled = Math.sign(v) * Math.max(0, a - drag * dt);
    const next = a < 0.004 ? 0 : rolled - (a > 0.02 ? frame.slope * 0.10 * dt : 0);
    return next > ceiling ? ease(next) : next;
  }
  const engine = throttle > 0
    ? (v < -0.01 ? 1.25 : state.spraying ? car.accel + 0.23 * thrust : state.boostActive > 0 ? 0.36 : car.accel) * throttle
    : (v > 0.01 ? 1.35 : 0.19) * throttle;
  const next = v + (engine - frame.slope * 0.22) * dt;
  return next > ceiling ? ease(next) : Math.max(-0.12 * state.topSpeedMultiplier, next);
}

// v2.0 gave a short push for leaving a bend without touching the rail.
export function basicExitPush(state, frame, throttle, dt, lineLimit, railZone) {
  const bend = Math.abs(frame.signedCurvature), off = Math.abs(state.lateralOffset);
  if (state.railImpactActive || state.speed <= 0.08 || off >= railZone) state.cornerCleanTimer = 0;
  else if (bend > 0.35 && state.speed > 0.11 && off < lineLimit) state.cornerCleanTimer += dt;
  else if (bend < 0.26) {
    if (state.cornerCleanTimer >= 0.42 && throttle > 0) {
      state.boostActive = Math.max(state.boostActive, 0.65);
      state.cornerCleanTimer = 0;
    } else state.cornerCleanTimer = Math.max(0, state.cornerCleanTimer - dt * 2);
  }
}
