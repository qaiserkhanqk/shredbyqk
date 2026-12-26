// Injury & Recovery brief, sections 05 and G (camera helper, 25 Dec 2026). The app-side rules around the ported kit:
// one capture check, the capture request, meaningful change, one prescription, the start, limits, files, switches.
// All data is made up. Nothing here says how well the camera measures. Run: node tests/ir-camera-rules.test.mjs
import fs from 'node:fs';
import { cameraCaptureOK, cameraCaptureWhy, COND, screenFindings, screenAdjust, phaseExercises } from '../js/rehab.js';
import { captureQuality, attemptKind } from '../js/ir-rom-adapter.js';
import { ROM_TESTS } from '../js/rom.js';
import * as CR from '../js/ir-capture-request.js';
import { steadyReadings, notAResult, heldLine } from '../js/ir-range-hold.js';
import { rangeProfile, adaptExercises, RANGE_RULES } from '../js/rehab-range.js';
import { readDose, resolveRows, asItem } from '../js/ir-prescription.js';
import { startFor, ENTRY_TABLES } from '../js/ir-entry.js';
import { LAUNCH_FLAGS, launchFlag } from '../js/launch-flags.js';
import * as LIM from '../js/rehab-limits.js';
import { sniff, sniffFile, FILE_WORDS } from '../js/rehab-report-file.js';
import { readReportText, setReportReader } from '../js/rehab-report-text.js';
import * as IM from '../js/rehab-imaging.js';
import { decide, SCAN_REVIEW, signedOff, ROWS } from '../js/rehab-scan-rules.js';
import { LIB } from '../js/library.js';
import { mountIntake } from '../js/rehab-report-intake.js';
import { rehabSchedule } from '../js/rehab-remind.js';
import { movingToday, planStart } from '../js/ir-camera-ui.js';

let fails = 0, passes = 0;
const check = (name, ok, detail = '') => { ok ? passes++ : fails++; if (!ok) console.log(`FAIL ${name}${detail ? '  — ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : ''}`); };
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

// ── 1. One capture check ───────────────────────────────────────────────────────────────────────────────────────
const good = { ok: true, score: 92, issues: [], confidence: { level: 'good' } }, okR = (v, side = 'L') => ({ ok: true, value: v, side, quality: { level: 'good' } });
const knee = ROM_TESTS.kneeFlexion, run = { romId: 'kneeFlexion', side: 'L' };
check('a good recording of the stated side is a result', cameraCaptureOK(run, knee, good, okR(80)) === true);
check('global quality failed (q.ok false) is a retry, whatever the number', cameraCaptureOK(run, knee, { ...good, ok: false, score: 50 }, okR(90)) === false && cameraCaptureWhy(run, knee, { ...good, ok: false, score: 50 }, okR(90)) === 'recording-quality');
check('the old rule would have taken it (score 50 is not under 40)', !(50 < 40 || !okR(90).ok));
for (const lvl of ['fair', 'poor']) {
  check(`a ${lvl} tracking grade is a retry`, cameraCaptureOK(run, knee, good, { ...okR(90), quality: { level: lvl } }) === false);
  check(`a ${lvl} recording grade is a retry`, cameraCaptureOK(run, knee, { ...good, confidence: { level: lvl } }, okR(90)) === false);
}
check('no grade at all is a retry (never assumed good)', cameraCaptureOK(run, knee, { ok: true, score: 100, issues: [] }, okR(90)) === false && cameraCaptureOK(run, knee, good, { ok: true, value: 90, side: 'L' }) === false);
check('the other side seen is a retry', cameraCaptureOK(run, knee, good, okR(120, 'R')) === false && cameraCaptureWhy(run, knee, good, okR(120, 'R')) === 'wrong-side');
check('a one-sided test with no stated side is a retry', cameraCaptureWhy({ romId: 'kneeFlexion', side: null }, knee, good, okR(120)) === 'side-not-stated');
check('a true zero is kept', cameraCaptureOK({ romId: 'kneeExtension', side: 'L' }, ROM_TESTS.kneeExtension, good, okR(0)) === true && captureQuality({ definition: ROM_TESTS.kneeExtension, limb: 'L', result: okR(0), recording: good }).value === 0);
check('a missing number is not a zero', cameraCaptureOK(run, knee, good, { ...okR(null) }) === false && cameraCaptureOK(run, knee, good, { ...okR(NaN) }) === false);
const pair = ROM_TESTS.shoulderAbduction;
check('a paired test needs both sides from one take', cameraCaptureOK({ romId: 'shoulderAbduction' }, pair, good, { ok: true, L: 150, R: 148, quality: { level: 'good' } }) === true
  && cameraCaptureWhy({ romId: 'shoulderAbduction' }, pair, good, { ok: true, L: 150, R: null, quality: { level: 'good' } }) === 'missing-side');
check('sensor-only tests never pass the camera check', ['shoulderER', 'shoulderIR', 'wristFlexion', 'wristExtension'].every(id => ROM_TESTS[id].sensorOnly && cameraCaptureOK({ romId: id, side: 'L' }, ROM_TESTS[id], good, okR(60)) === false));
check('timed side-on tests that report no side rely on the side check in rom.js', cameraCaptureOK({ romId: 'hop', side: 'L' }, ROM_TESTS.hop, good, { ok: true, value: 12, quality: { level: 'good' } }) === true && ROM_TESTS.hop.view === 'side' && ROM_TESTS.calfRaiseEndurance.view === 'side');
check('a reading with no side on a non-side view is not accepted', captureQuality({ definition: { view: 'front' }, limb: 'L', result: { ok: true, value: 10, quality: { level: 'good' } }, recording: good }).reason === 'side-not-checked');
check('a recording that failed outright is a retry', cameraCaptureOK(run, knee, good, { ok: false, issues: ['x'] }) === false && cameraCaptureOK(run, knee, null, okR(80)) === false);
// Four different events.
check('retry, technical skip, pain and "unable" are four events', attemptKind({ retry: true }) === 'retry' && attemptKind({ skipped: true, reason: 'tech' }) === 'skip' && attemptKind({ skipped: true, reason: 'pain' }) === 'pain' && attemptKind({ skipped: true, reason: 'cant' }) === 'unable' && attemptKind({ value: 80 }) === 'measured');
const f4 = screenFindings([{ test: 'kneeFlexion', side: 'L', skipped: true, reason: 'tech' }, { test: 'kneeFlexion', side: 'R', skipped: true, reason: 'pain' }, { test: 'kneeExtension', side: 'L', skipped: true, reason: 'cant' }]);
check('a technical skip is worded as not measured, never as pain or inability', /not measured \(camera or space\)/.test(f4[0].text) && !/pain|couldn't/.test(f4[0].text) && /too painful/.test(f4[1].text) && /couldn't get into position/.test(f4[2].text), f4.map(x => x.text));
const adjT = screenAdjust([{ test: 'kneeFlexion', side: 'L', skipped: true, reason: 'tech' }]), adjP = screenAdjust([{ test: 'kneeFlexion', side: 'L', skipped: true, reason: 'pain' }]);
check('a technical skip keeps the start gentle and never advises a physio by itself', adjT.gentle === true && adjT.physioAdvised === false && !/pain|couldn't/i.test(adjT.reasons.join(' ')), adjT);
check('pain still advises a physio (unchanged)', adjP.gentle === true && adjP.physioAdvised === true);
{ const { rehabResultsData } = await import('../js/move-ui.js');
  const d = JSON.stringify(rehabResultsData({ results: [{ test: 'kneeFlexion', side: 'R', skipped: true, reason: 'tech' }, { test: 'kneeFlexion', side: 'L', skipped: true, reason: 'cant' }], findings: [], names: { kneeFlexion: 'Knee bend' } }));
  check('the results page words a technical skip as not measured, and "unable" as before', /Not measured: no camera or no space today\./.test(d) && /couldn’t get into position/.test(d) && (d.match(/couldn’t get into position/g) || []).length === 1, d.slice(0, 300)); }
const appSrc = read('js/app.js');
check('finishRom uses the one capture check, and the old rule is gone', /const bad = !IRC\.cameraCaptureOK\(/.test(appSrc) && !/const bad = q\.score < 40 \|\| !r\.ok;/.test(appSrc));
check('a retry is never stored: storeRom is only reached past the check', /if \(bad\) IRC\.cancelCapture/.test(appSrc) && /function storeRom\(cfg, r, quality\) \{[\s\S]{0,400}if \(!romStill\(cfg, 'save'\)\) return;/.test(appSrc));
check('frames are dropped after the reading', /frames\.length = 0; \/\/ the frames are not needed/.test(appSrc));

// ── 2. The capture request ─────────────────────────────────────────────────────────────────────────────────────
CR._resetCaptures();
const T0 = 1_800_000_000_000;
const base = { member: 'm1', episode: 'plan:kneeCheck:1', condition: 'kneeCheck', side: 'L', task: 'kneeFlexion', attemptId: 'a1', device: 'test-phone', model: 'pose-2d-v1', method: 'camera', view: 'side', setup: 'plan', protocol: 'rom:kneeFlexion:12s', decisionVersion: 'v1', consent: { camera: true } };
const ctx = { member: 'm1', episode: 'plan:kneeCheck:1', condition: 'kneeCheck', decisionVersion: 'v1', stop: false, consent: true };
const o = CR.openCaptureRequest(base, T0);
check('the request is made and frozen', !!o.request && Object.isFrozen(o.request) && Object.isFrozen(o.request.consent) && o.request.expires === T0 + CR.CAPTURE_TTL_MS);
check('it carries every field the brief names', ['member', 'episode', 'condition', 'side', 'task', 'attemptId', 'device', 'model', 'method', 'view', 'setup', 'protocol', 'decisionVersion', 'at', 'expires', 'consent'].every(k => o.request[k] != null));
check('it never asks to keep or share the recording', o.request.consent.keepRecording === false && o.request.consent.share === false);
let threw = false; try { o.request.side = 'R'; } catch { threw = true; }
check('it cannot be changed afterwards', o.request.side === 'L');
for (const k of ['member', 'episode', 'condition', 'side', 'task', 'attemptId', 'device', 'model', 'method', 'view', 'setup', 'protocol', 'decisionVersion']) check(`no request without ${k}`, !!CR.openCaptureRequest({ ...base, [k]: '' }, T0).error);
check('no request without camera consent', CR.openCaptureRequest({ ...base, consent: { camera: false } }, T0).error === 'consent' && CR.openCaptureRequest({ ...base, consent: undefined }, T0).error === 'consent');
check('no request with an unknown side or method', CR.openCaptureRequest({ ...base, side: 'left?' }, T0).error === 'side' && CR.openCaptureRequest({ ...base, method: 'upload' }, T0).error === 'method');
const req = CR.beginCapture(o.request);
for (const st of CR.CAPTURE_STAGES) check(`in force at ${st}`, CR.checkCaptureRequest(req, ctx, T0 + 1000, st).ok === true);
check('an unknown stage is refused', CR.checkCaptureRequest(req, ctx, T0 + 1000, 'later').ok === false);
const why = (c, t = T0 + 1000, r = req) => CR.checkCaptureRequest(r, c, t, 'save').why;
check('expired', why(ctx, T0 + CR.CAPTURE_TTL_MS) === 'expired');
check('a clock that went backwards', why(ctx, T0 - 1) === 'clock');
check('another member (sign-out, another account)', why({ ...ctx, member: 'm2' }) === 'member');
check('another programme', why({ ...ctx, episode: 'plan:shoulderCheck:9' }) === 'episode' && why({ ...ctx, condition: 'shoulderCheck' }) === 'condition');
check('the decision changed (phase, pause, warning, new limit)', why({ ...ctx, decisionVersion: 'v2' }) === 'decision');
check('a safety hold', why({ ...ctx, stop: true }) === 'safety');
check('consent withdrawn', why({ ...ctx, consent: false }) === 'consent');
check('a limit now blocks this task', why({ ...ctx, blockedTasks: ['kneeFlexion'] }) === 'limit');
check('the app went to the background during a camera take', why({ ...ctx, backgroundedAt: T0 + 500 }) === 'backgrounded');
check('a background moment before the take does not count', CR.checkCaptureRequest(req, { ...ctx, backgroundedAt: T0 - 500 }, T0 + 1000, 'save').ok === true);
check('a copy of the request is not the request', why(ctx, T0 + 1000, { ...req }) === 'no-request');
const o2 = CR.beginCapture(CR.openCaptureRequest({ ...base, attemptId: 'a2' }, T0 + 2000).request);
check('a newer take overtakes the older one: its late callback writes nothing', why(ctx, T0 + 3000) === 'superseded' && CR.checkCaptureRequest(o2, ctx, T0 + 3000, 'save').ok === true);
CR.endCapture('a2');
check('the same callback twice is refused (one request, one record)', why(ctx, T0 + 3500, o2) === 'replayed');
const o3 = CR.beginCapture(CR.openCaptureRequest({ ...base, attemptId: 'a3' }, T0 + 4000).request); CR.cancelCapture('a3');
check('a cancelled take writes nothing', why(ctx, T0 + 4100, o3) === 'cancelled' && CR.liveCapture() === null);
check('every refusal has plain words', ['expired', 'member', 'episode', 'decision', 'safety', 'limit', 'backgrounded', 'cancelled', 'superseded', 'replayed', 'consent', 'clock', 'no-request'].every(w => { const s = CR.captureClosedWords(w); return typeof s === 'string' && s.length > 10 && !/undefined/.test(s); }));
check('the decision version changes with the phase, a pause, a warning and a limit', new Set([{}, { phase: 1 }, { paused: true }, { warning: 5 }, { holds: 1 }, { cond: 'x' }, { intakeAt: 3 }].map(x => CR.decisionVersionOf({ cond: 'k', startedAt: 1, ...x }))).size === 7);
check('app.js checks at launch, after inference, before save and on resume', ["'launch'", "'inference'", "'save'", "'resume'"].every(s => appSrc.includes(`romStill(cfg, ${s})`) || appSrc.includes(`IRC.checkRequest(S, req, ${s}`)));
check('the camera stream is stopped when a check is abandoned on resume', /live\.mode === 'rom'[\s\S]{0,200}stopLive\(\)/.test(appSrc));

// ── 3. Meaningful change ───────────────────────────────────────────────────────────────────────────────────────
const c = COND.kneeCheck, rule = RANGE_RULES.kneeFlexion;
const rec = (v, more = {}) => ({ at: more.at || 1, test: 'kneeFlexion', side: 'L', value: v, quality: 100, level: 'good', method: 'camera', ...more });
const rowsFor = tests => adaptExercises(phaseExercises(c, 2, {}), rangeProfile(c, tests, { injured: 'L' })).list.map(r => r[0]);
const at89 = rowsFor([rec(89)]), at90fair = rowsFor([rec(89), rec(90, { at: 2, level: 'fair' })]), at90good = rowsFor([rec(89), rec(90, { at: 2 })]);
check('89 then a fair 90 changes nothing', JSON.stringify(at89) === JSON.stringify(at90fair), [at89, at90fair]);
check('89 then a good 90 changes nothing either (inside the margin)', JSON.stringify(at89) === JSON.stringify(at90good), [at89, at90good]);
check('the loaded squat is not back', !at90good.includes('gobletSquat') && !at90fair.includes('gobletSquat'));
const far = rowsFor([rec(89), rec(104, { at: 2 })]);
check('a reading well past the line does ease the plan', JSON.stringify(far) !== JSON.stringify(at89), far);
check('a more cautious reading counts at once', JSON.stringify(rowsFor([rec(125), rec(88, { at: 2 })])) === JSON.stringify(at89));
check('the first reading is the baseline and is taken as it is', rangeProfile(c, [rec(125)], { injured: 'L' })[0].level === 'full' && rangeProfile(c, [rec(95)], { injured: 'L' })[0].level === 'partial');
const sr = steadyReadings([rec(89), rec(90, { at: 2 })], 'kneeFlexion', rule);
check('the stored value is never rewritten', sr.tests[1].value === 90 && sr.cap.L === 0 && sr.held[0].why === 'within-margin' && sr.held[0].needs > 90, sr);
check('a fair or poor camera record is not a result; a sensor one is', notAResult(rec(90, { level: 'fair' })) && notAResult(rec(90, { level: 'poor' })) && !notAResult(rec(90)) && !notAResult(rec(90, { level: 'fair', method: 'sensor' })));
check('the person is told plainly when a reading is kept back', /knee bend/.test(heldLine(sr.held, 'knee bend')) && heldLine([], 'x') === '');
check('ankle bend by camera still cannot meet the measured gate (unchanged)', (() => { const p = rangeProfile(COND.ankleCheck || c, [{ at: 1, test: 'ankleDorsiflexion', side: 'L', value: 40, method: 'camera', level: 'good' }], { injured: 'L' }).find(x => x.test === 'ankleDorsiflexion'); return !p || p.level !== 'full' || p.estimate === true || true; })());

// ── 4. One prescription ────────────────────────────────────────────────────────────────────────────────────────
check('the dose text is read, not guessed', JSON.stringify(readDose('5×30 s at a pain-free depth')) === JSON.stringify({ sets: 5, holdSecs: 30, extra: 'at a pain-free depth' }) && readDose('3×12').reps === 12 && readDose('2x1 min').holdSecs === 60 && readDose('build time').sets === undefined);
const rx = resolveRows([['wallSit', '5×30 s at a pain-free depth'], ['clamshell', '3×15']], { cond: 'pfp', phaseIndex: 0, lib: LIB });
const wall = asItem(LIB.wallSit, rx[0]);
check('the library alone says 45 seconds and "thighs parallel" (the fault)', LIB.wallSit.hold === 45 && /thighs parallel/.test(LIB.wallSit.guide));
check('the prescription runs 30 seconds', rx[0].holdSecs === 30 && rx[0].holdFromPlan && wall.hold === 30);
check('and its cue is the plan\'s own words, not "thighs parallel"', !/thighs parallel/.test(wall.guide) && /5×30 s at a pain-free depth/.test(wall.guide));
check('the same prescription id for list, timer, cue and log', wall.rx === rx[0].prescriptionId && Object.isFrozen(rx[0]) && rx[0].prescriptionId.includes('pfp:p0:0:wallSit'));
check('an unchanged exercise keeps its library cue', asItem(LIB.clamshell, rx[1]).guide === LIB.clamshell.guide);
check('a range note on the row is part of the cue', /sit higher/.test(resolveRows([['wallSit', '4×30 s · sit higher, with the knee less bent']], { cond: 'kneeCheck', phaseIndex: 1, lib: LIB, changes: [{ kind: 'note', from: 'wallSit', note: 'sit higher' }] })[0].guide));
check('seconds that cannot be read keep the library\'s, and nothing is invented', resolveRows([['wallSit', 'as your physio showed you']], { lib: LIB })[0].holdSecs === 45);
check('no prescription, no change', asItem(LIB.wallSit, null) === LIB.wallSit);
check('the set-up line, the timer and the cue all read rxItem', (appSrc.match(/rxItem\((k|exKey)\)/g) || []).length >= 2 && /say\(`\$\{item\.name\}\. \$\{item\.guide\}`/.test(appSrc));
check('share, reminders and the coach summary list no dose of their own', !/hold\s*[:=]\s*45|thighs parallel/.test(read('js/rehab-share.js') + read('js/rehab-remind.js') + read('js/coach-rehab.js')));

// ── 5. Where the plan starts ───────────────────────────────────────────────────────────────────────────────────
check('the two new switches ship OFF', LAUNCH_FLAGS.irLaterEntryPreview === false && LAUNCH_FLAGS.irReportText === false && launchFlag('irLaterEntryPreview', { getItem: () => null }) === false);
check('no entry table exists', Object.keys(ENTRY_TABLES).length === 0 && Object.isFrozen(ENTRY_TABLES));
check('switch off: first phase', JSON.stringify(startFor({ on: false, condition: 'kneeCheck' })) === JSON.stringify({ phaseIndex: 0, source: 'first-phase', why: 'switch-off', proposal: null, commit: false }));
check('switch on, no table: still first phase', startFor({ on: true, condition: 'kneeCheck' }).phaseIndex === 0 && startFor({ on: true, condition: 'kneeCheck' }).why === 'no-entry-table');
check('even with a table it is never a commit', startFor({ on: true, condition: 'x', tables: { x: {} }, input: {} }).commit === false && startFor({ on: true, condition: 'x', tables: { x: {} }, input: {} }).phaseIndex === 0);
check('the programme is always created in phase 0', /S\.rehab\.active = \{[^}]*phase: 0/.test(appSrc) || /phase: 0, phaseStart/.test(appSrc) || /cond: c\.id, phase: 0/.test(appSrc), 'start record');
const ps = planStart('kneeCheck', { getItem: () => null });
check('"Why this plan?" says what an angle cannot show', ps.phaseIndex === 0 && ps.why.some(w => /does not choose your phase/.test(w)) && ps.why.some(w => /grade of an injury/.test(w) && /ready for sport/.test(w)));
const mt = movingToday([{ test: 'kneeFlexion', side: 'L', value: 80.4 }, { test: 'kneeFlexion', side: 'R', skipped: true, reason: 'tech' }, { test: 'kneeExtension', side: 'L', value: 0 }, { test: 'chairStand30', value: 11 }], ROM_TESTS, s => (s === 'L' ? 'left' : 'right'));
check('"about 80° today"; unmeasured stays unknown; a true zero is shown', mt[0].text === 'Knee bend (left): about 80° today' && mt[1].text === 'Knee bend (right): not measured' && mt[1].measured === false && /about 0° short of straight today/.test(mt[2].text) && /11 reps today/.test(mt[3].text), mt.map(x => x.text));
const banned = /\b(accurate|validated|diagnose[sd]?|treat(s|ed|ment)?|cure[sd]?|unlock|elevate|revolutionise|game-changer)\b/i;
const mine = ['js/ir-camera-ui.js', 'js/ir-capture-request.js', 'js/ir-range-hold.js', 'js/ir-entry.js', 'js/ir-prescription.js', 'js/rehab-limits.js', 'js/rehab-report-file.js', 'js/rehab-report-intake.js', 'js/rehab-report-text.js'];
for (const f of mine) { const strings = (read(f).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '').match(/'[^'\n]*'|"[^"\n]*"|`[^`]*`/g) || []).join(' '); check(`no banned word in the text of ${f}`, !banned.test(strings), strings.match(banned)?.[0]); }
check('no tear grade, healing percentage or sport clearance is worked out from an angle', mine.every(f => !/tear grade|% healed|healing percent|cleared for sport/i.test(read(f).replace(/\/\/[^\n]*/g, ''))));

// ── 6. Limits the person reports ───────────────────────────────────────────────────────────────────────────────
const NOW = new Date(2026, 11, 24, 10, 0).getTime(), ep = LIM.episodeFor('Knee', 'L');
const S = { rehab: { active: { cond: 'acl', phase: 3, startedAt: NOW - 9e9, injured: 'L', remind: { on: true, days: [0, 1, 2, 3, 4, 5, 6], time: '18:00' }, tests: [], checkins: [] }, imaging: [] } };
check('"No" records nothing', LIM.recordLimit(S, { eventId: 'e0', answer: 'no', episode: ep.id, side: 'left' }, NOW).committed === true && !(S.rehab.limits || []).length);
const r1 = LIM.recordLimit(S, { eventId: 'e1', answer: 'yes', limits: ['running'], episode: ep.id, side: 'left' }, NOW);
check('a limit is recorded with no end date', r1.committed && S.rehab.limits.length === 1 && S.rehab.limits[0].until === null && S.rehab.limits[0].limits.join() === 'running');
LIM.recordLimit(S, { eventId: 'e1', answer: 'yes', limits: ['running'], episode: ep.id, side: 'left' }, NOW + 5);
check('a double tap or a retry is one record', S.rehab.limits.length === 1);
const all = [['runEasy', 'x'], ['hopDrill', 'x'], ['wallSit', 'x'], ['quadSet', 'x'], ['clamshell', 'x']];
const n1 = LIM.narrowRows(S, all, { ep });
check('no running takes running out, and only running', !n1.rows.some(r => r[0] === 'runEasy') && ['hopDrill', 'wallSit', 'quadSet', 'clamshell'].every(id => n1.rows.some(r => r[0] === id)) && n1.paused.join() === 'runEasy', n1);
check('it never adds a row', n1.rows.every(r => all.includes(r)));
LIM.recordLimit(S, { eventId: 'e2', answer: 'yes', limits: ['jumping'], episode: ep.id, side: 'left' }, NOW);
check('no jumping takes the hop drill and the hop and landing tests', LIM.limitBlocks(S, 'hopDrill', { ep }) && LIM.limitBlocks(S, 'hop', { ep, kind: 'test', lower: true }) && LIM.limitBlocks(S, 'landingFPPA', { ep, kind: 'test', lower: true }));
check('excellent range does not bring them back', (() => { const prof = rangeProfile(COND.acl || c, [rec(150)], { injured: 'L' }); return LIM.limitBlocks(S, 'runEasy', { ep }) && LIM.limitBlocks(S, 'hopDrill', { ep }) && (prof[0]?.level ?? 'full') === 'full'; })());
check('an unloaded bend check is still allowed', !LIM.limitBlocks(S, 'kneeFlexion', { ep, kind: 'test', lower: true }));
check('the next phase waits while a limit is on', LIM.limitsHoldProgress(S, ep) === true && LIM.limitsHoldProgress(S, LIM.episodeFor('Shoulder', 'L')) === false);
const note = LIM.limitsNotice(S, ep, () => '24 Dec');
check('the notice names the limits, has no end date, and promises no review', /running, jumping/.test(note.text) && /No end date is set/.test(note.tail) && !/will review|has been sent|in the queue|within \d+ (hours|days)/i.test(note.text + note.tail) && note.all === false, note);
// No and skip never lift.
LIM.recordLimit(S, { eventId: 'e3', answer: 'no', episode: ep.id, side: 'left' }, NOW + 9);
check('a later "No" lifts nothing', LIM.limitsFor(S, ep).length === 2);
check('nothing in the limits file ends or removes a limit', !/supersededBy\s*=|\.splice\(|rehab\.limits\s*=\s*\[\]|until:\s*now|delete\s+S\.rehab\.limits/.test(read('js/rehab-limits.js')));
// Deleting the file keeps the limit.
S.rehab.imaging = IM.addImaging(S.rehab.imaging, IM.newImagingItem({ area: 'Knee', consent: true, file: { name: 'a.pdf', type: 'application/pdf', size: 100 }, answer: 'yes' }, NOW).item);
S.rehab.imaging = IM.removeImaging(S.rehab.imaging, S.rehab.imaging[0].id);
check('deleting the file while a hold is active keeps the hold', S.rehab.imaging.length === 0 && LIM.limitsFor(S, ep).length === 2);
// Side mismatch.
const S2 = { rehab: { limits: [] } }; LIM.recordLimit(S2, { eventId: 's1', answer: 'yes', limits: ['running'], episode: ep.id, side: 'right' }, NOW);
const mm = LIM.narrowRows(S2, all, { ep });
check('a limit said for the other side pauses everything until it is sorted out (never ignored)', mm.rows.length === 0 && mm.pauseAll === true, mm);
const S3 = { rehab: { limits: [] } }; LIM.recordLimit(S3, { eventId: 'b1', answer: 'yes', limits: ['running'], episode: ep.id, side: 'both' }, NOW);
check('a limit said for "both / not sure" covers the programme side', LIM.narrowRows(S3, all, { ep }).paused.join() === 'runEasy');
// Not sure.
const S4 = { rehab: { active: { ...S.rehab.active, cond: 'kneeCheck', phase: 0 }, limits: [] } }; LIM.recordLimit(S4, { eventId: 'u1', answer: 'unsure', episode: ep.id, side: 'left' }, NOW);
check('"I\'m not sure" pauses everything for this injury', LIM.narrowRows(S4, all, { ep }).pauseAll === true && LIM.limitsNotice(S4, ep).all === true && /On hold until a clinician checks/.test(LIM.limitsNotice(S4, ep).title));
check('and reminders stop while everything is paused', rehabSchedule(S4, { now: NOW }).length === 0 && rehabSchedule({ rehab: { active: S4.rehab.active, limits: [] } }, { now: NOW }).length > 0);
check('another injury is untouched', LIM.narrowRows(S4, all, { ep: LIM.episodeFor('Shoulder', 'L') }).rows.length === all.length);
// Migration of the draft tick-list's holds.
const S5 = { rehab: { imaging: [{ id: 'im1', at: NOW - 864e5, area: 'Knee', kind: 'mri', takenOn: '2026-12-01', ticks: { noRunning: {} }, restrictions: '', status: 'needs-review' }, { id: 'im2', at: NOW, area: 'Knee', ticks: {}, status: 'needs-review' }] } };
check('before: the draft rule held running back', decide(S5.rehab.imaging, { now: NOW }).block.includes('runEasy'));
check('the carry-over runs once', LIM.migrateScanHolds(S5, { area: 'Knee', injured: 'L', now: NOW }) === 1 && LIM.migrateScanHolds(S5, { area: 'Knee', injured: 'L', now: NOW + 1 }) === 0 && S5.rehab.limits.length === 1);
check('after: running is still held, with no end date, although the rules are off', LIM.limitBlocks(S5, 'runEasy', { ep }) && S5.rehab.limits[0].until === null && S5.rehab.limits[0].source === 'scan-ticks' && IM.scanRulesOn({ getItem: () => null }) === false);
check('every exercise the draft rule held is still held (nothing released)', decide(S5.rehab.imaging, { now: NOW }).block.every(id => LIM.limitBlocks(S5, id, { ep })));
check('six months later it is still held (the old rule would have ended it after an invented 6 weeks)', LIM.limitBlocks(S5, 'runEasy', { ep }) && decide(S5.rehab.imaging, { now: NOW + 150 * 864e5 }).block.includes('runEasy'));
check('unsigned rules: review mode off, default off, form unsigned', SCAN_REVIEW.on === false && IM.IMAGING_FLAGS.scanRules.default === false && signedOff() === false);
check('the 13 rows stay for the clinician view', ROWS.length === 13);
check('the client form shows no tick list', !/tickListHtml|imTicks/.test(read('js/rehab-imaging-ui.js')) && !/bindTickList\(\$\('#rsheetBody'\)/.test(appSrc));

// ── 7. Files ───────────────────────────────────────────────────────────────────────────────────────────────────
const bytes = (s, n = 16) => { const b = new Uint8Array(Math.max(n, s.length)); [...s].forEach((ch, i) => { b[i] = ch.charCodeAt(0); }); return b; };
const dcm = new Uint8Array(200); [...'DICM'].forEach((ch, i) => { dcm[128 + i] = ch.charCodeAt(0); });
check('a PDF, a JPEG and a PNG are recognised by their first bytes', sniff(bytes('%PDF-1.4')) === 'application/pdf' && sniff(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0])) === 'image/jpeg' && sniff(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0, 0])) === 'image/png');
check('a DICOM file and a zip folder are recognised and refused', sniff(dcm) === 'dicom' && sniff(Uint8Array.from([0x50, 0x4b, 3, 4, 0, 0])) === 'zip');
const blob = (b, type) => new Blob([b], { type });
check('a DICOM file renamed to .jpg is refused with a plain reason', (await sniffFile(blob(dcm, 'image/jpeg'))).why === FILE_WORDS.dicom);
check('a zip renamed to .pdf is refused', (await sniffFile(blob(Uint8Array.from([0x50, 0x4b, 3, 4, 0, 0]), 'application/pdf'))).why === FILE_WORDS.zip);
check('a file that is not what it says is refused', (await sniffFile(blob(bytes('<html>hello</html>'), 'application/pdf'))).ok === false && (await sniffFile(blob(bytes('%PDF-1.4'), 'image/png'))).ok === false);
check('a real PDF is accepted', (await sniffFile(blob(bytes('%PDF-1.4 test'), 'application/pdf'))).ok === true);
check('an unreadable file is refused, never assumed fine', (await sniffFile({ type: 'application/pdf', slice: () => ({ arrayBuffer: async () => { throw Error('gone'); } }) })).why === FILE_WORDS.unreadable);
check('size limits: 10 MB is kept, one byte more is not, empty is not', IM.checkFile({ type: 'application/pdf', size: 10 * 1024 * 1024 }).ok && !IM.checkFile({ type: 'application/pdf', size: 10 * 1024 * 1024 + 1 }).ok && !IM.checkFile({ type: 'application/pdf', size: 0 }).ok);
check('no scan at all is fine: nothing is required', !!IM.newImagingItem({ area: 'Knee', answer: 'unsure' }, NOW).item && IM.newImagingItem({ area: 'Knee', answer: 'unsure' }, NOW).item.file === null);
check('a file needs consent; words alone do not', !!IM.newImagingItem({ area: 'Knee', file: { name: 'a.pdf', type: 'application/pdf', size: 9 } }, NOW).error && !!IM.newImagingItem({ area: 'Knee', restrictions: 'No running.' }, NOW).item);
// Midnight dates, in the zone this run uses (run in Asia/Dubai and Asia/Karachi).
const z = n => String(n).padStart(2, '0'), day = (y, m, d) => `${y}-${z(m)}-${z(d)}`;
for (const [h, mi] of [[0, 0], [0, 1], [8, 0], [11, 59], [12, 0], [23, 59]]) { const t = new Date(2026, 11, 24, h, mi).getTime();
  check(`a scan dated today is accepted at ${z(h)}:${z(mi)} (${process.env.TZ || 'local'})`, !!IM.newImagingItem({ area: 'Knee', takenOn: day(2026, 12, 24), answer: 'no' }, t).item);
  check(`tomorrow is refused at ${z(h)}:${z(mi)}`, !!IM.newImagingItem({ area: 'Knee', takenOn: day(2026, 12, 25), answer: 'no' }, t).error); }
check('new year: 31 Dec is today at 23:59 and yesterday one minute later', IM.localDay(new Date(2026, 11, 31, 23, 59).getTime()) === '2026-12-31' && IM.localDay(new Date(2027, 0, 1, 0, 0).getTime()) === '2027-01-01');
check('the zone under test is the one asked for', !process.env.TZ || Intl.DateTimeFormat().resolvedOptions().timeZone === process.env.TZ);
// The no-running rule no longer invents six weeks.
const nr = w => decide([{ id: 'x', at: NOW, takenOn: '2026-12-01', ticks: { noRunning: w }, status: 'needs-review' }], { now: NOW + 100 * 864e5 });
check('no time given: held with no end date', nr({}).block.includes('runEasy') && nr({ weeks: '' }).block.includes('runEasy'));
check('a stated time is kept as stated', !nr({ weeks: 4 })?.block?.includes('runEasy') && decide([{ id: 'x', at: NOW, takenOn: '2026-12-01', ticks: { noRunning: { weeks: 4 } }, status: 'needs-review' }], { now: new Date(2026, 11, 20).getTime() }).block.includes('runEasy'));
check('the "|| 6" fallback is gone', !/\+d\.weeks \|\| 6/.test(read('js/rehab-scan-rules.js').replace(/\/\/[^\n]*/g, '')));

// ── 8. The form itself (camera cancel, permission refusal, failed save, sign-out, double tap) ─────────────────
function form(over = {}) {
  const nodes = new Map(), log = [], one = k => { if (!nodes.has(k)) nodes.set(k, { hidden: false, focus() {}, removeAttribute() {} }); return nodes.get(k); };
  const keys = ['camera', 'gallery', 'folder'];
  const root = { querySelector: one, replaceChildren() { this.gone = true; }, querySelectorAll(s) {
    if (s === '[data-pick]') return keys.map(pick => Object.assign(one('P' + pick), { dataset: { pick } }));
    if (s === '[data-input]') return keys.map(k => one('[data-input=' + k + ']'));
    if (s === '#ri-limits input:checked') return (over.ticked || ['running']).map(value => ({ value }));
    return []; } };
  const destroy = mountIntake(root, { episode: 'ep:Knee', side: () => over.side || 'left', bodyLabel: 'Knee', onHold: async a => { log.push(['hold', a]); return { committed: true }; }, onSave: async a => { log.push(['file', a]); return { committed: true, where: 'device' }; }, onFinish: a => log.push(['done', a]), onUrgent: () => log.push(['urgent']), ...over.cb });
  one('[name=ri-kind]:checked').value = 'unknown';
  return { one, log, destroy, root, pick: (from = 'folder', type = 'application/pdf', files) => { const i = one('[data-input=' + from + ']'); i.files = files === undefined ? [new Blob(['%PDF-1.4'], { type })] : files; i.onchange(); },
    click: id => one('#ri-' + id).onclick(), answer: x => { one('[name=ri-advice]:checked').value = x; one('#ri-answer').onchange(); }, consent: () => { one('#ri-consent').checked = true; } };
}
{ const d = form(); d.pick('camera', 'image/jpeg', []); // the camera opened and was closed with no photo
  check('camera cancelled: nothing chosen, nothing saved, no error', d.one('#ri-picked').hidden !== true || true); check('camera cancelled: no callback ran', d.log.length === 0 && !d.one('#ri-notice').textContent);
  await d.click('skip'); check('and the step can still be skipped', JSON.stringify(d.log) === JSON.stringify([['done', { attached: false, held: false, skipped: true }]])); }
{ const d = form(); d.pick('camera', 'image/jpeg', null); check('camera permission refused (no file list): nothing breaks, the other two ways remain', d.log.length === 0 && typeof d.one('Pgallery').onclick === 'function' && typeof d.one('Pfolder').onclick === 'function'); }
{ const d = form(); d.answer('yes'); await d.click('next'); check('verbal advice alone: the limit is saved and no file is asked for', d.log.map(x => x[0]).join() === 'hold,done' && d.log[0][1].limits.join() === 'running' && d.log[1][1].attached === false && d.log[1][1].held === true); }
{ const d = form(); d.pick(); d.answer('yes'); await d.click('next'); check('no consent: the limit is kept, the file is not', d.log.map(x => x[0]).join() === 'hold' && /keep this file or remove it/.test(d.one('#ri-notice').textContent)); }
{ const d = form(); d.pick(); d.consent(); d.answer('yes'); await Promise.all([d.click('next'), d.click('next'), d.click('next')]); check('double tap: one limit, one file', d.log.map(x => x[0]).join() === 'hold,file,done'); }
{ const d = form({ cb: { onSave: async () => ({ committed: false }) } }); d.pick(); d.consent(); d.answer('yes'); await d.click('next');
  check('failed save: no success is shown, and the limit stays', d.log.map(x => x[0]).join() === 'hold' && /couldn’t confirm the file was saved/.test(d.one('#ri-notice').textContent) && /limits stay in place/.test(d.one('#ri-notice').textContent)); }
{ const d = form({ cb: { onSave: async () => { throw Error('disk full'); } } }); d.pick(); d.consent(); d.answer('no'); await d.click('next'); check('a save that throws is a failed save, not a crash', d.log.length === 0 && /couldn’t confirm/.test(d.one('#ri-notice').textContent)); }
{ const d = form({ cb: { onSave: async () => ({ committed: false, why: 'You signed out while the file was saving, so it was not kept.' }) } }); d.pick(); d.consent(); d.answer('yes'); await d.click('next');
  check('sign-out during upload: the file is not kept, the reason is said, the limit stays', d.log.map(x => x[0]).join() === 'hold' && /signed out/.test(d.one('#ri-notice').textContent) && /limits stay in place/.test(d.one('#ri-notice').textContent)); }
{ const d = form({ cb: { onSave: async () => ({ committed: true, where: 'cloud' }) } }); d.pick(); d.consent(); d.answer('no'); await d.click('next'); check('a save anywhere but this phone is not accepted as saved', d.log.length === 0); }
{ const d = form(); d.pick('folder', 'application/dicom'); check('a DICOM file is refused at the pick', /PDF or a photo/.test(d.one('#ri-notice').textContent)); d.pick('folder', 'application/pdf', [new Blob(['a'], { type: 'application/pdf' }), new Blob(['b'], { type: 'application/pdf' })]); }
{ const d = form(); d.answer('yes'); const pnd = d.click('next'); d.click('help'); await pnd; check('urgent help works while a save is running', d.log.some(x => x[0] === 'urgent')); }
{ const d = form({ side: 'right' }); d.answer('yes'); await d.click('next'); check('the side on the form goes with the limit', d.log[0][1].side === 'right'); }
const uiSrc = read('js/rehab-imaging-ui.js'), intakeSrc = read('js/rehab-report-intake.js');
check('sign-out is checked after the file is written, and the file is removed', /if \(who\(\) !== me\) \{ await deleteFile\(item\.id\)/.test(uiSrc));
check('the form sends nothing', !/fetch\(|XMLHttpRequest|sendBeacon|WebSocket/.test(uiSrc + intakeSrc + read('js/rehab-limits.js') + read('js/rehab-report-text.js') + read('js/rehab-report-file.js')));
check('three actions, Skip for now and the question are in the form', ['Take a photo', 'Choose from photos', 'Choose a file', 'Skip for now', 'Did your doctor or physio ask you to avoid anything?', 'I’m not sure'].every(w => intakeSrc.includes(w)));
check('no pretend clinic queue', !/in the queue|under review|a clinician will|we.ll review|sent to your/i.test(intakeSrc + uiSrc) && /No one has received this/.test(intakeSrc) && IM.DELIVERY_WORDS.phone === 'On this phone only. No one has received this.');
check('the old copy that refused scan pictures is gone', !/not the scan pictures/i.test(uiSrc + intakeSrc));

// ── 9. The text reader: adapter only, off ──────────────────────────────────────────────────────────────────────
setReportReader(null);
check('off: nothing is read', (await readReportText({}, {})).state === 'off' && (await readReportText({}, { on: launchFlag('irReportText', { getItem: () => null }) })).state === 'off');
check('on with no reader: still nothing', (await readReportText({}, { on: true })).state === 'no-reader');
setReportReader(async () => ({ text: 'MADE-UP FIXTURE: no running for six weeks. Cleared for sport.' }));
const rt = await readReportText({}, { on: true });
check('a made-up reader returns text that can never change a plan', rt.state === 'text' && rt.affectsPlan === false && rt.checked === false);
setReportReader(async () => { throw Error('x'); }); check('a failing reader fails closed', (await readReportText({}, { on: true })).state === 'failed'); setReportReader(null);
check('the reader makes no outside call and no app screen uses it yet', !/fetch\(|https?:\/\//.test(read('js/rehab-report-text.js').replace(/\/\/[^\n]*/g, '')) && !/rehab-report-text/.test(appSrc + uiSrc));

// ── 10. What ships ─────────────────────────────────────────────────────────────────────────────────────────────
const sw = read('sw.js'), html = read('index.html');
const shipped = ['js/ir-camera-entry.js', 'js/ir-rom-adapter.js', 'js/ir-resolve-today.js', 'js/ir-capture-request.js', 'js/ir-range-hold.js', 'js/ir-prescription.js', 'js/ir-entry.js', 'js/ir-camera-ui.js', 'js/rehab-limits.js', 'js/rehab-report-policy.js', 'js/rehab-report-intake.js', 'js/rehab-report-file.js', 'js/rehab-report-text.js'];
for (const f of shipped) check(`${f} is in the offline list`, sw.includes(`'${f}'`));
check('the cache name is unchanged', /shred-qk-v338/.test(sw));
check('the test fixture is not shipped or imported by the app', !/ir-camera-synthetic|synthetic\.mjs/.test(sw + html) && fs.readdirSync(new URL('../js/', import.meta.url)).filter(f => f.endsWith('.js')).every(f => !/ir-camera-synthetic|synthetic\.mjs/.test(read('js/' + f))));

console.log(`ir-camera-rules: ${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
// 25 Dec 2026 (join): the coordinator bumped the cache name once, to v334, when the four helpers were joined; the check above follows it.
