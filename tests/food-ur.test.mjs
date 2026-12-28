// Urdu for the Nutrition screen (js/food-ur.js). 25 Dec 2026, five-star batch 4: Pakistan and UAE fit. The audit found
// this file had no unit test. These are machine checks of how the layer behaves and of QK's address rule; they are
// NOT a reading of the Urdu. No native Urdu reader has checked these lines (js/ur-cards.js URDU_REVIEW).
// Run: NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/food-ur.test.mjs
import { readFileSync } from 'node:fs';
import * as F from '../js/food-ur.js';
import { URDU_REVIEW } from '../js/ur-cards.js';

let fails = 0, n = 0;
const check = (name, ok, detail = '') => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok || detail === '' ? '' : '  — ' + JSON.stringify(detail).slice(0, 400)}`); if (!ok) fails++; };
const text = readFileSync(new URL('../js/food-ur.js', import.meta.url), 'utf8');
// The dictionary is private to the module; read its pairs from the source: 'English': 'اردو'.
const pairs = [...text.matchAll(/'((?:[^'\\]|\\.)+)':\s*'((?:[^'\\]|\\.)*)'/g)].map(m => [m[1].replace(/\\'/g, "'"), m[2].replace(/\\'/g, "'")]).filter(([, v]) => /[\u0600-\u06FF]/.test(v));

check('the file holds Urdu lines to check (over 100)', pairs.length > 100, pairs.length);
F.setLang('en');
check('English is the start: every line comes back as written', F.getLang() === 'en' && F.t('Nutrition') === 'Nutrition' && pairs.slice(0, 50).every(([k]) => F.t(k) === k));
F.setLang('ur');
check('Urdu on: a known line is given in Urdu', F.getLang() === 'ur' && F.t('Nutrition') === 'غذا' && F.hasUrdu('Nutrition'));
check('every pair read from the file is what the module answers with', pairs.every(([k, v]) => F.t(k) === v), pairs.filter(([k, v]) => F.t(k) !== v).slice(0, 3));
check('a line with no Urdu stays English (never blank, never a guess)', F.t('A sentence nobody has translated yet.') === 'A sentence nobody has translated yet.' && !F.hasUrdu('A sentence nobody has translated yet.') && F.t('') === '');
F.setLang('fr');
check('an unknown language falls back to English', F.getLang() === 'en' && F.t('Nutrition') === 'Nutrition');
F.setLang('en');

/* ---------- the lines themselves (machine checks only) ---------- */
check('no Urdu line is empty, and none is just the English again', pairs.every(([k, v]) => v.trim() && v !== k));
// QK's rule: adults are addressed as "aap". The familiar forms must not appear: تم (tum), تمہارا/تمھارا, تیرا/تیری, تجھے.
{ const familiar = /(^|[\s،۔!؟])(تم|تمہیں|تجھے|تجھ)(?=$|[\s،۔!؟])|تمہار|تمھار|(^|[\s،۔!؟])(تیرا|تیری|تیرے)(?=$|[\s،۔!؟])/;
  const bad = pairs.filter(([, v]) => familiar.test(v));
  check('no line uses the familiar "tum" or "tu" forms (the "aap" rule)', bad.length === 0, bad.slice(0, 3));
  check('the respectful form is what the file uses ("آپ" appears)', pairs.some(([, v]) => /آپ/.test(v))); }
{ const ph = s => (s.match(/\{[^}]*\}|\$\{[^}]*\}|%[sd]/g) || []).sort().join(), bad = pairs.filter(([k, v]) => ph(k) !== ph(v));
  check('a changing part in the English ({…}) is in the Urdu too', bad.length === 0, bad.slice(0, 3)); }
{ const num = s => (s.match(/\d+(?:\.\d+)?/g) || []).sort().join(), bad = pairs.filter(([k, v]) => num(k) !== num(v));
  check('every number in the English is in the Urdu, unchanged', bad.length === 0, bad.slice(0, 3)); }
{ const banned = /accurate|validated|diagnos|\btreat\b|\bcure|unlock|elevate|revolutionis|game-changer/i, bad = pairs.filter(([k]) => banned.test(k));
  check('no English line here uses a word the app never uses', bad.length === 0, bad.slice(0, 3).map(p => p[0])); }
check('the Urdu is still recorded as not read by a native reader (this test does not change that)', URDU_REVIEW.checked === false);

console.log(fails ? `\n${fails} of ${n} failed` : `\nfood-ur: all ${n} pass`);
process.exit(fails ? 1 : 0);
