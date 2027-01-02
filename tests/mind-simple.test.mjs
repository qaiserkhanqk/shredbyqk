// Mind, simple (QK, 1 Jan 2027: "just mental health and brain optimisation... extremely simple"). What may be shortened and
// what must not move: help, the low-mood card, the words that say what the score is not. Screens: tests/mind-simple-ui.cjs.
import { readFileSync } from 'node:fs';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'); let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; if (!c) console.log('FAIL', n); };
const mood = read('js/moodui.js'), help = read('js/helpnow-ui.js'), brain = read('js/brainui.js'), html = read('index.html'), css = read('css/styles.css'), calm = read('js/calm.js');
ok('Help now, Peace and Quran stay above both choices', /class="mind-quick"[\s\S]{0,120}data-go="help">Help now[\s\S]*class="mind-seg"/.test(html));
ok('the low-mood card is drawn first and has no short version', /el\.innerHTML = `\$\{st \? careCard\(st\) : ''\}/.test(mood) && !/function careCard[\s\S]*?simple\(\)[\s\S]*?\n}\n/.test(mood.slice(mood.indexOf('function careCard'), mood.indexOf('function chart'))));
ok('the card after a worrying note is outside "Add more"', mood.indexOf('noteSupportHTML(flagNow())}') > mood.indexOf("easy ? '</details>'"));
ok('both ways to reach a person stay outside "More"', /if \(simple\(\)\) return `<div class="stack mh-list">\$\{lo\.options\.filter\(o => !late\.includes\(o\)\)/.test(help) && /filter\(o => !o\.urgent && o\.id !== 'person'\)/.test(help));
ok('what the coach can see is still there', /const notes = \(\) => `[\s\S]*id="mhShare"/.test(help));
ok('"not treatment" is still said', /Self-help tools, not treatment\./.test(help));
ok('the score still says what it is not', /Scores your habits\. It doesn\\'t measure how well your brain works\./.test(brain));
ok('"see a doctor" stays outside the row', /<\/details>\s*<p class="muted small" style="margin:0 4px">Worried about your memory or your mood\? See a doctor\./.test(brain));
ok('the simple order: mood bars, the check-in, then help', /#mindMental > #moodMind \{ order: -3; \}/.test(css) && /#mindMental > #mindHelp \{ order: -1; \}/.test(css));
ok('Peace: "Need support?" is not moved or folded', /support-top" data-support/.test(html) && !/calmMore[\s\S]{0,300}data-support/.test(calm));
// 1 Jan 2027: js/ux-fold.js names a screen's own fold <screen>More, so a second #brainMore opened the wrong row.
ok('the new rows do not reuse a fold\'s name', !/id="(brain|skin|hair|progress)More"/.test(brain + mood + calm) && /id="brainRest"/.test(brain));
// 1 Jan 2027, later (QK: "more interactive and simple, I am pretty lost where to go"): the front page, js/mind-hub.js.
const { hubScores, hubTiles } = await import('../js/mind-hub.js'), at = Date.parse('2027-01-01T10:00:00+04:00'), view = read('js/mindview.js');
ok('no score is made up: both rings are empty for a new member', hubScores({}, at).every(r => r.mid === '' && r.fill === 0));
ok('four buttons, and each one starts something', hubTiles({ profile: {}, brain: { games: [], drills: [], quran: {}, lessons: {} } }, at).map(t => t.attr).join('|') === 'data-go="calm-now"|data-go="reader"|data-brain="next"|data-brain="journal"');
ok('the low-mood and worrying-note cards lead the front page', css.includes('#brain[data-mv=hub]:has(#moodCare, #moodNoteSupport) > #mindMental { order: -3; }'));
ok('Help now is the one shortcut kept on every part of Mind', css.includes('#brain[data-mv] > .mind-quick > :not(.help-btn)'));
ok('the last part opened is not reopened by itself', view.includes("simple() ? 'hub' : getView()"));
console.log(`mind-simple: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
