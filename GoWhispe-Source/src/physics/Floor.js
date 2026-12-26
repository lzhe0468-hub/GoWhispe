// Underfloor channel, one-dimensional teaching model.
// Mass conservation gives speed, Bernoulli gives Cp, and the suction readout
// integrates that same Cp. The map and the number share one source.
// Heights are relative to the throat. inflow and exit values are assumptions
// chosen for clear trends. They are not measured or CFD data.
export const STATIONS = 41;
export const floorSpan = { inlet: .45, throat: .12, exit: -1 }; // model z, nose is +z
const inflow = [1, .95, .86];     // a bigger front wing leaves less air for the floor
const exitHeight = [1.08, 1.4, 1.6];
const diffuserStart = [-.7, -.55, -.4];
const inletHeight = 1.5;
const smooth = t => t*t*(3-2*t);

export function floorFlow(setup, shape = {}) {
  const k = shape.inflow ?? setup.air ?? inflow[setup.nose]; // G and H in Pro bring their own air from Wing.js
  const he = shape.exit ?? exitHeight[setup.floor];
  const hi = shape.inlet ?? inletHeight;
  const start = diffuserStart[setup.floor];
  const { inlet, throat, exit } = floorSpan;
  const dz = (inlet-exit)/(STATIONS-1);
  const z = [], height = [], speed = [], cp = [];
  let suction = 0;
  for (let i = 0; i < STATIONS; i++) {
    const at = inlet-i*dz;
    const h = at > throat ? 1+(hi-1)*smooth((at-throat)/(inlet-throat))
      : at < start ? 1+(he-1)*(start-at)/(start-exit) : 1;
    const v = k*he/h;             // V / freestream, from constant mass flow
    z.push(at); height.push(h); speed.push(v); cp.push(1-v*v);
    if (i) suction -= (cp[i]+cp[i-1])/2/(STATIONS-1);
  }
  // suction is the mean of -Cp along the floor. throatSpeed is V / freestream.
  return { z, height, speed, cp, suction, flow: k*he, throatSpeed: k*he, throatCp: 1-(k*he)**2 };
}

export function speedAt(floor, z) {
  const { inlet, exit } = floorSpan;
  const u = (inlet-z)/(inlet-exit)*(STATIONS-1);
  if (u < 0 || u > STATIONS-1) return 1;
  const i = Math.min(STATIONS-2, Math.floor(u));
  return floor.speed[i]+(floor.speed[i+1]-floor.speed[i])*(u-i);
}
