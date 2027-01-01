// A runner who signs up gets the running and gym week. Its page shows the whole plan as bars (31 Dec 2026).
// Also: an amount that names the food does not say it twice, and no cheerful opener before a hold.
// Run: TZ=Asia/Dubai node tests/runner-week-bars.test.mjs
import fs from 'node:fs';
import * as H from '../js/hybrid.js';
import * as RV from '../js/run-view.js';
import { sayAmount } from '../js/dietplan.js';
import { bandText } from '../js/fit-ui-parts.js';
let fails = 0; const ok = (n, c, d = '') => { if (!c) { fails++; console.log('FAIL', n, d); } };
const cfg = (goal, extra = {}) => ({ run: { goal, days: 4, v2: true, ...extra }, side: { kind: 'gym', goal: 'general', days: 1 }, priority: 'running', S: { profile: { age: 34 } } });
for (const [goal, extra, n] of [['k10', { planWeeks: 10 }, 10], ['general', {}, 8], ['half', { planWeeks: 12, skipWeeks: 4 }, 8], ['k5', { planWeeks: 8, baseWeeks: 3 }, 11]]) {
  const c = cfg(goal, extra), W = H.planPicture(c, 1); ok(`${goal}: every week of the plan`, W?.length === n, W?.length);
  const B = RV.planBars(W || []); ok(`${goal}: bars have distance`, B.unit === 'km' && B.weeks.every(w => w.total > 0), JSON.stringify(B.weeks.map(w => w.total)));
  ok(`${goal}: two colours never share a word`, new Set(B.kinds.map(k => k[1])).size === B.kinds.length, B.kinds.map(k => k[1]).join());
  for (const i of [1, 4, n]) { const w = H.hybridWeek({ ...c, week: i }); ok(`${goal} week ${i}: the bar is the week itself`, Math.abs(w.runKm - B.weeks[i - 1].total) < 0.11, `${w.runKm} ${B.weeks[i - 1].total}`); ok(`${goal} week ${i}: lighter weeks are marked`, B.weeks[i - 1].easier === (w.deload || w.taper || w.kind !== 'build')); }
}
ok('general running rolls on: week 11 shows weeks 9 to 16', H.planPicture(cfg('general'), 11)?.map(w => w.week).join() === '9,10,11,12,13,14,15,16');
ok('a finished race plan has no picture', H.planPicture(cfg('k10', { planWeeks: 10 }), 12) === null);
ok('an older plan with no length has none', H.planPicture({ run: { goal: 'k10', days: 3 }, side: { kind: 'gym', days: 2 } }, 1) === null);
const ui = fs.readFileSync(new URL('../js/hybrid-ui.js', import.meta.url), 'utf8');
ok('the page hides it when running is stopped or kept easy', /function barsHtml\(w, guards\) \{\n\s+if \(w\.noRun \|\| !w\.ok \|\| runBan\(guards\) \|\| easyOnly\(guards\)\) return '';/.test(ui));
for (const [a, b, want] of [['1 banana', 'Banana', '1 banana'], ['2 oranges', 'Orange (kinnow / malta)', '2 oranges (kinnow / malta)'], ['about 17 almonds', 'Almonds or pistachios', 'about 17 almonds or pistachios'], ['1½ rotis', 'Roti / chapati', '1½ rotis / chapati'], ['½ scoop', 'Whey protein', '½ scoop Whey protein'], ['1 plate', 'Salad (kachumber)', '1 plate Salad (kachumber)'], ['4 dates', 'Dates (khajoor)', '4 dates (khajoor)'], ['about ¾ cup', 'Extra: Milk, low fat', 'about ¾ cup Extra: Milk, low fat'], ['', 'Banana', 'Banana']])
  ok(`amount: ${a} + ${b}`, sayAmount(a, b) === want, sayAmount(a, b));
ok('the best group reads as good', bandText({ kind: 'above-highest', bands: ['20–29'] }) === 'Fitter than 20–29');
ok('no light phrase before a hold', /SLANG_KIND\[intent\] && !c\.stop && !c\.health\?\.today\?\.hold \?/.test(fs.readFileSync(new URL('../js/chatui.js', import.meta.url), 'utf8')));
console.log(fails ? `${fails} FAILED` : 'runner-week-bars: all pass'); process.exit(fails ? 1 : 0);
