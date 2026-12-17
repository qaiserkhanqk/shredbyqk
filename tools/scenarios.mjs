#!/usr/bin/env node
// Scenario runs: simulated clients put through the app's own decision code for 4, 8 and 12 weeks.
//   node tools/scenarios.mjs            → writes docs/scenarios/scenario-report.md and prints a summary
// What is real: every decision in the report (targets, check-ins, weekend plans, learning, flags, plans) is produced
// by the same modules the app runs. What is assumed: how each simulated person behaves, and that body weight follows
// energy balance at 7,700 kcal per kg. Each persona's assumptions are stated in the report. Seeded, so it repeats.
import { writeFileSync, mkdirSync } from 'node:fs';
import * as N from '../js/nutrition.js';
import * as G from '../js/goalweight.js';
import * as OUT from '../js/eatout.js';
import * as L from '../js/learn.js';
import * as LIFE from '../js/lifelog.js';
import * as AD from '../js/adapt.js';
import * as D from '../js/dietplan.js';
import * as FT from '../js/fueltiming.js';
import * as RT from '../js/routine.js';
import * as SC from '../js/sportscenes.js';
import * as HY from '../js/hydration.js';
import * as FC from '../js/fightcamp.js';
import * as RUN from '../js/running.js';
import * as SG from '../js/signature.js';
import * as PER from '../js/periodise.js';
import * as LF from '../js/liftfix.js';
import * as CM from '../js/cycle/model.js';
import * as CP from '../js/cycle/predict.js';
import { addDays, diffDays } from '../js/cycle/dates.js';

const DAY = 864e5, START = new Date('2026-09-07T07:00:00').getTime(); // a Monday
let seed = 20261201; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; }, gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) * 1.7;
const r1 = v => Math.round(v * 10) / 10, at = (d, h = 7) => START + d * DAY + (h - 7) * 36e5, wd = d => new Date(at(d)).getDay();
const CHECKS = [4, 8, 12];

/* ================= Everyday clients ================= */
function everyday(cfg) {
  const profile = { name: cfg.name, sex: cfg.sex, age: cfg.age, heightCm: cfg.heightCm, weightKg: cfg.kg, goal: 'lose', weeklyGoal: cfg.planned, activity: 'light', startedAt: START, sleepScore: cfg.sleepScore, stressScore: cfg.stressScore };
  const S = { profile, sessions: [], readiness: [], food: { log: [], weights: [{ at: at(0), kg: cfg.kg }], events: [] }, brain: { games: [] }, calm: [], adapt: {} };
  let trueKg = cfg.kg, eveningOn = false, eveningFrom = null, weekendAsked = 0, weekendPlanned = 0, checkins = [];
  // The goal they tell Muhammad on day 1.
  const t0 = N.targets(profile), a0 = G.assess({ kg: cfg.kg, heightCm: cfg.heightCm, sex: cfg.sex, targetKg: cfg.goalKg, days: cfg.goalDays, tdee: t0.tdee, floor: t0.floor });
  const gp = G.planFor(a0) || G.planFor(a0, 'sustainable'); profile.goalPlan = { ...gp, setAt: START, by: START + gp.days * DAY }; profile.dietGoal = 'lose';
  const out = { cfg, asked: G.say(a0), goalBand: a0.band, plan: gp, target0: N.targets(profile).kcal, marks: [] };
  for (let d = 0; d < 84; d++) {
    const now = at(d, 21), T = N.targets(profile), day = wd(d), weekend = [5, 6, 0].includes(day);
    // --- the Friday question
    if (OUT.weekendAskDue(at(d, 18), S.food.weekendAsked)) { weekendAsked++; S.food.weekendAsked = OUT.weekendAskDue(at(d, 18)); if (cfg.usesWeekendPlanner) { const ev = OUT.parseEvents('dinner out on Saturday', at(d, 18)); S.food.events.push(...ev); weekendPlanned++; } }
    // --- what they eat
    let kcal = T.kcal * (1 + gauss() * 0.04), late = 0;
    const planned = S.food.events.find(e => e.day === OUT.dayKey(now));
    if (weekend && cfg.weekendExtra) {
      if (planned) { const shape = OUT.dayShape(D.splitFor(4), planned, T), b = OUT.budget(T, shape); kcal = T.kcal + b.kcal * 0.3; }           // assumption: the meal out runs 30% over its budget
      else if (day === 6 || day === 5 || day === 0) kcal = T.kcal + cfg.weekendExtra * (cfg.usesWeekendPlanner && day !== 6 ? 0.5 : 1);
    }
    if (cfg.nightExtra && rnd() < cfg.nightShare) { late = cfg.nightExtra * (eveningOn && d >= eveningFrom ? 0.5 : 1); kcal += late; } // assumption: the evening check-in halves late eating once it starts
    const protein = T.protein * (cfg.proteinShare ?? 0.98) * (1 + gauss() * 0.03);
    const base = kcal - late; S.food.log.push({ at: at(d, 9), kcal: base * 0.3, protein: protein * 0.3 }, { at: at(d, 14), kcal: base * 0.35, protein: protein * 0.4 }, { at: at(d, 20), kcal: base * 0.35, protein: protein * 0.3 }); if (late) S.food.log.push({ at: at(d, 22.5), kcal: late, protein: 4 });
    // --- training, sleep
    const trainDays = cfg.trainPattern[Math.floor(d / 7) % cfg.trainPattern.length];
    if (trainDays.includes(day)) for (let n = 0; n < 4; n++) S.sessions.push({ at: at(d, 18) + n * 6e4, ex: ['squat', 'bench', 'row', 'rdl'][n], name: ['Squat', 'Bench press', 'Row', 'Deadlift'][n], kg: [60, 50, 45, 80][n] * (1 + d / 84 * cfg.strengthGain), reps: 8, rir: cfg.rir ?? 2, good: 7, faults: {} });
    S.readiness.push({ at: at(d, 7), feel: rnd() < cfg.roughShare ? 'rough' : 'ok', sleepH: cfg.sleepH + gauss() * 0.4, sleepQ: 3, fatigue: 3, stress: cfg.stress ?? 3 });
    // --- the body
    trueKg += (kcal - T.tdee) / 7700;
    if (day === 1 || day === 4 || d % 14 === 12) { S.food.weights.push({ at: at(d, 7), kg: r1(trueKg + gauss() * 0.25) }); profile.weightKg = S.food.weights.at(-1).kg; }
    // --- evening check-in switches on once the diary shows the pattern
    if (!eveningOn && OUT.nightPattern(S.food.log, T.kcal, now).pattern) { eveningOn = true; eveningFrom = d + 1; }
    // --- two-weekly check-in
    if (d > 0 && d % 14 === 13) { const ev = AD.evaluate({ weights: AD.allWeights(S), goal: 'lose', target: T, adapt: S.adapt, avgSteps: 7000, now: at(d, 8), female: cfg.sex === 'female' }); checkins.push({ week: (d + 1) / 7, kind: ev.kind, title: ev.title, change: ev.change?.kg ?? null, offer: (ev.choices || []).filter(c => c.id !== 'keep').map(c => c.label).slice(0, 2) }); }
    // --- report marks
    if (CHECKS.includes((d + 1) / 7)) {
      const wk = (d + 1) / 7, Lr = L.learned(S, { now, targets: { kcal: T.kcal, protein: T.protein } }), ins = L.insights(Lr, { goal: 'lose' }), adj = L.adjust(Lr); LIFE.keep(S, { now, goal: 'lose' });
      const last14 = S.food.log.filter(e => now - e.at < 14 * DAY), byDay = {}; for (const e of last14) (byDay[OUT.dayKey(e.at)] ||= { k: 0, w: [5, 6, 0].includes(new Date(e.at).getDay()) }).k += e.kcal;
      const avg = f => { const v = Object.values(byDay).filter(f).map(x => x.k); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : 0; };
      const left = r1(profile.weightKg - cfg.goalKg), daysLeft = Math.max(7, gp.days - (d + 1)), re = G.assess({ kg: profile.weightKg, heightCm: cfg.heightCm, sex: cfg.sex, targetKg: cfg.goalKg, days: daysLeft, tdee: T.tdee, floor: T.floor });
      out.marks.push({ wk, kg: profile.weightKg, lost: r1(cfg.kg - profile.weightKg), expected: r1(gp.perWeekKg * wk), target: T.kcal, weekday: avg(x => !x.w), weekendKcal: avg(x => x.w), stage: Lr.stage.label, perWeek: Lr.rhythm.perWeek, insights: ins.map(i => i.text), adjust: adj?.note || null,
        eveningOn, weekendAsked, weekendPlanned, wins: S.life.wins.length, lastWins: S.life.wins.slice(-3).map(w => w.text), left, repace: left <= 0 ? 'reached' : wk === 12 ? `${left} kg short on the date. The app offers a new date: about ${Math.round((re.options[0]?.days || 0) / 7)} more weeks at ${re.options[0]?.perWeekKg} kg a week` : `${re.perWeekKg} kg a week needed (${re.band === 'supervised' ? 'beyond what the app will set' : re.band})`, checkins: checkins.filter(c => c.week <= wk && c.week > wk - 4) });
    }
  }
  return out;
}

const PEOPLE = [
  { id: 'A', name: 'Bilal', title: 'Keeps the plan Monday to Thursday, eats out Friday to Sunday, never tells the app', sex: 'male', age: 34, heightCm: 176, kg: 88, goalKg: 80, goalDays: 84, planned: 4, trainPattern: [[1, 2, 4, 6]], weekendExtra: 800, usesWeekendPlanner: false, sleepH: 7, roughShare: 0.1, strengthGain: 0.06, assume: 'Eats to target on weekdays (±4%). Friday, Saturday and Sunday each run 800 kcal over. Trains 4 days. Sleeps 7 hours.' },
  { id: 'B', name: 'Bilal, using the weekend planner', title: 'The same man, answering the Friday question', sex: 'male', age: 34, heightCm: 176, kg: 88, goalKg: 80, goalDays: 84, planned: 4, trainPattern: [[1, 2, 4, 6]], weekendExtra: 800, usesWeekendPlanner: true, sleepH: 7, roughShare: 0.1, strengthGain: 0.06, assume: 'Same as A, but on Friday he tells the app "dinner out on Saturday". Assumed effect: Saturday\'s meal out runs 30% over its saved budget instead of 800 kcal over the day, and knowing the plan halves the Friday and Sunday overshoot.' },
  { id: 'C', name: 'Sana', title: 'Good all day, eats late at night', sex: 'female', age: 29, heightCm: 162, kg: 72, goalKg: 66, goalDays: 84, planned: 3, trainPattern: [[1, 3, 5]], nightExtra: 450, nightShare: 0.6, sleepH: 6.5, roughShare: 0.2, strengthGain: 0.05, assume: 'On target until 9 pm, then about 450 kcal extra on 6 nights in 10. Assumed effect of the evening check-in: late eating halves once it starts appearing.' },
  { id: 'D', name: 'Hamza', title: 'Busy, misses sessions, sleeps badly', sex: 'male', age: 41, heightCm: 180, kg: 96, goalKg: 90, goalDays: 84, planned: 4, trainPattern: [[2], [2, 6], [6], [2]], weekendExtra: 400, sleepH: 5.4, roughShare: 0.55, stress: 5, rir: 0, strengthGain: 0, proteinShare: 0.6, assume: 'Signed up for 4 sessions, does 1 or 2. Sleeps about 5.4 hours, rough on more than half of mornings. Protein at 60% of target. Weekends 400 kcal over.' },
];

/* ================= Athletes ================= */
function athlete(cfg) {
  const o = { cfg, marks: [] };
  const plan = PER.seasonPlan({ phase: cfg.phase, start: START, weeks: 12, event: cfg.eventWeek ? START + cfg.eventWeek * 7 * DAY : undefined });
  let sig = null; const S = { profile: { weeklyGoal: cfg.planned, age: cfg.age, sex: cfg.sex }, sessions: [], readiness: [], food: { log: [], weights: [] }, athlete: { sport: cfg.sport } };
  for (let w = 1; w <= 12; w++) {
    const now = at(w * 7 - 1, 20);
    for (let k = 0; k < cfg.planned; k++) { const d = (w - 1) * 7 + [0, 2, 4, 5][k]; for (let n = 0; n < 3; n++) S.sessions.push({ at: at(d, 17) + n * 6e4, ex: 'lift' + n, name: ['Trap-bar deadlift', 'Split squat', 'Pull-up'][n], kg: [100, 40, 10][n] * (1 + w * cfg.gain), reps: 5, rir: 2, good: 5, faults: {} }); }
    for (let d = (w - 1) * 7; d < w * 7; d++) S.readiness.push({ at: at(d, 7), feel: cfg.roughWeeks?.includes(w) ? 'rough' : 'ok', sleepH: cfg.roughWeeks?.includes(w) ? 5.6 : 7.6, sleepQ: 3, fatigue: 3, stress: 2 });
    // a recording every two weeks; the tracked number drifts in the weeks the persona says
    if (cfg.track && w % 2 === 0) { const base = cfg.track.base + gauss() * cfg.track.noise, v = cfg.track.changeFrom && w >= cfg.track.changeFrom ? base + cfg.track.change : base; sig = SG.record(sig, cfg.track.movement, { [cfg.track.metric]: r1(v) }, { at: now }); }
    if (CHECKS.includes(w)) {
      const pos = PER.position(plan, now), Lr = L.learned(S, { now }), dial = L.dial(Lr), cmp = cfg.track ? SG.compare(sig, cfg.track.movement).find(x => x.id === cfg.track.metric) : null, tr = cfg.track ? SG.trends(sig, cfg.track.movement) : [];
      o.marks.push({ wk: w, block: pos ? `${pos.block?.name || pos.name || pos.id || ''}`.trim() : '', blockWeek: pos?.week, dial: dial.dir, dialWhy: dial.why.slice(0, 2), sig: cmp ? cmp.text : null, sigReal: !!cmp?.real, trend: tr[0] ? `${tr[0].label}: ${tr[0].from} → ${tr[0].to} ${tr[0].unit}` : null, extra: cfg.at?.[w]?.() || null });
    }
  }
  o.conditioning = RUN.conditioning(cfg.sport, cfg.phase, { mas: cfg.mas });
  o.blocks = plan.map(b => `${b.name || b.id} (${b.weeks} wk)`);
  return o;
}
const adv = (sport, situation, extra = {}) => { const a = SC.advise({ sport, situation, kg: extra.kg || 75, age: extra.age || 25, ...extra }); return a.rows.slice(0, 3).map(r => `${r.area}: ${r.text}`).join(' ') + (a.warnings[0] ? ' ' + a.warnings[0] : ''); };
const ATHLETES = [
  { sport: 'cricket', who: 'Fast bowler, 22, pre-season into the season', phase: 'pre', planned: 3, age: 22, sex: 'male', gain: 0.008, mas: 4.3, track: { movement: 'bowl', metric: 'trunkSide', base: 38, noise: 1.5, changeFrom: 8, change: 26 },
    at: { 4: () => 'Bowling load, week 4 (150 balls, 4-week average 140, 3 days since last bowl): ' + SC.bowlingLoad({ weekBalls: 150, avg4: 140, daysSince: 3 }).text, 8: () => 'Bowling load, week 8 (310 balls after a tournament, average 150): ' + SC.bowlingLoad({ weekBalls: 310, avg4: 150, daysSince: 1 }).text, 12: () => 'One-day match in heat: ' + adv('cricket', 'match', { kg: 80, format: 'odi', hot: true, mins: 180 }) } },
  { sport: 'football', who: 'Central midfielder, 26, in season with two matches a week from week 6', phase: 'in', planned: 2, age: 26, sex: 'male', gain: 0.003, mas: 4.5, roughWeeks: [7, 8, 9], track: { movement: 'jump', metric: 'height', base: 41, noise: 0.8, changeFrom: 8, change: -7 },
    at: { 4: () => 'Match day: ' + adv('football', 'match', { kg: 76, mins: 90 }), 8: () => 'Two matches this week: ' + adv('football', 'congested', { kg: 76 }), 12: () => 'Peaking for a final: ' + adv('football', 'taper', { kg: 76 }) } },
  { sport: 'hockey', who: 'Forward, 24, pre-season in Karachi heat', phase: 'pre', planned: 3, age: 24, sex: 'male', gain: 0.007, mas: 4.4, track: { movement: 'jump', metric: 'height', base: 38, noise: 0.8, changeFrom: 6, change: 6 },
    at: { 4: () => 'Training in heat: ' + adv('hockey', 'heat', { kg: 72, mins: 90 }), 8: () => 'Sweat test (72.0 kg before, 70.3 after, 0.75 L drunk, 90 min): ' + HY.sweatTest({ beforeKg: 72, afterKg: 70.3, drankL: 0.75, mins: 90 }).text, 12: () => 'Tournament, 4 matches in 6 days: ' + adv('hockey', 'congested', { kg: 72 }) } },
  { sport: 'mma', who: 'Welterweight, 27, 77 kg, fight at 70.3 kg in 12 weeks, weigh-in the day before', phase: 'pre', planned: 3, age: 27, sex: 'male', gain: 0.004, mas: 4.2, eventWeek: 12, track: { movement: 'jump', metric: 'height', base: 44, noise: 0.8, changeFrom: 10, change: -8 },
    at: { 4: () => 'Fight camp, 8 weeks out at 75.2 kg: ' + FC.plan({ kg: 75.2, classKg: 70.3, daysToWeighIn: 55, recoveryHours: 24, age: 27 }).summary, 8: () => 'Fight camp, 4 weeks out at 73.4 kg: ' + FC.plan({ kg: 73.4, classKg: 70.3, daysToWeighIn: 27, recoveryHours: 24, age: 27 }).summary, 12: () => { const p = FC.plan({ kg: 72.4, classKg: 70.3, daysToWeighIn: 6, recoveryHours: 24, age: 27 }); return 'Fight week at 72.4 kg: ' + (p.ok ? p.summary + ' ' + p.refuel.text : p.why); } } },
  { sport: 'boxing', who: 'Amateur, 23, 68 kg, asks to make 60 kg in 3 weeks', phase: 'pre', planned: 3, age: 23, sex: 'male', gain: 0.004, mas: 4.3,
    at: { 4: () => { const p = FC.plan({ kg: 68, classKg: 60, daysToWeighIn: 21, recoveryHours: 2, age: 23 }); return 'Asked for 68 → 60 kg in 3 weeks with a same-day weigh-in: ' + (p.ok ? p.summary : `${p.why} ${p.options.join(' Or: ')}`); }, 8: () => 'Ramadan, training while fasting: ' + adv('boxing', 'ramadan', { kg: 66 }), 12: () => 'Two sessions a day: ' + adv('boxing', 'twoaday', { kg: 66 }) } },
  { sport: 'padel', who: 'Club player, 38, three times a week, sore elbow history', phase: 'in', planned: 2, age: 38, sex: 'male', gain: 0.004, mas: 3.8,
    at: { 4: () => 'Evening match in heat: ' + adv('padel', 'match', { kg: 84, mins: 90, hot: true }), 8: () => 'Weekend tournament: ' + adv('padel', 'congested', { kg: 84 }), 12: () => 'Reaction work: on-field drills twice a week; read-the-play clips say plainly that no study has tested them for padel.' } },
  { sport: 'tennis', who: 'Junior, 16, female, academy player', phase: 'pre', planned: 3, age: 16, sex: 'female', gain: 0.006, mas: 4.0,
    at: { 4: () => 'Match day: ' + adv('tennis', 'match', { kg: 56, age: 16, female: true, mins: 120 }), 8: () => 'Asks Muhammad to lose 4 kg in 3 weeks: the app sets no deficit for under-18s in the sport rules (eat for growth and training) and shows the under-eating warning for female athletes.', 12: () => 'Peaking for nationals: ' + adv('tennis', 'taper', { kg: 56, age: 16, female: true }) } },
  { sport: 'squash', who: 'League player, 31, trains twice a day before a tournament', phase: 'pre', planned: 3, age: 31, sex: 'male', gain: 0.005, mas: 4.4,
    at: { 4: () => 'Two sessions a day: ' + adv('squash', 'twoaday', { kg: 70 }), 8: () => 'Sweat test (70.0 before, 69.1 after, 0.6 L, 60 min): ' + HY.sweatTest({ beforeKg: 70, afterKg: 69.1, drankL: 0.6, mins: 60 }).text, 12: () => 'Travel to Karachi from Dubai: ' + adv('squash', 'travel', { kg: 70 }) } },
];

/* ================= Runner ================= */
function runner() {
  const v = RUN.vdot(5000, 29 * 60 + 30), pl = RUN.plan('k10', { days: 4, vdot: v, weeklyKm: 16, longest30Km: 7 }), P = RUN.paces(v);
  // She re-tests at week 6 (5 km in 28:10) and skips week 7 through illness, then tries to "catch up" with a 16 km run.
  const v2 = RUN.vdot(5000, 28 * 60 + 10), longAt = w => pl.weeks[w - 1].sessions.find(s => s.type === 'long').km;
  return { v, v2, P, P2: RUN.paces(v2), weeks: pl.weeks.map(w => ({ n: w.n, kind: w.kind, km: w.km, long: w.sessions.find(s => s.type === 'long').km })), share: Math.round(RUN.easyShare(pl) * 100),
    catchUp: { wanted: 16, longest30: longAt(6), ok: RUN.sessionOk(16, longAt(6)), cap: RUN.sessionCap(longAt(6)) }, heat: RUN.heatAllowance(34), tech: RUN.technique({ cadence: 158, overstride: true })[0], pred: RUN.predict(5000, 28 * 60 + 10, { weeklyKm: 28 }) };
}

/* ================= Menstrual cycle with training ================= */
function cycleRun(lens, label) {
  const AT = '2026-01-01T00:00:00.000Z', s = CM.blankState('u'); CM.giveConsent(s, AT);
  const starts = ['2026-04-06']; for (const l of lens) starts.push(addDays(starts.at(-1), l));
  // history: the first 4 cycles are already logged when the 12 weeks begin
  const begin = starts[4], res = { label, lens: lens.slice(4), rows: [], inside: 0, n: 0, liveDays: 0, overdueDays: 0, trainingNotes: [] };
  for (let i = 0; i <= 4; i++) CM.logPeriodStart(s, starts[i], { today: begin, at: AT });
  let next = 5;
  for (let d = 0; d < 84; d++) {
    const today = addDays(begin, d), est = CP.estimateNext(s, today);
    if (est.live) res.liveDays++; if (est.overdue) res.overdueDays++;
    if (starts[next] === today) {
      const before = CP.estimateNext(s, addDays(today, -1)), fromStart = CP.estimateNext(s, addDays(starts[next - 1], 2));
      const inside = fromStart.rangeStart && today >= fromStart.rangeStart && today <= fromStart.rangeEnd, liveInside = before.live ? today >= before.live.from && today <= before.live.to : null;
      res.rows.push({ start: today, length: diffDays(starts[next - 1], today), status: fromStart.status, range: fromStart.rangeStart ? `${fromStart.rangeStart} to ${fromStart.rangeEnd}` : 'no range given', inside: fromStart.rangeStart ? inside : null, live: before.live ? `${before.live.from} to ${before.live.to}` : (before.overdue ? 'past the range: "later than your recent cycles"' : 'not yet in range'), liveInside });
      if (fromStart.rangeStart) { res.n++; if (inside) res.inside++; }
      CM.logPeriodStart(s, today, { today, at: AT }); next++;
    }
  }
  return res;
}

/* ================= Run and write ================= */
const everydayRuns = PEOPLE.map(everyday), athleteRuns = ATHLETES.map(athlete), run = runner();
const regular = cycleRun([28, 29, 27, 28, 29, 27, 28, 30], 'Regular cycles (27 to 30 days)'), irregular = cycleRun([26, 34, 29, 38, 25, 36, 31, 27], 'Irregular cycles (25 to 38 days)');
const vegT = { kcal: 2100, protein: 140, carbs: 230, fat: 62 }, veg = D.makePlan(D.localise({ ...structuredClone(D.DEFAULT_ANSWERS), diet: 'veg', where: 'pk', budget: 'tight' }), vegT, 0);
const routine = RT.complete(RT.parseRoutine('I wake up at 5:30, heavy training at 6 for 90 minutes, work 9 to 5, sleep at 10:30 pm')), timing = FT.schedule(routine, D.splitFor(4), { kcal: 2600, protein: 170, carbs: 300, fat: 75 }, 78);
const liftDx = LF.diagnose({ pattern: 'rdl', faults: { dl_hips_first: 4 }, reps: 5, sticking: { third: 'top', reps: 2, of: 3, even: false }, drift: 0.1 });

const md = [];
const P = (...x) => md.push(...x), list = a => a.map(x => `- ${x}`).join('\n');
P('# Scenario report: what the app does over 4, 8 and 12 weeks', '', `Generated ${new Date().toISOString().slice(0, 10)} by \`tools/scenarios.mjs\`. Simulated start date: Monday 7 September 2026.`, '',
  '## How to read this', '',
  '- **What is real:** every decision below (calorie targets, check-ins, weekend plans, what the app learned, flags, training blocks, fight-camp steps, cycle ranges) was produced by the same code the app runs.',
  '- **What is assumed:** how each simulated person behaves, and that body weight follows calories in and out at 7,700 kcal per kg. Each persona lists its assumptions. Real clients will differ, and the two "assumed effect" lines (the weekend planner and the evening check-in) are guesses that only real use can confirm.',
  '- **What this cannot show:** whether people stay motivated. It shows what the app puts in front of them and when.', '');

P('## Part 1. Everyday clients', '');
for (const r of everydayRuns) {
  const c = r.cfg;
  P(`### ${c.id}. ${c.name}: ${c.title}`, '', `**Who:** ${c.sex}, ${c.age}, ${c.heightCm} cm, ${c.kg} kg. Goal told to Muhammad: ${c.goalKg} kg in 12 weeks. Signed up for ${c.planned} sessions a week.`, '', `**Assumed behaviour:** ${c.assume}`, '',
    `**Day 1, Muhammad's answer to the goal:** ${r.asked}`, '', `Daily target set: ${r.target0.toLocaleString('en-GB')} kcal. Planned pace: ${r.plan.perWeekKg} kg a week (${r.goalBand}).`, '',
    '| | Week 4 | Week 8 | Week 12 |', '|---|---|---|---|',
    `| Weight | ${r.marks.map(m => `${m.kg} kg (${m.lost >= 0 ? '−' : '+'}${Math.abs(m.lost)})`).join(' | ')} |`,
    `| Plan expected by now | ${r.marks.map(m => `−${m.expected} kg`).join(' | ')} |`,
    `| Target the app is setting | ${r.marks.map(m => `${m.target.toLocaleString('en-GB')} kcal`).join(' | ')} |`,
    `| Eaten on weekdays (last 2 weeks) | ${r.marks.map(m => `${m.weekday.toLocaleString('en-GB')}`).join(' | ')} |`,
    `| Eaten Fri to Sun (last 2 weeks) | ${r.marks.map(m => `${m.weekendKcal.toLocaleString('en-GB')}`).join(' | ')} |`,
    `| Training days a week (last 4 weeks) | ${r.marks.map(m => `${m.perWeek} of ${c.planned}`).join(' | ')} |`,
    `| Learning stage | ${r.marks.map(m => m.stage).join(' | ')} |`,
    `| Friday question asked / answered | ${r.marks.map(m => `${m.weekendAsked} / ${m.weekendPlanned}`).join(' | ')} |`,
    `| Evening check-in showing | ${r.marks.map(m => (m.eveningOn ? 'yes' : 'no')).join(' | ')} |`,
    `| Wins recorded | ${r.marks.map(m => m.wins).join(' | ')} |`,
    `| To hit the original date | ${r.marks.map(m => m.repace).join(' | ')} |`, '');
  for (const m of r.marks) P(`**Week ${m.wk}: what the app noticed and did**`, '', list([...(m.insights.length ? m.insights : ['Nothing to change yet: still learning this person.']), ...(m.adjust ? [`Today's workout: ${m.adjust}`] : []), ...m.checkins.map(ck => `Two-weekly check-in (week ${ck.week}): "${ck.title}"${ck.change != null ? `, ${ck.change > 0 ? '+' : ''}${ck.change} kg over 14 days` : ''}.${ck.offer?.length ? ` Offered: ${ck.offer.join(' / ')}.` : ''}`), ...(m.lastWins.length ? [`Latest wins on the record: ${m.lastWins.join('; ')}.`] : [])]), '');
}
const A = everydayRuns[0].marks[2], B = everydayRuns[1].marks[2];
P('### What Part 1 shows', '',
  list([`**The weekend is the whole story for Bilal.** Eating to plan four days and 800 kcal over on three leaves him ${A.lost} kg down after 12 weeks against ${A.expected} kg planned. The app sees it by week 4 (it names the Friday-to-Sunday pattern and the size of it) and the check-ins keep the daily target honest.`,
    `**Planning the meal instead of fighting it:** with the Friday question answered, the same man is ${B.lost} kg down at 12 weeks. That difference rests on the two assumptions stated for persona B; the mechanism (calories saved earlier in the day, protein kept) is real code.`,
    '**The evening check-in only appears for people whose diary shows late eating.** Sana gets it; the others never see it.',
    '**Hamza is not given a harder plan.** The app eases his sessions (short sleep, sets to the limit), tells him he trains 1 to 2 days, not 4, and suggests a plan that fits. It names protein and sleep before anything else.',
    '**When the original date slips out of reach, the app says so.** The last row shows the pace now needed; once that pace is beyond what the app will set, it offers a new date instead of a lower calorie target.']), '');

P('### Other everyday cases the app handles (single checks, not 12-week runs)', '',
  list([`**Vegetarian in Pakistan on a budget:** target 140 g protein. The plan reaches ${Math.round(veg.day.protein)} g from ${[...new Set(veg.meals.flatMap(m => (m.options[0]?.items || []).map(i => i.name.split(' (')[0])))].slice(0, 8).join(', ')}. No tofu, whey, Greek yogurt or salmon. ${veg.day.protein < 0.9 * vegT.protein ? 'It is honest that this is short of target and says which foods would close the gap.' : ''}`,
    `**Early-morning trainer** ("wake 5:30, heavy training at 6 for 90 minutes, work 9 to 5, bed 10:30"): meals at ${timing.meals.map(m => `${m.time}${m.role ? ` (${/^pre/.test(m.role) ? 'before' : 'after'} training)` : ''}`).join(', ')}. Carbohydrate share by meal: ${timing.shape.map(x => Math.round(x.carbs * 100) + '%').join(', ')}. Notes shown: ${timing.notes.slice(0, 3).join(' ')}`,
    `**A deadlift that stalls** (hips rise first in 4 of 5 reps, bar slow at the finish): ${liftDx.map(x => `${x.title} Cue: ${x.cue}`).join(' Then: ')}`]), '');

P('## Part 2. Athletes', '', 'Each athlete trains for 12 weeks. The table shows the training block the season planner has them in, whether the learning layer is easing, holding or adding work, and what the movement tracking says against their own normal. Below each table is the sport-specific situation that came up at that point.', '');
for (const r of athleteRuns) {
  const c = r.cfg, name = SC.SPORTS.find(s => s.id === c.sport).name;
  P(`### ${name}: ${c.who}`, '', `**Season blocks over the 12 weeks:** ${r.blocks.join(' → ')}`, '', `**Conditioning (${c.phase === 'in' ? 'in season' : c.phase === 'pre' ? 'pre-season' : 'off-season'}):** ${r.conditioning.sessions.map(s => `${s.name}: ${s.dose}`).join('. ')}. ${r.conditioning.note}`, '',
    '| | Week 4 | Week 8 | Week 12 |', '|---|---|---|---|',
    `| Training block | ${r.marks.map(m => `${m.block || '–'}${m.blockWeek ? `, week ${m.blockWeek}` : ''}`).join(' | ')} |`,
    `| Load decision | ${r.marks.map(m => (m.dial === 'ease' ? `ease: ${m.dialWhy.join('; ')}` : m.dial === 'push' ? `add work: ${m.dialWhy.join('; ')}` : 'hold')).join(' | ')} |`,
    ...(c.track ? [`| Movement tracked (${SG.METRICS[c.track.movement].find(x => x.id === c.track.metric).label}) | ${r.marks.map(m => (m.sig ? (m.sigReal ? '**changed** ' : '') + m.sig : 'no recording yet')).join(' | ')} |`, `| Trend flagged | ${r.marks.map(m => m.trend || 'none').join(' | ')} |`] : []), '');
  for (const m of r.marks) if (m.extra) P(`**Week ${m.wk}.** ${m.extra}`, '');
}
P('### Runner: woman, 33, first 10K, 4 days a week', '',
  `**Test:** 5 km in 29:30 → easy ${run.P.easy.text}, threshold ${run.P.threshold.text}, interval ${run.P.interval.text}. **Re-test at week 6:** 5 km in 28:10 → easy ${run.P2.easy.text}, threshold ${run.P2.threshold.text}. Predicted 10 km: ${run.pred.k10.text}.`, '',
  '| Week | ' + run.weeks.map(w => w.n).join(' | ') + ' |', '|---|' + run.weeks.map(() => '---').join('|') + '|', '| Kind | ' + run.weeks.map(w => (w.kind === 'build' ? 'build' : w.kind)).join(' | ') + ' |', '| Total km | ' + run.weeks.map(w => w.km).join(' | ') + ' |', '| Long run km | ' + run.weeks.map(w => w.long).join(' | ') + ' |', '',
  list([`About ${run.share}% of her running is easy.`, `**Week 7, she misses a week ill and wants a 16 km run to catch up.** Her longest run in the last 30 days is ${run.catchUp.longest30} km, so the app's limit is ${run.catchUp.cap} km. 16 km is ${run.catchUp.ok ? 'allowed' : 'refused: it is the kind of jump that went with 1.5 to 2.3 times the injury rate in a study of 5,205 runners'}.`,
    `**A 34°C evening:** ${run.heat.text}`, `**Camera check (158 steps a minute, foot landing ahead of the hips):** ${run.tech.text} Cue: ${run.tech.cue}`]), '');

P('## Part 3. Menstrual cycle with training', '',
  'Two women train three times a week for 12 weeks with cycle tracking on. Four earlier cycles were already logged. For every period that started in the 12 weeks, the table shows the range given at the start of that cycle, whether the real start fell inside it, and what the live line (recalculated daily once she is inside her range) said the day before.', '');
for (const r of [regular, irregular]) {
  P(`### ${r.label}`, '', '| Period started | Cycle length | Range given at the start of the cycle | Inside? | Live line the day before | Inside? |', '|---|---|---|---|---|---|',
    ...r.rows.map(x => `| ${x.start} | ${x.length} days | ${x.range} (${x.status}) | ${x.inside == null ? '–' : x.inside ? 'yes' : 'no'} | ${x.live} | ${x.liveInside == null ? '–' : x.liveInside ? 'yes' : 'no'} |`), '',
    `Ranges given: ${r.n}. Real start inside the range: ${r.inside} of ${r.n}. Days the live line was showing: ${r.liveDays}. Days shown as "later than your recent cycles": ${r.overdueDays}.`, '');
}
P('### How training and the cycle are combined', '',
  list(['**The app does not change training or calories by cycle phase.** The research review found no reliable average difference in strength or performance across the cycle, and sports bodies advise individual tracking over phase rules. So sessions, loads and food stay as planned.',
    '**It records how she feels in training against her own cycle** and shows her own pattern once there is enough of it. That is the personal part.',
    '**It does not offer a calorie cut in the days before and at the start of a period,** when 1 to 2 kg of water can make the scale look stuck.',
    '**Irregular cycles get honest ranges.** When her cycles vary too much for a useful range, the app gives none and offers a check-in instead, as the second table shows.',
    '**It flags things worth a doctor\'s opinion** (very long gaps, missed periods, heavy bleeding) and, for athletes, treats missed periods with heavy training as a sign of under-eating.']), '');

P('## Part 4. How the app reads, coaches and keeps people', '',
  '| Question | What the app does | Where it showed above |', '|---|---|---|',
  '| How does it read their body? | Weigh-ins twice a week, morning check (sleep, mood, tiredness), food diary, sets and weights, camera form checks, optional running, jump and bowling recordings | Every table: the numbers come from those logs |',
  '| How does it track performance? | Each lift\'s estimated best, jump height, running test, and each movement against the athlete\'s own normal with the camera\'s error range | "Movement tracked" rows; the runner\'s re-test |',
  '| How does it coach? | One or two things at a time, phrased as possibilities, with a cue and a drill. Praise only when a set is clean | The deadlift case; the runner\'s step-rate advice |',
  '| How does it adjust the plan? | Stages: watches for 2 weeks, small changes from week 2, full changes from week 4, re-read every month. Eases when sleep is short or lifts dip; adds when attendance and recovery are good | "Learning stage" and "Load decision" rows |',
  '| What about weekends? | Friday question, calories saved for the meal out, same daily total | Bilal A against Bilal B |',
  '| What keeps them coming back? | Dated wins, start-to-now comparisons, "keep going" lines from their own numbers, Muhammad answering in their language, few notifications | "Wins recorded" rows |',
  '| Is the plan sustainable? | Pace bands by body size, a calorie floor it will not go under, no run more than 10% over the longest in 30 days, an easier week every fourth | Day-1 goal answers; the refused 16 km run; the boxer\'s refused cut |',
  '| What does it refuse? | Weight cuts for under-18s, cuts beyond the fight-camp limits, calories under the floor, body-fat or injury promises | Boxing week 4; tennis week 8 |', '',
  '## Limits of this report', '',
  list(['The people are simulated. Their adherence, their response to the weekend planner and to the evening check-in are assumptions written next to each persona.', 'Weight change is calculated from calories; real bodies also shift water, especially in the first weeks and around a period.', 'Camera numbers in Part 2 are simulated recordings with realistic noise, not footage.', 'Clinical content (rehab, cycle, fight-week cutting, heat illness) still needs review by your physio, gynaecologist, sports doctor and lawyer before launch.']), '');

mkdirSync(new URL('../docs/scenarios/', import.meta.url), { recursive: true });
writeFileSync(new URL('../docs/scenarios/scenario-report.md', import.meta.url), md.join('\n'));
console.log('everyday:', everydayRuns.map(r => `${r.cfg.id} ${r.marks.map(m => m.lost).join('/')} kg`).join(' · '));
console.log('athletes:', athleteRuns.map(r => `${r.cfg.sport}:${r.marks.map(m => m.dial[0] + (m.sigReal ? '!' : '')).join('')}`).join(' '));
console.log('cycle: regular', `${regular.inside}/${regular.n}`, 'irregular', `${irregular.inside}/${irregular.n}`, '· lines', md.length);
