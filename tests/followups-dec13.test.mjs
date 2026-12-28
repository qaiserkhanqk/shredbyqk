// Four follow-ups from the 12 Dec 2026 wording review: calorie-free weekly report, the under-18 "still losing" prompt,
// and the weekly review line for a teenager whose weight is falling. Run: node tests/followups-dec13.test.mjs
import * as N from '../js/nutrition.js';
import { weekReport, reportText, weightTrend } from '../js/weekly.js';
import { review } from '../js/weekreview.js';
let fails = 0, count = 0;
const ok = (name, cond) => { count++; if (!cond) { fails++; console.error('FAIL', name); } };
const NOW = new Date('2026-12-13T12:00').getTime(), DAY = 864e5;
const ws = (start, perWeek, days = 28) => Array.from({ length: Math.floor(days / 3) + 1 }, (_, i) => ({ at: NOW - (days - i * 3) * DAY, kg: start + perWeek * (i * 3) / 7 }));

// Under 18 and losing: a parent-and-doctor prompt, with no adult cut-off applied.
const teen = { age: 16, sex: 'female', weightKg: 55, heightCm: 162, goal: 'lose' };
ok('teen losing 0.4 kg a week for four weeks: prompt', N.stillLosingWhy(teen, weightTrend(ws(56.6, -0.4), NOW, 28), NOW) === 'under18');
ok('teen steady: no prompt', N.stillLosingWhy(teen, weightTrend(ws(55, 0), NOW, 28), NOW) === null);
ok('teen gaining: no prompt', N.stillLosingWhy(teen, weightTrend(ws(54, 0.3), NOW, 28), NOW) === null);
ok('teen losing, only ten days of weigh-ins: not yet', N.stillLosingWhy(teen, weightTrend(ws(55.5, -0.4, 10), NOW, 28), NOW) === null);
ok('adult on a cut at a healthy weight: no prompt', N.stillLosingWhy({ ...teen, age: 30, weightKg: 60 }, weightTrend(ws(61, -0.5), NOW, 28), NOW) === null);
ok('underweight adult losing: the adult prompt', N.stillLosingWhy({ age: 30, sex: 'female', weightKg: 45, heightCm: 165 }, weightTrend(ws(46.2, -0.3), NOW, 28), NOW) === 'underweight');
ok('teen text names a parent and a doctor, no diagnosis', /parent/.test(N.STILL_LOSING_U18) && /doctor/.test(N.STILL_LOSING_U18) && !/diagnos|underweight|healthy range/i.test(N.STILL_LOSING_U18));
ok('weekly review tells a losing teen to see a doctor', /doctor/.test(review({ profile: { age: 16 } }, { now: NOW, weights: ws(56.6, -0.4, 20) }).next));
ok('weekly review: steady teen is unchanged', !/doctor/.test(review({ profile: { age: 16 } }, { now: NOW, weights: ws(55, 0, 20) }).next));

// Calorie-free weekly report: no calorie number in any line or in the text sent to QK.
const p = { age: 30, sex: 'male', weightKg: 80, heightCm: 178, goal: 'lose', activity: 'mid' };
const ref = { t: 'dish', id: 'chicken_karahi' };
const log = []; for (let d = 0; d < 7; d++) for (const meal of ['Breakfast', 'Lunch', 'Dinner']) log.push({ at: NOW - d * DAY, meal, ref, kcal: [0, 5, 6].includes(new Date(NOW - d * DAY).getDay()) ? 1500 : 900, protein: 30, opts: { style: 'restaurant' } });
const args = { log, water: {}, weights: ws(81, -0.1), sessions: [], profile: p, now: NOW };
const off = weekReport(args), on = weekReport({ ...args, noCalories: true });
const all = r => [...r.wins, ...r.focus.flatMap(f => [f.title, f.why, f.tip]), ...r.notes, reportText(r)].join('\n');
ok('report has enough days', off.enough && on.enough);
ok('normal report still shows calories', /kcal/.test(all(off)));
ok('calorie-free report: no kcal, no "calories"', !/kcal|calorie/i.test(all(on)));
ok('calorie-free report keeps its advice', on.focus.length === off.focus.length && /protein/.test(reportText(on)));
console.log(fails ? `followups-dec13: ${fails} of ${count} FAILED` : `followups-dec13: all ${count} pass`);
process.exit(fails ? 1 : 0);
