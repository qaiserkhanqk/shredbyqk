// The rehab week: the day ticks and "x of y" come from the same finished sessions (audit brief of 28 Dec 2026, part 3).
// Reproduced before the fix: a check-in dated the coming Wednesday ticked Wednesday, and counted, on the Monday.
// How a stop is really stored (js/ir-safety-forms.js openSessionStop): plan.stops[] at the tap, and plan.paused with
// where 'Session stopped' when a warning sign is reported. It never writes a check-in; the app then asks for one.
// Synthetic people only. Run: TZ=Asia/Dubai node tests/audit28-rehab-week.test.mjs   (also Asia/Karachi)
import * as EV from '../js/evidence.js';
import { rehabWeekDays } from '../js/evidence.js';
import { weekDays } from '../js/rehab-page.js';
import { adherence } from '../js/rehab-adherence.js';
import { dailyCard } from '../js/ir-daily.js';
import { checkinDays, COND, pauseForFlag } from '../js/rehab.js';
import { readFileSync } from 'node:fs';
let n = 0, bad = 0; const ok = (m, c, x = '') => { n++; if (!c) { bad++; console.log('FAIL', m, JSON.stringify(x)); } };
const at = s => new Date(s).getTime(), H = 3600e3, MON = '2026-12-14', TUE = '2026-12-15', WED = '2026-12-16', NOW = at(WED + 'T20:00:00');
const ck = (d, t, o = {}) => ({ at: at(`${d}T${t}:00`), during: 2, after: 2, nextMorning: null, ...o });
const P = (o = {}) => ({ cond: 'lbp', phase: 0, startedAt: at('2026-12-01T09:00:00'), checkins: [], notes: [], tests: [], psfs: [], sessionsPerWeek: 3, ...o });
const S = (p, o = {}) => ({ rehab: { active: p, history: [] }, sessions: [], ...o }), week = (p, o, now = NOW) => rehabWeekDays(S(p, o), p, { now });
const ticks = (p, o, now = NOW) => weekDays(week(p, o, now), now).filter(x => x.done).map(x => x.name).join();
const same = (m, p, want, o, now = NOW) => { const d = week(p, o, now), t = ticks(p, o, now); ok(m, t === want && d.length === (want ? want.split(',').length : 0), [t, d]); };

same('a session on its own, checked in', P({ checkins: [ck(MON, '18:00')] }), 'Monday');
same('two check-ins on one day are one', P({ checkins: [ck(MON, '08:00'), ck(MON, '18:00')] }), 'Monday');
same('a check-in dated later this week is not done yet', P({ checkins: [ck(MON, '18:00'), ck('2026-12-18', '18:00')] }), 'Monday');
same('nor one later today', P({ checkins: [ck(WED, '22:00')] }), '');
same('a pain note is not a session', P({ checkins: [ck(MON, '18:00', { symptomOnly: true }), ck(TUE, '18:00', { during: null })] }), '');
for (const o of [{ deleted: true }, { deletedAt: NOW }, { status: 'deleted' }, { demo: true }, { draft: true }]) same('deleted, demo and draft are not: ' + Object.keys(o), P({ checkins: [ck(MON, '18:00', o)] }), '');
same('last Sunday belongs to last week', P({ checkins: [ck('2026-12-13', '23:30'), ck(MON, '00:10')] }), 'Monday');
same('a check-in that reached this phone late keeps its own day', P({ checkins: [ck(WED, '08:00'), ck(MON, '18:00')] }), 'Monday,Wednesday');
same('the same check-in synced twice is one', P({ checkins: [ck(MON, '18:00'), ck(MON, '18:00')] }), 'Monday');

/* a stop, as the app stores it */
const stop = (d, t) => ({ at: at(`${d}T${t}:00`), answered: 0, asked: 6, signs: null });
same('stopped, nothing else: not done', P({ stops: [stop(TUE, '18:00')] }), '');
same('stopped, then checked in as the app asks: still a stop, not a finish', P({ stops: [stop(TUE, '18:00')], checkins: [ck(TUE, '18:10')] }), '');
same('stopped late, checked in after midnight', P({ stops: [stop(MON, '23:50')], checkins: [ck(TUE, '00:10')] }), '');
same('a finished day before a stop stays done', P({ stops: [stop(TUE, '18:00')], checkins: [ck(MON, '18:00'), ck(TUE, '18:10')] }), 'Monday');
same('checked in first, stopped a later one: the finished one stays', P({ stops: [stop(TUE, '19:00')], checkins: [ck(TUE, '09:00')] }), 'Tuesday');
{ const p = P({ checkins: [ck(TUE, '18:20')] }); pauseForFlag(p, 'urgent', [{ q: 'x' }], 'Session stopped', at(TUE + 'T18:05:00')); same('a pause for a warning sign in the session, in an older record with no stops list', p, ''); }
{ const p = P({ checkins: [ck(TUE, '18:20')] }); pauseForFlag(p, 'assess', [{ q: 'x' }], 'Weekly check-in', at(TUE + 'T18:05:00')); same('a pause from the weekly check-in is not a stopped session', p, 'Tuesday'); }

/* rehab done as a logged workout */
const set = (d, t, o = {}) => ({ at: at(`${d}T${t}:00`), ex: 'gobletSquat', reps: 10, kg: 8, rehab: true, workoutId: 'w1', workoutStart: at(`${MON}T23:40:00`), workoutDay: MON, ...o });
same('a workout across midnight is one session, on the day it started', P({ checkins: [ck(TUE, '00:20')] }), 'Monday', { sessions: [set(MON, '23:50'), set(TUE, '00:10')] });
same('stopped in that workout: not done', P({ stops: [stop(TUE, '00:15')], checkins: [ck(TUE, '00:20')] }), '', { sessions: [set(MON, '23:50'), set(TUE, '00:10')] });
same('rehab sets from before this programme are not its sessions', P({ startedAt: at(TUE + 'T09:00:00') }), '', { sessions: [set(MON, '23:50')] });
{ const old = P({ cond: 'kneeOA', startedAt: at('2026-11-01T09:00:00'), endedAt: at(MON + 'T20:00:00'), checkins: [ck(MON, '18:00')] }), p = P({ startedAt: at(TUE + 'T09:00:00'), checkins: [ck(WED, '18:00')] }), s = { rehab: { active: p, history: [old] }, sessions: [] };
  ok('another injury\'s session is not this one\'s', rehabWeekDays(s, p, { now: NOW }).join() === WED, rehabWeekDays(s, p, { now: NOW })); }
{ const p = P({ checkins: [ck(MON, '18:00')] }), b = JSON.stringify(p); week(p); ok('nothing is written', JSON.stringify(p) === b); }

/* every count on the page agrees */
{ const p = P({ stops: [stop(TUE, '18:00')], checkins: [ck(MON, '18:00'), ck(TUE, '18:10'), ck('2026-12-18', '18:00')] }), s = S(p);
  ok('the planned-and-done card says the same number', adherence(p, { now: NOW, S: s }).thisWeek.done === week(p).length, adherence(p, { now: NOW, S: s }).thisWeek); }
/* independent review, 29 Dec 2026: a finished session keeps its tick when the stop belongs to another one that day */
same('stopped in the morning, a full session in the evening: the evening one is done', P({ stops: [stop(TUE, '08:00')], checkins: [ck(TUE, '18:00')] }), 'Tuesday');
{ const w = (d, h, id) => ['00', '20'].map(m => ({ at: at(`${d}T${h}:${m}:00`), ex: 'gobletSquat', reps: 10, kg: 8, rehab: true, workoutId: id, workoutStart: at(`${d}T${h}:00:00`), workoutDay: d }));
  same('a workout in the morning, another stopped in the evening: the morning one is done', P({ stops: [stop(TUE, '18:30')] }), 'Tuesday', { sessions: [...w(TUE, '08', 'a'), ...w(TUE, '18', 'b')] });
  same('the same, three hours apart', P({ stops: [stop(TUE, '11:30')] }), 'Tuesday', { sessions: [...w(TUE, '08', 'a'), ...w(TUE, '11', 'b')] });
  const load = (p, o) => (EV.rehabLoadDays ? EV.rehabLoadDays(S(p, o), p, { now: NOW }).length : -1);
  ok('rest rule: a stop with no answer still counts as a day used', load(P({ checkins: [ck(MON, '18:00')], stops: [stop(TUE, '18:00')] })) === 2);
  ok('rest rule: a day done as a workout and a stopped day are two', load(P({ stops: [stop(TUE, '18:00')], checkins: [ck(TUE, '18:10')] }), { sessions: w(MON, '08', 'a') }) === 2);
  ok('rest rule: one day is never two', load(P({ stops: [stop(TUE, '18:00'), stop(TUE, '19:00')], checkins: [ck(TUE, '18:10')] })) === 1);
  ok('rest rule: last week and a future stop are left out', load(P({ stops: [stop('2026-12-13', '18:00'), stop('2026-12-18', '18:00')] })) === 0); }
{ const p = P({ startedAt: at('2024-01-01T09:00:00') }), sessions = []; for (let d = 0; d < 1080; d++) { const t = at('2024-01-02T09:00:00') + d * 864e5; p.checkins.push({ at: t + H, during: 2, after: 2 }); for (let i = 0; i < 20; i++) sessions.push({ at: t + i * 6e4, ex: 'squat', reps: 8, kg: 40, workoutId: 'h' + d }); }
  p.checkins.push(ck(MON, '18:00')); const s = S(p, { sessions }); rehabWeekDays(s, p, { now: NOW }); const t0 = process.cpuUsage().user; for (let i = 0; i < 5; i++) rehabWeekDays(s, p, { now: NOW }); const ms = (process.cpuUsage().user - t0) / 5000;
  ok('three years of history: this week is quick to read (it was over 300 ms)', ms < 60 && rehabWeekDays(s, p, { now: NOW }).includes(MON), ms); }
/* what decides rest and progress is not loosened */
{ const p = P({ stops: [stop(TUE, '18:00')], checkins: [ck(MON, '09:00'), ck(TUE, '18:10')], sessionsPerWeek: 2 }), days = week(p).length;
  const card = dailyCard({ S: S(p), cond: COND.lbp, list: [['catCamel', '2 x 8']], week: { done: days, want: 2, load: checkinDays(p.checkins, at(MON + 'T00:00:00')).length }, now: NOW });
  ok('a stopped day still counts towards the week\'s rest: no extra session is offered', days === 1 && card.state === 'resting' && !card.showStart, card.state); }
const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), fn = app.slice(app.indexOf('function rehabWeek(p)'), app.indexOf('function rehabWeek(p)') + 700);
ok('the app uses the shared list for the count, the ticks and the rest rule', /rehabWeekDays\(S, p\)/.test(fn) && /days/.test(fn) && /load: rehabLoadDays\(S, p\)\.length/.test(fn));
console.log(bad ? `audit28-rehab-week: ${bad} of ${n} FAILED` : `audit28-rehab-week: ${n} checks passed`); process.exit(bad ? 1 : 0);
