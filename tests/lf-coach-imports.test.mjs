// Audit M09 and M10 (26 Dec 2026): imported sleep counts one night once, with time awake left out, and a body-fat
// reading is converted only when its unit is known. Invented readings.
// Run: node tests/lf-coach-imports.test.mjs   (TZ=Asia/Dubai and TZ=Asia/Karachi)
import * as H from '../js/health.js';
import { normaliseBody } from '../js/healthsync.js';
let fails = 0, n = 0;
const ok = (name, pass, got) => { n++; if (!pass) fails++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${!pass ? '  — ' + JSON.stringify(got)?.slice(0, 400) : ''}`); };
const T = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime(), off = -new Date(2026, 11, 25).getTimezoneOffset(), now = T(26, 12);
const p = (a, b, sessionId = null, { src = 'ring', stage = 'asleep' } = {}) => ({ type: 'sleep', stage, start: a, end: b, tzOffsetMin: off, sessionId, source: { bundleId: src, name: src } });
const night = list => { const { samples } = H.normaliseHealth(list, { now }); return H.summariseHealth(samples).nights['2026-12-25']; };
const min = list => H.nightSleepMin(night(list));

ok('two overlapping sessions of one source: 23:00 to 07:00 is 8 hours', min([p(T(25, 23), T(26, 5), 'a'), p(T(26, 3), T(26, 7), 'b')]) === 480, night([p(T(25, 23), T(26, 5), 'a'), p(T(26, 3), T(26, 7), 'b')]));
ok('a session inside another adds nothing', min([p(T(25, 23), T(26, 7), 'a'), p(T(26, 1), T(26, 3), 'b')]) === 480);
ok('three in a chain are one night', min([p(T(25, 23), T(26, 2), 'a'), p(T(26, 1), T(26, 5), 'b'), p(T(26, 4), T(26, 7), 'c')]) === 480);
ok('the pieces of two sessions, mixed together, are still one night', min([p(T(25, 23), T(26, 1), 'a'), p(T(26, 0), T(26, 2), 'b'), p(T(26, 2), T(26, 5), 'a'), p(T(26, 5), T(26, 7), 'b')]) === 480);
ok('the same night imported twice counts once', min([p(T(25, 23), T(26, 7), 'a'), p(T(25, 23), T(26, 7), 'a'), p(T(25, 23), T(26, 7), 'z')]) === 480);
ok('two different devices are never added up', min([p(T(25, 23), T(26, 5), 'a'), p(T(26, 3), T(26, 7), 'b', { src: 'watch' })]) === 360);
const gap = [p(T(25, 23), T(26, 2), 'a'), p(T(26, 2), T(26, 3), 'a', { stage: 'awake' }), p(T(26, 3), T(26, 7), 'a')];
ok('an hour awake stays out of the night', min(gap) === 420, night(gap));
ok('and a second, rougher copy of the night does not fill it in', min([...gap, p(T(25, 23), T(26, 7), 'b')]) === 420, night([...gap, p(T(25, 23), T(26, 7), 'b')]));
ok('time awake on another device changes nothing', min([p(T(25, 23), T(26, 7), 'a'), p(T(26, 2), T(26, 3), 'w', { src: 'watch', stage: 'awake' })]) === 480);
const split = night([p(T(25, 23), T(26, 3), 'a'), p(T(26, 6), T(26, 9), 'b')]);
ok('control: split sleep is still two blocks, added', split.asleepMin === 240 && split.splitMin === 180, split);
const one = night([p(T(25, 23), T(26, 7), 'a')]); ok('control: an ordinary night is stored as before', one.asleepMin === 480 && Object.keys(one).sort().join() === 'asleepMin,end,source,sourceName,start,tz', one);
const twice = H.mergeHealth({ nights: { '2026-12-25': { asleepMin: 360, splitMin: 240, start: T(25, 23), end: T(26, 5), source: 'ring' } } }, { nights: { '2026-12-25': night([p(T(25, 23), T(26, 5), 'a'), p(T(26, 3), T(26, 7), 'b')]) } }, { today: '2026-12-26' });
ok('reading again puts right a night saved as 10 hours', H.nightSleepMin(twice.nights['2026-12-25']) === 480, twice.nights);

const fat = (value, unit) => normaliseBody([{ type: 'body_fat_pct', value, unit, start: T(25, 8) }], { now }).fat[0]?.pct ?? null;
ok('0.18 marked as a fraction is 18%', fat(0.18, 'fraction') === 18);
ok('18 marked as a percentage is 18%', fat(18, '%') === 18 && fat(18, 'percent') === 18);
ok('0.45% stays 0.45% and is refused as out of range, never read as 45%', fat(0.45, '%') === null);
ok('an unknown or missing unit is refused', fat(18, 'other') === null && fat(0.18, undefined) === null && fat(0.18, '') === null && fat(18, 'kg') === null);
ok('a fraction outside the range is refused', fat(18, 'fraction') === null && fat(0.01, 'fraction') === null && fat(0.9, 'fraction') === null && fat(NaN, 'fraction') === null);
console.log(`\nlf-coach-imports: ${n - fails} PASS, ${fails} FAIL`); process.exitCode = fails ? 1 : 0;
