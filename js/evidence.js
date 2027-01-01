// Daily evidence: one versioned description of "what happened on this day" that Home's score card, daily wins, the
// "How my points were earned" breakdown, the weekly/monthly competition and the coach all read (Home, daily wins and
// leaderboard brief §4, 15 Dec 2026). Pure; no browser APIs; tested in tests/evidence.test.mjs.
//
// Rules every domain follows:
//   • An event counts on the local day it HAPPENED (occurrence time), never the day it was uploaded or imported.
//   • A future time is rejected; a time a few minutes ahead is "pending" (phone clocks drift), never credited yet.
//   • Missing is missing: no field is filled with a middle value (the old weekScore turned a blank readiness answer
//     into 4/7 and paid points for it). Each field is validated on its own.
//   • Demo, preview, guided-practice, warm-up and aborted sets never count. Duplicates count once.
//   • Nothing here is a health verdict. Competition evidence is about actions in the person's control.
//
// Domain table (units, eligibility, source precedence, bounds, missing-data behaviour) is in docs/home-wins/scoring.md.
import { targets } from './nutrition.js';
import { visibleTests } from './fitnessage.js';
import { opportunityFacts } from './workout-evidence.js';
import { daysOn, pauseOn } from './opportunity.js';
import { illOn } from './brain-checkin.js';
import { isDeleted, isDraft, isUnconfirmed, isVoid, saysSession } from './record-void.js';

export const EVIDENCE_VERSION = 1;
const DAY = 864e5;
// [J] judgement: phone clocks and watch syncs are often a minute or two out; 10 minutes ahead is "pending", more is wrong.
export const SKEW_MS = 10 * 60e3;
// [J] judgement: one day's steps above 100,000 is not a plausible reading (device double count or typo).
export const MAX_STEPS = 100000;
const EARLIEST = Date.UTC(2020, 0, 1);
// Step goal default: 8,000 a day, around where the benefit of steps levels off for most adults (Paluch et al.,
// Lancet Public Health 2022). Same number Home always used (js/scores.js); the leaderboard's old 7,500 fallback is gone.
export const DEFAULT_STEP_GOAL = 8000;

/** Is this a time an event can have happened at? 'ok' | 'pending' (slightly ahead of now) | 'future' | 'invalid'. */
export function occurred(t, now = Date.now()) {
  const n = typeof t === 'string' ? Date.parse(t) : t;
  if (typeof n !== 'number' || !Number.isFinite(n) || n < EARLIEST) return 'invalid';
  if (n > now + SKEW_MS) return 'future';
  return n > now ? 'pending' : 'ok';
}
const ok = (t, now) => occurred(t, now) === 'ok';

/* ---------- Calendar keys: YYYY-MM-DD in a time zone, and day arithmetic without millisecond maths ---------- */
const pad = n => String(n).padStart(2, '0');
/** YYYY-MM-DD of instant t in time zone tz (IANA, e.g. 'Asia/Dubai'); device time zone when tz is omitted. */
const KEY_FMT = new Map(), KEY_SLOT = new Map();
export function keyOf(t, tz) {
  const d = new Date(t);
  if (!tz) return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  // 17 Dec 2026: one formatter per zone (making one per call cost ~50 µs, which made two years of walks take seconds).
  // Every zone's midnight falls on a 15-minute UTC boundary, so the day is the same across each 15-minute slot.
  const slot = `${tz}|${Math.floor(d.getTime() / 9e5)}`, hit = KEY_SLOT.get(slot); if (hit) return hit;
  let f = KEY_FMT.get(tz); if (!f) { f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }); KEY_FMT.set(tz, f); }
  const p = Object.fromEntries(f.formatToParts(d).map(x => [x.type, x.value])), key = `${p.year}-${p.month}-${p.day}`;
  if (KEY_SLOT.size > 20000) KEY_SLOT.clear(); KEY_SLOT.set(slot, key);
  return key;
}
/** The key n calendar days after key (DST-proof: works on dates, not milliseconds). */
export function addDays(key, n) { const [y, m, d] = key.split('-').map(Number); const u = new Date(Date.UTC(y, m - 1, d + n)); return `${u.getUTCFullYear()}-${pad(u.getUTCMonth() + 1)}-${pad(u.getUTCDate())}`; }
export const weekday = key => { const [y, m, d] = key.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
/** Monday of the week containing key. */
export const mondayOf = key => addDays(key, -((weekday(key) + 6) % 7));
/** Local noon of a key (device time zone): a safe instant inside that day for older helpers that take a time. */
export const noonOf = key => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, 12).getTime(); };
/** The old app stored step days as Date#toDateString() ("Tue Dec 15 2026"); turn either form into YYYY-MM-DD. */
export function normKey(k) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(k)) return k;
  const t = Date.parse(k); if (!Number.isFinite(t)) return null;
  return keyOf(t);
}

/* ---------- Canonical goals ---------- */
const num = v => (v === null || v === undefined || v === '' || typeof v === 'boolean') ? null : (Number.isFinite(+v) ? +v : null);

/**
 * The one step goal for Home, wins and the competition. Precedence: the coach/check-in's approved adjusted target
 * (food.adapt.stepGoal) → the person's own goal (profile.stepGoal) → 8,000. A goal of 0 is valid and means steps are
 * not one of their goals (for example, someone who uses a wheelchair): Activity is then not eligible, never "failed".
 */
export function stepGoal(S = {}) {
  const adapt = num(S.food?.adapt?.stepGoal), own = num(S.profile?.stepGoal);
  if (adapt != null && adapt >= 0) return { goal: Math.round(adapt), source: 'adjusted', eligible: adapt > 0 };
  if (own != null && own >= 0) return { goal: Math.round(own), source: 'profile', eligible: own > 0 };
  return { goal: DEFAULT_STEP_GOAL, source: 'default', eligible: true };
}

/**
 * Training days a week, from the calendar the person actually follows. Precedence: the plan's weekdays → the
 * programme's days a week → profile.weeklyGoal → none. 0 (a wellbeing member with no training plan) is valid and means
 * training is not eligible. A low-frequency plan (1 day a week) is kept as 1, never raised.
 */
export function trainGoal(S = {}) {
  const days = Array.isArray(S.plan?.days) ? [...new Set(S.plan.days.filter(d => Number.isInteger(d) && d >= 0 && d <= 6))] : null;
  if (days && days.length) return { perWeek: days.length, days, source: 'plan' };
  const prog = num(S.program?.days); if (prog != null && prog > 0) return { perWeek: Math.min(7, Math.round(prog)), days: null, source: 'programme' };
  const goal = num(S.profile?.weeklyGoal); if (goal != null && goal >= 0) return { perWeek: Math.min(7, Math.round(goal)), days: null, source: 'profile' };
  if (days) return { perWeek: 0, days: [], source: 'plan' }; // an explicit empty plan: no training days
  return { perWeek: 0, days: null, source: 'none' };
}

/* ---------- Validated records ---------- */
/** A logged set or session that may count: not demo/preview/guided/warm-up/aborted, has real work, valid time. */
// Guided entries (a follow-along video, a timed hold, a run) are written only when finished (js/app.js, js/run-ui.js),
// so they count as training even with 0 reps. Warm-up sets (type 'W') never count.
// 26 Dec 2026 (Codex brief 25 Dec, Phase 3): a deleted, draft or unconfirmed set passed here although recordWhy refused
// it, so a deleted squat still showed as a personal best. isVoid is the shared part of both.
export function validSet(s, now = Date.now()) {
  return !!s && !isVoid(s) && s.type !== 'W' && ok(s.at, now)
    && (s.guided === true || (num(s.reps) || 0) > 0 || (num(s.secs) || 0) > 0 || (num(s.mins) || 0) > 0 || (num(s.km) || 0) > 0);
}
/** Any other logged record (class, run, calm session, "did you train?" answer, recovery action, food entry) that may
 *  count: not demo, preview, aborted, invalid or deleted, and dated at a real time that has happened. Classes were
 *  never checked for demo before 16 Dec 2026: a demo class in the default fixture earned 8 training points
 *  (UX & retention master brief, competition integrity 1; tests/comprules.test.mjs). */
// 19 Dec 2026: the same test as recordWhy (below) for a generic record, so a draft or an unconfirmed entry is not a
// completed action anywhere (QK final brief §3).
export function validRecord(x, now = Date.now()) { return recordWhy('record', x, now) === null; }
/* ---------- ONE eligibility rule for coaching and competition (QK final brief §3, 19 Dec 2026) ----------
 * recordWhy(kind, x) says why a logged record cannot count as a COMPLETED action, or null when it can. Home's score
 * card, daily wins, goal records, reports (this file) and the weekly competition (js/compevidence.js compWhy, which
 * IS this function) all read it, so the same record can never count in one place and not the other.
 * Reproduced on 5a617201: an early-ended calm timer gave mind.met = true, and two unconfirmed (pending) meals met a
 * no-calorie day; drafts, deleted meals, zero or negative portions and unfinished classes also counted here.
 * Reasons: demo, preview, aborted, deleted, invalid, draft, unconfirmed, future, pending (a few minutes ahead of the
 * clock), warmup, unfinished. Intentional differences between coaching and competition are only about WHICH records
 * each reads and on which calendar, never about eligibility: docs/launch/evidence-rules.md. */
/** Marked as not a real, finished, confirmed record, whatever its date: demo, preview, aborted, deleted, invalid, draft
 *  or unconfirmed. For readers that compare stored sets (js/bests.js) and need no clock. */
export { isVoid }; // js/record-void.js
// Legacy imports can hold numeric strings; blank strings, booleans and containers are not numbers.
const scalar = v => (typeof v === 'number' || (typeof v === 'string' && v.trim())) ? num(v) : null;
/** A meal's calories and protein when both are real, non-negative numbers; otherwise null (missing, never 0). */
export function mealNumbers(e) {
  const kcal = scalar(e?.kcal), protein = scalar(e?.protein);
  return kcal != null && protein != null && kcal >= 0 && protein >= 0 ? { kcal, protein } : null;
}
// A portion that is present must be above zero (servings, grams, qty); an absent one is fine (older entries).
// portionOK (a present portion must be above zero) is exported below with the food-pattern helpers.
/** A class or calm break with evidence it was finished. Older finished entries omitted the duration; a recorded one
 *  must be above zero. Ended early, not completed, or still pending: not finished (the attempt stays in history). */
export function finishedTimer(c) {
  if (c.early === true || c.completed === false || ['unfinished', 'stopped', 'partial'].includes(c.status)) return false;
  return (!('minutes' in c) || (scalar(c.minutes) ?? 0) > 0) && (!('mins' in c) || (scalar(c.mins) ?? 0) > 0);
}
export function recordWhy(kind, x, now = Date.now()) {
  if (!x || typeof x !== 'object') return 'invalid';
  if (x.demo) return 'demo';
  if (x.preview) return 'preview';
  if (x.aborted) return 'aborted';
  if (isDeleted(x)) return 'deleted';
  if (x.invalid) return 'invalid';
  if (isDraft(x)) return 'draft';
  if (isUnconfirmed(x)) return 'unconfirmed';
  const o = occurred(x.at, now);
  if (o !== 'ok') return o; // 'future' | 'pending' | 'invalid'
  if (kind === 'set') {
    if (x.type === 'W') return 'warmup';
    if (!(x.guided === true || (num(x.reps) || 0) > 0 || (num(x.secs) || 0) > 0 || (num(x.mins) || 0) > 0 || (num(x.km) || 0) > 0)) return 'invalid';
  }
  if ((kind === 'calm' || kind === 'class') && !finishedTimer(x)) return 'unfinished';
  if (kind === 'meal' && (!mealNumbers(x) || !portionOK(x))) return 'invalid';
  return null;
}
/** What two copies of the same logged set share: its id when it has one, else exercise, time and the work done. */
export const setKey = s => s.setId || s.importId || `${s.ex}|${s.at}|${s.reps ?? ''}|${s.kg ?? ''}|${s.secs ?? ''}|${s.km ?? ''}`;
/**
 * 23 Dec 2026 (Codex regression brief, Phase 5): genuine working sets per exercise, for an open workout.
 * Reproduced: js/app.js counted every non-demo, non-warm-up row, so a two-set workout with one genuine set and one
 * invalid (or deleted, aborted, preview, zero-work, future-dated or duplicated) row read "2 of 2" and was saved as
 * done. A row now counts here exactly when recordWhy('set') lets it count everywhere else, and a set seen twice is one.
 * sets: this workout's rows; ids: its exercises. Returns { [exercise]: count }, 0 for an exercise with none.
 */
export function workingSetCounts(sets, ids, now = Date.now()) {
  const out = Object.fromEntries((ids || []).map(k => [k, 0])), seen = new Set();
  for (const s of sets || []) {
    if (!s || !Object.prototype.hasOwnProperty.call(out, s.ex) || recordWhy('set', s, now) !== null) continue;
    const key = setKey(s); if (seen.has(key)) continue;
    seen.add(key); out[s.ex]++;
  }
  return out;
}
/** The signature two copies of the same meal share (a stable id, else time, name and numbers). */
export const mealSig = e => (typeof e.id === 'string' || typeof e.id === 'number') ? `id:${e.id}` : `${e.at}|${e.name ?? ''}|${e.kcal}|${e.protein}`;
/* ---------- What was eaten, for food patterns and activation (journey brief checks 22, 24, 25; 19 Dec 2026) ----------
 * foodWhy(e) says why a food entry cannot be read as food the person ate, or null. The same reasons as recordWhy (demo,
 * preview, aborted, deleted, invalid, draft, unconfirmed, future) plus a zero or negative portion, which recordWhy('meal')
 * already rejects. Calories are NOT required here: a deliberate log without numbers (calorie-free mode, a name-only
 * entry) still says what was eaten, and no number is invented for it. recordWhy('meal') stays the stricter rule for
 * anything that counts calories or protein. eatenFood(log) is the list every food pattern reads (Gut, appearance
 * patterns): valid entries, each meal once by mealSig, so a synced or repeated copy never counts twice. */
export const portionOK = e => [e.qty, e.servings, e.grams, e.opts?.servings, e.opts?.grams].every(v => v === undefined || v === null || (scalar(v) ?? 0) > 0);
export function foodWhy(e, now = Date.now()) {
  const why = recordWhy('record', e, now);
  return why || (portionOK(e) ? null : 'invalid');
}
/**
 * What one food entry is (QK decision C, 20 Dec 2026), so a genuinely calorie-free entry is never confused with an
 * incomplete, invalid, deleted, duplicated or pending one. seen: a Set of mealSig already counted (pass one Set over a
 * log to find duplicates). Returns one of:
 *   'counted'          eaten, with calories and protein (counts for calories, engagement and food patterns)
 *   'calorie-free'     eaten, with calories explicitly 0 (water, black coffee): a real 0, counts everywhere
 *   'no-calorie-data'  eaten, a valid positive portion (or none recorded) but no calorie figure: counts for engagement
 *                      and food patterns where its data exists; calories, macros and micronutrients stay unknown
 *   'pending'          drafted, unconfirmed or in the future: not eaten yet
 *   'deleted'          removed by the person
 *   'duplicate'        a second copy of a meal already counted
 *   'invalid'          demo, preview, aborted, a zero or negative portion, negative numbers, or unreadable
 */
export function foodEntryKind(e, { now = Date.now(), seen = null } = {}) {
  if (!e || typeof e !== 'object') return 'invalid';
  if (isDeleted(e)) return 'deleted';
  const why = foodWhy(e, now);
  if (why === 'draft' || why === 'unconfirmed' || why === 'future' || why === 'pending') return 'pending';
  if (why) return 'invalid';
  const k = scalar(e.kcal), p = scalar(e.protein);
  if ((k != null && k < 0) || (p != null && p < 0)) return 'invalid';
  if (seen) { const sig = mealSig(e); if (seen.has(sig)) return 'duplicate'; seen.add(sig); }
  if (k == null) return 'no-calorie-data';
  return k === 0 ? 'calorie-free' : 'counted';
}
export function eatenFood(log = [], now = Date.now()) {
  const seen = new Set(), out = [];
  for (const e of Array.isArray(log) ? log : []) {
    if (foodWhy(e, now)) continue;
    const sig = mealSig(e); if (seen.has(sig)) continue;
    seen.add(sig); out.push(e);
  }
  return out;
}
// Hooper-style morning items are 1–7 (1 best). A value outside that, or missing, is not an answer.
const hooper = v => { const n = num(v); return n != null && n >= 1 && n <= 7 ? n : null; };
/** A morning check-in's answers, each validated on its own: { at, sleepH, sleepQ, fatigue, stress, soreness, answered }. */
export function checkAnswers(r, now = Date.now()) {
  if (!r || !ok(r.at, now)) return null;
  const sh = num(r.sleepH);
  const a = { at: r.at, sleepH: sh != null && sh > 0 && sh <= 16 ? sh : null, sleepQ: hooper(r.sleepQ), fatigue: hooper(r.fatigue), stress: hooper(r.stress), soreness: hooper(r.soreness) };
  a.answered = ['sleepH', 'sleepQ', 'fatigue', 'stress', 'soreness'].filter(k => a[k] != null);
  return a;
}

/* ---------- What the person did: one description per session (owner's brief §2, 17 Dec 2026) ----------
 * Home's wins, the monthly story, "meaningful days" and the coach read sessions from here, so a set, a run, a rehab
 * session and a calm break are described the same way everywhere. Kept apart for each session: source event (the
 * set records), activity kind, session id (js/worklog.js workoutStamp, or a linked watch copy via sameWorkoutAs),
 * intended date (frozen when the workout started, so travel never moves it), actual times, source devices, a
 * confirmed modification, revision and deletion (S.opportunities, the outcome records read by js/workout-evidence.js
 * opportunityFacts) and the outcome. Unknown stays unknown: a session with sets and no finish record is 'started',
 * never 'completed'. There is no rep or duration minimum: a one-set prescription done and finished is complete.
 * The plan a past day is judged against is the revision in force that day (js/opportunity.js daysOn), never today's.
 * Competition scoring keeps its own versioned rules (js/leaderboard.js, js/season.js); the fields it already read
 * (training.met, training.rehab, mind.met) are unchanged here. */
export const FACTS_VERSION = 1;
export const OUTCOMES = Object.freeze(['started', 'partial', 'completed', 'completed-adjusted', 'stopped', 'interrupted', 'safety-stop', 'rescheduled', 'self-reported']);
export const isDone = o => o === 'completed' || o === 'completed-adjusted';
const OUTCOME_OF = { completed: 'completed', partial: 'partial', stopped: 'stopped', interrupted: 'interrupted', 'safety-stop': 'safety-stop', rescheduled: 'rescheduled', cancelled: 'stopped' };
const idOK = x => typeof x === 'string' && /^[\w.:~-]{1,128}$/.test(x);
const dateOK = k => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k);
// Settings a lighter day can carry (js/brain-today.js LIGHTER): a confirmed, kept change to today's session.
const LIGHTER = { intensity: ['rest', 'lighter'], volume: ['less'] };
/** Did the person confirm a lighter version of that day's session (and not undo it)? */
export function confirmedChange(S = {}, key) {
  const db = S.dayBrain || {}, dd = db.days?.[key];
  return Object.values(db.offers?.[key] || {}).includes('easier') || Object.entries(dd?.set || {}).some(([k, v]) => !dd.undone?.[k] && (LIGHTER[k] || []).includes(v));
}
/** What kind of activity a logged record is. */
export function kindOf(s = {}) {
  if (s.ex === 'run' || s.kind === 'run' || (num(s.km) || 0) > 0) return 'run';
  if (s.rehab === true) return 'rehab';
  if (s.guided === true) return 'guided';
  if (s.machine || ((num(s.mins) || 0) > 0 && !(num(s.kg) > 0))) return 'cardio';
  return 'strength';
}
/** The plan's training weekdays in force on a date: { days, known }. Revisions from js/opportunity.js (S.opps.revs);
 *  before the first revision, the oldest known plan (marked not known); with no revisions at all, today's plan. */
export function scheduleOn(S = {}, key) {
  const revs = S.opps?.revs || [], r = revs.filter(x => x.from <= key).at(-1);
  if (revs.length) return { days: daysOn(S, key), rev: r?.rev || 0, known: !!r };
  const tg = trainGoal(S); return { days: tg.days, rev: 0, known: false, perWeek: tg.perWeek };
}
/** A medical or chosen hold on that day: S.holdDays, a pause the person chose (S.opps.pause), an ill day, or a
 *  rehab programme paused after a warning sign. Nothing planned counts as missed on a hold day. */
export function holdOn(S = {}, key, tz) {
  if ((S.holdDays || []).includes(key)) return 'hold';
  if (pauseOn(S, key)?.kind === 'pause') return 'pause'; // 26 Dec 2026: earlier breaks count too (js/opportunity.js)
  if (S.dayBrain?.days?.[key]?.ill || illOn(S, key)) return 'ill'; // 31 Dec 2026: from the tap itself, not only once the day plan has been worked out again
  const rp = S.rehab?.active?.paused; if (rp && ok(rp.at, Infinity) && key >= keyOf(rp.at, tz)) return 'medical';
  return null;
}
/** Outcome records (S.opportunities) by session id and opportunity id, through js/workout-evidence.js. */
function outcomeIndex(S, now) {
  const by = new Map();
  for (const x of opportunityFacts(S.opportunities, now)) {
    if (x.workoutId) by.set('w:' + x.workoutId, x);
    by.set('o:' + x.id, x);
  }
  return by;
}
/**
 * Every session from `from` to `to` (YYYY-MM-DD, inclusive), by intended date: { [key]: [session] }. A session:
 * { id, kind, day, start, end, sets, exercises (distinct), setIds, devices, sources, evidence, outcome, rev, deleted, replaces, approved,
 *   adjusted, legacy, km, scheduled }. Duplicates (a silent watch reconnect, a second device, a re-import) count once.
 */
export function sessionIndex(S = {}, from, to, { now = Date.now(), tz } = {}) {
  const groups = new Map(), out = {}, outcomes = outcomeIndex(S, now);
  const today = keyOf(now, tz);
  for (const s of S.sessions || []) {
    // A set marked deleted (kept for sync) is gone from every description. validSet, which the current season's
    // scoring reads, is left as it was so v1 points cannot move (17 Dec 2026).
    if (recordWhy('set', s, now)) continue; // 19 Dec 2026: the shared rule (also drops draft or unconfirmed sets)
    const kind = kindOf(s), wid = idOK(s.sameWorkoutAs) ? s.sameWorkoutAs : idOK(s.workoutId) ? s.workoutId : null;
    // The intended day: frozen at the workout's start in the zone it started in, so a session that crosses midnight
    // or a move from Dubai to Karachi keeps its date. Older sets: the day the set happened.
    const own = dateOK(s.workoutDay) ? s.workoutDay : null;
    const fallback = keyOf(ok(s.workoutStart, now) ? s.workoutStart : s.at, s.workoutZone || tz);
    const gk = wid ? 'w:' + wid : `legacy:${keyOf(s.at, tz)}:${kind}`;
    let g = groups.get(gk);
    if (!g) groups.set(gk, g = { id: wid || gk, wid, kind, day: null, fallback, start: Infinity, end: 0, seen: new Set(), sets: 0, exercises: new Set(), devices: new Set(), opp: null, km: 0, legacy: !wid, guided: false, lifts: 0 });
    if (own && !idOK(s.sameWorkoutAs)) g.day = own; else if (own && !g.day) g.dayCopy = own;
    if (fallback < g.fallback) g.fallback = fallback;
    const sid = setKey(s);
    if (s.rehab === true && !g.seen.has(sid)) { g.rehabSets = (g.rehabSets || 0) + 1; g.rehabAt = Math.min(g.rehabAt ?? Infinity, s.at); }
    if (g.seen.has(sid)) continue; // the same set seen again (duplicate import, the watch copy of a phone set)
    g.seen.add(sid); g.sets++; if (typeof s.ex === 'string' && s.ex) g.exercises.add(s.ex);
    g.start = Math.min(g.start, ok(s.workoutStart, now) ? s.workoutStart : s.at); g.end = Math.max(g.end, s.at);
    g.devices.add(idOK(s.sameWorkoutAs) ? (s.device || 'watch') : (s.device || 'phone'));
    if (idOK(s.opportunityId)) g.opp ||= s.opportunityId;
    if (kind === 'run') g.km += num(s.km) || 0;
    if (s.guided) g.guided = true; else g.lifts++;
    // 22 Dec 2026: a lifting workout that opens with a guided hold is still a strength workout (it took the first set's kind).
    if (wid && kind === 'strength') g.kind = 'strength';
    if (kind !== 'strength' && g.kind === 'strength' && !wid) g.kind = kind;
  }
  const add = (k, x) => { if (k >= from && k <= to) (out[k] ||= []).push(x); };
  for (const g of groups.values()) {
    const day = g.day || g.dayCopy || g.fallback;
    const rec = (g.wid && outcomes.get('w:' + g.wid)) || (g.opp && outcomes.get('o:' + g.opp)) || null;
    if (rec?.status === 'deleted') continue; // a deleted session is gone everywhere
    let outcome = rec && rec.status !== 'conflict' ? OUTCOME_OF[rec.status] || null : null;
    // A guided entry (follow-along video, timed hold, run) is written only when it is finished (js/app.js, js/run-ui.js).
    // 22 Dec 2026: only when the session is nothing but guided entries. A hold inside a lifting workout finishes itself,
    // not the workout (one bench set + one side plank used to read as a completed workout).
    if (!outcome && g.guided && !g.lifts) outcome = 'completed';
    if (!outcome) outcome = 'started'; // sets logged, no finish recorded: never guessed as complete
    if (outcome === 'completed' && (rec?.adjusted || (g.kind === 'strength' && confirmedChange(S, day)))) outcome = 'completed-adjusted';
    add(day, { id: g.id, kind: g.kind, day, start: g.start, end: g.end, sets: g.sets, exercises: g.exercises.size, devices: [...g.devices].sort(), sources: ['sets'],
      evidence: 'recorded', outcome, rev: rec?.rev || 0, replaces: rec?.replaces || null, approved: !!rec?.approved, legacy: g.legacy,
      km: g.km ? Math.round(g.km * 10) / 10 : null, open: outcome === 'started' && day === today, ...(g.rehabAt ? { rehabAt: g.rehabAt, rehabSets: g.rehabSets } : {}) });
  }
  // Classes and routines are saved only when finished (js/app.js finishClass).
  for (const c of S.classes || []) if (recordWhy('class', c, now) === null) add(keyOf(c.at, tz), { id: 'class:' + c.at, kind: 'class', day: keyOf(c.at, tz), start: c.at, end: c.at, sets: 0, devices: ['phone'], sources: ['class'], evidence: 'recorded', outcome: 'completed', rev: 0, replaces: null, approved: false, legacy: false, km: null });
  // "Did you train?" yes: a self-report, never a recorded session.
  for (const c of S.checkins || []) if (validRecord(c, now)) add(keyOf(c.at, tz), { id: 'told:' + c.at, kind: 'self-report', day: keyOf(c.at, tz), start: c.at, end: c.at, sets: 0, devices: ['phone'], sources: ['answer'], evidence: 'self-reported', outcome: 'self-reported', rev: 0, replaces: null, approved: false, legacy: false, km: null });
  // An outcome record with no sets (rescheduled, stopped before a set) still describes the day; its own date is kept.
  for (const x of opportunityFacts(S.opportunities, now)) {
    if (!dateOK(x.day) || x.status === 'deleted' || x.status === 'conflict') continue;
    if (!(x.workoutId && groups.has('w:' + x.workoutId)) && ['rescheduled', 'stopped', 'interrupted', 'safety-stop'].includes(x.status)) add(x.day, { id: 'opp:' + x.id, kind: x.kind || 'strength', day: x.day, start: x.at, end: x.at, sets: 0, devices: [], sources: ['outcome'], evidence: 'self-reported', outcome: OUTCOME_OF[x.status], rev: x.rev, replaces: x.replaces || null, approved: !!x.approved, legacy: false, km: null });
  }
  for (const k of Object.keys(out)) out[k].sort((a, b) => a.start - b.start || String(a.id).localeCompare(String(b.id)));
  return out;
}
/** Intended days of recorded sessions (sets grouped as sessionIndex does, deletions applied), for day lists:
 *  a session that crossed midnight or was logged before a flight stays on the day it started. */
export function sessionDays(S = {}, { now = Date.now(), tz } = {}) {
  const idx = sessionIndex(S, '0000-00-00', '9999-99-99', { now, tz });
  return Object.keys(idx).filter(k => idx[k].some(x => x.sources.includes('sets'))).sort();
}
/** Does this session count toward the strength plan? A strength session, or a replacement that was approved and names
 *  what it replaces. A run on a strength day is a run, not one of the planned strength sessions. */
export const countsForPlan = x => x.kind === 'strength' || (!!x.replaces && x.approved && x.kind !== 'self-report');
// Watch activities that are the same kind of work as a planned strength session (Apple Health / Health Connect).
const WATCH_STRENGTH = new Set(['strength', 'hiit']);
/**
 * How a PLANNED day was fulfilled (21 Dec 2026, QK 4.7 brief Batch 1 item 3). The one rule the calendar, Home's day
 * status (js/opportunity.js range) and the personal model (js/personal-model-app.js) read, built on sessionIndex, so a
 * warm-up alone, a set without a finish, an unrelated run or a duplicate watch import can never make a planned day
 * "completed" (reproduced on 2b12b641: one 20 kg x 5 warm-up set made Monday completed).
 * Returns { status, src, adjusted, sessions, other }:
 *   status: 'completed' | 'partial' | 'safety-stop' | 'self-reported' | 'started' | null
 *     completed      the planned kind finished (or an approved replacement); adjusted: the lighter version
 *     partial        the person ended it and said "partial"
 *     safety-stop    stopped for a warning sign (never a miss, never completed)
 *     self-reported  "Did you train?" yes: the person's word, kept apart from a recorded session
 *     started        working sets (or a stop/interruption) with no finish: unfinished, offer to resume
 *   src: 'app' | 'watch' | 'you' | null; other: kinds done that day that do not fulfil the plan (a run on a strength day).
 * A run fulfils the day only for someone following a running plan (S.run.plan). Two sessions on one day stay two.
 */
export function planDayFacts(S = {}, key, { now = Date.now(), tz } = {}) {
  const xs = (sessionIndex(S, key, key, { now, tz })[key] || []), runPlan = !!S.run?.plan;
  const fits = x => countsForPlan(x) || (runPlan && x.kind === 'run');
  const plan = xs.filter(fits), other = [...new Set(xs.filter(x => !fits(x) && x.kind !== 'self-report' && !x.sources.includes('outcome')).map(x => x.kind))];
  const done = plan.find(x => isDone(x.outcome));
  if (done) return { status: 'completed', src: done.devices.includes('phone') || !done.devices.length ? 'app' : 'watch', adjusted: done.outcome === 'completed-adjusted', sessions: xs, other };
  // A strength workout recorded on the watch alone (no app sets overlapping it) is a finished, device-recorded session.
  const appSpans = xs.filter(x => x.sources.includes('sets')).map(x => [x.start, x.end]);
  const watch = (S.outside || []).filter(w => w && Number.isFinite(+w.start) && Number.isFinite(+w.end) && keyOf(+w.start, tz) === key && occurred(+w.end, now) === 'ok'
    && !appSpans.some(([a, b]) => +w.start <= b + 15 * 60e3 && +w.end >= a - 15 * 60e3));
  if (watch.some(w => WATCH_STRENGTH.has(w.activity) || (runPlan && w.activity === 'running'))) return { status: 'completed', src: 'watch', adjusted: false, sessions: xs, other };
  for (const w of watch) other.includes(w.activity) || other.push(w.activity);
  const has = o => plan.some(x => x.outcome === o) || xs.some(x => x.sources.includes('outcome') && x.outcome === o);
  if (has('partial')) return { status: 'partial', src: 'app', adjusted: false, sessions: xs, other };
  if (has('safety-stop')) return { status: 'safety-stop', src: null, adjusted: false, sessions: xs, other };
  if (xs.some(x => x.outcome === 'self-reported')) return { status: 'self-reported', src: 'you', adjusted: false, sessions: xs, other };
  if (plan.some(x => ['started', 'stopped', 'interrupted'].includes(x.outcome))) return { status: 'started', src: 'app', adjusted: false, sessions: xs, other };
  return { status: null, src: null, adjusted: false, sessions: xs, other };
}
/* ---------- Finished rehab sessions, one by one (27 Dec 2026, safety brief phases 2 and 3) ----------
 * Before this, "was rehab done that day?" (rehabOn) answered for every rehab record of the day (rehabSessionTimes), so a
 * pain note at 10:00 was credited as a session because of a real one at 14:00, and a rehab set kept its credit after its
 * workout was deleted or stopped for safety. Each session now stands on its own record and its own time. */
/** A session check-in: pain DURING the exercises was answered. A symptom note, a blank answer or a deleted, draft or demo
 *  record is not one. */
export const sessionCheckin = (k, now = Date.now()) => saysSession(k) && ok(k.at, now);
const plansOf = S => {
  const seen = new Set();
  return [S.rehab?.active, ...(S.rehab?.history || [])].filter(p => p && !isVoid(p)).filter(p => { const id = `${p.startedAt}:${p.cond}`; if (p.startedAt != null && seen.has(id)) return false; seen.add(id); return true; });
};
// A workout the person said they did not finish is work done (the 'workout' action), not a finished rehab session. Sets
// with no finish recorded keep counting, as before.
// A check-in this soon after a rehab workout is about that workout, even when midnight falls between them (on the phone's
// clock or the competition's). [J] 6 hours: past a late evening, short of the next morning's session.
const CHECKIN_AFTER_MS = 6 * 3600e3;
const NOT_FINISHED = new Set(['safety-stop', 'partial', 'stopped', 'interrupted']);
/* 29 Dec 2026 (QK: fix all the problems): a session the person stopped (plan.stops, written at the tap; older records: the
 * pause itself) was counted as finished once they checked in, as the app asks them to. One rule for every reader now. */
const stopTimes = (p, now) => [...(p?.stops || []).map(x => x?.at), p?.paused?.where === 'Session stopped' ? p.paused.at : null].filter(t => ok(t, now));
const soonAfter = (a, b) => a >= b && a - b <= CHECKIN_AFTER_MS;
// A stop ends the workout whose last set was at most this long before it. [J] 1 hour: longer than any rest in a rehab
// session. A stop later than that is about something else, and the finished workout keeps its tick.
const STOP_AFTER_SET_MS = 3600e3;
const followsStop = (p, k, now) => k.afterStop === true || stopTimes(p, now).some(x => soonAfter(k.at, x));
/** When the sessions this check-in tells about were finished: none after a stop. doneAt: an earlier finished session of the
 *  same day, kept when a later check-in updates the day's one record. */
const finishedTimes = (p, k, now) => [k.doneAt, followsStop(p, k, now) ? null : k.at].filter(t => ok(t, now));
/** The time fields of a check-in saved now (js/app.js openCheckin). today: the day's record being updated, if any. A session
 *  finished before a stop keeps its time, and a check-in made after a stop stays that, however late it is changed. */
export function checkinTimes(plan, today, now = Date.now()) {
  const was = today && sessionCheckin(today, now), after = (was && followsStop(plan, today, now)) || stopTimes(plan, now).some(x => soonAfter(now, x));
  const kept = was && !followsStop(plan, today, now) && stopTimes(plan, now).some(x => x > today.at) ? { doneAt: today.doneAt ?? today.at } : {};
  return { at: now, ...kept, ...(after ? { afterStop: true } : {}) };
}
/** The rehab workouts one programme's stops ended: the one going on at the tap, unless it was checked in before it. */
const stoppedWorks = (p, works, now) => { const checks = (p.checkins || []).filter(k => sessionCheckin(k, now)).flatMap(k => [k.at, k.doneAt]).filter(t => ok(t, now));
  return stopTimes(p, now).map(t => { const w = works.filter(x => x.rehabAt <= t && (p.startedAt == null || x.rehabAt >= p.startedAt)).at(-1); return w && t - w.end <= STOP_AFTER_SET_MS && !checks.some(c => c >= w.end && c < t) ? w.id : null; }).filter(Boolean); };
/**
 * Every finished rehab session, oldest first: [{ at, end, day, source: 'sets' | 'checkin', id }]. at: when it was really
 * done. A workout with rehab sets is one session on its intended day; the check-in that follows it on that day (or within 6 hours) describes
 * the same session and adds nothing (nor can it turn a workout stopped for safety into a finished one). Other check-ins
 * are one session each. index: a sessionIndex already made over the days asked for.
 */
export function rehabEvents(S = {}, { now = Date.now(), tz, index } = {}) {
  if (!S.rehab && !(S.sessions || []).some(s => s?.rehab === true)) return [];
  const out = [], works = [];
  for (const xs of Object.values(index || sessionIndex(S, '0000-00-00', '9999-99-99', { now, tz }))) for (const x of xs) if (x.rehabAt) works.push(x);
  works.sort((a, b) => a.rehabAt - b.rehabAt);
  const fin = works.filter(x => !NOT_FINISHED.has(x.outcome)), stopped = new Set(plansOf(S).flatMap(p => stoppedWorks(p, fin, now)));
  for (const x of fin) if (!stopped.has(x.id)) out.push({ at: x.rehabAt, end: x.end, day: x.day, source: 'sets', id: x.id });
  const told = new Set(), outcomes = outcomeIndex(S, now);
  for (const p of plansOf(S)) {
    const seen = new Set();
    for (const k of [...(p.checkins || [])].filter(k => sessionCheckin(k, now)).sort((a, b) => a.at - b.at)) {
      if (seen.has(k.at)) continue; seen.add(k.at); // the same check-in synced twice
      const wid = k.workoutId || k.sessionId || null, day = keyOf(k.at, tz), add = t => out.push({ at: t, end: t, day: keyOf(t, tz), source: 'checkin', id: `ck:${p.startedAt}:${t}`, ck: k.at });
      if (wid && outcomes.get('w:' + wid)?.status === 'deleted') continue;
      if (ok(k.doneAt, now) && !fin.some(x => !stopped.has(x.id) && x.rehabAt <= k.doneAt && (x.day === keyOf(k.doneAt, tz) || soonAfter(k.doneAt, x.end)))) add(k.doneAt); // an earlier session, unless its sets tell of it already
      const same = wid ? works.find(x => x.id === wid) : works.filter(x => !told.has(x.id) && x.start <= k.at && (x.day === day || keyOf(x.end, tz) === day || k.at - x.end <= CHECKIN_AFTER_MS)).at(-1);
      if (same && !(NOT_FINISHED.has(same.outcome) && same.outcome !== 'safety-stop')) { told.add(same.id); continue; }
      if (same) told.add(same.id); // ended early, then checked in: the check-in says it was done
      if (!followsStop(p, k, now)) add(k.at); // stopped, then checked in: not finished
    }
  }
  return out.sort((a, b) => a.at - b.at);
}
/** What the rehab record at exactly this time is: 'session', 'not-a-session' (a note, or deleted), or null (none there). */
export function rehabRecordAt(S = {}, at, { now = Date.now() } = {}) {
  const ks = plansOf(S).flatMap(p => p.checkins || []).filter(k => k?.at === at);
  if (ks.length) return ks.some(k => sessionCheckin(k, now)) ? 'session' : 'not-a-session';
  const ss = (S.sessions || []).filter(s => s?.rehab === true && s.at === at);
  if (!ss.length) return null;
  const evs = rehabEvents(S, { now });
  return evs.some(e => e.source === 'sets' && at >= e.at && at <= e.end) ? 'session' : 'not-a-session';
}
/**
 * Rehab on a day, from the active programme and finished ones: 'completed' (a finished session: rehabEvents), 'safety-stop'
 * (the programme was paused that day, or a rehab workout was stopped, for a warning sign), 'symptom-check' (a pain or
 * morning note alone: it never says exercises were done), 'stopped' (the person ended a session; not a warning sign, so it
 * holds nothing else back), or null. events: rehabEvents already made (a caller reading
 * many days makes them once).
 */
export function rehabOn(S = {}, key, { now = Date.now(), tz, events } = {}) {
  if ((events || rehabEvents(S, { now, tz })).some(e => e.day === key)) return 'completed';
  const plans = plansOf(S);
  if (plans.some(p => p.paused && ok(p.paused.at, now) && keyOf(p.paused.at, tz) === key && p.paused.where === 'Session stopped')) return 'safety-stop';
  if ((S.sessions || []).some(s => s?.rehab === true) && (sessionIndex(S, key, key, { now, tz })[key] || []).some(x => x.rehabAt && x.outcome === 'safety-stop')) return 'safety-stop';
  if (plans.some(p => stopTimes(p, now).some(t => keyOf(t, tz) === key))) return 'stopped';
  return plans.some(p => (p.checkins || []).some(k => !isVoid(k) && ok(k.at, now) && keyOf(k.at, tz) === key)) ? 'symptom-check' : null;
}
/** Nothing more to offer in rehab that day: a finished session, or a stopped one that was checked in. Not a credit. */
export function rehabClosed(S = {}, key, { now = Date.now(), tz } = {}) {
  const s = rehabOn(S, key, { now, tz });
  return s === 'completed' || plansOf(S).some(p => (p.checkins || []).some(k => sessionCheckin(k, now) && keyOf(k.at, tz) === key && (['stopped', 'safety-stop'].includes(s) || followsStop(p, k, now))));
}
/**
 * 28 Dec 2026 (audit, part 3): the days one programme had a finished session, once each, oldest first. The ticks, "x of y
 * this week" and the planned-and-done card all read this, so they always agree. Sessions come from rehabEvents, so a
 * future, deleted or symptom-only record is never one, and a workout across midnight keeps the day it started.
 * A session the person stopped is not a finished one, even when they then check in (rehabEvents).
 */
export function rehabDoneDays(S = {}, plan, { now = Date.now(), tz } = {}) {
  if (!plan) return [];
  const own = rehabEvents({ ...S, rehab: { active: plan } }, { now, tz }).filter(e => e.source === 'checkin' || ((plan.startedAt == null || e.at >= plan.startedAt) && (plan.endedAt == null || e.at <= plan.endedAt)));
  return [...new Set(own.map(e => e.day))].sort();
}
/** Those days in the week (Monday to Sunday) that holds now. */
export function rehabWeekDays(S, plan, { now = Date.now(), tz } = {}) {
  if (!plan) return [];
  const today = keyOf(now, tz), mon = mondayOf(today), from = Date.parse(`${mon}T00:00:00Z`) - 3 * 864e5; // room for any time zone, and a workout or stop just before midnight
  // Read only this week: the page asks several times a draw, and years of sets took a third of a second each time.
  const recent = xs => (xs || []).filter(x => !(x?.at < from) || !(x.workoutStart < from) && x.workoutStart != null);
  return rehabDoneDays({ ...S, sessions: recent(S.sessions) }, { ...plan, checkins: recent(plan.checkins) }, { now, tz }).filter(d => d >= mon && d <= today);
}
/** Days this week that count as used for the "week is done, rest" rule: finished, checked in, or stopped. A stopped day is in
 *  it, so it never leads to an extra session. */
export function rehabLoadDays(S, plan, { now = Date.now(), tz } = {}) {
  if (!plan) return [];
  const today = keyOf(now, tz), mon = mondayOf(today), at = [...(plan.checkins || []).filter(k => sessionCheckin(k, now)), ...(plan.stops || []), ...(plan.paused?.where === 'Session stopped' ? [plan.paused] : [])].map(x => x?.at).filter(t => ok(t, now));
  return [...new Set([...rehabWeekDays(S, plan, { now, tz }), ...at.map(t => keyOf(t, tz))])].filter(d => d >= mon && d <= today).sort();
}
/** When each finished rehab session was done. */
export const rehabSessionTimes = (S = {}, now = Date.now(), tz) => rehabEvents(S, { now, tz }).map(e => e.at);
/** A calm break with evidence it finished (saved at the end, not ended early). App opens never count. */
export const calmFinished = (c, now = Date.now()) => recordWhy('calm', c, now) === null;

/* ---------- One day ---------- */
/**
 * Everything that counts on one calendar day. key: 'YYYY-MM-DD' (device time zone unless opts.tz).
 * Returns per-domain facts; never invents a value. Each domain: { eligible, met, units, source, why }.
 * index: a sessionIndex already made for a range that holds this day, with the same now and tz (a caller reading many
 * days makes it once; 26 Dec 2026). Left out, it is made here for the one day. The facts are the same either way.
 */
export function dayEvidence(S = {}, key, { now = Date.now(), tz, index } = {}) {
  const inDay = t => ok(t, now) && keyOf(typeof t === 'string' ? Date.parse(t) : t, tz) === key;
  const tg = trainGoal(S), sched = scheduleOn(S, key), hold = holdOn(S, key, tz);
  // Planned against the plan in force THAT day (17 Dec 2026: was today's plan, so a mid-month change rewrote the past).
  const planned = sched.days ? sched.days.includes(weekday(key)) : null;
  // Sessions by their intended date (owner's brief §2): kind, outcome, devices, duplicates once.
  const sessions = (index || sessionIndex(S, key, key, { now, tz }))[key] || [];
  // Training: distinct valid camera/manual sets, classes and runs today, and a "Did you train?" yes (self-report).
  // 18 Dec 2026 (V300 audit, Phase 2 A): a deleted set, or a set whose workout was deleted through its outcome record,
  // never makes a training day (sessionIndex drops them).
  // 19 Dec 2026 (QK final brief §3): sets are counted by their session's INTENDED day (sessionIndex), duplicates once,
  // so a workout that crossed midnight or was logged before a flight is one coaching training day, not two, and a watch
  // copy of a phone set is one set. The competition keeps its own (v1) day rule: docs/launch/evidence-rules.md.
  const setCount = sessions.filter(x => x.sources.includes('sets')).reduce((a, x) => a + x.sets, 0);
  const classes = (S.classes || []).filter(c => recordWhy('class', c, now) === null && inDay(c.at)), runs = (S.runs || []).filter(r => validRecord(r, now) && inDay(r.at));
  const told = (S.checkins || []).filter(c => validRecord(c, now) && inDay(c.at));
  // Rehab: the active plan's session check-in today (js/app.js openCheckin; one per day, the worst pain kept).
  // 27 Dec 2026 (safety brief, phase 2): a symptom note is not a session here either.
  const rehabDone = (S.rehab?.active?.checkins || []).some(k => sessionCheckin(k, now) && finishedTimes(S.rehab.active, k, now).some(inDay));
  const trained = setCount > 0 || classes.length > 0 || runs.length > 0;
  const training = { eligible: tg.perWeek > 0 || !!rehabDone, planned, met: trained || told.length > 0 || !!rehabDone,
    rehab: !!rehabDone, selfReport: !trained && (told.length > 0 || !!rehabDone), sets: setCount,
    source: trained ? 'logged' : told.length ? 'self' : rehabDone ? 'rehab' : null,
    // Descriptive facts (owner's brief §2). met/rehab above stay as the scoring rules read them.
    sessions, scheduled: planned, scheduleKnown: sched.known, hold, isToday: key === keyOf(now, tz),
    planDone: sessions.filter(x => countsForPlan(x) && isDone(x.outcome)).length,
    rehabSession: rehabOn(S, key, { now, tz }), setCount: sessions.reduce((a, x) => a + x.sets, 0) };

  // Activity: the day's steps against the one step goal. Bad or impossible readings are dropped, not capped.
  const sg = stepGoal(S); let steps = null;
  for (const [k, v] of Object.entries(S.food?.steps || {})) {
    if (normKey(k) !== key) continue; const n = num(v);
    if (n == null || n < 0 || n > MAX_STEPS) continue;
    steps = Math.max(steps ?? 0, n);
  }
  // A step day in the future (an import that wrote tomorrow) is never counted: key must not be after today.
  const future = key > keyOf(now, tz);
  if (future) steps = null;
  const activity = { eligible: sg.eligible, goal: sg.goal, goalSource: sg.source, steps, met: sg.eligible && steps != null && steps >= sg.goal };

  // Nutrition: a plan day is 2+ meals logged and, with a calorie target, calories within ±10% and protein 80%+ of it.
  // A no-calorie plan (profile.noCalories) counts 2+ meals logged as the equivalent action. Eating less never scores.
  const inc = S.food?.incomplete || {}, t = targets(S.profile || {});
  // 19 Dec 2026 (QK final brief §3): each entry through the shared rule. A draft or an unconfirmed (pending) meal is
  // partial progress (nutrition.pending), never a logged meal; deleted, demo, future, zero or negative portions and
  // meals without real numbers are left out; the same meal seen twice counts once. Grouped on the requested day.
  const tot = { kcal: 0, protein: 0 }, logged = new Set(), seen = new Set(), waiting = new Set();
  for (const e of future ? [] : S.food?.log || []) {
    if (!e || typeof e !== 'object' || !inDay(e.at)) continue;
    const why = recordWhy('meal', e, now), sig = mealSig(e);
    if (why === 'draft' || why === 'unconfirmed') { waiting.add(sig); continue; }
    if (why || seen.has(sig)) continue;
    seen.add(sig); const v = mealNumbers(e); logged.add(e.meal || e.at); tot.kcal += v.kcal; tot.protein += v.protein;
  }
  const meals = logged.size;
  const noCal = !!S.profile?.noCalories || S.prefs?.noCalories === true || !t;
  const nutrition = { eligible: true, meals, pending: waiting.size, mode: noCal ? 'meals' : 'targets', incomplete: !!inc[new Date(noonOf(key)).toDateString()] || !!inc[key],
    met: meals >= 2 && (noCal || (tot.protein >= 0.8 * t.protein && (t.trackOnly || Math.abs(tot.kcal - t.kcal) <= 0.1 * t.kcal))) }; // trackOnly: no calorie target to meet (N6, 26 Dec 2026; as js/leaderboard.js)

  // Morning check-in (one per day; the last answer of the day wins). Sleep is the night before, shown on the wake date.
  const checks = (S.readiness || []).map(r => checkAnswers(r, now)).filter(a => a && keyOf(a.at, tz) === key);
  const check = checks.length ? checks.sort((a, b) => a.at - b.at).at(-1) : null;
  const prior = (S.readiness || []).map(r => checkAnswers(r, now)).filter(a => a && a.sleepH != null && keyOf(a.at, tz) < key && keyOf(a.at, tz) >= addDays(key, -14));
  const hrs = prior.map(a => a.sleepH).sort((a, b) => a - b), median = hrs.length >= 3 ? hrs[hrs.length >> 1] : null;
  // [J] "regular" = within 1 hour of your own median of the last 14 nights (needs 3 earlier nights). Never good/bad.
  const sleep = { eligible: true, logged: check?.sleepH != null, hours: check?.sleepH ?? null, usual: median,
    met: check?.sleepH != null && (median == null || Math.abs(check.sleepH - median) <= 1) };

  // Recovery: a morning check-in answered (any one item: the answer's value never earns points) or a recovery
  // activity (S.recovery: mobility, stretching, a rest-day walk logged as recovery). Sleep is NOT counted again here.
  const recActs = (S.recovery || []).filter(x => validRecord(x, now) && inDay(x.at));
  const recAns = check ? check.answered.filter(k => k !== 'sleepH' && k !== 'sleepQ') : [];
  const recovery = { eligible: true, checkIn: recAns.length > 0, actions: recActs.length, met: recAns.length > 0 || recActs.length > 0 };

  // Mind: a calm / breathing / mind practice done today (distinct day; ten sessions in a day are still one day).
  // 19 Dec 2026 (QK final brief §3): met needs a FINISHED practice. A started one (ended early) stays as partial
  // progress (started), so the attempt is kept without awarding completion. (Reproduced: early end gave met true.)
  const calm = (S.calm || []).filter(c => validRecord(c, now) && inDay(c.at)), finished = calm.filter(c => calmFinished(c, now)).length;
  const mind = { eligible: true, sessions: calm.length, started: calm.length, met: finished > 0, finished };

  // Fitness Age: a dated, confirmed assessment taken today (the age itself stays private).
  const fa = (() => { try { return visibleTests(S, now).filter(x => x && inDay(x.at)); } catch { return []; } })();
  const fitness = { eligible: true, tested: fa.length > 0 };

  return { v: EVIDENCE_VERSION, facts: FACTS_VERSION, key, future, hold, training, activity, nutrition, sleep, recovery, mind, fitness };
}

/** Days with any valid action (training, food, steps at goal, check-in, calm, rehab), newest last. For "return". */
export function activeDays(S = {}, { now = Date.now(), tz, from } = {}) {
  const keys = new Set(), add = t => { if (ok(t, now)) { const k = keyOf(t, tz); if (!from || k >= from) keys.add(k); } };
  // Sessions by their intended day (17 Dec 2026: was the set's clock day in today's zone, so travel moved them).
  for (const k of sessionDays(S, { now, tz })) if (!from || k >= from) keys.add(k);
  for (const k of ['classes', 'runs', 'checkins', 'calm']) (S[k] || []).forEach(x => validRecord(x, now) && add(x.at));
  // A completed prescribed rehab session is a meaningful day (and counts toward "back after a break"); a pain or
  // morning note alone is not (17 Dec 2026, owner's brief §2).
  for (const e of rehabEvents(S, { now, tz })) if (!from || e.day >= from) keys.add(e.day);
  (S.readiness || []).forEach(r => { const a = checkAnswers(r, now); if (a?.answered.length) add(a.at); });
  (S.food?.log || []).forEach(e => validRecord(e, now) && add(e.at));
  return [...keys].sort();
}
