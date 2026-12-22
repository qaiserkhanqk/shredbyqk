// Reliability helpers (22 Dec 2026, docs/roadmap/reliability.md): the few places where the app has to tell the member
// that something about saving went wrong, in plain words, once. The logic lives here; js/app.js only calls it.
// Notices use the crash guard's bar (js/crash-guard.js), which stays until answered; a plain toast is the fallback.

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
