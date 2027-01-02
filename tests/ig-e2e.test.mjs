// QK brief 02 (25 Dec 2026), section 8: the whole journey in one run, and the same member with everything off.
// One saved chicken karahi Reel → the member's code → a signed delivery → the reader → "Recipe from your share" →
// a seven-date preview → approval → Tuesday's lunch → the diary entry → the shopping list.
// Locally signed fixture and a made-up member. This is not a test of a real Instagram account.
import { readFileSync } from 'node:fs';
import { makeIntake, memStore, sign } from '../supabase/functions/_shared/igshare.js';
import * as IG from '../js/ig-store.js';
import * as W from '../js/weekplan.js';
import * as RF from '../js/recipe-ref.js';
import * as N from '../js/nutrition.js';
import { isRecipeItem, retotal, sanitizePlan } from '../js/dietplan.js';
import { IG_FLAGS, igFlag, IG_CONFIG } from '../js/ig-flags.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  ' + detail}`); if (!ok) fails++; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const near = (a, b) => Math.abs(a - b) < 1e-6;
const SECRET = 'e2e-secret', ACCOUNT = '17840000000000003', UID = 'member-karahi', SENDER = '900100200';
const MON = '2026-12-28', TUE = '2026-12-29', NOW = new Date(2026, 11, 28, 9, 0).getTime();
const REEL = 'Chicken karahi serves 4\n1 kg boneless chicken\n300 g tomatoes\n400 g dahi\n280 g onion\n40 g oil';
const legacyPlan = retotal({ meals: [{ name: 'Breakfast', options: [{ title: 'Eggs and bread', items: [{ id: 'boiledEgg', amount: 2 }, { id: 'bread', amount: 2 }] }] }, { name: 'Lunch', options: [{ title: 'Daal and roti', items: [{ id: 'daal', amount: 1 }, { id: 'roti', amount: 2 }] }] }, { name: 'Dinner', options: [{ title: 'Daal and rice', items: [{ id: 'daal', amount: 1 }, { id: 'rice', amount: 200 }] }] }] });
// 1 Jan 2027 (QK's allergy question): not answered no longer reads as "no allergies", so this member has answered None.
const member = () => ({ ownerUid: UID, profile: { sex: 'male', age: 30, weightKg: 80, heightCm: 178, goal: 'cut', trainDays: 3, job: 'desk' }, plan: { days: [1, 3, 5] }, food: { log: [], prefs: {}, style: 'home', planAnswers: null, restrict: {}, allergyState: 'none', allergyAt: 1, plan: structuredClone(legacyPlan) } });

/* ---------- The two copies of the reader are the same file ---------- */
check('the reader on the phone and the reader on the server are byte for byte the same', readFileSync(new URL('../js/recipe-reader.js', import.meta.url), 'utf8') === readFileSync(new URL('../supabase/functions/_shared/recipe-reader.js', import.meta.url), 'utf8'));

/* ---------- With everything off, nothing is different ---------- */
{
  const S = member(), before = JSON.stringify(S), none = { getItem: () => null };
  check('every Instagram switch is off as shipped and no server address is set; the week plan ships on (26 Dec 2026, QK)', Object.values(IG_FLAGS).every(v => v === false) && W.WEEK_FLAGS.weekPlan === true && !IG_CONFIG.endpoint && !igFlag('fromInstagram', none) && W.weekOn(none));
  const keys = W.weekKeys(MON);
  check('every date resolves to the member\'s ordinary plan, the same object as before', keys.every(k => { const r = W.resolveDay(S, k, { on: W.weekOn(none) }); return r.source === 'plan' && r.plan === S.food.plan; }));
  check('no shares, no list, no products, nothing to plan from', IG.pool(S, UID).length === 0 && IG.products(S, UID).length === 0 && IG.groups(S, UID).ready.length === 0 && IG.igPeek(S) === null);
  check('Muhammad has nothing to act on', W.savesFor(S, MON, 'Dinner', { pool: [], on: false }).length === 0 && W.proposeSwap(S, TUE, 'Lunch', { pool: [], on: false }).ok === false);
  check('reading all of that changed nothing in the member\'s data', JSON.stringify(S) === before);
  check('an old account\'s plan passes through the plan checks exactly as before (no recipe items, same totals)', (() => { const p = retotal(sanitizePlan(structuredClone(legacyPlan))); return near(p.day.kcal, legacyPlan.day.kcal) && p.meals.every(m => m.options.every(o => o.items.every(i => !isRecipeItem(i)))); })());
  // Stored state from a device where it was on, opened where it is off: still the ordinary plan.
  const S2 = member(), d = W.planWeek(S2, { now: NOW, start: MON, pool: [] }).draft; W.approve(S2, d, { now: NOW });
  check('a stored week is ignored on a device where the switch is off', W.resolveDay(S2, MON, { on: false }).source === 'plan' && W.resolveDay(S2, MON, { on: true }).source === 'week');
}

/* ---------- The journey ---------- */
const clock = { t: NOW }, store = memStore();
const k = makeIntake({ store, now: () => clock.t, cfg: { enabled: true, verifyToken: 'v', appSecrets: [SECRET], accountId: ACCOUNT, pepper: 'p', inbox: 'qk.test' } });
const deliver = async message => { const raw = new TextEncoder().encode(JSON.stringify({ object: 'instagram', entry: [{ id: ACCOUNT, time: clock.t, messaging: [{ sender: { id: SENDER }, recipient: { id: ACCOUNT }, timestamp: clock.t, message }] }] })); return (await k.webhook(new Request('https://qk.test/ig', { method: 'POST', body: raw, headers: { 'x-hub-signature-256': await sign(SECRET, raw) } }))).status; };
const S = member();

// 1. In Nutrition the member agrees, and gets a code.
check('before the member agrees, nothing is asked of the server and nothing is stored on the phone', IG.consentState(S, UID) === 'unconfirmed' && !IG.mine(S, UID));
IG.setConsent(S, UID, true, NOW);
const code = await k.pairStart(UID); IG.setLink(S, UID, { state: 'code', code: code.code, expiresAt: code.expiresAt }, NOW);
check('the code is on the member\'s screen, good for a short time', IG.liveCode(S, NOW)?.code === code.code);
// 2. They send the code to QK's inbox from Instagram, and confirm in the app.
check('the code arrives as a signed delivery', (await deliver({ mid: 'm-code', text: code.code })) === 200 && (await k.pairStatus(UID)).state === 'pending');
const linked = await k.pairConfirm(UID, true); IG.setLink(S, UID, { state: linked.state, hint: linked.hint }, NOW);
check('the member confirms "Yes, this is me": connected', linked.state === 'connected' && S.food.ig.link.state === 'connected' && !S.food.ig.link.code);
// 3. They share the Reel. Meta delivers it twice.
const share = { mid: 'm-reel', attachments: [{ type: 'ig_reel', payload: { url: 'https://www.instagram.com/reel/KARAHI00001/', title: REEL } }] };
check('the Reel is delivered (and delivered again by a retry)', (await deliver(share)) === 200 && (await deliver(share)) === 200 && store._t.shares.size === 1);
let list = await k.list(UID);
IG.applySync(S, list, { uid: UID, c: W.constraints(S), now: NOW });
check('at first it shows as "being read", never as a finished recipe', IG.groups(S, UID).waiting.length === 1 && IG.pool(S, UID).length === 0);
await k.work(); list = await k.list(UID);
const sync = IG.applySync(S, list, { uid: UID, c: W.constraints(S), now: NOW + 5000 });
const ready = IG.groups(S, UID).ready[0];
check('then it is a "Recipe from your share", with its link back to the post', sync.newReady.length === 1 && ready?.o.k === 'A' && ready.o.ref.name === 'Chicken karahi' && ready.src.link === 'https://www.instagram.com/reel/KARAHI00001/');
// 4. QK's numbers for it, from QK's own food table.
const totals = RF.recipeTotals(ready.o.ref), per = IG.perServing(ready);
const oilKcal = N.estimateIng('oil', ready.o.ref.ings.find(([id]) => id === 'oil')[1]).kcal;
check(`the pot: ${(totals.batch.kcal - oilKcal).toFixed(1)} kcal before oil + ${oilKcal.toFixed(1)} kcal of oil`, near(totals.batch.kcal - oilKcal, 1600) && near(oilKcal, 353.6));
check(`one serving of four is ${per.kcal.toFixed(1)} kcal; half a serving is ${(RF.portion(ready.o.ref, 0.5).kcal).toFixed(1)}`, near(per.kcal, 488.4) && near(RF.portion(ready.o.ref, 0.5).kcal, 244.2));
// 5. Plan my week.
const pool = IG.pool(S, UID), r = W.planWeek(S, { now: NOW, start: MON, pool });
check('"Plan my week" builds a preview of seven dates and changes nothing yet', r.ok && r.draft.keys.length === 7 && r.draft.meetsTargets && !S.food.week && same(S.food.plan, legacyPlan));
const mealOn = (w, key, name) => w.days[key].plan.meals.find(m => m.name === name);
check('the karahi is Monday\'s dinner and Tuesday\'s lunch (leftovers)', mealOn(r.draft, MON, 'Dinner').from?.sid === ready.sid && mealOn(r.draft, TUE, 'Lunch').from?.sid === ready.sid && mealOn(r.draft, TUE, 'Lunch').from.leftover === true);
S.food.weekDraft = r.draft;
check('"Use this week" stores it, once', W.approve(S, r.draft, { now: NOW }).ok && W.approve(S, r.draft, { now: NOW + 1 }).already === true && S.food.week.id === r.draft.id);
// 6. Tuesday.
const tueNow = new Date(2026, 11, 29, 13, 0).getTime(), tue = W.resolveDay(S, TUE, { on: true }), lunch = tue.plan.meals.find(m => m.name === 'Lunch'), item = lunch.options[0].items.find(isRecipeItem);
check('on Tuesday the Food tab\'s plan for the day comes from the week, and lunch is the karahi', tue.source === 'week' && lunch.options[0].title === 'Chicken karahi' && !!item && W.whichMeal('what is for lunch today', tueNow).key === TUE);
check(`its calories are QK's: ${item.amount} serving(s) × 488.4 = ${item.kcal.toFixed(1)}`, near(item.kcal, 488.4 * item.amount) && near(item.protein, per.protein * item.amount));
// 7. "Ate it": the diary entry is the recipe's own product, so the diary, the day total and the plan agree.
const product = RF.productOf(item.rx), grams = product.servingG * item.amount, logged = Object.fromEntries(['kcal', 'protein', 'carbs', 'fat'].map(n => [n, product.per100[n] * grams / 100]));
check('logging it uses the recipe\'s own entry, and the diary shows the same calories as the plan', product.code === RF.productCode(item.rx) && product.kind === 'igrecipe' && near(logged.kcal, item.kcal) && near(logged.protein, item.protein), JSON.stringify([logged.kcal, item.kcal]));
S.food.log.push({ id: 'log-1', at: tueNow, meal: 'Lunch', ref: { t: 'bc', id: product.code }, grams, kcal: logged.kcal });
check('having logged it counts as "cooked", which a save alone never does', IG.pool(S, UID)[0].cooked === 1);
check('a meal already eaten is kept if the member plans again', (() => { const again = W.regenerate(S, S.food.week, { now: tueNow, pool: IG.pool(S, UID) }).draft; return mealOn(again, TUE, 'Lunch').held === 'eaten' && mealOn(again, TUE, 'Lunch').options[0].title === 'Chicken karahi'; })());
// 8. The shopping list is worked out from the same meals.
const g = W.weekGrams(S.food.week).grams, servings = S.food.week.keys.flatMap(key => S.food.week.days[key].plan.meals).flatMap(m => (m.options[0]?.items || []).filter(i => isRecipeItem(i) && i.rx.rid === ready.o.ref.rid)).reduce((s, i) => s + i.amount, 0);
const otherChicken = W.weekGrams({ ...S.food.week, days: Object.fromEntries(S.food.week.keys.map(key => [key, { ...S.food.week.days[key], plan: { meals: S.food.week.days[key].plan.meals.map(m => ({ ...m, options: m.options.slice(0, 1).map(o => ({ ...o, items: o.items.filter(i => !isRecipeItem(i)) })) })) } }])) }).grams.chicken || 0;
check(`the list's chicken is the karahi's share (${servings} of 4 servings of 1 kg = ${servings * 250} g) plus the week's other chicken (${Math.round(otherChicken)} g)`, near(g.chicken, servings * 250 + otherChicken), `${g.chicken}`);
check('the list on screen and the text to share agree, with no calories on it', (() => { const row = W.weekGrocery(S.food.week).flatMap(b => b.items).find(i => i.id === 'chicken'), text = W.weekGroceryText(S.food.week); return !!row && text.includes(row.text) && !/kcal/i.test(text); })());
// 9. Later the member adds a dairy allergy: the karahi (dahi) leaves the plan and the list of usable recipes.
S.food.restrict = { avoid: ['dairy'] }; IG.resolveAgain(S, W.constraints(S));
check('a dairy allergy added later: the karahi moves to "Not for your plan" and is never shown as a meal', IG.groups(S, UID).blocked.length === 1 && IG.pool(S, UID).length === 0 && W.resolveDay(S, '2026-12-30', { on: true, enforce: true }).plan.meals.every(m => m.options.every(o => W.optionAllowed(o, W.constraints(S)))) && W.resolveDay(S, MON, { on: true }).plan.meals.every(m => m.options[0]?.title !== 'Chicken karahi'));
// 10. Disconnect.
const dd = await k.disconnect(UID, { deleteShares: true }); IG.disconnect(S, { deleteShares: true });
check('disconnect and delete: nothing of the member\'s is left on the server or in the phone\'s list, and new shares are ignored', dd.deleted === 1 && store._t.shares.size === 0 && Object.keys(S.food.ig.shares).length === 0 && (await deliver({ mid: 'm-after', attachments: share.attachments })) === 200 && store._t.shares.size === 0);
check('the food diary is the member\'s and stays', S.food.log.length === 1);

console.log(fails ? `\n${fails} failed` : '\nthe whole journey passes (locally signed fixture; no real Instagram account)');
process.exit(fails ? 1 : 0);
