// All frequencies and shift points are listening parameters, not drivetrain data.
const clamp = x => Math.min(1, Math.max(0, x));
const shifts = {
  1: [.23, .37, .51, .64, .76, .88, 1.01],
  2: [.31, .52, .73, .93],
  5: [.28, .46, .65, .82, 1.02],
};

// A single untuned noise buffer supplies airflow and rubber friction.
export function makeAir(ctx) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

export function createVehicleVoice(ctx, output, car, air) {
  const bus = ctx.createGain();
  bus.gain.value = 0;
  bus.connect(output);
  const sources = [];
  const set = (param, value, tau) => param.setTargetAtTime(value, ctx.currentTime, tau);
  function source(node) {
    const gain = ctx.createGain();
    gain.gain.value = 0;
    node.connect(gain).connect(bus);
    sources.push(node);
    node.start();
    return gain.gain;
  }
  function tone(partials = [1]) {
    const osc = ctx.createOscillator();
    if (partials.length > 1) {
      const harmonics = Float32Array.from([0, ...partials]);
      osc.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(harmonics.length), harmonics));
    }
    const gain = source(osc);
    return (hz, amount, tau = .036) => {
      set(osc.frequency, hz, tau);
      set(gain, amount, .025);
    };
  }
  function friction(q) {
    const node = ctx.createBufferSource();
    node.buffer = air;
    node.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = q;
    node.connect(band);
    const gain = ctx.createGain();
    gain.gain.value = 0;
    band.connect(gain).connect(bus);
    sources.push(node);
    node.start(0, Math.random());
    return (hz, amount) => {
      set(band.frequency, hz, .035);
      set(gain.gain, amount, amount ? .026 : .018);
    };
  }

  const road = friction(.65);
  let gear = 0, lastSpeed, lastTime = ctx.currentTime, load = 0, changeAt = -1;
  let drive;
  if (car === 3) {
    // H: mechanical rotation, motor orders and an inverter edge. No shift steps.
    const shaft = tone([1, .32, .1]), motor = tone([1, .14]), inverter = tone();
    drive = (st, speed, effort) => {
      const motion = clamp(speed * 9);
      const regen = st.regenerating ? clamp(speed * 4) : 0;
      const assist = st.spraying ? clamp(st.tankPush) : 0;
      shaft(43 + 117 * speed, motion * (.12 + .08 * effort));
      motor(115 + 915 * speed, motion * (.041 + .106 * effort + .054 * assist));
      inverter(430 + 1320 * speed, motion * (.011 + .026 * effort + .06 * regen));
    };
  } else {
    const exhaust = tone(car === 1
      ? [.55, .12, 1, .21, .72, .09, .28, .07, .19]
      : car === 2 ? [1, .51, .34, .26, .19, .16, .08, .05]
      : [1, .76, .13, .57, .26, .08, .17]);
    const intake = friction(1.2);
    const upper = tone(car === 2 ? [.75, .64, .35, .22, .12, .07] : [1, .23]);
    if (car === 1) {
      const brake = friction(1.1), tyre = friction(6);
      drive = (st, speed, effort, rev) => {
        const slip = Math.max(clamp(st.slide), st.isDrifting ? clamp(Math.abs(st.driftAngle) * 4) : 0);
        const pressure = clamp(st.pedal) * clamp(speed * 6);
        exhaust(64 + 264 * rev, .215 + .24 * effort);
        upper(185 + 785 * rev, .025 + .088 * effort);
        intake(460 + 1450 * rev, .04 + .105 * effort);
        brake(360 + 515 * speed, .25 * pressure);
        tyre(1030 + 360 * speed - 190 * slip, clamp(speed * 4) * slip * (.45 + .35 * pressure));
      };
    } else if (car === 2) {
      // O: smooth closely spaced exhaust harmonics, port resonance opens under load.
      drive = (st, speed, effort, rev) => {
        const pulse = 43 + 243 * rev;
        exhaust(pulse, .19 + .17 * effort, .056);
        upper(pulse * 3.007, .028 + rev * (.07 + .135 * effort), .056);
        intake(620 + 2260 * rev, .035 + effort * .23);
      };
    } else {
      const scrub = friction(1.25), squeal = friction(9), jet = friction(.58);
      let spraying = false, ignition = -1;
      drive = (st, speed, effort, rev) => {
        const slide = st.isDrifting && st.drift.on ? clamp(Math.abs(st.driftAngle) / .43) * clamp(speed * 4) : 0;
        if (st.spraying && !spraying) ignition = ctx.currentTime;
        spraying = st.spraying;
        const push = spraying ? clamp(st.tankPush) : 0;
        const burst = push * Math.exp(-14 * (ctx.currentTime - ignition));
        exhaust(34 + 155 * rev + 22 * slide, .245 + .2 * effort);
        upper(112 + 575 * rev, .024 + .07 * effort + .045 * push);
        intake(250 + 940 * rev, .07 + .18 * effort);
        scrub(460 + 370 * speed, .42 * slide);
        squeal(840 + 460 * speed - 222 * slide + 30 * Math.sin(ctx.currentTime * 37), .39 * slide);
        jet(910 + 1440 * push + 900 * burst, .36 * push + .32 * burst);
      };
    }
  }

  function update(st) {
    const now = ctx.currentTime;
    const dt = Math.max(.004, Math.min(.1, now - lastTime));
    lastTime = now;
    const speed = Math.min(1.4, Math.abs(st.speed) / (st.topSpeed || .235));
    const accel = (speed - (lastSpeed ?? speed)) / dt;
    lastSpeed = speed;
    const throttle = st.countdownLocked ? 0 : clamp(st.throttle);
    const demand = .7 * throttle + .2 * clamp(accel * 2) + (st.spraying || st.boostActive > 0 ? .25 : 0);
    load += (clamp(demand) - load) * (1 - Math.exp(-dt * 15));

    // Virtual gears only. Hysteresis prevents chatter near the change points.
    const ratios = shifts[car];
    let rev = speed;
    if (ratios) {
      const previous = gear;
      while (gear < ratios.length && speed > ratios[gear]) gear++;
      while (gear > 0 && speed < ratios[gear - 1] - .045) gear--;
      if (previous !== gear) changeAt = now;
      const end = ratios[gear] || 1.24;
      const start = gear ? ratios[gear - 1] : 0;
      const floor = gear ? (car === 2 ? .57 : .66) : .08;
      rev = clamp(floor + (1 - floor) * (speed - start) / (end - start) + .06 * load);
    }
    const shift = Math.exp(-(now - changeAt) / .055);
    const effort = load * (1 - .8 * shift);
    set(bus.gain, 1 - .26 * shift, .012);
    road(180 + 590 * speed, .12 * speed);
    drive(st, speed, effort, rev);
  }

  function stop() {
    set(bus.gain, 0, .006);
    for (const node of sources) node.stop(ctx.currentTime + .04);
    sources[0].onended = () => bus.disconnect();
  }
  return { car, update, stop };
}
