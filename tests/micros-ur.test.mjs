// Urdu for the vitamins and minerals card (js/micros-ur.js), five-star roadmap batch 4, second round, 25 Dec 2026.
// Switch microsUrdu, off by default. THE URDU HAS NOT BEEN READ BY A NATIVE READER: this test checks that every line
// the card can show has Urdu, keeps its figures, uses "aap" and keeps the doctor and "not a medical test" wording.
// It cannot check that the Urdu reads well. That needs a person.
// Run: NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/micros-ur.test.mjs
import { readFileSync } from 'node:fs';
import * as U from '../js/micros-ur.js';
import * as M from '../js/micros.js';
import * as MM from '../js/micros-main.js';
import * as MN from '../js/micro-notes.js';
import * as MS from '../js/micros-supp.js';
import * as MG from '../js/micros-gap.js';
import * as MT from '../js/micros-trend.js';
import * as MTG from '../js/micros-target.js';
import { lookup as appWide } from '../js/ur-cards.js';
import { UR as APP_UR } from '../js/ur-cards-dict.js';
import { LAUNCH_FLAGS, launchFlag, LAUNCH_KEY } from '../js/launch-flags.js';

let fails = 0, n = 0;
const check = (name, ok, detail = '') => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok || detail === '' ? '' : '  — ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 900)}`); if (!ok) fails++; };
const mem = (o = {}) => ({ getItem: k => o[k] ?? null, setItem: (k, v) => { o[k] = v; } });
const src = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const urduScript = /[\u0600-\u06FF]/;

/* ---------- the switch, and the honesty about review ---------- */
check('the switch ships ON for everyone, and one phone can still turn it off', LAUNCH_FLAGS.microsUrdu === true && launchFlag('microsUrdu', mem()) === true && launchFlag('microsUrdu', mem({ [LAUNCH_KEY]: '{"microsUrdu":false}' })) === false); // 26 Dec 2026, deliberate: QK turned this on for clients
check('the file says, in code, that no native reader has checked it', U.MICROS_UR_REVIEWED === false && /NOT YET CHECKED BY A NATIVE READER/.test(src('js/micros-ur.js')));
{ const ui = src('js/micros-ui.js');
  check('the card uses Urdu only with the switch on AND the member reading in Urdu', /const urOn = \(\) => \{ try \{ return flag\('microsUrdu'\) && A\.lang\?\.\(\) === 'ur'; \} catch \{ return false; \} \};/.test(ui) && /const T = s => \(s && urOn\(\) \? urdu\(s\) : s\);/.test(ui));
  check('in Urdu the card itself says the Urdu has not been checked', /id="micUrNote"[^`]*This Urdu has not yet been checked by a native reader\./.test(ui) && urduScript.test(U.ur('This Urdu has not yet been checked by a native reader.'))); }
check('the roadmap file lists the Urdu as not checked', /not (yet )?(been )?(read|checked) by a native/i.test(src('docs/roadmap/micronutrients.md')));

/* ---------- the dictionary itself ---------- */
const entries = Object.entries(U.UR), slots = s => (s.match(/\{\d*\}/g) || []).length;
check('every entry is written in Urdu script', entries.every(([, v]) => urduScript.test(v)), entries.filter(([, v]) => !urduScript.test(v)).map(e => e[0]));
check('no entry asks for a changing part the English does not have, and none is dropped', entries.every(([k, v]) => { const nums = (v.match(/\{(\d+)\}/g) || []).map(x => +x.slice(1, -1)), bare = (v.match(/\{\}/g) || []).length; return nums.every(i => i < slots(k)) && (nums.length ? new Set(nums).size === slots(k) && !bare : bare === slots(k)); }), entries.filter(([k, v]) => { const nums = (v.match(/\{(\d+)\}/g) || []).map(x => +x.slice(1, -1)), bare = (v.match(/\{\}/g) || []).length; return !(nums.every(i => i < slots(k)) && (nums.length ? new Set(nums).size === slots(k) && !bare : bare === slots(k))); }).map(e => e[0]));
check('respectful address: "aap" is used, and "tum", "tumhara" or "tera" never', entries.some(([, v]) => /آپ/.test(v)) && !entries.some(([, v]) => /(^|[\s،])(تم|تمہارا|تمہاری|تمہارے|تیرا|تیری)([\s،۔]|$)/.test(v)), entries.filter(([, v]) => /(^|[\s،])(تم|تمہارا|تمہاری|تمہارے|تیرا|تیری)([\s،۔]|$)/.test(v)).map(e => e[1]));
check('doctor lines still name the doctor', entries.filter(([k]) => /\bdoctor\b/i.test(k)).every(([, v]) => /ڈاکٹر/.test(v)) && entries.filter(([k]) => /\bdoctor\b/i.test(k)).length >= 8, entries.filter(([k, v]) => /\bdoctor\b/i.test(k) && !/ڈاکٹر/.test(v)).map(e => e[0]));
check('"not a medical test" lines keep saying so', entries.filter(([k]) => /not a medical test/i.test(k)).every(([, v]) => /طبی ٹیسٹ نہیں/.test(v)) && entries.filter(([k]) => /not a medical test/i.test(k)).length === 2);
check('every figure in the English is in the Urdu', entries.every(([k, v]) => (k.match(/\d[\d,.]*\d|\d/g) || []).every(x => v.includes(x))), entries.filter(([k, v]) => !(k.match(/\d[\d,.]*\d|\d/g) || []).every(x => v.includes(x))).map(e => e[0]));
check('none of the words we never use came in through the Urdu (transliterated or not)', !entries.some(([, v]) => /accurate|validated|diagnos|treat|cure|unlock|علاج|تشخیص|شفا/i.test(v)), entries.filter(([, v]) => /علاج|تشخیص|شفا/.test(v)).map(e => e[0]));
check('these lines are kept out of the app-wide dictionary, so nothing changes while the switch is off', entries.every(([k]) => k.includes('{}') || !Object.hasOwn(APP_UR, k) || k.split(' ').length < 3) && entries.filter(([k]) => !k.includes('{}')).every(([k]) => appWide(k, 0, false) == null), entries.filter(([k]) => !k.includes('{}') && appWide(k, 0, false) != null).map(e => e[0]));

/* ---------- every line the card writes through T('…') or T(`…`) has Urdu ---------- */
{ const ui = src('js/micros-ui.js'), shapes = new Set();
  for (const m of ui.matchAll(/\bT\('((?:[^'\\]|\\.)*)'\)/g)) shapes.add(m[1].replace(/\\'/g, '\''));
  for (const m of ui.matchAll(/\bT\(`((?:[^`\\]|\\.)*)`\)/g)) shapes.add(m[1].replace(/\$\{[^}]*\}/g, '{}').replace(/\\'/g, '\''));
  for (const m of ui.matchAll(/urdu\('((?:[^'\\]|\\.)*)'\)/g)) shapes.add(m[1]);
  const miss = [...shapes].filter(s => !Object.hasOwn(U.UR, s));
  check(`every line written in the card's own file has Urdu (${shapes.size})`, shapes.size >= 30 && !miss.length, miss); }

/* ---------- every line the other modules hand the card has Urdu ---------- */
// Words that stay in English on purpose: units, sources, and names of foods and products.
const KEEP = /\b(mg|µg|g|ml|USDA FoodData Central|NHS|Adequate Intake|Institute of Medicine|World Health Organization|NASEM|EFSA|US level|safe level|Dietary Reference Intakes|US National Academies|tables from the NIH Office of Dietary Supplements)\b/g;
const left = (s, names = []) => { let t = s; for (const nm of names) t = t.split(nm).join(' '); return (t.replace(KEEP, ' ').match(/[A-Za-z]{2,}/g) || []); };
const lines = []; // [english, names that stay as they are]
const add = (s, names = []) => { if (s && /[A-Za-z]{2}/.test(s.replace(KEEP, ' '))) lines.push([s, names]); }; // a line of figures and units only ("100 g") has nothing to translate
const adult = { age: 28, sex: 'female' };
for (const nu of M.NUTRIENTS) { add(nu.label); add(M.lower(nu.label));
  add(`Read from about 72% of what you logged, by energy. The rest has no figure for ${M.lower(nu.label)}.`);
  add(`Counted before cooking. Heat and cooking water lower ${M.lower(nu.label)}, so what you ate is less than this.`);
  add(`Dishes with the most ${M.lower(nu.label)} per serving`);
  add(`No food in the app that fits your food choices has a full ${M.lower(nu.label)} figure.`); }
for (const g of ['Minerals', 'Vitamins']) add(g);
add(M.shareLine({ kcal: 2000, share: 0.82, missing: [] }));
add(M.shareLine({ kcal: 2000, share: 0.82, missing: [{ name: 'Hot tea' }, { name: 'Fish' }] }), ['hot tea', 'fish']);
add(M.shareLine({ kcal: 2000, share: 0.5, missing: ['A', 'B', 'C', 'D', 'E', 'F'].map(x => ({ name: `Food${x}` })) }), ['fooda', 'foodb', 'foodc', 'foodd']);
add(M.shareLine(null));
for (const f of [{ g: 23, known: 3, of: 3 }, { g: 23, known: 2, of: 3 }, { g: 0, known: 0, of: 0 }, { g: 0, known: 0, of: 2 }]) for (const r of [25, null]) add(MM.fibreLine(f, r).text);
add(MM.sodiumLine(null).text); add(MM.sodiumLine({ mg: 1234, kcal: 2000, share: 0.9, packMg: 0 }).text); add(MM.sodiumLine({ mg: 1234, kcal: 2000, share: 0.9, packMg: 310 }).text);
add(MN.microNotes({ profile: adult }).salt); add(MN.microNotes({ profile: { ...adult, healthFlags: ['bp'] } }).salt);
for (const key of Object.keys(MN.UPPER)) add(MN.microNotes({ profile: adult }, { n: { [key]: { amount: MN.UPPER[key].ul * 1.2, share: 1, shown: true } } }).over[0].text);
{ const supp = { ca: { amount: 1200, unit: 'mg', atLeast: false, sources: ['Calcium tablet'] }, vitD: { amount: 25, unit: 'µg', atLeast: true, sources: [] }, zn: { amount: 15, unit: 'mg', atLeast: false, sources: ['Zinc', 'Multi', 'Third', 'Fourth'] } };
  add(MS.suppLine('ca', supp), ['Calcium tablet']); add(MS.suppLine('vitD', supp)); add(MS.suppLine('zn', supp), ['Zinc', 'Multi', 'Third']);
  for (const o of MS.combinedOver({ n: { ca: { amount: 1500, share: 1, shown: true }, zn: { amount: 12, share: 0.8, shown: true }, vitD: { amount: 80, share: 1, shown: true } } }, supp, adult)) add(o.text, [MS.totalUpper(o.key, adult).src]); }
for (const p of [adult, { age: 12 }, { age: 17, sex: 'female', pregnant: true }, { ...adult, pregnant: true }, { ...adult, breastfeeding: true }]) { const r = M.referenceFor(p); add(r.note); add(r.why); }
add(MN.REGION_NOTE); add(MM.WHY_MAIN); add(MM.WHY_FIBRE); add(MM.WHY_SODIUM); add(MM.WHY_SODIUM_PACK);
add(M.offerRule({ ...adult, pregnant: true }).note);
for (const s of [MG.GAP_INTRO, MG.GAP_KIDNEY, MG.GAP_POTASSIUM, MG.GAP_WARFARIN, MG.GAP_VITD, MT.TREND_NOTE]) add(s);
for (const k of MM.MAIN) for (const f of MG.foodsFor(k, { max: 99 })) add(f.portion);
for (const w of [0, 1, 2, 11]) add(MT.weekName(w));
for (const p of [{ state: 'few' }, { state: 'gap' }, { state: 'shown', amount: 9.1, partial: true }]) for (const u of ['mg', 'µg']) add(MT.pointText(p, u));
add(MT.trendLine({ weeks: [1], withFigures: 0, span: 4 })); add(MT.trendLine({ weeks: [1], withFigures: 3, span: 12 }));
{ const ref = M.referenceFor(adult); // her own doctor's target: the question, the note, each refusal and the line under the row
  for (const v of ['', '1800', '45']) add(MTG.checkTarget('fe', v, ref, adult).why); add(MTG.checkTarget('fe', '5', M.referenceFor({ age: 12 }), { age: 12 }).why);
  add(MTG.TARGET_ASK); add(MTG.TARGET_NOTE); add(MTG.ownLine('fe', MTG.withTargets(ref, { fe: { v: 27 } }, adult))); }
{ const miss = lines.filter(([s]) => !U.hasUrdu(s)).map(([s]) => s);
  check(`every line the card's modules can hand it has Urdu (${lines.length})`, lines.length > 150 && !miss.length, [...new Set(miss)]);
  const english = lines.map(([s, names]) => [s, left(U.ur(s), names)]).filter(([, w]) => w.length);
  check('no English words are left in those lines (units, sources and food names apart)', !english.length, english.slice(0, 6));
  const nums = lines.filter(([s]) => !(s.match(/\d[\d,.]*\d|\d/g) || []).every(x => U.ur(s).includes(x))).map(([s]) => s);
  check('every figure survives the translation', !nums.length, nums.slice(0, 5)); }

/* ---------- the lookup ---------- */
check('a nutrient inside a sentence is translated too', /آئرن/.test(U.ur('Dishes with the most iron per serving')) && /وٹامن بی 12/.test(U.ur('Dishes with the most vitamin B12 per serving')));
check('parts can change order', U.ur('23 g of 25 g') === '25 g میں سے 23 g');
check('"about" and "at least" inside a sentence are translated', /کم از کم/.test(U.ur('Your supplements add at least 25 µg a day. This is not in the food figure above.')) && /تقریباً/.test(U.ur('Your supplements add about 25 µg a day. This is not in the food figure above.')));
check('two sentences in one line are each translated', U.ur(`${MN.SALT_GUIDE} With your health condition, your doctor may set a lower amount: keep to theirs.`) === `${U.UR[MN.SALT_GUIDE]} ${U.UR['With your health condition, your doctor may set a lower amount: keep to theirs.']}`);
check('a line with no Urdu comes back as written, never empty', U.ur('Chicken karahi') === 'Chicken karahi' && U.ur('') === '' && U.ur('12 345') === '12 345' && U.hasUrdu('Chicken karahi') === false);
check('a day name that is a date stays as it is', U.ur('Mon 14 Dec') === 'Mon 14 Dec' && U.ur('Today') === 'آج');

console.log(fails ? `\n${fails} FAILED (${n})` : `\nALL PASS (${n})`);
process.exit(fails ? 1 : 0);
