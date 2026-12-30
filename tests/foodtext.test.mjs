// Say or type a meal in English, Roman Urdu or Urdu. Run: node tests/foodtext.test.mjs
import { parseMeal, looksLikeMeal, splitMeal, collapseRepeats } from '../js/foodtext.js';
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
const said = t => parseMeal(t).items.map(i => `${i.opts.servings}×${i.ref.id}`).join(' ');
const is = (t, want) => check(`"${t}"`, said(t) === want, said(t) + (parseMeal(t).unknown.length ? ' ?? ' + parseMeal(t).unknown : ''));

is('do roti aur chicken karahi', '2×roti 1×chicken_karahi');
is('aadhi plate biryani, ek glass lassi', '0.5×chicken_biryani 1×sweet_lassi');
is('2 anday aur paratha', '2×boiled_egg 1×paratha');
is('دو روٹی اور دال', '2×roti 1×daal_masoor');
is('teen chapati te daal mash', '3×roti 1×daal_mash');
is('ek plate chawal aur qeema', '2×plain_rice 1×qeema');
is('chai aur 2 samosa', '1×chai 2×samosa');
is('roghni naan with nihari', '1×roghni_naan 1×nihari');
is('dedh roti', '1.5×roti');
is('mutton biryani', '1×mutton_biryani');
is('aloo paratha aur dahi', '1×aloo_paratha 1×dahi');
is('1 naan, half katori raita', '1×naan 0.5×raita');
is('I had pizza and coke', '1×pizza_slice 1×cola');
is('ek plate karahi', '1.5×chicken_karahi'); // a plate (≈300 g) of salan is 1½ katori
is('ek medium fries aur large lassi', '1×fries 1×sweet_lassi');
// Western café food
is('fish and chips', '1×fish_and_chips');
is('mac and cheese aur coke', '1×mac_and_cheese 1×cola');
is('3 pancakes and an americano', '1.5×pancakes 1×americano');
is('cereal with milk', '1×cereal_milk');
is('spaghetti bolognese', '1×spaghetti_bolognese');
is('caesar salad', '1×caesar_salad');
is('ek steak aur mashed potatoes', '1×steak 1×mashed_potatoes');
is('brownie with hot chocolate', '1×brownie 1×hot_chocolate');
is('chicken wrap', '1×chicken_wrap');
is('pasta', '1×creamy_pasta');
is('soup', '1×corn_soup');
is('black coffee', '1×americano');
is('6 momos', '1×dumplings');
is('greek yogurt', '1×greek_yogurt');
is('french toast', '1×french_toast');
is('toast', '1×bread_slice');
is('malai boti', '1×chicken_boti');
is('malai boti platter', '1×malai_boti');
is('doner kebab aur mint margarita', '1×doner_kebab 1×mint_lemonade');
is('nutella crepe with bubble tea', '1×crepe 1×bubble_tea');
check('"kfc zinger and fries" → the KFC menu item', parseMeal('kfc zinger and fries').items[0]?.name === 'KFC · Zinger Burger');
check('Urdu digits work ("۲ روٹی")', said('۲ روٹی') === '2×roti', said('۲ روٹی'));
check('unknown words are reported, not guessed', parseMeal('do roti aur xyzabc').unknown.includes('xyzabc'));
check('splits on aur / and / , / + / te / ke saath', splitMeal('roti aur daal, chai + samosa te lassi ke saath kheer').length === 6);
check('a meal sentence is recognised', looksLikeMeal('do roti aur daal') && looksLikeMeal('2 samosa') && !looksLikeMeal('karahi'));

check('"ice cream" is ice cream, "cola with ice" is just cola', parseMeal('ice cream').items[0]?.ref.id === 'ice_cream' && parseMeal('cola with ice').items.map(i => i.ref.id).join() === 'cola');
// Found by the deep scenario run (tools/deep.mjs).
is('garlic sauce', '1×toum'); // was logged as garlic naan
is('2 garlic sauce and kulcha', '2×toum 1×kulcha');
is('garlic naan', '1×garlic_naan');
is('anda curry and ice cream sundae', '1×anda_curry 1×sundae');
is('2 ice cream', '2×ice_cream');
is('2 coffee with cream and sugar and 1 naan', '2×coffee_cream_sugar 1×naan'); // a food with "with" and "and" in its own name stays one food
is('teriyaki chicken with rice', '1×teriyaki_chicken_rice');
is('steak with sauce and veg', '1×steak');
is('grilled chicken with sauce rice and veg', '1×grilled_chicken_meal');
is('fish and rice with salad', '1×fried_fish 1×plain_rice 1×salad'.replace('fried_fish', parseMeal('fish').items[0].ref.id));
check('"chilli sauce" and "mango achar" are not turned into chilli chicken or a mango', parseMeal('chilli sauce').items.length === 0 && parseMeal('chilli sauce').unknown.length === 1 && parseMeal('mango achar').items.map(i => i.ref.id).join() === 'aam_achar'); // 27 Dec 2026, deliberate: the pickle is now a dish of its own (Pakistani foods), so it is logged as the pickle; still never as a mango
// QK's phone, 2026-12-06: sound-alikes the iPhone writes, and words written twice after a pause or a tap.
is('pai', '1×paye'); is('mutton pai', '1×paye'); is('beef paya', '1×paye'); is('pie', '1×paye');
is('coca', '1×cola'); is('coca cola', '1×cola'); is('chicken kadhai', '1×chicken_karahi'); is('kadai', '1×chicken_karahi');
is('2 roshni naan', '2×roghni_naan'); is('kadhi chawal', '1×kadhi_pakora 1×plain_rice');
check('"pay" is not a food (only the sound-alikes listed are swapped)', parseMeal('I pay 500').items.length === 0);
check('repeats dropped: "pai pai, pai, pai" → "pai"; "coca, coca" → "coca"', collapseRepeats('pai pai, pai, pai') === 'pai' && collapseRepeats('coca, coca') === 'coca');
check('sound-alike repeats count as one: "kadhai, kadai roshni, roshni"', collapseRepeats('kadhai, kadai roshni, roshni') === 'kadhai, roshni', collapseRepeats('kadhai, kadai roshni, roshni'));
check('a repeated dish phrase is dropped, different foods and numbers kept', collapseRepeats('chicken karahi chicken karahi naan') === 'chicken karahi naan' && collapseRepeats('do roti aur do roti') === 'do roti aur do roti' && collapseRepeats('2 2 roti') === '2 2 roti');
{ const t = collapseRepeats('butter chicken, naan, beef nihari, coca, coca, pai pai, pai, pai, kadhai, kadai roshni, roshni'), r = parseMeal(t);
  check('the screenshot sentence: 7 foods, nothing "didn\'t catch"', r.items.length === 7 && !r.unknown.length, said(t) + ' ?? ' + r.unknown); }
{ const t0 = Date.now(); for (let i = 0; i < 20; i++) parseMeal('a samosa chaat with two cream of mushroom soup'); check('a spoken meal is read in well under a quarter of a second', (Date.now() - t0) / 20 < 250, `${Math.round((Date.now() - t0) / 20)} ms`); }
// 23 Dec 2026 (audit item 6): a spoken weight is saved as that weight, never rounded to quarter servings.
for (const g of [40, 45, 120, 300]) { const r = parseMeal(`1 roti aur ${g}g chicken biryani`), b = r.items.find(i => /biryani/.test(i.ref.id)), ro = r.items.find(i => i.ref.id === 'roti');
  check(`"${g}g chicken biryani" is saved as ${g} g, and the roti stays 1`, b?.opts.grams === g && b.opts.servings === undefined && ro?.opts.servings === 1 && !r.unknown.length, JSON.stringify(b?.opts) + ' ?? ' + r.unknown); }
{ const r = parseMeal('1 kg chicken biryani'), b = r.items[0]; check('"1 kg" is 1000 g', b?.opts.grams === 1000, JSON.stringify(b?.opts)); }
{ const r = parseMeal('90000 g chicken biryani'); check('a weight no one eats in one sitting is left for the person to check', !r.items.length && r.unknown.length === 1, JSON.stringify(r)); }
{ const r = parseMeal('2 roti'); check('control: a count is still a count, with no grams', r.items[0]?.opts.servings === 2 && r.items[0].opts.grams === undefined, JSON.stringify(r.items[0]?.opts)); }
// 30 Dec 2026 (app walk, F4): the food said, not its nearest neighbour; an amount after the food; no sugar in a diet drink.
for (const [q, id, g] of [['500g chicken breast', 'chicken_breast_plain', 500], ['half kg grilled chicken breast', 'chicken_breast_plain', 500], ['diet coke', 'diet_cola'], ['coke zero', 'diet_cola'], ['coke', 'cola'], ['chicken breast curry', 'chicken_salan'], ['chicken tikka breast', 'chicken_tikka_chest'], ['chicken biryani 1 plate', 'chicken_biryani']]) {
  const it = parseMeal(q).items; check(`"${q}" is ${id}${g ? `, ${g} g` : ''}, and nothing else`, it.length === 1 && it[0].ref.id === id && (!g || it[0].opts.grams === g), JSON.stringify(it));
}
check('an amount said after the food is read as a meal', looksLikeMeal('chicken biryani 1 plate') && looksLikeMeal('daal half bowl') && !looksLikeMeal('chicken biryani') && !looksLikeMeal('coke zero'));
// 30 Dec 2026, independent check: "can" in a dish's name logged a second, sugary cola; "light" and "no sugar" were lost.
for (const [q, id, n] of [['diet coke 1 can', 'diet_cola', 1], ['diet coke 2 cans', 'diet_cola', 2], ['pepsi max 1 can', 'diet_cola', 1], ['coke 2 cans', 'cola', 2], ['coke no sugar', 'diet_cola', 1], ['no sugar coke', 'diet_cola', 1], ['sugar free pepsi', 'diet_cola', 1], ['coke light', 'diet_cola', 1], ['sprite no sugar', 'diet_cola', 1], ['chai no sugar', 'chai_no_sugar', 1]]) {
  const it = parseMeal(q).items; check(`"${q}" is ${n} ${id}, and nothing else`, it.length === 1 && it[0].ref.id === id && it[0].opts.servings === n, JSON.stringify(it));
}
{ const it = parseMeal('zinger and coke 1 can').items; check('"zinger and coke 1 can": the can belongs to the coke', it.map(i => i.ref.id).join() === 'zinger_burger,cola' && it[1].opts.servings === 1, JSON.stringify(it)); }
check('"can" alone is no food', parseMeal('can').items.length === 0);
check('a packaged food with a weight is searched, not read as a plate; a real plate is', !looksLikeMeal('protein bar 60 g') && looksLikeMeal('500g chicken breast') && looksLikeMeal('coke 2 cans'));
console.log(fails ? `\n${fails} FAILED` : '\nall meal-text checks passed');
process.exit(fails ? 1 : 0);
