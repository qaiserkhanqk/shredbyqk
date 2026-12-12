import { visibleTests } from './fitnessage.js';
// Weekly health score for the leaderboard (0–100). Fair across ages and fitness levels: Fitness Age is scored
// against your own age, recovery against your own baseline, and most points come from showing up and logging.
// Pure, unit tested. How it's scored: SCIENCE.md "Leaderboard".
const DAY = 864e5;
const dayKey = t => new Date(t).toDateString();

/** Monday 00:00 (local) of the week containing t, and its YYYY-MM-DD key. */
export function weekStart(t = Date.now()) { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); }
export const weekKey = t => { const d = new Date(weekStart(t)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// 2026-11-28 (product owner: "all the markers"): food and steps added; training 35 → 30, Fitness Age 20 → 10,
// recovery/sleep/mind 15 → 10 each. Still 100.
export const MAX = { train: 30, food: 20, steps: 10, fitness: 10, recovery: 10, sleep: 10, mind: 10 };
// A food day (following the plan): at least 2 meals logged, calories within ±10% of the target and protein at 80%+
// of it (or 2+ meals when no target is set yet).
// A steps day: the day's steps reached the step goal (S.profile.stepGoal, else 7,500: the 'somewhat active' band).
const FOOD_DAYS = 5, STEP_DAYS = 5;

import { dayTotals, targets } from './nutrition.js';
/** Planned training days a week: the plan, else the program, else 4. */
const target = S => Math.max(2, Math.min(6, S.plan?.days?.length || S.program?.days || 4));

/**
 * Score for the week starting at ws (default this week). Returns { score, parts, tips }.
 * - train (35): training days (logged sets or classes) ÷ planned days, capped at 1.
 * - fitness (20): latest Fitness Age vs real age, 10 years younger = 20, 10 years older = 0. Retest monthly to keep it.
 * - recovery (15), sleep (15), mind (15): the morning check (Hooper 1–7 scale: 1 best) scored for quality, times how
 *   many days you checked in (5 days = full). Calm sessions add to mind.
 */
export function weekScore(S, ws = weekStart(), now = Date.now()) {
  const we = ws + 7 * DAY, inWeek = t => t >= ws && t < Math.min(we, now + 1);
  const trainDays = new Set([...(S.sessions || []).filter(s => !s.demo && inWeek(s.at)), ...(S.classes || []).filter(c => inWeek(c.at))].map(s => dayKey(s.at))).size;
  const parts = { train: Math.round(MAX.train * Math.min(1, trainDays / target(S))) };

  const fa = visibleTests(S, Math.min(now,we-1)).at(-1);
  const faFresh = fa && we - fa.at < 45 * DAY;
  parts.fitness = faFresh ? Math.round(Math.max(0, Math.min(MAX.fitness, MAX.fitness * (10 - (fa.fitnessAge - fa.age)) / 20))) : 0; // 10 years younger = full, 10 older = 0

  const checks = new Map();
  for (const r of S.readiness || []) if (inWeek(r.at)) checks.set(dayKey(r.at), r);
  const days = [...checks.values()], cover = Math.min(1, days.length / 5);
  const q = (key, alt) => days.length ? days.reduce((a, r) => a + (7 - (r[key] ?? r[alt] ?? 4)) / 6, 0) / days.length : 0;
  parts.recovery = Math.round(MAX.recovery * cover * q('fatigue', 'soreness'));
  parts.sleep = Math.round(MAX.sleep * cover * q('sleepQ'));
  const calm = (S.calm || []).filter(c => inWeek(c.at)).length;
  parts.mind = Math.round(Math.min(MAX.mind, MAX.mind * cover * q('stress') + calm * 2));

  // Food: days this week eaten to plan (logged, protein reached).
  const t = targets(S.profile || {}), foodDays = [];
  for (let d = ws; d < Math.min(we, now + 1); d += DAY) { const x = dayTotals(S.food?.log || [], d + DAY / 2); const meals = new Set(x.items.map(e => e.meal)).size; if (meals >= 2 && (!t || (x.protein >= 0.8 * t.protein && Math.abs(x.kcal - t.kcal) <= 0.1 * t.kcal))) foodDays.push(d); }
  parts.food = Math.round(MAX.food * Math.min(1, foodDays.length / FOOD_DAYS));
  // Steps: days at or over the step goal.
  const goal = +S.profile?.stepGoal || 7500, stepDays = Object.entries(S.food?.steps || {}).filter(([k, n]) => { const at = new Date(k).getTime(); return at >= ws && at < we && +n >= goal; }).length;
  parts.steps = Math.round(MAX.steps * Math.min(1, stepDays / STEP_DAYS));
  const score = Object.values(parts).reduce((a, b) => a + b, 0);
  const tips = [];
  if (parts.train < MAX.train) tips.push({ part: 'train', text: `Train ${target(S) - Math.min(target(S), trainDays)} more day${target(S) - trainDays === 1 ? '' : 's'} this week`, pts: MAX.train - parts.train });
  if (!faFresh) tips.push({ part: 'fitness', text: fa ? 'Retest your Fitness Age (it is over a month old)' : 'Find your Fitness Age', pts: Math.round(MAX.fitness / 2) });
  if (parts.food < MAX.food) tips.push({ part: 'food', text: `Eat to your plan (calories and protein) on ${FOOD_DAYS - Math.min(FOOD_DAYS, foodDays.length)} more day${FOOD_DAYS - foodDays.length === 1 ? '' : 's'}`, pts: MAX.food - parts.food });
  if (parts.steps < MAX.steps) tips.push({ part: 'steps', text: `Reach ${goal.toLocaleString('en-GB')} steps on ${STEP_DAYS - Math.min(STEP_DAYS, stepDays)} more day${STEP_DAYS - stepDays === 1 ? '' : 's'}`, pts: MAX.steps - parts.steps });
  if (days.length < 5) tips.push({ part: 'check', text: `Do the 10-second morning check on ${5 - days.length} more day${5 - days.length === 1 ? '' : 's'}`, pts: Math.round((MAX.recovery + MAX.sleep + MAX.mind) * (1 - cover) * 0.7) });
  if (!calm) tips.push({ part: 'mind', text: 'One calm session (2 bonus points each)', pts: 2 });
  return { score, parts, tips: tips.filter(t => t.pts > 0).sort((a, b) => b.pts - a.pts).slice(0, 3), trainDays, checkDays: days.length, foodDays: foodDays.length, stepDays };
}

/** What shows on the board: their nickname, or first name + last initial. Never the full name or email. */
export function displayName(p = {}) {
  const nick = (p.nickname || '').trim();
  if (nick) return nick.slice(0, 24);
  const [f, l] = (p.name || '').trim().split(/\s+/);
  return f ? `${f}${l && /^\p{L}/u.test(l) ? ' ' + l[0].toUpperCase() + '.' : ''}` : 'Shredder';
}

/** Rank among rows [{ score, me }], ties share a rank (1, 2, 2, 4). */
export function ranked(rows = []) {
  const s = [...rows].sort((a, b) => b.score - a.score);
  let rank = 0;
  return s.map((r, i) => { if (i === 0 || s[i - 1].score !== r.score) rank = i + 1; return { ...r, rank }; });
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
  for (const r of rows) if (weeks.includes(String(r.week).slice(0, 10))) sum.set(r.client_id, (sum.get(r.client_id) || 0) + r.score);
  return ranked([...sum].map(([client_id, total]) => {
    const n = Math.max(1, weeks.filter(w => w >= first.get(client_id)).length);
    return { client_id, score: Math.round(total / n), total };
  }));
}

/** The line under your score: how far the next place is, or how far ahead you are. rows from the board, ranked. */
export function gapLine(rows = [], { unit = 'points', perDay = 9 } = {}) {
  const me = rows.find(r => r.me); if (!me) return null;
  const above = rows.filter(r => r.rank < me.rank).sort((a, b) => b.rank - a.rank)[0];
  if (!above) {
    const next = rows.filter(r => r.rank > me.rank).sort((a, b) => a.rank - b.rank)[0];
    return next ? `You're #1. ${next.name} is ${me.score - next.score} ${unit} behind you. Keep it.` : "You're #1. Keep it.";
  }
  const gap = above.score - me.score + 1, days = Math.max(1, Math.ceil(gap / perDay));
  return `${gap} ${unit} to pass #${above.rank}. ${days === 1 ? 'One training day' : `${days} training days`} gets you there.`;
}
/** Points one training day is worth this week (training is 35 points over the planned days). */
export const pointsPerDay = S => Math.round(MAX.train / target(S));
