// The backup file (build 2, backend, 23 Dec 2026: docs/audit/2026-12-22/build2-backend.md).
//
// Until now "Save backup file" wrote the app state as plain JSON: anyone who opened the file could read it, and the
// Settings card said so. A member may now lock the file with a password. This module is the file format only; the
// screen is js/backup-ui.js and the photo stores are read by js/backup-photos.js.
//
// Locked file (version 2), all in one JSON text so it still opens as "a .json file":
//   { shredBackup: 2, locked: true,
//     kdf:    { name: 'PBKDF2', hash: 'SHA-256', iter, salt },     salt: 16 random bytes, base64
//     cipher: { name: 'AES-GCM', iv },                             iv: 12 random bytes, base64
//     meta:   { at, build, photos },                               readable without the password: when, which build
//     data:   base64 of AES-GCM(key, iv, utf8(JSON of the backup), additional data = the header above) }
// The key is derived from the password with PBKDF2-HMAC-SHA256 and never stored. The header is bound to the
// ciphertext (AES-GCM additional data), so changing the iteration count, the date or the salt in the file makes it
// fail to open instead of opening with weaker settings.
// [J] 600,000 iterations: the figure the OWASP password-storage guidance gives for PBKDF2-HMAC-SHA256 (2023 edition,
// quoted from memory, not re-opened today). About a second on a recent phone. A file may carry a higher count; a
// count under MIN_ITER is refused when opening, so a doctored file cannot ask for a weak key.
// There is no recovery: the password is not kept anywhere, so a lost password means the file cannot be opened by
// anyone. The screen says so before the file is made.
//
// Unlocked file: the app state as plain JSON, exactly as before (older backups keep working), plus an optional
// `backupMeta` key that restore drops.

export const VERSION = 2;
export const ITER = 600000;
export const MIN_ITER = 100000;      // [J] floor accepted when opening
export const MIN_PASSWORD = 8;       // [J] characters
export const MAX_TEXT = 400e6;       // [J] 400 MB of text: far above any real backup with photos; stops a runaway file
export const MAX_PLAIN_STATE = 60e6; // [J] 60 MB for the app state itself (localStorage holds about 5 to 10 MB)

export const WARNING = 'There is no way to recover a lost password. Without it nobody can open this file: not you, not QK, not Apple. Write the password down somewhere safe.';

const err = (code, msg) => Object.assign(new Error(msg), { code });
const subtleOf = c => { const s = c?.subtle; if (!s) throw err('no-crypto', 'This browser cannot lock a file (no WebCrypto).'); return s; };

// base64 without building one giant argument list (a backup with photos is tens of megabytes)
export function toB64(bytes) {
  const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (typeof Buffer !== 'undefined') return Buffer.from(u.buffer, u.byteOffset, u.byteLength).toString('base64');
  let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
}
export function fromB64(text) {
  if (typeof text !== 'string' || !/^[A-Za-z0-9+/]*={0,2}$/.test(text)) throw err('damaged', 'The file is damaged.');
  if (typeof Buffer !== 'undefined') { const b = Buffer.from(text, 'base64'); return new Uint8Array(b.buffer, b.byteOffset, b.byteLength); }
  const s = atob(text), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u;
}

/** Why a password is not acceptable, in plain words, or null. */
export function passwordProblem(pw, again) {
  if (typeof pw !== 'string' || pw.length < MIN_PASSWORD) return `Use ${MIN_PASSWORD} or more characters.`;
  if (again !== undefined && pw !== again) return 'The two passwords are not the same.';
  return null;
}

async function keyFrom(password, salt, iter, subtle) {
  const base = await subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
  return subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
// The readable header, in a fixed key order, is the additional data.
const headerOf = o => JSON.stringify({ shredBackup: o.shredBackup, locked: true, kdf: { name: o.kdf.name, hash: o.kdf.hash, iter: o.kdf.iter, salt: o.kdf.salt }, cipher: { name: o.cipher.name, iv: o.cipher.iv }, meta: { at: o.meta?.at ?? null, build: o.meta?.build ?? null, photos: !!o.meta?.photos } });

/**
 * The text of a backup file. `data`: the backup object (app state, otherRecords, optionally photos).
 * With a password the file is locked; without, it is plain JSON as before.
 */
export async function pack(data, { password = null, meta = {}, iter = ITER, crypto = globalThis.crypto } = {}) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw err('not-backup', 'Nothing to back up.');
  const m = { at: meta.at ?? Date.now(), build: meta.build ?? null, photos: !!meta.photos };
  if (password == null || password === '') return JSON.stringify({ ...data, backupMeta: { v: VERSION, ...m } });
  const bad = passwordProblem(password); if (bad) throw err('weak-password', bad);
  const subtle = subtleOf(crypto);
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const out = { shredBackup: VERSION, locked: true, kdf: { name: 'PBKDF2', hash: 'SHA-256', iter, salt: toB64(salt) }, cipher: { name: 'AES-GCM', iv: toB64(iv) }, meta: m };
  const key = await keyFrom(password, salt, iter, subtle);
  const plain = new TextEncoder().encode(JSON.stringify(data));
  const sealed = await subtle.encrypt({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(headerOf(out)) }, key, plain);
  out.data = toB64(new Uint8Array(sealed));
  return JSON.stringify(out);
}

// "__proto__" keys are dropped at every depth (see js/store.js safeParse: a crafted file must not reach Object.prototype).
const safeParse = text => JSON.parse(text, (k, v) => (k === '__proto__' ? undefined : v));

/** What kind of file this is, without a password: { locked, meta } for a Shred backup; throws { code } otherwise. */
export function peek(text) {
  if (typeof text !== 'string' || !text.trim()) throw err('not-backup', 'That file is empty.');
  if (text.length > MAX_TEXT) throw err('too-big', 'That file is too large to be a Shred backup.');
  let o; try { o = safeParse(text); } catch { throw err('not-backup', 'That file is not a Shred backup.'); }
  if (!o || typeof o !== 'object' || Array.isArray(o)) throw err('not-backup', 'That file is not a Shred backup.');
  if (o.locked === true || o.shredBackup != null) {
    if (!(o.shredBackup >= 2) || o.locked !== true) throw err('not-backup', 'That file is not a Shred backup.');
    if (o.shredBackup > VERSION) throw err('newer', 'This backup was made by a newer version of the app. Update the app, then restore it.');
    const k = o.kdf, c = o.cipher;
    if (k?.name !== 'PBKDF2' || k.hash !== 'SHA-256' || !Number.isInteger(k.iter) || typeof k.salt !== 'string' || c?.name !== 'AES-GCM' || typeof c.iv !== 'string' || typeof o.data !== 'string') throw err('damaged', 'The file is damaged.');
    if (k.iter < MIN_ITER || k.iter > 20e6) throw err('damaged', 'The file is damaged.');
    return { locked: true, meta: { at: Number.isFinite(o.meta?.at) ? o.meta.at : null, build: typeof o.meta?.build === 'string' ? o.meta.build : null, photos: !!o.meta?.photos }, _o: o };
  }
  if (!Array.isArray(o.sessions)) throw err('not-backup', 'That file is not a Shred backup.');
  const bm = o.backupMeta && typeof o.backupMeta === 'object' ? o.backupMeta : {};
  return { locked: false, meta: { at: Number.isFinite(bm.at) ? bm.at : null, build: typeof bm.build === 'string' ? bm.build : null, photos: !!o.photos }, _o: o };
}

/**
 * Opens a backup file. Returns { data, meta, locked }. Throws an Error with .code:
 *   'not-backup' | 'damaged' | 'too-big' | 'newer' | 'need-password' | 'wrong-password' | 'no-crypto'.
 * A wrong password and a damaged locked file cannot be told apart (that is how authenticated encryption works), so
 * 'wrong-password' is worded for both.
 */
export async function unpack(text, { password = null, crypto = globalThis.crypto } = {}) {
  const p = peek(text), o = p._o;
  let data;
  if (!p.locked) data = o;
  else {
    if (password == null || password === '') throw err('need-password', 'This backup is locked. Type its password.');
    const subtle = subtleOf(crypto);
    const salt = fromB64(o.kdf.salt), iv = fromB64(o.cipher.iv), sealed = fromB64(o.data);
    if (salt.length < 16 || iv.length !== 12 || sealed.length < 17) throw err('damaged', 'The file is damaged.');
    const key = await keyFrom(password, salt, o.kdf.iter, subtle);
    let plain;
    try { plain = await subtle.decrypt({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(headerOf(o)) }, key, sealed); }
    catch { throw err('wrong-password', 'That password did not open the file. Check it and try again. If the password is right, the file is damaged.'); }
    try { data = safeParse(new TextDecoder().decode(plain)); } catch { throw err('damaged', 'The file is damaged.'); }
  }
  return { data: clean(data), meta: p.meta, locked: p.locked };
}

/**
 * The checks every restored backup passes before anything on the phone is touched (privacy roadmap, open item 4:
 * "restore accepts any JSON with a sessions list"). Returns { state, other, photos } or throws { code: 'not-backup' }.
 *   • the app state must be an object with a list of sessions; its size is capped;
 *   • sign-in tokens are never restored (a backup made before 22 Dec 2026 still carries them);
 *   • the store's own bookkeeping (_rev, _parent) and the file's own keys (backupMeta, otherRecords, photos) are not state;
 *   • wrong-shaped parts are left for js/store.js load() to deal with at the reload: it keeps a copy and starts that
 *     part empty, the same as for damaged saved data.
 */
export function clean(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data) || !Array.isArray(data.sessions)) throw err('not-backup', 'That file is not a Shred backup.');
  const { otherRecords, photos, backupMeta, _rev, _parent, ...state } = data;
  if (state.cloud && typeof state.cloud === 'object' && !Array.isArray(state.cloud)) { const { session, ...rest } = state.cloud; state.cloud = rest; }
  else if ('cloud' in state) delete state.cloud;
  let size = 0; try { size = JSON.stringify(state).length; } catch { throw err('not-backup', 'That file is not a Shred backup.'); }
  if (size > MAX_PLAIN_STATE) throw err('too-big', 'That file is too large to be a Shred backup.');
  return {
    state,
    other: otherRecords && typeof otherRecords === 'object' && !Array.isArray(otherRecords) ? otherRecords : null,
    photos: photos && typeof photos === 'object' && !Array.isArray(photos) ? photos : null,
  };
}

/** A few plain numbers about a backup, for the "this replaces what is on the phone" step. Never throws. */
export function summary(state) {
  const n = v => (Array.isArray(v) ? v.length : 0);
  const sets = (Array.isArray(state?.sessions) ? state.sessions : []).filter(s => s && typeof s === 'object' && !s.demo);
  const last = Math.max(0, ...sets.map(s => (Number.isFinite(s.at) ? s.at : 0)));
  return { sets: sets.length, meals: n(state?.food?.log), checkins: n(state?.readiness), last: last || null, name: typeof state?.profile?.name === 'string' ? state.profile.name.slice(0, 40) : '' };
}
