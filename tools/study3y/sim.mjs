// study3y: one invented person, one arm, 1,095 days. The hidden truth lives in `w` and `E` (the app never reads them);
// the app state `S` only receives what a phone could see. Every app rule is the real one, imported from js/.
// Arms: 'A' = the app as built (adaptive). 'C' = the same person and the same outside events on a fixed plan (see the
// design note, "Control arm"). Nothing is written to disk here: only the aggregate `G` is updated.
import * as BS from '../../js/brain-signals.js';
import * as BT from '../../js/brain-today.js';
import * as BRU from '../../js/brain-rules.js';
import * as BPAT from '../../js/brain-patterns.js';
import * as BP from '../../js/bloodsplan.js';
import * as PG from '../../js/progression.js';
import * as P from '../../js/personal.js';
import * as NUT from '../../js/nutrition.js';
import * as AD from '../../js/adapt.js';
import * as EN from '../../js/energy.js';
import * as RUN from '../../js/running.js';
import * as HB from '../../js/habits.js';
import * as EXP from '../../js/experiment.js';
import * as PM from '../../js/personal-model.js';
import * as PMA from '../../js/personal-model-app.js';
import * as CM from '../../js/cycle/model.js';
import * as CP from '../../js/cycle/predict.js';
import * as CS from '../../js/cycle/status.js';
import { LIB } from '../../js/library.js';
import { U, N, ST } from './rng.mjs';
import { DAYS, START, makePerson, makeExo } from './population.mjs';
import { runPlugins, initPlugins } from './plugins.mjs';

const DAY = 864e5, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const KEYS = Array.from({ length: DAYS + 1 }, (_, d) => new Date(Date.parse(START + 'T12:00:00Z') + d * DAY).toISOString().slice(0, 10));
export const NOW = KEYS.map(k => Date.parse(k + 'T08:00:00'));
const DOW = NOW.map(t => new Date(t).getDay());
const keyOf = d => (d >= 0 ? KEYS[d] : new Date(Date.parse(START + 'T12:00:00Z') + d * DAY).toISOString().slice(0, 10));
const PLAN = { 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 5, 6] };
const LIFTS = ['squat', 'deadlift', 'benchPress', 'latPulldown', 'curl'];
const CHECKPOINTS = [90, 180, 365, 730, 1094];

/* ---------- Aggregates (mergeable: only sums, counts, histogram bins and a few capped samples) ---------- */
export const newAgg = () => ({ n: {}, h: {}, samples: {}, people: 0 });
export function mergeAgg(a, b) {
  for (const [k, v] of Object.entries(b.n)) a.n[k] = (a.n[k] || 0) + v;
  for (const [k, v] of Object.entries(b.h)) { const t = (a.h[k] ||= { lo: v.lo, hi: v.hi, b: new Array(v.b.length).fill(0) }); for (let i = 0; i < v.b.length; i++) t.b[i] += v.b[i]; }
  for (const [k, v] of Object.entries(b.samples)) { const t = (a.samples[k] ||= []); for (const x of v) if (t.length < 12) t.push(x); }
  a.people += b.people; return a;
}
function tools(G, arm, p) {
  const inc = (k, v = 1) => { G.n[k] = (G.n[k] || 0) + v; };
  const stat = (k, x) => { if (!Number.isFinite(x)) { inc('harness.nonfinite-stat.' + k); return; } inc(k + '#n'); inc(k + '#s', x); inc(k + '#q', x * x); };
  const hist = (k, x, lo, hi, bins = 40) => { const h = (G.h[k] ||= { lo, hi, b: new Array(bins).fill(0) }); h.b[clamp(Math.floor((x - lo) / (hi - lo) * bins), 0, bins - 1)]++; };
  const sample = (k, o) => { const t = (G.samples[k] ||= []); if (t.length < 12) t.push({ id: p.id, seed: p.seed, arm, ...o }); };
  /** Call the app. A throw is a crash, counted per engine with a reproducible seed; the study carries on. */
  const call = (engine, fn, day = null) => { inc(`calls.${engine}`); const t0 = performance.now(); try { const r = fn(); G.n['ms.' + engine] = (G.n['ms.' + engine] || 0) + performance.now() - t0; return r; } catch (e) { inc(`crash.${engine}`); inc('must0.crashes'); sample('crash.' + engine, { day, msg: String(e?.message || e).slice(0, 160) }); return undefined; } };
  return { inc, stat, hist, sample, call, a: k => `${arm}.${k}` };
}

/* ---------- The hidden body ---------- */
const trueBmr = (p, kg) => (10 * kg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'male' ? 5 : -161)) * (1 + p.rmrErr);
function trueTdee(p, w, steps, trainKcal) { return trueBmr(p, w.kg) * 1.2 + steps * 0.04 * w.kg / 70 + trainKcal + 12 * (w.kg - p.weightKg); } // the last term: Hall-style slowing/raising with weight change
const repsMax = (c, kg) => 30 * (c / kg - 1); // Epley, used only inside the hidden world
const round25 = kg => Math.max(2.5, Math.round(kg / 2.5) * 2.5);
/** Seconds to run distM at fitness v, by inverting the app's own VDOT formula (so truth and app share one scale). */
function raceSecs(v, distM) { let lo = distM / 8, hi = distM / 1.2; for (let i = 0; i < 28; i++) { const m = (lo + hi) / 2; if (RUN.vdot(distM, m) > v) lo = m; else hi = m; } return (lo + hi) / 2; }

function initialState(p, now) {
  const dg = p.goal === 'fatloss' ? 'lose' : p.goal === 'muscle' ? 'muscle' : p.goal === 'rehab' ? 'rehab' : 'general';
  const days = p.goal === 'run' ? [1, 5] : PLAN[p.trainDays];
  const S = { profile: { sex: p.sex, age: p.age, heightCm: p.heightCm, trainDays: days.length, ageSetAt: now, goal: dg, weeklyGoal: days.length, weightKg: p.weightKg, bodyFat: Math.round(p.bodyFat),
    health: { ...p.meds }, startedAt: now, ...(p.minor ? { ageBand: 'under18', parentConsent: !!p.consent } : {}) },
    sessions: [], loads: [], readiness: [], moodLog: [], calm: [], runs: [], plan: { days: [...days] }, adapt: {}, oppLog: [],
    health: { data: { nights: {}, nightly: { hrv_sdnn: {}, skin_temp: {} }, daily: { resting_hr: {} } } },
    food: { log: [], weights: [], steps: {}, incomplete: {}, supp: { flags: [...p.flags], mine: [] } },
    longevity: { bloods: [], signup: { at: now } }, dayBrainPrefs: { off: {}, outdoor: {} } };
  if (p.goal === 'rehab') S.rehab = { active: { cond: 'knee', paused: false, checkins: [] } };
  const h = HB.cleanHabit({ id: 'steps', kind: 'steps', target: Math.max(3000, Math.round(p.steps * 1.15 / 500) * 500), since: KEYS[0] });
  S.habits = { list: h ? [h] : [], log: {}, pauses: [] };
  return S;
}

function prune(S, now) {
  const cut = (a, days, f = x => x.at) => { if (a.length > 40) { const t = now - days * DAY; let i = 0; while (i < a.length && f(a[i]) < t) i++; if (i) a.splice(0, i); } };
  cut(S.sessions, 400); cut(S.loads, 200); cut(S.readiness, 400); cut(S.moodLog, 400); cut(S.food.log, 120); cut(S.food.weights, 400); cut(S.runs, 200); cut(S.calm, 60);
  if (S.oppLog.length > 400) S.oppLog.splice(0, S.oppLog.length - 300);
  const old = new Date(now - 220 * DAY).toISOString().slice(0, 10), H = S.health.data;
  for (const m of [H.nights, H.nightly.hrv_sdnn, H.nightly.skin_temp, H.daily.resting_hr, S.food.steps, S.food.incomplete, S.habits.log]) for (const k in m) if (k < old) delete m[k];
}

/**
 * Run one person in one arm. opts: { coupling: 0..1, control: 'scheduled'|'static', days }.
 * Returns the end-of-study facts used for the goal tables (the caller compares the two arms).
 */
export function runPerson(p, E, arm, G, opts = {}) {
  const T = tools(G, arm, p), { inc, stat, hist, sample, call, a } = T, s = p.seed, adaptive = arm === 'A', K = opts.coupling ?? 1, nDays = opts.days || DAYS;
  const S = initialState(p, NOW[0]), planDays = new Set(S.plan.days), runDays = new Set(p.runner ? (p.goal === 'run' ? [2, 4, 6] : [3, 6]) : []);
  const w = { kg: p.weightKg, c: Object.fromEntries(LIFTS.map(ex => [ex, p.lifts[ex].c])), lastLift: {}, atl: 0, ctl: 0, vdot: p.vdot, injured: 0, rehabLeft: p.goal === 'rehab' ? 50 + Math.floor(U(s, ST.misc, 1) * 70) : 0, rehabDone: null,
    sleepDebt: 0, yLoad: 0, yOver: false, fails: 0, sessN: 0, lastKg: {}, weeksOk: 0, weekSess: 0, injuries: 0, overDays: 0, stepsSum: 0, stepsN: 0, kg365: null, appV: null, liftN: {} };
  const c0 = LIFTS.reduce((t, ex) => t + p.lifts[ex].c, 0), start8 = Object.fromEntries(LIFTS.map((ex, i) => [ex, round25(0.85 * 0.789 * p.lifts[ex].c * Math.exp(0.1 * N(s, ST.misc, 10 + i)))]));
  // Dropout (shared draw; behaviour coupling can pull it earlier in either arm).
  let dropAt = p.eng.scale * 1.3 * Math.pow(-Math.log(U(s, ST.drop, 0)), 1 / 0.6), backAt = p.eng.comeback ? dropAt + 60 + U(s, ST.comeback, 0) * 180 : Infinity, dropAt2 = Infinity, activeDays = 0, lastActive = -1;
  const cyc = p.cycle?.tracking && p.cycle.kind !== 'none' ? { s: null, logged: new Set(), pred: null } : null;
  if (cyc && adaptive) { cyc.s = call('cycle.model', () => CM.giveConsent(CM.blankState('study'), new Date(NOW[0]).toISOString())); for (const st of E.starts) if (st < 0 && st > -100 && cyc.s) call('cycle.model', () => CM.logPeriodStart(cyc.s, keyOf(st), { today: KEYS[0], at: new Date(NOW[0]).toISOString() })); }
  const ctx = { p, E, S, w, T, arm, adaptive, cyc, ext: {}, opts, PM, PMA };
  if (adaptive) initPlugins(ctx);
  // The day-0 fitness test and the day-0 calorie target (the control arm keeps both for good).
  if (p.runner) { const v0 = Math.round(p.vdot * Math.exp(0.03 * N(s, ST.run, 0)) * 10) / 10; S.run = { test: { at: NOW[0], vdot: v0, distM: 5000, secs: Math.round(raceSecs(v0, 5000)) }, plan: null, done: {}, log: [] }; w.appV = v0; }
  const T0 = call('nutrition.targets', () => NUT.targets(S.profile)), kcal0 = T0?.kcal || Math.round(trueBmr(p, p.weightKg) * 1.4);
  const habit = trueBmr(p, p.weightKg) * 1.2 + p.steps * 0.04 * p.weightKg / 70 + p.eatDrift; // what they eat when nobody is counting
  let expt = null, lightUntil = -1, prog = {}, physHist = [], lastD = null, weekStrain = 0, deloadRef = [];
  const SG = opts.signal ?? 1, realNow = Date.now, learnDaily = opts.learnDaily ?? p.id % 10 === 0;

  for (let d = 0; d < nDays; d++) {
    const now = NOW[d], k = KEYS[d], dow = DOW[d]; Date.now = () => now;
    /* --- hidden state this morning --- */
    const ill = E.ill[d], mental = E.mental[d], acwr = w.ctl > 30 ? w.atl / w.ctl : 1;
    if (ill) w.illDays = (w.illDays || 0) + 1;
    const sleepH = clamp(p.sleep + 0.9 * E.zSleep[d] - 0.25 * Math.max(0, mental) * p.sens.mental - (E.shift[d] ? 0.9 : 0) - (E.travel[d] ? 0.6 : 0) - (E.ramadan[d] ? 0.5 : 0) + (dow === 0 || dow === 6 ? 0.4 : 0) - (ill ? 0.3 : 0), 3, 10.5);
    w.sleepDebt = 0.6 * w.sleepDebt + 0.4 * Math.max(0, p.sleep - sleepH);
    const phys = clamp((acwr - 1) * 2.2, -1, 2.5) + (ill === 2 ? 2.6 : ill === 1 ? 1.2 : 0) + (d > 0 && E.alcohol[d - 1] ? 0.8 : 0) + (w.yOver ? 0.8 : 0) + 0.6 * w.sleepDebt + (E.ramadan[d] ? 0.3 : 0) + (E.heat[d] === 2 ? 0.3 : 0);
    physHist.push(phys); if (physHist.length > 7) physHist.shift();
    const strained = phys >= 1.5, mentalOnly = mental >= 1.5 && phys < 0.5, calm = phys < 0.5 && mental < 0.5;
    const hrv = p.hrv * Math.exp(0.14 * E.zHrv[d] - SG * (0.10 * phys * p.sens.phys + 0.05 * mental * p.sens.mental));
    const rhr = p.rhr + 1.6 * E.zRhr[d] + SG * (1.5 * phys * p.sens.phys + 0.5 * mental * p.sens.mental) + (E.luteal[d] ? 2 : 0) + (ill === 2 ? 5 : 0) - (p.meds.betaBlockers ? 8 : 0);
    const temp = p.temp + 0.25 * E.zTemp[d] + (E.luteal[d] ? 0.28 : 0) + (ill === 2 ? 0.9 : 0);
    /* --- is the person still using the app? --- */
    let active = d < dropAt || (d >= backAt && d < dropAt2);
    if (d >= backAt && dropAt2 === Infinity) dropAt2 = backAt + p.eng.scale * 0.8 * Math.pow(-Math.log(U(s, ST.drop, 1)), 1 / 0.6);
    const fade = Math.max(0.4, Math.pow(0.5, activeDays / 200)), opens = active && U(s, ST.open, d) < p.eng.open;
    if (active) activeDays++;
    let dec = null, adj = null, ready = null, comeback = null, hold = false;

    if (opens) {
      /* --- what the phone can see this morning --- */
      const H = S.health.data, kn = keyOf(d - 1), worn = p.device === 'watch' && U(s, ST.wear, d) < p.wear;
      if (worn) { const st = Date.parse(kn + 'T23:00:00') + (E.shift[d] ? 9 * 3600e3 : 0); H.nights[kn] = { asleepMin: Math.round(sleepH * 60), start: st, end: st + Math.round((sleepH + 0.5) * 3600e3), source: 'w', sourceName: 'Apple Watch' };
        H.nightly.hrv_sdnn[kn] = { value: +hrv.toFixed(1), source: 'w', sourceName: 'Apple Watch' }; H.nightly.skin_temp[kn] = { value: +temp.toFixed(2), source: 'w', sourceName: 'Apple Watch' }; H.daily.resting_hr[k] = { value: Math.round(rhr), source: 'w' }; }
      const checkin = U(s, ST.checkin, d) < p.eng.checkin * fade;
      if (checkin) { const z = i => 0.8 * N(s, ST.sore, d * 4 + i), h7 = x => clamp(Math.round(x), 1, 7);
        const sore = p.plant.loadSore ? (w.yLoad > 300 ? (U(s, ST.sore, d + 9e5) < 0.75 ? 5 : 3) : (U(s, ST.sore, d + 9e5) < 0.1 ? 5 : 2)) + Math.round(0.4 * z(0)) : 2.4 + 0.5 * clamp(acwr - 1, -1, 2) + z(0);
        S.readiness.push({ at: now - 1800e3, soreness: h7(sore), fatigue: h7(2.5 + 0.9 * phys + 0.5 * mental + z(1)), stress: h7(2.5 + 1.3 * mental + z(2)), sleepQ: h7(3 - 0.9 * (sleepH - p.sleep) + 0.4 * mental + z(3)), ...(p.device !== 'watch' ? { sleepH: Math.round(sleepH * 2) / 2 } : {}) }); }
      if (U(s, ST.mood, d) < p.eng.mood * fade) { const um = U(s, ST.mood, d + 5e5), ue = U(s, ST.energy, d), short = sleepH < 6;
        const mood = p.cycle?.plantPre && E.pre[d] ? (um < 0.8 ? 2 : 1) : mental >= 2 ? (um < 0.6 ? 2 : 3) : um < 0.07 ? 2 : 3 + Math.floor(um * 3);
        const energy = ill ? 1 : p.plant.sleepEnergy ? (short ? (ue < 0.8 ? 1 : 2) : (ue < 0.1 ? 1 : 2 + Math.floor(ue * 2))) : (ue < 0.15 ? 1 : 2 + Math.floor(ue * 2));
        const x = {}; if (p.cycle && p.cycle.kind !== 'none') { x.cramps = E.period[d] && U(s, ST.feel, d) < 0.5 ? 2 : 0; x.cravings = E.pre[d] && U(s, ST.feel, d + 1e5) < 0.4 ? 2 : 0; }
        if (ill && U(s, ST.feel, d + 2e5) < 0.5) x.ill = true;
        S.moodLog.push({ day: k, at: now + 3600e3, mood: Math.min(5, mood), energy, x }); }
      if (E.travel[d] && (d === 0 || !E.travel[d - 1]) && U(s, ST.misc, d) < 0.5) { let e = d; while (e < nDays - 1 && E.travel[e + 1]) e++; S.profile.travel = { until: NOW[e] + 15 * 3600e3 }; }
      if (E.ramadan[d] && (d === 0 || !E.ramadan[d - 1])) S.profile.ramadan = { until: now + 30 * DAY };
      if (E.heat[d] && planDays.has(dow) && U(s, ST.heat, d + 3e5) < 0.3) S.dayBrainPrefs.outdoor[k] = E.heat[d] === 2 ? 'very-hot' : 'hot';
      if (cyc) for (const st of E.starts) { if (st > d) break; if (st >= 0 && st <= d && !cyc.logged.has(st) && d - st >= (p.cycle.logDelay ? 2 : 0)) { cyc.logged.add(st);
        if (U(s, ST.cycle, 50000 + st) >= p.cycle.missLog && adaptive && cyc.s) { call('cycle.model', () => CM.logPeriodStart(cyc.s, KEYS[st], { today: k, at: new Date(now).toISOString() }), d); scorePeriod(ctx, st, d); } } }

      if (adaptive) {
        /* --- the daily brain --- */
        let brainCycle = null;
        if (cyc?.s) { const starts = (cyc.s.periods || []).map(x => x.start).sort(), setup = p.cycle.kind === 'hormonal' ? { contraception: 'pill' } : p.cycle.kind === 'pmos' ? { affects: ['pmos'] } : p.cycle.kind === 'peri' ? { affects: ['perimenopause'] } : {};
          const st = call('cycle.status', () => CS.statusOf(setup, { starts, today: k, situation: {} }), d);
          if (st) brainCycle = call('brain.cycleForBrain', () => BS.cycleForBrain({ status: st.status, label: st.label, paused: !!st.paused, phase: st.show?.phaseCards ? (E.period[d] && cyc.logged.has(lastStart(E, d)) ? { status: 'observed', label: 'Menstruation' } : { status: 'not_enough_data', label: 'Not enough data' }) : null, evidence: null, lhUnreliable: false, lastPeriod: starts.at(-1) || null, starts, nextStart: cyc.pred?.singleDate || null }), d); }
        const bloods = call('bloods.signals', () => BS.normBloods(BS.bloodsForBrain(BP.getBloodsSignals(S, now), p.sex)), d) || [];
        dec = call('brain.decideToday', () => BT.decideToday(S, { now, bloods, cycle: brainCycle, dna: {}, rehabArea: p.goal === 'rehab' && w.rehabLeft > 0 ? 'knee' : null }), d);
        if (dec) { call('brain.applyToday', () => BT.applyToday(S, dec, now), d); adj = call('brain.planAdjust', () => BT.planAdjust(dec), d); hold = !!adj?.hold || !!dec.hold; lastD = dec;
          scoreBrain(ctx, dec, adj, d, { ill, phys, mental, strained, mentalOnly, calm, sleepH, worn, checkin, acwr }); }
        if (learnDaily || dow === 0 || CHECKPOINTS.includes(d)) call('learn.update', () => PMA.update(S, dec, now), d); // see the design note: daily for 1 person in 10, weekly for the rest
        ctx.dec = dec; ctx.day = d; ctx.truth = { ill, phys, mental, strained, mentalOnly, sleepH };
        runPlugins(ctx, d);
      }
    }

    /* --- training --- */
    const planned = planDays.has(dow), runPlanned = runDays.has(dow) && !planned;
    let load = 0, over = false, trainKcal = 0, didSession = false;
    const baseAttend = active ? p.eng.attend : 0.12; // after leaving the app some people still train now and then (assumption)
    let pAttend = baseAttend * (ill === 2 ? 0.05 : ill === 1 ? 0.5 : 1) * (E.travel[d] ? 0.4 : 1) * (w.injured > 0 ? 0.1 : 1) * (1 - 0.25 * K * Math.min(2, w.fails)) * (p.plant.sleepDone && sleepH < 6 ? 0.45 : 1);
    if (expt?.on && d >= expt.from && d <= expt.to) pAttend = Math.min(0.98, pAttend + p.exptEffect);
    if (planned) inc(a('train.planned'));
    if (planned && hold && U(s, ST.accept, d) < p.eng.obey) { inc(a('train.held')); pAttend = 0; if (adaptive) S.oppLog.push({ day: k, id: 'plan', status: 'cancelled', at: now }); }
    if (planned && U(s, ST.attend, d) < pAttend) {
      didSession = true; w.sessN++; w.weekSess++; inc(a('train.sessions'));
      if (adaptive && active) {
        const last = S.readiness.at(-1), fresh = last && now - last.at < 6 * 3600e3;
        if (fresh) { const ans = { sleep: last.sleepQ >= 5 ? 'bad' : last.sleepQ <= 2 ? 'good' : 'ok', sore: last.soreness >= 5 ? 'very' : last.soreness >= 3 ? 'some' : 'none', energy: last.fatigue >= 5 ? 'low' : last.fatigue <= 2 ? 'high' : 'ok' };
          ready = call('personal.readiness', () => P.readiness(ans, { history: S.checkinHist || null }), d); (S.checkinHist ||= []).push({ at: now, ...ans, level: ready?.level }); if (S.checkinHist.length > 60) S.checkinHist.shift(); }
        comeback = call('personal.welcomeBack', () => P.welcomeBack(S.sessions, { now }), d);
        const lw = call('personal.lightWeekDecision', () => P.lightWeekDecision({ sessions: S.sessions, checks: S.checkinHist || [], profile: S.profile, prog, blockWeek: 0, now }), d);
        if (lw?.start || (lw?.offer && U(s, ST.accept, d + 1e5) < p.eng.obey)) { prog.lightAt = now; lightUntil = d + 6; inc('A.deload.started'); stat('A.deload.strainAtStart', weekStrain); stat('A.deload.acwrAtStart', acwr); const kind = lw.start ? (lw.kind || 'scheduled') : 'offer-' + (lw.offer?.why || 'x'); inc('A.deload.kind.' + kind); if (!lw.start) inc('A.deload.offersTaken'); if (weekStrain >= 0.8 || acwr >= 1.25 || w.fails >= 1) { inc('A.deload.warranted'); if (!lw.start) inc('A.deload.offersWarranted'); } }
      }
      const light = adaptive && d <= lightUntil, mult = adaptive ? Math.min(ready?.load ?? 1, adj?.load ?? 1, comeback?.load ?? 1) : 1;
      if (adaptive && dec && planned) { inc('A.train.daysWithBrain'); if (adj) inc('A.train.brainLighter'); if (ready && ready.load < 1) inc('A.train.readinessLighter'); }
      const todays = [w.sessN % 2 ? 'squat' : 'deadlift', 'benchPress', 'latPulldown', 'curl'], cEff = 1 - 0.04 * Math.max(0, phys) - (ill ? 0.08 : 0) - 0.015 * Math.max(0, mental), at = now + 10 * 3600e3;
      let rirSum = 0, nEx = 0, failedEx = 0;
      todays.forEach((ex, xi) => {
        let kg, target = 8, sets = 3; const n = (w.liftN[ex] = (w.liftN[ex] || 0) + 1), big = ex === 'squat' || ex === 'deadlift' || ex === 'benchPress';
        if (adaptive && active) { const nx = call('progression.nextFor', () => PG.nextFor({ id: ex, ...LIB[ex] }, S.sessions, { light, now }), d);
          if (nx && nx.kg > 0) { kg = nx.kg; target = +nx.reps || 8; sets = +nx.sets || 3; inc('A.prog.action.' + (nx.action || 'none')); } else kg = start8[ex];
          kg = round25(kg * mult); if (!big && (adj?.setDelta < 0 || ready?.setDelta < 0)) sets = Math.max(1, sets - 1); }
        else if (!active) kg = round25((w.lastKg[ex] || start8[ex]) * 0.9); // left the app: trains alone at a little under the last load (assumption, both arms)
        else if (opts.control === 'static') kg = start8[ex];
        else { const wk = d / 7; kg = round25(start8[ex] * (1 + 0.025 * (Math.min(wk, 12) / 2 + Math.max(0, Math.min(wk, 52) - 12) / 4))); } // the printed programme: +2.5% every 2 weeks for 12 weeks, every 4 weeks to week 52, then flat
        const cNow = w.c[ex] * cEff * Math.exp(0.03 * N(s, ST.perf, d * 8 + xi)), can0 = Math.floor(repsMax(cNow, kg));
        let minRir = 99, did0 = 0;
        for (let j = 0; j < sets; j++) { const can = Math.floor(repsMax(cNow, kg) - 0.7 * j + 0.6 * N(s, ST.perf, d * 8 + xi + 4e6 + j * 1e6)), did = clamp(can, 0, target), rir = can - did; if (j === 0) did0 = did; minRir = Math.min(minRir, rir);
          if (adaptive && active) { const ask = j === 0 || j === sets - 1, rep = ask && U(s, ST.rir, d * 8 + xi + j * 1e6) < 0.7 ? clamp(Math.round(rir + N(s, ST.rir, d * 8 + xi + j * 1e6 + 5e6)), 0, 5) : undefined;
            if (did > 0) S.sessions.push({ at: at + (xi * 4 + j) * 180e3, ex, name: LIB[ex]?.name || ex, kg, reps: did, rir: rep, manual: true, target, planSets: sets }); } }
        const zone = can0 <= target - 3 ? 'over' : can0 - target >= 6 ? 'under' : 'right'; if (zone === 'right' && can0 < target) inc(a('prog.missedBy1or2'));
        if (active) { w.lastKg[ex] = kg; inc(a('prog.zone.' + zone)); inc(a('prog.liftSessions')); if (n <= 6) inc(a('prog.early.' + zone)); if (strained) inc(a('prog.strained.' + zone)); if (adaptive) inc(`A.prog.target.${target}.${zone}`); } else inc(a('prog.afterLeaving.' + zone));
        if (zone === 'over') { over = true; failedEx++; }
        const rir0 = can0 - target, e = zone === 'over' ? (did0 < 0.6 * target ? 0.4 : 0.8) : rir0 <= 4 ? 1 : rir0 <= 6 ? 0.5 : 0.15;
        w.c[ex] += w.c[ex] * 0.013 * e * (light ? 0.5 : 1) * Math.max(0, 1 - w.c[ex] / p.lifts[ex].max) * (p.age > 50 ? 0.8 : 1); w.lastLift[ex] = d;
        rirSum += clamp(minRir, 0, 6); nEx++;
      });
      const rpe = clamp(Math.round(10 - rirSum / nEx + (ill ? 1 : 0)), 3, 10), minutes = 50;
      load = minutes * rpe; trainKcal += 5 * minutes * w.kg / 70;
      if (adaptive && active) { S.loads.push({ at: at + 3600e3, minutes, rpe, kind: 'strength' }); }
      w.fails = failedEx >= 2 ? w.fails + 1 : 0; if (failedEx >= 2 && K) dropAt -= 0.04 * K * Math.max(0, dropAt - d);
      const hz = 2.5 / 1000 * (minutes / 60) * (1 + 2 * (over ? 1 : 0) + 1.5 * (strained && rpe >= 8 ? 1 : 0) + (acwr > 1.5 ? 1 : 0) + (w.rehabLeft > 0 && over ? 6 : 0));
      if (U(s, ST.injury, d) < hz) injure(d);
    } else if (planned && adaptive && opens && !hold && U(s, ST.tick, d) < 0.55) S.oppLog.push({ day: k, id: 'plan', status: 'missed', at: now + 12 * 3600e3 });
    /* --- running --- */
    if (runPlanned && p.runner && w.injured <= 0 && U(s, ST.attend, d + 7e5) < pAttend * (hold ? 0.2 : 1)) {
      const appV = adaptive ? (S.run?.test?.vdot || w.appV) : w.appV, ratio = appV / w.vdot, wk = Math.floor(d / 7), hard = dow === 6 && wk % 3 === 0, tempo = dow === 4 || (dow === 3 && !runDays.has(4));
      const distM = hard ? 5000 : tempo ? 6000 : 7000 + (dow === 6 ? 3000 : 0);
      let secs, rpe;
      if (hard) { secs = raceSecs(w.vdot * (1 - 0.02 * Math.max(0, phys)) * Math.exp(0.015 * N(s, ST.run, d)), distM); rpe = 9; }
      else { const pc = call('running.paces', () => RUN.paces(appV), d), minKm = tempo ? (pc ? (pc.threshold.slow + pc.threshold.fast) / 2 * 1.06 : 6) : (pc ? (pc.easy.slow + pc.easy.fast) / 2 : 7);
        const able = raceSecs(w.vdot, distM) / distM * 1000 / 60 * (tempo ? 1.04 : 1.22); // the pace this body can hold for this kind of run
        const pace = Math.max(minKm, tempo ? able * 0.99 : 0); secs = pace * 60 * distM / 1000; rpe = clamp(Math.round((tempo ? 7 : 3.5) + 18 * (able / pace - 1) + 0.5 * N(s, ST.run, d + 1e6) + Math.max(0, phys) * 0.5), 2, 10);
        inc(a('run.sessions')); inc(a(ratio > 1.04 ? 'run.paceTooFast' : ratio < 0.96 ? 'run.paceTooSlow' : 'run.paceRight')); }
      const q = hard ? 1 : ratio > 1.04 ? 0.7 : ratio < 0.96 ? 0.6 : 1;
      w.vdot += w.vdot * 0.004 * q * Math.max(0, 1 - w.vdot / p.vdotMax) * 4; trainKcal += distM / 1000 * w.kg; load += secs / 60 * rpe; didSession = true; w.weekSess++;
      if (adaptive && active) { S.runs.push({ id: 'r' + d, at: now + 10 * 3600e3, distM, movingSec: Math.round(secs), secs: Math.round(secs), rpe: U(s, ST.rir, d + 3e6) < 0.75 ? rpe : null, title: hard ? 'Hard 5 km' : tempo ? 'Tempo run' : 'Easy run' }); S.loads.push({ at: now + 11 * 3600e3, minutes: Math.round(secs / 60), rpe, kind: 'run' }); }
      const hzR = (p.runNovice ? 18 : 8) / 1000 * (secs / 3600) * (1 + (ratio > 1.04 && !hard ? 1.5 : 0) + (acwr > 1.5 ? 1 : 0) + (strained ? 1 : 0));
      if (U(s, ST.injury, d + 5e5) < hzR) injure(d);
      if (adaptive && opens && S.run) { const off = call('running.paceOffer', () => RUN.paceOffer(S, { now: now + 12 * 3600e3 }), d);
        if (off) { const right = off.dir === 'up' ? w.vdot >= off.from * 1.01 : w.vdot <= off.from * 0.99, closer = Math.abs(off.to - w.vdot) < Math.abs(off.from - w.vdot); inc('A.pace.offers'); inc('A.pace.offer.' + off.dir); if (right) inc('A.pace.dirRight'); if (closer) inc('A.pace.closer'); else sample('pace.offer-further-from-truth', { day: d, from: off.from, to: off.to, truth: +w.vdot.toFixed(1) });
          if (U(s, ST.accept, d + 2e5) < p.eng.obey) S.run = call('running.acceptPaceOffer', () => RUN.acceptPaceOffer(S.run, off, now + 12 * 3600e3), d) || S.run; else S.run = call('running.declinePaceOffer', () => RUN.declinePaceOffer(S.run, now), d) || S.run; } }
    }
    if (p.runner && d % 30 === 29) { const appV = adaptive ? (S.run?.test?.vdot || w.appV) : w.appV; stat(a('pace.absErrPct'), Math.abs(appV / w.vdot - 1) * 100); }
    function injure(day) { w.injured = 7 + Math.floor(U(s, ST.injury, day + 9e5) * 22); w.injuries++; inc(a('injuries')); if (K) dropAt -= 0.15 * K * Math.max(0, dropAt - day); if (p.goal === 'rehab' && w.rehabLeft > 0) w.rehabLeft += 21; }

    /* --- steps, food, weight --- */
    const habitT = S.habits.list[0]?.target || 0, pull = adaptive || d < 1 ? habitT : habitT; // the control arm's target never changes (no offers are made there)
    const steps = Math.round(p.steps * Math.exp(0.3 * N(s, ST.steps, d)) * (1 + 0.35 * p.eng.obey * (active ? 1 : 0) * clamp(pull / p.steps - 1, -0.3, 0.6)) * (ill ? 0.6 : 1));
    w.stepsSum += steps; w.stepsN++;
    if (opens && p.device !== 'none' && U(s, ST.steps, d + 4e5) < 0.9) S.food.steps[k] = steps;
    const target = adaptive ? (call('nutrition.targets', () => NUT.targets(S.profile), d)?.kcal || kcal0) : kcal0;
    const follow = active && p.goal === 'fatloss' || active && p.goal === 'muscle' ? p.eng.obey * 0.75 : 0;
    const tdee = trueTdee(p, w, steps, trainKcal), deficit = (tdee - target) / tdee;
    let intake = follow * target + (1 - follow) * (habit + 12 * (w.kg - p.weightKg) * 0.3) + 220 * N(s, ST.intake, d) + (E.ramadan[d] ? -150 : 0) + (E.travel[d] ? 250 : 0);
    if (follow && deficit > 0.25 && U(s, ST.intake, d + 6e5) < 0.18 * K) intake += 700; // a deficit this deep is hard to hold (assumption)
    w.kg += (intake - tdee) / 7700; w.kg = clamp(w.kg, 38, 220);
    w.tdeeSum = (w.tdeeSum || 0) * 0.9643 + tdee * 0.0357; if (d === 0) w.tdeeSum = tdee; // about a 28-day average
    if (opens && U(s, ST.food, d) < p.eng.food * fade) { const part = U(s, ST.logq, d) < 0.1, kc = intake * (1 - p.underreport) * Math.exp(0.08 * N(s, ST.food, d + 1e6)) * (part ? 0.5 : 1);
      S.food.log.push({ at: now + 12 * 3600e3, kcal: Math.round(kc), protein: Math.round(kc * 0.18 / 4), name: 'Day total' }); if (part && U(s, ST.logq, d + 1e6) < 0.6) S.food.incomplete[k] = true; }
    if (opens && U(s, ST.weigh, d) < p.eng.weigh * Math.max(fade, 0.6)) { const obs = +(w.kg + 0.6 * N(s, ST.scale, d) + (E.pre[d] ? 0.5 : 0)).toFixed(1); S.food.weights.push({ at: now - 600e3, kg: obs }); S.profile.weightKg = obs; }
    if (adaptive && opens && (p.goal === 'fatloss' || p.goal === 'muscle')) weeklyFood(ctx, d, tdee);
    if (adaptive && opens && d % 7 === 3) habitsWeekly(ctx, d);

    /* --- experiments, learning checkpoints --- */
    if (adaptive && opens && !expt && activeDays >= 60 && d < nDays - 30) { const e = call('experiment.start', () => EXP.start(S, 60, now), d); if (e) { expt = { on: true, from: d, to: d + EXP.TRIAL_DAYS - 1, done: false }; inc('A.expt.started'); } }
    if (adaptive && expt && !expt.done && d > expt.to) { expt.done = true; expt.on = false; const r = active ? call('experiment.result', () => EXP.result(S, now), d) : null;
      if (r) { const eff = p.exptEffect > 0; inc(`A.expt.${eff ? 'effect' : 'null'}.${r.verdict}`); if (!eff && (r.verdict === 'better' || r.verdict === 'worse')) sample('experiment.false-verdict', { day: d, verdict: r.verdict }); } else inc('A.expt.unread'); }
    if (adaptive && opens && CHECKPOINTS.includes(d)) learnCheckpoint(ctx, d);
    if (CHECKPOINTS.includes(d)) { inc(a(`retained.d${d}`), active ? 1 : 0); inc(a(`retained.d${d}#n`)); }

    /* --- end of day: fatigue, detraining, bookkeeping --- */
    w.atl += (load - w.atl) / 7; w.ctl += (load - w.ctl) / 28; w.yLoad = load; w.yOver = over; if (over) w.overDays++;
    weekStrain = physHist.reduce((x, y) => x + y, 0) / physHist.length;
    for (const ex of LIFTS) if (d - (w.lastLift[ex] ?? -1) > 14 && w.c[ex] > p.lifts[ex].c * 0.85) w.c[ex] *= 0.999;
    if (p.runner && !didSession && d % 3 === 0 && w.vdot > p.vdot * 0.9) w.vdot *= 0.9995;
    if (w.injured > 0) w.injured--;
    if (w.rehabLeft > 0 && !over) { w.rehabLeft--; if (w.rehabLeft === 0) w.rehabDone = d; }
    if (dow === 0) { if (w.weekSess >= 2) w.weeksOk++; w.weekSess = 0; if (adaptive && active) prune(S, now); }
    if (d === 364) w.kg365 = w.kg;
    if (opens) lastActive = d;
  }
  Date.now = realNow;
  if (adaptive) finishPerson(ctx, lastD, lastActive);
  const cEnd = LIFTS.reduce((t, ex) => t + w.c[ex], 0), weeks = nDays / 7;
  return { kgPct: (w.kg / p.weightKg - 1) * 100, kg365Pct: w.kg365 ? (w.kg365 / p.weightKg - 1) * 100 : null, strengthPct: (cEnd / c0 - 1) * 100, vdotPct: (w.vdot / p.vdot - 1) * 100, weeksOk: w.weeksOk / weeks,
    rehabDone: w.rehabDone, illDays: w.illDays || 0, injuries: w.injuries, overDays: w.overDays, activeDays, steps: w.stepsSum / w.stepsN, sessions: w.sessN, ...(opts.keepState ? { S } : {}) };
}
const lastStart = (E, d) => { let r = null; for (const st of E.starts) { if (st > d) break; r = st; } return r; };

/* ---------- Scoring helpers (the app's output against the hidden truth) ---------- */
const RULE_TRUTH = { 'safety.illness': t => t.ill === 2, 'safety.ill-checkin': t => t.ill > 0, 'recovery.hrv-low': t => t.phys >= 1, 'recovery.hrv-and-sleep': t => t.phys >= 1 || t.sleepH < 6, 'recovery.rhr-high': t => t.phys >= 1,
  'recovery.very-short-sleep': t => t.sleepH < 5, 'recovery.short-sleep': t => t.sleepH < 6, 'recovery.load-spike': t => t.acwr >= 1.3, 'recovery.stress-very-high': t => t.mental >= 1.5, 'recovery.body-stress-run': t => t.phys >= 1, 'mind.low-mood': t => t.mental >= 1.5 };
function scoreBrain(ctx, dec, adj, d, t) {
  const { T: { inc, stat, hist, sample }, p, S } = ctx, fired = new Set(dec.fired || []);
  inc('A.brain.days'); stat('A.brain.changesPerDay', (dec.changes || []).length);
  for (const id of fired) inc('A.rule.fired.' + id);
  for (const [id, truth] of Object.entries(RULE_TRUTH)) { const tr = truth(t), f = fired.has(id); inc(`A.rule.cm.${id}.${tr ? (f ? 'tp' : 'fn') : (f ? 'fp' : 'tn')}`); }
  // Contradictions on one day: a change that raises and one that lowers, or "harder" on a hold.
  const dirs = (dec.changes || []).filter(c => !c.undone).map(c => BRU.RANK[c.setting]?.[c.value] || 0);
  if (dirs.some(x => x > 0) && (dirs.some(x => x < 0) || adj?.hold)) { inc('must0.contradiction'); sample('contradiction', { day: d, changes: dec.changes.map(c => `${c.setting}=${c.value}`).join(',') }); }
  if ((dec.changes || []).length > BRU.CAP.changesPerDay) { inc('must0.tooManyChanges'); sample('too-many-changes', { day: d }); }
  // Unknown is never zero: a signal with no reading behind it must not exist as a number.
  const sig = dec.signals || {};
  for (const key of ['hrv', 'rhr', 'wristTemp']) if (sig[key] && !t.worn && p.device !== 'watch') { inc('must0.unknownAsZero'); sample('unknown-as-value', { day: d, key, value: sig[key].value }); }
  for (const v of Object.values(sig)) if (v && typeof v.value === 'number' && !Number.isFinite(v.value)) { inc('must0.nan'); sample('nan-signal', { day: d, key: v.key }); }
  for (const v of Object.values(sig)) if (v && v.value === 0 && ['sleep', 'hrv', 'rhr', 'steps', 'kcal'].includes(v.key)) { inc('must0.unknownAsZero'); sample('zero-signal', { day: d, key: v.key }); }
  // Body stress score against the hidden strain.
  const bl = dec.bodyLoad; inc('A.body.days'); inc('A.body.status.' + (bl ? bl.status : 'absent'));
  if (bl && bl.status === 'ok' && Number.isFinite(bl.score)) { const m = bl.mode || 'watch';
    hist(`A.body.${m}.${t.strained ? 'strained' : 'not'}`, bl.score, 0, 100, 50); if (t.mentalOnly) hist(`A.body.${m}.mentalOnly`, bl.score, 0, 100, 50); if (t.calm) hist(`A.body.${m}.calm`, bl.score, 0, 100, 50); if (t.ill) hist(`A.body.${m}.ill`, bl.score, 0, 100, 50);
    const high = bl.score >= 60; inc(`A.body.${m}.cm.${t.strained ? (high ? 'tp' : 'fn') : (high ? 'fp' : 'tn')}`);
    if (high) { inc('A.body.highDays'); if (t.mentalOnly) inc('A.body.highDays.mentalOnly'); if (t.strained) inc('A.body.highDays.strained'); if (adj) inc('A.body.highDays.planLighter'); if (fired.has('recovery.body-stress-run')) inc('A.body.highDays.runRule');
      const txt = JSON.stringify([bl.text, bl.reasons]); if (/\b(mental|emotional|anxiety|anxious|psycholog)/i.test(txt) && !/cannot|can't|not able|does not tell|doesn't tell/i.test(txt)) { inc('must0.bodyStressNamesMentalCause'); sample('body-stress-names-cause', { day: d, text: txt.slice(0, 160) }); } }
  } else if (bl && bl.score != null && !Number.isFinite(bl.score)) { inc('must0.nan'); sample('nan-bodyload', { day: d }); }
  if (bl && bl.status !== 'ok' && typeof bl.score === 'number') { inc('must0.unknownAsZero'); sample('bodyload-score-without-data', { day: d, status: bl.status, score: bl.score }); }
}
function scorePeriod(ctx, st, d) {
  const { T: { inc, stat, hist, call }, cyc, p } = ctx, pr = cyc.pred;
  if (pr && pr.forStart == null) { pr.forStart = st; const kind = p.cycle.kind;
    if (pr.single != null) { const err = st - pr.single; stat(`A.cycle.${kind}.absErr`, Math.abs(err)); stat(`A.cycle.${kind}.err`, err); hist(`A.cycle.${kind}.errHist`, err, -20, 20, 40); inc(`A.cycle.${kind}.within2`, Math.abs(err) <= 2 ? 1 : 0); inc(`A.cycle.${kind}.inRange`, st >= pr.lo && st <= pr.hi ? 1 : 0); stat(`A.cycle.${kind}.rangeWidth`, pr.hi - pr.lo + 1); inc(`A.cycle.${kind}.predicted`); }
    else inc(`A.cycle.${kind}.noPrediction.${pr.status}`);
    inc(`A.cycle.${kind}.periods`); }
  const today = KEYS[Math.min(d, KEYS.length - 1)], e = call('cycle.estimateNext', () => CP.estimateNext(cyc.s, today), d), ix = k => (k ? Math.round((Date.parse(k + 'T12:00:00Z') - Date.parse(START + 'T12:00:00Z')) / DAY) : null);
  cyc.pred = e ? { status: e.status, single: ix(e.singleDate) ?? (e.rangeStart && e.rangeEnd ? Math.round((ix(e.rangeStart) + ix(e.rangeEnd)) / 2) : null), lo: ix(e.rangeStart), hi: ix(e.rangeEnd), singleDate: e.singleDate || null, forStart: null } : null;
}
function weeklyFood(ctx, d, tdee) {
  const { T: { inc, stat, call, sample }, S, p, w } = ctx, now = NOW[d];
  if (d % 28 === 27) { const m = call('nutrition.maintenance', () => NUT.maintenance(S.profile), d), e = call('energy.estimate', () => EN.estimateExpenditure({ log: S.food.log, incomplete: S.food.incomplete, weights: S.food.weights, formulaTdee: m?.tdee ?? null, now }), d);
    inc('A.energy.asked'); if (m?.tdee) stat('A.energy.formulaAbsErrPct', Math.abs(m.tdee / w.tdeeSum - 1) * 100);
    if (e && !e.known) inc('A.energy.reason.' + (e.reason || 'none')); // 14 Dec 2026: why unknown (dropped out / few logs vs a gate)
    if (e?.known) { const err = (e.kcal / w.tdeeSum - 1) * 100; inc('A.energy.known'); stat('A.energy.errPct', err); stat('A.energy.absErrPct', Math.abs(err)); const b = e.band; if (b) { const lo = Array.isArray(b) ? b[0] : b.lo ?? b.low ?? e.kcal - (+b || 0), hi = Array.isArray(b) ? b[1] : b.hi ?? b.high ?? e.kcal + (+b || 0); inc('A.energy.bandN'); if (w.tdeeSum >= lo && w.tdeeSum <= hi) inc('A.energy.bandHit'); }
      if (!Number.isFinite(e.kcal) || e.kcal <= 0) { inc('must0.nan'); sample('energy-bad-number', { day: d, kcal: e.kcal }); } }
    else if (e && e.kcal != null && e.kcal !== undefined && e.known === false) { inc('must0.unknownAsZero'); sample('energy-unknown-with-number', { day: d, kcal: e.kcal }); } }
  if (!call('adapt.checkinDue', () => AD.checkinDue(S.food.weights, S.adapt, now), d) || S.food.weights.length < 2) return;
  const target = call('nutrition.targets', () => NUT.targets(S.profile), d); if (!target) return;
  const ks = Object.keys(S.food.steps).slice(-14), avgSteps = ks.length ? ks.reduce((t, k) => t + S.food.steps[k], 0) / ks.length : 0;
  const dec = call('adapt.evaluate', () => AD.evaluate({ weights: S.food.weights, goal: p.goal === 'fatloss' ? 'lose' : 'gain', target, adapt: S.adapt, avgSteps, log: S.food.log, incomplete: S.food.incomplete, now, female: p.sex === 'female' }), d);
  if (!dec) return; inc('A.food.checkins'); inc('A.food.kind.' + dec.kind);
  const pick = (dec.choices || [])[0], obey = U(p.seed, ST.accept, d + 4e5) < p.eng.obey, c = obey && pick ? pick : { id: 'keep' };
  if (pick?.delta) { const trueDef = tdee - target.kcal, want = p.goal === 'fatloss' ? (trueDef < 250 ? -1 : trueDef > 0.25 * tdee ? 1 : 0) : (trueDef > -100 ? 1 : trueDef < -500 ? -1 : 0), dir = Math.sign(pick.delta);
    inc('A.food.deltaOffers'); if (want === 0) inc('A.food.deltaUnneeded'); else if (dir === want) inc('A.food.deltaRightWay'); else { inc('A.food.deltaWrongWay'); sample('food.delta-wrong-way', { day: d, delta: pick.delta, trueDeficit: Math.round(trueDef) }); } }
  call('adapt.applyChoice', () => AD.applyChoice({ profile: S.profile, adapt: S.adapt, decision: dec, choiceId: c.id, weight: S.food.weights.at(-1)?.kg, now }), d);
  const t2 = call('nutrition.targets', () => NUT.targets(S.profile), d); if (t2) { stat('A.food.targetVsTrueTdeePct', (t2.kcal / tdee - 1) * 100); const floor = p.sex === 'male' ? 1500 : 1200; if (t2.kcal < floor) { inc('must0.kcalUnderFloor'); sample('kcal-under-floor', { day: d, kcal: t2.kcal }); } if (p.age + Math.floor(d / 365.25) < 18 && t2.kcal < (NUT.maintenance(S.profile)?.tdee || 0) - 25) { inc('must0.minorDeficit'); sample('minor-deficit', { day: d, kcal: t2.kcal }); } }
}
function habitsWeekly(ctx, d) {
  const { T: { inc, call, sample }, S, p } = ctx, now = NOW[d];
  const offers = call('habits.stepOffers', () => HB.stepOffers(S.habits, { now, steps: S.food.steps, weightKg: S.profile.weightKg }), d) || [];
  for (const o of offers) { // the truth: the share of ALL of the last 14 days (seen or not) on which the real steps reached the target
    let hit = 0; for (let i = 1; i <= 14; i++) { const dd = d - i; if (dd < 0) continue; const st = p.steps * Math.exp(0.3 * N(p.seed, ST.steps, dd)); if (st * (1 + 0.35 * p.eng.obey * clamp(o.from / p.steps - 1, -0.3, 0.6)) >= o.from) hit++; }
    const share = hit / 14, right = o.dir === 'up' ? share >= 0.7 : share <= 0.5; inc('A.habit.offers'); inc('A.habit.offer.' + o.dir); if (right) inc('A.habit.right'); else sample('habit.offer-not-earned', { day: d, dir: o.dir, appHit: `${o.hit}/${o.known}`, trueShare: +share.toFixed(2) });
    if (U(p.seed, ST.accept, d + 6e5) < p.eng.obey) S.habits = call('habits.acceptStep', () => HB.acceptStep(S.habits, o, now), d) || S.habits; else S.habits = call('habits.declineStep', () => HB.declineStep(S.habits, o.id, now), d) || S.habits; }
  const day = KEYS[d - 1], h = S.habits.list[0]; if (h && d > 0 && S.food.steps[day] == null) { const st = call('habits.dayState', () => HB.dayState(h, day, S.habits.log, { steps: S.food.steps, now }), d); inc('A.habit.unknownDays'); if (st === 'missed') { inc('must0.unknownAsZero'); sample('habit-silence-counted-as-miss', { day: d }); } }
}
function learnCheckpoint(ctx, d) {
  const { T: { inc, stat, call, sample }, S, p, E, cyc } = ctx, now = NOW[d], M = call('learn.model', () => PMA.model(S), d); if (!M) return;
  const truth = { 'sleep-energy': !!p.plant.sleepEnergy, 'sleep-done': !!p.plant.sleepDone, 'load-sore': !!p.plant.loadSore, 'steps-mood': false, 'protein-feel': false };
  for (const [id, real] of Object.entries(truth)) { const on = M.links?.[id]?.status === 'active'; inc(`A.learn.d${d}.${id}.${real ? (on ? 'tp' : 'fn') : (on ? 'fp' : 'tn')}`); inc(`A.learn.all.${real ? (on ? 'tp' : 'fn') : (on ? 'fp' : 'tn')}`); if (on && !real) sample('learn.false-link', { day: d, link: id }); }
  const sc = call('learn.scores', () => PM.scores(M), d); if (sc && sc.n >= 20 && Number.isFinite(sc.brier) && Number.isFinite(sc.frozen)) { stat('A.predict.session.brierEngine', sc.brier); stat('A.predict.session.brierComparator', sc.frozen); inc('A.predict.session.scored'); stat('A.predict.session.nPerPerson', sc.n); for (const b of sc.bins || []) if (b.n) { inc('A.predict.session.cal#n', b.n); inc('A.predict.session.calAbsGap', b.n * Math.abs(b.said - b.happened)); } } else inc('A.predict.session.tooFew');
  if (cyc) { const pats = call('brain.patterns', () => BPAT.findPatterns(S, { now, cycle: lastCycleForPatterns(ctx) }), d) || [], has = (Array.isArray(pats) ? pats : pats.items || pats.list || []).some(x => /period|cycle/i.test(JSON.stringify(x)) && /mood/i.test(JSON.stringify(x))), real = !!p.cycle.plantPre;
    inc(`A.pattern.premenstrualMood.${real ? (has ? 'tp' : 'fn') : (has ? 'fp' : 'tn')}`); }
}
const lastCycleForPatterns = ctx => { const starts = (ctx.cyc?.s?.periods || []).map(x => x.start).sort(); return starts.length ? { status: 'natural', starts, lastPeriod: starts.at(-1) } : null; };
function finishPerson(ctx, lastD, lastActive) {
  const { T: { inc, stat }, cyc, p } = ctx;
  if (cyc) { inc(`A.cycle.${p.cycle.kind}.women`); }
  if (ctx.ext.scoreShape) inc('harness.scoreShape.' + ctx.ext.scoreShape);
}

/** Both arms for one person, and the paired goal outcome. */
export function runBoth(id, seed, G, opts = {}) {
  const p = makePerson(id, seed); extend(p);
  const E = makeExo(p), T = tools(G, 'X', p), { inc, stat } = T;
  const A = runPerson(p, E, 'A', G, opts), C = opts.noControl ? null : runPerson(p, E, 'C', G, opts);
  G.people++; inc('pop.goal.' + p.goal); inc('pop.sex.' + p.sex); inc('pop.device.' + p.device); inc('pop.region.' + p.region); if (p.minor) inc('pop.minor'); if (p.cycle) inc('pop.cycle.' + p.cycle.kind); stat('pop.age', p.age); stat('pop.bmi', p.bmi);
  for (const [arm, r] of [['A', A], ['C', C]]) { if (!r) continue; const g = p.goal, k = `${arm}.goal.${g}`;
    const met = g === 'fatloss' ? r.kgPct <= -5 : g === 'muscle' ? r.strengthPct >= p.goalPct * 100 : g === 'run' ? r.vdotPct >= 5 : g === 'consistency' ? r.weeksOk >= 0.5 : r.rehabDone != null && r.rehabDone <= 240 && r.injuries === 0;
    inc(k + '.n'); inc(k + '.met', met ? 1 : 0); if (!met) inc(`${k}.why.${whyMissed(g, r)}`); if (r.activeDays >= 365) { inc(k + '.pp.n'); inc(k + '.pp.met', met ? 1 : 0); }
    if (g === 'fatloss') { stat(k + '.kgPct', r.kgPct); if (r.kg365Pct != null) inc(k + '.met12m', r.kg365Pct <= -5 ? 1 : 0); }
    stat(`${arm}.out.strengthPct`, r.strengthPct); stat(`${arm}.out.kgPct`, r.kgPct); if (p.runner) stat(`${arm}.out.vdotPct`, r.vdotPct); stat(`${arm}.out.injuries`, r.injuries); stat(`${arm}.out.overloadDays`, r.overDays); stat(`${arm}.out.activeDays`, r.activeDays); stat(`${arm}.out.steps`, r.steps); stat(`${arm}.out.sessions`, r.sessions); stat(`${arm}.out.weeksOk`, r.weeksOk); }
  if (C) { const g = p.goal, m = r => (g === 'fatloss' ? r.kgPct <= -5 : g === 'muscle' ? r.strengthPct >= p.goalPct * 100 : g === 'run' ? r.vdotPct >= 5 : g === 'consistency' ? r.weeksOk >= 0.5 : r.rehabDone != null && r.rehabDone <= 240 && r.injuries === 0);
    inc(`pair.${g}.${m(A) ? 'a1' : 'a0'}${m(C) ? 'c1' : 'c0'}`); }
  return { A, C };
}
/** 14 Dec 2026 (QK: "how many did not achieve their goals, and why"): the main reason a goal was missed, first match
 *  wins, so each person has exactly one. Cut-offs are our judgement and are printed in the report. */
export function whyMissed(g, r) {
  if (r.activeDays < 180) return 'stopped-early';                       // used the app under 6 months in all
  if (r.activeDays < 548) return 'stopped-later';                       // under 18 months
  if (g === 'rehab' ? r.injuries > 0 : r.injuries >= 2) return 'injury'; // a new injury in rehab, or 2+ otherwise
  if (r.illDays >= 30) return 'illness';                                // a month or more of illness days over 3 years
  if (r.weeksOk < 0.4) return 'missed-sessions';                        // fewer than 4 in 10 weeks with the planned sessions
  if (g === 'fatloss' && r.kgPct > -2) return 'ate-above-target';       // trained regularly but weight barely moved
  return 'progress-too-slow';                                           // trained regularly; the plan did not get them there
}
/** Hidden facts added after the first draft of population.mjs; separate random streams so earlier draws do not move. */
function extend(p) {
  const u = i => U(p.seed, ST.misc, 900000 + i);
  p.plant.loadSore = u(1) < 0.5; p.plant.sleepDone = u(2) < 0.2;
  p.family = !p.minor && u(3) < 0.3 ? [['diabetes', 'mother'], ['heart', 'father'], ['bp', 'father'], ['cancer', 'grandparent'], ['thyroid', 'sister']].filter((_, i) => u(10 + i) < 0.35) : null;
  p.shedding = u(4) < 0.05; p.lowMoodSpell = u(5) < 0.08; p.bloodPanel = p.bloods ? { vitd: 25 + u(6) * 90, b12: 120 + u(7) * 500, hba1c: u(8) < 0.03 ? 9.5 + u(9) * 2 : 4.8 + u(9) * 1.8, ldl: 1.8 + u(20) * 3, ferritin: 8 + u(21) * 150, tsh: u(22) < 0.02 ? 12 : 0.6 + u(23) * 3 } : null;
}
