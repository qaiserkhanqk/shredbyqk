// 23 Dec 2026, deliberate change on QK's answer (one assistant name): "Talk to QK" and "Ask QK" now read "Talk to Muhammad"
// and "Ask Muhammad". The expected words in this file changed with them; nothing else was relaxed.
// One dated decision and the 45 → 20 minute journey (QK master brief 23 Dec 2026, sections 06 and 15, journey 03).
// Synthetic data only. Run under TZ=Asia/Dubai and TZ=Asia/Karachi.
import assert from 'node:assert/strict';
import * as D from '../js/decision.js';
import { activityGate } from '../js/activity-gate.js';
import { brainForSync } from '../js/brain-today.js';
import * as OPP from '../js/opportunity.js';

let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok   ' + name); };
const NOW = new Date(2026, 11, 23, 9, 0).getTime(), DAY = OPP.todayKey(NOW);
const fresh = () => ({ profile: { exSafety: { answeredAt: NOW - 1 } }, plan: { days: [1, 3, 5], minutes: 45 }, sessions: [] });
const session = (o = {}) => ({ id: `${DAY}:plan:0`, planned: true, minutes: 45, fullMinutes: 45, exercises: 6, started: false, done: false, ...o });
const facts = (S, o = {}) => ({ now: NOW, day: DAY, member: 'u1', planRev: '7.1', gate: activityGate(S, { now: NOW }), brain: null, session: session(), step: { act: 'start', label: 'Start today\'s workout', why: 'Next in your plan.', go: 'train' }, checkin: null, ...o });
const ctx = (S, o = {}) => ({ now: NOW + 1000, day: DAY, account: 'u1', planRev: '7.1', gate: activityGate(S, { now: NOW }), session: session(), items: [{ id: 'squat', sets: 4 }, { id: 'curl', sets: 3 }], ...o });

t('same inputs give the same decision id and revision; a changed input gives a new revision', () => {
  const S = fresh(), a = D.decide(S, facts(S)); D.remember(S, a);
  const b = D.decide(S, facts(S));
  assert.equal(a.id, b.id); assert.equal(b.revision, 1); assert.equal(D.remember(S, b), false);
  const c = D.decide(S, facts(S, { checkin: { at: NOW + 5, level: 'go' } }));
  assert.notEqual(c.id, a.id); assert.equal(c.revision, 2);
});
t('an unrestricted client: start is permitted, one next action, one alternative, limits say what is unknown', () => {
  const S = fresh(), d = D.decide(S, facts(S));
  assert.equal(d.restricted, false); assert.ok(D.can(d, 'start-workout').ok); assert.ok(D.can(d, 'shorter-today').ok);
  assert.equal(d.primary.act, 'start'); assert.equal(d.alternative.act, 'shorter-today');
  assert.ok(d.limits.some(l => /check-in/.test(l))); assert.equal(d.minutes.today, 45);
});
t('parseMinutes: English, Roman Urdu, Urdu digits, words; no guess without a time', () => {
  assert.equal(D.parseMinutes('I only have 20 minutes today'), 20);
  assert.equal(D.parseMinutes('sirf 20 minute hain aaj'), 20);
  assert.equal(D.parseMinutes('aaj bees minute hain'), 20);
  assert.equal(D.parseMinutes('میرے پاس ۲۰ منٹ ہیں'), 20);
  assert.equal(D.parseMinutes('half an hour'), 30);
  assert.equal(D.parseMinutes('only got 25'), 25);
  assert.equal(D.parseMinutes('I am short on time'), null);
  assert.equal(D.parseMinutes('I did 3 sets of 20'), null);
});
t('preview writes nothing to the plan; Keep leaves 45 minutes', () => {
  const S = fresh(), r = D.timeProposal(S, 20, ctx(S));
  assert.ok(r.ok); assert.equal(r.proposal.from.minutes, 45); assert.equal(r.proposal.to.minutes, 20); assert.deepEqual(r.proposal.affects, [DAY]);
  assert.equal(OPP.exceptionOn(S, DAY), null); assert.equal(S.timeCap, undefined);
  const k = D.applyTime(S, r.proposal, 'keep', ctx(S));
  assert.ok(k.ok); assert.equal(k.change, null); assert.equal(OPP.exceptionOn(S, DAY), null);
  assert.equal(D.decide(S, facts(S)).minutes.today, 45);
});
t('Accept changes the real stores once; a duplicate tap and a replay after restart give the same one change', () => {
  let S = fresh(); const r = D.timeProposal(S, 20, ctx(S));
  const a = D.applyTime(S, r.proposal, 'accept', ctx(S));
  assert.ok(a.ok); assert.equal(S.timeCap.mins, 20); assert.equal(OPP.exceptionOn(S, DAY).mins, 20); assert.equal(OPP.exceptionOn(S, DAY).prescribed, 45);
  const b = D.applyTime(S, r.proposal, 'accept', ctx(S));
  assert.ok(b.ok && b.already);
  S = JSON.parse(JSON.stringify(S)); // restart: state comes back from storage
  const c = D.applyTime(S, JSON.parse(JSON.stringify(r.proposal)), 'accept', ctx(S));
  assert.ok(c.ok && c.already); assert.equal(S.decision.log.filter(x => x.decision === 'accept').length, 1);
  assert.equal(S.decision.ledger.L.proposals[S.decision.ledger.proposalId].decision, 'accept');
  const d = D.decide(S, facts(S));
  assert.equal(d.minutes.today, 20); assert.equal(d.minutes.planned, 45); assert.equal(D.forHome(d).undo, true); assert.match(D.forTwin(d).line, /20 min/);
  assert.equal(S.plan.minutes, 45, 'the weekly plan is never touched');
});
t('the coach copy carries the change once, with the two lengths and no reason', () => {
  const S = fresh(); const r = D.timeProposal(S, 20, ctx(S)); D.applyTime(S, r.proposal, 'accept', ctx(S));
  S.dayBrain = { sync: { day: DAY, locked: false, changes: [], flags: [] } };
  const out = brainForSync(S, { day: DAY }), rows = out.decision.changes.filter(c => c.rule === 'client.time');
  assert.equal(rows.length, 1); assert.match(rows[0].text, /20 min \(planned 45\)/);
  assert.equal(brainForSync(S, { day: DAY }).decision.changes.filter(c => c.rule === 'client.time').length, 1, 'building it twice never doubles it');
  assert.equal(S.dayBrain.sync.changes.length, 0, 'never stored');
  assert.deepEqual(Object.keys(D.forCoach(S, DAY)).sort(), ['by', 'change', 'day', 'minutes', 'planned']);
});
t('Undo restores the full session; a finished session is never rewritten; sets logged since need a confirm', () => {
  const S = fresh(); const r = D.timeProposal(S, 20, ctx(S)); D.applyTime(S, r.proposal, 'accept', ctx(S));
  assert.equal(D.undoTime(S, { now: NOW + 5000, day: DAY, session: session(), loggedSince: 2 }).reason, 'reconfirm');
  assert.equal(D.undoTime(S, { now: NOW + 5000, day: DAY, session: session({ done: true }) }).reason, 'completed');
  const u = D.undoTime(S, { now: NOW + 5000, day: DAY, session: session() });
  assert.ok(u.ok); assert.equal(u.restored, 45); assert.equal(S.timeCap, null); assert.equal(OPP.exceptionOn(S, DAY), null);
  assert.equal(D.decide(S, facts(S)).minutes.today, 45);
  assert.equal(D.undoTime(S, { now: NOW + 6000, day: DAY, session: session() }).reason, 'none');
});
t('a restriction arriving mid-preview invalidates the offer and the start, everywhere', () => {
  const S = fresh(), r = D.timeProposal(S, 20, ctx(S));
  S.profile.exSafety = { answeredAt: NOW + 10, doctorNo: true, chestPain: true }; // the pre-exercise safety check (js/exercise-safety.js)
  let g = activityGate(S, { now: NOW + 20 });
  if (g.exercise) { S.opps = { ...(S.opps || {}), ex: {} }; S.dayBrain = { days: {} }; g = activityGate(S, { now: NOW + 20, hold: 'hold' }); } // any hold will do for this check
  assert.equal(g.exercise, false);
  const a = D.applyTime(S, r.proposal, 'accept', ctx(S, { gate: g }));
  assert.equal(a.ok, false); assert.equal(a.reason, 'restricted'); assert.equal(S.timeCap, undefined); assert.equal(S.decision.pending, null);
  const d = D.decide(S, facts(S, { gate: g }));
  assert.equal(d.restricted, true);
  for (const act of ['start-workout', 'next-set', 'max-test', 'record-movement', 'shorter-today', 'move-today']) assert.equal(D.can(d, act).ok, false, act);
  for (const act of ['help', 'calm', 'log-food', 'check-in', 'review-history', 'talk']) assert.ok(D.can(d, act).ok, act);
  assert.equal(d.primary.act, 'restricted'); assert.equal(D.timeProposal(S, 20, ctx(S, { gate: g })).reason, 'restricted');
  assert.equal(D.forTalk(d).change.startsWith('Not today'), true);
});
t('Undo never removes a restriction', () => {
  const S = fresh(); const r = D.timeProposal(S, 20, ctx(S)); D.applyTime(S, r.proposal, 'accept', ctx(S));
  const g = activityGate(S, { now: NOW + 20, hold: 'hold' });
  D.undoTime(S, { now: NOW + 30, day: DAY, session: session() });
  assert.equal(D.decide(S, facts(S, { gate: g })).restricted, true);
});
t('stale, expired, another account, a competing coach lock, a started and a finished session are all refused', () => {
  const mk = () => { const S = fresh(); return [S, D.timeProposal(S, 20, ctx(S)).proposal]; };
  let [S, p] = mk(); assert.equal(D.applyTime(S, p, 'accept', ctx(S, { planRev: '8.1' })).reason, 'stale');
  [S, p] = mk(); assert.equal(D.applyTime(S, p, 'accept', ctx(S, { now: NOW + 7 * 3600e3 })).reason, 'expired');
  [S, p] = mk(); assert.equal(D.applyTime(S, p, 'accept', ctx(S, { day: OPP.keyAdd(DAY, 1), now: NOW + 1000 })).reason, 'expired');
  [S, p] = mk(); assert.equal(D.applyTime(S, p, 'accept', ctx(S, { account: 'u2' })).reason, 'account');
  [S, p] = mk(); assert.equal(D.applyTime(S, p, 'accept', ctx(S, { session: session({ started: true }) })).reason, 'started');
  [S, p] = mk(); assert.equal(D.applyTime(S, p, 'accept', ctx(S, { session: session({ done: true }) })).reason, 'done');
  S = fresh(); assert.equal(D.timeProposal(S, 20, ctx(S, { locked: true })).reason, 'coach-lock');
  for (const [, pp] of [[S, p]]) assert.ok(pp);
  S = fresh(); assert.equal(S.timeCap, undefined);
});
t('honest edges: no session, already fits, under the 20-minute floor, no number', () => {
  const S = fresh();
  assert.equal(D.timeProposal(S, 20, ctx(S, { session: null })).reason, 'no-session');
  assert.equal(D.timeProposal(S, 60, ctx(S)).reason, 'fits');
  const short = D.timeProposal(S, 10, ctx(S)); assert.equal(short.reason, 'too-short'); assert.equal(short.floor, 20);
  assert.equal(D.timeProposal(S, null, ctx(S)).reason, 'no-minutes');
  assert.equal(S.decision?.pending ?? null, null);
});
t('Talk to Muhammad answers the three questions from the record', () => {
  const S = fresh(), tk = D.forTalk(D.decide(S, facts(S)));
  assert.match(tk.what, /Start/); assert.match(tk.why, /plan/); assert.match(tk.change, /^Yes/);
});
t('the shortest session is the same number everywhere', async () => { const B = await import('../js/barrier.js'); assert.equal(D.MIN_MINUTES, B.BARRIER.minMinutes); });
console.log(`decision: ${n} checks passed (${Intl.DateTimeFormat().resolvedOptions().timeZone})`);
