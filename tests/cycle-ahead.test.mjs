// Plan-ahead windows (js/cycle/ahead.js, flag planAhead, off by default). Synthetic dates only. 22 Dec 2026.
import assert from 'node:assert/strict';
import * as M from '../js/cycle/model.js';
import { estimateNext, rangeHalfWidth } from '../js/cycle/predict.js';
import { aheadWindows, widen, AHEAD, AHEAD_NOTE } from '../js/cycle/ahead.js';
import { FLAG_DEFS, readFlags } from '../js/cycle/flags.js';
import { addDays, diffDays } from '../js/cycle/dates.js';
let n = 0; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; }; const ok = (v, m) => { assert.ok(v, m); n++; };

const woman = lens => { const s = M.blankState('t'); M.giveConsent(s, '2025-01-01T00:00:00.000Z'); let d = '2026-01-05'; M.logPeriodStart(s, d, { today: d }); for (const l of lens) { d = addDays(d, l); M.logPeriodStart(s, d, { today: d }); } return { s, last: d }; };

// 22 Dec 2026, deliberate change: QK said "switch on each and every feature of the app", so the switch now ships on.
// Was: off by default (new, checked on simulated cycles only). A member's own saved "off" is still kept.
ok(FLAG_DEFS.planAhead && FLAG_DEFS.planAhead.default === true && readFlags({ getItem: () => null }).planAhead === true, 'planAhead exists and is on by default');
ok(/simulated/i.test(FLAG_DEFS.planAhead.desc) && /not.*contraception/i.test(FLAG_DEFS.planAhead.desc), 'its description says what it was checked on and what it is not for');

// The widening rule.
eq(widen(1, 6), 1, 'one cycle ahead is the calibrated range itself');
ok(widen(2, 6) > Math.SQRT2 && widen(3, 6) > widen(2, 6), 'further ahead is wider, and wider than independent cycles alone (her typical length is itself an estimate)');
ok(widen(2, 3) > widen(2, 6), 'fewer cycles: wider');

// Six steady cycles.
{
  const { s, last } = woman([28, 29, 28, 27, 28, 29]), today = addDays(last, 3), est = estimateNext(s, today), w = aheadWindows(est);
  eq(w.length, 2, 'two periods ahead of the next one');
  eq(w.map(x => x.k), [2, 3]);
  const half = rangeHalfWidth(est.lengths);
  for (const x of w) {
    eq(x.typical, addDays(last, Math.round(x.k * est.median)), 'centred on k typical cycles after her last start');
    eq(x.from, addDays(last, Math.round(x.k * est.median - half * widen(x.k, 6))), 'from');
    eq(x.to, addDays(last, Math.round(x.k * est.median + half * widen(x.k, 6))), 'to');
    ok(x.from < x.to && diffDays(x.from, x.to) > diffDays(est.rangeStart, est.rangeEnd), 'always a window, wider than the next-period range');
    ok(/between/.test(x.text) && !/\bon \d/.test(x.text), 'worded as a window, never one date');
  }
  ok(diffDays(w[1].from, w[1].to) > diffDays(w[0].from, w[0].to), 'the further one is wider');
  ok(w[0].from > est.rangeEnd, 'for a steady cycle the windows come after the next-period range');
  eq(aheadWindows(est, { count: 1 }).length, 1, 'count is respected'); eq(aheadWindows(est, { count: 9 }).length, AHEAD.MAX_PERIODS, 'never more than the maximum');
  const before = JSON.stringify(s); aheadWindows(estimateNext(s, today)); eq(JSON.stringify(s), before, 'her data is never changed');
  // Overdue: the windows hang off a start that has not come, so nothing is shown.
  eq(aheadWindows(estimateNext(s, addDays(est.rangeEnd, 2))), [], 'nothing when her period is later than her range');
}
// When there is nothing honest to say.
eq(aheadWindows(null), []); eq(aheadWindows({ status: 'none' }), []);
{ const { s, last } = woman([28, 30]); eq(estimateNext(s, addDays(last, 2)).status, 'early'); eq(aheadWindows(estimateNext(s, addDays(last, 2))), [], 'fewer than 3 cycles: nothing'); }
{ const { s, last } = woman([24, 50, 26, 49]); eq(estimateNext(s, addDays(last, 2)).status, 'too_variable'); eq(aheadWindows(estimateNext(s, addDays(last, 2))), [], 'too variable for a range: nothing'); }
{ const { s, last } = woman([28, 28, 28]); M.setSituation(s, 'pregnant', true); eq(aheadWindows(estimateNext(s, addDays(last, 2))), [], 'paused in pregnancy'); }
{ const { s, last } = woman([28, 28, 28]); eq(aheadWindows(estimateNext(s, addDays(last, 200))), [], 'stale: nothing'); }
{ const { s, last } = woman([26, 36, 27, 35]); const e = estimateNext(s, addDays(last, 2)); eq(e.status, 'variable'); const w = aheadWindows(e); ok(w.length === 2 && diffDays(w[0].from, w[0].to) >= 14, 'variable cycles: still shown, and wide'); }

// Wording.
for (const t of [AHEAD_NOTE, FLAG_DEFS.planAhead.label, FLAG_DEFS.planAhead.desc, ...aheadWindows(estimateNext(woman([28, 29, 28]).s, addDays(woman([28, 29, 28]).last, 1))).map(x => x.text)])
  ok(!/fertil|ovulat|safe day|conceiv|accurate|validated|diagnos|treat|cure|unlock|elevate|revolutionis|game-changer|will start/i.test(t), `wording: "${t}"`);
ok(/simulated/i.test(AHEAD_NOTE) && /contraception/i.test(AHEAD_NOTE) && /move/i.test(AHEAD_NOTE), 'the note states the limits');
console.log(`cycle-ahead: all pass (${n})`);
