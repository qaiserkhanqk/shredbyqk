// Injury & Recovery brief §01 (25 Dec 2026, care helper): every line of the daily card and its sheets has Urdu, in
// the respectful "aap" form, and none of the words the app never uses.
// Run: TZ=Asia/Dubai node tests/ir-ur.test.mjs   (and again with TZ=Asia/Karachi)
import { T, fmt } from '../js/ir-text.js';
import { UR } from '../js/ur-cards-dict.js';
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d !== undefined ? '  — ' + JSON.stringify(d).slice(0, 500) : ''}`); };
const keys = Object.keys(T);
ok('there is card text to check', keys.length > 150);
ok('every line has Urdu', keys.every(k => typeof UR[T[k]] === 'string' && UR[T[k]].length > 0), keys.filter(k => !UR[T[k]]));
ok('the Urdu is Urdu (Arabic script), not the English again', keys.every(k => /[\u0600-\u06FF]/.test(UR[T[k]] || '')), keys.filter(k => !/[\u0600-\u06FF]/.test(UR[T[k]] || '')));
const slots = s => (String(s).match(/\{\d+\}/g) || []).sort().join();
ok('each changing part ({0}, {1}) is in the Urdu as well', keys.every(k => slots(T[k]) === slots(UR[T[k]])), keys.filter(k => slots(T[k]) !== slots(UR[T[k]])));
ok('no "{}" shapes: these lines are filled by the card itself, not matched app-wide', keys.every(k => !/\{\}/.test(T[k]) && !/\{\}/.test(UR[T[k]] || '')));
ok('numbered parts fill in order and may be swapped by a translation', fmt('Phase {0} of {1}', 2, 4) === 'Phase 2 of 4' && fmt('{1} / {0}', 'a', 'b') === 'b / a' && fmt('{0}', 0) === '0');
// "tum" and "tu" forms are not used for members (docs: respectful Urdu address).
const informal = /(^|[\s،۔])(تم|تیرا|تیری|تمہارا|تمہاری|تمہارے|تمہیں|تجھے)(?=[\s،۔؟!]|$)/;
ok('respectful address: no "tum" or "tu" forms', keys.every(k => !informal.test(UR[T[k]] || '')), keys.filter(k => informal.test(UR[T[k]] || '')).map(k => UR[T[k]]));
const banned = /\b(accurate|accurately|validated|diagnose[sd]?|diagnosis|treat(s|ed|ment)?|cure[sd]?|unlock|elevate|revolutionise|game-changer)\b/i;
ok('none of the words the app never uses', keys.every(k => !banned.test(T[k])), keys.filter(k => banned.test(T[k])).map(k => T[k]));
ok('nobody is said to be watching, and no institution is named', keys.every(k => !/your (doctor|physio|care team) (is|will be) (watching|reviewing|monitoring)|DHA|hospital partner|approved by/i.test(T[k])));
ok('the two ambulance numbers are not typed into this text (they come from the existing emergency advice)', keys.every(k => !/\b(998|1122|999|911)\b/.test(T[k])));
ok('no helpline is named', keys.every(k => !/helpline|hotline/i.test(T[k])));
console.log(fail ? `${fail} FAILED (${pass + fail})` : `ALL PASS (${pass})`);
process.exit(fail ? 1 : 0);
