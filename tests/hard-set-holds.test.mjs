// QK, 31 Dec 2026: "hold the weight when only one rep was left". "Hard" on a set means about one rep left. The app added weight
// anyway: a test member's squat went from 20 to 100 kg in ten weeks, past sets she called hard.
import { nextFor } from '../js/progression.js';
import { LIB } from '../js/library.js';
let fail = 0, n = 0; const check = (name, ok, x = '') => { n++; if (!ok) { fail++; console.log('FAIL', name, JSON.stringify(x)); } };
const DAY = 864e5, NOW = Date.UTC(2026, 11, 31, 9);
const SQ = LIB.squat, CURL = LIB.lateralRaise;
const day = (ex, kg, reps, rirs, back = 3, target = reps) => rirs.map((rir, i) => ({ ex, kg, reps, rir, target, planSets: rirs.length, at: NOW - back * DAY + i * 3e5 }));
const fixed = { lo: 5, hi: 5, sets: 3 }, range = { lo: 8, hi: 12, sets: 3 };
const sq = (rirs, o = {}, kg = 60) => nextFor(SQ, day('squat', kg, 5, rirs), { unit: 'kg', now: NOW, scheme: fixed, ...o });
check('good sets still go up', sq([2.5, 2.5, 2.5]).kg > 60, sq([2.5, 2.5, 2.5]));
check('no answer still goes up', sq([undefined, undefined, undefined]).kg > 60);
check('hard on the last set: same weight', sq([2.5, 2.5, 1]).kg === 60 && sq([2.5, 2.5, 1]).action === 'same', sq([2.5, 2.5, 1]));
check('hard on the first set only: same weight', sq([1, 2.5, 2.5]).kg === 60);
check('hard on every set: same weight and same reps', sq([1, 1, 1]).kg === 60 && sq([1, 1, 1]).reps === 5);
check('max still holds', sq([2.5, 2.5, 0]).kg === 60);
check('easy sets still jump', sq([4, 4, 4]).kg > 60);
check('the reason is said in plain words', /about one rep left/i.test(sq([1, 1, 1]).why), sq([1, 1, 1]).why);
check('beginners too', sq([2.5, 2.5, 1], { beginner: true }).kg === 60);
const c = r => nextFor(CURL, day('lateralRaise', 10, 12, r), { unit: 'kg', now: NOW, scheme: range });
check('small lifts: top of the range but hard, same weight at the top reps', c([1, 1, 1]).kg === 10 && c([1, 1, 1]).reps === 12, c([1, 1, 1]));
check('small lifts: top of the range and good, up', c([2.5, 2.5, 2.5]).kg > 10);
const again = [...day('squat', 60, 5, [1, 1, 1], 6), ...day('squat', 60, 5, [2.5, 2.5, 2.5], 3)];
check('once the same weight feels good, it goes up', nextFor(SQ, again, { unit: 'kg', now: NOW, scheme: fixed }).kg > 60);
const missed = nextFor(SQ, day('squat', 60, 4, [1, 1, 1], 3, 5), { unit: 'kg', now: NOW, scheme: fixed });
check('missed reps keep their own rule', missed.kg === 60 && /Missed/.test(missed.why), missed);
console.log(fail ? `${fail} of ${n} FAILED` : `hard-set-holds: ${n} checks passed`); process.exit(fail ? 1 : 0);
