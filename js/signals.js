// The small signals a coach watches, read from what the client already does in the app: no extra typing.
//   - Logging: did they log food, weigh in or train lately? (accountability)
//   - Wellbeing: the one-tap morning card (sleep, stress, tiredness). Bad weeks hide fat loss and raise hunger.
//   - Training: is strength holding while they cut? Dropping strength means the cut is too hard.
//   - Cycle (opt-in, women only, private to the phone): the week before and the first days of a period hold
//     1–2 kg of water, which looks like a stall. Check-ins don't cut during that window.
// js/adapt.js uses these to choose a kinder, smarter next step; the coach dashboard shows a summary.
import { hungerHeld } from './nutrition-targets.js';
import { deficitHeld } from './nutrition.js';
import { eatenEntries } from './fooddays.js'; // the one list of food eaten (26 Dec 2026, audit J11)
import * as DIN from './daily-inputs.js'; // 20 Dec 2026: the one sleep resolver (QK decision D)
const DAY = 864e5;
const dk = t => { const x = new Date(t); return `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`; };

/** Days since the client last did anything the app can see (food, weigh-in, training, morning card). */
export function engagement(S, now = Date.now()) {
  const f = S.food || {}, eaten = eatenEntries(f.log, now);
  const foodDays = new Set(eaten.filter(e => e.at > now - 14 * DAY).map(e => dk(e.at)));
  const last = Math.max(0, ...eaten.map(e => e.at), ...(f.weights || []).map(w => w.at), ...(S.sessions || []).filter(s => !s.demo).map(s => s.at),
    ...(S.checkins || []).map(c => c.at), ...(S.readiness || []).map(r => r.at));
  const lastFood = Math.max(0, ...eaten.map(e => e.at));
  return {
    daysSinceAny: last ? Math.floor((now - last) / DAY) : null,
    daysSinceFood: lastFood ? Math.floor((now - lastFood) / DAY) : null,
    foodDays14: foodDays.size,
  };
}

/** The last 7 days of morning cards: average sleep, and how many rough days. */
export function wellbeing(S, now = Date.now()) {
  const rs = (S.readiness || []).filter(r => r.at > now - 7 * DAY && r.at <= now);
  const typed = DIN.typedSleep(S, { now, days: 7 }).map(x => x.h), typedH = typed.length ? Math.round(typed.reduce((a, b) => a + b, 0) / typed.length * 10) / 10 : null; // 26 Dec 2026 (audit J01): the only hours that may leave the phone
  if (!rs.length) return { days: 0, sleepH: null, typedH: null, rough: 0, stressed: 0, poor: false, poorTyped: false };
  const hrs = DIN.sleepRecent(S, { now, days: 7 }).rows.map(x => x.h); // 20 Dec 2026: one sleep resolver (QK decision D)
  const rough = rs.filter(r => r.feel === 'rough' || (r.sleepQ ?? 0) >= 6 || (r.fatigue ?? 0) >= 6).length;
  const stressed = rs.filter(r => (r.stress ?? 0) >= 5).length;
  const sleepH = hrs.length ? Math.round(hrs.reduce((a, b) => a + b, 0) / hrs.length * 10) / 10 : null;
  const poor = h => rs.length >= 3 && (rough >= 3 || stressed >= 3 || (h != null && h < 6));
  return { days: rs.length, sleepH, typedH, rough, stressed, poor: poor(sleepH), poorTyped: poor(typedH) }; // sleepH and poor: for this phone only (they use the device's nights too)
}

/** Sleep baseline for the coach: average hours a night over the last 7 and the last 28 days (hours she typed only; one
 *  night per day, the latest entry wins), with how many nights each average covers. null when nothing is logged. */
export function sleepBaseline(S, now = Date.now()) {
  // 26 Dec 2026 (launch audit J01): typed hours only. From 20 Dec it used the shared resolver, which prefers the
  // device's night, so Apple Health sleep reached the coach. at: noon of the wake day, for the 7-day split.
  const nights = DIN.typedSleep(S, { now, days: 28 }).map(x => ({ at: Date.parse(`${x.day}T12:00:00`), h: x.h })), avg = a => a.length ? Math.round(a.reduce((x, n) => x + n.h, 0) / a.length * 100) / 100 : null;
  if (!nights.length) return null;
  const last7 = nights.filter(n => n.at > now - 7 * DAY);
  return { avg7: avg(last7), n7: last7.length, avg28: avg(nights), n28: nights.length };
}

/** Strength trend: best estimated 1-rep max per exercise, last 14 days vs the 28 days before (median % change). */
export function strength(S, now = Date.now()) {
  const e1rm = s => s.kg > 0 && s.reps > 0 && s.reps <= 12 ? s.kg * (1 + s.reps / 30) : 0;
  const best = (from, to) => {
    const m = {};
    for (const s of S.sessions || []) if (!s.demo && s.at > from && s.at <= to) { const v = e1rm(s); if (v > (m[s.ex] || 0)) m[s.ex] = v; }
    return m;
  };
  const recent = best(now - 14 * DAY, now), before = best(now - 42 * DAY, now - 14 * DAY);
  const ch = Object.keys(recent).filter(ex => before[ex]).map(ex => (recent[ex] - before[ex]) / before[ex] * 100).sort((a, b) => a - b);
  if (ch.length < 2) return { change: null, lifts: ch.length };
  const mid = ch.length >> 1, med = ch.length % 2 ? ch[mid] : (ch[mid - 1] + ch[mid]) / 2;
  return { change: Math.round(med * 10) / 10, lifts: ch.length };
}

/* ---------- One period record (23 Dec 2026 audit, fixes-mind-cycle.md §4) ----------
 * The weight screen kept its own list of period starts (S.food.periods) while the encrypted Cycle log kept another, so
 * a woman who tracks her cycle had to tap "Period started" twice, and the two could disagree. Now, when Cycle tracking
 * is on and she has agreed there, the app hands this module her logged period starts IN MEMORY (js/app.js
 * refreshWeighInPeriods → setCyclePeriods). They are never written to S, so they are never uploaded or backed up with
 * it; the Cycle log stays encrypted in its own store. With tracking off (or no consent, or in pregnancy or after a
 * birth, when the Cycle module hands over nothing) the old record is used exactly as before. */
let modStarts = null; // null = use S.food.periods. An array (even empty) = the Cycle log is the record.
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
/** starts: ['YYYY-MM-DD', …] from the Cycle log, or null to go back to the weight screen's own record. */
export function setCyclePeriods(starts) { modStarts = Array.isArray(starts) ? starts.filter(d => DATE_RE.test(d)).map(d => new Date(`${d}T12:00:00`).getTime()).sort((a, b) => a - b) : null; }
/** 'cycle-log' when the Cycle module is the period record, else 'weight-screen'. */
export const periodSource = () => (modStarts ? 'cycle-log' : 'weight-screen');
const periodsOf = S => (modStarts ? modStarts : (S.food?.periods || []));
/** The weigh-in cycle logic is on: her own switch on the weight screen, or Cycle tracking handing over her log. */
export const cycleLogicOn = S => S.profile?.sex === 'female' && (!!S.food?.cycleOn || !!modStarts);

/**
 * Cycle window: from ~7 days before the expected period to 3 days into it, weight runs high with water.
 * Uses the periods she logged: the Cycle log when tracking is on, else the ones tapped on the weight screen (opt-in).
 * Returns { inWindow, nextIn, avgLength } or null.
 */
export function cycle(S, now = Date.now()) {
  if (!cycleLogicOn(S)) return null;
  const ps = periodsOf(S).filter(t => t <= now).sort((a, b) => a - b);
  if (!ps.length) return { inWindow: false, nextIn: null, avgLength: null, known: false };
  const gaps = ps.slice(1).map((t, i) => (t - ps[i]) / DAY).filter(g => g >= 20 && g <= 45);
  const len = gaps.length ? Math.round(gaps.slice(-3).reduce((a, b) => a + b, 0) / Math.min(3, gaps.length)) : 28;
  const last = ps[ps.length - 1], since = (now - last) / DAY, next = len - since;
  return { inWindow: since <= 3 || (next <= 7 && next >= -3), nextIn: Math.round(next), avgLength: len, known: true };
}

/**
 * Was a weigh-in at `at` on a day before (or at the start of) a period? True when the client marked that day, when a
 * period they logged started within the next 7 days, or when the cycle they've logged so far puts it in the window.
 * Worked out on the phone each time; the tag is never stored on the weigh-in or sent anywhere.
 */
export function cycleTag(S, at) {
  if (!cycleLogicOn(S)) return false;
  const k = new Date(at); k.setHours(0, 0, 0, 0);
  const key = `${k.getFullYear()}-${String(k.getMonth() + 1).padStart(2, '0')}-${String(k.getDate()).padStart(2, '0')}`;
  if ((S.food.preDays || []).includes(key)) return true;
  if (periodsOf(S).some(t => t >= at - 3 * DAY && t <= at + 7 * DAY)) return true;
  return !!cycle(S, at)?.inWindow;
}
/** Everything at once, for the check-in and the coach dashboard. */
export function readSignals(S, now = Date.now()) {
  let cyc = cycle(S, now); if (hungerHeld(now) && S.profile?.sex === 'female' && deficitHeld(S.profile, now) === 'hunger') cyc = { ...cyc, inWindow: true, held: true }; // food is held at her everyday level: a flat scale is expected
  return { engagement: engagement(S, now), wellbeing: wellbeing(S, now), strength: strength(S, now), cycle: cyc };
}

/* ---------- Notifications: few, kind, and the client decides ---------- */
// 'essential' (default): the weekly check-in and QK's plan updates only.
// 'normal': plus at most one gentle nudge a week after 3 quiet days. 'off': nothing.
// Never more than one notification a day, and never a nudge on a check-in day.
export const NOTIFY_LEVELS = [
  { id: 'essential', label: 'Just the essentials', sub: 'A weekly check-in, and when your plan changes' },
  { id: 'normal', label: 'A gentle nudge too', sub: 'Plus at most one reminder a week if you go quiet' },
  { id: 'off', label: 'Off', sub: 'No notifications' },
];
export const notifyLevel = S => (['essential', 'normal', 'off'].includes(S.profile?.notify) ? S.profile.notify : 'essential');

/** Should a quiet-days nudge go out now? (Shared by the in-app notice and the daily push job.) */
export function nudgeDue({ level, daysSinceFood, lastNudge, checkinToday, today }) {
  if (level !== 'normal' || checkinToday || daysSinceFood == null || daysSinceFood < 3) return false;
  return !lastNudge || (Date.parse(today) - Date.parse(lastNudge)) / DAY >= 7;
}
