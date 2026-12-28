// Synthetic lab report text for tests (QK one-phone brief §8). Invented people, invented labs, invented values.
// No real patient record was used to write these. Layouts copy the SHAPE of common Pakistani and UAE reports only.
export const PK_REPORT = [
  'SYNTHETIC DIAGNOSTIC LAB (TEST FIXTURE) - Karachi',
  'Patient Name: TEST PATIENT ALPHA        MR No: 000-TEST-001',
  'Age/Sex: 34 Y / Male                    Referred By: SELF',
  'Collection Date: 12-Dec-2026 08:15      Reporting Date: 12-Dec-2026 17:40',
  'Specimen: Serum',
  'TEST                 RESULT     UNIT      REFERENCE RANGE',
  'Glucose Fasting      92         mg/dL     70 - 99',
  'HbA1c                5.4        %         4.0 - 5.6',
  'Total Cholesterol    186        mg/dL     < 200',
  'HDL Cholesterol      48         mg/dL     > 40',
  'LDL Cholesterol      118        mg/dL     < 130',
  'Triglycerides        132        mg/dL     < 150',
  'Serum Creatinine     0.9        mg/dL     0.7 - 1.3',
  'Platelet Count       2,45,000   /cumm     1,50,000 - 4,00,000',
  'Vitamin D (25-OH)    22         ng/mL     30 - 100',
  'Widal Test           Negative',
  'Electronically verified. This is a computer generated report.',
];
export const UAE_REPORT = [
  'SYNTHETIC MEDICAL LABORATORY LLC (TEST FIXTURE) - Dubai',
  'Name: Test Patient Beta      File No: TEST-0002      Nationality: -',
  'DOB: 01/01/1990              Gender: Female',
  'Collected: 10/12/2026 07:50  Received: 10/12/2026 09:05  Reported: 10/12/2026 15:20',
  'Sample Type: Whole blood / Serum',
  'Test Name                Result    Unit       Ref. Range',
  'Glucose (Fasting)        5.1       mmol/L     3.9 - 5.5',
  'HbA1c                    5,3       %          4.0 - 5.6',
  'Cholesterol, Total       4.8       mmol/L     < 5.2',
  'HDL Cholesterol          1.5       mmol/L     > 1.2',
  'LDL Cholesterol          2.9       mmol/L     < 3.4',
  'Triglycerides            1.1       mmol/L     < 1.7',
  'Potassium                4.3       mmol/L     3.5 - 5.1',
  'Ferritin                 18        ug/L       13 - 150',
  'TSH                      2.1       mIU/L      0.4 - 4.0',
  'Urine Culture            No growth',
];
// One PDF, two visits: both must come out as their own collection.
export const TWO_VISITS = ['Patient Name: TEST PATIENT ALPHA', 'Collected: 01/03/2026', 'HbA1c 5.7 %', 'Fasting glucose 5.4 mmol/L', 'Collected: 01/09/2026', 'HbA1c 6.4 %', 'Fasting glucose 5.9 mmol/L'];
