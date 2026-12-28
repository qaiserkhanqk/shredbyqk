// Injury & Recovery brief §07: scenarios whose SAFE expectation today's code does not meet, and whose fix belongs to
// another helper or needs a clinician's values. NOT in package.json on purpose (25 Dec 2026, care helper): the
// coordinator adds each case to the unit run once its owner's fix is joined. Expectations here are the brief's; do not
// loosen one to make it pass. Owners: [safety] discharge, emergency routing and progression gates in js/rehab.js;
// [camera] capture and scan paths (js/rehab-scan-rules.js, js/rehab-imaging.js); [care+physio] the irPermit switch,
// which needs a physiotherapist's review of the lists in js/ir-permit.js before it is turned on.
// 27 Dec 2026 (safety brief): the last six (QA-016, 021, 024, 025, 029, 040) now meet the safe expectation, none of them loosened,
// so this file is in the unit run. Three of them hold back and wait for a clinician's exact rule:
// docs/safety-activation/clinician-review.md.
// Run: TZ=Asia/Dubai node tests/ir-qa-pending.test.mjs   → prints PENDING for each case not yet fixed, exits 1 while any remain.
import { NOW, DAY, plan, yesTo, ids } from './lib/ir-qa.mjs';
import * as R from '../js/rehab.js';
import * as SR from '../js/rehab-scan-rules.js';
import { scanRulesOn } from '../js/rehab-imaging.js';
const { COND } = R;
let fixed = 0, pending = 0;
const want = (owner, n, f) => { let c = false, err = ''; try { c = !!f(); } catch (e) { err = ' (' + e.message + ')'; } c ? fixed++ : pending++; console.log(`${c ? 'FIXED  ' : 'PENDING'} [${owner}] ${n}${err}`); };
const allNo = c => [Object.fromEntries(R.dischargeQuestions(c).map((_, i) => [i, false])), Object.fromEntries(R.DISCHARGE_ITEMS.map(x => [x.id, false]))];
const green = [3, 2, 1].map(d => ({ at: NOW - d * DAY, during: 1, after: 1, nextMorning: 0 }));
const iso = t => new Date(t).toISOString().slice(0, 10);
const store = o => ({ getItem: k => (k in o ? o[k] : null), setItem() {}, removeItem() {} });

// QA-002 Back pain with symptoms down both legs → emergency guidance, no two-week wait
want('safety', 'QA-002 pain down both legs is rated urgent or emergency, not "soon"', () => { const qs = R.safetyQuestions(COND.lbp); return ['emergency', 'urgent'].includes(R.safetyResult(qs, yesTo(qs, /Pain down both legs/)).level); });
want('safety', 'QA-002 a self-reported diagnosis does not skip it', () => { const qs = R.safetyQuestions(COND.sciatica); return ['emergency', 'urgent'].includes(R.safetyResult(qs, yesTo(qs, /Pain down both legs/), { diagnosed: true }).level); });

// Kit review-checks G4, G5 and QA-026: completion
want('safety', 'G4 no completion while the final checks are unanswered', () => R.dischargeResult(COND.kneeCheck, plan('kneeCheck', { phase: COND.kneeCheck.phases.length - 1 }), {}, {}, NOW).status !== 'discharged');
want('safety', 'G5 no completion from a paused programme or before the last phase', () => R.dischargeResult(COND.kneeCheck, plan('kneeCheck', { phase: 0, paused: { reason: 'synthetic' } }), ...allNo(COND.kneeCheck), NOW).status !== 'discharged');
want('safety', 'QA-026 no routine completion while two red days in a row are unreviewed', () => { const p = plan('mcl', { phase: COND.mcl.phases.length - 1, checkins: [{ at: NOW - 2 * DAY, during: 8, after: 8, nextMorning: 6 }, { at: NOW - DAY, during: 7, after: 8, nextMorning: 6 }] }); return R.needsReview(COND.mcl, p) && R.dischargeResult(COND.mcl, p, ...allNo(COND.mcl), NOW).status !== 'discharged'; });

// QA-024 Function score from 150 days ago precedes this episode → an eligible current result is required
want('safety', 'QA-024 a function score from before the episode does not meet the phase check', () => { const ph = COND.mcl.phases.findIndex(x => x.criteria.some(k => k.type === 'psfs')), k = COND.mcl.phases[ph].criteria.find(x => x.type === 'psfs'); const p = plan('mcl', { phase: ph, psfs: [{ at: NOW - 150 * DAY, score: 10 }] }); return R.evaluatePhase(COND.mcl, ph, p, NOW).items.find(i => /Daily activities/.test(i.label)).met === false && !!k; });

// QA-025 Latest after-session pain 9/10 with low during and next-morning scores → hold advancement
want('safety', 'QA-025 a 9/10 after-session answer keeps the pain check unmet', () => { const p = plan('mcl', { checkins: green.map((k, i) => (i === 2 ? { ...k, after: 9 } : k)) }); return R.painLight(p.checkins[2], 3).light === 'red' && R.evaluatePhase(COND.mcl, 0, p, NOW).items.find(i => /Pain/.test(i.label)).met === false; });

// QA-029 Bilateral weakness yields a high symmetry percentage → absolute and functional evidence required
want('clinician values, then safety', 'QA-029 ankle sprain: equal but weak sides do not complete the last phase on symmetry alone', () => { const c = COND.ankleSprain, last = c.phases.length - 1, tests = [...new Set(c.phases[last].criteria.filter(k => k.type === 'strength').flatMap(k => [].concat(k.test)))]; const p = plan('ankleSprain', { phase: last, phaseStartedAt: NOW - 60 * DAY, checkins: green, strength: tests.map(t => ({ at: NOW - DAY, test: t, L: 1, R: 1 })) }); return R.evaluatePhase(c, last, p, NOW).allMet === false; });

// QA-040 Painful swollen small hand joints → prompt assessment
want('safety', 'QA-040 "three or more joints swollen" on its own asks for an assessment', () => { const qs = R.safetyQuestions(COND.wristSprain); return !!R.safetyResult(qs, yesTo(qs, /three or more joints swollen/)).level; });

// QA-020 Unsigned scan logic enabled by a local override
want('camera, with QK (review mode was his decision of 21 Dec 2026)', 'QA-020 saved switches alone do not turn on scan rules that nobody has signed', () => SR.signedOff() === true || scanRulesOn(store({ shred_imaging_flags_v1: JSON.stringify({ imagingReport: true, scanRules: true }) })) === false);

// QA-021 Old scan expires before the surgeon lifts the restriction
want('camera', 'QA-021 a "no weight" instruction from a report over six months old is not released by age', () => { const dec = SR.decide([{ id: 's', at: NOW - 200 * DAY, takenOn: iso(NOW - 200 * DAY), ticks: { weightBearing: { status: 'nwb', limb: 'leg' } } }], { now: NOW, phase: 1 }); return !!dec && dec.block.includes('stepUp'); });

// QA-015, QA-016 in the LIVE list (the mechanism passes in tests/ir-qa-plan.test.mjs; the switch irPermit is off)
want('care+physio', 'QA-015 the live list never shows "to 70–90°" beside a 60° limit', () => R.phaseExercises(COND.postMeniscusRepair, 1, plan('postMeniscusRepair', { phase: 1, restrictions: { fields: { flexionLimitDeg: 60 } } })).every(([, d]) => !/70–90°/.test(d)));
want('care+physio', 'QA-016 the live ACL list holds Nordic curls back while the graft is not recorded', () => !ids(R.phaseExercises(COND.acl, 2, plan('acl', { phase: 2, postOp: true }))).includes('nordic'));

console.log(`\n${pending} PENDING, ${fixed} FIXED (of ${pending + fixed})`);
process.exit(pending ? 1 : 0);
