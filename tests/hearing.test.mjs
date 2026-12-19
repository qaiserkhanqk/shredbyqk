// Hearing in noise (js/hearing.js): triplets, the adaptive track, the score, own-baseline comparison, wording.
import assert from 'node:assert/strict';
import * as HR from '../js/hearing.js';
import { PROTO_FLAGS } from '../js/proto-flags.js';

let pass = 0, fail = 0;
const ok = (name, fn) => { try { fn(); pass++; console.log('ok  ', name); } catch (e) { fail++; console.log('FAIL', name, '—', e.message); } };
const seq = xs => { let i = 0; return () => xs[i++ % xs.length]; };

// 18 Dec 2026, deliberate change: QK switched every feature on ("switch on each and every feature of the app"). Was: off by default.
ok('switch exists and is on by default', () => assert.equal(PROTO_FLAGS.hearingCheck.default, true));
ok('triplets: three different digits, never 7, never the same as the last one', () => {
  let prev = null;
  for (let i = 0; i < 500; i++) { const t = HR.triplet(Math.random, prev); assert.equal(new Set(t).size, 3); assert.ok(!t.includes(7)); assert.notDeepEqual(t, prev); prev = t; }
});
ok('right means all three in order', () => { assert.ok(HR.isRight([1, 2, 3], [1, 2, 3])); assert.ok(!HR.isRight([1, 2, 3], [1, 3, 2])); assert.ok(!HR.isRight([1, 2, 3], [1, 2])); });

// A simulated listener who hears triplets at or above a true threshold: the score lands near it.
const listen = (thr, rand = Math.random) => {
  let r = HR.newRun({ rand });
  while (!r.done) r = HR.answer(r, r.snr >= thr ? r.current : [9, 9, 9], rand);
  return r;
};
ok('a run is 24 counted triplets and ends with a score', () => { const r = listen(-8); assert.equal(r.trials.length, HR.TEST.triplets); assert.ok(Number.isFinite(r.srt)); });
ok('the score tracks the listener: -8 dB listener scores near -8', () => { const r = listen(-8); assert.ok(Math.abs(r.srt - -8) <= 1.5, r.srt); });
ok('the first triplet is repeated 2 dB easier until heard', () => {
  let r = HR.newRun(); r = HR.answer(r, [9, 9, 9]); assert.equal(r.trials.length, 0); assert.equal(r.snr, 2);
  r = HR.answer(r, r.current); assert.equal(r.trials.length, 1); assert.equal(r.trials[0].snr, 2); assert.equal(r.snr, 0);
});
ok('score = mean of triplets 5-24 and the next level (Smits 2013)', () => {
  const trials = Array.from({ length: 24 }, (_, i) => ({ snr: i < 4 ? 100 : -10 }));
  assert.equal(HR.srt(trials, -10), -10);
});
ok('levels stay inside the range', () => { let r = HR.newRun(); while (!r.done) r = HR.answer(r, r.current); assert.ok(r.trials.every(t => t.snr >= HR.TEST.minSnr)); });

const run = (at, srt, practice = false) => ({ at, srt, practice });
ok('practice run is never a score', () => { const r = run(1, -9, true); assert.equal(HR.meaning(r, [r]).level, 'practice'); assert.equal(HR.baseline([r]), null); });
ok('baseline from the first two counted runs', () => assert.equal(HR.baseline([run(1, -9, true), run(2, -10), run(3, -8), run(4, 0)]), -9));
ok('first counted run: saved, waits for a starting point', () => { const rs = [run(1, -9, true), run(2, -10)]; assert.equal(HR.meaning(rs[1], rs).level, 'first'); });
ok('within 2 dB: same; better; one worse run asks to repeat, two in a row ask to book', () => {
  const base = [run(1, -9, true), run(2, -10), run(3, -10)];
  const same = run(4, -9); assert.equal(HR.meaning(same, [...base, same]).level, 'same');
  const better = run(4, -12.5); assert.equal(HR.meaning(better, [...base, better]).level, 'better');
  const w1 = run(4, -7.5), m1 = HR.meaning(w1, [...base, w1]); assert.equal(m1.level, 'worse'); assert.equal(m1.book, false);
  const w2 = run(5, -7), m2 = HR.meaning(w2, [...base, w1, w2]); assert.equal(m2.book, true);
});
ok('0 dB or worse: book a hearing test straight away', () => { const r = run(2, 1); assert.equal(HR.meaning(r, [run(1, -9, true), r]).book, true); });
ok('no diagnosis words in what the person reads (paper titles aside)', () => {
  const base = [run(1, -9, true), run(2, -10), run(3, -10)], w1 = run(4, -7.5), w2 = run(5, -7);
  const texts = [HR.NOTE, HR.meaning(run(2, 1), []).text, HR.meaning(run(1, 0, true), []).text, HR.meaning(w1, [...base, w1]).text, HR.meaning(w2, [...base, w1, w2]).text,
    HR.meaning(run(4, -9), [...base, run(4, -9)]).text, HR.meaning(run(4, -13), [...base, run(4, -13)]).text, HR.meaning(base[1], base.slice(0, 2)).text];
  const all = texts.join(' ').toLowerCase();
  for (const bad of ['diagnos', 'deaf', 'hearing loss', 'impair', 'tinnitus', 'accurate', 'validated', 'treat', 'cure']) assert.ok(!all.includes(bad), bad);
});
ok('every source has a DOI or licence', () => Object.values(HR.SRC).forEach(s => assert.ok(/doi:|CC BY/.test(s), s)));

console.log(`hearing: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
