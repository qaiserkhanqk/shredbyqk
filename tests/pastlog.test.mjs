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

// 29 Dec 2026: the weekly build-up reads every day in order, so an old day added later moved today's weight. It must not.
const { prescribe, walk } = await import('../js/loadplan.js');
const sc = { sets: 5, lo: 3, hi: 3 }, kgNow = l => prescribe('squat', LIB.squat, l, sc, { week: 1, now })?.kg;
const day = (n, kg, reps) => [0, 1, 2].map(i => ({ at: new Date(key(n) + 'T18:00').getTime() + i * 6e4, ex: 'squat', kg, reps, target: reps, manual: true, rir: 3 }));
const add = (l, n, kg, reps) => insertSorted([...l], buildSets([{ ex: 'squat', kg, reps }, { ex: 'squat', kg, reps }], key(n), LIB, { sessions: l, now }));
for (const [who, l] of [['a strong lifter', [...day(-10, 100, 5), ...day(-7, 100, 5)]], ['someone who jumped from 20 to 40 kg', [...day(-3, 20, 4), ...day(-2, 40, 3)]]])
  for (const [what, n, kg, reps] of [['light day before', -14, 20, 7], ['heavy day before', -14, 130, 5]]) check(`build-up, ${who}: an old ${what} leaves today at ${kgNow(l)} kg`, kgNow(l) > 0 && kgNow(add(l, n, kg, reps)) === kgNow(l), String(kgNow(add(l, n, kg, reps))));
const strong = [...day(-10, 100, 5), ...day(-7, 100, 5)];
check('…nor does one between two logged days', kgNow(add(strong, -8, 130, 5)) === kgNow(strong));
check('…but it is kept in the list, marked late', add(strong, -14, 20, 7).filter(s => s.late).length === 2);
const newest = add(strong, -1, 110, 5);
check('the newest day, logged the day after, still counts', !newest.some(s => s.late) && walk(newest, 'squat').at === newest[newest.length - 2].at);
check('a first old workout, with nothing newer, still counts', kgNow(add([], -4, 100, 5)) > 0);

// 29 Dec 2026: the planned % weeks (Get strong) and a meet countdown read earlier days as well. 347 went from 85 to 110 kg here.
const pctNow = l => [.75, .825, .9].map(pct => nextFor(LIB.squat, l, { scheme: { sets: 4, lo: 4, hi: 4 }, pct, week: 1 }).kg).join(' / ');
const steady = [...day(-9, 100, 4), ...day(-6, 100, 4), ...day(-2, 100, 4)], weights = l => `${pctNow(l)} | ${kgNow(l)}`;
const strip = l => l.map(({ late, ...x }) => x); // as 347 saved them: past, and no word about late
for (const [what, n, kg] of [['heavy day before', -12, 130], ['heavy day between', -8, 130], ['light day before', -12, 60], ['light day between', -4, 60]]) {
  const l = add(steady, n, kg, 4);
  check(`an old ${what}: the % weeks and the build-up stay at ${weights(steady)}`, weights(l) === weights(steady), weights(l));
  check(`…also when the old sets were saved before the app marked them`, weights(strip(l)) === weights(steady), weights(strip(l)));
}
check('a set logged on time is marked so, and still counts when newer days follow', (() => { const l = add([], -9, 100, 5); return l.every(s => s.late === false) && walk([...l, ...day(-2, 60, 5)], 'squat').max > walk(day(-2, 60, 5), 'squat').max; })());

// A new phone gets its history from the backup file, the only way back in: the server never sends sets to a phone. The app's
// own backupData, then the file, locked and unlocked, opened as a new phone opens it.
const { pack, unpack } = await import('../js/backup-file.js'), { readFileSync } = await import('node:fs');
const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), line = app.split('\n').find(x => x.startsWith('const backupData = '));
check('the app still builds its backup in one place', !!line);
const backupOf = S => new Function('S', 'owner', 'withoutHealth', 'localStorage', `${line}\nreturn backupData();`)(S, { exportOutside: () => ({}) }, x => x, {});
for (const [what, n, kg] of [['heavy', -12, 130], ['light', -12, 60]]) for (const password of [null, 'made-up-password-9'])
  for (const [who, list] of [['', add(steady, n, kg, 4)], [' from an older version', strip(add(steady, n, kg, 4))]]) {
    const text = await pack(backupOf({ profile: { name: 'Test' }, sessions: list, scans: [], checkins: [], plan: { days: [], time: '', place: '' } }), { password });
    const got = (await unpack(text, { password })).data.state.sessions;
    check(`${password ? 'locked' : 'plain'} backup${who}, old ${kg} kg ${what} day: the same weights on the new phone`, weights(got) === weights(steady) && JSON.stringify(got) === JSON.stringify(list), weights(got));
  }
// The one thing the server can change on a phone: a set another phone edited. It keeps the marks.
const adopt = /function adopt\([\s\S]*?\n}/.exec(readFileSync(new URL('../js/setsync.js', import.meta.url), 'utf8'))[0], l3 = add(steady, -12, 130, 4), one = l3.find(s => s.late);
new Function('S', 'x', `${adopt}\nreturn adopt(S, 'k', { reps: 4, kg: 135 }, new Map([['k', { list: 'sessions', src: x }]]));`)({ sessions: l3 }, one);
check('a set changed from another phone stays marked, and today stays the same', one.kg === 135 && one.late === true && one.past === true && weights(l3) === weights(steady), weights(l3));

// 29 Dec 2026: someone who trains without the phone enters Monday's and Wednesday's workouts on Thursday.
const thu = new Date(2026, 11, 31, 10).getTime(), MON = dayKey(thu - 3 * D), WED = dayKey(thu - D), five = { sets: 5, lo: 5, hi: 5 };
const enter = (l, k, kg, at = thu, ex = 'squat') => insertSorted([...l], buildSets(Array(5).fill({ ex, kg, reps: 5 }), k, LIB, { sessions: l, now: at }));
const three = (l, ex = 'squat') => [nextFor(LIB[ex], l, { scheme: five }).kg, nextFor(LIB[ex], l, { scheme: five, pct: .825, week: 2 }).kg, prescribe('squat', LIB.squat, l, five, { week: 1, now: thu })?.kg].join(' / ');
// As if each had been logged on its own day, with the target the app stores then.
const live = (m, w) => [[3, m], [1, w]].flatMap(([n, kg]) => Array.from({ length: 5 }, (_, i) => ({ at: new Date(dayKey(thu - n * D) + 'T18:00').getTime() + i * 6e4, ex: 'squat', kg, reps: 5, manual: true, target: 5 })));
for (const [m, w] of [[100, 105], [105, 100], [100, 100], [60, 100], [100, 60]]) {
  const a = three(enter(enter([], MON, m), WED, w)), b = three(enter(enter([], WED, w), MON, m));
  check(`Mon ${m}, Wed ${w}, entered on Thursday: the same either way round, ${a}`, a === b, b);
  check('…and all three plans give what they would if logged on the day', a === three(live(m, w)), three(live(m, w)));
}
const next = l => nextFor(LIB.squat, l, { scheme: five }).kg;
check('the next weight follows Wednesday: up after 100, and after 105', next(enter(enter([], WED, 100), MON, 60)) === 105 && next(enter(enter([], MON, 100), WED, 105)) === 110, `${next(enter(enter([], WED, 100), MON, 60))} ${next(enter(enter([], MON, 100), WED, 105))}`);
for (const wedFirst of [false, true]) { // ten weeks of it, doing what the app says: nobody is stuck
  let l = [], kg = 60; const seen = [];
  for (let w = 9; w >= 0; w--) { const at = thu - w * 7 * D, m = dayKey(at - 3 * D), we = dayKey(at - D); const pair = [[m, kg], [we, kg]]; for (const [k, x] of wedFirst ? pair.reverse() : pair) l = enter(l, k, x, at); kg = next(l); seen.push(kg); }
  check(`always logged on Thursday, ${wedFirst ? 'Wednesday' : 'Monday'} first: the weight keeps going up`, seen.every((x, i) => !i || x > seen[i - 1]), seen.join(' '));
}
{ // the weekly build-up for the same person: each month's hard week is not below the last month's
  let l = []; const hard = []; let kg = 60;
  for (let w = 0; w < 12; w++) { const at = thu - (11 - w) * 7 * D, week = w % 4 + 1; for (const n of [3, 1]) l = enter(l, dayKey(at - n * D), kg, at); if (week === 3) hard.push(kg);
    kg = prescribe('squat', LIB.squat, l, five, { week: (w + 1) % 4 + 1, now: at + 4 * D }).kg; }
  check('always logged on Thursday: the build-up still climbs month by month', hard.length === 3 && hard[1] > hard[0] && hard[2] > hard[1], hard.join(' '));
}
check('an older heavy day in the same sitting still does not raise today', three(enter(enter([], WED, 100), dayKey(thu - 12 * D), 130)) === three(enter([], WED, 100)));
check('nor does Monday when Wednesday was logged on the day', three(enter(live(100, 100).slice(5), MON, 130)) === three(live(100, 100).slice(5)));
check('missed reps are still a miss: 3 of 5 on both days takes the weight down', nextFor(LIB.squat, enter(enter([], MON, 100), WED, 100).map(x => ({ ...x, reps: 3 })), { scheme: five }).kg === 90);

// The first weight of a lift worked out from another one reads the last 28 days: a late heavy squat must not raise the first deadlift.
const { estimateStart, sourceMax } = await import('../js/startweight.js');
const firstDl = l => estimateStart('deadlift', { item: LIB.deadlift, allowed: true, sex: 'male', sessions: l, target: 5, now })?.kg;
check('first deadlift from the squat: the same after an old heavy squat day', firstDl(steady) > 0 && firstDl(add(steady, -12, 130, 4)) === firstDl(steady) && firstDl(strip(add(steady, -12, 130, 4))) === firstDl(steady), `${firstDl(steady)} ${firstDl(add(steady, -12, 130, 4))}`);
check('…and a newer heavy day does count', sourceMax('squat', { sessions: add(steady, -1, 110, 4), now }) > sourceMax('squat', { sessions: steady, now }));

console.log(fails ? `pastlog: ${fails} FAILED` : 'pastlog: all pass');
process.exitCode = fails ? 1 : 0;
