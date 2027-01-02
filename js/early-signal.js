// The early signal (1 Jan 2027; QK: switched on). A small change from the member's own normal in two of three night signs
// (resting heart rate, HRV, wrist temperature), two nights running, OFFERS an easier day. Softer than safety.illness in
// js/brain-rules.js, which is untouched and always wins. It never holds a session, never names a cause, never says
// anyone is or will be ill, and never leaves the phone.
//   Direction [R]: heart rate up and HRV down around an infection (Natarajan 2020, doi 10.1038/s41746-020-00363-7), read
//   against the person's own baseline (Mishra 2020, doi 10.1038/s41551-020-00640-6). Stress, alcohol and travel set off
//   the same alerts (Alavi 2022, doi 10.1038/s41591-021-01593-2), so the card gives no cause.
//   Every size and count below is a judgement [J]: no study gives a limit for this use. Nobody has reviewed them yet:
//   docs/clinical-review/early-signal.md.
import { addDays } from './health.js';
import { BASE_DAYS, MIN_BASE, baselineOf } from './brain-signals.js';

export const EARLY = Object.freeze({
  nights: 2, signs: 2, z: 1.25,                                // [J] at 1, well made-up people were asked too often
  sdFloor: Object.freeze({ rhr: 2, hrv: 0.07, temp: 0.15 }),   // [J] the same floors as js/bodyload.js
  tempMin: 0.2,                                                // [J] °C
  // A natural cycle's second half raises heart rate and wrist temperature (Goodale 2019, doi 10.2196/13404). When that
  // cannot be ruled out, only a change clearly bigger than that counts [J].
  cycle: Object.freeze({ rhr: 4, hrvZ: 2, temp: 0.5 }), cycleAge: 55,
  quietDays: 3,                                                // [J] after an answer
});
const SIGNS = Object.freeze({ rhr: { shift: 1, up: true }, hrv: { shift: 0, log: true }, temp: { shift: 0, up: true } });

/** Is one sign off its normal on every one of the last nights? null = cannot tell (a gap, a new device, too few nights). */
function off(key, rows, last, strict) {
  const d = SIGNS[key], val = k => { const v = +rows?.[k]?.value; return Number.isFinite(v) && v > 0 ? (d.log ? Math.log(v) : v) : null; };
  let end = addDays(last, d.shift);
  if (key === 'rhr' && val(end) == null) end = addDays(end, -1); // the watch often writes today's figure later in the day
  const days = Array.from({ length: EARLY.nights }, (_, i) => addDays(end, -i)), src = rows?.[end]?.source;
  if (days.some(k => val(k) == null || rows[k].source !== src)) return null;
  const from = addDays(end, -EARLY.nights - BASE_DAYS + 1), until = days[days.length - 1];
  const base = baselineOf(Object.keys(rows).filter(k => k >= from && k < until && rows[k]?.source === src && val(k) != null).map(val), MIN_BASE.health);
  if (!base) return null;
  const sd = Math.max(base.sd, EARLY.sdFloor[key]);
  return days.every(k => {
    const dev = (val(k) - base.mean) * (d.up ? 1 : -1), z = dev / sd;
    if (z < EARLY.z - 1e-9 || (key === 'temp' && dev < EARLY.tempMin - 1e-9)) return false;
    return !strict || (key === 'hrv' ? z >= EARLY.cycle.hrvZ : dev >= EARLY.cycle[key]);
  });
}
/** rows: { rhr, hrv, temp }, each { 'YYYY-MM-DD': { value, source } }. @returns { on, signs: [keys] } */
export function earlySignal(rows, today, { strict = false } = {}) {
  const signs = Object.keys(SIGNS).filter(k => rows?.[k] && off(k, rows[k], addDays(today, -1), strict) === true);
  return { on: signs.length >= EARLY.signs, signs };
}

/** From the brain's own gathered signals: a sign it does not use today (switched off, out of date, medicine) is not used here. */
export function earlyFor(S, { sig, ctx, today }) {
  if (ctx.minor || ctx.pregnant || ctx.hrMeds || sig.ill || sig.illReturn) return { on: false, signs: [] };
  const h = S.health?.data || {}, n = h.nightly || {}, p = S.profile || {};
  const rows = { rhr: sig.rhr && h.daily?.resting_hr, hrv: sig.hrv && (n.hrv_sdnn?.[sig.hrv.at] ? n.hrv_sdnn : n.hrv_rmssd), temp: sig.wristTemp && n.skin_temp };
  // Hormonal methods get no exception: some of them do not stop ovulation.
  const strict = p.sex !== 'male' && !(+p.age >= EARLY.cycleAge) && sig.cycle?.value !== 'menstrual';
  return earlySignal(rows, today, { strict });
}
