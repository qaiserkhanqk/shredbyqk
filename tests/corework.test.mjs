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
ok('the lifts stay first, unchanged', JSON.stringify(a.slice(0, 2)) === JSON.stringify(day));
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
const sets = withCore(day, { lib: LIB }).slice(2).reduce((t, x) => t + x[1], 0);
ok('finisher is 8 sets at most', sets <= 8, sets);
console.log(fail ? `corework: ${fail} FAILED, ${pass} passed` : `corework: all ${pass} pass`);
if (fail) process.exit(1);
