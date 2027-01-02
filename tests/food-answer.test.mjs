// Muhammad's written answers follow the food allergy answer (QK, 1 Jan 2027). "Not sure" and no answer are never "no allergies".
import { readFileSync } from 'node:fs'; import { KNOWLEDGE, answerText } from '../js/knowledge.js'; import { KB } from '../js/muhammad-knowledge.js'; import { fitFoods, kindsIn } from '../js/food-answer.js'; import { saveAllergy } from '../js/allergy-ask.js'; import { offlineReply } from '../js/chatbot.js';
let n = 0, fail = 0; const ok = (t, c, got = '') => { n++; if (!c) { fail++; console.log('FAIL', t, '=>', String(got).slice(0, 260)); } };
const member = (state, items, profile = {}) => { const S = { profile, food: {} }; if (state) saveAllergy(S.food, state, items); return S; };
const open = member(), unsure = member('unknown'), none = member('none'), egg = member('known', ['egg']), fish = member('known', ['fish']), all = member('known', ['dairy', 'gluten', 'nuts', 'peanut', 'egg', 'fish', 'shellfish', 'sesame', 'soy']);
const K = id => KNOWLEDGE.find(e => e.id === id), rows = [...KNOWLEDGE.flatMap(e => [[e.id, e.a, 'en'], [e.id, e.roman, 'roman'], [e.id, e.more, 'en']]), ...KB.flatMap(e => [[e.id, e.en, 'en'], [e.id, e.roman, 'roman']])].filter(r => r[1]);
// Answers that may still name a common allergen: nothing is offered in them. A new one has to be put here on purpose.
const NAMED = new Set(['nutrition:photo-estimates', 'nutrition:chai-counts-as-water', 'nutrition:pregnancy-foods', 'nutrition:gout-foods', 'nutrition:hand-portions', 'ramadan:doctor-first', 'bloods:low-b12', 'pregnancy:breastfeeding-no-cut', 'pregnancy:breastfeeding-food', 'pregnancy:calorie-cut', 'pregnancy:fasting', 'pregnancy:food-safety', 'skin:retinol-pregnancy', 'skin:dairy-acne', 'skin.routine', 'skin.water', 'food.log', 'food.dietplan', 'voice.how', 'voice.fix', 'pk.oil']);
const SAID = /^(?:You've told the app you leave out|Aap ne app ko bataya hai ke aap) [\w ]+/; // names the food only to say it is left out
const COMMON = ['egg', 'fish', 'shellfish', 'dairy', 'nuts', 'peanut', 'gluten', 'soy', 'sesame'];
for (const [id, t, lang] of rows) {
  for (const [who, S] of [['not answered', open], ['not sure', unsure], ['allergic to all', all]]) { const r = fitFoods(t, S, { entry: id, lang }); ok(`${id} (${lang}), ${who}: no common allergen offered`, NAMED.has(id) || SAID.test(r) || !kindsIn(r).some(k => COMMON.includes(k)), r); ok(`${id} (${lang}), ${who}: reads as a whole answer`, r === t || r.length > 20 && /[.!?”")]$/.test(r.trim()) && !/\u0000|,\s*[.,]|\b(?:and|or|aur|ya)\s*[.,]|:\s*\./.test(r), r); }
  for (const [S, k] of [[egg, 'egg'], [fish, 'fish']]) { const r = fitFoods(t, S, { entry: id, lang }); ok(`${id} (${lang}): no ${k}`, NAMED.has(id) || SAID.test(r) || !kindsIn(r).includes(k), r); }
  ok(`${id} (${lang}): "None" changes nothing`, fitFoods(t, none, { entry: id, lang }) === t, fitFoods(t, none, { entry: id, lang }));
  if (!kindsIn(t).length) ok(`${id} (${lang}): no food named, never changed`, fitFoods(t, open, { entry: id, lang }) === t);
}
ok('eggs leave the list, the rest stays', fitFoods(K('nutrition:after-workout').a, egg, { entry: 'nutrition:after-workout' }).includes('such as chicken, daal or yoghurt, with rice, roti or fruit'), fitFoods(K('nutrition:after-workout').a, egg, { entry: 'nutrition:after-workout' }));
ok('a fish question with a fish allergy', /leave out fish/.test(fitFoods(K('nutrition:fish-per-week').a, fish, { entry: 'nutrition:fish-per-week' })));
ok('a fish question, not answered yet: asks first', /^Any food allergies\?/.test(fitFoods(K('nutrition:fish-per-week').a, open, { entry: 'nutrition:fish-per-week' })));
ok('a fish question, not sure: asks first', /^Any food allergies\?/.test(fitFoods(K('nutrition:fish-per-week').a, unsure, { entry: 'nutrition:fish-per-week' })));
ok('the doctor line stays when the foods go', /Show a low result to your doctor/.test(fitFoods(K('bloods:low-vitamin-d').a, all, { entry: 'bloods:low-vitamin-d' })));
ok('a changing mole ("til") is never an allergy question', fitFoods(K('skin:mole-changing').roman, open, { entry: 'skin:mole-changing', lang: 'roman' }) === K('skin:mole-changing').roman);
ok('food safety in pregnancy stays whole', fitFoods(K('pregnancy:food-safety').a, all, { entry: 'pregnancy:food-safety' }) === K('pregnancy:food-safety').a);
for (const e of KNOWLEDGE.filter(e => e.src)) ok(`${e.id}: the source line stays`, !/^Any food allerg|leave out/.test(fitFoods(answerText(e), all, { entry: e.id })) ? fitFoods(answerText(e), all, { entry: e.id }).includes('Source: ') === answerText(e).includes('Source: ') : true, fitFoods(answerText(e), all, { entry: e.id }));
{ const S = member('none', [], {}); S.food.planAnswers = { diet: 'vegan', avoid: [] }; const r = fitFoods(K('hair:crash-diet-protein').a, S, { entry: 'hair:crash-diet-protein' }); ok('a vegan is not offered meat, eggs, fish or dairy', !/egg|chicken|fish|yoghurt/i.test(r) && /daal/.test(r), r); }
ok('no member data: unchanged', fitFoods('Eat eggs.', null) === 'Eat eggs.'); ok('odd input', fitFoods(null, open) === '' && fitFoods('', open) === '');
// the chat screen uses it for both kinds of written answer, and never on a safety reply
const ui = readFileSync(new URL('../js/chatui.js', import.meta.url), 'utf8');
ok('the chat screen uses it', /forMember\(offlineReply\(/.test(ui) && /forMember\(k, text\)/.test(ui) && /!r\.safety/.test(ui)); ok('works offline', readFileSync(new URL('../sw.js', import.meta.url), 'utf8').includes("'js/food-answer.js'"));
for (const q of ['how often should I eat fish', 'what should i eat after a workout', 'vitamin d is low what should i eat']) { const r = offlineReply(q, { age: 30 }); ok(`"${q}" carries its entry`, !!r.entry, JSON.stringify(r).slice(0, 200)); }
console.log(fail ? `food-answer: ${fail} of ${n} FAILED` : `food-answer: all ${n} pass`); process.exit(fail ? 1 : 0);
