// study100k analysis (evaluator v2, 18 Dec 2026): paired tables, bootstrap intervals, status / goal / exit ledgers,
// funnel, feature arms, scoring reconciliation, department accuracy, the CSVs of §16A and an offline dashboard.
// Reads finished run namespaces shard by shard and keeps one compact summary per person (bounded memory).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { U } from '../study3y/rng.mjs';
import { STATUSES, DEPARTMENTS } from './evaluator.mjs';

export const CHECKS = [1, 3, 7, 14, 30, 60, 90, 180, 365, 730, 1095];
const ACTIVE = new Set(['active-plan', 'active-maintenance']);
const BOOT = 1000, BOOT_SEED = 20261218;

/** Read a run directory into compact per-person rows (sorted by id). */
export function loadRun(dir) {
  // Evaluator v1 run folders (the 17 Dec study) have config.json instead of namespace.json; read them as v1.
  const nsFile = path.join(dir, 'namespace.json');
  const ns = fs.existsSync(nsFile) ? JSON.parse(fs.readFileSync(nsFile, 'utf8')) : (c => ({ ns: 'v1-' + c.js, source: { name: c.arm, js: c.js }, evaluator: 'v1:sim.mjs', manifest: c.manifest, flags: c.feature || {}, arm: c.arm, set: c.set, bseed: null, days: c.days, subset: 'all' }))(JSON.parse(fs.readFileSync(path.join(dir, 'config.json'), 'utf8')));
  const prog = JSON.parse(fs.readFileSync(path.join(dir, 'progress.json'), 'utf8')); prog.planned ??= prog.people;
  const rows = [];
  for (const f of fs.readdirSync(dir).filter(f => /^shard-\d+\.ndjson\.gz$/.test(f)).sort()) {
    const body = zlib.gunzipSync(fs.readFileSync(path.join(dir, f))).toString('utf8');
    for (const line of body.split('\n')) if (line) rows.push(compact(JSON.parse(line), ns));
  }
  rows.sort((a, b) => (a.id < b.id ? -1 : 1));
  return { dir, name: path.basename(dir), ns, prog, rows };
}

/** The per-person facts the tables need (works for evaluator v1 and v2 records). */
export function compact(r, ns = {}) {
  const v2 = r.ver === '2.0.0';
  const wk = r.wk || [];
  const diff = (a, b) => wk.filter(w => w[a] !== w[b]);
  const sc = v2 ? {
    incompleteEvents: r.incomplete || 0,
    disputedWeeks: wk.filter(w => w[5] > 0).length,
    flagDays: wk.reduce((a, w) => a + (w[6] || 0), 0),
    flagWeeks: wk.filter(w => w[6] > 0).length,
    v1TotalWeeks: diff(1, 2).length, v1TrainWeeks: diff(3, 4).length, v1TrainPts: wk.reduce((a, w) => a + (w[3] - w[4]), 0), v1TotalPts: wk.reduce((a, w) => a + (w[1] - w[2]), 0),
    v2TotalWeeks: wk.filter(w => w.length > 7 && w[7] !== w[8]).length, v2TotalPts: wk.reduce((a, w) => a + (w.length > 7 ? w[7] - w[8] : 0), 0),
    rankWeeks: r.comp?.v1RankWeeks || 0, awardMonths: r.comp?.v1AwardMonths || 0, awardLost: r.comp?.v1AwardLost || 0, awardGained: r.comp?.v1AwardGained || 0,
    v2RankWeeks: r.comp?.v2RankWeeks || 0, v2AwardMonths: r.comp?.v2AwardMonths || 0, competitor: !!r.comp,
  } : { flagEvents: r.ora?.['score:partial-counted-in-points'] || 0 };
  return {
    id: r.id, family: r.family, panel: r.panel, country: r.country || null, harness: !!r.harnessError,
    st: r.status || {}, s14: r.s14 || r.inactive14 || null, s60: r.s60 || r.inactive60 || null,
    funnel: r.funnel || {}, first24: r.firstActionHours != null && r.firstActionHours <= 24, firstH: r.firstActionHours ?? null,
    goal: r.goal || null, exit: r.exit || null, life: r.life || { returnEvents: r.returns || 0, returner: (r.returns || 0) > 0, everLeft: !!r.exit },
    rec: r.rec || null, ora: r.ora || {}, write: r.write || {}, trace: r.trace || {}, sc, v2, crash: r.crash || 0,
  };
}

const pct = (n, d) => (d ? Math.round((1000 * n) / d) / 10 : null);
const csvCell = v => (v == null ? 'unknown' : typeof v === 'string' && /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : String(v));
const csv = rows => rows.map(r => r.map(csvCell).join(',')).join('\n') + '\n';

// Outcome definitions used by the paired tables (fixed before looking at results).
export const OUTCOMES = {
  'active at horizon': (p, h) => ACTIVE.has(p.st[h]),
  'goal achieved by deadline': p => p.goal?.outcome === 'achieved',
  'early abandonment (not active at day 30)': p => p.funnel?.started === 1 && !ACTIVE.has(p.st[30]) && p.st[30] !== 'graduated' && p.st[30] !== 'paused',
  'maintenance after goal (active at horizon among achievers)': (p, h) => p.goal?.achievedDay != null && (ACTIVE.has(p.st[h]) || p.st[h] === 'graduated'),
};

/** Paired 2x2 for one outcome between two runs on the same IDs, with a paired bootstrap of the difference. */
export function paired(A, B, outcome, horizon, filter = () => true) {
  const f = OUTCOMES[outcome];
  const bi = new Map(B.rows.map((p, i) => [p.id, i]));
  const x = [], y = [];
  for (const p of A.rows) { const j = bi.get(p.id); if (j == null || p.harness || B.rows[j].harness || !filter(p)) continue; x.push(f(p, horizon) ? 1 : 0); y.push(f(B.rows[j], horizon) ? 1 : 0); }
  let both = 0, gained = 0, lost = 0, neither = 0;
  for (let i = 0; i < x.length; i++) { if (x[i] && y[i]) both++; else if (!x[i] && y[i]) gained++; else if (x[i] && !y[i]) lost++; else neither++; }
  const n = x.length, d = n ? (gained - lost) / n : null;
  // Paired bootstrap over matched people (counter-based RNG, fixed seed): resample people, recompute (gained-lost)/n.
  const ds = [];
  if (n) for (let b = 0; b < BOOT; b++) { let g = 0, l = 0; for (let i = 0; i < n; i++) { const k = Math.floor(U(BOOT_SEED, b + 1, i) * n); if (!x[k] && y[k]) g++; else if (x[k] && !y[k]) l++; } ds.push((g - l) / n); }
  ds.sort((a, b) => a - b);
  return { outcome, horizon, n, both, gained, lost, neither, a: both + lost, b: both + gained, diff: d, lo: n ? ds[Math.floor(0.025 * BOOT)] : null, hi: n ? ds[Math.ceil(0.975 * BOOT) - 1] : null, resamples: n ? BOOT : 0 };
}

/** Affected populations for the disputed training eligibility (§9A.3): people, person-weeks and events kept apart. */
export function affectedCounts(rows) {
  const v2 = rows.filter(p => p.v2);
  const c = { people: rows.length };
  c.incompletePeople = v2.filter(p => p.sc.incompleteEvents > 0).length;
  c.incompleteEvents = v2.reduce((a, p) => a + p.sc.incompleteEvents, 0);
  c.flagPeople = v2.filter(p => p.sc.flagDays > 0).length;
  c.flagPersonWeeks = v2.reduce((a, p) => a + p.sc.flagWeeks, 0);
  c.flagDays = v2.reduce((a, p) => a + p.sc.flagDays, 0);
  c.trainDiffPeople = v2.filter(p => p.sc.v1TrainWeeks > 0).length;
  c.trainDiffPersonWeeks = v2.reduce((a, p) => a + p.sc.v1TrainWeeks, 0);
  c.trainDiffPoints = v2.reduce((a, p) => a + p.sc.v1TrainPts, 0);
  c.totalDiffPeople = v2.filter(p => p.sc.v1TotalWeeks > 0).length;
  c.totalDiffPersonWeeks = v2.reduce((a, p) => a + p.sc.v1TotalWeeks, 0);
  c.totalDiffPoints = v2.reduce((a, p) => a + p.sc.v1TotalPts, 0);
  c.competitors = v2.filter(p => p.sc.competitor).length;
  c.rankChangedPeople = v2.filter(p => p.sc.rankWeeks > 0).length;
  c.rankChangedPersonWeeks = v2.reduce((a, p) => a + p.sc.rankWeeks, 0);
  c.awardChangedPeople = v2.filter(p => p.sc.awardMonths > 0).length;
  c.awardChangedPersonMonths = v2.reduce((a, p) => a + p.sc.awardMonths, 0);
  c.awardLostPeople = v2.filter(p => p.sc.awardLost > 0).length;
  c.awardGainedPeople = v2.filter(p => p.sc.awardGained > 0).length;
  c.v2TotalDiffPeople = v2.filter(p => p.sc.v2TotalWeeks > 0).length;
  c.v1FlaggedPeople = rows.filter(p => !p.v2 && p.sc.flagEvents > 0).length; // the old proxy, for v1 records only
  return c;
}

/** Status ledger: exactly one status per person per checkpoint; reconciles to the run's planned total. */
export function statusLedger(run, rule = 28) {
  const key = rule === 14 ? 's14' : rule === 60 ? 's60' : 'st';
  const out = [];
  for (const h of CHECKS.filter(h => h <= run.ns.days)) {
    const m = {}; let unresolved = 0;
    for (const p of run.rows) { const s = p.harness ? 'unknown' : p[key]?.[h]; if (!s) { unresolved++; continue; } m[s] = (m[s] || 0) + 1; }
    out.push({ horizon: h, rule, counts: m, unresolved, total: run.rows.length, planned: run.prog.planned ?? run.rows.length, pending: (run.prog.planned ?? run.rows.length) - run.rows.length });
  }
  return out;
}

function groupBy(rows, keys) { const m = new Map(); for (const p of rows) { const k = keys.map(f => p[f] ?? 'unknown').join('|'); if (!m.has(k)) m.set(k, []); m.get(k).push(p); } return m; }

/** The main entry: write every CSV, study tables and the dashboard into out/reports/<name>/. */
export async function analyze({ out, runs, pairs = null, name = 'report', legacy = null }) {
  const dir = path.join(out, 'reports', name); fs.mkdirSync(dir, { recursive: true });
  const R = runs.map(loadRun);
  const label = r => r.name.replace(/-[0-9a-f]{10}$/, '');
  // Pairs: explicit, else every two runs that differ only in arm (same set, seed, days, features, subset, evaluator).
  const P = pairs ? pairs.map(([a, b]) => [R.find(r => label(r).startsWith(a) || r.name.startsWith(a)), R.find(r => label(r).startsWith(b) || r.name.startsWith(b))]).filter(([a, b]) => a && b)
    : (() => { const k = r => JSON.stringify([r.ns.set, r.ns.bseed, r.ns.days, r.ns.flags, r.ns.subset, r.ns.evaluator]); const out = []; for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) if (k(R[i]) === k(R[j]) && R[i].ns.arm !== R[j].ns.arm) out.push([R[i], R[j]]); return out; })();
  // ---- status-ledger.csv ----
  const sl = [['run', 'build', 'evaluator', 'set', 'seed', 'days', 'features', 'rule_days', 'horizon', 'family', 'panel', 'country', 'status', 'count', 'denominator']];
  for (const r of R) for (const rule of [14, 28, 60]) for (const [g, rows] of groupBy(r.rows, ['family', 'panel', 'country'])) {
    const [family, panel, country] = g.split('|');
    for (const L of statusLedger({ ...r, rows }, rule)) for (const s of [...STATUSES, ...Object.keys(L.counts).filter(s => !STATUSES.includes(s))]) if (L.counts[s]) sl.push([label(r), r.ns.source.name, r.ns.evaluator, r.ns.set, r.ns.bseed, r.ns.days, JSON.stringify(r.ns.flags), rule, L.horizon, family, panel, country, s, L.counts[s], rows.length]);
  }
  fs.writeFileSync(path.join(dir, 'status-ledger.csv'), csv(sl));
  // ---- goals.csv ----
  const gl = [['run', 'family', 'panel', 'country', 'goal_kind', 'outcome', 'barrier', 'app_recognised', 'count', 'denominator']];
  for (const r of R) for (const [g, rows] of groupBy(r.rows, ['family', 'panel', 'country'])) {
    const m = new Map();
    for (const p of rows) { const k = [p.goal?.kind ?? 'none', p.goal?.outcome ?? (p.funnel?.started ? 'no-goal-set' : 'not-started'), p.goal?.barrier ?? '', p.goal?.recognisedDay != null ? 'yes' : p.goal?.what === 'body weight' ? 'no' : 'not-checked'].join('|'); m.set(k, (m.get(k) || 0) + 1); }
    for (const [k, n] of m) gl.push([label(r), ...g.split('|'), ...k.split('|'), n, rows.length]);
  }
  fs.writeFileSync(path.join(dir, 'goals.csv'), csv(gl));
  // ---- exit-reasons.csv: model-only latent reason vs reason the person declared; explicit vs silent ----
  const ex = [['run', 'family', 'panel', 'latent_reason_model_only', 'declared_reason', 'explicit_exit', 'people', 'returners', 'return_events', 'denominator_started']];
  for (const r of R) for (const [g, rows] of groupBy(r.rows, ['family', 'panel'])) {
    const m = new Map(), started = rows.filter(p => p.funnel?.started).length;
    for (const p of rows) if (p.exit) { const k = [p.exit.latent, p.exit.declared ?? 'unknown (not asked or not answered)', p.exit.explicit ? 'yes' : 'no'].join('|'); const v = m.get(k) || [0, 0, 0]; v[0]++; if (p.life?.returner) v[1]++; v[2] += p.life?.returnEvents || 0; m.set(k, v); }
    for (const [k, v] of m) ex.push([label(r), ...g.split('|'), ...k.split('|'), ...v, started]);
  }
  fs.writeFileSync(path.join(dir, 'exit-reasons.csv'), csv(ex));
  // ---- funnel.csv (prior-step denominators) ----
  const fn = [['run', 'family', 'panel', 'country', 'step', 'count', 'prior_step_denominator']];
  for (const r of R) for (const [g, rows] of groupBy(r.rows, ['family', 'panel', 'country'])) {
    const steps = [['exposed', p => true], ['started', p => p.funnel?.started === 1], ['accepted plan', p => p.funnel?.accepted === 1], ['first action within 24 h', p => p.funnel?.accepted === 1 && p.first24], ['active day 7', p => ACTIVE.has(p.st[7])], ['active day 30', p => ACTIVE.has(p.st[30])], ['active day 365', p => ACTIVE.has(p.st[365])]];
    let prior = rows.length;
    // Active-day rows are statuses, not a chain after the first action (people who start late are active too), so
    // their denominator is everyone who started.
    const started = rows.filter(p => p.funnel?.started === 1).length;
    for (const [s, f] of steps) { const n = rows.filter(f).length; fn.push([label(r), ...g.split('|'), s, n, s.startsWith('active') ? started : prior]); if (!s.startsWith('active')) prior = n; }
    fn.push([label(r), ...g.split('|'), 'deferred (not refused)', rows.filter(p => p.funnel?.deferred === 1).length, rows.filter(p => p.funnel?.started === 1).length]);
    fn.push([label(r), ...g.split('|'), 'commit refused then lost', rows.filter(p => p.funnel?.refusedLost === 1).length, rows.filter(p => p.funnel?.started === 1).length]);
  }
  fs.writeFileSync(path.join(dir, 'funnel.csv'), csv(fn));
  // ---- paired tables + uncertainty.csv ----
  const un = [['baseline_run', 'candidate_run', 'panel', 'outcome', 'horizon', 'matched_people', 'baseline_yes', 'candidate_yes', 'stayed_in_both', 'gained_only', 'lost_only', 'inactive_in_both', 'difference_pct_points', 'ci95_lo', 'ci95_hi', 'bootstrap_resamples']];
  const pairTables = [];
  for (const [a, b] of P) for (const panel of ['all', 'ordinary', 'stress']) for (const o of Object.keys(OUTCOMES)) {
    const h = Math.min(a.ns.days, b.ns.days);
    const t = paired(a, b, o, h, panel === 'all' ? () => true : p => p.panel === panel);
    const fmt = x => (x == null ? null : Math.round(x * 10000) / 100);
    un.push([label(a), label(b), panel, o, h, t.n, t.a, t.b, t.both, t.gained, t.lost, t.neither, fmt(t.diff), fmt(t.lo), fmt(t.hi), t.resamples]);
    pairTables.push({ ...t, runA: label(a), runB: label(b), panel });
  }
  fs.writeFileSync(path.join(dir, 'uncertainty.csv'), csv(un));
  // ---- features.csv: one-at-a-time arms vs the same build's arm with nothing switched off ----
  const fe = [['feature_arm', 'reference_run', 'outcome', 'horizon', 'matched_people', 'gained_only', 'lost_only', 'difference_pct_points', 'ci95_lo', 'ci95_hi']];
  for (const r of R.filter(r => Object.keys(r.ns.flags || {}).length)) {
    const ref = R.find(q => q.ns.arm === r.ns.arm && q.ns.set === r.ns.set && q.ns.bseed === r.ns.bseed && q.ns.days === r.ns.days && !Object.keys(q.ns.flags || {}).length && q.ns.subset === r.ns.subset);
    if (!ref) continue;
    for (const o of Object.keys(OUTCOMES)) { const t = paired(ref, r, o, r.ns.days); fe.push([label(r), label(ref), o, r.ns.days, t.n, t.gained, t.lost, ...[t.diff, t.lo, t.hi].map(x => (x == null ? null : Math.round(x * 10000) / 100))]); }
  }
  fs.writeFileSync(path.join(dir, 'features.csv'), csv(fe));
  // ---- scoring-reconciliation.csv ----
  const srec = [['run', 'measure', 'unit', 'count', 'note']];
  const NOTE = {
    incompletePeople: 'people with at least one unfinished strength or rehab session (truth)', incompleteEvents: 'unfinished sessions (events)',
    flagPeople: 'people with a day where dayEvidence().training.met was true on an unfinished-session day (the old proxy)', flagPersonWeeks: 'person-weeks with such a flag', flagDays: 'flag days (events)',
    trainDiffPeople: 'people with a nonzero weekly training-points difference (real weekScore, paired replay)', trainDiffPersonWeeks: 'person-weeks with a training-points difference', trainDiffPoints: 'sum of training-point differences (signed)',
    totalDiffPeople: 'people with a nonzero weekly total difference', totalDiffPersonWeeks: 'person-weeks with a total difference', totalDiffPoints: 'sum of total-point differences (signed)',
    competitors: 'opted-in competitors in synthetic communities', rankChangedPeople: 'competitors whose weekly rank changed', rankChangedPersonWeeks: 'competitor-weeks with a rank change',
    awardChangedPeople: 'competitors whose monthly award proposal changed', awardChangedPersonMonths: 'competitor-months with a changed proposal', awardLostPeople: 'would lose a proposed award without the disputed sets', awardGainedPeople: 'would gain a proposed award without the disputed sets',
    v2TotalDiffPeople: 'people with a total difference under the proposed v2 rule (only builds that expose SCORING)', v1FlaggedPeople: 'old evaluator: people flagged by the proxy (v1 records only)', people: 'people in the run',
  };
  for (const r of R) for (const [k, v] of Object.entries(affectedCounts(r.rows))) srec.push([label(r), k, /Weeks$/.test(k) ? 'person-weeks' : /Months$/.test(k) ? 'person-months' : /Events$|Days$/.test(k) ? 'events' : /Points$/.test(k) ? 'points' : 'people', v, NOTE[k] || '']);
  if (legacy) for (const [k, v] of Object.entries(legacy.scoring || {})) srec.push(['old report (v1, 17 Dec)', k, 'people', v, 'as published; activity flag, not a points change']);
  fs.writeFileSync(path.join(dir, 'scoring-reconciliation.csv'), csv(srec));
  // ---- department-accuracy.csv ----
  const da = [['run', 'department', 'module', 'reference', 'injected_fixture', 'decisions_executed', 'disagreements_with_reference', 'agreement_pct', 'note']];
  for (const r of R) for (const d of DEPARTMENTS) {
    let n = 0, bad = 0; for (const p of r.rows) { const t = p.trace?.[d.dept]; if (t) { n += t[0]; bad += t[1]; } }
    if (d.dept === 'awards') { // run in the community pass; compared arm against arm, with no independent prize reference
      const m = r.rows.filter(p => p.sc?.competitor).length;
      da.push([label(r), d.dept, d.module, 'arm-vs-arm only', 'yes', r.rows[0]?.v2 ? m : 'not traced by evaluator v1', null, null, `${d.task}; executed for ${m} opted-in people (count is people, not decisions); no independent reference, so agreement is not scored`]);
      continue;
    }
    da.push([label(r), d.dept, d.module, d.reference, d.injected ? 'yes' : 'no', r.rows[0]?.v2 ? n : 'not traced by evaluator v1', r.rows[0]?.v2 ? bad : null, r.rows[0]?.v2 && n ? pct(n - bad, n) : null, d.task]);
  }
  fs.writeFileSync(path.join(dir, 'department-accuracy.csv'), csv(da));
  // ---- recognition.csv (both directions; generated / visible / acknowledged) ----
  const rc = [['run', 'activity', 'true_outcome', 'class', 'count']];
  for (const r of R) { const m = {}; for (const p of r.rows) for (const [k, v] of Object.entries(p.rec || {})) m[k] = (m[k] || 0) + v; for (const [k, v] of Object.entries(m).sort()) { const parts = k.split(':'); rc.push([label(r), ...(parts.length === 3 ? parts : [parts[1], '', parts[0]]), v]); } }
  fs.writeFileSync(path.join(dir, 'recognition.csv'), csv(rc));
  // ---- dashboard data + lookup + html ----
  writeDashboard(dir, R, pairTables, label);
  const summary = { name, at: new Date().toISOString(), runs: R.map(r => ({ run: label(r), ns: r.ns, people: r.rows.length, planned: r.prog.planned, complete: r.prog.complete, harnessErrors: r.rows.filter(p => p.harness).length, appExceptions: r.rows.reduce((a, p) => a + p.crash, 0), affected: affectedCounts(r.rows), ledger365: statusLedger(r).find(x => x.horizon === Math.min(365, r.ns.days)) })), pairs: pairTables };
  fs.writeFileSync(path.join(dir, 'summary.json'), JSON.stringify(summary, null, 1));
  return { dir, summary };
}

/** Offline dashboard: dashboard.html + dashboard-data.js (aggregates) + lookup-*.js (exact ID lookup). No network. */
function writeDashboard(dir, R, pairTables, label) {
  // Aggregates keyed by run x horizon x family x panel x country: status counts (28-day rule), goal outcomes, exits.
  const agg = [];
  for (const r of R) for (const [g, rows] of groupBy(r.rows, ['family', 'panel', 'country'])) {
    const [family, panel, country] = g.split('|');
    for (const h of CHECKS.filter(h => h <= r.ns.days)) {
      const st = {}; for (const p of rows) { const s = p.harness ? 'unknown' : p.st[h] ?? 'unknown'; st[s] = (st[s] || 0) + 1; }
      agg.push({ run: label(r), build: r.ns.source.name, set: r.ns.set, seed: r.ns.bseed, ev: r.ns.evaluator, h, family, panel, country, n: rows.length, st });
    }
  }
  const goals = [];
  for (const r of R) for (const [g, rows] of groupBy(r.rows, ['family', 'panel', 'country'])) { const [family, panel, country] = g.split('|'); const o = {}; for (const p of rows) { const k = p.goal?.outcome ?? (p.funnel?.started ? 'no goal set' : 'not started'); o[k] = (o[k] || 0) + 1; } goals.push({ run: label(r), set: r.ns.set, family, panel, country, n: rows.length, o }); }
  const data = { generated: new Date().toISOString(), runs: R.map(r => ({ run: label(r), build: r.ns.source.name, js: r.ns.source.js, set: r.ns.set, seed: r.ns.bseed, days: r.ns.days, ev: r.ns.evaluator, flags: r.ns.flags, people: r.rows.length, planned: r.prog.planned })), agg, goals, pairs: pairTables, statuses: STATUSES };
  fs.writeFileSync(path.join(dir, 'dashboard-data.js'), 'window.STUDY=' + JSON.stringify(data) + ';\n');
  // Exact ID lookup: one compact line per person per run, split in 10 files by the last digit (loaded on demand).
  // Compact: [family, panel, country, per run [status letters (one per checkpoint, '-' = none), goal, exit, returns]].
  const parts = Array.from({ length: 10 }, () => ({})), SL = 'abcdefghijklmnop';
  R.forEach((r, ri) => { for (const p of r.rows) { const b = parts[+p.id.slice(-1)]; const e = (b[p.id] ||= [p.family, p.panel, p.country, []]);
    e[3][ri] = [CHECKS.map(h => { const k = STATUSES.indexOf(p.st[h]); return p.st[h] == null ? '-' : k < 0 ? '?' : SL[k]; }).join(''), p.goal?.outcome ?? (p.funnel?.started ? 'no goal set' : 'not started'), p.exit ? `${p.exit.explicit ? 'explicit' : 'silent'} d${p.exit.day}${p.exit.declared ? ' ' + p.exit.declared : ''}` : null, p.life?.returnEvents ?? null]; } });
  const meta = { runs: R.map(label), checks: CHECKS, statuses: STATUSES };
  parts.forEach((b, i) => fs.writeFileSync(path.join(dir, `lookup-${i}.js`), `window.LOOKUP=window.LOOKUP||{};window.LOOKUP.meta=${JSON.stringify(meta)};window.LOOKUP[${i}]=` + JSON.stringify(b) + ';\n'));
  fs.writeFileSync(path.join(dir, 'dashboard.html'), DASHBOARD_HTML);
}

const DASHBOARD_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'">
<title>Shred 100,000-person study</title>
<style>
body{font:15px/1.45 -apple-system,system-ui,sans-serif;margin:0;color:#1d1d1f;background:#fafafa}
header{padding:16px;background:#fff;border-bottom:1px solid #ddd}h1{font-size:20px;margin:0 0 4px}
.note{color:#6e6e73;font-size:13px}main{padding:12px;max-width:1100px;margin:auto}
.filters{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin:12px 0}
label{font-size:12px;color:#6e6e73;display:block}select,input{width:100%;font-size:15px;padding:6px;border:1px solid #ccc;border-radius:6px;box-sizing:border-box}
table{border-collapse:collapse;width:100%;background:#fff;margin:8px 0 16px}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #eee;font-variant-numeric:tabular-nums}
th{font-size:12px;color:#6e6e73;font-weight:600}td.n{text-align:right}.card{background:#fff;border:1px solid #e5e5e5;border-radius:10px;padding:12px;margin:12px 0}
.wrap{overflow-x:auto}@media(max-width:600px){body{font-size:14px}th,td{padding:5px}}
</style></head><body>
<header><h1>Shred 100,000-person study (synthetic)</h1><div class="note">Modelled scenarios, not predictions. Every percentage shows its count and denominator. "unknown" is never shown as zero. Works offline; it loads only the files beside it.</div></header>
<main>
<div class="filters">
<div><label for="f-run">Build and run</label><select id="f-run"></select></div>
<div><label for="f-h">Horizon (day)</label><select id="f-h"></select></div>
<div><label for="f-set">Assumption set</label><select id="f-set"></select></div>
<div><label for="f-fam">Family</label><select id="f-fam"></select></div>
<div><label for="f-panel">Panel</label><select id="f-panel"></select></div>
<div><label for="f-c">Market</label><select id="f-c"></select></div>
</div>
<div class="card"><h2 style="font-size:17px;margin:0">Status at the horizon</h2><div class="note" id="den"></div><div class="wrap"><table id="t-status"></table></div></div>
<div class="card"><h2 style="font-size:17px;margin:0">Goal outcome</h2><div class="wrap"><table id="t-goal"></table></div></div>
<div class="card"><h2 style="font-size:17px;margin:0">Paired comparisons (same people in both arms)</h2><div class="note">Gained only = active in the second arm only; lost only = the reverse. 95% interval from 1,000 paired bootstrap resamples of matched people.</div><div class="wrap"><table id="t-pairs"></table></div></div>
<div class="card"><h2 style="font-size:17px;margin:0">Look up one person</h2><label for="f-id">Exact ID, e.g. QK000123</label><input id="f-id" autocomplete="off" placeholder="QK000123"><div class="wrap"><table id="t-id"></table></div></div>
</main>
<script src="dashboard-data.js"></script>
<script>
const D=window.STUDY,$=id=>document.getElementById(id),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const uniq=a=>[...new Set(a)];const opt=(el,vals,all)=>{el.innerHTML=(all?'<option value="*">All</option>':'')+vals.map(v=>'<option>'+esc(v)+'</option>').join('')};
opt($('f-run'),uniq(D.runs.map(r=>r.run)));opt($('f-set'),uniq(D.runs.map(r=>r.set)),1);opt($('f-fam'),uniq(D.agg.map(a=>a.family)).sort(),1);opt($('f-panel'),['ordinary','stress'],1);opt($('f-c'),uniq(D.agg.map(a=>a.country)).sort(),1);
const fmt=(n,d)=>d?(n.toLocaleString()+' of '+d.toLocaleString()+' ('+(Math.round(1000*n/d)/10)+'%)'):'unknown (no denominator)';
function hs(){const r=$('f-run').value;opt($('f-h'),uniq(D.agg.filter(a=>a.run===r).map(a=>a.h)).sort((a,b)=>a-b));const o=[...$('f-h').options];const k=o.find(x=>x.value==='365');if(k)$('f-h').value='365';}
function pick(a){const f=(id,k)=>$(id).value==='*'||String(a[k])===$(id).value;return a.run===$('f-run').value&&f('f-fam','family')&&f('f-panel','panel')&&f('f-c','country')&&f('f-set','set');}
function draw(){const h=+$('f-h').value,rows=D.agg.filter(a=>pick(a)&&a.h===h);const n=rows.reduce((s,a)=>s+a.n,0),st={};rows.forEach(a=>{for(const[k,v]of Object.entries(a.st))st[k]=(st[k]||0)+v});
$('den').textContent='Denominator: '+n.toLocaleString()+' synthetic people in this selection'+(n?'':' — nothing matches, so every figure is unknown');
$('t-status').innerHTML='<tr><th>Status</th><th>People</th></tr>'+uniq([...D.statuses,...Object.keys(st)]).map(s=>'<tr><td>'+esc(s)+'</td><td class="n">'+(n?fmt(st[s]||0,n):'unknown')+'</td></tr>').join('');
const g=D.goals.filter(pick),gn=g.reduce((s,a)=>s+a.n,0),go={};g.forEach(a=>{for(const[k,v]of Object.entries(a.o))go[k]=(go[k]||0)+v});
$('t-goal').innerHTML='<tr><th>Outcome</th><th>People</th></tr>'+Object.keys(go).sort().map(k=>'<tr><td>'+esc(k)+'</td><td class="n">'+fmt(go[k],gn)+'</td></tr>').join('');
const ps=D.pairs.filter(p=>(p.runA===$('f-run').value||p.runB===$('f-run').value)&&($('f-panel').value==='*'?p.panel==='all':p.panel===$('f-panel').value));
$('t-pairs').innerHTML='<tr><th>First arm</th><th>Second arm</th><th>Outcome</th><th>Both</th><th>Gained only</th><th>Lost only</th><th>Neither</th><th>Difference (95% CI)</th></tr>'+ps.map(p=>'<tr><td>'+esc(p.runA)+'</td><td>'+esc(p.runB)+'</td><td>'+esc(p.outcome)+' (day '+p.horizon+')</td><td class="n">'+p.both.toLocaleString()+'</td><td class="n">'+p.gained.toLocaleString()+'</td><td class="n">'+p.lost.toLocaleString()+'</td><td class="n">'+p.neither.toLocaleString()+'</td><td class="n">'+(p.diff==null?'unknown':((p.diff*100).toFixed(2)+' pts ('+(p.lo*100).toFixed(2)+' to '+(p.hi*100).toFixed(2)+'), n='+p.n.toLocaleString()))+'</td></tr>').join('');}
function look(){const id=$('f-id').value.trim().toUpperCase();if(!/^QK\\d{6}$/.test(id)){$('t-id').innerHTML='';return;}const b=+id.slice(-1);const show=()=>{const L=window.LOOKUP,M=L.meta,p=(L[b]||{})[id];const st=s=>[...s].map((c,i)=>c==='-'?'':'day '+M.checks[i]+': '+(c==='?'?'unknown':M.statuses['abcdefghijklmnop'.indexOf(c)])).filter(Boolean).join('; ');
$('t-id').innerHTML=p?('<tr><th colspan=2>'+esc(id)+' — '+esc(p[0])+', '+esc(p[1])+', '+esc(p[2]??'unknown')+'</th></tr>'+p[3].map((x,ri)=>x?'<tr><td>'+esc(M.runs[ri])+'</td><td>'+esc(st(x[0])||'unknown')+'<br>goal '+esc(x[1]??'unknown')+' · exit '+esc(x[2]??'none recorded')+' · return events '+esc(x[3]??'unknown')+'</td></tr>':'').join('')):'<tr><td>Not in these runs.</td></tr>'};
if(window.LOOKUP&&window.LOOKUP[b])return show();const s=document.createElement('script');s.src='lookup-'+b+'.js';s.onload=show;document.head.appendChild(s);}
['f-run'].forEach(i=>$(i).addEventListener('change',()=>{hs();draw()}));['f-h','f-set','f-fam','f-panel','f-c'].forEach(i=>$(i).addEventListener('change',draw));$('f-id').addEventListener('input',look);hs();draw();
</script></body></html>
`;
