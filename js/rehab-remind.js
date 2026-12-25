// Rehab reminders (comparison doc 2026-12-06, Part 1 gap #7). Adherence is what the digital-rehab trials won on
// (Sword's back-pain trial: 16% vs 34% dropout), so the app reminds on session days, the next morning (the morning
// check decides whether yesterday's load was right), and when the weekly warning-sign check-in is due.
//
// Pure functions: app.js turns the list into local notifications (Capacitor LocalNotifications on iPhone) or, on the
// web, shows the one that is due while the app is open. Privacy: the lock screen never shows the condition or any
// symptom, only "Rehab" and what to do. A paused programme gets no reminders: it waits for a clinician.

import { notifyLevel } from './signals.js';
import { COND } from './rehab.js';
import { sessionPaused } from './rehab-limits.js';
const DAY = 864e5;
export const REMIND_ID_BASE = 8100, REMIND_MAX = 40; // notification ids 8100–8139 belong to rehab reminders
export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const REASSESS_DAYS = 7;

/** Spread n sessions a week over the week, Monday first. */
export function defaultDays(perWeek = 3) {
  const n = Math.max(1, Math.min(7, Math.round(perWeek)));
  return ({ 1: [1], 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 4, 5, 6], 7: [0, 1, 2, 3, 4, 5, 6] })[n];
}

/** Checks reminder settings. Returns { ok, value } or { ok: false, why }. */
export function validRemind({ days, time } = {}) {
  const d = [...new Set((days || []).map(Number))].filter(x => Number.isInteger(x) && x >= 0 && x <= 6).sort();
  if (!d.length) return { ok: false, why: 'Pick at least one day.' };
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(time || ''))) return { ok: false, why: 'Pick a time.' };
  return { ok: true, value: { days: d, time } };
}

const at = (dayStart, hhmm) => { const [h, m] = hhmm.split(':').map(Number); const d = new Date(dayStart); d.setHours(h, m, 0, 0); return d.getTime(); };
const startOfDay = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const sameDay = (a, b) => startOfDay(a) === startOfDay(b);

/**
 * Upcoming reminders for the next `horizon` days, soonest first, at most REMIND_MAX.
 * kinds: 'session' (on a chosen day at the chosen time, skipped when that day already has a check-in),
 *        'morning' (08:00 after a session day, and after any check-in still waiting for its morning answer),
 *        'weekly'  (when the weekly check-in falls due, at the chosen time).
 */
// off (23 Dec 2026, Codex regression brief, Phase 6): the person's notification preference is "Off". Nothing is
// listed, so the caller cancels what was pending and schedules nothing.
export function rehabReminders(plan, { now = Date.now(), horizon = 14, morning = '08:00', off = false } = {}) {
  if (off || !plan || plan.paused || !plan.remind?.on) return [];
  const v = validRemind(plan.remind); if (!v.ok) return [];
  const { days, time } = v.value, out = [];
  const checked = (plan.checkins || []).map(k => k.at);
  for (let i = 0; i <= horizon; i++) {
    // Day arithmetic in local time: a DST change can shift i×24 h by an hour, so re-anchor to the calendar date.
    const dayAnchor = startOfDay(startOfDay(now) + i * DAY + 3 * 3600e3);
    if (days.includes(new Date(dayAnchor).getDay())) {
      const s = at(dayAnchor, time);
      if (s > now && !checked.some(c => sameDay(c, dayAnchor))) out.push({ kind: 'session', at: s, title: 'Rehab session today', body: 'Do today\'s exercises, then check in so the app can set the next load.' });
      // The morning after: not once that day's morning answer is in, and not after a past session day with no check-in.
      const k = (plan.checkins || []).find(c => sameDay(c.at, dayAnchor));
      const m = at(dayAnchor + DAY + 3 * 3600e3, morning);
      if (m > now && !(k && k.nextMorning != null) && (k || dayAnchor >= startOfDay(now))) out.push({ kind: 'morning', at: m, title: 'Rehab: quick morning check', body: 'How does it feel this morning? One answer tells the app whether yesterday\'s load was right.' });
    }
  }
  for (const k of plan.checkins || []) {
    if (k.nextMorning != null) continue;
    const m = at(startOfDay(k.at) + DAY + 3 * 3600e3, morning);
    if (m > now && m - k.at < 48 * 3600e3 && !out.some(r => r.kind === 'morning' && r.at === m)) out.push({ kind: 'morning', at: m, title: 'Rehab: quick morning check', body: 'How does it feel this morning? One answer tells the app whether yesterday\'s load was right.' });
  }
  const due = (plan.lastReassessAt || plan.startedAt || now) + REASSESS_DAYS * DAY;
  const w = Math.max(due, now + 60e3);
  const wAt = at(startOfDay(w), time) >= w ? at(startOfDay(w), time) : at(startOfDay(w) + DAY + 3 * 3600e3, time);
  if (wAt - now <= horizon * DAY) {
    const same = out.find(r => r.kind === 'session' && r.at === wAt); // one notification, not two at the same minute
    if (same) same.body += ' Your weekly check-in is due too.';
    else out.push({ kind: 'weekly', at: wAt, title: 'Rehab: weekly check-in due', body: 'A 1-minute warning-sign check and your activity ratings.' });
  }
  return out.sort((a, b) => a.at - b.at).slice(0, REMIND_MAX).map((r, i) => ({ ...r, id: REMIND_ID_BASE + i }));
}

/** For the web, while the app is open: the reminder due in the last 3 hours that hasn't been shown yet, or null. */
// 23 Dec 2026 (Codex regression brief, Phase 6): "Off" shows nothing, and a reminder that fell due earlier does not
// first appear in quiet hours (23:00–08:00, the hours js/reminders.js keeps [J]). A time the person chose inside
// those hours is theirs and still shows.
const quiet = t => { const d = new Date(t), m = d.getHours() * 60 + d.getMinutes(); return m >= 23 * 60 || m < 8 * 60; };
export function reminderDue(plan, { now = Date.now(), shown = [], off = false } = {}) {
  if (off) return null;
  const list = rehabReminders(plan, { now: now - 3 * 3600e3, horizon: 1 });
  return list.find(r => r.at <= now && !shown.includes(`${r.kind}:${r.at}`) && (!quiet(now) || quiet(r.at))) || null;
}
/** The two decisions js/app.js asks, with the preference read in one place (js/signals.js notifyLevel). */
// 25 Dec 2026 (Injury & Recovery brief, section G): when a limit the person reported pauses the whole session
// (js/rehab-limits.js), there is nothing to remind them to do. It counts as "off", like a paused programme.
const limitOff = S => { try { const p = S?.rehab?.active; return !!p && sessionPaused(S, COND[p.cond]?.area, p.injured); } catch { return false; } };
export const rehabSchedule = (S, { now = Date.now() } = {}) => rehabReminders(S?.rehab?.active, { now, off: notifyLevel(S || {}) === 'off' || limitOff(S) });
export const rehabAlertNow = (S, { now = Date.now() } = {}) => (S?.rehab?.active ? reminderDue(S.rehab.active, { now, shown: S.rehab.remindShown || [], off: notifyLevel(S) === 'off' || limitOff(S) }) : null);

/** "Mon, Wed, Fri at 18:00" */
export const remindWords = r => (r?.on ? `${r.days.map(d => WEEKDAYS[d]).join(', ')} at ${r.time}` : 'off');
