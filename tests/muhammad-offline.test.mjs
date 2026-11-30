// Muhammad answers warmly on the phone (no "once your coach is connected"); medical goes to QK; Hindi letters from the
// iPhone's recogniser come back as Roman Urdu. Found on QK's phone, 2026-11-30. Run: node tests/muhammad-offline.test.mjs
import { offlineReply } from '../js/chatbot.js';
import { hindiToRoman } from '../js/translit.js';
import { parseMeal } from '../js/foodtext.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const r = q => offlineReply(q, { name: 'Qaiser' }).body;
check('"what can I do with the app" gets a real answer', /Food page/.test(r('what can I do with this app?')) && !/once your coach|connected/i.test(r('what can I do with this app?')));
check('…in Roman Urdu when asked in Roman Urdu', /^Zaroor Qaiser/.test(r('Muhammad mujhe batao app mein kya kya kar sakta hoon')));
check('a greeting is answered warmly', /Wa alaikum salam Qaiser/.test(r('Assalam o alaikum')));
check('medical → QK replies himself', /QK will reply to you himself/.test(r('I have diabetes, can I fast?')));
check('pain → QK, and don\'t train through it', /QK aap ko khud reply/.test(r('kal se kamar dard hai')) && /dard ke saath training na/.test(r('kal se kamar dard hai')));
check('anything else: warm, offers help, never "preview" or "connected"', ['I love it', 'kuch nahi', 'ok'].every(q => !/preview|connected/i.test(r(q)) && /help|madad/i.test(r(q))));
const said = hindiToRoman('2 kebab खाए हैं, 1 roti खाई है, 1 teaspoon घी के साथ और chai');
check('Hindi letters → Roman Urdu', said === '2 kebab khae hain, 1 roti khai hai, 1 teaspoon ghee ke sath aur chai', said);
check('English text is left alone', hindiToRoman('two roti and daal') === 'two roti and daal');
const meal = parseMeal(said);
check('QK\'s spoken meal is read: 2 kebab, 1 roti, 1 tsp ghee, chai', meal.items.map(i => `${i.opts.servings}×${i.ref.id}`).join(' ') === '2×seekh_kebab 1×roti 1×ghee_tsp 1×chai' && !meal.unknown.length, JSON.stringify(meal.items.map(i => i.ref.id)) + JSON.stringify(meal.unknown));
check('common words come out the Roman Urdu way', hindiToRoman('मुझे ऐप के बारे में बताओ') === 'mujhe app ke bare mein batao' && hindiToRoman('करना') === 'karna', hindiToRoman('मुझे ऐप के बारे में बताओ'));
console.log(fails ? `${fails} FAILED` : 'muhammad-offline: all pass'); if (fails) process.exit(1);
