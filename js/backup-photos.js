// Photos in a backup file (build 2, backend, 23 Dec 2026). The app keeps pictures outside its saved state, in
// IndexedDB: progress photos, skin, hair and scalp photos, rehab scan pictures. They were in no backup, so a new phone
// started without them (docs/roadmap/privacy.md, open item 3). They go into a backup only when the member ticks the
// box, and only into a LOCKED file (js/backup-ui.js): these are pictures of a body, and an unlocked file can be read
// by anyone who opens it.
// Not included, on purpose: the Cycle store and the gene note. Each is encrypted on the phone with a key that cannot
// be exported, so a copy of it would be unreadable anywhere else; Cycle has its own export (Cycle > Settings).
//
// A database is copied as it is: its version, each store's key settings and indexes, and every record. Values are
// turned into JSON-safe values (a Blob becomes { $blob, type }, raw bytes { $bytes, kind }, a date { $date }), and
// turned back on restore. Restore replaces the database: a half-old, half-new photo store is never left behind.

import { toB64, fromB64 } from './backup-file.js';

/** The photo databases a backup may hold (all listed as 'personal-db' in js/owner.js; shred_genes is left out, see above). */
export const PHOTO_DBS = ['shred_photos', 'shred_skin', 'shred_hair', 'shred_scalp', 'shred_rehab_imaging'];

const isPlain = v => !!v && typeof v === 'object' && (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null);

/** A stored value as JSON-safe data. Async because a Blob's bytes are read. */
export async function encode(v) {
  if (v == null || typeof v === 'string' || typeof v === 'boolean') return v;
  if (typeof v === 'number') return Number.isFinite(v) ? v : { $num: String(v) };
  if (typeof Blob !== 'undefined' && v instanceof Blob) return { $blob: toB64(new Uint8Array(await v.arrayBuffer())), type: v.type || '', ...(typeof File !== 'undefined' && v instanceof File ? { name: v.name } : {}) };
  if (v instanceof Date) return { $date: v.getTime() };
  if (v instanceof ArrayBuffer) return { $bytes: toB64(new Uint8Array(v)), kind: 'ArrayBuffer' };
  if (ArrayBuffer.isView(v)) return { $bytes: toB64(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)), kind: v.constructor.name };
  if (Array.isArray(v)) { const out = []; for (const x of v) out.push(await encode(x)); return out; }
  if (isPlain(v)) { const out = {}; for (const [k, x] of Object.entries(v)) { if (k === '__proto__') continue; out[k.startsWith('$') ? '$' + k : k] = await encode(x); } return out; }
  return null; // something that cannot be copied into a file (never stored by the app today)
}
const VIEWS = { Uint8Array, Uint8ClampedArray, Int8Array, Uint16Array, Int16Array, Uint32Array, Int32Array, Float32Array, Float64Array };
/** The reverse of encode. */
export function decode(v) {
  if (v == null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(decode);
  if (typeof v.$blob === 'string') return new Blob([fromB64(v.$blob)], { type: typeof v.type === 'string' ? v.type : '' });
  if (typeof v.$bytes === 'string') { const u = fromB64(v.$bytes), buf = u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength); const C = VIEWS[v.kind]; return C ? new C(buf) : buf; }
  if (typeof v.$date === 'number') return new Date(v.$date);
  if (typeof v.$num === 'string') return Number(v.$num);
  const out = {};
  for (const [k, x] of Object.entries(v)) { if (k === '__proto__') continue; out[k.startsWith('$$') ? k.slice(1) : k] = decode(x); }
  return out;
}

const done = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

/** One database as { version, stores: [{ name, keyPath, autoIncrement, indexes, rows: [[key, value]] }] }, or null when it does not exist or is empty. */
export async function dumpDb(name, idb = globalThis.indexedDB) {
  if (!idb) return null;
  if (idb.databases) { try { if (!(await idb.databases()).some(d => d.name === name)) return null; } catch { /* fall through and open */ } }
  const db = await new Promise((res, rej) => {
    const r = idb.open(name);
    r.onupgradeneeded = () => { try { r.transaction.abort(); } catch {} }; // it did not exist: do not create it
    r.onsuccess = () => res(r.result); r.onerror = () => res(null); r.onblocked = () => rej(new Error('blocked'));
  });
  if (!db) return null;
  try {
    const names = [...db.objectStoreNames]; if (!names.length) return null;
    const raw = [];
    const tx = db.transaction(names, 'readonly');
    for (const n of names) {
      const st = tx.objectStore(n);
      const [keys, vals] = await Promise.all([done(st.getAllKeys()), done(st.getAll())]);
      raw.push({ name: n, keyPath: st.keyPath ?? null, autoIncrement: !!st.autoIncrement, indexes: [...st.indexNames].map(i => { const x = st.index(i); return { name: i, keyPath: x.keyPath, unique: !!x.unique, multiEntry: !!x.multiEntry }; }), keys, vals });
    }
    const stores = [];
    for (const s of raw) { const rows = []; for (let i = 0; i < s.keys.length; i++) rows.push([await encode(s.keys[i]), await encode(s.vals[i])]); stores.push({ name: s.name, keyPath: s.keyPath, autoIncrement: s.autoIncrement, indexes: s.indexes, rows }); }
    return stores.some(s => s.rows.length) ? { version: db.version, stores } : null;
  } finally { db.close(); }
}

/** Every photo database that holds something: { [name]: dump }, or undefined when there is none. */
export async function dumpPhotos(idb = globalThis.indexedDB, names = PHOTO_DBS) {
  const out = {};
  for (const n of names) { const d = await dumpDb(n, idb); if (d) out[n] = d; }
  return Object.keys(out).length ? out : undefined;
}
export const photoCount = dump => Object.values(dump || {}).reduce((n, d) => n + (d?.stores || []).reduce((m, s) => m + (s.rows?.length || 0), 0), 0);

const okDump = d => d && typeof d === 'object' && Number.isInteger(d.version) && d.version > 0 && Array.isArray(d.stores)
  && d.stores.every(s => s && typeof s.name === 'string' && Array.isArray(s.rows) && s.rows.every(r => Array.isArray(r) && r.length === 2));

/**
 * Puts the photo databases of a backup onto this phone. Only names in PHOTO_DBS are accepted, so a crafted file
 * cannot write another database (the Cycle key store, the gene note). Each database is deleted and rebuilt.
 * Returns how many records were written.
 */
export async function restorePhotos(dump, idb = globalThis.indexedDB, names = PHOTO_DBS) {
  if (!dump || typeof dump !== 'object' || !idb) return 0;
  let n = 0;
  for (const name of names) {
    const d = Object.prototype.hasOwnProperty.call(dump, name) ? dump[name] : null;
    if (!okDump(d)) continue;
    await new Promise(res => { const r = idb.deleteDatabase(name); r.onsuccess = r.onerror = r.onblocked = () => res(); });
    const db = await new Promise((res, rej) => {
      const r = idb.open(name, d.version);
      r.onupgradeneeded = () => {
        for (const s of d.stores) {
          const st = r.result.createObjectStore(s.name, { ...(s.keyPath != null ? { keyPath: s.keyPath } : {}), autoIncrement: !!s.autoIncrement });
          for (const i of Array.isArray(s.indexes) ? s.indexes : []) { try { st.createIndex(i.name, i.keyPath, { unique: !!i.unique, multiEntry: !!i.multiEntry }); } catch { /* a bad index in the file: the records still go in */ } }
        }
      };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('blocked'));
    });
    try {
      const tx = db.transaction(d.stores.map(s => s.name), 'readwrite');
      const end = new Promise((res, rej) => { tx.oncomplete = () => res(); tx.onerror = tx.onabort = () => rej(tx.error || new Error('aborted')); });
      for (const s of d.stores) { const st = tx.objectStore(s.name); for (const [k, v] of s.rows) { if (s.keyPath != null) st.put(decode(v)); else st.put(decode(v), decode(k)); n++; } }
      await end;
    } finally { db.close(); }
  }
  return n;
}
