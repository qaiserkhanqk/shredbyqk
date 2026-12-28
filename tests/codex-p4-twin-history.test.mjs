/**
 * Codex regression brief 23 Dec 2026, Phase 4: the digital twin's history uses the shared evidence contract.
 *
 * Reproduced defect: a genuine workout 16 days ago, and today only a PREVIEW set. js/firstaction.js (the qualifying
 * action rule, built on js/evidence.js) sees one genuine action. js/twin/records.js sessionsFrom reported two training
 * days and lapse() celebrated "back after 16 days". Aborted, invalid and future-dated sets did the same.
 * Production functions only; synthetic member.
 *
 * Run: NODE_PATH=<node_modules> TZ=Asia/Dubai node tests/codex-p4-twin-history.test.mjs   (and TZ=Asia/Karachi)
 */
import { readFileSync } from 'node:fs';
import { subjectOf, sessionsFrom, observationsFrom, lapse } from '../js/twin/records.js';
import { snapshot, month, shift } from '../js/twin/core.js';
import { story, muscleMap, coordinated } from '../js/twin/lab-core.js';
import { eligibleActions, actionDays } from '../js/firstaction.js';
import { recordOutcome } from '../js/workout-evidence.js';
import { LIB } from '../js/library.js';

let fails = 0, count = 0;
const check = (id, title, pass, observed) => { count++; if (!pass) fails++; console.log((pass ? 'PASS ' : 'FAIL ') + id + '  ' + title); if (!pass) console.log('     observed: ' + JSON.stringify(observed)?.slice(0, 600)); };
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
console.log('codex P4 · twin history · ' + zone);

const T = (k, h = 12) => new Date(`${k}T00:00:00`).getTime() + h * 3600e3;
const DAY = '2026-12-23', NOW = T(DAY, 15), OLD = shift(DAY, -16);
const EX = Object.keys(LIB).find(k => (LIB[k].muscles || []).includes('Quads')) || 'squat';
const set = (day, hour, x = {}) => ({ at: T(day, hour), ex: EX, reps: 8, kg: 40, workoutDay: day, workoutId: 'w-' + day, ...x });
const genuine = () => [set(OLD, 18, { id: 'a1' }), set(OLD, 18.1, { id: 'a2' })];
const twin = (S, now = NOW) => { const subject = subjectOf(S); const sessions = sessionsFrom(S, { subject, day: DAY, lib: LIB, now }); return { sessions, lapse: lapse(sessions, DAY), snap: snapshot({ subject, day: DAY, consent: true, rows: observationsFrom(S, { subject, day: DAY, now }), sessions }) }; };

/* ---------- the audited case ---------- */
{
  const S = { sessions: [...genuine(), set(DAY, 9, { id: 'p1', preview: true })] };
  const t = twin(S), acts = actionDays(S, { now: NOW });
  check('P4-01', 'audited case: the qualifying-action rule sees one genuine training day', acts.length === 1 && acts[0] === OLD, acts);
  check('P4-02', 'audited case: the twin sees the same one training day (a preview set is not a workout)', t.sessions.length === 1 && t.sessions[0].day === OLD, t.sessions.map(x => x.day));
  check('P4-03', 'audited case: no "back after 16 days" from a preview set; the last workout is still 16 days ago', t.lapse.returnedAfter === null && t.lapse.since === 16, t.lapse);
  check('P4-04', 'audited case: the monthly story and the muscle map do not use the preview set', month(t.snap).sessions === 1 && muscleMap(t.snap).every(r => r.sessions === 0) && /1 training day this month/.test(story(t.snap).win || ''), { month: month(t.snap).sessions, win: story(t.snap).win });
}

/* ---------- every disqualified record class, alone and beside genuine history ---------- */
const BAD = {
  preview: { preview: true }, aborted: { aborted: true }, invalid: { invalid: true }, deleted: { deleted: true }, deletedAt: { deletedAt: NOW - 1 },
  'status-deleted': { status: 'deleted' }, demo: { demo: true }, warmup: { type: 'W' }, 'zero-work': { reps: 0, kg: 40 }, draft: { draft: true }, unconfirmed: { confirmed: false },
};
for (const [name, mark] of Object.entries(BAD)) {
  const alone = twin({ sessions: [set(DAY, 9, { id: 'x', ...mark })] });
  const beside = twin({ sessions: [...genuine(), set(DAY, 9, { id: 'x', ...mark })] });
  check('P4-10-' + name, `${name}: never a workout, alone or beside genuine history; no comeback`, alone.sessions.length === 0 && alone.lapse.since === null && beside.sessions.length === 1 && beside.lapse.returnedAfter === null && beside.lapse.since === 16, { alone: alone.sessions.length, beside: beside.sessions.map(x => x.day), lapse: beside.lapse });
}
{
  // Future-dated: a set stamped tomorrow, and one stamped an hour ahead on today's own day.
  const tomorrow = twin({ sessions: [...genuine(), set(shift(DAY, 1), 9, { id: 'f1' })] });
  check('P4-11', 'future-dated (tomorrow): not a workout', tomorrow.sessions.length === 1 && tomorrow.lapse.returnedAfter === null, tomorrow.sessions.map(x => x.day));
  const ahead = twin({ sessions: [...genuine(), set(DAY, 16.5, { id: 'f2' })] }); // NOW is 15:00
  check('P4-12', 'future-dated (later today than the clock): not a workout yet, so no comeback is claimed', ahead.sessions.length === 1 && ahead.lapse.returnedAfter === null, ahead.sessions.map(x => x.day));
  // The clock is real and bounded: with no clock passed, a set dated after the review day's end is still refused.
  const noClock = sessionsFrom({ sessions: [...genuine(), set(shift(DAY, 3), 9, { id: 'f3', workoutDay: DAY })] }, { subject: 'local', day: DAY, lib: LIB });
  check('P4-13', 'no unbounded future cutoff: without a clock, a set timed after the review day cannot count (even filed under today)', noClock.length === 1, noClock.map(x => x.day));
  const src = readFileSync(new URL('../js/twin/records.js', import.meta.url), 'utf8'), ui = readFileSync(new URL('../js/twin/twin-ui.js', import.meta.url), 'utf8');
  check('P4-14', 'js/twin/records.js no longer defaults the clock to Infinity, and the screen passes the real clock', !/now = Infinity/.test(src) && /sessionsFrom\(S, \{ subject, day, lib: host\.lib, now \}\)/.test(ui), null);
}
{
  // Duplicate set ids (a sync replay, a second device): one set, and never a second workout.
  const dup = set(DAY, 9, { setId: 'same' });
  const t = twin({ sessions: [dup, { ...dup }, { ...dup, workoutId: 'w-copy' }] });
  check('P4-15', 'duplicate set ids count once: one workout, not two', t.sessions.length === 1, t.sessions.map(x => x.id));
}

/* ---------- genuine things stay, with their true names ---------- */
{
  const S = { sessions: [...genuine(), set(DAY, 9, { id: 'g1' }), set(DAY, 9.1, { id: 'g2' })] };
  const t = twin(S);
  check('P4-20', 'control: a genuine return after 16 days IS a comeback', t.sessions.length === 2 && t.lapse.returnedAfter === 16 && t.lapse.since === 0, t.lapse);
  check('P4-21', 'the twin and the qualifying-action rule agree on the training days', JSON.stringify(actionDays(S, { now: NOW })) === JSON.stringify([...new Set(t.sessions.map(x => x.day))]), { acts: actionDays(S, { now: NOW }), twin: t.sessions.map(x => x.day) });
}
{
  // Safety stop: kept correction from 23 Dec (never a completed workout).
  const w = { opportunityId: `${DAY}:am`, workoutDay: DAY, workoutSlot: 'am', workoutId: 'w-stop' };
  const S = { sessions: [...genuine(), set(DAY, 9, { id: 's1', ...w }), set(DAY, 9.1, { id: 's2', ...w })], opportunities: [] };
  recordOutcome(S, w, 'safety-stop', T(DAY, 9.2));
  const t = twin(S);
  check('P4-22', 'kept: a workout stopped for safety is not a workout and not a comeback', t.sessions.length === 1 && t.lapse.returnedAfter === null && S.sessions.length === 4, t.sessions.map(x => x.day));
}
{
  // A partial session: real work, ended early. It is acknowledged as what it was, never as the whole planned session.
  const w = { opportunityId: `${DAY}:am`, workoutDay: DAY, workoutSlot: 'am', workoutId: 'w-part' };
  const S = { sessions: [set(DAY, 9, { id: 'q1', ...w })], opportunities: [] };
  recordOutcome(S, w, 'stopped', T(DAY, 9.2));
  const part = twin(S).sessions;
  const F = { sessions: [set(DAY, 9, { id: 'c1', ...w })], opportunities: [] }; recordOutcome(F, w, 'completed', T(DAY, 9.2));
  const fin = twin(F).sessions, plain = twin({ sessions: [set(DAY, 9, { id: 'n1' })] }).sessions;
  check('P4-23', 'a partial session is real work, named partial; a finished one is named completed; no record → unknown', part.length === 1 && part[0].outcome === 'partial' && fin[0]?.outcome === 'completed' && plain[0]?.outcome === 'unknown', { part: part[0]?.outcome, fin: fin[0]?.outcome, plain: plain[0]?.outcome });
}
{
  // Intended workout day is preserved: started 23:30 on the 22nd, last set after midnight.
  const S = { sessions: [set('2026-12-22', 23.5, { id: 'm1' }), { ...set('2026-12-23', 0.2, { id: 'm2' }), workoutDay: '2026-12-22', workoutId: 'w-2026-12-22' }] };
  const t = twin(S);
  check('P4-24', 'a workout that crosses midnight stays one workout on its intended day', t.sessions.length === 1 && t.sessions[0].day === '2026-12-22', t.sessions.map(x => x.day));
}
{
  // Account ownership: the review's subject follows the owner; another account's review never reuses these rows.
  const S = { ownerUid: 'acct-a', sessions: genuine() }, a = subjectOf(S), b = subjectOf({ ownerUid: 'acct-b' });
  check('P4-25', 'rows carry the owner\'s opaque subject, different per account, never the account id itself', a !== b && !a.includes('acct') && sessionsFrom(S, { subject: a, day: DAY, lib: LIB, now: NOW }).every(r => r.subject === a), { a, b });
}

/* ---------- correcting or deleting an entry recomputes, and leaves the rest alone ---------- */
{
  const S = { sessions: [...genuine(), set(DAY, 9, { id: 'g1' })] };
  const before = twin(S);
  S.sessions.find(s => s.id === 'g1').deleted = true; // the person deletes today's set
  const after = twin(S);
  check('P4-30', 'deleting today\'s only set removes today\'s workout and its comeback, and keeps the older workout', before.lapse.returnedAfter === 16 && after.sessions.length === 1 && after.sessions[0].day === OLD && after.lapse.returnedAfter === null && after.lapse.since === 16, { before: before.lapse, after: after.lapse });
  S.sessions.find(s => s.id === 'g1').deleted = false; // restored
  check('P4-31', 'restoring it brings the same answer back', twin(S).lapse.returnedAfter === 16, null);
}

/* ---------- the joined-up week never counts disqualified sets as sessions ---------- */
{
  const S = { sessions: [set(shift(DAY, -9), 18, { id: 'o1', workoutId: 'wa' }), set(shift(DAY, -10), 18, { id: 'o2', workoutId: 'wb' }), set(shift(DAY, -11), 18, { id: 'o3', workoutId: 'wc' }),
    set(shift(DAY, -1), 9, { id: 'p1', preview: true, workoutId: 'wp1' }), set(shift(DAY, -2), 9, { id: 'p2', aborted: true, workoutId: 'wp2' }), set(shift(DAY, -3), 9, { id: 'p3', invalid: true, workoutId: 'wp3' })] };
  const t = twin(S), co = coordinated(t.snap);
  check('P4-40', 'weekly comparison: three preview/aborted/invalid sets this week are zero workouts this week', t.sessions.filter(r => r.day >= shift(DAY, -6)).length === 0 && t.sessions.length === 3, t.sessions.map(x => x.day));
  void co;
}

console.log(`\ncodex P4: ${count - fails} PASS, ${fails} FAIL of ${count} (${zone})`);
process.exit(fails ? 1 : 0);
