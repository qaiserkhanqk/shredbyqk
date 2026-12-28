// Injury & Recovery brief, helper "safety" (25 Dec 2026). Pure checks for js/ir-safety.js and the edits it drives in
// js/rehab.js. Synthetic plans only. Run in Asia/Dubai and Asia/Karachi.
import fs from 'node:fs';
import * as R from '../js/rehab.js';
import * as I from '../js/ir-safety.js';
import { decide as scanDecide, signedOff as scanSigned } from '../js/rehab-scan-rules.js';
import { exerciseBlock } from '../js/rehab-stop.js';
import { LAUNCH_FLAGS, launchFlag } from '../js/launch-flags.js';

let pass = 0, fail = 0;
const check = (name, ok, extra = '') => { if (ok) pass++; else { fail++; console.log(`FAIL ${name}${extra ? ' | ' + extra : ''}`); } };
const { COND, dischargeResult, dischargeQuestions, DISCHARGE_ITEMS, safetyQuestions, safetyResult, evaluatePhase, phaseExercises, canAdvance, applyClinician, pauseForFlag } = R;
const DAY = 864e5, T0 = 400 * DAY;
const who = { name: 'Test Clinician (synthetic)', role: 'Physiotherapist' };
const src = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

/* ---------- 1. Answers ---------- */
check('answers: true/false and words map; a blank stays blank', I.answerOf(true) === 'yes' && I.answerOf(false) === 'no' && I.answerOf('unsure') === 'unsure' && I.answerOf(undefined) === null && I.answerOf('') === null && I.answerOf(null) === null);
check('answers: "not sure" counts as present, "no" and a blank do not', I.countsAsYes('unsure') && I.countsAsYes(true) && !I.countsAsYes('no') && !I.countsAsYes(undefined));
check('answers: the word "no" is not read as a yes (it is a non-empty string)', safetyResult([{ q: 'x?', level: 'emergency' }], { 0: 'no' }).level === null);
check('answers: safetyResult reports the blanks', safetyResult(safetyQuestions(COND.lbp), { 0: false }).missing.length === safetyQuestions(COND.lbp).length - 1);

/* ---------- 2. Finishing (brief 04 B; kit probe G4, G5, C4) ---------- */
const mk = (id, extra = {}) => { const c = COND[id], last = c.phases.length - 1, weeks = (c.phases[last].minWeeks || 1) * 7 + 2;
  return { cond: id, phase: last, phaseStartedAt: T0, startedAt: T0 - 60 * DAY, tests: [], notes: [], kneeTests: [], strength: [], selfChecks: [], sane: [{ at: T0, value: 90 }], groc: [],
    psfs: [{ at: T0 + weeks * DAY, score: 9.5, ratings: [9, 10] }], checkins: [3, 2, 1].map(d => ({ at: T0 + (weeks - d) * DAY, during: 1, after: 1, nextMorning: 1 })), ...extra }; };
const nowOf = p => T0 + ((COND[p.cond].phases[p.phase].minWeeks || 1) * 7 + 3) * DAY;
const noFlags = c => Object.fromEntries(dischargeQuestions(c).map((_, i) => [i, 'no'])), noItems = Object.fromEntries(DISCHARGE_ITEMS.map(i => [i.id, 'no']));
{ const c = COND.kneeCheck, p = mk('kneeCheck'), now = nowOf(p);
  const ok = dischargeResult(c, p, noFlags(c), noItems, now);
  check('finish: a valid completion still works (last phase, checks met, every answer "No")', ok.status === 'discharged' && ok.summary.psfs === 9.5 && ok.summary.phase === c.phases.length, JSON.stringify(ok));
  check('finish G4: the same plan with a blank form is not finished', dischargeResult(c, p, {}, {}, now).status === 'incomplete');
  check('finish G4: one blank warning-sign row is enough', (() => { const f = noFlags(c); delete f[2]; const r = dischargeResult(c, p, f, noItems, now); return r.status === 'incomplete' && r.missingFlags.length === 1; })());
  check('finish G4: one blank "about now" row is enough', (() => { const it = { ...noItems }; delete it.plan; const r = dischargeResult(c, p, noFlags(c), it, now); return r.status === 'incomplete' && r.missingItems[0] === 'plan'; })());
  check('finish G5: phase 1 of a paused plan, every answer "No", direct call → blocked', (() => { const r = dischargeResult(c, { phase: 0, paused: { reason: 'synthetic' }, checkins: [], tests: [] }, noFlags(c), noItems, now); return r.status === 'blocked' && r.reasons.some(x => x.id === 'paused') && r.reasons.some(x => x.id === 'phase'); })());
  check('finish: not the last phase alone blocks', dischargeResult(c, { ...p, phase: 0 }, noFlags(c), noItems, now).status === 'blocked');
  check('finish: a pause alone blocks, even in the last phase with every check met', (() => { const q = mk('kneeCheck'); pauseForFlag(q, 'urgent', [{ q: 'synthetic sign?' }], 'Weekly check-in', now - DAY); return dischargeResult(c, q, noFlags(c), noItems, now).status === 'blocked'; })());
  check('finish: a hold the caller knows about (open warning, scan stop) blocks', (() => { const r = dischargeResult(c, p, noFlags(c), noItems, now, { holds: [{ id: 'warning' }] }); return r.status === 'blocked' && r.reasons[0].id === 'hold'; })());
  check('finish C4: an ongoing problem said out loud keeps it open', dischargeResult(c, p, noFlags(c), { ...noItems, instab: 'yes' }, now).status === 'notYet');
  check('finish: "not sure" on a readiness item is not a finish', (() => { const r = dischargeResult(c, p, noFlags(c), { ...noItems, fear: 'unsure' }, now); return r.status === 'notYet' && r.reasons[0].id === 'unsure'; })());
  check('finish: "not sure" on a warning sign is treated as the sign', dischargeResult(c, p, { ...noFlags(c), 0: 'unsure' }, noItems, now).status === 'stop');
  check('finish: a warning sign answered yes stops it with every other row blank', dischargeResult(c, p, { 0: true }, {}, now).status === 'stop');
  check('finish: no session on record → evidence not met', (() => { const r = dischargeResult(c, { ...p, checkins: [] }, noFlags(c), noItems, now); return r.status === 'blocked' && r.reasons.some(x => x.id === 'evidence') && r.unmet.length > 0; })());
  check('finish: a missing next-morning answer is not a zero', dischargeResult(c, { ...p, checkins: p.checkins.map((k, i) => (i === 2 ? { ...k, nextMorning: null } : k)) }, noFlags(c), noItems, now).status === 'blocked');
  check('finish: no activity rating on record → goal evidence missing', (() => { const r = dischargeResult(c, { ...p, psfs: [] }, noFlags(c), noItems, now); return r.status === 'blocked'; })());
  check('finish: two flare-up days in a row → review first', (() => { const q = mk('kneeCheck'); q.checkins = [3, 2, 1].map(d => ({ at: now - d * DAY, during: 9, after: 9, nextMorning: 8 })); const r = dischargeResult(c, q, noFlags(c), noItems, now); return r.status === 'blocked' && r.reasons.some(x => x.id === 'review'); })());
  check('finish: an unreadable plan fails closed', dischargeResult(c, { phase: 'x' }, noFlags(c), noItems, now).status === 'blocked' && dischargeResult(c, null, noFlags(c), noItems, now).status === 'blocked');
  check('finish: stopping is never written as a finish (the stop form has no path to history)', (() => { const f = src('js/ir-safety-forms.js'), i = f.indexOf('export function openSessionStop'), j = f.indexOf('export function openReassess'); const body = f.slice(i, j); return !/history\.push|discharge|milestone/.test(body) && /\(p\.stops \|\|= \[\]\)\.push\(stop\)/.test(body); })());
}
{ // required signed authority
  const c = COND.acl, last = c.phases.length - 1;
  const base = { cond: 'acl', phase: last, postOp: true, surgeryAt: T0 - 400 * DAY, restrictions: { at: T0, by: who.name, text: 'none' }, checkins: [], tests: [], psfs: [{ at: T0, score: 10 }] };
  const g = f => I.completionGate({ known: true, lastPhase: true, evidenceMet: true, goalRated: true, ...f });
  check('finish: a surgeon-led programme needs the clinician\'s approval to finish', g({ authorityNeeded: true, authorityGiven: false }).status === 'blocked' && g({ authorityNeeded: true, authorityGiven: false }).reasons[0].id === 'authority' && g({ authorityNeeded: true, authorityGiven: true }).status === 'ok');
  check('finish: approval is given in clinician mode, for this phase only, and logged by name', (() => { const p = { ...base, notes: [] }; applyClinician(p, { type: 'approveFinish' }, who, T0); return p.finishApproval.by === who.name && p.finishApproval.phase === last && /approved finishing/.test(p.notes.slice(-1)[0].text); })());
  check('finish: approval is refused outside the last phase and while paused', (() => { let a = 0; try { applyClinician({ ...base, phase: 0, notes: [] }, { type: 'approveFinish' }, who, T0); } catch { a++; } try { applyClinician({ ...base, paused: { reason: 'x' }, notes: [] }, { type: 'approveFinish' }, who, T0); } catch { a++; } return a === 2; })());
  check('finish: order of protection: warning sign, then pause/hold/phase, then blanks, then items, then evidence', g({ redFlag: { level: 'urgent', hits: [] }, paused: true }).status === 'stop' && g({ paused: true, missingFlags: [1] }).status === 'blocked' && g({ missingFlags: [1], openItems: [{ id: 'pain' }] }).status === 'incomplete' && g({ openItems: [{ id: 'pain' }], evidenceMet: false }).status === 'notYet' && g({ evidenceMet: false }).status === 'blocked' && g({}).status === 'ok' && I.completionGate({}).status === 'blocked');
}

/* ---------- 3. Emergency and urgent routing (brief 05 B2, B3; QA-001..006) ---------- */
{ const qs = safetyQuestions(COND.lbp), idx = re => qs.findIndex(f => re.test(f.q));
  const urine = idx(/trouble passing urine|bladder/i), both = idx(/both legs at the same time/), fever = idx(/fever/);
  check('QA-001 urinary change, everything else blank → emergency at once', (() => { const r = I.routeNow(qs, { [urine]: true }); return r?.level === 'emergency' && r.hits.length === 1; })());
  check('QA-001 nothing answered → no route (a blank is not a symptom, and not a "no")', I.routeNow(qs, {}) === null);
  check('QA-002 pain down both legs is an emergency sign', qs[both].level === 'emergency' && I.routeNow(qs, { [both]: true }).level === 'emergency' && safetyResult(qs, Object.fromEntries(qs.map((_, i) => [i, i === both]))).level === 'emergency');
  check('QA-002 no 2-week wording left on that sign', !/2 weeks/.test(qs[both].why));
  check('QA-002 a diagnosis does not switch it off', safetyResult(qs, Object.fromEntries(qs.map((_, i) => [i, i === both])), { diagnosed: true, confirmed: true }).level === 'emergency');
  check('QA-004 fever with back pain, no other data → urgent', I.routeNow(qs, { [fever]: true })?.level === 'urgent');
  check('routing keeps the most urgent of several', I.routeNow(qs, { [fever]: true, [urine]: true }).level === 'emergency');
  check('"not sure" on an emergency sign is routed, not skipped', I.routeNow(qs, { [urine]: 'unsure' })?.level === 'emergency');
  const kq = safetyQuestions(COND.meniscus), locked = kq.findIndex(f => /locked right now/.test(f.q)), hot = kq.findIndex(f => /hot, red and swollen/.test(f.q));
  check('QA-005 a knee locked now → urgent, even with a confirmed diagnosis', I.routeNow(kq, { [locked]: true }, { diagnosed: true })?.level === 'urgent' && safetyResult(kq, Object.fromEntries(kq.map((_, i) => [i, i === locked])), { diagnosed: true, confirmed: true }).level === 'urgent');
  check('QA-006 a hot, red, swollen joint with no fever → urgent', I.routeNow(kq, { [hot]: true, [kq.findIndex(f => /fever/.test(f.q))]: false })?.level === 'urgent');
  check('a sign a diagnosis covers waits for the diagnosis answer: unanswered = it counts', (() => { const sw = kq.findIndex(f => f.coveredByDiagnosis && f.level === 'urgent'); return sw < 0 || (I.routeNow(kq, { [sw]: true })?.level === 'urgent' && I.routeNow(kq, { [sw]: true }, { diagnosed: true }) === null); })());
  const app = src('js/app.js');
  check('start form: the emergency route runs at the tap, and before the "answer every question" message on Continue', /const now = \/\^\\d\+\$\/\.test\(row\.dataset\.i\) \? IRS\.routeNow\(qs, ans, \{ diagnosed: ans\.dx === true, levels: \['emergency'\] \}\) : null;\s*\n\s*if \(now\) routeAtOnce\(now\);/.test(app) && app.indexOf('const early = IRS.routeNow(qs, ans, { diagnosed: ans.dx === true });') < app.indexOf("'Please choose your age group.'") && app.indexOf('const early = IRS.routeNow') > 0);
  check('start form: reading the advice no longer leads on to tests and a plan (switch off by default)', LAUNCH_FLAGS.irAckContinue === false && launchFlag('irAckContinue', { getItem: () => null }) === false && /launchFlag\('irAckContinue'\) \? showFlagWarning\(level, hit, go\) : showStop\(level, hit\)/.test(app));
  check('forms: no row arrives with an answer chosen', (() => { const f = src('js/ir-safety-forms.js'); return !/class="no on"|class="yes on"|selected>\$\{/.test(f) && !/yesNoRows|class="no on"/.test(app) && /aria-pressed="false"/.test(f); })());
  check('forms: no rating starts on a number (no "?? 5", no 50%, no "about the same" chosen)', (() => { const f = src('js/ir-safety-forms.js'); return !/\?\? 5\b|\?\? 50\b|v === 0 \? 'selected'/.test(f) && /data-unset="1"/.test(f) && /<option value="" selected>Choose one<\/option>/.test(f); })());
}

/* ---------- 4. Age (brief 05 B4; QA-037) ---------- */
check('age: the band comes only from what the profile holds', I.ageBandOf({ age: 12 }) === 'u13' && I.ageBandOf({ age: 13 }) === '13-17' && I.ageBandOf({ age: 17 }) === '13-17' && I.ageBandOf({ age: 18 }) === '18+' && I.ageBandOf({ ageBand: '18+' }) === '18+');
check('QA-037 "under 18" alone does not say which band: ask', I.ageBandOf({ ageBand: 'under18' }) === null && I.ageBandOf({}) === null && I.ageBandOf({ age: 0 }) === null);
check('QA-037 unknown band → nothing starts', (() => { const g = I.ageBandGate(null); return !g.ok && g.need === 'age'; })());
check('QA-037 under 13 stays out, whatever else is answered', !I.ageBandGate('u13', { clinician: 'yes', guardian: 'yes' }).ok);
check('13 to 17: the clinician\'s check and the guardian\'s agreement are two answers, both needed', I.ageBandGate('13-17', { clinician: 'yes', guardian: 'yes' }).ok && I.ageBandGate('13-17', { clinician: 'yes', guardian: 'yes' }).minor && !I.ageBandGate('13-17', { clinician: 'yes', guardian: 'no' }).ok && !I.ageBandGate('13-17', { clinician: 'no', guardian: 'yes' }).ok && I.ageBandGate('13-17', { clinician: 'yes' }).need === 'minor' && !I.ageBandGate('13-17', { clinician: 'unsure', guardian: 'yes' }).ok);
check('13 to 17: with the approved-paths switch on and no signed list, no programme opens', I.MINOR_APPROVED_PATHS.length === 0 && !I.ageBandGate('13-17', { clinician: 'yes', guardian: 'yes', condId: 'kneeCheck', approvedOnly: true }).ok && I.ageBandGate('13-17', { clinician: 'yes', guardian: 'yes', condId: 'x', approvedOnly: true, approved: ['x'] }).ok && LAUNCH_FLAGS.irMinorApprovedPaths === false);
check('age: the app no longer passes 17 for an unknown age', !/minor \? 17 : null/.test(src('js/app.js')) && !/ageGate\(knownAge/.test(src('js/app.js')));

/* ---------- 5. One unresolved red response (brief 05 B8; QA-025..028) ---------- */
{ const c = COND.kneeCheck, lim = c.painLimit, light = k => R.painLight({ ...k, usualMorning: null }, lim).light;
  const d = (n, during, after, nextMorning, h = 10) => ({ at: T0 + n * DAY + h * 36e5, during, after, nextMorning });
  check('QA-025 after-session pain 9/10 with low during and morning pain is an open red response', I.unresolvedRed([d(1, 1, 1, 1), d(2, 1, 1, 1), d(3, 1, 9, 1)], light)?.waiting === 'next-session');
  // 27 Dec 2026 (safety brief, QA-025): the hold is unchanged. The pain check used to be ticked beside it; it now says why.
  check('QA-025 it holds the phase, and the pain check names the pain after the session', (() => { const p = { cond: 'kneeCheck', phase: 0, phaseStartedAt: T0, startedAt: T0, diagnosed: true, tests: [], psfs: [{ at: T0, score: 10 }], checkins: [d(20, 1, 1, 1), d(21, 1, 1, 1), d(22, 1, 9, 1)] };
    const ev = evaluatePhase(c, 0, p, T0 + 23 * DAY), painItem = ev.items.find(i => /Pain \d\/10 or less/.test(i.label)); return painItem?.met === false && /after the session was 9/.test(painItem.detail) && ev.items.some(i => i.red && !i.met) && !ev.allMet && !canAdvance(p, ev); })());
  check('it clears with one later, fully answered session day that is not a flare-up', I.unresolvedRed([d(3, 1, 9, 1), d(5, 1, 1, 1)], light) === null);
  check('QA-028 a later day with no morning answer does not clear it', I.unresolvedRed([d(3, 1, 9, 1), d(5, 1, 1, null)], light)?.waiting === 'morning');
  check('QA-027 several check-ins on one local day are one day, worst kept', I.unresolvedRed([d(3, 1, 1, 1, 8), d(3, 1, 9, null, 18)], light)?.after === 9 && I.unresolvedRed([d(3, 1, 9, null, 8), d(3, 1, 1, 1, 18)], light)?.after === 9);
  check('QA-026 two red days in a row keep the review as well', (() => { const p = { cond: 'kneeCheck', phase: 0, phaseStartedAt: T0, startedAt: T0, tests: [], psfs: [], checkins: [d(1, 9, 9, 8), d(2, 9, 9, 8)] }; const ev = evaluatePhase(c, 0, p, T0 + 3 * DAY); return ev.items.some(i => i.review) && ev.items.some(i => i.red) && R.needsReview(c, p); })());
  check('no check-ins, or only green days → nothing open', I.unresolvedRed([], light) === null && I.unresolvedRed([d(1, 1, 1, 1)], light) === null);
}

/* ---------- 6. Orders (brief 05 B5; QA-013..015) ---------- */
{ check('orders: nothing entered is "unknown", a recorded "none" is "none", fields are "set"', I.ordersState({}) === 'unknown' && I.ordersState({ restrictions: { text: 'none' } }) === 'none' && I.ordersState({ restrictions: { text: 'x', fields: { flexionLimitDeg: 60 } } }) === 'set' && I.ordersState({ restrictions: { text: '' } }) === 'unknown');
  check('orders: degree targets are read from a dose', JSON.stringify(I.doseDegrees('3 × 10, 70–90°')) === '[{"lo":70,"hi":90}]' && I.doseDegrees('hold at 90 degrees')[0].hi === 90 && I.doseDegrees('bend 0 to 60 deg')[0].hi === 60 && I.doseDegrees('3 × 10').length === 0);
  const plan60 = { restrictions: { text: 'x', fields: { flexionLimitDeg: 60 } } };
  const r = I.applyOrders([['heelSlide', '3 × 10, 70–90°'], ['legPress', '3 × 10'], ['quadSet', '3 × 10']], plan60);
  check('QA-015 a 70 to 90 degree target under a 60 degree cap is removed, not kept with the cap added', !r.list.some(x => x[0] === 'heelSlide') && r.removed[0].id === 'heelSlide' && !r.list.some(x => /70.90/.test(x[1])));
  check('QA-015 a knee-bend exercise with no angle keeps the cap line; others are untouched', /no further than 60°/.test(r.list.find(x => x[0] === 'legPress')[1]) && r.list.find(x => x[0] === 'quadSet')[1] === '3 × 10');
  check('QA-015 a target inside the cap stays', I.applyOrders([['heelSlide', '3 × 10, 40–60°']], plan60).list.length === 1);
  check('QA-015 no dose in any programme, under any cap from 30 to 120, keeps an angle above the cap', Object.values(COND).every(c => c.phases.every((_, i) => [30, 45, 60, 90, 120].every(cap => phaseExercises(c, i, { restrictions: { text: 'x', fields: { flexionLimitDeg: cap } } }).every(([id, dose]) => !/no further than/.test(dose) || I.doseDegrees(dose.replace(/\(bend the knee no further than \d+°\)/, '')).every(x => x.hi <= cap))))));
  const nwb = { restrictions: { text: 'x', fields: { weightBearing: 'none' } } };
  check('QA-014 weight bearing "none" removes leg press, step-ups and every leg-loading exercise', (() => { const out = I.applyOrders([['legPress', 'a'], ['stepUp', 'b'], ['sitToStand', 'c'], ['quadSet', 'd'], ['heelSlide', 'e']], nwb); return out.list.map(x => x[0]).join() === 'quadSet,heelSlide' && out.removed.length === 3; })());
  check('QA-014 it applies to a plan that already exists, through phaseExercises', Object.values(COND).every(c => c.phases.every((_, i) => phaseExercises(c, i, nwb).every(([id]) => !I.LEG_LOADING.includes(id)))));
  check('QA-014 the words clinicians write for it are read', ['none', 'Non-weight-bearing', 'NWB', 'no weight bearing', 'No weight at all'].every(t => I.noWeightBearing({ weightBearing: t })) && ['full', 'partial 50%', 'as tolerated', '', undefined].every(t => !I.noWeightBearing({ weightBearing: t })));
  check('orders only ever remove', (() => { const a = phaseExercises(COND.acl, 1, {}).map(x => x[0]), b = phaseExercises(COND.acl, 1, { ...plan60, ...nwb }).map(x => x[0]); return b.every(id => a.includes(id)) && b.length <= a.length; })());
  check('QA-013 a surgeon-led programme with no orders does not move on or accept a sign-off', (() => { const p = { cond: 'acl', phase: 0, postOp: true, surgeryAt: T0, notes: [] }; let threw = 0; for (const a of [{ type: 'approvePhase' }, { type: 'setPhase', phase: 1, reason: 'x' }]) { try { applyClinician(p, a, who, T0); } catch { threw++; } } return threw === 2 && /restrictions come first/.test(R.advanceBlock(p)) && I.ordersState(p) === 'unknown'; })());
}

/* ---------- 7. The same answer at the tap (brief 05 B1; QA-049, QA-051) ---------- */
{ const c = COND.acl, p = { cond: 'acl', phase: 0, restrictions: { text: 'x', fields: { weightBearing: 'NWB' } } };
  const cur = phaseExercises(c, 0, p), prog = I.programmeIds(c, 0, cur);
  const later = prog.later[0], inCur = cur[0][0];
  check('start: with no programme running, this check changes nothing', I.startBlock({ id: 'squat', programme: null }) === null);
  check('start: an exercise in today\'s list may start', I.startBlock({ id: inCur, programme: prog, plan: p }) === null, inCur);
  check('QA-051 an exercise from a later phase does not start (search, old link, old button)', !!later && I.startBlock({ id: later, programme: prog, plan: p })?.id.match(/phase|orders/) !== null, String(later));
  check('QA-051 an exercise the orders removed does not start, by name', I.startBlock({ id: 'legPress', programme: prog, plan: p })?.id === 'orders' && I.startBlock({ id: 'stepUp', programme: prog, plan: p })?.id === 'orders');
  check('QA-051 an exercise the scan hold blocks does not start', I.startBlock({ id: inCur, programme: prog, plan: p, scanBlock: [inCur] })?.id === 'scan');
  check('QA-051 a rehab stop wins over everything', I.startBlock({ id: inCur, programme: prog, plan: p, stop: { id: 'paused', text: 'Programme paused.' } })?.id === 'paused');
  check('QA-051 an exercise filtered out of today\'s list (kept in an old cached list) does not start', (() => { const raw = c.phases[0].exercises.map(x => x[0]), gone = raw.find(id => !cur.some(x => x[0] === id)); return !gone || !!I.startBlock({ id: gone, programme: prog, plan: p }); })());
  check('start: no id fails closed', I.startBlock({})?.id === 'unknown');
  check('QA-049 a paused plan read from the phone\'s own copy still blocks (no network in this check)', (() => { const S = JSON.parse(JSON.stringify({ rehab: { active: { cond: 'kneeCheck', phase: 0, paused: { reason: 'Session stopped', level: 'urgent' }, checkins: [], tests: [] } }, profile: {} })); return exerciseBlock(S)?.id === 'paused'; })());
  const app = src('js/app.js'), body = n => { const i = app.indexOf(`function ${n}(`); return app.slice(i, i + 700); };
  check('every way an exercise opens or starts asks by name: set-up screen, camera start, voice-paced start', /if \(rehabExerciseGuard\(k\)\) return;/.test(body('openSetup')) && /rehabExerciseGuard\(exKey\)\) return;/.test(body('startLive')) && /if \(rehabExerciseGuard\(exKey\)\) return;/.test(body('startGuided')));
  check('the Train list, search rows, rehab rows and plan rows all open through that set-up screen', /closest\('\[data-train\]'\); if \(b\) openSetup\(b\.dataset\.train\)/.test(app));
  check('if the check itself fails, nothing starts', /catch \(e\) \{ console\.warn\('rehab exercise guard', e\); b = \{ text: 'The safety check could not run, so nothing was started/.test(app));
  check('moving to the next phase is worked out again at the tap', /const sc = scanNow\(p\), evNow = evaluatePhase\(c, p\.phase, p\); ok = p\.phase < c\.phases\.length - 1 && canAdvance\(p, evNow\)/.test(app));
  check('finishing is worked out again at the tap, with the holds as they are then', /dischargeResult\(c, p, fa, ia, Date\.now\(\), \{ holds: X\.holds\(\) \}\)/.test(src('js/ir-safety-forms.js')));
}

/* ---------- 8. Scan tick-list (brief 05 B6; QA-020, QA-021) ---------- */
{ const iso = t => new Date(t).toISOString().slice(0, 10), now = T0;
  const healed = [{ id: 'a', at: now - 100 * DAY, takenOn: iso(now - 100 * DAY), ticks: { fractureHealed: {} } }]; // jumping held until 10 weeks: over by now
  check('scan: the rules are still unsigned in this build (nothing below is a clinical approval)', scanSigned() === false);
  check('scan: the plain rule releases the hold by time alone', (scanDecide(healed, { now, phase: 0 })?.block || []).length === 0);
  check('QA-020 unsigned: nothing is released by time; the hold stays and a review is asked for', (() => { const d = I.scanDecision(healed, { decide: scanDecide, signed: false, now, phase: 0 }); return d.review && d.reviewWhy === 'unsigned' && d.block.length > 0; })());
  check('QA-020 unsigned: a phase does not release a hold either', (() => { const it = [{ id: 'b', at: now, takenOn: iso(now), ticks: { fractureHealing: { bone: 'leg' } } }]; const d = I.scanDecision(it, { decide: scanDecide, signed: false, now, phase: 3 }); return d.cap === 0 && d.review; })());
  const old = [{ id: 'c', at: now - 300 * DAY, takenOn: iso(now - 300 * DAY), ticks: { fractureHealing: { bone: 'leg' } } }];
  // 27 Dec 2026 (safety brief, QA-021): this line used to record the fault (the plain rule returned nothing on day 184). The
  // plain rule now keeps a hold that only a clinician may lift, and still lists the report as out of date.
  check('QA-021 signed: the plain rule keeps the "until a clinician clears" hold of an out-of-date report', (() => { const d = scanDecide(old, { now, phase: 0 }); return d?.block.length > 0 && d.stale.includes('c'); })());
  check('QA-021 signed: the shared decision keeps that hold and asks for a review', (() => { const d = I.scanDecision(old, { decide: scanDecide, signed: true, now, phase: 0 }); return d?.cap === 0 && d.review && d.reviewWhy === 'out-of-date' && d.block.length > 0; })());
  check('QA-021 a clinician marking the report read with "lift" does release it', (() => { const d = I.scanDecision([{ ...old[0], review: { clears: true } }], { decide: scanDecide, signed: true, now, phase: 0 }); return !d || d.cap == null; })());
  check('scan: a hold with no end date stays until a clinician reviews it', (() => { const it = [{ id: 'd', at: now, takenOn: iso(now), ticks: { fractureHealed: { duration: 'unknown' } } }]; const d = I.scanDecision(it, { decide: scanDecide, signed: true, now: now + 400 * DAY, phase: 3 }); return d?.review && d.block.length > 0; })());
  check('scan: no ticks → no decision; no decide function → no decision', I.scanDecision([{ id: 'e', ticks: {} }], { decide: scanDecide }) === null && I.scanDecision(healed, {}) === null);
  check('scan: the shared decision never blocks less than the plain rule', (() => { const a = scanDecide(healed, { now: now - 90 * DAY, phase: 0 }), b = I.scanDecision(healed, { decide: scanDecide, signed: true, now: now - 90 * DAY, phase: 0 }); return a.block.every(x => b.block.includes(x)); })());
  check('both screens and every start use the shared decision', (() => { const app = src('js/app.js'); return (app.match(/scanDecide\(S\.rehab\.imaging/g) || []).length === 0 && (app.match(/scanNow\(p\)/g) || []).length >= 4; })());
}

/* ---------- 9. Evidence (brief 05 B7; QA-024) ---------- */
{ const now = T0 + 200 * DAY, ctx = { startedAt: T0 + 100 * DAY, side: 'L', now };
  check('QA-024 a result from 150 days ago, before this episode, is not counted', I.evidenceOk({ at: now - 150 * DAY }, ctx).why === 'before-episode');
  check('evidence: the other side is not counted; "both" is', I.evidenceOk({ at: now - DAY, side: 'R' }, ctx).why === 'other-side' && I.evidenceOk({ at: now - DAY, side: 'both' }, ctx).ok && I.evidenceOk({ at: now - DAY, side: 'L' }, ctx).ok);
  check('evidence: older than the freshness window is stale; a future date is refused; no date is refused', I.evidenceOk({ at: now - 50 * DAY }, ctx).why === 'stale' && I.evidenceOk({ at: now + DAY }, ctx).why === 'future' && I.evidenceOk({}, ctx).why === 'no-date' && I.evidenceOk({ at: now }, { ...ctx, now: undefined }).why === 'no-clock');
  check('evidence: another episode is not counted', I.evidenceOk({ at: now - DAY, episode: 'e1' }, { ...ctx, episode: 'e2' }).why === 'other-episode');
  check('QA-024 history is kept: scoping reads, it does not delete', (() => { const plan = { startedAt: T0 + 100 * DAY, tests: [{ at: now - 150 * DAY, test: 'kneeFlexion', value: 120 }, { at: now - DAY, test: 'kneeFlexion', value: 100 }] }; return I.scopedTests(plan, now).length === 1 && plan.tests.length === 2; })());
}

/* ---------- 10. Wording and wiring ---------- */
{ const text = [src('js/ir-safety.js'), src('js/ir-safety-forms.js')].join('\n').replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  check('no banned words in the new app text', !/\b(accurate|validated|diagnose|treat|cure|unlock|elevate|revolutionise|game-changer)\b/i.test(text), (text.match(/\b(accurate|validated|diagnose|treat|cure|unlock|elevate|revolutionise|game-changer)\b/i) || [''])[0]);
  check('no em dash in the new app text', !/—/.test(text));
  const sw = src('sw.js');
  check('both new files are in the offline list, and the cache name is unchanged', /'js\/ir-safety\.js'/.test(sw) && /'js\/ir-safety-forms\.js'/.test(sw) && /shred-qk-v345/.test(sw));
  check('js/ir-safety.js is pure: no DOM, storage, network or clock', !/\b(document|window|localStorage|fetch|Date\.now)\b/.test(src('js/ir-safety.js').replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')));
  const app = src('js/app.js'), forms = src('js/ir-safety-forms.js');
  check('Clinician mode has the "Approve finishing" control, wired to approveFinish', /id="clFinish"/.test(app) && /\$\('#clFinish'\)\.onclick = \(\) => act\(\{ type: 'approveFinish' \}/.test(app));
  check('the finish form judges the plan as it is at the tap, with the holds as they are then', /const cur = X\.plan\(\);[\s\S]{0,400}p = cur;[\s\S]{0,200}dischargeResult\(c, p, fa, ia, Date\.now\(\), \{ holds: X\.holds\(\) \}\)/.test(forms));
}

console.log(fail ? `ir-safety: ${fail} FAILED, ${pass} passed` : `ir-safety: all ${pass} pass`);
process.exit(fail ? 1 : 0);
// 25 Dec 2026 (join): the coordinator bumped the cache name once, to v334, when the four helpers were joined; the check above follows it.
