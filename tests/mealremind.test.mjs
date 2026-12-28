// Meal reminders timed to the client's own logging habits (js/mealremind.js): pure timing logic.
// Run: node tests/mealremind.test.mjs
import * as M from '../js/mealremind.js';
let fails = 0;
const check = (name, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${got !== undefined ? `  — ${JSON.stringify(got)}` : ''}`); if (!ok) fails++; };
const DAY = 864e5;
const at = (daysAgo, h, m, s = 17) => { const d = new Date(2026, 10, 27, h, m, s); d.setDate(d.getDate() - daysAgo); return d.getTime(); };
const NOW = at(0, 12, 0, 0);

// ---- Usual times
const lunches = [1, 2, 3, 4, 5].map((d, i) => ({ meal: 'Lunch', at: at(d, 13, [10, 20, 30, 40, 50][i]) }));
let u = M.usualTimes(lunches, NOW);
check('median of 5 lunch logs → 1:30 pm', u.Lunch?.min === 13 * 60 + 30 && u.Lunch.n === 5, u.Lunch);
check('slots with no logs are null', u.Breakfast === null && u.Dinner === null);
check('4 logs are not enough', M.usualTimes(lunches.slice(0, 4), NOW).Lunch === null);
check('only the first log of a meal each day counts', M.usualTimes([...lunches, { meal: 'Lunch', at: at(1, 16, 0) }], NOW).Lunch.n === 5);
check('today does not count (it is not over)', M.usualTimes([...lunches.slice(0, 4), { meal: 'Lunch', at: at(0, 11, 0) }], NOW).Lunch === null);
check('logs older than 14 days are ignored', M.usualTimes([...lunches.slice(0, 4), { meal: 'Lunch', at: at(15, 13, 0) }], NOW).Lunch === null);
check('back-dated logs (exactly on the slot hour) are skipped', M.usualTimes([...lunches.slice(0, 4), { meal: 'Lunch', at: at(6, 13, 0, 0) }], NOW).Lunch === null);
check('snacks are not a slot', M.usualTimes([1, 2, 3, 4, 5].map(d => ({ meal: 'Snack', at: at(d, 16, 5) })), NOW).Snack === undefined);
const even = [1, 2, 3, 4, 5, 6].map((d, i) => ({ meal: 'Dinner', at: at(d, 20, [0, 10, 20, 40, 50, 55][i] + 1) }));
check('even count: median of the two middle times', M.usualTimes(even, NOW).Dinner.min === 20 * 60 + 31, M.usualTimes(even, NOW).Dinner);

// ---- On / off
check('default: off until a usual time is known', M.enabled('', { Lunch: null }) === false && M.enabled(undefined, u) === true);
check('the client can turn it off', M.enabled('off', u) === false);
check('"on" stays on (nothing goes out until a time is known)', M.enabled('on', {}) === true && M.plan({ usual: {}, now: NOW, day: NOW }).length === 0);

// ---- Plan: usual + 45 min, once a day
const usual = { Breakfast: { min: 8 * 60 + 30, n: 6 }, Lunch: { min: 13 * 60 + 30, n: 5 }, Dinner: { min: 21 * 60, n: 7 } };
const p = M.plan({ usual, now: NOW, day: NOW });
check('at noon: lunch at 2:15 pm and dinner at 9:45 pm are still to come', p.map(x => x.slot).join() === 'Lunch,Dinner' && p.every(x => !x.due), p.map(x => [x.slot, M.fmtMin((x.at - at(0, 0, 0, 0)) / 60e3)]));
check('lunch reminder time is usual + 45 min', p[0].at === at(0, 14, 15, 0));
check('breakfast was missed by more than 2 hours: no late reminder', !p.some(x => x.slot === 'Breakfast'));
const late = M.plan({ usual, now: at(0, 14, 40, 0), day: NOW });
check('2:40 pm, lunch not logged: due now', late.find(x => x.slot === 'Lunch')?.due === true);
check('logged lunch: no reminder', !M.plan({ usual, now: at(0, 14, 40, 0), day: NOW, logged: new Set(['Lunch']) }).some(x => x.slot === 'Lunch'));
check('already reminded today: never twice', !M.plan({ usual, now: at(0, 14, 40, 0), day: NOW, sent: ['Lunch'] }).some(x => x.slot === 'Lunch'));
check('turned off: nothing', M.plan({ usual, now: NOW, day: NOW, on: false }).length === 0);
check('Ramadan mode: nothing', M.plan({ usual, now: NOW, day: NOW, ramadan: true }).length === 0);

// ---- Quiet hours 23:00–08:00
check('quiet hours', M.quiet(23 * 60) && M.quiet(2 * 60) && M.quiet(7 * 60 + 59) && !M.quiet(8 * 60) && !M.quiet(22 * 60 + 59));
const nightOwl = { Dinner: { min: 22 * 60 + 30, n: 5 }, Breakfast: { min: 7 * 60, n: 5 } };
check('dinner usually 10:30 pm → 11:15 pm is quiet: no reminder', !M.plan({ usual: nightOwl, now: at(0, 9, 0, 0), day: NOW }).some(x => x.slot === 'Dinner'));
check('breakfast usually 7:00 → 7:45 is quiet: no reminder', !M.plan({ usual: nightOwl, now: at(0, 6, 0, 0), day: NOW }).some(x => x.slot === 'Breakfast'));
const tmr = M.plan({ usual, now: NOW, day: NOW + DAY });
check('tomorrow can be planned ahead (for the phone to fire with the app closed)', tmr.map(x => x.slot).join() === 'Breakfast,Lunch,Dinner' && tmr[0].at === at(-1, 9, 15, 0));

// ---- Catching up when the app opens (web: no push while closed)
const cu = o => M.catchUp({ usual, ...o });
check('closed since 11 am, opened 3 pm, lunch not logged: one nudge for lunch', cu({ since: at(0, 11, 0, 0), now: at(0, 15, 0, 0) }).join() === 'Lunch');
// 19 Dec 2026 (journey brief, Additional paths for food.js): a skipped breakfast is never pushed at night. The catch-up on
// opening now uses the same window as a reminder that falls due while the app is open (LATE_MAX_MIN after its time),
// so opening at 9:30 pm brings up nothing from the morning. Was: 'Breakfast,Lunch'. Invariants kept: dinner not due yet
// is not nudged; a meal whose time passed recently is still nudged once (next checks).
check('closed all day, opened 9:30 pm: breakfast and lunch from hours ago are not pushed at night (dinner not due yet)', cu({ since: at(1, 21, 0, 0), now: at(0, 21, 30, 0) }).length === 0, cu({ since: at(1, 21, 0, 0), now: at(0, 21, 30, 0) }));
check('closed all day, opened 3:30 pm: only lunch (its time passed 75 minutes ago), not this morning\'s breakfast', cu({ since: at(1, 21, 0, 0), now: at(0, 15, 30, 0) }).join() === 'Lunch');
check('the catch-up window is the open-app window: 2 hours after the reminder time, then nothing', cu({ now: at(0, 16, 14, 0) }).join() === 'Lunch' && cu({ now: at(0, 16, 16, 0) }).length === 0);
check('opened before the reminder time: nothing', cu({ since: at(0, 11, 0, 0), now: at(0, 14, 0, 0) }).length === 0);
check('the app was open when it came (it was handled then): nothing', cu({ since: at(0, 14, 30, 0), now: at(0, 15, 0, 0) }).length === 0);
check('logged meal: nothing', cu({ since: at(0, 11, 0, 0), now: at(0, 15, 0, 0), logged: new Set(['Lunch']) }).length === 0);
check('already reminded today: never twice', cu({ since: at(0, 11, 0, 0), now: at(0, 15, 0, 0), sent: ['Lunch'] }).length === 0);
check('yesterday\'s missed meals are not brought up today', cu({ since: at(2, 9, 0, 0), now: at(0, 8, 30, 0) }).length === 0);
check('opened in quiet hours (11:30 pm): nothing shown', cu({ since: at(0, 11, 0, 0), now: at(0, 23, 30, 0) }).length === 0);
check('a reminder time inside quiet hours is never caught up', M.catchUp({ usual: nightOwl, since: at(1, 20, 0, 0), now: at(0, 22, 0, 0) }).length === 0);
check('Ramadan mode or off: nothing', cu({ since: at(0, 11, 0, 0), now: at(0, 15, 0, 0), ramadan: true }).length === 0 && cu({ since: at(0, 11, 0, 0), now: at(0, 15, 0, 0), on: false }).length === 0);
// 19 Dec 2026: was 'Breakfast,Lunch'; breakfast's reminder (9:15) is more than LATE_MAX_MIN old at 3 pm (see above).
check('no "last open" yet: counts from the start of today, within the open-app window', cu({ now: at(0, 15, 0, 0) }).join() === 'Lunch' && cu({ now: at(0, 10, 0, 0) }).join() === 'Breakfast');
check('nudge words: one meal', M.nudgeText(['Lunch']) === 'Lunch isn\'t logged yet today. A quick photo or "say what you ate" does it. No worries if you skipped it.', M.nudgeText(['Lunch']));
check('nudge words: two meals in one line', /^Breakfast and lunch aren't logged yet today\./.test(M.nudgeText(['Breakfast', 'Lunch'])) && /skipped them\.$/.test(M.nudgeText(['Breakfast', 'Lunch'])));

// ---- Words and ids
const m = M.message('Lunch');
check('gentle words, no numbers or guilt', m.title === 'Lunch not logged yet' && /No worries if you skipped it/.test(m.body) && !/\d|should|must|failed/i.test(m.body), m);
check('time format', M.fmtMin(13 * 60 + 30) === '1:30 pm' && M.fmtMin(8 * 60 + 5) === '8:05 am' && M.fmtMin(12 * 60) === '12:00 pm');
check('one fixed id per meal per day (today, tomorrow), all distinct', new Set(M.ALL_IDS).size === 6 && M.notifId('Breakfast', 0) === 7101 && M.notifId('Dinner', 1) === 7106);

// Week 1 starter times (comparison doc 2026-12-06 fix #10).
{
  const now = new Date(2026, 11, 7, 12).getTime(), D = 864e5, none = { Breakfast: null, Lunch: null, Dinner: null };
  const st = M.withStarter(none, [{ at: now - 2 * D, meal: 'Lunch' }], now);
  check('starter: all three meals get starter times in week 1', st.Breakfast?.starter && st.Lunch?.min === 13 * 60 + 30 && st.Dinner?.min === 20 * 60, st);
  check('starter: someone who never logged food gets none', M.withStarter(none, [], now) === none);
  check('starter: none after the first two weeks', M.withStarter(none, [{ at: now - 20 * D, meal: 'Lunch' }], now) === none);
  const learned = { ...none, Lunch: { min: 12 * 60, n: 6 } };
  check('starter: a learned time wins over the starter', M.withStarter(learned, [{ at: now - D, meal: 'Lunch' }], now).Lunch.min === 12 * 60);
  check('starter: switches reminders on (enabled) in week 1', M.enabled('', st) === true);
  check('starter: the message does not claim a habit', !/usually/.test(M.message('Dinner', true).body));
}
console.log(fails ? `\n${fails} failed` : '\nall meal-reminder checks pass');
process.exit(fails ? 1 : 0);
