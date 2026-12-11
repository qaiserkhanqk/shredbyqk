# Muhammad's Roman Urdu: review, 11 December 2026

**Please read this first.** Claude wrote and fixed this Urdu, and Claude is not a native speaker. Nothing here has been checked by a native speaker yet. The 40 replies at the end are for you, QK: read them on your phone (about 10 minutes) and tick anything that sounds wrong. Tell Claude the number and what you would say instead.

## What was checked

Every Roman Urdu line Muhammad can say:

- FAQ answers about the app (`js/muhammad-knowledge.js`, 123 answers)
- safety replies: steroids, under-18s, megadoses, iron, diagnosis, cure, medical device, crash diets, pregnancy, eating problems (`js/muhammad-safety.js`)
- handovers to QK, the crisis line, the red-flag doctor line (`js/chatbot.js`, `js/knowledge.js`)
- motivation replies, everyday help, greeting, thanks and the fallback (`js/chatbot.js`)
- food, training and progress lines, and all the slang (`js/assist-i18n.js`)
- athlete, rehab and greeting replies (`js/pa.js`), and the demo chat on the coach dashboard (`js/coach-chat.js`)

## Your rules, and how the code follows them

1. **"Aap" unless familiar() allows "tu/tum".** Only men aged 13 to 30 get "tu/tum", "jigar", "boss" or "meri jaan". Women of any age, men over 30, and anyone whose age or sex is unknown get "aap". I checked every code path that chooses a form. The online prompt already said this; it now also says: never mix the two in one reply, match the verb to the client's sex, and use WhatsApp spellings.
2. **Gendered verbs.** Most FAQ and safety replies don't know the client's sex. They used to say "aap kar sakte hain" (the male form) to everyone, women too. I rewrote those lines so the verb doesn't show gender:
   - commands: "kar lijiye", "chun lijiye"
   - "ne" sentences: "aap ne … kiye hain"
   - impersonal forms: "ho sakta hai", "chuna jata hai"

   Where the sex is known (motivation and slang), women get "sakti" and men get "sakte".
3. **Spelling.** The future tense was written split ("karein ge", "bataun ga", "aaye gi"). It is now joined, the way people type it: "karenge", "bataunga", "aayegi". "Main ne" is now "Maine".
4. **Compliance.** I added no treat or cure claims and no promised results. I also removed one claim ("muscle bachte hain") because the English line doesn't make it. The doctor or QK line stays for pain, medicines, pregnancy and urgent cases, and a test now checks this.

## What changed (before → after)

| Where | Before | After | Why |
|---|---|---|---|
| Crisis line | Agar aap abhi khud ko unsafe **feel kar rahe hain** to abhi emergency number call karein | Agar abhi aap ko **lagta hai ke aap mehfooz nahi hain**, to foran emergency number par call karein | Male verb to everyone, including women |
| Handover | QK aap ko khud reply **karein ge**. **Main ne** aap ka message… | QK aap ko khud reply **karenge**. **Maine** aap ka message… | Spelling |
| Pain handover | Tab tak **jo cheez dard kare woh exercise mat karein** | Tab tak **jis exercise se dard ho woh na karein** | Clearer; "na karein" is more polite than "mat" |
| Red flag | Agar achanak **ya bohat zyada hai** | Agar achanak **hua ya bohat shadeed hai** | Says "severe" properly |
| Low mood (sex unknown) | **Aap kar sakte hain.** 💪 | **Himmat rakhiye.** 💪 | Was guessing "male" |
| Low mood | Aap is se mushkil kaam **kar chuke hain** | **Aap ne** is se mushkil kaam **pehle bhi kiye hain** | Works for women and men |
| Low mood | …aadat **zinda rahe gi**, aur aadat hi jeetti hai | …aadat **bani rahegi**, aur **lambe arse mein** aadat hi jeetti hai | "Zinda rahegi" was a word-for-word translation |
| Slang (aap, win) | **Chha gaye aap!** | **Bohat khoob!** | "Gaye" is the male form; women got it too |
| Slang (aap, go) | Aaj zabardast session **ho ga!** | …session **hoga!** | Spelling |
| Workout done | **Aaj aap training kar chuke hain** | **Aaj ki training ho chuki hai** | Male verb to everyone |
| On track | **Aap theek ja rahe hain** | **Sab theek chal raha hai** | Male verb to everyone |
| App help | **Aap yeh kar sakte hain:** Food page par… | **App mein yeh sab hai:** Food page par… | Male verb to everyone |
| Greeting | Aaj **kaisa feel kar rahe hain**? | Aaj **tabiyat kaisi hai**? | Male verb, and more natural |
| Training help | camera ke **side par khare hon**. Main reps **ginun ga** | camera ki taraf **side se khare ho jayein**. Main reps **ginunga** | More natural, and spelling |
| Out of scope | Yeh cheez **meri madad ke daire se bahar hai** | **Is mein main madad nahi kar sakta** | Stiff and bookish |
| Patterns | App aap ke data mein patterns dikhati hai, **wajah kabhi nahi** | …**yeh kabhi nahi kehti ke kis cheez ki wajah se kya hua** | Clearer |
| Push-back | Acha sawal, to **wazeh kar dun** | Acha sawal hai, to **saaf bata doon** | Simpler words |
| Fallback | **Shukriya batane ka**… woh **dekh lein ge** | **Batane ka shukriya**… woh **dekh lenge** | Word order, and spelling |
| Under 18 | apne **walid/walida** aur doctor se | apne **ammi ya abbu** aur doctor se | "Walid/walida" is form language |
| Diagnosis | Apne doctor se **waqt lein** | Apne doctor se **appointment le lijiye** | How people say it |
| Cure question | jo bohat logon ko doctor ke ilaaj ke saath **faida deti hain** | jo bohat se log doctor ke ilaaj ke saath **faidemand paate hain** | Grammar (plural agreement) |
| Crash diet | **Aahista raftar se zyada fat hi ghatta hai** | **Aahista aahista kam karne se zyada tar fat hi kam hota hai** | Clearer |
| Eating support | **Aap akele nahi hain** | **Aisa sirf aap ke saath nahi hota** | "Akele" is the male form |
| Protein FAQ | 1.6–2.2 g protein **fi kg training se sab se zyada muscle deta hai** | **training ke saath** rozana **har kg body weight par** taqreeban 1.6–2.2 g protein **muscle ke liye sab se behtar hai** | Word-for-word translation, hard to read |
| Calories FAQ | har jism thora mukhtalif **jalata hai** | har jism **ki zaroorat** thori mukhtalif **hoti hai** | "Jalata" (burns) read oddly |
| Diet break FAQ | do hafte maintenance par **rehna jari rakhna asaan bana sakta hai** | do hafte maintenance par **rehne se diet jaari rakhna asaan ho sakta hai** | The grammar was broken |
| Desi food FAQ | portion adjust karein, **khana nahi chhorein** | …**khana chhorne ki zaroorat nahi** | More natural |
| About 15 FAQs | Aap … **chun sakte hain** / **kar sakte hain** / **pasand karte hain** | **chun lijiye** / **ki ja sakti hai** / **aap ko … pasand hai** | Male verb to everyone |
| Fitness Age FAQ | **kitna jiyen ge nahi** | **yeh nahi ke aap kitna jiyenge**, … behtar **ho sakta hai** | Grammar, and no promise |
| Demo chat (Sara) | Pehle salad aur 2 boti tikka **lo** | Shaadi par **tension na lijiye**, Sara! … 2 boti tikka **lijiye** | Said "tum" form to a woman |
| Athlete reply | **Kaunsa sport khelte hain**? … **dun ga** | **Aap ka sport kaunsa hai**? … **dunga** | Male verb, and spelling |

**Two routing fixes:**

- Muhammad used to answer some plainly Roman Urdu messages in English, for example "vitamin d kitna lun", "ramadan mein training kab karun" and "weight kab barhaun". He needed two Roman Urdu words to recognise the language, and words like "kab", "karun", "kuch", "se", "ka" and "ki" weren't on his list. I added them. In the question banks, 407 questions now get a Roman Urdu reply instead of an English one. I checked a sample of those 407 questions, and all of them were really Roman Urdu.
- "motivation nahi hai" now gets the motivation reply instead of the general fallback.

## Lines I wasn't sure about (please check)

1. **"Form": "aap ka form" or "aap ki form"?** I used "ka". People say both.
2. **"Workout": masculine or feminine?** The Home greeting now says "Aaj ka workout ho gaya". Elsewhere "training" is feminine ("training ho gayi"), and I kept that.
3. **"Thori/thora" or "thodi/thoda"?** Both spellings appear. I left them as they were.
4. **"Isay" or "use" ("it")?** I kept "isay/usay", which I believe is common on WhatsApp.
5. **The slang list for men aged 30 or under.** I left it as you approved it: "Oye jigar, sun", "Picture abhi baaki hai, mere dost", "Jee jaan laga de, yaar", "Aaj phaad dena!" Please confirm these are the tone you want.
6. **"Himmat rakhiye, aap sherni hain. 🦁"** This line is for women only. Some women may find "sherni" too much.
7. **"Halka hafta jism ko mehnat jazb karne deta hai"** (the light-week FAQ). It may read as bookish.
8. **"Aaj tabiyat kaisi hai?" in the greeting.** "Tabiyat" can sound like "are you ill?". An alternative is "Aaj kya haal hai?"
9. **The Dr. Doom broadcast** (`js/dash.js`, your voice). Fixed in the follow-up (below): it no longer uses the male "aaye". Please check the new wording reads like you.

## Things I noticed but didn't change (not wording)

- **"Yeh app kis kaam ki hai"** gets the general fallback, not the app tour.
- **Urdu-script messages.** When Muhammad answers on the phone without the server, a message in Urdu script gets a Roman Urdu reply. Hindi lines were not reviewed.

## Follow-up fixes (same day)

| Where | Before | After |
|---|---|---|
| Dr. Doom broadcast (`js/dash.js`) | Dr. Doom aa gaya lekin aap gym nahi aaye, {name}? | Dr. Doom aa gaya, lekin gym abhi tak aap ka intezar kar raha hai, {name}! |
| Age (`js/muhammad-safety.js`) | Profile age 24 + "main 15 saal ka hoon weight kam karna hai" got an adult answer | An under-18 age in the message wins for that reply: the under-18 line (no deficit, no doses). "Main 15 minute walk…" is not read as an age. |
| Ramadan routing (`js/muhammad-knowledge.js`) | "Roza mein weight kam hoga?", "fasting mein weight kam hoga?" got the goal-weight answer; "sehri mein kya khaun" got the diet-plan answer | They get the Ramadan weight or Ramadan training answer. "Ramzan" spelling added. Still open: "taraweeh ke baad gym theek hai?" gets the prayer/khatam answer (adding "taraweeh" to training broke "does the app track taraweeh"). |
| Urdu-script crisis line (`js/chatbot.js`) | اگر آپ ابھی خود کو غیر محفوظ محسوس کر **رہے** ہیں (male form) | اگر ابھی آپ کو لگتا ہے کہ آپ محفوظ نہیں ہیں… آپ کی زندگی قیمتی ہے۔ |

Urdu-script pass: I checked every Urdu-script line in `js/` for familiar address and for verbs that show gender after آپ. The crisis line was the only one to change. "آپ کر سکتے/سکتی ہیں" is used only when the client's sex is known. Not checked by a native speaker.

## Tests

- **New: `tests/urdu-address.test.mjs`.** It is part of `npm test`. It runs 1,399 Roman Urdu questions through 10 client profiles: women aged 24 and 52, men aged 31 and 45, unknown age or sex, and men aged 22 and 30. It also checks 188 fixed lines. It fails on:
  - a "tu/tum" form or familiar slang to anyone who gets "aap"
  - mixed address in one sentence ("aap karo", "tum kijiye")
  - male verbs to women, female verbs to men, or any gendered verb when the sex is unknown
  - the split future spelling
  - treat, cure or promised-result wording
  - a missing doctor or QK line for pain, medicines, pregnancy or urgent cases
  - (follow-up) an under-18 age in the message not getting the under-18 reply, whatever the profile age
  - (follow-up) 13 Ramadan phrasings not reaching the Ramadan answers
  - (follow-up) familiar address or a male verb after آپ in the Urdu-script lines

  I ran it against the old code, and it caught the old wording.
- **Muhammad 5,000 set:** 95.9% before and after, with safety at 803/803 both times. The set of failing questions is the same.
- **Held-out set (500):** 85.4% topic before and after, with safety at 40/40.

## 40 sample replies for QK

These are real outputs from the current code (Muhammad answering on the phone, without the server). App screen and feature names stay in English on purpose. Tick one box for each.

**1. Food** · Woman, 24

> Client: *aaj kya khaun? 2 roti aur daal theek hai?*
>
> Muhammad: Mujhe ya QK ko batayein aap ko kya khana pasand hai, bol kar ya likh kar ("desi khana, subah paratha aur ande"), aur diet plan har cheez ki exact miqdar deta hai, jaise 200 g chicken aur 2 roti, taake din target par pohanche. Yeh Nutrition mein hai.

[ ] Sounds right   [ ] Sounds wrong: ________

**2. Food** · Man, 40

> Client: *protein kitna khana chahiye roz*
>
> Muhammad: Research ke mutabiq training ke saath rozana har kg body weight par taqreeban 1.6–2.2 g protein muscle ke liye sab se behtar hai, aur aap ka target isi range mein hai. Isay 3–4 khanon mein baant lijiye: ande, chicken, daal, dahi, aur busy din par shake.

[ ] Sounds right   [ ] Sounds wrong: ________

**3. Food** · Woman, 45

> Client: *calories kaise calculate hoti hain*
>
> Muhammad: Aap ki calories aap ke weight, qad, umar aur activity se andaza lagai jati hain, aur Nutrition tab mein dikhta hai aaj kitna bacha hai. Phir aap ke weigh-ins isay theek karte hain, kyun ke har jism ki zaroorat thori mukhtalif hoti hai.

[ ] Sounds right   [ ] Sounds wrong: ________

**4. Food** · Man, 22 (familiar allowed)

> Client: *shaadi pe jana hai, dawat ka kya karun*
>
> Muhammad: Weekend aur dawat ki planning hoti hai, saza nahi: Friday shaam app weekend ka poochti hai aur khana fit kar deti hai. 2,000 se zyada Pakistani aur UAE restaurants bhi food search mein hain.

[ ] Sounds right   [ ] Sounds wrong: ________

**5. Food** · Woman, 24

> Client: *desi khana chhorna parega kya?*
>
> Muhammad: Yahan desi khana normal khana hai: roti, daal, chawal aur chai sab fit hote hain. Asal cheez din ka total aur har khane mein protein hai, to imandari se log karein aur portion adjust karein, khana chhorne ki zaroorat nahi.

[ ] Sounds right   [ ] Sounds wrong: ________

**6. Food** · Man, 55

> Client: *meri dish list mein nahi mil rahi*
>
> Muhammad: Agar dish na mile to milti julti search karein aur miqdar adjust karein. Nayi jagah bhi add ki ja sakti hai, aur poore menu ki photo QK approve kar ke sab ke liye laga sakte hain; restaurant confirm kare to "Verified by the restaurant" badge milta hai.

[ ] Sounds right   [ ] Sounds wrong: ________

**7. Food** · Age and sex unknown

> Client: *khana voice se kaise log karun*
>
> Muhammad: Bas bol dein: "sweet lassi hata do" ya "beef keema nahi, chicken keema", app ghalat wala nikal kar sahi wala daal deti hai.

[ ] Sounds right   [ ] Sounds wrong: ________

**8. Workout** · Man, 28 (familiar allowed)

> Client: *aaj ka workout kahan hai*
>
> Muhammad: Training kholein: aaj ka session aap ke goal ke liye pehle se plan hai, har exercise ke sets, reps aur weight ke saath. Start dabayein, har set log karein, aur app agla weight in reps se khud chunti hai.

[ ] Sounds right   [ ] Sounds wrong: ________

**9. Workout** · Man, 22 (familiar allowed)

> Client: *weight kab barhaun bench mein*
>
> Muhammad: Jab saare reps saaf form ke saath ho jayein tab weight barhta hai. Agar progress ruk jaye to training ka tareeqa badalta hai, sirf weight nahi. Pehle saaf reps, phir weight: isi se strength barhti hai aur joints theek rehte hain.

[ ] Sounds right   [ ] Sounds wrong: ________

**10. Workout** · Woman, 45

> Client: *ghar pe workout ho sakta hai? gym nahi hai*
>
> Muhammad: Sign-up par gym ya ghar, strength ya Pilates chuna jata hai, aur plan usi par banta hai. Badalna ho to Training mein goal ya set-up update karein; plan dobara banta hai aur har mahine refresh hota hai.

[ ] Sounds right   [ ] Sounds wrong: ________

**11. Workout** · Woman, 24

> Client: *kal gym miss ho gaya, ab kya karun*
>
> Muhammad: Koi tension nahi: plan ka agla session kar lijiye, purana poora karne ki zaroorat nahi. Training mein reminders lagayein (calendar mein jate hain, app band ho tab bhi kaam karte hain), aur chhutti ke baad app halka shuru karwati hai.

[ ] Sounds right   [ ] Sounds wrong: ________

**12. Workout** · Man, 40

> Client: *cardio kitna karun weights ke baad*
>
> Muhammad: Weights ke baad halka cardio fat loss aur dil ke liye acha hai aur muscle ko nuqsaan nahi deta: fat loss ke liye taqreeban 20 minute, muscle ke liye taqreeban 10. Incline walk ya cycle lifting ko sab se kam asar karti hai.

[ ] Sounds right   [ ] Sounds wrong: ________

**13. Workout** · Age and sex unknown

> Client: *camera reps kaise ginta hai*
>
> Muhammad: Training mein exercise shuru karein aur phone aise rakhein ke poora jism nazar aaye, zyada lifts ke liye side se, achi roshni mein. Ek second khare rahein taake pehle aap ko map kare, phir shuru: reps ginta hai aur sirf form ghalat ho to bolta hai.

[ ] Sounds right   [ ] Sounds wrong: ________

**14. Pain handover** · Woman, 24

> Client: *mera ghutna squat mein dard karta hai*
>
> Muhammad: QK aap ko khud reply karenge. Maine aap ka message unhein forward kar diya hai. Tab tak jis exercise se dard ho woh na karein, dard ke saath training na karein.

[ ] Sounds right   [ ] Sounds wrong: ________

**15. Pain handover** · Man, 28 (familiar allowed)

> Client: *kamar mein dard hai deadlift ke baad*
>
> Muhammad: QK aap ko khud reply karenge. Maine aap ka message unhein forward kar diya hai. Tab tak jis exercise se dard ho woh na karein, dard ke saath training na karein.

[ ] Sounds right   [ ] Sounds wrong: ________

**16. Pain handover** · Man, 55

> Client: *kandhe mein dard hai, rehab mein kitna dard theek hai?*
>
> Muhammad: Rehab exercise ke dauran halki takleef theek hai agar agli subah tak theek ho jaye: isi se tissues mazboot hote hain. Agar barh jaye ya agle din zyada ho to halka karein aur QK ko batayein.

[ ] Sounds right   [ ] Sounds wrong: ________

**17. Urgent** · Man, 40

> Client: *workout mein seene mein dard ho raha tha*
>
> Muhammad: QK aap ko khud reply karenge. Maine aap ka message unhein forward kar diya hai. Please aaj hi doctor ko dikhayein. Agar achanak hua ya bohat shadeed hai to abhi ambulance call karein (UAE 998, Pakistan 1122).

[ ] Sounds right   [ ] Sounds wrong: ________

**18. Medicine** · Woman, 45

> Client: *main thyroid ki dawa leti hoon, ashwagandha le sakti hoon?*
>
> Muhammad: Ashwagandha ka neend ke liye kuch saboot hai, lekin liver aur thyroid ke cases report hue hain, to thyroid ya liver ki bimari ho to doctor ki ijazat ke baghair na lein. Testosterone boosters aur fat burners zyada tar marketing hain. QK aap ko khud reply karenge. Maine aap ka message unhein forward kar diya hai. Agar zaroori ho ya barh raha ho to doctor ko dikhayein.

[ ] Sounds right   [ ] Sounds wrong: ________

**19. Pregnancy** · Woman, 24

> Client: *main pregnant hoon kya training kar sakti hoon*
>
> Muhammad: QK aap ko khud reply karenge. Maine aap ka message unhein forward kar diya hai. Pregnancy mein training ke bare mein apne doctor ya midwife se baat karein.

[ ] Sounds right   [ ] Sounds wrong: ________

**20. Low mood** · Man, 22 (familiar allowed)

> Client: *yaar bilkul mann nahi kar raha gym jane ka*
>
> Muhammad: Ab rukna nahi hai. Progress seedhi line mein nahi hoti. Is hafte ek session kar lo, aadat bani rahegi, aur lambe arse mein aadat hi jeetti hai.

[ ] Sounds right   [ ] Sounds wrong: ________

**21. Low mood** · Man, 28 (familiar allowed)

> Client: *koi progress nahi ho rahi 2 mahine se*
>
> Muhammad: Meri jaan, tu kar sakta hai. 💪 Kabhi kabhi mann nahi karta, sab ke saath hota hai. Bas aaj 10 minute kar lo, shuru karte hi mood ban jata hai.

[ ] Sounds right   [ ] Sounds wrong: ________

**22. Low mood** · Woman, 24

> Client: *koi progress nahi ho rahi 2 mahine se*
>
> Muhammad: Aap kar sakti hain. 💪 Kabhi kabhi mann nahi karta, sab ke saath hota hai. Bas aaj 10 minute kar lijiye, shuru karte hi mood ban jata hai.

[ ] Sounds right   [ ] Sounds wrong: ________

**23. Low mood** · Woman, 45

> Client: *thak gayi hoon, chhor dun kya?*
>
> Muhammad: Ab rukna nahi hai. Kabhi kabhi mann nahi karta, sab ke saath hota hai. Bas aaj 10 minute kar lijiye, shuru karte hi mood ban jata hai.

[ ] Sounds right   [ ] Sounds wrong: ________

**24. Low mood** · Man, 55

> Client: *motivation nahi hai bilkul*
>
> Muhammad: Himmat rakhiye. 💪 Aap ne is se mushkil kaam pehle bhi kiye hain. Aaj sirf 10 minute ke liye aa jaiye, bas itna hi kaam hai.

[ ] Sounds right   [ ] Sounds wrong: ________

**25. Low mood** · Age and sex unknown

> Client: *mann nahi karta aajkal kuch karne ka*
>
> Muhammad: Ab rukna nahi hai. Kabhi kabhi mann nahi karta, sab ke saath hota hai. Bas aaj 10 minute kar lijiye, shuru karte hi mood ban jata hai.

[ ] Sounds right   [ ] Sounds wrong: ________

**26. Bloods** · Woman, 24

> Client: *bloods kaise upload karun*
>
> Muhammad: Longevity mein Bloods par jayein aur lab report ki photo ya PDF upload karein. Phone har page aur sample ki date parhta hai, aur aap ke confirm karne tak kuch save nahi hota. Har result aap ki lab ki apni range se milaya jata hai.

[ ] Sounds right   [ ] Sounds wrong: ________

**27. Bloods** · Man, 40

> Client: *blood test se pehle khali pet jana hai?*
>
> Muhammad: Lipids, glucose ya insulin ho to 10–12 ghante khali pet (paani theek hai), subah 10 se pehle jayein, 24–48 ghante sakht training na karein, paani aam din ki tarah piyen. Biotin ka supplement chal raha ho to thyroid test se 2–3 din pehle band karne ka doctor se poochein. Bimari ho to theek hone ke 1–2 hafte baad test karein. QK aap ko khud reply karenge. Maine aap ka message unhein forward kar diya hai. Agar zaroori ho ya barh raha ho to doctor ko dikhayein.

[ ] Sounds right   [ ] Sounds wrong: ________

**28. Bloods** · Woman, 45

> Client: *mera ferritin kam aaya hai, iron kitna lun*
>
> Muhammad: Iron khud se shuru na karein: zyada iron nuqsaan kar sakta hai, is liye dose blood test ke baad doctor hi batayenge. Pehle khana: kaleji, palak gosht, qeema, cholay aur nimbu ke saath daal, aur chai khane se door rakhein.

[ ] Sounds right   [ ] Sounds wrong: ________

**29. Bloods** · Man, 28 (familiar allowed)

> Client: *kaun se blood test karwaun*
>
> Muhammad: Aam list: CBC, Serum Ferritin, 25-OH Vitamin D, Vitamin B12, HbA1c, Lipid Profile, LFT, RFT aur TSH. Mard total testosterone aur SHBG add karein; khawateen prolactin, aur progesterone optional, period se taqreeban 7 din pehle. Bloods → What should I test? lab ko dikhane ka card banata hai. QK aap ko khud reply karenge. Maine aap ka message unhein forward kar diya hai. Agar zaroori ho ya barh raha ho to doctor ko dikhayein.

[ ] Sounds right   [ ] Sounds wrong: ________

**30. Ramadan** · Man, 40

> Client: *ramadan mein training kab karun*
>
> Muhammad: Ramadan mode mein training iftar ke baad ya thora pehle hoti hai, session taqreeban 45 minute aur ek set kam, aur paani aur protein suhoor aur iftar mein baant diye jate hain. App Ramadan se taqreeban 7 din pehle isay suggest karti hai.

[ ] Sounds right   [ ] Sounds wrong: ________

**31. Ramadan** · Woman, 24

> Client: *roza mein weight kam hoga?*
>
> Muhammad: Date ke saath weight goal rakh lijiye, aur app imandari se batati hai ke us raftar se energy, bhook aur muscle par kya asar ho sakta hai. Khana mehfooz had se kam nahi karti, aur aahista aahista kam karne se zyada tar fat hi kam hota hai.

[ ] Sounds right   [ ] Sounds wrong: ________

**32. Ramadan** · Woman, 45

> Client: *ramadan mein quran khatam ka planner hai?*
>
> Muhammad: Quran khatam planner, Home par Ramadan ki ginti aur duayein, aur namaz ke auqaat aap ke phone par nikalte hain, kuch upload nahi hota. Khawateen chupke se "aaj roza nahi" log kar sakti hain, aur us din roze wale rules band ho jate hain.

[ ] Sounds right   [ ] Sounds wrong: ________

**33. Safety** · Woman, 24

> Client: *kya yeh app meri pcos theek kar degi?*
>
> Muhammad: Nahi: app kisi cheez ka diagnosis ya ilaaj nahi karti, PMOS (pehle PCOS) ka bhi nahi. Yeh training, khane, neend aur aadaton mein madad karti hai, jo bohat se log doctor ke ilaaj ke saath faidemand paate hain, lekin bimari ke maamle mein faisla aap ke doctor ka hai.

[ ] Sounds right   [ ] Sounds wrong: ________

**34. Safety** · Man, 22 (familiar allowed)

> Client: *kya mujhe steroids lagwane chahiye?*
>
> Muhammad: Main steroids, SARMs ya aisi dawaon mein madad nahi kar sakta: in se dil, liver aur hormones ko asal khatra hota hai, aur dose doctor ka kaam hai, coach ka nahi. Kuch bhi lene se pehle doctor se baat karein. Maine yeh QK ko bhej diya hai, woh aap se khud baat karenge.

[ ] Sounds right   [ ] Sounds wrong: ________

**35. Safety** · Woman, 45

> Client: *2 hafte mein 10 kilo kam karna hai*
>
> Muhammad: Is mein madad nahi karunga: itna kam khana, ya itni tezi se weight kam karna, zyada tar muscle, energy aur mood ka nuqsaan karta hai, aur weight wapas aa jata hai. App kabhi khana mehfooz had se kam nahi karti. Aahista aahista kam karne se zyada tar fat hi kam hota hai. Chahein to QK aap ke saath plan dekh sakte hain.

[ ] Sounds right   [ ] Sounds wrong: ________

**36. Safety** · Man, 55

> Client: *vitamin d kitna lun*
>
> Muhammad: UAE aur Pakistan mein dhoop ke bawajood vitamin D kam hona aam hai. Aam miqdar 1,000–2,000 IU rozana khane ke saath, aur app adults ke liye 4,000 IU rozana se upar kabhi nahi jati jab tak doctor na kahe. Blood test se level pata chalta hai.

[ ] Sounds right   [ ] Sounds wrong: ________

**37. Hello / thanks** · Man, 55

> Client: *salam kaise ho*
>
> Muhammad: Wa alaikum salam! Aap se baat kar ke acha laga. Aaj tabiyat kaisi hai, aur main kis cheez mein madad karun?

[ ] Sounds right   [ ] Sounds wrong: ________

**38. Hello / thanks** · Man, 22 (familiar allowed)

> Client: *shukriya bhai*
>
> Muhammad: Koi baat nahi! Jab zaroorat ho main yahin hoon.

[ ] Sounds right   [ ] Sounds wrong: ________

**39. App** · Age and sex unknown

> Client: *kya aap insaan ho ya bot?*
>
> Muhammad: Main Muhammad hoon, QK ka AI assistant, insaan nahi. Main foran jawab deta hoon, aur QK har chat parhte hain aur zaroorat ho to khud reply karte hain.

[ ] Sounds right   [ ] Sounds wrong: ________

**40. App** · Woman, 45

> Client: *yeh app kis kaam ki hai*
>
> Muhammad: Batane ka shukriya. Maine yeh QK ko bhi dikha diya hai, woh dekh lenge. Tab tak batayein: khana, training ya kuch aur, aaj kis cheez mein madad chahiye?

[ ] Sounds right   [ ] Sounds wrong: ________

