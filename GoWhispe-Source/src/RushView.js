import { punch } from './physics/Drift.js';

// How fast it looks in G, H, O and S. Only the camera: no speed, grip or lap time comes from here. T has its own view.
// The road rushes past faster the closer the eye is to it, so the view sinks and widens with speed. Nitrous throws the car
// ahead of the camera, brakes bring it back. None of it starts at full: each push first has to swell, as a body pressed
// into a seat does, and H swells quicker than G. The eye itself never trembles. What shakes is the car, and only from the road, see RoadFeel.js.
const TOP = .235; // desk m/s that read as 320 km/h
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x-a)/(b-a))); return t*t*(3-2*t); }, clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export function createRushView() {
  const view = { rush: 0, pull: 0, kick: 0, lag: 0, roll: 0, fov: 0, back: 0, low: 0 };
  let before = 0, sprayed = false, blow = 0, wish = 0, drag = 0; // blow, wish, drag: what kick, pull and lag are on their way to
  // calm: the system asks for less motion. still: a screenshot, everything at its end value.
  view.step = (dt, state, { inside = false, calm = false, still = false } = {}) => {
    const ease = rate => still ? 1 : 1-Math.exp(-dt*rate), speed = Math.abs(state.speed), fast = speed/TOP, push = punch(state), electric = state.setup?.car === 3;
    const gain = dt > 0 && !still ? clamp((speed-before)/dt, -.5, .3) : 0; before = speed;
    if (state.spraying && !sprayed && !calm && !still) blow = Math.max(blow, push);
    sprayed = !!state.spraying; blow *= Math.exp(-dt*3); view.kick += (blow-view.kick)*ease(electric ? 7 : 5);
    view.rush += (smooth(.22, 1.02, fast)-view.rush)*ease(5);
    const swell = push > view.pull ? electric ? 9 : 6.5 : 5; // about .4 s to get there, .3 s for H
    wish += (push-wish)*ease(swell); view.pull += (wish-view.pull)*ease(swell);
    drag += ((calm ? 0 : clamp(gain/.16, -1.4, 1))-drag)*ease(8); view.lag += (drag-view.lag)*ease(8);
    view.roll += ((calm ? 0 : (state.steerInput || 0)*Math.min(1, fast)*.034)-view.roll)*ease(6);
    const some = calm ? .45 : 1; // the slow part stays, softer
    view.fov = Math.max(-2, some*((inside ? 8 : 9)*view.rush+6*view.pull)+5.5*view.kick+(view.lag < 0 ? 1.6*view.lag : 0));
    view.back = some*(-.0024*view.rush+.0026*view.pull)+.0024*view.kick+.0011*view.lag; // metres, behind the usual place
    view.low = some*(.0019*view.rush+.0003*view.pull);
    return view;
  };
  view.reset = () => { Object.assign(view, { rush: 0, pull: 0, kick: 0, lag: 0, roll: 0, fov: 0, back: 0, low: 0 }); before = blow = wish = drag = 0; sprayed = false; };
  return view;
}
