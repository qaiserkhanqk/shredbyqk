// Running in Urdu (QK, 30 Dec 2026): every piece of text on every running screen has Urdu, says the same numbers, keeps
// them in order, calls the member آپ, and is never half English. Words: js/run-ur.js. Run: node tests/run-ur.test.mjs
import { RUN_UR, PACE_UR, RUN_ROOTS, runLookup, iso } from '../js/run-ur.js';
import { look } from '../js/ur-cards.js';
import { ROOTS } from '../js/ur-cards-dict.js';
import { toUrdu } from '../js/coach-ur.js';
import { runScreens, pieces } from './lib/run-screens.mjs';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : '  — ' + JSON.stringify(d).slice(0, 900)}`); };
const { screens, toasts } = await runScreens(), at = new Map();
for (const [name, html] of [...screens, ...toasts.map(t => ['toast', `<p>${t}</p>`])]) for (const t of pieces(html)) if (!at.has(t)) at.set(t, name);
const lines = [...at.keys()].map(en => ({ en, ur: look(en, true, true), at: at.get(en) })), bare = s => s.replace(/[\u2066\u2069]/g, '');
check(`the screens were really drawn (${screens.length} screens, ${lines.length} pieces of text)`, screens.length > 3000 && lines.length > 2500 && !screens.some(s => /failed/.test(s[0])));
check('every piece has Urdu', !lines.some(l => l.ur == null), lines.filter(l => l.ur == null).slice(0, 8).map(l => [l.at, l.en]));
const done = lines.filter(l => l.ur != null), UNITS = /°C|\b(?:km\/h|m\/s|km|kg|fps|ms|GPS|QK|PMID|doi|s10439|5K|10K)\b/g;
check('and nothing in it is left in English', !done.some(l => /[A-Za-z]/.test(bare(l.ur).replace(UNITS, ''))), done.filter(l => /[A-Za-z]/.test(bare(l.ur).replace(UNITS, ''))).slice(0, 5));
// The same numbers. A figure lost or changed in a safety line would be the worst mistake this list could make.
const nums = s => (bare(s).match(/\d+(?:[.,]\d+)*/g) || []).sort().join(' '), hours = s => /\d h \d/.test(s);
check('every line says the same numbers as the English', !done.some(l => !hours(l.en) && nums(l.en) !== nums(l.ur)), done.filter(l => !hours(l.en) && nums(l.en) !== nums(l.ur)).slice(0, 6).map(l => [l.en, l.ur]));
// Order: a dash, a × or a unit beside a number sits inside a left-to-right wrap.
const loose = u => u.replace(/\u2066[^\u2069]*\u2069/g, ' ').match(/\d\s?[–×]\s?\d|\d:\d|\d\s?(?:km|\/km|kg|fps|ms)\b/);
check('ranges, sets, paces and units keep their order in right-to-left text', !done.some(l => loose(l.ur)), done.filter(l => loose(l.ur)).slice(0, 5).map(l => l.ur));
check('finish times read as times: 1:52–2:05', runLookup('1 h 52 – 2 h 05') === '\u20661:52–2:05\u2069 گھنٹے' && runLookup('58 min – 1 h 04') === '\u206658\u2069 منٹ – \u20661:04\u2069 گھنٹے'.replace(/\u206658\u2069/, '58') && runLookup('pace /km') === 'رفتار \u2066/km\u2069', [runLookup('1 h 52 – 2 h 05'), runLookup('58 min – 1 h 04'), runLookup('pace /km')]);
check('the order marks themselves', iso('5:28–5:59 /km') === '\u20665:28–5:59 /km\u2069' && iso('ہفتہ 3') === 'ہفتہ 3' && iso('3 × 20 میٹر') === '\u20663 × 20\u2069 میٹر' && iso(iso('7.9 km')) === '\u20667.9 km\u2069', [iso('5:28–5:59 /km'), iso('3 × 20 میٹر')]);
// How it speaks.
const all = Object.values(RUN_UR).join(' ');
check('آپ only: no tum or tu, no slash forms', !/(?:^|[\s"(])(?:تم|تمہارا|تمہاری|تمہارے|تمہیں|تو ہے|تیرا|تیری|تیرے|تجھے|کرو|جاؤ|رکو|دوڑو|لو|دو گے|کرتی ہیں\/)(?=[\s۔،؟!)"]|$)/.test(all) && !/[آ-ے]\/[آ-ے]/.test(all.replace(/آگے \/ /g, '')), all.match(/\S*[آ-ے]\/[آ-ے]\S*/)?.[0]);
const doctor = done.filter(l => /\b(doctor|physio|surgeon|care team|ambulance)\b/i.test(l.en) && !/^Common rehab/.test(l.en));
const NAMES = [[/doctor/i, 'ڈاکٹر'], [/physio/i, 'فزیو'], [/surgeon/i, 'سرجن'], [/care team/i, 'معالج ٹیم'], [/ambulance/i, 'ایمبولینس'], [/rest today/i, 'آج آرام'], [/stop /i, /رک جائیں|بند کریں|روک|نہ جانے/]];
const lost = doctor.filter(l => NAMES.some(([e, u]) => e.test(l.en) && !(u instanceof RegExp ? u.test(l.ur) : l.ur.includes(u))));
check(`lines that send someone for help name the same help (${doctor.length})`, doctor.length >= 8 && !lost.length, lost.slice(0, 4).map(l => [l.en, l.ur]));
const NOT = [['No run today', /نہیں/], ['No running for now', /نہیں/], ['No sprints or all-out running tests for now. Your plan keeps to easy running.', /نہیں.*آسان/], ['Race plans can wait for now. Easy running is here for you.', /انتظار.*آسان/], ['The same distance at an easy, talking pace. No all-out efforts for now.', /وہی فاصلہ.*نہیں/], ['No runs on these days.', /نہیں/], ['Hard running is off for now, so today\'s run is easy.', /بند.*آسان/]];
check('a "no" stays a "no"', NOT.every(([e, u]) => u.test(look(e, true, true) || '')), NOT.filter(([e, u]) => !u.test(look(e, true, true) || '')).map(x => x[0]));
// Short: the screens are meant to be simple. Labels get a little room, sentences none.
const long = done.filter(l => !/^(Race order|Practise|Warm up 10 min\. Practise)/.test(l.en) && bare(l.ur).length > Math.max(l.en.length * 1.1, l.en.length + 9)); check('nothing is longer than the English', !long.length, long.slice(0, 12).map(l => [l.en, l.ur, l.en.length, bare(l.ur).length]));
check('a number slot takes numbers only: the seconds stay beside "down", not in front of the exercise', /^بینڈ.*نیچے آتے 2 سیکنڈ$/.test(look('Banded standing hip flexion: 3 × 8 each leg, knee up fast, 2 seconds down', true, true) || ''), look('Banded standing hip flexion: 3 × 8 each leg, knee up fast, 2 seconds down', true, true));
// All or nothing.
check('a line with one unknown part stays whole in English', runLookup('Your plan is working around your spleen, so today\'s run becomes a bike, a swim or a walk at the same easy effort.') === null && look('No run and zebra crossing today', true, true) === null && look('Steady', false, true) === 'برقرار' && look('Steady', true, true) === PACE_UR.Steady);
check('running keeps its own list of places, and the shared one is as it was', RUN_ROOTS.includes('#runPage') && !ROOTS.some(r => RUN_ROOTS.includes(r) && r !== '#toast'));
// The voice on a live run (a phone with an Urdu voice; js/coach.js).
const V = ['Run started.', 'Paused.', 'Auto-paused.', 'Resumed.', '1 kilometre. That one took 5 minutes 1 second.', '12 kilometres. That one took 6 minutes 24 seconds.', 'Run finished. 5.02 kilometres.'];
check('the live run speaks Urdu', V.every(t => /[آ-ے]/.test(toUrdu(t) || '')) && toUrdu(V[5]).includes('بارہ') && toUrdu(V[5]).includes('24') && toUrdu(V[6]).includes('5.02'), V.map(toUrdu));
console.log(fails ? `${fails} failing` : 'all passed'); process.exit(fails ? 1 : 0);
