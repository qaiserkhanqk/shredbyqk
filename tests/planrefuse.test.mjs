// QK's phone, 2026-11-30: "I don't like eggs, I like chicken, I like sweets" gave a plan with eggs in it, and asking
// again gave the same plan. Run: node tests/planrefuse.test.mjs
import { makePlan, refuseFrom } from '../js/dietplan.js';
import { prefsFromText, refusedFoods } from '../js/dietvoice.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const T = { kcal: 2400, protein: 160, carbs: 260, fat: 75 };
const EGG = /\begg|anda\b/i;
for (const said of ["I don't like eggs, I like chicken, I like sweets", 'mujhe anday pasand nahi, chicken aur meetha pasand hai']) {
  const { answers } = prefsFromText(said);
  const refuse = refuseFrom(refusedFoods(said).map(d => d.key));
  for (let seed = 1; seed <= 8; seed++) {
    const plan = makePlan({ ...answers, where: 'pk', refuse }, T, seed);
    const eggs = plan.meals.flatMap(m => m.options.flatMap(o => o.items.map(i => i.name))).filter(n => EGG.test(n));
    if (eggs.length || seed === 1) check(`"${said}" (plan ${seed}): no eggs anywhere, every option`, !eggs.length, eggs.join(', '));
  }
  const p = makePlan({ ...answers, where: 'pk', refuse }, T, 1), names = p.meals.flatMap(m => m.options.flatMap(o => o.items.map(i => i.name))).join(' ');
  check(`"${said}": chicken in the plan`, /chicken/i.test(names));
  check(`"${said}": something sweet in the plan`, /mithai|kheer|sweet|halwa|gulab/i.test(names), names.slice(0, 300));
}
// QK's phone, 2026-11-30: no chicken, no eggs, likes daal and fruit, gluten allergy, lactose intolerant. Chicken tikka
// still came at lunch. English and Hindi script (as the phone writes it).
const { hindiToRoman } = await import('../js/translit.js');
for (const said0 of ["I don't like chicken, I like daal, I like fruits, I don't like eggs, I have a gluten allergy and I'm lactose intolerant",
  'मुझे चिकन पसंद नहीं है दाल पसंद है फ्रूट्स पसंद है अंडे पसंद नहीं मुझे ग्लूटेन एलर्जी है और मैं लैक्टोज इनटॉलरेंट हूं']) {
  const said = /[\u0900-\u097F]/.test(said0) ? hindiToRoman(said0) : said0, { answers } = prefsFromText(said);
  const refuse = refuseFrom(refusedFoods(said).map(d => d.key));
  const bad = [1, 2, 3, 4].flatMap(seed => makePlan({ ...answers, where: 'pk', refuse }, T, seed).meals.flatMap(m => m.options.flatMap(o => o.items.map(i => i.name))))
    .filter(n => /chicken|egg|anda|roti|paratha|naan|bread|milk|dahi|yog|lassi|paneer|raita|whey|cheese|doodh/i.test(n));
  check(`"${said0.slice(0, 40)}…": no chicken, eggs, wheat or dairy in 4 plans`, !bad.length, [...new Set(bad)].join(', '));
}
// "QK has learned: you don't eat fried / boiled / omelette eggs" → no egg whites either.
check('no whole eggs means no egg whites', refuseFrom(['dish:anda_fry', 'ing:egg', 'dish:boiled_egg']).includes('eggWhites'));
// Asking again gives a different plan (the first option of some meal changes).
const { answers } = prefsFromText('I like chicken, daal, roti and sweets');
const first = s => makePlan({ ...answers, where: 'pk' }, T, s).meals.map(m => m.options[0]?.title).join(' | ');
const distinct = new Set([1, 2, 3, 4].map(first));
check('four plans asked for in a row are not all the same', distinct.size >= 3, [...distinct].join('\n   '));
// QK ticked only keema and chane for lunch and dinner and got chane twice, no keema.
{ const { DEFAULT_ANSWERS } = await import('../js/dietplan.js');
  for (const diet of ['all', 'nobeef']) {
    const a = structuredClone(DEFAULT_ANSWERS); a.where = 'pk'; a.diet = diet; a.likes.main = ['qeema', 'cholay'];
    const p = makePlan(a, T, 1), lead = p.meals.filter(m => /Lunch|Dinner/.test(m.name)).map(m => m.options[0]?.title || '');
    check(`keema + chane (${diet}): one meal keema, the other chane`, lead.length === 2 && lead.some(x => /qeema/i.test(x)) && lead.some(x => /cholay/i.test(x)), lead.join(' / '));
  } }
console.log(fails ? `${fails} FAILED` : 'planrefuse: all pass'); if (fails) process.exit(1);
