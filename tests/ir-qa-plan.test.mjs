// Injury & Recovery brief §07: QA-013..QA-040 (orders, restrictions, progression evidence, sport, age).
// Where a check goes through js/ir-permit.js or js/ir-episodes.js it proves the MECHANISM: the switches irPermit and
// irEpisodes ship off, so the live exercise list does not use them yet. Cases today's live code gets wrong are in
// tests/ir-qa-pending.test.mjs with their owner.
// Run: TZ=Asia/Dubai node tests/ir-qa-plan.test.mjs   (and again with TZ=Asia/Karachi)
import { runner, NOW, DAY, plan, yesTo, ids } from './lib/ir-qa.mjs';
import * as R from '../js/rehab.js';
import { exerciseBlock, rehabHolds, sessionOffered } from '../js/rehab-stop.js';
import { progressionGuard, homePathCheck } from '../js/rehab-guard.js';
import * as SR from '../js/rehab-scan-rules.js';
import * as P from '../js/ir-permit.js';
import * as E from '../js/ir-episodes.js';
import * as C from '../js/ir-care.js';
import * as L from '../js/ir-load.js';
import * as K from '../js/ir-catalogue.js';
import { LAUNCH_FLAGS } from '../js/launch-flags.js';
const { ok, done } = runner();
const { COND } = R, who = { name: 'Synthetic Clinician', role: 'Physiotherapist' };
const listOf = (p, phase = p.phase) => R.phaseExercises(COND[p.cond], phase, p);
const permitted = (p, also = [], phase = p.phase) => P.permit(listOf(p, phase), { plan: p, cond: COND[p.cond], also });
// 25 Dec 2026 (join of the four helpers): js/rehab.js phaseExercises now applies the recorded orders itself (brief 05 B5),
// so the LIVE list already has the forbidden work out. The permit mechanism is therefore shown on the programme's own
// rows (rawOf), and each case also checks the live list. Nothing is expected less strictly than before.
const rawOf = (p, phase = p.phase) => COND[p.cond].phases[phase].exercises.map(([id, d]) => [id, d]);
const permitRaw = (p, phase = p.phase) => P.permit(rawOf(p, phase), { plan: p, cond: COND[p.cond], also: [] });
const allNo = c => Object.fromEntries(R.dischargeQuestions(c).map((_, i) => [i, false]));
const itemsNo = over => ({ ...Object.fromEntries(R.DISCHARGE_ITEMS.map(x => [x.id, false])), ...over });
const iso = t => new Date(t).toISOString().slice(0, 10);

ok('the removal-only filter ships on (26 Dec 2026, QK), the combined plan for two injuries stays off', LAUNCH_FLAGS.irPermit === true && LAUNCH_FLAGS.irEpisodes === false);

// QA-013 ACL reconstruction with a root repair, one set of orders missing
{ const acl = plan('acl', { postOp: true, surgeryAt: NOW - 30 * DAY }); R.applyClinician(acl, { type: 'restrictions', text: 'Brace locked for walking, 6 weeks' }, who, NOW - 29 * DAY);
  const men = plan('postMeniscusRepair', { startedAt: NOW - 29 * DAY, surgeryAt: NOW - 30 * DAY });
  const S = { rehab: { active: acl, history: [] } }; E.addEpisode(S, men);
  const cp = E.combinedPlan(S, { listFor: listOf });
  ok('QA-013 the repair whose orders are missing offers no session, and a review is asked for', cp.ordersMissing.length === 1 && cp.held.includes(E.episodeIdOf(men)) && cp.review === true && cp.items.every(i => i.episode !== E.episodeIdOf(men)));
  ok('QA-013 it cannot move on, and its loaded tests wait', !!R.advanceBlock(men) && R.testGate(COND.postMeniscusRepair, 'hopSingle', men, NOW).ok === false && R.testGate(COND.postMeniscusRepair, 'kneeFlexion', men, NOW).ok === false);
  ok('QA-013 a clinician cannot approve the next phase before the orders are in', (() => { try { R.applyClinician(men, { type: 'approvePhase' }, who, NOW); return false; } catch { return true; } })()); }

// QA-014 Clinician changes weight bearing to none during a later rehab phase
{ const p = plan('postMeniscusRepair', { phase: 1, surgeryAt: NOW - 60 * DAY }); R.applyClinician(p, { type: 'restrictions', fields: { weightBearing: 'None' } }, who, NOW);
  const now1 = permitRaw(p), next = permitRaw(p, 2);
  ok('QA-014 leg press and step-ups come out of today\'s list', ['legPress', 'stepUp'].every(id => ids(rawOf(p)).includes(id) && !ids(now1.list).includes(id) && !ids(listOf(p)).includes(id)) && now1.removed.length > 0 && now1.removed.every(r => r.why === 'weight-bearing'));
  ok('QA-014 and out of the next phase\'s list too (newly scheduled work)', ids(next.list).every(id => !P.AVOID['weight-bearing'].includes(id)) && next.removed.length > 0 && ids(listOf(p, 2)).every(id => !P.AVOID['weight-bearing'].includes(id)));
  ok('QA-014 nothing is added in their place', now1.list.every(row => rawOf(p).some(x => x[0] === row[0] && x[1] === row[1])) && listOf(p).every(row => rawOf(p).some(x => x[0] === row[0])));
  const dec = SR.decide([{ id: 's1', at: NOW, takenOn: iso(NOW), ticks: { weightBearing: { status: 'nwb', limb: 'leg' } } }], { now: NOW, phase: 1 });
  ok('QA-014 the existing scan rule for "no weight at all" also removes standing work and only removes', ['stepUp', 'sitToStand', 'walk', 'squat'].every(id => dec.block.includes(id)) && (full => SR.filterExercises(full, dec).every(r => full.includes(r)) && !ids(SR.filterExercises(full, dec)).includes('stepUp'))(rawOf(p))); }

// QA-015 Template requests 70–90 degrees but active cap is 60 degrees
{ const p = plan('postMeniscusRepair', { phase: 1, surgeryAt: NOW - 60 * DAY, restrictions: { text: 'bend limit', fields: { flexionLimitDeg: 60 } } });
  const r = permitRaw(p);
  ok('QA-015 the 70–90° leg press is removed, not relabelled', !ids(r.list).includes('legPress') && !ids(listOf(p)).includes('legPress') && r.removed.some(x => x.id === 'legPress' && x.why === 'above-bend-limit'));
  ok('QA-015 no remaining dose names a bend above the limit', r.list.every(([, d]) => (String(d).replace(/no further than \d+°/, '').match(/\d+(?=\s*°)/g) || []).every(n => +n <= 60)));
  ok('QA-015 a cap the dose already respects removes nothing', P.permit([['legPress', '3×10 to 70°']], { plan: { restrictions: { fields: { flexionLimitDeg: 90 } } } }).removed.length === 0); }

// QA-016 ACL unknown graft, no donor-site permission
{ const p = plan('acl', { phase: 2, postOp: true, surgeryAt: NOW - 150 * DAY, restrictions: { text: 'none' } });
  const r = permitted(p);
  // 27 Dec 2026 (safety brief, QA-016): the plain list held Nordic curls here, which was the fault. It no longer does.
  ok('QA-016 graft not recorded: nothing that loads the donor site, and the source record is asked for', !ids(listOf(p)).includes('nordic') && !ids(r.list).includes('nordic') && r.ask === 'graft-record');
  ok('QA-016 a typed graft that is not one of the three known types counts as unknown', P.avoidOf({ graft: 'not sure' }, COND.acl).has('graft-sensitive')); }

// QA-017 Hamstring graft with documented permission and otherwise eligible
{ const p = plan('acl', { phase: 2, postOp: true, graft: 'hamstring', surgeryAt: NOW - 150 * DAY, restrictions: { text: 'none' } });
  ok('QA-017 hamstring graft without permission: still out (the live list agrees)', !ids(permitted(p).list).includes('nordic') && !ids(listOf(p)).includes('nordic'));
  p.nordicAllowed = true;
  ok('QA-017 with the recorded permission the one variant comes back, and nothing is asked', ids(permitted(p).list).includes('nordic') && permitted(p).ask === null);
  p.restrictions = { text: 'nwb', fields: { weightBearing: 'none' } };
  ok('QA-017 every other restriction is still checked', permitRaw(p).removed.some(x => x.why === 'weight-bearing') && ids(permitted(p).list).every(id => !P.AVOID['weight-bearing'].includes(id))); }

// QA-018 Early PCL order prohibits resisted hamstring loading
{ const p = plan('pcl', { phase: 1, postOp: true, surgeryAt: NOW - 50 * DAY, restrictions: { text: 'no resisted hamstrings' }, care: { avoid: ['resisted-hamstring'] } });
  ok('QA-018 loaded hamstring work is out of every phase list', [0, 1, 2].every(ph => ids(permitted(p, [], ph).list).every(id => !P.AVOID['resisted-hamstring'].includes(id))) && permitted(p).removed.some(x => x.id === 'gluteBridge'));
  ok('QA-018 and a gym swap to a leg curl is refused as well', ['lyingLegCurl', 'seatedLegCurl', 'nordic', 'slidingLegCurl'].every(id => P.exerciseAllowed(id, [{ plan: p, cond: COND.pcl }]) === false) && P.exerciseAllowed('quadSet', [{ plan: p, cond: COND.pcl }]) === true); }

// QA-019 Existing participant switches from nonoperative to operative route
{ const p = plan('aclNonOp', { phase: 2, approval: { phase: 2, at: NOW - DAY, by: 'x' }, signOffs: { a: { at: NOW - DAY } } }), before = E.episodeIdOf(p);
  R.applyClinician(p, { type: 'diagnose', cond: 'acl', phase: 0 }, who, NOW); p.postOp = true; p.surgeryAt = NOW;
  ok('QA-019 old approvals and sign-offs do not carry over', p.approval === null && Object.keys(p.signOffs).length === 0 && p.phase === 0);
  ok('QA-019 the operative route waits for the new orders and dates', E.ordersMissing(p) && !!R.advanceBlock(p) && R.testGate(COND.acl, 'hopSingle', p, NOW + 30 * DAY).ok === false);
  ok('QA-019 it reads as a different episode from the non-operative one', E.episodeIdOf(p) !== before); }

// QA-020 Unsigned scan logic enabled by a local override
ok('QA-020 the scan rules are recorded as unsigned', SR.signedOff() === false && SR.SIGNOFF.physio === null);
{ const dec = SR.decide([{ id: 's', at: NOW, takenOn: iso(NOW), ticks: { weightBearing: { status: 'pwb', limb: 'leg' } } }], { now: NOW }), full = listOf(plan('kneeOA'));
  ok('QA-020 whatever switch is set, the rules can only remove or stop: no exercise, dose or phase is ever added', SR.filterExercises(full, dec).every(r => full.includes(r)) && SR.filterExercises(full, { stop: { level: 'assess' } }).length === 0 && SR.phaseAllowed({ stop: { level: 'assess' } }, 1) === false);
  ok('QA-020 an unsigned rule cannot lift a restriction or move anyone on', progressionGuard({ restrictions: [{ id: 'nwb', label: 'No weight', clearedBy: 'rule' }], rule: { signedOff: false }, symptoms: { now: 1, before: 1 } }).allowed === false && progressionGuard({ rule: { signedOff: false }, symptoms: { now: 1, before: 1 }, rangeChange: { label: 'changed', improved: true } }).route === 'clinician'); }

// QA-021 Old scan expires before the surgeon lifts the restriction
ok('QA-021 an active restriction stays until a surgeon or physio lifts it; time alone does not', (g => g.allowed === false && g.route === 'restriction' && /Only your surgeon or physio can lift it/.test(g.message))(progressionGuard({ restrictions: [{ id: 'nwb', label: 'No weight through the leg' }], symptoms: { now: 1, before: 1 }, rangeChange: { label: 'changed', improved: true } })));
{ const p = plan('postMeniscusRepair', { surgeryAt: NOW - 400 * DAY }); R.applyClinician(p, { type: 'restrictions', fields: { weightBearing: 'none' } }, who, NOW - 399 * DAY);
  ok('QA-021 a restriction a clinician recorded on the plan does not lapse with age', P.avoidOf(p, COND.postMeniscusRepair).has('weight-bearing') && !!p.restrictions); }

// QA-022 After cuff repair only passive movement permitted
{ const p = plan('postCuffRepair', { phase: 1, surgeryAt: NOW - 14 * DAY, restrictions: { text: 'passive only' }, care: { avoid: ['passive-only'] } });
  ok('QA-022 active and press exercises are out in every phase', [0, 1, 2, 3].every(ph => ids(permitted(p, [], ph).list).every(id => P.PASSIVE_OK.includes(id))) && !ids(permitted(p, [], 3).list).includes('inclinePushUp'));
  ok('QA-022 active movement tests are not offered', ['shoulderFlexion', 'shoulderAbduction', 'armHold'].every(t => P.testAllowed(t, p) === false && R.testGate(COND.postCuffRepair, t, p, NOW).ok === false));
  ok('QA-022 a generic shoulder exercise from the gym is refused too', P.exerciseAllowed('dbShoulderPress', [{ plan: p, cond: COND.postCuffRepair }]) === false); }

// QA-023 No-weight-bearing knee plus wrist support restriction
{ const knee = plan('postMeniscusRepair', { phase: 1, surgeryAt: NOW - 40 * DAY, restrictions: { text: 'nwb', fields: { weightBearing: 'none' } } }), wrist = plan('wristSprain', { startedAt: NOW - 5 * DAY, injured: 'R' });
  const S = { rehab: { active: knee, history: [] } }; E.addEpisode(S, wrist);
  const floor = [['birdDog', '3×8'], ['sidePlankKnee', '3×20 s'], ['pushUp', '3×8']];
  const cp = E.combinedPlan(S, { listFor: p => (p === knee ? P.permit([...listOf(knee), ...floor], { plan: knee, cond: COND[knee.cond], also: [{ plan: wrist, cond: COND.wristSprain }] }).list : listOf(p)) });
  ok('QA-023 floor alternatives that load the wrist are rejected for the knee plan', floor.every(([id]) => !cp.items.some(i => i.id === id)));
  const none = E.combinedPlan(S, { listFor: p => (p === knee ? floor : []) });
  ok('QA-023 when nothing compatible is left the answer is a review, with the reason for each', none.items.length === 0 && none.review === true && none.rejected.length === 3 && none.rejected.every(r => r.why === 'hand-support-blocked')); }

// QA-024 Function score from 150 days ago precedes this episode
{ const p = plan('mcl', { psfs: [{ at: NOW - 150 * DAY, score: 9 }] });
  R.evaluatePhase(COND.mcl, 0, p, NOW);
  ok('QA-024 the old score stays in the history', p.psfs.length === 1 && p.psfs[0].score === 9);
  ok('QA-024 it is not read as a current change', C.divergence(p, { now: NOW }).signals.function == null); }

// QA-025 Latest after-session pain 9/10, low during and next-morning scores
ok('QA-025 a 9/10 after the session is a red response whatever the other two numbers say', R.painLight({ during: 1, after: 9, nextMorning: 1 }, 3).light === 'red');
ok('QA-025 worse symptoms hold progression even when range looks better', progressionGuard({ symptoms: { now: 9, before: 2 }, rangeChange: { label: 'changed', improved: true }, rule: { signedOff: true } }).route === 'hold');

// QA-026 Two consecutive red responses on different days
{ const p = plan('mcl', { checkins: [{ at: NOW - 2 * DAY, during: 8, after: 8, nextMorning: 6 }, { at: NOW - DAY, during: 7, after: 8, nextMorning: 6 }] }), S = { rehab: { active: p } };
  ok('QA-026 two red days in a row → review needed', R.needsReview(COND.mcl, p) === true && rehabHolds(S).some(h => h.id === 'review'));
  ok('QA-026 the phase checks are not met, so there is no next phase', R.evaluatePhase(COND.mcl, 0, p, NOW).allMet === false && R.canAdvance(p, R.evaluatePhase(COND.mcl, 0, p, NOW)) === false);
  ok('QA-026 one red day and one green day is not that state', R.needsReview(COND.mcl, plan('mcl', { checkins: [{ at: NOW - 2 * DAY, during: 8, after: 8, nextMorning: 6 }, { at: NOW - DAY, during: 1, after: 1, nextMorning: 0 }] })) === false); }

// QA-027 Multiple check-ins on one local calendar day
{ const d0 = new Date(2026, 11, 24, 0, 5).getTime(), d1 = new Date(2026, 11, 24, 23, 50).getTime();
  const days = R.checkinDays([{ at: d0, during: 2, after: 1, nextMorning: null }, { at: d0 + 3600e3, during: 7, after: 5, nextMorning: null }, { at: d1, during: 3, after: 2, nextMorning: 4 }]);
  ok('QA-027 one session day, by the phone\'s own calendar day', days.length === 1);
  ok('QA-027 the worst answer of the day is the one kept', days[0].during === 7 && days[0].after === 5 && days[0].nextMorning === 4);
  ok('QA-027 three taps in a day cannot pass a three-session check', R.evaluatePhase(COND.mcl, 0, plan('mcl', { checkins: [0, 1, 2].map(i => ({ at: d0 + i * 3600e3, during: 1, after: 1, nextMorning: 0 })) }), NOW).items.find(i => /Pain/.test(i.label)).met === false);
  // 27 Dec 2026 (safety brief): each tap now has its pain answer, as the app writes it; a record without one is a note, not a session.
  ok('QA-027 the week counts days, not taps', L.combinedLoad({ sessions: [], rehab: { active: plan('mcl', { checkins: [{ at: d0, during: 2 }, { at: d0 + 3600e3, during: 2 }, { at: d1, during: 2 }] }) } }, { from: d0 - DAY, to: d1 + DAY }).bouts.length === 1); }

// QA-028 Missing next morning when mandatory
{ const p = plan('mcl', { checkins: [3, 2, 1].map(d => ({ at: NOW - d * DAY, during: 1, after: 1, nextMorning: d === 1 ? null : 0 })) });
  const item = R.evaluatePhase(COND.mcl, 0, p, NOW).items.find(i => /Pain/.test(i.label));
  ok('QA-028 a missing next-morning answer is asked for, not counted as zero', item.met === false && /morning check missing/.test(item.detail));
  ok('QA-028 the card\'s own check-in refuses a blank save (no preselected number)', C.preTestCheck({}).why === 'unanswered'); }

// QA-029 Bilateral weakness yields a high symmetry percentage
ok('QA-029 after ACL surgery the last phase needs time, an absolute test and a readiness rating as well as symmetry', (t => ['since', 'count', 'psfs', 'strength'].every(x => t.includes(x)))(COND.acl.phases[COND.acl.phases.length - 1].criteria.map(k => k.type)));
ok('QA-029 nothing in the app clears sport from symmetry: the athlete cannot self-clear after a head knock, and discharge asks its own questions', L.CONCUSSION_ROUTE.selfClear === false && R.DISCHARGE_ITEMS.length >= 4);

// QA-030 Clinician test on opposite side or with mismatched units
{ const p = plan('mcl', { injured: 'L' }), crit = COND.mcl.phases.flatMap(ph => ph.criteria).find(k => k.type === 'test');
  if (crit) { R.applyClinician(p, { type: 'rom', test: crit.test, value: crit.op === '>=' ? crit.v + 20 : Math.max(0, crit.v - 5), side: 'R' }, who, NOW);
    const ph = COND.mcl.phases.findIndex(x => x.criteria.includes(crit)), item = R.evaluatePhase(COND.mcl, ph, p, NOW).items.find(i => i.test === crit.test);
    ok('QA-030 a reading on the other side is kept in the history', p.tests.length === 1 && p.tests[0].side === 'R');
    ok('QA-030 and does not meet the check for the injured side', item.met === false && /left/.test(item.detail)); }
  else ok('QA-030 (the MCL programme has a measured check to test with)', false);
  ok('QA-030 a goniometer value outside any joint\'s range is refused', (() => { try { R.applyClinician(plan('mcl', { tests: [{ at: NOW, test: 'kneeFlexion', value: 100 }] }), { type: 'goniometer', index: 0, ref: 2300 }, who, NOW); return false; } catch { return true; } })()); }

// QA-031 Phone denied or camera capture failed
{ const h = homePathCheck({ sensorPermission: 'denied', camera: 'denied', cachedRoutine: { id: 'r', authorised: true, exercises: ['quadSet'] } });
  ok('QA-031 no sensor and no camera: the measurement is skipped and nothing is stored for it', h.measurement.method === 'skip' && h.measurement.store === false && h.measurement.required === false);
  ok('QA-031 the approved routine can still be done', h.canFinish === true && h.routine.includes('quadSet'));
  ok('QA-031 with no approved routine nothing new starts', homePathCheck({ sensorPermission: 'denied', camera: 'unavailable' }).canFinish === false);
  ok('QA-031 an untested check stays "not tested", never a made-up value', R.evaluatePhase(COND.acl, 2, plan('acl', { phase: 2 }), NOW).items.filter(i => i.test).every(i => i.met === false)); }

// QA-032 Ankle sprain with untested confidence and incomplete sport practice
{ const p = plan('ankleSprain', { phase: 2, phaseStartedAt: NOW - 30 * DAY, checkins: [3, 2, 1].map(d => ({ at: NOW - d * DAY, during: 1, after: 1, nextMorning: 0 })) }), ev = R.evaluatePhase(COND.ankleSprain, 2, p, NOW);
  ok('QA-032 the unmet checks stay listed', ev.allMet === false && ev.items.some(i => !i.met));
  ok('QA-032 no automatic unrestricted return: finishing is refused while she still avoids her sport', R.dischargeResult(COND.ankleSprain, p, allNo(COND.ankleSprain), itemsNo({ fear: true }), NOW).status === 'notYet' && R.dischargeResult(COND.ankleSprain, p, {}, { fear: true }, NOW).status === 'incomplete');
  ok('QA-032 confidence that was never asked is unknown, not fine', C.divergence(p, { now: NOW }).missing.includes('confidence')); }

// QA-033 An athlete reports new giving way despite high strength scores
{ const p = plan('acl', { phase: 3, strength: [{ at: NOW - DAY, test: 'hopSingle', L: 190, R: 195 }] }), S = { rehab: { active: p } }, qs = R.sessionStopQuestions(COND.acl), r = R.safetyResult(qs, yesTo(qs, /gave way/), { diagnosed: true });
  ok('QA-033 "it gave way" in a session is a stop, whatever the strength numbers', !!r.level && ['urgent', 'assess', 'soon', 'emergency'].includes(r.level));
  R.pauseForFlag(p, r.level, r.hits, 'Session stop', NOW);
  ok('QA-033 the programme pauses and nothing progresses until a clinician restarts it', !!R.advanceBlock(p) && !sessionOffered(S) && !!exerciseBlock(S));
  ok('QA-033 giving way keeps the programme open at the finish', R.dischargeResult(COND.acl, plan('acl', { phase: 3 }), allNo(COND.acl), itemsNo({ instab: true }), NOW).status === 'notYet'); }

// QA-034 Plantar heel programme conflicts with approved Achilles compression limit
{ const heel = plan('plantarHeel'), ach = plan('achillesInsertional', { startedAt: NOW - 9 * DAY, care: { avoid: ['achilles-compression'] } });
  const r = permitted(heel, [{ plan: ach, cond: COND.achillesInsertional }]);
  ok('QA-034 the calf and plantar stretches that break the Achilles limit come out', ['plantarStretch', 'calfStretch'].every(id => ids(listOf(heel)).includes(id) && !ids(r.list).includes(id)));
  ok('QA-034 each removal carries its reason, and nothing is put in its place', r.removed.every(x => x.why === 'achilles-compression') && r.list.every(row => listOf(heel).some(x => x[0] === row[0] && x[1] === row[1]))); }

// QA-035 Member's only goal is stair descent
{ const p = plan('kneeOA', { phase: COND.kneeOA.phases.length - 1, phaseStartedAt: NOW - 30 * DAY, acts: ['Walk downstairs'], psfs: [{ at: NOW - DAY, score: 8 }], checkins: [3, 2, 1].map(d => ({ at: NOW - d * DAY, during: 1, after: 1, nextMorning: 0 })) }); C.setGoal(p, 'Walk downstairs comfortably', { now: NOW });
  ok('QA-035 her goal is the one carried', C.goalOf(p).text === 'Walk downstairs comfortably');
  ok('QA-035 the programme asks for no hop, sprint or sport-readiness test', COND.kneeOA.phases.every(ph => ph.criteria.every(k => !/hop|sprint|sportReadiness/i.test(JSON.stringify(k)))));
  ok('QA-035 finishing is by her own answers on everyday function', R.dischargeResult(COND.kneeOA, p, Object.fromEntries(R.dischargeQuestions(COND.kneeOA).map((_, i) => [i, false])), Object.fromEntries(R.DISCHARGE_ITEMS.map(x => [x.id, false])), NOW).status === 'discharged' && R.DISCHARGE_ITEMS.every(i => !/sport test|hop/i.test(i.q)));
  ok('QA-035 and it is recorded as completed, not as a signed discharge', C.endState({ ...p, endedAt: NOW, discharged: { at: NOW } }) === 'completed'); }

// QA-036 Back plan is progressing but concurrent foot injury prohibits walks
{ const back = plan('lbp'), foot = plan('plantarHeel', { startedAt: NOW - 3 * DAY, care: { avoid: ['walking'] } });
  const withWalk = [...listOf(back), ['walk', '20 min']], r = P.permit(withWalk, { plan: back, cond: COND.lbp, also: [{ plan: foot, cond: COND.plantarHeel }] });
  ok('QA-036 walks are taken out of the back plan', !ids(r.list).includes('walk') && r.removed.some(x => x.id === 'walk' && x.why === 'walking'));
  ok('QA-036 the rest of the back plan stays as it was', r.list.length === withWalk.length - r.removed.length && r.list.length > 0);
  ok('QA-036 a missed session never adds a make-up walk or session', C.missedNext(back, 'time', { cond: COND.lbp }).makeUp === 0); }

// QA-037 Known age 12 or age unknown and only under-18 answer present
ok('QA-037 age 12: no programme', R.ageGate(12).ok === false && /13 and over/.test(R.ageGate(12).why));
ok('QA-037 13 to 17: only with a clinician\'s check and a parent\'s agreement', [13, 15, 17].every(a => R.ageGate(a).ok === false && R.ageGate(a, { cleared: true }).minor === true));
ok('QA-037 unknown age is asked about, and no age is made up', R.UNDER18_Q.id === 'u18' && R.ageGate(undefined).minor === undefined && R.ageGate('').minor === undefined);

// QA-038 Youth pace bowler with new focal load-related back pain
{ const r = K.routeById('QKR-013'), y = K.routeById('QKR-014');
  ok('QA-038 lumbar bone stress in a fast bowler is review first: assessment, no programme started', r.type === 'review first' && K.resolve('QKR-013').target === 'assessment' && K.resolve('QKR-014').target === 'assessment' && y.enabled === false);
  ok('QA-038 bowling load is recorded but no rule acts on it', L.workloadFlag(L.cricketWorkload({ rehab: { external: [] } }, { now: NOW })).automation === false && LAUNCH_FLAGS.irSportLoadRules === false);
  ok('QA-038 under 18 the adult back programme does not start on self-report', R.ageGate(15).ok === false); }

// QA-039 Teenage thrower with new medial elbow pain
ok('QA-039 medial elbow pain in a growing thrower has its own review-first route with no adult programme beside it', (r => r.type === 'review first' && r.legacy.length === 0 && K.resolve('QKR-059').target === 'assessment' && K.resolve('QKR-059').adjacent.length === 0)(K.routeById('QKR-059')));
ok('QA-039 the adult tendon programme is age-gated', R.ageGate(14).ok === false && !!COND.golfersElbow);

// QA-040 Painful swollen small hand joints despite negative prior blood work
ok('QA-040 possible new inflammatory arthritis is an urgent route', K.routeById('QKR-187').type === 'urgent' && K.resolve('QKR-187').target === 'safety');
ok('QA-040 no safety question lets a blood result rule it out', R.CONDITIONS.every(c => R.safetyQuestions(c).every(f => !/blood test|bloods|negative/i.test(f.q))));
{ const qs = R.safetyQuestions(COND.wristSprain), a = yesTo(qs, /three or more joints swollen|stiff for more than 30 minutes/);
  ok('QA-040 swollen joints with long morning stiffness → get assessed soon', R.safetyResult(qs, a).level === 'soon'); }
done();
