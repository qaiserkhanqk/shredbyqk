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
export function saveNotice({ toast } = {}) {
  say(SAVE_FAILED, [], toast);
  try { globalThis.navigator?.serviceWorker?.controller?.postMessage('need-room'); } catch { /* no worker */ } // an old build kept for another open page makes way (sw.js)
}

/* ---------- Double taps ---------- */
const taps = new Map();
/**
 * True when this is the second tap of a double tap on the same button (within ms of the first). For buttons that add
 * a record each time they are pressed, so one press with a shaky thumb is one record. [J] 700 ms: longer than a
 * double tap (phones treat up to about 300-500 ms as one), shorter than a deliberate second press.
 * now: when the finger tapped (event.timeStamp, same clock as performance.now()), not when the app got round to it. On a
 * slow phone the second tap waits for the first one's save, ran over 700 ms late and was logged again (29 Dec 2026).
 */
export function sameTap(key, ms = 700, now = performance.now()) {
  const last = taps.get(key); taps.set(key, { at: now, end: last?.end });
  return !!last && now >= last.at && (now - last.at < ms || now < last.end + 50);
}
/** Call when the button's work is done: a tap made while the screen was still busy with the first is the same press. [J] 50 ms */
export function tapDone(key, now = performance.now()) { const t = taps.get(key); if (t) t.end = now; }

/* ---------- App updates (22 Dec 2026): see the comment above the install handler in sw.js ---------- */
/**
 * Registers the service worker and brings a new build in without mixing old and new files:
 *   • a build that finished downloading while the app is still starting (first 15 s, nothing tapped yet) is applied
 *     at once and the page reloads itself;
 *   • later, the member is offered "Update now"; if they carry on, the new build is used the next time the app opens;
 *   • 30 Dec 2026: the browser can accept the new build and then hold it back for minutes (seen on a starved Mac). No
 *     switch SWITCH_MS after asking: the same notice, whose button reloads. Never a reload on a timer;
 *   • a switch after the member has touched the app (that late one, or one another tab asked for) never reloads by
 *     itself: the notice again. Until they reload, sw.js gives this page its own old files;
 *   • nothing is shown over an open workout: the notice waits until it is closed;
 *   • when the app comes back to the front it asks the server whether there is a newer build (at most every 30 min).
 * Nothing here runs in the native app (it has no service worker).
 */
const SWITCH_MS = 5000; // [J] a switch takes well under a second when it works (0.02 to 0.13 s in 9 of 10 good runs, 2 s in one)
const RETRY_MS = 5000; // [J] a reload that was answered replaced the page within 0.2 s, on a starved Mac too
const LOOK_MS = 1000; // [J] how often a notice looks whether a workout was opened or closed
const AGAIN_MS = 60e3; // [J] a page whose files are refused is told at most this often
const IN_USE = '#workout.on, #live, #summary, #classPlayer, .rsess, .wdone'; // the workout list, a camera set, a class, a rehab session
const inWorkout = doc => { try { return [...doc.querySelectorAll(IN_USE)].some(x => x.getClientRects().length > 0); } catch { return false; } };
export function watchUpdates({ nav = globalThis.navigator, win = globalThis, doc = globalThis.document, url = 'sw.js', quietMs = 15000 } = {}) {
  const sw = nav?.serviceWorker; if (!sw) return null;
  const t0 = Date.now(); let had = !!sw.controller, touched = false, asked = false, reloading = false, lastCheck = Date.now();
  let uses = 0; const mark = () => { touched = true; uses++; };
  for (const ev of ['pointerdown', 'keydown', 'touchstart', 'input']) win.addEventListener?.(ev, mark, { capture: true, passive: true });
  let chosen = false, switched = false, due = null, bar = null, refusedAt = -Infinity; // chosen: the member tapped "Update now" a moment ago; due: what a notice not shown yet will do
  const quiet = () => !touched && Date.now() - t0 < quietMs;
  const reload = () => {
    if (reloading) return; reloading = true; let left = 2; const at = uses; // [J] asked again twice at most
    const go = () => { win.location.reload(); setTimeout(() => { if (left-- > 0 && uses === at && !inWorkout(doc)) return go(); reloading = chosen = false; notice(reload); }, RETRY_MS); };
    go(); // still here after RETRY_MS: the browser lost the request in the middle of the switch (seen), so it is asked again, unless the
    // member has touched or typed anything since, or opened a workout: then the notice, never a reload in the middle of use
  };
  const show = () => {
    if (inWorkout(doc)) return setTimeout(show, LOOK_MS);
    const fn = due; due = null;
    say('A new version of the app is ready. It is used the next time you open the app, or now if you prefer.', [{ label: 'Update now', id: 'updateNow', fn }]);
    const mine = bar = doc?.querySelector?.('#updateNow')?.closest('#crashNote') || null;
    const look = () => { // a workout opened under it: out of the way until it is closed
      if (bar !== mine || !mine?.isConnected) return; if (!inWorkout(doc)) return setTimeout(look, LOOK_MS);
      mine.remove(); bar = null; if (!due) { due = fn; show(); }
    };
    if (mine) setTimeout(look, LOOK_MS);
  };
  const notice = fn => { const waits = !!due; due = fn; if (!waits) show(); };
  const swap = w => {
    if (w.state !== 'installed') return reload(); // another tab was first
    asked = true; switched = false; w.postMessage('skipWaiting');
    setTimeout(() => { if (switched || reloading) return; chosen = false; notice(reload); }, SWITCH_MS);
  };
  const offer = apply => {
    if (quiet()) return apply();
    if (asked) return; asked = true;
    notice(() => { chosen = true; apply(); });
  };
  const waiting = reg => { const w = reg.waiting; if (w && sw.controller) offer(() => swap(w)); };
  sw.addEventListener('controllerchange', () => {
    switched = true; if (!had) { had = true; return; } // the first install taking control needs no reload
    if (!inWorkout(doc) && (chosen || !touched)) return reload();
    chosen = false; notice(reload);
  });
  sw.addEventListener('message', e => { 
    if (e.data?.type === 'shred-updated') offer(reload);
    if (e.data?.type === 'shred-refused' && Date.now() - refusedAt > AGAIN_MS) { refusedAt = Date.now(); notice(reload); } // a file of this build is no longer on the phone
  });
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
