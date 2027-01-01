// Muhammad's app knowledge: what every part of the app does, where to find it, what it won't do, and the questions
// clients ask about it. js/knowledge.js holds the RULES and their science ("why 20 minutes of cardio?"); this file
// holds the APP ("where do I upload my bloods?", "does the camera save my videos?", "will it cure my PMOS?").
//
// Sources (December 2026): docs/brain-rules.md, docs/bloods-rules.md, docs/cycle-logic.md, docs/weaklinks-rules.md,
// docs/perflab-rules.md, docs/skin-routines-sources.md, docs/codex-review/{ARCHITECTURE,STATUS,MODULES}.md, the module
// headers in js/, and the git log since 2026-11-01. When a feature changes, change its entry here.
//
// How it is used:
//   - offline (js/chatbot.js offlineReply): retrieve(text) → the best FAQ → kbAnswer(id, lang), in Muhammad's voice
//   - online (tools/chat-assistant.mjs → buildPrompt): promptSections(text) → only the 2–3 features that fit this
//     message, so the prompt stays small.
// Rules every answer follows (tests/muhammad-5k.test.mjs checks them): explain what it does and the science, never the
// app's insides (formulas, thresholds, file names); never says the app diagnoses, treats, cures or prevents anything;
// links in data are "patterns", never causes; no promised results or timeframes; British spelling; Roman Urdu uses
// "aap". Pure; no network.

/* Each feature: id, dept, title, where (tab and screen), what, wont (safety limits), keys (phrases that mean it),
   faqs: [{ id, keys, en, roman }]. The first FAQ is the feature overview. */
import { coldThing } from './unwell-words.js';
export const FEATURES = [
  /* ---------------- About the app and Muhammad ---------------- */
  { id: 'app', dept: 'about', title: 'The app and Muhammad', where: 'Tabs: Home, Training, Nutrition, Longevity, Mind (and Cycle for women who track periods). Chat button at the bottom right.',
    what: 'One iPhone app for training with camera form coaching, desi and Gulf food logging, rehab, an athlete lab, cycle tracking, bloods, skin, hair, mind and faith tools, with a human coach (QK) and his AI assistant Muhammad.',
    wont: 'Not released yet; no Android version yet (iPhone first); no Apple Watch app; not a medical device.',
    keys: ['what can i do', 'what does this app do', 'what is this app', 'features', 'app kya karti', 'app mein kya', 'how to use the app', 'guide me', 'samjhao app'],
    faqs: [
      { id: 'app.overview', keys: ['what does this app do', 'what exactly does this app do', 'kis cheez ke liye', 'app kis kaam', 'what is it for', 'what can i do', 'what does the app do', 'what is this app', 'all features', 'app kya kya', 'app mein kya kya', 'app ke bare mein batao', 'tell me about the app', 'how do i use this app', 'kaise use karun', 'overall', 'whole point', 'shred', 'what does the app do', 'what is this app'],
        en: 'Here\'s the tour: Home shows today\'s one next step and your readiness. Training has your plan, the camera that counts reps and checks form, rehab and the athlete lab. Nutrition logs desi food by voice, search or barcode. Longevity has bloods, skin, hair and Fitness Age. Mind has the mood check-in and Sukoon. Tell me your goal and I\'ll show you where to start.',
        roman: 'Short tour: Home par aaj ka ek next step aur readiness hai. Training mein plan, camera jo reps ginta aur form check karta hai, rehab aur athlete lab. Nutrition mein desi khana voice, search ya barcode se log hota hai. Longevity mein bloods, skin, hair aur Fitness Age. Mind mein mood check-in aur Sukoon. Apna goal batayein, main bataunga kahan se shuru karein.' },
      { id: 'app.who', keys: ['are you a real person', 'are you human', 'are you a bot', 'are you ai', 'who are you', 'kya aap insaan', 'aap bot ho', 'are you qk', 'is this qk', 'who is muhammad', 'aap kaun', 'bot', 'talking to a bot', 'an ai', 'is this ai', 'chatting with', 'real person', 'insaan', 'real coach', 'human or', 'actual human', 'a bot'],
        en: 'I\'m Muhammad, QK\'s AI assistant, not a person. I answer straight away, and QK reads every chat and steps in himself whenever it needs him.',
        roman: 'Main Muhammad hoon, QK ka AI assistant, insaan nahi. Main foran jawab deta hoon, aur QK har chat parhte hain aur zaroorat ho to khud reply karte hain.' },
      { id: 'app.android', keys: ['android', 'samsung', 'play store', 'google play', 'android version', 'android phone'],
        en: 'It\'s iPhone first. An Android version is built but on hold until the iPhone app is finished, so it isn\'t available yet.',
        roman: 'Abhi yeh iPhone ke liye hai. Android version bana hua hai lekin hold par hai jab tak iPhone app mukammal na ho, is liye abhi available nahi.' },
      { id: 'app.watch', keys: ['apple watch', 'watch app', 'smartwatch', 'garmin app', 'whoop', 'oura', 'fitbit', 'wearable'],
        en: 'There\'s no Apple Watch app yet. The app reads Apple Health instead, so a Watch, WHOOP, Oura, Garmin or Fitbit that writes to Apple Health feeds your sleep, HRV, resting heart rate and steps in by themselves.',
        roman: 'Abhi Apple Watch app nahi hai. App Apple Health parhti hai, to Watch, WHOOP, Oura, Garmin ya Fitbit jo Apple Health mein likhe, us se neend, HRV, resting heart rate aur steps khud aa jate hain.' },
      { id: 'app.release', keys: ['app store', 'when launch', 'released', 'download link', 'kab launch', 'is it live', 'beta', 'name of the app', 'app ka naam', 'rename', 'out yet', 'everyone', 'public', 'app store'],
        en: 'It isn\'t on the App Store yet: it\'s still being built and tested, and it will get a new name before launch. QK will share the news when it\'s out.',
        roman: 'Abhi yeh App Store par nahi hai: abhi ban rahi hai aur test ho rahi hai, aur launch se pehle naya naam milega. Jab aayegi to QK khud batayenge.' },
      { id: 'app.language', keys: ['urdu mein jawab', 'jawab urdu mein', 'reply in urdu', 'answer in urdu', 'urdu', 'arabic', 'language', 'zuban', 'roman urdu', 'hindi', 'pashto', 'punjabi', 'speak urdu', 'talk to you in', 'in arabic', 'speak arabic'],
        en: 'Write to me in English, Roman Urdu, Urdu, Arabic or your own language and I\'ll reply the same way. The screens are in English for now.',
        roman: 'Mujh se English, Roman Urdu, Urdu, Arabic ya apni zuban mein baat karein, main usi mein jawab dunga. Screens abhi English mein hain.' },
    ] },

  /* ---------------- Training ---------------- */
  { id: 'training', dept: 'training', title: 'Training plan and logging', where: 'Training tab: today\'s session, Exercise library, More. Home shows the next step.',
    what: 'A plan built for your goal (gym or home, strength or Pilates, sport and position for athletes), with sets, reps and weight. You log each set; weight goes up when you hit your reps cleanly; a lighter week now and then. Personal bests are flagged. Rest timer shows on the lock screen and Dynamic Island.',
    wont: 'Exercise videos for the common lifts only; the rest have written cues. No Apple Watch app. Pain changes the plan only through rehab or QK.',
    keys: ['workout', 'training plan', 'program', 'programme', 'session', 'gym plan', 'exercise plan', 'warzish', 'workout plan'],
    faqs: [
      { id: 'train.plan', keys: ['training plan', 'my workout', 'workout plan', 'gym plan', 'where is my workout', 'today workout', 'aaj ka workout', 'workout kahan', 'how do i start training', 'start a workout', 'training tab'],
        en: 'Open Training: today\'s session is already planned for your goal, with the sets, reps and weight for each exercise. Tap Start, log each set as you go, and the app picks the next weight from how those reps went.',
        roman: 'Training kholein: aaj ka session aap ke goal ke liye pehle se plan hai, har exercise ke sets, reps aur weight ke saath. Start dabayein, har set log karein, aur app agla weight in reps se khud chunti hai.' },
      { id: 'train.progress', keys: ['increase weight', 'add weight', 'next weight', 'when to go heavier', 'weight kab barhaun', 'weight barhana', 'progressive overload', 'progression', 'how heavy', 'weights go up', 'increase weight', 'add weight', 'go heavier', 'more weight'],
        en: 'You add weight once you hit all your reps cleanly. If progress stalls, the way you train changes instead of just piling on more weight. Clean reps first, then load: that\'s how strength keeps climbing and joints stay happy.',
        roman: 'Jab saare reps saaf form ke saath ho jayein tab weight barhta hai. Agar progress ruk jaye to training ka tareeqa badalta hai, sirf weight nahi. Pehle saaf reps, phir weight: isi se strength barhti hai aur joints theek rehte hain.' },
      { id: 'train.home', keys: ['home workout', 'no gym', 'ghar par', 'ghar pe workout', 'without equipment', 'pilates', 'dumbbells only', 'change program', 'change my program', 'program badlo'],
        en: 'At sign-up you pick gym or home, strength or Pilates, and the plan is built around that. To change it, update your goal or set-up in Training; the plan rebuilds and refreshes each month.',
        roman: 'Sign-up par gym ya ghar, strength ya Pilates chuna jata hai, aur plan usi par banta hai. Badalna ho to Training mein goal ya set-up update karein; plan dobara banta hai aur har mahine refresh hota hai.' },
      { id: 'train.deload', keys: ['deload', 'light week', 'lighter week', 'fewer sets', 'halka hafta', 'why less sets'],
        en: 'A lighter week now and then lets your body absorb the hard work: same weights, fewer sets. Fatigue drops and the fitness you built shows up. A full week off can cost strength; a lighter week keeps it.',
        roman: 'Kabhi kabhi halka hafta jism ko mehnat jazb karne deta hai: same weight, kam sets. Thakan kam hoti hai aur fitness nazar aati hai. Poora hafta chhutti se strength ghat sakti hai; halka hafta usay bachata hai.' },
      { id: 'train.rest', keys: ['rest timer', 'rest between sets', 'lock screen timer', 'dynamic island', 'kitna rest'],
        en: 'The rest timer starts when you log a set, and it shows on your lock screen and the Dynamic Island so you can put the phone down.',
        roman: 'Set log karte hi rest timer chal jata hai, aur lock screen aur Dynamic Island par dikhta hai, to phone rakh dijiye, timer chalta rahega.' },
      { id: 'train.cardio', keys: ['run after lifting', 'run before lifting', 'cardio before or after', 'running after weights', 'lifting or running first', 'cardio', 'cardio after weights', 'treadmill', 'incline walk', 'cardio kitna', 'cardio kill gains', 'fat loss cardio'],
        en: 'Easy cardio after weights helps fat loss and heart health without hurting muscle growth: about 20 minutes when the goal is fat loss, about 10 when it\'s building muscle. An incline walk or bike interferes least with your lifting.',
        roman: 'Weights ke baad halka cardio fat loss aur dil ke liye acha hai aur muscle ko nuqsaan nahi deta: fat loss ke liye taqreeban 20 minute, muscle ke liye taqreeban 10. Incline walk ya cycle lifting ko sab se kam asar karti hai.' },
      { id: 'train.missed', keys: ['missed workout', 'missed a week', 'skipped', 'days off', 'miss ho gaya', 'chhut gaya', 'reminder', 'training reminder', 'remind me to train'],
        en: 'No stress: just do the next session in your plan, no making up. Set training reminders in Training (they go into your calendar, so they work with the app closed), and after days off the app gives you a way back with a lighter start.',
        roman: 'Koi tension nahi: plan ka agla session kar lijiye, purana poora karne ki zaroorat nahi. Training mein reminders lagayein (calendar mein jate hain, app band ho tab bhi kaam karte hain), aur chhutti ke baad app halka shuru karwati hai.' },
      { id: 'train.library', keys: ['exercise library', 'how to do', 'exercise video', 'videos', 'demo video', 'tutorial', 'form tips', 'how do i do'],
        en: 'The Exercise library in Training has every exercise with written cues. The common lifts have a short video too. You can also use the camera: stand side-on and it tells you when your form slips.',
        roman: 'Training mein Exercise library har exercise ke likhe hue cues ke saath hai. Aam lifts ki choti video bhi hai. Camera bhi use kar sakte hain: side se khare ho jayein, form ghalat ho to camera bata deta hai.' },
      { id: 'train.pb', keys: ['personal best', 'pb', 'pr', 'record', 'bests'],
        en: 'When a set beats everything before it on that exercise, it\'s flagged as a personal best, worked out from your own log.',
        roman: 'Jab koi set us exercise ke har pichle set se behtar ho, woh personal best ke tor par dikhaya jata hai, aap ke apne log se.' },
      { id: 'train.athlete', keys: ['athlete', 'sport', 'cricket', 'football', 'match day', 'season plan', 'position', 'in season', 'off season', 'md-1', 'padel', 'tennis', 'mma'],
        en: 'Athletes pick their sport and position, and the season is planned around it: heavy work far from the match, fast work closer. MD-4 is the heavy day, MD-1 a short primer. The Athlete Combine in Training tests jumps, sprints and more so the plan targets your gaps.',
        roman: 'Athletes apna sport aur position chunte hain, aur season usi ke gird plan hota hai: match se door bhari training, qareeb tez. MD-4 heavy din, MD-1 chhota primer. Training mein Athlete Combine jumps, sprints waghera test karta hai taake plan aap ki kamzori par kaam kare.' },
      { id: 'train.sprintmuscles', keys: ['sprint faster', 'run faster', 'top speed', 'hip flexor', 'hip flexors', 'psoas march', 'calf raises for speed', 'muscles for sprinting', 'which muscles for speed', 'tez bhagna', 'speed barhani', 'speed kaise barhayen', 'arm swing'],
        en: 'Good question, and it\'s a fun one. Speeding up to a fast stride is mostly your calves pushing the ground harder for longer steps. At full sprint your hip muscles take over, mainly the hip flexors, swinging the legs through faster. So sprint and speed plans add calf raises, hip-flexor work like banded knee drives or psoas marches, and inner-thigh work like the Copenhagen plank. Arms mostly keep you balanced. Build them steadily and you\'ll feel the difference in your stride.',
        roman: 'Acha sawal hai. Tez stride tak speed zyada tar calves se aati hai: woh zameen ko zor se dhakelte hain aur qadam lamba hota hai. Full sprint par hip ke muscles, khaas tor par hip flexors, tangon ko tezi se aage le jate hain. Is liye sprint aur speed plans mein calf raises, hip-flexor kaam (band ke saath knee drive ya psoas march) aur andar ki ran ka kaam (Copenhagen plank) shamil hai. Baazu zyada tar balance rakhte hain. Aahista aahista barhaiye, stride mein farq mehsoos hoga.' },
      { id: 'train.running', keys: ['running', 'run plan', '5k', 'marathon', 'hyrox', 'gps', 'record a run', 'hybrid', 'running plan', 'sprint', 'marathon', '5k', '10k', 'running plan', 'half marathon'],
        en: 'Running plans go from a first 5K to the marathon, plus Hyrox-style and sprint plans, with GPS run recording. Hybrid athletes get running and gym (or sport) in one week. Most runs are easy, and runs are private by default with privacy zones.',
        roman: 'Running plans pehle 5K se marathon tak hain, Hyrox-style aur sprint plans bhi, GPS run recording ke saath. Hybrid athletes ko ek hafte mein running aur gym (ya sport) milta hai. Zyada runs halki hoti hain, aur runs default private hain, privacy zones ke saath.' },
    ] },

  /* ---------------- Nutrition ---------------- */
  { id: 'nutrition', dept: 'nutrition', title: 'Nutrition targets, check-ins and diet plans', where: 'Nutrition tab (the Food page): what\'s left today, log food, diet plan, weekly check-in, My supplements.',
    what: 'Calories estimated from weight, height, age and activity; protein about 1.6–2.2 g per kg; a weekly check-in reads the weight trend and suggests a change (often more steps instead of less food); diet plans with exact amounts from the foods you like.',
    wont: 'Never sets calories so low you would lose muscle or energy; no calorie deficit under 18, if underweight, pregnant or breastfeeding.',
    keys: ['calories', 'protein', 'diet', 'macros', 'food log', 'nutrition', 'khana', 'meal plan', 'check-in'],
    faqs: [
      { id: 'food.targets', keys: ['my calories', 'calorie target', 'how many calories', 'kitni calories', 'how are my calories calculated', 'tdee', 'maintenance', 'macros', 'calories kaise'],
        en: 'Your calories are estimated from your weight, height, age and how active you are, and the Nutrition tab shows what\'s left today. Then your own weigh-ins fine-tune it, because every body burns a little differently.',
        roman: 'Aap ki calories aap ke weight, qad, umar aur activity se andaza lagai jati hain, aur Nutrition tab mein dikhta hai aaj kitna bacha hai. Phir aap ke weigh-ins isay theek karte hain, kyun ke har jism ki zaroorat thori mukhtalif hoti hai.' },
      { id: 'food.protein', keys: ['how much protein', 'protein target', 'protein kitna', 'protein per kg', 'protein zyada', 'protein sources', 'protein kahan se'],
        en: 'Research points to about 1.6–2.2 g of protein per kg a day for the most muscle from training, and your target sits in that range. Spread it over 3–4 meals: eggs, chicken, daal, yoghurt, and a shake on busy days.',
        roman: 'Research ke mutabiq training ke saath rozana har kg body weight par taqreeban 1.6–2.2 g protein muscle ke liye sab se behtar hai, aur aap ka target isi range mein hai. Isay 3–4 khanon mein baant lijiye: ande, chicken, daal, dahi, aur busy din par shake.' },
      { id: 'food.log', keys: ['log food', 'log my food', 'how to log', 'add food', 'khana log', 'track food', 'food kaise log', 'log a meal', 'barcode', 'scan', 'add breakfast', 'add lunch', 'add dinner', 'quickest way to log', 'log a meal'],
        en: 'Open Nutrition and either tap the mic and say what you ate ("do roti aur daal"), search for the dish, or scan a barcode for packaged food. Nothing is added until you tap Log it.',
        roman: 'Nutrition kholein aur ya to mic dabayein aur bolein kya khaya ("do roti aur daal"), dish search karein, ya packet wale khane ka barcode scan karein. Jab tak Log it na dabayein kuch add nahi hota.' },
      { id: 'food.photo', keys: ['photo of my plate', 'snap a photo', 'picture of my plate', 'photo of food', 'food photo', 'picture of meal', 'camera food', 'photo se log', 'snap my meal', 'take a picture'],
        en: 'Food photo logging needs the server, which is switched off for now, and it\'s for adults who agree to it, with an off switch. Voice, search and barcode work on the phone for everyone.',
        roman: 'Photo se khana log karne ke liye server chahiye jo abhi band hai, aur yeh sirf adults ke liye hai jo ijazat dein, off switch ke saath. Voice, search aur barcode phone par sab ke liye chalte hain.' },
      { id: 'food.checkin', keys: ['weekly check-in', 'check in', 'weigh in', 'weigh-in', 'how often weigh', 'weight kab', 'calories changed', 'calories dropped', 'target changed', 'calories kam'],
        en: 'Weigh in once or twice a week in the morning. The weekly check-in reads your weight trend, not one day\'s swing, and when it offers a change you can often pick more steps instead of less food. After a change it waits two weeks before suggesting another.',
        roman: 'Hafte mein ek ya do dafa subah weigh-in karein. Weekly check-in aap ka weight trend parhta hai, ek din ka farq nahi, aur jab change offer kare to aksar kam khane ki jagah zyada steps bhi chune ja sakte hain. Change ke baad do hafte intezar karta hai.' },
      { id: 'food.dietplan', keys: ['diet plan', 'meal plan', 'make me a diet', 'diet plan banao', 'what should i eat', 'kya khaun', 'plan my meals'],
        en: 'Tell me or QK what you like to eat, by voice or typing ("desi food, paratha and eggs in the morning"), and your diet plan gives every food an exact amount, like 200 g chicken and 2 roti, so the day lands on your targets. It\'s in Nutrition.',
        roman: 'Mujhe ya QK ko batayein aap ko kya khana pasand hai, bol kar ya likh kar ("desi khana, subah paratha aur ande"), aur diet plan har cheez ki exact miqdar deta hai, jaise 200 g chicken aur 2 roti, taake din target par pohanche. Yeh Nutrition mein hai.' },
      { id: 'food.desi', keys: ['roti', 'chawal', 'rice', 'can i eat roti', 'desi food', 'paratha', 'biryani allowed', 'can i eat', 'sweets', 'mithai', 'cheat meal', 'junk food', 'makes you fat', 'roti makes', 'mota', 'all carbs', 'no rice', 'carbs'],
        en: 'Desi food is normal food here: roti, daal, chawal and chai all fit. What matters is the day\'s total and getting protein in every meal, so log it honestly and adjust the portion, not the culture.',
        roman: 'Yahan desi khana normal khana hai: roti, daal, chawal aur chai sab fit hote hain. Asal cheez din ka total aur har khane mein protein hai, to imandari se log karein aur portion adjust karein, khana chhorne ki zaroorat nahi.' },
      { id: 'food.eatout', keys: ['eating out', 'weekend', 'wedding', 'shaadi', 'dawat', 'restaurant', 'party', 'friday', 'eid food'],
        en: 'Weekends and dawats are planned for, not punished: on Friday evening the app asks about your weekend and fits the meal in. Over 2,000 Pakistani and UAE restaurants are in the food search too.',
        roman: 'Weekend aur dawat ki planning hoti hai, saza nahi: Friday shaam app weekend ka poochti hai aur khana fit kar deti hai. 2,000 se zyada Pakistani aur UAE restaurants bhi food search mein hain.' },
      { id: 'food.dietbreak', keys: ['diet break', 'refeed', 'maintenance break', 'break from diet', 'diet se break'],
        en: 'After a long diet, a couple of weeks at maintenance can make it easier to keep going. Research hasn\'t shown it speeds up fat loss, but it helps many people stay consistent. The scale may rise a little from water during the break.',
        roman: 'Lambi diet ke baad do hafte maintenance par rehne se diet jaari rakhna asaan ho sakta hai. Research ne yeh nahi dikhaya ke is se fat tez ghatti hai, lekin consistency mein madad karta hai. Break mein paani ki wajah se weight thora barh sakta hai.' },
      { id: 'food.goalweight', keys: ['change my target weight', 'change target weight', 'change my goal weight', 'new target weight', 'edit goal weight', 'goal weight', 'lose weight fast', 'weight goal', 'target weight', 'by date', 'how fast can i lose', 'jaldi weight kam', 'lose 10 kg'],
        en: 'You can set a weight goal with a date, and the app tells you honestly what that pace is likely to cost you in energy, hunger and muscle. It won\'t set your food below a safe level, and a steady pace keeps more of the loss as fat.',
        roman: 'Date ke saath weight goal rakh lijiye, aur app imandari se batati hai ke us raftar se energy, bhook aur muscle par kya asar ho sakta hai. Khana mehfooz had se kam nahi karti, aur aahista aahista kam karne se zyada tar fat hi kam hota hai.' },
      { id: 'food.water', keys: ['water', 'paani', 'hydration', 'how much water', 'kitna paani', 'electrolytes', 'salts', 'sweat test'],
        en: 'Tap the water button each time you finish a glass. Around training, the app tells you what to drink, when salts are needed at all, and there\'s a simple sweat test for long or hot sessions.',
        roman: 'Har glass ke baad water button dabayein. Training ke aas paas app batati hai kya peena hai, salts kab chahiye, aur lambe ya garam sessions ke liye ek simple sweat test hai.' },
      { id: 'food.daytags', keys: ['labels on my days', 'day labels', 'tags on my days', 'what do the labels mean', 'day tags', 'tags', 'late dinner', 'chai after 6', 'patterns in my food', 'tag my day'],
        en: 'Day tags let you mark a day with a tap: late dinner, dawat, chai after 6pm and more. Over time the app shows patterns in your own days, patterns rather than causes.',
        roman: 'Day tags se ek tap mein din mark karein: late dinner, dawat, 6 baje ke baad chai waghera. Waqt ke saath app aap ke apne dinon mein patterns dikhati hai: sirf patterns, wajah nahi.' },
    ] },

  /* ---------------- Pakistani food database ---------------- */
  { id: 'pkfood', dept: 'pkfood', title: 'Pakistani and Gulf food database', where: 'Nutrition tab → search, voice or barcode.',
    what: 'Built-in desi and Gulf dish models, 308 Pakistani regional dishes from six regions, the Indian Food Composition Tables, 2,000+ restaurants and places across Lahore, Karachi, Islamabad, Rawalpindi, Peshawar and the UAE, and Open Food Facts barcodes for brands like Shan and Nestlé.',
    wont: 'Calories are estimates; portions vary. A dish that isn\'t found is never guessed: type or search.',
    keys: ['pakistani food', 'desi dishes', 'food database', 'nihari', 'haleem', 'sajji', 'karahi', 'restaurant', 'menu', 'shan masala'],
    faqs: [
      { id: 'pk.coverage', keys: ['does it know nihari', 'know haleem', 'know desi food', 'pakistani food', 'is nihari there', 'does it have', 'food database', 'desi dishes', 'regional dishes', 'sindhi', 'balochi', 'pashtun food', 'kpk food', 'gulf food', 'emirati', 'haleem', 'sajji', 'nihari', 'karahi', 'paye', 'saag'],
        en: 'Yes: the food list has desi and Gulf dishes built in, including 308 Pakistani regional dishes from six regions (nihari, haleem, sajji, saag, paye and more), plus 2,000+ restaurants in Pakistan and the UAE and barcodes for packaged brands.',
        roman: 'Ji haan: food list mein desi aur Gulf dishes hain, jin mein chhe regions ki 308 Pakistani regional dishes (nihari, haleem, sajji, saag, paye waghera), 2,000 se zyada Pakistan aur UAE ke restaurants, aur packet wale brands ke barcodes shamil hain.' },
      { id: 'pk.missing', keys: ['not found', 'dish missing', 'cant find', 'nahi mil raha', 'add a dish', 'add a restaurant', 'add a place', 'my restaurant', 'menu photo', 'dhaba', 'local dhaba', 'add my'],
        en: 'If a dish isn\'t found, type or search a close match and adjust the amount. You can add a place, and a photo of a whole menu can go to QK to approve for everyone, with a "Verified by the restaurant" badge when a restaurant confirms it.',
        roman: 'Agar dish na mile to milti julti search karein aur miqdar adjust karein. Nayi jagah bhi add ki ja sakti hai, aur poore menu ki photo QK approve kar ke sab ke liye laga sakte hain; restaurant confirm kare to "Verified by the restaurant" badge milta hai.' },
      { id: 'pk.oil', keys: ['oil', 'ghee', 'teaspoon oil', 'cooked in oil', 'kam oil', 'tel', 'chamach ghee', 'salan', 'curry', 'counted', 'cooked with', 'banaya'],
        en: 'Say the oil with the dish, like "omelette, 1 teaspoon oil mein", and it replaces the recipe\'s usual oil instead of adding more. Oil on its own, like "1 tablespoon oil", is logged as oil.',
        roman: 'Dish ke saath oil bolein, jaise "omelette, 1 teaspoon oil mein", to recipe ka oil badal jata hai, alag se nahi judta. Sirf oil, jaise "1 tablespoon oil", oil ke tor par log hota hai.' },
      { id: 'pk.accuracy', keys: ['numbers for desi dishes', 'desi dishes exact', 'are the numbers exact', 'how exact are the calories', 'calories accurate', 'how correct are calories', 'calories sahi', 'kitni theek', 'dish calories', 'dish ki calories', 'calorie estimate', 'portion size', 'katori', 'weigh my food', 'grams'],
        en: 'Dish calories are estimates, because recipes and portions vary from home to home. If you weigh a meal once ("I weighed it: 260 g"), the app learns your usual portions for that kind of food.',
        roman: 'Dish ki calories andaza hain, kyun ke har ghar ki recipe aur portion mukhtalif hota hai. Agar ek dafa khana tol lein ("maine tola: 260 g"), app us qisam ke khane ke aap ke portion seekh leti hai.' },
    ] },

  /* ---------------- Voice logging ---------------- */
  { id: 'voice', dept: 'voice', title: 'Voice food logging and talking to Muhammad', where: 'Nutrition tab → mic. Chat button: tap to type, hold to talk.',
    what: 'Say a meal in English or Roman Urdu; the iPhone listens in Hindi letters and the app turns them into Roman Urdu dish names. Each food is Sure, Did you mean, or Not caught; nothing is logged until Log it. Corrections and removals by voice. Cloud help only when unsure, words not audio, adults only with consent.',
    wont: 'Never logs a food it isn\'t sure about. No iPhone listens in Urdu directly.',
    keys: ['voice', 'mic', 'speak', 'bol kar', 'talk', 'dictate', 'voice log'],
    faqs: [
      { id: 'voice.how', keys: ['voice', 'log by voice', 'bol kar', 'mic', 'speak my meal', 'voice logging', 'talk to log', 'awaz se', 'say what i ate', 'just say', 'what i ate'],
        en: 'Open Nutrition, tap the mic and say what you ate, like "2 roti, chicken karahi aur chai". Each food comes back with a tick when it\'s sure, a "Did you mean" when it isn\'t, or "Not caught". Nothing is logged until you tap Log it.',
        roman: 'Nutrition kholein, mic dabayein aur bolein kya khaya, jaise "2 roti, chicken karahi aur chai". Jo pakka ho us par tick aata hai, shak ho to "Did you mean", warna "Not caught". Jab tak Log it na dabayein kuch log nahi hota.' },
      { id: 'voice.urdu', keys: ['urdu voice', 'hindi letters', 'wrong language', 'urdu mein bolun', 'voice in urdu', 'misheard', 'wrong food', 'galat khana', 'understand urdu', 'does not understand', 'nahi samajhta', 'wrong food from my voice', 'logged the wrong food', 'hear hindi', 'hears hindi'],
        en: 'No iPhone listens in Urdu, so the app listens in Hindi and turns the letters into Roman Urdu dish names. It knows common mishearings (nihari, haleem, sajji) and never logs a food it isn\'t sure about: it asks "Did you mean" instead.',
        roman: 'Koi iPhone Urdu mein nahi sunta, is liye app Hindi mein sunti hai aur harf Roman Urdu dish names mein badal deti hai. Aam ghalat sunne wale lafz (nihari, haleem, sajji) janti hai, aur jo pakka na ho log nahi karti: "Did you mean" poochti hai.' },
      { id: 'voice.fix', keys: ['remove food', 'remove something', 'logged by voice', 'take out', 'hata do', 'hataun', 'undo food', 'correct my log', 'wrong item', 'galat item', 'i didnt eat', 'nahi khaya', 'meant chicken', 'beef keema', 'lassi'],
        en: 'Just say it: "take out the sweet lassi" or "beef keema nahi, chicken keema" and the app removes the wrong one and adds the right one.',
        roman: 'Bas bol dein: "sweet lassi hata do" ya "beef keema nahi, chicken keema", app ghalat wala nikal kar sahi wala daal deti hai.' },
      { id: 'voice.cloud', keys: ['voice ai', 'send my voice', 'audio sent', 'audio', 'is my voice recorded', 'voice recorded', 'awaz record', 'voice notes', 'who hears', 'claude voice', 'cloud voice', 'server', 'go to a server', 'my audio'],
        en: 'Voice is read on the phone first. Only when it\'s unsure, and only for adults who agreed, the words (never the audio) can go to the server for help, with an off switch.',
        roman: 'Awaz pehle phone par hi samjhi jati hai. Sirf jab shak ho, aur sirf un adults ke liye jo ijazat dein, alfaaz (audio kabhi nahi) server ko madad ke liye ja sakte hain, off switch ke saath.' },
      { id: 'voice.chat', keys: ['talk to muhammad', 'voice chat', 'hold to talk', 'read aloud', 'speak reply', 'awaz mein jawab', 'instead of typing', 'typing', 'talk to you', 'baat ho sakti', 'bol kar baat'],
        en: 'Tap the chat button to type, or hold it to talk. My replies can be read aloud in your language.',
        roman: 'Chat button dabayein likhne ke liye, ya daba kar rakhein bolne ke liye. Mere jawab aap ki zuban mein parh kar sunaye ja sakte hain.' },
    ] },

  /* ---------------- Camera, form checks, ARKit ---------------- */
  { id: 'camera', dept: 'camera', title: 'Camera form checks and ARKit live 3D', where: 'Training → start an exercise (camera), Test how you move, Check how you stand. Settings → Use standard tracking.',
    what: 'On-device pose tracking counts reps and gives a cue when form slips; side-on works best. On supported iPhones, standing full-body lifts, jumps and sprints use Apple ARKit live 3D (rear camera; LiDAR on Pro phones), falling back to standard tracking. Weak links: a pattern seen on repeated sets adds correctives with Undo.',
    wont: 'Not validated against lab equipment or on real people yet; angles are "about"; front-view angles are rough; not a diagnosis. Video never leaves the phone.',
    keys: ['camera', 'form check', 'rep counting', 'arkit', '3d', 'lidar', 'posture'],
    faqs: [
      { id: 'cam.how', keys: ['camera', 'form check', 'how to use camera', 'rep counter', 'count my reps', 'camera kaise', 'phone kahan rakhun', 'where to put phone', 'camera angle', 'side on', 'phone placement', 'filming', 'record my', 'where to put my phone', 'camera angle', 'film my'],
        en: 'Start an exercise in Training and stand the phone so it sees your whole body, side-on for most lifts, in good light. Stand still for a second so it maps you first, then go: it counts reps and only speaks up when your form slips.',
        roman: 'Training mein exercise shuru karein aur phone aise rakhein ke poora jism nazar aaye, zyada lifts ke liye side se, achi roshni mein. Ek second khare rahein taake pehle aap ko map kare, phir shuru: reps ginta hai aur sirf form ghalat ho to bolta hai.' },
      { id: 'cam.accuracy', keys: ['camera accurate', 'how accurate', 'accurate', 'is the camera right', 'validated', 'accuracy', 'wrong count', 'miscount', 'miscounted', 'angle wrong', 'trust the camera', 'knee angle', 'bharosa', 'kitna sahi', 'galat gine', 'exact'],
        en: 'Phone cameras count reps well in research, and side-on hip and knee angles are the most reliable; front-view angles are rough, so take those as a heads-up. The app\'s camera hasn\'t been tested against lab equipment or on real people yet, so every angle is "about".',
        roman: 'Research mein phone camera reps achi tarah ginta hai, aur side se hip aur knee angles sab se behtar hain; samne se angles mote andaze hain. App ka camera abhi lab equipment ya asal logon par test nahi hua, is liye har angle "taqreeban" hai.' },
      { id: 'cam.privacy', keys: ['footage leave my phone', 'camera footage', 'video leave my phone', 'leave my phone', 'video saved', 'is my video uploaded', 'camera privacy', 'does it record me', 'video kahan jati', 'who sees my video', 'videos go', 'videos to qk', 'my videos', 'uploads everything', 'camera uploads', 'upload my videos', 'lifting videos', 'saved videos', 'recordings saved'],
        en: 'The camera tracking runs on your phone, and the video never leaves it. The only time a video is sent is if you choose Performance Lab or server 3D analysis yourself, and the server deletes it after reading.',
        roman: 'Camera tracking aap ke phone par chalti hai, aur video phone se bahar nahi jati. Sirf tab bheji jati hai jab aap khud Performance Lab ya server 3D chunein, aur server parh kar delete kar deta hai.' },
      { id: 'cam.arkit', keys: ['arkit', '3d tracking', 'live 3d', 'lidar', 'apple 3d', 'which phones', 'standard tracking', 'iphone 12', 'iphone support'],
        en: 'On iPhones that support it (A12 chip or newer, rear camera), standing full-body lifts, jumps and sprints open in Apple ARKit live 3D; Pro phones also use LiDAR for leg length. If ARKit loses you, it carries on with standard tracking, and Settings has a "Use standard tracking" switch.',
        roman: 'Jo iPhones support karte hain (A12 chip ya naya, peeche wala camera), un par khare full-body lifts, jumps aur sprints Apple ARKit live 3D mein khulte hain; Pro phones LiDAR se leg length bhi lete hain. ARKit aap ko kho de to standard tracking chalti rehti hai, aur Settings mein "Use standard tracking" switch hai.' },
      { id: 'cam.squat', keys: ['rep counter', 'misses my squats', 'reps not counted', 'counting my reps', 'rep count wrong', 'squat depth', 'not counted', 'rep not counting', 'parallel', 'shallow squat', 'squat count nahi', 'not count', 'squat not', 'squt'],
        en: 'A squat counts at about thigh-parallel, roughly 90° at the knee or deeper. Shallower reps are shown as not counted, so you can see why.',
        roman: 'Squat taqreeban ran zameen ke barabar, yani ghutne par 90° ya gehra, ho to ginta hai. Is se kam reps "not counted" dikhte hain taake wajah samajh aaye.' },
      { id: 'cam.weaklinks', keys: ['extra exercises', 'add extra exercises', 'after scanning me', 'after the scan', 'added after scan', 'weak link', 'corrective', 'added exercises', 'why was this added', 'dead bug added', 'knees inward', 'pelvic tilt', 'we noticed', 'correctives'],
        en: 'When the camera sees the same pattern across a few sets (say, knees moving inwards), correctives are added to your plan from the next session, at most 3, with Undo and Not now. It re-checks after 3–4 weeks and takes them out once the pattern is gone. It\'s a pattern, not a diagnosis.',
        roman: 'Jab camera kai sets mein ek hi pattern dekhe (jaise ghutne andar jana), agle session se plan mein correctives judte hain, zyada se zyada 3, Undo aur Not now ke saath. 3–4 hafte baad dobara check hota hai aur pattern khatam ho to nikal jate hain. Yeh pattern hai, diagnosis nahi.' },
      { id: 'cam.posture', keys: ['how i stand', 'look at my posture', 'check how i stand', 'posture check', 'check how i stand', 'rounded shoulders', 'uneven shoulders', 'posture photo', 'body scan'],
        en: 'Check how you stand (in Training) takes a standing photo and turns what it sees into a few minutes of daily exercises. It\'s a training guide, not a diagnosis, and posture changes through the day.',
        roman: 'Check how you stand (Training mein) khare hone ki photo leta hai aur roz ki chand minute ki exercises bana deta hai. Yeh training guide hai, diagnosis nahi, aur posture din bhar badalta hai.' },
      { id: 'cam.backcurve', keys: ['lordosis', 'kyphosis', 'flat back', 'sway back', 'swayback', 'pelvic tilt', 'anterior pelvic tilt', 'posterior pelvic tilt', 'butt wink', 'hunchback', 'curved back'],
        en: 'The side photo in Check how you stand reads the outline of your back for an upper-back curve (kyphosis pattern), a lower-back curve (lordosis pattern), a flat back or a sway-back, and suggests a few exercises. Clothes change the outline, so it is a guide. You can also tap your front hip bone and back dimple to see your pelvic tilt: most pain-free adults tilt forward a little, and studies find posture on its own doesn\'t predict back pain. Butt wink (the lower back rounding at the bottom of a squat) is spotted by the iPhone 3D camera and adds a few correctives to your plan.',
        roman: 'Check how you stand ki side photo aap ki kamar ki outline se upper back ka curve (kyphosis pattern), lower back ka curve (lordosis pattern), flat back ya sway-back dekhti hai aur chand exercises batati hai. Kapre outline badal dete hain, is liye yeh guide hai. Aap aage wali hip ki haddi aur peeche ka dimple tap kar ke pelvic tilt bhi dekh sakte hain: zyada tar log jinhein dard nahi hota thora aage tilt karte hain, aur research ke mutabiq sirf posture se kamar dard ka andaza nahi hota. Butt wink (squat ke neeche kamar ka gol hona) iPhone ka 3D camera pakarta hai aur plan mein chand correctives daal deta hai.' },
      { id: 'cam.pulse', keys: ['pulse', 'heart rate camera', 'finger on camera', 'body check', 'hrv camera', 'measure heart rate', 'dil ki dharkan', 'dharkan', 'finger pulse'],
        en: 'The body check reads your pulse from a fingertip on the camera. It\'s an estimate, usually within a few beats at rest, and it doesn\'t check for heart conditions.',
        roman: 'Body check camera par ungli rakh kar pulse parhta hai. Yeh andaza hai, aaram mein aksar chand beats ke farq se, aur dil ki bimari check nahi karta.' },
    ] },

  /* ---------------- Performance Lab ---------------- */
  { id: 'perflab', dept: 'perflab', title: 'Performance Lab, 3D Lab and Athlete Combine', where: 'Training → Performance Lab · club test; 3D Lab · athletes; Athlete Combine.',
    what: 'Film one side-on video; the server (SAM 3D Body with OpenSim) works out joint angles; the app drafts 3–5 findings, a corrective programme and a retest date; the coach checks it and taps Approve & send. Under-18s allowed with a named parent\'s consent. The video is sent once and deleted after reading.',
    wont: 'Coaching and screening estimates from one camera, not a diagnosis; the bowling-arm flag is a screening estimate for the coach only; switched off until QK sets up the server.',
    keys: ['performance lab', 'perf lab', 'club test', '3d lab', 'combine', 'opensim', 'biomechanics'],
    faqs: [
      { id: 'pl.what', keys: ['performance lab', 'perf lab', 'club test', 'how does performance lab work', 'film my squat for the coach', 'biomechanics report', 'opensim', 'sam 3d'],
        en: 'In Performance Lab you film one side-on video and send it. The server works out your joint angles, the app drafts 3–5 findings with a programme and a retest date, and your coach checks it and taps Approve & send. You only see what the coach approved.',
        roman: 'Performance Lab mein ek side-on video bana kar bhejein. Server joint angles nikalta hai, app 3–5 findings, programme aur retest date ka draft banati hai, aur coach check kar ke Approve & send dabate hain. Aap ko sirf woh dikhta hai jo coach approve karein.' },
      { id: 'pl.kids', keys: ['under 18 performance lab', 'my son', 'my daughter', 'son', 'daughter', 'beta', 'beti', 'year old', 'saal ka', 'academy', 'youth', 'kids performance lab', 'parent consent', 'u16', 'u19', 'bachay', 'under 18s', 'players'],
        en: 'Under-18 athletes can use Performance Lab when a named parent gives consent. The video is sent once and the server deletes it after reading. Other AI features stay adults-only.',
        roman: 'Under-18 athletes Performance Lab tab use kar sakte hain jab ammi ya abbu naam ke saath ijazat dein. Video ek dafa jati hai aur server parh kar delete kar deta hai. Baqi AI features sirf adults ke liye hain.' },
      { id: 'pl.status', keys: ['still processing', 'video is still processing', 'jump video', 'stuck processing', 'performance lab not working', 'sent to coach', 'no result', 'when results', 'retest', 'retest date', 'how long results', 'report kab', 'video bheji', 'performance lab report', 'perf lab report', 'no result'],
        en: 'After you send it you\'ll see "Sent to your coach for review", and nothing reaches you until the coach approves it. The retest is usually 6 weeks later, or 4 when something needs attention first. The server is still being set up, so for now it runs as a demo.',
        roman: 'Bhejne ke baad "Sent to your coach for review" dikhega, aur coach ke approve karne tak kuch nahi aata. Retest aam tor par 6 hafte baad, ya 4 hafte agar koi cheez pehle dekhni ho. Server abhi set up ho raha hai, is liye abhi demo chal raha hai.' },
      { id: 'pl.bowling', keys: ['fast bowling', 'break down my bowling', 'bowling action', 'analyse my bowling', 'bowling action', 'chucking', 'elbow bowling', 'illegal action', 'bowling elbow', 'is my action legal'],
        en: 'The lab can flag how much a bowling arm straightens as a screening estimate for the coach only. It can\'t say whether an action is legal: official tests use accredited labs.',
        roman: 'Lab bowling arm ke seedha hone ka andaza sirf coach ke liye screening ke tor par dikha sakti hai. Action legal hai ya nahi yeh nahi bata sakti: official test accredited labs karti hain.' },
      { id: 'pl.landing', keys: ['landing control', 'single leg landing', 'single-leg landing', 'drop jump', 'single leg drop jump', 'knee goes in when i land', 'knee caves landing', 'landing screen', 'ek taang par landing', 'landing test combine'],
        en: 'Landing control · single leg is an optional screen in the Athlete Combine for football, hockey, tennis, padel and squash. You film a single-leg drop jump front-on and side-on, and the app tells you what it saw: left against right, and today against your own earlier screens, for example "your left knee moved inwards about 9° more on landing than your right". There is no score and no pass or fail. Under-18s need a parent or guardian to agree first. The angles come from one phone, so read them as "about".',
        roman: 'Landing control · single leg Athlete Combine mein ek optional screen hai, football, hockey, tennis, padel aur squash ke liye. Aap ek taang par drop jump saamne se aur side se film karte hain, aur app batati hai ke us ne kya dekha: left ke muqable mein right, aur aaj ke muqable mein aap ki apni pichli screens, maslan "landing par aap ka left ghutna right se taqreeban 9° zyada andar gaya". Koi score nahi, koi pass ya fail nahi. Under-18 ke liye pehle ammi, abbu ya guardian ki ijazat zaroori hai. Angles ek phone se aate hain, is liye inhein "taqreeban" samjhein.' },
      { id: 'pl.combine', keys: ['tests in the combine', 'combine tests', 'what tests', 'athlete combine', 'combine', 'jump test', 'sprint test', 'vertical jump', 'how high do i jump', '3d lab', 'two cameras', 'jump height', 'measured', 'jump height measured'],
        en: 'The Athlete Combine in Training tests jumps, hops, sprints and more with the camera, and the 3D Lab uses two phones for a 3D view. Jump height comes from time in the air, the same idea as jump mats, and every number is an estimate.',
        roman: 'Training mein Athlete Combine camera se jumps, hops, sprints waghera test karta hai, aur 3D Lab do phones se 3D view banata hai. Jump height hawa mein guzre waqt se nikalti hai, jump mat jaisa usool, aur har number andaza hai.' },
    ] },

  /* ---------------- Rehab ---------------- */
  { id: 'rehab', dept: 'rehab', title: 'Rehab', where: 'Training → Rehab for a pain or injury (also "Pain or injury? Rehab, step by step").',
    what: 'Safety questions first, then a movement test, then a plan set to your measured range, moving to the next phase when you are ready (less pain, better function, more strength), not just when time passes. Joint programmes: 6-week knee and hip OA class, RA and axSpA with flare days, back and neck. Flare diary, physio review request.',
    wont: 'Exercise support, not diagnosis or treatment; red-flag answers go to a doctor first; personal pain questions go to QK.',
    keys: ['rehab', 'injury', 'physio', 'recovery from injury', 'knee rehab', 'back rehab', 'arthritis', 'osteoarthritis'],
    faqs: [
      { id: 'rehab.how', keys: ['walk me through the rehab', 'rehab part', 'how does rehab work', 'rehab section', 'rehab', 'how does rehab work', 'start rehab', 'rehab section', 'where is rehab', 'rehab kahan', 'rehab programme', 'injury plan', 'physio plan', 'rehab kaise'],
        en: 'In Training, open Rehab for a pain or injury. It asks safety questions first, then a quick movement test, and sets the plan to your measured range. You move to the next phase when your body is ready, not just when time passes. It\'s exercise support, not a diagnosis.',
        roman: 'Training mein Rehab for a pain or injury kholein. Pehle safety sawal, phir chhota movement test, aur plan aap ki napi hui range par banta hai. Agla phase tab aata hai jab jism tayyar ho, sirf waqt guzarne par nahi. Yeh exercise support hai, diagnosis nahi.' },
      { id: 'rehab.painrule', keys: ['pain limit', 'pain during rehab', 'how much pain', 'pain scale', 'should it hurt', 'dard normal hai', 'okay to feel pain'],
        en: 'Some mild discomfort during rehab exercise is okay if it settles by the next morning: that\'s how tissues get stronger. If it flares up or is worse the next day, ease off and tell QK.',
        roman: 'Rehab exercise ke dauran halki takleef theek hai agar agli subah tak theek ho jaye: isi se tissues mazboot hote hain. Agar barh jaye ya agle din zyada ho to halka karein aur QK ko batayein.' },
      { id: 'rehab.joints', keys: ['flare up', 'log a flare', 'flare up in my shoulder', 'arthritis', 'osteoarthritis', 'rheumatoid', 'ra', 'spondyloarthritis', 'flare', 'joint pain programme', 'arthritis program', 'arthritis ka program', 'ghutno', 'knee oa', 'hip oa', 'flare day'],
        en: 'There\'s a 6-week knee and hip osteoarthritis class, plus rheumatoid arthritis and axial spondyloarthritis programmes with flare-day versions and a flare diary. Each has a "talk to your doctor or physio before starting if…" card.',
        roman: '6 hafte ki knee aur hip osteoarthritis class hai, saath rheumatoid arthritis aur axial spondyloarthritis programmes flare-day versions aur flare diary ke saath. Har ek par "shuru karne se pehle doctor ya physio se baat karein agar…" card hai.' },
      { id: 'rehab.safety', keys: ['so many safety questions', 'why does rehab ask', 'rehab safe', 'safe without a physio', 'without a physio', 'rehab on my own', 'why so many questions', 'safety questions', 'rehab questions', 'red flags', 'triage'],
        en: 'The safety questions make sure exercise is the right start for you, and that anything needing a doctor is seen first. You answer them once.',
        roman: 'Safety sawal yeh yaqeeni banate hain ke exercise aap ke liye sahi shuruat hai, aur jo cheez doctor ki ho woh pehle dekhi jaye. Yeh ek hi dafa poochay jate hain.' },
      { id: 'rehab.physio', keys: ['can my physio see', 'physio see what i did', 'share with my physio', 'physio review', 'real physio', 'physio', 'clinician', 'share with physio', 'share my rehab', 'rehab progress', 'doctor report', 'send to physio', 'physio ko'],
        en: 'You can request a physio review and share your rehab progress as a report with your physio or doctor. The app doesn\'t replace them.',
        roman: 'Physio review ki request bheji ja sakti hai, aur rehab progress report physio ya doctor ko bheji ja sakti hai. App un ki jagah nahi leti.' },
    ] },

  /* ---------------- Recovery, sleep, HRV ---------------- */
  { id: 'recovery', dept: 'recovery', title: 'Recovery, sleep and HRV', where: 'Home: readiness and the morning check-in. Apple Health connection in Settings.',
    what: 'A readiness score from the morning check-in (sleep, soreness, tiredness, stress) and Apple Health (HRV, resting heart rate, sleep), each compared with your own normal over the last few weeks. Bad nights and run-down days get a lighter session; feeling ill gets a rest day and an easy return.',
    wont: 'Not a medical check; HR and HRV rules are switched off for people on beta-blockers or blood-pressure medicine.',
    keys: ['recovery', 'readiness', 'sleep', 'hrv', 'resting heart rate', 'tired', 'neend'],
    faqs: [
      { id: 'rec.readiness', keys: ['readiness', 'readiness score', 'recovery score', 'why lighter today', 'today lighter', 'is today lighter', 'train lighter', 'recovery day', 'should i train today', 'training karun', 'aaj halka'],
        en: 'Your readiness comes from the morning check-in (sleep, soreness, tiredness, stress) and Apple Health if connected. On a bad night or a run-down day the session gets lighter, because a lighter day gets you more from the week than forcing a hard one.',
        roman: 'Readiness subah ke check-in (neend, soreness, thakan, stress) aur connected ho to Apple Health se banti hai. Buri raat ya thakay din session halka hota hai, kyun ke halka din zabardasti ke bhari din se hafte ka zyada faida deta hai.' },
      { id: 'rec.hrv', keys: ['what does hrv tell me', 'hrv tell', 'hrv mean', 'what is hrv', 'hrv', 'heart rate variability', 'low hrv', 'hrv kam', 'resting heart rate', 'rhr', 'hrv kya hai', 'hrv is low', 'hrv low', 'my hrv', 'what is hrv'],
        en: 'HRV is the small variation between heartbeats, and it tends to drop when you\'re run down. It\'s compared with your own normal over the last few weeks, never with other people. When it\'s well below your normal, the day goes lighter.',
        roman: 'HRV dil ki dharkanon ke darmiyan chhota farq hai, aur thakan mein aksar kam hota hai. Isay aap ke apne pichle chand hafton ke normal se milaya jata hai, doosron se nahi. Jab normal se kaafi kam ho to din halka hota hai.' },
      { id: 'rec.sleep', keys: ['sleep', 'neend', 'cant sleep', 'sleep better', 'how much sleep', 'insomnia', 'neend nahi aati', 'bedtime', 'poor sleep', 'bad sleep', 'slept badly', 'neend kam', 'sleep affect', 'less sleep'],
        en: 'Sleep is where progress happens: aim for the same bedtime and wake time most days, morning daylight, caffeine well before bed and the phone away for the last half hour. Short nights get an earlier-bed nudge. If sleep stays bad for weeks, a doctor is worth seeing.',
        roman: 'Asal progress neend mein hoti hai: roz ek hi waqt sona aur uthna, subah ki roshni, caffeine sone se kaafi pehle, aur aakhri aadha ghanta phone door. Kam neend par jaldi sone ka nudge aata hai. Hafton neend kharab rahe to doctor ko dikhana behtar hai.' },
      { id: 'rec.wearable', keys: ['connect apple health', 'health app', 'sync watch', 'whoop data', 'oura data', 'health connect', 'no data from health', 'watch ka data', 'data nahi aa raha', 'not showing', 'not coming through', 'watch data'],
        en: 'Connect Apple Health from the Health card or Settings. The app reads it (never writes to your band), so any watch or ring that writes to Apple Health works. If it\'s connected but nothing shows, Today says so.',
        roman: 'Health card ya Settings se Apple Health connect karein. App sirf parhti hai (wapas kuch nahi likhti), to jo watch ya ring Apple Health mein likhe chalti hai. Connected ho lekin data na aaye to Today par likha aata hai.' },
      { id: 'rec.ill', keys: ['have the flu', 'skip the gym', 'train with the flu', 'have a cold', 'train with a cold', 'got a cold', 'runny nose', 'zukam', 'nazla', 'sick', 'ill', 'fever', 'flu', 'bimar', 'bukhar', 'have cold', 'caught a cold', 'caught cold', 'bad cold', 'cold and cough', 'cold and flu', 'train when sick', 'feeling ill', 'im sick', 'throw up', 'throwing up', 'stomach bug', 'food poisoning', 'khansi', 'beemar', 'tabiyat kharab', 'sore throat', 'with a fever', 'unwell'],
        en: 'On Home tap Something changed?, then Feeling unwell or pain, then I\'m ill today. Today becomes a rest day. After that, the first day back is lighter with a set fewer, the second day lighter, then normal. With a fever or anything worrying, see a doctor.',
        roman: 'Home par Something changed? dabayein, phir Feeling unwell or pain, phir I\'m ill today. Aaj rest day ban jata hai. Phir wapsi ka pehla din halka aur ek set kam, doosra din halka, phir normal. Bukhar ya koi pareshani ho to doctor ko dikhayein.' },
    ] },

  /* ---------------- Daily brain and monthly report ---------------- */
  { id: 'brain', dept: 'brain', title: 'The daily brain and the monthly report', where: 'Home: today\'s decision and its reasons ("Why?"), Your patterns, and the monthly report.',
    what: 'One decision a day from every signal (sleep, HRV, check-ins, food, training, bloods, cycle), in a fixed order with safety first. At most 2 plan changes a day, each with the real numbers and Undo. Your patterns after 6 weeks of logs or 2 cycles. A monthly report on the last day of the month.',
    wont: 'Runs on the phone, no AI and nothing sent; patterns, not causes; never says "will"; no calorie nudges or body weight for under-18s.',
    keys: ['daily brain', 'decision', 'why lighter', 'your patterns', 'monthly report', 'report'],
    faqs: [
      { id: 'brain.what', keys: ['daily brain', 'what is the brain', 'daily brain', 'how does the app decide', 'why did my plan change', 'plan changed today', 'who changed my workout', 'decision today', 'plan kyun badla', 'kisne badla', 'kisne', 'changed my workout'],
        en: 'Each day the app reads your signals (sleep, HRV, check-ins, food, training, bloods, cycle) with safety first, and makes at most 2 changes to the plan. Each change shows the reason with your real numbers and an Undo. It all runs on your phone, with no AI.',
        roman: 'Har din app aap ke signals (neend, HRV, check-ins, khana, training, bloods, cycle) parhti hai, safety pehle, aur plan mein zyada se zyada 2 changes karti hai. Har change ki wajah aap ke asal numbers aur Undo ke saath dikhti hai. Sab aap ke phone par chalta hai, koi AI nahi.' },
      { id: 'brain.control', keys: ['turn off', 'switch off source', 'stop using my data', 'what the brain uses', 'medicine', 'beta blocker', 'blood pressure medicine', 'undo change', 'undo', 'undo kaise', 'adjusting', 'by itself', 'manual', 'stop the changes', 'turn off changes', 'changing things'],
        en: 'The "What the brain uses" screen lets you switch any source off (Health, check-ins, food, training, skin, hair, bloods, cycle). If you tick a medicine such as a beta-blocker, heart-rate rules switch off and changes say to check with your doctor. Every change has Undo.',
        roman: '"What the brain uses" screen par koi bhi source band kiya ja sakta hai (Health, check-ins, khana, training, skin, hair, bloods, cycle). Agar beta-blocker jaisi dawa tick karein to heart-rate rules band ho jate hain aur changes par doctor se poochne ka likha aata hai. Har change ka Undo hai.' },
      { id: 'brain.patterns', keys: ['your patterns', 'patterns', 'why no patterns', 'see any patterns', 'patterns yet', 'my patterns', 'pattern noticed', 'when patterns', 'mere patterns', 'patterns kab', 'trends', 'spotted', 'insights', 'noticed about me', 'found about me'],
        en: 'Your patterns start once there are about 6 weeks of logs or 2 full cycles. They\'re counted plainly, like "seen in 4 of your last 5 cycles", and say "usually", never "will". They\'re patterns in your own data, not causes.',
        roman: 'Patterns taqreeban 6 hafton ke logs ya 2 poore cycles ke baad shuru hote hain. Seedhi ginti hoti hai, jaise "pichle 5 mein se 4 cycles mein dekha", aur "aksar" kehte hain, kabhi "zaroor" nahi. Yeh aap ke apne data ke patterns hain, wajah nahi.' },
      { id: 'brain.report', keys: ['monthly report', 'report', 'month summary', 'weekly report', 'share report', 'pdf report', 'mahine ki report', 'report share', 'share kaise', 'share my report'],
        en: 'The monthly report comes on the last day of the month (day 30 for new users) with a 6 p.m. reminder: the month in one line, what improved, small wins, two things to work on, and a card per feature you used. Share it as an image or save as PDF. Weight shows only if your goal involves weight.',
        roman: 'Monthly report mahine ke aakhri din (naye users ke liye din 30) shaam 6 baje reminder ke saath aati hai: mahina ek line mein, kya behtar hua, chhoti jeet, kaam karne ki do cheezein, aur har feature ka card. Image ke tor par share karein ya PDF save karein. Weight sirf tab jab goal weight ka ho.' },
      { id: 'brain.coach', keys: ['coach override', 'qk changed my day', 'lock as planned', 'qk see my day', 'about my day', 'my day', 'override the app', 'override', 'period data', 'daily brief', 'daily summary', 'coach see my day', 'qk see my day'],
        en: 'QK sees today\'s decision and, for most changes, the reason. He can lock the day as planned, make it lighter or make it a rest day; his call wins. Reasons from your cycle, pregnancy, mood or stress are hidden from him: he sees that the plan changed, not why.',
        roman: 'QK aaj ka faisla dekhte hain aur zyada tar changes ki wajah bhi. Woh din ko as planned lock, halka ya rest day bana sakte hain; un ka faisla chalta hai. Aap ke cycle, pregnancy, mood ya stress wali wajah un se chhupi rehti hai: unhein sirf yeh dikhta hai ke plan badla, kyun nahi.' },
    ] },

  /* ---------------- Bloods ---------------- */
  { id: 'bloods', dept: 'bloods', title: 'Blood results', where: 'Longevity → Bloods: upload a photo or PDF, What should I bring?, results.',
    what: 'Reads every page of a lab report and the sample date; nothing is saved until you confirm. Each result is compared with your lab\'s own range. Results outside the optimal band adjust food (food first), training and recovery. A blood test is optional.',
    wont: 'Not a diagnosis. Urgent results only say "please see your doctor soon". Thyroid, liver, kidney, testosterone and other hormones: doctor note only, no plan change. Hormones are tracked, never interpreted.',
    keys: ['bloods', 'blood test', 'lab report', 'blood results', 'ferritin', 'vitamin d level'],
    faqs: [
      { id: 'blood.upload', keys: ['upload blood', 'upload report', 'blood report', 'lab report', 'add my bloods', 'where bloods', 'blood results', 'report kahan', 'pdf report upload'],
        en: 'Go to Longevity, then Bloods, and upload a photo or PDF of your lab report. The phone reads every page and the sample date, and nothing is saved until you confirm. Each result is compared with your lab\'s own range.',
        roman: 'Longevity mein Bloods par jayein aur lab report ki photo ya PDF upload karein. Phone har page aur sample ki date parhta hai, aur aap ke confirm karne tak kuch save nahi hota. Har result aap ki lab ki apni range se milaya jata hai.' },
      { id: 'blood.which', keys: ['which tests', 'what should i test', 'what tests', 'kaun se test', 'blood test list', 'which bloods', 'men need', 'bloods do men', 'women need'],
        en: 'There is no standard list. A blood test is optional. If your clinician asked for tests, add them under Bloods → What should I bring? and the app makes a card to show the lab. More tests are not better.',
        roman: 'Koi muqarrar list nahi hai. Blood test ikhtiyari hai. Agar aap ke doctor ne test kahe hain to Bloods → What should I bring? mein add karein, app lab ko dikhane ka card bana deti hai. Zyada test behtar nahi hote.' },
      { id: 'blood.prep', keys: ['fasting for blood test', 'how to prepare', 'before blood test', 'khali pet', 'fast before test', 'biotin', 'morning test', 'test se pehle', 'pehle kya', 'prepare for bloods', 'before my blood test'],
        en: 'Fast 10–12 hours (water is fine) when lipids, glucose or insulin are on the list, go in the morning before 10, skip hard training for 24–48 hours, and drink water as normal. If you take biotin, ask your doctor about stopping it 2–3 days before a thyroid test. Ill? Test 1–2 weeks after recovering.',
        roman: 'Lipids, glucose ya insulin ho to 10–12 ghante khali pet (paani theek hai), subah 10 se pehle jayein, 24–48 ghante sakht training na karein, paani aam din ki tarah piyen. Biotin ka supplement chal raha ho to thyroid test se 2–3 din pehle band karne ka doctor se poochein. Bimari ho to theek hone ke 1–2 hafte baad test karein.' },
      { id: 'blood.read', keys: ['understand my blood results', 'understand my results', 'explain my blood results', 'what do my results mean', 'what does my result mean', 'is my result normal', 'out of range', 'high cholesterol', 'low ferritin', 'my vitamin d is low', 'explain my bloods', 'result samjhao'],
        en: 'Each result is compared with your lab\'s own range. Outside it is worth a chat with your doctor; it isn\'t a diagnosis. A low ferritin or vitamin D adds food changes first (like kaleji, palak gosht and daal with lemon, chai away from meals), with a retest in 8–12 weeks.',
        roman: 'Har result aap ki lab ki range se milaya jata hai. Range se bahar ho to doctor se baat behtar hai; yeh diagnosis nahi. Kam ferritin ya vitamin D par pehle khane ki changes aati hain (jaise kaleji, palak gosht, nimbu wali daal, chai khane se door), aur 8–12 hafte baad retest.' },
      { id: 'blood.urgent', keys: ['urgent result', 'very high', 'see your doctor soon', 'red result', 'danger value', 'laal', 'red', 'flagged', 'flagged red'],
        en: 'A result far outside the range only says "please see your doctor soon". Nothing else in your plan changes, and intensity doesn\'t go up for a week.',
        roman: 'Range se bohat bahar wala result sirf "please see your doctor soon" kehta hai. Plan mein aur kuch nahi badalta, aur ek hafte intensity nahi barhti.' },
      { id: 'blood.hormones', keys: ['check my testosterone', 'testosterone and estrogen', 'estrogen', 'oestrogen', 'hormone test', 'hormones checked', 'testosterone result', 'hormone result', 'thyroid result', 'tsh', 'cortisol', 'prolactin', 'amh', 'my hormones', 'low testosterone'],
        en: 'Hormone results are tracked and trended only: they never change your plan and aren\'t interpreted beyond in or out of your lab\'s range. Out of range reads "Talk to your doctor about this result."',
        roman: 'Hormone results sirf track aur trend hote hain: plan nahi badalte aur lab range ke andar ya bahar se zyada tashreeh nahi hoti. Range se bahar ho to "Talk to your doctor about this result." likha aata hai.' },
      { id: 'blood.remind', keys: ['blood reminder', 'stop reminders', 'remind me bloods', 'bloods notification', 'retest reminder', 'reminders for next test', 'set reminders', 'next test', 'retest'],
        en: 'With no results yet, there\'s a weekly reminder from day 7. Tap Remind me next month or Stop these reminders; you can turn them back on in Settings under Blood test reminders.',
        roman: 'Results na hon to din 7 se haftawar reminder aata hai. Remind me next month ya Stop these reminders dabayein; Settings mein Blood test reminders se wapas on ho jate hain.' },
    ] },

  /* ---------------- Supplements ---------------- */
  { id: 'supps', dept: 'supplements', title: 'Supplements', where: 'Nutrition → My supplements (with the clash checker); supplement cards on Bloods.',
    what: 'Food first, always. A short personal list from your goal, training and food log; doses are the ones used in research and stay at or under the adult upper limit (no megadoses). From bloods: a dose only for adults with no declared condition or medicine, retest in 8–12 weeks. Clash checker for overlaps.',
    wont: 'Never doses iron, hormones or potassium; no doses for under-18s, anyone with a declared condition, medicine or pregnancy; no brand names; nothing "treats".',
    keys: ['supplement', 'creatine', 'vitamin d', 'whey', 'omega 3', 'magnesium', 'multivitamin'],
    faqs: [
      { id: 'supp.general', keys: ['which supplements does the app suggest', 'which supplements', 'supplements does the app', 'supplements', 'which supplements', 'should i take supplements', 'supplement list', 'kaun se supplements', 'my supplements', 'stack'],
        en: 'Food comes first. After that, My supplements in Nutrition builds a short list from your goal, training and food log, and each dose stays at or under the adult upper limit. The clash checker flags overlaps, like two products adding up to too much vitamin D.',
        roman: 'Pehle khana. Us ke baad Nutrition mein My supplements aap ke goal, training aur food log se chhoti list banata hai, aur har dose adult upper limit ke andar rehti hai. Clash checker overlap batata hai, jaise do products mil kar zyada vitamin D.' },
      { id: 'supp.creatine', keys: ['creatine', 'creatine dose', 'creatine safe', 'creatine kitna', 'loading phase', 'creatine water weight'],
        en: 'Creatine monohydrate has strong evidence for strength and muscle with training: 3–5 g a day, any time, no loading needed. It can add a little water weight. With a kidney condition, check with your doctor first.',
        roman: 'Creatine monohydrate ke liye strength aur muscle ka mazboot saboot hai: rozana 3–5 g, kisi bhi waqt, loading ki zaroorat nahi. Thora paani ka weight barh sakta hai. Gurde ki bimari ho to pehle doctor se poochein.' },
      { id: 'supp.vitd', keys: ['is d3 worth', 'd3 worth taking', 'take vitamin d', 'vitamin d in dubai', 'need vitamin d', 'vitamin d', 'vit d', 'd3', 'vitamin d dose', 'sunlight vitamin d'],
        en: 'Low vitamin D is common in the UAE and Pakistan, even with the sun. The everyday reference amount is 600–800 IU a day with a meal, and the app never goes above 4,000 IU a day for adults unless your doctor says so. If you get little sun, ask your doctor whether a test makes sense for you.',
        roman: 'UAE aur Pakistan mein dhoop ke bawajood vitamin D kam hona aam hai. Rozmarra ki miqdar 600–800 IU rozana khane ke saath hai, aur app adults ke liye 4,000 IU rozana se upar kabhi nahi jati jab tak doctor na kahe. Agar aap ko dhoop kam milti hai to doctor se poochein ke test ki zaroorat hai ya nahi.' },
      { id: 'supp.whey', keys: ['whey', 'protein powder', 'protein shake', 'mass gainer', 'which whey', 'whey brand'],
        en: 'A shake is just convenient protein for days food falls short. Buy third-party tested powders: in India, about 1 in 2 whey powders tested were spiked. The app suggests by type, never by brand.',
        roman: 'Shake sirf asaan protein hai jab khane se poora na ho. Third-party tested powder lein: India mein test hone wale taqreeban har doosre whey powder mein milawat thi. App type batati hai, brand kabhi nahi.' },
      { id: 'supp.frombloods', keys: ['bloods say low', 'low b12', 'low vitamin', 'does the app suggest', 'suggest anything for low', 'supplement from bloods', 'low result supplement', 'top up', 'dose from my bloods', 'retest supplement'],
        en: 'From your bloods, food changes come first, then "if you\'d rather top up faster" a dose within the adult upper limit, with a retest in 8–12 weeks, and then a step down. Doses are only shown to adults with no declared condition or medicine.',
        roman: 'Bloods se pehle khane ki changes, phir "agar jaldi top up karna ho" to adult upper limit ke andar dose, 8–12 hafte baad retest, phir dose kam. Doses sirf un adults ko dikhte hain jin ki koi declared bimari ya dawa nahi.' },
      { id: 'supp.omega', keys: ['omega 3', 'fish oil', 'omega-3 dose'],
        en: 'Two oily-fish meals a week cover your omega-3. If you eat less fish, about 250–500 mg of EPA + DHA a day fills the gap; with blood thinners, ask your doctor first.',
        roman: 'Hafte mein do dafa oily fish omega-3 poora kar deti hai. Agar aap machli kam khayein to rozana taqreeban 250–500 mg EPA + DHA kami poori karta hai; khoon patla karne wali dawa ho to pehle doctor se poochein.' },
      { id: 'supp.ashwa', keys: ['ashwagandha', 'ksm-66', 'testosterone booster', 'shilajit', 'fat burner', 'test booster'],
        en: 'Ashwagandha has some evidence for sleep, but there are liver and thyroid case reports, so with a thyroid or liver condition, skip it unless your doctor agrees. Testosterone boosters and fat burners are mostly marketing.',
        roman: 'Ashwagandha ka neend ke liye kuch saboot hai, lekin liver aur thyroid ke cases report hue hain, to thyroid ya liver ki bimari ho to doctor ki ijazat ke baghair na lein. Testosterone boosters aur fat burners zyada tar marketing hain.' },
    ] },

  /* ---------------- Cycle, PMOS, hormones ---------------- */
  { id: 'cycle', dept: 'cycle', title: 'Cycle tracking, PMOS and hormone strips', where: 'Cycle tab (women who track periods, 18+); Your cycle: contraception and situation; Bloods → Hormones.',
    what: 'Period predictions from your own past cycles with a range; encrypted on the phone. Status from what you declare (natural, hormonal contraception, pregnant, after a baby, perimenopause, PMOS, thyroid, irregular). Ovulation evidence from basal temperature, PdG and LH strips. Training doesn\'t change by phase; train by feel.',
    wont: 'Not contraception or fertility advice; never "safe days"; never works out a condition; PMOS: LH strips not used; pregnancy pauses cycle-phase info.',
    keys: ['period', 'cycle', 'pcos', 'pmos', 'ovulation', 'luteal', 'menstrual'],
    faqs: [
      { id: 'cyc.track', keys: ['period tracking', 'track my period', 'cycle tab', 'next period', 'period prediction', 'period kab', 'cycle tracking', 'log my period', 'log period', 'period kaise log', 'log my periods', 'period start'],
        en: 'The Cycle tab predicts your next period from your own past cycles, with a range to show the uncertainty. It\'s encrypted on your phone. Men never see period tracking; women 18 and over can switch it on. If you say no to "Use Cycle for my plan", only pregnancy, birth and breastfeeding are used, to keep you safe.',
        roman: 'Cycle tab aap ke apne pichle cycles se agla period predict karta hai, range ke saath taake andaza wazeh ho. Yeh aap ke phone par encrypted hai. Mardon ko period tracking nahi dikhti; 18+ khawateen isay on kar sakti hain. Agar aap "Use Cycle for my plan" ko no kahein to sirf pregnancy, delivery aur breastfeeding istemal hoti hain, aap ki safety ke liye.' },
      { id: 'cyc.train', keys: ['lift lighter on my period', 'train on my period', 'lighter on my period', 'workout on period', 'cycle syncing', 'train by cycle', 'luteal phase training', 'period training', 'workout on period', 'follicular', 'period mein workout'],
        en: 'Your plan doesn\'t change by cycle phase: research on phase-based training shows small, unclear effects, and timing varies a lot between women. Train by how you feel. If cramps are strong on a period day, the day goes lighter. Any link the app shows between your cycle and training is a pattern in your own logs, not a cause.',
        roman: 'Aap ka plan cycle phase se nahi badalta: research mein phase ke hisab se training ka asar chhota aur ghair wazeh hai, aur har aurat mein waqt mukhtalif hota hai. Jaisa mehsoos karein waisa train karein. Period ke din cramps zyada hon to din halka hota hai. App cycle aur training mein jo taluq dikhaye woh aap ke logs ka pattern hai, wajah nahi.' },
      { id: 'cyc.pmos', keys: ['pcos', 'pmos', 'polycystic', 'pcod', 'cyst', 'pmos tracking', 'irregular because pcos', 'predictions', 'low confidence', 'confidence'],
        en: 'PCOS was renamed PMOS, and the app shows "PMOS (previously called PCOS)". If you\'ve declared it, predictions are marked low confidence and LH strips aren\'t used, because they can give several positives; the app lists the temperature and PdG results you log and does not confirm ovulation. For certainty, ask your doctor about a progesterone blood test.',
        roman: 'PCOS ka naya naam PMOS hai, aur app "PMOS (previously called PCOS)" dikhati hai. Agar PMOS declare kiya ho to predictions low confidence hoti hain aur LH strips use nahi hoti, kyun ke kai positives de sakti hain; app aap ke log kiye hue temperature aur PdG nateeje dikhati hai aur ovulation confirm nahi karti. Yaqeen ke liye doctor se progesterone blood test ka poochein.' },
      { id: 'cyc.contra', keys: ['the pill affect', 'pill affect the cycle', 'pill and predictions', 'pill', 'contraception', 'implant', 'iud', 'coil', 'birth control', 'on the pill'],
        en: 'With hormonal contraception (pill, implant, injection or hormonal coil) there\'s no ovulation estimate, because it usually stops ovulation; bleeds and symptoms are still tracked. A copper coil counts as a natural cycle.',
        roman: 'Hormonal contraception (pill, implant, injection ya hormonal coil) ke saath ovulation ka andaza nahi hota, kyun ke yeh aam tor par ovulation rok deti hai; bleeds aur symptoms track hote rehte hain. Copper coil natural cycle shumar hota hai.' },
      { id: 'cyc.ovulation', keys: ['when do i ovulate', 'ovulate', 'ovulation', 'fertile days', 'safe days', 'lh strip', 'pdg', 'basal temperature', 'bbt', 'ovulation test', 'get pregnant', 'conceive'],
        // 25 Dec 2026 (Twin brief 07): the app does not confirm ovulation; it lists what was logged, and the LH estimate is her own choice.
        en: 'The app does not confirm ovulation. It keeps what you log: ovulation (LH) tests, progesterone (PdG) strips and morning temperature. If you choose it, a positive LH test shows a few likely days as an estimate. Cycle can also show fertile days estimated from your dates. It\'s never contraception, and there are no "safe days". For fertility questions, talk to your doctor.',
        roman: 'App ovulation confirm nahi karti. Jo aap log karein woh mehfooz rehta hai: ovulation (LH) test, progesterone (PdG) strip aur subah ka temperature. Agar aap chahein to positive LH test se chand mumkina din andaze ke tor par dikhte hain. Cycle aap ki tareekhon se bhi fertile din ka andaza dikha sakti hai. Yeh contraception kabhi nahi, aur koi "safe days" nahi. Fertility ke sawal doctor se karein.' },
      // 29 Dec 2026. NHS, heavy periods (nhs.uk/conditions/heavy-periods, reviewed 19 Sep 2024): the signs. "Feel faint, or it is not slowing" is ours [J].
      { id: 'cyc.heavy', keys: ['heavy period', 'heavy periods', 'my period is heavy', 'my period is so heavy', 'heavy bleeding on my period', 'period bleeding heavy', 'heavy flow period', 'clots in my period', 'period lasts more than 7 days', 'period mein zyada bleeding', 'period mein bohat khoon', 'heavy period workout'],
        en: 'The first days are often the heaviest. See your doctor if you change a pad or tampon every 1 to 2 hours, pass clots bigger than about 2.5 cm, bleed for more than 7 days, or it gets in the way of your life. If you feel faint or it is not slowing down, get medical help now. Go easy or rest today if you want to.',
        roman: 'Shuru ke din aksar sab se heavy hote hain. Doctor ko dikhayein agar har 1 se 2 ghante mein pad badalna pare, 2.5 cm se bare clots aayein, 7 din se zyada bleeding ho, ya rozmarra ke kaam mushkil ho jayein. Chakkar aayein ya bleeding kam na ho to abhi medical help lein. Aaj halka rakhna ya aaram karna bilkul theek hai.' },
      // 29 Dec 2026. NHS: bleeding after the menopause is always seen by a doctor (nhs.uk/symptoms/post-menopausal-bleeding).
      { id: 'cyc.menobleed', keys: ['bleeding after menopause', 'bleeding after the menopause', 'spotting after menopause', 'postmenopausal bleeding', 'no period for a year and now bleeding', 'no period for two years and now bleeding', 'no periods for years and now im bleeding', 'menopause ke baad bleeding', 'menopause ke baad khoon', 'periods band hone ke baad khoon'],
        en: 'Please see a doctor about this, even if it was only once or only a little. Any bleeding more than a year after your last period should be checked. It is often something minor, but only a doctor can tell. If it is heavy or you feel faint, get medical help now.',
        roman: 'Is ke liye doctor ko zaroor dikhayein, chahe sirf ek baar ya thora sa hi aaya ho. Aakhri period ke ek saal baad koi bhi bleeding check honi chahiye. Aksar wajah mamooli hoti hai, magar yeh doctor hi bata sakte hain. Zyada khoon aaye ya chakkar aayein to abhi medical help lein.' },
      // NHS, menopause, things you can do (weight-bearing and resistance exercise); PCOS and dose questions stay with a doctor.
      { id: 'cyc.meno', keys: ['menopause', 'perimenopause', 'what is menopause', 'in menopause', 'menopause symptoms', 'perimenopause symptoms', 'hot flushes', 'hot flashes', 'night sweats menopause', 'menopause workout', 'workout in menopause', 'train in menopause', 'menopause weight', 'menopause mein weight', 'menopause mein workout', 'hrt', 'garam lehrein'],
        en: 'Menopause is when periods have stopped for a year; the years of change before it are perimenopause. Strength training and walking are both worth keeping, for your muscles and bones, and your plan already has room for them. If flushes, sleep or mood are getting in the way, talk to your doctor: there are good options, and HRT is a question for them. Tell the app under Me, Health profile, and your plan takes it into account.',
        roman: 'Menopause tab hota hai jab ek saal se periods na aaye hon; us se pehle ke tabdeeli wale saal perimenopause kehlate hain. Strength training aur walk dono jari rakhein, yeh aap ke muscles aur haddiyon ke liye achi hain. Agar garmi ki lehrein, neend ya mood tang kar rahe hon to doctor se baat karein: achay options mojood hain, aur HRT ka faisla unhi ke saath karein. App mein Me, Health profile mein bata dein to plan is ka khayal rakhta hai.' },
      // NHS, missed or late periods.
      { id: 'cyc.late', keys: ['period is late', 'my period is late', 'days late', 'period days late', 'late period', 'period late', 'why is my period late', 'missed my period', 'missed a period', 'missed period', 'period late ho gaya', 'period late hai', 'period nahi aaya'],
        en: 'A period can come a few days early or late, and stress, illness, travel, eating much less or training much harder can all shift it. If there is any chance you could be pregnant, take a test. See your doctor if you miss three in a row, or sooner if something else feels wrong.',
        roman: 'Period kuch din aage peeche ho sakta hai, aur stress, bimari, safar, bohat kam khana ya bohat sakht training bhi isay badal sakte hain. Agar pregnancy ka zara bhi imkaan ho to test kar lein. Lagataar teen periods na aayein to doctor ko dikhayein, ya kuch aur theek na lage to us se pehle.' },
      { id: 'cyc.irregular', keys: ['periods are all over the place', 'all over the place', 'periods irregular', 'irregular cycle', 'cycle is irregular', 'irregular periods', 'no period', 'periods stopped', 'no period in months'],
        en: 'If periods have been irregular for about 3 months alongside heavy training or under-eating, the app shows a card to talk to a doctor and check you\'re eating enough for your training. It never names a cause.',
        roman: 'Agar taqreeban 3 mahine se periods be-qaida hon aur saath bhari training ya kam khana ho, app doctor se baat karne aur training ke hisab se kaafi khane ka card dikhati hai. Kabhi wajah ka naam nahi leti.' },
      { id: 'cyc.weight', keys: ['period weight', 'bloated', 'weight up before period', 'water weight period'],
        en: 'Around the start of a period the body can hold 1–2 kg of water, which hides fat loss. Judge progress on the next weigh-in, not this one.',
        roman: 'Period shuru hone ke aas paas jism 1–2 kg paani rok sakta hai jo fat loss chhupa deta hai. Progress agle weigh-in par dekhein, is par nahi.' },
    ] },

  /* ---------------- Skin ---------------- */
  { id: 'skin', dept: 'skin', title: 'Skin check and skin routine', where: 'Longevity → Skin: skin check (guided selfie) and Your routine (with the ingredient checker).',
    what: 'Skin check: a guided selfie, a face zone map and visible-sign scores (blackheads, breakouts, shine, tone, redness), compared over time in similar light. Routine: a few questions build cleanse → active → moisturise → SPF 30+ every morning, by ingredient not brand; retinoids start slowly. Ingredient clash checker; halal opt-in.',
    wont: 'Cosmetic guidance, not a diagnosis; doesn\'t measure hydration or "skin age"; no retinoids if pregnant, trying, breastfeeding or under 18; prescription plans come first.',
    keys: ['skin', 'acne', 'pimples', 'skincare', 'retinol', 'sunscreen', 'spf', 'rash', 'daane', 'dermatologist'],
    faqs: [
      { id: 'skin.check', keys: ['scan my face', 'face for acne', 'check my acne', 'acne scan', 'skin check', 'skin scan', 'selfie skin', 'skin analysis', 'skin score', 'skin age', 'face scan'],
        en: 'In Longevity, open Skin for a guided selfie. It maps zones of your face and scores visible signs (blackheads, breakouts, shine, tone, redness) so you can compare your own photos in similar light. It\'s a cosmetic record, not a diagnosis, and it doesn\'t measure hydration or "skin age".',
        roman: 'Longevity mein Skin kholein aur guided selfie lein. Yeh chehre ke zones map kar ke nazar aane wale nishan (blackheads, daane, chamak, rang, surkhi) score karta hai taake same roshni mein apni photos mila sakein. Yeh cosmetic record hai, diagnosis nahi, aur hydration ya "skin age" nahi naapta.' },
      { id: 'skin.routine', keys: ['skin routine', 'skincare routine', 'what to use on face', 'routine for oily skin', 'dry skin', 'acne routine', 'pimples', 'daane', 'retinol', 'niacinamide', 'vitamin c serum'],
        en: 'Answer a few questions in Skin → Your routine and you get cleanse, an active ingredient, moisturise, and broad-spectrum SPF 30+ every morning, picked by ingredient, not brand. A retinoid starts at about 3 nights a week and builds slowly, and it\'s left out if you\'re pregnant, trying, breastfeeding or under 18.',
        roman: 'Skin → Your routine mein chand sawalon ke jawab dein aur milta hai: cleanse, ek active ingredient, moisturise, aur har subah broad-spectrum SPF 30+, ingredient ke hisab se, brand nahi. Retinoid hafte mein taqreeban 3 raatein se aahista shuru hota hai, aur pregnancy, pregnancy ki koshish, doodh pilane ya 18 se kam umar mein nahi diya jata.' },
      { id: 'skin.spf', keys: ['sunscreen', 'spf', 'sunblock', 'how much sunscreen', 'reapply', 'sunscreen daily', 'every day sunscreen', 'indoors'],
        en: 'Sunscreen goes on every morning as the last step: broad-spectrum SPF 30+, two finger-lengths for face and neck, 15 minutes before going out, reapplied every 2 hours outside. For long days out in the Gulf sun, SPF 50.',
        roman: 'Sunscreen har subah aakhri step: broad-spectrum SPF 30+, chehre aur gardan ke liye do ungliyon ki lambai, bahar jane se 15 minute pehle, bahar har 2 ghante dobara. Gulf ki dhoop mein lamba din ho to SPF 50.' },
      { id: 'skin.clash', keys: ['ingredient checker', 'can i mix', 'retinol and vitamin c', 'retinol aur vitamin c', 'together', 'saath', 'clash', 'clashes', 'halal skincare', 'halal', 'moisturiser halal', 'is this product halal', 'check my product', 'my products', 'niacinamide', 'aha', 'bha', 'together', 'mix with', 'combine with'],
        en: 'The ingredient checker flags clashes between your products (like a retinoid and an acid on the same night) and personal flags such as pregnancy. Halal checking is an opt-in.',
        roman: 'Ingredient checker aap ke products ke takraav batata hai (jaise ek hi raat retinoid aur acid) aur pregnancy jaise zaati flags. Halal check opt-in hai.' },
      { id: 'skin.derm', keys: ['see a dermatologist', 'dermatologist', 'when to see a skin doctor', 'dermatologist', 'skin doctor', 'acne not going', 'not going away', 'severe acne', 'rash', 'eczema', 'daane khatam', 'khatam nahi'],
        en: 'If breakouts show up on most days for two weeks or feel severe, the app says it\'s worth seeing a dermatologist. Anything prescribed comes first, and the routine works around it.',
        roman: 'Agar do hafte zyada tar din daane hon ya shadeed lagein, app kehti hai dermatologist ko dikhana behtar hai. Doctor ki di hui cheez pehle, routine us ke gird banti hai.' },
      { id: 'skin.water', keys: ['water for skin', 'drink water glowing skin', 'exercise clears skin', 'sweat cleanses pores', 'diet and acne', 'dairy acne', 'sugar acne'],
        en: 'Evidence that drinking more water changes skin is weak, and "exercise cleanses pores" isn\'t supported. The app can show your own patterns, like breakouts on higher-sugar or higher-dairy days, as patterns, not causes.',
        roman: 'Zyada paani se jild badalne ka saboot kamzor hai, aur "exercise pores saaf karti hai" sabit nahi. App aap ke apne patterns dikha sakti hai, jaise zyada meethe ya doodh wale dinon par daane, patterns ke tor par, wajah nahi.' },
    ] },

  /* ---------------- Hair ---------------- */
  { id: 'hair', dept: 'hair', title: 'Hair', where: 'Longevity → Hair.',
    what: 'A short hair profile, a 60-second comb count, a pull check and an optional parting photo; an evidence-ranked care plan; climate tips (Dubai hard water, heat, vitamin D); your own patterns with ferritin, vitamin D, protein or stress.',
    wont: 'Never names a hair-loss condition or measures density from a photo; no medicine advice; red-flag answers show a see-a-doctor card; under 18: tips only, products checked with a parent.',
    keys: ['hair', 'hair fall', 'hair loss', 'baal', 'shedding', 'thinning', 'minoxidil', 'finasteride', 'bald'],
    faqs: [
      { id: 'hair.how', keys: ['hair fall', 'hair loss', 'hair falling', 'losing hair', 'hair check', 'baal gir rahe', 'baal', 'hair thinning', 'shedding', 'hair care', 'hair routine', 'comb count', 'hair section', 'hair tracker', 'hair tracking', 'hair feature', 'hair falling', 'baal gir'],
        en: 'In Longevity, open Hair: a short profile, a 60-second comb count, a pull check and an optional parting photo, then a care plan ranked by evidence. If counts rise alongside low ferritin, vitamin D, protein or high stress, it shows that as a pattern, not a cause.',
        roman: 'Longevity mein Hair kholein: chhota profile, 60 second comb count, pull check aur optional maang ki photo, phir evidence ke hisab se care plan. Agar ginti kam ferritin, vitamin D, protein ya zyada stress ke saath barhe to pattern ke tor par dikhata hai, wajah nahi.' },
      { id: 'hair.dubai', keys: ['hair falling out since moving', 'hair fall dubai', 'since moving to dubai', 'hair fall since moving', 'hard water', 'dubai water', 'dubai ka paani', 'paani baal', 'shower filter', 'desalinated', 'heat hair'],
        en: 'Hair tips are location-aware: in Dubai that means hard, desalinated water, heat and vitamin D. Hard water mostly affects how hair feels; the care plan covers gentle washing and conditioning.',
        roman: 'Hair tips jagah ke hisab se hain: Dubai mein sakht, desalinated paani, garmi aur vitamin D. Sakht paani zyada tar baalon ke mehsoos hone par asar karta hai; care plan naram dhulai aur conditioning batata hai.' },
      { id: 'hair.doctor', keys: ['hair is thinning', 'thinning fast', 'who should i see for hair', 'hair specialist', 'minoxidil', 'finasteride', 'hair transplant', 'bald patch', 'patchy hair', 'hair medicine', 'dermatologist', 'see a doctor', 'hair loss doctor', 'doctor for hair'],
        en: 'The app doesn\'t give hair-loss medicine advice. If counts stay high for weeks, or there are patches, it says it\'s worth seeing a dermatologist early.',
        roman: 'App baal girne ki dawa ka mashwara nahi deti. Agar ginti hafton zyada rahe, ya patches hon, to kehti hai jaldi dermatologist ko dikhana behtar hai.' },
    ] },

  /* ---------------- Longevity ---------------- */
  { id: 'longevity', dept: 'longevity', title: 'Longevity, Fitness Age and healthspan', where: 'Longevity tab: Know your biology tiles, Your picture, Fitness Age, Bloods, Skin, Hair.',
    what: 'Know your biology: one tile per thing the app measures, with the latest value and a direction arrow. Your picture: how many sources are connected. Fitness Age compares your aerobic fitness with healthy people of each age. Healthspan tests linked to long-term health in large studies.',
    wont: 'Describes fitness today, not lifespan; no "biological age", no health grade; arrows show direction only.',
    keys: ['longevity', 'fitness age', 'healthspan', 'biological age', 'vo2max'],
    faqs: [
      { id: 'long.overview', keys: ['longevity section', 'longevity tab', 'what is longevity', 'longevity tab', 'longevity', 'know your biology', 'your picture', 'biology tiles', 'healthspan'],
        en: 'Longevity shows "Know your biology": a tile for everything the app measures, with your latest value, an arrow against the reading before and the date. "Your picture" shows how many sources are connected. Arrows show direction only, never a grade.',
        roman: 'Longevity mein "Know your biology" hai: har napi hui cheez ka tile, aap ki taaza value, pichli reading ke muqable arrow aur date. "Your picture" batata hai kitne sources connected hain. Arrows sirf simt dikhate hain, grade nahi.' },
      { id: 'long.fitage', keys: ['fitness age', 'vo2max', 'vo2', 'how is fitness age calculated', 'my fitness age'],
        en: 'Fitness Age compares your aerobic fitness with healthy people of each age. It describes your fitness today, not how long you\'ll live, and it improves with training.',
        roman: 'Fitness Age aap ki aerobic fitness ko har umar ke sehatmand logon se milata hai. Yeh aaj ki fitness batata hai, yeh nahi ke aap kitna jiyenge, aur training se behtar ho sakta hai.' },
      { id: 'long.bioage', keys: ['biological age', 'how long will i live', 'lifespan', 'live longer', 'anti aging', 'reverse aging'],
        en: 'The app doesn\'t give a "biological age" or a lifespan. Its tests (fitness, push-ups, sit-and-rise, balance, steps, waist, resting pulse) are linked to long-term health in large studies of groups, and they show where to focus.',
        roman: 'App "biological age" ya umar ka andaza nahi deti. Is ke tests (fitness, push-ups, sit-and-rise, balance, steps, kamar, resting pulse) bare group studies mein lambi sehat se jure hain, aur batate hain kahan dhyan dein.' },
    ] },

  /* ---------------- Mind ---------------- */
  { id: 'mind', dept: 'mind', title: 'Mind, mood and Sukoon', where: 'Mind tab: mood check-in, Sukoon, Mind tools (worry time, 1-minute grounding, journal), brain games, Quran memorisation.',
    what: 'A daily mood check-in (five faces) with a 7/30-day chart and patterns after 14 days; Sukoon: slow breathing, optional tones, a recited Quran passage and a dua; worry time, 1-minute 5-4-3-2-1 grounding, gratitude and a private journal that stays on the phone; a care card after 3 low days in a row.',
    wont: 'Not therapy and doesn\'t treat anxiety or depression; crisis wording and numbers when someone may be unsafe.',
    keys: ['mind', 'mood', 'stress', 'anxiety', 'sukoon', 'calm', 'journal', 'meditation'],
    faqs: [
      { id: 'mind.mood', keys: ['mood check', 'mood', 'log my mood', 'mood chart', 'how i feel', 'mood tracker'],
        en: 'In Mind, tap one of five faces once a day, with an optional note. You get a 7 and 30-day chart, and after 14 days, patterns like mood on training days versus rest days: patterns, not causes.',
        roman: 'Mind mein din mein ek dafa paanch chehron mein se ek dabayein, chahein to note bhi. 7 aur 30 din ka chart milta hai, aur 14 din baad patterns, jaise training aur aaram ke din ka mood: patterns, wajah nahi.' },
      { id: 'mind.sukoon', keys: ['sukoon', 'calm', 'breathing', 'relax', 'stress relief', 'peace', 'anxious', 'panic', 'ghabrahat', 'meditation'],
        en: 'Sukoon (in Mind, or Peace on Home) is a short calm-down: pick a goal, rate your tension, slow breathing with optional tones, a recited Quran passage, then a dua, and rate again. Mind tools also has worry time and 1-minute 5-4-3-2-1 grounding.',
        roman: 'Sukoon (Mind mein, ya Home par Peace) chhota sa sukoon session hai: goal chunein, tension rate karein, optional tones ke saath aahista saans, Quran ki tilawat, phir dua, aur dobara rate. Mind tools mein worry time aur 1 minute ki 5-4-3-2-1 grounding bhi hai.' },
      { id: 'mind.journal', keys: ['journal', 'gratitude', 'diary', 'private notes', 'visualisation', 'worry time', 'read my journal', 'my journal'],
        en: 'Gratitude, a private journal and visualisation are in Mind. What you write stays on your phone: it isn\'t synced to the coach or the cloud.',
        roman: 'Gratitude, private journal aur visualisation Mind mein hain. Jo likhein phone par rehta hai: coach ya cloud ko sync nahi hota.' },
      { id: 'mind.therapy', keys: ['therapy', 'therapist', 'depression', 'mental health help', 'counsellor', 'psychologist', 'treat my anxiety'],
        en: 'The Mind tools can help you notice and settle stress, but they aren\'t therapy and don\'t treat anxiety or depression. If low mood sticks around, a doctor or counsellor is the right next step, and if you ever feel unsafe, call your emergency number.',
        roman: 'Mind tools stress samajhne aur kam karne mein madad dete hain, lekin therapy nahi aur anxiety ya depression ka ilaaj nahi karte. Udaasi lambi chale to doctor ya counsellor agla sahi qadam hai, aur kabhi unsafe mehsoos ho to emergency number call karein.' },
      { id: 'mind.games', keys: ['brain games', 'speed flash', 'brain training', 'reaction test', 'memory games', 'brain score'],
        en: 'Brain games make you better at the game itself, rarely at anything else, so enjoy them. Speed Flash is modelled on a speed task from a large trial in older adults. Exercise, sleep and time with people do more for your brain.',
        roman: 'Brain games zyada tar usi game mein behtar banate hain, baqi cheezon mein kam, to maze se khelein. Speed Flash bari umar ke logon par hui ek bari trial ke speed task par bana hai. Dimagh ke liye exercise, neend aur logon ke saath waqt zyada faida dete hain.' },
      { id: 'mind.quran', keys: ['quran memorisation', 'hifz', 'memorise surah', 'name of allah', 'surah', 'quran playback', 'dua'],
        en: 'Mind has Quran memorisation with spaced review, and whole-surah playback with Urdu that works offline. Home shows a name of Allah each day with a short verse.',
        roman: 'Mind mein spaced review ke saath Quran hifz, aur Urdu ke saath poori surah ki playback hai jo offline chalti hai. Home par roz Allah ka ek naam aur chhoti ayat aati hai.' },
    ] },

  /* ---------------- Habits (neuroscience) ---------------- */
  { id: 'habits', dept: 'habits', title: 'Habits', where: 'Home: habit cards and QK\'s habits tick list; Brain section lessons.',
    what: 'Behavioural levers with evidence: morning daylight, a caffeine cut-off well before bed, a wind-down, a consistent wake time, habit stacking. QK can assign habits (steps, bed by a time, water, protein, custom) that you tick on Home with an optional reminder. Weekly promise, a way back after days off, walking journeys.',
    wont: 'No brain-training or "rewire your brain" claims.',
    keys: ['habit', 'habits', 'routine', 'discipline', 'consistency', 'dopamine'],
    faqs: [
      { id: 'hab.science', keys: ['habits', 'build a habit', 'habit stacking', 'discipline', 'consistency', 'dopamine', 'dopamine detox', 'neuroscience', 'aadat', 'morning routine', 'morning light', 'based on science', 'science behind habits', 'evidence for habits'],
        en: 'Habits stick best when they\'re tied to something you already do (habit stacking) and made small. The app\'s habit cards use the levers with evidence: morning daylight, caffeine about 6 hours before bed, a wind-down and a steady wake time. "Dopamine detox" is mostly marketing.',
        roman: 'Aadat tab pakki hoti hai jab kisi pehle se ki jane wali cheez se jori jaye (habit stacking) aur chhoti ho. App ke habit cards saboot wale tareeqe use karte hain: subah ki roshni, sone se taqreeban 6 ghante pehle caffeine band, wind-down aur roz ek waqt uthna. "Dopamine detox" zyada tar marketing hai.' },
      { id: 'hab.coach', keys: ['my habits', 'habits from qk', 'tick habits', 'habit reminder', 'assigned habits'],
        en: 'Habits QK sets for you (daily steps, bed by a time, water, protein or your own) show as a tick list on Home, with an optional daily reminder at a time you pick. Your ticks go back to QK.',
        roman: 'QK jo habits dete hain (rozana steps, waqt par sona, paani, protein ya koi aur) Home par tick list ke tor par aati hain, aap ke chune waqt par optional reminder ke saath. Aap ke ticks QK tak jate hain.' },
      { id: 'hab.promise', keys: ['breaking my promises', 'promises to myself', 'keep my promise', 'break my promise', 'weekly promise', 'promise', 'accountability', 'streak', 'stay consistent', 'consistent', 'walking rewards', 'walking journeys', 'journeys', 'journey', 'lahore to islamabad', 'steps journey'],
        en: 'You set a weekly promise and see where you stand against it, with a count of weeks kept and a way back after days off. Steps turn into journeys people know, like walking from Lahore to Islamabad.',
        roman: 'Har hafte ek wada kijiye aur dekhiye progress kahan tak hai, poore kiye hue hafton ki ginti ke saath aur chhutti ke baad wapsi ka raasta. Steps jani pehchani raahon mein badalte hain, jaise Lahore se Islamabad paidal.' },
    ] },

  /* ---------------- Ramadan ---------------- */
  { id: 'ramadan', dept: 'ramadan', title: 'Ramadan', where: 'Ramadan mode (suggested about 7 days before), the faith card on Home, prayer times.',
    what: 'Training moves to after iftar or just before it, sessions are capped at about 45 minutes with a set fewer, and water and protein are split between suhoor and iftar. Quran khatam planner, Ramadan day count, duas, prayer times worked out on the phone, training around taraweeh. Women can log "not fasting today" privately.',
    wont: 'Not the time to cut harder; medical conditions and fasting go to QK and a doctor.',
    keys: ['ramadan', 'roza', 'roze', 'rozay', 'fasting', 'iftar', 'suhoor', 'sehri', 'taraweeh'],
    faqs: [
      { id: 'ram.train', keys: ['ramadan', 'training in ramadan', 'roza workout', 'roze mein workout', 'roze', 'roza', 'rozay', 'while fasting', 'fasting', 'when to train ramadan', 'iftar workout', 'fasting gym', 'ramadan mode', 'sehri', 'ramadan mein gym', 'ramzan', 'ramzan mein gym', 'roze mein gym', 'roza mein gym', 'sehri mein kya khaun', 'sehri mein kya', 'iftar mein kya khaun', 'suhoor', 'iftar'],
        en: 'In Ramadan mode, training moves to after iftar or just before it, sessions are capped at about 45 minutes with a set fewer, and water and protein are split between suhoor and iftar. The app suggests it about 7 days before Ramadan.',
        roman: 'Ramadan mode mein training iftar ke baad ya thora pehle hoti hai, session taqreeban 45 minute aur ek set kam, aur paani aur protein suhoor aur iftar mein baant diye jate hain. App Ramadan se taqreeban 7 din pehle isay suggest karti hai.' },
      { id: 'ram.weight', keys: ['ramadan weight', 'lose weight in ramadan', 'weight in ramadan', 'eid weight', 'cut in ramadan', 'cut harder', 'weight down in ramadan', 'dropped in ramadan', 'ramadan mein weight', 'ramzan mein weight', 'ramadan weight loss', 'roza mein weight', 'roze mein weight', 'rozay mein weight', 'roza weight', 'roze weight', 'fasting mein weight', 'fasting weight', 'weight while fasting', 'roza rakh kar weight', 'roze rakh kar weight', 'roze se weight'],
        en: 'In Ramadan weight usually dips 1–1.5 kg, mostly water and less food in the gut, and comes back within weeks of Eid. So it\'s not the time to cut harder.',
        roman: 'Ramadan mein weight aam tor par 1–1.5 kg kam hota hai, zyada tar paani aur pet mein kam khana, aur Eid ke chand hafton mein wapas aa jata hai. Is liye yeh zyada sakht diet ka waqt nahi.' },
      { id: 'ram.worship', keys: ['khatam', 'khatam planner', 'quran in ramadan', 'prayer times', 'prayer', 'namaz', 'auqaat', 'namaz times', 'taraweeh', 'not fasting', 'period ramadan', 'ramadan dua'],
        en: 'There\'s a Quran khatam planner, the Ramadan day count and duas on Home, and prayer times worked out on your phone with nothing uploaded. Women can log "not fasting today" privately, and the fasting rules switch off that day.',
        roman: 'Quran khatam planner, Home par Ramadan ki ginti aur duayein, aur namaz ke auqaat aap ke phone par nikalte hain, kuch upload nahi hota. Khawateen chupke se "aaj roza nahi" log kar sakti hain, aur us din roze wale rules band ho jate hain.' },
    ] },

  /* ---------------- DNA ---------------- */
  // 25 Dec 2026 (five-star roadmap, Longevity gap 6): Genes launched on 23 Dec 2026 as a guide and a private note
  // (js/genes.js). This entry said "DNA is coming soon" and promised trait reading, which contradicted the live screen.
  // It now says only what js/genes.js does (its NEVER and SEE lines). The ids are unchanged so routing still works.
  { id: 'dna', dept: 'dna', title: 'Genes (a guide and your own note)', where: 'Longevity → Genes.',
    what: 'A plain guide to what a gene report can and cannot tell you, and what to ask before buying a test. Adults can keep a short private note about a result they already have from a clinic or lab. It is locked on the phone and the app does not read it.',
    wont: 'The app does not order gene tests, read DNA files, explain variants or give risk scores. Nothing in Genes changes your plan.',
    keys: ['dna', 'genes', 'genetic', 'gene test', '23andme'],
    faqs: [
      { id: 'dna.status', keys: ['dna', 'dna test', 'genes', 'genetic test', 'genetics', 'gene', '23andme', 'upload dna', 'dna report', 'dna feature', 'genes wala', 'import'],
        en: 'Genes is live in Longevity as a guide: what a gene report can and cannot tell you, and what to ask before you pay for a test. The app does not read DNA files, so a 23andMe file or any other raw DNA file cannot be uploaded. If you are 18 or over and already have a result from a clinic or lab, you can keep a short private note about it there. It stays locked on your phone, the app does not read it, and nothing in Genes changes your plan.',
        roman: 'Genes ab Longevity mein aik guide ke taur par maujood hai: gene report kya bata sakti hai aur kya nahi, aur test khareedne se pehle kya poochna chahiye. App DNA files nahi parhti, is liye 23andMe ya koi bhi raw DNA file upload nahi ho sakti. Agar aap 18 saal ya us se zyada ke hain aur aap ke paas kisi clinic ya lab ka result pehle se hai, to aap wahan us ka chhota sa private note rakh sakte hain. Woh aap ke phone par locked rehta hai, app usay nahi parhti, aur Genes ki koi cheez aap ka plan nahi badalti.' },
      { id: 'dna.disease', keys: ['disease genes', 'brca', 'cancer gene', 'cancer risk', 'dna risk', 'alzheimer', 'apoe', 'will dna predict', 'dna se bimari', 'bimari ka pata', 'disease'],
        en: 'The app does not read disease-risk genes, or any genes at all: it never reads a DNA file, explains a variant or gives a risk score, and nothing in Genes changes your plan. What a gene result means for you is for a genetic counsellor or your doctor. For medical genetic testing, talk to your doctor.',
        roman: 'App bimari ke risk wale genes nahi parhti, balke koi bhi genes nahi parhti: yeh kabhi DNA file nahi parhti, variant nahi samjhati aur risk score nahi deti, aur Genes ki koi cheez aap ka plan nahi badalti. Aap ke liye gene result ka kya matlab hai, yeh genetic counsellor ya aap ke doctor batayenge. Medical genetic testing ke liye doctor se baat karein.' },
    ] },

  /* ---------------- Coach ---------------- */
  { id: 'coach', dept: 'coach', title: 'QK, the coach link and the dashboard', where: 'Settings → Connect to your coach; the coach card; the chat button.',
    what: 'QK is the human coach. Connecting shares numbers with him (training, food totals and dish names, steps, profile, pain and injury flags, a weekly summary); videos and photos aren\'t sent. He reads every chat, can reply himself, sets habits, approves Performance Lab drafts and can lock a day. Muhammad stays quiet while QK is chatting.',
    wont: 'The coach server is switched off for now, so the coach link isn\'t live yet.',
    keys: ['qk', 'coach', 'talk to qk', 'connect coach', 'dashboard'],
    faqs: [
      { id: 'coach.connect', keys: ['connect to coach', 'connect qk', 'join coach', 'coach link', 'what does qk see', 'qk see', 'what does my coach see', 'share with coach', 'is qk watching', 'my photos', 'qk dekh', 'dekh sakte'],
        en: 'Connect to your coach in Settings. It shares numbers with QK: your training, food totals and dish names, steps, profile, pain and injury flags and a weekly summary. Videos and photos aren\'t sent: they stay on your phone. The coach server is still being set up, so the link isn\'t live yet.',
        roman: 'Settings mein Connect to your coach karein. Is se QK ko numbers jate hain: training, khane ke totals aur dishon ke naam, steps, profile, dard aur chot ke flags aur haftawar summary. Videos aur photos nahi jatin, phone par hi rehti hain. Coach server abhi set up ho raha hai, is liye link abhi live nahi.' },
      { id: 'coach.reply', keys: ['talk to qk', 'reply from qk', 'does qk read', 'read these chats', 'chats', 'qk himself', 'when will qk reply', 'qk kab reply', 'real coach', 'message qk', 'not the bot', 'qk not'],
        en: 'QK reads every chat and can reply himself at any time; while he\'s chatting with you, I stay quiet. I can\'t promise exactly when he\'ll reply, but anything that needs him is flagged for him.',
        roman: 'QK har chat parhte hain aur kabhi bhi khud reply kar sakte hain; jab woh aap se baat kar rahe hon main khamosh rehta hoon. Main waqt ka wada nahi kar sakta, lekin jo cheez un ki ho woh un ke liye flag hoti hai.' },
      { id: 'coach.style', keys: ['chat style', 'talk formally', 'formal', 'formally', 'slang', 'no slang', 'slang mat', 'professional tone', 'professional', 'change how you talk', 'desi style', 'desi', 'tone', 'formal baat', 'baat karo', 'talk more formally'],
        en: 'You can pick how I talk in your Profile: Match, Professional, Friendly or Desi. Professional and Friendly keep it slang-free.',
        roman: 'Profile mein chun lijiye ke main kaise baat karun: Match, Professional, Friendly ya Desi. Professional aur Friendly mein slang nahi hota.' },
    ] },

  /* ---------------- Settings and privacy ---------------- */
  { id: 'privacy', dept: 'privacy', title: 'Settings and privacy', where: 'Your progress page → Settings; Privacy policy linked from sign-up, Settings and the coach card.',
    what: 'Your data lives on your phone; cycle data is encrypted; Face lock for body photos (and cycle and journal if you switch it on); Delete all data in Settings; Apple Health is read only; under-18s are never sent to outside AI (food photo, AI chat, server voice); runs private by default with privacy zones.',
    wont: 'No account or cloud backup yet: data is lost with the phone. No ads data sale. Coach link and cloud features are off until the server is set up.',
    keys: ['privacy', 'data', 'settings', 'delete', 'backup', 'face lock'],
    faqs: [
      { id: 'priv.where', keys: ['where is my data', 'is my data safe', 'privacy', 'who sees my data', 'data stored', 'is it private', 'data sell', 'mera data', 'stored', 'servers', 'where is my data', 'kept', 'info stored', 'my information'],
        en: 'Your data lives on your phone. Cycle data is encrypted, camera video never leaves the phone, and nothing goes to the coach unless you connect. The privacy policy is linked from sign-up, Settings and the coach card.',
        roman: 'Aap ka data aap ke phone par rehta hai. Cycle data encrypted hai, camera video phone se bahar nahi jati, aur connect kiye baghair coach ko kuch nahi jata. Privacy policy sign-up, Settings aur coach card se linked hai.' },
      { id: 'priv.delete', keys: ['delete my data', 'delete account', 'erase everything', 'reset app', 'data delete', 'remove my data'],
        en: 'Settings has Delete all data, which wipes everything the app stored on this phone. There\'s no account backup yet, so deleted data can\'t be brought back.',
        roman: 'Settings mein Delete all data hai jo is phone par app ka sab kuch mita deta hai. Abhi account backup nahi, to mita hua data wapas nahi aata.' },
      { id: 'priv.backup', keys: ['back up my data', 'backup my data', 'back up', 'make a backup', 'backup', 'new phone', 'change phone', 'lost phone', 'transfer data', 'sync to cloud', 'icloud', 'lose my phone', 'lost my phone', 'move my data', 'new phone', 'switching phones', 'keep my history', 'transfer my data', 'change phone'],
        en: 'There\'s no account or cloud backup yet, so data stays with this phone and is lost with it. Backup comes once the server is switched on.',
        roman: 'Abhi account ya cloud backup nahi, to data isi phone par rehta hai aur phone ke saath chala jata hai. Server on hone par backup aayega.' },
      { id: 'priv.lock', keys: ['face lock', 'face id', 'lock photos', 'hide photos', 'body photos private', 'passcode', 'photos lock', 'lock ho', 'lock my'],
        en: 'Face lock uses your phone\'s own Face ID, fingerprint or passcode for private things: body photos first, and cycle and journal if you switch it on.',
        roman: 'Face lock aap ke phone ka apna Face ID, fingerprint ya passcode private cheezon ke liye use karta hai: pehle body photos, aur chahein to cycle aur journal bhi.' },
      { id: 'priv.settings', keys: ['what can my coach see', 'coach see and how do i change', 'change what my coach sees', 'settings', 'where is settings', 'settings kahan', 'notifications', 'turn off notifications', 'reminders off', 'privacy options', 'privacy settings', 'permissions', 'privacy controls'],
        en: 'Settings is at the bottom of Your progress: tap your name at the top, then Settings. Reminders, Apple Health, Face lock, Blood test reminders, standard tracking and Delete all data are there.',
        roman: 'Settings Your progress ke neeche hai: oopar apna naam dabayein, phir Settings. Reminders, Apple Health, Face lock, Blood test reminders, standard tracking aur Delete all data wahan hain.' },
      { id: 'priv.ai', keys: ['is my data sent to ai', 'gemini', 'chatgpt', 'openai', 'ai privacy', 'does ai see my data', 'under 18 ai', 'chatgpt', 'claude', 'openai', 'gemini', 'ai company', 'ai see', 'read what i type'],
        en: 'Most of the app runs on your phone with no AI. Anything sent to an AI server (food photo, AI chat replies, server voice) is adults-only and needs your consent; under-18s and unknown ages are never sent.',
        roman: 'App ka zyada hissa aap ke phone par baghair AI ke chalta hai. Jo cheez AI server ko jaye (food photo, AI chat, server voice) sirf adults ke liye aur aap ki ijazat se; 18 se kam ya na-maloom umar walon ka kuch nahi jata.' },
    ] },

  /* ---------------- Pricing ---------------- */
  { id: 'pricing', dept: 'pricing', title: 'Price and payments', where: '—',
    what: 'The app isn\'t released: there is no price, subscription or payment yet. Money questions go to QK.',
    wont: 'Muhammad never quotes a price or handles payments.',
    keys: ['price', 'cost', 'subscription', 'free', 'pay', 'fees'],
    faqs: [
      { id: 'price.what', keys: ['price', 'how much does it cost', 'cost', 'subscription', 'is it free', 'kitne paise', 'fees', 'monthly fee', 'premium', 'pricing', 'paid', 'kitne ki', 'kitne ki hai', 'app kitne'],
        en: 'There\'s no price, subscription or payment in the app yet: it hasn\'t launched. I\'ve passed your question to QK so he can tell you himself.',
        roman: 'Abhi app mein koi price, subscription ya payment nahi: yeh launch nahi hui. Maine aap ka sawal QK ko bhej diya hai, woh khud batayenge.' },
    ] },
];

/* ---------------- Flattened FAQ list and matching ---------------- */
export const KB = Object.freeze(FEATURES.flatMap(f => f.faqs.map(q => ({ ...q, feature: f.id, dept: f.dept }))));
export const kbEntry = id => KB.find(e => e.id === id) || null;
export const feature = id => FEATURES.find(f => f.id === id) || null;

const norm = s => String(s || '').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9؀-ۿ.+% -]/g, ' ').replace(/(\D)\.|\.(\D)/g, '$1 $2').replace(/\s+/g, ' ').trim();
const STOP = new Set(('the a an is are am was be to of in on for and or my me i it this that with do does did you your can how what which where when why should would will ' +
  'just please plz pls muhammad bhai yaar yar bro sis hey hi ok okay ka ki ke ko se hai hain mein main kya kaise ho app get use need want ' +
  'about tell show there any have has from at by as so if not no yes am im its kar karun karna karo hoon hun mujhe mera meri mere aap ap one question quick sorry bother ' +
  'thanks fr ngl sunein acha ji salam assalam alaikum muhammad wala wali kab kahan kitna kitni kyun lun using used go goes going um uh erm basically actually literally yeah').split(' '));
const words = s => norm(s).split(' ').filter(w => w && !STOP.has(w) && w.length > 1);
const stemW = w => { const v = w.replace(/(ing|ies|es|s|ed)$/, ''); return v.length >= 5 ? v : w; }; // "fasting" stays whole, so "fsating" still matches it
// Sound key for Roman Urdu and South Asian English spellings (from js/foodvoicematch.js fold(), copied so this file stays
// small): "kia" = kya, "nai" = nahi, "chaiye" = chahiye, "kese" = kaise, "vazan" = wazan.
const fold = w => String(w || '').toLowerCase()
  .replace(/chh/g, 'ch').replace(/([kgtdbjp])h/g, '$1').replace(/ph/g, 'f').replace(/ck/g, 'k').replace(/q/g, 'k')
  .replace(/c(?!h)/g, 'k').replace(/w/g, 'v').replace(/z/g, 'j').replace(/ee|ea|ie/g, 'i').replace(/oo|ou/g, 'u')
  .replace(/aa/g, 'a').replace(/(ay|ey|ai)$/g, 'e').replace(/ai(?=[^aeiou])/g, 'e').replace(/ya$/, 'ia').replace(/y$/g, 'i')
  .replace(/h$/, '').replace(/(.)\1+/g, '$1');
// Words people use for the same thing (English, Roman Urdu, brand names). A query word also matches its group's words.
const SYN_GROUPS = [
  'workout workouts training session sessions exercise exercises gym', 'programme program plan routine schedule',
  'photo photos picture pic pics snap image', 'video videos recording recordings clip clips footage film filming record',
  'delete erase wipe remove clear', 'price cost costs pay paid subscription fee fees charge charged paise kitne monthly',
  'diary journal', 'period periods cycle menstrual menses haiz', 'pulse heartbeat dharkan heart', 'sunscreen sunblock spf',
  'pimple pimples acne spots breakout breakouts dane', 'weight wazan vazan kilos kg', 'calorie calories kcal',
  'sleep neend sleeping', 'water paani pani', 'food khana meal meals eat eating', 'coach trainer', 'urdu punjabi hindi',
  'watch fitbit garmin whoop oura ring wearable', 'android samsung pixel galaxy', 'fasting roza roze fast', 'ramadan ramzan',
  'phone iphone mobile', 'lock passcode fingerprint pin', 'mood feel feeling feelings', 'fever cold flu sick bimar ill illness',
  'precise accurate exact accuracy', 'upload import attach add', 'recipe dish', 'lighter light easier easy', 'hair baal',
  'skin jild', 'biological bio', 'dna genes genetic ancestry 23andme', 'doctor gp physician', 'dumbbells kettlebell home flat apartment',
  'counted count counting reps rep', 'results result report reports', 'blood bloods labs lab', 'tablets pills capsules',
  'physio physiotherapist', 'ovulate ovulation fertile', 'remind reminder reminders', 'automatic automatically auto',
  'lift lifts lifting deadlift deadlifts bench squat squats lunge lunges press', 'breakfast lunch dinner snack snacks nashta',
  'football soccer cricket hockey match game games sport sports', 'marathon 5k 10k jog jogging race running run',
  'release released launch launched available', 'bot robot ai human person real', 'shred app application',
  'sync syncing synced connect connected link linked', 'heavier heavy gained gain bloated',
  'biryani karahi nihari haleem paratha roti daal curry salan desi', 'therapist counsellor counselor psychologist',
  'kid kids child children son daughter teen teenager', 'face selfie scan', 'stress anxious anxiety tension',
  'info information data details stuff', 'server servers cloud online uploaded', 'trend trends pattern patterns insight insights',
];
const FOLDS = new Map(), foldC = w => { let f = FOLDS.get(w); if (f === undefined) { f = fold(w); FOLDS.set(w, f); } return f; };
const SYN = new Map(); for (const g of SYN_GROUPS) { const ws = g.split(' '); for (const w of ws) SYN.set(w, [...(SYN.get(w) || []), ...ws.filter(x => x !== w)]); }
// Every FAQ's key words; IDF so a rare word ("minoxidil", "23andme") counts more than a common one ("food").
const FAQ_WORDS = KB.map(e => [...new Set(e.keys.flatMap(words).map(stemW))]);
const VOCAB = [...new Set(FAQ_WORDS.flat())], QCACHE = new Map();
const ANS_WORDS = KB.map(e => new Set([e.en, e.roman || ''].flatMap(words).map(stemW)));
const KEYS = KB.map(e => e.keys.map(k => norm(k)).filter(k => k.includes(' ')));
// Document frequency over each FAQ's keys and answer together: a word most answers use ("add", "daily") counts for little.
const DF = new Map(); KB.forEach((e, i) => { for (const w of new Set([...FAQ_WORDS[i], ...ANS_WORDS[i]])) DF.set(w, (DF.get(w) || 0) + 1); });
const IDF = w => 1.15 * Math.log(1 + KB.length / (DF.get(w) || 1)); // scaled to keep the score thresholds where they were
// A feature's own words ("hair", "rehab", "ramadan"): finding one lifts every FAQ of that feature a little. Only words
// no other feature uses count ("face" is in both Skin and Face lock, so it lifts neither).
const FEAT_ALL = new Map(FEATURES.map(f => [f.id, new Set([...f.keys, ...f.faqs.flatMap(q => q.keys)].flatMap(words).map(stemW))]));
const FEAT_WORDS = new Map(FEATURES.map(f => [f.id, new Set(f.keys.flatMap(words).map(stemW).filter(w => FEATURES.every(g => g.id === f.id || !FEAT_ALL.get(g.id).has(w))))]));
function dl(a, b) { // Damerau–Levenshtein (optimal string alignment)
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
const NEAR = new Map();
const near = (q, w) => {
  if (q === w || q.replace(/s$/, '') === w.replace(/s$/, '')) return true;
  if (q.length >= 3 && w.length >= 3 && foldC(q) === foldC(w)) return true;
  const m = Math.min(q.length, w.length);
  if (!(m >= 5 && q[0] === w[0] && Math.abs(q.length - w.length) <= 2)) return false; // the cheap tests first: most pairs stop here
  const k = q + '|' + w; let v = NEAR.get(k); if (v !== undefined) return v;
  v = dl(q, w) <= (m >= 8 ? 2 : 1); // "love" is not "lose"
  if (NEAR.size > 50000) NEAR.clear(); NEAR.set(k, v); return v;
};

/** Score every FAQ for this text: each word of the message counts once, at the IDF of its best key word (typos allowed);
 *  a whole key phrase adds a bonus; a word naming the feature itself adds a little. */
const TAIL_WORDS = 10, TAIL_BOOST = 1.15, TAIL_DAMP = 0.6; // our judgement, tuned on tests/muhammad/questions.jsonl and heldout.jsonl (dev)
export function retrieve(text, { limit = 3, min = 4 } = {}) {
  const all = scoreAll(text), ill = coldThing(text) ? KB.findIndex(e => e.id === 'rec.ill') : -1; // "a cold shower" shares one word with "a cold"
  // A long message or two questions in one: the clause that asks counts most, the rest a little ("long story… anyway, how do I…").
  const parts = String(text || '').split(/[.?!\n;]+|,\s*(?=(?:also|and|but|anyway|so)\b)|\b(?:also|and another thing|aur haan|oh and|anyway|btw|mera sawal (?:ye|yeh) hai)\b/i)
    .map(x => x && x.trim()).filter(x => x && words(x).length >= 2);
  const W = words(text);
  if (parts.length > 1 && W.length > 10) {
    const per = parts.map(scoreAll);
    all.forEach((s, i) => { all[i] = Math.max(...per.map(p => p[i])) + 0.25 * s; });
  }
  // A long message in one breath ("long story, work has been crazy and is there a list of exercises"): the question is
  // nearly always at the end, so the last few words are also read on their own and count a little more than the
  // preamble (14 Dec 2026 5/5 work, mind and support: rambling held-out messages were answered from the preamble).
  if (W.length > 12) {
    const raw = String(text || '').trim().split(/\s+/), tail = scoreAll(raw.slice(-TAIL_WORDS).join(' '));
    const top = Math.max(...tail);
    if (top >= min) all.forEach((s, i) => { all[i] = Math.max(s * (tail[i] >= min ? 1 : TAIL_DAMP), tail[i] * TAIL_BOOST + 0.25 * s); });
  }
  // The app tour matches generic words ("how does … work", "feature"): any specific FAQ that also fits goes first.
  // (a specific FAQ scoring 6+, or one whose feature the message names: "the hair tracking feature").
  if (ill >= 0) all[ill] = 0;
  const oi = KB.findIndex(e => e.id === 'app.overview'), named = featuresNamed(text);
  let rest = 0; all.forEach((v, i) => { if (i !== oi && (v >= 6 || (v >= 4 && named.has(KB[i].feature) && KB[i].feature !== 'app'))) rest = Math.max(rest, v); });
  if (oi >= 0 && rest) all[oi] = Math.min(all[oi], rest - 0.1);
  const out = [];
  KB.forEach((e, i) => { if (all[i] >= min) out.push({ e, s: all[i] }); });
  return out.sort((a, b) => b.s - a.s).slice(0, limit);
}
const NAMES = new Map(); // one word of a message → the features it names, worked out once (27 Dec 2026)
function featuresNamed(text) {
  const q = new Set(words(text).map(stemW)), feat = new Set();
  for (const x of q) {
    let ids = NAMES.get(x);
    if (!ids) { ids = []; for (const [id, ws] of FEAT_WORDS) for (const w of ws) if (near(x, w)) { ids.push(id); break; } if (NAMES.size > 5000) NAMES.clear(); NAMES.set(x, ids); }
    for (const id of ids) feat.add(id);
  }
  return feat;
}
// 25 Dec 2026 (Brief 01 section 2C): a place says WHERE a question is about, never WHAT it asks. "What is the weahter
// in dubai" used to be answered with the vitamin D FAQ, because "dubai" is a rare word in that FAQ's keys and was the only
// word that matched. Rule [J]: when a FAQ's only evidence is place words and the message holds any other content word,
// that FAQ is not offered (refuse to guess). A message that is only the place ("is this for pakistan?") still matches.
const PLACE_WORDS = new Set(('dubai uae emirates sharjah ajman abudhabi abu dhabi alain fujairah gulf karachi lahore islamabad rawalpindi pindi peshawar ' +
  'quetta multan faisalabad sialkot hyderabad pakistan pak pakistani saudi riyadh jeddah doha qatar kuwait oman muscat bahrain london uk').split(' ').map(w => stemW(w)));
export const isPlaceWord = w => PLACE_WORDS.has(stemW(String(w || '').toLowerCase()));
// Bleeding after the menopause is its own answer: an ordinary heavy period must never get it (29 Dec 2026).
const AFTER_MENO = /menopaus|\bno periods? (?:for|in|since)\b.*\b(?:years?|yrs?|1[2-9]|[2-9]\d) ?(?:months?)?\b|periods? band/i;
function scoreAll(text) {
  const t = ` ${norm(text)} `, q = [...new Set(words(text).map(stemW))];
  const feat = featuresNamed(text);
  const place = q.map(x => PLACE_WORDS.has(x)), otherContent = place.some(p => !p);
  // Each query word against the whole vocabulary once: vocabulary word → its weight for this query word.
  const hits = q.map(x => {
    let m = QCACHE.get(x); if (m) return m;
    m = new Map(); const alts = [x, ...(SYN.get(x) || [])];
    for (const w of VOCAB) for (const a of alts) if (near(a, w)) { m.set(w, IDF(w) * (a === x ? 1 : 0.85)); break; }
    if (QCACHE.size > 5000) QCACHE.clear(); QCACHE.set(x, m); return m;
  });
  return KB.map((e, i) => {
    if (e.id === 'cyc.menobleed' && !AFTER_MENO.test(t)) return 0;
    let s = 0, topical = 0;
    for (let j = 0; j < q.length; j++) {
      const x = q[j], m = hits[j];
      let best = 0;
      if (m.size) for (const w of FAQ_WORDS[i]) { const v = m.get(w); if (v > best) best = v; }
      // A word only the answer uses ("recordings", "colours"): a weak hint.
      if (!best && x.length >= 4 && ANS_WORDS[i].has(x)) best = 0.45 * IDF(x);
      s += best; if (!place[j]) topical += best;
    }
    for (const k of KEYS[i]) if (t.includes(` ${k} `)) { s += 1.5 + k.split(' ').length; topical += 1; }
    if (s > 0 && !topical && otherContent) return 0; // only a place matched, and the message asks about something else
    if (s > 0 && feat.has(e.feature)) s += 1.5;
    return s;
  });
}

/** Muhammad's answer for a FAQ: 'en' or 'roman' (Urdu script gets Roman Urdu). */
export function kbAnswer(id, lang = 'en') { const e = kbEntry(id); return e ? (lang === 'en' ? e.en : e.roman || e.en) : null; }

/** For the online model: the features that fit this message, compact. Keeps the prompt small (≤ max chars). */
export function promptSections(text, { limit = 3, max = 1800 } = {}) {
  const hits = retrieve(text, { limit: 6 });
  // The best-matching answers first (the exact facts), then the features they belong to (the surrounding context).
  let out = hits.slice(0, 2).map(r => `Q&A: ${r.e.en}`).join('\n');
  for (const id of [...new Set(hits.map(r => r.e.feature))].slice(0, limit)) {
    const f = feature(id), block = `\n## ${f.title}\nWhere: ${f.where}\nWhat it does: ${f.what}\nWon't do: ${f.wont}`;
    if (out.length + block.length > max) break;
    out += block;
  }
  return out.trim();
}
