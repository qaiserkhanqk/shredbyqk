// Department check: longevity, blood work and metabolic signals (launch department audit, 17 Dec 2026;
// docs/launch/department-checks.md). Pins current behaviour only, including the known gap that a metabolic and
// inflammation result set is applied as many separate changes, not one coordinated preview with clinical approval.
// 18 Dec 2026: the known gap is closed (one preview, user control); see the L1 checks.
// Run: TZ=Asia/Dubai node tests/dept-longevity.test.mjs
import * as BP from './helpers/bloods-off.mjs'; // js/bloodsplan.js with the blood switch off, the state these checks describe (27 Dec 2026); on: tests/bloods-switch.test.mjs
import * as B from '../js/bloods.js';
import { LIB } from '../js/library.js';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d ? '  — ' + JSON.stringify(d) : ''}`); };
const NOW = Date.UTC(2026, 11, 17), DAY = 864e5;
const e = (id, si, x = {}) => ({ id, si, unit: B.marker(id).units[0], at: NOW - 3 * DAY, ...x });
const metabolic = () => ({ profile: { sex: 'male', age: 40 }, longevity: { bloods: [e('hba1c', 6.8, { hi: 6.4 }), e('glucose', 7.5, { lo: 3.9, hi: 6.9 }), e('tg', 2.6, { hi: 1.7 }), e('hscrp', 5, { hi: 3 })] } });

const S = metabolic(), card = BP.update(S, NOW);
const kinds = card.added.map(k => k.split(':')[1]);
// 18 Dec 2026: L1 fixed. The three KNOWN GAP checks above pinned the old behaviour (21 changes active at once, repeats,
// no preview). They now check the fix: the same rules still decide what is suggested (21 rule-level suggestions, no new
// thresholds), but they wait in ONE preview, each listed once, and none applies until the person accepts.
ok('the same rules still suggest the same 21 rule-level changes (no new thresholds)', card.added.length === 21, card.added);
const P = BP.preview(S);
ok('L1: one plan preview, not 21 separate changes', !!P && P.count < 21 && P.count === new Set(P.groups.flatMap(g => g.items.map(i => i.action))).size, P && P.count);
const allItems = P.groups.flatMap(g => g.items);
ok('L1: each suggestion is listed once (walk after meals once, with the three results behind it)', allItems.filter(i => i.action === 'walkAfterMeals').length === 1 && allItems.find(i => i.action === 'walkAfterMeals').reasons.length === 3, allItems.map(i => i.action));
ok('L1: "see your doctor" is listed once, not four times', P.doctor.filter(t => /doctor/i.test(t)).length === new Set(P.doctor).size && kinds.filter(k => k === 'seeDoctor').length === 4 && P.doctor.length <= 2, P.doctor);
ok('L1: the preview covers calories, meals, activity, strength, stress and recovery', P.groups.map(g => g.id).join() === 'calories,meals,activity,strength,stress,recovery');
ok('L1: calories and stress say "no change" (no rule changes them)', P.groups.find(g => g.id === 'calories').items.length === 0 && /stay the same/.test(P.groups.find(g => g.id === 'calories').none) && P.groups.find(g => g.id === 'stress').items.length === 0);
ok('L1: nothing applies before the person decides (no food, training or recovery change active)', BP.active(S.bloodPlan).every(c => c.area === 'nudge') && BP.foodBias(S).dishes.length === 0 && BP.todayNotes(S.bloodPlan).length === 0);
ok('L1: every suggestion is visibly "not reviewed"', P.review.status === 'not-reviewed' && /Not reviewed/.test(P.review.text));
ok('L1: each result behind it shows its date, value and unit, lab range and how it was entered', P.sources.length === 4 && P.sources.every(x => x.date && x.value != null && x.unit && /lab range/.test(x.range) && x.rangeSource === 'lab' && /not recorded|Typed|Read from/.test(x.extraction.text)), P.sources);
ok('L1: easy cardio asked for by three results is one item at the largest ask (2 a week), not 6', allItems.find(i => i.action === 'easyCardio').perWeek === 2);
// Change: untick "fewer sweets", take easy cardio once a week instead of twice, accept the rest.
const sweets = allItems.find(i => i.action === 'lessSugar').keys, rest = allItems.filter(i => i.action !== 'lessSugar').flatMap(i => i.keys);
BP.decide(S, 'accept', rest, { perWeek: { easyCardio: 1 } }, NOW);
ok('L1 change: the ticked lines apply, the unticked one still waits', BP.active(S.bloodPlan).some(c => c.action === 'walkAfterMeals') && sweets.every(k => S.bloodPlan.changes[k]?.pending));
ok('L1 change: fewer sessions than suggested is allowed', BP.active(S.bloodPlan).filter(c => c.action === 'easyCardio').every(c => c.perWeek === 1));
ok('L1 change: more sessions than suggested is not', (() => { const T = metabolic(); BP.update(T, NOW); BP.decide(T, 'accept', null, { perWeek: { easyCardio: 5 } }, NOW); return BP.active(T.bloodPlan).filter(c => c.action === 'easyCardio').every(c => c.perWeek === 2); })());
BP.decide(S, 'decline', sweets, {}, NOW);
ok('L1 decline: a declined line is gone and not suggested again for the same result', sweets.every(k => !S.bloodPlan.changes[k]) && (BP.update(S, NOW + 1000)?.added.length ?? 0) === 0 && !BP.preview(S));
ok('L1: accepted and declined lines are in the dated plan history', BP.planHistory(S).some(h => h.lines.some(l => /^Added: /.test(l.text))) && BP.planHistory(S).some(h => h.lines.some(l => /^Declined: /.test(l.text))));
ok('L1 decline all: nothing from the results is applied', (() => { const T = metabolic(); BP.update(T, NOW); BP.decide(T, 'decline', null, {}, NOW); return BP.active(T.bloodPlan).every(c => c.area === 'nudge') && !BP.preview(T); })());
ok('L1: a result read from a report says so, and a "<" value is not called exact', BP.extraction({ via: 'report', q: '<', lo: 1 }).text.startsWith('Read from your report') && !BP.extraction({ via: 'report', q: '<' }).exact);
ok('L1: the coach sees a suggestion as pending until it is accepted', (() => { const T = metabolic(); BP.update(T, NOW); return BP.forSync(T).changes.filter(c => c.area !== 'nudge').every(c => c.pending); })());
// What does NOT stack: the training and food effects are applied once each (once accepted: 18 Dec 2026, L1).
BP.decide(S, 'accept', null, {}, NOW);
const items = [['squat', 3, 8, 90], ['rdl', 3, 8, 90], ['lunge', 3, 10, 60], ['plank', 3, '30s', 45]];
// 22 Dec 2026 (QK one-phone brief §4): no blood rule has a recorded clinical review, so in the app accepted suggestions
// are notes and change nothing (tests/onephone-rules-gate.test.mjs). These two checks are about what happens once rules
// ARE reviewed, so they pass REVIEWED; without it they would pass for the wrong reason (nothing applied at all).
const REVIEWED = () => true;
const days = [0, 1, 2, 3].map(d => BP.forSession(items, S.bloodPlan, LIB, { dayIndex: d, planLen: 4, have: ['bodyweight', 'dumbbell', 'barbell'], approved: REVIEWED }));
ok('…and the three cardio changes do add cardio once reviewed (the check above is not empty)', days.some(r => r.items.some(it => /^cardio/.test(it[0]))), days.map(r => r.items.map(i => i[0])));
ok('three "easy cardio" changes still add at most one cardio item to a session', days.every(r => r.items.filter(it => /^cardio/.test(it[0])).length <= 1), days.map(r => r.items.map(i => i[0])));
ok('a deload check never removes sets from the first two lifts', days.every(r => r.items[0][1] === 3 && r.items[1][1] === 3));
const fb = BP.foodBias(S, { approved: REVIEWED });
ok('food changes merge into one list with no repeated dish', fb.dishes.length === new Set(fb.dishes).size && fb.avoid.length === new Set(fb.avoid).size, fb);
ok('every change can be undone', (() => { const k = card.added[0]; BP.undo(S, k); return !BP.active(S.bloodPlan).some(c => c.key === k); })());
ok('running the same upload again adds nothing', (BP.update(S, NOW + 1000)?.added.length ?? 0) === 0);
// Results with no lab range, or very old, do not drive the plan.
const noRange = { profile: { sex: 'male', age: 40 }, longevity: { bloods: [e('hba1c', 6.8)] } };
ok('a result with no lab range printed changes nothing', (BP.update(noRange, NOW)?.added.length ?? 0) === 0);
console.log(fail ? `dept-longevity: ${fail} of ${pass + fail} FAILED` : `dept-longevity: all ${pass} pass`);
process.exit(fail ? 1 : 0);
