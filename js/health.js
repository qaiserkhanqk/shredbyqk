// Apple Health (iPhone) and Google Health Connect (Android): overnight data from bands, rings and watches.
// WHOOP, Oura, Fitbit, Garmin, Apple Watch and others write into one of these two stores; the app reads the store,
// never the band directly, so any band that syncs there comes along.
//
// What comes in (agreed with QK, 2026-12-04):
//   resting heart rate (daily, as the watch or ring calculates it)  → Today, next to your own 28-day normal; may say "go lighter"
//   HRV: Apple's SDNN and Google's RMSSD, kept apart (different measures) → Today, 7-night average vs your normal; may say "go lighter"
//   sleep (hours asleep in the night's longest sleep)                → fills in hours slept if you didn't type it
//   breathing rate during sleep                                      → shown only, changes nothing
//   wrist skin temperature at night                                  → cycle page only, behind its research switch (cycleTempPackets)
//   steps                                                            → unchanged (js/activity.js, StepsPlugin)
//
// HONESTY RULES (the same as js/cycle/wearables.js)
//  • Every value is labelled vendor-derived: the watch or ring worked it out, the app did not measure it.
//  • A missing night stays missing. Nothing is interpolated.
//  • One source at a time: a person's normal is built from ONE source (e.g. their Oura), never a mix of sources.
//  • Nothing changes until 14 nights or days set the person's normal ("learning your normal" until then).
//  • Health data alone can move Today from "train as planned" to "go lighter", never to a recovery day.
//  • Only nightly and daily summaries are stored, on the phone. Nothing here is sent to the coach or the cloud.
//
// "Longest sleep that night" is the app's own rule: neither Apple Health nor Health Connect marks a main sleep. It is
// used only for hours slept and for which HRV/breathing readings belong to the night. The cycle's temperature
// contract needs the SOURCE's own night attribution; see cycleTempPackets.
import { sandboxHealth } from './ownerpreview.js';
import { WearableAdapter, METRICS, validTzOffset } from './cycle/wearables.js';

const DAY = 864e5;
export const TYPES = Object.freeze({
  resting_hr: { label: 'Resting heart rate', unit: 'bpm', min: 25, max: 150, daily: true, platforms: ['ios', 'android'] },
  hrv_sdnn: { label: 'HRV (SDNN, Apple)', unit: 'ms', min: 1, max: 300, platforms: ['ios'] },
  hrv_rmssd: { label: 'HRV (RMSSD)', unit: 'ms', min: 1, max: 300, platforms: ['android'] },
  breathing_rate: { label: 'Breathing rate during sleep', unit: 'brpm', min: 4, max: 40, platforms: ['ios', 'android'] },
  sleep: { label: 'Sleep', unit: 'min', platforms: ['ios', 'android'] },
  skin_temp: { label: 'Wrist temperature at night', unit: 'degC', min: METRICS.skin_temp.min, max: METRICS.skin_temp.max, platforms: ['ios', 'android'] },
  // 23 Dec 2026 (QK: "everything we can get from their phone"): two more readings a watch or ring writes to Apple
  // Health. Shown only: no rule, score or plan reads them. min and max are plausibility bounds for a wrist or ring
  // reading [J], not health limits. iPhone only until the Android plugin reads them.
  spo2: { label: 'Blood oxygen during sleep', unit: '%', min: 70, max: 100, show: true, platforms: ['ios'] },
  vo2max: { label: 'Cardio fitness (VO2 max estimate from your watch)', unit: 'ml/kg/min', min: 10, max: 90, daily: true, show: true, platforms: ['ios'] },
});
/** Types the Today screen reads. Wrist temperature (QK, 2026-12-10: "Yes, everyone") is read for everyone who allows it:
 *  the daily brain's illness check needs it with resting heart rate; the cycle page also uses it for women who track. */
export const TODAY_TYPES = ['resting_hr', 'hrv_sdnn', 'hrv_rmssd', 'breathing_rate', 'sleep', 'skin_temp', 'spo2', 'vo2max'];
export const PARAMS = Object.freeze({
  baselineDays: 28, minBaseline: 14,         // 14 nights or days before anything changes
  recentNights: 7, minRecent: 4,             // HRV: the last 7 nights' average, needs 4 of them
  rhrMinBpm: 5, rhrSd: 2,                    // resting HR: at least 5 bpm AND 2 SD above normal
  hrvSwc: 0.5,                               // HRV: 7-night mean of ln(HRV) below normal by more than 0.5 SD (smallest worthwhile change; Plews et al. 2012, Buchheit 2014), with 4+ of those nights below normal
  sleepGapMin: 60,                           // sleep pieces less than 60 minutes apart are one sleep
  shortSleepH: 6,                            // the existing short-sleep rule in js/load.js
  keepDays: 120,
});
const ASLEEP = ['asleep', 'core', 'deep', 'rem'];

/* ---------- Where the plugin is ---------- */
const plugin = () => sandboxHealth(globalThis.Capacitor?.isNativePlatform?.() && globalThis.Capacitor.Plugins?.Health); // no writes during an owner preview
export const canReadHealth = () => !!plugin();
export const platform = () => (canReadHealth() ? (globalThis.Capacitor.getPlatform?.() === 'android' ? 'android' : 'ios') : null);
export const storeName = (p = platform()) => (p === 'android' ? 'Health Connect' : 'Apple Health');
export const typesFor = (p, list = TODAY_TYPES) => list.filter(t => TYPES[t].platforms.includes(p));

/* ---------- Dates ---------- */
const localKey = (t, tz) => new Date(t + tz * 60e3).toISOString().slice(0, 10);
/** A sleep's label: the local date of its start minus 12 h, so a sleep starting after midnight belongs to the evening
 *  before (the same convention as js/cycle/wearables.js nightOf). The sleep that ends on the morning of D is night D−1. */
export const nightLabel = (t, tz) => localKey(t - 12 * 3600e3, tz);
const memo2 = (f, max = 8192) => { const m = new Map(); return (a, b) => { if (typeof a !== 'string' || typeof b !== 'number') return f(a, b); const k = a + '|' + b; let v = m.get(k); if (v === undefined) { if (m.size >= max) m.clear(); v = f(a, b); m.set(k, v); } return v; }; }; // 14 Dec 2026: small cache, same answers
export const addDays = memo2((key, n) => new Date(Date.parse(key + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10));
const median = v => { const s = [...v].sort((a, b) => a - b), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; };
const mean = v => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
const sd = v => { const m = mean(v); return v.length > 1 ? Math.sqrt(v.reduce((a, x) => a + (x - m) ** 2, 0) / (v.length - 1)) : 0; };
const srcId = s => (s && (s.bundleId || s.name)) || 'unknown';

/* ---------- Normalisation ---------- */
/**
 * Check raw plugin samples. Returns { samples, stats } where every kept sample has a valid type, finite value in
 * range, sane timestamps and a valid time-zone offset. Rejected samples are counted by reason, never "fixed".
 * Raw sample: { type, value, unit, start, end, tzOffsetMin, source: { name, bundleId, model, firmware }, stage?, sessionId? }
 */
export function normaliseHealth(raw, { now = Date.now() } = {}) {
  const stats = { received: raw?.length || 0, kept: 0, rejected: {} }, out = [], seen = new Set();
  const no = why => { stats.rejected[why] = (stats.rejected[why] || 0) + 1; };
  for (const s of raw || []) {
    try {
      const T = TYPES[s?.type]; if (!T) { no('unknown_type'); continue; }
      if (!Number.isFinite(s.start) || !Number.isFinite(s.end) || s.end < s.start || s.start < Date.UTC(2015, 0, 1) || s.end > now + 5 * 60e3) { no('bad_timestamp'); continue; }
      if (!validTzOffset(s.tzOffsetMin)) { no('tz_invalid'); continue; }
      const key = `${s.type}|${srcId(s.source)}|${s.start}|${s.end}|${s.stage ?? ''}`, dup = () => { if (seen.has(key)) { no('duplicate'); return true; } seen.add(key); return false; };
      if (s.type === 'sleep') {
        if (!['inBed', 'awake', ...ASLEEP].includes(s.stage)) { no('unknown_stage'); continue; }
        if (s.end - s.start > 24 * 3600e3) { no('bad_duration'); continue; }
        if (dup()) continue;
        out.push({ type: 'sleep', stage: s.stage, start: s.start, end: s.end, tzOffsetMin: s.tzOffsetMin, source: srcId(s.source), sourceName: s.source?.name || 'Unknown', sessionId: s.sessionId ?? null });
        continue;
      }
      let v = Number(s.value), unit = s.unit;
      if (s.type === 'skin_temp' && unit === 'degF') { v = (v - 32) * 5 / 9; unit = 'degC'; }
      if (s.type === 'skin_temp' && s.tempKind === 'deviation') { no('deviation_only'); continue; } // a change from a baseline the app can't see: not comparable with absolute values
      if (!Number.isFinite(v)) { no('invalid'); continue; }
      if (unit !== T.unit) { no('unit_unknown'); continue; }
      if (v < T.min || v > T.max) { no('out_of_range'); continue; }
      if (dup()) continue; // only an already-kept reading makes a duplicate
      out.push({ type: s.type, value: +v.toFixed(3), start: s.start, end: s.end, tzOffsetMin: s.tzOffsetMin, source: srcId(s.source), sourceName: s.source?.name || 'Unknown',
        model: s.source?.model ?? null, firmware: s.source?.firmware ?? null });
    } catch { no('malformed'); }
  }
  stats.kept = out.length;
  return { samples: out, stats };
}

/* ---------- Sleep ---------- */
/** Group asleep pieces into sleeps, per source. Health Connect gives session IDs; Apple Health gives pieces, which
 *  are joined when less than PARAMS.sleepGapMin apart. Asleep minutes are a union (overlaps counted once), less any awake time the same source recorded. */
export function sleepSessions(samples, params = PARAMS) {
  // Total time covered, overlaps once. Awake time the same source recorded inside a sleep is taken off it, so a second,
  // coarser copy of the night never fills in the time the person was up (audit M09).
  const merged = ps => { const out = []; for (const p of [...ps].sort((a, b) => a.start - b.start)) { const l = out.at(-1); if (l && p.start <= l[1]) l[1] = Math.max(l[1], p.end); else out.push([p.start, p.end]); } return out; };
  const span = ps => merged(ps).reduce((a, [x, y]) => a + y - x, 0);
  const awake = samples.filter(x => x.type === 'sleep' && x.stage === 'awake');
  const awakeIn = s => { const up = merged(awake.filter(w => w.source === s.source && w.end > s.start && w.start < s.end)); return merged(s.pieces).reduce((a, [x, y]) => a + up.reduce((b, [u, v]) => b + Math.max(0, Math.min(y, v) - Math.max(x, u)), 0), 0); };
  const bySrc = new Map();
  for (const s of samples.filter(x => x.type === 'sleep' && ASLEEP.includes(x.stage))) { if (!bySrc.has(s.source)) bySrc.set(s.source, []); bySrc.get(s.source).push(s); }
  const out = [];
  for (const [source, ps] of bySrc) {
    ps.sort((a, b) => a.start - b.start);
    let cur = null;
    for (const p of ps) {
      // Audit M09 (26 Dec 2026): two sessions of one source that overlap are the same sleep recorded twice, not two sleeps.
      const join = cur && (p.start < cur.end || (p.sessionId != null && cur.sessionId != null ? cur.ids.has(p.sessionId) : p.start - cur.end <= params.sleepGapMin * 60e3));
      if (!join) { cur = { ids: new Set(), source, sourceName: p.sourceName, sessionId: p.sessionId, start: p.start, end: p.end, tzOffsetMin: p.tzOffsetMin, pieces: [] }; out.push(cur); }
      if (p.sessionId != null) cur.ids.add(p.sessionId);
      cur.end = Math.max(cur.end, p.end); cur.pieces.push(p);
    }
  }
  for (const s of out) {
    const total = span(s.pieces) - awakeIn(s);
    s.asleepMin = Math.round(total / 60e3); s.night = nightLabel(s.start, s.tzOffsetMin);
    const st = stageMinutes(s, merged, awake); if (st) s.stages = st;
    delete s.pieces; delete s.ids;
  }
  return out;
}
/**
 * 27 Dec 2026 (best-app gaps): minutes of deep, REM and light sleep as the device recorded them, for show only. Nothing in
 * the app decides anything from these, and asleepMin above is worked out exactly as before. Left out (null) when the device
 * gave no stages, or when they do not add up to the hours in use (within 10%, [J]), so a half-staged night is never shown.
 */
function stageMinutes(s, merged, awake) {
  const up = merged(awake.filter(w => w.source === s.source && w.end > s.start && w.start < s.end));
  const mins = k => merged(s.pieces.filter(p => p.stage === k)).reduce((a, [x, y]) => a + (y - x) - up.reduce((b, [u, v]) => b + Math.max(0, Math.min(y, v) - Math.max(x, u)), 0), 0) / 60e3;
  const deep = Math.round(mins('deep')), rem = Math.round(mins('rem')), light = Math.round(mins('core'));
  if (!(deep + rem > 0) || !(s.asleepMin > 0) || Math.abs(deep + rem + light - s.asleepMin) > s.asleepMin * 0.1) return null;
  return { deep, rem, light };
}
/** One sleep per night: the longest, from the source with the most asleep time that night (sources are never added up). */
export function mainSleeps(sessions) {
  const by = new Map();
  for (const s of sessions) { const c = by.get(s.night); if (!c || s.asleepMin > c.asleepMin) by.set(s.night, s); }
  return [...by.values()].sort((a, b) => a.night.localeCompare(b.night));
}

/* ---------- Summaries ---------- */
/**
 * Nightly and daily summaries from checked samples. Stored shape (all on the phone):
 *   { nights: { [night]: { asleepMin, start, end, source, sourceName, tz? (minutes east of UTC) } },
 *     daily: { resting_hr: { [day]: { value, source, sourceName, n } } },
 *     nightly: { hrv_sdnn|hrv_rmssd|breathing_rate: { [night]: { value, source, sourceName, n } } } }
 * Overnight readings count for a night only when they fall inside that night's main sleep.
 */
/** Minutes asleep for a night: the main sleep plus split-sleep blocks of 90+ minutes (naps are not added). The one
 *  definition every reader uses (13 Dec 2026 review R4: 5 h + 2.5 h read as 7.5 h on Today but 5 h in Health and patterns). */
export const nightSleepMin = n => (+n?.asleepMin || 0) + (+n?.splitMin || 0);
export function summariseHealth(samples) {
  const main = mainSleeps(sleepSessions(samples));
  const res = { nights: {}, daily: { resting_hr: {}, vo2max: {} }, nightly: { hrv_sdnn: {}, hrv_rmssd: {}, breathing_rate: {}, skin_temp: {}, spo2: {} } };
  // Split sleep and naps (brief area 12): other sleeps from the same source on the same night. A block of 90+ minutes
  // is split sleep and counts towards the night; a shorter one is a nap, shown but not added (it does not replace
  // night sleep). Normal nights keep the old shape.
  const all = sleepSessions(samples);
  for (const s of main) {
    const n = res.nights[s.night] = { asleepMin: s.asleepMin, start: s.start, end: s.end, source: s.source, sourceName: s.sourceName };
    if (Number.isFinite(s.tzOffsetMin)) n.tz = s.tzOffsetMin; // 17 Dec 2026: the zone it was recorded in, so the wake date survives travel (js/daily-inputs.js)
    const others = all.filter(o => o !== s && o.night === s.night && o.source === s.source && o.asleepMin > 0 && !(o.start === s.start && o.end === s.end));
    const split = others.filter(o => o.asleepMin >= 90).reduce((a, o) => a + o.asleepMin, 0), nap = others.filter(o => o.asleepMin < 90).reduce((a, o) => a + o.asleepMin, 0);
    if (split) n.splitMin = split; if (nap) n.napMin = nap;
    if (s.stages) n.stages = s.stages; // the main sleep only; shown on the Sleep screen, used by no rule
  }
  const group = (list, keyOf) => {
    const m = new Map();
    for (const x of list) { const k = keyOf(x); if (!k) continue; const id = `${k}|${x.source}`; if (!m.has(id)) m.set(id, { k, xs: [] }); m.get(id).xs.push(x); }
    return [...m.values()];
  };
  const pick = (target, groups) => { // per key, keep the source with the most readings; never mix sources in one value
    for (const { k, xs } of groups) { const c = target[k]; if (!c || xs.length > c.n) target[k] = { value: +median(xs.map(x => x.value)).toFixed(1), source: xs[0].source, sourceName: xs[0].sourceName, n: xs.length }; }
  };
  pick(res.daily.resting_hr, group(samples.filter(x => x.type === 'resting_hr'), x => localKey(x.start, x.tzOffsetMin)));
  pick(res.daily.vo2max, group(samples.filter(x => x.type === 'vo2max'), x => localKey(x.start, x.tzOffsetMin)));
  for (const t of ['hrv_sdnn', 'hrv_rmssd', 'breathing_rate', 'spo2'])
    pick(res.nightly[t], group(samples.filter(x => x.type === t), x => main.find(s => x.start >= s.start && x.start <= s.end)?.night || null));
  // Wrist temperature at night: the watch writes one value per sleep. It goes to
  // the sleep it falls in, else to the evening before (same as js/hormones.js), so the daily brain's illness rule
  // (temperature up AND resting heart rate up) can compare it with this person's own normal.
  pick(res.nightly.skin_temp, group(samples.filter(x => x.type === 'skin_temp'), x => main.find(s => x.start >= s.start && x.start <= s.end)?.night || localKey(x.start - 12 * 3600e3, x.tzOffsetMin)));
  return res;
}
/** Merge fresh summaries into stored ones. A night or day seen again is replaced by the newer read (Health can
 *  backfill late syncs); nothing older than keepDays is kept. */
export function mergeHealth(stored = {}, fresh, { today, params = PARAMS } = {}) {
  const cut = today ? addDays(today, -params.keepDays) : '';
  const keep = o => Object.fromEntries(Object.entries(o || {}).filter(([k]) => k >= cut));
  // The same sleep read again under another night label (the phone's time zone changed between reads, 23 Dec 2026,
  // acceptance journey 15): it stays where it was first stored, in the zone it was recorded in, and the re-read copy
  // is not kept, so one sleep is never held twice or moved to a day that has not happened.
  const same = (a, b) => a && b && a.start === b.start && a.end === b.end && (a.source || null) === (b.source || null);
  const had = Object.entries(stored.nights || {});
  const newer = Object.fromEntries(Object.entries(fresh.nights || {}).filter(([k, n]) => !had.some(([sk, sn]) => sk !== k && same(n, sn) && !(k in (stored.nights || {})))));
  return {
    nights: keep({ ...stored.nights, ...newer }),
    daily: Object.fromEntries(['resting_hr', 'vo2max'].map(t => [t, keep({ ...stored.daily?.[t], ...fresh.daily?.[t] })])),
    nightly: Object.fromEntries(['hrv_sdnn', 'hrv_rmssd', 'breathing_rate', 'skin_temp', 'spo2'].map(t => [t, keep({ ...stored.nightly?.[t], ...fresh.nightly?.[t] })])),
  };
}

/* ---------- Your own normal ---------- */
/** The source with the most entries in a series: a person's normal comes from one source only. */
export function primarySource(series) {
  const n = {}; for (const v of Object.values(series || {})) n[v.source] = (n[v.source] || 0) + 1;
  return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}
/* ---------- Clock times, one HRV series, sleep by age: shared (25 Dec 2026, twin brief requirements 10 and 15) ---------- */
/** Minutes after local midnight of a timestamp, in the zone it was recorded in when known (tzMin east of UTC). */
export const clockMin = (t, tzMin) => { if (Number.isFinite(tzMin)) { const d = new Date(t + tzMin * 60e3); return d.getUTCHours() * 60 + d.getUTCMinutes(); } const d = new Date(t); return d.getHours() * 60 + d.getMinutes(); };
/**
 * THE clock-spread calculation. Clock times sit on a circle: 23:55 and 00:05 are ten minutes apart, not 1,430. The
 * mean is the circular mean, and the spread is the sample standard deviation of each time's shortest way round to it.
 * js/sleep-core.js (bed and wake regularity), js/brain-report.js (the month's wake-time spread) and
 * js/brain-signals.js (the 14-night wake spread) all call this one function. Before 25 Dec 2026 the report and the
 * signals used a straight-line SD and reported about 764 minutes for eight wake times within ten minutes of midnight.
 * @returns {{ sd: number, mean: number, n: number } | null}  null under 2 values
 */
export function clockSpread(mins) {
  const v = (mins || []).filter(Number.isFinite); if (v.length < 2) return null;
  const add = a => a.reduce((x, y) => x + y, 0), k = 2 * Math.PI / 1440, m = Math.atan2(add(v.map(x => Math.sin(x * k))), add(v.map(x => Math.cos(x * k)))) / k;
  const dev = v.map(x => { let d = (x - m) % 1440; if (d > 720) d -= 1440; if (d < -720) d += 1440; return d; });
  return { sd: Math.sqrt(add(dev.map(d => d * d)) / (v.length - 1)), mean: ((m % 1440) + 1440) % 1440, n: v.length };
}
export const HRV_NAMES = Object.freeze({ hrv_sdnn: 'HRV (SDNN)', hrv_rmssd: 'HRV (RMSSD)' });
/**
 * ONE HRV series: one metric from one source, never a blend. SDNN and RMSSD are different measurements, and a pulse
 * reading at the wrist or by camera is not interchangeable with one from a chest strap (pulse rate variability against
 * ECG HRV: Sensors 2026, 26(16):5192, sources.csv 15). The metric with the most valid readings is used, then the source
 * with the most readings of that metric. An empty or missing metric is skipped: before 25 Dec 2026 an empty SDNN object
 * hid eight valid RMSSD nights in the month report. keep(dayKey) narrows the period.
 * @returns {{ type, name, source, sourceName, rows: [day, value][], others: string[] } | null}
 */
export function hrvSeries(nightly, keep = () => true) {
  const valid = t => Object.entries(nightly?.[t] || {}).filter(([k, v]) => keep(k) && v && Number.isFinite(+v.value) && +v.value > 0);
  const best = ['hrv_sdnn', 'hrv_rmssd'].map(t => [t, valid(t)]).filter(([, e]) => e.length).sort((a, b) => b[1].length - a[1].length)[0];
  if (!best) return null;
  const [type, all] = best, source = primarySource(Object.fromEntries(all)), mine = all.filter(([, v]) => v.source === source).sort(([a], [b]) => a.localeCompare(b));
  return { type, name: HRV_NAMES[type], source, sourceName: mine[0]?.[1]?.sourceName || null, rows: mine.map(([k, v]) => [k, +v.value]),
    others: [...new Set(all.filter(([, v]) => v.source !== source).map(([, v]) => v.sourceName || 'another device'))] };
}
/**
 * Recommended sleep by age, from the CDC table (Recommended sleep duration by age, 2024; sources.csv 14):
 * 6 to 12 years 9 to 12 hours, 13 to 17 years 8 to 10 hours, 18 to 60 years 7 or more, 61 to 64 years 7 to 9,
 * 65 and over 7 to 8. An under-18 whose exact age is unknown gets the teen band (8 to 10), the lowest minimum of the
 * two child bands [J]. For adults the app keeps its one existing line, 7 or more (Watson 2015), and its existing
 * "over 9.5 hours" mark [J]; the older-adult upper limits are not applied here.
 * @returns {{ minH, maxH: number|null, text, teen: boolean, source }}
 */
export function sleepNeed(age, { minor = false } = {}) {
  const a = Number.isFinite(+age) && age != null && age !== '' && +age > 0 ? +age : null, CDC = 'CDC, recommended sleep duration by age (2024)';
  if (a != null && a < 13) return { minH: 9, maxH: 12, text: '9 to 12 hours', teen: true, source: CDC };
  if ((a != null && a < 18) || (a == null && minor)) return { minH: 8, maxH: 10, text: '8 to 10 hours', teen: true, source: CDC };
  return { minH: 7, maxH: null, text: '7 hours or more', teen: false, source: 'Watson and others 2015, American Academy of Sleep Medicine and Sleep Research Society (Sleep 38:843)' };
}
/** Entries of one source in [from, to] (keys inclusive), oldest first. */
const inRange = (series, source, from, to) => Object.entries(series || {}).filter(([k, v]) => v.source === source && k >= from && k <= to).sort(([a], [b]) => a.localeCompare(b));

/**
 * What Today shows from Health, and whether it may make the day lighter. `today` is the local date (YYYY-MM-DD).
 * Returns { any, learning, rhr, hrv, sleep, breathing, lighter, reasons, lines }.
 *   any       – there is any Health data at all
 *   lighter   – resting HR or HRV is clearly off the person's normal (may move Today to "go lighter", never further)
 *   reasons   – plain-words reasons for a lighter day; lines – plain-words lines for the card
 */
export function healthSignals(h, today, params = PARAMS) {
  const res = { any: false, learning: [], rhr: null, hrv: null, sleep: null, breathing: null, lighter: false, reasons: [], lines: [] };
  if (!h) return res;
  const lastNight = addDays(today, -1);
  // Sleep: last night's main sleep plus split-sleep blocks (naps not added).
  const n = h.nights?.[lastNight];
  // A lone block under 90 minutes is a nap by this file's own rule (see summariseHealth), not a night: before a night
  // shift it must not read as "Sleep last night" or prompt a lighter session (23 Dec 2026, acceptance journey 15).
  if (n && nightSleepMin(n) < 90) res.lines.push(`A short sleep of ${fmtH(nightSleepMin(n))} is recorded (from ${n.sourceName}); no main sleep yet.`);
  else if (n) { const m = nightSleepMin(n); res.sleep = { hours: +(m / 60).toFixed(1), source: n.sourceName }; res.lines.push(`Sleep last night: ${fmtH(m)} (from ${n.sourceName}).`); }
  // Resting heart rate: today's value, or yesterday's (watches often finish today's later in the day).
  const rs = h.daily?.resting_hr, rsrc = primarySource(rs);
  // A reading from another device than the one the normal was learned from is never compared with it (ledger 14,
  // 12 Dec 2026): a new watch, ring or a forwarded copy says so instead of showing a change.
  const other = (series, src, label) => { const d = [today, lastNight].find(k => series?.[k] && series[k].source !== src); if (d && src) res.learning.push(`${label} from ${series[d].sourceName || 'a new device'} (not compared with ${Object.values(series).find(x => x.source === src)?.sourceName || 'your usual device'} until it has its own normal)`); };
  other(rs, rsrc, 'resting heart rate');
  if (rsrc) {
    const day = [today, lastNight].find(d => rs[d]?.source === rsrc);
    if (day) {
      const v = rs[day].value, base = inRange(rs, rsrc, addDays(day, -params.baselineDays), addDays(day, -1)).map(([, x]) => x.value);
      res.rhr = { value: v, day, source: rs[day].sourceName, n: base.length };
      if (base.length < params.minBaseline) res.learning.push(`resting heart rate (${base.length} of ${params.minBaseline} days)`);
      else {
        const m = mean(base), s = sd(base), diff = v - m;
        Object.assign(res.rhr, { normal: Math.round(m), diff: Math.round(diff), sd: +s.toFixed(1) });
        res.rhr.high = diff >= params.rhrMinBpm && diff >= params.rhrSd * s;
        res.lines.push(`Resting heart rate ${Math.round(v)} bpm; your normal is about ${Math.round(m)}.`);
        if (res.rhr.high) res.reasons.push(`Resting heart rate is ${Math.round(diff)} bpm above your usual (${Math.round(v)} vs about ${Math.round(m)}, from ${rs[day].sourceName}). That often means your body is still recovering, fighting something off, or short on sleep.`);
      }
    }
  }
  // HRV: Apple's SDNN or Google's RMSSD, whichever this person has; the two are never compared with each other.
  const ht = ['hrv_sdnn', 'hrv_rmssd'].map(t => [t, h.nightly?.[t]]).filter(([, s]) => s && Object.keys(s).length).sort((a, b) => Object.keys(b[1]).length - Object.keys(a[1]).length)[0];
  if (ht) {
    const [type, series] = ht, hsrc = primarySource(series);
    other(series, hsrc, type === 'hrv_sdnn' ? 'HRV (SDNN)' : 'HRV (RMSSD)');
    const recent = inRange(series, hsrc, addDays(today, -params.recentNights), lastNight).map(([, x]) => x.value);
    const base = inRange(series, hsrc, addDays(today, -params.recentNights - params.baselineDays), addDays(today, -params.recentNights - 1)).map(([, x]) => x.value);
    const name = type === 'hrv_sdnn' ? 'HRV (SDNN)' : 'HRV (RMSSD)', srcName = Object.values(series).find(x => x.source === hsrc)?.sourceName;
    if (recent.length) res.hrv = { type, recent: Math.round(Math.exp(mean(recent.map(Math.log)))), nRecent: recent.length, n: base.length, source: srcName };
    if (base.length < params.minBaseline) res.learning.push(`HRV (${base.length} of ${params.minBaseline} nights)`);
    else if (recent.length >= params.minRecent) {
      const lb = base.map(Math.log), lr = recent.map(Math.log), m = mean(lb), s = sd(lb), gap = mean(lr) - m;
      Object.assign(res.hrv, { normal: Math.round(Math.exp(m)) });
      // Also at least minRecent of the recent nights below normal, so one very low night can't tip the average on its own.
      res.hrv.low = gap < -params.hrvSwc * s && s > 0 && lr.filter(x => x < m).length >= params.minRecent;
      res.lines.push(`${name} this week ${res.hrv.recent} ms; your normal is about ${res.hrv.normal} ms.`);
      if (res.hrv.low) res.reasons.push(`Your HRV this week (${res.hrv.recent} ms) is below your normal (about ${res.hrv.normal} ms, from ${srcName}). Lower HRV over several nights is a sign your body is under more stress than usual.`);
    }
  }
  // Breathing rate: shown only.
  const b = h.nightly?.breathing_rate?.[lastNight];
  if (b) { res.breathing = { value: b.value, source: b.sourceName }; res.lines.push(`Breathing rate during sleep: ${b.value} breaths a minute.`); }
  res.any = !!(res.sleep || res.rhr || res.hrv || res.breathing);
  res.lighter = !!(res.rhr?.high || res.hrv?.low);
  if (res.learning.length) res.lines.push(`Learning your normal: ${res.learning.join(', ')}. Nothing changes until then.`);
  return res;
}
const fmtH = min => `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min`;

/* ---------- Connected Health (ledger 14) ---------- */
/** Per type: the newest reading on this phone, its date and which app or device it came from; null when there is none. */
export function lastReadings(h = {}) {
  const out = {}, pick = (type, series) => { const k = Object.keys(series || {}).sort().pop(); if (k) out[type] = { day: k, source: series[k].sourceName || series[k].source || null, sources: [...new Set(Object.values(series).map(x => x.sourceName || x.source).filter(Boolean))] }; };
  const nights = h.nights || {}, k = Object.keys(nights).sort().pop();
  if (k) out.sleep = { day: k, source: nights[k].sourceName || null, sources: [...new Set(Object.values(nights).map(x => x.sourceName).filter(Boolean))] };
  pick('resting_hr', h.daily?.resting_hr); pick('vo2max', h.daily?.vo2max);
  for (const t of ['hrv_sdnn', 'hrv_rmssd', 'breathing_rate', 'skin_temp', 'spo2']) pick(t, h.nightly?.[t]);
  for (const t of ['spo2', 'vo2max']) if (out[t]) { const series = TYPES[t].daily ? h.daily?.[t] : h.nightly?.[t]; out[t].value = series?.[out[t].day]?.value ?? null; } // shown-only readings carry their value
  return out;
}

/* ---------- Settings status ---------- */
/**
 * Per type: 'connected' (data in the last 14 days) | 'nodata' (asked or allowed, but nothing came in) |
 * 'off' (not asked yet / not allowed) | 'web' (a website can't read Health).
 * On iPhone, Apple never tells an app whether reading was refused, so 'nodata' can also mean "not allowed".
 */
export function typeStatus(type, { p = platform(), asked = {}, granted = null, health = {}, today }) {
  if (!p) return 'web';
  const from = addDays(today, -14);
  const has = type === 'sleep' ? Object.keys(health.nights || {}).some(k => k >= from)
    : TYPES[type]?.daily ? Object.keys(health.daily?.[type] || {}).some(k => k >= from)
      : Object.keys(health.nightly?.[type] || {}).some(k => k >= from);
  if (has) return 'connected';
  const allowed = p === 'android' ? !!granted?.includes(type) : !!asked[type];
  return allowed ? 'nodata' : 'off';
}
export const STATUS_LABEL = { connected: 'Connected', nodata: 'No data', off: 'Not connected', web: 'In the phone app' };
export function statusHelp(type, status, p = platform()) {
  if (status === 'nodata') return p === 'android' ? 'Allowed, but nothing came in for 14 days. Check your band\'s app is sharing this with Health Connect.'
    : 'Nothing came in for 14 days. Either your band doesn\'t write this to Apple Health, or reading it is turned off: Settings → Health → Data Access & Devices → this app.';
  if (status === 'web') return 'A website can\'t read Apple Health or Health Connect. This works in the iPhone and Android app.';
  return '';
}

/* ---------- Reading from the phone ---------- */
/** Ask for the given types. iPhone: Apple's own sheet, one switch per type (the answer is never told to the app).
 *  Android: Health Connect's own screen; returns the types allowed. */
export async function askHealth(types, P = plugin()) {
  if (!P) return { ok: false, status: 'web' };
  try { const r = await P.requestAuthorization({ types }); return { ok: true, granted: r?.granted ?? null }; }
  catch (e) { return { ok: false, status: /unavailable/i.test(String(e?.message || e)) ? 'unavailable' : 'error' }; }
}
/** Read the last `days` and merge into the stored summaries. Returns { health, stats, status }. */
export async function syncHealth(stored, { days = 45, types, today, now = Date.now(), P = plugin() } = {}) {
  if (!P) return { health: stored, status: 'web' };
  const from = addDays(today, -days);
  let r;
  try { r = await P.read({ from, to: today, types }); }
  catch (e) { return { health: stored, status: /unavailable/i.test(String(e?.message || e)) ? 'unavailable' : /permission/i.test(String(e?.message || e)) ? 'permission' : 'error' }; }
  const { samples, stats } = normaliseHealth(r?.samples || [], { now });
  return { health: mergeHealth(stored, summariseHealth(samples), { today }), stats, status: 'ok' };
}

/* ---------- Cycle page: skin temperature (research flag only) ---------- */
/**
 * Nightly wrist temperature from Health, in the cycle module's own summary shape (js/cycle/wearables.js
 * summariseNights), ready for mergeNights. Apple Health (Apple Watch's "sleeping wrist temperature") and Health
 * Connect (Oura, Fitbit and others) store ONE value per night that the watch or ring worked out for that night's
 * sleep: the source attributes it to its own sleep, which is what the overnight contract asks for. It is
 * vendor-derived; the cycle module's sample-count and coverage rules don't apply to a value the source already
 * summarised, so coverage is taken from the reading's own span (at least NIGHT_PARAMS.minCoverageMin, 180 minutes).
 * The adapter stays verified = false: the per-device checks in docs/wearable-sdk-requirements.md have not been done.
 */
export function cycleTempNights(samples, { minCoverageMin = 180 } = {}) {
  const out = [];
  for (const s of samples.filter(x => x.type === 'skin_temp')) {
    const coverageMin = Math.round((s.end - s.start) / 60e3), night = nightLabel(s.start, s.tzOffsetMin), ok = coverageMin >= minCoverageMin;
    out.push({ night, sleepSessionId: `health:${s.source}:${s.start}`, deviceId: s.source, model: s.model || s.sourceName, firmware: s.firmware || 'unknown', metric: 'skin_temp', unit: 'degC',
      kind: 'vendor_derived', status: ok ? 'ok' : 'insufficient_wear', value: ok ? s.value : null, samples: 1, rejected: 0, rejectedBy: {}, coverageMin,
      firstAt: s.start, lastAt: s.end, tzOffsetMin: s.tzOffsetMin, flags: ['vendor_nightly'] });
  }
  // A second reading for the same night and source keeps the longer one (a corrected resend), so a night is counted once.
  const by = new Map(); for (const n of out) { const k = `${n.night}|${n.deviceId}`, c = by.get(k); if (!c || n.coverageMin > c.coverageMin) by.set(k, n); }
  return [...by.values()].sort((a, b) => a.night.localeCompare(b.night));
}

/** The adapter, following the contract in js/cycle/wearables.js. fetchPackets gives the cycle module's packet shape
 *  for skin temperature; the Today screen uses syncHealth instead. */
export class HealthAdapter extends WearableAdapter {
  constructor(P = plugin(), p = platform()) { super(); this.P = P; this.p = p; this.connected = false; }
  get id() { return 'health'; }
  get displayName() { return `${storeName(this.p)} (from your band, ring or watch)`; }
  get verified() { return false; }
  get status() { return `Reads what your band, ring or watch writes to ${storeName(this.p)}. Values are worked out by the device (vendor-derived). Not checked against a reference device.`; }
  capabilities() { return { skinTemp: 'vendor_derived', heartRate: 'vendor_derived', hrv: 'vendor_derived', breathing: 'vendor_derived' }; }
  async connect() {
    if (!this.P) throw new Error('NOT_AVAILABLE');
    const r = await askHealth(['skin_temp'], this.P); if (!r.ok) throw new Error(r.status === 'unavailable' ? 'NOT_AVAILABLE' : 'NOT_CONNECTED');
    this.connected = true; return { deviceId: 'health', model: storeName(this.p), firmware: 'n/a' };
  }
  async disconnect() { this.connected = false; }
  /** Raw checked skin-temperature samples for [from, to] (local dates). */
  async fetchSamples({ from, to, now = Date.now() }) {
    if (!this.connected) throw new Error('NOT_CONNECTED');
    const r = await this.P.read({ from, to, types: ['skin_temp'] });
    return normaliseHealth(r?.samples || [], { now }).samples;
  }
  async fetchPackets({ from, to }) {
    return (await this.fetchSamples({ from, to })).map(s => ({ deviceId: s.source, model: s.model || s.sourceName, firmware: s.firmware || 'unknown', metric: 'skin_temp', value: s.value, unit: 'degC',
      tStart: s.start, tEnd: s.end, tzOffsetMin: s.tzOffsetMin, kind: 'vendor_derived', sleepSessionId: `health:${s.source}:${s.start}`, sleepMain: true }));
  }
}

/* ---------- Workout calories (2026-12-04) ---------- */
/** Read only on iPhone for now: active calories and heart rate around one workout (see js/burn.js). */
export const WORKOUT_TYPES = ['active_kcal', 'heart_rate'];
/** Raw samples for [from, to] (ms), flattened for js/burn.js: { type, start, end, value, model, sourceName }. */
export async function readWorkout(from, to, P = plugin()) {
  if (!P || platform() !== 'ios') return [];
  const day = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  try {
    const r = await P.read({ from: day(from), to: day(to), types: WORKOUT_TYPES });
    return (r?.samples || []).filter(s => Number.isFinite(s.value) && s.end >= from - 60e3 && s.start <= to + 60e3)
      .map(s => ({ type: s.type, start: s.start, end: s.end, value: s.value, model: s.source?.model || null, sourceName: s.source?.name || null }));
  } catch { return []; }
}

/** Ask to save workouts (and their active calories) to Apple Health. */
export async function askSaveWorkouts(P = plugin()) {
  if (!P || platform() !== 'ios') return { ok: false };
  try { await P.requestAuthorization({ types: [...WORKOUT_TYPES, ...OUTSIDE_TYPES], write: ['workout', 'active_kcal'] }); return { ok: true }; } catch { return { ok: false }; }
}

/* ---------- Outside workouts (2026-12-05): what other apps and watches saved (js/outside.js) ---------- */
/** Read permission for other apps' workouts; asked in the same Apple sheet as workout calories. */
export const OUTSIDE_TYPES = ['workout'];
/** Raw workouts of the last `days` days (iPhone only), or null if the read failed. Web and Android: []. */
export async function readOutsideWorkouts(days = 14, P = plugin()) {
  if (!P || platform() !== 'ios' || !P.readWorkouts) return [];
  try { const r = await P.readWorkouts({ days }); return Array.isArray(r?.workouts) ? r.workouts : []; } catch { return null; }
}
/** Save one finished workout. Returns true when Health took it. */
export async function saveWorkoutToHealth({ start, end, kcal, activeKcal }, P = plugin()) {
  if (!P || platform() !== 'ios' || !P.saveWorkout) return false;
  try { const r = await P.saveWorkout({ start, end, kcal: kcal || 0, activeKcal: activeKcal || 0 }); return !!r?.saved; } catch { return false; }
}

/* ---------- Brisk walking plan: step samples (js/walking.js) ---------- */
/**
 * Raw step samples for the brisk-minute count, iPhone only (Apple Health "steps" through the same Health plugin).
 * Each sample: { start, end, value (steps), tzOffsetMin, source, mine }. Samples this app saved itself are dropped.
 * Returns { status: 'ok' | 'web' | 'unavailable' | 'error', samples }. Nothing is stored here.
 */
export async function readStepSamples(from, to, P = plugin()) {
  if (!P) return { status: 'web', samples: [] };
  try {
    const r = await P.read({ from, to, types: ['steps'] });
    return { status: 'ok', samples: (r?.samples || []).filter(s => s.type === 'steps' && !s.mine && s.value > 0 && s.value < 20000) };
  } catch (e) { return { status: /unavailable/i.test(String(e?.message || e)) ? 'unavailable' : 'error', samples: [] }; }
}
