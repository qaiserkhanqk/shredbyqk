// Camera and photo privacy shared by the face scan (js/skincheck-ui.js) and the scalp scan (js/scalp-ui.js).
// QK final brief §5 "Privacy and validation", 19 Dec 2026. Tested by tests/scanprivacy.test.mjs.
//  - Camera permission is asked only when the person taps Scan; keeping a photo is a separate choice made at Save.
//  - A camera that is granted after the person has already left (a late permission answer) is stopped at once.
//  - Leaving the screen, the app going to the background, a scan timeout, sign-out, or the camera being taken away
//    (track "ended": permission revoked, another app took it) all stop the stream and clear frames, canvases and
//    object URLs.
//  - A deletion is only confirmed when the wipe really happened; a failed wipe says so.

/** Screens that show photos of the person, and the face-lock area that covers them (js/lock.js). Deep links, restored
 *  routes and notifications go through tab() in js/app.js, which asks this before opening a screen. */
export const LOCKED_SCREENS = Object.freeze({ skin: 'photos', skincheck: 'photos', skinroutine: 'photos', hair: 'photos', scalp: 'photos', scan: 'photos', onescan: 'photos', cycle: 'cycle', skinhair: 'photos' });
export const lockAreaFor = id => LOCKED_SCREENS[id] || null;

/**
 * One camera at a time, with a generation number so an answer that arrives after stop() is thrown away.
 * media: { getUserMedia } (navigator.mediaDevices). onEnded(): called if the browser ends the track itself.
 */
export function cameraSession({ media = globalThis.navigator?.mediaDevices, onEnded = () => {} } = {}) {
  let gen = 0, stream = null;
  const stopTracks = s => { try { s?.getTracks?.().forEach(t => { try { t.onended = null; t.stop(); } catch { /* already stopped */ } }); } catch { /* not a stream */ } };
  return {
    get live() { return !!stream; },
    get stream() { return stream; },
    get generation() { return gen; },
    /** Resolves to the stream, or null when stop() was called while the permission prompt was open. */
    async start(constraints) {
      this.stop();
      const my = ++gen;
      if (!media?.getUserMedia) throw Object.assign(new Error('no camera'), { code: 'nocamera' });
      const s = await media.getUserMedia(constraints);
      if (my !== gen) { stopTracks(s); return null; } // late grant: the person already left
      stream = s;
      try { s.getTracks?.().forEach(t => { t.onended = () => { if (stream === s) { stream = null; onEnded(); } }; }); } catch { /* no tracks */ }
      return s;
    },
    /** Stops the stream (if any) and makes any pending start() resolve to null. */
    stop() { gen++; const s = stream; stream = null; stopTracks(s); },
    /** Is `my` still the current generation? (for async work started under an earlier stream) */
    current(my) { return my === gen; },
  };
}

/** Blanks canvases (width 0 frees their pixels), revokes object URLs and empties preview images. Never throws. */
export function wipeVisuals({ canvases = [], urls = [], images = [], videos = [] } = {}) {
  for (const c of canvases) { try { if (c) { c.width = 0; c.height = 0; } } catch { /* detached */ } }
  for (const u of urls) { try { if (u) URL.revokeObjectURL(u); } catch { /* not a blob URL */ } }
  for (const i of images) { try { if (i) { i.removeAttribute?.('src'); i.src = ''; } } catch { /* gone */ } }
  for (const v of videos) { try { if (v) { v.pause?.(); v.srcObject = null; } } catch { /* gone */ } }
}

/** Runs every deletion and reports honestly: { ok: true } only if all of them succeeded. */
export async function deleteAll(tasks = []) {
  const results = await Promise.allSettled(tasks.map(t => (typeof t === 'function' ? t() : t)));
  const failed = results.filter(r => r.status === 'rejected').length;
  return { ok: failed === 0, failed };
}

/** IndexedDB request → promise that REJECTS on error (the old helpers resolved on error, so a failed wipe looked done). */
export function idbRequest(dbName, store, mode, fn, idb = globalThis.indexedDB) {
  return new Promise((res, rej) => {
    let open;
    try { open = idb.open(dbName, 1); } catch (e) { rej(e); return; }
    open.onupgradeneeded = () => { try { open.result.createObjectStore(store); } catch { /* exists */ } };
    open.onerror = () => rej(open.error || new Error('open failed'));
    open.onsuccess = () => {
      const d = open.result;
      try {
        const t = d.transaction(store, mode), q = fn(t.objectStore(store));
        t.oncomplete = () => { d.close(); res(q?.result); };
        t.onerror = () => { d.close(); rej(t.error || new Error('transaction failed')); };
        t.onabort = () => { d.close(); rej(t.error || new Error('transaction aborted')); };
      } catch (e) { d.close(); rej(e); }
    };
  });
}

/** Calls stop() when the page is hidden, and after `ms` of no activity. Returns { touch(), dispose() }. */
export function autoStop(stop, { ms, doc = globalThis.document, setT = globalThis.setTimeout, clearT = globalThis.clearTimeout } = {}) {
  let timer = null;
  const onVis = () => { if (doc?.hidden) stop('hidden'); };
  const touch = () => { if (timer) clearT(timer); if (ms) timer = setT(() => stop('timeout'), ms); };
  try { doc?.addEventListener?.('visibilitychange', onVis); } catch { /* no document */ }
  touch();
  return { touch, dispose() { if (timer) clearT(timer); timer = null; try { doc?.removeEventListener?.('visibilitychange', onVis); } catch { /* gone */ } } };
}
