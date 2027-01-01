// The reward loop after every workout: what you lifted (as real objects), your streak and weekly goal, badges
// earned today, what this session unlocked, what QK says out loud, and a teaser for next time.
// Pure: app.js gathers the facts, this turns them into words. Tested in tests/reward-loop.test.mjs.
//
// Honest by design (QK, 2026-12-04): every number comes from the client's own log. Nothing about missed days,
// no shaming, no health or body claims. A badge only appears on the day it is earned.
import { pick, remember } from './lift-compare.js';
import { TIERS } from './rewards.js';

// 23 Dec 2026 (audit, fixes-mind-cycle.md §9; "no streaks, no shame", js/barrier.js):
//  - The count stays, quietly: "4 days on plan". No "in a row", no "new streak" (that tells her she lost one), no fire.
//  - A day she was ill, a rest day the app set, or a rest day she chose on a hard cycle day never ends the count
//    (onPlanDays below). An unplanned rest day already did not.
//  - For anyone the existing distressed() rule covers (js/mood.js), the caller passes quiet: true: no count on screen,
//    no days-on-plan badge, no "N more to the badge" lines. Personal bests and the work she did are still shown.
//  - 21 is gone from the marks: it echoed the "21 days makes a habit" promise, which the evidence does not support
//    (habit formation took a median of 59 to 66 days, range 4 to 335: Singh 2024, PMID 39685110).
export const STREAK_BADGES = [3, 7, 14, 30, 50, 75, 100, 150, 200, 365];
const dkey = d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
export const REST_OK_KEY = 'shred_rest_ok'; // dates she chose "Rest today" (phone only; a date list, no reason kept)
/** Days that never end the count: ill (her check-in tick or the brain's illness rule), a rest day the brain set, a rest she chose. */
export function excusedDays(S, restOk = []) {
  const out = new Set((restOk || []).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)));
  for (const e of S?.moodLog || []) if (e?.x?.ill && e.day) out.add(e.day);
  if (S?.illDay) out.add(S.illDay);
  for (const [k, v] of Object.entries(S?.dayBrain?.days || {})) if (v?.ill || ['rest', 'rest-day'].includes(v?.set?.intensity) || v?.set?.session === 'rest-day') out.add(k);
  return out;
}
/** Days on plan, counted back from today. active: Set of day keys with training. planned: weekdays (0–6) of the plan.
 *  Same rule as js/store.js streak (a missed PLANNED day ends it; with no plan, two rest days in a row do), except
 *  that an excused day is skipped: it neither adds to the count nor ends it. */
export function onPlanDays(active, planned = [], excused = new Set(), now = Date.now()) {
  const plan = new Set(planned || []); let n = 0, restRun = 0; const d = new Date(now);
  if (!active.has(dkey(d))) d.setDate(d.getDate() - 1); // today isn't over yet
  for (let i = 0; i < 400; i++) {
    const k = dkey(d);
    if (active.has(k)) { n++; restRun = 0; }
    else if (excused.has(k)) { /* never ends the count */ }
    else if (plan.size ? plan.has(d.getDay()) : ++restRun > 1) break;
    d.setDate(d.getDate() - 1);
  }
  return n;
}
const MEDAL = { bronze: '🥉', silver: '🥈', gold: '🥇', platinum: '💎' };

/**
 * f = {
 *   name, kg (today), number (workout #), prs: [{name,text}], milestones: [{kind,n,text}] (volume.js),
 *   weekKg, monthKg, lifetimeKg, workoutsTotal,
 *   streak (days on plan, today included), weekDone, weekGoal,
 *   cleanBefore, cleanAfter (lifetime clean reps before/after today),
 *   program: { name, block, week, perWeek, doneThisWeek, nextBlockOn: 'Mon 5 Jan', next: { name, focus } } | null,
 *   nextPlanned: 'Saturday' | null (when there is no programme),
 *   recent: ids of comparisons shown lately,
 *   quiet: true for anyone js/mood.js distressed() covers: no count, no days-on-plan badge, no "N more to…" lines,
 * }
 */
export function buildRewards(f) {
  const name = f.name ? String(f.name).split(' ')[0] : '';
  const recent = f.recent || [];
  // 1. Lift comparisons: today, this month, lifetime. Three different objects where possible.
  const today = f.kg > 0 ? pick(f.kg, { seed: f.number || 0, recent }) : null;
  const avoid = today ? [today.id] : [];
  const month = f.monthKg > f.kg ? pick(f.monthKg, { seed: (f.number || 0) + 7, recent, avoid }) : null;
  if (month) avoid.push(month.id);
  const life = f.lifetimeKg > f.monthKg ? pick(f.lifetimeKg, { seed: (f.number || 0) + 13, recent, avoid }) : null;
  let seen = recent; for (const c of [today, month, life]) if (c) seen = remember(seen, c.id);

  // 2. Streak and the weekly goal.
  const goal = Math.max(1, f.weekGoal || 0), done = f.weekDone || 0;
  const week = { done, goal, hit: done >= goal, justHit: done === goal, left: Math.max(0, goal - done) };
  const quiet = !!f.quiet;
  const streakLine = quiet ? '' : f.streak >= 2 ? `${f.streak} days on plan` : 'On plan today';
  const streakLabel = f.streak >= 2 ? 'days on plan' : 'day on plan';

  // 3. Badges earned today.
  const badges = [];
  for (const m of f.milestones || []) badges.push({ icon: m.kind === 'kg' ? '🏆' : '🏅', name: m.text, why: m.kind === 'kg' ? 'Lifetime weight lifted' : 'Workouts completed' });
  for (const t of TIERS) if ((f.cleanBefore || 0) < t.n && (f.cleanAfter || 0) >= t.n) badges.push({ icon: MEDAL[t.medal] || '🎖️', name: t.name, why: `${t.n} clean reps, counted by the camera` });
  if (!quiet && STREAK_BADGES.includes(f.streak)) badges.push({ icon: '🌱', name: `${f.streak} days on plan`, why: 'Rest, illness and period days never count against you' });
  if (week.justHit) badges.push({ icon: '🎯', name: 'Weekly goal hit', why: `${goal} of ${goal} sessions this week` });

  // 4. What this session unlocked, and the next thing to chase.
  const unlocked = [], P = f.program;
  if (P) {
    if (P.doneThisWeek >= P.perWeek) unlocked.push(P.week < 4 ? `All ${P.perWeek} sessions of week ${P.week} done. Week ${P.week + 1} of 4 is up next.` : `Month ${P.block} of ${P.name} is complete.${P.nextBlockOn ? ` Month ${P.block + 1} starts on ${P.nextBlockOn}, with fresh exercises.` : ''}`);
    else unlocked.push(`Session ${P.doneThisWeek} of ${P.perWeek} in week ${P.week} of 4 ✓`);
  }
  const nextTier = TIERS.find(t => (f.cleanAfter || 0) < t.n);
  if (!quiet && nextTier && f.cleanAfter > 0) unlocked.push(`${nextTier.n - f.cleanAfter} clean reps to the ${nextTier.name} badge`);
  const nextMs = [5, 10, 25, 50, 75, 100, 150, 200, 250, 300, 365, 500, 750, 1000].find(n => n > (f.workoutsTotal || 0));
  if (nextMs && !quiet) { const left = nextMs - (f.workoutsTotal || 0); unlocked.push(`${left} more workout${left > 1 ? 's' : ''} to the Workout ${nextMs} badge`); }
  if (!week.hit && !quiet) unlocked.push(`${week.left} more session${week.left > 1 ? 's' : ''} this week reaches your goal`);

  // 5. Teaser for next time.
  const next = P?.next ? `Next up: ${P.next.name}${P.next.focus ? ` · ${P.next.focus}` : ''}` : f.nextPlanned ? `Next session: ${f.nextPlanned}` : null;

  // 6. What QK says. Short, warm, desi; the facts first, the hype second. No "you missed", ever.
  const hi = name ? `${name}, ` : '';
  const pr = f.prs?.[0];
  const parts = [];
  if (pr) parts.push(`Shabash ${hi.replace(/, $/, '')}! New personal best on ${pr.name}.`.replace('Shabash !', 'Shabash!'));
  else parts.push(['Zabardast', 'Kya baat hai', 'Solid work', 'That\'s the one'][(f.number || 0) % 4] + (name ? `, ${name}.` : '.'));
  if (today) parts.push(`${Math.round(f.kg).toLocaleString()} kilos today. That's ${today.text}.`);
  if (week.justHit) parts.push('Weekly goal done.');
  else if (!quiet && STREAK_BADGES.includes(f.streak)) parts.push(`${f.streak} days on plan.`);
  if (next && P?.next) parts.push(`Next time it's ${P.next.name}.`);
  const say = parts.join(' ');

  // 7. Share card lines (no personal data beyond what is on screen).
  const share = [
    `Workout #${f.number} done 💪`,
    today ? `${Math.round(f.kg).toLocaleString()} kg lifted: ${today.text} ${today.emoji}` : null,
    ...(f.prs || []).map(p => `🥇 ${p.name}: ${p.text}`),
    f.streak >= 2 && !quiet ? `${f.streak} days on plan` : null,
    `🎯 ${Math.min(done, goal)}/${goal} sessions this week`,
  ].filter(Boolean);

  return { today, month, life, seen, week, streak: f.streak || 0, streakLine, streakLabel, quiet, badges, unlocked: unlocked.slice(0, 3), next, say, share };
}
