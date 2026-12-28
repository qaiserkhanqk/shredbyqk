// Launch fixes, food team (audit J11, J12, J13; 26 Dec 2026): one list of food eaten behind the diary, habits, scores,
// averages and the coach's rows; unknown is never zero; an emptied week clears the coach's copy.
// Synthetic people only, no network. Run: node tests/lf-food-entries.test.mjs
import { eatenEntries, classifyDay, classifyRow } from '../js/fooddays.js';
import { foodEntryKind } from '../js/evidence.js';
import * as N from '../js/nutrition.js';
import * as FS from '../js/foodsync.js';
import * as H from '../js/habits.js';
import { nutritionScore } from '../js/scores.js';
import { weekReport } from '../js/weekly.js';
import { weeklySummary } from '../js/weekly-summary.js';
import { completeDays } from '../js/energy.js';
import { foodHTML } from '../js/coach-food.js';
import { profileBrief } from '../js/chatbot.js';
import { cleanProfile } from '../js/clean.js';
import { pushAll } from '../js/sync.js';

let fail = 0, pass = 0;
const check = (n, ok, d = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d !== '' ? '  — ' + JSON.stringify(d).slice(0, 500) : ''}`); ok ? pass++ : fail++; };
const NOW = new Date(2026, 11, 26, 20, 0).getTime(), DAY = 864e5, realNow = Date.now; Date.now = () => NOW;
const base = { id: 'a', at: NOW - 3600e3, meal: 'Lunch', name: 'Test', kcal: 1000, protein: 60, carbs: 1, fat: 1, ref: { t: 'ing', id: 'egg' }, opts: {} };
const total = log => N.dayTotals(log, NOW).kcal, coach = log => FS.foodDayRows('u', { food: { log } }, NOW).at(-1), prot = log => Object.values(H.proteinByDay(log, NOW))[0] || 0;

/* ---- J11: every reader leaves out the same entries ---- */
const BAD = { deleted: { deleted: true }, 'deleted at': { deletedAt: 1 }, draft: { draft: true }, unconfirmed: { confirmed: false }, pending: { status: 'pending' }, future: { at: NOW + 60e3 }, 'copy of the first': { id: 'a' }, invalid: { invalid: true }, aborted: { aborted: true }, demo: { demo: true }, 'zero servings': { opts: { servings: 0 } }, 'negative grams': { grams: -5 }, 'negative calories': { kcal: -100 }, 'no time': { at: null } };
for (const [name, over] of Object.entries(BAD)) {
  const log = [base, { ...base, id: 'b', ...over }];
  check(`J11 ${name}: out of the diary, the coach's row and the protein habit alike`, total(log) === 1000 && coach(log).kcal === 1000 && prot(log) === 60, [total(log), coach(log).kcal, prot(log)]);
}
check('J11 the same meal eaten twice counts twice', total([base, { ...base, id: 'b' }]) === 2000 && coach([base, { ...base, id: 'b' }]).kcal === 2000 && prot([base, { ...base, id: 'b' }]) === 120);
{ const { id, ...bare } = base, two = [bare, { ...bare }], nameless = two.map(({ name, ...e }) => e);
  check('J11 no ids: an exact copy counts once, another meal at the same time or an unnamed second helping counts', total(two) === 1000 && total([bare, { ...bare, meal: 'Dinner' }]) === 2000 && total(nameless) === 2000, [total(two), total(nameless)]); }
{ // parity with js/evidence.js foodEntryKind over every combination of the fields both read
  const V = { deleted: [undefined, true], draft: [undefined, true], confirmed: [undefined, false], demo: [undefined, true], kcal: [500, '500', null, undefined, 0, -1, 'x'], protein: [20, '20', null, -2], servings: [undefined, 1, '1', 0, -1], at: [NOW - 1e3, NOW + 1e3, null, 'x'] };
  let n = 0, off = []; const go = (ks, e) => { if (!ks.length) { n++; const a = ['counted', 'calorie-free', 'no-calorie-data'].includes(foodEntryKind(e, { now: NOW })), b = eatenEntries([e], NOW).length === 1; if (a !== b) off.push(e); return; } for (const v of V[ks[0]]) go(ks.slice(1), v === undefined ? e : { ...e, [ks[0]]: v }); };
  go(Object.keys(V), { id: 'q', name: 'Q', meal: 'Lunch' });
  check(`J11 the same answer as js/evidence.js foodEntryKind on ${n} made-up entries`, off.length === 0, off.slice(0, 3));
}
{ const log = [{ ...base, id: 'i', at: NOW + 3600e3 - 1, meal: 'Iftar' }], d = N.dayTotals(log, NOW), after = N.dayTotals(log, NOW, NOW + 2 * 3600e3);
  check('J11 a meal put in for later today is listed but not counted, and counts once its time comes', d.items.length === 0 && d.later.length === 1 && d.kcal === 0 && after.items.length === 1 && after.later.length === 0 && after.kcal === 1000, d); }
{ const S = { profile: { age: 31, sex: 'female', weightKg: 60, heightCm: 165, trainDays: 4 }, food: { log: [{ ...base, draft: true }] } }; check('J11 a draft alone gives no Nutrition score', nutritionScore(S, NOW).score === null); }

/* ---- J12: numbers as text, and unknown is not zero ---- */
{ const log = [{ ...base, kcal: '1000', protein: '60' }, { ...base, id: 'b', kcal: '500', protein: '40' }], d = N.dayTotals(log, NOW);
  check('J12 figures saved as text add up as numbers, not as text', d.kcal === 1500 && d.protein === 100 && coach(log).kcal === 1500 && coach(log).protein === 100 && prot(log) === 100, [d.kcal, coach(log)]); }
{ const none = coach([{ ...base, kcal: null, protein: null }]), some = coach([base, { ...base, id: 'b', kcal: null, protein: null }]);
  check('J12 nothing known: the row says null, not 0', none.kcal === null && none.protein === null && none.items[0].kcal === null, none);
  check('J12 partly known: the known part, with the unknown item marked', some.kcal === 1000 && some.items[1].kcal === null && some.items[1].noProtein === true && classifyRow(some).status === 'uncertain', some);
  check('J12 the phone and the coach call the day the same thing', classifyDay([base, { ...base, id: 'b', kcal: null }]).status === classifyRow(some).status);
  check('J12 a cleared day still sends 0, which is what clears the coach\'s copy', coach([]).kcal === 0); }
const wk = (n, over = () => ({})) => Array.from({ length: n }, (_, i) => ({ ...base, id: 'w' + i, at: NOW - (i + 1) * DAY, kcal: 1800, protein: 100, ...over(i) }));
const P = { age: 31, sex: 'female', weightKg: 60, heightCm: 165, trainDays: 4, goal: 'muscle' };
{ const r = weekReport({ log: wk(4, i => (i < 2 ? { protein: null } : {})), profile: P, now: NOW, sessions: [], weights: [] });
  check('J12 the week\'s protein average rests on the days whose protein is known', Math.round(r.avg.protein) === 100, r.avg.protein);
  const all = weekReport({ log: wk(4, () => ({ protein: null })), profile: P, now: NOW, sessions: [], weights: [] });
  check('J12 no day known: no average, and no "add protein" advice', all.avg.protein === null && !all.focus.some(f => f.id === 'protein'), all.avg.protein); }
{ const S = { profile: P, food: { log: wk(4, () => ({ protein: null })) } }, w = FS.foodWeekSummary(S, NOW);
  check('J12 the coach\'s week and Muhammad\'s brief say protein is not known, never 0 g', w.protein === null && !/0 g protein/.test(profileBrief(cleanProfile({ food_week: w }))) && /protein not known/.test(profileBrief(cleanProfile({ food_week: w }))), w.protein);
  const card = FS.foodCard(w, FS.foodDayRows('u', S, NOW), NOW); check('J12 the coach\'s food card shows a dash, not "0 g"', !/>0 g/.test(foodHTML(card)), foodHTML(card).slice(0, 300));
  const s = nutritionScore(S, NOW); check('J12 a score without known protein leaves protein out', s.score > 0 && !('protein' in s.parts) && !/protein/.test(s.why), s); }
check('J12 a day with a food whose calories are unknown is not a complete day for the burn estimate', completeDays([{ ...base, at: NOW - DAY }, { ...base, id: 'b', at: NOW - DAY, kcal: null }], {}, NOW - 5 * DAY, NOW).length === 0);
{ const mon = new Date(2026, 11, 21).getTime(), rows = [0, 1, 2, 3].map(i => ({ at: `2026-12-${21 + i}`, kcal: 1900, protein: i ? 100 : null, incomplete: false, items: [{ meal: 'Lunch', kcal: 900 }, { meal: 'Dinner', kcal: 1000, ...(i ? {} : { noProtein: true }) }] }));
  let sum = null; try { sum = weeklySummary({ food: rows, target: { kcal: 1900, protein: 100 } }, { now: NOW, weekStart: mon }); } catch (e) { sum = { error: e.message }; }
  check('J12 the coach\'s weekly line never counts an unknown day as under target', !/under target on [1-9]/i.test(JSON.stringify(sum)) && !sum.error, sum); }

const fullDay = () => [['Breakfast', 12], ['Lunch', 7], ['Dinner', 1]].map(([meal, h], i) => ({ ...base, id: 'f' + i, meal, at: NOW - h * 3600e3, kcal: 700, protein: 35 }));
/* ---- J13: an emptied week is cleared, a fault is not ---- */
const cloud = () => { const store = {}, sent = []; return { store, sent, uid: 'u', failNext: false, async upsert() {}, async updateMe(x) { if (this.failNext && 'last_seen' in x) { this.failNext = false; throw Error('offline'); } sent.push(x); Object.assign(store, x); }, async sendMenus() {}, async rpc() { return null; }, async since() { return []; } }; };
const quiet = console.warn; console.warn = () => {};
const push = async (c, S) => { try { await pushAll(c, S, {}); return true; } catch { return false; } };
{ const c = cloud(), S = { profile: { ...P }, food: { log: fullDay() }, sessions: [], cloud: {} };
  await push(c, S); check('J13 control: a week with food is sent', c.store.food_week?.logged === 1, c.store.food_week);
  S.food.log = []; c.failNext = true; const ok = await push(c, S);
  check('J13 the clear failed: the coach still has the old week and the phone still owes it', !ok && c.store.food_week?.logged === 1 && S.food.weekSent === 'u');
  await push(c, S); check('J13 …and it goes on the next sync, as an explicit null', c.sent.some(x => 'food_week' in x && x.food_week === null) && c.store.food_week === null, c.store.food_week);
  const n = c.sent.filter(x => 'food_week' in x).length; await push(c, S); check('J13 …once', c.sent.filter(x => 'food_week' in x).length === n || S.food.weekSent === undefined);
}
{ const c = cloud(), S = { profile: { ...P }, food: { log: [] }, sessions: [], cloud: {} }; c.store.food_week = { logged: 5 }; await push(c, S);
  check('J13 a phone that never sent a week (a new phone before its restore) clears nothing', c.store.food_week?.logged === 5); }
{ const c = cloud(), S = { profile: { ...P }, food: { log: fullDay() }, sessions: [], cloud: {} }; await push(c, S);
  S.food.log = []; S.food.adapt = { note: { reasons: ['travel'], at: NOW, week: true, text: 'away' }, history: [{ at: NOW - DAY, day: '2026-12-25', choice: 'keep' }] }; await push(c, S);
  check('J13 no food but a check-in: the check-in still reaches the coach', c.store.food_week && c.store.food_week.logged === 0 && !!c.store.food_week.checkin, c.store.food_week); }
{ const c = cloud(), S = { profile: { ...P }, food: { log: fullDay() }, sessions: [], cloud: {} }; await push(c, S);
  S.food = new Proxy(S.food, { get: (t, k) => { if (k === 'log') throw Error('unreadable'); return t[k]; } }); await push(c, S);
  check('J13 a fault while working the week out never reads as a deletion', c.store.food_week?.logged === 1); }
console.warn = quiet; Date.now = realNow;
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
