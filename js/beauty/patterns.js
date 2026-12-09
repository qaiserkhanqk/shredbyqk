// Shared beauty module (skin and hair): the lifestyle-pattern engine. Pure; tested by tests/skincheck.test.mjs.
// It puts the person's own readings (skin check scores, or hair readings) next to what they logged elsewhere in the
// app (water, food, training, sleep, and, with cycle-tracking consent, which part of the cycle a check fell in).
// It only ever reports a PATTERN in their own records, with how many checks and days it rests on. It never says one
// thing causes another, and it says how strong the outside evidence for each link is (docs/skin-evidence.md §4).
//
// API
//   FACTORS                         per factor: label, evidence level, plain evidence note, source, and "advice"
//   dayKey(t)                       'YYYY-MM-DD' (local time)
//   lifestyleDays(S, N, keys)       { [dayKey]: { water, glycaemic, dairy, training, sleep } } from the app's own logs.
//                                   N is js/nutrition.js (passed in so this module stays small and testable).
//   readingRows(checks, days)       one row per check: { at, key, values, factors } (factor = mean of the check day and
//                                   the 2 days before; sleep = the check day's own sleep entry)
//   patternLinks(rows, signs, opts) links for factors with enough checks: split at the person's own median
//   cyclePattern(rows, tags, signs) premenstrual-week checks vs other checks; tags: { [dayKey]: 'premenstrual'|'period'|'other' }
//   MIN                             the minimum data before anything is shown
import { LEVELS } from './evidence.js';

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
    note: 'There is little good evidence that drinking more water changes how skin looks. Drink to thirst and for your health, not for your skin.',
    source: 'Akdeniz M et al. Skin Res Technol 2018;24:459–65 (systematic review: limited evidence).',
    estimate: 'Glasses of water you logged.' },
  training: { label: 'Training', more: 'a training day', less: 'no training', level: 'none',
    note: 'There is no good evidence that training changes how skin looks, or that exercise "cleans out" pores. Dermatologists advise rinsing your face and changing out of sweaty clothes soon after training.',
    source: 'American Academy of Dermatology patient guidance (shower after exercise; wash off sweat).',
    estimate: 'Days you logged a workout or run.' },
  sleep: { label: 'Sleep', more: 'better sleep', less: 'poorer sleep', level: 'limited',
    note: 'Short or poor sleep is linked with how tired skin looks in small studies. The evidence is limited.',
    source: 'Sundelin T et al. Sleep 2013;36:1355–60 (photos of sleep-deprived people rated by observers).',
    estimate: 'Your sleep-quality rating in the daily check-in (1 great to 7 awful).' },
});

/** Each day's lifestyle values from the app's own logs. */
export function lifestyleDays(S, N, keys) {
  const want = new Set(keys), out = Object.fromEntries(keys.map(k => [k, { water: null, glycaemic: null, dairy: null, training: 0, sleep: null }]));
  const water = S.food?.water || {};
  for (const k of keys) if (water[k] != null) out[k].water = +water[k];
  const foodDays = new Set();
  for (const e of S.food?.log || []) {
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
      const ma = mean(a), mb = mean(b), scale = Math.max(1, Math.abs(ma), Math.abs(mb)), clear = Math.abs(ma - mb) / scale >= min.change && Math.abs(ma - mb) >= (s.counted ? 1 : 8);
      const n = a.length + b.length, d = spanDays([...hi, ...lo]), unit = s.counted ? ' counted' : ' out of 100';
      const text = clear
        ? `${s.label}: about ${fmt(ma)}${unit} on checks after ${F.more}, and ${fmt(mb)} after ${F.less}.`
        : `${s.label}: no clear difference between checks after ${F.more} and after ${F.less}.`;
      out.push({ factor: fid, sign: s.id, more: { n: a.length, mean: ma }, less: { n: b.length, mean: mb }, checks: n, days: d, clear, text,
        basis: `Based on ${n} checks over ${d} days. A pattern in your own records, not proof that one causes the other.`,
        level: F.level, levelLabel: LEVELS[F.level].label, note: F.note, source: F.source });
    }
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
    const ma = mean(a), mb = mean(b), clear = Math.abs(ma - mb) >= (s.counted ? 1 : 8);
    return { sign: s.id, pre: ma, rest: mb, clear, text: clear ? `${s.label}: about ${fmt(ma)}${s.counted ? ' counted' : ''} in the week before a period, and ${fmt(mb)} at other times.` : `${s.label}: no clear difference between the week before a period and other times.` };
  }).filter(Boolean);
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
  return { weeks: a.length + b.length, inGroup: { n: a.length, avg: r1(ia) }, other: { n: b.length, avg: r1(ib) }, diff: r1(ia - ib), note: NOTE };
}
/** Weekly points → a simple trend: the first weeks' average against the last weeks' average (their own baseline). */
export function trend(points = [], { minWeeks = 3, span = 3 } = {}) {
  const xs = [...points].filter(p => Number.isFinite(p?.value)).sort((x, y) => x.at - y.at);
  if (xs.length < minWeeks) return null;
  const k = Math.min(span, Math.floor(xs.length / 2) || 1);
  const first = wMean(xs.slice(0, k).map(p => p.value)), last = wMean(xs.slice(-k).map(p => p.value));
  return { weeks: xs.length, first: r1(first), last: r1(last), change: r1(last - first) };
}
