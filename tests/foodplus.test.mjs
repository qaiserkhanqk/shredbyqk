// Nutrition additions (MyFitnessPal / MacroFactor comparison, 2026-12-05). Run: node tests/foodplus.test.mjs
import * as P from '../js/foodplus.js';
import * as N from '../js/nutrition.js';
let fails = 0;
const check = (name, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${got !== undefined ? `  — ${JSON.stringify(got)}` : ''}`); if (!ok) fails++; };
const D = 864e5, now = new Date('2026-12-05T10:00:00').getTime(), k = t => P.dayKey(t);

// ---- Diet style
const prof = { weightKg: 80, heightCm: 178, age: 30, sex: 'male', job: 'desk', trainDays: 3, goal: 'lose' };
const bal = N.targets(prof), lc = N.targets({ ...prof, dietStyle: 'lowcarb' }), lf = N.targets({ ...prof, dietStyle: 'lowfat' }), hp = N.targets({ ...prof, dietStyle: 'protein' });
check('no style = the old balanced split', bal.style === 'balanced' && bal.fat === Math.round(bal.kcal * 0.27 / 9), bal);
check('styles keep the same calories', [lc, lf, hp].every(t => t.kcal === bal.kcal));
check('lower carb: fewer carbs, more fat', lc.carbs < bal.carbs && lc.fat > bal.fat, { lc, bal });
check('lower fat: fat 20% of calories', lf.fat === Math.round(bal.kcal * 0.2 / 9) && lf.carbs > bal.carbs);
check('more protein: protein up, at most 40% of calories', hp.protein > bal.protein && hp.protein * 4 <= hp.kcal * 0.4 + 2, hp);
check('no style ever lowers protein', [lc, lf, hp].every(t => t.protein >= bal.protein));
const kid = N.targets({ ...prof, dietStyle: 'protein', healthFlags: ['kidney'] });
check('kidney: more-protein style adds nothing', kid.protein === N.targets({ ...prof, healthFlags: ['kidney'] }).protein, kid.protein);
check('macros add up to calories (±15)', [bal, lc, lf, hp].every(t => Math.abs(t.protein * 4 + t.carbs * 4 + t.fat * 9 - t.kcal) <= 15));

// ---- Training-day calories: same weekly total, floor respected
const n = 3, td = P.trainingDayKcal(2000, { trainDay: true, n, floor: 1500 }), rd = P.trainingDayKcal(2000, { trainDay: false, n, floor: 1500 });
check('training day gets more, rest day less', td > 2000 && rd < 2000, { td, rd });
check('weekly total stays about the same', Math.abs(td * n + rd * (7 - n) - 14000) <= 40, td * n + rd * (7 - n));
const t4 = P.trainingDayKcal(2000, { trainDay: false, n: 4, floor: 1500 });
check('a rest day never gives more than 10%', t4 >= 1800, t4);
check('off: same every day', P.trainingDayKcal(2000, { trainDay: true, n, on: false }) === 2000);
const tight = P.trainingDayKcal(1550, { trainDay: false, n: 5, floor: 1500 }), tightT = P.trainingDayKcal(1550, { trainDay: true, n: 5, floor: 1500 });
check('rest day never under the floor', tight >= 1500, tight);
check('training day only gets what rest days can give', tightT * 5 + tight * 2 <= 1550 * 7 + 40, { tightT, tight });

// ---- Big-meal budget
const today = k(now), ev = P.makeEvent(k(now + 6 * D), 700, 'Shaadi', today);
const days = Array.from({ length: 8 }, (_, i) => k(now + i * D));
const deltas = days.map(d => P.eventDelta([ev], d, { kcal: 2000, floor: 1500, today }).delta);
check('event day +700', deltas[6] === 700, deltas);
check('today never changes', deltas[0] === 0);
check('days before give a little each', deltas.slice(1, 6).every(x => x < 0 && x >= -240), deltas);
check('covered in full when there is room', -deltas.slice(1, 6).reduce((a, b) => a + b, 0) >= 690);
const next = P.eventDelta([ev], k(now + D), { kcal: 2000, floor: 1500, today: k(now + D) }).delta;
check('the next morning, that day still gives its share', next === deltas[1], { next, was: deltas[1] });
check('past events ignored', P.eventDelta([P.makeEvent(k(now - 2 * D), 500, 'x', k(now - 5 * D))], k(now - 2 * D), { kcal: 2000, today }).delta === 0);
const soon = P.makeEvent(k(now + D), 800, 'Dawat', today), cov = P.eventCover(soon, { kcal: 2000, floor: 1500, today });
check('tomorrow\'s event: nothing to save from, all extra', cov.days === 0 && cov.uncovered === 800, cov);
check('extra capped at 1,000', P.makeEvent(today, 5000, 'x', today).extra === 1000);
const dt = P.dayTargets(bal, { k: ev.day, events: [ev], today });
check('dayTargets: protein unchanged on the event day', dt.protein === bal.protein && dt.kcal === bal.kcal + 700, dt.day);
const held = P.dayTargets({ ...bal, held: 'under18' }, { k: ev.day, events: [ev], today, trainShift: true, trainDay: true, n: 3 });
check('held cuts (under 18 etc.) are never reshaped', held.kcal === bal.kcal);

// ---- Burn estimate
const log = [], weights = [];
for (let i = 1; i <= 21; i++) { const at = now - i * D; log.push({ at, kcal: 1100, meal: 'Lunch' }, { at: at + 3600e3, kcal: 900, meal: 'Dinner' }); }
for (let i = 0; i <= 20; i += 2) weights.push({ at: now - (20 - i) * D, kg: 80 - i * 0.05 }); // −0.35 kg/week
const trend = { perWeek: -0.35, spanDays: 20 };
const b = P.burnEstimate({ log, weights, target: 2000, now, trend });
check('burn = intake + what the scale lost', b && b.kcal === 2390 && b.intake === 2000, b);
check('burn needs a trend', P.burnEstimate({ log, target: 2000, now, trend: null }) === null);
check('burn ignores days marked incomplete', P.burnEstimate({ log, target: 2000, now, trend, incomplete: Object.fromEntries(Array.from({ length: 16 }, (_, i) => [k(now - (i + 1) * D), true])) }) === null);
check('burn change from history', P.burnChange([{ burn: 2330 }], 2390) === 60);

// ---- Trend weight and streak
check('trend weight = 7-day average', P.trendAt([{ at: now - 3 * D, kg: 81 }, { at: now - D, kg: 82 }, { at: now, kg: 80.6 }], now) === 81.2);
check('trend needs 2 weigh-ins', P.trendAt([{ at: now, kg: 80 }], now) === null);
const sLog = [0, 1, 2, 3, 5].map(d => ({ at: now - d * D }));
check('streak counts days in a row', P.logStreak(sLog, now) === 4);
check('streak survives the morning before logging', P.logStreak(sLog.slice(1), now) === 3);
check('no log, no streak', P.logStreak([], now) === 0);

// ---- Quick Add, label, recipe
const q = P.quickProduct({ kcal: 450, protein: 30 });
check('quick add keeps typed macros', q.per100.kcal === 450 && q.per100.protein === 30 && !q.guessedMacros, q);
const q2 = P.quickProduct({ kcal: 300 });
check('calories only: a typical split, flagged', q2.guessedMacros && q2.per100.carbs > 0);
check('zero calories: nothing', P.quickProduct({ kcal: 0 }) === null);
N.registerProduct(q);
const e = N.estimate({ t: 'bc', id: q.code }, { servings: 2 });
check('a quick add logs like a product (2 servings = 900)', Math.round(e.kcal) === 900, e.kcal);
const lab = P.labelProduct({ name: 'Rio biscuit', per: 'serving', servingG: 25, kcal: 120, protein: 1.5, carbs: 17, fat: 5 });
check('label per serving → per 100 g', lab.per100.kcal === 480 && lab.servingG === 25 && !lab.warn, lab);
check('label that doesn\'t add up warns', !!P.labelProduct({ kcal: 100, protein: 20, carbs: 20, fat: 20 }).warn);
check('label over 950 kcal/100 g refused', !!P.labelProduct({ kcal: 2000 }).error);
const rec = P.recipeProduct({ name: 'Ammi\'s pulao', servings: 6, items: [{ kcal: 1800, protein: 120, carbs: 200, fat: 50 }, { kcal: 600, protein: 0, carbs: 0, fat: 66 }] });
check('recipe: one plate = pot ÷ plates', rec.per100.kcal === 400 && rec.per100.protein === 20 && rec.servings === 6, rec.per100);
check('recipe needs ingredients', !!P.recipeProduct({ items: [] }).error);
check('find your own foods', P.findCustom([rec, lab], 'pulao').length === 1 && P.findCustom([rec, lab], '').length === 0);

// ---- Favourites and recent
const L = [{ at: 3, ref: { t: 'dish', id: 'roti' }, name: 'Roti' }, { at: 2, ref: { t: 'dish', id: 'roti' }, name: 'Roti' }, { at: 1, ref: { t: 'dish', id: 'chai' }, name: 'Chai' }];
check('recent: newest first, no repeats', JSON.stringify(P.recentFoods(L).map(x => x.name)) === '["Roti","Chai"]');
let favs = P.toggleFav([], L[0]);
check('star adds, star again removes', P.isFav(favs, L[0].ref, 'Roti') && !P.isFav(P.toggleFav(favs, L[0]), L[0].ref, 'Roti'));

// ---- Nutrient foods
const iron = P.nutrientFoods('iron', { sex: 'female' }), ironV = P.nutrientFoods('iron', { sex: 'female', diet: 'veg' });
check('iron: women 18 mg', iron.daily === 18 && iron.foods.length >= 4);
check('vegetarians see no meat for iron', ironV.foods.every(f => !/kaleji|beef/i.test(f.name)), ironV.foods.map(f => f.name));
check('fibre target follows calories', P.nutrientFoods('fibre', { kcal: 2000 }).daily === 28);

// ---- Grocery list
const plan = { meals: [{ name: 'Lunch', options: [{ items: [{ ref: { t: 'ing', id: 'chickenBreast' }, opts: { grams: 150 }, name: 'Chicken breast', amount: 6 }, { ref: { t: 'ing', id: 'egg' }, opts: { grams: 100 }, name: 'Eggs', amount: 2 }, { ref: { t: 'dish', id: 'daal_masoor' }, opts: { servings: 1, style: 'home' }, name: 'Daal', amount: 1 }] }] }] };
const gl = P.groceryList(plan, 7), flat = gl.flatMap(b => b.items);
const ch = flat.find(i => i.id === 'chickenBreast'), eg = flat.find(i => i.id === 'egg');
check('chicken for the week: 1.05 kg', ch?.text === '1.1 kg' || ch?.text === '1.05 kg', ch);
check('eggs counted', eg?.text === '14 eggs', eg);
check('home daal broken into masoor and cooking fat', flat.some(i => i.id === 'masoor') && flat.some(i => ['oil', 'ghee'].includes(i.id)), flat.map(i => i.id));
check('grouped by aisle', gl[0].aisle === 'Meat, chicken and fish');
check('shopping list as text', /Shopping list/.test(P.groceryText(gl)) && /Chicken breast/.test(P.groceryText(gl)));

// An event saved with no extra calories (Muhammad's eat-out plans before 2026-12-05) made the calendar show NaN.
{ const d = P.eventDelta([{ day: '2026-12-06', meal: 'dinner', kind: 'wedding' }], '2026-12-06', { kcal: 2100, today: '2026-12-05' }), s = P.eventDelta([{ day: '2026-12-08', kind: 'wedding' }], '2026-12-06', { kcal: 2100, today: '2026-12-05' });
  console.log(`${Number.isFinite(d.delta) && Number.isFinite(s.delta) ? 'ok  ' : 'FAIL'} an event with no extra calories never makes a day NaN`); if (!Number.isFinite(d.delta) || !Number.isFinite(s.delta)) process.exitCode = 1; }
console.log(fails ? `\n${fails} FAILED` : '\nall food-plus checks passed');
process.exit(fails ? 1 : 0);
