// Per-nutrient edge cases (review 12 Dec 2026, section 3A) for the rule-backed vitamins: positive, negative, wrong unit,
// missing range, correction and deletion. Plus the inventory check (every food, marker and supplement has a record).
// Run: node tests/nutrient-cases.test.mjs
import { execFileSync } from 'node:child_process';
import * as B from '../js/bloods.js';
import * as P from '../js/bloodsplan.js';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c ? '  — ' + JSON.stringify(d) : ''}`); };
const now = Date.parse('2026-12-12T09:00:00'), D = 864e5;
const changesOf = x => Object.keys(x.bloodPlan?.changes || {});
for (const [id, low, inRange, lo, hi] of [['vitd', 40, 100, 50, 250], ['b12', 120, 400, 150, 900]]) {
  const unit = B.marker(id).units[0], mk = (si, extra = {}) => ({ id, si, unit, lo, hi, at: now - 3 * D, ...extra });
  const x = { profile: { sex: 'female', age: 34 }, longevity: { bloods: [mk(low)] } };
  P.update(x, now);
  ok(`${id} ${low} below lab ${lo}: plan actions offered`, changesOf(x).length > 0);
  x.longevity.bloods[0] = mk(inRange, { at: now - 3 * D + 1 }); P.update(x, now + 1);
  ok(`${id} corrected to ${inRange}: every action from the old value is gone`, changesOf(x).length === 0, changesOf(x));
  x.longevity.bloods[0] = mk(low, { at: now - 3 * D + 2 }); P.update(x, now + 2); x.longevity.bloods = []; P.update(x, now + 3);
  ok(`${id} result deleted: nothing left behind`, changesOf(x).length === 0 && !Object.values(x.bloodPlan?.changes || {}).length, changesOf(x));
  const y = { profile: { sex: 'female' }, longevity: { bloods: [{ id, si: inRange, unit, at: now - 3 * D }] } };
  ok(`${id} with no lab range: uses the app's typical range, labelled typical`, P.rangeOf(P.RULE?.[id] || (await import('../js/bloods-rules.js')).RULE[id], y.longevity.bloods[0], 'female').source === 'typical');
  const z = { profile: { sex: 'female' }, longevity: { bloods: [{ id, si: low, unit: 'banana', lo, hi, at: now - 3 * D }] } };
  let threw = false; try { P.update(z, now); } catch { threw = true; }
  ok(`${id} in an unknown unit: no crash`, !threw);
}
let out = ''; try { out = execFileSync(process.execPath, [new URL('../tools/nutrient-inventory.mjs', import.meta.url).pathname, '--check'], { encoding: 'utf8' }); } catch (e) { out = e.stdout + e.stderr; }
ok('inventory: every food nutrient, marker and supplement in the code has a record', /every food, marker and supplement has a record/.test(out), out);
console.log(fail ? `nutrient-cases: ${fail} of ${pass + fail} FAILED` : `nutrient-cases: all ${pass} pass`);
process.exit(fail ? 1 : 0);
