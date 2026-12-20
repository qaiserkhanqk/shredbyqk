// Listening practice (js/hearing.js): triplets, the adaptive track, the stored level, what may be stored, wording.
import assert from 'node:assert/strict';
import * as HR from '../js/hearing.js';
import { PROTO_FLAGS } from '../js/proto-flags.js';

let pass = 0, fail = 0;
const ok = (name, fn) => { try { fn(); pass++; console.log('ok  ', name); } catch (e) { fail++; console.log('FAIL', name, '—', e.message); } };
const seq = xs => { let i = 0; return () => xs[i++ % xs.length]; };

// 19 Dec 2026, deliberate change (QK final brief §3: keep unvalidated testing out of the public experience): the switch
// is renamed listeningPractice and OFF for clients. Was (18 Dec): hearingCheck on by default.
// 21 Dec 2026: QK "Turn on everything" (20 Dec): this switch now ships ON; the checks follow the new default.
ok('switch exists, is on by default and is labelled Listening practice', () => {
  assert.equal(PROTO_FLAGS.listeningPractice.default, true); assert.match(PROTO_FLAGS.listeningPractice.label, /Listening practice/); assert.ok(!('hearingCheck' in PROTO_FLAGS));
});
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
// 19 Dec 2026, deliberate change (QK final brief §3): the personal baseline, the 2 dB better/worse rule, the 0 dB
// "book a hearing test" cut-off and the two-in-a-row referral are removed: these recordings have no norms, so no number
// may set a referral, a change or a reassurance. Was: baseline(), CUT and meaning().level/book tests.
ok('no cut-off, baseline or referral is exported any more', () => { assert.equal(HR.CUT, undefined); assert.equal(HR.baseline, undefined); });
ok('every level gets the same words: no score, change, referral or reassurance', () => {
  const texts = [-24, -13, -10, -8, -7, 0, 1, 12].map(srt => HR.meaning(run(5, srt)));
  assert.equal(new Set(texts).size, 1); assert.match(texts[0], /cannot tell/);
  for (const t of texts) assert.doesNotMatch(t, /book|normal|worse|better|same|starting point|accurate|validated|diagnos|impair|treat|cure|dB/i);
  assert.match(HR.meaning(run(1, -9, true)), /Practice finished/);
});
ok('only a finished 24-triplet run may be stored', () => {
  assert.equal(HR.isComplete(null), false); assert.equal(HR.isComplete(HR.newRun()), false);
  let r = HR.newRun(); for (let i = 0; i < 10; i++) r = HR.answer(r, r.current); assert.equal(HR.isComplete(r), false);
  const full = listen(-8); assert.equal(HR.isComplete(full), true);
  assert.equal(HR.isComplete({ ...full, trials: full.trials.slice(0, 23) }), false); assert.equal(HR.isComplete({ ...full, srt: NaN }), false);
});
ok('a fourth digit cannot score a triplet as right', () => assert.ok(!HR.isRight([1, 2, 3], [1, 2, 3, 4])));
ok('sudden hearing advice in the note does not depend on any run', () => { assert.match(HR.NOTE, /get medical help immediately/i); assert.match(HR.NOTE, /audiologist/); });
ok('no diagnosis words in what the person reads (paper titles aside)', () => {
  const all = [HR.NOTE, HR.meaning(run(2, 1)), HR.meaning(run(1, 0, true))].join(' ').toLowerCase();
  for (const bad of ['diagnos', 'deaf', 'hearing loss', 'impair', 'tinnitus', 'accurate', 'validated', 'treat', 'cure']) assert.ok(!all.includes(bad), bad);
});
ok('every source has a DOI or licence', () => Object.values(HR.SRC).forEach(s => assert.ok(/doi:|CC BY/.test(s), s)));

console.log(`hearing: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
