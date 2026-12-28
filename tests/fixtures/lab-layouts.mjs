// Made-up lab report layouts for tests/bloodread-layouts.test.mjs (build 2, item 7; 23 Dec 2026).
// NO REAL PATIENT DATA: every name, number and laboratory here is invented. The layouts copy common print styles on
// UAE, Pakistani and UK reports: ranges by sex, decision bands, bracketed ranges, flags, and local unit spellings.

/** Pakistani style: gm/dl, mg%, lakh/cmm, and one range for men and one for women on the same line. */
export const pkBySex = () => [
  'SAMPLE DIAGNOSTICS (MADE-UP) KARACHI', 'Patient Name: TEST MEMBER BETA      Age/Sex: 34Y/F', 'Collection Date: 02/12/2026   Reporting Date: 03/12/2026',
  'Test                Result   Unit       Normal Range',
  'Haemoglobin         11.9     gm/dl      Male: 13.0 - 17.0  Female: 12.0 - 15.0',
  'Haematocrit         36.8     %          M 40 - 52  F 36 - 46',
  'Platelet Count      2.1      lakh/cmm   1.5 - 4.5',
  'S. Cholesterol      212      mg%        Upto 200',
  'S. Ferritin         22       ng/ml      (M: 30-400, F: 13-150)',
  'S. Creatinine       0.7      mg/dl      Men 0.7 - 1.3, Women 0.6 - 1.1',
  'Uric Acid           4.1      mg/dl      Female: 2.4 - 5.7 Male: 3.4 - 7.0',
];
/** UAE style: decision bands instead of one range, bracketed ranges, and a flag letter before the value. */
export const uaeBands = () => [
  'SAMPLE MEDICAL LABORATORY (MADE-UP) ABU DHABI', 'Patient: TEST MEMBER GAMMA   MRN: 000000-02', 'Sample Collected: 18-Nov-2026 07:40   Reported: 18-Nov-2026 15:10',
  'Investigation   Result   Units   Biological Reference Interval',
  'HbA1c 5.9 % Non-diabetic: < 5.7 Pre-diabetic: 5.7 - 6.4 Diabetic: >= 6.5',
  'Vitamin D 25-OH Total 18.4 ng/ml Deficient: <20 Insufficient: 20-30 Sufficient: 30-100',
  'LDL Cholesterol 3.4 mmol/L Optimal: <2.6; Near optimal: 2.6-3.3; Borderline high: 3.4-4.1; High: 4.2-4.9',
  'Triglycerides 1.9 mmol/L Desirable < 1.7',
  'hs-CRP 2.2 mg/L Low risk: <1.0 Average risk: 1.0-3.0 High risk: >3.0',
  'TSH 2.4 uIU/ml [0.27 - 4.20]',
  'ALT (SGPT) H 62 U/L 0 - 41',
  'Vitamin B12 310 pg/mL (197 - 771)',
  'Ferritin 18 ng/mL (45 pmol/L) 30 - 400 (67 - 899)',
];
/** UK style: SI units, "g/L" haemoglobin, a range after the unit, and "<" results. */
export const ukSI = () => [
  'SAMPLE PATHOLOGY SERVICE (MADE-UP)', 'Name: TEST MEMBER DELTA', 'Date of collection: 2026-10-05',
  'Haemoglobin 128 g/L 120 - 150', 'White cell count 6.1 10*9/L 4.0 - 11.0', 'Platelets 245 10*9/L 150 - 400',
  'Serum ferritin 14 ug/L 15 - 150', 'Serum folate 8.2 ug/L 3.9 - 26.8', 'Serum vitamin B12 240 ng/L 197 - 771',
  'HbA1c (IFCC) 39 mmol/mol 20 - 41', 'Serum C reactive protein <1 mg/L 0 - 5', 'eGFR >90 mL/min/1.73m2 >60',
];
