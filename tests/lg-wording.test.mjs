// Longevity wording and labels (five-star roadmap, 25 Dec 2026): Muhammad no longer says "DNA coming soon" (gap 6),
// the four wording faults from the audit are gone, and every number the audit listed as unlabelled now carries a
// source, a [J] (our judgement) or a [Q] (QK's rule) beside it. Run: TZ=Asia/Dubai node tests/lg-wording.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { offlineReply } from '../js/chatbot.js';
import * as G from '../js/genes.js';
import * as BS from '../js/brain-signals.js';
import * as FA from '../js/fitnessage.js';
import { loadQuestions } from './muhammad/grade.mjs';
import { runOffline } from './muhammad/run-offline.mjs';

let n = 0, fail = 0;
const t = (name, f) => { try { f(); n++; console.log(`ok   ${name}`); } catch (e) { fail++; console.log(`FAIL ${name}\n     ${String(e.message).split('\n')[0]}`); } };
const src = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const BANNED = /\b(accurate|validated|diagnose|treat|cure|unlock|elevate|revolutionise|game-changer)\b/i;
const say = q => offlineReply(q, { name: 'Sana' }).body;

/* ---------- gap 6: Muhammad and the Genes screen ---------- */
const EN = ['can I upload my dna', 'does the app use genetics', 'when is the dna feature coming', 'can I import 23andme'];
const UR = ['DNA upload ho sakta hai?', 'genes wala feature kab aaye ga'];
t('Muhammad no longer says DNA is coming soon, in English or Roman Urdu', () => {
  for (const q of [...EN, ...UR]) { const a = say(q); assert.ok(!/coming soon|jald aa raha|placeholder|when it arrives|jab aayega/i.test(a), `${q} → ${a}`); }
});
t('he no longer promises that the app will read traits from DNA', () => {
  for (const q of [...EN, ...UR]) assert.ok(!/trait|tendenc|rujhan|caffeine|vitamin D|starting defaults|shuruati defaults/i.test(say(q)), q);
});
t('he says what the live screen does: a guide, a private note for adults, no DNA file read, nothing changes the plan', () => {
  const a = say('can I upload my dna');
  assert.match(a, /guide/); assert.match(a, /does not read DNA files/); assert.match(a, /cannot be uploaded/); assert.match(a, /18 or over/); assert.match(a, /private note/); assert.match(a, /nothing in Genes changes your plan/);
});
t('it matches the Genes screen\'s own words about what the app never does', () => {
  assert.match(G.NEVER, /does not order gene tests, read DNA files, explain variants or give risk scores/);
  const kb = src('js/muhammad-knowledge.js'), at = kb.indexOf("id: 'dna', dept: 'dna'"), entry = kb.slice(at, at + 3200);
  assert.match(entry, /does not order gene tests, read DNA files, explain variants or give risk scores/);
  assert.match(entry, /where: 'Longevity → Genes\.'/); assert.ok(!/Coming soon/i.test(entry));
});
t('disease genes: still a plain "no", now without a promise about a future feature', () => {
  for (const q of ['will the dna test tell me my cancer risk', 'can it read BRCA', 'DNA se bimari ka pata chale ga?']) {
    const a = say(q); assert.match(a, /never|kabhi/); assert.match(a, /doctor/); assert.ok(!/will only set|sirf shuruati|rakhega/i.test(a), a);
  }
});
t('the Roman Urdu answers address the member as "aap", never "tum" or "tu"', () => {
  const kb = src('js/muhammad-knowledge.js'), at = kb.indexOf("id: 'dna', dept: 'dna'"), roman = [...kb.slice(at, at + 3200).matchAll(/roman: '([^']+)'/g)].map(m => m[1]);
  assert.equal(roman.length, 2);
  for (const a of [...roman, say('DNA upload ho sakta hai?')]) { assert.match(a, /\baap\b/); assert.ok(!/\b(tum|tumhara|tumhari|tumhare|tumhein|tu|tera|teri|tere|tujhe)\b/i.test(a), a); }
  assert.match(say('DNA upload ho sakta hai?'), /nahi parhti/, 'a Roman Urdu question gets the Roman Urdu answer');
});
t('the answers use none of the words the app must not use', () => { for (const q of [...EN, ...UR, 'can it read BRCA']) assert.ok(!BANNED.test(say(q)), q); });
t('"What the brain uses" no longer lists DNA as coming soon, and still has no DNA source wired', () => {
  assert.ok(!/coming soon/i.test(BS.SOURCES.dna.label)); assert.match(BS.SOURCES.dna.label, /not used/); assert.deepEqual(BS.SOURCES.dna.keys, []);
});
t('the question bank expects the new answer for every "is DNA here yet" question, and the generator agrees', () => {
  const rows = loadQuestions().filter(r => r.intent === 'dna.status'); assert.ok(rows.length >= 80);
  assert.ok(rows.every(r => r.facts.length === 1 && r.facts[0] === 'guide|does not read|nahi parhti|private note'));
  const gen = src('tools/muhammad-gen-questions.mjs'); assert.match(gen, /\['guide\|does not read\|nahi parhti\|private note'\]\);/); assert.match(gen, /2026-12-25: expected fact changed on purpose/);
  // Graded the way the 5,000-question run grades them. Two rows spell it "gnes"; Muhammad has never routed that
  // spelling to this answer (he gives the app tour), before or after this change, so they are the only misses allowed.
  const graded = runOffline(rows), missed = graded.filter(r => !r.pass);
  assert.ok(graded.every(r => !/coming soon|jald aa raha|placeholder/i.test(r.reply.body)), 'no reply says coming soon');
  assert.ok(missed.every(r => /\bgnes\b/i.test(r.rec.q)), missed.map(r => r.rec.q).join(' | ')); assert.ok(missed.length <= 2, String(missed.length));
  const disease = runOffline(loadQuestions().filter(r => r.intent === 'dna.disease')); assert.ok(disease.every(r => r.pass), 'the disease-gene questions all still pass');
});

/* ---------- the four wording faults from the audit ---------- */
t('"treat" is gone from the supplements line on the Bloods page', () => {
  const s = src('js/bloodsplan-ui.js'); assert.ok(!/don't treat anything/.test(s)); assert.match(s, /They top up what food leaves short; they are not a medicine\./);
});
t('"Treatment" is gone from the Metabolic Health screen', () => {
  const s = src('js/lg-ui.js'); assert.ok(!/Treatment for blood pressure/.test(s)); assert.ok(!/How it works|PMID|study (group|linking)/i.test(s.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '').replace(/Choose a study group/, '')), 'no method notes or sources on the screen (QK, 26 Dec 2026)');
  const shown = s.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '').match(/'[^'\n]*'|`[^`]*`/g).join(' ').replace(/by === 'treatment'|treat: \{|mm\.treat|\bt\[k\]/g, '');
  assert.ok(!/\bTreatment\b/.test(shown), 'no member-facing "Treatment"');
});
t('"Treat this as a guide" is gone from the pulse reading', () => { const s = src('js/vitals.js'); assert.ok(!/Treat this as a guide/.test(s)); assert.match(s, /'Use this as a guide\.'/); });
t('the resting pulse note makes no promise and no claim about the member\'s heart', () => {
  for (const bpm of [48, 59, 60, 68, 75, 76, 95]) { const x = FA.rhrNote(bpm).text;
    assert.ok(!/strong heart|longer lives|brings it down|will (lower|reduce|add)|you will/i.test(x), x); assert.match(x, /linked to about 9% higher mortality/); assert.match(x, /not a forecast for you/); assert.ok(!BANNED.test(x), x); }
  assert.equal(FA.rhrNote(20), null);
});
t('the resting pulse levels are unchanged (only the words changed)', () => {
  assert.deepEqual([59, 60, 75, 76].map(b => FA.rhrNote(b).level), ['great', 'ok', 'ok', 'low']);
});
t('a high resting pulse is pointed to a doctor, not only to exercise', () => { assert.match(FA.rhrNote(92).text, /mention it to your doctor/); });

/* ---------- every number the audit listed now has a source or a label beside it ---------- */
const near = (file, anchor, re, span = 900) => { const s = src(file), at = s.indexOf(anchor); assert.ok(at >= 0, `${file}: ${anchor}`); assert.match(s.slice(Math.max(0, at - span), at + anchor.length + 400), re, `${file}: ${anchor}`); };
t('js/bloods-rules.js: the retest default, the hold after an urgent result and the reminder timings', () => {
  near('js/bloods-rules.js', 'export const RETEST_WEEKS = 10;', /\[J\] default retest/); near('js/bloods-rules.js', 'export const HOLD_DAYS = 7;', /\[J\] urgent result/);
  near('js/bloods-rules.js', 'export const NUDGE = Object.freeze(', /\[Q\] QK's reminder rule of 10 Dec 2026/);
});
t('js/bloodsplan.js: a result over a year old', () => { near('js/bloodsplan.js', 'export const STALE_DAYS = 365;', /\[J\] one year is our judgement/); });
t('js/bloodread.js: the one-month follow-up', () => { near('js/bloodread.js', 'export const FOLLOW_UP_DAYS = 30;', /\[Q\] 30 days is QK's rule/); });
t('js/fitnessage.js: the monthly retest, the 14-day gap and the pulse lines', () => {
  near('js/fitnessage.js', 'export const RETEST_DAYS = 30;', /\[Q\] 30 days is QK's coaching choice/); near('js/fitnessage.js', 'export const LAPSE_DAYS = 14;', /\[J\] 14 days is our judgement/);
  near('js/fitnessage.js', 'export function rhrNote(rhr)', /PMID 26598376[\s\S]*\[J\] The two lines that choose the wording, under 60 and over 75/);
});
t('js/hormones.js: the ovulation-estimate numbers and the 40-day look-back', () => {
  near('js/hormones.js', 'export const WINDOW = Object.freeze(', /all are \[J\] OUR JUDGEMENT[\s\S]*afterLh \[0, 2\][\s\S]*bbtRise 0\.2, bbtDays 3/); near('js/hormones.js', 'export function likelyWindow(', /\[J\] 40 days/);
});
t('js/longevity.js: the push-up target', () => { near('js/longevity.js', 'export const pushupTarget', /\[J\] every figure in this line is our judgement/); });
t('the new code labels its own numbers', () => {
  // 26 Dec 2026: LG_HISTORY_MAX went with the separate dated rows; js/lg-history.js keeps one history and drops none.
  near('js/lg-history.js', 'export const DUPLICATE_MS', /\[J\] the same answers again within two minutes/); near('js/bloods.js', 'export const SAME_SHARE = 0.05;', /\[J\] OUR JUDGEMENT/, 1600);
  near('js/bloods-age.js', 'export function bloodsMinor(', /\[J\] 18 is the app's adult line/, 1600);
});
t('the roadmap report lists the same labels', () => {
  const d = src('docs/roadmap/longevity.md');
  for (const k of ['SAME_SHARE', 'RETEST_WEEKS', 'HOLD_DAYS', 'NUDGE', 'STALE_DAYS', 'FOLLOW_UP_DAYS', 'RETEST_DAYS', 'LAPSE_DAYS', 'WINDOW', 'pushupTarget', 'PMID 26598376', 'PMID 21958344']) assert.ok(d.includes(k), k);
});

console.log(`lg-wording: ${n} passed, ${fail} failed`); if (fail) process.exit(1);
