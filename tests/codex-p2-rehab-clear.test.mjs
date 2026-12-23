/**
 * Codex regression brief 23 Dec 2026, Phase 2: rehabilitation clearance.
 *
 * Reproduced defects (js/rehab-flow.js SELF_CLEAR is approved:true, review:true, signed:false):
 *  A. A programme-level urgent warning, then a clean recheck on a later day, restored exercise although no clinician
 *     has signed the self-clearance protocol.
 *  B. A programme-level acknowledgement plus a client-level warning: the recheck answered "ok" (and the app said
 *     training was back on) while js/activity-gate.js still held exercise for the client-level warning.
 *
 * Wanted: an unsigned review protocol clears nothing for a client. Internal review (owner preview, a sandbox with
 * made-up people) keeps working and its clearances are marked as review. The words shown come from the final activity
 * decision. Production functions only; synthetic people; no clinician is invented (the "signed" protocol below is a
 * test object passed in, never written to the app).
 *
 * Run: NODE_PATH=<node_modules> TZ=Asia/Dubai node tests/codex-p2-rehab-clear.test.mjs   (and TZ=Asia/Karachi)
 */
import { readFileSync } from 'node:fs';
import * as RF from '../js/rehab-flow.js';
import { activityGate } from '../js/activity-gate.js';

let fails = 0, count = 0;
const check = (id, title, pass, observed) => { count++; if (!pass) fails++; console.log((pass ? 'PASS ' : 'FAIL ') + id + '  ' + title); if (!pass) console.log('     observed: ' + JSON.stringify(observed)?.slice(0, 700)); };
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
console.log('codex P2 · rehab clearance · ' + zone);

const DAY = 864e5, NOW = new Date(2026, 11, 23, 10, 0).getTime(), LATER = NOW + 2 * DAY;
const ack = (level = 'urgent', at = NOW) => ({ at, level, hits: ['Sudden swelling?'] });
const prog = (flag = null) => ({ cond: 'pfp', startedAt: NOW - 5 * DAY, notes: [], ...(flag ? { flagAck: flag } : {}) });
const person = (S, level = 'urgent', at = NOW, where = 'start') => { RF.recordWarning(S.rehab, level, ['Sudden swelling?'], { now: at, where }); return S; };
const gate = (S, now = LATER) => activityGate(S, { now });
// What the app does at the recheck (js/app.js openSafety, recheck branch). Before the fix it called resolveFlag on the
// programme only; that call is repeated here so the "before" run shows the defect through the same production function.
const recheck = (S, o) => (RF.recheckWarnings ? RF.recheckWarnings(S, o) : (r => ({ ...r, cleared: r.ok, open: !!RF.openWarning(S) }))(RF.resolveFlag(S.rehab.active, 'safety-recheck', o)));
// A protocol object as it would look once a named clinician signs. Test fixture only.
const SIGNED = Object.freeze({ approved: true, review: false, signed: true, by: 'TEST FIXTURE ONLY (not a person)', date: '2026-12-23', protocol: 'test' });

/* ---------- the protocol as shipped ---------- */
check('P2-00', 'the shipped protocol is unchanged: on for review, unsigned, nobody named', RF.SELF_CLEAR.approved === true && RF.SELF_CLEAR.review === true && RF.SELF_CLEAR.signed === false && RF.SELF_CLEAR.by === null && Object.isFrozen(RF.SELF_CLEAR), RF.SELF_CLEAR);
check('P2-00b', 'client clearance is a separate question from the review switch: off for a client, on inside internal review', typeof RF.selfClearOn === 'function' && RF.selfClearOn() === false && RF.selfClearOn({ review: true }) === true && RF.selfClearOn({ protocol: SIGNED }) === true, { has: typeof RF.selfClearOn });

/* ---------- A. programme warning only ---------- */
{
  const S = { rehab: { active: prog(ack()) } };
  const r = recheck(S, { now: LATER, level: null }), g = gate(S);
  check('P2-01', 'audited case A: unsigned protocol, later clean recheck → not cleared, exercise still held', r.ok === false && r.why === 'clinician-needed' && RF.flagOpen(S.rehab.active.flagAck) && g.exercise === false && g.reason === 'warning', { r, gate: g.reasons });
  const carried = RF.carryFlag(prog(ack()), null, { now: LATER });
  check('P2-02', 'changed programme, unsigned: a replacement plan on a later day carries the open warning unchanged', RF.flagOpen(carried) && !carried.resolved, carried);
}

/* ---------- client warning only ---------- */
{
  const S = person({ rehab: {} });
  const r = RF.resolveWarning(S.rehab, 'safety-recheck', { now: LATER, level: null });
  check('P2-03', 'client-level warning only, unsigned: a later clean re-answer does not clear it', r.ok === false && r.why === 'clinician-needed' && gate(S).reason === 'warning', r);
}

/* ---------- B. both warnings ---------- */
{
  const S = person({ rehab: { active: prog(ack()) } });
  const r = recheck(S, { now: LATER, level: null }), g = gate(S);
  check('P2-04', 'audited case B: the recheck never reports "cleared" while the activity decision still holds exercise', !(r.cleared === true && g.exercise === false), { r, gate: g.reasons });
  check('P2-05', 'the confirmation words come from the final decision: held → never "back on"', typeof RF.recheckMessage === 'function' && !/back on/i.test(RF.recheckMessage(r, g)), { msg: RF.recheckMessage?.(r, g) });
}

/* ---------- internal review stays usable, and says what it is ---------- */
{
  const S = person({ rehab: { active: prog(ack()) } });
  const same = recheck(structuredClone(S), { now: NOW + 3600e3, level: null, review: true });
  check('P2-10', 'review mode: a repeated same-day questionnaire never clears', same.ok === false && same.why === 'same-day', same);
  const still = recheck(structuredClone(S), { now: LATER, level: 'urgent', review: true });
  check('P2-11', 'review mode: a later answer that still has a sign never clears', still.ok === false && still.why === 'still-flagged', still);
  const r = recheck(S, { now: LATER, level: null, review: true }), g = gate(S);
  check('P2-12', 'review mode: a later clean questionnaire clears both records, and the decision agrees', r.ok === true && r.cleared === true && !RF.openWarning(S) && g.reason !== 'warning', { r, gate: g.reasons });
  check('P2-13', 'a review clearance is marked as review on the record, never as a clinician', S.rehab.active.flagAck.resolved?.how === 'safety-recheck' && S.rehab.active.flagAck.resolved.review === true && S.rehab.warning.resolved?.review === true && !('by' in S.rehab.active.flagAck.resolved), S.rehab.active.flagAck.resolved);
  check('P2-14', 'history is kept: both warnings still on the record with their dates', S.rehab.active.flagAck.at === NOW && S.rehab.warning.at === NOW && S.rehab.active.notes.length === 1, null);
  check('P2-15', 'words after a clearance follow the decision (rehab still running → training only, no step claim)', /training suggestions are back on/i.test(RF.recheckMessage(r, g)) && !/step/i.test(RF.recheckMessage(r, g)), { msg: RF.recheckMessage(r, g), gate: g.reasons });
}

/* ---------- a genuinely signed protocol (test object) ---------- */
{
  const S = person({ rehab: { active: prog(ack()) } });
  const r = recheck(S, { now: LATER, level: null, protocol: SIGNED });
  check('P2-20', 'signed test protocol: a later clean recheck clears for a client, with no review mark', r.ok === true && r.cleared === true && !RF.openWarning(S) && !S.rehab.active.flagAck.resolved.review, r);
  const half = { ...SIGNED, by: null };
  check('P2-21', 'signed:true with nobody named is not a signature', RF.selfClearOn({ protocol: half }) === false, null);
  check('P2-22', 'the app passes no protocol of its own (the shipped one is the only one in production)', !/protocol:/.test(readFileSync(new URL('../js/app.js', import.meta.url), 'utf8').match(/recheckWarnings\([^\n]*/)?.[0] || 'protocol:'), null);
}

/* ---------- severities ---------- */
for (const level of ['emergency', 'urgent']) {
  const S = person({ rehab: { active: prog(ack(level)) } }, level);
  check('P2-30-' + level, `${level}: held, and an unsigned recheck leaves it held`, gate(S).reason === 'warning' && recheck(S, { now: LATER, level: null }).ok === false && gate(S).reason === 'warning', null);
}
for (const level of ['soon', 'assess']) {
  const S = { rehab: {} };
  check('P2-31-' + level, `${level}: advice only, never kept as a hold`, RF.recordWarning(S.rehab, level, ['q']) === null && gate(S).reason !== 'warning', null);
}

/* ---------- new warning after an earlier clearance ---------- */
{
  const S = person({ rehab: { active: prog(ack()) } });
  recheck(S, { now: LATER, level: null, review: true });
  RF.recordWarning(S.rehab, 'urgent', ['Calf pain?'], { now: LATER + DAY, where: 'Weekly check-in' });
  check('P2-40', 'a new warning after a clearance holds again, and the cleared one moves to the history', gate(S, LATER + DAY).reason === 'warning' && S.rehab.warnings?.length === 1 && S.rehab.warnings[0].resolved?.how === 'safety-recheck', { warnings: S.rehab.warnings });
  check('P2-41', 'a new sign on a replacement plan always wins over a carried clearance', RF.carryFlag(prog(ack()), ack('urgent', LATER), { now: LATER, review: true }).at === LATER, null);
}

/* ---------- ended programme; clinician route; unverified entries ---------- */
{
  const S = person({ rehab: { active: prog(ack()), history: [] } });
  S.rehab.history.push({ ...S.rehab.active, endedAt: LATER }); S.rehab.active = null;
  check('P2-50', 'ended programme: the client-level warning still holds, and the ended programme keeps its warning', gate(S).reason === 'warning' && RF.flagOpen(S.rehab.history[0].flagAck), null);
  const r = RF.resolveWarning(S.rehab, 'clinician', { now: LATER, by: 'Clinician mode name (Physio)' });
  check('P2-51', 'clinician mode clears it and the entry is explicitly unverified', r.ok && S.rehab.warning.resolved.verified === false && gate(S).reason !== 'warning', S.rehab.warning.resolved);
  check('P2-52', 'no name, no clearance', RF.resolveWarning(person({ rehab: {} }).rehab, 'clinician', { by: ' ' }).ok === false, null);
}

/* ---------- conflicting offline and server records ---------- */
{
  // One copy was cleared in review; another copy (offline phone, or the server) still has it open. Whichever copy is
  // read, an open warning in it holds; a clearance never spreads by itself to a record that does not carry it.
  const local = person({ rehab: { active: prog(ack()) } }), server = structuredClone(local);
  recheck(local, { now: LATER, level: null, review: true });
  check('P2-60', 'two copies disagree: the copy with the open warning still holds activity', gate(server).reason === 'warning' && gate(local).reason !== 'warning', null);
  const forged = structuredClone(server); forged.rehab.warning.resolved = { at: LATER, how: 'synced' }; forged.rehab.active.flagAck.resolved = { how: 'safety-recheck' };
  check('P2-61', 'a resolved field with an unknown route, or with no time, does not clear', gate(forged).reason === 'warning', null);
}

/* ---------- the screen (static: needs a browser) ---------- */
{
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  check('P2-70', 'js/app.js offers "Answer the safety questions again" only when clearance is really possible', /selfClearOn\(\{ review: OP\.previewOn\(\) \}\) \? '<button class="ghost" type="button" id="flagRecheck"/.test(app) && !/SELF_CLEAR\.approved \? '<button/.test(app), null);
  check('P2-71', 'the recheck goes through one function for both records and words it from the activity decision', /recheckWarnings\(S, \{ level, review: OP\.previewOn\(\) \}\)/.test(app) && /recheckMessage\(r, gateNow\(\)\)/.test(app), null);
  check('P2-72', 'the hold line only names the self-answer route when that route can clear', /const warnHoldLine = \(\) => \(selfClearOn\(\{ review: OP\.previewOn\(\) \}\)/.test(app), null);
}

console.log(`\ncodex P2: ${count - fails} PASS, ${fails} FAIL of ${count} (${zone})`);
process.exit(fails ? 1 : 0);
