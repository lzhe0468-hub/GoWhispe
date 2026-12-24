// Adaptive race music. Three seamless stems share one clock: beat, melody and heat (top layer).
// The tempo is set by the start gantry: one lamp = two beats, so the hook lands as the lights go out.
const songs = { suzuka_gp: { loop: 54.4, src: './music/suzuka_gp.js' } };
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
  let volume = 50, on = true, ctx, master, filter, gains = {}, sources = [], mode = 'off', startedAt = 0, ticket = 0;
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
    ctx.resume();
  }
  const level = () => on && isSoundOn() ? (volume/100)**1.5 : 0;
  const glide = (param, value, time) => param.setTargetAtTime(value, ctx.currentTime, time);
  function play(buffer, name, when, loop, offset = 0) {
    const gain = new GainNode(ctx, { gain: name === 'heat' ? 0 : 1 });
    const node = new AudioBufferSourceNode(ctx, { buffer, loop: Boolean(loop), loopStart: HEAD, loopEnd: HEAD+(loop || 0) });
    node.connect(gain).connect(filter);
    node.start(when, offset);
    gains[name] = gain.gain;
    sources.push([node, gain]);
  }
  function clear(fade) {
    ticket++;
    for (const [node, gain] of sources) { glide(gain.gain, 0, fade/4); node.stop(ctx.currentTime+fade); }
    sources = []; gains = {}; mode = 'off';
  }
  // First lamp: intro. Lights out: the loops.
  async function arm(track) {
    if (ctx) clear(.15);
    if (!songs[track] || !volume || !on) return;
    open();
    const id = ticket;
    mode = 'intro';
    const t0 = ctx.currentTime, buffers = await preload(track);
    if (!buffers || id !== ticket || mode !== 'intro') return;
    filter.frequency.cancelScheduledValues(0); filter.frequency.value = 20000;
    glide(master.gain, level(), .03);
    // If decoding took a moment, skip ahead to stay with the lamps.
    play(buffers.intro, 'intro', 0, 0, ctx.currentTime-t0);
  }
  async function drop(track) {
    const song = songs[track];
    if (!song || !volume || mode !== 'intro') return;
    const id = ticket, buffers = await preload(track);
    if (!buffers || id !== ticket) return;
    clear(.03);
    mode = 'race';
    startedAt = ctx.currentTime+.01;
    for (const name of ['beat', 'melody', 'heat']) play(buffers[name], name, startedAt, song.loop);
  }
  function stop() { if (ctx && mode !== 'off') clear(.9); }
  function update(state) {
    if (!ctx || mode === 'off') return;
    glide(master.gain, level(), .05);
    if (mode !== 'race') return;
    const mix = mixFor(state);
    for (const name of ['beat', 'melody', 'heat']) glide(gains[name], mix[name], state.raceFinished ? .6 : name === 'heat' ? .35 : .08);
    glide(filter.frequency, mix.cutoff, state.raceFinished ? .5 : .18);
  }
  function setVolume(v) {
    volume = Math.round(clamp(v/100)*100);
    try { localStorage.setItem(key, String(volume)); } catch {}
    if (ctx && mode !== 'off') glide(master.gain, level(), .05);
  }
  function setOn(v) {
    on = v;
    try { localStorage.setItem(switchKey, v ? '1' : '0'); } catch {}
    if (ctx && mode !== 'off') glide(master.gain, level(), .05);
  }
  return { setOn, get on() { return on; }, preload, arm, drop, stop, update, setVolume, get volume() { return volume; },
    get status() { return { mode, time: ctx ? ctx.currentTime-startedAt : 0, state: ctx?.state, gains: Object.fromEntries(Object.entries(gains).map(([k, p]) => [k, +p.value.toFixed(3)])), master: master?.gain.value, cutoff: filter?.frequency.value }; } };
}
