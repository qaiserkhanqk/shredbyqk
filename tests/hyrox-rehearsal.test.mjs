// HYROX race rehearsal (js/hybrid-rehearsal.js, 27 Dec 2026). Run: TZ=Asia/Dubai node tests/hyrox-rehearsal.test.mjs
import * as R from '../js/hybrid-rehearsal.js';
import { restRuns, restart } from '../js/run-realign.js';

let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok ? '  — ' + JSON.stringify(d).slice(0, 500) : ''}`); };
const T0 = new Date(2026, 11, 20, 9).getTime(), D = 864e5, reload = S => JSON.parse(JSON.stringify(S));
/** Do a whole rehearsal: each part takes secs(i) seconds. */
function go(S, { format = 'half', weights = 'men', note = '', at = T0, secs = () => 240, parts = 99, rpe = 8 } = {}) {
  R.start(S, { format, weights, note, now: at }); let t = at; const n = Math.min(parts, R.segments(format).length);
  for (let i = 0; i < n; i++) { t += secs(i) * 1000; R.mark(S, t); } if (n < R.segments(format).length) R.stopHere(S); return R.save(S, { rpe });
}
check('full: 8 runs and 8 stations in race order', R.segments('full').length === 16 && R.segments('full').filter(s => s.kind === 'run').length === 8 && R.segments('full')[1].id === 'ski' && R.segments('full')[15].id === 'wallBalls');
check('half: the first 4 rounds, as the plan sets it', R.segments('half').map(s => s.id).join() === 'run1,ski,run2,sledPush,run3,sledPull,run4,bbj');

// ---- may it start
const clear = { gate: { exercise: true }, guards: { active: [] }, areas: [] };
check('all clear: it may start', R.stopFor(clear, {}, '2026-12-20') === '');
check('unreadable checks: no', !!R.stopFor({ ...clear, gate: null }) && !!R.stopFor({ ...clear, guards: null }));
check('every gate reason stops it, a rest or recovery day too', ['doctor', 'warning', 'ill', 'hold', 'pause', 'finished', 'rest', 'recover'].every(reason => R.stopFor({ ...clear, gate: { exercise: false, reason, text: `t ${reason}` } }) === `t ${reason}`));
check('pain question due, a sore area, no running, no hard running: no', [{ painDue: { area: 'Knee' } }, { areas: ['shoulder'] }, { guards: { active: ['stage.care-limit'] } }, { guards: { active: ['pregnancy.safer'] } }, { guards: { active: ['bp-heart.no-max'] } }].every(x => !!R.stopFor({ ...clear, ...x })));
{ const S = {}; restRuns(S, '2026-12-20'); check('runs resting: no', !!R.stopFor(clear, S, '2026-12-20')); restart(S, 'ease', '2026-12-20'); check('easing back in: no', !!R.stopFor(clear, S, '2026-12-20')); restart(S, 'carry', '2026-12-20'); check('carrying on: yes', !R.stopFor(clear, S, '2026-12-20')); }

// ---- the clock
{ let S = {}; R.start(S, { format: 'half', weights: 'women', now: T0 }); R.mark(S, T0 + 300e3);
  S = reload(S); const p = R.progress(S.hyroxRehearsal.live, T0 + 1500e3);
  check('closed for 20 minutes: the time is still right', p.seg.id === 'ski' && p.part === 1200 && p.total === 1500, p);
  check('a slip of a second tap does not count', R.mark(S, T0 + 300e3 + 400) === false && S.hyroxRehearsal.live.marks.length === 1);
  check('a phone clock set back does not break it', R.mark(S, T0) === false && R.progress(S.hyroxRehearsal.live, T0).part === 0);
  check('a second start keeps the one under way', R.start(S, { format: 'full', now: T0 + 9e6 }).format === 'half');
  R.mark(S, T0 + 600e3); R.unmark(S); check('undo the last tap', R.progress(S.hyroxRehearsal.live, T0 + 700e3).seg.id === 'ski' && R.progress(S.hyroxRehearsal.live, T0 + 700e3).part === 400);
  check('not saved while it runs', R.save(S) === null); R.stopHere(S); check('stopped: the clock stands at the last tap', R.progress(S.hyroxRehearsal.live, T0 + 9e6).total === 300);
  R.stopHere(S, false); check('…carry on', !R.isOver(S.hyroxRehearsal.live)); R.drop(S); check('delete while running leaves nothing', !S.hyroxRehearsal.live && !S.sessions && !S.loads); }
{ const S = {}; R.start(S, { format: 'full', now: T0 }); R.stopHere(S); check('stopped before the first tap: nothing to save', R.save(S) === null); }

// ---- saved, and in the training record once
{ const S = { sessions: [{ at: 1, workoutId: 'x' }], loads: [{ at: 1, rpe: 5, minutes: 20 }] }, e = go(S, { format: 'full', secs: i => 200 + i, rpe: 9 });
  check('a time for every part', e.segs.length === 16 && e.segs[3].secs === 203 && R.isWhole(e) && !S.hyroxRehearsal.live);
  const s = S.sessions.filter(x => x.workoutId === e.id), l = S.loads.filter(x => x.rehearsalId === e.id);
  check('one session and one load', s.length === 1 && l.length === 1 && s[0].km === 8 && s[0].secs === R.totalOf(e) && l[0].rpe === 9 && l[0].minutes === Math.round(R.totalOf(e) / 60));
  check('a bad time changes nothing', R.edit(S, e.id, { times: { run1: '5:00', ski: '4:75' } }).bad === 'ski' && S.hyroxRehearsal.list[0].segs[0].secs === 200);
  check('edit', R.edit(S, e.id, { times: { run1: '5:00' }, weights: 'other', note: ' 100 kg sled ', rpe: 7 }).ok && S.hyroxRehearsal.list[0].segs[0].secs === 300 && S.hyroxRehearsal.list[0].note === '100 kg sled');
  check('…the record follows, still once', S.sessions.filter(x => x.workoutId === e.id).length === 1 && S.sessions.at(-1).secs === R.totalOf(S.hyroxRehearsal.list[0]) && S.loads.filter(x => x.rehearsalId === e.id)[0].rpe === 7);
  check('delete takes it out everywhere and nothing else', R.remove(S, e.id) && !S.hyroxRehearsal.list.length && S.sessions.length === 1 && S.loads.length === 1); }

// ---- beside last time
{ const S = {}; const a = go(S, { secs: () => 240 }), f = go(S, { format: 'full', at: T0 + D }), b = go(S, { at: T0 + 2 * D, secs: i => (i === 1 ? 228 : i === 2 ? 250 : 240) });
  const L = S.hyroxRehearsal.list; check('last time is the same length only', R.lastOf(L, 'half', b.at) === L.find(x => x.id === a.id) && R.lastOf(L, 'full', f.at) === null);
  const c = R.compare(b, R.lastOf(L, 'half', b.at));
  check('each part beside last time, with the difference', c.rows[1].prev === 240 && c.rows[1].diff === -12 && R.diffText(-12) === '0:12 faster' && c.rows[2].diff === 10 && R.diffText(10) === '0:10 slower' && R.diffText(0) === 'same' && c.totalDiff === -2, c);
  check('same weights: no note', c.weights === 'same');
  const none = R.compare(b, f); check('a half is never set beside a full, even if asked', none.rows.every(r => r.diff === null) && none.weights === null && none.totalDiff === null);
  check('the first time: nothing beside it', R.compare(a, null).rows.every(r => r.prev === null)); }
{ const S = {}, a = go(S, { weights: 'men' }), b = go(S, { weights: 'menPro', at: T0 + D }), c = R.compare(b, a), w = Object.fromEntries(c.rows.map(r => [r.id, r.weight]));
  check('different weights are said, on the weighted stations only', c.weights === 'different' && w.sledPush === 'different' && w.ski === 'same' && w.run1 === null, w);
  const u = go(S, { weights: '', at: T0 + 2 * D }); check('weights not noted: "may have been"', R.compare(u, b).weights === 'unknown');
  const o1 = go(S, { weights: 'other', note: '80 kg', at: T0 + 3 * D }), o2 = go(S, { weights: 'other', note: '80  KG', at: T0 + 4 * D }); check('the same words typed again are the same weights', R.compare(o2, o1).weights === 'same');
  const d = go(S, { weights: 'doubles', at: T0 + 5 * D }); check('doubles beside singles is different work', R.compare(d, b).weights === 'different'); }
{ const S = {}, a = go(S), b = go(S, { at: T0 + D, parts: 3 }); const c = R.compare(b, a); check('part done: parts are compared, totals are not', c.rows.length === 3 && c.rows[0].diff === 0 && c.totalDiff === null); }

check('times are read and written the same way', R.parseTime('4:35') === 275 && R.parseTime('1:02:03') === 3723 && R.fmt(3723) === '1:02:03' && R.fmt(65) === '1:05' && ['', '4', '4:7', '4:60', '0:00', '9:99:00', 'x'].every(v => R.parseTime(v) === null));
check('damaged saved data does not stop it', [7, [], { list: 3, live: 5 }].every(x => { const S = { hyroxRehearsal: x }; R.peek(S); return !!go(S); }));
{ const S = {}; R.peek(S); R.lastOf([], 'full'); check('nothing is saved until it is used', !Object.keys(S).length); }
console.log(fails ? `\n${fails} failed` : '\nall passed'); process.exit(fails ? 1 : 0);
