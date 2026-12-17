// Month and year picker for the day calendars (js/calpick.js).
import * as C from '../js/calpick.js';
let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };
// A fake tapped element: closest() returns itself, dataset holds the data-* values.
const el = (ds, disabled = false) => ({ dataset: ds, disabled, closest() { return this; } });
const NOW = new Date(2026, 11, 5, 18).getTime();

const dec = C.monthDays(2026, 11);
check('December 2026: one blank (starts Tuesday), 31 days', dec[0] === null && dec[1].key === '2026-12-01' && dec.filter(Boolean).length === 31);
check('February 2028 has 29 days', C.monthDays(2028, 1).filter(Boolean).length === 29);
let st = C.start('2026-12-05');
check('start: the month of the day given, month view', st.view === 'month' && st.y === 2026 && st.m === 11);
st = C.tap(st, el({ cpnav: '-1' })).state; st = C.tap(st, el({ cpnav: '-1' })).state; st = C.tap(st, el({ cpnav: '-1' })).state;
check('three months back from December 2026 is September', st.y === 2026 && st.m === 8, JSON.stringify(st));
st = C.tap(C.start('2026-01-10'), el({ cpnav: '-1' })).state;
check('back from January crosses into December of the year before', st.y === 2025 && st.m === 11);
st = C.tap(st, el({ cpview: 'year' })).state;
check('the title opens the year view', st.view === 'year' && st.y === 2025);
st = C.tap(st, el({ cpnav: '-1' })).state;
check('‹ in the year view goes back a year', st.y === 2024 && st.view === 'year');
st = C.tap(st, el({ cpmonth: '2024-3' })).state;
check('a small month opens that month', st.view === 'month' && st.y === 2024 && st.m === 3);
check('a day is picked', C.tap(st, el({ cpday: '2024-04-17' })).pick === '2024-04-17');
check('disabled days and stray taps do nothing', C.tap(st, el({ cpday: '2027-01-01' }, true)) === null && C.tap(st, { closest: () => null }) === null);

const html = C.render(C.start('2026-12-05'), { sel: '2026-12-02', today: '2026-12-05', marks: new Set(['2026-12-02', '2026-12-03']), max: '2026-12-12' });
check('month view: marked days, today, selected, days after max disabled', /data-cpday="2026-12-02"[^>]*/.test(html) && /cp-d on now|cp-d on sel/.test(html) && /class="cp-d now"/.test(html) && /data-cpday="2026-12-13" disabled/.test(html) && !/data-cpday="2026-12-12" disabled/.test(html));
const yr = C.render({ view: 'year', y: 2026 }, { marks: new Set(['2026-12-02']), max: '2026-12-12', markLabel: 'trained' });
check('year view: 12 small months, a month with marks says how many', (yr.match(/cp-mini/g) || []).length === 12 && /December 2026, 1 day trained/.test(yr));
check('year view: a month wholly after max is disabled', /data-cpmonth="2027-0" disabled/.test(C.render({ view: 'year', y: 2027 }, { max: '2026-12-12' })));
check('daysAgo: today 0, yesterday 1, tomorrow −1, 3 months back about 90', C.daysAgo('2026-12-05', NOW) === 0 && C.daysAgo('2026-12-04', NOW) === 1 && C.daysAgo('2026-12-06', NOW) === -1 && C.daysAgo('2026-09-05', NOW) === 91);
if (fail) { console.log(`${fail} FAILED`); process.exit(1); }
console.log('calpick: all pass');
