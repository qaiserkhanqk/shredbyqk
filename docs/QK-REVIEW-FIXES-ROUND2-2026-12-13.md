# Rest of the review list: fixed

**For:** QK · **Date:** 13 December 2026 · **Commit:** 27c4398 on `claude/qk-health-update` (not pushed, not on your phone yet)

You said "start fixing the rest of the review list". Everything the review flagged beyond this morning's urgent round is now fixed. Each fix has a test that fails if the fix is taken out. **Tests:** all 356 unit test files and all 64 browser tests pass.

## Training
- **Weights go up only when you finish the session.** Before, one set of three at 12 reps was enough to add weight and say "every set hit 12 clean reps". Now every planned set must be logged and hit the target. Without the camera it never says "clean".
- **Walking:** a week with nothing recorded no longer lowers next week's target. Only real readings can lower it, and only after at least 4 recorded days.
- **Sport seasons:** an event 1–3 weeks away now gets a plan that fits the weeks left, with the taper before the event, not after it.
- **Hybrid:** lighter and taper weeks now really cut the sets on the day you train. The run plan keeps your saved baseline (11.4 km, not 14.4 km).
- **Running:** no opening-week run is longer than the safe limit. The long run is never followed straight away by another run day; this was checked for every start date in the year.
- **A weight you set yourself** is no longer cut to 80% by the "welcome back after time off" lightening. Your number wins. Real safety limits still apply: feeling rough, a sore spot, an urgent blood result.

## Mind and habits
- **Faith content is a choice, not the default.** After breathing, people choose between "Quran recitation and dua" and "Quiet, no recitation". Anyone who asked for no faith content sees none: no verses, no daily name card, no faith reminders.
- **The alertness check** no longer says "you may be short on sleep" or changes training. It needs at least 2 earlier days before it compares.
- **Habits:** a day with no data is "unknown", never "missed". Fixes for time zones and late-night logging.
- **What the app learns about you** fades after 30 days of silence. "Hide" and "Not right" now apply everywhere. Turning check-ins off removes check-in sleep from the model.
- **Experiments** show no result while running, and need enough answered days before giving one.

## Coach dashboard
- **"Ask my coach for support"** now always reaches your queue on its own, even if mood sharing is off. No request is ever cut off the list. The phone says "Sending…" or "Will send when you're online", and only "Sent to your coach" once the server confirms.
- **Muhammad's rewording** never sends a client's own notes, custom tags or sore spots to the AI.
- **Protein and calorie warnings** need at least 3 complete food days, so no more "under target on 1 of 1 day".
- **The weekly review** suggests no session during a safety rest day. It says "not logged" instead of "missed", and warm-up-only days don't count as training.

## Recovery, cycle, skin, hair, family
- **Cramps** no longer make the plan lighter or suggest iron on their own. The person gets an optional card instead.
- **Pregnancy, trying, breastfeeding and recent birth** are kept separate, and the same answer on any screen gives the same limits everywhere, including the supplement guide.
- **A new watch or ring** no longer triggers an illness rest day against the old device's numbers.
- **Weather advice** only uses a forecast for the place you're in. Changing city refreshes it.
- **Skin:** photos are compared only in similar light. The prescription retinoid note says "ask your prescriber", never "stop".
- **Hair:** low food intake needs at least 4 well-logged days.
- **Family history:** after "not now" it doesn't ask again. No family history card for under-18s.
- **DNA:** unusual values are ignored. The vitamin D DNA card no longer tells people to get tested.
- **Fitness age:** "sex unknown" gives no result, like blank.

## Food and chat
- **Weekly check-in:** weigh-ins are read in date order. "Eat less" is only offered when at least 7 of the last 14 days have food logged.
- **Iftar** logged in the afternoon is timed at sunset, not "now".
- **Barcode:** values the label doesn't give show "?" instead of 0.
- **Blood report photos:** a result with no printed unit is not saved. The screen asks the person to add it by hand with the unit.
- **Chat crisis replies** use the person's own country numbers, on the phone and the server. Countries whose numbers aren't checked yet get "call your local emergency number".
- **Food chat:** "I'm allergic to peanuts" replies "Noted, kept out of your plan" instead of "couldn't find that food".

## For you to decide
1. **Running week:** the plan uses a rolling 7-day week from the start date. So with a Wednesday start the long run can land on a Tuesday. Do you want calendar weeks (long run at the weekend) instead?
2. **Thresholds I chose:**
   - 4 recorded days before a walking target can drop
   - 7 of 14 days logged before "eat less"
   - 3 complete days before protein warnings
   - 30 days before a learned link fades
   - a support request stays open for 7 days

   Change any you'd set differently.
3. **Faith content:** it's now an equal choice for new users. Shall I record this as a settled decision?

## Needs a clinician or coach before release
- Crisis wording in UK, US, Roman Urdu, Urdu and Arabic, and the "local emergency number" line.
- Whether a recent birth without breastfeeding should also hold the calorie cut.
- Blocking retinoids during breastfeeding, and the "trying for a baby" note.
- The cramps card wording.
- Swapping a hard run for an easy one when someone's longest recent run is short.
- Shortened seasons that keep only the blocks nearest the event.

## Not done yet (small, needs the server or a later round)
- **The cramps card** shows its options as text. Making "Easier" a real lighter day that can be undone needs one more piece of work.
- **The coach "seen" tick and the client "take back my request" button** need a new server field.
- **The coach's food view:** for it to know when a client ticked "I didn't log everything", the server needs one new column. Until then, very low-calorie days are treated as incomplete.
- **Habit cards** could show "logged on 5 of 7 days" beside the rate.

## Your Mac's disk
The disk filled up during testing.
- **Freed:** I removed my own test copies and logs, and the npm and Python download caches. About 2 GB is free now.
- **Still using the most space, all yours to decide:**
  - Claude app folders: virtual machine files (11 GB) and old scratch workspaces (9 GB)
  - Your video-editor automation folder (14 GB), where a video render was running
  - iPhone support files (5.5 GB), which are needed for installs

  Tell me if you want any of these cleared.
