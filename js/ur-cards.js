// Urdu for the cards and screens added on 22–23 Dec 2026 (health question and safety check, Health profile, Food
// settings, food care, cycle care, blood plan, skin summary, genes guide, training and run guards, learning offers, the
// welcome-back card, the morning rows). Words: js/ur-cards-dict.js. 23 Dec 2026, ease build 2.
//
// How it works. Those modules write English, each in its own file, owned by other parts of the app. This layer leaves
// them alone and translates what they drew: it reads the text on screen, looks each piece up in the dictionary, and
// swaps it. A sentence with a changing part ("Medicines: {}") is matched by its shape, and the changing part is looked
// up too. Switching back to English puts every original string back. Nothing is stored, and nothing a member typed is
// ever changed (inputs, text areas and their values are never touched).
//
//   • Inside the listed card roots every dictionary entry applies, and the root is set right-to-left with lang="ur".
//   • Outside them only whole sentences (3 words or more) apply, so a lone "Save" elsewhere stays as it was.
//   • Citations, lab ranges and food names stay in English, left to right (tests/ur-coverage.test.mjs lists why).
// The language is the one already chosen on Nutrition or in Me (S.food.lang); the app tells this layer on 'qk:lang'.
import { UR, ROOTS, HERE } from './ur-cards-dict.js';
import { RUN_ROOTS, runLookup } from './run-ur.js'; // Running has its own list: "Steady" is a pace there and "unchanged" in Fitness Age

// 25 Dec 2026 (five-star batch 4, Pakistan and UAE fit): the Urdu is not presented as checked while it is not.
// Every Urdu line in the app (js/ur-cards-dict.js, js/food-ur.js, js/coach-ur.js, js/assist-i18n.js) was written by
// the build helper, an AI. No native Urdu reader has read it yet: the sign-off sheet
// (docs/clinical-review/urdu-wording.md) is empty. While `checked` is false, a member who chooses Urdu sees the note
// below, in English so that it cannot itself be a mistranslation. Set `checked` only when a named reader has signed the
// sheet, and fill in who and when; tests/pkuae-fit.test.mjs fails if it is set with no name and date.
export const URDU_REVIEW = Object.freeze({ checked: false, by: null, on: null });
export const URDU_REVIEW_NOTE = 'The Urdu in this app has not yet been read by a native Urdu reader. If a line is unclear, switch back to English.';
/** The line to show beside the language choice: the note while Urdu is chosen and unchecked, else ''. */
export const urduReviewNote = (lang, review = URDU_REVIEW) => (lang === 'ur' && !review.checked ? URDU_REVIEW_NOTE : '');

const RUN_SEL = RUN_ROOTS.join(', '), ROOT_SEL = `${ROOTS.join(', ')}, ${RUN_SEL}`;
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const norm = s => String(s ?? '').replace(/\s+/g, ' ').trim();
const words = s => (s.replace(/\{\}/g, ' ').match(/[A-Za-z]{2,}/g) || []).length;
// Shapes: "Medicines: {}" → /^Medicines: (.+?)$/. Longest first, so the most specific sentence wins.
const SHAPES = Object.keys(UR).filter(k => k.includes('{}')).map(k => {
  const lit = k.replace(/\{\}/g, '');
  return { k, re: new RegExp('^' + k.split('{}').map(esc).join('(.*?)') + '$', 's'), loose: lit.replace(/[^A-Za-z]/g, '').length < 4 }; // "{} and {}": only ever inside a sentence
}).sort((a, b) => b.k.length - a.k.length);
const SENTENCE = new Set(Object.keys(UR).filter(k => words(k) >= 3));
const fill = (v, caps) => { let i = 0; return v.replace(/\{(\d*)\}/g, (_, n) => { const c = caps[n === '' ? i++ : +n]; return c == null ? '' : (lookup(c, 1) ?? c); }); };

/** English → Urdu, or null when there is none. depth > 0: a changing part inside a sentence (loose shapes allowed). */
export function lookup(text, depth = 0, wide = true) {
  const t = norm(text); if (!t || !/[A-Za-z]/.test(t)) return null;
  if (Object.hasOwn(UR, t)) return wide || SENTENCE.has(t) ? UR[t] : null;
  if (depth > 3) return null;
  for (const s of SHAPES) {
    if (s.loose && depth === 0) continue;
    if (!wide && !SENTENCE.has(s.k)) continue;
    const m = s.re.exec(t); if (m) return fill(UR[s.k], m.slice(1));
  }
  // A list of known names: "Diabetes, Asthma." → each name, with an Urdu comma.
  if (wide) {
    const m = /^(.*?)([.:]?)$/s.exec(t), items = m[1].split(/,\s+|\s+and\s+/);
    if (items.length > 1 && items.every(i => Object.hasOwn(UR, i))) return items.map(i => UR[i]).join('، ') + (m[2] === '.' ? '۔' : m[2]);
  }
  // Several sentences in one piece of text: each is looked up by itself; any without Urdu stays as written.
  if (depth === 0) {
    const parts = t.split(/(?<=[.?!])\s+(?=[A-Z"“])/);
    if (parts.length > 1) { let hit = 0; const out = parts.map(p => { const u = lookup(p, 1, wide); if (u != null) hit++; return u ?? p; }); if (hit) return out.join(' '); }
  }
  return null;
}
export const hasUrdu = text => lookup(text) != null;

/* ---------- on screen ---------- */
let on = false, obs = null, queued = false, pending = new Set();
const orig = new WeakMap(), nodes = new Set(), attrs = new Set(), marked = new Set();
const SKIP = 'script, style, textarea, input, select, option, code, pre, [contenteditable], [data-no-ur], .num, .data';
const RUN_SKIP = SKIP.replace('select, option, ', '').replace(', .data', ''); // Running's plan choices and finish times are words too
/** Inside Running: its own list first, then the app's list, and there too whole lines only: a line left half in English
 *  is not shown (the toast is shared by the whole app and keeps its old rule). */
export function look(v, run, wide, shared = false) {
  const own = run ? runLookup(v) : null; if (own != null) return own;
  const ur = lookup(v, 0, wide); return run && !shared && ur != null && !Object.hasOwn(UR, norm(v)) && /[A-Za-z]{3}/.test(ur) ? null : ur;
}
const ATTRS = ['placeholder', 'aria-label', 'title'];

function textNode(n) {
  const p = n.parentElement; if (!p) return;
  const run = !!p.closest(RUN_SEL); if (p.closest(run ? RUN_SKIP : SKIP)) return;
  const raw = n.nodeValue; if (!raw || !(run ? /[A-Za-z]/ : /[A-Za-z]{2}/).test(raw)) return; // running has "1 h 52" and "20 m"
  const root = p.closest(ROOT_SEL), here = run ? null : HERE.find(([where, m]) => Object.hasOwn(m, norm(raw)) && p.closest(where)), ur = here ? here[1][norm(raw)] : look(raw, run, !!root, !!p.closest('#toast')); if (ur == null || ur === raw.trim()) return;
  orig.set(n, raw); nodes.add(n);
  n.nodeValue = raw.match(/^\s*/)[0] + ur + raw.match(/\s*$/)[0];
  if (!root && !p.dataset.urt) { p.dataset.urt = '1'; p.classList.add('ur-t'); p.setAttribute('lang', 'ur'); p.setAttribute('dir', 'rtl'); marked.add(p); }
}
function element(el) {
  if (el.matches?.(ROOT_SEL) && !el.dataset.urroot) { el.dataset.urroot = '1'; el.classList.add('ur'); el.setAttribute('lang', 'ur'); el.setAttribute('dir', 'rtl'); marked.add(el); }
  if (!el.closest?.(ROOT_SEL)) return; const run = !!el.closest(RUN_SEL);
  for (const a of ATTRS) { const v = el.getAttribute?.(a); if (!v || !/[A-Za-z]{2}/.test(v)) continue; const ur = look(v, run, true); if (ur == null) continue; attrs.add({ el, a, v }); el.setAttribute(a, ur); }
}
function walk(start) {
  if (!start || !start.isConnected) return;
  if (start.nodeType === 3) return textNode(start);
  if (start.nodeType !== 1 || start.closest(start.closest(RUN_SEL) ? RUN_SKIP : SKIP)) return;
  element(start);
  const w = document.createTreeWalker(start, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) n.nodeType === 3 ? textNode(n) : element(n);
}
const collect = recs => { for (const r of recs) { if (r.type === 'characterData') pending.add(r.target); else for (const n of r.addedNodes) pending.add(n); } };
function flush() {
  queued = false; if (!on) return;
  collect(obs?.takeRecords() || []); // a card drawn again just before this ran is news: without this line it stayed in English
  const todo = [...pending]; pending = new Set();
  for (const n of todo) walk(n);
  obs?.takeRecords(); // our own edits are not news
}
function watch() {
  obs = new MutationObserver(recs => {
    collect(recs);
    if (!queued && pending.size) { queued = true; queueMicrotask(flush); }
  });
  obs.observe(document.body, { childList: true, subtree: true, characterData: true });
}
function restore() {
  obs?.disconnect(); obs = null; pending = new Set();
  for (const n of nodes) if (orig.has(n)) n.nodeValue = orig.get(n);
  nodes.clear();
  for (const { el, a, v } of attrs) el.setAttribute(a, v);
  attrs.clear();
  for (const el of marked) { el.classList.remove('ur', 'ur-t'); el.removeAttribute('lang'); el.removeAttribute('dir'); delete el.dataset.urt; delete el.dataset.urroot; }
  marked.clear();
}

/** Turns the layer on ('ur') or off (anything else). Safe to call again with the same value. */
export function setCardLang(lang) {
  const want = lang === 'ur'; if (want === on) return on;
  on = want;
  if (on) { walk(document.body); watch(); } else restore();
  document.documentElement.dataset.cardLang = on ? 'ur' : 'en';
  return on;
}
export const cardLang = () => (on ? 'ur' : 'en');
/** api: { lang(): 'ur' | 'en' } — the member's saved choice. The app announces a change with a 'qk:lang' event. */
export function initUrCards(api) {
  document.addEventListener('qk:lang', e => setCardLang(e.detail?.lang || api.lang()));
  setCardLang(api.lang());
  document.documentElement.dataset.cardLang = cardLang();
}
