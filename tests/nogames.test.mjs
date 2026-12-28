// "No games before work" (js/goals.js): the instruction applies at once, to the suggestion only. Run: node tests/nogames.test.mjs
import * as G from '../js/goals.js';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c ? '  — ' + JSON.stringify(d) : ''}`); };
const mon8 = new Date('2026-12-14T08:10:00').getTime(), mon10 = new Date('2026-12-14T10:00:00').getTime(), sat8 = new Date('2026-12-19T08:10:00').getTime();
const profile = { goal: 'lose', also: ['brain', 'mind'] };
const brain = (S, t) => G.plan(profile, S, t).today.find(x => x.id === 'brain');
ok('without the instruction: brain drill suggested at 08:10 on a Monday', !brain({}, mon8).deferred && brain({}, mon8).go === 'brain');
ok('with it: same moment, the drill waits, says why, links nowhere', brain({ prefs: { noGamesBeforeWork: true } }, mon8).deferred && /Not before work/.test(brain({ prefs: { noGamesBeforeWork: true } }, mon8).sub) && brain({ prefs: { noGamesBeforeWork: true } }, mon8).go === null);
ok('after 09:00 it is back', !brain({ prefs: { noGamesBeforeWork: true } }, mon10).deferred);
ok('Saturday is not a work day by default: suggested', !brain({ prefs: { noGamesBeforeWork: true } }, sat8).deferred);
ok('their own work start (07:30) is used', !brain({ prefs: { noGamesBeforeWork: true }, profile: { workStart: '07:30' } }, mon8).deferred);
ok('other suggestions are untouched', G.plan(profile, { prefs: { noGamesBeforeWork: true } }, mon8).today.find(x => x.id === 'mind').go === 'calm');
ok('already done today: shown as done, not deferred', brain({ prefs: { noGamesBeforeWork: true }, brain: { games: [{ at: mon8 - 60e3 }] } }, mon8).done === true);
console.log(fail ? `nogames: ${fail} of ${pass + fail} FAILED` : `nogames: all ${pass} pass`);
process.exit(fail ? 1 : 0);
