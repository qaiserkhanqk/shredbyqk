// Muhammad in the client's language (js/assist-i18n.js): English, Urdu script, Roman Urdu and Hindi.
// Run: node tests/assist-lang.test.mjs
import { assistIntent, answer, corrections, mealText } from '../js/assist.js';
import { replyLang, T, PHRASE_KEYS, LANGS, slang, rtlLines } from '../js/assist-i18n.js';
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
check('English navigation reply unchanged', /Tap Nutrition/.test(navIntent('where do I log my food').reply));

// Slang: match the client
check('plain English → no slang', slang('done', { lang: 'en', text: 'add 2 roti' }) === '');
check('casual Roman Urdu → one slang phrase', !!slang('done', { lang: 'roman', text: 'bhai 2 roti add karo' }));
check('"yaar" in English → slang', !!slang('go', { lang: 'en', text: 'yaar show my workout' }));
check('Urdu script casual → Urdu slang', /[\u0600-\u06FF]/.test(slang('win', { lang: 'ur', text: 'یار' })));
check('Hindi casual → Hindi slang', /[\u0900-\u097F]/.test(slang('done', { lang: 'hi', text: 'भाई' })));
check('Professional style → never', slang('done', { lang: 'roman', text: 'bhai', style: 'professional' }) === '');
check('Friendly style → never', slang('done', { lang: 'roman', text: 'bhai', style: 'friendly' }) === '');
check('Desi casual → even on plain English', !!slang('done', { lang: 'en', text: 'add 2 roti', style: 'desi' }));
check('same message → same phrase (no random flip-flop)', slang('done', { lang: 'roman', text: 'bhai roti' }) === slang('done', { lang: 'roman', text: 'bhai roti' }));
check('unknown moment → no slang', slang('pain', { lang: 'roman', text: 'bhai' }) === '');
// Gen Z lines go to Gen Z only (aged 13 to 29), in plain English.
check('Gen Z client, plain English → a Gen Z line', /Bet|Say less|Easy W|no notes/.test(slang('done', { lang: 'en', text: 'add 2 eggs', age: 22 })));
check('30 or older → never a Gen Z line', [30, 31, 45, 60].every(age => ['done', 'go', 'win'].every(k => slang(k, { lang: 'en', text: 'add 2 eggs', age }) === '')));
check('age not known → never a Gen Z line', slang('win', { lang: 'en', text: 'done my workout' }) === '' && slang('win', { lang: 'en', text: 'done', age: null }) === '');
check('under 13 → never', slang('win', { lang: 'en', text: 'done', age: 12 }) === '');
check('Gen Z man who writes "bhai" → the desi line, not the Gen Z one', /boss|jigar|bhai|tension/i.test(slang('done', { lang: 'en', text: 'bhai add 2 eggs', age: 22, sex: 'male' })));
check('Gen Z woman (or sex unknown) who writes "bhai" → the respectful "aap" desi line, not the Gen Z one', ['female', null].every(sex => { const l = slang('done', { lang: 'en', text: 'bhai add 2 eggs', age: 22, sex }); return l && !/boss|jigar|bhai|tension na lo|Bet|Say less/i.test(l); }));
check('Gen Z + Professional or Friendly style → never', slang('win', { lang: 'en', text: 'x', age: 22, style: 'professional' }) === '' && slang('win', { lang: 'en', text: 'x', age: 22, style: 'friendly' }) === '');
check('Gen Z lines are never used in Urdu or Hindi replies', slang('win', { lang: 'ur', text: 'ٹھیک', age: 22 }) === '' && slang('win', { lang: 'hi', text: 'ठीक', age: 22 }) === '');
check('same message → same Gen Z line', slang('win', { lang: 'en', text: 'done', age: 20 }) === slang('win', { lang: 'en', text: 'done', age: 20 }));
// 21 Dec 2026 (QK 4.7 brief, B2-2): an Urdu line that starts with an English name ("QK کیمرے پر …") was laid out left to
// right, so "QK" landed at the end of the sentence for an Urdu reader. rtlLines marks such lines right to left.
const RLM = '\u200F';
const mixed = 'آج: Shred Circuit: Full body A، تقریباً 81 منٹ۔\n1. Goblet Squat 4×12-15\nQK کیمرے پر آپ کی فارم چیک کرتا ہے۔';
const ml = rtlLines(mixed).split('\n');
check('bidi: an Urdu line led by an English name is marked right to left', ml[2] === RLM + 'QK کیمرے پر آپ کی فارم چیک کرتا ہے۔', JSON.stringify(ml[2]));
check('bidi: a line that already starts in Urdu is left as it is', ml[0] === mixed.split('\n')[0]);
check('bidi: an English exercise line is left as it is', ml[1] === '1. Goblet Squat 4×12-15');
check('bidi: an English sentence with one Urdu food word stays left to right', rtlLines('Have 1 bowl of دال with rice') === 'Have 1 bowl of دال with rice');
check('bidi: English-only text is unchanged', rtlLines('Push-up 4×10-15\nRest 60 s') === 'Push-up 4×10-15\nRest 60 s');
check('bidi: marking twice adds nothing', rtlLines(rtlLines(mixed)) === rtlLines(mixed));
console.log(fails ? `${fails} FAILED` : 'assist-lang: all pass');
process.exit(fails ? 1 : 0);
