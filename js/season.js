// Proposed next-season competition scoring (brief §4 and §6, 15 Dec 2026), version 2. Built on the daily evidence
// (js/evidence.js). OFF: behind the scoringV2 flag until QK publishes the rules (docs/home-wins/published-rules-draft.md)
// and a season starts. The current season keeps js/leaderboard.js weekScore. Pure; tests/season.test.mjs.
//
// These are COMPETITION rules, not health thresholds. Every point is for an action in the person's control; nothing
// rewards eating less, more steps than the goal, more training than planned, or reporting low stress.
import { dayEvidence, addDays, keyOf, weekday, mondayOf, trainGoal, occurred } from './evidence.js';
import { visibleTests } from './fitnessage.js';

export const SEASON_VERSION = 2;
export const MAX = Object.freeze({ training: 30, nutrition: 20, activity: 10, sleep: 10, recovery: 10, fitness: 10, mind: 10 });
const DAILY = ['nutrition', 'activity', 'sleep', 'recovery', 'mind'];
// Up to five qualifying days a week each [J: brief §4 proposal], so a rest day or a day off never costs points.
export const CAP_DAYS = 5;
// A Fitness Age check stays current for 45 days (same retest window as the current season, js/leaderboard.js).
export const FA_FRESH_DAYS = 45;
const DAY = 864e5;

const fresh = (S, key, now) => { try { const end = Math.min(now, new Date(`${addDays(key, 1)}T00:00:00`).getTime() - 1); const t = visibleTests(S, end).at(-1); return !!t && end - t.at < FA_FRESH_DAYS * DAY; } catch { return false; } };

/** The days of [from, to) the person could score on: entered, already lived, not on a declared hold. */
function liveDays(S, from, to, { now, tz, entry }) {
  const today = keyOf(now, tz), hold = new Set(S.holdDays || []), out = [];
  for (let d = from; d < to; d = addDays(d, 1)) if (d <= today && (!entry || d >= entry)) out.push({ key: d, hold: hold.has(d) });
  return out;
}

/**
 * Planned training opportunities on a set of days. With plan weekdays: the planned weekdays among them. With only a
 * number a week (programme or profile): that number pro rata. Returns null when training is not part of their plan.
 */
function plannedOn(S, days, rehabDays) {
  const g = trainGoal(S);
  if (g.days && g.days.length) return days.filter(d => !d.hold && g.days.includes(weekday(d.key))).length;
  if (g.perWeek > 0) return Math.round(g.perWeek * days.filter(d => !d.hold).length / 7 * 100) / 100;
  return rehabDays > 0 ? rehabDays : null; // prescribed rehab only: each rehab day is its own opportunity
}

/** Weekly points (max 100 over the eligible domains). mondayKey: 'YYYY-MM-DD'. opts: { now, tz, entry: first day entered }. */
export function weekPoints(S = {}, mondayKey, { now = Date.now(), tz, entry } = {}) {
  const all = []; for (let i = 0; i < 7; i++) all.push(addDays(mondayKey, i));
  const days = liveDays(S, mondayKey, addDays(mondayKey, 7), { now, tz, entry });
  const ev = Object.fromEntries(days.map(d => [d.key, dayEvidence(S, d.key, { now, tz })]));
  const met = dom => days.filter(d => !d.hold && ev[d.key][dom].met).length;
  const rehabDays = days.filter(d => ev[d.key].training.rehab).length;
  // Weekly maximum uses the FULL week's plan (so mid-week totals are honest about what's still to come).
  const fullPlan = plannedOn(S, all.map(key => ({ key, hold: (S.holdDays || []).includes(key) })), rehabDays);
  const points = {}, max = {}, how = {};
  if (fullPlan == null || fullPlan <= 0) { how.training = fullPlan === 0 ? 'Every planned day this week is on hold: training is paused, not missed.' : 'Training is not part of your plan, so it is left out (no points lost).'; }
  else { const done = days.filter(d => !d.hold && ev[d.key].training.met).length; points.training = MAX.training * Math.min(1, done / fullPlan); max.training = MAX.training; how.training = `${done} of ${fullPlan} planned training day${fullPlan === 1 ? '' : 's'}`; }
  for (const dom of DAILY) {
    if (dom === 'activity' && days.length && !days.some(d => ev[d.key].activity.eligible)) { how.activity = 'Steps are not one of your goals, so Activity is left out.'; continue; }
    // Cap scales with the days that could count this week (not on hold, not before joining), as the month does,
    // so a sick week or a mid-week start is paused, not punished. Future days still count, so mid-week is honest.
    const open = all.filter(k => !(S.holdDays || []).includes(k) && (!entry || k >= entry)).length;
    const cap = CAP_DAYS * open / 7;
    if (cap <= 0) { how[dom] = 'Paused this week.'; continue; }
    const n = Math.min(cap, met(dom)); points[dom] = n * MAX[dom] / cap; max[dom] = MAX[dom];
    how[dom] = `${Math.round(n * 10) / 10} of ${Math.round(cap * 10) / 10} days`;
  }
  points.fitness = days.length && fresh(S, days.at(-1).key, now) ? MAX.fitness : 0; max.fitness = MAX.fitness;
  how.fitness = points.fitness ? 'Fitness Age check is current' : 'No current Fitness Age check (one every 45 days keeps it)';
  const total = Object.values(points).reduce((a, b) => a + b, 0), eligibleMax = Object.values(max).reduce((a, b) => a + b, 0);
  return { version: SEASON_VERSION, week: mondayKey, points, max, how, total, eligibleMax, score: eligibleMax ? 100 * total / eligibleMax : 0 };
}

/**
 * Calendar-month score (brief §6): 100 × Σ wᶜ · earnedᶜ / possibleᶜ ÷ Σ wᶜ over the domains with any possible units,
 * counted over ELAPSED days since the person entered (future days never count against anyone). Full precision.
 * period: from js/periods.js monthOf(). Daily domains: up to 5 units per Monday–Sunday week, pro rata for part weeks.
 */
export function monthScore(S = {}, period, { now = Date.now(), tz = period.tz, entry } = {}) {
  const days = liveDays(S, period.start, period.end, { now, tz, entry });
  const ev = Object.fromEntries(days.map(d => [d.key, dayEvidence(S, d.key, { now, tz })]));
  const earned = {}, possible = {};
  const add = (dom, e, p) => { earned[dom] = (earned[dom] || 0) + e; possible[dom] = (possible[dom] || 0) + p; };
  const weeks = [...new Set(days.map(d => mondayOf(d.key)))];
  for (const w of weeks) {
    const wd = days.filter(d => mondayOf(d.key) === w), live = wd.filter(d => !d.hold);
    const rehabDays = wd.filter(d => ev[d.key].training.rehab).length;
    const planned = plannedOn(S, wd, rehabDays);
    if (planned != null && planned > 0) add('training', Math.min(planned, live.filter(d => ev[d.key].training.met).length), planned);
    for (const dom of DAILY) {
      if (dom === 'activity' && !wd.some(d => ev[d.key].activity.eligible)) continue;
      const cap = CAP_DAYS * live.length / 7; // part weeks are pro rata, so joining on a Friday is fair
      add(dom, Math.min(cap, live.filter(d => ev[d.key][dom].met).length), cap);
    }
  }
  const fa = days.filter(d => !d.hold); if (fa.length) add('fitness', fa.filter(d => fresh(S, d.key, now)).length, fa.length);
  let num = 0, den = 0; const parts = {};
  for (const dom of Object.keys(possible)) if (possible[dom] > 0) { const r = Math.min(1, earned[dom] / possible[dom]); parts[dom] = r; num += MAX[dom] * r; den += MAX[dom]; }
  return { version: SEASON_VERSION, period: period.id, score: den ? 100 * num / den : 0, parts, earned, possible, days: days.length, from: days[0]?.key || null };
}

/** First day this person could compete in a period: their first valid action on or after the period start. */
export function entryDay(S = {}, { now = Date.now(), tz } = {}) {
  const ts = [...(S.sessions || []), ...(S.readiness || []), ...(S.calm || []), ...(S.food?.log || []), ...(S.checkins || [])].map(x => x?.at).filter(t => occurred(t, now) === 'ok');
  const joined = S.profile?.boardJoinedAt || S.profile?.startedAt;
  const first = Math.min(...ts, ...(occurred(joined, now) === 'ok' ? [joined] : []));
  return Number.isFinite(first) ? keyOf(first, tz) : null;
}
