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
import { dayTotals, targets } from './nutrition.js';
import { visibleTests } from './fitnessage.js';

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
export function validSet(s, now = Date.now()) {
  return !!s && !s.demo && !s.preview && !s.aborted && !s.invalid && s.type !== 'W' && ok(s.at, now)
    && (s.guided === true || (num(s.reps) || 0) > 0 || (num(s.secs) || 0) > 0 || (num(s.mins) || 0) > 0 || (num(s.km) || 0) > 0);
}
/** Any other logged record (class, run, calm session, "did you train?" answer, recovery action, food entry) that may
 *  count: not demo, preview, aborted, invalid or deleted, and dated at a real time that has happened. Classes were
 *  never checked for demo before 16 Dec 2026: a demo class in the default fixture earned 8 training points
 *  (UX & retention master brief, competition integrity 1; tests/comprules.test.mjs). */
export function validRecord(x, now = Date.now()) {
  return !!x && typeof x === 'object' && !x.demo && !x.preview && !x.aborted && !x.invalid && !x.deleted && !x.deletedAt && x.status !== 'deleted' && ok(x.at, now);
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

/* ---------- One day ---------- */
/**
 * Everything that counts on one calendar day. key: 'YYYY-MM-DD' (device time zone unless opts.tz).
 * Returns per-domain facts; never invents a value. Each domain: { eligible, met, units, source, why }.
 */
export function dayEvidence(S = {}, key, { now = Date.now(), tz } = {}) {
  const inDay = t => ok(t, now) && keyOf(typeof t === 'string' ? Date.parse(t) : t, tz) === key;
  const tg = trainGoal(S), planned = tg.days ? tg.days.includes(weekday(key)) : null;
  // Training: distinct valid camera/manual sets, classes and runs today, and a "Did you train?" yes (self-report).
  const sets = (S.sessions || []).filter(s => validSet(s, now) && inDay(s.at));
  const classes = (S.classes || []).filter(c => validRecord(c, now) && inDay(c.at)), runs = (S.runs || []).filter(r => validRecord(r, now) && inDay(r.at));
  const told = (S.checkins || []).filter(c => validRecord(c, now) && inDay(c.at));
  // Rehab: the active plan's session check-in today (js/app.js openCheckin; one per day, the worst pain kept).
  const rehabDone = (S.rehab?.active?.checkins || []).some(k => k && inDay(k.at));
  const trained = sets.length > 0 || classes.length > 0 || runs.length > 0;
  const training = { eligible: tg.perWeek > 0 || !!rehabDone, planned, met: trained || told.length > 0 || !!rehabDone,
    rehab: !!rehabDone, selfReport: !trained && (told.length > 0 || !!rehabDone), sets: sets.length,
    source: trained ? 'logged' : told.length ? 'self' : rehabDone ? 'rehab' : null };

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
  const tot = future ? { items: [], kcal: 0, protein: 0 } : dayTotals((S.food?.log || []).filter(e => !e?.demo && (e?.at == null || ok(e.at, now))), noonOf(key));
  const meals = new Set(tot.items.map(e => e.meal || e.at)).size;
  const noCal = !!S.profile?.noCalories || S.prefs?.noCalories === true || !t;
  const nutrition = { eligible: true, meals, mode: noCal ? 'meals' : 'targets', incomplete: !!inc[new Date(noonOf(key)).toDateString()] || !!inc[key],
    met: meals >= 2 && (noCal || (tot.protein >= 0.8 * t.protein && Math.abs(tot.kcal - t.kcal) <= 0.1 * t.kcal)) };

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
  const calm = (S.calm || []).filter(c => validRecord(c, now) && inDay(c.at));
  const mind = { eligible: true, sessions: calm.length, met: calm.length > 0 };

  // Fitness Age: a dated, confirmed assessment taken today (the age itself stays private).
  const fa = (() => { try { return visibleTests(S, now).filter(x => x && inDay(x.at)); } catch { return []; } })();
  const fitness = { eligible: true, tested: fa.length > 0 };

  return { v: EVIDENCE_VERSION, key, future, training, activity, nutrition, sleep, recovery, mind, fitness };
}

/** Days with any valid action (training, food, steps at goal, check-in, calm, rehab), newest last. For "return". */
export function activeDays(S = {}, { now = Date.now(), tz, from } = {}) {
  const keys = new Set(), add = t => { if (ok(t, now)) { const k = keyOf(t, tz); if (!from || k >= from) keys.add(k); } };
  (S.sessions || []).filter(s => validSet(s, now)).forEach(s => add(s.at));
  for (const k of ['classes', 'runs', 'checkins', 'calm']) (S[k] || []).forEach(x => validRecord(x, now) && add(x.at));
  (S.readiness || []).forEach(r => { const a = checkAnswers(r, now); if (a?.answered.length) add(a.at); });
  (S.food?.log || []).forEach(e => validRecord(e, now) && add(e.at));
  return [...keys].sort();
}
