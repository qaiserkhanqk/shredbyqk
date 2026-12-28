// 25 Dec 2026 (Digital Twin brief 07.04): kidney and nutrition conflicts, and the vitamin D disagreement.
//   Kidney: a latest usable eGFR under 60, or a declared kidney disease, WITHHOLDS the protein target and the
//   performance doses (creatine and the supplement doses) until a doctor has seen it. No lower target is put in its
//   place (the old automatic 0.8 g/kg is gone) and nothing is said about a condition. A 60 kg member with eGFR 26 then
//   24 used to get 108 g of protein and 3 to 5 g of creatine.
//   Vitamin D: Food said 2,000 IU and Bloods said "up to 4,000 IU" for the same result of 33 nmol/L. 4,000 IU is the
//   adult upper limit, not a dose. Both now say the same 2,000 IU line, and only for a result with a lab range.
// Sources: KDIGO 2024 CKD guideline, section 3.3.1; NIH Office of Dietary Supplements, vitamin D intakes and limits.
import assert from 'node:assert/strict';
import * as B from '../js/bloods.js';
import * as BP from '../js/bloodsplan.js';
import * as BU from '../js/bloodsplan-ui.js';
import * as N from '../js/nutrition.js';
import * as NT from '../js/nutrition-targets.js';
import * as SU from '../js/supplements.js';
import * as FOOD from '../js/food.js';
import { dayTargets } from '../js/foodplus.js';
import { nutritionScore } from '../js/scores.js';

let n = 0; const t = (name, f) => { try { f(); n++; } catch (e) { console.error(`FAIL ${name}`); throw e; } };
const now = Date.parse('2026-12-25T08:00:00Z'), D = 864e5, realNow = Date.now;
Date.now = () => now;
const profile = { age: 31, sex: 'female', heightCm: 165, weightKg: 60, trainDays: 4, goal: 'muscle', stepsBand: 'active', healthConfirmedNone: true };
const make = (bloods = [], extra = {}) => ({ profile: { ...profile, ...extra }, longevity: { bloods }, food: { log: [] } });
const lab = (id, value, unit, lo, hi, ago = 0, more = {}) => { const r = B.readResult({ id, value, unit, labLow: lo, labHigh: hi, at: now - ago * D }); assert.ok(r.ok, r.error); return { ...r.entry, confirmed: true, ...more }; };
const egfr = (v, ago = 0, more = {}) => lab('egfr', v, 'mL/min/1.73m²', 60, null, ago, more);
const vitd = (v, range = true, ago = 0) => lab('vitd', v, 'nmol/L', range ? 50 : null, range ? 125 : null, ago);
// The Food guide, built the way js/food.js builds it (the same call the lab probe makes).
const guide = S => SU.guide({ ...SU.contextOf(S), trainDays: S.profile.trainDays, weightKg: S.profile.weightKg, goal: S.profile.goal, proteinTarget: N.targets(S.profile).protein, proteinAvg: null, fishDays: 0, loggedDays: 0, vitD: BP.freshLatest(S, 'vitd', now)?.si ?? null });
const item = (S, id) => guide(S).items.find(i => i.id === id) || null;
const bloodCard = (S, marker) => BU.suppCards(S).find(c => c.marker === marker) || null;
const kidney = { healthFlags: ['kidney'], healthConfirmedNone: false };
// An item may stay on the guide with its dose withheld: then it carries `withheld` and its dose line holds no number.
const noDose = i => !i || (!!i.withheld && !/\d/.test(i.dose));

/* ---------- positive control ---------- */
t('control: no kidney result and nothing declared keeps the usual protein target and creatine', () => {
  const S = make([]); BP.update(S, now); const tg = N.targets(S.profile);
  assert.ok(tg.protein >= 96 && tg.protein <= 132, `protein ${tg.protein}`); assert.ok(tg.carbs > 0); assert.equal(tg.proteinHeld, undefined);
  assert.equal(S.profile.renalReview, undefined); assert.match(item(S, 'creatine').dose, /3.*5 g/);
});

/* ---------- eGFR on file, nothing declared ---------- */
t('60 kg, nothing declared, eGFR 26 then 24: no protein target, no creatine, no vitamin D dose', () => {
  const S = make([egfr(26, 110), egfr(24), vitd(33)]); BP.update(S, now); const tg = N.targets(S.profile);
  assert.equal(tg.protein, null); assert.equal(tg.carbs, null); assert.equal(tg.proteinHeld, 'lab'); assert.equal(tg.proteinHeldWhy, NT.RENAL_HELD_WHY.lab);
  assert.ok(tg.kcal > 0 && tg.fat > 0, 'calories are still shown');
  assert.equal(item(S, 'creatine'), null); assert.equal(bloodCard(S, 'vitd')?.supplement ?? null, null); assert.ok(noDose(item(S, 'vitd')), JSON.stringify(item(S, 'vitd'))); assert.equal(item(S, 'vitd').withheld, 'labReview');
});
t('no automatic lower target: never 48 g (0.8 g/kg) and never the training figure', () => {
  const S = make([egfr(24)]); BP.update(S, now); const tg = N.targets(S.profile);
  assert.notEqual(tg.protein, Math.round(0.8 * 60)); assert.notEqual(tg.protein, 108); assert.equal(tg.protein, null);
  assert.ok(!/\d+\s?g\b/.test(tg.proteinHeldWhy), 'the reason names no amount');
});
t('the reason diagnoses nothing and uses no forbidden word', () => {
  for (const s of [NT.RENAL_HELD_WHY.lab, NT.RENAL_HELD_WHY.declared, FOOD.PLAN_HELD]) assert.ok(!/\b(diagnose|treat|cure|accurate|validated|CKD|kidney failure|stage [1-5])\b/i.test(s), s);
  assert.ok(!/kidney disease/i.test(NT.RENAL_HELD_WHY.lab), 'a result alone is never called a disease');
  assert.match(NT.RENAL_HELD_WHY.lab, /Show the result to your doctor/);
});
t('the boundary: eGFR 59 withholds, 60 does not', () => {
  const a = make([egfr(59)]); BP.update(a, now); assert.equal(N.targets(a.profile).protein, null); assert.equal(a.profile.renalReview.sampleAt, a.longevity.bloods[0].at);
  const b = make([egfr(60)]); BP.update(b, now); assert.ok(N.targets(b.profile).protein > 0); assert.equal(b.profile.renalReview, undefined);
  assert.equal(BP.RENAL_REVIEW_EGFR, 60);
});
t('the stored note holds the sample time only, never the value', () => {
  const S = make([egfr(24)]); BP.update(S, now);
  assert.deepEqual(Object.keys(S.profile.renalReview).sort(), ['sampleAt', 'since']); assert.ok(!/24/.test(JSON.stringify(S.profile.renalReview).replace(/\d{10,}/g, '')));
});
t('a newer result at or above 60 releases the hold; the older result stays in the log', () => {
  const S = make([egfr(24, 120)]); BP.update(S, now); assert.equal(N.targets(S.profile).protein, null);
  S.longevity.bloods.push(egfr(72)); BP.update(S, now);
  assert.ok(N.targets(S.profile).protein > 0); assert.equal(S.profile.renalReview, undefined); assert.equal(S.longevity.bloods.length, 2); assert.ok(item(S, 'creatine'));
});
t('the latest result decides: 72 then 24 withholds', () => {
  const S = make([egfr(72, 120), egfr(24)]); BP.update(S, now); assert.equal(N.targets(S.profile).proteinHeld, 'lab');
});
t('an unconfirmed low eGFR withholds nothing, and an unconfirmed normal one releases nothing', () => {
  const a = make([egfr(24, 0, { confirmed: false, source: 'scan' })]); BP.update(a, now); assert.ok(N.targets(a.profile).protein > 0);
  const b = make([egfr(24, 30), egfr(80, 0, { confirmed: false, source: 'scan' })]); BP.update(b, now); assert.equal(N.targets(b.profile).protein, null);
});
t('a correction to a normal value releases; results that are not loaded change nothing', () => {
  const old = egfr(24), S = make([old]); BP.update(S, now); assert.equal(N.targets(S.profile).protein, null);
  S.longevity.bloods = B.correctEntry(S.longevity.bloods, old, egfr(84), now); BP.update(S, now); assert.ok(N.targets(S.profile).protein > 0);
  const held = make([egfr(24)]); BP.update(held, now); delete held.longevity; assert.equal(BP.syncRenalReview(held, now), true); assert.ok(held.profile.renalReview);
});
t('syncRenalReview alone (startup) re-derives the note from stored results', () => {
  const S = make([egfr(40)]); assert.equal(BP.syncRenalReview(S, now), true); assert.equal(N.targets(S.profile).proteinHeld, 'lab');
  const ok = make([egfr(90)]); assert.equal(BP.syncRenalReview(ok, now), false); assert.equal(ok.profile.renalReview, undefined);
});

/* ---------- declared kidney disease ---------- */
t('declared kidney disease: protein withheld (not 0.8 g/kg), with its own reason, with or without a result', () => {
  for (const bloods of [[], [egfr(26, 110), egfr(24)], [egfr(95)]]) {
    const S = make(bloods, kidney); BP.update(S, now); const tg = N.targets(S.profile);
    assert.equal(tg.protein, null); assert.equal(tg.proteinHeld, 'declared'); assert.equal(tg.proteinHeldWhy, NT.RENAL_HELD_WHY.declared); assert.equal(item(S, 'creatine'), null);
  }
  assert.match(NT.RENAL_HELD_WHY.declared, /your kidney doctor or dietitian sets it/);
});

/* ---------- every screen that reads the target ---------- */
t('supplement doses are withheld on the kidney result: no creatine, no dose on any item, and the guide says why', () => {
  const S = make([egfr(24)]); BP.update(S, now); const g = guide(S);
  assert.equal(SU.contextOf(S).renalReview, true); assert.ok(g.items.every(i => i.id !== 'creatine'));
  assert.ok(g.items.every(noDose), JSON.stringify(g.items.map(i => [i.id, i.dose])));
  assert.match(JSON.stringify(g), /kidney result/i);
});
t('the day target carries the hold: no carbohydrate split is made from a missing protein target', () => {
  const S = make([egfr(24)]); BP.update(S, now); const d = dayTargets(N.targets(S.profile), { k: '2026-12-25', trainDay: true, n: 4, trainShift: true });
  assert.equal(d.protein, null); assert.equal(d.carbs, null); assert.ok(d.kcal > 0); assert.ok(Number.isFinite(d.fat));
});
t('the nutrition score leaves protein out instead of counting a missing target as met or missed', () => {
  const S = make([egfr(24)]); BP.update(S, now);
  const meal = (at, id) => { const ref = { t: 'dish', id }, opts = { servings: 1, style: 'home' }, e = N.estimate(ref, opts); return { at, ref, opts, name: id, kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat, low: e.low, high: e.high }; };
  S.food.log = [0, 1, 2].flatMap(i => [meal(now - i * D, 'anda_fry'), meal(now - i * D - 3600e3, 'chicken_karahi'), meal(now - i * D - 7200e3, 'salad')]);
  const r = nutritionScore(S, now); assert.ok(r, 'a result object'); assert.ok(!/NaN|null|undefined/.test(JSON.stringify(r)), JSON.stringify(r));
  assert.ok(!/protein \d/.test(JSON.stringify(r)), 'no protein part is scored');
});
t('no meal plan with amounts is built while the target is withheld', () => {
  const S = make([egfr(24)]); BP.update(S, now);
  // js/food.js is a screen module: the smallest stand-in page lets its chat entry point run without a browser.
  const hadDoc = 'document' in globalThis, oldDoc = globalThis.document, warn = console.warn; console.warn = () => {};
  globalThis.document = { addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }, getElementById() { return null; } };
  let r; try { try { FOOD.initFood({ S, persist() {}, toast() {} }); } catch { /* the page parts of start-up are not under test */ }
    r = FOOD.chatMakePlan('make me a high protein diet plan'); } finally { console.warn = warn; if (hadDoc) globalThis.document = oldDoc; else delete globalThis.document; }
  assert.ok(r.held, JSON.stringify(r)); assert.match(r.held, /No protein target is shown/); assert.ok(r.held.endsWith(FOOD.PLAN_HELD));
  assert.equal(r.protein, undefined); assert.equal(S.food.plan ?? null, null);
});

/* ---------- vitamin D: one line in Food and in Bloods ---------- */
t('vitamin D 33 nmol/L with a lab range: Food and Bloods say the same 2,000 IU line', () => {
  const S = make([vitd(33)]); BP.update(S, now); const food = item(S, 'vitd'), blood = bloodCard(S, 'vitd');
  assert.equal(food.dose, SU.VITD_LOW_DOSE); assert.equal(blood.supplement.dose, SU.VITD_LOW_DOSE); assert.equal(food.dose, blood.supplement.dose);
  assert.match(SU.VITD_LOW_DOSE, /^2,000 IU a day/);
});
t('4,000 IU appears only as the upper limit, never as a dose', () => {
  const S = make([vitd(33)]); const food = item(S, 'vitd'), blood = bloodCard(S, 'vitd');
  assert.ok(!/4,000/.test(food.dose)); assert.ok(!/4,000/.test(blood.supplement.dose)); assert.ok(!/up to/i.test(blood.supplement.dose));
  assert.equal(blood.supplement.top, 2000); assert.match(blood.supplement.ul, /4,000 IU/);
  assert.match(food.caution, /Do not take more than 4,000 IU a day unless your doctor says so/); assert.match(food.caution, /Show your result to your doctor/);
});
t('vitamin D 33 with NO lab range: neither screen suggests a dose (missing data is not a low result)', () => {
  const S = make([vitd(33, false)]); assert.equal(item(S, 'vitd'), null); assert.equal(bloodCard(S, 'vitd')?.supplement ?? null, null);
});
t('the boundary of the lab range: 49 is low and gets the line, 50 is in range and gets none', () => {
  assert.equal(bloodCard(make([vitd(49)]), 'vitd').supplement.dose, SU.VITD_LOW_DOSE); assert.equal(item(make([vitd(49)]), 'vitd').dose, SU.VITD_LOW_DOSE);
  assert.equal(bloodCard(make([vitd(50)]), 'vitd'), null); assert.equal(item(make([vitd(50)]), 'vitd'), null);
});
t('a vitamin D product already taken: nothing is added in Bloods, and no "up to N more"', () => {
  const S = make([vitd(33)]); const sig = BP.getBloodsSignals(S);
  for (const mine of [[{ name: 'Vitamin D3', dose: '1000 IU' }], [{ name: 'Vitamin D3', dose: '2000 IU' }, { name: 'Multivitamin', contains: 'vitamin D3 1000 IU' }], [{ name: 'Vitamin D3', dose: '5000 IU' }]]) {
    const c = SU.fromBloods(sig, { age: 31, flags: [], confirmedNone: true, mine }).find(x => x.marker === 'vitd');
    assert.equal(c.supplement, null); assert.match(c.clash, /You already take/); assert.ok(!/at most|up to|more a day/i.test(c.clash), c.clash); assert.match(c.clash, /doctor or pharmacist|pharmacist or doctor/);
  }
});
t('a declared condition or a pregnancy gets no vitamin D dose on either screen', () => {
  for (const extra of [kidney, { healthFlags: ['pregnant'], pregnant: true, healthConfirmedNone: false }]) {
    const S = make([vitd(33)], extra); assert.ok(noDose(item(S, 'vitd')), JSON.stringify(item(S, 'vitd'))); assert.equal(bloodCard(S, 'vitd')?.supplement ?? null, null);
  }
});
Date.now = realNow;
console.log(`tw-kidney-vitd: all ${n} pass`);
