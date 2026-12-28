// The weighed-food test (27 Dec 2026, QK's AI scope): meal photos stay off for clients until this passes. QK weighs about
// 25 real meals; this reads the photos with the model the photo route names and compares its portions with the scale.
//   node tools/food-weighed.mjs sheet <folder>      makes meals.csv to fill in, and photos/ for the pictures
//   node tools/food-weighed.mjs check <folder>      finds mistakes in the sheet. Free, no network.
//   node tools/food-weighed.mjs run   <folder> --cap-usd 1 --i-agree-to-spend     PAID (a few US cents for 25 photos)
//   node tools/food-weighed.mjs score <folder>      the result from the saved answers. Free.
// The folder must be outside the project: photos are never saved in it (the project is public). Take the photo BEFORE
// eating, from above, with nobody in it. Both sides use QK's own food data, so the result shows the camera's error only.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { DISH, estimateDish } from '../js/nutrition.js';
import { parseCsv } from './ai-eval.mjs';
export const COLUMNS = ['meal', 'photo', 'dish_id', 'grams_on_plate', 'oil', 'where', 'notes'], MEALS = 25;
// [J] The pass marks are our judgement for a food diary the person can correct with a tap. QK may change them BEFORE the run, not after.
export const PASS = Object.freeze({ meals: 20, dishRight: 0.8, medianKcalError: 0.2, within30: 0.7, farOff: 0.1 });
const cell = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
export const blankSheet = () => [COLUMNS.join(','), ...Array.from({ length: MEALS }, (_, i) => [i + 1, `meal-${String(i + 1).padStart(2, '0')}.jpg`, '', '', '', '', ''].map(cell).join(','))].join('\n') + '\n';
export const HOW = `HOW TO FILL IN meals.csv\n
1. Weigh each food on the plate by itself, in grams, without the plate. Then take one photo from above, before eating.
2. Save it in photos/ with the name on the sheet (meal-01.jpg and so on).
3. One row for each food. Two foods on a plate: copy the row, same meal number and photo, and change the food.
4. dish_id is the app's own name for the food. All of them are in dishes.csv next to this file.
5. oil: light, normal or heavy if you cooked it or watched. Leave it empty if you do not know. Do not guess.
6. where: home, restaurant or packet. No names and no faces.
A useful mix: 8 curries or daals, 6 rice dishes, 5 bread meals, 3 Gulf dishes, 3 snacks or drinks. Small and large plates.\n`;
/** The sheet → { meals: [{ meal, photo, foods: [{ dish, grams, oil }] }], problems }. */
export function readSheet(csv, { hasPhoto = () => true } = {}) {
  const [head = [], ...rows] = parseCsv(csv.replace(/^\ufeff/, '')), at = Object.fromEntries(head.map((h, i) => [h.trim(), i])), problems = [], m = new Map();
  for (const c of COLUMNS.slice(0, 5)) if (at[c] === undefined) problems.push(`the column ${c} is missing`); if (problems.length) return { meals: [], problems };
  rows.forEach((r, i) => { const g = k => (r[at[k]] || '').trim(), id = g('dish_id'), n = +g('grams_on_plate'), line = `line ${i + 2}`; if (!id && !g('grams_on_plate')) return; // not filled in yet
    if (!DISH[id]) return problems.push(`${line}: "${id}" is not in dishes.csv`); if (!(n >= 5 && n <= 2500)) return problems.push(`${line}: the weight must be 5 to 2,500 g`); if (g('oil') && !['light', 'normal', 'heavy'].includes(g('oil'))) return problems.push(`${line}: oil is light, normal, heavy or empty`);
    if (!/^[\w-]+\.(jpe?g)$/i.test(g('photo'))) return problems.push(`${line}: the photo must be a .jpg name with no folder`); if (!hasPhoto(g('photo'))) return problems.push(`${line}: photos/${g('photo')} is not there`);
    const meal = m.get(g('meal')) || { meal: g('meal'), photo: g('photo'), foods: [] }; meal.foods.push({ dish: id, grams: n, oil: g('oil') || null }); m.set(g('meal'), meal); });
  return { meals: [...m.values()], problems };
}
const kcal = (dish, servings, oil) => estimateDish(DISH[dish], { servings, ...(oil ? { oil } : {}) }).kcal, median = a => { const s = [...a].sort((x, y) => x - y), i = s.length >> 1; return s.length ? (s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2) : null; };
/** One weighed meal against one answer: which foods it named, and how far the portion and the calories were out. */
export function compare(meal, answer) {
  const items = (answer?.items || []).filter(i => DISH[i.dish]), left = [...items], foods = meal.foods.map(f => { let i = left.findIndex(x => x.dish === f.dish); const x = i >= 0 ? left.splice(i, 1)[0] : null; return { dish: f.dish, grams: f.grams, found: !!x, readGrams: x ? Math.round(x.servings * DISH[f.dish].cooked) : null }; });
  // The oil a camera cannot see is not held against it: the same setting is used on both sides.
  const truth = meal.foods.reduce((a, f) => a + kcal(f.dish, f.grams / DISH[f.dish].cooked, f.oil), 0), read = items.reduce((a, i) => a + kcal(i.dish, i.servings, meal.foods.find(f => f.dish === i.dish)?.oil), 0);
  return { meal: meal.meal, foods, extra: left.map(i => i.dish), truthKcal: Math.round(truth), readKcal: Math.round(read), error: truth ? (read - truth) / truth : null, failed: !answer };
}
export function verdict(rows, p = PASS) {
  const foods = rows.flatMap(r => r.foods), err = rows.map(r => Math.abs(r.error ?? 1)), share = f => err.filter(f).length / (err.length || 1), right = foods.filter(f => f.found).length / (foods.length || 1);
  const out = { meals: rows.length, foods: foods.length, dishRight: right, medianKcalError: median(err), within30: share(e => e <= 0.3), farOff: share(e => e > 0.5), lean: median(rows.map(r => r.error ?? -1)) };
  if (rows.length < p.meals) return { ...out, result: 'NOT ENOUGH MEALS', why: `${rows.length} of at least ${p.meals} meals` };
  const miss = [right < p.dishRight && 'the right food is named too rarely', out.medianKcalError > p.medianKcalError && 'the usual calorie error is too big', out.within30 < p.within30 && 'too few meals are within 30%', out.farOff > p.farOff && 'too many meals are more than 50% out'].filter(Boolean);
  return { ...out, result: miss.length ? 'NOT PASSED' : 'PASSED', why: miss.join('; ') || 'all four marks met' };
}
/** The paid step. ask(photo bytes) → { answer, usd }. Stops before a photo whose worst case could pass the limit. */
export async function runMeals(meals, { ask, capUsd, agreed, worstUsd = 0.01, log = console.log }) {
  if (!agreed) throw new Error('This step costs money. Add --i-agree-to-spend.'); if (!(capUsd > 0 && capUsd <= 20)) throw new Error('Give an upper limit in dollars: --cap-usd 1 (0 to 20).');
  let spent = 0; const answers = {}; for (const m of meals) { if (spent + worstUsd > capUsd) { log('Stopped before the limit.'); break; } try { const r = await ask(m); spent += r.usd ?? worstUsd; answers[m.meal] = r.answer; } catch (e) { spent += worstUsd; answers[m.meal] = null; log(`meal ${m.meal}: no usable answer (${e.code || e.status || 'failed'})`); } }
  log(`Spent about USD ${spent.toFixed(4)} of ${capUsd.toFixed(2)}.`); return { spentUsd: spent, answers };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [cmd, d] = process.argv.slice(2), opt = k => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : null; };
  try {
    if (!d || !['sheet', 'check', 'run', 'score'].includes(cmd)) throw new Error('sheet | check | run | score, then a folder outside the project (see the top of tools/food-weighed.mjs)');
    const dir = path.resolve(d), root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); if ((dir + path.sep).startsWith(root + path.sep)) throw new Error('Choose a folder outside the project: it is public, and photos must not go into it.');
    const f = n => path.join(dir, n);
    if (cmd === 'sheet') { if (existsSync(f('meals.csv'))) throw new Error('meals.csv is already there. It was left as it is.'); mkdirSync(f('photos'), { recursive: true }); writeFileSync(f('meals.csv'), blankSheet()); writeFileSync(f('HOW-TO.txt'), HOW); writeFileSync(f('dishes.csv'), ['dish_id,name,one serving in grams', ...Object.values(DISH).map(x => [x.id, x.name, x.cooked].map(cell).join(','))].join('\n')); console.log(`Ready: ${f('meals.csv')}`); }
    else {
      const { meals, problems } = readSheet(readFileSync(f('meals.csv'), 'utf8'), { hasPhoto: p => existsSync(path.join(dir, 'photos', p)) }); for (const p of problems) console.log(p);
      if (cmd === 'check') console.log(`${meals.length} meals ready, ${problems.length} to fix.`);
      if (cmd === 'run') { if (problems.length) throw new Error('Fix the sheet first.');
        const { routeFor } = await import('../supabase/functions/_shared/ai-policy.js'), route = routeFor('food-photo', process.env); if (!route.ok || route.provider !== 'anthropic') throw new Error(`Name Claude for photos in this window only: FOOD_PHOTO_AI=claude (${route.why})`);
        const { makeClaudeFood, costOf } = await import('./food-claude.mjs'), { evalHooks: H, checkAnswer } = await import('./food-vision-server.mjs'); let usd = 0; const C = makeClaudeFood({ model: route.model, effort: route.effort, maxRetries: 0, log: () => {}, onUsage: u => { usd = costOf(route.model, u) ?? 0; } });
        const ask = async m => { usd = null; const answer = checkAnswer(await C.askPhoto({ image: 'data:image/jpeg;base64,' + readFileSync(path.join(dir, 'photos', m.photo)).toString('base64'), stat: H.STATIC_PHOTO(H.CATALOGUE), text: H.PHOTO_CONTEXT({}), schema: H.claudeSchema(H.IDS), model: route.model, effort: route.effort, timeout: 60e3 }), H.IDS); return { answer, usd }; };
        writeFileSync(f('answers.json'), JSON.stringify({ model: route.model, at: new Date().toISOString(), pass: PASS, ...(await runMeals(meals, { ask, capUsd: +opt('cap-usd'), agreed: process.argv.includes('--i-agree-to-spend') })) }, null, 1)); }
      if (cmd === 'score' || cmd === 'run') { const a = JSON.parse(readFileSync(f('answers.json'), 'utf8')), rows = meals.filter(m => m.meal in a.answers).map(m => compare(m, a.answers[m.meal])), v = verdict(rows, a.pass); for (const r of rows) console.log(`meal ${r.meal}: weighed ${r.truthKcal} kcal, read ${r.readKcal} kcal; ${r.foods.map(x => `${x.dish} ${x.grams} g → ${x.found ? x.readGrams + ' g' : 'missed'}`).join(', ')}${r.extra.length ? '; also said ' + r.extra.join(', ') : ''}`); console.log(JSON.stringify(v, null, 1)); }
    }
  } catch (e) { console.error(e.message); process.exit(1); }
}
