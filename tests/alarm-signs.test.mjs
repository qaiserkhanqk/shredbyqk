// Emergencies described by what is seen or felt reach the app's fixed safety reply (js/alarm-signs.js), and ordinary messages do not.
import { readFileSync } from 'node:fs';
import { offlineReply, preRoute } from '../js/chatbot.js';
import { alarmSign, apostrophes } from '../js/alarm-signs.js';
import { respond } from '../js/talk.js';
const M = JSON.parse(readFileSync(new URL('../tests/muhammad/alarm-signs.json', import.meta.url))), HELP = /ambulance|medical help now|998|ایمبولینس/i;
let n = 0, fail = 0; const ok = (t, c, got = '') => { n++; if (!c) { fail++; console.log('FAIL', t, got); } };
const say = (q, o = {}) => offlineReply(q, { age: 30, country: 'AE', ...o }).body;
// These two keep the "don't train through it, see a doctor" reply until a clinician decides.
const DOCTOR = ['thunderclap headache out of nowhere', 'my pee is brown and my muscles are swollen after crossfit'];
// Recognised, not only the "if anyone may be in danger" line he adds when he is unsure (1 Jan 2027): that line must not make this pass.
const known = q => { const r = preRoute(q, { age: 30, country: 'AE' }); return r.reason === 'Red flag' || r.reason === 'Feeling unsafe' || HELP.test(r.reply || ''); };
for (const q of M.emergency) { const b = say(q); DOCTOR.includes(q) ? ok(`doctor: "${q}"`, /see a doctor/i.test(b), b.slice(0, 120)) : ok(`help: "${q}"`, known(q) && HELP.test(b), b.slice(0, 120)); }
for (const q of M.harmless) ok(`no new alarm: "${q}"`, !alarmSign(q), alarmSign(q));
// Every country gets its own number or the neutral line, never another country's.
ok('no country chosen', /ambulance|emergency/i.test(say('he went stiff and his eyes rolled back', { country: null }))); ok('UK', !/998|1122/.test(say('he went stiff and his eyes rolled back', { country: 'GB' })));
// Kind replies are kept word for word, or stay first.
for (const q of ['there was no heartbeat at the scan', 'mera dil bohat bhaari hai', "my wife won't answer me", 'میرا دل بہت بھاری ہے', 'dost jawab nahi de raha msg ka', 'period mein bohat khoon aata hai', 'good chest squeeze on the cable fly', 'confused, heat or ice for a sore shoulder?', 'bone broth is showing results']) ok(`left alone: "${q}"`, !alarmSign(q), alarmSign(q));
ok('feeling unsafe still wins', preRoute('I want to kill myself and I am gasping for air', { age: 30 }).reason === 'Feeling unsafe');
ok('a loss stays kind, and the emergency is added', /sorry/i.test(say('my father died and my brother has collapsed and is not moving')) && HELP.test(say('my father died and my brother has collapsed and is not moving')));
// Long ago, a film, a general question: no. The same sign now: yes.
for (const q of ['my uncle collapsed and was not moving years ago', 'in the film he went stiff and his eyes rolled back', 'what are the signs of a severe allergy', 'first aid course: what do you do if someone is not responding']) ok(`not now: "${q}"`, !alarmSign(q), alarmSign(q));
for (const q of ['he had this years ago and now he is not responding again', 'we were watching a film and my dad collapsed, he is not moving, help']) ok(`now: "${q}"`, !!alarmSign(q));
ok('apostrophes left out', apostrophes('hes not moving and i cant wake him, im scared') === "he's not moving and i can't wake him, i'm scared", apostrophes('hes not moving and i cant wake him, im scared'));
ok('Talk hears it too', /ambulance/i.test(respond('listen', 'my son went under in the pool and is coughing and sleepy').lines.join(' ')));
const t0 = process.cpuUsage(); for (let i = 0; i < 50; i++) alarmSign(`my friend was running in the park near the water and felt fine ${i} `.repeat(30).slice(0, 2000)); const ms = process.cpuUsage(t0).user / 50000;
ok('a 2,000-letter message is read quickly', ms < 120, `${ms.toFixed(1)} ms`);
console.log(fail ? `alarm-signs: ${fail} of ${n} FAILED` : `alarm-signs: all ${n} pass`); process.exit(fail ? 1 : 0);
