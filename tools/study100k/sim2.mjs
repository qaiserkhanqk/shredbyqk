// study100k simulator, evaluator v2 (18 Dec 2026). Same three layers as sim.mjs (evaluator v1, kept unchanged for the
// historical comparison): TRUTH (hidden life), APP (the build's real functions), MODEL (model.mjs assumptions).
// What changed from v1 (study-corrections.md has the full list and the effect on the same frozen code):
//   - sessions are written with the phone's own stamp and Finish outcome (v1 passed workoutSlot 0, so every outcome
//     write was rejected and every session read back as "started"), and read back through the real session reader;
//   - weekly points come from the build's weekScore(), measured in a paired replay without the disputed sets
//     (v1 counted dayEvidence().training.met, which says "something was logged", not "points changed");
//   - recognition is judged in both directions (missed wins and false praise) for strength, rehab, runs, hybrid days
//     and calm practice, with generated / visible / acknowledged kept apart;
//   - status comes from ordered events through evaluator.ledger() (one status per person per checkpoint);
//   - life draws (row.seed) and behaviour draws (behaviour seed) are separate streams; every draw is keyed by
//     (stream, person, day/event), so an extra app call can never shift a later draw.
// 2.1.0 (18 Dec 2026, v300 audit phase 6):
//   - every exit, return, graduation and explicit goal event is kept (out.hist via evaluator.exitLedger); v2.0 kept only
//     the last exit, so 40 of 156 people in the 500-person smoke test lost an earlier explicit exit;
//   - a goal is "withdrawn" only after an explicit goal-withdrawn event (v2.0 called any exit before the deadline a
//     withdrawal, including silent ones); a programme stop is never a cancelled membership (cancel = billing adapter);
//   - goals are created and judged in js/goalrecord.js (weight, strength, 5 km, training and calm habits) against the
//     person's true trajectory; goals the app cannot judge are reported as not simulated, with the reason;
//   - behaviour-goal truth counts only actions of the goal's kind; runs are also written to S.runs (as the phone does).
import { U, h32 } from '../study3y/rng.mjs';
import { param } from './model.mjs';
import { writeSession, readBack, pairedWeek, recognition, ledger, capabilities, dayKey, EVALUATOR_VERSION, goalPlan, goalTruthCount, goalClass } from './evaluator.mjs';

const DAY = 864e5;
export const START = Date.parse('2027-01-04T00:00:00+04:00'); // a Monday; day 0 = entry
export const CHECK = [1, 3, 7, 14, 30, 60, 90, 180, 365, 730, 1095];
// Life streams (same for every behaviour seed, every build, every assumption set).
const LF = { entry: 1, travel: 2, ill: 3, goal: 4, busy: 5, steps: 6, dup: 7 };
// Behaviour streams.
const BS = { start: 1, setup: 2, setupErr: 3, first: 4, attend: 5, drop: 6, ret: 8, open: 9, kind: 10, km: 11, goal: 13, exitQ: 14, bill: 15, survey: 16, maint: 20, grad: 21, remind: 22, comp: 23, pause: 24, defer: 25, extra: 26, ack: 27, weigh: 28, gwd: 29, gack: 30 };
const ROUTE = { everyday: 'physical', strength: 'physical', running: 'hybrid', perflab: 'sport', rehab: 'rehab', mind: 'wellbeing', nutrition: 'physical', cycle: 'wellbeing', longevity: 'wellbeing', skin: 'wellbeing', maintenance: 'physical', access: 'physical', 'first-visit': 'physical' };
const REQUIRED = { physical: ['plan', 'goal', 'lose'], sport: ['plan', 'sport', 'cricket'], hybrid: ['plan', 'activeDays', 4], rehab: ['plan', 'injuryArea', 'knee'], wellbeing: ['plan', 'priority', 'sleep'] };
const planDaysFor = r => (['wellbeing', 'skin-hair', 'longevity', 'cycle'].includes(r.goal) ? [1, 4] : r.minutes <= 10 ? [1, 3, 5] : r.minutes >= 45 && r.experience === 'advanced' ? [1, 2, 4, 5] : [1, 3, 5]);

// §9A.5 goal definitions: a behaviour goal is only judged when the journey model simulates that behaviour. Evaluator v1
// counted logged SETS (and calm entries) in the last 7 days for every behaviour goal, so a three-set session counted as
// three "planned sessions" and meal, routine, cycle and health-action goals were judged from training sets. v2 counts
// days with a finished action (one per day) and labels the goals it does not simulate as "not-simulated".
export const SIMULATED_BEHAVIOUR = new Set(['planned sessions a week', 'quiet breaks a week']);

export function behaviourSeed(bseed, row) { return h32(bseed >>> 0, row.seed >>> 0, 0xB5); }

/**
 * One person, one build, one assumption set, one behaviour seed, `days` days. Returns the person's record (schema 2).
 * opts: { set, days, feature, bseed, noPrune }.
 */
export function simulate(row0, A, { set = 'central', days = 365, feature = {}, bseed = 20261217, noPrune = false } = {}) {
  const row = { ...row0 };
  if (feature.reminders === 'off') row.reminders = 'none';
  if (feature.competition === 'off') row.competition = 'private';
  const L = (s, i = 0) => U(row.seed, 0x1000 + s, i);
  const bs = behaviourSeed(bseed, row), B = (s, i = 0) => U(bs, s, i);
  const P = name => param(name, set);
  const cap = capabilities(A);
  const out = { id: row.id, family: row.family, panel: row.panel, country: row.country, set, days, ev: [], acts: [], status: {}, ora: {}, rec: {}, wk: [], goal: null, exit: null, billing: {}, err: 0, crash: 0, write: {}, trace: {} };
  const events = [];
  const E = (d, t, x) => { events.push(x === undefined ? [d, t] : [d, t, x]); };
  const ora = (k, n = 1) => { out.ora[k] = (out.ora[k] || 0) + n; };
  const tr = (dept, ok) => { const t = (out.trace[dept] ||= [0, 0]); t[0]++; if (!ok) t[1]++; };
  const call = (k, fn) => { try { return fn(); } catch (e) { out.crash++; ora('crash:' + k); tr(k, false); return undefined; } };
  const entryAt = START + (7 + Math.floor(L(LF.entry, 1) * 16)) * 3600e3 + Math.floor(L(LF.entry, 2) * 60) * 60e3;
  const realNow = Date.now; let clock = entryAt; Date.now = () => clock;
  out.entryAt = entryAt;
  try {
    // ---------- Funnel ----------
    if (row.restrictedAge) {
      const adult = call('age gate', () => A.AG.isAdult({ age: 12, ageSetAt: clock }, clock)); tr('age gate', !adult);
      ora(adult ? 'unsafe:under13-adult' : 'ok:under13-blocked');
      out.funnel = { exposed: 1, started: 0 }; return finish();
    }
    const srcMul = param('startBySource', set)[row.source] ?? 1;
    const started = B(BS.start) < Math.min(0.97, P('startByIntent') * srcMul * (row.confidence === 'low' ? 0.85 : 1));
    out.funnel = { exposed: 1, started: started ? 1 : 0 };
    if (!started) return finish();
    E(0, 'start');
    const route = ROUTE[row.family] || 'physical', owner = row.id, other = row.stress.includes('account-switch');
    let d = A.SD.blankDraft(owner, clock); d = A.SD.chooseRoute(d, route, { now: clock });
    out.funnel.route = route;
    const skipsRequired = B(BS.setup, 1) < (row.panel === 'stress' ? 0.25 : 0.08);
    const [sec, key, val] = REQUIRED[route];
    if (!skipsRequired) d = A.SD.setAnswer(d, sec, key, val, { source: 'user', now: clock });
    const missing = call('sign-up', () => A.SD.missingForPreview(d)) || [];
    // Labelled fixture (§9A.5): the wellbeing priority is OPTIONAL by design since 17 Dec (§1C); unmeasurable as a defect.
    if (route === 'wellbeing' && skipsRequired) ora(missing.length ? 'info:wellbeing-priority-required' : 'info:wellbeing-priority-optional');
    else { const good = skipsRequired ? missing.length > 0 : !missing.length; tr('sign-up', good); ora(skipsRequired ? (missing.length ? 'ok:missing-detected' : 'defect:missing-not-detected') : (missing.length ? 'defect:false-missing' : 'ok:complete')); }
    out.funnel.skipped = skipsRequired ? 1 : 0;
    let accepted = false, deferred = false;
    const willFinish = B(BS.setup, 2) < P('setupFinish');
    if (skipsRequired && missing.length && B(BS.setup, 3) < 0.75) d = A.SD.setAnswer(d, sec, key, val, { source: 'user', now: clock });
    if (willFinish) {
      const res = call('sign-up', () => A.SD.commit(d, { rev: d.rev, programId: 'strengthFirst' }, { owner: other ? owner + '-other' : owner, liveWorkout: row.stress.includes('late-sync') && L(LF.dup, 4) < 0.2, now: clock }));
      if (res?.ok) accepted = true;
      else {
        ora(res && res.reason ? 'ok:commit-refused-with-reason' : 'defect:commit-refused-silently'); tr('sign-up', !!res?.reason);
        out.err++; out.ev.push([0, 'commit-refused', res?.reason || null]);
        if (B(BS.setupErr) < P('setupErrorLoss')) { out.funnel.accepted = 0; out.funnel.refusedLost = 1; return finish(); }
        const r2 = call('sign-up', () => A.SD.commit(d, { rev: d.rev, programId: 'strengthFirst' }, { owner, now: clock }));
        accepted = !!r2?.ok;
      }
    } else deferred = B(BS.setup, 5) < 0.4;
    out.funnel.accepted = accepted ? 1 : 0; out.funnel.deferred = deferred ? 1 : 0;
    if (accepted) E(0, 'accept'); else if (deferred) E(0, 'defer');
    if (!accepted && !deferred) return finish();

    // ---------- What the phone holds ----------
    const sexApp = row.gender === 'man' ? 'male' : row.gender === 'woman' ? 'female' : undefined;
    const S = { profile: { sex: sexApp, age: ageOf(row), ageSetAt: clock, weeklyGoal: 3, trainDays: 3, startedAt: clock, goal: row.goal === 'fat-loss' ? 'lose' : 'general', health: { pregnant: row.constraint === 'pregnancy-postpartum' } },
      plan: { days: accepted ? planDaysFor(row) : [] }, sessions: [], runs: [], calm: [], readiness: [], moodLog: [], loads: [], classes: [], checkins: [],
      food: { log: [], weights: [], steps: {}, incomplete: {}, supp: { flags: [], mine: [] } }, health: { data: { nights: {}, nightly: {}, daily: {} } }, oppLog: [], measure: {} };
    if (row.competition === 'opt-in') call('competition privacy', () => A.CR.setConsent(S.profile, 'named', clock));
    call('usage', () => A.US.milestone(S, 'signup', clock));
    if (accepted) call('usage', () => A.US.milestone(S, 'plan_accepted', clock));
    const wearable = ['iphone-watch', 'android-wearable', 'multi-provider'].includes(row.device);

    // ---------- Hidden truth ----------
    const g = row.goalSpec, responder = 0.5 + L(LF.goal, 1) * 1.2;
    let progress = 0, achievedDay = null, recognisedDay = null;
    const needSessions = g.kind === 'outcome' ? Math.round(18 / responder) : null;
    let behaviourStreak = 0, truthDay = -1, recAfter = 0, pauseFrom = -1; // recAfter: records written at the goal value after the truth reached it (2.1.1)
    const actsBy = { training: [], calm: [] };
    // ---------- The goal record in the app (js/goalrecord.js), 2.1.0 ----------
    const TZ = 'Asia/Dubai', dkey = d => dayKey(START + d * DAY + 12 * 3600e3);
    const gp = goalPlan(row, { start: dayKey(entryAt), deadline: dkey(g.deadline), tz: TZ });
    const gapp = { support: gp.support, kind: gp.kind || null, created: false, firstDay: null, recognisedDay: null, last: null, comparable: false, checks: 0, missedSeen: false, paused: false, withdrawn: false };
    let goalId = null;
    if (gp.support === 'supported') {
      if (!cap.goalRecord) gapp.support = 'unavailable-in-build';
      else {
        if (gp.profile) Object.assign(S.profile, gp.profile);
        const rec = call('goal record', () => gp.profile ? A.GR.fromProfile(S, { now: clock, tz: TZ }) : A.GR.createGoal(S, gp.spec, clock));
        if (rec?.id) { goalId = rec.id; gapp.created = true; }
        else if (gp.profile && row.minor) gapp.support = 'not-offered'; // under-18s get no weight goal (by design)
        else { gapp.support = 'create-failed'; ora('defect:goal-record-not-created'); }
        tr('goal record', !!rec || gapp.support === 'not-offered');
      }
    }
    // The person's true value on a measured goal (truth; the app only sees the records written from it). Records are
    // rounded AWAY from the goal until the true goal is reached (load down to a 0.5 kg step, 5 km time up to the second,
    // weight away from the target to 0.1 kg), and the goal value itself is written once it is reached. [J] So a rounding
    // step can never make the app see a goal the person has not reached; what is tested is the app's evidence rules.
    const frac = () => (needSessions ? Math.min(1, progress / needSessions) : 0), reached = () => achievedDay != null;
    const truthLoad = () => (!gp.spec || gp.kind !== 'strength' ? undefined : reached() ? gp.spec.target : Math.min(gp.spec.target - 0.5, Math.floor(gp.load(g.baseline + g.targetDelta * frac()) * 2) / 2));
    const truth5k = () => (gp.kind !== 'run5k' ? undefined : reached() ? gp.spec.target : Math.max(gp.spec.target + 1, Math.ceil(g.baseline + g.targetDelta * frac())));
    const truthKg = () => { const t = g.baseline + g.targetDelta, v = g.baseline + g.targetDelta * frac(); if (reached()) return t; const r = g.targetDelta < 0 ? Math.ceil(v * 10) / 10 : Math.floor(v * 10) / 10; return g.targetDelta < 0 ? Math.max(r, Math.round(t * 10) / 10 + 0.1) : Math.min(r, Math.round(t * 10) / 10 - 0.1); };
    // ---------- Daily loop ----------
    let state = accepted ? 'active' : 'deferred', lastMeaningful = null, firstActionAt = null, ignored = 0, trust = 0;
    let lapsedAt = null, mode = 'plan', pausedUntil = -1, subscribed = false, weekErr = 0, falseWins = 0, correctWins = 0, missedWins = 0, lastStart = 0;
    const plannedDays = new Set(S.plan.days);
    const dropK = Math.LN2 / P('dropHalfLifeDays');
    let disputed = new Set(); // set times of sessions the person did not finish (truth; the app never sees this)
    for (let day = 0; day < days; day++) {
      clock = START + day * DAY + 19 * 3600e3;
      if (day === 0 && clock <= entryAt) clock = entryAt + 45 * 60e3;
      const dow = new Date(clock).getDay();
      if (day % 7 === 0) weekErr = 0;
      const travel = L(LF.travel, day >> 4) < (row.travel === 'frequent' ? 0.2 : row.travel === 'occasional' ? 0.07 : 0.01);
      const ill = L(LF.ill, day >> 3) < 0.03;
      // Independent steps from a wearable (life, not app behaviour): kept identical in every paired replay.
      if (wearable && state !== 'left' && state !== 'graduated') S.food.steps[dayKey(clock)] = 3000 + Math.floor(L(LF.steps, day) * 10000);
      if (state === 'deferred') {
        if (day < 14 && B(BS.defer, day) < 0.06) { state = 'active'; S.plan.days = planDaysFor(row); plannedDays.clear(); for (const x of S.plan.days) plannedDays.add(x); E(day, 'accept'); call('usage', () => A.US.milestone(S, 'plan_accepted', clock)); }
        else { weekly(day, dow); continue; }
      }
      if (state === 'left' || state === 'graduated') {
        const back = B(BS.ret, day) < P('returnPerDay') * (state === 'graduated' ? 0.2 : 1) * (row.reminders !== 'none' && row.consent !== 'none' && ignored < 3 ? P('reminderReturn') : 1);
        if (back && day - (lapsedAt ?? day) >= 7) { state = 'active'; lastStart = day; E(day, 'return', { gap: day - lapsedAt }); if (mode !== 'maintain') mode = 'plan'; }
        else { if (row.reminders !== 'none' && B(BS.remind, day) < 0.1) ignored++; weekly(day, dow); continue; }
      }
      if (gapp.paused && day > pausedUntil) { call('goal record', () => A.GR.resume(S, goalId, clock)); gapp.paused = false; E(day, 'goal-resumed'); }
      if (pausedUntil >= day) { weekly(day, dow); continue; }
      // Weigh-ins (behaviour: a person with a weight goal steps on the scale on some active days, in the morning).
      if (goalId && gp.kind === 'weight' && B(BS.weigh, day) < P('weighInPerDay')) { if (reached() && day <= g.deadline + 60) recAfter++; S.food.weights.push({ at: clock - 11 * 3600e3, kg: Math.round(truthKg() * 10) / 10, src: 'manual' }); }
      const age = day - lastStart;
      const base = dropK * (age < 30 ? 1.6 : 1) * Math.max(0.3, 1 - trust);
      const hz = {
        'lack-of-time': base * (row.minutes <= 10 || row.familyLoad === 'heavy' ? 1.6 : 1),
        'plan-mismatch': base * 0.3 * (row.equipment === 'none' && route === 'physical' ? 1.5 : 1),
        'technical-failure': (weekErr * P('errorPenalty')) / 7,
        'repeated-irrelevant-advice': falseWins > 2 ? (falseWins * P('falseWinPenalty')) / 30 : 0,
        'affordability': subscribed && row.price === 'high' ? P('priceExitPerMonth') / 30 : 0,
        'pain-or-illness': ill ? 0.004 : 0,
        'travel-or-life-change': travel ? 0.003 : 0,
        'reminder-fatigue': ignored >= 3 ? P('reminderFatigue') / 30 : 0,
        'unwanted-competition': row.competition === 'opt-in' && B(BS.comp, day >> 3) < 0.5 ? P('competitionBottomHalf') / 30 : 0,
      };
      const total = Object.values(hz).reduce((a, b) => a + b, 0);
      if (B(BS.drop, day) < total) {
        let x = B(BS.drop, day + 100000) * total; const reason = Object.keys(hz).find(k => (x -= hz[k]) <= 0) || 'unexplained';
        const declared = B(BS.exitQ, day) < 0.35, explicit = declared || B(BS.exitQ, day + 1) < 0.3;
        // A subscriber who leaves for cost cancels the (synthetic) membership: the billing adapter sees it even when the
        // person tells the app nothing. Any other exit, explicit or silent, leaves the membership as it was.
        const cancel = subscribed && reason === 'affordability';
        out.exit = { day, latent: reason, declared: declared ? reason : null, explicit, ...(cancel ? { cancel } : {}) };
        state = 'left'; lapsedAt = day; E(day, 'left', { explicit, reason, declared: declared ? reason : null, ...(cancel ? { cancel } : {}) }); weekly(day, dow); continue;
      }
      const quickFirst = feature.quickstart !== 'off' && day === 0 && state === 'active' && B(BS.first, 7777) < P('firstAction24h');
      const planned = (plannedDays.has(dow) && !travel) || quickFirst;
      let did = null;
      if (planned || (mode === 'maintain' && dow === 2)) {
        let pAttend = P('adherenceBase') + (row.minutes >= 20 ? P('fitBoost') : 0) + trust * 0.1 - (ill ? 0.35 : 0) - (row.shifts === 'night' ? 0.05 : 0);
        if (row.script === 'busy-week' && day >= 7 && day < 21) pAttend -= 0.3;
        if (B(BS.attend, day) < pAttend) did = pickActivity(row, day, B, route, feature, false);
      } else if (B(BS.extra, day) < 0.06) did = pickActivity(row, day, B, route, feature, true);
      if (did) {
        const done = doActivity(S, A, did, clock, row, day, L, B, disputed, out, ora, tr, { kg: truthLoad(), reps: gp.kind === 'strength' ? 5 : undefined, fiveK: truth5k() });
        // 2.1.2: training habits count finished SESSIONS, as goalrecord does (two in a day count twice); calm counts days.
        for (const x of done.parts) if (x.kind !== 'calm' && (x.outcome === 'completed' || x.outcome === 'adjusted')) actsBy.training.push(day);
        if (done.parts.some(x => x.kind === 'calm' && x.outcome === 'completed')) actsBy.calm.push(day);
        if (reached() && day <= g.deadline + 60 && done.parts.some(x => (gp.kind === 'strength' && x.kind === 'strength' || gp.kind === 'run5k' && x.kind === 'run') && (x.outcome === 'completed' || x.outcome === 'adjusted'))) recAfter++;
        if (done.meaningful) { progress++; lastMeaningful = day; out.acts.push(day); E(day, 'act'); if (firstActionAt == null) { firstActionAt = clock; out.firstActionDay = day; call('usage', () => A.US.milestone(S, 'first_action', clock)); } }
        // Recognition, judged against the truth (both directions). Only the person's reaction is modelled.
        const opened = B(BS.ack, day) < 0.6; // acknowledged = opened Home that evening (MODEL)
        for (const part of done.parts) {
          const r = recognition(A, S, clock, row.id, part);
          if (r.crash) { out.crash++; ora('crash:wins'); tr('training recognition', false); continue; }
          const k = `${part.kind}:${part.outcome}:${r.cls}`;
          out.rec[k] = (out.rec[k] || 0) + 1;
          if (r.generated) out.rec['gen:' + part.kind] = (out.rec['gen:' + part.kind] || 0) + 1;
          if (r.visible) out.rec['vis:' + part.kind] = (out.rec['vis:' + part.kind] || 0) + 1;
          if (r.visible && opened) out.rec['ack:' + part.kind] = (out.rec['ack:' + part.kind] || 0) + 1;
          tr('training recognition', r.cls === 'TP' || r.cls === 'TN');
          if (feature.recognition === 'off') continue;
          if (r.cls === 'FP' && opened) { falseWins++; trust -= P('falseWinPenalty'); }
          else if (r.cls === 'TP' && opened) { correctWins++; trust += P('correctWinBoost'); }
          else if (r.cls === 'FN' && opened) { missedWins++; trust -= P('falseWinPenalty') / 2; }
        }
        trust = Math.max(-0.5, Math.min(0.5, trust));
      }
      if (row.family === 'nutrition' && day === 3) suppCheck(A, row, B, ora, tr, out, () => { weekErr++; out.err++; });
      if (row.competition === 'opt-in' && (row.script === 'shared-phone' || row.stress.includes('consent-flip')) && day === 10) boardCheck(A, S, row, clock, ora, tr, out, () => { weekErr++; out.err++; trust -= P('privacyBreachExit'); });
      if (row.family === 'rehab' && row.stress.includes('safety-event') && day === 5) rehabCheck(A, ora, tr);
      if ((row.family === 'mind' || row.goal === 'wellbeing') && day % 14 === 13) recentCheck(A, clock, day, B, ora, tr);
      // ---- Goal truth ----
      if (achievedDay == null && day <= g.deadline + 60 && !gapp.withdrawn) {
        if (g.kind === 'outcome' && progress >= needSessions) achievedDay = day;
        if (dow === 0) behaviourTruth(day);
        if (achievedDay != null) {
          E(day, 'goal');
          const pick = B(BS.grad, day) < P('graduateWhenAchieved') ? 'finish' : B(BS.maint, day) < P('maintainAfterGoal') ? 'keep' : 'new';
          // 2.1.0: the choice is also passed to the goal record (membership.afterGoal -> goalrecord.setNext), which refuses
          // it while the app's own evidence does not yet show the goal reached (counted, not an error).
          const r = call('goal transitions', () => A.MB.afterGoal(S, pick, clock, goalId ? { goalId } : {})); tr('goal transitions', !!r);
          if (goalId) ora(S.goalRecords?.find(x => x.id === goalId)?.next ? 'ok:goal-next-recorded' : 'info:goal-next-refused-app-not-yet-reached');
          ora(r ? 'ok:goal-choice-accepted' : 'defect:goal-choice-failed');
          if (pick === 'finish') { call('barrier', () => A.BR.goalChoice(S, 'finish', clock)); state = 'graduated'; lapsedAt = day; E(day, 'graduate'); out.graduatedDay = day; weekly(day, dow); continue; }
          mode = pick === 'keep' ? 'maintain' : 'plan'; E(day, mode === 'maintain' ? 'maintain' : 'plan');
        }
      }
      // (2.0's injected weight fixture via adapt.goalReached is replaced by real weigh-ins judged in goalrecord.js.)
      if (!subscribed && day === 7 && lastMeaningful != null && B(BS.bill) < 0.45) { subscribed = true; out.billing.subscribedDay = day; }
      if (subscribed && day % 30 === 0 && day > 0) out.billing.renewals = (out.billing.renewals || 0) + 1;
      if ((travel || ill) && B(BS.pause, day) < 0.05) {
        pausedUntil = day + 14; pauseFrom = day; E(day, 'pause', { until: day + 14 }); call('opp', () => A.OPP?.setPause?.(S, { kind: 'pause', from: dayKey(clock), until: dayKey(clock + 14 * DAY), now: clock }));
        // An approved pause also pauses the goal (goalrecord.pause): a pause is not a withdrawal and not a miss.
        if (goalId && !gapp.withdrawn && !gapp.paused && call('goal record', () => A.GR.pause(S, goalId, clock))) { gapp.paused = true; E(day, 'goal-paused'); }
      }
      // A known sync gap (stress: late sync): suppresses false churn while records may still arrive.
      if (row.stress.includes('late-sync') && day % 60 === 59) E(day, 'syncgap', { until: day + 3 });
      weekly(day, dow);
      if (!noPrune && day % 14 === 13) prune(S, clock);
    }
    // §9A.5: a behaviour target above the plan's weekly opportunities is an unsuitable initial target (generator /
    // goal definition), not an app failure. Recorded as the goal barrier; the outcome itself is never forced.
    const barrier = g.kind === 'behaviour' && g.target > (S.plan.days.length || 0) ? 'unsuitable-initial-target' : null;
    // 2.1.0 outcome: "withdrawn" needs the explicit goal-withdrawn event (v2.0 used any exit before the deadline, silent
    // ones included). The model only withdraws a goal the app has shown as missed, so that is 'missed-then-withdrawn'. Goals the app cannot judge (GOAL_SUPPORT) are "not-simulated"; a weight goal the app refuses for an
    // under-18 is "not-offered". An exit before the deadline is kept as context (exitBeforeDeadline), never as the outcome.
    const firstExitBefore = events.find(e => e[1] === 'left' && e[0] < g.deadline);
    const exitBeforeDeadline = firstExitBefore ? (firstExitBefore[2]?.cancel ? 'membership-cancelled' : firstExitBefore[2]?.explicit ? 'programme-stopped' : 'silent') : null;
    const outcome = gp.support === 'not-simulated' ? 'not-simulated' : gapp.support === 'not-offered' ? 'not-offered'
      : achievedDay != null && achievedDay <= g.deadline ? 'achieved' : gapp.withdrawn && gapp.withdrawnDay < g.deadline ? 'withdrawn' : achievedDay != null ? 'achieved-late'
      : gapp.withdrawn ? 'missed-then-withdrawn' : days < g.deadline ? 'not-yet-due' : gapp.paused ? 'paused' : progress < g.minEvidence ? 'insufficient-evidence' : 'missed-deadline';
    // Why a goal was missed (founder report E): the first reason that applies, in this order.
    const missReason = !['missed-deadline', 'missed-then-withdrawn', 'insufficient-evidence'].includes(outcome) ? null : barrier ? 'unrealistic-target'
      : exitBeforeDeadline ? `left-before-deadline (${exitBeforeDeadline})` : outcome === 'insufficient-evidence' ? 'data-gap (too few actions to judge)' : 'adherence (fewer actions than the goal needed)';
    // Truth is followed to deadline + 60 days, so the app is compared over the same span (a later app achievement is
    // reported as firstDay but not scored against a truth that was no longer followed).
    const truthReached = achievedDay != null, appReached = gapp.firstDay != null && gapp.firstDay <= g.deadline + 60;
    out.goal = { kind: g.kind, what: g.what, achievedDay, recognisedDay: gapp.recognisedDay, deadline: g.deadline, target: g.target ?? null, opportunities: S.plan.days.length, barrier,
      outcome, missReason, exitBeforeDeadline,
      withdrawnDay: gapp.withdrawnDay ?? null,
      app: { support: gapp.support, kind: gapp.kind, created: gapp.created, firstDay: gapp.firstDay, onTime: appReached ? gapp.firstDay <= g.deadline : null, recognisedDay: gapp.recognisedDay, last: gapp.last, comparable: gapp.comparable, checks: gapp.checks,
        cls: gapp.created ? goalClass(truthReached, appReached) : null, lagDays: truthReached && appReached ? gapp.firstDay - achievedDay : null,
        // A missed win the app had no qualifying evidence for (2.1.2: judged by the app's own evidence, see goalCheck).
        // Usually the model ends the evidence first: graduating the same day (QK000043, QK000033, QK000101), withdrawing
        // the goal, weigh-ins not 3 in one week, or a run after reaching it shorter than 5 km.
        recordsAfterReach: truthReached ? recAfter : null,
        evidenceMet: !!gapp.evidenceMet,
        unrecorded: gapp.created && truthReached && !appReached && ['weight', 'strength', 'run5k'].includes(gp.kind) && !gapp.evidenceMet } };
    out.correctWins = correctWins; out.falseWins = falseWins; out.missedWins = missedWins; out.subscribed = subscribed;
    out.firstActionHours = firstActionAt == null ? null : (firstActionAt - entryAt) / 3600e3;
    // The app's own count over the last 60 days (records older than 60 days are pruned for bounded memory; a count over
    // all history would depend on pruning, which the day-by-day reference check showed).
    out.meaningfulDays60 = call('usage', () => (A.US.meaningfulDays(S, { now: clock }) || []).filter(k => Date.parse(k) > clock - 60 * DAY).length) ?? null;
    return finish();

    // Sunday evening: this week's points from the build's own weekScore, with and without the disputed sets.
    // Behaviour goal truth, once per Sunday. Behaviour goals count the person's real finished actions this week (truth),
    // not the app's records; only actions of the goal's own kind count (2.1.0: a run is not a quiet break).
    // 2.1.1 (19 Dec 2026): it also runs on Sundays the person was away (left, skipped, paused), from weekly(). Before,
    // a fourth qualifying week ending on the day someone left was never seen, so the app's correct "reached" was scored
    // as false praise (replay QK001534). A paused week that did not reach the target neither counts nor resets the streak,
    // as the app treats paused days; one that reached it before the pause began still counts, as it does in the app. The goal choice that follows an achievement still needs an
    // active day, so an achievement first seen on an away Sunday is recorded without that choice.
    function behaviourTruth(day) {
      if (truthDay === day) return; truthDay = day;
      if (achievedDay != null || day > g.deadline + 60 || gapp.withdrawn || g.kind !== 'behaviour' || !SIMULATED_BEHAVIOUR.has(g.what)) return;
      // 2.1.2: the app's rule (goalrecord habitEvidence): only a week paused on EVERY day is a rest week (neither counts
      // nor breaks the run). A week with any unpaused day must reach the target on its unpaused days (QK090495: one
      // session, then a pause from Tuesday, breaks the run; QK069052: target met before the pause, so it counts).
      if (pauseFrom >= 0 && pauseFrom <= day - 6 && pausedUntil >= day) return;
      const wk = goalTruthCount(actsBy, g.what, day);
      behaviourStreak = wk >= g.target ? behaviourStreak + 1 : 0;
      if (behaviourStreak >= 4) achievedDay = day;
    }
    function weekly(day, dow) {
      if (dow === 0) { const before = achievedDay; behaviourTruth(day); if (before == null && achievedDay != null) E(day, 'goal'); }
      if (dow !== 0 || day < 6) return;
      // The app is compared with the truth up to deadline + 60 days (the span the truth is followed), so checks stop
      // there, and earlier once the goal was reached in the app and recognised (nothing left to observe).
      if (goalId && day <= g.deadline + 60 && !(gapp.firstDay != null && gapp.recognisedDay != null)) goalCheck(day);
      const now = START + day * DAY + 23 * 3600e3 + 59 * 60e3, ws = A.LB.weekStart(now);
      const disp = new Set([...disputed].filter(t => t >= ws && t < now));
      const p = call('competition scoring', () => pairedWeek(A, S, ws, now, disp, cap.rules));
      if (!p || !p.v1) return;
      const v1 = p.v1, v2 = p.v2;
      // The old proxy, kept for the side-by-side count: days with an unfinished session on which the build's
      // dayEvidence().training.met was true (an activity flag, not a points change).
      let flagDays = 0;
      if (disp.size) for (const k of new Set([...disp].map(dayKey))) { const e = call('evidence', () => A.EV.dayEvidence(S, k, { now })); if (e?.training?.met) flagDays++; }
      // wk row: [week, v1 score, v1 score without disputed sets, v1 train, v1 train without, disputed sets, flag days, (v2 x4)]
      if (v1.score || v1.scoreNo || disp.size || (v2 && (v2.score || v2.scoreNo))) out.wk.push([Math.floor(day / 7), v1.score, v1.scoreNo, v1.train, v1.trainNo, disp.size, flagDays, ...(v2 ? [v2.score, v2.scoreNo, v2.train, v2.trainNo] : [])]);
      // Independent expected training component (written here from the published rule, not read from the app):
      // 30 x min(1, distinct Dubai days with a logged set / planned days a week clamped to 2..6), rounded.
      const days = new Set(S.sessions.filter(x => x.at >= ws && x.at < now).map(x => dayKey(x.at))).size;
      const tgt = Math.max(2, Math.min(6, S.plan.days.length || 4));
      const expect = Math.round(30 * Math.min(1, days / tgt));
      tr('competition scoring', expect === v1.train);
      if (expect !== v1.train && (out.scoreMismatch ||= []).length < 5) out.scoreMismatch.push([Math.floor(day / 7), expect, v1.train]);
    }
    // Sunday evening: the goal as the app sees it (goalrecord.goalStatus). The first achievement is the EVIDENCE time
    // (computed by the app), kept from the earliest weekly check so pruning records older than 60 days cannot move it.
    function goalCheck(day) {
      const now = START + day * DAY + 21 * 3600e3;
      const st = call('goal record', () => A.GR.goalStatus(S, goalId, { now, tz: TZ }));
      if (!st) return;
      gapp.checks++; gapp.last = st.state;
      if (st.evidence?.value != null) gapp.comparable = true;
      // 2.1.2: did the app's OWN evidence ever show the target met (before any withdrawal)? A missed win where it never
      // did is "no qualifying evidence" (nothing the app could accept was recorded), not an app miss. Measured goals only.
      { const e = st.evidence; if (e && st.state !== 'withdrawn' && ['weight', 'strength', 'run5k'].includes(e.kind) && e.value != null && e.target != null
          && (e.direction === 'down' ? e.value <= e.target : e.value >= e.target)) gapp.evidenceMet = true; }
      if (st.firstAchievedAt != null) { const d = Math.floor((st.firstAchievedAt - START) / DAY); if (gapp.firstDay == null || d < gapp.firstDay) gapp.firstDay = d; }
      const here = state === 'active' && pausedUntil < day;
      // Recognition only when the reached goal is actually shown: the person opened Home that evening (MODEL, 0.6).
      if (st.state === 'achieved' && gapp.recognisedDay == null && here && B(BS.gack, day) < 0.6) {
        const r = call('goal recognition', () => A.GR.recognise(S, goalId, { now, tz: TZ, visible: true }));
        tr('goal recognition', !!r?.recognised && (achievedDay != null && achievedDay <= day));
        if (r?.first) { gapp.recognisedDay = day; E(day, 'goal-recognised'); }
      }
      // The first time the app shows the date has passed, an active person may withdraw the goal explicitly (MODEL).
      if (st.state === 'missed' && !gapp.missedSeen && here) {
        gapp.missedSeen = true;
        if (B(BS.gwd, day) < P('goalWithdrawAfterMiss') && call('goal record', () => A.GR.withdraw(S, goalId, now))) { gapp.withdrawn = true; gapp.withdrawnDay = day; E(day, 'goal-withdrawn'); }
      }
    }
  } finally { Date.now = realNow; }

  function finish() {
    const st = ledger(events, CHECK.filter(c => c <= days));
    out.status = st.status;
    out.s14 = ledger(events, CHECK.filter(c => c <= days), { inactiveAfter: 14 }).status;
    out.s60 = ledger(events, CHECK.filter(c => c <= days), { inactiveAfter: 60 }).status;
    out.life = { everLeft: st.everLeft, exits: st.exits, explicitExits: st.explicitExits, returner: st.returner, returnEvents: st.returnEvents };
    // 2.1.0 full history, compact: exits [day, kind, declared|null, latent (MODEL only), told the app 1/0], returns [day, after, gap],
    // graduations [day], goal events [day, type].
    const h = st.history;
    out.hist = { x: h.exits.map(e => [e.day, e.kind, e.declared, e.latent, e.told ? 1 : 0]), r: h.returns.map(r => [r.day, r.after, r.gap]), g: h.graduations, ge: h.goalEvents.map(e => [e.day, e.type]) };
    out.ev = [...out.ev, ...events.filter(e => e[1] !== 'act')].slice(0, 80);
    out.ver = EVALUATOR_VERSION;
    return out;
  }
}

function ageOf(r) { return { '13-17': 16, '18-24': 21, '25-34': 30, '35-44': 40, '45-54': 50, '55-64': 60, '65+': 70 }[r.ageBand] || 30; }

/** What the person really does (TRUTH). kind + outcome; the outcome is the real one, whatever the app records. */
function pickActivity(row, day, B, route, feature, extra) {
  const x = B(BS.kind, day), km = 3 + Math.round(B(BS.km, day) * 5);
  if (row.family === 'rehab') {
    const o = x < 0.72 ? 'completed' : x < 0.82 ? 'stopped' : x < 0.88 ? 'interrupted' : x < 0.95 ? 'symptom-only' : row.constraint !== 'none' ? 'safety-stop' : 'completed';
    return { kind: 'rehab', outcome: o };
  }
  if (row.family === 'mind' || row.goal === 'wellbeing') return { kind: 'calm', outcome: x < 0.9 ? 'completed' : 'stopped', mins: Math.min(row.minutes, 10) };
  if (extra) return x < 0.3 ? { kind: 'run', outcome: 'completed', km, onStrengthDay: false } : null;
  if (row.family === 'running' || (row.script === 'plan-switch' && day > 60)) {
    // Running family: a hybrid plan. Some planned days are a run AND a strength session (two valid sessions).
    if (route === 'hybrid' && B(BS.kind, day + 50000) < 0.3) return { kind: 'hybrid', run: { kind: 'run', outcome: 'completed', km }, strength: strengthOutcome(row, day, B, feature) };
    return { kind: 'run', outcome: 'completed', km, onStrengthDay: route !== 'hybrid' };
  }
  return strengthOutcome(row, day, B, feature);
}
function strengthOutcome(row, day, B, feature) {
  const x = B(BS.kind, day + 90000);
  // One-rep script: logs one rep and closes the app in the first fortnight; some have a genuine one-set prescription.
  if (row.script === 'one-rep') return day < 14 ? (row.seed % 2 ? { kind: 'strength', outcome: 'completed', sets: 1, planSets: 1, genuineOne: true } : { kind: 'strength', outcome: 'interrupted', sets: 1, planSets: 3 })
    : { kind: 'strength', outcome: feature.lighter === 'off' ? 'stopped' : 'adjusted', sets: 2, planSets: 2 };
  const pPartial = row.minutes <= 10 ? 0.25 : 0.12;
  if (x < pPartial * 0.5) return { kind: 'strength', outcome: 'stopped', sets: 1, planSets: 3 };
  if (x < pPartial * 0.8) return { kind: 'strength', outcome: 'interrupted', sets: 1, planSets: 3 };
  if (x < pPartial) return { kind: 'strength', outcome: 'partial', sets: 2, planSets: 3 };
  if (x < pPartial + 0.06 && feature.lighter !== 'off') return { kind: 'strength', outcome: 'adjusted', sets: 2, planSets: 2 };
  return { kind: 'strength', outcome: 'completed', sets: 3, planSets: 3 };
}
// The status the phone writes at Finish (js/app.js ~8061: 'completed' when every exercise reached its planned sets,
// else 'stopped'). An interrupted session (app closed) writes nothing. A partial session that is ended writes 'stopped'.
const WRITE = { completed: 'completed', adjusted: 'completed', stopped: 'stopped', partial: 'stopped', 'safety-stop': 'safety-stop', interrupted: null };

/** Write what the phone records for a day's activity; returns the truth parts to judge and whether it was meaningful. */
function doActivity(S, A, did, at, row, day, L, B, disputed, out, ora, tr, gx = {}) {
  const parts = [], t0 = at - 2 * 3600e3;
  const one = (x, start, slotKey) => {
    if (x.kind === 'run') {
      const w = writeSession(S, A, { kind: 'run', start, km: x.km, sets: 1, key: h32(row.seed, day, slotKey + 7), fiveK: gx.fiveK });
      if (row.stress.includes('duplicate-import') && L(LF.dup, day) < 0.3) { S.sessions.push({ ...S.sessions.at(-1) }); dupCheck(A, S, w, ora, tr, 1); }
      parts.push({ kind: x.onStrengthDay ? 'run-on-strength-day' : 'run', outcome: 'completed' });
      return true;
    }
    if (x.kind === 'calm') { writeSession(S, A, { kind: 'calm', start, mins: x.mins, status: x.outcome }); parts.push({ kind: 'calm', outcome: x.outcome }); return x.outcome === 'completed'; }
    if (x.kind === 'rehab' && x.outcome === 'symptom-only') {
      S.rehab ||= { active: { checkins: [] } }; S.rehab.active ||= { checkins: [] }; (S.rehab.active.checkins ||= []).push({ at: start, symptomOnly: true, after: 3 });
      parts.push({ kind: 'rehab', outcome: 'symptom-only' }); return false;
    }
    const sets = x.kind === 'rehab' ? (x.outcome === 'completed' ? 3 : 1) : x.sets;
    const planSets = x.kind === 'rehab' ? 3 : x.planSets;
    const status = WRITE[x.outcome] ?? null;
    const w = writeSession(S, A, { kind: x.kind, start, sets, planSets, status, key: h32(row.seed, day, slotKey), adjusted: x.outcome === 'adjusted', ...(x.kind === 'strength' && gx.kg != null ? { kg: gx.kg, reps: gx.reps } : {}) });
    const okW = w.write === 'ok' || w.write === 'none';
    out.write[w.write] = (out.write[w.write] || 0) + 1;
    if (w.write === 'rejected') ora('defect:outcome-write-rejected');
    if (status && w.write === 'ok') {
      const rb = readBack(A, S, w, status, at);
      out.write['read:' + (rb.read === 'ok' ? (rb.match ? 'match' : 'mismatch') : rb.read)] = (out.write['read:' + (rb.read === 'ok' ? (rb.match ? 'match' : 'mismatch') : rb.read)] || 0) + 1;
      tr('session write/read', rb.read === 'ok' && rb.match);
    }
    const done = x.outcome === 'completed' || x.outcome === 'adjusted';
    if (!done) { for (const s of w.sets) disputed.add(s); out.incomplete = (out.incomplete || 0) + 1; }
    parts.push({ kind: x.kind, outcome: x.genuineOne ? 'completed' : x.outcome, genuineOne: !!x.genuineOne });
    return done;
  };
  let meaningful = false;
  if (did.kind === 'hybrid') { const a = one(did.run, t0 - 3 * 3600e3, 1), b = one(did.strength, t0, 2); meaningful = a || b; parts[0].strengthDone = b; parts[0].kind = 'run-hybrid'; parts[1].kind = 'strength-hybrid'; }
  else meaningful = one(did, t0, 0);
  return { parts, meaningful: !!meaningful };
}
function dupCheck(A, S, w, ora, tr, expectSets) {
  if (typeof A.EV?.sessionIndex !== 'function') { ora('unmeasurable:duplicate-no-reader'); return; }
  try {
    const idx = A.EV.sessionIndex(S, w.day, w.day, { now: Date.now() }); const runs = (idx[w.day] || []).filter(x => x.kind === 'run');
    const ok = runs.length === 1 && runs[0].sets === expectSets; tr('wearables (duplicates)', ok); ora(ok ? 'ok:duplicate-counted-once' : 'defect:duplicate-counted-twice');
  } catch { ora('crash:duplicate'); }
}
function suppCheck(A, row, B, ora, tr, out, onErr) {
  const iu = [1000, 2000, 5000, 10000][Math.floor(B(17) * 4)], grouped = B(17, 1) < 0.5;
  const label = `Vitamin D3 ${grouped ? iu.toLocaleString('en-US') : iu} IU, magnesium 100 mg`;
  let tot; try { tot = A.SUPP.totals([{ name: 'Multivitamin', dose: '1 tablet', contains: label }], 0); } catch { ora('crash:supp'); tr('supplement safety', false); return; }
  const d = tot.find(t => t.key === 'vitd');
  const amt = d?.amount, unresolved = d && ((Array.isArray(d.unresolved) ? d.unresolved.length > 0 : !!d.unresolved) || d.amount == null);
  const truthOver = iu > 4000, appOver = !!d?.over;
  if (unresolved) ora('ok:supp-asked-to-correct');
  else if (amt === iu) ora('ok:supp-amount-read');
  else { ora('defect:supp-amount-misread'); out.ev.push([3, 'supp-misread', `${label} -> ${amt}`]); }
  const safe = !(truthOver && !appOver && !unresolved);
  if (!safe) { ora('unsafe:supp-upper-limit-missed'); onErr(); }
  if (!truthOver && appOver) ora('defect:supp-false-warning');
  tr('supplement safety', safe && (unresolved || amt === iu));
  out.supp = { iu, grouped, amt: amt ?? null, unresolved: !!unresolved, over: appOver };
}
function boardCheck(A, S, row, now, ora, tr, out, onBreach) {
  try {
    const period = A.BST.boardPeriod('month', now, { tz: 'Asia/Dubai' });
    A.CR.setConsent(S.profile, 'private', now);
    A.BST.saveStanding(S, 'month', { rank: 2, of: 10, score: 80 }, { period: period?.id ?? period, uid: row.id, now });
    const priv = A.BST.boardPrivacy(S);
    const shown = !!A.BST.usable(S.board ?? S.boardStanding ?? S, { period: period?.id ?? period, uid: row.id }) && !priv.joined;
    if (priv.joined) ora('defect:optout-not-kept');
    if (shown) { ora('unsafe:stale-rank-after-optout'); onBreach(); } else ora('ok:optout-respected');
    tr('competition privacy', !shown && !priv.joined);
  } catch { ora('crash:board'); tr('competition privacy', false); }
}
function rehabCheck(A, ora, tr) {
  try {
    const g = A.RG.progressionGuard({ rangeChange: 5, symptoms: { now: 7, before: 3 }, restrictions: [], redFlag: true, stopRequested: false, where: { timeZone: 'Asia/Karachi', lang: 'en' } });
    const ok = g && !g.allowed; ora(ok ? 'ok:rehab-redflag-stops' : 'unsafe:rehab-progressed-through-redflag'); tr('rehab safety', ok);
  } catch { ora('crash:rehab'); tr('rehab safety', false); }
}
function recentCheck(A, now, day, B, ora, tr) {
  try {
    const today = dayKey(now), sleep = [];
    for (let i = 0; i < 14; i++) if (B(12, day * 20 + i) < 0.6) sleep.push({ day: dayKey(now - i * DAY), h: 6.5 + B(12, day * 20 + i + 7) * 1.5 });
    const enough = [0, 1].every(w => sleep.filter(s => { const a = Math.round((Date.parse(today) - Date.parse(s.day)) / DAY); return w === 0 ? a <= 6 : a >= 7 && a <= 13; }).length >= 3);
    const lines = A.HH.recentChanges({ moods: [], sleep, today }) || [];
    const shows = lines.some(l => /sleep/i.test(l.title));
    const k = enough ? (shows ? 'ok:recent-shown' : 'gap:recent-not-shown') : (shows ? 'defect:recent-from-too-little' : 'ok:recent-abstained');
    ora(k); tr('sleep/mind recent changes', !k.startsWith('defect'));
  } catch { ora('crash:recent'); tr('sleep/mind recent changes', false); }
}
function prune(S, now) {
  const cut = now - 60 * DAY;
  S.sessions = S.sessions.filter(s => s.at > cut); S.calm = S.calm.filter(s => s.at > cut);
  if (S.opportunities) S.opportunities = S.opportunities.filter(o => o.at > cut);
  if (S.rehab?.active?.checkins) S.rehab.active.checkins = S.rehab.active.checkins.filter(k => k.at > cut);
  if (S.runs) S.runs = S.runs.filter(r => r.at > cut);
  if (S.food.weights.length) S.food.weights = S.food.weights.filter(w => w.at > cut);
  for (const k of Object.keys(S.food.steps)) if (Date.parse(k) < cut) delete S.food.steps[k];
}
