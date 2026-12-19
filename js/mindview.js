// Mind has one tab and two choices: "Mental Health" and "Brain Optimisation" (launch brief §06, 15 Dec 2026).
// The last choice the person tapped is remembered on this phone only (localStorage, never synced): which part
// of Mind someone uses is private. A first visit opens Mental Health, so the mood check-in is right there.
// Help now, Peace and Quran sit above both choices in index.html and never depend on this.
export const KEY = 'shred-mind-view';
export const VIEWS = ['mental', 'brain'];
export const DEFAULT_VIEW = 'mental';

export function getView(store = globalThis.localStorage) {
  try { const v = store?.getItem(KEY); return VIEWS.includes(v) ? v : null; } catch { return null; }
}

export function setView(v, store = globalThis.localStorage) {
  if (!VIEWS.includes(v)) return false;
  try { store?.setItem(KEY, v); } catch { /* private mode: the choice just isn't remembered */ }
  return true;
}

export function applyView(v = getView() || DEFAULT_VIEW, doc = globalThis.document) {
  if (!doc) return;
  const mental = doc.getElementById('mindMental'), brain = doc.getElementById('mindBrain');
  if (mental) mental.hidden = v !== 'mental';
  if (brain) brain.hidden = v !== 'brain';
  for (const b of doc.querySelectorAll('.mind-seg [data-mindview]')) b.setAttribute('aria-pressed', String(b.dataset.mindview === v));
}

// Capture phase: a Home shortcut such as "Brain optimisation" carries data-mindview *and* data-scrollto, and the
// right part has to be showing before app.js scrolls to it.
export function initMindView(doc = globalThis.document) {
  applyView(undefined, doc);
  doc.addEventListener('click', e => {
    const b = e.target.closest?.('[data-mindview]'); if (!b) return;
    if (setView(b.dataset.mindview)) applyView(b.dataset.mindview, doc);
  }, true);
}
