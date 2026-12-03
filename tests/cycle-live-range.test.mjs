// The cycle range updates through the cycle (2026-11-29). Synthetic and generated cycles only; the real-data figures
// come from tools/live-range-eval.mjs run on the Marquette file (see docs/research/cycle-live-range-2026-11-29.md).
import * as M from '../js/cycle/model.js';
import { addDays, diffDays } from '../js/cycle/dates.js';
import * as P from '../js/cycle/predict.js';
import { evaluate } from '../tools/live-range-eval.mjs';
import { makePopulation } from '../js/cycle/synthpop.js';
let fails = 0;
const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const AT = '2026-01-01T00:00:00.000Z';
function woman(lens, first = '2026-01-05') {
  const s = M.blankState('u'); M.giveConsent(s, AT);
  const starts = [first]; for (const l of lens) starts.push(addDays(starts.at(-1), l));
  for (const st of starts) M.logPeriodStart(s, st, { today: addDays(starts.at(-1), 1), at: AT });
  return { s, last: starts.at(-1) };
}
const { s, last } = woman([28, 29, 27, 28, 30, 28]);
const on = d => P.estimateNext(s, addDays(last, d));
const e0 = on(5), lo = diffDays(last, e0.rangeStart), hi = diffDays(last, e0.rangeEnd);
check('early in the cycle nothing is ruled out, so there is no live line', on(5).live === null && on(lo - 1).live === null);
check('from the first day of her range the window starts today', on(lo).live?.from === addDays(last, lo));
check('the range and date shown at the start of the cycle do not change', on(lo + 2).rangeStart === e0.rangeStart && on(lo + 2).rangeEnd === e0.rangeEnd && on(lo + 2).typicalDate === e0.typicalDate);
let okOrder = true, okNever = true, prevTo = null;
for (let d = lo; d <= hi; d++) { const L = on(d).live; if (!L) { okNever = false; continue; } if (L.typicalDate < L.from || L.typicalDate > L.to) okOrder = false; if (prevTo && L.to < prevTo) okOrder = false; prevTo = L.to; }
check('every day in her range has a live window', okNever);
check('"most likely" is never in the past and never outside the window; the end only moves later', okOrder);
check('as days pass with no period, the most likely date moves later', on(hi).live.typicalDate > e0.typicalDate, `${on(hi).live.typicalDate} vs ${e0.typicalDate}`);
check('past the end of her range there is no live window: the app says "later than your recent cycles"', on(hi + 1).live === null && on(hi + 1).overdue === true);
check('the line says it was updated today, in plain words', /Updated today: no period logged yet/.test(on(lo + 1).live.text));
check('one cycle of history still works (early estimate)', (() => { const w = woman([29]); const e = P.estimateNext(w.s, addDays(w.last, 29)); return e.status === 'early' && !!e.live; })());
check('no live window when cycles vary too much or estimates are paused', (() => { const w = woman([21, 45, 24]); return !P.estimateNext(w.s, addDays(w.last, 28)).live; })());
check('nothing about fertile days or ovulation', !/fertil|ovulat|safe day|conceiv/i.test(JSON.stringify(on(lo + 1).live)));

// Generated cycles: 400 simulated women (regular and irregular), 14 cycles each.
const series = makePopulation(400).map(p => ({ lens: p.truth.map(c => c.length).filter(l => Number.isInteger(l) && l > 10 && l < 90) })).filter(x => x.lens.length >= 3);
const r = evaluate(series);
console.log(`     generated cycles: ${r.people} women, ${r.cycles} cycles, ${r.days} days · live holds ${r.live.holds}% in ${r.live.widthDays} days · rest of the original range holds ${r.staticRest.holds}% in ${r.staticRest.widthDays} days`);
check('generated cycles: the live window is narrower than what is left of the original range', r.live.widthDays < r.staticRest.widthDays);
check('generated cycles: its "most likely" date is at least as close', r.live.missDays <= r.staticRest.missDays + 0.01, `${r.live.missDays} vs ${r.staticRest.missDays}`);
check('generated cycles: it holds the real start at least 70% of the time (irregular groups included)', r.live.holds >= 70, String(r.live.holds));
console.log(fails ? `${fails} FAILED` : 'cycle-live-range: all pass'); if (fails) process.exit(1);
