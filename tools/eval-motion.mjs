#!/usr/bin/env node
// Movement evaluation on synthetic, labelled sets (tools/lib/motion-synth.mjs) run through the live coach's own code
// (tools/lib/motion-run.mjs). Reports, per exercise and per fault rule:
//   - rep count accuracy (sets counted exactly right; reps over / under),
//   - false alarms on good reps (share of clean reps given any fault), per rule,
//   - recall per fault at mild / moderate / severe, only from camera angles where that fault can be seen,
//   - partial reps (stopped short) correctly not counted or flagged,
//   - the same on ARKit-shaped frames, the tracker table, rehab range tests and the phone-on-limb sensor.
//
//   node tools/eval-motion.mjs                 summary table
//   node tools/eval-motion.mjs --json out.json full results as JSON
//   node tools/eval-motion.mjs --quick         a smaller grid (what tests/motion-eval.test.mjs runs)
//   node tools/eval-motion.mjs --compare docs/motion-eval/baseline.json   before/after table
//
// Synthetic bodies are not real people (see the header of motion-synth.mjs). These numbers say how the rules behave on
// clean geometry plus noise; they are not accuracy figures for real footage.
import { writeFileSync, readFileSync } from 'node:fs';
import { makeSet, BODIES } from './lib/motion-synth.mjs';
import { runSet, scoreSet } from './lib/motion-run.mjs';
import { exFor } from '../js/library.js';
import { evalTracker } from './lib/motion-tracker-eval.mjs';
import { evalRomAsync, evalSensor } from './lib/motion-rehab-eval.mjs';

/* ---------- what is tested ---------- */
// views: camera yaw in degrees (0 = facing the camera, 90 / -90 = side-on from the left / right, 45 = three-quarter).
// faults: kind (motion-synth fault), sev [mild, moderate, severe] in the generator's units, rule ids that should fire,
//         views where the fault can be seen at all from one camera. safety: misses here matter most.
export const PLAN = {
  squat: {
    ex: ['squat', 'gobletSquat'], views: [0, 45, 90, -90],
    faults: [
      { kind: 'valgus', sev: [0.035, 0.06, 0.09], rules: ['sq_valgus'], views: [0, 45], safety: true },
      { kind: 'lean', sev: [12, 20, 30], rules: ['sq_chest'], views: [90, -90] }, // side-on rule: a three-quarter view is judged as front
      { kind: 'heels', sev: [8, 15, 25], rules: ['sq_heels'], views: [90, -90] },
      { kind: 'hipsFirst', sev: [12, 20, 30], rules: ['sq_hips_first'], views: [90, -90] },
      { kind: 'butt', sev: [15, 25, 40], rules: ['sq_round'], views: [90, -90, 0], safety: true, trackers: ['arkit'] }, // needs a spine point (3D)
    ],
    partial: 0.55,
  },
  rdl: {
    ex: ['rdl'], views: [90, -90, 45],
    faults: [
      { kind: 'round', sev: [15, 28, 42], rules: ['rdl_round'], views: [90, -90, 45], safety: true, trackers: ['arkit'] },
      { kind: 'arch', sev: [10, 18, 28], rules: ['rdl_arch'], views: [90, -90] },
      { kind: 'barAway', sev: [0.08, 0.13, 0.2], rules: ['rdl_bar'], views: [90, -90] },
      { kind: 'squatting', sev: [25, 40, 55], rules: ['rdl_squat'], views: [90, -90, 45], orRejected: true }, // a squat is not counted as a hinge rep
    ],
    partial: 0.4,
  },
  lunge: {
    ex: ['reverseLunge'], views: [90, -90],
    faults: [
      { kind: 'lean', sev: [24, 32, 42], rules: ['lu_torso'], views: [90, -90] },
      { kind: 'shortStride', sev: [0.18, 0.26, 0.34], rules: ['lu_stride'], views: [90, -90] },
    ],
    partial: 0.55,
  },
  press: {
    ex: ['press'], views: [0, 20],
    faults: [
      { kind: 'sideLean', sev: [8, 13, 18], rules: ['pr_lean'], views: [0, 20], safety: true },
      { kind: 'uneven', sev: [0.2, 0.3, 0.4], rules: ['pr_even', 'pr_lockout'], views: [0, 20], orRejected: true }, // one arm short: not counted
      { kind: 'stack', sev: [12, 18, 24], rules: ['pr_stack'], views: [0] },
    ],
    partial: 0.5,
  },
  curl: {
    ex: ['curl'], views: [0, 90, -90],
    faults: [
      { kind: 'elbowSwing', sev: [25, 38, 50], rules: ['cu_swing'], views: [90, -90] },
      { kind: 'bodySway', sev: [8, 12, 18], rules: ['cu_body'], views: [90, -90] },
    ],
    partial: 0.5,
  },
  raise: {
    ex: ['lateralRaise'], views: [0],
    faults: [
      { kind: 'tooHigh', sev: [28, 38, 50], rules: ['raise_high'], views: [0] },
    ],
    partial: 0.45,
  },
  row: {
    ex: ['bentRow'], views: [90, -90],
    faults: [
      { kind: 'heave', sev: [16, 22, 30], rules: ['row_body'], views: [90, -90] },
    ],
    partial: 0.4,
  },
  pushUp: {
    ex: ['pushUp'], views: [90, -90],
    faults: [
      { kind: 'sag', sev: [22, 30, 40], rules: ['pu_sag'], views: [90, -90], safety: true },
      { kind: 'pike', sev: [22, 30, 40], rules: ['pu_pike'], views: [90, -90] },
      { kind: 'headDrop', sev: [40, 55, 70], rules: ['pu_head'], views: [90, -90] },
    ],
    partial: 0.45,
  },
  hipThrust: {
    ex: ['hipThrust'], views: [90, -90], startAtBottom: true,
    faults: [
      { kind: 'feetFar', sev: [0.2, 0.3, 0.4], rules: ['ht_feet_far'], views: [90, -90] },
      { kind: 'feetClose', sev: [0.25, 0.32, 0.4], rules: ['ht_feet_close'], views: [90, -90] },
      { kind: 'arch', sev: [10, 18, 28], rules: ['ht_arch'], views: [90, -90] },
    ],
    partial: 0.45,
  },
};
// Camera patterns the generator can't drive yet (reported as not covered): vPull, dip, fly, triExt, calf, kneeExt,
// kneeFlex, plank, torsoCurl, legRaise, olyPull, bench.
export const NOT_COVERED = ['bench', 'vPull', 'dip', 'fly', 'triExt', 'calf', 'kneeExt', 'kneeFlex', 'plank', 'torsoCurl', 'legRaise', 'olyPull'];

const NOISE = {
  clean: { noise: { jitter: 0.003 } },
  noisy: { noise: { jitter: 0.008, vis: 0.06 }, dropouts: { rate: 0.25, len: 5 } },
};
const SEV = ['mild', 'moderate', 'severe'];

/** Conditions for good sets: every view × body × distance × noise (quick: a thinner grid). */
function conditions(views, quick) {
  const out = [], bodies = quick ? ['average', 'tall'] : ['average', 'tall', 'short'];
  for (const yaw of views) for (const body of bodies) for (const dist of quick ? [3.5] : [2.6, 4.5]) for (const n of quick ? ['clean'] : ['clean', 'noisy']) {
    out.push({ yaw, body, dist, n, mirror: false, swap: false });
  }
  if (!quick) for (const yaw of views) { out.push({ yaw, body: 'average', dist: 3.5, n: 'clean', mirror: true, swap: false }); out.push({ yaw, body: 'short', dist: 3.5, n: 'noisy', mirror: false, swap: true }); }
  return out;
}

let seedN = 1;
function runOne(pattern, exId, cond, reps, P, tracker = 'mediapipe') {
  const plan = PLAN[pattern], ex = exFor(exId);
  const set = makeSet({
    pattern, reps, body: BODIES[cond.body], cam: { yaw: cond.yaw, dist: cond.dist, mirror: cond.mirror, height: pattern === 'pushUp' || pattern === 'hipThrust' ? 0.5 : 1.0 },
    ...NOISE[cond.n], seed: seedN++, startAtBottom: plan.startAtBottom, swapSides: cond.swap, tracker,
  });
  return { set, run: runSet(set.frames, ex, { P }) };
}

/** A rep label → what the coach should do. */
const expectFor = rules => rep => {
  if (rep.partial) return { counted: false, partial: true, want: [] };
  return { counted: true, want: rep.fault ? rules : [] };
};

export function evaluate({ quick = false, patterns = Object.keys(PLAN), tracker = 'mediapipe' } = {}) {
  seedN = 1;
  const out = { patterns: {}, rules: {}, faults: [], tracker };
  const ruleStat = id => (out.rules[id] ||= { fired: 0, onGood: 0, tp: 0, fp: 0 });
  for (const pattern of patterns) {
    const plan = PLAN[pattern], P = { counts: 0 };
    const st = out.patterns[pattern] = { sets: 0, exact: 0, expected: 0, counted: 0, over: 0, under: 0, goodReps: 0, goodFlagged: 0, faultsOnGood: {}, partial: 0, partialOk: 0, unsure: 0, byView: {} };
    const addRep = (p, ruleIds) => {
      for (const id of p.faults) { const r = ruleStat(id); r.fired++; if (ruleIds.includes(id)) r.tp++; else r.fp++; }
    };
    // 1. Good sets (5 reps, with a pause at the bottom on one rep and a long rest at the top on another).
    for (const cond of conditions(plan.views, quick)) for (const exId of quick ? plan.ex.slice(0, 1) : plan.ex) {
      const reps = [{}, { pauseBottom: 1.2 }, {}, { pauseTop: 2.5 }, { slow: 1.6 }].map(r => ({ fault: null, ...r }));
      const { set, run } = runOne(pattern, exId, cond, reps, null, tracker);
      const sc = scoreSet(run, set.tl.seg, expectFor([]), { early: plan.startAtBottom });
      st.sets++; st.expected += sc.expected; st.counted += sc.counted;
      if (sc.counted === sc.expected) st.exact++; else if (sc.counted > sc.expected) st.over += sc.counted - sc.expected; else st.under += sc.expected - sc.counted;
      const v = st.byView[cond.yaw] ||= { sets: 0, exact: 0, goodReps: 0, goodFlagged: 0 };
      v.sets++; if (sc.counted === sc.expected) v.exact++;
      for (const p of sc.perRep) if (p.got) {
        st.goodReps++; v.goodReps++; if (p.unsure) st.unsure++;
        if (p.faults.length) { st.goodFlagged++; v.goodFlagged++; for (const id of p.faults) { st.faultsOnGood[id] = (st.faultsOnGood[id] || 0) + 1; ruleStat(id).onGood++; } }
        addRep(p, []);
      }
    }
    // 2. Partial reps: two full reps, then stopping short, then a full rep.
    for (const cond of conditions(plan.views, true)) {
      const reps = [{ fault: null }, { fault: null }, { fault: null, partial: true, depth: plan.partial }, { fault: null, partial: true, depth: plan.partial }, { fault: null }];
      const { set, run } = runOne(pattern, plan.ex[0], cond, reps, null, tracker);
      const sc = scoreSet(run, set.tl.seg, expectFor([]), { early: plan.startAtBottom });
      for (const p of sc.perRep) if (p.rep.partial) { st.partial++; if (!p.got || p.faults.some(id => /depth|short|lockout|low|squeeze|reach|extend/.test(id))) st.partialOk++; }
    }
    // 3. Each fault at each level, from the views where it can be seen.
    for (const f of plan.faults) for (const [li, sev] of f.sev.entries()) {
      const fs = out.faults.find(x => x.pattern === pattern && x.kind === f.kind) || (out.faults.push({ pattern, kind: f.kind, rules: f.rules, safety: !!f.safety, levels: {} }), out.faults.at(-1));
      if (f.trackers && !f.trackers.includes(tracker)) { fs.notObservable = `needs ${f.trackers.join('/')}`; continue; }
      const L = fs.levels[SEV[li]] ||= { reps: 0, hit: 0, counted: 0 };
      for (const cond of conditions(f.views, true).concat(quick ? [] : conditions(f.views, true).map(c => ({ ...c, n: 'noisy', body: 'short' })))) {
        const reps = [0, 1, 2, 3].map(() => ({ fault: { kind: f.kind, sev } }));
        const { set, run } = runOne(pattern, plan.ex[0], cond, reps, null, tracker);
        const sc = scoreSet(run, set.tl.seg, expectFor(f.rules), { early: plan.startAtBottom });
        for (const p of sc.perRep) {
          L.reps++; if (p.got) L.counted++;
          if ((p.got && f.rules.some(id => p.faults.includes(id))) || (!p.got && f.orRejected)) L.hit++;
          if (p.got) addRep(p, f.rules);
        }
      }
    }
  }
  return out;
}

/* ---------- report ---------- */
const pct = (a, b) => (b ? Math.round(1000 * a / b) / 10 : null);
export function summarise(res) {
  const rows = [];
  for (const [k, s] of Object.entries(res.patterns)) rows.push({
    pattern: k, sets: s.sets, countExact: pct(s.exact, s.sets), over: s.over, under: s.under,
    falseAlarm: pct(s.goodFlagged, s.goodReps), partialOk: pct(s.partialOk, s.partial), unsure: pct(s.unsure, s.goodReps),
    topFalse: Object.entries(s.faultsOnGood).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, n]) => `${id} ${pct(n, s.goodReps)}%`).join(', '),
  });
  const faults = res.faults.map(f => ({ pattern: f.pattern, fault: f.kind, rules: f.rules.join('/'), safety: f.safety, note: f.notObservable || '',
    ...Object.fromEntries(SEV.map(l => [l, f.levels[l] ? pct(f.levels[l].hit, f.levels[l].reps) : null])),
    counted: pct(SEV.reduce((a, l) => a + (f.levels[l]?.counted || 0), 0), SEV.reduce((a, l) => a + (f.levels[l]?.reps || 0), 0)) }));
  const rules = Object.entries(res.rules).map(([id, r]) => ({ rule: id, fired: r.fired, precision: pct(r.tp, r.tp + r.fp), onGood: r.onGood })).sort((a, b) => a.rule.localeCompare(b.rule));
  return { rows, faults, rules };
}

function table(rows) {
  if (!rows.length) return '';
  const keys = Object.keys(rows[0]), w = keys.map(k => Math.max(k.length, ...rows.map(r => String(r[k] ?? '–').length)));
  const line = r => keys.map((k, i) => String(r[k] ?? '–').padEnd(w[i])).join('  ');
  return [line(Object.fromEntries(keys.map(k => [k, k]))), ...rows.map(line)].join('\n');
}

async function main() {
  const args = process.argv.slice(2), quick = args.includes('--quick');
  const jsonAt = args.includes('--json') ? args[args.indexOf('--json') + 1] : null;
  const cmpAt = args.includes('--compare') ? args[args.indexOf('--compare') + 1] : null;
  const t0 = Date.now();
  const cam = evaluate({ quick });
  const ar = evaluate({ quick: true, tracker: 'arkit', patterns: ['squat', 'rdl', 'lunge', 'press', 'curl'] });
  const trk = evalTracker();
  const rom = await evalRomAsync({ quick }), sensor = evalSensor({ quick });
  const S = summarise(cam), SA = summarise(ar);
  console.log(`Synthetic movement evaluation (${quick ? 'quick' : 'full'} grid, ${((Date.now() - t0) / 1000).toFixed(1)} s). Not real people: see docs/motion-accuracy.md.\n`);
  console.log('Camera (standard tracker): counting and false alarms on good reps, % of reps\n' + table(S.rows) + '\n');
  console.log('Faults: % of faulty reps flagged by the right rule (only views where it can be seen)\n' + table(S.faults) + '\n');
  console.log('Rules: precision (% of firings on reps that had that fault), firings on good reps\n' + table(S.rules) + '\n');
  console.log('ARKit-shaped frames (quick grid)\n' + table(SA.rows) + '\n' + table(SA.faults) + '\n');
  console.log(`Tracker table: ${trk.ok}/${trk.total} cases match the expected tracker${trk.bad.length ? '; mismatches: ' + trk.bad.slice(0, 8).map(b => b.case).join('; ') : ''}\n`);
  console.log('Rehab range tests (camera): angle error against the true angle, degrees\n' + table(rom.rows) + '\n');
  console.log('Phone-on-limb sensor: angle error against the true angle, degrees\n' + table(sensor.rows) + '\n');
  if (cmpAt) {
    const before = JSON.parse(readFileSync(cmpAt, 'utf8'));
    const B = summarise(before.camera), rows = [];
    for (const r of S.rows) { const b = B.rows.find(x => x.pattern === r.pattern) || {}; rows.push({ pattern: r.pattern, countExact: `${b.countExact ?? '–'} → ${r.countExact}`, falseAlarm: `${b.falseAlarm ?? '–'} → ${r.falseAlarm}`, partialOk: `${b.partialOk ?? '–'} → ${r.partialOk}` }); }
    console.log('Before → after (camera)\n' + table(rows) + '\n');
    const frows = S.faults.map(f => { const b = B.faults.find(x => x.pattern === f.pattern && x.fault === f.fault) || {}; return { pattern: f.pattern, fault: f.fault, mild: `${b.mild ?? '–'} → ${f.mild}`, moderate: `${b.moderate ?? '–'} → ${f.moderate}`, severe: `${b.severe ?? '–'} → ${f.severe}` }; });
    console.log(table(frows) + '\n');
  }
  if (jsonAt) writeFileSync(jsonAt, JSON.stringify({ when: new Date().toISOString(), quick, camera: cam, arkit: ar, tracker: trk, rom, sensor, summary: { camera: S, arkit: SA } }, null, 1));
}

if (import.meta.url === `file://${process.argv[1]}`) main();
