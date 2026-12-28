// study3y: run N invented people for 3 years, both arms, across CPU cores. Aggregates only; resumable by shard.
// Usage: TZ=Asia/Dubai node tools/study3y/run.mjs --n 2000 [--seed 20261214] [--workers 7] [--shard 100] [--tag pilot]
//        [--report-only]  merge the shards finished so far and write the report, without running anything
//        [--plain-dates]  switch off the date-call cache (fastdate.mjs); results are the same either way
//        [--coupling 1] [--signal 1] [--control scheduled|static] [--days 1095] [--no-coverage] [--out docs/scenarios/study3y-pilot]
// A run that stops can be started again with the same arguments: finished shards (tools/study3y/out/<tag>/) are kept.
import { Worker } from 'node:worker_threads';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { coverageTable } from './coverage.mjs';
import { writeReport } from './report.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; }, flag = k => process.argv.includes('--' + k);
if (process.env.TZ !== 'Asia/Dubai') { console.error('Run with TZ=Asia/Dubai (the app works in local days).'); process.exit(2); }
const N = +arg('n', 2000), seed = +arg('seed', 20261214), workers = +arg('workers', Math.max(1, os.cpus().length - 1)), size = +arg('shard', 100), tag = arg('tag', 'pilot');
const opts = { coupling: +arg('coupling', 1), signal: +arg('signal', 1), control: arg('control', 'scheduled'), days: +arg('days', 1095) };
const tmp = path.join(here, 'out', tag), out = path.resolve(root, arg('out', `docs/scenarios/study3y-${tag}`));
fs.mkdirSync(tmp, { recursive: true }); fs.mkdirSync(out, { recursive: true });
// One run must use one version of the app: a fingerprint of every js/ file is kept with the shards.
const jsHash = (() => { const h = crypto.createHash('sha1'), walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((x, y) => (x.name < y.name ? -1 : 1))) { const q = path.join(d, e.name); if (e.isDirectory()) walk(q); else if (e.name.endsWith('.js')) { h.update(e.name); h.update(fs.readFileSync(q)); } } }; walk(path.join(root, 'js')); return h.digest('hex').slice(0, 12); })();
const cfg = JSON.stringify({ N, seed, size, opts, jsHash }), cfgFile = path.join(tmp, 'config.json');
if (fs.existsSync(cfgFile) && fs.readFileSync(cfgFile, 'utf8') !== cfg) { console.error(`tools/study3y/out/${tag} holds shards from a different set-up or a different version of js/ (the app changed since they were made). Delete that folder or use another --tag.`); process.exit(2); }
fs.writeFileSync(cfgFile, cfg);
const shards = []; for (let s = 0, from = 1; from <= N; s++, from += size) shards.push({ shard: s, from, to: Math.min(N, from + size - 1) });
const file = s => path.join(tmp, `shard-${String(s).padStart(5, '0')}.json`), todo = flag('report-only') ? [] : shards.filter(s => !fs.existsSync(file(s.shard)));
console.log(`${N} people, ${shards.length} shards (${shards.length - todo.length} already done), ${workers} workers`);
const t0 = Date.now(); let donePeople = 0, cpuMs = 0; const reached = new Set(); let missing = {};
await new Promise(resolve => {
  let live = 0; if (!todo.length) return resolve();
  for (let w = 0; w < Math.min(workers, todo.length); w++) { live++;
    const wk = new Worker(path.join(here, 'worker.mjs'), { workerData: { coverage: !flag('no-coverage'), plainDates: flag('plain-dates') } });
    const next = () => { const s = todo.shift(); if (s) wk.postMessage({ type: 'run', ...s, seed, opts }); else wk.postMessage({ type: 'stop' }); };
    wk.on('message', m => { if (m.type === 'ready') next();
      else if (m.type === 'shard') { fs.writeFileSync(file(m.shard), JSON.stringify(m.agg)); donePeople += m.agg.people; cpuMs += m.ms; if (!flag('quiet')) process.stdout.write(`\r${donePeople} people, ${(donePeople / ((Date.now() - t0) / 1000)).toFixed(2)} a second   `); next(); }
      else if (m.type === 'bye') { for (const x of m.coverage) reached.add(x); missing = { ...missing, ...m.missing }; wk.terminate(); if (--live === 0) resolve(); } });
    wk.on('error', e => { console.error('\nworker failed:', e); if (--live === 0) resolve(); });
  }
});
const wall = (Date.now() - t0) / 1000;
// Merge every shard (old and new) into one aggregate.
const { newAgg, mergeAgg } = await import('./sim.mjs'); const G = newAgg();
for (const s of shards) if (fs.existsSync(file(s.shard))) mergeAgg(G, JSON.parse(fs.readFileSync(file(s.shard), 'utf8')));
const covFile = path.join(tmp, 'coverage.json'), prev = fs.existsSync(covFile) ? JSON.parse(fs.readFileSync(covFile, 'utf8')) : []; for (const x of prev) reached.add(x); fs.writeFileSync(covFile, JSON.stringify([...reached]));
const timing = donePeople ? { peopleThisRun: donePeople, wallSeconds: +wall.toFixed(1), peoplePerSecond: +(donePeople / wall).toFixed(3), cpuSecondsPerPerson: +(cpuMs / 1000 / donePeople).toFixed(3), workers, cores: os.cpus().length, cpu: os.cpus()[0].model, projectedHoursFor100k: +(100000 / (donePeople / wall) / 3600).toFixed(1) } : null;
const timingFile = path.join(tmp, 'timing.json'); if (timing) fs.writeFileSync(timingFile, JSON.stringify(timing));
const results = { study: 'study3y', tag, at: new Date().toISOString(), people: G.people, plannedPeople: N, jsHash, seed, opts, timing: timing || (fs.existsSync(timingFile) ? JSON.parse(fs.readFileSync(timingFile, 'utf8')) : null), missingModules: missing, n: G.n, h: G.h, samples: G.samples, coverage: coverageTable(path.join(root, 'js'), [...reached]),
  note: 'Invented people. Outcomes depend on the behaviour model written in docs/research/study3y-design-2026-12-14.md and are not a prediction of what real users will achieve.' };
const json = JSON.stringify(results); fs.writeFileSync(path.join(out, 'results.json'), json); fs.writeFileSync(path.join(out, 'report.md'), writeReport(results));
console.log(`\n${G.people} people merged. ${timing ? `${timing.peoplePerSecond} people a second; 100,000 would take about ${timing.projectedHoursFor100k} hours here. ` : ''}results.json ${(json.length / 1e6).toFixed(2)} MB → ${path.relative(root, out)}`);
if (json.length > 5e6) console.error('results.json is over 5 MB');
