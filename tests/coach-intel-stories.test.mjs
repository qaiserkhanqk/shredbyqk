// Acceptance stories (QK master prompt rev 3, 17 Dec 2026, "Acceptance stories" table). Each story: initial state,
// events, the words or action expected, a prohibited outcome and a regression assertion. Synthetic people only.
// Run: TZ=Asia/Dubai node tests/coach-intel-stories.test.mjs (and TZ=Asia/Karachi).
import * as BR from '../js/barrier.js';
import * as OPP from '../js/opportunity.js';
import { careSummary, clientCard, needsYou } from '../js/dash.js';

let fails = 0; const check = (n, ok, d = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d !== '' ? '  — ' + d : ''}`); if (!ok) fails++; };
const DAY = 864e5, NOW = new Date(2026, 11, 17, 12, 0, 0).getTime(); // Thursday 17 Dec 2026, local noon
const T = OPP.todayKey(NOW), K = n => OPP.keyAdd(T, -n), at = (n, h = 18) => { const [y, m, d] = K(n).split('-').map(Number); return new Date(y, m - 1, d, h).getTime(); };
const SHAME = /lazy|fail|streak|should have|excuse|you missed|behind|inactive/i;
const person = (days, extra = {}) => ({ plan: { days, minutes: 45, setAt: NOW - 42 * DAY }, sessions: [], outside: [], oppLog: [], profile: {}, ownerUid: 'acct-1', ...extra });
const skip = (S, n) => S.oppLog.push({ day: K(n), id: 'plan', status: 'missed', at: at(n, 19) });
// 22 Dec 2026 (QK's decision: a planned workout counts as done only when finished): sessions that were trained to the end
// now carry what the app really saves: reps, weight, a workout id and the Finish record. Assertions unchanged.
const train = (S, t) => { const id = 's' + t, day = OPP.todayKey(t); S.sessions.push({ at: t, ex: 'squat', kg: 40, reps: 8, workoutId: 'w-' + id, opportunityId: 'o-' + id });
  (S.opportunities ||= []).push({ id: 'o-' + id, workoutId: 'w-' + id, day, slot: new Date(t).getHours() < 12 ? 'am' : 'pm', status: 'completed', at: t + 60e3, rev: 1, kind: 'strength' }); };
const lines = o => JSON.stringify(o);

/* 1. Busy executive on Thursdays ------------------------------------------------------------------------------------ */
{ // Initial: Mon/Thu/Sat, 45 min. Events: said "Skipping today" on the last two Thursdays; trained the other days.
  const S = person([1, 4, 6]); OPP.trackPlan(S, NOW - 42 * DAY);
  for (const n of [1, 3, 5, 8, 10, 12]) S.sessions.push({ at: at(n), id: 'w' + n });
  skip(S, 7); skip(S, 14); // Thursday 10 Dec and Thursday 3 Dec: "Skipping today"
  const d = BR.due(S, NOW);
  check('busy exec: two confirmed Thursday skips → the optional question shows', d?.missed === 2, lines(d));
  const today = BR.proposal(S, 'time', { now: NOW });
  check('busy exec: "Not enough time" today → a shorter version today only', today.kind === 'exception' && /Your usual plan stays/.test(today.line));
  const before = JSON.stringify(S.plan);
  BR.accept(S, today, NOW); OPP.trackPlan(S, NOW);
  check('busy exec regression: the one-off change leaves the base week untouched', JSON.stringify(S.plan) === before && S.timeCap?.mins === 30 && OPP.exceptionOn(S, T)?.kind === 'time');
  const mv = BR.review(S, BR.proposal(S, 'move', { scope: 'forward', now: NOW, day: 4 }), NOW);
  check('busy exec: going forward → "I recommend moving your Thursday session to Wednesday. Does that work?"', /moving your Thursday session to Wednesday\. Does that work\?/.test(mv.line) && mv.preview.before === 'Now: Monday, Thursday, Saturday' && mv.preview.after === 'After: Monday, Wednesday, Saturday', lines(mv.preview));
  check('busy exec prohibited: nothing changes before Accept, and no blame words', JSON.stringify(S.plan) === before && !SHAME.test(mv.line + today.line));
  check('busy exec: a different account on this phone cannot commit it', BR.commit(S, mv, NOW, { account: 'acct-2' }).reason === 'account' && JSON.stringify(S.plan) === before);
  const mv2 = BR.review(S, BR.proposal(S, 'move', { scope: 'forward', now: NOW, day: 4 }), NOW);
  check('busy exec: Accept commits it once', BR.commit(S, mv2, NOW).ok && JSON.stringify(S.plan.days) === '[1,3,6]');
  S.plan.days = [1, 3, 5]; OPP.trackPlan(S, NOW + 60e3); // later edit in Training days
  const u = BR.undo(S, NOW + 120e3);
  check('busy exec regression: Undo after a later edit refuses and keeps the newer plan', u.reason === 'newer-edit' && JSON.stringify(S.plan.days) === '[1,3,5]');
  check('busy exec: past Thursdays are judged against the plan of their date', OPP.range(S, K(7), K(7), NOW)[0]?.status === 'missed');
}

/* 2. Watch sync late ----------------------------------------------------------------------------------------------- */
{ // Initial: Mon/Tue/Thu/Sat; trained Tuesday with a watch; the watch has not synced yet. Events: Wednesday sync.
  const S = person([1, 2, 4, 6]); OPP.trackPlan(S, NOW - 42 * DAY);
  for (const n of [3, 5, 8, 10, 12, 14]) if ([1, 2, 4, 6].includes(new Date(at(n)).getDay())) S.sessions.push({ at: at(n) });
  const tue = OPP.range(S, K(2), K(2), NOW)[0];
  check('watch late: Tuesday before the sync is unknown, never missed', tue?.status === 'unknown', lines(tue));
  check('watch late prohibited: no question, no confirmed misses sent to the coach', BR.due(S, NOW) === null && BR.missedDays(S, NOW).length === 0 && !careSummary(S, NOW)?.missed);
  check('watch late: the honest line says it may still arrive', /If a watch or another app saves it later, it will show here/.test(OPP.factsLine(tue)));
  S.outside.push({ start: at(2, 7), end: at(2, 8), activity: 'strength', source: 'Apple Watch' });
  const after = OPP.range(S, K(2), K(2), NOW)[0];
  check('watch late: after the sync Tuesday is completed, from the watch', after.status === 'completed' && after.done === 'watch', lines(after));
  const card = clientCard({ id: 'w', name: 'Watch User', weekly_goal: 4, care: careSummary(S, NOW) }, [], [{ at: NOW - 4 * DAY }], [], { now: NOW });
  check('watch late regression: coach sees "no recent data", not inactive, and no nudge', card.status === 'no recent data' && !needsYou([card]).length, card.status);
}

/* 3. Athlete with a rehab restriction ------------------------------------------------------------------------------ */
{ // Initial: Mon/Wed/Fri, active knee rehab plan. Events: opens "Something changed?" → feeling unwell or pain.
  const S = person([1, 3, 5], { rehab: { active: { cond: 'knee', start: NOW - 10 * DAY } }, program: { id: 'x', start: NOW - 30 * DAY } }); S.profile.pain = ['knee'];
  OPP.trackPlan(S, NOW - 42 * DAY);
  const u = BR.somethingChanged(S, 'unwell', { now: NOW });
  check('rehab: unwell or pain → the existing pain check, with rest offered', u.rec.go === 'pain' && /doctor or physio/.test(u.rec.line) && u.others.some(o => /Rest today/.test(o.label)));
  check('rehab: Stop and Help now are one tap away on every answer', ['time', 'kit', 'unwell', 'scope'].every(r => BR.somethingChanged(S, r, { now: NOW }).safety.map(x => x.go).join() === 'stop,help'));
  check('rehab: "Show me alternatives too" shows more, never different safety', (() => { const a = BR.somethingChanged(S, 'unwell', { mode: 'alternatives', now: NOW }), b = BR.somethingChanged(S, 'unwell', { now: NOW }); return a.showOthers && !b.showOthers && a.rec.go === b.rec.go && lines(a.safety) === lines(b.safety); })());
  const f = BR.proposal(S, 'time', { scope: 'forward', now: NOW });
  check('rehab prohibited: no weekly plan change while the restriction is active ("waits for your rehab review")', f.kind === 'route' && f.go === 'rehab' && /rehab review/.test(f.line));
  const S2 = person([1, 3, 5]); OPP.trackPlan(S2, NOW - 42 * DAY);
  const rec = BR.review(S2, BR.proposal(S2, 'energy', { scope: 'forward', now: NOW }), NOW); S2.rehab = { active: { cond: 'knee' } };
  check('rehab regression: a restriction that starts after the preview blocks the commit', BR.commit(S2, rec, NOW).reason === 'hold' && JSON.stringify(S2.plan.days) === '[1,3,5]');
}

/* 4. Returning after an absence ------------------------------------------------------------------------------------ */
{ // Initial: Mon/Wed/Fri; trained regularly until 20 days ago; nothing since (holiday, nothing said).
  const S = person([1, 3, 5]); OPP.trackPlan(S, NOW - 42 * DAY);
  // 27 Dec 2026 (client retention brief, phase 2): a set with no reps and no weight is not a session any more, so these carry what the app saves. Assertions unchanged.
  for (const n of [20, 22, 24, 27, 29, 31]) S.sessions.push({ at: at(n), ex: 'squat', kg: 40, reps: 8 });
  const w = BR.welcomeBack(S, NOW);
  check('returning: "Welcome back. What fits this week?" with a choice', w?.line === 'Welcome back. What fits this week?' && w.options.map(o => o.id).join() === 'same,fewer,coach');
  check('returning prohibited: no backlog, no "missed" count, no question about what got in the way', BR.due(S, NOW) === null && BR.missedDays(S, NOW).length === 0 && !SHAME.test(w.line));
  const s = OPP.summary(S, K(14), K(1), NOW);
  check('returning: the gap is honest: unknown days, zero misses', s.missed === 0 && s.unknown === 6, lines(s));
  BR.welcomed(S, w.last);
  check('returning regression: asked once, not every visit', BR.welcomeBack(S, NOW + DAY) === null);
  check('returning regression: nothing goes to the coach as missed', !careSummary(S, NOW)?.missed);
}

/* 5. Completes but dislikes ---------------------------------------------------------------------------------------- */
{ // Initial: Mon/Wed/Fri; did every session in the last two weeks; tapped "It didn't feel right for me" twice.
  const S = person([1, 3, 5]); OPP.trackPlan(S, NOW - 42 * DAY);
  const days = OPP.range(S, K(14), K(1), NOW).map(x => x.key);
  for (const k of days) { const [y, m, d] = k.split('-').map(Number); train(S, new Date(y, m - 1, d, 18).getTime()); }
  OPP.recordFelt(S, days.at(-1), 'disliked', NOW); OPP.recordFelt(S, days.at(-2), 'disliked', NOW); OPP.recordFelt(S, days.at(-3), 'right', NOW);
  const s = OPP.summary(S, K(14), T, NOW);
  check('dislikes: done is kept apart from how it felt', s.completed === 6 && s.disliked === 2 && s.missed === 0, lines(s));
  const f = BR.fitCheck(S, NOW);
  check('dislikes: asks what to change (exercises, time, days, QK)', /haven't felt right\. What would you change\?/.test(f?.line) && f.options.length === 4);
  check('dislikes prohibited: completion alone is never called a success', !/great|well done|success|perfect/i.test(f.line) && /didn't feel right/.test(OPP.factsLine(OPP.range(S, days.at(-1), days.at(-1), NOW)[0])));
  check('dislikes regression: no "What got in the way?" for someone who trained', BR.due(S, NOW) === null);
}

/* 6. Goal achieved ------------------------------------------------------------------------------------------------- */
{ // Initial: Mon/Wed/Fri; reached the goal. Events: chooses "Finish with a plan I can keep".
  const S = person([1, 3, 5], { profile: { goalReachedAt: NOW - DAY } }); OPP.trackPlan(S, NOW - 42 * DAY);
  // 23 Dec 2026, deliberate change (acceptance journey 16): "Take a break" is a fifth choice at a reached goal. The four
  // earlier choices are still there, in the same order and words; nothing else was relaxed.
  check('goal: reflects the goal and offers keep, new, less often, finish', /reached the goal you set/.test(BR.GOAL_DONE.line) && BR.GOAL_DONE.options.map(o => o.id).join() === 'routine,new,less,pause,finish');
  check('goal prohibited: no sale, no fear of loss', !/upgrade|subscribe|premium|don't lose|lose your/i.test(BR.GOAL_DONE.line + BR.GOAL_DONE.options.map(o => o.label).join(' ')));
  const r = BR.goalChoice(S, 'finish', NOW);
  check('goal: finishing stops planned training; history stays', r.ok && /history/.test(r.line) && OPP.pauseOn(S, T)?.kind === 'finished');
  const later = NOW + 14 * DAY, s = OPP.summary(S, OPP.keyAdd(T, 1), OPP.keyAdd(T, 13), later);
  check('goal regression: after finishing, nothing is ever due or missed', s.missed === 0 && s.unknown === 0 && s.due === 0 && BR.due(S, later) === null && BR.welcomeBack(S, later + 30 * DAY) === null, lines(s));
  const card = clientCard({ id: 'g', name: 'Goal Done', care: careSummary(S, later) }, [], [{ at: NOW }], [], { now: later });
  check('goal regression: the coach sees "paused" by choice, not inactive', card.status === 'paused' && /Finished their plan by choice/.test(card.reason), card.status);
}

/* Four facts, never one ----------------------------------------------------------------------------------------- */
{ const S = person([4]); OPP.trackPlan(S, NOW - 42 * DAY);
  const p = BR.proposal(S, 'time', { now: NOW }); BR.applyToday(S, p, NOW); train(S, NOW + 3600e3); OPP.recordFelt(S, T, 'hard', NOW);
  const d = OPP.range(S, T, T, NOW + 4 * 3600e3)[0];
  check('four facts: prescribed 45, accepted 30, done in the app, felt hard', d.prescribed.minutes === 45 && d.adjustment.mins === 30 && d.done === 'app' && d.felt === 'hard' && d.equivalence === 'unknown', lines(d));
  check('four facts: a 30-minute version is never called the same as 45 minutes', /isn't the same work as the full session/.test(OPP.factsLine(d)));
  check('four facts: one-off exceptions never touch plan.days or plan.minutes', S.plan.minutes === 45 && lines(S.plan.days) === '[4]');
}

console.log(fails ? `\n${fails} failing` : '\ncoach-intel stories: all pass');
process.exit(fails ? 1 : 0);
