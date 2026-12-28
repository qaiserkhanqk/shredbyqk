# The one decision: how the twin now sits in the middle

23 December 2026. Covers sections 06 and 07 of the master brief.

## In one paragraph

Before this work, each screen worked out its own answer when it opened. Home, Training, the twin page, the coach copy and Talk to QK each read the same facts and could disagree. Now there is one dated record for today. Every screen reads it. No new engine was added: the parts that already decide (the day brain, the activity gate, the plan-change store) keep their own sums, and one small file joins their answers.

## Before

```
Home card ──────── reads plan + check-in ──→ its own next step
Training ───────── reads plan + time cap ──→ its own session length
"Something changed?" → fixed 30-minute version, own store
Plan change sheet ── own store, own undo
Coach copy ───────── day brain only; never saw a client's shorter day
Twin page ────────── records only; no plan for today
Talk to QK ───────── no answer to "what should I do and why"
Versioned ledger (js/plan-ledger.js) ── written, tested, used by nothing
```

Three different ways to shorten a session existed. None let the client say her own number. None was recorded in the ledger. A hold arriving while a sheet was open was not re-checked at the tap.

## After

```
            facts gathered once (js/app.js decisionFacts)
   plan · gate · day brain · check-in · session · Home's next step
                              │
                     js/decision.js  decide()
                              │
     one record: member, day, id, revision, hash, base plan,
     restrictions, permitted and blocked actions, one next action,
     one alternative, one reason, limits, review time
                              │
   ┌──────────┬───────────┬───────────┬────────────┬──────────┐
 forHome   Training    forTwin     forTalk      forCoach    can()
 one line  same sheet  one dated   three        allowlist   re-check
 + Undo                fact        answers      only        at every tap
```

## The first journey: 45 minutes planned, "I only have 20"

1. She taps "Something changed?" → "Time is short" → "Choose my minutes", or "Other" on Training, or says it in words. English, Roman Urdu and Urdu numbers are read ("sirf 25 minute hain").
2. A preview shows now against 20 minutes, which exercises stay, which are left out, and that it is today only. Nothing has changed yet.
3. Buttons: Use 20 minutes, Keep my plan, Change minutes, Why.
4. Accept writes once. It uses the existing today-only exception, so the real workout, its timer and Home all shorten. The ledger records one entry. A second tap does nothing.
5. Home shows "Today: about 20 min, your choice (planned 45)" with Undo.
6. The coach copy gains one line: shorter session today, the two lengths, chosen by the client. No reason is sent.
7. Undo restores the full session. If sets were logged since, it asks first and keeps the sets.

## What stops a wrong change

| Case | What happens | Where tested |
|---|---|---|
| Hold or safety stop arrives while the preview is open | Accept refuses; sheet closes; nothing shortens or starts | `tests/decision.test.mjs` |
| Two fast taps | One change, one ledger entry | unit and browser |
| Plan edited meanwhile | Offer is out of date; open it again | unit |
| Another account signs in | Offer dropped | unit |
| After midnight or six hours | Offer expired | unit |
| Workout already started | Refused; points to the in-workout control | unit |
| Session already done | Refused; nothing to change | unit |
| Coach locked the session | Refused; ask the coach | unit |
| Under 20 minutes | Says the floor; offers rest or move | unit and browser |
| Already fits | Says so; no change | unit and browser |
| Restart, offline | State is on the phone; survives | browser |
| Undo while restricted | Undo never lifts a restriction | unit |

The 20-minute floor is a judgement [J], the same number the app already used. It is not from a study.

## Rules for conflicts (section 06, step 4)

Order of authority, highest first. A lower line never overrides a higher one.

1. Who the person is and what they agreed to.
2. Urgent safety stops and exercise restrictions (the activity gate). These bind every action, including a resumed workout, a direct link and a voice command.
3. Clinician limits and coach locks.
4. The client's goal, today's symptoms, recovery and stated preference.
5. Tips.

Streaks, predicted results and anything commercial have no vote. A poor morning check-in produces an offer, never a silent change (QK's standing decision).

## Input and output matrix (section 07)

"Wins a conflict" refers to the order above. "Test" names the file that checks it today; "none yet" is stated plainly.

| Signal | Who may use it | May change | Must never change | Stays relevant | Wins a conflict | Who can override | Test |
|---|---|---|---|---|---|---|---|
| Safety stop, declared condition, doctor hold | Every department | Blocks all exercise actions; offers care and logging | History; the weekly plan | Until cleared by the proper route | Yes, always | Clinician route only; never Undo | `activity-gate`, `decision`, `master12-b-restricted` |
| Pain report | Training, Rehab | Swaps, lighter day, Rehab route | Never adds load; never a diagnosis | Until the client updates it | Over goals and time | Client can update; physio rules in reviewed tier | `master12-e-movement` |
| Morning check-in | Day brain | An offer of an easier session | Calories; silent plan edits | That day | Below safety, above tips | Client declines freely | `daybrain` |
| Time available today | Decision service | Today's session length only | Programme, other days, logged sets | That day; six hours as an open offer | Below safety and coach lock | Client (Undo) | `decision`, `decision-time` |
| Coach lock | Training | Fixes today's session | Safety rules | Until the coach lifts it | Over client time and preference | Coach | `decision` |
| Completed sets, effort | Training, Recovery | Next loads, weekly Recovery (full check-ins only) | Food targets from one missed session | Rolling weeks | No | n/a | `master12-e-movement` |
| Sport, role, season | Performance Lab | Session content, test plan | Daily Gym identity; rehab clearance | Season | No | Client, coach | partial; batter and fast bowler only |
| Phone movement video | Biomechanics | Rep count and cues when quality is good; otherwise retake or manual | Diagnosis, force numbers, return-to-play | That capture | Safety cue beats praise | Client can log by hand | `master12-e-movement` |
| Food diary | Nutrition | Meal suggestions, targets against the right baseline once | No calorie cut from a partial diary or one weigh-in | Rolling | No | Client; clinician limits | `master12-f-food` |
| Halal default, Ramadan, fasting | Nutrition, reminders | Meal timing and choices | Never a faith judgement | While set | Preference level | Client | `halal` |
| Supplements and medicines | Supplements | Food-first tips; doses only with no declared condition or medicine | Any dose where a condition is declared | While declared | Condition withholds doses | Clinician reviewed tier | `nutrition-conditions` |
| Sleep report, device sleep | Recovery | An easier session offer; one use only (not counted twice) | Invented stages or markers | Recent nights | No | Client corrects a night | `daybrain` |
| Period diary, symptoms | Cycle care | Optional symptom-led adjustments; ovulation window line as an estimate | Fixed phase training or diet; contraception advice | Per cycle | No | Client; withdrawal stops the use | `master12-c-cycle` |
| Blood report | Longevity | Flags with source, units, date, reviewer status | Treatment; organ or age scores without all inputs | Until a newer report | Holds stay consistent downstream | Clinician | `master12-a-labs` |
| Genes note | Longevity | A private note only | Any score or advice | Until deleted | No | Client | none yet |
| Skin and hair photos and notes | Skin and hair | Private diary, same-view comparison, visit summary | Findings the phone cannot support; coach feed | Until deleted | No | Client deletes any or all | `skin-entry`, `skin-compare` |
| Distress words | Mind, Help | Opens help; quiets ordinary tips | Rankings, coach feed, analytics | That moment | Safety level | n/a | `master12-d-distress` |
| Coach instruction | Coach desk | Locks, messages, approved summaries | Private areas the client did not share | Until changed | Below safety | Client can leave the coach | partial |
| Preferences (time, language, tone, swaps) | All | How things are offered | What is safe | Until edited or reset | Tips level | Client: edit, reset, forget, pause | partial |

Helplines: the structure exists; UAE and Pakistan numbers are left blank for QK, as he decided.

## What is not done

- Voice: the spoken sentence is parsed, but no microphone button opens this sheet yet.
- The twin page shows the dated line through `forTwin`; a browser check of that page is still to run.
- "Did that help?" after a shorter day (step 8) is not built.
- Reminders are not yet re-timed when a day is shortened.
- Move-today and rest-today still use their older sheets; only the time journey runs through the new record end to end.
