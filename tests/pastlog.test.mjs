// Logging a workout on an earlier day (js/pastlog.js). Run: node tests/pastlog.test.mjs
import { canLog, setTimes, buildSets, insertSorted, lastBefore, dayKey } from '../js/pastlog.js';
import { LIB } from '../js/library.js';
import { nextFor } from '../js/progression.js';
import { overrideHolds } from '../js/worklog.js';

let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const D = 864e5, now = new Date(2026, 11, 5, 10, 0).getTime(), key = n => dayKey(now + n * D);

check('earlier days can be logged', canLog(key(-1), now) && canLog(key(-90), now));
check('today and future days cannot', !canLog(key(0), now) && !canLog(key(1), now) && !canLog(key(30), now));
check('nonsense dates cannot', !canLog('', now) && !canLog('2026-13-45x', now) && !canLog(undefined, now));
check('no times for a future day', setTimes([], key(2), 3, now) === null && buildSets([{ ex: 'squat', kg: 100, reps: 5 }], key(2), LIB, { now }).length === 0);

const t = setTimes([], key(-3), 3, now);
check('an empty day starts at 18:00, a minute apart', new Date(t[0]).getHours() === 18 && t[1] - t[0] === 60e3 && t.every(x => dayKey(x) === key(-3)));
const existing = [{ at: new Date(key(-3) + 'T19:30').getTime(), ex: 'squat', kg: 90, reps: 5 }];
const t2 = setTimes(existing, key(-3), 2, now);
check('"Add a set" goes after that day\'s last set', t2[0] === existing[0].at + 60e3 && dayKey(t2[1]) === key(-3));
const late = [{ at: new Date(key(-1) + 'T23:59:30').getTime(), ex: 'squat', kg: 90, reps: 5 }];
check('…and never spills into the next day', setTimes(late, key(-1), 5, now).every(x => dayKey(x) === key(-1)));

const rows = [{ ex: 'squat', kg: 100, reps: 5 }, { ex: 'squat', kg: '', reps: 0 }, { ex: 'pushUp', kg: '', reps: 12 }, { ex: 'nope', kg: 1, reps: 1 }, { ex: 'squat', kg: -5, reps: 5 }];
const sets = buildSets(rows, key(-4), LIB, { now, planDay: 0 });
check('rows without reps, unknown exercises and negative weights are skipped', sets.length === 2, JSON.stringify(sets));
check('sets have the normal shape with that day\'s date', sets[0].ex === 'squat' && sets[0].kg === 100 && sets[0].reps === 5 && sets[0].name === LIB.squat.name && sets[0].manual && sets[0].past && sets[0].planDay === 0 && dayKey(sets[0].at) === key(-4));
check('a blank weight saves as bodyweight (no kg)', !('kg' in sets[1]) && sets[1].reps === 12);

// Order: an old day goes before newer days, so progression still reads the newest day last.
const list = [{ at: now - 2 * D, ex: 'squat', kg: 100, reps: 5, target: 5 }, { at: now - 2 * D + 6e4, ex: 'squat', kg: 100, reps: 5, target: 5 }];
const before = nextFor(LIB.squat, list);
insertSorted(list, buildSets([{ ex: 'squat', kg: 60, reps: 3 }, { ex: 'squat', kg: 60, reps: 3 }], key(-6), LIB, { now }));
check('back-dated sets go in time order', list.every((s, i) => !i || list[i - 1].at <= s.at) && list[0].kg === 60);
check('…so today\'s suggested weight is unchanged', JSON.stringify(nextFor(LIB.squat, list)) === JSON.stringify(before), `${JSON.stringify(before)} vs ${JSON.stringify(nextFor(LIB.squat, list))}`);

// A weight set by hand yesterday holds through sets back-dated to before it.
const o = { kg: 110, at: now - D };
const l2 = [{ at: now - 5 * D, ex: 'squat', kg: 100, reps: 5 }];
check('a weight set by hand holds before', overrideHolds(o, l2, 'squat', now));
insertSorted(l2, buildSets([{ ex: 'squat', kg: 80, reps: 5 }], key(-3), LIB, { now }));
check('…and still holds after logging an older day', overrideHolds(o, l2, 'squat', now));
check('lastBefore reads the last working set before that day', JSON.stringify(lastBefore(l2, 'squat', key(-3))) === '{"kg":100,"reps":5}' && lastBefore(l2, 'squat', key(-6)) === null);

console.log(fails ? `pastlog: ${fails} FAILED` : 'pastlog: all pass');
process.exitCode = fails ? 1 : 0;
