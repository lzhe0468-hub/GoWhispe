// The settings dialog behind the gear on the home page: driving, sound and which home display is shown.
// Everything applies at once and is kept on this device.
const KEYS = { gauges: 'gowhispe.hud.gauges.v1', view: 'gowhispe.view.v1', home: 'gowhispe.home.v1', peaks: 'gowhispe.peaks.v1' };
const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const save = (key, value) => { try { localStorage.setItem(key, value); } catch { /* private window */ } };

export function installSettings() {
  const dialog = document.getElementById('drive-options');
  document.getElementById('open-controls').onclick = () => dialog.showModal();
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  window.addEventListener('keydown', (e) => { if (dialog.open) e.stopImmediatePropagation(); }, true);

  // A row of picture buttons where exactly one is on.
  function choice(name, attribute, options, apply) {
    const buttons = dialog.querySelectorAll(`[data-${attribute}]`);
    const set = (value) => {
      apply(value);
      for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset[attribute] === value));
    };
    for (const b of buttons) b.addEventListener('click', () => { set(b.dataset[attribute]); save(KEYS[name], b.dataset[attribute]); });
    const kept = read(KEYS[name]);
    set(options.includes(kept) ? kept : options[0]);
  }
  choice('gauges', 'gauges', ['right', 'center'], (place) => { document.documentElement.dataset.gauges = place; });
  choice('peaks', 'peaks', ['chance', 'moon', 'gold'], (light) => { document.documentElement.dataset.peaks = light; document.dispatchEvent(new Event('peakschange')); });
  choice('home', 'home', ['grid', 'wall'], (name) => { document.documentElement.dataset.homeView = name; });

  return {
    bindEvents(events) {
      ['suzuka_gp','shadow','winter'].forEach((track,i)=>{
        const name='effect'+(i+3);
        KEYS[name]='gowhispe.scene.'+track+'.v1';
        choice(name,name,['normal','random','fixed'],value=>events.set(track,value));
      });
    },
    get open() { return dialog.open; },
    // Remembered camera, 1 or 2.
    get view() { return read(KEYS.view) === '2' ? 2 : 1; },
    keepView(mode) { save(KEYS.view, String(mode)); },
    // channel: { on, volume, setOn(), setVolume() }
    bindSound(id, channel) {
      const row = document.getElementById(id), button = row.querySelector('[role=switch]'), slider = row.querySelector('input'), out = row.querySelector('output');
      const show = () => {
        button.setAttribute('aria-checked', String(channel.on));
        row.classList.toggle('off', !channel.on);
        slider.value = channel.volume; out.textContent = channel.volume;
      };
      button.onclick = () => { channel.setOn(!channel.on); show(); };
      // Moving the slider of a silent channel means it should be heard.
      slider.oninput = () => { channel.setVolume(+slider.value); if (!channel.on) channel.setOn(true); show(); };
      show();
    },
  };
}

// Volume and on/off of the sound effects. 100 is the level the engine was mixed at.
export function effectsChannel(synth) {
  const key = 'gowhispe.sfx.v1';
  let on = true, volume = 100;
  try { const kept = JSON.parse(read(key)); if (kept && kept.volume >= 0 && kept.volume <= 100) { on = kept.on !== false; volume = Math.round(kept.volume); } } catch { /* damaged entry */ }
  const apply = () => synth.setLevel(on ? (volume / 100) ** 1.5 : 0);
  const change = () => { save(key, JSON.stringify({ on, volume })); apply(); };
  apply();
  return { get on() { return on; }, get volume() { return volume; }, setOn(v) { on = v; change(); }, setVolume(v) { volume = v; change(); } };
}
