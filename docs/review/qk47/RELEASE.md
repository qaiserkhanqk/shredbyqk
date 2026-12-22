# Release recommendation (QK 4.7 brief, deliverable 5)

21 December 2026 · branch `claude/studio-47`. Nothing has been deployed or pushed. Each stage below needs QK's own go.

## Internal testing (QK and the team, synthetic or own data): **Yes, after the pre-merge checks below**

- All five Batch 1 defects are fixed with regression tests; the affected unit and browser suites pass (see
  `CHANGELOG.md`). The mood check must still carry the clinical-review notice in internal builds.
- The workout-done decision is made (QK, 22 Dec 2026: Finish tapped, or every planned set logged; otherwise the app
  asks once). Full unit suite after it: 514 of 520 files pass in Asia/Dubai. The six others (photoserver, security,
  voicefood, foodclaude, voicetier, gemini-photo) fail on the old build too, only because `@anthropic-ai/sdk` is not
  installed on this Mac. Asia/Karachi: the same, plus two simulation tests that run in Dubai time only.
- Browser suite on the same build (a6c835ce): 144 of 144 files pass (Asia/Dubai, full sign-up pin). 136 passed in the main
  run; 8 timed out loading the page while the Mac was overloaded by other work and passed when re-run one at a time.
- Re-run before merging (22 Dec 2026, c3c71da3, the base branch had no newer commits so this is the merged build):
  unit 514 of 520 in Asia/Dubai (the same six need `@anthropic-ai/sdk`); browser 144 of 144 in Asia/Dubai. 141 passed in
  the main run while another test run shared the Mac; `train-flow`, `train-personal` and `e2e` passed when re-run alone
  (`e2e` on its second solo run: the first had its browser closed from outside after 286 passing checks, no assertion failed).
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
