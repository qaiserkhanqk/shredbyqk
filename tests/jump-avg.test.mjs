// Jump tracking by the day's average (js/jump-avg.js), build 2, 23 Dec 2026.
import assert from 'node:assert/strict';
import { testAverage, jumpDays, jumpDayReadiness, historyLine, basisLine, isAvg, MIN_DAYS, OLD_LABEL, WHY } from '../js/jump-avg.js';
import { addJump, mergeJumps } from '../js/jumps.js';
import { perfSummary, cleanPerf, alertsFor } from '../js/coachperf.js';

const D = 864e5, NOW = new Date(2026, 11, 23, 9).getTime();
let n = 0; const t = (name, f) => { f(); n++; };

t('a test averages its clean jumps and keeps the best', () => {
  const a = testAverage([{ heightCm: 30 }, { heightCm: 34 }, { heightCm: 32 }]);
  assert.deepEqual(a, { avgCm: 32, bestCm: 34, n: 3 });
  // a flagged jump is left out of the average but can still be the best shown
  assert.deepEqual(testAverage([{ heightCm: 30 }, { heightCm: 50, flagged: 'odd landing' }]), { avgCm: 30, bestCm: 50, n: 1 });
  assert.deepEqual(testAverage([{ heightCm: 28, flagged: 'x' }]), { avgCm: 28, bestCm: 28, n: 1 });
  assert.equal(testAverage([]), null);
  assert.equal(testAverage([{ heightCm: 0 }, { heightCm: NaN }]), null);
});

t('a day average is the mean of every jump that day, weighted by test size', () => {
  const days = jumpDays([{ at: NOW, cm: 34, avgCm: 32, n: 3 }, { at: NOW + 6e4, cm: 31, avgCm: 30, n: 1 }]);
  assert.equal(days.length, 1); assert.equal(days[0].avgCm, 31.5); assert.equal(days[0].n, 4); assert.equal(days[0].bestCm, 34); assert.equal(days[0].method, 'average');
});

t('old best-only records are kept, labelled, and never counted as averages', () => {
  const old = [{ at: NOW - 5 * D, cm: 40 }, { at: NOW - 4 * D, cm: 41 }];
  const days = jumpDays(old);
  assert.ok(days.every(d => d.method === 'best' && d.avgCm === null));
  assert.ok(!isAvg(old[0]));
  assert.match(historyLine(old[0]), new RegExp(OLD_LABEL.replace(/[()]/g, '\\$&')));
  assert.equal(historyLine({ at: NOW, cm: 34, avgCm: 32, n: 3 }), '32.0 cm average of 3 · best 34.0');
  assert.equal(historyLine({ at: NOW, cm: 34, avgCm: 34, n: 1 }), '34.0 cm average of 1');
});

t('change-over: with only old records, best is compared with best exactly as before', () => {
  const hist = [40, 41, 39, 40, 42, 40].map((cm, i) => ({ at: NOW - (7 - i) * D, cm }));
  const r = jumpDayReadiness([...hist, { at: NOW, cm: 34, avgCm: 31, n: 3 }], NOW);
  assert.equal(r.basis, 'best'); assert.equal(r.status, 'fatigued'); assert.equal(r.left, MIN_DAYS);
  assert.ok(r.pct < -10); // 34 against a usual of about 40.3: the old jumpReadiness(34, [40,41,39,40,42,40]) answer
  assert.match(basisLine(r), /best with best/);
});

t('an average is never compared with a best', () => {
  // three old best days of 40, today's average is 36 and best 40: on averages this would look like a drop; like-for-like it is level
  const hist = [40, 40.5, 39.5].map((cm, i) => ({ at: NOW - (4 - i) * D, cm }));
  const r = jumpDayReadiness([...hist, { at: NOW, cm: 40, avgCm: 36, n: 3 }], NOW);
  assert.equal(r.basis, 'best'); assert.equal(r.status, 'ready');
});

t('once three average days exist, average is compared with average only', () => {
  const avgDays = [32, 32.5, 31.5, 32].map((a, i) => ({ at: NOW - (5 - i) * D, cm: a + 3, avgCm: a, n: 3 }));
  const old = [50, 51, 52].map((cm, i) => ({ at: NOW - (20 - i) * D, cm })); // old bests must not pull the baseline
  const down = jumpDayReadiness([...old, ...avgDays, { at: NOW, cm: 36, avgCm: 29, n: 3 }], NOW);
  assert.equal(down.basis, 'average'); assert.equal(down.left, 0); assert.equal(down.status, 'fatigued');
  // a single good jump no longer hides a tired day: best 36 is above every earlier best, the average is down
  const fine = jumpDayReadiness([...old, ...avgDays, { at: NOW, cm: 35, avgCm: 32.2, n: 3 }], NOW);
  assert.equal(fine.status, 'ready');
  assert.match(basisLine(fine), /average on your last 4 test days/);
});

t('no jump today, or too little history, gives no answer', () => {
  assert.equal(jumpDayReadiness([{ at: NOW - D, cm: 40 }], NOW), null);
  assert.equal(jumpDayReadiness([{ at: NOW - D, cm: 40 }, { at: NOW, cm: 38, avgCm: 37, n: 2 }], NOW), null);
  assert.equal(jumpDayReadiness([], NOW), null);
  // a demo test that is not saved can still be compared (today passed in)
  const hist = [32, 32.5, 31.5].map((a, i) => ({ at: NOW - (5 - i) * D, cm: a + 3, avgCm: a, n: 3 }));
  assert.equal(jumpDayReadiness(hist, NOW, { avgCm: 32, bestCm: 35 }).basis, 'average');
});

t('saving: addJump keeps the average fields, and merging with the Combine loses nothing', () => {
  const S = { jumps: [{ at: NOW - 3 * D, cm: 40 }], combine: { results: {}, history: { cmj: [{ at: NOW - 9 * D, v: 39 }] } } };
  addJump(S, { at: NOW, cm: 34, avgCm: 32, n: 3, source: 'test' });
  assert.ok(mergeJumps(S));
  assert.equal(S.jumps.length, 3);                       // the old record, the Combine's old jump, today's
  assert.deepEqual(S.jumps.map(j => j.cm), [39, 40, 34]); // every old value untouched
  assert.equal(S.jumps.at(-1).avgCm, 32);
  assert.equal(S.combine.results.cmj.value, 34);          // the Combine still shows the best jump
  const before = JSON.stringify(S.jumps); mergeJumps(S); assert.equal(JSON.stringify(S.jumps), before); // idempotent
});

t('coach summary: one row per day with its method; the alert compares like with like', () => {
  const S = { jumps: [...[40, 41, 40, 41].map((cm, i) => ({ at: NOW - (10 - i) * D, cm })), ...[33, 33, 33].map((a, i) => ({ at: NOW - (4 - i) * D, cm: a + 3, avgCm: a, n: 3 })), { at: NOW, cm: 36, avgCm: 32.5, n: 3 }] };
  const p = cleanPerf(perfSummary(S, NOW));
  assert.deepEqual(p.jumps.map(j => j.m), ['b', 'b', 'b', 'b', 'a', 'a', 'a', 'a']);
  assert.equal(p.jumps.at(-1).cm, 32.5);
  // 32.5 against old bests of about 40.5 would be a 20% "drop": a false alarm. Against its own averages it is level.
  assert.equal(alertsFor(p, { now: NOW }).filter(a => a.kind === 'jump').length, 0);
  const S2 = { jumps: [...[33, 33, 33].map((a, i) => ({ at: NOW - (4 - i) * D, cm: a + 3, avgCm: a, n: 3 })), { at: NOW, cm: 36, avgCm: 28, n: 3 }] };
  const a2 = alertsFor(cleanPerf(perfSummary(S2, NOW)), { now: NOW }).find(a => a.kind === 'jump');
  assert.ok(a2); assert.match(a2.why, /average jump/);
  // a payload from an older app version (no m) is read as best-only
  assert.equal(cleanPerf({ at: '2026-12-23', days: [], weeks: [], jumps: [{ d: '2026-12-20', cm: 40 }] }).jumps[0].m, 'b');
});

t('the explanation is plain and makes no claim about the camera', () => {
  assert.ok(WHY.split(/[.!?]/).every(s => s.trim().split(/\s+/).length <= 20));
  assert.doesNotMatch(WHY, /accurate|validated|diagnos/i);
});

console.log(`jump-avg: ${n} tests passed`);
