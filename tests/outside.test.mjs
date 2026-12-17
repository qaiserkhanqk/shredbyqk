// Outside workouts from Apple Health (js/outside.js, history.js recovery extra). Run: node tests/outside.test.mjs
import { ACTIVITIES, normalise, muscleLoad, recoveryLoad, burnOf, onDay, dayBurn, line } from '../js/outside.js';
import { recovery, MUSCLES, dayKey } from '../js/history.js';
import { LIB } from '../js/library.js';

let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const H = 3600e3, D = 24 * H, now = Date.UTC(2026, 11, 5, 12);
const w = (activity, endAgoH, mins, extra = {}) => ({ activity, start: now - endAgoH * H - mins * 60e3, end: now - endAgoH * H, mins, kcal: 0, sourceName: 'Apple Watch', bundleId: 'com.apple.health', ...extra });

// Every kind maps only to muscles the app knows.
check('every activity loads only known muscles', Object.values(ACTIVITIES).every(a => Object.keys(a.muscles).every(m => MUSCLES.includes(m))));
check('cricket, football, walking, running, cycling and strength are mapped', ['cricket', 'football', 'walking', 'running', 'cycling', 'strength'].every(k => ACTIVITIES[k] && ACTIVITIES[k].label));

// Filtering.
const raw = [
  w('football', 20, 60, { kcal: 540 }),
  w('strength', 2, 50, { mine: true, sourceName: 'Shred' }),          // this app saved it
  w('strength', 30, 45, { bundleId: 'qk.shred.app' }),               // same bundle id as the app
  w('running', 48, 30),
  w('running', 48, 30),                                              // duplicate
  w('walking', 24 * 20, 40),                                          // older than 14 days
  w('cycling', 5, 2),                                                 // under 5 minutes
  w('swimming', -2, 30),                                              // in the future
  w('mystery', 10, 30),                                               // unknown kind
  w('hiit', 6, 25, {}),                                               // ends when the app saved a workout
];
const list = normalise(raw, { now, ownBundle: 'qk.shred.app', saved: [now - 6 * H + 30e3] });
check('workouts this app saved are left out (mine flag and own bundle id)', !list.some(x => x.activity === 'strength'), JSON.stringify(list.map(x => x.activity)));
check('…and one that ends when the app saved a workout', !list.some(x => x.activity === 'hiit'));
check('older than 14 days, under 5 minutes, future and duplicates are dropped', list.length === 3, JSON.stringify(list.map(x => x.activity)));
check('unknown kinds become "Workout"', list.some(x => x.activity === 'other' && x.label === 'Workout'));
check('newest first', list[0].start > list[1].start && list[1].start > list[2].start);
check('the watch\'s calories are kept', list.find(x => x.activity === 'football').kcal === 540);
check('nothing in, nothing out', normalise(null).length === 0 && normalise([{}]).length === 0);

// Muscle load.
const foot = muscleLoad({ activity: 'football', mins: 60 });
check('60 min of football loads quads, hamstrings and calves (about 4 sets)', foot.Quads === 4 && foot.Hamstrings === 4 && foot.Calves === 4, JSON.stringify(foot));
check('…and not chest or biceps', !foot.Chest && !foot.Biceps);
check('an easy 40-minute walk changes nothing (under one set)', Object.keys(muscleLoad({ activity: 'walking', mins: 40 })).length === 0, JSON.stringify(muscleLoad({ activity: 'walking', mins: 40 })));
check('a 3-hour cricket match loads the legs', muscleLoad({ activity: 'cricket', mins: 180 }).Quads >= 3);
check('load is capped (a 5-hour ride is not 20 sets)', muscleLoad({ activity: 'cycling', mins: 300 }).Quads <= 8);
check('"other" loads no muscle', Object.keys(muscleLoad({ activity: 'other', mins: 90 })).length === 0);

// Recovery dots.
const fresh = recovery([], LIB, now);
const after = recovery([], LIB, now, recoveryLoad([{ activity: 'football', mins: 60, end: now - 3 * H }]));
check('football 3 hours ago: quads show as recently worked', after.Quads < 0.5 && fresh.Quads === 1, String(after.Quads));
check('…chest stays rested', after.Chest === 1);
check('…recovered after 2 days (24 h + 6 h per set)', recovery([], LIB, now, recoveryLoad([{ activity: 'football', mins: 60, end: now - 49 * H }])).Quads === 1);
check('a walk does not move any dot', Object.values(recovery([], LIB, now, recoveryLoad([{ activity: 'walking', mins: 45, end: now - H }]))).every(v => v === 1));
check('outside load older than 4 days is ignored', recovery([], LIB, now, [{ at: now - 5 * D, per: { Quads: 8 } }]).Quads === 1);
check('logged sets still work the same with no outside workouts', JSON.stringify(recovery([{ at: now - 2 * H, ex: 'squat', kg: 100, reps: 5 }], LIB, now)) === JSON.stringify(recovery([{ at: now - 2 * H, ex: 'squat', kg: 100, reps: 5 }], LIB, now, [])));

// Calories.
check('the watch\'s number is used when there is one', JSON.stringify(burnOf({ activity: 'running', mins: 30, kcal: 310 }, 80)) === '{"kcal":310,"how":"watch"}');
check('otherwise an estimate from weight and minutes', burnOf({ activity: 'running', mins: 30, kcal: null }, 80).kcal === 360 && burnOf({ activity: 'running', mins: 30 }, 80).how === 'estimate');
check('no weight and no watch number: no calories', burnOf({ activity: 'running', mins: 30 }, null) === null);
const key = dayKey(list[0].start);
check('onDay lists that day\'s outside workouts', onDay(list, key).length >= 1 && onDay(list, '1999-01-01').length === 0);
const db = dayBurn([{ activity: 'football', mins: 60, kcal: 540, start: now - 2 * H }, { activity: 'walking', mins: 30, start: now - H }], dayKey(now), 80);
check('the day\'s outside calories add up (watch + estimate)', db.kcal === 540 + 140 && db.n === 2 && db.estimate, JSON.stringify(db));
check('a day line reads plainly', line({ label: 'Football', mins: 60, kcal: 540, source: 'Apple Watch', activity: 'football' }, 80) === 'Football · 60 min · about 540 kcal · from Apple Watch');

console.log(fails ? `outside: ${fails} FAILED` : 'outside: all pass');
process.exitCode = fails ? 1 : 0;
