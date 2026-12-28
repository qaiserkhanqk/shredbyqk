// "What QK remembers" (QK coaching-intelligence brief, 17 Dec 2026: section B "Relationship intelligence", section C
// "Listen, remember, respond"). A typed, client-owned memory store on the phone. Pure: no DOM, network or clock reads
// (pass `now`). The older js/memory.js (follow-ups on pain, bests, travel…) keeps its job; this file holds what the
// client chose to tell QK in their own words, and what QK or the app promised them.
//
// Rules this file enforces (each one has a test in tests/remember.test.mjs):
//  • Never invent a remembered detail: a record needs the client's own confirmed wording (or, for a promise, the
//    team's exact commitment). Nothing here guesses, summarises or rewrites what they said.
//  • Three scopes: 'now' (just for this conversation; deleted after JUST_NOW_MS), 'remember' (kept on this phone),
//    'share' (kept, and the only scope that may leave the phone, in the coach copy, js/sync.js via withShared()).
//    Optional personal details default to 'now' unless the client gives permission.
//  • Sensitive items (health, grief, family, faith, relationships, body) are never shown in notifications or on the lock
//    screen (notificationText()).
//  • One-off events expire at their date. Expired items stop being used and are deleted EXPIRED_KEEP_MS later.
//  • Forget deletes the record and everything derived from it (summary cache, scheduled reminders). Withdrawing consent
//    deletes all personal memory and derived data. Team promises are a service record, not personal memory: they stay
//    until the client closes them, with no client wording kept.
//  • Records belong to one account (S.ownerUid, or 'local' before sign-in). Another account never sees them.
//  • Membership is never read here: memory, care and recognition are the same for every client.

export const VERSION = 'remember-1';
export const TYPES = Object.freeze(['goal', 'preference', 'barrier', 'promise', 'outcome', 'hypothesis']);
export const TYPE_LABEL = Object.freeze({ goal: 'Your goal, in your words', preference: 'How you like things', barrier: 'What gets in the way', promise: 'What we promised you', outcome: 'What helped, and what didn\'t', hypothesis: 'Something QK wonders about' });
export const SCOPES = Object.freeze(['now', 'remember', 'share']);
export const SCOPE_LABEL = Object.freeze({ now: 'Just now', remember: 'Remember for me', share: 'Share with my coach' });
export const SCOPE_NOTE = Object.freeze({ now: 'Used in this conversation only, then deleted.', remember: 'Kept on this phone. Your coach does not see it.', share: 'Kept on this phone and shown to your coach.' });
export const SENSITIVITY = Object.freeze(['everyday', 'personal', 'sensitive']);
export const JUST_NOW_MS = 2 * 36e5;            // "just now" lasts this conversation: two hours [judgement]
export const EXPIRED_KEEP_MS = 30 * 864e5;      // an expired item can still be seen (and forgotten) for 30 days [judgement]
export const MAX_WORDING = 280;

// Words that make an item sensitive. Matching only ever raises sensitivity, never lowers what the client chose.
const SENSITIVE = /\b(pain|hurts?|injur\w*|doctor|medic\w*|diagnos\w*|illness|sick|pregnan\w*|period|cycle|surgery|operation|therapy|therapist|depress\w*|anxi\w*|panic|grief|griev\w*|died|death|funeral|passed away|divorce|separat\w*|husband|wife|partner|boyfriend|girlfriend|marriage|family|mother|father|mum|mom|dad|son|daughter|child(ren)?|kids?|baby|pray\w*|ramadan|fast(ing)?|religio\w*|church|mosque|masjid|faith|weight|body|eating|binge|ate too)\b/i;
export const looksSensitive = text => SENSITIVE.test(String(text || ''));

const store = S => (S.remember ||= { v: 1, records: [], derived: {}, scheduled: [], consent: true, seq: 0 });
export const accountOf = S => S?.ownerUid || 'local';
const clean = t => String(t ?? '').replace(/\s+/g, ' ').trim();
const rank = s => SENSITIVITY.indexOf(s);

/** Is the client letting QK remember things beyond "just now"? On by default only for what they explicitly choose. */
export const memoryOn = S => store(S).consent !== false;

/**
 * Remember something the client said. Returns the record, or { error } when nothing may be saved.
 * rec: { type, wording (their exact words, required), use (what QK will use it for), scope?, sensitivity?, source?,
 *        until? (one-off: the moment it stops applying), key? (preference name), via? (screen), ...type fields }
 * scope defaults to 'now'. 'remember'/'share' need the client's own choice (pass scope) and memory switched on.
 */
export function add(S, rec = {}, now) {
  if (!(now > 0)) return { error: 'time' };
  const M = store(S), type = rec.type;
  if (!TYPES.includes(type)) return { error: 'type' };
  const wording = clean(rec.wording);
  if (!wording) return { error: 'wording' }; // never invent: no words from the client (or the team), nothing saved
  if (type === 'promise') return { error: 'use addPromise' };
  let scope = SCOPES.includes(rec.scope) ? rec.scope : 'now';
  if (scope !== 'now' && !memoryOn(S)) scope = 'now';
  const auto = looksSensitive(wording) ? 'sensitive' : 'everyday';
  const sensitivity = rank(rec.sensitivity) > rank(auto) ? rec.sensitivity : auto;
  const oneOff = rec.until > 0;
  const r = {
    id: `m${now.toString(36)}-${(++M.seq).toString(36)}`, type, wording: wording.slice(0, MAX_WORDING),
    use: clean(rec.use) || null, scope, sensitivity, source: rec.source || 'client', key: rec.key || null,
    createdAt: now, confirmedAt: now, expiresAt: scope === 'now' ? now + JUST_NOW_MS : oneOff ? rec.until : null, oneOff,
    provenance: { via: rec.via || null, how: rec.source === 'app' ? 'app-noticed, client confirmed' : 'client said it', version: VERSION },
    account: accountOf(S), status: 'active', edits: [],
  };
  if (type === 'outcome') Object.assign(r, { option: rec.option || null, result: rec.result || null });
  if (type === 'hypothesis') Object.assign(r, { evidence: rec.evidence || [], counter: rec.counter || [], confidence: 'tentative' });
  if (type === 'goal') Object.assign(r, { reachedAt: null });
  // Latest explicit preference overrides the older one (same key): the old one is kept as history, not used.
  if (type === 'preference' && r.key) for (const o of M.records) if (o.type === 'preference' && o.key === r.key && o.status === 'active' && o.account === r.account) { o.status = 'replaced'; o.replacedBy = r.id; }
  M.records.push(r); dropDerived(S);
  return r;
}

/** Is this record in use right now? */
export function active(r, now) {
  if (!r || r.status !== 'active') return false;
  return !(r.expiresAt && now >= r.expiresAt);
}

/** Expire and tidy: "just now" items vanish after the conversation; expired one-offs are kept 30 days, then deleted. */
export function purge(S, now) {
  const M = store(S), before = M.records.length;
  for (const r of M.records) if (r.status === 'active' && r.expiresAt && now >= r.expiresAt) { r.status = 'expired'; r.expiredAt = r.expiresAt; }
  M.records = M.records.filter(r => !(r.status === 'expired' && (r.scope === 'now' || now - (r.expiredAt || 0) >= EXPIRED_KEEP_MS)));
  M.scheduled = M.scheduled.filter(x => M.records.some(r => r.id === x.ref && active(r, now)));
  if (M.records.length !== before) dropDerived(S);
  return before - M.records.length;
}

/** What the client sees in "What QK remembers": this account's records, newest first. */
export function list(S, now, { include = ['active'] } = {}) {
  purge(S, now);
  const a = accountOf(S);
  return store(S).records.filter(r => r.account === a && include.includes(r.status) && (r.status !== 'active' || active(r, now))).sort((x, y) => y.confirmedAt - x.confirmedAt);
}
export const get = (S, id) => store(S).records.find(r => r.id === id && r.account === accountOf(S)) || null;

/** The current explicit preference for a key (latest wins), or null. */
export const preference = (S, key, now) => list(S, now).find(r => r.type === 'preference' && r.key === key) || null;

/** Correct the wording. The old wording is kept in the edit history so the client can see what changed. */
export function edit(S, id, wording, now, { scope } = {}) {
  const r = get(S, id), w = clean(wording);
  if (!r || !w || r.type === 'promise') return null;
  r.edits.push({ at: now, from: r.wording, ...(scope && scope !== r.scope ? { scopeFrom: r.scope } : {}) });
  r.wording = w.slice(0, MAX_WORDING); r.confirmedAt = now;
  if (looksSensitive(w) && rank(r.sensitivity) < rank('sensitive')) r.sensitivity = 'sensitive';
  if (scope && SCOPES.includes(scope)) { r.scope = scope === 'now' || memoryOn(S) ? scope : r.scope; if (r.scope === 'now') r.expiresAt = now + JUST_NOW_MS; else if (!r.oneOff) r.expiresAt = null; }
  dropDerived(S);
  return r;
}
/** Change only who may see it (Just now / Remember for me / Share with my coach). */
export const rescope = (S, id, scope, now) => { const r = get(S, id); return r ? edit(S, id, r.wording, now, { scope }) : null; };

/** Stop using it now (kept 30 days in "Expired", then deleted). */
export function expire(S, id, now) {
  const r = get(S, id); if (!r || r.type === 'promise') return null;
  r.status = 'expired'; r.expiresAt = now; r.expiredAt = now; dropDerived(S); cancelFor(S, id);
  return r;
}

/** Forget: the record, its summary cache and anything scheduled from it are deleted. A hypothesis the client called
 *  wrong is remembered only as "don't suggest this again" (its key), never its wording. */
export function forget(S, id, { wrong = false } = {}) {
  const M = store(S), r = get(S, id); if (!r) return false;
  if (r.type === 'promise') return false; // a team promise is closed by the client (resolvePromise), not erased
  M.records = M.records.filter(x => x.id !== id);
  if (wrong && r.type === 'hypothesis' && r.key) (M.rejected ||= []).push(r.key);
  cancelFor(S, id); dropDerived(S);
  return true;
}

/** Consent withdrawn: every personal memory, derived summary and scheduled reminder is deleted, and nothing new is kept
 *  beyond "just now" until the client switches memory back on. Promises stay (service record) without client words. */
export function withdraw(S, now) {
  const M = store(S);
  M.records = M.records.filter(r => r.type === 'promise');
  M.scheduled = []; M.derived = {}; M.rejected = []; M.consent = false; M.withdrawnAt = now;
  return true;
}
export const allowMemory = (S, now) => { const M = store(S); M.consent = true; M.allowedAt = now; return true; };

/** Everything for this account, for the client to keep (Settings → What QK remembers → Export). */
export function exportData(S, now) {
  const a = accountOf(S);
  return { exportedAt: new Date(now).toISOString(), version: VERSION, account: a === 'local' ? 'this phone' : 'your account', memoryOn: memoryOn(S),
    records: store(S).records.filter(r => r.account === a).map(r => ({ ...r })) };
}

/* ---------- Derived data: one cached summary, so "forget" provably clears it ---------- */
function dropDerived(S) { store(S).derived = {}; }
/** A short line per active remembered item, for the Talk screen. Built only from confirmed wording; cached. */
export function summary(S, now) {
  const M = store(S), a = accountOf(S);
  if (M.derived.summary && M.derived.summary.at === now && M.derived.summary.account === a) return M.derived.summary.lines;
  const lines = list(S, now).filter(r => r.type !== 'promise' && r.type !== 'hypothesis').slice(0, 5).map(r => ({ id: r.id, text: r.wording, type: r.type }));
  M.derived = { summary: { at: now, account: a, lines, ids: lines.map(l => l.id) } };
  return lines;
}

/* ---------- Reminders and notifications ---------- */
/** Schedule an in-app reminder from a remembered item (the client asked). Returns the reminder. */
export function schedule(S, id, at, now) {
  const r = get(S, id); if (!r || !active(r, now) || r.scope === 'now') return null;
  const x = { id: `n-${id}-${at}`, ref: id, at }; store(S).scheduled.push(x); return x;
}
function cancelFor(S, id) { const M = store(S); M.scheduled = M.scheduled.filter(x => x.ref !== id); }
/** What a notification or lock screen may say about a remembered item. Sensitive ones never show their words. */
export function notificationText(r) {
  if (!r) return null;
  if (r.sensitivity === 'sensitive' || r.sensitivity === 'personal') return { title: 'QK', body: 'You have a reminder in the app.' };
  return { title: 'QK', body: `Reminder: ${r.wording}` };
}
/** Reminders due now, with lock-screen-safe text. Never one from a forgotten, expired or other-account item. */
export function dueReminders(S, now) {
  purge(S, now);
  return store(S).scheduled.filter(x => x.at <= now).map(x => ({ id: x.id, ...notificationText(get(S, x.ref)) })).filter(x => x.body);
}

/* ---------- The coach copy: only 'share' leaves the phone ---------- */
/** Share-scoped, active items for this account: type, the client's words, intended use, date. Nothing else. */
export function forCoach(S, now) {
  const a = accountOf(S);
  return store(S).records.filter(r => r.account === a && r.scope === 'share' && active(r, now) && r.type !== 'promise' && r.type !== 'hypothesis')
    .map(r => ({ type: r.type, text: r.wording, use: r.use, at: r.confirmedAt }));
}
/** js/sync.js: the care summary plus what the client chose to share, and their check-in preference. */
export function withShared(care, S, now) {
  const shared = forCoach(S, now), checkIn = S?.contactPrefs?.checkIn || null;
  if (!shared.length && !checkIn) return care;
  return { ...(care || {}), ...(shared.length ? { shared } : {}), ...(checkIn ? { checkIn } : {}) };
}

/* ---------- Outcomes: a declined option is not offered again ---------- */
export function declined(S, option, now) { return list(S, now).some(r => r.type === 'outcome' && r.option === option && r.result === 'declined'); }
export function recordOutcome(S, { option, result, wording, scope = 'remember', via }, now) {
  return add(S, { type: 'outcome', option, result, wording: wording || `${result === 'declined' ? 'No thanks to' : 'Tried'}: ${option}`, use: result === 'declined' ? 'So QK does not suggest this again.' : 'So QK knows what helps.', scope, source: 'client', via }, now);
}

/* ---------- Promises (what the team or app committed to) ----------
 * A promise is open until the CLIENT closes it. A person seeing it ("acknowledged") is not the same as it being sorted.
 * Overdue is said plainly. Nothing closes it automatically. */
export function addPromise(S, { commitment, owner, dueAt = null, ref = null, at }, now) {
  const w = clean(commitment); if (!w || !owner) return null;
  const M = store(S), have = ref && M.records.find(r => r.type === 'promise' && r.ref === ref && r.account === accountOf(S));
  if (have) return have;
  const r = { id: `p${(at || now).toString(36)}-${(++M.seq).toString(36)}`, type: 'promise', wording: w, owner, dueAt, ref, state: 'open', createdAt: at || now, confirmedAt: at || now,
    scope: 'remember', sensitivity: 'everyday', source: 'team', account: accountOf(S), status: 'active', edits: [], history: [{ at: at || now, state: 'open' }] };
  M.records.push(r); return r;
}
const setState = (p, state, at) => { if (p.state === state) return; p.state = state; p.history.push({ at, state }); };
/** The support request (js/dash.js S.mindShare) as a promise: QK sees it. It stays on QK's list for 7 days. */
export function syncSupportPromise(S, now, { days = 7 } = {}) {
  const ms = S?.mindShare; if (!ms || ms.answer !== 'struggling' || !(ms.at > 0)) return null;
  const p = addPromise(S, { commitment: 'A person on the QK team sees that you asked for support.', owner: 'QK team', dueAt: ms.at + days * 864e5, ref: `support:${ms.at}`, at: ms.at }, now);
  if (!p) return null;
  if (ms.withdrawnAt) setState(p, 'withdrawn', ms.withdrawnAt);
  else if (ms.ack || ms.ackAt) setState(p, 'acknowledged', ms.ackAt || now);
  else if (ms.deliveredAt && p.state === 'open') { if (!p.deliveredAt) { p.deliveredAt = ms.deliveredAt; p.history.push({ at: ms.deliveredAt, state: 'delivered' }); } }
  return p;
}
const fmt = t => new Date(t).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
/** Where a promise stands, in plain words. key: waiting | overdue | acknowledged | resolved | withdrawn */
export function promiseStatus(p, now) {
  if (!p) return null;
  if (p.resolvedAt) return { key: 'resolved', text: `You said this was sorted on ${fmt(p.resolvedAt)}.` };
  if (p.state === 'withdrawn') return { key: 'withdrawn', text: 'You took this back.' };
  if (p.state === 'acknowledged') return { key: 'acknowledged', text: 'A person has seen it. It stays open here until you tell us it is sorted.' };
  if (p.dueAt && now >= p.dueAt) return { key: 'overdue', text: `Overdue: this was due by ${fmt(p.dueAt)} and has not been seen by a person yet. It stays open here until you close it.` };
  return { key: 'waiting', text: `${p.deliveredAt ? 'Sent. ' : ''}Not seen by a person yet.${p.dueAt ? ` Due by ${fmt(p.dueAt)}.` : ''}` };
}
/** Open promises: anything not closed by the client and not taken back. */
export const openPromises = (S, now) => store(S).records.filter(r => r.type === 'promise' && r.account === accountOf(S) && !r.resolvedAt && r.state !== 'withdrawn');
/** The client says it is sorted. Only the client can do this. */
export function resolvePromise(S, id, now) { const p = get(S, id); if (!p || p.type !== 'promise' || p.resolvedAt) return null; p.resolvedAt = now; p.history.push({ at: now, state: 'resolved' }); return p; }

/* ---------- Goals ---------- */
export const goals = (S, now) => list(S, now).filter(r => r.type === 'goal');
/** The client says they reached a goal. The goal is retired (never pushed again); membership is untouched. */
export function goalReached(S, id, now) { const g = get(S, id); if (!g || g.type !== 'goal') return null; g.reachedAt = now; g.status = 'reached'; dropDerived(S); return g; }
