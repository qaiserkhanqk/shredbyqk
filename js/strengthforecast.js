// Where a lift could be in 4, 8 and 12 weeks (QK, 29 Dec 2026: "it shouldn't be a random number. It should be calculated").
//
// A published starting rate, blended with the member's own hard sets as they log them, and always a RANGE. Full account:
// docs/strength-forecast.md. The starting rates and where they come from:
//   intermediate: week 4 to 104 gains of 12,240 app users (Berglind 2026, doi:10.21203/rs.3.rs-11862287/v1, a
//     preprint, NOT peer reviewed), turned into slopes with ln(1 + gain) / ln(105/5).
//   advanced: drug-tested raw powerlifters, 0.58 % (men) and 0.92 % (women) a month (strongerbyscience.com, a blog analysis).
//   shape: gains slow with time; a logarithm fitted better than a line in that app study for all three lifts.
// JUDGEMENT [J]: the spread between people, the level cut-offs, the age and attendance factors, the caps, who gets none.
// It never sets a training weight. Pure: no DOM, storage or clock. Tests: tests/strengthforecast.test.mjs.
import { maxFrom } from './loadplan.js';

export const LIFTS = Object.freeze(['squat', 'benchPress', 'deadlift']);
export const RATE = Object.freeze({
  // building, 29 Dec 2026: fitted on half the lighter lifters of OpenPowerlifting, tested once on the other half (docs/strength-forecast.md).
  // Gains lean upwards, so the range has its own size below (down) and above (up). floor: × body weight, under it no line at all.
  building: { male: { squat: .040, benchPress: .038, deadlift: .060 }, female: { squat: .080, benchPress: .052, deadlift: .085 }, down: { squat: .068, benchPress: .040, deadlift: .058 }, up: { squat: .125, benchPress: .073, deadlift: .148 },
    floor: { male: { squat: 1, benchPress: .4, deadlift: 1.25 }, female: { squat: .6, benchPress: .3, deadlift: 1 } }, cap: .15, top: .5 },
  intermediate: { male: { squat: .0231, benchPress: .0274, deadlift: .0304 }, female: { squat: .0325, benchPress: .0378, deadlift: .0319 }, spread: .049, cap: .08, top: .14 },
  advanced: { male: { squat: .0129, benchPress: .0129, deadlift: .0129 }, female: { squat: .0205, benchPress: .0205, deadlift: .0205 }, spread: .033, cap: .05, top: .10 },
});
const BELOW = { male: { squat: 96, benchPress: 82, deadlift: 122 }, female: { squat: 58, benchPress: 40, deadlift: 76 } }; // kg: medians of the app study
const ABOVE = { male: { squat: 2.1, benchPress: 1.4, deadlift: 2.5 }, female: { squat: 1.55, benchPress: .85, deadlift: 1.95 } }; // × body weight
const ERR = { single: .03, clean: .0707, rough: .141, day: .03 }, Z = 1.2816, WEEK = 7 * 864e5; // error of an estimated max; the middle 80 %
/** Whose future line members may see (docs/strength-forecast.md, tests on real lifters, 29 Dec 2026). Intermediate and advanced:
 *  QK, "Yes, those two". Building: bench press only, the one lift that passed; squat and deadlift failed and stay out. */
export const shows = (level, lift) => level === 'intermediate' || level === 'advanced' || (level === 'building' && lift === 'benchPress');
export const HORIZONS = Object.freeze([4, 8, 12]);
const x = w => Math.log((w + 5) / 5);

export const levelOf = (lift, max, { sex, weightKg } = {}) => (weightKg > 0 && max >= ABOVE[sex][lift] * weightKg ? 'advanced' : max < BELOW[sex][lift] ? 'building' : 'intermediate');

/** One estimated max a week, from sets whose effort is known. A set with no answer, or 4 or more left, says too little: the
 *  plan's own build-up would look like a gain. "Good" counts as 2 left. typed: a hard set they told us about. */
export function weekly(sets, lift, { typed = null, now = Date.now(), weeks = 26 } = {}) {
  const rows = [];
  for (const s of sets || []) {
    if (!s || s.ex !== lift || s.demo || s.guided || s.type || !(s.kg > 0) || !(s.reps > 0) || s.at > now || now - s.at > weeks * WEEK) continue;
    const short = s.target > 0 && s.reps < s.target, left = short ? 0 : s.rir === 2.5 ? 2 : s.rir; if (left == null || left > 3) continue;
    const m = s.reps <= 10 ? maxFrom(s.kg, s.reps, left) : null; if (m) rows.push({ at: s.at, max: m, rough: s.reps > 6 || left >= 2 });
  }
  if (typed && typed.reps <= 10 && typed.at <= now && now - typed.at <= weeks * WEEK) { const m = maxFrom(typed.kg, typed.reps); if (m) rows.push({ at: typed.at, max: m, rough: typed.reps > 6, single: typed.reps === 1 }); }
  if (!rows.length) return [];
  rows.sort((a, b) => a.at - b.at); const t0 = rows[0].at, out = new Map();
  for (const r of rows) { const w = Math.floor((r.at - t0) / WEEK), was = out.get(w); if (!was || r.max > was.max) out.set(w, r); }
  let list = [...out.values()];
  for (let i = list.length - 1; i > 0; i--) if (list[i].at - list[i - 1].at >= 3 * WEEK) { list = list.slice(i); break; } // after a break, only what came since
  return list;
}

/**
 * @param o { sets, lift, typed, sex, age, weightKg, attendance: 0-1 or null, blocked: reason or null, now }
 * @returns {{ ok:false, why }} or {{ ok:true, now, level, own, points: [{ w, mid, low, high }] }} in kg, not rounded.
 *   own: share of the slope that comes from their own sets. why: 'blocked' | 'sex' | 'data' | 'missed' | 'start' | 'falling'
 */
export function forecast({ sets = [], lift, typed = null, sex, age = null, weightKg = null, attendance = null, blocked = null, now = Date.now(), weeksAhead = HORIZONS }) {
  if (blocked || !(+age >= 18)) return { ok: false, why: 'blocked' };
  if (!LIFTS.includes(lift) || !['male', 'female'].includes(sex)) return { ok: false, why: 'sex' };
  if (attendance != null && attendance < .6) return { ok: false, why: 'missed' };
  const all = weekly(sets, lift, { typed, now }), told = typed && all.some(r => r.at === typed.at);
  if (!all.length || (all.length < 3 && !told) || now - all[all.length - 1].at > 2 * WEEK && !(told && all.length === 1 && now - typed.at <= 4 * WEEK)) return { ok: false, why: 'data' };
  const first = all.slice(0, all.length >= 3 ? 3 : 1), start = Math.exp(first.reduce((a, r) => a + Math.log(r.max), 0) / first.length);
  const errOf = r => (r.single ? ERR.single : r.rough ? ERR.rough : ERR.clean), v0 = first.reduce((a, r) => a + errOf(r) ** 2, 0) / first.length ** 2;
  const level = levelOf(lift, start, { sex, weightKg }), R = RATE[level], b0 = R[sex][lift] * (R.floor ? 1 : age >= 60 ? .5 : age >= 50 ? .75 : 1), t0 = first[first.length - 1].at;
  if (R.floor && !(start >= R.floor[sex][lift] * weightKg && weightKg > 0)) return { ok: false, why: 'start' };
  const spread = R.spread || (R.down[lift] + R.up[lift]) / 2, dn = R.spread ? 1 : R.down[lift] / spread, upw = R.spread ? 1 : R.up[lift] / spread;
  // Bayesian blend of the group's slope with their own weekly values (straight line in x, the log of time).
  let p11 = 1 / v0, p12 = 0, p22 = 1 / spread ** 2, r1 = Math.log(start) / v0, r2 = b0 / spread ** 2;
  for (const r of all.slice(first.length)) { const X = x((r.at - t0) / WEEK), y = Math.log(r.max), v = errOf(r) ** 2; p11 += 1 / v; p12 += X / v; p22 += X * X / v; r1 += y / v; r2 += X * y / v; }
  const D = p11 * p22 - p12 ** 2, a = (p22 * r1 - p12 * r2) / D, b = (p11 * r2 - p12 * r1) / D, va = p22 / D, vb = p11 / D, cab = -p12 / D;
  const w0 = Math.max(0, (now - t0) / WEEK), today = Math.exp(a + b * x(w0)), keep = attendance != null && attendance < .8 ? .5 : 1;
  const points = weeksAhead.map(w => { const X = x(w0 + w), sd = f => Math.sqrt(Math.max(0, va + 2 * X * cab * f + X * X * vb * f * f) + ERR.day ** 2), share = Math.min(1, x(w) / x(12));
    const mid = Math.min(today * (1 + R.cap * share), today * Math.exp(b * (X - x(w0)) * keep));
    return { w, mid, low: Math.min(mid, mid * Math.exp(-Z * sd(dn))), high: Math.max(mid, Math.min(today * (1 + R.top), mid * Math.exp(Z * sd(upw)))) }; });
  if (points[points.length - 1].mid < today * .95) return { ok: false, why: 'falling' };
  return { ok: true, now: today, level, own: 1 - vb / spread ** 2, points };
}
