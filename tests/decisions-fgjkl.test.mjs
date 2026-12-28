// QK decisions F, G, J, K and L (pre-launch brief, 20 Dec 2026). Pure logic; synthetic members only.
// The server side is tests/prelaunch-integrity.pglite.mjs. Run in both zones:
//   TZ=Asia/Dubai node tests/decisions-fgjkl.test.mjs   and   TZ=Asia/Karachi node tests/decisions-fgjkl.test.mjs
import { activityGate } from '../js/activity-gate.js';
import * as RF from '../js/rehab-flow.js';
import { decideShare, shareWork, ackShareUpload, ackShareRemoval, endShare, endedCopies, removeEndedCopy, shareStatus } from '../js/rehab-share.js';
import { requestReview, reviewToSend, ackReview, applyReviewAck, reviewStates, ackLine, reviewStatus } from '../js/joints.js';
import * as P from '../js/periods.js';
import { weekScore } from '../js/leaderboard.js';
import { planUploads } from '../js/scoresync.js';
import { reconcile, pending, opRow, localSets, legacyCandidates, decideLegacy, restoredLegacy } from '../js/setsync.js';
import { cycleEntry, cycleSwitchShown, cycleHomeCard, cycleRowShown, cycleOffered } from '../js/cycle/visibility.js';

let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d !== undefined ? '  — ' + JSON.stringify(d).slice(0, 300) : ''}`); };
const U = iso => Date.parse(iso), D = 864e5;
const NOW = U('2026-12-19T06:00:00Z'); // Sat 19 Dec, 10:00 Dubai / 11:00 Karachi

/* ---------- G. Urgent warnings stay until a clinician checks them ---------- */
{
  const hits = ['Is the area hot, red and swollen?'];
  // "OK, I'll get checked first" at the start: no programme is created, but the warning is kept.
  const S = { rehab: { active: null, history: [] } };
  RF.recordWarning(S.rehab, 'urgent', hits, { now: NOW, where: 'start' });
  ok('G an urgent sign answered with "OK" is kept on the rehab record', RF.flagOpen(S.rehab.warning) && S.rehab.warning.level === 'urgent');
  const g = activityGate(S, { now: NOW });
  ok('G it holds training and steps even with no programme running', g.exercise === false && g.steps === false && g.reason === 'warning', g);
  ok('G still held days later and after a restart', activityGate(JSON.parse(JSON.stringify(S)), { now: NOW + 5 * D }).reason === 'warning');
  ok('G "soon" and "assess" are advice only: not kept', RF.recordWarning({}, 'soon', hits) === null && RF.recordWarning({}, 'assess', hits) === null);
  // 21 Dec 2026, QK: self-clear ON FOR REVIEW, unsigned (docs/rehab/self-clear-protocol.md). Checked on copies so the
  // warning below stays open for the clinician checks.
  ok('G the self-clearance protocol is on for review, unsigned, with no signer named', RF.SELF_CLEAR.approved === true && RF.SELF_CLEAR.review === true && RF.SELF_CLEAR.signed === false && RF.SELF_CLEAR.by === null && Object.isFrozen(RF.SELF_CLEAR));
  { const C = structuredClone(S); const r0 = RF.resolveWarning(C.rehab, 'safety-recheck', { now: NOW + 60e3, level: null });
    ok('G a same-day clean re-answer never clears it', !r0.ok && RF.flagOpen(C.rehab.warning), r0); }
  { const C = structuredClone(S); const r1 = RF.resolveWarning(C.rehab, 'safety-recheck', { now: NOW + 2 * D, level: 'urgent' });
    ok('G a later-day re-answer that still has a warning sign never clears it', !r1.ok && RF.flagOpen(C.rehab.warning), r1); }
  // 23 Dec 2026 (Codex regression brief, Phase 2), deliberate change: the unsigned review protocol no longer clears for a
  // client. The old check is kept inside internal review (review:true, the owner preview), and a stricter one is added.
  { const C = structuredClone(S); const rc = RF.resolveWarning(C.rehab, 'safety-recheck', { now: NOW + 2 * D, level: null });
    ok('G unsigned protocol: a client\'s later-day clean re-answer does not clear it', !rc.ok && rc.why === 'clinician-needed' && RF.flagOpen(C.rehab.warning), rc); }
  { const C = structuredClone(S); const r2 = RF.resolveWarning(C.rehab, 'safety-recheck', { now: NOW + 2 * D, level: null, review: true });
    ok('G under the review protocol (internal review) a later-day clean re-answer clears it, and the warning stays in the history', r2.ok && !RF.flagOpen(C.rehab.warning) && C.rehab.warning?.resolved?.how === 'safety-recheck' && C.rehab.warning.resolved.review === true, r2); }
  // A second sign is added to the open one; the more serious leads; the first date stays.
  RF.recordWarning(S.rehab, 'emergency', ['Chest pain?'], { now: NOW + D, where: 'Weekly check-in' });
  ok('G a newer sign joins the open warning; emergency leads; first date kept', S.rehab.warning.level === 'emergency' && S.rehab.warning.at === NOW && S.rehab.warning.also.length === 1);
  // Clinician mode clears it, by name, and the history stays.
  ok('G clinician route needs a name', !RF.resolveWarning(S.rehab, 'clinician', { now: NOW + 2 * D }).ok);
  const c = RF.resolveWarning(S.rehab, 'clinician', { now: NOW + 2 * D, by: 'Test Physio (Physiotherapist)' });
  ok('G a clinician clears it, logged under their name', c.ok && !RF.flagOpen(S.rehab.warning) && /Test Physio/.test(S.rehab.log.at(-1).text) && activityGate(S, { now: NOW + 2 * D }).exercise === true);
  RF.recordWarning(S.rehab, 'urgent', hits, { now: NOW + 3 * D });
  ok('G a new sign after clearance starts a new warning; the cleared one is kept in the history', RF.flagOpen(S.rehab.warning) && S.rehab.warnings.length === 1 && S.rehab.warnings[0].resolved.how === 'clinician');
  // Ending a programme with an open acknowledgement keeps the hold (the app copies it to rehab.warning, js/app.js #endYes).
  const S2 = { rehab: { active: { cond: 'pfps', flagAck: { at: NOW, level: 'urgent', hits } }, history: [] } };
  RF.recordWarning(S2.rehab, S2.rehab.active.flagAck.level, S2.rehab.active.flagAck.hits, { now: NOW });
  S2.rehab.history.push({ ...S2.rehab.active, endedAt: NOW + D }); S2.rehab.active = null;
  ok('G ending the programme does not lift the hold', activityGate(S2, { now: NOW + D }).reason === 'warning');
  ok('G openWarning prefers the running programme, then the person\'s record', RF.openWarning({ rehab: { active: { flagAck: { at: 1, level: 'urgent' } }, warning: { at: 2, level: 'urgent' } } }).at === 1 && RF.openWarning(S2).at === NOW);
  // carryFlag: a replacement plan on a later day keeps the warning open.
  const prev = { flagAck: { at: NOW, level: 'urgent', hits } };
  ok('G a replacement plan the same day keeps it open', RF.flagOpen(RF.carryFlag(prev, null, { now: NOW + 60e3 })));
  // 23 Dec 2026 (Codex P2), deliberate change: cleared only inside internal review; for a client it is carried open.
  ok('G a replacement plan on a later day with clean answers clears it under the review protocol, in internal review (21 Dec 2026)', !RF.flagOpen(RF.carryFlag(prev, null, { now: NOW + 3 * D, review: true })));
  ok('G unsigned protocol: for a client the replacement plan carries the warning open', RF.flagOpen(RF.carryFlag(prev, null, { now: NOW + 3 * D })));
  ok('G a new warning in the replacement always wins', RF.flagOpen(RF.carryFlag(prev, { at: NOW + 3 * D, level: 'urgent', hits }, { now: NOW + 3 * D })));
}

/* ---------- F. Ending a shared programme; coach "received"; three separate states ---------- */
{
  const R = { active: { cond: 'pfps', startedAt: NOW - 30 * D, notes: [] }, history: [], unshare: [] };
  decideShare(R, R.active, true, { now: NOW - 20 * D, owner: 'u1' });
  const up = shareWork(R, 'u1').ops.find(o => o.op === 'upsert'); ackShareUpload(R, up, 'u1');
  const p = R.active;
  endShare(R, p, { now: NOW, owner: 'u1' }); R.history.push({ ...p, endedAt: NOW }); R.active = null;
  ok('F ending stops all future sharing: nothing to upload', !shareWork(R, 'u1').ops.some(o => o.op === 'upsert'), shareWork(R, 'u1'));
  ok('F by default the shared copy is not deleted (past records under existing permissions)', !shareWork(R, 'u1').ops.some(o => o.op === 'delete'));
  ok('F the programme log says sharing stopped and the copy stays', /Sharing stopped/.test(R.history[0].notes.at(-1).text));
  ok('F the ended programme is listed as still having a shared copy', endedCopies(R).length === 1);
  ok('F the share status of the ended programme says off, not shared', shareStatus(R.history[0], R).state !== 'shared');
  removeEndedCopy(R, R.history[0], { now: NOW + D });
  const del = shareWork(R, 'u1').ops.find(o => o.op === 'delete');
  ok('F the person can still ask for the copy to be deleted later', !!del && endedCopies(R).length === 0);
  ackShareRemoval(R, del, 'u1');
  ok('F the confirmed removal is recorded on the ended programme', R.history[0].share.ack.on === false && !shareWork(R, 'u1').ops.length);
  const R2 = { active: { cond: 'pfps', notes: [] }, history: [], unshare: [] };
  decideShare(R2, R2.active, true, { now: NOW - D, owner: 'u1' });
  endShare(R2, R2.active, { now: NOW, removeCopy: true, owner: 'u1' });
  ok('F "also delete their copy" when ending queues the removal', shareWork(R2, 'u1').ops.some(o => o.op === 'delete'));
  ok('F ending an unshared programme changes nothing', endShare({}, { notes: [] }, { now: NOW }).share === undefined);

  // Review request: received ≠ reviewed ≠ cleared.
  const J = {}; const r = requestReview(J, 'Knee worse after stairs', NOW);
  const t = reviewToSend(J); ackReview(J, t, NOW + 1000);
  ok('F a coach mark for a revision the phone never sent is ignored', !applyReviewAck(J, { review_id: r.id, review_rev: 5, acked_at: new Date(NOW + 2000).toISOString() }));
  ok('F a coach mark for another request is ignored', !applyReviewAck(J, { review_id: 'other', review_rev: 1, acked_at: new Date(NOW).toISOString() }));
  ok('F the matching mark is applied', applyReviewAck(J, { review_id: r.id, review_rev: 1, acked_at: new Date(NOW + 3000).toISOString() }));
  const plan = { notes: [], flagAck: { at: NOW - D, level: 'urgent' } };
  const st = reviewStates(J, plan);
  ok('F received is true; reviewed and cleared stay false', st.received && !st.reviewed && !st.cleared, st);
  ok('F the line says received only, never reviewed or cleared', /received/.test(ackLine(J)) && /not a review/.test(ackLine(J)) && /does not clear/.test(ackLine(J)));
  ok('F received changes nothing the app allows', RF.flagOpen(plan.flagAck) && activityGate({ rehab: { active: plan } }, { now: NOW }).reason === 'warning');
  { const tx = reviewStatus(J, { linked: true }).text || ''; ok('F the existing status still never says the physio read it', /does not mean your physio has read it/.test(tx) && !/reviewed/i.test(tx), tx); }
  requestReview(J, 'Knee worse after stairs and swelling', NOW + 5000);
  ok('F an edited request (new revision) is no longer "received"', !reviewStates(J, plan).received && ackLine(J) === '');
  plan.notes.push({ at: NOW + 6000, by: 'Test Physio', text: 'Test Physio (Physiotherapist): note.' });
  ok('F a clinician action after the request counts as reviewed, separately', reviewStates(J, plan).reviewed && !reviewStates(J, plan).cleared);
}

/* ---------- J. Community time zones ---------- */
{
  const DXB = 'Asia/Dubai', KHI = 'Asia/Karachi';
  ok('J the zones are the two QK named', P.ZONE_LIST.length === 2 && P.validZone(DXB) && P.validZone(KHI) && !P.validZone('Europe/London'));
  const S = {};
  ok('J no setting: Dubai, as before', P.communityZone(S) === DXB && P.compDayKey(S, U('2026-12-20T19:30:00Z')) === '2026-12-20');
  ok('J a new member with no scores sent takes the zone at once', P.setCommunityZone(S, KHI, NOW, { fresh: true }) && P.compDayKey(S, U('2026-12-20T19:30:00Z')) === '2026-12-21');
  // Midnight boundaries on the community clock, wherever the phone is (travel).
  ok('J Karachi midnight: 18:59 UTC Sunday is Sunday, 19:00 UTC is Monday', P.compDayKey(S, U('2026-12-20T18:59:00Z')) === '2026-12-20' && P.compDayKey(S, U('2026-12-20T19:00:00Z')) === '2026-12-21');
  ok('J travel: the phone\'s clock is never used (same answer in both test zones)', P.compWeekKeyFor(S, U('2026-12-20T19:30:00Z')) === '2026-12-21');
  // Dubai → Karachi during a week: effective at the end of that week in Dubai.
  const A = {}; P.setCommunityZone(A, KHI, U('2026-12-17T10:00:00Z'));
  ok('J a change takes effect when the running week closes in the old zone', A.compTz[0].from === U('2026-12-20T20:00:00Z'), A.compTz);
  ok('J …so the running week is scored entirely in Dubai', P.compDayKey(A, U('2026-12-20T19:30:00Z')) === '2026-12-20');
  ok('J …and the next week in Karachi', P.compDayKey(A, U('2026-12-21T19:30:00Z')) === '2026-12-22' && P.zoneAt(A, U('2026-12-22T00:00:00Z')) === KHI);
  // Karachi → Dubai: the hour after Karachi's midnight would fall on the closed Sunday in Dubai; it is the new Monday.
  const B = { compTz: [{ tz: KHI, from: 0 }] }; P.setCommunityZone(B, DXB, U('2026-12-17T10:00:00Z'));
  ok('J Karachi → Dubai switches at Karachi\'s midnight', B.compTz[1].from === U('2026-12-20T19:00:00Z'));
  ok('J the hour between Karachi and Dubai midnight counts on the new Monday, never on the closed Sunday', P.compDayKey(B, U('2026-12-20T19:30:00Z')) === '2026-12-21');
  ok('J the week after the change starts at the switch instant', P.compWeekStartFor(B, U('2026-12-21T10:00:00Z')) === U('2026-12-20T19:00:00Z'));
  // Every instant across both changes gets exactly one day, and days never go backwards.
  for (const [name, X] of [['Dubai → Karachi', A], ['Karachi → Dubai', B]]) {
    let last = '', back = 0;
    for (let t = U('2026-12-20T12:00:00Z'); t < U('2026-12-21T12:00:00Z'); t += 5 * 60e3) { const k = P.compDayKey(X, t); if (k < last) back++; last = k; }
    ok(`J ${name}: no instant moves back a day (nothing counted twice or dropped)`, back === 0);
  }
  // A workout in the switch hour counts once, in exactly one week.
  const set = { at: U('2026-12-20T19:30:00Z'), ex: 'squat', name: 'Squat', reps: 8, kg: 60 };
  const SB = { ...JSON.parse(JSON.stringify(B)), sessions: [set], profile: { age: 30 } };
  const w1 = weekScore(SB, U('2026-12-14T00:00:00Z') - 5 * 3600e3, U('2026-12-22T12:00:00Z'), { rule: 'v1' });
  const w2 = weekScore(SB, P.compWeekStartFor(SB, U('2026-12-22T12:00:00Z')), U('2026-12-22T12:00:00Z'), { rule: 'v1' });
  ok('J Karachi → Dubai: the switch-hour workout is in the new week only', w2.parts.train > 0 && w1.parts.train === 0, { w1: w1.parts, w2: w2.parts });
  // Uploads: one row per week, Monday keys, no duplicates across a change.
  const up = planUploads(SB, { now: U('2026-12-22T12:00:00Z'), uid: 'u' });
  const weeks = up.rows.map(r => r.week);
  ok('J score uploads carry each week once, on Monday keys', new Set(weeks).size === weeks.length && weeks.every(w => new Date(`${w}T12:00:00Z`).getUTCDay() === 1), weeks);
  // Cancelling a change before it takes effect, and repeating the same zone, change nothing.
  const C = {}; P.setCommunityZone(C, KHI, NOW); P.setCommunityZone(C, DXB, NOW + 3600e3);
  ok('J a change cancelled before its week closes leaves no trace', C.compTz.length === 0 && P.zoneAt(C, NOW + 30 * D) === DXB);
  ok('J setting the zone already in force changes nothing', P.setCommunityZone(A, KHI, U('2026-12-25T10:00:00Z')) === false);
  ok('J an unknown zone from a server is ignored', P.setCommunityZone({}, 'Mars/Base', NOW) === false);
  // History: an old week keeps the zone it had.
  ok('J history: a week before the change keeps Dubai days', P.compDayKey(A, U('2026-12-13T19:30:00Z')) === '2026-12-13');
}

/* ---------- K. Sets deleted on older app versions ---------- */
{
  const S = { sessions: [{ at: U('2026-12-10T08:00:00Z'), ex: 'squat', reps: 5, kg: 60 }, { at: U('2026-12-18T08:00:00Z'), ex: 'bench', reps: 5, kg: 40 }] };
  reconcile(S, 'u1', NOW);
  const server = [
    { at: '2026-12-12T08:00:00.000Z', ex: 'row', rev: 0, op_id: null },        // ambiguous: in range, unknown here
    { at: '2026-11-01T08:00:00.000Z', ex: 'curl', rev: 0, op_id: null },       // before this phone's history: never asked
    { at: '2026-12-10T08:00:00.000Z', ex: 'squat', rev: 1, op_id: null },      // this phone has it
    { at: '2026-12-15T08:00:00.000Z', ex: 'press', rev: 2, op_id: 'dev:x:1' }, // written by the new sync: not legacy
    { at: '2026-12-16T08:00:00.000Z', ex: 'dip', rev: 1, op_id: null, deleted_at: '2026-12-16T09:00:00Z' }, // already a tombstone
  ];
  const c = legacyCandidates(S, server, 'u1');
  ok('K only ambiguous rows inside this phone\'s own history are offered', c.length === 1 && c[0].ex === 'row', c);
  ok('K nothing is offered on a phone with no sets (e.g. after a reinstall)', legacyCandidates({ cloud: { sets: { uid: 'u1', items: {} } } }, server, 'u1').length === 0);
  ok('K nothing is offered for another account\'s ledger', legacyCandidates(S, server, 'u2').length === 0);
  ok('K nothing is removed without an answer', pending(S.cloud.sets).every(([k]) => !k.startsWith('row@')));
  decideLegacy(S, c, 'keep', { now: NOW });
  ok('K "Keep" is remembered: never asked again', legacyCandidates(S, server, 'u1').length === 0 && !pending(S.cloud.sets).some(([k]) => k.startsWith('row@')));
  const S2 = JSON.parse(JSON.stringify(S)); delete S2.cloud.sets.legacy;
  decideLegacy(S2, legacyCandidates(S2, server, 'u1'), 'remove', { now: NOW });
  const op = pending(S2.cloud.sets).find(([k]) => k.startsWith('row@'));
  const row = op && opRow(S2.cloud.sets, op[0], op[1], localSets(S2));
  ok('K "Remove" queues a numberless tombstone against the server\'s revision, marked as a legacy removal', row?.deleted && row.base_rev === 0 && /:legacy-del$/.test(row.op_id) && row.reps === undefined, row);
  reconcile(S2, 'u1', NOW + 1000);
  ok('K the queued removal survives the next reconcile (the phone never had the set)', pending(S2.cloud.sets).some(([k]) => k.startsWith('row@')));
  restoredLegacy(S2, op[0]);
  ok('K an undo drops the removal and keeps the set', !S2.cloud.sets.items[op[0]] && S2.cloud.sets.legacy[op[0]].how === 'keep');
}

/* ---------- L. Cycle privacy switch ---------- */
{
  const woman = { profile: { gender: 'woman', sex: 'female', age: 30 }, prefs: {} };
  ok('L an adult woman is offered Cycle from Me', cycleEntry(woman) && cycleOffered(woman));
  const tracker = { profile: { gender: 'woman', sex: 'female', age: 30 }, prefs: { cycleHidden: true }, cycle: { periods: [{ start: '2026-12-01' }] } };
  ok('L hidden: not on Home and not in Longevity', !cycleHomeCard(tracker, { tracking: true }) && !cycleRowShown(tracker, { tracking: true }));
  ok('L hidden: her records are still reachable from Me', cycleEntry(tracker, { tracking: true }));
  ok('L the switch is in Cycle whenever she has records or tracks', cycleSwitchShown(tracker, { tracking: true }) && !cycleSwitchShown({ profile: { gender: 'man', age: 40 } }));
  const other = { profile: { gender: 'other', sex: null, age: 35 }, prefs: { cycleHidden: true } };
  ok('L someone who tracks keeps access whatever the gender answer', cycleEntry(other, { tracking: true }) && !cycleEntry(other));
  ok('L the age rule is unchanged: never for under-18s', !cycleEntry({ profile: { gender: 'woman', age: 16 }, cycle: { periods: [1] } }, { tracking: true }));
  const shown = { ...tracker, prefs: { cycleHidden: false } };
  ok('L shown again: back on Home and in Longevity, records untouched', cycleHomeCard(shown, { tracking: true }) && cycleRowShown(shown, { tracking: true }) && shown.cycle.periods.length === 1);
}

console.log(`decisions-fgjkl (${process.env.TZ || 'system zone'}): ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
