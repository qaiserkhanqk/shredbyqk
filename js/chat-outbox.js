// Chat delivery on the phone (25 Dec 2026, Brief 01 section 5). Pure logic, no DOM, no network: js/chatui.js uses it.
//
// Before this: a message that failed to send was taken off the screen and put back in the box; every refresh replaced
// the list with the server's rows, so anything the phone had added (the message being sent, a local answer) could
// vanish; "Muhammad is typing…" showed for 45 seconds whether or not anything was working on a reply; and the open
// chat asked the server every 3 seconds for as long as it was open.
//
// Now: each message the person sends has a stable key and one honest state; local and server rows are merged by that
// key; the checked reply comes straight back from the server when it can; and a bounded poll with backoff is only the
// safety net. Nothing here ever says a person has seen a message.
//
//   queued     waiting its turn behind an earlier message of theirs
//   offline    no connection: kept on this phone, sent when the connection is back
//   sending    going to the server now
//   delivered  the server has it (and, when an AI reply was asked for, that request has been made)
//   review     the server has it and a person will answer (no AI: under 18, no consent, or the assistant handed it over)
//   failed     the server did not take it: stays on screen with Retry; the same key is used again, so never a duplicate
import { aiAllowed } from './aigate.js'; // the route helper refuses by itself for under-18s and unknown age

export const STATES = Object.freeze(['queued', 'offline', 'sending', 'delivered', 'review', 'failed']);
export const RETRY_AFTER_MS = Object.freeze([2000, 8000, 30000]); // [J] three automatic tries, then it waits for a tap or for the connection to return
export const MATCH_WINDOW_MS = 3 * 60e3; // [J] a server row with the same words within three minutes is the same message (servers without the key column)

let seq = 0;
const rand = () => (globalThis.crypto?.randomUUID ? crypto.randomUUID().replace(/-/g, '').slice(0, 24) : `${Date.now().toString(36)}${(++seq).toString(36)}${Math.random().toString(36).slice(2, 10)}`);
/** A message the person just sent. key: stable, at most 40 characters (chats.client_key), reused on every retry. */
export function newLocal(text, { now = Date.now(), key = 'm' + rand(), online = true } = {}) {
  return { id: 'local' + key, key, sender: 'client', body: String(text).slice(0, 2000), created_at: new Date(now).toISOString(), state: online ? 'queued' : 'offline', tries: 0 }; // the sender (js/chatui.js pump) marks it 'sending' in the same tick when it is this message's turn
}
const isLocalId = id => typeof id === 'string' && !/^\d+$/.test(id) && !/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(id);
const at = r => Date.parse(r?.created_at) || 0;
/**
 * One list from the server's rows and what this phone is holding. Server rows win; a local row is dropped only when
 * the server row that replaces it is there (same key, or the same words from the client within MATCH_WINDOW_MS).
 * Local-only answers given on the phone (a food preview, a fixed safety reply, a note) are kept for this session.
 * Order: by time, stable. Never drops a message that has not reached the server.
 */
export function mergeRows(server = [], local = [], { now = Date.now(), keepLocalMs = 12 * 3600e3 } = {}) {
  const seen = new Set(), srv = [];
  for (const r of server || []) { const k = String(r.id); if (seen.has(k)) continue; seen.add(k); srv.push(r); }
  const keys = new Set(srv.map(r => r.client_key).filter(Boolean)), used = new Set();
  const twin = l => srv.find(r => !used.has(r) && r.sender === l.sender && r.body === l.body && Math.abs(at(r) - at(l)) <= MATCH_WINDOW_MS);
  const kept = [];
  for (const l of local || []) {
    if (!isLocalId(l.id)) continue; // an older copy of a server row: the fresh one is in srv
    if (l.sender === 'client' && l.key) {
      if (keys.has(l.key)) continue; // the server has this exact message
      if (l.state === 'delivered' || l.state === 'review' || l.state === 'sending') { const t = twin(l); if (t) { used.add(t); continue; } }
      kept.push(l); continue;
    }
    if (l.pendingServer) { // the checked reply the server sent straight back: gone once the saved row is in the list
      const t = srv.find(r => !used.has(r) && r.sender !== 'client' && r.body === l.body); if (t) { used.add(t); continue; }
      if (now - at(l) > 10 * 60e3) continue; // never confirmed by the server within ten minutes: not shown as a reply any longer
      kept.push(l); continue;
    }
    if (now - at(l) <= keepLocalMs) kept.push(l); // answers made on this phone
  }
  return [...srv, ...kept].map((r, i) => [r, i]).sort((a, b) => at(a[0]) - at(b[0]) || a[1] - b[1]).map(x => x[0]);
}
/** The small line under a message the person sent. Nothing for an ordinary delivered message that already has a reply. */
export function stateLine(row, { coachName = 'QK', botName = 'Muhammad', replied = false } = {}) {
  switch (row?.state) {
    case 'queued': return 'Waiting to send';
    case 'offline': return 'No connection. Kept on this phone and sent when you are back online.';
    case 'sending': return 'Sending…';
    case 'failed': return 'Not sent.';
    case 'review': return replied ? '' : `Delivered. ${coachName} replies to this one himself.`;
    case 'delivered': return replied ? '' : row.asked === 'none' ? `Delivered. ${botName} replies within about a minute.` : 'Delivered';
    default: return '';
  }
}
/** What to do with a failed send. { retryInMs } for an automatic try, or { wait: 'tap' } once the tries are used up. */
export function afterFailure(row) { const n = row.tries || 0; return n < RETRY_AFTER_MS.length ? { retryInMs: RETRY_AFTER_MS[n] } : { wait: 'tap' }; }
/** Which message goes next: the oldest that is not delivered, one at a time, so a conversation keeps its order. */
export function nextToSend(rows = [], { online = true } = {}) {
  const mine = rows.filter(r => r.sender === 'client' && r.key && !['delivered', 'review'].includes(r.state));
  if (!mine.length || mine.some(r => r.state === 'sending')) return null;
  if (!online) return null;
  const first = mine[0]; return first.state === 'failed' && first.hold ? null : first;
}
/** Mark everything unsent for the connection as it is now (shown at once when the phone goes offline or comes back). */
export function markConnection(rows = [], online) {
  for (const r of rows) { if (r.sender !== 'client' || !r.key || ['delivered', 'review', 'sending'].includes(r.state)) continue;
    if (!online) r.state = 'offline'; else if (r.state === 'offline') r.state = 'queued'; }
  return rows;
}
/**
 * The recovery poll. Returns the wait before the next check, or null for "do not poll now".
 *   waitingReply: a delivered message of theirs has no answer yet → 2 s, 3 s, 5 s, 8 s … up to 30 s
 *   otherwise (chat open, nothing owed) → 30 s, doubling to 2 minutes
 *   hidden tab, chat closed or offline → no polling; it starts again when the chat is seen or the phone reconnects
 */
export const POLL = Object.freeze({ waitMin: 2000, waitMax: 30000, idleMin: 30000, idleMax: 120000 });
export function nextPollDelay({ prev = 0, waitingReply = false, wasWaiting = false, changed = false, open = true, visible = true, online = true, rand = Math.random } = {}) {
  if (!open || !visible || !online) return null;
  const [min, max] = waitingReply ? [POLL.waitMin, POLL.waitMax] : [POLL.idleMin, POLL.idleMax];
  const restart = changed || waitingReply !== wasWaiting || !prev;
  const base = restart ? min : Math.min(max, Math.max(min, Math.round(prev * 1.6)));
  return Math.round(base * (0.9 + 0.2 * rand())); // a little jitter so many phones do not ask in step
}
/** Is a reply still owed? The last message is the client's, it reached the server, and nothing has answered it. */
export function replyOwed(rows = []) { const last = rows[rows.length - 1]; return !!last && last.sender === 'client' && (!last.key || last.state === 'delivered' || last.state === 'review'); }
/** Unsent messages to keep across a restart: only what has not reached the server, only its words, key and time. */
export function toKeep(rows = []) { return rows.filter(r => r.sender === 'client' && r.key && !['delivered', 'review'].includes(r.state)).slice(-20).map(r => ({ key: r.key, body: r.body, created_at: r.created_at })); }
export function fromKept(list = [], { online = true } = {}) { return (Array.isArray(list) ? list : []).filter(x => x && typeof x.key === 'string' && typeof x.body === 'string').map(x => ({ id: 'local' + x.key, key: x.key, sender: 'client', body: x.body.slice(0, 2000), created_at: x.created_at || new Date().toISOString(), state: online ? 'queued' : 'offline', tries: 0 })); }
/** Keep the reader where they are: scroll to the newest only if they were already at the bottom, or they just sent something. */
export function shouldStick({ scrollTop = 0, clientHeight = 0, scrollHeight = 0, justSent = false, slack = 80 } = {}) { return justSent || scrollHeight - (scrollTop + clientHeight) <= slack; }
/**
 * Where the app asks for the assistant's answer. An address is used only when it was set on purpose, or the food
 * server is this project's own Node server (which has /chat). The Supabase chat function (supabase/functions/chat, 27 Dec
 * 2026) has its own address: once it is deployed, CHAT.endpoint is set to it. The Supabase FOOD address has no /chat, so there the
 * answer comes from the recovery worker and the app says "within about a minute" instead of pretending to type.
 */
export function chatRoute({ chatEndpoint = '', photoEndpoint = '', adult = aiAllowed() } = {}) {
  if (adult !== true) return { url: '', mode: 'none', why: 'under 18 or age unknown: nothing is sent to an AI server' };
  const set = String(chatEndpoint || '').trim();
  if (set) return /^https:\/\/|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(set) ? { url: set, mode: 'direct', why: 'CHAT.endpoint is set' } : { url: '', mode: 'worker', why: 'CHAT.endpoint must be an https address' };
  const photo = String(photoEndpoint || '').trim();
  if (photo && !photo.includes('/functions/v1/')) return { url: photo.replace(/\/food-vision.*$|\/?$/, '/chat'), mode: 'direct', why: 'the food server also answers /chat' };
  return { url: '', mode: 'worker', why: photo ? 'the food address is a Supabase function, which has no /chat: set CHAT.endpoint to the chat server, or run the recovery worker' : 'no chat or food server is set' };
}
