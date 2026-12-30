// Month calendar (js/cycle/calendar.js). Synthetic dates only. 22 Dec 2026.
import assert from 'node:assert/strict';
import * as M from '../js/cycle/model.js';
import { estimateNext } from '../js/cycle/predict.js';
import { aheadWindows } from '../js/cycle/ahead.js';
import { monthGrid, dayDetail, shiftMonth, monthOf, monthLabel, monthBounds, isMonth, LEGEND, BLANK_NOTE, WINDOW_NOTE, WEEKDAYS } from '../js/cycle/calendar.js';
import { addDays } from '../js/cycle/dates.js';
let n = 0; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; }; const ok = (v, m) => { assert.ok(v, m); n++; };

const s = M.blankState('t'); M.giveConsent(s, '2026-01-01T00:00:00.000Z'); M.setCategory(s, 'pain', true);
const T = '2026-12-22';
for (const st of ['2026-08-30', '2026-09-27', '2026-10-25', '2026-11-22', '2026-12-20']) M.logPeriodStart(s, st, { today: T });
M.logPeriodEnd(s, s.periods.find(p => p.start === '2026-11-22').id, '2026-11-26', { today: T });
M.logDay(s, '2026-12-05', { bleeding: 'spotting' }, { today: T });
M.logDay(s, '2026-12-08', { bleeding: 'none' }, { today: T });
M.logDay(s, '2026-12-20', { flow: 'heavy', flowImpact: 'yes', pain: 'severe', painImpact: 'yes' }, { today: T });
M.logDay(s, '2026-12-10', { pain: 'mild', unwell: true }, { today: T });
const est = estimateNext(s, T), ahead = aheadWindows(est);
eq([est.status, est.rangeStart, est.rangeEnd], ['estimate', '2027-01-15', '2027-01-19'], 'the estimate the calendar draws');

// Month arithmetic.
eq(shiftMonth('2026-12', 1), '2027-01'); eq(shiftMonth('2026-01', -1), '2025-12'); eq(shiftMonth('2026-12', -12), '2025-12'); eq(monthOf(T), '2026-12'); eq(monthLabel('2027-01'), 'January 2027');
ok(isMonth('2026-02') && !isMonth('2026-13') && !isMonth('2026-2') && !isMonth(null));
eq(monthBounds(s, T), { min: '2026-08', max: '2027-03' }, 'back to her first record, three months ahead');
eq(monthBounds(M.blankState('x'), T).min, '2026-12', 'nothing logged: this month');
eq(WEEKDAYS[0], 'Mon');

// December 2026 (1 Dec is a Tuesday): what she logged.
const dec = monthGrid(s, '2026-12', T, { est, ahead }), cell = d => dec.weeks.flat().find(c => c.date === d);
eq(dec.label, 'December 2026'); ok(dec.weeks.every(w => w.length === 7) && dec.weeks.length === 5, 'whole Monday-first weeks');
eq(dec.weeks[0][0].date, '2026-11-30'); eq(dec.weeks[0][0].inMonth, false); eq(dec.weeks.at(-1).at(-1).date, '2027-01-03');
eq([cell('2026-12-20').bleed, cell('2026-12-20').start, cell('2026-12-20').flow, cell('2026-12-20').logged], ['period', true, 'heavy', 3], 'the first day of a period, its flow and her other entries');
eq(cell('2026-12-21').bleed, null, 'later days of a period with no logged end stay blank: nothing is assumed');
eq(cell('2026-12-05').bleed, 'spotting'); eq(cell('2026-12-05').start, false, 'spotting never starts a cycle');
eq(cell('2026-12-08').bleed, 'none'); eq(cell('2026-12-09').bleed, null, 'a day without an entry is unknown');
eq(cell('2026-12-10').logged, 1, 'unwell is a note, not a symptom entry');
ok(cell(T).today && !cell(T).future && cell('2026-12-23').future);
ok(dec.weeks.flat().every(c => c.window === null) && !dec.hasWindow, 'no window in a month the estimate does not reach');
ok(/first day of a period/.test(cell('2026-12-20').label) && /today/.test(cell(T).label), 'each day has a spoken label');
// November: a period with a logged end covers its days.
const nov = monthGrid(s, '2026-11', T, { est, ahead }).weeks.flat();
eq(nov.filter(c => c.bleed === 'period').map(c => c.date), ['2026-11-22', '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26']);
// January 2027: the estimate as a window, never one day.
const jan = monthGrid(s, '2027-01', T, { est, ahead }), next = jan.weeks.flat().filter(c => c.window === 'next').map(c => c.date);
eq([next[0], next.at(-1), next.length], ['2027-01-15', '2027-01-19', 5], 'the whole range is shaded');
ok(next.length > 1 && jan.hasWindow, 'a window of several days');
ok(jan.weeks.flat().every(c => c.bleed === null && !c.start && !c.flow && !c.logged), 'nothing is drawn as logged on days still to come');
const feb = monthGrid(s, '2027-02', T, { est, ahead });
ok(feb.hasAhead && feb.weeks.flat().some(c => c.window === 'ahead') && !feb.hasWindow, 'plan-ahead windows only when they are passed in');
ok(!monthGrid(s, '2027-02', T, { est }).hasAhead && !monthGrid(s, '2027-01', T, {}).hasWindow, 'no estimate passed in: no shading at all');
// Inside the range: days already passed are ruled out; overdue: nothing shaded.
{ const t2 = '2027-01-16', g = monthGrid(s, '2027-01', t2, { est: estimateNext(s, t2) }).weeks.flat().filter(c => c.window === 'next').map(c => c.date); eq([g[0], g.at(-1)], ['2027-01-16', '2027-01-19'], 'from today to the end of her range'); }
{ const t3 = '2027-01-25', e3 = estimateNext(s, t3); ok(e3.overdue && !monthGrid(s, '2027-01', t3, { est: e3 }).hasWindow, 'later than her range: no window is drawn'); }
{ const p = structuredClone(s); M.setSituation(p, 'pregnant', true); ok(!monthGrid(p, '2027-01', T, { est: estimateNext(p, T) }).hasWindow, 'paused in pregnancy: no window'); }
assert.throws(() => monthGrid(s, '2026-13', T)); n++;
{ const before = JSON.stringify(s); monthGrid(s, '2026-12', T, { est, ahead }); dayDetail(s, T, T, { est }); eq(JSON.stringify(s), before, 'her data is never changed'); }

// One day in words.
let d = dayDetail(s, '2026-12-20', T, { est });
eq(d.title, '20 Dec'); ok(d.canLog && !d.future);
eq(d.lines, ['First day of a period.', 'Flow: heavy.', '"Does your bleeding get in the way of your day?" Yes.', 'Pain: severe.', '"Did pain stop you doing your usual things?" Yes.']);
eq(dayDetail(s, '2026-12-09', T).lines, ['Nothing logged for this day. Blank means unknown, not "no bleeding".']);
eq(dayDetail(s, '2026-12-10', T).lines, ['Pain: mild.', 'Marked: unwell.']);
eq(dayDetail(s, '2026-11-24', T).lines[0], 'Period day.'); eq(dayDetail(s, '2026-12-08', T).lines[0], 'You logged no bleeding.');
{ const off = structuredClone(s); M.setCategory(off, 'pain', false); ok(!dayDetail(off, '2026-12-20', T).lines.some(l => /pain/i.test(l)), 'a category she switched off is not shown'); eq(monthGrid(off, '2026-12', T).weeks.flat().find(c => c.date === '2026-12-20').logged, 1); }
d = dayDetail(s, '2027-01-17', T, { est, ahead });
// 23 Dec 2026: deliberate wording change. "it can be early or late" became "it can come earlier or later" (no "late" about a period).
ok(d.future && !d.canLog && /estimated window/.test(d.lines[0]) && /15 Jan to 19 Jan/.test(d.lines[0]) && /earlier or later/.test(d.lines[0]), d.lines[0]);
eq(dayDetail(s, '2027-01-02', T, { est, ahead }).lines, ['Nothing is estimated for this day.']);
ok(/rough window further ahead/.test(dayDetail(s, ahead[0].typical, T, { est, ahead }).lines[0]));
ok(!dayDetail(s, '2026-12-20', T, { lh: true }).lines.some(l => /ovulation/i.test(l)), 'no test line when none was recorded');

// Wording: periods only, unless fertile days are passed in (29 Dec 2026, QK; tests/cycle-fertile.test.mjs covers those).
const { likely, possible, ...periodLegend } = LEGEND; eq([likely, possible], ['Fertile, most likely', 'Fertile, possible']);
const words = [Object.values(periodLegend).join(' '), BLANK_NOTE, WINDOW_NOTE, ...['2026-12', '2027-01', '2027-02'].flatMap(m => monthGrid(s, m, T, { est, ahead }).weeks.flat().map(c => c.label)), ...[T, '2026-12-20', '2027-01-15', ahead[0].typical].flatMap(x => dayDetail(s, x, T, { est, ahead }).lines)].join(' ');
ok(!/fertil|ovulat|safe day|conceiv|luteal|follicular|accurate|validated|diagnos|treat|cure|unlock|elevate|revolutionis|game-changer|will start/i.test(words), 'no fertility, phase or banned wording');
ok(/not for contraception/i.test(WINDOW_NOTE) && /estimate, not a date/i.test(WINDOW_NOTE));
// 29 Dec 2026: the key names only what is marked in the month shown.
{ const kinds = [...new Set(monthGrid(s, '2026-12', T, { est, ahead }).weeks.flat().flatMap(c => [c.bleed === 'none' ? null : c.bleed, c.logged ? 'logged' : null, c.window === 'next' ? 'window' : c.window, c.fertile]).filter(Boolean))].sort();
  eq([...monthGrid(s, '2026-12', T, { est, ahead }).seen].sort(), kinds); eq([...monthGrid({ ...s, periods: [], days: {} }, '2026-12', T, {}).seen], []); }
console.log(`cycle-calendar: all pass (${n})`);
