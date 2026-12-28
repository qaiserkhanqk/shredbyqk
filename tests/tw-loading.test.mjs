// Digital Twin brief, requirement 13 (25 Dec 2026): loading and session identity.
// Auditor's replays (validation-kit/move-probe.mjs, QK-Science-Checks.mjs):
//   - 9 kg, 3 x 8, two reps in reserve gave 10 kg (+11%) to a beginner and an under-18 while the words said "same
//     weight, 9 reps"; 8 kg became 7.5 kg under the same words; a dumbbell row at 5 kg went to 7.5 kg (+50%).
//   - a 30-minute run at effort 5 and a 30-minute gym session at effort 8, eleven hours apart, counted as 150 load
//     points instead of 390.
// Required: limits enforced after rounding; if the next equipment step breaks the cap, repeat the load or offer an
// allowed rep change; explanations that match the number; a true duplicate counted once; midnight, edits, different sports.
// Synthetic data only. Run: TZ=Asia/Dubai node tests/tw-loading.test.mjs  (and TZ=Asia/Karachi)
import assert from 'node:assert/strict';
import { LIB } from '../js/library.js';
import { nextFor, STEP_CAP, EASE_IN } from '../js/progression.js';
import { sessions, week, sameRun, ratesRun, SAME, sessionLoad } from '../js/trainload.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const now = Date.parse('2026-12-25T16:00Z'), H = 3600e3, MIN = 60e3;
const BANNED = /\b(accurate|validated|diagnos\w*|treat(s|ed|ing|ment)?|cure[sd]?|unlock\w*|elevate\w*|revolutionise\w*|game-changer)\b/i;

// ================= 1. the cap, after rounding =================
const logs = (ex, kg, { reps = 8, target = 8, rir = 2, sets = 3, extra = {} } = {}) => Array.from({ length: sets }, (_, i) => ({ id: i + 1, ex, at: now - (i + 1) * 60000, reps, target, planSets: sets, kg, rir, ...extra }));
const next = (kg, o, opt) => nextFor(LIB.bentRow, logs('bentRow', kg, opt), o);
// the number in the words must be the number given
const says = r => { const m = /(?:to|Up to|at) (\d+(?:\.\d+)?) kg/.exec(r.why); return m ? +m[1] : null; };

{ // the audited case
  for (const [who, o] of [['beginner', { beginner: true }], ['under 18', { youth: true }]]) {
    const r = next(9, o);
    ok(r.kg === 9, `${who}, 9 kg x 3 x 8, 2 in reserve: the load is repeated at 9 kg (was 10 kg, +11%)`);
    ok(r.action === 'reps' && r.reps === 9 && /same weight, 9 reps/.test(r.why), `${who}: an allowed rep change (9 reps), and the words say exactly that`);
    ok(next(8, o).kg === 8 && /same weight/.test(next(8, o).why), `${who}, 8 kg: "same weight" is 8 kg (was 7.5 kg)`);
    ok(next(10, o).kg === 11 && says(next(10, o)) === 11 && /never more than 10%/.test(next(10, o).why), `${who}, 10 kg: 11 kg is exactly 10%, allowed, and the words name 11 kg`);
    ok(next(20, o).kg === 21 && next(5, o).kg === 5 && next(2, o).kg === 2 && next(4, o).kg === 4 && next(6, o).kg === 6, `${who}: 20 → 21, and 2, 4, 5, 6 kg repeat (no rounding to a plate step)`);
  }
}
{ // sweep: every load, lift class, unit, effort answer and option. The final number never breaks the cap.
  const lifts = ['bentRow', 'squat', 'dbBench', 'inclinePress'].filter(k => LIB[k]);
  ok(lifts.length >= 3, 'the sweep has barbell and dumbbell lifts');
  // 28 Dec 2026, QK: "yes, let beginners go up one dumbbell at a time". Only an ADULT beginner, only on the EASE_IN
  // dumbbell lifts, may pass 10%, by exactly one dumbbell and never past STEP_CAP. Everyone else here is unchanged.
  const oneBell = (kg, unit) => { const k = unit === 'lb' ? 2.20462 : 1, u = kg * k; return (unit === 'lb' ? (u < 22 ? 2.5 : 5) : u < 10 ? 1 : 2) / k; };
  let checked = 0, worst = 0, eased = 0;
  for (const ex of lifts) for (let kg = 1; kg <= 120; kg += 0.5) for (const rir of [0, 1, 2, 3, 4, 5]) for (const unit of ['kg', 'lb']) for (const micro of [false, true]) for (const [o, cap] of [[{ beginner: true }, 0.1], [{ youth: true }, 0.1], [{ beginner: true, youth: true }, 0.1], [{}, STEP_CAP]]) {
    const hi = LIB[ex] && /Dumbbell/i.test(LIB[ex].name) ? 12 : 8;
    const r = nextFor(LIB[ex], logs(ex, kg, { reps: hi, target: hi, rir }), { ...o, unit, micro, ease: true });
    if (!r) continue; checked++;
    const up = (r.kg - kg) / kg;
    if (o.beginner && !o.youth && EASE_IN.includes(ex) && up > 0.1 + 1e-9) { eased++; assert.ok(up <= STEP_CAP + 1e-9 && Math.abs(r.kg - kg - oneBell(kg, unit)) < 0.02 && rir >= 4, `${ex} ${kg} kg ${unit} rir ${rir}: ${r.kg} is not one earned dumbbell`); continue; }
    worst = Math.max(worst, cap === 0.1 ? up : 0);
    assert.ok(up <= cap + 1e-9, `${ex} ${kg} kg ${unit} rir ${rir} ${JSON.stringify(o)}: ${r.kg} is +${(up * 100).toFixed(1)}%, over ${cap * 100}% (${r.why})`);
    if (/same weight/i.test(r.why)) assert.ok(r.kg === kg || r.kg < kg && /Back off|Light week/.test(r.why), `${ex} ${kg}: says "same weight" but gives ${r.kg}`);
    assert.ok(!BANNED.test(r.why), r.why);
  }
  n++; ok(checked > 20000 && eased > 0 && worst <= 0.1 + 1e-9, `sweep of ${checked} cases: no under-18 or beginner suggestion over 10% except one earned dumbbell for an adult beginner, none over ${STEP_CAP * 100}% for anyone, and "same weight" always is`);
}
{ // boundaries of the cap itself
  ok(next(25, { youth: true }).kg === 27.5 && next(25, { beginner: true }).kg === 27.5, 'boundary: 25 kg + 2.5 kg is exactly 10% and is allowed');
  ok(next(24, { youth: true }).kg === 25 && next(24, { beginner: true }).kg === 25 && /micro plates/.test(next(24, { youth: true }).why), 'boundary: on 24 kg the 2.5 kg step (10.4%) is not; a micro step to 25 kg is given');
  ok(nextFor(LIB.squat, logs('squat', 50), { beginner: true }).kg === 55, 'boundary: a 5 kg step on 50 kg is exactly 10% and is allowed for a beginner');
  ok(nextFor(LIB.squat, logs('squat', 49), { beginner: true }).kg <= 49 * 1.1, 'boundary: on 49 kg the 5 kg step (10.2%) is not');
  const g = nextFor(LIB.squat, logs('squat', 25), {}); ok(g.kg === 30 && /Add 5 kg/.test(g.why), 'positive control: an experienced adult at 25 kg still adds the ordinary 5 kg (20%)');
  const g20 = nextFor(LIB.squat, logs('squat', 20), {}); ok(g20.kg === 25 && STEP_CAP === 0.25, 'boundary: 20 → 25 kg is exactly 25% and stays allowed for an experienced adult (the reviewed step)');
  const g19 = nextFor(LIB.squat, logs('squat', 19), {}); ok(g19.kg <= 19 * 1.25 && g19.kg > 19, 'boundary: on 19 kg the 5 kg step (26%) is replaced by a smaller one');
  const s = nextFor(LIB.squat, logs('squat', 100), {}); ok(s.kg === 105 && s.action === 'add', 'positive control: 100 kg → 105 kg, untouched');
  const yb = next(40, { youth: true }); ok(yb.kg === 42.5 && yb.action === 'add', 'positive control: an under-18 at 40 kg adds 2.5 kg (6%), as before');
}
{ // the 5 → 7.5 kg low-load jump (QK-Science-Checks fixture: dumbbell row, 5 kg x 12, experienced adult)
  const row = { id: 'row', equipment: 'Dumbbells', pattern: 'row' };
  const r = nextFor(row, [1, 2, 3].map(i => ({ id: i, ex: 'row', at: now - i * 1000, reps: 12, target: 12, planSets: 3, kg: 5, rir: 2 })), { beginner: false });
  ok(r.kg < 7.5 && r.kg <= 6 + 1e-9, `dumbbell row 5 kg: no 50% jump (was 7.5 kg, now ${r.kg} kg)`);
  ok(says(r) === r.kg && /never more than 25%/.test(r.why) && /stay at 5 kg and add a rep/.test(r.why), 'the words give the same number, the limit, and what to do without that weight');
  const b = nextFor(row, [1, 2, 3].map(i => ({ id: i, ex: 'row', at: now - i * 1000, reps: 12, target: 12, planSets: 3, kg: 5, rir: 2 })), { beginner: true });
  ok(b.kg === 5 && b.reps >= 12 && !/\b9 reps\b/.test(b.why), 'beginner on the same dumbbells: the load is repeated and the rep target is never below the 12 just done (it said 9)');
  const bb = nextFor(LIB.bentRow, logs('bentRow', 5), {}); ok(bb.kg === 6 && says(bb) === 6, 'barbell at 5 kg, experienced adult: 6 kg with micro plates (20%), not 7.5 kg');
  const d75 = nextFor(row, [1, 2, 3].map(i => ({ id: i, ex: 'row', at: now - i * 1000, reps: 12, target: 12, planSets: 3, kg: 7.5, rir: 2 })), {}); ok(d75.kg < 10 && d75.kg > 7.5, 'dumbbells 7.5 kg: not 10 kg (+33%)');
  const d10 = nextFor(row, [1, 2, 3].map(i => ({ id: i, ex: 'row', at: now - i * 1000, reps: 12, target: 12, planSets: 3, kg: 10, rir: 2 })), {}); ok(d10.kg === 12.5, 'control: dumbbells 10 → 12.5 kg (25%, the usual rack step) is still offered');
}
{ // the cap is the LAST step: wave days, a % programme, a light week and the easy-set jump cannot get past it
  const easy = next(9, { youth: true }, { rir: 5, reps: 12 }); ok(easy.kg <= 9.9, 'under 18 with 5 reps in reserve: still inside 10%');
  const pct = nextFor(LIB.squat, logs('squat', 20, { reps: 5, target: 5 }), { youth: true, pct: 0.9, week: 3 }); ok(pct.kg <= 22 + 1e-9, 'under 18 on a % week: still inside 10%');
  const light = next(9, { beginner: true, light: true }); ok(light.kg <= 9.9, 'a light week never raises a beginner past the cap');
  const lb = nextFor(LIB.bentRow, logs('bentRow', 9), { youth: true, unit: 'lb' }); ok(lb.kg <= 9.9 + 1e-9, 'the same in pounds');
  const hold = nextFor(LIB.bentRow, [8, 8, 6].map((reps, i) => ({ id: i, ex: 'bentRow', at: now - i * 60000, reps, target: 8, planSets: 3, kg: 9, rir: 1 })), {});
  ok(hold.kg === 9 && hold.action === 'same', 'a missed set at an off-grid weight: "same weight" is 9 kg, not the nearest plate step'); }

// ================= 2. session identity =================
const run = (at, min, rpe, extra = {}) => ({ at, movingSec: min * 60, rpe, distM: min * 170, ...extra });
const total = S => week(sessions(S, { now }), now).load;
{ // the audited case
  const S = { runs: [run(now - 12 * H, 30, 5)], loads: [{ at: now - H, minutes: 30, rpe: 8, kind: 'gym' }] };
  const list = sessions(S, { now });
  ok(list.length === 2 && total(S) === 390, 'run 30 min at effort 5 + gym 30 min at effort 8, eleven hours apart: two sessions, 390 points (was 150)');
  ok(list[0].kind === 'run' && list[0].au === 150 && list[1].kind === 'gym' && list[1].au === 240, 'each keeps its own sport and load');
  const S2 = { runs: [run(now - 12 * H, 30, 5)], loads: [{ at: now - H, minutes: 30, rpe: 8 }] }; // saved by the app's own sheet: no kind
  ok(sessions(S2, { now }).length === 2 && total(S2) === 390, 'the same with no sport stored on the rating (as the session sheet saves it): still two, 390');
  const S3 = { runs: [run(now - 5 * H, 30, 5)], loads: [{ at: now - 4.4 * H, minutes: 30, rpe: 8, kind: 'gym' }] };
  ok(sessions(S3, { now }).length === 2 && total(S3) === 390, 'different sports minutes apart are never merged');
}
{ // a true duplicate counts once
  const S = { runs: [run(now - 5 * H, 30, 5, { id: 'phone-1', source: 'phone' }), run(now - 5 * H + 40e3, 31, null, { id: 'watch-9', source: 'watch' })], loads: [] };
  const list = sessions(S, { now });
  ok(list.length === 1 && list[0].au === 150 && list[0].copies === 2, 'phone and watch copies of one run (starts 40 s apart, 30 and 31 minutes): one session, 150 points');
  const rev = { runs: [...S.runs].reverse(), loads: [] }; ok(sessions(rev, { now }).length === 1 && total(rev) === 150, 'whichever copy is stored first');
  const W = { runs: [run(now - 5 * H, 30, null, { id: 'watch-9' }), run(now - 5 * H + 40e3, 30, 6, { id: 'phone-1' })], loads: [] };
  ok(sessions(W, { now })[0].rpe === 6 && total(W) === 180, 'the copy with no effort takes the effort the other copy has');
  const same = { runs: [run(now - 5 * H, 30, 5, { id: 'a' }), run(now - 5 * H, 30, 5, { id: 'a' })], loads: [] }; ok(sessions(same, { now }).length === 1, 'the same id twice is one run');
  const two = { runs: [run(now - 9 * H, 30, 5), run(now - 2 * H, 30, 5)], loads: [] }; ok(sessions(two, { now }).length === 2 && total(two) === 300, 'control: two runs seven hours apart are two runs');
  const back = { runs: [run(now - 5 * H, 30, 5), run(now - 5 * H + 31 * MIN, 30, 5)], loads: [] }; ok(sessions(back, { now }).length === 2, 'control: one run straight after another (no overlap) is two runs');
  ok(sameRun({ at: 0, minutes: 30 }, { at: 14 * MIN, minutes: 30 }) && !sameRun({ at: 0, minutes: 30 }, { at: 16 * MIN, minutes: 30 }), `boundary: copies overlap by at least ${SAME.copyOverlap * 100}% of the shorter record`);
  // a run and the rating of that run (the Ready-screen flow)
  const R = { runs: [run(now - 5 * H, 30, null)], loads: [{ at: now - 4.4 * H, minutes: 30, rpe: 6 }] };
  ok(sessions(R, { now }).length === 1 && total(R) === 180 && sessions(R, { now })[0].kind === 'run', 'a run and its rating saved six minutes after it: one session, with that effort');
  const R2 = { runs: [run(now - 5 * H, 30, 5)], loads: [{ at: now - 4.4 * H, minutes: 30, rpe: 5 }, { at: now - 4.3 * H, minutes: 30, rpe: 5 }] };
  ok(sessions(R2, { now }).length === 2, 'one rating per run: a second, later rating of the same length is its own session');
  ok(ratesRun({ at: 30 * MIN + SAME.ratingHours * H, minutes: 30 }, { at: 0, minutes: 30 }) && !ratesRun({ at: 30 * MIN + SAME.ratingHours * H + 1, minutes: 30 }, { at: 0, minutes: 30 }), `boundary: a rating counts as the run's up to ${SAME.ratingHours} hours after it ends`);
  ok(!ratesRun({ at: 10 * MIN, minutes: 60 }, { at: 0, minutes: 30 }) && !ratesRun({ at: 10 * MIN, minutes: 30, kind: 'gym' }, { at: 0, minutes: 30 }) && ratesRun({ at: 10 * MIN, minutes: 30, kind: 'run' }, { at: 0, minutes: 30 }), 'a different length or a different sport is never the run\'s rating');
}
{ // midnight (local time, so this holds in Dubai and Karachi alike)
  const d = new Date(now); const mid = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, 0, 0, 0).getTime(); // local midnight starting yesterday
  const A = { runs: [run(mid - 20 * MIN, 30, null)], loads: [{ at: mid + 15 * MIN, minutes: 30, rpe: 7 }] };
  ok(sessions(A, { now }).length === 1 && total(A) === 210, 'a run that starts at 23:40 and is rated at 00:15: one session, counted once (was twice)');
  const B = { runs: [run(mid - 40 * MIN, 30, 5)], loads: [{ at: mid + 30 * MIN, minutes: 30, rpe: 8, kind: 'gym' }] };
  ok(sessions(B, { now }).length === 2 && total(B) === 390, 'a run before midnight and a gym session after it: two sessions on two days');
  const C = { runs: [run(mid - 10 * MIN, 30, 5, { id: 'p' }), run(mid - 9 * MIN, 30, 5, { id: 'w' })], loads: [] };
  ok(sessions(C, { now }).length === 1 && total(C) === 150, 'phone and watch copies of a run that crosses midnight: once');
}
{ // edits and double taps
  const E = { runs: [], loads: [{ at: now - 3 * H, minutes: 45, rpe: 5 }, { at: now - 3 * H + 2 * MIN, minutes: 45, rpe: 8 }] };
  const l = sessions(E, { now }); ok(l.length === 1 && l[0].rpe === 8 && total(E) === 360, 'a rating saved again two minutes later to correct it: one session, with the corrected effort');
  const D = { runs: [], loads: [{ at: now - 3 * H, minutes: 45, rpe: 6 }, { at: now - 3 * H + 300, minutes: 45, rpe: 6 }] }; ok(sessions(D, { now }).length === 1 && total(D) === 270, 'a double tap on Save: once');
  const I = { runs: [], loads: [{ id: 'x1', at: now - 6 * H, minutes: 40, rpe: 5 }, { id: 'x1', at: now - 2 * H, minutes: 60, rpe: 7 }] }; ok(sessions(I, { now }).length === 1 && total(I) === 420, 'the same record id edited later (new minutes and effort): one session, the edited values');
  const T = { runs: [], loads: [{ at: now - 8 * H, minutes: 45, rpe: 6, kind: 'gym' }, { at: now - 2 * H, minutes: 45, rpe: 6, kind: 'gym' }] }; ok(sessions(T, { now }).length === 2 && total(T) === 540, 'control: two gym sessions the same day, same length and effort, six hours apart: both count');
  const K = { runs: [], loads: [{ at: now - 3 * H, minutes: 45, rpe: 6, kind: 'gym' }, { at: now - 3 * H + MIN, minutes: 45, rpe: 6, kind: 'swim' }] }; ok(sessions(K, { now }).length === 2, 'control: different sports a minute apart are two records');
  const cls = { classes: [{ at: now - 3 * H }], runs: [], loads: [{ at: now - 3 * H, minutes: 40, rpe: 7 }] }; ok(sessions(cls, { now })[0].kind === 'class' && total(cls) === 280, 'a class and its rating (saved together) are one session');
}
{ // unknown stays unknown; nothing invented
  const U = { runs: [run(now - 5 * H, 30, null)], loads: [] }; const l = sessions(U, { now });
  ok(l.length === 1 && l[0].au === null && week(l, now).unrated === 1 && total(U) === 0, 'a run with no effort has no load and is counted as unrated, not as zero effort');
  ok(sessionLoad({ minutes: 30 }) === null && sessions({}, { now }).length === 0 && sessions(null, { now }).length === 0, 'missing effort, empty state and no state: no load, no crash');
  const F = { runs: [run(now + H, 30, 5)], loads: [{ at: now + H, minutes: 30, rpe: 5 }] }; ok(sessions(F, { now }).length === 0, 'records dated in the future are not counted');
}

console.log(`tw-loading: all ${n} pass`);
