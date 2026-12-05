// Joint pain flags (js/jointflag.js). Run: node tests/jointflag.test.mjs
import { LIB } from '../js/library.js';
import { AREAS, record, flagOn, openFlag, swapFor, streaks, patternNote, coachLines } from '../js/jointflag.js';
import { hurts } from '../js/personal.js';

let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const D = 864e5, now = new Date(2026, 11, 5, 18, 0).getTime();

check('six areas: elbow, shoulder, wrist, knee, lower back, hip', AREAS.map(a => a.label).join() === 'Elbow,Shoulder,Wrist,Knee,Lower back,Hip');
let L = record([], 'benchPress', 'elbow', now - 3 * D);
check('a flag is stored with the exercise and area', L.length === 1 && L[0].ex === 'benchPress' && L[0].area === 'elbow');
L = record(L, 'benchPress', 'wrist', now - 3 * D + 6e4);
check('one flag per exercise per day: a second tap changes the area', L.length === 1 && L[0].area === 'wrist');
check('…area null takes it off', record(L, 'benchPress', null, now - 3 * D).length === 0);
check('…an unknown area is not stored', record([], 'benchPress', 'nose', now).length === 0);
check('flagOn finds the flag of that day', flagOn(L, 'benchPress', now - 3 * D)?.area === 'wrist' && !flagOn(L, 'benchPress', now));

// Next time the exercise comes up.
L = record([], 'benchPress', 'elbow', now - 3 * D);
check('an earlier flag is open next time', openFlag(L, 'benchPress', { now })?.area === 'elbow');
check('…not on the same day it was flagged', !openFlag(record([], 'benchPress', 'elbow', now - 60e3), 'benchPress', { now }));
check('…not after the lifter chose to keep the exercise', !openFlag(L, 'benchPress', { now, keep: now - D }));
check('…but a newer flag after "keep" opens again', !!openFlag(record(L, 'benchPress', 'elbow', now - 0.9 * D), 'benchPress', { now, keep: now - D }));
check('…not after 6 weeks', !openFlag(record([], 'benchPress', 'elbow', now - 50 * D), 'benchPress', { now }));
check('…other exercises are not affected', !openFlag(L, 'squat', { now }));

// The swap: same muscles, keeps load away from the area, different equipment or movement first.
const sw = swapFor(LIB, 'benchPress', 'elbow');
check('bench press, elbow: swaps offered', sw.length >= 1, JSON.stringify(sw));
check('…same main muscle', sw.every(id => LIB[id].muscles[0] === LIB.benchPress.muscles[0]), sw.map(id => LIB[id].muscles[0]).join());
check('…none of them loads the elbow by the pain rules', sw.every(id => !hurts(LIB, id, ['elbow'])));
check('…the first one uses different equipment (that changes the load on the joint)', LIB[sw[0]].equipment !== LIB.benchPress.equipment, LIB[sw[0]].equipment);
const kn = swapFor(LIB, 'squat', 'knee');
check('back squat, knee: a related leg exercise that is not a lunge', kn.length && kn.every(id => LIB[id].muscles[0] === LIB.squat.muscles[0] && LIB[id].pattern !== 'lunge'), kn.join());
check('…the equipment filter is applied', swapFor(LIB, 'benchPress', 'elbow', { ok: id => LIB[id].equipment === 'Cable' }).every(id => LIB[id].equipment === 'Cable'));
check('…excluded exercises (already in today) are left out', !swapFor(LIB, 'benchPress', 'elbow', { exclude: [sw[0]] }).includes(sw[0]));
check('…unknown exercise: no swap', swapFor(LIB, 'nope', 'elbow').length === 0);

// The same joint flagged in 2+ sessions in a row.
const days = [now - 6 * D, now - 4 * D, now - 2 * D, now];
let F = [record([], 'benchPress', 'elbow', now - 2 * D)[0], record([], 'ohpDb', 'elbow', now)[0]];
check('elbow flagged in the last 2 sessions: a pattern', streaks(F, days).some(x => x.area === 'elbow' && x.count === 2), JSON.stringify(streaks(F, days)));
check('…not if a session in between had no flag', !streaks([F[0], { at: now - 6 * D, ex: 'benchPress', area: 'elbow' }], days).length);
check('…one session only: no note', !streaks([F[1]], days).length);
check('…different joints don\'t add up', !streaks([{ at: now - 2 * D, ex: 'a', area: 'knee' }, { at: now, ex: 'b', area: 'elbow' }], days).length);
const note = patternNote({ area: 'elbow', count: 2 });
check('the note points to Rehab and a professional', /Rehab/.test(note) && /physiotherapist or doctor/.test(note) && /pattern/.test(note), note);
check('…and makes no medical claim', !/injur|diagnos|treat|cure|heal|cause|damage|tear|tendin/i.test(note), note);

// Weekly coach lines.
const C = coachLines([{ at: now - D, ex: 'benchPress', area: 'elbow' }, { at: now - 3 * D, ex: 'benchPress', area: 'elbow' }, { at: now - 9 * D, ex: 'squat', area: 'knee' }], LIB, { now });
check('coach lines: this week\'s flags with the session count', C.length === 1 && /Bench Press: elbow pain flagged \(2 sessions\)/.test(C[0]), JSON.stringify(C));

console.log(fails ? `jointflag: ${fails} FAILED` : 'jointflag: all pass');
process.exitCode = fails ? 1 : 0;
