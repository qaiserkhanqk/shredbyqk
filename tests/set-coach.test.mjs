// Everyday set coaching (js/set-coach.js) and the plan ledger (js/plan-ledger.js): QK movement brief, 15 Dec 2026,
// section 2 and scenarios Q04, Q05, Q06. Synthetic data only. Run: node tests/set-coach.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as S from '../js/set-coach.js';
import * as P from '../js/plan-ledger.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

// ---- Rest-timer line and replay picks
const reps = [92, 90, 91, 89, 93, 90, null, null, 104, 106].map((a, i) => ({ assessed: a != null, minAngle: a ?? undefined }));
const r = S.setReview({ completed: 10, reps });
ok(r.text === '10 reps completed. I could check 8. Your last two were shallower. Watch the replay or continue.', r.text);
ok(S.setReview({ completed: 5, reps: [90, 91, 90, 92, 91].map(a => ({ assessed: true, minAngle: a })) }).text === '5 reps completed.', 'nothing stands out → the counts only, no padding');
ok(/couldn't check/.test(S.setReview({ completed: 6, reps: [] }).text), 'no checked reps → says so, no form note');
const picks = S.replayPicks(reps);
ok(picks.map(p => p.why).join() === 'first,last,most consistent', JSON.stringify(picks)); // most changed is the last rep, listed once
ok(picks.every(p => reps[p.rep].assessed), 'replay offers only reps that were checked');

// ---- Q04: one cue helps, another keeps failing, a slow tempo is prescribed
const cues = { kneesIn: ['Push your knees out.', 'Spread the floor with your feet.'], hipsFirst: ['Chest and hips rise together.'], slow: ['Drive up a little faster.'] };
let st = S.newCueState(), said = [];
const run = (faults, ev = {}) => { const out = []; for (let i = 1; i <= faults.length; i++) { const x = S.nextCue(st, { faults: faults.slice(0, i), ...ev }, cues); st = x.state; if (x.cue) out.push([i, x.cue.text]); } return out; };
said = run(['kneesIn', 'kneesIn', null, null, null, null]);
ok(said.length === 1 && said[0][1] === 'Push your knees out.', `knees-in twice → one cue (${JSON.stringify(said)})`);
ok(st.helped.kneesIn === 'Push your knees out.', 'the next comparable reps changed → remembered as useful ("followed", not "caused")');
st = S.newCueState();
said = run(['hipsFirst', 'hipsFirst', 'hipsFirst', 'hipsFirst', 'hipsFirst', 'hipsFirst', 'hipsFirst', 'hipsFirst', 'hipsFirst', 'hipsFirst', 'hipsFirst', 'hipsFirst', 'hipsFirst', 'hipsFirst']);
ok(said.length <= 2 && said.every(([, t]) => t === 'Chest and hips rise together.'), `a failing cue with no reviewed alternative stops (${said.length} times)`);
ok(st.stopped.hipsFirst === true, 'then it is not repeated');
st = S.newCueState();
said = run(['kneesIn', 'kneesIn', 'kneesIn', 'kneesIn', 'kneesIn', 'kneesIn', 'kneesIn', 'kneesIn', 'kneesIn', 'kneesIn']);
ok(said.length === 2 && said[1][1] === 'Spread the floor with your feet.', 'a failed cue is swapped for the reviewed alternative once');
st = S.newCueState();
ok(run(['slow', 'slow', 'slow', 'slow'], { tempoSlowOk: true }).length === 0, 'a prescribed slow tempo is never hurried and never called fatigue');
ok(!/fatigued|you are tired|exhausted/i.test(readFileSync(new URL('../js/set-coach.js', import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, '')), 'no automatic fatigue label in any string the module can say');
st = S.newCueState({ mode: 'minimal' });
ok(run(['kneesIn', 'kneesIn', 'kneesIn']).length === 0, 'minimal mode: no technique cues');
ok(S.nextCue(S.newCueState({ mode: 'tracking' }), { faults: [], tracking: 'lost' }, cues).cue.kind === 'tracking', 'tracking-only mode still says step back into view');
ok(S.nextCue(S.newCueState(), { faults: ['kneesIn', 'kneesIn'], safety: 'Stop: sharp pain.' }, cues).cue.kind === 'safety', 'safety first');

// ---- Q05: 80 kg bench, target 8, 6 done; RIR differs; camera blocked; wearable missing
const bench = { equipment: 'Barbell', pattern: 'bench' };
const cam = { id: 'cam1', kind: 'camera', valid: true, slowing: true };
const a = S.betweenSets({ target: { kg: 80, reps: 8 }, done: { reps: 6, rir: 0 }, evidence: [cam], item: bench, rest: 120 });
ok(a.auto[0]?.kind === 'rest' && a.auto[0].to === 240 && a.auto[0].to - 120 <= S.REST.extraMax, 'a longer rest is applied on its own, within bounds, and can be undone');
const lp = a.proposals.find(p => p.kind === 'load');
ok(lp && lp.to.kg === 77.5 && lp.default === 'keep' && lp.options.join() === 'accept,keep,edit', `load review offered, not applied (${lp?.text})`);
ok(lp.why.some(w => /slower/.test(w)) && lp.evidence.includes('cam1'), 'the camera evidence is named in the reason');
const blocked = S.betweenSets({ target: { kg: 80, reps: 8 }, done: { reps: 6, rir: 0 }, evidence: [{ ...cam, valid: false }], item: bench, rest: 120 });
const bp = blocked.proposals.find(p => p.kind === 'load');
ok(bp && !bp.why.some(w => /slower|camera/.test(w)) && !bp.evidence.length && blocked.ignored[0].id === 'cam1', 'camera blocked → its evidence is removed, the manual answer still counts');
const r3 = S.betweenSets({ target: { kg: 80, reps: 8 }, done: { reps: 6, rir: 3 }, evidence: [cam], item: bench });
ok(!r3.proposals.some(p => p.kind === 'load') && /weight stays/.test(r3.explain.join(' ')), 'same set, 3 reps left → a different option: keep the weight');
const noRir = S.betweenSets({ target: { kg: 80, reps: 8 }, done: { reps: 6, rir: null }, item: bench });
ok(noRir.proposals.length === 1 && noRir.proposals[0].kind === 'ask', 'unknown effort → asks the one question needed');
const wear = S.betweenSets({ target: { kg: 80, reps: 8 }, done: { reps: 8, rir: 2 }, evidence: [{ id: 'w1', kind: 'wearable', valid: true, sleep: null }], item: bench });
ok(!wear.proposals.length && !wear.auto.length && wear.ignored[0].id === 'w1', 'a wearable (or missing sleep) alone never changes a set');
const pain = S.betweenSets({ target: { kg: 80, reps: 8 }, done: { reps: 6, rir: 0 }, evidence: [cam], discomfort: true, item: bench });
ok(pain.safety === 'pain-check' && !pain.proposals.length && !pain.auto.length, 'discomfort → the existing pain route first, no progression');
ok(!S.betweenSets({ target: { kg: 80, reps: 8 }, done: { reps: 6, rir: 0 }, inSet: true }).proposals.length, 'nothing changes while a set is under way');
ok(S.acceptReply({ beforeSet: 3 }, { startedSets: 2 }) && !S.acceptReply({ beforeSet: 3 }, { startedSets: 3 }), 'a late server reply never changes a set already begun');
ok(S.betweenSets({ target: { kg: 80, reps: 8 }, done: { reps: 8, rir: 4 }, item: bench }).proposals.every(p => !(p.to?.kg > 80)), 'never proposes more resistance from one easy set here');

// ---- Q06: shortened session, equipment changed, a decline, an undo, reconnecting twice
const T = 1_800_000_000_000;
const plan = { version: 1, sessions: [
  { id: '2026-12-15:gym-a', date: '2026-12-15', minutes: 50, items: [{ id: 'squat', sets: 4, reps: 6, kg: 100 }, { id: 'bench', sets: 4, reps: 8, kg: 80 }, { id: 'row', sets: 3, reps: 10, kg: 60 }, { id: 'curl', sets: 3, reps: 12, kg: 12 }] },
  { id: '2026-12-14:gym-b', date: '2026-12-14', minutes: 45, items: [{ id: 'rdl', sets: 3, reps: 8, kg: 90 }] },
  { id: '2026-12-17:gym-c', date: '2026-12-17', minutes: 45, items: [{ id: 'press', sets: 3, reps: 8, kg: 40 }] }] };
let L = P.createLedger(plan, ['2026-12-14:gym-b']);
const before = P.weeklyTotals(L);
let x = P.propose(L, { opId: 'o1', op: 'shorten', sessionId: '2026-12-15:gym-a', scope: 'session', from: { minutes: 50 }, to: { minutes: 25, items: ['squat', 'bench'] }, reason: '25 minutes available', now: T }); L = x.L; const p1 = x.id;
x = P.propose(L, { opId: 'o2', op: 'swap', sessionId: '2026-12-15:gym-a', scope: 'session', to: { from: 'bench', to: 'dbBench', kg: 30 }, reason: 'bench taken', now: T }); L = x.L; const p2 = x.id;
x = P.propose(L, { opId: 'o3', op: 'load', sessionId: '2026-12-17:gym-c', scope: 'recurring', to: { id: 'press', value: 42.5 }, evidence: ['cam9'], now: T }); L = x.L; const p3 = x.id;
x = P.propose(L, { opId: 'o4', op: 'reschedule', sessionId: '2026-12-17:gym-c', scope: 'session', to: '2026-12-15', now: T }); L = x.L; const p4 = x.id;
const ctx = (opId) => ({ opId, now: T + 1000, planVersion: L.active });
x = P.decide(L, p1, 'accept', ctx('d1')); ok(x.ok, 'shorter session accepted'); L = x.L;
x = P.decide(L, p2, 'accept', ctx('d2')); ok(x.ok, 'equipment swap accepted'); L = x.L;
x = P.decide(L, p4, 'accept', ctx('d4')); ok(!x.ok && x.reason === 'no-cramming', 'moving a session onto a day that already has one is refused');
x = P.decide(L, p4, 'keep', ctx('d4b')); ok(x.ok, 'the person declines the move'); L = x.L;
x = P.decide(L, p3, 'accept', ctx('d3')); ok(x.ok && L.active === 1 && x.L.active === 2, 'a recurring change makes plan version 2'); L = x.L;
ok(L.versions[0].sessions[2].items[0].kg === 40, 'the original programme (version 1) is unchanged');
x = P.undo(L, p3, { now: T + 2000, opId: 'u3' }); ok(x.ok && x.L.active === 1, 'undo returns to version 1; version 2 stays in history'); L = x.L;
// Reconnect twice: every operation replayed, in order, twice.
for (let k = 0; k < 2; k++) {
  for (const [id, d, op] of [[p1, 'accept', 'd1'], [p2, 'accept', 'd2'], [p4, 'keep', 'd4b'], [p3, 'accept', 'd3']]) { const y = P.decide(L, id, d, { opId: op, now: T + 5000, planVersion: L.active }); ok(y.ok && y.already, `replay ${op} → no second change`); L = y.L; }
  const y = P.undo(L, p3, { now: T + 5000, opId: 'u3' }); ok(y.ok && y.already, 'replayed undo → no second undo'); L = y.L;
}
const eff = P.effective(L), a1 = eff.find(s => s.id === '2026-12-15:gym-a');
ok(a1.minutes === 25 && a1.items.map(i => i.id).join() === 'squat,dbBench', `one consistent active session (${JSON.stringify(a1.items.map(i => i.id))})`);
const after = P.weeklyTotals(L);
ok(after.minutes === before.minutes - 25 && after.sets === before.sets - 6 && after.volume === before.volume - (4 * 8 * 80 + 3 * 10 * 60 + 3 * 12 * 12) + 4 * 8 * 30, `weekly totals follow the accepted edits (${JSON.stringify(after)})`);
ok(P.effective(L).find(s => s.id === '2026-12-14:gym-b').items[0].kg === 90, 'completed work never changes');
x = P.propose(L, { opId: 'o5', op: 'load', sessionId: '2026-12-14:gym-b', scope: 'session', to: { id: 'rdl', value: 95 }, now: T }); L = x.L;
ok(!P.decide(L, x.id, 'accept', ctx('d5')).ok, 'a completed session cannot be edited');
x = P.propose(L, { opId: 'o6', op: 'load', sessionId: '2026-12-17:gym-c', scope: 'recurring', to: { id: 'press', value: 42.5 }, now: T }); L = x.L;
const stale = P.decide(L, x.id, 'accept', { opId: 'd6', now: T, planVersion: 99 });
ok(!stale.ok && stale.reason === 'stale' && stale.reopen, 'a decision against an old plan version is refused and re-opened');
ok(!P.decide(L, x.id, 'accept', { opId: 'd6b', now: T, planVersion: L.active, startedSessions: ['2026-12-17:gym-c'] }).ok, 'a session already started is never edited');
const w = P.withdrawEvidence(L, 'cam9');
ok(w.flagged === 1 && w.L.proposals[p3].recheck && w.L.log.length === L.log.length, 'withdrawn evidence flags its change for re-evaluation; history is kept');
ok(P.propose(L, { opId: 'o1', op: 'shorten', sessionId: 'x', now: T }).already, 'the same proposal delivered twice is recorded once');
console.log(`set-coach + plan-ledger: ${n} checks passed`);
