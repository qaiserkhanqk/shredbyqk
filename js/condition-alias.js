// One record for one condition, whatever name the member used (master brief 23 Dec 2026, section 08 E, journey 09).
// Pure: no DOM, storage or clock. Tested in tests/condition-alias.test.mjs. Read by js/health-profile.js (norm).
//
// What this does:
//   - "PCOS", "PCOD", "polycystic ovary syndrome", "PMOS" and "polyendocrine metabolic ovarian syndrome" all resolve to
//     ONE condition id ('pmos', the id the app already stores), so a rule never counts the condition twice;
//   - the member's own wording is kept beside the record and never rewritten;
//   - PMS and PMDD are different conditions and never resolve to this record;
//   - each record carries a status. The default is 'self-reported'. Nothing in the app upgrades a status by itself:
//     only the member's own explicit choice (setStatus with by: 'member') changes it.
//
// NAMING AWAITS VERIFICATION (23 Dec 2026): a research helper is checking on the NHS site
// (https://www.nhs.uk/conditions/polyendocrine-metabolic-ovarian-syndrome-pmos/, Appendix B of the master brief) whether
// "PMOS" is the current official name. Until that is confirmed the name shown first is the one constant below. Change
// DISPLAY_NAME only, in this one place. Both names are shown in search either way.
export const CANONICAL_ID = 'pmos';
export const DISPLAY_NAME = 'PCOS';
export const NAMES = Object.freeze({ PCOS: 'polycystic ovary syndrome', PMOS: 'polyendocrine metabolic ovarian syndrome' });
/** Both names on one line, the display name first: "PCOS (also called PMOS)". */
export const bothNames = () => { const other = Object.keys(NAMES).find(n => n !== DISPLAY_NAME); return `${DISPLAY_NAME} (also called ${other})`; };

/** Every wording that means this one condition. Lower case, letters and spaces only (see clean()). */
const ALIASES = Object.freeze({
  pmos: Object.freeze(['pmos', 'pcos', 'pcod',
    'polycystic ovary syndrome', 'polycystic ovarian syndrome', 'polycystic ovary disease', 'polycystic ovarian disease', 'polycystic ovaries',
    'polyendocrine metabolic ovarian syndrome']),
});
/** Wordings that must never resolve to the record above: different conditions with similar letters. */
export const NOT_THIS = Object.freeze(['pms', 'pmdd', 'premenstrual syndrome', 'premenstrual dysphoric disorder', 'pre menstrual syndrome']);

const clean = s => String(s ?? '').toLowerCase().replace(/[^a-z]+/g, ' ').trim();
const hasPhrase = (text, phrase) => (` ${text} `).includes(` ${phrase} `);

/**
 * A stored flag id in its one canonical form. Known alias ids ('pcos', 'PCOD', 'pmos') become 'pmos'.
 * Any other id is returned exactly as it was given, so every existing flag id keeps working.
 */
export function canonicalId(id) {
  const c = clean(id);
  for (const [canon, list] of Object.entries(ALIASES)) if (list.includes(c)) return canon;
  return id;
}

/**
 * The member's own words → the one condition they name, or null.
 * @returns {{ id: string, wording: string } | null} wording is the text as typed (trimmed), never rewritten.
 */
export function resolve(text) {
  const wording = String(text ?? '').trim(), c = clean(wording), d = clean(wording.replace(/\./g, '')); // d reads "P.C.O.S." as "pcos"
  if (!c) return null;
  for (const [canon, list] of Object.entries(ALIASES)) {
    if (list.some(a => hasPhrase(c, a) || hasPhrase(d, a))) return { id: canon, wording };
  }
  return null; // includes PMS and PMDD: whole-word matching means "pms" is never read as "pmos"
}
/** Is this wording one of the conditions that must stay separate (PMS, PMDD)? */
export const isSeparate = text => { const c = clean(text); return NOT_THIS.some(n => hasPhrase(c, n)); };

/** Search by either name. One row for the one condition, with both names shown. */
export function search(query) {
  const q = clean(query); if (!q) return [];
  const hit = ALIASES.pmos.some(a => a.startsWith(q) || a.split(' ').some(w => w.startsWith(q)) || hasPhrase(q, a));
  if (!hit || (isSeparate(query) && !resolve(query))) return [];
  return [{ id: CANONICAL_ID, label: bothNames(), names: Object.keys(NAMES), about: `${NAMES.PCOS}; ${NAMES.PMOS}` }];
}

/* ---------- The record: one per condition, with the member's wording and a status ---------- */
export const STATUSES = Object.freeze(['suspected', 'self-reported', 'clinician-confirmed', 'entered-in-error', 'unknown']);
export const STATUS_LABELS = Object.freeze({
  suspected: 'I think I may have it', 'self-reported': 'I have it (my own report)', 'clinician-confirmed': 'A doctor has confirmed it',
  'entered-in-error': 'Entered by mistake', unknown: 'Not sure',
});
export const DEFAULT_STATUS = 'self-reported';

/**
 * Add what the member said to their records. records: { [id]: { id, wording, status, at, alsoSaid: [] } }.
 * A second wording for the same condition is kept under alsoSaid on the SAME record: never a second condition.
 * The first wording and the status already on the record are never changed here.
 * @returns {{ records, id, added: boolean, record } | { records, id: null }} a new map; the input is not changed.
 */
export function declare(records, text, { status = DEFAULT_STATUS, at = null } = {}) {
  const out = { ...(records || {}) }, r = resolve(text);
  if (!r) return { records: out, id: null, added: false, record: null };
  const had = out[r.id];
  if (had) {
    const said = [had.wording, ...(had.alsoSaid || [])].map(clean);
    out[r.id] = said.includes(clean(r.wording)) ? had : { ...had, alsoSaid: [...(had.alsoSaid || []), r.wording] };
    return { records: out, id: r.id, added: false, record: out[r.id] };
  }
  out[r.id] = { id: r.id, wording: r.wording, status: STATUSES.includes(status) ? status : DEFAULT_STATUS, at, alsoSaid: [] };
  return { records: out, id: r.id, added: true, record: out[r.id] };
}
/**
 * Change a status. Only the member's own explicit choice does this: without by: 'member' nothing changes.
 * @returns a new map (or the same records when refused).
 */
export function setStatus(records, id, status, { by = null, at = null } = {}) {
  const canon = canonicalId(id), had = records?.[canon];
  if (by !== 'member' || !had || !STATUSES.includes(status)) return records || {};
  return { ...records, [canon]: { ...had, status, statusAt: at } };
}
/** The record for an id or wording, or null. */
export const recordOf = (records, idOrText) => records?.[canonicalId(idOrText)] || records?.[resolve(idOrText)?.id] || null;
/** Ids that count once each for any rule: unique, canonical, and without records the member marked as a mistake. */
export function countedIds(ids = [], records = {}) {
  const out = new Set();
  for (const id of ids || []) { const c = canonicalId(String(id)); if (records?.[c]?.status !== 'entered-in-error') out.add(c); }
  return [...out];
}
/** One plain line for a summary: the member's own words and the status, never a medical statement. */
export function recordLine(rec) {
  if (!rec) return '';
  return `${rec.wording} (${(STATUS_LABELS[rec.status] || STATUS_LABELS.unknown).toLowerCase()})`;
}
