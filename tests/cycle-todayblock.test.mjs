// The Cycle screen's Today block (js/cycle/todayblock.js): one line, one button, one short caveat.
import assert from 'node:assert/strict';
import { todayBlock, homeButton, CAVEAT, openNow } from '../js/cycle/todayblock.js';
import { human } from '../js/cycle/dates.js';
let n = 0; const eq = (a, b, m) => { assert.equal(a, b, m); n++; }; const ok = (v, m) => { assert.ok(v, m); n++; };
const est = { status: 'estimate', cycleDay: 14, rangeStart: '2026-12-24', rangeEnd: '2026-12-28', singleDate: false, overdue: false, live: null };

// Ordinary day with an estimate.
let b = todayBlock({ est, human });
eq(b.line, 'Day 14. Next period expected 24 Dec to 28 Dec.', 'says the day and the range');
eq(b.button.label, 'My period started today'); eq(b.button.act, 'logStartToday', 'the button saves today only');
{ const st = { act: 'logStartToday' }, end = { act: 'logEndToday' }; // Home, 31 Dec 2026: no start button in the days just after a start; the end button is never taken away
  eq(homeButton(st, 5), null); eq(homeButton(st, 14), null); eq(homeButton(st, 15), st); eq(homeButton(st, undefined), st, 'no history: offered'); eq(homeButton(end, 5), end); eq(homeButton(null, 5), null); }
ok(b.otherDay && b.otherLabel === 'It started on another day', 'a wrong day is easy to fix');
eq(b.caveat, CAVEAT, 'the estimate is always called an estimate');
eq(todayBlock({ est: { ...est, singleDate: true, rangeEnd: '2026-12-24' }, human }).line, 'Day 14. Next period expected 24 Dec.', 'a one-day range reads as one date');
eq(todayBlock({ est: { ...est, live: { text: 'Updated today: X.' } }, human }).sub, 'Updated today: X.', 'the live line shows under it');

// Later than the range: no alarm, no cause.
b = todayBlock({ est: { ...est, overdue: true, cycleDay: 33 }, human });
eq(b.line, 'Day 33. Later than your recent cycles.'); eq(b.sub, 'The range was 24 Dec to 28 Dec. Cycles do vary.'); ok(b.button, 'she can still log a start');

// No estimate.
eq(todayBlock({ est: { status: 'none', cycleDay: null }, human }).line, 'No estimate yet. Two logged starts are enough to begin.', 'first days: says what is needed');
eq(todayBlock({ est: { status: 'none', cycleDay: 5 }, human }).line, 'Day 5. No estimate yet. Two logged starts are enough to begin.');
eq(todayBlock({ est: { status: 'stale', cycleDay: 90 }, human }).line, 'Day 90. Your last logged start is a while ago, so there is no estimate.');
eq(todayBlock({ est: { status: 'too_variable', cycleDay: 9 }, human }).line, 'Day 9. Your recent cycles vary a lot, so a range would not be useful yet.');
eq(todayBlock({ est: { status: 'none' }, human }).caveat, '', 'no caveat when there is no estimate to qualify');

// Paused (for example on hormonal contraception): no range is shown, logging still works.
b = todayBlock({ est, human, paused: true, pausedLine: 'Paused while you use the pill.' });
eq(b.line, 'Estimates are paused.'); eq(b.sub, 'Paused while you use the pill.'); ok(b.button && !/expected/.test(b.line), 'no range while paused');
eq(todayBlock({ est: { status: 'paused', cycleDay: null }, human }).line, 'Estimates are paused.');

// Pregnancy mode: the block steps back completely.
eq(todayBlock({ est, human, pregnancy: true }), null, 'pregnancy cards lead that screen');

// A question is already open: no second way to answer it.
b = todayBlock({ est, human, asking: true });
eq(b.button, null, 'the open question is the one place to answer'); eq(b.otherDay, false); ok(/Next period expected/.test(b.line), 'the line still shows');

// A period is open: the button is the end, and nothing closes it for her.
b = todayBlock({ est: { ...est, cycleDay: 3 }, human, openPeriod: { start: '2026-12-10', day: 3 } });
eq(b.line, 'Day 3 of your period.'); eq(b.button.act, 'logEndToday'); eq(b.button.label, 'My period ended today'); eq(b.otherLabel, 'It ended on another day');
ok(/won't close it for you/.test(b.sub), 'says nothing is assumed');
b = todayBlock({ est: { ...est, cycleDay: 1 }, human, openPeriod: { start: '2026-12-12', day: 1 }, startedToday: true });
eq(b.line, 'Day 1. Period start saved for today.'); eq(b.button, null, 'no end button on the day it started');

// A period left without an end date (user test, 30 Dec 2026: "Day 27 of your period").
const dd = (x, y) => Math.round((Date.parse(y) - Date.parse(x)) / 864e5), T = '2026-12-30', left = d => ({ periods: [{ start: d }], days: {} });
eq(openNow(left('2026-12-04'), T, dd), null, 'day 27 with nothing logged is a cycle day, not a period day');
ok(openNow(left('2026-12-28'), T, dd) && openNow(left('2026-12-21'), T, dd), 'up to day 10 it is still her period');
ok(openNow({ periods: [{ start: '2026-12-15' }], days: { '2026-12-29': { flow: 'light' } } }, T, dd), 'day 16 and still bleeding: still her period, never hidden');
ok(openNow({ periods: [{ start: '2026-12-15' }], days: { '2026-12-30': { bleeding: 'period' } } }, T, dd), 'a long bleed ticked in the calendar is never hidden');
eq(openNow({ periods: [{ start: '2026-12-15' }], days: { '2026-12-30': { bleeding: 'spotting' } } }, T, dd), null, 'spotting alone does not keep it open');
eq(openNow({ periods: [{ start: '2026-12-15' }], days: { '2026-12-20': { flow: 'light' } } }, T, dd), null, 'bleeding last logged ten days ago does not keep it open');

eq(openNow({ periods: [{ start: '2026-12-04' }, { start: '2027-01-01', end: '2027-01-05' }], days: { '2027-01-05': { flow: 'light' } } }, '2027-01-05', dd), null, 'an older unclosed period never comes back once a newer one has ended');
eq(openNow({ periods: [{ start: '2027-01-01' }, { start: '2026-12-04' }], days: {} }, '2027-01-03', dd)?.start, '2027-01-01', 'the latest start counts, in any order');

// Wording across every state: periods only, never fertility, causes, promises or clinical claims.
const states = [{ est }, { est: { ...est, overdue: true } }, { est: { status: 'none' } }, { est: { status: 'stale', cycleDay: 80 } }, { est: { status: 'too_variable' } }, { est, paused: true },
  { est, asking: true }, { est, openPeriod: { start: '2026-12-10', day: 3 } }, { est, openPeriod: { start: '2026-12-12', day: 1 }, startedToday: true }];
for (const c of states) {
  const x = todayBlock({ ...c, human }), text = [x.line, x.sub, x.caveat, x.button?.label, x.otherLabel].filter(Boolean).join(' ');
  ok(!/fertil|ovulat|safe day|conceiv|contracept|pregnan|accurate|validated|diagnos|treat|cure|will start|because|caused|should|must|late period|missed/i.test(text), `wording: "${text}"`);
  ok(x.line.split(/\s+/).length <= 16, `one short line: "${x.line}"`);
}
console.log(`cycle-todayblock: all pass (${n})`);
