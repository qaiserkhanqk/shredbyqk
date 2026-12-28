// Sleep: nights, regularity, "against your usual", the week in plain words, and heart readings by day.
// Five-star build-out, Sleep and wearables, 22 Dec 2026. Pure; tests/sleep-core.test.mjs. Screen: js/sleep-ui.js.
//
// WHERE THE HOURS COME FROM. One figure per wake day from the shared resolver (js/daily-inputs.js sleepByWakeDay, QK
// decision D, 20 Dec 2026): a recorded night wins, an explicit correction replaces it, the two are never added. This
// file adds no second way of working out hours. It adds:
//   • a place to type a night with its bed and wake time (S.sleepLog.nights[wakeDay]); the resolver reads it as a
//     reported figure, so a night typed here counts on every screen that shows sleep hours;
//   • bed and wake times per night (from the device's main sleep, or as typed), for regularity;
//   • a 14-night list in which a night with no record stays empty. Nothing is filled in or carried over.
// WHAT THIS FILE NEVER DOES. It does not change the weekly Recovery number (js/scores.js, js/lg-core.js), any existing
// threshold, or what Today recommends. Nothing here is sent anywhere: S.sleepLog is not read by js/sync.js. It names no
// condition; the one "this has gone on a while" line only suggests talking to a doctor.
//
// THRESHOLDS. Each is a published figure or marked [J] (builder's judgement, for QK to confirm).
import * as DIN from './daily-inputs.js';
import { nightSleepMin, primarySource, clockMin, clockSpread, hrvSeries, sleepNeed } from './health.js';
export { clockSpread }; // the one clock-spread calculation lives in js/health.js (25 Dec 2026, twin brief 15)

export const RULES = Object.freeze({
  listDays: 14,          // [J] nights shown, and how far back a night can be typed: older nights are hard to remember
  fixStepH: 0.25,        // the morning card's own rule (js/app.js openMorning): 15+ min from the device's figure is a correction
  disagreeH: 0.5,        // [J] device and typed figures 30+ min apart are shown side by side with a choice
  weekMinNights: 4,      // [J] a week needs 4 of its 7 nights before an average, a spread or a comparison is shown
  usualSkip: 7, usualDays: 28, usualMinNights: 10, // [J] "your usual": the middle night of the 28 days before this week, 10+ nights
  aboutUsualMin: 20,     // [J] within 20 min a night of the usual reads "about your usual"
  // Night-to-night spread (standard deviation) of when sleep starts, in minutes: the four groups used by Huang, Mariani
  // and Redline 2020 (J Am Coll Cardiol 75:991-999, doi:10.1016/j.jacc.2019.12.054; 7-day wrist recordings, n = 1,992):
  // up to 30, 31-60, 61-90, over 90. The cut-points are theirs; the four plain labels are ours [J]. The same study and
  // Huang and Redline 2019 (Diabetes Care 42:1422-1429, doi:10.2337/dc19-0596) are why spread is shown at all.
  spread: Object.freeze([30, 60, 90]),
  // Adults: 7 or more hours a night. Watson et al. 2015, joint consensus of the American Academy of Sleep Medicine and
  // the Sleep Research Society (Sleep 38:843-844, doi:10.5665/sleep.4716). Shown as a reference line, adults only.
  adultH: 7, adultAge: 18,
  shortH: 6,             // the app's existing short-sleep line (js/health.js PARAMS.shortSleepH, js/load.js); not new
  shortWeeks: 4,         // [J] four weeks running under shortH before the "talk to a doctor" line
  heartDays: 28, heartRecent: 7, heartMin: 3, // [J] heart readings: 28 days shown; a 7-day average needs 3 readings
});
export const SOURCES = Object.freeze([
  'Adults, 7 or more hours a night: Watson and others 2015, American Academy of Sleep Medicine and Sleep Research Society (Sleep 38:843).',
  'Bed-time spread groups (30, 60 and 90 minutes): Huang, Mariani and Redline 2020 (Journal of the American College of Cardiology 75:991). The four labels are this app\'s own wording.',
  '"Your usual", the 4-night minimum and the 20-minute band are this app\'s own choices, not from a study.',
]);

const DAY_MS = 864e5, DAY_RE = /^\d{4}-\d{2}-\d{2}$/, CLOCK_RE = /^([01]?\d|2[0-3]):([0-5]\d)$/;
const fin = v => Number.isFinite(v);
const sum = a => a.reduce((x, y) => x + y, 0);
const median = a => { const s = [...a].sort((x, y) => x - y), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };

/* ---------- Clock helpers ---------- */
/** 'HH:MM' → minutes after midnight, or null. */
export const parseClock = s => { const m = CLOCK_RE.exec(String(s ?? '').trim()); return m ? +m[1] * 60 + +m[2] : null; };
export const fmtClock = min => { if (!fin(min)) return ''; const m = ((Math.round(min) % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
/** 6.5 → '6 h 30 min'. Negative values keep their size; callers word the direction. */
export const fmtDur = h => { const m = Math.round(Math.abs(h) * 60); return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`; };
export const fmtDay = (day, opts = { weekday: 'short', day: 'numeric', month: 'short' }) => new Date(`${day}T12:00:00`).toLocaleDateString('en-GB', opts);
/** Hours from bed to wake across midnight; null when the two are the same minute. */
export const spanHours = (bedMin, wakeMin) => { const d = ((wakeMin - bedMin) % 1440 + 1440) % 1440; return d ? d / 60 : null; };
/** Minutes after local midnight of a timestamp, in the zone it was recorded in when known (tzMin east of UTC). */
const clockOf = clockMin; // js/health.js: one reading of a clock time for the whole app

/* ---------- Typing a night ---------- */
/**
 * Check what was typed. Either bed and wake (hours then default to the time between them), or hours alone.
 * Hours with both times may be lower than the time between them (time awake in bed), never higher.
 * Returns { ok, h, bed, wake, error }.
 */
export function draftNight({ bed = '', wake = '', hours = '' } = {}) {
  const b = parseClock(bed), w = parseClock(wake), hasB = String(bed).trim() !== '', hasW = String(wake).trim() !== '', hasH = String(hours).trim() !== '';
  if ((hasB && b == null) || (hasW && w == null)) return { ok: false, error: 'Use a 24-hour time such as 23:15.' };
  if (hasB !== hasW) return { ok: false, error: 'Add both the bed time and the wake time, or leave both empty and type the hours.' };
  const span = hasB ? spanHours(b, w) : null;
  if (hasB && span == null) return { ok: false, error: 'Bed time and wake time are the same.' };
  let h = hasH ? +hours : span;
  if (h == null) return { ok: false, error: 'Add your bed and wake time, or the hours you slept.' };
  if (!(h > 0 && h <= DIN.SLEEP_H_MAX)) return { ok: false, error: `Hours slept must be more than 0 and no more than ${DIN.SLEEP_H_MAX}.` };
  if (span != null && h > span + 0.01) return { ok: false, error: `That is more than the ${fmtDur(span)} between your bed time and wake time.` };
  h = Math.round(h * 100) / 100;
  return { ok: true, h, bed: hasB ? fmtClock(b) : null, wake: hasW ? fmtClock(w) : null, error: '' };
}

const dayIndex = (S, now) => new Map(DIN.sleepByWakeDay(S, { now }).days.map(d => [d.day, d]));
const firstDay = (now, days = RULES.listDays) => DIN.addDay(DIN.localDay(now), -(days - 1));
const log = S => S?.sleepLog?.nights || {};
const history = prev => [...(Array.isArray(prev?.sleepFixes) ? prev.sleepFixes : []), ...(prev?.sleepFix ? [prev.sleepFix] : [])];

/**
 * Save a typed night for a wake day (today or up to RULES.listDays - 1 days back). When the device recorded that night
 * and the typed hours differ by 15+ minutes, the entry is an explicit correction (sleepFix), exactly as on the morning
 * card, so the person's figure is used for that day. Earlier corrections are kept as history.
 * Returns { ok, error?, corrected? }.
 */
export function saveNight(S, day, input, { now = Date.now() } = {}) {
  const today = DIN.localDay(now);
  if (!DAY_RE.test(day || '') || day > today) return { ok: false, error: 'That night has not happened yet.' };
  if (day < firstDay(now)) return { ok: false, error: `Nights can be added for the last ${RULES.listDays} days.` };
  const d = draftNight(input); if (!d.ok) return d;
  const rec = dayIndex(S, now).get(day)?.recordedH ?? null, prev = log(S)[day];
  const corrected = rec != null && Math.abs(d.h - rec) >= RULES.fixStepH, past = history(prev);
  (S.sleepLog ||= { nights: {} }).nights ||= {};
  S.sleepLog.nights[day] = { at: now, sleepH: d.h, ...(d.bed ? { bed: d.bed, wake: d.wake } : {}),
    ...(corrected ? { sleepFix: { from: Math.round(rec * 100) / 100, at: now } } : rec != null ? { sleepFrom: 'device' } : {}), ...(past.length ? { sleepFixes: past } : {}) };
  return { ok: true, corrected, h: d.h };
}
/**
 * The device and the person disagree about a night: choose which figure is used. 'mine' marks the typed figure as an
 * explicit correction; 'device' goes back to the recorded night (the typed figure and earlier choices stay as history).
 * Writes only S.sleepLog; a morning check-in is never edited.
 */
export function chooseFigure(S, day, which, { now = Date.now() } = {}) {
  const d = dayIndex(S, now).get(day);
  if (!d || d.recordedH == null || d.reportedH == null || !['mine', 'device'].includes(which)) return false;
  const prev = log(S)[day], past = history(prev), times = prev?.bed && prev?.wake ? { bed: prev.bed, wake: prev.wake } : {};
  (S.sleepLog ||= { nights: {} }).nights ||= {};
  S.sleepLog.nights[day] = { at: now, sleepH: d.reportedH, ...times, ...(which === 'mine' ? { sleepFix: { from: Math.round(d.recordedH * 100) / 100, at: now } } : { choice: 'device' }), ...(past.length ? { sleepFixes: past } : {}) };
  return true;
}
/** Remove what was typed here for a wake day. A device night and a morning check-in are not touched. */
export function removeNight(S, day) { if (!log(S)[day]) return false; delete S.sleepLog.nights[day]; return true; }

/* ---------- Nights ---------- */
/** The device's night per wake day, by the resolver's own rules (js/daily-inputs.js): verified wake date, the longer of two. */
function deviceNights(S, now) {
  const out = new Map();
  for (const [label, n] of Object.entries(S?.health?.data?.nights || {})) {
    const h = nightSleepMin(n) / 60, end = +n?.end, start = +n?.start;
    if (!DAY_RE.test(label) || !(h > 0 && h <= DIN.SLEEP_H_MAX) || !fin(end) || end > now + DIN.FUTURE_SLACK_MS) continue;
    const tz = fin(n.tz) ? n.tz : undefined, day = DIN.localDay(end, tz);
    if (day < label || day > DIN.addDay(label, 1)) continue;
    const c = out.get(day); if (c && h <= c.h) continue;
    out.set(day, { h, bedMin: fin(start) && start < end ? clockOf(start, tz) : null, wakeMin: clockOf(end, tz), source: n.sourceName || n.source || null, napMin: +n.napMin || 0, splitMin: +n.splitMin || 0, stages: n.stages || null });
  }
  return out;
}
/**
 * One row per wake day, oldest first, today last; a day with no record is a row with h: null.
 * Row: { day, h, src: 'recorded'|'reported'|'corrected'|null, recordedH, reportedH, source, bedMin, wakeMin,
 *        timesFrom: 'device'|'typed'|null, typedHere, disagree, napMin, today }.
 */
export function nights(S, { now = Date.now(), days = RULES.listDays, to = DIN.localDay(now) } = {}) {
  const idx = dayIndex(S, now), dev = deviceNights(S, now), typed = log(S), today = DIN.localDay(now), out = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = DIN.addDay(to, -i), d = idx.get(day), dn = dev.get(day), t = typed[day];
    const row = { day, h: d?.h ?? null, src: d?.src ?? null, recordedH: d?.recordedH ?? null, reportedH: d?.reportedH ?? null, source: d?.recordedH != null ? (d.source || dn?.source || null) : null,
      bedMin: null, wakeMin: null, timesFrom: null, typedHere: !!t, napMin: dn?.napMin || 0, today: day === today };
    // Times follow the figure in use: the device's night, or the typed entry when that entry is the one that counted.
    const tb = parseClock(t?.bed), tw = parseClock(t?.wake), typedWon = t && d && d.src !== 'recorded' && d.at === t.at && tb != null && tw != null;
    if (typedWon) Object.assign(row, { bedMin: tb, wakeMin: tw, timesFrom: 'typed' });
    else if (dn && d?.recordedH != null && dn.bedMin != null) Object.assign(row, { bedMin: dn.bedMin, wakeMin: dn.wakeMin, timesFrom: 'device' });
    if (dn?.stages && d?.src === 'recorded' && !dn.splitMin) row.stages = dn.stages; // the device's own night only: never beside typed hours
    row.disagree = row.recordedH != null && row.reportedH != null && Math.abs(row.recordedH - row.reportedH) >= RULES.disagreeH;
    out.push(row);
  }
  return out;
}

/* ---------- Regularity ---------- */
// clockSpread (sample standard deviation, minutes, of clock times either side of midnight) is js/health.js clockSpread.
export const spreadLabel = sd => (!fin(sd) ? null : sd <= RULES.spread[0] ? 'Very steady' : sd <= RULES.spread[1] ? 'Steady' : sd <= RULES.spread[2] ? 'Uneven' : 'Very uneven');
const round5 = m => Math.max(5, Math.round(m / 5) * 5);

/**
 * Bed and wake regularity over rows (use the last 7). Needs RULES.weekMinNights nights with times.
 * Returns { status: 'ready'|'few'|'none', n, need, bedSd, wakeSd, bedMean, wakeMean, bedLabel, wakeLabel, label }.
 * 25 Dec 2026 (twin brief 15): `label` used to be the bed-time label alone, so a week with one fixed bed time and wake
 * times anywhere between 03:00 and 08:00 read "Very steady". It is now the LESS steady of the two; bedLabel and
 * wakeLabel say which. The cut-points were published for when sleep starts (Huang 2020); using the same ones for the
 * wake time is this app's judgement [J]. Regular bed AND wake times are what sleep-regularity guidance asks for
 * (Sleep regularity as an important component of sleep hygiene, 2025; sources.csv 38).
 */
export function regularity(rows) {
  const t = rows.filter(r => r.h != null && r.bedMin != null && r.wakeMin != null), need = RULES.weekMinNights;
  if (t.length < need) return { status: t.length ? 'few' : 'none', n: t.length, need };
  const bed = clockSpread(t.map(r => r.bedMin)), wake = clockSpread(t.map(r => r.wakeMin));
  return { status: 'ready', n: t.length, need, bedSd: bed.sd, wakeSd: wake.sd, bedMean: bed.mean, wakeMean: wake.mean, bedLabel: spreadLabel(bed.sd), wakeLabel: spreadLabel(wake.sd), label: spreadLabel(Math.max(bed.sd, wake.sd)) };
}

/* ---------- Your usual, and this week against it ---------- */
/** The person's usual night: the middle value of the 28 wake days before this week. { status, h, n, need }. */
export function usualNight(S, { now = Date.now() } = {}) {
  const today = DIN.localDay(now), to = DIN.addDay(today, -RULES.usualSkip), from = DIN.addDay(to, -(RULES.usualDays - 1));
  const hs = DIN.sleepDays(S, { now, from, to }).map(d => d.h), need = RULES.usualMinNights;
  return hs.length < need ? { status: 'learning', h: null, n: hs.length, need } : { status: 'ready', h: Math.round(median(hs) * 100) / 100, n: hs.length, need };
}
/**
 * This week against the usual. Only nights with a record count; a night with none is left out, never assumed.
 * Returns { status: 'ready'|'few'|'learning', n, totalH (sum of night minus usual; negative = less sleep), perNightMin, id: 'less'|'about'|'more' }.
 */
export function againstUsual(rows7, usual) {
  const hs = rows7.filter(r => r.h != null).map(r => r.h);
  if (hs.length < RULES.weekMinNights) return { status: 'few', n: hs.length, need: RULES.weekMinNights };
  if (usual?.status !== 'ready') return { status: 'learning', n: hs.length, have: usual?.n || 0, need: usual?.need || RULES.usualMinNights };
  const totalH = sum(hs.map(h => h - usual.h)), perNightMin = totalH / hs.length * 60;
  return { status: 'ready', n: hs.length, totalH, perNightMin, id: Math.abs(perNightMin) <= RULES.aboutUsualMin ? 'about' : perNightMin < 0 ? 'less' : 'more' };
}

/* ---------- The week in plain words ---------- */
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
/**
 * The last 7 wake days. Returns { rows, n, avg, min, max, missing, counts, reg, usual, vs, lines, headline, text }.
 * lines: plain sentences for the screen; text: the same as one block for copying. No score and no verdict word.
 */
export function weekSummary(S, { now = Date.now() } = {}) {
  const rows = nights(S, { now, days: 7 }), have = rows.filter(r => r.h != null), hs = have.map(r => r.h), need = RULES.weekMinNights;
  const missing = rows.filter(r => r.h == null && !r.today).map(r => r.day), todayOpen = rows.some(r => r.today && r.h == null);
  const counts = { recorded: have.filter(r => r.src === 'recorded').length, typed: have.filter(r => r.src === 'reported').length, corrected: have.filter(r => r.src === 'corrected').length };
  const usual = usualNight(S, { now }), reg = regularity(rows), vs = againstUsual(rows, usual), lines = [];
  const base = { rows, n: have.length, avg: null, min: null, max: null, missing, counts, reg, usual, vs };
  if (!have.length) return { ...base, headline: 'No nights yet', lines: ['No night in the last 7 days has a record. Add last night below, or connect a watch, ring or band under Me › Apple Health / Health Connect.'], text: '' };
  lines.push(`${have.length} of the last 7 nights have a record${todayOpen ? ' (last night is not in yet)' : ''}.`);
  if (have.length >= need) {
    Object.assign(base, { avg: Math.round(sum(hs) / hs.length * 100) / 100, min: Math.min(...hs), max: Math.max(...hs) });
    lines.push(`Average ${fmtDur(base.avg)} a night. Shortest ${fmtDur(base.min)}, longest ${fmtDur(base.max)}.`);
  } else lines.push(`An average needs ${need} nights; there ${have.length === 1 ? 'is' : 'are'} ${have.length} so far.`);
  if (vs.status === 'ready') lines.push(vs.id === 'about' ? `About your usual night (${fmtDur(usual.h)}, from the 4 weeks before).`
    : `${fmtDur(vs.totalH)} ${vs.id === 'less' ? 'less' : 'more'} sleep than your usual across those ${plural(vs.n, 'night')} (your usual night is ${fmtDur(usual.h)}, from the 4 weeks before).`);
  else if (vs.status === 'learning') lines.push(`Learning your usual night: ${vs.have} of ${vs.need} nights from the 4 weeks before this one.`);
  if (reg.status === 'ready') lines.push(`Bed time around ${fmtClock(reg.bedMean)}, give or take ${round5(reg.bedSd)} min; wake time around ${fmtClock(reg.wakeMean)}, give or take ${round5(reg.wakeSd)} min (${plural(reg.n, 'night')} with times). ${reg.bedLabel === reg.wakeLabel ? `${reg.label}.` : `Bed time: ${reg.bedLabel}. Wake time: ${reg.wakeLabel}.`}`);
  else lines.push(reg.status === 'few' ? `Bed and wake regularity needs ${reg.need} nights with times; there ${reg.n === 1 ? 'is' : 'are'} ${reg.n}.` : 'No bed or wake times yet. A watch or ring records them; or type them with the night.');
  if (missing.length) lines.push(`No record: ${missing.map(d => fmtDay(d)).join(', ')}. A night with no record is left out, never guessed.`);
  const src = [counts.recorded ? `${plural(counts.recorded, 'night')} from your device` : '', counts.corrected ? `${counts.corrected} corrected by you` : '', counts.typed ? `${counts.typed} typed` : ''].filter(Boolean);
  lines.push(`Where the hours came from: ${src.join(', ')}.`);
  const headline = base.avg != null ? `${fmtDur(base.avg)} a night` : plural(have.length, 'night');
  return { ...base, headline, lines, text: [`Sleep, week to ${fmtDay(rows[rows.length - 1].day, { day: 'numeric', month: 'short', year: 'numeric' })}`, ...lines].join('\n') };
}
/** The adult reference line, only when the usual night is known, under 7 hours, and the person is not under 18. */
export function adultLine(usual, age) {
  if (usual?.status !== 'ready' || usual.h >= RULES.adultH || (fin(+age) && age != null && age !== '' && +age < RULES.adultAge)) return null;
  return `Your usual night is ${fmtDur(usual.h)}. Adults are advised to sleep ${RULES.adultH} hours or more a night.`;
}
/**
 * The reference line for the person's age (25 Dec 2026, twin brief requirement 10). Adults: adultLine above, unchanged.
 * Under 18: the CDC band for their age (js/health.js sleepNeed; sources.csv 14), so a 16-year-old whose usual night is
 * 7 hours is told 8 to 10, and is never measured against the adult 7. Only when the usual night is known and under it.
 */
export function ageLine(usual, age, minor = false) {
  const need = sleepNeed(age, { minor });
  if (!need.teen) return adultLine(usual, age);
  if (usual?.status !== 'ready' || usual.h >= need.minH) return null;
  return `Your usual night is ${fmtDur(usual.h)}. At your age, ${need.text} a night is advised.`;
}
/** The hours the chart's reference line sits at: 7 for adults, the lower end of the CDC band under 18. */
export const refHours = (age, minor = false) => sleepNeed(age, { minor }).minH;
/**
 * Short sleep that has gone on: each of the last RULES.shortWeeks 7-day blocks has 4+ nights and averages under
 * RULES.shortH. Returns a single line that suggests a doctor, or null. It names no condition and works nothing out
 * about the cause.
 */
export function persistentLine(S, { now = Date.now() } = {}) {
  const today = DIN.localDay(now);
  for (let w = 0; w < RULES.shortWeeks; w++) {
    const to = DIN.addDay(today, -7 * w), hs = DIN.sleepDays(S, { now, from: DIN.addDay(to, -6), to }).map(d => d.h);
    if (hs.length < RULES.weekMinNights || sum(hs) / hs.length >= RULES.shortH) return null;
  }
  return `Your nights have averaged under ${RULES.shortH} hours for ${RULES.shortWeeks} weeks running. If that is not by choice, or you are sleepy in the day, it is worth talking to a doctor.`;
}

/* ---------- Heart readings by day ---------- */
function series(map, now, { unit, name, digits = 0 }) {
  const src = primarySource(map); if (!src) return null;
  const today = DIN.localDay(now), all = Object.entries(map).filter(([k, v]) => DAY_RE.test(k) && k <= today && fin(+v?.value));
  const mine = all.filter(([, v]) => v.source === src), others = [...new Set(all.filter(([, v]) => v.source !== src).map(([, v]) => v.sourceName || 'another device'))];
  const by = new Map(mine.map(([k, v]) => [k, +v.value])), rows = [];
  for (let i = RULES.heartDays - 1; i >= 0; i--) { const day = DIN.addDay(today, -i); rows.push({ day, value: by.get(day) ?? null }); }
  const vals = rows.filter(r => r.value != null), recent = rows.slice(-RULES.heartRecent).filter(r => r.value != null).map(r => r.value), before = rows.slice(0, -RULES.heartRecent).filter(r => r.value != null).map(r => r.value);
  const avg = a => (a.length >= RULES.heartMin ? +(sum(a) / a.length).toFixed(digits) : null), last = vals[vals.length - 1] || null;
  return { name, unit, source: mine[0]?.[1]?.sourceName || null, rows, n: vals.length, last, recentAvg: avg(recent), recentN: recent.length, beforeAvg: avg(before), beforeN: before.length, others };
}
/**
 * Resting heart rate and HRV by day for the last 28 days, each from ONE source (the one with the most readings, the
 * same rule as js/health.js), with gaps left as gaps. Camera HRV taken in the app (S.vitals) is its own line: a
 * one-minute morning reading is never mixed with a night reading from a watch.
 * Returns { rhr, hrv, camera, any }; each is null when there is nothing.
 */
export function heartTrend(S, { now = Date.now() } = {}) {
  const h = S?.health?.data || {}, rhr = series(h.daily?.resting_hr || {}, now, { unit: 'bpm', name: 'Resting heart rate' });
  // One metric from one source (js/health.js hrvSeries): the metric with the most valid readings; an empty one is skipped.
  const pick = hrvSeries(h.nightly), hrv = pick ? series(h.nightly[pick.type], now, { unit: 'ms', name: pick.name }) : null; if (hrv) hrv.type = pick.type;
  const cam = {};
  for (const v of S?.vitals || []) { if (v?.kind !== 'hrv' || !fin(+v.rmssd) || !fin(+v.at) || v.at > now + DIN.FUTURE_SLACK_MS) continue; const day = DIN.localDay(v.at); if (!cam[day] || v.at > cam[day].at) cam[day] = { value: +v.rmssd, at: v.at, source: 'camera', sourceName: 'this phone\'s camera' }; }
  const camera = series(cam, now, { unit: 'ms', name: 'Morning HRV by camera (RMSSD)' });
  return { rhr: rhr?.n ? rhr : null, hrv: hrv?.n ? hrv : null, camera: camera?.n ? camera : null, any: !!(rhr?.n || hrv?.n || camera?.n) };
}
/** One plain line per heart series: latest reading, the last 7 days against the 3 weeks before, and what is missing. */
export function heartLine(s) {
  if (!s) return '';
  const parts = [`Latest ${Math.round(s.last.value)} ${s.unit} on ${fmtDay(s.last.day)}${s.source ? `, from ${s.source}` : ''}.`];
  if (s.recentAvg != null && s.beforeAvg != null) parts.push(`Last 7 days about ${s.recentAvg} ${s.unit}; the 3 weeks before, about ${s.beforeAvg} ${s.unit}.`);
  else if (s.recentAvg != null) parts.push(`Last 7 days about ${s.recentAvg} ${s.unit}. A comparison needs ${RULES.heartMin} readings in the 3 weeks before; there ${s.beforeN === 1 ? 'is' : 'are'} ${s.beforeN}.`);
  else parts.push(`${plural(s.recentN, 'reading')} in the last 7 days; an average needs ${RULES.heartMin}.`);
  const gaps = RULES.heartDays - s.n; if (gaps) parts.push(`${plural(gaps, 'day')} of the last ${RULES.heartDays} have no reading and are left empty.`);
  if (s.others.length) parts.push(`Readings from ${s.others.join(', ')} are not mixed in.`);
  return parts.join(' ');
}
