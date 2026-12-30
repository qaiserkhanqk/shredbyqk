// Satisfaction and retention measurement (brief §8, 15 Dec 2026). Local first: counts stay on the phone unless the
// member turns on "Share usage counts with Shred" (linked to the account, so not anonymous; renamed 17 Dec 2026) (S.prefs.shareUsage, off by default). What is counted is how often
// a screen was opened or a card answered, never what was logged, never health values, never free text.
// Pure; tests/usage.test.mjs. Definitions and the experiment plan: docs/home-wins/measurement.md.
import { keyOf, addDays } from './evidence.js';
import { eligibleActions, firstEligibleAction, actionDays } from './firstaction.js';
import { launchFlag } from './launch-flags.js';
import { goalStatuses } from './goalrecord.js';
import { pauseOn, latestGoalAt, exitState } from './opportunity.js';
import { allowed as askAllowed } from './askbudget.js'; // the one shared allowance for optional questions
// 18 Dec 2026 (R2): the usageEvents launch switch. Off: nothing new is counted (track, homeVisit, milestone and
// quickStart do nothing), so nothing new can reach an upload. Default on = the behaviour before the switch.
const counting = () => launchFlag('usageEvents');

// v2 (17 Dec 2026, UX & retention brief): visible Home visits apart from renders, lifecycle milestones, meaningful
// action days derived from real records, and uploads only from the day sharing was turned on.
// v3 (17 Dec 2026, brief §1B privacy): shareable counts are kept apart from the private ones, per consent period. A
// period ("epoch") starts at the exact moment sharing is turned on, for the account that turned it on; only things
// counted after that moment, under that account, go into it. Turning sharing off throws away what was not sent;
// turning it on again starts a new period. So a board_open one minute before opting in on the same day never enters
// an upload, a clock moved back before the opt-in is not counted, another account never inherits the counts, and two
// phones never overwrite each other (each consent period has its own random id).
// v4 (17 Dec 2026, brief §5): visits and wins count only when seen; lifecycle events kept separately. Both
// changes landed the same night, so the combined version is 4.
export const MEASURE_VERSION = 4;
export const KEEP_DAYS = 60;                 // [J] local counts kept for two months
export const FEEDBACK_GAP_DAYS = 14;         // [J] at most one "Was this useful?" every 14 days (brief §8 budget)
export const FEEDBACK_SETTLE_DAYS = 3;       // [J] never in someone's first 3 days
export const KINDS = Object.freeze(['home_visit', 'home_open', 'score_open', 'wins_open', 'win_celebrated', 'board_open', 'board_join', 'board_leave', 'feedback_yes', 'feedback_no', 'feedback_skip']);
export const SURFACES = Object.freeze(['home_wins', 'home_score', 'board']);
// The brief's list (§8). A private note may be added; it stays on the phone and is never counted or uploaded.
export const REASONS = Object.freeze(['Too hard', 'Too easy', 'Score looks wrong', 'Confusing', 'Too many reminders', 'Technical problem']);

export const consented = S => S?.prefs?.shareUsage === true;
const measureOf = S => { const m = (S.measure ||= { v: MEASURE_VERSION, days: {}, sent: {} }); m.days ||= {}; return m; };
const randomId = () => { try { const a = new Uint32Array(2); globalThis.crypto.getRandomValues(a); return a[0].toString(36) + a[1].toString(36); } catch { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36); } };
/** The current consent period for shareable counts, or null. An older phone that had sharing on with no period gets
 *  one starting now for its own account (S.ownerUid): nothing counted before this version is ever uploaded. */
function shareOf(S, now) {
  const m = measureOf(S);
  if (!consented(S)) return null;
  if (!m.share && now != null) m.share = { epoch: randomId(), uid: S.ownerUid || null, from: now, days: {}, sent: {} };
  return m.share || null;
}
/** Turn sharing on or off. uid: the account that agreed. Uploads start from this moment (earlier local history never
 *  leaves the phone); turning it off discards anything not yet sent; turning it on again is a new consent period. */
export function setSharing(S, on, now = Date.now(), { uid = S.ownerUid || null } = {}) {
  const p = (S.prefs ||= {}), m = measureOf(S);
  if (on) {
    if (p.shareUsage === true && m.share && m.share.uid === (uid || null)) return true; // already on for this account
    p.shareUsage = true; p.shareUsageAt = now;
    m.share = { epoch: randomId(), uid: uid || null, from: now, days: {}, sent: {} };
  } else { p.shareUsage = false; delete p.shareUsageAt; m.share = null; m.sent = {}; }
  return p.shareUsage;
}
/** The signed-in account changed (sign-out passes null). Sharing belongs to the account that agreed: anything else
 *  ends it, and the new account has to choose for itself. */
export function accountChanged(S, uid) {
  const m = S.measure?.share;
  if (!consented(S) || !m) return consented(S);
  if (m.uid == null) { if (uid && (!S.ownerUid || S.ownerUid === uid)) m.uid = uid; return true; } // agreed signed out: the owner's
  if (m.uid !== (uid || null)) setSharing(S, false);
  return consented(S);
}

/* Lifecycle events (17 Dec 2026, owner's brief §5B): each recorded once, first time wins, so a retry, a double tap or a
 * second phone never moves or doubles it. Existing names are kept; what each one means is in
 * docs/launch/analytics-dictionary.md. Before 17 Dec 2026 'signup' and 'onboarding_done' were written together when the
 * plan was committed, so abandonment could only be seen as "neither"; now 'signup' is the start of sign-up and the
 * steps in between are their own events.
 *   first_start         first eligible start: sign-up begun or a quick start, whichever came first (cohort day 0)
 *   signup              sign-up begun ("Make my plan")            quick_start      temporary start (a quick-start session)
 *   route_selected      a route chosen                            draft_saved      the sign-up draft first saved
 *   preview_shown       the plan preview shown                    deferred         "Decide later" chosen deliberately
 *   onboarding_done     sign-up finished                          plan_accepted    a plan accepted (sign-up or quick start)
 *   second_opportunity  the first visible Home visit on a later calendar day than first_start
 *   goal_complete       outcome: a programme run to its end       exit             voluntary exit: the member stopped their programme
 * first_action (first completed action) and maintenance are not written here: they are derived from the records
 * (lifecycle()), so they are the same on every phone and after offline retries. 'first_action' stays a valid name
 * for older rows. */
export const MILESTONES = Object.freeze(['first_visit', 'first_start', 'signup', 'quick_start', 'route_selected', 'draft_saved', 'preview_shown', 'deferred', 'onboarding_done', 'plan_accepted', 'first_action', 'second_opportunity', 'goal_complete', 'exit']);
const STARTS = ['signup', 'quick_start'];
export function milestone(S, name, now = Date.now()) {
  if (!MILESTONES.includes(name) || !Number.isFinite(now) || !counting()) return false;
  const m = (S.measure ||= { v: MEASURE_VERSION, days: {}, sent: {} }); m.milestones ||= {};
  if (STARTS.includes(name) && m.milestones.first_start == null) m.milestones.first_start = now;
  if (m.milestones[name] != null) return false;
  m.milestones[name] = now; return true;
}

/* Quick start (owner's brief, 17 Dec 2026): one shared record for strength, easy movement, a quiet break and the meal
 * shortcut, with or without a programme. The quick_start milestone once (first wins) and the first time each kind was
 * used. Choosing is not doing: nothing here is a session, a meaningful day or a win. Local only (never uploaded). */
export const QUICK_KINDS = Object.freeze(['strength', 'move', 'quiet', 'meal']);
export function quickStart(S, kind, now = Date.now()) {
  if (!QUICK_KINDS.includes(kind) || !counting()) return false;
  milestone(S, 'quick_start', now);
  const q = (S.measure.quickStart ||= {});
  if (q[kind] != null) return false;
  q[kind] = now; return true;
}

/** A visible Home visit: Home on screen and the app in front. Call it once Home has been presented (presenceGate
 *  below), never from a render: background renders, opening Progress and timer refreshes are not visits. A second
 *  presentation within 5 minutes is the same visit. Returns today's visit count. */
export const VISIT_GAP_MS = 5 * 60e3; // [J]
export function homeVisit(S, { now = Date.now(), visible = true, tz } = {}) {
  if (!counting()) return 0;
  const m = (S.measure ||= { v: MEASURE_VERSION, days: {}, sent: {} }), day = keyOf(now, tz);
  if (!visible || (m.lastVisit && now - m.lastVisit < VISIT_GAP_MS && now >= m.lastVisit)) return m.days[day]?.home_visit || 0;
  m.lastVisit = now;
  const fs = m.milestones?.first_start;
  if (fs != null && day > keyOf(fs, tz)) milestone(S, 'second_opportunity', now);
  return track(S, 'home_visit', { now, tz });
}

/**
 * Presentation gate (17 Dec 2026): something counts as seen (a Home visit, a win celebrated) only once it has been in
 * front of the person: the app visible AND the screen showing, for at least dwellMs, or announced to a screen reader
 * from a visible live region. Renders alone never mark anything. env = { visible(), shown(), later(fn, ms) -> handle,
 * cancel(handle) }. offer(key, onSeen) waits for presentation (offering the same key again, as a re-render does, keeps
 * the one wait); nudge() re-checks after a screen switch or a visibility change; drop() forgets the offer (celebrations
 * turned off, a new day, nothing to celebrate any more). onSeen runs at most once per offer.
 */
export const PRESENT_DWELL_MS = 600; // [J] long enough to have been on screen, shorter than a glance at Home
export function presenceGate(env, { dwellMs = PRESENT_DWELL_MS } = {}) {
  let pending = null, timer = null;
  const stop = () => { if (timer != null) { env.cancel?.(timer); timer = null; } };
  const fire = () => { const p = pending; pending = null; stop(); try { p?.onSeen(); } catch { /* counting never breaks the screen */ } };
  const arm = () => {
    stop(); if (!pending || !(env.visible() && env.shown())) return;
    const key = pending.key;
    timer = env.later(() => { timer = null; if (pending?.key === key && env.visible() && env.shown()) fire(); }, dwellMs);
  };
  return {
    offer(key, onSeen) { if (pending?.key === key) { pending.onSeen = onSeen; if (timer == null) arm(); return; } pending = { key, onSeen }; arm(); },
    // 18 Dec 2026: a nudge (tab tap, app back in front) while the dwell is already running keeps it running; restarting
    // it on every nudge could postpone a seen celebration indefinitely.
    nudge() { if (timer != null && pending && env.visible() && env.shown()) return; arm(); },
    announced(key) { if (pending?.key === key && env.visible() && env.shown()) fire(); },
    drop(key) { if (key == null || pending?.key === key) { pending = null; stop(); } },
    get pending() { return pending?.key ?? null; },
  };
}

/** Days with a meaningful action: an eligible completed action (js/firstaction.js eligibleActions: a valid completed
 *  session, a finished class, an easy-movement timer run to its end, a genuine meal log, a finished calm break or a
 *  completed rehab session). Page views, leaderboard views, notifications, route choices and wearable imports alone
 *  never count. Derived from the records, so it is the same on every phone and after offline retries.
 *  18 Dec 2026 (V300 audit, Phase 3): one selector for acquisition success, first_action, meaningful days and the
 *  cohort report, so they reconcile. Deleted sets no longer count here (they already did not in sessionDays) and a
 *  safety-stopped session is not an action [J]. Returns sorted day keys; nothing about what was done. */
export function meaningfulDays(S, { now = Date.now(), tz } = {}) { return actionDays(S, { now, tz }); }

/**
 * The member's lifecycle as timestamps (ms) or null, for the cohort report. first_action is the earliest meaningful
 * record at or after first_start (records made before the start, such as a restored backup, are not a first action).
 * maintenance [J]: meaningful actions in at least 3 of the 4 weeks from day 28 to day 55 after first_start; null until
 * that window has ended, false when it ended without.
 */
export const MAINTAIN = Object.freeze({ fromDay: 28, weeks: 4, need: 3 }); // [J]
const daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
export function lifecycle(S, { now = Date.now(), tz } = {}) {
  const ms = S.measure?.milestones || {};
  const start = Number.isFinite(ms.first_start) ? ms.first_start : (STARTS.map(k => ms[k]).filter(Number.isFinite).sort((a, b) => a - b)[0] ?? null);
  // 23 Dec 2026 (Codex regression brief, Phase 7): the weeks below are counted on each action's intended day (the
  // day js/firstaction.js gives it), not the clock time of its last set. A workout meant for Sunday that ended at
  // 00:20 on Monday was counted in Monday's week, which could turn two active weeks into the three that qualify.
  const actDays = eligibleActions(S, { now, tz }).map(a => a.day), first = start == null ? null : firstEligibleAction(S, { since: start, now, tz })?.at ?? null;
  let maintenance = null;
  if (start != null) {
    const d0 = keyOf(start, tz), from = addDays(d0, MAINTAIN.fromDay), end = addDays(d0, MAINTAIN.fromDay + MAINTAIN.weeks * 7 - 1);
    if (keyOf(now, tz) > end) maintenance = new Set(actDays.filter(k => k >= from && k <= end).map(k => Math.floor(daysBetween(from, k) / 7))).size >= MAINTAIN.need;
  }
  const pick = k => (Number.isFinite(ms[k]) ? ms[k] : null);
  return {
    first_start: start, signup: pick('signup'), quick_start: pick('quick_start'), route_selected: pick('route_selected'), draft_saved: pick('draft_saved'),
    preview_shown: pick('preview_shown'), deferred: pick('deferred'), onboarding_done: pick('onboarding_done'), plan_accepted: pick('plan_accepted'),
    first_action: first, second_opportunity: pick('second_opportunity'), goal_complete: pick('goal_complete'), maintenance, exit: pick('exit'),
  };
}
/** Coming back (18 Dec 2026, audit brief Phase 4): days between the previous meaningful day and today, when today has a
 *  meaningful action; otherwise null. Derived from the records, never from app opens. */
export function returnGap(S, { now = Date.now(), tz } = {}) {
  const days = meaningfulDays(S, { now, tz }), t = keyOf(now, tz);
  if (days.length < 2 || days[days.length - 1] !== t) return null;
  return daysBetween(days[days.length - 2], t);
}
/* ---------- Reporting states (audit brief Phase 4, 18 Dec 2026) ----------
   Wherever the app reports where a member is (the cohort report, the coach's client card), it uses one of these and
   says what it is based on. Silence alone is never read as a cancellation, an exit or dissatisfaction: a member with
   nothing recorded is "inactive, reason unknown", and when their data is not reaching us it is "sync missing or late".
   Cancellation comes only from a billing record; an exit only from the member's own explicit action. A goal reached and
   finished by choice is a graduation, reported apart from churn. */
// 20 Dec 2026 (QK decision A, pre-launch brief): four after-goal states are kept apart internally.
//   maintenance  chose to keep a routine after reaching the goal (unchanged)
//   graduated    reached the goal and finished by choice, with no meaningful activity since (a success, not churn)
//   reactivated  finished, then resumed MEANINGFUL activity (a completed workout, meal, class, move, calm or rehab
//                session after the finish day). Opening the app, a sync or a visit never counts (js/firstaction.js).
//                Lapses back to graduated after REPORT_RULES.inactiveDays with nothing recorded: never "inactive".
//   new-goal     set a new goal after a finish (new-goal activation), for REPORT_RULES.returningDays after setting it.
// None is a failure state, and none is shown to the member as one: they are for the coach and the cohort report.
export const REPORT_STATES = Object.freeze(['active-coaching', 'maintenance', 'approved-pause', 'returning', 'programme-stopped', 'goal-achieved',
  'graduated', 'reactivated', 'new-goal', 'membership-cancelled', 'membership-ended', 'service-exit', 'inactive-unknown', 'sync-missing']);
export const REPORT_LABELS = Object.freeze({
  'active-coaching': 'Active coaching', maintenance: 'Maintenance', 'approved-pause': 'Paused by agreement', returning: 'Returning',
  'programme-stopped': 'Programme stopped', 'goal-achieved': 'Goal achieved', graduated: 'Graduated', 'membership-cancelled': 'Membership cancelled', 'membership-ended': 'Membership ended',
  'service-exit': 'Left the service', 'inactive-unknown': 'Inactive, reason unknown', 'sync-missing': 'Sync missing or late',
  reactivated: 'Active again after finishing', 'new-goal': 'Started a new goal',
});
/** Churn is a cancellation or an explicit exit, nothing else. Graduation is a success; silence is unknown. A membership
 *  that ended (28 Dec 2026) is reported apart: billing does not say why. */
export const CHURN_STATES = Object.freeze(['membership-cancelled', 'service-exit']);
export const REPORT_RULES = Object.freeze({
  inactiveDays: 14,   // [J] nothing meaningful for 2 weeks: inactive (same as js/barrier.js returnGapDays), never "left"
  returnGapDays: 7,   // [J] back after a week or more with nothing recorded (js/homecontext.js RETURN_DAYS)
  returningDays: 14,  // [J] reported as returning for 2 weeks after coming back
  syncLateDays: 3,    // [J] expected data not received for 3 days: late (same as js/dash.js QUIET_DAYS)
});
/**
 * One reporting state from facts. f = { now, membership ('active'|'paused'|'cancelled'|'ended'|null, billing only),
 *   serviceExitAt (ms, the member's explicit exit), returnedAfterExit (they came back since: js/opportunity.js exitState), pause ({ kind: 'pause'|'finished' } active today, or null),
 *   programmeStopped (bool, stopped by the member), goalAchieved (bool, current revision), goalChoice (their answer
 *   after reaching it), lastActiveDays (days since the last meaningful day, or null), returnedAfterDays (the gap before
 *   the most recent active spell, when that spell began at most returningDays ago), returnedDaysAgo,
 *   sync ({ expected, lastAt }), activeAfterFinishDays (meaningful days after the finish day, or null),
 *   newGoalDaysAgo (days since a goal set after a finish, or null) }
 * Returns { state, label, basis }.
 */
export function reportState(f = {}) {
  const R = REPORT_RULES, out = (state, basis) => ({ state, label: REPORT_LABELS[state], basis });
  if (f.membership === 'cancelled') return out('membership-cancelled', 'billing record');
  if (Number.isFinite(f.serviceExitAt) && !f.returnedAfterExit) return out('service-exit', 'the member left the service');
  // 28 Dec 2026 (audit, part 2): a meal after the membership ended read as "active coaching".
  if (f.membership === 'ended') return out('membership-ended', 'billing record, reason not recorded');
  const choice = f.goalChoice || null, finished = f.pause?.kind === 'finished' || choice === 'finish';
  // 20 Dec 2026 (decision A): meaningful activity after the finish day, within inactiveDays, is reactivation.
  const resumed = finished && Number.isFinite(f.activeAfterFinishDays) && f.lastActiveDays != null && f.lastActiveDays < R.inactiveDays;
  if (resumed) return out('reactivated', `finished, then active again on ${f.activeAfterFinishDays} day${f.activeAfterFinishDays === 1 ? '' : 's'}`);
  // 28 Dec 2026 (audit, part 2): graduation needs goal evidence. Choosing "finish" alone is a stop, with the plan kept.
  if (finished && f.goalAchieved) return out('graduated', 'goal reached, finished by choice');
  if (finished) return out('programme-stopped', 'finished by choice, no goal evidence');
  if (f.programmeStopped) return out('programme-stopped', 'stopped by the member');
  if (f.pause?.kind === 'pause' || choice === 'pause' || f.membership === 'paused') return out('approved-pause', f.membership === 'paused' ? 'billing record' : 'pause chosen by the member');
  if (Number.isFinite(f.newGoalDaysAgo) && f.newGoalDaysAgo < R.returningDays) return out('new-goal', 'new goal set after finishing');
  if (f.goalAchieved && !choice) return out('goal-achieved', 'goal evidence');
  if (['keep', 'routine', 'less'].includes(choice)) return out('maintenance', 'chosen after reaching the goal');
  const quiet = f.lastActiveDays == null || f.lastActiveDays >= R.syncLateDays;
  const late = !!f.sync?.expected && (!Number.isFinite(f.sync.lastAt) || (f.now - f.sync.lastAt) / 864e5 >= R.syncLateDays);
  if (quiet && late) return out('sync-missing', f.sync.lastAt ? 'no data received recently' : 'no data received yet');
  if (Number.isFinite(f.returnedAfterDays) && f.returnedAfterDays >= R.returnGapDays && (f.returnedDaysAgo ?? 0) < R.returningDays) return out('returning', `back after ${f.returnedAfterDays} days`);
  if (f.lastActiveDays == null || f.lastActiveDays >= R.inactiveDays) return out('inactive-unknown', f.lastActiveDays == null ? 'nothing recorded yet' : `nothing recorded for ${f.lastActiveDays} days`);
  return out('active-coaching', 'recent activity');
}
/** The facts for reportState from the phone's own records. */
export function memberFacts(S = {}, { now = Date.now(), tz } = {}) {
  const today = keyOf(now, tz), days = meaningfulDays(S, { now, tz }).filter(k => k <= today), last = days[days.length - 1] || null;
  // The start of the most recent active spell (no gap of returnGapDays or more inside it) and the gap before it.
  let i = days.length - 1; while (i > 0 && daysBetween(days[i - 1], days[i]) < REPORT_RULES.returnGapDays) i--;
  const spell = i > 0 ? days[i] : null;
  const m = S.membership && ['billing', 'fixture'].includes(S.membership.source) ? S.membership.status || null : null;
  const p = pauseOn(S, today), pause = p ? { kind: p.kind } : null; // a finish older than a newer goal no longer applies
  const goalAt = latestGoalAt(S), fresh = n => n && !(Number.isFinite(n.at) && n.at < goalAt) ? n.choice : null;
  // 26 Dec 2026 (Codex brief 25 Dec, Phase 5): "Take a break" is an answer with an end date. Once no break covers today
  // the answer is history: a member who trained after it still read "Paused by agreement" in the coach's report.
  const current = c => (c === 'pause' && pause?.kind !== 'pause' ? null : c);
  let goalAchieved = !!S.profile?.goalReachedAt;
  try {
    // A finish is judged on the goal it names, or else on the newest goal still held: never on an older one that was reached.
    const gs = goalStatuses(S, { now, tz }), done = p?.kind === 'finished' || S.goalNext?.choice === 'finish', held = (S.goalRecords || []).filter(r => r && r.status !== 'withdrawn').sort((a, b) => b.createdAt - a.createdAt)[0];
    const id = done ? (S.goalNext?.choice === 'finish' && S.goalNext.recordId) || held?.id : null, own = id ? gs.find(g => g.id === id) : null;
    goalAchieved = own ? own.state === 'achieved' : goalAchieved || gs.some(g => g.state === 'achieved');
  } catch { /* reporting never breaks */ }
  // 19 Dec 2026 (follow-up Phase 7): the latest answer to "what next?" counts only if no goal was set or changed after
  // it. An old "finish" (or "keep") must not override a newer explicit goal.
  const recNext = fresh((S.goalRecords || []).filter(r => r?.next && r.next.rev === r.rev).sort((a, b) => b.next.at - a.next.at)[0]?.next);
  // 20 Dec 2026 (decision A): when the member finished, from the pause record or their "finish" answer.
  const raw = S.opps?.pause, finishAt = raw?.kind === 'finished' && Number.isFinite(raw.at) ? raw.at
    : [S.goalNext, ...(S.goalRecords || []).map(r => r?.next)].filter(n => n?.choice === 'finish' && Number.isFinite(n.at)).map(n => n.at).sort((a, b) => b - a)[0] ?? null;
  const finishDay = finishAt != null ? keyOf(finishAt, tz) : null, after = finishDay ? days.filter(k => k > finishDay) : [];
  const newGoal = finishAt != null && goalAt > finishAt ? goalAt : null;
  return {
    activeAfterFinishDays: p?.kind === 'finished' || recNext === 'finish' || fresh(S.goalNext) === 'finish' ? (after.length || null) : null,
    newGoalDaysAgo: newGoal ? daysBetween(keyOf(newGoal, tz), today) : null,
    now, membership: m, serviceExitAt: Number.isFinite(S.serviceExit?.at) ? S.serviceExit.at : null, returnedAfterExit: exitState(S, now) === 'returned', pause,
    programmeStopped: Number.isFinite(S.measure?.milestones?.exit) && !S.program && !(last && keyOf(S.measure.milestones.exit, tz) < last),
    goalAchieved, goalChoice: current(recNext) || current(fresh(S.goalNext)) || null,
    lastActiveDays: last ? daysBetween(last, today) : null,
    returnedAfterDays: spell ? daysBetween(days[i - 1], spell) : null, returnedDaysAgo: spell ? daysBetween(spell, today) : null,
    // 23 Dec 2026 (Codex regression brief, Phase 7): the signed-in account is S.cloud.session.user.id (what
    // js/sync.js Cloud.uid returns). This read S.cloud.uid, which the app never writes, so sync was never "expected"
    // and data not arriving was reported as inactivity. Not expected when the session belongs to someone other than
    // the phone's owner (js/owner.js refuses that account, so these records do not sync under it).
    sync: { expected: !!signedInUid(S) && (!S.ownerUid || S.ownerUid === signedInUid(S)), lastAt: Number.isFinite(S.cloud?.lastSyncAt) ? S.cloud.lastSyncAt : null },
  };
}
export const memberState = (S, opts = {}) => reportState(memberFacts(S, opts));
/** The account signed in on this phone, or null: the stored session's user (the same value as js/sync.js Cloud.uid). */
export const signedInUid = S => { const id = S?.cloud?.session?.user?.id; return typeof id === 'string' && id ? id : null; };
/** The route a member arrived by (23 Dec 2026, Codex regression brief, Phase 7): recorded once, first value wins, so
 *  a later move to another department does not rewrite where they came in. Local only, like the milestones. */
export function noteRoute(S, area) {
  if (typeof area !== 'string' || !area || !S) return null;
  const m = (S.measure ||= { v: MEASURE_VERSION, days: {}, sent: {} });
  return (m.route ||= area);
}
/** Sign-up steps in order; the last one reached by someone who did not finish is where they are, and their drop-off
 *  point once js/cohort.js SIGNUP_WINDOW_DAYS has passed. */
export const FUNNEL = Object.freeze(['signup', 'route_selected', 'draft_saved', 'preview_shown', 'deferred']);
/** One member as the cohort report reads them (js/cohort.js cohortReport). Elapsed times are kept so a true 24-hour
 *  activation can be measured; day keys are in tz. Only counts and times, never what was done. */
export function cohortMember(S, { now = Date.now(), tz } = {}) {
  const L = lifecycle(S, { now, tz }); if (L.first_start == null) return null;
  const done = L.onboarding_done != null || L.plan_accepted != null, reached = FUNNEL.filter(k => L[k] != null), d0 = keyOf(L.first_start, tz);
  return {
    start: d0, startAt: L.first_start, firstActionAt: L.first_action,
    // 23 Dec 2026 (Codex regression brief, Phase 7): only actions at or after the start itself. Filtering by day
    // key kept a meal logged an hour before sign-up as a "day 0" action. Days are the actions' intended days.
    days: [...new Set(eligibleActions(S, { now, tz }).filter(a => a.at >= L.first_start).map(a => a.day))].filter(k => k >= d0).sort(),
    // route: the one they arrived by (noteRoute); members from before that record: their department now.
    route: S.measure?.route || S.profile?.area || null, onboarded: done, droppedAt: done ? null : reached[reached.length - 1] || null,
    // 28 Dec 2026 (audit, part 1): how they came in, so a guest's quick start is never read as an unfinished sign-up.
    // signUpAt: when they began sign-up (null: they never did). lastStepAt: their latest sign-up step.
    quickStartAt: L.quick_start, signUpAt: L.signup ?? L.onboarding_done, lastStepAt: Math.max(...FUNNEL.map(k => L[k] ?? -Infinity), L.onboarding_done ?? -Infinity),
    state: memberState(S, { now, tz }).state, // 18 Dec 2026: where the member is now (reportState), reported apart from activity
  };
}

/** Count one thing that happened (whitelisted kinds only). Returns the day's count for that kind (the phone's own,
 *  private count). It also enters the shareable count only when sharing is on, the moment is at or after the consent
 *  started (a clock moved back before it is not counted) and, when uid is given, under the account that agreed. */
export function track(S, kind, { now = Date.now(), tz, uid } = {}) {
  if (!KINDS.includes(kind) || !counting()) return 0;
  const m = measureOf(S), day = keyOf(now, tz);
  const d = (m.days[day] ||= {}); d[kind] = (d[kind] || 0) + 1;
  const sh = shareOf(S, now);
  if (sh && Number.isFinite(now) && now >= sh.from && (uid === undefined || sh.uid == null || (uid || null) === sh.uid)) {
    const sd = (sh.days[day] ||= {}); sd[kind] = (sd[kind] || 0) + 1;
  }
  const cut = addDays(day, -KEEP_DAYS);
  for (const k of Object.keys(m.days)) if (k < cut) delete m.days[k];
  for (const k of Object.keys(m.sent || {})) if (k.slice(0, 10) < cut) delete m.sent[k];
  if (m.share) { for (const k of Object.keys(m.share.days)) if (k < cut) delete m.share.days[k]; for (const k of Object.keys(m.share.sent)) if (k.slice(0, 10) < cut) delete m.share.sent[k]; }
  return d[kind];
}

/**
 * Rows to upload: closed days only (today is still counting), from the current consent period only, for the account
 * that agreed only, each row once. The id is stable per account, consent period, day and kind, so a retry upserts the
 * same row (never a double count) and a second phone, with its own consent period, never overwrites this one (the
 * server adds them up). Only these fixed fields leave the phone: no free text, notes, photos, symptoms, health values
 * or coach notes. uid is the account id the server already knows; nothing else identifies the person.
 */
export function uploadRows(S, { uid, now = Date.now(), tz } = {}) {
  const sh = S?.measure?.share;
  if (!consented(S) || !uid || !sh) return [];
  // Agreed while signed out on this phone: the period belongs to the phone's owner, so it binds to the first sign-in
  // only when that is the owner (js/owner.js refuses anyone else's account on this phone). Never re-bound afterwards.
  if (sh.uid == null && (!S.ownerUid || S.ownerUid === uid)) sh.uid = uid;
  if (sh.uid !== uid) return [];
  const today = keyOf(now, tz), first = keyOf(sh.from, tz), out = [];
  for (const [day, kinds] of Object.entries(sh.days || {})) {
    if (day >= today || day < first) continue;
    for (const [kind, count] of Object.entries(kinds)) {
      if (!KINDS.includes(kind) || !(count > 0) || sh.sent?.[`${day}:${kind}`] === count) continue;
      out.push({ id: `${uid}:${sh.epoch}:${day}:${kind}`, client_id: uid, epoch: sh.epoch, day, kind, count, v: MEASURE_VERSION });
    }
  }
  return out;
}
/** After the server accepted rows: remember them. Rows from a consent period that has since ended (revoked or replaced
 *  while the upload was in flight) are ignored, so nothing revives a revoked period. */
export function markUploaded(S, rows) {
  const sh = S?.measure?.share; if (!sh) return;
  for (const r of rows) if (r.epoch === sh.epoch) sh.sent[`${r.day}:${r.kind}`] = r.count;
}
/** Lifecycle rows to upload (consented members only, events from the moment sharing was turned on, for the account
 *  that turned it on): one row per event, id member:m:event, so retries and a second phone upsert the same row. */
export function milestoneRows(S, { uid } = {}) {
  if (!consented(S) || !uid) return [];
  const sh = S.measure?.share; if (!sh || (sh.uid && sh.uid !== uid)) return []; // 17 Dec 2026: never another account's events
  const since = S.prefs?.shareUsageAt ?? Infinity;
  return Object.entries(S.measure?.milestones || {}).filter(([k, t]) => MILESTONES.includes(k) && Number.isFinite(t) && t >= since && S.measure.sent?.[`m:${k}`] !== t)
    .map(([k, t]) => ({ id: `${uid}:m:${k}`, client_id: uid, kind: k, at: t, v: MEASURE_VERSION }));
}
export function markMilestonesUploaded(S, rows) { const s = (S.measure.sent ||= {}); for (const r of rows) s[`m:${r.kind}`] = r.at; }

/* 27 Dec 2026 (client retention brief, phase 4): the 14 days start when the question has been SEEN, not only when it is
 * answered. Ignoring it used to bring it back the next day, and the next. Each genuine presentation is one short row for
 * the account it was shown to (js/feedback-ui.js counts it after it has been on screen; a render alone is not one). */
export const SHOWN_KEEP = 12; // [J] about six months of questions
const acctOf = S => S?.ownerUid || 'local';
const shownTo = (S, now) => (S.feedback?.shown || []).filter(x => x.acct === acctOf(S) && x.at <= now + 864e5); // a clock once set far ahead never mutes it for good
export function feedbackShown(S, surface, { now = Date.now(), tz } = {}) {
  const f = (S.feedback ||= { answers: [] }), day = keyOf(now, tz), rows = (f.shown ||= []);
  if (!rows.some(x => x.acct === acctOf(S) && keyOf(x.at, tz) === day)) f.shown = [...rows, { at: now, surface, acct: acctOf(S) }].slice(-SHOWN_KEEP);
  return f.shown;
}
/** What came of the questions this account has seen: silence is 'unanswered', never a yes or a no. */
export function feedbackOutcomes(S, { now = Date.now() } = {}) {
  const rows = shownTo(S, now), a = S.feedback?.answers || [], n = k => a.filter(x => x.ans === k).length;
  const unanswered = rows.filter((r, i) => !a.some(x => x.at >= r.at && x.at < (rows[i + 1]?.at ?? Infinity)) && !(S.feedback?.never && i === rows.length - 1)).length;
  return { presented: rows.length, yes: n('yes'), no: n('no'), skipped: n('skip'), unanswered, never: !!S.feedback?.never };
}

/** May we ask "Was this useful?" on this surface now? hold: why no optional question fits now (js/motivate.js
 *  outreachHold: a break, a person answering, left the service), passed by the caller. Returns { ok, why }. */
export function canAsk(S, surface, { now = Date.now(), tz, hold = null } = {}) {
  if (!SURFACES.includes(surface)) return { ok: false, why: 'unknown surface' };
  const f = S.feedback || {}, day = keyOf(now, tz);
  if (f.never) return { ok: false, why: 'turned off' };
  const started = S.profile?.startedAt || S.profile?.createdAt;
  if (started && day < addDays(keyOf(started, tz), FEEDBACK_SETTLE_DAYS)) return { ok: false, why: 'settling in' };
  if (f.lastAskedAt && keyOf(f.lastAskedAt, tz) > addDays(day, -FEEDBACK_GAP_DAYS)) return { ok: false, why: 'asked recently' };
  const seen = shownTo(S, now).at(-1), seenDay = seen && keyOf(seen.at, tz);
  // The same question drawn again on the same place that day is not a second one.
  if (seen && !(seenDay === day && seen.surface === surface) && seenDay > addDays(day, -FEEDBACK_GAP_DAYS)) return { ok: false, why: 'asked recently' };
  if (hold) return { ok: false, why: hold };
  // 19 Dec 2026 (follow-up brief Phase 4): "Was this useful?" is an optional question, so the member's global settings
  // apply: "Don't ask me optional questions", a muted topic, "just listen" today, day one, and one optional question a
  // day across the app (js/askbudget.js). [J] Its own 14-day gap replaces the weekly experiment limit for this check;
  // once shown it is logged like any optional question, so the others count it (js/feedback-ui.js).
  const g = askAllowed(S, FEEDBACK_TOPIC, now, { flags: { weekly: false } });
  if (!g.ok) return { ok: false, why: g.why };
  return { ok: true, why: '' };
}

export const FEEDBACK_TOPIC = 'feedback'; // its name in the optional-question ledger (S.askLog) and in prefs.mutedTopics

/** Add the optional reason and note to the "Not really" already saved at `at` (one answer, not a second one).
 *  Returns true when that answer exists. Reasons outside REASONS are ignored. */
export function refine(S, at, { reason, note } = {}) {
  const a = (S.feedback?.answers || []).find(x => x.at === at && x.ans === 'no'); if (!a) return false;
  if (REASONS.includes(reason)) a.reason = reason;
  if (note != null && String(note).trim()) a.note = String(note).trim().slice(0, 300);
  return true;
}

/** Record an answer. answer: 'yes' | 'no' | 'skip' | 'never'. reason: one of REASONS (or none). Bounded history. */
export function answer(S, surface, ans, { now = Date.now(), tz, reason, note } = {}) {
  const f = (S.feedback ||= { answers: [] });
  f.lastAskedAt = now;
  if (ans === 'never') { f.never = true; return f; }
  if (!['yes', 'no', 'skip'].includes(ans)) return f;
  // 19 Dec 2026 (follow-up Phase 7): negative feedback is kept. Skips have their own last 20, so a run of "not now"
  // taps can never push a "not useful" answer (with its reason) out of the record. At most 40 rows.
  const all = [...(f.answers || []), { at: now, surface, ans, reason: REASONS.includes(reason) ? reason : null, note: note ? String(note).slice(0, 300) : null, v: MEASURE_VERSION }];
  f.answers = [...all.filter(a => a.ans !== 'skip').slice(-20), ...all.filter(a => a.ans === 'skip').slice(-20)].sort((a, b) => a.at - b.at);
  track(S, `feedback_${ans}`, { now, tz });
  return f;
}

/**
 * The member's own summary (also what the coach dashboard can show in aggregate once rows are shared):
 * active days in the last 7 and 28, whether they came back in week 2 after starting, and their answers.
 */
export function summary(S, { now = Date.now(), tz } = {}) {
  // A day counts when Home was visibly visited (home_visit, 17 Dec 2026) or, for days counted before then, opened.
  const today = keyOf(now, tz), days = Object.keys(S.measure?.days || {}).filter(d => d <= today && ((S.measure.days[d].home_visit || 0) + (S.measure.days[d].home_open || 0)) > 0);
  const inLast = n => days.filter(d => d > addDays(today, -n)).length;
  const start = S.profile?.startedAt ? keyOf(S.profile.startedAt, tz) : days.sort()[0] || null;
  const week2 = start ? days.some(d => d >= addDays(start, 7) && d < addDays(start, 14)) : null;
  const a = (S.feedback?.answers || []).filter(x => x.ans !== 'skip');
  return { active7: inLast(7), active28: inLast(28), returnedWeek2: week2, useful: a.filter(x => x.ans === 'yes').length, notUseful: a.filter(x => x.ans === 'no').length };
}
