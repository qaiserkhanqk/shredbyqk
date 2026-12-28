# Supplements: one shared dose-eligibility gate (pre-launch brief §4)

20 Dec 2026 · branch `claude/pl-supps` · QK's final decision for this cycle: **no personalised supplement dose until every eligibility answer is known.**

## What was found

- A gate already existed, but it covered only part of the problem. `doseGate()` in `js/supplements.js` (added 19 Dec)
  checked under-18s and life stage. Every other rule was written again in each place that needed it:
  - the guide handled "no age", "not confirmed" and "medicine" item by item;
  - `suppcheck.js` had its own "no age" check;
  - `fromBloods` had its own no-age, confirmation and stale checks.
- Because of that, an unanswered health question or an unknown age still showed doses:
  - **Guide:** a dose appeared next to an "ask first" caution.
  - **Supplement checker:** returned "On your guide… the usual dose is…".
  - **Label checker:** gave "fits" verdicts, including the caffeine study dose per kg of body weight.
- The 100k journey study found this in 797 scenarios: `supp.unconfirmed.noDose` 452 and `supp.noAge.noDose` 345.
- A declared condition (kidney, liver, thyroid, heart, PMOS) did not block doses. For example, PMOS showed inositol at
  "2 g twice a day", and vitamin D was judged "a usual dose" even with kidney disease.
- No check looked at lab results that conflict (two results on the same day that disagree).
- The chat had no guard at all:
  - stored knowledge answers and the FAQ (creatine 3–5 g, vitamin D 1,000–2,000 IU, omega-3 250–500 mg) showed to everyone;
  - the server's model replies were posted as written.
- Coach messages, the monthly report and the weekly report contain no dose figures of their own. Coach messages pass
  through the same chat-screen guard. No dose figures were found in Longevity, the cycle screens or Recovery screens;
  they read the guide or the bloods cards, which are both gated now.

## What was fixed (one engine, no second one)

### The gate

`js/supplements.js` `doseGate(c, { lab })` is the single rule. It checks these reasons in order:

1. **Under 18** (an exact age, or the under-18 age band). This blocks the guide entirely.
2. **Pregnant, breastfeeding, trying to conceive, or after birth**, from any screen that asked. This also blocks the
   guide entirely.
3. **Age unknown or unusable** (0, over 120, or text). An "18+" band counts as a known adult.
4. **A regular medicine.**
5. **A declared condition:** kidney, liver, thyroid, heart, or PMOS.
6. **The health question unanswered.**
7. **For blood results only:** a stale result, no usable lab range, or two results from the same day that conflict.

Unknown never opens the gate. Each reason gives one plain sentence. Reasons that the person can fix in the app also
give one action: "Add your age" (opens the Me profile card) or "Answer the health question".

### Every surface now reads that gate

| Surface | What changed |
|---|---|
| Food: Your supplement guide | The items stay, with their reasons and cautions. Each dose line reads "No dose shown yet." (for a medicine or condition: "…your pharmacist or doctor sets it"). The one sentence and one button sit above the list. No Take button can copy a dose. |
| Food: My supplements (the checker) | What they already take is saved and listed as a record. The app gives no verdict and no figure of its own. These still show: "over the upper limit", the iron and berberine doctor warnings, and the request to re-type an amount the app can't read. |
| Supplement-label checker (`suppcheck.js`) | "Fits" becomes "Saved: waiting for your health answer" (if the question is unanswered) or "doctor" (if a medicine or condition is declared). There is no figure per kg of body weight. One gate line appears. |
| Bloods and Longevity "Food and supplements from your results" (`fromBloods`) | No dose under any gate reason. Food advice stays. Conflicting results get one retest card. `getBloodsSignals` now marks `conflict`. If the age is missing, the card has an "Add your age" button. |
| Muhammad's own supplements answer (`assist.js`) | Names only, plus the one sentence and the action. Their own list stays. |
| The chat screen (`chatui.js`) | Every reply from Muhammad or a coach (stored answers, FAQ, server, coach) passes `chatGuard` before it is shown, read aloud by either voice, or used in the "replied" toast. A sentence giving a dose is removed and the gate sentence is said once. Upper limits and food amounts stay. |
| Server (`tools/chat-assistant.mjs`, `chatbot.buildPrompt`) | The prompt tells the model not to give an amount. The reply is guarded again before it is posted. The server rarely has the phone's answer to the health question, so for most people it stays closed. |
| Knowledge base (`knowledge.js`) | Built from a reference adult who confirmed no conditions and no medicines, so general research doses stay in the base. With PMOS, inositol and berberine now say the pharmacist or doctor sets the dose. |

## Tests (real counts)

**New tests**

- `tests/supp-eligibility.test.mjs`: **135 pass** in Asia/Dubai and Asia/Karachi. It covers every gate reason and
  every entry point above, including the server's posted reply and the chat wiring.
- The same file runs a sweep: **1,142 journey100k `supp.elig` scenarios plus 3,240 grid profiles**.
  - 3,892 profiles have the gate closed (by reason: age 1,786, life stage 944, no age 460, condition 324, medicine 191,
    unanswered 187). **All 3,892 show zero dose disclosures.**
  - All 490 profiles with the gate open still get doses.
  - On the grid, the gate opens exactly when age, the health answer and the declarations are all known and clear.
  - Without the fix to the sentence-level guard, this test failed 7 times, so it catches real leaks.
- `tests/supp-gate-ui.cjs` (browser, run through the lock): **15 pass**. It checks three states:
  - unanswered: no number, one sentence, one button, and their own creatine still listed;
  - answered: the doses appear;
  - no age: "Add your age" opens the Me profile card with the age field.
  - Screenshots are in `/private/tmp/claude-501/s/487708574527/scratchpad/supp-shots/`.

**100k journey study** (same seed 20261219, base 18426465 vs this branch)

- `supp.unconfirmed.noDose` went from 452 to **0**, and `supp.noAge.noDose` from 345 to **0**.
- Every other rule is unchanged.
- Failing scenarios overall: 2,883 → 2,086 (−797, all of them supplement scenarios).
- The counterexample `supp.adult.dose` passes in 1,424 of 1,424 scenarios.

**Existing tests changed** (each change is dated 20 Dec 2026 and makes the test stricter, not looser)

- `supplements.test.mjs`: dose tests now use a confirmed adult. PMOS and kidney-plus-vitamin-D now expect no number.
- `supp-quantities.test.mjs`: one reading test now uses a confirmed adult.
- `suppcheck.test.mjs:146`: "unconfirmed → fits" becomes "pending, and no number".

**Full unit suite (`npm run test:unit`)** in both time zones: see the handback report for the final result.

## What needs QK, a clinician or a device

- **Clinician review**, using the list in `CONDITION_FLAGS`. Two changes are clinical choices: treating PMOS as a
  condition that withholds doses (inositol no longer shows "2 g twice a day"), and withholding vitamin D with kidney
  disease.
- **QK: coach messages.** Coach messages are guarded too. If QK writes a dose to a client whose answers are
  incomplete, the client sees the gate sentence instead. This is deliberate (no dose until eligibility is known), but
  the coach dashboard does not yet show QK that the client's gate is closed.
- **QK: the server copy of the health answer.** The server profile has no column for the health answer
  (`health_confirmed_none` is read if it exists). Until that answer syncs, the server never gives a dose to anyone,
  which is the safe direction. Adding the column is a database change for QK.
- **Device:** test the Food screen and "Add your age" on an iPhone. Only the desktop browser at 390×844 was checked.
- **Not done:** the Urdu wording of the new sentences. They are English like the rest of the supplement guide. The
  chat guard does work on Roman-Urdu FAQ answers.
