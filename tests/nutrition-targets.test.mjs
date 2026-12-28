// Targets that read training, age and conditions; one water goal (23 Dec 2026, audit 03 findings 2, 5, 7).
import * as N from '../js/nutrition.js';
import * as T from '../js/nutrition-targets.js';
import { targetOn } from '../js/food-target.js';
import { waterPlan, LIMIT_TEXT } from '../js/water.js';
import { waterGoal } from '../js/weekly.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  ' + detail}`); if (!ok) fails++; };
const M = { weightKg: 75, heightCm: 178, age: 30, sex: 'male', dietGoal: 'lose', job: 'desk', trainDays: 4 };
const W = { weightKg: 58, heightCm: 165, age: 28, sex: 'female', dietGoal: 'lose', job: 'desk', trainDays: 4 };

/* ---------- energy-availability floor without body fat ---------- */
check('fat-free mass estimate: 75 kg, 178 cm man ≈ 60 kg; 58 kg, 165 cm woman ≈ 39 kg', Math.abs(T.ffmEstimate(M) - 60) < 2 && Math.abs(T.ffmEstimate(W) - 39) < 2, `${T.ffmEstimate(M)} ${T.ffmEstimate(W)}`);
check('no body-fat figure → there is now a floor (it was 0)', N.eaFloorKcal(W) > 1200 && N.eaFloorKcal(M) > 1800, `${N.eaFloorKcal(W)} ${N.eaFloorKcal(M)}`);
check('the floor is 30 kcal per kg of fat-free mass plus the session', Math.abs(N.eaFloorKcal(W) - (30 * T.ffmEstimate(W) + N.sessionKcal(W))) < 1);
check('a body-fat figure still wins when given', N.eaFloorKcal({ ...W, bodyFat: 25 }) === 30 * 58 * 0.75 + N.sessionKcal(W));
check('with no waist on file and weight for height at 25 or more, the estimate is not used', N.eaFloorKcal({ ...M, weightKg: 95 }) === 0);
check('missing height → no floor, no crash', N.eaFloorKcal({ weightKg: 70, sex: 'male' }) === 0);
const tw = N.targets(W);
check('a lean woman\'s cut never plans under the floor, and never over maintenance', tw.kcal >= tw.eaFloor && tw.kcal <= tw.tdee && tw.eaFloor > 0, JSON.stringify({ k: tw.kcal, f: tw.eaFloor, t: tw.tdee }));
check('the floor never adds food on maintenance', N.targets({ ...W, dietGoal: 'maintain' }).kcal === Math.round(N.maintenance(W).tdee / 10) * 10);

/* ---------- default cut and pace ---------- */
const big = { weightKg: 110, heightCm: 185, age: 30, sex: 'male', dietGoal: 'lose', job: 'physical', trainDays: 5 }, tb = N.targets(big);
check('default cut: never more than 500 kcal a day under the burn', tb.tdee - tb.kcal <= 505 && tb.tdee - tb.kcal >= 490, `${tb.tdee} − ${tb.kcal}`);
const sm = { weightKg: 62, heightCm: 160, age: 45, sex: 'female', dietGoal: 'lose', job: 'desk', trainDays: 0, bodyFat: 38 }, ts = N.targets(sm);
check('…and still 20% when that is the smaller cut', ts.kcal === Math.max(ts.floor, Math.round(N.maintenance(sm).tdee * 0.8 / 10) * 10), `${ts.kcal} of ${ts.tdee}`);
check('the fastest pace is 0.7% of body weight a week', N.PACES.find(p => p.id === 'faster').pct === 0.7 && Math.max(...N.PACES.map(p => p.pct)) === 0.7);

/* ---------- protein and age ---------- */
const old = { weightKg: 70, heightCm: 165, age: 70, sex: 'female', dietGoal: 'lose', job: 'desk', trainDays: 0 }, to = N.targets(old);
check('65 and over: protein is never under 1.2 g/kg', to.protein >= Math.round(1.2 * 70), String(to.protein));
// 25 Dec 2026 (Digital Twin brief 07.04): this used to expect an automatic 0.8 g/kg. The right amount in kidney disease
// depends on stage and treatment (dialysis needs more), so no number is set: the target is withheld and says who sets it.
check('…but with kidney disease no protein target is set (withheld, not 0.8 g/kg and not 1.2)', (t => t.protein === null && t.proteinHeld === 'declared' && /kidney doctor or dietitian/.test(t.proteinHeldWhy) && t.kcal > 0)(N.targets({ ...old, healthFlags: ['kidney'] })));
check('per-meal protein line from 65 only', /about 30 g/.test(T.proteinMealNote(old)) && T.proteinMealNote(M) === null);

/* ---------- missed periods while in a cut ---------- */
T.setFuelHold(true);
check('fuel hold: the cut ends (maintenance) and the doctor line shows', N.deficitHeld(W) === 'fuel' && N.targets(W).kcal === Math.round(N.maintenance(W).tdee / 10) * 10 && /talk to a doctor/.test(N.targets(W).heldWhy));
check('fuel hold never applies to a man', N.deficitHeld(M) === null);
T.setFuelHold(false);
check('lifting the hold returns the usual plan', N.deficitHeld(W) === null && !N.targets(W).held);

/* ---------- carbohydrate follows training ---------- */
check('bands: 4 × 60 min → light 3–5; 7 × 75 min → about an hour a day 5–7; 6 × 150 → 6–10', T.carbBand(4, 60).id === 'light' && T.carbBand(7, 75).id === 'moderate' && T.carbBand(6, 150).id === 'high' && T.carbBand(7, 300).id === 'veryHigh');
const base = { kcal: 2400, protein: 150, fat: 72, carbs: 288 };
const tr = T.carbsForTraining(base, { weightKg: 75, heightCm: 178, sessions: 4, trainDay: true }), rs = T.carbsForTraining(base, { weightKg: 75, heightCm: 178, sessions: 4, trainDay: false });
const kc = x => x.protein * 4 + x.carbs * 4 + x.fat * 9;
check('training day has more carbohydrate than a rest day', tr.carbs > rs.carbs, `${tr.carbs} vs ${rs.carbs}`);
check('same calories (within rounding) and the same protein on both', Math.abs(kc(tr) - 2400) <= 8 && Math.abs(kc(rs) - 2400) <= 8 && tr.protein === 150 && rs.protein === 150, `${kc(tr)} ${kc(rs)}`);
check('both days sit inside the 3–5 g/kg band', tr.carbPlan.gPerKg >= 3 && tr.carbPlan.gPerKg <= 5 && rs.carbPlan.gPerKg >= 3 && rs.carbPlan.gPerKg <= 5, `${tr.carbPlan.gPerKg} ${rs.carbPlan.gPerKg}`);
const fatShare = x => x.fat * 9 / x.kcal;
check('fat stays between 20% and 40% of calories', [tr, rs].every(x => fatShare(x) >= 0.195 && fatShare(x) <= 0.405));
const low = T.carbsForTraining({ kcal: 1400, protein: 120, fat: 42, carbs: 135 }, { weightKg: 75, heightCm: 178, sessions: 6, minutes: 120, trainDay: true });
// 26 Dec 2026, deliberate change (QK: extremely simple): the line on screen is a few words; carbPlan.fits still records the tight case.
check('when calories are tight, carbohydrate goes as high as they allow', low.carbPlan.fits === false && fatShare(low) >= 0.195 && T.carbLine(low).length < 45);
check('no training set, lower-carb style chosen, or switched off → nothing changes', T.carbsForTraining(base, { weightKg: 75, sessions: 0 }) === base && T.carbsForTraining(base, { weightKg: 75, sessions: 4, style: 'lowcarb' }) === base && T.carbsForTraining(base, { weightKg: 75, sessions: 4, off: true }) === base);
const st1 = T.carbsForTraining(base, { weightKg: 75, heightCm: 178, sessions: 4, trainDay: true, steady: true }), st2 = T.carbsForTraining(base, { weightKg: 75, heightCm: 178, sessions: 4, trainDay: false, steady: true });
check('diabetes: carbohydrate is the same on training and rest days', st1.carbs === st2.carbs && /same every day/.test(T.carbLine(st1)));
// through the one date-aware target (a Monday plan day against a non-plan day)
const S = { profile: { ...M, dietGoal: 'maintain' }, plan: { days: [1, 3, 5] }, food: {} };
const mon = targetOn(S, '2026-12-21', Date.parse('2026-12-21T10:00')), tue = targetOn(S, '2026-12-22', Date.parse('2026-12-21T10:00'));
check('the app\'s day target: Monday (training) has more carbohydrate than Tuesday (rest), same calories and protein', mon.carbs > tue.carbs && mon.kcal === tue.kcal && mon.protein === tue.protein && mon.carbPlan.trainDay === true, JSON.stringify({ m: mon.carbs, t: tue.carbs }));
const Sd = { ...S, profile: { ...S.profile, healthFlags: ['diabetes'] } };
check('…and with diabetes the two days match', targetOn(Sd, '2026-12-21', Date.parse('2026-12-21T10:00')).carbs === targetOn(Sd, '2026-12-22', Date.parse('2026-12-21T10:00')).carbs);
// 23 Dec 2026 (QK: "keep BMI out of this"): bmiActionPoints and BMI_ACTION were built but never used by any screen or
// rule. They are removed, and so is their check here. Body shape is read by js/whtr.js (tests/whtr.test.mjs).
check('the unused action-point helper is gone', !('bmiActionPoints' in T) && !('BMI_ACTION' in T));

/* ---------- one water goal ---------- */
const WS = (flags = [], extra = {}) => ({ profile: { ...M, healthFlags: flags, ...extra }, food: {} });
check('water: the Food bar uses the weekly report\'s own number', waterPlan(WS()).units === waterGoal(75, false) && waterPlan(WS(), { trained: true }).units === waterGoal(75, true));
check('water: the chat text says the same litres', waterPlan(WS()).text.includes(`${waterPlan(WS()).litres} L`));
check('water: pregnancy +250 ml (one glass), breastfeeding +750 ml', waterPlan(WS(['pregnant'])).units === waterGoal(75) + 1 && waterPlan(WS(['breastfeeding'])).units === waterGoal(75) + 3);
for (const [why, s] of [['kidney', WS(['kidney'])], ['heart', WS(['heart'])], ['blood-pressure medicine', WS([], { health: { bpMeds: true } })], ['a doctor\'s fluid limit', WS([], { fluidLimit: true })]])
  check(`water: ${why} → no goal and no push, only the doctor line`, (w => w.units === null && w.limit && w.text === LIMIT_TEXT)(waterPlan(s, { trained: true })));
check('water: in Ramadan the same amount, between iftar and sehri', waterPlan(WS(), { ramadan: true }).units === waterGoal(75) && /between iftar and sehri/.test(waterPlan(WS(), { ramadan: true }).lines.join(' ')));

/* ---------- micronutrient notes: salt, upper levels, region ---------- */
const MN = await import('../js/micro-notes.js');
const res = { n: { zn: { amount: 31, shown: true }, ca: { amount: 2100, shown: true }, se: { amount: 300, shown: false }, fe: { amount: 18, shown: true } } };
const mn = MN.microNotes({ profile: { age: 30 } }, res);
check('salt: the guide is 5 g a day (the stricter WHO and ESC figure)', /under 5 g of salt a day/.test(mn.salt));
check('salt: with high blood pressure the doctor\'s amount comes first', /your doctor may set a lower amount/.test(MN.microNotes({ profile: { healthFlags: ['bp'] } }).salt) && !/doctor/.test(mn.salt));
check('upper level: zinc over 25 mg is flagged calmly, with the supplement check', mn.over.length === 1 && mn.over[0].key === 'zn' && /rarely a concern/.test(mn.over[0].text) && /pharmacist or doctor/.test(mn.over[0].text));
check('upper level: calcium is 2,500 mg, and 2,000 mg from age 51', MN.upperFor('ca', { age: 30 }) === 2500 && MN.upperFor('ca', { age: 60 }) === 2000 && MN.microNotes({ profile: { age: 60 } }, res).over.some(o => o.key === 'ca'));
check('upper level: a figure the log cannot support (too little data) is never flagged', !mn.over.some(o => o.key === 'se'));
check('upper level: the stricter published figure is used where two differ', MN.UPPER.zn.ul === 25 && MN.UPPER.se.ul === 255 && MN.UPPER.fe.ul === 40);
check('region: the card says the amounts are US and Canadian', /US and Canadian/.test(mn.region) && /Pakistan or UAE/.test(mn.region));

console.log(fails ? `\n${fails} failed` : '\nnutrition-targets: all pass');
process.exit(fails ? 1 : 0);
