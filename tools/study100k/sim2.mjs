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
import { U, h32 } from '../study3y/rng.mjs';
import { param } from './model.mjs';
import { writeSession, readBack, pairedWeek, recognition, ledger, capabilities, dayKey, EVALUATOR_VERSION } from './evaluator.mjs';

const DAY = 864e5;
export const START = Date.parse('2027-01-04T00:00:00+04:00'); // a Monday; day 0 = entry
export const CHECK = [1, 3, 7, 14, 30, 60, 90, 180, 365, 730, 1095];
// Life streams (same for every behaviour seed, every build, every assumption set).
const LF = { entry: 1, travel: 2, ill: 3, goal: 4, busy: 5, steps: 6, dup: 7 };
// Behaviour streams.
const BS = { start: 1, setup: 2, setupErr: 3, first: 4, attend: 5, drop: 6, ret: 8, open: 9, kind: 10, km: 11, goal: 13, exitQ: 14, bill: 15, survey: 16, maint: 20, grad: 21, remind: 22, comp: 23, pause: 24, defer: 25, extra: 26, ack: 27 };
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
    let behaviourStreak = 0;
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
      if (pausedUntil >= day) { weekly(day, dow); continue; }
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
        out.exit = { day, latent: reason, declared: declared ? reason : null, explicit };
        state = 'left'; lapsedAt = day; E(day, 'left', { explicit, reason, declared: declared ? reason : null }); weekly(day, dow); continue;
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
        const done = doActivity(S, A, did, clock, row, day, L, B, disputed, out, ora, tr);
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
      if (achievedDay == null && day <= g.deadline + 60) {
        if (g.kind === 'outcome' && progress >= needSessions) achievedDay = day;
        if (g.kind === 'behaviour' && SIMULATED_BEHAVIOUR.has(g.what) && dow === 0) {
          // Behaviour goals count the person's real finished actions this week (truth), not the app's records.
          const wk = out.acts.filter(a => a > day - 7).length; behaviourStreak = wk >= g.target ? behaviourStreak + 1 : 0; if (behaviourStreak >= 4) achievedDay = day;
        }
        if (achievedDay != null) {
          E(day, 'goal');
          const pick = B(BS.grad, day) < P('graduateWhenAchieved') ? 'finish' : B(BS.maint, day) < P('maintainAfterGoal') ? 'keep' : 'new';
          const r = call('goal transitions', () => A.MB.afterGoal(S, pick, clock)); tr('goal transitions', !!r);
          ora(r ? 'ok:goal-choice-accepted' : 'defect:goal-choice-failed');
          if (pick === 'finish') { call('barrier', () => A.BR.goalChoice(S, 'finish', clock)); state = 'graduated'; lapsedAt = day; E(day, 'graduate'); out.graduatedDay = day; weekly(day, dow); continue; }
          mode = pick === 'keep' ? 'maintain' : 'plan'; E(day, mode === 'maintain' ? 'maintain' : 'plan');
        }
      }
      if (recognisedDay == null && g.what === 'body weight' && g.targetDelta < 0 && achievedDay != null && day === achievedDay + 7) {
        const kg = g.baseline + g.targetDelta; S.food.weights.push({ at: clock - 6 * DAY, kg: kg + 0.1 }, { at: clock - 3 * DAY, kg: kg - 0.1 }, { at: clock, kg: kg - 0.2 });
        const rec = call('goal recognition', () => A.AD.goalReached(S.food.weights, kg, clock)); tr('goal recognition', !!rec);
        if (rec) recognisedDay = day; ora(rec ? 'ok:goal-recognised' : 'gap:goal-not-recognised');
      }
      if (!subscribed && day === 7 && lastMeaningful != null && B(BS.bill) < 0.45) { subscribed = true; out.billing.subscribedDay = day; }
      if (subscribed && day % 30 === 0 && day > 0) out.billing.renewals = (out.billing.renewals || 0) + 1;
      if ((travel || ill) && B(BS.pause, day) < 0.05) { pausedUntil = day + 14; E(day, 'pause', { until: day + 14 }); call('opp', () => A.OPP?.setPause?.(S, { kind: 'pause', from: dayKey(clock), until: dayKey(clock + 14 * DAY), now: clock })); }
      // A known sync gap (stress: late sync): suppresses false churn while records may still arrive.
      if (row.stress.includes('late-sync') && day % 60 === 59) E(day, 'syncgap', { until: day + 3 });
      weekly(day, dow);
      if (!noPrune && day % 14 === 13) prune(S, clock);
    }
    // §9A.5: a behaviour target above the plan's weekly opportunities is an unsuitable initial target (generator /
    // goal definition), not an app failure. Recorded as the goal barrier; the outcome itself is never forced.
    const barrier = g.kind === 'behaviour' && g.target > (S.plan.days.length || 0) ? 'unsuitable-initial-target' : null;
    out.goal = { kind: g.kind, what: g.what, achievedDay, recognisedDay, deadline: g.deadline, target: g.target ?? null, opportunities: S.plan.days.length, barrier,
      outcome: g.kind === 'behaviour' && !SIMULATED_BEHAVIOUR.has(g.what) ? 'not-simulated' : achievedDay != null && achievedDay <= g.deadline ? 'achieved' : achievedDay != null ? 'achieved-late' : days < g.deadline ? 'not-yet-due' : progress < g.minEvidence ? 'insufficient-evidence' : out.exit && out.exit.day < g.deadline ? 'withdrawn' : 'missed-deadline' };
    out.correctWins = correctWins; out.falseWins = falseWins; out.missedWins = missedWins; out.subscribed = subscribed;
    out.firstActionHours = firstActionAt == null ? null : (firstActionAt - entryAt) / 3600e3;
    // The app's own count over the last 60 days (records older than 60 days are pruned for bounded memory; a count over
    // all history would depend on pruning, which the day-by-day reference check showed).
    out.meaningfulDays60 = call('usage', () => (A.US.meaningfulDays(S, { now: clock }) || []).filter(k => Date.parse(k) > clock - 60 * DAY).length) ?? null;
    return finish();

    // Sunday evening: this week's points from the build's own weekScore, with and without the disputed sets.
    function weekly(day, dow) {
      if (dow !== 0 || day < 6) return;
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
  } finally { Date.now = realNow; }

  function finish() {
    const st = ledger(events, CHECK.filter(c => c <= days));
    out.status = st.status;
    out.s14 = ledger(events, CHECK.filter(c => c <= days), { inactiveAfter: 14 }).status;
    out.s60 = ledger(events, CHECK.filter(c => c <= days), { inactiveAfter: 60 }).status;
    out.life = { everLeft: st.everLeft, exits: st.exits, explicitExits: st.explicitExits, returner: st.returner, returnEvents: st.returnEvents };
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
function doActivity(S, A, did, at, row, day, L, B, disputed, out, ora, tr) {
  const parts = [], t0 = at - 2 * 3600e3;
  const one = (x, start, slotKey) => {
    if (x.kind === 'run') {
      const w = writeSession(S, A, { kind: 'run', start, km: x.km, sets: 1 });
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
    const w = writeSession(S, A, { kind: x.kind, start, sets, planSets, status, key: h32(row.seed, day, slotKey), adjusted: x.outcome === 'adjusted' });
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
  for (const k of Object.keys(S.food.steps)) if (Date.parse(k) < cut) delete S.food.steps[k];
}
