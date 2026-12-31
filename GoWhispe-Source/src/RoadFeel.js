// What the road does to the wheels of G, H, O and S, and what is left of it in the body. Only for the eye: speed, grip and
// lap times never see it. Everything follows the distance driven, so a car that stands still is still, and the beat of the
// joints in the road gets faster with the car. Heights are millimetres of the model.
const JOINT = .075, SCALE = .38, TOP = .235; // metres between two joints, size of the car on the desk, m/s at 320 km/h
const grain = (s, side) => .066*Math.sin(s*820+side*1.9)+.050*Math.sin(s*1370+side*4.1)+.092*Math.sin(s*190+side*.8);

export function createRoadFeel() {
  const wheel = () => ({ y: 0, v: 0, joint: null }), feel = { wheels: [wheel(), wheel(), wheel(), wheel()], heave: 0, pitch: 0, roll: 0, beats: 0 };
  const rate = { heave: 0, pitch: 0, roll: 0 };
  // at: [x, z] of each wheel in model millimetres, front left, front right, rear left, rear right. soft: closed bodies show less.
  feel.step = (dt, state, at, soft = 1) => {
    const speed = Math.abs(state.speed || 0), rolls = speed > .003, much = rolls ? soft*(.4+.6*Math.min(1, speed/TOP)) : 0, s = state.s || 0, n = Math.max(1, Math.ceil(dt*300)), h = dt/n;
    const stiff = 24*Math.sqrt((state.setup?.spring ?? 100)/100), damp = 1.1*(state.setup?.damping ?? 70)/100;
    feel.wheels.forEach((w, i) => {
      const [x, z] = at[i], side = Math.sign(x), here = s+z*.001*SCALE, joint = Math.floor(here/JOINT);
      // A joint passes under the front wheels first, a moment later under the rear ones.
      if (rolls && w.joint !== null && joint !== w.joint && Math.abs(joint-w.joint) < 3) { w.v += 42*much; feel.beats++; }
      w.joint = joint;
      const kerb = (state.curbRumble || 0)*(side*Math.sign(state.lateralOffset || 0) < 0 ? 1 : .25)*.34*Math.sin(here*2600), aim = much*(grain(here, side)+kerb);
      for (let k = 0; k < n; k++) { w.v += ((aim-w.y)*9000-2*.34*95*w.v)*h; w.y += w.v*h; }
    });
    const [a, b, c, d] = feel.wheels.map(w => w.y), long = at[0][1]-at[2][1], wide = Math.abs(at[0][0])*2;
    const aim = { heave: (a+b+c+d)/4, pitch: -((a+b)-(c+d))/2/long, roll: Math.sign(at[0][0])*((a+c)-(b+d))/2/wide };
    for (const key in aim) for (let k = 0; k < n; k++) { rate[key] += ((aim[key]-feel[key])*stiff*stiff-2*damp*stiff*rate[key])*h; feel[key] += rate[key]*h; }
    return feel;
  };
  // How far a wheel has to move inside the car so that it stays on the road while the body heaves, dives and leans.
  feel.travel = (i, [x, z], pitch, roll, heave) => feel.wheels[i].y+z*pitch-x*roll-heave;
  feel.reset = () => { for (const w of feel.wheels) Object.assign(w, { y: 0, v: 0, joint: null }); feel.heave = feel.pitch = feel.roll = rate.heave = rate.pitch = rate.roll = 0; };
  return feel;
}
