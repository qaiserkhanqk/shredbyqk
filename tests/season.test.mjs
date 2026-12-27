// Proposed next-season scoring (js/season.js, brief §4/§6): caps, 0–100, missing vs zero, no double sleep, fairness
// for part weeks and late entry, holds, rehab-only and no-training members. Synthetic data, frozen clock.
// Run: TZ=Asia/Dubai node tests/season.test.mjs
import assert from 'node:assert/strict';
import { weekPoints, monthScore, MAX, entryDay } from '../js/season.js';
import { monthOf } from '../js/periods.js';
import { addDays, keyOf } from '../js/evidence.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const near = (a, b, m) => ok(Math.abs(a - b) < 1e-9, `${m} (${a} vs ${b})`);
const at = (key, h = 9) => new Date(`${key}T${String(h).padStart(2, '0')}:00:00+04:00`).getTime();
const MON = '2026-12-07', END = at('2026-12-13', 23);
// 22 Dec 2026: every instant here is written at +04:00 and every day key is the Dubai date, so the week is scored on
// the Dubai clock (opts.tz, which js/season.js takes). Without it weekPoints dated the records by the machine's own
// zone, and the file failed on machines far from Dubai (Los Angeles, Kiritimati) while checking the same thing.
const weekPts = (S, monday, opts = {}) => weekPoints(S, monday, { tz: 'Asia/Dubai', ...opts });
const P = { weightKg: 80, heightCm: 178, age: 40, sex: 'male' };
const week = Array.from({ length: 7 }, (_, i) => addDays(MON, i));

// Perfect member, 3 planned days.
const perfect = { profile: P, plan: { days: [1, 3, 5] }, sessions: [], calm: [], readiness: [], recovery: [], food: { log: [], steps: {} }, fitage: [{ at: at('2026-12-01'), fitnessAge: 38, age: 40 }] };
for (const k of week) { const wd = new Date(`${k}T12:00:00Z`).getUTCDay(); if ([1, 3, 5].includes(wd)) perfect.sessions.push({ at: at(k), ex: 'squat', reps: 8 });
  perfect.calm.push({ at: at(k, 20) }); perfect.food.steps[k] = 9000; perfect.readiness.push({ at: at(k, 7), sleepH: 7, fatigue: 3 });
  perfect.food.log.push({ at: at(k, 8), meal: 'Breakfast', kcal: 1, protein: 1, carbs: 0, fat: 0, low: 0, high: 0 }, { at: at(k, 18), meal: 'Dinner', kcal: 1, protein: 1, carbs: 0, fat: 0, low: 0, high: 0 }); }
perfect.profile = { ...P, noCalories: true };
let w = weekPts(perfect, MON, { now: END });
ok(w.total === 100 && w.score === 100, `perfect week = 100 (${JSON.stringify(w.points)})`);
ok(Object.entries(w.points).every(([k, v]) => v <= MAX[k]), 'every category capped');
// 7 calm sessions, 7 step days, 7 food days: still capped at 5 days.
ok(w.points.mind === 10 && w.points.activity === 10 && w.points.nutrition === 20, 'five days is the cap; the sixth and seventh add nothing');
// Nothing logged: 0, never negative; missing ≠ zero in the breakdown wording.
w = weekPts({ profile: P, plan: { days: [1] } }, MON, { now: END }); ok(w.total === 0 && w.score === 0, 'empty week = 0');
// Sleep counted once: a check-in with sleep earns sleep and recovery separately; recovery does NOT use sleep hours.
const one = { profile: P, readiness: [{ at: at('2026-12-08', 7), sleepH: 7 }] };
w = weekPts(one, MON, { now: END }); ok(w.points.sleep === 2, 'sleep logged: 2'); ok(w.points.recovery === 0, 'sleep hours alone are not a recovery action (no double count)');
w = weekPts({ profile: P, readiness: [{ at: at('2026-12-08', 7), fatigue: 4 }] }, MON, { now: END }); ok(w.points.recovery === 2 && w.points.sleep === 0, 'a recovery answer without sleep: recovery only');
// A timestamp-only check-in earns nothing anywhere.
ok(weekPts({ profile: P, readiness: [{ at: at('2026-12-08', 7) }] }, MON, { now: END }).total === 0, 'no fabricated credit');
// Low-frequency plan: 1 planned day done = full training, same as 5 of 5.
ok(weekPts({ profile: P, plan: { days: [2] }, sessions: [{ at: at('2026-12-08'), ex: 'x', reps: 5 }] }, MON, { now: END }).points.training === 30, 'one planned day, done: full training points');
// Training is not part of a wellbeing plan: left out, not zero; score normalised over what they can do.
w = weekPts({ profile: P, plan: { days: [] }, calm: week.slice(0, 5).map(k => ({ at: at(k, 20) })) }, MON, { now: END });
ok(!('training' in w.points) && w.eligibleMax === 70 && Math.abs(w.score - 100 * 10 / 70) < 1e-9, 'no-training member: training left out, the rest scored fairly');
// Whole week on hold: training paused, not missed.
w = weekPts({ profile: P, plan: { days: [1, 3] }, holdDays: week }, MON, { now: END }); ok(!('training' in w.points) && /paused/.test(w.how.training), 'a week on hold pauses training');
// Rehab only: each rehab day is the opportunity.
// 27 Dec 2026 (safety brief, phase 2), a deliberate change: the check-in here had no answer about pain during the
// exercises, so nothing said they were done. It has one now, and the bare record is checked to give no points.
w = weekPts({ profile: P, rehab: { active: { checkins: [{ at: at('2026-12-08'), during: 2 }] } } }, MON, { now: END }); ok(w.points.training === 30, 'prescribed rehab done counts as training');
w = weekPts({ profile: P, rehab: { active: { checkins: [{ at: at('2026-12-08') }, { at: at('2026-12-09'), during: 2, symptomOnly: true }] } } }, MON, { now: END }); ok(!w.points.training, 'an unanswered check-in or a pain note gives no training points');
// Steps not a goal: activity left out.
w = weekPts({ profile: { ...P, stepGoal: 0 }, food: { steps: { '2026-12-08': 20000 } } }, MON, { now: END }); ok(!('activity' in w.points), 'step goal 0: activity left out');
// Future days never count against anyone: on Tuesday, a perfect Monday is not "1 of 3".
const tue = at('2026-12-08', 10); w = weekPts(perfect, MON, { now: tue }); ok(w.max.training === 30 && w.points.training === 10, 'mid-week: honest running total (1 of 3 planned days so far)');

// Month (calendar December 2026, Dubai). Perfect member all month = 100; late entrant on the 15th who is perfect from then = 100.
const dec = monthOf(at('2026-12-15'), 'Asia/Dubai'), NOWM = at('2026-12-31', 23);
const all = []; for (let d = dec.start; d < dec.end; d = addDays(d, 1)) all.push(d);
const mk = (from) => { const S = { profile: { ...P, noCalories: true }, plan: { days: [1, 3, 5] }, sessions: [], calm: [], readiness: [], food: { log: [], steps: {} }, fitage: [{ at: at('2026-12-01'), fitnessAge: 38, age: 40 }] };
  for (const k of all.filter(k => k >= from)) { const wd = new Date(`${k}T12:00:00Z`).getUTCDay(); if ([1, 3, 5].includes(wd)) S.sessions.push({ at: at(k), ex: 'squat', reps: 8 });
    S.calm.push({ at: at(k, 20) }); S.food.steps[k] = 9000; S.readiness.push({ at: at(k, 7), sleepH: 7, fatigue: 3 });
    S.food.log.push({ at: at(k, 8), meal: 'B', kcal: 1, protein: 1, carbs: 0, fat: 0, low: 0, high: 0 }, { at: at(k, 18), meal: 'D', kcal: 1, protein: 1, carbs: 0, fat: 0, low: 0, high: 0 }); }
  return S; };
const full = monthScore(mk(dec.start), dec, { now: NOWM }); near(full.score, 100, 'perfect month = 100');
const late = monthScore(mk('2026-12-15'), dec, { now: NOWM, entry: '2026-12-15' }); near(late.score, 100, 'perfect from entry on the 15th = 100 too (no penalty for days before joining)');
ok(late.days === 17 && full.days === 31, 'elapsed days counted from entry');
// Mid-month: only elapsed days count.
const mid = monthScore(mk(dec.start), dec, { now: at('2026-12-10', 23) }); near(mid.score, 100, 'on the 10th, a perfect member is at 100 (future days not counted)');
ok(entryDay(mk('2026-12-15'), { now: NOWM, tz: 'Asia/Dubai' }) === '2026-12-15', 'entry day is the first valid action');
// Precision: kept unrounded.
const half = mk(dec.start); half.calm = half.calm.filter((_, i) => i % 2); const h = monthScore(half, dec, { now: NOWM });
ok(h.score < 100 && h.score > 90 && !Number.isInteger(h.score), `full precision kept (${h.score})`);
console.log(`season v2: all pass (${n})`);
// Ill Mon–Thu (hold), everything done Fri–Sun: paused, not punished (fairness run 15 Dec 2026 found 76 before this fix).
{ const S = { profile: { ...P, noCalories: true }, plan: { days: [5] }, holdDays: week.slice(0, 4), sessions: [], calm: [], readiness: [], food: { log: [], steps: {} }, fitage: [{ at: at('2026-12-01'), fitnessAge: 38, age: 40 }] };
  for (const k of week.slice(4)) { if (k === '2026-12-11') S.sessions.push({ at: at(k), ex: 'x', reps: 5 }); S.calm.push({ at: at(k, 20) }); S.food.steps[k] = 9000; S.readiness.push({ at: at(k, 7), sleepH: 7, fatigue: 3 });
    S.food.log.push({ at: at(k, 8), meal: 'B', kcal: 1, protein: 1, carbs: 0, fat: 0, low: 0, high: 0 }, { at: at(k, 18), meal: 'D', kcal: 1, protein: 1, carbs: 0, fat: 0, low: 0, high: 0 }); }
  near(weekPts(S, MON, { now: END }).score, 100, 'four days on hold, the rest done: 100'); }
console.log(`season v2 hold check: pass (${n})`);
