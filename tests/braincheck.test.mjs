// Brain and mood check (js/braincheck.js).
import assert from 'node:assert/strict';
import * as B from '../js/braincheck.js';
import * as LP from '../js/longevity-plan.js';
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('ok  ', name); };

ok('forms have the published item counts and PHQ-4 is built from GAD-7 and PHQ-9', () => {
  assert.equal(B.PHQ9.length, 9); assert.equal(B.GAD7.length, 7); assert.deepEqual(B.PHQ4, [B.GAD7[0], B.GAD7[1], B.PHQ9[0], B.PHQ9[1]]);
  assert.equal(B.OPTIONS.length, 4);
});
ok('PHQ-9 bands at the published cut-offs', () => {
  const at = s => B.score('phq9', [...Array(9)].map((_, i) => i < s % 9 ? Math.ceil(s / 9) : Math.floor(s / 9)));
  for (const [s, band] of [[4, 'none'], [5, 'mild'], [10, 'moderate'], [15, 'moderately severe'], [20, 'severe']]) { const r = at(s); assert.equal(r.score, s); assert.equal(r.band, band, `${s}`); }
  assert.equal(at(10).flag, true); assert.equal(at(9).flag, false);
});
ok('GAD-7 and PHQ-4 bands and flags', () => {
  assert.equal(B.score('gad7', [2, 2, 2, 2, 2, 0, 0]).band, 'moderate');
  const q = B.score('phq4', [2, 1, 0, 0]); assert.equal(q.flag, true); assert.equal(q.sub.worry, 3); assert.equal(q.band, 'mild');
  assert.equal(B.score('phq4', [1, 1, 1, 0]).flag, false);
});
ok('any answer above 0 on the self-harm question needs support first', () => {
  assert.equal(B.needsSupport('phq9', [0, 0, 0, 0, 0, 0, 0, 0, 1]), true);
  assert.equal(B.needsSupport('phq9', [3, 3, 3, 3, 3, 3, 3, 3, 0]), false);
  assert.equal(B.needsSupport('gad7', [3, 3, 3, 3, 3, 3, 3]), false);
});
ok('addMood refuses incomplete forms; weekly check is due after 7 days', () => {
  assert.throws(() => B.addMood([], 'phq4', [1, 1]));
  const log = B.addMood([], 'phq4', [0, 0, 0, 0], 1000); assert.equal(log.length, 1);
  assert.equal(B.moodDue(log, 1000 + 6 * 864e5), false); assert.equal(B.moodDue(log, 1000 + 8 * 864e5), true);
});
ok('meaning never names a condition', () => {
  for (const [f, a] of [['phq9', [3, 3, 3, 3, 3, 3, 3, 3, 0]], ['gad7', [3, 3, 3, 3, 3, 3, 3]], ['phq4', [3, 3, 3, 3]]]) {
    const m = B.meaning(f, B.score(f, a)).toLowerCase();
    for (const bad of ['depression', 'anxiety disorder', 'diagnos', 'disorder']) assert.ok(!m.includes(bad), `${f}: ${bad}`);
  }
});
ok('sequence span: right adds a digit, two misses end it', () => {
  let s = { len: 3, misses: 0, best: 0 }; s = B.spanStep(s, true); assert.equal(s.len, 4); assert.equal(s.best, 3);
  s = B.spanStep(s, false); assert.equal(s.done, false); s = B.spanStep(s, false); assert.equal(s.done, true); assert.equal(s.best, 3);
  const seq = B.sequence(8, () => 0.5); // a stuck random source must still finish assert.equal(seq.length, 8); for (let i = 1; i < seq.length; i++) assert.notEqual(seq[i], seq[i - 1]);
});
ok('brain speed: warm-up first, then compared with own normal only', () => {
  const runs = v => v.map(x => ({ symbol: x }));
  assert.equal(B.speedTrend(runs([20, 22]), 'symbol').status, 'warmup');
  assert.equal(B.speedTrend(runs([20, 22, 24, 30]), 'symbol').status, 'building');
  assert.equal(B.speedTrend(runs([20, 22, 24, 30, 31]), 'symbol').status, 'same');
  assert.equal(B.speedTrend(runs([20, 22, 24, 30, 30, 22]), 'symbol').status, 'down');
});
ok('brain plan: low mood brings talking and activities, and the doctor line; cards are valid', () => {
  const p = B.brainPlan({ phq9: { band: 'moderate', flag: true } }, { symbol: 'down' });
  assert.ok(p.care.some(c => c.id === 'talk')); assert.ok(p.doctor.some(d => /next couple of weeks/.test(d)));
  for (const k of ['care', 'food', 'habits', 'moves']) for (const c of p[k]) assert.ok(LP.ok(c), `${k}/${c.id}`);
  assert.ok(!B.brainPlan({}).care.some(c => c.id === 'talk'));
  assert.ok(/cannot scan your brain/.test(B.NO_SCAN));
});
console.log(`braincheck: ${n} passed, 0 failed`);
