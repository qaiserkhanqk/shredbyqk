// QK, 1 Jan 2027: "scores, graphs, or any tab that shows performance ... should be at the start of the screen."
// On each page the member's own scores, graphs and history come before the things to do. Two kinds of block stay above
// them: urgent or doctor warnings, and the one-tap help on Mind and Peace.
import { readFileSync } from 'node:fs';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const html = read('index.html'); let pass = 0, fail = 0;
const ok = (n, c, x = '') => { c ? pass++ : fail++; if (!c) console.log('FAIL', n, x); };
const screen = id => { const a = html.indexOf(`<section class="screen" id="${id}"`), b = html.indexOf('<section class="screen', a + 20); return html.slice(a, b < 0 ? undefined : b); };
const order = (name, src, ...marks) => { const at = marks.map(m => src.indexOf(m)); ok(name, at.every((x, i) => x >= 0 && (!i || x > at[i - 1])), marks.map((m, i) => `${m}@${at[i]}`).join(' ')); };
const fn = (src, from, to) => { const a = src.indexOf(from); return src.slice(a, src.indexOf(to, a + from.length)); };

order('Fitness Age: result, history, then the form', screen('fitage'), 'id="faResult"', 'id="faHistory"', 'id="faHide"', 'id="faForm"');
order('Body check: today\'s heart, then the measuring cards, then the plan', screen('vitals'), 'id="vTop"', 'id="vHr"', 'id="vResultPlan"');
order('Movement tests: history before the choice of test', screen('gait'), 'id="testHistory"', 'data-test="gait"');
order('3D lab: earlier tests before the set-up', screen('lab'), 'id="labHistory"', 'How to film');
order('Brain and mood: support, results, then the check', screen('braincheck'), 'id="bcSupport"', 'id="bcResultPlan"', 'id="bcCheck"', 'id="bcPlanBox"');
order('Gut: results before the daily note', screen('gut'), 'id="gutTop"', 'id="gutCheck"', 'id="gutResultPlan"');
order('Skin: the summary leads', screen('skin'), 'id="skSummary"', 'id="skPhotoCheck"');
order('Peace: help and Calm now, then sessions, then the feelings', screen('calm'), 'data-support', 'id="calmNow"', 'id="calmHistory"', 'id="calmGoals"');
order('Mind, Mental Health: Help now, mood chart, then the help card and check-in', screen('brain'), 'data-go="help"', 'id="moodTop"', 'id="mindHelp"', 'id="moodMind"');
order('Mind, Brain: the brain score leads', screen('brain'), 'id="mindBrain"', 'id="brainTop"', 'id="brainCheckGo"', 'id="brainMain"');
const brain = read('js/brainui.js'); ok('the brain score is drawn in the top block, once', /#brainTop'\)[\s\S]{0,400}brain-score/.test(brain) && brain.split('class="card brain-score').length === 2 && !/id="brainHistoryHead"/.test(brain));
const mood = read('js/moodui.js'); ok('a low-mood care card is never under a chart', /top\.innerHTML = st \? '' : charts/.test(mood) && /\$\{st \|\| !top \? charts : ''\}`;/.test(mood));
order('Sleep: nights and heart before the form', fn(read('js/sleep-ui.js'), 'export function renderSleep', 'function onInput'), 'shortHTML(S, now)', 'weekHTML(S, now)', 'heartHTML(S, now)', 'entry(S, rows, today)', 'listHTML(rows');
order('Blood: warnings, results, what changed, then adding', fn(read('js/bloods-ui.js'), "$('#lgBloods').innerHTML = `", 'bdHormones'), 'bdAlerts', 'bdHead', 'bdSincePage', 'id="bdAdd"');
order('Body composition: tiles, trend, then the cards', fn(read('js/bodycomp-ui.js'), 'export function renderBodyComp', 'WU.bind'), 'bcTiles', 'bcTrend', 'WU.cardHtml', 'bcMeasure');
order('Club test: notes and progress before filming', fn(read('js/perflab-ui.js'), 'root.innerHTML = `${view.reports.length', 'wire(st, gate)'), 'pfReports', 'progressCard', 'trendHtml', 'pfRecord');
order('Longevity: the checks before Full scan', fn(read('js/longevity-ui.js'), "$('#lgBio').innerHTML", 'lgNote'), 'lgAlerts', 'id="lgAssess"', 'id="lgOneScan"');
order('Cycle: her numbers, today, calendar and history, then next period and logging', fn(read('js/cycle/ui.js'), 'root.innerHTML = [banner()', 'cyLearnBox'), 'numbersHTML', 'todayHTML', 'doctorHTML', 'cyHistoryBox', 'cyNextBox', 'cyLogBox');
const fold = read('js/ux-fold.js'); ok('Me: strength and charts come straight after this week', /id: 'meCharts'[^\n]*before: '\[data-go="report"\]'/.test(fold)); ok('Mind: recent changes are not behind a fold', !/q: \[[^\]]*#mindRecent/.test(fold));
// The style sheet sets its own order on Mind, so the page order alone proves nothing there (seen on screen 1 Jan 2027).
const css = read('css/styles.css'), num = re => +(css.match(re)?.[1] ?? NaN);
ok('Mind: the style sheet puts the mood chart above the help card', num(/#moodTop \{ order: (-?\d+)/) < num(/#mindHelp \{ order: (-?\d+)/));
ok('Mind: "Focus and energy" waits below the brain score', /#brain > \[data-st-health\] \{ order: 1/.test(read('css/studio-health.css')));
console.log(`scores-first: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
