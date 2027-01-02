// Test log for development: every timed lap with its kit, so one part can be compared at a time.
// To take it out for release, delete this file, testlog.css and the lines marked "test log" in main.js.
import { stock, parts, fields, tune, bike, openWheel, modeKit } from './physics/Setup.js';
import { KMH } from './physics/Cars.js';
import { BASIC_KMH } from './physics/Basic.js';
import { autoTest, kitsToTest, bikeTest, bikeKitsToTest } from './AutoTest.js';
import { t, onLanguageChange } from './i18n.js';

const KEY = 'gowhispe.testlog.v1', KEEP = 60, SHOWN = 12;
// Raise this whenever Pro's driving numbers change. Laps from other numbers stay listed but are not compared.
// 1: G's diffuser from the underbody flow. 2: brake that follows downforce and builds up.
export const REV = 2;
// A kit whose downforce or drag has changed since is caught by its own numbers.
const dated = l => {
  if (l.car===3 && (!l.hybrid || l.regen!==2)) return true; // previous H brake and energy models
  if (bike(l.car) && (!(l.kit.rearFriction > 0) || l.scale !== 8)) return true; // T laps from before a loose rear earned twice as fast and a tight one half
  if (l.mode !== 'pro') return false;
  // G and H laps from before each axle had its own grip (2), and before the wings and the floor on each axle came from the
  // same solution as the lab map (3), and before combined grip and lateral work (5).
  if (openWheel(l.car) && l.axle !== 5) return true;
  const now = tune({ ...l.kit, car: l.car });
  const moved = (a, b) => !(Math.abs(a - b) < .0011); // the log keeps three decimals
  return l.rev !== REV || moved(l.load, now.load) || moved(l.cd, now.cd);
};
const kitKeys = [...parts.map(p => p[0]), ...fields.map(f => f[0])];
// T is tuned by three numbers of its own. All of them are 100 % from the factory.
const bikeKeys = ['rearFriction', 'brakeSensitivity', 'shot'], bikeNames = ['Rear friction', 'Brake sensitivity', 'Nitrous flow rate'];
const keysOf = car => bike(car) ? bikeKeys : kitKeys;
const stockOf = k => stock[k] ?? 100;
const say = (zh, en) => document.documentElement.lang === 'zh-CN' ? zh : en;
const round = (v, n) => +v.toFixed(n);

// Watches the car once per frame and hands over each finished lap. AI laps and jumps are left out, as for records.
export function createRecorder(track, save) {
  let epoch, done, lap, race = 0, slide = null, sinceBrake = Infinity, sinceSpray = Infinity, cooldown = 0;
  function begin(s) {
    if (epoch !== s.lapEpoch || s.lapTimes.length < (done ?? 0)) slide = null;
    if (!s.lapTimes.length) race = Date.now();
    epoch = s.lapEpoch; done = s.lapTimes.length;
    lap = { standing: s.speed < .01, clock: s.currentLapTime, top: 0, low: Infinity, lift: 0, slideSeconds: 0, slideLoss: 0, nitro: 0, hits: 0, touched: -9,
      slides: 0, slideTime: 0, trail: 0, gaps: 0, gapTime: 0, drop: 0, full: 0, lost: 0, sprays: 0, levels: 0, rescue: 0 };
  }
  // T only. A slide counts for the lap it ends in, its seconds of braking and of a full tank for the lap they happen in.
  function watchSlide(s, dt) {
    const braking = s.throttle < 0 && s.speed > .004, struck = s.railHitCooldown > cooldown;
    cooldown = s.railHitCooldown;
    if (s.drift.on) {
      if (!slide) {
        slide = { time: 0, from: s.speed };
        // Brake first, then slide: how long between letting go of the brake and the rear stepping out.
        if (sinceBrake < 1.5) { lap.gaps++; lap.gapTime += sinceBrake; }
      }
      slide.time += dt;
      if (braking) lap.trail += dt;
      if (1 - s.nitro - s.drift.charge < 1e-6) lap.full += dt; // nothing more fits in the tank
    } else if (slide) {
      lap.slides++; lap.slideTime += slide.time; lap.drop += slide.from - s.speed;
      if (struck) lap.lost++;
      slide = null;
    }
    sinceBrake = braking ? 0 : sinceBrake + dt;
    // How full the tank was when a spray began. Short gaps belong to the same one.
    if (s.spraying && sinceSpray > .25) { lap.sprays++; lap.levels += s.nitro; }
    if (braking && sinceSpray < 1) lap.rescue += dt; // on the brakes right after a spray: catching the bike
    sinceSpray = s.spraying ? 0 : sinceSpray + dt;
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
      if (!s.basic && openWheel(s.setup.car) && s.slip?.lost>0 && dt>0) {
        if (Math.max(s.slip.front,s.slip.rear)>.1 || s.slip.angle>.08) lap.slideSeconds+=dt;
        lap.slideLoss+=s.slip.lost;
      }
      const two = bike(s.setup.car);
      if (two) watchSlide(s, dt);
      lap.top = Math.max(lap.top, s.speed); lap.low = Math.min(lap.low, s.speed);
      if (!crossed) return;
      if (s.lastLapValid && s.lapEligible) {
        const aero = s.basic ? s.setup.basic : s.setup, scale = s.basic ? BASIC_KMH : KMH;
        const kit = modeKit(s.setup,s.basic);
        save({
          at: Date.now(), rev: REV, track: track(), car: s.setup.car, mode: s.basic ? 'basic' : 'pro',
          lap: s.lapTimes.length, time: round(now, 3), standing: lap.standing,
          kit: Object.fromEntries([...new Set([...kitKeys, ...keysOf(s.setup.car)])].map(k => [k, kit[k]])), cd: round(aero.cd, 3), load: round(aero.load, 3),
          top: Math.round(lap.top * scale), low: lap.standing ? null : Math.round(lap.low * scale),
          lift: round(lap.lift, 2), nitro: round(lap.nitro, 2), hits: lap.hits,
          ...(!s.basic && openWheel(s.setup.car) && { axle: 5, slideSeconds: round(lap.slideSeconds, 2), slideLoss: round(lap.slideLoss, 7) }),
          ...(s.setup.car===3 && {hybrid:true,regen:2}),
          ...(two && { scale: 8, race, rescue: round(lap.rescue, 2), level: lap.sprays ? round(lap.levels / lap.sprays, 2) : null, slides: lap.slides, slide: lap.slides ? round(lap.slideTime / lap.slides, 2) : null, trail: round(lap.trail, 2),
            gap: lap.gaps ? round(lap.gapTime / lap.gaps, 2) : null, drop: lap.slides ? round(lap.drop / lap.slides * scale, 1) : null, full: round(lap.full, 2), lost: lap.lost }),
        });
      }
      begin(s);
    },
  };
}

const average = (laps, k) => { const v = laps.map(l => l[k]).filter(Number.isFinite); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
// One row per kit on the same track, car and mode. Standing starts and nitrous would hide the part, so those laps stay out.
// T earns its nitrous by drifting, so there it belongs to the kit and those laps count.
export function compareKits(laps) {
  const groups = new Map();
  for (const l of laps) {
    if (l.standing || (l.nitro && !bike(l.car) && !l.hybrid) || l.old || dated(l)) continue;
    const id = JSON.stringify(keysOf(l.car).map(k => l.kit[k]));
    if (!groups.has(id)) groups.set(id, { kit: l.kit, car: l.car, laps: [] });
    groups.get(id).laps.push(l);
  }
  const rows = [...groups.values()].map(({ kit, car, laps: all }) => {
    const best = all.reduce((a, b) => b.time < a.time ? b : a);
    return { kit, stock: keysOf(car).every(k => kit[k] === stockOf(k)), n: all.length,
      ...(bike(car) && Object.fromEntries(['feel', 'slides', 'slide', 'trail', 'gap', 'drop', 'full', 'lost', 'hits', 'level', 'rescue'].map(k => ['avg_' + k, average(all, k)]))),
      best: best.time, mean: all.reduce((a, b) => a + b.time, 0) / all.length, lift: all.reduce((a, b) => a + b.lift, 0) / all.length };
  }).sort((a, b) => a.best - b.best);
  const base = rows.find(r => r.stock);
  for (const r of rows) r.gap = base && !r.stock ? r.best - base.best : null;
  return rows;
}

// Changed parts only: with one change at a time this is the whole story of a lap.
export function kitText(kit, hybrid=false) {
  const list = [];
  if (kit.rearFriction) {
    bikeKeys.forEach((k, i) => { if (kit[k] !== 100) list.push(t(bikeNames[i]) + ' ' + kit[k] + '%'); });
    return list.join(say('、', ', ')) || say('原厂', 'Stock');
  }
  for (const [k, name, choices] of parts) if (kit[k] !== stock[k]) list.push(t(name) + ' ' + t(choices[kit[k]]));
  for (const [k, name, , , , unit] of fields) if (kit[k] !== stock[k]) list.push(t(hybrid && k==='shot'?'Motor output':name) + ' ' + (k === 'damping' ? (kit[k] / 100).toFixed(2) : kit[k] + unit));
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
  // T: how the last race felt comes first, then the numbers that may explain it.
  function feelSection(list) {
    const last = list.find(l => l.race && !dated(l));
    if (!last) return '';
    return `<div class="feel"><span>${say('上一场', 'Last race')}　<b>${kitText(last.kit)}</b><small>${say('开得顺手吗？1 很别扭，5 很顺手。先打分，再看下面的数据。', 'How did it feel? 1 awkward, 5 just right. Score it before reading the numbers.')}</small></span>
      <div role="group" aria-label="${say('顺手程度', 'Feel')}">${[1, 2, 3, 4, 5].map(n => `<button data-feel="${n}" data-race="${last.race}" aria-pressed="${last.feel === n}">${n}</button>`).join('')}</div></div>`;
  }
  function bikeTable(rows) {
    const num = (v, d, unit = '') => v === null ? '—' : v.toFixed(d) + unit;
    const heads = say(['调校', '顺手', '最快', '平均', '圈数', '每圈漂几次', '每次漂多久', '松刹到起漂', '漂移中刹车', '每次掉速', '罐满还在漂', '开喷时罐量', '喷完救车刹车', '碰栏丢氮气'],
      ['Setup', 'Feel', 'Best', 'Average', 'Laps', 'Drifts a lap', 'Each lasts', 'Brake to drift', 'Braking in drift', 'Speed lost each', 'Drift on full tank', 'Tank at spray', 'Braking after spray', 'Lost to rail']);
    return `<div class="scroll"><table class="bike"><thead><tr>${heads.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r =>
      `<tr><td>${kitText(r.kit).split(say('、', ', ')).join('<br>')}</td><td><b>${num(r.avg_feel, 1)}</b></td><td><b>${r.best.toFixed(3)}</b>${r.gap === null ? '' : `<small class="${r.gap < 0 ? 'faster' : 'slower'}">${(r.gap > 0 ? '+' : r.gap < 0 ? '−' : '') + Math.abs(r.gap).toFixed(3)}</small>`}</td>${[
        r.mean.toFixed(3), r.n, num(r.avg_slides, 1), num(r.avg_slide, 2, ' s'), num(r.avg_gap, 2, ' s'), num(r.avg_trail, 1, ' s'), num(r.avg_drop, 0, ' km/h'), num(r.avg_full, 1, ' s'), r.avg_level === null ? '—' : Math.round(r.avg_level * 100) + '%', num(r.avg_rescue, 1, ' s'), num(r.avg_lost, 1)].map(cell).join('')}</tr>`).join('')}</tbody></table></div>
      <p>${say('都是每圈的平均。最快一栏下面的小字是和原厂比。松刹到起漂只算 1.5 秒以内的；每次掉速是起漂和收漂的车速差，负数表示更快了。', 'All are averages per lap. The small figure under the best lap is the gap to stock. Brake to drift counts gaps under 1.5 s. Speed lost is entry minus exit, negative means faster.')}</p>`;
  }
  // The machine's turn: one line, every part changed alone.
  function autoSection(track, car) {
    if (state.basic) return `<p>${say('自动试车只用于进阶模式。基础模式没有弯道限速，配件差别很小。', 'Auto test is for Pro only. Basic has no corner limits, so kits hardly differ.')}</p>`;
    const best = bestLap(), done = machine.get(track + car);
    const line = best ? say(`路线用你的最佳圈（${best.time.toFixed(3)} 秒）。`, `It follows the line of your best lap (${best.time.toFixed(3)} s).`)
      : say('这里还没有最佳圈，先沿赛道中线跑。', 'No best lap here yet, so it follows the centre line.');
    if (bike(car)) return bikeAuto(done, line);
    let table = '';
    if (done) {
      const base = done.rows[0].time;
      table = `<div class="scroll"><table><thead><tr>${say(['配件', '圈速', '和原厂比', '最高车速', '刹车', '撞栏'], ['Kit', 'Lap', 'vs stock', 'Top speed', 'Braking', 'Rail hits']).map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${[...done.rows].sort((a, b) => a.time - b.time).map(r => {
        const gap = r.time - base, isStock = r === done.rows[0];
        return `<tr><td>${kitText(r.kit,car===3)}${r === done.now && !isStock ? `<small>${say('现在这套', 'current kit')}</small>` : ''}</td><td><b>${r.time.toFixed(2)}</b></td><td class="${gap < -.05 ? 'faster' : gap > .05 ? 'slower' : ''}">${isStock ? '—' : (gap > 0 ? '+' : '−') + Math.abs(gap).toFixed(2)}</td><td>${Math.round(r.top)}</td><td>${r.brake.toFixed(1)} s</td><td>${r.hits}</td></tr>`;
      }).join('')}</tbody></table></div>
      <p>${done.line ? '' : say('这次沿赛道中线跑。', 'This run followed the centre line. ')}${say('每套跑 3 个飞行圈取平均。机器一直按 W，只用刹车减速，刹得比人早，所以圈速不用和自己的比，只看和原厂的差。差 0.05 秒以内当作一样。手感还是要自己开。', 'Average of 3 flying laps per kit. The machine holds W and only brakes, earlier than a person, so read the gap to stock, not the lap time. Within 0.05 s counts as equal. Feel still needs a driver.')}</p>`;
    }
    return `<p>${say('机器用同一条路线跑原厂和现在这套，再在现在这套上每次只换一个器件。', 'A machine drives one line with stock and the current kit, then changes one part of that kit at a time. ')}${line}</p>
      <button class="run" data-auto>${done ? say('再跑一次', 'Run again') : say('开始自动试车', 'Start auto test')}</button>${table}`;
  }
  // T: every setup is driven twice, spraying from the middle of the bend and spraying once it is straight.
  function bikeAuto(done, line) {
    const intro = `<p>${say('机器沿同一条路线开，每套调校跑两种喷法：过弯一半就喷，和出弯摆正再喷。每次只改一项。', 'A machine drives one line. Each setup is run in two ways: spraying from mid-bend, and spraying once straight. One setting changes at a time. ')}${line}</p>
      <button class="run" data-auto>${done ? say('再跑一次', 'Run again') : say('开始自动试车', 'Start auto test')}</button>`;
    if (!done) return intro;
    const now = done.rows[0], flows = done.rows.filter(r => r.kit.rearFriction === now.kit.rearFriction && r.kit.brakeSensitivity === now.kit.brakeSensitivity);
    // One plain sentence first. Setups closer than a tenth of a second to the best count as equally quick.
    const best = way => {
      const least = Math.min(...flows.map(r => r[way].time)), good = flows.filter(r => r[way].time < least + .1).map(r => r.kit.shot).sort((a, b) => a - b);
      return good.length === flows.length ? say('都差不多', 'all about equal') : good.map(v => v + '%').join(say('、', ', '));
    };
    const gap = (r, way) => { const g = r[way].time - now[way].time; return r === now ? '' : `<small class="${g < -.1 ? 'faster' : g > .1 ? 'slower' : ''}">${(g > 0 ? '+' : '−') + Math.abs(g).toFixed(2)}</small>`; };
    return `${intro}
      <p class="verdict">${say(`弯里就喷，最快的喷射率：<b>${best('bend')}</b><br>出弯再喷，最快的喷射率：<b>${best('exit')}</b>`, `Spraying in the bend, quickest flow: <b>${best('bend')}</b><br>Spraying once straight, quickest flow: <b>${best('exit')}</b>`)}</p>
      <div class="scroll"><table><thead><tr>${say(['调校', '弯里就喷', '出弯再喷', '哪种喷法快', '每圈撞栏（弯里 / 出弯）'], ['Setup', 'In the bend', 'Once straight', 'Quicker way', 'Rail hits a lap (bend / straight)']).map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${done.rows.map(r => {
        const d = r.bend.time - r.exit.time;
        return `<tr><td>${kitText(r.kit).split(say('、', ', ')).join('<br>')}${r === now ? `<small>${say('现在这套', 'current setup')}</small>` : ''}</td><td><b>${r.bend.time.toFixed(2)}</b>${gap(r, 'bend')}</td><td><b>${r.exit.time.toFixed(2)}</b>${gap(r, 'exit')}</td><td>${Math.abs(d) < .1 ? say('差不多', 'Equal') : d < 0 ? say('弯里就喷', 'In the bend') : say('出弯再喷', 'Once straight')}</td>${cell(r.bend.hits.toFixed(1) + ' / ' + r.exit.hits.toFixed(1))}</tr>`;
      }).join('')}</tbody></table></div>
      <p>${done.line ? '' : say('这次没有用你的路线，按赛道中线靠内侧跑。', 'This run did not use your line, it kept to the inside of the centre line. ')}${say('每格是 12 种开法、每种 2 个飞行圈的平均，小字是和现在这套比。差 0.1 秒以内当作一样。机器不怕撞，也不知道顺不顺手，这两样还是要你来开。', 'Each figure averages 12 drivers with 2 flying laps each. The small figure is the gap to the current setup. Within 0.1 s counts as equal. The machine knows no fear and no feel, that part is yours.')}</p>`;
  }
  async function runAuto(button) {
    if (running) return;
    running = true;
    const track = trackId(), car = state.setup.car, { data, road } = circuit();
    let failed = false;
    try {
      const own = bike(car), kits = own ? bikeKitsToTest(state.setup) : kitsToTest(state.setup);
      const done = await (own ? bikeTest : autoTest)({ track: data, road, car, kits, frames: bestLap()?.frames, onStep: async share => {
        button.textContent = say('正在跑…… ', 'Running… ') + Math.round(share * 100) + '%';
        await new Promise(r => setTimeout(r));
        return dialog.open; // closing the window stops it
      } });
      if (done) machine.set(track + car, { ...done, car, now: done.rows.find(r => kitKeys.every(k => r.kit[k] === state.setup[k])) });
    } catch (err) { console.error(err); failed = true; }
    running = false;
    render();
    if (failed && dialog.open) dialog.querySelector('[data-auto]').textContent = say('没有跑成，再试一次', 'It failed. Try again');
  }
  function render() {
    open.textContent = say('试车记录', 'Test log');
    if (!dialog.open) return;
    const mode = state.basic ? 'basic' : 'pro', car = state.setup.car, track = trackId();
    const here = laps.filter(l => l.track === track && l.car === car && l.mode === mode), rows = compareKits(here), two = bike(car);
    dialog.innerHTML = `
      <header><h2 id="log-title">${say('试车记录', 'Test log')}</h2><button data-copy>${say('复制全部', 'Copy all')}</button><button data-clear>${say('清空', 'Clear')}</button><button data-close>${t('Close')}</button></header>
      ${two ? feelSection(here) : ''}
      <h3>${two ? say('调校对比', 'Setups compared') : say('配件对比', 'Kits compared')}　<small>${code(track)} · ${carName(car)} · ${modeName(mode)}</small></h3>
      ${rows.length && two ? bikeTable(rows) : rows.length ? `<div class="scroll"><table><thead><tr>${say(['配件', '最快', '和原厂比', '平均', '圈数', '平均松油'], ['Kit', 'Best', 'vs stock', 'Average', 'Laps', 'Avg. off throttle']).map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r =>
        `<tr><td>${kitText(r.kit,car===3)}</td><td><b>${r.best.toFixed(3)}</b></td><td class="${r.gap < 0 ? 'faster' : r.gap > 0 ? 'slower' : ''}">${r.gap === null ? '—' : (r.gap > 0 ? '+' : r.gap < 0 ? '−' : '') + Math.abs(r.gap).toFixed(3)}</td><td>${r.mean.toFixed(3)}</td><td>${r.n}</td><td>${r.lift.toFixed(1)} s</td></tr>`).join('')}</tbody></table></div>`
        : `<p>${say('这里还没有可以对比的圈。跑完第 2 圈就会出现。', 'Nothing to compare here yet. Lap 2 is the first to count.')}</p>`}
      <p>${car===3 ? say('起步圈和旧版圈不参与对比。使用电池助推的圈照常算。自动试车不使用电池助推。','Flying laps with electric assist count. Older laps are excluded. Auto test runs without electric assist.') : two ? say('起步圈和旧数值的圈不参与对比。用过氮气的圈照常算。', 'Standing starts and laps on old numbers are left out. Laps with nitrous count.') : say('起步圈、用过氮气的圈和旧数值跑的圈不参与对比。', 'Standing starts, laps with nitrous and laps on old numbers are left out.')}</p>
      <h3>${say('自动试车', 'Auto test')}　<small>${code(track)} · ${carName(car)}</small></h3>
      ${autoSection(track, car)}
      <h3>${say('最近几圈', 'Recent laps')}　<small>${say('全部赛道和车型', 'All tracks and cars')}</small></h3>
      ${laps.length ? `<div class="scroll"><table><thead><tr>${say(['赛道', '车型', '圈速', '改了什么', '松油', '侧滑时间', '最高 / 最低', '撞栏', '助推', '时间'], ['Track', 'Car', 'Lap', 'Changed', 'Off throttle', 'Sliding', 'Top / low', 'Rail hits', 'Boost', 'When']).map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${laps.slice(0, SHOWN).map(l =>
        `<tr>${cell(code(l.track))}${cell(carName(l.car) + ' ' + modeName(l.mode))}<td><b>${l.time.toFixed(3)}</b>${l.standing ? `<small>${say('起步圈', 'standing')}</small>` : ''}${!l.old && dated(l) ? `<small>${say('旧数值', 'old numbers')}</small>` : ''}</td>${cell(kitText(l.kit,l.hybrid))}${cell(l.old ? null : l.lift.toFixed(1) + ' s')}${cell(l.slideSeconds === undefined ? null : l.slideSeconds.toFixed(1) + ' s')}${cell(l.old ? null : l.top + ' / ' + (l.low ?? '—'))}${cell(l.hits)}${cell(l.old ? null : l.nitro ? l.nitro.toFixed(1) + ' s' : '0')}${cell(when(l))}</tr>`).join('')}</tbody></table></div>`
        : `<p>${say('还没有记录。跑完一圈就会自动记下。', 'No laps yet. Each finished lap is added by itself.')}</p>`}
      <p>${session ? say('浏览器没有允许保存，关闭页面后记录会消失。', 'The browser refused to save. These laps are gone when the page closes.') : say(`只存在这个浏览器里，最多保留 ${KEEP} 圈。自动驾驶不记录。`, `Kept in this browser only, ${KEEP} laps at most. Auto drive is not recorded.`)}</p>`;
  }
  const autoText = () => [...machine].flatMap(([id, d]) => ['', ['auto test', id, d.line ? 'best lap line' : 'centre line'].join('\t'), ...d.rows.map(r => r.bend ? [kitText(r.kit), 'bend', r.bend.time.toFixed(3), r.bend.hits.toFixed(1), 'exit', r.exit.time.toFixed(3), r.exit.hits.toFixed(1)].join('\t') : [kitText(r.kit,d.car===3), r.time.toFixed(3), (r.time - d.rows[0].time).toFixed(3), Math.round(r.top), r.brake.toFixed(2), r.hits].join('\t'))]);
  const asText = () => [['time', 'rev', 'track', 'car', 'mode', 'lap', 'lapTime', 'standing', 'changed', 'Cd', '-Cl', 'top', 'low', 'offThrottle', 'railHits', 'nitrous', 'feel', 'drifts', 'driftAvg', 'brakeToDrift', 'brakeInDrift', 'speedLost', 'fullTank', 'driftsLost', 'tankAtSpray', 'brakeAfterSpray', 'electricAssistSeconds', 'wheelspinSeconds', 'slideSeconds', 'lateralWorkDeskM2PerS2'].join('\t'),
    ...laps.map(l => [l.old ? 'earlier best' : new Date(l.at).toISOString(), l.rev ?? 1, code(l.track), carName(l.car), l.mode, l.lap ?? '', l.time, l.standing ? 1 : 0, kitText(l.kit,l.hybrid), l.cd ?? '', l.load ?? '', l.top ?? '', l.low ?? '', l.lift ?? '', l.hits ?? '', l.hybrid?'':l.nitro ?? '', ...['feel', 'slides', 'slide', 'gap', 'trail', 'drop', 'full', 'lost', 'level', 'rescue'].map(k => l[k] ?? ''),l.hybrid?l.nitro:'', l.spin ?? '', l.slideSeconds ?? '', l.slideLoss ?? ''].join('\t')), ...autoText()].join('\n');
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
    else if (b?.dataset.feel) {
      for (const l of laps) if (l.race === +b.dataset.race && bike(l.car)) l.feel = +b.dataset.feel;
      keep(); render();
      dialog.querySelector(`[data-feel="${b.dataset.feel}"]`)?.focus();
    }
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
