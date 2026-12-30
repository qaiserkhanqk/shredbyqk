// Weekly weights for the main lifts (js/loadplan.js), QK 29 Dec 2026. Run: node tests/loadplan.test.mjs
import * as L from '../js/loadplan.js';
import { LIB } from '../js/library.js';
import { PROGRAMS, scheme } from '../js/programs.js';
let fail = 0, n = 0; const ok = (m, c, g) => { n++; if (!c) { fail++; console.log('FAIL', m, JSON.stringify(g ?? '')); } };
const D = 864e5, T = new Date(2027, 0, 4, 12).getTime(), near = (a, b, e = .05) => Math.abs(a - b) < e, B = LIB.benchPress, S5 = { sets: 4, lo: 5, hi: 5 };
const day = (d, kg, reps, x = {}) => [0, 1, 2, 3].map(i => ({ ex: 'benchPress', at: T + d * D + i * 1e5, kg, reps, target: 5, planSets: 4, ...x }));
// The example QK approved: 100 kg for 5 hard reps.
ok('estimated max is 112.5', near(L.maxFrom(100, 5), 112.5)); ok('the plan uses 95 % of it', near(L.typedMax({ kg: 100, reps: 5 }), 106.875)); ok('90 % from more than 6 reps', near(L.typedMax({ kg: 100, reps: 8 }), 100 * 36 / 29 * .9));
ok('sets of 5: 85, 87.5, 90, then easy', [1, 2, 3, 4].map(w => L.weekKg(106.875, 5, w, B)).join() === '85,87.5,90,70');
for (const r of [3, 5, 8, 10]) { const m = L.shareFor(r, 0), w = [3, 2, 1].map(l => Math.round(L.shareFor(r, l) / m * 100)); ok(`${r} reps: about 90, 94, 97 %`, Math.abs(w[0] - 90) <= 2 && Math.abs(w[1] - 94) <= 2 && Math.abs(w[2] - 97) <= 1, w); }
ok('never estimated from more than 10 typed reps', L.typedMax({ kg: 60, reps: 12 }) === null); ok('a single is its own max', L.maxFrom(140, 1) === 140);
const told = { kg: 100, reps: 5, at: T - 1 }, max = s => L.walk(s, 'benchPress', { told }).max, m0 = max([]);
ok('a planned easy set never lowers the max', max(day(0, 85, 5)) === m0 && max(day(0, 85, 5, { rir: 2.5 })) === m0);
ok('one missed rep changes nothing', max(day(0, 90, 4)) === m0); ok('two missed reps: 5 % down', near(max(day(0, 90, 3)), m0 * .95));
ok('missed twice running: 10 % more', near(max([...day(0, 90, 3), ...day(3, 85, 3)]), m0 * .95 * .9)); ok('much harder than planned: 3 % down', near(max(day(0, 85, 5, { rir: 0 })), m0 * .97));
ok('easy: up 2.5 % on the bench, once a week', near(max([...day(0, 85, 5, { rir: 4 }), ...day(3, 85, 5, { rir: 4 })]), m0 * 1.025)); ok('three weeks off: 10 % lower', near(max([...day(0, 85, 5), ...day(25, 72.5, 5)]), m0 * .9));
ok('warm-ups and demo sets do not count', max(day(0, 140, 5, { type: 'W' })) === m0 && max(day(0, 140, 5, { demo: true })) === m0);
ok('a lighter weight done as asked does not lower the plan', max(day(0, 75, 5)) === m0);
const rx = L.prescribe('benchPress', B, [], S5, { week: 2, told, now: T }); ok('today: weight, reps, sets and the reason', rx.kg === 87.5 && rx.reps === 5 && rx.sets === 4 && /2 reps left/.test(rx.why), rx);
ok('easy week: lighter and fewer sets', (r => r.kg === 70 && r.sets === 3)(L.prescribe('benchPress', B, [], S5, { week: 4, told, now: T }))); ok('nothing known: no number is made up', L.prescribe('benchPress', B, [], S5, { now: T }) === null);
ok("today's own sets do not move today's weight", L.prescribe('benchPress', B, day(0, 85, 1), S5, { week: 1, told, now: T + 1e6 }).kg === 85);
const a = L.ahead([{ ex: 'benchPress', item: B, scheme: S5 }, { ex: 'squat', item: LIB.squat, scheme: S5 }], { benchPress: m0 }, { week: 3 });
ok('12 weeks for the lifts we know, starting from this week', a.length === 1 && a[0].weeks.length === 12 && a[0].weeks[0].kg === 90 && a[0].weeks[1].easy, a);
ok('beginner plans and 10 × 10 stay as they were', !L.onWave('squat', S5, { level: 'Beginner' }) && !L.onWave('squat', { sets: 10, lo: 10, hi: 10 }, { level: 'Advanced' }) && !L.onWave('dbBench', S5, {}));
for (const p of PROGRAMS) for (const d of p.plan) for (const it of d.items) if (L.onWave(it[0], scheme(it[1], it[2]), p)) ok(`${p.id} ${it[0]} is a barbell lift`, LIB[it[0]]?.equipment === 'Barbell', it);
// 24 weeks of real-feeling lifters: they find their weight, hardly miss, and never drift down.
const live = ({ true0, typed = null, ans = true }) => { const log = [], w3 = []; let miss = 0; for (let w = 0; w < 24; w++) for (const d of [0, 3]) { const at = T + (w * 7 + d) * D, p = L.prescribe('squat', LIB.squat, log, S5, { week: w % 4 + 1, told: typed && { ...typed, at: T - 1 }, now: at }) || { kg: 60, sets: 4 }, M = true0 * (1 + .0025 * w); if (!d && w % 4 === 2) w3.push(p.kg);
  for (let i = 0; i < p.sets; i++) { const can = 37 - 36 * p.kg / M - i * .4, l = can - 5, reps = Math.max(1, Math.min(5, Math.floor(can))); if (reps < 5) miss++; log.push({ ex: 'squat', at: at + i * 3e5, kg: p.kg, reps, target: 5, planSets: p.sets, rir: ans ? (l >= 3.5 ? 4 : l >= 1.5 ? 2.5 : l >= .5 ? 1 : 0) : null }); } } return { w3, miss }; };
for (const [name, o, lo] of [['typed honestly', { true0: 120, typed: { kg: 106.7, reps: 5 } }, 95], ['typed honestly, no answers', { true0: 120, typed: { kg: 106.7, reps: 5 }, ans: false }, 95], ['typed 15 % too high', { true0: 120, typed: { kg: 122, reps: 5 } }, 92.5], ['typed 20 % too low', { true0: 120, typed: { kg: 85, reps: 5 } }, 92.5], ['nothing typed, strong', { true0: 160 }, 115], ['nothing typed, no answers', { true0: 120, ans: false }, 90], ['weak', { true0: 70 }, 50]]) { const r = live(o); ok(`${name}: ends near their level with few misses`, r.w3.at(-1) >= lo && r.w3.at(-1) <= o.true0 * 1.06 * .9 && r.miss <= 12, r); }
// ---- 29 Dec 2026: the independent review's findings, one check each ----
{ const { prescribe, walk, typedMax, ahead, typedProblem } = L, sc = { sets: 3, lo: 5, hi: 5 }, typed = { kg: 100, reps: 5, at: T };
  const sets = (at, kg, reps, rir, k = 3, ex = 'benchPress') => Array.from({ length: k }, (_, i) => ({ ex, at: at + i * 1e5, kg, reps, rir, target: 5, planSets: k }));
  let log = []; const w1 = []; // 1. everything done as planned, "easy" in the easy week: 24 weeks, twice a week
  for (let w = 0; w < 24; w++) for (const d of [0, 3]) { const now = T + (w * 7 + d + 1) * D, week = w % 4 + 1, r = prescribe('benchPress', B, log, sc, { week, told: typed, now }); if (week === 1 && !d) w1.push(r.kg); log.push(...sets(now, r.kg, 5, [2.5, 2.5, 1, 4][week - 1], r.sets)); }
  ok('1. "easy" in the easy week never lowers the next month', w1.every((k, i) => !i || k >= w1[i - 1]), w1); ok('1. half a year done as planned goes up, not wildly', w1.at(-1) > w1[0] && w1.at(-1) < w1[0] * 1.15, w1);
  ok('1. "easy" on a reduced day lowers nothing', walk(sets(T + D, 67.5, 5, 4), 'benchPress', { told: typed }).max >= typedMax(typed));
  const sq = sets(T, 140, 5, 1, 3, 'squat'), back = off => prescribe('squat', LIB.squat, sq, sc, { week: 1, now: T + off * D }).kg; // 2. time off
  ok('2. 30 days off: lighter on the first day back; 200 days: lighter still', back(30) < back(7) && back(200) < back(30) && back(20) === back(7), [7, 20, 30, 200].map(back));
  const old = d => prescribe('benchPress', B, [], sc, { week: 1, told: typed, now: T + d * D }).kg; ok('2. a set typed two months ago is lowered too', old(60) < old(1), [old(1), old(60)]);
  const row = light => ahead([{ ex: 'benchPress', item: B, scheme: sc }], { benchPress: typedMax(typed) }, { week: 3, light })[0].weeks; ok('7. a light week is light in the table', row(true)[0].easy && row(true)[0].kg < row(false)[0].kg && !row(true)[2].easy, row(true).slice(0, 3));
  for (const [ex, kg, reps, weightKg, logged, want] of [['squat', 1000, 5, 80, null, 'heavy'], ['benchPress', 300, 5, 80, null, 'heavy'], ['benchPress', 140, 5, 80, 80, 'heavy'], ['benchPress', 15, 5, 60, null, 'light'], ['benchPress', 20, 1, 60, null, 'light'], ['squat', 100, 5, 80, null, ''], ['deadlift', 220, 5, 80, null, ''], ['benchPress', 40, 5, 55, null, ''], ['squat', 100, 5, null, null, '']]) { const g = typedProblem(ex, { kg, reps }, { weightKg, logged }); ok(`8. ${ex} ${kg} × ${reps} at ${weightKg} kg: ${want || 'accepted'}`, g === want, g); }
  ok('8. no weight is planned when the empty bar is too much', prescribe('benchPress', B, [], sc, { told: { kg: 15, reps: 5, at: T }, now: T + D }) === null);
  const up = []; let l2 = []; for (let w = 0; w < 6; w++) { const now = T + (w * 7 + 1) * D; up.push(prescribe('benchPress', B, l2, sc, { week: 1, told: { kg: 40, reps: 5, at: T }, now }).kg); l2.push(...sets(now, 60, 5, 1)); }
  ok('8. typed 40, lifting 60: the plan catches up within three sessions', up[3] >= 50 && up[5] <= 60, up);
  const slip = walk([...sets(T + D, 85, 5, 2.5), ...sets(T + 8 * D, 875, 5, 2.5, 1)], 'benchPress', { told: typed }).max; ok('8. one mistyped log entry moves the plan by a quarter at most', slip <= typedMax(typed) * 1.26, slip);
  const { nextFor } = await import('../js/progression.js'), h = sets(T, 90, 5, 1), plain = nextFor(B, h, { scheme: sc }), kept = nextFor(B, h, { scheme: sc, capKg: 85 }); // 3 and 4. kept off the build-up
  ok('4. someone kept off the build-up never gets more than its lightest week', plain.kg >= 90 && kept.kg === 85 && nextFor(B, h, { scheme: sc, capKg: 200 }).kg === plain.kg, [plain.kg, kept.kg]);
}
console.log(fail ? `loadplan: ${fail} FAILED of ${n}` : `loadplan: all ${n} pass`); if (fail) process.exit(1);
