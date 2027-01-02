// Wings of G and H in Pro. How downforce follows the angle and the number of elements is solved in WingPanels.js, the same
// calculation that colours the lab map. It is scaled once, so that the stock wings press as they always did.
// Past the stall angle the flow lets go of the underside: downforce falls while drag keeps climbing. Drag is skin friction
// plus a part that follows lift². Stall angles, drag and the two stock loads are game tuning, not measured or CFD data.
import { wingLift } from './WingPanels.js';
export const PITCH = 6, PLATE = 5, WING = 8;
const STOCK = { rear: .28, front: .20 }; // −Cl of the twin wings at 8° and 6°
const solved = (type, angle, front) => (front ? STOCK.front : STOCK.rear)*wingLift(type, angle, front)/wingLift(1, front ? PITCH : WING, front);
export const tails = [
  { stall: 10, skin: -.07 }, // one element: little drag, stalls early
  { stall: 12, skin: 0 },    // two elements: the original wing
  { stall: 17, skin: .008 }, // three elements: more air turned, slots delay the stall
];
// Front wing of the same cars.
export const noses = [
  { stall: 9, skin: .0141 },  // one element: little drag, stalls first
  { stall: 11, skin: .0633 }, // two elements: the original wing
  { stall: 12, skin: .1174 }, // cascade: turns the most air, and pays for it on the straights
];
// How much of the oncoming air still reaches the floor, against the load of the front wing. More load, less air (Floor.js).
const AIR = [[.10, 1], [.20, .95], [.40, .86]];
// The endplate and its vortex.
// A plate turned to the flow is a wing of very low aspect ratio with a sharp edge. Its side force follows the leading-edge
// suction analogy (Polhamus, NASA TN D-3767, 1966): Kp sin b cos² b + Kv sin² b cos b. The second part is the vortex that
// rolls up over the edge, so the force grows faster than the angle. Kp = pi/2 x AR for a slender plate (about 0.8 here),
// Kv = pi. The air also spills round the plate because the wing carries load, so there is a tip vortex even at 0 degrees.
// What the vortex costs is the energy left spinning behind the car, which grows with the square of its strength.
// What it is good for: it pushes the wake of the front tyre aside. That saves drag and cleans the air for the floor, and it
// levels off once the wake is out of the way. The wing itself loses a little load.
// The laws are from the literature. TIP, SWIRL, TYRE, CLEAN and SHED are sizes chosen for the game.
const plateForce = deg => { const b = deg*Math.PI/180, s = Math.sin(b), c = Math.cos(b); return .8*s*c*c+Math.PI*s*s*c; };
export const TIP = .30;
export const SWIRL = .0126, TYRE = .12, CLEAN = .08, SHED = .10;
const shield = v => 1-Math.exp(-v);

// vortex: strength against the stock wing. shield: share of the tyre wake pushed aside, 0 to 1. air: inflow left for the floor.
export function frontWing(type, pitch = PITCH, plate = PLATE) {
  const { stall, skin } = noses[type];
  const u = Math.max(0, Math.min(1, (pitch-stall)/6)), s = u*u*(3-2*u);
  const full = solved(type, Math.min(pitch, stall+1), true); // what the wing would give with the flow still attached
  const vortex = full/STOCK.front*(TIP+(1-TIP)*plateForce(plate)/plateForce(PLATE)), away = shield(vortex);
  return {
    load: full*(1-SHED*(plate-PLATE)/PLATE)*(1-LOST*s), stall: s, vortex, shield: away,
    drag: skin+INDUCED*full*full+SEPARATED*s+.004*Math.max(0, pitch-stall)+SWIRL*vortex*vortex-TYRE*away,
    air: +(inflow(full)+CLEAN*away).toFixed(9),
  };
}
// Straight lines through the three points, without the part their own vortex already cleans.
function inflow(lift) {
  const at = AIR.map(([load, air]) => [load, air-CLEAN*shield(load/STOCK.front)]);
  const [a, b] = lift < at[1][0] ? [at[0], at[1]] : [at[1], at[2]];
  return a[1]+(b[1]-a[1])*(lift-a[0])/(b[0]-a[0]);
}
export const INDUCED = .55, SEPARATED = .16, LOST = .45;

// load: −Cl from the rear wing. drag: Cd against a wing that makes no lift. stall: 0 attached, 1 fully separated.
export function rearWing(type, angle) {
  const { stall, skin } = tails[type];
  const u = Math.max(0, Math.min(1, (angle-stall)/6)), s = u*u*(3-2*u);
  const lift = solved(type, Math.min(angle, stall+1), false);
  const drag = skin+INDUCED*lift*lift+SEPARATED*s+.004*Math.max(0, angle-stall);
  return { load: lift*(1-LOST*s), drag, stall: s };
}
