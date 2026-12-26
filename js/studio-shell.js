// QK Studio shell (QK Wellness Lab brief, 20 Dec 2026, sections 02.5 and 03). A preview of the new look and the
// proposed five destinations, behind one gate. With the gate closed this module changes nothing: no attribute, no
// stylesheet, no font, no DOM change. The classic app (Training · Nutrition · Home · Longevity · Mind) stays the default.
//
// The gate, in order:
//   1. ?qkTheme=studio on the URL (exactly one value): Studio for this page load only. Nothing is stored.
//      ?qkTheme=classic, a repeated key or any other value: classic for this load, whatever the saved switch says.
//      (?studio=1 is a different tool, the recording studio in js/app.js. It is not read here.)
//   2. The owner/dev launch switch `studioShell` (js/launch-flags.js, per phone, ON by default since QK's 20 Dec 2026 decision, never synced).
//
// Navigation reuses the app's own router: the five buttons are the existing .tabs buttons (Mind's is hidden, a Coach
// button is added that calls the same tab(id, 'tab')). Route ids, deep links, the back stack, lock checks and the
// camera/viewer clean-up inside tab() are untouched. No parallel router.
//
// Page helpers: docs/review/studio-2026-12-20/README.md (tokens, classes, how a page opts in).
import { launchFlag } from './launch-flags.js';

export const THEME_PARAM = 'qkTheme';
export const SWITCH = 'studioShell';

/** 'studio' or 'classic' for this load. Pure: pass the search string and a storage (tests use a Map-backed one). */
export function studioChoice(search = '', storage = globalThis.localStorage) {
  let q = [];
  try { q = new URLSearchParams(search || '').getAll(THEME_PARAM); } catch { q = []; }
  if (q.length) return q.length === 1 && q[0] === 'studio' ? 'studio' : 'classic';
  try { return launchFlag(SWITCH, storage) === true ? 'studio' : 'classic'; } catch { return 'classic'; }
}

/** The five Studio destinations, on the existing route ids. 21 Dec 2026, QK: "reorder the tabs" — his order,
 *  the same as the classic bar: Training and Nutrition on the left, Home in the middle, Longevity and Mind on the right.
 *  Coach is not a tab: "Talk to Muhammad" at the top of every screen opens it, as in the classic look. */
export const STUDIO_TABS = Object.freeze([
  { tab: 'train', label: 'Training' },
  { tab: 'food', label: 'Nutrition' },
  { tab: 'today', label: 'Home' },
  { tab: 'longevity', label: 'Longevity' },
  { tab: 'brain', label: 'Mind' },
]);
/** Classic tab ids (healthhub.TABS) the Studio bar does not show. None since 21 Dec 2026: Mind is a tab again. */
export const STUDIO_HIDDEN = Object.freeze([]);

/** Area accent for a screen id (brief §02.5): one per area, used as html[data-st-area]. */
const AREA = {
  home: ['today', 'progress', 'report', 'board', 'cycle'],
  train: ['train', 'workout', 'hybrid', 'perflab', 'lab', 'combine', 'gait', 'scan'],
  food: ['food'],
  health: ['longevity', 'health', 'bloods', 'family', 'bodycomp', 'fitage', 'vitals', 'skin', 'skinroutine', 'skincheck', 'hair', 'scalp', 'gut', 'senses', 'hearing'],
  brain: ['brain', 'braincheck', 'calm', 'quran', 'reader', 'help'],
  rehab: ['rehab'],
  coach: ['talk'],
};
export function areaOf(id) {
  for (const [a, ids] of Object.entries(AREA)) if (ids.includes(id)) return a;
  return 'home';
}

/** The tab a screen lights under Studio: the same as the classic bar (21 Dec 2026, tabs back in QK's order).
 *  `classicLit` is the answer the classic bar gives (healthhub.litTab). */
export function studioLit(id, classicLit) {
  return classicLit;
}

/** Back-button names under Studio match the tab names, so nothing is renamed (21 Dec 2026). Kept for callers. */
export const studioTitle = text => String(text ?? '');

/** Studio page stylesheets, loaded with css/studio.css and only when the gate is open. Page helpers: append ONE line. */
export const PAGE_CSS = [
  'css/studio-coach.css', // Coach, Help, Reader, Quran, Performance Lab, 3D Lab, Combine, Movement tests, Body scan
];

let ON = false;
export const isStudio = () => ON;


/** Shortcuts on Longevity so blood results and urgent help are one tap away (Mind is its own tab again). */
const HEALTH_SHORTCUTS = [
  { go: 'bloods', label: 'Blood results' },
  { go: 'braincheck', label: 'Brain check' },
  { go: 'help', label: 'Help now' },
];

function setLabel(btn, text) {
  // The label is the button's last text node (the SVG icon comes first). Only that node changes.
  const t = [...btn.childNodes].reverse().find(n => n.nodeType === 3 && n.textContent.trim());
  if (t) t.textContent = text; else btn.append(text);
}

/**
 * The Studio look only: the root attribute and the stylesheets. 25 Dec 2026 (first open): js/first-open.js calls this
 * before the app's own code has arrived, so the first screen is drawn in its final look and does not change under the
 * person's finger when the app starts. Safe to call twice; applyStudio() calls it too and adds the rest.
 */
export function studioLook(doc = globalThis.document) {
  if (!doc?.documentElement) return false;
  doc.documentElement.setAttribute('data-qk-theme', 'studio');
  // Stylesheet and the two Inter weights load only now. Images, anatomy bundles and video are never loaded here.
  if (!doc.getElementById('studioCss')) {
    const l = doc.createElement('link'); l.id = 'studioCss'; l.rel = 'stylesheet'; l.href = 'css/studio.css';
    doc.head.append(l);
  }
  for (const href of PAGE_CSS) { // page stylesheets, same gate, same lazy load
    if (doc.querySelector(`link[data-st-page="${href}"]`)) continue;
    const p = doc.createElement('link'); p.rel = 'stylesheet'; p.href = href; p.setAttribute('data-st-page', href); doc.head.append(p);
  }
  return true;
}

/**
 * Turn the Studio shell on for this document. Call once at start-up, only when studioChoice() is 'studio'.
 * go(id, how) is the app's tab(); nothing else is needed. Returns true when applied.
 */
export function applyStudio(doc = globalThis.document, { go } = {}) {
  if (!doc?.documentElement || ON) return ON;
  ON = true;
  studioLook(doc);
  const nav = doc.querySelector('.tabs nav');
  if (nav) {
    nav.setAttribute('aria-label', 'Main');
    const btn = id => nav.querySelector(`[data-tab="${id}"]`);
    for (const id of STUDIO_HIDDEN) { const b = btn(id); if (b) { b.hidden = true; b.setAttribute('data-st-hidden', ''); } }
    for (const { tab, label } of STUDIO_TABS) { const b = btn(tab); if (!b) continue; setLabel(b, label); nav.append(b); } // DOM order = reading order
    for (const id of STUDIO_HIDDEN) { const b = btn(id); if (b) nav.append(b); }
  }
  const lg = doc.getElementById('longevity');
  if (lg && !doc.getElementById('stHealthLinks')) {
    const box = doc.createElement('nav');
    box.id = 'stHealthLinks'; box.className = 'st-shortcuts'; box.setAttribute('aria-label', 'Longevity shortcuts');
    box.innerHTML = HEALTH_SHORTCUTS.map(s => `<button type="button" class="st-chip" data-go="${s.go}">${s.label}</button>`).join('');
    const head = lg.querySelector(':scope > .page-head');
    if (head) head.after(box); else lg.prepend(box);
  }
  return true;
}

/** Called by tab() on every route change while Studio is on: one accent per area, on the root element. */
export function markArea(id, doc = globalThis.document) {
  if (!ON || !doc?.documentElement) return;
  doc.documentElement.setAttribute('data-st-area', areaOf(id));
}

/** Test hook: forget the module state (unit tests only). */
export function _reset() { ON = false; }
