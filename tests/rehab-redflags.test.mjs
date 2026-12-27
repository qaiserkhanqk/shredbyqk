// Rehab red flags, under-18 gate, session stop and discharge screen (comparison doc 2026-12-06, Part 1 gap #4).
// Requirement IDs (RF-*) are traced in docs/rehab-design-history.md. Run: node tests/rehab-redflags.test.mjs
import * as R from '../js/rehab.js';
const { COND, safetyQuestions, safetyResult, ageGate, sessionStopQuestions, SESSION_STOP, pauseForFlag, applyClinician, evaluatePhase, dischargeResult, dischargeQuestions, DISCHARGE_ITEMS, ANTICOAG, triage } = R;
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const run = (id, re, opts = {}) => { const qs = safetyQuestions(COND[id]); const ans = {}; qs.forEach((f, i) => { if (re.test(f.q)) ans[i] = true; }); return safetyResult(qs, ans, opts); };
const has = (id, re) => safetyQuestions(COND[id]).some(f => re.test(f.q));
const ids = Object.keys(COND);

// RF-1 aortic aneurysm on every lower-back programme
check('RF-1 aortic aneurysm asked for low back pain → emergency', run('lbp', /aortic aneurysm/).level === 'emergency');
check('RF-1 aortic aneurysm on every programme that uses the spine flags', ids.filter(id => COND[id].area === 'Lower back').every(id => has(id, /aortic aneurysm/)));
// RF-2 polymyalgia rheumatica on shoulder and hip
check('RF-2 PMR on shoulder and hip programmes → see a doctor within 2 weeks', run('hipOA', /polymyalgia|both shoulders or both hips/).level === 'soon' && ids.filter(id => COND[id].area === 'Shoulder').some(id => has(id, /both shoulders or both hips/)));
// RF-3 gout on knee and ankle
check('RF-3 gout/joint infection on knee programmes → urgent', run('kneeOA', /hot, red and swollen within a day/).level === 'urgent');
check('RF-3 gout on ankle programmes', has('ankleSprain', /hot, red and swollen within a day/));
// RF-4 hip avascular necrosis
check('RF-4 hip AVN risk question on hip OA → soon', run('hipOA', /sickle cell/).level === 'soon');
// RF-5 blood thinners on every programme, not skipped by a diagnosis
check('RF-5 blood-thinner question asked for every programme', ids.every(id => safetyQuestions(COND[id]).includes(ANTICOAG)), String(ids.length));
check('RF-5 blood-thinner bleed is urgent even when diagnosed', run('ankleSprain', /blood thinner/, { diagnosed: true }).level === 'urgent');
// RF-6 full cervical arterial list
const neck = ids.filter(id => COND[id].area === 'Neck');
check('RF-6 neck programmes ask the 5 Ds and 3 Ns, dissection and Horner signs', neck.length > 0 && neck.every(id => has(id, /Dizziness, double vision/) && has(id, /face or lips/) && has(id, /unlike any you have had before/) && has(id, /drooping eyelid/)));
check('RF-6 each cervical arterial sign is an emergency', run(neck[0], /drooping eyelid/).level === 'emergency' && run(neck[0], /face or lips/).level === 'emergency');
// Traceability: every new item has a source
const newItems = [...new Set(ids.flatMap(id => safetyQuestions(COND[id])).filter(f => f.src))];
check('every 2026-12-06 flag carries a published source (src)', newItems.length >= 8 && newItems.every(f => f.src.length > 10 && f.why), String(newItems.length));
check('no question asked twice in any programme', ids.every(id => { const q = safetyQuestions(COND[id]).map(f => f.q); return new Set(q).size === q.length; }));

// RF-7 under-18 gate
check('RF-7 adult or unknown age: no gate', ageGate(30).ok && ageGate(null).ok && ageGate(undefined).ok && ageGate(18).ok);
check('RF-7 under 13: always stopped', !ageGate(12, { cleared: true }).ok && ageGate(12).level === 'assess');
check('RF-7 13–17 without clearance: stopped, with a reason', !ageGate(15).ok && /parent or guardian/.test(ageGate(15).why));
check('RF-7 13–17 with clinician check and guardian agreement: allowed, logged as unverified', ageGate(16, { cleared: true }).ok && /not verified/.test(ageGate(16, { cleared: true }).note));

// RF-8 stop a session
const sq = sessionStopQuestions(COND.lbp);
check('RF-8 session stop asks the exercise stop signs first', SESSION_STOP.every((f, i) => sq[i] === f));
check('RF-8 session stop leaves out injury-history items', sq.every(f => !f.unchecked));
check('RF-8 session stop includes the programme\'s emergency symptoms (cauda equina)', sq.some(f => /trouble passing urine/.test(f.q)));
check('RF-8 chest pain during a session → emergency', triage(sq.map(f => ({ ...f, yes: /Chest pain/.test(f.q) }))) === 'emergency');
// RF-9 pause until a clinician restarts it, with an audit entry for both
const p = { cond: 'lbp', phase: 0, phaseStartedAt: 0, startedAt: 0, checkins: [], tests: [], psfs: [], notes: [] };
pauseForFlag(p, 'emergency', [SESSION_STOP[0]], 'Session stopped', 1000);
check('RF-9 a warning sign pauses the programme and logs why', p.paused?.level === 'emergency' && /Session stopped/.test(p.notes[0].text) && p.notes[0].kind === 'safety');
check('RF-9 a paused programme cannot pass its phase checks', evaluatePhase(COND.lbp, 0, p, 2000).items.some(i => i.paused && !i.met));
let threw = false; try { applyClinician(p, { type: 'resume', reason: '' }, { name: 'Dr A', role: 'Physiotherapist' }, 3000); } catch { threw = true; }
check('RF-9 a clinician must give a reason to restart', threw && p.paused);
applyClinician(p, { type: 'resume', reason: 'Seen in clinic, chest pain cardiac cause ruled out' }, { name: 'Dr A', role: 'Physiotherapist' }, 4000);
check('RF-9 restart is logged under the clinician\'s name', !p.paused && /Dr A/.test(p.notes.slice(-1)[0].text) && /ruled out/.test(p.notes.slice(-1)[0].text));

// RF-10 discharge screen
// 25 Dec 2026 (Injury & Recovery brief 04 B; kit probe G4, G5), helper "safety". These three checks used to pass blank answers ({})
// and a plan with no session on record, and expected "discharged". A blank is no longer read as "No", and finishing now
// needs the last phase's own checks met, so the plan below has three in-limit session days with morning answers and the
// answers are given explicitly. The blank-form and no-evidence cases are asserted as NOT discharged.
const DAYMS = 864e5, T0 = 20 * DAYMS;
const c = COND.lbp, done = { ...p, phase: c.phases.length - 1, phaseStartedAt: T0, psfs: [{ at: T0 + 24 * DAYMS, score: 9 }], sane: [{ at: T0 + 24 * DAYMS, value: 95 }], groc: [{ at: T0 + 24 * DAYMS, value: 5 }], // 27 Dec 2026: dated, as the app saves them; a rating with no date is not used
  checkins: [22, 23, 24].map(d => ({ at: T0 + d * DAYMS, during: 1, after: 1, nextMorning: 1 })) };
const allNo = qs => Object.fromEntries(qs.map((_, i) => [i, false])), itemsNo = Object.fromEntries(DISCHARGE_ITEMS.map(i => [i.id, false]));
const dq = dischargeQuestions(c);
const flagAns = Object.fromEntries(dq.map((f, i) => [i, /trouble passing urine/.test(f.q)]));
const NOW = T0 + 25 * DAYMS; // past the last phase's minimum weeks
check('RF-10 a red flag at discharge stops it', dischargeResult(c, done, flagAns, {}, NOW).status === 'stop');
check('RF-10 a red flag stops it even with every other row blank', dischargeResult(c, done, { [dq.findIndex(f => /trouble passing urine/.test(f.q))]: true }, {}, NOW).status === 'stop');
check('RF-10 an open readiness item keeps the programme open, with advice', (() => { const r = dischargeResult(c, done, allNo(dq), { ...itemsNo, fear: true }, NOW); return r.status === 'notYet' && r.items.length === 1 && r.items[0].advice; })());
check('RF-10 all clear → discharged with the final outcome scores', (() => { const r = dischargeResult(c, done, allNo(dq), itemsNo, NOW); return r.status === 'discharged' && r.summary.psfs === 9 && r.summary.sane === 95 && r.summary.at === NOW; })());
check('RF-10 a blank form is never a finish', dischargeResult(c, done, {}, {}, NOW).status === 'incomplete');
check('RF-10 explicit "No" answers with no session on record are not a finish', dischargeResult(c, { ...done, checkins: [] }, allNo(dq), itemsNo, NOW).status === 'blocked');
check('RF-10 four readiness items, each with advice', DISCHARGE_ITEMS.length === 4 && DISCHARGE_ITEMS.every(i => i.q.endsWith('?') && i.advice));

// Wording rule while unregistered: no diagnose/treat/cure claims in the new text.
const text = JSON.stringify([newItems, SESSION_STOP, DISCHARGE_ITEMS, ageGate(15), R.FLARE_ADVICE]);
check('no diagnose / treat / cure wording in the new items', !/\b(diagnos(e|is)|treat(s|ment)?|cure)\b/i.test(text.replace(/diagnosed/g, '')));
console.log(fails ? `${fails} FAILED` : 'rehab-redflags: all pass'); if (fails) process.exit(1);
