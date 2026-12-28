// Daily brain, step 4 (shadow): did the brain's changes go well? (14 Dec 2026 5/5 work, brain)
// When the brain changes today's plan (js/brain-today.js applyToday), each change is written down: { day, rule, setting,
// value }. Once the next day has passed, it is scored from data the app already has:
//   done     a session logged that day (S.sessions / S.loads), else the day's status in js/opportunity.js range():
//            completed or partial is done, a CONFIRMED miss (the person said "Skipping today") is not done, and
//            everything else (nothing logged, rest, held, moved, paused) is unknown. Unknown stays unknown: it is never
//            counted as "not done" (journey brief check 06, 19 Dec 2026: four unlogged lighter days were read as four
//            failures because a planned day with no log was "not done").
//   feel     the session-feel rating that day (S.feels: easy / right / hard) and its effort score (S.loads rpe).
//   nextFeel the rating of the next session after that day ("next time"), within a week.
//   nextDay  the next day's morning check-in (the four answers added up, 4 good to 28 bad) against the person's own
//            normal from the 28 days before: 'ok' (no worse than usual) or 'worse'. One-tap answers are estimates and
//            are not used.
// Verdict per change: 'helped' (went well: done or not known, no "too hard", next day no worse than usual, and at least
// one of those known), 'no-difference' (a sign it did not go well), or null (not enough data). A sign, not proof: there
// is no comparison day, so the words stay modest.
// SHADOW: nothing here changes a plan. decideToday() never reads S.dayBrain.outcomes.
// PRIVATE: S.dayBrain.outcomes stays on the phone. It is never in forSync(), brainForSync() or any coach copy.
// Pure apart from writing S.dayBrain.outcomes in record()/score(). Tests: tests/brain-5of5.test.mjs.
import { dayKey } from './load.js';
import { addDays } from './health.js';
import { isEstimate } from './readyone.js';
import { range as oppRange } from './opportunity.js';

const DAY = 864e5;
/** Size caps [J]: at most this many changes kept, none older than this many days. */
export const OUTCOME_CAP = Object.freeze({ entries: 120, days: 180 });
/** A rule's verdict needs this many scored changes, and "helped" needs this share of them [J]. */
export const VERDICT = Object.freeze({ minScored: 4, helpedShare: 0.75 });
/** The plan-card line needs at least this many lighter days with a known outcome. */
export const LINE_MIN = 4;

export function outcomesOf(S) {
  const b = (S.dayBrain ||= {}), o = (b.outcomes ||= {});
  if (!Array.isArray(o.log)) o.log = [];
  return o;
}

/** Write down today's brain changes (replacing today's earlier list, so an Undo or a later refresh is reflected).
 *  Only the brain's own changes: not her offer taps, not the coach's override, not undone ones. */
export function record(S, d, now = Date.now()) {
  if (!d?.day) return [];
  const o = outcomesOf(S);
  o.log = o.log.filter(e => e.day !== d.day || e.result); // a scored entry is final
  const mine = (d.changes || []).filter(c => !c.undone && !c.offer && c.rule && c.rule !== 'coach.override');
  for (const c of mine) if (!o.log.some(e => e.day === d.day && e.rule === c.rule && e.setting === c.setting)) o.log.push({ day: d.day, rule: c.rule, setting: c.setting, value: c.value, at: now });
  prune(o, now);
  return mine;
}
function prune(o, now) {
  const cut = dayKey(now - OUTCOME_CAP.days * DAY);
  o.log = o.log.filter(e => e.day >= cut).sort((a, b) => a.day.localeCompare(b.day)).slice(-OUTCOME_CAP.entries);
}

/* ---------- Evidence from what is already logged ---------- */
const sum4 = r => (['sleepQ', 'fatigue', 'stress', 'soreness'].every(k => Number.isFinite(r?.[k])) ? r.sleepQ + r.fatigue + r.stress + r.soreness : null);
const realCheck = (S, key) => (S.readiness || []).find(r => r && dayKey(r.at) === key && !isEstimate(r)) || null;
const sessionsOn = (S, key) => (S.sessions || []).filter(s => !s.demo && s.at && dayKey(s.at) === key).length + (S.loads || []).filter(l => l?.at && dayKey(l.at) === key).length;
// The day's resolved status from the one opportunity model (js/opportunity.js), or null when it was not a planned day.
const oppStatus = (S, key, now) => { try { return oppRange(S, key, key, now)[0]?.status || null; } catch { return null; } };
/** The person's usual check-in total, from the 28 days before `key` (real answers only, 7 or more). */
function usual(S, key) {
  const from = addDays(key, -28), xs = (S.readiness || []).filter(r => r && !isEstimate(r)).map(r => ({ k: dayKey(r.at), v: sum4(r) })).filter(x => x.v != null && x.k >= from && x.k < key).map(x => x.v);
  if (xs.length < 7) return null;
  const m = xs.reduce((a, b) => a + b, 0) / xs.length, sd = Math.sqrt(xs.reduce((a, v) => a + (v - m) ** 2, 0) / Math.max(1, xs.length - 1));
  return { mean: m, sd };
}
/** The evidence for one recorded change (null fields = unknown). */
export function evidence(S, e, now = Date.now()) {
  const n = sessionsOn(S, e.day), st = n > 0 ? null : oppStatus(S, e.day, now);
  const done = n > 0 || st === 'completed' || st === 'partial' ? true
    : st === 'missed' && !['rest', 'rest-day'].includes(e.value) ? false : null;
  const feels = (S.feels || []).filter(f => f?.at && f.rating);
  const feel = feels.filter(f => dayKey(f.at) === e.day).pop()?.rating || null;
  const rpes = (S.loads || []).filter(l => l?.at && dayKey(l.at) === e.day && l.rpe > 0).map(l => +l.rpe);
  const nextFeel = feels.filter(f => dayKey(f.at) > e.day && dayKey(f.at) <= addDays(e.day, 7)).sort((a, b) => a.at - b.at)[0]?.rating || null;
  const nx = sum4(realCheck(S, addDays(e.day, 1))), u = usual(S, e.day);
  const nextDay = nx == null || !u ? null : nx > u.mean + Math.max(u.sd, 1.5) ? 'worse' : 'ok';
  return { done, feel, rpe: rpes.length ? Math.max(...rpes) : null, nextFeel, nextDay };
}
/** 'helped' | 'no-difference' | null (not enough data). */
export function verdictOf(ev) {
  if (!ev) return null;
  const known = [ev.done, ev.feel, ev.nextFeel, ev.nextDay].some(v => v != null);
  if (!known) return null;
  const bad = ev.done === false || ev.feel === 'hard' || ev.nextFeel === 'hard' || ev.nextDay === 'worse';
  return bad ? 'no-difference' : 'helped';
}

/** Score every change whose next day has passed (and drop ones undone after they were written). Saves a small
 *  per-rule tally on S.dayBrain.outcomes.tally. Returns the outcomes state. */
export function score(S, now = Date.now()) {
  const o = outcomesOf(S), today = dayKey(now), undone = S.dayBrain?.days || {};
  o.log = o.log.filter(e => e.result || !undone[e.day]?.undone?.[e.setting]);
  for (const e of o.log) {
    if (e.result || addDays(e.day, 1) >= today) continue; // the next day must be over
    const ev = evidence(S, e, now), v = verdictOf(ev);
    // Final once there is a verdict, or a week has passed (late logs are still picked up until then).
    if (v || addDays(e.day, 7) < today) e.result = { v: v || 'unknown', done: ev.done, feel: ev.feel, nextDay: ev.nextDay };
  }
  prune(o, now);
  o.tally = tally(o.log);
  return o;
}
/** Per rule: { helped, noDifference, unknown, pending }. Pure. */
export function tally(log) {
  const t = {};
  for (const e of log || []) {
    const r = (t[e.rule] ||= { helped: 0, noDifference: 0, unknown: 0, pending: 0 });
    if (!e.result) r.pending++; else if (e.result.v === 'helped') r.helped++; else if (e.result.v === 'no-difference') r.noDifference++; else r.unknown++;
  }
  return t;
}
/**
 * Pure report: per rule, "helped" / "no difference" / "not enough data", with the counts behind it.
 * @param log  S.dayBrain.outcomes.log
 * @returns { [ruleId]: { verdict: 'helped'|'no-difference'|'not-enough-data', helped, noDifference, unknown, pending, scored } }
 */
export function report(log) {
  const out = {};
  for (const [rule, c] of Object.entries(tally(log))) {
    const scored = c.helped + c.noDifference;
    const verdict = scored < VERDICT.minScored ? 'not-enough-data' : c.helped / scored >= VERDICT.helpedShare ? 'helped' : 'no-difference';
    out[rule] = { verdict, ...c, scored };
  }
  return out;
}
// "Lighter days" are lighter sessions (not rest days: on a rest day there is nothing to finish).
const isLighter = c => c.setting === 'intensity' && c.value === 'lighter';
/**
 * The plan card's small honest line, or null. Only on a day the brain made today lighter, and only when at least 4 earlier
 * lighter days have a known "done" (a session logged or reported, or a confirmed miss). Days whose outcome is unknown
 * are never counted as finished or not finished; they are named separately. Pure.
 * e.g. "Last 4 lighter days: you finished 4 of 4" or "Last 4 lighter days: you finished 3 of 4 · 2 not logged"
 */
export function lighterLine(log, changes, today) {
  if (!(changes || []).some(c => !c.undone && !c.offer && isLighter(c))) return null;
  const byDay = new Map(), unknown = new Set();
  for (const e of log || []) if (e.day < today && e.result && isLighter(e)) { if (e.result.done != null) byDay.set(e.day, e.result.done); else unknown.add(e.day); }
  const days = [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-8);
  if (days.length < LINE_MIN) return null;
  const fin = days.filter(([, d]) => d).length, since = days[0][0];
  const gaps = [...unknown].filter(d => d >= since && !byDay.has(d)).length;
  return `Last ${days.length} lighter days: you finished ${fin} of ${days.length}` + (gaps ? ` · ${gaps} not logged` : '');
}
