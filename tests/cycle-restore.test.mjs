// Restore from her own export file (js/cycle/restore.js). Synthetic dates only. 22 Dec 2026.
import assert from 'node:assert/strict';
import * as M from '../js/cycle/model.js';
import { parseExport, applyRestore, restoreText, isEmptyTracker, FORMAT, LIMITS, NOT_RESTORED } from '../js/cycle/restore.js';
import { estimateNext } from '../js/cycle/predict.js';
import { applySetup } from '../js/cycle/status.js';
import { doctorChecks } from '../js/cycle/doctorchecks.js';
import { addDays } from '../js/cycle/dates.js';
let n = 0; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; }; const ok = (v, m) => { assert.ok(v, m); n++; };
const code = (fn, c, m) => { assert.throws(fn, e => e instanceof M.CycleError && e.code === c, m); n++; };
const T = '2026-12-22', AT = '2026-12-22T08:00:00.000Z';
const fresh = () => { const s = M.blankState('new-phone'); M.giveConsent(s, AT); return s; };
const exportOf = s => JSON.stringify({ format: FORMAT, schema: M.SCHEMA, exportedAt: AT, note: 'x', data: structuredClone(s) }); // what store.js exportData() downloads

// Her old phone.
const old = M.blankState('old-phone'); M.giveConsent(old, '2026-01-01T00:00:00.000Z'); M.setCategory(old, 'pain', true); M.setCategory(old, 'mood', true);
for (const d of [140, 112, 84, 28, 1]) M.logPeriodStart(old, addDays(T, -d), { today: T });
M.logPeriodEnd(old, old.periods[0].id, addDays(old.periods[0].start, 4), { today: T });
M.editPeriod(old, old.periods[3].id, { missedBefore: true }, { today: T });
M.logDay(old, addDays(T, -28), { flow: 'heavy', flowImpact: 'yes', pain: 'severe', painImpact: 'no', mood: 'low', unwell: true }, { today: T });
M.logDay(old, addDays(T, -50), { bleeding: 'spotting' }, { today: T });
M.logDay(old, addDays(T, -40), { bleeding: 'none', pain: 'mild' }, { today: T });

// Round trip.
{
  const s = fresh(), r = applyRestore(s, parseExport(exportOf(old)), { today: T, at: AT });
  eq([r.periods, r.days, r.categories.sort(), r.skipped], [5, 3, ['mood', 'pain'], { periods: 0, days: 0, fields: 0, future: 0, lh: 0 }]);
  eq(s.periods.map(p => [p.start, p.end ?? null, !!p.missedBefore]), old.periods.map(p => [p.start, p.end ?? null, !!p.missedBefore]), 'the same periods');
  const strip = d => Object.fromEntries(Object.entries(d).filter(([k]) => !['src', 'rec', 'hist'].includes(k)));
  eq(Object.fromEntries(Object.entries(s.days).map(([k, d]) => [k, strip(d)])), Object.fromEntries(Object.entries(old.days).map(([k, d]) => [k, strip(d)])), 'the same day logs');
  eq(M.cycles(s).map(c => [c.length, c.usable]), M.cycles(old).map(c => [c.length, c.usable]), 'the same cycles, the missed-log gap still left out');
  const a = estimateNext(s, T), b = estimateNext(old, T); eq([a.status, a.rangeStart, a.rangeEnd], [b.status, b.rangeStart, b.rangeEnd], 'the same estimate as on the old phone');
  eq(s.owner, 'new-phone', 'the tracker stays this phone\'s'); eq(s.consent.core, AT, 'consent is this phone\'s, not the file\'s');
  ok(s.consent.log.at(-1).change === 'restore:5p:3d', 'the consent record notes a restore, with counts only');
  ok(/Restored 5 periods and 3 day logs\./.test(restoreText(r)) && /Not restored: reminders/.test(restoreText(r)) && !/left out/.test(restoreText(r)), restoreText(r));
  code(() => applyRestore(s, parseExport(exportOf(old)), { today: T }), 'NOT_EMPTY', 'never on top of existing records');
}
// Guards.
code(() => applyRestore(M.blankState('x'), parseExport(exportOf(old)), { today: T }), 'NO_CONSENT', 'consent is never taken from a file');
for (const bad of ['', 'not json', '[]', '{"format":"other","schema":1,"data":{}}', JSON.stringify({ format: FORMAT, schema: M.SCHEMA }), JSON.stringify({ format: FORMAT, schema: M.SCHEMA, data: [] })]) code(() => parseExport(bad), 'INVALID_FILE', bad.slice(0, 30));
code(() => parseExport(null), 'INVALID_FILE'); code(() => parseExport(JSON.stringify({ format: FORMAT, schema: 99, data: {} })), 'WRONG_VERSION');
code(() => parseExport('x'.repeat(LIMITS.BYTES + 1)), 'FILE_TOO_BIG');
code(() => parseExport(JSON.stringify({ format: FORMAT, schema: M.SCHEMA, data: { periods: Array(LIMITS.PERIODS + 1).fill({}) } })), 'FILE_TOO_BIG');
ok(isEmptyTracker(fresh()) && !isEmptyTracker(old));

// A hostile or damaged file: every record goes through the model's own rules; the bad ones are counted and left out.
{
  const file = { format: FORMAT, schema: M.SCHEMA, data: {
    owner: 'someone-else', consent: { core: '1999-01-01T00:00:00.000Z', categories: { pain: true, madeUp: true, __proto__: true }, lhTests: '2020-01-01', log: [{ at: 'x', change: 'forged' }] },
    periods: [{ start: addDays(T, -60), end: addDays(T, -56) }, { start: addDays(T, -58) } /* overlaps */, { start: 'tomorrow' }, null, { start: addDays(T, 5) } /* future */,
      { start: addDays(T, -30), end: addDays(T, -40) } /* end before start */, { start: addDays(T, -60) } /* duplicate */, { start: '2026-02-30' }],
    days: { [addDays(T, -30)]: { pain: 'agony', flow: 'heavy', lh: 'positive', src: { flow: 'forged' }, hist: [1], madeUp: 1 }, [addDays(T, 3)]: { pain: 'mild' }, 'nonsense': { pain: 'mild' }, [addDays(T, -20)]: 'x',
      [addDays(T, -10)]: { mood: 'low' } /* category not switched on in the file */, [addDays(T, -9)]: { bleeding: 'flood' } },
    situation: { pregnant: 'yes', hormonalContraception: true, admin: true }, setup: { contraception: 'not-a-method', affects: ['madeUp'], regularity: 7 },
    reminders: [{ id: 'r', kind: 'dailyLog' }], wearable: { nights: [{}] }, settings: { evil: true }, dismissed: { x: 1 }, comfort: { tries: [{}] } } };
  const s = fresh(), r = applyRestore(s, parseExport(JSON.stringify(file)), { today: T, at: AT });
  eq(s.periods.map(p => [p.start, p.end ?? null]), [[addDays(T, -60), addDays(T, -56)], [addDays(T, -30), null]], 'valid periods only; a bad end is dropped, its start kept');
  eq(r.periods, 2); eq(r.skipped.future, 2); eq(r.skipped.lh, 1); ok(r.skipped.periods >= 5 && r.skipped.days === 2 && r.skipped.fields >= 4, JSON.stringify(r.skipped));
  eq(Object.keys(s.days).sort(), [addDays(T, -30)], 'only the day with a valid answer');
  eq(s.days[addDays(T, -30)].flow, 'heavy'); ok(!('pain' in s.days[addDays(T, -30)]) && !('lh' in s.days[addDays(T, -30)]) && !('madeUp' in s.days[addDays(T, -30)]), 'unknown answers, test results and unknown fields are left out');
  ok(s.days[addDays(T, -30)].src.flow !== 'forged', 'the source of an entry is never taken from the file'); eq(s.days[addDays(T, -30)].hist, { flow: [{ v: 'heavy', at: AT }] }, 'entry history starts afresh at the restore');
  eq([s.owner, s.consent.core, s.consent.lhTests, M.categoryOn(s, 'pain'), 'madeUp' in s.consent.categories], ['new-phone', AT, null, true, false], 'owner, consent and opt-ins stay this phone\'s');
  ok(!s.consent.log.some(l => l.change === 'forged'), 'the consent record is not imported');
  eq([s.situation.hormonalContraception, !!s.situation.pregnant, 'admin' in s.situation], [true, false, false], 'only a plain yes on a known situation');
  eq([s.reminders.length, s.wearable?.nights?.length || 0, s.settings.evil, Object.keys(s.dismissed).length, s.comfort?.tries?.length || 0], [0, 0, undefined, 0, 0], 'nothing else is copied');
  ok(estimateNext(s, T).situations.includes('hormonalContraception') && !doctorChecks(s, T).applicable, 'hormonal contraception came across: the estimate carries its note and the doctor checks stay paused');
  ok(/could not be used/.test(restoreText(r)) && /check them under "Your cycle"/.test(restoreText(r)) && !/entrys/.test(restoreText(r)), restoreText(r));
  ok(!Object.prototype.hasOwnProperty.call(Object.prototype, 'madeUp') && ({}).pain === undefined, 'no prototype pollution');
}
// The safety-relevant answers come across: pregnancy mode and "Your cycle" answers keep estimates paused.
{
  const p = structuredClone(old); M.setSituation(p, 'pregnant', true);
  const s = fresh(); applyRestore(s, parseExport(exportOf(p)), { today: T, at: AT }); eq([s.situation.pregnant, estimateNext(s, T).status], [true, 'paused']);
  const q = structuredClone(old); applySetup(q, { contraception: 'pill', affects: [], regularity: 'regular' }, M.setSituation);
  const s2 = fresh(), r2 = applyRestore(s2, parseExport(exportOf(q)), { today: T, at: AT });
  eq([s2.setup?.contraception, !!s2.situation.hormonalContraception, r2.situation], [q.setup.contraception, !!q.situation.hormonalContraception, true], 'her contraception answer, and what it switches on');
}
// A throw leaves her state untouched; the input file is never changed.
{ const s = fresh(), before = JSON.stringify(s); code(() => applyRestore(s, { format: FORMAT, schema: 99, data: {} }, { today: T }), 'WRONG_VERSION'); code(() => applyRestore(s, parseExport(exportOf(old)), {}), 'INVALID_INPUT'); eq(JSON.stringify(s), before); }
{ const f = parseExport(exportOf(old)), before = JSON.stringify(f); applyRestore(fresh(), f, { today: T, at: AT }); eq(JSON.stringify(f), before); }
// An empty export restores nothing, without error.
{ const r = applyRestore(fresh(), parseExport(exportOf(fresh())), { today: T, at: AT }); eq([r.periods, r.days], [0, 0]); ok(/Restored 0 periods and 0 day logs\./.test(restoreText(r))); }
ok(NOT_RESTORED.includes('reminders') && NOT_RESTORED.includes('ovulation test results'));
ok(!/accurate|validated|diagnos|treat|cure|unlock|elevate|fertil/i.test(NOT_RESTORED.join(' ') + restoreText({ periods: 1, days: 1, situation: true, skipped: { periods: 1, days: 0, fields: 0, future: 0, lh: 0 }, notRestored: NOT_RESTORED })));
console.log(`cycle-restore: all pass (${n})`);
