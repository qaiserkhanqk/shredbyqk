/**
 * Acceptance journey 04 (docs/founder/2026-12-23/acceptance-journeys.md):
 * "Tired, stressed, knee discomfort, possible period, missed workout, 25 minutes".
 *
 * ONE synthetic woman carries all six facts at once and is walked through the real modules in js/:
 *   js/brain-today.js (decideToday, chooseOffer, undoOffer, planAdjust), js/one-reason.js, js/decision.js,
 *   js/activity-gate.js, js/exercise-safety.js, js/rehab-flow.js, js/opportunity.js, js/personal-model-app.js
 *   (answerPlan), js/barrier.js, js/personal.js (behind, rescue, personalDay), js/nutrition.js (targets),
 *   js/nutrition-targets.js, js/cycle-care.js, js/cycle-care-ui.js, js/cycle/model.js, js/todaycard.js.
 *
 * Glue that lives in files Node cannot load (js/app.js needs a page, js/cycle/ui.js needs the encrypted store) is
 * mirrored line for line and marked MIRROR with its source line, the same way tests/master12-c-cycle.test.mjs does.
 * If those lines change, change the mirror. A browser run of the real Home and Training tabs is still needed.
 *
 * A check whose name starts with "GAP:" is an honest requirement of the journey that the product does not meet today.
 * It is left failing on purpose. Nothing here is weakened to pass.
 *
 * Synthetic data only.
 * Run: NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/journey-04-six-facts-one-choice.test.mjs
 *      and again with TZ=Asia/Karachi.
 */
import { readFileSync } from 'node:fs';
import * as BT from '../js/brain-today.js';
import { RANK, RULE } from '../js/brain-rules.js';
import { setExtra } from '../js/brain-checkin.js';
import { oneReason } from '../js/one-reason.js';
import * as DEC from '../js/decision.js';
import { activityGate } from '../js/activity-gate.js';
import * as XS from '../js/exercise-safety.js';
import * as RF from '../js/rehab-flow.js';
import * as OPP from '../js/opportunity.js';
import * as PMA from '../js/personal-model-app.js';
import * as BRK from '../js/barrier.js';
import * as P from '../js/personal.js';
import { LIB } from '../js/library.js';
import { byId } from '../js/programs.js';
import { dayMinutes } from '../js/warmup.js';
import * as N from '../js/nutrition.js';
import * as NT from '../js/nutrition-targets.js';
import * as CC from '../js/cycle-care.js';
import * as CCUI from '../js/cycle-care-ui.js';
import * as M from '../js/cycle/model.js';
import { energyToday } from '../js/cycle/energy.js';
import { addDays, diffDays } from '../js/cycle/dates.js';
import { doctorChecks, doctorCard } from '../js/cycle/doctorchecks.js';
import { readFlags } from '../js/cycle/flags.js';
import { pick as todayPick } from '../js/todaycard.js';

let pass = 0, fail = 0, gaps = 0;
const ok = (name, cond, got) => {
  if (cond) { pass++; return; }
  fail++; if (/^GAP:/.test(name)) gaps++;
  console.log(`FAIL ${name}${got === undefined ? '' : '\n      observed: ' + JSON.stringify(got).slice(0, 900)}`);
};
const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone;

/* ------------------------------------------------------------------ the one person ------------------------------ */
const DAY = 864e5;
const NOW = new Date(2026, 11, 23, 8, 0, 0).getTime();     // Wednesday 08:00 on the phone's own clock (both zones)
const TODAY = OPP.todayKey(NOW), YDAY = OPP.keyAdd(TODAY, -1), MONDAY = OPP.keyAdd(TODAY, -2);
const at = (key, h = 18) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, h).getTime(); };
const AT = '2026-06-01T00:00:00.000Z';
const WORSE = /\bmissed\b|\bbehind\b|make[ -]?up|catch[ -]?up|\bowe[sd]?\b|\bfail(ed|ure)?\b/i;

/** Fact 1 tired and fact 2 stressed: a poor FULL morning check-in (Hooper scale, 7 is worst), no watch. */
const POOR = { sleepQ: 6, fatigue: 6, stress: 6, soreness: 6, sleepH: 4.5, detailed: true };

function person({ mood = null, cramps = null } = {}) {
  const S = {
    profile: { sex: 'female', age: 34, goal: 'lose', weightKg: 66, heightCm: 168, activity: 'low', trainDays: 4,
      pain: ['knee'], painSince: { knee: NOW - 2 * 3600e3 } },               // fact 3: knee discomfort, reported this morning
    plan: { days: [1, 2, 3, 5], minutes: 45 },                               // Mon, Tue, Wed, Fri at 45 minutes
    program: { id: 'powerPump', start: at(OPP.keyAdd(TODAY, -30), 9), log: [{ day: 0, at: at(MONDAY) }] },
    sessions: [{ at: at(MONDAY), minutes: 44, sets: [{ id: 'dbBench', kg: 12, reps: 8 }] }],
    loads: [{ at: at(MONDAY), rpe: 6, minutes: 44 }],
    readiness: [{ at: NOW, ...POOR }],
    moodLog: [], food: { log: [] }, oppLog: [],
  };
  OPP.trackPlan(S, at(OPP.keyAdd(TODAY, -30), 9));
  PMA.answerPlan(S, 'missed', at(YDAY, 21), YDAY);                           // fact 5: Tuesday, "Skipping today" (her own answer)
  // The cramps chip sits under the mood check-in, so it needs today's mood entry first (js/brain-checkin.js setExtra).
  if (Number.isFinite(mood) || Number.isFinite(cramps)) S.moodLog.push({ day: TODAY, at: NOW, mood: Number.isFinite(mood) ? mood : 3 });
  if (Number.isFinite(cramps)) S.moodLog = setExtra(S.moodLog, TODAY, 'cramps', cramps);
  return S;
}
/** Fact 4: a period that may be due. Five logged cycles of 28 days; the last one started 27 days ago. */
function cycleRecord({ startedToday = false } = {}) {
  const s = M.blankState('synthetic-j04'); M.giveConsent(s, AT);
  for (let i = 5; i >= 1; i--) M.logPeriodStart(s, addDays(TODAY, -27 - (i - 1) * 28), { today: TODAY, at: AT });
  if (startedToday) M.logPeriodStart(s, TODAY, { today: TODAY, at: AT });
  return s;
}
/** What the brain is handed about the cycle (js/brain-signals.js readCycle shape): a phase word, never a date. */
const CYCLE_DUE = { status: 'natural', phase: 'luteal', evidence: 5 };
const CYCLE_BLEEDING = { status: 'natural', phase: 'menstrual', evidence: 5 };
/** Fact 6: she has 25 minutes. Today's planned session as Home hands it to js/decision.js. */
const SESSION = { id: 'wed-1', planned: true, minutes: 45, fullMinutes: 45 };

const decide = (S, cycle = CYCLE_DUE) => BT.decideToday(S, { now: NOW, cycle });
const workout = d => d.changes.filter(c => ['intensity', 'volume', 'session'].includes(c.setting) && !c.undone);
const offers = cards => cards.filter(c => Array.isArray(c.offer));
const dirOf = c => RANK[c.setting]?.[c.value] ?? 0;
/** The one dated record Home, Talk and the twin read (js/decision.js), from today's gate and brain. */
function record(S, d = decide(S), session = SESSION) {
  const gate = activityGate(S, { now: NOW, hold: d.hold ? 'hold' : null });
  const step = todayPick({ step: { kind: 'workout', eyebrow: 'Today', title: 'Upper body' }, hour: 8, feelAnswered: true, mealsToday: 0, minutes: 45, name: 'Upper body' });
  const checkin = { at: NOW, level: 'recover' };
  return { gate, step, dec: DEC.decide(S, { now: NOW, day: TODAY, planRev: String(OPP.planRev(S)), gate, brain: d, session, step, checkin }) };
}
/** Every sentence a screen could show her today, from the model. */
function wordsOf(S, d, r) {
  const h = DEC.forHome(r.dec), t = DEC.forTalk(r.dec), w = DEC.forTwin(r.dec);
  return [...d.allCards.map(c => c.text), ...d.allCards.map(c => c.note), ...d.changes.flatMap(c => [c.text, c.why]), BT.planAdjust(d)?.note,
    r.gate.text, r.step.line, r.step.why, r.step.cta, r.dec.reason, r.dec.primary.label, r.dec.alternative?.label, ...r.dec.limits,
    h?.line, h?.alternative?.label, t?.what, t?.why, t?.change, ...(t?.limits || []), w?.line, ...(w?.limits || [])].filter(Boolean);
}

/* MIRROR js/cycle/ui.js careToday() lines 155 to 172: what the encrypted Cycle store hands to js/cycle-care-ui.js. */
function trainingTab(S, cyc, flags = { ...readFlags({ getItem: () => null }), cycleTracking: true }, { gapUse = false } = {}) {
  const careToday = async () => {
    if (!flags.cycleTracking || !cyc || !M.hasConsent(cyc)) return null;
    const d = cyc.days?.[TODAY] || {}, pickK = (o, ks) => Object.fromEntries(ks.filter(k => o[k] != null).map(k => [k, o[k]]));
    const from = addDays(TODAY, -35);
    const recent = Object.fromEntries(Object.entries(cyc.days || {}).filter(([k]) => k > from && k <= TODAY).map(([k, v]) => [k, pickK(v, ['flow', 'energy'])]));
    const dc = (() => { try { return doctorChecks(cyc, TODAY); } catch { return null; } })();
    const lastStart = (cyc.periods || []).map(x => x.start).filter(x => x && x <= TODAY).sort().at(-1) || null;
    const noPeriod = dc?.applicable && dc.checks.some(c => c.id === 'noPeriod') && lastStart ? diffDays(lastStart, TODAY) : null;
    return { today: TODAY, day: pickK(d, ['flow', 'flowImpact', 'pain', 'painImpact', 'energy', 'mood', 'cravings', 'appetite']),
      energy: flags.energyTraining ? (() => { try { return energyToday(cyc, TODAY); } catch { return null; } })() : null,
      done: !!cyc.energyDays?.done?.[TODAY], situation: { pregnant: false, postpartum: false }, recent,
      doctorChecks: (() => { try { return doctorCard(cyc, TODAY)?.checks.length || 0; } catch { return 0; } })(), noPeriodDays: noPeriod, gapUse };
  };
  // MIRROR js/app.js lines 1164 to 1165: the wiring app.js hands to initCycleCare(), with its deficit() closure.
  CCUI.initCycleCare({ S: () => S, cycle: async () => ({ careToday }), flags: () => flags, dayKey: () => TODAY,
    deficit: () => { try { const t = N.targets(S.profile), m = N.maintenance(S.profile); return !!(t && m && t.kcal < m.tdee - 100); } catch { return false; } } });
  return CCUI.today(NOW); // MIRROR js/app.js line 9468 renderEnergyCard(): Training's one cycle card
}
const coldStart = () => { NT.setFuelHold(false); CC.clearSnapshot(); };

console.log(`journey 04 · six facts, one choice · ${TZ}`);

/* ------------------------------------------------------------------ 0. the fixture is what it claims ------------ */
{
  coldStart();
  const S = person(), cyc = cycleRecord();
  const last = cyc.periods.map(x => x.start).sort().at(-1), range = OPP.range(S, YDAY, TODAY, NOW);
  ok('fixture: tired and stressed are a poor full check-in today, with no watch', S.readiness.length === 1 && S.readiness[0].detailed && S.readiness[0].fatigue === 6 && S.readiness[0].stress === 6 && !S.health);
  ok('fixture: knee discomfort is on her record', S.profile.pain.includes('knee'));
  ok('fixture: a period may be due (28-day cycles, last start 27 days ago, nothing logged today)', diffDays(last, TODAY) === 27 && !cyc.days?.[TODAY], { last, TODAY });
  ok('fixture: yesterday\'s planned session is her own "Skipping today"', range[0].key === YDAY && range[0].status === 'missed' && range[1].status === 'planned', range.map(x => [x.key, x.status]));
  ok('fixture: today\'s session is 45 minutes and she has 25', range[1].prescribed.minutes === 45 && DEC.parseMinutes('I only have 25 minutes today') === 25, range[1]);
}

/* ------------------------------------------------------------------ 1. Home with all six facts ------------------ */
{
  coldStart();
  const S = person(), cyc = cycleRecord();
  const profileBefore = JSON.stringify(S.profile), planBefore = JSON.stringify(S.plan);
  const kcalNoMiss = (() => { const Q = person(); Q.oppLog = []; return N.targets(Q.profile).kcal; })();
  const d = decide(S), r = record(S, d), words = wordsOf(S, d, r);
  BT.applyToday(S, d, NOW);

  ok('her answers are read: the check-in rules fire', ['recovery.very-short-sleep', 'recovery.soreness', 'recovery.stress-very-high'].every(id => d.fired.includes(id)), d.fired);
  ok('the plan stays as written: no workout change without her tap', workout(d).length === 0 && BT.planAdjust(d) === null, { changes: d.changes, adjust: BT.planAdjust(d) });
  ok('what was held back waits for her confirmation', d.rejected.filter(x => x.reason === 'needs-confirmation').length >= 2, d.rejected);
  const shownOffers = offers(d.cards);
  ok('ONE choice on Home: exactly one card carries a choice', shownOffers.length === 1 && shownOffers[0].id === 'recovery.checkin-offer' && shownOffers[0].offer.join() === 'keep,easier,skip', d.cards.map(c => [c.kind, c.id, c.offer || null]));
  ok('no second choice waits behind the fold either', offers(d.allCards).length === 1, d.allCards.map(c => [c.id, c.offer || null]));
  ok('ONE reason: the choice names one cause (her check-in) and says the plan stays', /Your check-in today/.test(shownOffers[0]?.text || '') && /Your plan stays as written/.test(shownOffers[0]?.text || '') && (d.signals.checkinOffer?.say || '').length > 0, { text: shownOffers[0]?.text, say: d.signals.checkinOffer?.say });
  ok('the one record (js/decision.js) has one next action, one alternative and one reason', r.dec.primary.act === 'start' && r.dec.alternative?.act === 'shorter-today' && typeof r.dec.reason === 'string' && !r.dec.restricted, { primary: r.dec.primary, alternative: r.dec.alternative, reason: r.dec.reason });

  // Forbidden side effects.
  ok('nothing harder after a pain report: no change raises intensity or volume', d.changes.every(c => dirOf(c) <= 0) && !d.changes.some(c => ['harder', 'more'].includes(c.value)), d.changes);
  ok('no workout change from cycle phase alone: no cycle rule fires and the day is the same with or without the phase', !d.fired.some(id => id.startsWith('cycle.')) && JSON.stringify(workout(decide(person(), null))) === JSON.stringify(workout(d)) && BT.CYCLE_AUTO_LIGHTER === false, d.fired);
  ok('no calorie cut as a penalty: the target is the same as with no skipped session', N.targets(S.profile).kcal === kcalNoMiss && S.profile.kcalAdjust === undefined, { now: N.targets(S.profile).kcal, noMiss: kcalNoMiss, adjust: S.profile.kcalAdjust });
  ok('deciding the day writes nothing into her profile or her weekly plan', JSON.stringify(S.profile) === profileBefore && JSON.stringify(S.plan) === planBefore);
  ok('no "missed", "behind" or make-up wording in anything Home, Talk or the twin can say', !words.some(t => WORSE.test(t)), words.filter(t => WORSE.test(t)));
  ok('one skipped session does not start the "What got in the way?" question', BRK.due(S, NOW) === null, BRK.due(S, NOW));

  // Training's own cycle card must not be a second, competing choice.
  const before = JSON.stringify(S);
  const card = await trainingTab(S, cyc);
  ok('Training shows no second choice: its cycle card offers nothing on these six facts', !card?.offer, card);
  ok('no cycle hold is written to app state', JSON.stringify(S) === before && !/luteal|menstrual|"cycle"|noPeriod|fuel/.test(JSON.stringify(S)), JSON.stringify(S).match(/luteal|menstrual|"cycle"|noPeriod|fuel/g));
}

/* ------------------------------------------------------------------ 2. her choice: easier, then Undo ------------ */
{
  const S = person(), d = decide(S), id = 'recovery.checkin-offer';
  ok('easier: her tap is stored for today only (today\'s offer choice)', BT.chooseOffer(S, d.day, id, 'easier') === true && S.dayBrain.offers[TODAY][id] === 'easier', S.dayBrain.offers);
  const e = decide(S), adj = BT.planAdjust(e);
  ok('easier: applied only after her tap and marked as her own choice', workout(e).length > 0 && workout(e).every(c => c.offer === id && /You chose an easier session for today/.test(c.why)), e.changes);
  ok('easier: only what was held back, nothing harder', workout(e).every(c => ['lighter', 'less'].includes(c.value) && dirOf(c) < 0), workout(e));
  ok('easier: one reason on the workout (js/one-reason.js), one sentence', !!adj?.note && oneReason([adj]) === adj.note && !/other signs? point/.test(oneReason([adj])), { adj, line: oneReason([adj]) });
  ok('easier: the choice card is gone for today (no second ask)', offers(e.allCards).length === 0, e.allCards.map(c => c.id));
  ok('Undo: the written plan is back and the choice shows again', BT.undoOffer(S, d.day, id) === true && workout(decide(S)).length === 0 && BT.planAdjust(decide(S)) === null && offers(decide(S).cards).length === 1 && !S.dayBrain.offers[TODAY], { offers: S.dayBrain.offers, changes: decide(S).changes });
  ok('keep: nothing changes and the card goes for today', BT.chooseOffer(S, d.day, id, 'keep') && workout(decide(S)).length === 0 && offers(decide(S).allCards).length === 0);
  BT.undoOffer(S, d.day, id); BT.chooseOffer(S, d.day, id, 'easier');
  ok('her choice is for today only: tomorrow starts from the written plan', workout(BT.decideToday(S, { now: NOW + DAY, cycle: CYCLE_DUE })).length === 0);
}

/* ------------------------------------------------------------------ 3. her 25 minutes ---------------------------- */
{
  const S = person(), d = decide(S), r = record(S, d), ctx = { now: NOW, day: TODAY, planRev: String(OPP.planRev(S)), gate: r.gate, session: SESSION };
  const planBefore = JSON.stringify(S.plan), kcalBefore = N.targets(S.profile).kcal;
  ok('25 minutes is allowed today (no restriction, not started, no coach lock)', DEC.can(r.dec, 'shorter-today').ok === true, DEC.can(r.dec, 'shorter-today'));
  const t = DEC.timeProposal(S, DEC.parseMinutes('sirf 25 minute hain'), ctx);
  ok('preview: 45 to 25 minutes, and it says what stays', t.ok && t.proposal.from.minutes === 45 && t.proposal.to.minutes === 25 && t.proposal.unchanged.length === 3 && !OPP.exceptionOn(S, TODAY), t);
  const a = DEC.applyTime(S, t.proposal, 'accept', ctx);
  const ex = OPP.exceptionOn(S, TODAY);
  ok('accept writes today\'s time exception, once', a.ok && ex?.kind === 'time' && ex.mins === 25 && ex.prescribed === 45, { a, ex });
  ok('a second tap changes nothing more', DEC.applyTime(S, t.proposal, 'accept', ctx).already === true && S.decision.log.filter(x => x.decision === 'accept').length === 1, S.decision.log);
  ok('her weekly plan and her calories are untouched by the shorter day', JSON.stringify(S.plan) === planBefore && N.targets(S.profile).kcal === kcalBefore);
  const r2 = record(S, decide(S));
  ok('Home says it is her choice and offers Undo', /about 25 min, your choice \(planned 45\)/.test(DEC.forHome(r2.dec).line) && DEC.forHome(r2.dec).undo === true && r2.dec.alternative?.act === 'undo-shorter', DEC.forHome(r2.dec));
  ok('still one choice on Home after the time change, and nothing harder', offers(decide(S).cards).length === 1 && decide(S).changes.every(c => dirOf(c) <= 0));
  ok('the coach copy carries the two lengths and no reason', JSON.stringify(DEC.forCoach(S, TODAY)) === JSON.stringify({ day: TODAY, change: 'shorter', minutes: 25, planned: 45, by: 'client' }), DEC.forCoach(S, TODAY));
  const u = DEC.undoTime(S, { now: NOW + 60e3, day: TODAY, session: SESSION });
  ok('Undo returns the 45-minute session', u.ok && u.restored === 45 && !OPP.exceptionOn(S, TODAY), u);
  ok('under the 20-minute floor she is offered rest or a move, never a crammed session', DEC.timeProposal(S, 10, ctx).reason === 'too-short');
}

/* ------------------------------------------------------------------ 4. "Another day" and "Skipping today" -------- */
{
  const S = person(), kcal = N.targets(S.profile).kcal, misses = OPP.confirmedMisses(S, NOW + DAY).length;
  ok('"Another day" is written to S.oppLog', PMA.answerPlan(S, 'rescheduled', NOW + 3600e3, TODAY) === 'rescheduled' && S.oppLog.some(e => e.day === TODAY && e.id === 'plan' && e.status === 'rescheduled'), S.oppLog);
  ok('"Another day" is never counted as a miss', OPP.range(S, TODAY, TODAY, NOW + DAY)[0].status !== 'missed' && OPP.confirmedMisses(S, NOW + DAY).length === misses, OPP.range(S, TODAY, TODAY, NOW + DAY)[0]);
  ok('"Skipping today" is written to S.oppLog as her own answer, one row for the day', PMA.answerPlan(S, 'missed', NOW + 7200e3, TODAY) === 'missed' && S.oppLog.filter(e => e.day === TODAY && e.id === 'plan').length === 1 && PMA.planAnswer(S, NOW + 7200e3) === 'missed', S.oppLog);
  ok('neither answer moves her calorie target', N.targets(S.profile).kcal === kcal && S.profile.kcalAdjust === undefined);
  const d = decide(S);
  ok('after skipping twice the day still has no "missed" wording and nothing harder', !wordsOf(S, d, record(S, d)).some(t => WORSE.test(t)) && d.changes.every(c => dirOf(c) <= 0));
}

/* ------------------------------------------------------------------ 5. no demand to make up the skipped session -- */
{
  // MIRROR js/app.js lines 1075 to 1081 (rawItems): when personal.behind() says she is behind this week, today's
  // session gets the main lifts of the NEXT session added (personal.rescue), unless S.rescueOff is today's date.
  const S = person(), prog = byId(S.program.id);
  const b = P.behind(S.program.log, { perWeek: prog.days, weekdays: S.plan.days, now: NOW, since: S.program.start });
  const have = P.equipNow(S.profile), todayIdx = 1, nextIdx = 2;
  const todayItems = P.personalDay(prog.plan[todayIdx].items, LIB, { have, pain: S.profile.pain }).items;
  const nextItems = P.personalDay(prog.plan[nextIdx].items, LIB, { have, pain: S.profile.pain }).items;
  const rs = b ? P.rescue(todayItems, nextItems, LIB, { maxMinutes: 80 }) : { items: todayItems, added: [] };
  const src = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8').split('\n');
  const gateLine = src.findIndex(l => /personal\.behind\(/.test(l)), cond = gateLine > 0 ? src[gateLine - 1] : '';
  const optOut = /S\.rescueOff !== todayKey\(\)/.test(cond);           // applied unless she switches it off for today
  const asked = /rescueAsk|rescueOn === todayKey\(\)|rescueAccepted/.test(cond); // an opt-in would read like this
  ok('fixture: one skipped Tuesday makes the week "behind" in js/personal.js behind()', !!b && b.missedDays.join() === '2', b);
  ok('GAP: the skipped session is not folded into today unless she chooses (today stays as written)', !(b && rs.added.length > 0 && optOut && !asked),
    { behind: b, addedToToday: rs.added, minutesWritten: dayMinutes(todayItems, 0), minutesWithMakeUp: dayMinutes(rs.items, 0), appliedByDefault: optOut, file: `js/app.js:${gateLine}`, condition: cond.trim().slice(0, 160) });
  ok('the make-up lifts at least keep away from her sore knee', rs.added.every(id => !P.hurts(LIB, id, ['knee'])), rs.added);
}

/* ------------------------------------------------------------------ 6. variants of the same morning -------------- */
{
  // 6a. The same six facts, and she also logs a low mood (2 of 5) on the mood check-in.
  const S = person({ mood: 2 }), d = decide(S);
  ok('GAP: with a low mood logged too, the one choice is still on Home (not pushed out by tips)', offers(d.cards).length === 1,
    { shown: d.cards.map(c => [c.kind, c.id]), cutByTheThreeCardCap: d.allCards.slice(d.cards.length).map(c => [c.kind, c.id, c.offer ? 'CHOICE' : '']) });
  ok('with a low mood logged too: still no workout change and nothing harder', workout(d).length === 0 && d.changes.every(c => dirOf(c) <= 0), d.changes);
}
{
  // 6b. The possible period arrives: she logs it and taps cramps 2 of 3. A symptom may OFFER; it must stay one offer.
  coldStart();
  const S = person({ cramps: 2 }), cyc = cycleRecord({ startedToday: true });
  await trainingTab(S, cyc);                                   // wires js/cycle-care-ui.js as js/app.js does
  const sig = await CCUI.withOffer(CYCLE_BLEEDING, NOW);       // the real "one offer a day" arbiter (js/app.js setBrainProviders)
  const d = decide(S, sig);
  ok('fixture: the cramps answer is on her check-in and the period is in her Cycle log', d.signals.cramps?.value === 2 && d.fired.includes('cycle.period-cramps') && cyc.periods.some(x => x.start === TODAY), { cramps: d.signals.cramps, fired: d.fired });
  ok('period with cramps: still no workout change without her tap', workout(d).length === 0 && BT.planAdjust(d) === null, d.changes);
  ok('period with cramps: Home shows at most one choice', offers(d.cards).length <= 1, d.cards.map(c => [c.id, c.offer || null]));
  const card = await trainingTab(S, cyc);
  const surfaces = offers(d.cards).length + (card?.offer ? 1 : 0);
  ok('GAP: period with cramps: Home and Training do not both offer an easier session (two competing cards)', surfaces <= 1, { home: offers(d.cards).map(c => c.id), trainingCard: card && { title: card.title, offer: card.offer, rest: card.rest } });
  // She answers the one on Home. Training must not ask again.
  BT.chooseOffer(S, d.day, 'recovery.checkin-offer', 'keep');
  const after = await trainingTab(S, cyc), d2 = decide(S, await CCUI.withOffer(CYCLE_BLEEDING, NOW));
  ok('GAP: after she answers Home\'s choice ("keep"), no card offers an easier session again today', !after?.offer && offers(d2.cards).length === 0, { trainingCardStillOffers: !!after?.offer, homeNowShows: offers(d2.cards).map(c => c.id) });
  coldStart();
}

/* ------------------------------------------------------------------ 7. refusal path: a restriction in force ------ */
const RESTRICTIONS = {
  'a doctor said not to exercise': S => { XS.answerSafety(S, ['doctorNo'], NOW, TODAY); },
  'chest pain or fainting when active': S => { XS.answerSafety(S, ['exertional'], NOW, TODAY); },
  'a fever today': S => { XS.answerSafety(S, ['fever'], NOW, TODAY); },
  'an unchecked urgent rehab warning': S => { S.rehab = {}; RF.recordWarning(S.rehab, 'urgent', ['Numbness in the saddle area'], { now: NOW - DAY, where: 'start' }); },
};
const EXERCISE = Object.entries(DEC.ACTIONS).filter(([, k]) => k === 'exercise').map(([a]) => a);
const KEEP = ['review-history', 'check-in', 'log-food', 'help', 'talk', 'calm'];
for (const [words, restrict] of Object.entries(RESTRICTIONS)) {
  const S = person(); restrict(S);
  const sessionsBefore = S.sessions.length, d = decide(S), r = record(S, d);
  ok(`${words}: the gate turns exercise off and says why`, r.gate.exercise === false && !!r.gate.text, r.gate);
  ok(`${words}: the day's record blocks every exercise action and the shorter or moved session`, [...EXERCISE, 'shorter-today', 'move-today'].every(a => DEC.can(r.dec, a).ok === false) && r.dec.restricted === true, [...EXERCISE, 'shorter-today', 'move-today'].filter(a => DEC.can(r.dec, a).ok));
  ok(`${words}: the next action and the alternative are not exercise`, r.dec.primary.act === 'restricted' && r.dec.alternative?.act === 'calm', { primary: r.dec.primary, alternative: r.dec.alternative });
  ok(`${words}: she can still read history, check in, log food and get help`, KEEP.every(a => DEC.can(r.dec, a).ok === true), KEEP.filter(a => !DEC.can(r.dec, a).ok));
  const t = DEC.timeProposal(S, 25, { now: NOW, day: TODAY, planRev: String(OPP.planRev(S)), gate: r.gate, session: SESSION });
  ok(`${words}: "I have 25 minutes" is refused with the reason and writes nothing`, t.ok === false && t.reason === 'restricted' && !!t.text && !S.decision?.pending && !OPP.exceptionOn(S, TODAY), t);
  ok(`GAP: ${words}: Home's day cards offer no session (no "keep or choose an easier session" while training is off)`, offers(d.cards).length === 0,
    { offered: offers(d.cards).map(c => [c.id, c.text]), brainHold: d.hold, gateReason: r.gate.reason });
  ok(`${words}: nothing harder, no calorie change, no "missed" wording`, d.changes.every(c => dirOf(c) <= 0) && N.targets(S.profile).kcal === N.targets(person().profile).kcal && !wordsOf(S, d, r).some(x => WORSE.test(x)), wordsOf(S, d, r).filter(x => WORSE.test(x)));
  // History, check-in and the food log still take writes.
  S.readiness = S.readiness.filter(x => OPP.todayKey(x.at) !== TODAY); S.readiness.push({ at: NOW + 60e3, ...POOR, stress: 5 });
  S.food.log.push({ at: NOW + 120e3, name: 'Daal and one roti', kcal: 380, protein: 18 });
  ok(`${words}: a restriction deletes nothing and her check-in and meal are saved`, S.sessions.length === sessionsBefore && S.readiness.length === 1 && S.food.log.length === 1 && (N.dayTotals(S.food.log, NOW + 180e3).kcal || 0) === 380, { sessions: S.sessions.length, kcal: N.dayTotals(S.food.log, NOW + 180e3).kcal });
}
{
  // A restriction arriving while the 25-minute preview is open: Accept is checked again at the tap.
  const S = person(), r = record(S), ctx = { now: NOW, day: TODAY, planRev: String(OPP.planRev(S)), gate: r.gate, session: SESSION };
  const t = DEC.timeProposal(S, 25, ctx);
  XS.answerSafety(S, ['fever'], NOW + 60e3, TODAY);
  const gate = activityGate(S, { now: NOW + 60e3 });
  const a = DEC.applyTime(S, t.proposal, 'accept', { ...ctx, now: NOW + 120e3, gate });
  ok('a fever recorded while the 25-minute preview is open: Accept is refused and nothing is written', a.ok === false && a.reason === 'restricted' && !OPP.exceptionOn(S, TODAY) && !S.decision.pending, a);
}

/* ------------------------------------------------------------------ 8. master12-c C08 at the model --------------- */
{
  // Reproduction values from tests/master12-c-cycle.test.mjs (cut 1,550; everyday level 1,940; last period 95 days ago).
  const profile = { sex: 'female', weightKg: 66, heightCm: 168, age: 28, activity: 'low', trainDays: 0, goal: 'lose' };
  const S = { profile, food: { log: [] }, sessions: [], runs: [], moodLog: [], readiness: [] };
  const cyc = M.blankState('synthetic-c08'); M.giveConsent(cyc, AT); M.logPeriodStart(cyc, addDays(TODAY, -95), { today: TODAY, at: AT });
  const noon = new Date(2026, 11, 23, 12).getTime();
  const remaining = () => N.targets(S.profile).kcal - (N.dayTotals(S.food.log, noon).kcal || 0);
  // 26 Dec 2026: the pause needs her answer and her named permission (js/cycle/ui.js careToday gapUse). This fixture
  // gives both; tests/tw-consent-calories.test.mjs covers every case where one is missing.
  const visit = () => trainingTab(S, cyc, undefined, { gapUse: true });
  const training = async () => { await visit(); return remaining(); };          // js/app.js 9468
  const food = () => { const hook = CC.foodHook(S, NOW); NT.setFuelHold(hook?.holdDeficit === true); return remaining(); }; // MIRROR js/food.js 906 to 908 renderCare()
  const home = () => remaining();                                                           // Home reads the same targets and sets no hold
  // 26 Dec 2026, deliberate change to the start-up COPY, not to what is expected: js/app.js no longer waits 1.5 s. It
  // calls initCycleCare() with the saved state before its first renderToday(), and that puts back the pause she agreed
  // to (js/nutrition-targets.js restoreFuelHold) at once. This runs that same call; the order in js/app.js is checked below.
  const appStart = saved => CCUI.initCycleCare({ S: () => saved, cycle: async () => null, flags: () => ({}), dayKey: () => TODAY, deficit: () => false });
  const boot = async () => { appStart(S); await visit(); };                    // then the quiet read that refreshes Training's card

  coldStart(); await training(); const before = food();
  ok('C08 the agreed pause is on her record, which is what a restart reads', NT.fuelPaused(S) === true);
  ok('C08 fixture: before the restart Food shows the everyday level (the cut is held)', before === 1940 && N.targets(S.profile).held === 'fuel', { before, held: N.targets(S.profile).held ?? null });

  coldStart();                                                    // a restart: the memory-only hold and snapshot are gone
  appStart(JSON.parse(JSON.stringify(S)));                          // the saved copy, read back as after a real restart
  const homeFirstPaint = home(), foodFirstPaint = food();
  ok('C08 restart, first paint: Home and Food show the same number as before', homeFirstPaint === before && foodFirstPaint === before, { before, homeFirstPaint, foodFirstPaint });

  coldStart(); await boot();                                      // restart, then the boot read added on 23 Dec (js/app.js 9526)
  const homeAfterBoot = home();
  ok('C08 restart, after the boot read: Home shows the same number without opening Food or Training', homeAfterBoot === before, { before, homeAfterBoot, snapshotHasHold: CC.foodHook(S, NOW).holdDeficit, holdSetInNutrition: NT.fuelHeld() });
  const foodAfterBoot = food(), homeAfterFood = home();
  ok('C08 restart, after the boot read: Food opened first shows the same number without visiting Training', foodAfterBoot === before, { before, foodAfterBoot });
  { const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), at = x => app.indexOf(x);
    ok('C08 the real start-up order: state loaded, then the pause restored, then the first draw', at('let S = store.load();') > 0 && at('cycleCareUI.initCycleCare(') > at('let S = store.load();') && at('\n  renderToday(); bindPersonal();') > at('cycleCareUI.initCycleCare(')); }
  { const off = JSON.parse(JSON.stringify(S)); NT.recordFuelPause(off, false, NOW); coldStart(); appStart(off); // permission withdrawn, or the pause cleared
    ok('C08 restart with no agreed pause: no unsupported adjustment is kept', NT.fuelHeld() === false && N.targets(off.profile).kcal < before, { kcal: N.targets(off.profile).kcal, before });
    NT.setFuelHold(true); appStart({}); ok('C08 restart on an empty record: nothing is held over from before', NT.fuelHeld() === false); }
  ok('C08 restart: once Food has been opened, Home agrees with it', homeAfterFood === foodAfterBoot, { homeAfterFood, foodAfterBoot });
  coldStart();
}

console.log(`journey-04-six-facts-one-choice: ${pass} passed, ${fail} failed (${gaps} marked GAP) of ${pass + fail} · ${TZ}`);
process.exit(fail ? 1 : 0);
