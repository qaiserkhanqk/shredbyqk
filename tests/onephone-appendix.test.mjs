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
const tick = d => { d.memberOk = true; d.ownerSaid = true; /* 26 Dec 2026 (launch audit E01), on purpose: a report with no readable name needs her own answer first */ for (const c of d.collections) for (const r of c.rows) if (!r.uncertain.includes('pick-value')) r.ok = true; return d; };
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
  const S = state(); d.memberOk = true; d.ownerSaid = true; r.ok = true; // ownerSaid: E01, as in tick() above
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

/* ============================== 4A step 6: one file, two people; unknown units; cropped dates; lost headings ============================== */
{
  const P1 = ['Patient Name: TEST MEMBER ALPHA', 'Collected 10 Dec 2026', 'HbA1c 5.7 % 4.0 - 5.6', 'Page 1 of 2'];
  const P2 = ['Patient Name: TEST MEMBER BRAVO', 'Collected 11 Dec 2026', 'HbA1c 7.9 % 4.0 - 5.6', 'Potassium 7.2 mmol/L 3.5 - 5.1', 'Page 2 of 2'];
  for (const [label, pages] of [['her page first', [P1, P2]], ['the other page first', [P2, P1]]]) {
    const lines = pages.flat(), pageOf = pages.flatMap((p, i) => p.map(() => i + 1));
    const d = I.draftFrom(lines, { now: NOW, source: 'pdf', pages: 2, pageOf });
    const q = I.setAside(d, 'Test Member Alpha');
    ok(`two members, ${label}: both names are found`, JSON.stringify((d.members || []).map(m => m.name).sort()) === '["TEST MEMBER ALPHA","TEST MEMBER BRAVO"]', d.members);
    ok(`two members, ${label}: each sample keeps its own name and page`, d.collections.every(c => (c.member === 'TEST MEMBER ALPHA') === (c.date === '2026-12-10') && c.rows.every(r => r.page === (c.member === 'TEST MEMBER ALPHA' ? pages.indexOf(P1) + 1 : pages.indexOf(P2) + 1))), d.collections.map(c => [c.member, c.date, c.rows.map(r => r.page)]));
    ok(`two members, ${label}: the other person's page is set aside`, q.length === 1 && q[0].member === 'TEST MEMBER BRAVO' && q[0].rows === 2 && q[0].pages.join() === String(pages.indexOf(P2) + 1), q);
    const S = state(); for (const c of d.collections) for (const r of c.rows) r.ok = true; // even if every box were ticked
    const plan = I.applySave(S, d, { now: NOW });
    ok(`two members, ${label}: only her own results are saved; nothing of the other person's`, plan.ok && JSON.stringify(live(S, 'hba1c')) === JSON.stringify([['2026-12-10', 5.7, '%']]) && !S.longevity.bloods.some(e => e.id === 'k' || e.value === 7.9), S.longevity.bloods.map(e => [e.id, e.value]));
    ok(`two members, ${label}: the save says what was set aside`, plan.setAside?.length === 1 && plan.setAside[0].member === 'TEST MEMBER BRAVO', plan.setAside);
    ok(`two members, ${label}: the other person's values are not kept anywhere in her record`, !/7\.9|7\.2|BRAVO/i.test(JSON.stringify(S.longevity)), JSON.stringify(S.longevity).slice(0, 300));
  }
  { // Her name is not on file as a full name: nothing is assumed to be hers.
    const lines = [...P1, ...P2], d = I.draftFrom(lines, { now: NOW }), S = { profile: { name: 'Alpha' }, longevity: { bloods: [] } };
    for (const c of d.collections) for (const r of c.rows) r.ok = true; d.memberOk = true;
    const p = I.applySave(S, d, { now: NOW });
    ok('two members, no full name on file: nothing saves until she says which name is hers', p.ok === false && S.longevity.bloods.length === 0 && p.problems.some(x => /which name/i.test(x)), p.problems);
    ok('…one tap on her name releases only her pages', I.claimMember(d, 'TEST MEMBER ALPHA') === true && I.applySave(S, d, { now: NOW }).ok === true && JSON.stringify(live(S, 'hba1c')) === JSON.stringify([['2026-12-10', 5.7, '%']]), live(S, 'hba1c'));
  }
  { // The same person printed twice (title, spacing, case) is one person, not two.
    const d = I.draftFrom(['Patient Name: Ms Test Member Alpha', 'Collected 10 Dec 2026', 'HbA1c 5.7 % 4.0 - 5.6', 'Patient Name: TEST  MEMBER ALPHA', 'Fasting Glucose 5.4 mmol/L 3.9 - 5.5'], { now: NOW });
    ok('one person printed on two pages is not split', d.collections.length === 1 && d.collections[0].rows.length === 2 && I.setAside(d, 'Test Member Alpha').length === 0, d.collections.map(c => [c.member, c.rows.length]));
  }
  { // A doctor's or a test's name is not a second patient.
    const d = I.draftFrom(['Patient Name: TEST MEMBER ALPHA', 'Referring Doctor Name: Dr Test Physician', 'Test Name: Lipid Profile', 'Collected 10 Dec 2026', 'HbA1c 5.7 % 4.0 - 5.6'], { now: NOW });
    ok('a doctor name or a test name is not read as another patient', (d.members || []).length <= 1 && I.setAside(d, 'Test Member Alpha').length === 0, d.members);
  }
  { // Unknown unit: the row is kept for a focused correction (pick the unit), not dropped and not guessed.
    const d = I.draftFrom(['Collected 10 Dec 2026', 'Fasting Glucose 99 zz/qq 70 - 100'], { now: NOW }), r = d.collections[0].rows[0];
    ok('unknown unit: the row is kept with its printed line and no unit is guessed', r?.id === 'glucose' && r.unit === '' && r.uncertain.includes('no-unit') && /99 zz\/qq/.test(r.line), r && [r.unit, r.uncertain, r.line]);
    const S = state(); tick(d);
    ok('unknown unit: it cannot be saved until she picks the unit', I.applySave(S, d, { now: NOW }).ok === false && S.longevity.bloods.length === 0);
    r.unit = 'mg/dL'; r.ok = true;
    ok('unknown unit: after the pick it saves with that unit', I.applySave(S, d, { now: NOW }).ok === true && JSON.stringify(live(S, 'glucose')) === JSON.stringify([['2026-12-10', 99, 'mg/dL']]), live(S, 'glucose'));
  }
  { // Cropped dates.
    for (const [label, dateLine] of [['year cut off', 'Collected 10 Dec 202'], ['month cut off', 'Collected 10 De'], ['no date at all', 'Lab report']]) {
      const d = I.draftFrom([dateLine, 'HbA1c 5.7 % 4.0 - 5.6'], { now: NOW }), S = state(); tick(d);
      ok(`cropped date (${label}): no date is made up, and the row is kept`, d.collections.length === 1 && d.collections[0].date === '' && d.collections[0].dateWhy === 'no-date' && d.collections[0].rows[0].value === '5.7', d.collections.map(c => [c.date, c.dateWhy]));
      ok(`cropped date (${label}): saving waits for the day`, I.applySave(S, d, { now: NOW }).ok === false && S.longevity.bloods.length === 0);
      d.collections[0].date = '2026-12-10';
      ok(`cropped date (${label}): once she gives the day, nothing else needs retyping`, I.applySave(S, d, { now: NOW }).ok === true && live(S, 'hba1c').length === 1);
    }
    // "10 Dec 20" may be 2020, or 2026 with the end cut off: the app does not decide.
    const d = I.draftFrom(['Collected 10 Dec 20', 'HbA1c 5.7 % 4.0 - 5.6'], { now: NOW }), S = state(); tick(d);
    ok('cropped date (two-digit year, years back): flagged for her to check', d.collections[0].dateWhy === 'check-year' && d.collections[0].date === '2020-12-10', d.collections.map(c => [c.date, c.dateWhy]));
    ok('…and saving waits until she confirms or changes the year', I.applySave(S, d, { now: NOW }).ok === false && S.longevity.bloods.length === 0);
    ok('…confirming is one tap', I.confirmDate(d, 0) === true && I.applySave(S, d, { now: NOW }).ok === true && live(S, 'hba1c')[0][0] === '2020-12-10');
    const d2 = I.draftFrom(['Collected 10/12/26', 'HbA1c 5.7 % 4.0 - 5.6'], { now: NOW });
    ok('a recent two-digit year is not flagged', d2.collections[0].date === '2026-12-10' && d2.collections[0].dateWhy === '', d2.collections.map(c => [c.date, c.dateWhy]));
  }
  { // Lost column headings on a later page: the first page's heading does not carry past a new date; numbers are held.
    const d = I.draftFrom(['Collected 10 Dec 2026', 'Test  Previous  Current  Unit  Reference', 'HbA1c  6.3  5.7  %  4.0-5.6', 'Collected 11 Dec 2026', 'Ferritin  18  41  ng/mL  30-400'], { now: NOW }), rows = rowsOf(d);
    ok('lost headings: the row under the heading is read by column; the row with no heading is held for a pick', rows.find(r => r.id === 'hba1c')?.value === '5.7' && rows.find(r => r.id === 'ferritin')?.value === '' && rows.find(r => r.id === 'ferritin').choices.length === 2, rows.map(r => [r.id, r.value]));
  }
}

/* ============================== Real PDF files (synthetic, printed by a browser): tests/fixtures/lab-pdf ============================== */
// These files are what a lab portal gives: subset fonts, compressed streams, a flipped page transform. Before 22 Dec 2026
// the reader gave their lines bottom-to-top (the sample date arrived after its results, so a two-visit file put
// September's results under December's date) and split wide capitals ("BRA VO"). Made by tests/onephone-fixtures-make.cjs.
{
  const fs = await import('node:fs'), { execFileSync } = await import('node:child_process'), { pdfLines } = await import('../js/pdftext.js');
  const DIR = new URL('./fixtures/lab-pdf/', import.meta.url), EXP = JSON.parse(fs.readFileSync(new URL('expected.json', DIR), 'utf8'));
  const load = async name => { const out = await pdfLines(fs.readFileSync(new URL(name, DIR))); return { out, d: I.draftFrom(out.lines, { now: NOW, source: 'pdf', pages: out.pages, pageOf: out.pageOf }) }; };
  const got = c => Object.fromEntries(c.rows.map(r => [r.id, r.value]));
  let independent = null; // an independent reader of the same file, when this machine has one
  const pdftotext = name => { try { return execFileSync('pdftotext', ['-layout', new URL(name, DIR).pathname, '-'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return null; } };
  for (const key of ['visit-2026-09-10', 'visit-2026-12-10']) {
    const want = EXP[key], { out, d } = await load(key + '.pdf'), c = d.collections[0];
    ok(`${key}.pdf: selectable text is read (not treated as a scan)`, out.image === false && out.textPages === 1 && out.pages === 1, [out.image, out.textPages]);
    ok(`${key}.pdf: lines come top of the page first (the stamp, then the name, then the date, then results)`, /SYNTHETIC TEST REPORT/.test(out.lines[0]) && out.lines.findIndex(l => /Patient Name/.test(l)) < out.lines.findIndex(l => /collected on/.test(l)) && out.lines.findIndex(l => /collected on/.test(l)) < out.lines.findIndex(l => /^HbA1c/.test(l)), out.lines.slice(0, 4));
    ok(`${key}.pdf: words are not split by letter spacing`, out.lines.some(l => l === `Patient Name: ${want.member}`) && /^SYNTHETIC TEST REPORT · NOT A REAL PATIENT/.test(out.lines[0]), out.lines.filter(l => /Patient|SYN/.test(l)));
    ok(`${key}.pdf: one sample, its date and time as printed`, d.collections.length === 1 && c.date === want.date && c.time === want.time && c.member === undefined || (c.date === want.date && c.time === want.time), [c.date, c.time]);
    ok(`${key}.pdf: every expected value is drafted as printed, none wrong, none missing`, Object.entries(want.rows).every(([id, [v]]) => got(c)[id] === v) && c.rows.length === Object.keys(want.rows).length, got(c));
    ok(`${key}.pdf: every row carries its page`, c.rows.every(r => r.page === 1));
    if (want.previousColumn) ok(`${key}.pdf: the Previous column is context only, with no date`, c.rows.every(r => String(r.previous?.value) === want.previousColumn[r.id] && r.previous.date === null && r.column.name === 'Current'), c.rows.map(r => [r.id, r.previous]));
    if (want.other) ok(`${key}.pdf: a result in words is kept as its printed line`, want.other.every(n => d.other.some(o => o.line.includes(n))), d.other);
    const txt = pdftotext(key + '.pdf'); independent = independent ?? (txt != null);
    if (txt != null) ok(`${key}.pdf: an independent reader (pdftotext) sees the same values in the file`, Object.values(want.rows).every(([v, u]) => new RegExp(`\\s${v.replace('.', '\\.')}\\s+(?:[\\d.]+\\s+)?${u.replace('/', '\\/')}`).test(txt)) && txt.includes(want.member), txt.slice(0, 200));
  }
  if (!independent) console.log('note: pdftotext is not installed here, so the independent comparison of the PDF text was not run');
  for (const name of ['both-visits-combined.pdf', 'both-visits-pages-reversed.pdf']) {
    const { d } = await load(name), by = Object.fromEntries(d.collections.map(c => [c.date, c]));
    ok(`${name}: two samples, each with its own date and its own values`, d.collections.length === 2 && got(by['2026-09-10'] || { rows: [] }).hba1c === '6.3' && got(by['2026-12-10'] || { rows: [] }).hba1c === '5.7' && got(by['2026-09-10']).glucose === '112' && got(by['2026-12-10']).glucose === '5.4', d.collections.map(c => [c.date, got(c)]));
    const S = state(); tick(d); const plan = I.applySave(S, d, { now: NOW });
    ok(`${name}: saved → 6.3 % on 10 Sep and 5.7 % on 10 Dec`, plan.ok && JSON.stringify(live(S, 'hba1c')) === JSON.stringify(WANT), live(S, 'hba1c'));
  }
  { // The two single files, then the combined file, then the reversed one: nothing is added twice.
    const S = state(); for (const n of ['visit-2026-09-10.pdf', 'visit-2026-12-10.pdf']) { const { d } = await load(n); tick(d); I.applySave(S, d, { now: NOW }); }
    const before = snapshot(S);
    for (const n of ['visit-2026-12-10.pdf', 'both-visits-combined.pdf', 'both-visits-pages-reversed.pdf']) { const { d } = await load(n); tick(d); const p = I.applySave(S, d, { now: NOW + 60e3 }); ok(`${n} again after both visits were saved: nothing added`, p.ok && p.added === 0 && snapshot(S) === before, [p.added, p.same, p.problems]); }
    ok('real files: exactly two draws and two HbA1c results', new Set(B.usableLog(S.longevity.bloods).map(e => e.draw)).size === 2 && JSON.stringify(live(S, 'hba1c')) === JSON.stringify(WANT));
    // The corrected December report.
    const { d } = await load('visit-2026-12-10-corrected.pdf'); tick(d);
    ok('corrected report file: read as corrected, 5.8 %', d.collections[0].corrected === true && got(d.collections[0]).hba1c === '5.8');
    const plan = I.planSave(S.longevity.bloods, d, { now: NOW + 120e3, profileName: S.profile.name });
    ok('corrected report file: shown as a possible match naming 5.7 and 5.8', plan.matches[0]?.different === 1 && /5\.7/.test(plan.matches[0].text) && /5\.8/.test(plan.matches[0].text), plan.matches);
  }
  for (const name of ['two-members.pdf', 'two-members-other-first.pdf']) {
    const { d } = await load(name), aside = I.setAside(d, 'Test Member Alpha'), want = EXP['two-members'];
    ok(`${name}: the other person's page is set aside, hers is kept`, aside.length === 1 && aside[0].member === want.setAside.member && aside[0].rows === 2 && d.collections.find(c => c.member === want.mine.member)?.date === want.mine.date, aside);
    const S = state(); for (const c of d.collections) for (const r of c.rows) r.ok = true; I.applySave(S, d, { now: NOW });
    ok(`${name}: only her results are saved`, JSON.stringify(live(S, 'hba1c')) === JSON.stringify([['2026-12-10', 5.7, '%']]) && !/7\.9|BRAVO/.test(JSON.stringify(S.longevity)), live(S, 'hba1c'));
  }
  for (const name of ['visit-2026-09-10.scan.pdf', 'visit-2026-12-10.scan.pdf']) {
    const { out } = await load(name);
    ok(`${name}: a picture-only PDF yields no text and is said to be a picture (never an empty "all clear")`, out.image === true && out.lines.length === 0 && out.pages === 1, [out.image, out.lines.length]);
  }
}

/* ============================== 4A steps 2 to 4 on the saved record: what changed, source, correction, deletion ============================== */
{
  const R = await import('../js/bloodreport.js'), HR = await import('../js/health-record.js'), { merge3 } = await import('../js/store.js').catch(() => ({ merge3: null }));
  const fs = await import('node:fs'), { pdfLines } = await import('../js/pdftext.js'), DIR = new URL('./fixtures/lab-pdf/', import.meta.url);
  const S = state();
  ok('no results: there is no "since last visit" (nothing is shown as zero or as fine)', R.sinceLast(S, { now: NOW }) === null);
  const add = async (name, at) => { const out = await pdfLines(fs.readFileSync(new URL(name, DIR))), d = tick(I.draftFrom(out.lines, { now: at, source: 'pdf', pages: out.pages, pageOf: out.pageOf })); return I.applySave(S, d, { now: at }); };
  await add('visit-2026-09-10.pdf', NOW - 3 * 864e5);
  const one = R.sinceLast(S, { now: NOW });
  ok('first visit: said to be the first report, with nothing compared', one.first === true && one.changes.length === 0 && one.noEarlier.length === 7 && /first report/i.test(one.headline) && /nothing to compare/i.test(one.headline), one.headline);
  ok('first visit: still one next step', !!one.next?.label && !!one.next.why, one.next);
  await add('visit-2026-12-10.pdf', NOW);
  const two = R.sinceLast(S, { now: NOW }), h = two.changes.find(c => c.id === 'hba1c');
  ok('second visit: HbA1c shows both dated values', h && /6\.3 %/.test(h.before.text) && h.before.date === '2026-09-10' && /5\.7 %/.test(h.now.text) && h.now.date === '2026-12-10', h);
  ok('second visit: down 0.6 percentage points', h.direction === 'down' && /Down 0\.6 percentage points/.test(h.change), h.change);
  ok('second visit: the headline names both dates', /10 Sep 2026 to 10 Dec 2026/.test(two.headline) && two.first === false, two.headline);
  { // a unit changed between visits (mg/dL in September, mmol/L in December): compared in this visit's unit, never number against number
    const g = two.changes.find(c => c.id === 'glucose');
    ok('second visit: glucose 112 mg/dL is shown in mmol/L beside 5.4 mmol/L', g && /mmol\/L/.test(g.before.text) && /mmol\/L/.test(g.now.text) && /^6\.2 /.test(g.before.text) && g.direction === 'down', g);
  }
  const src = R.sourceOf(S, h.now.ref), srcOld = R.sourceOf(S, h.before.ref);
  ok('tap the December number: its printed line, the column it was read from, the date line and the page', src && /HbA1c 5\.7 6\.3 %/.test(src.printed) && src.printedValue === '5.7' && src.column?.name === 'Current' && /Test Current Previous Unit Reference/.test(src.column.header) && /10 Dec 2026/.test(src.dateLine) && src.page === 1 && src.printedPrevious?.raw === '6.3', src);
  ok('tap the September number: a different line, date line and source file', srcOld && /HbA1c 6\.3 %/.test(srcOld.printed) && /10-Sep-2026/.test(srcOld.dateLine) && srcOld.date === '2026-09-10', srcOld);
  ok('source details say who checked it and that no clinician reviewed it, and that the file was not kept', /Confirmed by you/.test(src.verification) && /Not reviewed by a clinician/.test(src.verification) && src.documentKept === false, src.verification);
  ok('every number on the screen traces to a saved result', [...two.changes.flatMap(c => [c.now, c.before]), ...two.noEarlier.map(c => c.now)].every(p => R.sourceOf(S, p.ref)?.printed));
  ok('the timeline of one test: both points, oldest first, each with its source', JSON.stringify(R.pointsOf(S, 'hba1c').map(p => [p.date, p.value])) === '[["2026-09-10",6.3],["2026-12-10",5.7]]' && R.pointsOf(S, 'hba1c').every(p => R.sourceOf(S, p.ref)));
  // --- step 3: correct December 5.7 → 5.8 (a synthetic correction) ---
  const old = S.longevity.bloods.find(e => B.isLive(e) && e.id === 'hba1c' && B.dayKey(e.at) === '2026-12-10');
  { const { superseded, supersededWhy, ...keep } = old; S.longevity.bloods = B.correctEntry(S.longevity.bloods, old, { ...keep, si: 5.8, value: 5.8 }, NOW + 60e3); }
  const three = R.sinceLast(S, { now: NOW + 60e3 }), h3 = three.changes.find(c => c.id === 'hba1c');
  ok('after the correction: 5.8 % now, down 0.5 percentage points; September unchanged', /5\.8 %/.test(h3.now.text) && /6\.3 %/.test(h3.before.text) && h3.before.date === '2026-09-10' && /Down 0\.5 percentage points/.test(h3.change), h3);
  const rep3 = R.reportModel(S, null, { now: NOW + 60e3 }), row3 = rep3.rows.find(r => r.id === 'hba1c');
  ok('after the correction: the report and a new PDF show 5.8, not 5.7', /5\.8/.test(row3.value) && row3.corrected === true && !rep3.rows.some(r => r.id === 'hba1c' && /5\.7/.test(r.value)) && (() => { const pdf = R.reportPDF(rep3); const t = Buffer.from(pdf.bytes).toString('latin1'); return /5\.8/.test(t) && !/HbA1c[^\n]{0,40}5\.7 %/.test(t); })(), row3);
  const src3 = R.sourceOf(S, h3.now.ref);
  ok('after the correction: the source keeps the printed line and the earlier value as history', /HbA1c 5\.7 6\.3 %/.test(src3.printed) && src3.corrections.length === 1 && /5\.7 %/.test(src3.corrections[0].text) && /correction/.test(src3.corrections[0].why) && src3.quality.some(q => /corrected by you/.test(q)), src3);
  ok('after the correction: the shared record has exactly two HbA1c values, 6.3 and 5.8', JSON.stringify(HR.historyOf(HR.bloodRecords(S), 'hba1c').points.map(p => [p.date, p.value])) === '[["2026-09-10",6.3],["2026-12-10",5.8]]');
  ok('after the correction: the old 5.7 drives nothing (not in the usable list)', !B.usableLog(S.longevity.bloods).some(e => e.id === 'hba1c' && e.value === 5.7));
  // --- step 4: delete the second draw ---
  S.bloodPlan = { changes: {}, cards: [{ id: 'c1', at: NOW, day: Date.parse('2026-12-10T12:00:00'), added: [] }, { id: 'c0', at: NOW - 9e7, day: Date.parse('2026-09-10T12:00:00'), added: [] }],
    history: [{ at: NOW, day: Date.parse('2026-12-10T12:00:00'), lines: [{ kind: 'removed', text: 'synthetic line from December' }] }, { at: NOW - 9e7, day: Date.parse('2026-09-10T12:00:00'), lines: [{ kind: 'doctor', text: 'synthetic line from September' }] }] };
  const stale = JSON.parse(JSON.stringify(S)); // a copy of the app that was left open before the deletion
  const key = R.collections(S.longevity.bloods)[0].key, del = R.deleteCollection(S, key, { now: NOW + 120e3 });
  ok('delete the December sample: 7 results removed', del.ok && del.removed === 7 && del.date === '2026-12-10', del);
  const four = R.sinceLast(S, { now: NOW + 120e3 });
  ok('after the deletion: September remains and the comparison is gone', four.date === '2026-09-10' && four.first === true && four.changes.length === 0 && JSON.stringify(live(S, 'hba1c')) === JSON.stringify([['2026-09-10', 6.3, '%']]), [four.date, four.changes.length]);
  ok('after the deletion: no December value, printed line or correction is left in the stored record', S.longevity.bloods.filter(e => e.erased).length === 8 && S.longevity.bloods.filter(e => e.erased).every(e => Object.keys(e).sort().join() === 'at,deletedAt,draw,drawDate,erased,id') && !S.longevity.bloods.some(e => !e.erased && B.dayKey(e.at) === '2026-12-10') && !/10 Dec 2026|Current Previous/.test(JSON.stringify(S.longevity)), [S.longevity.bloods.filter(e => e.erased).length, JSON.stringify(S.longevity).match(/.{30}(10 Dec 2026|Current Previous).{30}/)?.[0]]);
  ok('after the deletion: plan notes and cards that came from the December sample are gone; September\'s stay', S.bloodPlan.history.length === 1 && /September/.test(S.bloodPlan.history[0].lines[0].text) && S.bloodPlan.cards.length === 1 && S.bloodPlan.cards[0].id === 'c0', S.bloodPlan);
  ok('after the deletion: the report list has one sample and the shared record one HbA1c', R.collections(S.longevity.bloods).length === 1 && HR.bloodRecords(S).filter(r => r.id === 'hba1c').length === 1);
  ok('after the deletion: a number that was on screen no longer opens a source', R.sourceOf(S, h3.now.ref) === null);
  if (merge3) { // the stale copy changes something else and saves: the stored (deleted) state is merged with it
    const base = JSON.parse(JSON.stringify(stale)); stale.profile.name = 'Test Member Alpha'; stale.longevity.note = 'changed elsewhere';
    const merged = merge3(base, stale, JSON.parse(JSON.stringify(S)));
    ok('a stale copy of the app saving later does not bring the deleted sample back', JSON.stringify(B.usableLog(merged.longevity.bloods).filter(e => e.id === 'hba1c').map(e => [B.dayKey(e.at), e.value])) === '[["2026-09-10",6.3]]' && R.collections(merged.longevity.bloods).length === 1, B.usableLog(merged.longevity.bloods).map(e => [e.id, e.value]));
    // …even if that stale copy had corrected a December value itself before saving.
    const stale2 = JSON.parse(JSON.stringify(base)), e2 = stale2.longevity.bloods.find(e => B.isLive(e) && e.id === 'glucose' && B.dayKey(e.at) === '2026-12-10'); e2.value = 5.5; e2.si = 5.5;
    const merged2 = merge3(base, stale2, JSON.parse(JSON.stringify(S)));
    ok('…nor does a stale copy that had edited a result of the deleted sample', !B.usableLog(merged2.longevity.bloods).some(e => B.dayKey(e.at) === '2026-12-10') && R.collections(merged2.longevity.bloods).length === 1, B.usableLog(merged2.longevity.bloods).filter(e => B.dayKey(e.at) === '2026-12-10').map(e => [e.id, e.value]));
  } else console.log('note: js/store.js could not be loaded in Node, so the stale-copy merge is covered by the browser test only');
  // Importing the December file again after deleting it is her own new act: it comes back as a fresh sample.
  await add('visit-2026-12-10.pdf', NOW + 180e3);
  ok('re-adding the deleted report herself brings it back once', JSON.stringify(live(S, 'hba1c')) === JSON.stringify(WANT) && R.collections(S.longevity.bloods).length === 2, live(S, 'hba1c'));
}

/* ============================== 4A step 5: a second account on the same phone ============================== */
// The app's rule (js/owner.js): while one person's history is on the phone, another account is refused outright, so it
// never sees the first person's files, drafts, values or previews. Only "Delete all my data" frees the phone.
{
  const O = await import('../js/owner.js');
  const S = state(); S.ownerUid = 'uid-alpha'; importLines(S, DEC);
  const draft = I.draftFrom(SEP, { now: NOW }); I.keepDraft(S, draft);
  ok('blood results count as personal data that blocks another account', O.personalKeys(S).includes('longevity') && O.hasData(S));
  ok('a second account is refused while her results are on the phone', O.claim(S, 'uid-bravo') === 'other' && S.ownerUid === 'uid-alpha');
  for (const [label, lg] of [['only an unsaved draft', { importDraft: draft }], ['only lines kept as text', { otherRows: [{ line: 'Urine Ketones Negative', date: '2026-09-10' }] }], ['only the log of copies made', { shareLog: [{ at: NOW, date: '2026-12-10', recipient: 'Dr Test' }] }], ['only deletion markers', { bloods: [{ id: 'hba1c', at: NOW, deletedAt: NOW, erased: true }] }]]) {
    const T = { profile: {}, ownerUid: 'uid-alpha', longevity: lg };
    ok(`…also when the phone holds ${label}`, O.claim(T, 'uid-bravo') === 'other', O.personalKeys(T));
  }
  const wiped = { profile: {} };
  ok('after "Delete all my data" the next person can connect, to an empty record', O.claim(wiped, 'uid-bravo') === 'ok' && !wiped.longevity);
}

/* ---------- One result printed twice (QK's first run on his iPhone, 22 Dec 2026) ---------- */
{ // The same result in two units is ONE row. It used to be two HbA1c rows, both marked as conflicting.
  for (const [label, lines] of [['% first', ['Collected: 10 Dec 2026 07:45', 'HbA1c 5.7 % 4.0 - 5.6', 'HbA1c (IFCC) 39 mmol/mol 20 - 38']], ['mmol/mol first', ['Collected: 10 Dec 2026 07:45', 'HbA1c (IFCC) 39 mmol/mol 20 - 38', 'HbA1c 5.7 % 4.0 - 5.6']],
    ['other analyte: glucose in mmol/L and mg/dL', ['Collected: 03 Mar 2026', 'Fasting Glucose 5.4 mmol/L 3.9 - 5.5', 'Fasting Glucose 97 mg/dL 70 - 99']]]) {
    const d = I.draftFrom(lines, { now: NOW, source: 'pdf', pages: 1 }), rows = d.collections.flatMap(c => c.rows);
    ok(`two units, ${label}: one row, not marked as a conflict or a pick`, rows.length === 1 && !rows[0].uncertain.some(u => u === 'conflict' || u === 'pick-value') && !rows[0].twice, rows.map(r => [r.value, r.unit, r.uncertain]));
    ok(`two units, ${label}: the other printing is kept beside it`, rows[0]?.also?.length === 1 && rows[0].also[0].unit !== rows[0].unit, rows[0]?.also);
  }
  const d = I.draftFrom(['Collected: 10 Dec 2026 07:45', 'HbA1c (IFCC) 39 mmol/mol 20 - 38', 'HbA1c 5.7 % 4.0 - 5.6'], { now: NOW, source: 'pdf', pages: 1 }), r = d.collections[0].rows[0];
  ok('two units: the row kept is the one in the app\'s main unit (%), with its own printed line and range', r.value === '5.7' && r.unit === '%' && r.line === 'HbA1c 5.7 % 4.0 - 5.6' && r.labHigh === '5.6', r);
  const S = state(); tick(d); const plan = I.applySave(S, d, { now: NOW });
  ok('two units: saved as exactly one HbA1c, and the source records the other printing', plan.ok && JSON.stringify(live(S, 'hba1c')) === JSON.stringify([['2026-12-10', 5.7, '%']]) && S.longevity.bloods[0].src.alsoPrinted?.[0]?.unit === 'mmol/mol' && !B.conflictsIn(S.longevity.bloods).length, S.longevity.bloods.map(e => e.src));
  // Two units that do NOT agree are not merged: 5.7 % is 39 mmol/mol, not 48.
  const bad = I.draftFrom(['Collected: 10 Dec 2026', 'HbA1c 5.7 % 4.0 - 5.6', 'HbA1c (IFCC) 48 mmol/mol 20 - 38'], { now: NOW, source: 'pdf', pages: 1 }).collections[0].rows;
  ok('two units that disagree are not merged: one row asking which is right', bad.length === 1 && bad[0].twice === true && bad[0].value === '' && bad[0].choices.length === 2, bad);
}
{ // Printed twice with different values: one row, no value, she taps the right one. Nothing is chosen for her.
  const lines = ['Collected: 10 Dec 2026 07:45', 'HbA1c 5.7 % 4.0 - 5.6', 'Ferritin 31 ng/mL 30 - 400', 'HbA1c 6.1 % 4.0 - 6.0'];
  const d = I.draftFrom(lines, { now: NOW, source: 'pdf', pages: 1 }), rows = d.collections[0].rows, t = rows.find(x => x.id === 'hba1c');
  ok('printed twice: one HbA1c row with no value and both printed values to choose from', rows.filter(x => x.id === 'hba1c').length === 1 && t.twice && t.value === '' && JSON.stringify(t.choices.map(c => [c.raw, c.unit, c.line])) === JSON.stringify([['5.7', '%', 'HbA1c 5.7 % 4.0 - 5.6'], ['6.1', '%', 'HbA1c 6.1 % 4.0 - 6.0']]), t);
  ok('printed twice: the words say what to do', /prints this test twice/.test(I.UNCERTAIN_WORDS['printed-twice']) && /Tap the one/.test(I.UNCERTAIN_WORDS['printed-twice']));
  const S = state(); tick(d);
  { const T = state(), copy = JSON.parse(JSON.stringify(d)); I.applySave(T, copy, { now: NOW });
    ok('printed twice: before she chooses, no HbA1c is saved (neither value is picked for her)', !T.longevity.bloods.some(e => e.id === 'hba1c'), T.longevity.bloods.map(e => [e.id, e.value]));
    const only = I.draftFrom(lines.filter(l => /HbA1c|Collected/.test(l)), { now: NOW, source: 'pdf', pages: 1 }); only.collections[0].rows[0].ok = true;
    ok('printed twice: ticking it without choosing still saves nothing', I.applySave(state(), only, { now: NOW }).ok === false); }
  ok('printed twice: one tap takes that value with its own line and range', I.pickValue(d, t.rid, 1) === true && t.value === '6.1' && t.line === 'HbA1c 6.1 % 4.0 - 6.0' && t.labHigh === '6' && !t.uncertain.includes('pick-value'), t);
  t.ok = true; const plan = I.applySave(S, d, { now: NOW });
  ok('printed twice: saved as one HbA1c 6.1 %, marked as her choice, no conflict left behind', plan.ok && JSON.stringify(live(S, 'hba1c')) === JSON.stringify([['2026-12-10', 6.1, '%']]) && S.longevity.bloods.find(e => e.id === 'hba1c').src.pickedBy === 'member' && !B.conflictsIn(S.longevity.bloods).length, S.longevity.bloods.map(e => [e.id, e.value, e.src]));
  // Holdout: another test, same day, different numbers and a qualifier.
  const h = I.draftFrom(['Sample collected on: 04/02/2026', 'Potassium 4.4 mmol/L 3.5 - 5.1', 'Potassium 5.9 mmol/L 3.5 - 5.1'], { now: NOW, source: 'pdf', pages: 1 }).collections[0].rows;
  ok('printed twice, holdout (potassium): one row, two choices, smallest first whatever the print order', h.length === 1 && h[0].twice && JSON.stringify(h[0].choices.map(c => c.raw)) === '["4.4","5.9"]', h);
}
{ // An average worked out from HbA1c is not a glucose measurement.
  for (const line of ['Mean Blood Glucose 6.5 mmol/L', 'Estimated Average Glucose 117 mg/dL', 'eAG 117 mg/dL', 'Estimated Glucose 6.5 mmol/L']) {
    const d = I.draftFrom(['Collected: 10 Dec 2026', 'HbA1c 5.7 % 4.0 - 5.6', line], { now: NOW, source: 'pdf', pages: 1 });
    ok(`"${line}" is not read as a glucose result`, !d.collections.flatMap(c => c.rows).some(r => /glucose/.test(r.id)), d.collections.flatMap(c => c.rows).map(r => r.id));
  }
  const d = I.draftFrom(['Collected: 10 Dec 2026', 'Glucose (Random) 6.5 mmol/L 3.9 - 7.8'], { now: NOW, source: 'pdf', pages: 1 });
  ok('a real random glucose is still read', d.collections[0].rows[0]?.id === 'rglucose' && d.collections[0].rows[0].value === '6.5');
}

console.log(`onephone-appendix: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
