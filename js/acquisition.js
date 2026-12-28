// Acquisition events (owner's brief §3.4, 17 Dec 2026). Pure: the caller passes S, the owner and the clock.
// Kept apart from everything else in S.acq, and never mixed with the usage counts in js/usage.js.
//
// Only these events exist, each counted once per day per kind and channel, with no code, name, ID, text or result:
//   exposure    a campaign link was opened (the preview was shown)
//   landing     the person continued to the destination
//   route       which start they chose: try | plan | strength | move | calm | meal
//   consent     whether they let the app remember which link brought them (yes | no)
//   success     their first voluntary success after arriving: the first eligible action (js/firstaction.js)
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

const box = S => { const a = (S.acq ||= { v: ACQ_VERSION, days: {}, src: null, seen: {}, done: {} }); hideIds(a); return a; };

/* 26 Dec 2026 (Codex brief 25 Dec, Phase 7): the funnel's owner was kept as the raw account id (acq.by, the acq.done key
 * and the remembered source). It is now an opaque tag: a hash of the id with a random salt that exists only on this
 * phone, so the same account gives a different tag on another phone. It still answers the one question it is for: is
 * this the same person as before? The salt is its own (acq.oid), because withdrawing the link consent throws the code
 * salt away and must not make the owner look like somebody else. Older records are converted the first time they are read. */
const TAG = /^o:/;
function oid(a) { return (a.oid ||= randomSalt()); }
const tag = (a, owner) => (owner ? (TAG.test(owner) ? owner : 'o:' + codeHash('owner:' + owner, oid(a))) : null);
/** This phone's opaque tag for an account (null for a guest). */
export const ownerTag = (S, owner) => tag(box(S), owner);
function hideIds(a) {
  if (a.by && !TAG.test(a.by)) a.by = tag(a, a.by);
  if (a.src?.owner && !TAG.test(a.src.owner)) a.src.owner = tag(a, a.src.owner);
  for (const k of Object.keys(a.done || {})) if (k !== 'guest' && !TAG.test(k)) { a.done[tag(a, k)] = a.done[k]; delete a.done[k]; }
}
/** Convert an older record now (called when the app opens). Returns true when something changed. */
export function hideAccountIds(S) { if (!S?.acq) return false; const before = JSON.stringify(S.acq); hideIds(S.acq); return JSON.stringify(S.acq) !== before; }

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

/* 18 Dec 2026 (V300 audit, Phase 3, referral privacy): the repeat check keeps a salted hash of the code, never the code
 * itself, so no raw referral code is stored on the phone, whether attribution was accepted or declined. The salt is
 * random per phone, so the same code gives a different hash on another phone. Expired records are pruned BEFORE the
 * repeat check (they were pruned after it, so a code seen more than 90 days ago still counted as a repeat). */
function randomSalt() { try { const u = new Uint32Array(2); globalThis.crypto.getRandomValues(u); return u[0].toString(36) + u[1].toString(36); } catch { return Math.random().toString(36).slice(2, 12); } }
function salt(a) { return (a.salt ||= randomSalt()); }
/** FNV-1a over salt + code, twice with different offsets: 2 x 32 bits, base 36. Only for spotting a repeat. */
export function codeHash(code, s = '') {
  const str = `${s}|${String(code || '').trim().toLowerCase()}`;
  const h = off => { let x = off >>> 0; for (let i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619) >>> 0; } return x.toString(36); };
  return h(2166136261) + h(3332844101);
}
function pruneSeen(a, now, tz) { const cut = dayIn(now - KEEP_DAYS * DAY, tz); for (const [c, d] of Object.entries(a.seen || {})) if (d < cut || !/^h:/.test(c)) delete a.seen[c]; }

/** A link was opened. A code seen before on this phone (within KEEP_DAYS) is a repeat: shown again, counted once.
 *  owner: the account signed in when it was opened (null for a guest); the funnel belongs to that person.
 *  Returns 'new'|'repeat'. */
export function arrive(S, entry, { role = 'guest', owner = null, now = Date.now(), tz } = {}) {
  const a = box(S); a.seen ||= {};
  pruneSeen(a, now, tz); // expired and pre-v1.1 raw entries go first, so an old record never makes a new visit a repeat
  if (!a.arrived) { a.arrived = now; a.by = tag(a, owner); }
  const key = entry?.code ? 'h:' + codeHash(entry.code, salt(a)) : null;
  if (key && a.seen[key]) return 'repeat';
  if (key) a.seen[key] = dayIn(now, tz); // a salted hash, kept only to spot a repeat; never the code, never sent
  record(S, 'exposure', { channel: entry?.channel || null, role, now, tz });
  return 'new';
}

/** The person chose whether to let the app remember the link (only offered when there is a creditable code). Only the
 *  channel is ever remembered, never the code; a "no" (or a code that is not creditable) leaves nothing behind. */
export function consent(S, entry, yes, { owner = null, role = 'guest', now = Date.now(), tz } = {}) {
  record(S, 'consent', { value: yes ? 'yes' : 'no', channel: entry?.channel || null, role, now, tz });
  const a = box(S);
  a.src = yes && entry?.channel && entry.status === 'ok' ? { channel: entry.channel, at: now, owner: tag(a, owner) } : null;
}

/* 19 Dec 2026 (follow-up brief, Phase 6): one genuine route decision is one set of funnel events. Before this, the
 * link flow recorded its route and then clicked "Build my plan" for the guest, whose own listener recorded the route a
 * second time; a repeated tap, a Back-and-again or a returning referral counted again too. Now each decision has an id
 * and its landing, route and consent are recorded only the first time that id is seen (kept as long as the counts).
 * The ids hold no code and no account: a link decision is the salted code hash (the same one the repeat check uses)
 * and its destination; a first-screen start is the route, the day and a salted hash of the account (or "guest"). */
/** A decision id for a campaign link: one per code and destination on this phone (a link without a code: per day). */
export function linkDecision(S, entry, dest, { now = Date.now(), tz } = {}) {
  const a = box(S);
  return `l:${dest || '-'}:${entry?.code ? 'h' + codeHash(entry.code, salt(a)) : 'd' + dayIn(now, tz)}`;
}
/** A decision id for a start chosen on the first screen: one per person, route and day. */
export function startDecision(S, route, { owner = null, now = Date.now(), tz } = {}) {
  const a = box(S);
  return `s:${route}:${dayIn(now, tz)}:${owner ? 'o' + codeHash('owner:' + owner, salt(a)) : 'guest'}`;
}
/** True the first time this decision id is seen (and remembers it); false for a repeat, retry or reload. */
export function decide(S, id, { now = Date.now(), tz } = {}) {
  if (typeof id !== 'string' || !id) return false;
  const a = box(S); a.once ||= {};
  const cut = dayIn(now - KEEP_DAYS * DAY, tz);
  for (const [k, d] of Object.entries(a.once)) if (d < cut) delete a.once[k];
  if (a.once[id]) return false;
  a.once[id] = dayIn(now, tz); return true;
}

/** Consent withdrawn ("forget which link brought me"): the remembered source and the repeat records go. The anonymous
 *  daily counts stay (they say nothing about the person). Returns true when something was forgotten. */
export function withdraw(S) {
  const a = S?.acq; if (!a) return false;
  const had = !!a.src || Object.keys(a.seen || {}).length > 0;
  a.src = null; a.seen = {}; a.once = {}; delete a.salt; // 19 Dec 2026: the decision ids use the same salt
  return had;
}

/** The remembered source for this owner, or null (none, expired, or another person's). Drops what no longer applies. */
/*  visitStart: when this app visit began. A guest's source can be taken into an account only during the same visit
 *  (they signed up straight after arriving); a sign-in on a later visit may be someone else on a shared phone. */
export function sourceFor(S, owner, now = Date.now(), { visitStart = 0 } = {}) {
  const a = S?.acq, s = a?.src; if (!s) return null;
  hideIds(a); owner = tag(a, owner);
  if (now - s.at > SOURCE_DAYS * DAY) { a.src = null; return null; }
  if (s.owner && owner && s.owner !== owner) { a.src = null; return null; } // shared phone: never credit someone else
  if (s.owner && !owner) return null; // signed out: the source belongs to that account, not to whoever holds the phone
  if (!s.owner && owner) { if (s.at < visitStart) { a.src = null; return null; } s.owner = owner; }
  return s;
}

/** The person picked one of the starts on the first screen (no link): the funnel starts here, for this owner. */
export function begin(S, now = Date.now(), { owner = null } = {}) { const a = box(S); if (!a.arrived) { a.arrived = now; a.by = tag(a, owner); } }

/**
 * First voluntary success after arriving, once per person. action: an eligible action from js/firstaction.js
 * firstEligibleAction ({ kind, at }) — or, for older callers, just its kind (then `now` is its time).
 * Counted only when (18 Dec 2026, V300 audit Phase 3):
 *   • the action happened at or after arrival (a restored backup or late-synced old record is not a success),
 *   • this exact action was never credited before (a guest's meal is not counted again after they sign up),
 *   • it belongs to the person whose funnel it is: a guest who signs up in the same visit takes their success with
 *     them (not counted twice); a sign-in on a later visit, or another account on a shared phone, is never credited.
 */
export const SUCCESS_KINDS = Object.freeze(['workout', 'class', 'move', 'calm', 'meal', 'rehab']);
export function success(S, action, { owner = null, role = 'guest', now = Date.now(), tz, visitStart = 0 } = {}) {
  const act = typeof action === 'string' ? { kind: action, at: now } : action;
  if (!act || !SUCCESS_KINDS.includes(act.kind) || !Number.isFinite(act.at)) return false;
  const a = box(S); a.done ||= {};
  if (!a.arrived || act.at < a.arrived) return false; // only people who came in through a start or a link, after it
  const key = `${act.kind}:${act.at}`;
  owner = tag(a, owner);
  if (a.by && owner !== a.by) return false; // the funnel is another account's (shared phone), or they are signed out
  if (!a.by && owner) {
    // A guest's funnel. It becomes this account's only if they signed in during the visit they arrived in.
    if (a.arrived < visitStart) return false;
    a.by = owner;
    if (a.done.guest) { a.done[owner] = a.done.guest; delete a.done.guest; return false; } // already counted as a guest
  }
  const who = owner || 'guest';
  if (a.done[who] || a.key === key) return false;
  a.done[who] = dayIn(now, tz); a.key = key;
  const src = sourceFor(S, owner, now, { visitStart });
  record(S, 'success', { value: null, channel: src?.channel || null, role, now, tz });
  return true;
}

/**
 * 27 Dec 2026 (safety brief, phase 2): a success credited to a record that was never a finished action (a rehab pain note
 * counted as a session). wrong({ kind, at }) → true only when that very record is still here and is not one. The day's
 * count stays as it was written; a dated correction is kept beside it and summary() takes it off. The person can then be
 * credited for their real first action. Rehab only: deleting a meal later does not undo a first success. */
export function correctSuccess(S, wrong, { now = Date.now(), tz } = {}) {
  const a = S?.acq, m = /^rehab:(\d+)$/.exec(a?.key || ''); if (!m || !wrong({ kind: 'rehab', at: +m[1] })) return false;
  const who = Object.keys(a.done || {}).at(-1), on = a.done?.[who], count = Object.keys(a.days?.[on] || {}).filter(k => k.startsWith('success|'));
  // More than one success key that day: which one was wrong cannot be told, so the total is left and the note says so.
  (a.fixes ||= []).push({ day: dayIn(now, tz), of: on || null, count: count.length === 1 ? count[0] : null, why: 'not-a-session' });
  if (who) delete a.done[who];
  a.key = null; return true;
}

/** Payment status for the funnel: 'confirmed' only with a billing record; otherwise 'unknown', never 'none'. */
export const paymentStatus = billing => (billing?.source === 'billing' && billing.status === 'active' ? 'confirmed' : 'unknown');

/** Totals by kind, value and channel over the kept days, for QK's own view. Counts only. */
export function summary(S) {
  const out = {};
  for (const counts of Object.values(S?.acq?.days || {})) for (const [k, n] of Object.entries(counts)) out[k] = (out[k] || 0) + n;
  for (const f of S?.acq?.fixes || []) if (f.count && out[f.count]) out[f.count]--;
  return out;
}
