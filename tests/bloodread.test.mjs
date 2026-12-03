// Reading a lab report's text (as the phone's text reader gives it) into results. Run: node tests/bloodread.test.mjs
import { readReport, followUpDue } from '../js/bloodread.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const by = (r, id) => r.found.find(f => f.id === id);

// A typical Pakistani lab report (Chughtai / Excel / Shaukat Khanum layout), one test per line.
const pk = readReport([
  'CHUGHTAI LAB', 'Patient: XXXX  Age/Sex: 32Y/M', 'Test  Result  Unit  Reference Range',
  'HbA1c (Glycated Haemoglobin)  5.9  %  4.0 - 5.6',
  'Fasting Blood Glucose  102  mg/dL  70 - 100',
  'Cholesterol, Total  212  mg/dL  < 200',
  'HDL Cholesterol  38  mg/dL  > 40',
  'LDL Cholesterol  141  mg/dL  < 130',
  'Triglycerides  190  mg/dL  < 150',
  'Vitamin D (25-OH)  14.2  ng/mL  30 - 100',
  'Vitamin B12  310  pg/mL  211 - 911',
  'Haemoglobin  14.1  g/dL  13.0 - 17.0',
  'TSH  2.1  uIU/mL  0.4 - 4.0',
]);
check('PK report: 10 tests found', pk.found.length === 10, pk.found.map(f => f.id).join(','));
check('HbA1c 5.9 %, lab range 4.0–5.6', by(pk, 'hba1c')?.value === 5.9 && by(pk, 'hba1c')?.unit === '%' && by(pk, 'hba1c')?.labHigh === 5.6, JSON.stringify(by(pk, 'hba1c')));
check('glucose 102 mg/dL', by(pk, 'glucose')?.value === 102 && by(pk, 'glucose')?.unit === 'mg/dL');
check('total cholesterol is the total line, not HDL/LDL', by(pk, 'chol')?.value === 212 && by(pk, 'chol')?.labHigh === 200, JSON.stringify(by(pk, 'chol')));
check('HDL 38 with "> 40" as the low end', by(pk, 'hdl')?.value === 38 && by(pk, 'hdl')?.labLow === 40);
check('vitamin D 14.2 ng/mL (not the 25 in 25-OH)', by(pk, 'vitd')?.value === 14.2 && by(pk, 'vitd')?.unit === 'ng/mL', JSON.stringify(by(pk, 'vitd')));
check('B12 310 pg/mL (not the 12 in B12)', by(pk, 'b12')?.value === 310);
check('haemoglobin 14.1 g/dL, not taken as HbA1c', by(pk, 'hb')?.value === 14.1 && by(pk, 'hb')?.unit === 'g/dL', JSON.stringify(by(pk, 'hb')));
check('TSH in µIU/mL read as mIU/L (same number)', by(pk, 'tsh')?.value === 2.1 && by(pk, 'tsh')?.unit === 'mIU/L');

// A UAE report in SI units, with the value on the line after the name (wrapped table).
const ae = readReport(['Glucose, Fasting', '5.4 mmol/L   3.9-5.5', 'Ferritin', '18 ng/mL  30 - 400', 'Creatinine 88 umol/L 62-106']);
check('UAE: wrapped value on the next line', by(ae, 'glucose')?.value === 5.4 && by(ae, 'glucose')?.unit === 'mmol/L', JSON.stringify(ae.found));
check('ferritin ng/mL = µg/L', by(ae, 'ferritin')?.value === 18 && by(ae, 'ferritin')?.unit === 'µg/L');
check('creatinine in µmol/L', by(ae, 'creat')?.value === 88 && by(ae, 'creat')?.unit === 'µmol/L');

// Nonsense and impossible numbers are not saved.
const bad = readReport(['Haemoglobin 1410 g/dL', 'Random text 55']);
check('impossible value refused, nothing invented', !bad.found.length && bad.unreadable.includes('Haemoglobin'), JSON.stringify(bad));

// Reports that print both units on one line (common in the UAE): the unit next to the number wins (accuracy audit, 2026-12-03).
const dual = readReport([
  'Vitamin D 18 ng/mL (45 nmol/L)',
  'Vitamin B12 250 pg/mL (185 pmol/L)',
  'HbA1c 6.1 % (43 mmol/mol)',
  'Fasting glucose 99 mg/dL (5.5 mmol/L)',
  'Testosterone 450 ng/dL (15.6 nmol/L)',
]);
check('dual units: vitamin D 18 is ng/mL, not nmol/L', by(dual, 'vitd')?.value === 18 && by(dual, 'vitd')?.unit === 'ng/mL', JSON.stringify(by(dual, 'vitd')));
check('dual units: B12 250 is pg/mL', by(dual, 'b12')?.value === 250 && by(dual, 'b12')?.unit === 'pg/mL', JSON.stringify(by(dual, 'b12')));
check('dual units: HbA1c 6.1 % is read', by(dual, 'hba1c')?.value === 6.1 && by(dual, 'hba1c')?.unit === '%', JSON.stringify(dual));
check('dual units: glucose 99 mg/dL is read', by(dual, 'glucose')?.value === 99 && by(dual, 'glucose')?.unit === 'mg/dL', JSON.stringify(dual));
check('dual units: testosterone 450 ng/dL is read', by(dual, 'testo')?.value === 450 && by(dual, 'testo')?.unit === 'ng/dL', JSON.stringify(dual));
check('dual units: nothing left unreadable', !dual.unreadable.length, JSON.stringify(dual.unreadable));

check('follow-up: due after 30 days, not before', followUpDue(Date.now() - 31 * 864e5) && !followUpDue(Date.now() - 10 * 864e5) && !followUpDue(null));
console.log(fails ? `${fails} FAILED` : 'bloodread: all pass'); if (fails) process.exit(1);
