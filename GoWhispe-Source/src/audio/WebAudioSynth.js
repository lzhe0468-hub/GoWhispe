import { createVehicleVoice, makeAir } from './VehicleAudio.js';

export function createGoWhispeHybridAudio(options = {}) {
  const masterVolume = options.masterVolume ?? .28;
  let ctx, masterGain, misfireDuckGain, air, voice;
  let enabled = false, muted = false, inMenu = false, level = 1;
  let nextImpact = 0;
  // Short signals can outlast a restart (notably the finish overlay).
  const shots = new Set();
  function startShot(node, when) {
    shots.add(node);
    node.onended = () => shots.delete(node);
    node.start(when);
  }
  const audible = () => enabled && !inMenu && !document.hidden && level > 0;

  function reset() {
    voice?.stop();
    for (const node of shots) node.stop(ctx.currentTime + .03);
    shots.clear();
    voice = null;
    nextImpact = 0;
  }

  function mix() {
    if (!audible()) reset();
    if (!ctx) return;
    const gain = masterGain.gain;
    const now = ctx.currentTime;
    // Reach digital silence after the ramp, including during a quick slider reversal.
    if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(now);
    else gain.cancelScheduledValues(now);
    gain.linearRampToValueAtTime(audible() ? masterVolume * level : 0, now + .03);
  }

  function initAudio() {
    if (ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.gain.value = 0;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -6;
    limiter.knee.value = 4;
    limiter.ratio.value = 12;
    limiter.attack.value = .003;
    limiter.release.value = .12;
    masterGain.connect(limiter).connect(ctx.destination);
    misfireDuckGain = ctx.createGain();
    misfireDuckGain.connect(masterGain);
    air = makeAir(ctx);
    document.addEventListener('visibilitychange', () => {
      mix();
      if (document.hidden) ctx.suspend().catch(() => {});
      else if (enabled) ctx.resume().catch(() => {});
    });
  }

  function setEnabled(value) {
    enabled = Boolean(value);
    muted = !enabled;
    if (enabled) {
      initAudio();
      if (ctx && !document.hidden) ctx.resume().catch(() => {});
    }
    mix();
    return enabled;
  }

  function update(state) {
    if (!audible() || !ctx || ctx.state !== 'running' || state.raceFinished) {
      if (voice) reset();
      return;
    }
    const car = state.setup.car;
    if (voice?.car !== car) {
      reset();
      voice = car === 4 ? baselineVoice(ctx, misfireDuckGain, options)
                        : createVehicleVoice(ctx, misfireDuckGain, car, air);
    }
    voice.update(state);
  }

  function playLapChime() {
    if (!audible() || !ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.001, now + idx * 0.07);
      g.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.07 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.07 + 0.35);
      o.connect(g);
      g.connect(masterGain);
      startShot(o, now + idx * 0.07);
      o.stop(now + idx * 0.07 + 0.38);
    });
  }

  /**
   * Plays the Formula 1 5-Light Start Countdown Beep:
   * - `isGo === false` (each of the 5 red lamps turning ON): identical 880 Hz
   * (A5) F1 gantry tone
   * - `isGo === true`  (all 5 red lamps turning OFF simultaneously): high 1760
   * Hz (A6) "GO!" tone
   */
  function playF1CountdownBeep(isGo = false) {
    if (!audible()) return;
    initAudio();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    const baseFreq = isGo ? 1760.0 : 880.0;
    const dur = isGo ? 0.42 : 0.20;
    const peakGain = isGo ? 1.10 : 0.88;

    // Gently duck the engine bus during each F1 gantry beep so the countdown
    // tone cuts through cleanly
    if (misfireDuckGain) {
      misfireDuckGain.gain.setValueAtTime(0.72, now);
      misfireDuckGain.gain.linearRampToValueAtTime(1.0, now + dur);
    }

    const toneFilter = ctx.createBiquadFilter();
    toneFilter.type = 'lowpass';
    toneFilter.frequency.value = isGo ? 5200 : 3000;
    toneFilter.Q.value = 0.707;
    toneFilter.connect(masterGain);

    const envGain = ctx.createGain();
    envGain.gain.setValueAtTime(0.0001, now);
    envGain.gain.linearRampToValueAtTime(peakGain, now + 0.005);
    envGain.gain.setValueAtTime(peakGain * 0.92, now + dur * 0.65);
    envGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    envGain.connect(toneFilter);

    // Primary F1 broadcast sine + subtle triangle harmonic overtone
    const oscMain = ctx.createOscillator();
    oscMain.type = 'sine';
    oscMain.frequency.setValueAtTime(baseFreq, now);
    oscMain.connect(envGain);

    const oscHarm = ctx.createOscillator();
    oscHarm.type = 'triangle';
    oscHarm.frequency.setValueAtTime(baseFreq, now);
    const harmGain = ctx.createGain();
    harmGain.gain.value = 0.32;
    oscHarm.connect(harmGain);
    harmGain.connect(envGain);

    startShot(oscMain, now);
    startShot(oscHarm, now);
    oscMain.stop(now + dur + 0.02);
    oscHarm.stop(now + dur + 0.02);
  }

  /**
   * Plays a physical, tactile miniature coaster guardrail impact / metallic
   * barrier scrape when the kart hits the side rails.
   * @param {number=} intensity
   */
  function playRailImpact(intensity = 1.0) {
    if (!audible() || !ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    // Physics already debounces contacts. Also coalesce callbacks within one hit.
    const pressed = now < nextImpact;
    nextImpact = now + .32;
    if (pressed || intensity <= 0) return;
    const strength = Math.max(.05, Math.min(1.25, Number.isFinite(intensity) ? intensity : .5));
    // G: a short noise impulse for the initial contact before the rail rings.
    if (voice?.car === 1) {
      const burst = ctx.createBufferSource();
      burst.buffer = air;
      const grit = ctx.createBiquadFilter();
      grit.type = 'bandpass';
      grit.frequency.value = 700 + strength * 1400;
      const envelope = ctx.createGain();
      envelope.gain.setValueAtTime(0, now);
      envelope.gain.linearRampToValueAtTime(.36 * strength, now + .003);
      envelope.gain.exponentialRampToValueAtTime(.0001, now + .065);
      burst.connect(grit).connect(envelope).connect(masterGain);
      startShot(burst, now);
      burst.stop(now + .07);
    }
    const pitchJitter = 0.96 + 0.08 * Math.random();

    // Brief engine duck so the barrier impact feels visceral and unmistakable
    if (misfireDuckGain) {
      misfireDuckGain.gain.cancelScheduledValues(now);
      misfireDuckGain.gain.setValueAtTime(1.0, now);
      misfireDuckGain.gain.linearRampToValueAtTime(
          Math.max(0.38, 1.0 - 0.45 * strength), now + 0.010);
      misfireDuckGain.gain.linearRampToValueAtTime(1.0, now + 0.085);
    }

    // 1. Punchy low chassis thud (~110 Hz -> 42 Hz sine/triangle pitch drop
    // over 0.09s)
    const thudDur = 0.09;
    const thudGain = ctx.createGain();
    const thudPeak = Math.min(0.42, 0.28 * strength);
    thudGain.gain.setValueAtTime(0.0001, now);
    thudGain.gain.linearRampToValueAtTime(thudPeak, now + 0.004);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, now + thudDur);
    thudGain.connect(masterGain);

    const thudSine = ctx.createOscillator();
    thudSine.type = 'sine';
    thudSine.frequency.setValueAtTime(110.0 * pitchJitter, now);
    thudSine.frequency.exponentialRampToValueAtTime(
        42.0 * pitchJitter, now + thudDur);
    thudSine.connect(thudGain);

    const thudTri = ctx.createOscillator();
    thudTri.type = 'triangle';
    thudTri.frequency.setValueAtTime(110.0 * pitchJitter, now);
    thudTri.frequency.exponentialRampToValueAtTime(
        42.0 * pitchJitter, now + thudDur);
    const thudTriGain = ctx.createGain();
    thudTriGain.gain.value = 0.35;
    thudTri.connect(thudTriGain);
    thudTriGain.connect(thudGain);

    startShot(thudSine, now);
    startShot(thudTri, now);
    thudSine.stop(now + thudDur + 0.015);
    thudTri.stop(now + thudDur + 0.015);

    // 2. Crisp bandpass-filtered metallic rail clang/scrape transient
    // (~980 Hz & ~1640 Hz short damped metallic partials over 0.11s)
    const clangDur = 0.11;
    const railBandpass = ctx.createBiquadFilter();
    railBandpass.type = 'bandpass';
    railBandpass.frequency.setValueAtTime(1280.0 * pitchJitter, now);
    railBandpass.Q.setValueAtTime(2.2, now);
    railBandpass.connect(masterGain);

    const partials = [
      {
        freq: 980.0 * pitchJitter,
        endFreq: 860.0 * pitchJitter,
        type: 'triangle',
        gain: 0.16 * strength,
      },
      {
        freq: 1640.0 * pitchJitter,
        endFreq: 1420.0 * pitchJitter,
        type: 'sine',
        gain: 0.11 * strength,
      },
    ];

    partials.forEach((p) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = p.type;
      osc.frequency.setValueAtTime(p.freq, now);
      osc.frequency.exponentialRampToValueAtTime(p.endFreq, now + clangDur);
      const peak = Math.min(0.24, p.gain);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, now + clangDur);
      osc.connect(g);
      g.connect(railBandpass);
      startShot(osc, now);
      osc.stop(now + clangDur + 0.015);
    });
  }

  /**
   * Plays a celebratory, triumphant 3-lap finish chord fanfare when crossing
   * the Start/Finish gantry at the end of Lap 3.
   */
  function playRaceFinishFanfare() {
    if (!audible() || !ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    if (misfireDuckGain) {
      misfireDuckGain.gain.cancelScheduledValues(now);
      misfireDuckGain.gain.setValueAtTime(0.68, now);
      misfireDuckGain.gain.linearRampToValueAtTime(1.0, now + 1.15);
    }

    const fanfareFilter = ctx.createBiquadFilter();
    fanfareFilter.type = 'lowpass';
    fanfareFilter.frequency.setValueAtTime(3600, now);
    fanfareFilter.frequency.linearRampToValueAtTime(5400, now + 0.34);
    fanfareFilter.frequency.exponentialRampToValueAtTime(2400, now + 1.35);
    fanfareFilter.Q.value = 0.707;
    fanfareFilter.connect(masterGain);

    // Ascending arpeggio: C5 -> E5 -> G5 -> B5 -> C6
    const arpeggio = [
      {freq: 523.25, start: 0.00, dur: 0.32, gain: 0.14},  // C5
      {freq: 659.25, start: 0.07, dur: 0.34, gain: 0.14},  // E5
      {freq: 783.99, start: 0.14, dur: 0.36, gain: 0.15},  // G5
      {freq: 987.77, start: 0.21, dur: 0.42, gain: 0.15},  // B5
      {freq: 1046.50, start: 0.29, dur: 0.92, gain: 0.19}, // C6 resolution lead
    ];

    // Sustained major/ninth resolution chord layers locked to the C6 peak
    const resolutionChord = [
      {freq: 523.25, start: 0.29, dur: 0.88, gain: 0.11},  // C5 root
      {freq: 659.25, start: 0.29, dur: 0.88, gain: 0.10},  // E5 major 3rd
      {freq: 783.99, start: 0.29, dur: 0.90, gain: 0.11},  // G5 5th
      {freq: 987.77, start: 0.29, dur: 0.86, gain: 0.09},  // B5 major 7th
      {freq: 1174.66, start: 0.31, dur: 0.84, gain: 0.08}, // D6 9th shimmer
    ];

    [...arpeggio, ...resolutionChord].forEach(({freq, start, dur, gain}) => {
      const t0 = now + start;
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(gain, t0 + 0.014);
      env.gain.setValueAtTime(gain * 0.85, t0 + dur * 0.35);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      env.connect(fanfareFilter);

      const oscSine = ctx.createOscillator();
      oscSine.type = 'sine';
      oscSine.frequency.setValueAtTime(freq, t0);
      oscSine.connect(env);

      const oscTri = ctx.createOscillator();
      oscTri.type = 'triangle';
      oscTri.frequency.setValueAtTime(freq, t0);
      const triGain = ctx.createGain();
      triGain.gain.value = 0.38;
      oscTri.connect(triGain);
      triGain.connect(env);

      startShot(oscSine, t0);
      startShot(oscTri, t0);
      oscSine.stop(t0 + dur + 0.02);
      oscTri.stop(t0 + dur + 0.02);
    });
  }

  return {
    toggle: () => setEnabled(muted),
    setEnabled,
    setLevel(value) {
      level = Math.max(0, Math.min(1, value));
      mix();
    },
    setMenu(value) {
      inMenu = value;
      mix();
    },
    reset,
    update,
    playLapChime, playF1CountdownBeep, playRailImpact, playRaceFinishFanfare,
    isMuted: () => muted,
    isEnabled: () => enabled,
  };
}

// Retain the existing standalone rumble and overrun pops on the fallback vehicle.
function baselineVoice(ctx, masterGain, options) {
  const rumbleSubOsc = ctx.createOscillator();
  const rumbleOutGain = ctx.createGain();
  rumbleOutGain.gain.value = 0;
  const rumbleLowpass = ctx.createBiquadFilter();
  rumbleLowpass.frequency.value = 95;
  rumbleSubOsc.connect(rumbleLowpass).connect(rumbleOutGain).connect(masterGain);
  rumbleSubOsc.start();
  const userRumbleAmount = options.rumbleAmount ?? 1.0;
  const userSputterAmount = options.sputterAmount ?? 1.0;

  // Smoothed telemetry state
  let smoothNormSpeed = 0.0;
  let smoothAccelRate = 0.0;
  let smoothBoostBlend = 0.0;
  let smoothHillAndCurlLoad = 0.0;
  let prevSpeed = 0.0;
  let prevTimeMs = performance.now();
  let nextSputterTime = 0;

  function firePop(
      delayS = 0.0, intensity = 1.0, mode = 'idle') {

    const t0 = ctx.currentTime + delayS;
    const isIdleStumble = mode === 'idle';
    const isOverrunBackfire = mode === 'overrun';
    const v = 0.92 + 0.16 * Math.random();

    const tPop = t0 + 0.012;
    const dur = isOverrunBackfire ? 0.050 : 0.038;

    const thumpOsc = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thumpOsc.type = 'sine';
    thumpOsc.frequency.setValueAtTime((isIdleStumble ? 76.0 : 98.0) * v, tPop);
    thumpOsc.frequency.exponentialRampToValueAtTime(
        (isIdleStumble ? 40.0 : 45.0) * v, tPop + dur);

    const peakGain = Math.min(0.30, (isIdleStumble ? 0.12 : 0.18) * intensity);
    thumpGain.gain.setValueAtTime(0.0001, tPop);
    thumpGain.gain.linearRampToValueAtTime(peakGain, tPop + 0.003);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, tPop + dur);

    thumpOsc.connect(thumpGain);
    thumpGain.connect(masterGain);
    thumpOsc.start(tPop);
    thumpOsc.stop(tPop + dur + 0.01);
  }

  function triggerSputterBurst(intensity, resolvedMode) {
    const numPops =
        resolvedMode === 'overrun' ? 1 + Math.floor(Math.random() * 2) : 1;
    let offset = 0.0;
    for (let i = 0; i < numPops; i++) {
      firePop(
          offset, intensity * (0.85 + 0.20 * Math.random()), resolvedMode);
      offset += 0.075 + 0.065 * Math.random();
    }
  }
  function update(state) {
    const nowMs = performance.now();
    const dt = Math.min(0.1, Math.max(0.004, (nowMs - prevTimeMs) * 0.001));
    prevTimeMs = nowMs;

    // Pitch follows how close each car is to its own top speed.
    const rawSpeed = Math.abs(state.speed || 0.0);
    const targetNormSpeed = Math.min(1.45, state.basic ? rawSpeed / 0.204 : 1.35 * rawSpeed / (state.topSpeed || 0.235));
    const rawAccel = (targetNormSpeed - prevSpeed) / dt;
    prevSpeed = targetNormSpeed;

    const speedAlpha = 1.0 - Math.exp(-9.5 * dt);
    const accelAlpha = 1.0 - Math.exp(-6.5 * dt);
    const boostAlpha = 1.0 - Math.exp(-6.0 * dt);
    const loadAlpha = 1.0 - Math.exp(-7.5 * dt);

    smoothNormSpeed += (targetNormSpeed - smoothNormSpeed) * speedAlpha;
    smoothAccelRate += (rawAccel - smoothAccelRate) * accelAlpha;

    const isBoostActive = (state.boostActive || 0) > 0 || (state.basic && rawSpeed > 0.245);
    const targetBoost = isBoostActive ? 1.0 : 0.0;
    smoothBoostBlend += (targetBoost - smoothBoostBlend) * boostAlpha;

    // Compute track uphill slope & Cat/Lamp spiral curl load so the engine
    // noticeably decelerates and lugs down when climbing hills or curling
    // around the Cat Helix & Lamp Corkscrew
    const slope = typeof state.slope === 'number'            ? state.slope :
        state.tangent && typeof state.tangent.y === 'number' ? state.tangent.y :
                                                               0.0;
    const sPos =
        typeof state.s === 'number' ? ((state.s % 3.12) + 3.12) % 3.12 : -1.0;

    // Cat Helix (s in [0.42, 1.34]) and Lamp Corkscrew (s in [1.48, 2.48]) curl
    // deceleration profile: Strongest during entry braking & uphill spiral
    // climb, then releasing as the kart dives out the exit
    let spiralCurlLoad = 0.0;
    if (sPos >= 0.40 && sPos <= 1.34) {
      const uCat = (sPos - 0.40) / 0.94;
      const entryFade = Math.min(1.0, uCat / 0.16);
      const exitFade = Math.min(1.0, (1.0 - uCat) / 0.28);
      // Peak deceleration load in the upper entry & climb (uCat = 0.12..0.58)
      const climbShape =
          0.35 + 0.65 * Math.exp(-Math.pow((uCat - 0.32) / 0.28, 2.0));
      spiralCurlLoad = entryFade * exitFade * climbShape;
    } else if (sPos >= 1.46 && sPos <= 2.48) {
      const uLamp = (sPos - 1.46) / 1.02;
      const entryFade = Math.min(1.0, uLamp / 0.16);
      const exitFade = Math.min(1.0, (1.0 - uLamp) / 0.26);
      // Peak deceleration load in the tight corkscrew entry & ascending loop
      // (uLamp = 0.15..0.62)
      const climbShape =
          0.35 + 0.65 * Math.exp(-Math.pow((uLamp - 0.38) / 0.28, 2.0));
      spiralCurlLoad = entryFade * exitFade * climbShape;
    }

    // Uphill slope lugging (>0 slows engine down significantly; <0 downhill
    // lets engine wind up)
    const uphillLug = slope > 0.0 ? slope * 0.72 : slope * 0.32;
    const targetHillAndCurlLoad =
        Math.max(-0.12, Math.min(0.36, uphillLug + spiralCurlLoad * 0.18));
    smoothHillAndCurlLoad +=
        (targetHillAndCurlLoad - smoothHillAndCurlLoad) * loadAlpha;

    const clampedNorm = Math.min(1.08, smoothNormSpeed);
    const decelFactor = Math.min(
        1.0,
        Math.max(
            0.0,
            (-smoothAccelRate - 0.06) / 0.55 +
                Math.max(0.0, smoothHillAndCurlLoad) * 0.75));
    const accelKick = smoothAccelRate >= 0.0 ?
        Math.min(0.11, smoothAccelRate * 0.075) :
        Math.max(-0.14, smoothAccelRate * 0.12);

    // --- EXPANDED DRIVING PITCH CURVE WITH HILL & SPIRAL DECELERATION ---
    // Maps the active driving speed band (`clampedNorm` 0.50 -> 1.02, i.e. 38
    // -> 77 km/h) across a wide, expressive RPM range (`0.68x` uphill/spiral
    // lug -> `1.28x` fast straightaway -> `1.44x` boost) so slowing down on
    // hills or inside the Cat and Lamp curls is immediately audible!
    let baseRate;
    if (clampedNorm <= 0.48) {
      // 0 -> 36 km/h launch roll-out: 0.66x -> 0.74x
      baseRate = 0.66 + (clampedNorm / 0.48) * (0.74 - 0.66);
    } else if (clampedNorm <= 0.78) {
      // 36 -> 58 km/h (Uphill climbs & Cat/Lamp spiral curls!): steep 0.74x ->
      // 0.96x curve
      baseRate = 0.74 + ((clampedNorm - 0.48) / 0.30) * (0.96 - 0.74);
    } else {
      // 58 -> 78 km/h (Fast straightaways & downhill spiral exits): 0.96x
      // -> 1.28x
      baseRate = 0.96 + ((clampedNorm - 0.78) / 0.24) * (1.28 - 0.96);
    }

    const targetCruiseRate = Math.max(
        0.66,
        Math.min(
            1.46,
            baseRate - smoothHillAndCurlLoad + 0.16 * smoothBoostBlend +
                accelKick));
    const targetF0 = Math.round(122.0 * targetCruiseRate);
    const now = ctx.currentTime;
    if (rumbleSubOsc && rumbleOutGain) {
      const subHz = Math.min(82.0, Math.max(40.0, targetF0 * 0.5));
      rumbleSubOsc.frequency.setTargetAtTime(subHz, now, 0.03);
      const subGain = Math.min(
          0.20,
          0.075 * userRumbleAmount *
              (0.85 + 0.35 * Math.min(1.0, clampedNorm) +
               Math.max(0.0, smoothHillAndCurlLoad) * 0.8));
      rumbleOutGain.gain.setTargetAtTime(subGain, now, 0.04);
    }
    if (userSputterAmount > 0.05 && now >= nextSputterTime) {
      if (decelFactor > 0.22 && smoothNormSpeed > 0.22) {
        triggerSputterBurst(userSputterAmount * 0.85, 'overrun');
        nextSputterTime = now +
            (0.60 + 0.75 * Math.random()) / Math.max(0.3, userSputterAmount);
      } else if (smoothNormSpeed < 0.10) {
        triggerSputterBurst(userSputterAmount * 0.45, 'idle');
        nextSputterTime = now +
            (3.20 + 2.50 * Math.random()) / Math.max(0.3, userSputterAmount);
      } else {
        nextSputterTime = now + 0.35;
      }
    }

  }
  function stop() {
    rumbleOutGain.gain.setTargetAtTime(0, ctx.currentTime, .006);
    rumbleSubOsc.stop(ctx.currentTime + .04);
  }
  return { car: 4, update, stop };
}

export const createWebAudioSynth = createGoWhispeHybridAudio;
