// The master brief's journeys 7 and 8 (13 Dec 2026), the parts not covered elsewhere. Invented people only.
// Run: TZ=Asia/Dubai node tests/journeys-gaps.test.mjs
import * as SU from '../js/supplements.js';
import * as PE from '../js/personal.js';
let pass = 0, fail = 0; const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c ? '  — ' + JSON.stringify(d) : ''}`); };
const D = 864e5, NOW = Date.parse('2026-12-13T07:00:00');

// Journey 7: two products with vitamin D, iron with a thyroid medicine.
const mine = [
  { name: 'Multivitamin', dose: '1 tablet', contains: 'Vitamin D 1000 IU, Iron 18 mg, Calcium 200 mg' },
  { name: 'Vitamin D3', dose: '4000 IU' },
];
const cl = SU.clashes(mine, { meds: ['thyroidMeds'] }), ids = cl.map(c => c.id);
ok('J7: vitamin D from two products adds up and is flagged above the limit', ids.includes('vitd') && /Multivitamin \+ Vitamin D3/.test(cl.find(c => c.id === 'vitd').text), cl);
ok('J7: iron and calcium in one tablet: take apart', ids.includes('ironCalcium'));
ok('J7: with thyroid medicine, iron/calcium products are spaced 4 hours from it', ids.includes('medThyroid') && /4 hours/.test(cl.find(c => c.id === 'medThyroid').text));
ok('J7: nothing tells anyone to stop a medicine', !cl.some(c => /stop (your|taking your) (thyroid|medicine)/i.test(c.text)));
const t = SU.totals(mine).find(x => x.key === 'vitd');
ok('J7: the total names both sources', t && t.amount === 5000 && t.sources.length === 2, t);

// Journey 8: a month away. Lighter return, nothing backfilled.
const sessions = Array.from({ length: 12 }, (_, i) => ({ at: NOW - (32 + i * 3) * D, name: 'Upper A' }));
const wb = PE.welcomeBack(sessions, { now: NOW });
ok('J8: back after a month: session 1 of 3 at 85% of old weights', wb && wb.session === 1 && wb.of === 3 && wb.load === 0.85, wb);
ok('J8: the missed weeks are not filled in', sessions.length === 12 && sessions.every(s => s.at < NOW - 31 * D));
const after = [...sessions, { at: NOW - 1 * D, name: 'Upper A' }];
ok('J8: the second session back steps up', PE.welcomeBack(after, { now: NOW }).session === 2 && PE.welcomeBack(after, { now: NOW }).load > 0.85);
ok('J8: a normal week has no welcome-back', PE.welcomeBack([{ at: NOW - 2 * D }, { at: NOW - 4 * D }], { now: NOW }) === null);

console.log(fail ? `journeys-gaps: ${fail} of ${pass + fail} FAILED` : `journeys-gaps: all ${pass} pass`); process.exit(fail ? 1 : 0);
