// Acquisition events (owner's brief §3.4, 17 Dec 2026). Pure: the caller passes S, the owner and the clock.
// Kept apart from everything else in S.acq, and never mixed with the usage counts in js/usage.js.
//
// Only these events exist, each counted once per day per kind and channel, with no code, name, ID, text or result:
//   exposure    a campaign link was opened (the preview was shown)
//   landing     the person continued to the destination
//   route       which start they chose: try | plan | strength | move | calm | meal
//   consent     whether they let the app remember which link brought them (yes | no)
//   success     their first voluntary success after arriving (a workout, a meal logged or a quiet break)
//   payment     confirmed | unknown (unknown whenever there is no billing record, which is the case today)
// Who: 'guest' (no account), 'member' (signed in) or 'payer' (a billing record says so; never guessed).
//
// The campaign itself is remembered only with permission (consent yes), only for the person who opened the link on
// this phone (the owner), and only for 30 days. A different person on a shared phone is never credited: when the
// owner changes, the remembered source is dropped, not moved. Nothing here is uploaded in this build.
export const ACQ_VERSION = 1;
export const KINDS = Object.freeze(['exposure', 'landing', 'route', 'consent', 'success', 'payment']);
export const ROUTES = Object.freeze(['try', 'plan', 'strength', 'move', 'calm', 'meal']);
export const ROLES = Object.freeze(['guest', 'member', 'payer']);
export const KEEP_DAYS = 90;   // [J] daily counts kept for three months
export const SOURCE_DAYS = 30; // [J] a remembered source is forgotten after 30 days
const DAY = 864e5;

/** A calendar day in a named time zone (Asia/Karachi is UTC+5, Asia/Dubai UTC+4), or the phone's own zone. */
export function dayIn(now, tz) {
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: tz || undefined, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now)); }
  catch { const d = new Date(now); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
}

/** guest | member | payer. A payer needs a billing record (js/membership.js entitlement with source 'billing'). */
export function roleOf({ signedIn = false, billing = null } = {}) {
  if (billing?.source === 'billing' && billing.status === 'active') return 'payer';
  return signedIn ? 'member' : 'guest';
}

const box = S => (S.acq ||= { v: ACQ_VERSION, days: {}, src: null, seen: {}, done: {} });

/** Record one permitted event. value: the route, 'yes'/'no' for consent, 'confirmed'/'unknown' for payment.
 *  channel: 'video' | 'partner' | 'invite' | null. Returns false for anything outside the list. */
export function record(S, kind, { value = null, channel = null, role = 'guest', now = Date.now(), tz } = {}) {
  if (!KINDS.includes(kind) || !ROLES.includes(role)) return false;
  if (kind === 'route' && !ROUTES.includes(value)) return false;
  if (kind === 'consent' && !['yes', 'no'].includes(value)) return false;
  if (kind === 'payment' && !['confirmed', 'unknown'].includes(value)) return false;
  if (!['video', 'partner', 'invite', null].includes(channel)) channel = null;
  const a = box(S), day = dayIn(now, tz), key = [kind, value || '-', channel || '-', role].join('|');
  ((a.days[day] ||= {})[key] = (a.days[day][key] || 0) + 1);
  prune(a, now, tz);
  return true;
}
function prune(a, now, tz) {
  const cut = dayIn(now - KEEP_DAYS * DAY, tz);
  for (const d of Object.keys(a.days)) if (d < cut) delete a.days[d];
}

/** A link was opened. A code seen before on this phone is a repeat: shown again, counted once. Returns 'new'|'repeat'. */
export function arrive(S, entry, { role = 'guest', now = Date.now(), tz } = {}) {
  const a = box(S);
  a.arrived ||= now;
  if (entry?.code && a.seen[entry.code]) return 'repeat';
  if (entry?.code) a.seen[entry.code] = dayIn(now, tz); // the code is kept only to spot a repeat; it is never sent
  // seen codes are trimmed with the daily counts
  const cut = dayIn(now - KEEP_DAYS * DAY, tz); for (const [c, d] of Object.entries(a.seen)) if (d < cut) delete a.seen[c];
  record(S, 'exposure', { channel: entry?.channel || null, role, now, tz });
  return 'new';
}

/** The person chose whether to let the app remember the link (only offered when there is a creditable code). */
export function consent(S, entry, yes, { owner = null, role = 'guest', now = Date.now(), tz } = {}) {
  record(S, 'consent', { value: yes ? 'yes' : 'no', channel: entry?.channel || null, role, now, tz });
  const a = box(S);
  a.src = yes && entry?.channel && entry.status === 'ok' ? { channel: entry.channel, at: now, owner: owner || null } : null;
}

/** The remembered source for this owner, or null (none, expired, or another person's). Drops what no longer applies. */
/*  visitStart: when this app visit began. A guest's source can be taken into an account only during the same visit
 *  (they signed up straight after arriving); a sign-in on a later visit may be someone else on a shared phone. */
export function sourceFor(S, owner, now = Date.now(), { visitStart = 0 } = {}) {
  const a = S?.acq, s = a?.src; if (!s) return null;
  if (now - s.at > SOURCE_DAYS * DAY) { a.src = null; return null; }
  if (s.owner && owner && s.owner !== owner) { a.src = null; return null; } // shared phone: never credit someone else
  if (s.owner && !owner) return null; // signed out: the source belongs to that account, not to whoever holds the phone
  if (!s.owner && owner) { if (s.at < visitStart) { a.src = null; return null; } s.owner = owner; }
  return s;
}

/** The person picked one of the two starts on the first screen (no link): the funnel starts here. */
export function begin(S, now = Date.now()) { box(S).arrived ||= now; }

/** First voluntary success after arriving, once per phone owner. kind: 'workout' | 'meal' | 'calm'. */
export function success(S, kind, { owner = null, role = 'guest', now = Date.now(), tz, visitStart = 0 } = {}) {
  if (!['workout', 'meal', 'calm'].includes(kind)) return false;
  const a = box(S), who = owner || 'guest';
  if (!a.arrived || a.done[who]) return false; // only people who came in through a start or a link are counted
  a.done[who] = dayIn(now, tz);
  const src = sourceFor(S, owner, now, { visitStart });
  record(S, 'success', { value: null, channel: src?.channel || null, role, now, tz });
  return true;
}

/** Find the first success since the person arrived, from what S already holds (non-demo sets, meals, quiet breaks). */
export function firstSuccessIn(S, since = 0) {
  const after = x => x && !x.demo && (x.at || 0) >= since;
  if ((S.sessions || []).some(after)) return 'workout';
  if ((S.food?.log || []).some(after)) return 'meal';
  if ((S.calm || []).some(after)) return 'calm';
  return null;
}

/** Payment status for the funnel: 'confirmed' only with a billing record; otherwise 'unknown', never 'none'. */
export const paymentStatus = billing => (billing?.source === 'billing' && billing.status === 'active' ? 'confirmed' : 'unknown');

/** Totals by kind, value and channel over the kept days, for QK's own view. Counts only. */
export function summary(S) {
  const out = {};
  for (const counts of Object.values(S?.acq?.days || {})) for (const [k, n] of Object.entries(counts)) out[k] = (out[k] || 0) + n;
  return out;
}
