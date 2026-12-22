// "Your cycles at a glance" (js/cycle/glance.js). Synthetic dates only. 22 Dec 2026.
import assert from 'node:assert/strict';
import * as M from '../js/cycle/model.js';
import { cycleGlance, symptomHistory, CONTEXT, NOTE, GLANCE } from '../js/cycle/glance.js';
import { THRESHOLDS, SOURCES } from '../js/cycle/doctorchecks.js';
import { addDays } from '../js/cycle/dates.js';
let n = 0; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; }; const ok = (v, m) => { assert.ok(v, m); n++; };
const T = '2026-12-22';
const woman = (starts, cats = []) => { const s = M.blankState('t'); M.giveConsent(s, '2026-01-01T00:00:00.000Z'); for (const c of cats) M.setCategory(s, c, true); for (const d of starts) M.logPeriodStart(s, d, { today: T }); return s; };
const back = (...ds) => ds.map(d => addDays(T, -d));

// Five cycles of 28, 30, 27, 29, 28 days; ends on three periods.
const s = woman(back(145, 117, 87, 60, 31, 3), ['pain', 'mood']);
for (const [i, len] of [[0, 5], [1, 4], [2, 6]]) M.logPeriodEnd(s, s.periods[i].id, addDays(s.periods[i].start, len - 1), { today: T });
let g = cycleGlance(s, T);
eq(g.cycles, { count: 5, typical: 28, shortest: 27, longest: 30, spread: 3 });
eq(g.periods, { count: 3, typical: 5, shortest: 4, longest: 6, spread: 2 });
eq(g.bars.map(b => b.length), [28, 30, 27, 29, 28]); eq(g.bars[1].pct, 100); eq(g.bars[2].pct, 90); ok(g.bars.every(b => b.usable && b.label));
eq(g.lines, ['5 cycles in the last 6 months: typically 28 days, from 27 to 30 (a difference of 3 days).', '3 periods with an end date: typically 5 days, from 4 to 6.']);
eq(g.context, CONTEXT, 'the published limits are shown as context'); eq(g.note, NOTE);
// The context line carries the doctor checks' own constants and names its source; no verdict.
ok(CONTEXT.includes(`${THRESHOLDS.CYCLE_MIN_DAYS} to ${THRESHOLDS.CYCLE_MAX_DAYS} days`) && CONTEXT.includes(`${THRESHOLDS.PERIOD_MAX_DAYS} days`) && CONTEXT.includes(`${THRESHOLDS.VARIATION_DAYS} days`) && /FIGO 2018/.test(CONTEXT), 'one set of numbers, one source');
ok(SOURCES.some(x => /FIGO/.test(x.text || x.title || JSON.stringify(x))), 'the source is the one doctorchecks.js already lists');
ok(/not a judgement/.test(CONTEXT) && !/normal|abnormal|should|must|too (long|short)/i.test(CONTEXT), 'context, not a verdict');

// Window: 6 months leaves out older cycles; 12 months brings them in.
{ const o = woman(back(330, 300, 271, 60, 31, 3)); eq(cycleGlance(o, T).cycles.count, 2); const y = cycleGlance(o, T, { months: 12 }); eq(y.cycles.count, 4, 'the 211-day gap is not a cycle length'); ok(/1 gap left out/.test(y.lines[1]), y.lines[1]); eq(y.bars.length, 5); eq(y.bars.filter(b => !b.usable).length, 1); }
assert.throws(() => cycleGlance(s, T, { months: 7 }), e => e.code === 'INVALID_INPUT'); n++;
assert.throws(() => cycleGlance(M.blankState('x'), T), e => e.code === 'NO_CONSENT'); n++;
// Very little data: said plainly, no figures invented.
{ const one = woman(back(10)); g = cycleGlance(one, T); eq([g.cycles, g.periods, g.bars.length, g.context], [null, null, 0, null]); ok(/No complete cycle/.test(g.lines[0]) && /No period with an end date/.test(g.lines[1])); }
{ const two = woman(back(40, 10)); eq(cycleGlance(two, T).lines[0], '1 cycle logged in the last 6 months: 30 days.'); }
// A gap she marked as a missed log is left out of the figures but still drawn.
{ const m = woman(back(150, 122, 66, 38, 10)); M.editPeriod(m, m.periods[2].id, { missedBefore: true }, { today: T }); g = cycleGlance(m, T); eq(g.cycles.count, 3); eq(g.cycles.longest, 28); eq(g.bars.find(b => b.length === 56).usable, false); }
// More than 12 cycles: the newest 12 bars.
{ const many = woman(Array.from({ length: 16 }, (_, i) => addDays(T, -(15 - i) * 22 - 2))); eq(cycleGlance(many, T, { months: 12 }).bars.length, GLANCE.MAX_BARS); }
// The context line follows the doctor checks' pauses.
for (const k of ['hormonalContraception', 'pregnant', 'perimenopause']) { const p = structuredClone(s); M.setSituation(p, k, true); eq(cycleGlance(p, T).context, null, `no comparison line: ${k}`); }
{ const before = JSON.stringify(s); cycleGlance(s, T); symptomHistory(s, T); eq(JSON.stringify(s), before, 'her data is never changed'); }

// Symptom history.
M.logDay(s, addDays(T, -31), { pain: 'severe', flow: 'heavy' }, { today: T });
M.logDay(s, addDays(T, -30), { pain: 'moderate', flow: 'medium' }, { today: T });
M.logDay(s, addDays(T, -29), { pain: 'mild' }, { today: T });
M.logDay(s, addDays(T, -3), { pain: 'mild', mood: 'low' }, { today: T });
M.logDay(s, addDays(T, -60), { flow: 'light' }, { today: T });
let h = symptomHistory(s, T);
eq(h.map(r => r.key), ['flow', 'pain', 'mood']);
const pain = h.find(r => r.key === 'pain');
eq(pain.cycles.length, 6); eq(pain.cycles.at(-2), { start: addDays(T, -31), current: false, logged: 3, days: [1, 2] }); eq(pain.cycles.at(-1), { start: addDays(T, -3), current: true, logged: 1, days: [] });
ok(pain.text.startsWith('19 Dec (current): logged on 1 day, none stronger · 21 Nov: day 1, 2 · 23 Oct: not logged'), pain.text);
eq(h.find(r => r.key === 'flow').cycles.at(-2).days, [1]); ok(/23 Oct: logged on 1 day, none heavy/.test(h.find(r => r.key === 'flow').text));
eq(h.find(r => r.key === 'mood').cycles.at(-1).days, [1]);
eq(symptomHistory(s, T, { count: 2 })[0].cycles.length, 2);
{ const off = structuredClone(s); M.setCategory(off, 'pain', false); ok(!symptomHistory(off, T).some(r => r.key === 'pain'), 'a category she switched off is not shown'); }
eq(symptomHistory(woman([]), T), [], 'no periods: nothing'); eq(symptomHistory(woman(back(40, 10)), T), [], 'nothing logged: nothing');

// Wording.
const words = [CONTEXT, NOTE, ...cycleGlance(s, T).lines, ...h.map(r => `${r.label} ${r.what} ${r.text}`)].join(' ');
ok(!/fertil|ovulat|conceiv|contracept|accurate|validated|diagnos|treat|cure|unlock|elevate|revolutionis|game-changer|predict|pattern|because|caused|PCOS|endometri|irregular/i.test(words), 'no claims, causes, conditions or banned words');
console.log(`cycle-glance: all pass (${n})`);
