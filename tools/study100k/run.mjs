// study100k runner. Resumable, sharded, bounded memory, at most 4 worker processes. Results go OUTSIDE the repo.
//
// Always run with TZ=Asia/Dubai. Defaults: manifest ~/shredbyqk-study100k/manifest.ndjson.gz (locked, read only),
// output ~/shredbyqk-study100k/v2. Commands (tools/study100k/README.md has the full guide):
//   run     --root <build> [--name label] [--evaluator v2|v1] [--set central] [--days 365] [--bseed 20261217]
//           [--n 1000 | --ids QK000001,...] [--workers 4] [--feature k=v,...] [--shard 1000] [--stop-after k]
//   replay  --root <build> --id QK012345 [--evaluator v2] [--set central] [--days 365] [--bseed 20261217]
//   pair    <baselineRoot> <candidateRoot> [--sets neutral,conservative,central,favourable] [--days 365]
//           [--seeds 20261217,20261218,20261219] [--extend-central 1095] [--features all] [--n N] [--workers 4]
//           (also accepted as: run.mjs --pair <baselineRoot> <candidateRoot> ...)
//   verify-manifest                 check the locked manifest against §9/§10 (writes v2/manifest-verification.json)
//   analyze --runs <dir>,<dir> [--pairs a:b,...] [--name report]   tables, CSVs and the offline dashboard
//   manifest                        rebuild a manifest (only into an empty --out; the locked one is never overwritten)
// A run directory is a NAMESPACE: its key hashes source build, evaluator, manifest, flags, model, schema, arm,
// assumption set, behaviour seed, horizon and subset. A stopped run is resumed by the same command; finished shards are
// kept (each written atomically) and a directory holding another set-up is refused.
import { Worker } from 'node:worker_threads';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { buildManifest, coverage, SEED } from './manifest.mjs';
import { jsDigest, loadApp } from './app.mjs';
import { SCHEMA_VERSION, EVALUATOR_VERSION } from './evaluator.mjs';
import { FU_VERSION, FU_SEED } from './followup.mjs';
import { buildIdFrom } from '../../js/build.js';

const here = path.dirname(fileURLToPath(import.meta.url));
let argv = process.argv.slice(2);
if (argv[0] === '--pair') argv = ['pair', ...argv.slice(1)];
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
if (process.env.TZ !== 'Asia/Dubai') { console.error('Run with TZ=Asia/Dubai'); process.exit(2); }
const STUDY = path.join(os.homedir(), 'shredbyqk-study100k');
const OUT = path.resolve(arg('out', path.join(STUDY, 'v2')));
const MAN = path.resolve(arg('manifest', path.join(STUDY, 'manifest.ndjson.gz')));
const MAX_WORKERS = 4, MIN_FREE_GB = 3;
const cmd = argv[0];

export function readManifest(file = MAN) {
  return zlib.gunzipSync(fs.readFileSync(file)).toString('utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
}
const sha = (x, n = 64) => crypto.createHash('sha256').update(x).digest('hex').slice(0, n);
const freeGB = () => { const s = fs.statfsSync(OUT); return (s.bavail * s.bsize) / 1e9; };
const writeAtomic = (f, body) => { const t = f + '.tmp'; fs.writeFileSync(t, body); fs.renameSync(t, f); };
const modelDigest = () => sha(fs.readFileSync(path.join(here, 'model.mjs')), 12);
const evalDigest = ev => sha(fs.readFileSync(path.join(here, ev === 'v1' ? 'sim.mjs' : 'sim2.mjs')) + (ev === 'v1' ? '' : fs.readFileSync(path.join(here, 'evaluator.mjs')) + fs.readFileSync(path.join(here, 'community.mjs')) + fs.readFileSync(path.join(here, 'followup.mjs'))), 12);

/** Exactly n IDs, stratified by family x panel (every stratum in proportion, evenly spaced inside it). */
export function stratified(rows, n) {
  const by = new Map(); rows.forEach((r, i) => { const k = r.family + '|' + r.panel; if (!by.has(k)) by.set(k, []); by.get(k).push(i); });
  const keys = [...by.keys()].sort(), want = keys.map(k => (n * by.get(k).length) / rows.length);
  const take = want.map(Math.floor); let left = n - take.reduce((a, b) => a + b, 0);
  keys.map((k, j) => [want[j] - take[j], j]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, left).forEach(([, j]) => take[j]++);
  const pick = []; keys.forEach((k, j) => { const ix = by.get(k), m = take[j]; for (let q = 0; q < m; q++) pick.push(ix[Math.floor(((q + 0.5) * ix.length) / m)]); });
  return pick.sort((a, b) => a - b);
}

/** Run one namespace. Returns { dir, complete, people, seconds }. */
export async function runOne(o) {
  const evaluator = o.evaluator || 'v2', root = path.resolve(o.root), set = o.set || 'central', days = +(o.days || 365), bseed = +(o.bseed || 20261217);
  const fu = evaluator === 'v1' ? 'off' : o.fu === 'off' ? 'off' : 'on'; // 2.2.0: follow-up probes (followup.mjs); --fu off runs the journey alone
  const feature = o.feature || {}, size = +(o.shard || 1000), workers = Math.min(MAX_WORKERS, +(o.workers || MAX_WORKERS));
  const rows = o.rows || readManifest();
  const manDigest = JSON.parse(fs.readFileSync(path.join(path.dirname(MAN), 'manifest-checks.json'))).digest;
  const js = jsDigest(root), name = o.name || path.basename(root);
  let pick = rows.map((r, i) => i);
  if (o.ids) { const s = new Set(o.ids); pick = pick.filter(i => s.has(rows[i].id)); } else if (o.n) pick = stratified(rows, +o.n);
  const key = { source: { name, js }, evaluator: evaluator === 'v1' ? 'v1:sim.mjs' : 'v2:' + EVALUATOR_VERSION, evaluatorCode: evalDigest(evaluator), manifest: manDigest, flags: feature, model: modelDigest(), schema: evaluator === 'v1' ? 1 : SCHEMA_VERSION, arm: name, set, bseed: evaluator === 'v1' ? null : bseed, days, subset: o.ids ? sha(o.ids.join(','), 12) : o.n ? 'strat' + o.n : 'all', size, ...(fu === 'off' ? {} : { followup: FU_VERSION + '/' + FU_SEED }) };
  const ns = sha(JSON.stringify(key), 10);
  const feat = Object.entries(feature).map(([k, v]) => `${k}-${v}`).join('_');
  const dir = path.join(OUT, 'runs', `${name}-${evaluator}-${set}-${days}${evaluator === 'v1' ? '' : '-s' + bseed}${feat ? '-' + feat : ''}${key.subset === 'all' ? '' : '-' + key.subset}${fu === 'off' && evaluator !== 'v1' ? '-nofu' : ''}-${ns}`);
  fs.mkdirSync(dir, { recursive: true });
  const cfgFile = path.join(dir, 'namespace.json'), cfg = JSON.stringify({ ns, ...key }, null, 1);
  if (fs.existsSync(cfgFile) && fs.readFileSync(cfgFile, 'utf8') !== cfg) throw new Error(`${dir} holds shards from a different set-up`);
  fs.writeFileSync(cfgFile, cfg);
  const shards = []; for (let s = 0; s * size < pick.length; s++) shards.push({ shard: s, idx: pick.slice(s * size, (s + 1) * size) });
  const file = s => path.join(dir, `shard-${String(s).padStart(4, '0')}.ndjson.gz`);
  const progFile = path.join(dir, 'progress.json');
  const prog = fs.existsSync(progFile) ? JSON.parse(fs.readFileSync(progFile, 'utf8')) : { shards: {}, runs: [] };
  prog.build = (() => { try { return buildIdFrom(fs.readFileSync(path.join(root, 'sw.js'), 'utf8')); } catch { return null; } })(); // R2, 18 Dec 2026: one build ID
  const todo = shards.filter(s => !fs.existsSync(file(s.shard)));
  const stopAfter = o.stopAfter != null ? +o.stopAfter : Infinity;
  if (!o.quiet) console.log(`${path.basename(dir)}: ${pick.length} people, ${shards.length} shards (${shards.length - todo.length} done), ${Math.min(workers, todo.length)} workers, ${freeGB().toFixed(1)} GB free`);
  const t0 = Date.now(); let done = 0, crashes = 0, dispatched = 0, stopped = null, peakRss = 0;
  await new Promise(resolve => {
    let live = 0; if (!todo.length) return resolve();
    for (let w = 0; w < Math.min(workers, todo.length); w++) {
      live++; const wk = new Worker(path.join(here, 'worker.mjs'), { workerData: { root, evaluator, fu } });
      const next = () => {
        if (dispatched >= stopAfter) { stopped ||= 'stop-after (test of resume)'; return wk.postMessage({ type: 'stop' }); }
        if (freeGB() < MIN_FREE_GB) { stopped = `free disk under ${MIN_FREE_GB} GB`; return wk.postMessage({ type: 'stop' }); }
        const s = todo.shift(); if (!s) return wk.postMessage({ type: 'stop' });
        dispatched++; wk.postMessage({ type: 'run', shard: s.shard, rows: s.idx.map(i => rows[i]), set, days, feature, bseed });
      };
      wk.on('message', m => {
        if (m.type === 'ready') next();
        else if (m.type === 'shard') {
          const gz = zlib.gzipSync(m.body); writeAtomic(file(m.shard), gz);
          prog.shards[m.shard] = { people: m.people, crashes: m.crashes, harnessErrors: m.harnessErrors, sha: sha(m.body, 16), bytes: gz.length, ms: m.ms };
          peakRss = Math.max(peakRss, process.memoryUsage().rss, m.rss || 0);
          writeAtomic(progFile, JSON.stringify(prog));
          done += m.people; crashes += m.crashes;
          if (!o.quiet) process.stdout.write(`\r${done} people, ${(done / ((Date.now() - t0) / 1000)).toFixed(1)}/s, app exceptions ${crashes}   `);
          next();
        } else if (m.type === 'bye') { wk.terminate(); if (--live === 0) resolve(); }
      });
      wk.on('error', e => { console.error('\nworker failed:', e); if (--live === 0) resolve(); });
    }
  });
  const missing = shards.filter(s => !fs.existsSync(file(s.shard))).map(s => s.shard);
  const people = shards.filter(s => fs.existsSync(file(s.shard))).reduce((a, s) => a + s.idx.length, 0);
  prog.runs.push({ at: new Date().toISOString(), seconds: (Date.now() - t0) / 1000, people: done, peakRssMB: Math.round(peakRss / 1e6), stopped });
  Object.assign(prog, { planned: pick.length, completed: people, pending: pick.length - people, shardsTotal: shards.length, missingShards: missing, complete: !missing.length,
    checksum: missing.length ? null : sha(shards.map(s => prog.shards[s.shard]?.sha || '').join(''), 16), lastCheckpoint: new Date().toISOString(), resume: `TZ=Asia/Dubai node tools/study100k/run.mjs run --root ${root} --name ${name} --evaluator ${evaluator} --set ${set} --days ${days} --bseed ${bseed}${feat ? ' --feature ' + Object.entries(feature).map(([k, v]) => k + '=' + v).join(',') : ''}${o.n ? ' --n ' + o.n : ''}${fu === 'off' && evaluator !== 'v1' ? ' --fu off' : ''}` });
  writeAtomic(progFile, JSON.stringify(prog, null, 1));
  if (!o.quiet) console.log(`\n${path.basename(dir)}: ${missing.length ? missing.length + ' shards missing' + (stopped ? ` (${stopped})` : '') + ' — rerun the same command to resume' : 'complete'} in ${((Date.now() - t0) / 1000).toFixed(0)} s, checksum ${prog.checksum}`);
  return { dir, complete: !missing.length, people, seconds: (Date.now() - t0) / 1000, stopped, checksum: prog.checksum };
}

async function main() {
  if (cmd === 'manifest') {
    if (fs.existsSync(path.join(OUT, 'manifest.ndjson.gz'))) { console.error('refusing to overwrite a manifest; choose an empty --out'); process.exit(2); }
    fs.mkdirSync(OUT, { recursive: true });
    const t = Date.now(); const { rows, checks } = buildManifest(SEED);
    const body = rows.map(r => JSON.stringify(r)).join('\n') + '\n';
    fs.writeFileSync(path.join(OUT, 'manifest.ndjson.gz'), zlib.gzipSync(body));
    fs.writeFileSync(path.join(OUT, 'manifest-checks.json'), JSON.stringify({ seed: SEED, digest: sha(body), builtMs: Date.now() - t, checks, coverage: coverage(rows) }, null, 1));
  } else if (cmd === 'verify-manifest') {
    const { verifyManifest } = await import('./verify.mjs');
    const r = verifyManifest(MAN); fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(path.join(OUT, 'manifest-verification.json'), JSON.stringify(r, null, 1));
    console.log(JSON.stringify({ valid: r.valid, digest: r.digest.slice(0, 16), failures: r.failures }, null, 1));
    if (!r.valid) process.exit(1);
  } else if (cmd === 'replay') {
    const id = arg('id'), root = path.resolve(arg('root')), ev = arg('evaluator', 'v2');
    const row = readManifest().find(r => r.id === id); if (!row) { console.error('no such id'); process.exit(1); }
    const A = await loadApp(root);
    const { simulate } = await import(ev === 'v1' ? './sim.mjs' : './sim2.mjs');
    const o = simulate(row, A, { set: arg('set', 'central'), days: +arg('days', 365), bseed: +arg('bseed', 20261217), feature: parseFeature(arg('feature', '')) });
    console.log(JSON.stringify({ row, result: o }, null, 1));
  } else if (cmd === 'run') {
    const r = await runOne({ root: arg('root'), name: arg('name'), evaluator: arg('evaluator', 'v2'), set: arg('set'), days: arg('days'), bseed: arg('bseed'), n: arg('n'), ids: arg('ids') ? arg('ids').split(',') : null, workers: arg('workers'), feature: parseFeature(arg('feature', '')), shard: arg('shard'), stopAfter: arg('stop-after'), fu: arg('fu', 'on') });
    if (!r.complete) process.exit(3);
  } else if (cmd === 'pair') {
    const base = argv[1], cand = argv[2];
    if (!base || !cand) { console.error('pair <baselineRoot> <candidateRoot> ...'); process.exit(2); }
    const sets = arg('sets', 'neutral,conservative,central,favourable').split(','), days = +arg('days', 365);
    const seeds = arg('seeds', '20261217,20261218,20261219').split(',').map(Number), ext = +arg('extend-central', 0);
    const feats = arg('features', '') === 'all' ? FEATURE_ARMS : arg('features', '') ? arg('features').split(';').map(parseFeature) : [];
    const common = { workers: arg('workers'), n: arg('n'), evaluator: 'v2', fu: arg('fu', 'on') };
    const plan = [];
    for (const [root, nm] of [[base, arg('base-name', 'baseline')], [cand, arg('cand-name', 'candidate')]]) {
      // 2.2.0: the follow-up probes do not read the journey (followup.mjs), so they run once per arm, on the reference
      // run (central, first seed, --days); every other run is the journey alone (namespace suffix -nofu).
      const fuRef = s => (s === 'central' ? common.fu : 'off');
      for (const s of sets) plan.push({ root, name: nm, set: s, days, bseed: seeds[0], fu: fuRef(s) });
      for (const b of seeds.slice(1)) plan.push({ root, name: nm, set: 'central', days, bseed: b, fu: 'off' });
      if (ext) plan.push({ root, name: nm, set: 'central', days: ext, bseed: seeds[0], fu: 'off' });
    }
    for (const f of feats) plan.push({ root: cand, name: arg('cand-name', 'candidate'), set: 'central', days, bseed: seeds[0], feature: f, fu: 'off' });
    const done = [];
    for (const p of plan) { const r = await runOne({ ...common, ...p }); done.push({ ...p, ...r }); if (!r.complete) { console.error(`stopped: ${r.dir} incomplete (${r.stopped || 'see progress.json'}). Rerun the same command to resume.`); break; } }
    fs.writeFileSync(path.join(OUT, `pair-plan-${Date.now()}.json`), JSON.stringify(done, null, 1));
    if (done.length === plan.length && done.every(d => d.complete)) {
      // Analyse two runs at a time (about 0.5 GB of memory per 100,000-person run): one report per matched
      // baseline/candidate pair, and one per feature arm against the candidate's own run with nothing switched off.
      const { analyze } = await import('./analyze.mjs');
      const top = arg('report', 'main-pair'), index = [];
      const isFeat = d => d.feature && Object.keys(d.feature).length;
      const key = d => `${d.set}-${d.days}-s${d.bseed}`;
      const bases = done.filter(d => d.root === base && !isFeat(d));
      for (const b of bases) {
        const c = done.find(d => d.root === cand && !isFeat(d) && key(d) === key(b)); if (!c) continue;
        const name = `${top}/${key(b)}`; await analyze({ out: OUT, runs: [b.dir, c.dir], name }); index.push({ report: name, runs: [b.dir, c.dir] });
      }
      const ref = done.find(d => d.root === cand && !isFeat(d) && d.set === 'central' && d.days === days && d.bseed === seeds[0]);
      for (const f of done.filter(isFeat)) {
        const name = `${top}/feature-${Object.keys(f.feature).join('+')}`; await analyze({ out: OUT, runs: [ref.dir, f.dir], name }); index.push({ report: name, runs: [ref.dir, f.dir] });
      }
      fs.writeFileSync(path.join(OUT, 'reports', top, 'index.json'), JSON.stringify(index, null, 1));
    }
  } else if (cmd === 'analyze') {
    const { analyze } = await import('./analyze.mjs');
    await analyze({ out: OUT, runs: arg('runs').split(',').map(x => path.resolve(OUT, 'runs', x)), pairs: arg('pairs') ? arg('pairs').split(',').map(p => p.split(':')) : null, name: arg('name', 'report') });
  } else { console.error('commands: run | replay | pair | verify-manifest | analyze | manifest'); process.exit(2); }
}
// One-at-a-time feature arms on the candidate (§12): each changes one element; safety and consent stay invariant.
export const FEATURE_ARMS = [{ quickstart: 'off' }, { reminders: 'off' }, { competition: 'off' }, { recognition: 'off' }, { lighter: 'off' }];
// The 13 features of the v300 brief (phase 7), 18 Dec 2026. An arm exists only where the simulator drives real app logic
// that the switch turns off AND the journey model has a pathway from that logic to behaviour. Safety mechanisms (rehab
// guard, safety stops, pain checks, the AI gate, minors' rules) are never switched off by any arm.
export const FEATURE_SUPPORT = [
  { feature: 'wins recognition', arm: { recognition: 'off' }, support: 'supported', why: 'real W.dayWins / recognition judged both ways; off removes the trust effect of seen wins (model pathway: correctWinBoost / falseWinPenalty)' },
  { feature: 'simplified onboarding', arm: null, support: 'unsupported', why: 'signup-draft.js has one route per family; there is no simplified variant in the app to switch to' },
  { feature: 'quick start', arm: { quickstart: 'off' }, support: 'supported', why: 'usage.quickStart / quickstart.js first action on day 0; off removes the day-0 quick action' },
  { feature: 'shorter workouts', arm: { lighter: 'off' }, support: 'supported', why: 'the lighter (adjusted) session the app offers; off turns a would-be adjusted session into a stopped one' },
  { feature: 'missed-session recovery', arm: null, support: 'unsupported', why: 'barrier.js due/proposal/welcomeBack exist, but the simulator does not call them and the model has no evidence-based pathway from an accepted proposal to attendance; adding one would invent the effect' },
  { feature: 'next-session guidance', arm: null, support: 'unsupported', why: 'homeplan/lgnext guidance is not exercised by the simulator; no modelled effect on attendance' },
  { feature: 'optional leaderboard', arm: { competition: 'off' }, support: 'supported', why: 'comprules consent + real leaderboard ranking in the community pass; off makes everyone private' },
  { feature: 'monthly prizes', arm: null, support: 'unsupported', why: 'awards.proposeAwards runs only as an arm-vs-arm proposal (no prize settlement); prizes have no behavioural pathway in the model' },
  { feature: 'reminders', arm: { reminders: 'off' }, support: 'supported', why: 'row.reminders none: no reminder returns and no reminder fatigue (model pathway: reminderReturn / reminderFatigue)' },
  { feature: 'goal maintenance', arm: null, support: 'unsupported', why: 'membership.afterGoal keep/new/finish is called, but maintenance only changes the status label in the model, so an arm would measure nothing' },
  { feature: 'progress reports', arm: null, support: 'unsupported', why: 'report.js summaries are not exercised by the simulator and have no modelled effect' },
  { feature: 'coaching feedback', arm: null, support: 'unsupported', why: 'coach messages are not simulated (no real coach in the loop; AI coaching is not exercised)' },
  { feature: 're-engagement', arm: null, support: 'unsupported', why: 'returns are a model rate (returnPerDay x reminderReturn); barrier.welcomeBack only speaks after the person has returned, so switching it off cannot change who returns' },
];
function parseFeature(s) { return Object.fromEntries((s || '').split(',').filter(Boolean).map(x => x.split('='))); }

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
