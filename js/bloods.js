// Blood test log: the client types in results from their lab report and the app keeps the trend.
// Rules (docs/research/skin-longevity-bloods-2026-11-29.md):
//   - It compares each result with the LAB'S OWN range when the client enters it (labs differ, and Pakistani labs vary a
//     lot), otherwise with a typical adult range shown as "typical", and says "within / above / below the range: worth
//     discussing with your doctor". It never names a condition and never suggests medicine. (Supplement cards are a
//     separate, gated step: js/supplements.js fromBloods, food first, a dose only for an adult who has said they have
//     no condition and take no regular medicine. Corrected 23 Dec 2026: this line used to say "never supplements".)
//   - A small set of results that can be dangerous shows an urgent card telling them to get medical help now.
//   - Units are chosen per result (UAE reports often print both); implausible value-and-unit pairs are refused.
// Typical ranges are general adult reference ranges (they are NOT targets and not for children or pregnancy).
// PROVISIONAL until the clinical team approves them: no source is recorded per range, so every one is [J] and is
// listed for a biochemist to sign in docs/clinical-review/bloods.md (sections 3 and 4). They never start a suggestion. Pure; tested by tests/longevity.test.mjs and tests/labs.test.mjs.
// Repeat reports: each result is saved under the day the sample was taken, so trends line up; mergeResults never doubles
// a report saved twice; changesSinceLast lists what moved since the previous report.
// For other features (hair, skin): latestBlood(log, id) / latestBloodFrom(S, id) give the latest value and its date
// (e.g. 'ferritin', 'vitd'); see the function below and docs/labs.md.

// unit list: first is the unit the value is stored in; toSI converts from the others. same: other spellings that are the
// same number (ng/mL = µg/L). strict: only read from a report when the unit is printed (e.g. "Neutrophils 60 %" is a
// percentage, not the count). typical null for women: it changes through the cycle, so only the lab's range is used.
// group: the panel the test belongs to on a report (full blood count, liver, kidney, ...).
import { healthFlagsOf } from './health-profile.js';
const k = f => v => v * f;
// 25 Dec 2026 (Digital Twin brief 07.01). Low glucose lines, in mmol/L. ADA Standards of Care 2027, section 6, table 6.5
// (doi 10.2337/dc27-S006): level 2 is under 54 mg/dL (3.0 mmol/L), level 1 is under 70 mg/dL (3.9 mmol/L). The mg/dL
// figure is the anchor, so 54 mg/dL and 3.0 mmol/L both sit on the safe side of the line and 53 mg/dL and 2.9 do not.
// Level 2 applies to everyone [J for people without diabetes: the ADA table is written for diabetes]; level 1 only to
// a member who has told the app about diabetes or a glucose-lowering medicine (assess ctx.diabetes).
export const LOW_GLUCOSE_2 = 54 / 18.016, LOW_GLUCOSE_1 = 70 / 18.016;
// Potassium (same brief): 6.5 mmol/L or more is the severe band that needs urgent hospital assessment, and 6.0 to 6.4
// is the moderate band (UK Kidney Association adult hyperkalaemia guideline, sections 4.1 to 4.2, July 2026). The line
// is "at or above" 6.5, so a result of exactly 6.5 is urgent. A value under it is never called safe.
export const MARKERS = Object.freeze([
  // Sugar
  { id: 'hba1c', group: 'Sugar', name: 'HbA1c', units: ['%', 'mmol/mol'], toSI: { 'mmol/mol': v => v / 10.929 + 2.15 }, typical: [4, 5.6], plausible: [3, 20] },
  { id: 'glucose', group: 'Sugar', name: 'Fasting glucose', units: ['mmol/L', 'mg/dL'], toSI: { 'mg/dL': v => v / 18.016 }, typical: [3.9, 5.5], plausible: [1, 50], urgent: { below: LOW_GLUCOSE_2, above: 22 }, lowGlucose: true },
  { id: 'rglucose', group: 'Sugar', name: 'Glucose (fasting not stated)', units: ['mmol/L', 'mg/dL'], toSI: { 'mg/dL': v => v / 18.016 }, typical: [3.9, 7.8], plausible: [1, 50], urgent: { below: LOW_GLUCOSE_2, above: 22 }, lowGlucose: true },
  // 23 Dec 2026 (female brief, Layer 2): three insulin states, never merged. A row printed just "Insulin" is NOT a fasting
  // insulin. `insulin` is the older id, so every record saved before this date reads as "fasting not stated". The 2.6 to
  // 24.9 typical range is a fasting reference [J], so it stays on the fasting marker only; the other two are read against
  // the lab's own printed range or not at all, and neither can drive a fasting-insulin rule (insulinState below).
  { id: 'insulin', group: 'Sugar', name: 'Insulin (fasting not stated)', hormone: true, units: ['mIU/L', 'pmol/L'], same: { 'µIU/mL': 'mIU/L' }, toSI: { 'pmol/L': v => v / 6 }, typical: null, plausible: [0.2, 1000] },
  { id: 'finsulin', group: 'Sugar', name: 'Insulin (fasting)', hormone: true, units: ['mIU/L', 'pmol/L'], same: { 'µIU/mL': 'mIU/L' }, toSI: { 'pmol/L': v => v / 6 }, typical: [2.6, 24.9], plausible: [0.2, 1000] },
  { id: 'rinsulin', group: 'Sugar', name: 'Insulin (not fasting)', hormone: true, units: ['mIU/L', 'pmol/L'], same: { 'µIU/mL': 'mIU/L' }, toSI: { 'pmol/L': v => v / 6 }, typical: null, plausible: [0.2, 1000] },
  // Lipids
  { id: 'chol', group: 'Lipids', name: 'Total cholesterol', units: ['mmol/L', 'mg/dL'], toSI: { 'mg/dL': v => v / 38.67 }, typical: [null, 5.2], plausible: [1, 20] },
  { id: 'ldl', group: 'Lipids', name: 'LDL cholesterol', units: ['mmol/L', 'mg/dL'], toSI: { 'mg/dL': v => v / 38.67 }, typical: [null, 3.4], plausible: [0.3, 15], review: { above: 4.9 } },
  { id: 'hdl', group: 'Lipids', name: 'HDL cholesterol', units: ['mmol/L', 'mg/dL'], toSI: { 'mg/dL': v => v / 38.67 }, typical: { male: [1.0, null], female: [1.3, null] }, plausible: [0.2, 5] },
  { id: 'nonhdl', group: 'Lipids', name: 'Non-HDL cholesterol', units: ['mmol/L', 'mg/dL'], toSI: { 'mg/dL': v => v / 38.67 }, typical: [null, 4.0], plausible: [0.3, 20] },
  { id: 'tg', group: 'Lipids', name: 'Triglycerides', units: ['mmol/L', 'mg/dL'], toSI: { 'mg/dL': v => v / 88.57 }, typical: [null, 1.7], plausible: [0.2, 60], urgent: { above: 10 } },
  { id: 'omega3', group: 'Lipids', name: 'Omega-3 index', plain: 'Omega-3 level', units: ['%'], toSI: {}, typical: [4, null], plausible: [1, 20], strict: true },
  { id: 'apob', group: 'Lipids', name: 'ApoB', units: ['g/L', 'mg/dL'], toSI: { 'mg/dL': v => v / 100 }, typical: [null, 1.3], plausible: [0.2, 3] },
  // Vitamins and minerals
  { id: 'vitd', group: 'Vitamins and minerals', name: 'Vitamin D (25-OH)', units: ['nmol/L', 'ng/mL'], toSI: { 'ng/mL': k(2.496) }, typical: [50, 125], plausible: [5, 700], urgent: { above: 375 } },
  { id: 'b12', group: 'Vitamins and minerals', name: 'Vitamin B12', units: ['pmol/L', 'pg/mL'], same: { 'ng/L': 'pg/mL' }, toSI: { 'pg/mL': k(0.738) }, typical: [148, 664], plausible: [30, 5000] },
  { id: 'folate', group: 'Vitamins and minerals', name: 'Folate', units: ['nmol/L', 'ng/mL'], same: { 'µg/L': 'ng/mL' }, toSI: { 'ng/mL': k(2.266) }, typical: [7, 45], plausible: [1, 150] },
  { id: 'mg', group: 'Vitamins and minerals', name: 'Magnesium', units: ['mmol/L', 'mg/dL'], toSI: { 'mg/dL': k(0.4114) }, typical: [0.7, 1.0], plausible: [0.1, 5] },
  { id: 'zinc', group: 'Vitamins and minerals', name: 'Zinc', units: ['µmol/L', 'µg/dL'], toSI: { 'µg/dL': k(0.153) }, typical: [11, 24], plausible: [1, 100] },
  // Iron studies
  { id: 'ferritin', group: 'Iron', name: 'Ferritin', units: ['µg/L'], same: { 'ng/mL': 'µg/L' }, toSI: {}, typical: { male: [30, 300], female: [15, 150] }, plausible: [1, 10000] },
  { id: 'iron', group: 'Iron', name: 'Iron (serum)', units: ['µmol/L', 'µg/dL'], toSI: { 'µg/dL': k(0.179) }, typical: [10, 30], plausible: [1, 100] },
  { id: 'tibc', group: 'Iron', name: 'TIBC', units: ['µmol/L', 'µg/dL'], toSI: { 'µg/dL': k(0.179) }, typical: [45, 72], plausible: [10, 150] },
  { id: 'tsat', group: 'Iron', name: 'Transferrin saturation', units: ['%'], toSI: {}, typical: [20, 50], plausible: [1, 100], strict: true },
  { id: 'transferrin', group: 'Iron', name: 'Transferrin', units: ['g/L', 'mg/dL'], toSI: { 'mg/dL': v => v / 100 }, typical: [2.0, 3.6], plausible: [0.5, 8] },
  // Full blood count
  { id: 'hb', group: 'Full blood count', name: 'Haemoglobin', units: ['g/L', 'g/dL'], toSI: { 'g/dL': k(10) }, typical: { male: [130, 170], female: [120, 150] }, plausible: [30, 250], urgent: { below: 70 } },
  { id: 'wbc', group: 'Full blood count', name: 'White cells (WBC)', units: ['×10⁹/L', '/µL'], same: { '×10³/µL': '×10⁹/L' }, toSI: { '/µL': v => v / 1000 }, typical: [4.0, 11.0], plausible: [0.1, 500] },
  { id: 'rbc', group: 'Full blood count', name: 'Red cells (RBC)', units: ['×10¹²/L'], same: { '×10⁶/µL': '×10¹²/L' }, toSI: {}, typical: { male: [4.5, 5.9], female: [3.8, 5.2] }, plausible: [0.5, 10] },
  { id: 'hct', group: 'Full blood count', name: 'Haematocrit', units: ['%', 'L/L'], toSI: { 'L/L': k(100) }, typical: { male: [40, 52], female: [36, 46] }, plausible: [5, 80] },
  { id: 'mcv', group: 'Full blood count', name: 'MCV', units: ['fL'], toSI: {}, typical: [80, 100], plausible: [40, 150] },
  { id: 'mch', group: 'Full blood count', name: 'MCH', units: ['pg'], toSI: {}, typical: [27, 33], plausible: [10, 50] },
  { id: 'mchc', group: 'Full blood count', name: 'MCHC', units: ['g/L', 'g/dL'], toSI: { 'g/dL': k(10) }, typical: [320, 360], plausible: [200, 450] },
  { id: 'rdw', group: 'Full blood count', name: 'RDW', units: ['%'], toSI: {}, typical: [11.5, 14.5], plausible: [5, 40], strict: true },
  { id: 'plt', group: 'Full blood count', name: 'Platelets', units: ['×10⁹/L', '/µL'], same: { '×10³/µL': '×10⁹/L' }, toSI: { '/µL': v => v / 1000 }, typical: [150, 400], plausible: [1, 3000], urgent: { below: 20 } },
  { id: 'neut', group: 'Full blood count', name: 'Neutrophils (count)', units: ['×10⁹/L', '/µL'], same: { '×10³/µL': '×10⁹/L' }, toSI: { '/µL': v => v / 1000 }, typical: [2.0, 7.5], plausible: [0, 100], strict: true },
  { id: 'lymph', group: 'Full blood count', name: 'Lymphocytes (count)', units: ['×10⁹/L', '/µL'], same: { '×10³/µL': '×10⁹/L' }, toSI: { '/µL': v => v / 1000 }, typical: [1.0, 4.0], plausible: [0, 200], strict: true },
  // 21 Dec 2026 (QK Longevity brief §4): the reported lymphocyte PERCENTAGE, kept apart from the absolute count. Used by
  // Biological Age (js/lg-core.js). 30 means 30%.
  { id: 'lymphpct', group: 'Full blood count', name: 'Lymphocytes (%)', units: ['%'], toSI: {}, typical: [20, 40], plausible: [1, 95], strict: true },
  // Thyroid
  { id: 'tsh', group: 'Thyroid', name: 'TSH', units: ['mIU/L'], same: { 'µIU/mL': 'mIU/L' }, toSI: {}, typical: [0.4, 4.0], plausible: [0.001, 150] },
  { id: 'ft4', group: 'Thyroid', name: 'Free T4', units: ['pmol/L', 'ng/dL'], toSI: { 'ng/dL': k(12.87) }, typical: [12, 22], plausible: [1, 150] },
  { id: 'ft3', group: 'Thyroid', name: 'Free T3', units: ['pmol/L', 'pg/mL'], toSI: { 'pg/mL': k(1.536) }, typical: [3.1, 6.8], plausible: [0.5, 50] },
  // Liver
  { id: 'alt', group: 'Liver', name: 'ALT', units: ['U/L'], same: { 'IU/L': 'U/L' }, toSI: {}, typical: [null, 40], plausible: [1, 10000], review: { aboveTimesHigh: 5 } },
  { id: 'ast', group: 'Liver', name: 'AST', units: ['U/L'], same: { 'IU/L': 'U/L' }, toSI: {}, typical: [null, 40], plausible: [1, 10000], review: { aboveTimesHigh: 5 } },
  { id: 'alp', group: 'Liver', name: 'Alkaline phosphatase (ALP)', units: ['U/L'], same: { 'IU/L': 'U/L' }, toSI: {}, typical: [30, 130], plausible: [5, 5000] },
  { id: 'ggt', group: 'Liver', name: 'GGT', units: ['U/L'], same: { 'IU/L': 'U/L' }, toSI: {}, typical: { male: [null, 60], female: [null, 40] }, plausible: [1, 5000] },
  { id: 'bili', group: 'Liver', name: 'Bilirubin (total)', units: ['µmol/L', 'mg/dL'], toSI: { 'mg/dL': k(17.1) }, typical: [null, 21], plausible: [1, 800] },
  { id: 'albumin', group: 'Liver', name: 'Albumin', units: ['g/L', 'g/dL'], toSI: { 'g/dL': k(10) }, typical: [35, 50], plausible: [10, 70] },
  { id: 'tprot', group: 'Liver', name: 'Total protein', units: ['g/L', 'g/dL'], toSI: { 'g/dL': k(10) }, typical: [60, 80], plausible: [20, 150] },
  // Kidney
  { id: 'creat', group: 'Kidney', name: 'Creatinine', units: ['µmol/L', 'mg/dL'], toSI: { 'mg/dL': k(88.4) }, typical: { male: [60, 110], female: [45, 90] }, plausible: [10, 2000] },
  { id: 'egfr', group: 'Kidney', name: 'eGFR', units: ['mL/min/1.73m²'], toSI: {}, typical: [60, null], plausible: [1, 200], urgent: { below: 15 }, review: { below: 30 } },
  { id: 'urea', group: 'Kidney', name: 'Urea', units: ['mmol/L', 'mg/dL'], toSI: { 'mg/dL': k(0.1665) }, typical: [2.5, 7.8], plausible: [0.5, 100] },
  { id: 'bun', group: 'Kidney', name: 'Urea nitrogen (BUN)', units: ['mmol/L', 'mg/dL'], toSI: { 'mg/dL': k(0.357) }, typical: [2.5, 7.1], plausible: [0.5, 100] },
  { id: 'urate', group: 'Kidney', name: 'Uric acid', units: ['µmol/L', 'mg/dL'], toSI: { 'mg/dL': k(59.48) }, typical: { male: [200, 430], female: [140, 360] }, plausible: [30, 1500] },
  // Salts (electrolytes) and bone
  { id: 'na', group: 'Salts and minerals', name: 'Sodium', units: ['mmol/L'], same: { 'mEq/L': 'mmol/L' }, toSI: {}, typical: [135, 145], plausible: [90, 200], urgent: { below: 120, above: 160 } },
  { id: 'k', group: 'Salts and minerals', name: 'Potassium', units: ['mmol/L'], same: { 'mEq/L': 'mmol/L' }, toSI: {}, typical: [3.5, 5.1], plausible: [1, 10], urgent: { below: 2.5, atOrAbove: 6.5 }, review: { above: 6.0 }, highK: true },
  { id: 'cl', group: 'Salts and minerals', name: 'Chloride', units: ['mmol/L'], same: { 'mEq/L': 'mmol/L' }, toSI: {}, typical: [98, 107], plausible: [60, 150] },
  { id: 'bicarb', group: 'Salts and minerals', name: 'Bicarbonate', units: ['mmol/L'], same: { 'mEq/L': 'mmol/L' }, toSI: {}, typical: [22, 29], plausible: [2, 60] },
  { id: 'ca', group: 'Salts and minerals', name: 'Calcium (total)', units: ['mmol/L', 'mg/dL'], toSI: { 'mg/dL': k(0.2495) }, typical: [2.15, 2.6], plausible: [0.5, 5], urgent: { below: 1.6, above: 3.5 } },
  { id: 'phos', group: 'Salts and minerals', name: 'Phosphate', units: ['mmol/L', 'mg/dL'], toSI: { 'mg/dL': k(0.3229) }, typical: [0.8, 1.5], plausible: [0.1, 5] },
  // Inflammation and muscle
  { id: 'crp', group: 'Inflammation and muscle', name: 'CRP', units: ['mg/L'], toSI: {}, typical: [null, 5], plausible: [0, 500] },
  { id: 'hscrp', group: 'Inflammation and muscle', name: 'hs-CRP', units: ['mg/L'], toSI: {}, typical: [null, 3], plausible: [0, 500] },
  { id: 'ck', group: 'Inflammation and muscle', name: 'CK (creatine kinase)', units: ['U/L'], same: { 'IU/L': 'U/L' }, toSI: {}, typical: { male: [null, 300], female: [null, 200] }, plausible: [1, 200000] },
  // Hormones
  // Hormones: track-and-trend only (js/bloods-rules.js has no plan rules for them). hormone: out of range says only
  // "talk to your doctor". phase: in women the range depends on the cycle phase, so only the lab's range for that phase
  // is used (typical null) and the cycle day/phase is saved with the result. timed: the time of day is saved with it.
  { id: 'testo', group: 'Hormones', name: 'Testosterone (total)', units: ['nmol/L', 'ng/dL'], toSI: { 'ng/dL': k(0.0347) }, typical: { male: [8.6, 29], female: [0.3, 2.4] }, plausible: [0.05, 100], hormone: true },
  { id: 'ftesto', group: 'Hormones', name: 'Free testosterone', units: ['pmol/L', 'pg/mL'], toSI: { 'pg/mL': k(3.467) }, typical: { male: [170, 700], female: null }, plausible: [1, 5000], hormone: true },
  { id: 'shbg', group: 'Hormones', name: 'SHBG', units: ['nmol/L'], toSI: {}, typical: { male: [18, 54], female: [26, 110] }, plausible: [1, 300], hormone: true },
  { id: 'e2', group: 'Hormones', name: 'Oestradiol', units: ['pmol/L', 'pg/mL'], toSI: { 'pg/mL': k(3.671) }, typical: { male: [40, 160], female: null }, plausible: [5, 20000], hormone: true, phase: true },
  { id: 'progesterone', group: 'Hormones', name: 'Progesterone', units: ['nmol/L', 'ng/mL'], toSI: { 'ng/mL': k(3.18) }, typical: { male: [0.2, 1.4], female: null }, plausible: [0.05, 1000], hormone: true, phase: true },
  { id: 'lh', group: 'Hormones', name: 'LH', units: ['IU/L'], same: { 'mIU/mL': 'IU/L' }, toSI: {}, typical: { male: [1.7, 8.6], female: null }, plausible: [0.05, 300], hormone: true, phase: true },
  { id: 'fsh', group: 'Hormones', name: 'FSH', units: ['IU/L'], same: { 'mIU/mL': 'IU/L' }, toSI: {}, typical: { male: [1.5, 12.4], female: null }, plausible: [0.05, 300], hormone: true, phase: true },
  { id: 'amh', group: 'Hormones', name: 'AMH', units: ['pmol/L', 'ng/mL'], toSI: { 'ng/mL': k(7.14) }, typical: null, plausible: [0.1, 300], hormone: true },
  { id: 'prolactin', group: 'Hormones', name: 'Prolactin', units: ['mIU/L', 'ng/mL'], same: { 'µIU/mL': 'mIU/L', 'µg/L': 'ng/mL' }, toSI: { 'ng/mL': k(21.2) }, typical: { male: [86, 324], female: [102, 496] }, plausible: [1, 50000], hormone: true, when: 'Prolactin is affected by stress, sleep and exercise. One result on its own says little.' },
  { id: 'cortisol', group: 'Hormones', name: 'Cortisol', units: ['nmol/L', 'µg/dL'], toSI: { 'µg/dL': k(27.59) }, typical: null, plausible: [5, 3000], hormone: true, timed: true, when: 'Cortisol changes through the day and with sleep. Compare it with the lab\'s range for the time of the sample. One value does not measure stress.' },
  { id: 'dheas', group: 'Hormones', name: 'DHEA-S', units: ['µmol/L', 'µg/dL'], toSI: { 'µg/dL': k(0.02714) }, typical: null, plausible: [0.05, 50], hormone: true },
]);
/** The fasting state of an insulin result: 'fasting' | 'nonfasting' | 'unknown', and who said so. The report's own
 *  label decides the marker; for a row that did not say, only the person's own answer about that sample (js/bloods-context.js,
 *  "yes" or "no") can settle it. Nothing else does: not the time of day, not the value, not today's habits. */
export const INSULIN_IDS = Object.freeze(['insulin', 'finsulin', 'rinsulin']);
export function insulinState(entry, fastedAnswer = null) {
  if (entry?.id === 'finsulin') return { state: 'fasting', by: 'report' };
  if (entry?.id === 'rinsulin') return { state: 'nonfasting', by: 'report' };
  if (entry?.id !== 'insulin') return null;
  return fastedAnswer === 'yes' ? { state: 'fasting', by: 'you' } : fastedAnswer === 'no' ? { state: 'nonfasting', by: 'you' } : { state: 'unknown', by: null };
}
export const marker = id => MARKERS.find(m => m.id === id) || null;
/** A unit as printed → the marker's own unit name ('ng/mL' for ferritin → 'µg/L'), or null if it isn't one of them. */
export const unitFor = (m, unit) => (m.units.includes(unit) ? unit : m.same?.[unit] ?? null);
const fromSI = (m, unit, v) => { if (unit === m.units[0]) return v; const f = m.toSI[unit]; if (!f) return v; const a = f(1), b = f(2), k = b - a, c = a - k; return (v - c) / k; }; // toSI is linear: invert it
export const toSI = (m, unit, v) => (unit === m.units[0] || !m.toSI[unit] ? +v : m.toSI[unit](+v));
export const show = (m, unit, si) => { const v = fromSI(m, unit, si); return Math.abs(v) >= 100 ? Math.round(v) : Math.abs(v) >= 1 ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100; };

/** Cycle phase saved with a female sex-hormone result: its range depends on it, so it is compared with the lab's range
 *  for that phase only. */
export const PHASES = Object.freeze([{ id: 'follicular', label: 'Follicular (after the period)' }, { id: 'ovulation', label: 'Around ovulation' }, { id: 'luteal', label: 'Luteal (before the period)' }, { id: 'none', label: 'No cycle / not sure' }]);
export const TIMES = Object.freeze([{ id: 'morning', label: 'Morning' }, { id: 'afternoon', label: 'Afternoon or later' }]);
/**
 * Read one typed result. Returns { ok: true, entry } or { ok: false, error } in plain words.
 * @param x { id, value, unit, labLow?, labHigh?, at? } labLow/labHigh: the range printed on their report, in the same unit
 */
export function readResult({ id, value, unit, labLow, labHigh, now = Date.now(), at = now, phase, cycleDay, time, draw } = {}) {
  const m = marker(id); if (!m) return { ok: false, error: 'Pick a test from the list.' };
  // A unit is required: an omitted unit is never read as the default one (13 Dec 2026 review, clinical.md validation).
  if (unit == null || String(unit).trim() === '') return { ok: false, error: 'Pick the unit printed on your report.' };
  if (!unitFor(m, unit)) return {ok:false,error:'Confirm the unit printed on your report.'};
  if (!Number.isFinite(at) || at <= 0 || !Number.isFinite(new Date(at).getTime())) return {ok:false,error:'Check the sample date.'};
  if (futureDay(at, now)) return { ok: false, error: FUTURE_DATE }; // 26 Dec 2026 (audit T08): every entry route reads through here
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(String(value).trim())) return {ok:false,error:'Enter one complete number. Check the decimal point.'};
  const u = unitFor(m, unit), v = Number(value);
  if (!(v >= 0) || !Number.isFinite(v)) return { ok: false, error: 'Type the number from your report.' };
  const si = toSI(m, u, v);
  if (si < m.plausible[0] || si > m.plausible[1]) return { ok: false, error: `${v} ${u} doesn't look right for ${m.name}. Check the number and the unit on your report.` };
  const lo = labLow !== '' && labLow != null && Number.isFinite(+labLow) ? toSI(m, u, +labLow) : null, hi = labHigh !== '' && labHigh != null && Number.isFinite(+labHigh) ? toSI(m, u, +labHigh) : null;
  if (lo != null && hi != null && lo >= hi) return { ok: false, error: 'The low end of your lab\'s range should be smaller than the high end.' };
  const extra = { ...(m.phase && PHASES.some(p => p.id === phase) ? { phase } : {}), ...(m.phase && +cycleDay >= 1 && +cycleDay <= 60 ? { cycleDay: Math.round(+cycleDay) } : {}), ...(m.timed && TIMES.some(t => t.id === time) ? { time } : {}) };
  // value: the number exactly as typed, in `unit`; si: the same result in the stored unit (m.units[0]). Shown from value.
  // draw: the blood collection this result belongs to (Longevity brief §3), kept through every entry route.
  const dr = typeof draw === 'string' && /^[\w.-]{1,64}$/.test(draw) ? { draw } : {};
  return { ok: true, entry: { id, si, unit: u, value: v, at, ...(lo != null ? { lo } : {}), ...(hi != null ? { hi } : {}), ...extra, ...dr } };
}
const fin = x => typeof x === 'number' && Number.isFinite(x);
/* ---------- 26 Dec 2026 (audit T08): a sample cannot be dated after today ----------
 * Judged by this phone's own calendar day, so today's sample counts from the first minute of the day. A new result with
 * a future date is refused. One that is already saved (an older version, a restored file) is kept, listed on the Blood
 * results page to be corrected, and left out of every reading: it used to become the "latest" result and hide an urgent one. */
export const FUTURE_DATE = 'The sample date is in the future. Pick the day the blood was taken.';
export const futureDay = (at, now = Date.now()) => fin(at) && at > now && dayKey(at) > dayKey(now);
export const isFuture = (e, now = Date.now()) => !!e && futureDay(e.at, now);
/** Saved results that are held back only because of their date, for the page that asks for the right one. */
export const futureRows = (log = [], now = Date.now()) => (Array.isArray(log) ? log : []).filter(e => isLive(e) && marker(e.id) && isFuture(e, now));

/* ---------- 26 Dec 2026 (audit T09): every saved result has its own lasting ID ----------
 * `id` is the TEST (ferritin); `resultId` is this one row. Edit, Remove and Undo act on resultId only: two draws of one
 * test at the same time used to share a key, so removing one could remove the other. */
let idSeq = 0;
export const newResultId = () => `r-${Date.now().toString(36)}-${(++idSeq).toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const oldRowId = e => { let h = 5381; for (const c of `${e.id}|${e.at}|${e.value ?? e.si ?? ''}|${e.unit || ''}|${e.draw || ''}`) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return `o-${h.toString(36)}`; };
/**
 * Give an ID to every row that has none, and a new one to a row that repeats another's. Changes the rows in place and
 * nothing else in them. The ID of an old row is made from its own content, so two windows (or a second run) give the
 * same row the same ID; a row that already has one keeps it. The marker of a sample deleted for good holds no result, so
 * it gets no ID. Returns how many rows were changed.
 */
export function ensureResultIds(log) {
  if (!Array.isArray(log)) return 0;
  const taken = new Set(), todo = []; let n = 0;
  for (const e of log) { if (!e || typeof e !== 'object' || e.erased) continue; if (typeof e.resultId === 'string' && e.resultId && !taken.has(e.resultId)) taken.add(e.resultId); else todo.push(e); }
  for (const e of todo) { const base = oldRowId(e); let id = base; for (let k = 2; taken.has(id); k++) id = `${base}-${k}`; e.resultId = id; taken.add(id); n++; }
  return n;
}
/** The ID of a correction: the corrected row's own ID with a running number, so it is new but traceable to it, then a mark
 *  made from the new value (29 Dec 2026): two windows that edit one result differently at the same time made the same ID,
 *  and joining them dropped one. The same edit in both still gives the same ID. */
const nextResultId = (log, old, next) => {
  const base = String(old?.resultId || oldRowId(old || {})).replace(/\.\d+(?:-[0-9a-z]+)?$/, ''), used = n => log.some(x => { const id = String(x?.resultId || ''); return id === n || id.startsWith(`${n}-`); });
  let k = 2; while (used(`${base}.${k}`)) k++;
  return `${base}.${k}${next ? `-${oldRowId({ ...next, id: `${next.q || ''}${next.id}` }).slice(2)}` : ''}`;
};
/** The one live row with this ID, or null. */
export const liveResult = (log, resultId) => (Array.isArray(log) ? log : []).find(e => isLive(e) && !!resultId && e.resultId === resultId) || null;
/** Remove one result: marked, not erased, so it can be put back. Returns the row, or null when the ID is not on file. */
export function removeResult(log, resultId, now = Date.now()) { const e = liveResult(log, resultId); if (e) e.deletedAt = now; return e; }
/** Put one removed result back. An erased one (its sample was deleted for good) cannot come back. */
export function restoreResult(log, resultId) { const e = (Array.isArray(log) ? log : []).find(x => x && !!resultId && x.resultId === resultId && x.deletedAt && !x.erased) || null; if (e) delete e.deletedAt; return e; }
/** The result she removed last today, so Undo is still there after the app is reopened. */
export const lastRemovedToday = (log, now = Date.now()) => (Array.isArray(log) ? log : []).filter(e => e?.resultId && e.deletedAt && !e.erased && !e.superseded && marker(e.id) && dayKey(e.deletedAt) === dayKey(now)).sort((a, b) => b.deletedAt - a.deletedAt)[0] || null;
/** Oldest first. Two draws at the very same time: the one further out of range counts as the newer, so the answer never
 *  depends on the order they were typed in and the cautious reading leads. */
const SEVERITY = { urgent: 3, review: 2, outside: 1 };
export const byTime = (a, b) => a.at - b.at || (SEVERITY[assess(a).level] || 0) - (SEVERITY[assess(b).level] || 0) || String(a.resultId || '').localeCompare(String(b.resultId || ''));
/**
 * A saved result the app can use: a known test, a unit that test uses, a plausible stored number, a real date and a
 * sensible range. Anything else is held back from the plan, supplements and summaries until it is edited (13 Dec 2026
 * review, clinical.md: a malformed stored record must not produce actions). A record without a unit is read in the
 * stored unit, because `si` is always kept in it.
 */
export function validEntry(e) {
  const m = e && marker(e.id); if (!m) return false;
  if (e.unit != null && !m.units.includes(e.unit)) return false;
  if (!fin(e.si) || e.si < m.plausible[0] || e.si > m.plausible[1]) return false;
  if (!fin(e.at) || e.at <= 0) return false;
  if (e.lo != null && !fin(e.lo)) return false;
  if (e.hi != null && !fin(e.hi)) return false;
  if (e.lo != null && e.hi != null && e.lo >= e.hi) return false;
  return true;
}
// 22 Dec 2026: the plan, supplements and summaries read real results only (see usableLog below).
export const validLog = (log = [], now = Date.now()) => usableLog(Array.isArray(log) ? log : [], now).filter(validEntry);
/** The result as it should appear: the number and unit from the report, never the stored number with another unit. */
export function shown(e) {
  const m = marker(e?.id), unit = e?.unit && m && (m.units.includes(e.unit)) ? e.unit : m?.units[0] || '';
  if (!m) return { value: e?.si ?? null, unit };
  const fromReport = fin(e.value) && unit === e.unit && Math.abs(toSI(m, unit, e.value) - e.si) <= Math.max(1e-9, Math.abs(e.si) * 1e-6);
  return { value: fromReport ? e.value : show(m, unit, e.si), unit };
}
/** The range a result is compared with: the lab's own if entered, else the typical adult range for their sex. */
export function rangeFor(entry, sex) {
  const m = marker(entry.id);
  if (entry.lo != null || entry.hi != null) return { lo: entry.lo ?? null, hi: entry.hi ?? null, source: 'lab' };
  const t = m.typical == null ? null : Array.isArray(m.typical) ? m.typical : (m.typical[sex === 'female' ? 'female' : 'male']);
  if (!t) return { lo: null, hi: null, source: 'none' }; // e.g. oestradiol in women: it changes through the cycle
  return { lo: t[0], hi: t[1], source: 'typical' };
}
/** Where a value sits against a range: 'below' | 'above' | 'within' | null (no range). */
export const whereIn = (v, r) => (r.lo == null && r.hi == null ? null : r.lo != null && v < r.lo ? 'below' : r.hi != null && v > r.hi ? 'above' : 'within');
/**
 * What to say about one result. level: 'urgent' | 'review' | 'outside' | 'within' | 'none'.
 * Never a diagnosis: where it sits against the range, and who to talk to.
 */
export function assess(entry, sex, ctx = {}) {
  if (!validEntry(entry)) return { level: 'none', where: null, rangeSource: 'none', invalid: true, text: 'This saved result can\'t be read: check its number and unit against your report and edit it.' };
  const m = marker(entry.id), r = rangeFor(entry, sex), v = entry.si;
  return { ...assess_(m, r, v, entry.q === '<' || entry.q === '>' ? entry.q : null, ctx || {}), rangeSource: r.source };
}
/** Where a result printed as "<x" or ">x" can be placed for certain: 'below' | 'above' | 'within', or null when the
 *  true value could sit on either side of an edge of the range (so nothing is claimed). Plain numbers: whereIn(). */
export function whereQualified(v, r, q) {
  const w = whereIn(v, r); if (!q || w == null) return w;
  if (q === '<') return w === 'below' ? 'below' : w === 'within' && r.lo == null ? 'within' : null;
  return w === 'above' ? 'above' : w === 'within' && r.hi == null ? 'within' : null;
}
// A qualified result ("<7.0", ">14.0") is not a plain number (23 Dec 2026, acceptance journey 14). Cautious reading only:
// it is past an urgent or review line when every value it could be is past that line; otherwise it is placed only
// where that is certain, and where it is not, the screen says it cannot be placed. It is never called "within" by guess.
const AMBULANCE = 'call an ambulance (998 in the UAE, 1122 in Pakistan)';
// Low glucose under 54 mg/dL (3.0 mmol/L). The app cannot tell from a report whether this is happening now, so the
// text says so and points to the member's own low-blood-sugar plan; it gives no dose of its own. [clinician queue]
export const LOW_GLUCOSE_2_TEXT = `This glucose result is very low (under 54 mg/dL, 3.0 mmol/L). The app cannot tell from a report whether this is how you are now. If you feel shaky, sweaty, confused or very sleepy now, have something sugary if you can swallow safely, and ${AMBULANCE} if you cannot swallow, pass out or do not get better. Tell a doctor about this result today.`;
export const LOW_GLUCOSE_1_TEXT = `This glucose result is low (under 70 mg/dL, 3.9 mmol/L). With diabetes or a medicine that lowers blood sugar, tell your doctor or diabetes team about it. If you feel shaky, sweaty, confused or very sleepy now, have something sugary the way they showed you, and ${AMBULANCE} if you do not get better.`;
export const HIGH_K_REVIEW_TEXT = `This potassium result is high. Contact a doctor today and ask whether it needs repeating; do not wait for a routine appointment. If you have chest pain, a racing or uneven heartbeat, muscle weakness or feel faint, ${AMBULANCE}.`;
export const HIGH_K_OUTSIDE_TEXT = `Talk to your doctor about this result soon; the app cannot say a potassium result above the range is fine. If you have chest pain, a racing or uneven heartbeat, muscle weakness or feel faint, ${AMBULANCE}.`;
const urgentText = (m, side) => (m.lowGlucose && side === 'low' ? LOW_GLUCOSE_2_TEXT
  : `This ${m.name} result is far outside the usual range. Contact a doctor or go to an emergency department today, and take the report with you. If you feel unwell, ${AMBULANCE}.`);
function assess_(m, r, v, q = null, ctx = {}) {
  const where = (q ? whereQualified(v, r, q) : whereIn(v, r)) || 'within';
  if (q) {
    const u = m.urgent, rv = m.review, printed = `"${q}${v}"`;
    if (u && ((q === '<' && u.below != null && v <= u.below) || (q === '>' && u.above != null && v >= u.above) || (q === '>' && u.atOrAbove != null && v >= u.atOrAbove)))
      return { level: 'urgent', where, text: urgentText(m, q === '<' ? 'low' : 'high') };
    if (rv && ((q === '>' && rv.above != null && v >= rv.above) || (q === '<' && rv.below != null && v <= rv.below) || (q === '>' && rv.aboveTimesHigh && r.hi != null && v >= rv.aboveTimesHigh * r.hi)))
      return { level: 'review', where, text: `This ${m.name} result is well outside ${r.source === 'lab' ? 'your lab\'s range' : 'the typical adult range'}. Book a doctor's appointment soon to go through it.` };
    if (r.source !== 'none' && whereQualified(v, r, q) == null)
      return { level: 'none', where: null, qualified: true, text: `Your report prints this result as a limit (${q === '<' ? 'less than' : 'more than'} a number), so it cannot be placed against the range here. Ask your lab or doctor what it means for you.` };
  }
  const rangeName = r.source === 'lab' ? 'your lab\'s range' : 'the typical adult range';
  const u = m.urgent;
  if (u && ((u.below != null && v < u.below) || (u.above != null && v > u.above) || (u.atOrAbove != null && v >= u.atOrAbove)))
    return { level: 'urgent', where, text: urgentText(m, u.below != null && v < u.below ? 'low' : 'high') };
  // Declared diabetes or a glucose-lowering medicine: under 70 mg/dL (3.9 mmol/L) always gets low-glucose guidance,
  // whatever range the lab printed (ADA level 1; see LOW_GLUCOSE_1 above).
  if (m.lowGlucose && ctx.diabetes && !q && v < LOW_GLUCOSE_1) return { level: 'review', where, text: LOW_GLUCOSE_1_TEXT };
  // Potassium 6.0 to 6.4 mmol/L: the moderate band. Same-day contact, with the symptoms that need an ambulance.
  if (m.highK && !q && v >= m.review.above) return { level: 'review', where, text: HIGH_K_REVIEW_TEXT };
  const rv = m.review;
  if (rv && ((rv.above != null && v >= rv.above) || (rv.below != null && v < rv.below) || (rv.aboveTimesHigh && r.hi != null && v > rv.aboveTimesHigh * r.hi)))
    return { level: 'review', where, text: `This ${m.name} result is well outside ${rangeName}. Book a doctor's appointment soon to go through it.` };
  if (r.source === 'none') return { level: 'none', where: null, text: 'No range saved for this result. Compare it with the range printed on your report.' };
  if (where !== 'within' && m.hormone) return { level: 'outside', where, text: `${where === 'above' ? 'Above' : 'Below'} ${rangeName}. Talk to your doctor about this result.` };
  if (m.highK && where === 'above') return { level: 'outside', where, text: `Above ${rangeName}. ${HIGH_K_OUTSIDE_TEXT}` };
  if (where !== 'within') return { level: 'outside', where, text: `${where === 'above' ? 'Above' : 'Below'} ${rangeName}. Talk to your doctor about results outside the range; one result on its own rarely tells the whole story.` };
  return { level: 'within', where, text: `Within ${rangeName}.` };
}
/** Results for one marker, oldest first, with the change since the previous one. */
export function trend(log = [], id) {
  const xs = usableLog(log).filter(e => e.id === id).sort(byTime);
  return xs.map((e, i) => ({ ...e, change: i ? e.si - xs[i - 1].si : null }));
}
/** The most recent result of each marker, most urgent first. */
export function latestAll(log = [], sex, ctx = {}) {
  const by = new Map(); for (const e of usableLog(log)) if (!by.has(e.id) || byTime(by.get(e.id), e) < 0) by.set(e.id, e);
  const rank = { urgent: 0, review: 1, outside: 2, within: 3, none: 3 };
  return [...by.values()].filter(e => marker(e.id)).map(e => ({ entry: e, marker: marker(e.id), ...assess(e, sex, ctx) })).sort((a, b) => rank[a.level] - rank[b.level] || b.entry.at - a.entry.at);
}

/** The calendar day of a time, on this phone: '2026-11-12'. Results are grouped by the day the sample was taken. */
export const dayKey = at => { const d = new Date(at); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** The same result, allowing for rounding when a report prints a converted number (0.5%, at least 0.01). */
const sameValue = (a, b) => Math.abs(a - b) <= Math.max(0.01, Math.abs(b) * 0.005);
const pastUrgent = (m, v) => { const u = m?.urgent; return !!u && ((u.below != null && v < u.below) || (u.above != null && v > u.above) || (u.atOrAbove != null && v >= u.atOrAbove)); };
/**
 * The same printed number (28 Dec 2026). In one unit, or two units of the same size, it must be exactly the same: 6.47 and
 * 6.50 are two results, and so are 0.005 and 0.012. Across two units a rounding-size gap (0.5 %) is allowed, but never
 * over an urgent line.
 */
export function sameNumber(a, b) {
  if ((a.q || '') !== (b.q || '')) return false;
  const m = marker(a.id ?? b.id), ua = m && unitFor(m, a.unit), ub = m && unitFor(m, b.unit);
  if (ua && ub && fin(a.value) && fin(b.value) && [1, 2].every(v => toSI(m, ua, v) === toSI(m, ub, v))) return Math.abs(a.value - b.value) <= 1e-9 * Math.max(1, Math.abs(b.value));
  return Math.abs(a.si - b.si) <= Math.max(1e-9, Math.abs(b.si) * 0.005) && pastUrgent(m, a.si) === pastUrgent(m, b.si);
}

const sameBound = (a, b) => (a == null && b == null) || (a != null && b != null && sameValue(a, b));
const sameResult = (a, b) => sameNumber(a, b) && (a.unit || null) === (b.unit || null) && sameBound(a.lo, b.lo) && sameBound(a.hi, b.hi)
  && (a.phase || null) === (b.phase || null) && (a.time || null) === (b.time || null) && (a.q || null) === (b.q || null);
/* ---------- 22 Dec 2026 (one-phone brief §3): what counts as a real result, conflicts and safety alerts ---------- */
/** A record still in force: not a demo, not removed, not replaced by a correction. */
export const isLive = e => !!e && !e.demo && !e.deleted && !e.deletedAt && !e.superseded;
/** Read from a report but not yet checked by the person (confirmed: false). Never a real result. */
export const isConfirmed = e => !!e && e.confirmed !== false;
const utcDay = t => new Date(t).toISOString().slice(0, 10), HOUR = 36e5;
/** A result typed before 29 Dec 2026 has no date of its own, but it was stored at noon of the day she gave, wherever she was.
 *  Noon at UTC-10 to UTC+13 gives that day back from the moment alone. A moment that is not a noon gives null. */
const noonDay = e => (!e.drawTime && fin(e.at) && e.at % (HOUR / 4) === 0 ? utcDay(e.at + HOUR) : null);
/** The day a sample was taken: the one printed or typed, else read from the stored moment. A stored moment falls on another day once the phone changes time zone (29 Dec 2026). */
export const sampleDay = e => e.drawDate || noonDay(e) || dayKey(e.at);
/** The same, or null when it is not known for certain. */
export const knownDay = e => e.drawDate || noonDay(e);
/** The first and last day it can have been: one day when it is known, else every day that moment was somewhere on earth. */
const dayRange = e => { const d = knownDay(e); return d ? [d, d] : [utcDay(e.at - 12 * HOUR), utcDay(e.at + 14 * HOUR)]; };
export const sameSpecimen = (a, b) => sampleDay(a) === sampleDay(b) && (!a.draw || !b.draw || a.draw === b.draw);
const differs = (a, b) => !sameNumber(a, b);
/**
 * Unresolved conflicts: the same test in the same specimen (same blood draw; for older records, the same day) with two
 * live, confirmed values that differ. The answer does not depend on the order the values were saved in.
 * @returns [{ id, key, entries: [...] smallest value first }]
 */
export function conflictsIn(log = [], now = Date.now()) {
  const live = (Array.isArray(log) ? log : []).filter(e => isLive(e) && isConfirmed(e) && !isFuture(e, now) && marker(e.id) && fin(e.si) && fin(e.at)), out = [], used = new Set();
  for (let i = 0; i < live.length; i++) {
    if (used.has(live[i])) continue;
    const grp = [live[i]];
    for (let j = i + 1; j < live.length; j++) if (!used.has(live[j]) && live[j].id === live[i].id && grp.some(g => sameSpecimen(g, live[j]))) grp.push(live[j]);
    if (grp.length > 1 && grp.some(g => differs(g, grp[0]))) {
      grp.forEach(g => used.add(g));
      const draw = grp.find(g => g.draw)?.draw;
      out.push({ id: live[i].id, key: `${live[i].id}|${draw ? 'd:' + draw : 'day:' + dayKey(live[i].at)}`, entries: grp.slice().sort((a, b) => a.si - b.si || String(a.q || '').localeCompare(String(b.q || ''))) });
    }
  }
  return out.sort((a, b) => a.key.localeCompare(b.key));
}
/** The results that trends, coaching, reports and calculations may use: live, confirmed, not dated after today and not
 *  in an unresolved conflict. */
export function usableLog(log = [], now = Date.now()) {
  const xs = Array.isArray(log) ? log : [], held = new Set(conflictsIn(xs, now).flatMap(c => c.entries));
  return xs.filter(e => isLive(e) && isConfirmed(e) && !isFuture(e, now) && !held.has(e));
}
/**
 * Safety alerts, the same on every screen. No threshold is defined here: the level is assess()'s own.
 * kind 'urgent': the LATEST confirmed result for a marker is past an urgent line. `recent` says whether the sample is
 *   within URGENT_RECENT_DAYS; an older one with nothing newer is still open, but it is worded with its date and never
 *   as something happening today (the app never infers a current event from a report date alone).
 * kind 'verify': a value that WOULD be urgent but is unconfirmed or one side of a conflict; it asks the person to check
 *   it against the report and is never worded as a confirmed result.
 * kind 'history' (25 Dec 2026, Digital Twin brief 07.01): an older confirmed result past an urgent line, with a newer
 *   usable result for the same marker saved after it. It is kept and shown with both dates, never as a fresh emergency
 *   and never erased. `newer` is that later result and `newerLevel` its level.
 * ctx: { diabetes } from the health profile (see assess).
 */
/** What the member's health profile adds to the reading of a result: a declared diabetes or glucose-lowering medicine. */
const DIABETES_FLAGS = ['diabetes', 'diabetesT1', 'diabetesT2', 'insulin', 'sulfonylurea', 'diabetesMeds', 'hypoMeds'];
export function resultContext(S) { const f = healthFlagsOf(S || {}); return { diabetes: DIABETES_FLAGS.some(x => f.has(x)) }; }
export const URGENT_RECENT_DAYS = 14; // [J] engineering line for the wording only; it changes no threshold and lifts no hold
const dateWord = at => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export function safetyAlerts(log = [], sex, ctx = {}, now = Date.now()) {
  const xs = (Array.isArray(log) ? log : []).filter(e => isLive(e) && validEntry(e) && !isFuture(e, now)), held = new Set(conflictsIn(xs, now).flatMap(c => c.entries)), out = [];
  // 29 Dec 2026 (independent checks): "newer" is read from the day and time of the sample, never from the phone's clock: a
  // stored moment falls on another day once the phone changes time zone. In doubt the urgent result stays urgent.
  const dayOf = sampleDay, timed = (a, b) => !!(a.drawTime && b.drawTime);
  const later = (a, b) => { const [a0, a1] = dayRange(a), [b0, b1] = dayRange(b); return a0 > b1 || (a0 === a1 && b0 === b1 && a0 === b0 && timed(a, b) && a.drawTime > b.drawTime); };
  const newer = (a, b) => (dayOf(a) !== dayOf(b) ? dayOf(a) > dayOf(b) : timed(a, b) ? a.drawTime > b.drawTime : a.at > b.at);
  const latest = new Map(); // the newest confirmed, unconflicted result of each marker
  for (const e of xs) if (isConfirmed(e) && !held.has(e) && (!latest.has(e.id) || newer(e, latest.get(e.id)))) latest.set(e.id, e);
  for (const e of xs) {
    const a = assess(e, sex, ctx); if (a.level !== 'urgent') continue;
    const m = marker(e.id);
    if (!isConfirmed(e) || held.has(e)) {
      out.push({ kind: 'verify', reason: held.has(e) ? 'conflict' : 'unconfirmed', entry: e, marker: m,
        text: `Check this ${m.name} value against your report now. ${held.has(e) ? 'Two different values are saved for the same sample' : e.unsaved ? 'It is not saved yet' : 'It was read from a report and you have not confirmed it yet'}. If the report shows this number, contact a doctor today.` });
      continue;
    }
    const last = latest.get(e.id);
    // 28 Dec 2026 (independent check): a sample with no printed time is stored at midday. On one day, "newer" is known only
    // when both times were printed; otherwise the urgent result stays urgent.
    if (last && last !== e && later(last, e)) {
      const lv = assess(last, sex, ctx).level;
      out.push({ kind: 'history', reason: 'newer-result', entry: e, marker: m, newer: last, newerLevel: lv,
        text: `An earlier ${m.name} result, from ${dateWord(e.at)}, was far outside the usual range. A newer result from ${dateWord(last.at)} is saved, so this one is kept as history, not as today's result. Keep both reports for your doctor.` });
      continue;
    }
    const recent = now - e.at <= URGENT_RECENT_DAYS * 864e5;
    out.push({ kind: 'urgent', reason: 'confirmed', recent, entry: e, marker: m, text: recent ? a.text
      : `This ${m.name} result is from ${dateWord(e.at)} and no newer one is saved. It was far outside the usual range. If a doctor has not gone through it with you, contact one today and take the report. If you feel unwell now, ${AMBULANCE}.` });
  }
  const rank = { urgent: 0, verify: 1, history: 2 };
  return out.sort((a, b) => rank[a.kind] - rank[b.kind] || b.entry.at - a.entry.at);
}
/** Settle a conflict by keeping one value. The others stay in the log as superseded history, out of every view. */
export function resolveConflict(log = [], conflict, keepValue, now = Date.now()) {
  const es = conflict?.entries || [], exact = es.filter(e => e.value === keepValue), kept = exact.length ? exact : es.filter(e => sameValue(e.si, keepValue));
  const drop = new Set(es.filter(e => !kept.some(k => k === e || !differs(e, k))));
  if (drop.size === (conflict?.entries || []).length) return log.slice();
  return log.map(e => (drop.has(e) ? { ...e, superseded: now, supersededWhy: 'conflict-resolved' } : e));
}
/** The person says the two values were two separate blood draws on that day: each gets its own draw, so neither is a conflict. */
export function splitConflict(log = [], conflict, now = Date.now()) {
  const es = conflict?.entries || [];
  return log.map(e => { const i = es.indexOf(e); return i < 0 ? e : { ...e, draw: `split-${dayKey(e.at).replace(/-/g, '')}-${e.id}-${i + 1}`, drawConfirmed: true, edited: now }; });
}
/** A correction: the new value replaces the old one, which is kept as superseded history with the time of the change. */
export function correctEntry(log = [], old, next, now = Date.now()) {
  return log.map(e => (e === old ? { ...e, superseded: now, supersededWhy: 'corrected' } : e)).concat([{ ...next, resultId: nextResultId(log, old, next), corrects: old.at, ...(old.resultId ? { correctsId: old.resultId } : {}), edited: now }]);
}

/** The same number again with something new (a lab range, another unit): what was already known about it stays. */
function joined(old, e) {
  const out = { ...old, ...e, resultId: old.resultId || newResultId() };
  if (e.lo != null || e.hi != null) for (const k of ['lo', 'hi']) if (e[k] == null) delete out[k]; // a range is taken whole, never half of each
  if (old.drawTime && !e.drawTime) out.at = old.at; // the time of the sample was known
  if (e.confirmed === undefined) { if (old.confirmed === true && !old.auto) delete out.auto; else delete out.confirmed; } else if (e.confirmed === true) delete out.auto;
  return out;
}
/**
 * Add results to the log without doubling a report that was already saved.
 * Same test in the same specimen with the same value → skipped (already saved). Same value with a changed unit, lab
 * range or context → the new one replaces it whole (a corrected range). A DIFFERENT value for the same specimen is
 * never overwritten (22 Dec 2026, one-phone brief §3): both are kept as an unresolved conflict until the person picks
 * one (resolveConflict), unless the caller says this is a correction ({ correct: true }), which supersedes the old one.
 * @returns {{ log, added: number, same: number, updated: number, conflicts: number }}
 */
export function mergeResults(log = [], incoming = [], { correct = false, now = Date.now() } = {}) {
  let out = log.slice(), added = 0, same = 0, updated = 0, conflicts = 0;
  for (const e of incoming) {
    // Two blood draws on one day stay apart: results carrying different draw ids are never merged; a result with no
    // draw id matches the same day (older records).
    const peers = out.filter(x => isLive(x) && x.id === e.id && sameSpecimen(x, e));
    const twin = peers.find(x => sameResult(x, e));
    if (twin) { same++; continue; }
    const sameVal = peers.find(x => !differs(x, e));
    if (sameVal) { out[out.indexOf(sameVal)] = joined(sameVal, e); updated++; continue; }
    if (peers.length && correct) { for (const p of peers) out = correctEntry(out, p, null, now).slice(0, -1); out.push({ ...e, resultId: nextResultId(out, peers[0], e), corrects: peers[0].at, ...(peers[0].resultId ? { correctsId: peers[0].resultId } : {}), edited: now }); updated++; continue; }
    out.push(e.resultId && !out.some(x => x?.resultId === e.resultId) ? e : { ...e, resultId: newResultId() }); if (peers.length) conflicts++; else added++;
  }
  return { log: out, added, same, updated, conflicts };
}
/** The days results were taken on, oldest first. */
export const reportDays = (log = [], now = Date.now()) => [...new Set(usableLog(log, now).map(e => dayKey(e.at)))].sort();

/* ---------- One rule for "about the same" (five-star roadmap, Longevity gap 9, 25 Dec 2026) ---------- */
// Before this, the app had two lines for the same idea: an arrow beside a result said "about the same" within 2% of the
// earlier value (this file, js/bloods-ui.js, js/bloodreport.js, js/doctor-summary.js), while "How your results are
// moving" and the day plan's blood signal said "steady" within 5% (js/bloodsplan.js). A 3% move was "up" on one card
// and "steady" on the next. Now every one of them reads SAME_SHARE through sameAs() / moveDir() below.
//
// What is published: two results from one person differ through ordinary biology and the lab's own measurement
// error, and the size of a real change is a "reference change value" worked out PER TEST from both (Fraser CG.
// Reference change values. Clin Chem Lab Med 2011;50(5):807-12, PMID 21958344, doi:10.1515/CCLM.2011.733; record
// opened in PubMed on 25 Dec 2026). That paper gives the method, not one percentage for every test.
// What is ours: SAME_SHARE = 5% of the earlier value, for every test, is [J] OUR JUDGEMENT. It is not a reference
// change value (those run from a few per cent to tens of per cent by test) and a clinician should set them per test.
// 5% was kept over 2% because it is the more cautious line: it claims a movement less often. It only decides the
// words "up", "down", "about the same" and "steady". It never decides a band, an alert or a plan change.
export const SAME_SHARE = 0.05;
/** Are two stored values of one test "about the same"? (both in the stored SI unit) */
export const sameAs = (prevSi, nowSi) => Math.abs(nowSi - prevSi) <= Math.max(Math.abs(prevSi) * SAME_SHARE, 1e-9);
/** 'same' | 'up' | 'down' from the earlier value to the newer one. The number only: never "better" or "worse". */
export const moveDir = (prevSi, nowSi) => (sameAs(prevSi, nowSi) ? 'same' : nowSi > prevSi ? 'up' : 'down');

/**
 * "Changed since last report": every test on the most recent report day that also has an earlier result.
 * moved: it crossed the range (within → above, …). Tests that moved come first, then the biggest relative changes.
 * @returns {{ from, to, items: { marker, prev, now, change, pct, dir: 'up'|'down'|'same', before, after, moved }[] } | null}
 */
export function changesSinceLast(log = [], sex, today = Date.now()) {
  log = usableLog(log, today);
  const days = reportDays(log, today); if (days.length < 2) return null;
  const to = days[days.length - 1], items = [];
  let from = null;
  for (const now of log.filter(e => dayKey(e.at) === to && marker(e.id))) {
    const prev = log.filter(e => e.id === now.id && dayKey(e.at) < to).sort((a, b) => b.at - a.at)[0];
    if (!prev) continue;
    const m = marker(now.id), change = now.si - prev.si, pct = prev.si ? change / prev.si : 0;
    const before = whereIn(prev.si, rangeFor(prev, sex)), after = whereIn(now.si, rangeFor(now, sex));
    if (!from || dayKey(prev.at) > from) from = dayKey(prev.at);
    items.push({ marker: m, prev, now, change, pct, dir: moveDir(prev.si, now.si), before, after, moved: !!(before && after && before !== after) });
  }
  if (!items.length) return null;
  items.sort((a, b) => (b.moved - a.moved) || Math.abs(b.pct) - Math.abs(a.pct));
  return { from, to, items };
}

/**
 * For other features (hair, skin, energy): the latest saved result of one test.
 *   latestBlood(S.longevity.bloods, 'ferritin') → { id, name, value, unit, at, date, lo, hi, where } | null
 * value is in the test's stored unit (unit; e.g. ferritin µg/L, vitamin D nmol/L); lo/hi are the lab's range in that unit
 * when the report printed one, else null; where is 'below' | 'within' | 'above' | null against that range (or the
 * typical adult range when there is no lab range). date is the day the sample was taken ('2026-11-12').
 * Use it to show a result or to say "a pattern worth asking your doctor about"; never to diagnose.
 */
export function latestBlood(log = [], id, sex) {
  const m = marker(id); if (!m) return null;
  const e = usableLog(log || []).filter(x => x.id === id).sort(byTime).at(-1); if (!e) return null;
  const q = e.q === '<' || e.q === '>' ? e.q : null; // a limit, not a plain number: carried so no feature reads "<0.5" as 0.5 (23 Dec 2026)
  return { id, name: m.name, value: e.si, q, unit: m.units[0], at: e.at, date: dayKey(e.at), lo: e.lo ?? null, hi: e.hi ?? null, where: q ? whereQualified(e.si, rangeFor(e, sex), q) : whereIn(e.si, rangeFor(e, sex)) };
}
/** latestBlood straight from the app state S. */
export const latestBloodFrom = (S, id) => latestBlood(S?.longevity?.bloods || [], id, S?.profile?.sex);
