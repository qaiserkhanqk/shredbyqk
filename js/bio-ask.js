// Biological Age: what to ask the lab for (build 2, item 9; 23 Dec 2026). Pure: no DOM, no storage.
// The estimate (clinical PhenoAge, PMIDs 29676998, 30596641) needs nine results from ONE blood sample. Many local panels
// leave out CRP and the lymphocyte percentage (audit 04, finding 7). This says, in the words a lab uses, which tests to
// request for whatever is missing, and fills two gaps by plain arithmetic or by the same measurement under another name:
//   - lymphocyte % = lymphocyte count / white cell count x 100, when both are on the same sample (arithmetic, exact);
//   - hs-CRP is CRP measured with a more sensitive method, in the same unit (mg/L), so it stands in when plain CRP
//     is absent [J: same protein, same unit; to confirm with the reviewing clinician]. A plain CRP printed as "<5"
//     stays unusable, which is why the request below names hs-CRP.
// Nothing here changes the formula, its coefficients or any hold.
export const LAB_TESTS = Object.freeze([
  { id: 'fbc', ask: 'Full blood count with differential (CBC with diff)', gives: ['wbc', 'lymphpct', 'mcv', 'rdw'] },
  { id: 'hscrp', ask: 'hs-CRP (high-sensitivity CRP), reported as a number', gives: ['crp'], note: 'A CRP printed as "less than 5" cannot be used.' },
  { id: 'lft', ask: 'Liver function test that lists albumin and alkaline phosphatase (ALP)', gives: ['albumin', 'alp'] },
  { id: 'creat', ask: 'Creatinine (part of a kidney function test)', gives: ['creat'] },
  { id: 'glucose', ask: 'Fasting glucose, after an 8-hour fast', gives: ['glucose'] },
].map(Object.freeze));
export const ASK_RULES = Object.freeze(['All from one blood sample, on one day.', 'Go when you are well, after an easy training week.']);

/** @param missing marker ids (from biologicalAge coverage.missing) @param label id -> printed name */
export function labAsk(missing = [], label = id => id) {
  const want = new Set(missing), tests = LAB_TESTS.filter(t => t.gives.some(id => want.has(id))).map(t => ({ id: t.id, ask: t.ask, note: t.note || '', for: t.gives.filter(id => want.has(id)).map(label) }));
  const text = tests.length ? ['Please add these to one blood sample:', ...tests.map((t, i) => `${i + 1}. ${t.ask}`), ...ASK_RULES].join('\n') : '';
  return { tests, rules: ASK_RULES, text };
}
const usable = e => e && typeof e.si === 'number' && Number.isFinite(e.si) && !e.q && e.confirmed !== false && !e.deleted;
/**
 * The entries of one collection with the two safe fill-ins added (never overwriting a printed result).
 * @returns { entries, derived: { crp?: 'hscrp', lymphpct?: 'count' } }
 */
export function withDerived(entries = {}) {
  const out = { ...entries }, derived = {};
  if (!out.crp && usable(out.hscrp)) { out.crp = { ...out.hscrp, id: 'crp', from: 'hscrp' }; derived.crp = 'hscrp'; }
  if (!out.lymphpct && usable(out.lymph) && usable(out.wbc) && out.wbc.si > 0 && out.lymph.si <= out.wbc.si) {
    const pct = out.lymph.si / out.wbc.si * 100;
    out.lymphpct = { id: 'lymphpct', si: pct, value: pct, unit: '%', at: out.lymph.at, draw: out.lymph.draw, drawConfirmed: out.lymph.drawConfirmed, from: 'lymph/wbc' }; derived.lymphpct = 'count';
  }
  return { entries: out, derived };
}
export const DERIVED_NOTE = Object.freeze({ crp: 'CRP taken from your hs-CRP result (the same protein, measured more finely).', lymphpct: 'Lymphocyte % worked out from your lymphocyte count and white cell count.' });
