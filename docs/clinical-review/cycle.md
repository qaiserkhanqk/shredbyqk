# Menstrual cycle: rules waiting for review

Written 23 Dec 2026 by the mind and cycle build helper (Claude). Nothing here has been reviewed by a clinician. No reviewer is named anywhere. The older cycle wording (comfort suggestions, premenstrual patterns, doctor checks, pregnancy, midlife, the companion) still carries `awaiting_clinician_review` in code and is not relabelled here.

The app responds to what she logs today. It does not set training or food from a cycle phase: a meta-analysis of 78 studies found at most a trivial effect of phase on performance (McNulty 2020, PMID 32661839), and an umbrella review called phase-based training premature (Colenso-Semple 2023, PMID 37033884).

"[J]" means our judgement.

## Register: rules that wait for a named reviewer

Code: `js/cycle-care.js` `RULE_REVIEW`, `REVIEWED` (empty), `ruleApproved(id)`.

| Rule id | Plain wording | Source | Status |
|---|---|---|---|
| cycle.care.pain-relief | On a painful day, name ibuprofen-type pain relief as something that helps period pain. | Cochrane review, Marjoribanks 2015, PMID 26224322 | **Waits for a doctor or pharmacist.** Until an entry carries a reviewer, the app says only: "A pharmacist can tell you which pain relief is safe for you." |

## Rules that apply now (safer by default)

| Rule id | Plain wording | Numbers | Source | Status |
|---|---|---|---|---|
| cycle.care.hard-day | A day with heavy or very heavy flow, moderate or severe pain, low energy, a low mood, or strong cravings gets one short card on Training: what can help, and (for pain, heavy flow or low energy) an offer of a lighter session. Nothing changes unless she taps. | Her own taps | Wording [J] | Applies now. For a gynaecologist to read. |
| cycle.care.heat | Heat on the lower tummy can ease period pain. | — | Jo 2018, PMID 30389956 (few, small trials) | Applies now. |
| cycle.care.movement | Gentle movement can ease period pain. | — | Cochrane review, Armour 2019, PMID 31538328 (low-quality trials) | Applies now. |
| cycle.care.sleep | An early night can count for more than a session today. | — | Sleep is more disturbed late in the cycle (Baker 2022, PMID 35659080); the swap is [J] | Applies now. |
| cycle.care.cravings | Appetite often rises before a period. Eating a bit more is normal. A proper meal helps, with a normal portion of what she fancies. No calorie talk, no "burn it off". | Cravings "strong" in the Cycle log, or 2+ of 3 on the check-in chip | Higher intake before a period: Tucker 2025, PMID 39008822. The meal advice is [J]. | Applies now. For a dietitian with eating-disorder awareness. |
| cycle.care.endometriosis | With endometriosis declared, one extra line on a painful day: pace the day; her doctor's plan comes first. | Flag `endometriosis` in `js/health-profile.js` | [J] | Applies now. For a gynaecologist. |
| cycle.care.doctor-now | Severe pain, or very heavy flow that stops usual activities: "check with a doctor before you train", with the existing urgent signs. Rest is offered beside the lighter session. | Her own taps | Existing urgent wording (`js/cycle/doctorchecks.js` `URGENT`) | Applies now. |
| cycle.care.blood-count | Two or more heavy days and three or more low-energy days in 5 weeks: "worth a blood count and a ferritin test. Ask a doctor about both." Never an iron dose. | 2 heavy days, 3 low-energy days, 35 days | The principle is NICE NG88; the counts are [J] | Applies now. |
| cycle.care.fuel | No period logged for 90 days, with a calorie deficit or hard training or low intake: "please talk to a doctor. Until then, eating at your everyday level is the safer choice." The hook `foodHook().holdDeficit` lets Food end the deficit. No condition is named. | 90 days | ACOG Committee Opinion 651, PMID 26595586; IOC consensus 2023, PMID 37752011 | Applies now. The deficit hold itself needs the nutrition screens to read the hook. |
| cycle.doctor.mood-impact | A low, anxious or irritable mood on days she rated symptoms 7 or more of 10 for getting in the way, in 2 or more cycles in 6 months: added to the existing "worth a doctor's check" card. | 7 of 10, 2 cycles | ACOG Clinical Practice Guideline 7, PMID 37973069, for the principle; the numbers are [J] | Applies now (`js/cycle/doctorchecks.js` `moodImpact`). |
| cycle.care.one-offer | One easier-session offer a day. Training's card owns it when Cycle tracking and energy days are on; Home's cramps card stands down. An answer to either closes both. | — | Design | Applies now. |

## Cycle insight: added 23 Dec 2026 (second helper)

Her own history, shown inside the "Your cycles at a glance" fold. Code: `js/cycle/insight.js`, `js/cycle/comfort.js`, `js/cycle/status.js`. Nothing here tells her what to take or do in amounts, so **no new rule waits for a signature**. Each line below only describes her own log or makes the app more cautious. A clinician is still welcome to read the wording.

| Rule id | Plain wording | Numbers | Source | Status |
|---|---|---|---|---|
| cycle.insight.helped | After she marks a comfort idea as tried, the app asks "Did it help? Yes / A little / No". Her answers are shown back as "On hard days you said these helped: …", with her own counts. Medicines are never recorded. The list never changes training or food. | Shown after 3 answers in total | The floor of 3 is [J] | Applies now. |
| cycle.insight.range | "Your last N cycles ran from A to B days." From her own starts in the last 12 months. Not shown in pregnancy. On hormonal contraception it says "gaps between bleeds". | 12 months | Her own log; the 12-month span is the existing glance setting | Applies now. |
| cycle.insight.before-period | "Before your last 3 periods you logged: …". The existing premenstrual rule, said as history. | 3 cycles | Existing rule in `js/cycle/premenstrual.js` (C-PASS, already cited there) | Applies now. Wording for a gynaecologist. |
| cycle.insight.no-period | When no period is expected to be logged, the Today line is quiet and kind, and the "learning your cycle" and empty estimate cards are not drawn. Cases: hormonal contraception with no bleed logged for 90 days; after a birth with no period since; she said she has no periods and none is logged for 90 days; 12 months with no period in perimenopause mode (the existing "any bleeding is worth a doctor's check" line is repeated). | 90 days; 12 months | 90 days is the doctor checks' own number (ACOG Committee Opinion 651, already cited in `js/cycle/doctorchecks.js`). 12 months is STRAW+10, already cited in `js/cycle/midlife.js`. Using them for a quieter screen is [J]. | Applies now. For a gynaecologist. |
| cycle.status.after-birth | After a birth entered in pregnancy or postpartum mode, only periods after the birth count towards "your periods are back". Before this fix, periods from before the pregnancy counted, and estimates came back on the day of the birth. | 2 cycles after the birth (unchanged) | Existing rule; this closes a defect | Applies now (more cautious). |
| cycle.wording.kind | No "late" or "overdue" about a period. "Your period may be late" is now "No period logged yet". "Periods are sometimes late" is now "Periods do not always come on time". "It can be early or late" is now "It can come earlier or later". The estimate card says "past your usual range". | — | Wording [J] | Applies now. |

## A decision for QK and a regulatory adviser

**The "Likely ovulation window" line** (`js/hormones.js`). It shows dates from her own test strips. A dated ovulation line is fertility information about one person, and calendar or app predictions are often wrong (about 1 in 5 right in one study of apps: Johnson 2018, PMID 29749274). What was done now: the standing line beside it reads "An estimate from your own tests, not contraception. Not for timing a pregnancy either." No alert, colour or notification is attached to it. What is open: whether the window should be shown at all before any regulatory submission. That is not a code decision.

## Not changed

Phase education text, the premenstrual pattern rule, period estimates, pregnancy and midlife modes, and the existing doctor checks keep their current wording and their `awaiting_clinician_review` status.

## Hygiene guide topics awaiting reviewed wording

Added 23 Dec 2026 (master brief, section 08 D, journey 11). Code: `js/hygiene-guide.js` `TOPICS`, `REVIEWED` (empty).
The app holds the topic titles only. No guidance text has been written, in English or Urdu. Until a topic id is in
`REVIEWED` and has wording, the screen shows "This guide is being checked by a health professional" and a link to the
source page. The screen is titled "Care guides". It asks for no photo, stores nothing, and sends nothing.

For each topic we need: reviewed wording in plain English (reading age about 10), reviewed Urdu wording (using "aap"),
the age range it suits, and where to send a member for urgent and for routine care (reviewed separately).

| Topic id | Title | Urdu title (title only) | Source page to review against | Status |
|---|---|---|---|---|
| `firstPeriods` | First periods | پہلی ماہواری | NHS, https://www.nhs.uk/conditions/periods/ | **Waits for reviewed wording.** |
| `products` | Period products | ماہواری کی مصنوعات | NHS, https://www.nhs.uk/conditions/periods/ | **Waits for reviewed wording.** |
| `changingWashing` | Changing and washing | تبدیل کرنا اور دھونا | WHO, https://www.who.int/news-room/fact-sheets/detail/menstrual-health | **Waits for reviewed wording.** |
| `reusable` | Reusable products | دوبارہ استعمال ہونے والی مصنوعات | WHO, https://www.who.int/news-room/fact-sheets/detail/menstrual-health | **Waits for reviewed wording.** |
| `disposal` | Disposal | استعمال کے بعد پھینکنا | WHO, https://www.who.int/news-room/fact-sheets/detail/menstrual-health | **Waits for reviewed wording.** |
| `exerciseSwimming` | Exercise and swimming | ورزش اور تیراکی | NHS, https://www.nhs.uk/conditions/periods/ | **Waits for reviewed wording.** |
| `schoolTravel` | School and travel | اسکول اور سفر | WHO, https://www.who.int/news-room/fact-sheets/detail/menstrual-health | **Waits for reviewed wording.** |
| `skinIrritation` | Skin irritation | جلد کی جلن | NHS, https://www.nhs.uk/conditions/periods/ | **Waits for reviewed wording.** |
| `getHelp` | When to get help | آپ مدد کب لیں | NHS, https://www.nhs.uk/conditions/periods/ | **Waits for reviewed wording.** |

The source pages were named in the brief. Nobody has yet checked that each page covers its topic: the reviewer should
say which page, or a better one, each topic should link to. The Urdu titles also need a native reader's check.

Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

## Training label by phase, and resting heart rate in pregnancy

Added 1 Jan 2027. **Neither has been reviewed by a clinician.** Code: `js/cycle/phase-labels.js` `TRAINING_ITEM` and
`js/cycle/pregnancy-heart.js` `REVIEW_ITEM`, `REVIEWED` (empty). The studies do not support the training label; showing it is
QK's product decision.

| Rule id | Plain wording | Numbers | Source | Status |
|---|---|---|---|---|
| CY-PHASE-TRAIN@1 | A Low or High training label on each estimated part of the cycle: period Low, before ovulation High, around ovulation High, after ovulation Low. A guide only: it changes no weight, set, food, plan or hold. Her own rated sessions replace it. High is not shown with illness, the early signal, injury, pain, soreness, a low check-in, low energy or an open health check. | 3 cycles, 2 rated sessions in a phase, 3 in 4 cycles alike, all [J] | QK's product decision, NOT supported by the studies: doi:10.1249/MSS.0000000000004031 (24 women, no benefit); doi:10.1007/s40279-020-01319-3 (78 studies, trivial effect). Abstracts read | **Not reviewed.** Shown by owner decision, 1 Jan 2027 |
| CY-PREG-HR@1 | In pregnancy, her own resting heart rate by week beside the middle value from one study. No alarm and no verdict. Hidden when she is unwell or a safety hold is open. Always with: "This cannot tell you if you or your baby are well. If you feel unwell or worried, call your maternity unit." | Trimesters 67, 72, 75.5 bpm; 3 readings a week and 3 weeks [J] | doi:10.1016/j.xagr.2024.100388 (612 pregnancies with heart data; full paper read; about half had a complication) | **Not reviewed. OFF until signed.** |

Questions for the reviewer: is a Low or High label acceptable when the evidence does not support it? Could the pregnancy
chart reassure someone who should call, or worry someone who is well?

CY-PHASE-TRAIN@1. Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject

Note on CY-PREG-HR@1: Kept off by QK's decision, 1 January 2027. Not reviewed.

CY-PREG-HR@1. Reviewed by: ______________________  Registration: ____________  Date: __________  Decision: approve / change / reject
