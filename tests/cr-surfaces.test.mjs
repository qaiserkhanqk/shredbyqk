// Client retention brief, 27 Dec 2026, phases 1, 2 and 7 on the screens the review had not checked: Scorecard, weekly
// report, the assistant's "am I on track?", the low-motivation reply and Daily wins. Each case below failed on 6f8b8663.
// Run in Asia/Karachi, Asia/Dubai and UTC. Synthetic member only.
import fs from 'node:fs';
import { workoutScore } from '../js/scores.js';
import { buildReport, saveWeek, lastWeekStart } from '../js/report.js';
import { corrections } from '../js/assist.js';
import { motivateReply } from '../js/chatbot.js';
import { dayWins } from '../js/wins.js';
import { todayKey } from '../js/opportunity.js';
import { GATE_TEXT } from '../js/activity-gate.js';
let fails = 0, n = 0; const ok = (name, c, d) => { n++; if (!c) fails++; console.log(`${c ? 'ok  ' : 'FAIL'} ${name}${!c && d !== undefined ? '  — ' + JSON.stringify(d) : ''}`); };
const L = (m, d, h = 12, min = 0) => new Date(2026, m - 1, d, h, min).getTime(), NOW = L(12, 27, 13);
const set = (at, x = {}) => ({ at, ex: 'squat', kg: 40, reps: 6, good: 6, workoutId: 'w' + at, workoutDay: todayKey(at), ...x });
const S0 = (sessions, x = {}) => ({ profile: { weeklyGoal: 3 }, plan: { days: [1, 3, 5] }, sessions, ...x });
const daysIn = S => +(/^(\d+) of/.exec(workoutScore(S, NOW).why)?.[1] ?? 0);
const opp = (status, at) => ({ opportunities: [{ id: 'o', day: todayKey(at), workoutId: 'w' + at, status, at, rev: 1, slot: 'am' }] });
/* Scorecard: the same days as Home. */
{ const real = set(L(12, 23));
  ok('scorecard: a real session counts', daysIn(S0([real])) === 1);
  for (const [w, x] of Object.entries({ aborted: { aborted: true }, preview: { preview: true }, 'warm-up': { type: 'W' }, empty: { reps: 0 }, deleted: { deleted: true } })) ok(`scorecard: ${w} is not a training day`, daysIn(S0([real, set(L(12, 25), x)])) === 1, workoutScore(S0([real, set(L(12, 25), x)]), NOW));
  for (const st of ['deleted', 'safety-stop']) ok(`scorecard: a ${st} workout is not a training day`, daysIn(S0([real, set(L(12, 25))], opp(st, L(12, 25)))) === 1);
  ok('scorecard: across midnight is one day', daysIn(S0([set(L(12, 23, 23, 58), { workoutId: 'm', workoutDay: '2026-12-23' }), set(L(12, 24, 0, 2), { workoutId: 'm', workoutDay: '2026-12-23' })])) === 1); }
/* Weekly report. */
{ const ws = lastWeekStart(NOW), ill = { dayBrain: { days: { '2026-12-27': { ill: true } } } }, rep = S => buildReport(S, ws, { now: NOW });
  const S = S0([set(L(12, 1))]), push = /One session this week|more training day|jumping back/;
  ok('report, no restriction: one next step', /One session this week/.test(rep(S).focus));
  const r = rep({ ...S, ...ill }); ok('report, ill today: no "one session", no "jump back in"', !push.test(r.focus + r.wins.join(' ')) && r.focus === GATE_TEXT.ill, [r.focus, r.wins]);
  const stopped = rep({ ...S, rehab: { active: { cond: 'ankleSprain', checkins: [], paused: { where: 'Session stopped', at: NOW } } } }); ok('report, stopped for safety: the same', !push.test(stopped.focus + stopped.wins.join(' ')), [stopped.focus, stopped.wins]);
  const d = L(12, 16); ok('report: a safety-stopped workout is not a training day', rep(S0([set(d)], opp('safety-stop', d))).training.days === 0, rep(S0([set(d)], opp('safety-stop', d))).training);
  const m = rep(S0([set(L(12, 16, 23, 58), { workoutId: 'm', workoutDay: '2026-12-16' }), set(L(12, 17, 0, 2), { workoutId: 'm', workoutDay: '2026-12-16' })])); ok('report: across midnight is one training day', m.training.days === 1, m.training.days); }
{ const d = [14, 16, 18].map(x => set(L(12, x))), S = S0(d); saveWeek(S, NOW - 6 * 864e5); ok('report: the saved copy the coach gets has the same days', Object.values(S.reports)[0]?.days === 3, S.reports); }
/* The assistant and the low-motivation reply. */
{ const c = x => corrections({ now: new Date(NOW), week: { done: 0, goal: 3, ...x } }).join(' ');
  ok('assistant: behind is said when training is open', /behind/.test(c({})));
  ok('assistant: never while training is held', c({ held: true }) === '', c({ held: true }));
  const say = 'I have no motivation'; ok('chat: a lift when training is open', /10 minutes|session/i.test(motivateReply(say)?.body || ''));
  const h = motivateReply(say, { held: GATE_TEXT.ill })?.body || ''; ok('chat: on an ill day it does not say train', h === GATE_TEXT.ill, h);
  const ui = fs.readFileSync(new URL('../js/chatui.js', import.meta.url), 'utf8'), app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  ok('chat and assistant are given today\'s decision', /motivateReply\(text, \{[^\n]*held:/.test(ui) && /week: \{[^\n]*held:/.test(app));
  ok('no "week in review" alert after leaving', /outreachHold\(S\) === 'exit'/.test(app)); }
/* Daily wins: coming back and then stopping for safety. */
{ const t = L(12, 27, 10), S = S0([set(L(12, 10)), set(t, { rehab: true })], opp('safety-stop', t)), w = dayWins(S, { now: NOW, key: '2026-12-27' });
  ok('wins: a return that ended in a safety stop is not cheered as "picked up where you left off"', w.some(x => x.ack) && !w.some(x => x.cat === 'return'), w.map(x => x.title));
  const good = dayWins(S0([set(L(12, 10)), set(t)]), { now: NOW, key: '2026-12-27' }); ok('wins: an ordinary return keeps its quiet word', good.some(x => x.cat === 'return')); }
console.log(fails ? `${fails} of ${n} FAILED` : `cr-surfaces: ALL PASS (${n})`); process.exit(fails ? 1 : 0);
