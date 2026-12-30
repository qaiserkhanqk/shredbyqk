// Urdu for the Food screen's everyday words: headings, buttons, the questions in the sheet, meal names.
// Dish names stay as people say them (karahi, roti, biryani are the same words in Urdu written in
// Roman letters, and that's what's printed on menus). QK's longer weekly-report sentences stay English
// until a native speaker writes them, rather than machine-sounding Urdu.
const UR = {
  // 29 Dec 2026, the food numbers (js/foodboard-ui.js): not yet read by a native speaker.
  'Goal': 'ہدف', 'Set a goal weight': 'ہدف کا وزن لکھیں', 'Weight trend': 'وزن کا رجحان', 'Daily burn': 'روزانہ خرچ', 'Weigh-ins': 'وزن کی پیمائش',
  // 28 Dec 2026, the shorter Nutrition page: written with the app, not yet read by a native speaker.
  'Edit': 'بدلیں', '+ Add': '+ شامل کریں', 'What do you eat?': 'آپ کیا کھاتے ہیں؟', 'How many meals a day?': 'دن میں کتنے کھانے؟', 'Breakfast you like': 'آپ کی پسند کا ناشتہ', 'Lunch and dinner you like': 'آپ کی پسند کا دوپہر اور رات کا کھانا', 'Snacks you like': 'آپ کی پسند کے سنیکس', 'Where do you buy your food?': 'آپ کھانے کا سامان کہاں سے لیتے ہیں؟', 'Supplements': 'سپلیمنٹس', 'Suggested for you': 'آپ کے لیے تجاویز', 'Ask first': 'پہلے پوچھیں', 'Not taken': 'نہیں لیا', 'None saved.': 'کوئی محفوظ نہیں۔', 'Add your own': 'اپنا شامل کریں', 'What\'s in it (optional)': 'اس میں کیا ہے (اختیاری)', 'My health details': 'میری صحت کی تفصیل', 'Good to know': 'جاننے کی باتیں', 'Manage supplements': 'سپلیمنٹس کی فہرست بدلیں', 'Your diet plan': 'آپ کا غذائی پلان', 'My diet plan': 'میرا غذائی پلان', 'Make my diet plan': 'میرا غذائی پلان بنائیں', 'Make my plan': 'میرا پلان بنائیں', 'Make it now': 'ابھی بنائیں', 'Full plan': 'پورا پلان', 'Change answers': 'جواب بدلیں', 'Next': 'آگے', 'Back': 'واپس', 'Ate it': 'کھا لیا', 'Swap': 'بدلیں', 'Log food': 'کھانا درج کریں', 'Logged': 'درج ہو گیا', 'Not logged': 'درج نہیں', 'Planned': 'پلان میں', 'Still to eat': 'ابھی کھانا باقی', 'Protein left': 'باقی پروٹین', 'Other meals today': 'آج کے دوسرے کھانے', 'Your weight': 'آپ کا وزن', 'Every meal in your plan is logged for today.': 'آج آپ کے پلان کا ہر کھانا درج ہو چکا ہے۔',
  'Nutrition': 'غذا', 'Set my targets': 'میرے ہدف طے کریں', 'Set your targets and the app builds your plan from them.': 'اپنے ہدف طے کریں، ایپ انہی سے آپ کا پلان بنائے گی۔', 'Which meal?': 'کون سا کھانا؟', 'Anything different today?': 'آج کچھ الگ ہے؟', 'Tag today': 'آج کو ٹیگ کریں',
  'Food': 'کھانا', 'What did you eat?': 'آپ نے کیا کھایا؟', 'Snap your meal': 'کھانے کی تصویر لیں',
  'One photo and it’s logged. The app names each dish and counts the portions; tap to fix anything.': 'ایک تصویر اور کھانا درج۔ ایپ ہر ڈش پہچانتی اور مقدار گنتی ہے؛ غلطی ہو تو ٹیپ کر کے درست کریں۔',
  'You check every dish before it’s logged': 'درج ہونے سے پہلے آپ ہر ڈش دیکھ لیتے ہیں', 'Add by hand': 'خود لکھ کر درج کریں', 'Log meal': 'کھانا درج کریں',
  // 27 Dec 2026, shorter labels: not yet read by a native speaker.
  'Say it': 'بول کر', 'Scan': 'اسکین', 'By hand': 'خود لکھیں', 'Eaten': 'کھایا', 'left': 'باقی', 'above': 'زیادہ', 'Add your weight': 'اپنا وزن درج کریں',
  'Say what you ate': 'بول کر بتائیں', 'Scan barcode': 'بارکوڈ اسکین', 'Search, or type the whole meal': 'تلاش کریں، یا پورا کھانا لکھیں',
  'Today’s food': 'آج کا کھانا', 'Your targets': 'آپ کے ہدف', 'Eaten today': 'آج کھایا', 'Left': 'باقی', 'Fibre': 'فائبر', 'Over': 'زیادہ', 'Above': 'زیادہ', 'of': 'میں سے', 'Add': 'شامل کریں', 'Recent': 'حالیہ', 'Favourites': 'پسندیدہ', 'left': 'باقی', 'above': 'زیادہ',
  'Today': 'آج', 'Calories': 'کیلوریز', 'Protein': 'پروٹین', 'Carbs': 'کاربز', 'Fat': 'چکنائی', 'Water': 'پانی', 'glasses': 'گلاس', 'Steps today': 'آج کے قدم',
  'Which one?': 'کون سی؟', 'Who cooked it?': 'کس نے پکایا؟', 'Home': 'گھر', 'Restaurant': 'ریسٹورنٹ', 'Shaadi / dhaba': 'شادی / ڈھابہ',
  'Meat or gravy?': 'بوٹیاں یا شوربہ؟', 'Meat or rice?': 'بوٹیاں یا چاول؟', 'Mostly gravy': 'زیادہ شوربہ', 'Even': 'برابر', 'Mostly meat': 'زیادہ بوٹیاں', 'Mostly rice': 'زیادہ چاول',
  'Oil you can see': 'نظر آنے والا تیل', 'Less oil': 'کم تیل', 'Normal': 'عام', 'Oil on top': 'اوپر تیل',
  'Size': 'سائز', 'Small': 'چھوٹی', 'Medium': 'درمیانی', 'Large': 'بڑی',
  'Breakfast': 'ناشتہ', 'Lunch': 'دوپہر کا کھانا', 'Snack': 'اسنیک', 'Dinner': 'رات کا کھانا',
  'Add to breakfast': 'ناشتے میں شامل کریں', 'Add to lunch': 'دوپہر کے کھانے میں شامل کریں', 'Add to snack': 'اسنیک میں شامل کریں', 'Add to dinner': 'رات کے کھانے میں شامل کریں',
  'Save': 'محفوظ کریں', 'Undo': 'واپس', 'Done': 'ٹھیک ہے', 'Log this meal': 'یہ کھانا درج کریں', 'Add all': 'سب شامل کریں', 'Log it': 'درج کریں', 'Listening': 'سن رہا ہوں', 'Check your plate': 'اپنی پلیٹ دیکھ لیں', 'Cancel': 'رہنے دیں',
  'Went well': 'اچھا رہا', 'For next week': 'اگلے ہفتے کے لیے', 'Worth knowing': 'جاننے کے قابل', "QK's food report": 'QK کی کھانے کی رپورٹ',
  'Send my week to QK': 'میرا ہفتہ QK کو بھیجیں', 'Weigh-in (kg)': 'وزن (کلو)', 'Who usually cooks your food?': 'آپ کا کھانا عموماً کون پکاتا ہے؟',
  'My supplements': 'میرے سپلیمنٹس', 'Add to my supplements': 'میرے سپلیمنٹس میں شامل کریں', 'Take': 'لیا؟', 'Taken': 'لے لیا', 'Daily totals': 'روزانہ کل مقدار', 'Add another supplement': 'ایک اور سپلیمنٹ شامل کریں', 'Contains': 'اس میں', 'Remove': 'ہٹائیں', 'today': 'آج',
  'Supplement': 'سپلیمنٹ', 'Dose, like 5 g': 'مقدار، جیسے 5 g', 'Morning': 'صبح', 'With a meal': 'کھانے کے ساتھ', 'Evening': 'شام', 'Before training': 'ٹریننگ سے پہلے',
  'Mostly home': 'زیادہ تر گھر', 'Both': 'دونوں', 'Mostly out': 'زیادہ تر باہر', 'likely': 'اندازاً', 'Listening… tap to stop': 'سن رہا ہوں… روکنے کے لیے ٹیپ کریں', 'Likely': 'اندازاً', 'training day': 'ٹریننگ کا دن', 'From your phone’s health app': 'فون کی ہیلتھ ایپ سے', 'From your phone’s health app or watch': 'فون کی ہیلتھ ایپ یا گھڑی سے',
};
let lang = 'en';
export const setLang = l => { lang = l === 'ur' ? 'ur' : 'en'; };
export const getLang = () => lang;
/** Urdu when chosen and known; English otherwise. */
export const t = s => (lang === 'ur' && UR[s]) || s;
/** Translate every [data-t] element inside root (their English text is the key). */
export function translate(root) {
  root.querySelectorAll('[data-t]').forEach(el => { el.dataset.en ||= el.textContent.trim(); el.textContent = t(el.dataset.en); });
}
export const hasUrdu = s => !!UR[s];
