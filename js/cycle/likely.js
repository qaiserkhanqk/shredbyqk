// The day log's four quick answers (29 Dec 2026). Pure: no storage, no DOM, nothing sent anywhere.
// They come from her OWN logs around the same day of her past cycles. With too little history the places are filled in
// one fixed, plain order. The screen shows both the same way and says nothing about her: these are buttons that save a
// scroll, not a finding, a forecast or a pattern (js/cycle/patterns.js alone decides what is called a pattern).
import { addDays, diffDays } from './dates.js';
import { CATEGORIES, FLOW, categoryOn, hasConsent, restartDate, periodOn } from './model.js';

export const LIKELY = Object.freeze({
  SHOW: 4,       // QK, 29 Dec 2026
  NEAR_DAYS: 2,  // [J] judgement: the same cycle day, give or take 2, because cycles differ by a few days
  CYCLES: 6,     // [J] judgement: her last 6 finished cycles, as the rest of this screen uses
  MIN_CYCLES: 2, // [J] judgement: an answer given in one cycle only is not put first
});
/** The fixed order, with the everyday answer of each. Symptoms that carry a safety line (pregnancy, after a birth,
 *  midlife) are never put here unasked: she sees them below, with their own words. */
export const PLAIN = Object.freeze([['pain', 'mild'], ['energy', 'usual'], ['mood', 'okay'], ['sleep', 'ok'], ['bloating', 'mild'], ['headache', 'mild'], ['cravings', 'some'], ['appetite', 'usual'], ['breasts', 'mild'], ['training', 'usual']]);

const word = (k, v) => (k === 'flow' ? FLOW[v] : CATEGORIES[k].options.find(([o]) => o === v)?.[1]);
const row = (key, value, own) => ({ key, value, own, label: `${key === 'flow' ? 'Flow' : CATEGORIES[key].label}: ${word(key, value)}` });
/** @returns up to four { key, value, label, own }: own is true when it comes from her past cycles. One answer per question. */
export function likelyFour(s, date) {
  if (!hasConsent(s)) return [];
  const keys = ['flow', ...Object.keys(CATEGORIES).filter(k => categoryOn(s, k))], out = [];
  const since = restartDate(s, date), starts = s.periods.map(p => p.start).filter(d => d <= date && (!since || d >= since)).sort();
  if (starts.length > 1 && !s.situation?.pregnant && !s.situation?.postpartum) {
    const day = diffDays(starts.at(-1), date), seen = new Map();
    const past = starts.slice(0, -1).map((st, i) => ({ st, end: addDays(starts[i + 1], -1) })).slice(-LIKELY.CYCLES);
    for (const c of past) for (let off = -LIKELY.NEAR_DAYS; off <= LIKELY.NEAR_DAYS; off++) {
      const d = day + off < 0 ? null : addDays(c.st, day + off), log = d && d <= c.end ? s.days[d] : null; if (!log) continue;
      for (const k of keys) if (log[k] != null && word(k, log[k])) {
        const id = `${k}:${log[k]}`, e = seen.get(id) || { k, v: log[k], cycles: new Set(), far: 9 };
        e.cycles.add(c.st); e.far = Math.min(e.far, Math.abs(off)); seen.set(id, e);
      }
    }
    const best = [...seen.values()].filter(e => e.cycles.size >= LIKELY.MIN_CYCLES).sort((a, b) => b.cycles.size - a.cycles.size || a.far - b.far || keys.indexOf(a.k) - keys.indexOf(b.k));
    for (const e of best) if (out.length < LIKELY.SHOW && !out.some(x => x.key === e.k)) out.push(row(e.k, e.v, true));
  }
  const plain = [...(periodOn(s, date) ? [['flow', 'medium']] : []), ...PLAIN];
  for (const [k, v] of plain) if (out.length < LIKELY.SHOW && keys.includes(k) && !out.some(x => x.key === k)) out.push(row(k, v, false));
  return out;
}
