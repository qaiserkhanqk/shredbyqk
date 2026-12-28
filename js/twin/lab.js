// Twin laboratory sections inside "Review my body" (proto flag twinLab, off; 18 Dec 2026). Drawn into the review's
// shadow root by js/twin/view.js. Logic: js/twin/lab-core.js. Design tokens: js/twin/tokens.js. Nothing here writes the
// plan: the joined-up week is a suggestion the person accepts, edits, postpones or declines (onRespond records it).
import { fields, SPARSE } from './core.js';
import { timeline, beforeAfter, muscleMap, MAP_WORDS, coordinated, story, BRAIN_REGIONS, BRAIN_NOTE } from './lab-core.js';
import { jointSvg, jointRange, jointLegend, jointNote, jointTitle, angleWords, jointForArea } from './joint-drawings.js';
import { labCss } from './tokens.js';

const fmt = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const signed = v => (v > 0 ? '+' : '') + v;
const h = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) k === 'text' ? (e.textContent = v) : e.setAttribute(k, v); e.append(...kids); return e; };

// Where each group sits on the simple front and back outlines (x, y in a 120 x 240 box). Some groups only face one way.
const SPOTS = {
  front: { Chest: [60, 62], Shoulders: [[36, 52], [84, 52]], Arms: [[28, 88], [92, 88]], Core: [60, 98], Quads: [[50, 150], [70, 150]], Calves: null, Glutes: null, Back: null, Hamstrings: null },
  back: { Back: [60, 70], Shoulders: [[36, 52], [84, 52]], Arms: [[28, 88], [92, 88]], Glutes: [60, 124], Hamstrings: [[50, 156], [70, 156]], Calves: [[50, 200], [70, 200]], Chest: null, Quads: null, Core: null },
};
const BODY = 'M60 8a12 12 0 1 1 0 24a12 12 0 1 1 0-24ZM44 36h32l14 16-6 56-8-2 4-46-4 0 4 64-6 108h-12l-4-90-4 90h-12l-6-108 4-64-4 0 4 46-8 2-6-56Z';

/**
 * Add the lab sections to the review. root: the review's shadow root. s: the twin snapshot.
 * opts: { next(group) → day|null, unwell, gate (js/activity-gate.js decision for today), onRespond(choice, response), knee: { side } | null, joint: { id, side } | null, have: field keys with data }
 */
// 23 Dec 2026 (Codex regression brief, Phase 1): a decision that did not arrive is never read as "cleared".
const NO_GATE = Object.freeze({ restricted: false, reason: null, exercise: false, steps: false, text: '' });
export function mountLab(root, s, { next, unwell = false, gate: gateIn = null, plan = null, onRespond, knee = null, joint = null, have = [] } = {}) {
  const gate = gateIn || NO_GATE;
  const style = h('style'); style.textContent = labCss(':host') + `
  .lab{border-color:var(--lab-line)!important;background:var(--lab-surface)!important}
  .lab .eb{color:var(--lab-lime)}.lab button[aria-pressed=true]{border-color:var(--lab-emerald);color:var(--lab-text)}
  .lab table{border-collapse:collapse;width:100%;font-size:14px}.lab td,.lab th{padding:6px 4px;border-bottom:1px solid var(--lab-line);text-align:start;vertical-align:top}
  .lab .sym{font-weight:700;color:var(--lab-lime);min-inline-size:1.2em;display:inline-block}
  .mapwrap{display:flex;gap:12px;align-items:flex-start;flex-wrap:wrap}.mapwrap svg{inline-size:120px;block-size:240px;flex:none}.mapwrap table{flex:1 1 240px}.mapwrap th{white-space:nowrap}
  .knee svg{inline-size:min(100%,280px);block-size:auto}.legend{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:13px}
  .legend i{display:inline-block;inline-size:12px;block-size:12px;border-radius:3px;margin-inline-end:6px;vertical-align:-1px}
  .ba{display:grid;grid-template-columns:1fr 1fr;gap:10px}.ba div{background:var(--lab-surface2);border-radius:12px;padding:10px}`;
  root.append(style);
  const art = root.querySelector('article'), anchor = root.getElementById('monthly');
  const section = (id, eyebrow, title) => { const sec = h('section', { class: 'card lab', id, 'aria-labelledby': id + 'H' }, h('span', { class: 'eb', text: eyebrow }), h('h2', { id: id + 'H', text: title })); art.insertBefore(sec, anchor); return sec; };

  // §22 Monthly story (first: one headline, then the rest).
  const st = story(s), sto = section('labStory', 'Monthly story', st.headline);
  if (st.win) sto.append(h('p', { text: `Small win: ${st.win}.` }));
  sto.append(h('p', { text: st.best ? `Biggest improvement: ${st.best.name}, ${signed(st.best.delta)} ${st.best.unit} over 30 days against the 30 before.` : 'Biggest improvement: not enough comparable readings yet.' }));
  sto.append(h('p', { text: `Next priority: ${st.priority}` }));
  sto.append(h('p', { text: st.next ? `Next check: ${st.next.name}, from ${fmt(st.next.due)}.` : 'Next check: add a waist measurement or a lab result to plan one.' }));

  // §18 One joined-up response.
  const co = coordinated(s, { gate, plan });
  if (co) {
    const sec = section('labWeek', 'This week, joined up', co.title), out = h('output', { 'aria-live': 'polite' });
    sec.append(h('p', { text: 'What your records show:' }), h('ul', {}, ...co.signals.map(x => h('li', { text: x.words }))),
      h('p', { text: 'Suggestion:' }), h('ul', {}, ...co.steps.map(x => h('li', { text: x }))), h('p', { class: 'muted', text: co.uncertainty }));
    const row = h('div', { class: 'stack', role: 'group', 'aria-label': 'Your choice' });
    const choose = (c, words) => { onRespond?.(c, co); out.textContent = words; row.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.c === c))); };
    for (const [c, label, words] of [['accept', 'Save as my choice', 'Saved as your choice for this week. Your training plan itself is unchanged; adjust sessions from Train.'],
      ['edit', 'Change it', 'Open Train to change the sessions; the suggestion stays here.'], ['later', 'Ask me later', 'It will come back next time you open this review.'], ['decline', 'No thanks', 'Fine. Nothing changes.']]) {
      const b = h('button', { type: 'button', 'data-c': c, text: label }); b.onclick = () => choose(c, words); row.append(b);
    }
    sec.append(row, out);
  }

  // §8 Timeline: first reading, latest, 7-365 days, and any two dates side by side.
  if (have.length) {
    const sec = section('labTime', 'Timeline', 'Over time'), pick = h('select', { 'aria-label': 'Measurement for the timeline' });
    for (const k of have) pick.append(h('option', { value: k, text: fields[k][0] }));
    const table = h('table'), a = h('input', { type: 'date', 'aria-label': 'First date' }), b = h('input', { type: 'date', 'aria-label': 'Second date' });
    const slide = h('input', { type: 'range', min: '0', max: '0', value: '0', 'aria-label': 'Move the second date' }), ba = h('div', { class: 'ba' }), why = h('output', { 'aria-live': 'polite' });
    sec.append(pick, table, h('h3', { text: 'Before and after' }), h('div', { class: 'stack' }, h('label', { text: 'From ' }, a), h('label', { text: 'To ' }, b)), h('label', { text: 'Slide the second date ' }, slide), ba, why,
      h('p', { class: 'muted', text: 'Only your own readings, on or just before each date. A missing date stays missing; devices and methods are not mixed.' }));
    const days = () => { const k = pick.value, r = s.rows.filter(x => x.key === k).map(x => x.day); return [...new Set(r)].sort(); };
    const drawBA = () => {
      const k = pick.value, unit = fields[k][1], r = beforeAfter(s, k, a.value, b.value), card = (t, x) => h('div', {}, h('span', { class: 'eb', text: t }), h('p', { text: x ? `${x.value} ${unit}` : 'No reading' }), h('p', { class: 'muted', text: x ? `${fmt(x.day)}${x.age ? ` (${x.age} day${x.age === 1 ? '' : 's'} before the date)` : ''}` : '' }));
      ba.replaceChildren(card('Before', r.A), card('After', r.B));
      why.textContent = r.why || `Change: ${signed(r.change)} ${unit}${r.pct != null ? ` (${signed(r.pct)}%)` : ''}.`;
    };
    const draw = () => {
      const k = pick.value, unit = fields[k][1], rows = timeline(s, k);
      table.replaceChildren(h('caption', { class: 'muted', text: `${fields[k][0]}: each window against the one before it` }), ...rows.map(r => h('tr', {}, h('th', { scope: 'row', text: r.label }), h('td', { text:
        r.id === 'baseline' ? (r.first ? `${r.first.value} ${unit} on ${fmt(r.first.day)} (${r.count} comparable reading${r.count === 1 ? '' : 's'})` : 'None yet')
          : r.id === 'today' ? (r.last ? `${r.last.value} ${unit} on ${fmt(r.last.day)}` : 'None yet')
            : r.withheld ? `Not compared. ${r.withheld}` : `${r.now.avg} ${unit} vs ${r.before.avg} (${signed(r.delta)}); ${r.now.count} and ${r.before.count} ${SPARSE.includes(k) ? 'readings' : 'days'} recorded${r.stale ? '; latest reading is out of date' : ''}` }))));
      const d = days(); slide.max = String(Math.max(0, d.length - 1)); slide.value = slide.max;
      a.value = d[0] || ''; b.value = d.at(-1) || ''; a.max = b.max = s.day; slide.disabled = d.length < 2; drawBA();
    };
    pick.onchange = draw; a.onchange = b.onchange = drawBA;
    slide.oninput = () => { const d = days(); b.value = d[+slide.value] || b.value; drawBA(); };
    pick.value = have.includes('steps') ? 'steps' : have[0]; draw();
  }

  // §12 Front/back muscle workload map: symbols and words, never a recovery percentage.
  {
    const rows = muscleMap(s, { next, unwell }), sec = section('labMap', 'Muscles', 'Muscle workload, last 7 days');
    let side = 'front';
    const toggle = h('div', { class: 'stack', role: 'group', 'aria-label': 'Body side' }), wrap = h('div', { class: 'mapwrap' }), svgBox = h('div'), list = h('table');
    for (const sd of ['front', 'back']) { const bt = h('button', { type: 'button', 'data-side': sd, text: sd === 'front' ? 'Front' : 'Back' }); bt.onclick = () => { side = sd; draw(); }; toggle.append(bt); }
    wrap.append(svgBox, list);
    sec.append(toggle, wrap, h('p', { class: 'muted', text: 'Effort is what you reported after a session. Readiness is not worked out from these signals and no recovery percentage is shown.' + (unwell ? ' You noted feeling unwell, so read workload as context only.' : '') }));
    const fill = r => ({ pain: 'var(--lab-bad)', sore: 'var(--lab-warn)', trained: 'var(--lab-emerald)', rested: 'var(--lab-surface2)', none: 'var(--lab-surface2)' }[r.state]);
    const draw = () => {
      toggle.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.side === side)));
      const spots = SPOTS[side], dots = rows.flatMap(r => { const p = spots[r.group]; if (!p) return []; return (Array.isArray(p[0]) ? p : [p]).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="${fill(r)}" stroke="var(--lab-line)"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-size="11" fill="var(--lab-text)">${MAP_WORDS[r.state].symbol}</text>`); });
      svgBox.innerHTML = `<svg viewBox="0 0 120 240" role="img" aria-label="${side === 'front' ? 'Front' : 'Back'} of a body outline with a mark on each muscle group; the table lists the same."><path d="${BODY}" fill="var(--lab-surface2)" stroke="var(--lab-line)"/>${dots.join('')}</svg>`;
      list.replaceChildren(...rows.filter(r => spots[r.group] !== null).map(r => h('tr', {}, h('th', { scope: 'row' }, h('span', { class: 'sym', 'aria-hidden': 'true', text: MAP_WORDS[r.state].symbol }), r.group), h('td', { text:
        `${MAP_WORDS[r.state].words}. ${r.last ? `Last: ${fmt(r.last)}` : 'No log yet'}${r.sessions ? `; ${r.sessions} session${r.sessions === 1 ? '' : 's'} on ${r.days} day${r.days === 1 ? '' : 's'}` : ''}${r.effort != null ? `; effort ${r.effort}/10 (${r.effortCount} reported)` : r.sessions ? '; effort not reported' : ''}${r.next ? `; next planned ${fmt(r.next)}` : ''}.` }))));
    };
    draw();
  }

  // §11 Joints: articulated drawing for the rehab plan's joint (kneeModel switch). Knee: js/twin/knee.js; hip, ankle,
  // shoulder, elbow, wrist, lower back and neck: js/twin/joint-drawings.js. `knee` is the older name for { side }.
  const jt = joint ? { id: joint.id || jointForArea(joint.area), side: joint.side } : knee ? { id: 'knee', side: knee.side } : null, rg = jt?.id && jointRange(jt.id);
  if (rg) {
    const isKnee = jt.id === 'knee', word = jointTitle(jt.id).replace(/^How an? /, '').split(' ')[0];
    const sec = section(isKnee ? 'labKnee' : 'labJoint', word[0].toUpperCase() + word.slice(1), jointTitle(jt.id)), box = h('div', { class: 'knee' }), out = h('output', { 'aria-live': 'polite' });
    const slide = h('input', { type: 'range', min: String(rg.min), max: String(rg.max), value: String(rg.start), 'aria-label': `Move the ${word} drawing` });
    const draw = () => { box.innerHTML = jointSvg(jt.id, +slide.value, { side: jt.side }); out.textContent = angleWords(jt.id, +slide.value); };
    slide.oninput = draw; draw();
    sec.append(box, h('label', { text: isKnee ? 'Bend ' : 'Move ' }, slide), out, h('div', { class: 'legend' }, ...jointLegend(jt.id).map(l => h('span', {}, h('i', { style: `background:${l.color}` }), l.words))), h('p', { class: 'muted', text: jointNote(jt.id) }));
  }

  // §14 Brain regions, for learning; practice tasks are named, nothing is measured.
  {
    const sec = h('details', { class: 'lab', id: 'labBrain' }, h('summary', { text: 'Brain regions and practice' }), h('p', { class: 'muted', text: BRAIN_NOTE }));
    sec.append(h('table', {}, ...BRAIN_REGIONS.map(r => h('tr', {}, h('th', { scope: 'row', text: r.name }), h('td', { text: r.does + (r.practice ? ` Practice: ${r.practice}` : '') })))));
    art.insertBefore(sec, anchor);
  }
}
