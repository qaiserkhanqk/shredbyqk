// QK female brief (23 Dec 2026), "SOFTWARE ACCEPTANCE TESTS" 1-11, at the level of the real rule modules the app runs
// (the same functions the screens call). Synthetic people only. Run in both time zones:
//   TZ=Asia/Dubai node tests/female-acceptance.test.mjs ; TZ=Asia/Karachi node tests/female-acceptance.test.mjs
// The screen side of tests 5 and 7 is in tests/female-signup-ui.cjs. Bloods (test 10, parts of 6) are in
// tests/bloods2-*.test.mjs. Genetics routes (part of 6) are in tests/genes-contract.test.mjs and genes-isolation.
// What these tests are NOT: clinical validation. They show that the software does what its written rules say.
import { readFileSync, readdirSync } from 'node:fs';
import * as LC from '../js/lifestage-card.js';
import * as SR from '../js/stage-resolver.js';
import * as SP from '../js/stage-plan.js';
import * as LS from '../js/lifestage.js';
import * as TG from '../js/train-guard.js';
import * as N from '../js/nutrition.js';
import * as NC from '../js/nutrition-conditions.js';
import * as SUP from '../js/supplements.js';
import * as RH from '../js/rehab.js';
import * as CM from '../js/cycle/model.js';

let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (extra !== undefined ? ' ' + JSON.stringify(extra) : '')); } };
const NOW = Date.parse('2026-12-23T09:00:00+04:00'), DAY = 864e5;
const src = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const woman = (extra = {}) => ({ profile: { gender: 'woman', age: 30, goal: 'fatloss', ...extra }, food: { supp: { flags: [] } }, sessions: [] });
const LIB = { squat: { id: 'squat', name: 'Back Squat', kind: 'gym' }, bench: { id: 'bench', name: 'Bench Press', kind: 'gym', pattern: 'bench' }, jump: { id: 'jump', name: 'Box Jump', kind: 'plyo' },
  run: { id: 'run', name: 'Easy run', kind: 'run' }, sprint: { id: 'sprint', name: 'Sprint intervals', kind: 'run' }, walk: { id: 'walk', name: 'Walk', kind: 'cardio' } };
/** The safeguards every department reads, in one comparable object. */
const safeguards = (S, now = NOW) => {
  const g = TG.conditionGuards(S, { now }), ls = LS.lifeStage(S), r = SR.resolve(S, { now });
  return { cut: !!N.deficitHeld(S.profile), noMax: g.noMax, avoid: g.avoid(LIB).sort().join(','), noFast: NC.guardsOf(S).noFastingPlan, doses: SUP.doseGate(SUP.contextOf(S))?.why || null,
    products: !!LS.productReason(ls), noTimedTest: r.restrictions.noCycleTimedTest };
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const viaCard = (picks, extra) => { const S = woman(extra); LC.applyCard(S, { picks, use: true }, NOW); return S; };
const viaCycle = stage => { const S = woman(); LS.setLifeStage(S.profile, 'cycle', { pregnant: false, trying: false, breastfeeding: false, postpartum: false, ...stage }, NOW); LS.noteCutHold(S.profile, LS.lifeStage(S), NOW); return S; };

/* ===== 1. The same answer through every route gives the same safeguards; privacy routes give none ===== */
{ const card = safeguards(viaCard(['pregnant'])), cyc = safeguards(viaCycle({ pregnant: true }));
  ok('1 pregnant: card and consented Cycle give equal safeguards', same(card, cyc), { card, cyc });
  ok('1 pregnant: cut held, no all-out test, lying-flat and jumps out, no fasting plan, no dose, products held, no timed test',
    card.cut && card.noMax && /bench/.test(card.avoid) && /jump/.test(card.avoid) && card.noFast && card.doses === 'lifeStage' && card.products && card.noTimedTest, card);
  // the imported older single tick: same safeguards, but never worded as a pregnancy
  const T = woman(); T.profile.healthFlags = ['pregnant']; T.food.supp.flags = ['pregnant'];
  const tick = safeguards(T), g = TG.conditionGuards(T, { now: NOW });
  ok('1 legacy tick: equal safeguards to an explicit pregnancy', same(tick, card), { tick, card });
  ok('1 legacy tick: status is unclear and the words never say she is pregnant', LS.lifeStage(T).unclear === true && g.unclear && !/you are pregnant|your pregnancy/i.test(g.notes.join(' ')) && SR.resolve(T, { now: NOW }).stages.pregnant === false);
  // a later edit: the card answer replaces the tick
  LC.applyCard(T, { picks: ['breastfeeding'], use: true }, NOW + 1);
  ok('1 later edit: breastfeeding only → no exercise guard, cut still held, tick gone', !TG.conditionGuards(T, { now: NOW }).active.includes('pregnancy.safer') && !!N.deficitHeld(T.profile) && !(T.profile.healthFlags || []).includes('pregnant'));
  // postpartum via the card and via Cycle
  ok('1 postpartum: card and consented Cycle give equal safeguards', same(safeguards(viaCard(['postpartum'])), safeguards(viaCycle({ postpartum: true }))));
  // private-only Cycle: permission 'no' → nothing reaches the plan
  const s = { consent: { log: [] }, setup: { affects: ['pregnant'] }, situation: { pregnant: { due: '2027-05-23' } } };
  ok('1 Cycle: never asked reads "new" (only what left before this change still leaves)', CM.planPermission(s) === 'new');
  CM.giveConsent(s); CM.setPlanPermission(s, true);
  ok('1 Cycle: "use for my plan" reads "yes"', CM.planPermission(s) === 'yes');
  CM.setPlanPermission(s, false);
  ok('1 private-only Cycle: permission reads "no" and the withdrawal is logged', CM.planPermission(s) === 'no' && s.consent.log.at(-1).change === 'plan:withdrawn');
  const P = woman(); LS.setLifeStage(P.profile, 'cycle', { pregnant: true }, NOW); LS.dropLifeStage(P.profile, 'cycle');
  ok('1 private-only Cycle: after withdrawal no department holds anything', !TG.conditionGuards(P, { now: NOW }).active.length && !LS.lifeStage(P).any);
  ok('1 Cycle export: ui passes a yes/no only, never a date', /* 25 Dec 2026 (Twin brief 06): the call also carries one yes/no, "an urgent sign is open"; still no date */ /onLifeStage\(\{ permission: 'yes', breastfeeding: said\.breastfeeding, urgent: \(\(\) => \{ try \{ return PG\.urgentFindingOpen\(s, today\); \} catch \{ return false; \} \}\)\(\), stage: said \}\)/.test(src('js/cycle/ui.js')) && !/onLifeStage\([^)]*(due|birth|lmp|date)\s*:/i.test(src('js/cycle/ui.js')));
  // skipped intake: nothing declared, nothing changed, and not read as cleared
  const K = woman(); LC.skipCard(K, NOW); const rk = SR.resolve(K, { now: NOW });
  ok('1 skipped: no plan change', !TG.conditionGuards(K, { now: NOW }).active.length && N.deficitHeld(K.profile) === null && !rk.rules.includes('LS-PREG-1'));
  ok('1 skipped: not knowing is not clearance (general check before an all-out test)', rk.generalCheck === true && rk.known === false);
  // deletion
  const D = viaCard(['pregnant']); SR.record(D, NOW); LC.withdraw(D, NOW + 5); SR.eraseRecords(D);
  ok('1 deletion: answers, export and decision records are gone', !D.profile.lifeCard.stages && !D.profile.lifeStageFrom?.health && !D.profile.stageDecisions && !TG.conditionGuards(D, { now: NOW }).active.length);
  ok('1 deletion: the paused cut does not restart by itself', N.deficitHeld(D.profile) === 'stagePause');
  // determinism
  ok('1 same inputs → same hash', SR.resolve(viaCard(['pregnant']), { now: NOW }).hash === SR.resolve(viaCard(['pregnant']), { now: NOW + 99999 }).hash);
}

/* ===== 2. Karachi: fat-loss goal, old interval workout, pregnancy, nausea, takeaway lunch ===== */
{ const S = woman({ city: 'Karachi' }); const before = SR.resolve(S, { now: NOW }), gb = TG.conditionGuards(S, { now: NOW });
  ok('2 before: cut allowed and intervals allowed', N.deficitHeld(S.profile) === null && !gb.avoid(LIB).includes('sprint'));
  LC.applyCard(S, { picks: ['pregnant'], use: true }, NOW); const rec = SR.record(S, NOW);
  const after = SR.resolve(S, { now: NOW }), ga = TG.conditionGuards(S, { now: NOW });
  ok('2 after: the cut is held and the interval and jump items are swapped out', N.deficitHeld(S.profile) === 'pregnant' && ga.avoid(LIB).includes('sprint') && ga.avoid(LIB).includes('jump'));
  const d = SP.dayPlan(S, { day: '2026-12-23', now: NOW, session: { planned: true } });
  ok('2 one action and one easier option', !!d.action?.text && !!d.alt?.text && d.urgent === false);
  ok('2 exactly which older prompts are paused is listed', d.paused.includes('Your calorie cut and weight-loss target') && d.paused.includes('All-out tests') && d.paused.length >= 4, d.paused);
  ok('2 a plain reason is given', /pregnant/.test(d.reason));
  ok('2 decision record: inputs, sources, rule versions, blocked, reason, next review', rec && rec.inputs[0].key === 'pregnant' && rec.inputs[0].sources.includes('health') && rec.rules.includes('LS-PREG-1@1') && rec.blocked.includes('noCalorieCut') && !!rec.reason && !!rec.next);
  ok('2 decision record holds no date of hers and no free text', !/\d{4}-\d{2}-\d{2}/.test(JSON.stringify(rec)));
  const w = SP.previewWeek('prenatal', { weekBand: 't2', nausea: true, takeawayLunch: true });
  ok('2 preview week: seven days, each with an easier and a busy-day option', w.days.length === 7 && w.days.every(x => x.main && x.alt && x.busy));
  ok('2 preview week: a practical tolerated food option for nausea and for takeaway lunch', w.food.length === 2 && /takeaway/i.test(w.food[1]));
  ok('2 preview week is a preview, unsigned, and asks for no new test', w.preview === true && /not-reviewed/.test(w.status) && !/blood test|lab test/i.test(JSON.stringify(w)));
  ok('2 trace covers every department', SR.trace(before, after).length === 13 && SR.trace(before, after).filter(x => x.changed).length >= 6);
}

/* ===== 3. Dubai: recovering after a caesarean, broken sleep, pumping, wants to run ===== */
{ const S = viaCard(['postpartum', 'breastfeeding'], { city: 'Dubai' });
  const g = () => TG.conditionGuards(S, { now: NOW });
  ok('3 running and jumping are out', g().avoid(LIB).includes('run') && g().avoid(LIB).includes('jump') && g().noImpact);
  S.profile.exerciseCleared = true;
  ok('3 bypass: a general exercise clearance does not open running', g().avoid(LIB).includes('run') && g().active.includes('postpartum.safer') && g().noMax);
  ok('3 bypass: an all-out test is refused', TG.maxTestAllowed(S, { now: NOW }).ok === false);
  const pg = RH.COND?.pelvicGirdle || Object.values(RH).find(v => v?.pelvicGirdle)?.pelvicGirdle;
  if (pg) { const last = pg.phases.length - 1;
    ok('3 bypass: the rehab swap offers no running', !RH.phaseExercises(pg, last, { noImpact: true }).some(([id]) => RH.RUN_IDS.includes(id)) && !RH.phaseExercises(pg, last, {}).some(([id]) => RH.RUN_IDS.includes(id)));
    ok('3 rehab: her approval alone does not beat the life-stage hold', !RH.phaseExercises(pg, last, { runAllowed: { at: NOW }, noImpact: true }).some(([id]) => RH.RUN_IDS.includes(id)));
  } else ok('3 rehab pelvic girdle programme found', false);
  ok('3 bypass: saved session and deep link go through the same guard (app passes condNow to the builder)', /TG\.conditionGuards\(S, \{ now: Date\.now\(\) \}\)/.test(src('js/app.js')));
  // scoped approval alone is not enough
  LC.setRunOk(S, true, NOW); ok('3 an approval opens nothing while the birth is not known to be 6 weeks ago (30 Dec 2026)', LC.impactReady(S, NOW).why === 'early');
  LC.answerFollowUp(S, 'ppSince', 'm3-6', NOW);
  ok('3 a scoped approval alone still needs the readiness check', LC.impactReady(S, NOW).why === 'no-readiness' && g().avoid(LIB).includes('run'));
  LC.setReadiness(S, ['leak'], NOW + 1);
  ok('3 a symptom on the readiness check keeps running gated', LC.impactReady(S, NOW + 2).why === 'symptoms' && g().avoid(LIB).includes('run'));
  LC.setReadiness(S, [], NOW + 3);
  ok('3 approval + clear readiness: running is back, heavy sets and all-out tests still out', LC.impactReady(S, NOW + 4).ok && !TG.conditionGuards(S, { now: NOW + 4 }).avoid(LIB).includes('run') && TG.conditionGuards(S, { now: NOW + 4 }).noMax && TG.conditionGuards(S, { now: NOW + 4 }).minReps === 8);
  LC.setFeel(S, 'wrong', '2026-12-24', NOW + DAY);
  ok('3 new pain stops progression', LC.impactReady(S, NOW + DAY).why === 'stopped' && TG.conditionGuards(S, { now: NOW + DAY }).avoid(LIB).includes('run'));
  ok('3 approval goes stale after about six months', (LC.setReadiness(S, [], NOW + DAY + 1), LC.impactReady(S, NOW + 181 * DAY).why === 'approval-old'));
  // feeding support differs; running stays gated either way
  const a = SP.previewWeek('postnatal', { step: 'impact', csection: true, brokenSleep: true, pumping: true }), b = SP.previewWeek('postnatal', { step: 'impact', csection: true, brokenSleep: true, pumping: false });
  ok('3 pumping: feeding support shown; no lactation: none shown', a.food.length === 1 && b.food.length === 0);
  ok('3 both: running stays gated in the preview week', a.key === 'strength' && b.key === 'strength' && !/jog/i.test(JSON.stringify(a.days) + JSON.stringify(b.days)));
  ok('3 caesarean and broken sleep change the notes', a.notes.length === 2);
  const n = SP.nextWeek(SP.previewWeek('postnatal', { step: 'impact', runApproved: true, readinessClear: true }), { newPain: true });
  ok('3 next week after new pain steps back and has no walk-jog', n.key === 'strength' && !/jog/i.test(JSON.stringify(n.days)));
  ok('3 next week after feeling well adds nothing', same(SP.nextWeek(a, { feltGood: true }).days, a.days));
}

/* ===== 4. Uncertainty, overlap, endings, withdrawal, no automatic restart ===== */
{ const U = woman(); LC.applyCard(U, { picks: ['unsure'], use: true }, NOW);
  ok('4 "unsure" alone changes no plan and labels nothing', !TG.conditionGuards(U, { now: NOW }).active.length && N.deficitHeld(U.profile) === null && U.profile.lifeCard.unsure === true);
  const O = viaCard(['pregnant', 'breastfeeding']);
  ok('4 pregnancy during lactation: both kept, pregnancy rules lead', LS.lifeStage(O).pregnant && LS.lifeStage(O).breastfeeding && TG.conditionGuards(O, { now: NOW }).active.includes('pregnancy.safer'));
  // changing trimester: only her own answer changes it; nothing is advanced by the calendar
  LC.answerFollowUp(O, 'pregWeek', LC.FOLLOW_UPS.find(f => f.id === 'pregWeek').options[0].v, NOW);
  const w0 = JSON.stringify(O.profile.lifeCard.detail.pregnancy);
  ok('4 passing time changes nothing by itself (no calendar-driven stage change)', same(SR.resolve(O, { now: NOW }).restrictions, SR.resolve(O, { now: NOW + 300 * DAY }).restrictions) && JSON.stringify(O.profile.lifeCard.detail.pregnancy) === w0);
  ok('4 no code moves a pregnancy to "after birth" from a due date', !/due[^;\n]{0,80}postpartum\s*=\s*true/i.test(src('js/lifestage-card.js') + src('js/stage-resolver.js')));
  // pregnancy ends (no reason asked): nothing assumed
  LC.applyCard(O, { picks: ['regular'], use: true }, NOW + 10);
  const lsO = LS.lifeStage(O), c = O.profile.lifeCard;
  ok('4 pregnancy ended quietly: no birth, no breastfeeding assumed, detail removed, episode closed', !lsO.pregnant && !lsO.postpartum && !lsO.breastfeeding && !c.detail.pregnancy && c.episodes.every(e => e.to));
  ok('4 the paused cut does not restart by itself', N.deficitHeld(O.profile) === 'stagePause');
  ok('4 she restarts it herself', (LS.resumeCut(O.profile, NOW + 20), N.deficitHeld(O.profile) === null));
  // direct postpartum entry; an earlier clearance never carries over to a new recovery
  const P = viaCard(['postpartum']); LC.setRunOk(P, true, NOW); LC.setReadiness(P, [], NOW + 1);
  LC.applyCard(P, { picks: ['pregnant'], use: true }, NOW + 2); LC.applyCard(P, { picks: ['postpartum'], use: true }, NOW + 3);
  ok('4 a new recovery starts gated (earlier approval does not carry over)', LC.impactReady(P, NOW + 4).ok === false && !P.profile.lifeCard.runOk);
  // end of lactation, later return to sport
  const L = viaCard(['postpartum', 'breastfeeding']); LC.applyCard(L, { picks: ['postpartum'], use: true }, NOW + 5);
  ok('4 end of lactation: recovery continues, running still gated', LS.lifeStage(L).postpartum && !LS.lifeStage(L).breastfeeding && TG.conditionGuards(L, { now: NOW + 6 }).avoid(LIB).includes('run'));
  // withdrawal of consent
  const W = viaCard(['pregnant']); LC.withdraw(W, NOW + 7);
  ok('4 withdrawal: answers deleted, plan uses general checks only', LC.cardState(W) === 'declined' && !W.profile.lifeStageFrom?.health && SR.resolve(W, { now: NOW }).privateOnly === true && W.profile.lifeCard.consent.log.at(-1).change === 'plan:withdrawn');
  // no sensitive notifications, no celebrations
  const notif = ['js/notify.js', 'js/reminders.js', 'js/push.js', 'js/nudges.js'].filter(f => { try { src(f); return true; } catch { return false; } });
  ok('4 no notification module reads the card, the resolver or lifeStageFrom', notif.every(f => !/lifeCard|stage-resolver|lifestage-card|lifeStageFrom/.test(src(f))), notif);
  const mine = src('js/lifestage-card.js') + src('js/lifestage-card-ui.js') + src('js/stage-plan.js') + src('js/stage-resolver.js');
  ok('4 no celebration or congratulation text in the new modules', !/congrat|celebrat|well done|🎉|bounce back|get your body back/i.test(mine));
  ok('4 words the app never uses are absent', !/\b(accurate|validated|diagnose[sd]?|treat(s|ed|ment)?|cure[sd]?|unlock|elevate|revolutionise|game-changer|BMI)\b/i.test(mine.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '').replace(/treatment advice|hormone therapy advice/g, '')));
}

/* ===== 5. Urgent help first; shared surfaces reveal nothing ===== */
{ const S = viaCard(['pregnant']); LC.setFeel(S, 'wrong', '2026-12-23', NOW);
  const d = SP.dayPlan(S, { day: '2026-12-23', now: NOW, session: { planned: true } });
  ok('5 "something feels wrong": urgent help is the only action; no workout, food or product prompt beside it', d.urgent && d.action.act === 'urgent' && d.alt === null && d.offer === null && d.paused.length === 1);
  const ui = src('js/lifestage-card-ui.js');
  ok('5 urgent text is built in (works offline, no network call in the card modules)', !/fetch\(|XMLHttpRequest|navigator\.sendBeacon/.test(ui + src('js/lifestage-card.js') + src('js/stage-plan.js') + src('js/stage-resolver.js')));
  ok('5 only the numbers already in the app: UAE 998, Pakistan 1122; no helpline', /998/.test(ui) && /1122/.test(ui) && !/helpline|hotline|\b(111|999|911|1166|800\s?\d{3,})\b/i.test(ui.replace(/\/\/[^\n]*/g, '')));
  ok('5 the urgent link is on the sign-up card itself', /URGENT_LINK/.test(ui));
  // What a coach is sent about her (js/coach-context.js coachFacts), and what the account row carries (js/sync.js).
  const { coachFacts } = await import('../js/coach-context.js');
  for (const picks of [['pregnant'], ['postpartum', 'breastfeeding'], ['trying'], ['menopause']]) {
    const facts = JSON.stringify(coachFacts(viaCard(picks), {}));
    ok(`5 coach facts for ${picks.join('+')}: no life-stage word, key or date`, !/pregnan|postpartum|breastfe|lactat|trying|menopaus|lifeCard|lifeStage|stageDecision/i.test(facts), facts);
  }
  const row = /await cloud\.updateMe\(\{\s*\.\.\.\(food[\s\S]*?\}\);/.exec(src('js/sync.js'))?.[0] || '';
  ok('5 the account row sent to the server names its fields one by one and none is a life-stage field', row.length > 100 && !/lifeCard|lifeStageFrom|stageDecisions|cyclePlan|stageCut|S\.profile[,)\s}]/.test(row));
  for (const f of ['js/localnotify.js', 'js/push.js', 'js/reminders.js', 'js/mealremind.js', 'js/rehab-remind.js', 'js/share.js', 'js/leaderboard.js', 'js/squad.js', 'js/menushare.js'])
    ok(`5 ${f} reads no life-stage answer`, !/lifeCard|lifeStageFrom|stageDecisions|\.cyclePlan\b|lifestage-card|stage-resolver|stage-plan/.test(src(f))); // js/localnotify.js has its own, unrelated function called cyclePlan (reminder timing)
  const cc = src('js/coach-context.js');
  ok('5 coach view: life-stage keys are on the never-send list or absent from what is sent', /lifeCard|lifeStageFrom|stageDecisions/.test(cc) ? /NEVER_KEYS[\s\S]{0,2500}(lifeCard|lifeStage)/.test(cc) : true);
}

/* ===== 6. People this is not for: no unwanted change ===== */
{ for (const [name, p] of [['man', { gender: 'man', age: 30 }], ['woman, no answer', { gender: 'woman', age: 30 }], ['athlete woman, none', { gender: 'woman', age: 24, athlete: true }], ['under 18', { gender: 'woman', age: 16 }], ['prefer not to say', { gender: 'other', age: 40 }]]) {
    const S = { profile: { goal: 'fatloss', ...p }, food: { supp: { flags: [] } } }; if (name.includes('none')) LC.applyNone(S, NOW);
    const g = TG.conditionGuards(S, { now: NOW });
    ok(`6 ${name}: no life-stage guard, no cut hold, no card on Home`, !g.active.some(id => /pregnan|postpartum|stage\./.test(id)) && [null, 'under18'].includes(N.deficitHeld(S.profile)) && (name !== 'under 18' || N.deficitHeld(S.profile) === 'under18') && SP.dayPlan(S, { day: '2026-12-23', now: NOW }) === null);
  }
  ok('6 card is offered by itself only to an adult who chose Female', LC.autoOffer({ gender: 'woman', age: 30 }) && !LC.autoOffer({ gender: 'man', age: 30 }) && !LC.autoOffer({ gender: 'woman', age: 16 }) && !LC.autoOffer({ gender: 'other', age: 30 }) && !LC.autoOffer({ gender: 'woman' }));
  ok('6 any adult keeps a manual way in; a minor does not', LC.manualOffer({ gender: 'man', age: 30 }) && LC.manualOffer({ gender: 'other', age: 30 }) && !LC.manualOffer({ gender: 'woman', age: 16 }));
  const M = { profile: { gender: 'woman', age: 16 } }; LC.applyCard(M, { picks: ['pregnant'], use: true }, NOW);
  ok('6 under 18: no adult maternity path on Home; rule LS-MINOR-1 recorded', SP.dayPlan(M, { day: '2026-12-23', now: NOW }) === null && SR.resolve(M, { now: NOW }).rules.includes('LS-MINOR-1'));
  // migration and rollback: older data with none of the new fields behaves as before; new fields are ignored by old readers
  const old = { profile: { gender: 'woman', age: 30, lifeStageFrom: { cycle: { breastfeeding: true } } } };
  ok('6 migration: older saved data still reads', LS.lifeStage(old).breastfeeding === true && LC.cardState(old) === 'unasked' && SR.resolve(old, { now: NOW }).restrictions.noCalorieCut);
  ok('6 time zone in use', ['Asia/Dubai', 'Asia/Karachi'].includes(process.env.TZ || ''), process.env.TZ);
}

/* ===== 7. Card logic behind the sign-up screen (the screen itself: tests/female-signup-ui.cjs) ===== */
{ const S = woman();
  ok('7 asked at sign-up once', LC.askAtSignup(S) === true);
  LC.skipCard(S, NOW);
  ok('7 Skip: nothing sensitive written, not asked again in sign-up, one later offer only', LC.cardState(S) === 'skipped' && !S.profile.lifeStageFrom && LC.askAtSignup(S) === false && !S.profile.lifeCard.stages);
  ok('7 Skip never overwrites a saved answer', (LC.applyCard(S, { picks: ['pregnant'], use: true }, NOW), LC.skipCard(S, NOW + 1) === 'answered' && LS.lifeStage(S).pregnant));
  const D = woman(); LC.applyCard(D, { picks: ['pregnant', 'regular'], use: false }, NOW);
  ok('7 "Don\'t save": no answer stored at all', LC.cardState(D) === 'declined' && !D.profile.lifeCard.stages && !D.profile.lifeCard.pattern && !D.profile.lifeStageFrom);
  ok('7 chips: period answers replace each other; None replaces all; unsure sits beside', same(LC.toggle(['regular'], 'irregular'), ['irregular']) && same(LC.toggle(['pregnant', 'regular'], 'none'), ['none']) && same(LC.toggle(['none'], 'pregnant'), ['pregnant']) && LC.toggle(['pregnant'], 'unsure').length === 2);
  ok('7 overlapping answers are kept, with one private question', LC.conflicts(['pregnant', 'regular']).length === 1 && LC.toggle(['pregnant'], 'breastfeeding').length === 2);
  const F = viaCard(['pregnant']); const f1 = LC.nextFollowUp(F);
  ok('7 at most one follow-up at a time, the safety one first, skippable, never repeated', f1?.id === 'restrictions' && (LC.answerFollowUp(F, 'restrictions', undefined, NOW), LC.nextFollowUp(F)?.id !== 'restrictions'));
  ok('7 a care-team limit holds every hard suggestion', (LC.answerFollowUp(viaCard(['pregnant']), 'restrictions', 'yes', NOW), true) && (() => { const X = viaCard(['pregnant']); X.profile.lifeCard.asked = {}; LC.answerFollowUp(X, 'restrictions', 'unsure', NOW); const d = SP.dayPlan(X, { day: '2026-12-23', now: NOW, session: { planned: true } }); return SR.resolve(X, { now: NOW }).restrictions.careLimit && /care team/.test(d.action.text) && TG.conditionGuards(X, { now: NOW }).active.includes('stage.care-limit'); })());
  ok('7 sign-up order: health step (with the card) before the bloods step, before the plan', (() => { const m = /const OB_STEPS = \[([^\]]+)\]/.exec(src('js/app.js'))[1]; return m.indexOf("'obHealth'") < m.indexOf("'obBloods'") && m.indexOf("'obBloods'") < m.indexOf("'ob3'") && m.indexOf("'obMind'") < m.indexOf("'obHealth'"); })());
  ok('7 the old single chip is not offered in sign-up', !/id: 'pregnant'[^\n]*\n?/.test('') && !(await import('../js/health-intake.js')).chipsFor({ gender: 'woman', age: 30 }).some(c => c.id === 'pregnant'));
}

/* ===== 8. Recovery + breastfeeding + uncertain bleeding; a returning period; stopping lactation only ===== */
{ const S = viaCard(['postpartum', 'breastfeeding', 'unsure']);
  ok('8 recovery, breastfeeding and "unsure" kept together', LS.lifeStage(S).postpartum && LS.lifeStage(S).breastfeeding && S.profile.lifeCard.unsure);
  ok('8 no period is started by the card (it writes nothing into Cycle)', !/cycle\/(model|store|ui)/.test((src('js/lifestage-card.js') + src('js/stage-resolver.js') + src('js/stage-plan.js')).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '')));
  LC.applyCard(S, { picks: ['postpartum', 'breastfeeding', 'irregular'], use: true }, NOW + 1);
  ok('8 a returning period is her own answer; lactation and recovery stay on', S.profile.lifeCard.pattern === 'irregular' && LS.lifeStage(S).postpartum && LS.lifeStage(S).breastfeeding);
  LC.applyCard(S, { picks: ['postpartum', 'irregular'], use: true }, NOW + 2);
  const g = TG.conditionGuards(S, { now: NOW + 3 });
  ok('8 lactation stopped only: recovery support continues and impact is not opened', LS.lifeStage(S).postpartum && !LS.lifeStage(S).breastfeeding && g.active.includes('postpartum.safer') && g.noImpact && N.deficitHeld(S.profile) === 'recovery');
  ok('8 the day card still shows the recovery line', /recover/.test(SP.dayPlan(S, { day: '2026-12-23', now: NOW + 3, session: { planned: true } }).reason));
}

/* ===== 9. Same cycle phase, different symptoms; no hormone invention; no calendar prescriptions ===== */
{ const A = viaCard(['regular']), B = viaCard(['regular']);
  LC.setFeel(A, 'usual', '2026-12-23', NOW); LC.setFeel(B, 'easier', '2026-12-23', NOW);
  const da = SP.dayPlan(A, { day: '2026-12-23', now: NOW, session: { planned: true } }), db = SP.dayPlan(B, { day: '2026-12-23', now: NOW, session: { planned: true } });
  ok('9 same phase, different report → different option', da.action.text !== db.action.text && /shorter/i.test(db.action.text));
  ok('9 the plan modules never read a cycle phase, day or hormone value', !/phase|cycleDay|ovulat|luteal|follicular|estrogen|oestrogen|progesterone/i.test((src('js/stage-plan.js') + src('js/lifestage-card.js')).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '').replace(/'[^'\n]*'/g, '')));
  const I = viaCard(['irregular']);
  ok('9 irregular periods: no label, no test forced, no plan change', !TG.conditionGuards(I, { now: NOW }).active.length && !SR.resolve(I, { now: NOW }).restrictions.noCycleTimedTest && !/PCOS|PMOS|disorder|syndrome/i.test(JSON.stringify(SP.dayPlan(I, { day: '2026-12-23', now: NOW }))));
  const Pm = viaCard(['perimenopause']);
  ok('9 perimenopause: no automatic calorie cut hold, no all-out block, no hormone advice', N.deficitHeld(Pm.profile) === null && !TG.conditionGuards(Pm, { now: NOW }).noMax && SR.resolve(Pm, { now: NOW }).stages.perimenopause);
  ok('9 midlife path is preview only (unsigned)', SR.ruleLive('LS-MID-1') === false && !SR.resolve(Pm, { now: NOW }).rules.includes('LS-MID-1'));
  const Po = viaCard(['menopause']); Po.profile.lifeCard.asked = {}; LC.answerFollowUp(Po, 'post', 'yes', NOW);
  const fb = LC.FOLLOW_UPS.find(f => f.id === 'boneLimits');
  ok('9 postmenopause is her own or her clinician\'s report; a clinician limit is asked about', Po.profile.lifeCard.stages.postmenopause === true && !!fb);
  ok('9 lighter week is an offer from her own answers, with the days shown, undoable', (() => { const X = viaCard(['regular']); for (const d of ['2026-12-20', '2026-12-21', '2026-12-22']) LC.setFeel(X, 'easier', d, NOW); const o = LC.patternOffer(X, '2026-12-23'); if (!o || o.days.length !== 3) return false; LC.answerOffer(X, 'lighterWeek', 'yes', '2026-12-23', NOW); return LC.lighterWeekOn(X, '2026-12-24') && LC.undoOffer(X, 'lighterWeek', NOW) && !LC.lighterWeekOn(X, '2026-12-24'); })());
  ok('9 a declined offer stays declined', (() => { const X = viaCard(['regular']); for (const d of ['2026-12-20', '2026-12-21', '2026-12-22']) LC.setFeel(X, 'easier', d, NOW); LC.answerOffer(X, 'lighterWeek', 'no', '2026-12-23', NOW); return LC.patternOffer(X, '2026-12-23') === null; })());
}

/* ===== 10. Hormone reports and pregnancy: see tests/bloods2-*.test.mjs; here, the resolver side ===== */
{ const S = viaCard(['pregnant']);
  ok('10 pregnant, recovering, breastfeeding or unclear: no cycle-timed test', SR.resolve(S, { now: NOW }).restrictions.noCycleTimedTest && SR.resolve(viaCard(['breastfeeding']), { now: NOW }).restrictions.noCycleTimedTest && SR.resolve(viaCard(['postpartum']), { now: NOW }).restrictions.noCycleTimedTest);
  const bl = readdirSync(new URL('.', import.meta.url)).filter(f => /^bloods2-.*\.test\.mjs$/.test(f));
  ok('10 the bloods acceptance files exist', bl.length > 0, bl);
}

/* ===== 11. Revoking offline; a second device; what cannot be claimed ===== */
{ const S = viaCard(['pregnant']); LC.withdraw(S, NOW);
  ok('11 revoking works with no network: local plan is free of the answer at once', !LS.lifeStage(S).pregnant && !TG.conditionGuards(S, { now: NOW }).active.length);
  ok('11 the withdrawal is in the synced record itself (lifeCard state + cleared export), so the next sync carries it', S.profile.lifeCard.state === 'declined' && !('health' in (S.profile.lifeStageFrom || {})));
  const ui = src('js/lifestage-card-ui.js');
  ok('11 no claim that other devices are already updated', !/removed from (all|your other) devices|deleted everywhere now|all your devices/i.test(ui));
  // restrictions cannot be checked (resolver input broken): the guard fails safe to the older reader, never to "cleared"
  const B = woman(); B.profile.healthFlags = ['pregnant']; B.profile.lifeCard = { consent: { plan: NOW }, get stages() { throw new Error('unreadable'); } };
  let g = null; try { g = TG.conditionGuards(B, { now: NOW }); } catch { /* must not throw */ }
  ok('11 unreadable card: the workout guard still holds the safeguards it knows', !!g && g.active.includes('pregnancy.safer') && g.noMax);
}

console.log(`female-acceptance (${process.env.TZ || 'no TZ'}): ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
