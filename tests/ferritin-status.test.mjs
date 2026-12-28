// Ferritin on the Bloods page (ledger 15, 12 Dec): the old preferred value of 50 is not a flag. Only the lab's own range
// flags a result; with no lab range the usual range is used, as for every other marker, and never "High" by mistake.
// Run: node tests/ferritin-status.test.mjs
import * as B from '../js/bloods.js';
import { statusOf } from '../js/bloods-ui.js';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d !== '' ? '  — ' + JSON.stringify(d) : ''}`); };
const row = (si, lo, hi) => { const entry = { id: 'ferritin', unit: 'µg/L', si, at: Date.now() - 864e5, ...(lo != null ? { lo, hi } : {}) }; return { entry, marker: B.marker('ferritin'), ...B.assess(entry, 'female') }; };
const st = (...a) => statusOf(row(...a), 'female');
ok('40 with lab range 30–400: good, nothing to look at (50 is not a flag)', !st(40, 30, 400).need && st(40, 30, 400).word === 'Good', st(40, 30, 400));
ok('18 with lab range 30–400: Low, needs attention', st(18, 30, 400).need && st(18, 30, 400).word === 'Low');
ok('500 with lab range 30–400: High, needs attention', st(500, 30, 400).need && st(500, 30, 400).word === 'High');
// 13 Dec 2026 review (clinical.md missing range): with no lab range the usual range is information only, so the status
// is "Needs lab range" (never Low, High or Good, and nothing to act on).
ok('40 with no lab range: needs its lab range, not "High"', !st(40).need && st(40).word === 'Needs lab range', st(40));
ok('5 with no lab range: needs its lab range (not "Low" by the usual range)', !st(5).need && st(5).word === 'Needs lab range', st(5));
ok('300 with no lab range: needs its lab range (not "High" by the usual range)', !st(300).need && st(300).word === 'Needs lab range', st(300));
console.log(fail ? `ferritin-status: ${fail} of ${pass + fail} FAILED` : `ferritin-status: all ${pass} pass`);
process.exit(fail ? 1 : 0);
