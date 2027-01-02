// Client-journey brief, Nutrition part (19 Dec 2026): checks 12-15, 22, 24, 25 and the brief's additional food paths.
// Synthetic example records only. Run: NODE_PATH=<node_modules> TZ=Asia/Dubai node tests/journey-nutrition.test.mjs
import * as EV from '../js/evidence.js';
import * as GG from '../js/gutguide.js';
import * as GUT from '../js/gut.js';
import * as SUPP from '../js/supplements.js';
import * as SC from '../js/suppcheck.js';
import * as N from '../js/nutrition.js';
import * as MR from '../js/mealremind.js';
import { genuineMeal } from '../js/firstaction.js';
import { lifestyleDays, dayKey } from '../js/beauty/patterns.js';
import { rulesOf, refAllowed } from '../js/dietplan.js';
import { copyOf, usualMeals } from '../js/foodquick.js';
import { freshLatest, STALE_DAYS } from '../js/bloodsplan.js';

let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got)); } };
const DAY = 864e5, now = Date.parse('2026-12-19T12:30:00+04:00'), tz = 'Asia/Dubai';
const BANNED = /\b(accurate|validated|diagnos\w*|treat\w*|cure\w*|unlock\w*|elevate\w*|revolutionis\w*|game-changer)\b/i;

/* ---------- 22, 24, 25: one rule for what was eaten ---------- */
const milk = { id: 'm1', at: now - 3600e3, ref: { t: 'ing', id: 'milk' }, name: 'Milk', opts: { grams: 200 }, kcal: 120, protein: 6 };
check('a confirmed meal is food', EV.foodWhy(milk, now) === null && genuineMeal(milk, now));
for (const [why, e] of [['invalid', { ...milk, opts: { grams: 0 } }], ['invalid', { ...milk, servings: -1 }], ['deleted', { ...milk, deleted: true }],
  ['unconfirmed', { ...milk, confirmed: false }], ['demo', { ...milk, demo: true }], ['future', { ...milk, at: now + 3600e3 }]]) {
  check(`${why} entry is not food and not an activation`, EV.foodWhy(e, now) === why && !genuineMeal(e, now), EV.foodWhy(e, now));
}
check('a deliberate log without calories still counts (no invented numbers)', EV.foodWhy({ id: 'n1', at: now - 60e3, ref: { t: 'dish', id: 'daal_chawal' }, name: 'Daal chawal' }, now) === null);
check('recordWhy(meal) stays the stricter rule (needs numbers)', EV.recordWhy('meal', { id: 'n1', at: now - 60e3, ref: { t: 'dish', id: 'daal_chawal' } }, now) === 'invalid');
check('one id counts once; a synced copy without id counts once by signature', EV.eatenFood([milk, milk, { ...milk, id: undefined }, { ...milk, id: undefined }], now).length === 2);
const key = dayKey(milk.at);
const dairy = log => lifestyleDays({ food: { log } }, N, [key], { now })[key].dairy;
check('appearance patterns: pending, deleted, demo and zero-portion meals are left out', [{ ...milk, confirmed: false }, { ...milk, deleted: true }, { ...milk, demo: true }, { ...milk, opts: { grams: 0 } }].every(e => dairy([e]) == null));
check('appearance patterns: one meal id counts once', dairy([milk, milk]) === 200, dairy([milk, milk]));
const oats = { id: 'o1', at: now - 7200e3, ref: { t: 'ing', id: 'oats' }, name: 'Oats', opts: { grams: 50 }, fibre: 5, kcal: 190, protein: 7 };
const wk = log => GG.week({ food: { log } }, { now, tz });
check('gut week: one meal id counts once for fibre', wk([oats, oats]).fibre.avg === 5, wk([oats, oats]).fibre);
check('gut week: a deleted or pending meal adds no plant and no fibre', wk([{ ...oats, deleted: true }, { ...oats, id: 'o2', confirmed: false }]).count === 0 && !wk([{ ...oats, deleted: true }]).fibre.avg);
check('gut late-meal link reads real meals only', GUT.observation({ food: { log: [{ ...oats, deleted: true, at: now - 3 * 3600e3 }] }, gut: { log: [] } }, { now, tz }).late === null);

/* ---------- 12-13: Nutrition's exclusions in the gut guide ---------- */
const person = restrict => ({ profile: { age: 36 }, food: { restrict, log: [{ id: 'l1', at: now - 3600e3, name: 'Daal, spinach, apple, oats' }] } });
const named = /\b(nuts?|almonds?|badam|walnuts?|peanuts?|alsi|dahi|yoghurt|lassi|raita|kefir|milk|atta|roti|naan|barley|jau|wheat)\b/i;
for (const avoid of [['nuts'], ['dairy'], ['gluten'], ['nuts', 'dairy', 'gluten']]) {
  const S = person({ avoid, noTags: [] }), w = GG.week(S, { now, tz }), idea = GG.nextIdea(S, w, { now }), plate = GG.plate(['naan', 'paratha', 'whitebread', 'cola', 'rice', 'sweet'], S);
  const rules = rulesOf(S), bad = t => t && GG.GUT_REF[t] && !refAllowed(GG.GUT_REF[t], rules);
  check(`gut idea with ${avoid.join('+')} kept out names no kept-out food`, !idea || (!bad(idea.id) && (avoid.length === 3 ? !named.test(idea.text) : true)), idea);
  check(`gut swaps with ${avoid.join('+')} kept out never swap to a kept-out food`, plate.swaps.every(x => !bad(x.to) && x.to !== undefined), plate.swaps);
  check(`organ foods with ${avoid.join('+')} kept out are all allowed`, ['stomach', 'large intestine', 'small intestine'].every(o => (GG.guideFor(o, S)?.foods || []).every(f => !bad(f.id))));
}
{
  const S = person({ avoid: ['nuts', 'dairy', 'gluten'], noTags: [] }), plate = GG.plate(['naan', 'paratha', 'cola', 'whitebread'], S);
  check('all three kept out: naan and paratha have no checked swap, so none is offered', !plate.swaps.some(x => x.from === 'naan' || x.from === 'paratha'), plate.swaps);
  check('all three kept out: cola → water only, white bread → oats only', plate.swaps.some(x => x.from === 'cola' && x.to === 'water' && !/lassi/i.test(x.text)) && GG.swapFor(S, 'whitebread')?.text === 'White bread → oats.', plate.swaps);
  check('Apply re-checks: a stale lassi swap is refused', GG.swapFor(S, 'cola').to !== 'lassi');
  check('Add to my plan re-checks: a kept-out food gives no chip', GG.planChipFor(S, 'dahi') === null && GG.planChipFor(S, 'almond') === null);
  check('the gut plan leaves out fermented dairy when dairy is kept out', !GUT.gutPlan(S).food.some(x => x.id === 'fermented') && GUT.gutPlan({ profile: { age: 36 }, food: { allergyState: 'none', allergyAt: 1 } }).food.some(x => x.id === 'fermented'));
}
check('unknown ingredients: with any rule set, a food the table cannot read is never suggested', GG.suggestable(person({ avoid: ['sesame'], noTags: [] }), 'podina') === false && GG.suggestable(person({ avoid: ['sesame'], noTags: [] }), 'garlic') === true);
// 1 Jan 2027 (QK's allergy question): not answered no longer reads as "no allergies", so this member has answered None.
const saidNone = () => { const S = person({}); S.food = { ...(S.food || {}), allergyState: 'none', allergyAt: 1 }; return S; };
check('no rules: everything may be suggested (unchanged)', GG.suggestable(saidNone(), 'almond') && GG.nextIdea(saidNone(), GG.week(saidNone(), { now, tz }), { now }).text === 'Add a small handful of nuts, or a spoon of alsi seeds on your dahi.');
check('not answered: nuts are not suggested', !GG.suggestable(person({}), 'almond'));
check('plan answers count too (onboarding exclusions)', GG.suggestable({ food: { planAnswers: { avoid: [], noTags: ['dairy'] } } }, 'dahi') === false);
check('free recording stays: a kept-out food can still be ticked as eaten', (() => { const S = person({ avoid: ['dairy'], noTags: [] }); GG.toggle(S, 'ferment', 'dahi', { now, tz }); return GG.week(S, { now, tz }).fermentDays.length === 1; })());
check('no all-clear or medical wording in any idea or swap', [GG.nextIdea(person({ avoid: ['nuts', 'dairy', 'gluten'], noTags: [] }), undefined, { now })?.text || '', ...GG.plate(['naan', 'cola', 'whitebread', 'rice'], person({ avoid: ['dairy'], noTags: [] })).swaps.map(s => s.text)].every(t => !BANNED.test(t)));

/* ---------- 14-15: one supplement eligibility rule ---------- */
const ctxOf = profile => SUPP.contextOf({ profile });
for (const [label, profile] of [['age band under 18', { ageBand: 'under18' }], ['exact age 16', { age: 16 }], ['breastfeeding', { age: 35, breastfeeding: true, healthConfirmedNone: true }],
  ['trying for a baby', { age: 31, tryingToConceive: true, healthConfirmedNone: true }], ['pregnant flag', { age: 30, health: { pregnant: true }, healthConfirmedNone: true }]]) {
  const c = ctxOf(profile), g = SUPP.guide(c), v = SUPP.check({ name: 'Vitamin D3', dose: '1000 IU' }, c);
  const cards = SUPP.fromBloods([{ id: 'vitd', name: 'Vitamin D', value: 30, unit: 'nmol/L', band: 'low', date: '2026-12-01', at: now - 5 * DAY }], c);
  const sc = SC.assess([{ id: 'x', product: 'D3', confirmed: true, ingredients: [{ name: 'vitamin D3', amount: 1000, unit: 'IU' }] }], c);
  check(`${label}: no guide doses`, !!SUPP.doseGate(c) && g.blocked && !g.items.length, g);
  check(`${label}: the dose check gives no verdict on the amount`, ['blocked', 'doctor'].includes(v.kind), v);
  check(`${label}: blood cards give no supplement dose`, cards.every(x => !x.supplement), cards);
  check(`${label}: the checker says why and checks no doses`, !!sc.restricted && sc.products.every(p => p.rows.every(r => r.verdict === 'doctor')), sc.restricted);
  check(`${label}: restrictedBy agrees`, !!SUPP.restrictedBy(c));
}
{
  const adult = ctxOf({ age: 35, healthConfirmedNone: true });
  check('an adult with nothing declared still gets the guide and its doses (unchanged)', !SUPP.doseGate(adult) && SUPP.guide(adult).items.some(i => i.dose), SUPP.guide(adult));
  check('the age band gate keeps the record: Food hides only the dose screens, not the saved list', SUPP.doseGate(ctxOf({ ageBand: 'under18' })).why === 'age');
}

/* ---------- Supplements today: projected, taken, skipped, not marked ---------- */
{
  const mine = [{ id: 'a', name: 'Vitamin D3', dose: '4000 IU' }, { id: 'b', name: 'Multivitamin', dose: '1 tablet', contains: 'D3 1000 IU' }, { id: 'c', name: 'Creatine', dose: '5 g' }];
  const marks = {}, st = () => SUPP.dayStatus(mine, id => marks[id] || null);
  const projOver = st().projected.some(x => x.key === 'vitd');
  check('projected: the whole list over the limit is a warning before anything is marked', projOver && st().taken.length === 0 && st().counts.unknown === 3, st());
  marks.a = { s: 'skip' };
  check('Skip keeps the projected warning; skipped is counted apart', st().projected.some(x => x.key === 'vitd') && st().counts.skipped === 1 && st().counts.unknown === 2);
  marks.a = { s: 'taken' }; marks.b = { s: 'taken' };
  check('taken today over the limit is its own warning', st().taken.some(x => x.key === 'vitd') && st().counts.taken === 2);
  delete marks.a; delete marks.b;
  check('Undo keeps the projected warning and clears the taken one', st().projected.some(x => x.key === 'vitd') && !st().taken.length && st().counts.unknown === 3);
}

/* ---------- Vitamin D under the bloods plan's freshness rule ---------- */
{
  const d = (si, daysAgo, extra = {}) => ({ id: 'vitd', si, unit: 'nmol/L', value: si, at: now - daysAgo * DAY, ...extra });
  const S = bloods => ({ longevity: { bloods } });
  check('confirmed (saved) result is read', freshLatest(S([d(40, 30)]), 'vitd', now)?.si === 40);
  check('corrected: the newest result wins', freshLatest(S([d(40, 60), d(80, 10)]), 'vitd', now)?.si === 80);
  check('removed: nothing is read', freshLatest(S([]), 'vitd', now) === null);
  check('400 days old: nothing is read (due for a retest)', STALE_DAYS === 365 && freshLatest(S([d(30, 400)]), 'vitd', now) === null);
  check('an unreadable value is never read', freshLatest(S([d(-5, 10)]), 'vitd', now) === null);
}

/* ---------- Meal entry and repeats ---------- */
{
  // 22 Dec 2026: this block's clock is 12:30 on the machine's own clock (the file's `now` is 12:30 Dubai). Meal copies,
  // usuals and catch-ups work on the phone's own day and take no zone; at 12:30 Dubai a Los Angeles machine is at
  // 00:30, so "yesterday 08:30" below was two phone days back and the copy found nothing.
  const now = new Date(2026, 11, 19, 12, 30).getTime();
  const y = now - DAY, bf = { id: 'b1', at: y - 4 * 3600e3, meal: 'Breakfast', ref: { t: 'dish', id: 'paratha' }, name: 'Paratha', opts: { servings: 1 }, kcal: 300, protein: 6 };
  const its = copyOf([bf, { ...bf, id: 'b2', deleted: true }], 1, 'Breakfast', now);
  check('copying yesterday\'s breakfast carries its source slot', its.length === 1 && its[0].meal === 'Breakfast', its);
  const two = [0, 1, 2].map(i => ({ ...bf, id: 'u' + i, at: now - (i + 1) * DAY, deleted: i > 0 }));
  check('a deleted meal never becomes a one-tap usual', !usualMeals(two, 'Breakfast', now).length);
  const chai = { id: 'c1', at: now - 3600e3, meal: 'Breakfast', ref: { t: 'dish', id: 'chai' }, name: 'Chai' };
  const isDrink = e => e.ref?.t === 'dish' && N.DISH[e.ref.id]?.kind === 'drink';
  check('one drink does not close a meal', !MR.mealsEaten([chai], isDrink).has('Breakfast'));
  check('chai with a paratha closes it', MR.mealsEaten([chai, { ...bf, at: now - 3500e3 }], isDrink).has('Breakfast'));
  const usual = { Breakfast: { min: 8 * 60 + 30, n: 6 }, Lunch: { min: 13 * 60 + 30, n: 5 }, Dinner: { min: 21 * 60, n: 7 } };
  const at = (h, m) => { const x = new Date(now); x.setHours(h, m, 0, 0); return x.getTime(); };
  check('no skipped-breakfast push at night', !MR.catchUp({ usual, since: at(7, 0), now: at(21, 30) }).includes('Breakfast'));
  check('a missed lunch is still caught up soon after', MR.catchUp({ usual, since: at(12, 0), now: at(15, 0) }).join() === 'Lunch');
}

console.log(`journey-nutrition: ${pass} passed, ${fail} failed`);
process.exitCode = fail ? 1 : 0;
