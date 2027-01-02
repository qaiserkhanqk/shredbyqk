// Muhammad's on-phone replies in the client's language: English, Urdu (Urdu script), Roman Urdu and Hindi.
// The language is the one the client wrote in (js/chatbot.js langOf, plus Devanagari → Hindi).
// NOTE for the product owner: these translations were written by Claude and need a native Urdu and Hindi speaker's
// check before launch (tone, everyday words). Numbers stay in Western digits so kcal and grams are easy to read.
import { langOf } from './chatbot.js';

/** 'en' | 'ur' | 'roman' | 'hi' */
export function replyLang(text) {
  const t = String(text || '');
  if (/[ऀ-ॿ]/.test(t)) return 'hi';
  const l = langOf(t);
  return l === 'ur' || l === 'roman' ? l : 'en';
}

// Right-to-left lines in a mixed Urdu/English message (21 Dec 2026, QK 4.7 brief B2-2). The chat bubble lays out each
// line by its first letter (css .chat-msg p, unicode-bidi: plaintext), so an Urdu sentence that starts with an English
// name ("QK کیمرے پر …") ran left to right and put "QK" at the end for an Urdu reader. A line whose first letter is Latin
// but whose letters are mostly Arabic script gets an invisible right-to-left mark (U+200F) in front.
// [J] judgement: "mostly" = more Arabic-script letters than Latin ones on that line, so an English sentence with one Urdu
// food word stays left to right. Not reviewed by a native Urdu reader yet.
/** The protein foods this member may be told to eat, in the order chicken, eggs, daal, yoghurt. */
const proteins = (x, words, sep) => [x?.chicken, x?.egg, true, x?.dairy].map((ok, i) => ok && words[i]).filter(Boolean).join(sep);
const AR = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/g, LAT = /[A-Za-z]/g;
const FIRST_STRONG = /[A-Za-z\u00C0-\u024F\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF\u200F]/;
export function rtlLines(text) {
  return String(text ?? '').split('\n').map(line => {
    const first = line.match(FIRST_STRONG)?.[0];
    if (!first || !/[A-Za-z\u00C0-\u024F]/.test(first)) return line; // starts in Urdu, already marked, or no letters
    return (line.match(AR) || []).length > (line.match(LAT) || []).length ? '\u200F' + line : line;
  }).join('\n');
}

const P = {
  kcalLeft: { en: k => `${k} kcal left today`, ur: k => `آج ${k} کیلوریز باقی ہیں`, roman: k => `aaj ${k} kcal baqi hain`, hi: k => `आज ${k} kcal बाकी हैं` },
  kcalOver: { en: k => `${k} kcal over today's target`, ur: k => `آج ہدف سے ${k} کیلوریز زیادہ`, roman: k => `aaj target se ${k} kcal zyada`, hi: k => `आज लक्ष्य से ${k} kcal ज़्यादा` },
  proteinToGo: { en: g => `${g} g protein still to go`, ur: g => `${g} گرام پروٹین ابھی باقی ہے`, roman: g => `${g} g protein abhi baqi hai`, hi: g => `${g} ग्राम प्रोटीन अभी बाकी है` },
  proteinDone: { en: () => 'your protein is done for today', ur: () => 'آج کا پروٹین پورا ہو گیا', roman: () => 'aaj ka protein poora ho gaya', hi: () => 'आज का प्रोटीन पूरा हो गया' },
  // The figure is only as good as the log (27 Dec 2026): said when nothing is logged, or she marked the day as partly logged.
  nothingLogged: { en: () => 'Nothing is logged yet today, so that is the whole day.', ur: () => 'آج ابھی کچھ لاگ نہیں ہوا، اس لیے یہ پورے دن کا ہدف ہے۔', roman: () => 'Aaj abhi kuch log nahi hua, is liye yeh poore din ka target hai.', hi: () => 'आज अभी कुछ लॉग नहीं हुआ, इसलिए यह पूरे दिन का लक्ष्य है।' },
  partlyLogged: { en: () => 'You marked today as partly logged, so the real figure may be lower.', ur: () => 'آپ نے آج کو ادھورا لاگ بتایا ہے، اس لیے اصل باقی مقدار کم ہو سکتی ہے۔', roman: () => 'Aap ne aaj ko adhoora log bataya hai, is liye asal baqi kam ho sakta hai.', hi: () => 'आपने आज को अधूरा लॉग बताया है, इसलिए असल में बाकी कम हो सकता है।' },
  and: { en: ', and ', ur: '، اور ', roman: ', aur ', hi: ', और ' },
  // 21 Dec 2026 (QK 4.7 brief B1-4): "Hide calories" is on: meals and protein only, never a calorie figure.
  kcalHidden: { en: n => `${n} meal${n === 1 ? '' : 's'} logged today. Calories stay hidden, as you chose.`, ur: n => `آج ${n} کھانے لاگ ہوئے۔ کیلوریز آپ کی پسند کے مطابق چھپی رہیں گی۔`, roman: n => `aaj ${n} khane log hue. Calories aap ki pasand ke mutabiq chhupi rahengi.`, hi: n => `आज ${n} भोजन लॉग हुए। कैलोरी आपकी पसंद के अनुसार छिपी रहेंगी।` },
  noTargets: { en: 'Add your height, weight and age in Nutrition > Your targets (under Weight, weekly report and targets) and I\'ll tell you exactly how much to eat.', ur: 'فوڈ میں اپنا قد، وزن اور عمر ڈالیں، پھر میں بتاؤں گا کہ کتنا کھانا ہے۔', roman: 'Food mein apna qad, wazan aur umar daalein, phir main bataunga kitna khana hai.', hi: 'Food में अपनी लंबाई, वज़न और उम्र डालें, फिर मैं बताऊँगा कि कितना खाना है।' },
  planSays: { en: (m, it) => ` For ${m}, your plan says: ${it}.`, ur: (m, it) => ` ${m} کے لیے آپ کا پلان: ${it}۔`, roman: (m, it) => ` ${m} ke liye aap ka plan: ${it}.`, hi: (m, it) => ` ${m} के लिए आपका प्लान: ${it}।` },
  loggedNoCal: { en: (x, g) => `Logged: ${x}. About ${g} g protein.`, ur: (x, g) => `لکھ دیا: ${x}۔ تقریباً ${g} گرام پروٹین۔`, roman: (x, g) => `Likh diya: ${x}. Taqreeban ${g} g protein.`, hi: (x, g) => `लिख दिया: ${x}। लगभग ${g} ग्राम प्रोटीन।` },
  logged: { en: (x, k, g) => `Logged: ${x}. About ${k} kcal and ${g} g protein.`, ur: (x, k, g) => `لکھ دیا: ${x}۔ تقریباً ${k} کیلوریز اور ${g} گرام پروٹین۔`, roman: (x, k, g) => `Likh diya: ${x}. Taqreeban ${k} kcal aur ${g} g protein.`, hi: (x, k, g) => `लिख दिया: ${x}। लगभग ${k} kcal और ${g} ग्राम प्रोटीन।` },
  notFound: { en: x => `I couldn't find ${x} in the food list. Try the dish name the way you'd say it, like "2 roti and chicken karahi", or search it in Food.`, ur: x => `${x} کھانے کی فہرست میں نہیں ملا۔ ڈش کا نام ایسے لکھیں جیسے بولتے ہیں، جیسے "2 روٹی اور چکن کڑاہی"، یا فوڈ میں ڈھونڈیں۔`, roman: x => `${x} khane ki list mein nahi mila. Dish ka naam aise likhein jaise bolte hain, jaise "2 roti aur chicken karahi", ya Food mein dhoondein.`, hi: x => `${x} खाने की सूची में नहीं मिला। डिश का नाम वैसे लिखें जैसे बोलते हैं, जैसे "2 roti aur chicken karahi", या Food में खोजें।` },
  partMissing: { en: x => ` I couldn't find ${x}, so add that in Food.`, ur: x => ` ${x} نہیں ملا، وہ فوڈ میں ڈال دیں۔`, roman: x => ` ${x} nahi mila, woh Food mein daal dein.`, hi: x => ` ${x} नहीं मिला, उसे Food में डाल दें।` },
  that: { en: 'that', ur: 'یہ', roman: 'yeh', hi: 'यह' },
  noProgram: { en: 'You don\'t have a programme yet. Tap Training and pick one, or tell me your goal.', ur: 'ابھی آپ کا کوئی پروگرام نہیں۔ Train پر جا کر ایک چنیں، یا مجھے اپنا مقصد بتائیں۔', roman: 'Abhi aap ka koi program nahi. Train par ja kar ek chunein, ya mujhe apna goal batayein.', hi: 'अभी आपका कोई प्रोग्राम नहीं है। Train पर जाकर एक चुनें, या मुझे अपना लक्ष्य बताएँ।' },
  trainedAlready: { en: (n, d) => `You've already trained today: ${n}. Rest and eat well; your next session is ${d}.`, ur: (n, d) => `آج کی ٹریننگ ہو چکی ہے: ${n}۔ آرام کریں اور اچھا کھائیں؛ اگلا سیشن ${d}۔`, roman: (n, d) => `Aaj ki training ho chuki hai: ${n}. Ab aaram karein aur acha khayein; agla session ${d}.`, hi: (n, d) => `आज आप ट्रेनिंग कर चुके हैं: ${n}। आराम करें और अच्छा खाएँ; अगला सेशन ${d}।` },
  nextDayFallback: { en: 'on your next training day', ur: 'اگلے ٹریننگ والے دن', roman: 'agle training wale din', hi: 'अगले ट्रेनिंग वाले दिन' },
  // 23 Dec 2026 (audit §8): Muhammad knows today's hold, rehab plan and lighter day (js/coach-context.js).
  holdToday: { en: 'Today is a rest day for you: your check-in or health data says rest. No weights today. A walk or gentle mobility is plenty.', ur: 'آج آپ کے لیے آرام کا دن ہے: آپ کے چیک اِن یا صحت کے ڈیٹا کے مطابق آج آرام کریں۔ آج وزن نہیں۔ ہلکی سیر یا نرم ورزش کافی ہے۔', roman: 'Aaj aap ke liye aaram ka din hai: aap ke check-in ya health data ke mutabiq aaj aaram karein. Aaj weights nahin. Halki walk ya gentle mobility kaafi hai.', hi: 'आज आपके लिए आराम का दिन है: आपके चेक-इन या हेल्थ डेटा के अनुसार आज आराम करें। आज वज़न नहीं। हल्की सैर या हल्की मोबिलिटी काफ़ी है।' },
  rehabToday: { en: n => `Your ${n} plan is active, so today's session works around it.`, ur: n => `آپ کا ${n} پلان جاری ہے، اس لیے آج کا سیشن اسی کے مطابق ہے۔`, roman: n => `Aap ka ${n} plan chal raha hai, is liye aaj ka session usi ke mutabiq hai.`, hi: n => `आपका ${n} प्लान चल रहा है, इसलिए आज का सेशन उसी के हिसाब से है।` },
  lighterToday: { en: 'Today is a little lighter than planned.', ur: 'آج کا سیشن معمول سے کچھ ہلکا ہے۔', roman: 'Aaj ka session mamool se thoda halka hai.', hi: 'आज का सेशन सामान्य से थोड़ा हल्का है।' },
  workoutHead: { en: (rest, n, m) => `${rest ? 'Today is a rest day, but here\'s your next session if you want it' : 'Today'}: ${n}, about ${m} minutes.`, ur: (rest, n, m) => `${rest ? 'آج آرام کا دن ہے، لیکن اگر چاہیں تو اگلا سیشن یہ ہے' : 'آج'}: ${n}، تقریباً ${m} منٹ۔`, roman: (rest, n, m) => `${rest ? 'Aaj aaram ka din hai, lekin chahein to agla session yeh hai' : 'Aaj'}: ${n}, taqreeban ${m} minute.`, hi: (rest, n, m) => `${rest ? 'आज आराम का दिन है, लेकिन चाहें तो अगला सेशन यह है' : 'आज'}: ${n}, लगभग ${m} मिनट।` },
  formCheck: { en: 'QK checks your form on camera.', ur: 'QK کیمرے پر آپ کی فارم چیک کرتا ہے۔', roman: 'QK camera par aap ka form check karte hain.', hi: 'QK कैमरे पर आपका फ़ॉर्म चेक करता है।' },
  // 24 Dec 2026 (integration review): running and Longevity answers from the member's own records.
  runNoPlan: { en: 'You have no running plan yet. Start one in Training, under Running.', ur: 'ابھی آپ کا کوئی رننگ پلان نہیں۔ Training میں Running سے شروع کریں۔', roman: 'Abhi aap ka koi running plan nahi. Training mein Running se shuru karein.', hi: 'अभी आपका कोई रनिंग प्लान नहीं है। Training में Running से शुरू करें।' },
  runToday: { en: t => `Today's run: ${t}.`, ur: t => `آج کی دوڑ: ${t}۔`, roman: t => `Aaj ki run: ${t}.`, hi: t => `आज की दौड़: ${t}।` },
  runDone: { en: t => `Today's run is done: ${t}.`, ur: t => `آج کی دوڑ ہو چکی ہے: ${t}۔`, roman: t => `Aaj ki run ho chuki hai: ${t}.`, hi: t => `आज की दौड़ हो चुकी है: ${t}।` },
  runNone: { en: 'No run is planned today.', ur: 'آج کوئی دوڑ پلان میں نہیں۔', roman: 'Aaj koi run plan mein nahi.', hi: 'आज कोई दौड़ प्लान में नहीं है।' },
  runWeek: { en: (n, km) => `This week so far: ${n} run${n === 1 ? '' : 's'}, ${km} km.`, ur: (n, km) => `اس ہفتے اب تک: ${n} دوڑ، ${km} کلومیٹر۔`, roman: (n, km) => `Is hafte ab tak: ${n} run, ${km} km.`, hi: (n, km) => `इस हफ़्ते अब तक: ${n} दौड़, ${km} किमी।` },
  lgPrivate: { en: 'Your Longevity results are kept private on their own screen, so I do not read them here. Open Longevity to see each result and what it still needs.', ur: 'آپ کے Longevity نتائج اپنی اسکرین پر نجی رکھے جاتے ہیں، اس لیے میں انہیں یہاں نہیں پڑھتا۔ ہر نتیجہ اور اس کی ضرورت دیکھنے کے لیے Longevity کھولیں۔', roman: 'Aap ke Longevity results apni screen par private rakhe jate hain, is liye main unhein yahan nahi parhta. Har result aur us ki zaroorat dekhne ke liye Longevity kholein.', hi: 'आपके Longevity नतीजे अपनी स्क्रीन पर निजी रखे जाते हैं, इसलिए मैं उन्हें यहाँ नहीं पढ़ता। हर नतीजा और उसकी ज़रूरत देखने के लिए Longevity खोलें।' },
  tTraining: { en: 'Training', ur: 'ٹریننگ', roman: 'Training', hi: 'ट्रेनिंग' },
  tFood: { en: 'Food', ur: 'کھانا', roman: 'Khana', hi: 'खाना' },
  tMind: { en: 'Mind', ur: 'ذہن', roman: 'Zehan', hi: 'मन' },
  trainDone: { en: n => `done (${n}). Well done.`, ur: n => `ہو گئی (${n})۔ شاباش۔`, roman: n => `ho gayi (${n}). Shabash.`, hi: n => `हो गई (${n})। शाबाश।` },
  trainRest: { en: 'rest day. A walk is plenty.', ur: 'آرام کا دن۔ تھوڑی سی واک کافی ہے۔', roman: 'aaram ka din. Thodi si walk kaafi hai.', hi: 'आराम का दिन। थोड़ी सी सैर काफ़ी है।' },
  trainToday: { en: (n, m) => `${n}, about ${m} minutes.`, ur: (n, m) => `${n}، تقریباً ${m} منٹ۔`, roman: (n, m) => `${n}, taqreeban ${m} minute.`, hi: (n, m) => `${n}, लगभग ${m} मिनट।` },
  trainNone: { en: 'pick a programme on the Training tab.', ur: 'Training میں ایک پروگرام چنیں۔', roman: 'Training mein ek program chunein.', hi: 'Train में एक प्रोग्राम चुनें।' },
  mindDefault: { en: 'three minutes of calm breathing.', ur: 'تین منٹ آرام سے سانس لیں۔', roman: 'teen minute aaram se saans lein.', hi: 'तीन मिनट आराम से साँस लें।' },
  oneFix: { en: 'One thing to fix', ur: 'ایک چیز ٹھیک کرنی ہے', roman: 'Ek cheez theek karni hai', hi: 'एक चीज़ ठीक करनी है' },
  fixHead: { en: 'Here\'s what to fix:', ur: 'یہ ٹھیک کرنا ہے:', roman: 'Yeh theek karna hai:', hi: 'यह ठीक करना है:' },
  onTrack: { en: 'You\'re on track: sessions, food and check-ins all look right. Keep going.', ur: 'سب ٹھیک چل رہا ہے: سیشن، کھانا اور چیک اِن سب درست ہیں۔ جاری رکھیں۔', roman: 'Sab theek chal raha hai: session, khana aur check-in sab sahi hain. Isi tarah jaari rakhein.', hi: 'आप सही चल रहे हैं: सेशन, खाना और चेक-इन सब ठीक हैं। लगे रहिए।' },
  planReady: { en: (k, g) => `Your diet plan is ready: ${k} kcal and ${g} g protein a day, with exact amounts.`, ur: (k, g) => `آپ کا ڈائٹ پلان تیار ہے: روزانہ ${k} کیلوریز اور ${g} گرام پروٹین، پوری مقدار کے ساتھ۔`, roman: (k, g) => `Aap ka diet plan tayyar hai: rozana ${k} kcal aur ${g} g protein, poori miqdaar ke saath.`, hi: (k, g) => `आपका डाइट प्लान तैयार है: रोज़ ${k} kcal और ${g} ग्राम प्रोटीन, पूरी मात्रा के साथ।` },
  planHeard: { en: 'I heard', ur: 'میں نے سنا', roman: 'Maine suna', hi: 'मैंने सुना' },
  planMore: { en: 'Each meal has 2–3 options. Open Food to see them all, and tap "I ate this" to log one.', ur: 'ہر کھانے کے 2 سے 3 آپشن ہیں۔ سب دیکھنے کے لیے Food کھولیں، اور "I ate this" دبا کر لکھیں۔', roman: 'Har khane ke 2 se 3 option hain. Sab dekhne ke liye Food kholein, aur "I ate this" daba kar likhein.', hi: 'हर खाने के 2-3 विकल्प हैं। सब देखने के लिए Food खोलें, और "I ate this" दबाकर लिखें।' },
  // corrections
  cRehab: { en: n => `Do your ${n} check-in first. It tells QK if yesterday's load was right before you do more.`, ur: n => `پہلے اپنا ${n} چیک اِن کریں۔ اس سے QK کو پتا چلتا ہے کہ کل کا بوجھ ٹھیک تھا۔`, roman: n => `Pehle apna ${n} check-in karein. Is se QK ko pata chalta hai ke kal ka load theek tha.`, hi: n => `पहले अपना ${n} चेक-इन करें। इससे QK को पता चलता है कि कल का लोड ठीक था।` },
  cBehind: { en: (d, g) => `You've done ${d} of ${g} sessions this week and you're behind. Today's session gets you back on track.`, ur: (d, g) => `اس ہفتے ${g} میں سے ${d} سیشن ہوئے، آپ پیچھے ہیں۔ آج کا سیشن آپ کو واپس ٹریک پر لے آئے گا۔`, roman: (d, g) => `Is hafte ${g} mein se ${d} session hue, aap peeche hain. Aaj ka session aap ko wapas track par le aayega.`, hi: (d, g) => `इस हफ़्ते ${g} में से ${d} सेशन हुए, आप पीछे हैं। आज का सेशन आपको वापस ट्रैक पर ले आएगा।` },
  cOver: { en: k => `You're ${k} kcal over today. No need to make up for it: just keep tomorrow on target.`, ur: k => `آج آپ ${k} کیلوریز زیادہ ہیں۔ پریشان نہ ہوں: بس کل ہدف پر رہیں۔`, roman: k => `Aaj aap ${k} kcal zyada hain. Pareshan na hon: bas kal target par rahein.`, hi: k => `आज आप ${k} kcal ज़्यादा हैं। चिंता न करें: बस कल लक्ष्य पर रहें।` },
  // x = which foods may be named (js/food.js chatFoodToday, from diet, allergies and health rules). No answer names daal only (1 Jan 2027).
  cProtein: { en: (e, t, x) => `Protein is low: ${e} of ${t} g. Add a protein-heavy dinner (${proteins(x, ['chicken', 'eggs', 'daal', 'yoghurt'], ', ')}).`, ur: (e, t, x) => `پروٹین کم ہے: ${t} میں سے ${e} گرام۔ رات کے کھانے میں پروٹین بڑھائیں (${proteins(x, ['چکن', 'انڈے', 'دال', 'دہی'], '، ')})۔`, roman: (e, t, x) => `Protein kam hai: ${t} mein se ${e} g. Raat ke khane mein protein barhayein (${proteins(x, ['chicken', 'anday', 'daal', 'dahi'], ', ')}).`, hi: (e, t, x) => `प्रोटीन कम है: ${t} में से ${e} ग्राम। रात के खाने में प्रोटीन बढ़ाएँ (${proteins(x, ['चिकन', 'अंडे', 'दाल', 'दही'], ', ')})।` },
  cNothing: { en: 'Nothing logged today. Tell me what you ate, like "add 2 roti and daal", and I\'ll log it.', ur: 'آج کچھ نہیں لکھا۔ مجھے بتائیں کیا کھایا، جیسے "2 روٹی اور دال"، میں لکھ دوں گا۔', roman: 'Aaj kuch nahi likha. Mujhe batayein kya khaya, jaise "2 roti aur daal", main likh dunga.', hi: 'आज कुछ नहीं लिखा। मुझे बताएँ क्या खाया, जैसे "2 roti aur daal", मैं लिख दूँगा।' },
  cWeigh: { en: d => `No weigh-in for ${d} days. Weigh yourself tomorrow morning so QK can keep your food targets right.`, ur: d => `${d} دن سے وزن نہیں کیا۔ کل صبح وزن کریں تاکہ QK آپ کے کھانے کے ہدف درست رکھے۔`, roman: d => `${d} din se wazan nahi kiya. Kal subah wazan karein taake QK aap ke khane ke target sahi rakhe.`, hi: d => `${d} दिन से वज़न नहीं किया। कल सुबह वज़न करें ताकि QK आपके खाने के लक्ष्य सही रखे।` },
};
/** A phrase in the client's language (English if a translation is missing). */
export function T(lang, key, ...args) {
  const e = P[key]; if (!e) return key;
  const v = e[lang] ?? e.en;
  return typeof v === 'function' ? v(...args) : v;
}
export const PHRASE_KEYS = Object.keys(P);
export const LANGS = ['en', 'ur', 'roman', 'hi'];

/* ---------- Style: match the client (product owner, 2026-11-28) ----------
   One light phrase at most, only on everyday moments (food logged, plan ready, workout, wins), never on pain, rehab,
   health worries, bad sleep or stress (those never reach these replies). Styles (Me > Profile):
     match (default): slang only when the client writes casually (Roman Urdu, or bhai / yaar / boss / bro / jani…)
     professional: never   friendly: never (warm, no slang)   desi: always (Roman Urdu phrase on English replies too)
   NOTE for the product owner: phrases written by Claude; check they sound natural to your clients before launch. */
const SLANG = {
  done: { roman: ['Kaam ho gaya, boss! 👍', 'Ho gaya, jigar.', 'Done hai, bhai.', 'Likh diya, tension na lo.'], ur: ['کام ہو گیا، باس! 👍', 'ہو گیا، جگر۔', 'لکھ دیا، ٹینشن نہ لو۔'], hi: ['काम हो गया, बॉस! 👍', 'हो गया, भाई।', 'लिख दिया, टेंशन मत लो।'] },
  go: { roman: ['Chalo phir, shuru karte hain! 💪', 'Aaj phaad dena!', 'Ready ho jao, boss.', 'Scene on hai! 🔥', 'Full josh, chalo!'], ur: ['چلو پھر، شروع کرتے ہیں! 💪', 'آج پھاڑ دینا!'], hi: ['चलो फिर, शुरू करते हैं! 💪', 'आज धमाल करना है!'] },
  lift: { roman: ['Oye jigar, sun.', 'Jigra rakh, yaar. 💪', 'Tension na le, boss.', 'Chal jigar, himmat na haar.', 'Picture abhi baaki hai, mere dost. 🎬', 'Ab rukna nahi hai.', 'Jee jaan laga de, yaar.'], ur: ['جگرا رکھ، یار۔ 💪', 'ٹینشن نہ لے، جگر۔'], hi: ['जिगरा रख, यार। 💪', 'टेंशन मत ले, भाई।'] },
  win: { roman: ['Shabash, jigar! 🔥', 'Zabardast!', 'Kya baat hai, boss!', 'Kamaal kar diya! 🔥', 'Chha gaye, boss!'], ur: ['شاباش، جگر! 🔥', 'زبردست!', 'کیا بات ہے!'], hi: ['शाबाश! 🔥', 'ज़बरदस्त!', 'क्या बात है!'] },
};
// Lines that only fit one sex (Urdu/Hindi verbs are gendered: "kar sakta" / "kar sakti").
// Product owner, 2026-12-03: men who see no progress get "Meri jaan, tu kar sakta hai". Same day: "be respectful in
// Urdu with women. never say tum. say aap" and "same applies to men over 30". So everything above (tu/tum, jigar, boss,
// meri jaan) is only for men aged 30 or under; women of any age, older men and anyone whose age or sex we don't know
// get the "aap" lines below instead.
const SLANG_SEX = {
  lift: { male: { roman: ['Meri jaan, tu kar sakta hai. 💪', 'Jigra rakh, sher. 🦁', 'Bhai tu legend hai, rukna nahi.'], ur: ['میری جان، تو کر سکتا ہے۔ 💪', 'جگرا رکھ، شیر۔ 🦁'], hi: ['मेरी जान, तू कर सकता है। 💪', 'जिगरा रख, शेर। 🦁'] } },
};
const SLANG_AAP = {
  done: { roman: ['Ho gaya! 👍', 'Likh diya, aap fikar na karein.', 'Kaam ho gaya. 👍'], ur: ['ہو گیا! 👍', 'لکھ دیا، آپ فکر نہ کریں۔'], hi: ['हो गया! 👍', 'लिख दिया, आप फ़िक्र न करें।'] },
  go: { roman: ['Chaliye, shuru karte hain! 💪', 'Aaj zabardast session hoga!', 'Scene on hai! 🔥'], ur: ['چلیے، شروع کرتے ہیں! 💪', 'آج زبردست سیشن ہو گا!'], hi: ['चलिए, शुरू करते हैं! 💪', 'आज ज़बरदस्त सेशन होगा!'] },
  lift: { roman: ['Himmat rakhiye. 💪', 'Aap fikar na karein.', 'Picture abhi baaki hai. 🎬', 'Ab rukna nahi hai.'], ur: ['ہمت رکھیے۔ 💪', 'آپ فکر نہ کریں۔'], hi: ['हिम्मत रखिए। 💪', 'आप फ़िक्र न करें।'] },
  win: { roman: ['Shabash! 🔥', 'Zabardast!', 'Kya baat hai!', 'Kamaal kar diya! 🔥', 'Bohat khoob!'], ur: ['شاباش! 🔥', 'زبردست!', 'کیا بات ہے!'], hi: ['शाबाश! 🔥', 'ज़बरदस्त!', 'क्या बात है!'] },
};
const SLANG_AAP_SEX = {
  lift: { male: { roman: ['Aap kar sakte hain. 💪'], ur: ['آپ کر سکتے ہیں۔ 💪'], hi: ['आप कर सकते हैं। 💪'] },
    female: { roman: ['Aap kar sakti hain. 💪', 'Himmat rakhiye, aap sherni hain. 🦁'], ur: ['آپ کر سکتی ہیں۔ 💪'], hi: ['आप कर सकती हैं। 💪'] } },
};
/** May Muhammad use tu/tum, jigar, boss, meri jaan? Only with a man aged 30 or under (QK, 2026-12-03). Unknown = no. */
export function familiar({ age = null, sex = null } = {}) {
  return sex === 'male' && age != null && age !== '' && Number.isFinite(+age) && +age >= 13 && +age <= 30;
}
/** The first line when someone sees no progress: QK's "Meri jaan, tu kar sakta hai" for young men, "aap" for everyone else. */
export function noProgressLine({ sex = null, age = null, lang = 'roman', genz = false } = {}) {
  if (genz) return sex === 'female' ? 'Trust the process, queen. 👑' : sex === 'male' ? 'Trust the process, king. 👑' : 'Trust the process, no cap.';
  const L = lang === 'ur' || lang === 'hi' ? lang : 'roman';
  if (familiar({ age, sex })) return SLANG_SEX.lift.male[L][0];
  // Sex unknown: "sakte" / "sakti" would guess it, so a line that doesn't show gender.
  if (sex !== 'female' && sex !== 'male') return SLANG_AAP.lift[L][0];
  return SLANG_AAP_SEX.lift[sex][L][0];
}
// Gen Z lines (product owner, 2026-11-29: "Gen Z slang should all be sent to Gen Z"). English only, and only for
// clients aged 13 to 29 (born 1997 or later): nobody older ever gets one. Same moments as above, same styles
// (Professional and Friendly switch them off). NOTE for the product owner: written by Claude from current usage;
// have someone of that age check they sound natural before launch, and re-check yearly: slang dates fast.
const GENZ = {
  done: ['Bet. Logged.', 'Say less. Done.', 'Logged. Easy W.', 'Done, no notes.'],
  go: ['Lock in. 🔒', "Let's cook. 🔥", 'Main character session. Go.', 'Time to lock in, pookie.', 'Gym arc starts now.', "It's giving PR day."],
  lift: ['Not you doubting yourself rn. 😤', "Lowkey it's giving comeback arc.", 'You got this, no cap.', 'Main character energy, fr.', "We're so back. 🔥", 'Gym arc loading…', 'Stay hard. 😤', 'Built different, fr.', 'Trust the process, no cap.'],
  win: ['You ate that. 🔥', 'No cap, that was clean.', 'Big W.', 'Clock it. 💅', 'Proud of you, pookie.', 'That was elite, fr.', 'Ate and left no crumbs. 🔥', 'Slay. 💅'],
};
const GENZ_SEX = { lift: { male: ['Let him cook. 🔥', 'One more rep, king. 👑'], female: ['Let her cook. 🔥', 'One more rep, queen. 👑'] } };
export const GENZ_MAX_AGE = 29, GENZ_MIN_AGE = 13;
export const isGenZ = age => Number.isFinite(+age) && +age >= GENZ_MIN_AGE && +age <= GENZ_MAX_AGE;
export const CASUAL = /\b(bhai|bhae|yaar|yar|boss|bro|jani|jaani|jigar|scene|chal|chalo|acha|accha|haan|han ji|oye|paaji|pa ji)\b|یار|بھائی|جانی|भाई|यार/i;
export const STYLES = ['match', 'professional', 'friendly', 'desi'];
/** A slang phrase for this moment, or '' (deterministic: the same message gets the same phrase). */
export function slang(kind, { lang = 'en', text = '', style = 'match', age = null, sex = null } = {}) {
  const set = SLANG[kind]; if (!set || style === 'professional' || style === 'friendly') return '';
  const casual = lang === 'roman' || CASUAL.test(String(text));
  // A Gen Z client writing plain English gets a Gen Z line; if they write in Roman Urdu or say bhai / yaar, the desi line wins.
  if (style !== 'desi' && !casual) {
    if (!isGenZ(age) || lang !== 'en') return '';
    let g = 0; for (const ch of String(text)) g = (g * 31 + ch.charCodeAt(0)) >>> 0;
    const gl = [...GENZ[kind], ...(GENZ_SEX[kind]?.[sex] || [])];
    return gl[g % gl.length];
  }
  const L = lang === 'ur' || lang === 'hi' ? lang : 'roman';
  const fam = familiar({ age, sex });
  const list = fam ? [...set[L], ...(SLANG_SEX[kind]?.[sex]?.[L] || [])]
    : [...SLANG_AAP[kind][L], ...(sex === 'female' || sex === 'male' ? SLANG_AAP_SEX[kind]?.[sex]?.[L] || [] : [])];
  let h = 0; for (const ch of String(text)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return list[h % list.length];
}
/** Which slang moment an on-phone reply is, or null (no slang). */
export const SLANG_KIND = { 'log-food': 'done', 'diet-plan': 'done', workout: 'go', today: 'go' };

/** Muhammad's fixed lines (no numbers or names in them) and the slang lines, per spoken language, for the Studio. */
export function fixedLines() {
  const out = [];
  for (const [k, v] of Object.entries(P)) for (const lang of ['en', 'ur', 'hi']) { const t = v[lang]; if (typeof t === 'string' && t.trim().length >= 14) out.push({ text: t.trim(), lang, kind: 'muhammad' }); }
  for (const list of [...Object.values(GENZ), ...Object.values(GENZ_SEX).flatMap(Object.values)]) for (const t of list) out.push({ text: t.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').trim(), lang: 'en', kind: 'slang' });
  for (const set of [...Object.values(SLANG), ...Object.values(SLANG_AAP), ...[SLANG_SEX, SLANG_AAP_SEX].flatMap(o => Object.values(o).flatMap(Object.values))]) for (const lang of ['roman', 'ur', 'hi']) for (const t of set[lang] || []) out.push({ text: t.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').trim(), lang: lang === 'roman' ? 'ur' : lang, kind: 'slang' });
  return out;
}
