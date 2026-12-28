// 24 Dec 2026 (integration review): a waist measured elsewhere is offered in the Longevity forms. One direction only.
import { waistOffer } from '../js/lg-ui.js';
import { waistLog } from '../js/whtr.js';
let fail = 0; const check = (n, c, d = '') => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c ? '' : '  — ' + JSON.stringify(d)}`); if (!c) fail++; };
const NOW = Date.parse('2026-12-24T10:00:00Z'), DAY = 864e5;
const tape = (daysAgo, cm) => ({ id: 'waist', at: NOW - daysAgo * DAY, value: cm });
check('a waist from the last 30 days is offered with its date', JSON.stringify(waistOffer({ longevity: { tests: [tape(3, 84)] } }, NOW)) === JSON.stringify({ cm: 84, date: '2026-12-21' }), waistOffer({ longevity: { tests: [tape(3, 84)] } }, NOW));
check('an older waist is not offered', waistOffer({ longevity: { tests: [tape(45, 84)] } }, NOW) === null);
check('no waist, no offer', waistOffer({}, NOW) === null);
check('the newest reading wins', waistOffer({ longevity: { tests: [tape(20, 90), tape(2, 86)] }, scans: [{ at: NOW - 10 * DAY, waistCm: 88 }] }, NOW).cm === 86);
check('a waist typed on the private Longevity screen never reaches the shared log', waistLog({ lg: { fit: { waistCm: 99 }, metab: { waistCm: 99, waistDate: '2026-12-20' } } }).length === 0);
console.log(fail ? `${fail} FAILED` : 'lg-waist-offer: all pass'); process.exit(fail ? 1 : 0);
