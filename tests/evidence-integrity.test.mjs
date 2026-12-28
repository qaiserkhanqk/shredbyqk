// Evidence, competition and records (QK final brief §3, 19 Dec 2026). Synthetic data, frozen clocks.
// Run: TZ=Asia/Dubai node tests/evidence-integrity.test.mjs   (and again with TZ=Asia/Karachi; the file sets
// process.env.TZ itself only inside the clearly marked travel/DST blocks and restores it).
//
// Reproduced on the v304/v305 tree (5a617201) before the fix:
//   R1  dayEvidence: a calm timer ended early gave mind.met = true with mind.finished = 0.
//   R2  dayEvidence: two unconfirmed (pending) meals met a no-calorie day's nutrition target.
//   R3  planUploads: week 2026-11-23 posted at 80, corrected to 0: at 00:00 1 Dec and noon 2 Dec (Dubai) the
//       `i < 2` shortcut sent the rewrite instead of queuing a correction for review.
//   R4  dayEvidence counted drafts, deleted meals, zero/negative/NaN meals, ended-early classes and duplicates.
//   R5  a workout that crossed midnight (or was logged before a flight) gave the coaching day count TWO training days.
import * as E from '../js/evidence.js';
const { dayEvidence, keyOf } = E;
const recordWhy = E.recordWhy || (() => 'not built'); // absent before the 19 Dec 2026 fix (reproduction run)
import { compRecords, compWhy } from '../js/compevidence.js';
import { planUploads } from '../js/scoresync.js';
import { weekScore, SCORING } from '../js/leaderboard.js';
import { compWeekKey, compWeekStart } from '../js/periods.js';
import { dayWins } from '../js/wins.js';
import { activityGate } from '../js/activity-gate.js';

let pass = 0, fail = 0;
const ok = (name, cond, info) => { if (cond) { pass++; console.log('ok  ', name); } else { fail++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info)); } };
const at = (key, hm, off = '+04:00') => Date.parse(`${key}T${hm}${hm.length === 5 ? ':00' : ''}${off}`);
const NOCAL = { profile: { noCalories: true } };
const meal = (key, hm, m, extra = {}) => ({ id: `m-${key}-${hm}`, at: at(key, hm), meal: m, name: 'Daal and roti', kcal: 500, protein: 25, carbs: 60, fat: 15, low: 400, high: 600, ...extra });
const DXB = 'Asia/Dubai', KHI = 'Asia/Karachi', LON = 'Europe/London';
const withTZ = (tz, fn) => { const saved = process.env.TZ; process.env.TZ = tz; try { return fn(); } finally { if (saved === undefined) delete process.env.TZ; else process.env.TZ = saved; } };

// ---------- R1 early-ended calm ----------
{
  const D = '2026-12-16', now = at(D, '22:00');
  const S = { calm: [{ at: at(D, '21:00'), minutes: 1.2, planned: 5, early: true }] };
  const e = dayEvidence(S, D, { now, tz: DXB });
  ok('R1 an early-ended calm timer is not a completed action (mind.met false, finished 0)', e.mind.met === false && e.mind.finished === 0, e.mind);
  ok('R1 the started practice is kept as partial progress (started 1)', e.mind.started === 1 && e.mind.sessions === 1, e.mind);
  ok('R1 no Home win from it', !dayWins(S, { now, key: D, tz: DXB }).some(w => w.cat === 'mind'));
  const fin = dayEvidence({ calm: [{ at: at(D, '21:00'), minutes: 5, planned: 5 }] }, D, { now, tz: DXB });
  ok('R1 a finished calm still counts', fin.mind.met && fin.mind.finished === 1);
  ok('R1 a zero-minute or aborted calm is not finished', ['minutes', 'aborted'].every(k => !dayEvidence({ calm: [{ at: at(D, '21:00'), ...(k === 'minutes' ? { minutes: 0 } : { minutes: 5, aborted: true }) }] }, D, { now, tz: DXB }).mind.met));
}

// ---------- R2 pending meals on a no-calorie day ----------
{
  const D = '2026-12-16', now = at(D, '22:00');
  const S = { ...NOCAL, food: { log: [meal(D, '13:00', 'Lunch', { status: 'pending' }), meal(D, '20:00', 'Dinner', { confirmed: false })] } };
  const e = dayEvidence(S, D, { now, tz: DXB });
  ok('R2 two unconfirmed, pending meals do not meet a no-calorie day', e.nutrition.met === false && e.nutrition.meals === 0, e.nutrition);
  ok('R2 they are kept as partial progress (pending 2), not completion', e.nutrition.pending === 2, e.nutrition);
  ok('R2 no nutrition win', !dayWins(S, { now, key: D, tz: DXB }).some(w => w.cat === 'nutrition'));
  const real = { ...NOCAL, food: { log: [meal(D, '13:00', 'Lunch'), meal(D, '20:00', 'Dinner')] } };
  ok('R2 two confirmed meals still meet it', dayEvidence(real, D, { now, tz: DXB }).nutrition.met === true);
  ok('R2 one confirmed + one pending: one meal, not met', (x => x.meals === 1 && !x.met && x.pending === 1)(dayEvidence({ ...NOCAL, food: { log: [meal(D, '13:00', 'Lunch'), meal(D, '20:00', 'Dinner', { unconfirmed: true })] } }, D, { now, tz: DXB }).nutrition));
}

// ---------- R4 audit: drafts, deleted, invalid quantities, partial, imports, demo, duplicates, future, corrections ----------
{
  const D = '2026-12-16', now = at(D, '22:00'), tz = DXB;
  const bad = {
    draft: meal(D, '08:00', 'Breakfast', { draft: true }),
    statusDraft: meal(D, '08:05', 'Breakfast', { status: 'draft' }),
    deleted: meal(D, '09:00', 'Snack', { deleted: true }),
    deletedAt: meal(D, '09:05', 'Snack', { deletedAt: at(D, '10:00') }),
    zeroQty: meal(D, '10:00', 'Snack', { opts: { servings: 0 } }),
    zeroGrams: meal(D, '10:05', 'Snack', { opts: { grams: -20 } }),
    negKcal: meal(D, '11:00', 'Snack', { kcal: -50 }),
    nanKcal: meal(D, '11:05', 'Snack', { kcal: 'oops' }),
    blank: meal(D, '11:10', 'Snack', { kcal: '', protein: '' }),
    demo: meal(D, '12:00', 'Lunch', { demo: true }),
    future: meal('2026-12-17', '13:00', 'Lunch'),
    pendingClock: { ...meal(D, '22:05', 'Dinner'), at: now + 5 * 60e3 },
  };
  for (const [k, m] of Object.entries(bad)) {
    const e = dayEvidence({ ...NOCAL, food: { log: [m, meal(D, '13:00', 'Lunch')] } }, D, { now, tz });
    ok(`R4 meal: ${k} never makes a second meal`, e.nutrition.meals <= 1 && !e.nutrition.met, e.nutrition);
  }
  const dup = meal(D, '13:00', 'Lunch');
  ok('R4 the same meal imported twice is one meal', dayEvidence({ ...NOCAL, food: { log: [dup, { ...dup }] } }, D, { now, tz }).nutrition.meals === 1);
  const imported = meal(D, '19:00', 'Dinner', { source: 'import', importId: 'mfp-1' });
  ok('R4 a valid imported meal counts once, on the day it was eaten', dayEvidence({ ...NOCAL, food: { log: [meal(D, '13:00', 'Lunch'), imported, { ...imported, id: 'other' }] } }, D, { now, tz }).nutrition.meals === 2);
  ok('R4 a real zero-calorie item (water, black tea) is a valid record', recordWhy('meal', { at: at(D, '09:00'), kcal: 0, protein: 0 }, now) === null);
  // A correction edited in place keeps its id: an older copy of it (a replayed offline sync) is not a second meal.
  const orig = meal(D, '13:00', 'Lunch', { id: 'm1' }), edited = meal(D, '13:00', 'Lunch2', { id: 'm1', kcal: 450 });
  ok('R4 an edited meal and its stale copy are one meal', dayEvidence({ ...NOCAL, food: { log: [orig, edited] } }, D, { now, tz }).nutrition.meals === 1);
  // Classes and calm: an ended-early class is partial, not a completed class.
  const cls = { classes: [{ at: at(D, '18:00'), name: 'Spin', minutes: 10, completed: false }], plan: { days: [1, 2, 3, 4, 5] } };
  const ce = dayEvidence(cls, D, { now, tz });
  ok('R4 an unfinished class is not a training day', !ce.training.met, ce.training);
  ok('R4 a class with no duration recorded (older finished classes) still counts', dayEvidence({ classes: [{ at: at(D, '18:00'), name: 'Spin' }], plan: { days: [3] } }, D, { now, tz }).training.met);
  // Partial training: sets logged without a finish are kept (a win that says the work is saved) but plan completion is 0.
  const part = { plan: { days: [3] }, sessions: [{ workoutId: 'w1', workoutDay: D, workoutStart: at(D, '18:00'), at: at(D, '18:05'), ex: 'squat', reps: 5, kg: 40, setId: 's1' }] };
  const pe = dayEvidence(part, D, { now, tz });
  ok('R4 a partial session keeps its progress (sets 1) without plan completion (planDone 0)', pe.training.sets === 1 && pe.training.planDone === 0, pe.training);
  // Shared rule: the coaching and competition layers give the same reason for the same record.
  const same = [['meal', bad.draft], ['meal', bad.deleted], ['meal', bad.negKcal], ['meal', bad.demo], ['calm', { at: at(D, '21:00'), minutes: 2, early: true }], ['class', cls.classes[0]], ['meal', meal(D, '13:00', 'L', { status: 'pending' })]];
  ok('R4 one shared eligibility rule: compWhy is recordWhy', same.every(([k, x]) => compWhy(k, x, now) === recordWhy(k, x, now) && recordWhy(k, x, now) !== null), same.map(([k, x]) => [recordWhy(k, x, now), compWhy(k, x, now)]));
}

// ---------- Personal logging day vs community competition clock ----------
{
  // A Karachi member logs a set at 00:30 Karachi on Tuesday = 23:30 Dubai on Monday.
  const t = at('2026-12-15', '00:30', '+05:00'), now = at('2026-12-15', '12:00', '+05:00');
  const S = { plan: { days: [1, 2] }, sessions: [{ at: t, ex: 'squat', reps: 5, kg: 50, setId: 'k1' }] };
  ok('clock: personal day in Karachi is Tuesday', dayEvidence(S, '2026-12-15', { now, tz: KHI }).training.met && !dayEvidence(S, '2026-12-14', { now, tz: KHI }).training.met);
  const r = compRecords(S, { from: '2026-12-14', to: '2026-12-20', now });
  ok('clock: the competition day is Monday on the Dubai clock', r.trainDays.has('2026-12-14') && !r.trainDays.has('2026-12-15'), [...r.trainDays]);
  // Dubai midnight: 23:59:59 Monday vs 00:00:00 Tuesday on the community clock.
  const a = at('2026-12-14', '23:59:59'), b = at('2026-12-15', '00:00:00');
  ok('clock: Dubai midnight splits the community day exactly', keyOf(a, DXB) === '2026-12-14' && keyOf(b, DXB) === '2026-12-15');
  // Week boundary: Sunday 23:59:59 Dubai is still the old week; the score is the same whatever the phone's zone.
  const sun = at('2026-12-20', '23:59:59'), mon = at('2026-12-21', '00:00:00');
  ok('clock: Sunday 23:59:59 Dubai is the old competition week, 00:00 Monday the new one', compWeekKey(sun) === '2026-12-14' && compWeekKey(mon) === '2026-12-21');
  const scores = [DXB, KHI, LON, 'UTC'].map(z => withTZ(z, () => weekScore(S, compWeekStart(now), now, { rule: 'v1' }).score));
  ok('clock: the weekly score is the same on phones in Dubai, Karachi, London and UTC', new Set(scores).size === 1, scores);
}

// ---------- Travel ----------
{
  // Workout started in Dubai at 23:30 Monday (intended day frozen), sets continue after midnight, then she flies
  // to Karachi. Coaching: one training day, Monday. Competition v1: the community day of each set (current rule).
  const S = { plan: { days: [1] }, sessions: [
    { workoutId: 'trip', workoutDay: '2026-12-14', workoutZone: DXB, workoutStart: at('2026-12-14', '23:30'), at: at('2026-12-14', '23:40'), ex: 'squat', reps: 5, kg: 40, setId: 't1' },
    { workoutId: 'trip', workoutDay: '2026-12-14', workoutZone: DXB, workoutStart: at('2026-12-14', '23:30'), at: at('2026-12-15', '00:10'), ex: 'squat', reps: 5, kg: 40, setId: 't2' }],
    opportunities: [{ id: 'o-trip', workoutId: 'trip', day: '2026-12-14', slot: 'pm', status: 'completed', at: at('2026-12-15', '00:20'), rev: 1 }] };
  const now = at('2026-12-15', '18:00', '+05:00');
  const mon = dayEvidence(S, '2026-12-14', { now, tz: KHI }), tue = dayEvidence(S, '2026-12-15', { now, tz: KHI });
  ok('travel: a workout that crossed midnight is one coaching training day (its intended day)', mon.training.met && !tue.training.met, [mon.training.met, tue.training.met]);
  ok('travel: its sets stay with it (2 sets on Monday)', mon.training.sets === 2 && tue.training.sets === 0, [mon.training.sets, tue.training.sets]);
  ok('travel: one finished planned session', mon.training.planDone === 1);
}

// ---------- Daylight saving (Europe/London: BST from 29 Mar 2026 01:00 UTC; GMT from 25 Oct 2026 01:00 UTC) ----------
{
  const spring = Date.parse('2026-03-29T00:30:00Z'), springAfter = Date.parse('2026-03-29T23:30:00+01:00');
  ok('DST spring: 00:30 GMT and 23:30 BST on 29 Mar are the same London day', keyOf(spring, LON) === '2026-03-29' && keyOf(springAfter, LON) === '2026-03-29');
  const fallA = Date.parse('2026-10-25T00:30:00Z'), fallB = Date.parse('2026-10-25T01:30:00Z'); // 01:30 BST then 01:30 GMT
  ok('DST autumn: both 01:30s on 25 Oct are 25 Oct in London', keyOf(fallA, LON) === '2026-10-25' && keyOf(fallB, LON) === '2026-10-25');
  const S = { plan: { days: [0] }, sessions: [{ at: fallA, ex: 'squat', reps: 5, setId: 'a' }, { at: fallB, ex: 'squat', reps: 5, setId: 'b' }] };
  const now = Date.parse('2026-10-25T20:00:00Z');
  ok('DST autumn: two sets in the repeated hour are one London training day with 2 sets', withTZ(LON, () => dayEvidence(S, '2026-10-25', { now }).training.sets) === 2);
  // The competition week does not move on a London phone across a DST weekend.
  ok('DST: competition week keys are the Dubai Mondays on a London phone', withTZ(LON, () => compWeekKey(Date.parse('2026-03-29T12:00:00Z')) === '2026-03-23' && compWeekKey(Date.parse('2026-03-30T00:30:00+01:00')) === '2026-03-30'));
  // Personal safety follows the member's own day across the change (activity gate on the personal clock).
  const ill = { dayBrain: { days: { '2026-03-29': { ill: true } } } };
  ok('DST: an ill day on 29 Mar holds activity all that London day', withTZ(LON, () => [Date.parse('2026-03-29T00:30:00Z'), Date.parse('2026-03-29T22:30:00Z')].every(n => activityGate(ill, { now: n }).reason === 'ill')));
}

// ---------- Two workouts a day ----------
{
  const D = '2026-12-16', now = at(D, '22:00');
  const S = { plan: { days: [1, 3, 5] }, sessions: [
    { workoutId: 'am', workoutDay: D, workoutStart: at(D, '06:00'), at: at(D, '06:10'), ex: 'squat', reps: 5, kg: 60, setId: 'am1' },
    { workoutId: 'pm', workoutDay: D, workoutStart: at(D, '18:00'), at: at(D, '18:10'), ex: 'bench', reps: 5, kg: 40, setId: 'pm1' }],
    opportunities: [{ id: 'o-am', workoutId: 'am', day: D, slot: 'am', status: 'completed', at: at(D, '06:40'), rev: 1 }, { id: 'o-pm', workoutId: 'pm', day: D, slot: 'pm', status: 'completed', at: at(D, '18:40'), rev: 1 }] };
  const e = dayEvidence(S, D, { now, tz: DXB });
  ok('two a day: both sessions are kept (2 sessions, 2 finished)', e.training.sessions.length === 2 && e.training.planDone === 2);
  const ws = compWeekStart(now);
  ok('two a day: one training day for the competition under v1 and v2', ['v1', 'v2'].every(rule => weekScore(S, ws, now, { rule }).trainDays === 1));
}

// ---------- Late Watch sync ----------
{
  // Watch set at 20:00 Monday, synced on Wednesday with a phone copy of the same set already present.
  const set = { workoutId: 'wk', workoutDay: '2026-12-14', workoutStart: at('2026-12-14', '19:50'), at: at('2026-12-14', '20:00'), ex: 'squat', reps: 5, kg: 50, setId: 'w-1' };
  const watch = { ...set, sameWorkoutAs: 'wk', workoutId: 'wk-watch', device: 'watch', syncedAt: at('2026-12-16', '09:00') };
  const now = at('2026-12-16', '10:00'), S = { plan: { days: [1] }, sessions: [set, watch] };
  ok('late watch: counted on the day it happened (Monday), not the sync day', dayEvidence(S, '2026-12-14', { now, tz: DXB }).training.met && !dayEvidence(S, '2026-12-16', { now, tz: DXB }).training.met);
  ok('late watch: the watch copy of the same set counts once', dayEvidence(S, '2026-12-14', { now, tz: DXB }).training.sets === 1, dayEvidence(S, '2026-12-14', { now, tz: DXB }).training.sets);
  ok('late watch: competition counts it once on Monday', (r => r.sets.length === 1 && r.trainDays.has('2026-12-14'))(compRecords(S, { from: '2026-12-14', to: '2026-12-20', now })));
  // A late sync that lands after the board month closed: queued as a correction, never a rewrite.
  const late = { plan: { days: [1] }, sessions: [{ at: at('2026-11-23', '20:00'), ex: 'squat', reps: 5, setId: 'late' }] };
  const p = planUploads(late, { now: at('2026-12-02', '12:00'), uid: 'u', sent: { '2026-11-23': { score: 0, rev: 1 } } });
  ok('late watch: a sync after the month closed is a correction for review, not an upload', !p.rows.some(r => r.week === '2026-11-23') && p.corrections.some(c => c.week === '2026-11-23'), p);
}

// ---------- R3 the closed-period boundary (week 2026-11-23, 80 corrected to 0) ----------
{
  const W = '2026-11-23', sent = { [W]: { score: 80, rev: 1 } };
  const plan = iso => planUploads({}, { now: Date.parse(iso), uid: 'u', sent, tz: DXB });
  const open = plan('2026-11-30T23:59:59+04:00');
  ok('R3 23:59:59 Dubai 30 Nov: the correction to 0 is still open and is sent', open.rows.some(r => r.week === W && r.score === 0) && !open.corrections.length, open);
  for (const iso of ['2026-12-01T00:00:00+04:00', '2026-12-02T12:00:00+04:00']) {
    const q = plan(iso);
    ok(`R3 ${iso}: no rewrite of the closed week`, !q.rows.some(r => r.week === W), q.rows);
    ok(`R3 ${iso}: the correction is queued for review (80 → 0)`, q.corrections.some(c => c.week === W && c.was === 80 && c.now === 0), q.corrections);
  }
  // On a Karachi phone, 00:30 on 1 Dec local is still 23:30 on 30 Nov in Dubai (open); 01:00 local is Dubai midnight.
  ok('R3 the same boundary on a Karachi-clock phone (community clock, not the phone)', withTZ(KHI, () => plan('2026-12-01T00:30:00+05:00').rows.some(r => r.week === W) && !plan('2026-12-01T01:00:00+05:00').rows.some(r => r.week === W)));
  // Legitimate zero corrections while open: this week posted 30, records deleted, sent as 0.
  const now = at('2026-12-16', '12:00'), wk = compWeekKey(now);
  ok('R3 a legitimate correction to 0 in an open week is sent', planUploads({}, { now, uid: 'u', sent: { [wk]: { score: 30, rev: 1 } } }).rows.some(r => r.week === wk && r.score === 0));
  ok('R3 this week is always open (never queued)', !planUploads({}, { now, uid: 'u', sent: { [wk]: { score: 30, rev: 1 } } }).corrections.length);
}

// ---------- Scoring rule: launch switch vs SCORING.v2From, old storage, fresh profile ----------
{
  const mem = init => { const m = new Map(Object.entries(init)); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
  const ws = compWeekStart(at('2026-12-16', '12:00'));
  const saved = globalThis.localStorage;
  const rule = (storage, S = {}) => { globalThis.localStorage = storage; try { return SCORING.ruleFor(S, ws); } finally { globalThis.localStorage = saved; } };
  ok('rule: SCORING.v2From is null in this build', SCORING.v2From === null);
  ok('rule: a fresh profile and empty storage score every week under v1', rule(mem({})) === 'v1');
  ok('rule: old storage with the switch off scores v1', rule(mem({ shred_launch_flags_v1: '{"scoringV2":false}' })) === 'v1');
  ok('rule: old storage with the switch on still scores v1 while v2From is null', rule(mem({ shred_launch_flags_v1: '{"scoringV2":true}' })) === 'v1');
  ok('rule: corrupt old storage scores v1', rule(mem({ shred_launch_flags_v1: '{not json' })) === 'v1');
  ok('rule: an upload never uses the phone-only test date', (() => { globalThis.localStorage = mem({}); try { return SCORING.ruleFor({ flags: { scoringV2From: '2026-11-02' } }, ws, { local: false }); } finally { globalThis.localStorage = saved; } })() === 'v1');
  // A past v2From set by mistake cannot rerank a closed period: closed weeks only become corrections.
  const was = SCORING.v2From; SCORING.v2From = '2026-11-02';
  try {
    const S = { plan: { days: [1] }, sessions: [{ at: at('2026-11-23', '18:00'), ex: 'squat', reps: 5, setId: 'x' }] };
    const p = planUploads(S, { now: at('2026-12-16', '12:00'), uid: 'u', sent: { '2026-11-23': { score: 1, rev: 1 } } });
    ok('rule: a mistaken past v2From never rewrites a closed week (correction only)', !p.rows.some(r => r.week === '2026-11-23'));
  } finally { SCORING.v2From = was; }
}

console.log(`evidence-integrity: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
