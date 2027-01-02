// Inner pages that open and close (QK, 28 Dec 2026: "inner pages should be short… they have short pages that open and
// close exactly"). A named section (a <details>) that is opened covers the screen as its own page: its title and a
// cross on top, its own scroll, the tabs and the Ask bar still in reach. Closing it returns to the same place.
// Display only: the element, its id and its handlers stay exactly where they were (css/styles.css "Inner pages").
//
// Tests that need every section open in place (qk_unfold, qk_openfolds, qk_meopen) keep the old in-page behaviour.
import { testOpen } from './ux-fold.js';

/** The sections that open as pages. Kept in step with the same list in css/styles.css (tests/pages.test.mjs). */
export const PAGE = '.screen details.fold-more, .screen .fold-body > details.card, #progress > details.card, #progress details.me-sec, #progress .me-sec-body > details.card, #bdAll, #bdTrends, #bdPlanHistory, #rehabStart details.card, #jointsRoot > details.card';
const doc = globalThis.document;
const on = () => doc?.documentElement?.dataset.pages === '1';
export const isPage = el => !!el?.matches?.(PAGE);
/** The open pages of the screen being shown, outermost first (an inner page can open a further one). */
export const openPages = () => (on() ? [...doc.querySelectorAll('.screen.on details[open]')].filter(isPage) : []);
export function closeTop() { const p = openPages().pop(); if (!p) return false; p.open = false; return true; }
/** Open the page (or pages) around an element, so a button elsewhere can lead to it. */
/** Set by js/foodviews.js: to(el) before a card is opened from elsewhere, fresh(id) on a fresh visit to a screen. */
export const hooks = { to: null, fresh: null };
export function openTo(el) { hooks.to?.(el); if (on() && !openPages().length) backTo = globalThis.scrollY || 0; for (let d = el?.closest?.('details'); d; d = d.parentElement?.closest('details')) d.open = true; }

let backTo = 0, last = null; // last: the page being read, so one that is drawn again (a saved result, a check-in) keeps its place
export function initPages() {
  if (!doc) return;
  if (testOpen()) { for (const id of ['rehabNotes', 'foodLogPage']) { const n = doc.getElementById(id); if (n) n.open = true; } return; }
  doc.documentElement.dataset.pages = '1';
  doc.addEventListener('toggle', e => {
    const d = e.target; if (!isPage(d) || !d.closest('.screen.on')) return;
    if (d.open) {
      // The screen's slide-in would hold a fixed page inside it on some phones, so it is ended once a page opens.
      d.closest('.screen').style.animation = 'none';
      const again = last && last.id === d.id && last.el !== d; d.scrollTop = again ? last.y : 0; last = { id: d.id, el: d, y: d.scrollTop };
    } else if (d.isConnected && !openPages().length) globalThis.scrollTo?.(0, backTo);
  }, true);
  doc.addEventListener('scroll', e => { if (last && e.target === last.el) last.y = last.el.scrollTop; }, { capture: true, passive: true });
  // Where the screen was, before the section leaves its place in it.
  doc.addEventListener('click', e => { const s = e.target.closest?.('summary'); if (s && isPage(s.parentElement) && !s.parentElement.open && !openPages().length) backTo = globalThis.scrollY || 0; }, true);
  doc.addEventListener('keydown', e => { if (e.key === 'Escape' && ![...doc.querySelectorAll('.sheet-wrap')].some(w => !w.hidden) && closeTop()) e.stopPropagation(); }, true);
}
/** A fresh visit to a screen: it starts at its own first page. */
export function closeAll(id) { if (!on()) return; hooks.fresh?.(id); backTo = 0; last = null; for (const d of doc.getElementById(id)?.querySelectorAll('details[open]') || []) if (isPage(d)) { d.open = false; d.dispatchEvent(new Event('toggle')); } } // said at once: a screen that remembers its open section redraws right after this
/** A screen drew itself again: keep the page the person was on open, at the same place. */
export function keepOpen(root, draw) {
  const was = [...(root?.querySelectorAll?.('details[open][id]') || [])].filter(isPage).map(d => d.id), got = draw();
  for (const id of was) { const d = doc.getElementById(id); if (d) d.open = true; }
  return got;
}
