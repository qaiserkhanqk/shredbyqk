// One dated history per Longevity assessment (26 Dec 2026, Longevity brief sections 02 and 03). Pure: give it S and now.
//
// WHERE A RECORD LIVES. Each measurement is kept once, in the store of the screen it was typed on:
//   • S.fitage        the standalone Fitness Age screen. The coach copy, the board and the weekly report read this list.
//   • S.lg.fitLog     the private Longevity screen. S.lg never leaves the phone.
//   • S.lg.metabLog   waist group, waist and treatment answers.   • S.lg.bpLog   blood pressure readings.
// fitHistory() reads both Fitness Age lists for the member's own screens. Nothing here copies a private record into
// S.fitage, so a private check stays private and shared readers see exactly what they saw before.
//
// S.lg.fit and S.lg.metab are the older single snapshots. They stay as a copy of the current record, so an older build
// still finds the newest reading (and its blood pressure hold) after a rollback. They are never the source once their
// content is in a log. An older build that writes to them is picked up as a new record by its content.
//
// S.lg.fitHistory and S.lg.bpHistory are the short rows kept by the build of 25 Dec 2026 (one per day, rounded, no activity
// answer). migrate() moves them into the logs once and drops the lists, so there is one history. S.lg.metHistory held
// counts, not measurements: its rows are still read for days before the logs begin, and nothing is added to it.
//
// A deleted record keeps its id and date and loses its values, so an old backup or window cannot bring it back.
import * as L from './lg-core.js';
import * as FA from './fitnessage.js';
import { pregnantNow } from './lifestage.js';

export const HISTORY_V = 1;
export const DUPLICATE_MS = 2 * 60e3; // [J] the same answers again within two minutes are a double tap, not a retest
const DAY = 864e5, isObj = v => !!v && typeof v === 'object' && !Array.isArray(v), fin = v => typeof v === 'number' && Number.isFinite(v);
const list = v => (Array.isArray(v) ? v.filter(isObj) : []);
const isDay = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(`${d}T12:00:00Z`)) && new Date(`${d}T12:00:00Z`).toISOString().slice(0, 10) === d;
export const deviceTz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Karachi'; } catch { return 'Asia/Karachi'; } };
export const tzOf = S => S?.profile?.tz || deviceTz();
const canon = v => JSON.stringify(v, (_, x) => (isObj(x) ? Object.fromEntries(Object.keys(x).sort().map(k => [k, x[k]])) : x));
// Same content, same id, on every run and every phone (FNV-1a). Not a security hash.
const hash = v => { let h = 2166136261; for (const c of canon(v)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
const newId = (kind, at) => `${kind}-${at.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/* ------------------------------------------------------------ Fitness Age ------------------------------------------------------------ */
/** The confirmed inputs, and only those. */
const fitInputs = a => ({ age: a.age ?? null, sex: a.sex ?? null, waistCm: a.waistCm ?? null, rhr: a.rhr ?? null, rhrProtocol: a.rhrProtocol ?? null, activity: isObj(a.activity) ? { ...a.activity } : null });
const hasFit = f => isObj(f) && (f.waistCm != null || f.rhr != null || (isObj(f.activity) && Object.values(f.activity).some(v => v != null)));
const snapFitKey = f => `fit-snap-${hash([f.date ?? null, fitInputs({ ...f, sex: null })])}`;

/** Both switches mean the same thing, so either one hides the estimate everywhere (the narrower rule). */
export const fitHidden = S => !!S?.prefs?.hideFitnessAge || !!S?.lg?.hidden?.fit;
export function setFitHidden(S, on) {
  (S.prefs ||= {}).hideFitnessAge = !!on;
  const h = ((S.lg ||= {}).hidden ||= {}); if (on) h.fit = true; else delete h.fit;
}

function sharedRec(t, tz) {
  const at = fin(t.at) && t.at > 0 ? t.at : null; if (at === null) return null;
  return { id: t.id || `fa-${at}`, store: 'shared', at, day: isDay(t.day) ? t.day : L.localDate(at, t.tz || tz), saved: t.savedAt || at, deleted: !!t.deleted, unusable: !!(t.lapsed || t.projection),
    rev: t.rev || 1, trail: list(t.trail), raw: t, fitnessAge: fin(t.fitnessAge) ? t.fitnessAge : null, vo2: fin(t.vo2) ? t.vo2 : null,
    inputs: fitInputs({ age: t.age, sex: t.sex, waistCm: t.waist, rhr: t.rhr, rhrProtocol: t.rhrProtocol, activity: t.activity }) };
}
function privateRec(t) {
  if (!t.id || !isDay(t.day)) return null;
  return { id: t.id, store: 'private', at: fin(t.at) ? t.at : null, day: t.day, saved: t.savedAt || t.at || 0, deleted: !!t.deleted, unusable: false, rev: t.rev || 1, trail: list(t.trail), raw: t, fitnessAge: null, vo2: fin(t.kept?.ecrf) ? t.kept.ecrf : null,
    inputs: t.deleted ? fitInputs({}) : fitInputs(t.inputs || {}) };
}
/** The old single snapshot, read as a record while it is not in the log yet. An undated one has no place in time. */
function snapRec(S) {
  const f = S?.lg?.fit; if (!hasFit(f)) return null;
  const id = snapFitKey(f); if (f.recordId || list(S.lg.fitLog).some(r => r.id === id)) return null;
  return { id, store: 'private', at: null, day: isDay(f.date) ? f.date : null, saved: 0, deleted: false, unusable: false, rev: 1, trail: [], raw: f, fitnessAge: null, vo2: null, snapshot: true, inputs: fitInputs(f) };
}
/** Newest last: by assessment day, then time, then when it was saved. Never by upload order. */
const byDate = (a, b) => (a.day || '').localeCompare(b.day || '') || (a.at ?? 0) - (b.at ?? 0) || a.saved - b.saved || (a.id < b.id ? -1 : 1);

/** One record through the one calculation. 'previous' = saved under the old Yes/No question: kept, never reclassified. */
export function evaluateFit(S, rec) {
  if (rec.store === 'shared' && !isObj(rec.raw.activity)) return L.resultOf(L.FIT_METHOD, L.FIT_VERSION, { status: 'previous', reason: 'activity-question-changed', sampleDate: rec.day, units: 'band', action: { id: 'confirm-activity', label: 'Confirm activity' } });
  const i = rec.inputs;
  if (isObj(rec.raw.kept) && !isObj(i.activity)) {
    // A short row: its result was shown on the day, its answer was not kept. The sum has only two outcomes for one body,
    // about 3 apart, so the kept figure says which it was. If neither fits, it stays an earlier estimate.
    const sex = i.sex || S?.profile?.sex, pa = L.FIT_EQ[sex] && rec.raw.v === L.FIT_VERSION ? [0, 1].filter(p => Math.abs(L.ecrf({ ...i, sex, pa: p }) - rec.raw.kept.ecrf) <= 0.0501) : [];
    if (pa.length === 1) return L.fitnessAge({ ...i, sex, activity: { pick: pa[0] ? 'moderate' : 'neither' }, date: rec.day, pregnant: pregnantNow(S) });
    return L.resultOf(L.FIT_METHOD, L.FIT_VERSION, { status: 'previous', reason: 'answer-not-kept', sampleDate: rec.day, units: 'band', action: { id: 'confirm-activity', label: 'Confirm activity' } });
  }
  return L.fitnessAge({ ...i, sex: i.sex || S?.profile?.sex, date: rec.day, pregnant: pregnantNow(S) });
}
/** Every Fitness Age record the member may see, oldest first, each with its result. Deleted, future and broken ones are left out. */
export function fitHistory(S, { now = Date.now(), tz = tzOf(S) } = {}) {
  if (fitHidden(S)) return [];
  const today = L.localDate(now, tz);
  return [...list(S?.fitage).map(t => sharedRec(t, tz)), ...list(S?.lg?.fitLog).map(privateRec), snapRec(S)]
    .filter(r => r && !r.deleted && !r.unusable && (r.day === null || r.day <= today)).sort(byDate)
    .filter(r => r.store !== 'shared' || isObj(r.raw.activity) || (r.fitnessAge >= 18 && r.fitnessAge <= 90))
    .map(r => ({ ...r, result: evaluateFit(S, r) }));
}
const bandKey = r => r.result.detail?.band?.label ?? null;
/**
 * The one current answer for every member screen.
 * @returns { result, record, previous, history, conflict }   previous: the newest older-question estimate, when it is what there is to show
 */
export function currentFit(S, opts = {}) {
  if (fitHidden(S)) return { result: L.fitnessAge({}, { hidden: true }), record: null, previous: null, history: [], conflict: null };
  const history = fitHistory(S, opts), now = history.filter(r => r.result.status !== 'previous'), record = now.at(-1) || null, old = history.filter(r => r.result.status === 'previous').at(-1) || null;
  if (!record) {
    // Pregnancy and age rules apply to an older estimate too: a stage that rules out the check rules out showing it as a result.
    const who = L.fitnessAge({ sex: S?.profile?.sex, age: Number.isInteger(+S?.profile?.age) && S?.profile?.age ? +S.profile.age : 40, waistCm: 90, rhr: 60, rhrProtocol: 'seated-rest', activity: { pick: 'neither' }, pregnant: pregnantNow(S) });
    if (who.status === 'ineligible') return { result: who, record: null, previous: old, history, conflict: null };
    return { result: old ? old.result : L.fitnessAge({ sex: S?.profile?.sex }), record: null, previous: old, history, conflict: null };
  }
  // Two records for one day whose order cannot be known (one has no time) and which disagree: keep both, show neither.
  const same = record.day ? now.filter(r => r !== record && r.day === record.day && r.result.status === 'ready' && record.result.status === 'ready' && bandKey(r) !== bandKey(record) && (r.at === null || record.at === null)) : [];
  if (same.length) return { result: L.resultOf(L.FIT_METHOD, L.FIT_VERSION, { status: 'conflict', reason: 'two-results-one-day', sampleDate: record.day, units: 'band', action: { id: 'resolve-fitness', label: 'Choose the right result' } }), record, previous: old, history, conflict: [...same, record] };
  return { result: record.result, record, previous: old && byDate(old, record) > 0 ? old : null, history, conflict: null };
}

const sameInputs = (a, b) => canon(fitInputs(a)) === canon(fitInputs(b));
/** Refresh the older single snapshot from the newest private record (see the note at the top). */
function mirrorFit(S) {
  const last = list(S.lg?.fitLog).map(privateRec).filter(r => r && !r.deleted).sort(byDate).at(-1);
  if (!S.lg) return;
  if (last) { const { sex, ...i } = last.inputs; S.lg.fit = { ...i, date: last.day, recordId: last.id }; }
  else delete S.lg.fit;
}
/** Save a check typed on the private screen. A double tap returns the record already saved. */
export function saveFit(S, inputs, { now = Date.now(), tz = tzOf(S) } = {}) {
  migrate(S, { now, tz });
  const log = (S.lg.fitLog ||= []), i = fitInputs({ ...inputs, sex: inputs.sex || S.profile?.sex || null });
  const twin = log.find(r => !r.deleted && fin(r.at) && Math.abs(now - r.at) < DUPLICATE_MS && sameInputs(r.inputs || {}, i));
  if (twin) return { id: twin.id, duplicate: true };
  const rec = { id: newId('fit', now), at: now, day: L.localDate(now, tz), tz, src: 'longevity', method: L.FIT_METHOD, v: L.FIT_VERSION, q: L.FIT_Q, units: 'cm,bpm', inputs: i, rev: 1, savedAt: now };
  log.push(rec); mirrorFit(S);
  return { id: rec.id, duplicate: false };
}
const findFit = (S, id) => {
  const p = list(S.lg?.fitLog).find(r => r.id === id); if (p) return { rec: p, store: 'private' };
  const s = list(S.fitage).find(t => (t.id || `fa-${t.at}`) === id); return s ? { rec: s, store: 'shared' } : null;
};
/** The same inputs in the field names of the standalone list, which the report, board and coach copy already read. The
 *  whole-year figure is still stored for them; no member screen shows it any more. raw keeps full precision for the group. */
export function sharedFields(i) {
  const pa = L.paFrom(i.activity); if (pa === null) return null;
  const a = { sex: i.sex, age: i.age, waistCm: i.waistCm, rhr: i.rhr, active: pa === 1 }, r = FA.fitnessAge(a); if (!r) return null;
  return { ...r, raw: FA.ecrf(a), age: i.age, sex: i.sex, waist: i.waistCm, rhr: i.rhr, rhrProtocol: i.rhrProtocol, activity: { ...i.activity }, active: pa === 1, activityConfirmed: true, method: L.FIT_METHOD, v: L.FIT_VERSION, q: L.FIT_Q };
}
/** Save a check typed on the standalone screen. */
export function saveShared(S, inputs, { now = Date.now(), tz = tzOf(S), extra = {} } = {}) {
  const i = fitInputs(inputs), f = sharedFields(i); if (!f) return null;
  if (!Array.isArray(S.fitage)) S.fitage = [];
  const twin = S.fitage.find(t => isObj(t) && !t.deleted && Math.abs(now - t.at) < DUPLICATE_MS && sameInputs(sharedRec(t, tz)?.inputs || {}, i));
  if (twin) return { id: twin.id || `fa-${twin.at}`, duplicate: true };
  const id = newId('fa', now); S.fitage.push({ id, at: now, day: L.localDate(now, tz), tz, src: 'fitage', ...f, ...extra, rev: 1 });
  return { id, duplicate: false };
}
/** Correct a record. The date stays the assessment's own; what it said before goes on its trail. */
export function correctFit(S, id, inputs, { now = Date.now(), tz = tzOf(S), fill = sharedFields, extra = {} } = {}) {
  migrate(S, { now, tz });
  const f = findFit(S, id); if (!f || f.rec.deleted) return false;
  const i = fitInputs(inputs);
  if (f.store === 'private') {
    const was = fitInputs(f.rec.inputs || {}); if (sameInputs(was, i)) return true;
    keepAlias(S, f.rec); f.rec.trail = [...list(f.rec.trail), { at: now, was }]; f.rec.inputs = i; mirrorFit(S);
  } else {
    const { trail, ...was } = f.rec, next = fill(i); if (!next) return false;
    f.rec.trail = [...list(trail), { at: now, was }]; f.rec.id ||= `fa-${f.rec.at}`; Object.assign(f.rec, next, extra);
  }
  f.rec.rev = (f.rec.rev || 1) + 1; f.rec.editedAt = now;
  return true;
}
export const CONFIRM_DAYS = 30; // the app's own monthly re-check interval (js/fitnessage.js RETEST_DAYS)
/** One way to store a check, from either screen: a correction, the missing answer for a recent older estimate, or a new
 *  check. c: currentFit(). rec: the record being corrected, or null. shared: typed on the standalone screen. */
export function saveCheck(S, c, i, rec, at, { shared = false, extra = {} } = {}) {
  const out = storeCheck(S, c, i, rec, at, shared, extra); if (out) noteDue(S, at); return out;
}
function storeCheck(S, c, i, rec, at, shared, extra) {
  if (rec) return correctFit(S, rec.id, i, { ...at, extra: rec.store === 'shared' ? extra : {} });
  // "Confirm activity": the same measurements within 30 days only gain the missing answer, and keep their own date.
  const p = c.previous, same = p && c.result.status === 'previous' && p.at && at.now - p.at <= CONFIRM_DAYS * DAY && ['age', 'waistCm', 'rhr', 'sex'].every(k => p.inputs[k] === i[k]);
  if (same) return correctFit(S, p.id, i, at);
  return shared ? saveShared(S, i, { ...at, extra }) : saveFit(S, i, at);
}
/** The one thing other screens may know: when a new check is worth doing. No result, no measurement. It stops a reminder
 *  from saying "not done yet" about a check that is private. */
function noteDue(S, at) {
  if (!isObj(S.longevity)) S.longevity = {};
  const last = [...list(S.fitage).map(t => sharedRec(t, at.tz)), ...list(S.lg?.fitLog).map(privateRec)].filter(r => r && !r.deleted && r.day).sort(byDate).at(-1);
  if (last) (S.longevity.due ||= {}).fitage = (last.at ?? Date.parse(`${last.day}T12:00:00Z`)) + CONFIRM_DAYS * DAY; else if (S.longevity.due) delete S.longevity.due.fitage;
}
const TOMB = ['id', 'at', 'day', 'tz', 'alias']; // alias: the id its short row of 25 Dec would get, so an old backup's copy stays deleted too
/** The id the 25 Dec short row of this check would get, kept from before any correction. */
const keepAlias = (S, rec) => { if (rec.alias || rec.kept) return; const i = rec.inputs || {}; rec.alias = earlyFitId({ date: rec.day, ecrf: roundedFit(S, i), age: i.age, waistCm: i.waistCm, rhr: i.rhr }); };
const bury = (rec, now) => { for (const k of Object.keys(rec)) if (!TOMB.includes(k)) delete rec[k]; rec.deleted = true; rec.deletedAt = now; };
export function deleteFit(S, id, { now = Date.now(), tz = tzOf(S) } = {}) {
  migrate(S, { now, tz });
  const f = findFit(S, id); if (!f) return false;
  if (f.store === 'private') keepAlias(S, f.rec);
  f.rec.id ||= id; bury(f.rec, now); if (f.store === 'private') mirrorFit(S); noteDue(S, { now, tz });
  return true;
}

/* ------------------------------------------------- Metabolic answers and blood pressure ------------------------------------------------- */
const bpVals = b => ({ sys: b?.sys ?? null, dia: b?.dia ?? null, setting: b?.setting || null, date: b?.date || null });
const symOf = b => (b?.symptoms === undefined ? {} : { symptoms: b.symptoms, ...(b.symptomsAt ? { symptomsAt: b.symptomsAt } : {}) }); // the answer, and when "Yes" was tapped
const hasBp = b => isObj(b) && (b.sys != null || b.dia != null);
const bpKey = b => `bp-snap-${hash(bpVals(b))}`;
const metVals = m => ({ region: m?.region || null, waistCm: m?.waistCm ?? null, waistDate: m?.waistDate || null, treat: isObj(m?.treat) ? { ...m.treat } : {} });
const hasMet = m => isObj(m) && (!!m.region || m.waistCm != null || Object.values(m.treat || {}).some(v => v != null));
const metKey = m => `met-snap-${hash(metVals(m))}`;
const sameBp = (a, b) => canon(bpVals(a)) === canon(bpVals(b)), sameMet = (a, b) => canon(metVals(a)) === canon(metVals(b));
const severe = b => (fin(b.sys) && b.sys >= L.BP_SEVERE.sys) || (fin(b.dia) && b.dia >= L.BP_SEVERE.dia);
// A reading with no date: a very high one counts from the day it was saved, so it is never buried under an older date.
// Any other undated reading ranks oldest, so it can never stand in front of a dated high one. [J] the cautious side.
const bpDay = (r, tz) => r.date || (severe(r) ? L.localDate(r.savedAt, tz) : '');

/** Blood pressure readings, oldest first. */
export function bpHistory(S, { now = Date.now(), tz = tzOf(S) } = {}) {
  const log = list(S?.lg?.bpLog).filter(r => r.id), b = S?.lg?.metab?.bp, today = L.localDate(now, tz);
  const known = hasBp(b) && log.find(r => r.id === bpKey(b) || (!r.deleted && sameBp(r, b)));
  const rows = log.map(r => (r === known && r.symptoms === undefined && b.symptoms !== undefined ? { ...r, ...symOf(b) } : r));
  if (hasBp(b) && !known && !S.lg.metab.bpId) rows.push({ ...b, id: bpKey(b), savedAt: now, snapshot: true });
  // A date in the future is kept in view for safety: a typing slip must not hide a very high reading.
  return rows.filter(r => !r.deleted && (!r.date || r.date <= today || severe(r)))
    .sort((x, y) => bpDay(x, tz).localeCompare(bpDay(y, tz)) || (x.savedAt || 0) - (y.savedAt || 0));
}
export function metabHistory(S, { now = Date.now(), tz = tzOf(S) } = {}) {
  const log = list(S?.lg?.metabLog).filter(r => r.id), m = S?.lg?.metab, today = L.localDate(now, tz), rows = [...log];
  if (hasMet(m) && !m.metId && !log.some(r => r.id === metKey(m) || (!r.deleted && sameMet(r, m)))) rows.push({ ...metVals(m), id: metKey(m), savedAt: now, snapshot: true });
  return rows.filter(r => !r.deleted && (!r.waistDate || r.waistDate <= today)).sort((a, b) => (a.waistDate || '').localeCompare(b.waistDate || '') || (a.savedAt || 0) - (b.savedAt || 0));
}
/** What Metabolic Health and the blood pressure rule read: the newest of each, by its own date. */
export function currentMetab(S, opts = {}) {
  const m = metabHistory(S, opts).at(-1), b = bpHistory(S, opts).at(-1);
  if (!m && !b) return S?.lg?.metab ? { ...S.lg.metab, bp: isObj(S.lg.metab.bp) && !hasBp(S.lg.metab.bp) ? S.lg.metab.bp : {} } : null;
  return { ...metVals(m), bp: b ? { ...bpVals(b), ...symOf(b) } : {} };
}
function mirrorMetab(S, opts) {
  delete S.lg.metab;
  const c = currentMetab(S, opts); if (!c) return;
  S.lg.metab = { ...c, metId: metabHistory(S, opts).at(-1)?.id || null, bpId: bpHistory(S, opts).at(-1)?.id || null };
}
/** Save the Metabolic Health form. An unchanged reading adds nothing. An empty blood pressure box never removes a reading. */
export function saveMetab(S, form, { now = Date.now(), tz = tzOf(S) } = {}) {
  migrate(S, { now, tz });
  const opts = { now, tz }, m = metVals(form), last = metabHistory(S, opts).at(-1), out = { metab: null, bp: null };
  if (hasMet(m) && !(last && sameMet(last, m))) {
    const rec = last && list(S.lg.metabLog).find(r => r.id === last.id);
    if (rec && (rec.waistDate || null) === m.waistDate) { rec.trail = [...list(rec.trail), { at: now, was: metVals(rec) }]; Object.assign(rec, m, { rev: (rec.rev || 1) + 1, editedAt: now }); out.metab = rec.id; }
    else { const id = newId('met', now); (S.lg.metabLog ||= []).push({ id, tz, ...m, rev: 1, savedAt: now }); out.metab = id; }
  }
  const b = bpVals(form.bp);
  if (hasBp(b) && !bpHistory(S, opts).some(r => sameBp(r, b))) {
    // 26 Dec 2026 (audit T02): the same two numbers on the same date are the same reading with another setting, so its symptom answer stays.
    const p = bpHistory(S, opts).at(-1), said = p && p.symptoms !== undefined && p.sys === b.sys && p.dia === b.dia && (p.date || null) === (b.date || null) ? { symptoms: p.symptoms } : {};
    const id = newId('bp', now); (S.lg.bpLog ||= []).push({ id, tz, ...b, ...said, rev: 1, savedAt: now }); out.bp = id;
  }
  S.lg.metabAsked = true; // 26 Dec 2026: the form was saved, so its "Not sure" is an answer even with no reading to keep
  mirrorMetab(S, opts);
  return out;
}
/** What L.waistRefStart needs: the saved waist reference, or that the form was saved with "Not sure". */
export const regionAnswer = S => (S?.lg?.metab && 'region' in S.lg.metab ? S.lg.metab : S?.lg?.metabAsked ? { region: null } : S?.lg?.metab);
/** The answer to "any of these symptoms right now?", kept with the reading it was asked about. */
export function setBpSymptoms(S, yes, { now = Date.now(), tz = tzOf(S) } = {}) {
  migrate(S, { now, tz });
  const r = bpHistory(S, { now, tz }).at(-1), rec = r && list(S.lg.bpLog).find(x => x.id === r.id); if (!rec) return false;
  rec.symptoms = !!yes; if (yes) rec.symptomsAt = now; else delete rec.symptomsAt; mirrorMetab(S, { now, tz }); return true;
}
/** Delete one reading of either kind. */
export function deleteMetab(S, id, { now = Date.now(), tz = tzOf(S) } = {}) {
  migrate(S, { now, tz });
  const rec = [...list(S.lg.bpLog), ...list(S.lg.metabLog)].find(r => r.id === id); if (!rec) return false;
  if (list(S.lg.bpLog).includes(rec)) rec.alias = earlyBpId({ ...bpVals(rec), date: rec.date || L.localDate(rec.savedAt, tz), dated: !!rec.date });
  bury(rec, now); mirrorMetab(S, { now, tz }); return true;
}

/* ------------------------------------------------ The short rows of 25 Dec 2026 ------------------------------------------------ */
const earlyFitId = r => `fit-early-${hash([r.date, r.ecrf, r.age ?? null, r.waistCm ?? null, r.rhr ?? null])}`;
const earlyBpId = r => `bp-early-${hash([r.date, !!r.dated, r.sys, r.dia, r.setting || null])}`;
const noon = d => Date.parse(`${d}T12:00:00Z`);
const goodFit = r => isDay(r.date) && fin(r.ecrf), goodBp = r => isDay(r.date) && fin(r.sys) && fin(r.dia);
const roundedFit = (S, i) => { const r = L.fitnessAge({ ...i, sex: i.sex || S?.profile?.sex }); return fin(r.detail?.ecrf) ? Math.round(r.detail.ecrf * 10) / 10 : null; };
function earlyRows(S, lg, p) {
  const known = k => new Set(list(lg[k]).flatMap(r => [r.id, r.alias])), fk = known('fitLog'), bk = known('bpLog');
  const fits = [...list(lg.fitLog).filter(r => !r.deleted), ...(p.fit ? [p.fit] : [])], bps = [...list(lg.bpLog).filter(r => !r.deleted), ...(p.bp ? [p.bp] : [])];
  const sameFit = r => fits.some(x => x.day === r.date && x.inputs?.waistCm === (r.waistCm ?? null) && x.inputs?.rhr === (r.rhr ?? null) && (x.kept?.ecrf ?? roundedFit(S, x.inputs)) === r.ecrf);
  const fit = list(lg.fitHistory).filter(goodFit).map(r => ({ r, id: earlyFitId(r) })).filter(({ r, id }) => !fk.has(id) && !sameFit(r))
    .map(({ r, id }) => ({ id, at: null, day: r.date, src: 'earlier', method: L.FIT_METHOD, v: r.version || L.FIT_VERSION, units: 'cm,bpm', inputs: fitInputs({ age: r.age, waistCm: r.waistCm, rhr: r.rhr, rhrProtocol: 'seated-rest' }), kept: { ecrf: r.ecrf, band: r.band ?? null }, rev: 1, savedAt: noon(r.date) }));
  const bp = list(lg.bpHistory).filter(goodBp).map(r => ({ v: bpVals({ ...r, date: r.dated ? r.date : null }), id: earlyBpId(r), day: r.date })).filter(({ v, id }) => !bk.has(id) && !bps.some(x => sameBp(x, v)))
    .map(({ v, id, day }) => ({ id, src: 'earlier', ...v, rev: 1, savedAt: noon(day) }));
  return { fit, bp, lists: [['fitHistory', goodFit], ['bpHistory', goodBp]].filter(([k]) => lg[k] !== undefined) };
}
/** The five-check count on each day something was saved, worked out again from the logs. model(S, { now, tz }): the metabolic result. */
export function metEarlier(S, model, { now = Date.now(), tz = tzOf(S) } = {}) {
  const lg = S?.lg || {}, logs = ['metabLog', 'bpLog'], rows = new Map(list(lg.metHistory).filter(r => isDay(r.date) && fin(r.k) && fin(r.n)).map(r => [r.date, r]));
  const last = new Map(); for (const r of logs.flatMap(k => list(lg[k]))) if (!r.deleted && r.src !== 'earlier' && r.src !== 'migrated' && fin(r.savedAt) && r.savedAt <= now) { const d = L.localDate(r.savedAt, tz); last.set(d, Math.max(last.get(d) || 0, r.savedAt)); }
  for (const [d, t] of last) {
    const upTo = Object.fromEntries(logs.map(k => [k, list(lg[k]).filter(r => !fin(r.savedAt) || r.savedAt <= t)]));
    const row = L.metRow(model({ ...S, profile: structuredClone(S.profile || {}), lg: { ...lg, metab: undefined, bpGate: undefined, ...upTo } }, { now: t, tz }), d); if (row) rows.set(d, row);
  }
  return [...rows.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/* ------------------------------------------------------------- Migration ------------------------------------------------------------- */
/** What moving the old snapshots into the logs would add. Reads only. */
export function plan(S, { now = Date.now() } = {}) {
  const lg = isObj(S?.lg) ? S.lg : {}, out = { fit: null, metab: null, bp: null };
  const has = (k, id) => list(lg[k]).some(r => r.id === id);
  if (hasFit(lg.fit) && !lg.fit.recordId && isDay(lg.fit.date) && !has('fitLog', snapFitKey(lg.fit)))
    out.fit = { id: snapFitKey(lg.fit), at: null, day: lg.fit.date, src: 'migrated', method: L.FIT_METHOD, v: L.FIT_VERSION, q: 'usual-week-past-year', units: 'cm,bpm', inputs: fitInputs(lg.fit), rev: 1, savedAt: now };
  const m = lg.metab;
  if (hasMet(m) && !m.metId && !has('metabLog', metKey(m)) && !list(lg.metabLog).some(r => !r.deleted && sameMet(r, m))) out.metab = { id: metKey(m), src: 'migrated', ...metVals(m), rev: 1, savedAt: now };
  if (hasBp(m?.bp) && !m.bpId && !has('bpLog', bpKey(m.bp)) && !list(lg.bpLog).some(r => !r.deleted && sameBp(r, m.bp))) out.bp = { id: bpKey(m.bp), src: 'migrated', ...bpVals(m.bp), ...symOf(m.bp), rev: 1, savedAt: now };
  out.early = earlyRows(S, lg, out);
  return out;
}
/**
 * Move the old snapshots into the dated lists. Safe to run at every start: a second run adds nothing, because an id comes
 * from the content. The old snapshot itself is left as it was. One snapshot gives one point, never more.
 * @returns { added }
 */
export function migrate(S, { now = Date.now() } = {}) {
  if (!isObj(S.lg)) S.lg = {};
  const p = plan(S, { now }); let added = 0;
  for (const [k, log] of [['fit', 'fitLog'], ['metab', 'metabLog'], ['bp', 'bpLog']]) if (p[k]) { S.lg[log] = [...(Array.isArray(S.lg[log]) ? S.lg[log] : []), p[k]]; added++; }
  for (const [k, log] of [['fit', 'fitLog'], ['bp', 'bpLog']]) if (p.early[k].length) { S.lg[log] = [...(Array.isArray(S.lg[log]) ? S.lg[log] : []), ...p.early[k]]; added += p.early[k].length; }
  // The short lists go once their rows are in the logs. A row that cannot be read as a dated reading is left where it was.
  for (const [k, good] of p.early.lists) { const rest = Array.isArray(S.lg[k]) ? S.lg[k].filter(r => !(isObj(r) && good(r))) : S.lg[k]; if (Array.isArray(rest) && !rest.length) delete S.lg[k]; else S.lg[k] = rest; }
  return { added };
}
/** At start: migrate, save, check what was stored, and put the lists back as they were if the phone could not save them. */
export function migrateAtStart(S, save, { now = Date.now(), stored = null } = {}) {
  const hid = fitHidden(S), split = hid && !(S.prefs?.hideFitnessAge && S.lg?.hidden?.fit), p = plan(S, { now });
  if (!p.fit && !p.metab && !p.bp && !split && !p.early.lists.some(([k, good]) => list(S.lg[k]).some(good))) return { added: 0, ok: true };
  const before = S.lg === undefined ? undefined : JSON.parse(JSON.stringify(S.lg)), prefs = S.prefs === undefined ? undefined : { ...S.prefs };
  const undo = () => { if (before === undefined) delete S.lg; else S.lg = before; if (prefs === undefined) delete S.prefs; else S.prefs = prefs; return { added: 0, ok: false }; };
  try {
    const { added } = migrate(S, { now }); if (split) setFitHidden(S, true);
    if (save() === false) return undo();
    const back = stored?.()?.lg;
    if (stored && !['fitLog', 'metabLog', 'bpLog'].every(k => list(S.lg[k]).every(r => list(back?.[k]).some(x => x.id === r.id)))) return undo();
    return { added, ok: true };
  } catch { return undo(); }
}

/** Before a backup file replaces this phone's data: what was deleted or hidden here stays deleted and hidden. */
export function keepRemovals(current, incoming) {
  if (!isObj(current) || !isObj(incoming)) return incoming;
  const carry = (from, holder, key) => {
    const tombs = list(from).filter(r => r.deleted && r.id); if (!tombs.length) return;
    const rows = list(holder[key]), ids = new Set(tombs.map(t => t.id));
    holder[key] = [...rows.filter(r => !ids.has(r.id || `fa-${r.at}`)), ...tombs.map(t => ({ ...t }))];
  };
  if (list(current.fitage).some(r => r.deleted)) carry(current.fitage, incoming, 'fitage');
  for (const k of ['fitLog', 'metabLog', 'bpLog']) if (list(current.lg?.[k]).some(r => r.deleted)) carry(current.lg[k], (incoming.lg = isObj(incoming.lg) ? incoming.lg : {}), k);
  if (isObj(incoming.lg)) {
    const gone = k => new Set(list(incoming.lg[k]).filter(r => r.deleted).map(r => r.id)), f = incoming.lg.fit, m = incoming.lg.metab;
    if (isObj(f) && gone('fitLog').has(f.recordId || snapFitKey(f))) mirrorFit(incoming);
    if (isObj(m) && (gone('bpLog').has(m.bpId || bpKey(m.bp || {})) || gone('metabLog').has(m.metId || metKey(m)))) {
      if (!m.metId && !m.bpId) migrate(incoming); // the half that was not deleted is kept
      mirrorMetab(incoming, {});
    }
  }
  if (fitHidden(current)) setFitHidden(incoming, true);
  for (const k of Object.keys(current.lg?.hidden || {})) if (current.lg.hidden[k]) ((incoming.lg ||= {}).hidden ||= {})[k] = true;
  return incoming;
}
