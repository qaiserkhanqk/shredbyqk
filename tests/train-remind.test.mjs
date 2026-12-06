// Training-day local notifications (A-to-Z #2): schedule, quiet hours, and the stop after 2 ignored reminders.
import { upcomingTraining, missesInRow, remindAt, TRAIN_ID_BASE, MISS_LIMIT } from '../js/reminders.js';
let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };
const mon9 = new Date(2026, 11, 7, 9, 0).getTime(); // Monday 7 Dec 2026, 09:00
const plan = { days: [1, 3, 5], time: '18:00' };
const up = upcomingTraining(plan, { now: mon9 });
check('only the next 2 training days are scheduled (Mon, Wed), so ignored reminders stop on their own', up.length === 2 && new Date(up[1].at).getDay() === 3, JSON.stringify(up));
check('one miss so far: only the next one', upcomingTraining(plan, { now: mon9, misses: 1 }).length === 1);
check('30 minutes before the planned time', new Date(up[0].at).getHours() === 17 && new Date(up[0].at).getMinutes() === 30);
check('ids are distinct and in range', new Set(up.map(x => x.id)).size === 2 && up.every(x => x.id >= TRAIN_ID_BASE && x.id < TRAIN_ID_BASE + 7));
check('trained today: no reminder today (Wed and Fri instead)', (x => x.length === 2 && new Date(x[0].at).getDay() === 3)(upcomingTraining(plan, { now: mon9, trainedToday: true })));
check('already past today\'s time: none today', new Date(upcomingTraining(plan, { now: new Date(2026, 11, 7, 17, 45).getTime() })[0].at).getDay() === 3);
check('an 08:15 plan: reminder moves to 08:00', new Date(remindAt({ days: [1], time: '08:15' }, mon9)).getHours() === 8);
check('quiet hours: a 07:00 plan (06:30 reminder) is not scheduled', remindAt({ days: [1], time: '07:00' }, mon9) === null && upcomingTraining({ days: [1, 3], time: '07:00' }, { now: mon9 - 9 * 3600e3 }).length === 0);
check('no days planned: nothing', upcomingTraining({ days: [] }, { now: mon9 }).length === 0);
// Misses: plan Mon/Wed/Fri, reminders on since 1 Dec. Now is Mon 7 Dec.
const since = new Date(2026, 11, 1, 8).getTime();
const k = (d) => new Date(2026, 11, d).toDateString();
check('trained on Fri: no misses', missesInRow(plan, { trainedDays: new Set([k(4)]), since, now: mon9 }) === 0);
check('missed Fri, trained Wed: one miss', missesInRow(plan, { trainedDays: new Set([k(2)]), since, now: mon9 }) === 1);
check('missed Fri and Wed: two misses, scheduling stops', missesInRow(plan, { trainedDays: new Set(), since, now: mon9 }) === MISS_LIMIT && upcomingTraining(plan, { now: mon9, misses: MISS_LIMIT }).length === 0);
check('days before reminders were turned on don\'t count', missesInRow(plan, { trainedDays: new Set(), since: new Date(2026, 11, 5, 9).getTime(), now: mon9 }) === 0);
if (fail) { console.log(`${fail} FAILED`); process.exit(1); }
console.log('train-remind: all pass');
