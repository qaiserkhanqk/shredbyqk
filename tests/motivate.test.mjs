// The weekly promise, where they stand, the way back after days off. Run: node tests/motivate.test.mjs
import * as M from '../js/motivate.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const DAY = 864e5, at = (y, m, d, h = 18) => new Date(y, m - 1, d, h).getTime();
const MON = at(2026, 11, 23), WED = at(2026, 11, 25), SAT = at(2026, 11, 28), SUN = at(2026, 11, 29); // 23 Nov 2026 is a Monday
const sets = (...days) => days.map(t => ({ at: t, reps: 5, good: 5 }));
check('a week runs Monday to Sunday', new Date(M.weekStart(SUN)).getDay() === 1 && M.weekKey(SUN) === '2026-11-23' && M.weekKey(MON) === '2026-11-23' && M.weekKey(at(2026, 11, 30)) === '2026-11-30');
check('training days count once a day; demos do not count; classes and runs do', M.trainedDays({ sessions: [...sets(MON, MON + 60e3), { at: WED, demo: true }], classes: [{ at: WED }], run: { log: [{ at: SAT }] } }, SUN).length === 3);
const S = { profile: { startedAt: MON - 30 * DAY, weeklyGoal: 4 }, sessions: [] };
check('the weekly number is never asked: it is their usual one (3 if unknown)', M.targetFor(S, MON) === 4 && !M.isOwn(S, MON) && M.targetFor({ sessions: [] }, MON) === 3 && M.commitDue === undefined);
check('they can change it for one week; next week goes back to the usual', M.commit(S, 5, MON) === 5 && M.targetFor(S, SUN) === 5 && M.isOwn(S, WED) && M.targetFor(S, at(2026, 11, 30)) === 4 && M.commit(S, 4, MON) === 4);
let w = M.weekStatus(S, MON); check('Monday, nothing done: 0 of 4, on track', w.done === 0 && w.left === 4 && w.daysLeft === 7 && w.state === 'onTrack', JSON.stringify(w));
S.sessions = sets(MON, WED); w = M.weekStatus(S, WED);
check('Wednesday, 2 of 4 done: ahead, in their own numbers', w.done === 2 && w.state === 'ahead' && /2 of 4 done, 2 sessions to go/.test(w.text), w.text);
S.sessions = sets(MON); w = M.weekStatus(S, at(2026, 11, 27));
check('Friday, 1 of 4: tight (three left, three days left)', w.state === 'tight' && w.left === 3 && w.daysLeft === 3, JSON.stringify(w));
w = M.weekStatus(S, SAT); check('Saturday, 1 of 4: cannot all fit, so it asks for what still fits, with no guilt', w.state === 'short' && /2 sessions still fit/.test(w.text) && !/fail|lazy|excuse|behind|should have/i.test(w.text), w.text);
S.sessions = sets(MON, WED, at(2026, 11, 26), SAT); w = M.weekStatus(S, SUN);
check('4 of 4: "You kept your word this week."', w.state === 'kept' && /kept your word/.test(w.text) && w.pct === 100);
check('someone who never set a number still sees where they stand, against the usual 3', M.weekStatus({ sessions: [] }, MON).target === 3 && M.weekStatus({ sessions: [] }, MON).state === 'onTrack');
// weeks kept in a row
const K = { profile: { weeklyGoal: 3 }, commit: { '2026-11-16': 3, '2026-11-09': 2 }, sessions: sets(at(2026, 11, 16), at(2026, 11, 18), at(2026, 11, 20), at(2026, 11, 10), at(2026, 11, 12), at(2026, 11, 3)) };
check('weeks kept in a row: 2 (the week of 2 Nov had 1 of the usual 3)', M.weeksKept(K, WED) === 2, String(M.weeksKept(K, WED)));
// the way back
check('trained yesterday or never trained → no comeback card', M.comeback({ sessions: sets(SAT) }, SUN) === null && M.comeback({ sessions: [] }, SUN) === null);
const c3 = M.comeback({ sessions: sets(at(2026, 11, 25)) }, SUN), c8 = M.comeback({ sessions: sets(at(2026, 11, 21)) }, SUN), c20 = M.comeback({ sessions: sets(at(2026, 11, 9)) }, SUN);
check('4 days off: one short session puts the week back on track', c3.level === 1 && c3.daysOff === 4 && /One short session today/.test(c3.text));
check('a week off: the smallest step (10 minutes)', c8.level === 2 && /10 minutes/.test(c8.text) && /happens to everyone/.test(c8.text));
check('2+ weeks away: welcome back, starts lighter', c20.level === 3 && /Welcome back/.test(c20.text) && /start lighter/.test(c20.text));
const many = M.comeback({ sessions: sets(...Array.from({ length: 12 }, (_, i) => at(2026, 11, 1) - i * 2 * DAY)) }, SUN);
check('uses their own number: "You have 12 sessions behind you"', /You have 12 sessions behind you/.test(many.text), many.text);
check('no guilt, fear or invented statistics anywhere', [c3, c8, c20, many].every(c => !/lazy|fail|excuse|lose all|muscle loss|%|ashamed|disappoint/i.test(c.title + c.text)));
check('coach flag: a week with no training, or two missed promises', /No training for 8 days/.test(M.coachFlag({ sessions: sets(at(2026, 11, 21)) }, SUN)) && M.coachFlag({ sessions: sets(SAT), commit: { '2026-11-16': 4, '2026-11-09': 4 } }, SUN) === 'Missed their weekly promise two weeks running' && M.coachFlag({ sessions: sets(SAT) }, SUN) === null);
console.log(fails ? `${fails} FAILED` : 'motivate: all pass'); if (fails) process.exit(1);
