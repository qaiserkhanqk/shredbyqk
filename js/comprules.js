// Competition integrity (QK UX & retention master brief, 16 Dec 2026, "P0 | Fix competition integrity before awarding
// prizes"). One place for: which evidence may ever count, the one community time zone for every competition key,
// the three consent states, rule versions, and the proposed next-season model in SHADOW mode only.
// Pure; no DOM, no network. Tests: tests/comprules.test.mjs.
//
// Owner decisions (docs/ux-retention/owner-decisions.md): O1 symptom-neutral credit is version 'v1.1', OFF until
// QK approves it at a period boundary; O2 the shadow model is never shown as standings and never awards anything.
import { occurred, keyOf, addDays, mondayOf, dayEvidence, trainGoal, stepGoal } from './evidence.js';
import { weekOf, legacyMonthOf, DEFAULT_TZ, compWeekKey as cwk, compWeekStart } from './periods.js';

/* ---------- 1. One eligibility check for every kind of evidence ---------- */
// Classes, sets, runs, imported sessions, calm sessions, food entries and check-ins all pass through here before
// daily wins, weekly reports or competition read them. Reasons are returned so "Score looks wrong" can show them.
export const REJECT = Object.freeze({ demo: 'Demo or practice', preview: 'Preview', aborted: 'Stopped before it started', invalid: 'Marked invalid',
  deleted: 'Deleted', future: 'Dated in the future', pending: 'Waiting for the phone clock (a few minutes ahead)', badTime: 'No valid time', duplicate: 'Already counted (same activity from another device or import)' });
/**
 * Why one record may not count, or null if it may. x: any logged record with .at. seen: a Set of keys already counted
 * (phone + Watch duplicates, retried uploads, re-imports). The key is the record's own id, else source+minute+kind.
 */
export function rejectReason(x, now = Date.now(), seen = null) {
  if (!x || typeof x !== 'object') return 'invalid';
  for (const k of ['demo', 'preview', 'aborted', 'invalid', 'deleted']) if (x[k]) return k;
  if (x.deletedAt || x.status === 'deleted') return 'deleted';
  const o = occurred(x.at, now);
  if (o === 'future') return 'future'; if (o === 'pending') return 'pending'; if (o === 'invalid') return 'badTime';
  if (seen) { const k = dedupeKey(x); if (seen.has(k)) return 'duplicate'; seen.add(k); }
  return null;
}
/** Identity of one real-world activity across devices: an explicit id or import id wins; else kind + minute. */
export function dedupeKey(x) {
  if (x.importId) return 'imp:' + x.importId;
  if (x.workoutId) return 'w:' + x.workoutId;
  if (x.uuid) return 'u:' + x.uuid;
  const t = typeof x.at === 'string' ? Date.parse(x.at) : +x.at;
  return `${x.kind || x.type || x.name || 'x'}@${Math.floor(t / 60e3)}`;
}
/** Records that may count, plus what was left out and why (for the "How my points were earned" view). */
export function eligible(list = [], now = Date.now()) {
  const seen = new Set(), ok = [], out = [];
  for (const x of list) { const r = rejectReason(x, now, seen); if (r) out.push({ x, reason: r, why: REJECT[r] }); else ok.push(x); }
  return { ok, out };
}

/* ---------- 2. One community time zone ---------- */
// Every competition week key, scoring boundary, frozen target, upload, rank label, coach result and prize uses the
// community zone. Personal day activities stay in the person's own zone. Default Asia/Dubai [J, brief suggestion].
export const COMMUNITY_TZ = DEFAULT_TZ;
/** 'YYYY-MM-DD' Monday of the competition week containing t, in the community zone (never the device zone). */
export const compWeekKey = (t = Date.now(), tz = COMMUNITY_TZ) => cwk(t, tz);
export { compWeekStart };
/** The competition month (current season keeps the Thursday rule until an explicit season change). */
export const compMonth = (t = Date.now(), tz = COMMUNITY_TZ) => legacyMonthOf(t, tz);
/** A server reply is usable only if it was computed for the same rule version, period and zone. Legacy replies with
 *  no stamp are rejected rather than guessed (brief: "Reject mismatched responses including legacy fallbacks"). */
export function replyMatches(reply, { period, tz = COMMUNITY_TZ, rules = ACTIVE_RULES } = {}) {
  return !!reply && reply.period === period && reply.tz === tz && reply.rules === rules;
}

/* ---------- 3. Consent: private, anonymous participant, named participant ---------- */
// Consent is only ever an explicit choice the person made in Competition. Never inferred from uploaded scores
// (sentScores), a cached rank or a historical score row. Unknown → private (fail closed).
export const CONSENT = Object.freeze(['private', 'anonymous', 'named']);
/**
 * The person's competition state. p = S.profile. Explicit fields: compConsent ('private'|'anonymous'|'named') with
 * compConsentAt; the 15 Dec 2026 fields boardJoin/boardHidden count ONLY when boardJoinVia records a tap ('choice').
 * Returns { state, explicit, needsAsk } where needsAsk = an old member who was placed on the board without asking.
 */
export function consentOf(p = {}) {
  if (CONSENT.includes(p.compConsent)) return { state: p.compConsent, explicit: true, needsAsk: false };
  // A tap on 'Show me on the board' before 16 Dec 2026 stamped boardJoinAt but left boardJoinVia as it was.
  if (p.boardJoinVia === 'choice' || (p.boardJoinAt != null && typeof p.boardJoin === 'boolean')) return { state: p.boardJoin ? (p.boardHidden ? 'anonymous' : 'named') : 'private', explicit: true, needsAsk: false };
  const wasPlaced = p.boardJoin === true && p.boardJoinVia === 'existing';
  return { state: 'private', explicit: false, needsAsk: wasPlaced };
}
/** Idempotent migration of an old profile: keeps explicit opt-outs, never upgrades anyone, records provenance once. */
export function migrateConsent(p = {}, now = Date.now()) {
  if (CONSENT.includes(p.compConsent)) return p; // already migrated or chosen: rerun changes nothing
  const c = consentOf(p);
  p.compConsent = c.state; p.compConsentAt = c.explicit ? (p.boardJoinAt || now) : null; p.compConsentVia = c.explicit ? 'choice' : (c.needsAsk ? 'ask-existing' : 'default-private');
  return p;
}
/** Record a tap in Competition. Leaving takes effect locally at once; the server removal may be pending. Every tap
 *  bumps compConsentSeq, so a board reply asked for under an earlier choice can never be shown (js/board-ui.js). */
export function setConsent(p, state, now = Date.now()) {
  if (!CONSENT.includes(state)) throw new Error('consent state');
  p.compConsent = state; p.compConsentAt = now; p.compConsentVia = 'choice'; p.compConsentSeq = (+p.compConsentSeq || 0) + 1;
  delete p.compRemovalServer;
  if (state === 'private') { p.compRemovalPending = true; delete p.compRemovalConfirmedAt; } // cleared when the server confirms removal
  else { delete p.compRemovalPending; delete p.compRemovalConfirmedAt; } // joining again: no removal is wanted any more
  return p;
}
/** The version of the person's choice a request was made under ('private#0' when nothing was ever chosen). */
export const consentVersion = (p = {}) => `${CONSENT.includes(p.compConsent) ? p.compConsent : 'private'}#${+p.compConsentSeq || 0}@${p.compConsentAt ?? ''}`;

/* Leaving the board (17 Dec 2026, brief §1B). The local opt-out takes effect at once and works offline; the server's
 * removal is a separate fact. States: 'none' (on the board, or never joined), 'pending' (left here, the server has
 * not confirmed yet: retried on every sync), 'confirmed' (the server accepted board_opt_in = false), 'unsupported'
 * (the coach's server is older and has no board_opt_in column: it cannot take anyone off its board, so the app stops
 * sending weekly points to it while the person is private: fail closed). Never read as consent to anything. */
export function removalState(p = {}) {
  if (p.compConsent === 'anonymous' || p.compConsent === 'named') return 'none';
  if (p.compRemovalPending) return p.compRemovalServer === 'unsupported' ? 'unsupported' : 'pending';
  return p.compRemovalConfirmedAt ? 'confirmed' : 'none';
}
/** What the server said about a removal sent under consent version `asked`. A reply for an older choice changes nothing. */
export function noteRemoval(p, result, { asked = consentVersion(p), now = Date.now() } = {}) {
  if (asked !== consentVersion(p) || !p.compRemovalPending) return removalState(p);
  if (result === 'confirmed') { delete p.compRemovalPending; delete p.compRemovalServer; p.compRemovalConfirmedAt = now; }
  else if (result === 'unsupported') { p.compRemovalPending = true; p.compRemovalServer = 'unsupported'; }
  return removalState(p); // 'failed' (offline, server error): stays pending and is sent again next sync
}
/* The server's answer to a board choice (18 Dec 2026, brief §1B; supabase/migrations/20261218_board_consent.sql).
 * The choice goes with the moment it was made (boardChoice). If the server holds a later or stricter answer (another
 * phone left later, the choice was made before joining this coach, the phone's clock is far off, or the consent
 * wording changed), the phone goes private too: the stricter answer wins, it is not counted as a tap, and the person
 * can choose again. Only for the choice the reply was asked under (a rejoin while it was in flight wins). */
export const SERVER_PRIVATE = Object.freeze(['not_joined', 'stale', 'clock', 'stale_version', 'no_community']);
export function boardChoice(p = {}) {
  const state = CONSENT.includes(p.compConsent) ? p.compConsent : 'private';
  return { state, at: Number.isFinite(+p.compConsentAt) && p.compConsentAt != null ? +p.compConsentAt : null, key: consentVersion(p) };
}
export function serverPrivate(p, reason, { asked = consentVersion(p), now = Date.now() } = {}) {
  if (asked !== consentVersion(p) || !SERVER_PRIVATE.includes(reason) || !(p.compConsent === 'anonymous' || p.compConsent === 'named')) return false;
  p.compConsent = 'private'; p.compConsentAt = now; p.compConsentVia = 'server'; p.compConsentSeq = (+p.compConsentSeq || 0) + 1;
  p.compServerReason = reason; delete p.compRemovalPending; delete p.compRemovalServer; delete p.compRemovalConfirmedAt;
  return true;
}
/** May this row appear in lists, player counts, cutoffs and prizes? Only an explicit anonymous or named participant. */
export const mayRank = row => !!row && (row.consent === 'anonymous' || row.consent === 'named');
/** The name a list may show: alias for named, a neutral label for anonymous, nothing for private. */
export const boardName = row => row?.consent === 'named' ? (row.alias || 'Member') : row?.consent === 'anonymous' ? 'Anonymous member' : null;

/* ---------- 4. Rule versions ---------- */
// v1   current season (15 Dec 2026 bug fixes): check-in points scale with the answer (1 best). Kept for settled weeks.
// v1.1 integrity fixes on the same categories: answering the check-in earns the same credit whatever the answers
//      (equal controllable behaviour → equal credit), demo/duplicate evidence rejected everywhere. OFF (owner O1).
// v3   the proposed next-season model below, SHADOW only.
export const RULES = Object.freeze({ v1: { id: 'v1', symptomNeutral: false }, 'v1.1': { id: 'v1.1', symptomNeutral: true } });
export const ACTIVE_RULES = 'v1';
/** Which rules a period uses: settled periods keep the version they were scored under; flags only change future periods. */
export function rulesFor(periodStart, { flags = {}, settled = {} } = {}) {
  if (settled[periodStart]) return settled[periodStart];
  return flags.compRulesV11 === true && flags.compRulesV11From && periodStart >= flags.compRulesV11From ? 'v1.1' : 'v1';
}
/** Check-in credit for one category: v1 scales by the answer, v1.1 only by having answered. a: 1–7 answers (1 best). */
export function checkinCredit(answers = [], max = 10, rules = ACTIVE_RULES) {
  const v = answers.filter(x => Number.isFinite(x) && x >= 1 && x <= 7), n = Math.min(1, v.length / 5);
  if (!v.length) return 0;
  if (RULES[rules]?.symptomNeutral) return Math.round(max * n);
  const q = v.reduce((a, x) => a + (7 - x) / 6, 0) / v.length;
  return Math.round(max * n * q);
}

/* ---------- 5. Proposed next-season model, SHADOW mode ---------- */
// Training or approved recovery adherence 25, nutrition adherence 20, personal activity 15, sleep routine 10, recovery
// behaviours 10, wellbeing activities 10, personal improvement 10 (= 100). Every point is for an action in the person's
// control. No wearable needed; no sensitive disclosure needed; answers never change the points. Computed for review
// only: never stored as a standing, never shown as a rank, never used for an award (owner O2).
export const SHADOW_MAX = Object.freeze({ training: 25, nutrition: 20, activity: 15, sleep: 10, recovery: 10, wellbeing: 10, improvement: 10 });
// [J] up to five qualifying days a week per daily category, so rest days never cost points; categories that are not
// part of someone's plan are removed and the rest rescaled to 100 (so different plans can all reach 100).
export const SHADOW_DAYS = 5;
/**
 * Shadow points for the competition week starting mondayKey. opts: { now, tz, entry: first eligible day key,
 * baselineWeeks: count of earlier weeks with evidence (improvement needs ≥ 2) , prevActiveDays }.
 * Returns { total, parts, eligible, notes } with total on 0–100 over eligible categories.
 */
export function shadowWeek(S = {}, mondayKey, { now = Date.now(), tz = COMMUNITY_TZ, entry = null, prevActiveDays = null, baselineWeeks = 0 } = {}) {
  const today = keyOf(now, tz), hold = new Set(S.holdDays || []), notes = [];
  const days = []; for (let d = mondayKey; d < addDays(mondayKey, 7); d = addDays(d, 1)) if (d <= today && (!entry || d >= entry)) days.push(d);
  const ev = days.map(k => ({ k, hold: hold.has(k), e: dayEvidence(S, k, { now, tz }) }));
  const live = ev.filter(d => !d.hold);
  const tg = trainGoal(S), rehab = live.some(d => d.e.training.rehab);
  // Training: completed planned sessions (or approved recovery/rehab sessions) ÷ planned opportunities, capped. Extra
  // sessions beyond the plan never add points; a hold day removes the opportunity, it never counts as missed.
  let due = tg.days?.length ? live.filter(d => tg.days.includes(new Date(`${d.k}T12:00:00Z`).getUTCDay())).length : tg.perWeek > 0 ? Math.round(tg.perWeek * live.length / 7) : rehab ? live.filter(d => d.e.training.rehab).length : 0;
  const done = live.filter(d => d.e.training.met).length;
  const parts = {}, eligible = {};
  eligible.training = due > 0; parts.training = due > 0 ? SHADOW_MAX.training * Math.min(1, done / due) : 0;
  if (!due) notes.push('No planned training this week: training is not part of this score.');
  const daysMet = (dom, pred) => Math.min(SHADOW_DAYS, live.filter(pred).length) / SHADOW_DAYS;
  eligible.nutrition = true; parts.nutrition = SHADOW_MAX.nutrition * daysMet('nutrition', d => d.e.nutrition.met);
  const sg = stepGoal(S); eligible.activity = sg.eligible;
  // Activity: personal goal reached OR any logged movement session (no wearable needed: a logged walk counts).
  parts.activity = sg.eligible ? SHADOW_MAX.activity * daysMet('activity', d => d.e.activity.met || d.e.training.met) : 0;
  eligible.sleep = true; parts.sleep = SHADOW_MAX.sleep * daysMet('sleep', d => d.e.sleep.logged);
  eligible.recovery = true; parts.recovery = SHADOW_MAX.recovery * daysMet('recovery', d => d.e.recovery.met);
  eligible.wellbeing = true; parts.wellbeing = SHADOW_MAX.wellbeing * daysMet('wellbeing', d => d.e.mind.met);
  // Improvement: more active days than your own average of earlier weeks; needs a 2-week baseline, else not eligible.
  eligible.improvement = baselineWeeks >= 2 && Number.isFinite(prevActiveDays);
  const activeNow = live.filter(d => d.e.training.met || d.e.nutrition.meals > 0 || d.e.recovery.met || d.e.mind.met).length;
  parts.improvement = eligible.improvement ? SHADOW_MAX.improvement * Math.min(1, Math.max(0, (activeNow - prevActiveDays + 1) / 2)) : 0;
  if (!eligible.improvement) notes.push('Personal improvement needs two earlier weeks to compare with.');
  const maxE = Object.keys(SHADOW_MAX).filter(k => eligible[k]).reduce((a, k) => a + SHADOW_MAX[k], 0);
  const raw = Object.keys(SHADOW_MAX).filter(k => eligible[k]).reduce((a, k) => a + parts[k], 0);
  const total = maxE ? Math.round(raw / maxE * 1000) / 10 : null;
  for (const k of Object.keys(parts)) parts[k] = Math.round(parts[k] * 10) / 10;
  return { version: 'v3-shadow', week: mondayKey, tz, total, parts, eligible, notes, liveDays: live.length, holdDays: ev.length - live.length };
}
