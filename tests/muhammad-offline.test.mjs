// Muhammad answers warmly on the phone (no "once your coach is connected"); medical goes to QK; Hindi letters from the
// iPhone's recogniser come back as Roman Urdu. Found on QK's phone, 2026-11-30. Run: node tests/muhammad-offline.test.mjs
import { offlineReply } from '../js/chatbot.js';
import { hindiToRoman } from '../js/translit.js';
import { parseMeal, removeRequest } from '../js/foodtext.js';
import { suggestDish } from '../js/menus.js';
import { estimate } from '../js/nutrition.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const r = q => offlineReply(q, { name: 'Qaiser' }).body;
check('"what can I do with the app" gets a real answer', /Food page/.test(r('what can I do with this app?')) && !/once your coach|connected/i.test(r('what can I do with this app?')));
check('…in Roman Urdu when asked in Roman Urdu', /^Zaroor Qaiser/.test(r('Muhammad mujhe batao app mein kya kya kar sakta hoon')));
check('a greeting is answered warmly', /Wa alaikum salam Qaiser/.test(r('Assalam o alaikum')));
check('medical → contact coach directly', /contact QK directly.*confirm delivery/.test(r('I have diabetes, can I fast?')));
check('pain → QK, and don\'t train through it', /QK se seedha rabta/.test(r('kal se kamar dard hai')) && /dard ke saath training na/.test(r('kal se kamar dard hai')));
check('anything else: warm, offers help, never "preview" or "connected"', ['I love it', 'kuch nahi', 'ok'].every(q => !/preview|connected/i.test(r(q)) && /help|madad/i.test(r(q))));
const said = hindiToRoman('2 kebab खाए हैं, 1 roti खाई है, 1 teaspoon घी के साथ और chai');
check('Hindi letters → Roman Urdu', said === '2 kebab khae hain, 1 roti khai hai, 1 teaspoon ghee ke sath aur chai', said);
check('English text is left alone', hindiToRoman('two roti and daal') === 'two roti and daal');
const meal = parseMeal(said);
check('QK\'s spoken meal is read: 2 kebab, 1 roti, 1 tsp ghee, chai', meal.items.map(i => `${i.opts.servings}×${i.ref.id}`).join(' ') === '2×seekh_kebab 1×roti 1×ghee_tsp 1×chai' && !meal.unknown.length, JSON.stringify(meal.items.map(i => i.ref.id)) + JSON.stringify(meal.unknown));
check('common words come out the Roman Urdu way', hindiToRoman('मुझे ऐप के बारे में बताओ') === 'mujhe app ke bare mein batao' && hindiToRoman('करना') === 'karna', hindiToRoman('मुझे ऐप के बारे में बताओ'));
for (const [said, want] of [['Do roti, keema khaya.', '2×roti 1×qeema'], ['Yaar Mohammad maine do parathe khaya?', '2×paratha'], ['ek chicken tikka kay aahe aur', '1×chicken_tikka'], ['Aadab bol maine daal khaiye', '1×daal_masoor'],
  ['2 Chai PM Maine ek Roti Khai Hai ek Keema Khaaya', '2×chai 1×roti 1×qeema']]) {
  const got = parseMeal(said).items.map(i => `${i.opts.servings}×${i.ref.id}`).join(' ');
  check(`said on QK's phone: "${said}" → ${want}`, got === want, got);
}
// "Take out sweet lassi" logged another sweet lassi (QK's phone, 2026-11-30).
for (const [said, want] of [['take out sweet lassi', 'sweet_lassi'], ['sweet lassi hata do', 'sweet_lassi'], ['remove the naan', 'naan'], ['sweet lassi nahi piya', 'sweet_lassi']])
  check(`"${said}" is a request to take ${want} out, not to add it`, removeRequest(said)?.items.map(i => i.ref.id).join() === want);
check('a normal meal is not a removal', removeRequest('maine beef nihari khaya, naan aur lassi') === null);
check('Add a place: "two parathe" suggests paratha, not karak chai', suggestDish('two parathe', 6).some(d => d.id === 'paratha') && !suggestDish('two parathe', 6).some(d => /chai/.test(d.id)));
// Timed as the median of 11 runs, in processor time (process.cpuUsage), not clock time: when other test suites share
// the machine this process waits its turn, which made the clock-time check fail at random. Processor time only counts
// the work parseMeal itself does, so real slowness (a slower algorithm) still fails; the 80 ms limit is unchanged.
// The fastest clock-time run must also be under the limit, so a slow call that burns no processor time is caught too.
// The place search uses a precomputed index (js/menus.js), which made this about 2.5× faster (2026-12-09).
// (14 Dec 2026 5/5 work (mind and support): made robust under load, limit not relaxed.)
{ const cpu = [], wall = [];
  parseMeal('maine beef nihari khaya, naan aur lassi'); // first call builds the search index; timed separately in the phone tests
  for (let i = 0; i < 11; i++) { const c0 = process.cpuUsage(), t0 = performance.now(); parseMeal('maine beef nihari khaya, naan aur lassi'); const c = process.cpuUsage(c0); wall.push(performance.now() - t0); cpu.push((c.user + c.system) / 1000); }
  const ms = cpu.sort((a, b) => a - b)[5], best = Math.min(...wall);
  check('a spoken meal is read fast (median processor time of 11 runs; was 180 ms on a Mac, slower on a phone)', ms < 80, `${Math.round(ms)} ms`);
  check('…and the fastest of the 11 runs is under 80 ms by the clock too', best < 80, `${Math.round(best)} ms`); }
// Oil (QK's phone, 2026-11-30): with a dish it replaces the recipe's oil (an omelette already has ~2 tsp); alone it's logged.
{ const r = parseMeal('do parathe, omelette 1 teaspoon oil mein, aur ek banana bread'), om = r.items.find(i => i.ref.id === 'omelette');
  check('"omelette, 1 teaspoon oil mein": the omelette is cooked in 4.5 g of oil, not 9 g plus another teaspoon', om?.opts.fatTotal === 4.5 && r.items.length === 3 && !r.items.some(i => i.ref.id === 'oil_tsp'), JSON.stringify(r.items.map(i => [i.ref.id, i.opts])));
  check('…which lowers its calories (234 → 194)', Math.round(estimate(om.ref, om.opts).kcal) < Math.round(estimate({ t: 'dish', id: 'omelette' }, { servings: 1 }).kcal));
  check('"1 tablespoon oil" on its own is logged as 3 teaspoons of oil', parseMeal('1 tablespoon oil').items.map(i => `${i.opts.servings}×${i.ref.id}`).join() === '3×oil_tsp');
  check('"1 teaspoon of oil" on its own is logged', parseMeal('1 teaspoon of oil').items[0]?.ref.id === 'oil_tsp');
  check('"ek chamach ghee" is logged as ghee', parseMeal('ek chamach ghee').items[0]?.ref.id === 'ghee_tsp'); }
// QK's phone, 2026-11-30: Hindi letters, "abhi" read as a place, chicken keema, pancake, corrections.
{ const r = parseMeal(hindiToRoman('अभी मैंने खाया चाय अभी मैंने चाय खाना से एक कीमा खाया, पराठा खाया, पैनकेक खाए, फ्रेंच टोस्ट खाए, चाय पी'));
  check('Hindi-letter meal: keema, paratha, pancakes, French toast and chai, nothing missed', ['qeema', 'paratha', 'pancakes', 'french_toast', 'chai'].every(id => r.items.some(i => i.ref.id === id)) && !r.unknown.length, JSON.stringify([r.items.map(i => i.ref.id), r.unknown]));
  check('…and no made-up place ("Abhi Chai") on the items', !r.items.some(i => /abhi/i.test(i.name)) && !r.place, r.items.map(i => i.name).join(' | '));
  check('"abhi chai se chicken karahi" is not a restaurant called Abhi Chai', !parseMeal('abhi chai se chicken karahi').items.some(i => /abhi/i.test(i.name)));
  check('"chicken keema" is chicken qeema (not chicken karahi + beef keema)', parseMeal('chicken keema').items.map(i => i.ref.id).join() === 'chicken_qeema');
  check('"pancake" is pancakes, not the Emirati chebab', parseMeal('pancake').items[0]?.ref.id === 'pancakes');
  for (const q of ["I didn't eat beef keema, I ate chicken keema", 'maine beef keema nahi khaya, chicken keema khaya', 'beef keema nahi, chicken keema']) {
    const rm = removeRequest(q);
    check(`correction "${q}": take out beef keema, add chicken keema`, rm?.items.map(i => i.ref.id).join() === 'qeema' && rm.add.map(i => i.ref.id).join() === 'chicken_qeema', JSON.stringify(rm && [rm.items.map(i => i.ref.id), rm.add.map(i => i.ref.id)]));
  }
  check('"not hungry" is not a correction', removeRequest('not hungry') === null); }
console.log(fails ? `${fails} FAILED` : 'muhammad-offline: all pass'); if (fails) process.exit(1);
