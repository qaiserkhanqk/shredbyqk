// Calorie-free mode (ledger 12, QK brief section 12: "Make calorie-free tracking available"). The person logs meals,
// portions, protein, fibre and water as usual; every calorie number on the Food screens is left out. Nothing about the
// plan changes: targets still exist behind the scenes for the coach-set plan, they are just not shown. Off by default.
// Pure text helper (tested in tests/nocal.test.mjs) plus a small DOM pass the Food screen runs after each render.
import { stageTrack } from './nutrition-targets.js';
const KCAL = /(?:\b(?:about|up to|likely|~)\s*)?[+−-]?\s*\d[\d,.]*(?:\s*[–-]\s*\d[\d,.]*)?\s*(?:<small>\s*)?kcal\b(?:\s*<\/small>)?/gi;
/** Text without calorie numbers; tidies the punctuation left behind. */
export function noKcal(text = '') {
  return String(text).replace(KCAL, '').replace(/\s*·\s*(?=·|$)/g, '').replace(/^\s*·\s*/, '').replace(/\(\s*\)/g, '').replace(/\(\s*kcal\s*\)|\bkcal\b/gi, '').replace(/\s{2,}/g, ' ').replace(/\s+([.,:;])/g, '$1').trim();
}
// Two switches set this mode: Nutrition → Your targets → Calorie-free (prefs.noCalories) and the sign-up's "Hide
// calories" (profile.noCalories). 18 Dec 2026 (overnight UX audit): the sign-up choice was ignored on the Food screen,
// so a client who asked for no calorie numbers saw them all. The Food switch, once used, is the latest word.
// 25 Dec 2026 (Twin brief 05): in pregnancy, while breastfeeding and while recovering after a birth the mode is on
// whatever the switches say, until a clinician has signed that stage's energy rule (js/nutrition-targets.js stageTrack).
export const stageOnly = S => { try { return stageTrack({}, S?.profile || {}).trackOnly === true; } catch { return false; } };
export const on = S => stageOnly(S) || (typeof S?.prefs?.noCalories === 'boolean' ? S.prefs.noCalories : S?.profile?.noCalories === true);
/** Remove calorie numbers and calorie-only blocks from a rendered screen. Idempotent (safe to run after every render). */
export function scrub(root) {
  if (!root) return;
  // Calorie-only blocks: the big "Eaten today N kcal" number, the "Left/Above" figure, the Calories bar.
  for (const el of root.querySelectorAll('.kbig, .food-sum .left')) if (/kcal|^\s*[\d,]+\s*$/.test(el.textContent) && !el.hidden) el.hidden = true;
  for (const el of root.querySelectorAll('.mbar')) if (/^\s*(Calories|کیلوریز|Kailoriyan)/i.test(el.querySelector('.row span')?.textContent || '') && !el.hidden) el.hidden = true;
  // Bare calorie figures (a food row's right-hand number, a day's count in the date strip) carry no "kcal" word, so
  // the text pass can't see them: their markup marks them .kc (18 Dec 2026).
  for (const el of root.querySelectorAll('.kc')) if (!el.hidden) el.hidden = true;
  // What a screen reader says must match the screen: calorie figures in accessible names and tooltips go too.
  for (const el of root.querySelectorAll('[aria-label], [title]')) for (const a of ['aria-label', 'title']) {
    const v = el.getAttribute(a); if (v && /kcal/i.test(v)) { const t = noKcal(v); if (t !== v) el.setAttribute(a, t); }
  }
  const doc = root.ownerDocument, walk = doc.createTreeWalker(root, 4 /* NodeFilter.SHOW_TEXT */), hits = [];
  while (walk.nextNode()) if (/kcal/i.test(walk.currentNode.nodeValue)) hits.push(walk.currentNode);
  for (const n of hits) { const t = noKcal(n.nodeValue), next = t ? ` ${t} ` : ''; if (next !== n.nodeValue) n.nodeValue = next; }
  for (const el of root.querySelectorAll('small')) if (!el.textContent.trim() && el.childElementCount === 0) el.remove();
}
/** Keep the Food screen calorie-free while the mode is on: re-runs after every change to the screen. */
export function watch(root, isOn) {
  if (!root || typeof MutationObserver === 'undefined') return;
  // Our own edits must not set the observer off again: stop watching while scrubbing, then watch again.
  const opts = { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['aria-label', 'title'] };
  const obs = new MutationObserver(() => run());
  function run() { obs.disconnect(); try { if (isOn()) scrub(root); } finally { obs.observe(root, opts); } }
  run();
}
