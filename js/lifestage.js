// Inputs the food targets and the food log take from other screens (domaintrain wiring, 11 Dec 2026).
// - Breastfeeding: said in the skin routine ("Breastfeeding") or the cycle set-up ("affects: breastfeeding"). Either one
//   holds the calorie cut (js/nutrition.js reads profile.breastfeeding). Each screen only updates its own answer, so the
//   cycle screen saying nothing doesn't undo what the skin routine said. Kept on this phone: js/dash.js syncs named
//   profile fields only, and this isn't one of them.
// - Fasting times: in Ramadan, with a prayer-times city or location set, Iftar and Sehri logged for an earlier day are
//   stamped from that day's Maghrib and Fajr (js/prayer.js); otherwise js/foodquick.js keeps its 19:00 / 03:30 defaults.
import { fasting } from './prayer.js';

/** Sets one source's answer (true, false; undefined = no answer from it) and profile.breastfeeding. Returns true if it changed. */
export function setBreastfeeding(profile, source, value) {
  if (!profile || !source || value === undefined) return false;
  const from = { ...(profile.breastfeedingFrom || {}), [source]: !!value };
  const now = Object.values(from).some(Boolean), changed = now !== !!profile.breastfeeding || from[source] !== !!profile.breastfeedingFrom?.[source];
  profile.breastfeedingFrom = from; profile.breastfeeding = now;
  return changed;
}
/** The skin routine's answer: preg 'breastfeeding' → true, any other answer → false, nothing answered → undefined. */
export const skinSays = answers => (answers?.preg ? answers.preg === 'breastfeeding' : undefined);
/** The cycle set-up's answer: true when "breastfeeding" is ticked, false otherwise; no set-up → undefined. */
export const cycleSays = setup => (setup ? (setup.affects || []).includes('breastfeeding') : undefined);

/* ---------- One life-stage answer for every screen (13 Dec 2026 review: skin-genetics.md P0, recovery.md R2) ----------
 * Pregnant, trying for a baby, breastfeeding and a recent birth stay four separate answers. Each screen that asks
 * (Skin routine, Cycle set-up, the profile's health flags) keeps its own answer with its date in
 * profile.lifeStageFrom[source]; any source saying yes counts, so one screen saying nothing never undoes another.
 * What each answer restricts, the same on every screen:
 *   holdsCut      pregnant or breastfeeding: no calorie cut (js/nutrition.js deficitHeld)
 *   avoidProducts pregnant, trying or breastfeeding: retinoids and the pregnancy product conflicts are blocked
 *   restrictSupps any of the four: lab cards give food only, no supplement dose (js/supplements.js contextOf)
 * Trying for a baby blocks products without the app ever calling the person pregnant (labels below).
 * A recent birth without breastfeeding is not breastfeeding. Stays on this phone (js/dash.js syncs named fields only). */
export const STAGES = Object.freeze(['pregnant', 'trying', 'breastfeeding', 'postpartum']);
/** The skin routine's answer as stages: {} when unanswered, else every stage true/false. */
export function skinStage(answers) {
  const v = answers?.preg; if (!v) return undefined;
  return { pregnant: v === 'pregnant', trying: v === 'trying', breastfeeding: v === 'breastfeeding', postpartum: false };
}
/** The cycle set-up's answer as stages (undefined = no set-up). "Recently had a baby" is postpartum; breastfeeding is
 *  its own answer. Trying is not asked there, so it is left out (no answer from this source). */
export function cycleStage(setup) {
  if (!setup) return undefined;
  const a = new Set(setup.affects || []);
  return { pregnant: a.has('pregnant'), breastfeeding: a.has('breastfeeding'), postpartum: a.has('recentBaby') };
}
/** Records one source's answer (an object of stage → true/false; undefined = no answer from it). Keeps
 *  profile.breastfeeding in step (the field js/nutrition.js and older code read). Returns true if anything changed. */
export function setLifeStage(profile, source, stage, at = Date.now()) {
  if (!profile || !source || !stage || typeof stage !== 'object') return false;
  const clean = Object.fromEntries(STAGES.filter(k => k in stage).map(k => [k, stage[k] === true]));
  const before = profile.lifeStageFrom?.[source] || {}, same = STAGES.every(k => !(k in clean) || !!before[k] === clean[k]) && Object.keys(before).length;
  profile.lifeStageFrom = { ...(profile.lifeStageFrom || {}), [source]: { ...clean, at: same ? before.at ?? at : at } };
  const bf = 'breastfeeding' in clean ? setBreastfeeding(profile, source, clean.breastfeeding) : false;
  return !same || bf;
}
const FLAG = { pregnant: /pregnan/i, breastfeeding: /breastfeed/i, trying: /^trying|conceiv/i, postpartum: /^postpartum|recent.?birth|recent.?baby/i };
/**
 * Everything the app was told, resolved once. S = the app state (or { profile }); cycleStatus = the Cycle screen's status
 * when known (js/cycle/status.js statusOf), with cycle = that statusOf result for its breastfeeding / recentBirth split.
 * @returns { pregnant, trying, breastfeeding, postpartum, any, holdsCut, avoidProducts, restrictSupps, from: [sources] }
 */
export function lifeStage(S = {}, { cycleStatus = null, cycle = null } = {}) {
  const p = S.profile || {}, flags = (p.healthFlags || []).map(String), out = { pregnant: false, trying: false, breastfeeding: false, postpartum: false }, from = new Set();
  const yes = (k, src) => { out[k] = true; from.add(src); };
  for (const [src, v] of Object.entries(p.lifeStageFrom || {})) for (const k of STAGES) if (v?.[k] === true) yes(k, src);
  for (const k of STAGES) if (flags.some(f => FLAG[k].test(f))) yes(k, 'profile');
  if (p.pregnant === true || S.beauty?.pregnant === true || p.health?.pregnant) yes('pregnant', 'profile');
  if (p.breastfeeding === true) yes('breastfeeding', 'profile');
  if (p.tryingToConceive === true) yes('trying', 'profile');
  const sk = skinStage(S.beauty?.skin?.routine?.answers); if (sk) for (const k of STAGES) if (sk[k]) yes(k, 'skin');
  if (cycleStatus === 'pregnant') yes('pregnant', 'cycle');
  if (cycleStatus === 'postpartum') { if (cycle?.breastfeeding) yes('breastfeeding', 'cycle'); if (!cycle || cycle.recentBirth || !cycle.breastfeeding) yes('postpartum', 'cycle'); }
  const any = STAGES.some(k => out[k]);
  // 23 Dec 2026 (female brief): the older single tick "Pregnant or breastfeeding" (the health question before the
  // "Cycle & life stage" card, and the Food supplement screen) does not say which one. When that tick is the ONLY thing
  // saying so, the status is unclear: every pregnancy safeguard stays on (pregnant stays true for the rules, as before),
  // and screens use neutral words and offer the card to clear it up. They never call the person pregnant from it.
  const tick = flags.some(f => f === 'pregnant') || (S.food?.supp?.flags || []).includes('pregnant');
  const specific = Object.values(p.lifeStageFrom || {}).some(v => v?.pregnant === true || v?.breastfeeding === true) || p.pregnant === true || S.beauty?.pregnant === true || !!p.health?.pregnant || p.breastfeeding === true || !!sk?.pregnant || !!sk?.breastfeeding || cycleStatus === 'pregnant';
  const unclear = tick && !specific;
  return { ...out, any, unclear, holdsCut: out.pregnant || out.breastfeeding, avoidProducts: out.pregnant || out.trying || out.breastfeeding, restrictSupps: any, from: [...from] };
}
/* ---------- One answer for every reader (25 Dec 2026, Twin brief 05) ----------
 * Several screens read profile.pregnant by itself, so a pregnancy said in Cycle (with her plan permission), in the Skin
 * routine or on the life-stage card held the calorie cut but left Longevity's Fitness Age and Metabolic Health "ready",
 * kept the waist card on and let the weekly review suggest more sessions. They now ask here. The unclear single tick
 * ("pregnant or breastfeeding") counts as pregnant, as it does for every other safeguard. */
export const pregnantNow = S => { try { return lifeStage(S || {}).pregnant === true; } catch { return S?.profile?.pregnant === true; } };
/** Pregnant, breastfeeding or recovering after a birth, from any screen. */
export const maternalNow = S => { try { const l = lifeStage(S || {}); return l.pregnant || l.breastfeeding || l.postpartum; } catch { return S?.profile?.pregnant === true || S?.profile?.breastfeeding === true; } };
/* ---------- A calorie cut never restarts by itself (23 Dec 2026, female brief, acceptance test 4) ----------
 * While pregnancy, breastfeeding or recovery after birth holds the cut, noteCutHold marks profile.stageCut.paused. When
 * the stage later ends (a birth, weaning, a loss, a withdrawn permission), the mark stays, so js/nutrition.js
 * deficitHeld keeps the person at maintenance until THEY tap "Restart my cut" (resumeCut). [J]: this only ever blocks. */
export function noteCutHold(profile, ls, at = Date.now()) {
  if (!profile || !(ls?.holdsCut || ls?.postpartum)) return false;
  if (profile.stageCut?.paused) return false;
  profile.stageCut = { paused: true, at }; return true;
}
export function resumeCut(profile, at = Date.now()) {
  if (!profile?.stageCut?.paused) return false;
  profile.stageCut = { paused: false, resumedAt: at }; return true;
}
/** Removes one source's answer altogether (a withdrawn permission, a deleted record). Returns true if it changed. */
export function dropLifeStage(profile, source) {
  if (!profile || !source) return false;
  let ch = false;
  if (profile.lifeStageFrom && source in profile.lifeStageFrom) { const { [source]: _, ...rest } = profile.lifeStageFrom; profile.lifeStageFrom = rest; ch = true; }
  if (profile.breastfeedingFrom && source in profile.breastfeedingFrom) { const { [source]: _, ...rest } = profile.breastfeedingFrom; profile.breastfeedingFrom = rest; profile.breastfeeding = Object.values(rest).some(Boolean); ch = true; }
  return ch;
}
/** Neutral words for why products are left out: never calls someone who is only trying "pregnant". */
export function productReason(ls) {
  if (!ls?.avoidProducts) return null;
  if (ls.pregnant || ls.breastfeeding) return ls.trying ? 'pregnant, breastfeeding or trying for a baby' : 'pregnant or breastfeeding';
  return 'trying for a baby';
}

const hours = d => (d instanceof Date && !isNaN(d) ? d.getHours() + d.getMinutes() / 60 : NaN);
/** { suhoorEnds, iftar } in local decimal hours for that day, or null (no place set, not Ramadan, or the sums fail). */
export function fastHours(date, opts) {
  if (!opts || !opts.ramadan || !Number.isFinite(opts.lat) || !Number.isFinite(opts.lng)) return null;
  try { const f = fasting(date, opts), x = { suhoorEnds: hours(f.suhoorEnds), iftar: hours(f.iftar) }; return Number.isFinite(x.suhoorEnds) && Number.isFinite(x.iftar) ? x : null; } catch { return null; }
}
