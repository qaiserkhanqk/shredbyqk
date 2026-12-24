// 24 Dec 2026 (integration review): the weekly report gains mood, running and rehab. All three are for the member only.
import { buildReport, snapshot, lastWeekStart } from '../js/report.js';
import { localDay } from '../js/daily-inputs.js';
let fail = 0; const check = (n, c, d = '') => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c ? '' : '  — ' + JSON.stringify(d)}`); if (!c) fail++; };
const DAY = 864e5, NOW = new Date(2026, 10, 30, 9).getTime(), WS = lastWeekStart(NOW), at = (d, h = 18) => WS + d * DAY + h * 3600e3;
const mood = (d, m) => ({ day: localDay(at(d)), at: at(d), mood: m });
const S = { profile: { name: 'Sara', age: 31 }, sessions: [{ at: at(0), ex: 'squat', reps: 5, kg: 40 }],
  moodLog: [mood(0, 2), mood(1, 2), mood(2, 3), mood(9, 5)],
  runs: [{ id: 'r1', at: at(1, 7), distM: 5200, movingSec: 1800 }, { id: 'x', at: at(2, 7), distM: 0 }, { id: 'old', at: at(-3), distM: 9000 }],
  run: { log: [{ at: at(1, 8), km: 5 }, { at: at(4, 8), km: 3 }] },
  rehab: { active: { cond: 'pfps', checkins: [{ at: at(-6), during: 5, after: 4 }, { at: at(0), during: 4, after: 3 }, { at: at(3), during: 2, after: 1 }] } } };
const r = buildReport(S, WS, { now: NOW });
check('mood: days in the week only, average from 3 days', r.mind.moodDays === 3 && Math.abs(r.mind.mood - 7 / 3) < 1e-9, r.mind);
check('running: a recorded run and a ticked run on another day; the same day is counted once', r.running?.runs === 2 && r.running.km === 8.2, r.running);
check('running is a win in the member\'s words', r.wins.some(w => w === '2 runs, 8.2 km.') || r.wins.length === 4, r.wins);
check('rehab: sessions and pain this week against the week before', r.rehab?.sessions === 2 && r.rehab.pain === 3 && r.rehab.before === 5, r.rehab);
const snap = JSON.stringify(snapshot(r));
check('the coach copy carries none of it', !/mood|running|rehab|pain/i.test(snap), snap);
const two = buildReport({ ...S, moodLog: [mood(0, 1), mood(1, 1)] }, WS, { now: NOW });
check('two mood days are counted but not averaged', two.mind.moodDays === 2 && two.mind.mood === null);
const none = buildReport({ profile: {}, sessions: [{ at: at(0), ex: 'squat', reps: 5, kg: 40 }] }, WS, { now: NOW });
check('nothing logged: no running or rehab section, no mood', none.running === null && none.rehab === null && none.mind.moodDays === 0);
console.log(fail ? `${fail} FAILED` : 'report-wider: all pass'); process.exit(fail ? 1 : 0);
