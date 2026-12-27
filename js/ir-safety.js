// Injury & Recovery brief, helper "safety" (25 Dec 2026): the pure safety checks the rehab screens share.
//
// What was reproduced before this file (kit probe review-checks.mjs, and by hand):
//   G4  dischargeResult() marked a programme finished with every question left blank (a blank was read as "No").
//   G5  dischargeResult() marked a programme finished in phase 1 of a PAUSED plan when it was called directly.
//   The stop, weekly and finish forms came with "No" already chosen, and the weekly ratings started at 5.
//   A check-in with 9/10 pain AFTER the session, and low pain during it and the next morning, still passed the phase.
//   A knee-bend cap from the surgeon was glued onto the old dose ("70 to 90 degrees (bend no further than 60)").
//   An exercise the plan had taken out could still be opened from the Train list.
//
// This file adds no diagnosis and no treatment rule. It only ever blocks, holds or asks again. Every number here is
// either read from the reviewed rules in js/rehab.js or marked [J] (judgement, waits for the clinicians' sheet in
// docs/clinical-review). Pure: no DOM, storage, network or clock (pass `now`). Tested by tests/ir-safety.test.mjs.

const DAY = 864e5;
export const IR_SAFETY_VERSION = 1;

/* ---------- Answers: Yes / No / Unsure, and "not answered" is its own state ---------- */
/** 'yes' | 'no' | 'unsure' | null (not answered). true/false are accepted for the older callers. */
export function answerOf(v) {
  if (v === true || v === 'yes' || v === 1 || v === '1') return 'yes';
  if (v === false || v === 'no' || v === 0 || v === '0') return 'no';
  if (v === 'unsure') return 'unsure';
  return null;
}
/** A warning-sign question counts as present for "yes" and for "unsure". "Unsure" is not a "no". [J] */
export const countsAsYes = v => { const a = answerOf(v); return a === 'yes' || a === 'unsure'; };
/** Indexes (or ids) of the questions with no answer yet. keys: the keys to look up in `ans`. */
export const missingKeys = (keys, ans = {}) => keys.filter(k => answerOf(ans?.[k]) == null);

const RANK = { emergency: 4, urgent: 3, soon: 2, assess: 1 };
export const worstLevel = levels => levels.filter(l => RANK[l]).sort((a, b) => RANK[b] - RANK[a])[0] || null;

/**
 * Route at once: the most urgent emergency or urgent sign already answered "yes" or "unsure", with the rest of the
 * form blank. A diagnosis can only switch off a sign marked coveredByDiagnosis, and only once "diagnosed" is itself
 * answered yes; before that the sign counts. Never returns a level for a blank.
 * @returns null | { level, hits }
 */
export function routeNow(qs = [], ans = {}, { diagnosed = false, levels = ['emergency', 'urgent'] } = {}) {
  const hits = qs.filter((f, i) => levels.includes(f.level) && countsAsYes(ans[i]) && !(diagnosed && f.coveredByDiagnosis && !f.alwaysAsk));
  if (!hits.length) return null;
  const level = worstLevel(hits.map(h => h.level));
  return { level, hits: hits.filter(h => h.level === level) };
}

/* ---------- Age: the real band, never a stand-in number ---------- */
export const AGE_BANDS = Object.freeze([['u13', 'Under 13'], ['13-17', '13 to 17'], ['18+', '18 or over']]);
export const AGE_BAND_Q = 'How old are you?';
export const MINOR_CLINICIAN_Q = 'Has a physio or doctor checked this injury?';
export const MINOR_GUARDIAN_Q = 'Does a parent or guardian agree to you doing this programme?';
/** Programmes a clinician has approved for ages 13 to 17. EMPTY: no such list has been signed. While it is empty and the
 *  irMinorApprovedPaths switch is off, the reviewed rule stands (clinician check + guardian agreement, both stated). */
export const MINOR_APPROVED_PATHS = Object.freeze([]);
/** The band from what the profile really holds. Null = not known: ask. Never guesses. */
export function ageBandOf(profile = {}) {
  const a = Number(profile?.age);
  if (Number.isFinite(a) && a > 0) return a < 13 ? 'u13' : a < 18 ? '13-17' : '18+';
  if (profile?.ageBand === '18+') return '18+';
  return null; // 'under18' alone does not say under 13 or 13 to 17
}
/**
 * May this person use rehab? band: 'u13' | '13-17' | '18+' | null.
 * @returns { ok, minor?, level?, why?, need? }  need: 'age' when the band is not known (nothing starts until asked).
 */
export function ageBandGate(band, { clinician = null, guardian = null, condId = null, approvedOnly = false, approved = MINOR_APPROVED_PATHS } = {}) {
  if (band === '18+') return { ok: true };
  if (band === 'u13') return { ok: false, level: 'assess', why: 'Shred rehab is for ages 13 and over. A physio or doctor should look after injuries in younger children.' };
  if (band !== '13-17') return { ok: false, need: 'age', level: 'assess', why: 'Please choose your age group first.' };
  if (approvedOnly && !approved.includes(condId)) return { ok: false, minor: true, level: 'assess', why: 'This programme has not been approved for under-18s. A physio or doctor should set the plan.' };
  const c = answerOf(clinician), g = answerOf(guardian);
  if (c == null || g == null) return { ok: false, minor: true, need: 'minor', level: 'assess', why: 'Please answer both questions.' };
  if (c !== 'yes') return { ok: false, minor: true, level: 'assess', why: 'Under 18, growing bones can be injured in ways adults\' can\'t, so a physio or doctor should check it first.' };
  if (g !== 'yes') return { ok: false, minor: true, level: 'assess', why: 'Under 18, a parent or guardian should agree to the programme first.' };
  return { ok: true, minor: true, note: 'Under 18: a clinician\'s check and a parent\'s or guardian\'s agreement were stated by the user (not verified by the app).' };
}

/* ---------- Finishing a programme: everything is checked again, at the moment of finishing ---------- */
export const COMPLETE_TEXT = Object.freeze({
  phase: 'You are not in the last phase yet, so the programme can\'t be finished here.',
  paused: 'The programme is paused. A physio or doctor restarts it in Clinician mode before it can be finished.',
  hold: 'A warning sign or a hold is still open. It has to be checked and cleared first.',
  missing: 'Please answer every question. Choose "Not sure" if you don\'t know.',
  unsure: '"Not sure" means it is not time to finish yet. Ask a physio to check it with you.',
  evidence: 'Some of the last phase\'s checks are not met yet.',
  noGoal: 'There is no activity rating on record yet. Do the weekly check-in first.',
  review: 'Your last sessions were flare-ups. A physio should review the plan before you finish.',
  authority: 'Your clinician finishes this programme with you in Clinician mode.',
  unknown: 'The checks could not be read, so nothing was changed. Please try again.',
});
/**
 * One decision, most protective first. It is the caller's job to work the facts out fresh (js/rehab.js dischargeResult
 * does); this function decides and never defaults a missing fact to "fine".
 * facts: { known, lastPhase, paused, holds:[{id,title}], redFlag:{level,hits}|null, missingFlags:[], missingItems:[],
 *          openItems:[], unsureItems:[], evidenceMet, goalRated, needsReview, authorityNeeded, authorityGiven }
 * @returns { status: 'stop'|'blocked'|'incomplete'|'notYet'|'ok', reasons:[{id,text}], ... }
 */
export function completionGate(f = {}) {
  const R = id => ({ id, text: COMPLETE_TEXT[id] });
  if (!f.known) return { status: 'blocked', reasons: [R('unknown')] };
  if (f.redFlag?.level) return { status: 'stop', level: f.redFlag.level, hits: f.redFlag.hits || [], reasons: [] };
  const hard = [];
  if (f.paused) hard.push(R('paused'));
  if ((f.holds || []).length) hard.push({ id: 'hold', text: COMPLETE_TEXT.hold, holds: f.holds.map(h => h.id || String(h)) });
  if (!f.lastPhase) hard.push(R('phase'));
  if (hard.length) return { status: 'blocked', reasons: hard };
  if ((f.missingFlags || []).length || (f.missingItems || []).length) return { status: 'incomplete', reasons: [R('missing')], missingFlags: f.missingFlags || [], missingItems: f.missingItems || [] };
  if ((f.openItems || []).length || (f.unsureItems || []).length) return { status: 'notYet', reasons: (f.unsureItems || []).length ? [R('unsure')] : [], items: [...(f.openItems || []), ...(f.unsureItems || [])] };
  const soft = [];
  if (f.needsReview) soft.push(R('review'));
  if (!f.evidenceMet) soft.push(R('evidence'));
  if (!f.goalRated) soft.push(R('noGoal'));
  if (f.authorityNeeded && !f.authorityGiven) soft.push(R('authority'));
  if (soft.length) return { status: 'blocked', reasons: soft };
  return { status: 'ok', reasons: [] };
}

/* ---------- One unresolved red response holds progression ---------- */
const sameDay = (a, b, key) => key(a) === key(b);
const localDay = at => { const d = new Date(at); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
/**
 * The latest session day whose response was red and has not been followed by a session day that was not red.
 * A red day is: the programme's own pain rule says red (js/rehab.js painLight, passed in as `light`) for the WORST
 * answers of that local day, which includes pain AFTER the session. A later day counts as "not red" only when its
 * next-morning answer is in: a missing morning is not a zero.
 * Resolution rule [J]: one later, fully answered, not-red session day. A reviewed protocol may set a stricter one.
 * checkins: [{ at, during, after, nextMorning }]. light(k) → 'red'|'amber'|'green'.
 * @returns null | { at, during, after, nextMorning, waiting: 'next-session'|'morning' }
 */
export function unresolvedRed(checkins = [], light, { dayKey = localDay } = {}) {
  const days = [];
  // 27 Dec 2026 (safety brief, phase 1C): a deleted record says nothing; a symptom note can open a hold, but only a real
  // session day (a "during" answer on a check-in) with its morning answer clears one.
  const real = k => k.symptomOnly !== true && Number.isFinite(k.during);
  for (const k of [...checkins].filter(x => !voidRow(x) && Number.isFinite(x.at)).sort((a, b) => a.at - b.at)) {
    const last = days[days.length - 1];
    if (last && sameDay(last.at, k.at, dayKey)) last.session ||= real(k);
    if (last && sameDay(last.at, k.at, dayKey)) {
      last.during = Math.max(last.during ?? -1, k.during ?? -1); last.after = Math.max(last.after ?? -1, k.after ?? -1);
      if (k.nextMorning != null) last.nextMorning = Math.max(last.nextMorning ?? -1, k.nextMorning);
      for (const key of ['during', 'after']) if (last[key] < 0) last[key] = null;
    } else days.push({ at: k.at, during: k.during ?? null, after: k.after ?? null, nextMorning: k.nextMorning ?? null, session: real(k) });
  }
  let open = null;
  for (const d of days) {
    const l = light(d);
    if (l === 'red') { const { session, ...r } = d; open = { ...r, waiting: 'next-session' }; }
    else if (open && d.session) { if (d.nextMorning == null) open = { ...open, waiting: 'morning' }; else open = null; }
  }
  return open;
}

/* ---------- The surgeon's or physio's structured orders ---------- */
/** 'unknown' (nothing entered), 'none' (a clinician recorded "no restrictions"), or 'set'. Unknown is NOT unrestricted. */
export function ordersState(plan = {}) {
  const r = plan?.restrictions;
  if (!r) return 'unknown';
  const fields = r.fields || {};
  const any = Object.values(fields).some(v => v != null && v !== '' && v !== false);
  if (any) return 'set';
  return String(r.text || '').trim().toLowerCase() === 'none' ? 'none' : (String(r.text || '').trim() ? 'set' : 'unknown');
}
/** Degree targets written in a dose: "70–90°", "to 90 degrees", "90°". Returns [{ lo, hi }]. */
export function doseDegrees(dose = '') {
  const out = [], s = String(dose);
  for (const m of s.matchAll(/(\d{1,3})\s*(?:°|degrees?|deg)?\s*(?:–|-|to)\s*(\d{1,3})\s*(?:°|degrees?|deg)/gi)) out.push({ lo: +m[1], hi: +m[2] });
  const rest = s.replace(/(\d{1,3})\s*(?:°|degrees?|deg)?\s*(?:–|-|to)\s*(\d{1,3})\s*(?:°|degrees?|deg)/gi, ' ');
  for (const m of rest.matchAll(/(\d{1,3})\s*(?:°|degrees?\b|deg\b)/gi)) out.push({ lo: +m[1], hi: +m[1] });
  return out;
}
/** Exercises that put body weight through the leg. Ids from js/rehab.js phase lists (js/rehab-scan-rules.js GROUPS.standing
 *  and deepKneeLoad name the same ones); legPress loads the leg while seated, so it is listed here by name. */
export const LEG_LOADING = Object.freeze(['walk', 'runEasy', 'runSprints', 'squat', 'lunge', 'reverseLunge', 'lateralLunge', 'bulgarian', 'gobletSquat', 'stepUp', 'stepDown', 'sitToStand', 'wallSit', 'calfRaise', 'singleCalf', 'heelDrop', 'heelDropImpact', 'towelHeelRaise', 'singleLegBalance', 'perturbationBalance', 'bandedWalk', 'starReachDrill', 'spanishSquat', 'declineSquat', 'splitSquatSupported', 'legPress', 'hopDrill', 'figure8HopDrill', 'pogoJumps', 'plyoLunge', 'jumpingJacks', 'sideHopDrill', 'jumpSquat', 'burpee', 'aSkip', 'cuttingDrill', 'kickProgression', 'rdl', 'singleLegRdl', 'farmerCarry', 'suitcaseCarry', 'hipThrust', 'gluteBridge', 'bridge', 'singleLegBridge']);
const NWB = /\b(non|no|nil|none|zero)\b[\s-]*(weight|wb)|\bnwb\b|^none$|^no$/i;
/** Does the recorded weight-bearing order say "none"? Text is the clinician's own words. Unknown text → false here and
 *  the caller keeps the plan's own cautious list; the app never reads a free-text order as a permission. */
export const noWeightBearing = fields => NWB.test(String(fields?.weightBearing ?? '').trim());
const KNEE_BEND = ['heelSlide', 'legPress', 'gobletSquat', 'stepUp', 'sitToStand', 'bikeEasy', 'squat', 'lunge'];
/**
 * Apply the orders to one exercise list. It only removes. A dose that names an angle above the knee-bend cap is
 * removed (never kept with the cap added to it); a knee-bend exercise with no angle in its dose keeps the cap line,
 * as before. With "no weight through the leg", every leg-loading exercise goes.
 * @returns { list, removed: [{ id, why }] }
 */
export function applyOrders(list = [], plan = {}, { kneeBend = KNEE_BEND, legLoading = LEG_LOADING } = {}) {
  const f = plan?.restrictions?.fields || {}, cap = Number(f.flexionLimitDeg) > 0 ? Number(f.flexionLimitDeg) : null, nwb = noWeightBearing(f);
  const out = [], removed = [];
  for (const [id, dose, ...more] of list) {
    if (nwb && legLoading.includes(id)) { removed.push({ id, why: 'no weight through the leg' }); continue; }
    if (cap && kneeBend.includes(id)) {
      const over = doseDegrees(dose).some(d => d.hi > cap);
      if (over) { removed.push({ id, why: `its target goes past the ${cap}° limit` }); continue; }
      out.push([id, `${dose} (bend the knee no further than ${cap}°)`, ...more]); continue;
    }
    out.push([id, dose, ...more]);
  }
  return { list: out, removed };
}
/** Is this one exercise taken out by the orders right now? (the same rule, asked at the tap) */
export function orderBlock(id, dose, plan = {}) {
  const r = applyOrders([[id, dose || '']], plan).removed[0];
  return r ? { id: 'orders', level: 'assess', title: 'Not in your plan for now', text: `This exercise is out of your plan for now: ${r.why}. Your surgeon or physio changes that in Clinician mode.` } : null;
}

/* ---------- Scan tick-list: unsigned rules never release anything on their own ---------- */
/**
 * The scan decision the screens may act on. `decide` is js/rehab-scan-rules.js decide (passed in: this file stays free
 * of rule tables). While the rules are unsigned, or a report has gone out of date before a clinician lifted its hold,
 * nothing is released by the passing of time or by a phase: the decision is worked out as if no time had passed
 * (now: 0, phase: 0), so every hold the ticks ever produced stays until a clinician marks the report read and lifts it.
 * A hold with no end date behaves the same way: it has no date to run out.
 * @returns null | { ...decision, review: true|false, reviewWhy }
 */
export function scanDecision(items = [], { decide, signed = false, now = 0, phase = 0, staleDays = 183 } = {}) {
  if (typeof decide !== 'function') return null;
  const ticked = (items || []).filter(it => it?.ticks && Object.keys(it.ticks).length);
  if (!ticked.length) return null;
  const frozen = () => decide(ticked, { now: 0, phase: 0 });
  if (!signed) { const d = frozen(); return d ? { ...d, stale: [], review: true, reviewWhy: 'unsigned' } : null; }
  const live = decide(ticked, { now, phase });
  const old = ticked.filter(it => it.takenOn && now - new Date(it.takenOn + 'T12:00').getTime() > staleDays * DAY && !it.review?.clears);
  const noEnd = ticked.filter(it => Object.values(it.ticks).some(t => t && (t.duration === 'unknown' || t.weeks === 'unknown' || t.until === 'unknown')) && !it.review?.clears);
  if (!old.length && !noEnd.length) return live ? { ...live, review: false } : null;
  const keep = decide([...new Set([...old, ...noEnd])], { now: 0, phase: 0 });
  if (!keep) return live ? { ...live, review: true, reviewWhy: 'out-of-date' } : null;
  const a = live || { stop: null, cap: null, capWhy: '', block: [], blockWhy: [], refer: [], notes: [], rows: [], stale: [] };
  const stop = !a.stop ? keep.stop : !keep.stop ? a.stop : (RANK[keep.stop.level] || 0) > (RANK[a.stop.level] || 0) ? keep.stop : a.stop;
  const cap = a.cap == null ? keep.cap : keep.cap == null ? a.cap : Math.min(a.cap, keep.cap);
  return { ...a, stop, cap, capWhy: cap === keep.cap && keep.cap != null ? keep.capWhy : a.capWhy, block: [...new Set([...a.block, ...keep.block])], blockWhy: [...new Set([...a.blockWhy, ...keep.blockWhy])],
    refer: [...new Set([...a.refer, ...keep.refer])], review: true, reviewWhy: old.length ? 'out-of-date' : 'no-end-date' };
}
export const SCAN_REVIEW_TEXT = Object.freeze({
  unsigned: 'These scan rules are a draft, so they can only hold things back. A physio or doctor lifts a hold by marking your report read in Clinician mode.',
  'out-of-date': 'Your scan report is over 6 months old and its hold was never lifted. It stays until a physio or doctor reviews it.',
  'no-end-date': 'This hold has no end date. It stays until a physio or doctor reviews it.',
});

/* ---------- Evidence: this episode, this side, recent enough ---------- */
/** How long a measurement may be used for a phase or finish decision. [J] 42 days: the same 6 weeks the start answers
 *  are kept for (js/rehab-flow.js). A reviewed protocol may set its own. */
export const EVIDENCE_FRESH_DAYS = 42;
/**
 * May this reading count for a decision in this episode? Returns { ok, why }.
 * reading: { at, side?, episode?|planId? }. ctx: { startedAt, side?, episode?, now, freshDays }.
 * Older or other-side readings are kept in history; they are just not counted.
 */
export function evidenceOk(reading, { startedAt = null, side = null, episode = null, now, freshDays = EVIDENCE_FRESH_DAYS } = {}) {
  if (!reading || !Number.isFinite(reading.at)) return { ok: false, why: 'no-date' };
  if (!Number.isFinite(now)) return { ok: false, why: 'no-clock' };
  if (reading.at > now + 5 * 60e3) return { ok: false, why: 'future' };
  if (Number.isFinite(startedAt) && reading.at < startedAt) return { ok: false, why: 'before-episode' };
  const ep = reading.episode ?? reading.planId ?? null;
  if (episode != null && ep != null && ep !== episode) return { ok: false, why: 'other-episode' };
  if (side && reading.side && reading.side !== side && reading.side !== 'both') return { ok: false, why: 'other-side' };
  if (now - reading.at > freshDays * DAY) return { ok: false, why: 'stale' };
  return { ok: true, why: null };
}
// 27 Dec 2026 (safety brief, phase 1A): evidenceOk existed and nothing asked it, so a phase or finish check took the last
// row of a list whatever it was: an activity score from before the injury finished a programme. currentReadings is the one
// place the checks in js/rehab.js now get their rows from. It only leaves rows out; the plan itself is never changed.
const GONE = ['deleted', 'superseded', 'invalid', 'void', 'draft', 'pending', 'unconfirmed', 'aborted', 'incomplete'];
/** Deleted, replaced, unfinished, unconfirmed or not a real record. */
export const voidRow = x => !x || typeof x !== 'object' || !!(x.deleted || x.deletedAt || x.superseded || x.supersededBy || x.invalid || x.draft || x.aborted || x.demo || x.preview || x.unconfirmed || x.confirmed === false || GONE.includes(x.status));
const dayStart = at => { const d = new Date(at); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
/** From when a reading belongs to this plan. plan.evidenceFrom: the first of its own starting tests, or the day a
 *  clinician moved it to another body area. Plans made before that was kept: the start of the day they began, because the
 *  starting tests are taken just before the plan is made. Null = not known, so no lower limit. */
export const evidenceStart = (plan = {}) => (Number.isFinite(plan.evidenceFrom) ? plan.evidenceFrom : Number.isFinite(plan.startedAt) ? dayStart(plan.startedAt) : null);
const tagFits = (tag, plan) => tag == null || [plan.episodeId, plan.id, `ep:${plan.startedAt}`].includes(tag) || String(tag).startsWith(`ep_${plan.startedAt}_`);
/**
 * The rows of one list (scores, tests, strength, check-ins) that may count for this plan now, oldest first by their own
 * date, never by their place in the list. The newest version of a record wins, so a deleted or corrected one cannot come
 * back with a late sync. freshDays: leave out older ones too (used for finishing). Side is judged by each check itself.
 */
export function currentReadings(rows = [], plan = {}, { now, freshDays = Infinity } = {}) {
  const startedAt = evidenceStart(plan), me = plan.member ?? plan.ownerUid ?? null, byId = new Map(), out = [], seen = new Set();
  const version = x => (Number.isFinite(x.rev) ? x.rev : Number.isFinite(x.updatedAt) ? x.updatedAt : x.deletedAt || x.at || 0);
  const list = (Array.isArray(rows) ? rows : []).filter(x => x && typeof x === 'object');
  for (const x of list) if (x.id != null) { const had = byId.get(x.id); if (!had || version(x) >= version(had)) byId.set(x.id, x); }
  for (const x of list) {
    if (x.id != null && byId.get(x.id) !== x) continue;
    const who = x.member ?? x.ownerUid ?? null;
    if (voidRow(x) || (who != null && me != null && who !== me) || !tagFits(x.episode ?? x.episodeId ?? x.planId, plan)) continue;
    if (!evidenceOk(x, { startedAt, now, freshDays }).ok) continue;
    const key = JSON.stringify(x); if (seen.has(key)) continue;
    seen.add(key); out.push(x);
  }
  return out.sort((a, b) => a.at - b.at);
}
/** The movement tests of a plan that may count now, recent ones only. */
export const scopedTests = (plan = {}, now) => currentReadings(plan.tests, plan, { now, freshDays: EVIDENCE_FRESH_DAYS });
/** The plan with every list narrowed to what may count now. A copy: history stays on the plan itself. */
export function currentPlan(plan = {}, now, freshDays = Infinity) {
  const c = { ...plan };
  for (const k of ['checkins', 'tests', 'psfs', 'kneeTests', 'strength', 'selfChecks', 'sane', 'groc']) c[k] = currentReadings(plan[k], plan, { now, freshDays: k === 'checkins' || k === 'selfChecks' ? Infinity : freshDays });
  return c;
}
/** Did a clinician approve finishing THIS phase, since it began? */
export const finishApproved = (plan = {}) => { const a = plan?.finishApproval; return !!a?.by && a.phase === plan.phase && !(a.at < plan.phaseStartedAt); };

/* ---------- The same answer at the tap: may THIS exercise start now? ---------- */
/**
 * Asked by every start (Train list, search, a reminder, a link, a button drawn earlier, a plan kept offline).
 * facts: { id, programme: { all: [ids in any phase], current: [[id, dose]], later: [ids only in later phases] } | null,
 *          stop: js/rehab-stop.js exerciseBlock() result | null, scanBlock: [ids] | null, scanStop: bool, plan }
 * @returns null (may start) | { id, level, title, text }
 */
export function startBlock({ id, programme = null, stop = null, scanBlock = null, plan = null } = {}) {
  if (!id) return { id: 'unknown', level: 'assess', title: 'Nothing was started', text: 'The safety check could not run, so nothing was started. Please try again.' };
  if (stop) return stop;
  if (!programme) return null; // no rehab programme running: the general training checks decide
  if ((scanBlock || []).includes(id)) return { id: 'scan', level: 'assess', title: 'Not in your plan for now', text: 'This exercise is held back by what your scan report said. A physio or doctor lifts that in Clinician mode.' };
  const dose = (programme.current || []).find(x => x[0] === id)?.[1] ?? (programme.doses || {})[id] ?? '';
  const ob = programme.all.includes(id) || LEG_LOADING.includes(id) || KNEE_BEND.includes(id) ? orderBlock(id, dose, plan || {}) : null;
  if (ob) return ob;
  if ((programme.raw || []).includes(id) && !(programme.current || []).some(x => x[0] === id)) return { id: 'removed', level: 'assess', title: 'Not in your plan for now', text: 'This exercise has been taken out of your rehab plan for now. Open Rehab to see today\'s list.' };
  if ((programme.later || []).includes(id)) return { id: 'phase', level: null, title: 'Not in this phase yet', text: 'This exercise belongs to a later phase of your rehab programme. It opens when you reach that phase.' };
  return null;
}
/** The id lists startBlock needs, from a condition and the plan's phase. currentList: today's list after every filter. */
export function programmeIds(cond, phase = 0, currentList = []) {
  if (!cond?.phases) return null;
  const at = i => (cond.phases[i]?.exercises || []).map(x => x[0]);
  const upTo = new Set(), later = new Set(), all = new Set(), doses = {};
  cond.phases.forEach((ph, i) => { for (const [id, d] of ph.exercises || []) { all.add(id); if (i === phase) doses[id] = d; else doses[id] ??= d; } at(i).forEach(id => (i <= phase ? upTo : later).add(id)); });
  return { all: [...all], current: currentList, raw: at(phase), later: [...later].filter(id => !upTo.has(id)), doses };
}
