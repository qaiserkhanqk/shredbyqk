// One helper for the app's local reminders (feature-flow comparison 2026-12-06, fix #6).
// Before this, food, rehab and cycle each had their own copy of "ask permission, cancel, schedule", and the nutrition
// check-in, Sukoon, brain booster and combine re-test reminders only appeared while the app was open, if at all.
//
// iPhone (Capacitor LocalNotifications): each feature owns a block of notification ids, so re-scheduling one feature
// never cancels another's. The whole block is cancelled and the new list scheduled whenever the list changes.
// Web: nothing can fire while the app is closed, so showDue() shows a reminder that fell due while the app is open.
//
// Ids already taken elsewhere: rest timer 7001, rehab 8100–8139 (js/rehab-remind.js), meal reminders (js/mealremind.js).
// The training-day reminders stay where they are.
//
// The pure planners at the bottom take plain data and return [{ key, at, title, body, url }] so they can be unit-tested.
import { previewOn } from './ownerpreview.js';
import { stampedFor } from './owner.js';

export const CHANNELS = Object.freeze({
  checkin: { base: 8200, max: 4 },   // nutrition weekly check-in
  cycle: { base: 8210, max: 20 },    // period tracking reminders she switched on
  mind: { base: 8230, max: 14 },     // Sukoon daily reminder
  brain: { base: 8250, max: 20 },    // speed-training booster
  combine: { base: 8270, max: 2 },   // combine re-test
  bloods: { base: 8280, max: 3 },    // optional bloods reminder (js/bloodsplan.js nudgePlan): one at a time, 3 in all
  bbt: { base: 8290, max: 7 },       // morning temperature reminder she switched on (js/cycle/evidence.js bbtReminders)
  report: { base: 8300, max: 2 },   // monthly report (js/brain-report.js reportReminders)
  habit: { base: 8310, max: 1 },     // "Plan my next walk", only when tapped (js/acts.js nextWalkAt), 17 Dec 2026
  meds: { base: 8400, max: 40 },     // medicine reminders the person typed in (js/joints.js medPlan)
});

/* ---------- What the lock screen shows (QK decision H, 20 Dec 2026) ---------- */
// A phone's lock screen is seen by whoever picks it up. By default every notification the app makes says only
// "Shred" and one plain line, never a name, a medicine, a period, a mood, a body weight, a meal, an exercise or a
// coach's words. The detail shows only when the person chose it themselves (S.prefs.lockDetail, kept for their own
// account: js/owner.js stampFor). Web push from the coach server follows the same rule (tools/push-checkins.mjs,
// profiles.push_detail). The rest timer ("Rest over") holds nothing personal and keeps its words.
export const LOCK_TITLE = 'Shred';
export const LOCK_LINES = Object.freeze({
  reminder: 'You have a reminder. Open Shred to see it.',
  message: 'You have a new message. Open Shred to read it.',
  update: 'Something changed in Shred. Open the app to see it.',
});
let detailWanted = () => false;
/** The app tells this module whether the person signed in now chose detailed previews (default: no). */
export const setLockDetail = fn => { detailWanted = typeof fn === 'function' ? fn : () => false; };
export const lockDetail = () => { try { return detailWanted() === true; } catch { return false; } };
/** Did the person signed in now (uid; null = nobody) choose detailed previews? Kept per account (js/owner.js stampFor),
 *  so another person signing in on this phone starts with generic notifications. */
export const lockDetailChosen = (S, uid) => stampedFor(S?.prefs?.lockDetail, uid) && S.prefs.lockDetail.on === true;
/** The words for a notification: its own only by the person's choice, otherwise the generic line for its kind. */
export function lockText(n, { detail = lockDetail(), kind = n?.kind || 'reminder' } = {}) {
  if (detail) return { title: n.title, body: n.body };
  return { title: LOCK_TITLE, body: LOCK_LINES[kind] || LOCK_LINES.reminder };
}

const DAY = 864e5;
const LN = () => !previewOn() && globalThis.Capacitor?.isNativePlatform?.() && globalThis.Capacitor.Plugins?.LocalNotifications; // none during an owner preview
export const isNative = () => !!LN();

/** Asks once for permission to show notifications. True when allowed. */
export async function askPermission() {
  try {
    const ln = LN();
    if (ln) { let p = await ln.checkPermissions(); if (p.display === 'prompt' || p.display === 'prompt-with-rationale') p = await ln.requestPermissions(); return p.display === 'granted'; }
    if (typeof Notification !== 'undefined') return (Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission) === 'granted';
  } catch { /* no notifications on this device */ }
  return false;
}

/** The list a channel will schedule: future items only, soonest first, capped, each with its fixed id. */
export function planChannel(channel, items, now = Date.now()) {
  const ch = CHANNELS[channel]; if (!ch) throw new Error('Unknown reminder channel: ' + channel);
  return (items || []).filter(x => x && x.at > now).sort((a, b) => a.at - b.at).slice(0, ch.max).map((x, i) => ({ ...x, id: ch.base + i }));
}

const sigs = {};
/** iPhone: replace this channel's scheduled notifications with `items`. Does nothing on the web. */
export async function syncChannel(channel, items, { now = Date.now(), force = false } = {}) {
  const ln = LN(); if (!ln) return false;
  const detail = lockDetail(), list = planChannel(channel, items, now), sig = JSON.stringify([detail, list.map(x => [x.id, x.at, x.body])]);
  if (!force && sigs[channel] === sig) return true;
  try {
    const ch = CHANNELS[channel];
    await ln.cancel({ notifications: Array.from({ length: ch.max }, (_, i) => ({ id: ch.base + i })) });
    if (list.length) {
      if ((await ln.checkPermissions()).display !== 'granted') return false; // retried next time: they may allow it in Settings
      await ln.schedule({ notifications: list.map(x => ({ id: x.id, ...lockText(x, { detail }), schedule: { at: new Date(x.at) }, ...(x.url ? { extra: { url: x.url } } : {}) })) });
    }
    sigs[channel] = sig; // only once it worked, so a failure is retried
    return true;
  } catch (e) { console.warn('reminders', channel, e); return false; }
}

/**
 * Web, while the app is open: show the most recent item that fell due in the last `windowMs` and hasn't been shown.
 * `shown` is the caller's saved list of keys; returns the new list (unchanged when nothing was shown).
 */
export async function showDue(channel, items, shown = [], { now = Date.now(), windowMs = 6 * 3600e3 } = {}) {
  if (LN() || typeof Notification === 'undefined' || Notification.permission !== 'granted') return shown;
  const due = (items || []).filter(x => x.at <= now && now - x.at < windowMs && !shown.includes(x.key)).sort((a, b) => b.at - a.at)[0];
  if (!due) return shown;
  try {
    const reg = await navigator.serviceWorker?.getRegistration?.(), tag = `qk-${channel}`, t = lockText(due);
    reg ? reg.showNotification(t.title, { body: t.body, icon: 'icons/icon-192.png', tag }) : new Notification(t.title, { body: t.body, tag });
  } catch { return shown; }
  return [...shown, due.key].slice(-30);
}

/* ---------- Pure planners ---------- */

const atTime = (dayMs, hhmm) => { const [h, m] = String(hhmm).split(':').map(Number); const d = new Date(dayMs); d.setHours(h || 0, m || 0, 0, 0); return d.getTime(); };
const validTime = t => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(t || ''));

/** Nutrition: the next weekly check-in, at 09:00 on its day (or now's morning when it is already due today). */
export function checkinPlan(nextAt, { off = false } = {}) {
  if (off || nextAt == null) return [];
  const at = atTime(nextAt, '09:00');
  return [{ key: `checkin:${new Date(at).toDateString()}`, at, url: './?tab=food', title: 'Check-in day in Shred',
    body: 'Weigh yourself before breakfast and enter it in Food. The app reads your last few weeks and suggests your next step.' }];
}

/** Sukoon: every day at her chosen time, for the next `days` days. Skips today once a session is done today. */
export function mindPlan(remind, { now = Date.now(), days = 7, doneToday = false, off = false } = {}) {
  if (off || !remind?.on || !validTime(remind.time)) return [];
  const out = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(now); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + i);
    if (i === 0 && doneToday) continue;
    const at = atTime(d.getTime(), remind.time);
    out.push({ key: `mind:${d.toDateString()}`, at, url: './?tab=calm', title: 'Sukoon', body: 'A few minutes of slow breathing, at the time you picked.' });
  }
  return out;
}

/** Brain: the day the next speed-training booster starts, at 10:00. `prog` is brain.speedProgram(). */
export function brainPlan(prog, { off = false } = {}) {
  if (off || !prog || prog.phase !== 'maintain' || !prog.nextAt) return [];
  const at = atTime(prog.nextAt, '10:00');
  return [{ key: `brain:${new Date(at).toDateString()}`, at, url: './?tab=brain', title: 'Speed training booster',
    body: 'Your booster block starts today: 4 short sessions to keep up what you trained.' }];
}

/** Combine: a re-test 28 days after the last test, once every test has a result, at 17:00. */
export const RETEST_DAYS = 28;
export function combinePlan(combine, { off = false } = {}) {
  if (off || !combine?.ready) return [];
  const results = combine.results || {}, history = combine.history || {};
  const last = Math.max(0, ...Object.values(history).flat().map(h => h?.at || 0));
  if (!last || !Object.keys(results).length) return [];
  const at = atTime(last + RETEST_DAYS * DAY, '17:00');
  return [{ key: `combine:${new Date(at).toDateString()}`, at, url: './?tab=combine', title: 'Combine re-test',
    body: 'Four weeks since your last tests. Re-test to see what changed since then.' }];
}

/** Cycle: turn the cycle module's own schedule() occurrences into reminder items (content is neutral by default). */
export function cyclePlan(occurrences, contentFor) {
  return (occurrences || []).map(o => {
    const [y, mo, d] = String(o.date).split('-').map(Number), at = new Date(y, mo - 1, d, Math.floor(o.mins / 60), o.mins % 60).getTime();
    const c = contentFor(o);
    return { key: `cycle:${o.id}:${o.date}`, at, url: './?tab=cycle', title: c.title, body: c.body };
  });
}
