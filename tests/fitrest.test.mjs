// Mid-session "Short on time?" (js/sessioncap.js fitRest): a 60-minute day, part done, then only 20 (or 10) minutes
// left. Done sets never change, main lifts are never cut, extras are trimmed from the end, and nothing changes when
// the time left is enough. Run: node tests/fitrest.test.mjs
import * as SC from '../js/sessioncap.js';
import { LIB } from '../js/library.js';
import { dayMinutes } from '../js/warmup.js';
import * as prog from '../js/progression.js';

let pass = 0, fail = 0;
const check = (name, ok, detail = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail !== '' ? '  — ' + JSON.stringify(detail) : ''}`); };
const main = id => (prog.liftClass(LIB[id]) || '').startsWith('big');
const day = [['squat', 5, 5], ['benchPress', 5, 5], ['cableFly', 4, 12], ['dbFly', 4, 12], ['lateralRaise', 4, 15], ['frontRaise', 4, 15], ['facePull', 4, 15], ['plank', 3, '45s']];
check('the test day is close to an hour with warm-ups', dayMinutes(day, 6, LIB) >= 45, dayMinutes(day, 6, LIB));

// 25 minutes in: squats done, bench 2 of 5. Then 20 minutes left.
const done = { squat: 5, benchPress: 2 };
const r = SC.fitRest(day, done, 20, LIB);
check('done sets stay (squat 5, bench at least the 2 done)', r.sets.squat === 5 && r.sets.benchPress >= 2);
check('main lifts keep all their sets', day.filter(it => main(it[0])).every(it => r.sets[it[0]] === it[1]), r.sets);
const rest = r.items.map(it => [it[0], it[1] - (done[it[0]] || 0), ...it.slice(2)]).filter(it => it[1] > 0);
check('what is left fits in 20 minutes', dayMinutes(rest, 0, LIB) <= 20, dayMinutes(rest, 0, LIB));
check('extras were trimmed, and each cut is listed', r.cut.length > 0 && day.some(it => !main(it[0]) && r.sets[it[0]] < it[1]), r.cut);
check('the order of the day is kept', r.items.map(it => it[0]).join() === day.map(it => it[0]).filter(id => r.sets[id] > 0).join());
check('every exercise has a total for today (0 = left out)', day.every(it => Number.isInteger(r.sets[it[0]])));

const tight = SC.fitRest(day, done, 10, LIB);
check('10 minutes left: still no main-lift sets cut', tight.sets.squat === 5 && tight.sets.benchPress === 5);
check('…more extras go than with 20', Object.values(tight.sets).reduce((a, b) => a + b, 0) <= Object.values(r.sets).reduce((a, b) => a + b, 0));

const plenty = SC.fitRest(day, done, 90, LIB);
check('enough time left: nothing changes', day.every(it => plenty.sets[it[0]] === it[1]) && !plenty.cut.length);
const started = SC.fitRest(day, { lateralRaise: 4 }, 5, LIB);
check('an extra already finished is never taken away', started.sets.lateralRaise === 4);

// Supersets made for the time left are reported per exercise (groups), so the workout list and the exercise screen show
// them as pairs, not as separate sets (ledger 09, 12 Dec 2026).
const mid = SC.fitRest(day, done, 30, LIB);
const g = mid.groups || {}, byGroup = {};
for (const [id, grp] of Object.entries(g)) (byGroup[grp] ||= []).push(id);
check('30 minutes left: extras paired, and the pairs are named', mid.paired > 0 && Object.keys(g).length >= 2, mid);
check('…every superset has at least two exercises, and no main lift is in one', Object.values(byGroup).every(ids => ids.length >= 2) && !Object.keys(g).some(id => main(id)), byGroup);
check('…the groups match the items (column 5)', mid.items.every(it => (it[5] || undefined) === g[it[0]]));
check('enough time: no pairs made', !Object.keys(plenty.groups || {}).length);

console.log(fail ? `fitrest: ${fail} of ${pass + fail} FAILED` : `fitrest: all ${pass} pass`);
process.exit(fail ? 1 : 0);
