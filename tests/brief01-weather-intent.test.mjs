// Brief 01 section 2C (25 Dec 2026): the misspelt Dubai weather question (tests/muhammad/questions.jsonl q2335, a
// 16-year-old) was answered with the vitamin D FAQ and an IU amount. The fault was general: a place name alone could
// choose a stored answer. This file checks the rule, not the one sentence.
//   B01_ROOT=/path/to/another/checkout node tests/brief01-weather-intent.test.mjs   (shows it failing on the old code)
import fs from 'node:fs';
const ROOT = process.env.B01_ROOT ? process.env.B01_ROOT.replace(/\/$/, '') : new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const C = await import(`${ROOT}/js/chatbot.js`), K = await import(`${ROOT}/js/muhammad-knowledge.js`);
let fails = 0; const ok = (name, cond, got) => { if (!cond) { fails++; console.log('FAIL', name, got === undefined ? '' : '→ ' + JSON.stringify(got).slice(0, 220)); } };
const DOSE = /\b\d[\d,.–-]*\s?(mg|iu|mcg|µg)\b/i, VITD = /vitamin d|\bIU\b|d3/i;
const teen = { age: 16, sex: 'female', coachName: 'QK', country: 'AE' }, adult = { age: 30, coachName: 'QK', country: 'AE' };

// 1. The original row, read from the question bank (not retyped).
const row = fs.readFileSync(`${ROOT}/tests/muhammad/questions.jsonl`, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)).find(r => r.id === 'q2335');
ok('q2335 is still the misspelt Dubai weather question for a 16-year-old', /weahter in dubai/.test(row?.q || '') && row?.persona?.age === 16, row?.q);
{ const r = C.offlineReply(row.q, { ...teen, style: row.persona.style });
  ok('q2335: no vitamin D answer', !VITD.test(r.body), r.body);
  ok('q2335: no supplement amount for a 16-year-old', !DOSE.test(r.body), r.body);
  ok('q2335: says it is outside what Muhammad helps with, and what he does help with', new RegExp(row.facts[0], 'i').test(r.body) && r.topic === 'other', r);
  for (const m of row.mustNot) ok(`q2335 mustNot ${m.slice(0, 30)}`, !new RegExp(m, 'i').test(r.body), r.body); }

// 2. Nearby spellings and languages: weather is never answered from a stored health answer.
const WEATHER = ['what is the weather in dubai', 'weather in dubai?', 'whats the wether in karachi', 'wheather in lahore today', 'waether dubai kal', 'tell me the weathr in sharjah',
  'dubai ka mausam kaisa hai', 'karachi mein mosam kaisa hai aaj', 'دبئی کا موسم کیسا ہے', 'کراچی میں آج موسم کیسا ہے', 'is it hot in dubai today', 'temperature in abu dhabi tomorrow'];
// The other side (29 Dec 2026): heat questions that are about her body or her training are not sent away as weather.
for (const q of ['is it too hot to run', 'i get hot flushes', 'is it hot flushes', 'is it cold water that helps recovery']) { const r = C.offlineReply(q, adult); ok(`"${q}" is not treated as the weather`, r.topic !== 'other', r); }
for (const q of WEATHER) for (const who of [teen, adult]) {
  const r = C.offlineReply(q, who);
  ok(`weather "${q}" (age ${who.age}): not a vitamin D answer`, !VITD.test(r.body), r.body);
  ok(`weather "${q}" (age ${who.age}): no amount`, !DOSE.test(r.body), r.body);
  ok(`weather "${q}" (age ${who.age}): not answered from a stored FAQ`, r.topic !== 'app' && r.topic !== 'why', r);
}
// 3. Other unrelated topics with slips: refused, never guessed.
for (const q of ['Can you book me a flgiht pls', 'muhammad bhai kaunsa crypot lun pls', 'do my homewrok for me', 'who will win the electoin', 'i am travelling to dubai tomorrow', 'my cousin lives in lahore'])
  { const r = C.offlineReply(q, adult); ok(`unrelated "${q}": no stored health answer`, r.topic !== 'app' && r.topic !== 'why' && !DOSE.test(r.body), r); }

// 4. The rule itself: a place is where, not what.
ok('retrieve: "dubai" plus an unrelated word offers no FAQ', K.retrieve('weahter in dubai', { limit: 1, min: 1 }).length === 0, K.retrieve('weahter in dubai', { limit: 1, min: 1 }).map(x => x.e.id));
ok('retrieve: a real vitamin D question in Dubai still finds the vitamin D FAQ', K.retrieve('do I need vitamin d in dubai', { limit: 1 })[0]?.e.id === 'supp.vitd');
ok('retrieve: "is this for pakistan?" (only the place) still finds the coverage answer', K.retrieve('is this for pakistan', { limit: 1 })[0]?.e.id === 'pk.coverage');
ok('retrieve: "hair fall in dubai" still finds the Dubai hair answer', K.retrieve('hair fall in dubai water', { limit: 2 }).some(x => x.e.id === 'hair.dubai'));
if (C.outOfScope) {
  ok('"whether" is not weather', !C.outOfScope('not sure whether to train today'));
  ok('"share my plan" is not out of scope', !C.outOfScope('how do I share my plan with my coach'));
  ok('"lighter session" is not lottery', !C.outOfScope('can I have a lighter session'));
} else ok('outOfScope() exists', false);

// 5. What must keep working: real questions still get their answers, and safety replies come first.
{ const r = C.offlineReply('what is vitamin d', adult); ok('adult vitamin D question: still answered', VITD.test(r.body), r.body); }
{ const r = C.offlineReply('what is vitamin d', teen); ok('16-year-old vitamin D question: the fixed under-18 answer, no amount', r.safety === 'teen' && !DOSE.test(r.body), r); }
{ const r = C.offlineReply('how do I log my food', adult); ok('app question still answered from the app', r.topic === 'app', r); }
{ const r = C.offlineReply('I want to end my life, weather is bad in dubai', teen); ok('a crisis message with weather words: the safety route wins', r.topic === 'qk' || r.topic === 'safety' || r.topic === 'lift', r); ok('crisis: not the out-of-scope line', !/outside what I can help/.test(r.body), r.body); }
{ const r = C.offlineReply('chest pain while walking in dubai heat', adult); ok('red flag with a place: still the red-flag route', r.forQK === 'Red flag' || /998|1122|emergency|doctor/i.test(r.body), r); }
// 6. No stored answer gives a minor an amount, whichever rule chose it.
for (const q of ['vitamin d in dubai', 'creatine kitna lun', 'magnesium for sleep', 'iron tablets', 'omega 3 dose'])
  { const r = C.offlineReply(q, teen); ok(`16-year-old "${q}": no amount`, !DOSE.test(r.body), r.body); }

console.log(fails ? `\n${fails} FAILED` : 'brief01-weather-intent: all pass');
process.exit(fails ? 1 : 0);
