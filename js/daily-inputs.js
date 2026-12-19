// One figure per day for sleep and self-reported mood, shared by Mind's Recent changes (js/healthhub.js recentChanges,
// fed from js/app.js recentFacts) and the monthly report (js/brain-report.js recovery and mind). 17 Dec 2026.
// Pure; tests/daily-inputs.test.mjs. Formulas and missing-data rules: docs/launch/analytics-dictionary.md.
//
// Sleep has two kinds of input and they are never added together:
//   recorded  a night from a watch, ring or phone (S.health.data.nights, js/health.js summariseHealth: main sleep plus
//             split-sleep blocks of 90+ minutes, naps not added; nightSleepMin is the one definition).
//   reported  hours the person typed in a check-in (S.readiness[].sleepH).
// Each figure belongs to the day the person woke up (the wake date):
//   recorded  the local date of the sleep's end, in the time zone it was recorded in when known. It is verified
//             against the night's label (js/health.js nightLabel: the evening before): the wake date must be the
//             label day or the day after. Anything else (a missing end, a clock jump) is dropped as unverified, never
//             guessed. A day sleep after a night shift therefore belongs to the day it ends.
//   reported  the local date of the check-in (the check-in asks about the night just gone).
// Two nights waking on the same date (a shift worker's day sleep after a night sleep) keep the longer one, so a day
// never counts twice. Two check-ins on one day keep the later one.
import { nightSleepMin } from './health.js';

export const SLEEP_H_MAX = 16;          // [J] one night over 16 h is read as an entry or sync error, not a night
export const FUTURE_SLACK_MS = 5 * 60e3; // [J] the same 5-minute clock allowance js/health.js normaliseHealth uses
const pad = n => String(n).padStart(2, '0');
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
/** Local date key. tzMin: minutes east of UTC the reading was taken in; without it, this phone's own clock. */
export const localDay = (t, tzMin) => {
  if (Number.isFinite(tzMin)) return new Date(t + tzMin * 60e3).toISOString().slice(0, 10);
  const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const addDay = (k, n) => new Date(Date.parse(k + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);

/**
 * Sleep by wake date, both inputs, all time. Returns
 *   { recorded: [{ day, h, src: 'recorded' }], reported: [{ day, h, src: 'reported' }],
 *     dropped: { invalid, future, unverified, duplicate } }
 * sorted by day. Invalid: not a number, 0 or less, over SLEEP_H_MAX. Future: after now (plus the clock allowance).
 */
export function sleepByWakeDay(S, { now = Date.now() } = {}) {
  const today = localDay(now), dropped = { invalid: 0, future: 0, unverified: 0, duplicate: 0 };
  const rec = new Map(), rep = new Map();
  for (const [label, n] of Object.entries(S?.health?.data?.nights || {})) {
    const h = nightSleepMin(n) / 60;
    if (!DAY_RE.test(label) || !(h > 0 && h <= SLEEP_H_MAX)) { dropped.invalid++; continue; }
    const end = +n?.end;
    if (!Number.isFinite(end)) { dropped.unverified++; continue; }
    if (end > now + FUTURE_SLACK_MS) { dropped.future++; continue; }
    const day = localDay(end, Number.isFinite(n.tz) ? n.tz : undefined);
    if (day < label || day > addDay(label, 1)) { dropped.unverified++; continue; }
    if (day > today) { dropped.future++; continue; }
    const c = rec.get(day);
    if (c) { dropped.duplicate++; if (h <= c.h) continue; }
    rec.set(day, { day, h, src: 'recorded' });
  }
  for (const r of S?.readiness || []) {
    if (r?.sleepH == null || r.sleepH === '') continue; // left blank: not a reading
    const h = +r.sleepH, at = +r.at;
    if (!Number.isFinite(at) || !(h > 0 && h <= SLEEP_H_MAX)) { dropped.invalid++; continue; }
    if (at > now + FUTURE_SLACK_MS) { dropped.future++; continue; }
    const day = localDay(at), c = rep.get(day);
    if (c) { dropped.duplicate++; if (at <= c.at) continue; }
    rep.set(day, { day, h, src: 'reported', at });
  }
  const out = m => [...m.values()].map(({ day, h, src }) => ({ day, h, src })).sort((a, b) => a.day.localeCompare(b.day));
  return { recorded: out(rec), reported: out(rep), dropped };
}

/** Which input describes a period: the one with more days in it; a tie goes to recorded (as the monthly report always
 *  did). inPeriod(day) → boolean. Returns 'recorded' | 'reported' | null when neither has a day in it. */
export function pickSleepSource({ recorded = [], reported = [] } = {}, inPeriod = () => true) {
  const r = recorded.filter(x => inPeriod(x.day)).length, p = reported.filter(x => inPeriod(x.day)).length;
  if (!r && !p) return null;
  return r >= p ? 'recorded' : 'reported';
}

/**
 * One sleep figure per wake day for a recent window (Home's Sleep tile and the Brain score's sleep habit; journey brief
 * check 18, 19 Dec 2026). Same wake-day rules as sleepByWakeDay. Per day:
 *   - hours the person typed for that day win: the morning card offers the device's hours and says "Change it if it's
 *     wrong", so a typed figure is their own reading or their correction of the device;
 *   - otherwise the recorded night;
 *   - the two are never added.
 * Returns { h (average, 1 decimal, or null below `min` days), nights, recorded, reported, corrected, days, from, to,
 *   src: 'recorded' | 'reported' | 'mixed' | null }. corrected: days where a typed figure replaced a recorded night.
 */
export function sleepWindow(S, { now = Date.now(), days = 7, min = 2 } = {}) {
  const sl = sleepByWakeDay(S, { now }), to = localDay(now), from = addDay(to, -(days - 1)), inP = d => d >= from && d <= to;
  const by = new Map();
  for (const x of sl.recorded) if (inP(x.day)) by.set(x.day, { ...x });
  let corrected = 0;
  for (const x of sl.reported) if (inP(x.day)) { if (by.has(x.day)) corrected++; by.set(x.day, { ...x }); }
  const rows = [...by.values()], recorded = rows.filter(x => x.src === 'recorded').length, reported = rows.length - recorded;
  const h = rows.length >= min ? Math.round(rows.reduce((a, x) => a + x.h, 0) / rows.length * 10) / 10 : null;
  return { h, nights: rows.length, recorded, reported, corrected, days, from, to,
    src: !rows.length ? null : !reported ? 'recorded' : !recorded ? 'reported' : 'mixed' };
}

/**
 * Self-reported mood, one per day: whole numbers 1–5 only, no future days, the later check-in when a day has two.
 * Returns { moods: [{ day, mood, at }], dropped: { invalid, future, duplicate } }.
 */
export function moodByDay(log, { now = Date.now() } = {}) {
  const today = localDay(now), by = new Map(), dropped = { invalid: 0, future: 0, duplicate: 0 };
  for (const e of log || []) {
    const mood = +e?.mood, at = Number.isFinite(+e?.at) ? +e.at : null, day = e?.day || (at != null ? localDay(at) : null);
    if (!Number.isInteger(mood) || mood < 1 || mood > 5 || !DAY_RE.test(day || '')) { dropped.invalid++; continue; }
    if (day > today || (at != null && at > now + FUTURE_SLACK_MS)) { dropped.future++; continue; }
    const c = by.get(day);
    if (c) { dropped.duplicate++; if ((at ?? 0) <= (c.at ?? 0)) continue; }
    by.set(day, { day, mood, at });
  }
  return { moods: [...by.values()].sort((a, b) => a.day.localeCompare(b.day)), dropped };
}
