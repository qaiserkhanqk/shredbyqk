# Where we stand: 13 December 2026

**For:** QK · **App:** Shred (to be renamed) · **Code:** branch `claude/qk-health-update`, 3 commits today, not pushed or installed

## The short answer

**We are close to a private beta, not to a public launch.**

The app itself is large and now much safer. About 380 code files, 78,000 lines and 475 test files; every test passes. What stands between us and a public App Store launch is mostly not code. It is the things only you, a clinician or Apple can do: the server, the name, legal pages, clinical sign-off, real-phone testing, payments.

My honest estimate:
- **Private beta with your own clients (TestFlight): about 2–4 weeks**, once the server is set up and the medical areas are switched off or limited.
- **Public launch: about 2–4 months**, mostly waiting on clinicians, the clinic accuracy study and the legal side.

## What the app does today

| Area | What's there | State |
|---|---|---|
| Training | 30+ programmes, progression, deloads, youth limits, hybrid, running, sport and athlete plans, seated plans, home kit | Strong. Some hybrid and running set totals still to fix |
| Coaching | Coach dashboard, invite codes, chat with Muhammad (AI assistant), weekly reviews, locks and overrides | Built; needs the server live |
| Food | Pakistani, Indian and Arab dishes, Urdu and Roman Urdu voice, photos, barcodes, diet plans, Ramadan, allergies and vegan | Strong and now safe on allergies |
| Cycle | Tracking card on Home, forecasts, symptoms, life stages | Built; private by design (like Flo) |
| Mind | Help Now, calm sessions, recitation (optional), habits, brain tasks | Built; urgent help fixed today |
| Bloods and longevity | Upload results, blood plan, supplement guide, biology overview | Safer today; needs pharmacist and clinician review |
| Movement | Gait check, two-phone lab, Performance Lab, rehab with joint range | Safer today; needs the accuracy study |
| Wearables | Apple Health | Android/Health Connect on hold |

## How we compare

What other apps do well in each area, from what I know of them (as of mid-2026; their prices and latest features are not checked here):

| Area | Leading apps | Where they're ahead | Where Shred is ahead |
|---|---|---|---|
| Strength training | Fitbod, Hevy, Strong | Years of polish, huge exercise video libraries, millions of users' data | Coach in the loop, safety holds, youth limits, sport and hybrid plans in one place |
| Human coaching | Future, Trainerize, TrueCoach | Proven coach platforms, payments built in | Your own method, Urdu/Roman Urdu, AI assistant that answers in your voice, regional food |
| Food | MyFitnessPal, MacroFactor, Cronometer | Massive food databases, smart calorie adjustment (MacroFactor), detailed micronutrients (Cronometer) | Desi and Gulf dishes, Urdu voice, Ramadan, food photos tuned for the region |
| Cycle | Flo, Clue | Large user bases and medical advisory boards | Linked to training and food; kept fully private, like Flo now |
| Recovery | Whoop, Oura | Their own hardware and validated sensors | Works with what people already have; no device to buy |
| Bloods | Function Health, InsideTracker | Labs included, doctors review results | Blood plan linked to training and food; coach can follow it |
| Rehab | Hinge Health, Sword Health | Regulated medical products with clinical trials and physios | Phone camera only, cheaper, regional; but not yet regulated or validated |
| Mind | Calm, Headspace, Muslim Pro | Content libraries, brand trust | Faith options, Urdu, urgent help that works offline |

**Our real advantage:** nobody else puts training, food, cycle, bloods, rehab and a real coach in one app built for Pakistani, Indian and Gulf users, in Urdu and English, with faith and Ramadan built in.

**Our real risk:** doing everything means each area is checked less deeply than a specialist app. The review showed this: one area knew about an allergy or a rest day while another ignored it. Today's fixes closed the worst of those gaps.

## What blocks a public launch

**Only you can do these**
1. **Choose the new name.** It goes on the App Store, the privacy page and the Android app id, which can never change.
2. **Set up the server (Supabase).** Without it there's no coach dashboard, sync or chat. The steps are in docs/SERVER-SETUP-CHECKLIST.md.
3. **Get Admin access on the paid Apple developer team** from your developer, so builds don't expire every 7 days and the app can go on the App Store.
4. **Privacy policy and terms:** host them on a web address. The page has placeholders ([APP NAME], minimum age). Add a "delete my data" process for coach-linked clients.
5. **Licences:** confirm whether you need DHA approval for health advertising in Dubai, and settle the medical-device route for rehab (UAE and FDA) before calling it medical.
6. **Prices and payments:** subscriptions through the App Store or Stripe.

**Clinicians must sign off**
7. Urgent-help phrases (bilingual), the emergency numbers, supplement doses and limits, the blood rules, the food allergy rules (dietitian), the rehab tests (physio), youth limits.

**Testing still to do**
8. Install today's build on your iPhone and use it for a week. Nothing from today has been tested on a real phone yet.
9. VoiceOver, large text and one-handed use.
10. The camera accuracy study with a Dubai clinic (DISC, Mediclinic Parkview or Emirates SportsMED) before any claim about measurements.

**Code still to do (smaller)**
11. The rest of the review list: hybrid and running set totals, the event taper, habits counting unknown days as missed, the weekly review during a hold, the support-request queue, the wearable device-switch baseline, the weather cache, skin, hair, family history and experiments.
12. Chat crisis replies should follow the person's country; the blood photo reader should ask for the unit.

## My recommendation: launch in three steps

1. **Private beta (next 2–4 weeks).**
   - Who: 10–30 of your own clients, on TestFlight.
   - What's on: training, food, chat with you and Muhammad, cycle tracking (private).
   - What's off: supplement doses, rehab clearance and camera scores shown as results (keep them as "practice" until the clinic study).
   - Needs: server, name, privacy page, paid Apple team.
2. **Clinical round (1–2 months).** Clinician, dietitian, pharmacist and physio sign-off; the clinic accuracy study; fix what the beta finds.
3. **Public launch.** App Store listing, payments, then Android.

## Decisions waiting for you

- The new app name.
- Walking stance: is the 3-point camera margin right? A measurement reviewer can help.
- Performance Lab retakes: should the coach get a manual review button?
- Which features are on for the private beta (my suggestion above).
