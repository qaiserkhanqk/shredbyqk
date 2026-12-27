// Brief 01 section 2E (25 Dec 2026): the photo double-check may not be thrown away when only the oil or only the meat
// share changed, an untouched draft is updated, and an edited or logged meal is never overwritten.
//   B01_ROOT=/path/to/another/checkout node tests/brief01-photo-refine.test.mjs   (shows it failing on the old code)
import { readFileSync, existsSync } from 'node:fs';
const ROOT = process.env.B01_ROOT ? process.env.B01_ROOT.replace(/\/$/, '') : new URL('..', import.meta.url).pathname.replace(/\/$/, '');
let fails = 0; const ok = (name, cond, got) => { if (!cond) { fails++; console.log('FAIL', name, got === undefined ? '' : '→ ' + JSON.stringify(got).slice(0, 260)); } };
const N = await import(`${ROOT}/js/nutrition.js`);
const food = readFileSync(`${ROOT}/js/food.js`, 'utf8');
if (!existsSync(`${ROOT}/js/photo-refine.js`)) {
  // The old code: its sameRead compared only dish and servings. Shown here so the failure is on record.
  const old = /const sameRead = \(a, b\) => JSON\.stringify\(a\.items\.map\(i => \[i\.dish, i\.servings\]\)\) === JSON\.stringify\(b\.items\.map\(i => \[i\.dish, i\.servings\]\)\)/.test(food) || /sameRead/.test(food);
  ok('js/photo-refine.js exists (the comparison of every field that feeds a number)', false, { oldSameReadFound: old });
  console.log(`\n${fails} FAILED`); process.exit(1);
}
const PR = await import(`${ROOT}/js/photo-refine.js`);

// --- The brief's fixture: a 240 g katori of chicken karahi, same servings, oil normal → oily.
// Independent expectation, by hand from the catalogue's own recipe: home oil is 30 g; "oily" is 1.4 times that; oil is
// 8.84 kcal a gram. So the two reads differ by 30 x 0.4 x 8.84 = 106.08 kcal. The reviewed figures were about 446 and 552.
const karahi = N.DISH.chicken_karahi;
ok('fixture: the catalogue still has a 240 g katori with 30 g home oil', karahi.cooked === 240 && karahi.fat.home === 30, karahi);
const kcal = (oil, meat = 'normal') => N.estimate({ t: 'dish', id: 'chicken_karahi' }, { servings: 1, style: 'home', oil, meat }).kcal;
// 26 Dec 2026: the recipe has 150 g chicken and 80 g tomato (was 125 g and 95 g), from Khan 2019 (doi 10.23751/pn.v21i2.6928) and
// CoFID (UK) 19-322, so both reads are 27.05 kcal higher (were 446.05 and 552.13). The difference is still the hand figure.
const HAND_DIFF = 106.08, WAS = 473.1, NOW = 579.18; // frozen for today's catalogue
ok('fixture: normal oil is about 473 kcal', Math.abs(kcal('normal') - WAS) < 0.01, kcal('normal'));
ok('fixture: oily is about 579 kcal', Math.abs(kcal('oily') - NOW) < 0.01, kcal('oily'));
ok('fixture: the difference is 30 g x 0.4 x 8.84 = 106.08 kcal', Math.abs(kcal('oily') - kcal('normal') - HAND_DIFF) < 0.01, kcal('oily') - kcal('normal'));

const item = (o = {}) => ({ dish: 'chicken_karahi', servings: 1, oil: 'normal', meat: 'normal', alternative: '', confidence: 0.9, ...o });
const read = (o = {}, r = {}) => ({ setting: 'home', scene: 'plate', agreement: 1, samples: 1, items: [item(o)], ...r });
const kcalOf = r => r.items.reduce((a, i) => a + N.estimate({ t: 'dish', id: i.dish }, { servings: i.servings, style: r.setting === 'restaurant' ? 'restaurant' : 'home', oil: i.oil, meat: i.meat }).kcal, 0);
const A = read(), OILY = read({ oil: 'oily' }), MEAT = read({ meat: 'more' });

// --- every field that feeds a number counts
ok('oil only (normal → oily): not the same read', !PR.sameRead(A, OILY));
ok('meat share only: not the same read', !PR.sameRead(A, MEAT));
ok('servings: not the same read', !PR.sameRead(A, read({ servings: 2 })));
ok('grams: not the same read', !PR.sameRead(A, read({ grams: 300 })));
ok('another dish: not the same read', !PR.sameRead(A, read({ dish: 'chicken_biryani' })));
ok('the "or …?" alternative: not the same read', !PR.sameRead(A, read({ alternative: 'mutton_karahi' })));
ok('where it was cooked: not the same read', !PR.sameRead(A, read({}, { setting: 'restaurant' })));
ok('sure → unsure about the dish: not the same read', !PR.sameRead(A, read({ confidence: 0.4 })));
ok('agreement dropping below the "unsure" line: not the same read', !PR.sameRead(A, read({}, { agreement: 0.5 })));
ok('a disputed portion: not the same read', !PR.sameRead(A, read({ portionUnsure: true, portions: [1, 2] })));
ok('identical reads: the same', PR.sameRead(A, read()));
ok('confidence 0.90 → 0.92 (both sure): the same, nothing to say', PR.sameRead(A, read({ confidence: 0.92 })));
ok('item order does not matter', PR.sameRead({ ...A, items: [item(), item({ dish: 'naan', oil: undefined, meat: undefined })] }, { ...A, items: [item({ dish: 'naan', oil: undefined, meat: undefined }), item()] }));
ok('an unstated oil level is the normal one', PR.sameRead(read({ oil: undefined }), A));
ok('what changed is named', PR.changesOf(A, OILY).join() === 'oil' && PR.changesOf(A, MEAT).join() === 'meat' && PR.changesOf(A, read({ servings: 2 })).join() === 'amount', [PR.changesOf(A, OILY), PR.changesOf(A, MEAT)]);
ok('plain words for the note', PR.changeWords(['oil', 'amount']) === 'the oil and the amount' && PR.changeWords(['meat']) === 'how much meat');

// --- what may be replaced
const base = { sameFile: true, sameReadId: true, sameAccount: true, allStaged: true };
{ const d = PR.refineDecision(base, A, OILY, kcalOf);
  ok('untouched draft, oil-only correction: replaced, never discarded', d.action === 'replace' && d.changes.includes('oil'), d);
  ok('…and the numbers are the fixture ones', Math.abs(d.was - WAS) < 0.01 && Math.abs(d.now - NOW) < 0.01, d); }
ok('untouched draft, meat-only correction: replaced', PR.refineDecision(base, A, MEAT, kcalOf).action === 'replace');
ok('nothing changed: kept and marked checked', PR.refineDecision(base, A, read(), kcalOf).action === 'same');
{ const d = PR.refineDecision({ ...base, touched: true }, A, OILY, kcalOf);
  ok('edited draft, 106 kcal change: offered, not applied', d.action === 'offer' && d.logged === false, d); }
{ const d = PR.refineDecision({ ...base, logged: true }, A, OILY, kcalOf);
  ok('logged meal, 106 kcal change: offered, not applied', d.action === 'offer' && d.logged === true, d); }
ok('"Log meal" being tapped right now counts as logged', PR.refineDecision({ ...base, logging: true }, A, OILY, kcalOf).action === 'offer');
ok('a dish taken off the draft counts as edited', PR.refineDecision({ ...base, allStaged: false }, A, OILY, kcalOf).action === 'offer');
ok('edited draft, 12 kcal change (meat share): left alone, no interruption', PR.refineDecision({ ...base, touched: true }, A, MEAT, kcalOf).action === 'keep', kcalOf(MEAT) - kcalOf(A));
ok('another photo, read or account: dropped', ['sameFile', 'sameReadId', 'sameAccount'].every(k => PR.refineDecision({ ...base, [k]: false }, A, OILY, kcalOf).action === 'stale'));
ok('material = 50 kcal or 10% of the meal, whichever is larger', PR.isMaterial(446, 552) && !PR.isMaterial(446, 480) && !PR.isMaterial(1000, 1090) && PR.isMaterial(1000, 1120) && PR.isMaterial(null, 300));
ok('two empty reads are the same, and nothing throws', PR.refineDecision(base, null, undefined, () => { throw new Error('x'); }).action === 'same');

// --- the food screen uses it, and nothing overwrites an edit or a logged meal by itself
ok('food.js compares with js/photo-refine.js', /import \* as PR from '\.\/photo-refine\.js'/.test(food) && /const sameRead = PR\.sameRead/.test(food));
ok('food.js: the old two-field comparison is gone', !/items\.map\(i => \[i\.dish, i\.servings\]\)/.test(food));
ok('food.js: a replace only ever removes entries still in the draft', (food.match(/removeEntries\(snap\.ids\.filter\(id => staged\.some\(x => x\.id === id\)\), true\)/g) || []).length >= 3);
ok('food.js: a logged meal changes only on the person\'s tap, with Undo', /function useCorrection\(\)/.test(food) && /'Undo', undo/.test(food) && /corrUse/.test(food) && /corrKeep/.test(food));
ok('food.js: the draft says when the second check is running, failed or changed something', /A second check is running/.test(food) && /The second check did not finish/.test(food) && /Updated by the second check/.test(food));

// --- the photo cache never turns a provisional read into a checked one (section 5)
const photo = readFileSync(`${ROOT}/js/foodphoto.js`, 'utf8');
ok('cache entries carry a state', /writeCache\(key, result, wantsCheck \? 'pending' : 'verified', first\)/.test(photo));
ok('only "verified" is served as a finished answer', /\(hit\.check \|\| 'verified'\) === 'verified'/.test(photo));
ok('a failed check is recorded as failed, and a late one never downgrades a verified entry', /mark\('failed'\)/.test(photo) && /c\.check !== 'verified'/.test(photo));
ok('the second check sends the job id, not the photo again', /\{ job, samples: 'refine' \}/.test(photo));

console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
