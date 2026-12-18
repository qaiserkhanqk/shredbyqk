// study100k worker: loads one build once; the parent sends each shard's rows (bounded memory: a worker never holds the
// whole manifest). Evaluator v1 = sim.mjs (kept unchanged for the historical comparison); v2 = sim2.mjs + community pass.
import { parentPort, workerData } from 'node:worker_threads';
import { loadApp } from './app.mjs';

const A = await loadApp(workerData.root);
const v1 = workerData.evaluator === 'v1';
const { simulate } = await import(v1 ? './sim.mjs' : './sim2.mjs');
const { communityPass } = v1 ? {} : await import('./community.mjs');
// Silence app console noise (warnings would flood the terminal at 100k people).
console.warn = () => {}; console.log = () => {};
parentPort.on('message', m => {
  if (m.type === 'stop') { parentPort.postMessage({ type: 'bye' }); return; }
  const t0 = Date.now(), recs = []; let crashes = 0, harnessErrors = 0;
  for (const row of m.rows) {
    let o; try { o = simulate(row, A, { set: m.set, days: m.days, feature: m.feature, bseed: m.bseed }); }
    catch (e) { harnessErrors++; o = { id: row.id, family: row.family, panel: row.panel, harnessError: String(e && e.message || e).slice(0, 200) }; }
    crashes += o.crash || 0; recs.push(o);
  }
  if (!v1) { try { communityPass(recs, m.rows, A, { days: m.days }); } catch (e) { harnessErrors++; recs[0].communityError = String(e?.message || e).slice(0, 200); } }
  parentPort.postMessage({ type: 'shard', shard: m.shard, people: m.rows.length, crashes, harnessErrors, ms: Date.now() - t0, rss: process.memoryUsage().rss, body: recs.map(o => JSON.stringify(o)).join('\n') + '\n' });
});
parentPort.postMessage({ type: 'ready' });
