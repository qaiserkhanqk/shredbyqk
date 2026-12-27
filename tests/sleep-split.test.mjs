// Split sleep and naps (js/health.js summariseHealth → js/brain-signals.js). Brief area 12: a night-shift worker who
// sleeps 4 h + 3 h is not a "very short sleep" day; a nap is shown, not added; what the person types still wins.
// Run: node tests/sleep-split.test.mjs
import * as H from '../js/health.js';
import * as BS from '../js/brain-signals.js';
import * as BT from '../js/brain-today.js';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c ? '  — ' + JSON.stringify(d) : ''}`); };
// 22 Dec 2026: times are on the machine's own clock, and each sleep piece carries the machine's own offset (a watch and
// phone in the same zone). They were fixed at Dubai time (UTC+4), but the check-in that corrects last night is dated on
// the phone's own day: in Los Angeles "11:00 Dubai" was still the evening before, so the correction did not apply.
const T = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime();
const piece = (a, b, src = 'watch') => ({ type: 'sleep', stage: 'asleep', start: a, end: b, source: src, sourceName: 'Apple Watch', tzOffsetMin: -new Date(a).getTimezoneOffset() });
const summ = ps => H.summariseHealth(ps).nights;

const split = summ([piece(T(12, 23), T(13, 3)), piece(T(13, 6), T(13, 9))]);
ok('4 h + 3 h on one night: main 4 h, split 3 h kept', split['2026-12-12']?.asleepMin === 240 && split['2026-12-12']?.splitMin === 180, split);
const nap = summ([piece(T(12, 23), T(13, 6)), piece(T(13, 8, 30), T(13, 9, 10))]);
ok('a 40-minute nap is a nap, not split sleep', nap['2026-12-12']?.napMin === 40 && !nap['2026-12-12']?.splitMin, nap);
const normal = summ([piece(T(12, 23), T(13, 7))]);
ok('a normal night keeps the old shape (no split or nap fields)', normal['2026-12-12']?.asleepMin === 480 && !('splitMin' in normal['2026-12-12']) && !('napMin' in normal['2026-12-12']), normal);
const twoSrc = summ([piece(T(12, 23), T(13, 3), 'watch'), piece(T(13, 6), T(13, 9), 'ring')]);
ok('blocks from two different devices are never added together', !twoSrc['2026-12-12']?.splitMin, twoSrc);

{ // 27 Dec 2026: stages are kept beside the hours, never in place of them.
  const st = (stage, a, b, src) => ({ ...piece(a, b, src), stage }), full = [st('core', T(12, 23), T(13, 3)), st('deep', T(13, 3), T(13, 4)), st('rem', T(13, 4), T(13, 6)), st('awake', T(13, 6), T(13, 6, 20)), st('core', T(13, 6, 20), T(13, 7))];
  const n = summ(full)['2026-12-12'], plain = summ(full.map(x => (x.stage === 'awake' ? x : { ...x, stage: 'asleep' })))['2026-12-12'];
  ok('stages: deep, REM and light minutes, time awake left out', n?.stages?.deep === 60 && n.stages.rem === 120 && n.stages.light === 280, n);
  ok('stages: the hours asleep are the same with and without them', n.asleepMin === plain.asleepMin && n.asleepMin === 460 && !('stages' in plain), [n, plain]);
  const half = summ([st('asleep', T(12, 23), T(13, 5)), st('deep', T(13, 5), T(13, 6)), st('rem', T(13, 6), T(13, 7))])['2026-12-12'];
  ok('stages: a night only partly staged shows none', half?.asleepMin === 480 && !half.stages, half);
  const two = summ([...full, ...full.map(x => ({ ...x }))])['2026-12-12'];
  ok('stages: the same night sent twice is counted once', two?.stages?.deep === 60 && two.asleepMin === 460, two);
  const day = { health: { data: { nights: { '2026-12-12': n } } } }, SC = await import('../js/sleep-core.js'), last = SC.nights(day, { now: T(13, 12) }).at(-1);
  ok('stages: reach the Sleep screen for the device\'s own night', last.src === 'recorded' && last.stages?.deep === 60, last);
  SC.saveNight(day, last.day, { bed: '23:00', wake: '07:00', hours: '6' }, { now: T(13, 12) });
  ok('stages: not shown beside hours the person typed over them', !SC.nights(day, { now: T(13, 12) }).at(-1).stages, SC.nights(day, { now: T(13, 12) }).at(-1)); }
const NOW = T(13, 12), base = {}; for (let d = 1; d <= 30; d++) { const k = new Date(Date.UTC(2026, 10, 12 + d)).toISOString().slice(0, 10); if (k < '2026-12-12') base[k] = { asleepMin: 420, source: 'watch', sourceName: 'Apple Watch' }; }
const S = n => ({ profile: { sex: 'female', age: 35 }, health: { data: { nights: { ...base, '2026-12-12': n } } } });
const sig = s => BS.gather(s, { now: NOW }).signals?.sleep || BS.gather(s, { now: NOW }).sleep;
const sp = sig(S(split['2026-12-12']));
ok('brain sees 7 h of split sleep, and says it was in two blocks', sp?.value === 7 && /two blocks/.test(sp?.say || ''), sp);
const d1 = BT.decideToday(S(split['2026-12-12']), { now: NOW });
ok('no "very short sleep" lighter day for a 4 h + 3 h night', !JSON.stringify(d1).includes('very-short-sleep'), d1.changes);
const d2 = BT.decideToday(S({ asleepMin: 240, source: 'watch', sourceName: 'Apple Watch' }), { now: NOW });
ok('a real 4 h night still gets the lighter day', JSON.stringify(d2).includes('very-short-sleep'), d2.changes);
const typed = { ...S(split['2026-12-12']), readiness: [{ at: NOW - 3600e3, sleepH: 4 }] };
// 20 Dec 2026: QK decision D (pre-launch brief) changed who wins. Before: anything typed won over the watch. Now the
// recorded night is preferred, and a typed figure wins only as an explicit correction of it (sleepFix, saved when the
// person changes the device's prefilled hours on the morning card). Both halves asserted; never added (not 11 h).
ok('a routine typed figure does not replace the recorded split night (decision D), and is never added to it', sig(typed)?.value === 7 && /Apple Watch/.test(sig(typed)?.source || ''), sig(typed));
const fixed = { ...S(split['2026-12-12']), readiness: [{ at: NOW - 3600e3, sleepH: 4, sleepFix: { from: 7, at: NOW - 3600e3 } }] };
ok('an explicit correction wins over the watch, even when the watch looks better (decision D)', sig(fixed)?.value === 4 && /check-in/.test(sig(fixed)?.source || ''), sig(fixed));
console.log(fail ? `sleep-split: ${fail} of ${pass + fail} FAILED` : `sleep-split: all ${pass} pass`);
process.exit(fail ? 1 : 0);
