// Workout sets to the coach server: every new set, back-dated set, edit and deletion, delivered once and never
// resurrected (QK follow-up brief, 19 Dec 2026, Phase 2). Tested by tests/setsync.test.mjs (fake server, both server
// generations) and tests/setsync.pglite.mjs (the real SQL).
//
// Before: js/sync.js sent only sets newer than a high-water mark (s.at > mark.sessions). A set logged for yesterday
// after today's sync, an edited weight or reps, and an undone set never reached the coach.
//
// Now a ledger on the phone (S.cloud.sets) remembers, per set, what this phone last sent and what the server
// confirmed:
//   • identity: the set's own key, `${ex}@${at}`, which is exactly the server's primary key (client_id, at, ex). Sets
//     are never re-timed when edited (js/app.js edits in place), so the key never changes; old rows stay compatible.
//   • every change found (new, edited, deleted) raises the set's revision `rev`; `ack` is the revision the server
//     confirmed. Anything with rev > ack is still to send: it survives a failed request, a lost reply and a restart,
//     because the ledger is part of the saved state. An operation is cleared only by the server's reply.
//   • a deletion is sent as a tombstone (no numbers, just the key). It is sent even if the set never got through,
//     so a lost reply can never leave a deleted set on the server.
//   • each operation carries an id (device:key:rev:content fingerprint) and the server revision this phone last saw (`base_rev`). On a
//     server with supabase/migrations/20261219_session_sync.sql, sync_sets applies it only if nothing changed there
//     since; a retry of an applied operation is recognised by its id. When two phones changed the same set, the later
//     edit wins, a deletion beats an edit, a deleted set is never brought back, and the losing value is kept in
//     public.session_conflicts. When the server kept the other version, this phone takes it too and notes it in
//     S.cloud.setConflicts.
//   • an older server (no sync_sets: 404) still gets every change: upserts on (client_id, at, ex) as before, and a
//     DELETE for removed sets. It cannot detect conflicts; that needs the migration.
// Apple Watch sets reach S.sessions after js/workoutsync.js has settled them (its own conflict rules are untouched);
// here they are ordinary sets, whatever their timestamp.
import { staysHere } from './mommyplans.js';


export const LEDGER_VERSION = 1;
export const CHUNK = 200;                 // rows per request [J]
export const TOMBSTONE_KEEP_MS = 400 * 864e5; // a confirmed deletion is forgotten after 400 days [J] (past any board review)
export const MAX_CONFLICTS = 20;

/** A local set → the server's content columns (numbers only). */
export const setContent = s => ({
  name: s.name ?? null, reps: s.reps ?? null, good: s.good ?? null, kg: s.kg ?? null, secs: s.secs ?? null,
  target: s.target ?? null, guided: !!s.guided, faults: s.faults || null, vl: s.vl ?? null,
});
/** A local set → a server row (numbers only). */
export const sessionRow = (uid, s) => ({ client_id: uid, at: new Date(s.at).toISOString(), ex: s.ex, ...setContent(s) });
/** A finished class as a set row (a training day for the coach). */
export const classSet = c => ({ at: c.at, ex: 'class:' + c.class, name: c.name, reps: 0, good: 0, secs: (c.minutes || 0) * 60, guided: true });
export const setKey = s => `${s.ex}@${+s.at}`;
const keyParts = k => { const i = k.lastIndexOf('@'); return { ex: k.slice(0, i), at: +k.slice(i + 1) }; };
// Short content fingerprint (djb2) for operation ids: a restored backup on a second phone carries the same device id
// and revision numbers, so the id must also say what the change was. A true retry is identical; a different edit is not.
const fp = t => { let x = 5381; for (let i = 0; i < t.length; i++) x = ((x << 5) + x + t.charCodeAt(i)) | 0; return (x >>> 0).toString(36); };
// What a set holds, as a short fingerprint (the ledger stays small: one short entry per set).
const hash = s => fp(JSON.stringify(setContent(s)));
const randomId = () => (globalThis.crypto?.randomUUID?.() || `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`);

/** Every set this phone holds that belongs on the server, by key: real sets (no demo) and finished classes. */
export function localSets(S) {
  // Moves that would point to a pregnancy plan never go to the server or the coach (js/mommyplans.js, 29 Dec 2026).
  const out = new Map();
  for (const s of S.sessions || []) if (!s.demo && s.ex != null && Number.isFinite(+s.at) && !staysHere(S, s)) out.set(setKey(s), { set: s, src: s, list: 'sessions' });
  for (const c of S.classes || []) if (c && c.class && Number.isFinite(+c.at)) { const s = classSet(c); out.set(setKey(s), { set: s, src: c, list: 'classes' }); }
  return out;
}

/**
 * Compare what the phone holds with the ledger and record every change as a new revision. Pure apart from S.cloud.sets.
 * A ledger made for another account is discarded (its confirmations mean nothing for this one): every set is then sent
 * again, which the server treats as idempotent.
 */
export function reconcile(S, uid, now = Date.now()) {
  S.cloud ||= {};
  let L = S.cloud.sets;
  if (!L || L.v !== LEDGER_VERSION || L.uid !== uid) L = S.cloud.sets = { v: LEDGER_VERSION, uid, dev: L?.dev || randomId(), items: {} };
  const live = localSets(S), items = L.items;
  for (const [k, x] of live) {
    const e = items[k], h = hash(x.set);
    if (!e) items[k] = { h, rev: 1, ack: 0, srv: 0, ed: +x.src.editedAt || now };
    else if (e.del || e.h !== h) { e.h = h; e.del = false; e.rev++; e.ed = +x.src.editedAt || now; }
  }
  for (const [k, e] of Object.entries(items)) {
    if (live.has(k)) continue;
    if (!e.del) { e.del = true; e.rev++; e.ed = now; continue; }
    if (e.ack >= e.rev && now - (e.ed || 0) > TOMBSTONE_KEEP_MS) delete items[k];
  }
  return L;
}

/** Operations still waiting for the server's confirmation. */
export const pending = L => Object.entries(L?.items || {}).filter(([, e]) => e.rev > (e.ack || 0));

/** One operation in the shape public.sync_sets takes. */
export function opRow(L, k, e, live) {
  const { ex, at } = keyParts(k), x = live.get(k);
  return { at: new Date(at).toISOString(), ex, deleted: !!e.del, ...(e.del || !x ? {} : setContent(x.set)),
    base_rev: e.srv || 0, op_id: `${L.dev}:${k}:${e.rev}:${e.del ? (e.legacy ? 'legacy-del' : 'del') : e.h}`, edited_at: new Date(e.ed || Date.now()).toISOString(), device: L.dev };
}

// The server kept another phone's version: take it here too, so both sides agree.
function adopt(S, k, row, live) {
  const x = live.get(k);
  if (!x) return false;
  if (row?.deleted) {
    if (x.list === 'classes') S.classes = (S.classes || []).filter(c => c !== x.src);
    else S.sessions = (S.sessions || []).filter(s => s !== x.src);
    return true;
  }
  if (x.list !== 'sessions' || !row) return false; // a class has nothing a second phone can edit
  for (const f of ['reps', 'good', 'kg', 'secs', 'target', 'vl']) if (row[f] !== undefined) { if (row[f] == null) delete x.src[f]; else x.src[f] = f === 'kg' || f === 'vl' ? +row[f] : row[f]; }
  if (row.faults !== undefined) x.src.faults = row.faults || undefined;
  return true;
}

/**
 * Send every pending set operation. Throws on a network or server failure (the caller's sync stops, as before);
 * whatever the server confirmed before the failure stays confirmed. Returns { sent, conflicts, changedLocally, mode }.
 */
export async function pushSets(cloud, S, { now = Date.now() } = {}) {
  const uid = cloud.uid; if (!uid) return { sent: 0, conflicts: 0, changedLocally: false, mode: null };
  const L = reconcile(S, uid, now), todo = pending(L);
  let live = localSets(S), sent = 0, conflicts = 0, changedLocally = false, mode = 'rpc';
  for (let i = 0; i < todo.length; i += CHUNK) {
    const part = todo.slice(i, i + CHUNK), revs = Object.fromEntries(part.map(([k, e]) => [k, e.rev]));
    const rows = part.map(([k, e]) => opRow(L, k, e, live));
    let res = null;
    if (mode === 'rpc' && typeof cloud.syncSets === 'function') {
      try { res = await cloud.syncSets(rows); } catch (e) { if (e.status !== 404) throw e; mode = 'legacy'; }
    } else mode = 'legacy';
    if (mode === 'legacy') {
      // An older server: plain upserts for live sets, a DELETE for removed ones. Confirmed by the HTTP success.
      const puts = part.filter(([, e]) => !e.del).map(([k]) => sessionRow(uid, live.get(k).set));
      const dels = part.filter(([, e]) => e.del).map(([k]) => keyParts(k));
      await cloud.upsert('sessions', puts, 'client_id,at,ex');
      if (dels.length) await cloud.deleteSets(dels);
      for (const [k] of part) { const e = L.items[k]; if (e && e.rev === revs[k]) e.ack = revs[k]; }
      sent += part.length; continue;
    }
    for (const r of Array.isArray(res) ? res : []) {
      const k = `${r.ex}@${Date.parse(r.at)}`, e = L.items[k]; if (!e || revs[k] == null) continue;
      if (Number.isFinite(+r.rev)) e.srv = +r.rev;
      if (e.rev !== revs[k]) continue; // changed again while in flight: still pending, now against the newer server revision
      e.ack = revs[k]; sent++;
      if (r.status === 'conflict' || r.status === 'kept_deleted') {
        conflicts++;
        const mine = live.get(k), lost = e.del || !mine ? 'deleted' : setContent(mine.set);
        S.cloud.setConflicts = [...(S.cloud.setConflicts || []), { key: k, at: now, kept: r.row?.deleted ? 'deleted' : r.row || null, lost }].slice(-MAX_CONFLICTS);
        if (adopt(S, k, r.row, live)) { changedLocally = true; live = localSets(S); }
        // Record what the phone now holds as what the server holds, so the adoption is not sent back as an edit.
        const x = live.get(k);
        if (x) { e.h = hash(x.set); e.del = false; } else e.del = true;
      }
    }
  }
  return { sent, conflicts, changedLocally, mode };
}

/* ---------- Sets an older app version may have deleted (QK decision K, 20 Dec 2026) ----------
 * Before 19 Dec 2026 the app never told the server about a deleted set, so a set removed on an older version can still
 * be on the coach's record. The server cannot tell such a row from a set logged on another phone, or before a
 * reinstall, so nothing is ever deleted automatically. This finds the AMBIGUOUS rows: live on the server, written
 * without an operation id (an older app or before the migration), unknown to this phone's ledger, missing from this
 * phone, and inside the span this phone itself holds sets for (outside it, the phone simply has no history to compare,
 * e.g. after a reinstall). The member is asked once; "Keep" is the default and the answer is remembered per set.
 * "Remove" sends an ordinary tombstone through sync_sets against the server's revision, so a set changed meanwhile is
 * not removed; the server archives its numbers (session_archive) and restore_set() undoes it for 30 days [J].
 * Old app versions are unaffected: they never read or write these fields. */
export const LEGACY_REVIEW_MAX = 50; // at most this many sets in one question [J]
export function legacyCandidates(S, serverRows, uid) {
  const L = S?.cloud?.sets; if (!L || L.uid !== uid || !Array.isArray(serverRows)) return [];
  const live = localSets(S), ts = [...live.keys()].map(k => keyParts(k).at);
  if (!ts.length) return []; // nothing on this phone to compare with: never suggests anything
  const from = Math.min(...ts), to = Math.max(...ts), decided = L.legacy || {};
  return serverRows.map(r => ({ ...r, key: `${r.ex}@${Date.parse(r.at)}` }))
    .filter(r => !r.deleted && !r.deleted_at && !r.op_id && Number.isFinite(Date.parse(r.at)))
    .filter(r => { const t = Date.parse(r.at); return t >= from && t <= to; })
    .filter(r => !live.has(r.key) && !L.items[r.key] && !decided[r.key])
    .slice(0, LEGACY_REVIEW_MAX);
}
/** The member's answer. keep: remembered, never asked again. remove: queued as a tombstone on the server's revision. */
export function decideLegacy(S, rows, how, { now = Date.now() } = {}) {
  const L = S?.cloud?.sets; if (!L || !Array.isArray(rows)) return 0;
  L.legacy ||= {};
  let n = 0;
  for (const r of rows) {
    const k = r.key || `${r.ex}@${Date.parse(r.at)}`; if (L.items[k]) continue;
    L.legacy[k] = { how, at: now };
    if (how === 'remove') { L.items[k] = { h: '', rev: 1, ack: 0, srv: Number(r.rev) || 0, ed: now, del: true, legacy: true }; n++; }
  }
  return n;
}
/** After restore_set(): the set is live on the server again and stays there (the phone does not hold it). */
export function restoredLegacy(S, key) {
  const L = S?.cloud?.sets; if (!L) return false;
  delete L.items[key]; (L.legacy ||= {})[key] = { how: 'keep', at: Date.now(), restored: true }; return true;
}
