// Vitamins and minerals week by week (js/micros-trend.js), five-star roadmap batch 4, second round, 25 Dec 2026.
// Switch microsTrend, off by default.
// Run: NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/micros-trend.test.mjs
// The rules pinned here: every week is the 7-day average's own arithmetic; a week with too few complete days has no
// figure (never a small number); no verdict is written.
import { readFileSync } from 'node:fs';
import * as M from '../js/micros.js';
import * as T from '../js/micros-trend.js';
import { MAIN } from '../js/micros-main.js';
import { LAUNCH_FLAGS, launchFlag, LAUNCH_KEY } from '../js/launch-flags.js';
import { ING } from '../js/nutrition.js';

let fails = 0, n = 0;
const check = (name, ok, detail = '') => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok || detail === '' ? '' : '  — ' + JSON.stringify(detail)}`); if (!ok) fails++; };
const mem = (o = {}) => ({ getItem: k => o[k] ?? null, setItem: (k, v) => { o[k] = v; } });
const D = 864e5, now = new Date('2026-12-16T14:00:00+04:00').getTime();
const ref = M.referenceFor({ age: 28, sex: 'female' });
// One full day of plain food `daysAgo` days back. eggs: grams of egg (the iron and B12 source that changes week to week).
function day(log, daysAgo, eggs = 100) {
  const put = (id, grams, meal, h) => { const t = new Date(now - daysAgo * D); t.setHours(h, 0, 0, 0); log.push({ ref: { t: 'ing', id }, opts: { grams }, name: ING[id][0], kcal: ING[id][1] * grams / 100, protein: ING[id][2] * grams / 100, meal, at: t.getTime() }); };
  put('egg', eggs, 'Breakfast', 8); put('atta', 150, 'Breakfast', 8); put('chickenBreast', 200, 'Lunch', 13); put('rice', 150, 'Lunch', 13); put('dahi', 300, 'Dinner', 20); put('masoor', 80, 'Dinner', 20);
  return log;
}

check('the switch ships ON for everyone, and one phone can still turn it off', LAUNCH_FLAGS.microsTrend === true && launchFlag('microsTrend', mem()) === true && launchFlag('microsTrend', mem({ [LAUNCH_KEY]: '{"microsTrend":false}' })) === false); // 26 Dec 2026, deliberate: QK turned this on for clients
{ const ui = readFileSync(new URL('../js/micros-ui.js', import.meta.url), 'utf8');
  check('the card offers "Weeks" only when the switch is on, and falls back to the day view when it is off', /\.\.\.\(flag\('microsTrend'\) \? \[\['trend', 'Weeks'\]\] : \[\]\)/.test(ui) && /if \(scope === 'trend' && !flag\('microsTrend'\)\) scope = 'day';/.test(ui)); }

// Weeks: this week 4 days, last week 2 days (too few), two weeks ago 5 days, three weeks ago none.
const log = [];
for (const d of [0, 1, 2, 3]) day(log, d, 100);
for (const d of [8, 9]) day(log, d, 100);
for (const d of [14, 15, 16, 17, 18]) day(log, d, 300);
const tr = T.trendMicros(log, { now, target: 2000, weeks: 4 });
check('four weeks, oldest first, the last one ending on the day in view', tr.weeks.length === 4 && tr.weeks.map(w => w.ago).join() === '3,2,1,0' && tr.span === 4);
check('complete days are counted per week: 0, 5, 2, 4', tr.weeks.map(w => w.days).join() === '0,5,2,4', tr.weeks.map(w => w.days));
check('a week with fewer than 3 complete days has no figures at all', tr.weeks[0].enough === false && tr.weeks[0].n === null && tr.weeks[2].enough === false && tr.weeks[2].n === null && tr.withFigures === 2);
{ const wk = M.weekMicros(log, { now, target: 2000 }), wk2 = M.weekMicros(log, { now: now - 14 * D, target: 2000 });
  check('each week is exactly the 7-day average worked out for that week', tr.weeks[3].n.fe.amount === wk.n.fe.amount && tr.weeks[1].n.fe.amount === wk2.n.fe.amount && wk2.n.fe.amount > wk.n.fe.amount, [wk.n.fe.amount, wk2.n.fe.amount]); }
const rows = T.trendRows(tr, ref);
check('one row per main nutrient, in the card\'s order', rows.map(r => r.key).join() === MAIN.join());
{ const fe = rows.find(r => r.key === 'fe');
  check('iron: too few days, a figure, too few days, a figure', fe.points.map(p => p.state).join() === 'few,shown,few,shown' && fe.shown === 2 && fe.first.ago === 2 && fe.last.ago === 0, fe.points);
  check('a week without a figure carries no amount and no bar height', fe.points.filter(p => p.state !== 'shown').every(p => p.amount === null && p.pct === null));
  check('the bar is the share of the reference amount, capped at 100', fe.points.filter(p => p.state === 'shown').every(p => p.pct === Math.min(100, Math.round(p.amount / 18 * 100)) || Math.abs(p.pct - Math.min(100, p.amount / 18 * 100)) <= 1)); }
{ // a week the food cannot be read for: enough days, but "not in our data"
  const l2 = []; for (const d of [0, 1, 2]) { for (const [meal, h] of [['Breakfast', 8], ['Lunch', 13], ['Dinner', 20]]) { const t = new Date(now - d * D); t.setHours(h, 0, 0, 0); l2.push({ ref: { t: 'indb', id: 'ASC001' }, opts: { servings: 1 }, name: 'Databank thali', kcal: 600, protein: 20, meal, at: t.getTime() }); } }
  const r2 = T.trendRows(T.trendMicros(l2, { now, target: 1800, weeks: 4 }), ref).find(r => r.key === 'fe');
  check('a week of food the app cannot read: "not in our data", not a figure and not zero', r2.points[3].state === 'gap' && r2.points[3].amount === null && T.pointText(r2.points[3], 'mg') === 'not in our data', r2.points[3]); }
check('12 weeks is the other span; anything else falls back to 4', T.trendMicros(log, { now, target: 2000, weeks: 12 }).weeks.length === 12 && T.trendMicros(log, { now, target: 2000, weeks: 7 }).weeks.length === 4 && T.TREND_SPANS.join() === '4,12');
check('a day marked "I didn\'t log everything" is left out of its week', (() => { const k = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; }; const t2 = T.trendMicros(log, { now, target: 2000, weeks: 4, incomplete: { [k(now)]: true, [k(now - D)]: true } }); return t2.weeks[3].days === 2 && t2.weeks[3].enough === false; })());
check('the words for a point', T.pointText({ state: 'few' }, 'mg') === 'too few days' && T.pointText({ state: 'shown', amount: 9.1, partial: false }, 'mg') === '9.1 mg' && T.pointText({ state: 'shown', amount: 9.1, partial: true }, 'mg') === 'at least 9.1 mg');
check('the words for a week', T.weekName(0) === 'this week' && T.weekName(1) === '1 week ago' && T.weekName(3) === '3 weeks ago');
check('the summary line counts the weeks with figures and says what an empty week means', /^2 of the last 4 weeks have enough complete food days for a figure\. A week needs 3; a week with fewer is left empty, never shown as a small number\.$/.test(T.trendLine(tr)), T.trendLine(tr));
check('no week with enough days: it says so, with no numbers for nutrients', /None of the last 4 weeks has 3 complete food days yet/.test(T.trendLine(T.trendMicros([], { now, weeks: 4 }))) && T.trendRows(T.trendMicros([], { now, weeks: 4 }), ref).every(r => r.shown === 0));
check('no verdict and none of the words we never use', !/better|worse|improv|declin|\baccura|validat|diagnos|\btreat|\bcure|deficien|supplement/i.test([T.TREND_NOTE, T.trendLine(tr), T.trendLine(T.trendMicros([], { now }))].join(' ')) && /not a medical test/.test(T.TREND_NOTE));
check('under 14: rows carry no reference amount and no bar height', T.trendRows(tr, M.referenceFor({ age: 12 })).every(r => r.ref === null && r.points.every(p => p.pct === null)));

console.log(fails ? `\n${fails} FAILED (${n})` : `\nALL PASS (${n})`);
process.exit(fails ? 1 : 0);
