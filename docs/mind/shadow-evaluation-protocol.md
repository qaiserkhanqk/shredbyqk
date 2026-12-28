# Mental Health prompts: shadow evaluation protocol and privacy trace

Version 1.0, 15 Dec 2026 (launch brief §07). Status: **tooling built; no real evaluation run; thresholds not set.**

## What the app does today (unchanged by this work)

- **Check-in:** "How are you feeling?". It is optional, with Skip and "I need support" from day one.
  - A skip records nothing. That day stays unknown, and Home does not ask again that evening.
- **"I need support" / Help now:** opens straight away with no questions first.
  - It works offline, and its numbers come from `js/safety.js`.
  - It is independent of every prompt limit.
- **Notes:** a mood note or journal entry that sounds unsafe brings up help on the spot.
  - It uses the same rules as Muhammad's chat (`js/muhammad-safety.js`), covering English, Roman Urdu and Urdu.
  - A denial never switches the help off.
  - Nothing is sent and nobody is told.
- **Existing rules kept:**
  - the care card after 3 lowest days (`js/mood.js`);
  - `js/mind-adapt.js` offers, with `ADAPT_FLAGS.useOutcomes = false` and `coachCopy() → null`.

## Privacy trace: what can leave the phone

| Data | Stays on phone | Can reach the coach |
|---|---|---|
| Mood faces, energy, notes, skips | yes | never |
| Journal, gratitude, worry time, imagery (`S.reflect`) | yes | never |
| `S.mindAdapt` (what helped) | yes | never (`coachCopy` returns null) |
| Inferred states (low vs own normal, low run, body stress) | yes | never |
| Low-mood streak count (`care.moodLow`) | — | only if the person ticks "Share a low-mood streak with my coach" (`profile.shareMoodLow`) |
| "Asked for support" | — | only when the person explicitly sends it (`S.mindShare`), per coach.md C1; withdrawn requests are not shown |

**Fixed in this pass:** Muhammad's care card said "QK can see that your mood has been low" whenever a coach was linked. It now says so only when the person has also opted in.

**Not checked here:** lock-screen notification text, and whether any family or shared surface exists. Both need a review on a real device.

## Shadow evaluation (offline only)

Run it with:

`node tools/mind-shadow-eval.mjs <data.json> <outDir>`

- Logic: `tools/lib/mind-shadow.js`.
- Tests: `tests/mind-shadow.test.mjs`.

**Rules compared, at the same prompt budget per person-week:**
- `baseline`: today's care-card rule.
- `selfReport`: one of the two lowest faces today.
- `proposed`: lower than the person's own normal, or low on 3 of the last 5 logged days. It is off in the app (`PROPOSED_RULE_ENABLED = false`).

**How the evaluation is set up:**
- **Split by person:** every person is in exactly one of train (60%), tune (20%) or held-out (20%). Only held-out people are scored.
- **Chronological:** a decision for a day sees only check-ins up to that day. A test proves that later days don't change earlier decisions.
- **Labels:** opt-in self-report, or a qualified independent assessment. A missing answer is unknown and excluded, never counted as negative.

**What the report gives for each rule:**
- coverage and abstentions;
- precision and recall, with Wilson 95% intervals;
- prompts and false prompts per person-week;
- dismissed prompts;
- "did it help";
- time to requested support;
- the same figures per subgroup (language, device or none, minors, shift work, sparse history), each with its own n.

**Data the input must include before a real run:** English, Urdu and Roman Urdu speakers; negation and ambiguous language; sparse histories; people with no device; people who opted out of sharing; minors (with guardian consent); shift workers; and direct help requests.

## Before any real evaluation (owner and reviewer)

1. A qualified mental-health reviewer sets `THRESHOLDS` and the acceptable harms in writing, **before** the run:
   - minimum precision;
   - minimum recall;
   - maximum false prompts per person-week;
   - maximum subgroup drop.
2. Ethics and consent for collecting opt-in labels, with a privacy review of the data file. It must be pseudonymous and kept on a local drive only.
3. Check the local support routes and numbers against current resources in the UAE and Pakistan. The numbers were last checked on 2026-12-06 (`js/helpnow.js CHECKED`).
4. A routed prompt is not proof that a person was reached. Report it as "shown", never as "helped" or "contacted".

**Until 1–4 are done, the proposed rule stays off.** The synthetic numbers printed by `--synthetic` test the code only.
