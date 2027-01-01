// Hybrid athlete: running plus the gym, or running plus a sport, in ONE week.
// Pure functions, unit tested (tests/hybrid.test.mjs). Rules and their evidence: docs/hybrid.md. Every rule below
// marked [J] is a coaching judgement for QK to sign off; the evidence behind each is summarised in docs/hybrid.md.
//
// Days are 0 = Monday … 6 = Sunday. A week is 7 day objects: { dow, items: [session], why: [one-liners] }.
// A session: { kind: 'run'|'gym'|'sport'|'rest', type, title, hard, legs: 'heavy'|'light'|null, slot: 'am'|'pm'|null, key, detail }
import { runWeek, runGoal, planPhase } from './run-adapter.js';
import { byId as programById } from './programs.js';
import { dayMinutes } from './warmup.js';

export const DAY_NAMES = Object.freeze(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']);
export const GYM_GOALS = Object.freeze([
  { id: 'strength', name: 'Strength', sub: 'Heavier on the big lifts', program: 'strengthBuilder' },
  { id: 'muscle', name: 'Muscle', sub: 'Size while you run', program: 'hypertrophyLab' },
  { id: 'general', name: 'General fitness', sub: 'Strong, capable, fit', program: 'engineIron' },
]);
export const PRIORITIES = Object.freeze([
  { id: 'run', name: 'Running comes first' },
  { id: 'balanced', name: 'Both the same' },
  { id: 'strength', name: 'Strength or sport comes first' },
]);
/** The rules, in one place so the screen and the docs say the same thing. All [J]. */
export const RULES = Object.freeze({
  SAME_DAY_GAP_H: 6,          // a hard run and heavy legs on one day: at least 6 hours apart [J]. Research support is for 3 hours or more
                              // (Schumann 2022, PMID 34757594: explosive strength held up when sessions were 3 h+ apart); 6 is the stricter, kept.
  MAX_HARD_DAYS: 4,           // days with any hard session, per week [J]
  MAX_HARD_DAYS_SPORT: 3,     // …when there is a match that week [J]
  MAX_PER_DAY: 2,             // sessions in one day [J]
  MIN_REST_DAYS: 1,           // full rest days a week [J]
  MATCH_NO_HEAVY_LEGS_H: 48,  // no heavy legs in the 48 h before a match [J]
  DELOAD_EVERY: 4,            // both sides ease off in the same week [J]
  DELOAD_GYM_CUT: 0.4,        // about 40% fewer gym sets in that week [J]
});

const LOWER = /squat|deadlift|rdl|legpress|lunge|bulgarian|hipthrust|hack|stepup|legcurl|legext|nordic|trapbar|clean|snatch|jump|splitsquat|goodmorning|sled/i;
/** Is a programme day heavy for the legs? Two or more lower-body lifts in it. */
export function dayLegs(day) {
  const n = (day?.items || []).filter(it => LOWER.test(String(it[0]))).length;
  return n >= 2 ? 'heavy' : n === 1 ? 'light' : null;
}
/** Sets in an easier week: deload about 40% fewer, taper about half, never below one [J]. The prescription changes, not only the words. */
export function easierItems(items, { deload = false, taper = false, lighter = false } = {}) {
  return (items || []).map(it => { const a = it.slice(), n = +a[1];
    if (!(n > 0)) return a;
    a[1] = taper ? Math.max(1, Math.ceil(n / 2)) : deload ? Math.max(1, Math.round(n * (1 - RULES.DELOAD_GYM_CUT))) : lighter ? Math.max(1, n - 1) : n;
    return a; });
}
const TRUNK = [['plank', 3, '45s', 45], ['sidePlank', 3, '30s/side', 30]];
/** Which part of the body a programme day trains: 'lower' (2+ lower-body lifts), 'full' (1) or 'upper'. */
const areaOf = legs => (legs === 'heavy' ? 'lower' : legs === 'light' ? 'full' : 'upper');
/** The gym sessions for the week, from the existing programme engine (js/programs.js). Up to 6; repeats cycle the programme's days. */
export function gymSessions(goal, n, { deload = false, taper = false, priority = 'balanced' } = {}) {
  const g = GYM_GOALS.find(x => x.id === goal) || GYM_GOALS[2], p = programById(g.program) || programById('gainsEngine');
  let count = Math.max(1, Math.min(6, n || 2));
  if (taper) count = Math.min(count, 2); // race taper: keep strength, cut the volume [J]
  const days = p.plan.map((d, i) => ({ d, i, legs: dayLegs(d) })).filter(x => !/\b(run|zone|cardio|engine)\b/i.test(x.d.name)); // the running comes from the run side
  // Take whole programme days in order, but at most 2 heavy-leg days a week (1 when running comes first) [J].
  const maxHeavy = priority === 'run' ? 1 : 2, out = []; let heavy = 0;
  for (let k = 0; out.length < count && k < days.length * 2; k++) {
    const x = days[k % days.length]; if (out.some(o => o.i === x.i) && k < days.length) continue;
    if (x.legs === 'heavy' && (heavy >= maxHeavy || k >= days.length)) continue;
    if (x.legs === 'heavy') heavy++; out.push(x);
  }
  while (out.length < count) out.push(days.find(x => x.legs !== 'heavy') || days[0]);
  return out.map(({ d, legs }) => ({ kind: 'gym', type: 'gym', title: `${d.name}${d.focus ? ': ' + d.focus : ''}`, legs: taper && legs === 'heavy' ? 'light' : legs, hard: legs === 'heavy' && !deload && !taper, slot: null, area: areaOf(legs),
    detail: deload ? `Lighter week: about ${Math.round(RULES.DELOAD_GYM_CUT * 100)}% fewer sets, weights you could lift 3 more times.` : taper ? 'Race week coming: same lifts, half the sets, nothing to failure.' : `${d.items.length} exercises from ${p.name}.`,
    programme: p.id, items: easierItems(d.items, { deload, taper }) }));
}
/** Sport sessions: practices on the chosen days and an optional match day. */
export function sportSessions(sport, { practiceDays = [1, 3], matchDay = 5 } = {}) {
  const name = sport?.name || 'Sport';
  return [...practiceDays.map(d => ({ kind: 'sport', type: 'practice', title: `${name} training`, hard: false, legs: 'light', fixed: d, detail: 'Your team or club session.' })),
    ...(matchDay != null ? [{ kind: 'sport', type: 'match', title: `${name} match`, hard: true, legs: 'heavy', fixed: matchDay, key: true, detail: 'Match day.' }] : [])];
}

const near = (a, b) => Math.min(Math.abs(a - b), 7 - Math.abs(a - b)); // days apart, round the week
const isHardDay = d => d.items.some(s => s.hard);
const hasHeavyLegs = d => d.items.some(s => s.legs === 'heavy' && s.kind !== 'run');
const hasKeyRun = d => d.items.some(s => s.kind === 'run' && (s.hard || s.type === 'long'));

/**
 * The v251 layout, kept for saved plans that have no weekly preferences yet and need more than one session on a
 * day: section 4 says migrate older plans without moving anything until the person confirms. New weeks use the
 * calendar solver in hybridWeek below.
 * @param cfg { run: { goal, days }, side: { kind: 'gym'|'sport', goal, days, sport, practiceDays, matchDay }, priority,
 *              week (1-based), longDay (0–6, default Saturday or the day after a Saturday match), vdot, weeklyKm, longest30Km, slower, S }
 * @returns { week, kind, deload, taper, days: [7], warnings: [], dropped: [], hardDays, runKm }
 */
export function legacyWeek(cfg = {}) {
  const priority = cfg.priority || 'balanced', week = Math.max(1, cfg.week || 1), side = cfg.side || { kind: 'gym', goal: 'general', days: 2 };
  const rw = runWeek(cfg.run?.goal || 'general', { days: cfg.run?.days || 3, week, vdot: cfg.vdot, weeklyKm: cfg.weeklyKm, longest30Km: cfg.longest30Km, slower: cfg.slower, S: cfg.S });
  // One deload week for both sides: the running plan's easy week, or every 4th week [J].
  const taper = rw.kind === 'taper', deload = !taper && (rw.kind === 'easy week' || week % RULES.DELOAD_EVERY === 0);
  const days = DAY_NAMES.map((_, dow) => ({ dow, items: [], why: [] })), warnings = [], dropped = [];
  const put = (dow, s, why) => { days[dow].items.push(s); if (why) days[dow].why.push(why); };
  const runs = rw.sessions.map(s => ({ ...s, kind: 'run', legs: null, key: s.hard || s.type === 'long' }));

  // 1. Sport is fixed by the team's calendar.
  let match = null;
  if (side.kind === 'sport') for (const s of sportSessions(side.sport, side)) { put(s.fixed, s); if (s.type === 'match') match = s.fixed; }
  if (match != null) { days[(match + 1) % 7].why.push('Day after the match: easy or rest.'); }

  // 2. Long run: Saturday by default; Sunday when the match is on Saturday; never the day after a match [J].
  const long = runs.find(s => s.type === 'long');
  let longDay = cfg.longDay ?? 5;
  const longBad = d => days[d].items.some(s => s.kind === 'sport') || (match != null && (d === (match + 1) % 7 || d === (match + 6) % 7));
  if (long) { for (const d of [longDay, 6, 5, 0, 2, 3]) if (!longBad(d)) { longDay = d; break; } put(longDay, long, 'Long run: the key run of the week, on a day with time to spare.'); }

  // 3. Hard runs, spread as far as possible from each other, the long run and the match [J].
  const hardRuns = runs.filter(s => s.hard && s.type !== 'long');
  for (const s of hardRuns) {
    const keys = () => days.filter(d => hasKeyRun(d) || d.items.some(x => x.type === 'match')).map(d => d.dow);
    const cand = days.map(d => d.dow).filter(d => !days[d].items.some(x => x.kind === 'run') && !days[d].items.some(x => x.type === 'match') && !(match != null && d === (match + 1) % 7));
    // At least one easier day between hard days (≥48 h between high days) [J]; then the widest gap, then the emptiest day.
    const gap = d => Math.min(7, ...keys().map(k => near(d, k))), score = d => gap(d) * 10 - days[d].items.length * 3;
    const best = cand.filter(d => gap(d) >= 2).sort((a, b) => score(b) - score(a))[0];
    if (best == null) { // no room: becomes an easy run [J]
      dropped.push(s.title); runs.push({ ...s, type: 'easy', hard: false, key: false, title: 'Easy run instead of ' + s.title.toLowerCase(), detail: 'No room this week for another hard day without two in a row. Easy run instead.' }); continue;
    }
    put(best, s, 'Hard run, with no other hard day either side of it.');
  }

  // 4. Gym sessions.
  const gym = side.kind === 'gym' ? gymSessions(side.goal, side.days, { deload, taper, priority }) : [];
  const heavyOk = d => {
    const next = days[(d + 1) % 7];
    if (next.items.some(x => x.type === 'long' || (x.kind === 'run' && x.hard))) return false;          // never the day before a key run [J]
    if (match != null && [1, 2].includes((match - d + 7) % 7)) return false;                            // not in the 48 h before a match [J]
    if (d === match) return false;
    if (days[d].items.some(x => x.type === 'long')) return false;                                                         // not on long-run day [J]
    if (days[d].items.length >= RULES.MAX_PER_DAY) return false;
    return true;
  };
  for (const g of gym.filter(x => x.legs === 'heavy' && x.hard)) {
    // Keep hard days hard: pair heavy legs with a hard run on the same day, ≥6 h apart [J].
    const pair = days.filter(d => d.items.some(x => x.kind === 'run' && x.hard && x.type !== 'long') && heavyOk(d.dow)).map(d => d.dow);
    const solo = days.filter(d => heavyOk(d.dow) && !d.items.length && !days.some(o => isHardDay(o) && near(o.dow, d.dow) === 1)).map(d => d.dow);
    const d = pair[0] ?? solo[0];
    if (d == null) { const soft = { ...g, legs: 'light', hard: false, title: g.title + ' (lighter)', detail: 'Lighter version this week: no room for heavy legs away from your key runs.' }; gym.push(soft); dropped.push(g.title); continue; }
    if (pair.includes(d)) {
      const run = days[d].items.find(x => x.kind === 'run');
      if (priority === 'strength') { g.slot = 'am'; run.slot = 'pm'; days[d].why.push(`Lift first because strength is your priority; run at least ${RULES.SAME_DAY_GAP_H} hours later.`); }
      else { run.slot = 'am'; g.slot = 'pm'; days[d].why.push(`Hard run in the morning, legs in the evening, at least ${RULES.SAME_DAY_GAP_H} hours apart, so tomorrow can be easy.`); }
    } else days[d].why.push('Heavy legs on their own day, away from your key runs.');
    put(d, g, null);
  }
  for (const g of gym.filter(x => !(x.legs === 'heavy' && x.hard))) {
    const ok = d => days[d].items.length < RULES.MAX_PER_DAY && !days[d].items.some(x => x.type === 'match' || x.type === 'long') && !(g.legs === 'heavy' && !heavyOk(d));
    const order = days.map(d => d.dow).filter(ok).sort((a, b) => days[a].items.length - days[b].items.length || (isHardDay(days[a]) ? 1 : 0) - (isHardDay(days[b]) ? 1 : 0));
    if (order[0] == null) { dropped.push(g.title); continue; }
    put(order[0], g, g.legs === 'heavy' ? 'Legs, kept lighter, away from the long run.' : 'Upper body or light legs: fine next to running.');
  }

  // 5. Easy runs: fill the days that are left, keeping one full rest day, ideally the day after the long run [J].
  const restPref = long ? [(longDay + 1) % 7, (longDay + 2) % 7] : [6, 0];
  const restDay = () => restPref.find(d => !days[d].items.length) ?? days.find(d => !d.items.length)?.dow;
  for (const s of runs.filter(x => !x.hard && x.type !== 'long')) {
    const keep = restDay();
    const cand = days.map(d => d.dow).filter(d => d !== keep && days[d].items.length < RULES.MAX_PER_DAY && !days[d].items.some(x => x.kind === 'run') && !days[d].items.some(x => x.type === 'match'))
      .sort((a, b) => days[a].items.length - days[b].items.length || (hasHeavyLegs(days[a]) ? 1 : 0) - (hasHeavyLegs(days[b]) ? 1 : 0));
    if (cand[0] == null) { dropped.push(s.title); continue; }
    const d = cand[0]; if (days[d].items.length) { days[d].items[0].slot ||= 'am'; s.slot = 'pm'; }
    put(d, s, hasHeavyLegs(days[(d + 6) % 7]) ? 'Easy run the day after legs: it helps you move; keep it truly easy.' : 'Easy run: easy enough to talk, so it doesn\'t take from tomorrow.');
  }
  const rd = restDay();
  if (rd != null) { days[rd].why.unshift(long && rd === (longDay + 1) % 7 ? 'Rest after the long run.' : 'Full rest day.'); }
  else warnings.push('No full rest day this week. Take one: drop an easy run.');

  // 6. Weekly cap on hard days [J]: past the cap, the last hard run becomes easy.
  const cap = match != null ? RULES.MAX_HARD_DAYS_SPORT : RULES.MAX_HARD_DAYS;
  let hardDays = days.filter(isHardDay).length;
  for (let d = 6; d >= 0 && hardDays > cap; d--) {
    const s = days[d].items.find(x => x.kind === 'run' && x.hard && x.type !== 'long');
    if (s) { s.hard = false; s.capped = true; s.title += ' (kept easy)'; days[d].why.push(`Kept easy: more than ${cap} hard days a week is a lot to recover from.`); hardDays = days.filter(isHardDay).length; }
  }
  if (deload) warnings.unshift('Lighter week for both running and the gym, so you recover and come back stronger.');
  if (taper) warnings.unshift('Taper: less running and lighter lifting before your race.');
  for (const d of days) d.items.sort((a, b) => (a.slot === 'am' ? 0 : a.slot === 'pm' ? 2 : 1) - (b.slot === 'am' ? 0 : b.slot === 'pm' ? 2 : 1));
  return { week, kind: rw.kind, deload, taper, days, warnings, dropped, hardDays, runKm: Math.round(days.reduce((a, d) => a + d.items.filter(s => s.kind === 'run').reduce((b, s) => b + (s.km || 0), 0), 0) * 10) / 10, runGoal: runGoal(cfg.run?.goal).name };
}

// A HYROX station session is lifting, not a run: it opens in the workout screen with the stations as its exercises
// (27 Dec 2026). Sets and distances follow the plan's own line, "3–4 sets each"; loads come with the division. [J]
const STATION_DOSE = { hyroxSki: '250m', hyroxSledPush: '20m', hyroxSledPull: '20m', hyroxBurpeeBJ: '20m', hyroxRow: '250m', hyroxFarmers: '50m', hyroxLunges: '20m', hyroxWallBalls: '20' };
const stationSession = s => ({ ...s, kind: 'gym', type: 'gym', title: 'Stations', hard: true, legs: 'heavy', slot: null, area: 'lower', km: 0, programme: 'hyrox12', items: (s.stations || []).map(id => [id, 3, STATION_DOSE[id] || '20m', 90]) });

/* ---------- Calendar: the one conversion between hybrid days and the rest of the app ---------- */
// Hybrid weeks are Monday-zero (0 = Monday … 6 = Sunday). JavaScript's Date.getDay() and js/running.js (RUN_DAYS,
// weekday) are Sunday-zero (0 = Sunday). Convert only through these two functions. Dates are canonical local
// calendar dates, 'YYYY-MM-DD', never UTC timestamps, so a session cannot slide a day across time zones.
export const toMon0 = sun0 => ((Math.round(+sun0) % 7) + 13) % 7;
export const toSun0 = mon0 => ((Math.round(+mon0) % 7) + 8) % 7;
const pad2 = n => String(n).padStart(2, '0');
const parseIso = iso => { const [y, m, d] = String(iso).split('-').map(Number); return new Date(y, m - 1, d, 12); };
/** Local calendar date of a Date, timestamp or 'YYYY-MM-DD'. */
export const isoDate = t => { const d = typeof t === 'string' ? parseIso(t) : new Date(t); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
export const addDaysIso = (iso, n) => { const d = parseIso(iso); d.setDate(d.getDate() + n); return isoDate(d); };
/** The Monday (local date) of the week containing t. */
/** Which week of the hybrid plan today is (1-based): ONE answer for Home and the Hybrid screen (23 Dec 2026; Home always said week 1). */
// build 2, 23 Dec 2026: counted in whole local days from the start DATE, so the week turns over at midnight on the start
// weekday (the same rolling week js/running.js runningDay uses), not at the time of day the plan was made.
const daysApart = (a, b) => Math.round((parseIso(b) - parseIso(a)) / 864e5);
export const weekNo = (h, now = Date.now()) => Math.max(1, Math.floor(daysApart(isoDate(h?.startedAt || now), isoDate(now)) / 7) + 1);
/** QK's calendar model (13 Dec 2026): a plan week ROLLS from the start date. The first local date of the plan week `now` is in. */
export const rollStart = (h, now = Date.now()) => addDaysIso(isoDate(h?.startedAt || now), (weekNo(h, now) - 1) * 7);
/** Which weekday (Monday-zero) a week that starts on local date `ws` begins on; 0 without a date. */
export const startDow = ws => (ws ? toMon0(parseIso(ws).getDay()) : 0);
/** The local date of weekday `dow` inside the 7 days that start on `ws` (any weekday). */
export const dateIn = (ws, dow) => addDaysIso(ws, (dow - startDow(ws) + 7) % 7);
/** A week's 7 days in calendar order from its first day (w.start). days[] itself stays indexed by weekday. */
export const weekOrder = w => Array.from({ length: 7 }, (_, i) => w.days[((w?.start ?? 0) + i) % 7]);
/** "Wed 23 Dec" for a dated day; the weekday name alone without a date. */
export const dayLabel = d => { if (!d?.date) return DAY_NAMES[d.dow].slice(0, 3); const x = parseIso(d.date); return `${DAY_NAMES[d.dow].slice(0, 3)} ${x.getDate()} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][x.getMonth()]}`; };
export const mondayOf = t => { const iso = isoDate(t); return addDaysIso(iso, -toMon0(parseIso(iso).getDay())); };
/** The seven local dates of the week starting on Monday `monday`, Monday-zero. */
export const weekDates = monday => Array.from({ length: 7 }, (_, i) => addDaysIso(monday, i));

/* ---------- Weekly preferences (versioned) ---------- */
export const PREFS_VERSION = 1;
const dayList = a => [...new Set((Array.isArray(a) ? a : []).map(Number).filter(d => Number.isInteger(d) && d >= 0 && d <= 6))].sort((x, y) => x - y);
const lockOf = x => { const must = dayList(Array.isArray(x) ? x : x?.must); return { must, prefer: dayList(x?.prefer).filter(d => !must.includes(d)) }; };
/**
 * Normalise the weekly preferences. Every field is optional; days are Monday-zero.
 *   activeDays   number of different dates to train on (choosing 5 means five dates); null = one per session, up to 6
 *   available    days that can hold training (default all); blocked: days that cannot (wins over available)
 *   runDays      { must: [dow], prefer: [dow] } (an array means must); gymDays the same
 *   rest         days locked as rest: never filled
 *   longDay      the long run's day (default Saturday)
 *   minutes      per-day time limit, [7] of minutes or null
 *   doubles      dates where two sessions are allowed (none by default)
 *   fixed        [{ dow, title, hard, legs, minutes, type }] events placed first (club runs, classes, matches)
 *   previous     { [slot]: dow } the last accepted layout, so a re-plan moves as little as possible
 */
export function weekPrefs(p = {}) {
  const blocked = dayList(p.blocked), av = p.available ? dayList(p.available) : [0, 1, 2, 3, 4, 5, 6];
  const available = Array.from({ length: 7 }, (_, d) => av.includes(d) && !blocked.includes(d));
  const n = Math.round(+p.activeDays);
  return {
    v: PREFS_VERSION, activeDays: n >= 1 && n <= 7 ? n : null, available, blocked: [0, 1, 2, 3, 4, 5, 6].filter(d => !available[d]),
    runDays: lockOf(p.runDays), gymDays: lockOf(p.gymDays), rest: dayList(p.rest),
    longDay: Number.isInteger(+p.longDay) && p.longDay !== null && p.longDay !== '' && +p.longDay >= 0 && +p.longDay <= 6 ? +p.longDay : null,
    minutes: Array.from({ length: 7 }, (_, d) => (+p.minutes?.[d] > 0 ? +p.minutes[d] : null)),
    doubles: dayList(p.doubles),
    fixed: (Array.isArray(p.fixed) ? p.fixed : []).filter(e => e && Number.isInteger(+e.dow) && +e.dow >= 0 && +e.dow <= 6)
      .map(e => ({ kind: e.kind || 'event', type: e.type || 'event', title: e.title || 'Fixed session', hard: !!e.hard, legs: e.legs || null, minutes: +e.minutes || null, fixed: +e.dow, detail: e.detail || 'Fixed in your calendar.' })),
    previous: p.previous && typeof p.previous === 'object' ? { ...p.previous } : null,
  };
}

/* ---------- The solver ---------- */
/** Coaching rules the solver enforces, each a configurable decision [J] (see RULES above for the values). */
export const SOLVER_RULES = Object.freeze({
  hardApart: true,          // no hard days back to back (a match is exempt, as before)
  noHeavyBeforeKey: true,   // no heavy legs the day before a long or hard run
  keyRunsApart: true,       // a hard run is never the day next to another key run
  matchHeavyDays: 2,        // no heavy legs in the 2 days (48 h) before a match
  maxHardDays: RULES.MAX_HARD_DAYS, maxHardDaysSport: RULES.MAX_HARD_DAYS_SPORT,
  minRestDays: RULES.MIN_REST_DAYS, maxPerDay: RULES.MAX_PER_DAY,
  boundary: 'repeat',       // the week next to this one: 'repeat' (same pattern) unless prev/next weeks are given
});
const MINS = new WeakMap();
const minutesOf = s => { let m = MINS.get(s); if (m == null) { m = s.minutes || (s.kind === 'gym' ? dayMinutes(s.items || []) : s.kind === 'run' ? Math.round(s.mins || (+s.km || 5) * 6.5 + 10) : 90); MINS.set(s, m); } return m; };
function summary(items) {
  const o = { n: items.length, hard: false, heavy: false, keyRun: false, hardRun: false, long: false, match: false, run: false, gym: false, mins: 0 };
  for (const s of items) {
    o.hard ||= !!s.hard; o.heavy ||= s.legs === 'heavy' && s.kind !== 'run'; o.match ||= s.type === 'match';
    o.run ||= s.kind === 'run'; o.gym ||= s.kind === 'gym'; o.long ||= s.kind === 'run' && s.type === 'long';
    o.hardRun ||= s.kind === 'run' && !!s.hard && s.type !== 'long'; o.keyRun ||= s.kind === 'run' && (!!s.hard || s.type === 'long'); o.mins += minutesOf(s);
  }
  return o;
}
const EMPTY = summary([]);
const SLOT_ORDER = s => (s.fixed != null ? 0 : s.kind === 'run' && s.type === 'long' ? 1 : s.kind === 'run' && s.hard ? 2 : s.kind === 'gym' && s.legs === 'heavy' ? 3 : s.kind === 'gym' ? 4 : 5);
const sig = s => [s.kind, s.type, s.title, !!s.hard, s.legs].join('|');

/**
 * Place sessions on the 7 days of a week (Monday-zero). Deterministic: every feasible assignment is scored and the
 * lowest cost wins; ties go to the earliest days in session order.
 * @param sessions [{ kind, type, hard, legs, minutes?, fixed?: dow, slot?: string }]
 * @param prefs    weekPrefs(...)
 * @param o        { rules, prev: summary of last week's Sunday items, next: next week's Monday items, longDay, match: dow|null }
 * @returns { ok, place: [dow per session], cost, active, blocker: index|null }
 */
export function solveWeek(sessions, prefs, o = {}) {
  const P = prefs?.v ? prefs : weekPrefs(prefs), R = { ...SOLVER_RULES, ...(o.rules || {}) }, N = sessions.length;
  const usable = [0, 1, 2, 3, 4, 5, 6].filter(d => P.available[d] && !P.rest.includes(d));
  const target = P.activeDays ?? Math.min(N, usable.length, 7 - R.minRestDays);
  const longDay = P.longDay ?? o.longDay ?? 5, cap = o.match != null ? R.maxHardDaysSport : R.maxHardDays;
  const order = sessions.map((s, i) => i).sort((a, b) => SLOT_ORDER(sessions[a]) - SLOT_ORDER(sessions[b]) || a - b);
  // When the number of runs (or lifts) equals the days pinned for them, those sessions can only go there.
  const nRun = sessions.filter(s => s.kind === 'run').length, nGym = sessions.filter(s => s.kind === 'gym').length;
  const pinnedOnly = s => (s.kind === 'run' && nRun === P.runDays.must.length ? P.runDays.must : s.kind === 'gym' && nGym === P.gymDays.must.length ? P.gymDays.must : null);
  const B = Array.from({ length: 7 }, () => []), Sm = Array.from({ length: 7 }, () => EMPTY), place = new Array(N).fill(-1);
  const prevS = o.prev ? summary(o.prev) : null, nextS = o.next ? summary(o.next) : null;
  const at = d => (d >= 0 && d <= 6 ? Sm[d] : R.boundary === 'repeat' && !(d < 0 ? prevS : nextS) ? Sm[(d + 7) % 7] : d === -1 ? prevS || EMPTY : d === 7 ? nextS || EMPTY : EMPTY);
  const pairBad = (a, b) => (R.hardApart && a.hard && b.hard && !a.match && !b.match) || (R.noHeavyBeforeKey && a.heavy && b.keyRun)
    || (R.keyRunsApart && ((a.hardRun && b.keyRun) || (a.keyRun && b.hardRun))) || (b.match && a.long) || (a.match && (b.long || b.hardRun));
  const heavyBeforeMatch = d => { const x = at(d); if (!x.heavy || x.match) return false; for (let k = 1; k <= R.matchHeavyDays; k++) if (at(d + k).match) return true; return false; };
  const dayBad = d => {
    const items = B[d], x = Sm[d]; if (!items.length) return false;
    if (!P.available[d] || P.rest.includes(d)) return true;
    if (items.length > (P.doubles.includes(d) ? R.maxPerDay : 1)) return true;
    if (items.filter(s => s.kind === 'run').length > 1 || items.filter(s => s.kind === 'gym').length > 1) return true; // no accidental duplicates
    if (x.match && items.length > 1) return true;
    if (x.long && x.heavy) return true;
    if (P.minutes[d] && x.mins > P.minutes[d]) return true;
    return false;
  };
  const localBad = d => dayBad(d) || pairBad(at(d - 1), at(d)) || pairBad(at(d), at(d + 1)) || [d - 2, d - 1, d].some(heavyBeforeMatch)
    || (R.boundary === 'repeat' && !prevS && d === 6 && pairBad(Sm[6], Sm[0])) || Sm.filter(x => x.hard).length > cap;
  let best = null, nodes = 0, deepest = -1; const MAX = o.maxNodes || 400000;
  const cost = () => {
    let c = 0;
    for (const d of P.runDays.prefer) if (!Sm[d].run) c += 8;
    for (const d of P.gymDays.prefer) if (!Sm[d].gym) c += 8;
    for (let d = 0; d < 7; d++) {
      const x = Sm[d], nx = at(d + 1);
      if (x.long) { c += 3 * near(d, longDay); if (nx.n && d + 1 <= 6) c += 2; }   // long run near its usual day (a pinned day is a lock); rest after it
      if (x.heavy && nx.run) c += 2;                                               // legs, then a day without running
      if (x.gym && nx.gym && d < 6) c += 1;                                        // lifting days spread out
      if (!x.n && !at(d + 1).n && d < 6) c += 1;                                   // rest days spread out
      if (x.n > 1) c += x.hardRun && x.heavy ? 6 : 12;                             // a double only when it buys something
    }
    if (P.previous) sessions.forEach((s, i) => { const k = s.ref || sig(s); if (P.previous[k] != null && P.previous[k] !== place[i]) c += 5; });
    return c;
  };
  const lex = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; };
  const active = () => Sm.filter(x => x.n).length;
  function go(k) {
    if (++nodes > MAX) return;
    if (k > deepest) deepest = k;
    if (k === N) {
      if (active() !== target || 7 - active() < Math.min(R.minRestDays, 7)) return;
      if (P.runDays.must.some(d => !Sm[d].run) || P.gymDays.must.some(d => !Sm[d].gym)) return;
      const c = cost(); if (!best || c < best.cost || (c === best.cost && lex(place, best.place) < 0)) best = { cost: c, place: place.slice() };
      return;
    }
    const i = order[k], s = sessions[i], prevSame = k > 0 && sig(sessions[order[k - 1]]) === sig(s) && sessions[order[k - 1]].fixed == null ? place[order[k - 1]] : -1;
    const left = N - k - 1, act = active();
    const domain = s.fixed != null ? [s.fixed] : s.kind === 'run' && s.type === 'long' && P.longDay != null ? [P.longDay] : pinnedOnly(s) || [0, 1, 2, 3, 4, 5, 6]; // a pinned long-run day is a lock
    for (const d of domain) {
      if (s.fixed == null && d < prevSame) continue;                               // identical sessions: one order only
      if (s.kind === 'run' && P.gymDays.must.includes(d) && !P.runDays.must.includes(d) && !P.doubles.includes(d)) continue;
      if (s.kind === 'gym' && P.runDays.must.includes(d) && !P.gymDays.must.includes(d) && !P.doubles.includes(d)) continue;
      const newDay = !B[d].length; if (newDay && act + 1 > target) continue; if (!newDay && act + left < target) { /* still possible below */ }
      if (act + (newDay ? 1 : 0) + left < target) continue;
      B[d].push(s); Sm[d] = summary(B[d]); place[i] = d;
      if (!localBad(d)) go(k + 1);
      B[d].pop(); Sm[d] = summary(B[d]); place[i] = -1;
    }
  }
  const room = target + P.doubles.filter(d => usable.includes(d)).length * (R.maxPerDay - 1);
  if (target >= 1 && target <= 7 && N >= target && N <= room && nRun >= P.runDays.must.length && nGym >= P.gymDays.must.length) go(0); // counts that cannot fit need no search
  return best ? { ok: true, place: best.place, cost: best.cost, active: target, target } : { ok: false, place: null, target, blocker: deepest < N ? order[Math.max(0, deepest)] : null, truncated: nodes > MAX };
}

/**
 * Why a week cannot be built, and the smallest explicit choices that would fix it. Nothing is changed: each choice
 * carries a prefs patch (or a session change) for the person to accept.
 * @returns { message, choices: [{ id, label, prefs?: patch, session?: { index, change } }] }
 */
export function explainConflict(sessions, prefs, o = {}) {
  const P = prefs?.v ? prefs : weekPrefs(prefs), R = { ...SOLVER_RULES, ...(o.rules || {}) }, N = sessions.length;
  const usable = [0, 1, 2, 3, 4, 5, 6].filter(d => P.available[d] && !P.rest.includes(d)), target = P.activeDays ?? Math.min(N, usable.length, 7 - R.minRestDays);
  const raw = { activeDays: P.activeDays, available: [0, 1, 2, 3, 4, 5, 6].filter(d => P.available[d]), runDays: P.runDays, gymDays: P.gymDays, rest: P.rest, longDay: P.longDay, minutes: P.minutes, doubles: P.doubles, previous: P.previous };
  const tryP = patch => solveWeek(sessions, weekPrefs({ ...raw, ...patch }), o);
  const word = n => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n] || String(n);
  const choices = [], add = c => { if (!choices.some(x => x.id === c.id)) choices.push(c); };
  const doubleOn = (extra = {}) => { let best = null; for (const d of usable) { if (P.doubles.includes(d)) continue; const r = tryP({ doubles: [...P.doubles, d], ...extra }); if (r.ok && (!best || r.cost < best.cost)) best = { d, cost: r.cost, extra }; } return best; };
  if (P.activeDays && P.activeDays > usable.length) {
    const free = [0, 1, 2, 3, 4, 5, 6].filter(d => !usable.includes(d));
    for (const d of free.slice(0, 2)) add({ id: `free-${d}`, label: `Free ${DAY_NAMES[d]}`, prefs: { available: [...raw.available, d].sort(), rest: P.rest.filter(x => x !== d) } });
    add({ id: `days-${usable.length}`, label: `Train on ${usable.length} days`, prefs: { activeDays: usable.length } });
    return { message: `You chose ${word(P.activeDays)} days, but only ${word(usable.length)} are free. ${choices.map(c => c.label).join(', or ')}.`, choices };
  }
  if (N < target) {
    add({ id: `days-${N}`, label: `Train on ${N} days`, prefs: { activeDays: N } }); add({ id: 'add-session', label: 'Add a session', session: { add: true } });
    return { message: `You chose ${word(target)} days but have ${word(N)} sessions. Add a session, or choose ${word(N)} days.`, choices };
  }
  if (N > target + P.doubles.filter(d => usable.includes(d)).length) {
    const spare = usable.length > target && target < 7 - R.minRestDays;
    if (spare) add({ id: `days-${target + 1}`, label: 'Add a day', prefs: { activeDays: target + 1 } });
    else { const free = [0, 1, 2, 3, 4, 5, 6].find(d => !usable.includes(d) && 7 - (target + 1) >= R.minRestDays); if (free != null) add({ id: `free-${free}`, label: 'Add a day', day: free, prefs: { available: [...raw.available, free].sort(), rest: P.rest.filter(x => x !== free), activeDays: target + 1 } }); }
    const dbl = doubleOn(); if (dbl) add({ id: `double-${dbl.d}`, label: `Allow a double on ${DAY_NAMES[dbl.d]}`, prefs: { doubles: [...P.doubles, dbl.d] } });
    add({ id: `sessions-${target}`, label: `Choose ${word(target)} sessions`, session: { total: target } });
    const days = usable.length === 7 ? `${word(target)} training days` : `${word(target)} available days`;
    return { message: `Your ${days} cannot hold ${word(N)} separate sessions. ${choices.map((c, i) => (i === 0 ? c.label : i === choices.length - 1 ? `or ${c.label[0].toLowerCase()}${c.label.slice(1)}` : `${c.label[0].toLowerCase()}${c.label.slice(1)}`)).join(', ')}.`, choices };
  }
  const nRun = sessions.filter(x => x.kind === 'run').length, nGym = sessions.filter(x => x.kind === 'gym').length;
  if (nRun < P.runDays.must.length || nGym < P.gymDays.must.length) {
    const k = nRun < P.runDays.must.length ? 'run' : 'gym', pins = k === 'run' ? P.runDays.must : P.gymDays.must, have = k === 'run' ? nRun : nGym;
    add({ id: `${k}s-${pins.length}`, label: `Do ${word(pins.length)} ${k === 'run' ? 'runs' : 'gym sessions'}`, session: { [k === 'run' ? 'runs' : 'gym']: pins.length } });
    add({ id: `${k}-pins`, label: `Pin ${word(have)} ${k} days`, prefs: { [k === 'run' ? 'runDays' : 'gymDays']: { must: pins.slice(0, have), prefer: pins.slice(have) } } });
    return { message: `You pinned ${word(pins.length)} ${k} days but chose ${word(have)} ${k === 'run' ? 'runs' : 'gym sessions'}. ${choices[0].label}, or ${choices[1].label[0].toLowerCase()}${choices[1].label.slice(1)}.`, choices };
  }
  // The counts fit, so a lock or a recovery rule blocks a session. Try the smallest relaxations, one at a time, and
  // offer the best of each kind: free a locked rest day, an easy run instead of a hard one, a double, lighter legs.
  const r0 = solveWeek(sessions, P, o), blk = r0.blocker != null ? sessions[r0.blocker] : null, best = {};
  const keep = (kind, c, cost) => { if (!best[kind] || cost < best[kind].cost) best[kind] = { ...c, cost }; };
  for (const d of P.rest) { const r = tryP({ rest: P.rest.filter(x => x !== d) }); if (r.ok) keep('rest', { id: `unrest-${d}`, label: `Train on ${DAY_NAMES[d]} instead of resting`, prefs: { rest: P.rest.filter(x => x !== d) } }, r.cost); }
  const RUNWORD = { interval: 'intervals', threshold: 'threshold run', steady: 'steady run', sprint: 'sprints', hyrox: 'race practice', fartlek: 'steady run' };
  sessions.forEach((s, i) => {
    if (s.kind === 'run' && s.hard && s.type !== 'long') { const r = solveWeek(sessions.map((x, j) => (j === i ? { ...x, hard: false, type: 'easy' } : x)), P, o); if (r.ok) keep('easy', { id: `easy-${i}`, label: `Make the ${RUNWORD[s.type] || 'hard run'} an easy run this week`, session: { index: i, change: 'easy' } }, r.cost); }
    if (s.kind === 'gym' && s.legs === 'heavy' && s.hard) { const r = solveWeek(sessions.map((x, j) => (j === i ? { ...x, hard: false, legs: 'light' } : x)), P, o); if (r.ok) keep('lighter', { id: `lighter-${i}`, label: 'Make the leg session lighter this week', session: { index: i, change: 'lighter' } }, r.cost); }
  });
  const dbl = doubleOn() || doubleOn({ activeDays: target - 1 });
  if (dbl) keep('double', { id: `double-${dbl.d}`, label: `Allow two sessions on ${DAY_NAMES[dbl.d]}${dbl.extra.activeDays ? ` and train on ${word(dbl.extra.activeDays)} days` : ''}`, prefs: { doubles: [...P.doubles, dbl.d], ...dbl.extra } }, dbl.cost);
  if (P.runDays.must.length) { const pr = { runDays: { must: [], prefer: [...P.runDays.must, ...P.runDays.prefer] } }, r = tryP(pr); if (r.ok) keep('move', { id: 'runs-prefer', label: 'Let your run days move', prefs: pr }, r.cost); }
  for (const k of ['rest', 'easy', 'double', 'lighter', 'move']) if (best[k]) { const { cost, ...c } = best[k]; add(c); }
  const pick = choices.slice(0, 3), lc = t => t[0].toLowerCase() + t.slice(1);
  const what = blk ? `${blk.title} has no day that keeps the recovery rules with these choices` : 'These choices break a recovery rule';
  return { message: `${what}${P.rest.length ? ` (rest locked on ${P.rest.map(d => DAY_NAMES[d]).join(' and ')})` : ''}. ${pick.length ? pick.map((c, i) => (i === 0 ? c.label : i === pick.length - 1 ? `or ${lc(c.label)}` : lc(c.label))).join(', ') + '.' : 'Change a locked day or the number of sessions.'}`, choices: pick };
}

/**
 * The weeks of the plan as js/run-view.js planBars reads them, from hybridWeek itself so the picture cannot differ from
 * the week (31 Dec 2026). General running has no last week: the block of 8 that `now` is in. Null: nothing true to draw.
 */
export function planPicture(cfg, now = 1) {
  const run = cfg?.run || {}, total = run.planWeeks ? run.planWeeks + (run.baseWeeks || 0) - (run.skipWeeks || 0) : null;
  if (!total && run.goal !== 'general') return null;
  if (total && now > total) return null;
  const from = total ? 1 : Math.floor((now - 1) / 8) * 8 + 1, n = total || 8;
  const weeks = Array.from({ length: n }, (_, i) => hybridWeek({ ...cfg, week: from + i, lastValid: null }));
  return weeks.every(w => w.ok) ? weeks.map(w => ({ week: w.week, kind: w.deload || w.taper ? 'easy week' : w.kind, days: w.days })) : null;
}

/** djb2 of a string, base 36: a short revision tag for a materialised week. */
const hash = str => { let h = 5381; for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };

/**
 * Build the combined week: candidates from the running and lifting engines, placed by the calendar solver.
 * @param cfg { run: { goal, days, level, intensity }, side: { kind: 'gym'|'sport', goal, days, sport, practiceDays, matchDay }, priority,
 *              week (1-based), prefs (weekPrefs input, versioned), weekStart ('YYYY-MM-DD', the first day of the 7 shown: any weekday, see rollStart; dated session ids),
 *              prevWeek / nextWeek (neighbouring weeks, for the Sunday → Monday boundary), lastValid (the last accepted week),
 *              longDay, vdot, weeklyKm, longest30Km, slower, S }
 * @returns { ok, week, kind, deload, taper, days: [7 { dow, date, items, why }], warnings, dropped: [], hardDays, runKm, revision, prefs, conflict?, migration? }
 */
export function hybridWeek(cfg = {}) {
  const explicit = !!cfg.prefs, P = weekPrefs(cfg.prefs || {}), priority = cfg.priority || 'balanced', week = Math.max(1, cfg.week || 1);
  const side = cfg.side || { kind: 'gym', goal: 'general', days: 2 };
  const ph = cfg.run?.v2 ? planPhase(cfg.run, week) : { goal: cfg.run?.goal || 'general', week, phase: null };
  const rw = runWeek(ph.goal, { days: cfg.run?.days || 3, week: ph.week, v2: !!cfg.run?.v2, skipWeeks: ph.phase === 'plan' ? cfg.run.skipWeeks || 0 : 0, division: cfg.run?.division, level: cfg.run?.level, planLevel: cfg.run?.planLevel, intensity: cfg.run?.intensity, vdot: cfg.vdot, weeklyKm: cfg.weeklyKm, longest30Km: cfg.longest30Km, slower: cfg.slower, S: cfg.S });
  const taper = rw.kind === 'taper', deload = !taper && (rw.kind === 'easy week' || week % RULES.DELOAD_EVERY === 0);
  const runs = rw.sessions.filter(s => s.type !== 'stations').map(s => ({ ...s, kind: 'run', legs: null, key: s.hard || s.type === 'long' }));
  const stations = rw.sessions.filter(s => s.type === 'stations').map(stationSession);
  let match = null; const fixed = P.fixed.map(e => ({ ...e }));
  if (side.kind === 'sport') for (const s of sportSessions(side.sport, side)) { fixed.push({ ...s }); if (s.type === 'match') match = s.fixed; }
  const gym = side.kind === 'gym' && side.days !== 0 ? gymSessions(side.goal, side.days, { deload, taper, priority }) : [];
  const sessions = [...fixed, ...runs, ...stations, ...gym];
  if (cfg.run?.v2 && P.activeDays > sessions.length) P.activeDays = sessions.length; // race week lifts less: fewer days, not a "cannot fit" (27 Dec 2026)
  sessions.forEach((s, i) => { s.ref = `${s.kind}:${s.type}:${sessions.slice(0, i).filter(x => x.kind === s.kind && x.type === s.type).length}`; });
  const longDay = P.longDay ?? cfg.longDay ?? (match === 5 ? 6 : 5);
  const so = { longDay, match, prev: cfg.prevWeek?.days?.[6]?.items, next: cfg.nextWeek?.days?.[0]?.items, rules: cfg.rules };
  const sol = solveWeek(sessions, P, so);
  const base = { week, start: startDow(cfg.weekStart), kind: rw.kind, deload, taper, runGoal: runGoal(cfg.run?.goal).name, phase: ph.phase, prefs: P, runFit: rw.fit };
  if (!sol.ok) {
    // A saved plan from before weekly preferences: keep its layout until the person confirms a new one.
    if (!explicit) { const w = legacyWeek(cfg); if (cfg.weekStart) for (const d of w.days) d.date = dateIn(cfg.weekStart, d.dow); return { ...w, start: base.start, ok: true, legacy: true, prefs: P, runFit: rw.fit, migration: { pending: true, message: 'Your week has more sessions than separate days, so some days hold two. Choose which days can hold two, or train fewer sessions.' } }; }
    const conflict = explainConflict(sessions, P, so);
    if (cfg.lastValid?.days) return { ...cfg.lastValid, ok: false, conflict, stale: true };
    return { ...base, ok: false, conflict, days: DAY_NAMES.map((_, dow) => ({ dow, date: cfg.weekStart ? dateIn(cfg.weekStart, dow) : null, items: [], why: [] })), warnings: [], dropped: [], hardDays: 0, runKm: 0 };
  }
  const days = DAY_NAMES.map((_, dow) => ({ dow, date: cfg.weekStart ? dateIn(cfg.weekStart, dow) : null, items: [], why: [] })), warnings = [];
  sessions.forEach((s, i) => days[sol.place[i]].items.push(s));
  // A second upper-body day in the week carries the trunk work (QK's example: "Friday upper body and trunk").
  const uppers = days.flatMap(d => d.items.filter(s => s.kind === 'gym' && s.area === 'upper'));
  if (uppers.length >= 2 && !uppers.some(s => s.trunk)) { const u = uppers[uppers.length - 1], have = new Set(u.items.map(it => it[0])); u.items = [...u.items, ...easierItems(TRUNK.filter(t => !have.has(t[0])), { deload, taper })]; u.trunk = true; u.title += ' + trunk'; u.detail = `${u.detail} Upper body and trunk.`; }
  const lockNote = (s, d) => ((s.kind === 'run' && P.runDays.must.includes(d)) || (s.kind === 'gym' && P.gymDays.must.includes(d)) ? ' You pinned this day.' : '');
  for (const d of days) {
    const hr = d.items.find(s => s.kind === 'run' && s.hard), hl = d.items.find(s => s.kind === 'gym' && s.legs === 'heavy');
    if (d.items.length > 1) { // an authorised double: hard run and heavy legs at least 6 hours apart, morning and evening
      const [a, b] = priority === 'strength' && hl ? [hl, d.items.find(s => s !== hl)] : [hr || d.items.find(s => s.kind === 'run') || d.items[0], null];
      const first = a, second = b || d.items.find(s => s !== a); first.slot = 'am'; second.slot = 'pm';
      d.why.push(priority === 'strength' && hl ? `Lift first because strength is your priority; run at least ${RULES.SAME_DAY_GAP_H} hours later.` : `Two sessions today, as you allowed: ${first.kind === 'run' ? 'run' : 'lift'} in the morning, ${second.kind === 'run' ? 'run' : 'lift'} in the evening, at least ${RULES.SAME_DAY_GAP_H} hours apart.`);
    }
    for (const s of d.items) {
      if (s.fixed != null) continue;
      const prevDay = days[(d.dow + 6) % 7], pin = lockNote(s, d.dow);
      if (s.kind === 'run' && s.type === 'long') d.why.push('Long run: the key run of the week, on a day with time to spare.' + pin);
      else if (s.kind === 'run' && s.hard) d.why.push('Hard run, with no other hard day either side of it.' + pin);
      else if (s.kind === 'run') d.why.push((prevDay.items.some(x => x.legs === 'heavy' && x.kind === 'gym') ? 'Easy run the day after legs: it helps you move; keep it truly easy.' : 'Easy run: easy enough to talk, so it doesn\'t take from tomorrow.') + pin);
      else if (s.kind === 'gym') d.why.push((s.legs === 'heavy' ? (s.hard ? 'Heavy legs on their own day, away from your key runs.' : 'Legs, kept lighter, away from the long run.') : s.trunk ? 'Upper body and trunk: fine next to running.' : 'Upper body or light legs: fine next to running.') + pin);
    }
    if (match != null && d.dow === (match + 1) % 7) d.why.push('Day after the match: easy or rest.');
  }
  const ld = days.findIndex(d => d.items.some(s => s.type === 'long'));
  for (const d of days) if (!d.items.length) d.why.unshift(ld >= 0 && d.dow === (ld + 1) % 7 ? 'Rest after the long run.' : P.rest.includes(d.dow) ? 'Rest: you locked this day.' : 'Full rest day.');
  if (deload) warnings.unshift('Lighter week for both running and the gym, so you recover and come back stronger.');
  if (taper) warnings.unshift('Taper: less running and lighter lifting before your race.');
  if (rw.fit?.converted?.length) warnings.push(cfg.run?.level === 'beginner' ? 'All runs easy this week: hard sessions come once the easy running feels comfortable.' : 'Your runs are easy this week.');
  for (const d of days) d.items.sort((a, b) => (a.slot === 'am' ? 0 : a.slot === 'pm' ? 2 : 1) - (b.slot === 'am' ? 0 : b.slot === 'pm' ? 2 : 1));
  // Dated, unique session ids: one per session, two on one date get two ids.
  for (const d of days) d.items.forEach((s, i) => { s.id = `${d.date || `w${week}d${d.dow}`}-${i + 1}-${s.kind}`; });
  const layout = days.map(d => d.items.map(s => `${s.ref}`).join('+')).join('|');
  return { ...base, ok: true, days, warnings, dropped: [], hardDays: days.filter(d => d.items.some(s => s.hard)).length,
    runKm: Math.round(days.reduce((a, d) => a + d.items.filter(s => s.kind === 'run').reduce((b, s) => b + (s.km || 0), 0), 0) * 10) / 10,
    revision: `${cfg.weekStart || `w${week}`}#${hash(layout + JSON.stringify(days.map(d => d.items.map(s => [s.title, s.items?.map(it => it[1])]))))}`,
    placement: Object.fromEntries(days.flatMap(d => d.items.map(s => [s.ref, d.dow]))) };
}

/** Rule check used by the tests and shown in docs: returns the broken rules (empty = all kept). */
export function violations(w, { matchDay = null } = {}) {
  const out = [], D = w.days, last = ((w.start ?? 0) + 6) % 7; // the week's last day in calendar order: Sunday for a Monday week
  D.forEach((d, i) => {
    const next = D[(i + 1) % 7];
    if (i !== last && hasHeavyLegs(d) && next.items.some(x => x.kind === 'run' && (x.type === 'long' || x.hard))) out.push(`heavy legs on ${DAY_NAMES[i]}, the day before a key run`);
    const hr = d.items.find(x => x.kind === 'run' && x.hard), hl = d.items.find(x => x.kind === 'gym' && x.legs === 'heavy');
    if (hr && hl && (!hr.slot || !hl.slot || hr.slot === hl.slot)) out.push(`hard run and heavy legs on ${DAY_NAMES[i]} without a morning/evening split`);
    if (d.items.length > RULES.MAX_PER_DAY) out.push(`more than ${RULES.MAX_PER_DAY} sessions on ${DAY_NAMES[i]}`);
    if (i !== last && isHardDay(d) && isHardDay(next) && !(d.items.some(x => x.type === 'match') || next.items.some(x => x.type === 'match'))) out.push(`hard days back to back: ${DAY_NAMES[i]} and ${DAY_NAMES[(i + 1) % 7]}`);
  });
  if (matchDay != null) for (const k of [1, 2]) { const d = D[(matchDay - k + 7) % 7]; if (hasHeavyLegs(d) && d.items.every(x => x.type !== 'match')) out.push(`heavy legs ${k} day(s) before the match`); }
  if (!D.some(d => !d.items.length)) out.push('no rest day');
  return out;
}

/**
 * Today, changed by the morning readiness answer ('go' | 'adjust' | 'recover', from js/load.js recommendToday).
 * adjust: hard work stays but lighter; recover: hard work moves to the next easy day if that keeps the rules, else
 * today becomes an easy 20–30 minutes or mobility. [J]
 */
export function adjustDay(w, dow, level) {
  const day = w.days[dow]; if (!day || !level || level === 'go') return { week: w, note: '' };
  const copy = structuredClone(w), d = copy.days[dow];
  if (level === 'adjust') {
    for (const s of d.items) if (s.hard) { s.title += ' (lighter)'; s.detail = s.kind === 'run' ? 'Lighter today: one rep fewer, at the easy end of the pace range.' : 'Lighter today: one set fewer on each lift, 2–3 reps left in the tank.';
      if (s.items) s.items = easierItems(s.items, { lighter: true });          // the sets themselves change, not only the words
      if (s.kind === 'run' && s.km) { s.km = Math.round(s.km * 0.85 * 10) / 10; s.lighter = true; } }
    return { week: copy, note: d.items.some(s => s.hard) ? 'Your check-in says go a bit lighter: today\'s hard work is trimmed.' : '' };
  }
  const hard = d.items.filter(s => s.hard && s.kind !== 'sport'); if (!hard.length) return { week: copy, note: 'Your check-in says recover: keep today easy.' };
  for (let k = 1; k <= 2; k++) {
    const t = copy.days[(dow + k) % 7];
    if (((dow - (w.start ?? 0) + 7) % 7) + k > 6 || t.items.some(s => s.hard || s.type === 'long') || t.items.length + hard.length > RULES.MAX_PER_DAY) continue;
    // A calendar week (with preferences) never fills a rest day or makes a double that was not allowed (section 4).
    if (!copy.legacy && copy.prefs && (!t.items.length || t.items.length + hard.length > (copy.prefs.doubles?.includes(t.dow) ? RULES.MAX_PER_DAY : 1))) continue;
    const trial = structuredClone(copy); trial.days[dow].items = trial.days[dow].items.filter(s => !(s.hard && s.kind !== 'sport'));
    trial.days[(dow + k) % 7].items.push(...hard.map(s => ({ ...s, moved: true })));
    if (violations(trial).length <= violations(copy).length) { trial.days[dow].items.push({ kind: 'run', type: 'recovery', title: '20–30 min easy or mobility', hard: false, legs: null, detail: 'Recovery today. Your hard session moved.' }); return { week: trial, note: `Your check-in says recover: today's hard work moved to ${DAY_NAMES[(dow + k) % 7]}.` }; }
  }
  d.items = d.items.filter(s => !(s.hard && s.kind !== 'sport')); d.items.push({ kind: 'run', type: 'recovery', title: '20–30 min easy or mobility', hard: false, legs: null, detail: 'Recovery today instead of the hard session.' });
  return { week: copy, note: 'Your check-in says recover: today is easy instead. The hard session is skipped this week.' };
}
