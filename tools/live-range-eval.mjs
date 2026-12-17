// How good is the live (mid-cycle) range? Run on real cycles:
//   node tools/live-range-eval.mjs "<path to FedCycleData071012 (2).csv>"
// Marquette "Menstrual Cycle Data" (Fehring 2012), https://epublications.marquette.edu/data_nfp/7. The raw file is
// never stored in the repository. For every cycle with at least one earlier cycle, and every day from the first to
// the last day of the range shown at the start of that cycle on which the period had not yet started, it compares:
//   static: what is left of the original range (today → its last day), with the original "most likely" date
//   live:   the recalculated window (js/cycle/predict.js liveOffsets)
import { loadMarquette } from './lib/marquette.mjs';
import { rangeHalfWidth, liveOffsets, PARAMS } from '../js/cycle/predict.js';

const median = xs => { const a = [...xs].sort((x, y) => x - y), m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
export function evaluate(series) {
  const t = { days: 0, liveHit: 0, staticHit: 0, liveW: 0, staticW: 0, liveErr: 0, staticErr: 0, cycles: 0, people: 0 };
  for (const { lens } of series) {
    let used = false;
    for (let k = 1; k < lens.length; k++) {
      const hist = lens.slice(Math.max(0, k - PARAMS.RECENT), k), truth = lens[k];
      if (Math.max(...hist) - Math.min(...hist) > PARAMS.TOO_VARIABLE) continue;
      const med = median(hist), half = rangeHalfWidth(hist), lo = Math.round(med - half), hi = Math.round(med + half);
      let any = false;
      for (let d = lo; d <= hi && d <= truth; d++) {
        const L = liveOffsets(med, half, d); if (!L) continue;
        any = true; t.days++;
        if (truth >= L.from && truth <= L.to) t.liveHit++;
        if (truth >= d && truth <= hi) t.staticHit++;
        t.liveW += L.to - L.from + 1; t.staticW += hi - d + 1;
        t.liveErr += Math.abs(L.typical - truth); t.staticErr += Math.abs(Math.max(d, Math.round(med)) - truth);
      }
      if (any) { t.cycles++; used = true; }
    }
    if (used) t.people++;
  }
  const pct = (a, b) => Math.round(a / b * 1000) / 10, r = (a, b) => Math.round(a / b * 100) / 100;
  return { people: t.people, cycles: t.cycles, days: t.days, live: { holds: pct(t.liveHit, t.days), widthDays: r(t.liveW, t.days), missDays: r(t.liveErr, t.days) }, staticRest: { holds: pct(t.staticHit, t.days), widthDays: r(t.staticW, t.days), missDays: r(t.staticErr, t.days) } };
}
if (process.argv[1]?.endsWith('live-range-eval.mjs')) {
  if (!process.argv[2]) { console.log('usage: node tools/live-range-eval.mjs <csv>'); process.exit(1); }
  console.log(JSON.stringify(evaluate(loadMarquette(process.argv[2]).series), null, 1));
}
