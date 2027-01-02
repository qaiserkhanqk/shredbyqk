// QK, 1 Jan 2027: "Yes, ask once". Nutrition asks about food allergies once; the short sign-up does not, so quick food ideas
// knew nothing until a meal plan was made. One list (S.food.restrict.avoid) is read by every idea, swap and plan.
import { readFileSync } from 'node:fs';
import { allergyDue, saveAllergy, allergyKnown, forgetAllergy, allergyHTML } from '../js/allergy-ask.js';
import { AVOID, refAllowed } from '../js/dietplan.js';
import { ALLERGENS } from '../js/signup-draft.js';
let n = 0, bad = 0; const ok = (name, c, d = '') => { n++; if (!c) { bad++; console.log('FAIL', name, '|', JSON.stringify(d)); } };
const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
ok('a new member is asked', allergyDue({}) && allergyDue({ restrict: { avoid: [] } }));
ok('not when sign-up asked', !allergyDue({ allergyAt: 1, allergyState: 'none' }));
ok('not when a list is already kept', !allergyDue({ restrict: { avoid: ['nuts'] } }));
ok('not when the meal plan asked', !allergyDue({ planAnswers: { avoid: [] } }));
for (const st of ['none', 'unknown']) { const f = {}; ok(`${st}: saved, never asked again`, saveAllergy(f, st, [], 5) && f.allergyState === st && f.allergyAt === 5 && !allergyDue(f), f); }
{ const f = { restrict: { avoid: [], noTags: ['beef'] } }; ok('yes with nothing ticked is not an answer', !saveAllergy(f, 'known', []) && allergyDue(f));
  ok('yes: kept in the one list, the rest untouched', saveAllergy(f, 'known', ['peanut', 'egg', 'bogus'], 5) && f.restrict.avoid.join() === 'peanut,egg' && f.restrict.noTags.join() === 'beef' && !allergyDue(f), f);
  const r = { diet: 'all', avoid: f.restrict.avoid, noTags: f.restrict.noTags }; ok('an egg dish is not offered afterwards', refAllowed({ t: 'dish', id: 'boiled_egg' }, { diet: 'all', avoid: [], noTags: [] }) !== refAllowed({ t: 'dish', id: 'boiled_egg' }, r) || !refAllowed({ t: 'dish', id: 'boiled_egg' }, r)); }
ok('the meal plan does not ask it again, unless they were not sure', allergyKnown({ allergyAt: 1, allergyState: 'known' }) && allergyKnown({ allergyAt: 1, allergyState: 'none' }) && !allergyKnown({ allergyAt: 1, allergyState: 'unknown' }) && !allergyKnown({}));
{ const f = { allergyAt: 1, allergyState: 'known', restrict: { avoid: ['nuts'] } }; f.restrict = { avoid: [], noTags: [] }; forgetAllergy(f); ok('after "Forget", it asks again', allergyDue(f), f); }
ok('the same foods as the meal plan\'s own question', ALLERGENS.every(([k]) => AVOID.some(a => a.id === k)));
const h0 = allergyHTML(null), h1 = allergyHTML(['nuts']);
ok('three answers first, foods only after Yes', /data-alg="none"/.test(h0) && /data-alg="known"/.test(h0) && /data-alg="unknown"/.test(h0) && !/data-algf/.test(h0) && (h1.match(/data-algf/g) || []).length === ALLERGENS.length);
ok('Save waits for a food', /data-algsave disabled/.test(allergyHTML([])) && !/data-algsave disabled/.test(h1));
ok('never promises a food is safe', !/\bsafe\b|allergy[- ]free/i.test(h0 + h1));
const food = read('js/food.js'), views = read('js/foodviews.js'), html = read('index.html');
ok('on Today, under the numbers', /'foodToday', 'foodAllergy'/.test(views) && html.indexOf('id="foodAllergy"') > html.indexOf('id="foodToday"'));
ok('ideas wait for the answer', /pn0 = [^\n]*!askAllergy/.test(food) && /extras = [^\n]*!askAllergyNow\(\)/.test(food));
ok('Forget also forgets the answer', /F\(\)\.restrict = \{ avoid: \[\], noTags: \[\] \}; forgetAllergy\(F\(\)\)/.test(food));
console.log(bad ? `allergy-ask: ${bad} of ${n} FAILED` : `allergy-ask: all ${n} pass`); process.exit(bad ? 1 : 0);
