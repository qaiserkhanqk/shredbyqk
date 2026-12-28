// js/rehab-progress.js: the rehab guard wired in, behind the physiotherapist's record (build 2, 23 Dec 2026).
// The reviewer below is a TEST-ONLY stub passed in as an argument. The real record (js/rehab-guard.js RULE_SIGNOFF)
// is never touched, and this test fails if it has been filled by anything but QK's own edit being reflected here.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { progressGate, mayAdvance, physioRecordFilled, guardInputs, phaseRangeGoal, seePhysioWhen, NO_CLEARANCE, gateStatus } from '../js/rehab-progress.js';
import { RULE_SIGNOFF } from '../js/rehab-guard.js';
import { COND, canAdvance, evaluatePhase } from '../js/rehab.js';

let n = 0; const t = (name, f) => { f(); n++; };
const DAY = 864e5, NOW = new Date(2026, 11, 23, 12).getTime();
const STUB = Object.freeze({ active: true, physio: Object.freeze({ name: 'TEST STUB, not a person', registration: 'TEST-0000' }) }); // test-only
const cond = Object.values(COND).find(c => c.phases.some(p => phaseRangeGoal(p)) && !c.surgeonLed);
const pi = cond.phases.findIndex(p => phaseRangeGoal(p)), goal = phaseRangeGoal(cond.phases[pi]);
const under = goal.op === '>=' ? goal.v - 3 : goal.v + 3, over = goal.op === '>=' ? goal.v + 2 : goal.v - 2, far = goal.op === '>=' ? goal.v + 20 : Math.max(0, goal.v - 20);
const ck = (d, during) => ({ at: NOW - d * DAY, during, after: during, nextMorning: 1 });
const plan = (o = {}) => ({ cond: cond.id, phase: pi, injured: 'L', startedAt: NOW - 60 * DAY, phaseStartedAt: NOW - 30 * DAY, checkins: [ck(3, 2), ck(1, 2)], tests: [], psfs: [], strength: [], ...o });
const rd = (value, method = 'sensor', d = 1) => ({ at: NOW - d * DAY, test: goal.test, side: 'L', value, method });

t('the real record is not filled, so the guard does not act', () => {
  assert.equal(RULE_SIGNOFF.physio.name, null); assert.equal(RULE_SIGNOFF.physio.registration, null);
  assert.equal(physioRecordFilled(), false);
  assert.match(gateStatus(), /^Not acting/);
});

t('not acting: it never holds, never speaks, whatever the data', () => {
  for (const p of [plan(), plan({ checkins: [ck(3, 2), ck(1, 6)] }), plan({ checkins: [] }), plan({ restrictions: { at: 1, by: 'x', text: 'NWB' } }), plan({ tests: [rd(under, 'camera', 5), rd(over, 'camera')] })]) {
    for (const flagOpen of [false, true]) {
      const g = progressGate(p, cond, { flagOpen });
      assert.equal(g.acting, false); assert.equal(g.hold, false); assert.equal(g.message, '');
      assert.equal(mayAdvance(true, g), true);   // the existing rule alone decides
      assert.equal(mayAdvance(false, g), false);
    }
  }
});

t('the owner sign-off alone does not switch it on; a name without a registration does not either', () => {
  assert.equal(physioRecordFilled({ active: true, physio: { name: null, registration: null } }), false);
  assert.equal(physioRecordFilled({ active: true, physio: { name: 'A B', registration: '' } }), false);
  assert.equal(physioRecordFilled({ active: true, physio: { name: ' ', registration: 'X1' } }), false);
  assert.equal(physioRecordFilled({ active: false, physio: { name: 'A B', registration: 'X1' } }), false);
  assert.equal(physioRecordFilled(STUB), true);
});

const act = (p, o = {}) => progressGate(p, cond, { signoff: STUB, ...o });
t('acting (test stub): steady pain and nothing else in the way does not hold', () => {
  const g = act(plan({ tests: [rd(far, 'sensor', 9), rd(far)] }));
  assert.equal(g.acting, true); assert.equal(g.hold, false); assert.equal(mayAdvance(true, g), true);
  assert.equal(mayAdvance(false, g), false); // it can never move anyone on by itself
});

t('acting: an open warning sign holds, with the safety wording', () => {
  const g = act(plan(), { flagOpen: true });
  assert.equal(g.hold, true); assert.equal(g.route, 'safety'); assert.ok(g.message.length > 20);
});

t('acting: pain more than 1 point above the session before holds, even with better range', () => {
  const g = act(plan({ checkins: [ck(3, 2), ck(1, 4)], tests: [rd(under, 'sensor', 9), rd(far)] }));
  assert.equal(g.hold, true); assert.equal(g.route, 'hold'); assert.match(g.message, /symptoms are worse/);
  assert.equal(act(plan({ checkins: [ck(3, 2), ck(1, 3)] })).hold, false); // exactly 1 point is not "worse"
});

t('acting: fewer than two session answers in this phase asks for a check-in first', () => {
  const g = act(plan({ checkins: [ck(1, 2)] }));
  assert.equal(g.hold, true); assert.equal(g.route, 'check-in');
});

t('acting: the goal passed by less than the measurement can tell apart holds, and says what to do', () => {
  const g = act(plan({ tests: [rd(under, 'sensor', 9), rd(over)] }));   // a 5-degree step, the sensor margin is 5 (or 4)
  assert.equal(guardInputs(plan({ tests: [rd(under, 'sensor', 9), rd(over)] }), cond).crossed, true);
  if (Math.abs(over - under) <= 5) { assert.equal(g.hold, true); assert.match(g.message, /Measure it again, the same way/); }
  const big = act(plan({ tests: [rd(goal.op === '>=' ? goal.v - 15 : goal.v + 15, 'sensor', 9), rd(over)] }));
  assert.equal(big.hold, false);                                          // a step bigger than the margin moves on
  const cam = act(plan({ tests: [rd(goal.op === '>=' ? goal.v - 15 : goal.v + 15, 'camera', 9), rd(over, 'camera')] }));
  assert.equal(cam.hold, true); assert.match(cam.message, /phone on the limb/); // camera margins are not signed off
  const mixed = act(plan({ tests: [rd(goal.op === '>=' ? goal.v - 15 : goal.v + 15, 'camera', 9), rd(over, 'sensor')] }));
  assert.equal(mixed.hold, true);                                         // measured two ways: a new starting point
});

t('acting: range is no reason to hold once the goal was already met before', () => {
  assert.equal(act(plan({ tests: [rd(over, 'camera', 9), rd(over, 'camera')] })).hold, false);
  assert.equal(act(plan({ tests: [rd(over)] })).hold, false);
  assert.equal(act(plan({ tests: [] })).hold, false);
});

t('acting: a surgeon\'s restriction holds until a clinician approves this phase; the app never lifts it', () => {
  const r = { at: 1, by: 'Dr Test', text: 'Partial weight' };
  const g = act(plan({ restrictions: r }));
  assert.equal(g.hold, true); assert.equal(g.route, 'restriction'); assert.match(g.message, /Only your surgeon or physio can lift it/);
  assert.equal(act(plan({ restrictions: r, approval: { phase: pi + 1 } })).hold, true);  // approval for another phase
  assert.equal(act(plan({ restrictions: r, approval: { phase: pi } })).hold, false);
});

t('the guard only ever narrows: with the real conditions it never allows what the checklist refused', () => {
  for (const c of Object.values(COND)) for (let i = 0; i < c.phases.length; i++) {
    const p = { cond: c.id, phase: i, injured: 'L', startedAt: NOW - 60 * DAY, phaseStartedAt: NOW - 30 * DAY, checkins: [ck(3, 2), ck(1, 2)], tests: [], psfs: [], strength: [] };
    const ev = evaluatePhase(c, i, p, NOW), base = canAdvance(p, ev);
    for (const so of [undefined, STUB]) { const g = progressGate(p, c, so ? { signoff: so } : {}); if (!base) assert.equal(mayAdvance(base, g), false, c.id); }
  }
});

t('when to see a physio: always says the app cannot clear anyone for sport', () => {
  const mid = seePhysioWhen(plan(), cond), last = seePhysioWhen(plan({ phase: cond.phases.length - 1 }), cond);
  assert.ok(mid.some(l => /cannot clear you for sport/.test(l))); assert.ok(last.some(l => /Before you go back to sport/.test(l)));
  assert.ok(seePhysioWhen(plan({ paused: { reason: 'x' } }), cond, { flagOpen: true, review: true }).length >= 5);
  assert.match(NO_CLEARANCE, /never signs you off for sport/);
  for (const l of [...mid, ...last, NO_CLEARANCE]) { assert.ok(l.split(/\s+/).length <= 20, l); assert.doesNotMatch(l, /accurate|validated|diagnos|treat|cure/i); }
});

t('wiring: the app asks the gate before showing the phase button, and nothing writes the physio record', () => {
  const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.match(app, /mayAdvance\(canAdvance\(p, ev\), pgate\) && scanPhaseOk/);
  assert.doesNotMatch(app, /id="nextPhase"[^`]*`\s*:\s*''\}\s*\$\{canAdvance\(p, ev\) && scanPhaseOk/);
  const src = fs.readFileSync(new URL('../js/rehab-progress.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /physio\.(name|registration)\s*=[^=]/);
  const guard = fs.readFileSync(new URL('../js/rehab-guard.js', import.meta.url), 'utf8');
  assert.match(guard, /name: null, registration: null \}\),/);
});

console.log(`rehab-progress: ${n} tests passed`);
