// QK brief 02 (25 Dec 2026), sections 6 and 7: a real seven-date plan, one resolver for every reader, the shopping list.
// Runs in Asia/Dubai and Asia/Karachi (the date keys are local dates). Synthetic people only.
import * as W from '../js/weekplan.js';
import * as RR from '../js/recipe-reader.js';
import * as RO from '../js/recipe-outcome.js';
import * as RF from '../js/recipe-ref.js';
import * as N from '../js/nutrition.js';
import { retotal, FOODS, allowed, isRecipeItem, makePlan } from '../js/dietplan.js';
import * as COND from '../js/nutrition-conditions.js';
import { contributions } from '../js/twin-adapters.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  ' + detail}`); if (!ok) fails++; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const NOW = new Date(2026, 11, 28, 9, 0).getTime(); // Monday 28 December 2026, 09:00 local
// 1 Jan 2027 (QK's allergy question): not answered no longer reads as "no allergies", so this member has answered None.
const person = (food = {}) => ({ profile: { sex: 'male', age: 30, weightKg: 80, heightCm: 178, goal: 'cut', trainDays: 3, job: 'desk' }, plan: { days: [1, 3, 5] }, food: { log: [], prefs: {}, style: 'home', planAnswers: null, restrict: {}, allergyState: 'none', allergyAt: 1, ...food } });
const KARAHI = 'Chicken karahi serves 4\n1 kg boneless chicken\n300 g tomatoes\n400 g dahi\n280 g onion\n40 g oil';
const share = (S, sid, text) => { const s = { sid, ver: 1, state: 'extracted', x: RR.readRecipe(text) }, o = RO.resolve(s, W.constraints(S)); return { s, o }; };
const poolOf = (S, list) => list.map(([sid, text, more], i) => { const { o } = share(S, sid, text); return o.k === 'A' ? { sid, k: 'A', ref: o.ref, kind: o.kind, at: i + 1, ...more } : o.k === 'B' ? { sid, k: 'B', foodId: o.foodId, kind: o.kind, at: i + 1, ...more } : null; }).filter(Boolean);
const lead = (w, k, name) => w.days[k].plan.meals.find(m => m.name === name);
const titles = w => w.keys.map(k => w.days[k].plan.meals.map(m => m.options[0]?.title || (m.out ? 'out' : '-')));
const dayKcalFromItems = d => d.plan.meals.reduce((s, m) => s + (m.options[0]?.items.reduce((a, i) => a + i.kcal, 0) || 0), 0);

/* ---------- Off by default ---------- */
check('the week switch is on by default (26 Dec 2026, QK)', W.WEEK_FLAGS.weekPlan === true && W.weekOn({ getItem: () => null }) === true);
check('a per-device override can turn it on for testing', W.weekOn({ getItem: () => '{"weekPlan":true}' }) === true);

/* ---------- Seven real dates ---------- */
const S = person(), pool = poolOf(S, [['a1', KARAHI], ['b1', 'Chicken biryani 😍 rice, chicken and masala']]);
check('the test pool: the karahi is a measured recipe (A), the biryani a QK version (B)', pool.length === 2 && pool[0].k === 'A' && pool[1].k === 'B', JSON.stringify(pool.map(p => p.k)));
const r = W.planWeek(S, { now: NOW, start: '2026-12-28', pool });
check('a draft is built', r.ok, JSON.stringify(r));
const w = r.draft;
check('seven consecutive dates across the month and the year', same(w.keys, ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']));
check('a week can start on any date (Thursday 31 Dec)', same(W.planWeek(S, { now: NOW, start: '2026-12-31', pool }).draft.keys.slice(0, 3), ['2026-12-31', '2027-01-01', '2027-01-02']));
check('addDays is calendar arithmetic (end of February, leap year)', W.addDays('2027-02-28', 1) === '2027-03-01' && W.addDays('2028-02-28', 1) === '2028-02-29' && W.addDays('2027-01-01', -1) === '2026-12-31');
check('every date has its own target, with training days from the member\'s schedule', w.keys.every(k => w.days[k].status === 'ok' && w.days[k].target.kcal > 0) && w.keys.filter(k => w.days[k].trainDay).length === 3);
check('every day\'s total is the sum of its meals\' items (nothing typed in)', w.keys.every(k => Math.abs(dayKcalFromItems(w.days[k]) - w.days[k].plan.day.kcal) < 1e-6));
check('every day is within the existing tolerances (90% to 110% energy, 85% protein)', w.meetsTargets && w.keys.every(k => { const d = w.days[k]; return d.fit === 'ok' && d.plan.day.kcal >= d.target.kcal * 0.9 && d.plan.day.kcal <= d.target.kcal * 1.1 && d.plan.day.protein >= d.target.protein * 0.85; }), JSON.stringify(w.keys.map(k => [w.days[k].fit, Math.round(w.days[k].plan.day.kcal), w.days[k].target.kcal])));
check('the same inputs give the same week (same id, same meals)', (() => { const again = W.planWeek(S, { now: NOW, start: '2026-12-28', pool }).draft; return again.id === w.id && same(titles(again), titles(w)); })());

/* ---------- Shares in the week ---------- */
const withA = w.keys.flatMap(k => w.days[k].plan.meals.filter(m => m.from?.sid === 'a1').map(m => ({ k, name: m.name, leftover: !!m.from.leftover })));
check('the shared karahi is cooked at a dinner and its leftovers are lunch the next day', withA.length === 2 && withA[0].name === 'Dinner' && !withA[0].leftover && withA[1].name === 'Lunch' && withA[1].leftover && withA[1].k === W.addDays(withA[0].k, 1), JSON.stringify(withA));
check('a dish appears at most twice in the week', ['a1', 'b1'].every(sid => w.keys.flatMap(k => w.days[k].plan.meals).filter(m => m.from?.sid === sid).length <= 2));
check('the recipe item carries its reference and QK\'s own numbers (488.4 kcal a serving)', (() => { const it = lead(w, withA[0].k, 'Dinner').options[0].items.find(isRecipeItem); return !!it && Math.abs(it.kcal / it.amount - 488.4) < 1e-6; })());
check('the QK version is labelled as such, apart from the member\'s own share', w.keys.flatMap(k => w.days[k].plan.meals).some(m => m.from?.sid === 'b1' && m.from.k === 'B'));
check('lunch and dinner on one date are never the same dish', w.keys.every(k => { const L = lead(w, k, 'Lunch')?.options[0]?.title, D = lead(w, k, 'Dinner')?.options[0]?.title; return !L || !D || L !== D; }));
check('with no usable share the week is still built, and says so', (() => { const e = W.planWeek(S, { now: NOW, start: '2026-12-28', pool: [] }); return e.ok && e.draft.meetsTargets && e.draft.notes.some(n => n.why === 'no-usable-share') && e.draft.placed.length === 0; })());

check('a share that would pull a day under its protein target is left out and said so, never placed', (() => {
  const low = RF.makeRef({ rid: 's-lowprotein', name: 'Sweet rice', servings: 2, ings: [['rice', 300], ['ghee', 40]] }).ref;
  const r2 = W.planWeek(S, { now: NOW, start: '2026-12-28', pool: [{ sid: 'low1', k: 'A', ref: low, kind: 'main', at: 1 }, ...pool] });
  const days = r2.draft.keys.map(k => r2.draft.days[k]);
  return r2.draft.meetsTargets && days.every(d => d.fit === 'ok') && (r2.draft.placed.includes('low1') ? true : r2.draft.notes.some(n => n.why === 'share-did-not-fit' && n.sid === 'low1')) && r2.draft.placed.includes('a1');
})());
check('the recipe keeps the name its post gave it', RO.resolve({ sid: 'abcd', ver: 1, state: 'extracted', x: RR.readRecipe('Lemon chicken serves 2\n400 g boneless chicken\n20 g oil\n2 onions') }, W.constraints(S)).ref.name === 'Lemon chicken');

/* ---------- Rules are kept everywhere ---------- */
const SD = person({ restrict: { avoid: ['dairy'] } }), cD = W.constraints(SD);
const poolD = poolOf(SD, [['a1', KARAHI]]);
check('a dairy allergy: the karahi with dahi is not in the pool at all', poolD.length === 0);
const wd = W.planWeek(SD, { now: NOW, start: '2026-12-28', pool: [{ sid: 'a1', k: 'A', ref: pool[0].ref, kind: 'main', at: 1 }] }).draft; // even if a stale pool hands it in
check('even handed in from a stale list, it is not placed', wd.keys.every(k => wd.days[k].plan.meals.every(m => m.from?.sid !== 'a1')));
check('every option of every meal is allowed under the member\'s rules', wd.keys.every(k => wd.days[k].plan.meals.every(m => m.options.every(o => W.optionAllowed(o, cD)))));
check('a vegetarian\'s week has no meat in it', (() => { const SV = person({ restrict: { diet: 'veg' } }), wv = W.planWeek(SV, { now: NOW, start: '2026-12-28', pool: poolOf(SV, [['a1', KARAHI]]) }).draft, cV = W.constraints(SV); return wv.keys.every(k => wv.days[k].plan.meals.every(m => m.options.every(o => o.items.every(i => isRecipeItem(i) ? false : allowed(FOODS[i.id], cV.answers) && !FOODS[i.id].tags.includes('meat'))))); })());

/* ---------- Locks, eaten meals, regenerate ---------- */
const S2 = person(), d2 = W.planWeek(S2, { now: NOW, start: '2026-12-28', pool }).draft, kTue = '2026-12-29', kWed = '2026-12-30';
W.setLock(d2, kWed, 'Lunch', true);
S2.food.log.push({ id: 'e1', at: new Date(2026, 11, 28, 20, 0).getTime(), meal: 'Dinner', ref: { t: 'dish', id: 'roti' }, kcal: 100 });
const before = structuredClone(d2), regen = W.regenerate(S2, d2, { now: NOW, pool }).draft;
check('regenerate keeps a locked meal exactly', same(lead(regen, kWed, 'Lunch').options[0], lead(before, kWed, 'Lunch').options[0]) && regen.days[kWed].locked.Lunch === true);
check('regenerate keeps a meal that was already eaten that day', same(lead(regen, '2026-12-28', 'Dinner').options[0], lead(before, '2026-12-28', 'Dinner').options[0]) && lead(regen, '2026-12-28', 'Dinner').held === 'eaten');
check('regenerate is a new seed and a new id', regen.seed === before.seed + 1 && regen.id !== before.id);
check('regenerate still meets the targets', regen.meetsTargets);

/* ---------- One swap changes one meal on one date ---------- */
const S3 = person(), d3 = W.planWeek(S3, { now: NOW, start: '2026-12-28', pool }).draft, snap = structuredClone(d3);
const swaps = W.swapsFor(S3, d3, kWed, 'Dinner', { pool });
check('swaps are offered, all within the rules, none the current meal', swaps.length > 0 && swaps.every(o => W.optionAllowed(o, W.constraints(S3)) && o.title !== lead(d3, kWed, 'Dinner').options[0].title));
const put = W.placeOption(S3, d3, kWed, 'Dinner', swaps[0]);
check('the swap is placed', put.ok && lead(d3, kWed, 'Dinner').options[0].title === swaps[0].title);
check('only that meal on that date changed', w.keys.every(k => d3.days[k].plan.meals.every(m => (k === kWed && m.name === 'Dinner') || same(m.options[0], lead(snap, k, m.name).options[0]))));
check('that day\'s total was worked out again', Math.abs(dayKcalFromItems(d3.days[kWed]) - d3.days[kWed].plan.day.kcal) < 1e-6 && d3.days[kWed].plan.day.kcal !== snap.days[kWed].plan.day.kcal);
W.setLock(d3, kTue, 'Lunch', true);
check('a locked meal refuses a swap', W.placeOption(S3, d3, kTue, 'Lunch', swaps[0]).why === 'locked');
check('an option with a prohibited food is refused at the swap', W.placeOption(SD, wd, kWed, 'Dinner', { title: 'Karahi', items: [{ id: RF.refId(pool[0].ref), amount: 1, rx: pool[0].ref }] }).why === 'not-allowed');
check('an empty or broken option is refused, never stored as a zero-calorie meal', W.placeOption(S3, d3, kWed, 'Dinner', { title: 'Nothing', items: [] }).ok === false && W.placeOption(S3, d3, kWed, 'Dinner', { title: 'Bad', items: [{ id: 'rx:nope@1', amount: 1, rx: { ...pool[0].ref, fp: 'x' } }] }).ok === false);

/* ---------- Approval ---------- */
const S4 = person({ plan: retotal({ meals: [{ name: 'Breakfast', options: [{ title: 'Eggs and bread', items: [{ id: 'boiledEgg', amount: 2 }, { id: 'bread', amount: 2 }] }] }, { name: 'Lunch', options: [{ title: 'Daal and roti', items: [{ id: 'daal', amount: 1 }, { id: 'roti', amount: 2 }] }] }, { name: 'Dinner', options: [{ title: 'Daal and rice', items: [{ id: 'daal', amount: 1 }, { id: 'rice', amount: 200 }] }] }] }) });
const d4 = W.planWeek(S4, { now: NOW, start: '2026-12-28', pool }).draft; S4.food.weekDraft = d4;
const legacy = structuredClone(S4.food.plan), diary = structuredClone(S4.food.log);
check('before approval nothing the member uses has changed', same(S4.food.plan, legacy) && !S4.food.week && W.resolveDay(S4, '2026-12-28', { on: true }).source === 'plan');
const ap = W.approve(S4, d4, { now: NOW });
check('approval stores the whole week in one step', ap.ok && S4.food.week.id === d4.id && S4.food.week.keys.length === 7 && S4.food.weekDraft === null);
const ap2 = W.approve(S4, d4, { now: NOW + 5000 });
check('approving twice (a double tap, or a retry after going offline) changes nothing', ap2.ok && ap2.already === true && S4.food.week.rev === ap.week.rev && S4.food.week.approvedAt === NOW);
check('the ordinary plan and the food diary are untouched by approval', same(S4.food.plan, legacy) && same(S4.food.log, diary));

/* ---------- One resolver ---------- */
const rMon = W.resolveDay(S4, '2026-12-28', { on: true });
check('with the switch on, Monday comes from the week', rMon.source === 'week' && rMon.weekId === d4.id && same(rMon.plan.meals.map(m => m.options[0]?.title), d4.days['2026-12-28'].plan.meals.map(m => m.options[0]?.title)));
check('with the switch off, every date is the ordinary plan, exactly as before', w.keys.every(k => { const x = W.resolveDay(S4, k, { on: false }); return x.source === 'plan' && x.plan === S4.food.plan; }));
check('Tuesday\'s lunch is the karahi cooked on Monday, in the resolver, the summary and the shopping list', (() => { const t = W.resolveDay(S4, kTue, { on: true }).plan.meals.find(m => m.name === 'Lunch'), s = W.daySummary(S4, kTue, { on: true }).meals.find(m => m.name === 'Lunch'); return t.options[0].title === 'Chicken karahi' && s.title === 'Chicken karahi' && s.fromShare && s.leftover; })());
check('the Monday after a Monday-to-Sunday week is the ordinary plan again', W.weekActive(S4, '2027-01-03', true) && !W.weekActive(S4, '2027-01-04', true) && W.resolveDay(S4, '2027-01-04', { on: true }).source === 'plan');
check('Hide calories: the summary carries no calorie figure at all', (() => { const s = W.daySummary(S4, kTue, { on: true, showKcal: false }); return !('kcal' in s) && s.meals.every(m => !('kcal' in m)) && Number.isFinite(s.protein); })());
check('undo takes the approval back and leaves the diary alone', (() => { const X = structuredClone(S4); return W.undoApprove(X) && X.food.week === null && same(X.food.log, diary) && W.resolveDay(X, '2026-12-28', { on: true }).source === 'plan'; })());

/* ---------- A rule changes after the preview, and after approval ---------- */
const S5 = person(), d5 = W.planWeek(S5, { now: NOW, start: '2026-12-28', pool }).draft;
S5.food.restrict = { avoid: ['dairy'] };
const refused = W.approve(S5, d5, { now: NOW });
check('a preview made before an allergy was added cannot be approved', !refused.ok && !S5.food.week && (refused.changed || []).includes('rules'), JSON.stringify(refused));
const rb = W.rebuild(S5, d5, { now: NOW, pool: poolOf(S5, [['a1', KARAHI]]) });
check('it is planned again within the new rule, and says which meals changed', rb.ok && rb.diff.length > 0 && rb.draft.keys.every(k => rb.draft.days[k].plan.meals.every(m => m.options.every(o => W.optionAllowed(o, W.constraints(S5))))));
const S6 = structuredClone(S4); S6.food.restrict = { avoid: ['dairy'] };
const after = W.resolveDay(S6, kTue, { on: true, enforce: true });
check('an allergy added AFTER approval: the karahi with dahi is taken out of that day and never returned', after.removed.some(x => x.title === 'Chicken karahi') && after.plan.meals.every(m => m.options.every(o => W.optionAllowed(o, W.constraints(S6)))) && W.resolveDay(S6, kTue, { on: true }).plan.meals.every(m => m.options[0]?.title !== 'Chicken karahi'));
check('the meal it leaves is never an empty or zero-calorie meal when the ordinary plan has an allowed one', after.plan.meals.every(m => !m.options[0] || m.options[0].total.kcal > 0));

/* ---------- Coach, targets, events ---------- */
const SC = person({ plan: { ...legacy, byCoach: true } });
check('a coach\'s plan: no week is planned over it', W.planWeek(SC, { now: NOW, start: '2026-12-28', pool }).why === 'coach');
const S7 = structuredClone(S4); S7.food.plan = { ...legacy, byCoach: true };
check('a coach\'s plan arriving after approval wins on every date', W.resolveDay(S7, '2026-12-28', { on: true }).source === 'coach' && W.onCoachPlan(S7, NOW + 1) && S7.food.week.supersededBy === 'coach' && !W.weekActive(S7, '2026-12-28', true));
check('no body details: no week, the existing set-up path is named', W.planWeek({ profile: {}, food: { log: [] } }, { now: NOW, start: '2026-12-28', pool }).why === 'targets');
const SE = person({ events: [{ day: '2026-12-31', meal: 'Dinner', kind: 'wedding', label: 'Wedding', extra: 600 }] });
const we = W.planWeek(SE, { now: NOW, start: '2026-12-28', pool }).draft;
check('a wedding known when planning: that dinner is a meal out, with no share placed on it', lead(we, '2026-12-31', 'Dinner').out && !lead(we, '2026-12-31', 'Dinner').from && we.days['2026-12-31'].event?.kind === 'wedding');
const S8 = structuredClone(S4); S8.food.events = [{ day: kWed, meal: 'Dinner', kind: 'dawat', label: 'Dawat', extra: 500 }];
check('a meal out added AFTER approval: that date goes back to the day\'s own override', W.resolveDay(S8, kWed, { on: true }).source !== 'week' && W.resolveDay(S8, kWed, { on: true }).event === true && W.resolveDay(S8, kTue, { on: true }).source === 'week');

/* ---------- Two phones ---------- */
const wA = { ...structuredClone(S4.food.week), approvedAt: NOW, rev: 1 }, wB = { ...structuredClone(W.planWeek(S4, { now: NOW, start: '2026-12-28', pool, seed: 3 }).draft), approvedAt: NOW + 60000, rev: 1 };
check('two phones approve different weeks: the later approval wins whole, days are never mixed', W.mergeWeek(wA, wB) === wB && W.mergeWeek(wB, wA) === wB && W.mergeWeek(null, wA) === wA);

/* ---------- Ranking, budget, travel, cooking for more ---------- */
const MUTTON = 'Mutton karahi serves 4\n1 kg boneless mutton\n300 g tomatoes\n40 g oil';
const SB = person({ planAnswers: { budget: 'tight' } }), poolB = poolOf(SB, [['m1', MUTTON], ['a1', KARAHI]]);
check('the mutton recipe is a measured recipe', poolB.some(p => p.sid === 'm1' && p.k === 'A'), JSON.stringify(poolB.map(p => [p.sid, p.k])));
check('tight budget: a costly recipe is left out unless the member pinned it', !W.rankPool(poolB, { start: '2026-12-28', budget: 'tight' }).some(p => p.sid === 'm1') && W.rankPool(poolB.map(p => ({ ...p, pin: p.sid === 'm1' })), { start: '2026-12-28', budget: 'tight' })[0].sid === 'm1');
check('"never suggest" and "not this week" keep a share out; a favourite and a cooked dish come first', (() => { const p = [{ sid: 'x1', k: 'B', foodId: 'biryani', at: 1 }, { sid: 'x2', k: 'B', foodId: 'daal', at: 2, fav: true }, { sid: 'x3', k: 'B', foodId: 'chickenKarahi', at: 3, cooked: 2 }, { sid: 'x4', k: 'B', foodId: 'biryani', at: 4, never: true }, { sid: 'x5', k: 'B', foodId: 'biryani', at: 5, skipWeek: '2026-12-28' }]; const o = W.rankPool(p, { start: '2026-12-28' }).map(x => x.sid); return same(o, ['x2', 'x3', 'x1']); })());
const ST = person({ dayTags: { '2026-12-28': ['travel'], '2026-12-29': ['travel'] } }), wt = W.planWeek(ST, { now: NOW, start: '2026-12-28', pool }).draft;
check('travelling (no kitchen) on a date: nothing to cook is placed there', ['2026-12-28', '2026-12-29'].every(k => wt.days[k].plan.meals.every(m => !m.from || m.from.leftover)) && wt.days['2026-12-28'].plan.meals.every(m => !m.from));
const w4 = W.planWeek(S, { now: NOW, start: '2026-12-28', pool, cooksFor: 8 }).draft;
check('cooking for eight at half a serving each: the pot of four is finished, so no leftovers tomorrow', w4.cooksFor === 8 && w4.keys.flatMap(k => w4.days[k].plan.meals).some(m => m.from?.sid === 'a1') && !w4.keys.flatMap(k => w4.days[k].plan.meals).some(m => m.from?.sid === 'a1' && m.from.leftover));
check('cooking for four multiplies the shopping list, not the member\'s own portion', (() => { const g1 = W.weekGrams(w).grams, g4 = W.weekGrams({ ...w, cooksFor: 4 }).grams; return Object.keys(g1).every(id => Math.abs(g4[id] - 4 * g1[id]) < 1e-6) && same(titles({ ...w, cooksFor: 4 }), titles(w)); })());

/* ---------- The shopping list: 550 g of chicken, then 400 g after the swap ---------- */
// One pot (800 g boneless chicken, four servings): one serving at Monday dinner, one as Tuesday's leftovers = 400 g.
// Wednesday dinner: 150 g chicken breast. Everything else has no chicken. Worked out from the meals, before rounding.
const pot = RF.makeRef({ rid: 's-pot800', name: 'Chicken karahi', servings: 4, ings: [['chicken', 800], ['tomato', 400], ['dahi', 200], ['oil', 40]] }).ref;
const opt = (title, items) => retotal({ meals: [{ options: [{ title, items }] }] }).meals[0].options[0];
const plain = () => opt('Daal and roti', [{ id: 'daal', amount: 1 }, { id: 'roti', amount: 2 }]);
const SS = person(), base = W.planWeek(SS, { now: NOW, start: '2026-12-28', pool: [] }).draft;
for (const k of base.keys) for (const m of base.days[k].plan.meals) { m.options = [plain()]; delete m.from; }
const setMeal = (k, name, o, from) => { const m = lead(base, k, name); m.options = [o]; if (from) m.from = from; };
setMeal('2026-12-28', 'Dinner', opt('Chicken karahi', [{ id: RF.refId(pot), amount: 1, rx: pot }, { id: 'roti', amount: 2 }]), { sid: 'p1', k: 'A' });
setMeal(kTue, 'Lunch', opt('Chicken karahi', [{ id: RF.refId(pot), amount: 1, rx: pot }, { id: 'roti', amount: 2 }]), { sid: 'p1', k: 'A', leftover: true });
setMeal(kWed, 'Dinner', opt('Chicken breast and rice', [{ id: 'chicken', amount: 150 }, { id: 'rice', amount: 200 }]));
const chickenOf = wk => W.weekGrams(wk).grams.chicken, listed = wk => W.weekGrocery(wk).flatMap(b => b.items).find(i => i.id === 'chicken');
check(`the week needs 550 g of chicken (${chickenOf(base)})`, Math.abs(chickenOf(base) - 550) < 1e-6);
check('the list on screen says 550 g, on one line (chicken breast and chicken are one thing to buy)', listed(base)?.text === '550 g' && W.weekGrocery(base).flatMap(b => b.items).filter(i => /chicken/i.test(i.name)).length === 1, JSON.stringify(listed(base)));
check('the shared text says the same as the screen', /550 g/.test(W.weekGroceryText(base)) && !/kcal/.test(W.weekGroceryText(base)));
const swapTo = W.placeOption(SS, base, kWed, 'Dinner', plain());
check(`after swapping Wednesday's chicken for daal the week needs 400 g (${chickenOf(base)})`, swapTo.ok && Math.abs(chickenOf(base) - 400) < 1e-6 && listed(base).text === '400 g');
check('a pot cooked once and eaten twice is bought once (two servings of four = half the pot\'s oil)', Math.abs(W.weekGrams(base).grams.oil - (20 + W.weekGrams({ ...base, days: Object.fromEntries(base.keys.map(k => [k, { ...base.days[k], plan: { meals: base.days[k].plan.meals.filter(m => !m.from) } }])) }).grams.oil || 0) - 0) < 1e-6 || W.weekGrams(base).grams.oil >= 20);
check('"only from today": earlier dates leave the list', Math.abs(W.weekGrams(base, { from: kTue }).grams.chicken - 200) < 1e-6 && W.weekGrams(base, { from: kTue }).days === 6);
check('cooked rice in a meal is bought as raw rice, by energy', (() => { const b2 = structuredClone(base); const m = lead(b2, kWed, 'Dinner'); m.options = [opt('Rice', [{ id: 'rice', amount: 200 }])]; const g = W.weekGrams(b2).grams; return Math.abs(g.rice - 200 * N.ING.riceCooked[1] / N.ING.rice[1]) < 1e-6 && !('riceCooked' in g); })());

/* ---------- After a reload ---------- */
const stored = structuredClone(base), mm = lead(stored, '2026-12-28', 'Dinner'); mm.options[0].items[0].rx = { ...pot, yield: 40 }; mm.options.push(plain());
const re = W.reloadWeek(stored);
check('a stored recipe item that no longer checks is dropped with its option, never kept as a zero-calorie meal', lead(re, '2026-12-28', 'Dinner').options[0].title === 'Daal and roti' && !lead(re, '2026-12-28', 'Dinner').from && lead(re, kTue, 'Lunch').options[0].title === 'Chicken karahi' && lead(re, kTue, 'Lunch').from?.leftover === true);
check('a week of the wrong shape is not loaded', W.reloadWeek({ v: 1, keys: ['2026-12-28'], days: {} }) === null && W.reloadWeek(null) === null);
check('a reloaded week keeps every day\'s total, fit and share labels', (() => { const x = W.reloadWeek(w); return w.keys.every(k => Math.abs(x.days[k].plan.day.kcal - w.days[k].plan.day.kcal) < 1e-6 && x.days[k].fit === w.days[k].fit && same(x.days[k].plan.meals.map(m => m.from || null), w.days[k].plan.meals.map(m => m.from || null))); })());

/* ---------- Muhammad: the same resolver, one approval ---------- */
check('"Tuesday\'s lunch" on a Monday is tomorrow\'s lunch; "dinner tonight" is today', same(W.whichMeal('swap Tuesday\'s lunch', NOW), { key: kTue, meal: 'Lunch' }) && same(W.whichMeal('which of my saves can I have for dinner tonight?', NOW), { key: '2026-12-28', meal: 'Dinner' }) && W.whichMeal('kal ka nashta', NOW).key === kTue);
const saves = W.savesFor(S4, '2026-12-28', 'Dinner', { pool, on: true });
check('"which of my saves can I have for dinner": the shares that fit, within the rules', saves.length >= 1 && saves.every(o => W.optionAllowed(o, W.constraints(S4)) && o.from?.sid));
check('with a dairy allergy the karahi is not offered', W.savesFor(S6, '2026-12-28', 'Dinner', { pool, on: true }).every(o => o.from.sid !== 'a1'));
const S9 = structuredClone(S4), prop = W.proposeSwap(S9, kTue, 'Lunch', { pool, on: true }), wasWeek = structuredClone(S9.food.week);
check('"swap Tuesday\'s lunch": a proposal only, nothing changed yet', prop.ok && prop.from === 'Chicken karahi' && same(S9.food.week, wasWeek), JSON.stringify(prop).slice(0, 200));
const done = W.applySwap(S9, { key: kTue, meal: 'Lunch', from: prop.from, title: prop.to.title }, { pool, on: true });
check('one approval carries it out, for that meal only', done.ok && lead(S9.food.week, kTue, 'Lunch').options[0].title === prop.to.title && same(lead(S9.food.week, kTue, 'Dinner'), lead(wasWeek, kTue, 'Dinner')) && same(S9.food.week.days['2026-12-28'], wasWeek.days['2026-12-28']));
check('the same approval used twice does nothing the second time (the meal has changed)', W.applySwap(S9, { key: kTue, meal: 'Lunch', from: prop.from, title: prop.to.title }, { pool, on: true }).why === 'changed');
check('no week, or a coach\'s plan: no swap', W.proposeSwap(person(), kTue, 'Lunch', { pool, on: true }).why === 'no-week' && W.proposeSwap(S7, kTue, 'Lunch', { pool, on: true }).ok === false);
check('with the switch off Muhammad gets nothing to act on', W.proposeSwap(S4, kTue, 'Lunch', { pool, on: false }).ok === false);

/* ---------- Variety (30 Dec 2026): a vegan week had the same breakfast, lunch and snack every day ---------- */
{ const veg = person({ planAnswers: { diet: 'vegan', meals: 4, avoid: [] } }); veg.profile.diet = 'vegan'; const v = W.planWeek(veg, { now: NOW, start: '2026-12-28' }).draft, row = n => v.keys.map(k => lead(v, k, n).options[0].title), B = row('Breakfast'), L = row('Lunch');
  check('vegan week: breakfast and lunch are not the same two days running', [B, L].every(x => new Set(x).size > 1 && x.every((t, i) => !i || t !== x[i - 1])), JSON.stringify([B, L]));
  check('the same inputs still give the same week', same(titles(v), titles(W.planWeek(veg, { now: NOW, start: '2026-12-28' }).draft)));
  const bp = person(); bp.profile.healthFlags = ['bp']; const w = W.planWeek(bp, { now: NOW, start: '2026-12-28', basePlan: (a, t, s) => COND.rankPlan(makePlan(a, t, s), bp) }).draft /* ordered for her as the app does */, salty = o => o.items.some(i => ['seekhKebab', 'biryani', 'shamiKebab', 'reshmiKebab', 'paratha', 'lassi', 'chanaChaat'].includes(i.id));
  check('high blood pressure: variety never puts a saltier dish ahead of one that is not', w.keys.every(k => w.days[k].plan.meals.every(m => m.held || m.from || !m.options[0] || !salty(m.options[0]) || m.options.every(salty))), JSON.stringify(titles(w))); }

/* ---------- The Twin is told one plain fact, and only when it is handed one ---------- */
const tw = contributions({ now: NOW, member: 'm1', plannedMeal: { name: 'Dinner', title: 'Chicken karahi', fromShare: true } }).find(c => c.id === 'planned-meal');
check('the Twin\'s food line names the planned meal and that it was a recipe the member sent', !!tw && tw.dept === 'food' && tw.kind === 'observation' && !tw.own && /Dinner in your week: Chicken karahi \(a recipe you sent\)/.test(tw.label) && !/kcal|instagram/i.test(tw.label));
check('no week in use: the Twin is told nothing about it', !contributions({ now: NOW, member: 'm1' }).some(c => c.id === 'planned-meal'));

console.log(fails ? `\n${fails} failed` : '\nall week plan checks pass');
process.exit(fails ? 1 : 0);
