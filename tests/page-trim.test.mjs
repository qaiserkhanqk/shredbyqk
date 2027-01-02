// 1 Jan 2027 (main chat, under QK's "take the best possible decisions"): shorter Nutrition and Cycle settings. What may leave
// the front of a page, and what may not. The pages themselves are checked by nutrition-simple-ui, foodviews-ui and cycle-simple-ui.
import { readFileSync } from 'node:fs';
import { VIEWS } from '../js/foodviews.js';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'); let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; if (!c) console.log('FAIL', n); };
const today = VIEWS[0].q, fv = read('js/foodviews.js'), food = read('js/food.js');
ok('numbers, allergies, diet plan, supplements, tips, then one row', today.join() === 'foodCal,foodToday,foodAllergy,foodOut,foodLogPage,suppToday,foodTips,foodExtra');
ok('the row holds water, quick protein and the tags', fv.includes("EXTRA = ['foodDaily', 'foodIdeas', 'foodTags']"));
ok('the health and care card is in no fold, so it always shows', !VIEWS.some(v => v.q.includes('foodCare')) && !/EXTRA = [^\n]*foodCare/.test(fv));
ok('a fluid limit keeps the water card on the page', /if \(limit && !out\) \{ daily\.dataset\.fv = 'today'; row\.before\(daily\)/.test(fv) && /limit: !!wPlan\.limit/.test(food));
ok('the water tip opens the row', /openTo\(w\)/.test(read('js/food-build2-ui.js')));
ok('suggested supplements are in view, never behind a tap (QK)', /supp-sug-h">\$\{tr\('Suggested for you'\)\}<\/span>\$\{items\.map\(/.test(read('js/supptoday-ui.js')) && /i\.caution/.test(read('js/supptoday-ui.js')));
const cy = read('js/cycle/ui.js');
ok('Delete all cycle data is a plain button, and still asks first', /class="ghost" type="button" data-act="deleteAll"/.test(cy) && !/class="stop"[^>]*deleteAll/.test(cy) && /cyDelAsk/.test(cy));
const { mustStay, flagText } = await import('../js/cycle/settings-text.js'), { CATEGORIES } = await import('../js/cycle/model.js'), { FLAG_DEFS } = await import('../js/cycle/flags.js');
ok('an explanation goes', mustStay(CATEGORIES.pain.why) === '' && flagText(FLAG_DEFS.phaseEducation) === '');
// Written out here on purpose, so loosening the rule in settings-text.js is caught.
const SAFE = /urgent medical help|medical help now|maternity unit|not contraception|not for contraception|Never a diagnosis|Not medical advice|awaiting clinician review|inferred from sensors|stay on this phone|Nothing is saved|never changes by itself|does not change by cycle phase|Checked with synthetic/;
const lines = [...Object.values(CATEGORIES).map(c => [c.why, mustStay(c.why)]), ...Object.values(FLAG_DEFS).map(d => [d.desc, flagText(d)])];
ok('every safety, privacy and contraception sentence stays word for word', lines.every(([was, now]) => was.split(/(?<=[.!?])\s+/).every(s => !SAFE.test(s) || now.includes(s))) && lines.filter(([was]) => SAFE.test(was)).length >= 12);
ok('a research switch keeps all its text', Object.values(FLAG_DEFS).filter(d => /\((research|experimental)\)/.test(d.label)).every(d => flagText(d) === d.desc));
const set = cy.slice(cy.indexOf('function settingsHTML'), cy.indexOf('let symPick'));
for (const s of ['Warnings always stay. Turn this off to add a pregnancy.', "Turning a category off stops collecting it. You'll be asked whether to delete what you logged.", 'No estimates. Made only when you ask; nothing is sent.', "Deleting removes your records and destroys the encryption key on this device. It can't reach files you exported or device backups made earlier (they hold encrypted data, but may also hold the key).", 'Not contraception.', 'They are unvalidated and run only on this phone, on your own logs.']) ok(`kept: ${s.slice(0, 50)}`, set.includes(s));
ok('"+ Add supplement" sits in the heading, in full words, and "Anything else?" is with the quick protein', /class="linkbtn supp-add" data-suppadd>\+ \$\{A\.tr\('Add supplement'\)\}/.test(read('js/supptoday-ui.js')) && /SDAY\.addBtn\(\)/.test(food) && /ideas\.insertAdjacentHTML\('beforeend', after\)/.test(food));
console.log(`page-trim: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
