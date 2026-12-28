# Urdu wording for review

Written 23 Dec 2026 (build 2, ease of use and Urdu). For an Urdu-speaking clinician to read in one sitting.

**What this is**

- The cards added on 22–23 Dec 2026 now have an Urdu version. A member turns it on with the اردو button on Nutrition,
  or with "App language" in Me. It is one setting for the whole app.
- The Urdu was written by the build helper (an AI), not by a clinician and not by a professional translator.
  **No Urdu-speaking person has read it yet.**
- 475 lines are translated. About 130 of them carry a medical meaning: a number, a medicine, "see your doctor",
  a hold on training, or a food to keep out.
- The English lines are the ones already listed for review in `nutrition.md`, `training-rehab.md`, `cycle.md`,
  `bloods.md`, `genes.md` and `skin-hair.md`. This sheet adds no new rule. It asks one question about each line:
  **does the Urdu say exactly what the English says?**

**Where the lines are**

- All of them are in one file: `js/ur-cards-dict.js`. Each row is the English line, then the Urdu line.
- The file is built from the app's own English, so a changed English line loses its Urdu until someone writes it again.
  `tests/ur-coverage.test.mjs` fails when that happens.

**What the test already checks (a machine check, not a reading)**

- Every member-facing line in the 25 modules has an Urdu line, or is on the short list of things that stay English.
- Every number slot in the English is in the Urdu, and the same number of times.
- "Not a diagnosis" is kept wherever the English has it.
- A line that tells the member to see a doctor still names the doctor in Urdu.
- The Urdu uses "aap". It never uses "tum".

**What stays in English on purpose**

- Names of published sources, PMIDs and DOIs.
- Laboratory units and range lines (mg/dL, mmol/L).
- What the member typed, such as the name of a medicine.
- Food names already written in Roman Urdu (daal, roti, palak).
- The Help now screen and every crisis line. They were not touched.

**What the reader should look for**

1. A number, unit or time that changed meaning (for example "200 mg a day", "70 mg/dL", "6–8 weeks before Ramadan").
2. A "do not" that became softer or harder than the English.
3. A medical word a member in Pakistan or the UAE would not know, where a plainer word exists.
4. Tone: respectful and warm, "aap" throughout.

## Sign-off

Nobody may be recorded here who has not read the lines. The record is empty today.

| Part | Lines | Reviewer name | Registration | Date | Changes asked for |
|---|---|---|---|---|---|
| Health question, safety check, Health profile | `health-intake`, `health-intake-ui`, `health-profile`, `exercise-safety` | | | | |
| Food settings, food care, condition patterns, targets | `food-prefs-ui`, `halal`, `cycle-food`, `nutrition-conditions`, `nutrition-targets` | | | | |
| Cycle care and morning rows | `cycle-care`, `cycle-care-ui`, `morning-flow`, `morning-flow-ui` | | | | |
| Blood plan card | `bloods-report-plan`, `bloods-report-plan-ui` | | | | |
| Genes guide and skin summary | `genes`, `genes-ui`, `skin-summary` | | | | |
| Training guards, run guard, learning offers, return card | `train-guard`, `run-guard`, `learn-offer-ui`, `train-learn`, `food-learn`, `learn-guard`, `mind-return` | | | | |


## Added 27 Dec 2026: the warning-sign questions (please read these first)

Members now meet these at sign-up, before their first workout, when they say something hurts. A wrong word here could let
someone train who should see a doctor. Written by an AI; no Urdu-speaking person has read them yet.

| English | Urdu | Correct? |
|---|---|---|
| Surgery or a broken bone here recently, or a serious injury nobody has checked yet? | کیا یہاں حال ہی میں آپریشن ہوا، ہڈی ٹوٹی، یا کوئی سنگین چوٹ لگی جس کا ابھی معائنہ نہیں ہوا؟ | |
| New trouble passing urine, not feeling when your bladder is full, or new loss of bowel control? | کیا پیشاب کرنے میں نئی دشواری ہے، مثانہ بھرنے کا احساس نہیں ہوتا، یا پاخانے پر قابو نہیں رہا؟ | |
| New numbness or tingling around your bottom, genitals or back passage, or a new change in sexual function? | کیا کولہوں کے درمیان، شرمگاہ یا مقعد کے آس پاس نیا سن پن یا جھنجھناہٹ ہے، یا جنسی عمل میں کوئی نئی تبدیلی آئی ہے؟ | |
| Leg weakness that is severe or getting worse, or a foot that slaps or drags? | کیا ٹانگ میں شدید یا بڑھتی ہوئی کمزوری ہے، یا پاؤں زمین پر پٹختا یا گھسٹتا ہے؟ | |
| Pain down both legs at the same time? | کیا ایک ہی وقت میں دونوں ٹانگوں میں درد نیچے تک جاتا ہے؟ | |
| Do you have osteoporosis or take long-term steroids, and did the pain start suddenly? | کیا آپ کو ہڈیوں کی کمزوری (آسٹیوپوروسس) ہے یا آپ لمبے عرصے سے سٹیرائیڈ لے رہے ہیں، اور درد اچانک شروع ہوا؟ | |
| A weakened immune system, injected drugs, or a recent spinal injection or operation, together with new back pain? | کیا کمر کے نئے درد کے ساتھ آپ کی قوتِ مدافعت کمزور ہے، آپ انجیکشن سے نشہ لیتے ہیں، یا حال ہی میں ریڑھ میں انجیکشن یا آپریشن ہوا ہے؟ | |
| Sudden, severe back or belly pain that feels tearing or throbbing, especially if you are over 50, smoke, or have been told you have an aortic aneurysm? | کیا کمر یا پیٹ میں اچانک شدید درد ہے جو چیرنے یا دھڑکنے جیسا لگے، خاص طور پر اگر آپ 50 سال سے زیادہ کے ہیں، سگریٹ پیتے ہیں، یا آپ کو بڑی شریان کے پھولنے (اینیورزم) کا بتایا گیا ہے؟ | |
| Back pain for over 3 months that started before age 45, is worst in the morning with stiffness for over 30 minutes, and eases with exercise? | کیا کمر کا درد 3 ماہ سے زیادہ پرانا ہے، 45 سال کی عمر سے پہلے شروع ہوا، صبح سب سے زیادہ ہوتا ہے اور 30 منٹ سے زیادہ اکڑن رہتی ہے، اور ورزش سے کم ہوتا ہے؟ | |
| Do you feel generally unwell, have a fever, or have you lost weight without trying? | کیا آپ کی طبیعت عمومی طور پر خراب ہے، بخار ہے، یا بغیر کوشش کے وزن کم ہوا ہے؟ | |
| Have you ever had cancer, or do you have pain at night that doesn't ease in any position? | کیا آپ کو کبھی کینسر ہوا ہے، یا رات کو ایسا درد ہوتا ہے جو کسی بھی حالت میں کم نہیں ہوتا؟ | |
| Is the area hot, red and swollen? | کیا وہ جگہ گرم، سرخ اور سوجی ہوئی ہے؟ | |
| Did this start with a big fall, crash or impact? | کیا یہ کسی بڑے گرنے، حادثے یا ٹکر سے شروع ہوا؟ | |
| Is numbness, pins and needles or weakness getting worse? | کیا سن پن، سوئیاں چبھنے کا احساس یا کمزوری بڑھ رہی ہے؟ | |
| Do you take a blood thinner (warfarin, apixaban, rivaroxaban, edoxaban, dabigatran) and has the area swollen up fast or bruised badly, or did you hit your head? | کیا آپ خون پتلا کرنے کی دوا لیتے ہیں (warfarin، apixaban، rivaroxaban، edoxaban، dabigatran) اور وہ جگہ تیزی سے سوج گئی یا بہت نیل پڑ گیا، یا آپ کے سر پر چوٹ لگی؟ | |
| Are your joints or back stiff for more than 30 minutes after you wake up? | کیا جاگنے کے بعد 30 منٹ سے زیادہ آپ کے جوڑ یا کمر اکڑی رہتی ہے؟ | |
| Are three or more joints swollen, or do the same joints hurt on both sides (for example both wrists, or the knuckles of both hands)? | کیا تین یا زیادہ جوڑ سوجے ہوئے ہیں، یا دونوں طرف ایک ہی جوڑ میں درد ہے (مثلاً دونوں کلائیاں، یا دونوں ہاتھوں کی انگلیوں کے جوڑ)؟ | |
| Do you or a parent, brother or sister have psoriasis, Crohn's disease or colitis, an inflamed eye (uveitis), or an inflammatory arthritis? | کیا آپ کو یا آپ کے والدین، بھائی یا بہن کو چنبل (psoriasis)، کرونز یا بڑی آنت کی سوزش، آنکھ کی سوزش (uveitis)، یا سوزش والا گٹھیا ہے؟ | |
| Does back or joint pain wake you in the second half of the night and ease once you get up and move? | کیا کمر یا جوڑوں کا درد رات کے آخری حصے میں آپ کو جگا دیتا ہے اور اٹھ کر چلنے پھرنے سے کم ہوتا ہے؟ | |
| Upper back or chest-wall pain with breathlessness, chest tightness, sweating, or pain spreading to the jaw or left arm? | کیا کمر کے اوپری حصے یا سینے کی دیوار کے درد کے ساتھ سانس پھولنا، سینے میں جکڑن، پسینہ، یا جبڑے یا بائیں بازو تک پھیلتا درد ہے؟ | |
| Upper back pain that is constant, worse at night, and not changed by moving? | کیا کمر کے اوپری حصے کا درد مسلسل ہے، رات کو زیادہ ہوتا ہے، اور حرکت سے نہیں بدلتا؟ | |
| Did this start after a fall or blow, and do you have osteoporosis or take long-term steroids? | کیا یہ گرنے یا چوٹ کے بعد شروع ہوا، اور آپ کو ہڈیوں کی کمزوری (آسٹیوپوروسس) ہے یا آپ لمبے عرصے سے سٹیرائیڈ لیتے ہیں؟ | |
| Clumsy hands (buttons, writing), pins and needles in both arms or legs, or unsteady walking? | کیا ہاتھوں سے باریک کام مشکل ہو گیا ہے (بٹن، لکھنا)، دونوں بازوؤں یا ٹانگوں میں سوئیاں چبھتی ہیں، یا چال لڑکھڑاتی ہے؟ | |
| Arm weakness that is getting worse week by week? | کیا بازو کی کمزوری ہر ہفتے بڑھ رہی ہے؟ | |
| Dizziness, double vision, trouble speaking or swallowing, or sudden falls? | کیا چکر، دو دو نظر آنا، بولنے یا نگلنے میں دشواری، یا اچانک گر جانا ہوتا ہے؟ | |
| Neck pain after a fall, crash or blow to the head, especially if you are 65 or older or have tingling in your arms? | کیا گرنے، حادثے یا سر پر چوٹ کے بعد گردن میں درد ہے، خاص طور پر اگر آپ 65 سال یا زیادہ کے ہیں یا بازوؤں میں جھنجھناہٹ ہے؟ | |
| Numbness of the face or lips, feeling sick, flickering or jumping eyes, or unsteady walking that started with the neck pain? | کیا گردن کے درد کے ساتھ چہرے یا ہونٹوں کا سن ہونا، متلی، آنکھوں کا پھڑکنا یا اچھلنا، یا چال میں لڑکھڑاہٹ شروع ہوئی؟ | |
| A sudden neck or head pain unlike any you have had before, especially after neck manipulation, a sudden twist or a minor knock? | کیا گردن یا سر میں اچانک ایسا درد ہوا جو پہلے کبھی نہیں ہوا، خاص طور پر گردن چٹخوانے، اچانک مڑنے یا ہلکی چوٹ کے بعد؟ | |
| A drooping eyelid, or one pupil smaller than the other, since the neck pain started? | کیا گردن کا درد شروع ہونے کے بعد سے ایک پلک ڈھلکی ہوئی ہے، یا ایک آنکھ کی پتلی دوسری سے چھوٹی ہے؟ | |
| Shoulder or arm pain together with chest pain, breathlessness or sweating? | کیا کندھے یا بازو کے درد کے ساتھ سینے میں درد، سانس پھولنا یا پسینہ آتا ہے؟ | |
| After a fall or injury, can you not lift your arm at all, or does the shoulder look out of place? | کیا گرنے یا چوٹ کے بعد آپ بازو بالکل نہیں اٹھا سکتے، یا کندھا اپنی جگہ سے ہٹا ہوا لگتا ہے؟ | |
| Since a fall or dislocation, numbness on the outside of the upper arm, or weak arm lifting if you are over 40? | کیا گرنے یا کندھا اترنے کے بعد سے بازو کے اوپری باہر والے حصے میں سن پن ہے، یا اگر آپ 40 سال سے زیادہ کے ہیں تو بازو اٹھانا کمزور ہو گیا ہے؟ | |
| Are you 50 or over, with pain and stiffness in both shoulders or both hips that came on over days to weeks and is worst in the morning? | کیا آپ 50 سال یا زیادہ کے ہیں، اور دونوں کندھوں یا دونوں کولہوں میں درد اور اکڑن ہے جو چند دنوں یا ہفتوں میں شروع ہوئی اور صبح سب سے زیادہ ہوتی ہے؟ | |
| After a fall, can you not fully straighten or bend your elbow, or is it very swollen? | کیا گرنے کے بعد آپ کہنی پوری سیدھی یا موڑ نہیں سکتے، یا وہ بہت سوجی ہوئی ہے؟ | |
| Numbness in your ring and little finger, or a weak grip that's getting worse? | کیا چوتھی اور چھوٹی انگلی میں سن پن ہے، یا گرفت کمزور ہے اور مزید کمزور ہو رہی ہے؟ | |
| After a fall onto your hand, is it tender in the hollow at the base of the thumb (the dip you see when you stick your thumb out)? | کیا ہاتھ کے بل گرنے کے بعد انگوٹھے کی جڑ کے گڑھے میں دبانے سے درد ہوتا ہے (وہ گڑھا جو انگوٹھا باہر نکالنے پر نظر آتا ہے)؟ | |
| Is the wrist visibly out of shape, or can you not move it at all after an injury? | کیا چوٹ کے بعد کلائی کی شکل بگڑی ہوئی ہے، یا آپ اسے بالکل ہلا نہیں سکتے؟ | |
| A hot, red, swollen finger or wrist, especially after a cut or bite? | کیا انگلی یا کلائی گرم، سرخ اور سوجی ہوئی ہے، خاص طور پر کٹنے یا کاٹے جانے کے بعد؟ | |
| Constant numbness in the thumb, index and middle fingers, or wasting of the muscle at the base of the thumb? | کیا انگوٹھے، شہادت اور درمیانی انگلی میں مسلسل سن پن ہے، یا انگوٹھے کی جڑ کا پٹھا گھل رہا ہے؟ | |
| After a fall, can you not put weight on the leg? | کیا گرنے کے بعد آپ اس ٹانگ پر وزن نہیں ڈال سکتے؟ | |
| Groin pain with a limp in a child or teenager? | کیا بچے یا نوعمر کو جانگھ میں درد کے ساتھ لنگڑاہٹ ہے؟ | |
| Groin or hip pain that is worse with running or hopping and now hurts when you walk? | کیا جانگھ یا کولہے کا درد دوڑنے یا اچھلنے سے بڑھتا ہے اور اب چلنے پر بھی ہوتا ہے؟ | |
| Deep groin or hip pain if you take long-term steroids, drink heavily, have sickle cell disease, or have had a hip fracture or dislocation? | کیا جانگھ یا کولہے کی گہرائی میں درد ہے، اور آپ لمبے عرصے سے سٹیرائیڈ لیتے ہیں، زیادہ شراب پیتے ہیں، سکل سیل کی بیماری ہے، یا کولہا پہلے ٹوٹ یا اتر چکا ہے؟ | |
| Is your calf swollen, hot or tender, especially after surgery, a cast or a long journey? | کیا آپ کی پنڈلی سوجی ہوئی، گرم یا دبانے پر دکھتی ہے، خاص طور پر آپریشن، پلستر یا لمبے سفر کے بعد؟ | |
| Are you pregnant: any vaginal bleeding, fluid loss, regular tightenings, reduced baby movements, or severe one-sided pain? | کیا آپ حاملہ ہیں اور ان میں سے کچھ ہے: خون آنا، پانی خارج ہونا، باقاعدہ کھچاؤ، بچے کی حرکت کم ہونا، یا ایک طرف شدید درد؟ | |
| Are you pregnant, or have you given birth in the last 12 months? | کیا آپ حاملہ ہیں، یا پچھلے 12 مہینوں میں بچے کی پیدائش ہوئی ہے؟ | |
| Is your knee locked right now (you can't straighten it fully)? | کیا آپ کا گھٹنا اس وقت اٹکا ہوا ہے (آپ اسے پورا سیدھا نہیں کر سکتے)؟ | |
| Did your knee swell up within a few hours of an injury? | کیا چوٹ کے چند گھنٹوں کے اندر آپ کا گھٹنا سوج گیا؟ | |
| After an injury, any of these: you are 55 or older, you can't take 4 steps, it is tender on the kneecap only or on the bony bump on the outside just below the knee, or you can't bend the knee to a right angle? | کیا چوٹ کے بعد ان میں سے کچھ ہے: آپ 55 سال یا زیادہ کے ہیں، آپ 4 قدم نہیں چل سکتے، صرف گھٹنے کی چپنی پر یا گھٹنے کے ذرا نیچے باہر والی ابھری ہڈی پر دبانے سے درد ہوتا ہے، یا آپ گھٹنا 90 ڈگری تک نہیں موڑ سکتے؟ | |
| Did a joint become extremely painful, hot, red and swollen within a day, without an injury? | کیا بغیر چوٹ کے ایک دن کے اندر کوئی جوڑ شدید دردناک، گرم، سرخ اور سوجا ہوا ہو گیا؟ | |
| Did you feel a pop at your sitting bone, with a large bruise and a gap you can feel? | کیا آپ کو بیٹھنے والی ہڈی پر 'پٹ' کی آواز یا جھٹکا محسوس ہوا، اور وہاں بڑا نیل اور خلا محسوس ہوتا ہے؟ | |
| Could you not take 4 steps straight after the injury, or is it tender on the back edge or tip of either ankle bone (the lower 6 cm)? | کیا چوٹ کے فوراً بعد آپ 4 قدم نہیں چل سکے، یا ٹخنے کی کسی ہڈی کے پچھلے کنارے یا سرے (نچلے 6 سینٹی میٹر) پر دبانے سے درد ہوتا ہے؟ | |
| After an injury, is it tender on the bony bump on the outside middle of the foot, or on the bone at the inside top of the foot? | کیا چوٹ کے بعد پاؤں کے باہر درمیان والی ابھری ہڈی پر، یا پاؤں کے اوپر اندر والی ہڈی پر دبانے سے درد ہوتا ہے؟ | |
| Did you feel or hear a snap at the back of the ankle, like being kicked? | کیا آپ کو ٹخنے کے پیچھے 'چٹخ' سنائی دی یا محسوس ہوئی، جیسے کسی نے لات ماری ہو؟ | |
| Is the pain mainly above the ankle, worse when the foot turns outwards or when you squeeze the two shin bones together halfway up? | کیا درد زیادہ تر ٹخنے سے اوپر ہے، اور پاؤں باہر مڑنے پر یا پنڈلی کی دونوں ہڈیوں کو درمیان سے دبانے پر بڑھتا ہے؟ | |
| Is there sharp pain on one spot of the bone, pain at rest or at night, or pain that makes you limp? | کیا ہڈی کی ایک جگہ پر تیز درد ہے، آرام یا رات کو درد ہوتا ہے، یا درد سے لنگڑانا پڑتا ہے؟ | |
| After an injury, severe pain in the shin or calf that seems out of proportion, with a tight, swollen leg or a numb foot? | کیا چوٹ کے بعد پنڈلی میں حد سے زیادہ شدید درد ہے، ساتھ میں ٹانگ تنی ہوئی اور سوجی ہے یا پاؤں سن ہے؟ | |
| Shin tightness or burning that comes on at the same point in every run and goes within minutes of stopping? | کیا ہر دوڑ میں ایک ہی مقام پر پنڈلی میں تناؤ یا جلن ہوتی ہے جو رکنے کے چند منٹ میں ختم ہو جاتی ہے؟ | |
| Pain on one spot of bone at the front of the shin, the top of the inner midfoot, the outer edge of the foot, or deep in the groin, that is worse with running or hopping? | کیا پنڈلی کے سامنے، پاؤں کے درمیانی اوپری اندرونی حصے، پاؤں کے باہر والے کنارے، یا جانگھ کی گہرائی میں ہڈی کی ایک جگہ پر درد ہے جو دوڑنے یا اچھلنے سے بڑھتا ہے؟ | |
| Missed or stopped periods, a big drop in how much you eat, or a previous stress fracture? | کیا ماہواری رک گئی یا چھوٹی ہے، کھانا بہت کم ہو گیا ہے، یا پہلے کبھی ہڈی میں باریک دراڑ (سٹریس فریکچر) ہوئی ہے؟ | |
| Get emergency help now | ابھی ہنگامی مدد حاصل کریں | |
| Don't exercise. | ورزش نہ کریں۔ | |
| See a doctor today | آج See a doctor | |
| See a doctor within 2 weeks | 2 ہفتوں کے اندر ڈاکٹر کو دکھائیں | |
| Get assessed first | پہلے معائنہ کروائیں | |
| You can still train. | آپ پھر بھی ورزش کر سکتے ہیں۔ | |
| Rehab only for now | فی الحال صرف بحالی | |
| Training waits until this has been checked. Your goal is saved. | جب تک اس کا معائنہ نہ ہو جائے، ورزش رکی رہے گی۔ آپ کا مقصد محفوظ ہے۔ | |
| You reported a warning sign. Our advice: get this checked before you exercise. | آپ نے خطرے کی ایک علامت بتائی ہے۔ ہمارا مشورہ: ورزش سے پہلے ڈاکٹر سے اس کا معائنہ کروائیں۔ | |
| I've been checked and cleared | میرا معائنہ ہو چکا ہے اور اجازت مل گئی ہے | |

## Heart rate check: where to put the finger (added 27 Dec 2026, not read by a native speaker)

| English | Urdu | Reader's note |
|---|---|---|
| Cover this camera | اس کیمرے کو ڈھانپیں | |
| Cover the back camera | پیچھے والے کیمرے کو ڈھانپیں | |
| Lay a fingertip flat on the camera just below the light. Touch the light too. | انگلی کا سرا لائٹ کے بالکل نیچے والے کیمرے پر سیدھا رکھیں۔ انگلی لائٹ کو بھی چھوئے۔ | |
| Lay a fingertip flat on the camera next to the light. Touch the light too. | انگلی کا سرا لائٹ کے ساتھ والے کیمرے پر سیدھا رکھیں۔ انگلی لائٹ کو بھی چھوئے۔ | |
| Lay one fingertip flat over it. | ایک انگلی کا سرا اس پر سیدھا رکھیں۔ | |
| Got it. Hold there | ٹھیک ہے۔ انگلی یہیں رکھیں | |
| Reading your pulse | آپ کی نبض پڑھی جا رہی ہے | |
| Put your finger back | انگلی دوبارہ رکھیں | |
| Nothing is lost. It carries on. | کچھ ضائع نہیں ہوا۔ ریڈنگ جاری رہے گی۔ | |
| No pulse yet. Press more lightly, and rest your hand. | ابھی نبض نہیں ملی۔ انگلی ہلکی رکھیں اور ہاتھ کو سہارا دیں۔ | |
| Shaky hands? Rest them in your lap. | ہاتھ کانپتے ہیں؟ انہیں گود میں رکھ لیں۔ | |
| Heart rate · 30 seconds | دل کی دھڑکن · 30 سیکنڈ | |
| HRV · 1 minute | HRV · 1 منٹ | |
| HRV · 2 minutes | HRV · 2 منٹ | |
| Nearly done. | بس ہو گیا۔ | |
| Can't get a reading? Tap along with your pulse instead | ریڈنگ نہیں مل رہی؟ اس کے بجائے اپنی نبض کے ساتھ ٹیپ کریں | |
| No reading this time | اس بار ریڈنگ نہیں ملی | |
| No picture from the camera | کیمرے سے تصویر نہیں آ رہی | |
| The camera started but sent no picture. Close any other app using the camera, then try again. | کیمرا چلا لیکن تصویر نہیں آئی۔ کیمرا استعمال کرنے والی دوسری ایپ بند کریں، پھر دوبارہ کوشش کریں۔ | |
| The camera isn't available. Allow camera access for this app in Settings, then try again. | کیمرا دستیاب نہیں۔ سیٹنگز میں اس ایپ کو کیمرے کی اجازت دیں، پھر دوبارہ کوشش کریں۔ | |
| No clear pulse. | نبض صاف نہیں ملی۔ | |
| No clear pulse. Cover the flash and the lens beside it completely, and press gently. | نبض صاف نہیں ملی۔ لائٹ اور اس کے ساتھ والے کیمرے کو پوری طرح ڈھانپیں اور ہلکا دبائیں۔ | |
| Your hand is moving too much to read. Rest it on a table or your lap. | ہاتھ زیادہ ہل رہا ہے، اس لیے ریڈنگ نہیں ہو سکی۔ ہاتھ میز پر یا گود میں رکھیں۔ | |
| This reading was too uneven to give one number. Sit still, rest your hand on a table and try again. | یہ ریڈنگ اتنی یکساں نہیں تھی کہ ایک نمبر دیا جا سکے۔ آرام سے بیٹھیں، ہاتھ میز پر رکھیں اور دوبارہ کوشش کریں۔ | |
| No steady pulse this time. Rest your hand on a table and try again. | اس بار نبض یکساں نہیں ملی۔ ہاتھ میز پر رکھیں اور دوبارہ کوشش کریں۔ | |
| Not enough clear beats. Keep your fingertip still on the camera for the whole minute. | کافی دھڑکنیں صاف نہیں ملیں۔ پورا ایک منٹ انگلی کیمرے پر بغیر ہلائے رکھیں۔ | |
| Too many irregular beats in this reading. Sit still and try again. | اس ریڈنگ میں بہت سی دھڑکنیں بے ترتیب تھیں۔ آرام سے بیٹھیں اور دوبارہ کوشش کریں۔ | |
| Recording too short. | ریکارڈنگ بہت مختصر تھی۔ | |
| The signal was too noisy. Keep your hand still and try again. | سگنل صاف نہیں تھا۔ ہاتھ نہ ہلائیں اور دوبارہ کوشش کریں۔ | |
| Looking for your fingertip. Cover {}. | آپ کی انگلی تلاش کی جا رہی ہے۔ {} کو ڈھانپیں۔ | |
| the flash and the lens beside it | لائٹ اور اس کے ساتھ والے کیمرے | |
| the whole lens of the back camera | پیچھے والے کیمرے کے پورے لینز | |
| Finger detected. Keep it there and stay still. | انگلی مل گئی۔ اسے وہیں رکھیں اور نہ ہلیں۔ | |
| Your finger is moving. Rest your hand and the phone on a table, lay your fingertip lightly over {} and keep still. | آپ کی انگلی ہل رہی ہے۔ ہاتھ اور فون میز پر رکھیں، انگلی کا سرا {} پر ہلکا سا رکھیں اور نہ ہلائیں۔ | |
| Too dark: your finger is on a lens the app doesn't use, or isn't over the flash. Slide it slowly across the lenses until the bar fills and your fingertip glows red. | اندھیرا ہے: انگلی کسی دوسرے کیمرے پر ہے یا لائٹ پر نہیں ہے۔ انگلی کو کیمروں پر آہستہ آہستہ سرکائیں، جب تک انگلی سرخ نہ چمکے۔ | |
| Too dark. Face a bright lamp or window so light shines through your fingertip. | اندھیرا ہے۔ تیز لیمپ یا کھڑکی کی طرف رخ کریں تاکہ روشنی انگلی سے گزرے۔ | |
| Too bright: light is getting round your fingertip. Cover {} completely, rest your finger lightly (don't press hard) and hold still. | روشنی زیادہ ہے: انگلی کے ارد گرد سے روشنی آ رہی ہے۔ {} کو پوری طرح ڈھانپیں، انگلی ہلکی رکھیں (زور سے نہ دبائیں) اور نہ ہلائیں۔ | |
| No fingertip found. Cover {} with the pad of one finger. | انگلی نہیں ملی۔ ایک انگلی کے نرم حصے سے {} کو ڈھانپیں۔ | |
| This phone's browser can't switch the flash on. Face a lamp or window so light shines through your fingertip. | اس فون کا براؤزر لائٹ نہیں جلا سکتا۔ لیمپ یا کھڑکی کی طرف رخ کریں تاکہ روشنی انگلی سے گزرے۔ | |
| An estimate for your own tracking, not a medical reading. | یہ آپ کے اپنے ریکارڈ کے لیے ایک اندازہ ہے، طبی ریڈنگ نہیں۔ | |
| From the first {} seconds, before your finger came off. | یہ انگلی ہٹنے سے پہلے کے پہلے {} سیکنڈ سے ہے۔ | |
| HRV estimate (RMSSD), heart rate about {} bpm. | HRV کا اندازہ (RMSSD)، دل کی دھڑکن تقریباً {} فی منٹ۔ | |
| RMSSD: how much the gap between heartbeats varies. | RMSSD: دھڑکنوں کے درمیان وقفہ کتنا بدلتا ہے۔ | |
| Higher usually means better recovered. | زیادہ ہونے کا مطلب عموماً بہتر ریکوری ہے۔ | |
| Compare with your own readings. | اپنی ہی پچھلی ریڈنگز سے موازنہ کریں۔ | |
| Not a medical reading. | یہ طبی ریڈنگ نہیں ہے۔ | |
| Try again | دوبارہ کوشش کریں | |
| Heart rate estimate from your fingertip, for your own tracking. | انگلی سے دل کی دھڑکن کا اندازہ، آپ کے اپنے ریکارڈ کے لیے۔ | |
| Heart rate about {} bpm (an estimate). | دل کی دھڑکن تقریباً {} فی منٹ (ایک اندازہ)۔ | |
| HRV not shown: it needs the camera at 60 frames a second, and it ran at {} here, which would make HRV read too high. | HRV نہیں دکھائی گئی: اس کے لیے کیمرے کو ایک سیکنڈ میں 60 تصویریں لینی ہوتی ہیں، یہاں {} لیں، جس سے HRV اصل سے زیادہ آتی۔ | |
| Heart rate is fine at this speed. | اس رفتار پر دل کی دھڑکن ٹھیک پڑھی جاتی ہے۔ | |
| HRV not shown: HRV needs a full minute of steady signal, and this reading had {} seconds. | HRV نہیں دکھائی گئی: اس کے لیے پورے ایک منٹ کا یکساں سگنل چاہیے، اس ریڈنگ میں {} سیکنڈ تھے۔ | |
| HRV not shown: your hand was shaking, which blurs the tiny gaps HRV is made from. | HRV نہیں دکھائی گئی: ہاتھ کانپ رہا تھا، جس سے دھڑکنوں کے چھوٹے وقفے صاف نہیں رہتے۔ | |
| The heart rate is fine. | دل کی دھڑکن ٹھیک پڑھی گئی ہے۔ | |
| HRV not shown: HRV needs a full steady minute. | HRV نہیں دکھائی گئی: اس کے لیے پورا ایک منٹ یکساں سگنل چاہیے۔ | |
| Rest your hand on a table next time. | اگلی بار ہاتھ میز پر رکھیں۔ | |
| HRV not shown: the signal wasn't steady enough for the whole minute. | HRV نہیں دکھائی گئی: پورے منٹ میں سگنل کافی یکساں نہیں تھا۔ | |
| Rest your hand on a table and try again. | ہاتھ میز پر رکھیں اور دوبارہ کوشش کریں۔ | |
| Corrected using {} chest-strap comparisons (camera read {} ms). | سینے والی پٹی سے {} موازنوں کی مدد سے درست کیا گیا (کیمرے کی ریڈنگ {} ms تھی)۔ | |
| Reading quality: good. | ریڈنگ کا معیار: اچھا۔ | |
| Reading quality: fair. | ریڈنگ کا معیار: درمیانہ۔ | |
| Reading quality: poor. | ریڈنگ کا معیار: کمزور۔ | |
| Camera timing noise is about half the reading or more. | کیمرے کے وقت کی غلطی ریڈنگ کے تقریباً آدھے یا اس سے زیادہ کے برابر ہے۔ | |
| Camera timing noise is a large part of this reading. | اس ریڈنگ کا بڑا حصہ کیمرے کے وقت کی غلطی ہے۔ | |
| Camera timing noise is a large part of this reading; filmed at {} frames a second; 100+ times each beat more closely. | اس ریڈنگ کا بڑا حصہ کیمرے کے وقت کی غلطی ہے؛ ایک سیکنڈ میں {} تصویریں لی گئیں؛ 100 یا زیادہ ہوں تو ہر دھڑکن کا وقت بہتر ملتا ہے۔ | |
| Filmed at {} frames a second; 100+ times each beat more closely. | ایک سیکنڈ میں {} تصویریں لی گئیں؛ 100 یا زیادہ ہوں تو ہر دھڑکن کا وقت بہتر ملتا ہے۔ | |
| Use this as a guide. | اسے ایک رہنما اندازہ سمجھیں۔ | |
| Use this as a rough guide only, not a number to track. | اسے صرف موٹا اندازہ سمجھیں، ریکارڈ رکھنے کا عدد نہیں۔ | |
| Rest your hand on a table, keep your fingertip still over the lens and light, and try again. | ہاتھ میز پر رکھیں، انگلی کیمرے اور لائٹ پر بغیر ہلائے رکھیں اور دوبارہ کوشش کریں۔ | |

## Added 27 Dec 2026: live face and scalp scanners

113 lines in `js/ur-cards-dict.js`, under the heading "Live face and scalp scanners". Written by the build helper.
**No native Urdu reader has read them.** Please look first at the three scalp warning signs ("A bald patch or spot",
"Hair suddenly coming out in handfuls", "A sore, burning, red or thickly scaling scalp") and at the spoken directions.
