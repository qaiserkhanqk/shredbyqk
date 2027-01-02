// The simple food numbers (29 Dec 2026): the goal on one screen, the week as a small grid, one series for every number's
// detail page, the 30-day squares, the foods behind a number, the short check-in and the numbers a member hides.
// Pure: no DOM, no storage writes except applyGoal and setShown, which change the state they are given.
//
// Rules this file must never break:
//   • Every calorie figure comes from js/nutrition.js targets(), so every floor, hold and withheld target applies here too.
//   • The app decides the phase. Nothing here can change cut, hold, break or build.
//   • Only a complete day (js/fooddays.js) has a bar or counts in an average. A part-logged day is a mark with no height.
//   • Hide calories: no calorie figure leaves this file while it is on.
//   • The date is a range and an estimate. It is left out when it would be a guess.
// [J] marks a judgement with no paper behind the exact figure.
import * as N from './nutrition.js';
import * as NT from './nutrition-targets.js';
import * as NOCAL from './nocal.js';
import { allWeights as readWeights, goalWeightFor, weekAim, weightSeries, RANGES } from './adapt.js';
import { LIMITS, holdWeeks, dietWeeks, mayCut, phaseRing } from './diet-phase.js';
import { activeBreak, steppingUp, massForHeight } from './phase.js';
import { UNDER_RANGE } from './whtr.js';
import { eatenEntries, classifyDay, marked } from './fooddays.js';
import { targetOn } from './food-target.js';
import { dayKey, trendAt } from './foodplus.js';
import { healthFlagsOf } from './health-profile.js';

const DAY = 864e5, WEEK = 7 * DAY, KCAL_PER_KG = 7700; // the planning figure js/energy.js uses
const half = v => Math.round(v * 2) / 2, r2 = v => Math.round(v * 100) / 100, arr = x => (Array.isArray(x) ? x : []);
const noon = k => Date.parse(k + 'T12:00');
/** Calendar day `n` before the day of `t`: never a 24-hour step, so a clock change cannot repeat or skip a day. */
const back = (t, n) => { const d = new Date(t); return dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - n, 12).getTime()); };

/** Every weigh-in up to now, oldest first, as numbers. A damaged or future one is left out, never counted. */
const allWeights = (S, now = Date.now()) => readWeights({ food: { weights: arr(S?.food?.weights).filter(Boolean).map(w => ({ ...w, at: +w.at, kg: +w.kg })) }, scans: arr(S?.scans).filter(Boolean) }).filter(w => Number.isFinite(w.at) && Number.isFinite(w.kg) && w.at <= now);
/** The profile with every declared health answer in it, whichever screen it was given on (js/health-profile.js). */
const withFlags = S => ({ ...(S?.profile || {}), healthFlags: [...healthFlagsOf(S)] });

/* ---------- who sees what ---------- */
/** An eating problem was declared on any screen: no goal, weight, calorie row or squares here. */
export const eatingHistory = S => [...healthFlagsOf(S)].some(f => /eating|anorex|bulimi/i.test(f));
/** May this screen show body weight? Not when they asked for no weight talk, nor with an eating problem declared. */
export const weightOn = S => !arr(S?.prefs?.mutedTopics).includes('weight') && !eatingHistory(S);
/** May the app count weigh-ins as a habit? Not for someone still growing, nor in pregnancy or after a birth. */
export const weighHabitOn = S => weightOn(S) && !['under18', 'underweight', 'pregnant', 'recovery'].includes(N.deficitHeld(withFlags(S))) && !NOCAL.stageOnly(S);

/* ---------- 1. The goal on one screen ---------- */
export const SLOW_SHARE = 0.6;    // [J] the slow end of the range: 60% of the planned rate. Weight answers more slowly than the simple sum (Hall 2011, PMID 21872751); the paper gives no 60%.
export const FAR_WEEKS = 104;     // [J] a range that runs past two years would be a guess
export const FIRST_STEP = 0.05;   // [J] the first goal weight offered: 5% lighter, or 3% heavier on a build
export const GAIN_FIRST = 0.03, GAIN_MAX = 0.10; // [J]
const NAMES = { lose: 'Cutting', gain: 'Building', maintain: 'Holding' };

/** Weight now, for the goal: the 7-day trend, else the last weigh-in, else the profile. */
export function weightNow(S, now = Date.now()) {
  const ws = allWeights(S, now), last = ws[ws.length - 1];
  return last ? trendAt(ws, last.at) ?? last.kg : +S?.profile?.weightKg || null;
}
const lowestKg = p => { const h = +p.heightCm / 100; return h > 0 ? Math.ceil(UNDER_RANGE * h * h * 2) / 2 : null; };
/** The goal weight on file, or null when there is none or when it lies under the healthy range for the height. */
function goalOnFile(p, dir) { const g = goalWeightFor(p, dir), low = lowestKg(p); return g != null && low && g < low ? null : g; }
/** The lowest and highest goal weight the screen lets through, or null when there is no room. */
export function goalBounds(p = {}, kg, dir) {
  const low = lowestKg(p); if (!low || !(kg > 0)) return null;
  const b = dir === 'lose' ? { min: low, max: Math.ceil(kg * 2) / 2 - 0.5 } : { min: Math.floor(kg * 2) / 2 + 0.5, max: Math.floor(kg * (1 + GAIN_MAX) * 2) / 2 };
  return b.min <= b.max ? b : null;
}
/** Why the goal cannot be moved now, in words, or null. Order: the strongest reason first. */
export function goalLock(S, { now = Date.now(), rehab = false, ramadan = false } = {}) {
  const p = withFlags(S), dir = N.dietGoal(p), m = N.maintenance(p), tdee = m?.tdee || 1;
  const t = N.targets(p); if (!t) return { id: 'details', text: 'Add your weight, height and age first.' };
  const h = N.deficitHeld(p, now);
  if (t.trackOnly) return { id: 'stage', text: t.trackWhy };
  if (h === 'hunger') return { id: h, text: 'Your goal stays as it is today.' }; // a few days with a Cycle reason: this page never says why
  if (h && h !== 'break') return { id: h, text: N.DEFICIT_HELD[h] };
  if (h === 'break' || activeBreak(p, now)) return { id: 'break', text: N.DEFICIT_HELD.break };
  const own = N.ownHeld(p, tdee, now);
  if (own === 'kidney') return { id: 'kidney', text: t.proteinHeldWhy || 'Your kidney doctor helps set your food targets.' };
  if (own) return { id: own, text: NT.conditionFloor(p, tdee)?.text || t.condWhy || 'Please talk to your doctor before changing this.' };
  if (rehab) return { id: 'rehab', text: 'You are healing. Your food stays as it is for now.' };
  if (ramadan) return { id: 'ramadan', text: 'Your food stays as it is during Ramadan.' };
  if (dir === 'lose' && steppingUp(S.food?.adapt || {})) return { id: 'stepup', text: 'You are eating back up. The app moves this for you.' };
  if (dir === 'lose' && !mayCut(p, tdee, now)) return { id: 'doctor', text: 'Please talk to your doctor before changing this.' };
  return null;
}
const pacesFor = dir => (dir === 'lose' ? N.PACES : dir === 'gain' ? N.GAIN_PACES : []);
/** The profile as it would be with this draft. draft: { goalKg?, pace? } (pace = an id from N.PACES or N.GAIN_PACES). */
function withDraft(p, dir, draft) {
  if (!draft || (draft.pace == null && draft.goalKg == null)) return p;
  const out = { ...p }, kept = goalOnFile(p, dir), kg = draft.goalKg ?? kept, plan = dir === 'lose' && p.goalPlan?.deficit > 0 ? p.goalPlan : null;
  if (kg != null) { out.goalKg = kg; out.goalKgFor = dir; } else { out.goalKg = null; out.goalKgFor = null; }
  // A dated goal: a new weight keeps its daily food, so only its date moves; a new pace takes its place.
  if (plan && draft.pace == null) {
    const now = Date.now(), week = +plan.deficit * 7 / KCAL_PER_KG, days = Math.max(1, Math.round((+p.weightKg - draft.goalKg) / week * 7));
    out.goalPlan = { ...plan, targetKg: draft.goalKg, startKg: +p.weightKg, days, setAt: now, by: now + days * DAY };
  } else if (dir === 'lose') out.goalPlan = null;
  if (draft.pace) {
    if (dir === 'lose') out.pace = draft.pace; else out.gainPace = draft.pace;
    if (+p.ownTargets?.kcal > 0) { out.ownTargets = { ...p.ownTargets }; delete out.ownTargets.kcal; }
  }
  return out;
}
/** The planned gap a day (kcal, always 0 or more), before check-in changes. */
function plannedGap(p, dir, tdee) { const b = N.baseKcal(p, tdee); return Math.max(0, dir === 'lose' ? tdee - b : b - tdee); }
/** The pace stop at or below what the plan runs at now, so the slider never starts faster than today. */
function nearPace(p, dir) {
  const m = N.maintenance(p), own = m && N.ownKcal(p, m.tdee) != null; // their own calories run the plan, not the pace on file
  const list = pacesFor(dir), set = own ? null : list.find(x => x.id === (dir === 'lose' ? (p.goalPlan?.deficit > 0 ? null : p.pace) : p.gainPace)); if (set) return set.id;
  if (!m) return list[0]?.id ?? null;
  const pct = plannedGap(p, dir, m.tdee) * 7 / KCAL_PER_KG / +p.weightKg * 100;
  return ([...list].reverse().find(x => x.pct <= pct + 0.02) || list[0])?.id ?? null;
}
/** Weeks to the goal with the app's own holds put in: after each long cut or build it holds the weight first. */
export function withHolds(weeks, done, limit, hold) {
  const left = Math.max(0, limit - done);
  return weeks <= left ? weeks : weeks + Math.ceil((weeks - left) / limit) * hold;
}
/**
 * Everything the goal screen draws, from the saved profile and an unsaved draft.
 * → { hidden } | { phase, dir, lock, kcal, kg, goalKg, bounds, paces, pace, perWeekKg, dates: { from, to } | null, noDate }
 */
export function goalView(S, draft = null, o = {}) {
  const now = o.now ?? Date.now(), p = S.profile || {}, dir = N.dietGoal(p), raw = S.food?.adapt || {}, A = { ...raw, history: arr(raw.history).filter(Boolean), breaks: arr(raw.breaks).filter(Boolean) };
  if (eatingHistory(S)) return { hidden: true };
  const lock = goalLock(S, { ...o, now }), ring = phaseRing({ profile: p, adapt: A, weights: allWeights(S), now });
  const showKg = weightOn(S), d = lock ? null : draft, pd = withDraft(p, dir, d), t = N.targets(pd);
  const out = { dir, lock, phase: ring?.name || NAMES[lock?.id === 'hunger' ? dir : N.effectiveGoal(p, now)], ring, kcal: t && !NOCAL.on(S) && !t.trackOnly ? t.kcal : null,
    kg: null, goalKg: null, bounds: null, paces: [], pace: null, perWeekKg: null, dates: null, noDate: null };
  if (lock || dir === 'maintain' || !t) return out;
  const kg = weightNow(S, now);
  out.paces = pacesFor(dir); out.pace = nearPace(pd, dir);
  if (!showKg) return out;
  out.kg = kg; out.bounds = goalBounds(p, kg, dir); out.goalKg = goalOnFile(pd, dir);
  out.perWeekKg = weekAim(pd, { burn: o.burn, target: t })?.kg ?? 0; // the same pace the weekly check-in uses (js/adapt.js)
  if (!out.bounds) return { ...out, noDate: 'room' };
  if (out.goalKg == null) return { ...out, noDate: 'goal' };
  const togo = dir === 'lose' ? kg - out.goalKg : out.goalKg - kg;
  if (togo <= 0.05) return { ...out, noDate: 'there' };
  if (!(out.perWeekKg >= 0.05)) return { ...out, noDate: 'slow' };
  const heavy = (massForHeight(p) || 0) >= LIMITS.heavy, limit = dir === 'lose' ? (heavy ? LIMITS.cutWeeksHeavy : LIMITS.cutWeeks) : LIMITS.build;
  const hold = dir === 'lose' ? holdWeeks(limit) : LIMITS.holdMin, done = dir === 'lose' ? dietWeeks(A, allWeights(S, now), now) : A.buildFrom ? (now - A.buildFrom) / WEEK : 0;
  // The early end is the plain sum of the two figures on the page. The late end allows for slower loss and for the app's own holds.
  const fast = togo / out.perWeekKg, slow = withHolds(togo / (out.perWeekKg * SLOW_SHARE), done, limit, hold);
  if (!Number.isFinite(slow)) return { ...out, noDate: 'slow' }; // a damaged start date: no date rather than a wrong one
  if (slow > FAR_WEEKS) return { ...out, noDate: 'far' };
  out.dates = { from: now + Math.max(1, fast) * WEEK, to: now + Math.max(2, slow) * WEEK };
  return out;
}
/** The goal weight after one tap on − or +, or a typed number: kept inside the bounds. Null when there is no room. */
export function stepGoalKg(view, step, typed = null) {
  const b = view?.bounds; if (!b) return null;
  const clamp = v => Math.max(b.min, Math.min(b.max, v));
  if (typed != null) return Number.isFinite(+typed) && +typed > 0 ? clamp(r2(+typed)) : view.goalKg;
  if (view.goalKg == null) return clamp(half(view.kg * (view.dir === 'lose' ? 1 - FIRST_STEP : 1 + GAIN_FIRST)));
  return clamp(r2(view.goalKg + step));
}
/** Save the draft on the profile. Returns true when something changed. A locked goal is never saved. */
export function applyGoal(S, draft, o = {}) {
  const v = goalView(S, null, o); if (!draft || v.hidden || v.lock || v.dir === 'maintain') return false;
  if (draft.pace != null && !v.paces.some(x => x.id === draft.pace)) return false;
  if (draft.goalKg != null && (!v.bounds || !(draft.goalKg >= v.bounds.min && draft.goalKg <= v.bounds.max))) return false;
  const next = withDraft(S.profile, v.dir, draft); if (next === S.profile) return false;
  for (const k of ['pace', 'gainPace', 'goalPlan']) if (next[k] !== undefined) S.profile[k] = next[k];
  for (const k of ['goalKg', 'goalKgFor']) if (next[k] == null) delete S.profile[k]; else S.profile[k] = next[k];
  if (next.ownTargets && Object.keys(next.ownTargets).length) S.profile.ownTargets = next.ownTargets; else delete S.profile.ownTargets;
  return true;
}
/** "12 Feb – 3 Mar" near, "Mar – May 2027" further out. */
export function dateRange({ from, to }, now = Date.now()) {
  const f = (t, x) => new Date(t).toLocaleDateString('en-GB', x);
  if (to - now < 12 * WEEK) return `${f(from, { day: 'numeric', month: 'short' })} – ${f(to, { day: 'numeric', month: 'short' })}`;
  const a = new Date(from), b = new Date(to), m = { month: 'short' }, y = { month: 'short', year: 'numeric' };
  if (a.getFullYear() === b.getFullYear()) return a.getMonth() === b.getMonth() ? f(from, y) : `${f(from, m)} – ${f(to, y)}`;
  return `${f(from, y)} – ${f(to, y)}`;
}

/* ---------- the numbers ---------- */
export const METRICS = Object.freeze([
  { id: 'kcal', label: 'Calories', unit: 'kcal', food: true, grid: true }, { id: 'protein', label: 'Protein', unit: 'g', food: true, grid: true },
  { id: 'fat', label: 'Fat', unit: 'g', food: true, grid: true }, { id: 'carbs', label: 'Carbs', unit: 'g', food: true, grid: true },
  { id: 'fibre', label: 'Fibre', unit: 'g', food: true }, { id: 'water', label: 'Water', unit: 'L' },
  { id: 'weight', label: 'Weight trend', unit: 'kg' }, { id: 'burn', label: 'Daily burn', unit: 'kcal' },
]);
export const metric = id => METRICS.find(m => m.id === id) || null;
const CALORIE = ['kcal', 'burn'];
/** Can this number be shown at all, and has the member kept it? */
export function shown(S, id) {
  if (CALORIE.includes(id) && (NOCAL.on(S) || eatingHistory(S))) return false;
  if (id === 'weight' && !weightOn(S)) return false;
  return !(Array.isArray(S?.prefs?.hideNums) && S.prefs.hideNums.includes(id));
}
/** Show or hide one number. Calories use the app's own Hide calories switch, so there is only one. */
export function setShown(S, id, on) {
  if (!metric(id)) return; const pr = (S.prefs ||= {});
  if (id === 'kcal') { pr.noCalories = !on; return; }
  const set = new Set(Array.isArray(pr.hideNums) ? pr.hideNums : []); on ? set.delete(id) : set.add(id); pr.hideNums = [...set];
}

/** One figure of one entry, or null when it is not known. Fibre was not stored on older entries: worked out again. */
function figure(e, id) {
  if (id !== 'fibre') return typeof e[id] === 'number' ? e[id] : null;
  if (typeof e.fibre === 'number') return e.fibre;
  try { const f = e.ref && N.lookup(e.ref) ? N.estimate(e.ref, e.opts || {}).fibre : null; return typeof f === 'number' ? f : null; } catch { return null; }
}
/** Food by day once, for every reader below. */
export function foodDays(S, now = Date.now()) {
  const by = new Map();
  for (const e of eatenEntries(S.food?.log || [], now)) { const k = dayKey(e.at); by.has(k) ? by.get(k).push(e) : by.set(k, [e]); }
  return by;
}
/** One day for one number: { state: 'none'|'part'|'full'|'today', v }. v is null unless the day (or today so far) is known. */
export function dayFigure(S, by, key, id, now = Date.now()) {
  const list = by.get(key) || [], today = key === dayKey(now); if (!list.length) return { state: 'none', v: null };
  const c = classifyDay(list, { marked: marked(S.food?.incomplete, key), target: targetOn(S, key, now)?.kcal ?? null });
  const vs = c.entries.map(e => figure(e, id)), sum = vs.reduce((a, v) => a + (v || 0), 0), known = vs.length > 0 && vs.every(v => v != null);
  if (c.status === 'none' || c.status === 'deleted') return { state: 'none', v: null };
  if (today) return { state: 'today', v: known && c.status !== 'partial' ? sum : null };
  return c.status === 'complete' && known ? { state: 'full', v: sum } : { state: 'part', v: null };
}

/* ---------- 2. This week as a grid ---------- */
/** The last 7 days, today last. noOver(key): a day that is never shown as above its target (js/cycle-food.js). */
export function weekGrid(S, { now = Date.now(), noOver = () => false } = {}) {
  const by = foodDays(S, now), keys = Array.from({ length: 7 }, (_, i) => back(now, 6 - i)), T = Object.fromEntries(keys.map(k => [k, targetOn(S, k, now)]));
  const rows = METRICS.filter(m => m.grid && shown(S, m.id)).map(m => {
    const cells = keys.map(k => {
      const t = T[k], goal = t && !t.trackOnly && +t[m.id] > 0 ? +t[m.id] : null, f = dayFigure(S, by, k, m.id, now);
      return { key: k, ...f, v: f.v == null ? null : Math.round(f.v), target: goal, capped: !!(goal && f.v > goal && noOver(k)) };
    });
    return { id: m.id, label: m.label, unit: m.unit, cells, target: cells[6].target };
  });
  return { keys, rows, any: keys.some(k => by.has(k)) };
}

/* ---------- 3. One series for every detail page ---------- */
/** The ranges for a number. "All" only for weight, once there is more than a year of it. */
export function rangesFor(S, id, now = Date.now()) {
  const first = id === 'weight' ? allWeights(S)[0]?.at : null;
  return RANGES.filter(r => r.id !== 'all' || (first && first < now - 366 * DAY));
}
const avg = xs => (xs.length ? xs.reduce((a, x) => a + x, 0) / xs.length : null);
/**
 * { id, kind: 'bars'|'line', pts: [{ at, v, part? }], target, value, avg, days, per: 'day'|'week'|'month' }.
 * Bars: finished days only, and today as it stands is never averaged. Longer ranges show the average of the full days in
 * each week or month; a week with none is a gap, never a zero.
 */
export function series(S, id, rangeId = '1m', o = {}) {
  const now = o.now ?? Date.now(), m = metric(id); if (!m || !shown(S, id)) return null;
  if (id === 'weight') {
    const ws = allWeights(S, now), x = weightSeries(ws, rangeId, now), last = ws[ws.length - 1];
    return { id, kind: 'line', pts: x.smooth.map(p => ({ at: p.at, v: p.kg })), dots: x.pts.map(p => ({ at: p.at, v: p.kg })), target: null, value: last ? trendAt(ws, last.at) ?? last.kg : null, change: x.change, days: x.days, sinceStart: x.sinceStart, startAt: x.startAt };
  }
  const R = RANGES.find(r => r.id === rangeId) || RANGES[1], n = Math.min(366, R.days);
  if (id === 'burn') {
    const pts = arr(S.food?.adapt?.history).filter(h => +h?.tdeeEst > 0 && h.at <= now && h.at >= now - n * DAY).map(h => ({ at: h.at, v: +h.tdeeEst }));
    // Too few check-ins kept: the same estimate, worked out at the end of each past week from what was logged by then (1 Jan 2027).
    if (pts.length < 2 && +o.burn > 0 && o.burnAt) { pts.length = 0; for (let w = Math.min(26, Math.floor(n / 7)); w > 0; w--) { const at = now - w * 7 * DAY, v = +o.burnAt(at); if (v > 0) pts.push({ at, v }); } }
    if (+o.burn > 0) pts.push({ at: now, v: +o.burn });
    return { id, kind: 'line', pts, dots: pts, target: null, value: +o.burn > 0 ? +o.burn : null };
  }
  const water = S.food?.water || {}, by = id === 'water' ? null : foodDays(S, now), t = targetOn(S, dayKey(now), now);
  const target = id === 'water' ? o.waterGoal ?? null : id === 'fibre' ? o.fibreGoal ?? null : t && !t.trackOnly && +t[id] > 0 ? +t[id] : null;
  const read = k => { if (id !== 'water') return dayFigure(S, by, k, id, now); const g = +water[k]; return g > 0 ? { state: k === dayKey(now) ? 'today' : 'full', v: g / 4 } : { state: 'none', v: null }; };
  const days = Array.from({ length: n }, (_, i) => back(now, n - 1 - i)).map(k => ({ key: k, at: noon(k), ...read(k) }));
  const full = days.filter(d => d.state === 'full' && d.v != null), today = days[days.length - 1];
  // A protected day is drawn no higher than its target, as in the week grid; its figure stays true in the average.
  const over = d => target && d.v > target && id !== 'water' && o.noOver?.(d.key);
  let pts = days.map(d => ({ at: d.at, v: over(d) && n <= 31 ? target : d.v, part: d.state === 'part', today: d.state === 'today' })), per = 'day';
  if (n > 31) {
    const size = n > 200 ? 30 : 7; per = n > 200 ? 'month' : 'week'; pts = [];
    for (let end = days.length; end > 0; end -= size) { const g = days.slice(Math.max(0, end - size), end); pts.unshift({ at: g[g.length - 1].at, v: avg(g.filter(d => d.state === 'full' && d.v != null).map(d => d.v)) }); }
  }
  return { id, kind: 'bars', pts, per, target, value: today.v, avg: avg(full.map(d => d.v)), days: full.length };
}

/* ---------- 4. The 30-day squares ---------- */
/** Two rows of 30 squares, oldest first. 'pre' is before they began, so a new member never sees a row of gaps. */
export function habits(S, now = Date.now()) {
  if (eatingHistory(S)) return [];
  const keys = Array.from({ length: 30 }, (_, i) => back(now, 29 - i)), tk = keys[29], by = foodDays(S, now), rows = [];
  const row = (id, label, first, state) => { const cells = keys.map(k => { const s = state(k); return { key: k, state: s === 'none' ? (!first || k < first ? 'pre' : k === tk ? 'today' : 'none') : s }; }); rows.push({ id, label, cells, count: cells.filter(c => c.state === 'full' || c.state === 'part').length }); };
  if (weighHabitOn(S) && shown(S, 'weight')) { const w = new Set(allWeights(S).filter(x => x.at <= now).map(x => dayKey(x.at))); row('weigh', 'Weigh-ins', [...w].sort()[0], k => (w.has(k) ? 'full' : 'none')); }
  const target = k => targetOn(S, k, now)?.kcal ?? null;
  row('food', 'Food', [...by.keys()].sort()[0], k => { const l = by.get(k); if (!l) return 'none'; const s = classifyDay(l, { marked: marked(S.food?.incomplete, k), target: target(k) }).status; return s === 'complete' ? 'full' : s === 'none' || s === 'deleted' ? 'none' : 'part'; });
  return rows;
}

/* ---------- 5. The foods behind a number ---------- */
/** The foods that gave most of one number in the range: [{ name, v, pct }], at most `max`. Shares of what was logged. */
export function topFoods(S, id, rangeId = '1m', { now = Date.now(), max = 5 } = {}) {
  if (!metric(id)?.food || !shown(S, id)) return [];
  const n = Math.min(366, (RANGES.find(r => r.id === rangeId) || RANGES[1]).days), from = back(now, n - 1), g = new Map(); let total = 0;
  for (const e of eatenEntries(S.food?.log || [], now)) {
    if (dayKey(e.at) < from) continue; const v = figure(e, id); if (!(v > 0)) continue;
    const name = (e.ref?.t === 'dish' && N.DISH[e.ref.id]?.name) || e.name || 'Food', k = e.ref ? `${e.ref.t}:${e.ref.id}` : `name:${name}`, x = g.get(k) || { name, v: 0 };
    x.v += v; total += v; g.set(k, x);
  }
  return [...g.values()].sort((a, b) => b.v - a.v).slice(0, max).map(x => ({ name: x.name, v: Math.round(x.v), pct: Math.round(x.v / total * 100) })).filter(x => x.pct >= 1);
}

/* ---------- 6. The short check-in ---------- */
// The usual one since 29 Dec 2026. Someone who chose the full card (prefs.quickCheckin === false) keeps it.
// Only the everyday answers are shortened. Anything about health, an odd week, a likely typo, a phase change or a break
// keeps the full card, and so does any answer the app is holding back for safety (held).
export const QUICK_KINDS = Object.freeze(['progress', 'steady', 'stalled', 'settle', 'slow', 'ahead']);
// A pause where eating less was not offered (too few logged days, or meal amounts not checked) says so in its text: full card.
const cutWithheld = d => ['stalled', 'progress'].includes(d?.kind) && (/won't suggest eating less|suggests eating less only|still need/i.test(d.message || '') || (d.kind === 'stalled' && !arr(d.choices).some(c => c.delta < 0)));
export const quickCheckin = (S, decision, held = false) => S?.prefs?.quickCheckin !== false && !held && !cutWithheld(decision) && QUICK_KINDS.includes(decision?.kind) && !decision?.breakWhy;
