// "Review my body": the screen. Adapted from the kit's js/twin/view.mjs (18 Dec 2026). Renderer only: it reads the model
// from js/twin/bridge.js connect() and the host's options, writes nothing to the plan, and is fully disposable.
//
// Shred changes to the supplied view (docs/twin/INTEGRATION.md lists them all):
//  - App colours and fonts (CSS variables pass into the shadow root); logical CSS properties so right-to-left mirrors.
//  - Only measures with at least one reading are listed (production rule: omit unavailable rows).
//  - 7/28/90/365-day comparisons with coverage and the reason when one is withheld; first and latest comparable
//    readings, dated; lab results shown one by one (result to result), never as a trend line.
//  - Training context says "not recorded" for unknown effort, minutes, surface and shoes.
//  - Coaching: small win after a break, a smaller restart, and the reached-goal choices from js/goalrecord.js with
//    preview, confirm, keep as it is and undo. Nothing is changed without a tap on Confirm.
//  - The six-cue practice moved to Mind (js/twin/practice.js), so the drill exists once.
//  - Anatomy opens through the host (onAnatomy) and only the views the host allows; no 3D atlas here (retired 19 Dec 2026).
//  - The kit's demo mode and sample labels are gone (no sample data ships).
import { fields, groups, shift, trend, compare, baseline, results, month, muscle, environment, pattern, scenario, review, WINDOWS } from './core.js';
import { bedWindow, walkWeek } from '../twin-whatif.js';

const SOURCE = { device: 'from your watch or phone', manual: 'you entered it', lab: 'lab result you entered', estimate: 'an estimate, not a test', task: 'from an in-app task' };
const fmtDay = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const signed = v => (v > 0 ? '+' : '') + v;
// Averages are shown at the precision the measure is recorded in: whole steps, beats and minutes; one decimal otherwise.
const WHOLE = ['steps', 'pulse', 'load'];
const rnd = (k, v) => v == null ? v : WHOLE.includes(k) ? Math.round(v) : Math.round(v * 10) / 10;

export function mount(container, model, { onAction, onNav, onAnatomy, onGoal, onRevoke, anatomy = [], coaching = {}, replayWhy = '', lab = null } = {}) {
  if (!model) return () => {};
  const s = model.state, host = document.createElement('section');
  host.className = 'twin-host';
  container.append(host);
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>
  :host{display:block;color:var(--text,#e9eaec);font:16px/1.5 var(--f-body,system-ui);color-scheme:dark}
  [hidden]{display:none!important}
  *{box-sizing:border-box}article{max-inline-size:960px;margin:auto;padding:8px 4px 48px}
  .eb{font:600 12px/1.6 var(--f-body,system-ui);letter-spacing:1.2px;text-transform:uppercase;color:var(--z2,#cdb68a)}
  h1,h2,p{margin:0}h1{font:600 clamp(28px,6vw,44px)/1.1 var(--f-display,system-ui);margin:8px 0 12px}h2{font:600 20px/1.3 var(--f-display,system-ui)}
  p,output{color:var(--text-2,#b6bbc2);font-size:15px;margin:8px 0;display:block}.big{font:600 30px/1.2 var(--f-data,monospace);color:var(--text,#fff)}
  .grid{display:grid;grid-template-columns:1.25fr 1fr;gap:12px;margin:12px 0;align-items:start}
  .card,details{background:var(--surface,#15171a);border:1px solid var(--line,#2b2f35);padding:18px;border-radius:var(--r-md,18px);min-inline-size:0;overflow-wrap:anywhere}
  details{margin-block-start:12px}summary{cursor:pointer;font-weight:600;padding:3px 0;min-block-size:44px;display:flex;align-items:center}
  button,select{color:inherit;background:var(--surface-2,#1d2024);border:1px solid var(--line-strong,#4b5159);border-radius:22px;padding:10px 15px;min-block-size:44px;font:inherit;font-size:15px;cursor:pointer;max-inline-size:100%}
  button.primary{background:var(--z2,#cdb68a);color:var(--on-accent,#121009);font-weight:650;border-color:transparent}button[aria-pressed="true"]{border-color:var(--z2,#cdb68a);color:var(--z1,#e2d4b4)}
  input{accent-color:var(--z2,#cdb68a);inline-size:100%;min-block-size:34px;margin:0}svg{display:block;inline-size:100%;max-block-size:170px}
  .row{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}.stack{display:flex;flex-wrap:wrap;gap:8px;margin-block-start:10px}
  .hero{background:var(--surface-2,#1d2024);border:1px solid var(--line,#2b2f35);padding:18px;border-radius:var(--r-md,18px)}
  .line{border-block-end:1px solid var(--line,#2b2f35);padding:8px 0}.warn{color:var(--warn,#d9a05f)}
  label{font-size:14px;color:var(--text-2,#b6bbc2)}:focus-visible{outline:3px solid var(--info,#97afd0);outline-offset:3px}
  @media(max-width:700px){.grid{grid-template-columns:1fr}.card,details{padding:14px}}
  @media(prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
  </style>
  <article><div class="row"><span class="eb">Review my body</span><span class="eb" id="date"></span></div>
  <h1>Your records, side by side</h1>
  <div class="hero"><span class="eb">One thing to review</span><h2 id="action"></h2><div class="stack" id="links"></div></div>
  <div class="grid"><section class="card" id="progress"><div class="row"><span class="eb">Progress</span><select id="field" aria-label="Measurement"></select></div>
  <div class="big" id="value"></div><p id="detail"></p>
  <div class="stack" role="group" aria-label="Compare over" id="wins"></div><output id="diff" aria-live="polite"></output><p id="base"></p><div id="labs"></div>
  <svg id="plot" viewBox="0 0 340 124" role="img"></svg>
  <label>Review up to <span id="end"></span><input id="time" type="range" min="-27" max="0" value="0" aria-label="Review up to this day"></label></section>
  <section class="card"><span class="eb">Last 7 days</span><h2>Training context</h2><p id="context"></p>
  <select id="group" aria-label="Muscle group"></select><p id="load"></p><p id="feel"></p>
  <p>Session minutes are the whole workout, so they are never added up across muscle groups. No recovery percentage is worked out.</p></section></div>
  <section class="card" id="coach" hidden><span class="eb">Coaching</span><div id="coachBody"></div><output id="coachOut" aria-live="polite"></output></section>
  <details id="checks"><summary>My check-up</summary><p>Latest reading of each measure you have, with where it came from.</p><div id="checkList"></div></details>
  <details><summary>What changed together?</summary><p id="pattern"></p><p>Same-day records only. This comparison cannot show cause.</p></details>
  <details id="movement"><summary>Movement</summary><p id="ref"></p><div id="replayBox" hidden>
  <svg viewBox="0 0 250 188" role="img" aria-label="Single-angle knee drawing"><path id="leg" stroke="var(--z2,#cdb68a)" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" fill="none"/><circle cx="118" cy="88" r="8" fill="var(--z1,#e2d4b4)"/></svg>
  <input type="range" id="frame" min="0" value="0" aria-label="Replay frame"><output id="angle" aria-live="polite"></output><button type="button" id="play">Play</button>
  <p>One angle only. It does not recreate your whole movement.</p></div><div class="stack" id="moveLinks"></div></details>
  <details><summary>Explore a training schedule</summary><label>Sessions each week<input id="days" type="range" min="0" max="7" value="3"></label><label>Minutes each session<input id="minutes" type="range" min="5" max="120" step="5" value="30"></label><output id="plan"></output><label>Walking days each week<input id="wdays" type="range" min="0" max="7" value="0"></label><label>Minutes each walk<input id="wmin" type="range" min="5" max="60" step="5" value="20"></label><output id="wplan"></output><label>Bedtime <input id="bed" type="time"></label><label>Get up <input id="up" type="time"></label><output id="bplan"></output><p>Time only. Your plan stays as it is.</p></details>
  <details id="monthly"><summary>Month so far</summary><div id="story"></div></details>
  <p id="foot"></p><div class="stack" id="footLinks"></div></article>`;
  const el = id => root.getElementById(id), put = (id, str) => { el(id).textContent = str; };
  const add = (id, tag, str, click) => { const x = document.createElement(tag); x.textContent = str; if (tag === 'button') x.type = 'button'; if (click) x.onclick = click; el(id).append(x); return x; };
  const timers = new Set(); let raf = 0, dead = false;

  put('date', fmtDay(s.day));
  const act = review(s); put('action', act);
  if (/^Pain/.test(act) && onNav) add('links', 'button', 'Open Rehab', () => onNav('rehab')).className = 'primary';
  if (onAction) add('links', 'button', 'Open my weekly review', () => onAction('review'));
  add('links', 'button', 'See this month', () => { el('monthly').open = true; el('monthly').querySelector('summary').focus(); el('monthly').scrollIntoView?.({ block: 'start' }); });

  // Progress: only measures that have readings.
  const have = Object.keys(fields).filter(k => s.rows.some(r => r.key === k));
  for (const k of have) {
    const o = document.createElement('option'); o.value = k; o.textContent = fields[k][0]; el('field').append(o);
    const { last } = trend(s, k), box = add('checkList', 'div', ''); box.className = 'line row';
    const b = document.createElement('button'); b.type = 'button'; b.textContent = fields[k][0];
    b.onclick = () => { el('field').value = k; el('time').value = 0; graph(); el('field').focus(); };
    box.append(b, document.createTextNode(`${last.value} ${fields[k][1]} · ${SOURCE[last.source]} · ${fmtDay(last.day)}`));
  }
  if (!have.length) { el('progress').replaceChildren(Object.assign(document.createElement('p'), { textContent: 'Nothing to compare yet. Steps, sleep, mood, resting pulse, waist, blood results and workouts appear here once they are on this phone.' })); el('checks').hidden = true; }
  else el('field').value = have.includes('steps') ? 'steps' : have[0];
  let win = 7;
  for (const n of WINDOWS) { const b = add('wins', 'button', n + ' days', () => { win = n; graph(); }); b.dataset.n = n; }
  function graph() {
    if (!have.length) return;
    const end = shift(s.day, +el('time').value), k = el('field').value, [, unit] = fields[k];
    const { last, series } = trend(s, k, end);
    for (const b of el('wins').children) b.setAttribute('aria-pressed', String(+b.dataset.n === win));
    put('end', fmtDay(end)); put('value', last ? `${last.value} ${unit}` : 'No entry');
    put('detail', last ? `Last recorded ${fmtDay(last.day)} · ${SOURCE[last.source]}` : 'No reading by this date');
    const sparse = ['a1c', 'vo2lab'].includes(k);
    el('wins').hidden = sparse;
    if (!sparse) {
      const c = compare(s, k, win, end);
      put('diff', c.withheld ? `No ${win}-day comparison. ${c.withheld}` :
        `Average of the latest ${win} days: ${rnd(k, c.now.avg)} ${unit} (${c.now.count} ${c.needed === 1 ? 'readings' : 'days'}). The ${win} days before: ${rnd(k, c.before.avg)} ${unit} (${c.before.count}). Change ${signed(rnd(k, c.delta))} ${unit}.`);
      if (c.stale) el('diff').append(Object.assign(document.createElement('span'), { className: 'warn', textContent: ` The latest reading is from ${fmtDay(last.day)}, so this is out of date.` }));
    } else put('diff', '');
    const bl = baseline(s, k);
    put('base', !bl.first ? '' : bl.count === 1 ? `One comparable reading so far (${fmtDay(bl.first.day)}), so no change is shown.` :
      `First comparable: ${bl.first.value} ${unit} on ${fmtDay(bl.first.day)}. Latest: ${bl.last.value} ${unit} on ${fmtDay(bl.last.day)} (${signed(bl.change)} ${unit} over ${bl.days} days).${bl.other ? ` ${bl.other} reading${bl.other === 1 ? '' : 's'} from another method left out.` : ''}`);
    el('labs').replaceChildren();
    if (sparse) for (const r of results(s, k).reverse()) add('labs', 'p', `${fmtDay(r.day)}: ${r.value} ${unit}${r.change == null ? ' · first result of this kind' : ` · ${signed(r.change)} ${unit} since ${fmtDay(r.since)}`}`).className = 'line';
    if (sparse && results(s, k).length < 2) add('labs', 'p', 'Two results are needed before a change is shown. A single result is a result, not a finding.');
    const a = series.filter(x => x.day >= shift(end, -27)), v = a.map(x => x.value), lo = Math.min(...v), hi = Math.max(...v);
    let prev, svg = [15, 61, 107].map(y => `<path d="M8 ${y}H332" stroke="var(--line,#2b2f35)"/>`).join('');
    for (const r of a) {
      const x = 332 - (Date.parse(end) - Date.parse(r.day)) / 864e5 * 12, y = hi === lo ? 61 : 107 - (r.value - lo) / (hi - lo) * 92;
      if (prev && x - prev.x === 12) svg += `<path stroke="var(--z2,#cdb68a)" stroke-width="2" d="M${prev.x} ${prev.y}L${x} ${y}"/>`;
      svg += `<circle fill="var(--z2,#cdb68a)" cx="${x}" cy="${y}" r="3"></circle>`; prev = { x, y };
    }
    el('plot').innerHTML = svg; el('plot').style.display = a.length ? 'block' : 'none';
    el('plot').setAttribute('aria-label', a.length ? `${fields[k][0]}, last 28 days: ` + a.map(r => `${fmtDay(r.day)} ${r.value}`).join(', ') : 'No readings in these 28 days');
  }
  el('time').oninput = el('field').onchange = graph; graph();

  // Training context.
  const env = environment(s), word = v => (v === 'unknown' ? 'not recorded' : v);
  put('context', env ? `${word(env.last.sport)} · ${fmtDay(env.last.day)} · surface ${word(env.last.surface)} · shoes ${word(env.last.shoe)}. ` + (env.prior ? (env.changes.length ? `Changed since ${fmtDay(env.prior.day)}: ${env.changes.join(' and ')}.` : 'No change on record since the last session of this kind.') : 'First recorded session of this kind.') : 'No completed workout in the last 7 days.');
  for (const g of groups) { const o = document.createElement('option'); o.value = g; o.textContent = g; el('group').append(o); }
  el('group').value = env?.last.groups[0] || groups[0];
  function workload() {
    const m = muscle(s, el('group').value);
    put('load', !m.sessions ? 'No workout for this group in the last 7 days.' :
      `${m.sessions} workout${m.sessions === 1 ? '' : 's'} on ${m.days} day${m.days === 1 ? '' : 's'}` + (m.timed ? ` · ${m.minutes} min timed` : ' · minutes not recorded') +
      (m.dosed ? ` · effort × minutes ${m.exposure} (${m.dosed} with effort recorded)` : ' · effort not recorded'));
    put('feel', m.note);
  }
  el('group').onchange = workload; workload();

  // Coaching: one card, only what applies; nothing changes without Confirm, and Undo restores it.
  const cb = el('coachBody');
  if (coaching.win) { el('coach').hidden = false; add('coachBody', 'p', coaching.win); }
  if (coaching.restart) { el('coach').hidden = false; add('coachBody', 'p', coaching.restart); if (onNav) add('coachBody', 'button', 'Show a shorter session', () => onNav('train')); }
  if (coaching.goal && onGoal) {
    el('coach').hidden = false; add('coachBody', 'p', coaching.goal.win);
    const row = document.createElement('div'); row.className = 'stack'; row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'What next'); cb.append(row);
    for (const c of coaching.goal.choices) { const b = document.createElement('button'); b.type = 'button'; b.textContent = c.label; b.onclick = () => previewGoal(c); row.append(b); }
  }
  function previewGoal(c) {
    const out = el('coachOut'); out.replaceChildren();
    out.append(document.createTextNode(`${c.preview} `));
    const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'primary'; ok.textContent = 'Confirm';
    const keep = document.createElement('button'); keep.type = 'button'; keep.textContent = 'Keep as it is';
    keep.onclick = () => { out.textContent = 'Nothing changed.'; };
    ok.onclick = () => {
      const undo = onGoal(coaching.goal.id, c.id); out.replaceChildren(document.createTextNode(undo ? 'Saved. Pick another option above to change it. ' : 'This goal can no longer take that choice. Nothing changed.'));
      if (typeof undo === 'function') { const u = document.createElement('button'); u.type = 'button'; u.textContent = 'Undo'; u.onclick = () => { undo(); out.textContent = 'Undone. Your goal is as it was.'; }; out.append(u); }
    };
    out.append(ok, keep);
  }

  const p = pattern(s, 'sleep', 'mood');
  put('pattern', p ? `Your mood rating averaged ${p.means[0]}/5 on ${p.counts[0]} days with under ${p.cut} minutes of sleep, and ${p.means[1]}/5 on ${p.counts[1]} days with ${p.cut} minutes or more.` : 'Log sleep and mood on the same days. Each half of this comparison needs at least five days from the last four weeks.');

  // Movement: an approved replay when the host has one; otherwise why not, and reference anatomy if allowed.
  const frames = model.replay || [], bar = el('frame');
  put('ref', frames.length ? `${model.side === 'L' ? 'Left' : 'Right'} knee · approved replay. Blank frames were not measured.` : replayWhy || 'No approved movement replay on this phone.');
  for (const a of anatomy.filter(x => x.where === 'movement')) add('moveLinks', 'button', a.label, () => onAnatomy?.(a.id));
  function stop() { cancelAnimationFrame(raf); raf = 0; put('play', 'Play'); }
  function draw() {
    const { t, v } = frames[+bar.value], a = v * Math.PI / 180;
    el('leg').setAttribute('d', v === null ? '' : `M118 12V88L${118 - 77 * Math.sin(a)} ${88 + 77 * Math.cos(a)}`);
    put('angle', ((t - frames[0].t) / 1000).toFixed(2) + ' s · ' + (v === null ? 'not measured' : Math.round(v) + '° bend'));
  }
  if (frames.length) {
    el('replayBox').hidden = false; bar.max = frames.length - 1; bar.oninput = () => { stop(); draw(); }; draw();
    el('play').onclick = () => {
      if (raf) return stop();
      if (+bar.value === frames.length - 1) bar.value = 0;
      const offset = performance.now() - frames[+bar.value].t;
      const tick = now => { if (dead) return; while (+bar.value < frames.length - 1 && frames[+bar.value + 1].t <= now - offset) bar.value = +bar.value + 1; draw(); if (+bar.value === frames.length - 1) stop(); else raf = requestAnimationFrame(tick); };
      put('play', 'Pause'); raf = requestAnimationFrame(tick);
    };
    el('movement').ontoggle = () => { if (!el('movement').open) stop(); };
  }

  const plan = () => { const d = +el('days').value, t = +el('minutes').value, a = scenario(d, t); put('plan', `${d} × ${t} min = ${a.weekly} min a week · ${a.fourWeeks} min over four weeks`); };
  el('days').oninput = el('minutes').oninput = plan; plan();
  // 27 Dec 2026 (six-month Twin brief, section 4): walking and bedtime as plain sums (js/twin-whatif.js). Nothing is saved.
  const walk = () => { const d = +el('wdays').value, t = +el('wmin').value; put('wplan', d ? `${d} × ${t} min walking = ${walkWeek(d, t)} min a week` : ''); };
  const bed = () => { const m = bedWindow(el('bed').value, el('up').value); put('bplan', m == null ? '' : `${Math.floor(m / 60)} h ${m % 60} min in bed. This is time set aside for sleep, not sleep itself.`); };
  el('wdays').oninput = el('wmin').oninput = walk; el('bed').oninput = el('up').oninput = bed; walk(); bed();

  const m = month(s);
  add('story', 'p', m.sessions ? `${m.sessions} completed workout${m.sessions === 1 ? '' : 's'} on ${m.days} day${m.days === 1 ? '' : 's'} this month` + (m.timed ? ` · ${m.minutes} min timed (${m.timed} of ${m.sessions} timed)` : '') + '.' : 'No completed workouts this month yet.');
  if (model.lines.length) { add('story', 'p', 'From your monthly report:'); for (const line of model.lines) add('story', 'p', line); }
  add('story', 'p', 'This week: ' + m.action);
  put('foot', `Private to you, on this phone. ${s.conflicts ? `${s.conflicts} conflicting entr${s.conflicts === 1 ? 'y' : 'ies'} left out.` : ''}`);
  if (onNav) add('footLinks', 'button', 'Attention practice (in Mind)', () => onNav('brain'));
  if (onNav) add('footLinks', 'button', 'Organs and my blood results', () => onNav('organs'));
  if (onRevoke) add('footLinks', 'button', 'Turn this review off', () => onRevoke());
  // twinLab switch (18 Dec 2026): timeline, muscle map, joined-up week, story, knee, brain. Loaded only when on.
  if (lab) import('./lab.js').then(m => { if (!dead && host.isConnected) m.mountLab(root, s, { ...lab, have }); }).catch(e => console.warn('twin lab', e));

  const hide = () => { if (document.hidden) stop(); };
  document.addEventListener('visibilitychange', hide);
  return () => { dead = true; stop(); for (const t of timers) clearTimeout(t); document.removeEventListener('visibilitychange', hide); host.remove(); };
}
