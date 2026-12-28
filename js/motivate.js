// Keeping people going: a weekly promise they set themselves, where they stand against it, a way back after days off,
// and a count of weeks kept. Product owner, 2026-11-29: "making client follow the plans, keeping them accountable and
// motivated: this is main."
// Rules: it uses the person's own numbers, never invented ones. No guilt and no fear. The ask after time off is always
// the smallest useful step. A week is Monday to Sunday.
// Pure; tested by tests/motivate.test.mjs. Notifications to a closed app need the server (tools/push-checkins.mjs).
import { pauseOn, todayKey, latestGoalAt } from './opportunity.js';
import { supportState } from './dash.js';
import { sessionIndex, validRecord, isVoid, rehabEvents, holdOn, scheduleOn } from './evidence.js';
import { activityGate } from './activity-gate.js';
import { listening } from './hear.js';
const DAY = 864e5;
export const startOfDay = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const weekStart = t => { const d = new Date(startOfDay(t)); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
export const weekKey = t => { const d = new Date(weekStart(t)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// 27 Dec 2026 (client retention brief, phases 2 and 3): what counts, and on which day, comes from the shared session
// facts (js/evidence.js sessionIndex), as the first-action rule, the calendar and the reports do. Before, an aborted,
// preview, warm-up, empty or invalid set, or a set of a deleted or safety-stopped workout, could complete the week, and
// one workout across midnight was two days. A week is also stepped by calendar days now, not 168 hours (clock changes).
const step = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };
const startOfKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
const dayList = keys => [...new Set(keys)].map(startOfKey).sort((a, b) => a - b);
// from (a day-start time): read only the sets since then. Home asks several times a draw, and a member with years of
// records would wait. Two days earlier are read too, so a workout across midnight is still seen with its own day.
const allSessions = (S, now, from = null) => Object.values(sessionIndex(from == null ? S || {} : { ...S, sessions: (S?.sessions || []).filter(s => !(s?.at < from - 2 * DAY)) }, from == null ? '0000-00-00' : todayKey(from), '9999-99-99', { now })).flat();
const valid = (xs, now) => (xs || []).filter(x => validRecord(x, now));

/** Every piece of meaningful training, as { day, told }: workouts with real sets, finished classes, runs, and the
 *  person's own "yes, I trained" (told: kept apart, it is not a recorded session). A workout ended early keeps its real
 *  work; one stopped because something felt wrong is never a session done (js/firstaction.js, same rule). */
export function trainedSessions(S = {}, now = Date.now(), { from = null, all = allSessions(S, now, from) } = {}) {
  const out = all.filter(x => x.outcome !== 'safety-stop' && ['sets', 'class', 'answer'].some(k => x.sources.includes(k))).map(x => ({ day: x.day, told: x.kind === 'self-report' }));
  // A run can be both ticked in the running plan and recorded: once a day.
  for (const day of new Set([...valid(S.run?.log, now), ...valid(S.runs, now)].map(x => todayKey(x.at)))) if (from == null || day >= todayKey(from)) out.push({ day, told: false });
  return out;
}
/** The days someone trained (trainedSessions, each date once). Returns sorted day-start times. */
export const trainedDays = (S = {}, now = Date.now(), { from = null } = {}) => dayList(trainedSessions(S, now, { from }).map(x => x.day));
const inWeek = (days, t) => { const a = weekStart(t), b = step(a, 7); return days.filter(d => d >= a && d < b).length; };

/* ---------- The weekly number ---------- */
export const COMMIT_CHOICES = [2, 3, 4, 5, 6];
/** Their usual number of sessions a week (from sign-up), 3 if unknown. */
export const usual = S => Math.max(1, Math.min(7, +S.profile?.weeklyGoal || +S.profile?.trainDays || 3));
/** This week's number: what they set for this week, otherwise their usual one. It is never asked for. */
export const targetFor = (S, now = Date.now()) => +S.commit?.[weekKey(now)] || usual(S);
export const isOwn = (S, now = Date.now()) => !!S.commit?.[weekKey(now)];
export function commit(S, n, now = Date.now()) { const k = Math.max(1, Math.min(7, Math.round(n))); (S.commit ||= {})[weekKey(now)] = k; return k; }

/** Training days done this week: the one number Home, Training and the assistant show. */
export const weekDone = (S = {}, now = Date.now()) => inWeek(trainedDays(S, now, { from: weekStart(now) }), now);
/**
 * Where they stand this week.
 * @returns { target, done, left, daysLeft (including today), state, text }
 * state: 'kept' | 'ahead' | 'onTrack' | 'tight' (must train every remaining day) | 'short' (cannot all fit now) |
 *        'held' (returnHold below: nothing may invite them to train now; the count only, nothing to catch up on)
 */
export function weekStatus(S = {}, now = Date.now(), { gate } = {}) {
  const target = targetFor(S, now);
  const days = trainedDays(S, now, { from: weekStart(now) }), done = inWeek(days, now), left = Math.max(0, target - done);
  const trainedToday = days.includes(startOfDay(now)), daysLeft = 7 - ((new Date(now).getDay() + 6) % 7) - (trainedToday ? 1 : 0);
  const s = n => `${n} session${n === 1 ? '' : 's'}`;
  let state, text;
  if (!left) { state = 'kept'; text = done > target ? `${done} done this week: more than the ${target} you promised.` : `All ${target} done. You kept your word this week.`; }
  else if (returnHold(S, now, { gate })) { state = 'held'; text = `${done} of ${target} done this week.`; }
  else if (left > daysLeft) { state = 'short'; text = daysLeft > 0 ? `${done} of ${target} done. ${s(daysLeft)} still fit${daysLeft === 1 ? "s" : ""} this week: do ${daysLeft === 1 ? 'that one' : 'those'}, and it is a better week than stopping here.` : `${done} of ${target} this week. A new week starts tomorrow.`; }
  else if (left === daysLeft) { state = 'tight'; text = `${s(left)} to go, ${daysLeft} day${daysLeft === 1 ? '' : 's'} left. ${trainedToday ? 'Every day counts.' : 'Today is one.'}`; }
  else { const expected = target * (((new Date(now).getDay() + 6) % 7) + 1) / 7; state = done >= expected ? 'ahead' : 'onTrack'; text = `${s(left)} to go, ${daysLeft} day${daysLeft === 1 ? '' : 's'} left.`; }
  return { target, done, left, daysLeft, state, text, pct: Math.min(100, Math.round(100 * done / target)) };
}

/** What a past week asked for: the number they set for it, else the plan in force then if it has changed since, else
 *  their usual goal (0: none known). */
function pastTarget(S, t, now) {
  const own = +S.commit?.[weekKey(t)]; if (own) return own;
  const then = scheduleOn(S, weekKey(t)), size = x => (Array.isArray(x.days) ? x.days.length : 0);
  return then.known && size(then) && size(then) !== size(scheduleOn(S, todayKey(now))) ? size(then) : +S.profile?.weeklyGoal || 0;
}
/** 'kept' | 'off' (short only because of days held or on an agreed break) | 'missed' | null (no number to keep). */
function pastWeek(S, days, t, target) {
  if (!target) return null;
  const did = inWeek(days, t); if (did >= target) return 'kept';
  const held = Array.from({ length: 7 }, (_, i) => todayKey(step(weekStart(t), i))).filter(k => holdOn(S, k)).length;
  return held && did + held >= target ? 'off' : 'missed';
}
/** Weeks in a row (before this one) in which the promise was kept. A week off by agreement neither counts nor breaks it. */
export function weeksKept(S = {}, now = Date.now()) {
  const days = trainedDays(S, now); let n = 0;
  for (let t = step(weekStart(now), -7), i = 0; i < 520; i++, t = step(t, -7)) {
    const w = pastWeek(S, days, t, pastTarget(S, t, now)); if (w === 'kept') n++; else if (w !== 'off') break;
  }
  return n;
}

/* ---------- The way back after days off ---------- */
/**
 * @returns null (trained in the last 2 days, or never trained) or { daysOff, level, title, text, cta }
 * The numbers in the text are the person's own (sessions so far, weeks kept).
 */
export function comeback(S = {}, now = Date.now(), { gate } = {}) {
  // 19 Dec 2026 (follow-up brief, Phase 7): no "way back" message while there is nothing to come back from. A chosen
  // pause or finish, a paused membership and an open request for help each hold it back (outreachHold), and recent
  // training of any recorded kind counts, not only gym sets.
  // 27 Dec 2026 (client retention brief, phase 1): and none while exercise is held today, they asked to be only listened
  // to, or a rehab plan is running (that plan leads). It used to say "Do 10 minutes" on an ill day.
  const g = gateOf(S, now, gate); if (returnHold(S, now, { gate: g }) || g.reason === 'rehab') return null;
  const last = lastActive(S, now); if (!last) return null;
  const daysOff = Math.round((startOfDay(now) - last) / DAY); if (daysOff < 3) return null;
  // Rest days are not time off: someone who trained on their last planned day sees nothing until a planned day passes.
  if (daysOff < 7 && !plannedDayMissed(S, last, now)) return null;
  const total = trainedSessions(S, now).filter(x => !x.told).length, own = total >= 5 ? ` You have ${total} sessions behind you: that work is still there.` : '';
  if (daysOff < 7) return { daysOff, level: 1, title: `${daysOff} days since your last session`, text: `One short session today puts this week back on track.${own}`, cta: 'Start today\'s session' };
  if (daysOff < 14) return { daysOff, level: 2, title: 'A week off', text: `It happens to everyone. Do 10 minutes today: the first one back is the only hard one.${own}`, cta: 'Do 10 minutes' };
  return { daysOff, level: 3, title: `${Math.round(daysOff / 7)} weeks away`, text: `Welcome back whenever you are ready. Your first sessions back start lighter, then build up again.${own}`, cta: 'Start an easy session' };
}

/** Today's one activity decision (js/activity-gate.js): the screen's own when passed in, else read here; null if unreadable. */
export function gateOf(S, now, gate) { if (gate !== undefined) return gate; try { return activityGate(S, { now }); } catch { return null; } }
/** Why nothing may invite them back right now, or null: outreachHold's reasons, 'listening', the gate's own reason, or
 *  'unknown' when the gate gave no answer. Every return card, question and line asks this. gate: what the screen knows. */
export function returnHold(S = {}, now = Date.now(), { gate } = {}) {
  const o = outreachHold(S, now) || (listening(S, now) ? 'listening' : null); if (o) return o;
  const g = gateOf(S, now, gate);
  return g?.exercise === true ? null : g?.reason || 'unknown';
}
/**
 * 28 Dec 2026: what any screen says where a training suggestion would have been; null when one may be made. The gate's own
 * words lead when training is held for safety. The rest (waiting for a person, just listen, a paused or ended membership,
 * left) get one plain line: training stays open if they choose it, but the app never brings it up. Used by the weekly
 * report, the scores and Home, so no screen keeps a rule of its own. Before, they asked only the gate, and told someone
 * waiting for support "One session this week".
 */
export const INVITE_OFF = 'Nothing to catch up on. Your training is here whenever you want it.';
export function heldLine(S = {}, now = Date.now(), { gate } = {}) {
  const g = gateOf(S, now, gate); if (!returnHold(S, now, { gate: g })) return null;
  return g && !g.exercise && g.text ? g.text : INVITE_OFF;
}
/** They left: a cancelled or ended membership, or an explicit exit. Over once they sign in again or set a newer goal. */
const exited = S => ['cancelled', 'ended'].includes(S.membership?.status)
  || (Number.isFinite(S.serviceExit?.at) && !S.cloud?.session?.user?.id && !(latestGoalAt(S) > S.serviceExit.at));

/** Why no inactivity message may be shown now, or null. 'exit' | 'pause' | 'finished' | 'membership' | 'support'. */
export function outreachHold(S = {}, now = Date.now()) {
  if (exited(S)) return 'exit';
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

/** Days with any recorded activity: training (trainedSessions), a workout stopped for safety (they were there), outdoor
 *  workouts, finished easy moves and finished rehab sessions. Deleted, demo and unfinished records never count. Used for
 *  "time off" only; the weekly promise counts trainedDays. */
export function activeDays(S = {}, now = Date.now(), { from = null } = {}) {
  const past = t => t > 0 && t <= now && (from == null || t >= from), ok = x => x && !isVoid(x), all = allSessions(S, now, from);
  return dayList([...trainedSessions(S, now, { from, all }).map(x => x.day), ...all.filter(x => x.outcome === 'safety-stop').map(x => x.day),
    ...(S.outside || []).filter(ok).map(w => +w.start || +w.at).filter(past).map(t => todayKey(t)),
    ...(S.easyMoves || []).filter(m => ok(m) && +m.minutes > 0).map(m => +m.at).filter(past).map(t => todayKey(t)),
    ...rehabEvents(S, { now }).map(e => e.day).filter(k => from == null || k >= todayKey(from))]);
}
/** The last of activeDays, or null: the last ten days first, the whole record only when they are empty. */
export const lastActive = (S = {}, now = Date.now()) => activeDays(S, now, { from: step(startOfDay(now), -10) }).at(-1) ?? activeDays(S, now).at(-1) ?? null;

/** Has a planned training day (S.plan.days, 0 = Sunday) passed since `last` without training? No plan: any day counts. */
function plannedDayMissed(S, last, now) {
  const plan = S.plan?.days; if (!Array.isArray(plan) || !plan.length) return true;
  for (let t = step(last, 1); t < startOfDay(now); t = step(t, 1)) if (plan.includes(new Date(t).getDay())) return true;
  return false;
}

/** One line for the coach's dashboard, or null: who needs a message from QK himself. */
export function coachFlag(S, now = Date.now()) {
  const c = comeback(S, now); if (c && c.level >= 2) return `No training for ${c.daysOff} days`;
  const days = trainedDays(S, now); let missed = 0;
  for (let t = step(weekStart(now), -7), i = 0; i < 2; i++, t = step(t, -7)) if (pastWeek(S, days, t, +S.commit?.[weekKey(t)]) === 'missed') missed++;
  return missed === 2 ? 'Missed their weekly promise two weeks running' : null;
}
