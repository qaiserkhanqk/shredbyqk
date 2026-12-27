// The weighed-food test tool, with made-up numbers and no network (27 Dec 2026). These are NOT results.  node tests/food-weighed.test.mjs
import { blankSheet, readSheet, compare, verdict, runMeals, PASS, COLUMNS, MEALS } from '../tools/food-weighed.mjs';
import { DISH } from '../js/nutrition.js';
import { spawnSync } from 'node:child_process';
import { checker } from './ai-fakes.lib.mjs';
const { ok, finish } = checker('food-weighed'), H = COLUMNS.join(','), id = 'daal_masoor', r = DISH.roti.cooked, d = DISH[id].cooked;
ok('a blank sheet has 25 rows and reads as empty, not as errors', blankSheet().trim().split('\n').length === MEALS + 1 && readSheet(blankSheet()).meals.length === 0 && !readSheet(blankSheet()).problems.length);
{ const s = readSheet(`${H}\n1,a.jpg,roti,${2 * r},,home,\n1,a.jpg,${id},${d},light,home,\n2,b.jpg,nonsense,100,,,\n3,c.jpg,roti,99999,,,\n4,d.jpg,roti,80,lots,,\n5,../x.jpg,roti,80,,,\n6,gone.jpg,roti,80,,,`, { hasPhoto: p => p !== 'gone.jpg' }); ok('two foods make one meal; every mistake is named', s.meals.length === 1 && s.meals[0].foods.length === 2 && s.problems.length === 5, s.problems); }
const meal = (g = 2 * r) => ({ meal: '1', photo: 'a.jpg', foods: [{ dish: 'roti', grams: g, oil: null }] }), said = (dish, servings) => ({ items: [{ dish, servings }] });
ok('the same portion is no error', Math.abs(compare(meal(), said('roti', 2)).error) < 0.01); ok('half the portion is 50% under', Math.abs(compare(meal(), said('roti', 1)).error + 0.5) < 0.02);
{ const c = compare(meal(), said(id, 1)); ok('a wrong food is a miss and an extra', !c.foods[0].found && c.extra[0] === id); } ok('no answer counts as a full miss', compare(meal(), null).error === -1);
const many = (n, s) => Array.from({ length: n }, () => compare(meal(), said('roti', s)));
ok('fewer than 20 meals is never a pass', verdict(many(19, 2)).result === 'NOT ENOUGH MEALS'); ok('good readings pass, bad ones do not', verdict(many(20, 2)).result === 'PASSED' && verdict(many(20, 1)).result === 'NOT PASSED' && verdict([...many(17, 2), ...many(3, 5)]).result === 'NOT PASSED'); ok('the marks are fixed in the file', Object.isFrozen(PASS));
let asked = 0; const ask = async () => { asked++; return { answer: said('roti', 2), usd: 0.01 }; }, no = async o => { try { await runMeals([meal()], { ask, log: () => {}, ...o }); return false; } catch { return true; } };
ok('it spends nothing without a yes and a limit', await no({ capUsd: 1 }) && await no({ agreed: true }) && asked === 0); { const x = await runMeals(Array.from({ length: 9 }, (_, i) => ({ ...meal(), meal: String(i) })), { ask, agreed: true, capUsd: 0.035, log: () => {} }); ok('it stops before the limit', asked === 3 && x.spentUsd <= 0.035, asked); }
{ const p = spawnSync(process.execPath, ['tools/food-weighed.mjs', 'sheet', 'docs/x'], { cwd: new URL('..', import.meta.url).pathname, encoding: 'utf8' }); ok('a folder inside the public project is refused', p.status === 1 && /outside the project/.test(p.stderr)); }
finish();
