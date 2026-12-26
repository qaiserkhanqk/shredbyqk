// Food on the coach dashboard: day rows, weekly summary, the dashboard card, and the sync push. Run: node tests/foodsync.test.mjs
import { foodDayRows, foodWeekSummary, placeRows, foodCard } from '../js/foodsync.js';
import { clientCard, demoData, localClient } from '../js/dash.js';
import { pushAll, syncAge } from '../js/sync.js';
import { estimate, DISH } from '../js/nutrition.js';
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
const DAY = 864e5, NOW = Date.now();
const E = (d, id, o = {}, meal = 'Lunch') => { const ref = { t: 'dish', id }; return { id: id + d, at: NOW - d * DAY, ref, opts: o, meal, name: DISH[id].name, label: '', source: 'photo', ...estimate(ref, o) }; };
const log = []; for (let d = 0; d < 7; d++) log.push(E(d, 'paratha', {}, 'Breakfast'), E(d, 'chicken_karahi', { style: 'restaurant' }), E(d, 'roti', { servings: 2 }), E(d, 'chicken_biryani', {}, 'Dinner'));
const S = { profile: { name: 'Sara', weightKg: 70, heightCm: 165, age: 28, sex: 'female', goal: 'lose' }, sessions: [], food: { log, water: {}, steps: {}, weights: [], places: [{ name: 'Ali Burger Cart', items: [{ name: 'Chicken cheese burger', dish: 'chicken_burger', opts: {} }] }] } };

const rows = foodDayRows('u1', S, NOW);
check('all 8 days sent (empty ones too, so a cleared day clears for the coach)', rows.length === 8 && rows.filter(r => r.kcal > 0).length === 7 && rows.every(r => r.client_id === 'u1' && /^\d{4}-\d\d-\d\d$/.test(r.at)));
check('rows carry totals and dish names, no photos', rows.find(r => r.kcal > 0).kcal > 1000 && rows.find(r => r.kcal > 0).items.length === 4 && !JSON.stringify(rows).includes('data:image'));
const wk = foodWeekSummary(S, NOW);
check('weekly summary: averages, target and QK\'s focus', wk.logged === 7 && wk.kcal > 1000 && wk.target.kcal > 0 && wk.focus.length >= 1, JSON.stringify(wk.focus));
check('places the client added are sent for review', placeRows('u1', S)[0].name === 'Ali Burger Cart');
const card = foodCard(wk, rows, NOW);
check('dashboard food card: days logged, averages vs target', card.daysLogged === 7 && card.avgKcal === wk.kcal && card.target.protein > 0);
check('no food at all → no card', foodCard(null, [], NOW) === null);
const c = clientCard({ id: 'u1', name: 'Sara', food_week: wk }, [], [], [], { now: NOW, food: rows });
check('client card includes food', c.food?.daysLogged === 7);
const demo = demoData(NOW);
check('sample dashboard has food for sample clients', demo.food.length > 0 && demo.profiles[0].food_week);
const me = localClient(S, NOW);
check('demo mode shows this phone\'s food', me.food.filter(r => r.kcal > 0).length === 7 && me.profile.food_week.logged === 7);

// pushAll sends food_days, places and food_week
const calls = [];
const cloud = { uid: 'u1', upsert: async (t, r, c) => calls.push({ t, n: r.length, c }), updateMe: async f => calls.push({ t: 'me', f }) };
await pushAll(cloud, S, {});
check('sync pushes food days (conflict on client_id,at)', calls.some(x => x.t === 'food_days' && x.n === 8 && x.c === 'client_id,at'));
check('sync pushes places', calls.some(x => x.t === 'places' && x.n === 1));
// A day that became empty after a delete is sent as kcal 0, replacing the old server row.
const yKey = foodDayRows('u1', S, NOW).filter(r => r.kcal > 0).slice(-2)[0].at;
const S2 = structuredClone(S); S2.food.log = S2.food.log.filter(e => foodDayRows('u1', { food: { log: [e] } }, NOW).find(r => r.kcal > 0)?.at !== yKey);
check('deleting a day\'s food sends that day as empty', foodDayRows('u1', S2, NOW).find(r => r.at === yKey)?.kcal === 0);
check('sync puts the weekly summary on the profile', calls.filter(x => x.t === 'me').some(x => x.f.food_week?.logged === 7));
check('sync sends the age so online Muhammad knows it', calls.some(x => x.t === 'me' && x.f.age === 28));
check('age is sent on its own, so a missing column can\'t break the main profile sync', calls.filter(x => x.t === 'me' && 'age' in x.f).every(x => Object.keys(x.f).length === 1));
// 26 Dec 2026 (launch audit A01, changed on purpose): completed years, so 29.6 is 29 (it was rounded up to 30).
check('syncAge: whole years 13–100, else null', syncAge(28) === 28 && syncAge('31') === 31 && syncAge(29.6) === 29 && syncAge(12.7) === null && syncAge(null) === null && syncAge('') === null && syncAge(12) === null && syncAge(130) === null && syncAge('abc') === null);
{ const c2 = []; let failedOnce = false;
  const flaky = { uid: 'u1', upsert: async () => {}, updateMe: async f => { if ('age' in f) { failedOnce = true; throw new Error('column "age" does not exist'); } c2.push(f); } };
  await pushAll(flaky, S, {});
  check('if the server has no age column yet, the rest of the profile still syncs', failedOnce && c2.some(f => f.food_week && f.name === 'Sara')); }
// 13 Dec 2026 review (coach.md C2): deleting the last food still sends today's empty day, so the coach's copy clears.
{ const rows = foodDayRows('u', { food: { log: [], water: {} } }, NOW);
  check('last food deleted → 8 empty day rows, today at 0 kcal', rows.length === 8 && rows[7].kcal === 0 && rows[7].items.length === 0, rows.length);
  check('never had a food log → nothing sent', foodDayRows('u', { profile: {} }, NOW).length === 0); }
console.log(fails ? `\n${fails} FAILED` : '\nall food sync checks passed');
process.exit(fails ? 1 : 0);
