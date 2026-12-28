// Bedtime reminder (js/reminders.js bedSchedule). Run: node tests/bedtime-reminder.test.mjs
import fs from 'node:fs';
import { BED, BED_ID_BASE, BED_MAX, usualBedtime, bedtimeFor, bedSchedule, bedNote, noBedReminder, faithWindows, faithShift, TRAIN_ID_BASE, TRAIN_MAX } from '../js/reminders.js';
import { nights, regularity } from '../js/sleep-core.js';
import { CHANNELS } from '../js/localnotify.js';
import { ALL_IDS } from '../js/mealremind.js';

let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d !== '' ? '  — ' + JSON.stringify(d) : ''}`); };
const at = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime(), now = at(27, 18);
const mk = (remind, notify) => ({ profile: { notify }, sleepLog: { nights: {}, remind } });
const hm = t => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const plan = (time, o = {}) => bedSchedule(mk({ on: true, time }), { now, ...o });

check('off until turned on', [{}, { sleepLog: { nights: {} } }, mk(undefined), mk({ on: false, time: '22:30' })].every(S => bedSchedule(S, { now, usual: '22:30' }).length === 0));
check('on with no known bedtime: nothing scheduled, and the page asks for it', bedSchedule(mk({ on: true }), { now }).length === 0 && bedNote(mk({ on: true })) === 'Add your usual bedtime.');
const p = plan('22:30');
check('one a night for a week, 30 minutes before', p.length === 7 && p.every((x, i) => x.at === at(27 + i, 22)), p.map(x => new Date(x.at).toString()));
check('its own ids', p.map(x => x.id).join() === Array.from({ length: BED_MAX }, (_, i) => BED_ID_BASE + i).join());
const taken = [7001, 7150, 7210, ...ALL_IDS, ...Array.from({ length: TRAIN_MAX }, (_, i) => TRAIN_ID_BASE + i), ...Array.from({ length: 40 }, (_, i) => 8100 + i), ...Object.values(CHANNELS).flatMap(c => Array.from({ length: c.max }, (_, i) => c.base + i))];
check('no id is used elsewhere', p.every(x => !taken.includes(x.id)));
check('tonight is left out once its time has passed', plan('22:30', { now: at(27, 22, 5) })[0].at === at(28, 22));
check('23:30 is kept before quiet hours: 22:45', hm(plan('23:45')[0].at) === '22:45' && hm(plan('23:30')[0].at) === '22:45');
check('00:30 goes out the evening before, at 22:45', plan('00:30')[0].at === at(27, 22, 45), new Date(plan('00:30')[0]?.at).toString());
check('02:00 has none, and the page says why', plan('02:00').length === 0 && noBedReminder('02:00') && /quiet/.test(bedNote(mk({ on: true, time: '02:00' }))));
check('a day sleeper gets theirs', hm(plan('09:30')[0].at) === '09:00');
for (let m = 0; m < 1440; m += 5) { const t = `${String(m / 60 | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const bad = plan(t).find(x => { const d = new Date(x.at), q = d.getHours() * 60 + d.getMinutes(); return q >= 1380 || q < 480; }); if (bad) check(`never in quiet hours (${t})`, false, hm(bad.at)); }
check('no time of day lands in quiet hours', true);
check('notifications off, or a chosen pause: none, so pending ones are cancelled', bedSchedule(mk({ on: true, time: '22:30' }, 'off'), { now }).length === 0 && plan('22:30', { held: true }).length === 0);

// Prayer windows: isha at 21:50, so a 22:00 reminder waits until 22:10.
const isha = m => t => faithShift(t, faithWindows({ isha: new Date(new Date(t).setHours(21, m, 0, 0)) })).at;
check('moved to the end of a prayer window', hm(plan('22:30', { shift: isha(50) })[0].at) === '22:10');
check('a move into quiet hours means none that night', plan('23:15', { shift: t => t + 30 * 60e3 }).length === 0);
check('a move past bedtime means none that night', plan('21:00', { shift: t => t + 45 * 60e3 }).length === 0);

// The usual bedtime from the nights on the Sleep screen.
const S = (beds) => ({ profile: {}, sleepLog: { nights: Object.fromEntries(beds.map((b, i) => [`2026-12-${String(27 - i).padStart(2, '0')}`, { sleepH: 7, at: at(27 - i, 9), bed: b, wake: '07:30' }])) } });
const usual = beds => usualBedtime(regularity(nights(S(beds), { now, days: BED.nights })));
check('worked out across midnight', usual(['23:50', '00:10', '23:55', '00:05']) === '00:00', usual(['23:50', '00:10', '23:55', '00:05']));
check('too few nights, or very uneven ones: not known, so it is asked', usual(['23:00', '23:00']) === null && usual(['21:00', '03:00', '23:00', '05:00', '20:00']) === null && usualBedtime(null) === null);
check('a typed time wins; a bad one is ignored', bedtimeFor(mk({ time: '22:00' }), '23:00') === '22:00' && bedtimeFor(mk({ time: '99:00' }), '23:00') === '23:00' && bedtimeFor(mk({}), null) === null);
check('the usual one is used without asking', bedSchedule(mk({ on: true }), { now, usual: '22:30' })[0].at === at(27, 22));

check('the web can find one that just fell due', bedSchedule(mk({ on: true, time: '22:30' }), { now: at(27, 22, 10), from: at(27, 21, 40) })[0].at === at(27, 22));
check('calm words, no guilt', p.every(x => !/should|must|late|enough|miss|fail|debt|poor/i.test(x.title + x.body)));
check('the note matches what is scheduled', bedNote(mk({ on: true, time: '22:30' })) === 'Around 22:00.' && bedNote(mk({ on: true, time: '00:30' })) === 'Around 22:45.' && bedNote(mk({ on: false, time: '22:30' })) === '');

const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const fn = app.slice(app.indexOf('async function syncBedReminder'), app.indexOf('const minOfNow'));
check('app: cancels its whole block before scheduling, with lock-screen words', fn.indexOf('LN.cancel') > 0 && fn.indexOf('LN.cancel') < fn.indexOf('LN.schedule') && /LNX\.lockText/.test(fn) && /shift: faithShiftAt/.test(fn));
const card = html.slice(html.indexOf('id="remindersCard"'), html.indexOf('id="memberCard"'));
check('page: an unticked switch on the Reminders page, the time hidden until it is on', /<input type="checkbox" id="bedRemindOn">/.test(card) && /id="bedRemindTime" hidden/.test(card));

if (fails) { console.log(`${fails} FAILED`); process.exit(1); }
console.log('bedtime-reminder: all pass');
