// Brief 01 section 2D (25 Dec 2026): a recipe total is only final when every value that decides it is known.
// Arithmetic fixture from the brief: a 1,600 kcal base split into four servings; missing oil facts prevent a final
// total; adding a fixture oil value of 353.6 kcal gives 488.4 kcal a serving ((1,600 + 353.6) / 4, worked by hand below).
//   B01_ROOT=/path/to/another/checkout node tests/brief01-recipe-missing.test.mjs   (shows it failing on the old code)
const ROOT = process.env.B01_ROOT ? process.env.B01_ROOT.replace(/\/$/, '') : new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const P = await import(`${ROOT}/js/foodplus.js`);
let fails = 0; const ok = (name, cond, got) => { if (!cond) { fails++; console.log('FAIL', name, got === undefined ? '' : '→ ' + JSON.stringify(got).slice(0, 260)); } };
const final = p => !!p && !p.error && !p.draft && p.per100 && Number.isFinite(p.per100.kcal);
const base = { name: 'Base pot', kcal: 1600, protein: 120, carbs: 150, fat: 40, fibre: 10 };
const HAND = 488.4; // (1600 + 353.6) / 4 = 1953.6 / 4 = 488.4, by hand, not from the code

// --- the brief's fixture
{ const p = P.recipeProduct({ name: 'Karahi pot', servings: 4, items: [base, { name: 'Cooking oil', role: 'oil', kcal: null, protein: null, carbs: null, fat: null }] });
  ok('oil amount unknown: no final total', !final(p), p);
  ok('oil amount unknown: kept as a draft with the oil reason', p.draft === true && p.reasons?.some(r => r.code === 'oil') && typeof p.reason === 'string', p);
  ok('oil amount unknown: no per-plate number at all', p.per100 == null, p.per100); }
{ const p = P.recipeProduct({ name: 'Karahi pot', servings: 4, oil: 'unknown', items: [base] });
  ok('cook says oil was used but not how much: draft, reason oil', p.draft === true && p.reasons?.[0]?.code === 'oil', p); }
{ const p = P.recipeProduct({ name: 'Karahi pot', servings: 4, oil: 'listed', items: [base, { name: 'Cooking oil', role: 'oil', kcal: 353.6, protein: 0, carbs: 0, fat: 39.3, fibre: 0 }] });
  ok('oil 353.6 kcal added: final', final(p), p);
  ok(`oil 353.6 kcal added: ${HAND} kcal a serving`, p.per100?.kcal === HAND, p.per100);
  ok('four servings kept', p.servings === 4); }
{ const p = P.recipeProduct({ name: 'Boiled pot', servings: 4, oil: 'none', items: [base] });
  ok('cook says no oil: final at 400 kcal a serving (1600 / 4)', final(p) && p.per100.kcal === 400, p); }

// --- a verified zero is not a missing value
{ const p = P.recipeProduct({ servings: 2, items: [base, { name: 'Water', kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 }] });
  ok('water at a real 0 kcal: final, 800 a serving', final(p) && p.per100.kcal === 800, p); }
for (const [label, v] of [['null', null], ['undefined', undefined], ['blank', ''], ['NaN', NaN], ['text', 'n/a']]) {
  const p = P.recipeProduct({ servings: 2, items: [base, { name: 'Mystery masala', kcal: v, protein: 1, carbs: 1, fat: 1 }] });
  ok(`ingredient calories ${label}: draft, never counted as 0`, p.draft === true && p.reasons?.some(r => r.code === 'nutrient') && p.per100 == null, p);
}
{ const p = P.recipeProduct({ servings: 2, items: [base, { name: 'Paneer', kcal: 300, protein: null, carbs: 4, fat: 22 }] });
  ok('ingredient protein missing: draft', p.draft === true && p.reasons?.some(r => r.code === 'nutrient'), p); }
{ const p = P.recipeProduct({ servings: 2, items: [base, { name: 'Chicken', ref: { t: 'ing', id: 'chicken' }, opts: { grams: null }, kcal: 0, protein: 0, carbs: 0, fat: 0 }] });
  ok('ingredient amount missing: draft with the amount reason (its 0 kcal is not believed)', p.draft === true && p.reasons?.some(r => r.code === 'amount'), p); }

// --- yield: a pot is never silently one plate
for (const [label, v] of [['left out', undefined], ['null', null], ['blank', ''], ['zero', 0], ['text', 'some']]) {
  const p = P.recipeProduct({ name: 'Pot', items: [base], ...(label === 'left out' ? {} : { servings: v }) });
  ok(`plates ${label}: draft with the yield reason, not "one plate"`, p.draft === true && p.reasons?.some(r => r.code === 'yield') && p.per100 == null, p);
}
{ const p = P.recipeProduct({ name: 'My shake', items: [base], singleServing: true });
  ok('single serving said explicitly: final, one plate', final(p) && p.servings === 1 && p.per100.kcal === 1600 && p.singleServing === true, p); }
{ const p = P.recipeProduct({ name: 'My shake', items: [base], servings: 1 });
  ok('1 typed as the plate count: final, one plate', final(p) && p.servings === 1 && p.per100.kcal === 1600, p); }

// --- existing behaviour kept
{ const rec = P.recipeProduct({ name: 'Ammi\'s pulao', servings: 6, items: [{ kcal: 1800, protein: 120, carbs: 200, fat: 50 }, { kcal: 600, protein: 0, carbs: 0, fat: 66 }] });
  ok('complete recipe unchanged: 400 kcal and 20 g protein a plate', final(rec) && rec.per100.kcal === 400 && rec.per100.protein === 20 && rec.servings === 6, rec.per100);
  ok('fibre not given: recipe still final, and it says the fibre figure is not complete', Array.isArray(rec.unknown) && rec.unknown.includes('fibre'), rec.unknown); }
ok('no ingredients: still an error', !!P.recipeProduct({ items: [] }).error);
{ const d = P.recipeProduct({ name: 'Draft', items: [base] });
  ok('a draft keeps its ingredients so nothing typed is lost', d.items?.length === 1 && d.items[0].kcal === 1600 && d.parts?.length === 1, d); }
if (P.recipeGaps) ok('recipeGaps: complete recipe has none', P.recipeGaps({ items: [base], servings: 4, oil: 'none' }).length === 0);
else ok('recipeGaps() exists', false);

// --- the caller: the Food sheet never assumes a plate count or drops an unknown ingredient
const fs = await import('node:fs'); const ui = fs.readFileSync(`${ROOT}/js/foodplus-ui.js`, 'utf8');
ok('UI: a new recipe does not start with a made-up plate count', !/servings: 4, items: \[\]/.test(ui));
ok('UI: no "Math.max(1, +r.servings || 1)" fallback to one plate', !/Math\.max\(1, \+(?:st\.)?r\.servings \|\| 1\)/.test(ui));
ok('UI: an ingredient the food list no longer knows is not dropped on edit', !/filter\(x => x\.ref && N\.lookup\(x\.ref\)\)/.test(ui));
ok('UI: drafts are stored apart from loggable foods', /recipeDrafts/.test(ui));

console.log(fails ? `\n${fails} FAILED` : 'brief01-recipe-missing: all pass');
process.exit(fails ? 1 : 0);
