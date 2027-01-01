// General running goes on after its 8 weeks (31 Dec 2026): a 3-month run of the app sat on the same "lighter week", 10.4 km, from week 8
// to week 12, with the gym days cut as well. Run: node tests/base-goes-on.test.mjs
import test from 'node:test'; import a from 'node:assert/strict';
import { runWeek, planPhase } from '../js/run-adapter.js'; import { hybridWeek } from '../js/hybrid.js';
const km = w => Math.round(w.sessions.reduce((s, x) => s + (x.km || 0), 0) * 10) / 10, long = w => Math.max(...w.sessions.map(s => s.km || 0));
const S = { run: {}, profile: {} };
test('one lighter week in four, for a year', () => { for (const days of [2, 3, 4, 5]) for (const slower of [false, true]) for (const st of [S, undefined]) for (let w = 1; w <= 52; w++) {
  const r = runWeek('general', { days, week: w, slower, S: st, v2: true }); if (w % 4) a.notEqual(r.kind, 'easy week', `${days} days, week ${w}`); else a.equal(r.kind, 'easy week', `${days} days, week ${w}`); a.equal(r.sessions.length, days); } });
test('the distance goes on from where the runner is, in small steps, and stops growing at the plan\'s own top', () => { for (const days of [3, 4, 5]) for (const weeklyKm of [undefined, 10, 18]) {
  const W = Array.from({ length: 52 }, (_, i) => runWeek('general', { days, week: i + 1, S, v2: true, weeklyKm })), b = W.filter((_, i) => (i + 1) % 4);
  a.ok(km(b.at(-1)) >= km(b[0]), `${days}`); for (let i = 1; i < b.length; i++) { a.ok(km(b[i]) <= km(b[i - 1]) * 1.15 + .6, `${days} days ${weeklyKm}: ${km(b[i - 1])} to ${km(b[i])}`); a.ok(km(b[i]) >= km(b[i - 1]) * .8, `${days} days ${weeklyKm}: drop ${km(b[i - 1])} to ${km(b[i])}`); a.ok(long(b[i]) <= Math.max(...b.slice(0, i).map(long)) * 1.1 + .11, `long run ${i}`); }
  a.ok(Math.max(...b.map(km)) < 30); } });
test('the first 8 weeks are exactly as before', () => a.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].map(w => km(runWeek('general', { days: 4, week: w, S, v2: true }))), [12.2, 12.5, 12.8, 9, 12.8, 13.2, 14.2, 10.4]));
test('the gym days are not cut week after week, and life after a race moves on too', () => { for (let w = 9; w <= 24; w++) a.equal(hybridWeek({ run: { goal: 'general', days: 4, v2: true }, side: { kind: 'gym', goal: 'strength', days: 1 }, week: w, S }).deload, w % 4 === 0, `week ${w}`);
  const k = Array.from({ length: 30 }, (_, i) => { const p = planPhase({ goal: 'k10', planWeeks: 10 }, i + 11); return runWeek(p.goal, { days: 4, week: p.week, S, v2: true }).kind; }); a.equal(k.filter(x => x === 'easy week').length, 7); });
