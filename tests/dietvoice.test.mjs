// "Tell QK what you like to eat" (js/dietvoice.js): the client's words become the diet plan's answers.
// Run: node tests/dietvoice.test.mjs
import { prefsFromText } from '../js/dietvoice.js';
import { makePlan } from '../js/dietplan.js';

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
check('each meal leads with the option closest to its protein target', vegPlan.meals.every(m => m.options.every((o, i) => !i || Math.abs(m.options[0].total.protein - m.target.protein) <= Math.abs(o.total.protein - m.target.protein) + 1e-9)));
console.log(fails ? `${fails} FAILED` : 'dietvoice: all pass');
process.exit(fails ? 1 : 0);
