// One plan layout for every Longevity area (QK, 18 Dec 2026: "like a client has entered a futuristic longevity clinic").
// Each area follows the same path: Check (camera or questions) → Your result → Your plan → See a doctor if.
// The plan always has the same four parts, in the same order, so a person learns the layout once:
//   care    what to do for this part of the body (routine, washing, products by ingredient only)
//   food    what to eat, from the app's own food list where it can be
//   habits  sleep, stress, sun, water, alcohol
//   moves   exercises and drills
// Every item is an evidence card (js/beauty/evidence.js shape) with a source. Items with no study behind them are
// marked as our judgement in their source. Cosmetic and lifestyle advice only: no medicine is ever suggested here
// (compliance review, 9 Dec 2026; MEDICINE_INGREDIENTS in js/beauty/evidence.js); medicines go to "See a doctor".
// Pure: returns HTML strings, no DOM. Tested by tests/longevity-plan.test.mjs.
import { simple } from './steps.js';
import { testOpen } from './ux-fold.js';
import { evidenceCard, rank, LEVELS } from './beauty/evidence.js';

export const PARTS = Object.freeze([
  { id: 'care', title: 'Care', icon: '✦' },
  { id: 'food', title: 'Food', icon: '◐' },
  { id: 'habits', title: 'Habits', icon: '☾' },
  { id: 'moves', title: 'Moves and drills', icon: '↻' },
]);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Plan items come in two shapes (hair cards: text + source; skin cards: body + sources). One shape for the card. */
export function norm(c) {
  if (!c) return null;
  const sources = c.sources?.length ? c.sources : c.source ? [{ text: c.source }] : [];
  return { ...c, body: c.body ?? c.text ?? '', sources, why: [].concat(c.why || []).filter(Boolean) };
}
/**
 * 26 Dec 2026 (audit A06): the plan pages ask today's one safety decision before they suggest activity. gate: the result of
 * js/activity-gate.js activityGate(). No answer is not permission, as on the Brain plan. The cards named below go; the gate's
 * own words take their place; massage, breathing, food, sleep and the doctor list stay. It only ever removes.
 */
export const ACTIVITY_CARDS = Object.freeze(['move', 'cardio', 'intervals', 'strengthH', 'walkAfter', 'activeWeek', 'easyDay', 'sweatRinse']);
const HOLD_SRC = 'Our own rule: while a rest day, an ill day, a pause or a safety hold is on, the app suggests no exercise.';
export const activityOK = gate => !!gate && gate.exercise === true;
export function holdActivity(plan = {}, gate = null) {
  if (activityOK(gate)) return plan;
  const out = { ...plan }; let cut = 0;
  for (const p of PARTS) out[p.id] = (plan[p.id] || []).filter(c => !(c && ACTIVITY_CARDS.includes(c.id) && ++cut));
  if (cut && gate?.text) out.moves = [{ id: 'activityHold', title: 'Activity is on hold', body: gate.text, level: 'guidance', sources: [{ text: HOLD_SRC }], why: ['The app suggests no exercise while this is open.'] }, ...out.moves];
  return out;
}
/** Is this a usable plan item: id, title, words, a known evidence level and at least one source. */
export const ok = c => !!(c && c.id && c.title && (c.body || c.text) && LEVELS[c.level] && (c.sources?.length || c.source));

/** Clean a plan: { care, food, habits, moves, doctor } → the same with valid, de-duplicated, evidence-ordered items. */
export function tidy(plan = {}) {
  const seen = new Set(), out = {};
  for (const p of PARTS) out[p.id] = rank((plan[p.id] || []).filter(ok).map(norm).filter(c => !seen.has(c.id) && seen.add(c.id)));
  out.doctor = [...new Set((plan.doctor || []).filter(Boolean))];
  return out;
}
export const count = plan => PARTS.reduce((n, p) => n + (plan[p.id]?.length || 0), 0);

/**
 * The plan section. opts: { id (DOM id prefix), title, lead (one line), doctorTitle, empty }.
 * Parts with nothing in them are left out. The doctor list is always last and stands out.
 */
export function planHTML(plan, { id = 'lp', title = 'Your plan', lead = '', fold = id === 'v', doctorTitle = 'See a doctor if', empty = '' } = {}) {
  const t = tidy(plan), n = count(t);
  // 27 Dec 2026 (QK: "way too crowded"): the steps sit behind the plan's name. Never while activity is on hold: that notice is
  // one of the steps and must be read. "See a doctor if" is always outside the fold.
  if (t.moves.some(c => c.id === 'activityHold')) fold = false;
  const parts = PARTS.filter(p => t[p.id].length).map(p => `<section class="lp-part" data-lppart="${p.id}">
      <div class="lp-head"><span class="lp-icon" aria-hidden="true">${p.icon}</span><b>${esc(p.title)}</b><span class="muted small">${t[p.id].length}</span></div>
      <div class="stack" style="gap:6px">${t[p.id].map(evidenceCard).join('')}</div></section>`).join('');
  // 1 Jan 2027 (QK: "fewer words inside"): the block and its first line are always in view, the other signs one tap under it.
  const li = d => `<li class="small">${esc(d)}</li>`, more = simple() && t.doctor.length > 2 ? t.doctor.slice(1) : [];
  const doc = t.doctor.length ? `<section class="lp-doctor" data-lppart="doctor"><b>${esc(doctorTitle)}</b>
      <ul class="sk-list">${(more.length ? t.doctor.slice(0, 1) : t.doctor).map(li).join('')}</ul>${more.length ? `<details class="lp-more"><summary class="linkbtn">${more.length} more signs</summary><ul class="sk-list">${more.map(li).join('')}</ul></details>` : ''}</section>` : '';
  return `<div class="card lp-plan" id="${esc(id)}Plan" data-lpcount="${n}">
    ${fold && n ? `<details class="lp-fold"${testOpen() ? ' open' : ''}><summary><b>${esc(title)}</b> <span class="muted small">${n} step${n === 1 ? '' : 's'}</span></summary><div class="stack" style="margin-top:10px">${parts}</div></details>`
    : `<div class="card-head"><b>${esc(title)}</b><span class="muted small">${n} step${n === 1 ? '' : 's'}</span></div>`}
    ${lead && !fold ? `<p class="small" style="margin:0">${esc(lead)}</p>` : ''}
    ${n ? (fold ? '' : parts) : `<p class="muted small" style="margin:0">${esc(empty || 'Take a check first and your plan appears here.')}</p>`}
    ${doc}
    <p class="muted small" style="margin:0">Tips, not a medical opinion.</p>
  </div>`;
}

/**
 * The "Check" card at the top of an area page: one big button that opens the camera or the questions.
 * o: { id, eyebrow, title, line, button, attr (data attribute that opens the check), last (e.g. "Last check 3 Dec") }
 */
export function checkHTML({ id = 'lp', eyebrow = 'Check', title, line = '', button = 'Start', attr = 'data-go="longevity"', last = '' } = {}) {
  return `<div class="lp-check" id="${esc(id)}CheckIn"><span class="eyebrow">${esc(eyebrow)}</span><b class="lp-check-title">${esc(title)}</b>
    ${line ? `<p class="small" style="margin:0">${esc(line)}</p>` : ''}
    <button type="button" class="cta full" ${attr}>${esc(button)}</button>${last ? `<span class="muted small">${esc(last)}</span>` : ''}</div>`;
}

/**
 * The clinic-style result strip shown above a plan: a few readings, each with its own plain-words state and, when there
 * is an earlier reading taken the same way, the change. items: [{ id, label, value, unit?, state?, change? }]
 */
export function resultHTML(items = [], { id = 'lp', title = 'Your result', note = '' } = {}) {
  const xs = items.filter(x => x && x.value != null && x.value !== '');
  if (!xs.length) return '';
  return `<div class="card lp-result" id="${esc(id)}Result"><div class="card-head"><b>${esc(title)}</b></div>
    <div class="lp-tiles">${xs.map(x => `<div class="lp-tile" data-lpres="${esc(x.id)}"><span class="muted small">${esc(x.label)}</span>
      <b class="lp-val">${esc(x.value)}${x.unit ? `<small> ${esc(x.unit)}</small>` : ''}</b>
      ${x.state ? `<span class="small">${esc(x.state)}</span>` : ''}${x.change ? `<span class="muted small">${esc(x.change)}</span>` : ''}</div>`).join('')}</div>
    ${note ? `<p class="muted small" style="margin:0">${esc(note)}</p>` : ''}</div>`;
}
