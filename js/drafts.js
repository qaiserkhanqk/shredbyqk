// Draft-keeping for typed text (reliability, 22 Dec 2026: docs/roadmap/reliability.md).
// Text typed into a note or message box used to live only in the page: a reload, iOS closing the app in the
// background, or a sheet closed by accident lost it. Only the sign-up kept a draft (shred_signup_draft).
// Now, for the free-text boxes listed in FIELDS:
//   • what is typed is kept on this phone (localStorage 'shred_drafts_v1') as it is typed, and at once when the app goes
//     to the background;
//   • when the same box is next opened empty, the app offers "Put it back" (it never fills a box by itself, so a note
//     that was in fact saved is not entered twice);
//   • a draft is dropped when the box is emptied, when its text is found in what the app has saved (the note was
//     saved), when it is older than seven days, or when another account owns the phone's data;
//   • drafts never leave the phone and go with "Delete all my data" (js/owner.js lists the store as personal).
// Number fields and choice chips are not covered: they are saved (or lost) with their own sheet. See the report.
const KEY = 'shred_drafts_v1', MAX_AGE = 7 * 864e5, MAX_LEN = 4000;

/** Boxes whose text is kept, by element id. */
export const FIELDS = {
  chatText: 'message to your coach', doneNote: 'workout note', talkText: 'Talk to Muhammad', jdNote: 'joint note', jrWhy: 'review request',
  clNote: 'note', foodSearch: 'meal', cnSummary: 'summary',
};

const read = ls => { try { const o = JSON.parse(ls.getItem(KEY) || 'null'); return o && typeof o === 'object' && o.items && typeof o.items === 'object' ? o : { items: {} }; } catch { return { items: {} }; } };
const write = (ls, o) => { try { if (Object.keys(o.items).length) ls.setItem(KEY, JSON.stringify(o)); else ls.removeItem(KEY); return true; } catch { return false; } };

/** Keeps (or, for empty text, drops) the draft of one box for one owner. */
export function keep(id, text, { ls = globalThis.localStorage, owner = null, now = Date.now() } = {}) {
  if (!(id in FIELDS)) return false;
  const o = read(ls), t = String(text ?? '');
  if (o.owner !== undefined && o.owner !== owner) o.items = {}; // another account's drafts are never kept alongside
  o.owner = owner;
  if (t.trim() === '') delete o.items[id]; else o.items[id] = { v: t.slice(0, MAX_LEN), at: now };
  return write(ls, o);
}
export function drop(id, { ls = globalThis.localStorage } = {}) { const o = read(ls); if (!(id in o.items)) return; delete o.items[id]; write(ls, o); }

/** The draft to offer for a box, or null. `saved`: the app's saved state as text (JSON) or a function giving it, to
 *  recognise a note that was saved. */
export function offer(id, { ls = globalThis.localStorage, owner = null, now = Date.now(), saved = '' } = {}) {
  const o = read(ls), d = o.items[id];
  if (!d || typeof d.v !== 'string') return null;
  const gone = () => { delete o.items[id]; write(ls, o); return null; };
  if ((o.owner ?? null) !== owner) return null;          // not this account's: never shown (and dropped at the next keep)
  if (!(now - d.at < MAX_AGE) || d.v.trim() === '') return gone();
  const inner = JSON.stringify(d.v.trim()).slice(1, -1);
  const text = typeof saved === 'function' ? saved() : saved; // only read when there is a draft to check
  if (inner.length >= 3 && text && text.includes(inner)) return gone(); // it was saved after all
  return d.v;
}

/**
 * Wires the page: keeps drafts as the person types and offers them back.
 * host: { owner(): string|null, saved(): string, ask(message, label, fn) }.
 */
export function initDrafts(host, { doc = globalThis.document, ls = globalThis.localStorage, win = globalThis } = {}) {
  const typed = new Map(), session = new Set(); let timer = null; // session: boxes typed into since this page opened
  const flush = () => { clearTimeout(timer); timer = null; for (const [id, v] of typed) keep(id, v, { ls, owner: host.owner() }); typed.clear(); };
  const field = t => (t && t.id in FIELDS && /^(TEXTAREA|INPUT)$/.test(t.tagName) ? t : null);
  doc.addEventListener('input', e => { const t = field(e.target); if (!t) return; typed.set(t.id, t.value); session.add(t.id); clearTimeout(timer); timer = setTimeout(flush, 400); }, true);
  doc.addEventListener('visibilitychange', () => { if (doc.hidden) flush(); });
  win.addEventListener?.('pagehide', flush);
  // The app emptied a box itself after sending or saving (no input event): that draft is done.
  // Only boxes typed into since this page opened: after a reload an empty box with a draft is waiting to be offered.
  const swept = () => { for (const id of [...session]) { const el = doc.getElementById(id); if (el && el.isConnected && el.value === '' && !typed.has(id)) { drop(id, { ls }); session.delete(id); } } };
  doc.addEventListener('click', () => setTimeout(swept, 600), true);
  doc.addEventListener('submit', () => setTimeout(swept, 600), true);
  const offered = new Set();
  doc.addEventListener('focusin', e => {
    const t = field(e.target); if (!t || t.value !== '' || offered.has(t)) return;
    flush();
    const v = offer(t.id, { ls, owner: host.owner(), saved: () => host.saved() }); if (v == null) return;
    offered.add(t);
    host.ask('You had typed something here that was not saved.', 'Put it back', () => { if (t.isConnected && t.value === '') { t.value = v; t.dispatchEvent(new Event('input', { bubbles: true })); try { t.focus(); } catch {} } });
  });
  return { flush };
}
