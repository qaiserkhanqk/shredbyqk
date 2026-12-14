// Body stress: one number each morning (0 to 100) for how far last night's body signs sit from this person's OWN normal.
// Shown as "Body stress": low / moderate / high / very high. (The file keeps its first name, body load.)
// It reflects physical strain on the body: training, short sleep, illness, heat, cycle phase, alcohol and sometimes mental
// stress. It cannot tell which, so it is NOT a measure of mental stress and not a medical test.
// Evidence and what is research [R], convention [C] or our judgement [J]: docs/research/body-load-evidence-2026-12-14.md.
//
// How it is worked out (watch version), from the signals js/brain-signals.js already builds against the person's own
// 28-day baseline (same device, 14 or more nights):
//   HRV last night       40%  log scale; half last night, half the 7-night trend when one exists [R averaging, J split]
//   Resting heart rate   30%  [R primary, J share]
//   Sleep length         20%  only shorter than usual adds strain [R, J share]
//   Wrist temperature    10%  only when 0.3 °C or more above normal: an illness / cycle flag, not day-to-day strain [R, J]
// Each part becomes "strain" from its z-score in the unhelpful direction: 1 SD better than normal = 0, at normal = 0.25,
// +1 SD = 0.5, +2 SD = 0.75, +3 SD = 1 (her SD is never taken as smaller than BL.sdFloor). Score = 100 x the weighted average of the parts that were measured. A part that
// was not measured is left out (never counted as 0) and the rest are re-weighted. At least one of HRV or resting heart
// rate is needed.
// No-watch version: the same score from the morning check-in (the four answers added up, against the person's own usual,
// 7 or more real check-ins), plus typed sleep hours when they have their own normal. Mood is never part of it.
// Pure. Tests: tests/bodyload.test.mjs.
import { dayKey } from './load.js';
import { addDays } from './health.js';
import { measured } from './readyone.js';

const DAY = 864e5;
export const NAME = 'Body stress';
export const BL = Object.freeze({
  weights: { hrv: 0.4, rhr: 0.3, sleep: 0.2, wristTemp: 0.1 },
  checkinWeights: { wellness: 0.8, sleep: 0.2 },
  tempMinDev: 0.3,            // °C above normal before temperature counts at all
  zClip: 3,                   // one part can never be more than 3 SD
  // A very steady person has a tiny spread, so a trivial change would look large. The spread used is never smaller than
  // these [J] (the same idea as PERSONAL.sdFloor in js/brain-signals.js): HRV 7% (log units), 2 bpm, 30 min, 0.15 °C.
  sdFloor: { hrv: 0.07, rhr: 2, sleep: 0.5, wristTemp: 0.15 },
  bands: [[80, 'very high'], [60, 'high'], [40, 'moderate'], [0, 'low']],
  minNights: 14, minCheckins: 7, // same as MIN_BASE in js/brain-signals.js
  run: { days: 5, high: 3 },  // "high on 3 of the last 5 days" [J]
  hardRpe: 7, loadUp: 1.3, shortSleepH: 6, keepDays: 120,
});
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** z in the unhelpful direction → strain 0..1 (−1 SD = 0, normal = 0.25, +3 SD = 1). */
export const strainOf = z => clamp((clamp(z, -BL.zClip, BL.zClip) + 1) / 4, 0, 1);
export const levelOf = score => BL.bands.find(([min]) => score >= min)[1];
const vs = (pct, word = 'normal') => (pct == null ? '' : pct === 0 ? `at your ${word}` : `${Math.abs(pct)}% ${pct < 0 ? 'below' : 'above'} your ${word}`);
const hm = h => `${Math.floor(h)}h${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;

/** Nights of watch data in the last 28 days (the most any one measure has), for "n of 14 nights". */
export function nightsSoFar(S, today) {
  const h = S?.health?.data || {}, from = addDays(today, -29);
  const count = o => Object.keys(o || {}).filter(k => k >= from && k <= today).length;
  return Math.max(count(h.nightly?.hrv_rmssd), count(h.nightly?.hrv_sdnn), count(h.daily?.resting_hr), 0);
}
/** Real four-answer check-ins in the last 28 days, not counting today (one-tap answers are estimates and never count). */
export function checkinsSoFar(S, today) {
  const from = Date.parse(addDays(today, -29));
  return measured((S?.readiness || []).filter(r => r && r.at > from && dayKey(r.at) !== today))
    .filter(r => ['sleepQ', 'fatigue', 'stress', 'soreness'].every(k => Number.isFinite(r[k]))).length;
}

const LABEL = { hrv: 'HRV last night', rhr: 'Resting heart rate', sleep: 'Sleep last night', wristTemp: 'Wrist temperature', wellness: 'Morning check-in', soreness: 'Muscle soreness', fatigue: 'Tiredness', stress: 'Stress', sleepQ: 'Sleep quality' };
/** How many of her own SDs today is from her normal, with the spread floored (BL.sdFloor). */
const zOf = (s, key) => (s.baseline.log ? Math.log(s.value / s.baseline.mean) : s.value - s.baseline.mean) / Math.max(s.baseline.sd || 0, BL.sdFloor[key]);
const part = (key, z, say, extra = {}) => ({ key, label: LABEL[key], measured: true, z: Math.round(z * 10) / 10, strain: strainOf(z), say, ...extra });
const missing = (key, why = 'not measured') => ({ key, label: LABEL[key], measured: false, say: why });

/** The watch parts. A signal without its own baseline yet is "still learning", never a number. */
function watchParts(sig, ctx) {
  const out = [], hrOff = ctx?.hrMeds ? 'not used: you take medicine that changes heart rate' : null;
  const h = sig.hrv;
  if (h?.baseline && Number.isFinite(h.z)) {
    // Half last night, half the 7-night trend (in units where −1.5 is the edge of her usual week-to-week band).
    const t = h.trend, week = t && t.band > 0 ? -1.5 * (t.mean - t.base.mean) / t.band : null, night = -zOf(h, 'hrv');
    out.push(part('hrv', week == null ? night : (night + clamp(week, -BL.zClip, BL.zClip)) / 2, `${h.value} ms, ${vs(h.pct)}`, { trend: week != null }));
  } else out.push(missing('hrv', hrOff || (h ? 'still learning your normal' : 'not measured')));
  const r = sig.rhr;
  if (r?.baseline && Number.isFinite(r.z)) out.push(part('rhr', zOf(r, 'rhr'), `${r.value} bpm, ${Math.round(Math.abs(r.dev))} bpm ${r.dev >= 0 ? 'above' : 'below'} your normal`));
  else out.push(missing('rhr', hrOff || (r ? 'still learning your normal' : 'not measured')));
  const s = sig.sleep;
  if (s?.baseline && Number.isFinite(s.z)) out.push(part('sleep', -zOf(s, 'sleep'), `${hm(s.value)}, ${s.dev < 0 ? `${hm(Math.abs(s.dev))} under` : s.dev > 0 ? `${hm(s.dev)} over` : 'at'} your usual`));
  else out.push(missing('sleep', s ? 'still learning your normal' : 'not measured'));
  const w = sig.wristTemp;
  if (w?.baseline && Number.isFinite(w.z)) out.push(part('wristTemp', w.dev >= BL.tempMinDev ? zOf(w, 'wristTemp') : 0, `${Math.abs(w.dev).toFixed(1)}°C ${w.dev >= 0 ? 'above' : 'below'} your normal`));
  else out.push(missing('wristTemp', w ? 'still learning your normal' : 'not measured'));
  return out;
}
/** The check-in parts: the total drives the score; the four answers are shown beside it, each against her usual. */
function checkinParts(sig) {
  const w = sig.wellness, out = [];
  if (w?.baseline && Number.isFinite(w.pz)) out.push(part('wellness', w.pz, `${w.value} of 28, your usual ${Math.round(w.baseline.mean)} (lower is better)`));
  const s = sig.sleep;
  if (s?.personal && Number.isFinite(s.pz)) out.push(part('sleep', -s.pz, `${hm(s.value)}, ${s.dev < 0 ? `${hm(Math.abs(s.dev))} under` : s.dev > 0 ? `${hm(s.dev)} over` : 'at'} your usual`));
  const detail = ['soreness', 'fatigue', 'stress', 'sleepQ'].filter(k => sig[k] && !sig[k].estimated && Number.isFinite(sig[k].value))
    .map(k => ({ key: k, label: LABEL[k], say: `${sig[k].value} of 7${sig[k].baseline ? `, your usual ${Math.round(sig[k].baseline.mean * 10) / 10}` : ''}` }));
  return { parts: out, detail };
}
function total(parts, weights) {
  const use = parts.filter(p => p.measured && weights[p.key]), sumW = use.reduce((a, p) => a + weights[p.key], 0);
  for (const p of use) p.share = Math.round(weights[p.key] / sumW * 100);
  return Math.round(100 * use.reduce((a, p) => a + p.strain * weights[p.key], 0) / sumW);
}

/**
 * Today's Body stress. Pure. signals / ctx from gather() (js/brain-signals.js).
 * @returns { status: 'ok'|'learning'|'none', mode: 'watch'|'checkin'|null, score, level, parts, detail, text, n, need }
 *   status 'learning'  not enough history yet: text "Still learning your normal (n of 14 nights)"; no score
 *   status 'none'      nothing to work from today
 */
export function scoreOf({ signals: sig = {}, ctx = {}, S = {}, today }) {
  const wp = watchParts(sig, ctx), primary = wp.some(p => p.measured && (p.key === 'hrv' || p.key === 'rhr'));
  if (primary) { const score = total(wp, BL.weights); return { status: 'ok', mode: 'watch', score, level: levelOf(score), parts: wp, detail: [], text: null }; }
  const cp = checkinParts(sig);
  if (cp.parts.some(p => p.key === 'wellness')) { const score = total(cp.parts, BL.checkinWeights); return { status: 'ok', mode: 'checkin', score, level: levelOf(score), parts: cp.parts, detail: cp.detail, text: null }; }
  // Not enough yet. Say which normal is still being learned, with the real count.
  const watching = !ctx.noWatch || ['hrv', 'rhr'].some(k => sig[k]);
  if (watching && !ctx.hrMeds) { const n = Math.min(nightsSoFar(S, today), BL.minNights - 1); return { status: 'learning', mode: 'watch', score: null, level: null, parts: wp, detail: [], n, need: BL.minNights, text: `Still learning your normal (${n} of ${BL.minNights} nights)` }; }
  const n = checkinsSoFar(S, today);
  if (sig.wellness || n > 0) { const m = Math.min(n, BL.minCheckins - 1); return { status: 'learning', mode: 'checkin', score: null, level: null, parts: [], detail: cp.detail, n: m, need: BL.minCheckins, text: `Still learning your normal (${m} of ${BL.minCheckins} check-ins)` }; }
  return { status: 'none', mode: null, score: null, level: null, parts: [], detail: [], text: 'Not measured today. Wear your watch at night, or answer the four morning check-in questions.' };
}

/* ---------- The reason line: only from what the app knows. Never a cause it cannot see. ---------- */
export const NO_CAUSE = 'No clear physical cause. How are you feeling?';
// The same pattern the illness rule uses (js/brain-rules.js safety.illness), in the same careful words: a pattern, no label.
export const ILL_PATTERN = 'Wrist temperature and resting heart rate are both above your normal. That pattern can come with illness';
const CYCLE_OK = ['observed', 'logged', 'confirmed', 'personal', 'high', 'moderate'];
/**
 * @param bl   scoreOf() result
 * @param o    { signals, ctx, S, now, fired: [rule ids] }
 * @returns [{ id, text, private? }] most important first; [] when the score is low or unknown.
 *          When it is moderate or higher and nothing is known: one entry { id: 'none', text: NO_CAUSE, ask: true }.
 */
export function reasons(bl, { signals: sig = {}, ctx = {}, S = {}, now = Date.now(), fired = [] } = {}) {
  if (bl?.status !== 'ok' || bl.level === 'low') return [];
  const out = [], today = dayKey(now), yest = addDays(today, -1);
  if (fired.includes('safety.illness')) out.push({ id: 'illness', text: ILL_PATTERN });
  else if (sig.ill) out.push({ id: 'ill-said', text: 'You said you feel ill today' });
  else if (sig.illReturn) out.push({ id: 'ill-return', text: `Day ${sig.illReturn.value} back after feeling ill` });
  const hard = (S.loads || []).filter(l => l?.at && dayKey(l.at) === yest && +l.rpe >= BL.hardRpe);
  if (hard.length) out.push({ id: 'hard-session', text: `A hard session yesterday (effort ${Math.max(...hard.map(l => +l.rpe))} out of 10)` });
  else if (sig.acwr?.value > BL.loadUp) out.push({ id: 'load-up', text: `Training load is up this week (${sig.acwr.pct}% above your last 3 weeks)` });
  const sl = sig.sleep, slPart = bl.parts.find(p => p.key === 'sleep' && p.measured);
  // Under 6 hours, or an hour or more under her usual.
  if (sl && (sl.value < BL.shortSleepH || (slPart && slPart.z >= 1 && sl.dev <= -1))) out.push({ id: 'short-sleep', text: `Short sleep last night (${hm(sl.value)})` });
  // Cycle: only for someone who logs her cycle, only in the second half (where the research is), and only on her phone.
  if (ctx.cycleOn && ctx.natural && sig.cycle?.value === 'luteal' && CYCLE_OK.includes(sig.cycle.evidence))
    out.push({ id: 'cycle', private: true, text: 'You are likely in the second half of your cycle, when resting heart rate and wrist temperature often run a little higher' });
  if (sig.ramadan?.fasting) out.push({ id: 'ramadan', text: 'Fasting today' });
  if (sig.heat && sig.heat.value !== 'outdoor') out.push({ id: 'heat', text: sig.heat.value === 'extreme' ? 'Extreme heat' : 'Hot weather' });
  if (sig.wakeShift || sig.travel) out.push({ id: 'travel', text: 'Travel or a body clock off its usual time' });
  return out.length ? out.slice(0, 3) : [{ id: 'none', text: NO_CAUSE, ask: true }];
}

/* ---------- History (phone only) and the 3-of-5 check ---------- */
/** S.dayBrain.bodyLoad.days: { 'YYYY-MM-DD': { s: score, l: level, m: mode } }. Unknown days are simply absent. */
export function remember(S, bl, day) {
  const st = ((S.dayBrain ||= {}).bodyLoad ||= {}), days = (st.days ||= {});
  if (bl?.status === 'ok') days[day] = { s: bl.score, l: bl.level, m: bl.mode }; else delete days[day];
  const cut = addDays(day, -BL.keepDays);
  for (const k of Object.keys(days)) if (k < cut) delete days[k];
  return days;
}
const isHigh = l => l === 'high' || l === 'very high';
/**
 * High on 3 of the last 5 days, today included and today itself high. Days with no score are unknown: they never count
 * as high and never as low. Pure.
 * @returns { run: boolean, high: n, known: n }
 */
export function highRun(days, today, bl) {
  let high = 0, known = 0;
  for (let i = 0; i < BL.run.days; i++) {
    const l = i === 0 ? (bl?.status === 'ok' ? bl.level : null) : days?.[addDays(today, -i)]?.l;
    if (l) { known++; if (isHigh(l)) high++; }
  }
  return { run: bl?.status === 'ok' && isHigh(bl.level) && high >= BL.run.high, high, known };
}

/** The ONLY thing a coach may see: one word. Never the score, the parts, the reasons or which version it came from. */
export function coachLevel(bl) {
  if (bl?.status !== 'ok') return null;
  return bl.level === 'very high' ? 'high' : bl.level;
}

/** A plain line for the brain's "why": "Body stress high on 3 of the last 5 days". */
export const runSay = r => `${NAME.toLowerCase()} high on ${r.high} of the last ${BL.run.days} days`;
/** One paragraph for the "How this is worked out" fold. */
export function howText(mode) {
  const from = mode === 'checkin'
    ? 'It compares this morning\'s four check-in answers (and the sleep hours you typed) with your own usual answers.'
    : 'It compares last night\'s HRV, resting heart rate, sleep length and wrist temperature with your own normal from the last 28 days. HRV and resting heart rate count the most; wrist temperature only counts when it is clearly raised.';
  return `${from} The further from your normal, the higher the number. It reflects physical strain on the body: training, short sleep, illness, heat, cycle phase, alcohol and sometimes mental stress. It cannot tell which of these it is, so it is not a measure of mental stress. Anything not measured is left out, never guessed. The way the parts are combined is our own and has not been tested in a study.`;
}
export const NOT_MEDICAL = 'Not a medical test.';
