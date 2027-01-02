// Scores the client sees every day (Today) and QK sees for every client (dashboard).
// Each score is 0–100 over the last 7 days (one bad meal or night doesn't swing it), comes with the one thing
// that would raise it most, and is only shown when there's enough data to be fair: no data is grey, never red.
//
// Colours: 75+ green "Strong" · 50–74 amber "Building" · under 50 red "Needs attention".
// Red always comes with one concrete fix, so it pushes in a good way rather than shaming.
//
// Fitness age: one calculation for the whole app, in fitnessage.js (HUNT Study fitness model with every coefficient
// as printed, compared with the HUNT 3 healthy averages by age; sources in SCIENCE.md "Fitness Age"). When the
// client has done the Fitness Age test, the card shows that result (re-scored if they've stopped training).
import { on as noCalOn } from './nocal.js';
import * as N from './nutrition.js';
import * as DIN from './daily-inputs.js';
import { weekReport, dayKey } from './weekly.js';
import { nameFoods } from './food-names.js';
import { newestWaist } from './whtr.js';
import { readiness } from './load.js';
import { strength } from './signals.js';
import * as FA from './fitnessage.js';
import { stepGoal, trainGoal, normKey, keyOf, recordWhy } from './evidence.js';
import { trainedDays, heldLine } from './motivate.js';
import { activityGate, daysLeft } from './activity-gate.js';
import { compWeekStart } from './periods.js';
import { recoveryHealth, recoveryVsUsual, localDate } from './lg-core.js'; // QK decision 22 Dec 2026
import { isEstimate } from './readyone.js';

const DAY = 864e5;
const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
const r0 = Math.round;
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;

export function band(score) {
  if (score == null) return { id: 'none', label: 'Not enough data yet' };
  return score >= 75 ? { id: 'good', label: 'Strong' } : score >= 50 ? { id: 'mid', label: 'Building' } : { id: 'low', label: 'Needs attention' };
}
const out = (score, why, fix, extra = {}) => ({ score: score == null ? null : r0(clamp(score)), band: band(score == null ? null : clamp(score)), why, fix, ...extra });

/** Nutrition: calories near target, protein, veg and fruit, and logging, over the last 7 days.
 *  From the first logged meal there is an early score (QK asked twice, 2026-12-13: "I added my calories and there's
 *  still no score"); it is labelled early until 3 days are logged. A diet plan is a target, not food eaten. */
export function nutritionScore(S, now = Date.now()) {
  const p = S.profile || {}, t = N.targets(p), log = S.food?.log || [];
  // Days marked "I didn't log everything" never count (same rule as the weekly report): a half-logged day is not a low day.
  const inc = S.food?.incomplete || {}, dk = dayKey;
  const days = Array.from({ length: 7 }, (_, i) => now - i * DAY).filter(t => !inc[dk(t)]).map(t => N.dayTotals(log, t, now)).filter(d => d.items.length >= 1);
  if (!t) return out(null, 'Add your weight, height and age to see this.', 'Finish your profile first.');
  if (!days.length) return out(null, 'Log your first meal today to see this. Your diet plan sets the target; the score comes from what you log as eaten.', 'Snap, say or search a meal on Nutrition.');
  const early = days.length < 3;
  // 26 Dec 2026 (audit J06): while calories are only tracked (pregnancy, breastfeeding, recovery after a birth; js/nutrition.js
  // trackOnly) there is no calorie target to score against or coach towards. Hiding calorie numbers by choice is different:
  // the plan still stands, so it is still scored, without the number in the tip. A day with a food whose calories or
  // protein are unknown is left out of that part (audit J12): the known part is not the day's figure.
  const calDays = t.trackOnly ? [] : days.filter(d => !d.unknown), proDays = t.protein == null ? [] : days.filter(d => !d.unknownProtein);
  const cal = calDays.length ? mean(calDays.map(d => clamp(100 - Math.abs(d.kcal - t.kcal) / t.kcal * 200))) : null;
  // 25 Dec 2026: with the protein target withheld (kidney: js/nutrition-targets.js renalHold) protein is left out of the
  // score, not counted as met or missed; the other parts keep their own proportion.
  const pro = proDays.length ? clamp(mean(proDays.map(d => d.protein)) / t.protein * 100) : null;
  const rep = weekReport({ food: S.food, log, profile: p, now, weights: [], sessions: S.sessions || [], opportunities: S.opportunities, incomplete: inc });
  const veg = clamp((rep.avg?.vegFruit || 0) / 400 * 100), logged = days.length / 7 * 100;
  // 22 Dec 2026 (QK one-phone brief §2: "missing data must never become … a penalty"): days that were not logged no
  // longer lower the score. Logging used to be 15% of it (days logged ÷ 7), so one well-logged day scored lower than the
  // food itself deserved. The score is now the food on the days that WERE logged, with the same three weights in the same
  // proportion as before (0.35 : 0.30 : 0.20, scaled to add up to 1; no new weighting). How many days were logged is
  // shown beside it as coverage, and still appears as a tip.
  const parts = { ...(cal == null ? {} : { calories: cal }), ...(pro == null ? {} : { protein: pro }), vegFruit: veg };
  const BASE = { calories: 0.35, protein: 0.30, vegFruit: 0.20 }, all = Object.keys(parts).reduce((a, k) => a + BASE[k], 0);
  const W = Object.fromEntries(Object.keys(parts).map(k => [k, BASE[k] / all]));
  const score = Object.keys(W).reduce((s, k) => s + W[k] * parts[k], 0);
  const FIX = {
    calories: noCalOn(S) ? 'Keep to your diet plan\'s amounts.' : `Stay close to ${t.kcal.toLocaleString()} kcal: your diet plan's amounts get you there.`,
    protein: `Add a protein to each meal (${nameFoods(S, [['eggs', 'egg'], ['chicken', 'chicken'], ['dahi', 'dairy'], ['daal']])}): your target is ${t.protein} g a day.`,
    vegFruit: 'Add salad or a fruit to two meals a day (400 g of veg and fruit).',
    logging: 'Log every day this week: one photo per meal is enough.',
  };
  const lowest = Object.entries(parts).sort((a, b) => a[1] - b[1])[0];
  // The tip: the weakest food part; when the food is on target (75+) and days are missing, the tip is to log more days.
  const low = lowest[1] >= 75 && days.length < 7 ? 'logging' : lowest[0];
  return out(score, `${early ? `Early score from ${days.length} day${days.length === 1 ? '' : 's'}; it settles after 3 logged days and updates as you log the rest of today. ` : ''}Each part is out of 100: ${cal == null ? '' : `calories ${r0(cal)}, `}${pro == null ? '' : `protein ${r0(pro)}, `}veg and fruit ${r0(veg)}. From ${days.length} of the last 7 days logged; days not logged are left out, not counted against you.`, FIX[low], { parts, early, coverage: { logged: days.length, of: 7 }, logging: logged });
}

/** Recovery: the one-tap morning card (sleep, tiredness, stress, soreness), last 7 days. Needs 3 mornings. */
/**
 * Recovery (weekly). QK decision 22 Dec 2026, replacing the earlier version (which counted one-tap answers, compared each
 * day with the person's earlier days and took 8 off for under 6.5 h sleep):
 *  - only FULL check-ins count (all four questions answered); a one-tap still shapes today's plan, never this number;
 *  - the same formula as Longevity's Recovery Health (js/lg-core.js recoveryHealth): 3+ full days in the last 7;
 *  - "compared with your usual week" is a separate line, not folded into the number;
 *  - sleep is shown on its own line, never subtracted.
 */
export function recoveryScore(S, now = Date.now()) {
  const tz = S.profile?.tz || Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Karachi', today = localDate(now, tz);
  const list = (S.readiness || []).filter(r => r.at <= now);
  const r = recoveryHealth(list, { today, tz, isEstimate });
  const sleep = DIN.sleepRecent(S, { now, days: 7 }).avg;
  const sleepLine = sleep != null ? `About ${sleep.toFixed(1)} h sleep a night.` : null;
  if (r.status !== 'ready') {
    const have = r.coverage?.have || 0;
    return out(null, `${have} of 3 full check-ins this week. Answer all four morning questions on 3 days to see this.`, 'Answer all four morning questions: it takes four taps.', { sleep: sleepLine, fullDays: have });
  }
  const vs = recoveryVsUsual(list, { today, tz, isEstimate });
  const fix = sleep != null && sleep < 7 ? `Aim for 7–8 hours: you've averaged ${sleep.toFixed(1)}. A fixed bedtime helps most.`
    : list.filter(x => now - x.at <= 7 * DAY && (x.stress ?? 0) >= 5).length >= 3 ? 'Stress is high this week: a 5-minute Sukoon breathing session before bed helps.'
      : 'Keep your sleep regular and take your rest days.';
  return out(r.value, `${r.coverage.have} full check-ins this week${vs ? `. ${vs.label}` : ''}.`, fix, { sleep: sleepLine, vsUsual: vs?.id || null, fullDays: r.coverage.have });
}

/** Activity: daily steps against the step goal. Needs 3 days of steps. */
export function activityScore(S, now = Date.now()) {
  // One step goal for Home and the leaderboard (js/evidence.js stepGoal, 15 Dec 2026). 0 = steps are not their goal.
  const sg = stepGoal(S);
  if (!sg.eligible) return out(null, 'Steps are not one of your goals, so there is no Activity score.', 'Change it under your profile if that changes.');
  const st = {}; for (const [k, n] of Object.entries(S.food?.steps || {})) { const key = normKey(k); if (key) st[key] = Math.max(st[key] || 0, +n || 0); }
  const keys = Array.from({ length: 7 }, (_, i) => dayKey(now - i * DAY));
  const v = keys.map(k => +st[k]).filter(n => n > 0 && n <= 100000);
  if (v.length < 3) return out(null, 'Needs 3 days of steps. In the Shred app they come in by themselves from Apple Health or Health Connect.', 'Use the Shred app on your phone, and allow it to read your steps.');
  // The check-in's step goal once set; until then 8,000 a day (around where the health benefit of steps levels off
  // for most adults, Paluch et al., Lancet Public Health 2022), not what they already walk.
  const avg = mean(v), goal = sg.goal;
  return out(avg / goal * 100, `About ${r0(avg).toLocaleString()} steps a day; goal ${goal.toLocaleString()}.`, avg >= goal ? 'Keep it up: a 10-minute walk after meals holds it there.' : `Walk ${r0((goal - avg) / 100) * 100} more steps a day: a 10–15 minute walk after lunch and dinner.`);
}

/** Workout: training days vs plan, form quality, strength trend. Shown once they've trained in the app. */
export function workoutScore(S, now = Date.now()) {
  // 27 Dec 2026 (client retention brief, phase 2): the same training days as Home's week (js/motivate.js trainedDays).
  // It counted raw sets, so an aborted, warm-up, deleted or safety-stopped one was a training day here.
  const sessions = (S.sessions || []).filter(s => recordWhy('set', s, now) === null);
  const checkins = S.checkins || [];
  if (!sessions.length && !checkins.length) return out(null, 'Do your first workout in the app to see this.', 'Start today\'s workout on Today.');
  const goal = trainGoal(S).perWeek || 3; // the plan's days first (js/evidence.js trainGoal, 15 Dec 2026)
  const from = new Date(now); from.setHours(0, 0, 0, 0); from.setDate(from.getDate() - 6); // today and the six days before
  const days = trainedDays(S, now, { from: from.getTime() }).filter(t => t >= from.getTime()).length;
  const recent = sessions.filter(s => s.at > now - 14 * DAY && s.reps);
  const reps = recent.reduce((a, s) => a + s.reps, 0), good = recent.reduce((a, s) => a + Math.min(s.good ?? s.reps, s.reps), 0);
  const form = reps ? good / reps * 100 : null;
  const st = strength(S, now).change, str = st == null ? null : clamp(100 + st * 10);
  const cons = clamp(days / goal * 100);
  // 22 Dec 2026 (QK one-phone brief §2: missing data must never become "a normal finding"): a part with no data is left
  // out and the others keep their relative weights (0.50 : 0.25 : 0.25). Before, a missing strength trend was scored as
  // 75 and missing rep quality as the consistency figure: numbers nobody had measured.
  const have = [[0.5, cons], [0.25, form], [0.25, str]].filter(([, v]) => v != null), wsum = have.reduce((a, [w]) => a + w, 0);
  const score = have.reduce((a, [w, v]) => a + w * v, 0) / wsum;
  // 18 Dec 2026 (V300 audit, Phase 1): never more days than are left in this week (today, if not trained yet, to Sunday).
  const need = Math.min(goal - days, daysLeft(compWeekStart(now), now, { todayDone: sessions.some(s => s.at <= now && keyOf(s.at) === keyOf(now)) }));
  const fix = days < goal && need > 0 ? `Train ${need} more day${need > 1 ? 's' : ''} this week: even a 20-minute session counts.`
    : form != null && form < 80 ? 'Slow down your reps and follow the camera\'s form cues: clean reps build more.'
      : str != null && st < 0 ? 'Lifts are dipping: sleep, eat your protein, and take a lighter week if you need it.' : 'Great consistency. Add a little weight when the camera says your reps are clean.';
  return out(score, `${days} of ${goal} training days${form != null ? `, ${r0(form)}% clean reps` : ''}${st != null ? `, strength ${st > 0 ? '+' : ''}${st}%` : ''}.`, fix);
}

/** Inputs for fitness age: latest waist (cm) and resting heart rate (median of the last 30 days' readings). */
export function fitnessInputs(S, now = Date.now()) {
  const waist = newestWaist(S, now)?.cm ?? (+S.profile?.waistCm || null); // the newest tape reading, wherever it was typed (1 Jan 2027)
  const hr = (S.vitals || []).filter(v => v.bpm > 30 && v.bpm < 120 && v.at > now - 30 * DAY && (v.kind === 'hr' || v.kind === 'hrv')).map(v => v.bpm).sort((a, b) => a - b);
  const rhr = hr.length ? hr[hr.length >> 1] : (+S.profile?.restingHr || null);
  const sessions = (S.sessions || []).filter(s => !s.demo && s.at > now - 28 * DAY);
  const perWeek = sessions.length ? new Set(sessions.map(s => dayKey(s.at))).size / 4 : (S.plan?.days?.length || 0) * 0.5;
  return { age: +S.profile?.age || null, sex: S.profile?.sex === 'female' ? 'female' : 'male', waist: waist ? +waist : null, rhr, perWeek };
}

/** Fitness age from the card's inputs. Returns { age, vo2, actualAge, diff } or { missing: [...] }.
 *  Active = meets the 150-minute guideline (training days a week × session minutes). */
export function fitnessAge({ age, sex, waist, rhr, perWeek = 0, minutes = 50 }) {
  const missing = [!age && 'age', !waist && 'waist', !rhr && 'resting heart rate'].filter(Boolean);
  if (missing.length) return { missing };
  const r = FA.fitnessAge({ sex, age, waistCm: waist, rhr, active: perWeek * minutes >= 150 });
  if (!r) return { missing: ['waist', 'resting heart rate'] }; // outside realistic ranges: ask them to re-measure
  return { age: r.fitnessAge, vo2: r.vo2, actualAge: r0(age), diff: r.diff };
}
/** Do not let the rolling score replace a dated assessment, even after 60 days. */
function tested(S, now) {
  const live = FA.liveFitAge(FA.visibleTests(S,now), S.sessions || [], now);
  return live ? { age: live.fitnessAge, vo2: live.vo2, actualAge: live.age, diff: live.fitnessAge - live.age, tested: true, ...FA.memberGroup(live), at: live.at, needsUpdate: live.needsUpdate } : null;
}

/** Everything for the Today card and the coach. */
export function allScores(S, now = Date.now()) {
  const nutrition = nutritionScore(S, now), recovery = recoveryScore(S, now);
  let activity = activityScore(S, now), workout = workoutScore(S, now);
  // 18 Dec 2026 (V300 audit, Phase 1): the advice line obeys the one activity decision (js/activity-gate.js). While it
  // restricts today, no "walk more" or "train more" advice; the scores themselves (the facts) are unchanged.
  const gate = activityGate(S, { now });
  // 28 Dec 2026: and none for someone who may not be invited at all (js/motivate.js returnHold), such as while waiting for a person.
  const held = heldLine(S, now, { gate });
  if (!gate.steps || held) activity = { ...activity, fix: held || gate.text };
  if (held) workout = { ...workout, fix: held };
  const W = { nutrition: 0.3, workout: 0.25, recovery: 0.25, activity: 0.2 };
  const have = Object.entries({ nutrition, recovery, activity, workout }).filter(([, v]) => v.score != null);
  const healthVal = have.length >= 2 ? have.reduce((a, [k, v]) => a + W[k] * v.score, 0) / have.reduce((a, [k]) => a + W[k], 0) : null;
  const weakest = have.sort((a, b) => a[1].score - b[1].score)[0];
  const health = out(healthVal, have.length >= 2 ? `From your ${have.map(([k]) => k).join(', ')} scores.` : 'Two of the scores below give you a health score.',
    weakest ? weakest[1].fix : 'Log your meals and answer the morning card for a few days.', { weakest: weakest?.[0] || null });
  const fit = S.prefs?.hideFitnessAge ? { hidden:true, missing:[] } : tested(S, now) || { missing: ['confirmed Fitness Age inputs'] };
  return { health, nutrition, recovery, activity, workout, fitness: fit };
}

/** Compact version for sync to the coach dashboard. */
export const scoreSummary = s => ({
  health: s.health.score, nutrition: s.nutrition.score, recovery: s.recovery.score, activity: s.activity.score, workout: s.workout.score,
  fitnessAge: s.fitness.age ?? null, fitnessAgeAt: s.fitness.at ?? null, age: s.fitness.actualAge ?? null,
});
