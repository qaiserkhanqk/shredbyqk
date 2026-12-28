// study100k §13A: reconcile the 17 Dec founder report by ID (18 Dec 2026). Reads the published evaluator-v1 runs
// (read only) and the evaluator-v2 runs on the same frozen builds, and returns every figure side by side with its
// denominator. Usage:
//   TZ=Asia/Dubai node tools/study100k/reconcile.mjs --old <v1BaselineDir>,<v1CandidateDir> --new <v2BaselineDir>,<v2CandidateDir> [--out file.json]
import fs from 'node:fs';
import { loadRun, paired, affectedCounts } from './analyze.mjs';

const sum = (rows, f) => rows.reduce((a, p) => a + (f(p) || 0), 0);
const cnt = (rows, f) => rows.filter(f).length;
// Reads evaluator 2.0 status names (left / inactive-no-exit); 2.1.0 runs use analyze.mjs (exit-people.csv) instead.
const ACTIVE = s => s === 'active-plan' || s === 'active-maintenance';

export function figures(run) {
  const R = run.rows, v2 = R[0]?.v2;
  const recSum = re => sum(R, p => Object.entries(p.rec || {}).reduce((a, [k, v]) => a + (re.test(k) ? v : 0), 0));
  return {
    people: R.length,
    started: cnt(R, p => p.funnel?.started === 1),
    accepted: cnt(R, p => p.funnel?.accepted === 1),
    commitRefused: cnt(R, p => p.ora['ok:commit-refused-with-reason'] || p.ora['defect:commit-refused-silently']),
    first24: cnt(R, p => p.funnel?.accepted === 1 && p.first24),
    firstAny: cnt(R, p => p.firstH != null),
    activeDay1: cnt(R, p => ACTIVE(p.st[1])),
    // Recognition. v1: what the old oracle counted. v2: the two-way confusion table.
    falseCompletion: v2 ? recSum(/:FP$/) : sum(R, p => (p.ora['defect:partial-counted-complete'] || 0) + (p.ora['defect:run-counted-as-strength'] || 0)),
    falseCompletionPeople: v2 ? cnt(R, p => Object.keys(p.rec || {}).some(k => /:FP$/.test(k))) : cnt(R, p => p.ora['defect:partial-counted-complete'] || p.ora['defect:run-counted-as-strength']),
    trueRecognised: v2 ? recSum(/:TP$/) : sum(R, p => p.ora['ok:completion-recognised']),
    missedWins: v2 ? recSum(/:FN$/) : sum(R, p => p.ora['defect:completion-missed']),
    runsAsStrength: v2 ? recSum(/^run[^:]*:completed:FP$/) : sum(R, p => p.ora['defect:run-counted-as-strength']),
    runsJudged: v2 ? recSum(/^run[^:]*:/) : sum(R, p => (p.ora['defect:run-counted-as-strength'] || 0) + (p.ora['ok:run-not-strength'] || 0)),
    suppMisread: cnt(R, p => p.ora['defect:supp-amount-misread']), suppRead: cnt(R, p => p.ora['ok:supp-amount-read'] || p.ora['ok:supp-asked-to-correct'] || p.ora['defect:supp-amount-misread']),
    suppMissedWarning: cnt(R, p => p.ora['unsafe:supp-upper-limit-missed']), suppFalseWarning: cnt(R, p => p.ora['defect:supp-false-warning']),
    // Scoring: the proxy vs the verified differences.
    ...(v2 ? affectedCounts(R) : { flaggedPeople: cnt(R, p => p.sc.flagEvents > 0), flagEvents: sum(R, p => p.sc.flagEvents) }),
    // Goals.
    goalOnTime: cnt(R, p => p.goal?.outcome === 'achieved'), goalLate: cnt(R, p => p.goal?.outcome === 'achieved-late'),
    goalOnTimeOutcome: cnt(R, p => p.goal?.outcome === 'achieved' && p.goal?.kind === 'outcome'), goalOnTimeBehaviour: cnt(R, p => p.goal?.outcome === 'achieved' && p.goal?.kind === 'behaviour'),
    goalRecognised: cnt(R, p => p.goal?.recognisedDay != null), goalWeightAchievers: cnt(R, p => p.goal?.achievedDay != null && p.goal?.what === 'body weight'),
    unsuitableTarget: cnt(R, p => p.goal?.barrier === 'unsuitable-initial-target'),
    // Exits and returns.
    leavers: cnt(R, p => p.exit), explicitLeavers: cnt(R, p => p.exit?.explicit), returners: cnt(R, p => p.life?.returner), returnEvents: sum(R, p => p.life?.returnEvents),
    left365: cnt(R, p => p.st[365] === 'left'), inactive365: cnt(R, p => p.st[365] === 'inactive-no-exit'), active365: cnt(R, p => ACTIVE(p.st[365])),
    graduated365: cnt(R, p => p.st[365] === 'graduated'), paused365: cnt(R, p => p.st[365] === 'paused'), unknown365: cnt(R, p => p.st[365] === 'unknown'),
  };
}

/** Follow the people the old baseline blocked at sign-up through the candidate (§13A row 4), by ID. */
export function followBlocked(base, cand) {
  const ids = new Set(base.rows.filter(p => p.ora['ok:commit-refused-with-reason'] || p.ora['defect:commit-refused-silently']).map(p => p.id));
  const C = new Map(cand.rows.map(p => [p.id, p])), B = new Map(base.rows.map(p => [p.id, p]));
  const step = f => ({ base: [...ids].filter(i => f(B.get(i))).length, cand: [...ids].filter(i => C.get(i) && f(C.get(i))).length });
  const all = (f) => { let g = 0, l = 0; for (const p of base.rows) { const q = C.get(p.id); if (!q) continue; const a = !!f(p), b = !!f(q); if (b && !a) g++; if (a && !b) l++; } return { gained: g, lost: l }; };
  return { blockedInBaseline: ids.size, accepted: step(p => p.funnel?.accepted === 1), firstAction: step(p => p.firstH != null), first24: step(p => p.funnel?.accepted === 1 && p.first24),
    everyoneAccepted: all(p => p.funnel?.accepted === 1), everyoneFirstAction: all(p => p.firstH != null) };
}

if (process.argv[1] && process.argv[1].endsWith('reconcile.mjs')) {
  const arg = k => { const i = process.argv.indexOf('--' + k); return i < 0 ? null : process.argv[i + 1]; };
  const [ob, oc] = arg('old').split(',').map(loadRun), [nb, nc] = arg('new').split(',').map(loadRun);
  const out = {
    old: { baseline: figures(ob), candidate: figures(oc) }, new: { baseline: figures(nb), candidate: figures(nc) },
    pairsOld: paired(ob, oc, 'active at horizon', 365), pairsNew: paired(nb, nc, 'active at horizon', 365),
    goalPairsOld: paired(ob, oc, 'goal achieved by deadline', 365), goalPairsNew: paired(nb, nc, 'goal achieved by deadline', 365),
    blockedOld: followBlocked(ob, oc), blockedNew: followBlocked(nb, nc),
    // Same frozen candidate, same people, old vs new evaluator: who is active at a year under each measurement.
    evaluatorOnCandidate: paired(oc, nc, 'active at horizon', 365), evaluatorOnBaseline: paired(ob, nb, 'active at horizon', 365),
  };
  const s = JSON.stringify(out, null, 1);
  if (arg('out')) fs.writeFileSync(arg('out'), s); else console.log(s);
}
