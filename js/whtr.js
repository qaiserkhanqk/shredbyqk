// Waist to height: the app's one body-shape measure (QK, 23 Dec 2026: "let's keep BMI out of this and stick to waist
// to height ratio"). Waist divided by height, both in the same unit. One implementation: js/longevity.js, the
// training, running and nutrition rules and the tape step (js/whtr-ui.js) all read it from here.
//
// Sources, each opened on 23 Dec 2026:
//   NICE NG246, Overweight and obesity management (published 14 Jan 2025), recommendations 1.9.5, 1.9.14, 1.9.15 and
//     Box 1: waist-to-height classes 0.4 to 0.49, 0.5 to 0.59 and 0.6 or more, for both sexes and all ethnicities,
//     including adults with high muscle mass; "keep their waist to less than half their height"; tape "midway between"
//     the bottom of the ribs and the top of the hips, after breathing out naturally. NICE gives these classes for
//     adults whose weight-for-height index is under 35, and uses that index alongside (1.9.7, 1.9.8).
//   Ashwell 2012 (Obes Rev 13:275–86, PMID 22106927): waist-to-height discriminated cardiometabolic risk factors
//     better than waist alone or the weight-for-height index, in more than 300,000 adults.
//   Jayedi 2020 (BMJ 370:m3324, PMID 32967840): each 0.1 higher waist-to-height went with HR 1.24 for all-cause
//     mortality; the curve was nearly J shaped.
//   Rubino 2025, Lancet Diabetes & Endocrinology Commission (13:221–62, PMID 39824205): the weight-for-height index
//     should be used for populations and screening, not as an individual measure of health; excess body fat should be
//     confirmed with a body-fat measure or a waist measure.
// [J] our judgement, listed for review in docs/clinical-review/body-measure.md: the class under 0.4 (NICE names none),
// how long a tape reading counts (FRESH_DAYS), and every use of the 0.5 and 0.6 lines to steer a plan (joint-load
// protections, pace bands, the protein reference weight, the energy floor).
// The member never sees a disease name or a label for their body: only the ratio and "under half your height".
// Pure: no DOM, no storage. Tests: tests/whtr.test.mjs.

const DAY = 864e5;
export const HALF = 0.5;        // NICE NG246 rec 1.9.14 and 1.9.15
export const HIGH = 0.6;        // NICE NG246 rec 1.9.14
export const LOW = 0.4;         // lower edge of NICE's first class; under it is [J]
export const FRESH_DAYS = 180;  // [J] an older tape reading no longer steers a plan
export const WAIST_MIN_CM = 40, WAIST_MAX_CM = 200;

export const MEMBER_LINE = 'Keep your waist under half your height.';
// NICE NG246 Box 1, in one line.
export const HOW = 'Tape around your bare waist, midway between your lowest rib and the top of your hip bone, after breathing out.';

/** The four classes. `src` says where each line comes from. Labels describe the waist, never the person. */
export const BANDS = Object.freeze([
  { id: 'low', from: 0, under: LOW, label: 'Well under half your height', src: '[J] NICE NG246 names no class under 0.4' },
  { id: 'under', from: LOW, under: HALF, label: 'Under half your height', src: 'NICE NG246 rec 1.9.14 (0.4 to 0.49)' },
  { id: 'over', from: HALF, under: HIGH, label: 'Just over half your height', src: 'NICE NG246 rec 1.9.14 (0.5 to 0.59)' },
  { id: 'high', from: HIGH, under: Infinity, label: 'Over half your height', src: 'NICE NG246 rec 1.9.14 (0.6 or more)' },
]);

const fin = x => x != null && x !== '' && Number.isFinite(+x);
const r2 = x => Math.round(x * 100) / 100;

/** A tape reading in cm. unit: 'cm' or 'in'. null when it is not a number. */
export const toCm = (value, unit = 'cm') => (fin(value) && +value > 0 ? Math.round(+value * (unit === 'in' ? 2.54 : 1) * 10) / 10 : null);
export const okWaist = cm => fin(cm) && +cm >= WAIST_MIN_CM && +cm <= WAIST_MAX_CM;

/** Waist ÷ height to two places (what the member sees is what the rules use), or null. */
export function ratio(waistCm, heightCm) {
  if (!okWaist(waistCm) || !(+heightCm > 100 && +heightCm < 250)) return null;
  const r = r2(+waistCm / +heightCm);
  return r >= 0.25 && r <= 1.2 ? r : null;
}
export const bandOf = r => (r == null ? null : BANDS.find(b => r >= b.from && r < b.under) || null);
/** Longevity's "Waist to height" points (moved here from js/longevity.js unchanged; the scale itself is [J]). */
export const shapeScore = r => (r == null ? null : r < LOW ? 80 : r <= HALF ? 100 : Math.max(0, Math.min(100, 100 - (r - HALF) / 0.1 * 100)));

/**
 * Every waist the app holds, oldest first: [{ at, cm, from }]. One reader for all the places a tape reading is saved:
 *   S.longevity.tests id 'waist' (the tape step and the Longevity check), S.scans[].waistCm (body-fat tape method),
 *   S.fitage[].waist (Fitness Age).
 * The QK Longevity preview's own inputs are private to that screen (tests/lg-privacy.test.mjs) and are not read here.
 * The tape sits a little differently in each (NICE's midway point, or the navel): the newest reading wins [J].
 */
export function waistLog(S = {}) {
  const out = [
    ...(S.longevity?.tests || []).filter(x => x && x.id === 'waist' && !x.deletedAt).map(x => ({ at: +x.at, cm: +x.value, from: 'tape' })),
    ...(S.scans || []).filter(Boolean).map(x => ({ at: +x.at, cm: +x.waistCm, from: 'bodyfat' })),
    ...(S.fitage || []).filter(Boolean).map(x => ({ at: +x.at, cm: +x.waist, from: 'fitage' })),
  ];
  return out.filter(x => okWaist(x.cm) && Number.isFinite(x.at) && x.at > 0).sort((a, b) => a.at - b.at);
}
/** How many of the member's own calendar days ago a reading was: 0 today, -1 tomorrow. A tape reading carries a day, not an
 *  hour (it is stored as noon), so "is it in the future?" is asked by day. 31 Dec 2026: "now + 24 hours" let tomorrow in
 *  from noon onwards. */
export function daysAgo(at, now = Date.now()) {
  const a = new Date(at), b = new Date(now);
  return Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / DAY);
}
/** The newest waist: { cm, at, from, fresh } or null. */
export function newestWaist(S = {}, now = Date.now()) {
  const w = waistLog(S).filter(x => daysAgo(x.at, now) >= 0).pop();
  return w ? { ...w, fresh: now - w.at <= FRESH_DAYS * DAY } : null;
}
/**
 * Copy the newest waist onto the profile (profile.waistCm, profile.waistAt), so the rules that are handed a profile
 * only (food targets, the training start, the running plan) read the same reading. The profile stays on the phone:
 * the sync sends named profile fields only, and waist is not one (tests/privacy-payloads.test.mjs).
 * @returns true when the profile changed
 */
export function syncWaist(S, now = Date.now()) {
  const p = S?.profile; if (!p) return false;
  const w = newestWaist(S, now);
  // The only reading was deleted (1 Jan 2027): its copy goes too. waistAt is written here only, so an older save's own waist stays.
  if (!w) { if (p.waistAt == null || waistLog(S).length) return false; delete p.waistCm; delete p.waistAt; return true; }
  if (+p.waistCm === w.cm && +p.waistAt === w.at) return false;
  p.waistCm = w.cm; p.waistAt = w.at;
  return true;
}

const pregnant = p => p?.pregnant === true || (p?.healthFlags || []).includes('pregnant');
/**
 * Waist ÷ height for this person, or null. Takes the whole state (S) or a profile.
 * null when there is no waist or height, the reading is older than FRESH_DAYS, or in pregnancy (a waist says nothing
 * about body shape then). A profile with a waist and no date (older saves) counts as current.
 */
export function whtrOf(x, now = Date.now()) {
  if (!x) return null;
  const isState = x.profile && typeof x.profile === 'object';
  const p = isState ? x.profile : x;
  if (pregnant(p)) return null;
  let cm = null, at = null;
  if (isState) { const w = newestWaist(x, now); if (w) { cm = w.cm; at = w.at; } }
  if (cm == null && okWaist(p.waistCm)) { cm = +p.waistCm; at = fin(p.waistAt) ? +p.waistAt : null; }
  if (cm == null || (at != null && now - at > FRESH_DAYS * DAY)) return null;
  return ratio(cm, p.heightCm);
}

/* ---------- The fallback: weight for height ---------- */
// 23 Dec 2026: this is the old weight ÷ height² index. It is NOT a body-shape measure any more and is never shown or
// named to the member. It is kept for two jobs only:
//   1. a silent FALLBACK when no current waist is on file, so nobody loses a protection they had before;
//   2. the too-light safety checks (under 18.5: WHO Technical Report Series 894, PMID 11234459), which a waist
//      cannot replace: no calorie cut, the goal-weight warning, the weekly-review doctor line, the bone-health factor.
export function massForHeight(p = {}) { const h = +p?.heightCm / 100, w = +p?.weightKg; return h > 0 && w > 0 ? w / (h * h) : null; }
export const UNDER_RANGE = 18.5;
/** True when weight is under the healthy range for height (adult line). kg lets a caller test a goal weight. */
export const underRange = (p = {}, kg = p?.weightKg) => { const m = massForHeight({ heightCm: p?.heightCm, weightKg: kg }); return m != null && m < UNDER_RANGE; };

/**
 * The size step the plan rules read: { level: 'under' | 'mid' | 'high' | null, by: 'waist' | 'fallback' | null }.
 * With a current waist: under 0.5, 0.5 to 0.59, 0.6 or more [J]. Without: the fallback at 25 and 30, as before.
 */
export function sizeLevel(p, now = Date.now()) {
  const r = whtrOf(p, now);
  if (r != null) return { level: r >= HIGH ? 'high' : r >= HALF ? 'mid' : 'under', by: 'waist', whtr: r };
  const m = massForHeight(p?.profile || p);
  return m == null ? { level: null, by: null, whtr: null } : { level: m >= 30 ? 'high' : m >= 25 ? 'mid' : 'under', by: 'fallback', whtr: null };
}
/**
 * Joints carry more load: jumps swapped, a gentler first month, a gentler running start.
 * 23 Dec 2026 (merge review): EITHER measure switches it on [J]: a waist of 0.6 of height or more, or the weight-for-height
 * line (30) that protected people before. Joint load follows body weight, so a smaller waist never removes a protection a
 * heavier member already had. The member can still switch "Joint-friendly training" off themselves.
 */
export const jointLoadHigh = (p, now = Date.now()) => {
  const m = massForHeight(p?.profile || p);
  return sizeLevel(p, now).level === 'high' || (m != null && m >= 30);
};
/**
 * The weight that per-kg protein and carbohydrate are worked from. At the 'high' step [J] it is the weight for this
 * height at index 25 plus 40% of the rest, so 130 kg is not fed as 130 kg of muscle. Otherwise the real weight.
 * Fallback line kept exactly as it was (over 30, not 30 itself).
 */
export function referenceWeightKg(p = {}, now = Date.now()) {
  const w = +p.weightKg, hM = +p.heightCm / 100;
  if (!(w > 0) || !(hM > 1.2)) return w || 0;
  const base = 25 * hM * hM, r = whtrOf(p, now), on = r != null ? r >= HIGH : w / (hM * hM) > 30;
  return on && w > base ? base + 0.4 * (w - base) : w;
}
/**
 * Lean enough for the estimated energy floor to apply (js/nutrition-targets.js eaFloorFallback). This one is a safety
 * floor, so it is never narrowed: a waist under half the height OR the old fallback line (under 25) switches it on.
 */
export function leanForFloor(p = {}, now = Date.now()) {
  const r = whtrOf(p, now), m = massForHeight(p);
  return (r != null && r < HALF) || (m != null && m < 25);
}

/* ---------- What the member reads ---------- */
/**
 * One short result for a screen: { ratio, band, title, line, targetCm } or null when there is nothing to say
 * (no current waist, pregnancy, or under 18: no body-shape message is put in front of a child [J]).
 */
export function memberResult(x, now = Date.now()) {
  const p = x?.profile && typeof x.profile === 'object' ? x.profile : x;
  if (!p || (fin(p.age) && +p.age < 18)) return null;
  const r = whtrOf(x, now), b = bandOf(r); if (!b) return null;
  const targetCm = Math.round(+p.heightCm / 2);
  const line = b.id === 'low' ? 'Your waist is well under half your height. Nothing to bring down.'
    : b.id === 'under' ? 'Your waist is under half your height. Keep it there.'
    : b.id === 'over' ? `${MEMBER_LINE} For you that is under ${targetCm} cm.`
    : `${MEMBER_LINE} For you that is under ${targetCm} cm. Step by step is fine, and a routine check with your doctor is worth having.`;
  return { ratio: r, band: b.id, title: b.label, line, targetCm };
}
/** Offer the tape step when a plan rule is running on the fallback (no waist, or the reading has gone old). Never under 18 or in pregnancy. */
export function offerTape(S, now = Date.now()) {
  const p = S?.profile; if (!p || !(+p.heightCm > 100) || pregnant(p) || (fin(p.age) && +p.age < 18)) return null;
  if (whtrOf(S, now) != null) return null;
  // Only when a rule is really running on the fallback: the 'high' step (joints, protein), or a weight-loss pace.
  if (sizeLevel(S, now).level !== 'high' && !/lose|recomp/.test(p.goal || '') && p.dietGoal !== 'lose') return null;
  const old = newestWaist(S, now);
  return { stale: !!old, text: old ? 'Your waist reading is over 6 months old. Measure again so your plan fits you.' : 'Add your waist once, so your plan fits your shape.' };
}
