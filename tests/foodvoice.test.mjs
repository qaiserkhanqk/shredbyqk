// Voice food recognition, measured (QK's phone test, 2026-12-10, item 11). About 150 foods from the app's own list
// and restaurant menus, each written the ways an iPhone recogniser writes them (tests/foodvoice-set.mjs), read through
// the same path as the mic (voiceFoodText → parseMeal). Misses must stay under 5%, and sentences with no food in them
// must never come back as a meal.
// Run: node tests/foodvoice.test.mjs        (add --list to print every miss)
import { buildSet, foods, NOT_FOOD } from './foodvoice-set.mjs';
import { voiceFoodText, voiceFoodInfo } from '../js/voicefood.js';
import { parseMeal } from '../js/foodtext.js';
import { DISH } from '../js/nutrition.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
const read = t => parseMeal(voiceFoodText(t));
// A hit: the dish wanted is among what came back (or a dish of the same name: two ids for one food are the same food).
const hit = (r, want) => r.items.some(i => i.ref?.id === want || DISH[i.ref?.id]?.name === DISH[want]?.name);

// Only foods typing already finds: this measures the voice path, not the food list.
const typed = new Set(foods().filter(f => hit(parseMeal(f.name), f.want)).map(f => f.name));
const all = buildSet().filter(c => typed.has(c.name));
const by = {}, misses = [];
for (const c of all) {
  const ok = hit(read(c.said), c.want);
  (by[c.lang] ||= { n: 0, miss: 0 }).n++;
  if (!ok) { by[c.lang].miss++; misses.push(c); }
}
const rate = (m, n) => `${(100 * m / n).toFixed(1)}% (${m}/${n})`;
console.log(`foods: ${typed.size} (of ${foods().length}); spoken forms: ${all.length}`);
for (const [lang, s] of Object.entries(by)) console.log(`  ${lang.padEnd(6)} miss ${rate(s.miss, s.n)}`);
console.log(`  all    miss ${rate(misses.length, all.length)}`);
if (process.argv.includes('--list')) for (const c of misses) console.log(`  MISS ${c.lang} "${c.said}" → want ${c.want}; got ${read(c.said).items.map(i => i.ref.id).join(',') || '-'} (text "${voiceFoodText(c.said)}")`);

check('about 150 foods in the set', typed.size >= 140, typed.size);
check('spoken foods missed: under 5% overall', misses.length / all.length < 0.05, rate(misses.length, all.length));
for (const [lang, s] of Object.entries(by)) check(`spoken foods missed: under 8% in ${lang}`, s.miss / s.n < 0.08, rate(s.miss, s.n));

// No false matches: everyday sentences are not meals.
const wrong = NOT_FOOD.filter(s => read(s).items.length);
check(`no food read from ${NOT_FOOD.length} sentences with no food in them`, !wrong.length, wrong.map(s => `"${s}" → ${read(s).items.map(i => i.ref.id)}`).join(' | '));

// The exact name wins over a near one: a food said right is never respelt into another.
for (const [said, want] of [['nan khatai', 'nankhatai'], ['chicken tikka', 'chicken_tikka'], ['chicken boti', 'chicken_boti'], ['daal chawal', 'daal_masoor'], ['aloo paratha', 'aloo_paratha'], ['shami kebab', 'shami_kebab']])
  check(`said right, read right: "${said}"`, hit(read(said), want), read(said).items.map(i => i.ref.id).join(','));

// Confidence (for a smarter fallback): a wrong reading should come back unsure, a right one mostly sure.
{ let wrongSure = 0, rightUnsure = 0, right = 0;
  for (const c of all) { const i = voiceFoodInfo(c.said), ok = hit(parseMeal(i.text), c.want);
    if (ok) { right++; if (!i.sure) rightUnsure++; } else if (i.sure && parseMeal(i.text).items.length) wrongSure++; }
  console.log(`  confident but wrong: ${rate(wrongSure, all.length)}; right but unsure: ${rate(rightUnsure, right)}`);
  check('confident but wrong: under 1%', wrongSure / all.length < 0.01, rate(wrongSure, all.length));
  check('right but marked unsure: under 6% (each one costs a fallback call)', rightUnsure / right < 0.06, rate(rightUnsure, right));
  const h = voiceFoodInfo('دو ہلیم'); // haleem or halloumi ("hellim"), nearly the same score
  check('a near-tie is unsure and names the other reading', !h.sure && h.text === 'do haleem' && h.alt === 'do hellim', JSON.stringify(h));
  check('a food said plainly is sure', voiceFoodInfo('2 roti aur daal').sure);
}

if (fails) { console.log(`\n${fails} FAILED`); process.exit(1); }
console.log('\nALL PASS');
