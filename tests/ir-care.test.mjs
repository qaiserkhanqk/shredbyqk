// Injury & Recovery brief §03 and §05 F (25 Dec 2026, care helper): the care details behind the daily card
// (js/ir-care.js) and sport done outside the app (js/ir-load.js).
// Run: TZ=Asia/Dubai node tests/ir-care.test.mjs   (and again with TZ=Asia/Karachi)
import fs from 'fs';
import * as C from '../js/ir-care.js';
import * as L from '../js/ir-load.js';
import { COND, CONDITIONS } from '../js/rehab.js';
import { STRENGTH_TESTS } from '../js/assess.js';
import { ROM_TESTS } from '../js/rom.js';
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d !== undefined ? '  — ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 600) : ''}`); };
const NOW = new Date(2026, 11, 25, 10, 0, 0).getTime(), DAY = 864e5, eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const plan = (over = {}) => ({ cond: 'mcl', startedAt: NOW - 30 * DAY, phase: 0, injured: 'L', acts: ['Walk downstairs'], psfs: [], checkins: [], tests: [], notes: [], consult: { goal: 'sport', duration: 'recent' }, sessionsPerWeek: 3, ...over });

// ---------- 1. one goal ----------
let p = plan();
ok('goal: the intake activity until the member writes their own', C.goalOf(p).text === 'Walk downstairs' && C.goalOf(p).source === 'intake-activity');
ok('goal: the intake choice when no activity was named', C.goalOf(plan({ acts: [] })).text === 'your sport' && C.goalOf(plan({ acts: [], consult: null })) === null && C.goalOf(null) === null);
const before = JSON.stringify({ c: p.checkins, t: p.tests, ph: p.phase, acts: p.acts });
ok('goal: set in the member\'s own words', C.setGoal(p, '  Bowl a full   spell again ', { now: NOW }).changed && C.goalOf(p).text === 'Bowl a full spell again' && C.goalOf(p).source === 'member');
C.setGoal(p, 'Play club cricket', { now: NOW + DAY });
ok('goal: changing it keeps the earlier goal with its dates and resets nothing', p.goal.history.length === 1 && p.goal.history[0].text === 'Bowl a full spell again' && p.goal.history[0].to === NOW + DAY && before === JSON.stringify({ c: p.checkins, t: p.tests, ph: p.phase, acts: p.acts }));
ok('goal: history for the reports, oldest first, current last', eq(C.goalHistory(p).map(g => g.text), ['Bowl a full spell again', 'Play club cricket']) && C.goalHistory(p)[1].to === null);
ok('goal: the same text again changes nothing; an empty goal is refused', C.setGoal(p, 'Play club cricket').changed === false && C.setGoal(p, '   ').ok === false && p.goal.text === 'Play club cricket');
ok('goal: capped at one line', C.setGoal(plan(), 'x'.repeat(500)).goal.text.length === C.GOAL_MAX);

// ---------- 2. before a test ----------
ok('pre-test: asked for hop, balance and single-leg tests, not for a seated range test', ['hopSingle', 'slBalance', 'slSitToStand', 'tug', 'chairStand30', 'sideHop', 'landingFPPA'].every(C.needsPreTest) && !C.needsPreTest('kneeFlexion') && !C.needsPreTest('gripScale') && !C.needsPreTest(''));
ok('pre-test: every such test id exists in the app', Object.keys({ ...STRENGTH_TESTS, ...ROM_TESTS }).filter(C.needsPreTest).length >= 10);
ok('pre-test: clear space, support in reach, steady → go on', C.preTestCheck({ space: true, support: true, unsteady: false }).ok);
ok('pre-test: a blank answer is not a yes or a no', ['space', 'support', 'unsteady'].every(k => { const a = { space: true, support: true, unsteady: false }; a[k] = null; const r = C.preTestCheck(a); return !r.ok && r.why === 'unanswered' && r.missing === k; }) && !C.preTestCheck({}).ok);
ok('pre-test: unsteady or a recent fall → the test waits', C.preTestCheck({ space: true, support: true, unsteady: true }).why === 'unsteady');
ok('pre-test: no space or nothing to hold → the test waits', C.preTestCheck({ space: false, support: true, unsteady: false }).why === 'no-space' && C.preTestCheck({ space: true, support: false, unsteady: false }).why === 'no-support');
ok('pre-test: being alone does not block on its own', C.preTestCheck({ space: true, support: true, unsteady: false, nearby: false }).ok);
p = plan(); C.recordPreTest(p, 'hopSingle', { space: true, support: false, unsteady: false }, { now: NOW });
ok('pre-test: the answers and the outcome are kept', p.care.preTests.length === 1 && p.care.preTests[0].ok === false && p.care.preTests[0].why === 'no-support' && p.care.preTests[0].test === 'hopSingle');

// ---------- 3. prescribed against actual ----------
const pres = [['quadSet', '3×10'], ['wallSit', '5×30 s'], ['walk', '20 min']];
let row = C.recordSession(p, { prescribed: pres, actual: [{ id: 'quadSet', done: true }, { id: 'wallSit', done: true, dose: '3×30 s' }, { id: 'walk', done: false }, { id: 'calfRaise', done: true }], now: NOW });
ok('session: what was set and what was done are stored separately', eq(row.prescribed.map(x => x.dose), ['3×10', '5×30 s', '20 min']) && row.actual.length === 4 && eq(pres, [['quadSet', '3×10'], ['wallSit', '5×30 s'], ['walk', '20 min']]));
ok('session: a different dose, a skipped exercise and an extra one are each named', eq(row.diff, [{ id: 'wallSit', kind: 'dose', prescribed: '5×30 s', actual: '3×30 s' }, { id: 'walk', kind: 'skipped' }, { id: 'calfRaise', kind: 'extra' }]));
ok('session: a variant is recorded as a variant', C.sessionDiff([{ id: 'squat', dose: '3×8' }], [{ id: 'squat', done: true, variant: 'to a chair' }])[0].kind === 'variant');
ok('session: an exercise nobody reported is "not recorded", never "done"', C.sessionDiff([{ id: 'a', dose: '1' }], [])[0].kind === 'not-recorded' && C.sessionDiff([{ id: 'a', dose: '1' }], [{ id: 'a', done: null }])[0].kind === 'not-recorded');

// ---------- 4. signals that disagree ----------
const sig = over => plan({ checkins: [{ at: NOW - 20 * DAY, during: 6 }, { at: NOW - 2 * DAY, during: 2 }], psfs: [{ at: NOW - 20 * DAY, score: 6 }, { at: NOW - 2 * DAY, score: 3 }], ...over });
let d = C.divergence(sig(), { now: NOW });
ok('divergence: pain better while function gets worse → ask for a review', d.diverges && d.action === 'request-review' && d.signals.pain === 'better' && d.signals.function === 'worse');
ok('divergence: never adds load', d.addLoad === false && !Object.keys(d).some(k => /progress|increase|load$/i.test(k) && k !== 'addLoad'));
ok('divergence: everything improving together is not a divergence', C.divergence(sig({ psfs: [{ at: NOW - 20 * DAY, score: 3 }, { at: NOW - 2 * DAY, score: 7 }] }), { now: NOW }).diverges === false);
ok('divergence: one known signal is not enough, and the unknown ones are named', (x => !x.diverges && x.action === null && x.missing.includes('confidence') && x.missing.includes('motion'))(C.divergence(plan({ checkins: [{ at: NOW - 9 * DAY, during: 5 }, { at: NOW - DAY, during: 1 }] }), { now: NOW })));
ok('divergence: no data → unknown, not "fine"', (x => !x.diverges && x.known.length === 0 && x.missing.length === 4)(C.divergence(plan(), { now: NOW })));
ok('divergence: motion falling while pain eases counts', C.divergence(plan({ checkins: [{ at: NOW - 20 * DAY, during: 6 }, { at: NOW - DAY, during: 2 }], tests: [{ at: NOW - 20 * DAY, test: 'kneeFlexion', value: 120 }, { at: NOW - DAY, test: 'kneeFlexion', value: 100 }] }), { now: NOW }).diverges);
ok('divergence: confidence falling while pain eases counts', (() => { const q = plan({ checkins: [{ at: NOW - 20 * DAY, during: 6 }, { at: NOW - DAY, during: 2 }] }); C.setFeeling(q, { confidence: 'most' }, { now: NOW - 15 * DAY }); C.setFeeling(q, { confidence: 'low' }, { now: NOW - DAY }); return C.divergence(q, { now: NOW }).signals.confidence === 'worse' && C.divergence(q, { now: NOW }).diverges; })());
ok('divergence: small wobbles are "same"', C.divergence(plan({ checkins: [{ at: NOW - 9 * DAY, during: 3 }, { at: NOW - DAY, during: 2 }], psfs: [{ at: NOW - 9 * DAY, score: 5 }, { at: NOW - DAY, score: 6 }] }), { now: NOW }).diverges === false);
ok('divergence: readings outside the window are left out', C.divergence(sig(), { now: NOW, days: 1 }).known.length === 0);

// ---------- 5. a missed session ----------
p = plan();
ok('missed: five reasons', eq(C.MISSED_REASONS, ['time', 'equipment', 'unsure', 'symptoms', 'other']));
let nx = C.recordMissed(p, 'time', { now: NOW });
ok('missed for time: no shorter version is offered because none is approved', C.missedNext(p, 'time', { cond: COND.mcl }).next === 'no-short' && C.missedNext(p, 'time', { cond: COND.mcl }).short == null);
ok('missed: never a make-up session, the week\'s target is unchanged', MISSED_ALL().every(x => x.makeUp === 0 && x.weekTarget === 3) && p.sessionsPerWeek === 3 && nx.makeUp === 0);
function MISSED_ALL() { return [...C.MISSED_REASONS, null].map(r => C.missedNext(plan(), r, { cond: COND.mcl })); }
ok('missed for symptoms: the safety check comes next', C.missedNext(p, 'symptoms').next === 'safety-check');
ok('missed for equipment: no swap is made up', C.missedNext(p, 'equipment').next === 'no-swap');
ok('missed: optional, a skip is kept with no reason; an unknown reason is not stored as one', (C.recordMissed(p, null), C.recordMissed(p, 'laziness'), p.care.missed.map(x => x.reason).join() === 'time,,'));
ok('no programme in the catalogue carries a shorter version today', CONDITIONS.every(c => c.phases.every((_, i) => C.approvedShort(c, i, { now: NOW }) === null)));
const short = so => ({ phases: [{ short: { exercises: [['quadSet', '2×10']], signOff: so } }] });
ok('a shorter version counts only when signed, by a named professional, and in date', C.approvedShort(short({ reviewer: 'R', profession: 'Physiotherapist', signedAt: NOW - DAY, reviewDue: NOW + DAY }), 0, { now: NOW })?.exercises.length === 1
  && C.approvedShort(short(null), 0, { now: NOW }) === null && C.approvedShort(short({ reviewer: 'R', profession: '', signedAt: NOW - DAY, reviewDue: NOW + DAY }), 0, { now: NOW }) === null
  && C.approvedShort(short({ reviewer: 'R', profession: 'Physiotherapist', signedAt: NOW - 9 * DAY, reviewDue: NOW - DAY }), 0, { now: NOW }) === null
  && C.approvedShort(short({ reviewer: 'R', profession: 'Physiotherapist', signedAt: NOW + DAY, reviewDue: NOW + 9 * DAY }), 0, { now: NOW }) === null);

// ---------- 6. confidence and pressure ----------
p = plan({ restrictions: { text: 'No pivoting' } });
ok('feeling: saved as private, and a blank form saves nothing', C.setFeeling(p, {}).ok === false && C.setFeeling(p, { confidence: 'low', pressure: 'a-lot' }, { now: NOW }).review === true && p.care.feel[0].private === true);
ok('feeling: an unknown value is not stored', C.setFeeling(plan(), { confidence: 'brilliant', pressure: 'none' }).ok === false);
ok('coach: nothing without the member\'s consent', C.coachView(p, {}) === null && C.coachView(p, { consent: { limits: true } }) === null);
const cv = C.coachView(p, { consent: { coach: true, limits: true, phase: true }, cond: COND.mcl });
ok('coach: functional limits and the phase name only', eq(Object.keys(cv).sort(), ['avoid', 'limits', 'paused', 'phaseName']) && cv.limits[0] === 'No pivoting' && Object.keys(cv).every(k => C.COACH_FIELDS.includes(k)));
ok('coach: never pain, confidence, pressure, notes, cause of a pause or the condition name', !/feel|confidence|pressure|checkins|notes|cond|reason|low|a-lot/.test(JSON.stringify(cv)));
ok('coach: limits not consented → not shown', C.coachView(p, { consent: { coach: true, phase: true }, cond: COND.mcl }).limits === undefined);

// ---------- 7, 8 ----------
ok('persistent pain: from the intake answer only', C.persistentPain(plan({ consult: { duration: 'persistent' } })) && !C.persistentPain(plan()) && !C.persistentPain(null));
p = plan(); C.setWork(p, ['lifting', 'shifts', 'lifting', 'juggling'], { now: NOW });
ok('work duties: kept as chosen, unknown ones dropped, never a fit note', eq(p.care.work.duties, ['lifting', 'shifts']) && p.care.work.fitNote === false);

// ---------- 10. how an episode ended ----------
ok('end: five separate states', eq(C.END_STATES, ['completed', 'stopped', 'paused', 'lost', 'discharged']));
ok('end: finishing the last phase is completed, not discharged', C.endState(plan({ endedAt: NOW, discharged: { at: NOW } })) === 'completed');
ok('end: stopping early is stopped; an end with no record is never upgraded to completed', C.endState(plan({ endedAt: NOW, endReason: 'stopped' })) === 'stopped' && C.endState(plan({ endedAt: NOW })) === 'stopped');
ok('end: a pause is a pause', C.endState(plan({ paused: { reason: 'x' }, checkins: [{ at: NOW - 60 * DAY }] }), { now: NOW }) === 'paused');
ok('end: no check-in for four weeks reads as lost to follow-up, not as recovered', C.endState(plan({ checkins: [{ at: NOW - 29 * DAY }] }), { now: NOW }) === 'lost' && C.endState(plan({ checkins: [{ at: NOW - 3 * DAY }] }), { now: NOW }) === null);
ok('end: discharged needs a signature from a verified professional', C.endState(plan({ endedAt: NOW, discharge: { signedBy: { name: 'Typed Name', verified: false }, signedAt: NOW } })) === 'stopped' && C.endState(plan({ endedAt: NOW, discharge: { signedBy: { name: 'V', verified: true }, signedAt: NOW } })) === 'discharged' && C.endState(plan({ endedAt: NOW, discharge: { signedBy: { name: 'V' }, signedAt: NOW } })) === 'stopped');
p = plan({ endedAt: NOW - 100 * DAY, endReason: 'completed' });
ok('recurrence: no check without recorded consent', C.recurrenceDue(p, { now: NOW }).length === 0);
C.setRecurrenceConsent(p, true, { now: NOW - 100 * DAY });
ok('recurrence: with consent, due near three months, then near six', eq(C.recurrenceDue(p, { now: NOW }).map(x => x.days), [91]) && eq(C.recurrenceDue(p, { now: NOW + 100 * DAY }).map(x => x.days), [91, 182]) && C.recurrenceDue(p, { now: NOW - 20 * DAY }).length === 0);
ok('recurrence: "it came back" leads to a fresh assessment, never the old plan restarted', C.answerRecurrence(p, 91, true, { now: NOW }).next === 'assessment' && C.recurrenceDue(p, { now: NOW }).length === 0 && C.answerRecurrence(p, 182, null).ok === false);
ok('recurrence: consent withdrawn → no checks', (C.setRecurrenceConsent(p, false), C.recurrenceDue(p, { now: NOW + 200 * DAY }).length === 0));

// ---------- 11. rheumatology ----------
p = plan({ cond: 'raExercise' });
let r = C.recordRheum(p, { fatigue: 7, stiffness: 'over60', flare: true, hotJoint: false }, { now: NOW });
ok('rheum: fatigue, morning stiffness and a flare are kept; a routine flare changes no medicine', r.routineFlare && r.route === null && r.medicines === 'unchanged' && p.care.rheum[0].fatigue === 7 && p.care.rheum[0].stiffness === 'over60');
r = C.recordRheum(p, { flare: true, hotJoint: true }, { now: NOW });
ok('rheum: a hot swollen joint is never a routine flare: urgent, exercise off', r.route === 'urgent' && r.exerciseOff && r.routineFlare === false);
ok('rheum: "not sure" about a hot joint is treated the cautious way', C.recordRheum(p, { hotJoint: 'unsure' }).route === 'urgent');
ok('rheum: blanks stay blank', (x => x.row.fatigue === null && x.row.stiffness === null && x.row.flare === null && x.row.hotJoint === null && x.route === null && !x.routineFlare)(C.recordRheum(plan(), {})));

// ---------- 9 and F. sport outside the app ----------
// 27 Dec 2026 (safety brief): the check-in now has its pain answer, as the app writes it; without one it is a note, not a bout of work.
const S = { sessions: [], rehab: { active: plan({ checkins: [{ at: NOW - 2 * DAY + 3600e3, during: 2 }] }), history: [] } };
ok('sport: needs a sport and the minutes (or cricket deliveries)', L.addExternal(S, { minutes: 30 }).why === 'sport' && L.addExternal(S, { sport: 'football' }).why === 'minutes' && !S.rehab.external?.length);
const at = NOW - 5 * 3600e3;
ok('cricket: role, run-up, intensity, balls per spell, deliveries, spells and rest days are kept', (x => x.ok && eq(x.row.cricket, { role: 'pace-bowler', runUp: 'full', bowled: true, deliveries: 36, spells: 3, ballsPerSpell: 12, restDays: 2 }) && x.row.intensity === 'hard' && x.row.kind === 'nets')(L.addExternal(S, { sport: 'Cricket', kind: 'nets', minutes: 60, intensity: 'hard', at, cricket: { role: 'pace-bowler', runUp: 'full', bowled: true, deliveries: 36, spells: 3, ballsPerSpell: 12, restDays: 2 } }, { now: NOW })));
L.addExternal(S, { sport: 'Cricket', kind: 'nets', minutes: 60, intensity: 'hard', at, cricket: { role: 'pace-bowler', deliveries: 36, spells: 3, ballsPerSpell: 12, restDays: 2, bowled: true } }, { now: NOW });
ok('sport: the same report twice is one entry', S.rehab.external.length === 1);
L.addExternal(S, { sport: 'cricket', kind: 'match', minutes: 180, intensity: 'hard', at: NOW - 3 * DAY, cricket: { role: 'pace-bowler', bowled: true, deliveries: 48, spells: 2, ballsPerSpell: 30, restDays: 1 } }, { now: NOW });
let w = L.cricketWorkload(S, { now: NOW });
ok('cricket: the week adds up nets, matches, deliveries, spells, bowling days', w.sessions === 2 && w.nets === 1 && w.matches === 1 && w.deliveries === 84 && w.spells === 5 && w.longestSpell === 30 && w.bowlingDays === 2 && w.hardSessions === 2 && w.restDays === 2);
ok('cricket: unknown stays unknown, a batter\'s session has no deliveries', (x => x.row.cricket.deliveries === null && x.row.cricket.bowled === null && x.row.intensity === null)(L.externalEntry({ sport: 'cricket', minutes: 40, cricket: { role: 'batter' } }, { now: NOW })));
ok('sport load: no signed values, so no flag and no automation', (f => f.flag === null && f.why === 'no-signed-values' && f.automation === false)(L.workloadFlag(w)) && L.workloadFlag(w, { signOff: { reviewer: 'x' } }).automation === false);
// combined load, counted once
S.sessions = [{ at: NOW - DAY, ex: 'squat', reps: 8 }, { at: NOW - DAY + 20 * 6e4, ex: 'squat', reps: 8 }];
L.addExternal(S, { sport: 'gym', kind: 'training', minutes: 30, at: NOW - DAY + 10 * 6e4 }, { now: NOW });
let cl = L.combinedLoad(S, { from: NOW - 7 * DAY, to: NOW + 1 });
ok('combined load: gym sets, a rehab check-in day and sport are each one bout', cl.bouts.filter(b => b.source === 'gym').length === 1 && cl.bouts.filter(b => b.source === 'rehab').length === 1 && cl.bouts.filter(b => b.source === 'sport').length === 2, cl.bouts.map(b => b.source));
ok('combined load: a reported session the app already recorded is not counted twice', cl.duplicates.length === 1 && cl.duplicates[0].of === 'gym' && cl.bouts.length === 4);
ok('combined load: unknown minutes are counted as unknown, not as zero', cl.unknownMinutes === 1 && cl.minutes === 20 + 60 + 180);
ok('combined load: recorded rehab sets and that day\'s check-in are one bout', (() => { const S2 = { sessions: [{ at: NOW - DAY, rehab: true }], rehab: { active: plan({ checkins: [{ at: NOW - DAY + 3600e3 }] }) } }; const x = L.combinedLoad(S2, { from: NOW - 3 * DAY, to: NOW }); return x.bouts.length === 1 && x.bouts[0].source === 'rehab'; })());
ok('combined load: nothing outside the window', L.combinedLoad(S, { from: NOW + DAY, to: NOW + 2 * DAY }).bouts.length === 0);
// concussion
ok('concussion: the medical route, no same-day return, no self-clearance', eq(L.CONCUSSION_ROUTE, { route: 'medical', level: 'urgent', sameDayReturn: false, selfClear: false, exercise: 'off' }));
const H = { rehab: {} }; L.reportHeadKnock(H, { now: NOW });
ok('concussion: the same day, never back', L.headReturn(H, { now: NOW + 3600e3 }).ok === false && L.headReturn(H, { now: NOW + 3600e3 }).why === 'same-day');
ok('concussion: days later with no clearance, still no', L.headReturn(H, { now: NOW + 9 * DAY }).why === 'needs-medical-clearance');
H.rehab.head[0].cleared = { at: NOW + 5 * DAY, by: { name: 'The athlete', verified: false } };
ok('concussion: the athlete (or any unverified name) cannot clear it', L.headReturn(H, { now: NOW + 9 * DAY }).ok === false);
H.rehab.head[0].cleared = { at: NOW + 3600e3, by: { name: 'Dr V', verified: true } };
ok('concussion: a clearance dated the same day does not count', L.headReturn(H, { now: NOW + 9 * DAY }).ok === false);
H.rehab.head[0].cleared = { at: NOW + 5 * DAY, by: { name: 'Dr V', verified: true } };
ok('concussion: a verified professional\'s later clearance does', L.headReturn(H, { now: NOW + 9 * DAY }).ok === true && L.headReturn({ rehab: {} }).ok === true);
// no generative substitution anywhere in these modules
const src = ['ir-care', 'ir-load', 'ir-daily', 'ir-daily-ui', 'ir-episodes'].map(f => fs.readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8')).join('\n');
ok('no network call, model call or random choice in the care modules', !/\bfetch\(|XMLHttpRequest|Math\.random|anthropic|openai|generate\(/i.test(src));
ok('the care modules never write a dose, a phase or a session target', !/\.(phase|doseLevel|painLimit|sessionsPerWeek)\s*(=|\+=|-=|\+\+|--)(?!=)/.test(src));

console.log(fail ? `${fail} FAILED (${pass + fail})` : `ALL PASS (${pass})`);
process.exit(fail ? 1 : 0);
