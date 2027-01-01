// Organ ages (QK, 31 Dec 2026: "I like individual age of organs"). Pure: no storage, no DOM. Switch: js/lg-flags.js organAges.
// Only the heart has an age the app works out. Verdicts for every organ, with the evidence: docs/research/organ-ages-2026-12-31.md.
//
// HEART AGE. The age at which a person of the same sex with the reference risk factors would have the same risk.
// [P] Model: D'Agostino et al. 2008, Circulation 117:743-53, doi:10.1161/CIRCULATIONAHA.107.699579, office-based (BMI)
//     model. Coefficients from the Framingham Heart Study's own page (general CVD, 10-year risk, BMI). 8,491 people aged
//     30 to 74 without heart or artery disease. No blood test is needed.
// [P] Worked examples: CDC MMWR 2015;64(34) (mm6434a6): age 50, smoker, untreated 140 mmHg, no diabetes, BMI 30: man 72, woman 74.
// [P] Reference: 125 mmHg, BMI 22.5, no medicine, non-smoker, no diabetes. Read in the "NORMAL" column of the Framingham
//     Heart Study's own calculator (gencardio_bmi.xls, prepared by R.B. D'Agostino and M.J. Pencina, two of the paper's
//     authors), which this sum matches, and printed by the CDC in MMWR 2021;70(1) (doi:10.15585/mmwr.mm7001a1).
//     The paper itself could not be opened.
// The study's baseline risk cancels out of this sum. The strength of each risk factor does not.
// Known limits: in 1,041 Emiratis the same model was not accurate for absolute risk (doi:10.1136/bmjopen-2020-040680). A
// European model under-counted risk in South Asians (doi:10.1080/14017431.2020.1821909). So a heart that comes out
// YOUNGER is never shown as a number [J]: it could reassure someone wrongly.
import { resultOf } from './lg-core.js';

export const HEART_METHOD = 'heart-age-framingham-2008-office', HEART_VERSION = '1.0.0'; // the study's office version: no blood test, height and weight inside the sum
export const REF = Object.freeze({ sys: 125, bmi: 22.5 });
export const COEF = Object.freeze({
  male: Object.freeze({ age: 3.11296, bmi: 0.79277, sys: 1.85508, sysTreated: 1.92672, smoker: 0.70953, diabetes: 0.5316 }),
  female: Object.freeze({ age: 2.72107, bmi: 0.51125, sys: 2.81291, sysTreated: 2.88267, smoker: 0.61868, diabetes: 0.77763 }),
});
export const AGE_MIN = 30, AGE_MAX = 74; // [P] the ages in the study
export const BP_DAYS = 180;              // [J] an older reading is measured again first
const BMI_OK = [15, 60], SYS_OK = [80, 180]; // [J] outside these a typing slip is likely; 180 or more has its own warning (js/lg-core.js)
const fin = x => typeof x === 'number' && Number.isFinite(x), yn = x => typeof x === 'boolean';
const days = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);

/** The sum alone, in years, unrounded. x: { sex, age, sys (mmHg), bmi (kg/m2), treated, smoker, diabetes } */
export function heartYears({ sex, age, sys, bmi, treated = false, smoker = false, diabetes = false }) {
  const c = COEF[sex];
  const extra = c.bmi * Math.log(bmi / REF.bmi) + (treated ? c.sysTreated : c.sys) * Math.log(sys) - c.sys * Math.log(REF.sys) + (smoker ? c.smoker : 0) + (diabetes ? c.diabetes : 0);
  return age * Math.exp(extra / c.age);
}

/**
 * Heart age with every hold. i: { sex, age, sys, bpDate, today, treated, heightCm, weightKg, smoker, diabetes (true, false
 * or undefined when never answered), heartDisease, pregnant, postpartum, minor, acuteIllness, urgent }.
 * detail.show: 'older' (a number), 'over' (past the study's ages) or 'not-older' (no number).
 */
export function heartAge(i = {}) {
  const R = f => resultOf(HEART_METHOD, HEART_VERSION, { units: 'years', sampleDate: i.bpDate || null, ...f });
  if (i.urgent) return R({ status: 'urgent-hold', reason: 'urgent-result', holds: ['urgent-result'] });
  const no = reason => R({ status: 'ineligible', reason });
  if (i.minor) return no('under-18');
  if (i.acuteIllness) return R({ status: 'urgent-hold', reason: 'acute-illness', holds: ['acute-illness'] });
  if (i.pregnant) return no('pregnancy');
  if (i.postpartum) return no('postpartum');
  if (i.heartDisease) return no('heart-disease');
  if (fin(i.age) && (i.age < AGE_MIN || i.age > AGE_MAX)) return no('age-range');
  const bpAge = i.bpDate && i.today ? days(i.bpDate, i.today) : null, bpOk = fin(i.sys) && fin(bpAge) && bpAge >= 0 && bpAge <= BP_DAYS;
  const bmi = fin(i.weightKg) && fin(i.heightCm) && i.heightCm > 0 ? i.weightKg / (i.heightCm / 100) ** 2 : null;
  const missing = [!COEF[i.sex] && 'sex', !fin(i.age) && 'age', !bpOk && 'bp', !yn(i.treated) && 'treated', bmi === null && 'body', !yn(i.diabetes) && 'health', !yn(i.smoker) && 'smoker'].filter(Boolean);
  if (missing.length) return R({ status: 'partial', reason: `missing:${missing[0]}`, coverage: { have: 7 - missing.length, need: 7 }, detail: { missing, oldBp: fin(i.sys) && !bpOk } });
  if (bmi < BMI_OK[0] || bmi > BMI_OK[1]) return R({ status: 'partial', reason: 'check:body', detail: { missing: ['body'] } });
  if (i.sys < SYS_OK[0] || i.sys >= SYS_OK[1]) return R({ status: 'partial', reason: 'check:bp', detail: { missing: ['bp'] } });
  const x = { sex: i.sex, age: i.age, sys: i.sys, bmi, treated: i.treated, smoker: i.smoker, diabetes: i.diabetes }, years = heartYears(x), rounded = Math.round(years);
  const show = rounded <= i.age ? 'not-older' : rounded > AGE_MAX ? 'over' : 'older';
  // What lifts the number: each factor put back to the reference on its own, one whole year or more.
  const ups = [['smoker', { smoker: false }], ['bp', { sys: Math.min(i.sys, REF.sys) }], ['diabetes', { diabetes: false }], ['weight', { bmi: Math.min(bmi, REF.bmi) }]]
    .map(([id, fix]) => ({ id, by: years - heartYears({ ...x, ...fix }) })).filter(u => u.by >= 1).sort((a, b) => b.by - a.by).map(u => u.id);
  return R({ status: 'ready', value: show === 'older' ? rounded : null, coverage: { have: 7, need: 7 }, detail: { show, age: i.age, unrounded: years, ups } });
}

/**
 * An organ age printed on a provider's report. Kept exactly as printed, never compared or mixed with ours.
 * allowed: js/specialist.js importState().enabled. It is false until the five safeguards there exist, so nothing shows yet.
 */
export function providerAge(r, { allowed = false } = {}) {
  if (!allowed || !r) return null;
  const text = k => String(r[k] ?? '').trim(), value = +r.value;
  if (!text('organ') || !text('provider') || !text('method') || !/^\d{4}-\d{2}-\d{2}$/.test(text('date')) || text('value') === '' || !(value > 0 && value < 130)) return null;
  return Object.freeze({ organ: text('organ'), value: text('value'), provider: text('provider'), method: text('method'), date: text('date') });
}
