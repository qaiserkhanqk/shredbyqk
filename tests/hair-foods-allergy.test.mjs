// QK, 1 Jan 2027: food allergies, entered once, used everywhere. The hair tips named eggs, fish, milk and tofu to everyone.
// Run: node tests/hair-foods-allergy.test.mjs
import fs from 'node:fs';
import * as H from '../js/hair.js';
import * as FO from '../js/beauty/focus.js';
import * as N from '../js/nutrition.js';
import * as SC from '../js/scalp.js';
import { foodWords, dishFits } from '../js/hair-foods.js';
let n = 0, bad = 0; const ok = (name, c, d = '') => { n++; if (!c) { bad++; console.log('FAIL', name, '|', JSON.stringify(d)); } };
const none = { allergyAt: 1, allergyState: 'none' }, has = (...a) => ({ allergyAt: 1, allergyState: 'known', restrict: { avoid: a, noTags: [] } });
const WORDS = { dairy: /milk(?! makers)|dahi|dairy/i, egg: /\begg|omelette/i, fish: /fish/i, soy: /tofu|soya/i, gluten: /cereal|oat/i, sesame: /hummus/i };
const text = (food, diet = 'mixed') => { const S = { food, profile: {} }, p = { diet, concerns: ['shedding'], scalp: 'normal', type: 'straight' }, name = foodWords(S, diet);
  return [...['gulf', null].flatMap(region => H.plan(p, { region, lowFood: true, name })), ...FO.focus('hair', { foodLow: true, name }).cards, ...FO.focus('hair', { foodLow: false, losing: true, name }).cards].filter(c => ['ironFood', 'vitD', 'eat', 'eatEnough'].includes(c.id)).map(c => c.text).concat(H.foods(p, id => !!N.DISH[id], dishFits(S)).map(f => f.name))
    .concat(SC.scalpPlan(null, p, { region: 'gulf', lowFood: true, hasDish: id => !!N.DISH[id], name, fits: dishFits(S) }).food.map(c => c.text)); }; // the scalp page too
for (const diet of ['mixed', 'veg', 'vegan']) {
  for (const [k, re] of Object.entries(WORDS)) { const t = text(has(k), diet).filter(x => re.test(x)); ok(`${diet}: ${k} allergy, never named`, !t.length, t); }
  for (const [label, food] of [['not answered', {}], ['not sure', { allergyAt: 1, allergyState: 'unknown' }], ['yes with no food', { allergyAt: 1, allergyState: 'known' }]]) { const t = text(food, diet).filter(x => Object.values(WORDS).some(re => re.test(x))); ok(`${diet}: ${label} is never "no allergies"`, !t.length, t); }
  for (const food of [{}, none, has('dairy', 'egg', 'fish', 'soy', 'gluten', 'nuts')]) { const t = text(food, diet).filter(x => /undefined|\(\)|: ,|  |\. \.|^ |(?:^|[.!?] )(?:help|have vitamin D)\b|^[a-z]|\. [a-z]/.test(x)); ok(`${diet}: sentences still read well`, !t.length, t); }
}
ok('no allergy: eggs, fish and milk are still named', WORDS.egg.test(text(none).join()) && WORDS.fish.test(text(none).join()) && WORDS.dairy.test(text(none).join()));
ok('vegetarian in the hair questions: no meat or fish', !/gosht|qeema|chicken|red meat|fish/i.test(text(none, 'veg').join()), text(none, 'veg'));
ok('vegan: no egg or dairy either', !/gosht|qeema|chicken|red meat|fish|\begg|dahi/i.test(text(none, 'vegan').join()), text(none, 'vegan'));
ok('the doctor line stays when no vitamin D food is left', text({}).some(t => /Ask your doctor whether to test/i.test(t)));
const ui = fs.readFileSync(new URL('../js/hair-ui.js', import.meta.url), 'utf8');
ok('the page passes the answer to all three', /H\.plan\([^\n]*name:/.test(ui) && /FO\.focus\('hair'[^\n]*name:/.test(ui) && /H\.foods\([^\n]*dishFits\(/.test(ui));
const su = fs.readFileSync(new URL('../js/scalp-ui.js', import.meta.url), 'utf8').split('\n').filter(l => /SC\.scalpPlan\(/.test(l));
ok('the scalp page passes the answer each time', su.length === 3 && su.every(l => /\.\.\.foodRules\(X\.S, prof\.diet\)/.test(l)), su.length);
console.log(bad ? `hair-foods-allergy: ${bad} of ${n} FAILED` : `hair-foods-allergy: all ${n} pass`); process.exit(bad ? 1 : 0);
