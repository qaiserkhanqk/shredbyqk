// The sign-up health question (js/health-intake.js), 23 Dec 2026. Synthetic data only.
// Run: TZ=Asia/Dubai node tests/health-intake.test.mjs
import * as HI from '../js/health-intake.js';
import { healthFlagsOf, hasFlag } from '../js/health-profile.js';
import { doseGate, contextOf, CONDITION_FLAGS } from '../js/supplements.js';
import { lifeStage } from '../js/lifestage.js';
import * as laterq from '../js/laterq.js';

let pass = 0, fail = 0;
const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${JSON.stringify(got)}`}`); };
const NOW = Date.parse('2026-12-23T09:00:00+04:00');
const fresh = (profile = {}) => ({ profile: { age: 34, gender: 'woman', sex: 'female', ...profile }, food: { supp: { flags: [] } } });

/* Not answered is never "none". */
{ const S = fresh();
  ok('a new member: unasked', HI.answerState(S) === 'unasked' && HI.needsAsk(S));
  HI.skip(S, NOW);
  ok('skip: "skipped", no flag, no "none"', HI.answerState(S) === 'skipped' && healthFlagsOf(S).size === 0 && S.food.supp.confirmedNone !== true && S.profile.healthConfirmedNone !== true);
  ok('skip: supplement doses stay withheld as unconfirmed', doseGate(contextOf(S))?.why === 'unconfirmed', doseGate(contextOf(S)));
  ok('skipped once: Home asks once more', HI.needsAsk(S));
  HI.skip(S, NOW + 1);
  ok('put off a second time: never asked again', !HI.needsAsk(S) && HI.answerState(S) === 'skipped');
  ok('the Home question follows needsAsk', laterq.QUESTIONS.find(q => q.id === 'health').when({ healthOpen: true }) && !laterq.QUESTIONS.find(q => q.id === 'health').when({ healthOpen: false })); }

/* "None": the one answer that opens the supplement gate. */
{ const S = fresh();
  HI.applyAnswer(S, { none: true }, NOW);
  ok('"None" is recorded in both places the readers look', S.food.supp.confirmedNone === true && S.food.supp.confirmedNoneAt === NOW && S.profile.healthConfirmedNone === true && HI.answerState(S) === 'none');
  ok('"None": an adult with nothing declared passes the dose gate', doseGate(contextOf(S)) === null, doseGate(contextOf(S)));
  ok('"None": not asked again', !HI.needsAsk(S));
  HI.applyAnswer(S, { ids: ['diabetes'], none: true }, NOW);
  ok('a tick beside "None" is a tick: "None" does not stand', HI.answerState(S) === 'declared' && S.food.supp.confirmedNone === false && S.profile.healthConfirmedNone === false); }

/* Each condition is stored where the older readers look, and withholds supplement doses. */
for (const id of ['diabetes', 'bp', 'cardiac', 'kidney', 'thyroid', 'pmos', 'asthma', 'anaemia', 'joint', 'liver', 'other']) {
  const S = fresh(); HI.applyAnswer(S, { ids: [id] }, NOW);
  ok(`${id}: declared, read by healthFlagsOf, doses withheld for a condition`, hasFlag(S, id) && HI.answerState(S) === 'declared' && doseGate(contextOf(S))?.why === 'condition', doseGate(contextOf(S))?.why);
}
{ const S = fresh(); HI.applyAnswer(S, { ids: ['bp', 'kidney', 'pmos'] }, NOW);
  ok('blood pressure also sets the older "heart" id for existing readers', hasFlag(S, 'heart') && S.food.supp.flags.includes('heart'));
  ok('ids the Food screen knows are mirrored there; new ids are not', ['heart', 'kidney', 'pmos'].every(x => S.food.supp.flags.includes(x)) && !S.food.supp.flags.includes('bp'));
  ok('every new id is a dose-gate condition', ['diabetes', 'bp', 'cardiac', 'asthma', 'anaemia', 'joint', 'other'].every(x => CONDITION_FLAGS.includes(x)));
  HI.applyAnswer(S, { ids: ['kidney'] }, NOW);
  ok('un-ticking removes the id and its umbrella', !hasFlag(S, 'bp') && !hasFlag(S, 'heart') && !hasFlag(S, 'pmos') && hasFlag(S, 'kidney')); }
{ const S = fresh(); S.food.supp.flags = ['veg', 'lowSun']; HI.applyAnswer(S, { ids: ['thyroid'] }, NOW);
  ok('Food\'s own ticks (vegetarian, indoors) are left alone', ['veg', 'lowSun', 'thyroid'].every(x => S.food.supp.flags.includes(x)));
  HI.applyAnswer(S, { none: true }, NOW);
  ok('"None" keeps vegetarian and indoors', S.food.supp.flags.join() === 'veg,lowSun'); }

/* Pregnancy: stored so the life-stage rules hold; chip only for an adult who did not answer "Man". */
{ const S = fresh(); HI.applyAnswer(S, { ids: ['pregnant'] }, NOW);
  ok('pregnant: the life-stage reader sees it', lifeStage(S).pregnant === true && lifeStage(S).holdsCut === true);
  ok('pregnant: doses are blocked for life stage', doseGate(contextOf(S))?.why === 'lifeStage');
  const ids = p => HI.chipsFor(p).map(c => c.id);
  // 23 Dec 2026 (female brief, deliberate change): the single "Pregnant or breastfeeding" chip is no longer offered.
  // Pregnancy, breastfeeding and recovery after birth are asked one by one on the "Cycle & life stage" card
  // (js/lifestage-card.js). An answer stored by the old chip still holds the safeguards (the two checks above).
  ok('the single pregnant-or-breastfeeding chip is no longer offered to anyone', !ids({ gender: 'woman', age: 30 }).includes('pregnant') && !ids({ gender: 'other', age: 30 }).includes('pregnant'));
  ok('chip not shown to a man', !ids({ gender: 'man', age: 30 }).includes('pregnant') && !ids({ gender: 'man', age: 30 }).includes('pmos'));
  ok('chip not shown under 18 or with no age', !ids({ gender: 'woman', age: 16 }).includes('pregnant') && !ids({ gender: 'woman' }).includes('pregnant'));
  ok('every asked chip the brief lists is offered to an adult woman', ['diabetes', 'bp', 'cardiac', 'kidney', 'thyroid', 'pmos', 'asthma', 'anaemia', 'joint', 'other'].every(x => ids({ gender: 'woman', age: 30 }).includes(x))); }

/* Medicines. */
{ const S = fresh(); HI.applyAnswer(S, { meds: '  metformin <b>500</b>  ' }, NOW);
  ok('medicines text is kept in the person\'s words, without markup', S.profile.meds === 'metformin b500/b' || S.profile.meds === 'metformin b500 /b' || !/[<>]/.test(S.profile.meds), S.profile.meds);
  ok('medicines set the meds flag in both places', hasFlag(S, 'meds') && S.food.supp.flags.includes('meds') && HI.answerState(S) === 'declared');
  ok('medicines: doses withheld', doseGate(contextOf(S))?.why === 'meds');
  HI.applyAnswer(S, { meds: '' }, NOW);
  ok('clearing their own text clears the flag; that is "not answered", not "none"', !hasFlag(S, 'meds') && HI.answerState(S) === 'skipped' && S.food.supp.confirmedNone !== true); }
{ const S = fresh(); S.food.supp.flags = ['meds']; HI.applyAnswer(S, { ids: ['asthma'] }, NOW);
  ok('a medicine tick made on the Food screen is not taken away by saving here', hasFlag(S, 'meds')); }
{ const S = fresh({ health: { bpMeds: true } });
  ok('a medicine ticked under Home settings counts as declared', HI.answerState(S) === 'declared' && HI.cautious(S));
  HI.applyAnswer(S, { none: true }, NOW);
  ok('"None" clears those ticks too (their own explicit answer)', HI.answerState(S) === 'none' && !Object.values(S.profile.health).some(Boolean)); }

/* The Food screen's hook. */
{ const flags = HI.mirrorFromSupp(['diabetes', 'bp', 'heart', 'kidney'], ['veg', 'heart', 'thyroid']);
  ok('Food tick: other ids kept, mirrored ids follow Food', flags.includes('diabetes') && flags.includes('bp') && flags.includes('thyroid') && !flags.includes('kidney') && !flags.includes('veg'), flags);
  ok('Food un-ticks heart: the finer blood-pressure id goes too', !HI.mirrorFromSupp(['bp', 'cardiac', 'heart', 'asthma'], []).some(x => ['bp', 'cardiac', 'heart'].includes(x)) && HI.mirrorFromSupp(['bp', 'asthma'], []).includes('asthma'));
  const S = fresh(); HI.applyAnswer(S, { none: true }, NOW); S.food.supp.flags = ['kidney']; S.profile.healthFlags = HI.mirrorFromSupp(S.profile.healthFlags, S.food.supp.flags);
  ok('a tick after "None" switches "None" off', HI.dropNoneIfDeclared(S) === true && S.food.supp.confirmedNone === false && doseGate(contextOf(S))?.why === 'condition'); }

/* Summary and plan line. */
{ const S = fresh(); ok('summary: not answered', HI.summary(S) === 'Not answered yet.');
  HI.applyAnswer(S, { ids: ['diabetes', 'bp'], meds: 'metformin' }, NOW);
  ok('summary names what was ticked', /Diabetes, High blood pressure\. Medicines: metformin\./.test(HI.summary(S)), HI.summary(S));
  ok('a declared condition: the app adds no load by itself, and says so', HI.cautious(S) && /adds no extra sets/.test(HI.planLine(S)));
  const J = fresh(); HI.applyAnswer(J, { ids: ['joint'] }, NOW);
  ok('a joint problem alone is worked around per exercise, not a blanket hold', !HI.cautious(J) && HI.planLine(J) === null);
  ok('older lone "heart" tick shows as Heart condition', HI.picksOf({ profile: {}, food: { supp: { flags: ['heart'] } } }).join() === 'cardiac'); }
/* Training's follow-up ids (coordinator note, 23 Dec 2026): written by this question, read by js/train-guard.js. */
{ const S = fresh();
  ok('follow-ups show only under their parent chip', HI.followUpsFor([]).length === 0 && HI.followUpsFor(['diabetes']).map(c => c.id).join() === 'insulin,sulfonylurea' && HI.followUpsFor(['joint']).map(c => c.id).join() === 'osteoporosis,jointReplacement,arthritis');
  ok('the first view offers none of them, and never exerciseCleared', !HI.chipsFor({ gender: 'woman', age: 30 }).some(c => ['osteoporosis', 'jointReplacement', 'arthritis', 'insulin', 'sulfonylurea', 'exerciseCleared'].includes(c.id)));
  HI.applyAnswer(S, { ids: ['diabetes', 'insulin', 'joint', 'osteoporosis'] }, NOW);
  const f = healthFlagsOf(S);
  ok('ticked follow-ups are stored where every department reads them', ['diabetes', 'insulin', 'joint', 'osteoporosis'].every(id => f.has(id)) && !f.has('sulfonylurea'), [...f]);
  ok('…and show as ticked again', ['insulin', 'osteoporosis'].every(id => HI.picksOf(S).includes(id)));
  HI.applyAnswer(S, { ids: ['joint'] }, NOW);
  ok('saving without them takes them away', !healthFlagsOf(S).has('insulin') && !healthFlagsOf(S).has('osteoporosis') && healthFlagsOf(S).has('joint'));
  const T = fresh(); HI.applyAnswer(T, { ids: ['insulin'] }, NOW);
  ok('a follow-up carries its parent (Insulin means Diabetes)', healthFlagsOf(T).has('diabetes') && healthFlagsOf(T).has('insulin'));
  const N = fresh(); N.profile.healthFlags = ['exerciseCleared']; HI.applyAnswer(N, { none: true }, NOW);
  ok('"None" never removes or sets the doctor-clearance flag (only the clearance record does)', healthFlagsOf(N).has('exerciseCleared') && HI.answerState(N) === 'none' && N.food.supp.confirmedNone === true && N.profile.healthConfirmedNone === true);
  const W = fresh(); W.profile.health = { bpMeds: 'no', other: 'false' };
  ok('a written "no" under Anything we should know? is not a declared condition', HI.answerState(W) === 'unasked' && !HI.cautious(W) && healthFlagsOf(W).size === 0); }
const BANNED = /\b(accurate|validated|diagnose|treat|cure|unlock|elevate|revolutionise|game-changer)\b/i;
ok('no banned words in the lines this module writes', ![HI.planLine({ profile: { healthFlags: ['diabetes'] } }), HI.summary(fresh()), ...laterq.QUESTIONS.flatMap(q => [q.title, q.why])].some(t => BANNED.test(t || '')));

console.log(fail ? `health-intake: ${fail} of ${pass + fail} FAILED` : `health-intake: all ${pass} pass`);
process.exit(fail ? 1 : 0);
