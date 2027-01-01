// Adaptive race & home music.
// - suzuka_gp: three seamless stems share one clock (beat, melody, heat) aligned to the start gantry.
// - shadow (04): v8, rhythm, theme and a speed layer that plays through the whole loop.
// - apex_gp (02): starts at bar 1, loops from bar 3; its intro rings on past lights out, so the ground never stops dead.
// - winter (05): a ten-beat pickup, then 40 bars from the drum entrance, wrapping through the opening theme.
// - home: seamless single-track loop played on the welcome/home screen.
const songs = {
  apex_gp: { loop: 68, start: 4.25, tail: true, floor: 5000, src: './music/apex_gp.js', stems: ['beat', 'melody', 'heat'], hasIntro: true },
  suzuka_gp: { loop: 54.4, src: './music/suzuka_gp.js', stems: ['beat', 'melody', 'heat'], hasIntro: true },
  shadow: { loop: 68, padded: true, floor: 6000, src: './music/shadow.js', stems: ['beat', 'melody', 'heat'], hasIntro: true },
  winter: { loop: 68, padded: true, floor: 6000, src: './music/winter.js', stems: ['beat', 'melody', 'heat'], hasIntro: true },
  home: { loop: 70, start: 2, src: './music/home.js' },
};
const HEAD = .2;            // loop points sit inside the file, away from the MP3 edges
const key = 'gowhispe.music.v1', switchKey = 'gowhispe.music.on.v1';
const clamp = v => Math.max(0, Math.min(1, v));

const packPromises = {};
function decodeBase64(b64) {
  const bin = atob(b64), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}
function loadPack(track, src) {
  const cached = window.__GOWHISPE_MUSIC__?.[track];
  if (cached) return Promise.resolve(cached);
  return packPromises[track] ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = () => {
      const data = window.__GOWHISPE_MUSIC__?.[track];
      data ? resolve(data) : reject(new Error(`Missing music pack: ${track}`));
    };
    script.onerror = () => { delete packPromises[track]; reject(new Error(`Failed to load ${src}`)); };
    document.head.appendChild(script);
  });
}

// Pure mapping from car state to the mix, so it can be tested without audio.
export function mixFor(state, topSpeed = state.basic ? .222 : state.topSpeed || .235) {
  if (state.raceFinished) return { beat: 0, melody: .8, heat: 0, cutoff: 900 };
  const pace = clamp((state.speed || 0)/topSpeed);
  const last = (state.lapCount || 1) >= 3 ? .55 : 0;
  const heat = state.spraying ? 1 : Math.max(last, clamp((pace-.5)/.35));
  return { beat: 1, melody: 1, heat, cutoff: state.spraying ? 20000 : 1400*(20000/1400)**clamp(pace/.45) };
}

export function createRaceMusic(isSoundOn) {
  let volume = 50, on = true, ctx, master, filter, gains = {}, sources = [], mode = 'off', activeSong = null, startedAt = 0, ticket = 0, wantHome = false, unlockBound = false;
  try { const v = localStorage.getItem(key); if (v !== null && v >= 0 && v <= 100) volume = +v; on = localStorage.getItem(switchKey) !== '0'; } catch {}
  const loaded = {};
  // Decoding needs no user gesture on an offline context.
  function preload(track) {
    const song = songs[track];
    if (!song) return null;
    return loaded[track] ??= loadPack(track, song.src)
      .then(stems => Promise.all(Object.entries(stems).map(async ([name, b64]) => (
        [name, await new OfflineAudioContext(2, 1, 44100).decodeAudioData(decodeBase64(b64))]
      ))))
      .then(Object.fromEntries)
      .catch(error => { console.error('Music unavailable', error); delete loaded[track]; return null; });
  }
  function open() {
    if (!ctx) {
      ctx = new AudioContext();
      master = new GainNode(ctx, { gain: 0 });
      filter = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 20000, Q: .8 });
      filter.connect(master).connect(ctx.destination);
      document.addEventListener('visibilitychange', () => document.hidden ? ctx.suspend() : ctx.resume());
    }
    ctx.resume().catch(() => {});
  }
  function bindHomeUnlock() {
    if (unlockBound) return;
    unlockBound = true;
    const wake = () => {
      if (!wantHome) return;
      open();
      if (mode === 'off' && volume && on) playHome();
      if (ctx?.state === 'running') {
        window.removeEventListener('pointerdown', wake, true);
        window.removeEventListener('pointerup', wake, true);
        window.removeEventListener('keydown', wake, true);
        unlockBound = false;
      }
    };
    window.addEventListener('pointerdown', wake, true);
    window.addEventListener('pointerup', wake, true);
    window.addEventListener('keydown', wake, true);
  }
  const level = () => on && isSoundOn() ? (volume/100)**1.5 : 0;
  const glide = (param, value, time) => param.setTargetAtTime(value, ctx.currentTime, time);
  // Schedule only actual volume changes. End mute at exactly zero.
  let lastLevel;
  function mixVolume(time) {
    const value = mode === 'home' ? level() * .85 : level();
    if (lastLevel === value) return;
    lastLevel = value;
    const gain = master.gain;
    const now = ctx.currentTime;
    if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(now);
    else gain.cancelScheduledValues(now);
    if (value === 0) gain.linearRampToValueAtTime(0, now + .03);
    else glide(gain, value, time);
  }
  function play(buffer, name, when, loop, offset = 0, start = HEAD) {
    const gain = new GainNode(ctx, { gain: name === 'heat' ? 0 : 1 });
    const node = new AudioBufferSourceNode(ctx, { buffer, loop: Boolean(loop), loopStart: start, loopEnd: start+(loop || 0) });
    node.connect(gain).connect(filter);
    node.start(when, offset);
    gains[name] = gain.gain;
    sources.push([node, gain]);
  }
  function clear(fade) {
    ticket++;
    for (const [node, gain] of sources) { glide(gain.gain, 0, fade/4); node.stop(ctx.currentTime+fade); }
    sources = []; gains = {}; mode = 'off'; activeSong = null;
  }
  // Home background music (v5 A): seamless loop on the welcome page.
  async function playHome() {
    wantHome = true;
    if (mode === 'home') { if (ctx) mixVolume(.2); return; }
    if (ctx) clear(.45);
    const song = songs.home;
    if (!song || !volume || !on) return;
    open();
    bindHomeUnlock();
    const id = ticket;
    mode = 'home';
    activeSong = 'home';
    const buffers = await preload('home');
    if (id !== ticket || mode !== 'home' || !wantHome) return;
    if (!buffers) { mode = 'off'; activeSong = null; return; }
    filter.frequency.cancelScheduledValues(0); filter.frequency.value = 18000;
    mixVolume(.6);
    startedAt = ctx.currentTime + .01;
    play(buffers.main, 'main', startedAt, song.loop, 0, song.start);
  }
  // First lamp: arm the intro even if currently silent, so unmuting stays in sync.
  async function arm(track) {
    wantHome = false;
    if (ctx) clear(.15);
    const song = songs[track];
    if (!song || !song.hasIntro) return;
    open();
    const id = ticket;
    mode = 'intro';
    activeSong = track;
    const t0 = ctx.currentTime, buffers = await preload(track);
    if (!buffers || id !== ticket || mode !== 'intro') return;
    filter.frequency.cancelScheduledValues(0); filter.frequency.value = 20000;
    mixVolume(.03);
    // If decoding took a moment, skip ahead to stay with the lamps.
    if (song.hasIntro && buffers.intro) play(buffers.intro, 'intro', 0, 0, ctx.currentTime-t0);
  }
  async function drop(track) {
    const song = songs[track];
    if (!song || mode !== 'intro' || track !== activeSong) return;
    const id = ticket, buffers = await preload(track);
    if (!buffers || id !== ticket) return;
    // A song with a tail keeps its intro playing out under the first bars.
    const ringing = song.tail ? sources : [];
    if (song.tail) { sources = []; gains = {}; ticket++; } else clear(.03);
    mode = 'race';
    activeSong = track;
    startedAt = ctx.currentTime+.01;
    mixVolume(.12);
    for (const name of song.stems) play(buffers[name], name, startedAt, song.loop, song.padded ? HEAD : 0, song.start);
    sources.push(...ringing);
  }
  function stop() {
    wantHome = false;
    if (ctx && mode !== 'off') clear(.9);
  }
  function update(state) {
    if (!ctx || mode === 'off') return;
    mixVolume(.05);
    if (mode !== 'race' || !state) return;
    const mix = mixFor(state);
    for (const name of songs[activeSong].stems) {
      glide(gains[name], mix[name], state.raceFinished ? .6 : name === 'heat' ? .35 : .08);
    }
    // Songs with a floor open up with speed too, but less than Suzuka, so their detail stays audible through slow corners.
    const floor = songs[activeSong].floor;
    const cutoff = floor && !state.raceFinished
      ? floor + (20000 - floor) * (mix.cutoff - 1400) / 18600 : mix.cutoff;
    glide(filter.frequency, cutoff, state.raceFinished ? .5 : .18);
  }
  function setVolume(v) {
    volume = Math.round(clamp(v/100)*100);
    try { localStorage.setItem(key, String(volume)); } catch {}
    if (volume && on && wantHome && mode === 'off') playHome();
    if (ctx && mode !== 'off') mixVolume(.05);
  }
  function setOn(v) {
    on = v;
    try { localStorage.setItem(switchKey, v ? '1' : '0'); } catch {}
    if (ctx && mode !== 'off') mixVolume(.05);
    if (v && wantHome && mode === 'off') playHome();
  }
  return { setOn, get on() { return on; }, preload, playHome, arm, drop, stop, update, setVolume, get volume() { return volume; },
    get status() { return { mode, activeSong, time: ctx ? ctx.currentTime-startedAt : 0, state: ctx?.state, gains: Object.fromEntries(Object.entries(gains).map(([k, p]) => [k, +p.value.toFixed(3)])), master: master?.gain.value, cutoff: filter?.frequency.value }; } };
}
