// Domain training, efficiency (tools/domaintrain/perf.mjs): the heavy functions stay within budget on a mid-range
// phone (×4 CPU). Generous limits here (twice the 50 ms phone budget) so a busy test machine doesn't fail the build;
// the real numbers are printed. Also checks the speed-ups changed nothing: food search results and order.
import { runPerf, THROTTLE, BUDGET_MS } from '../tools/domaintrain/perf.mjs';
import * as N from '../js/nutrition.js';
import { rankHits } from '../js/foodrank.js';

let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got)); } };

// Search still finds and orders the same foods (the index is built on first use; ranking parts are memoised).
const first = q => N.search(q, 5).map(h => h.key);
ok('search: apple → the fruit first', /apple/i.test(N.search('apple', 1)[0]?.name || ''), N.search('apple', 3));
ok('search: roti finds roti', N.search('roti', 10).some(h => /roti/i.test(h.name)));
ok('search: same answer twice', JSON.stringify(first('chicken karahi')) === JSON.stringify(first('chicken karahi')));
ok('search: empty query', N.search('  ', 5).length === 0);
const hits = [{ name: 'Mango shake', kind: 'menu' }, { name: 'Mango', kind: 'dish' }, { name: 'Mango (aam)', kind: 'ing' }];
ok('rank: memo gives the same order', JSON.stringify(rankHits('mango', hits).map(h => h.name)) === JSON.stringify(rankHits('mango', hits).map(h => h.name)) && rankHits('mango', hits)[2].name === 'Mango shake');

const rows = await runPerf({ cold: false });
for (const r of rows) {
  console.log(`  ${r.over ? 'over' : 'ok  '} ${r.name}: ${r.ms} ms here, ~${r.phone} ms at ×${THROTTLE}`);
  ok(`perf: ${r.name} under ${2 * BUDGET_MS} ms at ×${THROTTLE}`, r.phone < 2 * BUDGET_MS, r);
}
console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
