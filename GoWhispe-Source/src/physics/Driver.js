// A steady test driver: lifts and brakes for the corner limits, taps left / right to hold the centre line.
// margin 1 = exactly on the limit. Used by the wing test and the test scripts. Not a human lap.
export function drive(game, margin = .95, { gain = .12, band = .0008, lift = true } = {}) {
  const s = game.state, e = s.lateralOffset+gain*s.lateralVel;
  const safe = lift ? game.safeSpeed(margin) : Infinity;
  game.setTouchKey('left', e > band);
  game.setTouchKey('right', e < -band);
  game.setTouchKey('forward', s.speed < safe);
  game.setTouchKey('backward', s.speed > safe*1.03);
}
