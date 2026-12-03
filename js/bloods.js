// Blood test log: the client types in results from their lab report and the app keeps the trend.
// Rules (docs/research/skin-longevity-bloods-2026-11-29.md):
//   - It compares each result with the LAB'S OWN range when the client enters it (labs differ, and Pakistani labs vary a
//     lot), otherwise with a typical adult range shown as "typical", and says "within / above / below the range: worth
//     discussing with your doctor". It never names a condition and never suggests supplements or medicine.
//   - A small set of results that can be dangerous shows an urgent card telling them to get medical help now.
//   - Units are chosen per result (UAE reports often print both); implausible value-and-unit pairs are refused.
// Typical ranges are general adult reference ranges (they are NOT targets and not for children or pregnancy).
// PROVISIONAL until the clinical team approves them. Pure; tested by tests/bloods.test.mjs.

// unit list: first is the SI unit the value is stored in; toSI converts from the others.
export const MARKERS = Object.freeze([
  { id: 'hba1c', name: 'HbA1c', units: ['%', 'mmol/mol'], toSI: { 'mmol/mol': v => v / 10.929 + 2.15 }, typical: [4, 5.6], plausible: [3, 20] },
  { id: 'glucose', name: 'Fasting glucose', units: ['mmol/L', 'mg/dL'], toSI: { 'mg/dL': v => v / 18.016 }, typical: [3.9, 5.5], plausible: [1, 50], urgent: { below: 2.8, above: 22 } },
  { id: 'chol', name: 'Total cholesterol', units: ['mmol/L', 'mg/dL'], toSI: { 'mg/dL': v => v / 38.67 }, typical: [null, 5.2], plausible: [1, 20] },
  { id: 'ldl', name: 'LDL cholesterol', units: ['mmol/L', 'mg/dL'], toSI: { 'mg/dL': v => v / 38.67 }, typical: [null, 3.4], plausible: [0.3, 15], review: { above: 4.9 } },
  { id: 'hdl', name: 'HDL cholesterol', units: ['mmol/L', 'mg/dL'], toSI: { 'mg/dL': v => v / 38.67 }, typical: { male: [1.0, null], female: [1.3, null] }, plausible: [0.2, 5] },
  { id: 'tg', name: 'Triglycerides', units: ['mmol/L', 'mg/dL'], toSI: { 'mg/dL': v => v / 88.57 }, typical: [null, 1.7], plausible: [0.2, 60], urgent: { above: 10 } },
  { id: 'apob', name: 'ApoB', units: ['g/L', 'mg/dL'], toSI: { 'mg/dL': v => v / 100 }, typical: [null, 1.3], plausible: [0.2, 3] },
  { id: 'vitd', name: 'Vitamin D (25-OH)', units: ['nmol/L', 'ng/mL'], toSI: { 'ng/mL': v => v * 2.496 }, typical: [50, 125], plausible: [5, 700], urgent: { above: 375 } },
  { id: 'b12', name: 'Vitamin B12', units: ['pmol/L', 'pg/mL'], toSI: { 'pg/mL': v => v * 0.738 }, typical: [148, 664], plausible: [30, 5000] },
  { id: 'ferritin', name: 'Ferritin', units: ['µg/L'], toSI: {}, typical: { male: [30, 300], female: [15, 150] }, plausible: [1, 10000] },
  { id: 'hb', name: 'Haemoglobin', units: ['g/L', 'g/dL'], toSI: { 'g/dL': v => v * 10 }, typical: { male: [130, 170], female: [120, 150] }, plausible: [30, 250], urgent: { below: 70 } },
  { id: 'tsh', name: 'TSH', units: ['mIU/L'], toSI: {}, typical: [0.4, 4.0], plausible: [0.001, 150] },
  { id: 'crp', name: 'CRP', units: ['mg/L'], toSI: {}, typical: [null, 5], plausible: [0, 500] },
  { id: 'alt', name: 'ALT', units: ['U/L'], toSI: {}, typical: [null, 40], plausible: [1, 10000], review: { aboveTimesHigh: 5 } },
  { id: 'creat', name: 'Creatinine', units: ['µmol/L', 'mg/dL'], toSI: { 'mg/dL': v => v * 88.4 }, typical: { male: [60, 110], female: [45, 90] }, plausible: [10, 2000] },
  { id: 'egfr', name: 'eGFR', units: ['mL/min/1.73m²'], toSI: {}, typical: [60, null], plausible: [1, 200], urgent: { below: 15 }, review: { below: 30 } },
  { id: 'testo', name: 'Testosterone (total)', units: ['nmol/L', 'ng/dL'], toSI: { 'ng/dL': v => v * 0.0347 }, typical: { male: [8.6, 29], female: [0.3, 2.4] }, plausible: [0.05, 100] },
]);
export const marker = id => MARKERS.find(m => m.id === id) || null;
const fromSI = (m, unit, v) => { if (unit === m.units[0]) return v; const f = m.toSI[unit]; if (!f) return v; const a = f(1), b = f(2), k = b - a, c = a - k; return (v - c) / k; }; // toSI is linear: invert it
export const toSI = (m, unit, v) => (unit === m.units[0] || !m.toSI[unit] ? +v : m.toSI[unit](+v));
export const show = (m, unit, si) => { const v = fromSI(m, unit, si); return Math.abs(v) >= 100 ? Math.round(v) : Math.round(v * 10) / 10; };

/**
 * Read one typed result. Returns { ok: true, entry } or { ok: false, error } in plain words.
 * @param x { id, value, unit, labLow?, labHigh?, at? } labLow/labHigh: the range printed on their report, in the same unit
 */
export function readResult({ id, value, unit, labLow, labHigh, at = Date.now() } = {}) {
  const m = marker(id); if (!m) return { ok: false, error: 'Pick a test from the list.' };
  const u = m.units.includes(unit) ? unit : m.units[0], v = parseFloat(value);
  if (!(v >= 0) || !Number.isFinite(v)) return { ok: false, error: 'Type the number from your report.' };
  const si = toSI(m, u, v);
  if (si < m.plausible[0] || si > m.plausible[1]) return { ok: false, error: `${v} ${u} doesn't look right for ${m.name}. Check the number and the unit on your report.` };
  const lo = labLow !== '' && labLow != null && Number.isFinite(+labLow) ? toSI(m, u, +labLow) : null, hi = labHigh !== '' && labHigh != null && Number.isFinite(+labHigh) ? toSI(m, u, +labHigh) : null;
  if (lo != null && hi != null && lo >= hi) return { ok: false, error: 'The low end of your lab\'s range should be smaller than the high end.' };
  return { ok: true, entry: { id, si, unit: u, at, ...(lo != null ? { lo } : {}), ...(hi != null ? { hi } : {}) } };
}
/** The range a result is compared with: the lab's own if entered, else the typical adult range for their sex. */
export function rangeFor(entry, sex) {
  const m = marker(entry.id);
  if (entry.lo != null || entry.hi != null) return { lo: entry.lo ?? null, hi: entry.hi ?? null, source: 'lab' };
  const t = Array.isArray(m.typical) ? m.typical : (m.typical[sex === 'female' ? 'female' : 'male']);
  return { lo: t[0], hi: t[1], source: 'typical' };
}
/**
 * What to say about one result. level: 'urgent' | 'review' | 'outside' | 'within'.
 * Never a diagnosis: where it sits against the range, and who to talk to.
 */
export function assess(entry, sex) {
  const m = marker(entry.id), r = rangeFor(entry, sex), v = entry.si;
  const where = r.lo != null && v < r.lo ? 'below' : r.hi != null && v > r.hi ? 'above' : 'within';
  const rangeName = r.source === 'lab' ? 'your lab\'s range' : 'the typical adult range';
  if (m.urgent && ((m.urgent.below != null && v < m.urgent.below) || (m.urgent.above != null && v > m.urgent.above)))
    return { level: 'urgent', where, text: `This ${m.name} result is far outside the usual range. Contact a doctor or go to an emergency department today, and take the report with you. If you feel unwell, call an ambulance (998 in the UAE, 1122 in Pakistan).` };
  const rv = m.review;
  if (rv && ((rv.above != null && v >= rv.above) || (rv.below != null && v < rv.below) || (rv.aboveTimesHigh && r.hi != null && v > rv.aboveTimesHigh * r.hi)))
    return { level: 'review', where, text: `This ${m.name} result is well outside ${rangeName}. Book a doctor's appointment soon to go through it.` };
  if (where !== 'within') return { level: 'outside', where, text: `${where === 'above' ? 'Above' : 'Below'} ${rangeName}. Worth discussing with your doctor at your next visit; one result on its own rarely tells the whole story.` };
  return { level: 'within', where, text: `Within ${rangeName}.` };
}
/** Results for one marker, oldest first, with the change since the previous one. */
export function trend(log = [], id) {
  const xs = log.filter(e => e.id === id).sort((a, b) => a.at - b.at);
  return xs.map((e, i) => ({ ...e, change: i ? e.si - xs[i - 1].si : null }));
}
/** The most recent result of each marker, most urgent first. */
export function latestAll(log = [], sex) {
  const by = new Map(); for (const e of log) if (!by.has(e.id) || by.get(e.id).at < e.at) by.set(e.id, e);
  const rank = { urgent: 0, review: 1, outside: 2, within: 3 };
  return [...by.values()].map(e => ({ entry: e, marker: marker(e.id), ...assess(e, sex) })).sort((a, b) => rank[a.level] - rank[b.level] || b.entry.at - a.entry.at);
}
