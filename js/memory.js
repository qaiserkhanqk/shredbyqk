import { visibleTests } from './fitnessage.js';
// QK remembers: follow-ups on what the client told QK or did, the way a good coach would ask
// "How's the knee?" a few days later. Pure function over the saved state, unit tested.
// One follow-up at a time, each shown (and said) once; answering or dismissing it marks it done.
//
// Timings (audit 2026-12-22, journey finding 8). All [J]: judgements about when a coach would ask, not study findings.
//   a sore spot is asked about after 3 days, then once a week                                      [J]
//   a new best counts at +0.5% estimated one-rep max, within the last 7 days                       [J]
//   a skipped exercise is raised after one skip in 2 weeks                                         [J]
//   "reminders at the wrong time": 8+ sessions in 4 weeks, usually 1.5 hours or more from the plan [J]
//   back after a sore spot: 14 days at 80% (returningAreas; the load figure lives in js/app.js)     [J]
import { e1rm } from './progression.js';
import { mindDue, poorDays } from './mind.js';
import { careFollowUps, pickToday } from './care.js';

const DAY = 864e5, WEEK = 7 * DAY;
const dayStart = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const fmtDay = t => new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const AREA = { shoulder: 'shoulder', knee: 'knee', back: 'lower back', elbow: 'elbow', wrist: 'wrist', hip: 'hip' };

/**
 * @param S saved state; @param o { now, lib }
 * @returns [{ id, kind, title, text, say, actions: [{ label, act }] }] most important first
 */
export function followUps(S, { now = Date.now(), lib = {}, program = null, areaOf, returnOwned = false } = {}) {
  const done = S.memory?.done || {}, out = [], add = f => { if (!done[f.id]) out.push(f); };
  const name = S.profile?.name ? `, ${S.profile.name}` : '';
  const p = S.profile || {};

  // 1. Pain: first check after 3 days, then every 7 days.
  for (const a of p.pain || []) {
    const since = p.painSince?.[a], asked = p.painAsked?.[a] || 0, n = p.painAskCount?.[a] || 0;
    if (!since) continue;
    const due = n === 0 ? now - since >= 3 * DAY : now - asked >= WEEK;
    if (!due) continue;
    const label = AREA[a] || a, same = p.painSame?.[a] || 0;
    add({ id: `pain:${a}:${n}`, kind: 'pain', area: a, title: `How's your ${label}${name}?`,
      text: `You told me it hurt on ${fmtDay(since)}. I've kept the moves that load it out of your workouts since.${same >= 1 ? ' Not easing? A rehab plan can work on it.' : ''}`,
      say: `Hi${name}. How's your ${label} today?`,
      actions: [{ label: 'Better', act: `pain:${a}:better` }, { label: 'Same', act: `pain:${a}:same` }, { label: 'Worse', act: `pain:${a}:worse` }] });
  }
  // 2. A rough day yesterday (pre-workout check-in or the morning card).
  const y = dayStart(now) - DAY;
  const roughY = (S.checkinLog || []).some(c => dayStart(c.at) === y && ['rest', 'easy'].includes(c.level))
    || (S.readiness || []).some(c => dayStart(c.at) === y && (/rough/.test(c.feel || '') || ['rest', 'easy'].includes(c.level)));
  if (roughY) add({ id: `rough:${y}`, kind: 'rough', title: `Feeling better today${name}?`, text: 'Yesterday you were running on empty. Tell me how today feels and I\'ll set the weights to match.',
    say: `Yesterday you were wiped out. Feeling better today?`, actions: [{ label: 'Much better', act: 'rough:better' }, { label: 'Still tired', act: 'rough:tired' }] });
  // 3. A personal best in the last 7 days, celebrated once.
  const best = {}; let pr = null;
  for (const s of [...(S.sessions || [])].filter(s => !s.demo && s.kg && s.reps).sort((a, b) => a.at - b.at)) {
    const v = e1rm(s.kg, s.reps); if (!v) continue;
    if (best[s.ex] && v > best[s.ex] * 1.005 && now - s.at < WEEK && dayStart(s.at) < dayStart(now)) pr = s;
    best[s.ex] = Math.max(best[s.ex] || 0, v);
  }
  if (pr) add({ id: `pr:${pr.ex}:${pr.at}`, kind: 'pr', title: 'New best last time', text: `${lib[pr.ex]?.name || pr.ex}: ${pr.kg} kg × ${pr.reps} on ${fmtDay(pr.at)}, your strongest yet. Today's plan builds on it.`,
    say: `Last time you set a new best on ${lib[pr.ex]?.name || 'that lift'}. Let's build on it.`, actions: [{ label: 'Let\'s go', act: 'ok' }] });
  // 4. An exercise skipped once in the last 2 weeks (twice already swaps it out by itself).
  const skips = Object.entries(S.prefs?.skips || {}).map(([id, ts]) => [id, ts.filter(t => now - t < 2 * WEEK)]).filter(([id, ts]) => ts.length === 1 && !(S.prefs?.avoid || []).includes(id));
  if (skips.length) { const [id, [t]] = skips[0]; add({ id: `skip:${id}:${t}`, kind: 'skip', ex: id, title: `Not a fan of ${lib[id]?.name || id}?`, text: `You skipped it on ${fmtDay(t)}. I can swap it for something similar from now on, or keep it in.`,
    say: `You skipped ${lib[id]?.name || 'an exercise'} last time. Want me to swap it for good?`, actions: [{ label: 'Swap it', act: `skip:${id}:swap` }, { label: 'Keep it', act: 'ok' }] }); }
  // 5. A whole week missed (trained before, nothing last week, on a program).
  const lastWeek = dayStart(now) - ((new Date(now).getDay() + 6) % 7) * DAY - WEEK;
  const real = (S.sessions || []).filter(s => !s.demo);
  // 23 Dec 2026: one coming-back message a visit (js/return-rule.js). When the "What fits this week?" card is due it
  // speaks alone, so this one waits (o.returnOwned comes from the app).
  if (!returnOwned && S.program && real.some(s => s.at < lastWeek) && !real.some(s => s.at >= lastWeek && s.at < lastWeek + WEEK) && !real.some(s => s.at >= lastWeek + WEEK))
    add({ id: `missed:${lastWeek}`, kind: 'missed', title: `We missed you last week${name}`, text: 'No guilt, life happens. Today is a fresh start: your plan is ready, so just press Start.',
      say: 'We missed you last week. No guilt. Today is a fresh start.', actions: [{ label: 'I\'m back', act: 'ok' }] });
  // 6. Travel just ended; Ramadan just ended.
  if (p.travel && now >= p.travel.until && now - p.travel.until < 4 * DAY) add({ id: `travel:${p.travel.until}`, kind: 'travel', title: 'Welcome back from your trip', text: 'Your own gym is back in the plan from today.', say: 'Welcome back from your trip. Your own gym is back in the plan.', actions: [{ label: 'Thanks', act: 'ok' }] });
  if (p.ramadan && now >= p.ramadan.until && now - p.ramadan.until < 6 * DAY) add({ id: `ramadan:${p.ramadan.until}`, kind: 'ramadan', title: 'Eid Mubarak!', text: 'Ramadan mode is off: full sessions and full volume are back from today.', say: 'Eid Mubarak! Full sessions are back from today.', actions: [{ label: 'Khair Mubarak', act: 'ok' }] });
  // 7. A month with QK.
  const first = Math.min(...real.map(s => s.at));
  if (real.length && now - first >= 30 * DAY && now - first < 45 * DAY) {
    const days = new Set(real.map(s => dayStart(s.at))).size, clean = real.reduce((a, s) => a + (s.good || 0), 0);
    add({ id: 'month1', kind: 'milestone', title: 'One month with QK', text: `${days} training days and ${clean} clean reps since ${fmtDay(first)}. Proud of you.`, say: `One month together. ${days} training days. Proud of you.`, actions: [{ label: 'Thanks, QK', act: 'ok' }] });
  }
  // 8. Reminders at the wrong time: they usually train 1.5+ hours from the planned time (8+ sessions in 4 weeks).
  const recentDays = {};
  for (const s of real) if (now - s.at < 4 * WEEK) { const k = dayStart(s.at); recentDays[k] = Math.min(recentDays[k] ?? Infinity, s.at); }
  const starts = Object.values(recentDays).map(t => { const d = new Date(t); return d.getHours() + d.getMinutes() / 60; }).sort((a, b) => a - b);
  if (S.plan?.time && starts.length >= 8) {
    const med = starts[Math.floor(starts.length / 2)], [h, m] = S.plan.time.split(':').map(Number), planned = h + (m || 0) / 60;
    if (Math.abs(med - planned) >= 1.5) {
      const r = Math.round(med * 2) / 2, hh = Math.floor(r), mm = r % 1 ? '30' : '00', t = `${String(hh).padStart(2, '0')}:${mm}`;
      const say12 = `${hh % 12 || 12}${mm === '30' ? ':30' : ''} ${hh < 12 ? 'am' : 'pm'}`;
      add({ id: `time:${t}`, kind: 'time', time: t, title: `You usually train around ${say12}`, text: `Your reminder is set for ${S.plan.time}. Move it to ${t} so it lands when you actually train?`,
        say: `I've noticed you usually train around ${say12}. Want me to move your reminder?`, actions: [{ label: `Move to ${t}`, act: `time:${t}` }, { label: 'Keep it', act: 'ok' }] });
    }
  }
  // 9. A program's planned weeks are done: celebrate, then keep going or switch.
  if (program && S.program?.start && now - S.program.start >= (program.weeks || 99) * WEEK)
    add({ id: `finished:${S.program.id}:${S.program.start}`, kind: 'finished', title: `You finished ${program.private ? 'your plan' : program.name}!`, text: `${program.weeks} weeks done. Keep going with a fresh month of the same, or try something new?`,
      say: `You finished ${program.private ? 'your plan' : program.name}. ${program.weeks} weeks. Amazing work.`, actions: [{ label: 'Keep going', act: 'ok' }, { label: 'See programmes', act: 'programs' }] });
  // 10. Every 3 months: still the same goal?
  if (S.program?.start && now - S.program.start >= 90 * DAY) {
    const q = Math.floor((now - S.program.start) / (90 * DAY));
    add({ id: `goal:${S.program.start}:${q}`, kind: 'goal', title: `Still training for the same thing${name}?`, text: `It's been ${q * 3} months on ${program?.private ? 'your plan' : program?.name || 'your programme'}. Goals change: QK can switch you to something new in one tap.`,
      say: 'Quick check. Is your goal still the same?', actions: [{ label: 'Same goal', act: 'ok' }, { label: 'Change it', act: 'programs' }] });
  }
  // 11. Fitness Age: retest monthly; first test offered after two weeks of training.
  const FA = visibleTests(S,now);
  // 26 Dec 2026 (Longevity brief, section 05): one answer to "Not now" for every entry point, and no reminder while a check
  // made on the private Longevity screen is still recent (only its next date is read, never its result).
  const lgWait = (+S.longevity?.deferred?.fitage || 0) > now || (+S.longevity?.due?.fitage || 0) > now;
  if (lgWait) { /* nothing to ask today */ }
  else if (FA.length && now - FA[FA.length - 1].at >= 30 * DAY) {
    const l = FA[FA.length - 1];
    add({ id: `fitage:${l.at}`, kind: 'fitage', title: 'Time to retest your Fitness Age', text: 'It is about a month since your last check. Look at it again when you are ready.',
      say: 'You can update your fitness estimate when you are ready.', actions: [{ label: 'Retest now', act: 'fitage' }, { label: 'Later', act: 'ok' }] });
  } else if (!S.prefs?.hideFitnessAge && !FA.length && S.longevity?.due?.fitage == null && real.length && now - first >= 14 * DAY && p.age) {
    add({ id: 'fitage:first', kind: 'fitage', title: 'Want to know your Fitness Age?', text: 'An estimate of aerobic fitness based on the HUNT study. You need your waist size and a resting heart rate.',
      say: 'Want to find out your fitness age? It takes two minutes.', actions: [{ label: 'Find out', act: 'fitage' }, { label: 'Not now', act: 'ok' }] });
  }
  // 11b. Athlete Combine: re-test four weeks after the last test (comparison doc 2026-12-06: VALD and My Jump Lab re-test
  // against your own history; the iPhone reminder in js/localnotify.js fires on the same day).
  const CB = S.combine, cbLast = CB?.ready ? Math.max(0, ...Object.values(CB.history || {}).flat().map(h => h?.at || 0)) : 0;
  if (cbLast && now - cbLast >= 28 * DAY)
    add({ id: `combine:${cbLast}`, kind: 'combine', title: 'Time to re-test your combine', text: 'Four weeks since your last tests. Re-test to see what changed, next to your last results.',
      say: 'Four weeks since your last combine. Time to see what changed.', actions: [{ label: 'Re-test now', act: 'combine' }, { label: 'Later', act: 'ok' }] });
  // Only offer the existing monthly review. Logging gaps do not measure fitness.
  // 13. Mind: a few nights of poor sleep or high stress → ask how they're really doing; then QK's answer.
  const mr = S.mindReply;
  if (mr && now - mr.at < 18 * 3600e3) add({ id: `mindr:${mr.at}`, kind: 'mindReply', title: mr.title, text: mr.text,
    // "Let QK know" only when the app can reach QK: the client has joined a coach (S.cloud.coach, set by the
    // cloud sign-in). Without that the message goes nowhere, so the button isn't offered (2026-12-06 flow review).
    actions: mr.support ? [...(S.cloud?.coach ? [{ label: 'Let QK know', act: 'mindshare' }] : []), { label: 'Find a helpline', act: 'helpline' }, { label: 'Thanks', act: 'ok' }] : [{ label: 'Thanks, QK', act: 'ok' }] });
  else if (mindDue(S, now)) {
    const n = poorDays(S, now);
    add({ id: `mind:${new Date(now).toDateString()}`, kind: 'mind', title: `How are you doing, honestly${name}?`, text: `Sleep or stress has been rough on ${n} of the last 4 days. Not just your body: how are you feeling in yourself?`,
      say: 'Quick one. How are you doing, honestly?', actions: [{ label: "I'm good", act: 'mind:good' }, { label: 'A bit low', act: 'mind:low' }, { label: 'Struggling', act: 'mind:struggling' }] });
  }
  // 14. The weekly report is ready (saved on Monday by report.js).
  const wsNow = new Date(now); wsNow.setHours(0, 0, 0, 0); wsNow.setDate(wsNow.getDate() - ((wsNow.getDay() + 6) % 7));
  const lw = new Date(wsNow.getTime() - 7 * DAY), lwKey = `${lw.getFullYear()}-${String(lw.getMonth() + 1).padStart(2, '0')}-${String(lw.getDate()).padStart(2, '0')}`;
  const rep = S.reports?.[lwKey];
  if (rep && now - wsNow.getTime() < 4 * DAY) add({ id: `report:${lwKey}`, kind: 'report', title: `Your week in review is ready${name}`,
    text: `${rep.days} of ${rep.planned} training days${rep.kg ? ` · ${rep.kg >= 10000 ? (rep.kg / 1000).toFixed(1) + ' tonnes' : rep.kg.toLocaleString() + ' kg'} lifted` : ''}${rep.prs ? ` · ${rep.prs} new best${rep.prs > 1 ? 's' : ''}` : ''}. Plus your health, sleep and mind.`,
    say: 'Your weekly report is ready.', actions: [{ label: 'See my week', act: 'report' }, { label: 'Later', act: 'ok' }] });
  // 15. Monthly winner.
  for (const w of S.won || []) {
    const m = new Date(w.month).toLocaleDateString(undefined, { month: 'long' });
    add({ id: `won:${w.month}`, kind: 'won', title: `${['', '🥇 You came 1st', '🥈 You came 2nd', '🥉 You came 3rd'][w.place]} in ${m}!`, text: w.prize ? `Your prize: ${w.prize}. QK will be in touch.` : 'Top 3 on the monthly leaderboard. Proud of you.',
      say: `Congratulations! You finished number ${w.place} on the leaderboard in ${m}.`, actions: [{ label: 'Yes!', act: 'ok' }] });
    break;
  }
  // 16. Everything else the person said or did: chat and voice, rehab, sleep, steps, food, wins, mood, labs (js/care.js).
  out.push(...careFollowUps(S, { now, areaOf, done }));
  // Most caring first: safety and how they feel, then what they told us, then wins, then housekeeping.
  const order = ['mindReply', 'won', 'pain', 'rehabUp', 'heardPain', 'rehab', 'mind', 'mindAfter', 'nights', 'heardSleep', 'rough', 'event', 'labs', 'report', 'missed',
    'ramadan', 'travel', 'finished', 'pr', 'win', 'foodStreak', 'stepsWin', 'steps', 'food', 'goal', 'skip', 'time', 'fitage', 'milestone'];
  return out.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
}

/** Today's one check-in (js/care.js pickToday): at most one a day, none when paused or turned off. */
export const todayCheckin = (S, o = {}) => pickToday(followUps(S, o), S, o.now ?? Date.now());

/** "How was it?" after a workout. Two "too hard" in a row → one set fewer on the extras; two "too easy" → one more. */
export function sessionFeel(feels = [], { now = Date.now() } = {}) {
  const recent = feels.filter(f => now - f.at < 3 * WEEK).slice(-2);
  if (recent.length === 2 && recent.every(f => f.rating === 'hard')) return { load: 1, setDelta: -1, note: 'Your last two workouts felt too hard, so QK trimmed a set from the extras.' };
  if (recent.length === 2 && recent.every(f => f.rating === 'easy')) return { load: 1, setDelta: 1, note: 'Your last two workouts felt too easy, so QK added a set to the extras.' };
  return null;
}

/** Areas cleared in the last 14 days: those exercises come back at 80% for two weeks. */
export const returningAreas = (p = {}, now = Date.now()) => Object.entries(p.painCleared || {}).filter(([, t]) => now - t < 14 * DAY).map(([a]) => a);
