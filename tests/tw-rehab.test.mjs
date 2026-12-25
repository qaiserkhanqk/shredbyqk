// Digital Twin brief, requirement 11 (25 Dec 2026): rehabilitation under an urgent warning.
// Auditor's replay (validation-kit/move-probe.mjs): a "yes" to "Is the area hot, red and swollen?" gave level "urgent"
// and closed general training, but the rehab session was still offered (sessionOffered: true; Start only demoted).
// Urgent advice must suppress every exercise offer and every execution path; "I understand" never clears; a physio or
// doctor clears it in Clinician mode. The in-session stop for new bladder or bowel trouble, or saddle sensory change,
// with back symptoms was already effective and must stay so.
// Synthetic data only. Run: TZ=Asia/Dubai node tests/tw-rehab.test.mjs  (and TZ=Asia/Karachi)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { safetyQuestions, sessionStopQuestions, safetyResult, COND, pauseForFlag, applyClinician } from '../js/rehab.js';
import { recordWarning, flagAck, openWarning, resolveFlag, resolveWarning, recheckWarnings, syncJointUrgent, startHeld, answersCheck } from '../js/rehab-flow.js';
import { sessionOffered, startIsMain, rehabHolds, exerciseBlock, STOP_HOLDS } from '../js/rehab-stop.js';
import { activityGate } from '../js/activity-gate.js';
import { urgentOpen, setUrgent, clearByDoctor, safetyOf } from '../js/exercise-safety.js';
import { parse as parseVoice } from '../js/voicecmd.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const NOW = Date.parse('2026-12-25T16:00:00Z'), DAY = 864e5;
const BANNED = /\b(accurate|validated|diagnos\w*|treat(s|ed|ing|ment)?|cure[sd]?|unlock\w*|elevate\w*|revolutionise\w*|game-changer)\b/i;
const base = (cond = 'pfp') => ({ profile: { age: 26 }, sessions: [], rehab: { active: { phase: 0, cond, checkins: [], tests: [], log: [], notes: [], startedAt: NOW - 10 * DAY }, history: [] } });
const gate = (S, now = NOW) => activityGate(S, { now });
const HOT = safetyQuestions(COND.pfp).find(x => x.q.includes('hot, red'));
const hotLevel = (() => { const qs = safetyQuestions(COND.pfp); return safetyResult(qs, { [qs.indexOf(HOT)]: true }).level; })();

// ---------- 1. the auditor's case: hot, red, swollen knee ----------
ok(HOT && hotLevel === 'urgent', 'the hot, red, swollen joint question is asked for the knee and is urgent');
{ // (a) exactly the probe: the warning on the person's record and an acknowledgement on the programme
  const S = base(); recordWarning(S.rehab, hotLevel, [HOT], { now: NOW }); S.rehab.active.flagAck = flagAck(hotLevel, [HOT], NOW);
  const g = gate(S);
  ok(g.exercise === false && g.steps === false, 'hot joint: the one gate closes exercise and steps');
  ok(sessionOffered(S) === false, 'hot joint: the rehab session is NOT offered (was true: the audited fault)');
  ok(startIsMain(S) === false, 'hot joint: Start is not the main action either');
  const h = rehabHolds(S); ok(h[0].id === 'warning' && h[0].stop === true && STOP_HOLDS.includes('warning'), 'the open warning is a stop hold');
  ok(!/hot, red/i.test(JSON.stringify(h)), 'the hold line does not repeat which sign it was');
  ok(!BANNED.test(JSON.stringify(h)), 'no banned word in the hold');
  ok(/physio or doctor/.test(h[0].text) && /Clinician mode/.test(h[0].text), 'the hold says who clears it');
  const b = exerciseBlock(S, { gate: g }); ok(b && b.id === 'warning', 'the start check blocks for the warning');
}
{ // (b) answered with "OK" at the start while a programme runs (no acknowledgement on the programme)
  const S = base(); recordWarning(S.rehab, 'urgent', [HOT], { now: NOW });
  ok(!sessionOffered(S) && exerciseBlock(S)?.id === 'warning', 'warning on the record only: still no session, still blocked');
}
{ // (c) no programme at all: a new one cannot be started on top of it
  const S = base(); S.rehab.active = null; recordWarning(S.rehab, 'urgent', [HOT], { now: NOW });
  ok(!sessionOffered(S) && exerciseBlock(S)?.id === 'warning', 'no programme: blocked by the kept warning');
  const sh = startHeld(S, () => '25 Dec'); ok(sh && /no tests, plan or exercises/.test(sh.text) && !/hot, red/i.test(sh.text) && !BANNED.test(sh.text), 'the start flow shows the hold, with no detail of the sign');
}

// ---------- 2. the urgent finding goes through the one gate, with nothing private in the record ----------
{ const S = base(); recordWarning(S.rehab, 'urgent', [HOT], { now: NOW });
  ok(syncJointUrgent(S, NOW) === 'set' && urgentOpen(S).join() === 'joint', 'sync records the neutral urgent finding "joint"');
  const rec = safetyOf(S).urgent.joint; ok(Object.keys(rec).sort().join() === 'at,level' && rec.level === 'urgent', 'only the time and the level are kept there');
  ok(!/hot|red|swollen|knee|joint pain/i.test(JSON.stringify(safetyOf(S).urgent)) , 'never the sign');
  ok(gate(S).reasons.includes('doctor') && gate(S).reasons.includes('warning') && gate(S).exercise === false, 'the gate holds for both records');
  ok(syncJointUrgent(S, NOW + 1000) === null && urgentOpen(S).length === 1, 'sync is idempotent');
  // "I understand", a later day, a clean re-answer (unsigned protocol), ending the programme: none clears it
  S.rehab.active.flagAck = flagAck('urgent', [HOT], NOW);
  ok(!sessionOffered(S), '"I understand" is not clearance');
  ok(answersCheck({ at: NOW, flagAck: S.rehab.active.flagAck }, { now: NOW + DAY }).ask === true, 'the next day the safety questions are asked again');
  const r = recheckWarnings(S, { now: NOW + 2 * DAY, level: null }); syncJointUrgent(S, NOW + 2 * DAY);
  ok(r.cleared === false && !sessionOffered(S) && urgentOpen(S).includes('joint'), 'a clean re-answer two days later clears nothing (protocol unsigned)');
  const p = S.rehab.active; S.rehab.history.push({ ...p, endedAt: NOW + 3 * DAY }); S.rehab.active = null; syncJointUrgent(S, NOW + 3 * DAY);
  ok(openWarning(S) && exerciseBlock(S) && urgentOpen(S).includes('joint') && gate(S, NOW + 3 * DAY).exercise === false, 'ending the programme while the warning is open clears nothing');
  ok(startHeld(S), 'and a new programme cannot be started');
  // the member's own "a doctor has cleared me": lifts the general doctor hold once; the rehab warning stays for a clinician
  ok(clearByDoctor(S, NOW + 4 * DAY, '2026-12-29') === true && !urgentOpen(S).length, 'the member\'s record lifts the general hold');
  ok(syncJointUrgent(S, NOW + 4 * DAY) === null && !urgentOpen(S).length, 'start-up sync does not undo the member\'s record');
  ok(gate(S, NOW + 4 * DAY).exercise === false && gate(S, NOW + 4 * DAY).reason === 'warning' && exerciseBlock(S)?.id === 'warning', 'but rehab and training stay off until a clinician has checked the sign');
  // a NEW report after the member's clearance raises the general hold again (the clearance covered the earlier one)
  recordWarning(S.rehab, 'urgent', [HOT], { now: NOW + 4 * DAY + 3600e3, where: 'Weekly check-in' });
  ok(syncJointUrgent(S, NOW + 4 * DAY + 3600e3) === 'set' && urgentOpen(S).includes('joint'), 'a new report after the member\'s clearance raises the hold again');
  ok(syncJointUrgent(S, NOW + 4 * DAY + 7200e3) === null, 'once');
  // clinician mode clears it
  const c = resolveWarning(S.rehab, 'clinician', { now: NOW + 5 * DAY, by: 'Test Physio (Physiotherapist)' });
  ok(c.ok && !openWarning(S) && syncJointUrgent(S, NOW + 5 * DAY) === 'cleared' && exerciseBlock(S, { gate: gate(S, NOW + 5 * DAY) }) === null && !startHeld(S), 'marked checked in Clinician mode: the block is gone');
  ok(S.rehab.warning.resolved?.how === 'clinician' && S.rehab.warning.resolved.verified === false, 'the record keeps who and how, unverified; nothing is erased');
}
{ // cleared by a clinician while the urgent finding is still mirrored → sync clears 'joint'
  const S = base(); S.rehab.active.flagAck = flagAck('urgent', [HOT], NOW); recordWarning(S.rehab, 'urgent', [HOT], { now: NOW }); syncJointUrgent(S, NOW);
  resolveFlag(S.rehab.active, 'clinician', { now: NOW + DAY, by: 'Dr Test' });
  ok(syncJointUrgent(S, NOW + DAY) === null && urgentOpen(S).includes('joint') && !sessionOffered(S), 'one of two records checked: still held');
  resolveWarning(S.rehab, 'clinician', { now: NOW + DAY, by: 'Dr Test' });
  ok(syncJointUrgent(S, NOW + DAY) === 'cleared' && !urgentOpen(S).length, 'both checked: the urgent finding is cleared by rehab\'s own rule');
  ok(sessionOffered(S) && startIsMain(S) && exerciseBlock(S, { gate: gate(S, NOW + DAY) }) === null, 'positive control: the session is offered again');
  // a new warning after a clearance holds again
  recordWarning(S.rehab, 'urgent', [HOT], { now: NOW + 2 * DAY });
  ok(syncJointUrgent(S, NOW + 2 * DAY) === 'set' && !sessionOffered(S) && S.rehab.warnings?.length === 1, 'a new warning after a clearance holds again; the checked one is kept in the history');
}

// ---------- 3. in-session stop: bladder or bowel, saddle sensory change (must stay effective) ----------
for (const frag of ['bladder', 'around your bottom']) {
  const qs = sessionStopQuestions(COND.lbp), E = qs.find(x => x.q.includes(frag));
  ok(E, `the session stop asks about: ${frag}`);
  const level = safetyResult(qs, { [qs.indexOf(E)]: true }).level; ok(level === 'emergency', `${frag}: emergency`);
  const S = base('lbp'); pauseForFlag(S.rehab.active, level, [E], 'Session stopped', NOW); recordWarning(S.rehab, level, [E], { now: NOW, where: 'Session stopped' }); syncJointUrgent(S, NOW);
  const g = gate(S);
  ok(g.exercise === false && g.steps === false && g.reasons.includes('safety-stop'), `${frag}: the gate is closed for the safety stop`);
  ok(!sessionOffered(S) && rehabHolds(S).map(h => h.id).join() === 'paused,warning', `${frag}: paused and warned, no session`);
  ok(safetyOf(S).urgent.joint.level === 'emergency' && !new RegExp(frag, 'i').test(JSON.stringify(safetyOf(S).urgent)), `${frag}: mirrored as an emergency-level finding with no detail`);
  ok(exerciseBlock(S, { gate: g })?.id === 'paused', `${frag}: every start is blocked`);
  // resume: a clinician restarts the programme but has not marked the sign checked → still no exercise
  applyClinician(S.rehab.active, { type: 'resume', reason: 'seen in clinic (test)' }, { name: 'Dr Test', role: 'Physiotherapist' }, NOW + DAY);
  ok(!S.rehab.active.paused && !sessionOffered(S) && exerciseBlock(S)?.id === 'warning', `${frag}: restarted but the sign not marked checked: still stopped`);
  resolveWarning(S.rehab, 'clinician', { now: NOW + DAY, by: 'Dr Test' }); syncJointUrgent(S, NOW + DAY);
  ok(sessionOffered(S) && exerciseBlock(S, { gate: gate(S, NOW + DAY) }) === null, `${frag}: restarted and marked checked: offered again`);
}
{ // ending a paused programme while the warning stays open
  const qs = sessionStopQuestions(COND.lbp), E = qs.find(x => x.q.includes('bladder'));
  const S = base('lbp'); pauseForFlag(S.rehab.active, 'emergency', [E], 'Session stopped', NOW); recordWarning(S.rehab, 'emergency', [E], { now: NOW, where: 'Session stopped' }); syncJointUrgent(S, NOW);
  S.rehab.history.push({ ...S.rehab.active, endedAt: NOW + DAY }); S.rehab.active = null; syncJointUrgent(S, NOW + DAY);
  ok(exerciseBlock(S) && startHeld(S)?.level === 'emergency' && gate(S, NOW + DAY).exercise === false, 'ending a paused programme: the emergency warning still blocks every start');
}

// ---------- 4. no false blocks on ordinary safe paths ----------
{ const S = base(); ok(sessionOffered(S) && startIsMain(S) && exerciseBlock(S, { gate: gate(S) }) === null && !startHeld(S) && syncJointUrgent(S, NOW) === null && !urgentOpen(S).length, 'a running programme with no warning: offered, nothing blocked, nothing recorded');
  const soon = base(); soon.rehab.active.flagAck = flagAck('soon', [{ q: 'x' }], NOW); recordWarning(soon.rehab, 'soon', [{ q: 'x' }], { now: NOW });
  ok(sessionOffered(soon) && exerciseBlock(soon, { gate: gate(soon) }) === null && syncJointUrgent(soon, NOW) === null, 'a "soon" sign is advice only: no stop, no urgent finding');
  const flare = base(); flare.rehab.active.checkins = [{ at: NOW - DAY, during: 9, after: 8, nextMorning: 7 }];
  ok(sessionOffered(flare) && exerciseBlock(flare, { gate: gate(flare) }) === null, 'a flare-up eases the session but does not block a start');
  ok(exerciseBlock(base(), { gate: { reasons: ['rest', 'rehab'], reason: 'rest', text: 'x' } }) === null && exerciseBlock(base(), { gate: { reasons: ['hold', 'pause', 'finished', 'recover'], reason: 'hold', text: 'x' } }) === null, 'a rest day, a hold day or a chosen pause never block rehab here');
  ok(exerciseBlock({}, {}) === null && exerciseBlock({ rehab: {} }) === null, 'no rehab record at all: nothing blocked'); }
{ // an urgent finding from another department closes rehab starts too, with a general line
  const S = base(); setUrgent(S, 'senses', { now: NOW });
  const b = exerciseBlock(S); ok(b?.id === 'urgent' && !/sight|hearing|eye|ear/i.test(b.text) && !BANNED.test(b.text), 'an urgent finding elsewhere blocks a rehab start with a line that names nothing');
  ok(exerciseBlock(base(), { gate: { reasons: ['doctor'], reason: 'doctor', text: 'See a doctor.' } })?.text === 'See a doctor.', 'a doctor hold passed in by the gate blocks, in the gate\'s own words');
  const unk = base('noSuchProgramme'); ok(exerciseBlock(unk)?.id === 'paused' && !sessionOffered(unk), 'an unknown programme fails safe'); }

// ---------- 5. every start path in the app asks the same question (guided, camera, voice, resume, link, stale button) ----------
{ const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const body = name => { const i = app.indexOf(`function ${name}(`); assert.ok(i >= 0, name); return app.slice(i, i + 900); };
  for (const f of ['startGuided', 'startClass', 'startRomTest', 'openSensorRunner', 'openStrength']) ok(/^[^\n]*\n\s*if \(rehabStopGuard\(\)\) return;/.test(body(f)), `${f}() asks the rehab stop before anything else`);
  ok(/^[^\n]*\n\s*if \(holdGuard\(\)\) return;/.test(body('startLive')), 'startLive() (camera, upload, form test, next set) still asks the hold guard first');
  ok(/HARD_STOPS = \[[^\]]*'warning'/.test(app) && /HARD_STOPS = \[[^\]]*'doctor'/.test(app), 'and that guard stops for a warning and a doctor hold');
  for (const f of ['startCond', 'showPlan', 'openScreenRunner']) ok(/if \(showStartHeld\(\)\) return;/.test(body(f)), `${f}() shows the hold instead of questions, tests or a plan`);
  ok(/RSTOP\.exerciseBlock\(S, \{[^\n]*gate: gateNow\(\)/.test(app), 'the guard asks js/rehab-stop.js with today\'s gate');
  ok(/catch \(e\) \{[^}]*nothing was started/.test(body('rehabStopGuard')), 'if the check itself fails, nothing starts');
  // 25 Dec 2026 (Injury & Recovery brief 05 B2, helper "safety"): made stricter, not looser. The urgent stop is still asserted;
  // the line after it used to hand every other sign to showFlagWarning ("I understand, continue"). It now stops too, unless
  // the irAckContinue switch (off by default) is on.
  ok(/if \(REASK_LEVELS\.includes\(level\)\) return showStop\(level, hit\);/.test(app) && /if \(level\) return launchFlag\('irAckContinue'\) \? showFlagWarning\(level, hit, go\) : showStop\(level, hit\);/.test(app), 'an urgent sign at the start stops the flow, and so does every other sign: no "I understand — continue" to tests and a plan');
  ok(/c\.cmd === 'start' && setupOpen\) \(!\$\('#startCam'\)\.hidden \? \$\('#startCam'\) : \$\('#startGuided'\)\)\.click\(\)/.test(app), 'the voice command "start" presses the same guarded buttons');
  ok(parseVoice('start')?.cmd === 'start', 'and "start" is still understood');
  ok(/function resumeWorkout\(\) \{[\s\S]{0,120}if \(holdGuard\(\)\) return;/.test(app) && /data-resume\]'\)\) return openScreenRunner\(\)/.test(app), 'resuming a workout or a movement check goes through a guarded start');
  // 25 Dec 2026 (Injury & Recovery brief 04 B, helper "safety"): the stop, weekly and finish forms moved to
  // js/ir-safety-forms.js. There, every warning path (on Done and at the tap, in all three forms) goes through one helper,
  // stopNow(), which makes the syncJointUrgent call. So the old floor of 8 call sites in js/app.js is now: 6 left in
  // js/app.js, plus the helper making the call, plus at least 6 uses of the helper (2 per form). Nothing was dropped.
  { const forms = fs.readFileSync(new URL('../js/ir-safety-forms.js', import.meta.url), 'utf8');
    ok(/const stopNow = [^\n]*\n\s*pauseForFlag\(p, level, hits, where\); recordWarning\(X\.S\.rehab, level, hits, \{ where \}\); syncJointUrgent\(X\.S, Date\.now\(\)\);/.test(forms) && (forms.match(/\b(stopNow|act|stop)\(/g) || []).length >= 8, 'the moved forms pause, record and sync through one helper, at the tap and on save'); }
  ok((app.match(/syncJointUrgent\(S, /g) || []).length >= 6, 'every place that records or resolves a warning keeps the one gate in step');
  const ui = fs.readFileSync(new URL('../js/rehab-now-ui.js', import.meta.url), 'utf8');
  ok(/if \(!offered\) \{[\s\S]*removeAttribute\('data-train'\)[\s\S]*#rehabSession'\)\?\.remove\(\)/.test(ui) && /\[data-romtest\], \[data-strength\], #goKneeTest, #tfDash/.test(ui), 'the rehab screen removes the rows\' start, the Start card and the test buttons when nothing is offered');
  const prog = fs.readFileSync(new URL('../js/programmes-ui.js', import.meta.url), 'utf8');
  ok((prog.match(/ctx\.held\?\.\(\)/g) || []).length === 2, 'the walking plan and its timer ask too'); }

console.log(`tw-rehab: all ${n} pass`);
