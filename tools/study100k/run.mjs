// study100k runner. Resumable, sharded, bounded memory. Results go OUTSIDE the repo (default ~/shredbyqk-study100k).
//
// Usage (always TZ=Asia/Dubai):
//   node tools/study100k/run.mjs manifest                       write the locked manifest + checks
//   node tools/study100k/run.mjs run --arm candidate --root <dir> --set central [--days 365] [--ids QK000001,QK000002]
//        [--n 1000] [--workers 6] [--feature name=value] [--tag t]
//   node tools/study100k/run.mjs replay --arm baseline --root <dir> --id QK012345 [--set central] [--days 365]
// A stopped run is resumed by the same command: finished shards are kept and checked against the config digest.
import { Worker } from 'node:worker_threads';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { buildManifest, coverage, SEED } from './manifest.mjs';
import { jsDigest, loadApp } from './app.mjs';
import { simulate } from './sim.mjs';
import { buildIdFrom } from '../../js/build.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
if (process.env.TZ !== 'Asia/Dubai') { console.error('Run with TZ=Asia/Dubai'); process.exit(2); }
const OUT = path.resolve(arg('out', path.join(os.homedir(), 'shredbyqk-study100k')));
fs.mkdirSync(OUT, { recursive: true });
const MAN = path.join(OUT, 'manifest.ndjson.gz');
const cmd = process.argv[2];

export function readManifest() {
  const lines = zlib.gunzipSync(fs.readFileSync(MAN)).toString('utf8').split('\n').filter(Boolean);
  return lines.map(l => JSON.parse(l));
}

if (cmd === 'manifest') {
  const t = Date.now(); const { rows, checks } = buildManifest(SEED);
  const body = rows.map(r => JSON.stringify(r)).join('\n') + '\n';
  fs.writeFileSync(MAN, zlib.gzipSync(body));
  const cov = coverage(rows);
  const digest = crypto.createHash('sha256').update(body).digest('hex');
  fs.writeFileSync(path.join(OUT, 'manifest-checks.json'), JSON.stringify({ seed: SEED, digest, builtMs: Date.now() - t, checks, coverage: cov }, null, 1));
  console.log(JSON.stringify({ digest: digest.slice(0, 16), ...checks, pairs: cov.pairs, covered: cov.covered, impossible: cov.impossible, uncoveredFeasible: cov.uncoveredFeasible }));
} else if (cmd === 'replay') {
  const id = arg('id'), root = path.resolve(arg('root')), set = arg('set', 'central'), days = +arg('days', 365);
  const row = readManifest().find(r => r.id === id); if (!row) { console.error('no such id'); process.exit(1); }
  const A = await loadApp(root); const o = simulate(row, A, { set, days });
  console.log(JSON.stringify({ row, result: o }, null, 1));
} else if (cmd === 'run') {
  const arm = arg('arm'), root = path.resolve(arg('root')), set = arg('set', 'central'), days = +arg('days', 365);
  const tag = arg('tag', `${arm}-${set}-${days}`), workers = +arg('workers', Math.max(1, os.cpus().length - 2)), size = +arg('shard', 1000);
  const feature = Object.fromEntries((arg('feature', '') || '').split(',').filter(Boolean).map(x => x.split('=')));
  const ids = arg('ids') ? new Set(arg('ids').split(',')) : null, n = arg('n') ? +arg('n') : null;
  const dir = path.join(OUT, 'runs', tag); fs.mkdirSync(dir, { recursive: true });
  const cfg = JSON.stringify({ arm, js: jsDigest(root), set, days, feature, ids: ids ? [...ids] : null, n, size, manifest: JSON.parse(fs.readFileSync(path.join(OUT, 'manifest-checks.json'))).digest });
  const cfgFile = path.join(dir, 'config.json');
  if (fs.existsSync(cfgFile) && fs.readFileSync(cfgFile, 'utf8') !== cfg) { console.error(`${dir} holds shards from a different set-up or a different build. Use another --tag or delete it.`); process.exit(2); }
  fs.writeFileSync(cfgFile, cfg);
  // Stratified subset for rehearsals: every k-th person keeps family/panel mix.
  const all = readManifest().map((r, i) => i);
  let pick = all; if (ids) pick = readManifest().map((r, i) => (ids.has(r.id) ? i : -1)).filter(i => i >= 0); else if (n) { const k = Math.floor(all.length / n); pick = all.filter(i => i % k === 0).slice(0, n); }
  const shards = []; for (let s = 0; s * size < pick.length; s++) shards.push({ shard: s, idx: pick.slice(s * size, (s + 1) * size) });
  const file = s => path.join(dir, `shard-${String(s).padStart(4, '0')}.ndjson.gz`);
  const todo = shards.filter(s => !fs.existsSync(file(s.shard)));
  console.log(`${tag}: ${pick.length} people, ${shards.length} shards (${shards.length - todo.length} done), ${workers} workers`);
  const t0 = Date.now(); let done = 0, crashes = 0;
  await new Promise(resolve => {
    let live = 0; if (!todo.length) return resolve();
    for (let w = 0; w < Math.min(workers, todo.length); w++) {
      live++; const wk = new Worker(path.join(here, 'worker.mjs'), { workerData: { root, man: MAN } });
      const next = () => { const s = todo.shift(); if (s) wk.postMessage({ type: 'run', ...s, set, days, feature }); else wk.postMessage({ type: 'stop' }); };
      wk.on('message', m => {
        if (m.type === 'ready') next();
        else if (m.type === 'shard') { const tmp = file(m.shard) + '.tmp'; fs.writeFileSync(tmp, zlib.gzipSync(m.body)); fs.renameSync(tmp, file(m.shard)); done += m.people; crashes += m.crashes; process.stdout.write(`\r${done} people, ${(done / ((Date.now() - t0) / 1000)).toFixed(1)}/s, crashes ${crashes}   `); next(); }
        else if (m.type === 'bye') { wk.terminate(); if (--live === 0) resolve(); }
      });
      wk.on('error', e => { console.error('\nworker failed:', e); if (--live === 0) resolve(); });
    }
  });
  const missing = shards.filter(s => !fs.existsSync(file(s.shard))).length;
  const build = (() => { try { return buildIdFrom(fs.readFileSync(path.join(root, 'sw.js'), 'utf8')); } catch { return null; } })(); // R2, 18 Dec 2026
  fs.writeFileSync(path.join(dir, 'progress.json'), JSON.stringify({ build, people: pick.length, shards: shards.length, missingShards: missing, seconds: (Date.now() - t0) / 1000, finishedAt: new Date().toISOString(), complete: missing === 0 }));
  console.log(`\n${tag}: ${missing ? missing + ' shards missing (rerun the same command to resume)' : 'complete'} in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
} else { console.error('commands: manifest | run | replay'); process.exit(2); }
