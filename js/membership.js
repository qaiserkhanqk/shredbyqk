// Membership in Profile (QK coaching-intelligence brief, 17 Dec 2026, section B "Membership flow"). Pure: no DOM,
// network or clock reads. The screen is the Membership card in Me (js/talk-ui.js renderMembership).
//
// The app has no billing integration yet (checked 17 Dec 2026: no Stripe, store or entitlement code; the assistant
// already tells people "There's no price, subscription or payment in the app yet", js/muhammad-knowledge.js). So:
//  • The only entitlement source is S.membership, written by a real billing integration when one exists, or by a test
//    fixture (tests/fixtures/membership-*.json). Nothing here makes up a name, price, offer or date. A missing field
//    says "Not shown in the app yet".
//  • With no entitlement: "Membership details aren't available in the app yet. Ask QK." and the existing contact route.
//  • "Change how often we check in" (S.contactPrefs, no price change) is separate from "Change my membership".
//  • Membership is never shown on scores, rankings or coaching messages, and never changes because of a goal, a miss,
//    a preference or a request for help (the goal-reached flow below leaves it exactly as it was).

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
export function changeText(S) {
  return entitlement(S)
    ? 'To change, pause or cancel your membership, ask QK. The app shows your membership but can\'t change it yet. Nothing changes until you confirm with QK.'
    : 'To ask about or change your membership, ask QK. The app can\'t show or change it yet.';
}

/* ---------- Goal reached ---------- */
export const GOAL_REACHED = Object.freeze({
  title: 'You\'ve reached the goal you set. What would feel useful now?',
  note: 'Your membership stays as it is whatever you choose. Nothing is sold here.',
  options: Object.freeze([
    { id: 'keep', label: 'Keep my routine' },
    { id: 'new', label: 'Try something new' },
    { id: 'less', label: 'Check in less often' },
    { id: 'finish', label: 'Finish with a plan I can keep' },
  ]),
});
/** The client's choice after a goal. Writes only their choice (and, for "less", their check-in preference). */
export function afterGoal(S, choice, now) {
  if (!GOAL_REACHED.options.some(o => o.id === choice)) return null;
  const before = S.membership ? JSON.stringify(S.membership) : null;
  S.goalNext = { choice, at: now };
  if (choice === 'less') setCheckIn(S, 'monthly', now);
  if ((S.membership ? JSON.stringify(S.membership) : null) !== before) throw new Error('membership changed after a goal');
  return { choice, reply: {
    keep: 'Good. Your routine stays as it is. Change it any time.',
    new: 'Let\'s find something new together. Tell QK what you\'d enjoy, or pick a programme in Training.',
    less: 'Done: check-ins move to monthly. Help is still here whenever you ask.',
    finish: 'Well done. Your plan and history stay in the app, and you can export them in Settings. Come back any time.',
  }[choice] };
}
