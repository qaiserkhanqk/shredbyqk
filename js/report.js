import { visibleTests, memberGroup } from './fitnessage.js';
// The weekly report every client gets on Monday: physical, mental and food health in one place, plus the weight
// they lifted. Opens with wins, compares with their plan (never "beat last week"), ends with one focus.
// Each week is saved as a small snapshot in S.reports (a few hundred bytes), so months of history cost nothing.
// Pure, unit tested (tests/report.test.mjs). Why it's built this way: SCIENCE.md "Weekly report".
import { setKg, workoutSummary, equivalent, weekKey, rollup } from './volume.js';
import { formCoverage } from './formscore.js';
import { allScores, scoreSummary } from './scores.js';
import { weekScore, weekStart } from './leaderboard.js';
import { compWeekStartFor } from './periods.js';
import { weekReport as foodReport } from './weekly.js';
import { liveFitAge } from './fitnessage.js';
import { weekWalkLine } from './winstory.js';
import { reportRecords } from './compevidence.js';
import * as DIN from './daily-inputs.js';
import { periodFigures } from './rehab-period.js';
import { trainedDays, heldLine } from './motivate.js';

const DAY = 864e5;
const avg = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const fmtKg = kg => (kg >= 10000 ? `${(kg / 1000).toFixed(1)} tonnes` : `${Math.round(kg).toLocaleString()} kg`);
export { fmtKg };

/** Last full week (Monday to Sunday) before `now`. */
export const lastWeekStart = (now = Date.now()) => weekStart(weekStart(now) - 1);

/**
 * The report for the week starting ws (Monday 00:00). Returns sections ready to show:
 * { week, training, health, mind, food, fitness, board, wins, focus, history }.
 */
// 19 Dec 2026 (QK final brief §3): every section reads the shared eligible records (js/compevidence.js
// reportRecords): deleted, demo, draft, unconfirmed or unfinished records never become a reported win or total.
export const buildReport = (S, ws = lastWeekStart(), opts = {}) => weeklyReport(reportRecords(S, opts.now), ws, withDays(S, opts));
/** What every report needs from the whole record: Home's training days and today's activity decision. */
function withDays(S, opts = {}) {
  // 27 Dec 2026 (client retention brief): training days are the ones Home counts, and next week's step asks the activity
  // gate first. It said "One session this week" to someone ill or stopped for safety.
  // 28 Dec 2026: the one shared answer (js/motivate.js heldLine), which adds those waiting for a person, only listened to,
  // paused or gone. The gate alone let "One session this week" through to them.
  const now = opts.now ?? Date.now();
  return { ...opts, held: heldLine(S, now, { gate: opts.gate }), trained: trainedDays(S, now) };
}
function weeklyReport(S, ws, { lib = {}, now = null, held = null, trained = [] } = {}) {
  const we = weekStart(ws + 7.5 * DAY), end = we - 1, inW = t => t >= ws && t < we;
  const all = S.sessions || [];
  const sets = all.filter(s => inW(s.at)), before = all.filter(s => s.at < ws);
  const days = trained.filter(inW).length, open = !held;
  const planned = Math.max(1, S.plan?.days?.length || S.program?.days || S.profile?.weeklyGoal || 4);
  const kg = sets.reduce((a, s) => a + setKg(s), 0);
  const w = sets.length ? workoutSummary(sets, before, { lib }) : null;
  // Form from judged reps only, with the shared coverage rule (journey brief check 09, 19 Dec 2026; js/formscore.js).
  const fc = formCoverage(sets, { minReps: 10 });
  const training = {
    days, planned, kg: Math.round(kg), sets: sets.length, reps: sets.reduce((a, s) => a + (s.reps || 0), 0),
    prs: w?.prs || [], equivalent: equivalent(kg), form: fc.adequate ? fc.score : null,
    classes: (S.classes || []).filter(c => inW(c.at)).length,
  };

  const sc = allScores(S, end), health = scoreSummary(sc);
  const ready = (S.readiness || []).filter(r => inW(r.at));
  const mind = {
    checkDays: ready.length,
    sleep: avg(ready.map(r => r.sleepQ).filter(Number.isFinite)), stress: avg(ready.map(r => r.stress).filter(Number.isFinite)),
    // 20 Dec 2026 (QK decision D): resolved sleep per wake day in this week (recorded preferred, explicit correction wins).
    sleepH: avg(DIN.sleepDays(S, { now: end }).filter(x => inW(Date.parse(`${x.day}T12:00:00`))).map(x => x.h)),
    calm: (S.calm || []).filter(c => inW(c.at)).length,
    asked: (S.mind || []).filter(m => inW(m.at)).map(m => m.answer),
  };
  // 24 Dec 2026 (integration review): the week's mood, runs and rehab were missing from the report. They are shown to the
  // member only: snapshot() below, the copy the coach receives, does not carry them.
  const dayOf = t => DIN.localDay(t), wkDays = new Set(Array.from({ length: 7 }, (_, i) => dayOf(ws + i * DAY + DAY / 2)));
  const moods = DIN.moodByDay(S.moodLog, { now: end }).moods.filter(m => wkDays.has(m.day));
  mind.moodDays = moods.length; mind.mood = moods.length >= 3 ? avg(moods.map(m => m.mood)) : null; // [J] under 3 days is not a week's mood
  const runRows = [...(S.runs || []).filter(r => !r.internal && inW(r.at) && +r.distM > 0).map(r => ({ day: dayOf(r.at), km: r.distM / 1000 }))];
  for (const r of (S.run?.log || [])) if (inW(r.at) && +r.km > 0 && !runRows.some(x => x.day === dayOf(r.at))) runRows.push({ day: dayOf(r.at), km: +r.km }); // a ticked plan run, unless that day was also recorded
  const running = runRows.length ? { runs: runRows.length, km: Math.round(runRows.reduce((a, r) => a + r.km, 0) * 10) / 10 } : null;
  // 25 Dec 2026 (Injury & Recovery brief 02): the rehab line reads the one rehab read model (js/rehab-period.js). Before,
  // it counted check-ins as sessions, saw only the open programme and used 7 x 24 h. `at` is the middle of the week's
  // first day, so the phone's zone and the reporting zone name the same Monday.
  const rf = periodFigures(S, { cadence: 'week', at: ws + DAY / 2, asOf: now ?? Date.now() });
  const rb = rf ? periodFigures(S, { cadence: 'week', at: ws - 7 * DAY + DAY / 2, asOf: now ?? Date.now() }) : null;
  // pain and before: the mean of the recorded pain-during-exercise answers this week and the week before (null when none).
  const rehab = rf && (rf.sessions || rf.checkins) ? { start: rf.start, sessions: rf.sessions, checkins: rf.checkins, pain: rf.pain?.mean ?? null, before: rb?.pain?.mean ?? null, range: rf.pain } : null;
  const f = S.food?.log?.length ? foodReport({ food: S.food, log: S.food.log, water: S.food.water, steps: S.food.steps, weights: [...(S.food.weights || []), ...(S.scans || []).filter(x => x.weight).map(x => ({ at: x.at, kg: +x.weight }))], sessions: all, profile: S.profile || {}, now: end }) : null;
  const food = f ? { logged: f.logged, enough: f.enough, wins: f.wins || [], focus: f.focus?.[0]?.title || null, protein: f.avg?.protein, target: f.target } : null;
  const fa = liveFitAge(visibleTests(S,end), all, end);
  const fitness = fa ? { fitnessAge: fa.fitnessAge, at: fa.at, age: fa.age, lapsed: fa.lapsed, ...memberGroup(fa) } : sc.fitness?.age != null ? { fitnessAge: sc.fitness.age, age: sc.fitness.actualAge } : null;
  // Points for the community week with this Monday, up to its own last moment (audit J15, 26 Dec 2026): the phone's week can end hours earlier or later.
  const cEnd = compWeekStartFor(S, ws + 10.5 * DAY) - 1;
  const board = { score: weekScore(S, ws, Math.min(cEnd, Math.max(end, now ?? end))).score };

  /* ---------- Wins: always first, always true ---------- */
  const wins = [];
  if (days >= planned) wins.push(`You hit your plan: ${days} of ${planned} training days.`);
  else if (days >= 1) wins.push(`${days} training day${days > 1 ? 's' : ''} done. Every session counts.`);
  if (training.prs.length) wins.push(`${training.prs.length} new personal best${training.prs.length > 1 ? 's' : ''}: ${training.prs.slice(0, 2).map(p => p.name).join(' and ')}.`);
  if (kg >= 500) wins.push(`${fmtKg(kg)} lifted${training.equivalent ? `, about ${training.equivalent.text}` : ''}.`);
  if (training.form >= 85) wins.push(`Form score ${training.form}%: clean, controlled reps.`);
  // 26 Dec 2026 (Longevity brief): the age group, and only from a confirmed activity answer. Was a whole-year age.
  if (fitness?.younger && !fitness.lapsed) wins.push(`Fitness Age estimate: similar to the ${fitness.group} group, at age ${fitness.age}.`);
  if (mind.sleep != null && mind.sleep <= 3 && mind.checkDays >= 3) wins.push('You slept well most nights.');
  if (running) wins.push(`${running.runs} run${running.runs > 1 ? 's' : ''}, ${running.km} km.`);
  if (mind.calm) wins.push(`${mind.calm} calm session${mind.calm > 1 ? 's' : ''} for your mind.`);
  // Walks, counted once from canonical walks (js/acts.js via js/winstory.js), in plan terms. 17 Dec 2026.
  const walksLine = (() => { try { const d = new Date(ws); return weekWalkLine(S, `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, { now: end, uid: S.ownerUid || 'local' }); } catch { return null; } })();
  if (walksLine) wins.push(walksLine);
  if (food?.enough && food.wins[0]) wins.push(food.wins[0]);
  if (days === 0 && all.length) wins.unshift(open ? 'A quiet week happens. Your plan is ready and QK has kept your weights, so jumping back in is easy.' : 'A quiet week happens.');
  // Always true (ux audit 18 Dec 2026, "no invented win"): an empty week no longer claims "you showed up and opened
  // the app", which was said even for a week before the account existed.
  if (!wins.length) wins.push(+S.profile?.startedAt > end ? 'This week was before you joined. Your wins start from your first week.' : held ? 'Nothing logged this week.' : 'Nothing logged this week. One session, check-in or meal next week starts this list.');

  /* ---------- One focus for next week: the thing that would move their health most ---------- */
  let focus;
  if (days < planned && held) focus = held;
  else if (days < planned) focus = days === 0 ? 'One session this week. Just one: QK has it ready on Today.' : `Add ${planned - days} more training day${planned - days > 1 ? 's' : ''} to hit your plan.`;
  else if (mind.checkDays < 3) focus = 'Tap "How do you feel?" on Today each morning: QK uses it to set your weights and protect your recovery.';
  else if (mind.sleep != null && mind.sleep >= 5) focus = 'Sleep is your weak spot this week: same bedtime every night and screens away 30 minutes before.';
  else if (sc.health?.weakest && sc[sc.health.weakest]?.fix && !(held && ['workout', 'activity'].includes(sc.health.weakest))) focus = sc[sc.health.weakest].fix;
  else focus = food?.focus || held || 'Keep doing exactly this. QK will add a little weight where you are ready.';

  return { week: weekKey(ws), from: ws, to: end, training, health, mind, food, fitness, board, running, rehab, wins: wins.slice(0, 4), focus };
}

/** The compact snapshot kept forever (and sent to the coach). */
export const snapshot = r => ({
  week: r.week, days: r.training.days, planned: r.training.planned, kg: r.training.kg, sets: r.training.sets, prs: r.training.prs.length,
  form: r.training.form, health: r.health.health, nutrition: r.health.nutrition, recovery: r.health.recovery, fitnessAge: r.fitness?.fitnessAge ?? null, fitnessAgeAt: r.fitness?.at ?? null,
  sleep: r.mind.sleep == null ? null : Math.round(r.mind.sleep * 10) / 10, stress: r.mind.stress == null ? null : Math.round(r.mind.stress * 10) / 10, calm: r.mind.calm, points: r.board.score,
});

/** Save last week's snapshot (once). Returns the report if a new one was made. */
export function saveWeek(S, now = Date.now(), opts) {
  const ws = lastWeekStart(now), k = weekKey(ws);
  S.reports ||= {};
  if (S.reports[k]) return null;
  const records = reportRecords(S, now);
  const hadAnything = [records.sessions, records.classes, records.calm, records.readiness || [], records.food.log]
    .some(rows => rows.some(x => x?.at < ws + 7 * DAY));
  if (!hadAnything) return null;
  const r = weeklyReport(records, ws, { ...withDays(S, { now, ...opts }), now: opts?.now ?? null }); S.reports[k] = snapshot(r); S.totals = rollup(records);
  return r;
}

/** The last n weekly snapshots, oldest first (for the trend bars). */
export const history = (S, n = 8) => Object.values(S.reports || {}).sort((a, b) => (a.week < b.week ? -1 : 1)).slice(-n);

/**
 * The Monday moment (A-to-Z #4, 2026-12-06): the first open of a new week shows last week as 3 numbers, its main
 * win and one thing for this week, then a link to the full report. Pure: built from buildReport's result.
 */
export function mondayMoment(r) {
  const T = r.training;
  return {
    numbers: [
      { value: `${T.days}/${T.planned}`, label: 'days trained' },
      { value: T.kg >= 10000 ? (T.kg / 1000).toFixed(1) : T.kg.toLocaleString('en-US'), label: T.kg >= 10000 ? 'tonnes lifted' : 'kg lifted' },
      { value: String(T.prs.length), label: T.prs.length === 1 ? 'personal best' : 'personal bests' },
    ],
    win: r.wins[0] || null,
    focus: r.focus,
  };
}
/** Next Monday 09:00 after `now` (ms): when the "your week is ready" notification goes out. */
export function nextMondayMorning(now = Date.now()) {
  const d = new Date(now); d.setHours(9, 0, 0, 0);
  if (d.getDay() === 1 && d.getTime() > now) return d.getTime(); // Monday before 09:00: this morning
  do d.setDate(d.getDate() + 1); while (d.getDay() !== 1);
  return d.getTime();
}
