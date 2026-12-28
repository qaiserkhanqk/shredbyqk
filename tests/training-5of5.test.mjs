// 14 Dec 2026 5/5 work (training): pace re-check from logged runs, one owner for light weeks, a personal three-tap
// readiness score, and habits that suggest the next (or an easier) step.
// Run: TZ=Asia/Dubai node tests/training-5of5.test.mjs
import * as RUN from '../js/running.js';
import * as P from '../js/personal.js';
import * as R1 from '../js/readyone.js';
import * as H from '../js/habits.js';

let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };
const DAY = 864e5, WEEK = 7 * DAY, NOW = new Date(2026, 11, 14, 9, 0).getTime();

/* ---------- 1. Paces re-checked against logged runs ---------- */
const v0 = RUN.vdot(5000, 25 * 60); // a 25:00 5 km test
const base = (runs, extra = {}) => ({ profile: { age: 35 }, run: { test: { at: NOW - 40 * DAY, kind: 5000, distM: 5000, secs: 1500, vdot: v0 }, plan: null, done: {}, log: [], ...extra }, runs });
const fast = { id: 'rA', at: NOW - 3 * DAY, title: 'Parkrun', distM: 5000, movingSec: 23 * 60, rpe: 9 };
let o = RUN.paceOffer(base([fast]), { now: NOW });
check('a clearly faster run → "Update your paces?" (up), offered not applied', o?.dir === 'up' && o.to > v0 && o.from === v0, JSON.stringify(o));
check('the offer shows its evidence: which run, distance and time', /Parkrun/.test(o?.text || '') && /5 km in 23:00/.test(o?.text || '') && o.runs[0].id === 'rA' && /Nothing changes unless you tap/.test(o.text));
check('the offer gives old and new paces', o.easy[0] !== o.easy[1] && o.threshold[0] !== o.threshold[1]);
const easySlow = [0, 2, 4, 6].map(d => ({ id: 'e' + d, at: NOW - d * DAY - DAY, distM: 8000, movingSec: 8 * 7 * 60, rpe: 3 }));
check('easy runs never lower paces (slow, effort 3/10)', RUN.paceOffer(base(easySlow), { now: NOW }) === null);
const unknownEffort = [1, 3].map(d => ({ id: 'u' + d, at: NOW - d * DAY, distM: 5000, movingSec: 30 * 60 }));
check('slow runs with no effort or heart rate recorded are unknown, never used to lower', RUN.paceOffer(base(unknownEffort), { now: NOW }) === null);
const hardSlow = [2, 9].map(d => ({ id: 'h' + d, at: NOW - d * DAY, title: 'Tempo', distM: 5000, movingSec: 27.5 * 60, rpe: 9 }));
o = RUN.paceOffer(base(hardSlow), { now: NOW });
check('two hard runs both clearly slower in 3 weeks → slower paces offered, both runs named', o?.dir === 'down' && o.runs.length === 2 && o.to < v0 && /Heat, a cold/.test(o.text), JSON.stringify(o));
check('one hard slow run alone → no offer', RUN.paceOffer(base([hardSlow[0]]), { now: NOW }) === null);
const hrHard = hardSlow.map(r => ({ ...r, rpe: undefined, hrAvg: 175 })); // 175 of an estimated 184 max
check('heart rate (no effort score) can mark a run hard', RUN.hardRun(hrHard[0], { age: 35 }) === true && RUN.paceOffer(base(hrHard), { now: NOW })?.dir === 'down');
check('heart rate clearly low marks a run not hard', RUN.hardRun({ hrAvg: 120 }, { age: 35 }) === false && RUN.hardRun({}, { age: 35 }) === null);
check('at most once every 3 weeks: an offer or answer 10 days ago → none', RUN.paceOffer(base([fast], { paceOfferAt: NOW - 10 * DAY }), { now: NOW }) === null);
check('…nor within 3 weeks of a new test', RUN.paceOffer({ ...base([fast]), run: { ...base([fast]).run, test: { ...base([]).run.test, at: NOW - 5 * DAY } } }, { now: NOW }) === null);
check('runs before the current test are not evidence', RUN.paceOffer(base([{ ...fast, at: NOW - 45 * DAY }]), { now: NOW }) === null);
check('a jump over 20% (GPS or entry error) is ignored', RUN.paceOffer(base([{ ...fast, movingSec: 17 * 60 }]), { now: NOW }) === null);
check('no paces set yet → no offer (the test sets them)', RUN.paceOffer({ ...base([fast]), run: { test: null } }, { now: NOW }) === null);
check('the fastest 5 km inside a longer run counts', RUN.paceOffer(base([{ id: 'L', at: NOW - DAY, distM: 12000, movingSec: 66 * 60, rpe: 6, best: { '5k': 23 * 60 } }]), { now: NOW })?.runs[0].what === 'the fastest 5 km in it');
o = RUN.paceOffer(base([fast]), { now: NOW });
const R2 = RUN.acceptPaceOffer(base([fast]).run, o, NOW);
check('Update: new paces from the run, old test kept to undo, next offer waits 3 weeks', R2.test.vdot === o.to && R2.test.runId === 'rA' && R2.test.prev.vdot === v0 && R2.paceOfferAt === NOW);
check('"Not now" also waits 3 weeks', RUN.paceOffer(base([fast], RUN.declinePaceOffer({}, NOW)), { now: NOW + DAY }) === null);

// Run lengths checked against what was logged.
const S5 = { profile: { age: 35 }, run: { test: null, plan: { id: 'k10', days: 3, startedAt: NOW - 2 * DAY, weeklyKm: 30, longestKm: 12 }, done: {}, log: [] }, runs: [{ id: 'x', at: NOW - 5 * DAY, distM: 5000, movingSec: 1800 }] };
const wk = RUN.runningWeek(S5, 1, { now: NOW });
check('a planned run over 10% past the longest logged run (last 30 days) gets a shorter suggestion', wk.check?.longest === 5 && wk.check.cap === 5.5 && wk.check.over.length > 0 && wk.check.over.every(x => x.suggestKm === 5.5) && /5\.5 km/.test(wk.check.note), JSON.stringify(wk.check));
check('no runs logged → unknown: no check, the plan stands', RUN.runningWeek({ ...S5, runs: [] }, 1, { now: NOW }).check === null);

/* ---------- 2. One owner for light weeks ---------- */
const lifts = (weeks, at0 = NOW - weeks * WEEK) => Array.from({ length: weeks * 2 }, (_, i) => ({ at: at0 + i * 3.5 * DAY, ex: ['squat', 'benchPress', 'row'][i % 3], kg: 60 + i, reps: 5 }));
const rough3 = [0, 1, 3].map(d => ({ at: NOW - d * DAY, level: 'easy' }));
let d = P.lightWeekDecision({ sessions: lifts(3), blockWeek: 4, now: NOW });
check('block week 4 alone → a light week starts, with its reason', d.light && d.start && d.kind === 'block' && d.reasons[0].id === 'block');
d = P.lightWeekDecision({ sessions: lifts(3), blockWeek: 4, prog: { lightAt: NOW - 10 * DAY }, now: NOW });
check('a light week ended 3 days ago + block week 4 → no second light week back to back (held, with why)', !d.light && d.held.some(h => h.id === 'block' && /less than a week ago/.test(h.text)), JSON.stringify(d));
d = P.lightWeekDecision({ sessions: lifts(3), checks: rough3, prog: { resets: [{ ex: 'squat', at: NOW - 5 * DAY }, { ex: 'benchPress', at: NOW - 2 * DAY }] }, now: NOW });
check('lifts backed off + 3 rough days → one light week with both reasons, not a light week plus an offer', d.light && d.start && d.kind === 'resets' && !d.offer && d.reasons.map(r => r.id).join() === 'resets,fatigue', JSON.stringify(d));
d = P.lightWeekDecision({ sessions: lifts(3), blockWeek: 4, prog: { lightAt: NOW - 3 * DAY }, checks: rough3, now: NOW });
check('in a light week: it carries on and nothing else starts', d.light && !d.start && d.kind === 'ongoing' && d.held.length === 2);
const back = [...lifts(4, NOW - 10 * WEEK), { at: NOW - 2 * DAY, ex: 'squat', kg: 50, reps: 5 }];
d = P.lightWeekDecision({ sessions: back, checks: rough3, blockWeek: 4, now: NOW });
check('coming back from a break: the ramp is lighter already, no light week stacked on it', !d.light && !d.offer && d.held.length >= 2 && /break/.test(d.held[0].text), JSON.stringify(d));
d = P.lightWeekDecision({ sessions: lifts(3), checks: rough3, now: NOW });
check('3 rough days, no recent light week → an offer (never automatic)', !d.light && d.offer?.why === 'fatigue');
d = P.lightWeekDecision({ sessions: lifts(3), checks: rough3, prog: { lightAt: NOW - 18 * DAY }, now: NOW });
check('3 rough days but a light week ended 11 days ago → no offer, held with why', !d.light && !d.offer && d.held[0]?.id === 'fatigue');
d = P.lightWeekDecision({ sessions: lifts(3), checks: rough3, prog: { lightOfferAt: NOW - 2 * DAY }, now: NOW });
check('offered in the last week already → not again', !d.offer && d.held[0]?.id === 'fatigue');
const rough2 = rough3.slice(0, 2);
check('what QK learned (easing) supports a fatigue offer from 2 rough days; without it, 2 are not enough',
  P.lightWeekDecision({ sessions: lifts(3), checks: rough2, learned: { load: 0.95 }, now: NOW }).offer?.why === 'fatigue' && !P.lightWeekDecision({ sessions: lifts(3), checks: rough2, now: NOW }).offer);
d = P.lightWeekDecision({ sessions: lifts(8), profile: { age: 55 }, now: NOW });
check('50+: every 5 training weeks → due (automatic)', d.light && d.start && d.kind === 'due');
check('athlete plans: the plan\'s deload week, not the gym month\'s week 4', P.lightWeekDecision({ sessions: lifts(3), athlete: true, blockWeek: 4, now: NOW }).light === false && P.lightWeekDecision({ sessions: lifts(3), athlete: true, athleteDeload: true, now: NOW }).kind === 'block');
check('nothing applies → no light week, no offer', (x => !x.light && !x.offer && !x.reasons.length)(P.lightWeekDecision({ sessions: lifts(3), now: NOW })));
check('a lighter day still blocks added sets (combine, 13 Dec fix kept)', P.combine({ load: 0.95, setDelta: 0 }, { load: 1, setDelta: 1 }).setDelta === 0);

/* ---------- 3. Readiness against the person's own usual answers ---------- */
const hist = (a, n = 12) => Array.from({ length: n }, () => ({ ...a }));
const today = { sleep: 'ok', sore: 'some', energy: 'ok' };
check('under 10 earlier answers: the fixed points, as before', P.readiness(today, { history: hist({ sleep: 'good', sore: 'none', energy: 'high' }, 9) }).basis === 'fixed' && P.readiness(today, { history: hist({ sleep: 'good', sore: 'none', energy: 'high' }, 9) }).level === P.readiness(today).level);
const usuallyGreat = P.readiness(today, { history: hist({ sleep: 'good', sore: 'none', energy: 'high' }) });
check('someone who usually feels great: an "OK, a bit sore, OK" day is lighter for them (one level, not straight to rest)', usuallyGreat.basis === 'personal' && usuallyGreat.level === 'easy' && P.readiness(today).level === 'normal', JSON.stringify(usuallyGreat));
const usuallySome = P.readiness(today, { history: hist(today) });
check('someone for whom that is a usual day: normal', usuallySome.basis === 'personal' && usuallySome.level === 'normal');
const chronic = hist({ sleep: 'bad', sore: 'very', energy: 'low' }), worst = P.readiness({ sleep: 'bad', sore: 'very', energy: 'low' }, { history: chronic });
check('safety floor: the fixed rough-day answers are never read as a normal day, even if usual', worst.level === 'easy' && worst.load < 1, JSON.stringify(worst));
const partial = P.readiness({ sleep: 'good' }, { history: hist({ sleep: 'ok', sore: 'some', energy: 'ok' }) });
check('unknown answers stay unknown: only the answered question is compared', partial.basis === 'personal' && partial.level === 'ready');
check('no answers at all: fixed scoring, normal day (nothing guessed)', P.readiness({}, { history: hist(today) }).basis === 'fixed' && P.readiness({}, { history: hist(today) }).level === 'normal');
const list = [{ at: 1, sleep: 'ok', sore: 'some', energy: 'ok' }, { at: 3, feel: 'great', est: true, sleepQ: 2, fatigue: 2, stress: 2, soreness: 2 }, { at: 2, sleep: 'bad', sore: 'none', energy: 'ok', feel: 'rough' }];
check('tapHistory: only answers with all three taps, oldest first; one-tap words are not guessed into them', JSON.stringify(R1.tapHistory(list).map(x => x.at)) === '[1,2]');

/* ---------- 4. Habits suggest the next step ---------- */
const kd = n => H.daysBack(NOW, n);
const stepsMap = (hitDays, missDays = []) => Object.fromEntries([...hitDays.map(n => [kd(n), 9000]), ...missDays.map(n => [kd(n), 4000])]);
const steady = { list: [{ id: 'st', kind: 'steps', target: 8000, since: kd(20) }], log: {} };
const days14 = Array.from({ length: 14 }, (_, i) => i + 1);
let offers = H.stepOffers(steady, { now: NOW, steps: stepsMap(days14.slice(0, 12), [13]) });
check('hit on 12 of 13 known days in 2 weeks → next step +1,000 steps, worded as a suggestion', offers[0]?.dir === 'up' && offers[0].to === 9000 && /12 of the 13 days/.test(offers[0].text) && /suggestion/.test(offers[0].text) && /coach/.test(offers[0].text), JSON.stringify(offers));
check('…and nothing changed by suggesting it', steady.list[0].target === 8000);
offers = H.stepOffers(steady, { now: NOW, steps: stepsMap([1, 2, 3], [4, 5, 6, 7, 8, 9, 10, 11]) });
check('hit on 3 of 11 known days → an easier step (7,000)', offers[0]?.dir === 'down' && offers[0].to === 7000);
offers = H.stepOffers(steady, { now: NOW, steps: stepsMap([1, 2, 3, 4, 5, 6]) });
check('only 6 known days (the rest unknown) → no suggestion: unknown days are not counted', offers.length === 0);
const water = { list: [{ id: 'w', kind: 'water', target: 2.5, since: kd(30) }], log: {} };
check('a manual habit with no ticks is unknown, never "missed" → no easier step', H.stepOffers(water, { now: NOW }).length === 0);
const waterLog = Object.fromEntries(days14.map(n => [kd(n), { w: true }]));
check('manual habit ticked every day → +0.25 litres', H.stepOffers({ ...water, log: waterLog }, { now: NOW })[0]?.to === 2.75);
check('a habit assigned under 2 weeks ago waits', H.stepOffers({ ...steady, list: [{ ...steady.list[0], since: kd(10) }] }, { now: NOW, steps: stepsMap(days14) }).length === 0);
const accepted = H.acceptStep(steady, H.stepOffers(steady, { now: NOW, steps: stepsMap(days14) })[0], NOW);
check('"Try it": the target changes, marked as the client\'s choice for the coach', accepted.list[0].target === 9000 && accepted.list[0].changed.by === 'client' && accepted.list[0].changed.from === 8000);
check('…and no new suggestion for 2 weeks after a change', H.stepOffers(accepted, { now: NOW + 3 * DAY, steps: stepsMap(days14) }).length === 0);
const declined = H.declineStep(steady, 'st', NOW);
check('"Not now" keeps it quiet for 2 weeks, target unchanged', H.stepOffers(declined, { now: NOW + 5 * DAY, steps: stepsMap(days14) }).length === 0 && declined.list[0].target === 8000);
check('the coach\'s own step is used, and the coach can switch suggestions off',
  H.stepOffers({ list: [{ ...steady.list[0], step: 500 }], log: {} }, { now: NOW, steps: stepsMap(days14) })[0]?.to === 8500 && H.stepOffers({ list: [{ ...steady.list[0], adapt: false }], log: {} }, { now: NOW, steps: stepsMap(days14) }).length === 0);
check('cleanHabit keeps a sensible coach step and adapt: false; drops a silly step', H.cleanHabit({ id: 's', kind: 'steps', target: 8000, step: 500, adapt: false }).step === 500 && H.cleanHabit({ id: 's', kind: 'steps', target: 8000, step: 500, adapt: false }).adapt === false && H.cleanHabit({ id: 's', kind: 'steps', target: 8000, step: 99999 }).step === undefined);
const prot = { list: [{ id: 'p', kind: 'protein', target: 150, since: kd(30) }], log: {} };
const pmap = Object.fromEntries(days14.map(n => [kd(n), 160]));
check('protein +10 g, but never suggested past 2.2 g/kg', H.stepOffers(prot, { now: NOW, protein: pmap })[0]?.to === 160 && H.stepOffers(prot, { now: NOW, protein: pmap, weightKg: 70 }).length === 0);
const bed = { list: [{ id: 'b', kind: 'bed', target: '23:00', since: kd(30) }], log: Object.fromEntries(days14.map(n => [kd(n), { b: true }])) };
check('bed time: 15 minutes earlier', H.stepOffers(bed, { now: NOW })[0]?.to === '22:45');
const pausedStore = { ...steady, pauses: [{ from: kd(14), to: kd(3) }] };
check('paused days are left out (too few known days left → no suggestion)', H.stepOffers(pausedStore, { now: NOW, steps: stepsMap(days14) }).length === 0);
check('today does not count (it isn\'t over)', H.stepOffers(steady, { now: NOW, steps: { ...stepsMap(days14.slice(0, 7)), [kd(0)]: 9000 } }).length === 1 && H.stepOffers(steady, { now: NOW, steps: { ...stepsMap(days14.slice(0, 6)), [kd(0)]: 9000 } }).length === 0);

// The coach's answer to a client's choice (applyAssignment).
const chosen = { ...accepted, at: new Date(NOW - 20 * DAY).toISOString() };
const keepTheirs = H.applyAssignment(chosen, { habits: [{ id: 'st', kind: 'steps', target: 9000 }], at: new Date(NOW).toISOString() }, NOW);
check('coach keeps the client\'s target: the change stays marked as theirs', keepTheirs.list[0].target === 9000 && keepTheirs.list[0].changed?.by === 'client' && !keepTheirs.stepOff);
const coachWins = H.applyAssignment(chosen, { habits: [{ id: 'st', kind: 'steps', target: 8000 }], at: new Date(NOW).toISOString() }, NOW);
check('coach sets another target: the coach\'s wins, and suggestions for it wait 2 weeks', coachWins.list[0].target === 8000 && !coachWins.list[0].changed && H.stepOffers(coachWins, { now: NOW + 5 * DAY, steps: stepsMap(days14) }).length === 0);

// The hybrid week's shape (no keys, no done flags) works with logCheck too.
const hyWeek = { days: [{ at: NOW + DAY, items: [{ kind: 'run', title: 'Long run', km: 9 }] }, { at: NOW - 3 * DAY, items: [{ kind: 'run', title: 'Past run', km: 9 }] }] };
const hc = RUN.logCheck({ runs: [{ at: NOW - 2 * DAY, distM: 6000 }] }, hyWeek, { now: NOW });
check('logCheck on a hybrid-shaped week: only upcoming runs over the cap', hc.cap === 6.6 && hc.over.length === 1 && hc.over[0].title === 'Long run');

check('cleanHabit keeps a 2.75 L water target (a suggested 0.25 L step survives the coach saving it)', H.cleanHabit({ id: 'w', kind: 'water', target: 2.75 }).target === 2.75 && H.cleanHabit({ id: 'w', kind: 'water', target: 2.71 }).target === 2.7);

if (fail) { console.log(`${fail} FAILED`); process.exit(1); }
console.log('training-5of5: all pass');
