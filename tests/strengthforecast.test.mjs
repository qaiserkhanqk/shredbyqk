// Strength forecast (js/strengthforecast.js), QK 29 Dec 2026. Run: node tests/strengthforecast.test.mjs
import * as F from '../js/strengthforecast.js';
let fail = 0, n = 0; const ok = (m, c, g) => { n++; if (!c) { fail++; console.log('FAIL', m, JSON.stringify(g ?? '')); } }, near = (a, b, e = .06) => Math.abs(a - b) < e;
const W = 7 * 864e5, T = 1.8e12, go = o => F.forecast({ lift: 'squat', sex: 'male', age: 34, weightKg: 82, now: T, ...o });
const wk = (a, end = 0, x = {}) => a.map((m, i) => ({ ex: 'squat', at: T - (a.length - 1 - i + end) * W, kg: m * 32 / 36, reps: 5, rir: 0, target: 5, ...x }));
// Worked by hand in docs/strength-forecast.md.
let r = go({ sets: wk([120, 120, 120]) }), p = r.points; ok('intermediate man, 120 kg: 123.4 in 12 weeks, 111.6 to 136.5', r.level === 'intermediate' && near(p[2].mid, 123.4) && near(p[2].low, 111.6) && near(p[2].high, 136.5), p);
ok('4 and 8 weeks: 121.6 and 122.7', near(p[0].mid, 121.6) && near(p[1].mid, 122.7), p); ok('no weekly results of their own yet: all from the studies', r.own < 1e-9);
r = F.forecast({ lift: 'deadlift', sex: 'female', age: 29, weightKg: 63, now: T, typed: { kg: 130, reps: 1, at: T } }); ok('advanced woman: 133.3, and the top stops at +10 %', r.level === 'advanced' && near(r.points[2].mid, 133.3) && near(r.points[2].low, 123.7) && near(r.points[2].high, 143), r);
const own = go({ sets: wk([120, 120, 120, 121, 122, 120, 125, 124, 127, 126, 128]) }); ok('eight more weeks: their own results count for about 4 parts in 10, and the range narrows', own.own > .3 && own.own < .5 && own.points[2].high - own.points[2].low < p[2].high - p[2].low, own);
ok('someone gaining faster gets a higher line', own.points[2].mid / own.now > (f => f.points[2].mid / f.now)(go({ sets: wk(Array(11).fill(120)) })), own);
for (const [why, o] of Object.entries({ blocked: { blocked: 'pregnant' }, sex: { sex: null }, data: { sets: wk([120, 121]) }, missed: { attendance: .5 } })) ok(`none: ${why}`, (x => !x.ok && x.why === why)(go({ sets: wk([120, 120, 120]), ...o })), why);
ok('none under 18, or with no age', !go({ sets: wk([120, 120, 120]), age: 16 }).ok && !go({ sets: wk([120, 120, 120]), age: null }).ok);
ok('after a break it waits for three new weeks', go({ sets: wk([120, 121, 122], 4) }).why === 'data' && go({ sets: [...wk([120, 121, 122], 6), ...wk([110, 112])] }).why === 'data');
ok('the plan\'s own build-up is not read as a gain', F.weekly(wk([90, 95, 100], 0, { rir: null }), 'squat', { now: T }).length === 0 && F.weekly(wk([90, 95, 100], 0, { rir: 4 }), 'squat', { now: T }).length === 0);
ok('missed sessions halve the gain', near(go({ sets: wk([120, 120, 120]), attendance: .7 }).points[2].mid, 121.7, .1)); ok('from 60 the rate is halved', near(go({ sets: wk([120, 120, 120]), age: 62 }).points[2].mid, 121.7, .1));
// Limits hold for everyone, whatever they log.
for (const sex of ['male', 'female']) for (const lift of F.LIFTS) for (const kg of [30, 60, 100, 160, 240]) for (const g of [-.02, 0, .01, .04]) for (const len of [3, 6, 12, 24]) {
  const x = F.forecast({ lift, sex, age: 30, weightKg: 75, now: T, sets: wk(Array.from({ length: len }, (_, i) => kg * (1 + g * i)), 0, { ex: lift }) }); if (!x.ok) continue; const R = F.RATE[x.level], q = x.points;
  ok('inside the caps, low ≤ middle ≤ high, no gaps', q.every(v => Number.isFinite(v.low) && v.low <= v.mid && v.mid <= v.high && v.mid <= x.now * (1 + R.cap) + 1e-6 && v.high <= x.now * (1 + R.top) + 1e-6), { sex, lift, kg, g, len, x }); }
// 6,000 made-up lifters who follow the method's own assumptions: this checks the sums, NOT real people.
let seed = 7; const u = () => (seed = seed * 16807 % 2147483647) / 2147483647, z = () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u()); let hit = 0, N = 0, mid = 0, flat = 0; const X = w => Math.log((w + 5) / 5);
for (let i = 0; i < 6000; i++) { const b = .0231 + z() * .049, s0 = 115 + u() * 30, len = i % 2 ? 3 : 11, at = w => s0 * Math.exp(b * X(Math.max(0, w))), x = go({ sets: wk(Array.from({ length: len }, (_, k) => at(k - 2) * Math.exp(z() * .0707))) }); if (!x.ok || x.level !== 'intermediate') continue;
  const real = at(len - 3 + 12) * Math.exp(z() * .03); N++; hit += real >= x.points[2].low && real <= x.points[2].high; mid += Math.abs(Math.log(real / x.points[2].mid)); flat += Math.abs(Math.log(real / x.now)); }
ok('the range holds 8 in 10 of them', hit / N > .75 && hit / N < .86, hit / N); ok('closer than "no change" by at least 3 %', mid < flat * .97, [mid / N, flat / N]);
console.log(fail ? `strengthforecast: ${fail} FAILED of ${n}` : `strengthforecast: all ${n} pass (made-up lifters: ${Math.round(hit / N * 100)} % inside the range, ${Math.round((1 - mid / flat) * 100)} % closer than no change)`); if (fail) process.exit(1);
