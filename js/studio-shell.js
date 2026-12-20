// QK Studio shell (QK Wellness Lab brief, 20 Dec 2026, sections 02.5 and 03). A preview of the new look and the
// proposed five destinations, behind one gate. With the gate closed this module changes nothing: no attribute, no
// stylesheet, no font, no DOM change. The classic app (Training · Nutrition · Home · Longevity · Mind) stays the default.
//
// The gate, in order:
//   1. ?qkTheme=studio on the URL (exactly one value): Studio for this page load only. Nothing is stored.
//      ?qkTheme=classic, a repeated key or any other value: classic for this load, whatever the saved switch says.
//      (?studio=1 is a different tool, the recording studio in js/app.js. It is not read here.)
//   2. The owner/dev launch switch `studioShell` (js/launch-flags.js, per phone, default OFF, never synced).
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

/** The five Studio destinations, in the proposed order, on the existing route ids. */
export const STUDIO_TABS = Object.freeze([
  { tab: 'today', label: 'Home' },
  { tab: 'train', label: 'Train' },
  { tab: 'food', label: 'Nutrition' },
  { tab: 'longevity', label: 'My Health' },
  { tab: 'talk', label: 'Coach' },
]);
/** Classic tab ids (healthhub.TABS) the Studio bar does not show. Their routes stay reachable. */
export const STUDIO_HIDDEN = Object.freeze(['brain']);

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

/** The tab a screen lights under Studio. Mind screens and the brain check sit under My Health; Talk is Coach.
 *  `classicLit` is the answer the classic bar would give (healthhub.litTab), used for everything else. */
export function studioLit(id, classicLit) {
  if (id === 'talk') return 'talk';
  if (STUDIO_HIDDEN.includes(classicLit)) return 'longevity';
  return classicLit;
}

/** Back-button names under Studio follow the new tab names (Longevity → My Health, Training → Train). Whole words only. */
const RENAME = [[/\bLongevity\b/g, 'My Health'], [/\bTraining\b/g, 'Train']];
export const studioTitle = text => RENAME.reduce((t, [re, to]) => t.replace(re, to), String(text ?? ''));

/** Studio page stylesheets, loaded with css/studio.css and only when the gate is open. Page helpers: append ONE line. */
export const PAGE_CSS = [
  'css/studio-coach.css', // Coach, Help, Reader, Quran, Performance Lab, 3D Lab, Combine, Movement tests, Body scan
];

let ON = false;
export const isStudio = () => ON;

const COACH_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 11h7M8.5 14h4"/></svg>';

/** Shortcuts on My Health so Mind and urgent help are never more than one tap from a Studio tab. */
const HEALTH_SHORTCUTS = [
  { go: 'brain', label: 'Mind' },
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
 * Turn the Studio shell on for this document. Call once at start-up, only when studioChoice() is 'studio'.
 * go(id, how) is the app's tab(); nothing else is needed. Returns true when applied.
 */
export function applyStudio(doc = globalThis.document, { go } = {}) {
  if (!doc?.documentElement || ON) return ON;
  ON = true;
  const root = doc.documentElement;
  root.setAttribute('data-qk-theme', 'studio');
  // Stylesheet and the two Inter weights load only now. Images, anatomy bundles and video are never loaded here.
  if (!doc.getElementById('studioCss')) {
    const l = doc.createElement('link'); l.id = 'studioCss'; l.rel = 'stylesheet'; l.href = 'css/studio.css';
    doc.head.append(l);
  }
  for (const href of PAGE_CSS) { // page stylesheets, same gate, same lazy load
    if (doc.querySelector(`link[data-st-page="${href}"]`)) continue;
    const p = doc.createElement('link'); p.rel = 'stylesheet'; p.href = href; p.setAttribute('data-st-page', href); doc.head.append(p);
  }
  const nav = doc.querySelector('.tabs nav');
  if (nav) {
    nav.setAttribute('aria-label', 'Main');
    const btn = id => nav.querySelector(`[data-tab="${id}"]`);
    for (const id of STUDIO_HIDDEN) { const b = btn(id); if (b) { b.hidden = true; b.setAttribute('data-st-hidden', ''); } }
    if (!btn('talk')) {
      const c = doc.createElement('button');
      c.type = 'button'; c.dataset.tab = 'talk'; c.id = 'stCoachTab';
      c.innerHTML = COACH_ICON + 'Coach';
      c.onclick = () => go?.('talk', 'tab');
      nav.append(c);
    }
    for (const { tab, label } of STUDIO_TABS) { const b = btn(tab); if (!b) continue; setLabel(b, label); nav.append(b); } // DOM order = reading order
    for (const id of STUDIO_HIDDEN) { const b = btn(id); if (b) nav.append(b); }
  }
  const lg = doc.getElementById('longevity');
  if (lg && !doc.getElementById('stHealthLinks')) {
    const box = doc.createElement('nav');
    box.id = 'stHealthLinks'; box.className = 'st-shortcuts'; box.setAttribute('aria-label', 'My Health shortcuts');
    box.innerHTML = HEALTH_SHORTCUTS.map(s => `<button type="button" class="st-chip" data-go="${s.go}">${s.label}</button>`).join('');
    const head = lg.querySelector(':scope > .page-head');
    if (head) head.after(box); else lg.prepend(box);
    const eb = head?.querySelector('.eyebrow'); if (eb) eb.textContent = 'My Health';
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
