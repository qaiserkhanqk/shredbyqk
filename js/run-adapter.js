// Adapter between the hybrid week (js/hybrid.js) and the running plans. Another helper (runcore) is extending
// js/running.js with more plans and may export runningWeek(S, week); when it does, that is used first. Until then the
// existing plan() in js/running.js supplies the week. Everything here returns the same small session shape:
//   { type: 'easy'|'long'|'interval'|'threshold'|'steady'|'sprint'|'hyrox', title, km, hard, detail }
// so js/hybrid.js never needs to know which running engine is underneath. Pure, unit tested (tests/hybrid.test.mjs).
import * as R from './running.js';
import { lifeStage } from './lifestage.js';
import { painAreas } from './train-guard.js';

export const RUN_GOALS = Object.freeze([
  { id: 'general', name: 'General running', sub: 'Run regularly, build a base', plan: 'base' },
  { id: 'k5', name: '5K', sub: 'Get faster over 5 km', plan: 'k5' },
  { id: 'k10', name: '10K', sub: 'Build to a strong 10 km', plan: 'k10' },
  { id: 'half', name: 'Half marathon', sub: '21.1 km', plan: 'half' },
  { id: 'marathon', name: 'Marathon', sub: '42.2 km', plan: 'marathon' },
  { id: 'hyrox', name: 'Hyrox-style race', sub: '8 × 1 km runs with a station after each', plan: 'k10' },
  { id: 'speed', name: 'Speed', sub: 'Sprinting and acceleration', plan: null },
]);
export const runGoal = id => RUN_GOALS.find(g => g.id === id) || RUN_GOALS[0];
const HARD = new Set(['interval', 'threshold', 'steady', 'sprint', 'hyrox', 'compromised', 'simulation']); // the last two: the 12-week HYROX plan (27 Dec 2026)
const norm = s => ({ type: s.type || 'easy', title: s.title || 'Run', km: +s.km || 0, hard: s.hard ?? HARD.has(s.type), detail: s.detail || '', ...(s.stations ? { stations: s.stations } : {}) });

/** Speed block: two sprint sessions and one easy run [J]. Weeks 4, 8… are lighter. */
function speedWeek(week, days) {
  const light = week % 4 === 0, reps = light ? 4 : Math.min(8, 4 + Math.floor((week - 1) / 2));
  const out = [
    { type: 'sprint', title: `Acceleration: ${reps} × 20 m`, km: 3, detail: `Warm up 10 min with A-skips and wall drills. ${reps} × 20 m from a 2- or 3-point start, 1–2 min rest. Stop the set when a rep is clearly slower (about 3%) than your best today. Finish with single-leg calf raises, 3 × 10 each leg: the calves drive the first steps.` },
    { type: 'sprint', title: `Top speed: ${Math.max(3, reps - 2)} × flying 20 m`, km: 3.5, detail: `Warm up 10 min with drills. Build up over 20–30 m, then ${Math.max(3, reps - 2)} × 20 m at full speed, 3–5 min rest between. Fresh legs only: quality, not tiredness. Finish with Nordic curls, 2 × 3–5, and banded hip-flexor raises, 2 × 8 each leg: at top speed the hip flexors swing the legs through.` },
  ];
  for (let i = 2; i < Math.max(3, days); i++) out.push({ type: 'easy', title: '25 min easy', km: 4, detail: 'Easy jog you could talk through, plus 4 strides at the end.' });
  return { kind: light ? 'easy week' : 'build', sessions: out };
}
/** Hyrox-style: keep the 10K plan, turn its threshold day into compromised running (run, station, run) [J]. */
function hyroxify(w, week) {
  let done = false;
  const sessions = w.sessions.map(s => {
    if (done || !['threshold', 'steady', 'interval'].includes(s.type)) return s;
    done = true; const rounds = w.kind === 'build' ? Math.min(6, 3 + Math.floor(week / 3)) : 3;
    return { type: 'hyrox', title: `Race practice: ${rounds} × (1 km + station)`, km: rounds + 2, detail: `Easy 10 min. Then ${rounds} rounds: 1 km at about your 10 km effort straight into one station (sled push or pull, wall balls, lunges, rowing or ski, 3–4 min). Easy 10 min to finish.` };
  });
  return { ...w, sessions };
}

const EASY_BAND = new Set(['easy', 'long', 'runwalk', 'recovery']);
const r1 = v => Math.round(v * 10) / 10;
/** An easy run in place of a hard one: same week, an easy-band run of about the same length [J]. */
const easyFor = (s, why) => { const km = r1(Math.max(3, Math.min(10, (+s.km || 5) * 0.85))); return { type: 'easy', title: `${km} km easy`, km, hard: false, from: s.type, detail: `${km} km easy, at a pace you could talk at. ${why}`.trim() }; };
/** The one run of a single-run week: a base session (an easy run), never a hard one [J]. */
function baseRun(sessions) {
  const e = sessions.find(s => s.type === 'easy' || s.type === 'runwalk'); if (e) return { ...e, hard: false };
  const l = sessions.find(s => s.type === 'long'), km = r1(Math.max(3, Math.min(8, (l?.km || 6) * 0.6)));
  return { type: 'easy', title: `${km} km easy`, km, hard: false, detail: `${km} km easy, at a pace you could talk at. One run this week: keep it comfortable.` };
}

/**
 * Normalise a week of candidate runs to exactly n entries and the runner's level, on every branch (plan, speed,
 * stateful engine, deload, taper, no history). Section 4 of QK's complete brief (13 Dec 2026):
 *   - n requested runs give exactly n run entries; extras and gaps are listed, never silently kept or lost;
 *   - the only easy-band run (easy, long, run-walk) is never dropped to meet a count: hard runs go first;
 *   - beginners never get a hard session; a returning runner gets easy runs unless intervals were asked for;
 *   - a single run is a base (easy) session.
 * @param sessions normalised sessions
 * @param n        runs wanted (1–6)
 * @param o        { level: 'beginner'|'returning'|'prepared'|null, intensity: 'easy'|'intervals'|null }
 * @returns { sessions, removed: [title], added: [title], converted: [title] }
 */
export function fitRuns(sessions, n, { level = null, intensity = null } = {}) {
  let out = sessions.map(s => ({ ...s })); const removed = [], added = [], converted = [];
  n = Math.max(1, Math.min(6, Math.round(n) || 3));
  const noHard = level === 'beginner' || intensity === 'easy' || (level === 'returning' && intensity !== 'intervals');
  if (noHard) out = out.map(s => { if (!s.hard) return s; converted.push(s.title); return easyFor(s, level === 'beginner' ? 'New to this: easy running builds the base first.' : 'Easy this week: hard running comes back when you are ready.'); });
  if (n === 1) { const b = baseRun(out); for (const s of out) if (s !== b && s.title !== b.title) removed.push(s.title); return { sessions: [b], removed, added, converted }; }
  const easyBand = () => out.filter(s => EASY_BAND.has(s.type)).length;
  while (out.length > n) {
    let i = -1;
    if (easyBand() > 1) i = out.map(s => s.type).lastIndexOf('easy');                     // a spare easy run first…
    if (i < 0) i = out.map(s => !!s.hard).lastIndexOf(true);                            // …then the last hard session
    if (i < 0) i = out.length - 1;
    removed.push(out[i].title); out.splice(i, 1);
  }
  while (out.length < n) { const e = out.find(s => s.type === 'easy') || baseRun(out), x = { ...e, hard: false }; const li = out.findIndex(s => s.type === 'long'); out.splice(li < 0 ? out.length : li, 0, x); /* before the long run, which stays last */ added.push(x.title); }
  return { sessions: out, removed, added, converted };
}

/**
 * One week of running for the hybrid plan.
 * @param goal  a RUN_GOALS id
 * @param o     { days (runs a week, 1–6), week (1-based), level, intensity, vdot, weeklyKm, longest30Km, slower, S (for runningWeek) }
 * @returns { kind: 'build'|'easy week'|'taper', weeks (plan length), sessions: [normalised, exactly `days` of them], fit: { requested, removed, added, converted }, engine }
 */
/**
 * Plans made by the new sign-up and "Change goal" (run.v2, 27 Dec 2026): which week of which plan this is.
 * run = { goal, planWeeks, baseWeeks, skipWeeks }. A far race waits in easy base weeks first; a close one starts
 * part-way in, so the plan always ends on the race. After the last week the runs go back to easy base weeks. [J]
 * Plans made before this carry no v2 and are untouched.
 */
export function planPhase(run, week) {
  const n = week - (run?.baseWeeks || 0) + (run?.skipWeeks || 0);
  if (n < 1) return { goal: 'general', week, phase: 'base' };
  if (run?.planWeeks && n > run.planWeeks) return { goal: 'general', week: n - run.planWeeks, phase: 'after' };
  return { goal: run.goal, week: n, phase: 'plan' };
}
/** How a race date sets the plan: { baseWeeks, skipWeeks, planWeeks, weeksToGo }. Dates are local 'YYYY-MM-DD'. */
export function raceTiming(goal, raceDate, today, { planWeeks = planLength(goal) } = {}) {
  if (!planWeeks) return { planWeeks: null, baseWeeks: 0, skipWeeks: 0, weeksToGo: null };
  const ms = d => { const [y, m, x] = String(d).split('-').map(Number); return Date.UTC(y, m - 1, x); };
  const days = raceDate ? Math.round((ms(raceDate) - ms(today)) / 864e5) : null;
  if (days == null || days < 0) return { planWeeks, baseWeeks: 0, skipWeeks: 0, weeksToGo: null };
  const w = Math.floor(days / 7) + 1; // the race falls in the w-th rolling week from today
  return { planWeeks, weeksToGo: w, baseWeeks: Math.max(0, w - planWeeks), skipWeeks: Math.max(0, planWeeks - w) };
}
export const RACES = Object.freeze(['hyrox', 'k5', 'k10', 'half', 'marathon']);
/** planLevel ('beginner' | 'intermediate' | 'advanced') is saved only on plans made since 28 Dec 2026; without one the length is as before. */
export const planLength = (goal, planLevel = null) => (RACES.includes(goal) ? (goal === 'marathon' ? R.MARATHON_LEVELS : goal === 'hyrox' ? R.HYROX_LEVELS : {})[planLevel]?.weeks || R.TEMPLATES[goal]?.weeks || null : null);
/**
 * Which marathon or HYROX plan suits someone. Training age says how long they have trained, not how much they run, so the
 * advanced marathon plan needs a known 60 km a week (its own entry line); advanced HYROX needs 5 runs a week and, when the
 * weekly distance is known, 25 km. [J]
 */
export function planLevelFor(goal, { trainingAge = null, runs = 3, weeklyKm = null } = {}) {
  if (goal !== 'marathon' && goal !== 'hyrox') return null;
  if (trainingAge === 'starting' || trainingAge === 'returning') return 'beginner';
  if (trainingAge !== 'advanced') return null; // the plan everyone had before is the intermediate one
  if (goal === 'marathon') return weeklyKm >= 60 && runs >= 5 ? 'advanced' : null;
  return runs >= 5 && !(weeklyKm < 25 && weeklyKm != null) ? 'advanced' : null;
}
/**
 * Half marathon first (QK, 29 Dec 2026): when the plan's own 10% rule cannot bring the longest run to a marathon long run in
 * time (shortLong, js/running.js), the half is offered instead. Judged on the runner's distance with the beginner plan,
 * so a level picked too high never refuses someone who could do it. A distance not known counts as low, as the plan does.
 * Plans already running are never changed by this.
 */
export const halfFirst = (goal, { weeklyKm = null, longest30Km = null, days = 4 } = {}) => goal === 'marathon' && !!R.plan('marathon', { level: 'beginner', days: Math.max(3, days || 4), weeklyKm, longest30Km }).shortLong;
export const HALF_FIRST_WHY = 'Your longest run cannot safely get long enough for a marathon yet.';
/** The Running page's own level choice held to the same 60 km a week as sign-up (QK's rule, 29 Dec 2026): 'intermediate' when the advanced one was picked without it. */
export const marathonLevel = (level, { weeklyKm = null, days = null } = {}) => (level === 'advanced' && planLevelFor('marathon', { trainingAge: 'advanced', runs: days || 5, weeklyKm: weeklyKm || 0 }) !== 'advanced' ? 'intermediate' : level);
export const ADVANCED_LOW = 'The advanced plan needs 60 km a week.';
export const HALF_FIRST_LINE = 'Half marathon first: a marathon needs longer runs. Already run a lot? Pick Marathon on the Running page.';
const BIG3_LINE = " Then McGill's Big Three on a mat: curl-up 2 × 6 slow holds, side plank 2 × 20 s each side, bird dog 2 × 6 each side.";
/** Core work after up to two easy runs a week, away from the long and hard runs, which stay fresh. Left out for anyone
 *  pregnant or after a birth, in rehab, or with a sore or injured area: their gym days carry the version that suits them. [J] */
function withRunCore(w, o) {
  const S = o.S; if (!S?.profile || S.rehab?.active) return w;
  let ls = null; try { if (painAreas(S).length) return w; ls = lifeStage(S); } catch { return w; } // cannot tell: leave it out
  if (ls?.pregnant || ls?.postpartum) return w;
  let left = 2;
  return { ...w, sessions: w.sessions.map(s => (s.type === 'easy' && left-- > 0 ? { ...s, core: true, detail: `${s.detail}${BIG3_LINE}` } : s)) };
}

// A race too close for the whole plan starts part-way in, but nobody has run those earlier weeks. So the easy and long
// runs stay no longer than the plan's own run for the week the person is really in (js/running.js: no run far past the
// longest of the last 30 days, PMID 40623829). Only ever shorter. [J]
function capSkipped(w, goal, o) {
  if (!(o.skipWeeks > 0)) return w;
  const real = runWeek(goal, { ...o, week: Math.max(1, o.week - o.skipWeeks), skipWeeks: 0 }), top = t => Math.max(0, ...real.sessions.filter(s => s.type === t).map(s => s.km)), long = top('long') || Math.max(0, ...real.sessions.map(s => s.km));
  const cut = s => { const max = s.type === 'long' ? long : EASY_BAND.has(s.type) ? top('easy') || long : 0; if (!max || !(s.km > max)) return s;
    const f = t => String(t).split(`${s.km} km`).join(`${max} km`); return { ...s, km: max, title: f(s.title), detail: f(s.detail) }; };
  return { ...w, sessions: w.sessions.map(cut) };
}
/** General running has no last week. Its plan is 8 weeks and ends on a lighter one, and week 9 onwards used to repeat that one for good.
 *  Each new 8 weeks starts from the distance of the last full week, with the plan's own steps, 10% rule and top distance; at the top it holds. [J] */
const BASE_BLOCK = 8;
function goOn(goal, o) {
  let week = Math.max(1, o.week || 1); if (goal !== 'general' || week <= BASE_BLOCK) return o;
  let at = o; const km = w => w.sessions.reduce((n, s) => n + (s.km || 0), 0), own = (x, w) => runWeekOf(goal, { ...x, days: planDays(o), week: w });
  for (; week > BASE_BLOCK; week -= BASE_BLOCK) {
    const full = own(at, BASE_BLOCK - 1), next = { ...at, weeklyKm: km(full), longest30Km: Math.max(...full.sessions.map(s => s.km || 0)) };
    if (km(own(next, 1)) < 0.95 * km(full)) return { ...at, week: BASE_BLOCK / 2 + 1 + (week - BASE_BLOCK - 1) % 4 }; // at the plan's top distance: hold it, three full weeks and a lighter one
    at = next;
  }
  return { ...at, week };
}
const planDays = o => Math.max(3, Math.min(5, Math.round(o.days) || 3)); // the plan's own runs, before days are added or taken away
export function runWeek(goal, o0 = {}) { const o = goOn(goal, o0), w = runWeekOf(goal, o); if (!o.v2) return w; const c = capSkipped(w, goal, o); return RACES.includes(goal) ? withRunCore(c, o) : c; }
function runWeekOf(goal, o = {}) {
  const g = runGoal(goal), days = Math.max(1, Math.min(6, Math.round(o.days) || 3)), week = Math.max(1, o.week || 1);
  const done = (w, engine) => { const f = fitRuns(w.sessions.map(norm), days, o); return { kind: w.kind || 'build', weeks: w.weeks || null, sessions: f.sessions, fit: { requested: days, before: w.sessions.length, removed: f.removed, added: f.added, converted: f.converted }, engine }; };
  // HYROX, one plan (27 Dec 2026, QK approved): the 12-week run-and-stations plan in js/running.js, for plans made since.
  if (goal === 'hyrox' && o.v2) {
    const pl = R.plan('hyrox', { days: Math.max(3, Math.min(5, days)), division: o.division, vdot: o.vdot || null, weeklyKm: o.weeklyKm ?? o.S?.run?.plan?.weeklyKm, longest30Km: o.longest30Km ?? o.S?.run?.plan?.longestKm, slower: !!o.slower, ...(o.planLevel ? { level: o.planLevel } : {}) });
    const w = pl.weeks[Math.min(pl.weeks.length, week) - 1];
    return done({ kind: w.kind, weeks: pl.weeks.length, sessions: w.sessions.map(norm) }, 'hyrox12');
  }
  // Marathon with a level (28 Dec 2026): that level's own plan and length.
  if (goal === 'marathon' && o.v2 && o.planLevel) {
    const s = o.S?.run?.plan || {}, pl = R.plan('marathon', { days: Math.max(3, Math.min(6, days)), level: o.planLevel, vdot: o.vdot || null, weeklyKm: o.weeklyKm ?? s.weeklyKm, longest30Km: o.longest30Km ?? s.longestKm, slower: !!(o.slower ?? s.slower) });
    const w = pl.weeks[Math.min(pl.weeks.length, week) - 1];
    return done({ kind: w.kind, weeks: pl.weeks.length, sessions: w.sessions.map(norm) }, 'marathonLevel');
  }
  if (typeof R.runningWeek === 'function' && o.S && goal !== 'speed') { // the stateful engine in js/running.js
    // Keep the runner's saved baseline (weekly km, longest recent run, gentler pacing, level) when the plan is rebuilt for
    // the hybrid goal; dropping it gave 14.4 km instead of the saved plan's 11.4 km (13 Dec 2026 review, training.md T06).
    // Explicit options win over the saved plan. The saved weekdays belong to the old layout, so they are not carried.
    const saved = o.S.run?.plan || {}, base = {};
    for (const k of ['weeklyKm', 'longestKm', 'slower', 'level', 'division', 'sport']) if (saved[k] != null) base[k] = saved[k];
    if (o.weeklyKm != null) base.weeklyKm = o.weeklyKm; if (o.longest30Km != null) base.longestKm = o.longest30Km; if (o.slower != null) base.slower = !!o.slower;
    try { const w = R.runningWeek({ ...o.S, run: { ...(o.S.run || {}), plan: { ...base, id: g.plan || goal, goal, days: Math.max(3, Math.min(5, days)), startedAt: Date.now() } } }, week);
      // runningWeek lays runs out on days ({ days: [{ items }] }); older engines returned { sessions }. Take the runs either way.
      const list = w ? (Array.isArray(w.sessions) ? w.sessions : (w.days || []).flatMap(d => d.items.filter(x => x.kind === 'run'))) : [];
      if (list.length) { const x = { kind: w.kind, weeks: w.of || w.weeks, sessions: list.map(norm) }; return done(goal === 'hyrox' ? hyroxify(x, week) : x, 'runningWeek'); } } catch { /* fall back below */ }
  }
  if (goal === 'speed') { const w = speedWeek(week, days); return done({ ...w, weeks: 8, sessions: w.sessions.map(norm) }, 'speed'); }
  // running.js offers 3–5 days for most plans; other counts take the nearest plan and fitRuns makes the count exact.
  const pl = R.plan(g.plan, { days: Math.max(3, Math.min(5, days)), vdot: o.vdot || null, weeklyKm: o.weeklyKm, longest30Km: o.longest30Km, slower: !!o.slower });
  const n = Math.min(pl.weeks.length, week), w0 = pl.weeks[(n - 1) % pl.weeks.length];
  let w = { kind: w0.kind, sessions: w0.sessions.slice() };
  if (goal === 'hyrox') w = hyroxify(w, n);
  return done({ kind: w.kind, weeks: pl.weeks.length, sessions: w.sessions.map(norm) }, 'plan');
}
