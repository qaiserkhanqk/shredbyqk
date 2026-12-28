// 27 Dec 2026: the "More" fold on Nutrition was given the id of the weight and targets section inside it, so "Weight trend"
// and "Set my targets" opened the wrong one and the section stayed shut. Every id in the page, and every fold js/ux-fold.js
// adds, must be used once. Run: node tests/one-id.test.mjs
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/<!--[\s\S]*?-->/g, ''), src = readFileSync(new URL('../js/ux-fold.js', import.meta.url), 'utf8');
let bad = 0; const check = (n, ok, d = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : '  — ' + d}`); if (!ok) bad++; };
const ids = [...html.matchAll(/<[a-z][^>]*?\sid="([^"]+)"/gi)].map(m => m[1]), twice = ids.filter((x, i) => ids.indexOf(x) !== i);
check('index.html uses each id once', !twice.length, twice.join(', '));
const block = src.slice(src.indexOf('const FOLDS = ['), src.indexOf('];', src.indexOf('const FOLDS = [')));
const folds = [...block.matchAll(/\{ screen: '(\w+)'(?:, id: '(\w+)')?/g)].map(m => m[2] || `${m[1]}More`);
check('the folds are found', folds.length >= 5, String(folds.length));
check('no fold takes an id the page already has', folds.every(f => !ids.includes(f)), folds.filter(f => ids.includes(f)).join(', '));
check('each fold has its own id', new Set(folds).size === folds.length, folds.join(', '));
process.exit(bad ? 1 : 0);
