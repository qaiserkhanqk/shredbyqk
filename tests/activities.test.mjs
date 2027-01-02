// More activities, adding one by hand, and the steps and heart rate of one activity (js/outside.js, js/acts.js; 1 Jan 2027).
// Run: TZ=Asia/Dubai node tests/activities.test.mjs
import * as O from '../js/outside.js';
import * as A from '../js/acts.js';
import { MUSCLES } from '../js/history.js';
let pass = 0, fail = 0; const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c ? '' : '  — ' + JSON.stringify(got)}`); };
const M = 60e3, H = 60 * M, now = new Date('2027-01-01T20:00:00').getTime(), at = (h, m = 0) => new Date(2027, 0, 1, h, m).getTime();
const raw = (activityRaw, activity = 'other', x = {}) => O.normalise([{ activity, activityRaw, start: at(9), end: at(10), mins: 60, sourceName: 'Apple Watch', ...x }], { now })[0];
// Kinds. The numbers are Apple's own list (HKWorkout.h).
ok('Apple kinds the phone called "other" get their own name', raw(33).label === 'Recovery session' && raw(17).label === 'Horse riding' && raw(61).label === 'Skiing' && raw(45).label === 'Water sport' && raw(7).label === 'Bowling', [33, 17, 61, 45, 7].map(n => raw(n).label));
ok('stretching is no longer called yoga, and skipping is no longer a circuit', raw(62, 'yoga').activity === 'stretching' && raw(64, 'hiit').activity === 'skipping' && raw(57, 'yoga').activity === 'yoga');
ok('an unknown number keeps the phone\'s own name', raw(9999, 'football').activity === 'football' && raw(undefined, 'running').activity === 'running');
ok('physical therapy can be picked', O.ACTIVITIES.physio.label === 'Physical therapy');
ok('recovery kinds load no muscle and claim no calories', ['physio', 'recovery', 'massage', 'breathing'].every(a => !Object.keys(O.muscleLoad({ activity: a, mins: 120 })).length && O.burnOf({ activity: a, mins: 60 }, 80) === null));
ok('every kind has a label and known muscles', Object.values(O.ACTIVITIES).every(a => a.label && Object.keys(a.muscles).every(m => MUSCLES.includes(m))));
ok('a day with only a recovery kind has no calorie number', O.dayBurn([{ activity: 'physio', mins: 45, start: at(9) }], '2027-01-01', 80) === null);
// By hand.
{ const S = {}; const e = A.logActivity(S, { activity: 'physio', start: at(11), mins: 45, now });
  ok('one added by hand is listed with the watch ones', A.activities(S, { now }).length === 1 && A.activities(S, { now })[0].label === 'Physical therapy' && A.activities(S, { now })[0].hand === true, A.activities(S, { now }));
  ok('a walk added by hand is the same walk the app already knows', !!A.logActivity(S, { activity: 'walking', start: at(7), mins: 30, now }) && A.walks(S, { now }).length === 1 && A.activities(S, { now }).filter(x => x.activity === 'walking').length === 1);
  ok('other kinds are never counted as walks', A.walks(S, { now }).length === 1);
  S.outside = [{ id: 'x', activity: 'walking', label: 'Walk', start: at(7, 2), end: at(7, 31), mins: 29, source: 'Apple Watch' }, { id: 'y', activity: 'football', label: 'Football', start: at(16), end: at(17), mins: 60, source: 'Apple Watch' }];
  ok('the watch saw the same walk: shown once', A.activities(S, { now }).filter(x => x.activity === 'walking').length === 1);
  A.logActivity(S, { activity: 'football', start: at(16, 5), mins: 55, now });
  ok('the watch saw the same match: shown once, the watch copy', A.activities(S, { now }).filter(x => x.activity === 'football').length === 1 && !A.activities(S, { now }).find(x => x.activity === 'football').hand);
  ok('nonsense is refused', [{ activity: 'nope' }, { mins: 0 }, { mins: 2000 }, { start: now + H }, { start: NaN }].every(x => A.logActivity(S, { activity: 'football', start: at(9), mins: 30, now, ...x }) === null));
  ok('it can be removed, a walk too', A.removeActivity(S, `log:${e.id}`, now) && !A.activities(S, { now }).some(x => x.activity === 'physio'));
  const S2 = {}; A.logActivity(S2, { activity: 'walking', start: at(7), mins: 30, now }); A.removeActivity(S2, A.activities(S2, { now })[0].id, now); ok('a removed walk is gone', A.activities(S2, { now }).length === 0);
  ok('reading the list changes nothing in Apple\'s own list', S.outside.length === 2 && S.outside.every(x => !x.hand)); }
// Steps and heart rate for one activity.
{ const w = { start: at(9), end: at(9, 45), mins: 45 }, st = (a, b, v, model) => ({ type: 'steps', start: a, end: b, value: v, source: { name: model, model } });
  ok('steps: only the part inside the activity', O.stepsIn([st(at(8, 50), at(9, 10), 2000, 'Watch'), st(at(9, 10), at(9, 45), 3000, 'Watch')], w) === 4000, O.stepsIn([st(at(8, 50), at(9, 10), 2000, 'Watch'), st(at(9, 10), at(9, 45), 3000, 'Watch')], w));
  ok('phone and watch counted the same steps: the fuller one, never the sum', O.stepsIn([st(at(9), at(9, 45), 3900, 'Watch'), st(at(9), at(9, 45), 3100, 'iPhone')], w) === 3900);
  ok('no steps read: nothing, never 0', O.stepsIn([], w) === null);
  const hr = Array.from({ length: 45 }, (_, i) => ({ type: 'heart_rate', start: at(9, i), end: at(9, i), value: i < 30 ? 115 : 150 })), f = O.heartIn(hr, w, { age: 40 }); // max 180: 115 is zone 2, 150 is zone 4
  ok('heart rate: average, highest and minutes in each zone', f.avg === 127 && f.max === 150 && f.zones.length === 5 && f.zones[1] === 30 && f.zones[3] === 15 && f.zones[0] === 0, f);
  ok('under 10 readings: no heart rate', O.heartIn(hr.slice(0, 9), w, { age: 40 }) === null);
  ok('no age, or a medicine that slows the heart: no zones', O.heartIn(hr, w, {}).zones === null && O.heartIn(hr, w, { age: 40, hrMeds: true }).zones === null);
  const gap = [...hr.slice(0, 10), ...hr.slice(40)]; ok('a long gap in the readings is not filled in', O.heartIn(gap, w, { age: 40 }).zones.reduce((a, b) => a + b, 0) <= 20, O.heartIn(gap, w, { age: 40 })); }
console.log(`\n${pass} passed, ${fail} failed`); process.exitCode = fail ? 1 : 0;
