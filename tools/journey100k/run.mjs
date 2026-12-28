#!/usr/bin/env node
// journey100k: the client-journey simulation required by the brief ("Required simulation after the fixes").
//
//   node tools/journey100k/run.mjs run     --root <build> [--n 100000] [--seed 20261219] [--workers 3] [--name x] [--out dir]
//   node tools/journey100k/run.mjs compare <runDirA> <runDirB>
//   node tools/journey100k/run.mjs pair    --base <build> --cand <build> [--n 5000] [--workers 3] [--out dir]
//   node tools/journey100k/run.mjs replay  --root <build> --id J001234 [--seed 20261219]
//
// <build> is any checkout root holding js/ (the baseline worktree, a fix branch, the merged build). Results go to
// --out (default ~/shredbyqk-journey100k/<name>), never into the repository. Each run writes:
//   summary.json      checksum, build digest, per-measure and per-rule denominators/failures, subgroup tables
//   verdicts.ndjson.gz  one line per scenario: id, failed rule ids (for paired comparison)
//   failures.ndjson.gz  every failing scenario: id, index, rules, wanted values, observation (failing seeds)
//   repro.json        one minimised reproduction per failing rule
//   report.md         the tables in plain text
// The checksum covers verdicts only (scenario id, rule id, pass/fail, errors), so two runs of the same build agree
// exactly; it never covers wall-clock values.
import { fork } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { scenarios, scenarioAt, DEFAULT_SEED, GEN_VERSION, FAMILIES } from './generator.mjs';
import { EXP_VERSION as EXP1, MEASURES, expect as expect1 } from './expectations.mjs';
import { EXP_VERSION as EXP2, expect as expect2 } from './expectations-v2.mjs';
// 20 Dec 2026: --exp v2 judges with the approved v2 set (QK decisions A-E); the default stays exp-1. Workers read J100K_EXP.
const V2 = () => process.env.J100K_EXP === 'v2';
const EXP_VERSION_NOW = () => (V2() ? EXP2 : EXP1);
const expectOf = sc => (V2() ? expect2 : expect1)(sc);
import { jsDigest, loadApp } from './app.mjs';
import { runOne } from './runone.mjs';
import { minimise } from './minimise.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const MAX_WORKERS = 3; // the Mac is shared with another long study: never more than three
const BATCH = 200;

function args(argv) { const o = { _: [] }; for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a.startsWith('--')) { const k = a.slice(2); const v = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true; o[k] = v; } else o._.push(a); } return o; }
const gz = (file, lines) => fs.writeFileSync(file, zlib.gzipSync(lines.join('\n') + '\n'));
const readGz = file => zlib.gunzipSync(fs.readFileSync(file)).toString().trim().split('\n').filter(Boolean).map(l => JSON.parse(l));

/** Strata reported for every run (field → function of a scenario). */
export const STRATA = {
  family: s => s.family, sex: s => s.persona.sex, segment: s => s.persona.segment,
  age: s => s.persona.age < 18 ? 'under 18' : s.persona.age < 30 ? '18–29' : s.persona.age < 45 ? '30–44' : s.persona.age < 60 ? '45–59' : '60+',
  language: s => s.persona.lang, home: s => s.persona.home, deviceTz: s => s.persona.tzMode === 'travel' ? 'travel → ' + s.persona.tz : s.persona.tz,
  city: s => s.persona.city, device: s => s.persona.device, wearable: s => s.persona.wearable, connectivity: s => s.persona.conn,
  privateMode: s => (s.persona.private ? 'private' : 'standard'), restriction: s => s.persona.restriction, diet: s => s.persona.diet,
  avoidCount: s => String(Math.min(3, s.persona.avoid.length)) + (s.persona.avoid.length >= 3 ? '+' : ''),
  busy: s => (s.persona.busy ? 'busy' : 'not busy'), stage: s => s.stage, event: s => s.event, dataQuality: s => s.quality,
  hour: s => (s.clock.h < 6 ? '00–05' : s.clock.h < 12 ? '06–11' : s.clock.h < 18 ? '12–17' : s.clock.h < 21 ? '18–20' : '21–23'),
};

async function runBuild({ root, n, seed, workers, out, name }) {
  root = path.resolve(root);
  if (!fs.existsSync(path.join(root, 'js'))) throw new Error('no js/ under ' + root);
  workers = Math.max(1, Math.min(MAX_WORKERS, +workers || MAX_WORKERS));
  fs.mkdirSync(out, { recursive: true });
  const t0 = Date.now();
  const all = [...scenarios(n, seed)];
  // Batches of one time zone each, in index order inside each zone (deterministic regardless of worker timing).
  const byTz = new Map(); for (const sc of all) { if (!byTz.has(sc.persona.tz)) byTz.set(sc.persona.tz, []); byTz.get(sc.persona.tz).push(sc); }
  const batches = []; for (const [tz, xs] of [...byTz].sort()) for (let k = 0; k < xs.length; k += BATCH) batches.push({ tz, scs: xs.slice(k, k + BATCH) });
  const rows = new Array(all.length); const idx = new Map(all.map((s, k) => [s.id, k]));
  let next = 0, done = 0, loadErrors = null;
  await new Promise((resolve, reject) => {
    let live = 0;
    for (let w = 0; w < workers; w++) {
      const cp = fork(path.join(here, 'worker.mjs'), [], { env: { ...process.env, J100K_ROOT: root, TZ: batches[0]?.tz || 'Asia/Dubai' }, stdio: ['ignore', 'ignore', 'inherit', 'ipc'] });
      live++;
      const feed = () => { if (next < batches.length) { const b = batches[next]; cp.send({ type: 'batch', batch: next++, tz: b.tz, scs: b.scs }); } else cp.send({ type: 'exit' }); };
      cp.on('message', m => {
        if (m.type === 'ready') { loadErrors ||= m.errors; feed(); }
        else if (m.type === 'done') { for (const r of m.rows) rows[idx.get(r.id)] = r; done += m.rows.length; if (process.stderr.isTTY || done % 10000 < BATCH) process.stderr.write(`\r${name}: ${done}/${all.length}   `); feed(); }
      });
      cp.on('exit', code => { live--; if (code) reject(new Error('worker exited ' + code)); else if (!live) resolve(); });
    }
  });
  process.stderr.write('\n');
  const secs = (Date.now() - t0) / 1000;
  return summarise({ root, n, seed, workers, out, name, all, rows, loadErrors, secs });
}

function summarise({ root, n, seed, workers, out, name, all, rows, loadErrors, secs }) {
  const hash = crypto.createHash('sha256');
  const measures = Object.fromEntries(Object.keys(MEASURES).map(k => [k, { label: MEASURES[k], evaluations: 0, failures: 0, scenarios: 0, failingScenarios: 0, ce: { evaluations: 0, failures: 0 } }]));
  const rules = {}, strata = Object.fromEntries(Object.keys(STRATA).map(k => [k, {}]));
  const verdicts = [], failures = [];
  let errors = 0, unavailable = 0, failingScenarios = 0, evaluated = 0;
  all.forEach((sc, k) => {
    const r = rows[k];
    if (!r) throw new Error('missing row for ' + sc.id);
    const failed = [];
    if (r.e) { errors++; hash.update(`${sc.id}|E\n`); }
    else if (r.u) { unavailable++; hash.update(`${sc.id}|U|${r.u}\n`); }
    else {
      evaluated++;
      const seenM = new Set(), failM = new Set();
      for (const [id, m, ce, ok, der] of r.v) {
        hash.update(`${sc.id}|${id}|${ok}\n`);
        const R = (rules[id] ||= { measure: m, counterexample: !!ce, derived: !!der, src: expectOf(sc).find(x => x.id === id)?.src, evaluations: 0, failures: 0, family: sc.family });
        R.evaluations++; if (!ok) R.failures++;
        const M = measures[m]; if (ce) { M.ce.evaluations++; if (!ok) M.ce.failures++; } else { M.evaluations++; if (!ok) M.failures++; seenM.add(m); if (!ok) failM.add(m); }
        if (!ok) failed.push(id);
      }
      for (const m of seenM) measures[m].scenarios++;
      for (const m of failM) measures[m].failingScenarios++;
    }
    if (failed.length) failingScenarios++;
    verdicts.push(JSON.stringify(r.e ? { id: sc.id, e: 1 } : r.u ? { id: sc.id, u: 1 } : { id: sc.id, f: failed }));
    if (failed.length || r.e) failures.push(JSON.stringify({ id: sc.id, i: sc.i, family: sc.family, failed, want: r.want, obs: r.obs, error: r.e }));
    const nonCe = (r.v || []).filter(x => !x[2]), ceFail = (r.v || []).some(x => x[2] && !x[3]);
    for (const [axis, f] of Object.entries(STRATA)) {
      const g = (strata[axis][f(sc)] ||= { scenarios: 0, failing: 0, evaluations: 0, failures: 0, ceFailing: 0, errors: 0 });
      g.scenarios++; g.evaluations += nonCe.length; g.failures += nonCe.filter(x => !x[3]).length;
      if (nonCe.some(x => !x[3])) g.failing++; if (ceFail) g.ceFailing++; if (r.e) g.errors++;
    }
  });
  const checksum = hash.digest('hex');
  const summary = { name, generator: GEN_VERSION, expectations: EXP_VERSION_NOW(), seed, n, root, jsDigest: jsDigest(root), workers, seconds: Math.round(secs),
    node: process.version, checksum, scenarios: all.length, distinct: new Set(all.map(s => JSON.stringify([s.family, s.stage, s.persona, s.clock, s.p]))).size,
    evaluated, errors, unavailable, failingScenarios, loadErrors, measures, rules, strata };
  fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify(summary, null, 1));
  gz(path.join(out, 'verdicts.ndjson.gz'), verdicts);
  gz(path.join(out, 'failures.ndjson.gz'), failures);
  return summary;
}

async function minimiseRun(summary, out, seed) {
  const A = await loadApp(summary.root), fails = readGz(path.join(out, 'failures.ndjson.gz'));
  const firstByRule = new Map();
  for (const f of fails) for (const r of f.failed) if (!firstByRule.has(r)) firstByRule.set(r, f.i);
  const repro = {};
  for (const [rule, i] of [...firstByRule].sort()) {
    const sc = scenarioAt(i, seed);
    repro[rule] = minimise(sc, rule, A);
  }
  fs.writeFileSync(path.join(out, 'repro.json'), JSON.stringify(repro, null, 1));
  return repro;
}

const pct = (a, b) => b ? (100 * a / b).toFixed(1) + '%' : '–';
export function reportMd(s, repro = {}) {
  const L = [];
  L.push(`# journey100k run: ${s.name}`, '', `Build: ${s.root} (js digest ${s.jsDigest}) · seed ${s.seed} · ${s.scenarios} scenarios (${s.distinct} distinct) · ${s.workers} workers · ${s.seconds} s · Node ${s.node}`,
    `Checksum (verdicts only): \`${s.checksum}\``, `Evaluated ${s.evaluated} · errors ${s.errors} · not measurable on this build ${s.unavailable} · scenarios with at least one failed rule ${s.failingScenarios} (${pct(s.failingScenarios, s.scenarios)})`, '',
    '## The ten measures', '', '| Measure | Rule checks | Failed | Scenarios checked | Scenarios failing | Counterexample checks | Counterexamples failing |', '|---|---:|---:|---:|---:|---:|---:|');
  for (const [, m] of Object.entries(s.measures)) L.push(`| ${m.label} | ${m.evaluations} | ${m.failures} (${pct(m.failures, m.evaluations)}) | ${m.scenarios} | ${m.failingScenarios} | ${m.ce.evaluations} | ${m.ce.failures} |`);
  L.push('', '## Rules', '', '| Rule | Family | Measure | Kind | Checks | Failed | Source |', '|---|---|---|---|---:|---:|---|');
  for (const [id, r] of Object.entries(s.rules).sort()) L.push(`| ${id} | ${r.family} | ${r.measure} | ${r.counterexample ? 'counterexample' : r.derived ? 'derived' : 'brief'} | ${r.evaluations} | ${r.failures} (${pct(r.failures, r.evaluations)}) | ${r.src || ''} |`);
  L.push('', '## Subgroups', '', 'Scenarios failing = at least one non-counterexample rule failed. Denominator = scenarios in the subgroup.');
  for (const [axis, g] of Object.entries(s.strata)) {
    L.push('', `### ${axis}`, '', '| Value | Scenarios | Failing | Rule checks | Rule failures | Counterexample failing | Errors |', '|---|---:|---:|---:|---:|---:|---:|');
    for (const [v, x] of Object.entries(g).sort((a, b) => b[1].scenarios - a[1].scenarios)) L.push(`| ${v} | ${x.scenarios} | ${x.failing} (${pct(x.failing, x.scenarios)}) | ${x.evaluations} | ${x.failures} | ${x.ceFailing} | ${x.errors} |`);
  }
  if (Object.keys(repro).length) {
    L.push('', '## Minimised reproductions (one per failing rule)', '', 'Replay: `node tools/journey100k/run.mjs replay --root <build> --id <id>` (the full scenario); the minimised form below is the smallest variant the greedy pass found that still fails the same rule.', '');
    for (const [rule, r] of Object.entries(repro)) L.push(`- **${rule}** · ${r.id} · kept: ${r.kept.join(', ') || 'nothing beyond the family'} · wanted ${JSON.stringify(r.want)} · observed ${JSON.stringify(r.obs).slice(0, 220)}`);
  }
  L.push('', 'Retention and goal outcomes are not simulated here; any such figure would be hypothetical.');
  return L.join('\n') + '\n';
}

export function compare(dirA, dirB) {
  const a = JSON.parse(fs.readFileSync(path.join(dirA, 'summary.json'))), b = JSON.parse(fs.readFileSync(path.join(dirB, 'summary.json')));
  if (a.seed !== b.seed || a.n !== b.n || a.generator !== b.generator || (a.expectations || 'journey100k-exp-1') !== (b.expectations || 'journey100k-exp-1')) throw new Error('runs differ in seed, size or generator: not a paired comparison');
  const va = new Map(readGz(path.join(dirA, 'verdicts.ndjson.gz')).map(x => [x.id, x])), vb = readGz(path.join(dirB, 'verdicts.ndjson.gz'));
  const flips = {}; let fixed = 0, broke = 0, same = 0;
  for (const y of vb) {
    const x = va.get(y.id), fa = new Set(x?.f || []), fb = new Set(y.f || []);
    for (const r of fa) if (!fb.has(r)) { (flips[r] ||= { fixed: 0, newFailures: 0 }).fixed++; fixed++; }
    for (const r of fb) if (!fa.has(r)) { (flips[r] ||= { fixed: 0, newFailures: 0 }).newFailures++; broke++; }
    if (fa.size === fb.size && [...fa].every(r => fb.has(r)) && !!x?.e === !!y.e) same++;
  }
  const measures = Object.fromEntries(Object.keys(a.measures).map(k => [k, { label: a.measures[k].label, base: [a.measures[k].failures, a.measures[k].evaluations], cand: [b.measures[k].failures, b.measures[k].evaluations], ceBase: a.measures[k].ce.failures, ceCand: b.measures[k].ce.failures }]));
  return { base: { name: a.name, root: a.root, jsDigest: a.jsDigest, checksum: a.checksum }, cand: { name: b.name, root: b.root, jsDigest: b.jsDigest, checksum: b.checksum },
    identicalVerdicts: a.checksum === b.checksum, scenarios: vb.length, scenariosUnchanged: same, ruleFixes: fixed, ruleNewFailures: broke, flips, measures,
    errors: [a.errors, b.errors], unavailable: [a.unavailable, b.unavailable] };
}

async function main() {
  const o = args(process.argv.slice(2)), cmd = o._[0], seed = +(o.seed || DEFAULT_SEED), n = +(o.n || 100000);
  if (o.exp) { if (!['v1', 'v2'].includes(o.exp)) throw new Error('--exp v1 | v2'); process.env.J100K_EXP = o.exp; } // forked workers inherit it
  const base = o.out || path.join(os.homedir(), 'shredbyqk-journey100k');
  if (cmd === 'run') {
    const name = o.name || `${path.basename(path.resolve(o.root))}-n${n}-s${seed}`, out = path.join(base, name);
    const s = await runBuild({ root: o.root, n, seed, workers: o.workers, out, name });
    const repro = o['no-minimise'] ? {} : await minimiseRun(s, out, seed);
    fs.writeFileSync(path.join(out, 'report.md'), reportMd(s, repro));
    console.log(JSON.stringify({ out, checksum: s.checksum, scenarios: s.scenarios, distinct: s.distinct, failingScenarios: s.failingScenarios, errors: s.errors, unavailable: s.unavailable, seconds: s.seconds }));
  } else if (cmd === 'compare') {
    const c = compare(o._[1], o._[2]); console.log(JSON.stringify(c, null, 1));
  } else if (cmd === 'pair') {
    const tag = o.tag || 'pair', outs = [];
    for (const [k, root] of [['base', o.base], ['cand', o.cand]]) {
      const name = `${tag}-${k}-n${n}-s${seed}`, out = path.join(base, name);
      const s = await runBuild({ root, n, seed, workers: o.workers, out, name });
      fs.writeFileSync(path.join(out, 'report.md'), reportMd(s)); outs.push(out);
    }
    const c = compare(outs[0], outs[1]); fs.writeFileSync(path.join(base, `${tag}-compare-n${n}-s${seed}.json`), JSON.stringify(c, null, 1));
    console.log(JSON.stringify({ base: c.base, cand: c.cand, identicalVerdicts: c.identicalVerdicts, scenariosUnchanged: c.scenariosUnchanged, ruleFixes: c.ruleFixes, ruleNewFailures: c.ruleNewFailures }, null, 1));
  } else if (cmd === 'replay') {
    const i = parseInt(String(o.id).replace(/^J/, ''), 10), sc = scenarioAt(i, seed);
    process.env.TZ = sc.persona.tz;
    const A = await loadApp(path.resolve(o.root));
    console.log(JSON.stringify({ scenario: sc, result: runOne(sc, A) }, null, 1));
  } else {
    console.log('usage: run | compare | pair | replay (see the top of this file)'); process.exitCode = 2;
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
export { FAMILIES };
