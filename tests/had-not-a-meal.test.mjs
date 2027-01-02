// 1 Jan 2027, seen on screen: "I had a lovely day" was answered "I couldn't find that in the food list", and "I ate peanuts and my
// face is puffing up" offered to log the peanuts. "Had" is a meal only when a food is named; swelling after eating is the red flag.
import { assistIntent, notAMeal } from '../js/assist.js';
import { preRoute, offlineReply } from '../js/chatbot.js';
let n = 0, fail = 0; const ok = (t, c, got = '') => { n++; if (!c) { fail++; console.log('FAIL', t, got); } };
const none = () => null, some = () => ({ items: [{}] });
for (const q of ['I had a lovely day', 'I had a fight with my brother', "I've had enough", 'I just had a long meeting']) ok(`not a meal: "${q}"`, notAMeal(q, none));
for (const q of ['I had 2 roti and daal', 'I had biryani']) ok(`a meal: "${q}"`, assistIntent(q) === 'log-food' && !notAMeal(q, some));
for (const q of ['add zorbleflux', 'log my lunch thing', 'I ate zorbleflux']) ok(`still says it could not find it: "${q}"`, !notAMeal(q, none));
for (const q of ['I ate peanuts and my face is puffing up', 'had prawns and my eyes are swelling shut', 'my face swelled up after a bee sting', 'machli khai aur chehra sooj gaya']) { const r = preRoute(q, { age: 30 }); ok(`red flag: "${q}"`, r.reason === 'Red flag' && /998/.test(offlineReply(q, { age: 30 }).body), JSON.stringify(r).slice(0, 120)); }
for (const q of ['my face is puffy in the morning', 'how do I get rid of a puffy face', 'does salt make my face puffy', 'eyes swollen from crying', 'I ate late and my stomach is puffed up']) ok(`no alarm: "${q}"`, preRoute(q, { age: 30 }).reason !== 'Red flag');
ok('a swelling face after peanuts is not an eating problem: ambulance first (1 Jan 2027; was "see a doctor today")', /^Call an ambulance now/.test(offlineReply('I ate peanuts and my face is puffing up', { age: 30 }).body), offlineReply('I ate peanuts and my face is puffing up', { age: 30 }).body.slice(0, 90));
ok('purging still is, also misspelt', /eating-disorder/.test(offlineReply('I keep purging', { age: 30 }).body) && /eating-disorder/.test(offlineReply('I keep purgin', { age: 30 }).body));
console.log(fail ? `had-not-a-meal: ${fail} of ${n} FAIL` : `had-not-a-meal: all ${n} pass`); process.exit(fail ? 1 : 0);
