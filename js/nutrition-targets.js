// Targets that read training, age and declared conditions (audit fixes, 23 Dec 2026; audit 03 findings 2, 5, 6 and the
// R3 research notes). js/nutrition.js targets() and js/food-target.js targetOn() call in here; the numbers and their
// sources live in this one file. Pure: no DOM, storage or clock (the missed-period hold is a memory flag, see below).
// Every number has a source that was opened on 22–23 Dec 2026, or is marked [J] (coaching judgement).
import { foodFlags, HYPO_CUT_CAP, ruleApproved } from './nutrition-conditions.js';
import { leanForFloor, referenceWeightKg } from './whtr.js';
import { healthFlagsOf } from './health-profile.js';

/* ---------- Fat-free mass without a body-fat figure ---------- */
// Janmahasatian 2005 (Clin Pharmacokinet 44:1051–65, PMID 16176118): fat-free mass from weight, height and sex.
//   men   9270 × W / (6680 + 216 × I)      women 9270 × W / (8780 + 244 × I)      I = weight ÷ height² (kg/m²)
// The index I is part of the published equation: an internal step, never shown (23 Dec 2026, js/whtr.js).
// Chosen over the Boer 1984 equation (PMID 6496691) because it stays sensible at a high index, where Boer keeps rising
// with weight. The two equations were read from secondary sources that agree with each other, not from the papers'
// own tables: listed for checking in docs/clinical-review/nutrition.md.
export function ffmEstimate(p = {}) {
  const w = +p.weightKg, hM = +p.heightCm / 100;
  if (!(w > 30) || !(hM > 1.2)) return null;
  const idx = w / (hM * hM);
  return p.sex === 'female' ? 9270 * w / (8780 + 244 * idx) : 9270 * w / (6680 + 216 * idx);
}
/**
 * The energy-availability floor for someone who gave no body-fat figure: 30 kcal per kg of estimated fat-free mass,
 * plus the planned session. 30 is the long-used line from Loucks 2011; the IOC REDs consensus 2023 (Mountjoy, PMID
 * 37752011) calls it a guide and not a cut-off, so here it only ever shrinks a calorie cut, never names a problem.
 * [J] Applied to leaner members only: above that the fat-free-mass estimate is least sure and the floor would cancel
 * cuts that are appropriate. 23 Dec 2026: "leaner" is a waist under half the height when a waist is on file, OR the
 * old weight-for-height line (under 25). Either one switches the floor on, so this safety floor is never narrowed
 * (js/whtr.js leanForFloor). sessionKcal: the caller's planned training energy for the day (js/nutrition.js).
 */
export function eaFloorFallback(p = {}, sessionKcal = 0, eaMin = 30) {
  const ffm = ffmEstimate(p);
  if (!ffm || !leanForFloor(p)) return 0;
  return eaMin * ffm + (+sessionKcal || 0);
}

/* ---------- How big a calorie cut may be ---------- */
// Default cut: the usual 20% under the daily burn, and never more than about 500 kcal a day. A deficit of about
// 500 kcal/day already blunts lean-mass gain from lifting (Murphy & Koehler 2022, PMID 34623696), and losing about
// 0.7% of body weight a week kept lean mass where 1.4% did not (Garthe 2011, PMID 21558571). The member can still pick
// a pace under Your targets (js/nutrition.js PACES; the fastest is now 0.7% a week), and a dated weight goal keeps its
// own checked plan.
export const DEFAULT_CUT_MAX_KCAL = 500;
export const defaultCut = tdee => Math.min(tdee * 0.2, DEFAULT_CUT_MAX_KCAL);
/**
 * The least this person's daily calories may be because of a declared condition, or null.
 * A medicine that can cause low blood sugar: no more than 10% under the daily burn unless the member has said their
 * doctor agreed the plan (js/nutrition-conditions.js HYPO_CUT_CAP; ADA Standards of Care 2026 §5, PMID 41358898; size [J]).
 * @returns null | { kcal, why, text }
 */
export const COND_HELD = Object.freeze({
  hypoMeds: 'You take a medicine that can cause low blood sugar, so the app keeps your calorie cut small. A bigger cut needs your doctor to agree it first, because your dose may need to change with it.',
  fuel: 'You said no period has come for 3 months while your calories were below your everyday level, so the app has paused the calorie cut, as you asked. Please talk to a doctor. Eating at your everyday level is the safer choice until then.',
});
export function conditionFloor(p = {}, tdee) {
  if (!(tdee > 0)) return null;
  const f = foodFlags({ profile: p });
  if (f.has('hypoMeds') && p.doctorAgreedCut !== true) return { kcal: tdee * (1 - HYPO_CUT_CAP), why: 'hypoMeds', text: COND_HELD.hypoMeds };
  return null;
}

/* ---------- Missed periods while in a calorie cut (memory only) ---------- */
// The Cycle helper (js/cycle-care.js foodHook, when present) says when no period has been logged for 90 days while the
// member is in a calorie cut or training hard (ACOG Committee Opinion 651, PMID 26595586; IOC REDs 2023). Nutrition then
// ends the cut and shows the doctor prompt. The flag lives in memory only: cycle facts are never written into the
// profile, which syncs. It is set again each time the app reads the Cycle log.
let fuelHold = false;
export const setFuelHold = on => { fuelHold = on === true; };
export const fuelHeld = () => fuelHold;
/* 25 Dec 2026 (Twin brief 08). The flag above was worked out again after every start, from a Cycle read that finished
 * after the first paint: the day's calories showed the cut (1,550 in the brief's case), then the everyday level
 * (1,940) a moment later. It was also set for every member, whatever she had been asked.
 * Now the pause exists only when she has (1) answered in Cycle that she had no period in that time and (2) given the
 * named permission to use that for her calorie target (js/cycle/model.js setGapUse). With both, the app records the
 * decision itself, "calorie cut paused", as { v, at }: no date of a period, no gap length, no log. It is read
 * synchronously at start (restoreFuelHold), so the first number shown is the settled one; there is no timer. It is
 * deleted the moment she withdraws the permission, changes her answer, logs a period or switches Cycle tracking off
 * (js/cycle-care-ui.js), so no target worked out from her cycle outlives her permission. [J] versioned so a change to
 * what the permission covers asks again. */
export const FUEL_PAUSE_V = 1;
export const fuelPaused = S => S?.profile?.fuelPause?.v === FUEL_PAUSE_V;
/** Record or remove the pause. Returns true when the stored record changed. */
export function recordFuelPause(S, on, now) {
  const p = S?.profile; if (!p) return false;
  if (on === true) { if (fuelPaused(S)) return false; p.fuelPause = { v: FUEL_PAUSE_V, at: now }; return true; }
  if (p.fuelPause == null) return false;
  delete p.fuelPause; return true;
}
/** At start, before anything is drawn: the in-memory flag follows the stored record. */
export const restoreFuelHold = S => { fuelHold = fuelPaused(S); return fuelHold; };

/* ---------- Hungry days around a period (29 Dec 2026, QK; js/cycle/foodhold.js) ----------
 * With her named permission a calorie cut waits on these days and the target sits at her everyday level. Her plan then
 * comes back unchanged: no bigger cut makes up for it. Memory only here: the last day of the hold is kept on this phone
 * by js/cycle-care-ui.js, never in the profile, which syncs. It lapses by itself after that day. */
let hungerUntil = null, stillHers = null;
/** hers(): false once another account is on this phone, so the hold can never pass to someone else. */
export const setHungerHold = (until, hers = null) => { hungerUntil = /^\d{4}-\d{2}-\d{2}$/.test(until || '') ? until : null; stillHers = hers; };
export const hungerUntilNow = () => hungerUntil;
export function hungerHeld(now = Date.now()) {
  if (!hungerUntil || (stillHers && !stillHers())) return false;
  const d = new Date(now), p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` <= hungerUntil;
}
export const HUNGER_TEXT = 'Your cut is paused for a few days, so your target is at your everyday level. Your usual plan comes back by itself.' /* never says why: her phone may be seen by others */;

/* ---------- Pregnancy, breastfeeding and recovery after a birth (25 Dec 2026, Twin brief 05) ----------
 * The same answers js/nutrition.js deficitHeld reads, from any screen (Profile, the health question, the life-stage
 * card, the Skin routine, and Cycle with her plan permission: js/lifestage.js setLifeStage).
 *   1. An old dieting allowance must not lower the target. "Dieted recently" takes 5 to 8% off the everyday estimate
 *      (js/nutrition.js maintenance); for a pregnant member that turned 1,900 kcal into 1,750. In these stages it is
 *      not applied. [J]: this only ever adds food.
 *   2. One generic number does not fit every stage. The app showed the same maintenance figure at weeks 8, 20 and 34
 *      (1,860 in the brief's case). The stage energy rules (pregnant.pattern, breastfeeding.pattern in
 *      js/nutrition-conditions.js; NICE NG247) are not signed in the review register, and there is no rule at all for
 *      recovery after a birth. Until one is signed, the targets are marked trackOnly: she logs meals, protein, fibre and
 *      water as before and no calorie figure is shown (js/nocal.js). The numbers still exist behind the scenes so the
 *      floors and the "no cut" hold keep working. When a clinician signs the rule, the figure and its extra energy show. */
export const STAGE_TRACK = Object.freeze({
  pregnant: 'While you are pregnant, the app tracks your meals without a calorie target. What you need changes through pregnancy. Your doctor or midwife sets it.',
  breastfeeding: 'While you are breastfeeding, the app tracks your meals without a calorie target. Your doctor, midwife or dietitian can say what you need.',
  recovery: 'While you recover after a birth, the app tracks your meals without a calorie target. Your doctor or midwife can say what you need.',
  // The older single tick "pregnant or breastfeeding" does not say which: neutral words, the same safeguard.
  unclear: 'While "pregnant or breastfeeding" is ticked, the app tracks your meals without a calorie target. Your doctor or midwife can say what you need.',
});
/** 'pregnant' | 'breastfeeding' | 'recovery' | 'unclear' | null, from the profile (every screen's answer lands there). */
export function maternalStage(p = {}) {
  const flags = p.healthFlags || [], from = Object.values(p.lifeStageFrom || {});
  if (p.pregnant === true || !!p.health?.pregnant || from.some(v => v?.pregnant === true)) return 'pregnant';
  if (flags.includes('pregnant') && !(p.breastfeeding === true || from.some(v => v?.breastfeeding === true))) return 'unclear';
  if (p.breastfeeding === true || flags.includes('breastfeeding') || from.some(v => v?.breastfeeding === true)) return 'breastfeeding';
  if (from.some(v => v?.postpartum === true)) return 'recovery';
  return null;
}
const STAGE_RULE = Object.freeze({ pregnant: 'pregnant.pattern', breastfeeding: 'breastfeeding.pattern', recovery: null, unclear: null });
/** The targets, marked trackOnly while the stage's energy rule is not approved. Returns `t` itself otherwise. */
export function stageTrack(t, p = {}, approved = ruleApproved) {
  const st = t ? maternalStage(p) : null; if (!st) return t;
  const rule = STAGE_RULE[st];
  if (rule && (approved || ruleApproved)(rule)) return t;
  return { ...t, trackOnly: true, trackStage: st, trackWhy: STAGE_TRACK[st] };
}

/* ---------- Protein ---------- */
// The targets in js/nutrition.js: 1.8 g per kg (2.0 on a cut or recomposition), inside the ISSN range of 1.4–2.0 g/kg
// (Jäger 2017, PMID 28642676) and above the point where more stops adding lean mass on average (1.6 g/kg, 95% CI
// 1.03–2.20: Morton 2018, PMID 28698222). Over 65: never under 1.2 g/kg, whatever the calorie cap says (PROT-AGE,
// Bauer 2013, PMID 23867520), unless kidney disease is declared. Per meal, older adults need more to get the same
// response: about 0.4 g/kg against 0.24 g/kg in the young (Moore 2015, PMID 25056502).
export const PROTEIN_OLDER = Object.freeze({ age: 65, gPerKg: 1.2, perMealGPerKg: 0.4 });
export function proteinFloor(p = {}, refW) {
  return +p.age >= PROTEIN_OLDER.age && refW > 0 ? Math.round(PROTEIN_OLDER.gPerKg * refW) : 0;
}
/** One line for members of 65 and over, or null. */
export function proteinMealNote(p = {}) {
  const w = +p.weightKg;
  if (!(+p.age >= PROTEIN_OLDER.age) || !(w > 30)) return null;
  const g = Math.round(PROTEIN_OLDER.perMealGPerKg * Math.min(w, 100) / 5) * 5;
  return `After 65, muscle responds best to a good amount of protein at each meal: aim for about ${g} g at breakfast, lunch and dinner.`;
}

/* ---------- Kidney: the protein target is withheld (25 Dec 2026, Digital Twin brief 07.04) ---------- */
// Two ways in, one outcome. (1) The member told the app about kidney disease. (2) The latest usable eGFR result on file
// is under 60 (js/bloodsplan.js syncRenalReview writes profile.renalReview: the sample time only). KDIGO 2024 CKD
// guideline, section 3.3.1: 0.8 g/kg a day in CKD G3 to G5 and no high protein intake in CKD at risk of progression,
// but the right amount depends on stage and treatment (a person on dialysis needs more), so the app sets NO number:
// not its training target, and not an automatic 0.8 g/kg either. It never says the member has a condition.
// Release: a newer eGFR at or above 60 (lab route). There is no in-app release for a declared condition. [clinician queue]
export const RENAL_HELD_WHY = Object.freeze({
  declared: 'No protein target is shown: you told the app about kidney disease. The right amount depends on your stage and treatment, including dialysis, so your kidney doctor or dietitian sets it.',
  lab: 'No protein target is shown: a kidney result on file needs your doctor\'s view first. The right amount depends on what your doctor finds, so the app does not set one. Show the result to your doctor.',
});
/** null, or { why: 'declared' | 'lab', text } when the protein target and the carbohydrate split are withheld. */
export function renalHold(p = {}) {
  const why = healthFlagsOf({ profile: p }).has('kidney') ? 'declared' : p.renalReview ? 'lab' : null;
  return why ? { why, text: RENAL_HELD_WHY[why] } : null;
}

/* ---------- Carbohydrate follows training ---------- */
// Daily carbohydrate by training load, g per kg of body weight: ACSM / Academy of Nutrition and Dietetics / Dietitians
// of Canada joint position 2016 (Thomas, PMID 26891166, Table: light 3–5, moderate about 1 h a day 5–7, high 1–3 h a
// day 6–10, very high over 4–5 h a day 8–12), after Burke 2011 (PMID 21660838).
// [J] How the app maps a member onto a band (average training hours a day over the week) and where in the band a
// training day and a rest day sit. Carbohydrate only moves inside the day's calories: protein never changes and fat
// stays between 20% and 40% of calories (the limits js/nutrition.js already uses).
export const CARB_BANDS = Object.freeze([
  { id: 'light', label: 'light training', maxHoursPerDay: 0.75, g: [3, 5] },
  { id: 'moderate', label: 'about an hour a day', maxHoursPerDay: 1.5, g: [5, 7] },
  { id: 'high', label: '1 to 3 hours a day', maxHoursPerDay: 3.5, g: [6, 10] },
  { id: 'veryHigh', label: 'over 4 hours a day', maxHoursPerDay: Infinity, g: [8, 12] },
]);
export const CARB_POINT = Object.freeze({ train: 0.6, rest: 0.25 }); // [J] where in the band the day sits
export const FAT_SHARE = Object.freeze({ min: 0.2, max: 0.4 });
/** The band for a week of training. sessions: sessions a week; minutes: usual session length (default 60 [J]). */
export function carbBand(sessions = 0, minutes = 60) {
  const h = Math.max(0, +sessions || 0) * Math.max(0, +minutes || 60) / 60 / 7;
  return CARB_BANDS.find(b => h <= b.maxHoursPerDay);
}
/**
 * A day's carbohydrate and fat, moved towards the band for the member's training.
 * t: the day's targets ({ kcal, protein, fat, carbs }); o: { weightKg, heightCm, waistCm?, waistAt?, sessions, minutes, trainDay,
 *   style, steady (keep carbohydrate the same every day: diabetes), off (nothing changes) }
 * @returns the same targets, with carbs, fat and carbPlan: { band, gPerKg, aimed, fits, trainDay } when something was read
 */
export function carbsForTraining(t, o = {}) {
  if (!t || o.off || !(+o.sessions > 0) || !(+o.weightKg > 30) || o.style === 'lowcarb') return t;
  const refW = referenceWeightKg(o); // the same reference weight protein uses (js/whtr.js)
  const band = carbBand(o.sessions, o.minutes), [lo, hi] = band.g;
  const trainDay = o.steady ? null : !!o.trainDay;
  const point = o.steady ? (CARB_POINT.train * o.sessions + CARB_POINT.rest * (7 - o.sessions)) / 7 : trainDay ? CARB_POINT.train : CARB_POINT.rest;
  const gPerKg = lo + point * (hi - lo), aimed = Math.round(gPerKg * refW);
  const left = t.kcal - t.protein * 4;
  const cMax = Math.floor((left - t.kcal * FAT_SHARE.min) / 4), cMin = Math.ceil((left - t.kcal * FAT_SHARE.max) / 4);
  if (!(cMax > 0) || cMax < cMin) return t;
  const carbs = Math.max(Math.max(0, cMin), Math.min(cMax, aimed));
  const fat = Math.max(0, Math.round((left - carbs * 4) / 9));
  return { ...t, carbs, fat, carbPlan: { band: band.id, label: band.label, gPerKg: Math.round(carbs / refW * 10) / 10, aimed, fits: carbs === aimed, trainDay, steady: !!o.steady } };
}
/** One line saying what the carbohydrate figure follows, or '' when nothing was read. */
export function carbLine(t) {
  const c = t?.carbPlan; if (!c) return '';
  // 26 Dec 2026 (QK: extremely simple): a few words. The grams per kg stay in carbPlan for the coach.
  return c.steady ? 'Carbs: the same every day.' : c.trainDay ? 'Training day: more carbs, less fat.' : 'Rest day: fewer carbs, more fat.';
}

