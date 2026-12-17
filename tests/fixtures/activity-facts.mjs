// Acceptance fixtures for "one reliable description of what the person did" (owner's brief §2, 17 Dec 2026).
// Synthetic data only. Each fixture is read by every consumer (Home's wins, the monthly story, meaningful days,
// "back after a break", and both competition versions), so tests/activity-facts.test.mjs can assert exact output and
// a before/after run can be made against older code by passing other modules to outputs().
const DXB = 'Asia/Dubai', KHI = 'Asia/Karachi';
const at = (key, hm, off = '+04:00') => new Date(`${key}T${hm}:00${off}`).getTime();
const STR = { plan: { days: [1, 3, 5] }, program: { days: 3 }, profile: { weight: 80, startedAt: at('2026-11-01', '09:00') } };
const stamp = (id, key, hm, extra = {}) => ({ workoutId: 'w-' + id, opportunityId: 'o-' + id, workoutStart: at(key, hm), workoutDay: key, workoutSlot: +hm.slice(0, 2) < 12 ? 'am' : 'pm', workoutZone: DXB, ...extra });
const set = (id, key, hm, extra = {}) => ({ ...stamp(id, key, hm), at: at(key, hm), ex: 'squat', reps: 5, kg: 60, ...extra });
const done = (id, key, status = 'completed', extra = {}) => ({ id: 'o-' + id, workoutId: 'w-' + id, day: key, slot: 'pm', status, at: at(key, '20:00'), rev: 1, ...extra });
const NOW16 = at('2026-12-16', '21:00'); // Wednesday, a planned strength day (Mon/Wed/Fri)
const DEC = (days, hm = '18:00') => days.map(d => `2026-12-${String(d).padStart(2, '0')}`);

export const FIXTURES = [
  { name: 'one squat rep in an unfinished three-day programme', key: '2026-12-16', now: NOW16, tz: DXB,
    S: { ...STR, sessions: [set('a', '2026-12-16', '18:00', { reps: 1, planSets: 3 })] } },
  { name: 'a prescribed single-set completion', key: '2026-12-16', now: NOW16, tz: DXB,
    S: { ...STR, sessions: [set('b', '2026-12-16', '18:00', { reps: 5, planSets: 1 })], opportunities: [done('b', '2026-12-16')] } },
  { name: 'a replacement session (approved run instead of the strength session)', key: '2026-12-16', now: NOW16, tz: DXB,
    S: { ...STR, sessions: [{ ...stamp('r', '2026-12-16', '18:00'), at: at('2026-12-16', '18:40'), ex: 'run', name: 'Run', reps: 0, guided: true, kind: 'run', km: 5 }],
      opportunities: [done('r', '2026-12-16', 'completed', { kind: 'run', replaces: 'plan-2026-12-16', approved: true })] } },
  { name: 'an incomplete hybrid day (strength stopped early, run done)', key: '2026-12-16', now: NOW16, tz: DXB,
    S: { ...STR, sessions: [set('h', '2026-12-16', '07:00'), set('h', '2026-12-16', '07:05', { setId: 'h2' }), set('h', '2026-12-16', '07:10', { setId: 'h3' }),
      { at: at('2026-12-16', '18:30'), ex: 'run', name: 'Run', reps: 0, secs: 0, good: 0, guided: true, kind: 'run', km: 5 }],
      opportunities: [{ ...done('h', '2026-12-16', 'stopped'), slot: 'am' }] } },
  { name: 'one 4 km run, no linked strength session', key: '2026-12-16', now: NOW16, tz: DXB,
    S: { ...STR, sessions: [{ at: at('2026-12-16', '18:30'), ex: 'run', name: 'Run', reps: 0, secs: 0, good: 0, guided: true, kind: 'run', km: 4 }] } },
  { name: 'two rehab sessions ten days apart', key: '2026-12-16', now: NOW16, tz: DXB,
    S: { profile: STR.profile, plan: { days: [] }, rehab: { active: { checkins: [{ at: at('2026-12-06', '18:00'), during: 2, after: 1 }, { at: at('2026-12-16', '18:00'), during: 2, after: 1 }] } } } },
  { name: 'symptom notes alone', key: '2026-12-16', now: NOW16, tz: DXB,
    S: { profile: STR.profile, plan: { days: [] }, rehab: { active: { checkins: [{ at: at('2026-12-16', '08:00'), after: 4, nextMorning: 4 }] } } } },
  { name: 'invalid or deleted events', key: '2026-12-16', now: NOW16, tz: DXB,
    S: { ...STR, sessions: [set('x', '2026-12-16', '18:00', { deleted: true }), set('y', '2026-12-16', '18:10', { invalid: true }), set('z', '2026-12-16', '18:20')],
      opportunities: [done('z', '2026-12-16', 'deleted')] } },
  { name: 'a medical hold (rehab paused after a warning sign) part-way through the month', key: '2026-12-05', month: '2026-12', now: at('2027-01-02', '10:00'), tz: DXB,
    S: { ...STR, sessions: DEC([2, 4]).map((k, i) => set('m' + i, k, '18:00')).concat(set('m9', '2026-12-05', '10:00')),
      opportunities: [...DEC([2, 4]).map((k, i) => done('m' + i, k)), { ...done('m9', '2026-12-05'), slot: 'am' }],
      rehab: { active: { paused: { at: at('2026-12-06', '09:00'), level: 'soon', where: 'Session stopped', reason: 'warning sign' }, checkins: [] } } } },
  { name: 'a silent watch reconnect (the same sets imported twice)', key: '2026-12-16', now: NOW16, tz: DXB,
    S: { ...STR, sessions: [set('d', '2026-12-16', '18:00', { setId: 's1' }), set('d', '2026-12-16', '18:05', { setId: 's2' }),
      ...[0, 1].flatMap(() => [{ at: at('2026-12-16', '18:00'), ex: 'squat', reps: 5, kg: 60, setId: 's1', sameWorkoutAs: 'w-d', device: 'watch' }, { at: at('2026-12-16', '18:05'), ex: 'squat', reps: 5, kg: 60, setId: 's2', sameWorkoutAs: 'w-d', device: 'watch' }])],
      opportunities: [done('d', '2026-12-16')] } },
  { name: 'two devices (phone and watch sets of one workout)', key: '2026-12-16', now: NOW16, tz: DXB,
    S: { ...STR, sessions: [set('t', '2026-12-16', '18:00', { setId: 'p1' }), { at: at('2026-12-16', '18:04'), ex: 'squat', reps: 5, kg: 60, setId: 'w1', sameWorkoutAs: 'w-t', device: 'watch' }],
      opportunities: [done('t', '2026-12-16')] } },
  { name: 'a session edit (finished, then corrected to stopped early)', key: '2026-12-16', now: NOW16, tz: DXB,
    S: { ...STR, sessions: [set('e', '2026-12-16', '18:00', { setId: 'e1' }), set('e', '2026-12-16', '18:05', { setId: 'e2', reps: 6 })],
      opportunities: [done('e', '2026-12-16'), { ...done('e', '2026-12-16', 'stopped'), rev: 2, at: at('2026-12-16', '20:30') }] } },
  { name: 'a move from Dubai to Karachi near midnight', key: '2026-12-16', now: at('2026-12-17', '12:00', '+05:00'), tz: KHI,
    S: { ...STR, sessions: [{ ...set('k', '2026-12-16', '23:40'), setId: 'k1' }, { ...set('k', '2026-12-16', '23:40'), at: at('2026-12-16', '23:58'), setId: 'k2' }],
      opportunities: [{ ...done('k', '2026-12-16'), at: at('2026-12-17', '00:05') }] } },
  { name: 'a plan change part-way through the month', key: '2026-12-15', month: '2026-12', now: at('2027-01-02', '10:00'), tz: DXB,
    S: { ...STR, plan: { days: [2, 4] }, opps: { v: 1, revs: [{ rev: 1, from: '2026-11-01', days: [1, 3, 5] }, { rev: 2, from: '2026-12-14', days: [2, 4] }] },
      sessions: DEC([2, 4, 7, 9, 11, 15, 17, 22]).map((k, i) => set('p' + i, k, '18:00')),
      opportunities: DEC([2, 4, 7, 9, 11, 15, 17, 22]).map((k, i) => done('p' + i, k)) } },
];

/** Every consumer's reading of one fixture. mods: { wins, winstory, usage, evidence, leaderboard, season, periods }. */
export function outputs(m, fx) {
  const { S, key, now, tz } = fx, o = { now, tz, uid: 'u1' };
  const w = m.wins.dayWins(S, { ...o, key });
  const tr = w.filter(x => ['training', 'rehab', 'mind', 'return'].includes(x.cat)).map(x => `${x.cat}: ${x.title}${x.cat === 'training' ? ` (${x.why})` : ''}`);
  const st = m.winstory.monthStory(S, fx.month || key.slice(0, 7), o);
  const story = st.wins.filter(x => x.cat === 'training').map(x => x.text);
  const meaningful = m.usage.meaningfulDays(S, { now, tz }).includes(key);
  const active = m.evidence.activeDays(S, { now, tz }).includes(key);
  const mon = m.evidence.mondayOf(key);
  const v1 = m.leaderboard.weekScore(S, m.periods.compWeekStart(new Date(`${key}T12:00:00+04:00`).getTime()), now);
  const v2 = m.season.weekPoints(S, mon, { now, tz });
  return { wins: tr, story, meaningful, active, v1: `${v1.trainDays} training day(s), ${v1.parts.train} pts`, v2: `${v2.how.training}${v2.points.training != null ? `, ${Math.round(v2.points.training * 10) / 10} pts` : ''}` };
}
