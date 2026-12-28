// More lab layouts and units (build 2, item 7; 23 Dec 2026). Made-up reports only: tests/fixtures/lab-layouts.mjs.
// The rule under test: the laboratory's OWN printed range is the one saved, and the right one of several.
// Run: node tests/bloodread-layouts.test.mjs
import { readSections, rangePick, norm, isLakh } from '../js/bloodread.js';
import { draftFrom, UNCERTAIN_WORDS, planSave } from '../js/bloodimport.js';
import * as B from '../js/bloods.js';
import { pkBySex, uaeBands, ukSI } from './fixtures/lab-layouts.mjs';
import { uae25, pk4 } from './fixtures/lab-reports.mjs';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const now = Date.parse('2026-12-23T10:00:00');
const rows = (lines, sex) => readSections(lines, now, { sex }).collections.flatMap(c => c.rows);
const by = (rs, id) => rs.find(r => r.id === id);

// 1. Ranges printed for men and for women: the member's own is used, never the first one for everyone.
const f = rows(pkBySex(), 'female'), m = rows(pkBySex(), 'male'), u = rows(pkBySex(), null);
check('woman: haemoglobin range is the women\'s 12.0 to 15.0', by(f, 'hb')?.labLow === 12 && by(f, 'hb')?.labHigh === 15, JSON.stringify(by(f, 'hb')));
check('man: haemoglobin range is the men\'s 13.0 to 17.0', by(m, 'hb')?.labLow === 13 && by(m, 'hb')?.labHigh === 17);
check('sex not known: no range is taken, and the row says why', by(u, 'hb')?.labLow === undefined && by(u, 'hb')?.labHigh === undefined && by(u, 'hb').uncertain.includes('range-by-sex') && by(u, 'hb').uncertain.includes('no-lab-range'));
check('"M 40 - 52  F 36 - 46" read by sex', by(f, 'hct')?.labLow === 36 && by(m, 'hct')?.labHigh === 52, JSON.stringify(by(f, 'hct')));
check('"(M: 30-400, F: 13-150)" read by sex', by(f, 'ferritin')?.labLow === 13 && by(f, 'ferritin')?.labHigh === 150 && by(m, 'ferritin')?.labLow === 30);
check('"Men 0.7 - 1.3, Women 0.6 - 1.1" read by sex', by(f, 'creat')?.labLow === 0.6 && by(m, 'creat')?.labHigh === 1.3);
check('women\'s range printed first is still matched by label, not position', by(f, 'urate')?.labHigh === 5.7 && by(m, 'urate')?.labLow === 3.4);
check('the woman\'s haemoglobin 11.9 reads below HER lab range', (() => { const r = by(f, 'hb'); return B.whereIn(r.entry.si, { lo: r.entry.lo, hi: r.entry.hi }) === 'below'; })());
check('with the men\'s range the same result would also be below, with the women\'s 12.5 would be within (the bug this fixes)', (() => {
  const w = rows(['Collection Date: 02/12/2026', 'Haemoglobin 12.5 gm/dl Male: 13.0 - 17.0 Female: 12.0 - 15.0'], 'female')[0]; return B.whereIn(w.entry.si, { lo: w.entry.lo, hi: w.entry.hi }) === 'within'; })());

// 2. Local unit spellings.
check('gm/dl is g/dL', by(f, 'hb')?.unit === 'g/dL' && by(f, 'hb')?.value === 11.9);
check('mg% is mg/dL', by(f, 'chol')?.unit === 'mg/dL' && by(f, 'chol')?.value === 212 && by(f, 'chol')?.labHigh === 200);
check('g% is g/dL', rows(['Sample Date: 01/12/2026', 'Hb 13.1 g% 12 - 15'], 'female')[0]?.unit === 'g/dL');
check('lakh/cmm: 2.1 lakh is 210 x10^9/L, range converted with it, row marked', by(f, 'plt')?.value === 210 && by(f, 'plt')?.labLow === 150 && by(f, 'plt')?.labHigh === 450 && by(f, 'plt').uncertain.includes('lakh'), JSON.stringify(by(f, 'plt')));
check('a lakh line is recognised and only such lines are converted', isLakh('Platelets 2.1 lakh/cmm') && !isLakh('Platelets 210 x10^3/uL') && /210/.test(norm('Platelets 2.1 lakh/cmm')) && !/2100/.test(norm('Platelets 210 /cmm')));
check('Pakistani grouping 2,10,000 /cmm is unchanged by this work', by(rows(pk4(), 'female'), 'plt') != null || readSections(pk4(), now).collections.some(c => c.conflicts.includes('plt')));

// 3. Decision bands: the band the lab labels normal, flagged; never the middle band.
const g = rows(uaeBands(), 'male');
check('HbA1c: "Non-diabetic < 5.7" is the range, not "5.7 - 6.4"', by(g, 'hba1c')?.labHigh === 5.7 && by(g, 'hba1c')?.labLow === undefined && by(g, 'hba1c').uncertain.includes('range-from-bands'), JSON.stringify(by(g, 'hba1c')));
check('vitamin D: "Sufficient 30-100" is the range, not "20-30"', by(g, 'vitd')?.labLow === 30 && by(g, 'vitd')?.labHigh === 100);
check('LDL: "Optimal <2.6" is taken, "Near optimal" is not', by(g, 'ldl')?.labHigh === 2.6 && by(g, 'ldl')?.labLow === undefined);
check('one labelled range ("Desirable < 1.7") is read as before, no flag', by(g, 'tg')?.labHigh === 1.7 && !by(g, 'tg').uncertain.includes('range-from-bands'));
check('risk bands with no normal label: no range is taken, and the row says why', by(g, 'hscrp')?.labHigh === undefined && by(g, 'hscrp').uncertain.includes('range-bands'), JSON.stringify(by(g, 'hscrp')));
check('bracketed range [0.27 - 4.20]', by(g, 'tsh')?.labLow === 0.27 && by(g, 'tsh')?.labHigh === 4.2);
check('flag letter before the value is not the value', by(g, 'alt')?.value === 62 && by(g, 'alt')?.labHigh === 41);
check('one result in two units keeps the first range (old rule)', by(g, 'ferritin')?.value === 18 && by(g, 'ferritin')?.labLow === 30 && by(g, 'ferritin')?.labHigh === 400, JSON.stringify(by(g, 'ferritin')));
check('rangePick: no words between two ranges keeps the first', rangePick('30 - 100 (75 - 250)').lo === 30 && !rangePick('30 - 100 (75 - 250)').flag);
check('rangePick: "insufficient" is never read as "sufficient"', rangePick('Insufficient: 20-30 Deficient: <20').none === true);

// 4. UK SI layout.
const k = rows(ukSI(), 'female');
check('UK: haemoglobin in g/L', by(k, 'hb')?.value === 128 && by(k, 'hb')?.unit === 'g/L' && by(k, 'hb')?.labLow === 120);
check('UK: 10*9/L counts', by(k, 'wbc')?.value === 6.1 && by(k, 'plt')?.value === 245);
check('UK: ferritin ug/L, B12 ng/L, folate ug/L', by(k, 'ferritin')?.unit === 'µg/L' && by(k, 'b12')?.unit === 'pg/mL' && by(k, 'folate')?.unit === 'ng/mL', JSON.stringify([by(k, 'ferritin')?.unit, by(k, 'b12')?.unit, by(k, 'folate')?.unit]));
check('UK: HbA1c in mmol/mol with its own range', by(k, 'hba1c')?.unit === 'mmol/mol' && by(k, 'hba1c')?.labHigh === 41);
check('UK: "<1" keeps its sign', by(k, 'crp')?.q === '<' && by(k, 'crp')?.value === 1);
check('UK: date in ISO form is the sample date', readSections(ukSI(), now).collections[0].date === '2026-10-05');

// 5. The draft tells the person, in plain words, and nothing is saved without her tick.
const d = draftFrom(pkBySex(), { now, sex: null });
check('every new flag has plain words', ['range-by-sex', 'range-from-bands', 'range-bands', 'lakh'].every(x => typeof UNCERTAIN_WORDS[x] === 'string' && UNCERTAIN_WORDS[x].length > 20 && !/accurate|validated|diagnos/i.test(UNCERTAIN_WORDS[x])));
check('draft passes the member\'s sex to the reader', by(draftFrom(pkBySex(), { now, sex: 'female' }).collections[0].rows, 'hb').labLow === '12' && by(d.collections[0].rows, 'hb').labLow === '');
check('nothing is saved until rows are ticked', planSave([], d, { now }).ok === false);

// 6. The older fixtures still read the same number of tests (no regression from the range work).
const count = lines => readSections(lines, now).collections.reduce((t, c) => t + c.rows.length, 0);
check('25-page UAE fixture: same rows as before (62)', count(uae25()) === 62, String(count(uae25())));
check('older fixtures: no row gained a band or sex flag', readSections(uae25(), now).collections.every(c => c.rows.every(r => !r.uncertain.some(x => /^range-|lakh/.test(x)))));

console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
