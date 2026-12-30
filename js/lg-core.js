// QK Longevity core (21 Dec 2026, QK Longevity master brief): one pure calculation and visibility layer for
// Biological Age, Fitness Age, Metabolic Health and Recovery Health. No DOM, storage or clock reads: every function
// takes its inputs and `now`. Display is in js/lg-ui.js, behind the default-off flags in js/lg-flags.js.
//
// Every result has the same shape (resultOf below): method id and version, status, reason, value or null, units,
// source references, sample date or window, coverage, freshness, holds, an approved explanation and one action.
// Missing is never zero. Evidence category per rule: [P] published method (source in the comment),
// [Q] QK design choice (reason and test named), [H] hypothesis (off). docs/longevity/scoring-catalogue.md lists them.
import { EQ as FA_EQ, REF as FA_REF, BANDS as FA_BANDS, nearestBand as faNearestBand } from './fitnessage.js';

/* ---------------------------------------------------------------- shared ---------------------------------------------------------------- */
export const STATUS = Object.freeze(['no-data', 'partial', 'needs-confirmation', 'ready', 'historical', 'pending-correction', 'conflict', 'hidden', 'ineligible', 'urgent-hold']);
const fin = x => typeof x === 'number' && Number.isFinite(x);
const DAY = 864e5;
export function resultOf(method, version, fields) {
  return Object.freeze({ method, version, status: 'no-data', reason: null, value: null, units: null, sources: [], sampleDate: null, window: null,
    coverage: null, freshness: null, holds: [], explain: '', action: null, detail: {}, ...fields });
}
/** Completed years between a birth date (YYYY-MM-DD) and a local date (YYYY-MM-DD). Calendar arithmetic, no time zone. */
export function completedYears(dob, onDate) {
  const a = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dob || ''), b = /^(\d{4})-(\d{2})-(\d{2})$/.exec(onDate || '');
  if (!a || !b) return null;
  let y = +b[1] - +a[1];
  if (+b[2] < +a[2] || (+b[2] === +a[2] && +b[3] < +a[3])) y--;
  return y >= 0 ? y : null;
}
const DAY_FORMATS = new Map(); // one formatter per time zone: building one takes far longer than using it (26 Dec 2026)
const dayFormat = tz => { let f = DAY_FORMATS.get(tz); if (!f) DAY_FORMATS.set(tz, f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' })); return f; };
/** Local calendar date of an instant in a named time zone ('2026-12-21'). */
export function localDate(at, tz = 'Asia/Karachi') {
  if (!fin(at)) return null;
  try {
    const p = dayFormat(tz).formatToParts(new Date(at));
    const g = t => p.find(x => x.type === t)?.value; return `${g('year')}-${g('month')}-${g('day')}`;
  } catch { return null; }
}
const addDays = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

/* ------------------------------------------------------------ Biological Age ------------------------------------------------------------ */
// [P] Clinical Phenotypic Age: Liu et al. 2018 PLOS Med doi:10.1371/journal.pmed.1002718, corrected equation Liu et al. 2019
// doi:10.1371/journal.pmed.1002760 (ALP 0.00188, final denominator 0.09165). Input units: Levine et al. 2018 Table 1
// (PMC5940111): albumin g/L, creatinine µmol/L, glucose mmol/L, CRP mg/dL (natural log), lymphocyte %, MCV fL,
// RDW %, ALP U/L, WBC 10^9/L, age years. Client label: "Biological Age" with "Blood-based estimate". Never "PhenoAge".
export const BIO_METHOD = 'liu-clinical-2019-corrected', BIO_VERSION = 'v1';
export const BIO_COEF = Object.freeze({ intercept: -19.907, albumin: -0.0336, creat: 0.0095, glucose: 0.1953, lncrp: 0.0954, lymphpct: -0.0120,
  mcv: 0.0268, rdw: 0.3306, alp: 0.00188, wbc: 0.0554, age: 0.0804 });
// The nine blood markers (js/bloods.js ids). glucose is the FASTING marker only [Q: conservative preview choice; rglucose,
// HbA1c, estimated average glucose and sensor readings are excluded]. crp is standard CRP only [Q: hs-CRP excluded until
// a clinical assay policy exists]. lymphpct is the reported percentage, never the absolute count.
export const BIO_MARKERS = Object.freeze(['albumin', 'creat', 'glucose', 'crp', 'lymphpct', 'mcv', 'rdw', 'alp', 'wbc']);
export const BIO_LABEL = Object.freeze({ albumin: 'Albumin', creat: 'Creatinine', glucose: 'Fasting glucose', crp: 'CRP', lymphpct: 'Lymphocytes (%)', mcv: 'MCV', rdw: 'RDW-CV', alp: 'Alkaline phosphatase', wbc: 'White cells' });
// [Q] Preview age scope 20–84 at collection: the 85+ group was top-coded in the source cohort. Not a clinical cutoff.
export const BIO_AGE_MIN = 20, BIO_AGE_MAX = 84;

/** Normalised equation inputs from stored SI values (js/bloods.js stores: albumin g/L, creat µmol/L, glucose mmol/L,
 *  crp mg/L, lymphpct %, mcv fL, rdw %, alp U/L, wbc 10^9/L). The ONE unit boundary: CRP mg/L → mg/dL here, once. */
export function bioInputs(si) {
  return { albumin: si.albumin, creat: si.creat, glucose: si.glucose, crp_mg_dL: si.crp / 10, lymphpct: si.lymphpct, mcv: si.mcv, rdw: si.rdw, alp: si.alp, wbc: si.wbc };
}
/** The corrected equation in its algebraically equivalent one-stage form (no 1 − exp(…) cancellation). Full precision. */
export function phenoAge(x, age) {
  const c = BIO_COEF;
  const xb = c.intercept + c.albumin * x.albumin + c.creat * x.creat + c.glucose * x.glucose + c.lncrp * Math.log(x.crp_mg_dL)
    + c.lymphpct * x.lymphpct + c.mcv * x.mcv + c.rdw * x.rdw + c.alp * x.alp + c.wbc * x.wbc + c.age * age;
  return 141.50 + (xb + Math.log(0.00553 * 1.51714 / 0.0076927)) / 0.09165;
}

/**
 * Biological Age for ONE confirmed blood collection.
 * @param panel { drawId, date:'YYYY-MM-DD' (confirmed local collection date), entries: {id: entry} from js/bloods.js,
 *                confirmed: bool (the person confirmed these results come from one draw), ageAtDraw: completed years (confirmed) }
 * @param ctx { urgentHold, acuteIllness, hidden, markerOf(id) -> js/bloods.js marker, toSI(m, unit, v) }
 */
export function biologicalAge(panel, ctx = {}) {
  const base = { units: 'years', sources: [], sampleDate: panel?.date || null };
  const R = f => resultOf(BIO_METHOD, BIO_VERSION, { ...base, ...f });
  if (ctx.hidden) return R({ status: 'hidden', reason: 'hidden-by-client' });
  // A draw with none of the 9 markers (e.g. cholesterol only) is "no blood results for this yet", not "0 of 9".
  if (!panel || !panel.entries || !BIO_MARKERS.some(id => panel.entries[id])) return R({ status: 'no-data', reason: 'no-results', coverage: { have: 0, need: 9 }, action: { id: 'add-blood-report', label: 'Add blood report' } });
  const have = BIO_MARKERS.filter(id => panel.entries[id]);
  const missing = BIO_MARKERS.filter(id => !panel.entries[id]);
  const coverage = { have: have.length, need: 9, missing };
  const sources = have.map(id => ({ id, entryAt: panel.entries[id].at, draw: panel.drawId || null }));
  // Holds first: urgent results and acute illness withhold the age (never shown above an urgent result).
  if (ctx.urgentHold) return R({ status: 'urgent-hold', reason: 'urgent-result', coverage, sources, holds: ['urgent-result'], action: { id: 'urgent', label: 'See what to do about this result' } });
  if (ctx.acuteIllness) return R({ status: 'urgent-hold', reason: 'acute-illness', coverage, sources, holds: ['acute-illness'] });
  if (!panel.confirmed || !panel.drawId) return R({ status: 'needs-confirmation', reason: 'draw-unconfirmed', coverage, sources, action: { id: 'review-results', label: 'Review results' } });
  if (missing.length) return R({ status: 'partial', reason: 'missing-marker', coverage, sources, action: { id: 'add-marker', label: `Add ${BIO_LABEL[missing[0]]}`, marker: missing[0] } });
  // Validate each marker: same draw, plausible stored value, raw-to-stored consistency, no qualifier, CRP > 0.
  const si = {};
  for (const id of BIO_MARKERS) {
    const e = panel.entries[id];
    if (panel.drawId && e.draw && e.draw !== panel.drawId) return R({ status: 'conflict', reason: `other-draw:${id}`, coverage, sources });
    if (e.q) return R({ status: 'needs-confirmation', reason: `censored:${id}`, coverage, sources, action: { id: 'review-results', label: 'Review results', marker: id } });
    if (!fin(e.si)) return R({ status: 'needs-confirmation', reason: `not-a-number:${id}`, coverage, sources });
    const m = ctx.markerOf?.(id);
    if (m && (e.si < m.plausible[0] || e.si > m.plausible[1])) return R({ status: 'needs-confirmation', reason: `implausible:${id}`, coverage, sources });
    if (m && e.unit != null && !m.units.includes(e.unit)) return R({ status: 'needs-confirmation', reason: `unit:${id}`, coverage, sources });
    if (m && ctx.toSI && fin(e.value) && e.unit) {
      const back = ctx.toSI(m, e.unit, e.value);
      if (!(Math.abs(back - e.si) <= Math.max(1e-9, Math.abs(e.si) * 1e-6))) return R({ status: 'needs-confirmation', reason: `unit-mismatch:${id}`, coverage, sources });
    }
    si[id] = e.si;
  }
  if (!(si.crp > 0)) return R({ status: 'needs-confirmation', reason: 'crp-not-positive', coverage, sources });
  const age = panel.ageAtDraw;
  if (!Number.isInteger(age)) return R({ status: 'needs-confirmation', reason: 'age-at-draw', coverage, sources, action: { id: 'confirm-age', label: 'Confirm your age on the sample date' } });
  if (age < BIO_AGE_MIN || age > BIO_AGE_MAX) return R({ status: 'ineligible', reason: 'age-out-of-preview-scope', coverage, sources });
  const v = phenoAge(bioInputs(si), age);
  if (!fin(v) || v < 0 || v > 150) return R({ status: 'needs-confirmation', reason: 'implausible-output', coverage, sources });
  return R({ status: 'ready', value: v, coverage, sources, detail: { ageAtDraw: age, rounded: Math.round(v), inputs: bioInputs(si) },
    explain: 'This estimate compares health risk. It cannot tell your exact biological age.', action: { id: 'review-blood', label: 'Review blood results' } });
}

/**
 * Group blood results into collections. A collection is one draw id. Legacy results without a draw id are grouped by
 * local day only as a CANDIDATE that needs the person's confirmation (never auto-assigned). Two draws on one day stay
 * apart. Duplicate same-draw results with different values are a conflict.
 * @returns [{ drawId|null, date, entries:{id:entry}, confirmed, conflicts:[id], legacy:bool }] newest first
 */
export function collections(log = [], tz = 'Asia/Karachi') {
  const by = new Map();
  for (const e of log) {
    if (!e || !BIO_MARKERS.concat(['tg', 'hdl', 'rglucose', 'hscrp', 'lymph']).includes(e.id) && !e.draw) continue;
    const date = e.drawDate || localDate(e.at, tz); if (!date) continue;
    const key = e.draw ? `d:${e.draw}` : `day:${date}`;
    if (!by.has(key)) by.set(key, { drawId: e.draw || null, date, entries: {}, confirmed: !!e.draw && !!e.drawConfirmed, conflicts: [], legacy: !e.draw });
    const c = by.get(key);
    if (c.entries[e.id] && Math.abs(c.entries[e.id].si - e.si) > Math.max(1e-9, Math.abs(e.si) * 1e-6)) { if (!c.conflicts.includes(e.id)) c.conflicts.push(e.id); continue; }
    c.entries[e.id] = e;
    if (e.draw && !e.drawConfirmed) c.confirmed = false;
  }
  return [...by.values()].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}
/** Biological Age over all comparable confirmed collections (same method version), newest first. History only from
 *  ready results; an incomplete newest panel makes every earlier estimate historical, never current. */
export function bioHistory(cols, ageFor, ctx = {}) {
  const out = cols.map(c => ({ col: c, r: c.conflicts.length ? resultOf(BIO_METHOD, BIO_VERSION, { status: 'conflict', reason: `duplicate:${c.conflicts[0]}`, sampleDate: c.date })
    : biologicalAge({ ...c, ageAtDraw: ageFor(c) }, ctx) }));
  const ready = out.filter(x => x.r.status === 'ready');
  const current = out[0] && out[0].r.status === 'ready' ? out[0] : null;
  return { current, newest: out[0] || null, points: ready.map(x => ({ date: x.col.date, value: x.r.value, version: x.r.version })).reverse(), historicalOnly: !current && ready.length > 0 };
}

/**
 * What changed between two ready estimates (five-star roadmap, Longevity gap 3, 25 Dec 2026). It uses the same equation
 * and coefficients as phenoAge above and adds NO number: for each of the nine results it takes that result's own term in
 * the equation (coefficient × value; the natural log for CRP) at both samples and reports only the DIRECTION of the
 * difference and the order of size. A term that rose pushed the estimate up; a term that fell pushed it down. This is
 * exact for this equation because the estimate rises whenever the sum of the terms rises (the last step of phenoAge is
 * a straight line with a positive slope, 1 / 0.09165). It says nothing about WHY a result moved or whether the move
 * matters; that wording is fixed in js/lg-ui.js. [P] the equation; no threshold is used (an unchanged value is "same").
 * @param prev, cur { inputs: bioInputs(), ageAtDraw, date, rounded, version } (earlier, later)
 * @returns null when the two cannot be compared, else { from, to, estimate: { from, to }, up: [{ id, label }],
 *   down: [...], same: [...], ageYears } with up and down ordered from the largest effect to the smallest
 */
export function bioChange(prev, cur) {
  if (!prev || !cur || !prev.inputs || !cur.inputs || prev.version !== cur.version) return null;
  if (!Number.isInteger(prev.ageAtDraw) || !Number.isInteger(cur.ageAtDraw) || !(prev.date < cur.date)) return null;
  const c = BIO_COEF, term = x => ({ albumin: c.albumin * x.albumin, creat: c.creat * x.creat, glucose: c.glucose * x.glucose, crp: c.lncrp * Math.log(x.crp_mg_dL),
    lymphpct: c.lymphpct * x.lymphpct, mcv: c.mcv * x.mcv, rdw: c.rdw * x.rdw, alp: c.alp * x.alp, wbc: c.wbc * x.wbc });
  const a = term(prev.inputs), b = term(cur.inputs);
  if (BIO_MARKERS.some(id => !fin(a[id]) || !fin(b[id]))) return null;
  const rows = BIO_MARKERS.map(id => ({ id, label: BIO_LABEL[id], d: b[id] - a[id] })).sort((x, y) => Math.abs(y.d) - Math.abs(x.d));
  const pick = f => rows.filter(f).map(r => ({ id: r.id, label: r.label }));
  return { from: prev.date, to: cur.date, estimate: { from: prev.rounded, to: cur.rounded }, up: pick(r => r.d > 1e-12), down: pick(r => r.d < -1e-12), same: pick(r => Math.abs(r.d) <= 1e-12),
    ageYears: cur.ageAtDraw - prev.ageAtDraw };
}

/** The five-check count as a history row, else null (nothing checked, hidden or not eligible: nothing is kept). */
export function metRow(result, today) {
  if (!result || !['partial', 'ready'].includes(result.status) || !result.detail?.criteria || !today) return null;
  const cr = result.detail.criteria;
  return { date: today, k: result.detail.k, n: result.detail.n, flagged: MET_CRITERIA.filter(x => cr[x]?.status === 'flagged'), version: result.version };
}

/* -------------------------------------------------------------- Fitness Age -------------------------------------------------------------- */
// [P] HUNT non-exercise eCRF, Nauman et al. 2017 Mayo Clin Proc doi:10.1016/j.mayocp.2016.10.007 (equations; SEE 5.88 men,
// 5.37 women, never turned into years). [P] Reference means: Loe et al. 2013 PLoS One doi:10.1371/journal.pone.0064319 Table 2.
// [Q] Display: the nearest reference mean by absolute distance (a QK convention, not a validated personal age).
export const FIT_METHOD = 'hunt-ecrf-nearest-band', FIT_VERSION = 'v1';
// 23 Dec 2026: one method. The equation, the reference means and the nearest-group rule live in js/fitnessage.js only.
export const FIT_EQ = Object.freeze({ male: Object.freeze({ ...FA_EQ.male }), female: Object.freeze({ ...FA_EQ.female }) });
export const FIT_BANDS = FA_BANDS;
export const FIT_REF = Object.freeze({ male: Object.freeze(FA_REF.male.map(([, m]) => m)), female: Object.freeze(FA_REF.female.map(([, m]) => m)) });
export const FIT_AGE_MIN = 20, FIT_AGE_MAX = 90; // Loe 2013 reference ages; outcome cohort 30–74 is a separate limitation.
/** PA from the past year's usual activity [P Nauman]: moderate ≥30 min/day on ≥5 days (≥150 min/week) or vigorous ≥20
 *  min/day on ≥3 days (≥75 min/week). Answers: { modDays, modMinPerDay, vigDays, vigMinPerDay } or { unknown: true }. */
/* 26 Dec 2026 (Longevity brief, section 02): one activity question for every screen that estimates Fitness Age.
 * The study asked about usual exercise over the past year, and its yes/no needs a FREQUENCY as well as a total, so 4 × 40
 * and 5 × 32 minutes (both 160) are answered differently. A short choice is kept as that choice: no day count or
 * duration is ever made up from it. This is the study's sorting rule, not advice to add a day. */
export const FIT_Q = 'hunt-usual-year-v1', FIT_WINDOW = 'usual-year';
export const FIT_CHOICES = Object.freeze([
  { id: 'moderate', label: 'Moderate activity, 5 or more days a week', sub: 'At least 30 minutes on each of those days, 150 minutes a week or more. For example brisk walking.' },
  { id: 'vigorous', label: 'Hard activity, 3 or more days a week', sub: 'At least 20 minutes on each of those days, 75 minutes a week or more. For example running.' },
  { id: 'neither', label: 'Neither of these', sub: 'You are active less often, or for less time.' },
  { id: 'unsure', label: 'Not sure', sub: 'Work it out from your usual days and minutes.' },
]);
/** One activity type: { met: true | false | null } or { bad } for a value that cannot be true. */
function route(days, mins, minDays, minMins, total) {
  const d = days ?? null, m = mins ?? null;
  if (d === null && m === null) return { met: null };
  if (d !== null && !(Number.isInteger(d) && d >= 0 && d <= 7)) return { bad: 'days' };
  if (m !== null && !(fin(m) && m >= 0 && m <= 1440)) return { bad: 'minutes' };
  if (d === 0) return m > 0 ? { bad: 'inconsistent' } : { met: false }; // no such days: confirmed none, minutes may stay blank
  if (d > 0 && m === 0) return { bad: 'inconsistent' };
  if (d === null || m === null) return { met: null };
  return { met: d >= minDays && m >= minMins && d * m >= total };
}
/** The activity answer as { pa: 1 | 0 | null, why }. Blank is unknown, never zero. */
export function activityAnswer(a) {
  if (!a || typeof a !== 'object' || a.unknown) return { pa: null, why: 'blank' };
  if (a.window != null && a.window !== FIT_WINDOW) return { pa: null, why: 'window' };
  const mod = route(a.modDays, a.modMinPerDay, 5, 30, 150), vig = route(a.vigDays, a.vigMinPerDay, 3, 20, 75);
  if (mod.bad || vig.bad) return { pa: null, why: mod.bad || vig.bad };
  const exact = mod.met || vig.met ? 1 : mod.met === false && vig.met === false ? 0 : null;
  if (a.pick == null || a.pick === 'unsure') return { pa: exact, why: exact === null ? (a.pick ? 'unsure' : 'blank') : null };
  if (!['moderate', 'vigorous', 'neither'].includes(a.pick)) return { pa: null, why: 'blank' };
  const said = a.pick === 'neither' ? 0 : 1;
  const clash = a.pick === 'moderate' ? mod.met === false : a.pick === 'vigorous' ? vig.met === false : exact === 1;
  return clash ? { pa: null, why: 'inconsistent' } : { pa: said, why: null };
}
export const paFrom = a => activityAnswer(a).pa;
export const ecrf = ({ sex, age, waistCm, rhr, pa }) => { const e = FIT_EQ[sex]; return e.c - e.age * age - e.waist * waistCm - e.rhr * rhr + e.pa * pa; };
/** Nearest reference band (js/fitnessage.js nearestBand). */
export const nearestBand = faNearestBand;
/**
 * @param a { sex, age (completed years on test day), waistCm, waistProtocol, rhr, rhrProtocol: 'seated-rest' required,
 *            activity: answers for paFrom, date, pregnant }
 */
export function fitnessAge(a = {}, ctx = {}) {
  const R = f => resultOf(FIT_METHOD, FIT_VERSION, { units: 'band', sampleDate: a.date || null, ...f });
  if (ctx.hidden) return R({ status: 'hidden', reason: 'hidden-by-client' });
  const need = [];
  if (a.sex !== 'male' && a.sex !== 'female') need.push('sex');
  if (!Number.isInteger(a.age)) need.push('age');
  if (!(fin(a.waistCm) && a.waistCm >= 50 && a.waistCm <= 200)) need.push('waist');
  if (!(fin(a.rhr) && a.rhr >= 30 && a.rhr <= 130)) need.push('rhr');
  const pa = paFrom(a.activity); if (pa === null) need.push('activity');
  // Sex alone (known from sign-up) is not progress: with no answers yet it is "not estimated", never "1 of 5".
  const answered = ['age', 'waist', 'rhr', 'activity'].filter(k => !need.includes(k)).length;
  if (need.length === 5 || answered === 0) return R({ status: 'no-data', reason: 'no-inputs', coverage: { have: 0, need: 5, missing: need }, action: { id: 'check-fitness', label: 'Check fitness' } });
  if (need.length) return R({ status: 'partial', reason: `missing:${need[0]}`, coverage: { have: 5 - need.length, need: 5, missing: need }, action: { id: 'check-fitness', label: 'Check fitness', input: need[0] } });
  if (a.rhrProtocol !== 'seated-rest') return R({ status: 'needs-confirmation', reason: 'rhr-protocol', action: { id: 'check-fitness', label: 'Measure resting pulse seated' } });
  if (a.pregnant) return R({ status: 'ineligible', reason: 'pregnancy' });
  if (a.age < FIT_AGE_MIN) return R({ status: 'ineligible', reason: 'under-20' });
  const v = ecrf({ ...a, pa });
  const band = a.age > FIT_AGE_MAX ? null : nearestBand(v, a.sex);
  return R({ status: 'ready', value: v, units: 'mL/kg/min', coverage: { have: 5, need: 5, missing: [] }, detail: { ecrf: v, pa, band, age: a.age,
    outsideOutcomeAges: a.age < 30 || a.age > 74, sexReference: a.sex }, explain: 'An estimate of aerobic fitness compared with healthy Norwegian adults. It is not a medical test.',
    action: { id: 'check-fitness', label: 'Retest fitness' } });
}

/* ----------------------------------------------------------- Metabolic Health ----------------------------------------------------------- */
// [P] Harmonised criteria, Alberti et al. 2009 Circulation doi:10.1161/CIRCULATIONAHA.109.192644 Tables 1–2; waist
// references IDF consensus. Each criterion is 'flagged', 'clear' or 'unknown' — classified in the ORIGINAL lab unit.
export const MET_METHOD = 'harmonised-2009-five-checks', MET_VERSION = 'v1';
// 25 Dec 2026 (Pakistan and UAE fit): which waist reference the form STARTS on. The list began at "Not sure" for
// everyone, and with no reference the waist check stays unknown. For a member who chose Pakistan at sign-up
// (profile.shopsIn 'pk') the form now starts on South Asian, the IDF reference for that population (WAIST_REF below),
// and says so beside the list. [J] The country is a starting point for the form, not a statement about the member:
// nothing is counted until she saves the form, and a saved answer (including "Not sure") is never replaced. The UAE
// gets no starting choice: people living there come from many populations.
/** 'south-asian' | '' : the reference the form opens on when none has been saved. saved: S.lg.metab (or undefined). */
export const waistRefStart = (saved, profile = {}) => (saved && 'region' in saved ? '' : profile?.shopsIn === 'pk' ? 'south-asian' : '');
export const WAIST_REF = Object.freeze({ 'south-asian': { male: 90, female: 80, source: 'IDF South Asian' }, 'middle-east': { male: 94, female: 80, source: 'IDF Eastern Mediterranean and Middle East (interim)' } });
export const MET_CRITERIA = Object.freeze(['waist', 'tg', 'hdl', 'bp', 'glucose']);
export const MET_LABEL = Object.freeze({ waist: 'Waist', tg: 'Triglycerides', hdl: 'HDL cholesterol', bp: 'Blood pressure', glucose: 'Fasting glucose' });
const TH = { tg: { 'mg/dL': 150, 'mmol/L': 1.7 }, glucose: { 'mg/dL': 100, 'mmol/L': 5.6 }, hdl: { male: { 'mg/dL': 40, 'mmol/L': 1.0 }, female: { 'mg/dL': 50, 'mmol/L': 1.3 } } };
/** treat: true = confirmed specific treatment, false = confirmed none, anything else = unknown. */
function crit(measured, flaggedByValue, treat) {
  if (treat === true) return { status: 'flagged', by: 'treatment' };
  if (measured === null) return { status: 'unknown', by: 'missing' };
  if (flaggedByValue) return { status: 'flagged', by: 'value' };
  return treat === false ? { status: 'clear', by: 'value' } : { status: 'unknown', by: 'treatment-unknown' };
}
const labOf = r => (r && fin(r.value) && r.unit ? r : null);
/**
 * @param m { sex, age, pregnant, region: 'south-asian'|'middle-east'|null, waistCm, tg:{value,unit}, hdl:{value,unit},
 *            glucose:{value,unit,fasting:true}, bp:{sys,dia,setting:'clinic'|'home-protocol'}, treat:{tg,hdl,bp,glucose}, dates }
 */
export function metabolicHealth(m = {}, ctx = {}) {
  const R = f => resultOf(MET_METHOD, MET_VERSION, { units: 'criteria', ...f });
  if (ctx.hidden) return R({ status: 'hidden', reason: 'hidden-by-client' });
  const t = m.treat || {}, out = {};
  // Waist: needs a confirmed reference; region unknown → unknown.
  const wref = WAIST_REF[m.region]?.[m.sex];
  out.waist = !fin(m.waistCm) ? { status: 'unknown', by: 'missing' } : wref == null ? { status: 'unknown', by: 'reference-unknown' } : { status: m.waistCm >= wref ? 'flagged' : 'clear', by: 'value', ref: wref };
  const tg = labOf(m.tg), hdl = labOf(m.hdl), gl = labOf(m.glucose);
  const thr = (r, tab) => (r && tab[r.unit] != null ? tab[r.unit] : null);
  const tgT = thr(tg, TH.tg); out.tg = crit(tgT == null ? null : tg.value, tgT != null && tg.value >= tgT, t.tg);
  const hdT = m.sex === 'male' || m.sex === 'female' ? thr(hdl, TH.hdl[m.sex]) : null; out.hdl = crit(hdT == null ? null : hdl.value, hdT != null && hdl.value < hdT, t.hdl);
  const glOk = gl && gl.fasting === true, glT = glOk ? thr(gl, TH.glucose) : null; out.glucose = crit(glT == null ? null : gl.value, glT != null && gl.value >= glT, t.glucose);
  // Blood pressure: either arm flags; clearing needs both arms below and a valid setting.
  const b = m.bp || {}, okSet = b.setting === 'clinic' || b.setting === 'home-protocol';
  const sys = okSet && fin(b.sys) ? b.sys : null, dia = okSet && fin(b.dia) ? b.dia : null;
  if (t.bp === true) out.bp = { status: 'flagged', by: 'treatment' };
  else if ((sys !== null && sys >= 130) || (dia !== null && dia >= 85)) out.bp = { status: 'flagged', by: 'value' };
  else if (sys === null || dia === null) out.bp = { status: 'unknown', by: 'missing' };
  else out.bp = t.bp === false ? { status: 'clear', by: 'value' } : { status: 'unknown', by: 'treatment-unknown' };
  // After a birth the app does not judge blood pressure (bpSafety below), so the list may not tick it "clear" either (30 Dec 2026).
  if (m.postpartum && out.bp.by === 'value') out.bp = { status: 'unknown', by: 'after-birth' };
  const k = MET_CRITERIA.filter(c => out[c].status === 'flagged').length, n = MET_CRITERIA.filter(c => out[c].status !== 'unknown').length;
  const gaps = MET_CRITERIA.filter(c => out[c].status === 'unknown' && out[c].by !== 'after-birth'); // nothing to add there
  if (!(m.age >= 18)) return R({ status: 'ineligible', reason: 'adult-only', detail: { criteria: out } });
  if (m.pregnant) return R({ status: 'ineligible', reason: 'pregnancy', detail: { criteria: out } });
  // 28 Dec 2026: a saved result that only waits for the medicine answer is not "no data".
  if (n === 0 && gaps.some(c => out[c].by === 'treatment-unknown')) return R({ status: 'needs-confirmation', reason: 'medicine', value: null, coverage: { have: 0, need: 5, missing: gaps }, detail: { criteria: out, k, n }, action: { id: 'add-results', label: 'Answer one question' } });
  if (n === 0) return R({ status: 'no-data', reason: 'no-inputs', value: null, coverage: { have: 0, need: 5, missing: gaps }, detail: { criteria: out, k, n }, action: { id: 'add-results', label: 'Add your results' } });
  const review = k >= 3;
  const label = n < 5 ? `${n} of 5 checked · ${k} flagged` : `${k} of 5 flagged`;
  return R({ status: n < 5 ? 'partial' : 'ready', value: k, units: 'flagged of 5', coverage: { have: n, need: 5, missing: gaps }, detail: { criteria: out, k, n, label, review },
    explain: 'Five checks doctors use to look at metabolic health together. Not a diagnosis.',
    action: review ? { id: 'clinician-review', label: 'Prepare for my clinician' } : gaps.length ? { id: 'add-input', label: `Add ${MET_LABEL[gaps[0]]}`, input: gaps[0] } : { id: 'review-blood', label: 'Review blood results' } });
}

/* ----------------------------------------------------------- Recovery Health ----------------------------------------------------------- */
// [Q] Weekly self-report score: four 1–7 answers (1 best), each 25%; component = 100 × (7 − r) / 6; day = mean of four;
// week = mean of complete days over the last 7 wake dates, rounded ONCE; ≥3 distinct complete days. Supported in
// principle by Saw et al. 2016 BJSM doi:10.1136/bjsports-2015-094758 (self-report monitoring); the weights, minimum
// and bands are QK hypotheses, not validated. One-tap proxies (js/readyone.js isEstimate) never count.
export const REC_METHOD = 'qk-weekly-self-report', REC_VERSION = 'v1';
export const REC_KEYS = Object.freeze(['sleepQ', 'fatigue', 'stress', 'soreness']);
const okAnswer = x => Number.isInteger(x) && x >= 1 && x <= 7;
export const dayScore = r => REC_KEYS.reduce((s, k) => s + 100 * (7 - r[k]) / 6, 0) / 4;
/**
 * @param list readiness entries { at, sleepQ, fatigue, stress, soreness, est?, source?, wake?:'YYYY-MM-DD', deleted? }
 * @param opts { today:'YYYY-MM-DD', tz, isEstimate(r) }
 */
export function recoveryHealth(list = [], { today, tz = 'Asia/Karachi', isEstimate = r => !!r?.est, hidden = false } = {}) {
  const R = f => resultOf(REC_METHOD, REC_VERSION, { units: '0–100', ...f });
  if (hidden) return R({ status: 'hidden', reason: 'hidden-by-client' });
  const from = addDays(today, -6), byDay = new Map();
  for (const r of list) {
    if (!r || r.deleted || r.demo || isEstimate(r) || r.derived) continue;
    if (!REC_KEYS.every(k => okAnswer(r[k]))) continue;
    const w = r.wake || localDate(r.at, tz); if (!w || w < from || w > today) continue;
    const prev = byDay.get(w); if (!prev || (r.at || 0) >= (prev.at || 0)) byDay.set(w, r); // latest complete answer per wake date
  }
  const days = [...byDay.entries()].sort(([a], [b]) => (a < b ? -1 : 1));
  const window = { from, to: today };
  if (days.length < 3) return R({ status: days.length ? 'partial' : 'no-data', reason: 'fewer-than-3-days', window, coverage: { have: days.length, need: 3, of: 7 },
    detail: { label: `${days.length} of 3 check-ins` }, action: { id: 'check-in', label: 'Do today\'s check-in' } });
  // 21 Dec 2026 (simulation finding): computed from whole-number answer sums, so a week whose true mean is exactly x.5
  // rounds up every time. Summing fractions like 83.333… drifted either side of .5 and changed the rounded week.
  const n = days.length, total = days.reduce((t, [, r]) => t + REC_KEYS.reduce((x, k) => x + r[k], 0), 0);
  const mean = (100 * (28 * n - total)) / (24 * n), score = Math.round(mean);
  const comp = Object.fromEntries(REC_KEYS.map(k => [k, days.reduce((s, [, r]) => s + 100 * (7 - r[k]) / 6, 0) / days.length]));
  const band = score >= 75 ? 'Feeling well' : score >= 50 ? 'Mixed week' : 'Recovery needs attention'; // [Q] neutral summaries
  return R({ status: 'ready', value: score, window, coverage: { have: days.length, need: 3, of: 7 }, sources: days.map(([w, r]) => ({ wake: w, at: r.at })),
    detail: { unrounded: mean, components: comp, band, label: `7-day check-ins · ${days.length} of 7 days` },
    explain: 'How you said you felt this week. A coaching summary, not a medical test.', action: { id: 'plan-tonight', label: 'Plan tonight' } });
}

/**
 * QK decision 22 Dec 2026: "compared with your usual" beside the weekly number. This week's unrounded mean against the
 * mean of up to four earlier, non-overlapping weeks that each had a weekly result. Needs two such weeks, else
 * "learning". ±5 points is QK's line for "higher/lower than usual" [Q]; smaller differences read "about your usual".
 */
export function recoveryVsUsual(list = [], { today, tz = 'Asia/Karachi', isEstimate = r => !!r?.est } = {}) {
  const now = recoveryHealth(list, { today, tz, isEstimate }); if (now.status !== 'ready') return null;
  const prev = [7, 14, 21, 28].map(o => recoveryHealth(list, { today: addDays(today, -o), tz, isEstimate })).filter(r => r.status === 'ready').map(r => r.detail.unrounded);
  if (prev.length < 2) return { id: 'learning', label: 'Learning your usual week', weeks: prev.length };
  const usual = prev.reduce((a, b) => a + b, 0) / prev.length, d = now.detail.unrounded - usual;
  return { id: d >= 5 ? 'higher' : d <= -5 ? 'lower' : 'about', label: d >= 5 ? 'Better than your usual week' : d <= -5 ? 'Lower than your usual week' : 'About your usual week', usual: Math.round(usual), weeks: prev.length };
}

/* ------------------------------------------- blood pressure: immediate safety, apart from the count ------------------------------------------- */
// 25 Dec 2026 (Digital Twin brief 07.02). The metabolic count above only asks "is this reading 130/85 or more?", so a
// reading of 195/125 got the same routine next step as 132/86. This is a separate safety reading of the same numbers.
//   Line:      systolic 180 or more, OR diastolic 120 or more, each on its own (NICE NG136, section 1.5: 180/120 mmHg
//              or higher needs same-day assessment; American Heart Association: higher than 180 and/or higher than 120
//              is a hypertensive crisis). The app uses "or more", the earlier of the two.
//   Symptoms:  with chest pain, shortness of breath, back pain, numbness or weakness, a change in vision or difficulty
//              speaking it is an emergency (AHA): call an ambulance. Without them: rest, measure again, and contact
//              a doctor the same day if it is still that high.
//   Who:       adults only. In pregnancy, after a birth and under 18 the limits are different, so the app reads no
//              tier at all and gives the plain "contact your clinician" route. [clinician queue: rule for these groups]
//   Time:      a reading with no date, or older than BP_RECENT_DAYS [J], is worded with its date and never as
//              something happening now. Where it was measured does not switch the safety reading off.
//   Units:     mmHg only. Numbers that cannot be a reading in mmHg (for example kPa) are not interpreted.
export const BP_SEVERE = Object.freeze({ sys: 180, dia: 120 });
const daysBetween = (a, b) => { const x = Date.parse(`${a}T12:00:00Z`), y = Date.parse(`${b}T12:00:00Z`); return Number.isFinite(x) && Number.isFinite(y) ? Math.round((y - x) / 864e5) : null; };
export const BP_RECENT_DAYS = 7;
export const BP_SYMPTOMS = 'chest pain, shortness of breath, back pain, numbness or weakness, a change in vision or trouble speaking';
const AMBULANCE = 'call an ambulance (998 in the UAE, 1122 in Pakistan)';
/**
 * @param bp   { sys, dia, setting, date:'YYYY-MM-DD'|null, symptoms: true|false|null, symptomsDay: the day "Yes" was tapped, if known }
 * @param who  { today:'YYYY-MM-DD', pregnant, postpartum, minor }
 * @returns { tier: 'none'|'unreadable'|'clinician'|'severe'|'emergency', hold: boolean, recent, ask, text, by }
 *   hold: exercise promotion closes (js/lg-model.js syncBpUrgent). ask: the symptom question has no answer yet.
 */
export function bpSafety(bp = {}, who = {}) {
  const b = bp || {}, none = { tier: 'none', hold: false, recent: null, ask: false, text: null, by: null };
  if (b.sys == null && b.dia == null) return none;
  const sys = fin(b.sys) ? b.sys : null, dia = fin(b.dia) ? b.dia : null;
  const typed = (b.sys != null && sys === null) || (b.dia != null && dia === null); // something was entered that is not a number
  const okNum = !typed && (sys === null || (sys >= 50 && sys <= 300)) && (dia === null || (dia >= 20 && dia <= 200)) && (sys === null || dia === null || dia < sys) && (sys !== null || dia !== null);
  if (!okNum) return { ...none, tier: 'unreadable', by: 'numbers', text: 'This blood pressure reading cannot be read. Enter the two numbers from the cuff in mmHg, the top one first.' };
  if (who.pregnant || who.postpartum || who.minor) return { ...none, tier: 'clinician', by: who.minor ? 'under-18' : who.pregnant ? 'pregnancy' : 'postpartum',
    text: `The app does not judge blood pressure ${who.minor ? 'under 18' : who.pregnant ? 'in pregnancy' : 'after a birth'}: the limits are different. Contact your ${who.minor ? 'doctor' : 'doctor or midwife'} about this reading. If you feel very unwell, ${AMBULANCE}.` };
  const high = (sys !== null && sys >= BP_SEVERE.sys) || (dia !== null && dia >= BP_SEVERE.dia);
  if (!high) return none;
  const by = sys !== null && sys >= BP_SEVERE.sys && dia !== null && dia >= BP_SEVERE.dia ? 'both' : sys !== null && sys >= BP_SEVERE.sys ? 'systolic' : 'diastolic';
  const age = b.date && who.today ? daysBetween(b.date, who.today) : null, recent = age !== null && age >= -1 && age <= BP_RECENT_DAYS; // -1: a date one day ahead is a time-zone edge, not the future
  const cuff = b.setting === 'clinic' || b.setting === 'home-protocol' ? '' : ' Use an upper-arm cuff, seated, with your arm supported.';
  // 26 Dec 2026: "I have symptoms now" is about today, however old the reading is. A "Yes" with no day of its own only counts with a recent reading.
  const said = b.symptoms === true && b.symptomsDay && who.today ? daysBetween(b.symptomsDay, who.today) : null, saidNow = said !== null && said >= -1 && said <= BP_RECENT_DAYS;
  if (!recent && !saidNow) return { tier: 'severe', hold: true, recent: false, ask: false, by,
    text: `${b.date ? `This reading is from ${b.date}` : 'This reading has no date'}, and it is very high. The app cannot tell whether it is how you are now. Measure again today.${cuff} If it is still 180 or more on top, or 120 or more on the bottom, contact a doctor today. If you have ${BP_SYMPTOMS}, ${AMBULANCE}.` };
  if (b.symptoms === true) return { tier: 'emergency', hold: true, recent: true, ask: false, by,
    text: `Call an ambulance now (998 in the UAE, 1122 in Pakistan). A reading this high with ${BP_SYMPTOMS} is an emergency. Do not exercise, and do not wait to see if it settles.` };
  return { tier: 'severe', hold: true, recent: true, ask: b.symptoms !== false, by,
    text: `This reading is very high. Sit quietly for five minutes and measure again.${cuff} If it is still 180 or more on top, or 120 or more on the bottom, contact a doctor today. Do not exercise until a doctor has seen it. If you have ${BP_SYMPTOMS}, ${AMBULANCE}.` };
}

/* ---------------------------------------------------- decision: one next action ---------------------------------------------------- */
/** One safe next action from the four results and the safety context. Safety first; then the first useful action. */
export function nextAction({ bio, fit, met, rec, safety = {} } = {}) {
  if (safety.bp) return { id: 'urgent', label: safety.bp.tier === 'emergency' ? 'Call an ambulance now' : 'See what to do about this reading', why: 'A very high blood pressure reading comes first.', source: 'bp', ...(safety.bp.tier === 'emergency' ? { go: 'help' } : {}), suppressReassurance: true }; // 26 Dec 2026 (audit T01): the emergency action opens Help now, where the call links are, never a form; // 25 Dec 2026: a very high blood pressure reading is never the routine next step
  if (safety.urgent) return { id: 'urgent', label: 'See what to do now', why: 'An urgent result or symptom comes first.', suppressReassurance: true };
  if (safety.exertionalSymptom) return { id: 'urgent', label: 'Get checked before exercising', why: 'Chest discomfort or fainting with exercise needs urgent advice.', suppressReassurance: true };
  if (bio?.status === 'urgent-hold') return { id: 'urgent', label: 'See what to do about this result', why: 'A result needs attention first.', suppressReassurance: true };
  if (met?.detail?.review) return { ...met.action, why: `${met.detail.k} of 5 metabolic checks are flagged.` };
  for (const r of [bio, fit, rec, met]) if (r?.action && ['partial', 'needs-confirmation', 'no-data'].includes(r.status)) return { ...r.action, why: r.reason };
  return rec?.action ? { ...rec.action, why: 'Keep your weekly check-ins going.' } : { id: 'none', label: 'Nothing needed today', why: null };
}
