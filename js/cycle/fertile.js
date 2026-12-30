// Estimated fertile days (QK, 29 Dec 2026: "I want you to show the fertile days"). This replaces the earlier rule that
// Cycle never shows them. Pure: no storage, no DOM, nothing sent anywhere. Reasons and sources: docs/cycle-logic.md, section 7.
//
// What it is: a range worked out from her own logged period dates. Six "most likely" days, and the wider days it could
// be. What it is not: a confirmed ovulation, contraception, or a promise about pregnancy. A day outside the range is
// never called safe: any day can be fertile, and the screen says so wherever the days are drawn.
//
// Method:
//   ovulation  = expected next start − LUTEAL days (a finished cycle uses the real next start)
//   most likely = the 5 days before it and the day itself (Wilcox 1995)
//   possible    = the same, wider on both sides by 1.28 × the spread of the days after ovulation between women,
//                 joined for the current cycle with the 80% half-width of her next-period estimate (predict.js)
import { addDays, diffDays, localDate, deviceTimeZone } from './dates.js';
import { looksIrregular } from './status.js';
import { cycles } from './model.js';
import { estimateNext, rangeHalfWidth } from './predict.js';

export const FERTILE = Object.freeze({
  LUTEAL: 13,        // mean days after ovulation: 12.4 (Bull 2019, 612,613 cycles) and 13.7 (Faust 2019). [J] rounded between them
  LUTEAL_SD: 2.55,   // from the 7 to 17 day 95% interval in Bull 2019
  Z80: 1.2816,
  BEFORE: 5,         // Wilcox 1995: conception only in the six days ending on ovulation day
  MAX_HALF: 6,       // [J] a next-period estimate wider than this either side says too little about fertile days
  MIN_LENGTH: 21, MAX_LENGTH: 45, // [J] finished cycles outside this get no fertile days
  MIN_CYCLES: 2,     // [J] finished cycles needed, and again after hormones, a pregnancy or a birth (the app's own rule after a birth)
});
export const FERTILE_NOTE = 'Estimated from your dates. Any day can be fertile. Not contraception.';
const NATURAL = ['no', 'copperIud'];
const CHANGES = ['hormonalContraception', 'pregnant', 'postpartum', 'perimenopause'];

/** The day the last thing that stops or shifts ovulation ended, or null. A tick undone the same day is a slip, not a change. */
export function changedOn(s) {
  // naturalSince (status.js applySetup, restore.js): "Other" contraception changed to none, and what an exported file said.
  const out = [s.setup?.naturalSince, s.postpartum?.birthDate, ...(s.pregnancies || []).map(p => p.endDate)], on = {}, tz = deviceTimeZone();
  for (const e of s.situationLog || []) {
    if (!CHANGES.includes(e.key)) continue; const t = Date.parse(e.at), day = Number.isFinite(t) ? localDate(t, tz) : null; if (!day) continue;
    if (e.on) on[e.key] ??= day; else { if (on[e.key] !== day) out.push(day); delete on[e.key]; }
  }
  return out.filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d || '')).sort().at(-1) || null;
}
const around = (start, ovulation, wide) => ({ likely: { from: addDays(ovulation, -FERTILE.BEFORE), to: ovulation }, possible: { from: [start, addDays(ovulation, -FERTILE.BEFORE - wide)].sort().at(-1), to: addDays(ovulation, wide) } });

/**
 * @param cst her status (status.js statusFor; without topics when she hides them)
 * @param o { adult: true only when the app knows she is 18 or over, hide: "Hide estimates", elsewhere: another screen of
 *   the app was told of a pregnancy, a birth, breastfeeding, perimenopause, menopause or PMOS }
 * @returns {{ status: 'shown'|'ask'|'few'|'vary'|'late'|'test'|'other'|'off', current: range|null, past: range[] }}
 *   range = { start, likely: {from, to}, possible: {from, to} }. 'ask': the contraception question is not answered yet. 'late', 'test', 'other', 'few' and 'vary' each have a line of their own.
 */
export function fertileDays(s, today, cst, { adult = false, hide = false, elsewhere = false } = {}) {
  const none = status => ({ status, current: null, past: [] });
  if (!adult || hide || elsewhere || !cst?.show?.fertileWindow || cst.paused) return none('off');
  const starts = s.periods.map(p => p.start), c = s.setup?.contraception;
  if (['irregular', 'none'].includes(s.setup?.regularity) || looksIrregular(starts, today)) return none('vary'); // a thyroid status hides this in status.js ORDER
  if (s.situation?.other) return none('vary'); // [J] a condition or medicine that affects her cycle: no guess
  if (starts.length <= FERTILE.MIN_CYCLES) return none('few');
  if (!c) return none('ask');
  if (!NATURAL.includes(c)) return none('other'); // "Other" may hold hormones
  const since = changedOn(s), own = since ? { ...s, periods: s.periods.filter(p => p.start >= since) } : s;
  const past = cycles(own).filter(x => x.usable && x.nextStart <= today && x.length >= FERTILE.MIN_LENGTH && x.length <= FERTILE.MAX_LENGTH)
    .map(x => ({ start: x.start, ...around(x.start, addDays(x.nextStart, -FERTILE.LUTEAL - 1), Math.round(FERTILE.Z80 * FERTILE.LUTEAL_SD)) }));
  const est = estimateNext(own, today), n = est.lengths?.length || 0;
  if (est.status === 'too_variable') return none('vary');
  if (est.status === 'stale' || est.overdue) return none('late'); // it may mean a late ovulation: nothing to draw
  if (!est.rangeStart || n < FERTILE.MIN_CYCLES) return none('few');
  const half = rangeHalfWidth(est.lengths), length = Math.round(est.median);
  if (half > FERTILE.MAX_HALF || length < FERTILE.MIN_LENGTH || length > FERTILE.MAX_LENGTH) return none('vary');
  const wide = Math.round(Math.hypot(half, FERTILE.Z80 * FERTILE.LUTEAL_SD));
  const current = { start: est.lastStart, length, ...around(est.lastStart, addDays(est.lastStart, length - FERTILE.LUTEAL - 1), wide) };
  // Her own positive ovulation test this cycle, outside the likely days, says more than the dates: they step back.
  if (Object.entries(s.days).some(([d, v]) => v?.lh === 'positive' && d >= est.lastStart && d <= today && (d < current.likely.from || d > current.likely.to))) return { status: 'test', current: null, past };
  return { status: 'shown', past, current };
}
/** Every range to draw. */
export const fertileRanges = f => (f ? [...f.past, ...(f.current ? [f.current] : [])] : []);
/** 'likely' | 'possible' | null for one day. */
export const fertileOn = (date, ranges = []) => { let hit = null; for (const r of ranges) { if (date >= r.likely.from && date <= r.likely.to) return 'likely'; if (date >= r.possible.from && date <= r.possible.to) hit = 'possible'; } return hit; };

/** Which part of the cycle today is, estimated: 'period' | 'before' | 'fertile' | 'possible' | 'after' | null. bleeding: her period is on.
 *  On a possible day it never says "before" or "after": that could read as safe. */
export function partToday(f, today, bleeding = false) {
  if (bleeding) return 'period';
  const c = f?.current; if (!c || today < c.start) return null;
  if (today >= c.likely.from && today <= c.likely.to) return 'fertile';
  if (today >= c.possible.from && today <= c.possible.to) return 'possible';
  return today < c.likely.from ? 'before' : 'after';
}
/** The current cycle as four lengths for the picture, in days; null when nothing is estimated. */
export function cycleParts(f, periodDays) {
  const c = f?.current; if (!c) return null;
  const before = diffDays(c.start, c.likely.from), period = Math.min(Math.max(1, Math.round(periodDays || 5)), before), fertile = FERTILE.BEFORE + 1; // 5 when she has not logged two ends: a drawing size only
  return before < 1 ? null : { period, before: before - period, fertile, after: c.length - before - fertile, length: c.length };
}
