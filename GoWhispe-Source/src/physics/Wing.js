// Wings of G and H in Pro. Rear wing: Elements set the range, the angle tunes within it.
// Lift rises in a straight line with angle until the flow lets go of the underside (stall).
// Past that point downforce falls while drag keeps climbing. Drag is skin friction plus a part that follows lift².
// All values are game tuning chosen for clear differences. They are not measured or CFD data.
export const tails = [
  { slope: .026, camber: 0, stall: 10, skin: -.07 },  // one element: little drag, stalls early
  { slope: .035, camber: 0, stall: 12, skin: 0 },     // two elements: the original wing
  { slope: .035, camber: .14, stall: 17, skin: .008 }, // three elements: more air turned, slots delay the stall
];
// Front wing of the same cars. lift and air are the values at the stock 6° pitch and 5° endplates.
// air: how much of the oncoming air still reaches the floor. The bigger the wing, the less (Floor.js).
export const noses = [
  { lift: .10, slope: .008, stall: 9, skin: .0141, air: 1 },   // one element: little drag, stalls first
  { lift: .20, slope: .016, stall: 11, skin: .0633, air: .95 }, // two elements: the original wing
  { lift: .40, slope: .022, stall: 12, skin: .1174, air: .86 }, // cascade: turns the most air, and pays for it on the straights
];
export const PITCH = 6, PLATE = 5;
// Endplates turned outward roll up a vortex. It pushes the wake of the front tyres aside, which saves drag and cleans the
// air for the floor. The gain levels off, while the vortex itself costs drag with its square. The wing also loses some
// of its own downforce, so the nose gets lighter.
export const SWIRL = .0126, TYRE = .12, CLEAN = .08, SHED = .10;
const shield = v => 1-Math.exp(-v);

// vortex: strength against the stock wing. shield: share of the tyre wake pushed aside, 0 to 1. air: inflow left for the floor.
export function frontWing(type, pitch = PITCH, plate = PLATE) {
  const { lift, slope, stall, skin } = noses[type];
  const u = Math.max(0, Math.min(1, (pitch-stall)/6)), s = u*u*(3-2*u);
  const full = lift+slope*(Math.min(pitch, stall+1)-PITCH);
  const vortex = full/noses[1].lift*plate/PLATE, away = shield(vortex);
  return {
    load: full*(1-SHED*(plate-PLATE)/PLATE)*(1-LOST*s), stall: s, vortex, shield: away,
    drag: skin+INDUCED*full*full+SEPARATED*s+.004*Math.max(0, pitch-stall)+SWIRL*vortex*vortex-TYRE*away,
    air: +(inflow(full)+CLEAN*away).toFixed(9),
  };
}
// Straight lines through the three wings, without the part their own vortex already cleans.
function inflow(lift) {
  const at = noses.map(n => [n.lift, n.air-CLEAN*shield(n.lift/noses[1].lift)]);
  const [a, b] = lift < at[1][0] ? [at[0], at[1]] : [at[1], at[2]];
  return a[1]+(b[1]-a[1])*(lift-a[0])/(b[0]-a[0]);
}
export const INDUCED = .55, SEPARATED = .16, LOST = .45;

// load: −Cl from the rear wing. drag: Cd against a wing that makes no lift. stall: 0 attached, 1 fully separated.
export function rearWing(type, angle) {
  const { slope, camber, stall, skin } = tails[type];
  const u = Math.max(0, Math.min(1, (angle-stall)/6)), s = u*u*(3-2*u);
  const lift = camber+slope*Math.min(angle, stall+1);   // what the wing would give with the flow still attached
  const drag = skin+INDUCED*lift*lift+SEPARATED*s+.004*Math.max(0, angle-stall);
  return { load: lift*(1-LOST*s), drag, stall: s };
}
