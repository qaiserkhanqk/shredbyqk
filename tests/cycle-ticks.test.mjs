// Ticking period days on the calendar (js/cycle/ticks.js). Synthetic dates only. 29 Dec 2026.
import assert from 'node:assert/strict';
import * as M from '../js/cycle/model.js';
import { newDraft, toggleTick, ticksNow, savedTicks, planTicks, applyTicks, planKey, ASK_GAP_DAYS } from '../js/cycle/ticks.js';
import { addDays } from '../js/cycle/dates.js';
let n = 0; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; }; const ok = (v, m) => { assert.ok(v, m); n++; };
const T = '2026-12-29', d = k => `2026-12-${String(k).padStart(2, '0')}`;
const woman = (periods = []) => { const s = M.blankState('t'); M.giveConsent(s, '2026-01-01T00:00:00.000Z'); M.setCategory(s, 'pain', true); for (const [a, b] of periods) { const p = M.logPeriodStart(s, a, { today: T }); if (b) M.logPeriodEnd(s, p.id, b, { today: T }); } return s; };
const tap = (s, ...days) => days.reduce((x, day) => toggleTick(s, x, day, T), newDraft());
const save = (s, dr) => { const plan = planTicks(s, dr, T); applyTicks(s, dr, { today: T, agreed: planKey(plan) }); return plan; };
const dates = s => s.periods.map(p => [p.start, p.end]);
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => d(a + i));

// Taps.
{ const s = woman([[d(5), d(8)]]); eq(savedTicks(s, T), range(5, 8));
  eq(tap(s, d(9)), { added: [d(9)], removed: [] }); eq(tap(s, d(9), d(9)), newDraft()); eq(tap(s, d(6)), { added: [], removed: [d(6)] }); eq(tap(s, d(6), d(6)), newDraft());
  eq(tap(s, d(30)), newDraft(), 'a day in the future cannot be ticked'); ok(!planTicks(s, newDraft(), T).changed);
  const before = JSON.stringify(s); planTicks(s, tap(s, d(9)), T); eq(JSON.stringify(s), before, 'planning changes nothing'); }
// Two new runs are two periods, closed on their last ticked day.
{ const s = woman(); save(s, tap(s, '2026-11-02', '2026-11-03', '2026-11-04', d(1), d(2))); eq(dates(s), [['2026-11-02', '2026-11-04'], [d(1), d(2)]]); eq(s.days, {}); }
// One day on its own is a start; no end is made up.
{ const s = woman(); save(s, tap(s, d(3))); eq(dates(s), [[d(3), null]]); }
// A run that reaches today, or yesterday, stays open, and its days still show as period days.
for (const last of [29, 28]) { const s = woman(); save(s, tap(s, ...range(26, last))); eq(dates(s), [[d(26), null]]); eq(savedTicks(s, T), range(26, last)); eq(M.pendingPrompts(s, T), [], 'no "was that the first day?" about days she already placed');
  M.logPeriodStart(s, '2027-01-24', { today: '2027-01-24' }); eq(M.pendingPrompts(s, '2027-01-24').filter(p => p.kind === 'confirmStart'), [], 'nor next month'); }
// An open period: adding days before the end of the month closes it only if the run is over; it keeps its record.
{ const s = woman([[d(10)]]), id = s.periods[0].id; save(s, tap(s, d(11), d(12))); eq(dates(s), [[d(10), d(12)]]); eq(s.periods[0].id, id); }
{ const s = woman([[d(27)]]); save(s, tap(s, d(28), d(29))); eq(dates(s), [[d(27), null]]); save(s, tap(s, d(29))); eq(dates(s), [[d(27), null]]); eq(savedTicks(s, T), [d(27), d(28)]); }
// Longer, shorter, earlier start: same record, answers kept.
{ const s = woman([['2026-11-05', '2026-11-08'], [d(5), d(8)]]), p = s.periods[1]; M.editPeriod(s, p.id, { missedBefore: true }, { today: T });
  save(s, tap(s, d(9))); eq(dates(s)[1], [d(5), d(9)]); save(s, tap(s, d(9), d(8))); eq(dates(s)[1], [d(5), d(7)]); save(s, tap(s, d(4))); eq(dates(s)[1], [d(4), d(7)]);
  const q = s.periods.find(x => x.id === p.id); ok(q && q.missedBefore, 'same record'); ok(q.versions.length >= 5, 'every correction is kept in its history'); eq(dates(s)[0], ['2026-11-05', '2026-11-08'], 'the other period is untouched'); }
// A closed period cut to one day stays closed.
{ const s = woman([[d(5), d(6)]]); save(s, tap(s, d(6))); eq(dates(s), [[d(5), d(5)]]); }
// Moved: every day unticked, days beside it ticked. It is the same period.
{ const s = woman([[d(5), d(6)]]), id = s.periods[0].id; M.editPeriod(s, id, { missedBefore: true }, { today: T }); save(s, tap(s, d(5), d(6), d(7), d(8))); eq(dates(s), [[d(7), d(8)]]); ok(s.periods[0].id === id && s.periods[0].missedBefore); }
{ const s = woman([[d(20)]]), id = s.periods[0].id; save(s, tap(s, d(20), d(21))); eq(dates(s), [[d(21), null]]); eq(s.periods[0].id, id); }
// Unticking a whole period deletes that record and nothing else she logged.
{ const s = woman([['2026-11-05', '2026-11-08'], [d(5), d(7)]]); M.logDay(s, d(5), { flow: 'heavy', pain: 'severe', painImpact: 'yes' }, { today: T }); M.logDay(s, d(6), { pain: 'mild', unwell: true }, { today: T });
  const days = JSON.stringify(s.days); save(s, tap(s, d(5), d(6), d(7))); eq(dates(s), [['2026-11-05', '2026-11-08']]); eq(JSON.stringify(s.days), days, 'symptoms and flow stay'); eq(M.observedBleeding(s, d(6)), 'unknown', 'unticked is unknown, never "no bleeding"'); }
// A gap in the middle: asked, never decided. "Cancel" is simply not saving.
{ const s = woman(); const dr = tap(s, d(5), d(6), d(9)), plan = planTicks(s, dr, T); eq(plan.joins, [{ from: d(5), to: d(9) }]);
  assert.throws(() => applyTicks(s, dr, { today: T }), e => e.code === 'TICKS_CHANGED'); n++; eq(dates(s), [], 'not agreed: nothing saved'); save(s, dr); eq(dates(s), [[d(5), d(9)]]); }
{ const s = woman(); eq(planTicks(s, tap(s, d(5), d(6 + ASK_GAP_DAYS)), T).joins.length, 1); eq(planTicks(s, tap(s, d(5), d(7 + ASK_GAP_DAYS)), T).joins, []); }
{ const s = woman([[d(5), d(9)]]); eq(planTicks(s, tap(s, d(7)), T).joins, [{ from: d(5), to: d(9) }], 'a day unticked in the middle'); }
// Spotting and "no bleeding" days are hers: not ticked, not changed, and they do not split or shorten a period.
{ const s = woman([[d(5), d(9)]]); M.logDay(s, d(7), { bleeding: 'spotting' }, { today: T }); M.logDay(s, d(9), { bleeding: 'none' }, { today: T }); eq(savedTicks(s, T), [d(5), d(6), d(8)]);
  save(s, tap(s, d(4))); eq(dates(s), [[d(4), d(9)]]); eq([s.days[d(7)].bleeding, s.days[d(9)].bleeding], ['spotting', 'none']);
  save(s, tap(s, d(7))); eq(dates(s), [[d(4), d(9)]]); eq(s.days[d(7)], undefined, 'ticked by her: now a period day'); eq(M.observedBleeding(s, d(7)), 'period'); }
{ const s = woman([[d(20)]]); M.logDay(s, d(20), { bleeding: 'spotting' }, { today: T }); save(s, tap(s, d(5))); eq(dates(s), [[d(5), null], [d(20), null]], 'a period whose only day reads as spotting is not deleted'); }
// Filling the days between two periods makes one.
{ const s = woman([[d(3), d(4)], [d(7), d(8)]]), id = s.periods[0].id; save(s, tap(s, d(5), d(6))); eq(dates(s), [[d(3), d(8)]]); eq(s.periods[0].id, id); }
// Two saved periods side by side stay two when one is changed, and can trade a day.
{ const s = woman([[d(3), d(5)], [d(6), d(8)]]); save(s, tap(s, d(9))); eq(dates(s), [[d(3), d(5)], [d(6), d(9)]]); }
// Changed in another tab since: only her own taps are applied to what is there now.
{ const s = woman([[d(5), d(8)]]), dr = tap(s, d(9)); M.logPeriodStart(s, '2026-11-01', { today: T }); save(s, dr); eq(dates(s), [['2026-11-01', null], [d(5), d(9)]]); }
{ const x = M.blankState('x'), dr = { added: [d(5)], removed: [] }; assert.throws(() => applyTicks(x, dr, { today: T, agreed: planKey(planTicks(x, dr, T)) }), e => e.code === 'NO_CONSENT'); n++; }
// Found by the independent check, 29 Dec 2026.
{ const s = woman(); save(s, tap(s, d(27), d(28), d(29))); const id = s.periods[0].id; save(s, tap(s, d(27))); eq(dates(s), [[d(28), null]], 'the start of an ongoing period is corrected, not the period deleted'); eq(s.periods[0].id, id); eq(savedTicks(s, T), [d(28), d(29)]);
  save(s, tap(s, d(28), d(29))); eq([dates(s), s.days], [[], {}], 'every day unticked: gone, with its days'); }
{ const s = woman([[d(24)]]), dr = tap(s, d(29)); eq(planTicks(s, dr, T).joins, [{ from: d(24), to: d(29) }], 'today ticked in a period that is still open: asked, never a second start'); save(s, dr); eq(dates(s), [[d(24), null]]); }
{ const s = woman([[d(1), d(5)]]); M.logDay(s, d(2), { bleeding: 'none' }, { today: T }); save(s, tap(s, d(1))); eq(dates(s), [[d(3), d(5)]], 'a period never starts on a "no bleeding" day'); }
{ const s = woman([[d(1), d(5)]]); M.logDay(s, d(4), { bleeding: 'spotting' }, { today: T }); save(s, tap(s, d(5))); eq(dates(s), [[d(1), d(3)]], 'nor ends on a spotting day'); }
for (const how of ['delete', 'end']) { const s = woman(); save(s, tap(s, d(27), d(28), d(29))); const id = s.periods[0].id; if (how === 'delete') M.deletePeriod(s, id); else M.editPeriod(s, id, { end: d(27) }, { today: T }); ok(M.pendingPrompts(s, T).some(p => p.kind === 'confirmStart' && p.date === d(28)), `${how}: days left without a period are asked about`); }
{ const s = woman([[d(1), d(5)]]), dr = tap(s, ...range(1, 5)), agreed = planKey(planTicks(s, dr, T)); M.editPeriod(s, s.periods[0].id, { end: d(7) }, { today: T }); assert.throws(() => applyTicks(s, dr, { today: T, agreed }), e => e.code === 'TICKS_CHANGED'); n++; eq(dates(s), [[d(1), d(7)]], 'changed in another tab: nothing saved unseen'); }

// 4,000 made-up records and random taps: what is ticked is what is saved, nothing else she logged moves, no two periods
// overlap, nothing lands in the future, and a period with no changed day near it is left exactly as it was.
let seed = 11; const rnd = k => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % k; };
for (let t = 0; t < 4000; t++) {
  const s = woman(); let at = addDays(T, -70 + rnd(8));
  while (at <= T) { const len = rnd(7), p = M.logPeriodStart(s, at, { today: T }); if (len && addDays(at, len) <= T) M.logPeriodEnd(s, p.id, addDays(at, len), { today: T }); at = addDays(at, len + 1 + rnd(25)); }
  for (let i = 0; i < 6; i++) { const day = addDays(T, -rnd(70)); M.logDay(s, day, [{ pain: 'mild' }, { flow: 'heavy' }, { bleeding: 'spotting' }, { bleeding: 'none' }, { bleeding: 'period' }][rnd(5)], { today: T }); }
  let dr = newDraft(); const c = addDays(T, -rnd(70)); for (let i = 0; i < 1 + rnd(7); i++) dr = toggleTick(s, dr, addDays(c, rnd(12)), T);
  const old = structuredClone(s), want = ticksNow(s, dr, T), plan = save(s, dr), got = new Set(savedTicks(s, T)), where = JSON.stringify([dates(old), old.days, dr, dates(s)]);
  for (const x of want) assert.ok(got.has(x), `ticked but not saved ${x} ${where}`);
  for (const x of got) if (!want.has(x)) assert.ok(plan.joins.some(j => j.from <= x && x <= j.to), `saved but not ticked ${x} ${where}`);
  const other = o => Object.fromEntries(Object.entries(o.days).map(([k, v]) => [k, [v.pain, v.flow]]).filter(([, v]) => v.some(Boolean)));
  assert.deepEqual(other(s), other(old), where);
  for (const [k, v] of Object.entries(s.days)) if (v.bleeding === 'none') assert.equal(old.days[k]?.bleeding, 'none', where);
  const ps = s.periods; ps.forEach((p, i) => { assert.ok(p.start <= (p.end || p.start) && (p.end || p.start) <= T, where); if (i) assert.ok((ps[i - 1].end || ps[i - 1].start) < p.start, `overlap ${where}`); });
  const touched = [...dr.added, ...dr.removed]; for (const p of old.periods) if (!touched.some(x => x >= addDays(p.start, -16) && x <= addDays(p.end || p.start, 16))) assert.deepEqual(s.periods.find(q => q.id === p.id), p, where);
}
n++;
console.log(`cycle-ticks: all pass (${n})`);
