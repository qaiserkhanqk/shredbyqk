// Jump tracking by the AVERAGE of the day's jumps, not the best (build 2, 23 Dec 2026).
//
// Why. A meta-analysis of the countermovement jump as a monitoring test found the AVERAGE jump height more sensitive
// to fatigue and to training gains than the HIGHEST jump (Claudino et al. 2017, J Sci Med Sport, PMID 27663764).
// The best jump of a set hides a tired day: one good effort is enough to look normal.
//
// What changes. A test now saves the mean of its jumps (avgCm) and how many there were (n), next to the best (cm).
// Readiness compares today's AVERAGE with the averages of earlier days. The best stays as a personal record.
//
// Old records. Before this file a record held only the best jump of a test. That is a different measurement, so it
// is never mixed into an average baseline. Nothing is deleted or rewritten:
//   - an old record keeps its `cm` and is labelled "best (older method)" wherever it shows;
//   - until there are MIN_DAYS earlier days measured by average, readiness compares best with best exactly as the
//     app did before, so the check never goes quiet during the change-over;
//   - from then on it compares average with average only.
// Pure: no DOM, storage or clock. Tested in tests/jump-avg.test.mjs.

export const MIN_DAYS = 3;        // earlier days needed before a comparison is made (the same count js/jump.js used)
export const BASELINE_DAYS = 10;  // how many earlier days make "your usual" (the same window js/jump.js used)
export const SOURCE = 'Claudino et al. 2017, J Sci Med Sport (PMID 27663764)';
export const WHY = 'The app now tracks the average of your jumps, not the best one. Research found the average shows tiredness and progress more clearly.';
export const OLD_LABEL = 'best (older method)';

const pad = n => String(n).padStart(2, '0');
const dayOf = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const r1 = v => Math.round(v * 10) / 10;
const ok = v => typeof v === 'number' && Number.isFinite(v) && v > 0;

/** One test's jumps → { avgCm, bestCm, n }. A flagged jump (a doubtful take-off or landing) is left out of the
 *  average when at least one clean jump exists; with only flagged jumps they are all used, as before. */
export function testAverage(jumps = []) {
  const all = (jumps || []).filter(j => ok(j?.heightCm));
  if (!all.length) return null;
  const clean = all.filter(j => !j.flagged), use = clean.length ? clean : all;
  return { avgCm: r1(use.reduce((a, j) => a + j.heightCm, 0) / use.length), bestCm: r1(Math.max(...all.map(j => j.heightCm))), n: use.length };
}

/** Is this stored record measured by average? (An old record has no avgCm.) */
export const isAvg = j => ok(j?.avgCm) && j?.n >= 1;

/**
 * S.jumps → one row per local day, oldest first.
 * { day, at (last record that day), avgCm | null, n (jumps behind the average), bestCm, method: 'average' | 'best' }
 * A day's average weights each test by its number of jumps, so it is the mean of every jump that day.
 * A day with any old-method record and no average record is method 'best'.
 */
export function jumpDays(jumps = []) {
  const by = new Map();
  for (const j of jumps || []) {
    if (!ok(j?.cm) || !(j.at > 0)) continue;
    const k = dayOf(j.at), d = by.get(k) || { day: k, at: 0, sum: 0, n: 0, bestCm: 0 };
    d.at = Math.max(d.at, j.at); d.bestCm = Math.max(d.bestCm, j.cm);
    if (isAvg(j)) { d.sum += j.avgCm * j.n; d.n += j.n; }
    by.set(k, d);
  }
  return [...by.values()].sort((a, b) => a.at - b.at).map(d => ({ day: d.day, at: d.at, avgCm: d.n ? r1(d.sum / d.n) : null, n: d.n, bestCm: r1(d.bestCm), method: d.n ? 'average' : 'best' }));
}

const compare = (today, hist) => {
  const recent = hist.slice(-BASELINE_DAYS), mean = recent.reduce((s, v) => s + v, 0) / recent.length;
  const sd = Math.sqrt(recent.reduce((s, v) => s + (v - mean) ** 2, 0) / recent.length) || 0.5;
  const z = (today - mean) / sd;
  // The cut-offs are the app's existing ones (js/jump.js jumpReadiness): [J] coaching judgement, not from the paper.
  return { z: +z.toFixed(2), pct: +((today / mean - 1) * 100).toFixed(1), status: z < -1.5 ? 'fatigued' : z < -0.75 ? 'slightly down' : 'ready' };
};

/**
 * Today's jump against the person's own earlier days.
 * @param jumps S.jumps   @param now timestamp (today)   @param today optional { avgCm, bestCm } for a test not saved yet
 * @returns null (no jump today, or too few earlier days) or
 *   { z, pct, status, basis: 'average' | 'best', days (earlier days used), left (average days still needed, 0 when on averages) }
 */
export function jumpDayReadiness(jumps = [], now = Date.now(), today = null) {
  const days = jumpDays(jumps), key = dayOf(now), t = days.find(d => d.day === key), earlier = days.filter(d => d.day < key);
  const tAvg = ok(today?.avgCm) ? today.avgCm : t?.avgCm ?? null, tBest = ok(today?.bestCm) ? today.bestCm : t?.bestCm ?? null;
  if (tAvg == null && tBest == null) return null;
  const avgDays = earlier.filter(d => d.method === 'average').map(d => d.avgCm);
  if (tAvg != null && avgDays.length >= MIN_DAYS) return { ...compare(tAvg, avgDays), basis: 'average', days: Math.min(avgDays.length, BASELINE_DAYS), left: 0 };
  // Change-over: best against best, like for like, exactly the old comparison. Never an average against a best.
  const bestDays = earlier.map(d => d.bestCm);
  if (tBest != null && bestDays.length >= MIN_DAYS) return { ...compare(tBest, bestDays), basis: 'best', days: Math.min(bestDays.length, BASELINE_DAYS), left: Math.max(0, MIN_DAYS - avgDays.length) };
  return null;
}

/** The value to chart or send for one stored record: its average when it has one, else its best, with the method. */
export const shown = j => (isAvg(j) ? { cm: j.avgCm, method: 'average', n: j.n, bestCm: j.cm } : { cm: j?.cm, method: 'best', n: null, bestCm: j?.cm });

/** One history line for a stored record. */
export function historyLine(j) {
  const s = shown(j);
  return s.method === 'average' ? `${s.cm.toFixed(1)} cm average of ${s.n}${s.n > 1 ? ` · best ${s.bestCm.toFixed(1)}` : ''}` : `${(+s.cm).toFixed(1)} cm ${OLD_LABEL}`;
}

/** The line under a result that says what the comparison used. */
export function basisLine(r) {
  if (!r) return '';
  if (r.basis === 'average') return `Compared with your average on your last ${r.days} test day${r.days === 1 ? '' : 's'}.`;
  return `Compared best with best for now. After ${r.left} more test day${r.left === 1 ? '' : 's'} the app compares averages.`;
}
