// QK Longevity model (21 Dec 2026): reads the app state once and returns the four results and one next action through
// js/lg-core.js. Pure: give it S, now and the time zone. The screen (js/lg-ui.js), the tests and the 100,000-scenario
// simulation (tools/lg-sim.mjs) all use this one function, so every place shows the same numbers.
import * as L from './lg-core.js';
import { marker, toSI, assess, validEntry } from './bloods.js';
import { isEstimate } from './readyone.js';
import { sleepRecent } from './daily-inputs.js';

const META = new Set([...L.BIO_MARKERS, 'tg', 'hdl']);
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
const within30 = (a, b) => a && b && Math.abs(Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) <= 30 * 864e5;

export function lgModel(S, { now = Date.now(), tz = 'Asia/Karachi' } = {}) {
  const lg = S?.lg || {}, hidden = lg.hidden || {}, sex = S?.profile?.sex;
  const today = L.localDate(now, tz);
  const all = S?.longevity?.bloods || [];
  const log = all.filter(e => e && META.has(e.id) && !e.deleted);
  const cols = L.collections(log, tz);
  const ctxB = { markerOf: marker, toSI, hidden: !!hidden.bio, acuteIllness: !!lg.acuteIllness };
  // Biological Age: the newest collection decides "current"; earlier ready results become history only.
  const evalCol = c => (c.conflicts.length ? L.resultOf(L.BIO_METHOD, L.BIO_VERSION, { status: 'conflict', reason: `duplicate:${c.conflicts[0]}`, sampleDate: c.date })
    : L.biologicalAge({ ...c, ageAtDraw: ageForDraw(S, c) }, { ...ctxB, urgentHold: urgentIn(c, sex, all, tz) }));
  const bioAll = cols.map(c => ({ col: c, r: evalCol(c) }));
  const bio = bioAll[0]?.r || L.biologicalAge(null, ctxB);
  const bioHistory = hidden.bio ? [] : bioAll.filter(x => x.r.status === 'ready').map(x => ({ date: x.col.date, value: x.r.value, rounded: Math.round(x.r.value), ageAtDraw: x.r.detail.ageAtDraw, version: x.r.version })).reverse();
  const bioCol = bioAll[0]?.col || null;
  // Fitness Age: the person's own saved estimate inputs (S.lg.fit), never booked sessions or steps.
  const f = lg.fit || {};
  const fit = L.fitnessAge({ sex, age: Number.isInteger(f.age) ? f.age : null, waistCm: f.waistCm, rhr: f.rhr, rhrProtocol: f.rhrProtocol, activity: f.activity, date: f.date, pregnant: !!S?.profile?.pregnant }, { hidden: !!hidden.fit });
  // Metabolic Health: fasting labs from the newest CONFIRMED collection, waist and BP within 30 days of it.
  const mcol = cols.find(c => c.confirmed && c.drawId) || null, mm = lg.metab || {};
  const lab = id => { const e = mcol?.entries?.[id]; return e && validEntry(e) && !e.q ? { value: e.value ?? e.si, unit: e.unit || marker(id).units[0], fasting: id === 'glucose' ? true : undefined } : null; };
  const near = d => (mcol ? within30(d, mcol.date) : !!d);
  const metIn = { sex, age: Number.isInteger(lg.age) ? lg.age : Number.isInteger(S?.profile?.age) ? S.profile.age : null, pregnant: !!S?.profile?.pregnant, region: mm.region || null,
    waistCm: mm.waistCm != null && near(mm.waistDate) ? mm.waistCm : null, tg: lab('tg'), hdl: lab('hdl'), glucose: lab('glucose'),
    bp: mm.bp && near(mm.bp.date) ? mm.bp : {}, treat: mm.treat || {} };
  const met = L.metabolicHealth(metIn, { hidden: !!hidden.metab });
  // Recovery Health: answers only; one-tap estimates excluded.
  const rec = L.recoveryHealth(S?.readiness || [], { today, tz, isEstimate, hidden: !!hidden.recov });
  const safety = { urgent: !!lg.urgentSymptom || bio.status === 'urgent-hold', exertionalSymptom: !!lg.exertionalSymptom };
  const next = L.nextAction({ bio, fit, met, rec, safety });
  // QK decision 22 Dec 2026: "compared with your usual week" and sleep, each on its own line beside Recovery Health.
  const recVs = rec.status === 'ready' ? L.recoveryVsUsual(S?.readiness || [], { today, tz, isEstimate }) : null;
  let recSleep = null; try { recSleep = sleepRecent(S, { now, days: 7 }).avg; } catch { recSleep = null; }
  return { bio, bioHistory, bioCol, cols, fit, met, metIn, rec, recVs, recSleep, next, today };
}
