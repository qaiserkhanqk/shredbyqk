// Coach dashboard: the coach's own desk (five-star roadmap, Coaching, 22 Dec 2026). Private notes and tags per client,
// plus the shelf the other desk features keep their data on (saved templates: js/coach-templates.js; weekly review
// marks: js/coach-review.js; "done for today" ticks: js/coach-triage.js).
// WHERE IT LIVES: in this browser only (localStorage, one record per coach account, key DESK_KEY). It is never sent
// to the coach server and a client never sees it: the server has no table a client cannot read for this yet
// (docs/roadmap/coaching.md, Needs QK, gives the SQL). Because it is one browser only, the page offers a backup file
// (backup / restore below). Nothing here reads or changes what a client's phone uploads.
// Pure functions over plain objects, unit tested (tests/coach-notes.test.mjs); the page does the reading and saving.
import { cleanTemplates } from './coach-templates.js';
import { cleanReviews } from './coach-review.js';
import { pruneDone } from './coach-triage.js';

export const DESK_KEY = 'qk_coach_desk';
export const BACKUP_KIND = 'shred-coach-desk';
export const LIMITS = Object.freeze({ note: 2000, perClient: 200, tags: 8, tag: 24 });
const ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/; // client ids: a server uuid, a demo id ('d1') or 'this-phone'
const str = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const body = (v, max) => String(v ?? '').replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, max); // a note keeps its line breaks
const iso = v => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? new Date(Date.parse(v)).toISOString() : null);

export const blankDesk = () => ({ notes: {}, tags: {}, templates: cleanTemplates(null), reviews: {}, done: {} });

function cleanNote(n) {
  if (!n || typeof n !== 'object') return null;
  const text = body(n.text, LIMITS.note), at = iso(n.at); if (!text || !at || typeof n.id !== 'string' || !n.id) return null;
  const edited = iso(n.edited);
  return { id: n.id.slice(0, 40), at, text, ...(edited && edited > at ? { edited } : {}), ...(n.pin ? { pin: true } : {}) };
}
/** Tags as the coach typed them, tidied: no blanks, no repeats (case-blind), at most LIMITS.tags. */
export function cleanTags(list) {
  const out = [], seen = new Set();
  for (const t of Array.isArray(list) ? list : String(list ?? '').split(',')) { const s = str(t, LIMITS.tag), k = s.toLowerCase(); if (s && !seen.has(k)) { seen.add(k); out.push(s); } }
  return out.slice(0, LIMITS.tags);
}
/** A desk read from storage or a backup file: only what this code understands, within the limits. */
export function cleanDesk(x, now = Date.now()) {
  const d = blankDesk(); if (!x || typeof x !== 'object') return d;
  for (const [id, list] of Object.entries(x.notes || {})) { if (!ID.test(id) || !Array.isArray(list)) continue; const ns = list.map(cleanNote).filter(Boolean).slice(0, LIMITS.perClient); if (ns.length) d.notes[id] = ns; }
  for (const [id, list] of Object.entries(x.tags || {})) { if (!ID.test(id)) continue; const ts = cleanTags(list); if (ts.length) d.tags[id] = ts; }
  d.templates = cleanTemplates(x.templates); d.reviews = cleanReviews(x.reviews); d.done = pruneDone(x.done, now);
  return d;
}

/* ---- one record per coach account, so two coaches sharing a browser never see each other's notes ---- */
export const coachKey = id => (typeof id === 'string' && id ? id.slice(0, 64) : 'demo');
/** @param all the parsed storage value ({ v:1, coaches: { [coachId]: desk } }) */
export const readDesk = (all, coachId, now = Date.now()) => cleanDesk(all?.coaches?.[coachKey(coachId)], now);
export const writeDesk = (all, coachId, desk) => ({ v: 1, coaches: { ...(all && typeof all.coaches === 'object' && all.coaches ? all.coaches : {}), [coachKey(coachId)]: desk } });

/* ---- notes ---- */
let seq = 0;
const newId = now => `n${now.toString(36)}${(seq = (seq + 1) % 1296).toString(36).padStart(2, '0')}`;
/** Adds a note for a client. @returns the note, or null when there is nothing to save (or the client is full). */
export function addNote(desk, clientId, text, now = Date.now()) {
  const t = body(text, LIMITS.note); if (!t || !ID.test(String(clientId))) return null;
  const list = (desk.notes[clientId] ||= []); if (list.length >= LIMITS.perClient) return null;
  const n = { id: newId(now), at: new Date(now).toISOString(), text: t }; list.push(n); return n;
}
export function editNote(desk, clientId, noteId, text, now = Date.now()) {
  const n = (desk.notes[clientId] || []).find(x => x.id === noteId), t = body(text, LIMITS.note); if (!n || !t) return null;
  if (t !== n.text) { n.text = t; n.edited = new Date(now).toISOString(); } return n;
}
export function deleteNote(desk, clientId, noteId) {
  const list = desk.notes[clientId] || [], i = list.findIndex(x => x.id === noteId); if (i < 0) return false;
  list.splice(i, 1); if (!list.length) delete desk.notes[clientId]; return true;
}
export function togglePin(desk, clientId, noteId) { const n = (desk.notes[clientId] || []).find(x => x.id === noteId); if (!n) return null; if (n.pin) delete n.pin; else n.pin = true; return n; }
/** A client's notes for display: pinned first, then newest first. */
export const notesFor = (desk, clientId) => [...(desk?.notes?.[clientId] || [])].sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
export const noteCount = (desk, clientId) => (desk?.notes?.[clientId] || []).length;

/* ---- tags ---- */
export function setTags(desk, clientId, list) { if (!ID.test(String(clientId))) return []; const t = cleanTags(list); if (t.length) desk.tags[clientId] = t; else delete desk.tags[clientId]; return t; }
export const tagsFor = (desk, clientId) => desk?.tags?.[clientId] || [];
/** Every tag in use with how many clients carry it, most used first: [{ tag, n }]. Only clients still on the list count. */
export function allTags(desk, ids = null) {
  const by = new Map(), keep = ids ? new Set(ids) : null;
  for (const [id, ts] of Object.entries(desk?.tags || {})) { if (keep && !keep.has(id)) continue; for (const t of ts) { const k = t.toLowerCase(), e = by.get(k) || { tag: t, n: 0 }; e.n++; by.set(k, e); } }
  return [...by.values()].sort((a, b) => b.n - a.n || a.tag.localeCompare(b.tag));
}
export const hasTag = (desk, clientId, tag) => tagsFor(desk, clientId).some(t => t.toLowerCase() === String(tag || '').toLowerCase());

/** Notes whose text contains q (case-blind), newest first: [{ clientId, note }]. */
export function searchNotes(desk, q) {
  const s = String(q || '').trim().toLowerCase(); if (!s) return [];
  return Object.entries(desk?.notes || {}).flatMap(([clientId, list]) => list.filter(n => n.text.toLowerCase().includes(s)).map(note => ({ clientId, note }))).sort((a, b) => (a.note.at < b.note.at ? 1 : -1));
}

/* ---- backup file: the only copy outside this browser, made and kept by the coach ---- */
// 22 Dec 2026: the file is dated with the coach's own calendar date. It used the UTC date (toISOString), so a backup
// saved in Dubai before 04:00 (Karachi before 05:00) was named with yesterday's date.
export const backupName = (now = Date.now()) => { const d = new Date(now), p2 = n => String(n).padStart(2, '0'); return `${BACKUP_KIND}-${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}.json`; };
/** names: { clientId: name } so the file can be read by a person; the names are not used when restoring. */
export function backup(desk, { now = Date.now(), names = {} } = {}) {
  const d = cleanDesk(desk, now), ids = new Set([...Object.keys(d.notes), ...Object.keys(d.tags)]);
  return { kind: BACKUP_KIND, v: 1, exportedAt: new Date(now).toISOString(), names: Object.fromEntries([...ids].filter(id => names[id]).map(id => [id, str(names[id], 80)])), desk: { notes: d.notes, tags: d.tags, templates: d.templates, reviews: d.reviews } };
}
/**
 * Merges a backup into the desk: nothing already here is lost. A note with the same id keeps whichever copy was
 * written or edited last; tags are joined; templates are added by id. @returns { ok, added, updated, error }
 */
export function restore(desk, file, now = Date.now()) {
  if (!file || file.kind !== BACKUP_KIND || file.v !== 1 || typeof file.desk !== 'object') return { ok: false, added: 0, updated: 0, error: 'This is not a coach desk backup file.' };
  const inc = cleanDesk(file.desk, now); let added = 0, updated = 0;
  for (const [id, list] of Object.entries(inc.notes)) {
    const mine = (desk.notes[id] ||= []);
    for (const n of list) {
      const cur = mine.find(x => x.id === n.id);
      if (!cur) { if (mine.length < LIMITS.perClient) { mine.push(n); added++; } }
      else if ((n.edited || n.at) > (cur.edited || cur.at)) { Object.assign(cur, n); if (!n.pin) delete cur.pin; if (!n.edited) delete cur.edited; updated++; }
    }
    if (!mine.length) delete desk.notes[id];
  }
  for (const [id, ts] of Object.entries(inc.tags)) setTags(desk, id, [...tagsFor(desk, id), ...ts]);
  for (const k of ['messages', 'programmes']) for (const t of inc.templates[k]) if (!desk.templates[k].some(x => x.id === t.id)) { desk.templates[k].push(t); added++; }
  desk.templates = cleanTemplates(desk.templates);
  for (const [wk, by] of Object.entries(inc.reviews)) for (const [id, r] of Object.entries(by)) { const cur = desk.reviews[wk]?.[id]; if (!cur || r.at > cur.at) (desk.reviews[wk] ||= {})[id] = r; }
  desk.reviews = cleanReviews(desk.reviews);
  return { ok: true, added, updated, error: null };
}
