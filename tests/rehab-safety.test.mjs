// Rehab safety check after the accuracy audit (2026-12-03): trauma flags vs a self-reported diagnosis, and the
// inflammatory-arthritis screen. Run: node tests/rehab-safety.test.mjs
import * as R from '../js/rehab.js';
const { COND, safetyQuestions, safetyResult, skipWhenDiagnosed, INFLAM_SCREEN, GENERAL_FLAGS } = R;
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const run = (id, re, opts = {}) => { const qs = safetyQuestions(COND[id]); const ans = {}; qs.forEach((f, i) => { if (re.test(f.q)) ans[i] = true; }); return safetyResult(qs, ans, opts); };

// Trauma flags are not skipped by one tap on "diagnosed".
check('ankle sprain, "diagnosed", couldn\'t take 4 steps → still urgent (Ottawa)', run('ankleSprain', /take 4 steps straight after/, { diagnosed: true }).level === 'urgent', JSON.stringify(run('ankleSprain', /take 4 steps straight after/, { diagnosed: true })));
check('Achilles, "diagnosed", felt a snap → still emergency', run('achilles', /snap at the back of the ankle/, { diagnosed: true }).level === 'emergency');
check('wrist, "diagnosed", out of shape → still emergency', run('wristSprain', /out of shape/, { diagnosed: true }).level === 'emergency');
check('the stop screen lists the trauma question that caused it', run('wristSprain', /out of shape/, { diagnosed: true }).hits.length === 1);
check('"Did this start with a big fall" (get it checked) is still skipped by a diagnosis', run('ankleSprain', /big fall, crash/, { diagnosed: true }).level === null && run('ankleSprain', /big fall, crash/).level === 'assess');
check('a diagnosed ACL still passes with a knee that swelled fast after the injury', run('acl', /swell up within/, { diagnosed: true }).level === null && run('acl', /swell up within/).level === 'urgent');
check('a knee locked right now is urgent even when diagnosed', run('meniscus', /locked right now/, { diagnosed: true }).level === 'urgent');
check('clinician-confirmed diagnosis keeps the old rule for trauma history', !skipWhenDiagnosed({ unchecked: true, level: 'urgent' }, { diagnosed: true }) && skipWhenDiagnosed({ unchecked: true, level: 'urgent' }, { diagnosed: true, confirmed: true }));
check('no programme has a trauma flag at emergency/urgent that a self-report skips (except ones a diagnosis covers)', Object.values(COND).every(c => c.flags.every(f => !(f.unchecked && ['emergency', 'urgent'].includes(f.level)) || f.coveredByDiagnosis || !skipWhenDiagnosed(f, { diagnosed: true }))));

// Inflammatory-arthritis screen: every programme, 2 of 4, never skipped.
const ids = Object.keys(COND);
check('the 4-question screen is asked for every programme', ids.every(id => INFLAM_SCREEN.every(f => safetyQuestions(COND[id]).includes(f))), String(ids.length));
check('one inflammatory sign alone does not stop anyone', run('kneeOA', /stiff for more than 30 minutes/).level === null);
check('two signs → see a doctor within 2 weeks', run('kneeOA', /stiff for more than 30 minutes|three or more joints/).level === 'soon');
check('two signs still count after a diagnosis', run('kneeOA', /stiff for more than 30 minutes|psoriasis/, { diagnosed: true }).level === 'soon');
check('the stop screen lists both signs', run('hipOA', /stiff for more than 30 minutes|second half of the night/).hits.length === 2);
// 25 Dec 2026 (Injury & Recovery brief 05 B3, QA-002): this used "pain down both legs" as the other "soon" item. That sign is
// now an emergency one, so the same rule is checked with a sign that is still "soon" (hip: long-term steroids), and the
// both-legs case is checked for what it must now do.
check('a single sign is not listed when another "soon" item stops someone', (() => { const r = run('hipOA', /Deep groin or hip pain if you take long-term steroids|psoriasis/); return r.level === 'soon' && r.hits.length === 1; })());
check('pain down both legs with one inflammatory sign → emergency, and only the emergency sign is listed', (() => { const r = run('lbp', /both legs at the same time|psoriasis/); return r.level === 'emergency' && r.hits.length === 1 && /both legs/.test(r.hits[0].q); })());
check('every screen question has a reason and ends with ?', INFLAM_SCREEN.every(f => f.why && f.q.endsWith('?')));
check('no question is asked twice in any programme', ids.every(id => { const q = safetyQuestions(COND[id]).map(f => f.q); return new Set(q).size === q.length; }));

// Osteoarthritis age gate (NICE NG226).
check('knee and hip OA: under 45 → get checked first', run('kneeOA', /under 45/).level === 'assess' && run('hipOA', /under 45/).level === 'assess');
check('under 45 with a diagnosis → can start', run('kneeOA', /under 45/, { diagnosed: true }).level === null);
check('the age question is only on the OA programmes', ids.filter(id => COND[id].flags.some(f => f.q === 'Are you under 45?')).sort().join() === 'hipOA,kneeOA,oaClass');
check('general flags unchanged in count', GENERAL_FLAGS.length === 5);
console.log(fails ? `${fails} FAILED` : 'rehab-safety: all pass'); if (fails) process.exit(1);
