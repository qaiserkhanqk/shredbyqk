// ux-specialist audit, 18 Dec 2026: "no streak pressure on distressed users" (QK's overnight brief, Mind row).
// distressed(S) is true when a low or very low mood was logged in the last three days, or the latest brain-and-mood
// check in the last fortnight came out moderate or higher. Mind screens drop "N days in a row / same time tomorrow"
// lines while it is true.
import { distressed } from '../js/mood.js';
import { readFileSync } from 'node:fs';
import { buildReport, lastWeekStart } from '../js/report.js';
let fails = 0, n = 0; const ok = (name, c) => { n++; if (!c) fails++; console.log(`${c ? 'ok  ' : 'FAIL'} ${name}`); };
const NOW = new Date('2026-12-16T14:00:00+04:00').getTime(), D = 864e5;
const k = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
ok('no data: not distressed', distressed({}, NOW) === false);
ok('good mood today: not distressed', distressed({ moodLog: [{ day: k(NOW), at: NOW, mood: 4 }] }, NOW) === false);
ok('very low today: distressed', distressed({ moodLog: [{ day: k(NOW), at: NOW, mood: 1 }] }, NOW) === true);
ok('low (2) yesterday: distressed', distressed({ moodLog: [{ day: k(NOW - D), at: NOW - D, mood: 2 }] }, NOW) === true);
ok('low a week ago only: not distressed', distressed({ moodLog: [{ day: k(NOW - 7 * D), at: NOW - 7 * D, mood: 1 }] }, NOW) === false);
ok('low two days ago, good today: today wins', distressed({ moodLog: [{ day: k(NOW - 2 * D), at: NOW - 2 * D, mood: 1 }, { day: k(NOW), at: NOW, mood: 4 }] }, NOW) === false);
ok('moderate mood check 5 days ago: distressed', distressed({ brainCheck: { mood: [{ at: NOW - 5 * D, form: 'phq9', band: 'moderate' }] } }, NOW) === true);
ok('severe mood check 20 days ago: not counted (older than a fortnight)', distressed({ brainCheck: { mood: [{ at: NOW - 20 * D, form: 'phq9', band: 'severe' }] } }, NOW) === false);
ok('mild mood check: not distressed', distressed({ brainCheck: { mood: [{ at: NOW - D, form: 'phq4', band: 'mild' }] } }, NOW) === false);
// QK's word list on the coach page too (18 Dec 2026): no "accurate" in coach.html headings or text.
const coach = readFileSync(new URL('../coach.html', import.meta.url), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
ok('coach page never says "accurate"', !/\baccurate\b/i.test(coach));
// Weekly report wins are always true (brief: "no invented win"): a week before the account existed, or a week with
// nothing logged, does not claim "you showed up and opened the app".
{ const fresh = buildReport({ profile: { startedAt: NOW, weeklyGoal: 4 }, sessions: [] }, lastWeekStart(NOW));
  ok('report: a week before sign-up claims no win', !fresh.wins.some(w => /showed up|opened the app/i.test(w)) && /before you joined/i.test(fresh.wins[0] || ''));
  const quiet = buildReport({ profile: { startedAt: NOW - 30 * D, weeklyGoal: 4 }, sessions: [] }, lastWeekStart(NOW));
  ok('report: a week with nothing logged says so plainly', !quiet.wins.some(w => /showed up|opened the app/i.test(w)) && quiet.wins.length === 1); }
console.log(fails ? `\n${fails} of ${n} FAILED` : `\nux-specialist unit: ${n} pass`); process.exit(fails ? 1 : 0);
