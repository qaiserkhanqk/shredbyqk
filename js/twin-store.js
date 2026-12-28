// The member's twin face and last still picture, on this phone only (twin on Home, 27 Dec 2026). Its own small database:
// it is not part of the saved app data, so it is never in a sync, a backup file, a coach's view or an AI request. "Delete"
// removes the rows; deleting the app's data removes the whole database (js/app.js wipe). One record for each account.
export const DB = 'shred-twin';
const open = () => new Promise((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('twin'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked')); });
const run = async (mode, f) => { const db = await open(); try { return await new Promise((ok, no) => { const t = db.transaction('twin', mode), q = f(t.objectStore('twin')); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error || new Error('not saved')); }); } finally { db.close(); } };
const key = (who, what) => `${who || 'local'}:${what}`;
/** face: { picture: Blob (the small crop, never the photo), at, look, saved } */
export const readFace = who => run('readonly', s => s.get(key(who, 'face')));
export const saveFace = (who, face) => run('readwrite', s => { s.delete(key(who, 'still')); return s.put(face, key(who, 'face')); });
export const readStill = who => run('readonly', s => s.get(key(who, 'still')));
export const saveStill = (who, still) => run('readwrite', s => s.put(still, key(who, 'still')));
/** Removes the face and every picture made from it. */
export const deleteFace = who => run('readwrite', s => { s.delete(key(who, 'face')); return s.delete(key(who, 'still')); });

/* The member's own photos (QK, 27 Dec 2026: the twin is their real photo). Each row is one photo with the background already
 * removed: { at, w, h, picture: Blob, mask: Blob, pts, cut }. The photo as taken is never kept. Same database, same rules:
 * on this phone only, one set for each account. */
const shots = who => { const k = key(who, 'photo:'); return IDBKeyRange.bound(k, k + '\uffff'); };
export const readPhotos = async who => ((await run('readonly', s => s.getAll(shots(who)))) || []).sort((a, b) => a.at - b.at);
export const savePhoto = (who, p) => run('readwrite', s => s.put(p, key(who, `photo:${p.at}`)));
export const deletePhoto = (who, at) => run('readwrite', s => s.delete(key(who, `photo:${at}`)));
/** Every photo, face and still picture of this account. Says so only when nothing is left. */
export async function deleteAll(who) { await run('readwrite', s => { s.delete(key(who, 'face')); s.delete(key(who, 'still')); return s.delete(shots(who)); }); if ((await readPhotos(who)).length || await readFace(who) || await readStill(who)) throw new Error('not deleted'); return true; }
