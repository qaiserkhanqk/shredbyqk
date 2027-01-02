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
  const all = k => Object.values(profile?.lifeStageFrom || {}).some(v => v?.[k] === true), had = { pregnant: all('pregnant'), postpartum: all('postpartum') };
  if (!profile || !source || !stage || typeof stage !== 'object') return false;
  const clean = Object.fromEntries(STAGES.filter(k => k in stage).map(k => [k, stage[k] === true]));
  const before = profile.lifeStageFrom?.[source] || {}, same = STAGES.every(k => !(k in clean) || !!before[k] === clean[k]) && Object.keys(before).length;
  profile.lifeStageFrom = { ...(profile.lifeStageFrom || {}), [source]: { ...clean, at: same ? before.at ?? at : at } };
  // A yes that became a no is remembered (which stage, where it was said, when; nothing else), so the other screens' old
  // answers can be settled with one question. A new yes in the same place takes the note away. [J] (29 Dec 2026)
  for (const k of ENDS) if (k in clean) {
    if (before[k] === true && !clean[k]) profile.stageChange = { ...(profile.stageChange || {}), [k]: { by: source, at } };
    else if (clean[k] && before[k] !== true && profile.stageChange?.[k]) { const { [k]: _, ...rest } = profile.stageChange; profile.stageChange = rest; }
  }
  if (before.pregnant === true && clean.pregnant === false) quiet(profile, at); else if (clean.pregnant) delete profile.quietUntil;
  // Trying usually ends because she is pregnant. Nothing is asked about it then, nor later if that pregnancy ends: an old
  // "trying" elsewhere only keeps retinoids and doses out.
  if (profile.stageChange?.trying && Object.values(profile.lifeStageFrom).some(v => v?.pregnant === true)) profile.stageChange = { ...profile.stageChange, trying: { ...profile.stageChange.trying, kept: at } };
  // How long ago the birth was, said on Home, is about one recovery only (30 Dec 2026, independent check): it goes the moment
  // that recovery ends, or a pregnancy starts or ends. ppFrom: the day she first said she was recovering.
  if (had.pregnant !== all('pregnant') || (had.postpartum && !all('postpartum'))) delete profile.birthSince;
  if (!all('postpartum')) delete profile.ppFrom; else if (!had.postpartum) profile.ppFrom = at;
  const bf = 'breastfeeding' in clean ? setBreastfeeding(profile, source, clean.breastfeeding) : false;
  return !same || bf;
}
export const PREG_QUIET_MS = 84 * 864e5;
/** Twelve weeks after a pregnancy answer ends, however it ended and wherever it was said, weight praise and "getting ready"
 *  plans stay quiet. What is kept is one date with no reason beside it, so it can stay even after "Don't save". [J] (29 Dec 2026) */
const quiet = (profile, at) => { profile.quietUntil = Math.max(profile.quietUntil || 0, at + PREG_QUIET_MS); };
/** Catches the endings that do not come through setLifeStage (a health tick, an old field). Run whenever answers are re-read. */
export function noteQuiet(S, now = Date.now()) {
  const p = S?.profile; if (!p) return false; let on = false; try { const l = lifeStage(S); on = l.pregnant === true; noteRecovery(p, l.postpartum === true, now); } catch { return false; }
  if (on) { const ch = !p.pregSeen || 'quietUntil' in p; p.pregSeen = true; delete p.quietUntil; return ch; }
  if (!p.pregSeen) return false; delete p.pregSeen; quiet(p, now); return true;
}
/** Members who said it before ppFrom was kept, or as a health tick: the clock starts from the oldest date there is, else today. */
function noteRecovery(p, on, now) {
  if (!on) { delete p.ppFrom; delete p.birthSince; return; }
  if (Number.isFinite(p.ppFrom)) return;
  const at = Object.values(p.lifeStageFrom || {}).filter(v => v?.postpartum === true && Number.isFinite(v.at) && v.at <= now).map(v => v.at);
  p.ppFrom = at.length ? Math.min(...at) : now;
}
/** When her last pregnancy answer ended (0 = none kept). */
export const pregEndedAt = p => (Number.isFinite(p?.quietUntil) ? p.quietUntil - PREG_QUIET_MS : 0);
export const quietNow = (S, now = Date.now()) => { const p = S?.profile, at = p?.stageChange?.pregnant?.at; return now < (p?.quietUntil || 0) || (at != null && now - at < PREG_QUIET_MS); };
const ENDS = Object.freeze(['pregnant', 'postpartum', 'breastfeeding', 'trying']);
/** Two places disagree: she ended a stage in one, and another still says yes. The yes holds (the safer answer) until she
 *  settles it, and she is asked once. @returns 'pregnant' | 'postpartum' | 'breastfeeding' | 'trying' | null */
export function openChange(S) {
  const ch = S?.profile?.stageChange; if (!ch) return null;
  let ls = null; try { ls = lifeStage(S); } catch { return null; }
  return ENDS.find(k => ch[k] && !ch[k].kept && ls[k] && !(k === 'trying' && ls.pregnant)) || null;
}
/** "Keep it as it was": the safer answer stays, and she is not asked again about this change. */
export function keepStage(S, k, at = Date.now()) { const c = S?.profile?.stageChange?.[k]; if (!c) return false; S.profile.stageChange = { ...S.profile.stageChange, [k]: { ...c, kept: at } }; return true; }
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
/** True while "recovering after a birth" is her answer. */
export const birthNow = S => { try { return lifeStage(S || {}).postpartum === true; } catch { return false; } };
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
/** True when a screen has nothing to pass on: its questions were never answered, every value is a no, and it passed
 *  nothing on before. Then nothing is stored, so the general profile doesn't show that she opened the Cycle page, and
 *  no screen takes "never asked" for an answered no. A yes, or the end of an earlier yes, always goes through. (30 Dec 2026) */
export function nothingSaid(profile, source, { answered, breastfeeding, stage } = {}) {
  return answered === false && !breastfeeding && !Object.values(stage || {}).some(Boolean)
    && !profile?.lifeStageFrom?.[source] && !profile?.breastfeedingFrom?.[source];
}
/** Removes one source's answer altogether (a withdrawn permission, a deleted record). Returns true if it changed. */
export function dropLifeStage(profile, source) {
  if (!profile || !source) return false;
  let ch = false;
  if (profile.lifeStageFrom?.[source]?.pregnant) quiet(profile, Date.now());
  if (profile.lifeStageFrom && source in profile.lifeStageFrom) { const { [source]: _, ...rest } = profile.lifeStageFrom; profile.lifeStageFrom = rest; ch = true; }
  if (profile.breastfeedingFrom && source in profile.breastfeedingFrom) { const { [source]: _, ...rest } = profile.breastfeedingFrom; profile.breastfeedingFrom = rest; profile.breastfeeding = Object.values(rest).some(Boolean); ch = true; }
  return ch;
}
/* ---------- After "Delete all cycle data" (QK, 1 Jan 2027: ask her then) ----------
 * What only Cycle had said moves to its own place ('kept'), so every limit stays until she answers, starting Cycle again
 * cannot end it silently, and Home can end it. An urgent hold is a separate record and is never touched here. */
export const keptStages = p => STAGES.filter(k => p?.lifeStageFrom?.kept?.[k] === true);
/** The answers only Cycle gave: what the question before deleting is about. Changes nothing. */
export function onlyInCycle(S) {
  const p = S?.profile, c = p?.lifeStageFrom?.cycle; if (!p || (!c && !p.breastfeedingFrom?.cycle)) return [];
  const probe = { ...p, lifeStageFrom: { ...p.lifeStageFrom }, breastfeedingFrom: { ...p.breastfeedingFrom } }; dropLifeStage(probe, 'cycle');
  const rest = lifeStage({ ...S, profile: probe });
  return STAGES.filter(k => (c?.[k] === true || (k === 'breastfeeding' && p.breastfeedingFrom?.cycle === true)) && !rest[k]);
}
/** Cycle's record was deleted: what only it had said is kept. Returns those answers. */
export function keepAfterDelete(S, at = Date.now()) {
  const p = S?.profile; if (!p) return [];
  const ask = onlyInCycle(S), old = keptStages(p), quietWas = p.quietUntil;
  if (ask.length) setLifeStage(p, 'kept', Object.fromEntries(STAGES.map(k => [k, ask.includes(k) || old.includes(k)])), at);
  dropLifeStage(p, 'cycle');
  if (p.stageChange) { p.stageChange = Object.fromEntries(Object.entries(p.stageChange).filter(([, v]) => v?.by !== 'cycle')); if (!Object.keys(p.stageChange).length) delete p.stageChange; }
  if (lifeStage(S).pregnant) { if (quietWas == null) delete p.quietUntil; else p.quietUntil = quietWas; } // kept, so not ended
  return ask;
}
/** Her "Remove". The paused calorie cut stays paused until she restarts it. */
export function removeKept(S, at = Date.now()) { const p = S?.profile; if (!p) return false; noteCutHold(p, lifeStage(S), at); const ch = dropLifeStage(p, 'kept'), l = lifeStage(S); if (!l.pregnant) delete p.pregSeen; if (!l.postpartum) { delete p.ppFrom; delete p.birthSince; } return ch; }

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
