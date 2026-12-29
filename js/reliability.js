// Reliability helpers (22 Dec 2026, docs/roadmap/reliability.md): the few places where the app has to tell the member
// that something about saving went wrong, in plain words, once. The logic lives here; js/app.js only calls it.
// Notices use the crash guard's bar (js/crash-guard.js), which stays until answered; a plain toast is the fallback.

import { timed } from './fetch-timeout.js';
/** A fetch that gives up after ms (weather and other background look-ups): see js/fetch-timeout.js. */
export const timedFetch = ms => timed(undefined, ms);

const guard = () => globalThis.__shredGuard || null;
const say = (msg, buttons = [], toast) => { const g = guard(); if (g?.note) g.note(msg, buttons); else if (toast) toast(msg); };

/** A text file to the device (the kept copy of unreadable data: it may not be JSON, so it is saved as it is). */
export function downloadText(name, text, doc = globalThis.document) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  const a = doc.createElement('a'); a.href = url; a.download = name; doc.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1000);
}

/** What to say about a load problem (js/store.js loadProblem), or null. Exported for tests. */
export function loadMessage(p) {
  if (!p) return null;
  if (p.kind === 'partial') return 'Part of your saved data on this phone could not be read, so that part starts empty. A copy of everything as it was is kept on this phone.';
  if (p.kept) return 'Your saved data on this phone could not be read, so the app has started empty. A copy of the old data is kept on this phone.';
  return 'Your saved data on this phone could not be read, and the phone has no room to keep a copy. Nothing new is saved until you free some space and reload, so the old data is not written over.';
}

/** Says once per start that saved data could not be read, and offers the kept copy as a file. */
export function loadNotice(store, { toast, now = () => new Date() } = {}) {
  const p = store.loadProblem?.(), msg = loadMessage(p);
  if (!msg) return false;
  const buttons = [];
  if (p.kept) buttons.push({ label: 'Save the copy as a file', id: 'unreadableSave', keep: false, fn: () => { const t = store.unreadableCopy?.(); if (t != null) downloadText(`shred-unreadable-${now().toISOString().slice(0, 10)}.txt`, t); } });
  else buttons.push({ label: 'Reload', id: 'unreadableReload', fn: () => globalThis.location?.reload() });
  say(msg, buttons, toast);
  return true;
}

export const SAVE_FAILED = 'This phone would not save your last change: its storage may be full, or private browsing is on. What you saved before is still here. Free some space and carry on; the app tries again each time you change something.';
/** The phone refused a save (storage full, private mode): said once a session by the caller. */
export function saveNotice({ toast } = {}) { say(SAVE_FAILED, [], toast); }

/* ---------- Double taps ---------- */
const taps = new Map();
/**
 * True when this is the second tap of a double tap on the same button (within ms of the first). For buttons that add
 * a record each time they are pressed, so one press with a shaky thumb is one record. [J] 700 ms: longer than a
 * double tap (phones treat up to about 300-500 ms as one), shorter than a deliberate second press.
 */
export function sameTap(key, ms = 700, now = Date.now()) {
  const last = taps.get(key); taps.set(key, now);
  return last != null && now - last >= 0 && now - last < ms;
}

/* ---------- App updates (22 Dec 2026): see the comment above the install handler in sw.js ---------- */
/**
 * Registers the service worker and brings a new build in without mixing old and new files:
 *   • a build that finished downloading while the app is still starting (first 15 s, nothing tapped yet) is applied
 *     at once and the page reloads itself;
 *   • later, the member is offered "Update now"; if they carry on, the new build is used the next time the app opens;
 *   • when the app comes back to the front it asks the server whether there is a newer build (at most every 30 min).
 * Nothing here runs in the native app (it has no service worker).
 */
export function watchUpdates({ nav = globalThis.navigator, win = globalThis, doc = globalThis.document, url = 'sw.js', quietMs = 15000 } = {}) {
  const sw = nav?.serviceWorker; if (!sw) return null;
  const t0 = Date.now(), had = !!sw.controller; let touched = false, asked = false, reloading = false, lastCheck = Date.now();
  const mark = () => { touched = true; };
  for (const ev of ['pointerdown', 'keydown', 'touchstart']) win.addEventListener?.(ev, mark, { capture: true, passive: true, once: true });
  const quiet = () => !touched && Date.now() - t0 < quietMs;
  const reload = () => { if (reloading) return; reloading = true; win.location.reload(); };
  const offer = apply => {
    if (quiet()) return apply();
    if (asked) return; asked = true;
    say('A new version of the app is ready. It is used the next time you open the app, or now if you prefer.', [{ label: 'Update now', id: 'updateNow', fn: apply }]);
  };
  const waiting = reg => { const w = reg.waiting; if (w && sw.controller) offer(() => { asked = true; w.postMessage('skipWaiting'); }); };
  sw.addEventListener('controllerchange', () => { if (had) reload(); }); // the first install taking control needs no reload
  sw.addEventListener('message', e => { if (e.data?.type === 'shred-updated') offer(reload); });
  return sw.register(url).then(reg => {
    waiting(reg);
    // 29 Dec 2026: opening the page can start the download before this line runs; 'updatefound' has then already fired,
    // so the download under way is followed too. Without it the new build was neither applied nor offered.
    const seen = new Set(), follow = w => { if (!w || seen.has(w)) return; seen.add(w); w.addEventListener('statechange', () => { if (w.state === 'installed') waiting(reg); }); };
    follow(reg.installing); reg.addEventListener('updatefound', () => follow(reg.installing));
    doc?.addEventListener('visibilitychange', () => { if (!doc.hidden && Date.now() - lastCheck > 30 * 60e3) { lastCheck = Date.now(); reg.update().catch(() => {}); } });
    return reg;
  }).catch(() => null);
}
