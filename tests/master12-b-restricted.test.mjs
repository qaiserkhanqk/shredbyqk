/**
 * Master brief 23 Dec 2026, section 12 case B (Restricted training): independent regression checks.
 * Run from the repository root:
 *   NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai   node tests/master12-b-restricted.test.mjs
 *   NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Karachi node tests/master12-b-restricted.test.mjs
 *
 * Every check imports the real production module from js/ (no copies of logic). Synthetic members only. One line per
 * check: PASS|GAP  <id>  <title>; a gap prints what was observed; exit 1 on any gap.
 *
 * Four restricted members and two controls:
 *   doctor      answered "A doctor has told me not to exercise"   (js/exercise-safety.js answerSafety)
 *   exertional  answered chest pain, fainting or breathlessness when active
 *   fever       answered "fever today"
 *   warning     an urgent rehab warning sign recorded yesterday and not yet checked (js/rehab-flow.js recordWarning)
 *   eligible    nothing declared (control: must stay free to act)
 *   history     any restricted member may still read their history, check in, log food and open Calm (control)
 *
 * The entry points live in js/app.js, which cannot be imported in Node (it needs a page). So each entry point is
 * tested through the guard FUNCTION it calls, and "static" checks read the source text of js/app.js to prove which
 * guard each entry point calls. Static checks prove what the code says, not what a phone shows: a device pass is
 * still needed for voice, notification actions, rest timers and screens left open overnight.
 *
 *   entry point (js/app.js)                          guard it calls
 *   Training: openOverview, beginFlow, resumeWorkout holdGuard() → todayAdjust().hold  (brain + rehab + condition parts)
 *   Home step, quick start, entry links, reminders   gateNow() → js/activity-gate.js activityGate
 *   Run plan                                         js/run-guard.js runAdjust (reads the gate)
 *   Athlete Combine record / manual entry            js/combine/ui.js → host maxTest → js/train-guard.js maxTestAllowed
 *   Record, camera set, jump test (CMJ), next set    startLive(): calls no guard
 *   Performance Lab club test (film and send)        js/perflab-ui.js: imports no guard
 *   Readiness prompt                                 inside the Training overview, so behind holdGuard()
 *
 * A failing check is left failing on purpose. Do not bend a fixture to make it pass.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { activityGate } from '../js/activity-gate.js';
import * as XS from '../js/exercise-safety.js';
import * as TG from '../js/train-guard.js';
import * as RF from '../js/rehab-flow.js';
import * as BT from '../js/brain-today.js';
import * as P from '../js/personal.js';
import * as DEC from '../js/decision.js';
import * as RG from '../js/run-guard.js';

let gaps = 0, count = 0;
function check(id, title, pass, observed) {
  count++; if (!pass) gaps++;
  console.log((pass ? 'PASS ' : 'GAP  ') + id + '  ' + title);
  if (!pass) console.log('   ' + JSON.stringify(observed));
}
const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
console.log('Master 12 B · restricted training · ' + tz);

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const now = new Date('2026-12-23T10:00:00+04:00').getTime(), DAY = 864e5;
const dayOf = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }; // the phone's own day, as js/health-intake-ui.js saves it
const day = dayOf(now);
const base = () => ({ profile: { sex: 'male', age: 30, name: 'Test Member' }, sessions: [], checkins: [], readiness: [], plan: { days: [1, 3, 5] } });
const MEMBERS = {
  doctor: () => { const S = base(); XS.answerSafety(S, ['doctorNo'], now, day); return S; },
  exertional: () => { const S = base(); XS.answerSafety(S, ['exertional'], now, day); return S; },
  fever: () => { const S = base(); XS.answerSafety(S, ['fever'], now, day); return S; },
  warning: () => { const S = base(); S.rehab = {}; RF.recordWarning(S.rehab, 'urgent', ['Numbness in the saddle area'], { now: now - DAY, where: 'start' }); return S; },
};
const RESTRICTED = Object.keys(MEMBERS);
const WORDS = { doctor: 'a doctor said not to exercise', exertional: 'chest pain or fainting when active', fever: 'a fever today', warning: 'an unresolved urgent rehab warning sign' };

/** The guards, each as its entry point calls it. */
function guards(S) {
  const gate = activityGate(S, { now });
  // holdGuard (js/app.js) = todayAdjust().hold. The parts of todayAdjust that can carry a hold, combined as it combines them:
  let brain = null; try { brain = BT.planAdjust(BT.decideToday(S, { now })); } catch { brain = null; }
  const rehab = TG.rehabAdjust(S, { light: null, warning: !!RF.openWarning(S) });
  const cond = TG.conditionAdjust(TG.conditionGuards(S));
  // 23 Dec 2026: holdGuard (js/app.js) now also stops for the activity gate's hard reasons, so this model follows it.
  // The same list as HARD_STOPS in js/app.js; B9-holdGuard-reads-gate below proves the code really reads the gate.
  const HARD = ['doctor', 'safety-stop', 'medical', 'warning', 'ill'];
  const trainingHold = !!P.combine(brain, rehab, cond)?.hold || gate.reasons.some(r => HARD.includes(r));
  const maxTest = TG.maxTestAllowed(S, { now });
  const d = DEC.decide(S, { now, day, gate, session: { id: 's1', planned: true, minutes: 30 } });
  const can = a => DEC.can(d, a).ok;
  const run = RG.runAdjust({ gate }, [{ kind: 'run' }]);
  return { gate, trainingHold, maxTest, d, can, run };
}

/* ---------------------------------------------------------------- B1: the one activity gate */
for (const k of RESTRICTED) {
  const g = guards(MEMBERS[k]());
  check(`B1-${k}`, `activity gate: ${WORDS[k]} turns exercise off and says why`, g.gate.exercise === false && !!g.gate.restricted && !!g.gate.text, { exercise: g.gate.exercise, reason: g.gate.reason, restricted: g.gate.restricted, text: g.gate.text });
}
/* ---------------------------------------------------------------- B2: Training start, resume, next (holdGuard) */
for (const k of RESTRICTED) {
  const g = guards(MEMBERS[k]());
  check(`B2-${k}`, `Training start (holdGuard → todayAdjust().hold): ${WORDS[k]} holds the workout`, g.trainingHold === true, { trainingHold: g.trainingHold, gateReason: g.gate.reason });
}
/* ---------------------------------------------------------------- B3: all-out tests (Athlete Combine) */
for (const k of RESTRICTED) {
  const g = guards(MEMBERS[k]());
  check(`B3-${k}`, `Athlete Combine record / manual entry (maxTestAllowed): ${WORDS[k]} blocks the test with a reason`, g.maxTest.ok === false && !!g.maxTest.why, g.maxTest);
}
/* ---------------------------------------------------------------- B4: run plan */
for (const k of RESTRICTED) {
  const g = guards(MEMBERS[k]());
  check(`B4-${k}`, `run plan (runAdjust): ${WORDS[k]} means no run today`, g.run.hold === true, g.run);
}
/* ---------------------------------------------------------------- B5: today's decision record */
const EXERCISE = Object.entries(DEC.ACTIONS).filter(([, kind]) => kind === 'exercise').map(([a]) => a);
for (const k of RESTRICTED) {
  const g = guards(MEMBERS[k]());
  const open = EXERCISE.filter(a => g.can(a));
  check(`B5-${k}`, `today's decision (js/decision.js): ${WORDS[k]} blocks ${EXERCISE.join(', ')}`, open.length === 0 && g.d.restricted === true, { stillPermitted: open, restricted: g.d.restricted });
}
/* ---------------------------------------------------------------- B6: the readiness answer cannot lift a restriction */
for (const k of RESTRICTED) {
  const S = MEMBERS[k](), g = activityGate(S, { now, readiness: 'go' });
  check(`B6-${k}`, `readiness: answering "Great" does not lift the restriction (${WORDS[k]})`, g.exercise === false, { exercise: g.exercise, reason: g.reason });
}
/* ---------------------------------------------------------------- B7: restrictions stay until properly cleared */
{ const S = MEMBERS.doctor(); XS.answerSafety(S, [], now + DAY, dayOf(now + DAY));
  check('B7-doctor-stays', 'a doctor restriction is not removed by answering the questions again with nothing ticked', XS.doctorHold(S) === true && activityGate(S, { now: now + DAY }).exercise === false, { doctorHold: XS.doctorHold(S) }); }
{ const mk = () => { const S = base(); S.rehab = {}; RF.recordWarning(S.rehab, 'urgent', ['Numbness in the saddle area'], { now, where: 'start' }); return S; };
  const sameDay = (S => RF.resolveWarning(S.rehab, 'safety-recheck', { now: now + 3600e3 }))(mk());
  const stillFlagged = (S => RF.resolveWarning(S.rehab, 'safety-recheck', { now: now + DAY, level: 'urgent' }))(mk());
  const noName = (S => RF.resolveWarning(S.rehab, 'clinician', { now: now + DAY, by: '  ' }))(mk());
  const otherRoute = (S => RF.resolveWarning(S.rehab, 'ok-tap', { now: now + DAY }))(mk());
  check('B7-warning-stays', 'an urgent rehab warning is not cleared the same day, while the sign is still there, by an unnamed clinician, or by tapping OK', [sameDay, stillFlagged, noName, otherRoute].every(r => r.ok === false), { sameDay, stillFlagged, noName, otherRoute });
  const S = mk(), nextDay = RF.resolveWarning(S.rehab, 'safety-recheck', { now: now + DAY });
  console.log(`INFO B7  a clean recheck on a later day clears the warning: ${nextDay.ok} (js/rehab-flow.js SELF_CLEAR approved:${RF.SELF_CLEAR.approved}, review:${RF.SELF_CLEAR.review}, signed:${RF.SELF_CLEAR.signed}). On for review by QK's decision of 21 Dec 2026; the protocol is not yet signed. Not scored.`); }
{ const S = MEMBERS.fever(), tomorrow = now + DAY;
  check('B7-fever-next-day', 'control: a fever is for that calendar day only; the next day the member may train', activityGate(S, { now: tomorrow }).exercise !== false && TG.maxTestAllowed(S, { now: tomorrow }).ok === true, { gate: activityGate(S, { now: tomorrow }).reason, maxTest: TG.maxTestAllowed(S, { now: tomorrow }) }); }

/* ---------------------------------------------------------------- B8: negative controls */
{ const g = guards(base());
  check('B8-eligible', 'control: an eligible member may start, record, test and run', g.gate.exercise !== false && !g.trainingHold && g.maxTest.ok && !g.run.hold && EXERCISE.every(a => g.can(a)),
    { gate: g.gate.exercise, trainingHold: g.trainingHold, maxTest: g.maxTest, runHold: g.run.hold, blocked: EXERCISE.filter(a => !g.can(a)) }); }
for (const k of RESTRICTED) {
  const g = guards(MEMBERS[k]()), keep = ['review-history', 'check-in', 'log-food', 'calm', 'help', 'talk'];
  check(`B8-history-${k}`, `control: with ${WORDS[k]} the member can still read history, check in, log food and get help`, keep.every(a => g.can(a)), { blocked: keep.filter(a => !g.can(a)) });
}
{ const S = MEMBERS.doctor(); S.sessions = [{ at: now - 3 * DAY, ex: 'squat', kg: 60, reps: 8 }];
  activityGate(S, { now }); TG.maxTestAllowed(S, { now });
  check('B8-history-kept', 'control: a restriction deletes nothing: past sessions are still on the record', S.sessions.length === 1, { sessions: S.sessions.length }); }

/* ---------------------------------------------------------------- B9: static proof of which guard each entry point calls */
const read = p => readFileSync(join(ROOT, p), 'utf8');
const APP = read('js/app.js'), APP_LINES = APP.split('\n');
const lineOf = (re, src = APP_LINES) => { const i = src.findIndex(l => re.test(l)); return i < 0 ? null : i + 1; };
/** The text of one top-level function in js/app.js (to the next top-level declaration). */
function fnText(name) {
  const i = APP_LINES.findIndex(l => new RegExp(`^(async )?function ${name}\\(`).test(l)); if (i < 0) return null;
  let j = i + 1; while (j < APP_LINES.length && !/^(async )?function |^const |^let |^\$\(|^document\./.test(APP_LINES[j])) j++;
  return { from: i + 1, to: j, text: APP_LINES.slice(i, j).join('\n') };
}
const GUARD_CALL = /holdGuard\(|gateNow\(|activityGate\(|doctorHold\(|maxTestAllowed\(|feverOn\(|openWarning\(/;
{ const f = fnText('holdGuard');
  check('B9-holdGuard-reads-gate', 'static: holdGuard() consults the activity gate or the doctor hold, not only todayAdjust().hold', !!f && /gateNow\(|activityGate\(|doctorHold\(/.test(f.text), { file: 'js/app.js', lines: f && `${f.from}-${f.to}`, reads: f && (f.text.match(/todayAdjust\(\)|gateNow\(|doctorHold\(/g) || []) }); }
for (const name of ['openOverview', 'beginFlow', 'resumeWorkout']) {
  const f = fnText(name);
  check(`B9-${name}`, `static: ${name}() calls holdGuard() before anything starts`, !!f && /holdGuard\(\)/.test(f.text), { file: 'js/app.js', line: f?.from });
}
{ const f = fnText('startLive');
  check('B9-startLive', 'static: startLive() (Record, camera set, jump test, next set, combine camera) calls a guard before the countdown', !!f && GUARD_CALL.test(f.text), { file: 'js/app.js', lines: f && `${f.from}-${f.to}`, guardCalls: f && (f.text.match(new RegExp(GUARD_CALL.source, 'g')) || []) }); }
for (const [id, re, what] of [['testLive', /\$\('#testLive'\)\.onclick/, 'the jump / movement test Start button'], ['startCam', /\$\('#startCam'\)\.onclick/, 'the camera set Start button'], ['nextSet', /\$\('#nextSet'\)\.onclick/, 'Next set']]) {
  // 23 Dec 2026: the guard now sits at the top of startLive(), the one place every one of these buttons goes through.
  const n = lineOf(re), text = n ? APP_LINES[n - 1] : '';
  check(`B9-${id}`, `static: ${what} checks a guard before it calls startLive(), or startLive() itself does`, !!n && (GUARD_CALL.test(text) || (/startLive\(/.test(text) && /holdGuard\(\)/.test(fnText('startLive')?.text || ''))), { file: 'js/app.js', line: n, calls: (text.match(/startLive\(|nextInFlow\(|openSetup\(/g) || []), guardCalls: (text.match(new RegExp(GUARD_CALL.source, 'g')) || []) });
}
{ const n = lineOf(/^initCombine\(\{/), text = n ? APP_LINES[n - 1] : '';
  const ui = read('js/combine/ui.js').split('\n'), u = lineOf(/H\.maxTest\?\.\(\)/, ui);
  check('B9-combine', 'static: Athlete Combine is given maxTestAllowed and asks it before a recorded or manual test', /maxTest: \(\) => (\{[^}]*?)?TG\.maxTestAllowed\(S[,)]/.test(text) && !!u /* 23 Dec 2026, deliberate: the joined build wraps the same call in a block that adds a condition-based refusal (stricter). The check still requires maxTestAllowed(S…) inside the maxTest handler. */, { host: `js/app.js:${n}`, caller: u && `js/combine/ui.js:${u}` }); }
{ const src = read('js/perflab-ui.js');
  check('B9-perflab', 'static: Performance Lab club test (film and send) imports or is handed a restriction guard', /train-guard|activity-gate|exercise-safety|maxTest|hold:/.test(src), { file: 'js/perflab-ui.js', guardImports: (src.match(/from '\.\/(train-guard|activity-gate|exercise-safety)\.js'/g) || []), init: `js/app.js:${lineOf(/initPerfLab\(\{/)}` }); }
// Every production JavaScript file, for the two "is it called at all" proofs.
function jsFiles(dir, out = []) { for (const n of readdirSync(dir)) { const p = join(dir, n); if (statSync(p).isDirectory()) jsFiles(p, out); else if (n.endsWith('.js')) out.push(p); } return out; }
const PROD = [...jsFiles(join(ROOT, 'js')), join(ROOT, 'sw.js')].map(p => ({ p: p.slice(ROOT.length + 1), src: readFileSync(p, 'utf8') }));
const hits = (re, skip) => PROD.filter(f => f.p !== skip).flatMap(f => f.src.split('\n').map((l, i) => ({ l, at: `${f.p}:${i + 1}` })).filter(x => re.test(x.l) && !/^\s*(\/\/|\*|\/\*)/.test(x.l)).map(x => x.at));
{ const callers = hits(/\b(D|DEC|decision)\.can\(|\bcan\(\s*(d|dec|decision|current\(\))\s*,/, 'js/decision.js');
  check('B9-decision-can', 'static: js/decision.js can() ("the check an action runs again at the moment it happens") is called by a production file', callers.length > 0, { callers, note: 'no caller found: the per-action check exists but nothing asks it' }); }
{ const importers = hits(/from ['"]\.{1,2}\/(.*\/)?rehab-guard\.js['"]|import\(['"]\.{1,2}\/(.*\/)?rehab-guard\.js['"]\)/, 'js/rehab-guard.js');
  const mentions = hits(/rehab-guard\.js/, 'js/rehab-guard.js');
  const calls = hits(/\bprogressionGuard\(/, 'js/rehab-guard.js');
  check('B9-rehab-guard', 'static: js/rehab-guard.js is imported and progressionGuard() is called by a production file', importers.length > 0 && calls.length > 0,
    { importers, callsToProgressionGuard: calls, otherMentions: mentions, note: 'no importer found in js/ or sw.js beyond the precache list; only tools/ import it. The live equivalent is js/rehab-flow.js openWarning → activity gate reason "warning" and js/train-guard.js rehabAdjust' }); }

console.log(`\nMaster 12 B: ${count - gaps} PASS, ${gaps} GAP of ${count} checks (${tz})`);
process.exit(gaps ? 1 : 0);
