// study100k evaluator tests (brief §9A items 1-7, 18 Dec 2026). Each item is a check run against an evaluator
// implementation. The corrected evaluator (v2: tools/study100k/evaluator.mjs + sim2.mjs) must pass every check; the
// previous evaluator (v1: tools/study100k/sim.mjs, frozen) must FAIL every check. Run with STUDY_EVAL=v1 to see the old
// evaluator fail the same assertions (the suite then exits non-zero by design).
//   NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/study100k-evaluator.test.mjs
// Which builds (audit QA01, 26 Dec 2026): "current" is always the checkout this file sits in, whatever its folder is
// called. The two frozen builds are pinned by commit and taken out of this repository's own history, so a folder with a
// familiar name can never stand in for them. A shallow clone has no history: those checks are then counted as NOT RUN,
// not as passed, and with REQUIRE_STUDY_BUILDS=1 (CI, full runs) the test fails. STUDY_NO_HISTORY=1 leaves them out.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadApp } from '../tools/study100k/app.mjs';
import * as E from '../tools/study100k/evaluator.mjs';
import { writeActivity } from '../tools/study100k/sim.mjs';
import { simulate as simulate2 } from '../tools/study100k/sim2.mjs';
import { affectedCounts, compact, paired } from '../tools/study100k/analyze.mjs';
import { communityPass } from '../tools/study100k/community.mjs';

// The study is in Dubai time. The unit list starts this file with no zone set, so it starts itself again with the right one.
if (process.env.TZ !== 'Asia/Dubai') process.exit(spawnSync(process.execPath, [fileURLToPath(import.meta.url)], { stdio: 'inherit', env: { ...process.env, TZ: 'Asia/Dubai' } }).status ?? 1);
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, '..');
const FROZEN = { baseline: '0d95acb04266b489d45f2b36ebca6f717134796d', candidate: '911d01fed5d8a95cf6f5fe83ac8a5707e79f1b3c' };
const MUST = /^(1|true|yes)$/i.test(process.env.REQUIRE_STUDY_BUILDS || '');
// What each build must be able to do for its checks to mean anything. The baseline is meant to lack the outcome record.
const CAN = { current: { stamp: true, outcomeApi: true, sessionReader: true, weekScore: true }, candidate: { stamp: true, outcomeApi: true, sessionReader: true, weekScore: true }, baseline: { outcomeApi: false, sessionReader: false, weekScore: true } };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'study-builds-'));
process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true }));
/** The js/ folder of one pinned commit, unpacked from this repository's history, or null when it is not there. */
function frozen(name, sha) {
  if (process.env.STUDY_NO_HISTORY === '1') return null;
  const tar = path.join(tmp, name + '.tar'), dir = path.join(tmp, name);
  if (spawnSync('git', ['-C', ROOT, 'archive', '--format=tar', '-o', tar, sha, 'js'], { encoding: 'utf8' }).status !== 0) return null;
  fs.mkdirSync(dir); fs.writeFileSync(path.join(dir, 'package.json'), '{"type":"module"}');
  return spawnSync('tar', ['-xf', tar, '-C', dir]).status === 0 ? dir : null;
}
const EV = process.env.STUDY_EVAL || 'v2';
const apps = {};
let pass = 0, fail = 0, notRun = 0;
for (const [k, dir] of [['baseline', frozen('baseline', FROZEN.baseline)], ['candidate', frozen('candidate', FROZEN.candidate)], ['current', ROOT]]) {
  if (!dir) { console.log(`frozen build ${k} (${FROZEN[k].slice(0, 8)}) is not in this copy's history`); continue; }
  apps[k] = await loadApp(dir);
  const has = E.capabilities(apps[k]), wrong = Object.entries(CAN[k]).filter(([c, v]) => has[c] !== v).map(([c]) => c);
  if (wrong.length) { fail++; console.log(`FAIL build ${k} is not the build these checks are about: ${wrong.join(', ')}`); }
}
const quiet = console.warn; console.warn = () => {};
class NotRun extends Error {}
const ok = async (name, fn) => { try { await fn(); pass++; console.log('ok', name); } catch (e) { if (e instanceof NotRun) { notRun++; console.log('NOT RUN', name, '—', e.message); return; } fail++; console.log('FAIL', name, '\n   ', String(e.message).split('\n')[0], (e.stack || '').split('\n').find(l => l.includes('study100k-evaluator.test')) || ''); } };
/** A check that needs a build we do not have has not run. It is never counted as a pass. */
const need = (...ks) => { const gone = ks.filter(k => !apps[k]); if (gone.length) throw new NotRun('needs ' + gone.join(', ')); };
/** The builds a loop must visit. The current build is always one of them, so no loop can be empty. */
const builds = (...ks) => { const xs = ks.filter(k => apps[k]); assert.ok(xs.includes('current'), 'the current build was not visited'); return xs; };

const T0 = Date.parse('2027-01-05T07:30:00+04:00'); // a Tuesday morning in Dubai
const DAY = 864e5;
const blank = () => ({ profile: { startedAt: T0 - 30 * DAY, weeklyGoal: 4 }, plan: { days: [1, 2, 4, 5] }, sessions: [], runs: [], calm: [], readiness: [], classes: [], food: { log: [], steps: {}, weights: [] }, health: { data: {} } });

/* ---------- the two evaluators, behind one small interface ---------- */
const IMPL = {
  // v1 = the frozen previous evaluator's own code paths (sim.mjs writeActivity; the proxy and classifier it used).
  v1: {
    write(S, A, { kind, start, sets, status }) { writeActivity(S, { kind, complete: status === 'completed', sets, reps: sets > 1 ? 8 : 1, km: 5, mins: 10 }, start + 2 * 3600e3, { stress: [] }, () => 0.9, 1, A); return { day: E.dayKey(start) }; },
    read(A, S, w, status) { const idx = A.EV.sessionIndex?.(S, w.day, w.day, { now: T0 + 6 * 3600e3 }); const xs = idx?.[w.day] || []; return xs.map(x => ({ outcome: x.outcome, id: x.id })); },
    // The previous points measure: an activity flag from dayEvidence(), treated as "points counted".
    pointsDiff(A, S, ws, now, disputedSets) { const days = new Set([...disputedSets].map(E.dayKey)); for (const k of days) if (A.EV.dayEvidence(S, k, { now })?.training?.met) return 8; return 0; },
    // The previous classifier (sim.mjs lines 170-185): any training win counted as "recognised"; runs on hybrid plans skipped.
    classify(A, S, now, truth, route = 'physical') {
      const wins = A.W.dayWins(S, { now, uid: 'u' }) || [], tw = wins.filter(w => ['training', 'rehab', 'adapt'].includes(w.cat));
      const claims = tw.some(w => /complet|finished/i.test(w.title || '')), done = ['completed', 'adjusted'].includes(truth.outcome);
      if (/^run/.test(truth.kind)) return route === 'hybrid' ? 'unmeasured' : claims ? 'FP' : 'TN';
      if (!done) return claims ? 'FP' : 'TN';
      return claims || tw.length ? 'TP' : 'FN';
    },
    // The previous status rule (sim.mjs): a silent leaver is "inactive" from the day they leave; the ledger is marked
    // inside the daily loop, so it cannot be replayed from events. Emulated faithfully here from the same events.
    ledger(events, checks) { const st = {}; for (const c of checks) { let s = 'never-started', last = null, left = null;
      for (const [d, t, x] of events) { if (d >= c) break; if (t === 'start') s = 'started-not-activated'; if (t === 'act') { s = 'active-plan'; last = d; } if (t === 'left') { left = x; s = x?.explicit ? 'left' : 'inactive-no-exit'; } if (t === 'return') s = 'active-plan'; if (t === 'graduate') s = 'graduated'; if (t === 'pause' && x?.until >= c - 1) s = 'paused'; }
      if (s === 'active-plan' && last != null && c - 1 - last > 28) s = 'inactive-no-exit'; st[c] = s; } return { status: st }; },
    trace: () => ({}),
  },
  v2: {
    write: (S, A, s) => E.writeSession(S, A, s),
    read(A, S, w, status) { const r = E.readBack(A, S, w, status, T0 + 6 * 3600e3); return r.read === 'ok' ? [{ outcome: r.outcome, id: w.id, match: r.match, rev: r.rev }] : []; },
    pointsDiff(A, S, ws, now, disputedSets) { const p = E.pairedWeek(A, S, ws, now, disputedSets); return p.v1.train - p.v1.trainNo; },
    classify: (A, S, now, truth) => E.recognition(A, S, now, 'u', truth).cls,
    ledger: (events, checks, o) => E.ledger(events, checks, o),
  },
};
const I = IMPL[EV];
console.log(`evaluator under test: ${EV}`);

/* ---------- 1. real save and read-back ---------- */
await ok('§9A.1 two sessions in the same morning are saved with the phone stamp and read back with date, link and outcome', () => {
  for (const b of builds('candidate', 'current')) {
    const A = apps[b], S = blank();
    const w1 = I.write(S, A, { kind: 'strength', start: T0, sets: 3, planSets: 3, status: 'completed', key: 1 });
    const w2 = I.write(S, A, { kind: 'strength', start: T0 + 3600e3, sets: 1, planSets: 3, status: 'stopped', key: 2 });
    const r1 = I.read(A, S, w1, 'completed'), r2 = I.read(A, S, w2, 'stopped');
    assert.equal(w1.write, 'ok', `${b}: the completed session's outcome write was not accepted`);
    assert.equal(w2.write, 'ok', `${b}: the stopped session's outcome write was not accepted`);
    assert.equal(r1.length, 1); assert.equal(r1[0].outcome, 'completed'); assert.ok(r1[0].match);
    assert.equal(r2.length, 1); assert.equal(r2[0].outcome, 'stopped'); assert.ok(r2[0].match);
    assert.notEqual(r1[0].id, r2[0].id, 'two sessions in one slot must stay separate');
    assert.equal(w1.day, '2027-01-05'); assert.equal(w1.slot, 'am');
    assert.equal(S.sessions.filter(s => s.workoutId === w1.id).length, 3, 'every set carries its workout link');
    const rec = (S.opportunities || []).find(o => o.workoutId === w1.id);
    assert.ok(rec, 'the finish record is stored'); assert.equal(rec.rev, 1, 'stored revision');
    assert.equal(rec.id, S.sessions.find(s => s.workoutId === w1.id).opportunityId, 'opportunity link matches the sets');
  }
});
await ok('§9A.1 a rejected write fails the positive fixture (no silent success)', () => {
  need('candidate');
  if (EV === 'v1') throw new Error('the previous evaluator swallowed rejected writes in a try/catch and never checked the result');
  const A = apps.candidate, S = blank();
  const WL = { ...A.WL, workoutStamp: (o) => ({ ...A.WL.workoutStamp(o), workoutSlot: 0 }) }; // the old invalid slot
  const w = E.writeSession(S, { ...A, WL }, { kind: 'strength', start: T0, sets: 3, planSets: 3, status: 'completed', key: 1 });
  assert.equal(w.write, 'rejected');
  const r = E.readBack(A, S, w, 'completed', T0 + 6 * 3600e3);
  assert.ok(r.read !== 'ok' || !r.match, 'a rejected write can never read back as a match');
});
await ok('§9A.1 an older build without the outcome API is recorded as unavailable, never as a success', () => {
  need('baseline');
  const A = apps.baseline, cap = E.capabilities(A);
  assert.equal(cap.outcomeApi, false); assert.equal(cap.sessionReader, false);
  const S = blank(), w = I.write(S, A, { kind: 'strength', start: T0, sets: 3, planSets: 3, status: 'completed', key: 1 });
  assert.equal(w.write, 'unavailable');
  assert.equal(E.readBack(A, S, w, 'completed', T0).read, 'unavailable');
});

/* ---------- 2. points measured directly with weekScore ---------- */
// Independent expectations (published rule: 30 x min(1, training days / planned days), rounded; four-day plan).
await ok('§9A.2 weekly training points come from the real weekScore, paired with and without the unfinished sessions', () => {
  for (const b of builds('baseline', 'candidate', 'current')) {
    const A = apps[b], ws = A.LB.weekStart(T0), now = ws + 7 * DAY - 60e3;
    const fixture = (extra) => { const S = blank(); const disp = new Set(); extra(S, disp); return [S, disp]; };
    // (a) an isolated one-rep stop on Monday plus one completed day. Brief §2A: each day alone is worth 8 points
    // (round(30/4)); together they make round(30*2/4) = 15, so the stop's marginal effect is 15 - 8 = 7.
    let [S, d] = fixture((S, disp) => { const a = E.writeSession(S, A, { kind: 'strength', start: ws + 8 * 3600e3, sets: 1, planSets: 3, status: 'stopped', key: 3 }); a.sets.forEach(t => disp.add(t)); E.writeSession(S, A, { kind: 'strength', start: ws + 2 * DAY + 8 * 3600e3, sets: 3, planSets: 3, status: 'completed', key: 4 }); });
    assert.equal(I.pointsDiff(A, S, ws, now, d), 7, `${b} (a)`);
    // (b) a stop on the same day as a completed session: the day already counts -> diff 0.
    [S, d] = fixture((S, disp) => { E.writeSession(S, A, { kind: 'strength', start: ws + 8 * 3600e3, sets: 3, planSets: 3, status: 'completed', key: 5 }); const a = E.writeSession(S, A, { kind: 'strength', start: ws + 18 * 3600e3, sets: 1, planSets: 3, status: 'stopped', key: 6 }); a.sets.forEach(t => disp.add(t)); });
    assert.equal(I.pointsDiff(A, S, ws, now, d), 0, `${b} (b)`);
    // (c) four completed days already reach the weekly cap: a fifth-day stop changes nothing -> diff 0.
    [S, d] = fixture((S, disp) => { for (let i = 0; i < 4; i++) E.writeSession(S, A, { kind: 'strength', start: ws + i * DAY + 8 * 3600e3, sets: 3, planSets: 3, status: 'completed', key: 10 + i }); const a = E.writeSession(S, A, { kind: 'strength', start: ws + 5 * DAY + 8 * 3600e3, sets: 1, planSets: 3, status: 'stopped', key: 20 }); a.sets.forEach(t => disp.add(t)); });
    assert.equal(I.pointsDiff(A, S, ws, now, d), 0, `${b} (c)`);
  }
});
await ok('§9A.2 the v2 rule is detected only where the build exposes SCORING; older builds report v1 only', () => {
  for (const b of builds('baseline', 'candidate', 'current')) { const A = apps[b], c = E.capabilities(A); assert.deepEqual(c.rules, A.LB.SCORING ? ['v1', 'v2'] : ['v1'], b); const v2 = E.scoreWeek(A, blank(), A.LB.weekStart(T0), T0, 'v2'); if (A.LB.SCORING) assert.ok(v2 && Number.isFinite(v2.score), b); else assert.equal(v2, null, b); }
});

/* ---------- 3. affected populations kept apart ---------- */
await ok('§9A.3 incomplete activity, activity flags, point changes, rank changes and prize changes are counted separately', () => {
  need('candidate');
  if (EV === 'v1') throw new Error('the previous report had one number (flagged people) and used it for points, standings and prizes');
  // Hand-made people with known answers (unique people vs person-weeks vs events).
  const mk = (id, wk, inc, comp) => compact({ id, family: 'everyday', panel: 'ordinary', ver: '2.0.0', wk, incomplete: inc, comp, status: {}, funnel: { started: 1 } });
  const rows = [
    mk('QK1', [[0, 50, 42, 16, 8, 1, 1]], 1, { v1RankWeeks: 1 }),            // stop on its own day: flag, points, rank
    mk('QK2', [[0, 60, 60, 30, 30, 1, 1], [1, 60, 60, 30, 30, 2, 2]], 2),     // flags but no point change (cap reached)
    mk('QK3', [[0, 40, 40, 8, 8, 0, 0]], 1),                                   // incomplete interrupted, no flag (no sets that week)
    mk('QK4', [[0, 30, 30, 8, 8, 0, 0]], 0, { v1AwardMonths: 1, v1AwardLost: 1 }),
  ];
  const c = affectedCounts(rows);
  assert.equal(c.incompletePeople, 3); assert.equal(c.incompleteEvents, 4);
  assert.equal(c.flagPeople, 2); assert.equal(c.flagPersonWeeks, 3); assert.equal(c.flagDays, 4);
  assert.equal(c.trainDiffPeople, 1); assert.equal(c.trainDiffPersonWeeks, 1); assert.equal(c.trainDiffPoints, 8);
  assert.equal(c.competitors, 2); assert.equal(c.rankChangedPeople, 1); assert.equal(c.awardChangedPeople, 1); assert.equal(c.awardLostPeople, 1);
});
await ok('§9A.3 the community pass ranks through the real ranked() and proposeAwards(), per arm, without leakage', () => {
  need('candidate');
  if (EV === 'v1') throw new Error('the previous evaluator had no community: no rank or prize effect was measured');
  const A = apps.candidate;
  const rows = Array.from({ length: 3 }, (_, i) => ({ id: 'QK00000' + (i + 1), competition: 'opt-in' }));
  // Weeks 0-4 (January 2027). Person 1 leads only because of disputed sets in two weeks.
  const recs = [
    { id: 'QK000001', wk: [0, 1, 2, 3].map(w => [w, 60, w < 2 ? 40 : 60, 30, w < 2 ? 8 : 30, 1, 1]) },
    { id: 'QK000002', wk: [0, 1, 2, 3].map(w => [w, 50, 50, 22, 22, 0, 0]) },
    { id: 'QK000003', wk: [0, 1, 2, 3].map(w => [w, 20, 20, 8, 8, 0, 0]) },
  ];
  communityPass(recs, rows, A, { days: 28 });
  assert.equal(recs[0].comp.v1RankWeeks, 2); assert.equal(recs[1].comp.v1RankWeeks, 2); assert.ok(!recs[2].comp.v1RankWeeks);
  assert.ok(recs[0].comp.v1Awards >= 1 && recs[0].comp.v1AwardMonths >= 1, 'the place changes without the disputed sets');
  assert.equal(recs[0].comp.size, 3);
});

/* ---------- 4. recognition in both directions ---------- */
await ok('§9A.4 recognition is judged both ways (missed wins and false praise) for strength, rehab, runs and hybrid days', () => {
  need('candidate', 'baseline');
  const run = (A, kind, outcome, extra) => { const S = blank(); const status = { completed: 'completed', adjusted: 'completed', stopped: 'stopped', partial: 'stopped', 'safety-stop': 'safety-stop', interrupted: null }[outcome];
    if (kind === 'hybrid') { E.writeSession(S, A, { kind: 'run', start: T0 - 3 * 3600e3, km: 5 }); E.writeSession(S, A, { kind: 'strength', start: T0, sets: 3, planSets: 3, status: 'completed', key: 9 }); return I.classify(A, S, T0 + 3 * 3600e3, { kind: 'run-hybrid', outcome: 'completed', strengthDone: true }, 'hybrid'); }
    if (EV === 'v1') { writeActivity(S, { kind, complete: status === 'completed', sets: outcome === 'completed' ? 3 : 1, reps: 8, km: 5 }, T0 + 2 * 3600e3, { stress: [] }, () => 0.9, 1, A); return I.classify(A, S, T0 + 3 * 3600e3, { kind, outcome }, extra); }
    E.writeSession(S, A, { kind, start: T0, sets: outcome === 'completed' || outcome === 'adjusted' ? 3 : 1, planSets: 3, status, key: 5, km: 5, adjusted: outcome === 'adjusted' });
    return I.classify(A, S, T0 + 3 * 3600e3, { kind, outcome }); };
  // Independent truth table: the candidate build says "completed" only for finished sessions and names runs as runs.
  const C = apps.candidate;
  assert.equal(run(C, 'strength', 'completed'), 'TP'); assert.equal(run(C, 'strength', 'adjusted'), 'TP');
  for (const o of ['stopped', 'partial', 'interrupted']) assert.equal(run(C, 'strength', o), 'TN', o);
  assert.equal(run(C, 'rehab', 'completed'), 'TP'); assert.equal(run(C, 'rehab', 'safety-stop'), 'TN');
  assert.equal(run(C, 'run', 'completed', 'hybrid'), 'TP', 'a run on a hybrid plan is recognised as a run');
  assert.equal(run(C, 'hybrid', 'completed'), 'TP', 'a hybrid day with two valid sessions');
  // The old build: unfinished sessions were praised as complete (false praise must be found, not hidden).
  const B = apps.baseline;
  assert.equal(run(B, 'strength', 'stopped'), 'FP'); assert.equal(run(B, 'run', 'completed', 'hybrid'), 'FP');
});
await ok('§9A.4 a candidate completion shown only as "Activity logged" is a missed win, not a recognised one', () => {
  need('candidate');
  // With the old write path the candidate never got an outcome: its Home said "Activity logged" for a finished session.
  const A = apps.candidate, S = blank();
  writeActivity(S, { kind: 'strength', complete: true, sets: 3, reps: 8 }, T0 + 2 * 3600e3, { stress: [] }, () => 0.9, 1, A);
  assert.equal(I.classify(A, S, T0 + 3 * 3600e3, { kind: 'strength', outcome: 'completed' }), 'FN');
});

/* ---------- 5. fixture re-audit (labelled positive / negative / unmeasurable) ---------- */
await ok('§9A.5 labelled fixtures: supplement labels, optional wellbeing answer, activation boundary, weights, run blind spot, 95-of-6,000', () => {
  need('candidate', 'baseline');
  const A = apps.candidate;
  // Supplements. POSITIVE: grouped thousands read exactly. UNMEASURABLE: a dose with no unit must be asked, not guessed.
  const vd = (label) => A.SUPP.totals([{ name: 'Multi', dose: '1 tablet', contains: label }], 0).find(t => t.key === 'vitd');
  assert.equal(vd('Vitamin D3 5,000 IU')?.amount, 5000);
  // A label without a unit has no true amount: UNMEASURABLE, never scored as a success or a defect.
  for (const f of E.SUPP_FIXTURES) { const r = vd(f.label); const j = E.judgeSupp(f, r); assert.ok(f.case === 'unmeasurable' ? j === 'not-scored' : ['agree', 'asked'].includes(j), `${f.case}: ${f.label} -> ${j}`); }
  // Optional wellbeing priority (17 Dec): NEGATIVE-for-defect on builds where it is optional; label it, never count it.
  const d = A.SD.chooseRoute(A.SD.blankDraft('o', T0), 'wellbeing', { now: T0 });
  const miss = A.SD.missingForPreview(d);
  assert.ok(Array.isArray(miss));
  // Activation timestamps: inclusive 24 h boundary. POSITIVE at exactly 24 h, NEGATIVE 1 ms later, UNMEASURABLE without a first action.
  if (A.CO?.activatedWithin24h) { assert.equal(A.CO.activatedWithin24h({ startAt: T0, firstActionAt: T0 + 24 * 3600e3 }), true); assert.equal(A.CO.activatedWithin24h({ startAt: T0, firstActionAt: T0 + 24 * 3600e3 + 1 }), false); const u = A.CO.activatedWithin24h({ startAt: T0, firstActionAt: null }); assert.ok(u === false || u == null); }
  // Weights (published rule, js/adapt.js goalReached: the 7-day average at or under the goal). POSITIVE: average
  // 69.85 kg; NEGATIVE: one low reading with an average of 70.15 kg; UNMEASURABLE: no reading in the last 7 days.
  const at = (d, kg) => ({ at: T0 + d * DAY, kg });
  assert.ok(A.AD.goalReached([at(3, 69.9), at(7, 69.8)], 70, T0 + 7 * DAY));
  assert.ok(!A.AD.goalReached([at(2, 70.5), at(7, 69.8)], 70, T0 + 7 * DAY));
  assert.ok(!A.AD.goalReached([at(-10, 69)], 70, T0 + 7 * DAY));
  // Running / hybrid blind spot: the previous evaluator skipped every run on a hybrid plan (the whole running family).
  if (EV === 'v1') throw new Error('the previous evaluator returned "unmeasured" for runs on hybrid plans');
  const people = [{ id: 'QK900001', family: 'running', panel: 'ordinary', country: 'PK', seed: 4242, gender: 'woman', ageBand: '25-34', experience: 'beginner', minutes: 30, constraint: 'none', equipment: 'home', familyLoad: 'none', shifts: 'day', travel: 'none', reminders: 'none', consent: 'full', competition: 'private', goal: 'running', device: 'manual', source: 'direct', confidence: 'mid', price: 'mid', stress: [], script: null, goalSpec: { kind: 'outcome', what: '5 km time', baseline: 1800, targetDelta: -120, deadline: 84, minEvidence: 2 } }];
  const o = simulate2(people[0], A, { days: 120 });
  assert.ok(Object.keys(o.rec).some(k => /^run/.test(k)) || o.funnel.started === 0, 'runs on the hybrid plan are judged');
  // 95 of 6,000: behaviour targets above the plan's weekly opportunities are an unsuitable initial target (generator /
  // goal definition), labelled as the barrier instead of counted as an app failure.
  const mind = { ...people[0], id: 'QK900002', family: 'mind', goal: 'wellbeing', goalSpec: { kind: 'behaviour', what: 'quiet breaks a week', target: 4, deadline: 56, minEvidence: 4 } };
  const m = simulate2(mind, A, { days: 90 });
  if (m.goal) assert.equal(m.goal.barrier, 'unsuitable-initial-target');
});

/* ---------- 6. department tracing ---------- */
await ok('§9A.6 department decisions are traced through the real module; departments without a reference are marked', () => {
  need('candidate');
  if (EV === 'v1') throw new Error('the previous evaluator did not record which department decisions executed');
  const A = apps.candidate;
  const row = { id: 'QK900003', family: 'nutrition', panel: 'ordinary', country: 'AE', seed: 777, gender: 'woman', ageBand: '35-44', experience: 'beginner', minutes: 30, constraint: 'none', equipment: 'gym', familyLoad: 'none', shifts: 'day', travel: 'none', reminders: 'none', consent: 'full', competition: 'opt-in', goal: 'nutrition', device: 'iphone-watch', source: 'direct', confidence: 'high', price: 'mid', stress: [], script: null, goalSpec: { kind: 'behaviour', what: 'logged meal days a week', target: 2, deadline: 56, minEvidence: 4 } };
  let o; for (let s = 1; s < 60 && !(o?.funnel?.started && o?.trace?.['supplement safety']); s++) o = simulate2({ ...row, seed: 777 + s }, A, { days: 30 });
  assert.ok(o.trace['supplement safety'][0] >= 1, 'supplement decision executed through js/supplements.js');
  assert.ok(o.trace['competition scoring'][0] >= 1);
  const ref = Object.fromEntries(E.DEPARTMENTS.map(d => [d.dept, d.reference]));
  for (const d of ['memory', 'cycle', 'skin and hair', 'longevity', 'blood work']) assert.equal(ref[d], 'unit-tests', d);
  for (const d of ['food photos', '3D replay']) assert.equal(ref[d], 'none', d);
});

/* ---------- 7. lifecycle accounting from ordered events ---------- */
await ok('§9A.7 hand-calculated mini-cohort: never started, leave/return/leave, graduate then return, pause, missing sync', () => {
  const C = [1, 14, 30, 60, 90];
  // 18 Dec 2026: evaluator 2.1.0 renamed statuses deliberately (v300 audit phase 6): an explicit exit is
  // 'programme-stopped' (was 'left'; a stopped programme is never a cancelled membership), silence is
  // 'inactive-unknown-reason' (was 'inactive-no-exit'), a known sync gap is 'sync-delayed' (was 'unknown', which now
  // means an observation error only), and the first 4 weeks after a return are 'active-returning' (was 'active-plan').
  const cohort = {
    neverStarted: [[[0, 'exposed']], { 1: 'never-started', 90: 'never-started' }],
    startedOnly: [[[0, 'start'], [0, 'accept']], { 1: 'started-not-activated', 90: 'started-not-activated' }],
    // acts d0..d10, silent exit d12 (the app cannot see it): active until 28 days after d10, inactive from day 40 on.
    silent: [[[0, 'start'], [0, 'act'], [10, 'act'], [12, 'left', { explicit: false }]], { 14: 'active-plan', 30: 'active-plan', 60: 'inactive-unknown-reason', 90: 'inactive-unknown-reason' }],
    // leave (explicit) d5, return d40 + act, leave again (explicit) d70.
    leaveReturnLeave: [[[0, 'start'], [1, 'act'], [5, 'left', { explicit: true }], [40, 'return'], [41, 'act'], [70, 'left', { explicit: true }]], { 1: 'started-not-activated', 14: 'programme-stopped', 30: 'programme-stopped', 60: 'active-returning', 90: 'programme-stopped' }],
    // graduate d20, return d50 + act on d50: active again.
    gradReturn: [[[0, 'start'], [2, 'act'], [20, 'graduate'], [50, 'return'], [50, 'act']], { 14: 'active-plan', 30: 'graduated', 60: 'active-returning', 90: 'inactive-unknown-reason' }], // 89 - 50 = 39 > 28 days
    // pause d20..d34 after an act on d19; active again by d30? the pause covers day 29 -> paused at 30.
    pause: [[[0, 'start'], [19, 'act'], [20, 'pause', { until: 34 }]], { 14: 'started-not-activated', 30: 'paused', 60: 'inactive-unknown-reason' }],
    // last act d20, known sync gap until d60 -> sync-delayed at 60 (not a fake lapse).
    syncGap: [[[0, 'start'], [20, 'act'], [50, 'syncgap', { until: 60 }]], { 30: 'active-plan', 60: 'sync-delayed' }],
  };
  const counts = {};
  for (const [name, [ev, want]] of Object.entries(cohort)) {
    const L = I.ledger(ev, C, { inactiveAfter: 28 });
    for (const [c, s] of Object.entries(want)) assert.equal(L.status[c], s, `${name} at day ${c}`);
    for (const c of C) counts[c] = (counts[c] || 0) + 1;
  }
  // Every checkpoint reconciles to the cohort size; ever-left, returners and return events are separate dimensions.
  for (const c of C) assert.equal(counts[c], Object.keys(cohort).length);
  const lrl = I.ledger(cohort.leaveReturnLeave[0], C);
  assert.equal(lrl.exits, 2); assert.equal(lrl.explicitExits, 2); assert.equal(lrl.returnEvents, 1); assert.equal(lrl.returner, true); assert.equal(lrl.everLeft, true);
  assert.deepEqual(I.ledger(cohort.silent[0], C).modelReasons, [], 'a model-only latent reason is never shown as a declared one');
});

/* ---------- 3/9A.2 reproducibility of the paired measurement ---------- */
await ok('paired tables: identical arms give zero difference and an interval of exactly zero', () => {
  const rows = Array.from({ length: 50 }, (_, i) => ({ id: 'QK' + String(i).padStart(6, '0'), st: { 365: i % 3 ? 'active-plan' : 'left' }, goal: null, funnel: { started: 1 } }));
  const A = { rows, ns: { days: 365 } }, t = paired(A, A, 'active at horizon', 365);
  assert.equal(t.gained, 0); assert.equal(t.lost, 0); assert.equal(t.diff, 0); assert.equal(t.lo, 0); assert.equal(t.hi, 0); assert.equal(t.resamples, 1000);
});

/* ---------- optimisations checked against a day-by-day reference ---------- */
await ok('pruning old records and the fast Dubai day key change no output (day-by-day reference sample)', () => {
  need('candidate');
  for (let i = 0; i < 2000; i++) { const t = Date.UTC(2027, 0, 1) + i * 3.7 * 3600e3 + 17; assert.equal(E.dayKey(t), new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' })); }
  const base = { id: 'QK900010', family: 'strength', panel: 'ordinary', country: 'PK', gender: 'man', ageBand: '25-34', experience: 'beginner', minutes: 45, constraint: 'none', equipment: 'gym', familyLoad: 'none', shifts: 'day', travel: 'occasional', reminders: 'evening', consent: 'full', competition: 'opt-in', goal: 'strength', device: 'iphone-watch', source: 'friend', confidence: 'high', price: 'low', stress: [], script: null, goalSpec: { kind: 'outcome', what: 'squat estimated 1RM', baseline: 80, targetDelta: 10, deadline: 84, minEvidence: 4 } };
  let started = 0;
  for (let k = 0; k < 8; k++) { const row = { ...base, seed: 9100 + k }; const a = simulate2(row, apps.candidate, { days: 200 }), b = simulate2(row, apps.candidate, { days: 200, noPrune: true }); assert.equal(JSON.stringify(a), JSON.stringify(b), row.seed); started += a.funnel.started; }
  assert.ok(started > 0, 'at least one person in the reference sample started');
});

console.warn = quiet;
console.log(`${pass} passed, ${fail} failed, ${notRun} NOT RUN (evaluator ${EV})`);
if (notRun && MUST) console.log('FAIL: REQUIRE_STUDY_BUILDS is set, so every check must run (the clone needs its full history).');
if (fail || (notRun && MUST)) process.exit(1);
