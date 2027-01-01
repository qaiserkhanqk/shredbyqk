// 31 Dec 2026: a tape reading is dated by day and stored as noon. The old check ("no later than now + 24 hours") let a
// waist dated TOMORROW through from noon onwards. The rule is the member's calendar day, whatever the hour.
import { waistOffer } from '../js/lg-ui.js';
import { newestWaist } from '../js/whtr.js';
let fail = 0; const check = (n, c, d = '') => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c ? '' : '  — ' + JSON.stringify(d)}`); if (!c) fail++; };
const at = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime(), day = d => { const x = new Date(2026, 11, d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const metab = d => ({ lg: { metab: { waistCm: 91, waistDate: day(d) } } }), log = d => ({ longevity: { tests: [{ id: 'waist', at: at(d, 12), value: 91 }] } });
for (const [h, m] of [[0, 5], [9, 0], [12, 1], [15, 0], [23, 55]]) {
  const now = at(31, h, m), t = `${h}:${String(m).padStart(2, '0')}`;
  check(`${t}: today's waist is offered`, waistOffer(metab(31), now)?.date === day(31), waistOffer(metab(31), now));
  check(`${t}: tomorrow's waist is not offered`, waistOffer(metab(32), now) === null, waistOffer(metab(32), now));
  check(`${t}: tomorrow's does not hide the last real one`, waistOffer({ ...metab(32), ...log(20) }, now)?.date === day(20), waistOffer({ ...metab(32), ...log(20) }, now));
  check(`${t}: the tape log keeps today and leaves out tomorrow`, newestWaist(log(31), now)?.cm === 91 && newestWaist(log(32), now) === null, newestWaist(log(32), now));
  check(`${t}: 30 days ago is offered, 31 is not`, waistOffer(metab(1), now)?.date === day(1) && waistOffer(metab(0), now) === null, [waistOffer(metab(1), now), waistOffer(metab(0), now)]);
}
if (fail) { console.error(`${fail} failed`); process.exit(1); } console.log('all passed');
