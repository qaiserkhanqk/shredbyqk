// Daily mood check-in (js/mood.js): store, once-a-day editing, the low-mood streak rule, pattern maths, the coach flag.
// Run: node tests/mood.test.mjs
import * as MD from '../js/mood.js';
import { careSummary, careChips, needsYou } from '../js/dash.js';
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
const at = (d, h = 20) => new Date(2026, 11, d, h).getTime(); // December 2026, day d
const NOW = at(30, 21);

// Store
{
  let log = MD.logMood([], { mood: 4 }, at(5, 9));
  check('store: first check-in saved with the day key', log.length === 1 && log[0].day === '2026-12-05' && log[0].mood === 4 && !log[0].edited);
  const before = JSON.stringify(log);
  log = MD.logMood(log, { mood: 2, energy: 3, note: '  long   day at work  ' }, at(5, 21));
  check('store: same day edits the one entry (no second one)', log.length === 1 && log[0].mood === 2 && log[0].energy === 3 && log[0].note === 'long day at work' && log[0].edited === at(5, 21) && log[0].at === at(5, 9));
  check('store: the list passed in is not changed', JSON.stringify(MD.logMood(JSON.parse(before), { mood: 1 }, at(5, 22))) !== before && before.includes('"mood":4'));
  log = MD.logMood(log, { energy: undefined }, at(5, 22));
  check('store: leaving fields out keeps them', log[0].mood === 2 && log[0].energy === 3 && log[0].note === 'long day at work');
  log = MD.logMood(log, { energy: null, note: '' }, at(5, 22));
  check('store: energy null and empty note clear them', !('energy' in log[0]) && !('note' in log[0]));
  check('store: bad mood values change nothing', MD.logMood(log, { mood: 0 }, at(6)).length === 1 && MD.logMood(log, { mood: 6 }, at(6)).length === 1 && MD.logMood(log, { mood: '3' }, at(6)).length === 1 && MD.logMood([], {}, at(6)).length === 0);
  check('store: a note is cut to 120 characters', MD.logMood([], { mood: 3, note: 'x'.repeat(500) }, at(6))[0].note.length === 120);
  check('store: energy outside 1–3 is dropped', !('energy' in MD.logMood([], { mood: 3, energy: 7 }, at(6))[0]));
  log = MD.logMood(log, { mood: 5 }, at(6));
  check('store: next day is a new entry, oldest first', log.length === 2 && log[1].day === '2026-12-06' && MD.todayEntry(log, at(6, 23)).mood === 5 && MD.todayEntry(log, at(7)) === null);
  let big = []; for (let i = 0; i < 450; i++) big.push({ day: MD.dayKey(at(30) - i * 864e5), at: 0, mood: 3 });
  check('store: keeps at most 400 days', MD.logMood(big.reverse(), { mood: 3 }, NOW).length <= 400);
}

// Series and chart numbers
{
  const log = [{ day: '2026-12-28', mood: 2 }, { day: '2026-12-30', mood: 4, energy: 2 }, { day: '2026-11-01', mood: 5 }];
  const s7 = MD.series(log, 7, NOW), s30 = MD.series(log, 30, NOW);
  check('series: 7 and 30 days, oldest first, ending today', s7.length === 7 && s30.length === 30 && s7[6].day === '2026-12-30' && s7[0].day === '2026-12-24');
  check('series: missing days are null', s7[5].mood === null && s7[4].mood === 2 && s7[6].energy === 2);
  check('series: average over logged days only', MD.seriesAverage(s7).avg === 3 && MD.seriesAverage(s7).n === 2 && MD.seriesAverage(MD.series([], 7, NOW)).avg === null);
}

// Streak rule (lowest face three days in a row)
{
  const L = (...ms) => ms.map(([d, m]) => ({ day: `2026-12-${String(d).padStart(2, '0')}`, mood: m }));
  check('streak: 3 lowest days ending today', MD.lowStreak(L([28, 1], [29, 1], [30, 1]), NOW).days === 3);
  check('streak: today not logged yet → counts to yesterday', MD.lowStreak(L([27, 1], [28, 1], [29, 1]), NOW).days === 3 && MD.lowStreak(L([27, 1], [28, 1], [29, 1]), NOW).since === '2026-12-27');
  check('streak: a better day today ends it', MD.lowStreak(L([27, 1], [28, 1], [29, 1], [30, 3]), NOW).days === 0);
  check('streak: a gap day breaks it', MD.lowStreak(L([27, 1], [29, 1], [30, 1]), NOW).days === 2);
  check('streak: "Low" (2) is not the lowest option', MD.lowStreak(L([28, 2], [29, 1], [30, 1]), NOW).days === 2);
  const S = { moodLog: L([28, 1], [29, 1], [30, 1]) };
  check('care: due at 3 days', MD.careDue(S, NOW)?.days === 3 && MD.careDue({ moodLog: L([29, 1], [30, 1]) }, NOW) === null);
  MD.closeCare(S, NOW);
  check('care: closed for this run', MD.careDue(S, NOW) === null && MD.careDue(S, at(31, 21)) === null);
  S.moodLog.push(...L([31, 1]));
  check('care: still closed as the same run goes on', MD.careDue({ ...S }, at(31, 21)) === null);
  const S2 = { moodLog: [...L([28, 1], [29, 1], [30, 1]), { day: '2026-12-31', mood: 4 }, { day: '2027-01-01', mood: 1 }, { day: '2027-01-02', mood: 1 }, { day: '2027-01-03', mood: 1 }], moodCare: S.moodCare };
  check('care: a new run after a better day shows it again', MD.careDue(S2, new Date(2027, 0, 3, 21).getTime())?.days === 3);
  // 23 Dec 2026 (audit fixes-mind-cycle.md §1): the second, broader trigger. The first one above is unchanged.
  const lows = L(...Array.from({ length: 14 }, (_, i) => [17 + i, 2]));
  check('sustained: two weeks of "Low" (never the lowest face) → the care card', MD.lowStreak(lows, NOW).days === 0 && MD.careDue({ moodLog: lows }, NOW)?.kind === 'sustained' && MD.careDue({ moodLog: lows }, NOW).low === 14);
  check('sustained: more than half of 7+ logged days', MD.sustainedLow(L([17, 2], [19, 4], [21, 2], [23, 2], [25, 4], [27, 2], [29, 4], [30, 2]), NOW)?.by === 'share' && MD.sustainedLow(L([17, 2], [19, 4], [21, 2], [23, 4], [25, 4], [27, 2], [29, 4], [30, 2]), NOW) === null);
  check('sustained: exactly half is not "more than half"', MD.sustainedLow(L([17, 2], [19, 4], [21, 2], [23, 4], [25, 2], [27, 4], [29, 2], [30, 4]), NOW) === null);
  check('sustained: 5 low check-ins in a row count, 4 do not', MD.sustainedLow(L([26, 2], [27, 1], [28, 2], [29, 2], [30, 2]), NOW)?.by === 'run' && MD.sustainedLow(L([27, 1], [28, 2], [29, 2], [30, 2]), NOW) === null);
  check('sustained: a stale run (latest check-in over 3 days old) does not count', MD.sustainedLow(L([20, 2], [21, 2], [22, 2], [23, 2], [24, 2]), NOW) === null);
  check('sustained: days older than 14 do not count, and an unlogged day is never "low"', MD.sustainedLow(L([1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [7, 1], [8, 1]), NOW) === null);
  check('care: the 3-lowest streak still comes first, in its old shape', (r => r.days === 3 && r.kind === undefined)(MD.careDue({ moodLog: [...lows.slice(0, 11), ...L([28, 1], [29, 1], [30, 1])] }, NOW)));
  const S4 = { moodLog: lows }; MD.closeCare(S4, NOW);
  check('sustained: "Thanks" hides it for 7 days, then it may show again', MD.careDue(S4, NOW + 6 * 864e5) === null && MD.careDue({ ...S4, moodLog: L(...Array.from({ length: 14 }, (_, i) => [24 + i, 2])) }, NOW + 7 * 864e5 + 1)?.kind === 'sustained');
  const S5 = { moodLog: [...lows.slice(0, 11), ...L([28, 1], [29, 1], [30, 1])] }; MD.closeCare(S5, NOW);
  check('care: closing while both rules hold closes both (the card really goes)', MD.careDue(S5, NOW) === null && S5.moodCare.closed === '2026-12-28' && S5.moodCare.sustainedAt === NOW);
  check('coach count unchanged: nothing is sent for the sustained rule', MD.forSync({ moodLog: lows }, NOW) === null);
}

// Coach flag: numbers only
{
  const S = { moodLog: [28, 29, 30].map(d => ({ day: `2026-12-${d}`, mood: 1, note: 'PRIVATE NOTE', energy: 1 })), profile: {} };
  const f = MD.forSync(S, NOW);
  check('sync: a count of low days only', JSON.stringify(f) === '{"lowDays":3}');
  check('sync: nothing below 3 days', MD.forSync({ moodLog: S.moodLog.slice(1) }, NOW) === null);
  const care = careSummary(S, NOW);
  check('coach: no moodLow unless the person turned sharing on (a coach link is not consent)', care?.moodLow === undefined); const careOn = careSummary({ ...S, profile: { shareMoodLow: true } }, NOW); check('coach: with sharing on, care summary carries moodLow, never the note', careOn?.moodLow === 3 && !JSON.stringify(careOn).includes('PRIVATE') && !JSON.stringify(careOn).includes('energy'));
  check('coach: chip "Low mood 3 days in a row"', careChips(careOn).includes('Low mood 3 days in a row'));
  check('coach: "Needs you today" lists them first', needsYou([{ id: 'a', name: 'A', care: careOn, status: 'on track', prs: [] }, { id: 'b', name: 'B', status: 'inactive', daysAway: 4 }])[0].id === 'a' && /low mood 3 days/.test(needsYou([{ id: 'a', name: 'A', care: careOn, status: 'on track', prs: [] }])[0].why));
  check('coach: no mood flag without a streak', careSummary({ moodLog: [{ day: '2026-12-30', mood: 1 }], profile: {} }, NOW) === null);
}

// Patterns: fixed data
{
  // 20 days, Dec 11–30. Trained on 10 of them (mood 4), not on 10 (mood 2) → 4.0 vs 2.0.
  // Sleep: 6 short nights (<6 h) on mood-2 days, 8 normal nights on mood-4 days.
  const days = Array.from({ length: 20 }, (_, i) => 11 + i), moodLog = [], sessions = [], readiness = [];
  days.forEach((d, i) => {
    const trained = i % 2 === 0, k = `2026-12-${String(d).padStart(2, '0')}`;
    moodLog.push({ day: k, mood: trained ? 4 : 2 });
    if (trained) sessions.push({ at: at(d, 7), ex: 'squat' });
    if (!trained && i < 12) readiness.push({ at: at(d, 6), sleepH: 5 });
    if (trained && i < 16) readiness.push({ at: at(d, 6), sleepH: 7.5 });
  });
  sessions.push({ at: at(13, 8), ex: 'squat', demo: true }); // a demo set never counts
  const S = { moodLog, sessions, readiness };
  const pt = MD.patterns(S, NOW), tr = pt?.items.find(x => x.id === 'train'), sl = pt?.items.find(x => x.id === 'sleep');
  check('patterns: 20 days logged', pt?.days === 20);
  check('patterns: training 10 days avg 4 vs 10 days avg 2', tr && tr.a.n === 10 && tr.a.avg === 4 && tr.b.n === 10 && tr.b.avg === 2 && tr.dir === 'higher', JSON.stringify(tr));
  check('patterns: sleep 6 short nights avg 2 vs 8 normal avg 4', sl && sl.a.n === 6 && sl.a.avg === 2 && sl.b.n === 8 && sl.b.avg === 4 && sl.dir === 'lower', JSON.stringify(sl));
  check('patterns: wording gives the days and says pattern, never cause', /10 days you trained/.test(tr.line) && /6 days with under 6 hours/.test(sl.line) && !/caus|because|makes you|leads to/i.test(tr.line + sl.line));
  // Close averages → "about the same"
  const flat = { moodLog: moodLog.map((e, i) => ({ ...e, mood: i % 2 === 0 ? 3 : 3 })), sessions, readiness };
  check('patterns: under 0.3 apart reads "about the same"', MD.patterns(flat, NOW).items.every(x => x.dir === 'about the same'));
  // Fewer than 3 days on one side → that comparison is left out
  const few = { moodLog, sessions: sessions.slice(0, 2), readiness: [] };
  check('patterns: a side with under 3 days is left out', MD.patterns(few, NOW).items.length === 0);
}

// Hidden below 14 days
{
  const log13 = Array.from({ length: 13 }, (_, i) => ({ day: MD.dayKey(NOW - i * 864e5), mood: 3 }));
  check('patterns: hidden (null) with 13 days', MD.patterns({ moodLog: log13 }, NOW) === null);
  const log14 = [...log13, { day: MD.dayKey(NOW - 13 * 864e5), mood: 3 }];
  check('patterns: shown from 14 days', MD.patterns({ moodLog: log14 }, NOW)?.days === 14);
  const old = Array.from({ length: 20 }, (_, i) => ({ day: MD.dayKey(NOW - (100 + i) * 864e5), mood: 3 }));
  check('patterns: days older than 90 days do not count', MD.patterns({ moodLog: [...old, ...log13] }, NOW) === null);
}

// Evening prompt on Home
{
  const S = { profile: { name: 'Sara' }, moodLog: [] };
  check('home: evening (18:00+) and not logged → due', MD.eveningDue(S, at(30, 19)) && !MD.eveningDue(S, at(30, 17)));
  check('home: not after logging today', !MD.eveningDue({ ...S, moodLog: [{ day: '2026-12-30', mood: 3 }] }, at(30, 19)));
  check('home: not before sign-up', !MD.eveningDue({ moodLog: [] }, at(30, 19)));
}

console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
