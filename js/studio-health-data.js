// QK Studio, health · brain · rehab (20 Dec 2026, QK Wellness Lab brief §07–§10): the pure readers behind the Studio
// panels in js/studio-health.js. No DOM, no storage writes, no clock of its own (pass `now`). Every figure comes from
// a record the person saved; a missing record stays missing (null), never 0 and never "healthy".
// Tests: tests/studio-health.test.mjs.
import { historyOf } from './health-record.js';
import { checkinDays } from './rehab.js';
import { show, marker, toSI, validEntry, rangeFor, whereIn, dayKey, usableLog, conflictsIn, safetyAlerts, resultContext } from './bloods.js';
import { localDay, addDay, sleepDays } from './daily-inputs.js';

const DAY = 864e5;
const fin = v => typeof v === 'number' && Number.isFinite(v);

/* ---------------- Rehab ---------------- */

/**
 * Plan completion, one record for both figures ("9 of 12 sessions" and "75% of plan" must never disagree).
 * done: check-in days since the plan started (js/rehab.js checkinDays: one per calendar day, so tapping three times
 * can't count three sessions). total: the plan's sessions at its minimum pace, Σ phase.minWeeks × sessions a week [J].
 * total is null when any phase has no minimum length (surgeon-timed or criteria-only phases): then only the count
 * is shown and no percentage. This is completion only. It never measures healing and never moves a phase.
 */
export function rehabProgress(plan, cond) {
  const perWeek = Number.isInteger(plan?.sessionsPerWeek) && plan.sessionsPerWeek > 0 ? plan.sessionsPerWeek : 3;
  const done = checkinDays(plan?.checkins || [], fin(plan?.startedAt) ? plan.startedAt : 0).length;
  const phases = Array.isArray(cond?.phases) ? cond.phases : [];
  const weeks = phases.length && phases.every(p => Number.isInteger(p.minWeeks) && p.minWeeks > 0) ? phases.reduce((a, p) => a + p.minWeeks, 0) : null;
  const total = weeks && !plan?.postOp ? weeks * perWeek : null;
  const pct = total ? Math.min(100, Math.round(done / total * 100)) : null;
  return Object.freeze({ done, total, pct, perWeek, weeks, completionOnly: true });
}

const SIDE = { L: 'Left', R: 'Right' };
/** Where and when: { side 'Left'|'Right'|null, region, title, phase (1-based), phases, phaseName, week }. */
export function rehabWhere(plan, cond, now = Date.now()) {
  const side = SIDE[plan?.injured] || null, phases = cond?.phases || [];
  const i = Math.max(0, Math.min(phases.length - 1, plan?.phase | 0));
  const region = /hamstring/i.test(cond?.id || '') ? 'hamstring' : String(cond?.area || 'Injury').toLowerCase();
  const since = fin(plan?.phaseStartedAt) ? plan.phaseStartedAt : fin(plan?.startedAt) ? plan.startedAt : null;
  const week = since != null && now >= since ? Math.floor((now - since) / (7 * DAY)) + 1 : null;
  const title = side ? `${side} ${region}` : region.charAt(0).toUpperCase() + region.slice(1);
  return { side, region, title, phase: phases.length ? i + 1 : null, phases: phases.length, phaseName: phases[i]?.name || null, week };
}

/** Where a symptom can be placed, by plan. Hamstring plans get the three tappable points on the illustration. */
export function symptomSpots(cond) {
  if (/hamstring/i.test(cond?.id || '')) return [
    { id: 'upper', label: 'Upper hamstring', x: 43, y: 24 }, { id: 'middle', label: 'Middle hamstring', x: 54, y: 36.5 }, { id: 'lower', label: 'Lower hamstring, near the knee', x: 68, y: 48 },
  ];
  const by = {
    Knee: ['Front of the knee', 'Inner side of the knee', 'Outer side of the knee', 'Back of the knee'],
    Thigh: ['Front of the thigh', 'Back of the thigh', 'Inner thigh', 'Outer thigh'],
    'Ankle & foot': ['Front of the ankle', 'Inner ankle', 'Outer ankle', 'Heel', 'Sole of the foot'],
    Shoulder: ['Front of the shoulder', 'Top of the shoulder', 'Back of the shoulder', 'Upper arm'],
    'Lower back': ['Middle of the lower back', 'One side of the lower back', 'Buttock'],
  }[cond?.area];
  return (by || [cond?.area || 'The injured area']).map((label, k) => ({ id: 'spot' + k, label }));
}

export const SYMPTOM_CONTEXT = Object.freeze(['At rest', 'Walking', 'Stairs', 'During exercise', 'After exercise', 'Sitting', 'Waking up']);
export const SYMPTOM_TIME = Object.freeze(['Now', 'Earlier today', 'Yesterday']);
const SCALE10 = v => Number.isInteger(v) && v >= 0 && v <= 10;

/**
 * Check a symptom entry. Every field is confirmed by the person; nothing is guessed. Returns { ok, entry } or
 * { ok: false, why }. An entry describes what the person felt; it is not a diagnosis and never changes the plan.
 */
export function symptomEntry({ side, spot, spotLabel, pain, soreness, context, time } = {}, cond, now = Date.now()) {
  const spots = symptomSpots(cond), s = spots.find(x => x.id === spot);
  if (!['L', 'R'].includes(side)) return { ok: false, why: 'Choose the side.' };
  if (!s) return { ok: false, why: 'Choose where you feel it.' };
  if (!SCALE10(pain)) return { ok: false, why: 'Choose a pain number from 0 to 10.' };
  if (!SCALE10(soreness)) return { ok: false, why: 'Choose a soreness number from 0 to 10.' };
  if (!SYMPTOM_CONTEXT.includes(context)) return { ok: false, why: 'Choose when you feel it.' };
  if (!SYMPTOM_TIME.includes(time)) return { ok: false, why: 'Choose the time.' };
  const at = time === 'Yesterday' ? now - DAY : now;
  return { ok: true, entry: { at, logged: now, side, spot, label: spotLabel || s.label, pain, soreness, context, time } };
}
/** Correct a saved entry: the old values are kept beside it (what was changed and when), never silently replaced. */
export function correctSymptom(list = [], i, patch = {}, cond, now = Date.now()) {
  const old = list[i]; if (!old) return { ok: false, why: 'That entry is no longer here.' };
  const r = symptomEntry({ side: old.side, spot: old.spot, pain: old.pain, soreness: old.soreness, context: old.context, time: old.time, ...patch }, cond, old.logged || now);
  if (!r.ok) return r;
  const was = { side: old.side, spot: old.spot, label: old.label, pain: old.pain, soreness: old.soreness, context: old.context, time: old.time };
  const next = [...list]; next[i] = { ...r.entry, at: old.at, logged: old.logged, edited: now, was: [...(old.was || []), { ...was, until: now }] };
  return { ok: true, list: next };
}

/**
 * Knee bend for the card: the latest knee-flexion reading on the injured side, with who measured it. A clinician's
 * value and a phone estimate are labelled differently. No reading → null (no angle is drawn or written).
 */
export function kneeReading(plan) {
  const side = plan?.injured === 'L' || plan?.injured === 'R' ? plan.injured : null;
  const rows = [...(plan?.tests || [])].filter(t => t?.test === 'kneeFlexion').sort((a, b) => (b.at || 0) - (a.at || 0));
  for (const t of rows) {
    const v = side ? (fin(t[side]) ? t[side] : t.side === side && fin(t.value) ? t.value : null) : fin(t.value) ? t.value : null;
    if (v == null) continue;
    const m = t.method || 'camera';
    const source = m === 'clinician' ? `Recorded by a clinician${t.by ? ` (${t.by})` : ''}` : m === 'entered' ? 'Typed in by you' : 'Phone estimate (about)';
    return { value: Math.round(v), at: t.at || null, method: m, clinician: m === 'clinician', source };
  }
  return null;
}

/** The knee motion illustration: bend in degrees at time t ∈ [0, 1] (kit leg4d curve, 12° → 76° → 12°). Illustrative. */
export const illustrativeBend = t => 12 + 64 * (0.5 - 0.5 * Math.cos(2 * Math.PI * (((t % 1) + 1) % 1)));

/* ---------------- Brain ---------------- */

export const FOCUS_MAX = 10;
/** Today's self-rated focus (0–10). Only today can be set or changed; a bad value changes nothing. */
export function setFocus(log = [], v, now = Date.now()) {
  if (!Number.isInteger(v) || v < 0 || v > FOCUS_MAX) return [...log];
  const k = localDay(now), list = [...log], i = list.findIndex(e => e.day === k);
  if (i >= 0) list[i] = { ...list[i], v, edited: now }; else list.push({ day: k, at: now, v });
  return list.sort((a, b) => a.day.localeCompare(b.day)).slice(-400);
}
export const focusOn = (log = [], day) => { const e = (log || []).find(x => x.day === day); return e && Number.isInteger(e.v) && e.v >= 0 && e.v <= FOCUS_MAX ? e.v : null; };

const ENERGY_WORD = { 1: 'Low', 2: 'Steady', 3: 'High' };
/**
 * Seven wake days ending `end` (default today), oldest first. Each figure keeps its own unit and source:
 * focus 0–10 (you rated), energy Low/Steady/High (you rated), sleep hours (the one sleep resolver). A day with no
 * entry has null there: a gap in the chart, never 0. No combined score is made.
 */
export function brainWeek(S, { now = Date.now(), end = localDay(now) } = {}) {
  const from = addDay(end, -6), sleep = new Map(sleepDays(S, { now, from, to: end }).map(d => [d.day, d]));
  const mood = new Map((S?.moodLog || []).map(e => [e.day, e]));
  return Array.from({ length: 7 }, (_, j) => {
    const day = addDay(from, j), m = mood.get(day), sl = sleep.get(day), e = Number.isInteger(m?.energy) && ENERGY_WORD[m.energy] ? m.energy : null;
    return { day, focus: focusOn(S?.brainCheck?.focus, day), energy: e, energyWord: e ? ENERGY_WORD[e] : null,
      sleepH: sl?.h ?? null, sleepSrc: sl ? sl.src : null, sleepRecH: sl?.recordedH ?? null, sleepRepH: sl?.reportedH ?? null,
      sleepFrom: sl?.source ?? null, future: day > localDay(now) };
  });
}
/**
 * The sleep tile (21 Dec 2026, QK 4.7 brief B1-5). Before this, the tile said "Last night" over whatever the latest
 * saved night in the week was, so a night three days old read as last night, and a night the person corrected was
 * labelled "Recorded by your device". Now: the night is named by its wake date; "Last night" only when it woke today;
 * the source is one of three, never merged: recorded (device), reported (typed, no device night), corrected (the
 * person changed the device's figure, the device's figure kept beside it). Returns null when the week has no night.
 */
/* day: a chosen past day. Only the night that woke that day may stand beside that day's figures (26 Dec 2026). */
export function sleepTile(week, { now = Date.now(), day = null } = {}) {
  const d = [...(week || [])].reverse().find(x => x.sleepH != null && (!day || x.day === day)); if (!d) return null;
  const today = localDay(now), ago = Math.round((Date.parse(today + 'T00:00:00Z') - Date.parse(d.day + 'T00:00:00Z')) / 864e5);
  const src = d.sleepSrc === 'corrected' ? 'corrected' : d.sleepSrc === 'reported' ? 'reported' : 'recorded';
  const by = src === 'corrected' ? 'Corrected by you' : src === 'reported' ? 'You reported' : `Recorded by your device${d.sleepFrom ? ` (${d.sleepFrom})` : ''}`;
  const also = src === 'corrected' && d.sleepRecH != null ? `The device recorded ${hm(d.sleepRecH)}.`
    : src === 'recorded' && d.sleepRepH != null && Math.abs(d.sleepRepH - d.sleepH) >= 1 / 60 ? `You typed ${hm(d.sleepRepH)}; the device's figure is used.` : '';
  return { day: d.day, h: d.sleepH, src, ago, latest: ago === 0, title: ago === 0 ? 'Last night' : day ? 'Sleep that night' : 'Latest night saved', by, also };
}
/** The lab's own limits in the unit beside the result. They are stored converted (js/bloods.js readResult), and were printed
 *  that way: haemoglobin 14.6 g/dL stood next to "130–170" (28 Dec 2026). */
const labRange = (m, e, r) => { const u = e.unit || m.units[0], f = x => show(m, u, x); return `${r.lo != null && r.hi != null ? `${f(r.lo)}–${f(r.hi)}` : r.hi != null ? `up to ${f(r.hi)}` : `${f(r.lo)} and above`} (your lab)`; };
/** Hours and minutes for a sleep figure: 7.5 → "7 h 30 min". */
export const hm = h => { if (!fin(h)) return null; const m = Math.round(h * 60); return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`; };

/* ---------------- Bloods ---------------- */

const STALE_DAYS = 365; // [J] a result older than a year is shown with its date and "older than a year", never as current
/** Body regions for the body view. Words describe the TEST, never the organ's condition. */
export const BLOOD_REGIONS = Object.freeze([
  { id: 'heart', label: 'Heart and blood vessels', about: 'Cholesterol and blood fats. These are linked to heart and blood-vessel health; they do not measure how the heart works.', ids: ['chol', 'ldl', 'hdl', 'nonhdl', 'tg', 'apob'], short: 'Heart', x: 57, y: 24 },
  { id: 'liver', label: 'Liver tests', about: 'Enzymes and proteins often included in liver tests. A change can have several causes.', ids: ['alt', 'ast', 'alp', 'ggt', 'bili', 'albumin', 'tprot'], short: 'Liver', x: 46, y: 30 },
  { id: 'kidney', label: 'Kidney tests', about: 'Filtration estimates and waste products. Other tests and your history add context.', ids: ['creat', 'egfr', 'urea', 'bun', 'urate'], short: 'Kidneys', x: 60, y: 36 },
  { id: 'sugar', label: 'Blood sugar', about: 'A view of blood sugar. HbA1c reflects recent months; it does not measure how the pancreas works.', ids: ['hba1c', 'glucose', 'rglucose', 'insulin', 'finsulin', 'rinsulin'], short: 'Blood sugar', x: 55, y: 33 },
  { id: 'blood', label: 'Blood count and iron', about: 'Counts of blood cells and iron stores.', ids: ['hb', 'wbc', 'rbc', 'hct', 'mcv', 'mch', 'mchc', 'rdw', 'plt', 'neut', 'lymph', 'lymphpct', 'ferritin', 'iron', 'tibc', 'tsat', 'transferrin'], short: 'Blood count', x: 24, y: 33 },
  { id: 'thyroid', label: 'Thyroid tests', about: 'Thyroid hormone tests.', ids: ['tsh', 'ft4', 'ft3'], short: 'Thyroid', x: 50, y: 14 },
]);
// 22 Dec 2026 (one-phone brief §4): 68 tests are defined but only 41 had a place on this screen. These groups have no
// spot on the body picture (they are not one organ), so they are lists only. OTHER catches any test that is in no
// group, so a saved result can never be left without a visible home.
export const BLOOD_LISTS = Object.freeze([
  { id: 'vitamins', label: 'Vitamins and minerals', about: 'Vitamin and mineral levels in the blood.', ids: ['vitd', 'b12', 'folate', 'mg', 'zinc', 'omega3'], list: true },
  { id: 'salts', label: 'Salts and minerals', about: 'Salts (electrolytes) and bone minerals measured in the blood.', ids: ['na', 'k', 'cl', 'bicarb', 'ca', 'phos'], list: true },
  { id: 'inflammation', label: 'Inflammation and muscle', about: 'Markers that can rise with inflammation or after hard exercise. A change can have several causes.', ids: ['crp', 'hscrp', 'ck'], list: true },
  { id: 'hormones', label: 'Hormones', about: 'Hormone tests. Many depend on the time of day or the day of the cycle they were taken.', ids: ['testo', 'ftesto', 'shbg', 'e2', 'progesterone', 'lh', 'fsh', 'amh', 'prolactin', 'cortisol', 'dheas'], list: true },
]);
export const OTHER_RESULTS = Object.freeze({ id: 'other', label: 'Other results', about: 'Saved results that belong to none of the groups above. They are listed as saved, not interpreted.', ids: [], list: true });
/** The group a test is shown under: a body region, a list, or 'other'. Every test has exactly one. */
export const homeOf = id => [...BLOOD_REGIONS, ...BLOOD_LISTS].find(g => g.ids.includes(id))?.id || OTHER_RESULTS.id;
export const LUNGS = Object.freeze({ id: 'lungs', label: 'Lungs', short: 'Lungs', x: 39, y: 23 });
const PULMONARY = new Set(['fev1', 'fvc', 'fev1fvc', 'pef', 'spirometry']);

/**
 * One saved result as the Studio shows it, or { ok: false, why } when it can't be shown as a number:
 * unit that doesn't match the saved value, unknown marker, future date. Qualifier, unit, the lab's reference text,
 * date and where it came from are all kept. "Confirmed by you" is separate from "Reviewed by a clinician".
 */
export function bloodRow(e, { now = Date.now(), sex } = {}) {
  if (!e || e.deleted || e.deletedAt || e.demo) return null;
  const m = marker(e.id);
  if (!m || !validEntry(e)) return { ok: false, id: e?.id || '', name: m?.name || String(e?.id || 'Result'), why: 'This result can\'t be read: check its number and unit against your report.' };
  if (!fin(e.at) || dayKey(e.at) > dayKey(now)) return { ok: false, id: e.id, name: m.name, why: 'The date on this result is in the future. Check it against your report.' };
  if (fin(e.value) && typeof e.unit === 'string' && e.unit) {
    const si = m.units.includes(e.unit) ? toSI(m, e.unit, e.value) : NaN;
    if (!Number.isFinite(si) || Math.abs(si - e.si) > Math.max(1e-9, Math.abs(e.si) * 1e-6))
      return { ok: false, id: e.id, name: m.name, date: dayKey(e.at), why: `The unit saved (${e.unit}) doesn't match this value. Check it against your report before reading it.` };
  }
  const q = ['', '<', '>', '<=', '>=', '≤', '≥'].includes(e.q ?? '') ? (e.q ?? '') : '';
  const r = rangeFor(e, sex), ref = e.refText ? String(e.refText) : r.source === 'lab' ? labRange(m, e, r) : null;
  const where = r.source === 'lab' && !q ? whereIn(e.si, r) : null; // a "<5" or ">90" is never placed against a range
  const stale = now - e.at > STALE_DAYS * DAY;
  return {
    ok: true, id: e.id, resultId: e.resultId || null, name: m.name, at: e.at, date: dayKey(e.at), value: fin(e.value) ? e.value : null, unit: e.unit || m.units[0], q,
    ref: ref || 'No reference range saved', refFromLab: !!ref, where, stale,
    confirmed: ['typed', 'report'].includes(e.via) && e.confirmed !== false ? (e.auto ? 'Read by the app' : 'Confirmed by you') : 'Not confirmed by you',
    clinician: e.clinicianReviewed === true ? 'Reviewed by a clinician' : 'Not reviewed by a clinician',
    source: (e.via === 'typed' ? 'Typed in by you' : e.via === 'report' ? (e.auto ? 'From your report' : 'From a report you checked') : 'Imported') + (e.edited ? ' · edited' : '') + (typeof e.source === 'string' && e.source.trim() ? ' · ' + e.source.trim() : ''),
  };
}

/**
 * The body view: 2–4 callouts from what was saved (regions with at least one readable result, most recent first,
 * at most 3) plus Lungs, which says "Lung function not assessed" when there is no pulmonary test. With nothing saved:
 * no callouts at all, only the way to add a report.
 */
export function bloodBody(bloods = [], { now = Date.now(), sex, ctx = {} } = {}) {
  // 22 Dec 2026 (one-phone brief §3): rows from real results only; the safety alerts and unresolved tests come from
  // every saved result, so nothing else on the screen can bury them.
  const stored = Array.isArray(bloods) ? bloods : [];
  const rows = usableLog(stored).map(e => bloodRow(e, { now, sex })).filter(Boolean);
  const good = rows.filter(r => r.ok), bad = rows.filter(r => !r.ok);
  const group = g => {
    const rs = good.filter(r => homeOf(r.id) === g.id).sort((a, b) => b.at - a.at);
    return { ...g, rows: rs, days: [...new Set(rs.map(r => r.date))].sort(), latest: rs[0]?.at ?? null, count: new Set(rs.map(r => r.id)).size };
  };
  // Body regions first (most recent first), then the list-only groups in a fixed order, then Other results.
  const regions = [...BLOOD_REGIONS.map(group).filter(g => g.rows.length).sort((a, b) => b.latest - a.latest), ...[...BLOOD_LISTS, OTHER_RESULTS].map(group).filter(g => g.rows.length)];
  const lungsTested = (Array.isArray(bloods) ? bloods : []).some(e => PULMONARY.has(e?.id) && !e.deleted);
  const callouts = regions.filter(g => !g.list).slice(0, 3).map(g => ({ id: g.id, label: g.short, x: g.x, y: g.y, words: `${g.count} test${g.count === 1 ? '' : 's'} saved` }));
  if (good.length) callouts.push({ id: 'lungs', label: LUNGS.label, x: LUNGS.x, y: LUNGS.y, words: lungsTested ? 'Lung test saved' : 'Lung function not assessed', notAssessed: !lungsTested });
  return { regions, callouts, unreadable: bad, total: good.length, lungsAssessed: lungsTested, alerts: safetyAlerts(stored, sex, ctx, now), unresolved: conflictsIn(stored) };
}

/** Records for one region on or before a report day (the time scrubber): the latest result of each test by then. */
export function regionAt(region, day) {
  const by = new Map();
  for (const r of region?.rows || []) if (r.date <= day && (!by.has(r.id) || by.get(r.id).at < r.at)) by.set(r.id, r);
  return [...by.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * The history behind one area of the body map (22 Dec 2026, one-phone brief §5: tap Heart → lipid trends, dates and
 * sources; tap Blood sugar → glucose and HbA1c history). Reads the shared record (js/health-record.js), so the dates,
 * sources and corrections here are the same ones the per-sample report shows.
 * @returns [{ id, name, direction, points: [record] }] one per test in the area that has a result, by name
 */
export function regionHistory(region, records = []) {
  const ids = [...new Set((region?.rows || []).map(r => r.id))];
  return ids.map(id => historyOf(records, id)).filter(h => h.points.length).sort((a, b) => a.name.localeCompare(b.name));
}
const WINDOW_DAYS = 28; // [J] four weeks before the sample: long enough to show a routine, short enough to be recent
/**
 * What the person logged in the four weeks before the area's latest sample: counts only, shown beside the results.
 * An association to look at, never a cause: nothing here says the activity changed a result. A week with nothing
 * logged is "nothing logged", not zero activity. @returns { from, to, workouts, cardio, minutes, checkins, any }
 */
export function activityBefore(S, day) {
  if (!day) return null;
  const end = new Date(`${day}T23:59:59`).getTime(), start = end - WINDOW_DAYS * DAY, inWin = t => fin(t) && t > start && t <= end;
  const days = new Set(), cardioDays = new Set(); let minutes = 0, timed = false;
  for (const s of S?.sessions || []) {
    if (!s || s.skipped || s.demo || !inWin(+s.at)) continue; const d = dayKey(+s.at); days.add(d);
    if (/run|walk|bike|cycle|row|swim|cardio/i.test(`${s.kind || ''} ${s.ex || ''}`)) cardioDays.add(d);
    if (fin(+s.mins) && +s.mins > 0) { minutes += +s.mins; timed = true; }
  }
  const checkins = (S?.readiness || []).filter(r => r && !r.est && inWin(+r.at || Date.parse(r.date || ''))).length;
  const from = dayKey(start + DAY);
  return { from, to: day, workouts: days.size, cardio: cardioDays.size, minutes: timed ? Math.round(minutes) : null, checkins, any: days.size > 0 || checkins > 0 };
}
/** A shared or report view of a region: names, dates and counts only. No value, unit or range leaves the phone. */
export const sharedRegion = region => ({ label: region.label, tests: [...new Set((region.rows || []).map(r => r.name))], days: region.days || [] });

/** Fitness from a watch and from a clinic test are separate observations: never merged, never averaged. */
export function vo2Sources(S) {
  const watch = (S?.health?.data?.vo2 || S?.health?.vo2 || []).filter(x => fin(x?.v ?? x?.value)).map(x => ({ v: x.v ?? x.value, at: x.at ?? x.date ?? null, source: 'Watch estimate' }));
  const clinic = (S?.longevity?.tests || []).filter(t => /vo2/i.test(t?.id || t?.test || '') && fin(t?.value) && !t.deletedAt && !t.deleted && !t.demo).map(t => ({ v: t.value, at: t.at ?? null, source: 'Clinic test' }));
  return { watch: watch.sort((a, b) => (b.at || 0) - (a.at || 0))[0] || null, clinic: clinic.sort((a, b) => (b.at || 0) - (a.at || 0))[0] || null };
}

/* ---------------- Share view (22 Dec 2026, one-phone brief §3) ---------------- */
const escS = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/**
 * Everything the share view may show: which records exist and their dates. No value, unit, qualifier or range, for
 * blood results AND for the watch and clinic VO2 figures. chart is always null (no points to draw). Built from this
 * object only, so nothing else can leak into the screen, its accessibility text, a preview or an export.
 */
export function shareView(S, { now = Date.now() } = {}) {
  const body = bloodBody(S?.longevity?.bloods || [], { now, sex: S?.profile?.sex, ctx: resultContext(S) }), v = vo2Sources(S);
  const fit = [v.watch && { source: 'Watch estimate', date: v.watch.at ? dayKey(v.watch.at) : null }, v.clinic && { source: 'Clinic test', date: v.clinic.at ? dayKey(v.clinic.at) : null }].filter(Boolean);
  return { regions: body.regions.map(sharedRegion), fitness: fit, chart: null, note: 'Share view hides every value, unit and range.' };
}
/** The share view as HTML (screen, preview and export use this one string). */
export function shareHTML(S, opts = {}) {
  const v = shareView(S, opts);
  return `<ul class="st-list" data-st="shared">${v.regions.map(s => `<li><b>${escS(s.label)}</b><span class="st-note">${escS(s.tests.join(', '))} · ${s.days.length} report day${s.days.length === 1 ? '' : 's'}</span></li>`).join('')}</ul>`
    + (v.fitness.length ? `<ul class="st-list" data-st="shared-vo2">${v.fitness.map(f => `<li><b>${escS(f.source)}</b><span class="st-note">Aerobic fitness record saved${f.date ? ' · ' + escS(f.date) : ''}. Value hidden.</span></li>`).join('')}</ul>` : '')
    + `<p class="st-note">${escS(v.note)}</p>`;
}
/**
 * Sharing a DETAILED report (with values) is never the default and never automatic: it needs its own explicit action
 * and a named recipient, and the first answer is always a preview of exactly what that person would receive
 * (sent: false). Nothing is sent from here; the screen sends only after the person confirms the preview.
 */
export function detailedShare(S, { now = Date.now(), explicit = false, recipient = '' } = {}) {
  if (explicit !== true) return { ok: false, why: 'needs-explicit-action' };
  const to = String(recipient || '').trim().slice(0, 80); if (!to) return { ok: false, why: 'needs-recipient' };
  const body = bloodBody(S?.longevity?.bloods || [], { now, sex: S?.profile?.sex, ctx: resultContext(S) });
  const rows = body.regions.flatMap(r => regionAt(r, '9999-12-31')).map(r => ({ name: r.name, value: r.value, unit: r.unit, q: r.q, ref: r.ref, date: r.date, source: r.source }));
  return { ok: true, sent: false, preview: { recipient: to, rows, builtAt: now, note: 'Check this is the person you mean. Nothing has been sent.' } };
}
