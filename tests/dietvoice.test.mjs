// "Tell QK what you like to eat" (js/dietvoice.js): the client's words become the diet plan's answers.
// Run: node tests/dietvoice.test.mjs
import { prefsFromText } from '../js/dietvoice.js';
import { makePlan, familyOf } from '../js/dietplan.js';

let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const P = t => prefsFromText(t).answers, H = t => prefsFromText(t).heard.join(' | ');

// English
const a = P('I like desi food, paratha and eggs in the morning, chicken karahi, daal and rice, no beef, 3 meals');
check('English: no beef', a.diet === 'nobeef');
check('English: 3 meals', a.meals === 3);
check('English: breakfast is paratha and eggs', a.likes.breakfast.join() === 'paratha,eggs', a.likes.breakfast.join());
check('English: lunch/dinner from what they said', ['chicken', 'karahi', 'daal', 'rice'].every(x => a.likes.main.includes(x)) && !a.likes.main.includes('beef'), a.likes.main.join());
check('English: QK says what it heard', /no beef/.test(H('no beef please, I love daal')) && /daal/.test(H('no beef please, I love daal')));
// Roman Urdu
const r = P('subah anda paratha aur chai, dopehar ko chawal aur daal, beef nahi khata, doodh se allergy');
check('Roman Urdu: "beef nahi khata" → no beef', r.diet === 'nobeef');
check('Roman Urdu: "doodh se allergy" → no dairy', r.avoid.includes('dairy'));
check('Roman Urdu: anda, paratha, chai for breakfast', ['eggs', 'paratha', 'chai'].every(x => r.likes.breakfast.includes(x)), r.likes.breakfast.join());
check('Roman Urdu: no dairy foods left in the plan answers', !Object.values(r.likes).flat().some(x => ['dahi', 'lassi', 'greekYogurt', 'paneer'].includes(x)));
// Urdu script
const u = P('صبح انڈا پراٹھا، دوپہر کو دال چاول، بیف نہیں');
check('Urdu script: eggs and paratha, daal and rice, no beef', u.likes.breakfast.includes('eggs') && u.likes.breakfast.includes('paratha') && u.likes.main.includes('daal') && u.diet === 'nobeef', JSON.stringify(u.likes) + u.diet);
// Vegetarian and others
const v = P('vegetarian but eggs are fine, 5 meals, love paneer and cholay, I hate fish');
check('vegetarian + eggs', v.diet === 'eggetarian' && v.meals === 5);
check('vegetarian: no meat in any meal', !Object.values(v.likes).flat().some(x => ['chicken', 'karahi', 'beef', 'mutton', 'fish', 'kebabs', 'qeema', 'bbq', 'chickenSalan'].includes(x)));
check('"I hate fish" → fish out', !v.likes.main.includes('fish') && /not: fish/.test(H('vegetarian but eggs are fine, I hate fish')));
check('"chicken and fish only"', P('chicken and fish only, oats breakfast').diet === 'whitemeat');
check('nut and egg allergies', P('I have a nut allergy and an egg allergy').avoid.sort().join() === 'egg,nuts');
check('"don\'t eat beef but love mutton" keeps mutton', P("I don't eat beef but love mutton").likes.main.includes('mutton') && P("I don't eat beef but love mutton").diet === 'nobeef');
check('nothing useful said → the usual desi defaults', JSON.stringify(P('hello')) === JSON.stringify(P('')));
check('every meal always has at least 2 choices', ['vegetarian, no eggs, lactose intolerant, gluten free, nut allergy', 'only daal'].every(t => Object.values(P(t).likes).every(l => l.length >= 2)));
// It makes a real plan
const T = { kcal: 2200, protein: 150, carbs: 230, fat: 65 };
const plan = makePlan(r, T, 0);
check('a plan is built from a Roman Urdu note, with the meals they asked for', plan && plan.meals.length === 4 && plan.meals.every(m => m.options.length >= 1), plan?.meals.map(m => m.options.length).join());
check('…and has no beef in it', !plan.meals.flatMap(m => m.options.flatMap(o => o.items.map(i => i.name))).some(n => /beef/i.test(n)));

// Protein first for vegetarians (2026-11-29): their own picks stay, higher-protein foods they can eat are added
const TV = { kcal: 2200, protein: 150, carbs: 230, fat: 65 };
const names = pl => pl.meals.flatMap(m => m.options.map(o => o.title)).join(' | ');
const vegPlan = makePlan({ ...P(''), diet: 'veg' }, TV, 0), eggPlan = makePlan({ ...P(''), diet: 'eggetarian' }, TV, 0), meat = makePlan(P(''), TV, 0);
check('vegetarian: the day reaches at least 95% of the protein target', vegPlan.day.protein >= 0.95 * TV.protein, `${Math.round(vegPlan.day.protein)} of ${TV.protein}`);
check('vegetarian: lunch and dinner lead with paneer, soya or tofu, not daal three times', /Paneer|Soya|Tofu/.test(vegPlan.meals.find(m => m.name === 'Lunch').options[0].title) && new Set(vegPlan.meals.find(m => m.name === 'Lunch').options.map(o => o.title)).size >= 2, names(vegPlan));
check('vegetarian: the plan says which higher-protein foods were added', vegPlan.proteinBoost.includes('soya') && vegPlan.proteinBoost.includes('paneer'));
check('vegetarian: still no meat, fish or eggs anywhere', !/chicken|beef|mutton|fish|qeema|kebab|anda|egg/i.test(vegPlan.meals.flatMap(m => m.options.flatMap(o => o.items.map(i => i.name))).join(' ')));
check('vegetarian + eggs: reaches the protein target', eggPlan.day.protein >= 0.95 * TV.protein, `${Math.round(eggPlan.day.protein)}`);
const noDairy = makePlan({ ...P(''), diet: 'veg', avoid: ['dairy'] }, TV, 0);
check('vegetarian, no dairy: no paneer, yoghurt or whey; soya and tofu instead', !/paneer|yogurt|dahi|whey|lassi|milk/i.test(noDairy.meals.flatMap(m => m.options.flatMap(o => o.items.map(i => i.name))).join(' ')) && /Soya|Tofu/.test(names(noDairy)), names(noDairy));
check('meat eaters on target are left exactly as before (no extras added)', !meat.proteinBoost && meat.day.protein >= 0.9 * TV.protein);
// Variety across the day (2026-12-05) can lift another option; the protein-closest still leads where nothing repeats.
check('each meal leads with an option within 3 g of the closest to its protein target (fewer calories first, 10 Dec 2026), or one that avoids repeating an earlier meal or fits the calories better', vegPlan.meals.every((m, mi) => m.options.every((o, i) => !i || Math.abs(m.options[0].total.protein - m.target.protein) <= Math.abs(o.total.protein - m.target.protein) + 3 || Math.abs(o.total.kcal - m.target.kcal) > 0.1 * m.target.kcal || (i === 0 ? false : vegPlan.meals.slice(0, mi).some(p => p.options[0]?.title === m.options[i].title || familyOf(p.options[0]) === familyOf(m.options[i])) && !vegPlan.meals.slice(0, mi).some(p => familyOf(p.options[0]) === familyOf(m.options[0]))))));
// Where they shop and budget (2026-11-30): no food they can't find or afford, unless they picked it
{ const D = await import('../js/dietplan.js');
  const T2 = { kcal: 2200, protein: 150, carbs: 230, fat: 65 }, items = pl => pl.meals.flatMap(m => m.options.flatMap(o => o.items.map(i => i.id || i.name))).join(' ');
  const base = structuredClone(D.DEFAULT_ANSWERS);
  const pk = D.makePlan(D.localise({ ...base, where: 'pk' }), T2, 0), pkTight = D.makePlan(D.localise({ ...base, where: 'pk', budget: 'tight' }), T2, 0), ae = D.makePlan({ ...base, where: 'ae' }, T2, 0);
  check('Pakistan: no Greek yogurt or tofu anywhere in the plan', !/greek|tofu/i.test(items(pk)), items(pk).match(/\S*(greek|tofu)\S*/i)?.[0]);
  check('Pakistan, affordable: also no whey, nuts, peanut butter or mutton', !/greek|tofu|whey|nuts|peanut|mutton/i.test(items(pkTight)), items(pkTight).match(/\S*(whey|nuts|peanut|mutton)\S*/i)?.[0]);
  check('Pakistan, affordable: the plan still reaches 90% of protein from staples', pkTight.day.protein >= 0.9 * T2.protein, String(Math.round(pkTight.day.protein)));
  check('UAE with no budget limit: nothing is left out', D.leftOut({ ...base, where: 'ae' }).size === 0 && !!ae);
  const wants = D.localise({ ...base, where: 'pk', budget: 'tight' }); wants.likes.snack.push('whey');
  check('a food they tick themselves is kept (whey), the rest stay out', !D.leftOut(wants).has('whey') && D.leftOut(wants).has('nuts') && D.leftOut(wants).has('tofu'));
  const vegPk = D.makePlan(D.localise({ ...base, diet: 'veg', where: 'pk', budget: 'tight' }), T2, 0);
  check('vegetarian in Pakistan on a budget: protein comes from soya, paneer, daal, dahi, not tofu or whey', !/tofu|whey|greek|salmon|avocado|berries/i.test(items(vegPk)) && vegPk.day.protein >= 0.8 * T2.protein, `${Math.round(vegPk.day.protein)} g · ${items(vegPk).match(/\S*(tofu|whey|greek)\S*/i)?.[0] || ''}`);
  const uk = D.localise({ ...base, where: 'uk' }), ukPlan = D.makePlan(uk, T2, 0);
  check('UK or abroad: salmon and berries are ticked from the start; avocado and Greek yogurt can be ticked and are not blocked', uk.likes.main.includes('salmon') && uk.likes.snack.includes('berries') && D.leftOut(uk).has('avocado') === false && D.leftOut(uk).has('greekYogurt') === false && ukPlan != null, items(ukPlan).slice(0, 200));
  { const c = D.localise({ ...base, where: 'uk' }); const drop = ['paratha', 'bread', 'peanutButter']; c.likes.breakfast = c.likes.breakfast.filter(x => drop.includes(x) === false).concat('cornflakes'); const titles = D.makePlan(c, T2, 0).meals[0].options.map(o => o.title).join('|'); check('abroad: a cereal the client ticks still makes it into the plan', /Cereal and milk/.test(titles), titles); }
  check('Pakistan never gets salmon, avocado or berries unless picked', !/salmon|avocado|berries/i.test(items(pk)) && ['salmon', 'avocado', 'berries'].every(f => D.leftOut({ ...base, where: 'pk' }).has(f)));
  check('abroad on a tight budget: no wider foods added', !D.localise({ ...base, where: 'uk', budget: 'tight' }).likes.main.includes('salmon'));
  check('the phone time zone gives the starting guess', D.whereFromZone('Asia/Karachi') === 'pk' && D.whereFromZone('Asia/Dubai') === 'ae' && D.whereFromZone('Europe/London') === 'uk' && D.whereFromZone('Asia/Riyadh') === 'gulf' && D.whereFromZone('Africa/Cairo') === 'other');
  const v = prefsFromText('I live in Lahore, keep it sasta, I like anda paratha and daal chawal');
  check('said by voice: "in Lahore, keep it sasta"', v.answers.where === 'pk' && v.answers.budget === 'tight' && v.heard.includes('keep it affordable'), JSON.stringify(v.heard));
}
// QK, 2026-11-30: "I like lobia, I like sweets, I like chicken" — the plan had none of them.
{
  const { makePlan } = await import('../js/dietplan.js');
  const N = await import('../js/nutrition.js');
  const r = prefsFromText('I like lobia, I like sweets, I like chicken');
  const T = N.targets({ weightKg: 80, heightCm: 178, age: 30, sex: 'male', goal: 'muscle', job: 'desk', trainDays: 4 });
  const plan = makePlan(r.answers, T, 0), first = n => plan.meals.find(m => m.name === n)?.options[0]?.title || '';
  const ok = (n, c, d = '') => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d ? '  — ' + d : ''}`); if (!c) fails++; };
  ok('lobia, sweets and chicken are all heard', /chicken/.test(r.heard.join()) && /rajma/.test(r.heard.join()) && /sweet/.test(r.heard.join()), r.heard.join());
  ok('lunch and dinner lead with the foods they named, and differ', /Rajma|Chicken/.test(first('Lunch')) && /Rajma|Chicken/.test(first('Dinner')) && first('Lunch') !== first('Dinner'), first('Lunch') + ' / ' + first('Dinner'));
  ok('the snack offers something sweet first (measured)', first('Snack') === 'Something sweet', first('Snack'));
  ok('the day still meets protein', plan.day.protein >= 0.9 * T.protein, `${Math.round(plan.day.protein)} / ${T.protein}`);
}
console.log(fails ? `${fails} FAILED` : 'dietvoice: all pass');
process.exit(fails ? 1 : 0);
