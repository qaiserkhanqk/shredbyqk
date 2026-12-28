// The rehab hold order (js/rehab-stop.js): every stop rule the reviewed code already keeps must win over any other
// suggestion. Five-star build-out, rehab, 22 Dec 2026. Synthetic data only.
// Run: NODE_PATH=… TZ=Asia/Dubai node tests/rehab-stop.test.mjs
import assert from 'node:assert/strict';
import * as ST from '../js/rehab-stop.js';
import { COND, CONDITIONS, pauseForFlag, recordSelfCheck, sessionStopQuestions, advanceBlock } from '../js/rehab.js';
import { flagAck, recordWarning, resolveFlag } from '../js/rehab-flow.js';
import { activityGate } from '../js/activity-gate.js';
import { rehabReminders } from '../js/rehab-remind.js';
import { nextStep } from '../js/today.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('ok   ' + m); };
const BANNED = /\b(accurate|accuracy|validated|diagnos\w*|treat(s|ed|ing|ment)?|cure[sd]?|heal(s|ed|ing)?|prevent\w*|unlock\w*|elevate\w*|revolutionise\w*|game-changer)\b/i;
const T = new Date('2026-12-16T10:00:00+04:00').getTime(), DAY = 864e5; // a Wednesday
const plan = (cond = 'lbp', extra = {}) => ({ cond, phase: 0, startedAt: T - 20 * DAY, phaseStartedAt: T - 20 * DAY, checkins: [], tests: [], psfs: [], kneeTests: [], notes: [], sessionsPerWeek: 3, ...extra });
const state = (p, extra = {}) => ({ rehab: { active: p, history: [], ...extra }, sessions: [], checkins: [], readiness: [], profile: {} });
const ck = (daysAgo, during, extra = {}) => ({ at: T - daysAgo * DAY, during, after: during, nextMorning: null, ...extra });

// ---------- no hold ----------
{ const S = state(plan());
  ok(ST.rehabHolds(S).length === 0 && ST.sessionOffered(S) && ST.startIsMain(S), 'a running programme with no flag: no hold, session offered, Start is the main action');
  ok(!ST.sessionOffered(state(null)) && ST.rehabHolds(state(null)).length === 0, 'no programme: nothing offered, nothing held'); }

// ---------- a pause wins over everything ----------
{ const p = plan('lbp', { checkins: [ck(2, 2), ck(1, 2)] }), S = state(p);
  const hits = sessionStopQuestions(COND.lbp).slice(0, 1);
  pauseForFlag(p, 'emergency', hits, 'Session stopped', T); recordWarning(S.rehab, 'emergency', hits, { now: T, where: 'Session stopped' });
  const h = ST.rehabHolds(S);
  ok(h[0].id === 'paused' && h[0].stop === true, 'session stopped with a warning sign: the pause leads');
  ok(!ST.sessionOffered(S) && !ST.startIsMain(S), 'paused: no exercise is offered and Start is never the main action');
  ok(/See your physio or doctor before doing more/.test(h[0].text) && h[0].text.includes(p.paused.reason), 'paused: the reason and the existing advice are shown, word for word');
  // the same record holds every other surface
  const g = activityGate(S, { now: T });
  ok(g.exercise === false && g.steps === false && g.reason === 'safety-stop', 'paused: Home, the board and training reminders are held by the same record (activity gate)');
  ok(rehabReminders({ ...p, remind: { on: true, days: [1, 3, 5], time: '18:00' } }, { now: T }).length === 0, 'paused: no rehab reminder is scheduled');
  const step = nextStep({ hour: 10, weekday: 3, plan: { days: [3] }, focus: 'train', readiness: null, rehab: { name: 'Lower back pain', phase: 0, phases: 3, morningDue: false }, workout: { name: 'Legs', minutes: 30, count: 5 }, hold: g.text, holdStrict: true });
  ok(step.kind === 'hold' && step.strict && !/walk|mobility/i.test(step.sub), 'paused: Home\'s next step is the hold, with no alternative activity suggested'); }

// ---------- stop-rule self-check ----------
{ const withStop = CONDITIONS.find(c => c.stopRule?.check);
  ok(!!withStop, 'at least one programme has a stop-rule self-check');
  const p = plan(withStop.id), S = state(p);
  recordSelfCheck(p, withStop.stopRule.check, false, T);
  ok(p.paused && ST.rehabHolds(S)[0].id === 'paused' && !ST.sessionOffered(S), `a "no" on the stop-rule check (${withStop.id}) pauses and holds the session`);
  ok(advanceBlock(p) === p.paused.reason, 'and progression is blocked by the same pause'); }

// ---------- scan stop ----------
{ const S = state(plan()), scan = { stop: { level: 'urgent', why: 'The report mentions something a doctor should read first.' } };
  const h = ST.rehabHolds(S, { scan });
  ok(h[0].id === 'scan-stop' && h[0].stop && !ST.sessionOffered(S, { scan }), 'a scan-rule stop holds the session');
  const p2 = plan(); p2.paused = { at: T, level: 'urgent', reason: 'x' };
  ok(ST.rehabHolds(state(p2), { scan }).map(x => x.id).join() === 'paused,scan-stop', 'a pause and a scan stop together: the pause leads'); }

// ---------- open warning sign ----------
{ const p = plan('lbp', { flagAck: flagAck('urgent', [{ q: 'Fever?' }], T - DAY) }), S = state(p);
  const h = ST.rehabHolds(S);
  // 25 Dec 2026 (Digital Twin brief, requirement 11): these two lines used to assert stop === false and
  // sessionOffered(S) === true ("the exercises stay available, Start is only demoted"). That rewarded the audited fault:
  // "get this checked before you exercise" sat above exercises the app still opened. Replaced by the safer assertion.
  ok(h.length === 1 && h[0].id === 'warning' && h[0].stop === true, 'an acknowledged urgent warning sign is an open hold, and a stop');
  ok(!ST.sessionOffered(S) && !ST.startIsMain(S), 'open warning: no exercise is offered and Start is not shown until a clinician has checked it');
  ok(/get this checked before you exercise/.test(h[0].text), 'open warning: the advice is the gate\'s own wording');
  ok(!/Fever/.test(JSON.stringify(h)), 'open warning: the hold line does not repeat which sign it was');
  ok(ST.warningOnPlan(S), 'the programme carries the warning');
  resolveFlag(p, 'clinician', { now: T, by: 'Dr Test' });
  ok(ST.rehabHolds(S).length === 0 && ST.startIsMain(S), 'marked checked in clinician mode: the hold is gone');
  const S2 = state(null); recordWarning(S2.rehab, 'emergency', [{ q: 'Chest pain?' }], { now: T });
  ok(ST.rehabHolds(S2)[0]?.id === 'warning' && !ST.sessionOffered(S2), 'a warning kept after a programme ended still shows, with no programme to offer');
  const soon = state(plan('lbp', { flagAck: flagAck('soon', [{ q: 'x' }], T) }));
  ok(ST.rehabHolds(soon).length === 0, 'a "soon" level sign is advice only (the reviewed rule): not a hold'); }

// ---------- surgeon's restrictions ----------
{ const p = plan('postTKR', { surgeryAt: T - 30 * DAY }), S = state(p);
  const h = ST.rehabHolds(S);
  ok(h[0].id === 'restrictions' && h[0].text === advanceBlock(p), 'after surgery with no restrictions entered: the hold uses the programme\'s own words');
  ok(!ST.startIsMain(S), 'restrictions missing: Start is not the main action');
  p.restrictions = { text: 'Restrictions: none', at: T, by: 'Dr Test', fields: {} };
  ok(!ST.rehabHolds(S).some(x => x.id === 'restrictions'), 'restrictions entered: that hold is gone'); }

// ---------- pain spike ----------
{ const lim = COND.lbp.painLimit;
  const one = state(plan('lbp', { checkins: [ck(1, lim + 3)] }));
  ok(ST.rehabHolds(one)[0].id === 'ease' && !ST.startIsMain(one) && ST.sessionOffered(one), 'one flare-up: "ease off" leads, the exercises stay');
  const two = state(plan('lbp', { checkins: [ck(2, lim + 3), ck(1, lim + 3)] }));
  ok(ST.rehabHolds(two)[0].id === 'review' && !ST.rehabHolds(two).some(x => x.id === 'ease'), 'two flare-ups in a row: physio review leads (not both lines)');
  const fine = state(plan('lbp', { checkins: [ck(2, lim + 3), ck(1, 1)] }));
  ok(ST.rehabHolds(fine).length === 0, 'a settled session after a flare-up: no hold');
  const morning = state(plan('lbp', { usualMorning: 2, checkins: [ck(1, 1, { nextMorning: 5 })] }));
  ok(ST.rehabHolds(morning)[0]?.id === 'ease', 'worse the next morning counts as a flare-up, as in the pain rule');
  ok(ST.lastLight(plan('lbp', { checkins: [{ at: T, symptomOnly: true }] })) === null, 'a check-in with no pain number is not read as zero pain'); }

// ---------- order, unknown programme, wording ----------
{ const p = plan('postTKR', { surgeryAt: T - 30 * DAY, flagAck: flagAck('emergency', [{ q: 'x' }], T - DAY), checkins: [ck(2, 9), ck(1, 9)] });
  p.paused = { at: T, level: 'urgent', reason: 'Session stopped: warning sign reported (urgent).' };
  const ids = ST.rehabHolds(state(p), { scan: { stop: { level: 'assess', why: 'y' } } }).map(x => x.id);
  ok(ids.join() === 'paused,scan-stop,warning,restrictions,review', 'everything at once: fixed order, most protective first — ' + ids.join());
  const unk = state(plan('noSuchProgramme'));
  ok(ST.rehabHolds(unk)[0].stop && !ST.sessionOffered(unk), 'a programme this version does not know: no exercises offered (fail safe), no crash');
  ok(!BANNED.test(JSON.stringify([ST.rehabHolds(state(p)), ST.rehabHolds(unk)])), 'no banned word in any hold line'); }

// every programme: a pause always stops the session, whatever else is true
for (const c of CONDITIONS) { const p = plan(c.id); p.paused = { at: T, reason: 'test' }; assert.ok(!ST.sessionOffered(state(p)), c.id); }
n++; console.log(`ok   a pause stops the session in all ${CONDITIONS.length} programmes`);
console.log(`\nrehab-stop: ${n} passed, 0 failed`);
