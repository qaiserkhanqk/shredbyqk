// Activity facts and the after-dinner walk slice (Connected coaching brief §1, 17 Dec 2026). Synthetic fixtures only;
// the numbers are test data, never production copy. Run: TZ=Asia/Dubai node tests/acts.test.mjs
import assert from 'node:assert/strict';
import * as A from '../js/acts.js';
import { dayWins, toCelebrate, remember } from '../js/wins.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };

const DXB = 'Asia/Dubai', KHI = 'Asia/Karachi', MIN = 60e3, D = 864e5;
const at = (iso) => new Date(iso).getTime();
const NOW = at('2026-12-17T21:00:00+04:00'); // Thursday evening in Dubai
const WEEK = '2026-12-14';
const habit = { id: 'walk-after-dinner', kind: 'walk', after: 'Dinner', perWeek: 3 };
const base = () => ({
  goals: { habits: { 'walk-after-dinner': { ...habit, since: at('2026-11-01T00:00:00+04:00') } } },
  food: { log: [
    { meal: 'Dinner', at: at('2026-12-15T19:30:00+04:00'), name: 'daal chawal' },
    { meal: 'Dinner', at: at('2026-12-17T20:00:00+04:00'), name: 'chicken karahi' },
  ] },
  acts: { log: [{ id: 'w1', kind: 'walk', start: at('2026-12-15T20:10:00+04:00'), mins: 25, tz: DXB, at: at('2026-12-15T20:40:00+04:00') }] },
});
const opts = { uid: 'u1', now: NOW, tz: DXB };

// 1. The second after-dinner walk, eight minutes long, logged on the phone.
let S = base();
const w2 = A.logWalk(S, { start: at('2026-12-17T20:40:00+04:00'), mins: 8, tz: DXB, now: NOW, id: 'w2' });
ok(w2 && w2.mins === 8, 'eight-minute walk logged');
eq(A.habitOf(S).perWeek, 3, 'habit read from goals');
let hw = A.habitWeek(S, A.habitOf(S), WEEK, opts);
eq([hw.count, hw.remaining, hw.allLinked], [2, 1, true], 'two after-dinner evenings, one to go');
let line = A.walkLine(hw, { canPlan: true });
eq(line.text, 'You walked after dinner twice this week. One more and you\'ll reach your goal.', 'the brief\'s sentence, computed');
eq(line.action, { id: 'plan-walk', label: 'Plan my next walk' }, 'plan action when a reminder can be set');
eq(A.walkLine(hw, { canPlan: false }).action, null, 'no plan action without scheduling');

// Today's praise: one win, the walk's own id.
const win1 = A.walkWin(S, A.habitOf(S), opts);
ok(win1 && win1.id === 'u1:habit:walk-after-dinner:log:w2', 'praise id is the walk\'s, not the date\'s');
let wins = dayWins(S, opts);
const walkWins = wins.filter(w => w.cat === 'activity' && w.members);
eq(walkWins.length, 1, 'one walk win in today\'s wins');
let cheer = toCelebrate(wins, [], opts);
ok(cheer && cheer.id === win1.id, 'it is celebrated');
let seen = remember([], [cheer.id], cheer.members);

// 2. The watch syncs the same walk later (Apple Health workout, recorded 20:41–20:50). Count stays two.
S.outside = [{ id: 'walking|x', activity: 'walking', start: at('2026-12-17T20:41:00+04:00'), end: at('2026-12-17T20:50:00+04:00'), mins: 9, source: 'Apple Watch' }];
const all = A.walks(S, opts);
eq(all.length, 2, 'phone + watch copy of one walk = one walk');
eq(all[1].devices.sort(), ['phone', 'watch'].sort(), 'both devices recorded on the one walk');
eq(all[1].mins, 9, 'the recorded length is preferred over the typed one');
hw = A.habitWeek(S, A.habitOf(S), WEEK, opts);
eq(hw.count, 2, 'count remains two after the watch sync');
// The same watch row imported twice is still one walk.
S.outside.push({ ...S.outside[0] });
eq(A.walks(S, opts).length, 2, 'duplicate watch import counts once');
wins = dayWins(S, opts);
eq(toCelebrate(wins, seen, opts), null, 'the praise does not replay after the watch copy arrives');

// 3. The client edits the date: the walk moves to the right week and month; praise does not replay.
const thu = A.walks(S, opts)[1];
A.editWalk(S, thu, { date: '2026-12-08' }, NOW + MIN);
const moved = A.walks(S, opts).find(w => w.members.includes('log:w2'));
eq([moved.localDate, moved.week, moved.month], ['2026-12-08', '2026-12-07', '2026-12'], 'moved to the week of 7 Dec');
ok(moved.members.includes('health:2026-12-17T16:41:00.000Z') || moved.members.some(m => m.startsWith('health:')), 'the watch copy moved with it');
eq(A.habitWeek(S, A.habitOf(S), WEEK, opts).count, 1, 'this week now one');
eq(A.habitWeek(S, A.habitOf(S), '2026-12-07', opts).walks.length, 1, 'last week gained the walk');
eq(A.walkWin(S, A.habitOf(S), opts), null, 'no walk today any more, so no praise');
// Moving it back to today: same id, already seen, nothing replays.
A.editWalk(S, moved, { date: '2026-12-17' }, NOW + 2 * MIN);
wins = dayWins(S, opts);
ok(wins.some(w => w.members?.includes('log:w2')), 'back on today');
eq(toCelebrate(wins, seen, opts), null, 'still no replay after moving it back');
// Into another month.
A.editWalk(S, A.walks(S, opts)[1], { date: '2026-11-30' }, NOW + 3 * MIN);
eq(A.walks(S, opts).find(w => w.members.includes('log:w2')).month, '2026-11', 'month follows the corrected date');
// A date in the future is refused (the walk stays where it was).
A.editWalk(S, A.walks(S, opts).find(w => w.members.includes('log:w2')), { date: '2026-12-25' }, NOW + 4 * MIN);
eq(A.walks(S, opts).find(w => w.members.includes('log:w2')).localDate, '2026-11-30', 'a future date is not applied');

// 4. Recovery day: never push the walk to close the goal.
S = base(); A.logWalk(S, { start: at('2026-12-17T20:40:00+04:00'), mins: 8, tz: DXB, now: NOW, id: 'w2' });
hw = A.habitWeek(S, A.habitOf(S), WEEK, opts);
line = A.walkLine(hw, { recovery: true, canPlan: true });
eq(line.text, 'You walked after dinner twice this week.', 'recovery day: facts only');
eq(line.action, null, 'recovery day: no walk action');
eq(A.walkLine(hw, { restricted: true, canPlan: true }).action, null, 'restriction: no walk action');
ok(!/one more/i.test(A.walkLine(hw, { restricted: true }).text), 'restriction: no "one more"');

// 5. No reliable meal link → plain count, no "after dinner".
S = base(); S.food.log = []; A.logWalk(S, { start: at('2026-12-17T20:40:00+04:00'), mins: 8, tz: DXB, now: NOW, id: 'w2' });
hw = A.habitWeek(S, A.habitOf(S), WEEK, opts);
eq(A.walkLine(hw, { canPlan: true }).text, 'You\'ve logged two walks this week.', 'without a dinner link: the plain count');
eq(A.walkLine(hw, { canPlan: true }).action, null, 'goal progress (after dinner) is not claimed, so no plan action');
// Dinner typed in after the walk gives no link.
S.food.log = [{ meal: 'Dinner', at: at('2026-12-17T21:30:00+04:00') }];
ok(!A.walks(S, opts).at(-1).afterMeal, 'a dinner logged after the walk is not a link');
// A walk goal without "after dinner": plain count with the goal.
S.goals.habits['walk-after-dinner'].after = null;
eq(A.walkLine(A.habitWeek(S, A.habitOf(S), WEEK, opts)).text, 'You\'ve logged two walks this week. One more and you\'ll reach your goal.', 'plain walk goal');

// 6. Two genuine walks on one day stay two; the after-dinner habit counts the evening once.
S = base();
A.logWalk(S, { start: at('2026-12-17T07:00:00+04:00'), mins: 30, tz: DXB, now: NOW, id: 'am' });
A.logWalk(S, { start: at('2026-12-17T20:40:00+04:00'), mins: 8, tz: DXB, now: NOW, id: 'pm' });
eq(A.walks(S, opts).length, 3, 'morning and evening walks are separate');
hw = A.habitWeek(S, A.habitOf(S), WEEK, opts);
eq([hw.walks.length, hw.linkedDays.length, hw.allLinked], [3, 2, false], 'only the evening walk links to dinner');
eq(A.walkLine(hw).text, 'You\'ve logged three walks this week.', 'not all linked → plain count, no claim');
// Back-to-back walks five or more minutes apart are two; overlapping copies are one.
eq(A.sameWalk({ start: 0, end: 10 * MIN }, { start: 20 * MIN, end: 30 * MIN }), false, '10 minutes apart: two walks');
eq(A.sameWalk({ start: 0, end: 10 * MIN }, { start: 2 * MIN, end: 11 * MIN }), true, 'overlapping: one walk');
eq(A.sameWalk({ start: 0, end: 10 * MIN, nativeId: 'a' }, { start: 0, end: 10 * MIN, nativeId: 'b' }), false, 'different native ids are different walks');

// 7. Deletion survives a re-sync.
S = base(); S.outside = [{ activity: 'walking', start: at('2026-12-16T18:00:00+04:00'), end: at('2026-12-16T18:30:00+04:00'), source: 'Apple Watch' }];
A.editWalk(S, A.walks(S, opts).find(w => w.devices.includes('watch')), { deleted: true }, NOW);
S.outside = [...S.outside, { ...S.outside[0] }];
ok(!A.walks(S, opts).some(w => w.devices.includes('watch')), 'deleted walk stays deleted after the watch sends it again');
eq(A.walks(S, { ...opts, includeDeleted: true }).filter(w => w.deleted).length, 1, 'kept as deleted, not lost');

// 8. Time zones: travel never moves a past walk; midnight, month end and leap day.
S = { acts: { log: [{ id: 'late', kind: 'walk', start: at('2026-12-31T23:40:00+04:00'), mins: 15, tz: DXB }] } };
const late = A.walks(S, { now: at('2027-01-02T10:00:00+05:00'), tz: KHI })[0];
eq([late.localDate, late.month], ['2026-12-31', '2026-12'], 'logged in Dubai on 31 Dec: stays December after flying to Karachi');
S = { outside: [{ activity: 'walking', start: at('2026-12-31T23:40:00+04:00'), end: at('2026-12-31T23:59:00+04:00'), source: 'iPhone' }] };
eq(A.ingest(S, { now: at('2026-12-31T23:59:30+04:00'), tz: DXB }), 1, 'zone stamped on first sight');
eq(A.ingest(S, { now: at('2027-01-02T10:00:00+05:00'), tz: KHI }), 0, 'never re-stamped');
eq(A.walks(S, { now: at('2027-01-02T10:00:00+05:00'), tz: KHI })[0].localDate, '2026-12-31', 'imported walk keeps its first-seen zone');
S = { acts: { log: [{ id: 'leap', kind: 'walk', start: at('2028-02-29T20:00:00+04:00'), mins: 20, tz: DXB }] } };
eq(A.walks(S, { now: at('2028-03-01T09:00:00+04:00') })[0].week, '2028-02-28', 'leap day in the week of 28 Feb');
eq(A.weeksOfMonth('2026-12'), ['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28'], 'weeks touching December');

// 9. Bad and future records never count; missing is not zero.
S = { acts: { log: [{ id: 'f', kind: 'walk', start: NOW + D, mins: 20 }, { id: 'tiny', kind: 'walk', start: NOW - D, mins: 1 }, { id: 'huge', kind: 'walk', start: NOW - D, mins: 900 }] } };
eq(A.walks(S, opts).length, 0, 'future, 1-minute and 15-hour walks are not walks');
eq(A.logWalk(S, { start: NOW + D, mins: 20, now: NOW }), null, 'cannot log a walk in the future');
eq(A.walkLine(A.habitWeek({}, habit, WEEK, opts)), null, 'no record → nothing said (never "0 walks")');
eq(A.logWalk(S, { start: NOW - D, mins: 20, now: NOW, id: 'same' }).id, A.logWalk(S, { start: NOW - D, mins: 20, now: NOW, id: 'same' }).id, 'same entry saved twice is one');
eq(S.acts.log.filter(x => x.id === 'same').length, 1, 'stored once');

// 10. Offline restart and account switch.
S = base(); A.logWalk(S, { start: at('2026-12-17T20:40:00+04:00'), mins: 8, tz: DXB, now: NOW, id: 'w2' });
const before = A.walks(S, opts).map(w => w.id), after = A.walks(JSON.parse(JSON.stringify(S)), opts).map(w => w.id);
eq(after, before, 'same ids after a restart from storage');
ok(A.walks(S, { ...opts, uid: 'u2' }).every(w => w.id.startsWith('u2:')), 'ids are account-scoped');
A.forget(S); eq(A.walks(S, opts).length, 0, 'logout forgets this phone\'s walk log');

// 11. Words.
eq([A.times(1), A.times(2), A.times(9)], ['once', 'twice', '9 times']); eq([A.inWords(2), A.inWords(12)], ['two', '12']);
eq(A.setHabit({}, { perWeek: 0 }), null, 'no goal set with 0');

// 17 Dec 2026: two years of walks from phone and Watch (1,460 records) count once each and fast enough for Home.
{
  const { keyOf } = await import('../js/evidence.js');
  const now2 = Date.parse('2026-12-17T21:00:00+04:00'), big = { acts: { log: [] }, outside: [], food: { log: [] } };
  for (let d = 0; d < 730; d++) { const t = now2 - d * 864e5 - 30 * 60e3; big.acts.log.push({ id: 'l' + d, kind: 'walk', start: t, mins: 20 }); big.outside.push({ activity: 'walking', start: t + 60e3, end: t + 21 * 60e3, mins: 20, source: 'Apple Watch', uuid: 'u' + d }); big.food.log.push({ meal: 'Dinner', at: t - 3600e3 }); }
  const t0 = performance.now(), ws = A.walks(big, { now: now2, tz: 'Asia/Dubai', uid: 'u1' }), ms = performance.now() - t0;
  eq(ws.length, 730, 'two years: phone + Watch copies counted once each');
  eq(ws.every(w => w.afterMeal), true, 'every walk linked to its dinner');
  eq(ms < 1000, true, `two years of walks counted in ${Math.round(ms)} ms (budget 1000 ms on a slow machine)`);
  // The per-15-minute day cache gives the same day as the formatter, across a DST change and odd offsets.
  for (const [tz, iso] of [['Europe/London', '2026-03-29T00:59:00Z'], ['Europe/London', '2026-03-29T23:00:00Z'], ['Asia/Kathmandu', '2026-06-01T18:14:00Z'], ['Asia/Kathmandu', '2026-06-01T18:15:00Z'], ['America/St_Johns', '2026-11-01T02:29:00Z'], ['America/St_Johns', '2026-11-01T02:30:00Z']]) {
    const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
    eq(keyOf(Date.parse(iso), tz), f, `day key ${tz} ${iso}`);
  }
}

console.log(`acts: ${n} checks passed`);
