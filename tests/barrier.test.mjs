// Repeated friction: "What got in the way?" (launch brief §09). Run: node tests/barrier.test.mjs
import * as BR from '../js/barrier.js';
let fails = 0; const check = (n, ok, d = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); if (!ok) fails++; };
const NOW = Date.parse('2026-12-15T14:00:00'), DAY = 864e5;
const base = () => ({ plan: { days: [1, 3, 5], setAt: NOW - 30 * DAY }, sessions: [], profile: {} });

check('no known plan start → never asks (days before sign-up were never planned)', BR.due({ plan: { days: [1, 3, 5] }, sessions: [], profile: {} }, NOW) === null);
check('no plan days → never asks', BR.due({ plan: {}, sessions: [] }, NOW) === null);
const S = base();
check('missed planned days are counted from the last two weeks', BR.missedDays(S, NOW).length === 6, BR.missedDays(S, NOW).length);
check('2+ missed → asks', BR.due(S, NOW)?.missed === 6);
const S2 = base(); S2.sessions = BR.missedDays(S2, NOW).slice(1).map(t => ({ at: t + 9 * 36e5 }));
check('only 1 missed → does not ask', BR.due(S2, NOW) === null);
const S3 = base(); S3.sessions = BR.missedDays(S3, NOW).map(t => ({ at: t + 9 * 36e5, demo: true }));
check('demo sessions do not count as training', BR.due(S3, NOW) !== null);
const S4 = base(); S4.plan.setAt = NOW - 2 * DAY;
check('a plan made 2 days ago is not "missed" before it existed', BR.missedDays(S4, NOW).length <= 1);
// Asking rhythm
const A = base(); BR.answered(A, 'time', NOW);
check('asked once → not again for 3 weeks', BR.due(A, NOW + 5 * DAY) === null && BR.due(A, NOW + 22 * DAY) !== null);
const L = base(); BR.notNow(L, NOW);
check('"Not now" waits two weeks', BR.due(L, NOW + DAY) === null && BR.due(L, NOW + 15 * DAY) !== null);
const O = base(); BR.stopAsking(O);
check('"Don\'t ask again" is final', BR.due(O, NOW + 100 * DAY) === null);
const R = base(); R.rehab = { active: true };
check('rehab-only clients are not asked (rehab has its own check)', BR.due(R, NOW) === null);
// Proposals: nothing changes until accept; accept + undo round-trip.
const P = base(), before = JSON.stringify(P.plan);
const pt = BR.proposal(P, 'time');
check('time → shorter sessions proposed, nothing changed yet', pt.kind === 'change' && pt.to === 30 && JSON.stringify(P.plan) === before);
BR.accept(P, pt, NOW);
check('accept applies it', P.plan.minutes === 30);
BR.undo(P);
check('undo puts it back exactly', JSON.stringify(P.plan) === before, JSON.stringify(P.plan));
const E = base(), pe = BR.proposal(E, 'energy');
check('tired → one fewer day, the last weekday becomes rest', pe.kind === 'change' && JSON.stringify(pe.to) === '[1,3]' && /Friday becomes a rest day/.test(pe.line));
BR.accept(E, pe, NOW); BR.undo(E);
check('…and undo restores the days', JSON.stringify(E.plan.days) === '[1,3,5]');
const E2 = base(); E2.plan.days = [1, 4];
check('never proposes fewer than 2 days', BR.proposal(E2, 'energy').kind === 'route');
const T2 = base(); T2.plan.minutes = 25;
check('never proposes sessions under 20 minutes; already short → busy-day tool instead', BR.proposal(T2, 'time').kind === 'route' || BR.proposal(T2, 'time').to >= 20);
check('pain → route to the pain check, with a see-a-professional line', BR.proposal(base(), 'pain').go === 'pain' && /doctor or physio/.test(BR.proposal(base(), 'pain').line));
check('something else → nothing changes', BR.proposal(base(), 'other').kind === 'none');
check('no shame words in any line', !BR.OPTIONS.concat(['time', 'energy', 'pain', 'place', 'motivation', 'other'].map(id => ({ label: BR.proposal(base(), id).line }))).some(o => /lazy|fail|streak|should have|excuse/i.test(o.label)));
process.exit(fails ? 1 : 0);
