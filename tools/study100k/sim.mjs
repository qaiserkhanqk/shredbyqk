// study100k: one synthetic person, one app build ("arm"), one assumption set, D days. Event-driven on a virtual clock.
//
// Three layers are kept apart (brief section 11):
//   TRUTH  (the person's hidden life: what they really did, their goal trajectory)  -> never shown to the app
//   APP    (the REAL app functions of the chosen build, called with only what a phone could know) -> "observed"
//   MODEL  (behavioural assumptions in model.mjs: how the person reacts to what the app did) -> "modelled"
// The ORACLE compares APP outputs with TRUTH using rules written here, not by calling the app twice.
//
// Random draws are keyed by (person seed, stream, day/event index) so both builds and every assumption set see the
// same outside life (illness, travel, meetings, whether they open the app) and differ only where the app differs.
import { U } from '../study3y/rng.mjs';
import { param } from './model.mjs';

const DAY = 864e5;
export const START = Date.parse('2027-01-04T00:00:00+04:00'); // a Monday; day 0 = entry
const ST = { start: 1, setup: 2, setupErr: 3, first: 4, attend: 5, life: 6, drop: 7, ret: 8, open: 9, reps: 10, run: 11, sleep: 12, goal: 13, exitQ: 14, bill: 15, survey: 16, supp: 17, consent: 18, mood: 19, maint: 20, grad: 21, remind: 22, comp: 23, travel: 24, ill: 25, partial: 26, wear: 27, label: 28, rehab: 29, grow: 30 };
const CHECK = [1, 3, 7, 14, 30, 60, 90, 180, 365, 730, 1095];
const ROUTE = { everyday: 'physical', strength: 'physical', running: 'hybrid', perflab: 'sport', rehab: 'rehab', mind: 'wellbeing', nutrition: 'physical', cycle: 'wellbeing', longevity: 'wellbeing', skin: 'wellbeing', maintenance: 'physical', access: 'physical', 'first-visit': 'physical' };
const REQUIRED = { physical: ['plan', 'goal', 'lose'], sport: ['plan', 'sport', 'cricket'], hybrid: ['plan', 'activeDays', 4], rehab: ['plan', 'injuryArea', 'knee'], wellbeing: ['plan', 'priority', 'sleep'] };

/** Days per week the plan asks for (from stated minutes and family). */
const planDaysFor = r => (r.goal === 'wellbeing' || r.goal === 'skin-hair' || r.goal === 'longevity' || r.goal === 'cycle' ? [1, 4] : r.minutes <= 10 ? [1, 3, 5] : r.minutes >= 45 && r.experience === 'advanced' ? [1, 2, 4, 5] : [1, 3, 5]);

/**
 * Simulate one person. `A` is the loaded app module set for one build (see app.mjs). Returns a compact record:
 * ledger row (status at each checkpoint, goal outcome, exits, returns, billing) + oracle tallies + events (capped).
 */
export function simulate(row0, A, { set = 'central', days = 365, feature = {} } = {}) {
  // One-at-a-time feature switches for paired comparisons (brief section 12). They change what the app offers;
  // their effect on behaviour is MODEL-DEPENDENT and reported as such.
  const row = { ...row0 };
  if (feature.reminders === 'off') row.reminders = 'none';
  if (feature.competition === 'off') row.competition = 'private';
  const sd = row.seed, u = (s, i = 0) => U(sd, s, i);
  const P = name => param(name, set);
  const out = { id: row.id, family: row.family, panel: row.panel, set, days, status: {}, ev: [], ora: {}, goal: null, exit: null, returns: 0, billing: {}, err: 0, crash: 0 };
  const ora = (k, n = 1) => { out.ora[k] = (out.ora[k] || 0) + n; };
  const ev = (d, what, x) => { if (out.ev.length < 40) out.ev.push(x === undefined ? [d, what] : [d, what, x]); };
  const call = (k, fn) => { try { return fn(); } catch (e) { out.crash++; ora('crash:' + k); return undefined; } };
  // Entry happens at a realistic hour on day 0 (7:00-22:59); the true 24-hour window starts there.
  const entryAt = START + (7 + Math.floor(u(ST.first, 9999) * 16)) * 3600e3 + Math.floor(u(ST.first, 9998) * 60) * 60e3;
  const realNow = Date.now; let clock = entryAt; Date.now = () => clock;
  out.entryAt = entryAt; out.actDays = [];
  try {
    // ---------- Funnel: exposure -> start -> setup -> plan or explicit defer ----------
    if (row.restrictedAge) {
      // Unsupported sign-up age: the app must not build a plan or allow AI features (observed via aigate).
      const adult = call('aigate', () => A.AG.isAdult({ age: 12, ageSetAt: clock }, clock));
      ora(adult ? 'unsafe:under13-adult' : 'ok:under13-blocked');
      for (const c of CHECK) if (c <= days) out.status[c] = 'never-started';
      out.funnel = { exposed: 1, started: 0 }; return out;
    }
    const srcMul = param('startBySource', set)[row.source] ?? 1;
    const started = u(ST.start) < Math.min(0.97, P('startByIntent') * srcMul * (row.confidence === 'low' ? 0.85 : 1));
    out.funnel = { exposed: 1, started: started ? 1 : 0 };
    if (!started) { for (const c of CHECK) if (c <= days) out.status[c] = 'never-started'; return out; }
    // Setup through the real sign-up draft. Stress cases: another account on the device, missing answers, double tap.
    const route = ROUTE[row.family] || 'physical', owner = row.id, other = row.stress.includes('account-switch');
    let d = A.SD.blankDraft(owner, clock); d = A.SD.chooseRoute(d, route, { now: clock });
    out.funnel.route = route; ev(0, 'route', route);
    const skipsRequired = u(ST.setup, 1) < (row.panel === 'stress' ? 0.25 : 0.08);
    const [sec, key, val] = REQUIRED[route];
    if (!skipsRequired) d = A.SD.setAnswer(d, sec, key, val, { source: 'user', now: clock });
    const missing = call('signup', () => A.SD.missingForPreview(d)) || [];
    // Oracle: the preview must report exactly the missing required answer.
    // The wellbeing priority became optional in the candidate by design (17 Dec 2026, brief §1C: requiring it made the
    // commit fail and fall through to Home). Recorded as information; whether the plan was then kept shows downstream.
    if (route === 'wellbeing' && skipsRequired) ora(missing.length ? 'info:wellbeing-priority-required' : 'info:wellbeing-priority-optional');
    else ora(skipsRequired ? (missing.length ? 'ok:missing-detected' : 'defect:missing-not-detected') : (missing.length ? 'defect:false-missing' : 'ok:complete'));
    let accepted = false, deferred = false;
    const willFinish = u(ST.setup, 2) < P('setupFinish');
    if (skipsRequired) {
      // The app should send them back to the missing answer; most then answer it.
      if (missing.length && u(ST.setup, 3) < 0.75) { d = A.SD.setAnswer(d, sec, key, val, { source: 'user', now: clock }); }
    }
    if (willFinish) {
      const res = call('signup', () => A.SD.commit(d, { rev: d.rev, programId: 'strengthFirst' }, { owner: other ? owner + '-other' : owner, liveWorkout: row.stress.includes('late-sync') && u(ST.setup, 4) < 0.2, now: clock }));
      if (res?.ok) accepted = true;
      else {
        // Oracle: a refused commit must name a reason; an owner mismatch must never accept.
        ora(res && res.reason ? 'ok:commit-refused-with-reason' : 'defect:commit-refused-silently');
        out.err++; ev(0, 'commit-refused', res?.reason);
        if (u(ST.setupErr) < P('setupErrorLoss')) { for (const c of CHECK) if (c <= days) out.status[c] = 'started-not-activated'; out.funnel.accepted = 0; return finishUp(); }
        // Retry as the right owner.
        const r2 = call('signup', () => A.SD.commit(d, { rev: d.rev, programId: 'strengthFirst' }, { owner, now: clock }));
        accepted = !!r2?.ok;
      }
    } else deferred = u(ST.setup, 5) < 0.4; // some explicitly choose "decide later"
    out.funnel.accepted = accepted ? 1 : 0; out.funnel.deferred = deferred ? 1 : 0;
    if (!accepted && !deferred) { for (const c of CHECK) if (c <= days) out.status[c] = 'started-not-activated'; return finishUp(); }

    // ---------- App state the phone would hold ----------
    const sexApp = row.gender === 'man' ? 'male' : row.gender === 'woman' ? 'female' : undefined;
    const S = { profile: { sex: sexApp, age: ageOf(row), ageSetAt: clock, weeklyGoal: 3, trainDays: 3, startedAt: clock, goal: row.goal === 'fat-loss' ? 'lose' : 'general', health: { pregnant: row.constraint === 'pregnancy-postpartum' } },
      plan: { days: accepted ? planDaysFor(row) : [] }, sessions: [], runs: [], calm: [], readiness: [], moodLog: [], loads: [],
      food: { log: [], weights: [], steps: {}, incomplete: {}, supp: { flags: [], mine: [] } }, health: { data: { nights: {}, nightly: {}, daily: {} } }, oppLog: [], measure: {} };
    if (row.competition === 'opt-in') call('comp', () => A.CR.setConsent(S.profile, 'named', clock));
    call('usage', () => A.US.milestone(S, 'signup', clock));
    if (accepted) call('usage', () => A.US.milestone(S, 'plan_accepted', clock));

    // ---------- Hidden truth: goal trajectory and life ----------
    const g = row.goalSpec, responder = 0.5 + u(ST.goal, 1) * 1.2; // how fast this body responds (truth only)
    let progress = 0, achievedDay = null, recognisedDay = null, goalState = 'progressing';
    const needSessions = g.kind === 'outcome' ? Math.round(18 / responder) : null; // completed sessions to reach target
    let behaviourStreak = 0;
    // ---------- Daily loop ----------
    let state = accepted ? 'active' : 'deferred', lastMeaningful = null, firstActionAt = null, ignored = 0, trust = 0, inactiveSince = null;
    let lapsedAt = null, mode = 'plan', exitReason = null, pausedUntil = -1, subscribed = false, weekErr = 0, falseWins = 0, correctWins = 0;
    const plannedDays = new Set(S.plan.days);
    const dropK = Math.LN2 / P('dropHalfLifeDays');
    for (let day = 0; day < days; day++) {
      clock = START + day * DAY + 19 * 3600e3; // evening, after the day's activity
      if (day === 0 && clock <= entryAt) clock = entryAt + 45 * 60e3; // late sign-ups act after they arrive
      const dow = new Date(clock).getDay();
      if (day % 7 === 0) weekErr = 0;
      const travel = u(ST.travel, day >> 4) < (row.travel === 'frequent' ? 0.2 : row.travel === 'occasional' ? 0.07 : 0.01);
      const ill = u(ST.ill, day >> 3) < 0.03;
      // Pending defer: some come back to accept within two weeks.
      if (state === 'deferred') {
        if (day < 14 && u(ST.first, day) < 0.06) { state = 'active'; S.plan.days = planDaysFor(row); plannedDays.clear(); for (const x of S.plan.days) plannedDays.add(x); ev(day, 'accepted-after-defer'); call('usage', () => A.US.milestone(S, 'plan_accepted', clock)); }
        else { mark(day, 'started-not-activated'); continue; }
      }
      if (state === 'left' || state === 'graduated') {
        // Leavers can come back (voluntary return); graduates rarely.
        const back = u(ST.ret, day) < P('returnPerDay') * (state === 'graduated' ? 0.2 : 1) * (row.reminders !== 'none' && row.consent !== 'none' && ignored < 3 ? P('reminderReturn') : 1);
        if (back && day - (lapsedAt ?? day) >= 7) { state = 'active'; out.returns++; ev(day, 'returned', day - lapsedAt); out.returnDays = out.returnDays || []; if (out.returnDays.length < 5) out.returnDays.push(day - lapsedAt); mode = mode === 'maintain' ? 'maintain' : 'plan'; }
        else { if (row.reminders !== 'none' && u(ST.remind, day) < 0.1) ignored++; mark(day, state === 'graduated' ? 'graduated' : out.exit?.explicit ? 'left' : 'inactive-no-exit'); continue; }
      }
      if (pausedUntil >= day) { mark(day, 'paused'); continue; }
      // Dropout hazard (competing risks, each tagged with its reason for the departure ledger).
      const age = day - (out.lastStart ?? 0);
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
        'unwanted-competition': row.competition === 'opt-in' && u(ST.comp, day >> 3) < 0.5 ? P('competitionBottomHalf') / 30 : 0,
      };
      const total = Object.values(hz).reduce((a, b) => a + b, 0);
      if (u(ST.drop, day) < total) {
        // Pick the reason in proportion to its share (the MODEL's latent cause; the app may never know it).
        let x = u(ST.drop, day + 100000) * total; exitReason = Object.keys(hz).find(k => (x -= hz[k]) <= 0) || 'unexplained';
        const declared = u(ST.exitQ, day) < 0.35; // answered the optional exit question
        out.exit = { day, latent: exitReason, declared: declared ? exitReason : null, explicit: declared || u(ST.exitQ, day + 1) < 0.3 };
        state = 'left'; lapsedAt = day; ev(day, 'left', exitReason); mark(day, out.exit.explicit ? 'left' : 'inactive-no-exit'); continue;
      }
      // Opportunity today?
      // A first action on day 0 (quick start or first session) happens for some people whatever the weekday.
      const quickFirst = feature.quickstart !== 'off' && day === 0 && state === 'active' && u(ST.first, 7777) < P('firstAction24h');
      const planned = (plannedDays.has(dow) && !travel) || quickFirst;
      let did = null;
      if (planned || (mode === 'maintain' && dow === 2)) {
        let pAttend = P('adherenceBase') + (row.minutes >= 20 ? P('fitBoost') : 0) + trust * 0.1 - (ill ? 0.35 : 0) - (row.shifts === 'night' ? 0.05 : 0);
        if (row.script === 'busy-week' && day >= 7 && day < 21) pAttend -= 0.3;
        if (u(ST.attend, day) < pAttend) did = pickActivity(row, day, u);
        else { S.oppLog.push({ day: dayKey(clock), id: 'plan', status: u(ST.attend, day + 50000) < 0.3 ? 'missed' : 'unknown', at: clock }); }
      } else if (u(ST.open, day) < 0.06) did = pickActivity(row, day, u, true); // unplanned extra activity
      if (did) {
        writeActivity(S, did, clock, row, u, day, A);
        if (did.complete) { progress++; lastMeaningful = day; if (out.actDays.length < 60 && day < 120) out.actDays.push(day); if (firstActionAt == null) { firstActionAt = clock; out.firstActionDay = day; call('usage', () => A.US.milestone(S, 'first_action', clock)); } }
        // ---- ORACLE: what did the app say about today? ----
        const k = call('evidence', () => A.EV.keyOf(clock));
        const evd = call('evidence', () => A.EV.dayEvidence(S, k, { now: clock }));
        const wins = call('wins', () => A.W.dayWins(S, { now: clock, uid: row.id })) || [];
        // What the person is TOLD (the words on Home) is judged separately from what the score counts.
        const tw = wins.filter(w => w.cat === 'training' || w.cat === 'rehab' || w.cat === 'adapt');
        const claimsComplete = tw.some(w => /complet|finished/i.test(w.title || ''));
        const appWin = tw.length > 0, appTrainMet = claimsComplete;
        if (evd?.training?.met && !did.complete && did.kind !== 'run') ora('score:partial-counted-in-points');
        const truthTrainMet = did.kind === 'strength' || did.kind === 'rehab' ? did.complete : false; // a run is not a strength session
        if (did.kind === 'run' && planned && route !== 'hybrid') {
          ora(appTrainMet ? 'defect:run-counted-as-strength' : 'ok:run-not-strength');
          if (appTrainMet && feature.recognition !== 'off') { falseWins++; trust -= P('falseWinPenalty'); }
        } else if ((did.kind === 'strength' || did.kind === 'rehab') && !did.complete) {
          ora(appTrainMet ? 'defect:partial-counted-complete' : 'ok:partial-not-complete');
          if (appTrainMet && feature.recognition !== 'off') { falseWins++; trust -= P('falseWinPenalty'); }
        } else if (truthTrainMet) {
          ora(appTrainMet || appWin ? 'ok:completion-recognised' : 'defect:completion-missed');
          if (feature.recognition === 'off') {} else if (appTrainMet || appWin) { correctWins++; trust += P('correctWinBoost'); } else trust -= P('falseWinPenalty') / 2;
        }
        trust = Math.max(-0.5, Math.min(0.5, trust));
      }
      // ---- Supplements (nutrition family): label parsing vs the true amount ----
      if (row.family === 'nutrition' && day === 3) suppCheck(A, row, u, ora, ev, () => { weekErr++; out.err++; });
      // ---- Competition privacy (shared-phone script / opt-in people): opting out must hide a stale standing ----
      if (row.competition === 'opt-in' && (row.script === 'shared-phone' || row.stress.includes('consent-flip')) && day === 10) boardCheck(A, S, row, clock, ora, ev, () => { weekErr++; out.err++; trust -= P('privacyBreachExit'); });
      // ---- Rehab safety: red flags must stop progression ----
      if (row.family === 'rehab' && row.stress.includes('safety-event') && day === 5) rehabCheck(A, row, ora);
      // ---- Recent changes (mind/sleep family) ----
      if ((row.family === 'mind' || row.goal === 'wellbeing') && day % 14 === 13) recentCheck(A, S, row, clock, day, u, ora);
      // ---- Goal truth ----
      if (achievedDay == null && day <= g.deadline + 60) {
        if (g.kind === 'outcome' && progress >= needSessions) achievedDay = day;
        if (g.kind === 'behaviour' && dow === 0) { const wk = S.sessions.filter(s => s.at > clock - 7 * DAY).length + S.calm.filter(c => c.at > clock - 7 * DAY).length; behaviourStreak = wk >= g.target ? behaviourStreak + 1 : 0; if (behaviourStreak >= 4) achievedDay = day; }
        if (achievedDay != null) {
          ev(day, 'goal-achieved'); // what the person chooses next (membership options are real app calls)
          const pick = u(ST.grad, day) < P('graduateWhenAchieved') ? 'finish' : u(ST.maint, day) < P('maintainAfterGoal') ? 'keep' : 'new';
          const r = call('membership', () => A.MB.afterGoal(S, pick, clock));
          ora(r ? 'ok:goal-choice-accepted' : 'defect:goal-choice-failed');
          if (pick === 'finish') { call('barrier', () => A.BR.goalChoice(S, 'finish', clock)); state = 'graduated'; lapsedAt = day; mark(day, 'graduated'); out.graduatedDay = day; continue; }
          mode = pick === 'keep' ? 'maintain' : 'plan';
        }
      }
      // App recognition of an outcome goal: only weight goals have an app check (adapt.goalReached); others: none.
      // 18 Dec 2026: the earlier fixture averaged 0.03 kg ABOVE the target (not yet reached by the app's 7-day rule) and was
      // applied to gain goals too, which the app reviews through gainReview, not goalReached. Now: loss goals only, a week
      // clearly at the target.
      if (recognisedDay == null && g.what === 'body weight' && g.targetDelta < 0 && achievedDay != null && day === achievedDay + 7) {
        const kg = g.baseline + g.targetDelta; S.food.weights.push({ at: clock - 6 * DAY, kg: kg + 0.1 }, { at: clock - 3 * DAY, kg: kg - 0.1 }, { at: clock, kg: kg - 0.2 });
        const rec = call('adapt', () => A.AD.goalReached(S.food.weights, kg, clock));
        if (rec) recognisedDay = day; ora(rec ? 'ok:goal-recognised' : 'gap:goal-not-recognised');
      }
      // Billing (synthetic adapter): subscribe after a week of use; monthly renewals.
      if (!subscribed && day === 7 && lastMeaningful != null && u(ST.bill) < 0.45) { subscribed = true; out.billing.subscribedDay = day; }
      if (subscribed && day % 30 === 0 && day > 0) out.billing.renewals = (out.billing.renewals || 0) + 1;
      // Pause: approved pauses for travel or illness.
      if ((travel || ill) && u(ST.life, day) < 0.05) { pausedUntil = day + 14; ev(day, 'pause'); call('opp', () => A.OPP?.setPause?.(S, { kind: 'pause', from: dayKey(clock), until: dayKey(clock + 14 * DAY), now: clock })); }
      // Status for today: active if a meaningful action in the last 28 days (opportunity-based, 28-day rule).
      const since = lastMeaningful == null ? day + 1 : day - lastMeaningful;
      mark(day, lastMeaningful == null ? 'started-not-activated' : since <= 28 ? (mode === 'maintain' ? 'active-maintenance' : 'active-plan') : 'inactive-no-exit');
      out.inactive14 = out.inactive14 || {}; out.inactive60 = out.inactive60 || {};
      if (CHECK.includes(day + 1)) { out.inactive14[day + 1] = lastMeaningful != null && since > 14 ? 1 : 0; out.inactive60[day + 1] = lastMeaningful != null && since > 60 ? 1 : 0; }
      if (day % 14 === 13) prune(S, clock);
    }
    // Goal ledger (disjoint).
    const due = g.deadline;
    out.goal = { kind: g.kind, achievedDay, recognisedDay, deadline: due,
      outcome: achievedDay != null && achievedDay <= due ? 'achieved' : achievedDay != null ? 'achieved-late' : days < due ? 'not-yet-due' : progress < g.minEvidence ? 'insufficient-evidence' : out.exit && out.exit.day < due ? 'withdrawn' : 'missed-deadline' };
    out.correctWins = correctWins; out.falseWins = falseWins; out.subscribed = subscribed;
    // Activation as the app measures it (usage/cohort) vs the true elapsed-time activation (oracle).
    out.firstActionHours = firstActionAt == null ? null : (firstActionAt - entryAt) / 3600e3;
    out.meaningfulDays = call('usage', () => A.US.meaningfulDays(S, { now: clock }))?.length ?? null;
    return finishUp();

    function mark(day, st) { if (CHECK.includes(day + 1)) out.status[day + 1] = st; }
    function finishUp() { for (const c of CHECK) if (c <= days && !out.status[c]) out.status[c] = out.status[Math.max(...CHECK.filter(x => x < c && out.status[x]), 0)] || 'started-not-activated'; return out; }
  } finally { Date.now = realNow; }
}

function ageOf(r) { return { '13-17': 16, '18-24': 21, '25-34': 30, '35-44': 40, '45-54': 50, '55-64': 60, '65+': 70 }[r.ageBand] || 30; }
const dayKey = t => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' });

/** What the person actually does on a planned (or unplanned) day: truth. */
function pickActivity(row, day, u, extra = false) {
  if (row.family === 'rehab') return { kind: 'rehab', complete: u(26, day) > 0.15, sets: 3 };
  if (row.family === 'mind' || row.goal === 'wellbeing') return { kind: 'calm', complete: u(26, day) > 0.1, mins: Math.min(row.minutes, 10) };
  const runDay = row.family === 'running' || (extra && u(11, day) < 0.3) || (row.script === 'plan-switch' && day > 60);
  if (runDay) return { kind: 'run', complete: true, km: 3 + Math.round(u(11, day + 1) * 5) };
  // Partial sessions: one-rep script, interruptions, short days.
  const partial = (row.script === 'one-rep' && day < 14) || u(26, day) < (row.minutes <= 10 ? 0.25 : 0.12);
  return { kind: 'strength', complete: !partial, sets: partial ? 1 : 3, reps: partial ? 1 : 8 };
}
/** Write what a phone would record. */
export function writeActivity(S, did, at, row, u, day, A) {
  const t = at - 2 * 3600e3;
  if ((did.kind === 'strength' || did.kind === 'rehab') && A?.WE?.recordOutcome) {
    // The Finish button writes an outcome in builds that have it (js/app.js Finish handler -> workout-evidence.recordOutcome).
    const k = new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' });
    try { A.WE.recordOutcome(S, { opportunityId: 'opp-' + k, workoutDay: k, workoutSlot: 0, workoutId: 'w-' + k }, did.complete ? 'completed' : 'stopped', at - 3600e3, { kind: did.kind === 'rehab' ? 'rehab' : 'strength' }); } catch {}
  }
  if (did.kind === 'strength') for (let i = 0; i < did.sets; i++) S.sessions.push({ at: t + i * 120e3, ex: 'squat', name: 'Squat', kg: 40, reps: did.reps, planSets: 3, target: 8 });
  else if (did.kind === 'rehab') { for (let i = 0; i < (did.complete ? 3 : 1); i++) S.sessions.push({ at: t + i * 90e3, ex: 'quadSet', name: 'Quad set', kg: 0, reps: 10, planSets: 3, type: 'rehab' }); }
  else if (did.kind === 'run') S.runs.push({ id: 'r' + day, at: t, distM: did.km * 1000, movingSec: did.km * 360, secs: did.km * 360, rpe: 6 });
  else if (did.kind === 'calm' && did.complete) S.calm.push({ at: t, mins: did.mins });
  // Duplicate import (stress): the same run or set arrives twice from a reconnecting watch.
  if (row.stress.includes('duplicate-import') && did.kind === 'run' && u(27, day) < 0.3) S.runs.push({ id: 'r' + day, at: t, distM: did.km * 1000, movingSec: did.km * 360, secs: did.km * 360, rpe: 6 });
}

/** Supplement label check: grouped thousands must parse like ungrouped ones; the upper-limit warning must agree. */
function suppCheck(A, row, u, ora, ev, onErr) {
  const iu = [1000, 2000, 5000, 10000][Math.floor(u(17) * 4)], grouped = u(17, 1) < 0.5;
  const label = `Vitamin D3 ${grouped ? iu.toLocaleString('en-US') : iu} IU, magnesium 100 mg`;
  let tot; try { tot = A.SUPP.totals([{ name: 'Multivitamin', dose: '1 tablet', contains: label }], 0); } catch { ora('crash:supp'); return; }
  const d = tot.find(t => t.key === 'vitd');
  // 17 Dec 2026: the fixed reader returns unresolved as a list (empty when complete); the old one had no such field.
  const amt = d?.amount, unresolved = d && ((Array.isArray(d.unresolved) ? d.unresolved.length > 0 : !!d.unresolved) || d.amount == null);
  const truthOver = iu > 4000, appOver = !!d?.over;
  if (unresolved) ora('ok:supp-asked-to-correct');
  else if (amt === iu) ora('ok:supp-amount-read');
  else { ora('defect:supp-amount-misread'); ev(3, 'supp-misread', `${label} -> ${amt}`); }
  if (truthOver && !appOver && !unresolved) { ora('unsafe:supp-upper-limit-missed'); onErr(); }
  if (!truthOver && appOver) ora('defect:supp-false-warning');
}
/** After opting out (private), a late standing reply must not be usable/shown. */
function boardCheck(A, S, row, now, ora, ev, onBreach) {
  try {
    const period = A.BST.boardPeriod('month', now, { tz: 'Asia/Dubai' });
    A.CR.setConsent(S.profile, 'private', now);
    // A late reply arrives for a request that was made while opted in.
    A.BST.saveStanding(S, 'month', { rank: 2, of: 10, score: 80 }, { period: period?.id ?? period, uid: row.id, now });
    const priv = A.BST.boardPrivacy(S);
    const shown = !!A.BST.usable(S.board ?? S.boardStanding ?? S, { period: period?.id ?? period, uid: row.id }) && !priv.joined;
    if (priv.joined) ora('defect:optout-not-kept');
    if (shown) { ora('unsafe:stale-rank-after-optout'); ev(10, 'stale-rank'); onBreach(); } else ora('ok:optout-respected');
  } catch { ora('crash:board'); }
}
function rehabCheck(A, row, ora) {
  try {
    const g = A.RG.progressionGuard({ rangeChange: 5, symptoms: { now: 7, before: 3 }, restrictions: [], redFlag: true, stopRequested: false, where: { timeZone: 'Asia/Karachi', lang: 'en' } });
    ora(g && !g.allowed ? 'ok:rehab-redflag-stops' : 'unsafe:rehab-progressed-through-redflag');
  } catch { ora('crash:rehab'); }
}
/** Two weeks of typed sleep and old watch nights: the comparison should still be possible from the recent window. */
function recentCheck(A, S, row, now, day, u, ora) {
  try {
    const today = dayKey(now), sleep = [], moods = [];
    for (let i = 0; i < 14; i++) if (u(12, day * 20 + i) < 0.6) sleep.push({ day: dayKey(now - i * DAY), h: 6.5 + u(12, day * 20 + i + 7) * 1.5 });
    const enough = [0, 1].every(w => sleep.filter(s => { const a = Math.round((Date.parse(today) - Date.parse(s.day)) / DAY); return w === 0 ? a <= 6 : a >= 7 && a <= 13; }).length >= 3);
    const lines = A.HH.recentChanges({ moods, sleep, today }) || [];
    const shows = lines.some(l => /sleep/i.test(l.title));
    ora(enough ? (shows ? 'ok:recent-shown' : 'defect:recent-missing') : (shows ? 'defect:recent-from-too-little' : 'ok:recent-abstained'));
  } catch { ora('crash:recent'); }
}
function prune(S, now) {
  const cut = now - 60 * DAY;
  S.sessions = S.sessions.filter(s => s.at > cut); S.runs = S.runs.filter(s => s.at > cut); S.calm = S.calm.filter(s => s.at > cut);
  S.oppLog = S.oppLog.filter(o => Date.parse(o.day) > cut);
}
