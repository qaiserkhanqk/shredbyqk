// Made-up lab reports as the phone's reader returns them (one string per printed row), for tests/labs.test.mjs and the
// browser test tests/labs-ui.cjs. NO REAL PATIENT DATA: names, numbers and the lab are invented. Layouts follow common
// UAE and Pakistani reports: a header repeated on every page, a test table, comments and a urine page in between.

const header = (lab, page, of, dates) => [
  lab, 'Patient Name : TEST PATIENT ONE        MRN : 000000-01',
  'DOB : 14/03/1988      Age / Gender : 38 Y / Male      Referred by : SELF',
  ...dates, 'Test Name                Result     Unit         Reference Range', `Page ${page} of ${of}`,
];
const filler = n => [
  'INTERPRETATION', `Comment ${n}: values between 20 and 30 are often repeated after 3 months at the request of the physician.`,
  'Results should be read together with the clinical picture.', '--- End of section ---',
];

/** A 25-page UAE report (SI units mostly, some conventional), collected 12/11/2026. Tests sit on pages 1 to 25. */
export function uae25(d = { collected: '12/11/2026 08:15', received: '12/11/2026 10:02', reported: '13/11/2026 16:40' }, v = {}) {
  const val = (k, x) => (v[k] ?? x);
  const pages = {
    1: ['COMPLETE BLOOD COUNT (CBC)',
      `Haemoglobin              ${val('hb', 14.6)}       g/dL         13.0 - 17.0`,
      'RBC Count                5.02       x10^12/L     4.50 - 5.90',
      'Haematocrit (PCV)        44.1       %            40.0 - 52.0',
      'MCV                      87.8       fL           80 - 100',
      'MCH                      29.1       pg           27.0 - 33.0',
      'MCHC                     33.1       g/dL         32.0 - 36.0',
      'RDW-CV                   13.2       %            11.5 - 14.5',
      'Total WBC Count          6.8        x10^9/L      4.0 - 11.0',
      'Neutrophils              58         %            40 - 75',
      'Lymphocytes              32         %            20 - 45',
      'Neutrophils (Absolute)   3.94       x10^9/L      2.0 - 7.5',
      'Lymphocytes (Absolute)   2.18       x10^9/L      1.0 - 4.0',
      'Platelet Count           265        10^3/uL      150 - 400',
      'MPV                      9.8        fL           7.5 - 11.5'],
    4: ['IRON STUDIES',
      `Serum Iron               ${val('iron', 14.2)}       umol/L       11.6 - 31.3`,
      'TIBC                     62         umol/L       45 - 72',
      'Transferrin Saturation   23         %            20 - 50',
      'Transferrin              2.6        g/L          2.0 - 3.6',
      `Ferritin                 ${val('ferritin', 18)}         ng/mL        30 - 400`],
    7: ['URINE ROUTINE EXAMINATION', 'Urine Glucose            Nil', 'Urine creatinine         120        mg/dL', 'pH                       6.0'],
    9: ['VITAMINS',
      `Vitamin D, 25-Hydroxy    ${val('vitd', 14.2)}       ng/mL        30 - 100`,
      `Vitamin B12              ${val('b12', 310)}        pg/mL        197 - 771`,
      'Folate (Serum)           9.1        ng/mL        > 3.9'],
    12: ['THYROID FUNCTION TEST',
      'TSH                      2.10       uIU/mL       0.27 - 4.20',
      'Free T4 (FT4)            16.4       pmol/L       12.0 - 22.0',
      'Free T3 (FT3)            4.9        pmol/L       3.1 - 6.8'],
    15: ['LIPID PROFILE',
      `Cholesterol, Total       ${val('chol', 212)}        mg/dL        < 200`,
      'Triglycerides            150        mg/dL        < 150',
      'HDL Cholesterol          44         mg/dL        > 40',
      `LDL Cholesterol (calc)   ${val('ldl', 138)}        mg/dL        < 100`,
      'Non-HDL Cholesterol      168        mg/dL        < 130',
      'VLDL Cholesterol         30         mg/dL        < 30',
      'Cholesterol / HDL Ratio  4.8                     < 5.0',
      'Apolipoprotein B (ApoB)  1.02       g/L          0.55 - 1.40'],
    18: ['DIABETES PANEL',
      `HbA1c                    ${val('hba1c', 5.7)}        %            4.0 - 5.6`,
      'Estimated average glucose (eAG)  117  mg/dL',
      'Glucose, Fasting (FBS)   97         mg/dL        70 - 100',
      'Insulin (Fasting)        8.2        uIU/mL       2.6 - 24.9'],
    20: ['LIVER FUNCTION TEST',
      'ALT (SGPT)               28         U/L          < 41',
      'AST (SGOT)               24         U/L          < 40',
      'Alkaline Phosphatase     71         U/L          40 - 129',
      'GGT                      22         U/L          10 - 71',
      'Bilirubin, Total         11.2       umol/L       < 21',
      'Bilirubin, Direct        3.1        umol/L       < 5',
      'Total Protein            72         g/L          64 - 83',
      'Albumin                  46         g/L          35 - 52',
      'Albumin / Globulin Ratio 1.8'],
    22: ['RENAL FUNCTION TEST',
      'Urea                     5.1        mmol/L       2.8 - 8.1',
      'Creatinine               88         umol/L       62 - 106',
      'eGFR (CKD-EPI)           >90        mL/min/1.73m2   >60',
      'Uric Acid                6.1        mg/dL        3.4 - 7.0',
      'ELECTROLYTES',
      'Sodium                   139        mmol/L       136 - 145',
      'Potassium                4.2        mmol/L       3.5 - 5.1',
      'Chloride                 102        mmol/L       98 - 107',
      'Bicarbonate (CO2)        25         mmol/L       22 - 29',
      'Calcium, Total           2.38       mmol/L       2.15 - 2.55',
      'Phosphorus               1.1        mmol/L       0.81 - 1.45',
      'Magnesium                0.86       mmol/L       0.66 - 1.07'],
    23: ['INFLAMMATION',
      'CRP                      <5         mg/L         < 5',
      'hs-CRP                   1.2        mg/L         < 3.0'],
    24: ['HORMONES',
      `Testosterone, Total      ${val('testo', 15.6)}       nmol/L       8.6 - 29.0`,
      'Free Testosterone        310        pmol/L       200 - 620',
      'SHBG                     34         nmol/L       18.3 - 54.1',
      'Oestradiol (E2)          98         pmol/L       41.4 - 159',
      'LH                       4.1        mIU/mL       1.7 - 8.6',
      'FSH                      3.9        mIU/mL       1.5 - 12.4',
      'Prolactin                9.8        ng/mL        4.0 - 15.2'],
    25: ['OTHERS',
      'Cortisol (Morning)       14.2       ug/dL        6.2 - 19.4',
      'Zinc                     84         ug/dL        60 - 120',
      'CK (Creatine Kinase)     310        U/L          39 - 308',
      '*** End of Report ***', 'Authorised by: Dr. A. Example, Consultant Pathologist'],
  };
  const dates = [`Collected On : ${d.collected}    Received On : ${d.received}    Reported On : ${d.reported}`];
  const out = [];
  for (let p = 1; p <= 25; p++) out.push(...header('EXAMPLE DIAGNOSTIC LABORATORY LLC, DUBAI', p, 25, dates), ...(pages[p] || filler(p)));
  return out;
}

/** A shorter Pakistani-style report in conventional units, with "Sample Date" written as 05-May-2026. */
export function pk4() {
  return [
    'EXAMPLE LABS (PVT) LTD  LAHORE', 'Name: TEST PATIENT TWO   Age/Sex: 41Y/F', 'Sample Date: 05-May-2026  Report Date: 06-May-2026', 'Page 1 of 4',
    'Hb                       11.4    g/dL     12.0 - 15.5',
    'TLC                      7,500   /cmm     4000 - 11000',
    'Platelets                2,10,000 /cmm',
    'Platelet Count           210     x10^3/uL  150 - 450',
    'Page 2 of 4', 'S. Ferritin              9       ng/mL    13 - 150',
    'Vitamin D (25-OH)        11.8    ng/mL    30 - 100',
    'Page 3 of 4', 'Fasting Blood Sugar      104     mg/dL    70 - 100',
    'S. Creatinine            0.8     mg/dL    0.5 - 1.1',
    'S. Uric Acid             5.2     mg/dL    2.4 - 5.7',
    'Page 4 of 4', 'Free T4                  1.3     ng/dL    0.9 - 1.7',
    'Oestradiol               85      pg/mL',
    'Cortisol                 12      ug/dL    5 - 23',
  ];
}
