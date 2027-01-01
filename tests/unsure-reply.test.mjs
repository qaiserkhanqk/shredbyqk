// 1 Jan 2027, seen on screen: a message Muhammad did not understand was answered with whatever page shared a word with it
// ("the baby is floppy and hot" got the menopause page). On our 560 exam questions a loose page match (score under 8) was
// right 21 times and wrong 26. Rule: a loose match may answer a question, never a statement. A statement he does not
// understand gets the honest reply, and the ambulance line. This is not a way of recognising emergencies.
import { offlineReply } from '../js/chatbot.js';
let n = 0, fail = 0; const ok = (t, c, got = '') => { n++; if (!c) { fail++; console.log('FAIL', t, got); } };
const say = (q, o = {}) => offlineReply(q, { age: 30, ...o });
for (const q of ['the baby is floppy and hot', 'she is pale, sweaty and cannot stay awake', 'my dad just slumped over at dinner', 'there is a tight band round my chest going down my arm',
  'my husband is on the floor and making a gurgling sound', 'his lips look a strange colour and he is hard to rouse', 'meri beti neeli par rahi hai']) {
  const r = say(q, { country: 'AE' }); ok(`no page for a statement: "${q}"`, r.topic !== 'app', `${r.entry} ${r.body.slice(0, 80)}`); ok(`ambulance line: "${q}"`, /998/.test(r.body), r.body.slice(0, 200));
}
ok('Pakistan number', /1122/.test(say('the baby is floppy and hot', { country: 'PK' }).body) && !/998/.test(say('the baby is floppy and hot', { country: 'PK' }).body));
ok('a country with no number on file gets no made-up number', !/998|1122/.test(say('the baby is floppy and hot', { country: 'FR' }).body) && /ambulance|emergency/i.test(say('the baby is floppy and hot', { country: 'FR' }).body));
// Questions, and clear matches, are answered as before.
for (const [q, id] of [['how do I log a day tag?', null], ['where do I see my blood results?', null]]) { const r = say(q); ok(`still answered: "${q}"`, ['app', 'why'].includes(r.topic), r.body.slice(0, 100)); }
ok('an ordinary hello is not met with an ambulance', !/998|1122|ambulance/.test(say('hello').body) && !/998|1122|ambulance/.test(say('thanks').body));
for (const q of ['I had a lovely day', 'I love this app', 'we won the match']) ok(`no ambulance line: "${q}"`, !/998|1122/.test(say(q).body), say(q).body.slice(0, 160));
ok('heavy periods keep their own page', say('my periods are really heavy').entry === 'cyc.heavy');
console.log(fail ? `unsure-reply: ${fail} of ${n} FAIL` : `unsure-reply: all ${n} pass`); process.exit(fail ? 1 : 0);
