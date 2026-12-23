// Training-day reminders. Two layers, neither needs a server:
//  1. Calendar: a repeating event on each training day at the planned time, with an alert. Works on every
//     phone, even when the app is closed. Calendar entries can't change by themselves, so they point to the
//     app ("your weights are set"); the plan itself is in the app.
//  2. In-app: when the app is open (or opened) on a training day, a notification with today's actual plan.
// Real push notifications with the plan, when the app is closed, need the coach server (dashboard work).

import { notifyLevel } from './signals.js';
const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const pad = n => String(n).padStart(2, '0');
const esc = s => String(s).replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
// Lines over 75 octets must be folded (RFC 5545).
const fold = line => line.length <= 74 ? line : line.match(/.{1,73}/g).join('\r\n ');

/**
 * iCalendar text for weekly training reminders.
 * @param plan { days: [0..6], time: 'HH:MM', place }
 * @param o { name, url, now, alarmMin }
 */
export function icsFor(plan, { name = '', url = '', now = Date.now(), alarmMin = 30 } = {}) {
  const days = [...new Set(plan?.days || [])].sort();
  if (!days.length) return null;
  const [h, m] = (plan.time || '18:00').split(':').map(Number);
  // First occurrence: the next planned day from today, at the planned time (floating local time).
  const start = new Date(now); start.setHours(h, m || 0, 0, 0);
  for (let i = 0; i < 7 && !days.includes(start.getDay()); i++) start.setDate(start.getDate() + 1);
  const dt = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
  const end = new Date(start.getTime() + 60 * 60e3), stamp = new Date(now);
  const utc = `${stamp.getUTCFullYear()}${pad(stamp.getUTCMonth() + 1)}${pad(stamp.getUTCDate())}T${pad(stamp.getUTCHours())}${pad(stamp.getUTCMinutes())}${pad(stamp.getUTCSeconds())}Z`;
  const title = 'Train with QK';
  const desc = `${name ? name + ', y' : 'Y'}our weights for today are already set. Open Shred by QK, tap Start workout and follow QK.${url ? '\n' + url : ''}`;
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Shred by QK//Training reminders//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT', `UID:shred-qk-training-${days.join('')}-${h}${m}@shredbyqk`, `DTSTAMP:${utc}`,
    `DTSTART:${dt(start)}`, `DTEND:${dt(end)}`, `RRULE:FREQ=WEEKLY;BYDAY=${days.map(d => DAYS[d]).join(',')}`,
    `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc(desc)}`, ...(plan.place ? [`LOCATION:${esc(plan.place)}`] : []), ...(url ? [`URL:${url}`] : []),
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc('Training in ' + alarmMin + ' min. Your weights are set.')}`, `TRIGGER:-PT${alarmMin}M`, 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ];
  return lines.map(fold).join('\r\n') + '\r\n';
}

/** Is today a training day that hasn't been trained yet, and is it time for the reminder? */
// skip(date) (18 Dec 2026, V300 audit, Phase 1): true when js/activity-gate.js says no training may be suggested
// that day (a paused rehab programme, an ill day, a hold, a pause). No reminder is shown or scheduled then.
export function dueToday(plan, { now = Date.now(), trainedToday = false, notifiedOn = '', skip = null } = {}) {
  const d = new Date(now), key = d.toDateString();
  if (!plan?.days?.includes(d.getDay()) || trainedToday || notifiedOn === key) return false;
  if (typeof skip === 'function' && skip(d)) return false;
  const [h, m] = (plan.time || '00:00').split(':').map(Number), nowMin = d.getHours() * 60 + d.getMinutes(), planMin = h * 60 + (m || 0);
  // 23 Dec 2026 (Codex regression brief, Phase 6): the alert has an end and keeps the quiet hours the scheduled
  // reminders already keep. It was due from an hour before the planned time until midnight, so an 18:00 reminder
  // could first appear at 23:55. Now: never in quiet hours (23:00–08:00), and not later than ALERT_ENDS_MIN after
  // the planned time. A plan with no time set keeps "any time outside quiet hours".
  if (nowMin >= 23 * 60 || nowMin < 8 * 60) return false;
  if (plan.time && nowMin > planMin + ALERT_ENDS_MIN) return false;
  return nowMin >= planMin - 60; // from an hour before the planned time
}
/** [J] How long after the planned time the in-app training alert may still appear: 2 hours. A judgement, not a finding. */
export const ALERT_ENDS_MIN = 120;

// iPhone local notifications on training days (A-to-Z #2, 2026-12-06). These fire with the app closed, unlike the
// in-app alert above. One per planned day, 30 minutes before the planned time, never in quiet hours (23:00–08:00).
// Nudges fade, and ignored ones annoy: after 2 planned days in a row with a reminder and no training, scheduling
// stops until the person turns reminders back on (or moves their days).
export const TRAIN_ID_BASE = 7200; // 7200–7206. Taken: 7001 rest timer, 7101–7106 meals, 7150 habits, 7210 Monday report, 8100–8139 rehab
export const TRAIN_MAX = 7;
// [J] All three numbers are judgements, not findings (audit 2026-12-22, journey finding 8): a 30-minute lead, quiet
// hours 23:00–08:00, and a pause after 2 ignored planned days. They only decide when a reminder shows.
export const MISS_LIMIT = 2;
const DAY_MS = 864e5;
const at0 = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d; };
const minOfDay = d => d.getHours() * 60 + d.getMinutes();
const inQuiet = m => m >= 23 * 60 || m < 8 * 60;
/** When the reminder for a given day goes out (ms), or null if that time falls in quiet hours. */
export function remindAt(plan, day, leadMin = 30) {
  const [h, m] = (plan?.time || '18:00').split(':').map(Number), planMin = h * 60 + (m || 0);
  const d = at0(day); d.setMinutes(planMin - leadMin);
  if (!inQuiet(minOfDay(d))) return d.getTime();
  // An 08:15 plan: the reminder moves to 08:00, still before the session. A plan before 08:00 or from 23:00 gets none.
  if (planMin > 8 * 60 && planMin < 23 * 60) { const e = at0(day); e.setHours(8, 0, 0, 0); return e.getTime(); }
  return null;
}
/** Is the planned time too early or late for any reminder (quiet hours)? */
export const noReminderTime = plan => remindAt(plan, Date.now()) === null;
/**
 * Planned training days, from `since` up to yesterday, whose reminder went out and that had no training, counted
 * back from yesterday until a trained day. trainedDays: Set of Date.toDateString() keys.
 */
// skip(date) (23 Dec 2026, Codex regression brief, Phase 6): the same activity-gate question the reminders are
// scheduled with. A day the gate held (an approved hold, an ill day, a pause) had no reminder and is not a miss.
export function missesInRow(plan, { trainedDays = new Set(), since = 0, now = Date.now(), leadMin = 30, skip = null } = {}) {
  const days = plan?.days || []; let n = 0;
  for (let d = at0(now - DAY_MS); d.getTime() >= at0(since).getTime() && n < MISS_LIMIT; d = at0(d.getTime() - DAY_MS)) {
    if (!days.includes(d.getDay())) continue;
    const t = remindAt(plan, d, leadMin); if (t == null || t < since) continue;
    if (typeof skip === 'function' && skip(new Date(t))) continue;
    if (trainedDays.has(d.toDateString())) break;
    n++;
  }
  return n;
}
/**
 * The notifications to schedule: [{ id, at }]. Only as many upcoming training days as reminders are left before the
 * pause (MISS_LIMIT - misses), so someone who ignores them and stops opening the app gets at most 2, not a week's worth.
 * Opening the app (or training) schedules the next ones. Empty when paused or no days are planned.
 */
export function upcomingTraining(plan, { now = Date.now(), trainedToday = false, misses = 0, leadMin = 30, skip = null } = {}) {
  if (!plan?.days?.length || misses >= MISS_LIMIT) return [];
  const out = [];
  for (let i = 0; i < TRAIN_MAX; i++) {
    const d = at0(now + i * DAY_MS); if (!plan.days.includes(d.getDay())) continue;
    if (i === 0 && trainedToday) continue;
    const t = remindAt(plan, d, leadMin); if (t == null || t <= now) continue;
    if (typeof skip === 'function' && skip(new Date(t))) continue;
    out.push({ id: TRAIN_ID_BASE + i, at: t });
    if (out.length >= MISS_LIMIT - misses) break;
  }
  return out;
}

/* ---------- The two decisions the handlers in js/app.js ask (23 Dec 2026, Codex regression brief, Phase 6) ----------
 * The preference "Off" (js/signals.js notifyLevel) was read where iPhone reminders are scheduled but not where the
 * in-app alert is shown. Both now come from here, so scheduling and showing cannot disagree, and tests can call them. */
const trainedDaySetOf = S => new Set([...(S.sessions || []).filter(x => !x.demo), ...(S.checkins || [])].map(x => new Date(x.at).toDateString()));
/** May the in-app "time to train" alert be shown now? (Permission is the caller's check.) */
export function trainAlertNow(S, { now = Date.now(), skip = null } = {}) {
  if (!S?.profile?.remind || notifyLevel(S) === 'off') return false;
  const today = new Date(now).toDateString(), trainedToday = (S.sessions || []).some(x => new Date(x.at).toDateString() === today);
  return dueToday(S.plan, { now, trainedToday, notifiedOn: S.prog?.notifiedOn, skip });
}
/** How many planned days in a row had a reminder and no training (held days are not counted). */
export const trainMissCount = (S, { now = Date.now(), leadMin = 30, skip = null } = {}) => missesInRow(S?.plan, { trainedDays: trainedDaySetOf(S || {}), since: S?.prog?.remindSince || now, now, leadMin, skip });
/** The iPhone training reminders to keep scheduled: [] when they are off, so the pending ones are cancelled. */
export function trainSchedule(S, { now = Date.now(), leadMin = 30, skip = null } = {}) {
  if (!S?.profile?.remind || !S.prog?.remindSince || notifyLevel(S) === 'off') return [];
  return upcomingTraining(S.plan, { now, trainedToday: trainedDaySetOf(S).has(new Date(now).toDateString()), misses: trainMissCount(S, { now, leadMin, skip }), leadMin, skip });
}
