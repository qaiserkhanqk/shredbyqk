// Run and HYROX days under a time cap, and the weekly run ramp (js/sessioncap.js).
import { LIB } from '../js/library.js';
import { byId } from '../js/programs.js';
import { dayMinutes, itemSecs } from '../js/warmup.js';
import * as C from '../js/sessioncap.js';

let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got)); } };
const day = (pid, name) => byId(pid).plan.find(d => d.name === name).items;
const mins = items => Math.max(...C.sessionsOf(items).map(s => dayMinutes(s, 0, LIB)));
const DAY = 864e5, T = Date.parse('2026-12-07T08:00:00');

// Length estimates: distances and interval rounds.
ok('1 km is minutes, not seconds', itemSecs(['hyroxRun', 1, '1 km', 0]) === 330 + 15 + 60, itemSecs(['hyroxRun', 1, '1 km', 0]));
ok('20 m sled push: about 30 s, not 5 min', itemSecs(['hyroxSledPush', 1, '20m', 0]) === 30 + 15 + 60);
ok('6 rounds of 2 min + 90 s', itemSecs(['runIntervals', 1, '6 rounds', 0], LIB) === 6 * 210 + 15 + 60);
ok('timed run unchanged', itemSecs(['runEasy', 1, '40 min', 0]) === 40 * 60 + 15 + 60);

// Long run: shorter, same easy intent, never faster.
{
  const r = C.fitDay(day('raceReady', 'Long run'), 30, LIB);
  const run = r.items.find(it => it[0] === 'runLong');
  ok('long run fits 30 min', r.minutes <= 30, r);
  ok('long run kept at 20+ min', run && parseInt(run[2]) >= 20, run);
  ok('long run: extras dropped first', !r.items.some(it => it[0] === 'plank'), r.items);
  ok('long run: easy-pace note', r.notes.some(n => /talk in full sentences/.test(n) && /Don't speed up/.test(n)), r.notes);
  ok('long run: scaled record', r.scaled.runLong?.full === 50 && r.scaled.runLong.given === parseInt(run[2]), r.scaled);
  const moved = C.fitDay(day('raceReady', 'Long run'), 30, LIB, { longest: C.longestDay({ 1: 30, 3: 30, 6: 90 }, [1, 3, 6]) });
  ok('long run: names the longest day', moved.notes.some(n => /Saturday \(90 min\)/.test(n)), moved.notes);
  const none = C.fitDay(day('raceReady', 'Long run'), 30, LIB, { longest: C.longestDay({ 1: 30, 3: 30 }, [1, 3]) });
  ok('long run: no longer day, no move note', !none.notes.some(n => /longest/.test(n)), none.notes);
  ok('longestDay: no limit beats a limit', C.longestDay({ 1: 45 }, [1, 4]).day === 4 && C.longestDay({}, []) === null);
}
// Tempo and easy runs.
{
  const easy = C.fitDay(day('engineIron', 'Run: easy'), 30, LIB), tempo = C.fitDay(day('engineIron', 'Run: quality'), 20, LIB);
  ok('easy run fits', easy.minutes <= 30 && parseInt(easy.items[0][2]) >= 15, easy);
  ok('tempo fits 20 with 10+ min', tempo.minutes <= 20 && parseInt(tempo.items.find(it => it[0] === 'runTempo')[2]) >= 10, tempo);
  ok('tempo note: same effort', tempo.notes.some(n => /Same effort/.test(n)), tempo.notes);
}
// A run done as its own session is fitted on its own, not dropped.
{
  // Engine & Iron's old lift + long run day (split on 13 Dec 2026); the rule still applies to any day that says so.
  const r = C.fitDay([['deadlift', 3, '3', 210], ['dbBench', 3, '8-10', 90], ['farmerCarry', 3, '40m', 60], ['runLong', 1, '60 min', 0, 'Later in the day or the next morning']], 30, LIB);
  const s = C.sessionsOf(r.items);
  ok('own session: two sessions', s.length === 2, r.items);
  ok('own session: each fits', s.every(x => dayMinutes(x, 0, LIB) <= 30), s.map(x => dayMinutes(x, 0, LIB)));
  ok('own session: deadlift kept, long run kept', r.items.some(it => it[0] === 'deadlift') && r.items.some(it => it[0] === 'runLong'), r.items);
  ok('own session: note', r.notes.some(n => /its own session/.test(n)), r.notes);
}
// HYROX: rounds first, run-then-station kept, then 500 m runs.
{
  const src = day('raceReady', 'Compromised run');
  for (const cap of [20, 30, 45]) {
    const r = C.fitDay(src, cap, LIB);
    ok(`hyrox ${cap}: fits`, r.minutes <= cap, [r.minutes, r.items]);
    ok(`hyrox ${cap}: starts with the run`, r.items[0][0] === 'hyroxRun', r.items);
    ok(`hyrox ${cap}: at least one station`, r.items.filter(it => C.partOf(it, LIB) === 'station').length >= 1, r.items);
    ok(`hyrox ${cap}: 2+ rounds`, r.items.every(it => it[1] >= 2), r.items);
  }
  const r30 = C.fitDay(src, 30, LIB);
  ok('hyrox 30: all four pieces at 2 rounds', r30.items.length === 4 && r30.items.every(it => it[1] === 2), r30.items);
  ok('hyrox 30: note', r30.notes.some(n => /2 rounds today/.test(n)), r30.notes);
  const r20 = C.fitDay(src, 20, LIB);
  ok('hyrox 20: compromised-running block (shorter runs or fewer stations)', r20.items.length < 4 || r20.items[0][2] === '500 m', r20.items);
  const eng = C.fitDay(day('raceReady', 'Engine'), 30, LIB);
  ok('engine 30: fits, interval rounds 3+', eng.minutes <= 30 && parseInt(eng.items[0][2]) >= 3, eng.items);
  ok('no cap: unchanged', C.fitDay(src, null, LIB).items === undefined || JSON.stringify(C.fitDay(src, null, LIB).items) === JSON.stringify(src));
  ok('lifting day: main lifts stay', ['squat', 'deadlift'].every(id => C.fitDay(day('raceReady', 'Strength'), 30, LIB).items.some(it => it[0] === id)));
}
// Weekly ramp: after a shortened week, about 10% a week back to full.
{
  const r1 = C.fitDay(day('raceReady', 'Long run'), 30, LIB, { now: T });
  const given = r1.scaled.runLong.given;
  let store = C.rampAfter({}, r1.scaled, T);
  ok('ramp: record kept while short', store.runLong?.given === given, store);
  const same = C.fitDay(day('raceReady', 'Long run'), null, LIB, { last: store, now: T + 3600e3 });
  ok('ramp: a bigger cap the same day is not held back', parseInt(same.items[0][2]) === 50, same.items);
  let prev = given, weeks = 0;
  for (let w = 1; w <= 20; w++) {
    const now = T + w * 7 * DAY, r = C.fitDay(day('raceReady', 'Long run'), null, LIB, { last: store, now });
    const m = parseInt(r.items.find(it => it[0] === 'runLong')[2]);
    ok(`ramp week ${w}: at most ~10% more`, m <= Math.max(prev + 1, Math.floor(prev * 1.1)) && m >= prev, [prev, m]);
    if (m < 50) ok(`ramp week ${w}: note`, r.notes.some(n => /about 10% a week/.test(n)), r.notes);
    store = C.rampAfter(store, r.scaled, now); prev = m; weeks = w;
    if (m === 50) break;
  }
  ok('ramp: back to the full run in the end', prev === 50, prev);
  ok('ramp: record cleared at full', !store.runLong, store);
  ok('ramp: took several weeks', weeks >= 5, weeks);
  const early = C.rampCeiling({ given: 20, at: T, base: null }, 'min', T + 3 * DAY);
  ok('ramp: no step within 5 days', early === 20, early);
  ok('ramp: rounds go up by one', C.rampCeiling({ given: 2, at: T, base: null }, 'sets', T + 7 * DAY) === 3);
  ok('ramp: forgotten after 6 weeks', C.rampCeiling({ given: 20, at: T, base: null }, 'min', T + 43 * DAY) === null);
}
// Guided timer dose.
ok('dose: plan minutes', C.doseOf(LIB.runLong, ['runLong', 1, '25 min', 0]).mins === 25);
ok('dose: plan rounds', C.doseOf(LIB.runIntervals, ['runIntervals', 1, '4 rounds', 0]).rounds === 4);
ok('dose: library default', C.doseOf(LIB.runLong, null).mins === 60);
// Wording: no banned words or promises in the notes.
{
  const all = [30, 20].flatMap(cap => ['Long run', 'Compromised run', 'Engine'].flatMap(n => C.fitDay(day('raceReady', n), cap, LIB, { longest: { day: 6, minutes: 90 } }).notes)).join(' ');
  ok('notes: no banned words', !/unlock|elevate|revolutionis|game.?changer|guarantee/i.test(all), all);
}

// The coach's intro line and the timer read the same dose (coordinator, 2026-12-11).
{
  const capped = ['runLong', 1, '25 min', 0];
  ok('intro dose: shortened long run says 25 min', C.withDose(LIB.runLong, capped).mins === 25);
  ok('intro dose: matches the timer dose', C.withDose(LIB.runLong, capped).mins === C.doseOf(LIB.runLong, capped).mins);
  ok('intro dose: timer line text says 25 minutes', /^25 minutes/.test(`${C.withDose(LIB.runLong, capped).mins} minutes`));
  ok('intro dose: rounds follow the plan', C.withDose(LIB.runIntervals, ['runIntervals', 1, '4 rounds', 0]).rounds === 4);
  ok('intro dose: library default when not in the plan', C.withDose(LIB.runLong, null).mins === 60);
  ok('intro dose: library item is not changed', LIB.runLong.mins === 60);
  ok('steady cardio: easy run uses its 30 min default, not 10', C.steadyMins(LIB.runEasy, null) === 30);
  ok('steady cardio: shortened easy run says the plan minutes', C.steadyMins(LIB.runEasy, ['runEasy', 1, '15 min', 0]) === 15);
  ok('steady cardio: walk keeps its 10-minute hold', C.steadyMins(LIB.walk, null) === 10);
}

// 29 Dec 2026: an easy walk or ride on its own day fits a short cap, and is never put on the running ramp.
for (const id of ['walk', 'bikeEasy']) { const f = C.fitDay([[id, 1, '30 min', 0]], 30, LIB); ok(`${id}: 30 minutes in all under a 30-minute cap`, f.minutes <= 30 && parseInt(f.items[0][2], 10) >= 15, f); ok(`${id}: no run ramp`, !f.scaled[id], f.scaled); ok(`${id}: not called a run`, !/run/i.test(f.notes[0] || ''), f.notes); }

console.log(`sessioncap: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
