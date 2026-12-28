// Lab reports over time: every page read, the sample date, unit conversion, repeat uploads, trends and the getter for
// other features. Fixtures are made up (tests/fixtures/lab-reports.mjs). Run: node tests/labs.test.mjs
import { readReport, findReportDate, datesIn } from '../js/bloodread.js';
import * as B from '../js/bloods.js';
import { chartSVG, chartData } from '../js/bloodchart.js';
import { uae25, pk4 } from './fixtures/lab-reports.mjs';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const NOW = new Date(2026, 11, 9, 12).getTime();
const by = (r, id) => r.found.find(f => f.id === id);
const near = (a, b, t = 0.02) => Math.abs(a - b) <= Math.abs(b) * t + 1e-9;

// 1. A 25-page report: tests on pages 1 to 25 are all read.
const lines = uae25(), r = readReport(lines, NOW);
check('25-page report: more than 55 tests found', r.found.length > 55, String(r.found.length));
check('page 24 (hormones) and page 25 (cortisol, zinc, CK) are read', ['testo', 'lh', 'fsh', 'prolactin', 'cortisol', 'zinc', 'ck'].every(id => by(r, id)), r.found.map(f => f.id).join(','));
// 23 Dec 2026 (female brief, Layer 2): the fixture prints "Insulin (Fasting)", so it is now read as the fasting-insulin marker `finsulin`.
// `insulin` is kept for a row that does not say fasting; the fixture has none, and that is checked too.
check('every panel asked for is present', ['hb', 'wbc', 'plt', 'ferritin', 'iron', 'tsat', 'vitd', 'b12', 'folate', 'tsh', 'ft4', 'ft3', 'chol', 'ldl', 'hdl', 'apob', 'hba1c', 'glucose', 'finsulin', 'alt', 'ast', 'alp', 'ggt', 'bili', 'albumin', 'creat', 'egfr', 'urea', 'na', 'k', 'cl', 'crp', 'hscrp', 'testo', 'e2', 'shbg', 'cortisol', 'urate', 'mg', 'zinc', 'ck'].every(id => by(r, id)) && !by(r, 'insulin') && !by(r, 'rinsulin'));
check('nothing left as "couldn\'t read"', !r.unreadable.length, JSON.stringify(r.unreadable));
check('neutrophils: the count (×10⁹/L), not the 58 %', by(r, 'neut')?.value === 3.94 && by(r, 'neut')?.unit === '×10⁹/L');
check('platelets 10^3/µL read as ×10⁹/L (same number)', by(r, 'plt')?.value === 265 && by(r, 'plt')?.unit === '×10⁹/L');
check('hs-CRP and CRP kept apart', by(r, 'hscrp')?.value === 1.2 && by(r, 'crp')?.value === 5 && by(r, 'crp')?.q === '<');
check('eGFR ">90" is the result (90, marked >), ">60" the lab range', by(r, 'egfr')?.value === 90 && by(r, 'egfr')?.q === '>' && by(r, 'egfr')?.labLow === 60, JSON.stringify(by(r, 'egfr')));
check('total bilirubin, not the direct one', by(r, 'bili')?.value === 11.2);
check('urine creatinine and ratios are not taken', by(r, 'creat')?.value === 88 && by(r, 'chol')?.value === 212);
check('total testosterone, not free testosterone', by(r, 'testo')?.value === 15.6);
check('the lab\'s printed range is kept (ferritin 30–400)', by(r, 'ferritin')?.labLow === 30 && by(r, 'ferritin')?.labHigh === 400);
check('ferritin 18 against the lab\'s 30–400 → below the lab\'s range', B.assess(by(r, 'ferritin').entry, 'male').where === 'below' && /lab's range/.test(B.assess(by(r, 'ferritin').entry, 'male').text));

// 2. Sample date.
check('date: "Collected On 12/11/2026" (day/month), not the date of birth or the report date', r.date?.date === '2026-11-12' && r.date.kind === 'collected', JSON.stringify(r.date));
const pk = readReport(pk4(), NOW);
check('date: "Sample Date: 05-May-2026"', pk.date?.date === '2026-05-05' && pk.date.kind === 'collected', JSON.stringify(pk.date));
const fd = l => findReportDate(l, NOW)?.date;
check('date: ISO "Collection Date/Time: 2026-11-12 08:10"', fd(['Collection Date/Time: 2026-11-12 08:10']) === '2026-11-12');
check('date: 11/28/2026 can only be month/day', fd(['Collected: 11/28/2026']) === '2026-11-28');
check('date: "Specimen drawn 3rd Dec 2026"', fd(['Specimen drawn 3rd Dec 2026']) === '2026-12-03');
check('date: "Registered On 12.11.2026"', fd(['Registered On 12.11.2026']) === '2026-11-12');
check('date: only a report date → used, marked as the report date', findReportDate(['Reported: Nov 13, 2026'], NOW)?.kind === 'reported');
check('date: collection beats report date whichever comes first', fd(['Report Date: 14/11/2026', 'Sample collected on: 10/11/2026']) === '2026-11-10');
check('date: label on the line above ("Collected on" / date)', fd(['Collected on', '09/10/2026 07:45']) === '2026-10-09');
check('date: a date of birth alone is never the sample date', fd(['DOB: 01/02/1996']) == null);
check('date: future dates ignored', fd(['Collected: 01/01/2030']) == null);
check('date: 2-digit year "12/11/26"', fd(['Sample Date 12/11/26']) === '2026-11-12');
check('date: datesIn labels a date of birth', datesIn(['DOB : 14/03/1995'], NOW)[0]?.kind === 'birth');

// 3. Unit conversion (conventional → stored unit).
const si = (id, v, u) => B.readResult({ id, value: v, unit: u }).entry.si;
check('vitamin D 20 ng/mL = 49.9 nmol/L', near(si('vitd', 20, 'ng/mL'), 49.92));
check('B12 400 pg/mL = 295 pmol/L', near(si('b12', 400, 'pg/mL'), 295.2));
check('glucose 90 mg/dL = 5.0 mmol/L; cholesterol 200 mg/dL = 5.17 mmol/L', near(si('glucose', 90, 'mg/dL'), 4.996) && near(si('chol', 200, 'mg/dL'), 5.172));
check('testosterone 500 ng/dL = 17.4 nmol/L', near(si('testo', 500, 'ng/dL'), 17.35));
check('creatinine 1.0 mg/dL = 88.4 µmol/L; uric acid 6 mg/dL = 357 µmol/L', near(si('creat', 1, 'mg/dL'), 88.4) && near(si('urate', 6, 'mg/dL'), 356.9));
check('folate 10 ng/mL = 22.7 nmol/L; free T4 1.3 ng/dL = 16.7 pmol/L', near(si('folate', 10, 'ng/mL'), 22.66) && near(si('ft4', 1.3, 'ng/dL'), 16.73));
check('cortisol 14.2 µg/dL = 392 nmol/L; prolactin 9.8 ng/mL = 208 mIU/L', near(si('cortisol', 14.2, 'µg/dL'), 391.8) && near(si('prolactin', 9.8, 'ng/mL'), 207.8));
check('insulin 60 pmol/L = 10 mIU/L; TLC 7,500 /cmm = 7.5 ×10⁹/L', near(si('insulin', 60, 'pmol/L'), 10) && near(by(pk, 'wbc').entry.si, 7.5) && by(pk, 'wbc').entry.lo === 4);
check('ng/mL ferritin = µg/L (unitFor)', B.unitFor(B.marker('ferritin'), 'ng/mL') === 'µg/L' && B.unitFor(B.marker('hb'), 'pg') === null);
check('show() converts back to the printed unit', B.show(B.marker('vitd'), 'ng/mL', si('vitd', 14.2, 'ng/mL')) === 14.2);

// 4. Repeat uploads: never doubled.
const save = (log, rep, day) => { const at = new Date(day + 'T12:00').getTime(); return B.mergeResults(log, rep.found.map(f => ({ ...f.entry, at }))); };
const first = save([], r, r.date.date);
check('first upload: every result added under the sample date', first.added === r.found.length && first.log.every(e => B.dayKey(e.at) === '2026-11-12'));
const again = save(first.log, readReport(uae25(), NOW), '2026-11-12');
check('same report again: nothing added, all marked already saved', again.added === 0 && again.same === r.found.length && again.log.length === first.log.length, JSON.stringify({ a: again.added, s: again.same, u: again.updated }));
const fixed = save(first.log, readReport(uae25(undefined, { ferritin: 19 }), NOW), '2026-11-12');
// 22 Dec 2026 (QK one-phone brief §3): expected behaviour changed. A different value for the same sample is no longer
// overwritten silently (last write won, so the order of two uploads changed the answer). It is now an unresolved
// conflict with both values kept, until the person picks one; an explicit correction supersedes the old value and
// keeps it as history. Was: fixed.updated === 1, same log length, ferritin 19.
check('changed value for the same sample: kept as a conflict, never overwritten', fixed.conflicts === 1 && fixed.updated === 0 && B.conflictsIn(fixed.log).length === 1 && !B.usableLog(fixed.log).some(e => e.id === 'ferritin'));
const corrected = B.mergeResults(first.log, readReport(uae25(undefined, { ferritin: 19 }), NOW).found.map(f => ({ ...f.entry, at: new Date('2026-11-12T12:00').getTime() })), { correct: true });
check('explicit correction: the new value is the real one, the old one is kept as history', corrected.updated === 1 && B.usableLog(corrected.log).find(e => e.id === 'ferritin').si === 19 && corrected.log.some(e => e.id === 'ferritin' && e.superseded) && B.usableLog(corrected.log).length === first.log.length);

// 5. Trend: a later report.
// 26 Dec 2026 (audit T08): a sample dated after today is no longer used for anything, so the May 2027 report is read with the clock at June 2027.
Date.now = () => new Date(2027, 5, 1).getTime();
const r2 = readReport(uae25({ collected: '10/05/2027 08:00', received: '10/05/2027', reported: '11/05/2027' }, { ferritin: 42, vitd: 31, ldl: 118, hb: 14.2 }), new Date(2027, 5, 1).getTime());
const second = save(first.log, r2, r2.date.date), ch = B.changesSinceLast(second.log, 'male');
check('second report: dated 2027-05-10, all added', r2.date.date === '2027-05-10' && second.added === r2.found.length);
check('changes since last report: from 2026-11-12 to 2027-05-10', ch?.from === '2026-11-12' && ch?.to === '2027-05-10');
const fe = ch.items.find(c => c.marker.id === 'ferritin');
check('ferritin 18 → 42: up, moved from below to within the lab\'s range, listed first', fe?.dir === 'up' && fe.before === 'below' && fe.after === 'within' && ch.items[0].moved, JSON.stringify(ch.items.slice(0, 3).map(c => c.marker.id)));
check('unchanged tests say "same"', ch.items.find(c => c.marker.id === 'na')?.dir === 'same');
check('one report only → no "changed" list', B.changesSinceLast(first.log, 'male') === null);
const svg = chartSVG(second.log, 'ferritin', 'male', { unit: 'µg/L' }), cd = chartData(second.log, 'ferritin', 'male');
check('chart: two points and the lab\'s range shaded', (svg.match(/<circle/g) || []).length === 2 && /bc-band/.test(svg) && cd.lo === 30 && cd.hi === 400 && cd.source === 'lab');
check('chart: the first point is marked outside the range', /bc-dot out/.test(svg) && /aria-label="Ferritin over time/.test(svg));
check('chart: nothing with a single result', chartSVG(first.log, 'ferritin', 'male') === '');

// 6. The getter for hair and skin.
const lb = B.latestBlood(second.log, 'ferritin', 'male');
check('latestBlood(ferritin): latest value, unit, sample date, lab range, where', lb?.value === 42 && lb.unit === 'µg/L' && lb.date === '2027-05-10' && lb.lo === 30 && lb.where === 'within', JSON.stringify(lb));
check('latestBlood(vitd) in nmol/L', near(B.latestBlood(second.log, 'vitd').value, 77.4) && B.latestBlood(second.log, 'vitd').unit === 'nmol/L');
check('latestBloodFrom(S) and null when missing', B.latestBloodFrom({ longevity: { bloods: second.log }, profile: { sex: 'male' } }, 'ferritin')?.value === 42 && B.latestBlood([], 'ferritin') === null && B.latestBloodFrom({}, 'vitd') === null);

// 7. Wording: no diagnosis.
const e2f = B.assess(by(pk, 'e2').entry, 'female');
check('oestradiol in a woman with no printed range: no made-up range', e2f.level === 'none' && /range printed on your report/.test(e2f.text));
const texts = second.log.map(e => B.assess(e, 'male').text).concat(B.MARKERS.map(m => m.name)).join(' ');
check('never a diagnosis, condition, supplement or medicine word', !/diabet|deficien|anaemi|anemi|hypothyroid|supplement|tablet|you have|diagnos(?!is,)/i.test(texts.replace('Not a diagnosis', '')));
check('outside the range → "talk to your doctor"', /Talk to your doctor about results outside the range/.test(B.assess(by(r, 'ldl').entry, 'male').text));
check('potassium 7.0 → urgent (kept urgent rule)', B.assess(B.readResult({ id: 'k', value: 7, unit: 'mmol/L' }).entry, 'male').level === 'urgent');

console.log(fails ? `${fails} FAILED` : 'labs: all pass'); if (fails) process.exit(1);
