// The life stage AT SAMPLE COLLECTION, kept apart from today's life stage (female brief, Layer 2, 23 Dec 2026). Pure.
// Why two answers: a hormone report taken before a pregnancy is still a non-pregnant sample when she is pregnant today,
// and a sample taken during pregnancy is not an ordinary adult sample after the birth. So:
//   - The stage at collection is HER answer about that sample (or "I don't know"). It is never worked out from today's
//     stage, from dates, from the values or from cycle estimates. No answer reads as unknown.
//   - Today's stage (js/lifestage.js lifeStage) is used for one thing only here: deciding whether the question is asked.
//   - A sample taken while pregnant, in the year after a birth or while breastfeeding is not read against ordinary adult
//     ranges and cannot start a plan change (s-collection-stage).
//   - A sample whose stage is unknown is saved and shown with that uncertainty, and cannot start a plan change
//     (s-collection-unknown). A reproductive hormone with no cycle day or phase saved is treated the same (s-cycle-context).
// All three rules are cautious [J]: they only hold an interpretation or a suggestion. They never add one, and they never
// touch an urgent alert (js/bloods.js safetyAlerts and the urgent route in js/bloodsplan.js read the value itself).
// Sign-off rows: docs/clinical-review/bloods.md section 13. Answers are health data: on this phone, in S.longevity.drawStage.
// Tests: tests/bloods2-stage.test.mjs.
import * as B from './bloods.js';
import { lifeStage } from './lifestage.js';

export const STAGE_ANSWERS = Object.freeze(['none', 'pregnant', 'postpartum', 'breastfeeding', 'unsure']);
export const STAGE_LABELS = Object.freeze({ none: 'None of these', pregnant: 'Pregnant', postpartum: 'Gave birth in the year before', breastfeeding: 'Breastfeeding', unsure: 'I don\'t know' });
export const STAGE_Q = 'When this sample was taken, were you:';
export const STAGE_WHY = 'Pregnancy, the months after a birth and breastfeeding change many results. Your answer stays on this phone.';
/** Reproductive hormones: the markers this module holds back first. */
export const REPRO = Object.freeze(['testo', 'ftesto', 'shbg', 'e2', 'progesterone', 'lh', 'fsh', 'prolactin', 'amh', 'dheas']);
export const NOTES = Object.freeze({
  maternity: 'Taken while pregnant, after a birth or breastfeeding. Usual adult ranges do not apply. Your clinician reads this result.',
  unknown: 'Your life stage when this sample was taken is not known. The result is saved. The app does not read it or change your plan from it.',
  cycle: 'No cycle day or phase was saved with this result. It is saved, but the app does not read it against a range.',
});
/** On hormonal contraception: the pill lowers testosterone and raises SHBG (Zimmerman 2014, doi:10.1093/humupd/dmt038,
 *  42 studies), and it switches the natural cycle off. Said beside the results; it changes no reading, because the app
 *  does not know what she was using on the day of the sample. [J] (29 Dec 2026) */
export const CONTRACEPTION_NOTE = 'Hormonal contraception changes these results. If you were using it when a sample was taken, usual ranges and cycle days may not fit. Tell your doctor.';
export const contraceptionNote = (ids = [], status) => (status === 'hormonal' && ids.some(id => REPRO.includes(id)) ? CONTRACEPTION_NOTE : null);
export const RULES = Object.freeze([
  { id: 's-collection-stage', tier: 'cautious', basis: 'J', text: 'A sample taken while pregnant, within a year after a birth or while breastfeeding: no ordinary adult range is applied to reproductive hormones, and no result from it starts a plan change.' },
  { id: 's-collection-unknown', tier: 'cautious', basis: 'J', text: 'Stage at collection not answered or "I don\'t know" (asked for reproductive hormones in women, and for every result while a life stage is or was recorded): the result is saved and shown as uncertain; it starts no plan change.' },
  { id: 's-cycle-context', tier: 'cautious', basis: 'J', text: 'A cycle-dependent hormone (oestradiol, progesterone, LH, FSH) in a woman with no cycle day or phase saved: saved, not read against a range, starts no plan change.' },
]);

/** The collection a saved result belongs to (the same key as js/bloods-context.js keyOf). */
export const keyOf = e => (e?.draw ? `d:${e.draw}` : `day:${B.dayKey(e.at)}`);
const isFemale = S => S?.profile?.sex === 'female' || S?.profile?.gender === 'woman';
/** Her saved answer for one collection: one of STAGE_ANSWERS, or null when she has not answered. */
export function stageAt(S, key) { const v = S?.longevity?.drawStage?.[key]?.stage; return STAGE_ANSWERS.includes(v) ? v : null; }
/** Save her answer. Returns false for anything that is not one of the five answers. At most 120 collections are kept. */
export function setStageAt(S, key, stage, now = Date.now()) {
  if (!S || typeof key !== 'string' || !/^(d|day):[\w.:-]{1,80}$/.test(key) || !STAGE_ANSWERS.includes(stage)) return false;
  const all = ((S.longevity ||= {}).drawStage ||= {}); all[key] = { stage, at: now };
  const keys = Object.keys(all).sort((a, b) => (all[b].at || 0) - (all[a].at || 0)); for (const k of keys.slice(120)) delete all[k];
  return true;
}
export function clearStageAt(S, key) { const all = S?.longevity?.drawStage; if (!all || !(key in all)) return false; delete all[key]; return true; }

/** Is the stage question relevant for this result? Women only: a reproductive hormone, or any result while a life
 *  stage is recorded now or was recorded before (so a maternity-era sample is never read as an ordinary one). */
export function asks(S, entry, ls = lifeStage(S || {})) {
  if (!isFemale(S) || !entry) return false;
  if (REPRO.includes(entry.id)) return true;
  return !!(ls.pregnant || ls.postpartum || ls.breastfeeding || ls.unclear) || Object.keys(S?.profile?.lifeStageFrom || {}).length > 0;
}
/**
 * How one saved result may be used.
 * @returns {{ key, collection: 'na'|'none'|'pregnant'|'postpartum'|'breastfeeding'|'unknown', asked: boolean,
 *   interpret: boolean, drive: boolean, rule: string|null, note: string|null }}
 *   interpret false: no "within / above / below" is shown. drive false: the result starts no plan change.
 */
export function readFor(S, entry, { ls } = {}) {
  const key = keyOf(entry), out = { key, collection: 'na', asked: false, interpret: true, drive: true, rule: null, note: null };
  if (!entry || !asks(S, entry, ls)) return out;
  const a = stageAt(S, key), repro = REPRO.includes(entry.id), m = B.marker(entry.id);
  out.asked = true; out.collection = a == null || a === 'unsure' ? 'unknown' : a;
  if (['pregnant', 'postpartum', 'breastfeeding'].includes(out.collection)) return { ...out, interpret: !repro, drive: false, rule: 's-collection-stage', note: NOTES.maternity };
  if (out.collection === 'unknown') return { ...out, interpret: !repro, drive: false, rule: 's-collection-unknown', note: NOTES.unknown };
  // "None of these": an ordinary sample, whatever her stage is today. Today's pregnancy never reclassifies it.
  if (m?.phase && !entry.phase && !entry.cycleDay) return { ...out, interpret: false, drive: false, rule: 's-cycle-context', note: NOTES.cycle };
  return out;
}
/** Collections (newest first, at most 3) with a result that still needs her answer: [{ key, at, date }]. */
export function pendingStage(S) {
  const ls = lifeStage(S || {}), seen = new Map();
  for (const e of B.usableLog(S?.longevity?.bloods || []).filter(B.validEntry)) { if (!asks(S, e, ls)) continue; const k = keyOf(e); if (stageAt(S, k) == null && (!seen.has(k) || seen.get(k) < e.at)) seen.set(k, e.at); }
  return [...seen].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([key, at]) => ({ key, at, date: B.dayKey(at) }));
}
/**
 * Correct the collection date of one sample (every live result of that collection). Only that collection changes: the
 * corrected results replace the old ones (kept as superseded history), the sample-context answers move with them, and
 * the stage-at-collection answer is cleared, because it was given for a different date and must be asked again.
 * No other collection, answer or result is touched.
 * @param key the collection key (keyOf)  @param day 'YYYY-MM-DD'
 * @returns {{ ok, from, to, moved: number, error? }}
 */
export function correctCollectionDate(S, key, day, now = Date.now()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day || '')) return { ok: false, error: 'Pick the day the blood was taken.', moved: 0 };
  const lg = (S.longevity ||= {}), log = lg.bloods || [], mine = log.filter(e => B.isLive(e) && keyOf(e) === key);
  if (!mine.length) return { ok: false, error: 'No saved sample found.', moved: 0 };
  let out = log;
  for (const e of mine) {
    const t = new Date(e.at), hh = String(t.getHours()).padStart(2, '0'), mm = String(t.getMinutes()).padStart(2, '0'), at = new Date(`${day}T${hh}:${mm}`).getTime();
    if (!Number.isFinite(at) || B.futureDay(at, now)) return { ok: false, error: B.FUTURE_DATE, moved: 0 };
    const { superseded, supersededWhy, ...rest } = e;
    out = B.correctEntry(out, e, { ...rest, at, ...(e.drawDate ? { drawDate: day } : {}) }, now);
  }
  lg.bloods = out;
  const to = keyOf(out[out.length - 1]);
  if (to !== key) { for (const store of ['drawContext', 'drawStage']) { const all = lg[store]; if (all && key in all) { if (store === 'drawContext' && !(to in all)) all[to] = all[key]; delete all[key]; } } }
  clearStageAt(S, to); clearStageAt(S, key);
  return { ok: true, from: key, to, moved: mine.length };
}
