// Next-period estimate from the user's own confirmed period starts ONLY (the "dates-only baseline").
//
// Method, in full (shown to the user under "Why this estimate"):
//   1. Take the most recent usable cycles (up to RECENT = 6). A cycle is usable when both starts were logged,
//      the user did not mark a missed log in between, and the length is plausible or was confirmed.
//   2. Typical length = median of those cycles. The DATE shown = last start + that median.
//   3. The RANGE (since dates-only-2.0.0, the product owner's decision of 2026-11-26) = date ± RANGE.Z × s, rounded to
//      whole days, where s is her own cycle-to-cycle spread (SD of the same cycles) steadied by a population spread
//      (RANGE.POP_SD, worth RANGE.PRIOR_CYCLES cycles). Both numbers were set on the development group of real data
//      (Marquette, Fehring 2012) and checked on a held-out test group: the real next start fell inside 83.5% of the time
//      (80–85% at every history length). docs/design-comparison-marquette.md. This replaces the earlier
//      shortest-to-longest window, which held the real start only 20% of the time after one cycle (69% overall).
//      Issue 4 of 80ea40f required any interval to come from held-out validation data; this one does. It is still not
//      validated for this app's users or in a clinical study, and every result says so. With only 1–2 usable cycles it
//      is an EARLY estimate.
//   4. If the shortest and longest differ by more than VARIABLE days, the estimate is labelled "variable".
//      If they differ by more than TOO_VARIABLE days, no range is given: we offer a check-in instead.
// No population cycle length (such as 28 days) ever sets the date, no date is given before one completed cycle, and no
// ovulation day is assumed. The only population figure is RANGE.POP_SD, and it only sets the range's width.
// Parameter values are placeholders chosen for clarity, not tuned on data. VARIABLE = 9 echoes the
// upper end of the FIGO 2018 description of normal cycle-to-cycle variation (see docs/cycle-evidence-register.md).
import { addDays, diffDays, human } from './dates.js';
import { cycles, SITUATIONS, restartDate } from './model.js';

export const PARAMS = Object.freeze({ RECENT: 6, EARLY_MIN: 1, FULL_MIN: 3, VARIABLE: 9, TOO_VARIABLE: 20, STALE_FACTOR: 2 });
/** Calibrated range settings (set on the Marquette development group; see the method above). */
export const RANGE = Object.freeze({ Z: 1.2, POP_SD: 2.94, PRIOR_CYCLES: 3, TARGET: 0.8,
  source: 'Marquette menstrual cycle data (Fehring 2012), development group of 44 women; held-out test group of 100 women', heldOutCoverage: 0.835 });
// Wording qualified 2026-11-29 (docs/research/cycle-audit-2026-11-29.md, overclaim 1): the figure is said together with who it
// was measured on (one US research group of women with fairly regular cycles), never on its own.
export const MEASURED_ON = 'women with fairly regular cycles in one US study';
export const OUTSIDE_NOTE = `In a research dataset of real cycles (${MEASURED_ON}), about 8 in 10 next periods started inside a range like this. It has not been validated for you or in a clinical study, and your period may come earlier or later.`;
export const ALGORITHM_VERSION = 'dates-only-2.0.0'; // 2.0.0: calibrated range; 1.2.0: restart after a pregnancy; 1.1.0: no padding, overdue flag

const sd = xs => { if (xs.length < 2) return 0; const m = xs.reduce((a, b) => a + b, 0) / xs.length; return Math.sqrt(xs.reduce((a, v) => a + (v - m) ** 2, 0) / (xs.length - 1)); };
/** Half-width of the calibrated range for these cycle lengths (days, before rounding). */
export const rangeHalfWidth = (lengths, r = RANGE) => { const n = lengths.length; return r.Z * Math.sqrt(((n - 1) * sd(lengths) ** 2 + r.PRIOR_CYCLES * r.POP_SD ** 2) / (n - 1 + r.PRIOR_CYCLES)); };

// ---- Live range (2026-11-29): the range updates as the cycle goes on ----
// Once today is inside her range and no period has been logged, the days already passed are ruled out. The window
// is recalculated from today: "given that it hasn't started yet" (the idea in Li et al. 2021, JAMIA). Her cycle
// length is treated as roughly bell-shaped around her typical length, with the same spread the calibrated range
// uses. It is only given from the first day of her range to its last day: before that nothing has been ruled
// out, and after it a bell curve says "any moment now" with false confidence, so the app says "later than your
// recent cycles" instead. Checked on real cycles in tests/cycle-live-range.test.mjs and tools/live-range-eval.mjs.
const Z80 = 1.2816; // a bell curve holds 80% within ±1.2816 SD
const cdf = z => { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989422804 * Math.exp(-z * z / 2), p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z >= 0 ? 1 - p : p; };
const inv = p => { let lo = -8, hi = 8; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (cdf(m) < p) lo = m; else hi = m; } return (lo + hi) / 2; };
export const LIVE = Object.freeze({ TARGET: 0.8 });
/**
 * @param med typical cycle length (days), @param half half-width of the calibrated range (days), @param day days since the last start (today)
 * @returns { from, to, typical } as days after the last start, or null when nothing has been ruled out yet
 */
export function liveOffsets(med, half, day, target = LIVE.TARGET) {
  const sdev = half / Z80; if (!(sdev > 0) || day < Math.round(med - half) || day > Math.round(med + half)) return null;
  const Fa = cdf((day - 0.5 - med) / sdev); // it has not started before today
  if (Fa >= 0.999) return null;
  const q = p => med + sdev * inv(Fa + p * (1 - Fa));
  return { from: day, to: Math.max(day, Math.round(q(target))), typical: Math.max(day, Math.round(q(0.5))) };
}
const median = xs => { const a = [...xs].sort((x, y) => x - y), m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };

/**
 * @param s user state (only the user's own data)
 * @param today local date 'YYYY-MM-DD'; everything is computed as if nothing after it were known
 */
export function estimateNext(s, today, params = PARAMS) {
  const all = cycles(s);
  const starts = s.periods.map(p => p.start).filter(d => d <= today).sort();
  const lastStart = starts.at(-1) || null;
  const situations = Object.keys(s.situation || {}).filter(k => s.situation[k]);
  const notes = situations.map(k => SITUATIONS[k]?.note).filter(Boolean);
  const base = { algorithm: ALGORITHM_VERSION, lastStart, cycleDay: lastStart ? diffDays(lastStart, today) + 1 : null, excluded: all.filter(c => !c.usable), notes, situations };

  if (s.situation?.pregnant) return { ...base, status: 'paused', headline: 'Estimates are paused', detail: SITUATIONS.pregnant.note };
  const since = restartDate(s, today); // after a pregnancy, only cycles that start after it
  const used = all.filter(c => c.usable && c.nextStart <= today && (!since || c.start >= since)).slice(-params.RECENT);
  const lengths = used.map(c => c.length);
  if (!lastStart || lengths.length < params.EARLY_MIN) {
    return { ...base, status: 'none', used, lengths, headline: 'Not enough data yet',
      detail: since ? 'After a pregnancy, estimates start again from your periods since then. Periods can take weeks or months to come back, often longer while breastfeeding.' : starts.length < 2 ? 'Log at least two period start dates and we can describe your cycle length. Until then there is no estimate.' : 'Your logged cycles are marked for checking, so none can be used yet.' };
  }
  const min = Math.min(...lengths), max = Math.max(...lengths), med = median(lengths), spread = max - min;
  const sinceLast = diffDays(lastStart, today);
  if (sinceLast > params.STALE_FACTOR * Math.max(max, params.VARIABLE)) {
    return { ...base, status: 'stale', used, lengths, min, max, median: med, spread, headline: 'Your last logged start is a while ago',
      detail: 'If you have had periods since, log them. We will not estimate from old data.' };
  }
  if (spread > params.TOO_VARIABLE) {
    return { ...base, status: 'too_variable', used, lengths, min, max, median: med, spread, headline: 'Your cycles vary too much for a useful range',
      detail: `Your recent cycles were between ${min} and ${max} days. Instead of a guess, you can turn on a weekly check-in.` };
  }
  const early = lengths.length < params.FULL_MIN;
  const half = rangeHalfWidth(lengths);
  const rangeStart = addDays(lastStart, Math.round(med - half)), rangeEnd = addDays(lastStart, Math.round(med + half)), singleDate = rangeStart === rangeEnd;
  const typical = addDays(lastStart, Math.round(med));
  const status = early ? 'early' : spread > params.VARIABLE ? 'variable' : 'estimate';
  const overdue = today > rangeEnd; // past the end of the range shown to her
  // Live range: from the first day of her range, with no period logged, the window is recalculated from today.
  const lo = !overdue ? liveOffsets(med, half, sinceLast) : null;
  const live = lo ? { from: addDays(lastStart, lo.from), to: addDays(lastStart, lo.to), typicalDate: addDays(lastStart, lo.typical), day: sinceLast + 1,
    text: lo.from === lo.to ? `Updated today: no period logged yet, so it is most likely today, ${human(addDays(lastStart, lo.from))}.` : `Updated today: no period logged yet, so the likely window is now today to ${human(addDays(lastStart, lo.to))}, most likely around ${human(addDays(lastStart, lo.typical))}.` } : null;
  const n = lengths.length, plural = n === 1 ? 'cycle' : 'cycles';
  const when = singleDate ? `on ${human(rangeStart)}` : `between ${human(rangeStart)} and ${human(rangeEnd)}`;
  const history = early
    ? `From ${n} ${plural} only (${lengths.join(' and ')} days): most likely around ${human(typical)}, ${when}. With so few cycles, the range is wider.`
    : min === max
      ? `Your last ${n} cycles were all ${min} days long: most likely around ${human(typical)}, ${when}.`
      : `Your last ${n} cycles were between ${min} and ${max} days long (typical: ${med}): most likely around ${human(typical)}, ${when}${status === 'variable' ? '. Your cycles vary a lot' : ''}.`;
  const detail = `${overdue ? 'Your period hasn\'t been logged yet and it is later than the range below. ' : ''}${history} ${OUTSIDE_NOTE}`;
  const headline = overdue ? 'Later than your recent cycles' : status === 'variable' ? 'Variable cycles' : early ? 'Early: from very few cycles' : 'From your past cycles';
  return { ...base, status, used, lengths, min, max, median: med, spread, rangeStart, rangeEnd, singleDate, overdue, beyondRange: overdue, inRange: today >= rangeStart && today <= rangeEnd,
    typicalDate: typical, live, calibrated: true, intervalSource: 'calibrated-80', calibration: { method: 'own spread steadied by population spread', z: RANGE.Z, popSd: RANGE.POP_SD, priorCycles: RANGE.PRIOR_CYCLES, target: RANGE.TARGET, source: RANGE.source, heldOutCoverage: RANGE.heldOutCoverage },
    headline, detail };
}

/** Typical period length (days) from periods with a logged end. Null when fewer than 2. */
export function typicalPeriodLength(s) {
  const ls = s.periods.filter(p => p.end).map(p => diffDays(p.start, p.end) + 1);
  return ls.length >= 2 ? median(ls) : null;
}

export const DISCLAIMER = 'The date comes only from your own logged periods. The range around it is set so that, in a research dataset of real cycles (women with fairly regular cycles in one US study), about 8 in 10 next periods started inside it. That figure is not known for very variable cycles, after a pregnancy or around the menopause. It is not a guaranteed date and has not been clinically validated. Your period can come earlier or later. It cannot be used for contraception or to detect pregnancy.';
