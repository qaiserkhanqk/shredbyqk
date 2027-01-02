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
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
// Local date key (tzMin: minutes east of UTC the reading was taken in; without it, this phone's own clock) and day
// arithmetic on keys. 25 Dec 2026: both moved to js/local-day.js so every screen shares one rule; same behaviour.
import { localDay, addDay } from './local-day.js';
export { localDay, addDay };

/* ---------- THE sleep resolver (QK decision D, pre-launch brief, 20 Dec 2026) ----------
 * One rule for every reader (Home and the Brain score, Mind, Recovery and Training via js/brain-signals.js and
 * js/load.js, Longevity, the monthly report; Fitness Age reads no sleep):
 *   1. prefer reliable recorded sleep: a verified night from a watch, ring or phone (wake-day rules below) wins over
 *      hours typed in a check-in for the same wake day;
 *   2. an EXPLICIT user correction overrides a wrong device record: the morning card prefills the device's hours and
 *      says "Change it if it's wrong"; saving a different figure stores readiness[].sleepFix = { from, at } (see
 *      sleepFixOf). Only that mark counts as a correction. A typed figure without it (an older check-in, or one typed
 *      before the watch synced) is a routine report and does not replace a recorded night [J: the person's figure
 *      is kept as history, shown nowhere as the night's value];
 *   3. never add overlapping manual and wearable sleep: one figure per wake day, ever;
 *   4. keep source, time and correction history: each resolved day says where its figure came from (src), when it
 *      was recorded (at), the device's figure and the typed one, and the correction marks (fixes, oldest first).
 * Before 20 Dec 2026 a typed figure always won its day (Home) or the whole fortnight's input was chosen by count
 * (Mind, monthly report), so the same night could read 5 h on one screen and 7 h on another. */
/** The explicit correction carried by a check-in, or null. sleepFix: { from (device hours), at }; sleepFixes: history. */
export function sleepFixOf(r) {
  const f = r?.sleepFix;
  return f && typeof f === 'object' && Number.isFinite(+f.from) ? { from: +f.from, at: Number.isFinite(+f.at) ? +f.at : (Number.isFinite(+r.at) ? +r.at : null) } : null;
}
/** Is this check-in's hours figure an explicit correction of the device's night? */
export const isSleepCorrection = r => !!sleepFixOf(r);
/* ---------- 26 Dec 2026 (launch audit J01): hours a coach may see ----------
 * The privacy page promises that Apple Health sleep never leaves the phone. Only hours the person typed do. The morning
 * check-in fills its box from the device, so a figure saved untouched is still the device's: new ones carry
 * sleepFrom: 'device'; older ones are recognised by matching the recorded night (the box rounds to half an hour). A
 * figure she changed (sleepFix) is hers. When it cannot be told apart, it stays on the phone. */
const COPY_H = 0.25;
/** Is this check-in's hours figure the device's own night, saved as it was filled in? recordedH: that wake day's record. */
export const isDeviceCopy = (r, recordedH) => !!r && !sleepFixOf(r) && (r.sleepFrom === 'device' || r.choice === 'device' || (recordedH > 0 && Math.abs(+r.sleepH - recordedH) <= COPY_H));
/** Hours the person typed over the last `days` wake days, and nothing a device recorded: [{ day, h }]. */
export function typedSleep(S, { now = Date.now(), days = 7 } = {}) {
  const to = localDay(now), from = addDay(to, -(days - 1));
  return sleepByWakeDay(S, { now }).days.filter(d => d.reportedH != null && !d.deviceCopy && d.day >= from && d.day <= to).map(d => ({ day: d.day, h: d.reportedH }));
}
/** The check-ins with the hours left out where they are the device's (for anything built for a coach). */
export function typedReadiness(S, { now = Date.now() } = {}) {
  const rec = new Map(sleepByWakeDay(S, { now }).days.map(d => [d.day, d.recordedH]));
  return (S?.readiness || []).map(r => (r?.sleepH != null && isDeviceCopy(r, rec.get(localDay(+r.at))) ? { ...r, sleepH: null } : r));
}

/**
 * Resolve one wake day from its two inputs. recorded: { h, at?, source? } or null; reported: a readiness entry
 * ({ at, sleepH, sleepFix? }) or null. Returns { h, src: 'recorded' | 'reported' | 'corrected' | null, recordedH,
 * reportedH, at, fixes } — never a sum of the two.
 */
export function resolveSleepDay(recorded, reported) {
  const rh = recorded && recorded.h > 0 && recorded.h <= SLEEP_H_MAX ? recorded.h : null;
  const th = reported && +reported.sleepH > 0 && +reported.sleepH <= SLEEP_H_MAX ? +reported.sleepH : null;
  const fix = th != null ? sleepFixOf(reported) : null;
  const fixes = th != null ? [...(Array.isArray(reported.sleepFixes) ? reported.sleepFixes : []), ...(fix ? [fix] : [])] : [];
  const base = { recordedH: rh, reportedH: th, fixes, source: recorded?.source || null, ...(th != null && isDeviceCopy(reported, rh) ? { deviceCopy: true } : {}) };
  if (rh != null && th != null && fix) return { ...base, h: th, src: 'corrected', at: fix.at ?? +reported.at };
  if (rh != null) return { ...base, h: rh, src: 'recorded', at: recorded.at ?? null };
  if (th != null) return { ...base, h: th, src: 'reported', at: +reported.at };
  return { ...base, h: null, src: null, at: null };
}

/**
 * Sleep by wake date, both inputs, all time, after the resolver above. Returns
 *   { recorded: [{ day, h, src: 'recorded', corrected? }], reported: [{ day, h, src: 'reported' }],
 *     dropped: { invalid, future, unverified, duplicate, overlap }, days: [resolved day, …] }
 * sorted by day. `recorded` holds the device's verified nights (a corrected night keeps its day here, with the
 * person's figure); `reported` only the typed days that have no recorded night (overlap: typed figures a recorded
 * night outranked, kept in `days[].reportedH` as history). Invalid: not a number, 0 or less, over SLEEP_H_MAX.
 * Future: after now (plus the clock allowance).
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
    rec.set(day, { day, h, src: 'recorded', at: end, source: n.sourceName || n.source || null });
  }
  for (const r of S?.readiness || []) {
    if (r?.sleepH == null || r.sleepH === '') continue; // left blank: not a reading
    const h = +r.sleepH, at = +r.at;
    if (!Number.isFinite(at) || !(h > 0 && h <= SLEEP_H_MAX)) { dropped.invalid++; continue; }
    if (at > now + FUTURE_SLACK_MS) { dropped.future++; continue; }
    const day = localDay(at), c = rep.get(day);
    if (c) { dropped.duplicate++; if (at <= c.at) continue; }
    rep.set(day, { day, h, src: 'reported', at, entry: r });
  }
  // 22 Dec 2026 (sleep build-out): a night typed on the Sleep screen (S.sleepLog.nights[wakeDay], js/sleep-core.js) is a
  // reported figure too, for the wake day the person chose. Same rules as a check-in: checked, one per day, the later
  // entry wins, and it replaces a recorded night only when it carries an explicit correction (sleepFix).
  for (const [day, r] of Object.entries(S?.sleepLog?.nights || {})) {
    if (r?.sleepH == null || r.sleepH === '') continue;
    const h = +r.sleepH, at = +r.at;
    if (!DAY_RE.test(day) || !Number.isFinite(at) || !(h > 0 && h <= SLEEP_H_MAX)) { dropped.invalid++; continue; }
    if (day > today || at > now + FUTURE_SLACK_MS) { dropped.future++; continue; }
    const c = rep.get(day);
    if (c) { dropped.duplicate++; if (at <= c.at) continue; }
    rep.set(day, { day, h, src: 'reported', at, entry: r });
  }
  // 20 Dec 2026 (QK decision D): one figure per wake day through resolveSleepDay.
  dropped.overlap = 0;
  const days = [...new Set([...rec.keys(), ...rep.keys()])].sort().map(day => ({ day, ...resolveSleepDay(rec.get(day) || null, rep.get(day)?.entry || null) }));
  const recorded = [], reported = [];
  for (const d of days) {
    if (d.recordedH != null) { recorded.push({ day: d.day, h: d.h, src: 'recorded', ...(d.src === 'corrected' ? { corrected: true } : {}) }); if (d.reportedH != null && d.src !== 'corrected') dropped.overlap++; }
    else if (d.src === 'reported') reported.push({ day: d.day, h: d.h, src: 'reported' });
  }
  return { recorded, reported, dropped, days };
}
/** Nights typed on the Sleep page (S.sleepLog), for readers that list the check-ins themselves (1 Jan 2027: they missed
 *  these). A copy of the device's own night is left
 *  out: some of these readers write for a coach. gaps: only days whose check-in has no hours, so a day is never counted twice. → [{ day, at, h, fix }] */
export function pageNights(S, { now = Date.now(), gaps = true } = {}) {
  const has = new Set((S?.readiness || []).filter(r => +r?.sleepH > 0).map(r => localDay(+r.at))), today = localDay(now);
  return Object.entries(S?.sleepLog?.nights || {}).filter(([d, r]) => DAY_RE.test(d) && d <= today && +r?.sleepH > 0 && +r.sleepH <= SLEEP_H_MAX && +r.at <= now + FUTURE_SLACK_MS && !isDeviceCopy(r, null) && !(gaps && has.has(d)))
    .map(([day, r]) => ({ day, at: Date.parse(`${day}T12:00:00`), h: +r.sleepH, fix: !!sleepFixOf(r) }));
}
/** Last night's hours from the Sleep page, or null: the check-in and today's readiness use them instead of asking again. */
export const typedNight = (S, now = Date.now()) => pageNights(S, { now }).find(x => x.day === localDay(now))?.h ?? null;
/** Resolved sleep over the last `days` wake days (today included): { avg (2 decimals) | null, n, rows }. The one reader
 *  for averages elsewhere (recovery score, weekly report, coach signals, Mind patterns, Longevity regularity). */
export function sleepRecent(S, { now = Date.now(), days = 7 } = {}) {
  const to = localDay(now), rows = sleepDays(S, { now, from: addDay(to, -(days - 1)), to });
  return { avg: rows.length ? Math.round(rows.reduce((a, x) => a + x.h, 0) / rows.length * 100) / 100 : null, n: rows.length, rows };
}
/** One resolved figure per wake day between two day keys (inclusive): [{ day, h, src, recordedH, reportedH, at, fixes }]. */
export function sleepDays(S, { now = Date.now(), from = '0000-00-00', to = localDay(now) } = {}) {
  return sleepByWakeDay(S, { now }).days.filter(d => d.h != null && d.day >= from && d.day <= to);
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
 * check 18, 19 Dec 2026). Per day, the resolver above (20 Dec 2026, QK decision D): the recorded night, unless the
 * person explicitly corrected it; typed hours on a day with no recorded night; never the two added.
 * Returns { h (average, 1 decimal, or null below `min` days), nights, recorded, reported, corrected, days, from, to,
 *   src: 'recorded' | 'reported' | 'mixed' | null }. corrected: days where an explicit correction replaced a recorded
 *   night (counted with recorded: it is the device's night, set right by the person).
 */
export function sleepWindow(S, { now = Date.now(), days = 7, min = 2 } = {}) {
  const to = localDay(now), from = addDay(to, -(days - 1));
  const rows = sleepDays(S, { now, from, to });
  const corrected = rows.filter(x => x.src === 'corrected').length, recorded = rows.filter(x => x.src !== 'reported').length, reported = rows.length - recorded;
  const h = rows.length >= min ? Math.round(rows.reduce((a, x) => a + x.h, 0) / rows.length * 10) / 10 : null;
  // one: the figure of a single night, below the `min` for an average (28 Dec 2026: one typed night left Home's ring on "+", as if it was not saved).
  return { h, ...(h == null && rows.length === 1 ? { one: Math.round(rows[0].h * 10) / 10 } : {}), nights: rows.length, recorded, reported, corrected, days, from, to,
    src: !rows.length ? null : !reported ? 'recorded' : !recorded ? 'reported' : 'mixed' };
}

/**
 * Self-reported mood, one per day: whole numbers 1–5 only, no future days, the later check-in when a day has two.
 * at: when it was first given, null when nobody saved a time. changedAt: when the face was changed later, if it was.
 * Returns { moods: [{ day, mood, at, changedAt? }], dropped: { invalid, future, duplicate } }.
 */
export function moodByDay(log, { now = Date.now() } = {}) {
  const today = localDay(now), by = new Map(), dropped = { invalid: 0, future: 0, duplicate: 0 };
  for (const e of log || []) {
    const mood = +e?.mood, at = Number.isFinite(+e?.at) ? +e.at : null, day = e?.day || (at != null ? localDay(at) : null);
    if (!Number.isInteger(mood) || mood < 1 || mood > 5 || !DAY_RE.test(day || '')) { dropped.invalid++; continue; }
    if (day > today || (at != null && at > now + FUTURE_SLACK_MS)) { dropped.future++; continue; }
    const ch = Number.isFinite(e.moodAt) && e.moodAt > (at ?? 0) && e.moodAt <= now + FUTURE_SLACK_MS ? e.moodAt : null, when = x => x.changedAt ?? x.at ?? 0;
    const row = { day, mood, at, ...(ch ? { changedAt: ch } : {}) }, c = by.get(day);
    if (c) { dropped.duplicate++; if (when(row) <= when(c)) continue; }
    by.set(day, row);
  }
  return { moods: [...by.values()].sort((a, b) => a.day.localeCompare(b.day)), dropped };
}
