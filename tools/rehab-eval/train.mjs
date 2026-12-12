// Trains the on-device rehab form models (js/rehab-model.js) and writes js/rehab-model-weights.js.
// One small logistic regression per exercise, on the same per-frame signals the app collects during a rep
// (frameSignals), from expert-labelled lab reps run through the real rep engine (tools/rehab-eval/eval.mjs).
//
// Honest scoring: every number reported is for people the model never saw. Outer loop: leave one person out.
// Inner loop (5 groups of people, only the training people): picks how to combine model and rules (rules / model /
// stack / or), the regularisation and the threshold. The model shipped is then chosen and fitted on everyone.
//
// Data: UI-PRMD (ODC Public Domain Dedication and Licence) and IntelliRehabDS (CC BY 4.0), both allow commercial use;
// see docs/rehab-model-card.md. Data are not in the repo (size): the prep script and source URLs are in
// docs/rehab-form-vs-trained-2026-12-11.md.
// Run: node tools/rehab-eval/train.mjs [--only key] [--no-write]
import { writeFileSync } from 'node:fs';
import { TASKS, buildRows, fitLR, metrics } from './eval.mjs';
import { repFeatures, featureNames } from '../../js/rehab-model.js';

export const VERSION = 'rehab-form-2026-12-12a';
const args = process.argv.slice(2), only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
// Which lab task trains which exercise. Tasks pooled when they are the same exercise and camera view.
export const SPECS = [
  { key: 'sitToStand', tasks: ['uiprmd-sts'], label: 'Sit to stand (side-on)' },
  { key: 'gobletSquat:side', tasks: ['uiprmd-squat-side'], label: 'Squat (side-on), in a rehab plan' },
  { key: 'gobletSquat:front', tasks: ['uiprmd-squat-front'], label: 'Squat (facing), in a rehab plan' },
  { key: 'reverseLunge', tasks: ['uiprmd-lunge'], label: 'Lunge (side-on), in a rehab plan' },
  { key: 'curl', tasks: ['irds-curl'], label: 'Elbow flexion / curl (side-on), in a rehab plan' },
  { key: 'shoulderAbdRaise', tasks: ['uiprmd-abd-rehab', 'irds-abd-rehab'], label: 'Shoulder side raise (rehab, facing)' },
  { key: 'shoulderScapRaise', tasks: ['uiprmd-scap-rehab'], label: 'Shoulder scaption raise (rehab, facing)' },
  { key: 'shoulderFlexRaise', tasks: ['irds-flex-rehab'], label: 'Shoulder forward raise (rehab, side-on)' },
];
const LAMBDAS = [1, 3, 10, 30], THRS = [0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7], LO = 0.15, HI = 0.85;
const MODES = ['rules', 'model', 'stack', 'or'];

// One decision per rep. rules = the rules' verdict as the established eval scores it (not counted, unsure or any flag =
// not clean). The model only runs on a counted rep with frames; otherwise the rules decide.
function decide(r, mode, p, thr) {
  if (mode === 'rules' || p == null) return { flag: r.rules, unsure: false };
  const unsure = r.rf ? p <= LO : p >= HI;
  const flagged = mode === 'or' ? r.rf || p >= thr : p >= thr;
  return { flag: unsure || flagged ? 1 : 0, unsure }; // "not sure" is never counted clean
}
const X = (r, stack) => (stack ? [...r.x, r.rf] : r.x);
function fitAndPredict(tr, te, lambda, stack) {
  const t = tr.filter(r => r.x);
  if (new Set(t.map(r => r.truth)).size < 2) return te.map(() => null);
  const m = fitLR(t.map(r => X(r, stack)), t.map(r => r.truth), lambda);
  return te.map(r => (r.x ? m.predict(X(r, stack)) : null));
}
function ba(rows, flags) { return metrics(rows.map(r => r.truth), flags).ba; }

// Pick mode, lambda and threshold by cross-validation over groups of people (inside the training people only).
function select(rows, nGroups = 5) {
  const people = [...new Set(rows.map(r => r.subj))].sort(), group = Object.fromEntries(people.map((s, i) => [s, i % nGroups]));
  const P = {}; // P[stack][lambda] = out-of-group probabilities, aligned with rows
  for (const stack of [0, 1]) for (const l of LAMBDAS) {
    const out = new Array(rows.length).fill(null);
    for (let g = 0; g < nGroups; g++) {
      const te = rows.map((r, i) => [r, i]).filter(([r]) => group[r.subj] === g); if (!te.length) continue;
      const ps = fitAndPredict(rows.filter(r => group[r.subj] !== g), te.map(([r]) => r), l, stack);
      te.forEach(([, i], k) => { out[i] = ps[k]; });
    }
    (P[stack] ||= {})[l] = out;
  }
  let best = { mode: 'rules', score: ba(rows, rows.map(r => r.rules)) };
  for (const mode of ['model', 'stack', 'or']) for (const l of LAMBDAS) for (const thr of THRS) {
    const ps = P[mode === 'stack' ? 1 : 0][l];
    const s = ba(rows, rows.map((r, i) => decide(r, mode, ps[i], thr).flag));
    if (s > best.score + 0.005) best = { mode, lambda: l, thr, score: s }; // a model must beat the rules clearly
  }
  return best;
}

function personBoot(rows, a, b, B = 1000) {
  const subs = [...new Set(rows.map(r => r.subj))], by = {}; rows.forEach((r, i) => (by[r.subj] ||= []).push(i));
  let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const d = [];
  for (let k = 0; k < B; k++) {
    const idx = []; for (let j = 0; j < subs.length; j++) idx.push(...by[subs[Math.floor(rnd() * subs.length)]]);
    const rs = idx.map(i => rows[i]);
    d.push(ba(rs, idx.map(i => b[i])) - ba(rs, idx.map(i => a[i])));
  }
  d.sort((x, y) => x - y);
  return [d[Math.floor(0.025 * B)], d[Math.floor(0.975 * B)]];
}

const round = (v, n = 5) => (Number.isFinite(v) ? +v.toPrecision(n) : 0);
export function trainSpec(spec) {
  const rows = [];
  for (const k of spec.tasks) {
    const t = TASKS.find(t => t.key === k), rs = buildRows(t) || [];
    rs.forEach(r => rows.push({ subj: `${t.ds}:${r.subj}`, patient: t.ds === 'irds' && /^2/.test(r.subj), task: k, truth: r.truth,
      rules: r.shred.strictClean ? 0 : 1, rf: r.shred.ruleFlag ? 1 : 0, x: r.shred.rows?.length >= 5 ? repFeatures(r.shred.rows) : null }));
  }
  // Outer: leave one person out, with the whole choice redone inside.
  const people = [...new Set(rows.map(r => r.subj))];
  const final = new Array(rows.length), unsure = new Array(rows.length).fill(false), chosen = {};
  for (const s of people) {
    const tr = rows.filter(r => r.subj !== s), te = rows.map((r, i) => [r, i]).filter(([r]) => r.subj === s);
    const c = select(tr); chosen[c.mode] = (chosen[c.mode] || 0) + 1;
    const ps = c.mode === 'rules' ? te.map(() => null) : fitAndPredict(tr, te.map(([r]) => r), c.lambda, c.mode === 'stack');
    te.forEach(([r, i], k) => { const d = decide(r, c.mode, ps[k], c.thr); final[i] = d.flag; unsure[i] = d.unsure; });
  }
  const rulesFlags = rows.map(r => r.rules);
  const sub = f => { const idx = rows.map((r, i) => i).filter(i => f(rows[i])); const rs = idx.map(i => rows[i]);
    return idx.length && new Set(rs.map(r => r.truth)).size === 2 ? { n: idx.length, rules: metrics(rs.map(r => r.truth), idx.map(i => rulesFlags[i])), combined: metrics(rs.map(r => r.truth), idx.map(i => final[i])) } : null; };
  const report = {
    key: spec.key, label: spec.label, n: rows.length, people: people.length, incorrect: rows.filter(r => r.truth).length,
    withModelInput: rows.filter(r => r.x).length,
    rules: metrics(rows.map(r => r.truth), rulesFlags), combined: metrics(rows.map(r => r.truth), final),
    diffCI: personBoot(rows, rulesFlags, final), unsureShare: unsure.filter(Boolean).length / rows.length, outerChoices: chosen,
    patients: rows.some(r => r.patient) ? sub(r => r.patient) : null,
    byTask: spec.tasks.length > 1 ? Object.fromEntries(spec.tasks.map(k => [k, sub(r => r.task === k)])) : null,
  };
  // The shipped model: chosen and fitted on everyone.
  // Ship a deciding model only if it beat the rules on held-out people; otherwise it runs in the background, logged only.
  const c = report.combined.ba > report.rules.ba ? select(rows) : { mode: 'rules', heldOutNotBetter: true }, t = rows.filter(r => r.x);
  let model = null;
  if (c.mode === 'rules') { // shadow model, logged only: the best plain model, for comparison on phone clips later
    const m = fitLR(t.map(r => r.x), t.map(r => r.truth), 10);
    model = { mode: 'rules', thr: 0.5, lo: LO, hi: HI, rule: false, mu: m.mu.map(v => round(v)), sd: m.sd.map(v => round(v)), b: m.b.map(v => round(v)) };
  } else {
    const stack = c.mode === 'stack', m = fitLR(t.map(r => X(r, stack)), t.map(r => r.truth), c.lambda);
    model = { mode: c.mode, thr: c.thr, lo: LO, hi: HI, lambda: c.lambda, rule: stack, mu: m.mu.map(v => round(v)), sd: m.sd.map(v => round(v)), b: m.b.map(v => round(v)) };
  }
  model.trainedOn = { reps: t.length, people: people.length, tasks: spec.tasks };
  report.shipped = { mode: c.mode, lambda: c.lambda, thr: c.thr, cvScore: c.score, heldOutNotBetter: c.heldOutNotBetter };
  return { report, model };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const out = { version: VERSION, features: featureNames(), models: {} }, reports = [];
  const f = x => (Number.isFinite(x) ? (100 * x).toFixed(0) : '–');
  for (const spec of SPECS) {
    if (only && spec.key !== only) continue;
    const t0 = Date.now(), { report, model } = trainSpec(spec);
    out.models[spec.key] = model; reports.push(report);
    const r = report;
    console.log(`\n== ${r.label} [${r.key}] ${r.n} reps, ${r.people} people, ${r.incorrect} incorrect (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    console.log(`  rules     BA ${f(r.rules.ba)}%  sens ${f(r.rules.sens)}%  spec ${f(r.rules.spec)}%`);
    console.log(`  combined  BA ${f(r.combined.ba)}%  sens ${f(r.combined.sens)}%  spec ${f(r.combined.spec)}%  (gap ${f(r.diffCI[0])} to ${f(r.diffCI[1])}; not sure ${f(r.unsureShare)}%; outer choices ${JSON.stringify(r.outerChoices)})`);
    if (r.patients) console.log(`  patients  rules BA ${f(r.patients.rules.ba)}% → combined ${f(r.patients.combined.ba)}% (n ${r.patients.n})`);
    if (r.byTask) for (const [k, v] of Object.entries(r.byTask)) if (v) console.log(`  ${k}: rules ${f(v.rules.ba)}% → ${f(v.combined.ba)}%`);
    console.log(`  shipped: ${JSON.stringify(r.shipped)}`);
  }
  if (!args.includes('--no-write') && !only) {
    const js = `// Generated by tools/rehab-eval/train.mjs (${VERSION}). Do not edit by hand; retrain instead.\n// Model card: docs/rehab-model-card.md\nexport const REHAB_MODELS = ${JSON.stringify(out)};\n`;
    writeFileSync(new URL('../../js/rehab-model-weights.js', import.meta.url), js);
    writeFileSync(new URL('./train-results.json', import.meta.url), JSON.stringify(reports, null, 1));
    console.log(`\nwrote js/rehab-model-weights.js (${(js.length / 1024).toFixed(1)} KB)`);
  }
}
