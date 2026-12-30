// Days a week: re-packing programs keeps the training, and QK only changes the days on a clear pattern.
import { PROGRAMS, byId, validateProgram, setsPerMuscle, liftSets, currentDay, missedSwap, plannedDays } from '../js/programs.js';
import { LIB } from '../js/library.js';
import { FLEX, adapt, canAdapt, muscleSets, judgeDays, usualDays, defaultDaysFor, daysFor, ROTATE, weekOf, MUSCLE_CAP } from '../js/frequency.js';
import { writtenDays } from '../js/weeks.js';
import { liftClass } from '../js/progression.js';
import { nextBlock } from '../js/refresh.js';
const easyDay = d => !!d.kind && d.kind !== 'gym';
import { dayMinutes } from '../js/warmup.js';

let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };

// ---------- Re-packing ----------
check('flexible programs exist and are real', FLEX.length >= 8 && FLEX.every(byId));
check('full-body circuits run on the days asked for by rotating the same sessions (QK, 13 Dec 2026)', (() => { const c = byId('shredCircuit'), v = adapt(c, 5, LIB); return canAdapt(c) && v.days === 5 && v.plan === c.plan && v.adapted.rotated && adapt(c, 4, LIB) === c && defaultDaysFor(c) === 5; })()); // starts on 5 since 29 Dec 2026
// 29 Dec 2026, QK: "All these workouts should be minimum of 5 days a week", with 4 and 3-day versions. Before, sport,
// plyometric and 10×10 plans kept their own days. Race Ready still does: HYROX weeks are planned in js/hybrid.js.
check('Race Ready keeps its own days', !canAdapt(byId('raceReady')) && adapt(byId('raceReady'), 5, LIB) === byId('raceReady'));
for (const p of PROGRAMS.filter(x => x.id !== 'raceReady')) check(`${p.id}: has a 3, 4 and 5-day week and starts on 5`, [3, 4, 5].every(n => { const a = adapt(p, n, LIB); return a.days === n && (a.plan.length === n || ROTATE.includes(p.id)); }) && defaultDaysFor(p) === 5, daysFor(p).join());
{
  const squat = ['squat', 'frontSquat'], heavy = (d, ids) => d.items.some(it => ids.includes(it[0]) && /^[1-6](-[1-8])?$/.test(it[2])), easy = d => d.kind && d.kind !== 'gym';
  for (const p of PROGRAMS) for (const n of writtenDays(p.id)) {
    const a = adapt(p, n, LIB), bad = validateProgram({ ...a, goals: undefined }, LIB, []);
    // Three-day weeks are spread out (Monday, Wednesday, Friday), so only 4 and 5 days are checked for neighbours.
    if (n > 3) for (let i = 1; i < n; i++) if ([[squat, ['deadlift']], [['deadlift'], squat]].some(([x, y]) => heavy(a.plan[i - 1], x) && heavy(a.plan[i], y))) bad.push(`heavy squat and deadlift on days ${i} and ${i + 1}`);
    if (p.level === 'Beginner' && a.plan.filter(d => !easy(d) && !d.optional).length > 4) bad.push('a beginner lifts more than 4 days');
    const top = Math.max(...Object.values(setsPerMuscle(a, LIB))); if (top > (p.level === 'Beginner' ? 20 : 30)) bad.push(`${top} sets for one muscle`);
    check(`${p.id}: the ${n}-day week is sound`, !bad.length, bad.join('; '));
  }
  // Days down, volume down: a 3-day week never has more lifting sets than the 5-day week.
  for (const p of PROGRAMS.filter(x => writtenDays(x.id).length)) check(`${p.id}: 3 days is not more work than 5`, liftSets(adapt(p, 3, LIB), LIB) <= liftSets(adapt(p, 5, LIB), LIB) + 5, `${liftSets(adapt(p, 3, LIB), LIB)} v ${liftSets(adapt(p, 5, LIB), LIB)}`);
}
check('same days → the program itself', adapt(byId('massMonster'), 4, LIB) === byId('massMonster'));
check('default: 5 days for everyone, beginners included (QK, 29 Dec 2026; beginners started on 3 before)', defaultDaysFor(byId('massMonster')) === 5 && defaultDaysFor(byId('gainsEngine')) === 5 && defaultDaysFor(byId('raceReady')) === 4);

const big = id => (liftClass(LIB[id]) || '').startsWith('big');
for (const id of FLEX) for (const n of [3, 4, 5, 6]) {
  const p = byId(id), a = adapt(p, n, LIB), tag = `${id} at ${n} days`;
  if (n === p.days || writtenDays(id).includes(n)) continue; // a hand-written week is checked above
  const bad = [];
  if (a.plan.length !== n || a.days !== n) bad.push('session count');
  // Every muscle keeps its weekly sets: within 15% (muscles with 6+ weekly sets).
  const before = muscleSets(p, LIB), after = muscleSets(a, LIB);
  for (const m of Object.keys(before)) if (before[m] >= 6 && Math.abs((after[m] || 0) - before[m]) / before[m] > 0.15) bad.push(`${m} ${before[m]}→${after[m] || 0}`);
  // Main lifts kept with all their sets.
  const sets = pl => pl.flatMap(d => d.items).filter(it => big(it[0])).map(it => `${it[0]}:${it[1]}:${it[2]}`).sort().join();
  if (sets(p.plan) !== sets(a.plan)) bad.push('main lifts changed');
  // Every exercise still there (none dropped), no exercise twice in a session.
  const ids = pl => pl.flatMap(d => d.items.map(it => it[0])).sort().join();
  if (ids(p.plan) !== ids(a.plan)) bad.push('exercises changed');
  if (a.plan.some(d => new Set(d.items.map(it => it[0])).size !== d.items.length)) bad.push('exercise twice in a session');
  // Sets per muscle per session within the cap (main lifts aside); sessions within the time limit.
  for (const d of a.plan) {
    const per = {}; d.items.forEach(it => { if (!big(it[0])) { const m = LIB[it[0]].muscles[0]; per[m] = (per[m] || 0) + it[1]; } });
    if (Object.values(per).some(v => v > MUSCLE_CAP)) bad.push(`${d.name}: muscle over ${MUSCLE_CAP} sets`);
  }
  const longest = Math.max(...p.plan.map(d => dayMinutes(d.items, 6)));
  if (a.plan.some(d => dayMinutes(d.items, 0) > Math.max(85, longest))) bad.push('session too long');
  // Supersets stay together: each letter appears on exactly one run of adjacent items.
  for (const d of a.plan) { const ls = d.items.map(it => it[5] || '-').join(''); if (/(\w)-+\1/.test(ls)) bad.push('superset split'); }
  // Accessories never below 2 sets; names say what the session is.
  if (a.plan.some(d => d.items.some(it => it[1] < 2))) bad.push('under 2 sets');
  if (a.plan.some(d => !/^(Upper|Lower|Full body)( [A-E])?$/.test(d.name) || !d.focus)) bad.push('names');
  check(`${tag}: weekly sets per muscle kept, main lifts intact, sessions sane`, !bad.length, bad.join('; '));
}
const mm = adapt(byId('massMonster'), 3, LIB);
const totalSets = p => p.plan.flatMap(d => d.items).reduce((a, it) => a + it[1], 0);
// 29 Dec 2026, QK: fewer days change the volume too. Was: the same total weekly sets at 3 days.
check('Mass Monster at 3 days: fewer sets, never under 85% of the week', totalSets(mm) < totalSets(byId('massMonster')) && totalSets(mm) >= 0.85 * totalSets(byId('massMonster')) - 1, `${totalSets(mm)} of ${totalSets(byId('massMonster'))}`);
const sb = adapt(byId('strengthBuilder'), 5, LIB);
check('Strength Builder at 5 days: squat, bench, deadlift, press on four different days', ['squat', 'benchPress', 'deadlift', 'press'].map(id => sb.plan.findIndex(d => d.items.some(it => it[0] === id))).filter((v, i, a) => v >= 0 && a.indexOf(v) === i).length === 4);
check('re-packing never changes the original program', byId('massMonster').plan.length === 4 && byId('massMonster').days === 4);

// ---------- The optional Saturday (QK, 29 Dec 2026) ----------
{
  const six = adapt(byId('threeDayBalance'), 6, LIB), at = (y, m, d) => new Date(y, m, d, 10).getTime(), real = Date;
  check('6 days: five sessions and a short optional one', six.plan.length === 6 && six.plan[5].optional === true && six.plan.filter(d => d.optional).length === 1 && plannedDays(six) === 5);
  check('its kit fits: a home plan gets a home Saturday', adapt(byId('homeStart'), 6, LIB).plan[5].items.every(it => LIB[it[0]].equipment !== 'Cable'));
  // Mon 2 Nov 2026 to Fri 6 Nov trained; what is due on Saturday, and on Monday when Saturday was skipped.
  const log = [2, 3, 4, 5, 6].map((d, i) => ({ day: i, at: at(2026, 10, d) }));
  const on = (t, f) => { globalThis.Date = class extends real { constructor(...a) { a.length ? super(...a) : super(t); } static now() { return t; } }; try { return f(); } finally { globalThis.Date = real; } };
  check('on Saturday the optional session comes up', on(at(2026, 10, 7), () => currentDay(six, { log })).index === 5);
  check('skipped, Monday starts the week again', on(at(2026, 10, 9), () => currentDay(six, { log })).index === 0);
  check('a skipped Saturday drops no session', on(at(2026, 10, 9), () => missedSwap(six, { log, start: at(2026, 10, 2) }, { weekdays: [1, 2, 3, 4, 5, 6], now: at(2026, 10, 9) })) === null);
}

// ---------- Next month is built on the week they are on (29 Dec 2026) ----------
{
  const bad = [];
  for (const p of PROGRAMS) for (const n of writtenDays(p.id)) {
    const w = adapt(p, n, LIB); let cur = { block: 1, plan: w.plan };
    for (let b = 2; b <= 4; b++) {
      cur = nextBlock(w, cur, { lib: LIB, compliance: b % 2 ? 0.5 : 1, clean: 1 });
      const v = adapt({ ...p, plan: cur.plan }, n, LIB), at = `${p.id} ${n} days month ${b}`;
      if (v.plan !== cur.plan) bad.push(`${at}: the new month was not used`);
      w.plan.forEach((d, i) => {
        if ((d.kind || '') !== (cur.plan[i].kind || '') || !!d.optional !== !!cur.plan[i].optional) bad.push(`${at}: ${d.name} changed kind`);
        if (easyDay(d) && d.items[0][0] !== cur.plan[i].items[0][0]) bad.push(`${at}: easy day became ${cur.plan[i].items[0][0]}`);
        if (new Set(cur.plan[i].items.map(it => it[0])).size !== cur.plan[i].items.length) bad.push(`${at}: repeat in ${d.name}`);
      });
    }
  }
  check('three new months on every written week: easy days stay easy, Saturday stays optional, no repeats', !bad.length, bad.slice(0, 5).join('; '));
}

// ---------- Judging the pattern ----------
// 22 Dec 2026: Monday noon on the machine's own clock (was noon UTC). The app counts weeks and weekdays on the phone's
// own calendar; noon UTC is already Tuesday at UTC+14, so every week and usual-day check was a day out there.
const DAY = 864e5, MON = new Date(2026, 10, 2, 12).getTime(); // a Monday, noon
const weekStart = w => MON + w * 7 * DAY;
// Build a log: counts[i] sessions in week i (Mon, Tue, …), program started on week 0's Monday.
const logOf = counts => counts.flatMap((c, w) => Array.from({ length: c }, (_, k) => ({ day: k, at: weekStart(w) + k * DAY })));
const judge = (counts, current, extra = {}) => judgeDays(logOf(counts), { current, since: weekStart(0) - DAY, now: weekStart(counts.length) + 2 * DAY, ...extra });

check('steady 5 a week on a 5-day plan → no change', judge([5, 5, 5, 5], 5) === null);
check('3 a week for 3 weeks on a 5-day plan → 3 days', judge([5, 3, 3, 3], 5)?.days === 3, JSON.stringify(judge([5, 3, 3, 3], 5)));
check('3, 4, 3 → 4 days (the most they did, not the least)', judge([5, 3, 4, 3], 5)?.days === 4);
check('one bad week never triggers a change (5, 2, 5)', judge([5, 5, 2, 5], 5) === null);
check('two short weeks are not enough', judge([5, 5, 3, 3], 5) === null);
check('mixed weeks (3, 5, 3) → no change', judge([5, 3, 5, 3], 5) === null);
check('a week with no training (holiday) is skipped, not counted as 0', judge([3, 3, 0, 3], 5)?.days === 3 && judge([5, 5, 0, 5], 5) === null);
check('never below 3 days (2 a week → 3)', judge([2, 2, 2, 2], 5)?.days === 3 && judge([2, 2, 2, 2], 3) === null);
check('training more: 5 a week for 3 weeks on a 3-day plan → 5', judge([5, 5, 5, 5], 3)?.days === 5 && judge([4, 5, 4, 4], 3)?.days === 4);
check('up to 6 days: 6 a week for 3 weeks on a 5-day plan → 6', judge([5, 6, 6, 6], 5)?.days === 6);
check('never above 6 days (7 a week → 6, and nothing past 6)', judge([7, 7, 7, 7], 5)?.days === 6 && judge([7, 7, 7, 7], 6) === null);
check('the current week is never judged (half a week of 1 session)', judge([5, 5, 5, 5], 5, { now: weekStart(4) + 2 * DAY }) === null && judgeDays([...logOf([5, 5, 5, 5]), { day: 0, at: weekStart(4) }], { current: 5, since: weekStart(0) - DAY, now: weekStart(4) + 2 * DAY }) === null);
check('the first partial week after starting is not judged', judgeDays(logOf([1, 3, 3]), { current: 5, since: weekStart(0) + 3 * DAY, now: weekStart(3) + DAY }) === null);
check('after a change: three new full weeks needed before judging again', judgeDays(logOf([3, 3, 3, 3, 3]), { current: 5, since: weekStart(3) + DAY, now: weekStart(5) + DAY }) === null);
check('after an undo: no judging until the hold ends', judge([5, 3, 3, 3], 5, { hold: weekStart(4) + 10 * DAY }) === null);
check('weeks run Monday to Sunday', weekOf(weekStart(0)) === weekOf(weekStart(0) + 6 * DAY) && weekOf(weekStart(0) + 7 * DAY) === weekOf(weekStart(0)) + 1);

// Reminder days follow the days they actually train.
const mwf = [0, 1, 2].flatMap(w => [0, 2, 4].map(k => ({ day: k, at: weekStart(w) + k * DAY })));
check('usual days: Mon/Wed/Fri trainer → Mon, Wed, Fri', usualDays(mwf, 3, { now: weekStart(3) }).join() === '1,3,5', usualDays(mwf, 3, { now: weekStart(3) }).join());
check('fit weekdays: keeps the chosen days and adds evenly (Tue/Fri/Sat → 4 days)', (await import('../js/frequency.js')).fitWeekdays([2, 5, 6], 4).join() === '1,2,5,6');
// Changed on purpose, 30 Dec 2026: the first three gave Monday, Tuesday, Wednesday with no rest between (tests/season-days.test.mjs).
check('fit weekdays: trims to n, keeping the best-spread of the chosen days', (await import('../js/frequency.js')).fitWeekdays([1, 2, 3, 4, 5], 3).join() === '1,3,5');
check('6 days: Mass Monster re-packs into 6 sessions, Mon–Sat reminders', adapt(byId('massMonster'), 6, LIB).plan.length === 6 && usualDays([], 6, { now: weekStart(3) }).join() === '1,2,3,4,5,6');
check('usual days: fills missing days evenly', usualDays([], 4, { now: weekStart(3) }).join() === '1,2,4,5');

if (fail) { console.log(`${fail} FAILED`); process.exit(1); }
console.log('frequency: all pass');
