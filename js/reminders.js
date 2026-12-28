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
export function dueToday(plan, { now = Date.now(), trainedToday = false, notifiedOn = '', skip = null, hold = null } = {}) {
  const d = new Date(now), key = d.toDateString();
  if (!plan?.days?.includes(d.getDay()) || trainedToday || notifiedOn === key) return false;
  if (typeof skip === 'function' && skip(d)) return false;
  if (typeof hold === 'function' && hold(+now)) return false; // inside a prayer or iftar window she asked the app to keep clear (faithWindows below); the alert shows once it has passed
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
export const TRAIN_ID_BASE = 7200; // 7200–7206. Taken: 7001 rest timer, 7101–7106 meals, 7150 habits, 7210 Monday report, 7220–7226 bedtime (below), 8100–8139 rehab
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
export function upcomingTraining(plan, { now = Date.now(), trainedToday = false, misses = 0, leadMin = 30, skip = null, shift = null } = {}) {
  if (!plan?.days?.length || misses >= MISS_LIMIT) return [];
  const out = [];
  for (let i = 0; i < TRAIN_MAX; i++) {
    const d = at0(now + i * DAY_MS); if (!plan.days.includes(d.getDay())) continue;
    if (i === 0 && trainedToday) continue;
    let t = remindAt(plan, d, leadMin); if (t == null || t <= now) continue;
    if (typeof skip === 'function' && skip(new Date(t))) continue;
    // Moved out of a prayer or iftar window (faithWindows below). Never into quiet hours: then that day has none.
    if (typeof shift === 'function') { t = shift(t); if (!(t > now) || inQuiet(minOfDay(new Date(t)))) continue; }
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
export function trainAlertNow(S, { now = Date.now(), skip = null, hold = null } = {}) {
  if (!S?.profile?.remind || notifyLevel(S) === 'off') return false;
  const today = new Date(now).toDateString(), trainedToday = (S.sessions || []).some(x => new Date(x.at).toDateString() === today);
  return dueToday(S.plan, { now, trainedToday, notifiedOn: S.prog?.notifiedOn, skip, hold });
}
/** How many planned days in a row had a reminder and no training (held days are not counted). */
export const trainMissCount = (S, { now = Date.now(), leadMin = 30, skip = null } = {}) => missesInRow(S?.plan, { trainedDays: trainedDaySetOf(S || {}), since: S?.prog?.remindSince || now, now, leadMin, skip });
/** The iPhone training reminders to keep scheduled: [] when they are off, so the pending ones are cancelled. */
export function trainSchedule(S, { now = Date.now(), leadMin = 30, skip = null, shift = null } = {}) {
  if (!S?.profile?.remind || !S.prog?.remindSince || notifyLevel(S) === 'off') return [];
  return upcomingTraining(S.plan, { now, trainedToday: trainedDaySetOf(S).has(new Date(now).toDateString()), misses: trainMissCount(S, { now, leadMin, skip }), leadMin, skip, shift });
}

/* ---------- Prayer times and Ramadan (25 Dec 2026, five-star batch 4: Pakistan and UAE fit) ----------
 * Meal reminders already stood down in Ramadan; the training reminder took no notice of either. A member who has
 * switched prayer times on could get "Training soon" at the adhan, or at iftar in Ramadan.
 * Only for a member who switched prayer times on herself (faith features are opt-in and start off), and only while
 * the launch switch `faithReminders` is on (js/launch-flags.js; it ships off). The session is never moved and nothing
 * is cancelled: a reminder that would land inside one of these windows goes out when the window ends.
 * Every length is [J], a judgement about manners, not a religious ruling and not a finding:
 *   prayerHoldMin    20  from each prayer time, the reminder waits 20 minutes;
 *   jumuahBeforeMin  30  on a Friday the midday window opens 30 minutes before Dhuhr (the sermon comes first)
 *   jumuahHoldMin    60  and closes 60 minutes after it;
 *   iftarBeforeMin   30  in Ramadan mode the Maghrib window opens 30 minutes before iftar
 *   iftarHoldMin     45  and closes 45 minutes after it (breaking the fast, Maghrib, the meal).
 * The prayer times are the app's own (js/prayer.js), for the city and method she chose. */
export const FAITH = Object.freeze({ prayerHoldMin: 20, jumuahBeforeMin: 30, jumuahHoldMin: 60, iftarBeforeMin: 30, iftarHoldMin: 45 });
const FAITH_KEYS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'], MIN = 60e3;
/**
 * The windows to keep clear on one day: [{ from, to, why }] (ms), in time order.
 * @param times  that day's prayer times ({ fajr, dhuhr, asr, maghrib, isha }: Date or ms), or null (then no windows)
 * @param o      { ramadan: is Ramadan mode on that day }
 */
export function faithWindows(times, { ramadan = false } = {}) {
  if (!times) return [];
  const out = [];
  for (const k of FAITH_KEYS) {
    const t = +times[k]; if (!Number.isFinite(t)) continue;
    if (k === 'dhuhr' && new Date(t).getDay() === 5) out.push({ from: t - FAITH.jumuahBeforeMin * MIN, to: t + FAITH.jumuahHoldMin * MIN, why: 'jumuah' });
    else if (k === 'maghrib' && ramadan) out.push({ from: t - FAITH.iftarBeforeMin * MIN, to: t + FAITH.iftarHoldMin * MIN, why: 'iftar' });
    else out.push({ from: t, to: t + FAITH.prayerHoldMin * MIN, why: k });
  }
  return out.sort((a, b) => a.from - b.from);
}
/** A reminder time moved to the end of any window it falls in: { at, why } (why is null when it did not move). */
export function faithShift(at, windows = []) {
  let why = null;
  for (const w of windows) if (at >= w.from && at < w.to) { at = w.to; why = w.why; } // in time order, so a window that starts inside the last one is caught too
  return { at, why };
}

/* ---------- Bedtime (27 Dec 2026): one optional evening reminder before the member's usual bedtime ----------
 * Off until they turn it on (S.sleepLog.remind = { on, time }). The bedtime is the one they typed on the Reminders
 * page, else their own usual one from the nights on the Sleep screen (js/sleep-core.js regularity). With neither, the
 * page asks for one time and nothing is scheduled until it is there. It says nothing about how they slept.
 * Every number is [J], a product choice, not a finding:
 *   leadMin      30  minutes before bedtime (the app's own "screens away 30 minutes before");
 *   quietEdgeMin 15  a reminder that would land in quiet hours (23:00–08:00) goes out at 22:45 instead,
 *   maxLeadMin  120  as long as that is no more than 2 hours before bedtime; otherwise there is none;
 *   steadyMin    90  bed times that move about more than this give no usual bedtime, so the page asks. */
export const BED = Object.freeze({ leadMin: 30, quietEdgeMin: 15, maxLeadMin: 120, steadyMin: 90, days: 7, nights: 14, showMin: 30 });
export const BED_ID_BASE = 7220, BED_MAX = 7; // 7220–7226, one a night for a week; opening the app plans the next ones
const bedClock = t => { const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(t || '')); return m ? +m[1] * 60 + +m[2] : null; };
/** The usual bedtime ('HH:MM', to 5 minutes) from js/sleep-core.js regularity(), or null when it is not known. */
export function usualBedtime(reg) {
  if (reg?.status !== 'ready' || !Number.isFinite(reg.bedMean) || !(reg.bedSd <= BED.steadyMin)) return null;
  const m = Math.round(reg.bedMean / 5) * 5 % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}
/** The bedtime in use: what they typed, else the usual one, else null (the page asks). */
export const bedtimeFor = (S, usual = null) => (bedClock(S?.sleepLog?.remind?.time) != null ? S.sleepLog.remind.time : bedClock(usual) != null ? usual : null);
/** When the reminder for one bedtime (ms) goes out, or null when quiet hours leave no useful time for it. */
export function bedRemindAt(bedAt) {
  const t = new Date(bedAt); t.setMinutes(t.getMinutes() - BED.leadMin);
  if (!inQuiet(minOfDay(t))) return t.getTime();
  const e = new Date(t); if (minOfDay(t) < 8 * 60) e.setDate(e.getDate() - 1); // after midnight: the evening before
  e.setHours(23, -BED.quietEdgeMin, 0, 0);
  return bedAt - e.getTime() <= BED.maxLeadMin * MIN ? e.getTime() : null;
}
/** Is this bedtime one that quiet hours leave without a reminder? */
export const noBedReminder = time => { const m = bedClock(time); if (m == null) return false; const d = at0(Date.UTC(2026, 0, 15, 12)); d.setMinutes(m); return bedRemindAt(d.getTime()) == null; };
/**
 * The bedtime reminders to keep scheduled: [{ id, key, at, title, body, url }], soonest first. [] when it is off, when
 * notifications are off, on a chosen pause (held), or with no bedtime, so the pending ones are cancelled.
 * shift(t): moves a time out of a prayer or iftar window (faithShift). A moved time must still be before bedtime and
 * outside quiet hours; otherwise that night has none.
 * from: also list reminders that fell due since then (the web shows one while the app is open).
 */
export function bedSchedule(S, { now = Date.now(), from = now, usual = null, shift = null, held = false } = {}) {
  const time = bedtimeFor(S, usual);
  if (S?.sleepLog?.remind?.on !== true || !time || held || notifyLevel(S) === 'off') return [];
  const out = [];
  for (let i = -1; i <= BED.days + 1 && out.length < BED_MAX; i++) {
    const bed = at0(now); bed.setDate(bed.getDate() + i); bed.setMinutes(bedClock(time));
    let t = bedRemindAt(bed.getTime()); if (t == null) continue;
    if (typeof shift === 'function') { t = shift(t); if (!(t < bed.getTime()) || inQuiet(minOfDay(new Date(t)))) continue; }
    if (!(t > from)) continue;
    out.push({ id: BED_ID_BASE + out.length, key: `bed:${new Date(t).toDateString()}`, at: t, url: './?tab=calm', title: 'Bedtime soon', body: `Your usual bedtime is ${time}. Time to slow down, if you like.` });
  }
  return out;
}
/** The one line under the switch on the Reminders page. '' while it is off. */
export function bedNote(S, { usual = null, allowed = true, native = true, held = false } = {}) {
  if (S?.sleepLog?.remind?.on !== true) return '';
  const time = bedtimeFor(S, usual);
  if (!time) return 'Add your usual bedtime.';
  if (notifyLevel(S) === 'off') return 'Reminders from the app are off, so this one is too.';
  if (held) return 'Waiting while your break is on.';
  if (noBedReminder(time)) return 'No reminder for this time: the app stays quiet from 23:00 to 08:00.';
  if (!allowed) return 'Notifications are off for Shred. Turn them on in your phone\'s settings.';
  const m = (bedClock(time) - BED.leadMin + 1440) % 1440, at = inQuiet(m) ? 23 * 60 - BED.quietEdgeMin : m;
  return `Around ${pad(Math.floor(at / 60))}:${pad(at % 60)}${native ? '' : ', while the app is open'}.`;
}
