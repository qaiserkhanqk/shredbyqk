// Rehab: one Start for today's whole session (js/rehab-session.js). Run: node tests/rehab-session.test.mjs
import fs from 'node:fs';
import { readStep, stepsOf, signOf, statusOf, begin, loggedSets, nextOf, progressOf, setDone, skip, stop, advance } from '../js/rehab-session.js';
import { resolveRows } from '../js/ir-prescription.js';
import { CONDITIONS, phaseExercises, dose } from '../js/rehab.js';
import { LIB } from '../js/library.js';

let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const NOW = new Date(2026, 11, 27, 9, 0).getTime(), DAY = '2026-12-27', NEXT = '2026-12-28';
const plan = { cond: 'x', startedAt: NOW - 5 * 864e5, phase: 0 }, ctx = { day: DAY, sign: signOf(plan), now: NOW, stops: [] };
const rows = [['wallSit', '2×30 s'], ['birdDog', '1×10 each side'], ['walk', '10–20 min']];
const steps = stepsOf(resolveRows(rows, { lib: LIB }));
/** Walks the whole session; each step's answer comes from `on` ('done' unless it says otherwise). */
const walk = (s, st = steps, { on = () => 'done', blocked } = {}) => {
  const log = []; let r;
  for (let i = 0; i < 100; i++) {
    r = advance(s, st, { blocked }); s = r.sess; if (r.do !== 'step') break;
    const a = on(r.next); log.push(`${r.next.step.id}:${r.next.set}${a === 'done' ? '' : ':' + a}`);
    if (a === 'stop') { s = stop(s); r = advance(s, st); break; }
    s = a === 'skip' ? skip(s, r.next.step) : setDone(s, r.next.step);
  }
  return { log, end: r.do, sess: s };
};

// Order and dose.
let w = walk(begin(null, ctx));
check('the plan\'s order, every set, then the check-in', w.log.join() === 'wallSit:1,wallSit:2,birdDog:1,walk:1' && w.end === 'checkin', w.log.join() + ' ' + w.end);
check('the words of the dose are kept as written', steps.map(x => x.dose).join('|') === rows.map(x => x[1]).join('|'));
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
check('"3×12" is 3 sets of 12', eq(readStep('3×12'), { kind: 'reps', sets: 3, reps: 12 }));
check('"3×20 s each side" is a hold, both sides', eq(readStep('3×20 s each side'), { kind: 'hold', sets: 3, secs: 20, sides: 2 }));
check('"2×6 each side, 5 s hold" is 6 repetitions', eq(readStep('2×6 each side, 5 s hold'), { kind: 'reps', sets: 2, reps: 6 }));
check('"20–30 min daily" takes the lower figure', eq(readStep('20–30 min daily'), { kind: 'time', sets: 1, secs: 1200 }));
check('"2 rounds × 30 s, your own pace"', eq(readStep('2 rounds × 30 s, your own pace'), { kind: 'hold', sets: 2, secs: 30, sides: 1 }));
check('"5 gentle reps, 2× daily" is one set of 5', eq(readStep('5 gentle reps, 2× daily, no tingling'), { kind: 'reps', sets: 1, reps: 5 }));
check('a distance is not counted as repetitions', readStep('3×20 m').kind === 'tap' && readStep('3×20 m').sets === 3);
check('"each direction" is not timed: how many is not written', eq(readStep('5×10 s each direction'), { kind: 'tap', sets: 5 }));
check('words with no number never become a number', ['as able', 'graded', 'daily', '2× daily', 'build towards 150 min a week', '30% to 100% effort', 'only as prescribed', ''].every(d => eq(readStep(d), { kind: 'tap', sets: 1 })));
let rowsRead = 0, bad = [];
for (const c of Object.values(CONDITIONS)) c.phases.forEach((_, i) => { for (const level of ['', 'gentle']) {
  const list = phaseExercises(c, i, { phase: i }), st = stepsOf(resolveRows(list, { cond: c.id, phaseIndex: i, doseText: d => dose(d, level), lib: LIB }));
  if (st.map(x => x.id).join() !== list.map(x => x[0]).join()) bad.push(`${c.id} ${i} order`);
  for (const x of st) { rowsRead++; const lead = /^(\d+)\s*[×x]\s*\d/.exec(x.dose); if (!(x.sets >= 1) || (lead && x.sets !== +lead[1])) bad.push(`${x.id} ${x.dose}`); }
} });
check(`every phase of every programme: same order, sets as written (${rowsRead} rows)`, rowsRead > 500 && !bad.length, bad.slice(0, 5).join('; '));

// Resume.
let s = setDone(begin(null, ctx), steps[0]);
let again = begin(JSON.parse(JSON.stringify(s)), { ...ctx, now: NOW + 6 * 3600e3 });
check('same day: carries on at the next set', statusOf(s, ctx) === 'open' && nextOf(again, steps).step.id === 'wallSit' && nextOf(again, steps).set === 2);
const tomorrow = { ...ctx, day: NEXT, now: NOW + 864e5 };
check('next day: starts again from the first', statusOf(s, tomorrow) === 'new' && nextOf(begin(s, tomorrow), steps).set === 1 && begin(s, tomorrow).day === NEXT);
check('a new phase or programme starts again', statusOf(s, { ...ctx, sign: signOf({ ...plan, phase: 1 }) }) === 'new' && statusOf(s, { ...ctx, sign: signOf({ ...plan, startedAt: NOW }) }) === 'new');
check('an exercise taken out half-way is not offered', walk(s, steps.filter(x => x.id !== 'birdDog')).log.join() === 'wallSit:2,walk:1');
check('nothing saved, or something odd: a new session', statusOf(undefined, ctx) === 'new' && statusOf('x', ctx) === 'new');

// Sets already done one at a time.
const sets = [{ at: NOW - 60e3, ex: 'wallSit' }, { at: NOW - 60e3, ex: 'birdDog', workoutId: 'gym' }, { at: NOW - 864e5, ex: 'walk' }, { at: NOW - 60e3, ex: 'walk', demo: true }];
const lg = loggedSets(sets, { from: NOW - 9 * 3600e3, now: NOW });
check('a set opened by itself today is not asked for again', eq(lg, { wallSit: 1 }) && nextOf(begin(null, ctx), steps, lg).set === 2);
check('…and the next one completes the exercise', nextOf(setDone(begin(null, ctx), steps[0], lg), steps, lg).step.id === 'birdDog');

// Skip.
w = walk(begin(null, ctx), steps, { on: n => n.step.id === 'birdDog' ? 'skip' : 'done' });
check('skip leaves that exercise and goes on in order', w.log.join() === 'wallSit:1,wallSit:2,birdDog:1:skip,walk:1' && w.end === 'checkin' && !w.sess.sets.birdDog);
w = walk(begin(null, ctx), steps, { on: () => 'skip' });
check('everything skipped: no session, so no check-in is asked', w.end === 'nothing' && w.sess === null);

// Stop on pain.
w = walk(begin(null, ctx), steps, { on: n => n.step.id === 'birdDog' ? 'stop' : 'done' });
check('stop ends it at once: no further exercise, no check-in', w.end === 'over' && w.log.at(-1) === 'birdDog:1:stop' && statusOf(w.sess, ctx) === 'stopped');
check('…and it does not resume that day', statusOf(begin(w.sess, ctx), ctx) === 'stopped' && advance(begin(w.sess, ctx), steps).do === 'over');
check('the Rehab screen\'s own Stop ends an open session too', statusOf(s, { ...ctx, stops: [{ at: NOW + 1 }] }) === 'stopped' && statusOf(s, { ...ctx, stops: [{ at: NOW - 1 }] }) === 'open');

// A hold arriving mid-session.
let held = false, asked = [];
w = walk(begin(null, ctx), steps, { on: n => { if (n.step.id === 'wallSit' && n.set === 2) held = true; return 'done'; }, blocked: id => { asked.push(id); return held; } });
check('a hold part-way: the next exercise is not shown and no check-in opens', w.end === 'blocked' && w.log.join() === 'wallSit:1,wallSit:2');
check('the guards are asked before every step, by exercise', asked.join() === 'wallSit,wallSit,birdDog');
check('what was done is kept for when it is lifted', nextOf(w.sess, steps).step.id === 'birdDog');
check('a hold at Start: nothing is shown', advance(begin(null, ctx), steps, { blocked: () => true }).do === 'blocked');

// Finished: the check-in once.
w = walk(begin(null, ctx));
check('finished: the check-in is given once', w.end === 'checkin' && advance(w.sess, steps).do === 'over' && statusOf(w.sess, ctx) === 'finished');
check('the bar runs from 0 to 1', progressOf(begin(null, ctx), steps) === 0 && progressOf(w.sess, steps) === 1 && Math.abs(progressOf(s, steps) - 1 / 6) < 1e-9);

// The app: the existing guards, log and check-in, not copies.
const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), ui = fs.readFileSync(new URL('../js/rehab-session-ui.js', import.meta.url), 'utf8');
const guard = /const rehabStepBlocked = k => \{[\s\S]*?\n\};/.exec(app)?.[0] || '';
check('the app asks every existing guard before a step', ['rehabStopGuard()', 'holdGuard()', 'runItemGuard(k)', 'rehabExerciseGuard(k)', 'IRC.exerciseHeld(S, k)'].every(x => guard.includes(x)), guard);
check('the single exercise and the session write the same log line', (app.match(/logGuidedSet\(/g) || []).length === 2 && /log: logGuidedSet,/.test(app) && (app.match(/guided: true, kind: item\.kind/g) || []).length === 1);
check('stop and check-in are the existing ones', /stop: openSessionStop/.test(app) && /checkin: openCheckin/.test(app) && !/Highest pain/.test(ui));
check('every step has Stop and Skip', /id="rxStop"/.test(ui) && /id="rxSkip"/.test(ui));

console.log(fails ? `\n${fails} failed` : '\nall passed'); process.exit(fails ? 1 : 0);
