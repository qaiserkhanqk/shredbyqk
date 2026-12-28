// "Review my body": Shred's own records → the kit's inputs (observations and completed workouts). Pure: S, the
// exercise library and the clock are passed in. Tested by tests/twin-records.test.mjs.
//
// What is mapped, and from where (each one only after its own checks; anything unknown, withheld or stale is left out,
// never turned into 0):
//   steps   S.food.steps[day]         whole past days only (today is still counting, so it is never a complete day)
//   sleep   js/daily-inputs.js        sleepByWakeDay + pickSleepSource (wake day; recorded and typed never added)
//   mood    js/daily-inputs.js        moodByDay (1–5, later check-in wins)
//   pulse   S.health.data.daily.resting_hr[day]   watch or phone (Apple Health / Health Connect)
//   waist   S.scans[].waistCm         tape measure the person typed
//   a1c     S.longevity.bloods        HbA1c only, js/bloods.js validEntry, stored in % (mmol/mol entries are converted
//                                     by js/bloods.js toSI when typed; the number here is its % value)
//   vo2est  S.fitage (js/fitnessage.js visibleTests)  the non-exercise estimate. Never shown as a lab VO₂ max.
//   load    S.workouts[].minutes      the phone's own workout timer, one row per day (js/done-ui.js)
// Not mapped (no reviewed source in Shred yet): energy, choice accuracy (a task result, not the 0–10 focus rating), knee, protein, vo2lab. Their rows are omitted.
//
// Completed workouts come from S.sessions (one entry per set), grouped by the workout identity js/worklog.js
// workoutStamp gives every set (older sets without one are grouped by their local day). Watch mirroring is already
// resolved before sets reach S.sessions (js/workoutsync.js replay), so a workout from two devices is one workout here.
// Demo sets, warm-up sets, deleted sets and sets with nothing done are not workouts.
import { validEntry, usableLog } from '../bloods.js';
import { visibleTests } from '../fitnessage.js';
import { moodByDay, localDay } from '../daily-inputs.js';
import { dailyRow } from './bridge.js';
import { validDay, shift, groups as GROUPS } from './core.js';
import { opportunityFacts } from '../workout-evidence.js';
import { recordWhy, setKey } from '../evidence.js';

// Library muscle names → the review's groups. 'Full body' maps to nothing (it says nothing about one group).
export const GROUP_OF = Object.freeze({ Quads: 'Quads', Hamstrings: 'Hamstrings', Calves: 'Calves', Glutes: 'Glutes', Back: 'Back', Chest: 'Chest', Shoulders: 'Shoulders', Biceps: 'Arms', Triceps: 'Arms', Forearms: 'Arms', Core: 'Core' });
// Sports where surface and footwear matter enough to ask (js/twin/twin-ui.js context prompt) [J].
export const SURFACE_SPORTS = Object.freeze(['run', 'walk', 'sport']);
export const SURFACES = Object.freeze({ road: 'Road', track: 'Track', treadmill: 'Treadmill', grass: 'Grass', trail: 'Trail', court: 'Court', indoor: 'Indoor floor' });
const KIND_SPORT = { run: 'run', running: 'run', walk: 'walk', walking: 'walk', pilates: 'pilates', yoga: 'yoga', mobility: 'mobility', cardio: 'cardio', hiit: 'cardio', sport: 'sport' };

/** An opaque key for whose data this is: never the account id, a name or an email. 32-bit FNV-1a of the owner id. */
export function subjectOf(S, persona = null) {
  if (persona) return 'p-' + String(persona).replace(/[^a-zA-Z0-9]/g, '').slice(0, 24);
  const id = S?.ownerUid || S?.cloud?.uid;
  if (!id) return 'local';
  let h = 0x811c9dc5; for (const c of String(id)) { h ^= c.charCodeAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return 'u-' + h.toString(36);
}

const num = v => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN);
/** Daily observations for the review. day: today's local key; now: the matching clock. */
export function observationsFrom(S, { subject, day, now }) {
  if (!validDay(day)) return [];
  const out = [], push = (d, key, value, source, protocol) => { if (validDay(d) && d <= day && Number.isFinite(value)) out.push(dailyRow(subject, d, key, value, source, protocol)); };
  // Steps: a finished day only; a blank or non-number is "not read", never 0.
  for (const [d, raw] of Object.entries(S?.food?.steps || {})) { const v = num(raw); if (d < day && v >= 0) push(d, 'steps', Math.round(v), 'device', 'steps-day'); }
  for (const [d, r] of Object.entries(S?.health?.data?.daily?.resting_hr || {})) { const v = num(r?.value); if (v > 0) push(d, 'pulse', Math.round(v), 'device', 'rhr-health'); }
  for (const m of moodByDay(S?.moodLog, { now }).moods) push(m.day, 'mood', m.mood, 'manual', 'mood-1to5');
  for (const sc of S?.scans || []) { const v = num(sc?.waistCm); if (v > 0 && Number.isFinite(+sc.at)) push(localDay(+sc.at), 'waist', Math.round(v * 10) / 10, 'manual', 'tape-waist'); }
  for (const b of usableLog(S?.longevity?.bloods || [])) if (b?.id === 'hba1c' && validEntry(b) && !b.q) push( /* a result printed as a limit (">14.0") is not a number to store: unknown stays unknown (23 Dec 2026) */ localDay(+b.at), 'a1c', Math.round(b.si * 100) / 100, 'lab', 'hba1c-lab');
  for (const t of visibleTests(S, now)) { const v = num(t?.vo2); if (v > 0) push(localDay(+t.at), 'vo2est', v, 'estimate', 'vo2-nonexercise'); }
  // 23 Dec 2026 (master brief §12 G): the finish screen keeps one timer row per WORKOUT since 19 Dec (js/done-ui.js), so a
  // day can hold two rows. Training time for the day is their sum, one row per workout id (a repeated row for the same
  // workout counts once, latest kept). Was: one row pushed per timer row, so 30 + 45 read as a conflict (withheld) and
  // 30 + 30 as one 30. A day that mixes an older day-keyed row with per-workout rows cannot be added safely: left out.
  const perWorkout = new Map(), legacyDay = new Map();
  for (const w of S?.workouts || []) { const v = num(w?.minutes); if (!(v > 0) || !validDay(w?.day)) continue; if (w.workoutId) perWorkout.set(String(w.workoutId), { day: w.day, v: Math.round(v) }); else legacyDay.set(w.day, Math.round(v)); }
  const loadBy = new Map();
  for (const { day: d, v } of perWorkout.values()) loadBy.set(d, (loadBy.get(d) || 0) + v);
  for (const [d, v] of legacyDay) { if (loadBy.has(d)) loadBy.set(d, null); else loadBy.set(d, v); }
  for (const [d, v] of loadBy) if (v != null) push(d, 'load', v, 'device', 'workout-timer');
  return out;
}

/* 23 Dec 2026 (Codex regression brief, Phase 4): ONE evidence contract. Reproduced: a genuine workout 16 days ago plus
 * a preview set today gave two training days and "back after 16 days" here, while js/firstaction.js (js/evidence.js)
 * saw one genuine action. This file had its own test (not demo, not deleted, not a warm-up, some work), which let
 * preview, aborted, invalid, draft, unconfirmed and future-dated sets through. It now asks js/evidence.js recordWhy,
 * the same question Home, daily wins, goal records and the competition ask, so a set counts here exactly when it
 * counts there. `now` is a real clock: the caller's, or the end of the review day when none is given (never Infinity). */
const done = (s, now) => recordWhy('set', s, now) === null;
const dayEnd = day => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d + 1).getTime() - 1; };
// What the workout's own outcome record says (js/workout-evidence.js), in the twin's words. A partial session is real
// work and is named partial; it is never shown as the whole planned session.
const OUTCOME = { completed: 'completed', stopped: 'partial', interrupted: 'partial', partial: 'partial' };
/**
 * Completed workouts: [{ subject, id, day, ok, sport, surface, shoe, minutes, effort, groups, feel }].
 * The base workout never depends on the optional context (S.workoutContext[id]); unknown stays 'unknown' or null.
 */
export function sessionsFrom(S, { subject, day, lib = {}, now }) {
  if (!Number.isFinite(now)) now = validDay(day) ? dayEnd(day) : Date.now();
  const by = new Map(), seen = new Set();
  // 23 Dec 2026 (master brief §12 G): a workout stopped for a warning sign is never a completed workout. Its sets stay
  // in the training log; the review just does not count it (js/evidence.js gives the same answer: 'safety-stop').
  const facts = opportunityFacts(S?.opportunities, now), stops = facts.filter(x => x.status === 'safety-stop');
  const stoppedW = new Set(stops.map(x => x.workoutId).filter(Boolean)), stoppedO = new Set(stops.filter(x => !x.workoutId).map(x => x.id));
  const outcomeW = new Map(facts.filter(x => x.workoutId).map(x => [String(x.workoutId), x.status])), outcomeO = new Map(facts.map(x => [x.id, x.status]));
  for (const s of S?.sessions || []) {
    if (!done(s, now)) continue;
    // A set that arrives twice (a sync replay, a second device) is one set, in the workout it was first filed under.
    const key = setKey(s); if (seen.has(key)) continue; seen.add(key);
    if ((s.workoutId && stoppedW.has(String(s.workoutId))) || (s.opportunityId && stoppedO.has(s.opportunityId))) continue;
    const d = s.workoutDay && validDay(s.workoutDay) ? s.workoutDay : localDay(+s.at);
    if (!validDay(d) || (validDay(day) && d > day)) continue;
    const id = s.workoutId ? String(s.workoutId) : 'd-' + d;
    const w = by.get(id) || { id, day: d, sets: [] }; w.sets.push(s); by.set(id, w);
  }
  const perDay = {}; for (const w of by.values()) perDay[w.day] = (perDay[w.day] || 0) + 1;
  const timer = Object.fromEntries((S?.workouts || []).filter(w => validDay(w?.day) && num(w.minutes) > 0).map(w => [w.day, Math.round(num(w.minutes))]));
  // 23 Dec 2026: a timer row that names its workout belongs to that workout, however many share the day.
  const timerOf = Object.fromEntries((S?.workouts || []).filter(w => w?.workoutId && num(w.minutes) > 0).map(w => [String(w.workoutId), Math.round(num(w.minutes))]));
  const flags = S?.jointFlags || [];
  return [...by.values()].map(w => {
    const ctx = S?.workoutContext?.[w.id] || {};
    const kinds = w.sets.map(s => KIND_SPORT[String(s.kind || '').toLowerCase()]).filter(Boolean);
    const sport = /^[a-z]{1,16}$/.test(ctx.sport || '') ? ctx.sport : kinds[0] || 'gym';
    const groups = [...new Set(w.sets.flatMap(s => (lib[s.ex]?.muscles || []).map(m => GROUP_OF[m]).filter(Boolean)))].filter(g => GROUPS.includes(g));
    const exs = new Set(w.sets.map(s => s.ex));
    const pain = flags.some(f => f?.area && exs.has(f.ex) && localDay(+f.at) === w.day);
    // Minutes: the phone's timer row when it is the only workout that day; cardio minutes typed on the sets; else unknown.
    const typed = w.sets.reduce((n, s) => n + (num(s.mins) > 0 ? num(s.mins) : 0), 0);
    const minutes = timerOf[w.id] ? timerOf[w.id] : perDay[w.day] === 1 && timer[w.day] ? timer[w.day] : typed > 0 ? Math.round(typed) : null;
    const effort = Number.isInteger(ctx.effort) && ctx.effort >= 1 && ctx.effort <= 10 ? ctx.effort : null;
    const feel = pain ? 'pain' : ['clear', 'sore'].includes(ctx.feel) ? ctx.feel : 'unknown';
    const tok = v => (typeof v === 'string' && /^[a-zA-Z0-9._-]{1,64}$/.test(v) ? v : 'unknown');
    const op = w.sets.find(s => s.opportunityId)?.opportunityId, outcome = OUTCOME[outcomeW.get(w.id) ?? outcomeO.get(op)] || 'unknown';
    return { subject, id: w.id.replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 64) || 'w', day: w.day, ok: true, outcome, sport, surface: tok(ctx.surface), shoe: tok(ctx.shoe), minutes, effort, groups, feel };
  }).sort((a, b) => a.day.localeCompare(b.day));
}

/** The sleep protocol key: a stable opaque key per input kind. A watch's own identity is never invented. */
export const sleepMethod = (day, selected) => (selected === 'recorded' ? 'sleep-wearable' : selected === 'reported' ? 'sleep-checkin' : null);

/** The private monthly report for this month, if one was built: js/brain-report.js saveReport keeps its lines (the
 *  output of summaryLines) in S.dayBrain.reports[month]. Not a second report: the same lines, read back. */
export function reportFor(S, day) {
  const mk = validDay(day) ? day.slice(0, 7) : null, r = mk ? S?.dayBrain?.reports?.[mk] : null;
  return Array.isArray(r?.lines) && r.lines.length ? { month: mk, summary: { saved: r.lines.filter(x => typeof x === 'string') } } : null;
}
/** summaryLines for the review: a saved report's lines as they are; otherwise the report's own summaryLines. */
export const savedOrSummary = summaryLines => s => (Array.isArray(s?.saved) ? s.saved : summaryLines(s));

/** Days since the last completed workout, and the gap before the latest one (small wins and restarts). */
export function lapse(sessions, day) {
  const days = [...new Set(sessions.map(s => s.day))].sort();
  if (!days.length) return { since: null, returnedAfter: null };
  const last = days.at(-1), since = Math.round((Date.parse(day) - Date.parse(last)) / 864e5);
  const prev = days.at(-2), gap = prev ? Math.round((Date.parse(last) - Date.parse(prev)) / 864e5) : null;
  return { since, returnedAfter: gap != null && gap >= 14 && last >= shift(day, -6) ? gap : null };
}
