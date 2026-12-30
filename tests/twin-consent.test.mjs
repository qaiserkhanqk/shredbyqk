// 25 Dec 2026 (Digital Twin brief, section 05): the separate, versioned choice for joined-up planning.
import assert from 'node:assert/strict';
import { permission, grant, withdraw, planConsent, planAsked, CATEGORIES, NEVER_JOINED, PLAN_CONSENT_TEXT, RESULT_CATEGORIES, choose, retryOff } from '../js/twin-consent.js';
let n = 0; const t = (name, f) => { f(); n++; };
const now = Date.UTC(2026, 11, 25, 8);
t('never asked: off, version 0', () => { const p = permission({}); assert.equal(p.on, false); assert.equal(p.version, 0); assert.equal(planAsked({}), false); });
t('the old read-only review consent is never read as a yes', () => {
  const S = { twin: { consent: { v: 1, at: now } } }; assert.equal(permission(S).on, false); assert.equal(planConsent(S), null);
});
t('grant is per category; unknown and private categories cannot be switched on', () => {
  const S = {}; const p = grant(S, ['sleep', 'training', 'bloods', 'cycle', 'x'], now);
  assert.equal(p.on, true); assert.deepEqual(Object.keys(p.cats).sort(), ['running', 'sleep', 'training']);
  for (const id of NEVER_JOINED) assert.ok(!CATEGORIES.some(c => c.id === id));
});
t('every change raises the version; withdrawing turns everything off and clears derived state only', () => {
  const S = { decision: { tasks: { a: 1 }, pending: { joined: true }, days: { d: 1 } }, mood: [{ v: 3 }] };
  const v1 = grant(S, ['sleep'], now).version, v2 = grant(S, ['sleep', 'food'], now).version;
  assert.ok(v2 > v1); const p = withdraw(S, now + 1);
  assert.equal(p.on, false); assert.ok(p.version > v2); assert.equal(S.decision.tasks, undefined); assert.equal(S.decision.pending, null);
  assert.deepEqual(S.decision.days, { d: 1 }); assert.deepEqual(S.mood, [{ v: 3 }]); assert.equal(planAsked(S), true);
});
t('a preview the member opened themselves survives withdrawal', () => { const S = { decision: { pending: { id: 't:1' } } }; grant(S, ['sleep'], now); withdraw(S, now); assert.deepEqual(S.decision.pending, { id: 't:1' }); });
t('granting nothing is "asked and declined"', () => { const S = {}; assert.equal(grant(S, [], now).on, false); assert.equal(planAsked(S), true); });
t('the words promise no plan change without a preview and say safety does not depend on it', () => { assert.match(PLAN_CONSENT_TEXT, /never changes your plan without showing you first/); assert.match(PLAN_CONSENT_TEXT, /Safety advice does not depend on this choice/); });
// 29 Dec 2026 (QK: "Yes, result only"): private pages may send one word, each ticked on its own.
t('an earlier yes, even to everything offered then, sends no private result', () => { const S = { twin: { plan: { v: 1, at: now, rev: 3, cats: Object.fromEntries(CATEGORIES.map(c => [c.id, true])) } } }; assert.deepEqual(permission(S).results, {}); });
t('a ticked private page may send a result, and its details stay refused', () => { const S = {}, p = grant(S, ['r:cycle'], now); assert.deepEqual(p.results, { cycle: true }); assert.deepEqual(p.cats, {}); assert.equal(p.on, false); });
t('no private page can be ticked by its plain name, and pregnancy is not on the list', () => { assert.deepEqual(grant({}, ['cycle', 'bloods', 'genes', 'skin', 'longevity', 'r:pregnancy', 'r:senses'], now).results, {}); assert.ok(!RESULT_CATEGORIES.some(c => /pregnan/i.test(c.id + c.label))); });
t('taking it back removes it at once, alone or with everything', () => { const S = {}; grant(S, ['sleep', 'r:cycle', 'r:skin'], now); assert.deepEqual(grant(S, ['sleep', 'r:skin'], now + 1).results, { skin: true }); assert.deepEqual(withdraw(S, now + 2).results, {}); });
t('a full phone: it is not turned on, and turning it off still works and survives a restart', () => { let kept = null; const note = { read: () => kept, write: x => { kept = x; return true; }, clear: () => { kept = null; } }; const S = {}, o = { getS: () => S, save: () => false, note }; choose(['r:bloods'], now, o); assert.deepEqual(permission(S).results, {}); grant(S, ['r:bloods'], now); const stored = JSON.parse(JSON.stringify(S)); choose([], now + 5, o); assert.deepEqual(permission(S).results, {}); const o2 = { getS: () => stored, save: () => true, note }; retryOff(now + 9, o2); assert.deepEqual(permission(stored).results, {}); });
console.log(`twin-consent: all ${n} pass`);
