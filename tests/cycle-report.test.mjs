// The four Cycle additions of 29 Dec 2026: rows of dots, day numbers, the one-page report, and hiding topics. Made-up dates only.
import assert from 'node:assert/strict';
import * as M from '../js/cycle/model.js';
import * as PG from '../js/cycle/pregnancy.js';
import { cycleRows, GLANCE } from '../js/cycle/glance.js';
import { monthGrid, cycleDays } from '../js/cycle/calendar.js';
import { cyclesHTML, calendarHTML } from '../js/cycle/overview-ui.js';
import { clinicianSummary, reportPage, reportText, reportPDF } from '../js/cycle/summary.js';
import { setupHTML } from '../js/cycle/setup-ui.js';
import { tilesFor, switchStage, stageNow } from '../js/cycle/stage-tiles.js';
import { ROOM, pageHeight, A4 } from '../js/onepage.js';
import * as CS from '../js/cycle/status.js';
import { ITEMS, SIGNS, SCORE_V } from '../js/cycle/symptom-score.js';
import { addDays } from '../js/cycle/dates.js';
let n = 0; const eq = (a, b, m) => { m ? assert.deepEqual(a, b, m) : assert.deepEqual(a, b); n++; }, ok = (v, m) => { assert.ok(v, m); n++; };
const T = '2026-12-29', ago = k => addDays(T, -k), words = h => h.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
const woman = (starts = [], len = 5, cats = ['pain', 'mood']) => { const s = M.blankState('t'); M.giveConsent(s, '2024-01-01T00:00:00.000Z'); for (const c of cats) M.setCategory(s, c, true); for (const d of starts) { const p = M.logPeriodStart(s, d, { today: T }); if (addDays(d, len - 1) <= T) M.logPeriodEnd(s, p.id, addDays(d, len - 1), { today: T }); } return s; };

// Rows of dots.
const s = woman([ago(63), ago(35), ago(7)]);
{ const r = cycleRows(s, T); eq(r.map(x => [x.start, x.text, x.periodDays]), [[ago(7), '8 days so far', 5], [ago(35), '28 days', 5], [ago(63), '28 days', 5]]); eq(r[0].cells, ['period', 'period', 'period', 'period', 'period', null, null, 'today']); ok(r[1].cells.slice(5).every(c => c === null));
  const h = cyclesHTML(s, T); ok(/>Period</.test(h) && />Today</.test(h) && />Other days</.test(h), 'a word for every mark'); ok(!/fertil|ovulat|conce|predict|expected|normal|irregular/i.test(h)); ok(/role="img" aria-label="5 period days logged"/.test(h)); }
eq(cycleRows(woman(), T), []); ok(/Nothing logged yet\./.test(cyclesHTML(woman(), T)));
{ const x = woman(); M.logPeriodStart(x, ago(3), { today: T }); eq(cycleRows(x, T)[0].cells, ['period', null, null, 'today'], 'an open period shows only the day she logged'); }
{ const x = woman([ago(60), ago(2)]); eq([cycleRows(x, T)[1].cut, cycleRows(x, T)[1].cells.length], [true, GLANCE.GRID_DAYS]); M.editPeriod(x, x.periods[1].id, { missedBefore: true }, { today: T }); eq(cycleRows(x, T)[1].text, '58 days, not counted'); }
eq(cycleRows(woman([ago(200)]), T), [], 'nothing logged for months: no "200 days so far"');
{ const x = woman([ago(400), ago(372)]); PG.startPostpartum(x, { birthDate: ago(60), today: T }); ok(cycleRows(x, T).every(r => r.start === ago(400)), 'a gap that holds a pregnancy is not a cycle'); }
{ const x = woman([ago(63), ago(35)]); PG.startPregnancy(x, { dueDate: addDays(T, 200), today: T }); ok(cycleRows(x, T).every(r => !r.current)); eq(cycleDays(x, T)(ago(1)), null, 'no cycle day in pregnancy'); }
{ const b = JSON.stringify(s); cycleRows(s, T); monthGrid(s, '2026-12', T); eq(JSON.stringify(s), b); }

// Day numbers.
{ const d = cycleDays(s, T); eq([d(ago(7)), d(T), d(ago(8)), d(ago(35)), d(ago(64)), d(addDays(T, 1))], [1, 8, 28, 1, null, null]);
  const cell = monthGrid(s, '2026-12', T).weeks.flat().find(c => c.date === T); eq(cell.cycleDay, 8); ok(/, cycle day 8/.test(cell.label)); ok(monthGrid(s, '2026-12', T).weeks.flat().filter(c => c.future).every(c => c.cycleDay === null), 'never on a day to come');
  ok(/<small class="cy-cal-nth" aria-hidden="true">8<\/small><span>29<\/span>/.test(calendarHTML(s, T, {})));
  const x = woman([ago(60), ago(2)]); M.editPeriod(x, x.periods[1].id, { missedBefore: true }, { today: T }); eq([cycleDays(x, T)(ago(20)), cycleDays(x, T)(T)], [null, 3], 'no numbers across a missed log'); eq(cycleDays(woman([ago(200)]), T)(T), null); }

// One page.
const pageOf = (x, months = 12) => reportPage(clinicianSummary(x, { today: T, months })), latin = p => new TextDecoder('latin1').decode(p.bytes);
{ const x = woman([ago(63), ago(35), ago(7)]); M.logDay(x, ago(7), { pain: 'severe', flow: 'heavy' }, { today: T }); const p = pageOf(x), t = reportText(p), pdf = reportPDF(p), raw = latin(pdf);
  ok(p.fits && pdf.lowestY > 30); eq((raw.match(/\/Type \/Page /g) || []).length, 1, 'one page'); ok(raw.startsWith('%PDF-1.4') && raw.trimEnd().endsWith('%%EOF'));
  const drawn = [...raw.matchAll(/Tm \((.*?)\) Tj/g)].map(m => m[1].replace(/\\(.)/g, '$1')).join(' ').replace(/\s+/g, ' '); eq(drawn, p.lines.map(l => l.t).join(' ').replace(/\s+/g, ' '), 'the PDF holds the previewed lines, no more and no less');
  eq(t.replace(/\s+/g, ' ').trim(), drawn, 'and so does the text file');
  ok(/Pain: 1 day logged: severe 1/.test(t) && /Nothing logged for: .*mood/i.test(t), 'missing is shown as missing'); ok(/unknown, not "none"/.test(t) && /not a diagnosis/.test(t)); ok(!/abnormal|\bnormal\b|fertile|next period|estimate/i.test(t)); }
{ const p = pageOf(woman()); ok(p.fits && /No periods logged in this time\./.test(reportText(p)) && /Flow: not logged in this time\./.test(reportText(p))); }
{ // The fullest record: 24 months, every category, every day logged.
  const x = woman(Array.from({ length: 34 }, (_, i) => ago(3 + (33 - i) * 21)), 5, Object.keys(M.CATEGORIES)); M.setScopeConsent(x, 'lhTests', true);
  for (let i = 0; i < 700; i++) M.logDay(x, ago(i), { ...Object.fromEntries(Object.entries(M.CATEGORIES).map(([k, c]) => [k, c.options[i % c.options.length][0]])), flow: 'heavy', flowImpact: 'yes', painImpact: 'yes', keepFluids: 'no', lh: 'positive' }, { today: T });
  const p = pageOf(x, 24), t = reportText(p); ok(p.fits && pageHeight(p.lines, p.size) <= ROOM && reportPDF(p).lowestY > 30, `fits at ${p.size}`); ok(/earlier periods not shown here\./.test(t) && t.includes(ago(3)), 'the newest stay, the rest are counted'); ok(/urgent warning sign/.test(t), 'the urgent line is never cut'); }
eq(A4.W, 595.28);

// Hiding sex and pregnancy topics.
const F = { midlifeMode: true, pregnancyMode: true }, who = { adult: true };
{ const x = woman([ago(35), ago(7)]); x.settings.hideTopics = true; ok(M.topicsHidden(x)); eq(tilesFor(x, who, F).map(t => t.id), ['track', 'perimenopause']); ok(!/Pregnant|baby|Breastfeeding/.test(words(setupHTML({}, { hideTopics: true })))); ok(/Hormonal contraception\?/.test(setupHTML({}, { hideTopics: true })), 'contraception changes the estimates, so that question stays');
  const before = JSON.stringify([x.situation, x.setup, x.days, x.periods]); PG.startPregnancy(x, { dueDate: addDays(T, 200), today: T }); ok(!M.topicsHidden(x) && M.topicsPaused(x), 'pregnant: it waits'); eq(stageNow(x), 'pregnant'); ok(x.settings.hideTopics === true && before.length > 0);
  PG.endPregnancy(x, { outcome: 'ended', date: T, today: T }); ok(M.topicsHidden(x), 'and comes back afterwards'); }
for (const set of [x => M.setSituation(x, 'pregnant', true), x => M.setSituation(x, 'postpartum', true), x => { x.setup = { affects: ['breastfeeding'] }; }, x => PG.startPostpartum(x, { birthDate: ago(10), today: T })]) { const x = woman([ago(35)]); x.settings.hideTopics = true; set(x); ok(!M.topicsHidden(x)); }
// Found by the second independent check, 29 Dec 2026.
{ const x = woman([ago(35), ago(7)]), run = (k, signs, checked = null) => ({ v: SCORE_V, date: ago(k), at: null, answers: Object.fromEntries(ITEMS.map(i => [i.id, 1])), signs, checked });
  x.symptomChecks = Array.from({ length: 24 }, (_, i) => run(23 * 30 - i * 30 + 1, i === 12 ? ['harm', 'chest'] : i === 2 ? ['bleedHeavy'] : []));
  for (const m of [3, 24]) { const t = reportText(pageOf(x, m)); for (const id of ['harm', 'chest', 'bleedHeavy']) ok(t.includes(SIGNS.find(z => z.id === id).label), `${m} months: ${id} still open, still on the page`); } }
{ const x = woman([ago(100), ago(20)]); PG.startPregnancy(x, { dueDate: addDays(ago(100), 280), today: T }); eq(cycleRows(x, T), []); eq(cycleDays(x, T)(ago(40)), null, 'a bleed logged during a pregnancy makes no cycle'); ok(!/Usable cycles/.test(reportText(pageOf(x)))); ok(/No cycle to show right now/.test(cyclesHTML(x, T))); }
ok(!/Nothing logged/.test(cyclesHTML(woman([ago(200)]), T))); ok(/4 earlier cycles not shown\./.test(cyclesHTML(woman(Array.from({ length: 12 }, (_, i) => ago(3 + (11 - i) * 28))), T)));
ok(!/>Today</.test(cyclesHTML(woman([ago(60)]), T)), 'no key for a mark that is not drawn');
{ const t = reportText(pageOf(woman([ago(48), ago(36), ago(7)]))); ok(/not confirmed/.test(t) && !/unusual|Check the dates/.test(t)); }
for (const k of [{ contraception: 'pill', affects: [] }, { affects: ['pmos'] }]) { const x = woman([ago(35), ago(7)]); CS.applySetup(x, k, M.setSituation); const st = CS.withoutTopics(CS.statusFor(x, T)); ok(st.lines.length && !/ovulation|pregnan/i.test(st.lines.join(' '))); if (k.affects[0]) ok(/ask your doctor/.test(st.lines.join(' '))); }
ok(!M.topicsHidden(woman()), 'off unless she turns it on'); ok(switchStage);
console.log(`cycle-report: all pass (${n})`);
