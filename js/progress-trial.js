// One progress line on Home: an experiment, prepared and switched OFF (safety brief, phase 10, 27 Dec 2026).
// Usual group: Home as it is. Other group: one short line made from the person's own records, with today and what is next.
// Nothing calls this file yet. launchFlag('progressTrial') is off, nobody is assigned, and nobody is contacted.
// The plan (who, how many, what is measured, when to stop) is docs/safety-activation/experiment-progress-line.md.
// Pure; tests/sa-progress-trial.test.mjs.
import { launchFlag } from './launch-flags.js';
import { sessionIndex, isDone, rehabEvents, keyOf, mondayOf, addDays } from './evidence.js';

export const PLAN = Object.freeze({
  id: 'progress-line-1', primary: 'day7',
  // [J] A 10-point change in week-two participation is the smallest one worth a new line on Home. 5% two-sided, 80% power.
  lift: 0.10, alpha: 0.05, power: 0.80,
  measures: Object.freeze([
    { id: 'day7', primary: true, fromDay: 7, toDay: 13, text: 'a real action on any of days 7 to 13 (week two in js/cohort.js)' },
    { id: 'active24h', text: 'a first real action within 24 hours' }, { id: 'day28', text: 'a real action on any of days 28 to 34 (the rolling month in js/cohort.js)' },
    { id: 'useful', text: 'answered that the line was useful' }, { id: 'satisfied', text: 'satisfaction answer' },
    { id: 'goal', text: 'goal progress' }, { id: 'maintenance', text: 'chose maintenance' }, { id: 'returned', text: 'came back after a break, unprompted' },
  ]),
});

/** May this person take part? Anything not known leaves them out. */
export function eligible({ adult, measuring, restricted, held, paused, optedOut } = {}) {
  if (adult !== true) return { ok: false, why: 'not a known adult' };
  if (measuring !== true) return { ok: false, why: 'has not agreed to be counted' };
  if (restricted !== false || held !== false) return { ok: false, why: 'a safety or health hold' };
  if (paused !== false || optedOut !== false) return { ok: false, why: 'on a break, or said no' };
  return { ok: true, why: '' };
}

const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 16; h = Math.imul(h, 0x45d9f3b); h ^= h >>> 16; return h >>> 0; };
/** The person's group, from their id alone: half and half, and always the same one. Null while the experiment is off. */
export function armFor(id, { on = launchFlag('progressTrial') } = {}) { return on !== true || typeof id !== 'string' || !id ? null : hash(`${PLAN.id}:${id}`) % 2 ? 'candidate' : 'control'; }
/** An id that falls in a group (for tests and the preview only). */
export const exampleIn = arm => { for (let i = 0; ; i++) if (armFor(`example-${i}`, { on: true }) === arm) return `example-${i}`; };

/**
 * "You trained on 2 days this week. Rest day today. Next session: on Friday."
 * Days come from finished or logged sessions this week by the shared rule; a deleted or safety-stopped one is not claimed.
 * today / next: words the app already has for today's action and the next session. Null when there is nothing to report.
 */
export function statement(S = {}, { now = Date.now(), tz, today = '', next = '' } = {}) {
  const to = keyOf(now, tz), from = mondayOf(to), index = sessionIndex(S, from, to, { now, tz }), days = new Set();
  for (const [k, xs] of Object.entries(index)) if (xs.some(x => x.outcome !== 'safety-stop' && x.kind !== 'self-report' && (isDone(x.outcome) || x.sources.includes('sets')))) days.add(k);
  for (const e of rehabEvents(S, { now, tz })) if (e.day >= from && e.day <= to) days.add(e.day);
  if (!days.size) return null;
  return [`You trained on ${days.size} day${days.size === 1 ? '' : 's'} this week.`, today && `${today}.`, next && `Next session: ${next}.`].filter(Boolean).join(' ');
}

/** The line for Home, or null (off, not taking part, the usual group, or nothing to report). */
export function homeLine(S, { id, now, tz, day = {}, who = {}, on } = {}) {
  if (armFor(id, on === undefined ? {} : { on }) !== 'candidate' || !eligible(who).ok) return null;
  return statement(S, { now, tz, ...day });
}

const Z = { a: 1.959964, b: 0.841621 }; // two-sided 5%, 80% power
/** People needed in EACH group to see a change of lift from a base rate. Null when the change is impossible. */
export function sampleSize(base, lift = PLAN.lift) {
  const p2 = base + lift; if (!(base > 0 && base < 1 && p2 > 0 && p2 < 1) || !lift) return null;
  const m = (base + p2) / 2;
  return Math.ceil((Z.a * Math.sqrt(2 * m * (1 - m)) + Z.b * Math.sqrt(base * (1 - base) + p2 * (1 - p2))) ** 2 / lift ** 2);
}
const wilson = (x, n) => { const p = x / n, z = Z.a, d = 1 + z * z / n, c = p + z * z / (2 * n), w = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)); return [(c - w) / d, (c + w) / d]; };
const real = (x, max = Infinity) => Number.isInteger(x) && x >= 0 && x <= max;
/**
 * Member rows to counts, by group (audit, 28 Dec 2026). rows: js/usage.js cohortMember rows ({ start, days, state }) with
 * the person's id and eligible (eligible().ok when they joined; anything but true leaves them out). The days are those of
 * week two in js/cohort.js: counted from the start day, both ends included, and finished only once day 13 is over.
 * Each group: { n, day7, pending, missing }. n is only people whose window is over and whose records are known. Someone
 * not there yet is pending and someone whose records are not known is missing: neither is ever counted as "did nothing".
 */
export function tally(rows = [], { now = Date.now(), tz, on = launchFlag('progressTrial') } = {}) {
  const { id: key, fromDay, toDay } = PLAN.measures.find(m => m.primary), blank = () => ({ n: 0, [key]: 0, pending: 0, missing: 0 });
  const out = { control: blank(), candidate: blank() }, seen = new Set(), today = keyOf(now, tz);
  for (const m of rows || []) {
    const arm = m?.eligible === true ? armFor(m.id, { on }) : null; if (!arm || seen.has(m.id)) continue; seen.add(m.id);
    const g = out[arm];
    if (typeof m.start !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(m.start)) { g.missing++; continue; }
    if (today <= addDays(m.start, toDay)) { g.pending++; continue; }
    if (!Array.isArray(m.days) || m.state === 'sync-missing') { g.missing++; continue; }
    const from = addDays(m.start, fromDay), to = addDays(m.start, toDay);
    g.n++; if (m.days.some(k => k >= from && k <= to)) g[key]++;
  }
  return out;
}

/**
 * The main measure, compared once, when both groups are full. Before that nothing is compared, so nobody stops early on
 * luck. Each group: { n (people whose window is over), [measure] (how many of them did it), pending, missing } from tally().
 * 28 Dec 2026 (audit, part 6): a count that is absent, not a whole number, below 0 or above the group gives 'invalid' and
 * no verdict. Missing and negative counts used to come back as "ready".
 */
export function report({ control, candidate } = {}, { need, measure = PLAN.primary } = {}) {
  const arms = [control, candidate], sum = k => arms.reduce((a, g) => a + (real(g?.[k]) ? g[k] : 0), 0);
  const base = { control: control?.n || 0, candidate: candidate?.n || 0, need, pending: sum('pending'), missing: sum('missing') };
  if (!PLAN.measures.some(m => m.id === measure)) return { state: 'invalid', why: 'not a measure in the plan', ...base };
  for (const g of arms) {
    if (g?.n != null && !real(g.n)) return { state: 'invalid', why: 'a group size is not a real count', ...base };
    if (g?.[measure] != null && !real(g[measure], g.n ?? 0)) return { state: 'invalid', why: 'a count is not possible for its group', ...base };
  }
  if (!(need > 0) || !arms.every(g => g?.n >= need)) return { state: 'collecting', ...base };
  if (arms.some(g => g[measure] == null)) return { state: 'invalid', why: 'a count is missing', ...base };
  const p1 = control[measure] / control.n, p2 = candidate[measure] / candidate.n, [l1, u1] = wilson(control[measure], control.n), [l2, u2] = wilson(candidate[measure], candidate.n);
  const diff = p2 - p1, low = diff - Math.hypot(p2 - l2, u1 - p1), high = diff + Math.hypot(u2 - p2, p1 - l1); // Newcombe's method for two proportions
  return { state: 'ready', control: p1, candidate: p2, diff, low, high, pending: base.pending, missing: base.missing, verdict: low > 0 ? 'higher' : high < 0 ? 'lower' : 'no clear difference' };
}
