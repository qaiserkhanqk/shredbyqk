// Keeping people going: a weekly promise they set themselves, where they stand against it, a way back after days off,
// and a count of weeks kept. Product owner, 2026-11-29: "making client follow the plans, keeping them accountable and
// motivated: this is main."
// Rules: it uses the person's own numbers, never invented ones. No guilt and no fear. The ask after time off is always
// the smallest useful step. A week is Monday to Sunday.
// Pure; tested by tests/motivate.test.mjs. Notifications to a closed app need the server (tools/push-checkins.mjs).
import { pauseOn, todayKey } from './opportunity.js';
import { supportState } from './dash.js';
const DAY = 864e5;
const startOfDay = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const weekStart = t => { const d = new Date(startOfDay(t)); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
export const weekKey = t => { const d = new Date(weekStart(t)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** The days someone trained: gym sets (not demos), classes and runs. Returns sorted day-start times. */
export function trainedDays(S = {}, now = Date.now()) {
  const at = [...(S.sessions || []).filter(x => !x.demo && !x.deleted && !x.deletedAt), ...(S.classes || []), ...(S.run?.log || [])].map(x => x.at).filter(t => t > 0 && t <= now);
  return [...new Set(at.map(startOfDay))].sort((a, b) => a - b);
}
const inWeek = (days, t) => { const a = weekStart(t), b = a + 7 * DAY; return days.filter(d => d >= a && d < b).length; };

/* ---------- The weekly number ---------- */
export const COMMIT_CHOICES = [2, 3, 4, 5, 6];
/** Their usual number of sessions a week (from sign-up), 3 if unknown. */
export const usual = S => Math.max(1, Math.min(7, +S.profile?.weeklyGoal || +S.profile?.trainDays || 3));
/** This week's number: what they set for this week, otherwise their usual one. It is never asked for. */
export const targetFor = (S, now = Date.now()) => +S.commit?.[weekKey(now)] || usual(S);
export const isOwn = (S, now = Date.now()) => !!S.commit?.[weekKey(now)];
export function commit(S, n, now = Date.now()) { const k = Math.max(1, Math.min(7, Math.round(n))); (S.commit ||= {})[weekKey(now)] = k; return k; }

/**
 * Where they stand this week.
 * @returns { target, done, left, daysLeft (including today), state, text }
 * state: 'kept' | 'ahead' | 'onTrack' | 'tight' (must train every remaining day) | 'short' (cannot all fit now) | 'none'
 */
export function weekStatus(S, now = Date.now()) {
  const target = targetFor(S, now);
  const days = trainedDays(S, now), done = inWeek(days, now), left = Math.max(0, target - done);
  const trainedToday = days.includes(startOfDay(now)), daysLeft = 7 - ((new Date(now).getDay() + 6) % 7) - (trainedToday ? 1 : 0);
  const s = n => `${n} session${n === 1 ? '' : 's'}`;
  let state, text;
  if (!left) { state = 'kept'; text = done > target ? `${done} done this week: more than the ${target} you promised.` : `All ${target} done. You kept your word this week.`; }
  else if (left > daysLeft) { state = 'short'; text = daysLeft > 0 ? `${done} of ${target} done. ${s(daysLeft)} still fit${daysLeft === 1 ? "s" : ""} this week: do ${daysLeft === 1 ? 'that one' : 'those'}, and it is a better week than stopping here.` : `${done} of ${target} this week. A new week starts tomorrow.`; }
  else if (left === daysLeft) { state = 'tight'; text = `${s(left)} to go, ${daysLeft} day${daysLeft === 1 ? '' : 's'} left. ${trainedToday ? 'Every day counts.' : 'Today is one.'}`; }
  else { const expected = target * (((new Date(now).getDay() + 6) % 7) + 1) / 7; state = done >= expected ? 'ahead' : 'onTrack'; text = `${s(left)} to go, ${daysLeft} day${daysLeft === 1 ? '' : 's'} left.`; }
  return { target, done, left, daysLeft, state, text, pct: Math.min(100, Math.round(100 * done / target)) };
}

/** Weeks in a row (before this one) in which the promise was kept. Weeks with no promise use the usual weekly goal. */
export function weeksKept(S, now = Date.now()) {
  const days = trainedDays(S, now); let n = 0;
  for (let t = weekStart(now) - 7 * DAY; n < 520; t -= 7 * DAY) {
    const target = +S.commit?.[weekKey(t)] || +S.profile?.weeklyGoal || 0;
    if (!target || inWeek(days, t) < target) break; n++;
  }
  return n;
}

/* ---------- The way back after days off ---------- */
/**
 * @returns null (trained in the last 2 days, or never trained) or { daysOff, level, title, text, cta }
 * The numbers in the text are the person's own (sessions so far, weeks kept).
 */
export function comeback(S, now = Date.now()) {
  // 19 Dec 2026 (follow-up brief, Phase 7): no "way back" message while there is nothing to come back from. A chosen
  // pause or finish, a paused membership and an open request for help each hold it back (outreachHold), and recent
  // training of any recorded kind counts, not only gym sets.
  if (outreachHold(S, now)) return null;
  const days = activeDays(S, now); if (!days.length) return null;
  const daysOff = Math.round((startOfDay(now) - days[days.length - 1]) / DAY); if (daysOff < 3) return null;
  // Rest days are not time off: someone who trained on their last planned day sees nothing until a planned day passes.
  if (daysOff < 7 && !plannedDayMissed(S, days[days.length - 1], now)) return null;
  const total = trainedDays(S, now).length, own = total >= 5 ? ` You have ${total} sessions behind you: that work is still there.` : '';
  if (daysOff < 7) return { daysOff, level: 1, title: `${daysOff} days since your last session`, text: `One short session today puts this week back on track.${own}`, cta: 'Start today\'s session' };
  if (daysOff < 14) return { daysOff, level: 2, title: 'A week off', text: `It happens to everyone. Do 10 minutes today: the first one back is the only hard one.${own}`, cta: 'Do 10 minutes' };
  return { daysOff, level: 3, title: `${Math.round(daysOff / 7)} weeks away`, text: `Welcome back whenever you are ready. Your first sessions back start lighter, then build up again.${own}`, cta: 'Start an easy session' };
}

/** Why no inactivity message may be shown now, or null. 'pause' | 'finished' | 'membership' | 'support'. */
export function outreachHold(S = {}, now = Date.now()) {
  const p = pauseOn(S, todayKey(now)); if (p) return p.kind === 'finished' ? 'finished' : 'pause';
  if (S.membership?.status === 'paused') return 'membership';
  const st = supportState(S.mindShare, now); if (st && st !== 'withdrawn') return 'support'; // a person is answering
  return null;
}

/**
 * QK decision I (20 Dec 2026): during a pause or finish the person chose, or a paused membership, the app's optional
 * prompts stop: meal reminders, the weekly check-in reminder, the week-in-review note, the habits reminder, brain and
 * combine re-test reminders, the monthly report nudge (and on the coach server: check-in reminders, broadcasts, quiet-day
 * nudges; tools/push-checkins.mjs pausedByChoice). What stays: medicine, rehab and cycle reminders the person set,
 * reminders they set themselves (Sukoon, the daily Name), the rest timer, safety messages, coach replies to their own
 * message and changes to their plan. A support request being answered ('support') is not a pause and holds nothing here.
 */
export const optionalHeld = (S = {}, now = Date.now()) => { const h = outreachHold(S, now); return h === 'pause' || h === 'finished' || h === 'membership'; };

/** Days with any recorded activity: training (trainedDays), recorded runs, outdoor workouts and finished easy moves.
 *  Deleted and demo records never count. Used for "time off" only; the weekly promise still counts trainedDays. */
export function activeDays(S = {}, now = Date.now()) {
  const ok = x => x && !x.demo && !x.deleted && !x.deletedAt;
  const at = [...(S.sessions || []), ...(S.classes || []), ...(S.run?.log || []), ...(S.runs || [])].filter(ok).map(x => +x.at || +x.start)
    .concat((S.outside || []).filter(ok).map(w => +w.start || +w.at))
    .concat((S.easyMoves || []).filter(m => ok(m) && +m.minutes > 0).map(m => +m.at));
  return [...new Set(at.filter(t => t > 0 && t <= now).map(startOfDay))].sort((a, b) => a - b);
}

/** Has a planned training day (S.plan.days, 0 = Sunday) passed since `last` without training? No plan: any day counts. */
function plannedDayMissed(S, last, now) {
  const plan = S.plan?.days; if (!Array.isArray(plan) || !plan.length) return true;
  for (let t = last + DAY; t < startOfDay(now); t += DAY) if (plan.includes(new Date(t).getDay())) return true;
  return false;
}

/** One line for the coach's dashboard, or null: who needs a message from QK himself. */
export function coachFlag(S, now = Date.now()) {
  const c = comeback(S, now); if (c && c.level >= 2) return `No training for ${c.daysOff} days`;
  const days = trainedDays(S, now); let missed = 0;
  for (let t = weekStart(now) - 7 * DAY, i = 0; i < 2; i++, t -= 7 * DAY) { const target = +S.commit?.[weekKey(t)]; if (target && inWeek(days, t) < target) missed++; }
  return missed === 2 ? 'Missed their weekly promise two weeks running' : null;
}
