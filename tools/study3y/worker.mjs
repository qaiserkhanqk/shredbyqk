// study3y worker: runs shards of people it is handed and posts back aggregates only.
import { parentPort, workerData } from 'node:worker_threads';
import { startCoverage, takeCoverage } from './coverage.mjs';
if (workerData.coverage) await startCoverage();
if (!workerData.plainDates) (await import('./fastdate.mjs')).installFastDate();
const SIM = await import('./sim.mjs'), { personSeed } = await import('./rng.mjs'), { MISSING } = await import('./plugins.mjs');
parentPort.on('message', async m => {
  if (m.type === 'stop') { parentPort.postMessage({ type: 'bye', coverage: workerData.coverage ? await takeCoverage() : [], missing: MISSING }); return; }
  const G = SIM.newAgg(), t0 = Date.now();
  for (let id = m.from; id <= m.to; id++) { try { SIM.runBoth(id, personSeed(m.seed, id), G, m.opts); } catch (e) { G.n['must0.crashes'] = (G.n['must0.crashes'] || 0) + 1; G.n['crash.harness-or-app.person'] = (G.n['crash.harness-or-app.person'] || 0) + 1; (G.samples['crash.person'] ||= []).push({ id, seed: personSeed(m.seed, id), msg: String(e?.stack || e).slice(0, 300) }); } }
  parentPort.postMessage({ type: 'shard', shard: m.shard, agg: G, ms: Date.now() - t0 });
});
parentPort.postMessage({ type: 'ready' });
