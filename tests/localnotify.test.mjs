// Shared local reminders (js/localnotify.js, feature-flow comparison 2026-12-06 fix #6).
// Run: node tests/localnotify.test.mjs
import * as L from '../js/localnotify.js';

let fails = 0;
const check = (name, ok, extra = '') => { if (!ok) { fails++; console.log('FAIL', name, extra); } };
const DAY = 864e5, now = new Date(2026, 11, 7, 12, 0).getTime(); // Mon 7 Dec 2026, noon

// Channels never overlap each other or rehab (8100–8139) and the rest timer (7001).
const ranges = Object.entries(L.CHANNELS).map(([k, c]) => [k, c.base, c.base + c.max - 1]).concat([['rehab', 8100, 8139], ['rest', 7001, 7001]]);
for (const a of ranges) for (const b of ranges) if (a !== b) check(`ids of ${a[0]} and ${b[0]} don't overlap`, a[2] < b[1] || b[2] < a[1]);

// planChannel: future only, soonest first, capped, fixed ids.
const many = Array.from({ length: 30 }, (_, i) => ({ key: 'k' + i, at: now + (30 - i) * 3600e3, title: 't', body: 'b' })).concat([{ key: 'past', at: now - 1 }]);
const pl = L.planChannel('combine', many, now);
check('a channel never schedules more than its block', pl.length === L.CHANNELS.combine.max);
check('soonest first with ids from the base', pl[0].at < pl[1].at && pl[0].id === 8270 && pl[1].id === 8271);
check('past items are dropped', !L.planChannel('mind', many, now).some(x => x.key === 'past'));
let threw = false; try { L.planChannel('nope', [], now); } catch { threw = true; }
check('an unknown channel is refused', threw);

// Nutrition check-in: 09:00 on the day.
const ci = L.checkinPlan(now + 3 * DAY);
check('check-in reminder at 09:00 on its day', ci.length === 1 && new Date(ci[0].at).getHours() === 9 && new Date(ci[0].at).getDate() === 10, JSON.stringify(ci));
check('no check-in reminder when reminders are off', L.checkinPlan(now + DAY, { off: true }).length === 0);
check('no check-in reminder with nothing to count from', L.checkinPlan(null).length === 0);

// Sukoon: daily at her time, skipping today once done.
const mp = L.mindPlan({ on: true, time: '21:30' }, { now });
check('a daily Sukoon reminder for 7 days at her time', mp.length === 7 && mp.every(x => new Date(x.at).getHours() === 21 && new Date(x.at).getMinutes() === 30));
check('today is skipped once a session is done today', L.mindPlan({ on: true, time: '21:30' }, { now, doneToday: true }).length === 6);
check('no Sukoon reminder when it is off or the time is not valid', !L.mindPlan({ on: false, time: '21:30' }, { now }).length && !L.mindPlan({ on: true, time: '9pm' }, { now }).length);
check('one reminder per day, each its own key', new Set(mp.map(x => x.key)).size === 7);

// Brain: only between blocks, on the booster date at 10:00.
check('no brain reminder during a block', L.brainPlan({ phase: 'block', due: true }).length === 0);
const bp = L.brainPlan({ phase: 'maintain', nextAt: now + 30 * DAY });
check('booster reminder at 10:00 on its start date', bp.length === 1 && new Date(bp[0].at).getHours() === 10);

// Combine: 28 days after the last test.
const cb = { ready: true, results: { cmj: {} }, history: { cmj: [{ at: now - 2 * DAY }, { at: now }] } };
const cp = L.combinePlan(cb);
check('re-test reminder 28 days after the last test, at 17:00', cp.length === 1 && Math.round((new Date(cp[0].at).setHours(0) - new Date(now).setHours(0)) / DAY) === 28 && new Date(cp[0].at).getHours() === 17, JSON.stringify(cp));
check('no re-test reminder before any test', L.combinePlan({ ready: true, results: {}, history: {} }).length === 0);

// Cycle: occurrences from cycle/reminders.js schedule() become items with neutral text.
const cy = L.cyclePlan([{ id: 'r1', date: '2026-12-09', mins: 20 * 60 + 15 }], () => ({ title: 'Shred by QK', body: 'You have a check-in.' }));
check('cycle occurrence becomes a reminder at its local date and time', cy.length === 1 && new Date(cy[0].at).getDate() === 9 && new Date(cy[0].at).getHours() === 20 && new Date(cy[0].at).getMinutes() === 15);
check('cycle lock-screen text is what the cycle module gave (neutral by default)', cy[0].body === 'You have a check-in.' && !/period/i.test(cy[0].title));

// Wording: reminders never promise results.
const words = [...ci, ...mp, ...bp, ...cp].map(x => x.title + ' ' + x.body).join(' ');
check('reminder text makes no health claims', !/\b(cure|treat|prevent|heal|guarantee|protect)/i.test(words), words);

// Web/Node with no Capacitor: syncChannel does nothing and says so.
check('syncChannel is a no-op without the native app', (await L.syncChannel('mind', mp)) === false);

console.log(fails ? `${fails} FAILED` : 'localnotify: all pass'); process.exit(fails ? 1 : 0);
