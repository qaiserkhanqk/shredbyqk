// Repeated friction: "What got in the way?" (launch brief §09). Run: node tests/barrier.test.mjs
// 17 Dec 2026 (QK master prompt rev 3, "First implementation priority" §4–§5 and section B "Canonical event,
// opportunity and plan model"): deliberate behaviour change. A planned day with no log is now UNKNOWN, never missed;
// only an explicit "Skipping today" (S.oppLog 'missed') counts. The tests that counted silent days now record the
// skips explicitly, and the recurring-change tests go through review → commit. Every protection is still asserted:
// no known start, 2-in-14-days, 21-day gap, 14-day snooze, "Don't ask again", rehab-only, min 2 days, min 20 minutes.
import * as BR from '../js/barrier.js';
import * as OPP from '../js/opportunity.js';
let fails = 0; const check = (n, ok, d = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); if (!ok) fails++; };
const NOW = Date.parse('2026-12-15T14:00:00'), DAY = 864e5;
const base = () => ({ plan: { days: [1, 3, 5], setAt: NOW - 30 * DAY }, sessions: [], profile: {} });
const plannedKeys = S => OPP.range(S, OPP.keyAdd(OPP.todayKey(NOW), -14), OPP.keyAdd(OPP.todayKey(NOW), -1), NOW).map(x => x.key);
const skip = (S, keys) => { S.oppLog = keys.map(day => ({ day, id: 'plan', status: 'missed', at: NOW - DAY })); return S; };
const skipped = () => skip(base(), plannedKeys(base()));

check('no known plan start → never asks (days before sign-up were never planned)', BR.due(skip({ plan: { days: [1, 3, 5] }, sessions: [], profile: {} }, plannedKeys(base())), NOW) === null);
check('no plan days → never asks', BR.due({ plan: {}, sessions: [] }, NOW) === null);
check('silence is not a miss: six planned days with no log → 0 missed, 6 unknown, no question', BR.missedDays(base(), NOW).length === 0 && BR.unknownDays(base(), NOW) === 6 && BR.due(base(), NOW) === null);
const S = skipped();
check('confirmed skips are counted from the last two weeks', BR.missedDays(S, NOW).length === 6, BR.missedDays(S, NOW).length);
check('2+ confirmed → asks', BR.due(S, NOW)?.missed === 6);
const S2 = skip(base(), plannedKeys(base()).slice(0, 1));
check('only 1 confirmed → does not ask', BR.due(S2, NOW) === null);
const S3 = skipped(); S3.sessions = plannedKeys(S3).map(k => ({ at: OPP.keyAdd(k, 0) && new Date(`${k}T09:00:00`).getTime(), demo: true }));
check('demo sessions do not count as training', BR.due(S3, NOW) !== null);
// 21 Dec 2026 (QK 4.7 brief B1-3): real working sets (5 reps at 40 kg). A record with no reps, time or distance is not
// training under the shared rule (js/evidence.js recordWhy); the expectation below is unchanged.
const S3b = skipped(); S3b.sessions = plannedKeys(S3b).slice(1).map(k => ({ at: new Date(`${k}T18:00:00`).getTime(), ex: 'squat', reps: 5, kg: 40 }));
check('training later the same day beats "Skipping today"', BR.missedDays(S3b, NOW).length === 1);
const S4 = skipped(); S4.plan.setAt = NOW - 2 * DAY;
check('a plan made 2 days ago is not "missed" before it existed', BR.missedDays(S4, NOW).length <= 1);
// Asking rhythm
const A = skipped(); BR.answered(A, 'time', NOW);
check('asked once → not again for 3 weeks', BR.due(A, NOW + 5 * DAY) === null && BR.due(skip(A, [...plannedKeys(base()), ...['2026-12-28', '2026-12-30', '2027-01-01', '2027-01-04']]), NOW + 22 * DAY) !== null);
const L = skipped(); BR.notNow(L, NOW);
check('"Not now" waits two weeks', BR.due(L, NOW + DAY) === null && BR.due(skip(L, ['2026-12-18', '2026-12-21', '2026-12-23', '2026-12-25', '2026-12-28']), NOW + 15 * DAY) !== null);
const O = skipped(); BR.stopAsking(O);
check('"Don\'t ask again" is final', BR.due(O, NOW + 100 * DAY) === null);
const R = skipped(); R.rehab = { active: true };
check('rehab-only clients are not asked (rehab has its own check)', BR.due(R, NOW) === null);
// Proposals: just today by default; nothing changes until accept; accept + undo round-trip.
const P = base(); P.plan.minutes = 60; OPP.trackPlan(P, NOW); const before = JSON.stringify(P.plan);
const pt = BR.proposal(P, 'time', { now: NOW });
check('time → a shorter version today, nothing changed yet', pt.kind === 'exception' && pt.ex.mins === 30 && JSON.stringify(P.plan) === before);
BR.accept(P, pt, NOW);
check('accepting today: plan unchanged, today capped, a dated record kept', JSON.stringify(P.plan) === before && P.timeCap?.mins === 30 && OPP.exceptionOn(P, OPP.todayKey(NOW))?.kind === 'time');
BR.undoToday(P, NOW);
check('undo today removes the cap and the record', !P.timeCap && !OPP.exceptionOn(P, OPP.todayKey(NOW)));
const pf = BR.review(P, BR.proposal(P, 'time', { scope: 'forward', now: NOW }), NOW);
check('going forward → a reviewed proposal with a before/after preview', pf.kind === 'change' && pf.after === 30 && /60/.test(pf.preview.before) && /30/.test(pf.preview.after) && JSON.stringify(P.plan) === before);
check('commit applies it once', BR.commit(P, pf, NOW).ok && P.plan.minutes === 30 && BR.commit(P, pf, NOW).already === true);
check('undo puts it back exactly', BR.undo(P, NOW).ok && JSON.stringify(P.plan) === before, JSON.stringify(P.plan));
const E = base(); OPP.trackPlan(E, NOW); const pe = BR.proposal(E, 'energy', { scope: 'forward', now: NOW });
check('tired, going forward → one fewer day, chosen to keep the others spaced (not just the last weekday)', pe.kind === 'change' && pe.after.length === 2 && /becomes a rest day/.test(pe.line) && pe.choices.length === 2);
BR.accept(E, pe, NOW); BR.undo(E, NOW);
check('…and undo restores the days', JSON.stringify(E.plan.days) === '[1,3,5]');
check('tired, just today → "Change today\'s session" (shorter or rest), never a weekly change', BR.proposal(base(), 'energy').go === 'todayChange');
const E2 = base(); E2.plan.days = [1, 4];
check('never proposes fewer than 2 days', BR.proposal(E2, 'energy', { scope: 'forward' }).kind === 'route');
const T2 = base(); T2.plan.minutes = 25;
check('never proposes sessions under 20 minutes; already short → busy-day tool instead', BR.proposal(T2, 'time').kind === 'route' || BR.proposal(T2, 'time').ex.mins >= 20);
const T3 = base(); T3.plan.minutes = { 1: 60, 3: 45, 5: 60 };
check('per-day minutes (Training → time per day) are understood, never turned into NaN', (() => { const p = BR.proposal(T3, 'time', { scope: 'forward', now: NOW }); return p.kind === 'change' && Object.values(p.after).every(Number.isFinite); })());
check('pain → route to the pain check, with a see-a-professional line', BR.proposal(base(), 'pain').go === 'pain' && /doctor or physio/.test(BR.proposal(base(), 'pain').line));
check('something else → nothing changes', BR.proposal(base(), 'other').kind === 'none');
check('no shame words in any line', !BR.OPTIONS.concat(['time', 'energy', 'pain', 'place', 'motivation', 'other'].flatMap(id => ['today', 'forward'].map(sc => ({ label: BR.proposal(base(), id, { scope: sc }).line })))).some(o => /lazy|fail|streak|should have|excuse/i.test(o.label)));
process.exit(fails ? 1 : 0);
