// 1 Jan 2027: with a weigh-in due, Nutrition always opened on Progress. Its week note is drawn already open, and any fold that
// opened brought its tab forward. Only a page (js/pages.js PAGE) may do that.
import { readFileSync } from 'node:fs';
import { PAGE } from '../js/pages.js';
const read = f => readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8'), v = read('foodviews.js'), f = read('food.js');
let bad = 0; const ok = (n, c) => { if (!c) { bad++; console.log('FAIL', n); } };
ok('only a page brings its tab forward', /if \(e\.target\.open && isPage\(e\.target\)\) reveal\(e\.target\)/.test(v));
ok('the week note is a small fold, not a page', /<details class="fold wk-note"/.test(f) && !/wk-note|details\.fold[,\s]/.test(PAGE));
ok('a fresh visit starts on Today', /hooks\.fresh = id => \{ if \(id === 'food'\) show\('today'\)/.test(v));
console.log(bad ? `foodviews-stay: ${bad} FAILED` : 'foodviews-stay: all pass'); process.exit(bad ? 1 : 0);
