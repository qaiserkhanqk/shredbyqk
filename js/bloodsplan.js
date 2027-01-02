// Bloods plan: blood results DRIVE the plan, the same loop as the weak links (js/weaklinks.js):
//  1. band()      each rule marker's latest result → optimal / borderline / out / urgent, against the LAB'S OWN range
//                 when the report printed one (js/bloods-rules.js has the defaults and their sources).
//  2. update()    after every upload: new changes go in (food, training, recovery, nudge), changes for a marker back in
//                 its optimal band come out, doctor-only and urgent results change nothing but say "see your doctor".
//                 One card per upload lists it all, each change with a "Why" line and Undo.
//  3. effects     foodBias() / rankOptions() feed the existing diet plan (js/food.js personalPlan); forSession() puts
//                 the training changes into the coming sessions (lighter day, easy cardio) within the weak-link
//                 safeguards (equipment, sore areas, rehab pause; js/weaklinks.js usable/daysFor); adjust() and
//                 holdActive() stop any intensity increase for a week after an urgent result.
//  4. retest      a retest date per marker (8–12 weeks); the next upload compares and removes what is back in range.
//  5. coach       forSync() for the dashboard; applyCoachEdits() takes the coach's removals and edits.
//  7. trend       trajectory(): each marker across uploads, improving / steady / worsening against the lab's own range,
//                 with dates; planHistory(): the dated record of what each upload changed in the plan; retestList().
//                 No lab range → no direction (and no plan change, as before). Never a forecast of a future value.
//                 Evidence and limits: docs/research/bloods-trend-evidence-2026-12-14.md.
//  6. nudge       bloods stay optional: nudgeDue() gives at most one gentle reminder a week (no cap); snooze and stop are respected.
// Wording: patterns, never causes; never a diagnosis or a treatment; supplements are "talk to your doctor".
// Pure (no DOM); tests/bloodsplan.test.mjs.
import { nameFoods } from './food-names.js';
import * as B from './bloods.js';
import { RULES, RULE, RETEST_WEEKS, HOLD_DAYS, NUDGE, dishFits, RULES_REVIEW } from './bloods-rules.js';
import { BLOOD_PLAN_SWITCH, isOn, leftOff, agreedMark, switchAllows } from './bloods-switch.js'; // the one on/off switch (27 Dec 2026)
import * as BT from './bloods-tests.js';
import { daysFor, usable, NOTE_PREFIX } from './weaklinks.js';
import { effectsFor, redCellFlag, keyOf as drawKeyOf } from './bloods-context.js'; // the sample's own context can hold a change (23 Dec 2026, build 2)
import { lifeStage } from './lifestage.js'; // the one life-stage answer (23 Dec 2026, female brief)
import { healthFlagsOf } from './health-profile.js';
import { setUrgent, clearUrgent, urgentOpen } from './exercise-safety.js'; // 25 Dec 2026: the one neutral urgent-finding record the activity gate reads
import { bloodsMinor } from './bloods-age.js'; // under-18s: no plan idea from an adult rule (25 Dec 2026); urgent results and holds are untouched
import { syncHeld, guardFlags, holdFor, guardText } from './bloods-guards.js'; // declared conditions hold a suggestion behind "ask first" (23 Dec 2026)

const DAY = 864e5, WEEK = 7 * DAY;
export const CARD_MAX = 10;

export function blank() { return { changes: {}, markers: {}, undone: {}, cards: [], holdUntil: 0, coachAt: 0, ask: {} }; }
export function ensure(S) {
  const w = (S.bloodPlan ||= blank());
  for (const [k, v] of Object.entries(blank())) if (w[k] == null) w[k] = v;
  return w;
}
// Only saved results that can be read reach the plan, signals or supplements (13 Dec 2026 review, clinical.md validation).
const logOf = (S, now = Date.now()) => B.validLog(S?.longevity?.bloods || [], now);
const sexOf = S => S?.profile?.sex || (S?.profile?.gender === 'man' ? 'male' : S?.profile?.gender === 'woman' ? 'female' : null);

/* ---------- 1. Bands ---------- */
const pickSex = (v, sex, id) => (v == null ? null : Array.isArray(v) ? v : v[id] ?? v[sex === 'female' ? 'female' : 'male'] ?? null);
/** The range the band is read against: the lab's own when printed, else the rule's default, else bloods.js typical. */
export function rangeOf(rule, entry, sex) {
  if (entry.lo != null || entry.hi != null) return { lo: entry.lo ?? null, hi: entry.hi ?? null, source: 'lab' };
  const r = pickSex(rule.range, sex, entry.id);
  if (r) return { lo: r[0], hi: r[1], source: 'typical' };
  const t = B.rangeFor(entry, sex); return { lo: t.lo, hi: t.hi, source: t.source === 'none' ? 'none' : 'typical' };
}
/**
 * Where one result sits for this rule. @returns { band: 'optimal'|'borderline'|'out'|'urgent', side: 'low'|'high'|null, range }
 */
const band_ = (...a) => band(...a);
export function band(rule, entry, sex) {
  const v = entry.si, range = rangeOf(rule, entry, sex), a = B.assess(entry, sex);
  const u = rule.urgent || {};
  if (a.level === 'urgent' || a.level === 'review' || (u.below != null && v < u.below) || (u.above != null && v > u.above)
    || (rule.urgentTimesHigh && range.hi != null && v > rule.urgentTimesHigh * range.hi))
    return { band: 'urgent', side: range.lo != null && v < range.lo ? 'low' : range.hi != null && v > range.hi ? 'high' : (u.below != null && v < u.below ? 'low' : 'high'), range };
  if (rule.privateReview && range.source !== 'lab') return {band:'none',side:null,range};
  // No range printed on the report: the result needs its lab range before anything changes. The typical range is shown
  // as information only and never starts a plan action, a Today change or a supplement (13 Dec 2026 review, clinical.md
  // missing range). Urgent values above still go to the doctor route.
  if (range.source !== 'lab') return { band: 'none', side: null, range, needsLabRange: true };
  if (range.lo != null && v < range.lo) return { band: 'out', side: 'low', range };
  if (range.hi != null && v > range.hi) return { band: 'out', side: 'high', range };
  let o = pickSex(rule.optimal, sex, entry.id);
  if (rule.optimalPad && range.lo != null) o = [range.lo + rule.optimalPad, null];
  // Inside the lab's own printed range, the app's preferred target is a preference, not a lab flag (review 12 Dec 2026,
  // same as ferritin 40): band 'preferred', described privately, with no automatic plan, meal, supplement or Today
  // change. (With no lab range the result never gets here: see 'none' above.)
  const pref = 'preferred';
  if (o && o[0] != null && v < o[0]) return { band: pref, side: 'low', range };
  if (o && o[1] != null && v > o[1]) return { band: pref, side: 'high', range };
  return { band: 'optimal', side: null, range };
}
/** The rule's latest result (of any of its markers), and the one before it. */
export function latestFor(rule, log) {
  const xs = (log || []).filter(e => rule.markers.includes(e.id)).sort(B.byTime);
  const last = xs[xs.length - 1] || null, prev = last ? [...xs].reverse().find(e => e.id === last.id && B.dayKey(e.at) < B.dayKey(last.at)) || null : null;
  return { last, prev };
}
/** What to do for one band: { kind: 'plan'|'doctor'|'urgent'|'clear'|'none', actions } */
export function actionsFor(rule, b, sex) {
  if (rule.men && sex !== 'male') return { kind: 'none', actions: [] };
  if (b.band === 'urgent') return { kind: 'urgent', actions: [] };
  if (rule.privateReview || b.band === 'none') return {kind:'none',actions:[]};
  if (b.band === 'optimal' || b.band === 'preferred') return { kind: 'clear', actions: [] }; // preferred: inside the lab range
  const acts = rule[b.side]?.[b.band] || [];
  if ((rule.doctorOnly || []).includes(b.side) || !acts.length) return { kind: b.band === 'out' ? 'doctor' : 'none', actions: [] };
  return { kind: 'plan', actions: acts };
}

/* ---------- Wording ---------- */
const MONTH = t => new Date(t).toLocaleDateString('en-GB', { month: 'long' });
const fmt = (e, si) => B.show(B.marker(e.id), e.unit, si);
const fmtNow = e => B.shown(e).value; // the result itself: the number as typed from the report
export function rangeText(e, r) {
  if (r.source === 'none' || (r.lo == null && r.hi == null)) return 'needs its lab range';
  if (r.source !== 'lab') return `needs its lab range; ${rangeText(e, { ...r, source: 'lab' }).replace('lab range', 'typical range')}, for information only`;
  const name = 'lab range';
  if (r.lo != null && r.hi != null) return `${name} ${fmt(e, r.lo)}–${fmt(e, r.hi)}`;
  return r.lo != null ? `${name} ${fmt(e, r.lo)} and above` : `${name} up to ${fmt(e, r.hi)}`;
}
/** "Ferritin 18 µg/L (lab range 30–400), down from 42 in March". */
export function whyText(rule, e, r, prev) {
  const m = B.marker(e.id), name = rule.markers.length > 1 ? m.name : rule.name;
  const was = prev ? `, ${prev.si > e.si ? 'down' : prev.si < e.si ? 'up' : 'the same as'}${prev.si === e.si ? '' : ' from'} ${fmt(e, prev.si)} in ${MONTH(prev.at)}` : '';
  return `${name} ${fmtNow(e)} ${B.shown(e).unit} (${rangeText(e, r)})${was}`;
}

/* ---------- 2. Update after an upload ---------- */
const keyOf = (rid, aid) => `${rid}:${aid}`;
/**
 * Bring the plan up to date with the saved results. Safe to call often: a rule only acts on a result it hasn't seen.
 * @returns the new card, or null when nothing changed
 */
// A previous version used one ferritin flag to change meals, workouts and
// reminders. Retire only those consequences. Keep independent safety holds.
export function retireLegacyFerritin(w) {
  if (!w) return false;
  // A lighter day the person chose herself (js/connections.js chooseLighter, by: 'person') is hers to keep.
  const legacy = k => (typeof k==='string'?k.split(':')[0]:k?.rule)==='ferritin' && !(k && typeof k==='object' && k.by==='person') && !(typeof k==='string' && w.changes?.[k]?.by==='person');
  let changed=false;
  for (const group of [w.markers,w.changes,w.undone]) {
    for(const [k,v] of Object.entries(group||{})) if(legacy(k)||legacy(v)){delete group[k];changed=true}
  }
  if (w.cards) w.cards=w.cards.filter(c=>{
    const keys=['added','kept','removed','doctor','urgent'];
    if(!keys.some(k=>c[k]?.some(legacy)))return true;
    changed=true;
    for(const k of keys) if(c[k]) c[k]=c[k].filter(x=>!legacy(x));
    return keys.some(k=>c[k]?.length);
  });
  return changed;
}
/** A result older than this never changes the plan or suggests a supplement: it is due for a retest instead.
 *  [J] one year is our judgement: a cautious cut that only ever STOPS a suggestion. Urgent results are exempt (they
 *  keep their route however old). No source; a clinician should set it per test. */
export const STALE_DAYS = 365;
/**
 * The latest saved result for one marker under this file's rule, for any screen that reads a single value (Food's
 * supplement guide and Muhammad's supplement answer read vitamin D through this, journey brief, 19 Dec 2026): only valid
 * saved results (B.validLog: confirmed before saving, a corrected report replaces the old one, a removed one is gone),
 * the latest by sample date, and nothing when it is over STALE_DAYS old. Returns the entry or null.
 */
export function freshLatest(S, markerId, now = Date.now()) {
  const xs = logOf(S, now).filter(e => e.id === markerId).sort(B.byTime), e = xs[xs.length - 1] || null;
  return e && now - e.at <= STALE_DAYS * DAY ? e : null;
}
const sigOf = (e, stale, sw) => JSON.stringify([...(isOn(sw) ? [agreedMark(sw)] : []), e.id, e.at, e.si, e.unit || null, e.lo ?? null, e.hi ?? null, !!stale]);
/* ---------- 25 Dec 2026 (Digital Twin brief 07.01): urgent results and the one activity gate ---------- */
/** What the health profile adds to a result's reading: a declared diabetes or glucose-lowering medicine. */
export const urgentContext = S => B.resultContext(S);
/** The safety alerts for this member's saved results (js/bloods.js safetyAlerts), read with their health profile. */
export const safetyAlertsFor = (S, now = Date.now(), extra = []) => B.safetyAlerts([...(Array.isArray(S?.longevity?.bloods) ? S.longevity.bloods : []), ...extra], sexOf(S), urgentContext(S), now);
/** Urgent findings that are open now: the latest confirmed result of a marker is past an urgent line. Old results with a
 *  newer one saved are history and are not in this list; unconfirmed and conflicting values are not in it either. */
export const urgentFindings = (S, now = Date.now()) => safetyAlertsFor(S, now).filter(a => a.kind === 'urgent');
const findingKey = a => `${a.entry.id}|${a.entry.at}|${a.entry.si}`;
/**
 * Re-derive the bloods department's urgent hold from the stored results and record it in the neutral place the
 * activity gate reads (js/exercise-safety.js setUrgent 'bloods'). Safe to call at startup and after every change.
 *   open:   a current urgent finding this department has not seen lifted  → setUrgent (exercise promotion closes)
 *   closed: no such finding (a newer eligible result, a correction or a deletion) → clearUrgent
 * A hold the member lifted by recording a doctor's clearance (clearByDoctor) is not re-opened for the same results;
 * only a new urgent result opens it again. The gate's own record holds no value, marker or symptom; this department's
 * note of which results it has already raised stays in S.bloodPlan.
 * @returns {{ open: boolean, findings: number }}
 */
export function syncBloodsUrgent(S, now = Date.now()) {
  if (!S || !Array.isArray(S?.longevity?.bloods)) return { open: urgentOpen(S || {}).includes('bloods'), findings: 0 }; // results not loaded: never a reason to lift or set a hold
  const w = ensure(S), g = (w.urgentGate ||= { keys: {}, set: false }), had = urgentOpen(S).includes('bloods');
  const cur = urgentFindings(S, now), keys = new Set(cur.map(findingKey));
  if (g.set && !had) { for (const k of Object.keys(g.keys)) g.keys[k] = 'cleared'; g.set = false; } // lifted outside this module: a doctor's clearance
  for (const k of Object.keys(g.keys)) if (!keys.has(k)) delete g.keys[k];
  for (const k of keys) g.keys[k] ||= 'open';
  const need = Object.values(g.keys).includes('open');
  if (need) { setUrgent(S, 'bloods', { now }); g.set = true; }
  else if (had) { clearUrgent(S, 'bloods', now); g.set = false; }
  return { open: need, findings: cur.length };
}
/* ---------- 25 Dec 2026 (Digital Twin brief 07.04): a kidney result that needs a doctor's view first ---------- */
// KDIGO 2024 CKD guideline, section 3.3.1 (protein intake in CKD G3 to G5, and no high protein intake in CKD at risk
// of progression): G3 starts under an eGFR of 60 mL/min/1.73 m2. One result under 60 is NOT a diagnosis (CKD needs
// time and a clinician), so the app says nothing about a condition. It only stops setting its own training-level
// protein target and supplement doses until a doctor has seen the result. No lower target is put in its place.
export const RENAL_REVIEW_EGFR = 60;
/** The latest usable eGFR result when it is under the line, else null. Unconfirmed and conflicting values never count. */
export function renalReviewOf(S) {
  const xs = logOf(S).filter(e => e.id === 'egfr').sort(B.byTime), e = xs[xs.length - 1] || null;
  return e && e.si < RENAL_REVIEW_EGFR ? e : null;
}
/**
 * Keep S.profile.renalReview in step with the saved results, so the food targets (js/nutrition.js targets, which sees
 * only the profile) can withhold. It holds the sample time only, never the value. A newer eGFR at or above the line,
 * a correction or a deletion removes it; a list that is not loaded changes nothing.
 */
export function syncRenalReview(S, now = Date.now()) {
  if (!S || !Array.isArray(S?.longevity?.bloods)) return !!S?.profile?.renalReview;
  const e = renalReviewOf(S), p = (S.profile ||= {});
  if (e) { if (p.renalReview?.sampleAt !== e.at) p.renalReview = { sampleAt: e.at, since: now }; }
  else if (p.renalReview) delete p.renalReview;
  return !!e;
}
export function update(S, now = Date.now(), { sw = BLOOD_PLAN_SWITCH } = {}) {
  const w = ensure(S), log = logOf(S, now), sex = sexOf(S);
  if (isOn(sw)) askAgain(w, sw);
  syncBloodsUrgent(S, now);
  syncRenalReview(S, now);
  const card = { id: `bp_${now}`, at: now, day: null, added: [], kept: [], removed: [], doctor: [], urgent: [] };
  retireLegacyFerritin(w);
  for (const c of Object.values(w.changes)) if (['vitDFoods', 'b12Foods'].includes(c.action)) c.text = foodText(S, { id: c.action, text: c.text }); // an allergy told since
  for (const rule of RULES) {
    if(rule.privateReview)continue;
    const { last: e, prev } = latestFor(rule, log);
    // Result deleted: remove everything this rule added (review 12 Dec 2026). Only when the results list is really
    // loaded; a missing list is an incomplete load, never a deletion.
    if (!e && Array.isArray(S?.longevity?.bloods)) {
      const mine = Object.values(w.changes).filter(c => c.rule === rule.id);
      for (const c of mine) delete w.changes[c.key];
      if (mine.length) card.removed.push({ rule: rule.id, why: `${rule.name}: result removed`, back: false, keys: mine.map(c => c.key), texts: mine.map(c => c.text) });
      delete w.markers[rule.id];
      // The result itself was deleted: its hold goes too (other urgent results keep theirs).
      if (w.urgentOpen?.[rule.id]) { delete w.urgentOpen[rule.id]; if (!Object.keys(w.urgentOpen).length) w.holdUntil = Math.min(w.holdUntil || 0, now); }
    }
    if (!e || !B.marker(e.id)) continue;
    // The cache key is the whole result (value, unit, lab range) plus whether it is over a year old, so a corrected range
    // or the passing of time re-evaluates: retained state always equals a fresh evaluation (13 Dec 2026 review, clinical.md
    // correction and aging).
    const stale = now - e.at > STALE_DAYS * DAY, sig = sigOf(e, stale, sw);
    const seen = w.markers[rule.id]; if (seen && seen.sig === sig) continue;
    const b = band(rule, e, sex), why = whyText(rule, e, b.range, prev);
    // Urgent values still reach the doctor route even when old; everything else waits for a fresh result.
    const what0 = actionsFor(rule, b, sex), what = stale && what0.kind !== 'urgent' ? { kind: 'stale', actions: [] } : what0;
    card.day = Math.max(card.day || 0, e.at);
    const mine = Object.values(w.changes).filter(c => c.rule === rule.id);
    const want = (what.kind === 'plan' ? what.actions : []).filter(a => !(isOn(sw) && a.area !== 'nudge' && !switchAllows(rule.id, a.id, sw))), // ideas left off are not suggested
       wantKeys = new Set(want.map(a => keyOf(rule.id, a.id)));
    // Out: everything this rule had that the new band doesn't ask for.
    const gone = mine.filter(c => !wantKeys.has(c.key));
    for (const c of gone) delete w.changes[c.key];
    if (gone.length) card.removed.push({ rule: rule.id, why, back: b.band === 'optimal', keys: gone.map(c => c.key), texts: gone.map(c => c.text) });
    if (what.kind === 'urgent') { card.urgent.push({ rule: rule.id, why });
      // An urgent result holds until the person says it has been seen to, however old it gets (13 Dec 2026 review).
      if (!(w.resolved?.[rule.id] >= e.at)) { if (w.urgentOpen?.[rule.id]?.sampleAt !== e.at) w.holdUntil = Math.max(w.holdUntil || 0, now + HOLD_DAYS * DAY); (w.urgentOpen ||= {})[rule.id] = { sampleAt: e.at, why }; } }
    else if (w.urgentOpen?.[rule.id] && w.urgentOpen[rule.id].sampleAt < e.at) delete w.urgentOpen[rule.id]; // a newer, non-urgent result
    if (what.kind === 'doctor') card.doctor.push({ rule: rule.id, why });
    for (const a of want) {
      const key = keyOf(rule.id, a.id);
      if (w.changes[key]) { Object.assign(w.changes[key], { text: foodText(S, a), why, sampleAt: e.at, band: b.band }); card.kept.push(key); continue; }
      if (w.undone[key] != null && w.undone[key] >= e.at) continue; // undone for this result: only a newer one brings it back
      // 18 Dec 2026 (department finding L1): a new change is PROPOSED, not applied. It waits in the one plan preview
      // (preview() below) until the person accepts, changes or declines it. "See your doctor" notes change nothing in the
      // plan, so they are information from the start.
      w.changes[key] = { key, rule: rule.id, action: a.id, area: a.area, kind: a.kind || a.id, text: foodText(S, a), why, band: b.band, side: b.side,
        sampleAt: e.at, since: now, ...(a.perWeek ? { perWeek: a.perWeek } : {}), startIndex: 0, ...(a.area === 'nudge' ? {} : { pending: true }) };
      card.added.push(key);
    }
    const retestAt = stale ? now : ['optimal', 'preferred', 'none'].includes(b.band) ? null : Math.max(e.at + (rule.retestWeeks || RETEST_WEEKS) * WEEK, now + 2 * WEEK);
    w.markers[rule.id] = { band: b.band, side: b.side, sampleAt: e.at, si: e.si, unit: e.unit, id: e.id, retestAt, why, sig, ...(stale ? { stale: true } : {}) };
  }
  syncHeld(S, w, c => { const e = RULE[c.rule] && latestFor(RULE[c.rule], log).last, fx = e ? effectsFor(S, e) : null; return !!fx && (fx.gate || !!fx.hold); }); // 23 Dec 2026: a declared condition or medicine holds a change behind "ask your doctor first"
  if (isOn(sw)) syncWaits(S, w, now); else for (const c of Object.values(w.changes)) delete c.wait;
  if (!card.added.length && !card.removed.length && !card.doctor.length && !card.urgent.length) return null;
  remember(w, card, now); // 14 Dec 2026 5/5 work (bloods): the dated "what changed in your plan" record
  // One card per upload: results saved on the same sample day join the card that is still open.
  const open = w.cards.find(c => !c.done && c.day && card.day && B.dayKey(c.day) === B.dayKey(card.day));
  if (open) { for (const k of ['added', 'kept', 'removed', 'doctor', 'urgent']) open[k] = [...(open[k] || []), ...card[k]]; open.at = now; w.cards = w.cards.slice(-CARD_MAX); return open; }
  w.cards.push(card); w.cards = w.cards.slice(-CARD_MAX);
  return card;
}
/* ---------- 2a. What the switch adds (27 Dec 2026, js/bloods-switch.js) ---------- */
// While the switch was off, "accept" meant "keep as a note, my plan stays as it is". Those answers are not agreement to
// a change, so they are asked once more. A lighter day the member chose herself (by: 'person') is left alone.
function askAgain(w, sw) {
  for (const c of Object.values(w.changes)) if (c.area !== 'nudge' && !c.pending && !c.coachRemoved && c.by !== 'person' && c.agreed !== agreedMark(sw)) { c.pending = true; delete c.acceptedAt; }
}
/** Reasons a change waits that are about the results or a missing answer, not a declared condition. */
export const WAITS = Object.freeze({
  health: 'Tell us about any health conditions or medicines first, in your profile.',
  disagree: 'Two of your results do not agree. Ask your doctor which one to go by.',
  redcell: 'Your red blood cell results can throw HbA1c off. Ask your doctor which sugar test to go by.',
  limit: 'The report gives a limit, not an exact number. Ask your doctor about it.',
});
export const DISAGREE_DAYS = 30; // [J] HbA1c and fasting glucose taken this close together should tell the same story
const saidHealth = S => healthFlagsOf(S).size > 0 || S?.food?.supp?.confirmedNone === true || S?.profile?.healthConfirmedNone === true;
/** Lighter, more careful changes: these never wait for the health questions and stay on during an urgent hold. */
export const CAREFUL = Object.freeze(['lighterDay', 'deloadCheck', 'watchFatigue', 'sleepUp']);
function waitFor(S, c, log, sex) {
  const rule = RULE[c.rule], e = rule && latestFor(rule, log).last; if (!e) return null;
  if (!CAREFUL.includes(c.action) && !saidHealth(S)) return 'health';
  if ((e.q === '<' && c.side === 'high') || (e.q === '>' && c.side === 'low')) return 'limit'; // "<5" may be well inside the range
  if (c.rule === 'hba1c' || c.rule === 'glucose') {
    const other = latestFor(RULE[c.rule === 'hba1c' ? 'glucose' : 'hba1c'], log).last;
    if (other && Math.abs(other.at - e.at) <= DISAGREE_DAYS * DAY) { const b = band(RULE[other.id], other, sex); if (b.band !== 'none' && !(['out', 'urgent'].includes(b.band) && b.side === 'high')) return 'disagree'; }
  }
  if (c.rule === 'hba1c') {
    const hb = latestFor(RULE.hb, log).last;
    if (redCellFlag(S, drawKeyOf(e)) || (hb && ['out', 'urgent'].includes(band(RULE.hb, hb, sex).band))) return 'redcell';
  }
  return null;
}
/** The one line saying what a change waits for, or null. */
export const waitText = c => (c?.held ? guardText(c.held) : c?.wait ? WAITS[c.wait] || null : null);
function syncWaits(S, w, now) {
  const log = logOf(S, now), sex = sexOf(S);
  for (const c of Object.values(w.changes)) { if (c.area === 'nudge') continue; const why = waitFor(S, c, log, sex); if (why) c.wait = why; else delete c.wait; }
}
/**
 * May this accepted change act on the plan now? The default answer to every "approved?" question in this file, so the
 * switch, the left-off list, the member's own agreement, the waits above and an urgent hold are all read in one place.
 * Called with only (rule, action) it answers for the idea itself.
 */
export const allowedBy = (sw = BLOOD_PLAN_SWITCH) => (rule, action, c = null, w = null) => switchAllows(rule, action, sw)
  && (!c || c.pending || c.agreed === agreedMark(sw)) && !c?.wait
  && !(w && !CAREFUL.includes(action) && holdActive(w)); // an open urgent result: nothing new is added until a doctor has seen it
const allowed = allowedBy();
/** Before a screen reads the training changes: a condition, medicine or life stage added since the last update holds
 *  them at once, as foodBias() already does for food (27 Dec 2026). It only adds holds; update() is what lifts one. */
export function holdNow(S) {
  const flags = guardFlags(S);
  for (const c of Object.values(S?.bloodPlan?.changes || {})) { const g = c.area !== 'nudge' && !c.held && holdFor(flags, c.rule, c.action); if (g) c.held = g.id; }
}
/** Undo one change: out of the plan now, and not back for this result (a newer report can bring it back). */
export function undo(S, key) {
  const w = ensure(S), c = w.changes[key]; if (!c) return false;
  delete w.changes[key]; w.undone[key] = c.sampleAt;
  for (const card of w.cards) if ((card.added || []).includes(key)) (card.undone ||= []).push(key);
  return true;
}
/* ---------- 2b. One plan preview (18 Dec 2026, department finding L1) ---------- */
// Raised results used to add every rule's changes at once (HbA1c + glucose + triglycerides + CRP = 21 lines, "walk after
// meals" three times, "see your doctor" four times), with no preview. Now every new change waits here, grouped by what
// it touches, each one listed ONCE however many results asked for it, with the results behind it (date, value and unit,
// the lab's printed range, how the number got into the app). Nothing in it applies until the person accepts; she can
// untick any line or ask for fewer sessions first (change), or decline. No new thresholds: the same rules decide what
// is suggested. Every rule in js/bloods-rules.js is coaching judgement still waiting for clinical review, and the
// preview says so (RULES_REVIEW).
export const DOMAINS = Object.freeze([
  { id: 'calories', label: 'Calories', none: 'No change: your calorie and portion amounts stay the same.' },
  { id: 'meals', label: 'Meals', none: 'No change.' },
  { id: 'activity', label: 'Activity', none: 'No change.' },
  { id: 'strength', label: 'Strength training', none: 'No change.' },
  { id: 'stress', label: 'Stress', none: 'No change.' },
  { id: 'recovery', label: 'Recovery and sleep', none: 'No change.' },
]);
const DOMAIN_OF = { easyCardio: 'activity', walkAfterMeals: 'activity', daylight: 'activity', lighterDay: 'strength', deloadCheck: 'strength', sleepUp: 'recovery', watchFatigue: 'recovery' };
export const domainOf = c => (c.area === 'food' ? 'meals' : DOMAIN_OF[c.action] || DOMAIN_OF[c.kind] || (c.area === 'training' ? 'strength' : c.area === 'recovery' ? 'recovery' : null));
/** How a saved result got into the app, for the preview (extraction quality). */
export function extraction(e) {
  const how = e?.via === 'report' ? (e.auto ? 'Read from your report by the app' : 'Read from your report and confirmed by you') : e?.via === 'typed' ? 'Typed in by you' : 'How it was entered was not recorded';
  const notes = [];
  if (e?.q) notes.push(`the report printed "${e.q}", so the exact number is not known`);
  if (e?.lo == null && e?.hi == null) notes.push('no lab range saved');
  return { via: e?.via || null, text: notes.length ? `${how}; ${notes.join('; ')}.` : `${how}.`, exact: !e?.q, labRange: e?.lo != null || e?.hi != null };
}
/** What the preview says while the switch is on: no claim about who has read the rules. */
export const PLAN_LINE = Object.freeze({ status: 'on', text: 'Coaching ideas, not medical advice.' });
/**
 * The one plan preview, or null when nothing is waiting.
 * @returns { id, review, groups: [{ id, label, items: [{ id, text, keys, reasons, perWeek, maxPerWeek }], none }],
 *   doctor: [string], sources: [{ rule, name, value, unit, date, range, extraction }], count }
 */
export function preview(S, { approved = allowed } = {}) {
  if (typeof approved !== 'function') approved = allowed;
  if (bloodsMinor(S?.profile)) return null; // under 18: no plan preview from adult rules
  const w = S?.bloodPlan, waiting = pendingChanges(w); if (!waiting.length) return null;
  const log = logOf(S), sex = sexOf(S), items = new Map();
  for (const c of waiting) {
    const d = domainOf(c); if (!d) continue;
    const id = `${d}:${c.action}`, it = items.get(id) || { id, domain: d, action: c.action, text: c.text, keys: [], reasons: [], rules: [], perWeek: null, maxPerWeek: null, infoOnly: false, ready: 0, waits: [] };
    const stop = waitText(c);
    if (!stop) it.ready++; else if (!it.waits.includes(stop)) it.waits.push(stop);
    if (!approved(c.rule, c.action)) it.infoOnly = true; // one unreviewed rule behind a line is enough: it stays a note
    it.keys.push(c.key); if (!it.reasons.includes(c.why)) it.reasons.push(c.why); if (!it.rules.includes(c.rule)) it.rules.push(c.rule);
    // The same session asked for by several results is still one session (forSession applies it once): the largest ask.
    if (c.perWeek) it.perWeek = it.maxPerWeek = Math.max(it.perWeek || 0, c.perWeek);
    items.set(id, it);
  }
  for (const it of items.values()) { if (!it.ready) it.infoOnly = true; else it.waits = []; } // held or waiting behind every result: it changes nothing yet
  const groups = DOMAINS.map(g => ({ id: g.id, label: g.label, items: [...items.values()].filter(i => i.domain === g.id), none: g.none }));
  const ruleIds = [...new Set(waiting.map(c => c.rule))];
  const doctor = [...new Set(active(w).filter(c => c.area === 'nudge' && ruleIds.includes(c.rule)).map(c => c.text))];
  const sources = ruleIds.map(rid => {
    const rule = RULE[rid], e = rule && latestFor(rule, log).last; if (!e) return null;
    const r = rangeOf(rule, e, sex), v = B.shown(e);
    return { rule: rid, name: rule.markers.length > 1 ? B.marker(e.id)?.name || rule.name : rule.name, value: v.value, unit: v.unit, at: e.at, date: fmtDay(e.at),
      range: rangeText(e, r), rangeSource: r.source, extraction: extraction(e) };
  }).filter(Boolean);
  const keys = waiting.map(c => c.key).sort();
  const all = [...items.values()];
  return { id: `bpp_${keys.join('|')}`, review: isOn() && approved === allowed ? PLAN_LINE : RULES_REVIEW, groups, doctor, sources, count: items.size, keys, infoOnly: all.length > 0 && all.every(i => i.infoOnly) };
}
/**
 * The person's answer to the preview. how: 'accept' (the keys she kept ticked), 'decline' (the keys), with optional
 * edits { perWeek: { [action]: n } } for a training line ("change": fewer sessions than suggested, never more).
 * Keys not named stay waiting. A declined change does not come back for the same result; a newer result can suggest it
 * again (the same rule as Undo). @returns { accepted: [key], declined: [key] }
 */
export function decide(S, how, keys = null, edits = {}, now = Date.now()) {
  const w = ensure(S), out = { accepted: [], declined: [] };
  const pick = keys ? new Set(keys) : new Set(pendingChanges(w).map(c => c.key));
  const lines = [];
  for (const c of pendingChanges(w)) {
    if (!pick.has(c.key)) continue;
    if (how === 'accept') {
      const pw = edits?.perWeek?.[c.action];
      if (c.area === 'training' && pw != null && +pw >= 1 && +pw <= (c.perWeek || 1)) c.perWeek = Math.round(+pw);
      delete c.pending; c.acceptedAt = now; if (isOn()) c.agreed = agreedMark(); // agreed to a change, not just to a note
      out.accepted.push(c.key); lines.push({ kind: 'added', rule: c.rule, text: c.text, why: c.why });
    } else if (how === 'decline') {
      delete w.changes[c.key]; w.undone[c.key] = c.sampleAt; out.declined.push(c.key); lines.push({ kind: 'declined', rule: c.rule, text: c.text, why: c.why });
    }
  }
  if (lines.length) { (w.history ||= []).push({ at: now, day: null, lines }); w.history = w.history.slice(-TRAJ.historyMax); }
  return out;
}
export function closeCard(S, id) { const c = ensure(S).cards.find(x => x.id === id); if (c) c.done = true; return !!c; }
/** The newest card still to show, or null. */
export const openCard = w => [...(w?.cards || [])].reverse().find(c => !c.done) || null;
/** The two food sentences that name common allergens, with only the foods this member may have (1 Jan 2027). Words only. */
function foodText(S, a) {
  const l = a.id === 'vitDFoods' ? nameFoods(S, [['oily fish', 'fish'], ['eggs', 'egg'], ['milk with added vitamin D', 'dairy']], 'and') : a.id === 'b12Foods' ? nameFoods(S, [['eggs', 'egg'], ['dahi', 'dairy'], ['milk', 'dairy'], ['fish', 'fish'], ['meat', 'meat']], 'and') : null;
  return l == null ? a.text : a.id === 'vitDFoods' ? (l ? `Foods with some vitamin D: ${l}` : 'Foods with added vitamin D that suit you') : l ? `Foods with B12: ${l}` : 'Foods with added B12 that suit you';
}
/** Active changes: accepted by the person (proposals still in the preview and coach removals excluded). */
export const active = w => Object.values(w?.changes || {}).filter(c => !c.coachRemoved && !c.pending);
/**
 * The accepted changes that are allowed to change the plan: only those from a rule with a recorded clinical review
 * (js/bloods-rules.js RULE_REVIEW; 22 Dec 2026, one-phone brief §4). Everything that alters a session, the meal order
 * or today's notes reads this, never active(). `approved` can be passed by a test to exercise the mechanics.
 */
export const applied = (w, approved = allowed) => active(w).filter(c => approved(c.rule, c.action, c, w) && !c.held); // held: js/bloods-guards.js
/** Accepted suggestions kept as notes only: their rule has no recorded review, so they change nothing. */
export const notesOnly = (w, approved = allowed) => active(w).filter(c => c.area !== 'nudge' && (!approved(c.rule, c.action, c, w) || c.held));
/** Changes proposed from results and not yet accepted or declined (the plan preview). */
export const pendingChanges = w => Object.values(w?.changes || {}).filter(c => c.pending && !c.coachRemoved);
export const changeText = c => c.coachNote ? `${c.text}. Your coach: ${c.coachNote}` : c.text;

/* ---------- 3a. Food: preferences for the existing diet plan ---------- */
/**
 * @returns { prefer: Set<dietplan food id>, less: Set, dishes: [dish id], avoid: [dish id], tips: [string] }
 * Dishes are filtered by their diet (js/dietplan.js DIETS); `has` says which dish ids exist in the food list.
 */
export function foodBias(S, { diet, has = () => true, approved = allowed } = {}) {
  const d = diet || S?.food?.planAnswers?.diet || S?.profile?.diet || 'all', out = { prefer: new Set(), less: new Set(), dishes: [], avoid: [], tips: [] };
  if (bloodsMinor(S?.profile)) return out; // under 18: blood results do not re-order meals
  const flags = guardFlags(S); // read again now: a condition added since the last update holds at once
  for (const c of applied(S?.bloodPlan, approved)) {
    if (c.area !== 'food' || holdFor(flags, c.rule, c.action)) continue;
    const a = RULE[c.rule] && [...(RULE[c.rule][c.side]?.borderline || []), ...(RULE[c.rule][c.side]?.out || [])].find(x => x.id === c.action); if (!a) continue;
    a.prefer.forEach(x => out.prefer.add(x)); a.less.forEach(x => out.less.add(x));
    for (const x of a.dishes) if (has(x) && dishFits(x, d)) (a.less.length ? out.avoid : out.dishes).push(x);
    out.tips.push(...a.tips);
  }
  for (const x of out.less) out.prefer.delete(x);
  out.dishes = [...new Set(out.dishes)]; out.avoid = [...new Set(out.avoid)]; out.tips = [...new Set(out.tips)];
  return out;
}
/** A plan option's score: foods to have more of count +1, foods to have less of −1. */
export const optionScore = (o, bias) => (o?.items || []).reduce((s, it) => s + (bias.prefer.has(it.id) ? 1 : 0) - (bias.less.has(it.id) ? 1 : 0), 0);
/** The meal's options with the bloods preferences first (stable: equal scores keep their order). Amounts unchanged. */
export function rankOptions(options = [], bias) {
  if (!bias || (!bias.prefer.size && !bias.less.size)) return options;
  return options.map((o, i) => ({ o, i, s: optionScore(o, bias) })).sort((a, b) => b.s - a.s || a.i - b.i).map(x => x.o);
}
/** Whole diet plan: every meal's options re-ranked. Returns the same plan object. */
export function rankPlan(plan, bias) {
  for (const m of plan?.meals || []) if (m.options?.length > 1) m.options = rankOptions(m.options, bias);
  return plan;
}

/** Fish joins the foods the meals are made from when the member agreed to it (31 Dec 2026): ranking alone could not bring
 *  in a dish nobody had chosen. Fish only [J]: never more red meat because of a low B12 or iron result. Diet, allergies,
 *  refused foods and condition guards still remove it when the plan is made. The saved answers are not altered. */
export const BLOOD_FOODS = Object.freeze(['salmon', 'fish']);
export function withBloodFoods(a, bias) {
  const main = a?.likes?.main || [], add = BLOOD_FOODS.filter(x => bias?.prefer?.has(x) && !bias.less.has(x) && !main.includes(x));
  return add.length ? { ...a, likes: { ...a.likes, main: [...main, ...add] } } : a;
}
/** What the blood results ask of the meals, as one string: a plan made under another one is made again. */
export const biasKey = b => (b && (b.prefer.size || b.less.size) ? `${[...b.prefer].sort()}|${[...b.less].sort()}` : '');
/** The message after "Add the ticked changes": what waits for a doctor is not called added. */
export function acceptedLine(w, keys = []) {
  const got = keys.map(k => w?.changes?.[k]).filter(c => c && c.area !== 'nudge'), waits = holdActive(w) ? got.filter(c => !CAREFUL.includes(c.action)) : [];
  if (waits.length) return waits.length === got.length ? 'Saved. These start once a doctor has seen your result.' : 'Saved. The lighter changes start now, the rest once a doctor has seen your result.';
  return notesOnly(w).length && !applied(w).filter(c => c.area !== 'nudge').length ? 'Kept as notes for your doctor. Your plan stays as it is.' : 'Added to your plan. You can undo any of them on the Bloods page.';
}

/* ---------- 3b. Training: into the coming sessions ---------- */
const isCardio = (lib, id) => { const x = lib[id]; return !!x && (x.finisher || x.kind === 'run' || x.kind === 'cardio' || /^(cardio|walk$|run|bike)/.test(id)); };
const isOurs = it => String(it[4] || '').startsWith(NOTE_PREFIX) || /^Rehab/.test(it[4] || '');
export const CARDIO_NOTE = `${NOTE_PREFIX}easy cardio · from your bloods plan`;
/**
 * One session with the bloods training changes in. items: [[id, sets, reps, rest, note?]].
 * ctx: { have, pain, avoid, impact, rehabPaused, rehabProgramme, dayIndex, planLen, cap }.
 * @returns { items, lighter: bool, cardio: id|null, notes: [string] }
 */
export function forSession(items, state, lib, ctx = {}) {
  const res = { items: (items || []).map(it => it.slice()), lighter: false, cardio: null, notes: [] };
  if (!items?.length || ctx.rehabPaused) return res;
  const ch = applied(state, typeof ctx.approved === 'function' ? ctx.approved : allowed).filter(c => c.area === 'training'), n = Math.max(1, ctx.planLen || 1), day = (ctx.dayIndex || 0) % n;
  const on = c => daysFor({ perWeek: c.perWeek || 1, startIndex: (c.startIndex || 0) + (c.kind === 'easyCardio' ? 1 : 0) }, n).includes(day);
  // Lighter day (low iron) or a deload check (raised CRP): one set fewer on the extras, never the first two lifts.
  const light = ch.find(c => (c.kind === 'lighterDay' || c.kind === 'deloadCheck') && on(c));
  if (light) {
    const main = res.items.filter(it => !isOurs(it)).slice(0, 2).map(it => it[0]);
    res.items = res.items.map(it => (isOurs(it) || main.includes(it[0]) || +it[1] <= 2 ? it : [it[0], +it[1] - 1, ...it.slice(2)]));
    res.lighter = true;
    res.notes.push(light.kind === 'deloadCheck' ? 'Deload check today: if you feel run-down, keep it light. One set fewer on the extras.' : 'Lighter day from your bloods plan: one set fewer on the extras.');
  }
  // Easy cardio (sugar, lipids): at the end, unless the session already has cardio or it's a rehab programme.
  const cardio = ch.find(c => c.kind === 'easyCardio' && on(c));
  if (cardio && !ctx.rehabProgramme && !res.items.some(it => isCardio(lib, it[0]))) {
    const id = ctx.cap ? 'cardio10' : 'cardio20';
    if (usable(lib, id, ctx)) { res.items.push([id, 1, `${(lib[id].hold || 600) / 60} min`, 0, CARDIO_NOTE]); res.cardio = id; }
  }
  if (ch.some(c => c.kind === 'deloadCheck') && !light) res.notes.push('Your bloods plan has a weekly deload check: if you feel run-down, take today lighter.');
  return res;
}
/** Recovery and nudge lines for today (the workout card). */
export function todayNotes(state, approved = allowed) {
  const seen = new Set();
  return applied(state, approved).filter(c => c.area === 'recovery' && !seen.has(c.action) && seen.add(c.action)).map(changeText);
}
/** An urgent result in the last week, or one not yet marked as seen to: no training intensity increase. */
export const holdActive = (state, now = Date.now()) => (state?.holdUntil || 0) > now || Object.keys(state?.urgentOpen || {}).length > 0
  || Object.values(state?.urgentGate?.keys || {}).includes('open'); // 25 Dec 2026: any open urgent result, including markers with no plan rule (potassium)
/** "I've seen a doctor about this": the person resolves the urgent hold for one rule's result (or all). */
export function resolveUrgent(S, ruleId = null, now = Date.now()) {
  const w = ensure(S), open = w.urgentOpen || {}, ids = ruleId ? [ruleId] : Object.keys(open);
  let n = 0; for (const id of ids) if (open[id]) { (w.resolved ||= {})[id] = open[id].sampleAt; delete open[id]; n++; }
  if (n && !Object.keys(open).length) w.holdUntil = Math.min(w.holdUntil || 0, now);
  return n > 0;
}
/** The day's adjustment (js/personal.js combine), with no added sets while the hold is on. */
export function adjust(r, state, now = Date.now()) {
  if (!holdActive(state, now)) return r;
  const note = 'No increase this week: please see your doctor about your blood result first.';
  if (!r) return { level: 'normal', load: 1, setDelta: 0, note };
  return { ...r, setDelta: Math.min(0, r.setDelta || 0), note: [r.note, note].filter(Boolean).join(' ') };
}

/* ---------- 5. Coach ---------- */
/** What the coach dashboard sees: the latest result per rule marker with its band, and the changes made. */
/** For the coach: 'never' (no results uploaded), 'retest' (a retest date reached) or 'current'. */
export const bloodsStatus = (S, now = Date.now()) => (!logOf(S, now).length ? 'never' : retestsDue(S, now).length ? 'retest' : 'current');
export function forSync(S) {
  // QK, 13 Dec 2026: "the blood test should be visible" to the coach. A linked coach sees blood results; the client is
  // told when connecting (index.html #clStep3, privacy.html) and can switch it off on the Bloods screen
  // (S.profile.shareBloods === false). Off → no marker names, values, ranges, reasons or dates (review, clinical.md).
  // 22 Dec 2026 (QK one-phone brief §4, "default sensitive sharing to off and honour revocation"): shared only after
  // the person switches it on themselves (S.profile.shareBloods === true, with shareBloodsAt). No choice yet = off.
  // This replaces the 13 Dec default of on-unless-switched-off.
  if (S?.profile?.shareBloods !== true) return { status: 'private', results: [], changes: [], hold: null };
  // Under 18 (js/bloods-age.js, 25 Dec 2026): no band, reason or plan idea from an adult rule goes to a coach. The one
  // thing kept, for a member who had switched sharing on, is the training hold itself (a date, no marker or value), so
  // a coach does not add load while an urgent result is open. The Bloods page no longer offers the sharing switch to an
  // under-18, so this is also what stops an old "on" from sending adult readings.
  if (bloodsMinor(S?.profile)) return { status: 'private', results: [], changes: [], hold: holdActive(S?.bloodPlan) ? S.bloodPlan.holdUntil : null };
  // Coach linking alone does not authorise disclosing a private marker.
  const publicLog=logOf(S).filter(e=>e.id!=='ferritin');
  if(!publicLog.length && !holdActive(S?.bloodPlan))return {status:'never',results:[],changes:[],hold:null};
  S={...S,longevity:{...S.longevity,bloods:publicLog}};
  const w = S?.bloodPlan; if (!w && !logOf(S).length) return { status: 'never', results: [], changes: [], hold: null };
  if (!w) return { status: bloodsStatus(S), results: [], changes: [], hold: null };
  return {
    status: bloodsStatus(S),
    results: Object.entries(w.markers || {}).filter(([k])=>k!=="ferritin").map(([rule, m]) => ({ rule, name: RULE[rule]?.name || rule, why: m.why, band: m.band, side: m.side, at: m.sampleAt, retestAt: m.retestAt })),
    changes: Object.values(w.changes || {}).filter(c=>c.rule!=="ferritin").map(c => ({ key: c.key, rule: c.rule, area: c.area, text: c.text, why: c.why, since: c.since, perWeek: c.perWeek || null, removed: !!c.coachRemoved, note: c.coachNote || null, pending: !!c.pending })), // pending: suggested, not yet accepted (18 Dec 2026, L1)
    hold: holdActive(w) ? w.holdUntil : null,
  };
}
/**
 * The coach's changes: { at, edits: { key: { remove: true } | { perWeek, note } } }. Applied once per saved version.
 * A removal keeps the change (so the same result doesn't add it again) but takes it out of the plan.
 */
export function applyCoachEdits(S, row, now = Date.now()) {
  const w = ensure(S), at = +new Date(row?.at || 0); if (!row?.edits || !(at > (w.coachAt || 0))) return [];
  const changed = [];
  for (const [key, e] of Object.entries(row.edits)) {
    const c = w.changes[key]; if (!c) continue;
    if (e.remove) { if (!c.coachRemoved) { c.coachRemoved = now; changed.push(key); } continue; }
    if (e.perWeek != null && c.area === 'training' && +e.perWeek >= 1 && +e.perWeek <= 4 && +e.perWeek !== c.perWeek) { c.perWeek = +e.perWeek; changed.push(key); }
    if (e.note != null) { const t = String(e.note).trim().slice(0, 140); if ((t || null) !== (c.coachNote || null)) { c.coachNote = t || undefined; changed.push(key); } }
  }
  w.coachAt = at;
  if (changed.length) { w.cards.push({ id: `bpc_${now}`, at: now, coach: [...new Set(changed)] }); w.cards = w.cards.slice(-CARD_MAX); }
  return [...new Set(changed)];
}

/* ---------- 6. Reminders: blood tests are part of coaching ---------- */
/** 23 Dec 2026 (female brief, Layer 2): there is no default panel and no list by sex any more. The old lists (a core
 *  panel for everyone, testosterone and SHBG for men, prolactin and a timed progesterone for women) are withdrawn: a
 *  test is shown only when her clinician asked for it or as a "worth discussing" point with a reason (js/bloods-tests.js).
 *  The names stay exported, empty, so older callers read "nothing to ask for". */
export const CORE_TESTS = Object.freeze([]);
export function whatToTest() { return { core: [], add: [], optional: [] }; }
/**
 * What to bring up about blood tests, for this person (js/bloods-tests.js testList). Built from her own record only:
 * tests she says her clinician requested, results already on file, and results outside her own lab's printed range.
 * Life stage comes from lifeStage(S) alone (js/lifestage.js); an unclear "pregnant or breastfeeding" tick blocks like pregnancy.
 */
export function labListFor(S, _now = Date.now(), { cycleStatus = null, ...opts } = {}) {
  const latest = new Map(); for (const e of logOf(S, _now)) if (!latest.has(e.id) || B.byTime(latest.get(e.id), e) < 0) latest.set(e.id, e);
  const have = {}, out = [];
  for (const e of latest.values()) {
    const t = BT.FROM_MARKER[e.id]; if (t) have[t] = Math.max(have[t] || 0, e.at);
    if ((e.lo != null || e.hi != null) && B.whereIn(e.si, { lo: e.lo ?? null, hi: e.hi ?? null }) !== 'within') out.push(e.id);
  }
  const requested = BT.requestsOf(S).filter(r => !(have[r.id] > r.at)).map(r => r.id); // a later result answers the request
  return BT.testList({ requested, have, outOfRange: out, stage: lifeStage(S, { cycleStatus }), cycle: { status: cycleStatus },
    conditions: [...new Set([...healthFlagsOf(S), ...(S?.food?.supp?.flags || [])])], signals: { plantOnly: S?.profile?.diet === 'vegan' } }, opts);
}
export const LAB_LIST = '';
/** Weekly wording, rotated, tied to what bloods would add for this person. */
export const NUDGE_TEXT = Object.freeze({
  male: ['We can read your energy, recovery and hormones better.', 'Your training and food can be tuned to your own numbers, not averages.', 'Iron, vitamin D and testosterone all show up in how you recover.'],
  female: ['We can link your cycle, cramps, mood and energy to your results.', 'Iron and vitamin D often show up in energy and training. Your results tell us yours.', 'Your plan can be tuned to your own numbers, not averages.'],
  other: ['We can read your energy and recovery better from your own results.', 'Your plan can be tuned to your own numbers, not averages.'],
});
const nudgeSex = S => (S?.profile?.sex === 'male' ? 'male' : S?.profile?.sex === 'female' || S?.profile?.gender === 'woman' ? 'female' : 'other');
/** A doctor-flag card shown today (a blood result for the doctor, or the irregular-periods card): no reminder today. */
export function doctorFlagToday(S, now = Date.now()) {
  const w = S?.bloodPlan, day = B.dayKey(now);
  const card = (w?.cards || []).some(c => !c.done && (c.doctor?.length || c.urgent?.length) && B.dayKey(c.at) === day);
  return card || (!!S?.cycleFlag?.irregular && B.dayKey(Date.parse(S.cycleFlag.at) || 0) === day);
}
/** Retests that are due (date reached, no newer result since): [{ rule, name, at }]. */
export function retestsDue(S, now = Date.now()) {
  const w = S?.bloodPlan, log = logOf(S, now);
  return Object.entries(w?.markers || {}).filter(([rule, m]) => m.retestAt && m.retestAt <= now && !log.some(e => RULE[rule]?.markers.includes(e.id) && e.at > m.sampleAt))
    .map(([rule, m]) => ({ rule, name: RULE[rule]?.name || rule, at: m.retestAt })).sort((a, b) => a.at - b.at);
}
/**
 * The blood reminder due now, or null.
 *  • No results: from NUDGE.firstAfterDays after sign-up (or after the first time the app looked, for older accounts),
 *    every week. • Results with a retest date reached: every week until it's uploaded.
 *  • One a week at most; not while snoozed ("Remind me next month"); never after "Stop these reminders" (until she
 *    turns them back on); never on a day with a doctor-flag card.
 * @returns { kind: 'first'|'retest', id, at, title, text, due? }
 */
export function nudgeDue(S, now = Date.now()) {
  const w = S?.bloodPlan || blank(), ask = w.ask || {};
  if (bloodsMinor(S?.profile)) return null; // under 18: no reminder to upload or repeat a blood test
  if (ask.stopped) return null;
  if (ask.until && now < ask.until) return null;
  if (ask.lastAt && now - ask.lastAt < NUDGE.everyDays * DAY && B.dayKey(ask.lastAt) !== B.dayKey(now)) return null;
  if (doctorFlagToday(S, now)) return null;
  const sex = nudgeSex(S), n = ask.n || 0, shownToday = ask.lastAt && B.dayKey(ask.lastAt) === B.dayKey(now);
  if (!logOf(S, now).length) {
    const start = S?.longevity?.signup?.at || ask.since; if (!start) return null;
    const at = Math.max(start + NUDGE.firstAfterDays * DAY, ask.lastAt ? ask.lastAt + NUDGE.everyDays * DAY : 0, ask.until || 0);
    if (!shownToday && now < at) return null;
    const lines = NUDGE_TEXT[sex];
    // 23 Dec 2026 (female brief, Layer 2): the reminder no longer lists tests to ask for (no default panel), says plainly
    // that testing is optional, and is not shown at all while pregnant, after a birth, breastfeeding or unclear.
    if (BT.blocked(lifeStage(S))) return null;
    return { kind: 'first', id: `labs:first:${B.dayKey(shownToday ? ask.lastAt : now)}`, at, title: 'Have a blood report?',
      text: `${lines[(shownToday ? n - 1 : n) % lines.length]} Blood tests are optional. Already got a report? Add it in Bloods.` };
  }
  // 29 Dec 2026 [J]: ordinary ranges do not fit in pregnancy, after a birth or while breastfeeding, so the app starts no talk of a repeat then. The date stays and comes back afterwards.
  if (BT.blocked(lifeStage(S))) return null;
  const due = retestsDue(S, now); if (!due.length) return null;
  const at = Math.max(due[0].at, ask.lastAt ? ask.lastAt + NUDGE.everyDays * DAY : 0, ask.until || 0);
  if (!shownToday && now < at) return null;
  // 23 Dec 2026: not an instruction to retest on a date. A repeat is a point to raise with her clinician, who decides.
  return { kind: 'retest', id: `labs:retest:${B.dayKey(shownToday ? ask.lastAt : now)}`, at, due, title: 'A repeat to discuss',
    text: `Worth discussing with your clinician: a repeat of ${due.map(d => d.name).join(', ')}. A new result shows if it has moved. They decide if and when.` };
}
/** Retest dates still to come, soonest first: [{ rule, name, at }]. */
export function retests(state) {
  return Object.entries(state?.markers || {}).filter(([, m]) => m.retestAt).map(([rule, m]) => ({ rule, name: RULE[rule]?.name || rule, at: m.retestAt })).sort((a, b) => a.at - b.at);
}
/** The reminder took its turn (Home card or notification): one a week. */
export function markAsked(S, kind, now = Date.now()) {
  const a = ensure(S).ask;
  if (a.lastAt && B.dayKey(a.lastAt) === B.dayKey(now)) return false;
  a.n = (a.n || 0) + 1; a.lastAt = now; a.until = null; a.lastKind = kind; return true;
}
/** "Remind me next month" (4 weeks, then weekly again) / "Stop these reminders" / turn them back on (Settings). */
export function answerAsk(S, how, now = Date.now()) {
  const a = ensure(S).ask;
  if (how === 'never' || how === 'stop') { a.stopped = now; return; }
  if (how === 'resume') { delete a.stopped; a.lastAt = a.lastAt || 0; return; }
  a.until = now + NUDGE.snoozeDays * DAY; a.lastAt = a.lastAt || now;
}
/** For older accounts with no sign-up date: the weekly count starts from the first time the app looked. */
export function startClock(S, now = Date.now()) { const a = ensure(S).ask; if (!S?.longevity?.signup?.at && !a.since) { a.since = now; return true; } return false; }
/** The reminder as a local notification at 10:00 on its day (js/localnotify.js item), or []. */
export function nudgePlan(S, now = Date.now()) {
  let n = nudgeDue(S, now);
  // Not due yet: the next one, found as if it were that day.
  for (let d = 1; !n && d <= 120 && !S?.bloodPlan?.ask?.stopped; d++) n = nudgeDue(S, now + d * DAY);
  if (!n) return [];
  const d = new Date(Math.max(n.at, now)); d.setHours(NUDGE.hour, 0, 0, 0); if (d.getTime() <= now) d.setDate(d.getDate() + 1);
  return [{ key: n.id, at: d.getTime(), url: './?tab=bloods', title: n.title, body: n.text }];
}

/* ---------- 7. Read-only signals for other modules (the "brain") ---------- */
/**
 * getBloodsSignals(S): every marker she has a result for, latest first per marker. Read-only: no plan changes, no
 * interpretation beyond the band. Bloods never "predict mood"; another module combines these with cycle, sleep, HRV,
 * mood and training.
 * @returns [{ id, name, band: 'optimal'|'borderline'|'out'|'urgent'|'within'|'outside'|'none', side, value, unit, date,
 *   trend: 'up'|'down'|'flat'|null, previous: { value, date } | null, hormone: boolean, retestDue: boolean }]
 */
/** 28 Dec 2026 (QK could not train): the member recorded that a doctor has seen THIS result, on the Blood page ("I've seen a
 *  doctor about this result", resolveUrgent) or as a general clearance (syncBloodsUrgent marks it 'cleared'). A newer result
 *  past the line is a new finding and holds again. */
const seenByDoctor = (S, rule, e) => (!!rule && S?.bloodPlan?.resolved?.[rule.id] >= e.at) || S?.bloodPlan?.urgentGate?.keys?.[`${e.id}|${e.at}|${e.si}`] === 'cleared';
export function getBloodsSignals(S, now = Date.now()) {
  // 22 Dec 2026 (one-phone brief §3): logOf() leaves out both sides of an unresolved conflict, so no rule runs on them.
  // The signal still has to SAY there is a conflict (the retest card), so it reads the live confirmed log and marks it.
  const log = (S?.longevity?.bloods || []).filter(e => B.isLive(e) && B.isConfirmed(e) && B.validEntry(e) && !B.isFuture(e, now)), held = new Set(B.conflictsIn(log).flatMap(c => c.entries));
  const sex = S?.profile?.sex, due = new Set(retestsDue(S, now).flatMap(d => RULE[d.rule]?.markers || []));
  const ids = [...new Set(log.map(e => e.id))];
  return ids.map(id => {
    const all = log.filter(e => e.id === id).sort(B.byTime), last = all.at(-1), xs = all.filter(e => e === last || !held.has(e)), prev = xs.length > 1 ? xs.at(-2) : null, m = B.marker(id);
    const rule = RULES.find(r => r.markers.includes(id) && (!r.men || sex === 'male'));
    let band = 'none', side = null;
    // With no lab range printed, a result is 'none' (needs its lab range) unless it is urgent or for a doctor soon; the
    // typical range never feeds the brain or the supplement cards (13 Dec 2026 review, clinical.md missing range).
    const bandOf = x => { if (rule && !m?.hormone) { const b = band_(rule, x, sex); return [b.band, b.side]; }
      const a = B.assess(x, sex);
      if (a.rangeSource !== 'lab' && a.level !== 'urgent' && a.level !== 'review') return ['none', null];
      return [a.level === 'within' ? 'within' : a.level === 'none' ? 'none' : 'outside', a.where || null]; };
    [band, side] = bandOf(last); const [previousBand, previousSide] = prev ? bandOf(prev) : [null, null];
    // 20 Dec 2026 (pre-launch brief §4): another saved result for the same marker and the same sample day that reads on a
    // different side of the range is a conflict. Neither sets a supplement dose (js/supplements.js doseGate, lab).
    const sameDay = xs.filter(x => x !== last && B.dayKey(x.at) === B.dayKey(last.at)), conflict = held.has(last) || sameDay.some(x => { const [b2, s2] = bandOf(x); return b2 !== band || s2 !== side; });
    if (held.has(last)) { band = 'none'; side = null; } // two different values for one sample: neither is read as in or out of range
    const d = prev ? last.si - prev.si : null, eps = Math.abs(prev?.si || 0) * B.SAME_SHARE; // the one "about the same" rule (js/bloods.js)
    // value and unit always belong together: the number as on the report, in its unit; si / siUnit is the stored number
    // (13 Dec 2026 review, clinical.md units: 12 ng/mL showed as 29.952 "ng/mL"). previous is shown in the same unit.
    const now_ = B.shown(last), prevValue = prev ? B.show(m, now_.unit, prev.si) : null;
    return { id, name: m?.name || id, band, side, value: now_.value, q: last.q === '<' || last.q === '>' ? last.q : null /* a limit, not a plain number (23 Dec 2026) */, unit: now_.unit, si: last.si, siUnit: m?.units[0] || null, date: B.dayKey(last.at), at: last.at,
      trend: prev == null ? null : Math.abs(d) <= eps ? 'flat' : d > 0 ? 'up' : 'down', previous: prev ? { value: prevValue, si: prev.si, date: B.dayKey(prev.at) } : null, previousBand, previousSide,
      stale: now - last.at > STALE_DAYS * DAY, ...(band === 'urgent' && seenByDoctor(S, rule, last) ? { seen: true } : {}), ...(conflict ? { conflict: true } : {}), hormone: !!m?.hormone, retestDue: due.has(id) || now - last.at > STALE_DAYS * DAY, ...(last.phase ? { phase: last.phase } : {}), ...(last.time ? { time: last.time } : {}) };
  }).sort((a, b) => b.at - a.at);
}


/* ---------- 8. Trend across uploads (14 Dec 2026 5/5 work (bloods)) ---------- */
// What "honest" means here (docs/research/bloods-trend-evidence-2026-12-14.md):
//  • direction is judged ONLY against the range the lab printed. No lab range on the latest result → 'no-range'.
//  • two results differ by day-to-day biology and by the lab's own measurement error, so a small move is "steady"
//    (Fraser 2012, reference change values, PMID 21958344). TRAJ.steady = 5% is OUR JUDGEMENT [J], the same cut the
//    brain signal already used; it is not a per-marker reference change value. A clinician should set those.
//  • female sex hormones taken in different cycle phases, and cortisol at different times of day, are not compared.
//  • the app never extrapolates to a future value: with two or three points that would be a guess.
export const TRAJ = Object.freeze({ steady: B.SAME_SHARE, historyMax: 60 }); // steady: the one shared rule (js/bloods.js SAME_SHARE, 5% [J]); historyMax: [J] a storage bound
export const TRAJ_WORD = Object.freeze({ improving: 'Improving', steady: 'Steady', worsening: 'Worsening', crossed: 'Changed side', 'no-range': 'Needs the lab\'s range', 'not-comparable': 'Not comparable' });
const fmtDay = at => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const outside = (e, r) => (r.lo != null && e.si < r.lo ? (r.lo - e.si) / Math.abs(r.lo || 1) : r.hi != null && e.si > r.hi ? (e.si - r.hi) / Math.abs(r.hi || 1) : 0);
const stepDir = (a, b, sex, fallback) => { // a → b
  const ra = B.rangeFor(a, sex).source === 'lab' ? B.rangeFor(a, sex) : fallback, rb = B.rangeFor(b, sex).source === 'lab' ? B.rangeFor(b, sex) : fallback;
  const da = outside(a, ra), db = outside(b, rb), wa = B.whereIn(a.si, ra), wb = B.whereIn(b.si, rb);
  if (da === 0 && db === 0) return 'steady';
  if (Math.abs(b.si - a.si) <= Math.abs(a.si) * TRAJ.steady && wa === wb) return 'steady';
  if (wa !== 'within' && wb !== 'within' && wa !== wb) return 'crossed';
  return db < da ? 'improving' : db > da ? 'worsening' : 'steady';
};
/**
 * One marker across uploads. null with fewer than two results on different days.
 * @returns { id, name, n, from, to, dir, word, run, within, points: [{ at, date, value, unit }], text }
 *   dir: 'improving' (closer to, or back inside, the lab's range) | 'steady' | 'worsening' (further outside, or newly
 *   outside) | 'crossed' (from one side of the range to the other) | 'no-range' | 'not-comparable'
 *   run: how many results in a row (ending with the latest) moved the same way.
 */
export function trajectory(log = [], id, sex) {
  const m = B.marker(id); if (!m) return null;
  const pts = [];
  for (const e of B.validLog(log).filter(x => x.id === id).sort((a, b) => a.at - b.at)) { if (pts.length && B.dayKey(pts[pts.length - 1].at) === B.dayKey(e.at)) pts[pts.length - 1] = e; else pts.push(e); }
  if (pts.length < 2) return null;
  const last = pts[pts.length - 1], prev = pts[pts.length - 2], r = B.rangeFor(last, sex);
  const show = e => { const v = B.shown(e); return `${v.value} ${v.unit}`.trim(); };
  const base = { id, name: m.name, n: pts.length, from: pts[0].at, to: last.at, points: pts.map(e => ({ at: e.at, date: B.dayKey(e.at), ...B.shown(e) })) };
  const span = `${show(prev)} on ${fmtDay(prev.at)}, then ${show(last)} on ${fmtDay(last.at)}`;
  const done = (dir, run, text) => ({ ...base, dir, word: TRAJ_WORD[dir], run, within: B.whereIn(last.si, r) === 'within', text });
  if (r.source !== 'lab') return done('no-range', 0, `${m.name}: ${span}. Add the range printed on your report to see which way it is heading.`);
  if ((last.phase || prev.phase) && last.phase !== prev.phase) return done('not-comparable', 0, `${m.name}: ${span}. These were taken at different points in your cycle, so they are not compared.`);
  if ((last.time || prev.time) && last.time !== prev.time) return done('not-comparable', 0, `${m.name}: ${span}. These were taken at different times of day, so they are not compared.`);
  const dir = stepDir(prev, last, sex, r);
  let run = 1; for (let i = pts.length - 2; i > 0; i--) { if (stepDir(pts[i - 1], pts[i], sex, r) === dir) run++; else break; }
  const range = `${r.lo != null && r.hi != null ? `${B.show(m, B.shown(last).unit, r.lo)} to ${B.show(m, B.shown(last).unit, r.hi)}` : r.lo != null ? `${B.show(m, B.shown(last).unit, r.lo)} or more` : `up to ${B.show(m, B.shown(last).unit, r.hi)}`}`;
  const inside = B.whereIn(last.si, r) === 'within', runs = run >= 2 ? ` The same direction for ${run + 1} results in a row.` : '';
  const text = dir === 'steady' ? `${m.name}: steady. ${span}; ${inside ? 'inside' : 'still outside'} your lab's range (${range}).`
    : dir === 'improving' ? `${m.name}: improving. ${span}; ${inside ? 'back inside' : 'closer to'} your lab's range (${range}).${runs}`
    : dir === 'worsening' ? `${m.name}: worsening. ${span}; ${B.whereIn(prev.si, B.rangeFor(prev, sex).source === 'lab' ? B.rangeFor(prev, sex) : r) === 'within' ? 'now outside' : 'further from'} your lab's range (${range}). Worth showing your doctor.${runs}`
    : `${m.name}: ${span}; it moved from one side of your lab's range (${range}) to the other. Worth showing your doctor.`;
  return done(dir, run, text);
}
/** Every marker with two or more results, the ones heading the wrong way first. */
export function trajectories(S) {
  const log = logOf(S), sex = S?.profile?.sex, rank = { worsening: 0, crossed: 1, improving: 2, steady: 3, 'no-range': 4, 'not-comparable': 5 };
  return [...new Set(log.map(e => e.id))].map(id => trajectory(log, id, sex)).filter(Boolean).sort((a, b) => rank[a.dir] - rank[b.dir] || b.to - a.to);
}
export const TRAJ_NOTE = 'Direction is judged against the range your own lab printed. Two results can differ a little for ordinary reasons, so small moves show as steady. The app does not forecast future results.';

/** update() calls this for every card it makes: what this upload changed in the plan, kept with its date. */
function remember(w, card, now) {
  const name = id => RULE[id]?.name || id, lines = [];
  // 18 Dec 2026 (L1): a proposal is recorded as proposed; 'added' is written when the person accepts it (decide()).
  for (const k of card.added) { const c = w.changes[k]; if (c) lines.push({ kind: c.pending ? 'proposed' : 'added', rule: c.rule, text: c.text, why: c.why }); }
  for (const r of card.removed) for (const t of r.texts || []) lines.push({ kind: 'removed', rule: r.rule, text: t, why: r.why, back: !!r.back });
  for (const d of card.doctor) lines.push({ kind: 'doctor', rule: d.rule, text: `${name(d.rule)}: for your doctor, no change to your plan`, why: d.why });
  for (const u of card.urgent) lines.push({ kind: 'urgent', rule: u.rule, text: `${name(u.rule)}: please see your doctor soon; no harder training for ${HOLD_DAYS} days`, why: u.why });
  if (!lines.length) return;
  (w.history ||= []).push({ at: now, day: card.day || null, lines });
  w.history = w.history.slice(-TRAJ.historyMax);
}
/**
 * "What changed in your plan because of your results", newest first.
 * @returns [{ at, date, sample, lines: [{ kind: 'added'|'removed'|'doctor'|'urgent', text, why }] }]
 */
export function planHistory(S) {
  return [...(S?.bloodPlan?.history || [])].sort((a, b) => b.at - a.at).map(h => ({ at: h.at, date: fmtDay(h.at), sample: h.day ? fmtDay(h.day) : null,
    lines: h.lines.map(l => ({ kind: l.kind, rule: l.rule, why: l.why, text: l.kind === 'added' ? `Added: ${l.text}` : l.kind === 'proposed' ? `Suggested: ${l.text}` : l.kind === 'declined' ? `Declined: ${l.text}` : l.kind === 'removed' ? `${l.back ? 'Removed (back in range)' : 'Removed'}: ${l.text}` : l.text })) }));
}
/** Every retest date, due ones first: [{ rule, name, at, due: boolean, date }]. A due retest stays until a newer result. */
export function retestList(S, now = Date.now()) {
  const due = new Set(retestsDue(S, now).map(d => d.rule));
  return retests(S?.bloodPlan).map(x => ({ ...x, due: due.has(x.rule), date: fmtDay(x.at) })).filter(x => x.due || x.at > now).sort((a, b) => (b.due - a.due) || a.at - b.at);
}

/* ---------- 9. Bloods ↔ family history ↔ food emphasis (phone only) ---------- */
const FAMILY_FOOD = Object.freeze({ fibre: ['fibreFoods'], dash: [], boneFood: ['vitDFoods'] });
/**
 * Joins what the family note asks about with what is saved here. The caller passes the family module's own outputs
 * (its markersToAsk() and emphasis()), so this file never reads the family note itself and nothing here is synced.
 * @returns { ask: [{ id, label, because, onFile, trend }], overlap: [string] }
 */
export function familyLink(S, { ask = [], emphasis = [] } = {}) {
  const log = logOf(S), sex = S?.profile?.sex, mine = active(S?.bloodPlan);
  const rows = ask.map(a => ({ ...a, trend: trajectory(log, a.id, sex) }));
  const overlap = [];
  for (const e of emphasis) for (const c of mine) if ((FAMILY_FOOD[e.id] || []).includes(c.action)) overlap.push(`"${c.text}" is already in your plan from your ${RULE[c.rule]?.name || c.rule} result. It also fits what you noted about your family.`);
  return { ask: rows, overlap: [...new Set(overlap)] };
}
