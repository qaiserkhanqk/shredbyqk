# Nutrition and food logging: competitor and supplier research (23 Dec 2026)

Area: `nutrition`. Every page below was opened on **2026-12-23** unless a line says "not opened".
No product was installed or used. Everything a company says about itself is `provider-documented`.
Evidence labels used: `provider-documented`, `independently-evaluated`, `inferred`, `unavailable`, `unknown`.

Already settled in this repo and not repeated here:

- Photo records under-report energy, and no pooled error figure exists for AI estimates: `docs/audit/2026-12-22/R3-womens-health-mind-nutrition.md`, section C3 "Food-photo accuracy" (Ho 2020, PMID 32839035; Shonkoff 2023, PMID 38060823).
- Eating-disorder-safe design rules and under-18 rules: R3, section C5.
- What the app holds today (732 dish models, 353 chain items, 1,014 INDB recipes, USDA SR Legacy, Open Food Facts barcode) and the 300-search test: `docs/research/food-logging-2026-12-14.md`.
- MacroFactor's method and price: `docs/research/competitors-hubfit-macrofactor-mfp-2026-11-30.md`.
- INDB licence was flagged open in `docs/NUTRITION.md` line 31. This file settles the wording (section 10).

**Accuracy of our own photo and portion estimates is unverified.** No weighed local ground truth exists. The collection protocol is in section 18.

---

## Part A. Mandatory deep comparisons

## 1. Healthify (HealthifyMe), HealthifySnap and Ria

**Identity and status.** Verified product: the app by HealthifyMe Wellness Private Limited, Bengaluru, with HealthifyMe Private Limited in Singapore and an office in Kuala Lumpur. Verified by the company address on https://www.healthifyme.com/in/ and the Play package `com.healthifyme.basic`. It is not healthify.nz, a New Zealand health-information site with a similar name. `provider-documented`

- The home page states "Healthify and Berry Street Are Coming Together" to build an insurance-covered metabolic health platform. https://www.healthifyme.com/in/ `provider-documented`. Press pages giving the date (reported as 25 Aug 2026) appeared in search results but were not opened, or returned 403 (fiercehealthcare.com). Date: `unknown`.
- Platforms: Android and iOS. The Play listing opened with the Pakistan and UAE store parameters and showed an Install button, so the app appears to be listed in both. `inferred`
- Scale claims: "over 40 million users" (Play listing, updated 16 Dec 2026); "more than 45 million registered users" (TechCrunch, 2 Dec 2025). `provider-documented`
- Price, India App Store in-app purchases (opened 23 Dec 2026): Healthify+ ₹499 and ₹1,899; "Smart Plan: DIY Health Plan" ₹499 to ₹4,199 (several durations, not labelled). https://apps.apple.com/in/app/id943712366 `provider-documented`
- Price, US: a new AI plan at US$20 a month (TechCrunch, 2 Dec 2025). `provider-documented`
- Pakistan or UAE price: `unknown`.

**Strongest client job.** Log an Indian mixed plate from one photo, then get coaching on it from the same assistant.

Sequence as documented:

1. Take a photo, or let the app scan the gallery for food pictures and review them later ("Auto Snap"). A model on the phone decides whether a picture is food; the picture then goes to the company's servers for dish recognition. https://techcrunch.com/2023/09/21/khosla-backed-healthifyme-introduces-ai-powered-image-recognition-for-indian-food/ (21 Sep 2023) `provider-documented`
2. Multi-dish: when several items are found, the client taps an item to add it and can move an adjustable box over each item. Same source. `provider-documented`
3. Wrong recognition: the app offers other suggestions; human reviewers correct false recognitions; clients can tag wrong photos. Same source. `provider-documented`
4. Snap gives a "health score" with the nutrition. App Store listing. `provider-documented`
5. Voice and live camera: Ria takes live voice and a pointed camera, supports "more than 50 languages, including 14 Indian languages" and mixed input such as Hinglish, and can log a whole forgotten day from one spoken description. It runs on OpenAI models. https://techcrunch.com/2025/12/02/healthify-upgrades-its-ai-assistant-ria-with-real-time-conversation-capabilities (2 Dec 2025) `provider-documented`
6. Planning: Ria writes meal plans, recipes and grocery lists. App Store listing. `provider-documented`
7. Food database: "over 100,000 foods" (Play listing). The 2023 article says Snap was trained on 150,000 Indian food items. `provider-documented`

Not found on any page opened: how portions are estimated from a photo, how a client corrects grams, barcode scanning, a confirmation step before saving, Urdu as an app language. All `unknown`. The App Store lists the app language as English only. `provider-documented`

**Evidence.**

- The company's own figure in 2023 was 60 to 70% automatic recognition, with a stated aim of more than 80%. This is recognition of the dish, not energy or grams. TechCrunch, 21 Sep 2023. `provider-documented`
- Independent: a Türkiye study compared 13 apps' energy and macronutrient outputs with standardised 3-day food records. HealthifyMe was in the group with the greatest discrepancies; most apps over-estimated (about +327 kcal among those that did). PMID 42429442, DOI 10.1177/02601060261469016, Nutrition and Health, Jul 2026. Abstract read; full text not opened. `independently-evaluated`
- What this does not establish: nothing about Snap photos, portions, Indian or Pakistani dishes, or Ria's advice. It tested typed entry of Turkish standard menus. No independent photo-accuracy study of Healthify was found in PubMed (search "HealthifyMe": one result). `unavailable`

**Integration routes.** No public API, SDK or licensed dataset was found on the home page, store listings or by search. `unavailable`. Processing: cloud; photos go to company servers, voice to OpenAI. Privacy policy page returned 404 at the URL tried, so retention and deletion are `unknown`. The Play data-safety panel says the app may share location, personal info and five other data types with third parties. `provider-documented`

Questions to ask if a partnership is ever explored (do not send): Is there a partner API for the food database or Snap? Which countries' dishes are covered beyond India? What are image retention and training-use terms?

**Adopt.** Gallery scan for missed meals: let the client pick food photos already taken today and log them later, with every item confirmed by a tap.

**Avoid.** A single "health score" on a meal. It reads as a verdict on the food and conflicts with the no-moralising rules in R3 section C5.

**Integration verdict.** Improve our own code. No verified route, and the only independent test places its numbers among the less close.

---

## 2. Calorify (Pakistan)

**Identity and status.** Verified: this is the Pakistani product. Package `pk.calorify.app`, "Calorify: Desi Calorie Counter", published by Card Technologies (Private) Limited; the Terms name "Card Technologies Pvt Ltd, Pakistan" as owner and Pakistani law as governing; domain calorify.pk; the developer contact address is at paymo.com.pk and the Terms offer payment by Paymo wallet. https://play.google.com/store/apps/details?hl=en&id=pk.calorify.app , https://calorify.pk/terms (updated 26 Nov 2026). `provider-documented`. Other apps called "Calorify" may exist elsewhere; they were not checked.

- Play listing: 10K+ downloads, 110 reviews, updated 4 Dec 2026. `provider-documented`
- Platforms: Android; the site shows an App Store badge and the privacy policy describes Apple Health and Dynamic Island features. The iOS store page itself was not found at the URL tried. iOS listing: `unknown`.
- Price: Calorify Pro PKR 249 a month (Play listing and https://calorify.pk/). Free tier: home food and street food logging, plan, streaks, water and weight. Trial length is stated two ways: "7 days of Pro free, no card" (Play) and "2 days free, no card needed" (site). `provider-documented`
- Paymo first month PKR 1 (Terms). `provider-documented`

**Strongest client job.** Log a Pakistani restaurant order exactly as eaten, in rupee-priced local chains, and log home food in household units without grams.

What is documented:

- **Household units.** "Measured in roti, katori, plate and cup, never grams"; pizza by the slice; "1 roti, 1 katori, ½ plate, 1 glass lassi, 2 pieces". `provider-documented`
- **Local dishes.** "Over 700 home dishes" (Play) / "750+ home & street-food dishes" (site), plus a street-food menu. `provider-documented`
- **Restaurants.** "245 restaurant and brand menus… over 12,500 items" (Play); "223 Pakistani restaurant chains" (site). The two counts differ. `provider-documented`
- **Serving controls.** Build the order: add or remove extras and the total recalculates (example: Zinger 640, no mayo −100, fries +300). `provider-documented`
- **Provenance.** Every restaurant value carries one of three badges: Official (published by the restaurant), Derived (same chain's data abroad, portion-adjusted), Estimated (recipe-modelled from USDA and the Pakistan Food Composition Table with cooking factors, shown with ≈). `provider-documented`
- **Repeat logging.** Saved meals ("My Meals"), meal-time reminders, streaks, widgets. `provider-documented`
- **Voice and text.** Speech is turned to text on the phone; the text goes to a calorie estimator "which uses Anthropic's AI"; audio is not kept. https://calorify.pk/privacy (updated 24 Aug 2026). `provider-documented`
- **Scan.** Nutrition-label photo and a screenshot of a Foodpanda order, matched to the real menu, "then log only the part you ate". `provider-documented`
- **No plate-photo recognition is claimed** on the listing, site, terms or privacy policy. `provider-documented`
- **Corrections.** "Questions or a wrong number? hello@calorify.pk"; user reports feed the catalogue. A top Play review (11 Aug 2026, 17 "helpful") says home-dish ingredients cannot be edited (white bread and sugar assumed). `provider-documented` for the first; the review is one user's statement.
- **Safety wording.** Terms say not to use the app where calorie tracking is unsuitable, "for example, a history of disordered eating"; no plans for anyone under 14. `provider-documented`

Interruption and exit: delete account and all synced data in the app, at once; backups overwritten within 30 days. `provider-documented`

**Evidence.** No independent accuracy, outcome or safety study found. `unavailable`. The Terms say "no accuracy is guaranteed".

**Integration routes and data reuse rights.** No API, SDK or data licence is published. The Terms forbid reuse: "no scraping or bulk-extracting our database, no reverse engineering, no reselling our data", and "The Calorify app, brand, design, and database are owned by Card Technologies Pvt Ltd." https://calorify.pk/terms `provider-documented`. So: **no verified route; their data may not be copied.** The underlying public facts (a restaurant's own published nutrition page) can be collected from the restaurant directly, with our own provenance label.

Processing: cloud database on Supabase; AI text estimation by Anthropic; plan computed on the device. Two statements conflict: the Play data-safety panel says "No data collected", while the privacy policy lists account, goal and log data stored on its servers; and the Terms say core parts work without an account while the privacy policy says an account is required. `provider-documented`

Questions to ask (do not send): Would you license the restaurant catalogue with its provenance flags? Per-item or flat fee? How often are menus refreshed? Is the "Derived" method documented?

**Adopt.** The three-level source badge on every number, with ≈ on modelled values. It matches our "unknown stays unknown" rule and is the clearest trust device seen in this review.

**Avoid.** Putting restaurant numbers behind the paywall. A Play review (19 Nov 2026) says the client left when fast-food tracking became paid. Calories-left as the headline number ("750 LEFT TODAY") also conflicts with R3 C5.

**Integration verdict.** Improve our own code (provenance badges, order builder, order-screenshot import). Leave their data out: reuse is forbidden.

---

## 3. Zauq (zauq.ai)

**Identity and status.** Verified: package `app.zauq.mobile`, "zauq.ai: Desi Calorie Counter", Play publisher "Roxy Technologies", Pakistan; the privacy policy and terms name "R Technologies"; site zauqai.app. The same publisher lists unrelated apps (a to-do app, a video generator, a game). https://play.google.com/store/apps/details?id=app.zauq.mobile , https://zauqai.app/ `provider-documented`

- Very new: **10+ downloads**, no rating shown, updated 21 Dec 2026. `provider-documented`
- **Android only** ("only on Android for now"), Android 7.0+. `provider-documented`
- Price (site, 23 Dec 2026): free plan with 3 AI photo scans and 5 coach messages a day, unlimited typing, voice, search and barcode. Pro: Rs 300 a month or Rs 2,000 a year in Pakistan; ₹150 / ₹800 in India; 24.99 a month / 99.99 a year in SAR, AED or QAR; US$6.99 / $29.99; £5.99 / £24.99. Family plan up to 5 people. Pro photo scans capped by fair use at 600 a month (Terms, 16 Nov 2026). `provider-documented`

**Languages actually documented.**

| | English | Urdu | Roman Urdu | Hindi | Arabic |
|---|---|---|---|---|---|
| App interface | yes | yes, right-to-left | no (not listed as an interface language) | yes | yes, right-to-left |
| Typed or dictated meal | yes | yes | yes | yes | yes |
| Mixed in one sentence | stated yes | | | | |
| Voice call with the coach | yes | yes | not stated | yes | yes |

Source: https://zauqai.app/ ("The app runs in English, Urdu, Hindi and Arabic. You can log meals in those and in Roman Urdu, even mixed in one sentence."). `provider-documented`. None of this was tested.

**Strongest client job.** Say or type a desi or Arab meal in your own words and get each dish on its own line, with oil level and shared-tray share handled.

Documented behaviour:

- **Voice logging.** Dictation uses the phone's speech service; only text reaches the company. Voice messages and live calls send audio to OpenAI; recordings are deleted after transcription; transcripts are kept. https://zauqai.app/privacy/ (21 Dec 2026). `provider-documented`
- **Oil and ghee.** An oil level on each dish: Light, Home, Restaurant, Feast; calories change as it is switched. The site gives one plate of chicken biryani as 599 kcal at "Home" and gives no figures for the other levels ("Illustrative"). `provider-documented`
- **Shared dishes.** "Tell it how many people ate and it splits the plate" (mandi tray, degh of biryani). `provider-documented`
- **Portions.** Plates, katoris and rotis with grams in small print ("1 plate about 350 g"). `provider-documented`
- **Corrections.** "Photo estimates can be off, so you can adjust every number before you save." Each item shows a source (Official, Estimated, AI guess) "and how sure it is"; when unsure it asks, for example home or restaurant. Food logged by the voice coach can be undone. `provider-documented`
- **Catalogue.** "More than 900 foods" and menus from 31 chains "with estimated calories". `provider-documented`
- **Ramadan mode**, 40 cities; no calorie-cut targets for teens or in pregnancy. `provider-documented`
- Terms warn that estimates "can be wrong, especially for oil, ghee and portion size". `provider-documented`

**Evidence.** None independent. `unavailable`. With 10+ downloads there is no review base either.

**Integration routes.** None published. Terms forbid scraping and using the service "to build a competing service". `provider-documented`. Processing: cloud (DigitalOcean hosting and photo storage; OpenAI for photos, text, calls and speech; Anthropic may answer coach questions; ElevenLabs for speech). Photos kept with the log entry; un-logged scans deleted within 48 hours; account deletion immediate, backups within 30 days. `provider-documented`

**Adopt.** The per-dish oil level with four named steps, and the "how many people ate from this tray" question. Both address the two largest unknowns in desi and Gulf meals without asking for grams.

**Avoid.** A voice coach that phones the client and stores location with the call. It adds sensitive data and a second AI processor for little logging benefit. Also avoid calling an AI a "dietitian".

**Integration verdict.** Improve our own code. Too new to rely on; no route.

---

## 4. Cronometer

**Identity and status.** Cronometer (Cronometer Software Inc., Canada), web, iOS and Android. Verified on cronometer.com and its help centre. `provider-documented`

- Price (https://cronometer.com/gold, 23 Dec 2026): free tier; Gold US$10.99 a month billed monthly, or US$4.99 a month billed annually at US$59.99. Photo logging and voice logging are Gold features. `provider-documented`

**Strongest client job.** See vitamins and minerals you can trust, because each food shows where its numbers came from and how complete they are.

Documented behaviour:

- **Nutrient coverage and count.** "Up to 95 nutrients and compounds". Example: "'White Rice, Cooked in Unsalted Water' from NCCDB reports values for 85 of the 95 nutrients… 'Kind, Granola Bars, Chewy Chocolate Chip' from CRDB reports values for 18 of the 95." https://support.cronometer.com/hc/en-us/articles/56352685885844-Choosing-Which-Foods-to-Log (updated 22 Dec 2026). `provider-documented`
- **Reference databases versus labels.** Lab-analysed sources: NCCDB, USDA SR28, Canadian Nutrient File 2015, Irish, Dutch (NEVO), UK CoFID, Australian NUTTAB, and its own CFCD. Label sources: CRDB (user-submitted, staff-checked), Nutritionix, FoodData Central branded. https://cronometer.com/features/accurate-databases.html , https://cronometer.com/blog/accurate-data-tips/ `provider-documented`
- **Source transparency.** A source column on every search result and a "Common Foods" tab for the reference sources. "If a food has 50 or less listed nutrients, chances are the data is coming strictly from the nutrition label." `provider-documented`
- **Missing is not zero, stated to the user.** "Data Confidence" shows, for each nutrient total, how much of what was logged has a value for that nutrient. https://support.cronometer.com/hc/en-us/articles/55834809289620-Data-Confidence-Scores (18 Dec 2026). `provider-documented`
- **Gap filling.** Where a branded item has a close lab-analysed match, missing nutrients are added automatically and marked with a wand icon and two sources. Blog, same URL as above. `provider-documented`
- **Recipe yield.** After cooking, weigh the dish and "Set Cooked Recipe Weight"; the weight difference is taken from the recipe's water and other nutrients are unchanged, then any weighed portion scales correctly. https://support.cronometer.com/hc/en-us/articles/4406291608724-Set-Cooked-Recipe-Weight (17 Dec 2026). `provider-documented`
- **Cooked versus raw.** NCCDB names say Raw, Cooked or Dry; unnamed meats are assumed cooked; branded labels are usually "as bought". https://support.cronometer.com/hc/en-us/articles/4405155125012-Should-I-log-my-foods-raw-or-cooked (10 Dec 2026). `provider-documented`
- **Custom foods and supplements.** Custom foods with several serving sizes and names in several languages; supplements are logged like foods, or as custom foods with "2 capsules" servings. https://support.cronometer.com/hc/en-us/articles/360018240312-Create-a-Custom-Food , https://support.cronometer.com/hc/en-us/articles/55986548740756-How-do-I-log-my-medications-and-supplements-in-Cronometer `provider-documented`
- **Photo logging.** Returns matched foods to review, with swap, add, delete and serving edits, plus a "Do you also have…?" list of likely unseen ingredients. "Always check if your foods have been matched correctly." https://support.cronometer.com/hc/en-us/articles/39013533811092-Mobile-Photo-Logging (11 Dec 2026). `provider-documented`
- AI "does not generate our nutrition data"; it matches to reviewed entries. https://cronometer.com/blog/technology-changes-responsibility-doesnt-why-cronometers-approach-to-ai-starts-with-people-not-technology/ `provider-documented`

**Evidence.**

- Canadian endurance athletes, 43 three-day records entered by two raters: Cronometer showed good to excellent inter-rater reliability and good validity against the Canadian Nutrient File for all nutrients except fibre and vitamins A and D. PMID 41133373, DOI 10.1111/jhn.70148 (Oct 2025). `independently-evaluated`
- Türkiye standardised menus: Cronometer was among the apps with the greatest discrepancies from the food records. PMID 42429442. `independently-evaluated`
- Not established: anything about South Asian or Gulf dishes, photo logging, or free-living clients entering their own food. The two studies point in different directions, which suggests the result depends on whether the local foods are in its reference tables. `inferred`

**Integration routes.** No public API. Terms license the service for "personal, non-commercial purposes" only. https://cronometer.com/terms/ `provider-documented`. A user post on Cronometer's forum says an API is shared with select partners such as Terra; this is a user's statement, not the company's. https://forums.cronometer.com/discussion/3365/any-chance-a-public-api-for-cronometer-will-be-available `unknown`. Clients can export their own data as CSV (Account settings article). NCCDB is a licensed University of Minnesota product; its terms were not opened. `unknown`

**Adopt.** Two things: a per-nutrient "known for X% of what you logged" line (already planned in `food-logging-2026-12-14.md` section 5), and "set cooked weight" on a recipe so a weighed pot gives a true per-gram figure.

**Avoid.** Auto-filling a branded item's missing vitamins from a "similar" food without the client seeing it clearly. For fortified local products this can be wrong in either direction.

**Integration verdict.** Improve our own code using the public tables it also uses (USDA, CoFID). No data route.

---

## Part B. Compact references

## 5. Asken (あすけん), Japan

asken inc., Tokyo; iOS, Android, web. App Store Japan: "15 million members", 150k ratings. Premium ¥480 to ¥580 a month, ¥4,400 a year; Premium Plus ¥980 a month, ¥7,500 a year. Photo "image analysis" picks the menu from a dish photo; barcode; "AI おまかせ記録" logs from a rough description; advice per meal is supervised by registered dietitians. https://apps.apple.com/jp/app/id687287242 `provider-documented`. Corporate site claims 11 billion meal records. https://www.asken.inc/ `provider-documented`. Independent: against Japan's Standard Tables, Asken significantly over-estimated energy and many nutrients from typed one-day records (n=30), with median nutrient correlation 0.80 (PMID 33138088, DOI 10.3390/nu12113327). For a Japanese hospital set meal, Asken and Calomeal values were about 1.5 times the true values (PMID 36145130, DOI 10.3390/nu14183754). `independently-evaluated`. Neither tests photo recognition alone. No API found: no verified route. **Adopt:** dietitian-written advice rules attached to each meal. **Avoid:** assuming a strong home-market app is close on mixed set meals; even there it ran high. **Verdict:** leave out (Japan-only data); improve our own code.

## 6. Boohee (薄荷健康), China

Shanghai-based 薄荷健康; iOS and Android in China. App Store China: food database "100万+" items, mostly Chinese foods; site says "160万+" and an "AI 相机" that gives weight, calories and nutrients from one photo. Membership ¥15 to ¥18 a month, ¥128 a year. https://apps.apple.com/cn/app/id457856023 , https://www.boohee.com/ `provider-documented`. The site also advertises "薄荷科学.ai", a business platform claiming a 5-million-item global food database and 30 million API calls a day; an `api.boohee.com` host exists. Terms, price, languages and any Pakistani or Gulf coverage: `unknown`. No independent study found by name in PubMed. `unavailable`. **Adopt:** photo result that states estimated weight first, then energy, so the client corrects grams, the part most often wrong. **Avoid:** sending client meal photos to a China-hosted processor without a clear legal basis. **Verdict:** leave out.

## 7. MacroFactor

Stronger By Science Technologies LLC; iOS and Android. US App Store in-app prices: monthly US$11.99 (a US$9.99 entry also listed), annual US$71.99 (US$59.99 and a US$89.99 bundle also listed). Listing: "Photograph your plate and AI calculates the calories and macros", AI custom-food creation and label scanning, AI photo or text recipe import; weekly expenditure estimate from intake and weight trend. https://apps.apple.com/us/app/macrofactor-macro-tracker/id1553503471 `provider-documented`. macrofactor.com returned a bot check and was not read. Method detail is in the repo's 30 Nov research. No independent validation found in PubMed by name. `unavailable`. No API. **Adopt:** treat logging error as tolerable by leaning on the weight trend to correct the target (already built in `adapt.js`). **Avoid:** no free tier; it removes the low-cost entry a Pakistan launch needs. **Verdict:** improve our own code.

## 8. LogMeal (food recognition API)

LogMeal, a brand of AIGecko Technologies S.L., Spain. Cloud API; no on-device SDK is documented. https://logmeal.com/api/ `provider-documented`

- **Pricing** (https://logmeal.com/api/pricing/ and its price feed https://logmeal.com/wp-json/mygs-nutrition-analyzer/v1/api-pricing , 23 Dec 2026, euros, excl. VAT, monthly; 20% off for annual billing): Free trial 30 days or 200 queries and 5 users; **Recognise €80** (10,000 credits; dish recognition only); **Analyse €180** (22,000 credits; adds ingredients, nutrition, multi-dish); **Monitor €395** (22,000; adds intake history and goals); **Recommend €610** (26,400). Extra credits €0.01 each (€0.03 on Recommend). One image with portion estimate = 1 credit; nutrition and recipe data cost no extra credit. Standard plans cap each end user at 20 images a day. `provider-documented`
- **Terms.** The customer owns inputs and outputs, but "This agreement grants LOGMEAL permissions to use the submitted data for training automated machine learning algorithms". https://logmeal.com/terms `provider-documented`
- **Privacy.** Data stored in the EU on Google Cloud by default (US on request). "Unlimited retention of food images and nutritional data is applied for the purpose of improving our services… unless deletion is requested". https://logmeal.com/privacy , https://logmeal.com/technology/security-privacy `provider-documented`
- **Accuracy.** No accuracy figure was found on the pages opened; the Terms disclaim that the API is "reliable, accurate, complete". Independent evaluation: none found (PubMed could not match the name). Coverage of Pakistani or Gulf dishes: `unknown`.

**Adopt:** the confirm endpoints pattern (confirm dish, then confirm quantity) as separate steps. **Avoid:** a supplier that keeps client meal photos without limit and trains on them by default. **Verdict:** defer. A general vision model costs less per photo (section 14) and can be told our own dish list; LogMeal only becomes interesting if it wins on the 100 weighed meals.

## 9. FatSecret Platform API

FatSecret (Secret Industries Pty Ltd, Australia). https://platform.fatsecret.com/api-editions (23 Dec 2026). `provider-documented`

- **Tiers.** Basic: free, self sign-up, 5,000 calls a day, **US dataset only**, English, attribution required. Premier Free: free after verification for start-ups under US$1 million revenue and funding, non-profits and students; all Premier features but **US dataset only**, attribution required; other countries "at a discount". Premier: **quote required**, "based on market access" (priced per country, not per call), 62+ country datasets, 26 languages, no attribution, "Custom Caching and Data Storage Permissions".
- **Image recognition and natural-language add-ons:** "Billed additionally by monthly usage in tiers of 25,000 inputs"; 50% off for Premier Free. **Quote required.**
- **Regional data.** The localisation guide lists Pakistan, United Arab Emirates, India and Saudi Arabia as regions, and says "Localization is a premium feature only made available to select accounts". https://platform.fatsecret.com/docs/guides/localization . So Pakistan and UAE data need Premier. How many Pakistani or UAE foods it holds: `unknown`.
- **Caching.** Terms 1.5: content not "explicitly identified as being storable indefinitely" must be removed or re-requested "within 24 hours after the time at which you obtained the Content". https://platform.fatsecret.com/terms
- **Attribution.** Required in three places: in the app wherever content shows, on the website, and in the App Store and Play description. https://platform.fatsecret.com/attribution
- **Image API.** One Base64 image, request under about 1 MB, returns foods from its own database; accepts region and language. https://platform.fatsecret.com/docs/v1/image.recognition . Cloud only.
- **Evidence.** As a typed-entry app, FatSecret was among the two closest to reference records in the Türkiye study (PMID 42429442) and gave lower protein and sodium than the UK reference in an earlier study (PMID 30785409). A July 2026 preprint used FatSecret's image API as the commercial comparator on Nutrition5k; its abstract does not give FatSecret's figures (PMID 42619751). `independently-evaluated` for the app; image API result `unknown`.

**Adopt:** keep only the food ID and re-request, exactly as the repo already plans. **Avoid:** building any stored table from Basic-tier responses. **Verdict:** verified API for live packaged-food fallback only; Pakistan and UAE data need a Premier quote, so defer that part.

## 10. Indian Nutrient Databank (INDB): licence, precisely

- **Paper.** Vijayakumar, Dubasi, Awasthi, Jaacks. "Development of an Indian Food Composition Database", Current Developments in Nutrition 2024. PMID 39071807, DOI 10.1016/j.cdnut.2024.103790, PMC11277795. The PMC page states: "This is an open access article under the CC BY license (http://creativecommons.org/licenses/by/4.0/)." https://pmc.ncbi.nlm.nih.gov/articles/PMC11277795/ `provider-documented`
- **Data availability statement in the paper:** "All analysis codes and files are publicly and freely available on GitHub: https://github.com/lindsayjaacks/Indian-Nutrient-Databank-INDB- ." `provider-documented`
- **Repository.** No LICENSE file. GitHub's API reports `license: null`. The README contains no licence, permission or reuse wording. Files: `INDB.xlsx`, `recipes.xlsx`, `UK_fct.xlsx`, `US_fct.xlsx`, and others. Last push 8 Apr 2025. https://github.com/lindsayjaacks/Indian-Nutrient-Databank-INDB- `provider-documented`
- **Anuvaad portal.** Calls INDB "an open-access database" with a "Download Data" button; no licence text on the page. https://www.anuvaad.org.in/indian-nutrient-databank/ `provider-documented`
- **Upstream.** The raw-food values come mainly from ICMR-NIN IFCT 2017 and 2004; 490 recipes come from one textbook and 378 from another; 148 from websites (README). Those sources' own rights were not checked here. `unknown`

**What this means.** The CC BY 4.0 licence is stated for the **article**. "Publicly and freely available" and "open-access" describe access to the data files; neither phrase grants redistribution or commercial reuse, and a repository with no licence keeps all rights by default. So: **reading and citing INDB is clearly permitted; shipping INDB rows inside a paid app is not explicitly permitted.** `inferred`. Values printed in the article itself and its supplementary tables fall under CC BY 4.0 with credit; whether the supplement contains the full recipe table was not checked. `unknown`

Action already noted in `docs/NUTRITION.md`: get written permission from the authors, or replace the 1,014 recipes with our own models. This research does not change that; it confirms the gap. **Verdict:** license data (written permission) or leave out of the shipped table; keep as a cross-check.

## 11. USDA FoodData Central

"USDA FoodData Central data are in the public domain and they are not copyrighted. They are published under CC0 1.0 Universal." Citation requested, not required. API needs a free data.gov key; default limit 1,000 requests an hour per IP, then a one-hour block; the shared DEMO_KEY allows 30 an hour. https://fdc.nal.usda.gov/api-guide `provider-documented`. Bulk downloads listed up to April 2026 (Foundation, SR Legacy, FNDDS) and October 2026 (Branded). https://fdc.nal.usda.gov/download-datasets `provider-documented`. **Adopt:** bulk-import SR Legacy once and serve it ourselves. **Avoid:** live calls from the phone. **Verdict:** license data (CC0): import.

## 12. NIH Dietary Supplement Label Database (DSLD)

NIH Office of Dietary Supplements. API version 9 (`"version": "9.2.0"`) at https://api.ods.od.nih.gov/dsld/v9/ with search, label, brand and ingredient-group endpoints; that page links the CC0 1.0 public-domain dedication (https://creativecommons.org/publicdomain/zero/1.0/). `provider-documented`. The API guide at dsld.od.nih.gov returned 403, so key requirement, rate limits and the disclaimer wording are `unknown`. DSLD records what US labels declare; it is not an analysis of contents and covers US-marketed products, so Pakistani and Gulf brands will mostly be absent. `inferred`. **Adopt:** store the label's declared amount and form per serving, with "from the label, not tested". **Avoid:** presenting a label amount as what the product contains. **Verdict:** license data (CC0) for a supplement look-up; low priority.

## 13. mySymptoms

SkyGazer Labs Ltd (UK). Food, symptom and lifestyle diary; "see which foods correlate with your symptoms"; "over 1.2 million users"; premium £9.99 a month, £39.99 for 6 months, £49.99 a year; 7-day trial. https://apps.apple.com/gb/app/mysymptoms-food-diary/id405231632 `provider-documented`. Site: share the diary as PDF or online with a clinician; accounts anonymous by default; "Results show associations in your own diary, not causes"; "not a medical device". https://www.mysymptoms.net/ `provider-documented`. No validation study found by name in PubMed. `unavailable`. No API. **Adopt:** the sentence "associations in your own diary, not causes" for any food-and-symptom view. **Avoid:** ranking "suspect foods" from a short diary; with few entries the list is noise and can push needless exclusion. **Verdict:** improve our own code (wording only).

## 14. General vision models for meal-photo recognition

One independent benchmark exists: a July 2026 **preprint** tested ten approaches on 3,229 Nutrition5k photos. Best calorie agreement was a Gemini Flash model (concordance 0.767, mean absolute error 80.7 kcal per dish); a lighter Gemini model was close at US$0.59 per 1,000 images; an older one cost US$0.10 per 1,000. Four annotators found the dataset's own labels omit ingredients. PMID 42619751, DOI 10.64898/2026.07.26.740845. `independently-evaluated` (not peer-reviewed). What it does not establish: anything on desi or Gulf food, gravies, shared plates or phone photos at a table; Nutrition5k is US cafeteria food shot from overhead. The repo's own Nutrition5k note agrees that portion is the hard part.

Published prices (23 Dec 2026):

- **Anthropic** (https://platform.claude.com/docs/en/about-claude/pricing): Claude Haiku 5.5 US$0.10 input / US$0.50 output per million tokens (prompts up to 100,000 tokens); Sonnet 5.6 US$2 / US$10; Opus 5.6 US$4 / US$20; Batch API 50% off. Image cost rule: ⌈width/28⌉ × ⌈height/28⌉ visual tokens; a 1000×1000 px photo is 1,296 tokens (https://platform.claude.com/docs/en/build-with-claude/vision). `provider-documented`
- **Google Gemini** (https://ai.google.dev/gemini-api/docs/pricing, which redirects to https://aistudio.google.com/docs/pricing; read through a page summariser, first 100,000 characters only): Gemini 2.5 Flash-Lite US$0.10 / US$0.40; Gemini 3.1 Flash-Lite US$0.25 / US$1.50; Gemini 3.5 Flash-Lite US$0.30 / US$2.50; Gemini 3.8 Flash US$0.75 / US$3.75; batch about half. Image rule: 258 tokens if both sides ≤384 px, otherwise 768×768 tiles at 258 tokens each (https://aistudio.google.com/docs/image-understanding). `provider-documented`
- **OpenAI** (https://developers.openai.com/api/docs/pricing): gpt-6-luna US$0.10 / US$0.50; gpt-6.1-terra US$1 / US$5; gpt-6.2-sol US$2 / US$10 (short-context, standard). Image rule: 32×32 px patches times a per-model multiplier; the guide's example gives 1,229 tokens for 1024×1024 at multiplier 1.2 (https://developers.openai.com/api/docs/guides/images-vision). The multiplier for each model was not read. `provider-documented`

Worked cost per photo, **our arithmetic**, assuming one ~1000 px photo, 400 prompt tokens and 500 output tokens, no reasoning tokens (`inferred`):

| Model | Image tokens | Cost per photo (US$) | Per 1,000 photos |
|---|---|---|---|
| Claude Haiku 5.5 | 1,296 | ≈0.0004 | ≈0.42 |
| Claude Sonnet 5.6 | 1,296 | ≈0.0084 | ≈8.40 |
| Gemini 2.5 Flash-Lite | ≈1,032 | ≈0.0003 | ≈0.34 |
| Gemini 3.1 Flash-Lite | ≈1,032 | ≈0.0011 | ≈1.11 |
| Gemini 3.8 Flash | ≈1,032 | ≈0.0029 | ≈2.95 |
| OpenAI gpt-6-luna | ≈1,229 (if multiplier 1.2) | ≈0.0004 | ≈0.41 |
| OpenAI gpt-6.1-terra | ≈1,229 (if multiplier 1.2) | ≈0.0041 | ≈4.13 |
| LogMeal Analyse plan | n/a | €0.0082 (€180 ÷ 22,000) | €8.18; extras €10 |

Reasoning ("thinking") output, retries and a second confirmation call would raise these. All are cloud; none runs on the phone. Each provider's data-retention terms for API images were not opened in this pass: `unknown`.

**Adopt:** send the model our own dish list and ask it to choose from it or say "not sure", then map to our table for numbers. **Avoid:** letting the model invent the calorie figure. **Verdict:** verified API (already the app's route); pick the model on the 100 weighed meals, not on price.

## 15. Local Pakistani and Gulf alternatives found

- **Kalorist** ("Kalorist: AI Nutrition Coach", Kalorist Global Inc.). Seen in the Pakistan Play search results with a 3.9-star rating; its own listing was not opened. Already compared in `docs/NUTRITION.md`. `unknown` beyond name and publisher.
- **calog.cc.** Chat-only logging ("No food database, no forms"): type, talk or photo; each line can be tapped to fix; reads a workout screenshot. https://calog.cc/ `provider-documented`. Price and maker `unknown`. It has no food table, so every number is a model estimate.
- **NutriHygiene.** Pakistani dishes in katori, roti, plate and glass; My Meals; 100+ downloads, 6 reviews. https://play.google.com/store/apps/details?id=com.nutrihygiene.app `provider-documented`
- **Gulf and Arabic apps** named in search results only, pages **not opened**: Sahn, Zadi, Suarat, Khtwa, Kilo (Saudi chains), Momken. Each claims roughly 200 to 250 Gulf dishes and photo logging. All `unknown`.

Reading across them: every local entrant now offers typed or spoken mixed-language logging and household units. The differences that remain are provenance labels (Calorify), oil level and tray sharing (zauq.ai), and depth of restaurant menus (Calorify). None publishes weighed-meal evidence.

---

## Part C. What matters for the build

## 16. Summary of verdicts

| Reference | Verdict | One-line reason |
|---|---|---|
| Healthify | Improve our own code | No route; independent test not favourable |
| Calorify | Improve our own code; leave data out | Terms forbid reuse; badges and order builder worth copying |
| zauq.ai | Improve our own code | Oil level and tray share are the ideas; product too new |
| Cronometer | Improve our own code | Data-confidence and cooked-weight patterns; no API |
| Asken | Leave out | Japan-only; ran high in two studies |
| Boohee | Leave out | China-hosted; terms unknown |
| MacroFactor | Improve our own code | Method already adopted |
| LogMeal | Defer | Costlier per photo; keeps and trains on images |
| FatSecret Platform | Verified API (US, live only); defer Premier | 24-hour cache rule; PK and UAE need a quote |
| INDB | License data or leave out | No licence on the data files |
| USDA FDC | License data (CC0) | Public domain |
| NIH DSLD | License data (CC0), low priority | US labels only |
| mySymptoms | Improve our own code | Wording only |
| Vision models | Verified API | Cheapest route; choose by test |

## 17. Design points drawn from the above (ours to decide)

1. Show a source badge on every number: Published by the maker / Adapted / Modelled (≈) / AI estimate.
2. Ask two questions on any desi or Gulf cooked dish when the photo cannot tell: oil level (four steps) and "how many shared this?".
3. Photo result is a list to confirm, never an auto-save. Offer "Did it also have…?" for unseen items (oil, ghee, raita, chutney).
4. Show estimated grams before energy, so the correction lands on portion.
5. Keep "not known" for vitamins and minerals and show the share known.
6. Recipes get a cooked weight.

## 18. "100 weighed local meals" collection protocol

Purpose: create the first ground truth for our own photo, voice and portion estimates. Until it is run, every accuracy statement about the app stays **unverified**. This is a design for a dietitian to review, not a result.

**What to collect (100 meals).** Fix the list before any model is run, and do not change it afterwards.

| Group | Meals | Examples |
|---|---|---|
| Single dry items | 10 | roti, paratha, naan, boiled rice, samosa |
| Single gravy dishes in a katori | 15 | daal, chicken salan, qeema, nihari, haleem |
| Rice dishes | 10 | biryani, pulao, mandi, kabsa |
| Mixed home plates (2 to 4 items touching) | 25 | roti + salan + raita; daal chawal + salad |
| Restaurant and takeaway | 15 | karahi, BBQ platter, shawarma, burger, pizza slices |
| Obscured or layered | 10 | wrap, bun kabab, stuffed paratha, haleem under garnish |
| Shared tray or degh, one person's share | 5 | mandi tray, family karahi |
| Leftovers (start and end photo) | 5 | half-eaten plate, bones left |
| Drinks and sweets | 5 | doodh patti, lassi, kheer, gulab jamun |

At least 30 meals cooked at home by at least 5 different cooks, so oil varies as it does in life. At least 20 from Karachi or Lahore restaurants and 10 from UAE restaurants.

**Equipment.** Kitchen scale reading to 1 g (checked with a known weight each day); a second scale for pots up to 5 kg; the phones clients actually use (one mid-range Android, one iPhone); ordinary plates and katoris.

**For home-cooked dishes: recipe yield.**

1. Weigh every raw ingredient as it goes in, including water. Weigh the oil or ghee bottle before and after to get fat used, to 1 g.
2. Weigh the empty pot. Weigh pot plus finished dish. Cooked yield = difference.
3. Per-gram composition of the cooked dish = sum of ingredient nutrients ÷ cooked yield (water loss changes weight, not nutrients). Use USDA SR Legacy or CoFID values per raw ingredient and record the table and record number.
4. Note oil left in the pot or skimmed off: weigh it and subtract.

**For each plated meal.**

1. Weigh the empty plate or katori. Add each item separately and weigh after each addition, so every item has its own grams.
2. For gravies, weigh solids and liquid separately where possible (lift meat or pulses with a slotted spoon). Record visible oil layer: none, thin, thick.
3. Photograph before eating: one photo at about 45 degrees as a client would, one from above. Ordinary indoor light. No reference card in the main photo; take a third photo with a card or spoon for a later sub-test.
4. Record a voice note describing the meal as a client would, in the client's own language mix, and a typed version.
5. Leftovers: weigh what is left (bones, rice, gravy) and photograph it. Eaten = served − left.
6. Shared tray: weigh the tray before; weigh what the one person takes, or weigh the tray after each person.

**Restaurant items.** No recipe is known. Weigh each component. Record the restaurant's own published nutrition if it exists. For 10 of these, if budget allows, send a duplicate portion to a food laboratory for energy, protein and fat; otherwise mark their reference energy as "modelled" and report them separately.

**Reference values.** Energy, protein, fat and carbohydrate per item from weighed grams × the cooked-dish composition above. Each reference value carries its own uncertainty note (lab / weighed recipe / weighed with modelled recipe).

**Running the test.** Each photo and each voice or text description goes through the app's logging path once, unedited, by someone who has not seen the weights. Then a second person corrects the result in the app as a client would, timed.

**Error measures (report all, per group and overall).**

| Measure | Definition |
|---|---|
| Item omissions | Items weighed but missing from the app's list ÷ items weighed. Report oil, ghee, raita and chutney separately. |
| Wrong items | Items listed that were not on the plate ÷ items listed. |
| Grams error | Per item: (estimated g − weighed g). Report median, the middle 50% range, and the share within ±25%. |
| Energy error | Per meal, in kcal and as % of reference. Report mean bias (direction matters: R3 expects under-reporting), mean absolute error, and limits of agreement. |
| Protein error | Per meal, in g and %; same statistics. |
| Correction time | Seconds from result shown to "save" after fixing it; and number of taps. |
| Refusal rate | Share of meals where the app said "not sure" or asked a question; and of those, how often the question was the right one (oil, shared, home or restaurant). |
| Confident-wrong rate | Share of meals with energy error over 30% where the app showed no uncertainty. This is the safety number. |

**Rules.** No tuning on these 100 meals; if prompts or tables are changed after seeing results, collect a fresh 30 to re-test. Keep the photos and weights private and consented; no faces. Report the home-cooked, restaurant and obscured groups separately; a single average will hide the weak group. A registered dietitian signs the reference values. Sample size of 100 gives a first estimate only; it will not support a public accuracy figure.

---

## Cost inputs

All read on 2026-12-23. "Quote required" means no price is published.

| Item | Price | Unit | Source |
|---|---|---|---|
| LogMeal Recognise | €80 / month, 10,000 credits; extra €0.01 | per month, excl. VAT; 20% off annual | https://logmeal.com/api/pricing/ and https://logmeal.com/wp-json/mygs-nutrition-analyzer/v1/api-pricing |
| LogMeal Analyse | €180 / month, 22,000 credits; extra €0.01 | same | same |
| LogMeal Monitor | €395 / month, 22,000 credits; extra €0.01 | same | same |
| LogMeal Recommend | €610 / month, 26,400 credits; extra €0.03 | same | same |
| LogMeal trial | €0, 30 days or 200 queries, 5 users | once | same |
| FatSecret Basic | Free, 5,000 calls/day, US data only | per day | https://platform.fatsecret.com/api-editions |
| FatSecret Premier Free | Free on approval (start-up under US$1M revenue and funding), US data only | n/a | same |
| FatSecret Premier (PK, UAE, India data) | **Quote required** (per market) | n/a | same |
| FatSecret image recognition / NLP add-on | **Quote required** (tiers of 25,000 inputs a month; 50% off on Premier Free) | n/a | same |
| Claude Haiku 5.5 | US$0.10 in / US$0.50 out | per million tokens (prompts ≤100k) | https://platform.claude.com/docs/en/about-claude/pricing |
| Claude Sonnet 5.6 | US$2 in / US$10 out | per million tokens | same |
| Claude Opus 5.6 | US$4 in / US$20 out | per million tokens | same |
| Claude Batch API | 50% off input and output | n/a | same |
| Claude image | 1,296 tokens for 1000×1000 px | per image | https://platform.claude.com/docs/en/build-with-claude/vision |
| Gemini 2.5 Flash-Lite | US$0.10 in / US$0.40 out | per million tokens | https://aistudio.google.com/docs/pricing (via https://ai.google.dev/gemini-api/docs/pricing) |
| Gemini 3.1 Flash-Lite | US$0.25 in / US$1.50 out | per million tokens | same |
| Gemini 3.5 Flash-Lite | US$0.30 in / US$2.50 out | per million tokens | same |
| Gemini 3.8 Flash | US$0.75 in / US$3.75 out ("through 2026") | per million tokens | same |
| Gemini image | 258 tokens per 768×768 tile | per tile | https://aistudio.google.com/docs/image-understanding |
| OpenAI gpt-6-luna | US$0.10 in / US$0.50 out | per million tokens | https://developers.openai.com/api/docs/pricing |
| OpenAI gpt-6.1-terra | US$1 in / US$5 out | per million tokens | same |
| OpenAI gpt-6.2-sol | US$2 in / US$10 out | per million tokens | same |
| OpenAI image | 32×32 px patches × model multiplier (example 1,229 tokens at 1024×1024) | per image | https://developers.openai.com/api/docs/guides/images-vision |
| USDA FoodData Central | Free; 1,000 requests/hour per IP with key | n/a | https://fdc.nal.usda.gov/api-guide |
| NIH DSLD API | Free; limits unknown | n/a | https://api.ods.od.nih.gov/dsld/v9/ |
| INDB | Free to download; reuse permission not stated | n/a | https://github.com/lindsayjaacks/Indian-Nutrient-Databank-INDB- |
| Calorify Pro (consumer benchmark) | PKR 249 / month | per user | https://calorify.pk/ |
| zauq Pro (consumer benchmark) | Rs 300 / month or Rs 2,000 / year (PK); AED 24.99 / month or 99.99 / year | per user | https://zauqai.app/ |
| Cronometer Gold (benchmark) | US$10.99 / month, or US$59.99 / year | per user | https://cronometer.com/gold |
| MacroFactor (benchmark) | US$11.99 / month, US$71.99 / year | per user | https://apps.apple.com/us/app/macrofactor-macro-tracker/id1553503471 |
| Healthify India (benchmark) | Healthify+ ₹499 and ₹1,899; Smart Plan ₹499 to ₹4,199 | per purchase, durations not labelled | https://apps.apple.com/in/app/id943712366 |
| Asken (benchmark) | ¥480 to ¥580 / month; ¥4,400 / year | per user | https://apps.apple.com/jp/app/id687287242 |
| Boohee (benchmark) | ¥15 to ¥18 / month; ¥128 / year | per user | https://apps.apple.com/cn/app/id457856023 |
| mySymptoms (benchmark) | £9.99 / month; £49.99 / year | per user | https://apps.apple.com/gb/app/mysymptoms-food-diary/id405231632 |

The per-photo figures in section 14 are our arithmetic from these prices, not published prices.

## Could not verify

- Healthify: how Snap estimates and corrects portions; barcode scanning; any confirmation step; Urdu or Arabic support; privacy policy (404 at the URL tried); Pakistan and UAE prices; any partner API; the merger date (press pages not opened or 403).
- Healthify: the claim of 60 to 70% recognition is the company's from 2023; no later figure was found.
- Calorify: the iOS store listing; which trial length is current (2 or 7 days); which restaurant count is current (223 or 245); how "Derived" values are adjusted; any accuracy test.
- zauq.ai: every capability (10+ downloads, no reviews); calorie effect of each oil level; whether Roman Urdu works in voice calls.
- Cronometer: help-centre pages returned 403 to a normal fetch and were read through the help centre's public article feed instead; partner API existence rests on a user's forum post; NCCDB licence terms not opened.
- MacroFactor: macrofactor.com (bot check); current feature pages.
- LogMeal: any accuracy figure; Pakistani or Gulf dish coverage; whether training use can be switched off by contract.
- FatSecret: Premier and image-recognition prices; size of the Pakistan and UAE datasets; which fields are "storable indefinitely"; its image API's result in the July 2026 preprint.
- INDB: whether the paper's supplement contains the full recipe table; rights in the two source textbooks and in IFCT 2017 values.
- DSLD: API guide page (403), so key requirement, rate limits and disclaimer wording.
- Gemini prices were read through a page summariser that saw only the first 100,000 characters; OpenAI's per-model image multiplier was not read. Re-check both before the cost sheet is final.
- API image-retention terms for Anthropic, Google and OpenAI were not opened in this pass.
- Kalorist's own listing, and all Gulf apps (Sahn, Zadi, Suarat, Khtwa, Kilo, Momken): not opened.
- Full texts of PMID 42429442, 41133373, 33138088, 36145130 and 42619751: abstracts only.
- No independent study of meal-photo logging on Pakistani or Gulf food was found.
