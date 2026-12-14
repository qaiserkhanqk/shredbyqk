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
// Quality gate (unknown stays unknown, never a guess): only days with food logged and NOT marked "I didn't log
// everything" (S.food.incomplete[day] true) count; at least MIN_DAYS such days in the window; at least MIN_WEIGHINS
// weigh-ins spanning MIN_SPAN_DAYS days or more. Otherwise { known: false, reason }.
//
// Thin data: the log-based figure is blended with the formula estimate (Mifflin-St Jeor × activity, js/nutrition.js
// maintenance) by Bayesian shrinkage. Each is treated as a normal estimate with its own uncertainty; the blend weights
// them by 1/variance. With few days or noisy weigh-ins the data's uncertainty is large and the result stays near the
// formula; with 4 weeks of steady logging the data dominates. The band is the blend's 90% range (±1.645 sd).
const DAY = 864e5;
export const KCAL_PER_KG = 7700; // approximation: energy in 1 kg of body fat tissue (see above)
export const WINDOW_DAYS = 28, MIN_WINDOW_DAYS = 14, MIN_DAYS = 10, MIN_WEIGHINS = 3, MIN_SPAN_DAYS = 10;
export const HALF_LIFE_DAYS = 14;
// Formula (prior) uncertainty: predictive equations land within about ±10% for most adults, worse for some
// (Frankenfield 2005). 12% of the formula, at least 200 kcal, as one standard deviation.
export const PRIOR_SD_PCT = 0.12, PRIOR_SD_MIN = 200;
// Logging is never perfect: on top of day-to-day scatter, assume a systematic ±8% uncertainty in logged intake.
export const LOG_SD_PCT = 0.08;
// Day-to-day weight noise (water, salt, gut contents): never assume less than 0.4 kg per weigh-in.
export const WEIGH_SD_MIN = 0.4;
// A figure outside this range means the inputs are wrong (a typo, a week of missing meals), not a body: unknown.
const PLAUSIBLE = [900, 6000];
const r10 = v => Math.round(v / 10) * 10;
const dayKeyOf = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };

/** Days with food logged and not marked incomplete, in [from, to): [{ key, at (noon), kcal }]. */
export function completeDays(log = [], incomplete = {}, from, to) {
  const by = new Map();
  for (const e of log || []) {
    if (!e || !Number.isFinite(+e.at) || e.at < from || e.at >= to || !Number.isFinite(+e.kcal)) continue;
    const k = dayKeyOf(e.at); by.set(k, (by.get(k) || 0) + +e.kcal);
  }
  return [...by.entries()].filter(([k, kcal]) => !(incomplete || {})[k] && kcal > 0)
    .map(([key, kcal]) => ({ key, at: Date.parse(key + 'T12:00'), kcal })).sort((a, b) => a.at - b.at);
}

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
  const se = sigma * Math.sqrt(pts.reduce((a, q) => a + q.w * q.w * (q.x - mx) ** 2, 0)) / sxx;
  return { slope, level, se, n: p.length, spanDays: (p[p.length - 1].at - p[0].at) / DAY };
}

/**
 * The person's daily energy expenditure from their log and weight trend.
 * o: { log, incomplete, weights, formulaTdee, now, windowDays }
 * Returns { known: true, kcal, band: [lo, hi], fromLog, formula, weightOnLog, intake, perWeek, trendKg, days, weighIns, spanDays, windowDays }
 * or { known: false, reason: 'days'|'weighins'|'span'|'implausible', days, weighIns }.
 */
export function estimateExpenditure({ log = [], incomplete = {}, weights = [], formulaTdee = null, now = Date.now(), windowDays = WINDOW_DAYS } = {}) {
  const today = Date.parse(dayKeyOf(now) + 'T00:00'); // up to yesterday: today isn't finished
  const win = Math.max(MIN_WINDOW_DAYS, Math.min(WINDOW_DAYS, +windowDays || WINDOW_DAYS)), from = today - win * DAY;
  const days = completeDays(log, incomplete, from, today);
  // Weigh-ins on days tagged as pre-period (w.cyc) can read high: leave them out when the rest still pass the gate.
  const inWin = (weights || []).filter(w => w && +w.kg > 0 && w.at >= from && w.at <= now);
  const plain = inWin.filter(w => !w.cyc);
  const spanOf = ws => ws.length ? (Math.max(...ws.map(w => w.at)) - Math.min(...ws.map(w => w.at))) / DAY : 0;
  const ws = plain.length >= MIN_WEIGHINS && spanOf(plain) >= MIN_SPAN_DAYS ? plain : inWin;
  const base = { known: false, days: days.length, weighIns: ws.length };
  if (days.length < MIN_DAYS) return { ...base, reason: 'days' };
  if (ws.length < MIN_WEIGHINS) return { ...base, reason: 'weighins' };
  if (spanOf(ws) < MIN_SPAN_DAYS) return { ...base, reason: 'span' };
  const line = trendLine(ws, now);
  if (!line) return { ...base, reason: 'span' };

  // Intake: exponentially weighted mean of complete days (same half-life as the weight line), with its standard error.
  const lam = Math.LN2 / HALF_LIFE_DAYS;
  const wd = days.map(d => ({ ...d, w: Math.exp(lam * (d.at - now) / DAY) }));
  const sw = wd.reduce((a, d) => a + d.w, 0), intake = wd.reduce((a, d) => a + d.w * d.kcal, 0) / sw;
  const varDay = wd.reduce((a, d) => a + d.w * (d.kcal - intake) ** 2, 0) / sw;
  const nEff = sw * sw / wd.reduce((a, d) => a + d.w * d.w, 0);
  const seIntake = Math.sqrt(varDay / Math.max(1, nEff - 1) + (LOG_SD_PCT * intake) ** 2);

  const stored = line.slope * KCAL_PER_KG; // kcal a day going into (or out of) body stores
  const fromLog = intake - stored;
  const seLog = Math.sqrt(seIntake ** 2 + (line.se * KCAL_PER_KG) ** 2);
  if (!(fromLog >= PLAUSIBLE[0] && fromLog <= PLAUSIBLE[1])) return { ...base, reason: 'implausible' };

  // Bayesian shrinkage toward the formula: precision-weighted mean of two normal estimates.
  let kcal = fromLog, sd = seLog, weightOnLog = 1;
  const f = +formulaTdee;
  if (f > 0) {
    const sdPrior = Math.max(PRIOR_SD_MIN, PRIOR_SD_PCT * f);
    const pl = 1 / seLog ** 2, pp = 1 / sdPrior ** 2;
    weightOnLog = pl / (pl + pp);
    kcal = weightOnLog * fromLog + (1 - weightOnLog) * f;
    sd = Math.sqrt(1 / (pl + pp));
  }
  const z = 1.645;
  return { known: true, kcal: r10(kcal), band: [r10(kcal - z * sd), r10(kcal + z * sd)], sd: Math.round(sd), fromLog: r10(fromLog), formula: f > 0 ? r10(f) : null,
    weightOnLog: Math.round(weightOnLog * 100) / 100, intake: r10(intake), perWeek: Math.round(line.slope * 7 * 100) / 100, trendKg: Math.round(line.level * 10) / 10,
    days: days.length, weighIns: ws.length, spanDays: Math.round(spanOf(ws)), windowDays: win };
}

/** One plain sentence for the check-in: "Your log and weight trend suggest you burn about 2,450 kcal a day (likely 2,250–2,650)." */
export function energyLine(e) {
  if (!e?.known) return '';
  const fmt = v => Math.round(v).toLocaleString('en');
  return `Your log and weight trend suggest you burn about ${fmt(e.kcal)} kcal a day (likely between ${fmt(e.band[0])} and ${fmt(e.band[1])}), from ${e.days} fully logged days and ${e.weighIns} weigh-ins.`;
}

/**
 * The burn line on the food screen, as plain text pieces (js/food.js wraps them in HTML). One number everywhere: the
 * same estimate the weekly check-in uses. Unknown says what is missing, never a number.
 * change: kcal since the last check-in's estimate (or null).
 */
export function burnText(e, change = null) {
  const fmt = v => Math.round(v).toLocaleString('en');
  if (!e?.known) {
    const need = e?.reason === 'days' ? `Not enough fully logged days yet (${e.days ?? 0} of the ${MIN_DAYS} needed in the last 4 weeks)`
      : e?.reason === 'implausible' ? 'Your log and weigh-ins don\'t add up yet (a missed meal or a typo can do this)'
      : `Not enough weigh-ins yet (${MIN_WEIGHINS} or more, at least ${MIN_SPAN_DAYS} days apart, are needed)`;
    return { known: false, text: `${need}. Your estimated burn shows once there are ${MIN_DAYS} fully logged days and about 2 weeks of weigh-ins; until then the app uses its formula.` };
  }
  const ch = change != null && Math.abs(change) >= 10 ? `, ${change > 0 ? 'up' : 'down'} ${fmt(Math.abs(change))} since your last check-in` : '';
  return { known: true, kcal: e.kcal, head: `about ${fmt(e.kcal)} kcal a day`, change: ch, range: `likely between ${fmt(e.band[0])} and ${fmt(e.band[1])}`,
    how: `The app works it out from what you logged (${e.days} full days, about ${fmt(e.intake)} kcal a day) and your weight trend (${e.weighIns} weigh-ins).` };
}
