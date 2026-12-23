// Journey brief Pass A (trust), 19 Dec 2026: one unresolved urgent rehab warning everywhere (check 10), and the urgent
// eye and ear answer first in Longevity with a consistent record (checks 16-17). Synthetic data only.
// The browser journey for the same rules is tests/journey-trust-ui.cjs.
// Run: TZ=Asia/Dubai node tests/journey-trust.test.mjs   (and TZ=Asia/Karachi)
import { activityGate, GATE_TEXT } from '../js/activity-gate.js';
import { progressionGuard } from '../js/rehab-guard.js';
import { answersCheck } from '../js/rehab-flow.js';
import { upcomingTraining } from '../js/reminders.js';
import { weekScore } from '../js/leaderboard.js';
import { compWeekStart } from '../js/periods.js';
import * as BIO from '../js/biology.js';
import * as LG from '../js/lghome.js';
import { URGENT } from '../js/senses.js';

let RF = {};
try { RF = await import('../js/rehab-flow.js'); } catch { /* old build */ }
let pass = 0, fail = 0;
const ok = (name, cond, info) => { if (cond) { pass++; console.log('ok  ', name); } else { fail++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info)); } };
const DAY = 864e5;
const now = new Date(2026, 11, 19, 10, 0).getTime(), tomorrow = now + DAY;
const ack = (level = 'urgent', at = now) => ({ at, level, hits: ['Is the area hot, red and swollen?'] });
const rehabWith = (flagAck, extra = {}) => ({ rehab: { active: { cond: 'pfps', phase: 0, startedAt: now, checkins: [], notes: [], flagAck, ...extra } } });

/* ---------- Check 10: one restriction everywhere ---------- */
{
  const S = rehabWith(ack());
  const g = activityGate(S, { now });
  ok('urgent acknowledged warning: no training suggestion', g.exercise === false, g);
  ok('urgent acknowledged warning: no step challenge either', g.steps === false);
  ok('the reason is the warning, and its line names no symptom', g.reason === 'warning' && !/hot|red|swollen/i.test(g.text) && /get this checked before you exercise/.test(g.text), g.text);
  ok('progression is held by the same record (rehab-guard)', progressionGuard({ redFlag: S.rehab.active.flagAck }).allowed === false);
  ok('the warning line exists and keeps the rehab screen\'s own advice', /Our advice: get this checked before you exercise/.test(GATE_TEXT.warning || ''));

  // Emergency acknowledgements behave the same; "soon" and "assess" do not hold other activity (unchanged rule).
  ok('emergency acknowledgement also holds', activityGate(rehabWith(ack('emergency')), { now }).exercise === false);
  ok('a "soon" acknowledgement does not add this hold (reviewed REASK_LEVELS unchanged)', activityGate(rehabWith(ack('soon')), { now }).exercise === true);
  ok('no acknowledgement: a running rehab plan still allows training (counterpart)', activityGate(rehabWith(null), { now }).exercise === true);

  // Acknowledgement alone never clears it: the next day, and after a restart (JSON round trip), it still holds.
  ok('next day: still held', activityGate(S, { now: tomorrow }).exercise === false);
  const restored = JSON.parse(JSON.stringify(S));
  ok('after a restart (saved and loaded): still held', activityGate(restored, { now: tomorrow }).exercise === false);
  ok('a paused programme still reads as the pause, most serious first', activityGate(rehabWith(ack(), { paused: { at: now, where: 'Session stopped' } }), { now }).reason === 'safety-stop');

  // Reminders and the leaderboard read the same decision.
  const plan = { days: [0, 1, 2, 3, 4, 5, 6], time: '18:00' };
  const list = upcomingTraining(plan, { now, skip: d => activityGate(S, { now: d.getTime() }).exercise === false });
  ok('training reminders: none while the warning is open', list.length === 0, list.length);
  const board = weekScore({ ...S, plan }, compWeekStart(now), now);
  const phys = t => t.part === 'train' || t.part === 'steps';
  ok('leaderboard: no train or step tip, and the restriction is given', !(board.suggestions || board.tips || []).some(phys) && board.restriction?.reason === 'warning', { tips: board.tips, restriction: board.restriction });

  // Proper resolution.
  ok('flagOpen / resolveFlag / carryFlag exist', typeof RF.flagOpen === 'function' && typeof RF.resolveFlag === 'function' && typeof RF.carryFlag === 'function');
  if (RF.resolveFlag) {
    const same = rehabWith(ack());
    const r1 = RF.resolveFlag(same.rehab.active, 'safety-recheck', { now: now + 3600e3, level: null });
    // 20 Dec 2026 (QK decision G): the refusal reason is now 'clinician-needed' (self-clearance is off), checked first.
    ok('same-day re-answer does not resolve it (only an acknowledgement minutes ago)', !r1.ok && ['same-day', 'clinician-needed'].includes(r1.why) && activityGate(same, { now }).exercise === false, r1);
    const still = rehabWith(ack());
    const r2 = RF.resolveFlag(still.rehab.active, 'safety-recheck', { now: tomorrow, level: 'urgent' });
    ok('a re-check that still has a warning sign does not resolve it', !r2.ok && activityGate(still, { now: tomorrow }).exercise === false);
    // 20 Dec 2026 (QK decision G): a later-day re-answer with no warning sign no longer clears an urgent warning by
    // itself. Until a clinician approves a self-clearance protocol (js/rehab-flow.js SELF_CLEAR, off), only clinician
    // mode does. These two checks used to expect the self-clearance; the stricter rule is QK's decision, not a relaxation.
    // 21 Dec 2026, QK: self-clear is ON FOR REVIEW, unsigned (docs/rehab/self-clear-protocol.md). The checks above (same
    // day, still a sign) still refuse; a later-day clean re-check now resolves it and keeps the history.
    ok('the self-clearance protocol is on for review and unsigned', RF.SELF_CLEAR?.approved === true && RF.SELF_CLEAR?.signed === false && RF.SELF_CLEAR?.by === null);
    const later = rehabWith(ack());
    // 23 Dec 2026 (Codex regression brief, Phase 2), deliberate change: the unsigned review protocol no longer clears
    // for a client; the checks below run inside internal review (review:true), and the client case is added first.
    const client = rehabWith(ack()), r3c = RF.resolveFlag(client.rehab.active, 'safety-recheck', { now: tomorrow, level: null });
    ok('unsigned protocol: a client\'s later-day clean re-check does not resolve it', !r3c.ok && r3c.why === 'clinician-needed' && activityGate(client, { now: tomorrow }).exercise === false, r3c);
    const r3 = RF.resolveFlag(later.rehab.active, 'safety-recheck', { now: tomorrow, level: null, review: true });
    ok('later-day re-check with no warning sign resolves it under the review protocol', r3.ok && activityGate(later, { now: tomorrow }).exercise === true, r3);
    ok('the acknowledgement is kept, marked resolved by the re-check, with a note', later.rehab.active.flagAck?.resolved?.how === 'safety-recheck' && /answered again/.test(later.rehab.active.notes.at(-1).text));
    const cl = rehabWith(ack());
    ok('clinician route needs a name', !RF.resolveFlag(cl.rehab.active, 'clinician', { now }).ok);
    ok('clinician mode resolves it the same day, under their name', RF.resolveFlag(cl.rehab.active, 'clinician', { now, by: 'Dr Test (Physiotherapist)' }).ok && activityGate(cl, { now }).exercise === true && /Dr Test/.test(cl.rehab.active.notes.at(-1).text));
    ok('an unknown route never resolves it', !RF.resolveFlag(rehabWith(ack()).rehab.active, 'acknowledged', { now: tomorrow }).ok);
    ok('a forged resolved field without a known route does not clear it', RF.flagOpen({ ...ack(), resolved: { how: 'ack', at: now } }) === true);

    // A replacement plan built from new answers (Update my answers / Review again).
    const prev = rehabWith(ack()).rehab.active;
    ok('replacing the plan the same day keeps the open warning', RF.carryFlag(prev, null, { now: now + 600e3 }) === prev.flagAck);
    ok('unsigned protocol: for a client, replacing it on a later day carries the warning open', RF.flagOpen(RF.carryFlag(prev, null, { now: tomorrow }))); // 23 Dec 2026 (Codex P2)
    const carried = RF.carryFlag(prev, null, { now: tomorrow, review: true });
    // 21 Dec 2026 (review protocol on): a replacement plan on a later day keeps the acknowledgement, resolved.
    ok('replacing it on a later day with clean answers keeps it, resolved by the re-check', carried?.at === prev.flagAck.at && !RF.flagOpen(carried) && carried.resolved?.how === 'safety-recheck');
    ok('a new warning on the new plan wins', RF.carryFlag(prev, ack('urgent', tomorrow), { now: tomorrow }).at === tomorrow);
    ok('no earlier warning: nothing carried', RF.carryFlag(rehabWith(null).rehab.active, null, { now }) === null);
  }
  // The existing re-ask rule is unchanged: an urgent acknowledgement from an earlier day asks the safety questions again.
  ok('answersCheck still re-asks after an urgent acknowledgement on an earlier day', answersCheck({ at: now, info: { flagAck: ack() } }, { now: tomorrow }).why === 'ack');
}

/* ---------- Checks 16-17: urgent eye or ear answer, consistent record ---------- */
{
  const S = { senses: { answers: { eyeUrgent: true }, answeredAt: now - 2 * DAY } };
  const tiles = BIO.tiles(S);
  const top = LG.startHere(tiles, { now, deferred: {}, S });
  ok('urgent answer is the next step, with the reviewed heading and no Not now', top?.go === 'senses' && top.defer === false && top.line === URGENT.eyeUrgent.head, top);
  ok('a "Not now" saved for senses cannot defer it', LG.startHere(tiles, { now, deferred: { senses: now + 9 * DAY }, S })?.go === 'senses');
  ok('the next-step card carries no symptom wording', !/flash|floater|curtain|red eye|hearing/i.test(`${top.line} ${top.why}`), top);
  const row = LG.records(tiles, S).find(r => r.id === 'senses');
  ok('record row: flagged and dated by the last answer, never "Not checked yet"', row.look && row.when === BIO.ago(now - 2 * DAY) && row.when !== 'Not checked yet', row);
  const restored = JSON.parse(JSON.stringify(S));
  ok('after a reload the same step and row come back', LG.startHere(BIO.tiles(restored), { now, S: restored })?.go === 'senses' && LG.records(BIO.tiles(restored), restored).find(r => r.id === 'senses').look);
  // A mistaken answer changed: both places recompute from the same answers.
  const fixed = { senses: { answers: { eyeUrgent: false }, answeredAt: now } };
  // 20 Dec 2026: records() dates rows against the real clock while this file pins `now` to 19 Dec, so these two checks
  // only passed on 19 Dec. The clock is now pinned to the same `now` for those calls; the assertions are unchanged.
  const atNow = fn => { const real = Date.now; Date.now = () => now; try { return fn(); } finally { Date.now = real; } };
  const t2 = LG.startHere(BIO.tiles(fixed), { now, S: fixed }), r2 = atNow(() => LG.records(BIO.tiles(fixed), fixed).find(r => r.id === 'senses'));
  ok('changed to No: no longer first, row no longer flagged, dated today', t2?.go !== 'senses' && !r2.look && r2.when === 'Today', { t2, r2 });
  ok('emergency outranks urgent', LG.startHere([], { now, S: { senses: { answers: { eyeUrgent: true, suddenSight: true } } } })?.line === URGENT.suddenSight.head);
  ok('legacy record saved with "at" only is dated by it', atNow(() => LG.records([], { senses: { at: now - DAY, answers: { near: true } } }).find(r => r.id === 'senses').when) === 'Yesterday');
  ok('very old answers with no date read "Answered", not "Not checked yet"', LG.records([], { senses: { answers: { near: false } } }).find(r => r.id === 'senses').when === 'Answered');
  ok('nothing answered: still "Not checked yet" (no invented record)', LG.records([], { senses: { answers: {} } }).find(r => r.id === 'senses').when === 'Not checked yet');
  ok('without the app state (old caller) startHere is unchanged', LG.startHere(BIO.tiles(S), { now })?.go !== 'senses');
}

console.log(`journey-trust: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
