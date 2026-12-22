// QK one-phone brief, Edition 2, appendix: the reproducible import cases A, B and C, kept as permanent tests of the
// public import and review path (text lines → draft → the member's ticks → save → report). Synthetic text only.
// Case A failed on this branch before the fix of 22 Dec 2026 (a "Previous | Current" table gave December the previous
// value). Nothing here is hard-coded to these examples: fresh holdouts with other tests, dates and layouts follow.
//   TZ=Asia/Karachi node tests/onephone-appendix.test.mjs     (and TZ=Asia/Dubai: both must pass)
import * as B from '../js/bloods.js';
import * as I from '../js/bloodimport.js';
import { readReport, readSections } from '../js/bloodread.js';
import { reportModel } from '../js/bloodreport.js';

let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; if (!c) console.log(`FAIL ${n}${d !== '' ? '  — ' + JSON.stringify(d).slice(0, 600) : ''}`); };
const NOW = Date.parse('2026-12-22T10:00:00+05:00');
const state = () => ({ profile: { name: 'Test Member Alpha', sex: 'female', age: 41 }, longevity: { bloods: [] } });
const rowsOf = d => d.collections.flatMap(c => c.rows.map(r => ({ ...r, date: c.date })));
/** The member's part: confirm the report is hers and tick every row that can be ticked as drafted. */
const tick = d => { d.memberOk = true; for (const c of d.collections) for (const r of c.rows) if (!r.uncertain.includes('pick-value')) r.ok = true; return d; };
const importLines = (S, lines, at = NOW) => { const d = tick(I.draftFrom(lines, { now: at, source: 'pdf', pages: 1 })); return { d, plan: I.applySave(S, d, { now: at }) }; };
const live = (S, id) => B.usableLog(S.longevity.bloods).filter(e => e.id === id).sort((a, b) => a.at - b.at).map(e => [B.dayKey(e.at), e.value, e.unit]);

/* ============================== A. A table with a Previous and a Current column ============================== */
const A1 = ['Collected 10 Dec 2026', 'Test  Previous  Current  Unit  Reference', 'HbA1c  6.3  5.7  %  4.0-5.6'];
const A2 = ['Collected 10 Dec 2026', 'Test  Current  Previous  Unit  Reference', 'HbA1c  5.7  6.3  %  4.0-5.6'];
for (const [label, lines, header] of [['previous first', A1, A1[1]], ['current first', A2, A2[1]]]) {
  const d = I.draftFrom(lines, { now: NOW }), rows = rowsOf(d), r = rows[0];
  ok(`A ${label}: one draft row, for 10 December`, d.collections.length === 1 && rows.length === 1 && r?.date === '2026-12-10', rows.map(x => [x.date, x.value]));
  ok(`A ${label}: the current value is 5.7 %`, r?.value === '5.7' && r.unit === '%' && r.rawValue === '5.7', r && [r.value, r.rawValue]);
  ok(`A ${label}: 6.3 is kept as earlier context with no date, never as a December result`, r?.previous?.value === 6.3 && r.previous.date == null && !rows.some(x => x.value === '6.3'), r?.previous);
  ok(`A ${label}: the column heading is kept with the value, to check together`, r?.column?.name === 'Current' && r.column.header === header.replace(/\s+/g, ' ').trim() && /HbA1c\s+/.test(r.line), r?.column);
  ok(`A ${label}: the row says a previous value is printed and is not saved`, r?.uncertain.includes('previous-column'));
  const S = state(), { plan } = importLines(S, lines);
  ok(`A ${label}: saved → exactly one HbA1c, 5.7 % on 10 Dec 2026`, plan.ok && JSON.stringify(live(S, 'hba1c')) === JSON.stringify([['2026-12-10', 5.7, '%']]), live(S, 'hba1c'));
  ok(`A ${label}: no earlier date was made up for 6.3`, S.longevity.bloods.length === 1 && !S.longevity.bloods.some(e => e.value === 6.3));
  const saved = S.longevity.bloods[0];
  ok(`A ${label}: the saved record keeps the line, the column and the printed previous value`, saved.src?.column?.name === 'Current' && saved.src.column.header === r.column.header && saved.src.printedPrevious?.value === 6.3 && /5\.7/.test(saved.src.line), saved.src);
  const old = readReport(lines, NOW);
  ok(`A ${label}: the older one-specimen reader agrees (5.7, never 6.3)`, old.found.length === 1 && old.found[0].value === 5.7, old.found.map(f => f.value));
}
{ // The two column orders give the same record.
  const a = state(), b = state(); importLines(a, A1); importLines(b, A2);
  const key = S => S.longevity.bloods.map(e => [e.id, e.si, e.unit, B.dayKey(e.at), e.draw, e.src.printedPrevious?.value]);
  ok('A: either column order gives the same saved result and the same draw', JSON.stringify(key(a)) === JSON.stringify(key(b)), [key(a), key(b)]);
}
{ // Genuinely ambiguous: two numbers side by side and no column headings.
  const lines = ['Collected 10 Dec 2026', 'HbA1c  6.3  5.7  %  4.0-5.6'], d = I.draftFrom(lines, { now: NOW }), r = d.collections[0].rows[0];
  ok('A ambiguous (no headings): nothing is drafted as the value; the member must pick', r?.value === '' && r.uncertain.includes('pick-value') && JSON.stringify(r.choices.map(c => c.value)) === '[6.3,5.7]', r && [r.value, r.uncertain, r.choices]);
  const S = state(); d.memberOk = true; r.ok = true;
  ok('A ambiguous: it cannot be saved until she picks', I.applySave(S, d, { now: NOW }).ok === false && S.longevity.bloods.length === 0);
  ok('A ambiguous: picking a printed value is one tap, not retyping', I.pickValue(d, r.rid, 1) === true && r.value === '5.7' && r.rawValue === '5.7' && !r.uncertain.includes('pick-value'));
  ok('A ambiguous: after the pick it saves as picked', I.applySave(S, d, { now: NOW }).ok === true && JSON.stringify(live(S, 'hba1c')) === JSON.stringify([['2026-12-10', 5.7, '%']]), live(S, 'hba1c'));
  ok('A ambiguous: the older reader holds it too', readReport(lines, NOW).found.length === 0 && readReport(lines, NOW).unreadable.includes('HbA1c'));
}
{ // More numbers than columns: also held.
  const d = I.draftFrom(['Collected 10 Dec 2026', 'Test  Previous  Current  Unit  Reference', 'HbA1c  6.3  5.7  5.9  %  4.0-5.6'], { now: NOW }), r = rowsOf(d)[0];
  ok('A three numbers under two headings: held for a pick', r?.value === '' && r.uncertain.includes('pick-value') && r.choices.length === 3, r && [r.value, r.choices]);
}
{ // One number under two headings: proposed, and flagged so she checks which column it sits in.
  const d = I.draftFrom(['Collected 10 Dec 2026', 'Test  Previous  Current  Unit  Reference', 'HbA1c  5.7  %  4.0-5.6'], { now: NOW }), r = rowsOf(d)[0];
  ok('A one number under two headings: proposed, with a column warning', r?.value === '5.7' && r.uncertain.includes('one-value-two-columns') && !r.previous, r && [r.value, r.uncertain]);
}
{ // A unit beside each number is not two columns (the same result in two units).
  const d = I.draftFrom(['Collected 10 Dec 2026', 'Vitamin D 25-OH  18 ng/mL (45 nmol/L)  30 - 100'], { now: NOW }), r = rowsOf(d)[0];
  ok('a result printed in two units is still one result, no pick asked', r?.value === '18' && !r.uncertain.includes('pick-value') && !r.choices, r && [r.value, r.unit, r.uncertain]);
}

/* ============================== B. Two visits in one document, either order ============================== */
const B1 = ['Collected 10 Dec 2026', 'HbA1c 5.7 %', 'Previous report', 'Collected 10 Sep 2026', 'HbA1c 6.3 %'];
const B2 = ['Collected 10 Sep 2026', 'HbA1c 6.3 %', 'Collected 10 Dec 2026', 'HbA1c 5.7 %'];
const WANT = [['2026-09-10', 6.3, '%'], ['2026-12-10', 5.7, '%']];
for (const [label, lines] of [['newest first', B1], ['oldest first', B2]]) {
  const d = I.draftFrom(lines, { now: NOW }), pairs = rowsOf(d).map(r => [r.date, +r.value, r.unit]).sort();
  ok(`B ${label}: both observations are drafted, each with its own date`, JSON.stringify(pairs) === JSON.stringify(WANT), pairs);
  ok(`B ${label}: each row keeps its own printed line and its own date line`, d.collections.every(c => /10 (Sep|Dec) 2026/.test(c.dateLine) && c.rows.every(r => new RegExp(String(r.value).replace('.', '\\.')).test(r.line))), d.collections.map(c => [c.dateLine, c.rows.map(r => r.line)]));
  const S = state(), { plan } = importLines(S, lines);
  ok(`B ${label}: saved → 6.3 % on 10 Sep and 5.7 % on 10 Dec, two draws`, plan.ok && JSON.stringify(live(S, 'hba1c')) === JSON.stringify(WANT) && new Set(S.longevity.bloods.map(e => e.draw)).size === 2, live(S, 'hba1c'));
  const rep = reportModel(S, null, { now: NOW }), row = rep?.rows.find(r => r.id === 'hba1c');
  ok(`B ${label}: the report for December compares with September`, rep?.head.date === '2026-12-10' && row?.previous?.date === '2026-09-10' && /6\.3/.test(row.previous.value) && row.direction === 'down', row && [rep.head.date, row.previous, row.direction]);
  ok(`B ${label}: the change is a decrease of 0.6 percentage points`, row?.change && Math.abs(row.change.diff + 0.6) < 1e-9 && /0\.6/.test(row.change.text) && /down|lower|decrease/i.test(row.change.text), row?.change);
}
{ // The older reader picks one date for the whole document, so it must not attach a value to it.
  for (const lines of [B1, B2]) { const r = readReport(lines, NOW); ok('B older reader: two visits are held, never one value with a date chosen from the whole document', r.found.length === 0 && r.conflicts.includes('hba1c'), r.found); }
}

/* ============================== Holdouts: other tests, dates and layouts ============================== */
{ // Previous/Current with other wording, several rows, a decimal comma and a flag letter.
  const lines = ['Patient Name: TEST MEMBER ALPHA', 'Sample collected on: 03/11/2026 07:40', 'Investigation   Result   Previous Result   Units   Reference Range',
    'Ferritin   18 L   41   ng/mL   30 - 400', 'TSH   2,4   3.1   mIU/L   0.4 - 4.0', 'LDL Cholesterol   3.4 H   2.9   mmol/L   < 3.0'];
  const d = I.draftFrom(lines, { now: NOW }), rows = rowsOf(d), by = id => rows.find(r => r.id === id);
  ok('holdout "Result | Previous Result": ferritin 18 now, 41 before', by('ferritin')?.value === '18' && by('ferritin').previous?.value === 41 && by('ferritin').column.name === 'Result', by('ferritin') && [by('ferritin').value, by('ferritin').previous]);
  ok('holdout: TSH 2,4 reads 2.4 (decimal comma kept for confirmation), 3.1 before', by('tsh')?.value === '2.4' && by('tsh').rawValue === '2,4' && by('tsh').uncertain.includes('decimal-comma') && by('tsh').previous?.value === 3.1, by('tsh') && [by('tsh').value, by('tsh').rawValue, by('tsh').previous]);
  ok('holdout: LDL 3.4 now, 2.9 before; the "< 3.0" is the range, not a result', by('ldl')?.value === '3.4' && by('ldl').previous?.value === 2.9 && by('ldl').labHigh === '3', by('ldl') && [by('ldl').value, by('ldl').previous, by('ldl').labHigh]);
  ok('holdout: all three belong to 3 November at 07:40', d.collections.length === 1 && d.collections[0].date === '2026-11-03' && d.collections[0].time === '07:40');
}
{ // "Last visit | This visit".
  const d = I.draftFrom(['Date of collection: 14-Aug-2026', 'Parameter  Last visit  This visit  Unit', 'Fasting Glucose  6.1  5.2  mmol/L'], { now: NOW }), r = rowsOf(d)[0];
  ok('holdout "Last visit | This visit": 5.2 now, 6.1 before', r?.value === '5.2' && r.previous?.value === 6.1 && r.column.name === 'This visit', r && [r.value, r.previous, r.column]);
}
{ // A cumulative table whose columns are dates: every number belongs to the date above it, in either column order.
  for (const [label, head, row] of [['oldest column first', 'Test  12 Feb 2026  20 May 2026  Unit  Reference', 'Triglycerides  2.4  1.6  mmol/L  < 1.7'], ['newest column first', 'Test  20 May 2026  12 Feb 2026  Unit  Reference', 'Triglycerides  1.6  2.4  mmol/L  < 1.7']]) {
    const d = I.draftFrom(['Cumulative report', head, row], { now: NOW }), pairs = rowsOf(d).map(r => [r.date, +r.value]).sort();
    ok(`holdout date columns, ${label}: each value takes the date of its own column`, JSON.stringify(pairs) === JSON.stringify([['2026-02-12', 2.4], ['2026-05-20', 1.6]]), pairs);
    ok(`holdout date columns, ${label}: each row keeps its column heading`, rowsOf(d).every(r => r.column?.header === head.replace(/\s+/g, ' ').trim() && /2026/.test(r.column.name)), rowsOf(d).map(r => r.column));
  }
  const d = I.draftFrom(['Cumulative report', 'Test  12 Feb 2026  20 May 2026  Unit  Reference', 'Triglycerides  2.4  mmol/L  < 1.7'], { now: NOW }), r = rowsOf(d)[0];
  ok('holdout date columns: one number under two dated columns keeps its value but is given no date', rowsOf(d).length === 1 && r.value === '2.4' && r.uncertain.includes('pick-date') && d.collections[0].date === '' && JSON.stringify(d.collections[0].dateChoices.map(x => x.date)) === '["2026-02-12","2026-05-20"]', r && [r.value, r.uncertain, d.collections[0]]);
  { const S = state(); tick(d); ok('…it cannot be saved until she picks the visit', I.applySave(S, d, { now: NOW }).ok === false && S.longevity.bloods.length === 0);
    ok('…picking the visit is one tap, then it saves under that date', I.pickDate(d, 0, '2026-05-20') === true && I.applySave(S, d, { now: NOW }).ok === true && JSON.stringify(live(S, 'tg')) === JSON.stringify([['2026-05-20', 2.4, 'mmol/L']]), live(S, 'tg')); }
}
{ // Two visits, another test, other dates, and a different date style.
  for (const lines of [['Collection Date: 2026-01-18', 'Vitamin B12 210 pg/mL 200 - 900', 'Collection Date: 2026-07-02', 'Vitamin B12 480 pg/mL 200 - 900'], ['Collection Date: 2026-07-02', 'Vitamin B12 480 pg/mL 200 - 900', 'Collection Date: 2026-01-18', 'Vitamin B12 210 pg/mL 200 - 900']]) {
    const S = state(); importLines(S, lines);
    ok('holdout two visits (B12): 210 on 18 Jan and 480 on 2 Jul, either order', JSON.stringify(live(S, 'b12')) === JSON.stringify([['2026-01-18', 210, 'pg/mL'], ['2026-07-02', 480, 'pg/mL']]), live(S, 'b12'));
  }
}

/* ============================== C. The same report again: renamed, pages reversed, combined ============================== */
const SEP = ['Patient Name: TEST MEMBER ALPHA', 'Collected 10 Sep 2026', 'HbA1c 6.3 % 4.0 - 5.6', 'Fasting Glucose 6.1 mmol/L 3.9 - 5.5'];
const DEC = ['Patient Name: TEST MEMBER ALPHA', 'Collected 10 Dec 2026', 'HbA1c 5.7 % 4.0 - 5.6', 'Fasting Glucose 5.4 mmol/L 3.9 - 5.5'];
const snapshot = S => JSON.stringify(B.usableLog(S.longevity.bloods).map(e => [e.id, e.si, B.dayKey(e.at), e.draw]).sort());
{
  const S = state(); importLines(S, SEP); importLines(S, DEC, NOW + 60e3);
  const before = snapshot(S), draws = () => new Set(B.usableLog(S.longevity.bloods).map(e => e.draw)).size, n = () => B.usableLog(S.longevity.bloods).length;
  ok('C start: two reports saved → two draws, four results', draws() === 2 && n() === 4);
  // 1. The identical report under another file name: the app never sees the name, only the text.
  const again = importLines(S, DEC, NOW + 120e3);
  ok('C renamed copy: nothing added, nothing changed', again.plan.ok && again.plan.added === 0 && again.plan.same === 2 && snapshot(S) === before && draws() === 2, [again.plan.added, again.plan.same]);
  ok('C renamed copy: the app says it already has this report', again.plan.matches?.length === 1 && again.plan.matches[0].known === true && again.plan.matches[0].identical === 2 && again.plan.matches[0].date === '2026-12-10', again.plan.matches);
  // 2. Pages reversed: the rows arrive in the other order.
  const rev = importLines(S, [DEC[0], DEC[1], DEC[3], DEC[2]], NOW + 180e3);
  ok('C pages reversed: nothing added', rev.plan.added === 0 && rev.plan.same === 2 && snapshot(S) === before);
  // 3. A combined file of both visits, after the two were imported separately, in either page order.
  for (const lines of [[...SEP, ...DEC], [...DEC, ...SEP]]) {
    const both = importLines(S, lines, NOW + 240e3);
    ok('C combined file after two separate imports: no duplicates, still two draws', both.plan.ok && both.plan.added === 0 && both.plan.same === 4 && snapshot(S) === before && draws() === 2 && n() === 4, [both.plan.added, both.plan.same, draws(), n()]);
  }
  ok('C: still exactly two HbA1c observations', JSON.stringify(live(S, 'hba1c')) === JSON.stringify(WANT), live(S, 'hba1c'));
}
{ // Combined first, then the single reports.
  const S = state(); importLines(S, [...SEP, ...DEC]); const before = snapshot(S);
  const a = importLines(S, SEP, NOW + 60e3), b = importLines(S, DEC, NOW + 120e3);
  ok('C combined first, then each report alone: nothing added', a.plan.added === 0 && b.plan.added === 0 && snapshot(S) === before);
}
{ // Identity cannot be established: same date, same test, a different value, no time printed.
  const S = state(); importLines(S, DEC);
  const d = tick(I.draftFrom(['Patient Name: TEST MEMBER ALPHA', 'Collected 10 Dec 2026', 'HbA1c 5.9 % 4.0 - 5.6'], { now: NOW + 60e3 }));
  const plan = I.planSave(S.longevity.bloods, d, { now: NOW + 60e3, profileName: S.profile.name }), m = plan.matches?.[0];
  ok('C unclear identity: shown as a possible match for her to review, naming the date and both values', m && m.known === true && m.different === 1 && m.identical === 0 && m.decided === '' && /10 December 2026/.test(m.text) && /5\.7/.test(m.text) && /5\.9/.test(m.text) && /corrected report, or a different blood sample/.test(m.text), plan.matches);
  { // No decision: both are kept, marked as an unresolved conflict, and neither is used by anything until she chooses.
    const T = JSON.parse(JSON.stringify(S)), p0 = I.applySave(T, JSON.parse(JSON.stringify(d)), { now: NOW + 60e3 });
    ok('C unclear identity, no decision: kept as an unresolved conflict; no value is used and none is lost', p0.ok && p0.conflicts === 1 && B.conflictsIn(T.longevity.bloods).length === 1 && live(T, 'hba1c').length === 0 && T.longevity.bloods.filter(e => e.id === 'hba1c' && B.isLive(e)).length === 2, [p0.conflicts, live(T, 'hba1c')]);
  }
  d.collections[0].second = true; // "a different sample that day"
  const p2 = I.applySave(S, d, { now: NOW + 60e3 });
  ok('C unclear identity: "a different sample that day" keeps both, as two draws on one date', p2.ok && B.usableLog(S.longevity.bloods).filter(e => e.id === 'hba1c').length === 2 && new Set(S.longevity.bloods.map(e => e.draw)).size === 2 && B.conflictsIn(S.longevity.bloods).length === 0, [p2.problems, S.longevity.bloods.map(e => [e.value, e.draw])]);
}
{ // The other decision: it is a correction of the saved result.
  const S = state(); importLines(S, DEC);
  const d = tick(I.draftFrom(['Patient Name: TEST MEMBER ALPHA', 'Collected 10 Dec 2026', 'HbA1c 5.9 % 4.0 - 5.6'], { now: NOW + 60e3 })); d.collections[0].isCorrection = true;
  const p = I.applySave(S, d, { now: NOW + 60e3 });
  ok('C unclear identity: "this corrects it" replaces the value and keeps the old one as history', p.ok && JSON.stringify(live(S, 'hba1c')) === JSON.stringify([['2026-12-10', 5.9, '%']]) && S.longevity.bloods.some(e => e.id === 'hba1c' && e.value === 5.7 && e.superseded), S.longevity.bloods.map(e => [e.id, e.value, !!e.superseded]));
}

console.log(`onephone-appendix: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
