// What the running screen shows, worked out from the plan (29 Dec 2026): the colour family of a run, one bar a week, the
// steps of a run as blocks, today and the next runs, and finish times as a range. Pure: no DOM, storage or clock.
// It plans nothing and changes nothing: js/running.js makes the runs. Tested in tests/run-view.test.mjs.

import { BANDS } from './running.js';

/** The five colour families, in the fixed order they stack and are listed. The colours are in css/styles.css [data-rk]. */
export const KINDS = Object.freeze([['easy', 'Easy'], ['long', 'Long'], ['steady', 'Steady'], ['fast', 'Fast'], ['race', 'Race practice']]);
const OF = { long: 'long', interval: 'fast', acceleration: 'fast', maxVelocity: 'fast', speedEndurance: 'fast', footwork: 'fast', threshold: 'steady', steady: 'steady', fartlek: 'steady', compromised: 'race', simulation: 'race', stations: 'race' };
/** The family of a planned run. A run that was made easier (an answer, an offer, a hold) is an easy run, whatever it was. */
export function kindOf(x) {
  if (!x) return 'easy';
  if (x.realign || (x.changed && !x.byEffort)) return 'easy';
  if (x.type === 'interval' && x.band === 'threshold') return 'steady'; // HYROX 1 km repeats are run at threshold pace
  return OF[x.type] || (x.band && x.band !== 'easy' ? 'steady' : 'easy');
}
/** The word for a hard run's pace, as My paces says it; sprints have no pace there and are "Fast". */
const BY_TYPE = { threshold: 'threshold', steady: 'marathon', fartlek: 'marathon', interval: 'interval' }; // the running and gym week names the type, not the pace (31 Dec 2026)
const wordOf = x => (BANDS[x.band] || BANDS[BY_TYPE[x.type]])?.name || 'Fast';
const WORDS = [...Object.values(BANDS).map(b => b.name), 'Fast'];
const r1 = v => Math.round(v * 10) / 10;
const isRun = x => x?.kind === 'run';

/**
 * One bar for each week. Plans with no distance (First 5K) are drawn in minutes.
 * @param weeks [{ week, kind, days: [{ items }] }] as the screen shows them (after any rest or easier runs)
 * @returns { unit: 'km' | 'min', weeks: [{ n, easier, total, pct, parts: [{ k, v, pct }] }], kinds: [[k, label]] }
 *   pct of a week is its height against the longest week; pct of a part is its share of its own bar.
 */
export function planBars(weeks = []) {
  const runs = w => w.days.flatMap(d => d.items.filter(isRun)), unit = weeks.some(w => runs(w).some(x => x.km > 0)) ? 'km' : 'min';
  const size = x => (unit === 'km' ? +x.km || 0 : +x.mins || 0), used = new Set(), said = { steady: new Set(), fast: new Set() };
  const rows = weeks.map(w => {
    const by = {}; for (const x of runs(w)) { const v = size(x); if (!(v > 0)) continue; const k = kindOf(x); by[k] = (by[k] || 0) + v; said[k]?.add(wordOf(x)); }
    const total = r1(Object.values(by).reduce((a, b) => a + b, 0));
    return { n: w.week, easier: w.kind !== 'build', total, parts: KINDS.filter(([k]) => by[k]).map(([k]) => { used.add(k); return { k, v: r1(by[k]), pct: r1(by[k] / total * 100) }; }) };
  });
  const top = Math.max(0, ...rows.map(r => r.total));
  return { unit, weeks: rows.map(r => ({ ...r, pct: top ? Math.round(r.total / top * 100) : 0 })), kinds: KINDS.filter(([k]) => used.has(k)).map(([k, l]) => [k, WORDS.filter(w => said[k]?.has(w)).join(' / ') || l]) }; // one colour can cover steady and threshold runs: the key names what is there
}

/** The plan before it is started, from the same planner (31 Dec 2026). Saves nothing. planFor/weekOf are js/running.js planFor and runningWeek. */
export function previewBars(S, p, now, { planFor, weekOf }) {
  const T = { ...S, run: { ...(S.run || {}), plan: { ...p, startedAt: now }, done: {}, moved: {} } }, pl = planFor(T); if (!pl?.weeks?.length) return null;
  const B = planBars(pl.weeks.map((_, i) => weekOf(T, i + 1, { now }))); return B.weeks.some(w => w.total) ? B : null;
}

/** The steps that name a pace on My paces. In Urdu each has one word of its own (js/run-ur.js PACE_UR). */
export const PACE_STEPS = Object.freeze(['easy', 'steady', 'threshold', 'interval', 'strides']);
/** A step's word. The paces take theirs from My paces (js/running.js BANDS), so one word is always one pace. */
export const STEP = Object.freeze({ warm: 'Warm up', cool: 'Cool down', easy: BANDS.easy.name, steady: BANDS.marathon.name, threshold: BANDS.threshold.name, interval: BANDS.interval.name, strides: BANDS.strides.name, fast: 'Fast', run: 'Run', race: 'Station', rest: 'Rest' });
/** A run's steps. A run that was made easier is one easy block (its old steps are gone); a run with no steps gives []. */
export function stepsOf(x) {
  if (!isRun(x)) return [];
  if (x.realign || (x.changed && !x.byEffort)) return x.km > 0 ? [{ k: 'easy', text: `${x.km} km` }] : x.mins > 0 && x.changed ? [{ k: 'easy', text: `${x.mins} min` }] : [];
  return Array.isArray(x.blocks) ? x.blocks : [];
}

/** Today's date in the plan: 'before' it starts, 'on', or 'after' its last week. Calendar days, not hours. */
export function planState(startedAt, weeks, now) {
  const no = t => { const d = new Date(t); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
  const day = no(now) - no(startedAt);
  return day < 0 ? 'before' : day >= weeks * 7 ? 'after' : 'on';
}
/** The next runs after today that are still to be done, in date order. days: the screen's own days. */
export const nextRuns = (days = [], today, n = 3) => days.filter(d => d.key > today).flatMap(d => d.items.filter(x => isRun(x) && !x.done).map(x => ({ day: d, x }))).slice(0, n);

/**
 * How wide a finish-time estimate is, as [fastest, slowest] shares of the prediction. The prediction is reasonable up to the
 * half marathon, but one runner can be several per cent off it, more so from a short test. No source gives these exact widths:
 * they are [J], and wider on the slow side on purpose. The marathon keeps its own range (js/running.js predict, PMID 27570626).
 */
export const SPREAD = Object.freeze({ near: [0.98, 1.05], far: [0.98, 1.08], FAR: 4 });
const hm = min => (min >= 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}` : `${min}`);
/** "52–55 min" or "1 h 55 – 2 h 03": whole minutes, the fast end rounded down and the slow end up. */
export function rangeText(lo, hi) {
  const a = Math.floor(lo / 60), b = Math.max(a + 1, Math.ceil(hi / 60));
  return b >= 60 ? `${a >= 60 ? hm(a) : `${a} min`} – ${hm(b)}` : `${a}–${b} min`;
}
/** Finish times from one test: [{ id, name, text }]. pred: js/running.js predict. */
export function finishTimes(pred, testM) {
  if (!pred || !(testM > 0)) return [];
  const one = (id, name, m, secs) => { const [lo, hi] = m / testM > SPREAD.FAR ? SPREAD.far : SPREAD.near; return { id, name, text: rangeText(secs * lo, secs * hi) }; };
  return [one('k5', '5 km', 5000, pred.k5.secs), one('k10', '10 km', 10000, pred.k10.secs), one('half', 'Half marathon', 21097.5, pred.half.secs),
    { id: 'marathon', name: 'Marathon', text: rangeText(pred.marathon.best, pred.marathon.likely) }];
}

/** Who each plan suits, by what they can do now. The distances are the plan's own starting week (js/running.js startKm). */
export function startLine(id, T) {
  if (id === 'first5k') return 'For you if you can walk for 30 minutes.'; // [J]
  return T?.startKm > 0 ? `For you if you already run about ${T.startKm} km a week.` : '';
}
