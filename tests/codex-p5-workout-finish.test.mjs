/**
 * Codex regression brief 23 Dec 2026, Phase 5: workout completion and rewards.
 *
 * Reproduced defects in the open-workout count (js/app.js wlCounts / wlAutoFinish):
 *  A. It counted every non-demo, non-warm-up row, so a two-set workout with ONE genuine working set and one invalid
 *     row had "2 of 2" and was saved as done, with the reward that follows.
 *  B. The "has anything changed?" signature left out the planned sets, so lowering the plan from three sets to two
 *     after two eligible sets did not recompute, and the workout stayed open.
 * The count now lives in js/evidence.js (workingSetCounts, the shared evidence contract) and the signature in
 * js/workout-evidence.js (autoSig); js/app.js calls both. QK's rules are kept: Finish after genuine work finishes;
 * every prescribed working set logged finishes by itself. Production functions only; synthetic member.
 *
 * Run: NODE_PATH=<node_modules> TZ=Asia/Dubai node tests/codex-p5-workout-finish.test.mjs   (and TZ=Asia/Karachi)
 */
import { readFileSync } from 'node:fs';
import * as EV from '../js/evidence.js';
import * as WEV from '../js/workout-evidence.js';
import * as WL from '../js/worklog.js';

let fails = 0, count = 0;
const check = (id, title, pass, observed) => { count++; if (!pass) fails++; console.log((pass ? 'PASS ' : 'FAIL ') + id + '  ' + title); if (!pass) console.log('     observed: ' + JSON.stringify(observed)?.slice(0, 600)); };
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
console.log('codex P5 · workout completion · ' + zone);

const NOW = new Date(2026, 11, 23, 18, 0).getTime(), START = NOW - 40 * 60e3, DAYK = '2026-12-23';
const ident = (n = 1) => ({ workoutId: 'w-' + n, opportunityId: `${DAYK}:pm${n}`, workoutStart: START, workoutDay: DAYK, workoutSlot: 'pm' });
const open = (ids, n = 1) => ({ identity: ident(n), ids, start: START, day: new Date(NOW).toDateString() });
let seq = 0;
const row = (ex, x = {}, n = 1) => ({ ...ident(n), at: START + 10e3 * ++seq, ex, reps: 8, kg: 40, setId: 's' + seq, ...x });
// The count the app uses. After the fix: js/evidence.js workingSetCounts over this workout's rows (js/app.js wlCounts).
// Before the fix the app did the sum below inline; it is repeated here only so the "before" run shows the defect.
const counts = (S, w, now = NOW) => { const rows = WL.forWorkout(S.sessions, w, now).filter(s => s.at >= WL.workoutSince(w, now));
  return EV.workingSetCounts ? EV.workingSetCounts(rows, w.ids, now) : Object.fromEntries(w.ids.map(k => [k, WL.todaySets(WL.forWorkout(S.sessions, w, now), k, now, WL.workoutSince(w, now)).filter(s => s.type !== 'W').length])); };
const auto = (S, w, planned, now = NOW) => WEV.autoOutcome(S, w, { counts: counts(S, w, now), planned }, now);

/* ---------- A. one genuine set and one invalid row ---------- */
{
  const w = open(['squat']), S = { sessions: [row('squat'), row('squat', { invalid: true })], opportunities: [] };
  const c = counts(S, w), rec = auto(S, w, { squat: 2 });
  check('P5-01', 'audited case: two planned sets, one genuine and one invalid row → 1 counted, NOT saved as done', c.squat === 1 && rec === null && !S.opportunities.some(x => x.status === 'completed'), { c, rec });
}

/* ---------- every disqualified row ---------- */
const BAD = { deleted: { deleted: true }, deletedAt: { deletedAt: NOW }, aborted: { aborted: true }, preview: { preview: true }, invalid: { invalid: true }, 'zero-work': { reps: 0 }, 'warm-up': { type: 'W' }, future: { at: NOW + 3 * 3600e3 }, demo: { demo: true }, draft: { draft: true } };
for (const [name, mark] of Object.entries(BAD)) {
  const w = open(['squat']), S = { sessions: [row('squat'), row('squat', mark)], opportunities: [] };
  const c = counts(S, w);
  check('P5-10-' + name, `${name}: not a working set; a two-set workout stays open`, c.squat === 1 && auto(S, w, { squat: 2 }) === null, c);
}
{
  const w = open(['squat']), a = row('squat'), S = { sessions: [a, { ...a }, { ...a, at: a.at + 5 }], opportunities: [] };
  check('P5-11', 'duplicate set ids: the same set seen three times is one set', counts(S, w).squat === 1 && auto(S, w, { squat: 2 }) === null, counts(S, w));
}

/* ---------- genuine work counts, in every form ---------- */
{
  const w = open(['plank', 'run', 'squat']);
  const S = { sessions: [row('plank', { reps: 0, secs: 45 }), row('run', { reps: 0, km: 3.2, mins: 20 }), row('squat'), row('squat')], opportunities: [] };
  const c = counts(S, w), rec = auto(S, w, { plank: 1, run: 1, squat: 2 });
  check('P5-20', 'a genuine timed hold and a genuine distance activity are working sets', c.plank === 1 && c.run === 1 && c.squat === 2, c);
  check('P5-21', 'QK\'s rule kept: every prescribed working set logged → saved as done, once', rec?.status === 'completed' && auto(S, w, { plank: 1, run: 1, squat: 2 }) === null && S.opportunities.filter(x => x.status === 'completed').length === 1, rec);
}
{
  // Finish tapped (js/app.js): at least one genuine working set → completed; only warm-ups or invalid rows → stopped.
  const outcome = (S, w) => (Object.values(counts(S, w)).some(n => n > 0) ? 'completed' : 'stopped');
  const w = open(['squat']);
  check('P5-22', 'QK\'s rule kept: Finish after one genuine working set finishes the workout, with planned sets left', outcome({ sessions: [row('squat')] }, w) === 'completed', null);
  check('P5-23', 'Finish with only a warm-up and an invalid row is "stopped", never done', outcome({ sessions: [row('squat', { type: 'W' }), row('squat', { invalid: true })] }, w) === 'stopped', counts({ sessions: [row('squat', { type: 'W' }), row('squat', { invalid: true })] }, w));
}
{
  // Two independent workouts on the same day: each counts only its own sets.
  const w1 = open(['squat'], 1), w2 = open(['squat'], 2);
  const S = { sessions: [row('squat', {}, 1), row('squat', {}, 1), row('squat', {}, 2)], opportunities: [] };
  check('P5-24', 'two workouts on one day keep separate counts', counts(S, w1).squat === 2 && counts(S, w2).squat === 1, { w1: counts(S, w1), w2: counts(S, w2) });
  const r1 = auto(S, w1, { squat: 2 }), r2 = auto(S, w2, { squat: 2 });
  check('P5-25', 'the finished one is done; the other is not', r1?.status === 'completed' && r2 === null, { r1: r1?.status, r2 });
}

/* ---------- B. the plan changes after the sets were logged ---------- */
{
  const w = open(['squat']), S = { sessions: [row('squat'), row('squat')], opportunities: [] };
  const c = counts(S, w), has = typeof WEV.autoSig === 'function';
  const s3 = has ? WEV.autoSig(w, c, { squat: 3 }, S.opportunities.length) : null, s2 = has ? WEV.autoSig(w, c, { squat: 2 }, S.opportunities.length) : null;
  check('P5-30', 'audited case: planned sets going from three to two changes the signature, so the sums run again', has && s3 !== s2, { has, same: s3 === s2 });
  check('P5-31', '…and the workout is then saved as done (two of two)', auto(S, w, { squat: 3 }) === null && auto(S, w, { squat: 2 })?.status === 'completed', null);
  check('P5-32', 'the signature also follows the exercise list (a swap, an addition, a removal)', has && WEV.autoSig(w, c, { squat: 2 }, 0) !== WEV.autoSig({ ...w, ids: ['squat', 'row'] }, c, { squat: 2 }, 0) && WEV.autoSig(w, c, { squat: 2 }, 0) !== WEV.autoSig({ ...w, ids: ['frontsquat'] }, c, { squat: 2 }, 0), null);
  check('P5-33', 'the signature follows the account\'s workout (another workout id is another signature)', has && WEV.autoSig(w, c, { squat: 2 }, 0) !== WEV.autoSig(open(['squat'], 9), c, { squat: 2 }, 0), null);
}
{
  // Undo and offline corrections: the record the app wrote is taken back; an ending the person chose never is.
  const w = open(['squat']), a = row('squat'), b = row('squat'), S = { sessions: [a, b], opportunities: [] };
  const done = auto(S, w, { squat: 2 });
  b.deleted = true; // the last set is undone (or corrected offline and synced later)
  const back = auto(S, w, { squat: 2 });
  check('P5-40', 'undoing a set takes the automatic "done" back', done?.status === 'completed' && back?.status === 'unknown', { done: done?.status, back: back?.status });
  const w2 = open(['squat'], 2), S2 = { sessions: [row('squat', {}, 2)], opportunities: [] };
  WEV.recordOutcome(S2, w2.identity, 'safety-stop', NOW - 1000);
  S2.sessions.push(row('squat', {}, 2));
  check('P5-41', 'a safety stop is never overwritten by the automatic finish, even with every set logged', auto(S2, w2, { squat: 2 }) === null && WEV.opportunityFacts(S2.opportunities, NOW)[0].status === 'safety-stop', WEV.opportunityFacts(S2.opportunities, NOW));
  const w3 = open(['squat'], 3), S3 = { sessions: [row('squat', {}, 3)], opportunities: [] };
  WEV.recordOutcome(S3, w3.identity, 'stopped', NOW - 1000); S3.sessions.push(row('squat', {}, 3));
  check('P5-42', 'an ending the person chose ("stopped") is never changed by the automatic finish', auto(S3, w3, { squat: 2 }) === null, null);
  // Exercise swap: the swapped-in exercise needs its own sets; the old one's sets do not complete it.
  const w4 = open(['frontsquat'], 4), S4 = { sessions: [row('squat', {}, 4), row('squat', {}, 4)], opportunities: [] };
  check('P5-43', 'after a swap, sets on the old exercise do not complete the new one', counts(S4, w4).frontsquat === 0 && auto(S4, w4, { frontsquat: 2 }) === null, counts(S4, w4));
}

/* ---------- the same evidence everywhere ---------- */
{
  // The calendar, Home, daily wins, the leaderboard, goal records and the monthly report all read js/evidence.js
  // sessionIndex. A two-set workout with one genuine and one invalid row is "started" there, never "completed".
  const w = open(['squat'], 7), S = { sessions: [row('squat', {}, 7), row('squat', { invalid: true }, 7)], opportunities: [] };
  auto(S, w, { squat: 2 });
  const day = EV.sessionIndex(S, DAYK, DAYK, { now: NOW })[DAYK] || [];
  check('P5-50', 'the shared session record agrees: one set of evidence, outcome not done', day.length === 1 && day[0].sets === 1 && !EV.isDone(day[0].outcome), day.map(x => ({ sets: x.sets, outcome: x.outcome })));
}

/* ---------- the app calls these (static: the open workout needs a browser) ---------- */
{
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  check('P5-60', 'js/app.js wlCounts is js/evidence.js workingSetCounts (no private count)', /const wlCounts = w => \{[^\n]*workingSetCounts\(/.test(app) && !/const wlCounts = w => Object\.fromEntries/.test(app), null);
  check('P5-61', 'js/app.js wlAutoFinish builds its signature with js/workout-evidence.js autoSig, planned sets included', /WEV\.autoSig\(w, counts, planned,/.test(app), null);
}

console.log(`\ncodex P5: ${count - fails} PASS, ${fails} FAIL of ${count} (${zone})`);
process.exit(fails ? 1 : 0);
