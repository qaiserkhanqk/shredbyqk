// Food logging: what the app holds and whether people can find it. 14 Dec 2026 5/5 work (food).
// Run: node tools/food-eval.mjs [--misses] [--json]
// Search success = a top-5 (and top-1) result whose NAME matches the pattern, on the 300 held-out searches in
// tests/fixtures/food-queries-300.txt (written before the search was measured or changed).
import { readFileSync } from 'node:fs';
import * as N from '../js/nutrition.js';
import { INDB } from '../js/foods-indb.js';
import { CHAIN_ITEMS } from '../js/food-chains.js';

export function queries() {
  const txt = readFileSync(new URL('../tests/fixtures/food-queries-300.txt', import.meta.url), 'utf8');
  return txt.split('\n').filter(l => l.trim() && !l.startsWith('#')).map(l => { const [cat, q, ...re] = l.split(' | '); return { cat: cat.trim(), q: q.trim(), re: new RegExp(re.join(' | ').trim(), 'i') }; });
}
export function searchEval(search = N.search) {
  const by = {}, misses = [];
  for (const { cat, q, re } of queries()) {
    const hits = search(q, 5), names = hits.map(h => h.name);
    const top1 = names.length > 0 && re.test(names[0]), top5 = names.some(n => re.test(n));
    const c = (by[cat] ||= { n: 0, top1: 0, top5: 0, none: 0 }); c.n++; c.top1 += top1; c.top5 += top5; c.none += !names.length;
    if (!top5) misses.push({ cat, q, got: names.slice(0, 3) });
  }
  const all = Object.values(by).reduce((a, c) => ({ n: a.n + c.n, top1: a.top1 + c.top1, top5: a.top5 + c.top5, none: a.none + c.none }), { n: 0, top1: 0, top5: 0, none: 0 });
  return { by, all, misses };
}
export function dbStats() {
  const ing = Object.values(N.ING), dishes = N.DISHES;
  const fibreIng = ing.filter(r => r[5] != null).length, fibreIndb = INDB.filter(r => r[6] != null).length;
  const micro = N.MICRO ? Object.keys(N.MICRO).length : 0;
  const sourced = dishes.filter(d => d.src).length;
  return { dishes: dishes.length, chainItems: CHAIN_ITEMS.length, indb: INDB.length, ingredients: ing.length, total: dishes.length + CHAIN_ITEMS.length + INDB.length + ing.length,
    fibre: { ingredients: fibreIng, indb: fibreIndb, share: +((fibreIng + fibreIndb + dishes.length) / (ing.length + INDB.length + dishes.length + CHAIN_ITEMS.length)).toFixed(3), note: 'dishes get fibre from their ingredients; chain items have no fibre figure' },
    micronutrients: { itemsWithAny: micro, share: +(micro / (dishes.length + CHAIN_ITEMS.length + INDB.length + ing.length)).toFixed(3) }, dishesWithNamedSource: sourced };
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const s = searchEval(), d = dbStats();
  if (process.argv.includes('--json')) console.log(JSON.stringify({ d, by: s.by, all: s.all }));
  else {
    console.log('Database:', JSON.stringify(d, null, 1));
    console.log('\n| list | searches | right food first | right food in top 5 | nothing found |\n|---|---|---|---|---|');
    for (const [k, c] of [...Object.entries(s.by), ['ALL', s.all]]) console.log(`| ${k} | ${c.n} | ${c.top1} (${Math.round(100 * c.top1 / c.n)}%) | ${c.top5} (${Math.round(100 * c.top5 / c.n)}%) | ${c.none} |`);
    if (process.argv.includes('--misses')) for (const m of s.misses) console.log(`MISS ${m.cat} | ${m.q} | ${m.got.join(' ; ')}`);
  }
}
