// Leaderboard and reward integrity (V300 audit, Phase 2, 18 Dec 2026): one canonical eligibility layer for competition
// evidence, grouped on the community clock. Synthetic data only.
// Run: TZ=Asia/Dubai node tests/comp-evidence.test.mjs (the file also switches process.env.TZ itself for check D).
//
// Reproduced on 80ccedf4 before the fix:
//   A. a deleted one-rep workout earned 8 training points (v1 read every logged set, deleted or not);
//   B. two demo meals earned 4 food points (the board's food check skipped the demo filter Home uses);
//   C. a zero-minute calm session ended early earned 2 mind points;
//   D. the same records scored differently on a phone set to Asia/Karachi, Asia/Dubai or UTC (training, check-in,
//      calm and food days were grouped by the phone's own calendar day).
import { weekScore, monthTotals, ranked } from '../js/leaderboard.js';
import { planUploads, markSent } from '../js/scoresync.js';
import { compWeekStart, compWeekKey } from '../js/periods.js';
import { sessionIndex, dayEvidence } from '../js/evidence.js';
import { firstEligibleAction } from '../js/firstaction.js';

let C = {};
try { C = await import('../js/compevidence.js'); } catch { /* not built yet */ }
let pass = 0, fail = 0;
const ok = (name, cond, info) => { if (cond) { pass++; console.log('ok  ', name); } else { fail++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info)); } };

const at = (key, hm, off = '+04:00') => new Date(`${key}T${hm}:00${off}`).getTime();
const MON = '2026-12-14', TUE = '2026-12-15', WED = '2026-12-16', THU = '2026-12-17', FRI = '2026-12-18', SAT = '2026-12-19', SUN = '2026-12-20';
const WS = compWeekStart(at(WED, '12:00')), NOW = at(SUN, '21:00');
const PLAN = { plan: { days: [1, 2, 4, 5] }, profile: { startedAt: at('2026-11-01', '09:00') } };
const set = (id, key, hm, extra = {}) => ({ workoutId: 'w-' + id, opportunityId: 'o-' + id, workoutStart: at(key, hm), workoutDay: key, workoutZone: 'Asia/Dubai', at: at(key, hm), ex: 'squat', reps: 5, kg: 60, setId: `${id}-${hm}`, ...extra });
const outcome = (id, key, status = 'completed', extra = {}) => ({ id: 'o-' + id, workoutId: 'w-' + id, day: key, slot: 'pm', status, at: at(key, '20:00'), rev: 1, ...extra });
const meal = (key, hm, meal, extra = {}) => ({ id: `m-${key}-${hm}`, at: at(key, hm), meal, name: 'Rice and chicken', kcal: 600, protein: 40, carbs: 70, fat: 15, low: 500, high: 700, ...extra });
const both = (S, now = NOW) => ['v1', 'v2'].map(rule => weekScore(S, WS, now, { rule }));

// ---------- A. Deleted one-rep workout ----------
const delFlag = { ...PLAN, sessions: [set('d', MON, '18:00', { reps: 1, deleted: true })], opportunities: [outcome('d', MON)] };
const delRec = { ...PLAN, sessions: [set('e', MON, '18:00', { reps: 1 })], opportunities: [outcome('e', MON), { ...outcome('e', MON, 'deleted'), rev: 2, at: at(MON, '21:00') }] };
const delAt = { ...PLAN, sessions: [set('f', MON, '18:00', { reps: 1, deletedAt: at(MON, '20:00') })] };
for (const [name, S] of [['flag', delFlag], ['outcome record', delRec], ['deletedAt', delAt]]) {
  const [a, b] = both(S);
  ok(`A deleted one-rep workout (${name}) earns no training points under v1 or v2`, a.parts.train === 0 && b.parts.train === 0 && a.trainDays === 0, [a.parts.train, b.parts.train]);
}
const oneSet = { ...PLAN, sessions: [set('g', MON, '18:00', { reps: 1 })], opportunities: [outcome('g', MON)] };
ok('A a genuinely prescribed one-set session, finished, qualifies under v1 and v2 (8)', both(oneSet).every(r => r.parts.train === 8));
const abandoned = { ...PLAN, sessions: [set('h', MON, '18:00', { reps: 1, aborted: true })] };
ok('A an abandoned (aborted) workout qualifies under neither rule', both(abandoned).every(r => r.parts.train === 0));
const stopped = { ...PLAN, sessions: [set('i', MON, '18:00', { reps: 3 })], opportunities: [outcome('i', MON, 'stopped')] };
ok('A a stopped session: no v2 completion, but recognised privately (loggedDays 1)', both(stopped)[1].parts.train === 0 && both(stopped)[1].loggedDays === 1);

// ---------- B. Demo meals ----------
const demo = { food: { log: [meal(MON, '13:00', 'Lunch', { demo: true }), meal(MON, '20:00', 'Dinner', { demo: true })] } };
ok('B two demo meals earn no food points', both(demo).every(r => r.parts.food === 0 && r.foodDays === 0), both(demo).map(r => r.parts.food));
const real = { food: { log: [meal(MON, '13:00', 'Lunch'), meal(MON, '20:00', 'Dinner')] } };
ok('B two real meals (no calorie target) are one food day (4)', both(real).every(r => r.parts.food === 4));
ok('B a deleted or unconfirmed meal does not count', weekScore({ food: { log: [meal(MON, '13:00', 'Lunch'), meal(MON, '20:00', 'Dinner', { deleted: true })] } }, WS, NOW).parts.food === 0
  && weekScore({ food: { log: [meal(MON, '13:00', 'Lunch'), meal(MON, '20:00', 'Dinner', { unconfirmed: true })] } }, WS, NOW).parts.food === 0);
ok('B a future-dated meal does not count', weekScore({ food: { log: [meal(MON, '13:00', 'Lunch'), meal(SUN, '23:30', 'Dinner')] } }, WS, at(SUN, '12:00')).parts.food === 0);

// ---------- C. Unfinished calm ----------
const early = { calm: [{ at: at(TUE, '21:00'), minutes: 0, planned: 5, early: true }] };
ok('C a zero-minute calm session ended early earns no mind points', both(early).every(r => r.parts.mind === 0), both(early).map(r => r.parts.mind));
ok('C a stopped-early calm with some minutes earns nothing either (not finished)', weekScore({ calm: [{ at: at(TUE, '21:00'), minutes: 2, planned: 5, early: true }] }, WS, NOW).parts.mind === 0);
ok('C an aborted calm earns nothing', weekScore({ calm: [{ at: at(TUE, '21:00'), minutes: 5, aborted: true }] }, WS, NOW).parts.mind === 0);
ok('C a finished calm still earns 2', weekScore({ calm: [{ at: at(TUE, '21:00'), minutes: 5, planned: 5 }] }, WS, NOW).parts.mind === 2);

// ---------- D. Identical records under three device time zones ----------
// Each record sits within an hour of a community midnight, so a phone-day grouping would split or merge days.
const edge = {
  ...PLAN,
  sessions: [set('k', MON, '23:30', { reps: 5 }), set('l', TUE, '00:30', { reps: 5 })], opportunities: [outcome('k', MON), outcome('l', TUE)],
  readiness: [{ at: at(WED, '23:40'), sleepH: 7, sleepQ: 2, fatigue: 2, stress: 2, soreness: 2 }, { at: at(THU, '00:20'), sleepH: 7, sleepQ: 2, fatigue: 2, stress: 2, soreness: 2 }],
  calm: [{ at: at(FRI, '23:50'), minutes: 5, planned: 5 }, { at: at(SAT, '00:10'), minutes: 5, planned: 5 }],
  food: { log: [meal(SAT, '13:00', 'Lunch'), meal(SAT, '23:30', 'Dinner')], steps: { [MON]: 9000, [THU]: 8500 } },
};
const zones = ['Asia/Karachi', 'Asia/Dubai', 'UTC'], was = process.env.TZ;
for (const rule of ['v1', 'v2']) {
  const out = zones.map(z => { process.env.TZ = z; const r = weekScore(edge, WS, NOW, { rule }); return JSON.stringify({ s: r.score, p: r.parts, t: r.trainDays, f: r.foodDays, st: r.stepDays, c: r.checkDays }); });
  process.env.TZ = was;
  ok(`D ${rule}: identical competition scores under Asia/Karachi, Asia/Dubai and UTC`, out[0] === out[1] && out[1] === out[2], out);
}
process.env.TZ = 'UTC';
const utc = weekScore(edge, WS, NOW, { rule: 'v1' });
process.env.TZ = was;
ok('D the community day is used: two sessions either side of Dubai midnight are two training days (15 points)', utc.trainDays === 2 && utc.parts.train === 15, [utc.trainDays, utc.parts.train]);
ok('D the week key is the community Monday on every phone', zones.every(z => { process.env.TZ = z; const k = compWeekKey(NOW); process.env.TZ = was; return k === MON; }));

// ---------- Canonical layer ----------
ok('layer: module exists', typeof C.compWhy === 'function' && typeof C.compRecords === 'function');
if (C.compWhy) {
  const why = x => C.compWhy('set', x, NOW);
  ok('layer: each exclusion names its reason', why({ ...set('z', MON, '10:00'), demo: true }) === 'demo' && why({ ...set('z', MON, '10:00'), deleted: true }) === 'deleted'
    && why({ ...set('z', MON, '10:00'), aborted: true }) === 'aborted' && why({ ...set('z', MON, '10:00'), at: NOW + 864e5 }) === 'future'
    && why({ ...set('z', MON, '10:00'), unconfirmed: true }) === 'unconfirmed' && why({ ...set('z', MON, '10:00'), reps: 0 }) === 'invalid' && why(set('z', MON, '10:00')) === null);
  ok('layer: an unfinished calm is "unfinished"', C.compWhy('calm', { at: at(TUE, '21:00'), minutes: 0, early: true }, NOW) === 'unfinished');
  const recs = C.compRecords({ sessions: [set('d1', MON, '10:00'), set('d1', MON, '10:00')], calm: [{ at: at(TUE, '21:00'), minutes: 5 }, { at: at(TUE, '21:00'), minutes: 5 }] }, { from: MON, to: SUN, now: NOW });
  ok('layer: duplicates are dropped and counted', recs.sets.length === 1 && recs.calm.length === 1 && recs.excluded.duplicate === 2, recs.excluded);
}

// v304 repro. Invalid durations and two meal timestamps alone earned 14 unearned points.
{
  const t = at(SAT, '08:00'), bad = { ...PLAN, calm: [{ at: t, minutes: -5 }], classes: [{ at: t, minutes: 0 }],
    food: { log: [{ at: t }, { at: t + 1000 }] } };
  const opts = { now: NOW, tz: 'Asia/Dubai' }, day = dayEvidence(bad, SAT, opts);
  ok('invalid records earn no weekly points in either rule', both(bad).every(r => r.score === 0));
  ok('invalid records create no Home win or first action', !day.training.met && !day.nutrition.met && !day.mind.met && !firstEligibleAction(bad, opts));
  ok('old weekly total can be corrected to zero at next sync', planUploads(bad, { now: NOW, uid: 'u1', sent: { [MON]: { score: 14 } } }).rows.some(row => row.week === MON && row.score === 0));
  const broken = [null, undefined, false, ' ', 'oops', [], {}, NaN, Infinity, -1];
  ok('bad meal numbers stay missing', broken.every(v => ['kcal', 'protein'].every(k => C.compWhy('meal', meal(SAT, '08:00', 'Breakfast', { [k]: v }), NOW) === 'invalid')));
  ok('real zeros and numeric imports remain valid', C.compWhy('meal', { at: t, kcal: '30', protein: 0 }, NOW) === null);
  ok('bad durations are rejected in either format', [...broken, 0].every(v => ['calm', 'class'].every(k => ['minutes', 'mins'].every(field => C.compWhy(k, { at: t, [field]: v }, NOW) === 'unfinished'))));
  ok('older completed entries without duration still count', both({ ...PLAN, classes: [{ at: t, name: 'Spin' }], calm: [{ at: t }] }).every(r => r.trainDays === 1 && r.parts.mind === 2));
  ok('pending or stopped classes are not finished', both({ ...PLAN, classes: [{ at: t, minutes: 10, status: 'pending' }, { at: t + 1000, minutes: 10, completed: false }] }).every(r => !r.trainDays));
  const late = { ...PLAN, food: { log: [meal(FRI, '17:00', 'Lunch'), meal(FRI, '23:30', 'Dinner')] } };
  ok('food on a selected community day agrees across phone zones', dayEvidence(late, FRI, opts).nutrition.meals === 2);
}

// ---------- Acceptance: offline sync, history, reconciliation ----------
const genuine = { ...PLAN, sessions: [set('p', WED, '07:00'), set('q', WED, '18:00')], opportunities: [outcome('p', WED), outcome('q', WED)],
  calm: [{ at: at(TUE, '21:00'), minutes: 5 }], food: { log: [meal(MON, '13:00', 'Lunch'), meal(MON, '20:00', 'Dinner')] } };
const replayed = { ...genuine, sessions: [...genuine.sessions, ...genuine.sessions.map(s => ({ ...s }))], calm: [...genuine.calm, { ...genuine.calm[0] }], food: { log: [...genuine.food.log, ...genuine.food.log.map(e => ({ ...e }))] } };
ok('sync: records replayed after an offline sync add no points', both(genuine).every((r, i) => JSON.stringify(r.parts) === JSON.stringify(both(replayed)[i].parts)), [both(genuine)[0].parts, both(replayed)[0].parts]);
const up1 = planUploads(genuine, { now: NOW, uid: 'u1' }), sent = markSent({}, up1.rows), up2 = planUploads(replayed, { now: NOW + 6e4, uid: 'u1', sent });
ok('sync: no second upload for the replayed records', up1.rows.length >= 1 && up2.rows.length === 0, up2.rows);
const idx = sessionIndex(genuine, WED, WED, { now: NOW, tz: 'Asia/Dubai' })[WED] || [];
ok('history: two genuine sessions on one day both stay in history; the board counts one training day', idx.length === 2 && weekScore(genuine, WS, NOW).trainDays === 1);
const weekly = [{ client_id: 'a', week: '2026-11-30', score: 40 }, { client_id: 'a', week: '2026-12-07', score: 60 }, { client_id: 'a', week: '2026-12-14', score: 50 },
  { client_id: 'b', week: '2026-12-07', score: 70 }, { client_id: 'b', week: '2026-12-14', score: 30 }];
const month = monthTotals(weekly, '2026-12', { asOf: '2026-12-14' });
ok('reconcile: each month total is the sum of that person\'s weekly rows in the month', month.every(m => m.total === weekly.filter(w => w.client_id === m.client_id && ['2026-11-30', '2026-12-07', '2026-12-14'].includes(w.week)).reduce((a, w) => a + w.score, 0)), month);
ok('reconcile: monthly order follows the weekly average from each person\'s first week', month[0].client_id === 'a' && month[0].score === 50 && month[1].score === 50 && month[0].rank === month[1].rank);
ok('reconcile: weekly ranks are the weekly scores in order', ranked(weekly.filter(w => w.week === '2026-12-14')).map(r => r.client_id).join() === 'a,b');

console.log(fail ? `comp-evidence: ${fail} failed, ${pass} passed` : `comp-evidence: all pass (${pass})`);
process.exit(fail ? 1 : 0);
