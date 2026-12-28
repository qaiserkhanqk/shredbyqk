// Urdu coverage (23 Dec 2026, ease build 2). Every piece of text a member can read in the modules added on 22–23 Dec
// must have Urdu in js/ur-cards-dict.js. A new English string in one of them fails this test until Urdu is added
// (or, for an audit-log line or a reviewer note, until it is listed in INTERNAL with its file).
// What needs no Urdu, and why, is decided in one place: tests/lib/js-strings.mjs exempt().
// Run: TZ=Asia/Dubai node tests/ur-coverage.test.mjs
import fs from 'fs';
import { UR_MODULES, memberStrings, exempt } from './lib/js-strings.mjs';
import { UR, INTERNAL, ROOTS } from '../js/ur-cards-dict.js';
import { lookup } from '../js/ur-cards.js';
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d !== undefined ? '  — ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 900) : ''}`); };
const src = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const internal = new Set(INTERNAL);

let total = 0;
for (const m of UR_MODULES) {
  const need = memberStrings(src(`js/${m}.js`), m), miss = need.filter(x => !Object.hasOwn(UR, x.seg) && !internal.has(x.seg));
  total += need.length;
  ok(`js/${m}.js: every member-facing string has Urdu (${need.length})`, !miss.length, miss.map(x => `line ${x.line}: ${x.seg}`).join(' | '));
}
ok('the scan found the strings (not an empty pass)', total > 350, total);

// The rule that decides what needs Urdu.
ok('a new sentence in a module is caught', exempt('Drink water before you train.', { module: 'train-guard', key: 'say' }) === '');
ok('a citation stays in English', !!exempt('Riebe 2015, ACSM preparticipation screening, PMID 26473759', { module: 'train-guard' }));
ok('a reviewer field is not member text, only in the module that has it', !!exempt('Asthma: show a line to warm up.', { module: 'train-guard', key: 'rule' }) && exempt('see a doctor soon', { module: 'bloods-report-plan-ui', key: 'urgent' }) === '');
ok('a lab range line stays left to right', !!exempt('Up to 3.0 mmol/L.', { module: 'bloods-report-plan' }) && exempt('Up to you.', { module: 'genes' }) === '');
ok('food names used for matching are data, the halal switch text is not', !!exempt('pepperoni pizza (2 slices)', { module: 'halal' }) && exempt('Show non-halal foods', { module: 'halal' }) === '');

// Sign-up's Apple Health card (23 Dec 2026): its text is built in js/app.js, so it is checked here sentence by sentence.
{ const U = t => lookup(t) || '', arabic = t => /[\u0600-\u06FF]/.test(t) && !/[A-Za-z]{3,}/.test(t.replace(/Apple Health|Health Connect|WHOOP|Oura|Garmin|Me\b/g, ''));
  const lines = ['Have a watch, ring or band?', 'Connect Apple Health', 'Connect Health Connect',
    'One tap reads your sleep, heart rate, steps and weight from Apple Health. It stays on this phone. You can skip this.',
    'Connected. If you wear a WHOOP, Oura or Garmin, turn on sharing with Apple Health in its own app.',
    'Connected. If you wear a WHOOP, Oura or Garmin, turn on sharing with Apple Health in its own app. Your latest scale weight is filled in on the next step. Change it if it is wrong.',
    'Could not connect just now. You can do this later in Me.'];
  ok('sign-up Apple Health card: every line it can show is fully in Urdu, product names kept', lines.every(l => arabic(U(l))), lines.filter(l => !arabic(U(l))).map(l => `${l} => ${U(l)}`));
  ok('the card is one of the right-to-left cards', ROOTS.includes('#obHealthLink')); }

// The dictionary itself.
const entries = Object.entries(UR);
const urdu = /[\u0600-\u06FF]/, slots = s => (s.match(/\{\d*\}/g) || []).length;
ok('every entry is written in Urdu script', entries.every(([, v]) => urdu.test(v)), entries.filter(([, v]) => !urdu.test(v)).map(e => e[0]));
ok('no entry asks for a changing part the English does not have', entries.every(([k, v]) => (v.match(/\{(\d+)\}/g) || []).every(x => +x.slice(1, -1) < slots(k)) && (v.match(/\{\}/g) || []).length <= slots(k)), entries.filter(([k, v]) => (v.match(/\{(\d+)\}/g) || []).some(x => +x.slice(1, -1) >= slots(k))).map(e => e[0]));
ok('respectful address: "aap" is used, and "tum", "tumhara" or "tera" never', entries.some(([, v]) => /آپ/.test(v)) && !entries.some(([, v]) => /(^|[\s،])(تم|تمہارا|تمہاری|تمہارے|تیرا|تیری)([\s،۔]|$)/.test(v)), entries.filter(([, v]) => /(^|[\s،])(تم|تمہارا|تمہاری|تمہارے|تیرا|تیری)([\s،۔]|$)/.test(v)).map(e => e[1]));
ok('"not a diagnosis" lines keep saying so', entries.filter(([k]) => /not a diagnosis/i.test(k)).every(([, v]) => /تشخیص نہیں/.test(v)) && entries.filter(([k]) => /not a diagnosis/i.test(k)).length >= 4);
ok('doctor lines still name the doctor', entries.filter(([k]) => /\bdoctor\b/i.test(k)).every(([, v]) => /ڈاکٹر|معالج/.test(v)), entries.filter(([k, v]) => /\bdoctor\b/i.test(k) && !/ڈاکٹر|معالج/.test(v)).map(e => e[0]));
ok('no helpline number and no BMI wording was added', !entries.some(([, v]) => /BMI|بی ایم آئی|\b1\d{2,}\b.*ہیلپ لائن/.test(v)));
ok('the card roots are listed', ROOTS.length >= 12 && ROOTS.every(r => /^#\w+$/.test(r)));

// The engine's lookup.
ok('an exact string', lookup('Skip for now') === UR['Skip for now']);
ok('a sentence with a changing part, and the part is translated too', lookup('Medicines: metformin') === 'دوائیں: metformin' && /زیادہ خون آنا اور کم توانائی/.test(lookup('You logged heavy bleeding and low energy today. Pick what fits.')));
ok('numbered parts can change order and drop a plural', lookup('3 ideas') === '3 مشورے' && /پچھلے 7 میں سے 5 دن/.test(lookup('Dahi comes first because you logged it on 5 of the last 7 days.')));
ok('a list of names is translated name by name', lookup('Diabetes, Asthma.') === 'ذیابیطس، دمہ۔' && lookup('Diabetes, Bench') === null);
ok('a plural that is absent still matches', /1 فوری ٹیپ/.test(lookup('Also today · 1 quick tap')));
ok('two sentences in one line are each translated', lookup('Recorded. Removed.') === `${UR['Recorded.']} ${UR['Removed.']}`);
ok('outside the cards only whole sentences change', lookup('Save', 0, false) === null && lookup('Skip for now', 0, false) !== null && lookup('3 ideas', 0, false) === null);
ok('English that is not in the dictionary is left alone', lookup('Start today\'s workout') === null && lookup('Bench and squat') === null);
ok('numbers and Urdu are left alone', lookup('12 345') === null && lookup('آج') === null);
console.log(`\n${fail ? fail + ' FAILED' : 'ALL PASS'} (${pass + fail})`); process.exit(fail ? 1 : 0);
