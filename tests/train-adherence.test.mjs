// js/train-adherence.js: a one-set day is a short session, not a full one (build 2, 23 Dec 2026).
import assert from 'node:assert/strict';
import { trainDays, weekAdherence, adherenceWeeks, dayLine, ADH, ADH_RULE } from '../js/train-adherence.js';
import { clientCard, weekStart } from '../js/dash.js';
import { weekSummary } from '../js/share.js';

let n = 0; const t = (name, f) => { f(); n++; };
const at = (d, h = 18) => new Date(2026, 11, d, h).getTime();           // Dec 2026: the 21st is a Monday
const NOW = at(24, 20), WK = weekStart(NOW);
const set = (d, i = 0, o = {}) => ({ at: at(d) + i * 60000, ex: 'squat', name: 'Squat', reps: 8, kg: 50, ...o });
const many = (d, k) => Array.from({ length: k }, (_, i) => set(d, i));

t('a one-set day is short; six working sets is full; warm-ups and demo sets do not count', () => {
  assert.equal(ADH.FULL_SETS, 6); assert.match(ADH_RULE, /judgement/);
  const ds = trainDays([set(21), ...many(22, 6), ...many(23, 5), set(23, 9, { type: 'W' }), set(23, 10, { demo: true })]);
  assert.deepEqual(ds.map(d => [d.day, d.sets, d.kind]), [['2026-12-21', 1, 'short'], ['2026-12-22', 6, 'full'], ['2026-12-23', 5, 'short']]);
});

t('20 minutes of cardio or a class is a full session; 10 minutes is short', () => {
  const ds = trainDays([{ at: at(21), ex: 'bike', reps: 1, mins: 25 }, { at: at(22), ex: 'video:x', reps: 0, secs: 600 }, { at: at(23), ex: 'plank', reps: 0, secs: 60 }, { at: at(23, 19), ex: 'run', reps: 1, mins: 10 }, { at: at(23, 20), ex: 'row', reps: 1, mins: 10 }]);
  assert.deepEqual(ds.map(d => d.kind), ['full', 'short', 'full']); assert.equal(ds[2].minutes, 21);
});

t('this week: full and short counted apart, the goal is met by full sessions only', () => {
  const sets = [set(21), ...many(22, 7), ...many(23, 8), set(24)];
  const a = weekAdherence(sets, { now: NOW, weekStart: WK, goal: 3 });
  assert.equal(a.full, 2); assert.equal(a.short, 2); assert.equal(a.hit, false);
  assert.equal(a.line, '2 of 3 full sessions this week, 2 short ones'); assert.equal(a.chip, '2+2/3');
  assert.equal(weekAdherence([...sets, ...many(24, 6)], { now: NOW, weekStart: WK, goal: 3 }).hit, true);
  assert.equal(weekAdherence([], { now: NOW, weekStart: WK, goal: 3 }).line, '0 of 3 full sessions this week');
  assert.doesNotMatch(a.line + ADH_RULE, /missed|failed|lazy|behind|risk/i);
  assert.equal(dayLine(a.days[0]), '21/12: 1 set (short)');
});

t('server-shaped rows (ISO dates, tombstones) work too', () => {
  const rows = many(22, 6).map(s => ({ ...s, at: new Date(s.at).toISOString() })).concat([{ at: new Date(at(23)).toISOString(), ex: 'squat', reps: 5, kg: 60, deleted_at: 'x' }]);
  const ds = trainDays(rows); assert.equal(ds.length, 1); assert.equal(ds[0].kind, 'full');
});

t('six weeks, oldest first', () => {
  const w = adherenceWeeks([...many(22, 6), set(15), ...many(9, 6)], { now: NOW, weekStart: WK, weeks: 6 });
  assert.equal(w.length, 6); assert.deepEqual(w.slice(-3).map(x => [x.full, x.short]), [[1, 0], [0, 1], [1, 0]]);
});

t('coach card: three one-set days no longer read as the weekly goal hit', () => {
  const p = { id: 'c1', name: 'Test', weekly_goal: 3, last_seen: new Date(NOW).toISOString() };
  const card = clientCard(p, [set(21), set(22), set(23)].map(s => ({ ...s, at: new Date(s.at).toISOString() })), [], [], { now: NOW });
  assert.equal(card.daysTrained, 3);                        // kept for older views
  assert.equal(card.adh.full, 0); assert.equal(card.adh.short, 3);
  assert.equal(card.reason, '0 of 3 full sessions this week, 3 short ones'); // was "Weekly goal hit"
  const full = clientCard(p, [...many(21, 6), ...many(22, 6), ...many(23, 6)].map(s => ({ ...s, at: new Date(s.at).toISOString() })), [], [], { now: NOW });
  assert.equal(full.reason, 'Weekly goal hit'); assert.equal(full.adhWeeks.length, 6);
});

t('the member\'s weekly update names short sessions apart', () => {
  const txt = weekSummary({ profile: { weeklyGoal: 3 }, sessions: [set(21), ...many(22, 6)], checkins: [] }, { now: NOW });
  assert.match(txt, /Sessions: 1 full, 1 short/);
});

console.log(`train-adherence: ${n} tests passed`);
