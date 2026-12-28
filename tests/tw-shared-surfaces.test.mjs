// 25 Dec 2026 (Digital Twin brief, section 04): rewards, the leaderboard and reminders never decide readiness. They
// read the same activity gate as today's decision, so an urgent finding raised by any department silences their
// training and step prompts, and help stays. Real functions, synthetic member.
import assert from 'node:assert/strict';
import { weekScore } from '../js/leaderboard.js';
import { activityGate } from '../js/activity-gate.js';
import { setUrgent, clearUrgent, URGENT_SOURCES } from '../js/exercise-safety.js';
import { dueToday } from '../js/reminders.js';
import * as D from '../js/decision.js';
let n = 0; const t = (name, f) => { f(); n++; };
const now = new Date(2026, 11, 23, 9).getTime(), day = '2026-12-23'; // a Wednesday: days are left in the week
const base = () => ({ profile: { age: 30 }, plan: { days: [0, 1, 2, 3, 4, 5, 6], time: '18:00', minutes: 45 }, sessions: [], food: { steps: {} }, readiness: [] });
const tipsOf = S => weekScore(S, null, now);
t('an ordinary week: the leaderboard may suggest training', () => { const w = tipsOf(base()); assert.ok(w.suggestions.some(x => x.part === 'train'), JSON.stringify(w.suggestions)); assert.equal(w.restriction, null); });
for (const src of URGENT_SOURCES) t(`urgent finding from ${src}: no training or step tip, and a plain restriction with no detail`, () => {
  const S = base(); setUrgent(S, src, { now: now - 1000 }); const w = tipsOf(S);
  assert.ok(!w.suggestions.some(x => x.part === 'train' || x.part === 'steps'), JSON.stringify(w.suggestions));
  assert.ok(w.restriction && w.restriction.text); assert.ok(!new RegExp(`\\b${src}\\b|pressure|potassium|pregnan|joint|sight|hearing`, 'i').test(w.restriction.text), w.restriction.text);
});
t('the reminder is skipped on a day the gate holds, and comes back when the finding is cleared', () => {
  const S = base(), at = new Date(2026, 11, 23, 17, 45).getTime(), skip = d => !activityGate(S, { now: d.getTime() }).exercise;
  assert.equal(dueToday(S.plan, { now: at, skip }), true);
  setUrgent(S, 'bp', { now }); assert.equal(dueToday(S.plan, { now: at, skip }), false);
  clearUrgent(S, 'bp', now + 1); assert.equal(dueToday(S.plan, { now: at, skip }), true);
});
t('the shared view of the decision says the same as the leaderboard', () => {
  const S = base(); const dOk = D.decide(S, { now, day, member: 'u1', planRev: '1', gate: activityGate(S, { now }), session: { id: 's', planned: true, minutes: 45, fullMinutes: 45 }, step: { act: 'start', label: 'Start' } });
  assert.equal(D.forShared(dOk).promote, true);
  setUrgent(S, 'senses', { now }); const dOff = D.decide(S, { now, day, member: 'u1', planRev: '1', gate: activityGate(S, { now }), session: { id: 's', planned: true, minutes: 45, fullMinutes: 45 }, step: { act: 'start', label: 'Start' } });
  assert.equal(D.forShared(dOff).promote, false); assert.equal(tipsOf(S).suggestions.some(x => x.part === 'train'), false);
});
console.log(`tw-shared-surfaces: all ${n} pass`);
