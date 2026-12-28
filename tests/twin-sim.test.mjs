// 25 Dec 2026 (Digital Twin brief, section 08): a 2,000-scenario slice of tools/twin-sim.mjs in the unit chain, on two
// seeds. The full 100,000 run is `node tools/twin-sim.mjs`; its results are in docs/twin-coordinator/.
// Software rules only: this says nothing about clinical accuracy, retention or benefit.
import assert from 'node:assert/strict';
import { run, INVARIANTS } from '../tools/twin-sim.mjs';
for (const seed of [20261225, 7]) {
  const r = run({ count: 1000, seed });
  assert.equal(r.skipped, 0);
  assert.deepEqual(r.failed, {}, JSON.stringify(r.failed).slice(0, 800));
  for (const k of Object.keys(INVARIANTS)) assert.ok(r.checks[k] > 0, `${k} was never checked`);
}
assert.equal(JSON.stringify(run({ count: 200, seed: 3 }).checks), JSON.stringify(run({ count: 200, seed: 3 }).checks)); // the same seed gives the same run
console.log('twin-sim: 2,000 scenarios on two seeds, all invariants hold');
