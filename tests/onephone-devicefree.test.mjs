// One-phone brief §5 (QK, 22 Dec 2026): the day still works with no watch, ring or strap.
// "A poor full check-in may offer a lighter workout with confirmation. A rehab restriction overrides. Cycle symptoms
//  may offer a user-selected adjustment. Never infer HRV from mood or force changes from cycle phase."
// Run: TZ=Asia/Dubai node tests/onephone-devicefree.test.mjs
import * as BT from '../js/brain-today.js';
import { RULE, RULES, TIER } from '../js/brain-rules.js';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; if (!c) console.log(`FAIL ${n}${d !== '' ? '  — ' + JSON.stringify(d).slice(0, 600) : ''}`); };
const DAY = 864e5, NOW = Date.parse('2026-12-22T08:00:00');
const person = (x = {}) => ({ profile: { sex: 'female', age: 35, goal: 'fitness' }, sessions: [], loads: [], readiness: [], moodLog: [], ...x });
const decide = S => BT.decideToday(S, { now: NOW });
const workout = d => d.changes.filter(c => ['intensity', 'volume', 'session'].includes(c.setting) && !c.undone);
const poor = { sleepQ: 6, fatigue: 6, stress: 6, soreness: 6, sleepH: 4.5, detailed: true };

/* 1. A poor full check-in: offered, never applied */
{
  const S = person(); S.readiness.push({ at: NOW, ...poor });
  const d = decide(S);
  ok('no device is in use', d.ctx.noWatch === true && !d.signals.hrv && !d.signals.rhr && !d.signals.wristTemp);
  ok('the check-in rules fire on her answers', ['recovery.soreness', 'recovery.stress-very-high', 'recovery.very-short-sleep'].every(id => d.fired.includes(id)), d.fired);
  ok('but the workout is not changed by them', workout(d).length === 0, d.changes);
  ok('each held change is recorded as waiting for her confirmation', d.rejected.filter(r => r.reason === 'needs-confirmation').length >= 2 && d.rejected.filter(r => r.reason === 'needs-confirmation').every(r => ['intensity', 'volume'].includes(r.setting)), d.rejected);
  const card = d.allCards.find(c => c.id === 'recovery.checkin-offer');
  ok('one offer card: plan stays as written, keep / easier / skip', !!card && /Your plan stays as written/.test(card.text) && card.offer.join() === 'keep,easier,skip', d.allCards.map(c => c.id));
  ok('advice that does not change the workout still shows (an earlier night)', d.changes.some(c => c.setting === 'recovery' && c.value === 'sleep-early'), d.changes);
  ok('keep: nothing changes and the card goes for today', BT.chooseOffer(S, d.day, 'recovery.checkin-offer', 'keep') && workout(decide(S)).length === 0 && !decide(S).allCards.some(c => c.id === 'recovery.checkin-offer'));
  BT.undoOffer(S, d.day, 'recovery.checkin-offer');
  BT.chooseOffer(S, d.day, 'recovery.checkin-offer', 'easier');
  const e = decide(S);
  ok('easier: applied only after her tap, marked as her choice', workout(e).length > 0 && workout(e).every(c => c.offer === 'recovery.checkin-offer' && /You chose an easier session for today/.test(c.why)), e.changes);
  ok('easier applies what was held back and nothing harder', workout(e).every(c => ['lighter', 'less'].includes(c.value)));
  ok('undo: back to the written plan, and the offer shows again', BT.undoOffer(S, d.day, 'recovery.checkin-offer') && workout(decide(S)).length === 0 && decide(S).allCards.some(c => c.id === 'recovery.checkin-offer'));
  const tomorrow = BT.decideToday(S, { now: NOW + DAY });
  BT.chooseOffer(S, d.day, 'recovery.checkin-offer', 'easier');
  ok('her choice is for today only', workout(BT.decideToday(S, { now: NOW + DAY })).length === 0, tomorrow.changes);
}

/* 2. A one-tap answer is an estimate: it can offer, never change */
{
  const S = person(); S.readiness.push({ at: NOW, sleepQ: 6, fatigue: 6, stress: 6, soreness: 6, est: true, feel: 'Rough' });
  const d = decide(S);
  ok('one-tap "Rough": no workout change without her confirmation', workout(d).length === 0, d.changes);
}

/* 3. Missing is missing: no check-in means no offer, no change, no penalty */
{
  const d = decide(person());
  ok('no check-in today: nothing fires from recovery, nothing is offered', workout(d).length === 0 && !d.allCards.some(c => c.id === 'recovery.checkin-offer') && !d.fired.some(id => id.startsWith('recovery.')), d.fired);
  ok('no body-stress score is made up from nothing', d.ctx.bodyLoad === null || d.bodyLoad.status !== 'ok' || d.signals.bodyLoad?.source === 'your check-in', d.bodyLoad?.status);
}

/* 4. HRV is never inferred from mood or a check-in */
{
  const S = person({ moodLog: Array.from({ length: 14 }, (_, i) => ({ at: NOW - i * DAY, day: new Date(NOW - i * DAY).toLocaleDateString('en-CA'), mood: 1 })) }); S.readiness.push({ at: NOW, ...poor });
  const d = decide(S);
  ok('very low mood and a poor check-in create no HRV, heart-rate or temperature signal', !('hrv' in d.signals) && !('rhr' in d.signals) && !('wristTemp' in d.signals), Object.keys(d.signals));
  ok('no HRV rule fires', !d.fired.some(id => /hrv/.test(id)), d.fired);
  ok('the explanation lists no HRV reading', !d.explain.signals.some(s => s.key === 'hrv'));
}

/* 5. Safety and rehab are never turned into an optional offer */
{
  const S = person({ moodLog: [{ day: '2026-12-22', at: NOW, x: { ill: true } }] }); S.readiness.push({ at: NOW, ...poor });
  const d = decide(S);
  ok('feeling ill: rest is applied at once, not offered', d.changes.some(c => c.setting === 'intensity' && c.value === 'rest' && c.tier === TIER.safety) && d.hold === true, d.changes);
  BT.chooseOffer(S, d.day, 'recovery.checkin-offer', 'easier');
  ok('on a rest day an "easier" tap cannot replace the rest', decide(S).changes.some(c => c.value === 'rest') && !decide(S).changes.some(c => c.offer));
  const R = person({ rehab: { active: { cond: 'acl', startedAt: NOW - 30 * DAY, phase: 1 } } }); R.readiness.push({ at: NOW, sleepQ: 1, fatigue: 1, stress: 1, soreness: 1, sleepH: 8, detailed: true });
  const r = decide(R);
  ok('rehab programme: its restriction is in force whatever the check-in says', r.fired.includes('rehab.protect') && !r.changes.some(c => c.value === 'harder' || c.value === 'more'), r.fired);
  ok('rehab and safety rules sit above every recovery or cycle rule', RULE['rehab.protect'].tier < TIER.recovery && RULES.filter(x => x.tier <= TIER.rehab).every(x => !x.card?.offer));
  ok('only self-reported evidence is held: a rule with a device signal is not', BT.selfReported({ why: ['sleep'] }, { sleep: { source: 'your check-in' } }) && !BT.selfReported({ why: ['sleep'] }, { sleep: { source: 'Apple Health' } }) && !BT.selfReported({ why: ['hrv', 'sleep'] }, { hrv: { source: 'Apple Watch' }, sleep: { source: 'your check-in' } }) && !BT.selfReported({ why: [] }, {}));
}

/* 6. Cycle: a symptom may offer; a phase never forces */
{
  ok('automatic lighter days from a cycle pattern are off', BT.CYCLE_AUTO_LIGHTER === false);
  const cr = RULE['cycle.period-cramps'];
  ok('period with cramps: changes nothing by itself and offers keep / easier / skip, privately', Object.keys(cr.set).length === 0 && cr.card.offer.join() === 'keep,easier,skip' && cr.card.private === true);
  ok('no cycle rule sets a workout change from the phase alone', RULES.filter(x => x.area === 'cycle' && x.id !== 'safety.pregnancy').every(x => x.id === 'cycle.pattern-planned' || !['intensity', 'volume', 'session'].some(k => k in (x.set || {}))), RULES.filter(x => x.area === 'cycle').map(x => [x.id, x.set]));
  const S = person(); S.readiness.push({ at: NOW, sleepQ: 2, fatigue: 2, stress: 2, soreness: 2, sleepH: 8, detailed: true });
  const d = BT.decideToday(S, { now: NOW, cycle: { phase: 'luteal', day: 24, natural: true } });
  ok('a cycle phase alone changes nothing in today\'s workout', workout(d).length === 0 && !d.fired.includes('cycle.pattern-planned'), d.fired);
}
console.log(`onephone-devicefree: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
