// Membership in Profile (QK coaching-intelligence brief, 17 Dec 2026, section B "Membership flow"). Pure: no DOM,
// network or clock reads. The screen is the Membership card in Me (js/talk-ui.js renderMembership).
//
// The app has no billing integration yet (checked 17 Dec 2026: no Stripe, store or entitlement code; the assistant
// already tells people "There's no price, subscription or payment in the app yet", js/muhammad-knowledge.js). So:
//  • The only entitlement source is S.membership, written by a real billing integration when one exists, or by a test
//    fixture (tests/fixtures/membership/*.json). Nothing here makes up a name, price, offer or date. A missing field
//    says "Not shown in the app yet".
//  • With no entitlement: "Membership details aren't available in the app yet. Ask Muhammad." and the existing contact route.
//  • "Change how often we check in" (S.contactPrefs, no price change) is separate from "Change my membership".
//  • Membership is never shown on scores, rankings or coaching messages, and never changes because of a goal, a miss,
//    a preference or a request for help (the goal-reached flow below leaves it exactly as it was).
import * as GR from './goalrecord.js';
import * as OPP from './opportunity.js';
import { activityGate } from './activity-gate.js';
import { sessionIndex } from './evidence.js';

export const UNAVAILABLE = 'Membership details aren\'t available in the app yet. Ask QK.';
export const MISSING = 'Not shown in the app yet';
export const STALE_MS = 24 * 36e5; // older than a day: say it may have changed [judgement]
export const SOURCES = Object.freeze(['billing', 'fixture']);

/** The entitlement, or null when there is no real source. A record without a known source is ignored, never guessed. */
export function entitlement(S) {
  const m = S?.membership;
  if (!m || typeof m !== 'object' || !SOURCES.includes(m.source) || !m.name) return null;
  return m;
}

const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const INTERVAL = { week: 'a week', month: 'a month', quarter: 'every 3 months', year: 'a year' };
const STATUS = { active: 'Active', paused: 'Paused', cancelled: 'Cancelled', ended: 'Ended' };
export function price(p) {
  if (!p || !(p.amount >= 0) || !/^[A-Z]{3}$/.test(p.currency || '')) return null;
  return `${p.currency} ${Number(p.amount).toFixed(2)}${INTERVAL[p.interval] ? ' ' + INTERVAL[p.interval] : ''}`;
}

/** What Profile → Membership shows. { available, text?, rows: [[label, value]], stale?, source } */
export function view(S, now) {
  const m = entitlement(S);
  if (!m) return { available: false, text: UNAVAILABLE, rows: [] };
  const v = x => (x == null || x === '' ? MISSING : x);
  const rows = [
    ['Your membership', m.name],
    ['Status', v(STATUS[m.status])],
    ['Price', v(price(m.price))],
    ['Renews', m.renews === true ? (m.nextChargeAt ? `Yes, next charge ${day(m.nextChargeAt)}` : 'Yes') : m.renews === false ? (m.accessUntil ? `No, access until ${day(m.accessUntil)}` : 'No') : MISSING],
    ['Access from', m.accessFrom ? day(m.accessFrom) : MISSING],
    ['Included', Array.isArray(m.included) && m.included.length ? m.included.join(', ') : MISSING],
    ['Reviews', m.reviews && m.reviews.included >= 0 ? `${m.reviews.used || 0} of ${m.reviews.included} used` : MISSING],
    ['Next booking', m.nextBooking ? day(m.nextBooking) : 'None booked'],
    ['Replies', v(m.responseCommitment)],
    ['Invoices', Array.isArray(m.invoices) ? (m.invoices.length ? `${m.invoices.length} in your account` : 'None yet') : MISSING],
  ];
  const stale = !(m.fetchedAt > 0) || now - m.fetchedAt > STALE_MS;
  return { available: true, rows, stale, staleText: stale ? `Last updated ${m.fetchedAt > 0 ? day(m.fetchedAt) : 'at an unknown time'}. It may have changed since.` : null, source: m.source };
}

/* ---------- Change how often we check in (contact preference, never a price change) ---------- */
export const CHECKIN = Object.freeze([
  { id: 'agreed', label: 'As agreed with QK' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'fortnightly', label: 'Every two weeks' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'ask', label: 'Only when I ask' },
]);
export const CHECKIN_NOTE = 'This changes how often the team checks in with you. It does not change your membership or its price, and help stays open whenever you ask.';
export function setCheckIn(S, id, now) {
  if (!CHECKIN.some(c => c.id === id)) return null;
  const before = S.membership ? JSON.stringify(S.membership) : null;
  S.contactPrefs = { ...(S.contactPrefs || {}), checkIn: id === 'agreed' ? null : id, changedAt: now };
  if ((S.membership ? JSON.stringify(S.membership) : null) !== before) throw new Error('membership changed by a contact preference');
  return S.contactPrefs;
}
export const checkIn = S => S?.contactPrefs?.checkIn || 'agreed';

/* ---------- Change my membership: explained, never done silently ---------- */
export const CHANGE_TEXT = 'To ask about, change, pause or cancel your membership, ask QK. The app can\'t change it yet, and nothing changes until you confirm with QK.';
/** The same words for every client, whatever their membership (paired tests). */
export const changeText = () => CHANGE_TEXT;

/* ---------- Goal reached ---------- */
export const GOAL_REACHED = Object.freeze({
  title: 'You\'ve reached the goal you set. What would feel useful now?',
  note: 'Your membership stays as it is whatever you choose. Nothing is sold here.',
  options: Object.freeze([
    { id: 'keep', label: 'Keep my routine' },
    { id: 'new', label: 'Try something new' },
    { id: 'less', label: 'Check in less often' },
    { id: 'pause', label: 'Take a break' }, // 23 Dec 2026, acceptance journey 16
    { id: 'finish', label: 'Finish with a plan I can keep' },
  ]),
});
const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const dayList = ds => ds.map(d => WEEKDAY[d]).filter(Boolean).join(', ');
export const NO_BILLING = 'This does not change, pause or cancel any membership or payment.';
/** The last progress the app can vouch for: real sessions (not demo), the newest one's date, the count in 28 days. */
export function lastVerified(S, now) {
  // 26 Dec 2026: the shared rule. Deleted, warm-up, aborted and empty sets used to count as verified training days.
  // 27 Dec 2026 (safety brief, phase 4): days are counted by workout, on the day each was planned for (js/evidence.js
  // sessionIndex), as the calendar and the cohort report do. One workout from 23:58 to 00:02 used to be two days.
  const real = Object.values(sessionIndex(S || {}, '0000-00-00', '9999-99-99', { now })).flat().filter(x => x.sources.includes('sets'));
  if (!real.length) return null;
  const newest = real.reduce((a, b) => (b.end > a.end ? b : a)), last = newest.end, days = new Set(real.filter(x => now - x.end < 28 * 864e5).map(x => x.day)).size;
  return { at: last, days28: days, text: `Last session logged ${day(new Date(`${newest.day}T12:00:00`).getTime())}. ${days} training day${days === 1 ? '' : 's'} logged in the last 4 weeks.` };
}
/**
 * What each goal-reached choice will do, shown BEFORE anything changes (owner's brief §4, 17 Dec 2026). Pure.
 * opts: { synced (signed in and syncing), goalOptions ([{ id, label }] relevant next goals), goalText (their words) }
 * Returns { choice, title, lines, confirm, summary? }. Every preview ends with NO_BILLING: a goal never changes billing.
 */
/** A break she chooses: two weeks by default ([J] judgement, no study sets the length; she can come back any day). */
export const BREAK_DAYS = 14;
const breakUntil = now => OPP.todayKey(now + BREAK_DAYS * 864e5);
/** Start the break: planned training is paused from today to the end date. Nothing is due, reminded or counted in it,
 *  history stays, and membership is never touched. Training on any day inside it simply counts as training. */
export function takeBreak(S, now, { goalId = null } = {}) {
  const p = OPP.setPause(S, { kind: 'pause', until: breakUntil(now), now });
  S.barrier = { ...(S.barrier || {}), pending: null };
  S.goalNext = { choice: 'pause', at: now, ...(goalId ? { recordId: goalId } : {}), until: p.until };
  return p;
}
export function goalPreview(S, choice, now, { synced = false, goalOptions = [], goalText = '' } = {}) {
  if (choice === 'pause') return { choice, title: 'Take a break', confirm: 'Start my break', lines: [
    `From today until ${day(now + BREAK_DAYS * 864e5)}, nothing is planned. No session is due, no reminder is sent, and no day in the break is counted against you.`,
    'Your history, records and plan stay exactly as they are.',
    'Training opens again the day after. If you train sooner, it simply counts.', NO_BILLING] };
  const days = [...(S?.plan?.days || [])].filter(d => Number.isInteger(d)).sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  const mins = typeof S?.plan?.minutes === 'number' ? S.plan.minutes : null;
  if (choice === 'keep') return { choice, title: 'Keep my routine', confirm: 'Keep my routine', lines: [
    days.length ? `Your ${days.length} training day${days.length === 1 ? '' : 's'} stay the same: ${dayList(days)}${mins ? `, about ${mins} minutes each` : ''}.` : 'Your sessions stay as they are.',
    'This is maintenance: keep doing what got you here. No new goal and no extra days are added.',
    'Change it any time in Training.', NO_BILLING] };
  if (choice === 'new') return { choice, title: 'Try something new', confirm: 'Show me', goalOptions, lines: [
    goalText ? `You reached: "${goalText}".` : 'You reached the goal you set.',
    goalOptions.length ? 'Here are goals that build on it. Pick one to see its plan before anything changes.' : 'Tell QK what you would enjoy next. Nothing changes until you pick.',
    'Your history and progress stay.', NO_BILLING] };
  if (choice === 'less') {
    const cur = CHECKIN.find(c => c.id === checkIn(S))?.label || 'As agreed with QK';
    return { choice, title: 'Check in less often', confirm: 'Change to monthly', lines: [
      `Now: ${cur}. After: Monthly.`,
      synced ? 'Saved on this phone, and QK\'s team sees the new preference after your next sync.' : 'Saved on this phone only. You are not signed in, so QK\'s team will not see it until you sign in, or tell QK yourself.',
      'Help stays open whenever you ask.', NO_BILLING] };
  }
  if (choice === 'finish') {
    const v = lastVerified(S, now), summary = planSummary(S, now, { goalText });
    return { choice, title: 'Finish with a plan I can keep', confirm: 'Save my plan', summary, lines: [
      v ? v.text : 'No sessions are logged in the app yet, so the summary has no progress figures.',
      'You get a private summary to keep: what you reached, what to keep doing, and how to come back.',
      'It stays on this phone unless you choose to share it.', NO_BILLING] };
  }
  return null;
}
/* 26 Dec 2026 (Codex brief 25 Dec, Phase 1, reproduced): with a rehab plan paused for an urgent sign, the summary still
 * said "Keep training on Monday, Wednesday, Friday". What was achieved is history and stays; what to do next is asked of
 * the one effective safety decision (js/activity-gate.js) each time the summary is made, shown or saved. Finishing the
 * plan, a chosen rest or a "recover" answer is not a safety reason and changes nothing here. If the decision cannot be
 * read, no training advice is given. Finishing never clears a restriction: nothing here writes to one. */
const HELD_REASONS = new Set(['doctor', 'safety-stop', 'medical', 'warning', 'ill', 'hold']);
const ILL_LINE = 'Training is on hold while you are unwell. Rest first, and start again when you feel better.';
const HOLD_LINE = 'Training is on hold right now. See your physio or doctor, or ask your coach, before you train again.';
const UNSURE_LINE = 'The app could not check your safety status, so it gives no training advice here. Open the app to check before you train.';
const REHAB_LINE = 'You have a rehab plan running. Follow that first; it decides which exercises suit you now.';
const STEADY = '• If a week goes off track, start again with one short session. Nothing needs making up.';
const BACK_OPEN = 'Coming back: open Shred any time. Your history stays on this phone and Training starts from where you are.';
const BACK_HELD = 'Coming back: open Shred any time. Your history stays on this phone, and any hold stays until it is cleared.';
/** What the summary may say about training now: { held, next: [lines], back }. */
export function guidanceNow(S, now) {
  let why; try { why = activityGate(S, { now }).reasons; } catch { return { held: true, next: [`• ${UNSURE_LINE}`], back: BACK_HELD }; }
  const hard = why.filter(r => HELD_REASONS.has(r));
  if (hard.length) return { held: true, next: [`• ${hard.every(r => r === 'ill') ? ILL_LINE : HOLD_LINE}`], back: BACK_HELD };
  if (why.includes('rehab')) return { held: true, next: [`• ${REHAB_LINE}`], back: BACK_HELD };
  const days = [...(S?.plan?.days || [])].filter(d => Number.isInteger(d)).sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  return { held: false, next: [days.length ? `• Keep training on ${dayList(days)}.` : '• Keep moving on the days that suit you.', STEADY], back: BACK_OPEN };
}
/** The saved summary as it may be read today: its history word for word, its next steps checked again. null if none. */
export function savedSummary(S, now) {
  const text = S?.goalNext?.summary; if (typeof text !== 'string' || !text) return null;
  const lines = text.split('\n'), i = lines.indexOf('Next steps:'); if (i < 0) return text;
  const g = guidanceNow(S, now), fresh = [...lines.slice(0, i + 1), ...g.next, g.back, NO_BILLING].join('\n');
  return fresh === text ? text : `${fresh}\nNext steps checked again on ${day(now)}.`;
}
/** A keepable, private plan summary (plain text). Only facts from the phone; nothing is invented. */
export function planSummary(S, now, { goalText = '' } = {}) {
  const v = lastVerified(S, now), g = guidanceNow(S, now);
  const lines = [
    `Your plan to keep · ${day(now)}`,
    goalText ? `Goal reached: ${goalText}` : 'Goal reached.',
    v ? `Last verified progress: ${v.text}` : 'Last verified progress: no sessions logged in the app.',
    'Next steps:',
    ...g.next,
    g.back,
    NO_BILLING,
  ];
  return { text: lines.join('\n'), lines, private: true };
}

/**
 * The ONE exit: "Finish with a plan I can keep" (journey brief check 07, 19 Dec 2026). Home's goal card
 * (js/barrier.js goalChoice) and Me → goal reached (afterGoal below) both call this, so either path:
 *   • retires future commitments: a 'finished' pause from today (js/opportunity.js), so no later planned day is due,
 *     missed or reminded (js/activity-gate.js 'pause' → js/reminders.js skip; js/motivate.js outreachHold);
 *   • stops routine prompts: any pending check-in question is dropped;
 *   • saves the private plan summary on the phone (S.goalNext.summary: shown, saved and exportable);
 *   • keeps history: no session, meal, record or goal is removed, and membership is never touched.
 * Before 19 Dec 2026 the Home path stopped the plan without a summary and the Me path saved a summary while every
 * planned day stayed due. Returns { summary }.
 */
export function finishPlan(S, now, { goalText = '', goalId = null } = {}) {
  OPP.setPause(S, { kind: 'finished', now });
  S.barrier = { ...(S.barrier || {}), pending: null };
  const summary = planSummary(S, now, { goalText }).text;
  S.goalNext = { choice: 'finish', at: now, ...(goalId ? { recordId: goalId } : {}), summary };
  if (goalId) GR.setNext(S, goalId, 'finish', now);
  return { summary };
}

/** The client's choice after a goal. Writes only their choice (and, for "less", their check-in preference). */
export function afterGoal(S, choice, now, { goalText = '', goalId = null } = {}) {
  if (!GOAL_REACHED.options.some(o => o.id === choice)) return null;
  const before = S.membership ? JSON.stringify(S.membership) : null;
  S.goalNext = { choice, at: now, ...(goalId ? { recordId: goalId } : {}) }; // recordId: js/goalrecord.js (goalId stays the memory goal's)
  // 18 Dec 2026 (brief §5A): the goal record keeps the next choice and its follow-up date. It refuses an unmet goal.
  if (goalId && choice !== 'finish') GR.setNext(S, goalId, choice, now); // finishPlan sets the record's 'finish'
  if (choice === 'less') setCheckIn(S, 'monthly', now);
  if (choice === 'finish') finishPlan(S, now, { goalText, goalId }); // the one exit, shared with Home's goal card
  if (choice === 'pause') takeBreak(S, now, { goalId });
  if ((S.membership ? JSON.stringify(S.membership) : null) !== before) throw new Error('membership changed after a goal');
  return { choice, reply: {
    keep: 'Good. Your routine stays as it is. Change it any time.',
    new: 'Let\'s find something new together. Tell QK what you\'d enjoy, or pick a programme in Training.',
    less: 'Done: check-ins move to monthly. Help is still here whenever you ask.',
    pause: 'Your break has started. Nothing is planned or reminded until it ends, and your history stays. Come back any day.',
    finish: 'Well done. Your plan summary is saved below and on this phone. Your history stays in the app, and you can export it in Settings. Come back any time.',
  }[choice] };
}
