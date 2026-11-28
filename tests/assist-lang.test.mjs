// Muhammad in the client's language (js/assist-i18n.js): English, Urdu script, Roman Urdu and Hindi.
// Run: node tests/assist-lang.test.mjs
import { assistIntent, answer, corrections, mealText } from '../js/assist.js';
import { replyLang, T, PHRASE_KEYS, LANGS } from '../js/assist-i18n.js';
import { navIntent } from '../js/journey.js';

let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const URDU = /[؀-ۿ]/, DEVA = /[ऀ-ॿ]/;

// Which language to answer in
check('English → en', replyLang('show me my workout') === 'en');
check('Urdu script → ur', replyLang('آج کا ورک آؤٹ دکھاؤ') === 'ur');
check('Roman Urdu → roman', replyLang('aaj ka workout kya hai yaar') === 'roman');
check('Hindi → hi', replyLang('मेरा वर्कआउट दिखाओ') === 'hi');

// Every phrase exists in every language
const missing = PHRASE_KEYS.flatMap(k => LANGS.filter(l => { const v = T(l, k, 1, 2, 3); return !v || (v === k && k !== 'that'); }).map(l => `${k}/${l}`));
check('every phrase has all four languages', !missing.length, missing.join(', '));
check('Urdu phrases are in Urdu script', PHRASE_KEYS.filter(k => !['and'].includes(k)).every(k => URDU.test(T('ur', k, 1, 2, 3))));
check('Hindi phrases are in Devanagari', PHRASE_KEYS.filter(k => !['and'].includes(k)).every(k => DEVA.test(T('hi', k, 1, 2, 3))));

// Requests in Urdu and Hindi are understood
check('Urdu: "آج کا ورک آؤٹ دکھاؤ" → workout', assistIntent('آج کا ورک آؤٹ دکھاؤ') === 'workout');
check('Hindi: "मेरा वर्कआउट दिखाओ" → workout', assistIntent('मेरा वर्कआउट दिखाओ') === 'workout');
check('Urdu: "میں کیا کھاؤں" → food', assistIntent('میں کیا کھاؤں') === 'food');
check('Hindi: "आज क्या खाना है" → food', assistIntent('आज क्या खाना है') === 'food');
check('Urdu: "میں کیسا چل رہا ہوں" → check', assistIntent('میں کیسا چل رہا ہوں') === 'check');
check('Hindi: "मैंने 2 रोटी खाई" → log food', assistIntent('मैंने 2 रोटी खाई') === 'log-food');
check('Roman Urdu: "maine 2 roti aur daal khayi" → log, meal words only', assistIntent('maine 2 roti aur daal khayi') === 'log-food' && mealText('maine 2 roti aur daal khayi') === '2 roti aur daal', mealText('maine 2 roti aur daal khayi'));

// Replies come back in that language, with the numbers intact
const ctx = { workout: { name: 'Gains Engine: Day A', items: ['Squat 3×5'], minutes: 44, done: false, rest: false },
  food: { target: { kcal: 2000, protein: 150 }, eaten: { kcal: 1200, protein: 60, count: 3 }, meal: 'Dinner', planMeal: null },
  week: { done: 1, goal: 3 }, now: new Date(2026, 10, 27, 19), daysSinceWeighIn: 2 };
const ur = answer('food', ctx, 'ur').reply, hi = answer('food', ctx, 'hi').reply, ro = answer('food', ctx, 'roman').reply;
check('Urdu food reply in Urdu, with 800 kcal and 90 g', URDU.test(ur) && /800/.test(ur) && /90/.test(ur), ur);
check('Hindi food reply in Hindi, with 800 kcal and 90 g', DEVA.test(hi) && /800/.test(hi) && /90/.test(hi), hi);
check('Roman Urdu food reply in Roman Urdu', /baqi/.test(ro) && /800/.test(ro), ro);
check('Urdu workout reply lists the exercise and minutes', /Squat 3×5/.test(answer('workout', ctx, 'ur').reply) && /44/.test(answer('workout', ctx, 'ur').reply));
check('Hindi "how am I doing" names what to fix, in Hindi', DEVA.test(answer('check', ctx, 'hi').reply) && /1/.test(answer('check', ctx, 'hi').reply));
check('corrections in Urdu', corrections(ctx, 'ur').every(x => URDU.test(x)) && corrections(ctx, 'ur').length > 0);
check('English unchanged when no language is given', /800 kcal left today/.test(answer('food', ctx).reply));

// "Take me to…" in Urdu and Hindi
const nu = navIntent('قرآن کہاں ہے', { lang: 'ur' }), nh = navIntent('खाना कहाँ लिखूँ', { lang: 'hi' });
check('Urdu: "قرآن کہاں ہے" → Quran reader, reply in Urdu', nu?.go === 'reader' && URDU.test(nu.reply), JSON.stringify(nu));
check('Hindi: "खाना कहाँ लिखूँ" → Food, reply in Hindi', nh?.go === 'food' && DEVA.test(nh.reply), JSON.stringify(nh));
check('English navigation reply unchanged', /Tap Food/.test(navIntent('where do I log my food').reply));

console.log(fails ? `${fails} FAILED` : 'assist-lang: all pass');
process.exit(fails ? 1 : 0);
