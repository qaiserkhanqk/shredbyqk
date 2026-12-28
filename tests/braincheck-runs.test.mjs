// 26 Dec 2026 (Mind and Digital Twin brief, item 3): Symbol Match and Sequence Memory. A real clock deadline, empty and
// interrupted runs kept apart from real zeros, no pooling of same-day retries, no cause drawn from one result.
// Synthetic data only. Run: TZ=Asia/Dubai node tests/braincheck-runs.test.mjs
import assert from 'node:assert/strict';
import * as B from '../js/braincheck.js';
import { readFileSync } from 'node:fs';
let n = 0, bad = 0; const t = (name, f) => { try { f(); n++; console.log('ok  ', name); } catch (e) { bad++; console.log('FAIL', name, '—', String(e.message).split('\n').slice(0, 4).join(' ')); } };
const DAY = 864e5, now = new Date(2026, 11, 26, 9).getTime();
const sym = (d, symbol, o = {}) => ({ at: now - d * DAY, symbol, wrong: 1, v: B.SYMBOL_V, ...o });

t('a right tap at 92 seconds earns nothing, however late the timer is', () => {
  const r = B.symbolRun(1000); for (let i = 0; i < 20; i++) assert.equal(B.symbolTap(r, r.trial.digit, 1000 + i * 1000), true);
  assert.equal(B.symbolTap(r, r.trial.digit, 1000 + 92000), false); assert.equal(B.symbolScore(r.answers).correct, 20);
});
t('the 60 second line: 59,999 ms counts, 60,000 ms does not', () => {
  const r = B.symbolRun(0); assert.equal(B.symbolTap(r, r.trial.digit, 59999), true); assert.equal(B.symbolTap(r, r.trial.digit, 60000), false); assert.equal(r.answers.length, 1);
  assert.equal(B.symbolLeft(r, 0), 60); assert.equal(B.symbolLeft(r, 59001), 1); assert.equal(B.symbolLeft(r, 60000), 0); assert.equal(B.symbolLeft(r, 92000), 0);
});
t('a new symbol follows each counted tap', () => { const r = B.symbolRun(0, () => 0); assert.equal(r.trial.digit, 1); B.symbolTap(r, 9, 10, () => 0.99); assert.equal(r.trial.digit, 9); assert.equal(r.answers[0].ok, false); });
t('no touches: incomplete, so there is no result to save', () => { assert.equal(B.symbolResult(B.symbolRun(0)), null); });
t('all wrong is a real zero, with its errors', () => { const r = B.symbolRun(0); for (let i = 0; i < 5; i++) B.symbolTap(r, r.trial.digit % 9 + 1, i); const x = B.symbolResult(r); assert.equal(x.symbol, 0); assert.equal(x.wrong, 5); assert.equal(x.attempted, 5); });
t('15, 20, 23, 30 then a run with no touches: no "down", and the last result is still 30', () => {
  const r = B.speedTrend([sym(5, 15), sym(4, 20), sym(3, 23), sym(2, 30), sym(1, 0, { wrong: 0 })], 'symbol'); assert.equal(r.status, 'building'); assert.equal(r.last, 30);
  const more = [sym(6, 15), sym(5, 20), sym(4, 23), sym(3, 30), sym(2, 30)]; assert.equal(B.speedTrend([...more, sym(1, 0, { wrong: 0 })], 'symbol').status, 'same');
});
t('a real zero is still compared', () => assert.equal(B.speedTrend([sym(5, 15), sym(4, 20), sym(3, 23), sym(2, 30), sym(1, 0, { wrong: 8 })], 'symbol').status, 'down'));
t('a zero baseline then 31 is not "same"', () => {
  assert.equal(B.speedTrend([sym(5, 5), sym(4, 5), sym(3, 5), sym(2, 0, { wrong: 9 }), sym(1, 31)], 'symbol').status, 'up');
  assert.equal(B.speedTrend([sym(5, 5), sym(4, 5), sym(3, 5), sym(2, 0, { wrong: 9 }), sym(1, 0, { wrong: 9 })], 'symbol').status, 'same');
});
t('retries in one sitting are one day, the latest', () => {
  const day1 = [15, 20, 23, 30, 31, 40].map((v, i) => sym(1, v, { at: now - DAY + i * 9e4 })); assert.equal(B.speedTrend(day1, 'symbol').status, 'building');
  const r = B.speedTrend([...day1, sym(0, 20)], 'symbol'); assert.equal(r.status, 'down'); assert.equal(r.base, 40);
});
t('the two tasks have separate practice runs', () => { const runs = [sym(5, 15), sym(4, 20), sym(3, 23), { at: now, span: 6 }]; assert.equal(B.speedTrend(runs, 'span').status, 'warmup'); assert.equal(B.speedTrend(runs, 'span').left, 3); });
t('runs timed by the old counter are kept, count as practice, and are not compared with new ones', () => {
  const old = [9, 8, 7, 6].map(d => sym(d, 60, { v: undefined })), copy = JSON.stringify(old);
  assert.equal(B.speedTrend([...old, sym(1, 30)], 'symbol').status, 'building'); assert.equal(B.speedTrend([...old, sym(1, 30), sym(0, 30)], 'symbol').status, 'same'); assert.equal(JSON.stringify(old), copy);
});
t('Sequence Memory: an empty box is not an answer; a wrong one is', () => { assert.equal(B.spanAnswer('', [1, 2, 3]), null); assert.equal(B.spanAnswer('  ', [1, 2, 3]), null); assert.equal(B.spanAnswer('1 2 3', [1, 2, 3]), true); assert.equal(B.spanAnswer('124', [1, 2, 3]), false); });
t('one lower result draws no cause and changes nothing in the plan', () => {
  const o = { gate: { exercise: true } }; assert.deepEqual(B.brainPlan({}, { symbol: 'down', span: 'down' }, o), B.brainPlan({}, { symbol: 'same' }, o));
  for (const f of ['braincheck.js', 'vitals.js', 'braincheck-ui.js']) assert.doesNotMatch(readFileSync(new URL('../js/' + f, import.meta.url), 'utf8'), /commonest reason|sign of short or poor sleep/i);
});
console.log(`braincheck-runs: ${n} passed, ${bad} failed`); if (bad) process.exit(1);
