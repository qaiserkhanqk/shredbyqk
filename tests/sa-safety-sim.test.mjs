// Safety brief, phase 11 (27 Dec 2026): a small slice of tools/safety-sim.mjs, so its scenario families keep running
// and keep passing. The full 100,000 runs are made by hand. Run: TZ=Asia/Dubai node tests/sa-safety-sim.test.mjs
import { runner } from './lib/ir-qa.mjs';
import { run, FAMILIES } from '../tools/safety-sim.mjs';
const { ok, done } = runner(), names = Object.keys(FAMILIES);
const a = run({ count: names.length * 30, seed: 7 });
// 27 Dec 2026 (client retention brief, phase 12): 18 became 22 with coming back, unanswered questions and weekly credit.
ok('22 families, all of them ran', names.length === 22 && a.skipped === 0 && names.every(n => a.families[n].scenarios === 30 && a.families[n].checks >= 30), a.skipped);
for (const n of names) ok(`${n}: every rule kept`, a.families[n].failed === 0, a.families[n].examples);
ok('the same seed gives the same people', JSON.stringify(run({ count: 36, seed: 9 })) === JSON.stringify(run({ count: 36, seed: 9 })));
done();
