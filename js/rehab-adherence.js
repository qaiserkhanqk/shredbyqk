// Rehab sessions planned against sessions done, week by week (five-star build-out, rehab, 22 Dec 2026).
//
// Before this file the programme showed one line, "This week: 2 of 3 sessions done", and nothing about earlier weeks.
// Hinge, Sword and Kaia all show the member (and their clinician) the weeks behind them. This is that view, from the
// records the programme already keeps. No new record is saved.
//
// What counts as a session: one calendar day with a session check-in that has a pain number, the same rule as
// js/rehab.js checkinDays (several check-ins in a day count once) and js/evidence.js rehabOn 'completed' (a
// symptom-only or deleted entry is not a session). Planned = the programme's own sessions per week
// (plan.sessionsPerWeek, default 3 as on the programme screen). Weeks run Monday to Sunday, as on that screen.
//
// Counting rules, all [J] (owner-level judgement about display, none clinical, none changes the programme):
//   - the first week starts on the day the programme started, so its plan is capped at the days it had;
//   - a week the programme was paused in (a stop rule or a warning sign) is shown as "paused", never as short;
//   - the week in progress is "open": it can add to a run of full weeks but cannot end one;
//   - a short week does not erase the weeks before it: the count of full weeks is kept, and "in a row" starts again.
// Wording never blames: no "missed", "failed", "behind" or "streak lost" (tests/rehab-adherence.test.mjs checks).
// Nothing here is a target the app invents: the only number compared against is the plan the person agreed at the start.
// Pure: no DOM, no storage, no clock (pass `now`).
import { rehabDoneDays } from './evidence.js';
const DAY = 864e5;
const dayStart = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
/** Monday 00:00 local of the week holding t. */
export const weekStart = t => { const d = new Date(dayStart(t)); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
const addDays = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); }; // calendar days: safe across a clock change

const startOfKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };

/** Day starts (local) on which a session was checked in, oldest first, once per day. */
export function sessionDays(plan, now = Infinity) {
  const days = new Set();
  for (const k of plan?.checkins || []) {
    if (!k || k.deleted || k.symptomOnly || !Number.isFinite(k.at) || k.at > now) continue;
    if (k.during == null || k.during === '' || !Number.isFinite(+k.during)) continue; // no pain number = not a session check-in
    days.add(dayStart(k.at));
  }
  return [...days].sort((a, b) => a - b);
}

/** Pause intervals [{ from, to }] (to = null while still paused), rebuilt from the programme log and the open pause. */
export function pauseSpans(plan) {
  const spans = []; let open = null;
  for (const n of [...(plan?.notes || [])].filter(x => x && Number.isFinite(x.at)).sort((a, b) => a.at - b.at)) {
    const t = String(n.text || '');
    if (/^Programme paused/.test(t)) { if (open == null) open = n.at; }
    else if (/restarted the paused programme/.test(t) && open != null) { spans.push({ from: open, to: n.at }); open = null; }
  }
  if (plan?.paused) spans.push({ from: open ?? (Number.isFinite(plan.paused.at) ? plan.paused.at : 0), to: null });
  return spans;
}

/**
 * The adherence view. Returns null when there is no programme or it has no start time.
 * { want, since, total, weeks: [{ start, end, planned, done, state, first, current }], weeksMet, run, bestRun, thisWeek }
 * state: 'full' (done ≥ planned) · 'part' · 'none' · 'paused' · 'open' (the week in progress, not yet full).
 */
export function adherence(plan, { now = Date.now(), S = null } = {}) {
  if (!plan || !Number.isFinite(plan.startedAt)) return null;
  const want = Math.min(7, Math.max(1, Math.round(+plan.sessionsPerWeek || 3)));
  const end = Math.min(now, Number.isFinite(plan.endedAt) ? plan.endedAt : now);
  // 28 Dec 2026 (audit, part 3): with S, the same finished sessions the week's ticks and count use (js/evidence.js).
  const days = S ? rehabDoneDays(S, plan, { now: end }).map(startOfKey) : sessionDays(plan, end), pauses = pauseSpans(plan);
  const first = weekStart(plan.startedAt), last = weekStart(Math.max(end, plan.startedAt)), weeks = [];
  for (let s = first, guard = 0; s <= last && guard < 520; s = addDays(s, 7), guard++) {
    const e = addDays(s, 7), isFirst = s === first, current = s === last && !Number.isFinite(plan.endedAt);
    const from = isFirst ? dayStart(plan.startedAt) : s;
    const room = Math.max(1, Math.round((e - from) / DAY)); // days this week the programme existed
    const planned = Math.min(want, room);
    const done = days.filter(d => d >= s && d < e).length;
    const paused = pauses.some(p => p.from < e && (p.to == null ? true : p.to > from));
    const state = done >= planned ? 'full' : paused ? 'paused' : current ? 'open' : done > 0 ? 'part' : 'none';
    weeks.push({ start: s, end: e, planned, done, state, first: isFirst, current });
  }
  let run = 0, bestRun = 0, cur = 0;
  for (const w of weeks) {
    if (w.state === 'full') { cur++; bestRun = Math.max(bestRun, cur); }
    else if (w.state === 'part' || w.state === 'none') cur = 0; // paused and open weeks neither add nor end a run
  }
  run = cur;
  const tw = weeks[weeks.length - 1];
  return { want, since: plan.startedAt, total: days.length, weeks, weeksMet: weeks.filter(w => w.state === 'full').length, run, bestRun, thisWeek: { done: tw.done, planned: tw.planned, state: tw.state } };
}

const n = (k, one, many = one + 's') => `${k} ${k === 1 ? one : many}`;
/** What a week's mark says to a screen reader and in the printed record. */
export const WEEK_WORDS = Object.freeze({ full: 'every planned session', part: 'some sessions', none: 'no sessions logged', paused: 'programme paused', open: 'week in progress' });

/**
 * Plain lines for the member. No verdict and no blame: counts, and what the count is against.
 * { headline, lines: [..], empty }
 */
export function adherenceWords(a) {
  if (!a) return { headline: '', lines: [], empty: true };
  const tw = a.thisWeek, lines = [];
  const headline = tw.state === 'paused' && tw.done < tw.planned ? `This week: programme paused${tw.done ? ` · ${n(tw.done, 'session')} done` : ''}` : `This week: ${tw.done} of ${tw.planned} planned ${tw.planned === 1 ? 'session' : 'sessions'} done`;
  if (!a.total) return { headline, lines: ['No session checked in yet. A session counts when you check in after it.'], empty: true };
  lines.push(`${n(a.total, 'session')} checked in since you started.`);
  if (a.weeksMet) lines.push(`${n(a.weeksMet, 'week')} with every planned session${a.run >= 2 ? ` · ${a.run} in a row now` : ''}.`);
  if (a.weeks.some(w => w.state === 'paused')) lines.push('Paused weeks are not counted either way.');
  return { headline, lines, empty: false };
}

/** Rows for the printed record and the clinician: one per week, newest first. Dates are ISO (local). */
export function adherenceRows(a) {
  if (!a) return [];
  const iso = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  return [...a.weeks].reverse().map(w => ({ weekOf: iso(w.first ? Math.max(w.start, dayStart(a.since)) : w.start), planned: w.planned, done: w.done, note: w.state === 'paused' ? 'paused' : w.state === 'open' ? 'in progress' : w.first && w.planned < a.want ? 'part week (start)' : '' }));
}
