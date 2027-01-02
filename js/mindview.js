// Mind has one tab and two choices: "Mental Health" and "Brain Optimisation" (launch brief §06, 15 Dec 2026).
// The last choice the person tapped is remembered on this phone only (localStorage, never synced): which part
// of Mind someone uses is private. A first visit opens Mental Health, so the mood check-in is right there.
// Help now, Peace and Quran sit above both choices in index.html and never depend on this.
// 1 Jan 2027 (QK): members land on a front page, 'hub' (js/mind-hub.js); the two parts open from their score, and the
// last one is not reopened by itself. The long layout of older tests keeps the two choices.
import { simple } from './steps.js';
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

const HEAD = { hub: 'Mind', mental: 'Mood', brain: 'Brain' };
export function applyView(v = simple() ? 'hub' : getView() || DEFAULT_VIEW, doc = globalThis.document) {
  if (!doc) return;
  const page = doc.getElementById('brain');
  if (simple() && page) { page.dataset.mv = v; const h = page.querySelector('.page-head h1'); if (h) h.textContent = HEAD[v] || 'Mind'; }
  const mental = doc.getElementById('mindMental'), brain = doc.getElementById('mindBrain');
  if (mental) mental.hidden = v === 'brain'; // the front page shows its mood check-in
  if (brain) brain.hidden = v !== 'brain';
  for (const b of doc.querySelectorAll('.mind-seg [data-mindview]')) b.setAttribute('aria-pressed', String(b.dataset.mindview === v));
}

// Capture phase: a Home shortcut such as "Brain optimisation" carries data-mindview *and* data-scrollto, and the
// right part has to be showing before app.js scrolls to it.
export function initMindView(doc = globalThis.document) {
  applyView(undefined, doc);
  doc.addEventListener('click', e => {
    const t = e.target, b = t.closest?.('[data-mindview]');
    if (simple()) {
      if (b) { applyView(b.dataset.mindview, doc); if (b.closest('#brain')) globalThis.scrollTo?.(0, 0); }
      else if (t.closest?.('[data-tab="brain"], [data-go="brain"]')) applyView('hub', doc);
      else if (t.closest?.('[data-stfocus="#moodMind"]')) applyView('mental', doc);
      return;
    }
    if (!b) return;
    if (setView(b.dataset.mindview)) applyView(b.dataset.mindview, doc);
  }, true);
}
