// 25 Dec 2026 (Digital Twin brief, section 04): today's one decision, version 2.
import assert from 'node:assert/strict';
import * as D from '../js/decision.js';
import { activityGate } from '../js/activity-gate.js';
import { setUrgent } from '../js/exercise-safety.js';
let n = 0; const t = (name, f) => { try { f(); n++; } catch (e) { console.error('FAIL', name); throw e; } };
const now = new Date(2026, 11, 25, 9).getTime(), day = '2026-12-25';
const session = { id: 's1', planned: true, minutes: 45, fullMinutes: 45, exercises: 6, started: false, done: false };
const facts = (S, o = {}) => ({ now, day, member: 'u1', planRev: '7', gate: activityGate(S, { now }), brain: null, session, step: { act: 'start', label: 'Start today\'s workout', why: 'It is the next session in your plan.', go: 'train' }, checkin: { at: now - 60e3, level: 'go' }, ...o });
const EXERCISE = ['start-workout', 'next-set', 'max-test', 'record-movement'], ALWAYS = ['help', 'talk', 'calm', 'log-food', 'check-in', 'review-history', 'log-set-done', 'rehab'];

t('no safety answer: nothing consequential is offered, help and logging stay', () => {
  const S = {}, d = D.decide(S, facts(S, { gate: null }));
  assert.equal(d.restricted, true); assert.deepEqual(d.restrictions, ['unchecked']); assert.equal(d.reason, D.UNCHECKED_TEXT);
  for (const a of [...EXERCISE, 'start-rehab', 'step-challenge', 'shorter-today', 'move-today']) assert.equal(D.can(d, a).ok, false, a);
  for (const a of ALWAYS) assert.equal(D.can(d, a).ok, true, a);
  assert.equal(D.timeProposal(S, 20, { now, day, gate: null, session }).ok, false); assert.equal(S.decision?.pending ?? null, null);
  assert.deepEqual(D.forShared(d), { promote: false, steps: false }); assert.deepEqual(D.forShared(null), { promote: false, steps: false });
});
t('an unknown or unregistered action can never run', () => { const S = {}, d = D.decide(S, facts(S)); for (const a of ['delete-plan', '', 'constructor', '__proto__', 'toString']) assert.equal(D.can(d, a).ok, false, a); });
t('an ordinary day: everything is permitted (no false block)', () => {
  const S = {}, d = D.decide(S, facts(S)); assert.equal(d.restricted, false);
  for (const a of [...EXERCISE, 'start-rehab', 'step-challenge', 'shorter-today', ...ALWAYS]) assert.equal(D.can(d, a).ok, true, a);
  assert.deepEqual(D.forShared(d), { promote: true, steps: true });
});
t('an urgent finding from a department stops exercise, a rehab start and step challenges; the page and help stay open', () => {
  const S = {}; setUrgent(S, 'joint', { now }); const d = D.decide(S, facts(S));
  for (const a of [...EXERCISE, 'start-rehab', 'step-challenge']) assert.equal(D.can(d, a).ok, false, a);
  for (const a of ALWAYS) assert.equal(D.can(d, a).ok, true, a);
  assert.ok(!/joint|knee|blood|potassium/i.test(JSON.stringify([d.reason, D.forShared(d), D.forCoach(S, day)])));
});
t('a running rehab plan: no step challenge on top, training and the rehab session stay', () => {
  const S = { rehab: { active: { cond: 'acl', checkins: [] } } }, d = D.decide(S, facts(S));
  assert.equal(D.can(d, 'step-challenge').ok, false); assert.equal(D.can(d, 'start-rehab').ok, true); assert.equal(D.can(d, 'start-workout').ok, true);
});
t('a paused rehab plan stops the rehab session itself', () => {
  const S = { rehab: { active: { cond: 'acl', checkins: [], paused: { at: now, where: 'Session stopped' } } } }, d = D.decide(S, facts(S));
  assert.equal(D.can(d, 'start-rehab').ok, false); assert.equal(D.can(d, 'rehab').ok, true); assert.equal(D.can(d, 'help').ok, true);
});
t('a rest day the member chose does not stop a rehab session', () => {
  const S = { holdDays: [day] }, d = D.decide(S, facts(S)); assert.equal(D.can(d, 'start-workout').ok, false); assert.equal(D.can(d, 'start-rehab').ok, true);
});
const sleep = { dept: 'sleep', subject: 'u1', id: 'last-night', kind: 'observation', rev: '1', at: now - 3600e3, value: 5.5, unit: 'h', purposes: ['today-plan'], label: 'Slept 5.5 hours', quality: 'measured' };
const offer = { dept: 'training', subject: 'u1', id: 'short-20', kind: 'proposal', rev: '1', at: now, action: 'shorter-today', purposes: ['today-plan'], label: 'A shorter version of today is ready to preview', task: { op: 'preview-shorter', args: { minutes: 20 }, minutes: 20, need: 'timed' }, own: true };
const perm = { version: 2, on: true, cats: { sleep: true } };
t('the same facts give the same decision whatever order they arrive in', () => {
  const S = {}, a = D.decide(S, facts(S, { contributions: [sleep, offer], permission: perm })), b = D.decide(S, facts(S, { contributions: [offer, sleep], permission: perm }));
  assert.equal(a.id, b.id); assert.equal(a.hash, b.hash); assert.deepEqual(a.tasks.map(x => x.id), b.tasks.map(x => x.id));
});
t('a changed source or a changed permission is a new revision', () => {
  const S = {}; const a = D.decide(S, facts(S, { contributions: [sleep], permission: perm })); D.remember(S, a);
  const b = D.decide(S, facts(S, { contributions: [{ ...sleep, rev: '2' }], permission: perm })); assert.equal(b.revision, a.revision + 1); D.remember(S, b);
  const c = D.decide(S, facts(S, { contributions: [{ ...sleep, rev: '2' }], permission: { version: 3, on: false, cats: {} } })); assert.equal(c.revision, b.revision + 1);
  assert.equal(c.departments.sleep.withheld, true); assert.equal(c.permission.on, false);
});
t('declining personalisation removes the joined-up fact, not the basic plan', () => {
  const S = {}, d = D.decide(S, facts(S, { contributions: [sleep, offer], permission: { version: 1, on: false, cats: {} } }));
  assert.equal(d.departments.sleep.withheld, true); assert.equal(d.departments.sleep.facts.length, 0); assert.equal(D.can(d, 'start-workout').ok, true);
  assert.equal(d.tasks.length, 1); assert.equal(d.tasks[0].dept, 'training'); // Training's own offer needs no cross-department permission
});
t('a restriction arriving blocks the waiting task; a declined task does not come back the same day', () => {
  const S = {}; let d = D.decide(S, facts(S, { contributions: [offer], permission: perm })); D.remember(S, d);
  assert.equal(d.next?.dept, 'training'); assert.equal(d.tasks[0].state, 'proposed');
  S.decision.tasks[d.tasks[0].id].state = 'declined'; d = D.decide(S, facts(S, { contributions: [offer], permission: perm }));
  assert.equal(d.tasks[0].state, 'declined'); assert.equal(d.next, null);
  const S2 = {}; D.remember(S2, D.decide(S2, facts(S2, { contributions: [offer], permission: perm }))); setUrgent(S2, 'bloods', { now });
  const r = D.decide(S2, facts(S2, { contributions: [offer], permission: perm })); assert.equal(r.tasks[0].state, 'blocked'); assert.equal(r.next, null); assert.equal(r.primary.act, 'restricted');
});
t('a department restriction closes its own action only', () => {
  const S = {}, d = D.decide(S, facts(S, { contributions: [{ dept: 'body', subject: 'u1', id: 'max', kind: 'restriction', rev: '1', at: now, action: 'max-test', purposes: ['safety'], label: 'A maximum test is held back' }] }));
  assert.equal(D.can(d, 'max-test').ok, false); assert.equal(D.can(d, 'start-workout').ok, true); assert.equal(d.restricted, false);
});
t('another member\'s contribution is refused and changes nothing', () => {
  const S = {}, a = D.decide(S, facts(S)), b = D.decide(S, facts(S, { contributions: [{ ...sleep, subject: 'u2' }], permission: perm }));
  assert.equal(b.refused[0].why, 'other-subject'); assert.deepEqual(b.sources, {}); assert.deepEqual(a.permitted, b.permitted);
});
t('"Why today?" shows departments, dates, honest states and what would change the answer; the shared view shows none', () => {
  const S = {}, d = D.decide(S, facts(S, { checkin: null, contributions: [sleep, offer], permission: perm })), w = D.forWhy(d);
  assert.equal(w.departments.find(x => x.dept === 'sleep').facts[0], 'Slept 5.5 hours'); assert.ok(w.departments.find(x => x.dept === 'sleep').updatedAt);
  assert.ok(w.limits.some(x => /No check-in today/.test(x))); assert.ok(w.changes.length >= 1); assert.equal(w.tasks.length, 1);
  assert.deepEqual(Object.keys(D.forShared(d)).sort(), ['promote', 'steps']);
});
t('remember keeps task ids and states only, and only for today', () => {
  const S = {}; const d = D.decide(S, facts(S, { contributions: [offer], permission: perm })); assert.equal(D.remember(S, d), true); assert.equal(D.remember(S, D.decide(S, facts(S, { contributions: [offer], permission: perm }))), false);
  const row = Object.values(S.decision.tasks)[0]; assert.deepEqual(Object.keys(row).sort(), row.own ? ['at', 'by', 'day', 'dept', 'evidence', 'idem', 'own', 'reason', 'state'] : ['at', 'by', 'day', 'dept', 'evidence', 'idem', 'reason', 'state']); // 26 Dec 2026 (launch audit T18), on purpose: `own: true` marks a department's own task (a yes/no, no private value)
  const tomorrow = new Date(2026, 11, 26, 9).getTime(), d2 = D.decide(S, { ...facts(S), now: tomorrow, day: '2026-12-26', gate: activityGate(S, { now: tomorrow }) }); D.remember(S, d2);
  assert.equal(S.decision.tasks, undefined);
});
console.log(`decision-v2: all ${n} pass`);
