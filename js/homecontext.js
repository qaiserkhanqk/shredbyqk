// Home's ONE current context (owner's brief §4 "Attention, behaviour and the first fortnight", 17 Dec 2026). Pure: no
// DOM, storage or clock reads (pass `now`); tests/homecontext.test.mjs checks it, js/app.js builds it once per Home
// render, before anything is drawn.
//
// Before: renderToday drew the score card first and worked out today's step last, so the score card read the step left
// over from the previous render (none on a fresh open, yesterday's after midnight). A fresh open on a rest day said
// "No wins yet today. Your next step is below." and a recovery day could still push the walk goal
// (tests/home-context.cjs reproduced both). Now one context holds the safety hold, active rehab, a session in
// progress, readiness, stated goals, available minutes, the time zone and the actual plan, stamped with its day, and
// every card on Home reads that. A step from another day is never used.

const pad = n => String(n).padStart(2, '0');
/** The calendar day of `now` in the member's time zone (falls back to the device's day). */
import { RETURN } from './return-rule.js';
export function dayIn(now, tz) {
  if (tz) {
    try {
      const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(now)).map(x => [x.type, x.value]));
      if (p.year && p.month && p.day) return `${p.year}-${p.month}-${p.day}`;
    } catch { /* unknown zone: device day */ }
  }
  const d = new Date(now); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Is a cached step still about today? A step without a day, or from another day, is stale. */
export const fresh = (step, day) => !!step && !!day && step.day === day;

/**
 * x = { now, tz, step (js/today.js nextStep, after js/app.js's Training adjustments), hold (reason or null), rehab
 *       ({ name } or null), inProgress (bool), readiness ('go'|'adjust'|'recover'|null), goals (string[]),
 *       minutes (planned minutes today or null), plan ({ days, accepted }), trainedToday (bool) }
 * Returns a frozen context. `step` carries its day; the flags below are what every Home card reads.
 */
export function homeContext(x = {}) {
  const now = x.now ?? 0, day = dayIn(now, x.tz), s = x.step || null, kind = String(s?.kind || '');
  const hold = !!x.hold || kind === 'hold';
  const rest = kind === 'rest' || kind === 'restTrain';
  // A recovery day: a hold, a check-in that says recover, or the step's own "Recovery day". Nothing on Home pushes a
  // walk, a goal or extra training then; the facts still show.
  // 18 Dec 2026 (V300 audit, Phase 1): x.gate is js/activity-gate.js activityGate for today, the one decision every
  // activity prompt reads. A restriction there (a paused rehab programme, an ill day, a pause, a chosen rest day)
  // makes Home restricted and a recovery day too, even when the day's step says otherwise.
  const gate = x.gate && typeof x.gate === 'object' ? x.gate : null;
  const gated = !!gate?.restricted && !gate.steps;
  const recovery = hold || rest || x.readiness === 'recover' || s?.eyebrow === 'Recovery day' || (gated && gate.reason !== 'rehab');
  const restricted = hold || !!x.rehab || gated;
  const days = Array.isArray(x.plan?.days) ? x.plan.days.filter(d => Number.isInteger(d) && d >= 0 && d <= 6) : [];
  const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
  return Object.freeze({
    day, tz: x.tz || null, kind,
    step: s ? Object.freeze({ ...s, day }) : null,
    hold, holdWhy: typeof x.hold === 'string' ? x.hold : null,
    rehab: x.rehab ? { name: x.rehab.name || null } : null,
    inProgress: !!x.inProgress, readiness: x.readiness ?? null,
    goals: Object.freeze([...(x.goals || [])].filter(Boolean)),
    minutes: Number.isFinite(+x.minutes) && +x.minutes > 0 ? Math.round(+x.minutes) : null,
    plan: Object.freeze({ days: Object.freeze(days), accepted: !!x.plan?.accepted, trainingDay: days.includes(weekday) }),
    trainedToday: !!x.trainedToday,
    rest, recovery, restricted,
    gate: gate ? Object.freeze({ reason: gate.reason, exercise: !!gate.exercise, steps: !!gate.steps, text: gate.text || '' }) : null,
  });
}

/** What the score card's wins and walk lines need, from the context (never from a leftover step). */
export function walkMode(ctx) {
  if (!ctx) return { rest: false, recovery: false, restricted: false };
  return { rest: ctx.rest, recovery: ctx.recovery, restricted: ctx.restricted };
}

const fmt = n => Math.round(n).toLocaleString('en-GB');
/**
 * Home's step line. steps: today's count, or null when nothing has been read today (no sync is not zero steps).
 * goal: the step target chosen at a check-in, or null. Returns '' when there is nothing true to say.
 */
export function stepLine(steps, goal) {
  const g = Number.isFinite(+goal) && +goal > 0 ? Math.round(+goal) : null;
  const n = steps == null || !Number.isFinite(+steps) ? null : Math.max(0, Math.round(+steps));
  if (g == null) return n ? `${fmt(n)} steps today` : '';
  if (n == null) return `Step target ${fmt(g)} · no steps read yet today`;
  return n >= g ? `${fmt(n)} of ${fmt(g)} steps · target reached` : `${fmt(n)} of ${fmt(g)} steps today`;
}

/* ---------- What happens next, after a win (audit brief Phase 4, 18 Dec 2026) ----------
   Home answers three things with the cards it already has: what have I achieved (the wins line), what should I do
   today (the step card) and what happens next. This is the third: after an eligible win, one short line about the next
   planned action, built only from records (the plan, this week's recorded sessions, the gap before today's activity).
   No progress, cause or body change is ever claimed. During a safety hold or an active rehab plan it says nothing: those
   screens own the message, and no exercise is suggested here (Phase 1 eligibility decides activity suggestions). */
export const RETURN_DAYS = RETURN.gapDays; // [J] the one shared gap (js/return-rule.js): a week or more with nothing meaningful recorded before today
const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const keyMs = k => Date.parse(`${k}T12:00:00Z`);
/** "tomorrow", a weekday within the week, or "Friday 25 Dec" further out. */
export function whenText(key, today) {
  const n = Math.round((keyMs(key) - keyMs(today)) / 864e5), d = new Date(keyMs(key));
  if (!(n >= 1)) return null;
  if (n === 1) return 'tomorrow';
  if (n <= 6) return WEEKDAY[d.getUTCDay()];
  return `${WEEKDAY[d.getUTCDay()]} ${d.getUTCDate()} ${d.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })}`;
}
const doneText = n => (n === 1 ? 'You completed your planned session this week.' : n === 2 ? 'You completed both planned sessions this week.' : `You completed all ${n} planned sessions this week.`);
/**
 * x = { ctx (homeContext), returnedAfterDays (days between the previous meaningful day and today, or null),
 *       week: { planned, completed, remaining } (this week's planned sessions: due or done, completed, still to come),
 *       nextKey (the next planned session after today, YYYY-MM-DD, from the plan with pauses, rests and moves applied) }
 * Returns '' when nothing true and appropriate can be said.
 */
export function nextAfterWin(x = {}) {
  const c = x.ctx; if (!c) return '';
  if (c.hold || c.rehab) return '';
  if (Number.isFinite(x.returnedAfterDays) && x.returnedAfterDays >= RETURN_DAYS) return 'Welcome back. Your previous progress is still here.';
  if (c.recovery) return 'Today is your recovery day.';
  const next = x.nextKey ? whenText(x.nextKey, c.day) : null;
  const w = x.week || {}, all = w.planned > 0 && w.completed >= w.planned && !w.remaining ? doneText(w.planned) : '';
  if (all) return next ? `${all} Your next session is ${next}.` : all;
  if (c.plan?.trainingDay && !c.trainedToday) return ''; // today's session is the next step, already on Home
  return next ? `Your next session is ${next}.` : '';
}
