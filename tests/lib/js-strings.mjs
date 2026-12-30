// Finds the text a member can read in a JavaScript source file, without a parser (none is installed).
// Used by tests/ur-coverage.test.mjs (23 Dec 2026): every such string in the modules listed there needs Urdu.
//
// scan(src) → [{ shape, line }]: one entry per string literal and per template literal. A template's `${…}` parts
// become "{}" in its shape, and the code inside each `${…}` is scanned too (nested templates and strings).
// segments(shape) → the pieces of text between HTML tags, as a reader sees them (tags, attributes and entities removed;
// placeholder, aria-label and title values kept, because they are read or spoken).
// Comments and regular expressions are skipped.

const ID = /[A-Za-z0-9_$)\]}]/;
export function scan(src) {
  const out = [];
  const lineAt = i => src.slice(0, i).split('\n').length;
  function code(i, end, depthStop) { // scans code from i; stops at `end`, or at the "}" that closes a ${ when depthStop
    let depth = 0, prev = '';
    while (i < end) {
      const c = src[i], d = src[i + 1];
      if (c === '/' && d === '/') { i = src.indexOf('\n', i); if (i < 0) return end; continue; }
      if (c === '/' && d === '*') { i = src.indexOf('*/', i) + 2; if (i < 2) return end; continue; }
      if (c === '\'' || c === '"') { const s = i; let v = ''; i++; while (i < end && src[i] !== c) { if (src[i] === '\\') { v += unesc(src[i + 1]); i += 2; } else v += src[i++]; } out.push({ shape: v, line: lineAt(s), kind: 'str', at: s }); i++; prev = 'x'; continue; }
      if (c === '`') { i = template(i, end); prev = 'x'; continue; }
      if (c === '/' && !ID.test(prev)) { // a regular expression
        i++; let cls = false; while (i < end && (src[i] !== '/' || cls)) { if (src[i] === '\\') i++; else if (src[i] === '[') cls = true; else if (src[i] === ']') cls = false; else if (src[i] === '\n') break; i++; }
        i++; while (/[a-z]/.test(src[i] || '')) i++; prev = 'x'; continue; }
      if (c === '{') depth++;
      if (c === '}') { if (depthStop && depth === 0) return i; depth--; }
      if (!/\s/.test(c)) prev = c;
      i++;
    }
    return i;
  }
  function template(i, end) { // src[i] is the opening backtick; returns the index after the closing one
    const s = i; let shape = ''; i++;
    while (i < end && src[i] !== '`') {
      if (src[i] === '\\') { shape += unesc(src[i + 1]); i += 2; continue; }
      if (src[i] === '$' && src[i + 1] === '{') { shape += '{}'; i = code(i + 2, end, true) + 1; continue; }
      shape += src[i++];
    }
    out.push({ shape, line: lineAt(s), kind: 'tpl', at: s });
    return i + 1;
  }
  const unesc = ch => ({ n: '\n', t: '\t', '\n': '' }[ch] ?? ch);
  code(0, src.length, false);
  return out;
}

const ENT = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ', '&middot;': '·', '&rsaquo;': '›', '&lsaquo;': '‹' };
const norm = s => s.replace(/&[a-z#0-9]+;/g, e => ENT[e] ?? e).replace(/\s+/g, ' ').trim();
export function segments(shape) {
  const out = [];
  if (!/<[a-zA-Z/!]/.test(shape)) { const t = norm(shape); return t ? [t] : []; }
  for (const m of shape.matchAll(/\b(?:placeholder|aria-label|title|alt)="([^"]*)"/g)) { const t = norm(m[1]); if (t) out.push(t); }
  for (const part of shape.replace(/<(script|style)[\s\S]*?<\/\1>/g, '').split(/<[^>]*>|<[^>]*$|^[^<>]*>/)) { const t = norm(part); if (t) out.push(t); }
  return out;
}
/** True when a piece of text has words a member would read (not a selector, key, class list, unit or code value). */
export function readable(t) {
  const bare = t.replace(/\{\}/g, ' ').trim();
  if (!/[A-Za-z]{2}/.test(bare)) return false;
  return true;
}

/* ---------- Which strings need Urdu (tests/ur-coverage.test.mjs, 23 Dec 2026) ---------- */
/** The modules whose member-facing text must have Urdu (js/ur-cards-dict.js). */
export const UR_MODULES = ['twin-home', 'twin-look', 'twin-home3d', 'twin-consent', 'health-intake-ui', 'health-intake', 'health-profile', 'exercise-safety', 'food-prefs-ui', 'halal', 'cycle-food', 'cycle-care-ui', 'cycle-care',
  'bloods-report-plan-ui', 'bloods-report-plan', 'skin-summary', 'genes-ui', 'genes', 'train-guard', 'run-guard', 'learn-offer-ui', 'train-learn', 'food-learn', 'learn-guard', 'mind-return',
  'nutrition-conditions', 'nutrition-targets', // drawn inside Food settings and the food-care cards
  'morning-flow', 'morning-flow-ui',
  'lifestage-card', 'lifestage-card-ui', 'stage-plan', 'stage-resolver',
  'scalplive', 'scalplive-ui', // 27 Dec 2026: the live scalp scanner
  'signup-flow', 'flow-ui', 'pain-check', 'pain-check-ui', // 27 Dec 2026: the sign-up flow and its safety questions
  'fit-ui-parts', 'lg-lead', 'lg-month', 'lg-physical', 'lg-phys-ui', 'lg-six', 'lg-six-ui', 'organ-list-ui', 'twin-fresh', // 26 Dec 2026 (Longevity brief): the shared activity question, the next step, the month and the physical check
  'lifts-card', // 29 Dec 2026: your lifts, 12 weeks and the forecast
  'live-skeleton-replay', 'live-skeleton-ui', // 26 Dec 2026: the live skeleton's button and label on the camera screen
  'cycle/symptom-score', 'cycle/symptom-score-ui', 'brain-ages', 'bloods-guards', // 27 Dec 2026: the monthly symptom check, the (off) age comparison, and the blood lines that wait
  'rehab-period-view', 'rehab-period-ui', 'mommyplans']; // 25 Dec 2026 (Injury & Recovery brief 02, "reports" helper): the weekly rehab report, the monthly chapter and the private copy // 23 Dec 2026 (female brief): the "Cycle & life stage" card, Home's stage card and the reasons they show
// Fields read by reviewers and the clinical sheets, never drawn for a member as a sentence of its own.
const REVIEW_KEYS = { 'train-guard': ['rule', 'source', 'evidence', 'id', 'tier'], 'cycle-care': ['needs', 'source'], 'bloods-report-plan': ['range', 'preferred', 'urgent', 'retest', 'id'], genes: ['id'], 'nutrition-conditions': ['src', 'id'] };
// A citation or a reviewer's note: it stays in English with its reference, inside the "Why and sources" folds.
const CITATION = /PMID|doi:|NICE NG|Decree-Law|\(js\/[a-z-]+\.js\)|\[J\]|(^|: |, )(our|coaching) judgement|^Coaching judgement|no trial\.$/i;
/** Why a piece of text needs no Urdu, or '' when it does. key: the property it is assigned to, if any. */
export function exempt(seg, { module, key = '' } = {}) {
  if (!readable(seg)) return 'no words';
  if (/^[.#\[]/.test(seg) || /="/.test(seg) || /^\.\//.test(seg) || /^[a-z][A-Za-z0-9_:\-.\/|{}]*$/.test(seg) || /^[A-Z][A-Z0-9_\-]+$/.test(seg)) return 'a selector, key or code value';
  if (CITATION.test(seg)) return 'a citation or reviewer note';
  if ((REVIEW_KEYS[module] || []).includes(key)) return `a reviewer field (${key})`;
  if (module === 'halal' && !/[A-Z]/.test(seg)) return 'a food name used for matching';
  if (module === 'bloods-report-plan' && /^("Steady"|Typical |Up to |Over |Under |From \d|Within |Index |\d|hs-CRP|Fasting |Platelets|Sodium|Potassium|Calcium|HbA1c can mislead)/.test(seg)) return 'a lab range line (figures and units, shown left to right)';
  return '';
}
/** [{ seg, line, key }] for one module's source: every piece of text a member could read. */
export function memberStrings(src, module) {
  const out = [], seen = new Set();
  for (const s of scan(src)) {
    const key = (src.slice(Math.max(0, s.at - 60), s.at).match(/([A-Za-z_]\w*)\s*:\s*(?:[A-Z]\()?$/) || [])[1] || '';
    for (const seg of segments(s.shape)) { if (seen.has(seg) || exempt(seg, { module, key })) continue; seen.add(seg); out.push({ seg, line: s.line, key }); }
  }
  return out;
}
