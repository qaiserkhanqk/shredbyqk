// Vitamins and minerals week by week (five-star roadmap batch 4: micronutrients, 25 Dec 2026). Pure: no DOM, no
// storage. Unit test: tests/micros-trend.test.mjs. Screen: js/micros-ui.js.
//
// Why: the card showed one day or the last 7 days. Cronometer charts a nutrient over months. A member who has changed
// what she eats could not see whether her iron figure moved.
//
// SWITCH: launch switch `microsTrend` (js/launch-flags.js), OFF by default. Off: the card is exactly as before.
//
// What it does: the last 4 or 12 weeks, each week being 7 days counted back from the day in view (week 1 ends on that
// day). Each week is worked out by js/micros.js weekMicros(), so every rule of the 7-day average holds for every
// week, with nothing new:
//  - only complete food days count (js/fooddays.js), and a week needs 3 of them (WEEK_MIN_DAYS). A week with fewer
//    has NO figure: it is shown as "too few days", never as a low bar;
//  - a nutrient needs figures for 60% of that week's logged energy (MIN_SHARE), else "not in our data" for that week;
//  - under 90% (PARTIAL_UNDER) the week's figure is "at least".
// It draws no line of best fit and gives no verdict ("better", "worse"): weeks with different coverage cannot be
// compared that closely, and a food log cannot show what the body absorbed.
import { NUTRIENTS, PARTIAL_UNDER, WEEK_MIN_DAYS, weekMicros } from './micros.js';
import { MAIN } from './micros-main.js';

export const TREND_SPANS = Object.freeze([4, 12]); // [J] a month and a quarter, the two spans a coach reviews
const DAY = 864e5;
const round = v => (v >= 100 ? Math.round(v) : v >= 10 ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100);
const NU = Object.fromEntries(NUTRIENTS.map(n => [n.key, n]));

/**
 * @param log   S.food.log
 * @param o     { now, incomplete, target, weeks: 4 | 12 }
 * @returns { weeks: [{ ago (0 = the week ending on `now`), days, enough, n }] oldest first, withFigures, span }
 */
export function trendMicros(log = [], { now = Date.now(), incomplete = {}, target = null, weeks = 4 } = {}) {
  const span = TREND_SPANS.includes(+weeks) ? +weeks : TREND_SPANS[0], out = [];
  for (let i = span - 1; i >= 0; i--) {
    const w = weekMicros(log, { now: now - i * 7 * DAY, incomplete, target });
    out.push({ ago: i, days: w.days, enough: !!w.enough, n: w.enough ? w.n : null });
  }
  return { weeks: out, withFigures: out.filter(w => w.enough).length, span };
}

/**
 * One row per main nutrient: { key, label, unit, ref, points: [{ ago, state, amount, pct, partial }], shown, first, last }.
 * state: 'few' (too few complete days that week), 'gap' (the food could not be read for this nutrient), 'shown'.
 * pct is the share of the reference amount, capped at 100 for the bar. first / last: the earliest and latest shown points.
 */
export function trendRows(trend, reference, { keys = MAIN } = {}) {
  return keys.map(key => {
    const nu = NU[key], ref = reference?.ref?.[key] ?? null;
    const points = (trend?.weeks || []).map(w => {
      if (!w.enough) return { ago: w.ago, state: 'few', amount: null, pct: null, partial: false };
      const x = w.n?.[key];
      if (!x?.shown) return { ago: w.ago, state: 'gap', amount: null, pct: null, partial: false };
      return { ago: w.ago, state: 'shown', amount: round(x.amount), pct: ref ? Math.min(100, Math.round(x.amount / ref * 100)) : null, partial: x.share < PARTIAL_UNDER };
    });
    const shown = points.filter(p => p.state === 'shown');
    return { key, label: nu.label, unit: nu.unit, ref, raw: !!nu.raw, points, shown: shown.length, first: shown[0] || null, last: shown[shown.length - 1] || null };
  });
}

/** "This week", "1 week ago", "3 weeks ago". */
export const weekName = ago => (ago === 0 ? 'this week' : ago === 1 ? '1 week ago' : `${ago} weeks ago`);
/** One point in words, for the list under the bars and for screen readers. */
export function pointText(p, unit) {
  if (p.state === 'few') return 'too few days';
  if (p.state === 'gap') return 'not in our data';
  return `${p.partial ? 'at least ' : ''}${p.amount} ${unit}`;
}
/** "3 of 4 weeks have enough complete food days for a figure. A week needs 3." */
export function trendLine(trend) {
  if (!trend?.weeks?.length) return '';
  if (!trend.withFigures) return `None of the last ${trend.span} weeks has ${WEEK_MIN_DAYS} complete food days yet, so there is nothing to show. A day you marked as not fully logged is left out.`;
  return `${trend.withFigures} of the last ${trend.span} weeks have enough complete food days for a figure. A week needs ${WEEK_MIN_DAYS}; a week with fewer is left empty, never shown as a small number.`;
}
export const TREND_NOTE = 'Each bar is one week: the average of that week\'s complete food days against the reference amount; a full bar is at or above it. Weeks are counted back from the day you are looking at. This is your food log, not a medical test.';
