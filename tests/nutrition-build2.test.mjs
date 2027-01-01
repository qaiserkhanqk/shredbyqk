// Build 2, nutrition (23 Dec 2026): the pure rules behind the Food screen additions.
// Run: NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/nutrition-build2.test.mjs
// Pinned here: sodium is a floor and never a total; fibre and the eight main nutrients lead the card; the meal plan's
// iron and B12 ordering touches vegetarian plans only and never an amount; the check-in's reason line carries no calorie
// number; a brain tip yields to a condition guard; hand portions come from the BDA sheet; "Again" is the person's own
// last amount; restaurant picks never exceed what is left; a travel day changes no target.
import { readFileSync } from 'node:fs';
import * as MM from '../js/micros-main.js';
import * as M from '../js/micros.js';
import * as PM from '../js/plan-micros.js';
import * as AR from '../js/adapt-reason.js';
import * as TIPS from '../js/food-tips.js';
import * as HAND from '../js/hand-portions.js';
import * as SPEED from '../js/log-speed.js';
import * as PICKS from '../js/eatout-picks.js';
import { ING, DISH, estimateDish, targets } from '../js/nutrition.js';
import { makePlan, DEFAULT_ANSWERS, FOODS } from '../js/dietplan.js';
import { guardsOf } from '../js/nutrition-conditions.js';
import { todayHooks } from '../js/brain-hooks.js';
import { noKcal } from '../js/nocal.js';

let fails = 0, n = 0;
const check = (name, ok, detail = '') => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok || !detail ? '' : '  — ' + JSON.stringify(detail)}`); if (!ok) fails++; };
const near = (a, b, tol = 0.01) => Math.abs(a - b) <= tol;
const dish = (id, servings = 1, extra = {}) => { const opts = { servings, style: 'home' }, e = estimateDish(DISH[id], opts); return { ref: { t: 'dish', id }, opts, name: DISH[id].name, kcal: e.kcal, protein: e.protein, fibre: e.fibre, meal: 'Lunch', at: Date.now(), ...extra }; };
const ing = (id, grams, extra = {}) => ({ ref: { t: 'ing', id }, opts: { grams }, name: ING[id][0], kcal: ING[id][1] * grams / 100, protein: ING[id][2] * grams / 100, meal: 'Snack', at: Date.now(), ...extra });
const NO_KCAL = s => !/kcal|calorie/i.test(s);
const WORDS = /\b(accurate|accurately|accuracy|validated|diagnos\w*|treats?|treated|treatment|cure[sd]?|unlock\w*|elevate\w*|revolutionis\w*|game-changer|bmi|body mass index|helpline)\b/i;

/* ---------- the short card: main eight, fibre, the sodium floor ---------- */
check('eight main nutrients, in the brief\'s order', MM.MAIN.join() === 'fe,ca,vitD,b12,fol,k,mg,zn');
{ const rows = M.rows(M.dayMicros([dish('roti', 2), dish('daal_masoor', 1)]), M.referenceFor({ sex: 'female', age: 30 })), s = MM.splitRows(rows);
  check('the card splits 19 rows into 8 + 11 and loses none', s.main.length === 8 && s.rest.length === 11 && s.main.map(r => r.key).join() === MM.MAIN.join() && new Set([...s.main, ...s.rest].map(r => r.key)).size === 19); }
// Sodium: bread carries sodium of its own (USDA FDC 174924: 490 mg per 100 g).
{ const f = MM.sodiumFloor([ing('bread', 100)]);
  check('sodium floor: 100 g of bread is 490 mg (its USDA row), fully read', near(f.mg, 490, 0.5) && near(f.share, 1), f);
  const l = MM.sodiumLine(f);
  check('…worded as a floor, with the salt it equals, and "not counted" for cooking salt', l.state === 'floor' && /^at least 490 mg from the foods themselves \(about 1\.2 g of salt\)\./.test(l.text) && /cooking or at the table is not counted/.test(l.text), l.text); }
check('1 g of salt holds 393 mg of sodium: 2,000 mg is 5.1 g of salt', MM.saltG(2000) === 5.1 && MM.SODIUM_GUIDE_MG === 2000);
{ const unread = { ref: { t: 'bc', id: 'none' }, opts: {}, name: 'Crisps', kcal: 300 }, f = MM.sodiumFloor([unread]);
  check('a food the app cannot read adds no sodium and is never a zero: the line gives no number', f.mg === 0 && f.share === 0 && MM.sodiumLine(f).state === 'gap' && !/\d/.test(MM.sodiumLine(f).text));
  const mixed = MM.sodiumFloor([ing('bread', 30), { ...unread, kcal: 900 }]);
  check('under 60% of the day read: no sodium number', mixed.share < 0.6 && MM.sodiumLine(mixed).state === 'gap', mixed.share); }
check('a restaurant\'s own numbers are not our recipe: no sodium from them', MM.sodiumFloor([dish('roti', 1, { official: { kcal: 100 } })]).mg === 0);
check('nothing logged: a gap, not 0 mg', MM.sodiumLine(MM.sodiumFloor([])).state === 'gap');
{ const a = MM.sodiumFloor([ing('bread', 100)]), avg = MM.sodiumFloorDays([[ing('bread', 100)], [ing('bread', 200)], []]);
  check('7-day view: the average of the days that have food', near(avg.mg, 735, 1) && a.mg < avg.mg, avg); }
check('fibre reference: 25 g women and 38 g men aged 19–50; 21 and 30 after 50; none under 14', MM.fibreRef({ sex: 'female', age: 30 }) === 25 && MM.fibreRef({ sex: 'male', age: 40 }) === 38 && MM.fibreRef({ sex: 'female', age: 60 }) === 21 && MM.fibreRef({ sex: 'male', age: 72 }) === 30 && MM.fibreRef({ age: 12 }) === null);
{ const d = MM.fibreDay([dish('daal_masoor', 1), dish('roti', 2)]), l = MM.fibreLine(d, 25);
  check('fibre is added up from the same recipes as the calories', d.g > 5 && d.known === 2 && l.state === 'shown' && /^\d+ g of 25 g$/.test(l.text), l);
  const part = MM.fibreLine(MM.fibreDay([dish('roti', 2), { ref: { t: 'bc', id: 'x' }, opts: {}, name: 'Bar', kcal: 200 }]), 25);
  check('a food with no fibre figure: "at least", never a zero added', /at least$/.test(part.text), part.text);
  check('only unread food: "not in our data"', MM.fibreLine(MM.fibreDay([{ ref: { t: 'bc', id: 'x' }, opts: {}, name: 'Bar', kcal: 200 }]), 25).text === 'not in our data'); }
check('the "Why?" lines name their authority', /Institute of Medicine, 2005/.test(MM.WHY_FIBRE) && /World Health Organization, 2012/.test(MM.WHY_SODIUM) && /do not guess/.test(MM.WHY_SODIUM));

/* ---------- the meal plan: iron and B12 for vegetarians, nobody else changed ---------- */
const T = targets({ sex: 'female', age: 30, weightKg: 62, heightCm: 163, activity: 'moderate', goal: 'maintain' });
const strip = p => JSON.stringify(p, (k, v) => (k === 'at' ? 0 : v));
{ let same = 0, total = 0;
  for (const diet of ['all', 'nobeef', 'whitemeat']) for (let seed = 0; seed < 8; seed++) {
    const plan = makePlan({ ...structuredClone(DEFAULT_ANSWERS), diet }, T, seed); if (!plan) continue;
    const before = strip(plan), out = PM.rankForMicros(plan, { sex: 'female', age: 30 });
    total++; if (out === plan && strip(plan) === before) same++;
  }
  check(`a plan that eats meat or fish is returned untouched (${total} plans, every order and amount the same)`, total >= 24 && same === total, { same, total }); }
{ let moved = 0, total = 0, bad = [];
  for (const diet of PM.VEG) for (let seed = 0; seed < 8; seed++) {
    const plan = makePlan({ ...structuredClone(DEFAULT_ANSWERS), diet }, T, seed); if (!plan) continue;
    const before = structuredClone(plan), day0 = plan.meals.reduce((a, m) => ({ kcal: a.kcal + (m.options[0]?.total.kcal || 0), protein: a.protein + (m.options[0]?.total.protein || 0) }), { kcal: 0, protein: 0 });
    PM.rankForMicros(plan, { sex: 'female', age: 30 }); total++;
    const day1 = plan.meals.reduce((a, m) => ({ kcal: a.kcal + (m.options[0]?.total.kcal || 0), protein: a.protein + (m.options[0]?.total.protein || 0) }), { kcal: 0, protein: 0 });
    plan.meals.forEach((m, i) => {
      const b = before.meals[i];
      if (strip(m.options[0]) !== strip(b.options[0])) moved++;
      // same options, same amounts: only the order may differ
      if (m.options.map(strip).sort().join() !== b.options.map(strip).sort().join()) bad.push(`${diet}/${seed}/${m.name}: an option changed`);
      const lead0 = b.options[0], lead1 = m.options[0];
      if (lead0 && lead1 && (Math.abs(lead1.total.kcal - lead0.total.kcal) > PM.LEVEL_KCAL * Math.max(m.target.kcal, 1) + 1e-6 || Math.abs(lead1.total.protein - lead0.total.protein) > PM.LEVEL_PROTEIN_G + 1e-6)) bad.push(`${diet}/${seed}/${m.name}: not level`);
      if (lead0 && lead1 && lead1 !== lead0) { const a = PM.optionMicros(lead0), c = PM.optionMicros(lead1); if (c.fe / 18 + c.b12 / 2.4 < a.fe / 18 + a.b12 / 2.4) bad.push(`${diet}/${seed}/${m.name}: less iron and B12 leads`); }
    });
    if (Math.abs(day1.kcal - day0.kcal) > 0.05 * T.kcal || Math.abs(day1.protein - day0.protein) > 3 * plan.meals.length) bad.push(`${diet}/${seed}: day moved`);
  }
  check(`vegetarian plans: only level options change places, amounts never (${total} plans, ${moved} meals re-led)`, total >= 20 && !bad.length, bad.slice(0, 4)); }
{ const plan = makePlan({ ...structuredClone(DEFAULT_ANSWERS), diet: 'veg' }, T, 1), lines = PM.planMicroLines(plan, { sex: 'female', age: 30 });
  check('under a vegetarian plan: fibre, then iron and B12 against the reference amounts', lines[0]?.id === 'fibre' && /Fibre in this plan: about \d+ g \(a common aim is 25 g a day\)\./.test(lines[0].text) && lines.some(l => l.id === 'veg' && /iron about [\d.]+ mg of 18 mg/.test(l.text)), lines.map(l => l.text));
  const meat = PM.planMicroLines(makePlan({ ...structuredClone(DEFAULT_ANSWERS) }, T, 1), { sex: 'male', age: 30 });
  check('under any other plan: the fibre line only', meat.length === 1 && meat[0].id === 'fibre' && /38 g/.test(meat[0].text), meat.map(l => l.text));
  const vegan = PM.planMicroLines(makePlan({ ...structuredClone(DEFAULT_ANSWERS), diet: 'vegan' }, T, 1), { sex: 'female', age: 30 });
  check('vegan: points to fortified foods and the doctor, names no product or dose', vegan.some(l => /Fortified foods carry it; ask your doctor about a B12 check/.test(l.text)) && !vegan.some(l => /supplement|tablet|\d+\s*(mcg|µg) a day/i.test(l.text)));
  check('no plan line carries a calorie number (calorie-free mode)', [...lines, ...meat, ...vegan].every(l => NO_KCAL(l.text)));
  check('no plan, or an empty one: no lines', PM.planMicroLines(null).length === 0 && PM.planMicroLines({ meals: [] }).length === 0); }

/* ---------- the weekly check-in: one line, the holds, a missed week ---------- */
const D = (kind, kg) => ({ kind, change: kg == null ? null : { kg, days: 14 }, title: 't', message: 'm', choices: [] });
check('the reason line: trend and logged days, in one sentence', AR.reasonLine(D('stalled', -0.1), { loggedDays: 9 }) === 'Why: your 14-day weight trend is down 0.1 kg, with 9 of 14 days fully logged.', AR.reasonLine(D('stalled', -0.1), { loggedDays: 9 }));
check('…a flat fortnight reads "steady"; the burn estimate is named when it was used', /trend is steady/.test(AR.reasonLine(D('progress', 0.02))) && /and your burn estimate\.$/.test(AR.reasonLine(D('progress', -0.6), { usedBurn: true })));
{ const kinds = ['more', 'settle', 'check', 'unusual', 'ramadan', 'cycle', 'rough-week', 'strength-drop', 'over-target', 'under-target', 'stalled', 'gaining', 'fast', 'progress', 'slow', 'steady', 'drift-up', 'drift-down', 'stepup', 'stepup-hold', 'stepup-done', 'goal-reached', 'gain-review'];
  const lines = kinds.map(k => AR.reasonLine(D(k, -0.3), { loggedDays: 8, usedBurn: true }));
  check('every kind of check-in gets a line; none has a calorie number; each is 20 words or fewer', lines.every(l => /^Why: /.test(l) && NO_KCAL(l) && l.split(/\s+/).length <= 21), lines.filter(l => !NO_KCAL(l) || l.split(/\s+/).length > 21)); }
check('"Check-in day" itself has nothing to explain', AR.reasonLine(D('weigh')) === '' && AR.reasonLine(null) === '');
{ const base = { kcal: 1800, floor: 1500, eaFloor: 1400, tdee: 2200 };
  check('holds: none when the target is above its floor', AR.guardsHolding(base).length === 0);
  check('holds: the safety floor, the energy floor, a condition hold, a no-cut hold, a break', AR.guardsHolding({ ...base, kcal: 1500 })[0].id === 'floor' && /safety floor/.test(AR.guardsHolding({ ...base, kcal: 1500 })[0].text)
    && /training needs/.test(AR.guardsHolding({ ...base, kcal: 1500, eaFloor: 1500 })[0].text) && AR.guardsHolding({ ...base, condHeld: 'hypoMeds' }).some(h => h.id === 'condition')
    && AR.guardsHolding({ ...base, kcal: 2200, floor: 2200, held: 'pregnant' }).map(h => h.id).join() === 'held' && AR.guardsHolding({ ...base, onBreak: true }).some(h => h.id === 'break'));
  check('holds: the cycle hold and the Ramadan hold are named on those check-ins', AR.guardsHolding(base, D('cycle', 0.2)).some(h => h.id === 'cycle') && AR.guardsHolding(base, D('ramadan', -1)).some(h => h.id === 'ramadan'));
  check('the limits fold names the 500 kcal cap, the step sizes and the 7 logged days', /500 kcal/.test(AR.limitsText()[0]) && /300 kcal at most.*600 kcal/.test(AR.limitsText()[1]) && /7 of the last 14 days/.test(AR.limitsText()[2]));
  check('…and in calorie-free mode it carries no calorie number', AR.limitsText({ noCal: true }).every(NO_KCAL) && AR.limitsText({ noCal: true }).every(t => noKcal(t) === t)); }
{ const now = Date.parse('2026-12-23T08:00:00+04:00'), w = d => [{ at: now - d * 864e5, kg: 70 }];
  check('a missed week: on time is silent; 15 days is one missed check-in; 30 days says about how long', AR.welcomeBack(w(6), {}, now) === '' && AR.missedCheckins(w(15), {}, now) === 1 && /^You missed a check-in\. Nothing to catch up on\./.test(AR.welcomeBack(w(15), {}, now)) && /about 4 weeks since your last weigh-in/.test(AR.welcomeBack(w(30), {}, now)), AR.welcomeBack(w(30), {}, now));
  check('…it is kind: targets stayed, nothing to make up, no blame words', /Your targets stayed the same/.test(AR.welcomeBack(w(30), {}, now)) && !/fail|behind|should have|lazy|streak/i.test(AR.welcomeBack(w(30), {}, now)));
  check('no weigh-in ever: nothing to welcome back from', AR.welcomeBack([], {}, now) === '');
  check('a plateau is said kindly, and only on the kinds that are one', AR.isPlateau(D('stalled', 0)) && AR.isPlateau(D('over-target', 0)) && !AR.isPlateau(D('progress', -0.5)) && /not a failure/.test(AR.PLATEAU_LINE) && /without your say/.test(AR.PLATEAU_LINE)); }

/* ---------- the day brain's food tips ---------- */
const brain = (...pairs) => todayHooks({ changes: pairs.map(([setting, value, text]) => ({ setting, value, text, rule: 'r' })) });
{ const h = brain(['food', 'iron', 'Iron-rich food today: meat, lentils or spinach, with some vitamin C'], ['food', 'protein', 'A protein-rich snack after training'], ['recovery', 'fluids', 'Drink before, during and after: pale-yellow urine is the aim'], ['food', 'b12', 'B12 foods: eggs, dairy, meat or fish']);
  const t = TIPS.foodTips(h, {});
  check('each flag becomes one line with the brain\'s own sentence', t.length === 3 && t[0].key === 'food.iron' && t[0].nutrient === 'fe' && t[0].text.endsWith('vitamin C.') && t[1].key === 'food.protein', t.map(x => x.key));
  check('three lines at most', TIPS.MAX_TIPS === 3 && t.length <= 3);
  const kidney = guardsOf({ profile: { healthFlags: ['kidney'] } }), tk = TIPS.foodTips(h, { guards: kidney }).map(x => x.key);
  check('kidney disease: no protein tip and no fluids tip', kidney.noProteinBoost && kidney.fluidLimit && !tk.includes('food.protein') && !tk.includes('recovery.fluids') && tk.includes('food.iron'), tk);
  const S = { food: {} }, now = Date.parse('2026-12-23T10:00:00+04:00');
  TIPS.dismiss(S, 'food.iron', now);
  check('"Not today" hides one tip for the day', !TIPS.foodTips(h, { dismissed: TIPS.dismissedToday(S, now) }).some(x => x.key === 'food.iron') && S.food.tipsOff.keys.join() === 'food.iron');
  check('…and it is back tomorrow', TIPS.dismissedToday(S, now + 864e5).length === 0); }
{ const h = brain(['food', 'suhoor-iftar', 'Split water and protein between suhoor and iftar'], ['food', 'portion', 'Keep portions to your target today'], ['food', 'eat-enough', 'Eat enough today: add a snack around training'], ['food', 'vitamin-d', 'Vitamin D foods: eggs and oily fish, plus some daylight']);
  check('suhoor-iftar shows in Ramadan only, and never when a fasting plan is a medical decision', TIPS.foodTips(h, { ramadan: true }).some(x => x.key === 'food.suhoor-iftar') && !TIPS.foodTips(h, {}).some(x => x.key === 'food.suhoor-iftar')
    && !TIPS.foodTips(h, { ramadan: true, guards: guardsOf({ profile: { healthFlags: ['diabetes'] } }) }).some(x => x.key === 'food.suhoor-iftar'));
  check('calorie-free mode: the "keep to your target" tip is left out', !TIPS.foodTips(h, { noCal: true, ramadan: true }).some(x => x.key === 'food.portion'));
  check('a change the member undid is not a tip', TIPS.foodTips(todayHooks({ changes: [{ setting: 'food', value: 'iron', text: 'x', undone: true }] }), {}).length === 0);
  check('no brain, no tips', TIPS.foodTips(null).length === 0 && TIPS.foodTips({ food: {}, tips: [] }).length === 0);
  check('all nine food settings are owned here', TIPS.TIPS.length === 9 && ['food.less-sweet', 'food.eat-enough', 'food.iron', 'food.protein', 'food.vitamin-d', 'food.b12', 'food.suhoor-iftar', 'food.portion', 'recovery.fluids'].every(k => TIPS.TIPS.some(t => t.key === k))); }

/* ---------- portions by hand ---------- */
check('fish: a palm-sized cooked piece is 140 g (BDA), 175 g raw at the plan\'s 0.8 yield', HAND.handUnits('fish')[0].g === 175 && HAND.handUnits('fish')[0].estimated && /palm/.test(HAND.handUnits('salmon')[0].label));
check('meat: a deck-of-cards cooked piece is 90 g (BDA): 120 g raw chicken, 130 g raw red meat', HAND.handUnits('chickenBreast')[0].g === 120 && HAND.handUnits('beef')[0].g === 130 && HAND.handUnits('mutton')[0].g === 130);
check('the raw yields are the meal plan\'s own', FOODS.chicken.yield === 0.75 && FOODS.fish.yield === 0.8 && FOODS.beef.yield === 0.7 && FOODS.mutton.yield === 0.7);
check('fruit: a fist is 80 g; dried fruit: a small handful is 30 g; rice: 150 g cooked, 50 g raw; cheese: 30 g', HAND.handUnits('apple')[0].g === 80 && HAND.handUnits('dates')[0].g === 30 && HAND.handUnits('riceCooked')[0].g === 150 && HAND.handUnits('rice')[0].g === 50 && HAND.handUnits('cheese')[0].g === 30 && !HAND.handUnits('apple')[0].estimated);
check('every hand measure belongs to a real ingredient row', ['fish', 'salmon', 'tuna', 'chicken', 'chickenBreast', 'chickenMince', 'beef', 'beefMince', 'beefSteak', 'mutton', 'lamb', 'apple', 'banana', 'orange', 'guava', 'berries', 'dates', 'riceCooked', 'rice', 'cheese'].every(id => ING[id] && HAND.handUnits(id).length === 1));
check('a food with no published hand measure gets none (oil, flour)', HAND.handUnits('oil').length === 0 && HAND.handUnits('atta').length === 0 && HAND.handChipsHTML('atta') === '');
check('the chip sets grams the sheet already reads, says "about", and the note says it is a starting point', /data-ingunit="120"/.test(HAND.handChipsHTML('chickenBreast')) && /about 120 g raw/.test(HAND.handChipsHTML('chickenBreast')) && /starting point/.test(HAND.NOTE) && /British Dietetic Association/.test(HAND.SOURCE));

/* ---------- "Again": the same amount as last time ---------- */
{ const now = Date.parse('2026-12-23T13:00:00+04:00'), at = d => now - d * 864e5;
  const e = (id, servings, d, extra = {}) => ({ ...dish(id, servings), id: `${id}${d}${servings}`, at: at(d), label: `${servings} serving`, ...extra });
  const log = [e('roti', 2, 1), e('roti', 2, 2), e('roti', 3, 3), e('daal_masoor', 1, 1), e('roti', 2, 200), { ...e('chicken_karahi', 1, 2), name: 'Butt Karahi · Chicken karahi', official: { kcal: 600, protein: 40, base: 1 } }];
  const a = SPEED.againFor(log, 'roti', { now });
  check('typing "roti" offers the amount had most often (2), once', a.length === 1 && a[0].item.opts.servings === 2 && a[0].times === 2 && a[0].label === '2 serving', a);
  check('a restaurant dish eaten before comes back with the restaurant\'s own numbers', SPEED.againFor(log, 'butt karahi', { now })[0]?.item.official?.kcal === 600);
  check('every typed word must be in the name; one letter is not enough; nothing older than 90 days', SPEED.againFor(log, 'roti biryani', { now }).length === 0 && SPEED.againFor(log, 'r', { now }).length === 0 && SPEED.againFor([e('roti', 2, 200)], 'roti', { now }).length === 0);
  check('a food the person now rules out is not offered', SPEED.againFor(log, 'roti', { now, allow: () => false }).length === 0);
  const five = ['chicken_karahi', 'chicken_handi', 'butter_chicken', 'chicken_tikka', 'chicken_wrap'].map((id, i) => e(id, 1, i + 1));
  check('three at most, the most recent first when each was eaten once', SPEED.againFor(five, 'chicken', { now }).length === 3 && SPEED.againFor(five, 'chicken', { now })[0].item.ref.id === 'chicken_karahi' && SPEED.AGAIN_MAX === 3); }

/* ---------- restaurant picks and the travel day ---------- */
{ const it = (name, kcal, protein, official = true) => ({ place: { id: 'p', name: 'Test Grill' }, item: { name }, n: { kcal, protein, official } });
  const menu = [it('Grilled chicken', 420, 45), it('Zinger', 560, 26), it('Fries', 300, 4), it('Garlic sauce', 90, 1), it('Family bucket', 2400, 150), it('Chicken salad', 280, 32, false)];
  const r = PICKS.picks(menu, { left: 600 });
  check('picks fit what is left, the most protein for their size first', r.mode === 'fits' && r.picks.map(p => p.item.name).join() === 'Chicken salad,Grilled chicken,Zinger' && r.picks.every(p => p.kcal <= 600), r.picks.map(p => p.item.name));
  check('a sauce is not a dish; a bucket does not fit', !r.picks.some(p => /sauce|bucket/i.test(p.item.name)));
  check('each pick says whose figures they are', r.picks[0].official === false && r.picks[1].official === true);
  const over = PICKS.picks(menu, { left: -150 });
  check('nothing left today: the lighter dishes, said kindly', over.mode === 'lightest' && over.picks[0].item.name === 'Chicken salad' && /That is fine/.test(over.line) && !/over|too much|blew|cheat/i.test(over.line), over.line);
  const planned = PICKS.picks(menu, { left: 300, budget: 900 });
  check('a meal out planned today: the meal\'s budget is the limit', planned.mode === 'fits' && /meal out you planned/.test(planned.line) && planned.picks.every(p => p.kcal <= 900));
  const nc = PICKS.picks(menu, { left: 600, noCal: true });
  check('calorie-free mode: no calorie figure is returned at all', nc.mode === 'protein' && nc.picks.every(p => p.kcal === null) && NO_KCAL(nc.line));
  check('an empty menu: no picks, no line', PICKS.picks([], { left: 500 }).picks.length === 0); }
{ const t = PICKS.travelDay(['travel'], { has: id => !!DISH[id], nameOf: id => DISH[id].name });
  check('a day tagged Travel: one calm card, targets stay, nothing to make up', t && t.title === 'Travel day' && /targets stay the same and nothing needs making up/.test(t.lines[0]) && t.foods.length === 4 && t.foods.every(f => DISH[f.id]), t);
  check('every travel food is a real dish in the app', PICKS.TRAVEL_FOODS.every(id => DISH[id]), PICKS.TRAVEL_FOODS.filter(id => !DISH[id]));
  check('a fluid limit: no "keep water with you"', !/water/i.test(PICKS.travelDay(['travel'], { fluidLimit: true }).lines.join(' ')) && /as your doctor has set/.test(PICKS.travelDay(['travel'], { fluidLimit: true }).lines[1]));
  check('the person\'s food rules apply; not tagged: no card', PICKS.travelDay(['travel'], { allow: id => id !== 'boiled_egg' }).foods.every(f => f.id !== 'boiled_egg') && PICKS.travelDay(['dawat']) === null && PICKS.travelDay([]) === null);
  check('the travel card carries no number at all', !/\d/.test(t.lines.join(' '))); }

/* ---------- wording ---------- */
for (const f of ['micros-main', 'plan-micros', 'adapt-reason', 'food-tips', 'hand-portions', 'log-speed', 'eatout-picks', 'food-build2-ui', 'nutrition-patterns']) {
  const src = readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|(^|[^:'"`])\/\/.*$/gm, '$1');
  const strings = (src.match(/(['"`])(?:\\.|(?!\1).)*\1/g) || []).join('\n');
  check(`js/${f}.js: none of the words we never use, no helpline`, !WORDS.test(strings), strings.match(WORDS)?.[0]);
}

console.log(fails ? `nutrition-build2: ${fails} of ${n} FAILED` : `nutrition-build2: all ${n} pass`);
process.exitCode = fails ? 1 : 0;
