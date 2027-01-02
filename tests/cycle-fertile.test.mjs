// Estimated fertile days and "About the menstrual cycle" (js/cycle/fertile.js, learn.js; 29 Dec 2026). Made-up dates only.
import assert from 'node:assert/strict';
import * as M from '../js/cycle/model.js';
import * as CS from '../js/cycle/status.js';
import { fertileDays, fertileOn, fertileRanges, partToday, cycleParts, changedOn, FERTILE, FERTILE_NOTE } from '../js/cycle/fertile.js';
import { learnTopics, LEARN_SOURCES } from '../js/cycle/learn.js';
import { calendarHTML, cyclesHTML, fertileLineHTML, learnHTML, phasesHTML } from '../js/cycle/overview-ui.js';
import { monthGrid, dayDetail } from '../js/cycle/calendar.js';
import { cycleRows } from '../js/cycle/glance.js';
import { clinicianSummary, reportPage } from '../js/cycle/summary.js';
import { addDays, diffDays } from '../js/cycle/dates.js';
let n = 0; const ok = (v, m) => { assert.ok(v, m); n++; }, eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };
const T = '2026-12-29', ago = k => addDays(T, -k);
const woman = (starts, setup = { contraception: 'no', affects: ['none'] }, at = ago(400)) => { const s = M.blankState('t'); M.giveConsent(s, `${ago(400)}T00:00:00.000Z`); if (setup) CS.applySetup(s, setup, M.setSituation, { at: `${at}T09:00:00.000Z` }); for (const d of [...starts].sort()) M.logPeriodStart(s, d, { today: T }); return s; };
const run = (s, o = {}) => fertileDays(s, T, o.cst || CS.statusFor(s, T), { adult: true, ...o });
const REG = [ago(89), ago(61), ago(33), ago(5)];

// The days themselves: a 28-day cycle puts ovulation on cycle day 15 and the six days on days 10 to 15.
const s = woman(REG), f = run(s);
eq(f.status, 'shown'); eq([diffDays(ago(5), f.current.likely.from) + 1, diffDays(ago(5), f.current.likely.to) + 1], [10, 15]);
eq(diffDays(f.current.likely.from, f.current.likely.to), 5, 'six days'); ok(f.current.possible.from < f.current.likely.from && f.current.possible.to > f.current.likely.to, 'and wider days round them');
eq(f.past.length, 3); eq(diffDays(f.past[0].likely.to, ago(61)), FERTILE.LUTEAL + 1, 'a finished cycle counts back from the real next period');
{ const w = run(woman([ago(95), ago(62), ago(36), ago(5)])); ok(diffDays(w.current.possible.from, w.current.possible.to) >= diffDays(f.current.possible.from, f.current.possible.to), 'cycles that vary more give wider days'); }

// Who never sees them.
for (const c of ['pill', 'implant', 'hormonalIud', 'other']) eq(fertileRanges(run(woman(REG, { contraception: c, affects: ['none'] }))).length, 0, c);
for (const a of ['pregnant', 'breastfeeding', 'recentBaby', 'perimenopause', 'pmos']) eq(fertileRanges(run(woman(REG, { contraception: 'no', affects: [a] }))).length, 0, a);
eq(run(woman(REG, { contraception: 'copperIud', affects: ['none'] })).status, 'shown', 'a copper coil has no hormones');
eq(run(woman(REG, null)).status, 'ask', 'contraception not answered: asked, not guessed');
eq(run(s, { adult: false }).status, 'off'); eq(run(s, { hide: true }).status, 'off'); eq(fertileDays(s, T, CS.statusFor(s, T)).status, 'off', 'age unknown: off');
eq(run(s, { cst: CS.withoutTopics(CS.statusFor(s, T)) }).status, 'off', '"Hide sex and pregnancy topics" hides them');
eq(run(woman([ago(120), ago(80), ago(56), ago(10)])).status !== 'shown', true, 'very different lengths: nothing now');
eq(run(woman([ago(5)])).status, 'few'); eq(run(woman([ago(33), ago(5)])).status, 'few', 'one finished cycle is not enough');
{ const l = run(woman([ago(124), ago(96), ago(68), ago(40)])); eq([l.status, fertileRanges(l).length], ['late', 0], 'late: nothing drawn, and it says why'); ok(/late or not logged/.test(calendarHTML(s, T, { ym: '2026-12', fertile: l }))); }
// The independent check of 29 Dec 2026.
eq(run(s, { elsewhere: true }).status, 'off', 'pregnancy, menopause or PMOS told to another screen');
for (const regularity of ['irregular', 'none']) eq(fertileRanges(run(woman(REG, { contraception: 'no', affects: ['thyroid'], regularity }))).length, 0, `thyroid and ${regularity}`);
{ const x = woman(REG); M.setSituation(x, 'other', true); eq(fertileRanges(run(x)).length, 0, 'another condition or medicine'); }
{ const x = woman(REG, { contraception: 'other', affects: ['none'] }); CS.applySetup(x, { contraception: 'no', affects: ['none'] }, M.setSituation, { at: `${ago(1)}T09:00:00.000Z` }); eq(changedOn(x), ago(1)); eq(run(x).status, 'few', '"Other" may have held hormones');
  CS.applySetup(x, { contraception: 'no', affects: ['thyroid'] }, M.setSituation, { at: `${ago(0)}T09:00:00.000Z` }); eq(changedOn(x), ago(1), 'a later answer keeps the day'); }
{ const x = woman(REG); M.setScopeConsent(x, 'lhTests', true); M.logDay(x, ago(1), { lh: 'positive' }, { today: T }); eq([run(x).status, run(x).current], ['test', null], 'her own test disagrees with the dates'); }
{ const x = run(woman([ago(65), ago(44), ago(23), ago(2)])); ok(x.current.possible.from >= x.current.start && x.past.every(p => p.possible.from >= p.start), 'never before the cycle starts'); }
ok(monthGrid(s, '2026-11', T, { fertile: fertileRanges(f) }).weeks.flat().every(c => c.inMonth || !c.fertile), 'no marks on days of another month');

// Just off the pill: pill bleeds are not her cycles.
{ const x = woman(REG, { contraception: 'pill', affects: ['none'] }); CS.applySetup(x, { contraception: 'no', affects: ['none'] }, M.setSituation, { at: `${ago(20)}T09:00:00.000Z` }); eq(changedOn(x), ago(20)); eq(run(x).status, 'few'); eq(run(x).past.length, 0); }
{ const x = woman(REG, { contraception: 'pill', affects: ['none'] }); CS.applySetup(x, { contraception: 'no', affects: ['none'] }, M.setSituation, { at: `${ago(70)}T09:00:00.000Z` }); eq(run(x).status, 'shown'); eq(run(x).past.length, 2, 'two cycles since: shown again, from those two'); }
{ const x = woman(REG); const at = `${ago(3)}T09:00:00.000Z`; M.setSituation(x, 'pregnant', true, { at }); M.setSituation(x, 'pregnant', false, { at }); eq(run(x).status, 'shown', 'a slip undone the same day changes nothing'); }

// Every length and any day: inside the cycle, in order, never on a logged period day.
for (let len = 21; len <= 45; len++) for (const day of [0, 7, 14, len - 3]) {
  const x = woman([0, 1, 2, 3].map(k => ago(day + k * len))), r = run(x); if (!r.current) continue; const c = r.current;
  ok(c.possible.from <= c.likely.from && c.likely.from < c.likely.to && c.likely.to <= c.possible.to && c.likely.from > c.start && c.likely.to < addDays(c.start, len), `length ${len}, day ${day}`);
  const p = cycleParts(r, 5); eq(p.period + p.before + p.fertile + p.after, len);
  ok(monthGrid(x, T.slice(0, 7), T, { fertile: fertileRanges(r) }).weeks.flat().every(q => !(q.bleed === 'period' && q.fertile)));
}

// What the page says.
const cal = calendarHTML(s, T, { ym: '2027-01', fertile: f }), line = fertileLineHTML(f, T);
ok(cal.includes(FERTILE_NOTE) && /Not contraception/.test(FERTILE_NOTE) && /Any day can be fertile/.test(FERTILE_NOTE), 'the warning sits with the days');
ok(/most likely fertile, estimated/.test(cal) && /possibly fertile, estimated/.test(cal)); ok(/Most fertile 2 Jan to 7 Jan, estimated\. Any day can be fertile\. Not contraception\./.test(line), line);
ok(/Possibly fertile until/.test(fertileLineHTML(f, addDays(f.current.likely.to, 1)))); eq(fertileLineHTML(f, addDays(f.current.possible.to, 1)), '', 'after them the front says nothing'); ok(/Most fertile now/.test(fertileLineHTML(f, f.current.likely.from)));
ok(/estimated/.test(dayDetail(s, f.current.likely.from, T, { fertile: fertileRanges(f) }).lines.join(' ')));
ok(cyclesHTML(s, T, f).includes(FERTILE_NOTE) && !/fertile/i.test(cyclesHTML(s, T))); ok(cycleRows(s, T, { fertile: fertileRanges(f) }).some(r => r.cells.includes('fertile')));
ok(/data-act="fertileAsk"/.test(calendarHTML(s, T, { ym: '2026-12', fertile: { status: 'ask', current: null, past: [] } })));
ok(!/fertile/i.test(calendarHTML(s, T, { ym: '2026-12', fertile: { status: 'off', current: null, past: [] } })), 'off: not a word');
ok(!/fertile/i.test(reportPage(clinicianSummary(s, { today: T, months: 6 })).lines.map(l => JSON.stringify(l)).join(' ')), 'never in the doctor report');
eq(partToday(f, ago(4)), 'before'); eq(partToday(f, f.current.possible.from), 'possible'); eq(partToday(f, f.current.likely.to), 'fertile'); eq(partToday(f, addDays(f.current.likely.to, 1)), 'possible', 'never "after" on a possible day'); eq(partToday(f, addDays(f.current.possible.to, 1)), 'after'); eq(partToday(f, T, true), 'period'); eq(fertileOn(ago(5), fertileRanges(f)), null);

// The information.
const all = learnTopics({ adult: true, fertile: true, own: { typical: 28, min: 27, max: 30, period: 5 } }), text = x => JSON.stringify(x);
eq(all.map(t => t.id), ['parts', 'usual', 'fertile', 'feel', 'train', 'doctor']); ok(/about 28 days, from 27 to 30/.test(text(all)));
ok(all.every(t => t.sources.length && t.sources.every(k => LEARN_SOURCES[k])), 'every topic has a source kept in the code');
ok(all.find(t => t.id === 'doctor').open === true, 'when to see a doctor is never folded');
{ const h = learnTopics({ adult: true, fertile: true, hideTopics: true }); ok(!h.some(t => t.id === 'fertile') && !/sex drive|pregnan|fertile/i.test(text(h))); ok(/after sex/.test(text(h.find(t => t.id === 'doctor'))), 'a warning sign stays'); }
{ const y = learnTopics({}); ok(!/fertile|sex/i.test(text(y)) && /21 to 45/.test(text(y)) && !/24 to 38/.test(text(y)), 'under 18 or age unknown'); }
for (const o of [{ hormonal: true }, { midlife: true }]) { const x = learnTopics({ adult: true, ...o }), d = text(x.find(t => t.id === 'doctor')); ok(!/No period for 3 months|shorter than/.test(d) && /Bleeding between periods/.test(d), 'no wrong alarm; the bleeding signs stay'); ok(!x.some(t => t.id === 'fertile')); }
ok(/Hormonal contraception changes this/.test(text(learnTopics({ adult: true, hormonal: true }))));
ok(!/unlock|elevate|revolution|game.changer|safe day|guarantee|cure/i.test(text(all)));
// The four phases in one strip, near the top of the page (QK, 1 Jan 2027). It moved out of "About the menstrual cycle": drawn once.
{ const h = phasesHTML(f, { period: 5, today: T }); ok(/id="cyParts"/.test(h) && /Estimate/.test(h) && /(\(today\)|Today: possibly fertile)/.test(h) && h.includes(FERTILE_NOTE) && !/https?:|hormone|oestrogen|progesterone/i.test(h), 'four phases, today marked, called an estimate, no hormone drawn as hers'); }
ok(!/cyParts/.test(learnHTML({ adult: true, own: { period: 5 } })), 'not drawn a second time');
eq(phasesHTML(null, { today: T }), '', 'nothing estimated: no strip');
{ // Every day of a cycle: exactly one thing said about today, and a possible day never reads as before or after ovulation.
  for (let d = 0; d < 28; d++) { const day = addDays(f.current.start, d), h = phasesHTML(f, { period: 5, today: day, bleeding: d < 5 }), at = h.match(/<b>([^<]*) \(today\)/)?.[1], maybe = /Today: possibly fertile/.test(h);
    ok(!!at !== maybe, `day ${d + 1}`); if (fertileOn(day, [f.current]) === 'possible' && d >= 5) ok(maybe, `day ${d + 1} is only possible`); } }
// Hidden wherever the estimate is: contraception with hormones, pregnancy, after a birth, perimenopause, PMOS, irregular, few cycles, late, hidden estimates, hidden topics.
for (const c of ['pill', 'implant', 'hormonalIud', 'other']) eq(phasesHTML(run(woman(REG, { contraception: c, affects: ['none'] })), { period: 5, today: T }), '', c);
for (const a of ['pregnant', 'breastfeeding', 'recentBaby', 'perimenopause', 'pmos']) eq(phasesHTML(run(woman(REG, { contraception: 'no', affects: [a] })), { period: 5, today: T }), '', a);
for (const x of [run(woman([ago(120), ago(80), ago(56), ago(10)])), run(woman([ago(33), ago(5)])), run(woman([ago(124), ago(96), ago(68), ago(40)])), run(s, { hide: true }), run(s, { adult: false }), run(s, { elsewhere: true }), run(s, { cst: CS.withoutTopics(CS.statusFor(s, T)) })]) eq(phasesHTML(x, { period: 5, today: T }), '');
console.log(`cycle-fertile: ${n} passed`);
