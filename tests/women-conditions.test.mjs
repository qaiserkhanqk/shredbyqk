// One made-up woman per condition, combinations, and changing from one condition to the next (QK, 29 Dec 2026: "the logic
// should apply for each and everything depending on the condition"). Real functions, no screens. Run: node tests/women-conditions.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as LS from '../js/lifestage.js';
import * as LC from '../js/lifestage-card.js';
import * as SR from '../js/stage-resolver.js';
import * as N from '../js/nutrition.js';
import * as TG from '../js/train-guard.js';
import * as SU from '../js/supplements.js';
import * as BP from '../js/beauty/profile.js';
import * as HP from '../js/health-profile.js';
import * as CC from '../js/coach-context.js';
import * as M from '../js/cycle/model.js';
import * as PG from '../js/cycle/pregnancy.js';
import { applySetup, statusFor } from '../js/cycle/status.js';
import { stageAfterNo } from '../js/cycle/outside.js';
let n = 0; const ok = (v, m) => { assert.ok(v, m); n++; }, eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };
const now = Date.now(), T = new Date(now).toISOString().slice(0, 10), at = '2026-01-01T00:00:00.000Z';
const woman = (o = {}) => ({ profile: { name: 'Sara', sex: 'female', gender: 'woman', sexGiven: true, age: 31, ageBand: '18+', weightKg: 72, heightCm: 165, activity: 'moderate', goal: 'lose', dietGoal: 'lose', healthConfirmedNone: true, ...o }, food: { log: [], supp: { flags: [], confirmedNone: true } }, sessions: [], readiness: [], beauty: { skin: {} } });
const card = (S, ...picks) => { LC.applyCard(S, { picks, use: true }, now); return S; };
const cyc = (S, x) => { LS.setLifeStage(S.profile, 'cycle', { pregnant: false, breastfeeding: false, postpartum: false, ...x }, now); return S; };
const see = S => { const r = SR.resolve(S, { now }).restrictions, g = TG.conditionGuards(S, { now }); return { cut: N.deficitHeld(S.profile), run: !g.noRun, max: TG.maxTestAllowed(S, { now }).ok, minReps: g.minReps, doses: !SU.contextOf(S).lifeStage, retinoid: !BP.avoidsProducts(S), noFast: !!r.noFastingPrompt }; };
const FREE = { cut: null, run: true, max: true, minReps: 0, doses: true, retinoid: true, noFast: false };

// 1. One woman per condition, told on the card and told in Cycle: the same answer either way.
const WANT = { pregnant: { cut: 'pregnant', run: true, max: false, minReps: 8, doses: false, retinoid: false, noFast: true }, breastfeeding: { cut: 'pregnant', run: true, max: true, minReps: 0, doses: false, retinoid: false, noFast: true }, postpartum: { cut: 'recovery', run: false, max: false, minReps: 8, doses: false, retinoid: true, noFast: true } };
for (const [k, want] of Object.entries(WANT)) { eq(see(card(woman(), k)), want, `${k}, said on the card`); eq(see(cyc(woman(), { [k]: true })), want, `${k}, said in Cycle`); }
eq(see(card(woman(), 'trying')), { ...FREE, doses: false, retinoid: false }, 'trying for a baby: no doses, no retinoids, nothing else');
for (const k of ['regular', 'irregular', 'noPeriods', 'perimenopause', 'menopause']) eq(see(card(woman(), k)), FREE, `${k}: nothing is invented`);
eq(see(woman()), FREE, 'nothing told: nothing changes');

// 2. Combinations.
eq(see(cyc(card(woman(), 'breastfeeding'), {})).cut, 'pregnant', 'breastfeeding with a cut chosen: the cut waits');
{ const S = card(woman(), 'pregnant'), g = TG.conditionGuards(S, { now }); ok(g.noImpact && !g.noRun, 'pregnant and running: no jumps, running itself is not banned'); }
eq(see(card(woman(), 'perimenopause', 'irregular')), FREE, 'perimenopause with irregular bleeding: the plan stays; the doctor line is Cycle\'s');

// No periods: Cycle's own doctor advice on the card too, only when no stage explains it. The plan does not change.
eq(LC.noPeriodsLine(card(woman(), 'noPeriods')), LC.NO_PERIODS_LINE); for (const k of ['pregnant', 'breastfeeding', 'postpartum', 'perimenopause', 'menopause']) eq(LC.noPeriodsLine(card(woman(), 'noPeriods', k)), null, k); for (const k of ['regular', 'irregular']) eq(LC.noPeriodsLine(card(woman(), k)), null, k);

// 3. PMOS stays known beside the pill or perimenopause, on this phone only.
for (const [contraception, affects, status] of [['pill', ['pmos'], 'hormonal'], ['no', ['pmos', 'perimenopause'], 'perimenopause']]) {
  const s = M.blankState('t'); M.giveConsent(s, at); applySetup(s, { contraception, affects, at }, M.setSituation, { at }); eq(statusFor(s, T).status, status);
}
{ const S = woman(); HP.setCycleConditions(['pmos', 'pregnant', 'x']); ok(HP.conditionsOf(S).has('pmos') && HP.conditionsOf(S).size === 1, 'PMOS and thyroid only'); ok(!HP.healthFlagsOf(S).has('pmos'), 'never in the list that is shared'); ok(!/pmos|pcos|polycystic/i.test(JSON.stringify(CC.coachFacts ? CC.coachFacts(S) : {})), 'the coach chat never gets it'); ok(!/pmos/i.test(JSON.stringify(S)), 'nothing is saved');
  let hers = true; HP.setCycleConditions(['pmos'], () => hers); hers = false; eq(HP.cycleConditions(), [], 'another account sees nothing'); HP.setCycleConditions([]); eq(HP.cycleConditions(), []); }

// 4. Endings. Said in one place; the safer answer holds everywhere until she settles it, and she is asked once.
{ const S = cyc(card(woman(), 'pregnant', 'regular'), { pregnant: true }); S.beauty.skin = { routine: { answers: { preg: 'pregnant' } } }; LS.setLifeStage(S.profile, 'skin', LS.skinStage(S.beauty.skin.routine.answers), now);
  eq(LS.openChange(S), null, 'all agree: nothing is asked'); LS.noteCutHold(S.profile, LS.lifeStage(S), now);
  cyc(S, {}); eq(LS.openChange(S), 'pregnant', 'ended in Cycle, the card and Skin still say yes'); eq(see(S).max, false, 'the safer answer holds meanwhile');
  eq(LC.endEverywhere(S, 'pregnant', now), 'done'); const v = see(S); eq([LS.lifeStage(S).any, LS.openChange(S), S.beauty.skin.routine.answers.preg, LC.picksOf(S)], [false, null, 'no', ['regular']], 'after a loss no page still says pregnant, and her other answers stay'); eq(v.cut, 'stagePause', 'the calorie cut stays paused until she restarts it'); LS.resumeCut(S.profile); eq(N.deficitHeld(S.profile), null); }
{ const S = cyc(card(woman(), 'pregnant'), { pregnant: true }); cyc(S, { postpartum: true }); eq(LS.openChange(S), 'pregnant'); LC.endEverywhere(S, 'pregnant', now); eq(see(S), WANT.postpartum, 'a birth: recovering everywhere, running waits'); eq(LC.cardState(S), 'none', 'her only card answer is gone'); }
{ const S = cyc(card(woman(), 'pregnant'), { pregnant: true }); cyc(S, {}); LS.keepStage(S, 'pregnant', now); eq([LS.openChange(S), LS.lifeStage(S).pregnant], [null, true], '"keep it as it was": safe, and never asked again'); cyc(S, { pregnant: true }); cyc(S, {}); eq(LS.openChange(S), 'pregnant', 'a later change is a new question'); }
{ const S = cyc(card(woman(), 'pregnant'), { pregnant: true }); card(S, 'regular'); eq(LS.openChange(S), 'pregnant', 'ended on the card, Cycle still says yes'); eq(LC.endEverywhere(S, 'pregnant', now), 'cycle'); eq([LS.lifeStage(S).pregnant, LS.openChange(S)], [true, null], 'Cycle\'s own record is hers to change there'); }
{ const S = cyc(card(woman(), 'pregnant'), { pregnant: true }); LC.applyNone(S, now); eq(LS.openChange(S), 'pregnant', '"None of these" is an ending too'); }
{ const S = cyc(card(woman(), 'breastfeeding'), { breastfeeding: true }); cyc(S, {}); eq(LS.openChange(S), 'breastfeeding'); LC.endEverywhere(S, 'breastfeeding', now); eq([S.profile.breastfeeding, LS.lifeStage(S).any], [false, false], 'stopped breastfeeding'); }
{ const S = woman(); S.profile.healthFlags = ['pregnant', 'asthma']; S.food.supp.flags = ['pregnant']; S.beauty.pregnant = true; S.profile.health = { pregnant: true }; cyc(S, { pregnant: true }); cyc(S, {}); LC.endEverywhere(S, 'pregnant', now); eq([LS.lifeStage(S).pregnant, S.profile.healthFlags], [false, ['asthma']], 'every older field goes, other conditions stay'); }
{ const S = cyc(woman(), { pregnant: true }); cyc(S, {}); eq(LS.openChange(S), null, 'only one place knew: nothing to ask'); }
{ const S = cyc(card(woman(), 'pregnant'), {}); eq(LS.openChange(S), null, 'Cycle never said yes: its silence is not a disagreement'); }
{ const S = cyc(card(woman(), 'pregnant'), { pregnant: true }); LS.dropLifeStage(S.profile, 'cycle'); eq(LS.openChange(S), null, 'taking Cycle\'s permission back is not an ending'); }
// Trying: the same one question, but never because she became pregnant, and never after that pregnancy ends.
const skin = (S, v) => { S.beauty.skin = { routine: { answers: { preg: v } } }; LS.setLifeStage(S.profile, 'skin', LS.skinStage(S.beauty.skin.routine.answers), now); return S; };
{ const S = skin(card(woman(), 'trying'), 'trying'); card(S, 'regular'); eq([LS.openChange(S), see(S).retinoid], ['trying', false], 'stopped trying on the card, Skin still says it'); eq(LC.endEverywhere(S, 'trying', now), 'done'); eq([S.beauty.skin.routine.answers.preg, LS.lifeStage(S).any, see(S)], ['no', false, FREE]); }
{ const S = skin(card(woman(), 'trying'), 'trying'); card(S, 'pregnant'); eq(LS.openChange(S), null, 'now pregnant: nothing is asked about trying'); LS.setLifeStage(S.profile, 'health', { pregnant: false, trying: false, breastfeeding: false, postpartum: false }, now); eq(LS.openChange(S), null, 'nor after that pregnancy ends'); }
{ const S = skin(card(woman(), 'trying'), 'trying'); card(S, 'regular'); card(S, 'pregnant'); card(S, 'regular'); eq(LS.openChange(S), null, 'nor when the two were said apart'); }
{ const S = cyc(skin(card(woman(), 'trying'), 'trying'), { pregnant: true }); card(S, 'regular'); cyc(S, {}); eq(LS.openChange(S), null, 'pregnant said in Cycle, trying unticked on the card, then a loss: silent'); }
// The same through Cycle's own record, after a no as well.
{ const s = M.blankState('t'); M.giveConsent(s, at); PG.startPregnancy(s, { dueDate: '2027-02-10', today: '2026-08-01', at }); M.setPlanPermission(s, false); const S = card(woman(), 'pregnant'); LS.setLifeStage(S.profile, 'cycle', stageAfterNo(s).stage, now); PG.endPregnancy(s, { outcome: 'ended', date: '2026-12-20', today: '2026-12-29' }); LS.setLifeStage(S.profile, 'cycle', stageAfterNo(s).stage, now); eq(LS.openChange(S), 'pregnant', 'a loss said in Cycle after a no still settles the rest'); }

// 5. A limit from her doctor or midwife never lifts by itself, and she can say it is over.
{ const S = card(woman(), 'pregnant'); LC.answerFollowUp(S, 'restrictions', 'yes', now); card(S, 'regular'); eq(see(S).run, false, 'the limit still holds'); eq(LC.nextFollowUp(S)?.id, 'restrictionsAfter'); LC.answerFollowUp(S, 'restrictionsAfter', 'no', now); eq(see(S).run, true); ok(LC.nextFollowUp(S)?.id !== 'restrictionsAfter'); }

// 6. The words: neutral, short, nothing celebrates, nothing asks why.
{ const ui = readFileSync(new URL('../js/lifestage-card-ui.js', import.meta.url), 'utf8'), words = ui.slice(ui.indexOf('const CHANGED'), ui.indexOf('/* ---------- Home: one action')); ok(/Your pregnancy answer has changed\./.test(words) && !/are you pregnant|sorry|congrat|loss|why/i.test(words)); const ur = readFileSync(new URL('../js/ur-cards-dict.js', import.meta.url), 'utf8'); for (const w of ['Your pregnancy answer has changed.', 'Your breastfeeding answer has changed.', 'Your answer about trying for a baby has changed.', 'Use it in the whole app?', 'No, keep it as it was', LC.NO_PERIODS_LINE]) ok(ur.includes(`"${w}":`), w); }
// 7. 30 Dec 2026: opening the Cycle page before answering its questions stores nothing in the general profile (the 348 join wrote three automatic noes).
{ const no = { pregnant: false, breastfeeding: false, postpartum: false }, x = (stage, answered) => ({ answered, breastfeeding: stage.breastfeeding, stage });
  ok(LS.nothingSaid({}, 'cycle', x(no, false)), 'never asked, nothing said: nothing to store');
  ok(!LS.nothingSaid({}, 'cycle', x(no, true)), 'an answered no is stored');
  for (const k of Object.keys(no)) ok(!LS.nothingSaid({}, 'cycle', x({ ...no, [k]: true }, false)), `${k} said through its own mode is always passed on`);
  ok(!LS.nothingSaid({ lifeStageFrom: { cycle: { pregnant: true } } }, 'cycle', x(no, false)), 'the end of an earlier yes is passed on');
  ok(!LS.nothingSaid({ breastfeedingFrom: { cycle: true } }, 'cycle', x(no, false)), 'and the end of breastfeeding');
  ok(LS.nothingSaid({ lifeStageFrom: { skin: { pregnant: true } } }, 'cycle', x(no, false)), 'a yes on another screen is left as it is');
  ok(!LS.nothingSaid({}, 'cycle', { withdraw: true }), 'no answered flag: stored as before'); }
console.log(`women-conditions: ${n} passed`);
