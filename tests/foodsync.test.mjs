// Food on the coach dashboard: day rows, weekly summary, the dashboard card, and the sync push. Run: node tests/foodsync.test.mjs
import { foodDayRows, foodWeekSummary, placeRows, foodCard, coachPlan, markFoodSent } from '../js/foodsync.js';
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
// 29 Dec 2026: the coach's copy never shows that a calorie target was raised for a few days (Cycle data stays on the phone).
{ const NT = await import('../js/nutrition-targets.js'), N = await import('../js/nutrition.js'), { makePlan } = await import('../js/dietplan.js'), { evaluate } = await import('../js/adapt.js');
  const her = () => { const x = structuredClone(S); Object.assign(x.profile, { heightCm: 165, weightKg: 75, dietGoal: 'lose', pace: 'steady', trainDays: 3, job: 'desk' }); x.food.adapt = { goalSeen: 'lose', dietFrom: NOW - 30 * DAY, cutStart: NOW - 30 * DAY, history: [] }; x.food.weights = [12, 8, 4, 1].map(d => ({ at: NOW - d * DAY, kg: 75 })); return x; };
  const usual = N.targets(her().profile), up = { ...usual, kcal: usual.kcal + 400, protein: usual.protein + 15 }, fit = (t, at) => ({ ...makePlan({}, t, 0), at });
  const a = her(); a.food.plan = fit(usual, NOW - 9 * DAY); markFoodSent(a, foodDayRows('u1', a, NOW), NOW); const was = JSON.stringify(foodWeekSummary(a, NOW).plan);
  a.food.plan = fit(up, NOW); check('a plan refitted above her usual target is not sent, and the summary keeps the last one', coachPlan(a) === undefined && JSON.stringify(foodWeekSummary(a, NOW).plan) === was, was);
  markFoodSent(a, foodDayRows('u1', a, NOW), NOW); a.food.plan = fit(usual, NOW); check('refitted back: the coach sees the same plan with the same date', coachPlan(a).at === NOW - 9 * DAY && JSON.stringify(foodWeekSummary(a, NOW).plan) === was);
  a.food.plan = { ...fit(up, NOW), byCoach: true }; check('a plan the coach wrote is always sent', coachPlan(a) === a.food.plan); a.food.plan = null; check('a deleted plan is cleared', coachPlan(a) === null && foodWeekSummary(a, NOW).plan === null);
  const h = her(), d = evaluate({ weights: Array.from({ length: 14 }, (_, i) => ({ at: NOW - (26 - 2 * i) * DAY, kg: 75 })), goal: 'lose', target: usual, adapt: h.food.adapt, now: NOW, pastShift: 200 });
  h.food.adapt.history = [{ at: NOW, day: '2026-12-29', kind: d.kind, coachSteady: d.coachSteady, choice: 'keep' }]; check('a check-in that rests on higher target days reads as a steady week', d.coachSteady === true && foodWeekSummary(h, NOW).checkin.last.kind === 'steady' && !/higher/i.test(JSON.stringify(foodWeekSummary(h, NOW))));
  // Runs once js/nutrition-targets.js has the hold (claude/cycle-from-flo): everything sent is the same with and without it.
  if (NT.setHungerHold) { const push = async on => { const x = her(), out = []; x.food.plan = fit(usual, NOW - 9 * DAY); markFoodSent(x, foodDayRows('u1', x, NOW), NOW);
      if (on) { NT.setHungerHold(foodDayRows('u1', x, NOW + 3 * DAY).at(-1).at); x.food.plan = fit(N.targets(x.profile), NOW); }
      const raised = N.targets(x.profile).kcal; await pushAll({ uid: 'u1', upsert: async (t, r) => out.push([t, r]), updateMe: async f => { const { diet_plan, last_seen, ...rest } = f; out.push(['me', rest]); } }, x, {}); NT.setHungerHold(null);
      return { raised, plan: coachPlan(x), json: JSON.stringify(out).replace(/"at":"\d{4}-[^"]*T[^"]*"/g, '"at":0') }; };
    const off = await push(false), on = await push(true); let i = 0; while (i < off.json.length && off.json[i] === on.json[i]) i++;
    check('with the hold on, her target rises on the phone and nothing sent changes', on.raised > off.raised && on.json === off.json, on.json.slice(Math.max(0, i - 80), i + 80)); check('no hold wording in what is sent', !/hung|everyday level|paused for a few/i.test(on.json)); }
}
// 29 Dec 2026: PMOS or thyroid ticked in Cycle beside the pill steers the checks on this phone and is never sent.
{ const HP = await import('../js/health-profile.js'), C = await import('../js/nutrition-conditions.js'), SU = await import('../js/supplements.js'), { coachFacts } = await import('../js/coach-context.js'), { summaryModel } = await import('../js/doctor-summary.js'), N = await import('../js/nutrition.js'), { makePlan } = await import('../js/dietplan.js');
  const her = () => { const x = structuredClone(S); Object.assign(x.profile, { heightCm: 165, weightKg: 75, dietGoal: 'lose', healthConfirmedNone: true }); x.food.supp = { flags: [], mine: [], confirmedNone: true }; return x; };
  check('nothing said in Cycle: no condition appears', !C.foodFlags(her()).has('pmos') && !SU.declaredFlags(her()).includes('pmos'));
  // Runs once js/health-profile.js has them (claude/cycle-from-flo).
  if (HP.setCycleConditions) { const look = async list => { HP.setCycleConditions(list); const x = her(), out = [], keep = JSON.stringify(x);
      x.food.plan = C.rankPlan(makePlan(C.applyToAnswers({}, x), N.targets(x.profile), 0), x); x.food.plan.at = 1; const planned = JSON.stringify(x.food.plan);
      await pushAll({ uid: 'u1', upsert: async (t, r) => out.push([t, r]), updateMe: async f => { const { last_seen, ...rest } = f; out.push(['me', rest]); } }, x, {});
      const y = her(), facts = JSON.stringify([coachFacts(y), summaryModel(y, { now: NOW, conditions: true })]), flags = [C.foodFlags(y), new Set(SU.declaredFlags(y))], g = SU.guide(SU.contextOf(y)), dose = SU.doseGate(SU.contextOf(y)); HP.setCycleConditions([]);
      return { sent: JSON.stringify(out).replace(/"at":"\d{4}-[^"]*T[^"]*"/g, '"at":0'), facts, planned, flags, same: JSON.stringify(y) === keep, g: JSON.stringify(g.items.map(i => i.id)), dose: JSON.stringify(dose) }; };
    const none = await look([]); for (const id of ['pmos', 'thyroid']) { const on = await look([id]);
      check(`${id} from Cycle: Food and Supplements both see it`, on.flags.every(f => f.has(id)) && !none.flags.some(f => f.has(id)));
      check(`${id} from Cycle: supplement doses are held as for the same condition told elsewhere`, on.dose !== none.dose, on.dose);
      check(`${id} from Cycle: nothing sent, no coach-chat fact, no doctor page and nothing saved changes`, on.sent === none.sent && on.facts === none.facts && on.planned === none.planned && on.same && !/pmos|pcos|thyroid/i.test(on.sent)); }
    HP.setCycleConditions(['pmos'], () => false); check('another account on this phone gets nothing', !C.foodFlags(her()).has('pmos') && !SU.declaredFlags(her()).includes('pmos')); HP.setCycleConditions([]); }
}
console.log(fails ? `\n${fails} FAILED` : '\nall food sync checks passed');
process.exit(fails ? 1 : 0);
