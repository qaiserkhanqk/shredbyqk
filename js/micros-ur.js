// Urdu for the "Vitamins and minerals" card (five-star roadmap batch 4: micronutrients, 25 Dec 2026).
// Pure: no DOM, no storage. Unit test: tests/micros-ur.test.mjs. Used by js/micros-ui.js.
//
// NOT YET CHECKED BY A NATIVE READER. This translation was written with the app on 25 Dec 2026. Nobody who reads Urdu
// as a first language has read it. It must not be described as reviewed anywhere until QK's Urdu reader has signed it
// off (docs/roadmap/micronutrients.md, "Needs QK"). The card itself says so, in Urdu, under "Why?".
//
// SWITCH: launch switch `microsUrdu` (js/launch-flags.js), OFF by default. Off: the card stays in English for
// everyone, as before, whatever language the rest of Nutrition is in.
//
// How it works: English as the card's modules write it → Urdu. "{}" marks a part that changes (a number, a nutrient
// name); "{0}", "{1}" in the Urdu say which part goes where, so the order can differ. A changing part is looked up
// too (so "iron" inside a sentence becomes "آئرن"). A line with no Urdu here is returned as it was written, never
// dropped. Kept apart from js/ur-cards-dict.js on purpose: that dictionary is applied across the whole app, and these
// lines must change nothing while the switch is off.
//
// What stays in English, left to right: figures and units (mg, µg, g), food and dish names (karahi, roti: the same
// words people say), product names of supplements, and the names of sources (USDA, NHS, EFSA, Institute of Medicine).
// Address: "aap" throughout, for every adult. Verbs are worded so they do not depend on whether the reader is a man or
// a woman wherever that was possible.
export const MICROS_UR_REVIEWED = false; // set true only with the native reader's name and date in the roadmap file
export const MICROS_UR_WRITTEN = '2026-12-25';

export const UR = Object.freeze({
  /* ---- names ---- */
  'Vitamins and minerals': 'وٹامنز اور معدنیات', 'All vitamins and minerals': 'تمام وٹامنز اور معدنیات', 'Minerals': 'معدنیات', 'Vitamins': 'وٹامنز',
  'Iron': 'آئرن', 'Calcium': 'کیلشیم', 'Magnesium': 'میگنیشیم', 'Zinc': 'زنک', 'Potassium': 'پوٹاشیم', 'Phosphorus': 'فاسفورس', 'Selenium': 'سیلینیم', 'Copper': 'کاپر (تانبا)',
  'Vitamin A': 'وٹامن اے', 'Vitamin C': 'وٹامن سی', 'Vitamin D': 'وٹامن ڈی', 'Vitamin E': 'وٹامن ای', 'Vitamin K': 'وٹامن کے',
  'Thiamin (B1)': 'تھایامین (بی 1)', 'Riboflavin (B2)': 'رائبوفلیون (بی 2)', 'Niacin (B3)': 'نیاسین (بی 3)', 'Vitamin B6': 'وٹامن بی 6', 'Vitamin B12': 'وٹامن بی 12', 'Folate': 'فولیٹ',
  'Fibre': 'فائبر', 'Sodium (salt):': 'سوڈیم (نمک):',
  /* ---- the top of the card ---- */
  'Which days': 'کون سے دن', 'Today': 'آج', 'Yesterday': 'گزشتہ کل', '7-day average': '7 دن کا اوسط', 'Weeks': 'ہفتے', 'The main ones': 'اہم ترین',
  'The 7-day average needs {} complete food days. You have {} so far. A day you marked as not fully logged is left out.': '7 دن کے اوسط کے لیے {0} مکمل دنوں کا کھانا درج ہونا ضروری ہے۔ ابھی تک آپ کے {1} دن ہیں۔ جس دن کو آپ نے ادھورا درج شدہ بتایا ہے وہ شامل نہیں ہوتا۔',
  'Nothing logged for this day yet. Log a meal and its vitamins and minerals show here.': 'اس دن کے لیے ابھی کچھ درج نہیں۔ کھانا درج کریں تو اس کے وٹامنز اور معدنیات یہاں نظر آئیں گے۔',
  'Average of your {} complete food days.': 'آپ کے {} مکمل دنوں کا اوسط۔',
  'These figures cover about {}% of what you logged, by energy.': 'یہ اعداد آپ کے درج کیے ہوئے کھانے کے تقریباً {}% حصے (توانائی کے حساب سے) پر مبنی ہیں۔',
  'These figures cover about {}% of what you logged, by energy. Not in our data: {}.': 'یہ اعداد آپ کے درج کیے ہوئے کھانے کے تقریباً {0}% حصے (توانائی کے حساب سے) پر مبنی ہیں۔ ہمارے ڈیٹا میں نہیں: {1}۔',
  '{} and {} more': '{0} اور {1} مزید',
  'Nothing logged to read yet.': 'پڑھنے کے لیے ابھی کچھ درج نہیں۔',
  /* ---- rows ---- */
  'not in our data': 'ہمارے ڈیٹا میں نہیں', 'before cooking': 'پکانے سے پہلے', 'at least': 'کم از کم', 'about': 'تقریباً', 'of': 'میں سے', 'nothing logged': 'کچھ درج نہیں',
  '{} g of {} g': '{1} g میں سے {0} g', '{} g of {} g, at least': '{1} g میں سے کم از کم {0} g', '{} g, at least': 'کم از کم {} g',
  '{} more': '{} مزید',
  /* ---- sodium ---- */
  'not in our data. The recipes do not record the salt added in cooking or at the table.': 'ہمارے ڈیٹا میں نہیں۔ ترکیبوں میں پکاتے وقت یا دسترخوان پر ڈالا گیا نمک درج نہیں ہوتا۔',
  'at least {} mg from the foods themselves (about {} g of salt). Salt added in cooking or at the table is not counted, so your real figure is higher.': 'کھانوں میں قدرتی طور پر موجود سوڈیم: کم از کم {0} mg (تقریباً {1} g نمک)۔ پکاتے وقت یا دسترخوان پر ڈالا گیا نمک اس میں شامل نہیں، اس لیے آپ کی اصل مقدار اس سے زیادہ ہے۔',
  'at least {} mg (about {} g of salt): {} mg from the labels of packaged food you logged, the rest from the foods themselves. Salt added in cooking or at the table is not counted, so your real figure is higher.': 'کم از کم {0} mg (تقریباً {1} g نمک): {2} mg آپ کے درج کیے ہوئے پیک شدہ کھانوں کے لیبل سے، باقی کھانوں میں قدرتی طور پر موجود۔ پکاتے وقت یا دسترخوان پر ڈالا گیا نمک اس میں شامل نہیں، اس لیے آپ کی اصل مقدار اس سے زیادہ ہے۔',
  'A guide for adults: under 5 g of salt a day, about one level teaspoon, counting cooking, the table and packaged food together.': 'بالغوں کے لیے رہنما اصول: دن میں 5 g سے کم نمک، یعنی تقریباً ایک ہموار چائے کا چمچ، جس میں پکانے کا، دسترخوان کا اور پیک شدہ کھانوں کا نمک سب شامل ہے۔',
  'With your health condition, your doctor may set a lower amount: keep to theirs.': 'آپ کی صحت کی حالت میں ڈاکٹر اس سے کم مقدار بتا سکتے ہیں: انہی کی بات پر عمل کریں۔',
  /* ---- upper levels (js/micro-notes.js, js/micros-supp.js) ---- */
  'Your log shows about {} {} of {}, above the upper level of {} {} a day. From food alone this is rarely a concern and recipe figures are rough. If you also take a supplement with {}, check its dose with a pharmacist or doctor.': 'آپ کے درج شدہ کھانے میں تقریباً {0} {1} {2} ہے، جو روزانہ کی بالائی حد {3} {4} سے زیادہ ہے۔ صرف کھانے سے ایسا ہونا عموماً فکر کی بات نہیں، اور ترکیبوں کے اعداد اندازاً ہوتے ہیں۔ اگر آپ کے استعمال میں {5} والا کوئی سپلیمنٹ بھی ہے تو اس کی مقدار فارماسسٹ یا ڈاکٹر سے چیک کروائیں۔',
  'Your food log shows about {} {} of {} and your supplements add {} {}: about {} {} together, above the upper level of {} {} a day for food and supplements together ({}). Recipe figures are rough. Check the supplement dose with a pharmacist or doctor.': 'آپ کے درج شدہ کھانے میں تقریباً {0} {1} {2} ہے اور آپ کے سپلیمنٹس سے {3} {4} مزید ملتا ہے: دونوں ملا کر تقریباً {5} {6}، جو کھانے اور سپلیمنٹس کی مجموعی روزانہ بالائی حد {7} {8} سے زیادہ ہے ({9})۔ ترکیبوں کے اعداد اندازاً ہوتے ہیں۔ سپلیمنٹ کی مقدار فارماسسٹ یا ڈاکٹر سے چیک کروائیں۔',
  'Your food log shows about {} {} of {} and your supplements add {} {}: at least {} {} together, above the upper level of {} {} a day for food and supplements together ({}). Recipe figures are rough. Check the supplement dose with a pharmacist or doctor.': 'آپ کے درج شدہ کھانے میں تقریباً {0} {1} {2} ہے اور آپ کے سپلیمنٹس سے {3} {4} مزید ملتا ہے: دونوں ملا کر کم از کم {5} {6}، جو کھانے اور سپلیمنٹس کی مجموعی روزانہ بالائی حد {7} {8} سے زیادہ ہے ({9})۔ ترکیبوں کے اعداد اندازاً ہوتے ہیں۔ سپلیمنٹ کی مقدار فارماسسٹ یا ڈاکٹر سے چیک کروائیں۔',
  'Your supplements add about {} {} a day ({}). This is not in the food figure above.': 'آپ کے سپلیمنٹس سے روزانہ تقریباً {0} {1} مزید ملتا ہے ({2})۔ یہ اوپر دیے گئے کھانے کے عدد میں شامل نہیں۔',
  'Your supplements add at least {} {} a day ({}). This is not in the food figure above.': 'آپ کے سپلیمنٹس سے روزانہ کم از کم {0} {1} مزید ملتا ہے ({2})۔ یہ اوپر دیے گئے کھانے کے عدد میں شامل نہیں۔',
  'Your supplements add about {} {} a day. This is not in the food figure above.': 'آپ کے سپلیمنٹس سے روزانہ تقریباً {0} {1} مزید ملتا ہے۔ یہ اوپر دیے گئے کھانے کے عدد میں شامل نہیں۔',
  'Your supplements add at least {} {} a day. This is not in the food figure above.': 'آپ کے سپلیمنٹس سے روزانہ کم از کم {0} {1} مزید ملتا ہے۔ یہ اوپر دیے گئے کھانے کے عدد میں شامل نہیں۔',
  /* ---- one nutrient, opened ---- */
  'Most of it came from:': 'اس کا زیادہ تر حصہ ان سے آیا:',
  'Read from about {}% of what you logged, by energy. The rest has no figure for {}.': 'آپ کے درج کیے ہوئے کھانے کے تقریباً {0}% حصے (توانائی کے حساب سے) سے پڑھا گیا۔ باقی کھانے کے لیے {1} کا عدد موجود نہیں۔',
  'Counted before cooking. Heat and cooking water lower {}, so what you ate is less than this.': 'پکانے سے پہلے کی گنتی۔ آنچ اور پکانے کا پانی {} کو کم کر دیتے ہیں، اس لیے آپ کے کھائے ہوئے کھانے میں یہ اس سے کم ہے۔',
  '"At least": part of what you logged has no figure for this, so the true amount is this or more.': '"کم از کم": آپ کے درج کیے ہوئے کھانے کے کچھ حصے کا عدد موجود نہیں، اس لیے اصل مقدار اتنی یا اس سے زیادہ ہے۔',
  'The reference here is an Adequate Intake: no firmer figure has been set.': 'یہاں حوالہ جاتی مقدار "مناسب خوراک" (Adequate Intake) ہے: اس سے پختہ عدد طے نہیں کیا گیا۔',
  'Dishes with the most {} per serving': 'فی سرونگ سب سے زیادہ {} والی ڈشیں',
  'about {}% of the reference amount': 'حوالہ جاتی مقدار کا تقریباً {}%',
  'Find it': 'تلاش کریں',
  'One home-cooked serving of each, from its recipe. Your diet and allergy choices are applied.': 'ہر ڈش کی گھر میں پکی ایک سرونگ، اس کی ترکیب کے مطابق۔ آپ کی غذا اور الرجی کے انتخاب کا خیال رکھا گیا ہے۔',
  'Liver dishes are left out of this list in pregnancy (NHS advice on vitamin A).': 'حمل میں کلیجی کی ڈشیں اس فہرست میں شامل نہیں کی جاتیں (وٹامن اے کے بارے میں NHS کا مشورہ)۔',
  /* ---- who the reference amounts are for ---- */
  'Reference amounts are for {}.': 'حوالہ جاتی مقداریں {} کے لیے ہیں۔',
  'women': 'خواتین', 'men': 'مرد', 'men (no sex saved)': 'مرد (جنس محفوظ نہیں)', '(no age saved)': '(عمر محفوظ نہیں)',
  'pregnancy': 'حمل', 'breastfeeding': 'دودھ پلانے کا دورانیہ', 'pregnancy and breastfeeding': 'حمل اور دودھ پلانے کا دورانیہ',
  'Your doctor or midwife decides what you need; these are general amounts.': 'آپ کو کتنی ضرورت ہے، یہ آپ کے ڈاکٹر یا مڈوائف طے کریں گے؛ یہ عمومی مقداریں ہیں۔',
  'These are the US and Canadian reference amounts. Other countries set some a little differently, and no Pakistan or UAE table is used here.': 'یہ امریکہ اور کینیڈا کی حوالہ جاتی مقداریں ہیں۔ دوسرے ممالک کچھ مقداریں ذرا مختلف رکھتے ہیں، اور یہاں پاکستان یا متحدہ عرب امارات کی کوئی جدول استعمال نہیں ہوئی۔',
  'Reference amounts are shown from age 14.': 'حوالہ جاتی مقداریں 14 سال کی عمر سے دکھائی جاتی ہیں۔',
  'In pregnancy and while breastfeeding under 19, your doctor or midwife sets these amounts.': '19 سال سے کم عمر میں حمل اور دودھ پلانے کے دوران یہ مقداریں آپ کے ڈاکٹر یا مڈوائف طے کرتے ہیں۔',
  /* ---- "Why?" ---- */
  'Why?': 'کیوں؟', 'where the numbers come from': 'یہ اعداد کہاں سے آتے ہیں', 'Reference amounts:': 'حوالہ جاتی مقداریں:',
  'These eight come first because they are the ones most people ask about. The other eleven are under "All vitamins and minerals".': 'یہ آٹھ سب سے پہلے اس لیے ہیں کہ زیادہ تر لوگ انہی کے بارے میں پوچھتے ہیں۔ باقی گیارہ "تمام وٹامنز اور معدنیات" کے نیچے ہیں۔',
  'Fibre: the Adequate Intake (Institute of Medicine, 2005) is 25 g a day for women and 38 g for men, a little less after 50.': 'فائبر: مناسب خوراک (Adequate Intake؛ Institute of Medicine, 2005) خواتین کے لیے روزانہ 25 g اور مردوں کے لیے 38 g ہے، 50 سال کے بعد کچھ کم۔',
  'Sodium: the guide is under 2,000 mg a day, which is 5 g of salt (World Health Organization, 2012). We can only add up the sodium that foods carry themselves. Nobody can read cooking salt from a log, so we do not guess it.': 'سوڈیم: رہنما اصول روزانہ 2,000 mg سے کم ہے، جو 5 g نمک کے برابر ہے (World Health Organization, 2012)۔ ہم صرف وہی سوڈیم جمع کر سکتے ہیں جو کھانوں میں قدرتی طور پر موجود ہوتا ہے۔ پکانے کا نمک کسی فہرست سے معلوم نہیں ہو سکتا، اس لیے ہم اس کا اندازہ نہیں لگاتے۔',
  'Packaged food: the salt on the label, turned into sodium (salt divided by 2.5, the rule food labels use). A label with no salt figure adds nothing.': 'پیک شدہ کھانا: لیبل پر درج نمک کو سوڈیم میں بدلا جاتا ہے (نمک کو 2.5 سے تقسیم کر کے، جو کھانے کے لیبل کا اصول ہے)۔ جس لیبل پر نمک کا عدد نہ ہو اس سے کچھ شامل نہیں ہوتا۔',
  'Added up from the raw ingredients in each dish\'s recipe, using USDA FoodData Central figures.': 'ہر ڈش کی ترکیب کے کچے اجزا سے، USDA FoodData Central کے اعداد کی مدد سے جمع کیا گیا۔',
  'Foods from the Indian recipe list, packaged foods and restaurant items with their own numbers can\'t be read this way, so they are left out, never counted as zero.': 'انڈین ترکیبوں کی فہرست کے کھانے، پیک شدہ کھانے اور اپنے اعداد رکھنے والے ریسٹورنٹ آئٹم اس طرح نہیں پڑھے جا سکتے، اس لیے انہیں چھوڑ دیا جاتا ہے، کبھی صفر نہیں گنا جاتا۔',
  'This is a guide to your food, not a medical test: a food log can\'t show what your body absorbs or stores.': 'یہ آپ کے کھانے کے بارے میں رہنمائی ہے، کوئی طبی ٹیسٹ نہیں: کھانے کی فہرست یہ نہیں بتا سکتی کہ آپ کا جسم کیا جذب یا ذخیرہ کرتا ہے۔',
  'If your doctor has given you a target, follow theirs.': 'اگر آپ کے ڈاکٹر نے آپ کو کوئی ہدف دیا ہے تو اسی پر عمل کریں۔',
  'Not yet checked by a dietitian.': 'ابھی کسی ماہرِ غذائیت (ڈائیٹیشین) نے اسے چیک نہیں کیا۔',
  'This Urdu has not yet been checked by a native reader.': 'یہ اردو ترجمہ ابھی کسی اہلِ زبان نے چیک نہیں کیا۔',
  /* ---- foods for the nutrients under the reference amount (js/micros-gap.js) ---- */
  'Under the reference amount this week': 'اس ہفتے حوالہ جاتی مقدار سے کم',
  'From the average of your {} complete food days.': 'آپ کے {} مکمل دنوں کے اوسط سے۔',
  'This compares your food log with general reference amounts. It cannot show what your body absorbs or stores: only a blood test and a doctor can.': 'یہ آپ کے درج شدہ کھانے کا عمومی حوالہ جاتی مقداروں سے موازنہ ہے۔ یہ نہیں بتا سکتا کہ آپ کا جسم کیا جذب یا ذخیرہ کرتا ہے: یہ صرف خون کے ٹیسٹ اور ڈاکٹر سے معلوم ہو سکتا ہے۔',
  'about {} {} a day on average, of {} {}.': 'اوسطاً روزانہ تقریباً {0} {1}، {2} {3} میں سے۔',
  'With kidney disease, your kidney doctor or dietitian sets what you eat, so no foods are suggested here.': 'گردے کی بیماری میں آپ کی خوراک آپ کے گردوں کے ڈاکٹر یا ماہرِ غذائیت طے کرتے ہیں، اس لیے یہاں کوئی کھانا تجویز نہیں کیا جاتا۔',
  'Your blood-pressure medicine can raise potassium, so no potassium foods are suggested. Ask your doctor.': 'آپ کی بلڈ پریشر کی دوا پوٹاشیم بڑھا سکتی ہے، اس لیے پوٹاشیم والے کھانے تجویز نہیں کیے جاتے۔ اپنے ڈاکٹر سے پوچھیں۔',
  'With warfarin, vitamin K foods are best kept steady from week to week, so none are suggested. Ask your clinic.': 'وارفرین کے ساتھ وٹامن کے والے کھانے ہر ہفتے تقریباً ایک جیسے رکھنا بہتر ہے، اس لیے کوئی تجویز نہیں کیا جاتا۔ اپنے کلینک سے پوچھیں۔',
  'Few foods hold much vitamin D, and the skin makes it in sunlight, so a food figure under the reference amount is common.': 'بہت کم کھانوں میں وٹامن ڈی زیادہ ہوتا ہے، اور جلد اسے دھوپ میں خود بناتی ہے، اس لیے کھانے کا عدد حوالہ جاتی مقدار سے کم ہونا عام بات ہے۔',
  'No food in the app that fits your food choices has a full {} figure.': 'ایپ میں آپ کے کھانے کے انتخاب کے مطابق کوئی ایسا کھانا نہیں جس کے لیے {} کا مکمل عدد موجود ہو۔',
  '{} more are under the reference amount. Open a row above to see each one.': '{} مزید حوالہ جاتی مقدار سے کم ہیں۔ ہر ایک دیکھنے کے لیے اوپر اس کی سطر کھولیں۔',
  'Everyday foods from the app\'s own list, one usual portion each. Your diet, allergy and health choices are applied. Food comes first: nothing here is a medicine or a tablet.': 'ایپ کی اپنی فہرست سے روزمرہ کے کھانے، ہر ایک کی ایک عام مقدار۔ آپ کی غذا، الرجی اور صحت کے انتخاب کا خیال رکھا گیا ہے۔ کھانا پہلے: یہاں کچھ بھی دوا یا گولی نہیں۔',
  // portions, as js/micros-gap.js writes them from the plan's food list (tests/micros-ur.test.mjs checks every one)
  '{} g raw': '{} g کچا', '{} g dry': '{} g خشک',
  '1 egg': '1 انڈا', '2 eggs': '2 انڈے', '1 egg white': '1 انڈے کی سفیدی', '1 roti': '1 روٹی', '1 paratha': '1 پراٹھا', '1 phulka': '1 پھلکا', '1 slice': '1 سلائس',
  'half a katori': 'آدھی کٹوری', '1 katori': '1 کٹوری', '1 glass': '1 گلاس', '1 cup': '1 کپ', 'half a plate': 'آدھی پلیٹ', '1 plate': '1 پلیٹ',
  '1 piece': '1 ٹکڑا', '1 kebab': '1 کباب', '1 seekh': '1 سیخ', '1 handful': '1 مٹھی',
  'half a banana': 'آدھا کیلا', '1 apple': '1 سیب', '1 orange': '1 مالٹا', '1 guava': '1 امرود', '2 dates': '2 کھجوریں',
  /* ---- her own doctor's target (js/micros-target.js) ---- */
  'your own target': 'آپ کا اپنا ہدف', 'a day': 'روزانہ', 'Save': 'محفوظ کریں', 'Use the general amount': 'عمومی مقدار استعمال کریں',
  'Has your doctor or dietitian given you a different daily target?': 'کیا آپ کے ڈاکٹر یا ماہرِ غذائیت نے آپ کو کوئی مختلف روزانہ ہدف دیا ہے؟',
  'Only type a figure a doctor or dietitian gave you. The app does not check or approve it.': 'صرف وہی عدد لکھیں جو کسی ڈاکٹر یا ماہرِ غذائیت نے آپ کو دیا ہو۔ ایپ اسے نہ جانچتی ہے نہ منظور کرتی ہے۔',
  'Measured against the target you entered from your doctor or dietitian. The general amount is {} {}.': 'اس ہدف کے مقابلے میں ناپا گیا جو آپ نے اپنے ڈاکٹر یا ماہرِ غذائیت کی طرف سے درج کیا۔ عمومی مقدار {0} {1} ہے۔',
  'The app holds no reference amount for this, so it cannot take a target here.': 'ایپ کے پاس اس کی کوئی حوالہ جاتی مقدار نہیں، اس لیے یہاں ہدف درج نہیں ہو سکتا۔',
  'Type the daily amount in {}, as a number above 0.': 'روزانہ کی مقدار {} میں لکھیں، 0 سے بڑے عدد کی صورت میں۔',
  '{} {} is a long way from the general amount of {} {}. Check the figure and the unit ({}) with your doctor, then type it again.': '{0} {1} عمومی مقدار {2} {3} سے بہت مختلف ہے۔ عدد اور اکائی ({4}) اپنے ڈاکٹر سے چیک کر کے دوبارہ لکھیں۔',
  '{} {} is above the upper level of {} {} a day for food and supplements together. Check the figure with your doctor.': '{0} {1} کھانے اور سپلیمنٹس کی مجموعی روزانہ بالائی حد {2} {3} سے زیادہ ہے۔ یہ عدد اپنے ڈاکٹر سے چیک کریں۔',
  /* ---- week by week (js/micros-trend.js) ---- */
  'How many weeks': 'کتنے ہفتے', '{} weeks': '{} ہفتے', 'reference amount': 'حوالہ جاتی مقدار', 'Earliest': 'سب سے پہلا', 'Latest': 'تازہ ترین',
  'this week': 'یہ ہفتہ', '1 week ago': '1 ہفتہ پہلے', '{} weeks ago': '{} ہفتے پہلے', 'too few days': 'بہت کم دن',
  'at least {} mg': 'کم از کم {} mg', 'at least {} µg': 'کم از کم {} µg',
  'None of the last {} weeks has {} complete food days yet, so there is nothing to show. A day you marked as not fully logged is left out.': 'پچھلے {0} ہفتوں میں سے کسی میں بھی ابھی {1} مکمل دنوں کا کھانا درج نہیں، اس لیے دکھانے کو کچھ نہیں۔ جس دن کو آپ نے ادھورا درج شدہ بتایا ہے وہ شامل نہیں ہوتا۔',
  '{} of the last {} weeks have enough complete food days for a figure. A week needs {}; a week with fewer is left empty, never shown as a small number.': 'پچھلے {1} ہفتوں میں سے {0} میں عدد کے لیے کافی مکمل دن درج ہیں۔ ایک ہفتے کے لیے {2} دن ضروری ہیں؛ اس سے کم والا ہفتہ خالی چھوڑا جاتا ہے، کبھی چھوٹے عدد کے طور پر نہیں دکھایا جاتا۔',
  '{} of {} weeks have a figure.': '{1} میں سے {0} ہفتوں کا عدد موجود ہے۔',
  'No week has a figure for this yet.': 'ابھی کسی ہفتے کا عدد موجود نہیں۔',
  'Each bar is one week: the average of that week\'s complete food days against the reference amount; a full bar is at or above it. Weeks are counted back from the day you are looking at. This is your food log, not a medical test.': 'ہر ڈنڈی ایک ہفتہ ہے: اس ہفتے کے مکمل دنوں کا اوسط، حوالہ جاتی مقدار کے مقابلے میں؛ پوری ڈنڈی کا مطلب ہے کہ مقدار اس کے برابر یا اس سے زیادہ ہے۔ ہفتے اس دن سے پیچھے گنے جاتے ہیں جسے آپ دیکھ رہے ہیں۔ یہ آپ کے کھانے کی فہرست ہے، کوئی طبی ٹیسٹ نہیں۔',
});

const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const norm = s => String(s ?? '').replace(/\s+/g, ' ').trim();
// Shapes ("…{}…"), longest first so the most specific sentence wins.
const SHAPES = Object.keys(UR).filter(k => k.includes('{}')).map(k => ({ k, re: new RegExp('^' + k.split('{}').map(escRe).join('(.*?)') + '$', 's') })).sort((a, b) => b.k.length - a.k.length);
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const fill = (v, caps) => { let i = 0; return v.replace(/\{(\d*)\}/g, (_, n) => { const c = caps[n === '' ? i++ : +n]; return c == null ? '' : (find(c, 1) ?? c); }); };

function find(text, depth = 0) {
  const t = norm(text); if (!t || !/[A-Za-z]/.test(t)) return null;
  if (Object.hasOwn(UR, t)) return UR[t];
  if (Object.hasOwn(UR, cap(t))) return UR[cap(t)]; // "iron" inside a sentence is the row "Iron"
  if (depth > 2) return null;
  for (const s of SHAPES) { const m = s.re.exec(t); if (m) return fill(UR[s.k], m.slice(1)); }
  if (depth === 0) { // several sentences in one line: each by itself; one with no Urdu stays as written
    const parts = t.split(/(?<=[.?!])\s+(?=[A-Z"“])/);
    if (parts.length > 1) { let hit = 0; const out = parts.map(p => { const u = find(p, 1); if (u != null) hit++; return u ?? p; }); if (hit) return out.join(' '); }
  }
  return null;
}
/** English → Urdu. A line with no Urdu is returned unchanged. */
export const ur = text => find(text) ?? text;
/** True when the whole line has Urdu (used by the tests). */
export const hasUrdu = text => find(text) != null;
