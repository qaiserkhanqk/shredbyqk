// Diet phases and diet breaks: the app knows which phase a client is in (cut, diet break, maintenance, gain), how long
// they've been cutting, and when a diet break would help. It learns from each client's own breaks. Pure logic, no DOM.
//
// What the evidence says (and what we do with it):
// - A diet break is 1–2 weeks eating at estimated MAINTENANCE (not a free-for-all), protein and training unchanged.
// - MATADOR (Byrne 2018, men with obesity): 2 weeks cutting / 2 weeks at maintenance lost more fat than a continuous
//   cut over the same 16 weeks of dieting, and kept more off 6 months later. Small trial.
// - ICECAP (Peos 2021, resistance-trained): 1-week breaks every 3 weeks gave the SAME fat loss and muscle as cutting
//   straight through, but less hunger and irritability after the breaks. So the main win is adherence and how you feel.
// - Dr Layne Norton: breaks aren't magic for metabolism; their value is psychological and for adherence; don't need one
//   while losing steadily and feeling fine; use one when energy, hunger, sleep, training or motivation slide, or plan one
//   (e.g. around a trip). Leaner dieters need them more often. Eat at maintenance: "no more, no less".
// - Expect the scale to rise 0.5–1.5 kg in the break (water and glycogen from more carbs and salt, ~0.6 kg in the
//   1-week break study), not fat. We say this BEFORE the break so nobody panics.
// So: QK suggests a break when a client has cut long enough AND their own signals say they're running down, or plans
// them on a schedule if the client prefers; leaner clients get them sooner; and each break's outcome tunes the next.

import { eatenEntries } from './fooddays.js'; // the one list of food eaten (26 Dec 2026, audit J11)
import * as N from './nutrition.js';

const DAY = 864e5, WEEK = 7 * DAY;
const r1 = v => Math.round(v * 10) / 10;

/** Weight for height from the profile (null when height or weight is missing). 23 Dec 2026: an internal step for
 * diet-break timing only, never shown or named to the member. Its lines (21/22 and 27) have no waist-to-height
 * counterpart with a source, so this timing rule stays on weight for height: docs/clinical-review/body-measure.md. */
export function massForHeight(p = {}) { const h = +p.heightCm / 100, w = +p.weightKg; return h > 1 && w > 25 ? w / (h * h) : null; }

/** The starting interval between breaks, in weeks of cutting: leaner clients sooner (Norton/Trexler), heavier later. */
export function defaultInterval(p = {}) {
  const b = massForHeight(p); if (b == null) return 10;
  const lean = p.sex === 'female' ? b < 21 : b < 22;
  return lean ? 6 : b < 27 ? 8 : 12;
}
/** The interval this client is on now: their learned one, else the default. 6–16 weeks. */
export const intervalOf = (p, A = {}) => Math.max(6, Math.min(16, A.breakEvery || defaultInterval(p)));

/** Active diet break on the profile, or null. */
export function activeBreak(p = {}, now = Date.now()) {
  const b = p.dietBreak; return b && b.start <= now && now < b.end ? b : null;
}

/**
 * When this cutting block began: set when the goal turns to "lose" or a break ends; otherwise inferred from the first
 * check-in or weigh-in, so clients who were already cutting before this feature aren't treated as day one.
 */
export function cutStartOf(A = {}, weights = [], now = Date.now()) {
  if (A.cutStart) return A.cutStart;
  const first = Math.min(...(A.history || []).map(h => h.at), ...weights.map(w => w.at), now);
  // Old weigh-ins may be from before the cut (maintaining, a bulk): count at most 6 weeks back, so an existing cutter
  // builds up to a suggestion from their own signals instead of getting one on day one.
  return Number.isFinite(first) ? Math.max(first, now - 6 * WEEK) : now;
}
/** Weeks cutting since the block began (breaks start a new block, so this never counts them). */
export const weeksCutting = (A, weights, now = Date.now()) => Math.max(0, (now - cutStartOf(A, weights, now)) / WEEK);

/** Calories are being stepped up after a cut (js/adapt.js stepUp). */
export const steppingUp = (A = {}) => !!A?.stepUp && !A.stepUp.done;
/** The phase in one word for the client and the coach. */
export function phaseOf(p = {}, A = {}, weights = [], now = Date.now()) {
  const b = activeBreak(p, now);
  if (b) return { id: 'break', label: 'Diet break', day: Math.floor((now - b.start) / DAY) + 1, days: Math.round((b.end - b.start) / DAY), kcal: b.kcal };
  const g = N.dietGoal(p);
  if (g === 'lose' && steppingUp(A)) return { id: 'reverse', label: 'Stepping up' };
  if (g === 'lose') return { id: 'cut', label: 'Cutting', weeks: Math.floor(weeksCutting(A, weights, now)) };
  if (g === 'maintain' && A.hold) return { id: 'maintain', label: 'Holding', weeks: Math.floor((now - A.hold.since) / WEEK), of: A.hold.weeks };
  return { id: g === 'gain' ? 'gain' : 'maintain', label: g === 'gain' ? 'Building' : 'Maintaining' };
}

/**
 * What the food log says about the cut, week by week (most recent `weeks` full weeks, ending yesterday).
 * A week is "known" when 4+ days are logged (600+ kcal) including at least one of Fri–Sun; a known week is a real cut
 * week when its estimated average is at least 10% under maintenance (Mon–Thu and Fri–Sun averages weighted 4:3, so a
 * light weekday log can't hide heavy weekends). `cancels`: weekdays are in a deficit but the weekends erase it, over 2+
 * known weeks — a weekend pattern to fix, not a body that needs a break (it already gets a refeed every week).
 * Unknown weeks (not enough logged) are given the benefit of the doubt and still count as cutting.
 */
export function weekPattern(log = [], maintenance, now = Date.now(), weeks = 4) {
  if (!(maintenance > 0)) return null;
  const end = new Date(now); end.setHours(0, 0, 0, 0);
  const day = {};
  for (const e of eatenEntries(log, now)) { const t = new Date(e.at); if (t >= end) continue; const k = t.toDateString(); day[k] = (day[k] || 0) + (+e.kcal || 0); }
  const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null, line = 0.9 * maintenance;
  const out = [], allWd = [], allWe = [];
  for (let w = 0; w < weeks; w++) {
    const wd = [], we = [];
    for (let d = 1; d <= 7; d++) {
      const t = new Date(end); t.setDate(t.getDate() - w * 7 - d);
      const k = day[t.toDateString()]; if (!(k >= 600)) continue;
      ([0, 5, 6].includes(t.getDay()) ? we : wd).push(k);
    }
    const known = wd.length + we.length >= 4 && we.length >= 1;
    const a = known ? (wd.length ? (4 * avg(wd) + 3 * avg(we)) / 7 : avg(we)) : null;
    out.push({ known, real: known ? a <= line : null, avg: a == null ? null : Math.round(a), weekday: wd.length ? Math.round(avg(wd)) : null, weekend: Math.round(avg(we) || 0) || null });
    if (known) { allWd.push(...wd); allWe.push(...we); }
  }
  const knownWeeks = out.filter(w => w.known).length, notCut = out.filter(w => w.known && !w.real).length;
  const wd = avg(allWd), we = avg(allWe), all = wd != null && we != null ? (4 * wd + 3 * we) / 7 : null;
  const cancels = knownWeeks >= 2 && wd != null && we != null && wd <= line && all > line && we - wd >= 400;
  return { weeks: out, knownWeeks, notCut, weekday: wd == null ? null : Math.round(wd), weekend: we == null ? null : Math.round(we), avg: all == null ? null : Math.round(all), maintenance: Math.round(maintenance), cancels };
}
/** The weekend fix QK offers: move calories to Sat and Sun from the rest of the week, same weekly total (js/foodplus.js bigger-meal days). */
export function weekendShift(pat) {
  const gap = pat ? pat.weekend - pat.weekday : 0;
  return { days: [6, 0], extra: gap >= 800 ? 500 : 300 };
}

/**
 * Should QK suggest a diet break now?
 * o: { profile, adapt, weights, signals (js/signals.js readSignals), trendPct (% body weight per week, negative = losing),
 *      rehab, ramadan, now }
 *      pattern (weekPattern over the cut, optional)
 * Returns { due, why, weeks (length), kcal, interval } — due false with a reason when not; why 'weekends' carries
 * { weekend: { weekday, weekend, avg, maintenance, shift }, snoozed } for the weekend card.
 */
export function breakAdvice(o) {
  const p = o.profile || {}, A = o.adapt || {}, now = o.now ?? Date.now(), mode = p.breakMode || 'auto';
  const no = why => ({ due: false, why });
  if (mode === 'off') return no('off');
  if (N.effectiveGoal(p, now) !== 'lose') return no('not cutting'); // includes a held cut (under 18, pregnant, underweight)
  if (o.rehab) return no('rehab'); // the physio sets food and training while healing
  if (steppingUp(A)) return no('stepping up'); // already eating more each week
  if (activeBreak(p, now)) return no('on a break');
  if (o.ramadan) return no('ramadan');
  if (A.breakSnoozeUntil && now < A.breakSnoozeUntil) return no('snoozed');
  const cal = weeksCutting(A, o.weights || [], now), every = intervalOf(p, A);
  if (cal < 4) return no('too early');
  // Weekends that cancel the week's deficit: no break (they get a refeed every week); offer the weekend fix instead.
  const pat = o.pattern || null;
  if (pat?.cancels) return { due: false, why: 'weekends', weekend: { weekday: pat.weekday, weekend: pat.weekend, avg: pat.avg, maintenance: pat.maintenance, shift: weekendShift(pat) },
    snoozed: !!(A.weekendSnoozeUntil && now < A.weekendSnoozeUntil) };
  // Only real cut weeks count: a logged week that ended at maintenance or above wasn't a week of dieting.
  const wk = Math.max(0, cal - (pat?.notCut || 0)), length = wk >= 12 || (massForHeight(p) || 0) >= 27 ? 2 : 1;
  if (wk < 4) return no('too early');
  const s = o.signals || {}, pct = o.trendPct;
  // Gaining on a cut is a logging/adherence question first (js/adapt.js "The scale went up"), not a break.
  if (pct != null && pct > 0.25) return no('gaining');
  const tired = [];
  if (s.wellbeing?.poor) tired.push(s.wellbeing.sleepH != null && s.wellbeing.sleepH < 6 ? 'short sleep' : 'rough mornings');
  if (s.strength?.change != null && s.strength.change <= -5) tired.push('lifts dipping');
  if (pct != null && pct > -0.15 && (s.engagement?.foodDays14 ?? 0) >= 8) tired.push('weight stalled while logging well');
  if (s.engagement?.foodDays14 != null && A.prevFoodDays14 != null && s.engagement.foodDays14 <= A.prevFoodDays14 - 4) tired.push('logging dropping off');
  // Two hungry answers in a row on the weekly question (js/heavier.js). Less hunger is the clearest thing breaks do (Peos 2021).
  { const h = (o.hunger || []).filter(x => x.at > now - 21 * DAY).slice(-2); if (h.length === 2 && h.every(x => x.level >= 4)) tired.push('very hungry'); }
  const kcal = breakKcal(p, o.maintenance); if (!kcal) return no('no targets');
  const go = (why) => ({ due: true, why, signs: tired, weeks: length, interval: every, kcal, weeksCut: Math.floor(wk) });
  if (mode === 'planned') return wk >= every ? go(`${Math.floor(wk)} weeks of cutting (your plan: a break every ${every})`) : no(`planned in ${Math.ceil(every - wk)} weeks`);
  // QK suggests: signals after enough weeks, or a long unbroken cut even if it still feels fine.
  if (wk >= every - 2 && tired.length >= (wk >= every ? 1 : 2)) return go(`${Math.floor(wk)} weeks of cutting, and ${tired.join(', ')}`);
  if (tired.length >= 3) return go(`${Math.floor(wk)} weeks of cutting, and ${tired.join(', ')}`); // three signs at once do not wait for the interval [J]
  // 26 Dec 2026: Home used its own 12-week line and this one used the interval plus 4. Now one line for both [J].
  if (wk >= Math.max(every, Math.min(every + 4, 12))) return go(`${Math.floor(wk)} weeks of cutting without a break`);
  return no(tired.length ? `watching: ${tired.join(', ')}` : 'losing steadily, feeling fine');
}

/**
 * Maintenance calories for the break: the real maintenance read from the client's logs and scale when the weekly report
 * has it, else the formula's maintenance carrying the same check-in adjustment the cut had (adaptation included).
 * Never less than 150 kcal above the cut target.
 */
export function breakKcal(p, maintenance = null) {
  const m = N.maintenance(p), t = N.targets({ ...p, dietBreak: null });
  let k = maintenance > 1000 ? maintenance : m ? m.tdee + (+p.kcalAdjust || 0) : null;
  if (t?.kcal) k = Math.max(k || 0, t.kcal + 150);
  return k ? Math.round(k / 10) * 10 : null;
}

/** Start a break: profile.dietBreak drives the calorie target (js/nutrition.js targets). Records the "before" picture. */
export function startBreak({ profile, adapt, weeks = 2, kcal, before = {}, now = Date.now() }) {
  const days = Math.max(7, Math.min(14, Math.round(weeks * 7)));
  profile.dietBreak = { start: now, end: now + days * DAY, kcal, cutKcal: before.cutKcal ?? null };
  (adapt.breaks ||= []).push({ start: now, end: now + days * DAY, weeksCut: before.weeksCut ?? null, before: { lossPct: before.lossPct ?? null, foodDays14: before.foodDays14 ?? null, strength: before.strength ?? null, poor: !!before.poor } });
  if (adapt.breaks.length > 30) adapt.breaks.splice(0, adapt.breaks.length - 30);
  return profile.dietBreak;
}

/** End a break (on schedule or early): a new cutting block starts now; the calorie target returns to the cut. */
export function endBreak({ profile, adapt, now = Date.now() }) {
  const b = profile.dietBreak; if (!b) return null;
  const last = (adapt.breaks || [])[adapt.breaks.length - 1];
  if (last && !last.endedAt) { last.endedAt = now; last.early = now < b.end - DAY; }
  profile.dietBreak = null; adapt.cutStart = now; adapt.breakSnoozeUntil = null; adapt.lastBreakEnd = now;
  return b;
}

/**
 * A break started from the Home card was saved as { from, until } and nothing in Food knew it: the weekly check-in read the
 * water weight as fat and offered less food mid-break (found 26 Dec 2026). Every break is now one record with both shapes.
 * This also repairs a break already running on a phone. Returns true when it changed something.
 */
export function joinHomeBreak({ profile, adapt, kcal = null, before = {} }) {
  const b = profile?.dietBreak; if (!b || b.start != null || !(+b.from > 0) || !(+b.until > +b.from)) return false;
  Object.assign(b, { start: +b.from, end: +b.until, kcal: b.kcal ?? kcal, cutKcal: b.cutKcal ?? before.cutKcal ?? null });
  if (!(adapt.breaks ||= []).some(x => x.start === b.start)) adapt.breaks.push({ start: b.start, end: b.end, weeksCut: before.weeksCut ?? null, before: { lossPct: before.lossPct ?? null, foodDays14: before.foodDays14 ?? null, strength: before.strength ?? null, poor: !!before.poor } });
  return true;
}

/** Called on every render: ends a break whose time is up. Returns 'ended' when it just ended. */
export function tick({ profile, adapt, weights = [], now = Date.now() }) {
  if (profile.dietBreak && now >= profile.dietBreak.end) { endBreak({ profile, adapt, now: profile.dietBreak.end }); return 'ended'; }
  // Pin the start of the current cut: inferred from the first check-in or weigh-in for clients already cutting.
  if (N.dietGoal(profile) === 'lose' && !adapt.cutStart) adapt.cutStart = cutStartOf(adapt, weights, now);
  return null;
}

/**
 * Learning: three or more weeks after a break, compare how the client did with how they were doing before it.
 * Helped (loss resumed or faster, logging up, lifts recovered) → breaks come a week sooner next time; no difference →
 * two weeks later (fewer interruptions). The interval stays 6–16 weeks.
 * after: { lossPct, foodDays14, strength } now. Returns the outcome or null if it's too soon / already learned.
 */
export function learn({ profile, adapt, after = {}, now = Date.now() }) {
  const last = (adapt.breaks || []).filter(b => b.endedAt && !b.outcome).pop();
  if (!last || now - last.endedAt < 21 * DAY) return null;
  const b = last.before || {}, better = [];
  if (after.lossPct != null && b.lossPct != null && after.lossPct <= b.lossPct - 0.1) better.push('loss picked up');
  if (after.foodDays14 != null && b.foodDays14 != null && after.foodDays14 >= b.foodDays14 + 2) better.push('logging improved');
  if (after.strength != null && b.strength != null && after.strength >= b.strength + 3) better.push('lifts recovered');
  const was = intervalOf(profile, adapt), helped = better.length > 0;
  adapt.breakEvery = Math.max(6, Math.min(16, was + (helped ? -1 : 2)));
  last.outcome = { helped, better, at: now, interval: adapt.breakEvery };
  return last.outcome;
}

/** The check-in while on a break: nothing changes; the scale rising a little is expected. */
export function breakCheckin(p, now = Date.now()) {
  const b = activeBreak(p, now); if (!b) return null;
  const day = Math.floor((now - b.start) / DAY) + 1, days = Math.round((b.end - b.start) / DAY);
  return { kind: 'on-break', title: `Diet break, day ${day} of ${days}`, change: null,
    message: `Keep eating about ${b.kcal ? b.kcal.toLocaleString('en') + ' kcal' : 'your maintenance'} a day, with the same protein and training. If the scale is up 0.5–1.5 kg, that's water and glycogen from the extra carbs, not fat: it drops in the first week back on the cut. QK won't change anything until the break ends.`,
    choices: [{ id: 'keep', label: 'OK' }] };
}

const andList = xs => xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;
/** Weigh-ins from a break and the week after it carry water and glycogen, not fat: trends skip them. */
export function trendWeights(weights = [], A = {}, p = {}) {
  const wins = [...(A.breaks || []).map(b => [b.start, (b.endedAt || b.end) + 7 * DAY]), ...(p.dietBreak ? [[p.dietBreak.start, p.dietBreak.end + 7 * DAY]] : [])];
  return weights.filter(w => !wins.some(([a, b]) => w.at >= a && w.at < b));
}
/** Adds "Take a diet break" to a check-in when one is due (first choice), with the reason in plain words. */
export function withBreak(decision, adv) {
  if (!decision || !adv?.due || ['check', 'weigh', 'more', 'on-break', 'ramadan', 'cycle', 'gaining', 'goal-reached', 'stepup', 'stepup-hold', 'stepup-done', 'phase'].includes(decision.kind)) return decision;
  const label = `Take a ${adv.weeks}-week diet break${adv.kcal ? ` (about ${adv.kcal.toLocaleString('en')} kcal a day)` : ''}`;
  return { ...decision, breakWhy: adv.why,
    message: `${decision.message} You've been cutting ${adv.weeksCut} weeks${adv.signs?.length ? ` and QK noticed ${andList(adv.signs)}` : ''}: a ${adv.weeks}-week break at maintenance is a good time to reset hunger and energy, then cut again.`,
    choices: [{ id: 'break', label, weeks: adv.weeks, kcal: adv.kcal }, ...decision.choices] };
}

export const BREAK_WHY = 'A diet break is 1–2 weeks eating at maintenance with the same protein and training. In studies breaks didn\'t cost muscle or slow fat loss, and people felt less hungry and irritable afterwards (Peos 2021); in one trial alternating 2 weeks on and 2 off lost more fat (Byrne 2018). The scale usually rises 0.5–1.5 kg in the break: water and glycogen, not fat.';
