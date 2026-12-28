// Back navigation (QK 2026-12-10: "No option to go back: I have to press Longevity, scroll, and go somewhere else").
// 1. Every screen's scroll position is remembered when you leave it; going Back returns you to the same place
//    (a tab button or a new screen still starts at the top).
// 2. iOS-style edge swipe: a swipe right that starts at the left edge of the screen presses the screen's Back button.
// The Back button itself stays pinned under the status bar (css: .screen > .back).
const mem = new Map();
let backing = false;

/** The next screen change is a Back: restore that screen's scroll position. */
export function markBack() { backing = true; }
/** Remember where the screen being left was scrolled to. */
export function leave(id, y = globalThis.scrollY || 0) { if (id) mem.set(id, y); }
/** Scroll the screen just shown: its old position after a Back, else the top. Re-applied while it finishes drawing. */
export function arrive(id) {
  const y = backing ? mem.get(id) : null; backing = false;
  if (y == null) { globalThis.scrollTo?.(0, 0); return 0; }
  const go = () => globalThis.scrollTo?.(0, y);
  go(); globalThis.requestAnimationFrame?.(go); setTimeout(go, 120); setTimeout(go, 350);
  return y;
}
export const remembered = id => mem.get(id);

// Screens where a stray swipe must not leave (a live camera or a workout in progress). Kept as they are (19 Dec 2026).
const NO_SWIPE = new Set(['live', 'workout', 'setup']);
/** Is this a back swipe? start/end: { x, y, t }. Starts within 24 px of the left edge, goes right 70+ px, mostly flat, quick. */
export function isEdgeSwipe(start, end) {
  if (!start || !end) return false;
  const dx = end.x - start.x, dy = Math.abs(end.y - start.y);
  return start.x <= 24 && dx >= 70 && dy < dx * 0.6 && end.t - start.t < 800;
}
export function initEdgeSwipe(doc = document, closePage = () => false, pageOpen = () => false) {
  let start = null;
  const backBtn = () => { const s = doc.querySelector('.screen.on'); if (!s || NO_SWIPE.has(s.id)) return null; const b = s.querySelector(':scope > .back'); return b && !b.hidden && (b.dataset.back !== undefined || b.dataset.tabgo || b.dataset.to) ? b : null; };
  doc.addEventListener('touchstart', e => { const t = e.touches[0]; start = e.touches.length === 1 && t.clientX <= 24 && (backBtn() || pageOpen()) ? { x: t.clientX, y: t.clientY, t: Date.now() } : null; }, { passive: true });
  // 19 Dec 2026 (UX audit): a sheet open over the screen closes first (Escape, the same way each sheet closes from the
  // keyboard); the screen underneath is never left with a sheet still open on top of the next one.
  const openSheet = () => [...doc.querySelectorAll('.sheet-wrap')].some(w => !w.hidden);
  doc.addEventListener('touchend', e => {
    if (!start) return; const t = e.changedTouches[0], end = { x: t.clientX, y: t.clientY, t: Date.now() };
    if (isEdgeSwipe(start, end)) { if (openSheet()) doc.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); else if (!closePage()) backBtn()?.click(); }
    start = null;
  }, { passive: true });
}
