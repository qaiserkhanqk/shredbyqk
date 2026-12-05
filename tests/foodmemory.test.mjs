// Food memory (js/foodmemory.js): learns from logs, picks, swaps and dislikes; ranks plan options; finds swaps.
// Run: node tests/foodmemory.test.mjs
import * as M from '../js/foodmemory.js';
import { makePlan, DEFAULT_ANSWERS } from '../js/dietplan.js';
import { refusedFoods, saysDislike } from '../js/dietvoice.js';

let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const DAY = 864e5, NOW = new Date(2026, 10, 28, 12).getTime();
const e = (daysAgo, meal, t, id, name) => ({ at: NOW - daysAgo * DAY, meal, ref: { t, id }, name });

// A client who has paratha + chai most mornings, and chicken karahi for dinner
const log = [];
for (let d = 1; d <= 10; d++) { log.push(e(d, 'Breakfast', 'dish', 'paratha', 'Paratha'), e(d, 'Breakfast', 'dish', 'chai', 'Chai')); if (d % 2) log.push(e(d, 'Dinner', 'dish', 'chicken_karahi', 'Chicken karahi')); }
log.push(e(90, 'Lunch', 'dish', 'biryani', 'Biryani')); // once, three months ago
const mem = M.learn({ log, now: NOW });

check('learns how often and when they eat each food', mem.foods.get('dish:paratha').n === 10 && mem.foods.get('dish:paratha').byMeal.Breakfast === 10);
check('recent habits count more than old ones', M.affinity(mem, { t: 'dish', id: 'paratha' }) > 5 * M.affinity(mem, { t: 'dish', id: 'biryani' }));
check('a food eaten at this meal scores higher at this meal', M.affinity(mem, 'dish:paratha', 'Breakfast') > M.affinity(mem, 'dish:paratha', 'Dinner'));
check('unknown food → neutral (0)', M.affinity(mem, 'dish:sushi') === 0);
const usual = M.usualAt(mem, 'Breakfast');
check('"You usually have…": paratha and chai at breakfast', usual.map(f => f.name).sort().join() === 'Chai,Paratha', usual.map(f => f.name).join());
check('nothing usual at lunch yet', M.usualAt(mem, 'Lunch').length === 0);

// Dislikes win over everything
const mem2 = M.learn({ log, dislikes: [{ key: 'dish:chicken_karahi', name: 'Chicken karahi' }], now: NOW });
check('something they said they don\'t eat is never suggested', M.affinity(mem2, 'dish:chicken_karahi') === -Infinity);
check('…and not listed as a favourite', !Object.values(M.summary(mem2).fav).flat().some(f => f.key === 'dish:chicken_karahi'));

// Plan options: ordered by what they eat; swapping away pushes one down; picking pulls one up
const T = { kcal: 2200, protein: 150, carbs: 230, fat: 65 };
const plan = makePlan(DEFAULT_ANSWERS, T, 0), meal = plan.meals.find(m => m.name === 'Lunch');
const A = meal.options[0], B = meal.options[1];
const fishy = M.learn({ log: [...Array(6)].map((_, i) => ({ at: NOW - i * DAY, meal: 'Lunch', ref: B.items[0].ref, name: B.items[0].name })), now: NOW });
check('the option with foods they eat goes first', M.rankOptions(fishy, 'Lunch', meal.options)[0].title === B.title, M.rankOptions(fishy, 'Lunch', meal.options).map(o => o.title).join(' / '));
const skipped = M.learn({ events: [1, 2, 3].map(d => ({ t: 'skip', meal: 'Lunch', title: A.title, at: NOW - d * DAY })), now: NOW });
check('an option swapped away 3 times drops to the bottom', M.rankOptions(skipped, 'Lunch', meal.options).slice(-1)[0].title === A.title);
check('…and QK knows they keep skipping it', M.keepsSkipping(skipped).some(x => x.title === A.title && x.meal === 'Lunch'));
const picked = M.learn({ events: [1, 2].map(d => ({ t: 'pick', meal: 'Lunch', title: meal.options[meal.options.length - 1].title, at: NOW - d * DAY })), now: NOW });
check('an option they keep picking comes first', M.rankOptions(picked, 'Lunch', meal.options)[0].title === meal.options[meal.options.length - 1].title);
check('no history → the plan\'s own order', M.rankOptions(M.learn({ now: NOW }), 'Lunch', meal.options).map(o => o.title).join() === meal.options.map(o => o.title).join());

// Swaps: same calories (±5%) and protein (±10%), from other plans
const cands = [0, 1, 2, 3, 4, 5, 6].flatMap(seed => makePlan(DEFAULT_ANSWERS, T, seed).meals.find(m => m.name === 'Lunch').options);
const sw = M.swapsFor(M.learn({ now: NOW }), 'Lunch', A, cands);
check('2–3 swaps found for lunch', sw.length >= 2, `${sw.length} from ${cands.length}`);
check('every swap: calories within 8%, protein within 15%', sw.every(o => Math.abs(o.total.kcal - A.total.kcal) <= M.SWAP_TOL.kcal * A.total.kcal && Math.abs(o.total.protein - A.total.protein) <= Math.max(M.SWAP_TOL.proteinMinG, M.SWAP_TOL.protein * A.total.protein)), sw.map(o => `${Math.round(o.total.kcal)}/${Math.round(o.total.protein)}`).join(' ') + ` vs ${Math.round(A.total.kcal)}/${Math.round(A.total.protein)}`);
check('a swap is never the same meal', sw.every(o => o.title !== A.title));
const noB = M.learn({ dislikes: B.items.map(i => ({ key: M.refKey(i.ref), name: i.name })), now: NOW });
check('a swap never contains a food they refused', M.swapsFor(noB, 'Lunch', A, cands).every(o => !o.items.some(i => B.items.some(b => M.refKey(b.ref) === M.refKey(i.ref)))));

// What they say
check('"I don\'t like daal" → daal refused', saysDislike("I don't like daal") && refusedFoods("I don't like daal").some(f => f.id === 'daal'));
check('"fish nahi khata" → fish refused', saysDislike('fish nahi khata') && refusedFoods('fish nahi khata').some(f => f.id === 'fish'));
check('"I love daal" → nothing refused', !saysDislike('I love daal') && refusedFoods('I love daal').length === 0);

// The "What the app has learned" card
const s = M.summary(mem);
check('summary: favourites per meal, with counts', s.fav.Breakfast?.[0]?.n === 10 && s.fav.Dinner?.[0]?.name === 'Chicken karahi');
check('summary: how many days it has learned from', s.days === 11);

console.log(fails ? `${fails} FAILED` : 'foodmemory: all pass');
process.exit(fails ? 1 : 0);
