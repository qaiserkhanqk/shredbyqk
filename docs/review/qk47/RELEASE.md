# Release recommendation (QK 4.7 brief, deliverable 5)

21 December 2026 · branch `claude/studio-47`. Nothing has been deployed or pushed. Each stage below needs QK's own go.

## Internal testing (QK and the team, synthetic or own data): **Yes, once the workout-done decision is made and the suite is green**

- All five Batch 1 defects are fixed with regression tests; the affected unit and browser suites pass (see
  `CHANGELOG.md`). The mood check must still carry the clinical-review notice in internal builds.
- **Blocker for merging:** 13 older unit checks fail on this branch until QK decides when a workout counts as done
  (`DECISION.md` decision 4, `CHANGELOG.md` B1-3 "Open"). Six more unit files (photoserver, security, voicefood, foodclaude,
  voicetier, gemini-photo) fail on both builds only because `@anthropic-ai/sdk` is not installed on this Mac. Full unit
  suite, Asia/Dubai: 518 files; apart from these ten, all pass (study100k-evaluator and -ledger run in Dubai only).
- Before merging: run `npm run test:unit` and the browser suite once more on the merged branch, and the iPhone device
  checks already listed in `docs/review/prelaunch-2026-12-20/FOUNDER-REPORT.md`.

## Supervised pilot (a small group of real clients with QK watching): **Not yet**

Conditions, all needed first:
1. The mental-health therapist QK has onboarded signs the mood-check review. QK switched mental health on, 22 Dec 2026;
   the form is not signed yet.
2. A physiotherapist signs or rejects the rehab self-clearance protocol (it is on for review only).
3. The two-device privacy protocol (`privacy-two-accounts.md`) is run on real phones with test accounts and passes,
   and the live server schema is checked against the migration files.
4. Written consent and the 20-person protocol approved by QK; the shipped default journey checked on the iPhone.

## Public release: **No**

The brief's promise is every department at 4.7. That needs **25 of 25 confirmed** and no unresolved critical case.
Today it is **0 of 25 confirmed**, the mood-check review unsigned, the first visit far over the proposed
5-second budget, and the specialist validations (motion lab, dietitian, pharmacist, clinicians) not started. No silent
deployment: the branch stays unpushed until QK says so.
