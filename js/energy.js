// Energy balance: how much the person really burns a day, worked out from their own food log and weight trend
// (the idea behind MacroFactor's expenditure estimate; this is our own implementation, 14 Dec 2026 5/5 work (food)).
//
//   burn per day ≈ average intake per day − (change in trend weight per day × 7,700 kcal per kg)
//
// 7,700 kcal per kg is an APPROXIMATION: it is the energy in a kilo of body fat tissue. Real weight change is a mix of
// fat, lean tissue, water and glycogen, so the true figure for a given person and week differs (Hall 2008: it drifts
// with body fat and the size of the deficit). Over 2–4 weeks the water swings mostly wash out, which is why the window
// is 14–28 days and never one week.
//
// Trend weight: an exponentially weighted straight-line fit through the weigh-ins in the window. Recent weigh-ins
// count more (half-life HALF_LIFE_DAYS), and because it is a fitted line rather than a running average it does not lag
// behind a steady loss or gain. Intake days are weighted the same way, so both halves describe the same weeks.
//
// Quality gate (unknown stays unknown, never a guess): only FULL days count, by the one rule in js/fooddays.js (food
// logged, not marked "I didn't log everything", and enough to look like a whole day; the week grid reads the same rule); at least MIN_DAYS such days in the window; at least MIN_WEIGHINS
// weigh-ins spanning MIN_SPAN_DAYS days or more. Otherwise { known: false, reason }.
//
// Thin data: the log-based figure is blended with the formula estimate (Mifflin-St Jeor × activity, js/nutrition.js
// maintenance) by Bayesian shrinkage. Each is treated as a normal estimate with its own uncertainty; the blend weights
// them by 1/variance. With few days or noisy weigh-ins the data's uncertainty is large and the result stays near the
// formula; with 4 weeks of steady logging the data dominates. The band is the blend's 90% range (±1.645 sd).
//
// BACK-TESTED 14 Dec 2026 (tools/energy-backtest.mjs, docs/research/energy-backtest-2026-12-14.md) on simulated people
// with a known burn (Hall 2011 body-weight model). Four changes came out of it:
//   1. LONGER MEMORY. The 28-day figure stopped improving after week 4. The window now grows to 6, 8 or 12 weeks when
//      the log allows, picking the length with the smallest expected error: a longer window reads the weight trend far
//      more precisely, but the burn may have drifted inside it (DRIFT_SD_PER_DAY). Recent days still count most.
//   2. EVERY DAY OF THE WEEK COUNTS ONCE. People skip logging on some days more than others (weekends, big meals out),
//      so the plain average of logged days leaned low. Intake is now the average of the seven weekday averages; a
//      weekday with nothing logged takes the overall average.
//   3. GAPS. Unlogged days widen the range. A full week or more with nothing logged cuts the window: only the days
//      after it count, and if that leaves under two weeks there is no fresh estimate (unknown, never a guess).
//      MacroFactor's published rule (pause above 3 unlogged days in 7) was tested too: it gave no better accuracy
//      and halved how often patchy loggers got a figure, so the lighter rule is used.
//   4. HONEST NAME. With food left out of the log the figure is lower than the real burn by about what is left out
//      (20% left out → roughly 400 kcal). So it is described as "your burn as your log shows it". It is the right
//      figure for setting a target in the same logged calories; it is not a measurement of metabolism.
import { eatenEntries, classifyDay, marked, STATUS } from './fooddays.js'; // the one list of food eaten (26 Dec 2026, audit J11) and the one rule for a full day
// 29 Dec 2026: a breakfast-only day nobody marked used to count as a full day, so the burn read too low (one such day in
// six: about 270 kcal). Now it does not. On a phone that already has a food log the figure moves from the old one to the
// new one a little each day over EASE_DAYS [J], so it never jumps; `settled` is where it is going.
export const EASE_DAYS = 28;
const HIGH_TARGET = 8000; // above any target the app sets; only saves work, never decides a day on its own
const DAY = 864e5;
export const KCAL_PER_KG = 7700; // approximation: energy in 1 kg of body fat tissue (see above)
export const WINDOW_DAYS = 28, MIN_WINDOW_DAYS = 14, MIN_DAYS = 10, MIN_WEIGHINS = 3, MIN_SPAN_DAYS = 10;
export const HALF_LIFE_DAYS = 14;
// Gaps: a full week (GAP_DAYS) with nothing logged cuts the window (only the days after it count), and at least
// MIN_RECENT_14 of the last 14 days must be logged. MacroFactor's published v3 rule (updates pause above three
// missing days in seven; macrofactor.com/expenditure-v3, read 14 Dec 2026) is kept as MAX_MISSING_7 for the back-test.
export const GAP_DAYS = 7, MIN_RECENT_14 = 5, MAX_MISSING_7 = 3;
// Longer windows tried when the log allows, and how much the true burn may move per day inside a window (one
// standard deviation, kcal; our judgement, chosen on the back-test's tuning set and checked on a held-out set).
export const LONG_WINDOWS = [42, 56, 84], DRIFT_SD_PER_DAY = 4;
// Formula (prior) uncertainty: predictive equations land within about ±10% for most adults, worse for some
// (Frankenfield 2005, PMID 15883556). 12% of the formula, at least 200 kcal, as one standard deviation.
export const PRIOR_SD_PCT = 0.12, PRIOR_SD_MIN = 200;
// The figure is the burn AS LOGGED, and most people leave some food out (12–20% on average against doubly labelled
// water: Subar 2003, PMID 12835280; Burrows 2019, PMID 31920966). The formula knows nothing about that, so its
// uncertainty as a guide to the as-logged burn is wider: another 10% (our judgement), added in quadrature.
export const UNLOGGED_SD_PCT = 0.10;
// Logged intake itself: portion guesses and the odd meal missed without ticking the box. ±5% (our judgement, set on
// the back-test's tuning set so that the stated 90% range held 85–95% of the time; was 8% before the back-test).
export const LOG_SD_PCT = 0.05;
// Unlogged days are not like logged days. MacroFactor reports its own guesses for unlogged days are off by about 13%
// on average (same page). We do not guess the days; we widen the range by this share of intake × the share of days unlogged.
export const MISSING_SD_PCT = 0.13;
// Day-to-day weight noise (water, salt, gut contents): never assume less than 0.4 kg per weigh-in.
export const WEIGH_SD_MIN = 0.4;
// A logged day under this share of the person's own middle day is probably missing a meal: it is pointed out, never removed.
export const LOW_DAY_SHARE = 0.5;
// Photo meals whose amount the AI answers disagreed on and the person never confirmed (entry.askPortion, js/food.js) are
// uncertain numbers. When they make up this share or more of the last 14 days' logged kcal, the burn estimate is not
// made, so an uncertain portion can't drive a calorie change (15 Dec 2026 audit, cross-system measurement quality).
// 20% is our judgement [J]; tune it on the weighed-meal study.
export const UNSURE_SHARE = 0.2;
// A figure outside this range means the inputs are wrong (a typo, a week of missing meals), not a body: unknown.
const PLAUSIBLE = [900, 6000];
const r10 = v => Math.round(v / 10) * 10;
const dayKeyOf = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };

/**
 * The full days in [from, to): [{ key, at (noon), kcal }]. targetFor(key): that day's calorie target, the one the week
 * grid judges it by. everyDay: the older rule (any unmarked day with food), only for easing from it (EASE_DAYS).
 */
export function completeDays(log = [], incomplete = {}, from, to, { targetFor = null, everyDay = false } = {}) {
  const by = new Map();
  for (const e of eatenEntries(log, to)) {
    if (e.at < from || e.at >= to) continue;
    const k = dayKeyOf(e.at); by.has(k) ? by.get(k).push(e) : by.set(k, [e]);
  }
  // A day that is full even against a very high target is full against any: only the unclear days need their own target worked out.
  const read = (key, list) => { const m = marked(incomplete, key), top = classifyDay(list, { marked: m, target: HIGH_TARGET }); return everyDay || !targetFor || top.status !== STATUS.UNCERTAIN || top.unknownNumbers ? (everyDay || targetFor ? top : classifyDay(list, { marked: m })) : classifyDay(list, { marked: m, target: targetFor(key) ?? null }); };
  return [...by.entries()].map(([key, list]) => ({ key, ...read(key, list) }))
    .filter(d => d.kcal > 0 && (everyDay ? d.status !== STATUS.PARTIAL && !d.unknownNumbers : d.status === STATUS.COMPLETE)) // a food without calories: the day's total is unknown, so it is not a full day
    .map(({ key, kcal }) => ({ key, at: Date.parse(key + 'T12:00'), kcal })).sort((a, b) => a.at - b.at);
}

// 95th percentile of Student's t over the normal's 1.645, by degrees of freedom (table values).
const T95 = [0, 6.314, 2.920, 2.353, 2.132, 2.015, 1.943, 1.895, 1.860, 1.833, 1.812, 1.796, 1.782, 1.771, 1.761, 1.753, 1.746, 1.740, 1.734, 1.729, 1.725];
let T_ON = true; // back-test switch only
const tWiden = dof => (!T_ON ? 1 : (dof <= 20 ? T95[Math.max(1, Math.round(dof))] : dof <= 30 ? 1.70 : dof <= 60 ? 1.68 : 1.66) / 1.645);
/** Exponentially weighted straight line through weigh-ins: { slope (kg/day), level (kg at `now`), se (kg/day), n, spanDays } or null. */
export function trendLine(weights = [], now = Date.now(), halfLife = HALF_LIFE_DAYS) {
  const p = (weights || []).filter(w => w && +w.kg > 0 && Number.isFinite(+w.at) && w.at <= now).sort((a, b) => a.at - b.at);
  if (p.length < 2) return null;
  const lam = Math.LN2 / halfLife;
  const pts = p.map(w => ({ x: (w.at - now) / DAY, y: +w.kg, w: Math.exp(lam * (w.at - now) / DAY) }));
  const sw = pts.reduce((a, q) => a + q.w, 0);
  const mx = pts.reduce((a, q) => a + q.w * q.x, 0) / sw, my = pts.reduce((a, q) => a + q.w * q.y, 0) / sw;
  const sxx = pts.reduce((a, q) => a + q.w * (q.x - mx) ** 2, 0);
  if (!(sxx > 0)) return null;
  const slope = pts.reduce((a, q) => a + q.w * (q.x - mx) * (q.y - my), 0) / sxx;
  const level = my - slope * mx; // fitted value at x = 0 (now)
  // Residual scatter (weighted), floored: three weigh-ins can sit on a line by chance.
  const dof = Math.max(1, p.length - 2);
  const rss = pts.reduce((a, q) => a + q.w * (q.y - (level + slope * q.x)) ** 2, 0) / sw * p.length / dof;
  const sigma = Math.max(WEIGH_SD_MIN, Math.sqrt(rss));
  // Var(slope) for weighted least squares with per-point variance sigma²: Σw²(x−x̄)² σ² / (Σw(x−x̄)²)².
  // Few weigh-ins: the scatter itself is poorly known, so the range must be wider (Student's t in place of the normal
  // 1.645; standard statistics, added after the 14 Dec 2026 back-test showed the range too narrow with weekly weigh-ins).
  const se = sigma * Math.sqrt(pts.reduce((a, q) => a + q.w * q.w * (q.x - mx) ** 2, 0)) / sxx * tWiden(dof);
  return { slope, level, se, n: p.length, spanDays: (p[p.length - 1].at - p[0].at) / DAY };
}

/**
 * Average intake where every day of the week counts once (14 Dec 2026 back-test fix 2). days: [{ at, kcal }], recent days
 * weighted more (same half-life as the weight line). A weekday with nothing logged takes the overall weighted average.
 * Returns { intake, se (random part only), plain (the old plain weighted mean) }.
 */
export function weekBalancedIntake(days, ref, { balance = true, halfLife = HALF_LIFE_DAYS } = {}) {
  const lam = Math.LN2 / halfLife;
  const wd = days.map(d => ({ ...d, w: Math.exp(lam * (d.at - ref) / DAY), dow: new Date(d.at).getDay() }));
  const sw = wd.reduce((a, d) => a + d.w, 0), plain = wd.reduce((a, d) => a + d.w * d.kcal, 0) / sw;
  const varDay = wd.reduce((a, d) => a + d.w * (d.kcal - plain) ** 2, 0) / sw;
  const nEff = sw * sw / wd.reduce((a, d) => a + d.w * d.w, 0);
  if (!balance) return { intake: plain, plain, se: Math.sqrt(varDay / Math.max(1, nEff - 1)) };
  let intake = 0, v = 0;
  for (let dow = 0; dow < 7; dow++) {
    const g = wd.filter(d => d.dow === dow);
    if (!g.length) { intake += plain / 7; v += varDay / 49; continue; } // no day of this kind logged: the overall average, with a full day's scatter
    const gw = g.reduce((a, d) => a + d.w, 0), n = gw * gw / g.reduce((a, d) => a + d.w * d.w, 0);
    intake += g.reduce((a, d) => a + d.w * d.kcal, 0) / gw / 7; v += varDay / n / 49;
  }
  return { intake, plain, se: Math.sqrt(v * nEff / Math.max(1, nEff - 1)) };
}

// One window ending at `end` (a midnight): the log-and-trend figure with its uncertainty, or { reason }.
function block({ log, incomplete, weights, end, upto, win, T, how, long = false }) {
  let from = end - win * DAY;
  let days = completeDays(log, incomplete, from, end, how);
  // A run of GAP_DAYS or more unlogged days (after the first logged day) cuts the window: only what follows counts.
  if (T.gap && days.length) {
    let prev = Date.parse(days[0].key + 'T00:00'), cut = null;
    for (const d of [...days.slice(1), { key: dayKeyOf(end) }]) { const t = Date.parse(d.key + 'T00:00'); if (Math.round((t - prev) / DAY) - 1 >= GAP_DAYS) cut = t; prev = t; }
    if (cut != null) {
      if (long || (end - cut) / DAY < MIN_WINDOW_DAYS) return { days: days.filter(d => d.at >= cut).length, weighIns: 0, reason: 'recent' };
      from = cut; days = days.filter(d => d.at >= cut);
    }
  }
  // Weigh-ins on days tagged as pre-period (w.cyc) can read high: leave them out when the rest still pass the gate.
  const inWin = (weights || []).filter(w => w && +w.kg > 0 && w.at >= from && w.at <= upto);
  const plain = inWin.filter(w => !w.cyc);
  const spanOf = ws => ws.length ? (Math.max(...ws.map(w => w.at)) - Math.min(...ws.map(w => w.at))) / DAY : 0;
  const ws = plain.length >= MIN_WEIGHINS && spanOf(plain) >= MIN_SPAN_DAYS ? plain : inWin;
  const base = { days: days.length, weighIns: ws.length };
  if (days.length < MIN_DAYS) return { ...base, reason: 'days' };
  if (ws.length < MIN_WEIGHINS) return { ...base, reason: 'weighins' };
  if (spanOf(ws) < MIN_SPAN_DAYS) return { ...base, reason: 'span' };
  const halfLife = win / 2; // 14 days for the usual 28-day window
  const line = trendLine(ws, upto, halfLife);
  if (!line) return { ...base, reason: 'span' };
  const bal = weekBalancedIntake(days, upto, { balance: T.balance, halfLife });
  // Share of days with nothing usable logged (counted from the first logged day: a new user isn't "missing" the weeks before they started).
  const span = Math.max(days.length, Math.round((end - Date.parse(days[0].key + 'T00:00')) / DAY));
  if (long && (span < win - 6 || spanOf(ws) < win - 10)) return { ...base, reason: 'short' }; // a longer window needs the history to fill it
  const missing = Math.max(0, 1 - days.length / span);
  const fromLog = bal.intake - line.slope * KCAL_PER_KG; // intake minus kcal a day going into (or out of) body stores
  // Uncertainty: the part that shrinks with more data (scatter, trend, possible drift inside the window)…
  const varRand = bal.se ** 2 + (line.se * KCAL_PER_KG) ** 2 + (T.drift * win / 3) ** 2;
  // …and the part that does not (logging habits, unlogged days).
  const varSys = (T.logSd * bal.intake) ** 2 + (T.missSd * missing * bal.intake) ** 2;
  const sorted = days.map(d => d.kcal).sort((a, b) => a - b), median = sorted[Math.floor(sorted.length / 2)];
  return { ...base, fromLog, varRand, se: Math.sqrt(varRand + varSys), intake: bal.intake, line, missing, win, spanDays: spanOf(ws), lowDays: days.filter(d => d.kcal < LOW_DAY_SHARE * median).map(d => d.key) };
}

/**
 * The person's daily energy expenditure, as their log and weight trend show it.
 * o: { log, incomplete, weights, formulaTdee, now, windowDays, targetFor (completeDays), fullDayFrom (ms: the day this
 *      phone began to count full days only; the figure eases from there) }  (tune: back-test only, tools/energy-backtest.mjs)
 * Returns { known: true, kcal, band: [lo, hi], fromLog, formula, weightOnLog, intake, perWeek, trendKg, days, weighIns, spanDays, windowDays,
 *           weeksUsed, missingShare, lowDays, basis: 'as-logged' }
 * or { known: false, reason: 'days'|'recent'|'weighins'|'span'|'implausible'|'unsure', days, weighIns }.
 */
export function estimateExpenditure(o = {}) {
  const { fullDayFrom = null, formulaTdee = null, now = Date.now() } = o, next = estimate(o), left = +fullDayFrom > 0 ? 1 - (now - fullDayFrom) / (EASE_DAYS * DAY) : 0;
  if (!(left > 0)) return next;
  const was = estimate({ ...o, everyDay: true }); if (!was.known) return next;
  const a = Math.min(1, left), f = +formulaTdee > 0 ? +formulaTdee : null, to = next.known ? next : { ...was, days: next.days, kcal: f ?? was.kcal, band: f ? was.band.map(v => v - was.kcal + f) : was.band }; // too few full days: back to the formula, which is what an unknown burn uses
  const mix = (x, y) => r10(x * a + y * (1 - a));
  return { ...to, kcal: mix(was.kcal, to.kcal), band: [mix(was.band[0], to.band[0]), mix(was.band[1], to.band[1])], settled: r10(to.kcal) };
}
function estimate({ log = [], incomplete = {}, weights = [], formulaTdee = null, now = Date.now(), windowDays = WINDOW_DAYS, tune = null, targetFor = null, everyDay = false } = {}) {
  const how = { targetFor, everyDay };
  const T = { logSd: LOG_SD_PCT, missSd: MISSING_SD_PCT, priorSd: Math.hypot(PRIOR_SD_PCT, UNLOGGED_SD_PCT), drift: DRIFT_SD_PER_DAY, long: LONG_WINDOWS, balance: true, recent: 'ours', gap: true, tWiden: true, ...(tune || {}) };
  T_ON = T.tWiden !== false;
  const today = Date.parse(dayKeyOf(now) + 'T00:00'); // up to yesterday: today isn't finished
  const win = Math.max(MIN_WINDOW_DAYS, Math.min(WINDOW_DAYS, +windowDays || WINDOW_DAYS));
  let b0 = block({ log, incomplete, weights, end: today, upto: now, win, T, how });
  const base = { known: false, days: b0.days, weighIns: b0.weighIns };
  if (b0.reason) return { ...base, reason: b0.reason };
  { const recent = eatenEntries(log, now).filter(e => e.at >= now - 14 * DAY && e.kcal != null), all = recent.reduce((a, e) => a + +e.kcal, 0);
    const unsure = recent.filter(e => e.askPortion).reduce((a, e) => a + +e.kcal, 0);
    if (all > 0 && unsure / all >= UNSURE_SHARE) return { ...base, reason: 'unsure', unsureShare: Math.round(unsure / all * 100) / 100 }; }
  if (T.recent) { // the last fortnight must itself be logged well enough (back-test fix 3)
    const last7 = completeDays(log, incomplete, today - 7 * DAY, today, how).length, last14 = completeDays(log, incomplete, today - 14 * DAY, today, how).length;
    if ((T.recent === 'mf' && 7 - last7 > MAX_MISSING_7) || last14 < MIN_RECENT_14) return { ...base, reason: 'recent', days: last14 };
  }
  const ok = b => !b.reason && b.fromLog >= PLAUSIBLE[0] && b.fromLog <= PLAUSIBLE[1];
  if (!ok(b0)) return { ...base, reason: 'implausible' };
  // Longer memory (back-test fix 1): take the window with the smallest expected error.
  if (win === WINDOW_DAYS) for (const W of T.long || []) { const b = block({ log, incomplete, weights, end: today, upto: now, win: W, T, how, long: true }); if (ok(b) && b.varRand < b0.varRand) b0 = b; }

  // Bayesian shrinkage toward the formula: precision-weighted mean of two normal estimates.
  let kcal = b0.fromLog, sd = b0.se, weightOnLog = 1;
  const f = +formulaTdee;
  if (f > 0) {
    const sdPrior = Math.max(PRIOR_SD_MIN, T.priorSd * f), pl = 1 / b0.se ** 2, pp = 1 / sdPrior ** 2;
    weightOnLog = pl / (pl + pp);
    kcal = weightOnLog * b0.fromLog + (1 - weightOnLog) * f;
    sd = Math.sqrt(1 / (pl + pp));
  }
  const z = 1.645, line = b0.line;
  return { known: true, kcal: r10(kcal), band: [r10(kcal - z * sd), r10(kcal + z * sd)], sd: Math.round(sd), fromLog: r10(b0.fromLog), formula: f > 0 ? r10(f) : null,
    weightOnLog: Math.round(weightOnLog * 100) / 100, intake: r10(b0.intake), perWeek: Math.round(line.slope * 7 * 100) / 100, trendKg: Math.round(line.level * 10) / 10,
    days: b0.days, weighIns: b0.weighIns, spanDays: Math.round(b0.spanDays), windowDays: b0.win,
    weeksUsed: Math.round(b0.win / 7), missingShare: Math.round(b0.missing * 100) / 100, lowDays: b0.lowDays, basis: 'as-logged' };
}

/** Said wherever the figure is shown (back-test fix 4): what the number is and is not. */
export const AS_LOGGED = 'This is your burn as your log shows it: if some food goes unlogged, the real figure is higher.';

/** One plain sentence for the check-in: "Your log and weight trend suggest you burn about 2,450 kcal a day (likely 2,250–2,650)." */
export function energyLine(e) {
  if (!e?.known) return '';
  const fmt = v => Math.round(v).toLocaleString('en');
  return `Your log and weight trend suggest you burn about ${fmt(e.kcal)} kcal a day (likely between ${fmt(e.band[0])} and ${fmt(e.band[1])}), from ${e.days} fully logged days and ${e.weighIns} weigh-ins. ${AS_LOGGED}`;
}

/**
 * The burn line on the food screen, as plain text pieces (js/food.js wraps them in HTML). One number everywhere: the
 * same estimate the weekly check-in uses. Unknown says what is missing, never a number.
 * change: kcal since the last check-in's estimate (or null).
 */
export function burnText(e, change = null) {
  const fmt = v => Math.round(v).toLocaleString('en');
  if (!e?.known) {
    const need = e?.reason === 'recent' ? `There is a gap in your food log (a week or more with nothing logged, or under ${MIN_RECENT_14} of the last 14 days logged), so there is no fresh estimate yet`
      : e?.reason === 'days' ? `Not enough fully logged days yet (${e.days ?? 0} of the ${MIN_DAYS} needed in the last 4 weeks)`
      : e?.reason === 'implausible' ? 'Your log and weigh-ins don\'t add up yet (a missed meal or a typo can do this)'
      : e?.reason === 'unsure' ? 'Some photo meals from the last 2 weeks still need their amount checked (the app wasn\'t sure how much was on the plate). Tap those meals and pick how much you ate'
      : `Not enough weigh-ins yet (${MIN_WEIGHINS} or more, at least ${MIN_SPAN_DAYS} days apart, are needed)`;
    if (e?.reason === 'unsure') return { known: false, text: `${need}. Your estimated burn comes back once they are checked; until then the app uses its formula.` };
    return { known: false, text: `${need}. Your estimated burn shows once there are ${MIN_DAYS} fully logged days and about 2 weeks of weigh-ins; until then the app uses its formula.`.replace('yet. Your estimated burn shows once', 'yet. It comes back after two weeks of logging without a long gap; it needs') };
  }
  const ch = change != null && Math.abs(change) >= 10 ? `, ${change > 0 ? 'up' : 'down'} ${fmt(Math.abs(change))} since your last check-in` : '';
  return { known: true, kcal: e.kcal, head: `about ${fmt(e.kcal)} kcal a day`, change: ch, range: `likely between ${fmt(e.band[0])} and ${fmt(e.band[1])}`,
    how: `The app works it out from what you logged (${e.days} full days, about ${fmt(e.intake)} kcal a day) and your weight trend (${e.weighIns} weigh-ins).`,
    caveat: AS_LOGGED + (e.missingShare >= 0.3 ? ` About ${Math.round(e.missingShare * 10)} in 10 days had nothing logged: if those were bigger-eating days, the real figure is higher still.` : '') + (e.lowDays?.length ? ` ${e.lowDays.length === 1 ? 'One day looks' : e.lowDays.length + ' days look'} very low: if a meal is missing there, tick "I didn't log everything" on ${e.lowDays.length === 1 ? 'that day' : 'those days'}.` : '') };
}
