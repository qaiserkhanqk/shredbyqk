// Plan-ahead windows (added 22 Dec 2026, five-star roadmap: docs/roadmap/cycle.md). Flag `planAhead`, default OFF.
//
// What it is: rough windows for the period AFTER next and the one after that, so she can look a couple of months
// ahead (travel, an exam, a competition). Clue and Flo both show several cycles ahead; they show days, this shows
// windows that get wider the further ahead they are.
// What it is not: a fertility or ovulation estimate, and not something to use for contraception or for timing a
// pregnancy. It says nothing about any day except "a period may start around here".
//
// Method, in full:
//   centre_k = last start + k × her typical cycle length (the same median the next-period estimate uses)
//   half_k   = half_1 × √( (k + k²·c/n) / (1 + c/n) )
// where half_1 is the calibrated half-width of the next-period range (predict.js rangeHalfWidth, set on real
// Marquette cycles), n is how many cycles the estimate used, and c = π/2.
// [J] The widening rule is a JUDGEMENT, not a published or measured figure: it assumes her cycle lengths vary
// independently of each other (so k cycles carry k times the variance of one) and adds the error of estimating her
// typical length from n cycles (the variance of a sample median is about π/2 · σ²/n for bell-shaped data), which
// counts k times over because every one of the k cycles is predicted with the same typical length. It has been
// checked on SIMULATED cycles only (tools/cycle-window-sim.mjs), never on real ones, which is why it is behind a
// switch and says so on screen. It under-covers for a woman whose cycle length is drifting (see the simulation).
// Pure functions: no storage, no DOM, nothing sent anywhere.
import { addDays, human } from './dates.js';
import { rangeHalfWidth } from './predict.js';

export const AHEAD_VERSION = 'plan-ahead-0.1.0';
export const AHEAD = Object.freeze({ MAX_PERIODS: 2, MIN_CYCLES: 3, MEDIAN_VAR: Math.PI / 2 });
export const AHEAD_NOTE = 'Rough windows, wider the further ahead. They move as soon as your next period is logged. Checked on simulated cycles only, not on real ones. Not for contraception or for planning a pregnancy.';

/** How much wider than the next-period range the k-th period's window is (k = 1 gives 1). */
export const widen = (k, n, c = AHEAD.MEDIAN_VAR) => Math.sqrt((k + k * k * c / n) / (1 + c / n));

/**
 * @param est the result of predict.js estimateNext(s, today)
 * @returns {Array<{k, from, to, typical, text}>} windows for periods 2..(1 + count) from her last logged start; []
 *          when there is nothing honest to say (fewer than 3 usable cycles, no range, overdue, paused or stale).
 */
export function aheadWindows(est, { count = AHEAD.MAX_PERIODS } = {}) {
  if (!est || !['estimate', 'variable'].includes(est.status) || !est.rangeStart || est.overdue) return [];
  const n = est.lengths?.length || 0; if (n < AHEAD.MIN_CYCLES) return [];
  const half = rangeHalfWidth(est.lengths), med = est.median, out = [];
  for (let k = 2; k <= 1 + Math.min(count, AHEAD.MAX_PERIODS); k++) {
    const h = half * widen(k, n), from = addDays(est.lastStart, Math.round(k * med - h)), to = addDays(est.lastStart, Math.round(k * med + h));
    out.push({ k, from, to, typical: addDays(est.lastStart, Math.round(k * med)), text: `${k === 2 ? 'The period after next' : 'The one after that'}: some time between ${human(from)} and ${human(to)}.` });
  }
  return out;
}
