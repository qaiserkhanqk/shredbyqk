// 28 Dec 2026 (QK): inner pages that open and close, Ask Muhammad above the tabs, and the short rehab page.
import { readFileSync } from 'node:fs';
import { PAGE } from '../js/pages.js';
import { weekDays } from '../js/rehab-page.js';
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } };
const css = readFileSync(new URL('../css/styles.css', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), page = readFileSync(new URL('../js/rehab-page.js', import.meta.url), 'utf8');
ok(css.includes(`html[data-pages] :is(${PAGE})[open] {`), 'the list of pages is the same in css and js');
ok(/id="askOpen"/.test(html) && /id="askMic"[^>]*aria-label=/.test(html), 'Ask Muhammad has a text button and a named microphone');
ok(/body:has\(#live:not\(\[hidden\]\)\) \.ask-bar/.test(css) && /#welcome:not\(\[hidden\]\)\) \.ask-bar/.test(css), 'the bar is not over the live camera or sign-up');
ok(sw.includes("'js/pages.js'") && sw.includes("'js/rehab-page.js'"), 'both files work offline');
const wed = new Date(2026, 11, 16, 14).getTime(), D = 864e5;
const w = weekDays([{ at: wed - D, during: 2 }, { at: wed - 3 * D, during: 2 }, { at: wed - D + 1000, during: 3 }], wed);
ok(w.length === 7 && w[2].today && w.filter(x => x.done).length === 1 && w[1].done, 'Monday to Sunday: Tuesday done once, last Sunday not counted, Wednesday is today');
ok(weekDays([], wed).every(x => !x.done), 'no check-in, nothing marked');
// Notices are never moved into a page: the module may name them only to keep them outside.
const pages = page.slice(page.indexOf('const pages = ['), page.indexOf('].filter(Boolean);\n  const at'));
ok(pages.length > 100 && !/rehabPaused|limitHold|scanStop|rhHold|rehabRunWait|flagBanner|sessionStop|checkinRehab|alert/.test(pages), 'no hold, stop, warning or check-in sits inside a page');
console.log(bad ? `${bad} of ${n} failed` : `${n} checks passed`); process.exit(bad ? 1 : 0);
