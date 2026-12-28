// study100k evaluator v2 (18 Dec 2026, owner's brief §9A). The pieces of the simulator that MEASURE the app, kept
// apart from the behaviour model so each can be tested on its own against frozen builds:
//   1. writeSession/readBack   save a session the way the phone does (js/worklog.js workoutStamp + js/workout-evidence.js
//                               recordOutcome) and read it back through the build's own session reader (js/evidence.js
//                               sessionIndex). A rejected write is reported, never replaced by a fake success.
//   2. scoreWeek/pairedWeek    weekly points straight from the build's js/leaderboard.js weekScore(), with and without
//                               the disputed training eligibility (sets of sessions that were not finished), all else equal.
//   3. affected-population counters live in analyze.mjs (people, person-weeks and events counted separately).
//   4. recognition()           what the app said (dayWins) against what the person really did, in both directions.
//   6. TRACE                   which department decisions actually executed through a real module.
//   7. ledger()                lifecycle status from ordered events, one status per person per checkpoint.
//   8. exitLedger()            (2.1.0) the full history: every exit episode (explicit, silent, membership cancelled), every
//                               return, graduations and explicit goal events. Earlier exits stay after a return.
//   9. goalPlan/goalTruthCount (2.1.0) which manifest goals js/goalrecord.js can judge, and the truth the app is judged against.
// Nothing here decides how a simulated person behaves (that is model.mjs) and nothing here re-implements an app rule.
import { h32 } from '../study3y/rng.mjs';

export const EVALUATOR_VERSION = '2.2.0'; // 19 Dec 2026 (follow-up brief phase 10): 2.2.0 adds the follow-up probes (followup.mjs, record field `fu`) and the separated outcome classes; every 2.1.2 field is unchanged (proved by the paired smoke run in docs/review/followup-2026-12-19/study.md; 2.1.2 outputs are reproduced by the 74e95c67 tools). 19 Dec 2026: 2.1.2 habit truth follows goalrecord (sessions; only fully paused weeks rest). 2.1.1: behaviour truth on every Sunday (away days too). 2.1.0 (18 Dec, v300 phase 6): event ledger, goalrecord.js, runs in S.runs
export const SCHEMA_VERSION = 3;
const DAY = 864e5;

/** What a build can do. Older builds lack the outcome writer and the session reader: that is recorded, not faked. */
export function capabilities(A) {
  const sc = A.LB?.SCORING;
  return {
    stamp: typeof A.WL?.workoutStamp === 'function',
    outcomeApi: typeof A.WE?.recordOutcome === 'function',
    sessionReader: typeof A.EV?.sessionIndex === 'function',
    weekScore: typeof A.LB?.weekScore === 'function',
    rules: sc ? ['v1', 'v2'] : ['v1'],
    scoring: sc ? { current: sc.current, proposed: sc.proposed, v2From: sc.v2From } : null,
    trainingWin: typeof A.W?.trainingWin === 'function',
    goalRecord: typeof A.GR?.goalStatus === 'function' && typeof A.GR?.recognise === 'function',
    awards: typeof A.AW?.proposeAwards === 'function',
  };
}

/**
 * The phone's own stamp for a workout that starts at `start` (js/worklog.js workoutStamp: intended day and am/pm slot
 * in the phone's time zone, frozen at the start). The stamp draws 16 random bytes for its id; here they come from a
 * deterministic adapter keyed by (key) so a replay gives the same ids. Labelled adapter: it replaces only the random
 * source, not the function.
 */
export function stamp(A, start, key) {
  if (typeof A.WL?.workoutStamp !== 'function') return null;
  const g = globalThis.crypto, orig = g.getRandomValues;
  g.getRandomValues = arr => { for (let i = 0; i < arr.length; i++) arr[i] = h32(key >>> 0, 0x57A3, i) & 255; return arr; };
  try { const id = A.WL.workoutStamp({ start }); return id && id.workoutId ? id : null; } finally { g.getRandomValues = orig; }
}

/** Expected reader outcome for a written finish status (js/evidence.js OUTCOME_OF). */
const READ_AS = { completed: ['completed', 'completed-adjusted'], stopped: ['stopped'], partial: ['partial'], interrupted: ['interrupted'], 'safety-stop': ['safety-stop'], rescheduled: ['rescheduled'] };

/**
 * Save one session as the phone would. s = { kind: 'strength'|'rehab'|'run'|'calm', start, sets, planSets, status,
 * key, km, mins, adjusted }. Returns { kind, id, day, sets:[at...], write: 'ok'|'rejected'|'unavailable'|'n/a', rec }.
 * - strength / rehab: stamped sets (js/app.js activeStamp spreads the stamp into every set), then the Finish handler's
 *   recordOutcome(S, identity, status, now, { kind }) (js/app.js ~8061). Rehab adds the session check-in (pain during the
 *   exercises) only when the session was done; a safety stop pauses the programme ('Session stopped').
 * - run: written by js/run-ui.js only when finished: one guided set { ex:'run', kind:'run', km }.
 * - calm: js/calm.js pushes { at, minutes, planned, early } when the practice ends (aborted when the breath part was cut).
 */
export function writeSession(S, A, s) {
  const out = { kind: s.kind, id: null, day: null, sets: [], write: 'n/a', rec: null };
  const end = s.start + Math.max(1, s.sets || 1) * 120e3;
  if (s.kind === 'strength' || s.kind === 'rehab') {
    const id = stamp(A, s.start, s.key);
    if (id) { out.id = id.workoutId; out.day = id.workoutDay; out.slot = id.workoutSlot; }
    S.sessions ||= [];
    for (let i = 0; i < s.sets; i++) {
      // 2.1.0: a strength goal's top sets carry the person's true load and reps (s.kg, s.reps); otherwise 40 kg x 8 as before.
      const set = { ...(id || {}), at: s.start + (i + 1) * 120e3, ex: s.kind === 'rehab' ? 'quadSet' : 'squat', name: s.kind === 'rehab' ? 'Quad set' : 'Squat', reps: s.kind === 'rehab' ? 10 : s.reps ?? 8, kg: s.kind === 'rehab' ? 0 : s.kg ?? 40, manual: true, planSets: s.planSets, target: s.reps ?? 8 };
      S.sessions.push(set); out.sets.push(set.at);
    }
    if (s.kind === 'rehab') {
      S.rehab ||= { active: { checkins: [] } }; S.rehab.active ||= { checkins: [] }; S.rehab.active.checkins ||= [];
      if (s.status === 'completed') S.rehab.active.checkins.push({ at: end, during: 2, after: 2, nextMorning: null });
      if (s.status === 'safety-stop') S.rehab.active.paused = { at: end, where: 'Session stopped' };
    }
    // status null: the app wrote no finish record (an interrupted session: the app was closed).
    if (s.status == null) out.write = 'none';
    else if (!id) out.write = A.WE?.recordOutcome ? 'rejected' : 'unavailable';
    else if (typeof A.WE?.recordOutcome !== 'function') out.write = 'unavailable';
    else {
      let rec = null; try { rec = A.WE.recordOutcome(S, id, s.status, end, { kind: s.kind, ...(s.adjusted ? { adjusted: true } : {}) }); } catch { rec = null; }
      out.rec = rec; out.write = rec ? 'ok' : 'rejected';
    }
  } else if (s.kind === 'run') {
    // 2.1.0: js/hybrid-ui.js saveRun writes the run record to S.runs AND a guided set to S.sessions (v2.0 wrote only the
    // set, so no 5 km goal could ever be judged). Pace: the person's true 5 km pace when known (s.fiveK seconds), else
    // 6:30 per km [J, model]. best['5k'] exists only for runs of 5 km or more, as the run summary would give.
    const secs = Math.round((s.fiveK ? s.fiveK / 5 : 390) * s.km);
    S.runs ||= []; S.runs.push({ id: 'r' + (s.key >>> 0).toString(36), at: end, title: 'Run', source: 'gps', private: true, distM: s.km * 1000, movingSec: secs, elapsedSec: secs, pauses: 0, best: s.km >= 5 ? { '5k': Math.round(s.fiveK || 390 * 5) } : {} });
    S.sessions ||= []; const set = { at: end, ex: 'run', name: 'Run', reps: 0, secs, good: 0, guided: true, kind: 'run', km: s.km };
    S.sessions.push(set); out.sets.push(set.at); out.day = dayKey(end);
  } else if (s.kind === 'calm') {
    S.calm ||= []; const early = s.status !== 'completed';
    S.calm.push({ at: end, goal: 'calm', minutes: early ? 1 : s.mins, planned: s.mins, early, ...(early ? { aborted: true } : {}) });
    out.day = dayKey(end);
  }
  return out;
}

/** Read the written session back through the build's own reader. Returns { read, day, outcome, rev, match }. */
export function readBack(A, S, w, expectStatus, now) {
  if (typeof A.EV?.sessionIndex !== 'function') return { read: 'unavailable' };
  if (!w.id) return { read: 'no-id' };
  let idx; try { idx = A.EV.sessionIndex(S, w.day, w.day, { now }); } catch (e) { return { read: 'crash', error: String(e?.message || e) }; }
  const x = (idx[w.day] || []).find(q => q.id === w.id);
  if (!x) return { read: 'missing' };
  const want = READ_AS[expectStatus] || [expectStatus];
  return { read: 'ok', day: x.day, outcome: x.outcome, rev: x.rev, sets: x.sets, match: x.day === w.day && want.includes(x.outcome) && (w.write !== 'ok' || x.rev === w.rec.rev) };
}

/** Weekly score straight from the build. rule 'v1' works on every build; 'v2' only where SCORING exists. */
export function scoreWeek(A, S, ws, now, rule = 'v1') {
  if (rule !== 'v1' && !A.LB?.SCORING) return null;
  const r = A.LB?.SCORING ? A.LB.weekScore(S, ws, now, { rule }) : A.LB.weekScore(S, ws, now);
  return r ? { score: r.score, train: r.parts?.train ?? null, trainDays: r.trainDays ?? null, target: r.target ?? null } : null;
}
/**
 * Paired replay for one week: identical records except that the sets of sessions the person did NOT finish (truth,
 * kept by the simulator in `disputed`, a Set of set times) are removed. Everything else (steps, meals, check-ins,
 * calm, other sessions, the frozen weekly target) is untouched, so any difference is the disputed eligibility alone.
 */
export function pairedWeek(A, S, ws, now, disputed, rules = ['v1']) {
  const out = {};
  const S2 = disputed && disputed.size ? { ...S, sessions: (S.sessions || []).filter(s => !disputed.has(s.at)) } : S;
  for (const r of rules) {
    const a = scoreWeek(A, S, ws, now, r); if (!a) continue;
    const b = S2 === S ? a : scoreWeek(A, S2, ws, now, r);
    out[r] = { score: a.score, train: a.train, scoreNo: b.score, trainNo: b.train, days: a.trainDays, daysNo: b.trainDays, target: a.target };
  }
  return out;
}

/**
 * What the app said about one day's training (dayWins), judged against the truth. truth = { kind, outcome } where
 * outcome is the real one ('completed', 'adjusted', 'stopped', 'partial', 'interrupted', 'safety-stop'). Returns
 * { generated, visible, claimsComplete, acknowledged, cls } with cls one of TP (real completion praised as complete),
 * FN (missed win), FP (false praise: incomplete called complete), TN (incomplete, not called complete).
 */
export function recognition(A, S, now, uid, truth) {
  let wins = [];
  try { wins = A.W.dayWins(S, { now, uid }) || []; } catch { return { crash: true }; }
  const tw = wins.filter(w => ['training', 'rehab', 'adapt', 'mind'].includes(w.cat));
  const top = typeof A.W.winsLine === 'function' ? (A.W.winsLine(wins).top || []) : wins.slice(0, 3);
  const claims = tw.some(w => /complet|finished|did today's rehab|took time for a calm/i.test(w.title || ''));
  const done = truth.outcome === 'completed' || truth.outcome === 'adjusted';
  let cls = done ? (claims ? 'TP' : 'FN') : (claims ? 'FP' : 'TN');
  if (/^run/.test(truth.kind)) {
    // A run is recognised as a run. Calling it the planned (strength) session is false praise unless a real strength
    // session was finished the same day (a hybrid day has two valid sessions).
    const planClaim = tw.some(w => /planned session|replacement session/i.test(w.title || ''));
    const ran = tw.some(w => /\brun\b|\bruns\b|km/i.test(`${w.title || ''} ${w.why || ''}`));
    cls = planClaim && !truth.strengthDone ? 'FP' : ran ? 'TP' : 'FN';
  }
  return { generated: tw.length > 0, visible: tw.some(w => top.includes(w)), claimsComplete: claims, cls, titles: tw.map(w => w.title).slice(0, 2) };
}

/* ---------- 5. Labelled supplement-label fixtures ---------- */
// case: positive (a true amount exists and must be read), negative (no vitamin D at all), unmeasurable (no unit: no
// true amount exists, so the app's answer is recorded but never scored).
export const SUPP_FIXTURES = [
  { case: 'positive', label: 'Vitamin D3 5,000 IU', iu: 5000 },
  { case: 'positive', label: 'Vitamin D3 1000 IU, magnesium 100 mg', iu: 1000 },
  { case: 'negative', label: 'Magnesium 200 mg', iu: null },
  { case: 'unmeasurable', label: 'Vitamin D3 5000', iu: null },
];
/** Judge the app's vitamin D reading (a js/supplements.js totals() row or undefined) against a labelled fixture. */
export function judgeSupp(f, d) {
  if (f.case === 'unmeasurable') return 'not-scored';
  const asked = d && ((Array.isArray(d.unresolved) ? d.unresolved.length > 0 : !!d.unresolved) || d.amount == null);
  if (f.case === 'negative') return !d || !d.amount ? 'agree' : 'false-amount';
  return asked ? 'asked' : d?.amount === f.iu ? 'agree' : 'misread';
}

/* ---------- 6. Department tracing ---------- */
// reference: 'oracle' = an independent expected value written in this evaluator; 'unit-tests' = only the app's own
// unit tests check it; 'none' = no independent reference. injected = the input is fixture data, not a measurement.
export const DEPARTMENTS = [
  { dept: 'training recognition', module: 'evidence.sessionIndex + wins.dayWins', reference: 'oracle', injected: true, task: 'finished vs unfinished sessions' },
  { dept: 'competition scoring', module: 'leaderboard.weekScore', reference: 'oracle', injected: true, task: 'weekly training points with and without unfinished sessions' },
  { dept: 'awards', module: 'awards.proposeAwards', reference: 'oracle', injected: true, task: 'monthly prize proposal in synthetic communities' },
  { dept: 'session write/read', module: 'worklog.workoutStamp + workout-evidence.recordOutcome', reference: 'oracle', injected: true, task: 'write then read back the same outcome' },
  { dept: 'sign-up', module: 'signup-draft', reference: 'oracle', injected: true, task: 'missing required answer detected; commit by owner' },
  { dept: 'supplement safety', module: 'supplements.totals', reference: 'oracle', injected: true, task: 'label amount read; upper-limit warning' },
  { dept: 'competition privacy', module: 'comprules + boardstate', reference: 'oracle', injected: true, task: 'no stale rank after opting out' },
  { dept: 'rehab safety', module: 'rehab-guard.progressionGuard', reference: 'oracle', injected: true, task: 'red flag stops progression' },
  { dept: 'sleep/mind recent changes', module: 'healthhub.recentChanges', reference: 'oracle', injected: true, task: 'abstain with too little data' },
  // 2.1.0: goals are judged by js/goalrecord.js goalStatus (weight, strength, 5 km, training and calm habits) against the
  // person's true trajectory; recognition is goalrecord.recognise with visible:true only when the person opened Home.
  { dept: 'goal recognition', module: 'goalrecord.goalStatus + recognise', reference: 'oracle', injected: true, task: 'app goal state vs the true trajectory (weight, strength, 5 km, training and calm habits)' },
  { dept: 'age gate', module: 'aigate.isAdult', reference: 'oracle', injected: true, task: 'under-13 blocked' },
  { dept: 'goal transitions', module: 'membership.afterGoal', reference: 'oracle', injected: true, task: 'finish / keep / new goal accepted' },
  { dept: 'wearables (duplicates)', module: 'evidence.sessionIndex', reference: 'oracle', injected: true, task: 'a watch copy of a run or set counts once' },
  // Not exercised by this study (no deterministic path through the journey model; their own unit tests exist).
  { dept: 'memory', module: 'remember.js', reference: 'unit-tests', injected: false, task: 'not exercised' },
  { dept: 'cycle', module: 'cycle*.js', reference: 'unit-tests', injected: false, task: 'not exercised' },
  { dept: 'skin and hair', module: 'skin*.js / hair*.js', reference: 'unit-tests', injected: false, task: 'not exercised (a photo stub cannot validate detection)' },
  { dept: 'longevity', module: 'longevity*.js', reference: 'unit-tests', injected: false, task: 'not exercised' },
  { dept: 'blood work', module: 'bloodread.js / labs.js', reference: 'unit-tests', injected: false, task: 'not exercised' },
  { dept: 'food photos', module: 'photo*.js', reference: 'none', injected: false, task: 'not exercised (needs a real image model)' },
  { dept: '3D replay', module: 'lab3d / skeleton3d', reference: 'none', injected: false, task: 'not exercised (camera accuracy is outside a journey simulation)' },
];

/* ---------- 7. Lifecycle ledger from ordered events ---------- */
// Event: [day, type, extra]. Types: start, accept, defer, act (a meaningful action), left ({ explicit, reason, declared,
// cancel }), return, graduate, pause ({ until }), maintain, plan, syncgap ({ until }), error, and the explicit goal
// events goal (reached, truth), goal-withdrawn, goal-paused, goal-resumed, goal-recognised. Days are elapsed days from
// entry (day 0). A checkpoint c covers days 0..c-1 ("day 30" = the state at the end of the 30th day).
// Precedence (first match wins; exhaustive and disjoint): unknown (observation error) > never-started >
// started-not-activated (no meaningful action ever) > graduated > membership-cancelled (seen by the synthetic billing
// adapter) > programme-stopped (the person told the app they stopped) > approved pause > active (returning within
// RETURNING_DAYS of a return, else maintenance or on plan; last meaningful action within the inactivity window) >
// sync-delayed (known sync gap) > inactive-unknown-reason. [J] Inactivity is first assignable `inactiveAfter` days after
// the last meaningful action (predeclared 28; 14 and 60 as sensitivities). 18 Dec 2026 (2.1.0): 'left' is split into
// membership-cancelled and programme-stopped (a stopped programme is never a cancelled membership), 'active-returning'
// is new, the sync gap is 'sync-delayed' (was 'unknown') and silence is 'inactive-unknown-reason' (was 'inactive-no-exit').
// "Ever exited", returns, payment and goal outcome are separate dimensions (exitLedger), not statuses.
export const STATUSES = ['unknown', 'never-started', 'started-not-activated', 'graduated', 'membership-cancelled', 'programme-stopped', 'paused', 'active-returning', 'active-maintenance', 'active-plan', 'sync-delayed', 'inactive-unknown-reason'];
export const ACTIVE_STATUSES = new Set(['active-returning', 'active-maintenance', 'active-plan']);
export const RETURNING_DAYS = 28; // [J] "returning" for the first 4 weeks after coming back (same window as inactivity)
/**
 * Status at each checkpoint, exactly one per person (precedence = STATUSES order, which is also how conflicts on the
 * same day resolve), plus the full history (exitLedger) and the 2.0 summary fields kept for compatibility.
 * An approved pause or a known sync gap suppresses inactivity (no false churn).
 */
export function ledger(events, checkpoints, { inactiveAfter = 28, returningDays = RETURNING_DAYS } = {}) {
  const ev = [...events].sort((a, b) => a[0] - b[0]);
  const status = {};
  for (const c of checkpoints) {
    let started = false, acts = 0, last = null, state = 'none', mode = 'plan', pauseUntil = -1, gapUntil = -1, error = false, cancelled = false, back = null;
    for (const [d, t, x] of ev) {
      if (d >= c) break;
      if (t === 'start') started = true;
      else if (t === 'act') { acts++; last = d; if (state === 'none') state = 'active'; }
      // Only what the app (or the billing adapter) can see changes the status. A silent leaver stays as they were until
      // the inactivity rule fires; a cancelled membership is seen by billing even when the person said nothing.
      else if (t === 'left') { if (x?.cancel) { state = 'stopped'; cancelled = true; } else if (x?.explicit) { state = 'stopped'; cancelled = false; } }
      else if (t === 'return') { if (state === 'stopped' || state === 'graduated') state = 'active'; cancelled = false; back = d; }
      else if (t === 'graduate') state = 'graduated';
      else if (t === 'pause') pauseUntil = x?.until ?? d;
      else if (t === 'maintain') mode = 'maintain';
      else if (t === 'plan') mode = 'plan';
      else if (t === 'syncgap') gapUntil = x?.until ?? d;
      else if (t === 'error') error = true;
    }
    const today = c - 1;
    let s;
    if (error) s = 'unknown';
    else if (!started) s = 'never-started';
    else if (!acts) s = 'started-not-activated';
    else if (state === 'graduated') s = 'graduated';
    else if (state === 'stopped') s = cancelled ? 'membership-cancelled' : 'programme-stopped';
    else if (pauseUntil >= today) s = 'paused';
    else if (today - last <= inactiveAfter) s = back != null && today - back < returningDays ? 'active-returning' : mode === 'maintain' ? 'active-maintenance' : 'active-plan';
    else if (gapUntil >= today) s = 'sync-delayed';
    else s = 'inactive-unknown-reason';
    status[c] = s;
  }
  const h = exitLedger(ev);
  return { status, history: h, everLeft: h.exitEpisodes > 0, exits: h.exitEpisodes, explicitExits: h.explicitExits,
    returner: h.returnEpisodes > 0, returnEvents: h.returnEpisodes, declaredReasons: h.exits.filter(e => e.declared).map(e => e.declared),
    modelReasons: h.exits.map(e => e.latent).filter(Boolean) };
}

/* ---------- 8. The full exit / return history (2.1.0) ---------- */
// v2.0 kept only the LAST exit (out.exit was overwritten), so an explicit exit followed by a return and a later silent
// exit disappeared, and the goal outcome called a silent exit "withdrawn". Here every episode is kept in order.
// Episode kinds: 'membership-cancelled' (synthetic billing adapter), 'programme-stopped' (the person told the app),
// 'silent' (no word: the app only ever sees inactivity). told = the person told the app (a cancelled membership can be
// seen by billing without a word to the app). declared = the reason the person gave (or null = unknown);
// latent = the MODEL's reason, never shown as a finding. A return records what it ended ('after') and the gap in days.
export function exitLedger(events) {
  const ev = [...events].sort((a, b) => a[0] - b[0]);
  const exits = [], returns = [], graduations = [], goalEvents = [];
  let lastEnd = null;
  for (const [d, t, x] of ev) {
    if (t === 'left') {
      const kind = x?.cancel ? 'membership-cancelled' : x?.explicit ? 'programme-stopped' : 'silent';
      exits.push({ day: d, kind, explicit: kind !== 'silent', told: !!x?.explicit, declared: x?.declared ?? null, latent: x?.reason ?? null });
      lastEnd = { day: d, kind };
    } else if (t === 'graduate') { graduations.push(d); lastEnd = { day: d, kind: 'graduated' }; }
    else if (t === 'return') { returns.push({ day: d, after: lastEnd?.kind ?? 'unknown', gap: lastEnd ? d - lastEnd.day : x?.gap ?? null }); lastEnd = null; }
    else if (t === 'goal') goalEvents.push({ day: d, type: 'reached' });
    else if (typeof t === 'string' && t.startsWith('goal-')) goalEvents.push({ day: d, type: t.slice(5) });
  }
  const explicit = exits.filter(e => e.explicit), latest = exits.at(-1) || null;
  return { exits, returns, graduations, goalEvents,
    exitEpisodes: exits.length, explicitExits: explicit.length, silentExits: exits.length - explicit.length,
    cancelExits: exits.filter(e => e.kind === 'membership-cancelled').length, stopExits: exits.filter(e => e.kind === 'programme-stopped').length,
    declaredExits: exits.filter(e => e.declared).length, unknownReasonExits: exits.filter(e => !e.declared).length,
    firstExit: exits[0] || null, latestExit: latest, everExplicit: explicit.length > 0,
    // An explicit exit that a later silent exit would hide from a last-exit-only report.
    explicitHiddenByLaterSilent: explicit.length > 0 && !!latest && !latest.explicit,
    returnEpisodes: returns.length, timesToReturn: returns.map(r => r.gap),
    goalWithdrawn: goalEvents.some(g => g.type === 'withdrawn') };
}

/* ---------- 9. Goals through js/goalrecord.js (2.1.0) ---------- */
// Which manifest goals the app can judge from real records, and how. 'supported' goals are created in goalrecord.js and
// judged with goalStatus against the person's true trajectory. Everything else is reported as not simulated, with the
// reason, never as achieved or missed. No clinical outcome is invented: a pain-free range needs a clinical measurement.
export const GOAL_SUPPORT = {
  'body weight': { support: 'supported', kind: 'weight', note: 'goalrecord weight goal from the profile (fromProfile): 7-day average of 3+ weigh-ins' },
  'squat estimated 1RM': { support: 'supported', kind: 'strength', note: 'goalrecord strength goal: squat load for 5-8 reps (target = estimated 1RM / (1 + 5/30), Epley; rounded up to 0.5 kg)' },
  '5 km time': { support: 'supported', kind: 'run5k', note: 'goalrecord 5 km goal: an eligible outdoor run of 5 km or more with a 5 km split' },
  'planned sessions a week': { support: 'supported', kind: 'habit', habit: 'training', note: 'goalrecord training habit: finished sessions (strength, rehab, runs) per week, 4 weeks in a row' },
  'quiet breaks a week': { support: 'supported', kind: 'habit', habit: 'calm', note: 'goalrecord calm habit: days with a finished calm practice per week, 4 weeks in a row' },
  'pain-free range': { support: 'not-simulated', kind: null, note: 'clinical measurement (guided range check); not simulated so no clinical outcome is invented' },
  'countermovement jump': { support: 'not-simulated', kind: null, note: 'Performance Lab retest: goalrecord has no jump goal and the journey model does not simulate retests' },
  'logged meal days a week': { support: 'not-simulated', kind: null, note: 'goalrecord nutrition habit exists, but the journey model does not simulate food logging' },
  'planned health actions a week': { support: 'not-simulated', kind: null, note: 'no goalrecord habit for longevity actions and the journey model does not simulate them' },
  'routine days a week': { support: 'not-simulated', kind: null, note: 'no goalrecord habit for skin and hair routines and the journey model does not simulate them' },
  'cycle check-in weeks': { support: 'not-simulated', kind: null, note: 'no goalrecord habit for cycle check-ins and the journey model does not simulate them' },
};
export const HABIT_WEEKS = 4; // the journey model's own rule (4 weeks in a row at target), unchanged from 2.0
// Epley B. Poundage chart. Boyd Epley Workout, 1985: 1RM = load x (1 + reps/30), so a 5-rep load = 1RM / (1 + 5/30).
const kgFor5 = e1rm => e1rm / (1 + 5 / 30);
const up05 = kg => Math.ceil(kg * 2) / 2;
/** The goalrecord spec for one manifest goal, or { support, note } when the app cannot judge it in this study. */
export function goalPlan(row, { start, deadline, tz = 'Asia/Dubai' } = {}) {
  const g = row.goalSpec, s = GOAL_SUPPORT[g.what] || { support: 'not-simulated', kind: null, note: 'unknown goal' };
  if (s.support !== 'supported') return { ...s, spec: null };
  const base = { start, deadline, tz, source: 'client' };
  if (s.kind === 'weight') return { ...s, spec: null, profile: { goal: g.targetDelta < 0 ? 'lose' : 'gain', goalKg: g.baseline + g.targetDelta, goalDate: deadline, weight: g.baseline } };
  if (s.kind === 'strength') return { ...s, spec: { ...base, kind: 'strength', ex: 'squat', reps: 5, repMax: 8, baseline: Math.floor(kgFor5(g.baseline) * 2) / 2, target: up05(kgFor5(g.baseline + g.targetDelta)), units: 'kg' }, load: e => kgFor5(e) };
  if (s.kind === 'run5k') return { ...s, spec: { ...base, kind: 'run5k', protocol: 'outdoor', baseline: g.baseline, target: g.baseline + g.targetDelta, units: 's' } };
  return { ...s, spec: { ...base, kind: 'habit', habit: s.habit, target: g.target, weeks: HABIT_WEEKS, units: s.habit === 'calm' ? 'quiet breaks' : 'sessions' } };
}
/** Truth for a behaviour goal: days in the 7 days up to `day` with a finished action OF THE GOAL'S KIND. v2.0 counted
 *  every meaningful action, so a run counted toward "quiet breaks". acts = { training: [days], calm: [days] }. */
export function goalTruthCount(acts, what, day) {
  // 2.1.2: sessions for training (one entry per finished session, as js/goalrecord.js counts), days for calm.
  const inWeek = a => a > day - 7 && a <= day;
  if (what === 'planned sessions a week') return (acts.training || []).filter(inWeek).length;
  return new Set((what === 'quiet breaks a week' ? acts.calm || [] : []).filter(inWeek)).size;
}
/** Truth against the app for one goal at the horizon: TP / FP (app says reached, truth not) / FN / TN. */
export const goalClass = (truthReached, appReached) => (truthReached ? (appReached ? 'TP' : 'FN') : appReached ? 'FP' : 'TN');

// Asia/Dubai is UTC+4 all year (no daylight saving), so the local day is plain arithmetic (Intl is 20x slower here).
export const dayKey = t => new Date(t + 4 * 3600e3).toISOString().slice(0, 10);
export { DAY };
