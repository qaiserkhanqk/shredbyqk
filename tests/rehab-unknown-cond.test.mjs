// 22 Dec 2026: a saved rehab plan whose programme id the app no longer knows must not stop Home or
// Training from opening. The pain check falls back to painLight's own default limit (3).
import { readFileSync } from 'node:fs';
import { painLight } from '../js/rehab.js';
let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) pass++; else { fail++; console.log('FAIL ' + name); } };
const src = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
ok('app.js never reads painLimit from an unchecked programme', !/COND\[[^\]]+\]\.painLimit/.test(src));
ok('three guarded reads remain', (src.match(/COND\[S\.rehab\.active\.cond\]\?\.painLimit/g) || []).length === 3);
const k = { during: 7, after: 2, nextMorning: 2 };
ok('unknown programme: high pain is still red', painLight(k, undefined).light === 'red');
ok('unknown programme: same answer as limit 3', painLight(k, undefined).light === painLight(k, 3).light);
ok('unknown programme: low pain is green', painLight({ during: 1, after: 1, nextMorning: 1 }, undefined).light === 'green');
console.log(`rehab-unknown-cond: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
