// No raw error text reaches a member (23 Dec 2026, ease build 2): js/ease-errors.js, used by the app's notice (toast).
// Run: node tests/ease-errors.test.mjs
import fs from 'fs';
import { plainError, isRaw, NEXT } from '../js/ease-errors.js';
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d !== undefined ? '  — ' + JSON.stringify(d) : ''}`); };
const src = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
for (const m of ['Enter a number from 0 to 10.', 'Session logged', 'That date is in the future.', 'Choose a valid date.', 'Saved. Your plan works around this.', 'Tick all three boxes first.', 'Code sent. Check your email.', 'Usual training time set to 07:00.'])
  ok(`a sentence written for the member passes unchanged: ${m}`, plainError(m) === m);
for (const m of ['Cannot read properties of undefined (reading \'log\')', 'TypeError: x is not a function', 'S.food is undefined', 'Unexpected token < in JSON at position 0', 'NO_CONSENT', 'CRYPTO_UNAVAILABLE', '[object Object]', '', null, undefined, 'boom at https://shred.local/js/app.js:12:5'])
  ok(`raw error text is replaced: ${JSON.stringify(m)}`, isRaw(m) && plainError(m) === NEXT.other, plainError(m));
ok('a network failure says to check the connection', plainError('Failed to fetch') === NEXT.network && plainError(new TypeError('Load failed')) === NEXT.network);
ok('a full phone says to free space', plainError('QuotaExceededError: The quota has been exceeded.') === NEXT.storage);
ok('a plain number is shown as it is', plainError(42) === '42');
ok('an Error object is read by its message', plainError(new Error('Enter how many reps you did.')) === 'Enter how many reps you did.');
ok('every replacement says what to do next, in one line of 20 words or fewer', Object.values(NEXT).every(t => /try again/i.test(t) && t.split(/\s+/).length <= 20 && !/\n/.test(t)));
ok('no banned word', !/\b(accurate|validated|diagnos\w*|treat\w*|cure\w*|unlock|elevate|revolutionise|game-changer)\b/i.test(Object.values(NEXT).join(' ')));
const app = src('js/app.js');
ok('the app\'s notice passes every message through it', /function toast\(msg\) \{ const t = \$\('#toast'\); t\.textContent = plainError\(msg\);/.test(app));
ok('rehab\'s save forms show plain words too', (app.match(/textContent = plainError\(e\.message\)/g) || []).length >= 4 && !/\.textContent = e\.message;/.test(app));
console.log(`\n${fail ? fail + ' FAILED' : 'ALL PASS'} (${pass + fail})`); process.exit(fail ? 1 : 0);
