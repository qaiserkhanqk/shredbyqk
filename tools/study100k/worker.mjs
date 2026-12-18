// study100k worker: loads one build and the manifest once, then simulates shards on request.
import { parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { loadApp } from './app.mjs';
import { simulate } from './sim.mjs';

const A = await loadApp(workerData.root);
const rows = zlib.gunzipSync(fs.readFileSync(workerData.man)).toString('utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
// Silence app console noise (warnings would flood the terminal at 100k people).
console.warn = () => {}; console.log = () => {};
parentPort.on('message', m => {
  if (m.type === 'stop') { parentPort.postMessage({ type: 'bye' }); return; }
  const lines = []; let crashes = 0;
  for (const i of m.idx) {
    let o; try { o = simulate(rows[i], A, { set: m.set, days: m.days, feature: m.feature }); }
    catch (e) { o = { id: rows[i].id, harnessError: String(e && e.message || e).slice(0, 200) }; }
    crashes += o.crash || 0; lines.push(JSON.stringify(o));
  }
  parentPort.postMessage({ type: 'shard', shard: m.shard, people: m.idx.length, crashes, body: lines.join('\n') + '\n' });
});
parentPort.postMessage({ type: 'ready' });
