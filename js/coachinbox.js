// Messages from the coach, on the member's phone (follow-up brief, 19 Dec 2026, Phase 4). Pure: no DOM, no network.
//
// Four states, never merged:
//   received  (gotAt)    the app fetched it from the server. The server may be told "delivered" (messages.delivered_at,
//                         20261219_message_delivery.sql); older servers without that column are simply not told.
//   available            stored on this phone for THIS signed-in account only (S.coachInbox.uid), readable offline in
//                         Me › Your coach. Signing out or another account signing in removes it.
//   displayed (shownAt)  actually put on screen while the app was in front: a pop-up, or the list opened. A pop-up or a
//                         line read aloud that was only scheduled is NOT displayed.
//   read      (readAt)   the member pressed "Mark as read". Only this sends messages.read_at, and the phone counts the
//                         receipt as sent (ackAt) only once the server confirmed it. Fetching or showing never does.
//
// Stored as S.coachInbox = { uid, items: [{ id, kind, title, body, at, gotAt, shownAt?, readAt?, ackAt?, deliveredSent? }] }.

export const KEEP = 60; // newest messages kept on the phone [J]: enough for months of cheers; unread ones are never dropped

const clean = (v, n) => String(v ?? '').slice(0, n);

/** This account's inbox, or null when the stored one belongs to nobody or someone else. */
export function inbox(S, uid) {
  const b = S?.coachInbox;
  return uid && b && b.uid === uid && Array.isArray(b.items) ? b : null;
}

/** Store fetched rows for `uid`. A stored inbox of another account is dropped first. Returns the items that are new.
 *  The same message fetched again (it stays unread on the server until read) is kept once. */
export function receive(S, uid, rows, now = Date.now()) {
  if (!uid || !S) return [];
  if (S.coachInbox?.uid !== uid) S.coachInbox = { uid, items: [] };
  const box = S.coachInbox, have = new Set(box.items.map(i => i.id)), fresh = [];
  for (const r of Array.isArray(rows) ? rows : []) {
    const id = Number(r?.id); if (!Number.isFinite(id) || have.has(id) || !r.body) continue;
    const it = { id, kind: clean(r.kind || 'cheer', 20), title: r.title ? clean(r.title, 60) : null, body: clean(r.body, 500), at: Date.parse(r.created_at) || now, gotAt: now };
    box.items.push(it); have.add(id); fresh.push(it);
  }
  box.items.sort((a, b) => b.at - a.at); // newest first
  const unread = box.items.filter(i => !i.readAt), read = box.items.filter(i => i.readAt);
  box.items = [...unread, ...read.slice(0, Math.max(0, KEEP - unread.length))].sort((a, b) => b.at - a.at);
  return fresh;
}

const find = (S, uid, id) => inbox(S, uid)?.items.find(i => i.id === Number(id)) || null;
export const items = (S, uid) => inbox(S, uid)?.items || [];
export const unread = (S, uid) => items(S, uid).filter(i => !i.readAt);
/** Received but never on screen and not read: what may still be popped up. Oldest first. */
export const due = (S, uid) => unread(S, uid).filter(i => !i.shownAt).sort((a, b) => a.at - b.at);

/** It was on screen (app in front). Returns true when that is new. */
export function shown(S, uid, id, now = Date.now()) {
  const it = find(S, uid, id); if (!it || it.shownAt) return false;
  it.shownAt = now; return true;
}
/** The member pressed "Mark as read". Returns the ids that changed. */
export function markRead(S, uid, ids, now = Date.now()) {
  const out = [];
  for (const id of [].concat(ids)) { const it = find(S, uid, id); if (it && !it.readAt) { it.readAt = now; it.shownAt ||= now; out.push(it.id); } }
  return out;
}
/** Read on the phone, receipt not yet confirmed by the server. */
export const pendingAcks = (S, uid) => items(S, uid).filter(i => i.readAt && !i.ackAt).map(i => i.id);
/** The server confirmed the read receipts. */
export function acked(S, uid, ids, now = Date.now()) { for (const id of ids) { const it = find(S, uid, id); if (it) it.ackAt = now; } }
/** Received, server not yet told "delivered". */
export const pendingDelivered = (S, uid) => items(S, uid).filter(i => !i.deliveredSent).map(i => i.id);
export function deliveredSent(S, uid, ids) { for (const id of ids) { const it = find(S, uid, id); if (it) it.deliveredSent = true; } }

/** Sign-out, account change or "delete my data": nothing of that account stays readable on the phone. */
export function forget(S) { if (S) delete S.coachInbox; }

/**
 * What the coach dashboard may say about one sent message (row from public.messages). Never claims more than the
 * server knows: read_at = the member pressed "Mark as read" (or an app from before 19 Dec 2026 fetched it, which set
 * read_at on fetch); delivered_at = the app received it; neither = sent, not yet on the phone.
 */
export function coachStatus(row) {
  if (row?.read_at) return { key: 'read', text: 'Read' };
  if (row?.delivered_at) return { key: 'delivered', text: 'Delivered, not read yet' };
  // A server without the delivered_at column cannot tell "on the phone" from "not yet": say only what is known.
  if (!row || !('delivered_at' in row)) return { key: 'sent', text: 'Sent, not read yet' };
  return { key: 'sent', text: 'Sent, not on their phone yet' };
}
