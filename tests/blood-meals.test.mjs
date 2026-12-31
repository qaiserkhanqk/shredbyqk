// An accepted blood-result food change has to reach the meals (31 Dec 2026, app walk): "Oily fish twice a week" was
// accepted, and no meal in the plan had fish, because the change only re-ordered dishes that were already chosen.
import { withBloodFoods, biasKey, acceptedLine, blank } from '../js/bloodsplan.js';
import { makePlan, DEFAULT_ANSWERS } from '../js/dietplan.js';
let bad = 0; const ok = (n, c, x) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, c ? '' : JSON.stringify(x) ?? ''); };
const T = { kcal: 2140, protein: 170, carbs: 221, fat: 64 }, fishy = { prefer: new Set(['salmon', 'fish', 'eggs']), less: new Set() }, none = { prefer: new Set(), less: new Set() };
const has = p => p.meals.some(m => m.options.some(o => o.items.some(i => ['fish', 'salmon'].includes(i.id))));
const plan = (a, b) => makePlan(withBloodFoods({ ...DEFAULT_ANSWERS, ...a }, b), T, 1);
ok('no blood change: the answers are untouched', (a => withBloodFoods(a, none) === a)({ ...DEFAULT_ANSWERS }));
ok('without the change there is no fish', !has(plan({}, none)));
ok('with it, a meal offers fish', has(plan({}, fishy)));
ok('the saved answers are not altered', (() => { const a = structuredClone({ ...DEFAULT_ANSWERS }), b = JSON.stringify(a); withBloodFoods(a, fishy); return JSON.stringify(a) === b; })());
ok('vegetarian: still no fish', !has(plan({ diet: 'veg' }, fishy)));
ok('fish allergy: still no fish', !has(plan({ avoid: ['fish'] }, fishy)));
ok('fish refused: still no fish', !has(plan({ refuse: ['fish', 'salmon'] }, fishy)));
ok('only fish is added, never more red meat', !withBloodFoods({ ...DEFAULT_ANSWERS }, { prefer: new Set(['qeema', 'beef']), less: new Set() }).likes.main.includes('qeema'));
ok('a food to have less of is not added', !withBloodFoods({ ...DEFAULT_ANSWERS }, { prefer: new Set(['fish']), less: new Set(['fish']) }).likes.main.includes('fish'));
ok('the key changes with the foods, and is empty with none', biasKey(none) === '' && biasKey(fishy) !== '' && biasKey(fishy) === biasKey({ prefer: new Set(['eggs', 'fish', 'salmon']), less: new Set() }));
const held = { ...blank(), urgentOpen: { ldl: 1 }, changes: { 'hdl:oilyFish': { key: 'hdl:oilyFish', rule: 'hdl', action: 'oilyFish', area: 'food' } } };
ok('waiting for a doctor: the message says so', /doctor/.test(acceptedLine(held, ['hdl:oilyFish'])) && !/^Added/.test(acceptedLine(held, ['hdl:oilyFish'])), acceptedLine(held, ['hdl:oilyFish']));
console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
