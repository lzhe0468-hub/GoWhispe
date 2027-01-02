// What happens past the limit in G and H (Pro): the two axles are looked at one by one, as in the single-track model of
// vehicle dynamics. Each has its own downforce and its own share of the weight that moves forward under the brakes and back
// under power. Each can spend its grip only once: what goes into braking or driving is missing in the bend (friction circle).
// The relations are textbook. The sizes below are game tuning for keyboard driving, not measured car data.
import { overLimit } from './Cars.js';
export const MOVE = { brake: .20, lift: .09, power: .02 };  // share of the grip that moves to the other axle
// The road is only as wide as two cars, which leaves no time to react. Off the power the car runs wide more slowly, so that
// lifting and braking can still save it. Help for the keyboard, not physics.
export const CATCH = .35, CALM = 4;
export const SPEND = { brake: .35, power: .70 };            // share of the tyre used along the road at full pedal
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), left = used => Math.sqrt(Math.max(0,1-used*used));

// How much each axle can hold sideways right now, against the steady car. pedal: 0 to 1. drive: 0 to 1, of the launch force.
export function footing(pedal, drive, lifting) {
  const ahead = pedal*MOVE.brake+(lifting ? MOVE.lift : 0)-drive*MOVE.power;
  return { front: 1+ahead, rear: 1-ahead };
}
// How far past its own limit each axle is. 0: just holding.
export function axleOver(car, setup, v, turn, bank, foot) {
  const [f, r] = setup.axleHold ?? [1, 1], low = Math.min(f, r);
  const one = (h, k) => overLimit({ ...car, grip: car.grip*k, aero: car.aero*h/low*k, bank: car.bank }, v, turn, bank);
  return { front: one(f, foot.front), rear: one(r, foot.rear) };
}
// Solve both axes together. The normalised forces on each axle obey x²+y² <= 1.
// Keep some brake / drive authority past saturation, at the cost of lateral force.
export function combinedGrip(car,setup,v,turn,bank,pedal,drive,lifting,angle=0){
  const foot=footing(pedal,drive,lifting);
  const demand=axleOver(car,setup,v,turn,bank,foot);
  // Lateral force is also needed to arrest an existing slide on corner exit.
  // 0.20 s recovery estimate. Take the greater demand to avoid counting the same lateral force twice.
  const rearHold=setup.axleHold[1]/Math.min(...setup.axleHold);
  const rearMax=(car.grip+car.aero*rearHold*v*v)*foot.rear;
  const recovery=v*Math.sin(angle)/.20/rearMax;
  function axle(y,load,driven){
    const request=(pedal*SPEND.brake+(driven?drive*SPEND.power:0))/load;
    const lateral=driven?Math.max(y,recovery):y;
    // Once overloaded, reduce drive reserve with lateral demand. Keep braking available.
    const reserve=pedal>0 ? .29 : .20/Math.max(1,lateral**3);
    const x=Math.min(request,Math.max(reserve,left(lateral)));
    const capacity=left(x);
    return {x,y:Math.min(lateral,capacity),over:y/capacity-1,scale:request>0?x/request:1};
  }
  const front=axle(1+demand.front,foot.front,false);
  const rear=axle(1+demand.rear,foot.rear,true);
  return {front,rear,recoveryForce:rearMax*Math.min(recovery,left(rear.x)),scale:pedal>0 ? .55*front.scale+.45*rear.scale : rear.scale};
}
export const freshSlip = () => ({ angle:0, front:0, rear:0, spun:0, power:0, lost:0 });
const slipOf = over => clamp((over-.02)/.6, 0, 1);

// One step. slip.angle: how far the tail hangs out, in radians, positive with the nose into the bend.
// Returns what the road no longer gives: metres a second squared that the car is missing towards the inside.
export function stepAxles(slip, { v, turn, steer, drive, grip, dt }) {
  const over = {front:grip.front.over,rear:grip.rear.over}, need = v*v*Math.abs(turn);
  slip.front = slipOf(over.front); slip.rear = slipOf(over.rear);
  const into = steer*Math.sign(turn);                      // 1: wheel held into the bend, -1: against it
  // The tail only comes round while the front still bites. Held into the bend it grows, let go it comes back, steered against
  // it comes back at once.
  const loose = Math.max(0, over.rear-Math.max(0, over.front)*.93);
  slip.angle = clamp(slip.angle+(Math.min(1.45, loose*20)*(.25+.75*Math.max(0, into))-slip.angle*(into > .3 ? 1.9 : into < -.3 ? 11 : 6))*dt, 0, .62);
  const t = clamp((slip.angle-.31)/.16, 0, 1); slip.spun = t*t*(3-2*t);
  // Front gone: the car follows the front tyres, so all that the front misses is lost. Rear gone: the front still pulls the car
  // in, so only half is lost, until the car has turned too far and slides as a whole.
  const front = need/Math.max(1,1+over.front), rear = need/Math.max(1,1+over.rear);
  const got = over.rear > over.front ? (front+rear)/2*(1-slip.spun)+rear*slip.spun : front;
  // Specific work rate (desk m²/s³). Estimate lateral contact slip from saturation
  // and residual tail sideslip. Each axle carries half the equivalent mass.
  const frontSlip=v*.22*slip.front;
  const rearSlip=v*Math.min(.85,.32*slip.rear+Math.sin(slip.angle));
  slip.power=.5*(front*frontSlip+Math.max(rear,grip.recoveryForce)*rearSlip);
  return (need-got)*(drive > 0 ? 1 : CATCH);
}
