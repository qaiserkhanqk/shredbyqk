// Daily brain, step 1: every signal the app has about this person today, in one object.
// Each signal: { key, area, label, value, unit, baseline: { mean, sd, n } | null, dev, pct, z, at, source, say }.
//   baseline  the person's OWN rolling 28-day normal (only where a normal makes sense, and only once enough days exist)
//   dev/pct/z how far today is from that normal (absolute, per cent, in standard deviations)
//   at        freshness: the local date (YYYY-MM-DD) the value belongs to
//   say       a short plain line with the real numbers, used in every "why" ("HRV 18% below your normal")
// Missing data → the signal is simply absent. Nothing is guessed or filled in.
// Areas: recovery, load, nutrition, training, mind, habits, skin, hair, bloods, cycle.
// Bloods and cycle come through an adapter (getBloodsSignals / getCycleSignals, built on branch claude/fx-bloodsplan);
// until those exist the adapter returns empty and those rules simply never fire.
// Pure apart from reading the adapters; tests/daybrain.test.mjs. Rules: js/brain-rules.js. Decision: js/brain-today.js.
import { illOn } from './brain-checkin.js';
import { eatenEntries } from './fooddays.js'; // the one list of food eaten (26 Dec 2026, audit J11)
import { loadSpike, dayKey } from './load.js';
import { spikeOf } from './loadone.js';
import { addDays, nightSleepMin, clockMin, clockSpread } from './health.js';
import { isSleepCorrection, sleepByWakeDay } from './daily-inputs.js'; // 20 Dec 2026: the one sleep correction rule (QK decision D)
import { isEstimate, measured } from './readyone.js';
import { targets, maintenance } from './nutrition.js';
import * as N from './nutrition.js';
import { gather as beautyInputs } from './beauty/focus.js'; // the Skin page's own reading of the food log (31 Dec 2026)
import { on as calorieFree } from './nocal.js';
import { healthFlagsOf } from './health-profile.js';
import { foodFlags } from './nutrition-conditions.js';
import { e1rm } from './bests.js';
import { RULES } from './bloods-rules.js';
import { brainSignal } from './trainload.js';
import { lifeStage } from './lifestage.js';
import { trainPhase } from './phase-now.js'; // the diet phase, as training reads it (26 Dec 2026)
import { sustainedLow, SUSTAINED } from './mood.js'; // the one sustained-low-mood rule (23 Dec 2026)

const DAY = 864e5;
export const BASE_DAYS = 28;
export const MIN_BASE = Object.freeze({ health: 14, checkin: 7 });

/* ---------- Adapter: bloods and cycle (the other branch) ---------- */
let providers = {};
/** The integrator wires the real functions here: setProviders({ getBloodsSignals, getCycleSignals }). */
export function setProviders(p = {}) { providers = { ...providers, ...p }; }
const fnOf = name => providers[name] || (typeof globalThis[name] === 'function' ? globalThis[name] : null);
/** getBloodsSignals() → per marker { band: optimal|borderline|out|urgent, trend, date, doctorFlag, dir? }. Safe: {} when absent. */
export async function readBloods(S) {
  const f = fnOf('getBloodsSignals'); if (!f) return {};
  try { return normBloods(await f(S)); } catch { return {}; }
}
/** getCycleSignals() → { phase, evidence, status, lhUnreliable, irregularFlag, starts?, nextStart? }. Safe: null when absent. */
export async function readCycle(S) {
  const f = fnOf('getCycleSignals'); if (!f) return null;
  try { const c = await f(S); return c && typeof c === 'object' ? c : null; } catch { return null; }
}
/* ---------- Translators: the Bloods page and the cycle screen speak slightly differently from the brain ---------- */
const HORMONE_BAND = { within: 'optimal', outside: 'out', preferred: 'optimal' }; // preferred: inside the lab range (js/bloodsplan.js band)
/**
 * Bloods page rows (js/bloodsplan.js getBloodsSignals) → the brain's shape: { id, label, band, dir, trend, date, doctorFlag, stale }.
 * band  hormone results say within/outside; markers with no reference range ('none') are dropped.
 * dir   the page calls it `side` (low/high).
 * doctorFlag  out of range on a side the Bloods page only sends to a doctor (bloods-rules doctorOnly), or urgent.
 * stale its retest is due, so the brain doesn't plan around an old number.
 */
export function bloodsForBrain(rows, sex) {
  return (Array.isArray(rows) ? rows : []).map(r => {
    const band = HORMONE_BAND[r?.band] || r?.band;
    if (!r?.id || !['optimal', 'borderline', 'out', 'urgent'].includes(band)) return null;
    const rule = RULES.find(x => x.markers.includes(r.id) && (!x.men || sex === 'male'));
    const doctorFlag = band === 'urgent' || (band === 'out' && !!r.side && (rule?.doctorOnly || []).includes(r.side));
    return { id: r.id, label: r.name || r.id, band, dir: r.side || null, trend: r.trend || null, date: r.date || null, doctorFlag, stale: !!r.retestDue, ...(r.seen ? { seen: true } : {}), ...(r.previousBand ? { previousBand: HORMONE_BAND[r.previousBand] || r.previousBand } : {}) };
  }).filter(Boolean);
}
const OV_EVIDENCE = { strong: 'high', medium: 'moderate', weak: 'weak', none: 'none' };
/**
 * Cycle screen (js/hormones-ui.js getCycleSignals) → the brain's shape: { status, phase, evidence, ovulationEvidence, lhUnreliable, starts, nextStart }.
 * phase     a word the rules know: 'menstrual' (a period logged today) or 'luteal' (the cautious after-ovulation
 *           estimate from wrist temperature); anything else, or paused, is null: the brain never guesses a phase.
 * evidence  how sure the phase is: a logged period is 'observed'; the estimate takes the ovulation evidence (strong → high).
 */
export function cycleForBrain(c) {
  if (!c || typeof c !== 'object' || !c.status) return null;
  const ph = c.paused ? null : c.phase, ovulationEvidence = c.evidence ?? null;
  const phase = ph?.status === 'observed' ? 'menstrual' : ph?.status === 'estimate' ? 'luteal' : null;
  const evidence = phase === 'menstrual' ? 'observed' : phase === 'luteal' ? (OV_EVIDENCE[ovulationEvidence] || 'weak') : null;
  return { status: c.status, label: c.label || null, paused: !!c.paused, phase, phaseLabel: ph?.label || null, evidence, ovulationEvidence,
    lhUnreliable: !!c.lhUnreliable, irregularFlag: c.status === 'irregular', starts: [...(c.starts || [])].sort(), nextStart: c.nextStart || null, lastPeriod: c.lastPeriod || null };
}
export function normBloods(b) {
  if (!b) return {};
  const list = Array.isArray(b) ? b : Object.entries(b).map(([id, v]) => ({ id, ...v }));
  return Object.fromEntries(list.filter(m => m && m.id && m.band).map(m => [m.id, m]));
}

/* ---------- Small maths ---------- */
const mean = xs => xs.reduce((a, b) => a + b, 0) / xs.length;
const sd = xs => { if (xs.length < 2) return 0; const m = mean(xs); return Math.sqrt(xs.reduce((a, v) => a + (v - m) ** 2, 0) / (xs.length - 1)); };
const r1 = v => Math.round(v * 10) / 10;
export const hm = h => `${Math.floor(h)}h${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
/** Baseline from earlier values (oldest first), or null below `min`. */
export function baselineOf(xs, min) { const v = xs.filter(Number.isFinite); return v.length >= min ? { mean: mean(v), sd: sd(v), n: v.length } : null; }
function withBase(sig, base, { log = false } = {}) {
  if (!base) return { ...sig, baseline: null };
  if (log) { const lv = Math.log(sig.value), z = base.sd > 0 ? (lv - base.mean) / base.sd : 0; return { ...sig, baseline: { mean: Math.exp(base.mean), sd: base.sd, n: base.n, log: true }, dev: sig.value - Math.exp(base.mean), pct: Math.round((Math.exp(lv - base.mean) - 1) * 100), z: r1(z) }; }
  const dev = sig.value - base.mean;
  return { ...sig, baseline: base, dev: r1(dev), pct: base.mean ? Math.round(dev / base.mean * 100) : null, z: base.sd > 0 ? r1(dev / base.sd) : 0 };
}
const vsNormal = (pct, word = 'normal') => (pct == null ? '' : pct === 0 ? `at your ${word}` : `${Math.abs(pct)}% ${pct < 0 ? 'below' : 'above'} your ${word}`);
/** Values of a { 'YYYY-MM-DD': { value, source } } series between two keys, one source only: the given one (the device
 *  today's reading came from), else the most common. 13 Dec 2026 review (recovery.md R3): a new watch or ring is never
 *  compared with the old device's normal; it builds its own (missing provenance is its own source). */
function series(obj, from, to, only = null) {
  const rows = Object.entries(obj || {}).filter(([k, v]) => k >= from && k <= to && Number.isFinite(+v?.value));
  const n = {}; for (const [, v] of rows) n[v.source] = (n[v.source] || 0) + 1;
  const src = only ? only.source : Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0];
  return rows.filter(([, v]) => v.source === src).sort(([a], [b]) => a.localeCompare(b));
}

/* ---------- HRV: a steadier recovery trigger (14 Dec 2026 5/5 work, brain) ---------- */
// One low HRV night is mostly noise: night-to-night HRV moves a lot even when nothing is wrong. HRV-guided training
// studies (Kiviniemi and colleagues, 2007 onward; Plews and colleagues, 2012 to 2014; Vesterinen and colleagues, 2016)
// act on a rolling 7-day average of ln(rMSSD) compared with the person's own longer baseline and a "normal" band. We do
// the same. The width of the band is ours, tuned on simulated nights [J] (tests/brain-5of5.test.mjs): real HRV nights
// are correlated (a low night tends to follow a low night), so a band of 0.5 x the SD of single nights fired on about 21%
// of ordinary days. The band is now 1.5 x the SD of the person's OWN 7-night averages from her history (up to 90 nights
// before the window, same device), which already carries that correlation: about 8 to 9% of ordinary days, while still
// catching nearly all week-long dips of 1.5 SD. While the history is short (under 56 nights) the band is wider (1.8 x),
// because a spread from few weeks is itself uncertain; under 28 nights there is no trend at all (unknown, never "low").
// The band is never narrower than the classic smallest worthwhile change (0.5 x the SD of single nights).
// Two very low nights in a row (each z < -2 against its own 28-night normal) also count: a sharp drop should not wait.
// Each night is clipped to the baseline mean +/- 2.5 SD before averaging, so one extreme night (often a measurement
// artefact) cannot move the week on its own. SDNN (iPhone) gets the same rule on its own log scale, never mixed with rMSSD.
export const HRV_TREND = Object.freeze({ window: 7, minWindow: 5, baseNights: 90, minBase: 28, fullBase: 56, band: 1.5, bandEarly: 1.8, swcFloor: 0.5, minMeans: 14, lowZ: -2, lowRun: 2, clipSd: 2.5 });
/** z of one night's log HRV against the 28 nights before it (same device), or null below MIN_BASE.health nights. */
function nightZ(all, day, src) {
  const v = +all?.[day]?.value; if (!(v > 0) || all[day].source !== src) return null;
  const base = baselineOf(series(all, addDays(day, -BASE_DAYS), addDays(day, -1), { source: src }).map(([, x]) => Math.log(x.value)), MIN_BASE.health);
  return base && base.sd > 0 ? (Math.log(v) - base.mean) / base.sd : null;
}
/**
 * The HRV trend for last night. all: { 'YYYY-MM-DD': { value, source } }. Pure.
 * @returns { trend: { mean, n, base, band, means, pct, below } | null, lowRun, steadyLow }
 *   trend.below  the 7-night mean of ln(HRV) is below the baseline before that window by more than the band
 *                (1.5 x the SD of her own 7-night averages in that baseline; 1.8 x while it is under 56 nights;
 *                never under 0.5 x the SD of single nights)
 *   lowRun       very low nights in a row (z < -2), ending last night; unknown nights end the run
 *   steadyLow    trend.below, or lowRun >= 2. Unknown (not enough nights) is never "low".
 */
export function hrvTrend(all, last, src) {
  const T = HRV_TREND, w0 = addDays(last, -(T.window - 1));
  const win = series(all, w0, last, { source: src }).map(([, v]) => Math.log(v.value)).filter(Number.isFinite);
  const b0 = addDays(w0, -T.baseNights), hist = series(all, b0, addDays(w0, -1), { source: src }).map(([k, v]) => [k, Math.log(v.value)]).filter(([, v]) => Number.isFinite(v));
  const base = baselineOf(hist.map(([, v]) => v), T.minBase);
  let trend = null;
  if (base && base.sd > 0 && win.length >= T.minWindow) {
    const lo = base.mean - T.clipSd * base.sd, hi = base.mean + T.clipSd * base.sd, clip = v => Math.min(hi, Math.max(lo, v));
    // Her own 7-night averages inside the baseline (each with at least minWindow nights).
    const byDay = new Map(hist), means = [];
    for (let e = addDays(b0, T.window - 1); e < w0; e = addDays(e, 1)) {
      const xs = []; for (let i = 0; i < T.window; i++) { const v = byDay.get(addDays(e, -i)); if (v != null) xs.push(clip(v)); }
      if (xs.length >= T.minWindow) means.push(mean(xs));
    }
    if (means.length >= T.minMeans && sd(means) > 0) {
      const m = mean(win.map(clip)), band = Math.max(T.swcFloor * base.sd, (hist.length < T.fullBase ? T.bandEarly : T.band) * sd(means));
      trend = { mean: m, n: win.length, base, band, means: means.length, pct: Math.round((Math.exp(m - base.mean) - 1) * 100), below: m < base.mean - band };
    }
  }
  let lowRun = 0;
  for (let i = 0; i < T.window; i++) { const z = nightZ(all, addDays(last, -i), src); if (z == null || !(z < T.lowZ)) break; lowRun++; }
  return { trend, lowRun, steadyLow: !!trend?.below || lowRun >= T.lowRun };
}
/** Spread used for the personal check-in triggers: a very steady answerer's SD is floored so one point is not "3 SD" [J]. */
export const PERSONAL = Object.freeze({ z: 1.5, sdFloor: { item: 0.75, sum: 1.5, sleepH: 0.5, mood: 0.5 }, minDev: { item: 2, sum: 3, sleepH: 1, mood: 1 } });
const pzOf = (sig, floor) => (sig.baseline && Number.isFinite(sig.dev) ? r1(sig.dev / Math.max(sig.baseline.sd || 0, floor)) : null);

/* ---------- Area readers ---------- */
function recovery(S, today, out, opts) {
  const h = S.health?.data || {}, last = addDays(today, -1), from = addDays(today, -BASE_DAYS - 1);
  // Sleep (20 Dec 2026, QK decision D): last night's main sleep from Apple Health / Health Connect; hours typed today
  // win only as an explicit correction of that night (readiness[].sleepFix) or when nothing was recorded. Before this a
  // typed figure always won here while other screens preferred the recording.
  const nights = h.nights || {}, typedAny = (S.readiness || []).find(r => dayKey(r.at) === today && +r.sleepH > 0);
  const nightH = n => nightSleepMin(n) / 60; // split sleep counts; naps do not (js/health.js)
  const night = nights[last];
  let typed = typedAny && (!night || isSleepCorrection(typedAny)) ? typedAny : null;
  let hours = typed ? +typed.sleepH : night ? nightH(night) : null;
  // 23 Dec 2026 (cross-intelligence map, fixes-mind-cycle.md §6): the figure every other screen shows for this wake day
  // comes from the one resolver (js/daily-inputs.js sleepByWakeDay), which also knows a night typed on the Sleep
  // screen (S.sleepLog) that this reader never saw. When the resolver has a figure for today, it is the brain's figure
  // too. The older reading above stays only for a recorded night the resolver cannot place (no end time stored).
  let res = null; try { res = sleepByWakeDay(S, { now: Date.parse(`${today}T23:59:59`) }).days.find(d => d.day === today && d.h != null) || null; } catch { res = null; }
  if (res) { hours = res.h; typed = res.src === 'recorded' ? null : (typedAny || { sleepH: res.h }); }
  if (hours != null) {
    const watchBase = baselineOf(Object.entries(nights).filter(([k]) => k >= from && k < last).map(([, n]) => nightH(n)), MIN_BASE.health);
    // No watch (14 Dec 2026 5/5 work, brain): typed hours get their own normal from the hours typed on the last 28 days'
    // check-ins (7 or more). One-tap answers carry no hours and never join it.
    const typedBase = typed && !watchBase ? baselineOf(measured((S.readiness || []).filter(r => r.at > Date.parse(from) && dayKey(r.at) !== today)).map(r => +r.sleepH).filter(h => h > 0), MIN_BASE.checkin) : null;
    out.sleep = withBase({ key: 'sleep', area: 'recovery', label: 'Sleep last night', value: r1(hours), unit: 'h', at: today, source: typed ? 'your check-in' : night?.sourceName || 'Apple Health', say: !typed && night?.splitMin ? `${hm(hours)} sleep in two blocks (${hm(night.asleepMin / 60)} + ${hm(night.splitMin / 60)})` : `${hm(hours)} sleep` }, watchBase || typedBase);
    if (typedBase) { out.sleep.personal = true; out.sleep.pz = pzOf(out.sleep, PERSONAL.sdFloor.sleepH); if (out.sleep.dev < 0) out.sleep.say = `${hm(hours)} sleep, ${hm(Math.abs(out.sleep.dev))} under your usual`; }
  }
  // HRV: last night against the 28 nights before (log scale; SDNN and RMSSD are never mixed).
  for (const t of ['hrv_sdnn', 'hrv_rmssd']) {
    const all = h.nightly?.[t], lastRow = all?.[last] && Number.isFinite(+all[last].value) ? [last, all[last]] : null; if (!lastRow) continue;
    const s = series(all, from, last, { source: lastRow[1].source });
    const base = baselineOf(s.filter(([k]) => k < last).map(([, v]) => Math.log(v.value)), MIN_BASE.health);
    const sig = withBase({ key: 'hrv', area: 'recovery', label: 'HRV last night', value: Math.round(lastRow[1].value), unit: 'ms', at: last, source: lastRow[1].sourceName || 'Apple Health' }, base, { log: true });
    // The steadier trigger (14 Dec 2026 5/5 work, brain): a 7-night trend or two low nights in a row, never one night.
    const tr = hrvTrend(all, last, lastRow[1].source);
    Object.assign(sig, { trend: tr.trend, lowRun: tr.lowRun, steadyLow: tr.steadyLow });
    sig.say = !sig.baseline ? `HRV ${sig.value} ms`
      : tr.trend?.below ? `HRV over the last ${tr.trend.n} nights ${vsNormal(tr.trend.pct)}`
      : tr.lowRun >= HRV_TREND.lowRun ? `HRV well below your normal ${tr.lowRun} nights running (${vsNormal(sig.pct)} last night)`
      : `HRV ${vsNormal(sig.pct)}`;
    out.hrv = sig; break;
  }
  // Resting heart rate: today's value, else yesterday's.
  const rs = h.daily?.resting_hr; const rDay = [today, last].find(d => rs?.[d]);
  if (rDay) {
    const s = series(rs, addDays(rDay, -BASE_DAYS), addDays(rDay, -1), { source: rs[rDay].source }), base = baselineOf(s.map(([, v]) => +v.value), MIN_BASE.health);
    const sig = withBase({ key: 'rhr', area: 'recovery', label: 'Resting heart rate', value: Math.round(rs[rDay].value), unit: 'bpm', at: rDay, source: rs[rDay].sourceName || 'Apple Health' }, base);
    sig.say = sig.baseline ? `resting heart rate ${Math.round(Math.abs(sig.dev))} bpm ${sig.dev >= 0 ? 'above' : 'below'} your normal` : `resting heart rate ${sig.value} bpm`;
    out.rhr = sig;
  }
  // Wrist temperature at night: S.health nightly summary (js/health.js, read for everyone who allows it), or passed in.
  const temp = opts.wristTemp || h.nightly?.skin_temp;
  if (temp?.[last]) {
    const s = series(temp, from, last, { source: temp[last].source }), base = baselineOf(s.filter(([k]) => k < last).map(([, v]) => +v.value), MIN_BASE.health);
    const sig = withBase({ key: 'wristTemp', area: 'recovery', label: 'Wrist temperature at night', value: r1(+temp[last].value), unit: '°C', at: last, source: temp[last].sourceName || 'Apple Health' }, base);
    sig.say = sig.baseline ? `wrist temperature ${Math.abs(sig.dev).toFixed(1)}°C ${sig.dev >= 0 ? 'above' : 'below'} your normal` : `wrist temperature ${sig.value}°C`;
    out.wristTemp = sig;
  }
  // Morning check-in (Hooper 1–7, 7 = very bad): soreness, fatigue and stress against their own last 28 check-ins.
  // A one-tap Great/OK/Rough still shapes today's plan, but its four numbers are estimates: they never join the 28-day
  // baseline, and the signal says what the person actually tapped (review 02C, 2026-12-12).
  const checks = (S.readiness || []).filter(r => r.at > Date.parse(from)), todayC = checks.find(r => dayKey(r.at) === today), est = isEstimate(todayC);
  const words = { soreness: 'muscle soreness', fatigue: 'tiredness', stress: 'stress', sleepQ: 'sleep quality' };
  if (todayC) for (const k of Object.keys(words)) {
    if (!Number.isFinite(todayC[k])) continue;
    const base = baselineOf(measured(checks.filter(r => r !== todayC)).map(r => r[k]), MIN_BASE.checkin);
    out[k] = withBase({ key: k, area: k === 'stress' ? 'mind' : 'recovery', label: `${words[k][0].toUpperCase()}${words[k].slice(1)} (1 good to 7 bad)`, value: todayC[k], unit: '/7', at: today, source: est ? 'your one-tap answer' : 'your check-in', say: est ? `you said you feel ${String(todayC.feel).toLowerCase()} today` : `${words[k]} ${todayC[k]} out of 7`, ...(est ? { estimated: true } : {}) }, est ? null : base);
    if (!est && out[k].baseline) { out[k].pz = pzOf(out[k], PERSONAL.sdFloor.item); if (out[k].dev > 0) out[k].say = `${words[k]} ${todayC[k]} out of 7, above your usual ${r1(out[k].baseline.mean)}`; }
  }
  // The whole morning check-in against the person's own normal (14 Dec 2026 5/5 work, brain): the four answers added up
  // (Hooper and Mackinnon's wellness index, 4 good to 28 bad), only when all four were answered, never from a one-tap.
  const KEYS4 = ['sleepQ', 'fatigue', 'stress', 'soreness'], sum4 = r => (KEYS4.every(k => Number.isFinite(r?.[k])) ? KEYS4.reduce((a, k) => a + r[k], 0) : null);
  if (todayC && !est && sum4(todayC) != null) {
    const base = baselineOf(measured(checks.filter(r => r !== todayC)).map(sum4).filter(Number.isFinite), MIN_BASE.checkin);
    const w = withBase({ key: 'wellness', area: 'recovery', label: 'Morning check-in total (4 good to 28 bad)', value: sum4(todayC), unit: '/28', at: today, source: 'your check-in' }, base);
    w.pz = pzOf(w, PERSONAL.sdFloor.sum);
    w.say = w.baseline ? `your morning check-in added up to ${w.value}, against your usual ${Math.round(w.baseline.mean)} (lower is better)` : `your morning check-in added up to ${w.value} of 28`;
    out.wellness = w;
  }
}

function load(S, today, out, now) {
  const sp = spikeOf(S, now); // 23 Dec 2026: the one rule and the one load list (js/loadone.js): ticked runs and rehab sessions count
  if (sp.ratio != null) out.acwr = { key: 'acwr', area: 'load', label: 'This week\'s training load vs your last 3 weeks', value: sp.ratio, unit: '×', baseline: { mean: sp.chronic, n: 21 }, dev: sp.thisWeek - sp.chronic, pct: Math.round((sp.ratio - 1) * 100), at: today, source: 'your training log', say: `training load ${Math.round((sp.ratio - 1) * 100)}% ${sp.ratio >= 1 ? 'above' : 'below'} your last 3 weeks` };
  // 14 Dec 2026: gym and running load together (js/trainload.js). Offer only, ranked below every safety hold.
  const tl = brainSignal(S, { now }); if (tl.known) out.trainload = { key: 'trainload', area: 'load', label: 'Gym and running load this week', value: tl.ratio, level: tl.level, line: tl.line, offerOnly: true };
}

/** Energy availability (25 Dec 2026, twin brief requirement 14). The line is the published one; the two quality figures are [J]. */
export const EA_LINE = 30; // kcal per kg of fat-free mass a day: Loucks 2011; IOC REDs consensus 2023 (PMID 37752011); Female Athlete Triad Coalition 2025 update (sources.csv 20)
export const EA_QUALITY = Object.freeze({ minDays: 5, partial: 0.6 }); // [J] 5 of 7 days logged; a day under 60% of her own middle day looks half-logged
/** Food per day for the last `days` days (only days with real logs): { key: { kcal, protein } }. */
export function foodDays(S, now, days = 7) {
  const out = {}, since = now - days * DAY;
  for (const e of eatenEntries(S.food?.log, now)) { if (!(e.at > since)) continue; const k = dayKey(e.at); const d = (out[k] ||= { kcal: 0, protein: 0 }); d.kcal += +e.kcal || 0; d.protein += +e.protein || 0; }
  for (const k of Object.keys(out)) if (out[k].kcal < 300) delete out[k]; // a coffee is not a logged day
  return out;
}
function nutrition(S, today, out, now) {
  const p = S.profile || {}, t = (() => { try { return targets(p); } catch { return null; } })(), days = Object.values(foodDays(S, now - DAY, 7)); // complete days only (not today)
  if (days.length < 4) return;
  const kcal = Math.round(mean(days.map(d => d.kcal))), prot = Math.round(mean(days.map(d => d.protein)));
  if (t?.kcal) out.kcal = { key: 'kcal', area: 'nutrition', label: 'Calories, last 7 days (average)', value: kcal, unit: 'kcal', baseline: { mean: t.kcal, n: days.length, target: true }, dev: kcal - t.kcal, pct: Math.round((kcal / t.kcal - 1) * 100), at: today, source: 'your food log', say: `${kcal.toLocaleString('en-GB')} kcal a day against a ${t.kcal.toLocaleString('en-GB')} target` };
  if (t?.protein) { const hit = days.filter(d => d.protein >= 0.9 * t.protein).length; out.protein = { key: 'protein', area: 'nutrition', label: 'Days protein hit (last 7 logged)', value: Math.round(hit / days.length * 100), unit: '%', baseline: { mean: t.protein, n: days.length, target: true }, avg: prot, at: today, source: 'your food log', say: `protein target hit on ${hit} of ${days.length} days` }; }
  // Energy availability: intake minus training energy, per kg of fat-free mass (Loucks; IOC REDs statement 2023).
  // Fat-free mass only when they gave a body-fat figure; otherwise intake left after training against their own BMR.
  const m = (() => { try { return maintenance(p); } catch { return null; } })(), w = +p.weightKg;
  const trainMin = (S.loads || []).filter(l => l.at > now - 7 * DAY).reduce((a, l) => a + (+l.minutes || 0), 0);
  const burnKcal = (S.burns || []).filter(b => b.at > now - 7 * DAY).reduce((a, b) => a + (+b.kcal || 0), 0);
  const exKcal = burnKcal || trainMin * 6; // 6 kcal a minute when no watch burn exists [J]
  const exDay = exKcal / 7, bf = +p.bodyFat;
  // 25 Dec 2026 (twin brief, requirement 14). What changed, and why:
  //  • The concern no longer depends on the calorie target. Before, "low" was switched off at 95% of the app's own
  //    target [J], so 1,595 kcal was low and 1,596 kcal was not, at the same 25 kcal per kg of lean mass. The target is
  //    built for one planned session at 4 kcal per kg (js/nutrition.js sessionKcal); a member who trains harder than
  //    that can eat the target and still be under the line. atTarget is kept as a fact; it decides nothing.
  //  • The line itself is unchanged: under 30 kcal per kg of fat-free mass a day (Loucks 2011; IOC REDs consensus 2023,
  //    PMID 37752011; Female Athlete Triad Coalition consensus, 2025 update, sources.csv 20). Any line has an edge; this
  //    one is the published one, and it is not moved by adherence.
  //  • Data quality. A food log is not a measurement. The figure only changes the plan when the week is well logged:
  //    EA_QUALITY.minDays of the 7 days logged, and no logged day under EA_QUALITY.partial of her own middle day (a day
  //    that looks half-logged) [J]. Missing days are never counted as zero. When the figure is under the line but the
  //    week is not well logged, the answer is "unsure": nothing is cut, nothing is added, and no calorie pressure is
  //    shown until it is resolved (rules safety.energy-unsure and trend.portion in js/brain-rules.js).
  //  • Age. Under 18 the adult figure is not shown and never frees a plan: it is used only as a floor that prompts
  //    "eat enough" (growing bodies need more, not less). A paediatric rule is on the clinician list.
  //  • This is a prompt to eat enough and to talk to a professional. It names no condition: a formula from a food log
  //    cannot tell who has low energy availability, REDs or an eating problem, and the app never says so.
  const atTarget = !!(t?.kcal && kcal >= 0.95 * t.kcal);
  const mid = (xs => { const a = [...xs].sort((x, y) => x - y), h = a.length >> 1; return a.length % 2 ? a[h] : (a[h - 1] + a[h]) / 2; })(days.map(d => d.kcal));
  const partialDays = days.filter(d => d.kcal < EA_QUALITY.partial * mid).length, doubts = [];
  if (days.length < EA_QUALITY.minDays) doubts.push(`only ${days.length} of the last 7 days have a food log`);
  if (partialDays) doubts.push(`${partialDays} logged ${partialDays === 1 ? 'day looks' : 'days look'} incomplete`);
  const minor = p.ageBand === 'under18' || (+p.age > 0 && +p.age < 18);
  // Recovery signs this week sit beside the figure (they do not change it): what a clinician would also ask about.
  const beside = [out.hrv?.steadyLow && 'HRV', out.rhr?.dev >= 5 && 'resting heart rate', out.ill && 'feeling ill', out.sleep?.value < 6 && 'short sleep'].filter(Boolean);
  const facts = below => ({ atTarget, below, low: below && !doubts.length, unsure: below && doubts.length > 0, concern: below, quality: doubts.length ? 'limited' : 'good', doubts, daysLogged: days.length,
    trainKcalDay: Math.round(exDay), trainingFrom: burnKcal ? 'watch' : 'estimate', recoverySigns: beside, minor });
  if (bf > 3 && bf < 60 && w > 30) {
    const ffm = w * (1 - bf / 100), ea = Math.round((kcal - exDay) / ffm), f = facts(ea < EA_LINE);
    out.ea = minor
      ? { key: 'ea', area: 'nutrition', label: 'Food against training this week', value: null, unit: '', at: today, source: 'your food and training log', say: 'your food log looks low for the training you are doing', ...f }
      : { key: 'ea', area: 'nutrition', label: 'Energy available after training', value: ea, unit: 'kcal/kg FFM', at: today, source: 'your food and training log', say: `about ${ea} kcal per kg of lean mass left after training${f.unsure ? ' (from an incomplete food log)' : ''}`, ...f };
  } else if (m?.bmr && trainMin > 0) {
    const left = Math.round(kcal - exDay), f = facts(left < m.bmr);
    out.ea = { key: 'ea', area: 'nutrition', label: 'Food left after training', value: minor ? null : left, unit: minor ? '' : 'kcal', baseline: { mean: Math.round(m.bmr), target: true }, at: today, source: 'your food and training log',
      say: minor ? 'your food log looks low for the training you are doing' : `about ${left.toLocaleString('en-GB')} kcal a day left after training, under your resting burn of ${Math.round(m.bmr).toLocaleString('en-GB')}${f.unsure ? ' (from an incomplete food log)' : ''}`, ...f };
  }
  // Weight trend: only the number; the rules decide if it is ever mentioned (weight goals only).
  const ws = (S.food?.weights || []).filter(x => x.at > now - 28 * DAY && x.kg > 0).sort((a, b) => a.at - b.at);
  if (ws.length >= 4) out.weightTrend = { key: 'weightTrend', area: 'nutrition', label: 'Weight change, 4 weeks', value: r1(ws[ws.length - 1].kg - ws[0].kg), unit: 'kg', at: dayKey(ws[ws.length - 1].at), source: 'your weigh-ins', say: `weight ${r1(ws[ws.length - 1].kg - ws[0].kg)} kg over 4 weeks` };
}

function training(S, today, out, now) {
  const real = (S.sessions || []).filter(s => !s.demo);
  const days7 = new Set(real.filter(s => s.at > now - 7 * DAY).map(s => dayKey(s.at))).size, goal = +S.profile?.weeklyGoal || S.plan?.days?.length || 0;
  if (real.length && goal) out.adherence = { key: 'adherence', area: 'training', label: 'Training days, last 7', value: days7, unit: `of ${goal}`, baseline: { mean: goal, target: true }, onTarget: days7 >= goal, at: today, source: 'your training log', say: `${days7} of ${goal} planned sessions this week` };
  // Stall: the best estimated 1-rep max on their 3 most-trained lifts, last 3 weeks vs the 3 weeks before.
  const best = (ex, a, b) => Math.max(0, ...real.filter(s => s.ex === ex && s.at > a && s.at <= b).map(s => e1rm(s.kg, s.reps)));
  const count = {}; for (const s of real) if (s.at > now - 42 * DAY && s.kg > 0) count[s.ex] = (count[s.ex] || 0) + 1;
  const lifts = Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([ex]) => ex)
    .filter(ex => best(ex, now - 42 * DAY, now - 21 * DAY) > 0 && best(ex, now - 21 * DAY, now) > 0);
  if (lifts.length >= 2) {
    const flat = lifts.filter(ex => best(ex, now - 21 * DAY, now) <= best(ex, now - 42 * DAY, now - 21 * DAY) * 1.005);
    out.stall = { key: 'stall', area: 'training', label: 'Main lifts not moving (3 weeks)', value: flat.length, unit: `of ${lifts.length}`, at: today, source: 'your training log', say: `${flat.length} of your ${lifts.length} main lifts flat for 3 weeks`, lifts: flat };
  }
  const rpes = (S.loads || []).filter(l => l.at > now - 7 * DAY && l.rpe > 0).map(l => +l.rpe);
  if (rpes.length >= 2) { const prev = (S.loads || []).filter(l => l.at > now - 35 * DAY && l.at <= now - 7 * DAY && l.rpe > 0).map(l => +l.rpe); out.rpe = withBase({ key: 'rpe', area: 'training', label: 'Session effort, last 7 days', value: r1(mean(rpes)), unit: '/10', at: today, source: 'your session ratings', say: `session effort ${r1(mean(rpes))} out of 10` }, baselineOf(prev, 4)); }
  const wl = Object.values(S.weakLinks?.active || {}).filter(a => !a.coachRemoved);
  if (wl.length) out.weakLinks = { key: 'weakLinks', area: 'training', label: 'Corrective exercises in your plan', value: wl.length, unit: '', due: wl.filter(a => a.due).length, at: today, source: 'camera and checks', say: `${wl.length} corrective${wl.length > 1 ? 's' : ''} in your plan${wl.some(a => a.due) ? ', a re-check is due' : ''}` };
}

/** Today's check-in extras, saved on the mood entry (js/brain-checkin.js): { cramps, irritability, cravings, breakouts, ill }. */
export const extrasOn = (S, key) => (S.moodLog || []).find(e => e.day === key)?.x || null;
/** Low mood over a sustained stretch. 23 Dec 2026: this is js/mood.js sustainedLow(), the ONE definition Mind's care
 *  card and Home's support card share (more than half of 7+ logged days in two weeks at Low or Very low, or 5 low
 *  check-ins in a row; all [J], docs/clinical-review/mind.md). Before, this asked for 80% while its own comment cited
 *  "more than half the days", so Home showed support later than Mind did. The new rule is true whenever the old one was. */
export const MOOD_LOW_MIN_DAYS = SUSTAINED.minLogged, SHIFT_SPREAD_MIN = 180;
export function moodLowFortnight(log, now = Date.now()) {
  const su = sustainedLow(log, now);
  return su ? { days: su.logged, low: su.low, by: su.by } : null;
}
function mind(S, today, out, now) {
  const e = (S.moodLog || []).find(x => x.day === today);
  if (e?.mood) {
    const base = baselineOf((S.moodLog || []).filter(x => x.day < today && x.day >= dayKey(now - 28 * DAY)).map(x => x.mood), MIN_BASE.checkin);
    out.mood = withBase({ key: 'mood', area: 'mind', label: 'Mood today (1 to 5)', value: e.mood, unit: '/5', at: today, source: 'your mood check-in', say: `mood ${e.mood} out of 5` }, base);
    out.mood.pz = pzOf(out.mood, PERSONAL.sdFloor.mood);
  }
  const lf = moodLowFortnight(S.moodLog, now);
  if (lf) out.moodLow14 = { key: 'moodLow14', area: 'mind', label: 'Low mood, last 2 weeks', value: lf.low, unit: `of ${lf.days} days`, at: today, source: 'your mood check-in', by: lf.by, say: `low mood on ${lf.low} of the last ${lf.days} days you logged` };
  const x = extrasOn(S, today);
  if (illOn(S, today)) out.ill = { key: 'ill', area: 'recovery', label: 'Feeling ill', value: true, unit: '', at: today, source: 'your check-in', say: 'you said you feel ill' };
  for (const k of ['irritability', 'cravings', 'cramps']) if (Number.isFinite(x?.[k])) out[k] = { key: k, area: k === 'cramps' ? 'cycle' : 'mind', label: `${k[0].toUpperCase()}${k.slice(1)} (0 to 3)`, value: x[k], unit: '/3', at: today, source: 'your check-in', say: `${k} ${x[k]} out of 3` };
  const sess = mindSessions(S, now - 7 * DAY, now);
  out.mindSessions = { key: 'mindSessions', area: 'mind', label: 'Mind sessions, last 7 days', value: sess, unit: '', at: today, source: 'Mind tab', say: `${sess} Mind session${sess === 1 ? '' : 's'} this week` };
}
/** Breathing (Sukoon), journal, gratitude and visualisation entries in a time range. */
export function mindSessions(S, a, b) {
  let n = (S.calm || []).filter(c => c.at > a && c.at <= b).length;
  for (const v of Object.values(S.reflect || {})) if (Array.isArray(v)) n += v.filter(x => x?.at > a && x.at <= b).length;
  return n;
}
function habits(S, today, out) {
  // Wake-time consistency from Health's nights: spread (SD, minutes) of the wake time over the last 14 nights.
  // 25 Dec 2026 (twin brief 15): the circular spread from js/health.js clockSpread, the same one Sleep and the month
  // report use. A straight-line SD read wake times either side of midnight as hours apart.
  const ns = Object.entries(S.health?.data?.nights || {}).filter(([k]) => k >= addDays(today, -15) && k < today).map(([, n]) => n).filter(n => Number.isFinite(n?.end));
  if (ns.length >= 7) {
    const mins = ns.map(n => clockMin(n.end, n.tz)), s = Math.round(clockSpread(mins).sd);
    out.wakeSpread = { key: 'wakeSpread', area: 'habits', label: 'Wake-time spread, 14 nights', value: s, unit: 'min', at: today, source: 'Apple Health', say: `wake time varying by about ${s} minutes` };
  }
}
function skin(S, today, out, now) {
  const days = [], spots = k => !!(extrasOn(S, k)?.breakouts || S.skin?.feel?.[k]?.tags?.includes('spots'));
  for (let i = 0; i < 14; i++) days.push(dayKey(now - i * DAY));
  const logged = days.filter(k => extrasOn(S, k) || S.skin?.feel?.[k]), n = logged.filter(spots).length;
  if (logged.length) out.breakouts = { key: 'breakouts', area: 'skin', label: 'Breakout days, last 14', value: n, unit: `of ${logged.length} logged`, at: today, source: 'your check-in', say: `breakouts on ${n} of ${logged.length} days logged`, today: spots(today), severe: (S.skin?.ratings || []).some(r => r.at > now - 14 * DAY && r.r?.breakouts >= 4) };
  if (S.beauty?.skin?.routine) { const log = S.skin?.done || {}, done = Object.fromEntries(Object.entries(log).filter(([, d]) => d?.am?.length || d?.pm?.length)); out.skinRoutine = { key: 'skinRoutine', area: 'skin', label: 'Skin routine days, last 7', value: days.slice(0, 7).filter(k => done[k]).length, unit: 'of 7', at: today, source: 'skin routine', say: '', todayDone: !!done[today] }; }
}
/** Breakouts are a concern she ticked in the Skin routine, and the last days had more refined grains and sugar than her
 *  own usual. Skin has said this on its own page since 14 Dec 2026 (js/beauty/focus.js 'gl': one 12-week randomised
 *  trial, Smith 2007, PMID 17616769); Food never heard it. No new cut-off: the figure is the Skin page's own. Silent for
 *  under-18s, calorie-free mode (which also covers pregnancy and after a birth) and diabetes, where less sugar can matter. */
function sweetSpots(S, today, out, now) {
  if (![].concat(S.beauty?.skin?.routine?.answers?.concerns || []).includes('breakouts')) return;
  const p = S.profile || {}, f = healthFlagsOf(S);
  if (p.ageBand === 'under18' || !(+p.age >= 18) || calorieFree(S) || ['diabetes', 'insulin', 'sulfonylurea', 'diabetesMeds'].some(x => f.has(x))) return;
  let high = null; try { high = beautyInputs(S, { N, now }).glycaemicHigh; } catch { high = null; }
  if (high === true) out.sweetSpots = { key: 'sweetSpots', area: 'skin', label: 'Sweet and white-flour foods, last 3 days', value: true, unit: '', at: today, source: 'your food log', say: 'more sweet and white-flour food than your usual', private: true };
}
function hair(S, today, out, now) {
  const c = (S.beauty?.hair?.counts || []).filter(x => x.n >= 0).sort((a, b) => a.at - b.at); if (!c.length) return;
  const first = c.slice(0, 3).map(x => x.n), recent = c.filter(x => x.at > now - 28 * DAY).map(x => x.n);
  if (!recent.length) return;
  const sig = withBase({ key: 'shedding', area: 'hair', label: 'Comb count (weekly)', value: Math.round(mean(recent)), unit: 'hairs', at: dayKey(c[c.length - 1].at), source: 'your comb counts' }, c.length >= 4 ? baselineOf(first, 3) : null);
  sig.say = sig.baseline ? `comb count ${vsNormal(sig.pct, 'first weeks')}` : `comb count about ${sig.value}`;
  const weeksHigh = c.slice(-12), persistent = c.length >= 8 && weeksHigh.filter(x => x.n >= 1.5 * mean(first)).length >= 6;
  out.shedding = { ...sig, persistent };
}
function bloods(out, B, today) {
  for (const [id, m] of Object.entries(B || {})) {
    out[`blood.${id}`] = { key: `blood.${id}`, area: 'bloods', label: m.label || id, value: m.band, unit: '', dir: m.dir || (m.low ? 'low' : m.high ? 'high' : null), trend: m.trend || null, doctorFlag: !!m.doctorFlag, ...(m.stale ? { stale: true, retestDue: true } : {}), at: m.date || today, source: 'your blood results', say: `${m.label || id} ${m.band === 'out' ? 'out of range' : m.band}${m.dir === 'low' || m.low ? ' (low)' : ''}` };
  }
  const flagged = Object.values(B || {}).filter(m => m.doctorFlag), urgent = Object.values(B || {}).filter(m => m.band === 'urgent' && !m.seen); // seen: a doctor has seen this result (js/bloodsplan.js)
  const newest = xs => xs.map(m => m.date).filter(Boolean).sort().pop() || today;
  if (flagged.length) out.doctorFlag = { key: 'doctorFlag', area: 'bloods', label: 'A blood result to talk to a doctor about', value: flagged.length, at: newest(flagged), source: 'your blood results', say: 'a blood result worth talking to a doctor about' };
  if (urgent.length) out.bloodUrgent = { key: 'bloodUrgent', area: 'bloods', label: 'A blood result outside the safe range', value: urgent.length, at: newest(urgent), source: 'your blood results', say: 'a blood result that needs a doctor soon', names: urgent.map(m => m.name || m.label).filter(Boolean) };
}
function cycle(out, C, today) {
  if (!C) return;
  out.cycle = { key: 'cycle', area: 'cycle', label: 'Cycle', value: C.phase || null, unit: '', status: C.status || null, evidence: C.evidence ?? null, at: today, source: 'cycle tracking (private)', say: C.phase ? `cycle: ${String(C.phase).replace(/-/g, ' ')}` : 'cycle tracking', private: true };
}

/* ---------- DNA (feature flag `dna`, OFF by default, and nothing supplies it) ---------- */
// 25 Dec 2026 (Longevity gap 6): the Genes screen launched on 23 Dec as a guide and a private note (js/genes.js). It reads
// no DNA and feeds nothing here: no provider is registered for getDnaSignals, so readDna() always returns {}. The code
// below is dormant and stays off; switching it on would need a geneticist's review and a legal check first (js/genes.js).
// Trait tendencies only. Disease-risk genes are never read: anything not on this list is dropped.
export const DNA_TRAITS = Object.freeze(['powerEndurance', 'caffeine', 'lactose', 'vitaminD', 'omega3', 'appetite', 'sun', 'hairThinning']);
/** getDnaSignals() → { trait: tendency }. Safe: {} when absent, when the flag is off, or for any non-trait key. */
export async function readDna(S) {
  if (!prefsOf(S).dna) return {};
  const f = fnOf('getDnaSignals'); if (!f) return {};
  try { return cleanDna(await f(S)); } catch { return {}; }
}
// The values each trait may take (13 Dec 2026 review, skin-genetics.md Genetics): anything else, including free text, a
// number or a disease-risk field, is dropped. An engineering vocabulary for the dormant reader; to be confirmed against
// the report format before the feature is switched on.
export const DNA_VALUES = Object.freeze({
  powerEndurance: ['power', 'endurance', 'mixed'], caffeine: ['fast', 'slow', 'typical'], lactose: ['tolerant', 'intolerant', 'typical'],
  vitaminD: ['low', 'typical'], omega3: ['low', 'typical'], appetite: ['higher', 'typical'], sun: ['sensitive', 'typical'], hairThinning: ['higher', 'typical'],
});
export const cleanDna = d => Object.fromEntries(Object.entries(d && typeof d === 'object' && !Array.isArray(d) ? d : {})
  .filter(([k, v]) => DNA_TRAITS.includes(k) && typeof v === 'string' && (DNA_VALUES[k] || []).includes(v)));
/** DNA's weight: about 30% at the start, falling to about 10% by week 12 as the person's own data builds up. [J] */
export function dnaWeight(startAt, now = Date.now()) {
  const wk = Math.max(0, (now - (startAt || now)) / (7 * DAY));
  return Math.round(Math.max(0.1, 0.3 - (0.2 * Math.min(12, wk)) / 12) * 100) / 100;
}

/* ---------- Ramadan: switched on by the person (js/personal.js ramadanOn), or suggested by date ---------- */
// Approximate first days (Umm al-Qura calendar, may differ by a day locally) [J].
export const RAMADAN_STARTS = Object.freeze(['2026-02-18', '2027-02-08', '2028-01-28', '2029-01-16', '2030-01-06']);
export function ramadanNear(today) {
  for (const s of RAMADAN_STARTS) { const e = addDays(s, 29); if (today >= addDays(s, -7) && today <= e) return { start: s, end: e, during: today >= s }; }
  return null;
}

/* ---------- What the brain uses (Settings): sources the person switched off ---------- */
export const SOURCES = Object.freeze({
  health: { label: 'Apple Health / Health Connect (sleep, HRV, resting heart rate, temperature)', keys: ['hrv', 'rhr', 'wristTemp', 'wakeSpread', 'wakeShift'] },
  checkin: { label: 'Morning and mood check-ins', keys: ['soreness', 'fatigue', 'stress', 'sleepQ', 'wellness', 'mood', 'moodLow14', 'ill', 'irritability', 'cravings', 'cramps'] },
  food: { label: 'Food log and weigh-ins', keys: ['kcal', 'protein', 'ea', 'weightTrend'] },
  training: { label: 'Training log and camera', keys: ['acwr', 'adherence', 'stall', 'rpe', 'weakLinks', 'phaseTrim'] },
  skin: { label: 'Skin', keys: ['breakouts', 'skinRoutine', 'sweetSpots'] },
  hair: { label: 'Hair', keys: ['shedding'] },
  bloods: { label: 'Blood results', keys: ['doctorFlag', 'bloodUrgent'], prefix: 'blood.' },
  cycle: { label: 'Cycle tracking', keys: ['cycle', 'cramps'] },
  dna: { label: 'Genes (not used: the app does not read DNA)', keys: [], prefix: 'dna.' },
});
/** S.dayBrainPrefs: { off: { source: true }, dna: false, outdoor: { day: 'outdoor'|'hot'|'very-hot' } }. */
export const prefsOf = S => S?.dayBrainPrefs || {};
const sourceOf = key => Object.entries(SOURCES).find(([, v]) => v.keys.includes(key) || (v.prefix && key.startsWith(v.prefix)))?.[0] || null;
// Medicines that change heart rate make HR and HRV rules meaningless for that person [J].
export const MEDS = Object.freeze({ betaBlockers: 'Beta-blockers', bpMeds: 'Blood-pressure medicine', thyroidMeds: 'Thyroid medication', diabetesMeds: 'Diabetes medication', pregnant: 'Pregnancy' });
export const WEARABLE_STALE_DAYS = 2, BLOODS_STALE_DAYS = 183;

/**
 * Today's signals. opts: { now, bloods (readBloods), cycle (readCycle), dna (readDna), wristTemp, tempC, history }.
 * @returns { day, signals: { key: signal }, ctx, ignored: [{ key|source, why }] }
 */
export function gather(S, opts = {}) {
  const now = opts.now ?? Date.now(), today = dayKey(now), out = {}, ignored = [], prefs = prefsOf(S);
  recovery(S, today, out, opts); load(S, today, out, now); nutrition(S, today, out, now); training(S, today, out, now);
  mind(S, today, out, now); habits(S, today, out); skin(S, today, out, now); sweetSpots(S, today, out, now); hair(S, today, out, now);
  bloods(out, opts.bloods, today); cycle(out, opts.cycle, today);
  const p = S.profile || {}, C = opts.cycle, health = p.health || {};
  // Travel or shift work: last night's wake time more than 3 hours from the usual one.
  const nights = S.health?.data?.nights || {}, ln = nights[addDays(today, -1)];
  if (ln?.end) {
    const mins = n => clockMin(n.end, n.tz); // js/health.js: the same reading of a clock time as Sleep (25 Dec 2026)
    const prev = Object.entries(nights).filter(([k]) => k < addDays(today, -1) && k >= addDays(today, -15)).map(([, n]) => n).filter(n => Number.isFinite(n?.end)).map(mins).sort((a, b) => a - b);
    if (prev.length >= 5) { const med = prev[prev.length >> 1], d = mins(ln) - med, shift = Math.min(Math.abs(d), 1440 - Math.abs(d)); if (shift > 180) out.wakeShift = { key: 'wakeShift', area: 'habits', label: 'Wake time vs your usual', value: Math.round(shift / 60 * 10) / 10, unit: 'h', at: today, source: ln.sourceName || 'Apple Health', say: `woke about ${Math.round(shift / 60)} hours off your usual time` }; }
  }
  if (p.travel && now < p.travel.until && !out.wakeShift) out.travel = { key: 'travel', area: 'habits', label: 'Travelling', value: true, at: today, source: 'your profile', say: 'you are travelling' };
  // Rehab: an active programme's area (js/rehab.js) is protected from any added load.
  const R = S.rehab?.active; if (R) out.rehab = { key: 'rehab', area: 'safety', label: 'Rehab programme', value: R.cond || 'active', area2: opts.rehabArea || null, paused: !!R.paused, at: today, source: 'your rehab programme', say: R.paused ? 'your rehab programme is paused for a warning sign' : 'your rehab programme is active' };
  // Illness clearing: days since the last day an illness rule fired (history from js/brain-today.js).
  const ill = Object.entries(opts.history || {}).filter(([k, d]) => k < today && d.ill).map(([k]) => k).sort().pop();
  if (ill && !out.ill && !(out.wristTemp?.dev >= 0.5 && out.rhr?.dev >= 5)) { const n = Math.round((Date.parse(today) - Date.parse(ill)) / DAY); if (n >= 1 && n <= 2) out.illReturn = { key: 'illReturn', area: 'recovery', label: 'Back after feeling ill', value: n, unit: n === 1 ? 'day' : 'days', at: today, source: 'your last few days', say: `day ${n} back after feeling ill` }; }
  // Heat: a weather source (opts.tempC) or the person marking today's session outdoor / hot / very hot.
  // The two lines, 32 °C ("hot") and 40 °C ("extreme"), are [J] (labelled 25 Dec 2026, Pakistan and UAE fit). They sit
  // beside the US National Weather Service heat-index bands, "Extreme caution" from 90 °F (32 °C) and "Danger" from
  // 103 °F (39 °C) (weather.gov/ama/heatindex, read 25 Dec 2026), rounded to whole degrees. The figure compared with them
  // is the forecast's feels-like temperature (js/weather.js), which is not the same index, so they are a judgement
  // and not that table. Neither number is shown as a rule; they pick the wording. Needs a clinician (pakistan-uae.md).
  const od = prefs.outdoor?.[today];
  if (od || Number.isFinite(opts.tempC)) { const t = opts.tempC; const lvl = od === 'very-hot' || t >= 40 ? 'extreme' : od === 'hot' || t >= 32 ? 'hot' : od ? 'outdoor' : null; if (lvl) out.heat = { key: 'heat', area: 'safety', label: 'Outdoor session', value: lvl, unit: '', at: today, source: Number.isFinite(t) ? 'weather' : 'you', say: lvl === 'extreme' ? `extreme heat outdoors${Number.isFinite(t) ? ` (${t}°C)` : ''}` : lvl === 'hot' ? 'a hot outdoor session' : 'an outdoor session' }; }
  const rd = ramadanNear(today), fasting = !!(p.ramadan && now < p.ramadan.until), notFasting = !!extrasOn(S, today)?.notFasting;
  if (fasting) out.ramadan = { key: 'ramadan', area: 'habits', label: 'Ramadan mode', value: notFasting ? 'not fasting today' : 'fasting', at: today, source: 'your profile', say: notFasting ? 'not fasting today' : 'fasting today', fasting: !notFasting };
  // DNA tendencies (only when the flag is on and the adapter gave any): the lowest-weight source of all.
  const dna = cleanDna(opts.dna);
  if (prefs.dna && Object.keys(dna).length) { const w = dnaWeight(prefs.dnaAt || S.dayBrain?.since, now); for (const [k, v] of Object.entries(dna)) out[`dna.${k}`] = { key: `dna.${k}`, area: 'dna', label: `DNA tendency: ${k}`, value: v, unit: '', weight: w, at: today, source: 'DNA (tendency only)', say: `a DNA tendency (${k}: ${v})` }; }
  // The diet phase (js/phase-train.js): may the app add a set by itself, and is there a reason to offer one less?
  const tp = trainPhase(S, now), rested = S.dayBrain?.trimKept;
  if (tp.offerTrim && !(rested && rested < today && rested > addDays(today, -7))) out.phaseTrim = { key: 'phaseTrim', area: 'training', label: 'Eating less and tired', value: true, unit: '', at: today, source: 'your logs', say: 'you are eating less and look tired' };
  // Freshness: wearable data that hasn't synced for 2+ days is ignored; old blood results can't change the plan.
  const hd = [...Object.keys(nights), ...Object.keys(S.health?.data?.daily?.resting_hr || {})].sort().pop();
  if (hd && hd <= addDays(today, -WEARABLE_STALE_DAYS)) { for (const k of SOURCES.health.keys) delete out[k]; if (out.sleep && out.sleep.source !== 'your check-in') delete out.sleep; ignored.push({ source: 'health', why: `Apple Health last synced ${hd}: older than ${WEARABLE_STALE_DAYS} days, so it isn't used today` }); }
  // Blood results are stale over 6 months old or once their retest date has passed, whichever comes first (sim100 B5).
  for (const s of Object.values(out)) {
    if (s.area !== 'bloods' || !s.at) continue;
    if (s.at < addDays(today, -BLOODS_STALE_DAYS)) { s.stale = true; ignored.push({ key: s.key, why: `${s.label} is from ${s.at}: over 6 months old, shown but not used to change the plan` }); }
    else if (s.retestDue) ignored.push({ key: s.key, why: `${s.label} from ${s.at} is due a retest: shown but not used to change the plan until a new result is in` });
  }
  // Medicines that change heart rate: heart-rate and HRV rules are switched off for this person.
  const said = foodFlags(S), hrMeds = !!(health.betaBlockers || health.bpMeds || said.has('bpMeds') || said.has('betaBlockers')); // typed or on a reminder too (1 Jan 2027)
  if (hrMeds) for (const k of ['hrv', 'rhr']) if (out[k]) { delete out[k]; ignored.push({ key: k, why: 'not used: you take medicine that changes heart rate' }); }
  // Sources switched off in Settings → What the brain uses.
  // Support for low mood is never switched off [J] (domaintrain, 2026-12-10): turning check-ins off as a brain source stops
  // them changing the plan, not the "talk to someone" card after two low weeks.
  for (const key of Object.keys(out)) { if (key === 'moodLow14') continue; const src = sourceOf(key) || (key === 'sleep' && out.sleep.source !== 'your check-in' ? 'health' : null); if (src && prefs.off?.[src]) delete out[key]; }
  // Cramps belong to both check-ins and cycle tracking: either one switched off removes them everywhere, including the
  // explanation (13 Dec 2026 review, recovery.md R1).
  if (prefs.off?.cycle) delete out.cramps;
  if (prefs.off?.food) delete out.sweetSpots; // made from Skin and Food: either one switched off removes it
  for (const [src, v] of Object.entries(prefs.off || {})) if (v) ignored.push({ source: src, why: `${SOURCES[src]?.label || src}: switched off by you` });
  const ctx = {
    female: p.sex === 'female', minor: p.ageBand === 'under18' || (+p.age > 0 && +p.age < 18), goal: p.goal || null,
    cycleOn: !!C && !prefs.off?.cycle, natural: C?.status === 'natural' && !prefs.off?.cycle, pregnant: C?.status === 'pregnant' || p.pregnant === true || !!health.pregnant || (p.healthFlags || []).some(f => /pregnan/i.test(f)) || stagePregnant(S, C),
    weightGoal: /lose|recomp|gain|weight/i.test(p.goal || ''), hrMeds, meds: Object.keys(MEDS).filter(k => health[k]),
    noAutoAdd: !tp.autoAdd,
    ramadanSuggest: rd && !fasting && !prefs.ramadanNo ? rd : null,
    // Shift work [J]: said so in the profile, or a wake time that varies by 3+ hours (SD) over 14 nights, which is a
    // rota rather than a habit (domaintrain, 2026-12-10). Turns off clock-time caffeine and fixed-wake advice.
    shift: p.shiftWork === true || (out.wakeSpread?.value ?? 0) >= SHIFT_SPREAD_MIN,
    // No wearable data in use today (none connected, out of date, or switched off): the check-in's personal triggers
    // apply (14 Dec 2026 5/5 work, brain). With a watch, its HRV, heart rate and sleep lead as before.
    noWatch: !out.hrv && !out.rhr && !out.wristTemp && !(out.sleep && out.sleep.source !== 'your check-in'),
  };
  if (ctx.pregnant) out.pregnant = { key: 'pregnant', area: 'safety', label: 'Pregnancy', value: true, at: today, source: 'your profile', say: 'pregnancy mode is on', private: true };
  return { day: today, signals: out, ctx, ignored };
}

// One life stage everywhere (13 Dec 2026 review, R2): a pregnancy given in the skin questions or the cycle screen's
// life-stage answer must reach today's safety rules too. Before 15 Dec 2026 (audit of v257) only the cycle status and
// the health settings did, so pregnancy recorded elsewhere never blocked a harder session.
function stagePregnant(S, C) { try { return lifeStage(S, { cycleStatus: C?.status || null, cycle: C }).pregnant === true; } catch { return false; } }
