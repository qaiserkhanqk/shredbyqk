// Shared beauty module (skin and hair): the lifestyle-pattern engine. Pure; tested by tests/skincheck.test.mjs.
// It puts the person's own readings (skin check scores, or hair readings) next to what they logged elsewhere in the
// app (water, food, training, sleep, and, with cycle-tracking consent, which part of the cycle a check fell in).
// It only ever reports a PATTERN in their own records, with how many checks and days it rests on. It never says one
// thing causes another, and it says how strong the outside evidence for each link is (docs/skin-evidence.md §4).
//
// API
//   FACTORS                         per factor: label, evidence level, plain evidence note, source, and "advice"
//   dayKey(t)                       'YYYY-MM-DD' (local time)
//   lifestyleDays(S, N, keys, {now}) { [dayKey]: { water, glycaemic, dairy, training, sleep } } from the app's own logs.
//                                   N is js/nutrition.js (passed in so this module stays small and testable).
//   readingRows(checks, days)       one row per check: { at, key, values, factors } (factor = mean of the check day and
//                                   the 2 days before; sleep = the check day's own sleep entry)
//   patternLinks(rows, signs, opts) links for factors with enough checks: split at the person's own median
//   cyclePattern(rows, tags, signs) premenstrual-week checks vs other checks; tags: { [dayKey]: 'premenstrual'|'period'|'other' }
//   MIN                             the minimum data before anything is shown
import { LEVELS } from './evidence.js';
import { eatenFood } from '../evidence.js';

export const MIN = Object.freeze({ checks: 6, each: 3, days: 14, cycleEach: 2, change: 0.15 });
const DAY = 864e5;
export const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export const FACTORS = Object.freeze({
  glycaemic: { label: 'High-glycaemic food', more: 'more refined grains and sugar', less: 'less refined grains and sugar', level: 'moderate',
    note: 'A few small trials found fewer spots on a low-glycaemic-load diet. Results vary, and it is not proof it will change your skin.',
    source: 'Smith RN et al. Am J Clin Nutr 2007;86:107–15 (randomised trial). AAD patient guidance on diet and breakouts.',
    estimate: 'Estimated from refined grains (white rice, maida, white bread, suji) and sugar in your food log.' },
  dairy: { label: 'Dairy', more: 'more dairy', less: 'less dairy', level: 'moderate',
    note: 'Observational studies link dairy, especially skimmed milk, with more breakouts. This shows an association, not proof, and many people see no difference.',
    source: 'Juhl CR et al. Nutrients 2018;10:1049 (meta-analysis of observational studies). AAD patient guidance on diet and breakouts.',
    estimate: 'Milk, dahi, paneer and khoya from your food log, as milk-equivalent grams.' },
  water: { label: 'Water', more: 'more water', less: 'less water', level: 'limited',
    note: 'Drinking more water hasn\'t been shown to change how skin looks. Drink to thirst, for your health.',
    source: 'Akdeniz M et al. Skin Res Technol 2018;24:459–65 (systematic review).',
    estimate: 'Glasses of water you logged.' },
  training: { label: 'Training', more: 'a training day', less: 'no training', level: 'none',
    note: 'Training hasn\'t been shown to change how skin looks. Rinse your face and change out of sweaty clothes soon after.',
    source: 'American Academy of Dermatology patient guidance (shower after exercise; wash off sweat).',
    estimate: 'Days you logged a workout or run.' },
  sleep: { label: 'Sleep', more: 'better sleep', less: 'poorer sleep', level: 'limited',
    note: 'Short or poor sleep is linked with tired-looking skin in small studies.',
    source: 'Sundelin T et al. Sleep 2013;36:1355–60 (photos of sleep-deprived people rated by observers).',
    estimate: 'Your sleep-quality rating in the daily check-in (1 great to 7 awful).' },
});

/** Each day's lifestyle values from the app's own logs. */
// 19 Dec 2026 (journey brief checks 24, 25): food comes from js/evidence.js eatenFood, the same list Gut reads, so a
// pending, deleted, demo, draft, future or zero-portion entry never feeds a pattern and one meal id counts once.
export function lifestyleDays(S, N, keys, { now = Date.now() } = {}) {
  const want = new Set(keys), out = Object.fromEntries(keys.map(k => [k, { water: null, glycaemic: null, dairy: null, training: 0, sleep: null }]));
  const water = S.food?.water || {};
  for (const k of keys) if (water[k] != null) out[k].water = +water[k];
  const foodDays = new Set();
  for (const e of eatenFood(S.food?.log, now)) {
    const k = dayKey(e.at); if (!want.has(k)) continue; foodDays.add(k);
    let parts = null; try { parts = N?.ingredientsOf?.(e.ref, e.opts || {}); } catch { parts = null; }
    for (const [ing, g] of parts || []) {
      const grp = N.GROUP_OF?.[ing];
      if (grp === 'refined' || grp === 'sugar') out[k].glycaemic = (out[k].glycaemic || 0) + g;
      if (grp === 'dairy') out[k].dairy = (out[k].dairy || 0) + g * (N.MILK_EQ?.[ing] ?? 1);
    }
  }
  for (const k of foodDays) { out[k].glycaemic ??= 0; out[k].dairy ??= 0; }
  for (const s of S.sessions || []) { if (s.demo) continue; const k = dayKey(s.at); if (want.has(k)) out[k].training = 1; }
  for (const r of S.readiness || []) { const k = dayKey(r.at); if (want.has(k) && r.sleepQ) out[k].sleep = r.sleepQ; }
  return out;
}

/** Rows for the pattern engine. checks: [{ at, values: { signId: number } }]. */
export function readingRows(checks, days) {
  return checks.map(c => {
    const keys = [0, 1, 2].map(i => dayKey(c.at - i * DAY)), f = {};
    for (const id of ['water', 'glycaemic', 'dairy']) { const v = keys.map(k => days[k]?.[id]).filter(x => x != null); f[id] = v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; }
    f.training = keys.slice(0, 2).some(k => days[k]?.training) ? 1 : 0; // training on the check day or the day before
    f.sleep = days[keys[0]]?.sleep ?? null;
    return { at: c.at, key: keys[0], values: c.values, factors: f };
  });
}
/* ---------- False-discovery discipline (14 Dec 2026 5/5 work (skin and hair)) ----------
 * The same rule as the daily brain's patterns (js/brain-patterns.js): every comparison gets a p-value, and a pattern is
 * called "clear" only if it also passes Benjamini–Hochberg at q = 0.05 across EVERY comparison tried for that person
 * (comparisons with too little data count as tried, p = 1). Otherwise looking at many factors and many signs would
 * show most people a "pattern" by chance. Benjamini 2001 (PMID 11682119, doi:10.1016/s0166-4328(01)00297-2).
 * Tests: an exact two-sided permutation test on the difference in means (no distribution assumed; exact while the
 * number of splits is small, else the Mann–Whitney normal approximation), and Fisher's exact test for yes/no days. */
export const FDR_Q = 0.05;
const EXACT_MAX = 200000;
const choose = (n, k) => { let c = 1; for (let i = 1; i <= k; i++) c = c * (n - k + i) / i; return Math.round(c); };
/** Two-sided p that groups a and b differ in mean by this much through chance alone. 1 when either side is empty. */
export function permP(a = [], b = []) {
  const n1 = a.length, n2 = b.length; if (!n1 || !n2) return 1;
  const all = [...a, ...b], N = all.length, sum = xs => xs.reduce((x, y) => x + y, 0), total = sum(all);
  const obs = Math.abs(sum(a) / n1 - (total - sum(a)) / n2);
  if (choose(N, n1) <= EXACT_MAX) {
    let hit = 0, count = 0; const idx = Array.from({ length: n1 }, (_, i) => i);
    for (;;) {
      let s = 0; for (const i of idx) s += all[i];
      count++; if (Math.abs(s / n1 - (total - s) / n2) >= obs - 1e-9) hit++;
      let i = n1 - 1; while (i >= 0 && idx[i] === N - n1 + i) i--;
      if (i < 0) break; idx[i]++; for (let j = i + 1; j < n1; j++) idx[j] = idx[j - 1] + 1;
    }
    return hit / count;
  }
  const ranked = all.map((v, i) => [v, i < n1 ? 0 : 1]).sort((x, y) => x[0] - y[0]), rank = new Array(N); let ties = 0;
  for (let i = 0; i < N;) { let j = i; while (j + 1 < N && ranked[j + 1][0] === ranked[i][0]) j++; const t = j - i + 1; ties += t ** 3 - t; for (let k = i; k <= j; k++) rank[k] = (i + j) / 2 + 1; i = j + 1; }
  const R1 = ranked.reduce((x, r, i) => x + (r[1] === 0 ? rank[i] : 0), 0), U = R1 - n1 * (n1 + 1) / 2;
  const sd = Math.sqrt(n1 * n2 / 12 * (N + 1 - ties / (N * (N - 1)))); if (!sd) return 1;
  const z = Math.max(0, Math.abs(U - n1 * n2 / 2) - 0.5) / sd, t = 1 / (1 + 0.3275911 * z / Math.SQRT2);
  const erfc = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) * Math.exp(-z * z / 2);
  return Math.min(1, erfc);
}
/** Fisher's exact test, two-sided: a of n1 "yes" days in one group against b of n2 in the other. */
export function fisherP(a, n1, b, n2) {
  if (!n1 || !n2) return 1;
  const K = a + b, N = n1 + n2, lf = n => { let s = 0; for (let i = 2; i <= n; i++) s += Math.log(i); return s; };
  const pr = x => Math.exp(lf(n1) - lf(x) - lf(n1 - x) + lf(n2) - lf(K - x) - lf(n2 - K + x) - (lf(N) - lf(K) - lf(N - K)));
  const p0 = pr(a); let p = 0;
  for (let x = Math.max(0, K - n2); x <= Math.min(n1, K); x++) { const q = pr(x); if (q <= p0 * (1 + 1e-9)) p += q; }
  return Math.min(1, p);
}
/** Benjamini–Hochberg: the largest p that passes at rate q over m comparisons (0 when none does). */
export function bhThreshold(ps = [], q = FDR_Q, m = ps.length) {
  const s = [...ps].sort((x, y) => x - y); let thr = 0;
  s.forEach((p, i) => { if (p <= (i + 1) / Math.max(m, s.length) * q) thr = p; });
  return thr;
}
/** Marks each test { p } with pass: true when it clears Benjamini–Hochberg over all of them (m can be larger). */
export function fdr(tests = [], m = tests.length, q = FDR_Q) {
  const thr = bhThreshold(tests.map(t => t.p), q, m);
  for (const t of tests) t.pass = thr > 0 && t.p <= thr;
  return tests;
}
export const FDR_NOTE = 'A pattern is only called clear when it is unlikely to be chance, after allowing for every comparison the app tried.';

const mean = xs => xs.reduce((a, b) => a + b, 0) / xs.length;
const med = xs => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const spanDays = rows => Math.round((Math.max(...rows.map(r => r.at)) - Math.min(...rows.map(r => r.at))) / DAY) + 1;
const fmt = v => (Math.round(v * 10) / 10).toString();

/**
 * Links between one factor and one reading, in the person's own records.
 * signs: [{ id, label, counted }]. Returns [{ factor, sign, more:{n,mean}, less:{n,mean}, checks, days, clear, text, level, note, source }].
 */
export function patternLinks(rows, signs, opts = {}) {
  const min = { ...MIN, ...opts }, out = [];
  for (const [fid, F] of Object.entries(FACTORS)) {
    const xs = rows.filter(r => r.factors[fid] != null);
    if (xs.length < min.checks || spanDays(xs) < min.days) continue;
    let hi, lo;
    if (fid === 'training') { hi = xs.filter(r => r.factors.training); lo = xs.filter(r => !r.factors.training); }
    else if (fid === 'sleep') { const m = med(xs.map(r => r.factors.sleep)); hi = xs.filter(r => r.factors.sleep < m); lo = xs.filter(r => r.factors.sleep >= m); } // lower rating = better sleep
    else { const m = med(xs.map(r => r.factors[fid])); hi = xs.filter(r => r.factors[fid] > m); lo = xs.filter(r => r.factors[fid] <= m); }
    if (hi.length < min.each || lo.length < min.each) continue;
    for (const s of signs) {
      const a = hi.map(r => r.values[s.id]).filter(v => v != null), b = lo.map(r => r.values[s.id]).filter(v => v != null);
      if (a.length < min.each || b.length < min.each) continue;
      const ma = mean(a), mb = mean(b), scale = Math.max(1, Math.abs(ma), Math.abs(mb)), big = Math.abs(ma - mb) / scale >= min.change && Math.abs(ma - mb) >= (s.counted ? 1 : 8);
      const n = a.length + b.length, d = spanDays([...hi, ...lo]), unit = s.counted ? ' counted' : ' out of 100';
      out.push({ factor: fid, sign: s.id, more: { n: a.length, mean: ma }, less: { n: b.length, mean: mb }, checks: n, days: d, big, p: permP(a, b), _t: [s.label, fmt(ma), unit, F.more, fmt(mb), F.less],
        basis: `Based on ${n} checks over ${d} days. A pattern in your own records, not proof that one causes the other.`,
        level: F.level, levelLabel: LEVELS[F.level].label, note: F.note, source: F.source });
    }
  }
  // Clear = big enough to matter AND unlikely to be chance after Benjamini–Hochberg over every factor × sign tried
  // (all the app's factors times all signs, including the ones with too little data yet).
  fdr(out, Math.max(out.length, Object.keys(FACTORS).length * signs.length));
  for (const o of out) {
    const [label, ma, unit, more, mb, less] = o._t; delete o._t;
    o.clear = o.big && o.pass;
    o.text = o.clear ? `${label}: about ${ma}${unit} on checks after ${more}, and ${mb} after ${less}.` : `${label}: no clear difference between checks after ${more} and after ${less}.`;
  }
  return out;
}

/** Premenstrual week vs the rest of the cycle. tags come from js/cycle (only with cycle-tracking consent). */
export const CYCLE_NOTE = Object.freeze({
  note: 'Many women notice more spots in the week before a period: in surveys, about 4 in 10 women who get spots said so.',
  source: 'Stoll S et al. J Am Acad Dermatol 2001;45:957–60; Geller L et al. J Clin Aesthet Dermatol 2014;7(8):30–4.',
  level: 'moderate',
});
export function cyclePattern(rows, tags, signs, opts = {}) {
  const min = { ...MIN, ...opts }, xs = rows.filter(r => tags?.[r.key]);
  const pre = xs.filter(r => tags[r.key] === 'premenstrual'), rest = xs.filter(r => tags[r.key] !== 'premenstrual');
  if (pre.length < min.cycleEach || rest.length < min.cycleEach) return null;
  const n = pre.length + rest.length, d = spanDays(xs);
  const lines = signs.map(s => {
    const a = pre.map(r => r.values[s.id]).filter(v => v != null), b = rest.map(r => r.values[s.id]).filter(v => v != null);
    if (!a.length || !b.length) return null;
    const ma = mean(a), mb = mean(b), big = Math.abs(ma - mb) >= (s.counted ? 1 : 8);
    return { sign: s.id, pre: ma, rest: mb, big, p: permP(a, b), label: s.label, counted: !!s.counted };
  }).filter(Boolean);
  fdr(lines, Math.max(lines.length, signs.length)); // the same false-discovery rule as patternLinks, over every sign tried
  for (const l of lines) {
    l.clear = l.big && l.pass;
    l.text = l.clear ? `${l.label}: about ${fmt(l.pre)}${l.counted ? ' counted' : ''} in the week before a period, and ${fmt(l.rest)} at other times.` : `${l.label}: no clear difference between the week before a period and other times.`;
    delete l.label; delete l.counted;
  }
  return { lines, checks: n, days: d, basis: `Based on ${n} checks over ${d} days, using the periods you logged. A pattern in your own records, not proof of a cause.`, ...CYCLE_NOTE };
}

// ---- Weekly comparisons (added by the hair feature: weekly comb count vs cycle, food, sleep and stress) ----
// compare(points, inGroup, opts) → null below MIN_WEEKS / MIN_SIDE, else both averages with week counts. trend(points).
export const MIN_WEEKS = 6;
export const MIN_SIDE = 2;
export const NOTE = 'These are patterns in your own records. They do not show that one thing caused the other.';

const wMean = xs => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const r1 = v => (v == null ? null : Math.round(v * 10) / 10);

/**
 * Compare a weekly measure between weeks that are in one group and weeks that are not.
 * @param points [{ at, value }] one per week (the measure)
 * @param inGroup (point) => true | false | null  (null: no information for that week, left out)
 * @returns null below the minimum, else { weeks, inGroup: { n, avg }, other: { n, avg }, diff, note }
 */
export function compare(points = [], inGroup, { minWeeks = MIN_WEEKS, minSide = MIN_SIDE } = {}) {
  const xs = points.filter(p => Number.isFinite(p?.value));
  if (xs.length < minWeeks) return null;
  const tagged = xs.map(p => ({ p, g: inGroup(p) })).filter(x => x.g === true || x.g === false);
  const a = tagged.filter(x => x.g).map(x => x.p.value), b = tagged.filter(x => !x.g).map(x => x.p.value);
  if (a.length < minSide || b.length < minSide) return null;
  const ia = wMean(a), ib = wMean(b);
  // p: how likely a gap this size is by chance alone. The caller applies the false-discovery rule across its comparisons.
  return { weeks: a.length + b.length, inGroup: { n: a.length, avg: r1(ia) }, other: { n: b.length, avg: r1(ib) }, diff: r1(ia - ib), p: permP(a, b), note: NOTE };
}
/** Weekly points → a simple trend: the first weeks' average against the last weeks' average (their own baseline). */
export function trend(points = [], { minWeeks = 3, span = 3 } = {}) {
  const xs = [...points].filter(p => Number.isFinite(p?.value)).sort((x, y) => x.at - y.at);
  if (xs.length < minWeeks) return null;
  const k = Math.min(span, Math.floor(xs.length / 2) || 1);
  const first = wMean(xs.slice(0, k).map(p => p.value)), last = wMean(xs.slice(-k).map(p => p.value));
  return { weeks: xs.length, first: r1(first), last: r1(last), change: r1(last - first) };
}
