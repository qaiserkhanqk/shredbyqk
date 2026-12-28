import { gapText } from './boardstate.js';
import { visibleTests } from './fitnessage.js';
// Weekly health score for the leaderboard (0–100). Fair across ages and fitness levels: Fitness Age is scored
// against your own age, recovery against your own baseline, and most points come from showing up and logging.
// Pure, unit tested. How it's scored: SCIENCE.md "Leaderboard".
const DAY = 864e5;

/** Monday 00:00 (local) of the week containing t, and its YYYY-MM-DD key. */
export function weekStart(t = Date.now()) { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); }
export const weekKey = t => { const d = new Date(weekStart(t)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// 2026-11-28 (product owner: "all the markers"): food and steps added; training 35 → 30, Fitness Age 20 → 10,
// recovery/sleep/mind 15 → 10 each. Still 100.
export const MAX = { train: 30, food: 20, steps: 10, fitness: 10, recovery: 10, sleep: 10, mind: 10 };
// A food day (following the plan): at least 2 meals logged, calories within ±10% of the target and protein at 80%+
// of it (or 2+ meals when no target is set yet).
// A steps day: the day's steps reached the one step goal (js/evidence.js stepGoal; until 15 Dec 2026 the board used
// profile.stepGoal or 7,500 while Home used 8,000).
const FOOD_DAYS = 5, STEP_DAYS = 5;

import { targets } from './nutrition.js';
import { compWeekKey, compWeekStart, legacyMonthOf, DEFAULT_TZ, zoneAt, compDayKey, compWeekKeyFor, compWeekStartFor } from './periods.js';
import { launchFlag } from './launch-flags.js';
import { stepGoal, trainGoal, normKey, keyOf, MAX_STEPS,
  sessionIndex, isDone, countsForPlan, rehabOn, rehabEvents, holdOn, scheduleOn, addDays, weekday } from './evidence.js';
import { compRecords } from './compevidence.js';
import { activityGate, daysLeft } from './activity-gate.js';
import { returnHold } from './motivate.js';
/** Planned training days a week: the plan, else the program, else 4 (current season; js/evidence.js trainGoal). */
const target = S => { const g = trainGoal(S); return Math.max(2, Math.min(6, g.perWeek || 4)); };
/** The target a past week was scored against: frozen the first time that week was scored (S.weekTargets, written by
 *  js/sync.js), so a plan edit can never raise a week that has already happened (brief §5.3, 15 Dec 2026). */
// 26 Dec 2026 (audit J15): read under the very key it is frozen under, the member's community week. It was read with the
// Dubai clock, so in Karachi (whose Monday starts on Sunday evening in Dubai) last week's target was used and then
// frozen again. MID: the middle of the week, so a Monday 00:00 from any clock names the right week.
const MID = 3.5 * DAY;
export const targetFor = (S, ws) => +S.weekTargets?.[compWeekKeyFor(S, ws + MID)] || target(S);

/* ---------- Versioned training rule (owner's brief §2A, 18 Dec 2026) ----------
 * v1 (current season, live): a training day is any day with a valid logged set or a finished class.
 * v2 (proposed for a future competition period, OFF): a training day needs a session that was genuinely finished
 *   as prescribed or as an agreed adjustment (js/evidence.js sessionIndex outcomes), a finished class or guided
 *   session, a finished prescribed rehab session, or an approved, named replacement. A stopped, partial,
 *   interrupted, safety-stopped or unconfirmed session earns 0. A planned day on an approved hold (js/evidence.js
 *   holdOn: chosen pause, ill day, medical hold) or with a safety stop is excused: it leaves the denominator, so it
 *   is neither a point nor a miss. At most one training day per day. Only the training component differs.
 * Not to be confused with js/season.js (a separate, also-off proposal that rebuilds every domain).
 * Effective date: v2From is the Monday (YYYY-MM-DD, community clock Asia/Dubai, the same week key the server stores)
 * of the first competition week scored under v2. null = never. Weeks before it, including every locked or past
 * period, keep v1. Rollback: set v2From back to null. docs/launch/scoring-v2.md. */
const MONDAY_KEY = k => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) && addDays(k, 0) === k && weekday(k) === 1;
export const SCORING = {
  current: 'v1',
  proposed: 'v2',
  v2From: null, // ISO date of the first v2 competition week (a Monday); null = never. QK decides; see the doc above.
  /** The rule a week is scored under. opts.local:false ignores the phone-only test override (uploads use this). */
  ruleFor(S, ws, { local = true } = {}) {
    if (!launchFlag('scoringV2')) return 'v1'; // R2 launch switch (docs/launch/flags.md): off = v1 for every week, whatever v2From says
    const own = local && MONDAY_KEY(S?.flags?.scoringV2From) ? S.flags.scoringV2From : null;
    const from = own || (MONDAY_KEY(SCORING.v2From) ? SCORING.v2From : null);
    if (!from || ws == null || !Number.isFinite(+ws)) return 'v1';
    return compWeekKeyFor(S, +ws + MID) >= from ? 'v2' : 'v1';
  },
};
/** Does a described session earn v2 training credit? (A day needs one; see trainV2.) */
function qualifiesV2(x) {
  if (!isDone(x.outcome)) return false; // stopped, partial, interrupted, safety stop, started, self-reported: no
  if (x.kind === 'self-report') return false;
  if (countsForPlan(x)) return true; // a finished strength session (as prescribed or agreed lighter), or an approved replacement
  // Classes and guided sessions are saved only when finished (js/app.js); rehab sets come from a prescribed programme.
  if (x.kind === 'class' || x.kind === 'guided' || x.kind === 'rehab') return true; // [J] owner's brief §2A table
  // A run or cardio session counts only as an approved, named replacement (countsForPlan above). An isolated run never
  // fulfils a strength plan. Planned runs of a running or hybrid plan have no outcome record yet that says the run WAS
  // the planned session (js/workout-evidence.js keeps 'kind' but not the plan's own kind), so they earn nothing under
  // v2 until that record exists: a launch dependency listed in docs/launch/scoring-v2.md.
  return false;
}
/**
 * v2 training facts for the community week starting at ws: { days, excused, opportunities, logged }.
 * days: qualifying days (one per day at most); excused: planned opportunities on an approved hold or with a safety
 * stop and no qualifying session that day; opportunities = target − excused (never below 0).
 */
function trainV2(S, ws, now, tgt, tz = DEFAULT_TZ, monKey = null, todayKey = null) {
  const mon = monKey || compWeekKey(ws, tz), keys = Array.from({ length: 7 }, (_, i) => addDays(mon, i)), today = todayKey || keyOf(now, tz);
  const idx = sessionIndex(S, mon, keys[6], { now, tz });
  let days = 0, known = 0, unknown = 0;
  const events = rehabEvents(S, { now, tz });
  for (const k of keys) {
    const xs = idx[k] || [], lived = k <= today, rehab = lived ? rehabOn(S, k, { now, tz, events }) : null;
    if (lived && (xs.some(qualifiesV2) || rehab === 'completed')) { days++; continue; }
    const safety = lived && (xs.some(x => x.outcome === 'safety-stop') || rehab === 'safety-stop');
    if (!safety && !holdOn(S, k, tz)) continue;
    const sched = scheduleOn(S, k);
    if (Array.isArray(sched.days)) { if (sched.days.includes(weekday(k))) known++; }
    // No weekdays in the plan (a number a week only): a safety stop is one opportunity; a held day is a
    // pro-rata share of the week's target. [J] owner judgement, same pro-rata idea as js/season.js plannedOn.
    else unknown += safety ? 1 : tgt / 7;
  }
  const excused = Math.min(tgt, known + Math.round(unknown));
  return { days, excused, opportunities: Math.max(0, tgt - excused) };
}

/**
 * Score for the week starting at ws (default this week). Returns { score, parts, tips }.
 * opts.rule: 'v1' | 'v2'; omitted, the week's rule comes from SCORING.ruleFor (v1 for every period today).
 * opts.readiness / opts.hold: today's check-in level and the day plan's hold, when the caller knows them (Home).
 * Also returns rule, trainDays (raw qualifying days under that rule), loggedDays (days with any logged training, for
 * private recognition), excused and opportunities (v2: the denominator, explained by trainNote; v1: 0 and target),
 * suggestions (every tip before the top three are picked), restriction (js/activity-gate.js: why no activity tip is
 * offered today, or null) and excluded (records left out by js/compevidence.js, counted by reason).
 * Current season (v1) rules, with the 15 Dec 2026 corrections (brief §5.1–§5.3; tests/scoring-regressions.test.mjs):
 *   only events that have happened count (no future days, no invalid times or numbers); a blank or out-of-range
 *   check-in answer is missing, never "4"; calm counts once per day; demo, preview, aborted and empty sets never count;
 *   the step goal is the same one Home uses (js/evidence.js stepGoal: adjusted → personal → 8,000).
 * 18 Dec 2026 (V300 audit, Phase 2): every record goes through ONE competition-evidence layer (js/compevidence.js):
 *   deleted workouts, demo meals and unfinished calm sessions no longer count (they did: tests/comp-evidence.test.mjs
 *   A–C), and every component is grouped by the community day (Asia/Dubai), so the phone's own time zone can never
 *   change a score (D). Daily step totals keep the personal calendar date they were stored under (no time of day).
 * - train (30): training days (logged sets or classes) ÷ planned days, capped at 1.
 * - fitness (10): latest Fitness Age vs real age, 10 years younger = 10, 10 years older = 0. Retest monthly to keep it.
 * - recovery, sleep, mind (10 each): the morning check (Hooper 1–7 scale: 1 best) scored for quality, times how many
 *   days that item was answered (5 days = full). Calm days add 2 each to mind.
 * Tips (18 Dec 2026, V300 audit, Phase 1): never more qualifying days than are left in the week (js/activity-gate.js
 * daysLeft), and no training or step challenge while js/activity-gate.js activityGate restricts today.
 */
export function weekScore(S, ws = null, now = Date.now(), opts = {}) {
  // 20 Dec 2026 (QK decision J): the member's community zone (Asia/Dubai or Asia/Karachi, js/periods.js), including
  // a change of zone, which starts at the end of a week. With no community zone set it is Asia/Dubai, as before.
  // A given ws is read as "the week this Monday starts" and moved to that week's start on the community clock (audit J15,
  // 26 Dec 2026): the weekly report passes the phone's own Monday, which could be the community's Sunday.
  ws = ws == null ? compWeekStartFor(S, now) : opts.tz ? compWeekStart(ws + MID, opts.tz) : compWeekStartFor(S, ws + MID);
  const tz = opts.tz || zoneAt(S, ws), rule = opts.rule === 'v1' || opts.rule === 'v2' ? opts.rule : SCORING.ruleFor(S, ws);
  const dayOf = opts.tz ? (t => keyOf(t, tz)) : (t => compDayKey(S, t));
  const wsKey = dayOf(ws), sunKey = addDays(wsKey, 6), today = dayOf(now); // the day ws falls on, as before (a switch instant is the new Monday)
  const we = ws + 7 * DAY;
  const ev = compRecords(S, { from: wsKey, to: sunKey, now, tz, dayOf });
  const loggedDays = ev.trainDays.size;
  const tgt = targetFor(S, ws);
  let trainDays = loggedDays, excused = 0, opps = tgt;
  if (rule === 'v2') ({ days: trainDays, excused, opportunities: opps } = trainV2(S, ws, now, tgt, tz, wsKey, today));
  const parts = { train: opps > 0 ? Math.round(MAX.train * Math.min(1, trainDays / opps)) : 0 };
  const trainNote = opps > 0 ? `${Math.min(trainDays, opps)} of ${opps} planned training day${opps === 1 ? '' : 's'}${excused ? ` (${excused} excused)` : ''}` : 'No training opportunities this week (all excused)';

  const fa = visibleTests(S, Math.min(now,we-1)).at(-1);
  const faFresh = fa && we - fa.at < 45 * DAY;
  parts.fitness = faFresh ? Math.round(Math.max(0, Math.min(MAX.fitness, MAX.fitness * (10 - (fa.fitnessAge - fa.age)) / 20))) : 0; // [J] 10 years younger = full, 10 older = 0; estimate counts for 45 days. Our own scale, no published source.

  // One check-in per day (the last of the day), each answer validated on its own.
  const days = [...ev.checks.values()];
  const item = (key, alt) => { const v = days.map(r => r[key] ?? (alt ? r[alt] : null)).filter(x => x != null); return { n: v.length, q: v.length ? v.reduce((a, x) => a + (7 - x) / 6, 0) / v.length : 0 }; };
  const pts = (max, it) => Math.round(max * Math.min(1, it.n / 5) * it.q);
  parts.recovery = pts(MAX.recovery, item('fatigue', 'soreness'));
  parts.sleep = pts(MAX.sleep, item('sleepQ'));
  const calmDays = ev.calmDays.size;
  parts.mind = Math.min(MAX.mind, pts(MAX.mind, item('stress')) + calmDays * 2);
  const answered = days.filter(d => d.answered.length).length, cover = Math.min(1, answered / 5);

  // Food: days this week eaten to plan (2+ meals, and with a target: calories ±10%, protein 80%+). Days that have started.
  // 20 Dec 2026 (QK decision B): a day the person marked "I didn't log everything" is honest engagement (it still counts
  // as a meaningful day elsewhere), but it is not a full nutrition day and earns no leaderboard food credit. Keys: the
  // mark is stored by the phone's local day, the board by the competition day. 26 Dec 2026 (audit J16): the meals of the
  // marked day itself are left out first (js/compevidence.js markedMeal), whichever competition day they fall on; the
  // competition day with the same date stays out too, as before (the safe side).
  // 26 Dec 2026 (N6): while calories are only tracked (t.trackOnly: pregnancy, breastfeeding, after a birth; the same test
  // js/scores.js uses) the calorie part is left out. Same 20 points within reach; nothing that is sent says why.
  const inc = S.food?.incomplete || {};
  const t = targets(S.profile || {}), foodDays = [];
  for (const [k, x] of ev.food) if (k <= today && !inc[k] && x.meals.size >= 2 && (!t || (x.protein >= 0.8 * t.protein && (t.trackOnly || Math.abs(x.kcal - t.kcal) <= 0.1 * t.kcal)))) foodDays.push(k);
  parts.food = Math.round(MAX.food * Math.min(1, foodDays.length / FOOD_DAYS));
  // Steps: days at or over the one step goal, up to today (a day not yet lived never counts), valid readings only.
  const sg = stepGoal(S), goal = sg.goal, weKey = addDays(wsKey, 7);
  const stepKeys = new Set();
  if (sg.eligible) for (const [k, v] of Object.entries(S.food?.steps || {})) { const key = normKey(k), n = typeof v === 'number' ? v : (/^\d+$/.test(String(v)) ? +v : NaN); if (key && key >= wsKey && key < weKey && key <= today && Number.isFinite(n) && n >= goal && n <= MAX_STEPS) stepKeys.add(key); }
  const stepDays = stepKeys.size;
  parts.steps = Math.round(MAX.steps * Math.min(1, stepDays / STEP_DAYS));
  const score = Object.values(parts).reduce((a, b) => a + b, 0);

  // Suggestions. Each asks for no more qualifying days than are left this week (a day already done today is not left),
  // and is worth only the points those days can still earn. Training and steps also obey the one activity decision.
  // Safety follows the member's own day (19 Dec 2026), even when the points belong to yesterday on the Dubai clock.
  const gate = activityGate(S, { now, readiness: opts.readiness ?? null, hold: opts.hold ?? null });
  const held = !!returnHold(S, now, { gate }); // 28 Dec 2026: nor for someone waiting for a person, only listened to, paused or gone
  const left = done => daysLeft(ws, now, { tz, todayDone: done, S });
  const need = (want, done) => Math.max(0, Math.min(want, left(done)));
  const word = n => `${n} more day${n === 1 ? '' : 's'}`;
  const tips = [];
  // Never urge training through a hold, a pause or a safety stop for points (owner's brief §2A; both rules).
  const trainNeed = need(opps - Math.min(opps, trainDays), ev.trainDays.has(today));
  if (gate.exercise && !held && parts.train < MAX.train && opps > 0 && trainNeed > 0) tips.push({ part: 'train', text: `Train ${word(trainNeed)} this week`, pts: Math.round(MAX.train * Math.min(1, (trainDays + trainNeed) / opps)) - parts.train });
  if (!faFresh) tips.push({ part: 'fitness', text: fa ? 'Retest your Fitness Age (it is over a month old)' : 'Find your Fitness Age', pts: Math.round(MAX.fitness / 2) });
  const foodNeed = need(FOOD_DAYS - Math.min(FOOD_DAYS, foodDays.length), foodDays.includes(today));
  // 26 Dec 2026 (audit J06): no tip towards a target the app withholds. Calories only tracked (pregnancy and after a birth):
  // no food tip. Protein withheld (kidney): the tip names calories only. The points themselves are unchanged here.
  if (!t?.trackOnly && parts.food < MAX.food && foodNeed > 0) tips.push({ part: 'food', text: `Eat to your plan (${t?.proteinHeld ? 'calories' : 'calories and protein'}) on ${word(foodNeed)}`, pts: Math.round(MAX.food * Math.min(1, (foodDays.length + foodNeed) / FOOD_DAYS)) - parts.food });
  const stepNeed = need(STEP_DAYS - Math.min(STEP_DAYS, stepDays), stepKeys.has(today));
  if (gate.steps && !held && sg.eligible && parts.steps < MAX.steps && stepNeed > 0) tips.push({ part: 'steps', text: `Reach ${goal.toLocaleString('en-GB')} steps on ${word(stepNeed)}`, pts: Math.round(MAX.steps * Math.min(1, (stepDays + stepNeed) / STEP_DAYS)) - parts.steps });
  const checkNeed = need(5 - Math.min(5, answered), ev.checks.get(today)?.answered.length > 0);
  if (answered < 5 && checkNeed > 0) tips.push({ part: 'check', text: `Do the 10-second morning check on ${word(checkNeed)}`, pts: Math.round((MAX.recovery + MAX.sleep + MAX.mind) * (Math.min(1, (answered + checkNeed) / 5) - cover) * 0.7) });
  if (!calmDays && left(false) > 0) tips.push({ part: 'mind', text: 'One calm session (2 points a day)', pts: 2 });
  const suggestions = tips.filter(t => t.pts > 0).sort((a, b) => b.pts - a.pts);
  const restriction = gate.restricted && (!gate.exercise || !gate.steps) ? { reason: gate.reason, text: gate.text } : null;
  return { score, parts, tips: suggestions.slice(0, 3), suggestions, restriction, excluded: ev.excluded, trainDays, checkDays: answered, foodDays: foodDays.length, stepDays, target: tgt,
    rule, loggedDays, excused, opportunities: opps, trainNote };
}

/** What shows on the board: their nickname, or first name + last initial. Never the full name or email. */
export function displayName(p = {}) {
  const nick = (p.nickname || '').trim();
  if (nick) return nick.slice(0, 24);
  const [f, l] = (p.name || '').trim().split(/\s+/);
  return f ? `${f}${l && /^\p{L}/u.test(l) ? ' ' + l[0].toUpperCase() + '.' : ''}` : 'Shredder';
}

/** Rank among rows [{ score, me }], ties share a rank (1, 2, 2, 4). */
// 23 Dec 2026 (Codex regression brief, Phase 8): a row that carries its unrounded score (exact, from monthTotals) is
// ordered and ranked by it, so 70.2 is ahead of 70.0 although both show 70. Rows without it (the weekly board) rank
// by their points as before. Two values that differ only by float noise (under 1e-9) share a rank.
export function ranked(rows = []) {
  const v = r => (Number.isFinite(r.exact) ? r.exact : r.score), same = (a, b) => Math.abs(v(a) - v(b)) < 1e-9;
  const s = [...rows].sort((a, b) => (same(a, b) ? 0 : v(b) - v(a)));
  let rank = 0;
  return s.map((r, i) => { if (i === 0 || !same(s[i - 1], r)) rank = i + 1; return { ...r, rank }; });
}

/** The Mondays of a month (weeks that start in it), up to and including the week asOf ('YYYY-MM-DD'). */
// A week (Monday to Sunday) belongs to the month its Thursday falls in, as calendars count weeks: every week is in
// exactly one month, and a month that starts mid-week (1 December 2026 is a Tuesday) has a board from day one.
export function weeksOfMonth(month /* 'YYYY-MM' */, asOf) {
  const [y, m] = month.split('-').map(Number), out = [];
  const d = new Date(y, m - 1, 1, 12); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // the Monday on or before the 1st
  for (; ; d.setDate(d.getDate() + 7)) {
    const thu = new Date(d); thu.setDate(thu.getDate() + 3);
    if (thu.getFullYear() > y || (thu.getFullYear() === y && thu.getMonth() > m - 1)) break;
    const k = weekKey(d.getTime());
    if (thu.getMonth() === m - 1 && (!asOf || k <= asOf)) out.push(k);
  }
  return out;
}
/** The board month a week belongs to ('YYYY-MM' of its Thursday). */
export function monthOfWeek(t = Date.now()) {
  const d = new Date(weekStart(t)); d.setDate(d.getDate() + 3);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
/**
 * Month standings, fair to people who joined mid-month: average points per week over the month's weeks so far,
 * counted from their first week on the board (weeks skipped after that count as 0). Same rule as leaderboard()
 * on the server. rows: [{ client_id, week, score }] (their history, including earlier months); asOf: this week's key.
 */
export function monthTotals(rows = [], month, { asOf } = {}) {
  const weeks = weeksOfMonth(month, asOf), sum = new Map(), first = new Map();
  for (const r of rows) { const w = String(r.week).slice(0, 10); if (!first.has(r.client_id) || w < first.get(r.client_id)) first.set(r.client_id, w); }
  // 23 Dec 2026 (Codex regression brief, Phase 8): one row per member and week. The same week sent twice (a retried
  // sync) counts once, and a corrected score replaces the earlier one: the row with the later updated_at, or, with
  // no timestamps, the later one in the list. They were added together.
  const one = new Map();
  for (const r of rows) {
    const w = String(r.week).slice(0, 10); if (!weeks.includes(w)) continue;
    const k = `${r.client_id}|${w}`, had = one.get(k), t = x => Date.parse(x?.updated_at) || 0;
    if (!had || t(r) >= t(had)) one.set(k, r);
  }
  for (const r of one.values()) sum.set(r.client_id, (sum.get(r.client_id) || 0) + r.score);
  return ranked([...sum].map(([client_id, total]) => {
    const n = Math.max(1, weeks.filter(w => w >= first.get(client_id)).length);
    // exact: the unrounded average. The points shown stay whole (score); awards and ranks read exact, which is the
    // first published tie-break (js/awards.js). Rounding it away made 70.2 and 70.0 a tie.
    return { client_id, score: Math.round(total / n), exact: total / n, total };
  }));
}

/**
 * The coach's board, on the community clock (19 Dec 2026, follow-up Phase 8). range 'week': this competition week's
 * rows, ranked; 'month': the current board month (Thursday rule) so far. Same week and month the members' phones ask
 * the server for (js/board-ui.js compWeekKey), so a coach whose computer is in another zone (Karachi is an hour
 * ahead of Dubai) sees the same ranking as the members, also between midnight and 01:00 on a Monday or month end.
 * scores: [{ client_id, week, score }].
 */
export function boardRows(scores = [], range = 'week', { now = Date.now(), tz = DEFAULT_TZ } = {}) {
  const wk = compWeekKey(now, tz);
  if (range === 'week') return ranked(scores.filter(s => String(s.week).slice(0, 10) === wk).map(s => ({ ...s })));
  return monthTotals(scores, legacyMonthOf(now, tz).id.slice(2), { asOf: wk });
}

/** The line under your score: how far the next place is, or how far ahead you are. rows from the board, ranked. */
// Gap wording moved to js/boardstate.js gapText (15 Dec 2026, brief §3): facts only, no "one training day gets you there".
export function gapLine(rows = [], { unit = 'points' } = {}) { return gapText(rows, { unit }); }
/** Points one training day is worth this week (training is 30 points over the planned days). */
export const pointsPerDay = S => Math.round(MAX.train / target(S));
