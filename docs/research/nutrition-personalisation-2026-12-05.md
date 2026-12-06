# Nutrition personalisation: Carbon, MacroFactor, MyFitnessPal and others vs Shred

Written 5 December 2026. Research and a proposal only. This follows `nutrition-compare-2026-12-05.md`; everything built from that doc (PR #86) counts as "Shred has it".

**Sources.** Official sites, help centres and App Store listings. Many are the vendors' own claims. "INFERRED" means a judgement, not a stated fact. Nobody signed up to the apps.

**Shred already has** desi dish models, Urdu and Roman Urdu logging, photo and barcode logging, restaurants and carts, and shared plates. It also has Ramadan meals, usual meals, saved meals, fixed meals with + Add, favourites, recents, Quick add, recipes and label scan. On the method side: weekly check-ins on a chosen day with an estimated burn, trend weight, diet style, training-day calories, the shaadi/dawat budget, diet breaks, a diet plan with swaps and a shopping list, food memory, fuel timing, period-aware weigh-ins, the coach dashboard and the AI chat.

---

## What we could add

Effort: **S** = a day or less, **M** = a few days, **L** = a week or more.

| # | Addition | Who does it | Why it suits desi users | Effort | Risk |
|---|---|---|---|---|---|
| 1 | **More calories on days you pick** (Friday lunch, Sunday family meal), same weekly total | MacroFactor calorie shifting ([help](https://help.macrofactorapp.com/en/articles/30-does-macrofactor-support-refeeds-diet-breaks-or-carb-cycling)) | Big family meals come every week, on the same days. The shaadi budget only covers one-off events. | S | Low |
| 2 | **Your patterns**: "Fridays run about 500 over, mostly dinner", with one fix each | Lose It! insights ([App Store](https://apps.apple.com/ae/app/id297368629)) | Turns the weekly report into "here's where it goes". It can offer #1 as the fix. | M | Low |
| 3 | **Snap any menu**: the whole printed menu is estimated, and you see the best picks for what's left today | FoodieFit, Menu AI, MenuMacros ([1](https://apps.apple.com/us/app/-/id6760638090), [2](https://apps.apple.com/us/app/menu-ai-any-menus-macros/id6743093770), [3](https://apps.apple.com/us/app/menu-macros/id6747625065)) | Covers every dhaba and Dubai cafeteria, not only the places we have menus for. Shred reads one item's printed calories today. | M | Low, if labelled as estimates |
| 4 | **Family size and a shopping list on WhatsApp** for whoever shops or cooks | MyFitnessPal Premium+ ([page](https://www.myfitnesspal.com/premium-plus)) | The mother or the cook usually buys the food, not the client. Food comes from one handi. | S–M | Low |
| 5 | **Leftovers**: tonight's salan becomes tomorrow's lunch in the plan | Eat This Much ([help](https://help.eatthismuch.com/help/what-do-i-get-for-subscribing)) | Cook once, eat twice is normal in desi homes. | S | Low |
| 6 | **Budget a day** (PKR or AED), cheapest protein first | Eat This Much ([help](https://help.eatthismuch.com/help/how-can-i-get-lower-budget-meal-plans)) | Students and workers. Shred has a rough budget setting but no prices. | M (needs prices) | Low |
| 7 | **Short daily lessons** (5, 10 or 15 minutes) in Urdu or Roman Urdu, in QK's voice | Noom ([how it works](https://www.noom.com/blog/weight-management/what-is-noom-how-does-noom-work/)) | Lessons on real habits: chai and biscuits, finishing your plate, eating to please hosts. | M–L (mostly writing) | Medium: general education only |
| 8 | **How filling a food is**, shown as a hint and never as good or bad | Noom colours ([FAQ](https://www.noom.com/support/faqs/)) | Explains why paratha breakfasts leave you hungry. | M | Guilt risk (see below) |
| 9 | **Plants this week**: daal, sabzi and spices all count | ZOE ([app](https://zoe.com/app)) | Desi food is plant-rich, so it's easy praise. | S | Low; no gut-health claims |
| 10 | **Pin up to 3 nutrients** and see weekly progress (iron, vitamin D, B12) | Cronometer ([Gold](https://cronometer.com/gold)), MacroFactor ([page](https://macrofactor.com/micronutrients-nutrient-explorer/)) | Shred lists foods high in each nutrient but shows no progress. | S–M | Low |
| 11 | **Breastfeeding mode**: more calories, no hard cut, protein first | Cronometer ([news](https://www.nutritioninsight.com/news/cronometer-adds-immunity-and-womens-health-to-micronutrient-tracking-app.html)) | Postpartum food (panjiri, ladoo) is energy-dense. Shred only blocks cuts in pregnancy today. | M | Medium–high: clinician review |
| 12 | **Step back up after a cut**: maintenance in small weekly steps | Carbon ([how it works](https://joincarbon.com/how-it-works)) | People who stop a cut often overshoot after Eid or a wedding. Shred has diet breaks but nothing for the end of a cut (checked `js/phase.js`). | S–M | Low; never "metabolism repair" |
| 13 | **Voluntary fasts** (Monday and Thursday, 6 of Shawwal, Ashura): Sehri and Iftar targets, no weigh-in penalty | No app models this (INFERRED); timers in Cronometer ([blog](https://cronometer.com/blog/fasting-with-the-cronometer-app/)) and Yazio | A common Muslim practice. It reuses Shred's Ramadan logic. | S | Low; no "detox" claims |
| 14 | **GLP-1 mode** (Ozempic and similar): dose day, side effects, protein and strength first | MyFitnessPal, April 2026 ([support](https://support.myfitnesspal.com/hc/en-us/articles/40936733058445-GLP-1-Support)) | Widely used in the UAE (INFERRED). | M | **High**: medication, DHA question |

## Recommended, in order

1. **#1 More calories on days you pick.** A small change to the training-day code that matches real desi weeks.
2. **#2 Your patterns.** Shows the leak and offers #1 as the fix.
3. **#13 Voluntary fasts.** Small, culturally specific, and reuses the Ramadan code.
4. **#4 + #5 Family shopping list on WhatsApp, plus leftovers.** Puts the plan in the hands of whoever cooks.
5. **#3 Snap any menu.** The fastest way around the restaurant-coverage gap. It needs the photo server.

Next after those: **#10** pinned nutrients and **#12** step back up after a cut. **#7** lessons are high value but are mostly QK's writing. **#11** and **#14** need a clinician and a compliance review first.

## Not recommended

- **Hiding the diary behind a summary screen.** This was MyFitnessPal's April 2026 mistake.
- **Paywalling basic logging** (barcode, photo, voice). Shred's ease is its edge.
- **Food ratings or colours that read as good or bad**, or that can't be switched off. They clash with Shred's no-guilt rule. Dietitians warn they add food guilt ([Healthline on Noom](https://www.healthline.com/nutrition/noom-diet-review)). Lifesum's rating can't be hidden ([help](https://help.lifesum.com/en/article/food-rating-1afp5ga/)).
- **Rigid meal clocks and locked plans.** RP Diet Coach and HealthifyMe users complain about them.
- **Fasting "body stage" or autophagy timers**, and **personal food scores from glucose monitors.** Weak evidence or medical-device territory, so a UAE health-claim risk.
- **Automatic calorie rollover.** MacroFactor makes it manual and doesn't recommend it for most people.

Every addition that is shown to clients goes through `compliance-checker` first. Automatic changes say "the app", never "QK".
