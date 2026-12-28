// Partial, blank and complete-low food days (review 12 Dec 2026, item 12). The member's report, the coach copy and the
// food score must use the same days, and say which days counted and why. Run: node tests/partial-days.test.mjs
import { weekReport, dayKey } from '../js/weekly.js';
import { foodWeekSummary } from '../js/foodsync.js';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c ? '  — ' + JSON.stringify(d) : ''}`); };
const now = Date.parse('2026-12-12T21:00:00'), D = 864e5, at = (back, h) => { const t = new Date(now - back * D); t.setHours(h, 0, 0, 0); return t.getTime(); };
const meal = (back, h, meal, kcal) => ({ at: at(back, h), meal, kcal, protein: kcal / 20, carbs: kcal / 8, fat: kcal / 30, name: 'Daal masoor', ref: { t: 'dish', id: 'daal_masoor' }, opts: {} });
const profile = { sex: 'female', age: 31, heightCm: 162, weightKg: 62, goal: 'maintain', activity: 'moderate' };
// 6 days back .. today: full, full, PARTIAL (one breakfast, marked), BLANK, COMPLETE-LOW (3 small meals), full, full
const log = [], full = b => log.push(meal(b, 8, 'breakfast', 500), meal(b, 13, 'lunch', 700), meal(b, 20, 'dinner', 700));
full(6); full(5); log.push(meal(4, 8, 'breakfast', 350)); log.push(meal(2, 8, 'breakfast', 300), meal(2, 13, 'lunch', 350), meal(2, 20, 'dinner', 300)); full(1); full(0);
const incomplete = { [dayKey(at(4, 12))]: true };
const r = weekReport({ log, profile, now, incomplete, sessions: [] });
ok('5 of 7 days counted: the partial day and the blank day are left out', r.counted.length === 5 && r.logged === 5, r.counted);
const why = Object.fromEntries(r.excluded.map(x => [x.day, x.why]));
ok('each left-out day says why', why[dayKey(at(4, 12))] === 'marked incomplete' && why[dayKey(at(3, 12))] === 'nothing logged', why);
ok('the complete low day counts (real under-eating still shows)', r.counted.includes(dayKey(at(2, 12))));
const S = { profile, food: { log, incomplete }, sessions: [] };
ok('the coach copy uses the same days as the member', foodWeekSummary(S, now).logged === r.logged, foodWeekSummary(S, now).logged);
const r2 = weekReport({ log, profile, now, incomplete: {}, sessions: [] });
ok('control: unmarked, the one-breakfast day is still left out as too little logged', r2.excluded.some(x => x.day === dayKey(at(4, 12)) && x.why === 'too little logged'));
log.push(meal(4, 13, 'lunch', 800), meal(4, 20, 'dinner', 700)); delete incomplete[dayKey(at(4, 12))];
ok('an edit (the rest of that day added, mark removed) changes the review at once', weekReport({ log, profile, now, incomplete, sessions: [] }).counted.length === 6);
console.log(fail ? `partial-days: ${fail} of ${pass + fail} FAILED` : `partial-days: all ${pass} pass`);
process.exit(fail ? 1 : 0);
