// One exercise's history (js/lifthistory.js): sessions, trend, records, rep bests, what would be a new best.
// Run: TZ=Asia/Dubai node tests/lifthistory.test.mjs
import * as H from '../js/lifthistory.js';
import { newBests, e1rm, bestsFor } from '../js/bests.js';
let pass = 0, fail = 0; const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${JSON.stringify(got)}`}`); };
const D = 864e5, T = new Date(2026, 9, 1, 18, 0).getTime(), set = (kg, reps, d, x = {}) => ({ ex: 'squat', kg, reps, at: T + d * D + (x.m || 0) * 60000, ...x });
const log = [set(80, 5, 0), set(80, 5, 0, { m: 3 }), set(80, 4, 0, { m: 6 }), set(40, 8, 7, { type: 'W' }), set(85, 5, 7, { m: 2 }), set(85, 5, 7, { m: 5 }), set(90, 3, 14), set(90, 4, 14, { m: 4 }),
  { ex: 'bench', kg: 60, reps: 8, at: T }, set(200, 1, 14, { demo: true, m: 9 }), set(150, 2, 14, { guided: true, m: 10 })];
const days = H.sessionsFor(log, 'squat');
ok('one session per day trained, oldest first', days.length === 3 && days[0].at < days[1].at && days[1].at < days[2].at, days.map(d => d.key));
ok('warm-up, demo and guided sets are left out', days[1].sets.length === 2 && days[2].sets.length === 2);
ok('other exercises are left out', H.sessionsFor(log, 'bench').length === 1 && H.sessionsFor(log, 'row').length === 0);
ok('top set = heaviest, most reps on a tie', days[0].top.kg === 80 && days[0].top.reps === 5 && days[2].top.kg === 90 && days[2].top.reps === 4);
ok('session volume and reps', days[0].volume === 80 * 14 && days[0].reps === 14 && days[2].volume === 90 * 7);
ok('best estimated 1-rep max of the day is the Epley figure from js/bests.js', Math.abs(days[0].e1 - e1rm(80, 5)) < 1e-9 && Math.abs(days[2].e1 - e1rm(90, 4)) < 1e-9);
ok('Epley: weight × (1 + reps / 30)', Math.abs(e1rm(100, 5) - 100 * (1 + 5 / 30)) < 1e-9 && Math.abs(e1rm(60, 10) - 80) < 1e-9);
ok('a set after midnight is a new day; two sets the same evening are one session', H.sessionsFor([set(80, 5, 0), set(80, 5, 0, { m: 400 })], 'squat').length === 2 && H.sessionsFor([set(80, 5, 0), set(80, 5, 0, { m: 30 })], 'squat').length === 1);
// Trend.
const tr = H.trend(days);
ok('trend: first to last estimated 1-rep max, going up', tr.metric === 'e1rm' && tr.n === 3 && tr.dir === 'up' && Math.abs(tr.from - e1rm(80, 5)) < 1e-9 && Math.abs(tr.to - e1rm(90, 4)) < 1e-9 && Math.abs(tr.change - (tr.to - tr.from) / tr.from) < 1e-12, tr);
ok('one session: no trend yet', H.trend(days.slice(0, 1)) === null && H.trend([]) === null && H.trend(null) === null);
ok('going down is said plainly', H.trend(H.sessionsFor([set(100, 5, 0), set(90, 5, 7)], 'squat')).dir === 'down');
ok('a change under 1% is level', H.trend(H.sessionsFor([set(100, 5, 0), set(100.5, 5, 7)], 'squat')).dir === 'level' && H.trend(H.sessionsFor([set(100, 5, 0), set(100, 5, 7)], 'squat')).change === 0);
{ const many = Array.from({ length: 10 }, (_, i) => set(60 + i * 2.5, 5, i * 7)), t = H.trend(H.sessionsFor(many, 'squat'));
  ok('only the last 6 sessions are compared', t.n === 6 && t.values.length === 6 && Math.abs(t.from - e1rm(70, 5)) < 1e-9 && Math.abs(t.to - e1rm(82.5, 5)) < 1e-9, t);
  ok('…or as many as asked', H.trend(H.sessionsFor(many, 'squat'), { last: 3 }).n === 3); }
{ const bw = [{ ex: 'pushup', reps: 12, at: T }, { ex: 'pushup', reps: 10, at: T + 60000 }, { ex: 'pushup', reps: 15, at: T + 7 * D }], t = H.trend(H.sessionsFor(bw, 'pushup'));
  ok('bodyweight: the trend is the best set\'s reps', t.metric === 'reps' && t.from === 12 && t.to === 15 && t.dir === 'up', t); }
ok('sets over 12 reps have no 1-rep-max estimate, so no kg trend is drawn from them', H.trend(H.sessionsFor([set(40, 20, 0), set(40, 22, 7)], 'squat')) === null);
// Records.
const rec = H.records(log, 'squat'), old = bestsFor(log.filter(s => !s.guided), 'squat');
ok('records: heaviest, best estimate, most reps, best session volume', rec.heaviest.kg === 90 && rec.mostReps.reps === 5 && rec.bestVolume.kg === 80 * 14 && rec.sessions === 3 && rec.firstAt === T, rec);
ok('…the same heaviest and best-estimate sets as js/bests.js', rec.heaviest.kg === old.heaviest.kg && rec.bestE1.set.kg === old.bestE1.kg && rec.bestE1.set.reps === old.bestE1.reps && Math.abs(rec.bestE1.kg - e1rm(90, 4)) < 1e-9);
ok('nothing logged: empty records, no error', H.records([], 'squat').sessions === 0 && H.records(null, 'squat').heaviest === null);
// Rep bests.
const rb = H.repBests(log, 'squat');
ok('rep bests: heaviest for at least 1, 3 and 5 reps; none for 8 or 10', rb.map(r => `${r.reps}:${r.kg}`).join() === '1:90,3:90,5:85', rb);
ok('the reps actually done are kept', rb[0].did === 3 || rb[0].did === 4);
ok('a set of 10 counts for 8 and 10', H.repBests([set(60, 10, 0)], 'squat').map(r => `${r.reps}:${r.kg}`).join() === '1:60,3:60,5:60,8:60,10:60');
// What would be a new best: must agree with the badge rules in js/bests.js for every weight.
{ let bad = [];
  for (let kg = 40; kg <= 120; kg += 2.5) { const tb = H.toBeat(log, 'squat', kg); const at = T + 30 * D;
    const wins = r => newBests([...log, set(kg, r, 30)], set(kg, r, 30)).length > 0;
    if (!tb) { if ([...Array(30)].some((_, i) => wins(i + 1))) bad.push([kg, 'null']); continue; }
    if (!wins(tb.reps) || (tb.reps > 1 && wins(tb.reps - 1))) bad.push([kg, tb]); }
  ok('40 to 120 kg: the reps named are the fewest that earn a best badge', !bad.length, bad.slice(0, 4)); }
ok('heavier than ever: any rep is a best', JSON.stringify(H.toBeat(log, 'squat', 95)) === '{"kind":"weight","reps":1}');
ok('at the top weight: one more rep than before', H.toBeat(log, 'squat', 90).reps === 5);
ok('first time on an exercise: nothing to beat', H.toBeat(log, 'row', 50) === null && H.toBeat([], 'squat', 50) === null);
ok('only earlier sets count', H.toBeat(log, 'squat', 90, { before: T + 10 * D }).kind === 'weight');
ok('bodyweight: one more rep than the most so far', JSON.stringify(H.toBeat([{ ex: 'pushup', reps: 15, at: T }], 'pushup', 0)) === '{"kind":"reps","reps":16}');
ok('a weighted lift asked about with no weight: no hint', H.toBeat(log, 'squat', 0) === null);
ok('never asks for a silly number of reps', H.toBeat([set(100, 12, 0), set(50, 35, 1)], 'squat', 50) === null);
// One-rep max against the last one, and the sessions that set a best (1 Jan 2027).
{ const o = H.oneRep(log, 'squat');
  ok('one-rep max: the newest session, and the change against the one before', Math.abs(o.kg - e1rm(90, 4)) < 1e-9 && o.at === days[2].at && Math.abs(o.prev.kg - e1rm(85, 5)) < 1e-9 && Math.abs(o.change - (o.kg - o.prev.kg) / o.prev.kg) < 1e-9, o);
  ok('one session: an estimate with no change to show', H.oneRep([set(80, 5, 0)], 'squat').change === null && H.oneRep([set(80, 5, 0)], 'squat').prev === null);
  ok('nothing to estimate from: null', H.oneRep([], 'squat') === null && H.oneRep([{ ex: 'pushup', reps: 20, at: T }], 'pushup') === null && H.oneRep([set(60, 20, 0)], 'squat') === null);
  const r = H.recordDays(log, 'squat');
  ok('records: only sessions that beat everything before, newest first', r.length === 3 && r[0].at === days[2].at && r[2].at === days[0].at && H.recordDays([set(100, 5, 0), set(90, 5, 7), set(101, 5, 14)], 'squat').length === 2, r.map(x => x.at));
  ok('a record carries reps, weight, % of max, total reps, volume and average intensity', r[0].set.kg === 90 && r[0].set.reps === 4 && Math.round(r[0].pct * 100) === Math.round(90 / e1rm(90, 4) * 100) && r[0].reps === 7 && r[0].volume === 630 && Math.abs(r[0].intensity - 90 / e1rm(90, 4)) < 1e-9, r[0]);
  ok('average intensity is weighted by reps', Math.abs(H.recordDays([set(100, 5, 0), set(50, 10, 0, { m: 4 })], 'squat')[0].intensity - (100 * 5 + 50 * 10) / 15 / e1rm(100, 5)) < 1e-9);
  const b = H.board(log);
  ok('every lift with an estimate, most trained first', b.length === 2 && b[0].ex === 'squat' && b[1].ex === 'bench' && Math.abs(b[0].kg - o.kg) < 1e-9, b); }
// A lift typed in by hand: history and a record, kept apart from the workouts so nothing that reads training ever sees it.
{ const now = T + 20 * D, lib = { squat: { name: 'Squat' } }, mk = (x, n = now) => H.entrySet({ ex: 'squat', kg: 120, reps: 1, day: '2026-10-21', ...x }, lib, { sessions: log, now: n });
  const e = mk({}); ok('an entry holds the lift, the day and a mark', e.ex === 'squat' && e.kg === 120 && e.reps === 1 && e.entry === true && e.at <= now, e);
  ok('today counts, tomorrow does not', !!mk({}) && mk({ day: '2026-10-22' }) === null && mk({ day: 'soon' }) === null);
  ok('silly numbers are refused', [{ kg: 0 }, { kg: 1200 }, { reps: 0 }, { reps: 13 }, { ex: 'nope' }].every(x => mk(x) === null));
  const S = { sessions: log, maxLog: [e] }, all = H.withEntries(S);
  ok('the records read both lists, in order, and change neither', all.length === log.length + 1 && all.every((s, i) => !i || s.at >= all[i - 1].at) && S.sessions === log && !log.includes(e));
  ok('no entries: the same list', H.withEntries({ sessions: log }) === log && H.withEntries({}).length === 0);
  ok('it moves the one-rep max', Math.abs(H.oneRep(all, 'squat').kg - e1rm(120, 1)) < 1e-9);
  ok('a later, lighter set is not called a new best', (() => { const later = set(100, 1, 21), heavy = l => newBests(l, later).some(b => b.kind === 'weight'); return heavy([...log, later]) && !heavy(H.withEntries({ sessions: [...log, later], maxLog: [e] })); })()); }
// Sparkline.
{ const s = H.spark([1, 2, 3], { w: 100, h: 20, pad: 0 }); ok('sparkline: rising values run from bottom left to top right', s.d === 'M0 20 L50 10 L100 0' && s.x === 100 && s.y === 0, s); }
ok('flat values draw a level line; under 2 values draw nothing', H.spark([5, 5], { w: 100, h: 20, pad: 0 }).d === 'M0 10 L100 10' && H.spark([5]) === null && H.spark([]) === null && H.spark(null) === null);
ok('bad numbers are skipped', H.spark([1, NaN, 3], { w: 100, h: 20, pad: 0 }).d === 'M0 20 L100 0');
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
