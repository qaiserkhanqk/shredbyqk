// QK Longevity model (21 Dec 2026): reads the app state once and returns the four results and one next action through
// js/lg-core.js. Pure: give it S, now and the time zone. The screen (js/lg-ui.js), the tests and the 100,000-scenario
// simulation (tools/lg-sim.mjs) all use this one function, so every place shows the same numbers.
import * as L from './lg-core.js';
import { pregnantNow } from './lifestage.js'; // one life-stage answer from every screen (25 Dec 2026, Twin brief 05)
import { readResult, mergeResults, marker, toSI, assess, validEntry, usableLog, conflictsIn, safetyAlerts, resultContext, knownDay } from './bloods.js';
import { isEstimate } from './readyone.js';
import { sleepRecent } from './daily-inputs.js';
import { withDerived } from './bio-ask.js'; // 23 Dec 2026: lymphocyte % from the counts, hs-CRP standing in for CRP
import { keyOf, bioAgeHold } from './bloods-context.js'; // 23 Dec 2026: a sample taken when unwell or after hard training gives no estimate
import { gripCompare, gripChange } from './grip-norms.js';
import { healthFlagsOf, conditionsOf } from './health-profile.js';
import { lifeStage, birthNow } from './lifestage.js';
import { ageNow } from './aigate.js';
import { bloodsMinor } from './bloods-age.js';
import { setUrgent, clearUrgent, urgentOpen } from './exercise-safety.js';
import { currentFit, currentMetab, bpHistory } from './lg-history.js'; // 26 Dec 2026: one dated history per assessment

/* ---------- 25 Dec 2026 (Digital Twin brief 07.02): blood pressure safety, apart from the metabolic count ---------- */
/** The safety reading of the saved blood pressure (js/lg-core.js bpSafety), with who the member is. */
export function bpSafetyOf(S, { now = Date.now(), tz = 'Asia/Karachi' } = {}) {
  const p = S?.profile || {}, st = lifeStage(S || {}), a = Number.isInteger(S?.lg?.age) ? S.lg.age : +p.age;
  const b = currentMetab(S, { now, tz })?.bp || {};
  return L.bpSafety(b.symptomsAt ? { ...b, symptomsDay: L.localDate(b.symptomsAt, tz) } : b, { today: L.localDate(now, tz), pregnant: !!st.pregnant || !!p.pregnant, postpartum: !!st.postpartum,
    minor: p.ageBand === 'under18' || (a > 0 && a < 18) });
}
const bpKeyOf = b => `${b.date || ''}|${b.sys ?? ''}|${b.dia ?? ''}`;
/**
 * Re-derive the blood-pressure urgent hold from the saved reading and record it in the neutral place the activity gate
 * reads (js/exercise-safety.js setUrgent 'bp'). Safe to call at startup and after every change; lgModel calls it too.
 * Open: the saved reading is very high for an adult (bpSafety hold). Closed: a newer reading under the line, or no
 * reading. A hold the member lifted by recording a doctor's clearance is not re-opened for the same reading. The gate
 * record holds no numbers and no symptom; which reading was raised stays in the private Longevity store (S.lg.bpGate).
 * 26 Dec 2026, two rules that only ever add caution (docs/longevity/clinician-review-2026-12-26.md, questions 4 and 7):
 *   - a "Yes" to the emergency symptoms opens the hold again: an earlier clearance was given before those symptoms;
 *   - pregnancy, a birth or an under-18 age never lifts a hold that is already on. The app has no blood pressure line for
 *     these groups, so it cannot call a reading safe: the hold stays while the reading that opened it is saved, until the
 *     member records a doctor's clearance. No new line is set for them here (clinician queue 02-2).
 */
export function syncBpUrgent(S, { now = Date.now(), tz = 'Asia/Karachi' } = {}) {
  if (!S) return { open: false };
  const s = bpSafetyOf(S, { now, tz }), bp = currentMetab(S, { now, tz })?.bp || {}, had = urgentOpen(S).includes('bp');
  if (!s.hold && !had && !S.lg?.bpGate) return { open: false }; // nothing to record: no write at all
  const g = ((S.lg ||= {}).bpGate ||= { key: null, state: null, set: false }),
    raised = s.tier === 'clinician' && g.key ? bpHistory(S, { now, tz }).findLast(r => bpKeyOf(r) === g.key) : null,
    from = s.hold ? bp : raised, key = from ? bpKeyOf(from) : null, yes = from?.symptoms === true ? from.symptomsAt || 1 : 0; // when "Yes" was tapped; 1 when an older answer has no time
  if (g.set && !had) { g.state = 'cleared'; g.set = false; } // lifted outside this module: a doctor's clearance
  if (key !== g.key) { g.key = key; g.state = key ? 'open' : null; delete g.yes; }
  if (yes > (+g.yes || 0)) { g.yes = yes; g.state = 'open'; } // the clearance did not cover these symptoms
  else if (!yes) delete g.yes; // back to No (or unanswered): a later Yes is a new answer and holds again
  const need = g.state === 'open';
  if (need) { setUrgent(S, 'bp', { now, level: s.tier === 'emergency' || (s.tier === 'clinician' && yes) ? 'emergency' : 'urgent' }); g.set = true; }
  else if (had) { clearUrgent(S, 'bp', now); g.set = false; }
  if (!g.key && !g.set) delete S.lg.bpGate;
  return { open: need };
}

const META = new Set([...L.BIO_MARKERS, 'tg', 'hdl', 'hscrp', 'lymph']);
/** Age on a collection date: a confirmed age saved for that draw, else completed years from a confirmed date of birth. */
export function ageForDraw(S, col) {
  const saved = S?.lg?.drawAge?.[col.drawId];
  if (Number.isInteger(saved)) return saved;
  const dob = S?.profile?.dobConfirmed ? S.profile.dob : null;
  return dob ? L.completedYears(dob, col.date) : null;
}
/** Is any result from this blood draw urgent (js/bloods.js assess)? Looks at EVERY result of the draw (potassium,
 *  sodium, haemoglobin…), not only the nine age markers. 21 Dec 2026 simulation finding: the first version checked only
 *  the age markers and missed an urgent potassium in the same draw. Legacy results without a draw id match by local day. */
export function urgentIn(col, sex, log = [], tz = 'Asia/Karachi') {
  const same = e => (col.drawId ? e.draw === col.drawId : !e.draw && L.localDate(e.at, tz) === col.date);
  return log.some(e => e && !e.deleted && same(e) && validEntry(e) && assess(e, sex).level === 'urgent');
}
/* 28 Dec 2026 (QK: "biological age is not functioning"). An uploaded report saves its results with a draw label and
 * drawConfirmed: false. The "Yes, one blood draw" button only looked for results with NO label, so it changed nothing and
 * the same question came back for ever. Confirming now works on the sample on screen, labelled or not. */
const dayOfRow = (e, tz) => e.drawDate || L.localDate(e.at, tz);
const onlySample = (log, c, tz) => (c.drawId ? new Set(log.filter(e => e && e.draw && dayOfRow(e, tz) === c.date).map(e => e.draw)).size === 1 : true);
/** Results typed later for the same day (a missing CRP, say) belong beside the labelled sample: they join it as one
 *  sample to confirm. Only when that day has a single labelled sample, and only for tests the sample does not have. */
function joinLoose(cols, log, tz) {
  return cols.map(c => {
    if (!c.drawId || !onlySample(log, c, tz)) return c;
    const loose = cols.find(x => !x.drawId && x.date === c.date); if (!loose) return c;
    const add = Object.fromEntries(Object.entries(loose.entries).filter(([id]) => !c.entries[id])); if (!Object.keys(add).length) return c;
    return { ...c, entries: { ...c.entries, ...add }, confirmed: false, joined: true };
  }).filter((c, i, xs) => c.drawId || !xs.some(x => x.joined && x.date === c.date));
}
/** The member says these results are from one blood draw, and gives their age that day. Changes S; returns the draw id. */
export function confirmDraw(S, col, age, { tz = 'Asia/Karachi', id = () => Math.random().toString(36).slice(2, 8) } = {}) {
  if (!col) return null; // no age given (Metabolic Health does not need one): the sample is confirmed, the age asked later
  const log = S.longevity?.bloods || [], draw = col.drawId || `draw-${col.date}-${id()}`, ctx = S.longevity?.drawContext, loose = !col.drawId || onlySample(log, col, tz);
  for (const e of log) {
    if (!e || e.deleted || e.deletedAt || e.superseded) continue;
    if (e.draw ? e.draw !== draw : !(loose && dayOfRow(e, tz) === col.date)) continue;
    // Answers about the sample (unwell, hard training) are kept under its old key: they move with it, or a hold would be lost.
    const old = keyOf(e); if (ctx?.[old] && old !== `d:${draw}`) ctx[`d:${draw}`] = { ...ctx[old], ...(ctx[`d:${draw}`] || {}) };
    e.draw = draw; e.drawConfirmed = true;
  }
  if (Number.isInteger(age)) ((S.lg ||= {}).drawAge ||= {})[draw] = age;
  return draw;
}
/** One missing result typed on the Biological Age page: it is saved into the sample on screen, with that sample's date. */
export function addToDraw(S, col, id, value, unit, now = Date.now()) {
  const first = Object.values(col?.entries || {})[0]; if (!first) return { ok: false, error: 'Add a blood report first.' };
  const r = readResult({ id, value, unit, at: first.at, now, ...(col.drawId ? { draw: col.drawId } : {}) }); if (!r.ok) return r;
  const lg = (S.longevity ||= {}), mg = mergeResults(lg.bloods || [], [{ ...r.entry, via: 'typed', confirmed: true, ...(knownDay(first) ? { drawDate: knownDay(first) } : {}), ...(col.drawId ? { drawConfirmed: col.confirmed === true } : {}) }], { now });
  lg.bloods = mg.log; return { ok: true, entry: r.entry };
}
/** An age to start the box with: the saved one, a confirmed birth date, else the profile's age. The member still confirms. */
export const ageHint = (S, col) => ageForDraw(S, col) ?? (Number.isInteger(+S?.profile?.age) && +S.profile.age > 0 ? +S.profile.age : null);
/* 28 Dec 2026 (QK: "you add information on one thing, and it connects to all the departments"). Metabolic Health read a
 * blood test only after a separate "all from one blood test" tap, although hair, skin, hormones and the plan already read the
 * same saved results. Its five checks are separate lines, each with its own limit, so they do not need one shared sample the
 * way the Biological Age sum does. It now takes the newest saved result for each. Unchanged: only results the member checked
 * against the report, none in an unresolved conflict, and nothing more than 30 days older than the newest of them. */
const MET_LABS = ['tg', 'hdl', 'glucose'];
export function metLabs(log, tz = 'Asia/Karachi') {
  const out = {}; for (const e of log) { if (!MET_LABS.includes(e?.id) || !validEntry(e) || e.q) continue; const date = dayOfRow(e, tz), was = out[e.id]; if (!was || date > was.date || (date === was.date && (e.at || 0) >= (was.at || 0))) out[e.id] = { value: e.value ?? e.si, unit: e.unit || marker(e.id).units[0], date, at: e.at, ...(e.id === 'glucose' ? { fasting: true } : {}) }; }
  const newest = Object.values(out).map(x => x.date).sort().at(-1) || null;
  for (const id of Object.keys(out)) if (!within30(out[id].date, newest)) delete out[id];
  return { labs: out, date: newest };
}
/** Medicine answers already given elsewhere, so they are not asked for twice. An answer saved on this page comes first. Only an
 *  explicit "no conditions, no regular medicines" counts as no; a skipped question stays unknown. */
export function metTreat(S, saved = {}) {
  const f = healthFlagsOf(S), none = f.size === 0 && (S?.profile?.healthConfirmedNone === true || S?.food?.supp?.confirmedNone === true), t = {};
  for (const k of ['tg', 'hdl', 'bp', 'glucose']) t[k] = typeof saved?.[k] === 'boolean' ? saved[k] : k === 'bp' && f.has('bpMeds') ? true : k === 'glucose' && (f.has('insulin') || f.has('sulfonylurea')) ? true : none ? false : undefined;
  return t;
}
/** The newest weigh-in or scan weight (kg), for someone whose profile holds no weight: never ask for what is saved. */
const lastWeighIn = (S, now) => [...(S?.food?.weights || []), ...(S?.scans || []).map(s => ({ at: s?.at, kg: s?.weight }))].filter(w => w && +w.kg > 0 && +w.at <= now).sort((a, b) => b.at - a.at)[0]?.kg;
/** What heart age needs (js/organ-ages.js), from what is already saved. An answer never given stays undefined. Writes nothing. */
export function heartInputs(S, { now = Date.now(), tz = 'Asia/Karachi' } = {}) {
  const p = S?.profile || {}, f = conditionsOf(S), said = healthFlagsOf(S).size > 0 || p.healthConfirmedNone === true || S?.food?.supp?.confirmedNone === true;
  const mm = currentMetab(S, { now, tz }) || {}, bp = bpSafetyOf(S, { now, tz }), num = x => (+x > 0 ? +x : null), smokes = S?.lg?.smokes?.v;
  const open = urgentOpen(S), blood = open.includes('bloods') || safetyAlerts(S?.longevity?.bloods || [], p.sex, resultContext(S), now).some(a => a.kind === 'urgent');
  return { sex: p.sex, age: ageNow(p, now), today: L.localDate(now, tz), sys: mm.bp?.sys ?? null, bpDate: mm.bp?.date || null, treated: metTreat(S, mm.treat).bp,
    heightCm: num(p.heightCm), weightKg: num(p.weightKg) || num(lastWeighIn(S, now)), smoker: typeof smokes === 'boolean' ? smokes : undefined, diabetes: f.has('diabetes') ? true : said ? false : undefined,
    heartDisease: f.has('cardiac') || (f.has('heart') && !f.has('bp')), // the older tick means heart OR blood pressure: read as a heart condition unless blood pressure was named
    pregnant: pregnantNow(S), postpartum: birthNow(S), minor: bloodsMinor(p, now), acuteIllness: S?.lg?.acuteIllness === true,
    // Chest discomfort or fainting with exercise holds it too: a calm word about the heart must never sit beside that.
    urgent: bp.hold || open.includes('bp') ? 'bp' : S?.lg?.urgentSymptom || S?.lg?.exertionalSymptom ? 'symptom' : blood ? 'blood' : open.length ? 'symptom' : false };
}
const within30 = (a, b) => a && b && Math.abs(Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) <= 30 * 864e5;

export function lgModel(S, { now = Date.now(), tz = 'Asia/Karachi' } = {}) {
  const lg = S?.lg || {}, hidden = lg.hidden || {}, sex = S?.profile?.sex;
  const today = L.localDate(now, tz);
  // 22 Dec 2026 (one-phone brief §3): calculations read real results only (live, confirmed, not in an unresolved
  // conflict). Safety alerts and the list of unresolved tests come from EVERY saved result, whatever tile is hidden.
  const stored = S?.longevity?.bloods || [], all = usableLog(stored);
  const alerts = safetyAlerts(stored, sex, resultContext(S), now), unresolved = conflictsIn(stored);
  // Blood pressure safety (25 Dec 2026): its own alert, and the one write this model makes, the neutral urgent record.
  let bp = bpSafetyOf(S, { now, tz }), bpHeld = false;
  try { bpHeld = syncBpUrgent(S, { now, tz }).open; } catch { /* a frozen or partial state: the reading is still shown */ }
  bp = { ...bp, paused: bpHeld };
  if (bpHeld && bp.tier === 'clinician') bp = { ...bp, hold: true, held: 'A very high reading was saved earlier, so exercise stays paused until you record that a doctor has cleared you.' };
  if (bp.tier === 'severe' || bp.tier === 'emergency') alerts.unshift({ kind: 'urgent', source: 'bp', reason: bp.tier, recent: bp.recent, text: bp.text });
  else if (bp.tier === 'clinician' || bp.tier === 'unreadable') alerts.push({ kind: 'bp-note', source: 'bp', reason: bp.tier, text: bp.text });
  const log = all.filter(e => e && META.has(e.id) && !e.deleted);
  const cols = L.collections(log, tz);
  const ctxB = { markerOf: marker, toSI, hidden: !!hidden.bio, acuteIllness: !!lg.acuteIllness };
  // Biological Age: the newest collection decides "current"; earlier ready results become history only.
  const evalCol = c => (c.conflicts.length ? L.resultOf(L.BIO_METHOD, L.BIO_VERSION, { status: 'conflict', reason: `duplicate:${c.conflicts[0]}`, sampleDate: c.date })
    : L.biologicalAge({ ...c, ageAtDraw: ageForDraw(S, c) }, { ...ctxB, urgentHold: urgentIn(c, sex, all, tz) }));
  // 23 Dec 2026: the member's own answers about the sample. A ready estimate from a sample taken when unwell, or after a
  // hard training week, is withheld with the reason (research R2: both shift several of the nine results).
  const held = (c, r) => { if (r.status !== 'ready') return r; const first = Object.values(c.entries)[0], why = first ? bioAgeHold(S, keyOf(first)) : null;
    return why ? L.resultOf(L.BIO_METHOD, L.BIO_VERSION, { status: 'needs-confirmation', reason: 'sample-context', sampleDate: c.date, units: 'years', coverage: r.coverage, sources: r.sources, detail: { why } }) : r; };
  const bioAll = joinLoose(cols, log, tz).map(c => { const d = withDerived(c.entries), col = { ...c, entries: d.entries, derived: d.derived }; return { col, r: held(col, evalCol(col)) }; });
  const inCol = (c, col) => col && c.entries.some(e => (col.drawId ? e.draw === col.drawId || (!e.draw && L.localDate(e.at, tz) === col.date) : L.localDate(e.at, tz) === col.date));
  const heldBio = bioAll[0] && unresolved.find(c => L.BIO_MARKERS.includes(c.id) && inCol(c, bioAll[0].col));
  const bio = hidden.bio ? L.biologicalAge(null, ctxB) : heldBio ? L.resultOf(L.BIO_METHOD, L.BIO_VERSION, { status: 'conflict', reason: `duplicate:${heldBio.id}`, sampleDate: bioAll[0].col.date, units: 'years' }) : bioAll[0]?.r || L.biologicalAge(null, ctxB);
  const bioHistory = hidden.bio ? [] : bioAll.filter(x => x.r.status === 'ready').map(x => ({ date: x.col.date, value: x.r.value, rounded: Math.round(x.r.value), ageAtDraw: x.r.detail.ageAtDraw, version: x.r.version, inputs: x.r.detail.inputs })).reverse();
  // What changed since the estimate before (js/lg-core.js bioChange): only when the newest estimate is the current one.
  const bioChange = bio.status === 'ready' && bioHistory.length >= 2 && bioHistory.at(-1).date === bio.sampleDate ? L.bioChange(bioHistory.at(-2), bioHistory.at(-1)) : null;
  const bioCol = bioAll[0]?.col || null;
  // Fitness Age: the person's own saved estimate inputs (S.lg.fit), never booked sessions or steps.
  // 26 Dec 2026: read from the one dated history (js/lg-history.js), so a check saved on either screen shows here.
  const fitNow = currentFit(S, { now, tz }), fit = fitNow.result, f = fitNow.record?.inputs || {};
  // Metabolic Health: the newest saved result of each fasting lab, waist and BP within 30 days of them.
  const ml = metLabs(log, tz), mm = currentMetab(S, { now, tz }) || {}, treat = metTreat(S, mm.treat);
  const near = d => (ml.date ? within30(d, ml.date) : !!d);
  const metFar = { waist: mm.waistCm != null && !!mm.waistDate && !near(mm.waistDate), bp: !!mm.bp?.sys && !!mm.bp?.date && !near(mm.bp.date) }; // saved, but not counted: the page says so
  const metIn = { sex, age: Number.isInteger(lg.age) ? lg.age : Number.isInteger(S?.profile?.age) ? S.profile.age : null, pregnant: pregnantNow(S), postpartum: !!lifeStage(S).postpartum, region: mm.region || null,
    waistCm: mm.waistCm != null && near(mm.waistDate) ? mm.waistCm : null, tg: ml.labs.tg || null, hdl: ml.labs.hdl || null, glucose: ml.labs.glucose || null,
    bp: mm.bp && near(mm.bp.date) ? mm.bp : {}, treat };
  const met = L.metabolicHealth(metIn, { hidden: !!(hidden.met || hidden.metab) });
  // Recovery Health: answers only; one-tap estimates excluded.
  const rec = L.recoveryHealth(S?.readiness || [], { today, tz, isEstimate, hidden: !!(hidden.rec || hidden.recov) });
  const urgentAlert = alerts.find(a => a.kind === 'urgent' && a.source !== 'bp'), verifyAlert = alerts.find(a => a.kind === 'verify');
  const safety = { urgent: !!lg.urgentSymptom || bio.status === 'urgent-hold' || !!urgentAlert, exertionalSymptom: !!lg.exertionalSymptom, bp: bp.hold ? bp : null };
  let next = L.nextAction({ bio, fit, met, rec, safety });
  if (next.id !== 'urgent' && verifyAlert) next = { id: 'verify-result', label: 'Check this result against your report', why: verifyAlert.text, marker: verifyAlert.entry.id, suppressReassurance: true };
  else if (next.id !== 'urgent' && unresolved.length) next = { id: 'resolve-conflict', label: 'Choose the right value', why: `${marker(unresolved[0].id).name} has two different values for one sample.`, marker: unresolved[0].id };
  // QK decision 22 Dec 2026: "compared with your usual week" and sleep, each on its own line beside Recovery Health.
  const recVs = rec.status === 'ready' ? L.recoveryVsUsual(S?.readiness || [], { today, tz, isEstimate }) : null;
  let recSleep = null; try { recSleep = sleepRecent(S, { now, days: 7 }).avg; } catch { recSleep = null; }
  // Grip strength beside the PURE study ranges (js/grip-norms.js). A comparison to read: it feeds no result and no plan.
  const gl = Array.isArray(lg.grip) ? lg.grip : [], g = gl.at(-1) || {};
  const grip = { ...gripCompare({ kg: g.kg, region: g.region, sex, age: Number.isInteger(f.age) ? f.age : Number.isInteger(S?.profile?.age) ? S.profile.age : null }), region: g.region || null, date: g.date || null, change: gripChange(gl) };
  return { metLabs: ml.labs, metDate: ml.date, metFar, bio, bioHistory, bioChange, bioCol, cols, fit, fitNow, mm, met, metIn, rec, recVs, recSleep, next, today, alerts, unresolved, grip, bp };
}
