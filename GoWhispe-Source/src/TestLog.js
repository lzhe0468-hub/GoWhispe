// Test log for development: every timed lap with its kit, so one part can be compared at a time.
// To take it out for release, delete this file, testlog.css and the lines marked "test log" in main.js.
import { stock, parts, fields, tune } from './physics/Setup.js';
import { KMH } from './physics/Cars.js';
import { BASIC_KMH } from './physics/Basic.js';
import { autoTest, kitsToTest } from './AutoTest.js';
import { t, onLanguageChange } from './i18n.js';

const KEY = 'gowhispe.testlog.v1', KEEP = 60, SHOWN = 12;
// Raise this whenever Pro's driving numbers change. Laps from other numbers stay listed but are not compared.
// 1: G's diffuser from the underbody flow. 2: brake that follows downforce and builds up.
export const REV = 2;
// A kit whose downforce or drag has changed since is caught by its own numbers.
const dated = l => {
  if (l.mode !== 'pro') return false;
  const now = tune({ ...l.kit, car: l.car });
  const moved = (a, b) => !(Math.abs(a - b) < .0011); // the log keeps three decimals
  return l.rev !== REV || moved(l.load, now.load) || moved(l.cd, now.cd);
};
const kitKeys = [...parts.map(p => p[0]), ...fields.map(f => f[0])];
const say = (zh, en) => document.documentElement.lang === 'zh-CN' ? zh : en;
const round = (v, n) => +v.toFixed(n);

// Watches the car once per frame and hands over each finished lap. AI laps and jumps are left out, as for records.
export function createRecorder(track, save) {
  let epoch, done, lap;
  function begin(s) {
    epoch = s.lapEpoch; done = s.lapTimes.length;
    lap = { standing: s.speed < .01, clock: s.currentLapTime, top: 0, low: Infinity, lift: 0, nitro: 0, hits: 0, touched: -9 };
  }
  return {
    // Sliding along a rail reports several contacts a second. Together they are one hit.
    hit() { if (!lap) return; if (lap.clock - lap.touched > .5) lap.hits++; lap.touched = lap.clock; },
    update(s) {
      if (!lap || epoch !== s.lapEpoch || s.lapTimes.length < done) begin(s);
      if (s.autopilot || s.countdownLocked || s.victoryCruise) return;
      const crossed = s.lapTimes.length > done, now = crossed ? s.lastLapTime : s.currentLapTime;
      const dt = Math.max(0, now - lap.clock);
      lap.clock = now;
      if (s.throttle <= 0) lap.lift += dt;
      if (s.spraying) lap.nitro += dt;
      lap.top = Math.max(lap.top, s.speed); lap.low = Math.min(lap.low, s.speed);
      if (!crossed) return;
      if (s.lastLapValid && s.lapEligible) {
        const aero = s.basic ? s.setup.basic : s.setup, scale = s.basic ? BASIC_KMH : KMH;
        save({
          at: Date.now(), rev: REV, track: track(), car: s.setup.car, mode: s.basic ? 'basic' : 'pro',
          lap: s.lapTimes.length, time: round(now, 3), standing: lap.standing,
          kit: Object.fromEntries(kitKeys.map(k => [k, s.setup[k]])), cd: round(aero.cd, 3), load: round(aero.load, 3),
          top: Math.round(lap.top * scale), low: lap.standing ? null : Math.round(lap.low * scale),
          lift: round(lap.lift, 2), nitro: round(lap.nitro, 2), hits: lap.hits,
        });
      }
      begin(s);
    },
  };
}

// One row per kit on the same track, car and mode. Standing starts and nitrous would hide the part, so those laps stay out.
export function compareKits(laps) {
  const groups = new Map();
  for (const l of laps) {
    if (l.standing || l.nitro || l.old || dated(l)) continue;
    const id = JSON.stringify(kitKeys.map(k => l.kit[k]));
    if (!groups.has(id)) groups.set(id, { kit: l.kit, laps: [] });
    groups.get(id).laps.push(l);
  }
  const isStock = kit => kitKeys.every(k => kit[k] === stock[k]);
  const rows = [...groups.values()].map(({ kit, laps: all }) => {
    const best = all.reduce((a, b) => b.time < a.time ? b : a);
    return { kit, stock: isStock(kit), n: all.length, best: best.time, mean: all.reduce((a, b) => a + b.time, 0) / all.length, lift: all.reduce((a, b) => a + b.lift, 0) / all.length };
  }).sort((a, b) => a.best - b.best);
  const base = rows.find(r => r.stock);
  for (const r of rows) r.gap = base && !r.stock ? r.best - base.best : null;
  return rows;
}

// Changed parts only: with one change at a time this is the whole story of a lap.
export function kitText(kit) {
  const list = [];
  for (const [k, name, choices] of parts) if (kit[k] !== stock[k]) list.push(t(name) + ' ' + t(choices[kit[k]]));
  for (const [k, name, , , , unit] of fields) if (kit[k] !== stock[k]) list.push(t(name) + ' ' + (k === 'damping' ? (kit[k] / 100).toFixed(2) : kit[k] + unit));
  return list.join(say('、', ', ')) || say('原厂', 'Stock');
}

function load() {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY));
    if (Array.isArray(kept)) return kept.filter(l => l && l.time > 0 && l.kit && l.track)
      .map(l => ({ ...l, kit: { ...stock, ...l.kit } })); // laps from before a new setting ran it at stock
  } catch { /* damaged entry */ }
  return null;
}

// The first time, start from the best laps already kept for the ghosts. They are only read, never changed.
function oldBests(tracks) {
  const list = [];
  for (const { id } of tracks) for (const [car, name] of [[1, ''], [3, 'gw03.'], [2, 'gw02.'], [4, 'gw04.']]) for (const mode of ['pro', 'basic']) {
    try {
      const best = JSON.parse(localStorage.getItem('deskrace.ghost.v1.' + (mode === 'pro' ? 'v21.' : '') + name + (id === 'shadow' ? 'shadow.v5' : id)));
      if (best?.time > 0) list.push({ old: true, track: id, car, mode, time: round(best.time, 3), kit: Object.fromEntries(kitKeys.map(k => [k, best.setup?.[k] ?? stock[k]])) });
    } catch { /* no record */ }
  }
  return list;
}

export function installTestLog({ tracks, state, trackId, after, circuit, bestLap }) {
  let laps = load() ?? oldBests(tracks), session = false, running = false;
  const machine = new Map(); // auto test results of this visit, by track and car
  const code = id => tracks.find(x => x.id === id)?.code ?? id, carName = c => 'GOHST'[c - 1], modeName = m => t(m === 'pro' ? 'Pro' : 'Basic');
  function keep() {
    try { localStorage.setItem(KEY, JSON.stringify(laps)); session = false; } catch { session = true; }
  }
  const recorder = createRecorder(trackId, lap => { laps.unshift(lap); laps.length = Math.min(laps.length, KEEP); keep(); });

  const open = document.createElement('button'), dialog = document.createElement('dialog');
  open.type = 'button'; open.id = 'open-log'; open.setAttribute('aria-haspopup', 'dialog');
  dialog.id = 'test-log'; dialog.setAttribute('aria-labelledby', 'log-title');
  after.after(open); open.after(dialog);

  const cell = v => `<td>${v ?? '—'}</td>`;
  const when = l => l.old ? say('以前的最佳圈', 'Earlier best') : new Date(l.at).toLocaleString(document.documentElement.lang, { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
  // The machine's turn: one line, every part changed alone.
  function autoSection(track, car) {
    if (car === 5) return `<p>${say('自动试车比较的是空气动力部件，T 没有这些部件。', 'The auto test compares aero parts. T has none.')}</p>`;
    if (state.basic) return `<p>${say('自动试车只用于进阶模式。基础模式没有弯道限速，配件差别很小。', 'Auto test is for Pro only. Basic has no corner limits, so kits hardly differ.')}</p>`;
    const best = bestLap(), done = machine.get(track + car);
    const line = best ? say(`路线用你的最佳圈（${best.time.toFixed(3)} 秒）。`, `It follows the line of your best lap (${best.time.toFixed(3)} s).`)
      : say('这里还没有最佳圈，先沿赛道中线跑。', 'No best lap here yet, so it follows the centre line.');
    let table = '';
    if (done) {
      const base = done.rows[0].time;
      table = `<div class="scroll"><table><thead><tr>${say(['配件', '圈速', '和原厂比', '最高车速', '刹车', '撞栏'], ['Kit', 'Lap', 'vs stock', 'Top speed', 'Braking', 'Rail hits']).map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${[...done.rows].sort((a, b) => a.time - b.time).map(r => {
        const gap = r.time - base, isStock = r === done.rows[0];
        return `<tr><td>${kitText(r.kit)}${r === done.now && !isStock ? `<small>${say('现在这套', 'current kit')}</small>` : ''}</td><td><b>${r.time.toFixed(2)}</b></td><td class="${gap < -.05 ? 'faster' : gap > .05 ? 'slower' : ''}">${isStock ? '—' : (gap > 0 ? '+' : '−') + Math.abs(gap).toFixed(2)}</td><td>${Math.round(r.top)}</td><td>${r.brake.toFixed(1)} s</td><td>${r.hits}</td></tr>`;
      }).join('')}</tbody></table></div>
      <p>${done.line ? '' : say('这次沿赛道中线跑。', 'This run followed the centre line. ')}${say('每套跑 3 个飞行圈取平均。机器一直按 W，只用刹车减速，刹得比人早，所以圈速不用和自己的比，只看和原厂的差。差 0.05 秒以内当作一样。手感还是要自己开。', 'Average of 3 flying laps per kit. The machine holds W and only brakes, earlier than a person, so read the gap to stock, not the lap time. Within 0.05 s counts as equal. Feel still needs a driver.')}</p>`;
    }
    return `<p>${say('机器用同一条路线跑原厂和现在这套，再在现在这套上每次只换一个器件。', 'A machine drives one line with stock and the current kit, then changes one part of that kit at a time. ')}${line}</p>
      <button class="run" data-auto>${done ? say('再跑一次', 'Run again') : say('开始自动试车', 'Start auto test')}</button>${table}`;
  }
  async function runAuto(button) {
    if (running) return;
    running = true;
    const track = trackId(), car = state.setup.car, { data, road } = circuit();
    let failed = false;
    try {
      const done = await autoTest({ track: data, road, car, kits: kitsToTest(state.setup), frames: bestLap()?.frames, onStep: async share => {
        button.textContent = say('正在跑…… ', 'Running… ') + Math.round(share * 100) + '%';
        await new Promise(r => setTimeout(r));
        return dialog.open; // closing the window stops it
      } });
      if (done) machine.set(track + car, { ...done, now: done.rows.find(r => kitKeys.every(k => r.kit[k] === state.setup[k])) });
    } catch (err) { console.error(err); failed = true; }
    running = false;
    render();
    if (failed && dialog.open) dialog.querySelector('[data-auto]').textContent = say('没有跑成，再试一次', 'It failed. Try again');
  }
  function render() {
    open.textContent = say('试车记录', 'Test log');
    if (!dialog.open) return;
    const mode = state.basic ? 'basic' : 'pro', car = state.setup.car, track = trackId();
    const rows = compareKits(laps.filter(l => l.track === track && l.car === car && l.mode === mode));
    dialog.innerHTML = `
      <header><h2 id="log-title">${say('试车记录', 'Test log')}</h2><button data-copy>${say('复制全部', 'Copy all')}</button><button data-clear>${say('清空', 'Clear')}</button><button data-close>${t('Close')}</button></header>
      <h3>${say('配件对比', 'Kits compared')}　<small>${code(track)} · ${carName(car)} · ${modeName(mode)}</small></h3>
      ${rows.length ? `<div class="scroll"><table><thead><tr>${say(['配件', '最快', '和原厂比', '平均', '圈数', '平均松油'], ['Kit', 'Best', 'vs stock', 'Average', 'Laps', 'Avg. off throttle']).map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r =>
        `<tr><td>${kitText(r.kit)}</td><td><b>${r.best.toFixed(3)}</b></td><td class="${r.gap < 0 ? 'faster' : r.gap > 0 ? 'slower' : ''}">${r.gap === null ? '—' : (r.gap > 0 ? '+' : r.gap < 0 ? '−' : '') + Math.abs(r.gap).toFixed(3)}</td><td>${r.mean.toFixed(3)}</td><td>${r.n}</td><td>${r.lift.toFixed(1)} s</td></tr>`).join('')}</tbody></table></div>`
        : `<p>${say('这里还没有可以对比的圈。跑完第 2 圈就会出现。', 'Nothing to compare here yet. Lap 2 is the first to count.')}</p>`}
      <p>${say('起步圈、用过氮气的圈和旧数值跑的圈不参与对比。', 'Standing starts, laps with nitrous and laps on old numbers are left out.')}</p>
      <h3>${say('自动试车', 'Auto test')}　<small>${code(track)} · ${carName(car)}</small></h3>
      ${autoSection(track, car)}
      <h3>${say('最近几圈', 'Recent laps')}　<small>${say('全部赛道和车型', 'All tracks and cars')}</small></h3>
      ${laps.length ? `<div class="scroll"><table><thead><tr>${say(['赛道', '车型', '圈速', '改了什么', '松油', '最高 / 最低', '撞栏', '氮气', '时间'], ['Track', 'Car', 'Lap', 'Changed', 'Off throttle', 'Top / low', 'Rail hits', 'Nitrous', 'When']).map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${laps.slice(0, SHOWN).map(l =>
        `<tr>${cell(code(l.track))}${cell(carName(l.car) + ' ' + modeName(l.mode))}<td><b>${l.time.toFixed(3)}</b>${l.standing ? `<small>${say('起步圈', 'standing')}</small>` : ''}${!l.old && dated(l) ? `<small>${say('旧数值', 'old numbers')}</small>` : ''}</td>${cell(kitText(l.kit))}${cell(l.old ? null : l.lift.toFixed(1) + ' s')}${cell(l.old ? null : l.top + ' / ' + (l.low ?? '—'))}${cell(l.hits)}${cell(l.old ? null : l.nitro ? l.nitro.toFixed(1) + ' s' : '0')}${cell(when(l))}</tr>`).join('')}</tbody></table></div>`
        : `<p>${say('还没有记录。跑完一圈就会自动记下。', 'No laps yet. Each finished lap is added by itself.')}</p>`}
      <p>${session ? say('浏览器没有允许保存，关闭页面后记录会消失。', 'The browser refused to save. These laps are gone when the page closes.') : say(`只存在这个浏览器里，最多保留 ${KEEP} 圈。自动驾驶不记录。`, `Kept in this browser only, ${KEEP} laps at most. Auto drive is not recorded.`)}</p>`;
  }
  const autoText = () => [...machine].flatMap(([id, d]) => ['', ['auto test', id, d.line ? 'best lap line' : 'centre line'].join('\t'), ...d.rows.map(r => [kitText(r.kit), r.time.toFixed(3), (r.time - d.rows[0].time).toFixed(3), Math.round(r.top), r.brake.toFixed(2), r.hits].join('\t'))]);
  const asText = () => [['time', 'rev', 'track', 'car', 'mode', 'lap', 'lapTime', 'standing', 'changed', 'Cd', '-Cl', 'top', 'low', 'offThrottle', 'railHits', 'nitrous'].join('\t'),
    ...laps.map(l => [l.old ? 'earlier best' : new Date(l.at).toISOString(), l.rev ?? 1, code(l.track), carName(l.car), l.mode, l.lap ?? '', l.time, l.standing ? 1 : 0, kitText(l.kit), l.cd ?? '', l.load ?? '', l.top ?? '', l.low ?? '', l.lift ?? '', l.hits ?? '', l.nitro ?? ''].join('\t')), ...autoText()].join('\n');
  async function copy(button) {
    let ok = true;
    try { await navigator.clipboard.writeText(asText()); }
    catch {
      const box = document.createElement('textarea');
      box.value = asText(); dialog.append(box); box.select();
      ok = document.execCommand('copy'); box.remove();
    }
    button.textContent = ok ? say('已复制', 'Copied') : say('复制失败', 'Copy failed');
  }
  open.onclick = () => { dialog.showModal(); render(); };
  dialog.onclick = e => {
    const b = e.target.closest('button');
    if (e.target === dialog || b?.hasAttribute('data-close')) dialog.close();
    else if (b?.hasAttribute('data-auto')) runAuto(b);
    else if (b?.hasAttribute('data-copy')) copy(b);
    else if (b?.hasAttribute('data-clear')) {
      if (b.dataset.sure) { laps = []; keep(); render(); }
      else { b.dataset.sure = '1'; b.textContent = say('再点一次清空', 'Click again to clear'); }
    }
  };
  window.addEventListener('keydown', e => { if (dialog.open) e.stopImmediatePropagation(); }, true);
  onLanguageChange(render);
  render();
  return recorder;
}
