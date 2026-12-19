// Competition and personal dates across Pakistan and Dubai (follow-up brief 19 Dec 2026, Phase 8). Every instant is
// written in UTC with its Dubai and Karachi wall clocks beside it, so the file means the same whichever zone the
// computer is in. Run in both: TZ=Asia/Dubai and TZ=Asia/Karachi node tests/competition-tz-1219.test.mjs
// Rule under test: competition periods use the community's explicit time zone (Asia/Dubai today); personal history
// uses the member's intended local day (the day a workout started). Synthetic members only.
import { boardRows, weekKey, monthOfWeek, weekScore } from '../js/leaderboard.js';
import { compWeekKey, compWeekStart, legacyMonthOf, parse, ZONES } from '../js/periods.js';
import { phaseOf, act, awardKey, eligibility, proposeAwards, GRACE_MS } from '../js/awards.js';
import { planUploads } from '../js/scoresync.js';
import { sessionsFrom } from '../js/twin/records.js';
import { keyOf } from '../js/evidence.js';
import { readFileSync } from 'node:fs';

let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d !== undefined ? '  — ' + JSON.stringify(d).slice(0, 300) : ''}`); };
const U = iso => Date.parse(iso);
const DXB = ZONES.AE, KHI = ZONES.PK;

/* ---------- 1. Coach and member rankings agree at the week boundary ---------- */
// Reproduced (before): js/coach-extra.js ranked the coach's weekly board, MVP and "top ten" group by weekKey(Date.now())
// on the coach computer's own clock, and the month by monthOfWeek(). Sunday 20 Dec 23:30 Dubai is Monday 00:30 in
// Karachi: a coach there saw next week's empty board while members (js/board-ui.js compWeekKey) saw this week.
{
  const t = U('2026-12-20T19:30:00Z'); // Sun 20 Dec 23:30 Dubai · Mon 21 Dec 00:30 Karachi
  const scores = [{ client_id: 'a', week: '2026-12-14', score: 70 }, { client_id: 'b', week: '2026-12-14', score: 85 }, { client_id: 'c', week: '2026-12-14', score: 70 },
    { client_id: 'a', week: '2026-12-21', score: 5 }];
  const member = scores.filter(s => s.week === compWeekKey(t)).sort((x, y) => y.score - x.score); // what the server ranks for the phones
  const coach = boardRows(scores, 'week', { now: t });
  ok('the coach board is the members\' week (community clock), not the coach computer\'s', coach.length === 3 && coach.every(r => r.week === '2026-12-14'), coach);
  ok('…same order and shared ranks: b first, a and c tied second', coach.map(r => `${r.client_id}${r.rank}`).join() === 'b1,a2,c2' && coach[0].client_id === member[0].client_id);
  ok('one minute after Dubai midnight the new week starts for everyone', boardRows(scores, 'week', { now: U('2026-12-20T20:01:00Z') }).map(r => r.client_id).join() === 'a');
  ok('the phone-clock helper still differs in Karachi (why the coach must not use it)', process.env.TZ !== KHI || weekKey(t) === '2026-12-21');
  const src = readFileSync(new URL('../js/coach-extra.js', import.meta.url), 'utf8');
  ok('the coach page no longer ranks by its own clock', !/weekKey\(Date\.now\(\)\)|monthOfWeek\(\)/.test(src) && /boardRows\(board\.scores/.test(src));
}

/* ---------- 2. Month boundary (top three) ---------- */
{
  const t = U('2027-01-03T19:30:00Z'); // Sun 3 Jan 23:30 Dubai · Mon 4 Jan 00:30 Karachi: December's last board week
  const scores = [['a', '2026-11-30', 60], ['a', '2026-12-07', 60], ['a', '2026-12-14', 60], ['a', '2026-12-21', 60], ['a', '2026-12-28', 60],
    ['b', '2026-12-28', 90], ['c', '2027-01-04', 99]].map(([client_id, week, score]) => ({ client_id, week, score }));
  const rows = boardRows(scores, 'month', { now: t });
  ok('the month board is December (Thursday rule, community clock), not January', legacyMonthOf(t).id === 'LM2026-12' && rows.some(r => r.client_id === 'a') && !rows.some(r => r.client_id === 'c'), rows);
  ok('…and the phone-clock month would have said January in Karachi', process.env.TZ !== KHI || monthOfWeek(t) === '2027-01');
}

/* ---------- 3. Period boundaries in each community zone ---------- */
{
  ok('Dubai community: Sunday 23:59:59 is last week, Monday 00:00 is the new week', compWeekKey(U('2026-12-20T19:59:59Z'), DXB) === '2026-12-14' && compWeekKey(U('2026-12-20T20:00:00Z'), DXB) === '2026-12-21');
  ok('Pakistan community: the same boundary an hour earlier in UTC', compWeekKey(U('2026-12-20T18:59:59Z'), KHI) === '2026-12-14' && compWeekKey(U('2026-12-20T19:00:00Z'), KHI) === '2026-12-21');
  ok('one instant, two communities: 19:30 UTC Sunday is still last week in Dubai, already next week in Karachi', compWeekKey(U('2026-12-20T19:30:00Z'), DXB) === '2026-12-14' && compWeekKey(U('2026-12-20T19:30:00Z'), KHI) === '2026-12-21');
  const dec = legacyMonthOf(U('2026-12-15T08:00:00Z'), DXB), decK = legacyMonthOf(U('2026-12-15T08:00:00Z'), KHI);
  ok('December closes at Monday 4 Jan 00:00 in each community\'s own clock', new Date(dec.closesAt).toISOString() === '2027-01-03T20:00:00.000Z' && new Date(decK.closesAt).toISOString() === '2027-01-03T19:00:00.000Z');
  ok('phases: open → grace (24 h for late syncs) → review, per community', phaseOf(dec, dec.closesAt - 1) === 'open' && phaseOf(dec, dec.closesAt) === 'grace' && phaseOf(dec, dec.closesAt + GRACE_MS) === 'review'
    && phaseOf(decK, decK.closesAt) === 'grace' && phaseOf(decK, dec.closesAt + GRACE_MS - 3600e3) === 'review');
  ok('a period id parses back to the same period in each zone', parse('LM2026-12', DXB).closesAt === dec.closesAt && parse('LM2026-12', KHI).closesAt === decK.closesAt);
}

/* ---------- 4. Midnight workouts ---------- */
{
  // Competition: a set at 23:50 Dubai on Sunday counts in that Dubai week wherever the phone is (a Karachi phone reads
  // 00:50 Monday). Personal history: the workout keeps the day it started on the member's own clock.
  const late = U('2026-12-20T19:50:00Z'), S = { plan: { days: [0, 3] }, sessions: [{ at: late, ex: 'squat', reps: 8, kg: 60 }] };
  const thisWk = weekScore(S, compWeekStart(late), late + 3600e3, { rule: 'v1' }), nextWk = weekScore(S, compWeekStart(late + 3600e3), late + 3600e3, { rule: 'v1' });
  ok('competition: the 23:50 Dubai set scores in the Dubai week it was done', thisWk.parts.train > 0 && nextWk.parts.train === 0, [thisWk.parts, nextWk.parts]);
  const kDay = keyOf(late, KHI), dDay = keyOf(late, DXB);
  ok('personal: the same instant is Sunday for a Dubai member and Monday for a Karachi member', dDay === '2026-12-20' && kDay === '2026-12-21');
  const crossed = sessionsFrom({ sessions: [{ at: U('2026-12-20T19:10:00Z'), ex: 'squat', reps: 5, workoutId: 'w1', workoutDay: '2026-12-20' }, { at: U('2026-12-20T20:20:00Z'), ex: 'squat', reps: 5, workoutId: 'w1', workoutDay: '2026-12-20' }] }, { subject: 's', day: '2026-12-21', lib: {} });
  ok('personal: a workout that crossed midnight stays one workout on the day it started', crossed.length === 1 && crossed[0].day === '2026-12-20', crossed);
}

/* ---------- 5. Travel ---------- */
{
  // A Dubai member flies to Karachi: the board week does not move with the phone (both runs of this file agree), and a
  // workout started in Dubai keeps its frozen start day after landing.
  const t = U('2026-12-20T19:45:00Z');
  ok('travel: the competition week ignores the phone\'s zone', compWeekKey(t) === '2026-12-14' && compWeekStart(t) === U('2026-12-13T20:00:00Z'));
  const s = sessionsFrom({ sessions: [{ at: U('2026-12-21T05:00:00Z'), ex: 'squat', reps: 5, workoutId: 'w2', workoutDay: '2026-12-20' }] }, { subject: 's', day: '2026-12-21', lib: {} });
  ok('travel: the workout keeps the day it started on', s[0]?.day === '2026-12-20');
}

/* ---------- 6. Late sync ---------- */
{
  // A phone offline across December's close posts its last December week during the 24-hour grace, never after.
  const W = '2026-12-28', sent = { [W]: { score: 40, rev: 1 } }, S = {};
  const at = (iso, tz) => planUploads(S, { now: U(iso), uid: 'u', sent, tz });
  ok('Dubai: inside grace the correction is sent', at('2027-01-04T10:00:00Z', DXB).rows.some(r => r.week === W && r.score === 0));
  ok('Dubai: after grace it waits for the coach\'s review instead', !at('2027-01-04T20:00:00Z', DXB).rows.some(r => r.week === W) && at('2027-01-04T20:00:00Z', DXB).corrections.some(c => c.week === W));
  ok('Pakistan community: grace ends an hour earlier in UTC', !at('2027-01-04T19:30:00Z', KHI).rows.some(r => r.week === W) && at('2027-01-04T19:30:00Z', DXB).rows.some(r => r.week === W));
}

/* ---------- 7. Duplicate settlement, withdrawal, privacy ---------- */
{
  const dec = parse('LM2026-12'), review = dec.closesAt + GRACE_MS + 1;
  const a1 = { state: 'review', place: 1, client_id: 'a', period: dec.id };
  const c1 = act(a1, 'confirm', { role: 'coach', now: review, phase: phaseOf(dec, review) });
  ok('confirming place 1 works once the month is in review', c1.ok && c1.award.state === 'confirmed');
  const dup = act({ ...a1 }, 'confirm', { role: 'coach', now: review + 5, phase: 'review', others: [c1.award] });
  ok('a second confirmation of place 1 (double tap, retry, second tab) is refused', !dup.ok && /already has a confirmed winner/.test(dup.why));
  ok('…and the retry key is the same, so the server stores one award', awardKey('coach1', dec.id, 1) === awardKey('coach1', dec.id, 1));
  ok('the same member cannot take two places', !act({ state: 'review', place: 2, client_id: 'a', period: dec.id }, 'confirm', { role: 'coach', now: review, phase: 'review', others: [c1.award] }).ok);
  ok('confirming during grace (late syncs still arriving) is refused', !act(a1, 'confirm', { role: 'coach', now: dec.closesAt + 60e3, phase: phaseOf(dec, dec.closesAt + 60e3) }).ok);
  const w = act(c1.award, 'withdraw', { role: 'coach', now: review + 10 });
  ok('withdrawal: a confirmed award can be withdrawn, and a withdrawn one cannot be confirmed again', w.ok && w.award.state === 'withdrawn' && !act(w.award, 'confirm', { role: 'coach', now: review + 20, phase: 'review' }).ok);
  const rows = [{ client_id: 'a', score: 90 }, { client_id: 'b', score: 80 }, { client_id: 'c', score: 70 }];
  const members = { a: { optedIn: false, joinedKey: '2026-11-01', activeWeeks: 4 }, b: { optedIn: true, joinedKey: '2026-11-01', activeWeeks: 4 }, c: { optedIn: true, joinedKey: '2026-11-01', activeWeeks: 4 } };
  const { slots, skipped } = proposeAwards(rows, members, dec);
  ok('privacy: a member who left the board (withdrew consent) is never proposed, and says why', slots[0]?.client_id === 'b' && skipped.some(s => s.client_id === 'a' && /private/.test(s.why)), { slots, skipped });
  ok('a coach is never eligible on their own board', !eligibility({ role: 'coach', optedIn: true, joinedKey: '2026-11-01', activeWeeks: 4 }, dec).ok);
  ok('the coach board carries ids and scores only, no names', boardRows([{ client_id: 'x', week: compWeekKey(review), score: 1 }], 'week', { now: review }).every(r => !('name' in r)));
}

console.log(`\ncompetition-tz-1219 (${process.env.TZ || 'system zone'}): ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
