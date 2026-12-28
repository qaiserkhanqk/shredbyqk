/**
 * Acceptance journey 06 (docs/founder/2026-12-23/acceptance-journeys.md): oil and sugar corrected by voice in a shared
 * dinner. One synthetic person, the real modules, no browser.
 *
 *   NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai   node tests/journey-06-oil-sugar-shared.test.mjs
 *   NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Karachi node tests/journey-06-oil-sugar-shared.test.mjs
 *
 * Given   a client who logged a shared dinner by voice: "hum 4 the, chicken karahi aur 2 roti", then "2 cups chai".
 * When    she corrects the oil ("karahi mein tel kam tha") and the sugar ("chai mein 1 chammach cheeni thi").
 * Then    each dish is changed once, in place. No second entry. The day's total is the sum of the log, so Nutrition,
 *         the assistant and the daily plan (which all read the log) show the same corrected dish.
 * Refuse  a quantity that could mean two things is not guessed: sugar for two cups asks "in each cup or in total?",
 *         oil by the spoon in a shared pot asks "whole pot or your share?". Nothing changes until she answers.
 *
 * Nutrition values are never compared with invented numbers: the module is compared with itself.
 */
import { readFileSync } from 'node:fs';
import { parseMeal } from '../js/foodtext.js';
import * as N from '../js/nutrition.js';
import { sharedCount, stripShared, splitShared } from '../js/foodquick.js';
import { sugarSaid, answerSugar, TSP_SUGAR_G } from '../js/foodsugar.js';
import { readCorrection, findEntries, correctedOpts } from '../js/foodfix.js';

let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (got === undefined ? '' : '  ' + JSON.stringify(got))); } };
const kcal = (ref, opts) => N.estimate(ref, { style: 'home', ...opts }).kcal;
const total = log => Math.round(log.reduce((a, e) => a + e.kcal, 0) * 100) / 100;
// The log row the app saves (js/food.js entryFrom keeps ref, opts and the estimate): the same shape, built from the same estimator.
let nextId = 1;
const entry = (it, meal) => ({ id: 'e' + nextId++, ref: it.ref, opts: { style: 'home', ...it.opts }, name: it.name, meal, kcal: kcal(it.ref, it.opts) });
const apply = (e, opts) => Object.assign(e, { opts: { ...opts }, kcal: kcal(e.ref, opts) });

// ------------------------------------------------------------------ Given: the shared dinner, logged by voice
const said = 'hum 4 the, chicken karahi aur 2 roti';
const people = sharedCount(said);
const dinner = splitShared(parseMeal(stripShared(said)).items.map(it => ({ ...it, opts: { servings: 1, ...it.opts } })), people);
ok('four people shared it', people === 4, people);
ok('"hum 4 the" is not read as a food', dinner.length === 2 && dinner.every(i => ['chicken_karahi', 'roti'].includes(i.ref.id)), dinner.map(i => i.ref.id));
const karahiIt = dinner.find(i => i.ref.id === 'chicken_karahi'), rotiIt = dinner.find(i => i.ref.id === 'roti');
ok('the pot is divided by four and the rotis stay hers', karahiIt.opts.sharedBy === 4 && rotiIt.opts.servings === 2 && !rotiIt.opts.sharedBy, { karahi: karahiIt.opts, roti: rotiIt.opts });
const log = dinner.map(i => entry(i, 'Dinner'));
const chaiPlain = parseMeal('2 cups chai');
ok('two cups of chai, nothing to ask', chaiPlain.items.length === 1 && chaiPlain.items[0].opts.servings === 2 && !(chaiPlain.ask || []).length && !chaiPlain.unknown.length, chaiPlain);
log.push(entry(chaiPlain.items[0], 'Dinner'));
const before = { n: log.length, total: total(log), ids: log.map(e => e.id).join() };
const karahi = log.find(e => e.ref.id === 'chicken_karahi'), chai = log.find(e => e.ref.id === 'chai'), roti = log.find(e => e.ref.id === 'roti');
const was = { karahi: karahi.kcal, chai: chai.kcal, roti: roti.kcal };

// ------------------------------------------------------------------ When 1: the oil is corrected by voice
for (const words of ['karahi mein tel kam tha', 'the karahi had less oil', 'less oil in the chicken karahi']) {
  const c = readCorrection(words);
  ok(`"${words}" is read as an oil correction, not a meal`, c?.kind === 'oil' && c.level === 'less', c);
  const hits = c ? findEntries(log, c) : [];
  ok(`"${words}" finds the one karahi in the log`, hits.length === 1 && hits[0].id === karahi.id, hits.map(e => e.id));
}
const oilFix = readCorrection('karahi mein tel kam tha');
const oilRes = correctedOpts(karahi, oilFix);
ok('less oil is settled without a question', !!oilRes.opts && !oilRes.ask, oilRes);
ok('the correction keeps her share of the pot', oilRes.opts.sharedBy === 4 && oilRes.opts.servings === karahi.opts.servings, oilRes.opts);
apply(karahi, oilRes.opts);
ok('the karahi now counts less than before', karahi.kcal < was.karahi, { was: was.karahi, now: karahi.kcal });
ok('the same correction said twice changes nothing more', (() => { const again = correctedOpts(karahi, oilFix); return kcal(karahi.ref, again.opts) === karahi.kcal; })());
ok('still three entries, the same three', log.length === before.n && log.map(e => e.id).join() === before.ids);
ok('the rotis and the chai did not move', roti.kcal === was.roti && chai.kcal === was.chai);

// Refusal: oil by the spoon in a shared pot could be the pot's or hers. It is asked, not guessed.
const spoon = readCorrection('karahi mein sirf 2 chammach tel tha');
ok('oil by the spoon is read with its amount', spoon?.kind === 'oil' && spoon.grams > 0, spoon);
const spoonRes = correctedOpts(karahi, spoon);
ok('shared pot + spoons of oil: a question, no change', !!spoonRes.ask && !spoonRes.opts && /pot/i.test(spoonRes.ask.question) && /share/i.test(spoonRes.ask.question), spoonRes);
const pot = correctedOpts(karahi, spoon, 'pot'), mine = correctedOpts(karahi, spoon, 'mine');
ok('"whole pot" gives her a quarter of the oil said', Math.abs(pot.opts.fatTotal - spoon.grams / 4) < 1e-9, pot.opts);
ok('"my share" gives her all the oil said', mine.opts.fatTotal === spoon.grams, mine.opts);
ok('the two answers give different totals', kcal(karahi.ref, pot.opts) < kcal(karahi.ref, mine.opts));
ok('a dish cooked without oil cannot have its oil corrected', (() => { const r = correctedOpts(roti, oilFix); return !!r.refuse && !r.opts; })(), correctedOpts(roti, oilFix));

// ------------------------------------------------------------------ When 2: the sugar is corrected by voice
const sugarFix = readCorrection('chai mein 1 chammach cheeni thi');
ok('"chai mein 1 chammach cheeni thi" is a sugar correction', sugarFix?.kind === 'sugar' && sugarFix.n === 1, sugarFix);
ok('it finds the one chai in the log', findEntries(log, sugarFix).map(e => e.id).join() === chai.id);
const sugarRes = correctedOpts(chai, sugarFix);
ok('two cups + one spoon: asked "each cup or in total", nothing changed', !!sugarRes.ask && !sugarRes.opts && /each cup/i.test(sugarRes.ask.question) && /in total/i.test(sugarRes.ask.question), sugarRes);
ok('the chai is untouched while the question is open', chai.kcal === was.chai);
const each = correctedOpts(chai, sugarFix, 'each'), tot = correctedOpts(chai, sugarFix, 'total');
ok('"each cup" is two spoons in all', Math.abs(each.opts.sugarTotal - 2 * TSP_SUGAR_G) < 1e-9, each.opts);
ok('"in total" is one spoon in all', Math.abs(tot.opts.sugarTotal - TSP_SUGAR_G) < 1e-9, tot.opts);
ok('the two answers give different totals', kcal(chai.ref, each.opts) > kcal(chai.ref, tot.opts));
apply(chai, each.opts);
ok('one spoon a cup is less than the recipe\'s own sugar, so the chai counts less', chai.kcal < was.chai, { was: was.chai, now: chai.kcal });
ok('said in the sentence, it is not asked again', (() => { const c = readCorrection('chai mein har cup mein 1 chammach cheeni thi'); const r = correctedOpts(chai, c); return !!r.opts && !r.ask && Math.abs(r.opts.sugarTotal - 2 * TSP_SUGAR_G) < 1e-9; })());
ok('"no sugar in the chai" needs no question', (() => { const c = readCorrection('there was no sugar in the chai'); const r = c && correctedOpts(chai, c); return c?.kind === 'sugar' && r?.opts?.sugarTotal === 0; })(), readCorrection('there was no sugar in the chai'));

// ------------------------------------------------------------------ Then: one dish, updated once, one total
ok('three entries, the same ids, no duplicate dish', log.length === 3 && log.map(e => e.id).join() === before.ids && new Set(log.map(e => e.ref.id)).size === 3);
ok('the day total moved by exactly the two corrections', Math.abs(total(log) - (before.total - (was.karahi - karahi.kcal) - (was.chai - chai.kcal))) < 0.01, { before: before.total, now: total(log) });
ok('each saved figure is the estimator\'s figure for the saved options', log.every(e => e.kcal === kcal(e.ref, e.opts)));
// Nutrition, the assistant and the daily plan read the saved entry, not a copy of the words: checked in the source.
const src = f => readFileSync(new URL('../js/' + f, import.meta.url), 'utf8');
ok('the correction is applied to the saved entry by the same builder the editor uses', /FX\.correctedOpts/.test(src('food.js')) && /Object\.assign\(e, entryFrom\(e\.ref/.test(src('food.js')));

// ------------------------------------------------------------------ Logging: the same rule at the moment of saying it
const one = parseMeal('2 cups chai with 1 teaspoon sugar'), three = parseMeal('2 cups chai with 3 teaspoons sugar');
ok('both sentences keep two cups', one.items[0]?.opts.servings === 2 && three.items[0]?.opts.servings === 2);
ok('both sentences ask about the sugar and neither guesses', [one, three].every(r => r.ask?.length === 1 && r.ask[0].kind === 'sugar' && r.items[0].opts.sugarTotal === undefined), { one: one.ask, three: three.ask });
ok('the spoon word does not leak out as "didn\'t catch"', [one, three].every(r => !r.unknown.some(u => /spoon/i.test(u))), { one: one.unknown, three: three.unknown });
ok('answered, one and three spoons differ', (() => { const a = answerSugar(one.items[0].opts, one.ask[0], 'each'), b = answerSugar(three.items[0].opts, three.ask[0], 'each'); return kcal(one.items[0].ref, a) < kcal(three.items[0].ref, b); })());
const single = parseMeal('chai with 2 teaspoons sugar');
ok('one cup: nothing to ask, the sugar said is used', !(single.ask || []).length && Math.abs(single.items[0].opts.sugarTotal - 2 * TSP_SUGAR_G) < 1e-9, single);
ok('"per cup" in the sentence settles it', (() => { const r = parseMeal('2 cups chai with 1 teaspoon sugar in each cup'); return !(r.ask || []).length && Math.abs(r.items[0].opts.sugarTotal - 2 * TSP_SUGAR_G) < 1e-9; })(), parseMeal('2 cups chai with 1 teaspoon sugar in each cup'));
ok('"in total" in the sentence settles it', (() => { const r = parseMeal('2 cups chai, 1 teaspoon sugar in total'); return !(r.ask || []).length && Math.abs(r.items[0].opts.sugarTotal - TSP_SUGAR_G) < 1e-9; })(), parseMeal('2 cups chai, 1 teaspoon sugar in total'));
ok('Roman Urdu: "do cup chai, ek chammach cheeni" asks too', (() => { const r = parseMeal('do cup chai, ek chammach cheeni'); return r.items[0]?.ref.id === 'chai' && r.items[0].opts.servings === 2 && r.ask?.length === 1; })(), parseMeal('do cup chai, ek chammach cheeni'));
ok('"without sugar" is still the no-sugar chai, with nothing asked', (() => { const r = parseMeal('2 cups chai without sugar'); return r.items[0]?.ref.id === 'chai_no_sugar' && !(r.ask || []).length; })());
ok('a sentence with no sugar amount is read as before', JSON.stringify(sugarSaid('do roti aur chicken karahi').said) === '[]' && parseMeal('do roti aur chicken karahi').items.length === 2);

// ------------------------------------------------------------------ Forbidden side effects
ok('a new meal is not mistaken for a correction', ['do roti aur chicken karahi', '2 cups chai', 'omelette, 1 teaspoon oil mein', 'hum 4 the, karahi aur 2 roti'].every(t => readCorrection(t) === null), ['do roti aur chicken karahi', '2 cups chai', 'omelette, 1 teaspoon oil mein'].map(readCorrection));
ok('a correction for a dish that is not in the log finds nothing (so nothing is changed)', findEntries(log, readCorrection('the biryani had less oil')).length === 0);
ok('two of the same dish: both are offered, neither is picked for her', (() => { const two = [...log, { ...karahi, id: 'e99' }]; return findEntries(two, oilFix).length === 2; })());
ok('no nutrient is shown as 0 when sugar is unknown: the open question leaves the recipe figure', kcal(one.items[0].ref, one.items[0].opts) === kcal(chaiPlain.items[0].ref, chaiPlain.items[0].opts));

console.log(`journey-06: ${pass} passed, ${fail} failed (${Intl.DateTimeFormat().resolvedOptions().timeZone})`);
process.exit(fail ? 1 : 0);
