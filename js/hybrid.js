// Hybrid athlete: running plus the gym, or running plus a sport, in ONE week.
// Pure functions, unit tested (tests/hybrid.test.mjs). Rules and their evidence: docs/hybrid.md. Every rule below
// marked [J] is a coaching judgement for QK to sign off; the evidence behind each is summarised in docs/hybrid.md.
//
// Days are 0 = Monday … 6 = Sunday. A week is 7 day objects: { dow, items: [session], why: [one-liners] }.
// A session: { kind: 'run'|'gym'|'sport'|'rest', type, title, hard, legs: 'heavy'|'light'|null, slot: 'am'|'pm'|null, key, detail }
import { runWeek, runGoal } from './run-adapter.js';
import { byId as programById } from './programs.js';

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
  SAME_DAY_GAP_H: 6,          // a hard run and heavy legs on one day: at least 6 hours apart [J]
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
/** The gym sessions for the week, from the existing programme engine (js/programs.js). */
export function gymSessions(goal, n, { deload = false, taper = false, priority = 'balanced' } = {}) {
  const g = GYM_GOALS.find(x => x.id === goal) || GYM_GOALS[2], p = programById(g.program) || programById('gainsEngine');
  let count = Math.max(1, Math.min(4, n || 2));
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
  return out.map(({ d, legs }) => ({ kind: 'gym', type: 'gym', title: `${d.name}${d.focus ? ': ' + d.focus : ''}`, legs: taper && legs === 'heavy' ? 'light' : legs, hard: legs === 'heavy' && !deload && !taper, slot: null,
    detail: deload ? `Lighter week: about ${Math.round(RULES.DELOAD_GYM_CUT * 100)}% fewer sets, weights you could lift 3 more times.` : taper ? 'Race week coming: same lifts, half the sets, nothing to failure.' : `${d.items.length} exercises from ${p.name}.`,
    programme: p.id, items: d.items }));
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
 * Build the combined week.
 * @param cfg { run: { goal, days }, side: { kind: 'gym'|'sport', goal, days, sport, practiceDays, matchDay }, priority,
 *              week (1-based), longDay (0–6, default Saturday or the day after a Saturday match), vdot, weeklyKm, longest30Km, slower, S }
 * @returns { week, kind, deload, taper, days: [7], warnings: [], dropped: [], hardDays, runKm }
 */
export function hybridWeek(cfg = {}) {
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

/** Rule check used by the tests and shown in docs: returns the broken rules (empty = all kept). */
export function violations(w, { matchDay = null } = {}) {
  const out = [], D = w.days;
  D.forEach((d, i) => {
    const next = D[(i + 1) % 7];
    if (i < 6 && hasHeavyLegs(d) && next.items.some(x => x.kind === 'run' && (x.type === 'long' || x.hard))) out.push(`heavy legs on ${DAY_NAMES[i]}, the day before a key run`);
    const hr = d.items.find(x => x.kind === 'run' && x.hard), hl = d.items.find(x => x.kind === 'gym' && x.legs === 'heavy');
    if (hr && hl && (!hr.slot || !hl.slot || hr.slot === hl.slot)) out.push(`hard run and heavy legs on ${DAY_NAMES[i]} without a morning/evening split`);
    if (d.items.length > RULES.MAX_PER_DAY) out.push(`more than ${RULES.MAX_PER_DAY} sessions on ${DAY_NAMES[i]}`);
    if (i < 6 && isHardDay(d) && isHardDay(next) && !(d.items.some(x => x.type === 'match') || next.items.some(x => x.type === 'match'))) out.push(`hard days back to back: ${DAY_NAMES[i]} and ${DAY_NAMES[i + 1]}`);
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
    for (const s of d.items) if (s.hard) { s.title += ' (lighter)'; s.detail = s.kind === 'run' ? 'Lighter today: one rep fewer, at the easy end of the pace range.' : 'Lighter today: one set fewer on each lift, 2–3 reps left in the tank.'; }
    return { week: copy, note: d.items.some(s => s.hard) ? 'Your check-in says go a bit lighter: today\'s hard work is trimmed.' : '' };
  }
  const hard = d.items.filter(s => s.hard && s.kind !== 'sport'); if (!hard.length) return { week: copy, note: 'Your check-in says recover: keep today easy.' };
  for (let k = 1; k <= 2; k++) {
    const t = copy.days[(dow + k) % 7];
    if (dow + k > 6 || t.items.some(s => s.hard || s.type === 'long') || t.items.length + hard.length > RULES.MAX_PER_DAY) continue;
    const trial = structuredClone(copy); trial.days[dow].items = trial.days[dow].items.filter(s => !(s.hard && s.kind !== 'sport'));
    trial.days[(dow + k) % 7].items.push(...hard.map(s => ({ ...s, moved: true })));
    if (violations(trial).length <= violations(copy).length) { trial.days[dow].items.push({ kind: 'run', type: 'recovery', title: '20–30 min easy or mobility', hard: false, legs: null, detail: 'Recovery today. Your hard session moved.' }); return { week: trial, note: `Your check-in says recover: today's hard work moved to ${DAY_NAMES[(dow + k) % 7]}.` }; }
  }
  d.items = d.items.filter(s => !(s.hard && s.kind !== 'sport')); d.items.push({ kind: 'run', type: 'recovery', title: '20–30 min easy or mobility', hard: false, legs: null, detail: 'Recovery today instead of the hard session.' });
  return { week: copy, note: 'Your check-in says recover: today is easy instead. The hard session is skipped this week.' };
}
