// Weekly review (js/weekreview.js): four lines, under a minute, honest about gaps. Run: node tests/weekreview.test.mjs
import { review, MAX_WORDS, words } from '../js/weekreview.js';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c ? '  — ' + JSON.stringify(d) : ''}`); };
const NOW = new Date('2026-12-13T19:00:00').getTime(), D = 864e5, at = d => NOW - d * D;
const dk = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const BAN = /\b(bad|fail|failed|poor|lazy|should have|guarantee|diagnos|cure)\w*/i;

const empty = review({}, { now: NOW });
ok('new person: no guessing, says it cannot tell what helped', /Not enough this week/.test(empty.helped), empty);
ok('new person: names the gap (two weeks of nothing logged)', /training \(nothing logged/.test(empty.uncertain), empty.uncertain);

const busy = { profile: { goal: 'lose' }, sessions: [at(1), at(3), at(5), at(8), at(10)].map(a => ({ at: a })),
  mindLog: [1, 2, 3, 4].map(d => ({ at: at(d), sleep: 3 })), firstChoices: [{ at: at(3), mins: 10 }],
  dayBrain: { days: { [dk(at(2))]: { set: { intensity: 'lighter' }, undone: {} }, [dk(at(4))]: { set: { intensity: 'lighter' }, undone: { intensity: true } } } } };
const W = [at(18), at(12), at(6), at(1)].map((a, i) => ({ at: a, kg: 80 - i * 0.4 }));
const r = review(busy, { now: NOW, weights: W, planned: 4 });
ok('changed: training days this week and last, and planned', /3 training days this week \(2 the week before\), 4 planned/.test(r.changed), r.changed);
ok('changed: weight trend only with enough weigh-ins', /fell about 0\.\d kg a week/.test(r.changed), r.changed);
// 13 Dec 2026 review (coach.md C4): "kept" needs a logged workout that day. The fixture's kept day (2 days ago) has no
// log, so it is no longer called kept; the day with a log (3 days ago) is checked in tests/review-coach.test.mjs.
ok('helped: only what they did and kept (no log on the adjusted days, so nothing called kept; one short session)', !/kept/.test(r.helped) && /20 minutes or less once/.test(r.helped), r.helped);
ok('next: one optional step because training fell short of the plan', /^Optional: one short session on \w+day/.test(r.next), r.next);
ok(`under a minute: at most ${MAX_WORDS} words`, r.words <= MAX_WORDS && empty.words <= MAX_WORDS, r.words);
ok('four lines exactly', r.text.split('\n').length === 4);
ok('no blame or medical-claim words', !BAN.test(r.text) && !BAN.test(empty.text), r.text);
const fewW = review(busy, { now: NOW, weights: W.slice(-2), planned: 3 });
ok('two weigh-ins: no weight claim, says weight is uncertain, next asks for weigh-ins', !/kg a week/.test(fewW.changed) && /weight \(fewer than 3/.test(fewW.uncertain) && /weigh in/.test(fewW.next), fewW);
const met = review({ ...busy, mindLog: [] }, { now: NOW, weights: W, planned: 3 });
ok('plan met, sleep missing: next is the sleep tap', /how you slept/.test(met.next), met.next);
const ill = review({ ...busy, dayBrain: { days: { [dk(NOW)]: { ill: true, set: {} } } } }, { now: NOW, weights: W, planned: 5 });
ok('ill today: nothing to add, never a training nudge', /Rest and recovery come first/.test(ill.next), ill.next);
const allSet = review({ ...busy }, { now: NOW, weights: W, planned: 3 });
ok('plan met, data complete: "keep the same week" is a valid answer', /keep the same week/.test(allSet.next), allSet.next);
ok('word counter', words(' a  b\nc ') === 3);
// 22 Dec 2026 (whole-app audit): nights typed on the Sleep screen count as logged sleep. Before, only S.mindLog was read.
{ const { saveNight } = await import('../js/sleep-core.js'); const S2 = { ...busy, mindLog: [] };
  for (const d of [1, 2, 3, 4]) saveNight(S2, dk(at(d)), { hours: '7' }, { now: NOW });
  const r2 = review(S2, { now: NOW, weights: W, planned: 3 });
  ok('nights on the Sleep screen count: sleep is no longer called uncertain', !/sleep \(logged on fewer/.test(r2.uncertain) && !/how you slept/.test(r2.next), { u: r2.uncertain, n: r2.next, nights: Object.keys(S2.sleepLog?.nights || {}).length }); }
console.log(fail ? `weekreview: ${fail} of ${pass + fail} FAILED` : `weekreview: all ${pass} pass`);
process.exit(fail ? 1 : 0);
