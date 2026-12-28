// Twin brief, requirement 05: life stages (25 Dec 2026).
//   • pregnancy said directly and pregnancy passed on from an authorised Cycle source give the same eligibility
//     everywhere (v332: direct made Longevity's Fitness Age and Metabolic Health "ineligible"; through Cycle they
//     stayed "ready" / "partial");
//   • weeks 8, 20 and 34, trying to conceive, birth, recovery after birth, breastfeeding, the unclear tick, correction;
//   • an old dieting allowance never lowers a pregnancy target (v332: 1,900 became 1,750);
//   • no generic calorie figure while the stage's own rule is unsigned: tracking without a prescriptive target
//     (v332: 1,860 kcal at weeks 8, 20 and 34 alike);
//   • a cut that a stage paused never restarts by itself; minors get no adult formulas.
// Run: TZ=Asia/Dubai node tests/tw-lifestage.test.mjs   (and TZ=Asia/Karachi)
import * as N from '../js/nutrition.js';
import * as NT from '../js/nutrition-targets.js';
import * as LS from '../js/lifestage.js';
import * as NOCAL from '../js/nocal.js';
import * as PAT from '../js/nutrition-patterns.js';
import * as L from '../js/lg-core.js';
import { lgModel } from '../js/lg-model.js';
import { cardHtml as waistCard } from '../js/whtr-ui.js';
import { review } from '../js/weekreview.js';
import { RULES as STAGE_RULES, ruleApproved as stageRuleApproved } from '../js/stage-rules.js';
import { RULE_REVIEW, ruleApproved } from '../js/nutrition-conditions.js';
import { resolve } from '../js/stage-resolver.js';
import { readFileSync } from 'node:fs';

let fails = 0, n = 0;
const ok = (name, cond, got) => { n++; if (!cond) { fails++; console.log(`FAIL ${name}${got !== undefined ? ` — ${JSON.stringify(got).slice(0, 700)}` : ''}`); } };
const NOW = Date.parse('2026-12-25T08:00:00Z'), DAY = 864e5, tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
const pad = x => String(x).padStart(2, '0'), ymd = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const base = (extra = {}) => ({ sex: 'female', gender: 'woman', age: 30, weightKg: 66, heightCm: 168, activity: 'low', trainDays: 0, goal: 'maintain', ...extra });
/** The same pregnancy, said five ways. 'cycle' is what js/app.js records when Cycle passes it on with her permission. */
const SOURCES = {
  direct: p => { p.pregnant = true; },
  cycle: p => { LS.setLifeStage(p, 'cycle', { pregnant: true }, NOW); },
  skin: p => { LS.setLifeStage(p, 'skin', { pregnant: true }, NOW); },
  card: p => { LS.setLifeStage(p, 'health', { pregnant: true }, NOW); },
  intake: p => { p.health = { pregnant: true }; },
};
const lgInput = () => ({ lg: { fit: { age: 30, waistCm: 79, rhr: 64, rhrProtocol: 'seated-rest', activity: { modDays: 5, modMinPerDay: 30, vigDays: 0, vigMinPerDay: 0 }, date: ymd(NOW) }, metab: { region: 'south-asian', bp: { sys: 118, dia: 76, setting: 'clinic', date: ymd(NOW) }, treat: { bp: false } } } });

/* ================= One answer everywhere (probe X2) ================= */
{
  const none = { profile: base(), ...lgInput() }, r0 = lgModel(none, { now: NOW, tz });
  ok('control: not pregnant → Longevity does not refuse for pregnancy', r0.fit.status === 'ready' && r0.met.reason !== 'pregnancy' && r0.met.status !== 'ineligible', { fit: r0.fit.status, met: r0.met.status });
  const rows = {};
  for (const [src, say] of Object.entries(SOURCES)) {
    const S = { profile: base({ goal: 'lose' }), ...lgInput(), sessions: [], food: { log: [] } }; say(S.profile);
    const r = lgModel(S, { now: NOW, tz }), t = N.targets(S.profile), ls = LS.lifeStage(S), res = resolve(S, { now: NOW });
    rows[src] = { pregnant: ls.pregnant, fit: r.fit.status, fitWhy: r.fit.reason, met: r.met.status, metWhy: r.met.reason, held: t.held, trackOnly: t.trackOnly === true, noCal: NOCAL.on(S), waist: waistCard(S, NOW) === '', pn: LS.pregnantNow(S), noCut: res?.restrictions?.noCalorieCut === true };
  }
  const want = JSON.stringify(rows.direct);
  ok('direct pregnancy: Longevity fitness and metabolic are ineligible, the cut is held, no calorie figure, no waist card', rows.direct.fit === 'ineligible' && rows.direct.met === 'ineligible' && rows.direct.fitWhy === 'pregnancy' && rows.direct.held === 'pregnant' && rows.direct.trackOnly && rows.direct.noCal && rows.direct.waist && rows.direct.pn, rows.direct);
  for (const src of Object.keys(SOURCES)) ok(`pregnancy said through "${src}" gives exactly the same answers as direct`, JSON.stringify(rows[src]) === want, rows[src]);
  // The weekly review must not suggest an extra session either.
  const S = { profile: base(), sessions: [], food: { log: [] } }; LS.setLifeStage(S.profile, 'cycle', { pregnant: true }, NOW);
  const direct = { profile: base({ pregnant: true }), sessions: [], food: { log: [] } };
  ok('weekly review: the same "rest and recovery" line for Cycle-sourced pregnancy as for direct', (() => { try { return review(S, { now: NOW }).next === review(direct, { now: NOW }).next; } catch (e) { return String(e); } })() === true);
  ok('no reader of this file set is left on profile.pregnant alone', ['lg-model.js', 'whtr-ui.js', 'weekreview.js'].every(f => !/profile\??\.pregnant\b(?! ===|\s*=)/.test(readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, '')) && /pregnantNow\(S\)/.test(readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8'))));
}

/* ================= Weeks 8, 20, 34 (probe L7) ================= */
{
  const seen = [];
  for (const week of [8, 20, 34]) {
    const p = base({ pregnant: true, dueDate: ymd(NOW + (40 - week) * 7 * DAY) });
    const st = PAT.stageOf(p, NOW), t = N.targets(p), S = { profile: p };
    seen.push({ week: st.week, trimester: st.trimester, trackOnly: t.trackOnly === true, stage: t.trackStage, why: t.trackWhy, noCal: NOCAL.on(S), added: t.patternKcal || 0 });
    ok(`week ${week}: read as week ${week}, trimester ${week <= 13 ? 1 : week <= 27 ? 2 : 3}`, st.week === week && st.trimester === (week <= 13 ? 1 : week <= 27 ? 2 : 3), st);
    ok(`week ${week}: no prescriptive calorie figure (the rule is unsigned): tracking only, with the reason`, t.trackOnly === true && t.trackStage === 'pregnant' && t.trackWhy === NT.STAGE_TRACK.pregnant && NOCAL.on(S) === true && NOCAL.stageOnly(S) === true, seen.at(-1));
    ok(`week ${week}: the member's own "show calories" switch does not bring the generic figure back`, NOCAL.on({ profile: p, prefs: { noCalories: false } }) === true);
    ok(`week ${week}: protein and the floors are still worked out behind the scenes`, t.protein > 0 && t.floor > 0 && t.kcal >= t.floor);
  }
  ok('the register is still empty: nothing here approved a rule', !STAGE_RULES.some(r => stageRuleApproved(r.id)) && !ruleApproved('pregnant.pattern') && !ruleApproved('breastfeeding.pattern') && !Object.values(RULE_REVIEW || {}).some(r => r?.status === 'approved'));
  // Positive control with a test-only reviewer stub (never written to the register): the figure shows, and it differs by stage.
  const stub = id => id === 'pregnant.pattern' || id === 'breastfeeding.pattern';
  const k = week => N.targets(base({ pregnant: true, dueDate: ymd(NOW + (40 - week) * 7 * DAY) }), { approved: stub });
  const [a, b, c] = [8, 20, 34].map(k);
  ok('control (reviewer stub): once the rule is signed the figure shows, and weeks 8, 20 and 34 are not one number', !a.trackOnly && !b.trackOnly && !c.trackOnly && b.kcal > a.kcal && c.kcal > b.kcal, [a.kcal, b.kcal, c.kcal]);
  ok('control: someone who is not pregnant keeps the calorie figure', NOCAL.on({ profile: base() }) === false && N.targets(base()).trackOnly === undefined);
}

/* ================= An old dieting allowance (Science-Checks "No pregnancy reduction from dieting history") ================= */
{
  for (const dieted of ['recent', 'long']) {
    const plain = N.targets(base({ dieted })).kcal, never = N.targets(base()).kcal;
    ok(`control: "${dieted}" dieting lowers a non-pregnant member's everyday estimate`, plain < never, { plain, never });
    for (const [src, say] of Object.entries(SOURCES)) {
      const p0 = base(), p1 = base({ dieted }); say(p0); say(p1);
      ok(`pregnant (${src}), dieted "${dieted}": the target is not lowered`, N.targets(p1).kcal === N.targets(p0).kcal && N.maintenance(p1).adapt === 1 && N.maintenance(p1).tdee === N.maintenance(p0).tdee, [N.targets(p0).kcal, N.targets(p1).kcal]);
    }
    for (const stage of [{ breastfeeding: true }, { postpartum: true }]) {
      const p0 = base(), p1 = base({ dieted }); LS.setLifeStage(p0, 'cycle', stage, NOW); LS.setLifeStage(p1, 'cycle', stage, NOW);
      ok(`${Object.keys(stage)[0]}, dieted "${dieted}": the target is not lowered`, N.targets(p1).kcal === N.targets(p0).kcal);
    }
  }
  // The probe's own pair: 66 kg, 168 cm, 28, mid activity.
  const probe = d => N.targets({ sex: 'female', weightKg: 60, heightCm: 165, age: 30, activity: 'low', goal: 'maintain', pregnant: true, ...(d ? { dieted: d } : {}) }).kcal;
  ok('pregnant with and without a dieting history: one number', probe(null) === probe('long') && probe(null) === probe('recent'), [probe(null), probe('recent'), probe('long')]);
}

/* ================= Trying, birth, recovery, breastfeeding, unclear, correction ================= */
{
  // Trying to conceive: no hold of food, no tracking-only mode; supplements and products are restricted (unchanged).
  const T = { profile: base({ goal: 'lose' }) }; LS.setLifeStage(T.profile, 'health', { trying: true }, NOW);
  const lt = LS.lifeStage(T), tt = N.targets(T.profile);
  ok('trying to conceive: not treated as pregnant; calorie figure shown; products and supplements restricted', lt.trying && !lt.pregnant && !lt.holdsCut && lt.avoidProducts && lt.restrictSupps && !tt.trackOnly && !tt.held && NOCAL.on(T) === false && LS.pregnantNow(T) === false, { lt, held: tt.held });

  // Pregnancy with a cut chosen → the cut is held and marked; the birth comes; nothing restarts by itself.
  const S = { profile: base({ goal: 'lose' }) }; LS.setLifeStage(S.profile, 'cycle', { pregnant: true }, NOW);
  const cut = N.targets(base({ goal: 'lose' })).kcal, everyday = N.targets(base()).kcal;
  ok('fixture: a cut and an everyday level that differ', cut < everyday, { cut, everyday });
  LS.noteCutHold(S.profile, LS.lifeStage(S), NOW);
  ok('pregnant with a cut chosen: held at the everyday level, tracking only', N.targets(S.profile).held === 'pregnant' && N.targets(S.profile).kcal === everyday && N.targets(S.profile).trackOnly === true);
  LS.setLifeStage(S.profile, 'cycle', { pregnant: false, postpartum: true }, NOW + DAY); // the birth
  const afterBirth = N.targets(S.profile), lb = LS.lifeStage(S);
  ok('birth → recovery: no cut, tracking only with the recovery wording, Longevity no longer refuses for pregnancy', lb.postpartum && !lb.pregnant && afterBirth.held === 'recovery' && afterBirth.trackOnly === true && afterBirth.trackStage === 'recovery' && afterBirth.trackWhy === NT.STAGE_TRACK.recovery && afterBirth.kcal === everyday && LS.pregnantNow(S) === false, { lb, held: afterBirth.held });
  LS.setLifeStage(S.profile, 'cycle', { postpartum: true, breastfeeding: true }, NOW + 2 * DAY);
  const bf = N.targets(S.profile);
  ok('breastfeeding: no cut, tracking only with the breastfeeding wording', bf.held === 'pregnant' && bf.trackOnly === true && bf.trackStage === 'breastfeeding' && bf.trackWhy === NT.STAGE_TRACK.breastfeeding && NOCAL.on(S) === true, { held: bf.held, stage: bf.trackStage });
  LS.setLifeStage(S.profile, 'cycle', { pregnant: false, postpartum: false, breastfeeding: false }, NOW + 200 * DAY); // the stage ends
  const ended = N.targets(S.profile);
  ok('the stage ends: the calorie figure returns, and the cut does NOT restart by itself', !LS.lifeStage(S).any && ended.trackOnly === undefined && NOCAL.on(S) === false && ended.held === 'stagePause' && ended.kcal === everyday, { held: ended.held, kcal: ended.kcal });
  ok('…only her own "Restart my cut" brings it back', LS.resumeCut(S.profile, NOW + 201 * DAY) === true && N.targets(S.profile).held === undefined && N.targets(S.profile).kcal === cut);

  // Withdrawn Cycle permission (js/app.js → dropLifeStage): the same "ended" path, no silent restart.
  const W = { profile: base({ goal: 'lose' }) }; LS.setLifeStage(W.profile, 'cycle', { pregnant: true }, NOW); LS.noteCutHold(W.profile, LS.lifeStage(W), NOW);
  LS.dropLifeStage(W.profile, 'cycle');
  ok('Cycle permission withdrawn: the stage is no longer read, and the cut still waits for her', !LS.lifeStage(W).any && N.targets(W.profile).held === 'stagePause' && N.targets(W.profile).trackOnly === undefined && lgModel({ ...W, ...lgInput() }, { now: NOW, tz }).fit.reason !== 'pregnancy');

  // The unclear tick ("pregnant or breastfeeding"): every safeguard on, neutral words.
  const U = { profile: base({ goal: 'lose', healthFlags: ['pregnant'] }) }, lu = LS.lifeStage(U), tu = N.targets(U.profile);
  ok('unclear tick: safeguards on (no cut, tracking only, Longevity refuses), and she is not called pregnant', lu.unclear === true && lu.pregnant === true && tu.held === 'pregnant' && tu.trackOnly === true && tu.trackStage === 'unclear' && !/^While you are pregnant/.test(tu.trackWhy) && /"pregnant or breastfeeding" is ticked/.test(tu.trackWhy) && lgModel({ ...U, ...lgInput() }, { now: NOW, tz }).fit.status === 'ineligible', { lu, why: tu.trackWhy });
  // Correction: she clears the tick.
  U.profile.healthFlags = [];
  ok('correction: the tick removed → figure back; a cut that was never marked paused simply applies', !LS.lifeStage(U).any && N.targets(U.profile).trackOnly === undefined && N.targets(U.profile).kcal === cut);
  // Correction of a mistaken entry in one source while another still says so: still pregnant.
  const C = { profile: base() }; LS.setLifeStage(C.profile, 'cycle', { pregnant: true }, NOW); LS.setLifeStage(C.profile, 'skin', { pregnant: true }, NOW);
  LS.setLifeStage(C.profile, 'skin', { pregnant: false }, NOW + DAY);
  ok('two sources, one corrected: the other still stands', LS.pregnantNow(C) === true && N.targets(C.profile).trackOnly === true);
}

/* ================= Minors ================= */
{
  const kid = base({ age: 16, goal: 'lose' }), tk = N.targets(kid);
  ok('under 18: no calorie cut from the adult formula, whatever was chosen', tk.held === 'under18' && tk.kcal >= N.targets(base({ age: 16 })).kcal);
  ok('under 18: Metabolic Health is adults only', L.metabolicHealth({ age: 16, sex: 'female', waistCm: 70 }).status === 'ineligible' && L.metabolicHealth({ age: 16, sex: 'female', waistCm: 70 }).reason === 'adult-only');
  ok('under 18: no waist card', waistCard({ profile: kid }, NOW) === '');
  const kp = base({ age: 16, pregnant: true, dieted: 'long' }), tkp = N.targets(kp);
  ok('under 18 and pregnant: both holds apply (no cut, no dieting allowance, no figure)', tkp.trackOnly === true && N.maintenance(kp).adapt === 1 && NOCAL.on({ profile: kp }) === true);
}

/* ================= What leaves the screen: coach summary and chat context ================= */
{
  const { foodWeekSummary } = await import('../js/foodsync.js');
  const log = Array.from({ length: 5 }, (_, i) => ({ at: NOW - i * DAY, name: 'Daal and rice', kcal: 600, protein: 25, carbs: 80, fat: 15 }));
  const plain = foodWeekSummary({ profile: base(), food: { log } }, NOW);
  ok('control: not pregnant → the weekly summary carries the calorie target', plain?.target?.kcal > 0, plain?.target);
  for (const [src, say] of Object.entries(SOURCES)) {
    const S = { profile: base(), food: { log } }; say(S.profile);
    const w = foodWeekSummary(S, NOW);
    ok(`pregnant (${src}): the weekly summary for the coach and the chat carries no calorie target; protein stays`, w?.target && w.target.kcal === null && w.target.protein > 0, w?.target);
  }
}

/* ================= Wording ================= */
{
  const all = Object.values(NT.STAGE_TRACK).join(' ');
  ok('no banned word, no figure and no promise in the tracking-only lines', !/\b(accurate|validated|diagnos\w*|treat\w*|cure\w*|unlock|elevate|revolutionise|game-changer)\b/i.test(all) && !/\d/.test(all));
  ok('each line says who decides: a doctor or midwife', Object.values(NT.STAGE_TRACK).every(t => /doctor/.test(t) && /midwife/.test(t)));
}
console.log(fails ? `tw-lifestage: ${fails} of ${n} FAILED` : `tw-lifestage: all ${n} pass`);
process.exit(fails ? 1 : 0);
