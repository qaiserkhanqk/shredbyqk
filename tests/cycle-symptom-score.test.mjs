// The monthly menopause symptom check (js/cycle/symptom-score.js, 27 Dec 2026). Made-up data only.
import fs from 'node:fs';
import * as SS from '../js/cycle/symptom-score.js';
import { scoreCardHTML } from '../js/cycle/symptom-score-ui.js';
import * as M from '../js/cycle/model.js';
import { applyRestore, FORMAT } from '../js/cycle/restore.js';
import { clinicianSummary, summaryText } from '../js/cycle/summary.js';
import { addDays } from '../js/cycle/dates.js';
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; if (!c) console.log(`FAIL ${n}${d !== undefined ? ' — ' + JSON.stringify(d).slice(0, 300) : ''}`); };
const throws = (f, code) => { try { f(); return false; } catch (e) { return e.code === code; } };
const T = '2026-12-27', WHO = { adult: true, age: 50 };
const st = (peri = true) => { const s = M.blankState('u'); M.giveConsent(s, '2026-01-01T00:00:00Z'); if (peri) M.setSituation(s, 'perimenopause', true); return s; };
const all = (n, x = {}) => ({ ...Object.fromEntries(SS.ITEMS.map(i => [i.id, n])), ...x });
const put = (s, date, answers, signs = []) => SS.saveCheck(s, { answers, signs, none: !signs.length }, { today: date });

/* who */
ok('offered when she says perimenopause or menopause in Cycle', SS.offered(st(), WHO));
ok('offered when she chose it for her plan', SS.offered(st(false), { ...WHO, stage: true }));
ok('not offered to anyone else, whatever the age', !SS.offered(st(false), WHO) && !SS.offered(st(false), { adult: true, age: 58 }));
ok('not offered under 18, or when adult is not known', !SS.offered(st(), { adult: false, age: 16 }) && !SS.offered(st(), {}));
ok('not offered without Cycle consent', !SS.offered(M.blankState('u'), { ...WHO, stage: true }));
for (const k of ['pregnant', 'postpartum']) { const s = st(); M.setSituation(s, k, true); ok(`not offered: ${k}`, !SS.offered(s, WHO)); }
ok('not offered when she said pregnant or breastfeeding elsewhere in the app', !SS.offered(st(), { ...WHO, blocked: true }));
ok('hormonal contraception does not hide it (it reads no bleeding pattern)', (() => { const s = st(); M.setSituation(s, 'hormonalContraception', true); return SS.offered(s, WHO); })());

/* answers and score */
ok('9 symptoms, 0 to 27', SS.ITEMS.length === 9 && SS.MAX === 27 && SS.total(all(3)) === 27 && SS.total(all(0)) === 0);
ok('every symptom and the warning question must be answered', !SS.complete({ answers: { heat: 1 }, signs: [], none: true }) && !SS.complete({ answers: all(1), signs: [], none: false }) && SS.complete({ answers: all(1), signs: [], none: true }) && SS.complete({ answers: all(1), signs: ['chest'], none: false }));
ok('"none" together with a sign is refused', !SS.complete({ answers: all(1), signs: ['chest'], none: true }));
ok('wrong answers and unknown signs are refused', throws(() => put(st(), T, all(4)), 'INVALID_INPUT') && throws(() => put(st(), T, all(1), ['x']), 'INVALID_INPUT') && throws(() => put(M.blankState('u'), T, all(1)), 'NO_CONSENT'));

/* never a daily question */
{ const s = st(); put(s, '2026-11-30', all(1));
  ok('closed for 28 days', !SS.isDue(s, T) && SS.nextDate(s, T) === '2026-12-28' && throws(() => put(s, T, all(1)), 'INVALID_INPUT') && SS.isDue(s, '2026-12-28'));
  ok('Undo takes the latest back', SS.isDue(SS.undoLast(s), T)); }

/* change over time */
{ const s = st(); put(s, '2026-09-01', all(1)); ok('one check: a score and no comparison', SS.scoreView(s, '2026-09-01', WHO).change === null && SS.scoreView(s, '2026-09-01', WHO).score === 9);
  put(s, '2026-10-01', all(1, { heat: 3 })); ok('2 points up: about the same', SS.scoreView(s, '2026-10-01', WHO).change === 'same');
  put(s, '2026-11-01', all(2)); ok('7 up: more', SS.scoreView(s, '2026-11-01', WHO).change === 'more');
  put(s, '2026-12-01', all(1)); ok('9 down: less', SS.scoreView(s, T, WHO).change === 'less');
  ok('history in order', SS.scoreView(s, T, WHO).history.map(h => h.score).join() === '9,11,18,9');
  for (let i = 1; i < 9; i++) put(s, addDays('2026-12-01', i * 30), all(1)); ok('the card draws the last six', SS.scoreView(s, '2027-09-01', WHO).history.length === 6); }

/* doctor */
{ const s = st(); put(s, '2026-10-01', all(0), ['bleedAfter']); put(s, '2026-11-01', all(0));
  ok('bleeding after menopause stays on screen after a calm month', SS.openSigns(s).map(x => x.id).join() === 'bleedAfter' && /see a doctor/.test(scoreCardHTML(s, T, WHO, null)));
  SS.markChecked(s); ok('until she says it was checked', !SS.openSigns(s).length); }
{ const s = st(); put(s, T, all(0), ['bleedHeavy', 'harm', 'chest']); const h = scoreCardHTML(s, T, WHO, null);
  ok('urgent signs come first', SS.openSigns(s).slice(0, 2).every(x => x.urgent) && /urgent medical help now/.test(h)); ok('thoughts of self-harm open Help now', /data-go="help"/.test(h)); }
ok('a warning shows at the tap, before saving', /urgent medical help now/.test(scoreCardHTML(st(), T, WHO, { answers: {}, signs: ['chest'], none: false })));
{ const s = st(); put(s, T, all(0, { heart: 3 })); ok('a racing heart a lot: doctor', SS.scoreView(s, T, WHO).notes.join() === SS.HEART_LINE); ok('under 40: doctor', SS.scoreView(s, T, { adult: true, age: 37 }).notes.includes(SS.UNDER_40_LINE)); }

/* words */
{ const s = st(); put(s, '2026-11-01', all(1)); put(s, T, all(2)); const words = [scoreCardHTML(s, T, WHO, null), scoreCardHTML(s, T, WHO, { answers: {}, signs: SS.SIGNS.map(x => x.id), none: false })].join(' ').replace(/<[^>]+>/g, ' ');
  ok('says it is not a tested questionnaire', words.includes('not a tested questionnaire'));
  ok('no banned words, band, diagnosis or other women', !/\b(accurate|validated|diagnos\w*|treat\w*|cure|unlock|elevate|revolutionise|game-changer|mild|moderate|severe|average|normal|other women|percentile)\b/i.test(words), words.match(/\b(accurate|validated|diagnos\w*|treat\w*|cure|mild|moderate|severe|average|normal)\b/i)); }
ok('nothing drawn for anyone it is not for', scoreCardHTML(st(false), T, WHO, null) === '');

/* kept private, exported, restored, in the doctor summary */
{ const s = st(); put(s, '2026-11-01', all(2), ['bleedAfter']); const f = { format: FORMAT, schema: M.SCHEMA, data: structuredClone(s) }; f.data.symptomChecks.push({ v: 1, date: '2027-05-01', answers: all(1) }, { v: 1, date: '2026-10-01', answers: { heat: 9 } }, 'x');
  const n = st(false); applyRestore(n, f, { today: T }); ok('restore keeps the good check and its open sign, drops bad and future ones', n.symptomChecks.length === 1 && SS.openSigns(n).length === 1);
  const txt = summaryText(clinicianSummary(s, { today: T, months: 3 })); ok('the doctor summary lists it with its limits', /2026-11-01: 18/.test(txt) && /not a tested questionnaire/.test(txt) && /Warning signs ticked/.test(txt));
  ok('no line when there is no check', !/symptom check/.test(summaryText(clinicianSummary(st(), { today: T, months: 3 })))); }
ok('nothing else in the app reads the score', fs.readdirSync(new URL('../js/', import.meta.url)).filter(f => f.endsWith('.js')).every(f => !/symptomChecks|symptom-score/.test(fs.readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8')) || /^ur-cards/.test(f)));
console.log(`cycle-symptom-score: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
