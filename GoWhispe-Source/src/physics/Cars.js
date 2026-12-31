// What each car can do. Tracks only supply shape (radius, slope, bank), so a new circuit never needs new car numbers.
// Game tuning, chosen for feel. Not measured or simulated vehicle data.
//
// One display scale for every car: 0.235 m/s on the desk reads as 320 km/h (about 1:378).
export const KMH = 320/.235;

// top: km/h on the flat with the stock kit. The rest are desk m/s².
// launch: traction limit off the line. drag: air drag at top speed, which also sets engine power.
// brake: tyres on the brakes without downforce. Downforce adds the same aero·v² as in a bend. grip: cornering without downforce. aero: extra cornering at top speed from downforce.
const formula = { top: 320, launch: .16, drag: .09, brake: .11, grip: .065, aero: .25 };
export const cars = {
  1: formula,
  2: { top: 215, launch: .10, drag: .055, brake: .14, grip: .058, aero: .035 },
  // S sits between O and G on purpose: more downforce than O, far less than a formula car. Placeholder numbers until it has been driven.
  4: { top: 250, launch: .125, drag: .065, brake: .13, grip: .062, aero: .09 },
  // T, the enclosed two-wheeler: the lowest top speed, a quick start and short stops. Bends are for drifting, see Drift.js.
  5: { top: 205, launch: .15, drag: .06, brake: .15, grip: .064, aero: .02 },
  3: formula, // H shares G's base car. Energy recovery is handled in the controller.
};

const STOCK_CD = .57072;
const ENGINE_BRAKE = .012;   // lift-off drag at a crawl, about four times this at top speed
const BANK_PULL = .055;      // how strongly gravity helps on a banked turn

// pace scales the whole car in time (debug slider): speed by pace, acceleration by pace squared.
export function performance(setup, pace = 1) {
  const car = cars[setup.car] ?? formula, p2 = pace*pace;
  const base = car.top/KMH*pace;
  const balanced = 1-.62*Math.abs(setup.balance);
  return {
    top: base*setup.top, base,
    launch: car.launch*p2, brake: car.brake*p2*balanced, power: car.drag*p2*base,
    air: car.drag*p2*setup.cd/STOCK_CD/base**2,
    engineBrake: ENGINE_BRAKE*p2, bank: BANK_PULL*p2,
    grip: car.grip*p2*balanced,
    aero: car.aero*p2*setup.grip/base**2,
  };
}

// Full braking at a given speed, air drag not included. Downforce presses the tyres down, so it bites at speed
// and turns gentle in slow corners, where a tap must not stop the car.
export const brakeForce = (car, speed) => car.brake + car.aero*speed*speed;
// Seconds from touching the brake to full force.
export const PEDAL = .15;
// How far ahead of the last braking point the digits turn orange: time to react, plus half the pedal travel.
export const WARNING = .35+PEDAL/2;
// Fastest speed from which full braking times share still reaches limit after a distance.
export function brakingSpeed(car, limit, distance, share = 1) {
  const k = car.brake/car.aero;
  return Math.sqrt((limit*limit+k)*Math.exp(2*share*car.aero*distance)-k);
}
export const brakingDistance = (car, speed) => Math.log(1+speed*speed*car.aero/car.brake)/(2*car.aero);

// Sideways acceleration the tyres can hold: grip + aero·v², both helped by a bank that leans into the turn.
function hold(car, turn, bankDeg) {
  const a = Math.max(-.2, Math.min(.5, Math.sign(turn)*bankDeg*Math.PI/180));
  const share = Math.max(.7, Math.cos(a)-1.1*Math.sin(a));
  return [Math.max(.01, car.grip+car.bank*Math.sin(a))/share, car.aero/share];
}

// Corner speed limit: v²·turn = grip + aero·v². turn = 1 / radius in metres, positive to the right.
// Infinity means downforce outgrows the demand, so the bend is flat out.
export function cornerSpeed(car, turn, bankDeg = 0) {
  const [grip, aero] = hold(car, turn, bankDeg), need = Math.abs(turn)-aero;
  return need > 1e-6 ? Math.sqrt(grip/need) : Infinity;
}

// How far beyond the grip limit the car is. 0 = at the limit, 1 = asking for twice what the tyres have.
export function overLimit(car, speed, turn, bankDeg = 0) {
  const [grip, aero] = hold(car, turn, bankDeg);
  return speed*speed*Math.abs(turn)/(grip+aero*speed*speed)-1;
}
