// Core finisher (js/corework.js), QK 14 Dec 2026: McGill Big 3 + one abs exercise on every gym day.
// Run: node tests/corework.test.mjs
import { withCore, BIG3, ABS } from '../js/corework.js';
import { LIBRARY } from '../js/library.js';
let pass = 0, fail = 0;
const ok = (n, c, g) => { if (c) pass++; else { fail++; console.log('FAIL', n, JSON.stringify(g ?? '')); } };
const LIB = Object.fromEntries(LIBRARY.map(x => [x.id, x]));
const day = [['squat', 3, '5', 180], ['benchPress', 3, '5', 180]];
const ids = xs => xs.map(x => x[0]);
for (const it of [...BIG3, ...ABS, ['sidePlankKnee']]) ok(`library has ${it[0]}`, !!LIB[it[0]]);
const a = withCore(day, { dayIndex: 0, lib: LIB });
// 29 Dec 2026, QK: "the McGill's big three should be in the start". Was: the lifts first, the Big 3 after them.
ok('the Big 3 opens the session', ids(a).slice(0, 3).join() === 'mcgillCurlUp,sidePlank,birdDog', ids(a));
ok('the lifts follow, unchanged and in order', JSON.stringify(a.slice(3, 5)) === JSON.stringify(day), ids(a));
ok('abs stay last', ABS.some(x => x[0] === ids(a).at(-1)), ids(a));
const own = withCore([...day, ['birdDog', 3, '8/side', 30]], { lib: LIB });
ok("a day's own bird dog moves to the front with its own sets", ids(own).indexOf('birdDog') === 2 && own[2][1] === 3, own);
ok('Big 3 added', ['mcgillCurlUp', 'sidePlank', 'birdDog'].every(id => ids(a).includes(id)), ids(a));
ok('one abs exercise', ids(a).filter(id => ['legRaise', 'crunch', 'russianTwist'].includes(id)).length === 1, ids(a));
ok('abs rotate over three days', new Set([0, 1, 2].map(i => ids(withCore(day, { dayIndex: i, lib: LIB })).at(-1))).size === 3);
ok('input not changed', day.length === 2);
const has = withCore([...day, ['birdDog', 3, '8/side', 30], ['sidePlankKnee', 2, '20s', 30], ['crunch', 3, '20', 30]], { lib: LIB });
ok('no second bird dog or side plank, no second abs exercise', ids(has).filter(i => i === 'birdDog').length === 1 && !ids(has).includes('sidePlank') && ids(has).filter(i => ['legRaise', 'crunch', 'russianTwist'].includes(i)).length === 1, ids(has));
const p = withCore(day, { pregnant: true, lib: LIB });
ok('pregnancy: no curl-up, crunch, leg raise or twist', !ids(p).some(i => ['mcgillCurlUp', 'crunch', 'legRaise', 'russianTwist'].includes(i)), ids(p));
ok('pregnancy: knee side plank and bird dog', ids(p).includes('sidePlankKnee') && ids(p).includes('birdDog'), ids(p));
ok('empty day stays empty', withCore([], {}).length === 0);
const sets = withCore(day, { lib: LIB }).filter(x => !ids(day).includes(x[0])).reduce((t, x) => t + x[1], 0);
ok('finisher is 8 sets at most', sets <= 8, sets);
// 29 Dec 2026: the Big 3 comes first but is never treated as the main lift.
const { fitTo, mainTwo } = await import('../js/warmup.js'), { rescue } = await import('../js/personal.js');
const full = withCore([['squat', 4, '5', 180], ['benchPress', 4, '5', 180], ['legPress', 3, '10', 120], ['lateralRaise', 3, '12', 60]], { lib: LIB });
ok('main lifts are the first two lifts, not the Big 3', mainTwo(full).join() === 'squat,benchPress', mainTwo(full));
for (const m of [60, 45, 35]) { const f = fitTo(full, m, 6, LIB).items; ok(`a ${m}-minute cap keeps squat and bench`, ['squat', 'benchPress'].every(id => ids(f).includes(id)), f); }
ok('a core-only day still keeps something under a short cap', fitTo(withCore([['birdDog', 3, '8/side', 30]], { lib: LIB }), 6, 0, LIB).items.length > 0);
const res = rescue(full, withCore([['deadlift', 3, '5', 180]], { lib: LIB }), LIB, { maxMinutes: 200 });
ok('a catch-up lift goes after the Big 3 and the main lifts', ids(res.items).indexOf('deadlift') > ids(res.items).indexOf('benchPress') && ids(res.items)[0] === 'mcgillCurlUp', ids(res.items));
// 29 Dec 2026: seen on screen as 12 curl-ups with "as many good reps as you can". They are 6 slow holds, never near failure.
{ const { fitItem } = await import('../js/reprange.js'), { bwTarget } = await import('../js/personal.js'), { lastSetRule } = await import('../js/worklog.js');
  for (const it of BIG3) { ok(`${it[0]} keeps its planned reps`, fitItem(it, LIB)[2] === it[2], fitItem(it, LIB)); ok(`${it[0]} is never near failure`, lastSetRule(LIB[it[0]], {}).mode === 'reserve' && !lastSetRule(LIB[it[0]], {}).failureOk); }
  const D = 864e5, now = 1.8e12, log = [0, 1].map(i => ({ ex: 'mcgillCurlUp', at: now - 2 * D + i, reps: 6 }));
  ok('no extra curl-ups are added each week', bwTarget(log, 'mcgillCurlUp', { sets: 2, lo: 6, hi: 6 }, { now }) === null);
  ok('a glute bridge still gets bodyweight reps', fitItem(['gluteBridge', 3, '6', 60], LIB)[2] === '12-20'); }
console.log(fail ? `corework: ${fail} FAILED, ${pass} passed` : `corework: all ${pass} pass`);
if (fail) process.exit(1);
