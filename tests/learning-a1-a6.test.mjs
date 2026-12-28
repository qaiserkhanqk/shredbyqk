// Learning engine regressions from QK's brief, section A (12 Dec 2026). Each case failed on the reference commit
// b0f23f4 and must pass now. Run: node tests/learning-a1-a6.test.mjs
process.env.TZ = 'Asia/Karachi';
import * as PM from '../js/personal-model.js';
import * as PMA from '../js/personal-model-app.js';

let pass = 0, fail = 0;
const check = (name, ok, detail = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail !== '' ? '  — ' + JSON.stringify(detail) : ''}`); };
const at = (k, hm) => new Date(`${k}T${hm}:00`).getTime(); // local (Karachi) time
// 22 Dec 2026 (QK's decision: a planned workout counts as done only when finished): sessions that were trained to the end
// now carry what the app really saves: reps, weight, a workout id and the Finish record. Assertions unchanged.
const setIn = (id, k, hm, ex = 'squat') => ({ at: at(k, hm), ex, kg: 40, reps: 8, workoutId: 'w-' + id, opportunityId: 'o-' + id });
const fin = (id, k, hm, slot) => ({ id: 'o-' + id, workoutId: 'w-' + id, day: k, slot, status: 'completed', at: at(k, hm), rev: 1, kind: 'strength' });
const learned = M => JSON.stringify({ pred: M.pred, links: M.links, since: M.since, last: M.last, rows: M.rows });
const DAY = 864e5, key = (start, i) => new Date(Date.parse(`${start}T12:00:00Z`) + i * DAY).toISOString().slice(0, 10);

// ── A1. Morning energy at 07:30, then an evening session at 19:30, through the real app adapter ────────────────────
{
  const day = '2026-12-12';
  const S = { profile: { age: 30 }, moodLog: [{ day, energy: 2, at: at(day, '07:30') }], sessions: [], loads: [] };
  PMA.update(S, null, at(day, '07:30'));
  S.sessions.push(setIn('a1', day, '19:30')); S.opportunities = [fin('a1', day, '19:34', 'pm')];
  PMA.update(S, null, at(day, '19:35'));
  const two = S.pmodel;
  check('A1: the evening session reaches the evening predictor (1 observation, not 0)', two.pred.all[1][1] === 1, two.pred.all);
  check('A1: the day keeps the energy and the session', two.rows[day].energy === 2 && two.rows[day].opps?.[0]?.status === 'completed' && two.rows[day].opps[0].slot === 'pm', two.rows[day]);
  const S2 = { profile: { age: 30 }, moodLog: S.moodLog, sessions: S.sessions, opportunities: S.opportunities, loads: [] };
  PMA.update(S2, null, at(day, '19:35'));
  check('A1: both events in one update give the same learned state as two updates', learned(S2.pmodel) === learned(two));
  const before = learned(two);
  PMA.update(S, null, at(day, '20:00')); PMA.update(S, null, at(day, '21:00'));
  check('A1: replaying the same evidence never counts twice', learned(S.pmodel) === before && S.pmodel.pred.all[1][1] === 1);
  // Import order: an older week arriving after newer days ends in the same model as arriving in order.
  const rows = Array.from({ length: 40 }, (_, i) => [key('2026-01-01', i), { sleep: 6 + (i % 3), energy: 1 + (i % 2), opps: [{ id: 'a', slot: i % 2 ? 'pm' : 'am', status: i % 5 ? 'completed' : 'missed' }] }]);
  const inOrder = PM.newModel(null), shuffled = PM.newModel(null);
  for (const [k, r] of rows) PM.observe(inOrder, k, r);
  for (const [k, r] of [...rows.slice(20), ...rows.slice(0, 20).reverse()]) PM.observe(shuffled, k, r);
  check('A1: the same 40 days in a different import order give the same model', learned(inOrder) === learned(shuffled));
}

// ── A2. A miss corrected to done ──────────────────────────────────────────────────────────────────────────────────
{
  const M = PM.newModel(null), d = '2026-03-02';
  PM.observe(M, '2026-03-01', { energy: 2 });
  PM.observe(M, d, { opps: [{ id: 'plan', slot: 'am', status: 'missed' }] });
  PM.observe(M, '2026-03-03', { energy: 2 });
  const said = PM.recordPrediction(M, '2026-03-03', 'am'), log = JSON.stringify(M.said);
  PM.observe(M, d, { opps: [{ id: 'plan', slot: 'am', status: 'completed' }] });
  check('A2: the corrected day is learned as done, the old miss is gone', M.pred.all[0][0] === 1 && M.pred.all[0][1] === 1, M.pred.all);
  check('A2: corrected labels are versioned (labels 1)', M.labels === 1 && PM.scores(M).labels === undefined || M.labels === 1);
  check('A2: what the app said at the time is not rewritten', JSON.stringify(M.said) === log && said.state === 'insufficient');
  PM.unobserve(M, d);
  check('A2: a deleted day leaves the predictor', M.pred.all[0][1] === 0 && M.labels === 2);
}

// ── A3. 57 nights of 7 hours: exact windows and coverage ──────────────────────────────────────────────────────────
{
  const run = (start, n) => { const M = PM.newModel(null); for (let i = 0; i < n; i++) PM.observe(M, key(start, i), { sleep: 7 }); return PM.signal(M, 'sleep', key(start, n - 1)); };
  const g = run('2026-01-01', 57);
  check('A3: 57 nights → missing is 0, never negative', g.missing === 0, g.missing);
  check('A3: the last-7-days layer counts exactly 7 days', g.layers.immediate.n === 7, g.layers.immediate);
  check('A3: layers do not overlap (7 + 49 + 1 = 57)', g.layers.immediate.n + g.layers.short.n + g.layers.medium.n + g.layers.long.n === 57, g.layers);
  for (const n of [1, 7, 8, 56, 57, 182, 183]) {
    const s = run('2026-01-01', n), full = run('2026-01-01', n);
    check(`A3: day ${n}: coverage between 0 and 1, all present → missing 0`, s.missing === 0 && full.n === n);
  }
  // Every other night across 29 Feb 2028.
  const M = PM.newModel(null); for (let i = 0; i < 60; i += 2) PM.observe(M, key('2028-01-31', i), { sleep: 7 });
  const leap = PM.signal(M, 'sleep', key('2028-01-31', 58));
  check('A3: across a leap day, half the nights logged → missing 0.48–0.5', leap.missing >= 0.48 && leap.missing <= 0.5 && leap.layers.immediate.n + leap.layers.short.n === 28, leap.missing);
  check('A3: 29 Feb is its own day', key('2028-02-28', 1) === '2028-02-29' && key('2028-02-28', 2) === '2028-03-01');
}

// ── A4. Two sessions in one day; a watch copy of the same workout counts once ────────────────────────────────────
{
  const day = '2026-12-10';
  const S = { profile: { age: 30 }, sessions: [setIn('am', day, '06:30'), setIn('am', day, '06:50'), setIn('pm', day, '18:00', 'bench')],
    opportunities: [fin('am', day, '07:00', 'am'), fin('pm', day, '18:30', 'pm')],
    outside: [{ id: 'run|1', start: at(day, '06:20'), end: at(day, '07:05') }, { id: 'swim|2', start: at(day, '20:00'), end: at(day, '20:40') }], loads: [] };
  const opps = PMA.opportunities(S, day, day)[day] || [];
  check('A4: morning and evening app sessions are both kept', opps.filter(o => o.src === 'app').map(o => o.slot).join() === 'am,pm', opps);
  check('A4: the watch copy of the morning workout is not counted again', !opps.some(o => o.src === 'watch' && o.slot === 'am'), opps);
  check('A4: a separate evening swim from the watch is its own session', opps.some(o => o.src === 'watch' && o.slot === 'pm'));
  PMA.update(S, null, at(day, '21:00'));
  check('A4: the athlete gets credit once per session (3 completed)', S.pmodel.pred.all[0][0] + S.pmodel.pred.all[1][0] === 3, S.pmodel.pred.all);
  check('A4: the day summary says done, 3 sessions', PM.daySummary(S.pmodel.rows[day]).sessions === 3);
}

// ── A5. Opportunities: planned, answered, silent; phone adapter vs the simulator path ────────────────────────────
{
  const mon = '2026-11-02'; // a Monday
  const S = { profile: { age: 30 }, plan: { days: [1, 3, 5], time: '18:30' }, sessions: [], loads: [], oppLog: [] };
  // Week: Mon done, Wed nothing logged (silence), Fri the person said "missed".
  S.sessions.push(setIn('mon', mon, '18:40')); S.opportunities = [fin('mon', mon, '19:20', 'pm')];
  S.oppLog.push({ day: key(mon, 4), id: 'plan', status: 'missed', at: at(key(mon, 4), '21:00') });
  const O = PMA.opportunities(S, mon, key(mon, 6));
  check('A5: planned Monday with a session → completed, planned time kept', O[mon]?.[0]?.status === 'completed' && O[mon][0].plannedAt === at(mon, '18:30'), O[mon]);
  check('A5: planned Wednesday with nothing logged → unknown, never missed', O[key(mon, 2)]?.[0]?.status === 'unknown', O[key(mon, 2)]);
  check('A5: Friday the person said missed → missed', O[key(mon, 4)]?.[0]?.status === 'missed');
  check('A5: unplanned days get no opportunity', !O[key(mon, 1)] && !O[key(mon, 6)]);
  const sx = { ...S, dayBrain: { days: { [key(mon, 2)]: { ill: true } } } };
  check('A5: a planned day held for illness → blocked', PMA.opportunities(sx, mon, key(mon, 6))[key(mon, 2)]?.[0]?.status === 'blocked');
  // Phone adapter and simulator rows, same outcomes → same predictor.
  const phone = PM.newModel(null), sim = PM.newModel(null), Tphone = PMA.rowsFrom(S, mon, key(mon, 6));
  for (const k of Object.keys(Tphone).sort()) PM.observe(phone, k, Tphone[k]);
  PM.observe(sim, mon, { slot: 'pm', done: 1 }); PM.observe(sim, key(mon, 4), { slot: 'pm', done: 0 });
  check('A5: phone adapter and simulator path learn the same (1 done, 1 missed, silence left out)', JSON.stringify(phone.pred.all) === JSON.stringify(sim.pred.all) && phone.pred.all[1][1] === 2, [phone.pred.all, sim.pred.all]);
  for (const st of ['scheduled', 'offered', 'accepted', 'rescheduled', 'cancelled', 'blocked', 'unknown']) {
    const M = PM.newModel(null); PM.observe(M, mon, { opps: [{ id: 'x', slot: 'am', status: st }] });
    check(`A5: "${st}" is not an outcome`, M.pred.all[0][1] === 0);
  }
  // Only completions: descriptive history, no rate.
  const D = PM.newModel(null); for (let i = 0; i < 12; i++) PM.observe(D, key(mon, i), { opps: [{ id: 'a', slot: 'am', status: 'completed' }] });
  const p = PM.predict(D, key(mon, 12), 'am');
  check('A5: only completions logged → descriptive, no made-up chance', p.state === 'descriptive' && p.p == null && /No confirmed misses/.test(p.text), p);
}

// ── A6. Maturity: each area on its own evidence ──────────────────────────────────────────────────────────────────
{
  const M = PM.newModel(null);
  for (let i = 0; i < 70; i++) PM.observe(M, key('2026-01-01', i), { energy: 2, mood: 2 });
  const d = key('2026-01-01', 69);
  check('A6: wellbeing baseline only → level 2, not forced higher', PM.maturity(M, d).wellbeing === 2);
  for (let i = 0; i < 4; i++) PM.toolFeedback(M, 'grounding', 'better', d);
  check('A6: wellbeing rises from the person using the tools and controls (level 3), no mood prediction needed', PM.maturity(M, d).wellbeing === 3, PM.maturityDetail(M, d).wellbeing);
  for (let i = 0; i < 8; i++) PM.toolFeedback(M, 'park-worry', 'same', d);
  check('A6: 10+ ratings with one tool helping repeatedly → level 4', PM.maturity(M, d).wellbeing === 4);
  PM.toolFeedback(M, 'grounding', 'worse', d);
  check('A6: a preference that changed → level 5 is reachable, from wellbeing evidence only', PM.maturity(M, d).wellbeing === 5);
  check('A6: recovery does not use the workout forecast (no sleep data → level 1)', PM.maturity(M, d).recovery === 1 && !JSON.stringify(PM.maturityDetail(M, d).recovery).includes('forecast'));
  check('A6: every level says what evidence it needs next', typeof PM.maturityDetail(M, d).training.next === 'string');
}

// ── HRV: SDNN and RMSSD stay separate series ─────────────────────────────────────────────────────────────────────
{
  const S = { profile: { age: 30 }, health: { data: { nightly: { hrv_sdnn: { '2026-12-01': { value: 52 } }, hrv_rmssd: { '2026-12-01': { value: 38 } } } } } };
  const r = PMA.rowsFrom(S, '2026-11-30', '2026-12-03')['2026-12-02'];
  check('RMSSD has its own series and is never merged into SDNN', r.hrv === 52 && r.rmssd === 38, r);
}
// ── An older saved model (version 1) is upgraded and re-learned on load ──────────────────────────────────────────
{
  const S = { pmodel: { v: 1, since: '2026-01-01', last: '2026-01-02', nextReview: null, rows: { '2026-01-01': { slot: 'am', done: 1 }, '2026-01-02': { slot: 'pm', done: 0 } }, links: {}, pred: { mix: [1, 0, 0, 0], all: [[9, 9], [9, 9]], recent: [], n: 0, brier: 0, frozen: [[0, 0], [0, 0]], brierFrozen: 0, bins: [], first: null }, decisions: [], feedback: {}, schedule: null, reviews: 0 } };
  const M = PMA.model(S);
  check('a version-1 model is migrated: rows become sessions, the predictor is re-learned', M.v === PM.LEARN_VERSION && M.rows['2026-01-01'].opps?.[0]?.status === 'completed' && JSON.stringify(M.pred.all) === '[[1,1],[0,1]]', M.pred.all);
}

console.log(`learning-a1-a6: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
