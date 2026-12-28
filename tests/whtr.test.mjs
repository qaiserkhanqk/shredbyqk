// Waist to height (QK, 23 Dec 2026): the one body-shape measure. Bands, missing data, units, the one waist reader,
// the fallback, the too-light checks that stay, and what each plan rule now reads.
// Run: TZ=Asia/Dubai node tests/whtr.test.mjs
import * as W from '../js/whtr.js';
import * as WU from '../js/whtr-ui.js';
import * as H from '../js/heavier.js';
import * as P from '../js/personal.js';
import * as R from '../js/running.js';
import * as G from '../js/goalweight.js';
import * as N from '../js/nutrition.js';
import * as NT from '../js/nutrition-targets.js';
import * as L from '../js/longevity.js';
import { bodyComp } from '../js/bodycomp.js';

let pass = 0, fail = 0;
const check = (n, ok, d = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d !== '' ? '  — ' + (typeof d === 'string' ? d : JSON.stringify(d)) : ''}`); };
const NOW = Date.parse('2026-12-23T10:00:00+04:00'), DAY = 864e5;

/* ---------- the ratio and its classes ---------- */
check('ratio: waist ÷ height to two places (NICE worked example 96.5 ÷ 170 = 0.57)', W.ratio(96.5, 170) === 0.57 && W.ratio(85, 170) === 0.5 && W.ratio(84.9, 170) === 0.5 && W.ratio(84, 170) === 0.49);
check('missing or silly numbers → null, never a guess', [W.ratio(null, 170), W.ratio(90, null), W.ratio('', 170), W.ratio(34, 170), W.ratio(90, 90), W.ratio(250, 170), W.ratio(NaN, NaN)].every(x => x === null));
const band = r => W.bandOf(r)?.id;
check('classes: under 0.4, 0.4 to 0.49, 0.5 to 0.59, 0.6 or more', band(0.39) === 'low' && band(0.4) === 'under' && band(0.49) === 'under' && band(0.5) === 'over' && band(0.59) === 'over' && band(0.6) === 'high' && band(0.8) === 'high' && W.bandOf(null) === null);
check('every class says where its line comes from: NICE for 0.4, 0.5 and 0.6, [J] under 0.4', W.BANDS.every(b => /NICE NG246|\[J\]/.test(b.src)) && /\[J\]/.test(W.BANDS[0].src) && W.BANDS.slice(1).every(b => /rec 1\.9\.14/.test(b.src)));
check('no class labels the person or names a disease', W.BANDS.every(b => !/obes|overweight|fat\b|diabet|disease|risk|unhealthy/i.test(b.label)));
check('the member line and the tape line are the agreed ones', W.MEMBER_LINE === 'Keep your waist under half your height.' && /midway between your lowest rib and the top of your hip bone/.test(W.HOW) && /after breathing out/.test(W.HOW));

/* ---------- units ---------- */
check('inches are turned into cm once, at the field (34 in = 86.4 cm)', W.toCm(34, 'in') === 86.4 && W.toCm(86.4, 'cm') === 86.4 && W.toCm('', 'in') === null && W.toCm(-3) === null);
{ const S = { profile: { heightCm: 172 }, prefs: { tapeUnit: 'in' } };
  check('the tape step saves cm when the member works in inches', WU.save(S, '34', NOW) === 86.4 && S.longevity.tests[0].value === 86.4 && S.longevity.tests[0].id === 'waist' && S.profile.waistCm === 86.4 && S.profile.waistAt === NOW);
  check('…and refuses a reading that cannot be a waist', WU.save(S, '5', NOW) === null && WU.save(S, '', NOW) === null && S.longevity.tests.length === 1);
  check('the same reading is the ratio everywhere', W.whtrOf(S, NOW) === 0.5 && W.whtrOf(S.profile, NOW) === 0.5); }

/* ---------- one reader for every place a waist is kept ---------- */
const S = { profile: { sex: 'male', age: 40, heightCm: 180, weightKg: 90 },
  scans: [{ at: NOW - 40 * DAY, bf: 22, waistCm: 96 }], fitage: [{ at: NOW - 20 * DAY, waist: 94 }],
  longevity: { tests: [{ id: 'waist', value: 92, at: NOW - 5 * DAY }, { id: 'waist', value: 60, at: NOW - 1 * DAY, deletedAt: NOW }, { id: 'pushups', value: 30, at: NOW }] },
  lg: { fit: { waistCm: 95, date: '2026-12-01' }, metab: { waistCm: 97, waistDate: '2026-11-01' } } };
// The QK Longevity preview's inputs (S.lg) are private to that screen (tests/lg-privacy.test.mjs): not read here.
check('waistLog reads the three stores, oldest first, skips deleted and other tests, and leaves the private preview alone', W.waistLog(S).map(x => x.cm).join() === '96,94,92');
check('the newest reading wins', W.newestWaist(S, NOW).cm === 92 && W.newestWaist(S, NOW).fresh === true && W.whtrOf(S, NOW) === 0.51);
check('Body composition shows the same newest waist', bodyComp(S, NOW).waist.cm === 92);
check('syncWaist copies it to the profile once, then reports no change', W.syncWaist(S, NOW) === true && S.profile.waistCm === 92 && S.profile.waistAt === NOW - 5 * DAY && W.syncWaist(S, NOW) === false);
check('a profile alone gives the same answer as the whole state', W.whtrOf(S.profile, NOW) === W.whtrOf(S, NOW));
check('nothing on file → null; no height → null', W.whtrOf({ profile: { heightCm: 180 } }, NOW) === null && W.whtrOf({ waistCm: 90 }, NOW) === null && W.whtrOf(null) === null && W.whtrOf({}) === null);
check('a reading older than 180 days no longer counts', W.whtrOf({ heightCm: 180, waistCm: 92, waistAt: NOW - 181 * DAY }, NOW) === null && W.whtrOf({ heightCm: 180, waistCm: 92, waistAt: NOW - 179 * DAY }, NOW) === 0.51 && W.FRESH_DAYS === 180);
check('an older save with a waist and no date still counts', W.whtrOf({ heightCm: 180, waistCm: 92 }, NOW) === 0.51);
check('in pregnancy a waist is not read as body shape', W.whtrOf({ heightCm: 165, waistCm: 100, pregnant: true }, NOW) === null && W.whtrOf({ heightCm: 165, waistCm: 100, healthFlags: ['pregnant'] }, NOW) === null);

/* ---------- what the member reads ---------- */
const mr = (waistCm, more = {}) => W.memberResult({ heightCm: 180, weightKg: 90, age: 40, waistCm, ...more }, NOW);
check('under half: no advice to lose anything', /under half your height\. Keep it there/.test(mr(85).line) && /Nothing to bring down/.test(mr(70).line));
check('0.5 to 0.59: the one line, with the member\'s own number', mr(95).line === 'Keep your waist under half your height. For you that is under 90 cm.' && mr(95).title === 'Just over half your height');
check('0.6 or more: the same line plus a routine check with the doctor', /^Keep your waist under half your height\. For you that is under 90 cm\./.test(mr(110).line) && /routine check with your doctor/.test(mr(110).line));
const allText = [mr(70), mr(85), mr(95), mr(110), mr(140)].map(x => x.title + ' ' + x.line).join(' ') + W.HOW + W.MEMBER_LINE + W.BANDS.map(b => b.label).join(' ') + WU.cardHtml({ profile: { heightCm: 180, age: 40, waistCm: 110 } }, NOW) + (W.offerTape({ profile: { heightCm: 180, weightKg: 110, age: 40 } }, NOW)?.text || '');
check('never a disease name, a label for the person, a promise or a banned word', !/\bBMI\b|body mass|obes|overweight|diabet|heart disease|stroke|cancer|accurate|validated|diagnose|\btreat|\bcure|unlock|elevate|revolutionise|game-changer|guarantee/i.test(allText), allText.match(/\bBMI\b|body mass|obes|overweight|diabet|accurate|validated|diagnose|\btreat|\bcure/i)?.[0]);
check('the card says where the reading is kept; the screen it sits on carries "Not a diagnosis" (tests/whtr-ui.cjs)', /Stays on this phone/.test(WU.cardHtml({ profile: { heightCm: 180, age: 40 } }, NOW)));
check('no waist on file → nothing is said about body shape', mr(null) === null && W.memberResult({ profile: { heightCm: 180, weightKg: 130, age: 40 } }, NOW) === null);
check('nothing is said to anyone under 18, or in pregnancy', mr(110, { age: 16 }) === null && mr(110, { pregnant: true }) === null);
check('the card: asks for the tape when there is no reading, with one field and one filled button', (h => /Not measured yet/.test(h) && /<details id="whtrStep" open>/.test(h) && (h.match(/<input /g) || []).length === 1 && (h.match(/class="cta"/g) || []).length === 1 && h.includes(W.HOW))(WU.cardHtml({ profile: { heightCm: 180, age: 40 } }, NOW)));
check('the card: shows the ratio and the line once measured; inches when the member uses inches', (h => /id="whtrRatio"[^>]*>0\.61</.test(h) && /Over half your height/.test(h))(WU.cardHtml({ profile: { heightCm: 180, age: 40, waistCm: 110 } }, NOW)) && /Waist \(inches\)/.test(WU.cardHtml({ profile: { heightCm: 180 }, prefs: { tapeUnit: 'in' } }, NOW)));
check('the card: no height → asks for height, no field; under 18 or pregnancy → no card', WU.cardHtml({ profile: { heightCm: 165, age: 16 } }, NOW) === '' && /Add your height/.test(WU.cardHtml({ profile: {} }, NOW)) && !/<input/.test(WU.cardHtml({ profile: {} }, NOW)) && WU.cardHtml({ profile: { heightCm: 165, pregnant: true } }, NOW) === '');

/* ---------- offering the tape step ---------- */
check('offered when a rule runs on the fallback: the high step, or a weight-loss goal', !!W.offerTape({ profile: { heightCm: 178, weightKg: 100, age: 30 } }, NOW) && !!W.offerTape({ profile: { heightCm: 178, weightKg: 75, age: 30, goal: 'lose' } }, NOW));
check('not offered when nothing would use it, once measured, under 18, in pregnancy or with no height', [{ heightCm: 178, weightKg: 75, age: 30, goal: 'gain' }, { heightCm: 178, weightKg: 100, age: 30, waistCm: 100 }, { heightCm: 178, weightKg: 100, age: 16 }, { heightCm: 178, weightKg: 100, age: 30, pregnant: true }, { weightKg: 100, age: 30, goal: 'lose' }].every(p => W.offerTape({ profile: p }, NOW) === null));
check('an old reading is offered again, in plain words', (o => o && o.stale && /over 6 months old/.test(o.text))(W.offerTape({ profile: { heightCm: 178, weightKg: 100, age: 30 }, scans: [{ at: NOW - 300 * DAY, waistCm: 100 }] }, NOW)));
check('the offer is one 44 px tap to the tape step', (h => /data-go="bodycomp"/.test(h) && /min-height:44px/.test(h))(WU.offerHtml({ profile: { heightCm: 178, weightKg: 100, age: 30 } }, NOW)) && WU.offerHtml({ profile: { heightCm: 178, weightKg: 100, age: 30, waistCm: 100 } }, NOW) === '');

/* ---------- the fallback, and the checks that stay on weight for height ---------- */
const man = { sex: 'male', age: 30, heightCm: 178, weightKg: 75 }, heavy = { ...man, weightKg: 100 }; // 23.7 and 31.6 kg/m²
check('sizeLevel: the waist decides when there is one, the fallback when there is not, and says which', W.sizeLevel({ ...heavy, waistCm: 85 }, NOW).level === 'under' && W.sizeLevel({ ...heavy, waistCm: 85 }, NOW).by === 'waist' && W.sizeLevel({ ...man, waistCm: 95 }, NOW).level === 'mid' && W.sizeLevel({ ...man, waistCm: 110 }, NOW).level === 'high'
  && W.sizeLevel(heavy, NOW).level === 'high' && W.sizeLevel(heavy, NOW).by === 'fallback' && W.sizeLevel({ ...man, weightKg: 85 }, NOW).level === 'mid' && W.sizeLevel(man, NOW).level === 'under' && W.sizeLevel({}, NOW).level === null);
check('too-light check kept: under 18.5 for height, on the weight alone', W.underRange({ heightCm: 180, weightKg: 59 }) && !W.underRange({ heightCm: 180, weightKg: 60 }) && W.underRange({ heightCm: 180 }, 55) && !W.underRange({}) && W.UNDER_RANGE === 18.5);
check('a small waist never switches the too-light checks off or on', N.deficitHeld({ ...man, weightKg: 55, waistCm: 70 }) === 'underweight' && N.deficitHeld({ ...man, waistCm: 70 }) === null);
check('goal weight: the too-low warning is unchanged and has no index name', (a => a.notes.some(n => /under the healthy weight range for your height/.test(n)) && !/BMI/i.test(JSON.stringify(a)) && !('bmi' in a))(G.assess({ kg: 62, heightCm: 180, targetKg: 58, days: 70, tdee: 2400, floor: 1500 })));

/* ---------- each plan rule ---------- */
// Joints (js/heavier.js, js/personal.js): tested with tests/heavier.test.mjs; here the two that could silently drift.
check('joints: no waist → nobody loses the protection they had (fallback 30)', H.tier(heavy) === 'higher' && H.lowImpactOn(heavy) && P.cautious({ ...heavy, experience: 'some' }) && H.tier(man) === null);
// 23 Dec 2026 (merge review): either measure switches it on; a smaller waist no longer removes it from a heavier member.
check('joints: a 0.6 waist adds the protection, a smaller waist never removes it, the member can switch it off', H.lowImpactOn({ ...man, waistCm: 107 }) && H.lowImpactOn({ ...heavy, waistCm: 100 }) && !H.lowImpactOn({ ...man, waistCm: 107, lowImpact: false }));
// Running
const run = (profile, extra = {}) => R.planFor({ profile, run: { plan: { id: 'first5k', days: 3, slower: true }, log: [], done: {}, ...extra } });
// 23 Dec 2026 (merge review): a heavier runner keeps the gentler start whatever the waist reads.
check('running: the gentler note follows either measure', /under 3 km/.test(run(heavy).notes[0]) && /under 3 km/.test(run({ ...heavy, waistCm: 100, waistAt: Date.now() }).notes[0]) && /under 3 km/.test(run({ ...man, waistCm: 110, waistAt: Date.now() }).notes[0]) && !/under 3 km/.test(run(man).notes[0]));
check('running: slowerTrack reads jointLoad, and its words name no index', R.slowerTrack({ jointLoad: true }).on && !R.slowerTrack({}).on && R.slowerTrack({ jointLoad: true }).why[0] === 'your joints carry more load at your current weight');
// Pace bands
const goal = o => G.assess({ kg: 80, heightCm: 178, targetKg: 74, tdee: 2600, floor: 1500, now: NOW, ...o }); // 80 kg at 178 cm = 25.2 kg/m²
check('pace: 0.8% a week is "fast" on the leanest step and "steady" on the others', goal({ days: 66, waistCm: 85, waistAt: NOW }).band === 'aggressive' && goal({ days: 66, waistCm: 95, waistAt: NOW }).band === 'sustainable' && goal({ days: 66 }).band === 'sustainable', [goal({ days: 66, waistCm: 85, waistAt: NOW }).perWeekPct]);
check('pace: the step used is on the result, by name', goal({ days: 66, waistCm: 85, waistAt: NOW }).size === 'under' && goal({ days: 66, waistCm: 110, waistAt: NOW }).size === 'high' && goal({ days: 66 }).size === 'mid');
check('pace: never over 1.5 kg a week at any size', ['under', 'mid', 'high', null].every(l => G.paceLimit(200, l, 'aggressive') <= G.MAX_KG_WEEK) && G.paceLimit(60, 'under') === 0.42 && G.paceLimit(120, 'mid') === 1);
// Protein reference weight
const big = { sex: 'male', age: 35, heightCm: 178, weightKg: 130, trainDays: 3, dietGoal: 'maintain' }; // 41 kg/m²
const ref130 = 25 * 1.78 * 1.78 + 0.4 * (130 - 25 * 1.78 * 1.78);
check('protein: reference weight at the high step (fallback over 30, as before)', Math.abs(W.referenceWeightKg(big, NOW) - ref130) < 0.01 && W.referenceWeightKg({ ...big, weightKg: 95 }, NOW) === 95 && W.referenceWeightKg({ ...big, weightKg: 96 }, NOW) < 96);
check('protein: with a waist the 0.6 line decides', W.referenceWeightKg({ ...big, weightKg: 100, waistCm: 95 }, NOW) === 100 && W.referenceWeightKg({ ...big, weightKg: 90, waistCm: 110 }, NOW) < 90 && W.referenceWeightKg({ ...big, weightKg: 70, waistCm: 110 }, NOW) === 70);
check('protein: targets() uses it', N.targets(big).protein === Math.round(ref130 * 1.8) && N.targets({ ...big, weightKg: 100, waistCm: 95, waistAt: Date.now() }).protein === 180);
// Energy floor: a safety floor, only ever widened
const lean = { sex: 'female', age: 30, heightCm: 165, weightKg: 58, trainDays: 4 }, solid = { ...lean, weightKg: 72 }; // 21.3 and 26.4 kg/m²
check('energy floor: on for the lean member as before', NT.eaFloorFallback(lean, 0) > 0 && NT.eaFloorFallback(solid, 0) === 0);
check('energy floor: a waist under half the height switches it on for a heavier, muscular member', NT.eaFloorFallback({ ...solid, waistCm: 78, waistAt: NOW }, 0) > 0);
check('energy floor: a larger waist never switches it off', NT.eaFloorFallback({ ...lean, waistCm: 90, waistAt: NOW }, 0) === NT.eaFloorFallback(lean, 0));
// Longevity reads the same implementation
check('Longevity: the waist-to-height domain comes from js/whtr.js', L.domains({ heightCm: 170, waist: 85 }).whtr === W.ratio(85, 170) && L.domains({ heightCm: 170, waist: 85 }).shape === 100 && L.domains({ heightCm: 170, waist: 102 }).shape === Math.round(W.shapeScore(0.6)) && L.domains({ heightCm: 170 }).shape === null);

// 23 Dec 2026: the target line follows the member's tape unit.
check('inches: the target line reads in inches, cm is left alone', WU.inUnit('Aim for under 89 cm.', 'in') === 'Aim for under 35 in.' && WU.inUnit('Aim for under 89 cm.', 'cm') === 'Aim for under 89 cm.');

console.log(`\nwhtr: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
