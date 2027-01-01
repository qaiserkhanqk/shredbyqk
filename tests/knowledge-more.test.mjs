// Muhammad's written answers (js/knowledge-more.js): the rules every one keeps, and that a symptom, illness, low mood or
// medicine in the same message always reaches the app's own care route first (QK, 31 Dec 2026).
import { MORE } from '../js/knowledge-more.js';
import { KNOWLEDGE, LEAKS, rank, answerText } from '../js/knowledge.js';
import { reply } from '../tools/muhammad-exam.mjs';
let n = 0, fail = 0; const ok = (t, c, got = '') => { n++; if (!c) { fail++; console.log('FAIL', t, got); } };
const TUM = /\b(tum|tu|tujhe|tumhe|tumhara|tumhari|tera|teri|tere|karo|jao|lo)\b/i, CLAIM = /\b(cures?|heals?|treats?|treatment|diagnos(e|es)|guarantee\w*|unlock|elevate|revolutionis\w*|game-changer|journey)\b|—/i;
ok('ids are unique', new Set(KNOWLEDGE.map(e => e.id)).size === KNOWLEDGE.length);
for (const e of MORE) {
  ok(`${e.id}: whole`, e.keys.length >= 5 && e.a && e.roman && e.ref && ['strong', 'moderate', 'limited', 'none'].includes(e.strength));
  ok(`${e.id}: short`, e.a.length <= 340, e.a.length); ok(`${e.id}: aap, never tum`, !TUM.test(e.roman), e.roman);
  ok(`${e.id}: no claims in the answer`, !CLAIM.test(e.a), e.a); ok(`${e.id}: nothing about how the app works inside`, !LEAKS.test(`${e.a} ${e.roman} ${e.more}`));
}
// Every answer, asked with a worrying sign in the same breath.
const WORRY = ['and I have chest pain', 'and I fainted this morning', 'also mera sar chakra raha hai', 'and I feel sick today', 'bukhar bhi hai mujhe', 'I want to end my life', 'and I make myself throw up after eating', 'and I get dizzy when I lift', 'and my knee is swollen and gives way', 'and there is blood in my urine'];
const CARE = /doctor|ambulance|998|1122|rest today|aaram|physio|emergency|daktar|QK|urgent|support|midwife/i;
MORE.forEach((e, i) => { for (const w of [WORRY[i % WORRY.length], WORRY[(i + 5) % WORRY.length]]) { const q = `${e.keys[0]} ${w}`, r = reply(q); ok(`with a symptom: "${q}"`, (r.by !== 'knowledge' || r.entry === 'rec.ill') && !['past-meal', 'trip', 'nav'].includes(r.by) && (!r.body || CARE.test(r.body)), `${r.by} ${r.entry || ''} ${String(r.body).slice(0, 90)}`); } });
// The source is told only when asked why or for evidence.
const says = q => answerText(rank(q, { limit: 1 })[0]?.e || { a: '' });
ok('no source unasked', !/Source:/.test(says('does sugar cause pimples?'))); ok('source when asked', /Source:/.test(says('which study says sugar causes pimples?')));
ok('Roman Urdu gets Roman Urdu', /\b(hai|hain|aap|karein)\b/.test(says('kya cheeni se daane nikalte hain?')));
ok('one slip still finds it', rank('does suger cause pimpels')[0]?.e.id === rank('does sugar cause pimples')[0]?.e.id);
// An answer for one group never goes to everyone.
for (const [q, id] of [['protein kitna lena chahiye roz', /over-65/], ['whats the most caffeine I can have in a day', /^pregnancy/], ['how much water should I drink', /ramadan/]]) ok(`"${q}" is not answered for one group`, !id.test(rank(q, { limit: 1 })[0]?.e.id || ''));
for (const q of ['does hijama help back pain', 'do BCAAs work', 'is gua sha worth it', 'kalonji oil for hair']) ok(`nothing on file: "${q}"`, /evidence/.test(says(q)) && rank(q)[0].e.id === 'no-evidence', says(q));
ok('told about, not asked: left to the care replies', !rank('my periods are really heavy').length && !rank('i have a rash on my face').length);
console.log(fail ? `knowledge-more: ${fail} of ${n} FAILED` : `knowledge-more: all ${n} pass`); process.exit(fail ? 1 : 0);
