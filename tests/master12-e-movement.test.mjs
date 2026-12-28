/**
 * Master brief 23 Dec 2026, section 12 case E (Movement): independent regression checks.
 * Run from the repository root:
 *   NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai   node tests/master12-e-movement.test.mjs
 *   NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Karachi node tests/master12-e-movement.test.mjs
 *
 * Every check imports the real production module from js/ (no copies of logic). Synthetic sets only: no camera, no
 * person, no device. One line per check: PASS|GAP  <id>  <title>; a gap prints what was observed; exit 1 on any gap.
 *
 * What the Finish-set screen does is written inside js/app.js (function showSummary area), which cannot be imported
 * in Node. Checks marked "static" read the source text of js/app.js and say so; they prove what the code says, not
 * what a phone shows. A browser or device check is still needed for spoken prompts, captions and replay together.
 *
 * A failing check here is left failing on purpose. Do not bend a fixture to make it pass.
 */
import { readFileSync } from 'node:fs';
import { setTally, shownSetScore, formScore, formCoverage, assessedLine, cleanLabel, judgedReps, HIDDEN_FORM_LINE, SetPraise } from '../js/formscore.js';
import { setReview, replayPicks, calibration, betweenSets, nextCue, newCueState } from '../js/set-coach.js';
import { FeedbackCoach } from '../js/feedback.js';
import { EXERCISES, allRules } from '../js/exercises.js';
import { judge } from '../js/progression.js';
import { isPerfect } from '../js/rewards.js';

let gaps = 0, count = 0;
function check(id, title, pass, observed) {
  count++; if (!pass) gaps++;
  console.log((pass ? 'PASS ' : 'GAP  ') + id + '  ' + title);
  if (!pass) console.log('   ' + JSON.stringify(observed));
}
console.log('Master 12 E · movement · ' + Intl.DateTimeFormat().resolvedOptions().timeZone);

const POSITIVE = /great form|clean|good|solid|strong|nice|well done|perfect|full range|nothing to fix|shabash|keep it up/i;
// The rep engine's own counters, as js/app.js hands them to setTally (engine.reps, goodReps, unsureReps, modelUnsureReps).
const engine = (reps, clean, unsure, modelUnsure = 0) => ({ reps, goodReps: clean, unsureReps: unsure, modelUnsureReps: modelUnsure });
// A set as js/app.js saves it (S.sessions row): unsure = reps the camera counted but could not judge.
const saved = (reps, good, unsure, extra = {}) => ({ ex: 'squat', kg: 60, reps, good, unsure: unsure || undefined, at: Date.UTC(2026, 11, 23, 8), ...extra });

// ---------------------------------------------------------------- E01–E06: zero of ten judged
{
  const t = setTally(engine(10, 0, 10));
  check('E01', '0 of 10 judged: the one tally has no score and no clean or faulty reps', t.reps === 10 && t.judged === 0 && t.clean === 0 && t.faulty === 0 && t.notJudged === 10 && t.score === null, t);
  check('E02', '0 of 10 judged: no percentage may be shown for the set, Progress or Finish', shownSetScore(t) === null && formScore([saved(10, 0, 10)]) === null && formCoverage([saved(10, 0, 10)], { minReps: 5 }).adequate === false,
    { shown: shownSetScore(t), progress: formScore([saved(10, 0, 10)]), cover: formCoverage([saved(10, 0, 10)], { minReps: 5 }) });
  const line = assessedLine(t.judged, t.reps), label = cleanLabel(t);
  check('E03', '0 of 10 judged: the words say what was assessed and blame the view, never the technique', line === '0 of 10 reps assessed' && /not judged/.test(label) && /view, not your technique/.test(HIDDEN_FORM_LINE) && !/great|good form|well done/i.test(label + HIDDEN_FORM_LINE), { line, label });
  const none = Array.from({ length: 10 }, () => ({ assessed: false }));
  const rv = setReview({ completed: 10, reps: none });
  check('E04', '0 of 10 judged: rest-timer review gives the counts only, no range note, no replay pick', rv.checked === 0 && rv.note === null && /couldn't check/.test(rv.text) && !/shallower|deeper|full range/i.test(rv.text) && replayPicks(none).length === 0, { rv, picks: replayPicks(none) });
  const j = judge([saved(10, 0, 10, { target: 10 }), saved(10, 0, 10, { target: 10, at: Date.UTC(2026, 11, 23, 8, 5) })], { reps: 10 });
  check('E05', '0 of 10 judged: progression treats form as unknown (not clean, not slipped), and no perfect-set badge', j.clean === null && j.quality !== 'measured' && isPerfect(10, 0) === false, { clean: j.clean, quality: j.quality, cleanOk: j.cleanOk, perfect: isPerfect(10, 0) });
  // Effort: an unjudged set may never raise the next load on its own evidence (js/set-coach.js calibration).
  const cal = calibration({ kg: 60, reps: 10, rir: 4, good: 0, unsure: 10 }, { target: 10, cls: 'big-lower', unit: 'kg', mayRaise: true, capKg: 100 });
  const calCtl = calibration({ kg: 60, reps: 10, rir: 4, good: 10 }, { target: 10, cls: 'big-lower', unit: 'kg', mayRaise: true, capKg: 100 });
  check('E06', '0 of 10 judged: no load increase is offered; control (10 of 10 clean, same answers) may be offered one', cal && cal.offer <= cal.keep && calCtl && calCtl.offer > calCtl.keep, { unjudged: cal, control: calCtl });
  const praise = new SetPraise(() => null);
  const said = [1, 2, 3, 4, 5].map(n => praise.after({ clean: false, judged: false, unsure: true, streak: 0, goodReps: 0 }, 0));
  check('E07', '0 of 10 judged: no streak or milestone praise on reps the camera did not judge clean', said.every(x => x === null), said);
}

// ---------------------------------------------------------------- E08–E10: static reading of the Finish-set code in js/app.js
const APP = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8').split('\n');
const lineOf = needle => { const i = APP.findIndex(l => l.includes(needle)); return i < 0 ? null : { line: i + 1, text: APP[i].trim().slice(0, 260) }; };
{
  const spoken = lineOf("'Great form. Keep it up.'");
  check('E08', 'static: the spoken set summary says "Great form" only when reps were judged (js/app.js)', !!spoken && /judged|shownSet|formHidden|notJudged/.test(spoken.text), spoken || 'line not found');
  const focus = lineOf("'Nothing to fix. Same again next set.'");
  check('E09', 'static: "Nothing to fix. Same again next set." is shown only when reps were judged (js/app.js)', !!focus && /judged|shownSet|formHidden|notJudged/.test(focus.text), focus || 'line not found');
  const range = lineOf('Every rep hit full range');
  check('E10', 'static: "Every rep hit full range" is said only over judged reps (js/app.js)', !!range && /judged|shownSet|formHidden|notJudged/.test(range.text), range || 'line not found');
}

// ---------------------------------------------------------------- E11–E14: 4, 5 and 10 judged
{
  const t4 = setTally(engine(10, 4, 6)), t5 = setTally(engine(10, 5, 5)), t10 = setTally(engine(10, 9, 0));
  check('E11', '4 of 10 judged (all clean): the 100% stays hidden; the screen says "4 of 10 reps assessed"', t4.judged === 4 && t4.score === 100 && shownSetScore(t4) === null && assessedLine(t4.judged, t4.reps) === '4 of 10 reps assessed' && formScore([saved(10, 4, 6)]) === null, { t4, shown: shownSetScore(t4), progress: formScore([saved(10, 4, 6)]) });
  check('E12', '5 of 10 judged: a score may show, always with how many reps it rests on', shownSetScore(t5) === 100 && assessedLine(t5.judged, t5.reps) === '5 of 10 reps assessed' && formScore([saved(10, 5, 5)]) === 100 && /5 not judged/.test(cleanLabel(t5)), { t5, shown: shownSetScore(t5), label: cleanLabel(t5) });
  check('E13', '10 of 10 judged, 9 clean: 90%, one faulty, nothing hidden (control)', t10.judged === 10 && t10.faulty === 1 && shownSetScore(t10) === 90 && cleanLabel(t10) === '9 clean', { t10, shown: shownSetScore(t10) });
  const jf = j => judge([saved(10, j, 10 - j, { target: 10 })], { reps: 10 });
  check('E14', 'progression: 4 judged is unknown form; 5 and 10 judged are a clean share of judged reps', jf(4).clean === null && jf(5).clean === 1 && judge([saved(10, 9, 0, { target: 10 })], { reps: 10 }).clean === 0.9 && [0, 4, 5].every(n => judgedReps(saved(10, n, 10 - n)) === n), { four: jf(4), five: jf(5) });
}

// ---------------------------------------------------------------- E15–E18: the middle two hidden; which rep was assessed
{
  // Ten reps; reps 5 and 6 (index 4, 5) were hidden. The last two judged reps (index 8, 9) are 14 degrees shallower.
  const angles = [90, 91, 90, 92, null, null, 91, 90, 104, 106];
  const reps = angles.map(a => ({ assessed: a != null, minAngle: a ?? undefined }));
  const rv = setReview({ completed: 10, reps });
  check('E15', 'middle two hidden: "10 reps completed. I could check 8." and the shallower note rests on judged reps only', rv.checked === 8 && rv.completed === 10 && /I could check 8\./.test(rv.text) && rv.note === 'Your last two were shallower.', rv);
  const picks = replayPicks(reps);
  check('E16', 'middle two hidden: replay picks keep the original rep number and never offer rep 5 or 6', picks.length > 0 && picks.every(p => reps[p.rep].assessed && p.rep !== 4 && p.rep !== 5) && picks.some(p => p.rep === 9) && picks.some(p => p.rep === 0), picks);
  // Control: with the hidden reps LAST instead, the same angles in the same judged order give the same note but other indexes.
  const tail = [90, 91, 90, 92, 91, 90, 104, 106, null, null].map(a => ({ assessed: a != null, minAngle: a ?? undefined }));
  const lastPick = replayPicks(tail).find(p => p.why === 'last');
  check('E17', 'control: move the hidden reps to the end and the "last" replay pick moves to rep 8 (index 7), not rep 10', lastPick?.rep === 7, replayPicks(tail));
  // What js/app.js feeds the review and the replay: does it keep which rep was assessed?
  const feeds = APP.map((l, i) => ({ line: i + 1, l })).filter(x => /roms\.slice\(0,\s*tl\.judged\)/.test(x.l)).map(x => x.line);
  const romRow = readFileSync(new URL('../js/exercises.js', import.meta.url), 'utf8').split('\n').findIndex(l => /this\.roms\.push\(/.test(l));
  const romText = readFileSync(new URL('../js/exercises.js', import.meta.url), 'utf8').split('\n')[romRow] || '';
  check('E18', 'static: the Finish screen passes each rep\'s own assessed flag to the review and replay (not "the first N")', feeds.length === 0 && /judged|unsure|assessed/.test(romText),
    { 'js/app.js lines using roms.slice(0, tl.judged)': feeds, 'js/exercises.js roms row': { line: romRow + 1, text: romText.trim() } });
}

// ---------------------------------------------------------------- E19–E24: priority-one lean with a 31% slowdown
{
  const lean = allRules(EXERCISES.press).find(r => r.id === 'pr_lean');
  check('E19', 'fixture: the overhead press lean rule is priority one in production', lean?.priority === 1, lean && { id: lean.id, priority: lean.priority });
  const rep = (n, o = {}) => ({ type: 'rep', reps: n, faults: [], live: [], always: [], clean: true, judged: true, unsure: false, vl: 0, tempo: { ecc: 1.5, con: 1 }, ...o });
  // Five steady reps, then rep 6: lean seen at the end of the rep and the lifting phase 31% slower.
  let fb = new FeedbackCoach({ countAloud: true });
  for (let n = 1; n <= 5; n++) fb.onRep(rep(n));
  const out = fb.onRep(rep(6, { faults: [lean], clean: false, vl: 0.31 }));
  check('E20', 'lean (priority one) + 31% slowdown: the correction is spoken, not "Two more strong reps"', out?.id === 'pr_lean' && out.text === lean.cue && !/two more/i.test(out.text), out);
  // Lean already called out live in this rep: the end-of-rep line must not then ask for two more.
  fb = new FeedbackCoach({ countAloud: true });
  for (let n = 1; n <= 5; n++) fb.onRep(rep(n));
  const live = fb.onLive(lean), end = fb.onRep(rep(6, { faults: [lean], live: [lean.id], clean: false, vl: 0.31 }));
  check('E21', 'lean said mid-rep, then the rep ends 31% slower: still no "two more" on that rep', live?.id === 'pr_lean' && !/two more/i.test(end?.text || ''), { live, end });
  // Continuous-fault form: the engine lists watched-all-the-time faults under ev.always.
  fb = new FeedbackCoach({ countAloud: true });
  for (let n = 1; n <= 5; n++) fb.onRep(rep(n));
  const cont = fb.onRep(rep(6, { always: [lean.id], clean: false, vl: 0.31 }));
  check('E22', 'lean recorded as a continuous fault on the rep + 31% slowdown: no "two more"', !/two more/i.test(cont?.text || ''), cont);
  // Stop wins too: at 40% the set-ending line is said even with a fault on the rep.
  fb = new FeedbackCoach({ countAloud: true });
  for (let n = 1; n <= 5; n++) fb.onRep(rep(n));
  const stop = fb.onRep(rep(6, { faults: [lean], clean: false, vl: 0.41 }));
  check('E23', 'lean + 41% slowdown: the stop line ("a great place to end the set") is said, never "two more"', stop?.id === 'vl40' && /end the set/.test(stop.text) && !/two more/i.test(stop.text), stop);
  // Negative control: an eligible lifter, clean rep, 31% slower: the existing encouragement is unchanged.
  fb = new FeedbackCoach({ countAloud: true });
  for (let n = 1; n <= 5; n++) fb.onRep(rep(n));
  const ok = fb.onRep(rep(6, { vl: 0.31 }));
  check('E24', 'control: a clean rep at 31% slower still gets "Two more strong reps" (eligible behaviour kept)', ok?.id === 'vl25' && /Two more strong reps/.test(ok.text), ok);
}

// ---------------------------------------------------------------- E25–E29: missing evidence cannot prove a fault fixed
{
  const lean = allRules(EXERCISES.press).find(r => r.id === 'pr_lean');
  const rep = (n, o = {}) => ({ type: 'rep', reps: n, faults: [], live: [], always: [], clean: true, judged: true, unsure: false, vl: 0, tempo: { ecc: 1.5, con: 1 }, ...o });
  const fb = new FeedbackCoach({ countAloud: true });
  fb.onRep(rep(1));
  const cue = fb.onRep(rep(2, { faults: [lean], clean: false }));
  const hidden = fb.onRep(rep(3, { clean: false, judged: false, unsure: true })); // counted, joints hidden: no fault could be seen
  check('E25', 'after a lean cue, a rep the camera could not judge is not praised as the fix', cue?.id === 'pr_lean' && !(hidden?.id || '').startsWith('yes_') && hidden?.text !== undefined && !new RegExp(lean.yes.replace(/[.]/g, '\\.')).test(hidden.text), { cue, hidden });
  check('E26', 'the correction stays open across the unjudged rep', fb.awaitingFix?.id === 'pr_lean', fb.awaitingFix && { id: fb.awaitingFix.id });
  const fixed = fb.onRep(rep(4));
  check('E27', 'control: the next judged clean rep is praised as the fix, once', fixed?.id === 'yes_pr_lean' && fixed.text.includes(lean.yes) && fb.awaitingFix === null, fixed);
  // Set-coach cue memory: a cue is judged only on the next comparable (assessed) reps; too few of them proves nothing.
  const cues = { kneesIn: ['Push your knees out.', 'Spread the floor with your feet.'] };
  let st = newCueState(), a = nextCue(st, { faults: ['kneesIn', 'kneesIn'] }, cues); st = a.state;
  const b = nextCue(st, { faults: ['kneesIn', 'kneesIn', null] }, cues); // only one comparable rep since the cue
  check('E28', 'set coach: one comparable rep after a cue does not record the cue as having helped', a.cue?.text === 'Push your knees out.' && !b.state.helped.kneesIn && b.state.pending?.fault === 'kneesIn', { cue: a.cue, helped: b.state.helped, pending: b.state.pending });
  // Between sets: camera evidence marked invalid (blocked view) has no influence and is listed as ignored.
  const bs = betweenSets({ target: { kg: 60, reps: 10 }, done: { reps: 7, rir: 1 }, evidence: [{ id: 'cam1', kind: 'camera', valid: false, slowing: true }], item: { id: 'squat' } });
  const why = bs.proposals.flatMap(p => p.why || []).join(' | ');
  check('E29', 'between sets: an invalid camera reading is ignored and never quoted as "your last reps were slower"', bs.used.length === 0 && bs.ignored.some(i => i.id === 'cam1') && !/slower/.test(why), { used: bs.used, ignored: bs.ignored, why });
}

console.log(`master12-e-movement: ${count - gaps} PASS, ${gaps} GAP of ${count}`);
if (gaps) process.exit(1);
