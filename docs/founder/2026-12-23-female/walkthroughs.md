# Two client walkthroughs

Made by `tools/female-walkthroughs.mjs` from the same rule code the app runs. The people are invented. The "live" parts are what the app does today. The weeks are **previews for the clinician**: unsigned, and not shown in the app. Nothing here is clinical validation.

## 1. Karachi: fat-loss goal, an old interval workout, pregnant, nausea, takeaway lunch only

**Before she answers** (live)

- Calorie cut: allowed, as her fat-loss goal asks
- Left out of the workout builder: nothing (sprint intervals and box jumps are in)
- All-out tests: allowed after one general question ("is there any reason to hold back today?")

She ticks "I'm pregnant", taps "Use for my plan", says her doctor has set no activity limit and that her doctor told her she is 14 to 27 weeks.

**Day one after her answer** (live, cautious rules only)

- One action: Your session today, with the swaps already made.
- Easier option: Or an easy walk at a pace where you can talk. Rest counts too.
- Reason shown to her: While you are pregnant, your plan leaves out all-out efforts, jumping and moves lying on your back, and sets no calorie cut.
- Paused, as listed on her card: Your calorie cut and weight-loss target; Jumping and all-out intervals; All-out tests; The app's fasting plan; Supplement doses; Period and ovulation estimates; Cycle-timed blood test reminders
- Calorie cut: held (pregnant)
- Left out of the workout builder (sample library): bench, jump, sprint
- All-out tests: off; smallest set: 8 reps; sets added by the app: none
- Rules behind it: LS-URG-1@1, LS-PREG-1@1, LS-CUT-1@1, LS-CUT-3@1, LS-FAST-1@1, LS-SUPP-1@1, LS-PROD-1@1, LS-TEST-1@1, LS-CYC-1@1

**Decision record kept on her phone**

```json
{
 "at": "(time of the change)",
 "v": "stage-resolver-1.0.0",
 "hash": "1w622dc",
 "inputs": [
  {
   "key": "pregnant",
   "sources": [
    "health"
   ],
   "permission": "plan",
   "reliability": "self-reported"
  }
 ],
 "rules": [
  "LS-URG-1@1",
  "LS-PREG-1@1",
  "LS-CUT-1@1",
  "LS-CUT-3@1",
  "LS-FAST-1@1",
  "LS-SUPP-1@1",
  "LS-PROD-1@1",
  "LS-TEST-1@1",
  "LS-CYC-1@1"
 ],
 "blocked": [
  "urgentFirst",
  "noCalorieCut",
  "noWeightCountdown",
  "noFastingPrompt",
  "noMaxTest",
  "moderateLoad",
  "noSupine",
  "noImpact",
  "noAddedSets",
  "supplementsFoodOnly",
  "avoidProducts",
  "noCycleTimedTest",
  "pauseCycleForecast"
 ],
 "added": [
  "urgentFirst",
  "noCalorieCut",
  "noWeightCountdown",
  "noFastingPrompt",
  "noMaxTest",
  "moderateLoad",
  "noSupine",
  "noImpact",
  "noAddedSets",
  "supplementsFoodOnly",
  "avoidProducts",
  "noCycleTimedTest",
  "pauseCycleForecast"
 ],
 "lifted": [],
 "reason": "While you are pregnant, your plan leaves out all-out efforts, jumping and moves lying on your back, and sets no calorie cut.",
 "next": "when you tell the app your pregnancy has ended or your care team changes their advice"
}
```

**Trace: what changed in each department, and why**

| Department | Changed? | Now | Why |
|---|---|---|---|
| Nutrition | yes | no calorie cut; maintenance targets | While you are pregnant, your plan leaves out all-out efforts, jumping and moves lying on your back, and sets no calorie cut. |
| Fasting and Ramadan | yes | no fasting challenge or prompt started by the app | While you are pregnant, your plan leaves out all-out efforts, jumping and moves lying on your back, and sets no calorie cut. |
| Training | yes | lying-flat, jumping and fall-risk moves swapped; 8 reps or more; no added sets | While you are pregnant, your plan leaves out all-out efforts, jumping and moves lying on your back, and sets no calorie cut. |
| Performance Lab | yes | all-out tests off | While you are pregnant, your plan leaves out all-out efforts, jumping and moves lying on your back, and sets no calorie cut. |
| Rehab | yes | running and impact steps wait | While you are pregnant, your plan leaves out all-out efforts, jumping and moves lying on your back, and sets no calorie cut. |
| Cycle | yes | forecasts, ovulation estimates and cycle-day prompts paused | While you are pregnant, your plan leaves out all-out efforts, jumping and moves lying on your back, and sets no calorie cut. |
| Bloods | yes | no progesterone or cycle-timed test suggested | While you are pregnant, your plan leaves out all-out efforts, jumping and moves lying on your back, and sets no calorie cut. |
| Supplements | yes | food first; no supplement dose | While you are pregnant, your plan leaves out all-out efforts, jumping and moves lying on your back, and sets no calorie cut. |
| Skin and Hair | yes | retinoids and pregnancy product conflicts left out | While you are pregnant, your plan leaves out all-out efforts, jumping and moves lying on your back, and sets no calorie cut. |
| Home | yes | urgent warning signs one tap away; one action and one easier option | While you are pregnant, your plan leaves out all-out efforts, jumping and moves lying on your back, and sets no calorie cut. |
| Sleep | no | no change: your usual plan | nothing in your answers affects this |
| Mental health | no | no change: your usual plan | nothing in your answers affects this |
| Coach chat | yes | answers from the same restrictions; never a diagnosis | While you are pregnant, your plan leaves out all-out efforts, jumping and moves lying on your back, and sets no calorie cut. |

**The prenatal week (PREVIEW, rule LS-PRE-WEEK, not signed)**

Status: **not-reviewed (preview only)**. Rule: `LS-PRE-WEEK@1`. Template used: `t2`.

| Day | Main option | Easier option | Busy-day minimum |
|---|---|---|---|
| Monday | Strength, upright and side-lying positions only, moderate effort | An easy walk | 10 minutes of walking |
| Tuesday | Easy walk or swim | Rest | A short walk |
| Wednesday | Rest, or gentle mobility | Rest | Rest |
| Thursday | Strength, upright and side-lying positions only | An easy walk | 10 minutes of walking |
| Friday | Easy walk, in the cooler part of the day | Rest | A short walk indoors |
| Saturday | Gentle mobility and breathing | Rest | Rest |
| Sunday | Rest | Rest | Rest |

Notes for the week:
- On a bad nausea day the alternative is the plan.

Food:
- Small, plain meals more often; keep a dry snack by the bed. Something she can keep down beats the plan.
- Takeaway lunch that works: grilled chicken or daal with rice or roti and cooked vegetables, freshly cooked and hot. Skip salads that have sat out.

Who it is for: Adult, says she is pregnant, no activity limit from her care team, no warning sign today.

Who it is not for: Any care-team limit; any warning sign; status unclear; under 18.

Stop and get help: Bleeding, fluid loss, chest pain, breathlessness before effort, dizziness, calf pain or swelling, painful contractions, or baby moving less: stop and get medical help.

Looked at again: Each trimester, at any new symptom, and whenever her care team changes their advice.

What each input changed:

| Input | Effect |
|---|---|
| trimester: t2 | the t2 week is used |
| nausea | smaller, plainer meals; the easier option becomes the day's plan on bad days |
| takeaway lunch only | one practical lunch option; no new cooking asked for |
| goal: fat loss | calorie cut and weight-loss target paused (LS-CUT-1, live); maintenance targets |
| old interval workout | intervals and jumping swapped out (LS-PREG-1, live) |

**The week after, when she asked for an easier day twice (PREVIEW)**

| Day | Main option |
|---|---|
| Monday | Strength, upright and side-lying positions only, moderate effort |
| Tuesday | Easy walk or swim |
| Wednesday | Rest, or gentle mobility |
| Thursday | An easy walk (Made easier after her feedback; she can undo it) |
| Friday | Easy walk, in the cooler part of the day |
| Saturday | Gentle mobility and breathing |
| Sunday | Rest |

Last trace line: asked for an easier day 2 times → one strength day becomes its easier option; she can undo it; asked next week whether it helped

## 2. Dubai: recovering after a caesarean, sleeping in fragments, pumping, wants to run

She ticks "I'm recovering after birth" and "I'm breastfeeding or pumping", taps "Use for my plan", says 6 to 12 weeks and pumping. Her profile already holds a general "a doctor has cleared me to exercise".

**Day one** (live, cautious rules only)

- One action: Your session today, without running, jumping or heavy sets.
- Easier option: Or a gentle walk. Rest counts too.
- Reason shown to her: While you recover after a birth, your plan leaves out running, jumping and heavy sets, and sets no calorie cut.
- Paused, as listed on her card: Your calorie cut and weight-loss target; Running, jumping and interval sessions; All-out tests; The app's fasting plan; Supplement doses; Cycle-timed blood test reminders
- Calorie cut: held (pregnant)
- Left out of the workout builder (sample library): jump, sprint, run
- All-out tests: off; smallest set: 8 reps; sets added by the app: none
- Rules behind it: LS-URG-1@1, LS-PP-1@2, LS-PP-2@1, LS-CUT-1@1, LS-CUT-2@1, LS-CUT-3@1, LS-FAST-1@1, LS-SUPP-1@1, LS-PROD-1@1, LS-TEST-1@1

**She tries to get running back** (live)

| Step | Running and jumping | Why (code) | All-out tests |
|---|---|---|---|
| General exercise clearance already on file | gated | no-approval | off |
| She says her physio approved running for this recovery | gated | no-readiness | off |
| Readiness check: she ticks "leaking" | gated | symptoms | off |
| Readiness check repeated: nothing ticked | open | approved-and-ready | off |
| Next day: "Something feels wrong" | gated | stopped | off |

**Decision record kept on her phone**

```json
{
 "at": "(time of the change)",
 "v": "stage-resolver-1.0.0",
 "hash": "5s02p7",
 "inputs": [
  {
   "key": "breastfeeding",
   "sources": [
    "health"
   ],
   "permission": "plan",
   "reliability": "self-reported"
  },
  {
   "key": "postpartum",
   "sources": [
    "health"
   ],
   "permission": "plan",
   "reliability": "self-reported"
  }
 ],
 "rules": [
  "LS-URG-1@1",
  "LS-PP-1@2",
  "LS-PP-2@1",
  "LS-CUT-1@1",
  "LS-CUT-2@1",
  "LS-CUT-3@1",
  "LS-FAST-1@1",
  "LS-SUPP-1@1",
  "LS-PROD-1@1",
  "LS-TEST-1@1"
 ],
 "blocked": [
  "urgentFirst",
  "noCalorieCut",
  "noWeightCountdown",
  "noFastingPrompt",
  "noMaxTest",
  "moderateLoad",
  "noImpact",
  "noRun",
  "noAddedSets",
  "supplementsFoodOnly",
  "avoidProducts",
  "noCycleTimedTest"
 ],
 "added": [
  "urgentFirst",
  "noCalorieCut",
  "noWeightCountdown",
  "noFastingPrompt",
  "noMaxTest",
  "moderateLoad",
  "noImpact",
  "noRun",
  "noAddedSets",
  "supplementsFoodOnly",
  "avoidProducts",
  "noCycleTimedTest"
 ],
 "lifted": [],
 "reason": "While you recover after a birth, your plan leaves out running, jumping and heavy sets, and sets no calorie cut.",
 "next": "when your care team approves running or impact and you pass the readiness check"
}
```

**Trace**

| Department | Changed? | Now | Why |
|---|---|---|---|
| Nutrition | yes | no calorie cut; maintenance targets | While you recover after a birth, your plan leaves out running, jumping and heavy sets, and sets no calorie cut. |
| Fasting and Ramadan | yes | no fasting challenge or prompt started by the app | While you recover after a birth, your plan leaves out running, jumping and heavy sets, and sets no calorie cut. |
| Training | yes | jumping, running and heavy sets left out; no added sets | While you recover after a birth, your plan leaves out running, jumping and heavy sets, and sets no calorie cut. |
| Performance Lab | yes | all-out tests off | While you recover after a birth, your plan leaves out running, jumping and heavy sets, and sets no calorie cut. |
| Rehab | yes | running and impact steps wait | While you recover after a birth, your plan leaves out running, jumping and heavy sets, and sets no calorie cut. |
| Cycle | no | no change: your usual plan | nothing in your answers affects this |
| Bloods | yes | no progesterone or cycle-timed test suggested | While you recover after a birth, your plan leaves out running, jumping and heavy sets, and sets no calorie cut. |
| Supplements | yes | food first; no supplement dose | While you recover after a birth, your plan leaves out running, jumping and heavy sets, and sets no calorie cut. |
| Skin and Hair | yes | retinoids and pregnancy product conflicts left out | While you recover after a birth, your plan leaves out running, jumping and heavy sets, and sets no calorie cut. |
| Home | yes | urgent warning signs one tap away; one action and one easier option | While you recover after a birth, your plan leaves out running, jumping and heavy sets, and sets no calorie cut. |
| Sleep | no | no change: your usual plan | nothing in your answers affects this |
| Mental health | no | no change: your usual plan | nothing in your answers affects this |
| Coach chat | yes | answers from the same restrictions; never a diagnosis | While you recover after a birth, your plan leaves out running, jumping and heavy sets, and sets no calorie cut. |

**The postnatal week, pumping (PREVIEW, rules LS-POST-GRADE and LS-LACT-1, not signed)**

Status: **not-reviewed (preview only)**. Rule: `LS-POST-GRADE@1`. Template used: `strength`.

| Day | Main option | Easier option | Busy-day minimum |
|---|---|---|---|
| Monday | Bodyweight strength: sit-to-stand, supported split squat, side-lying hip work | A walk | 5 minutes of sit-to-stands and a short walk |
| Tuesday | Walk, building time slowly | Rest | A short walk |
| Wednesday | Rest | Rest | Rest |
| Thursday | Bodyweight strength, as the first day | A walk | 5 minutes of sit-to-stands |
| Friday | Walk | Rest | A short walk |
| Saturday | Gentle mobility | Rest | Rest |
| Sunday | Rest | Rest | Rest |

Notes for the week:
- After a caesarean: nothing that pulls on the wound; her surgeon or midwife decides when load comes back.
- Broken sleep: the easier option is the plan on any day she chooses it. No catching up.

Food:
- Pumping: a meal or snack that needs one hand, and a drink where she sits to pump. No calorie cut.

Who it is for: Adult, says she is recovering after a birth, no activity limit from her care team.

Who it is not for: Any care-team limit; any warning sign; wound concern not yet seen by a clinician.

Stop and get help: Heavier or returning bleeding, leaking, heaviness or dragging, wound pain, or pain that lasts into the next day: go back one step and tell her care team.

Looked at again: After each step up, at her postnatal check, and at any new symptom. Never by the calendar alone.

What each input changed:

| Input | Effect |
|---|---|
| wants to run | running stays gated: it needs her care team's approval for this recovery and a clear readiness check (LS-PP-2, live) |
| caesarean birth | wound-protecting note; no abdominal loading suggested |
| sleep in fragments | easier option offered every day; no make-up sessions |
| pumping | meal convenience and a drink within reach (LS-LACT-1, preview); no cut (LS-CUT-1, live) |

**The same client with no lactation (PREVIEW)**: the days are the same and running stays gated; only the feeding support differs.

- Food lines with pumping: 1. Without: 0.
- Days identical: yes. Template in both: `strength` (she asked for the impact step; it was held).

**The week after she reports new pain (PREVIEW)**

| Day | Main option |
|---|---|
| Monday | Bodyweight strength: sit-to-stand, supported split squat, side-lying hip work |
| Tuesday | Walk, building time slowly |
| Wednesday | Rest |
| Thursday | Bodyweight strength, as the first day |
| Friday | Walk |
| Saturday | Gentle mobility |
| Sunday | Rest |

Last trace line: new pain reported → stepped back; running and impact stopped until readiness is clear again; told to see her care team

