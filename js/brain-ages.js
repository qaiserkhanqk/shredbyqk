// Brain task results beside people of the same age (QK brief, 27 Dec 2026). Pure: no DOM, storage or clock.
//
// OFF. It is built and tested on made-up results only. No member sees any of it, and there is no table of real people
// in the app, until QK has collected real results in the pre-launch and turned BRAIN_AGES on below. Made-up people are
// never shown to a member as a real comparison: memberView() refuses any table that is not marked as real people, even
// with the switch on. How many people are needed, and why: docs/clinical-review/brain-ages.md.
import { WARMUP, SYMBOL_V, realRun } from './braincheck.js';

/** THE switch. Turning it on also needs a table of real people in TABLE; one without the other shows nothing. */
export const BRAIN_AGES = Object.freeze({ on: false });
/** Real people's results go here after the pre-launch: buildTable(rows, { source: 'people', collected: 'YYYY-MM' }). */
export const TABLE = null;

export const GROUPS = Object.freeze([[18, 29], [30, 39], [40, 49], [50, 59], [60, 69], [70, 79]].map(Object.freeze));
/** People needed in ONE age group for ONE task before that group may be shown.
 *  200: the line between the lowest quarter and the rest is then known to about 6 places in 100 either way
 *  (1.96 × √(0.25 × 0.75 / n)). [J] on the 6. Published advice of 50 to 75 a group (PMID 17852130) was answered by a
 *  paper showing the uncertainty is much larger than it reported (PMID 18306075), so this asks for more. */
export const NEED = 200;
/** [J] at least this share of women and of men in each group, so one sex does not set the line for both. */
export const NEED_EACH_SEX = 0.4;
export const TASKS = Object.freeze({ span: { label: 'Sequence memory', unit: 'digits', max: 12 }, symbol: { label: 'Symbol match', unit: 'in 60 s', max: 120 } });

export const groupOf = age => (Number.isFinite(+age) && +age > 0 ? GROUPS.find(([a, b]) => Math.floor(+age) >= a && Math.floor(+age) <= b) || null : null);
export const marginAt = (n, p = 0.25) => 1.96 * Math.sqrt(p * (1 - p) / n) * 100;
const keyOf = g => g.join('-');

/** The one run that may be compared: the first after the warm-up, because people get better with practice and a 20th
 *  try is not like someone else's 4th. Null while warming up, or when the task version has changed since. */
export function fairRun(runs = [], task) {
  const mine = runs.filter(r => realRun(r, task)), r = mine[WARMUP];
  if (!r || (task === 'symbol' && mine.slice(0, WARMUP + 1).some(x => x.v !== SYMBOL_V))) return null;
  return r[task];
}
const quantile = (v, p) => { const h = (v.length - 1) * p, i = Math.floor(h); return v[i] + ((v[i + 1] ?? v[i]) - v[i]) * (h - i); };

/** rows: [{ person, age, sex: 'female'|'male', task, value }], value = that person's fairRun(). One row a person a task;
 *  a second one is ignored. Out-of-range values and ages are left out and counted. source: 'people' or 'made-up'. */
export function buildTable(rows = [], { source, collected = null } = {}) {
  if (!['people', 'made-up'].includes(source)) throw new Error('brain-ages: say where the results came from');
  const seen = new Set(), cells = {}; let left = 0;
  for (const r of rows) {
    const g = groupOf(r?.age), t = TASKS[r?.task], id = `${r?.task}:${r?.person}`;
    if (!g || !t || r.person == null || !['female', 'male'].includes(r.sex) || !Number.isInteger(r.value) || r.value < 0 || r.value > t.max || seen.has(id)) { left++; continue; }
    seen.add(id); const c = ((cells[r.task] ||= {})[keyOf(g)] ||= { v: [], female: 0, male: 0 }); c.v.push(r.value); c[r.sex]++;
  }
  const out = {};
  for (const [task, gs] of Object.entries(cells)) for (const [g, c] of Object.entries(gs)) {
    const v = c.v.sort((a, b) => a - b), n = v.length;
    (out[task] ||= {})[g] = { n, female: c.female, male: c.male, low: quantile(v, 0.25), mid: quantile(v, 0.5), high: quantile(v, 0.75), ready: n >= NEED && Math.min(c.female, c.male) >= n * NEED_EACH_SEX };
  }
  return Object.freeze({ source, collected, symbolV: SYMBOL_V, left, cells: out });
}
/** How many more people each group needs, for QK's collection sheet. */
export function stillNeeded(table) {
  return Object.keys(TASKS).flatMap(task => GROUPS.map(g => { const c = table?.cells?.[task]?.[keyOf(g)]; return { task, group: keyOf(g), have: c?.n || 0, need: Math.max(0, NEED - (c?.n || 0)), ready: !!c?.ready }; }));
}

/** Where one result sits: 'below', 'middle' (the middle half) or 'above'. Null whenever a fair answer is not possible. */
export function compare(value, age, task, table) {
  const g = groupOf(age), c = g && table?.cells?.[task]?.[keyOf(g)];
  if (!Number.isFinite(value) || !c?.ready || (task === 'symbol' && table.symbolV !== SYMBOL_V)) return null;
  return { task, group: keyOf(g), value, low: c.low, high: c.high, place: value < c.low ? 'below' : value > c.high ? 'above' : 'middle' };
}
/** The only way a screen may get a comparison. Off, no real table, under 18, warming up or a thin group: nothing. */
export function memberView(S, { sw = BRAIN_AGES, table = TABLE } = {}) {
  const age = +S?.profile?.age || null;
  if (sw?.on !== true || table?.source !== 'people' || !(age >= 18)) return [];
  const runs = S?.brainCheck?.speed || [];
  return Object.keys(TASKS).map(t => compare(fairRun(runs, t), age, t, table)).filter(Boolean);
}
export const PLACE_TEXT = Object.freeze({ below: 'Below most people your age', middle: 'Like most people your age', above: 'Above most people your age' });
export const NOTE = 'From one early try on a phone. It says nothing about your health.';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** The card: one bar a task, the middle half shaded, a mark for the member. Empty list: no card at all. */
export function agesHTML(list = []) {
  if (!list.length) return '';
  return `<div class="card stack" id="bcAges"><span class="eyebrow">People your age</span>${list.map(x => { const top = Math.max(x.high * 1.5, x.value, 1), at = v => Math.round(Math.min(1, v / top) * 100);
    return `<div class="stack" style="gap:6px" data-bcage="${x.task}" data-place="${x.place}"><div class="card-head"><b class="small">${esc(TASKS[x.task].label)}</b><span class="small">${x.value} ${esc(TASKS[x.task].unit)}</span></div>
      <div class="bar bc-ages" role="img" aria-label="${esc(PLACE_TEXT[x.place])}"><i style="margin-left:${at(x.low)}%;width:${Math.max(2, at(x.high) - at(x.low))}%"></i><span style="left:${at(x.value)}%"></span></div>
      <p class="small" style="margin:0">${esc(PLACE_TEXT[x.place])}</p></div>`; }).join('')}<p class="muted small" style="margin:0">${esc(NOTE)}</p></div>`;
}
