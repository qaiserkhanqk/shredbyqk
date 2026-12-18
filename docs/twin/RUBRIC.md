# Scoring rubric for the twin laboratory work (defined 18 Dec 2026, before any score was given)

QK's brief §28 asks for 10/10 in UX, visual design, anatomy presentation, twin, connected coaching, behaviour,
retention experience, performance and privacy, and at least 9.5/10 in biomechanics, rehab, brain, skin, hair and
nutrition. Those are ambitions. This rubric says how a score is earned, so a score cannot be raised by description.

## How a department is scored (0-10)

Five criteria, 2 points each. A criterion with partial evidence gets 1. No credit for missing evidence.

| # | Criterion | 2 points | 1 point | 0 points |
|---|---|---|---|---|
| A | Working code | The brief's asks for this department are built in the app (behind a switch where new) | Some asks built, others listed as unfinished | Not built |
| B | Automated tests | Tests on synthetic data cover the new behaviour and pass, including the 100,000-client journey invariants that apply | Some tests, or the full journey run not yet done | None |
| C | Visual proof | Screenshots from the working build, inspected on a small and a large screen, issues fixed | Small screen only, or not every surface | None |
| D | Device evidence | Measured on iPhone 12 Pro Max and a mid-range Android (frame rate, memory, interaction time) | One device | None (desktop browser does not count) |
| E | Scientific or clinical review | Method and limits documented in the validation register **and** reviewed by the right professional (physiotherapist, dermatologist, clinician) or backed by a cited validation study for this use | Documented in the register only | Neither |

## Blocking rule

Any critical safety or privacy failure blocks release whatever the score: a cross-account leak, a duplicate health
record, a missed pain or red-flag escalation, a claim to measure or diagnose, an under-18 seeing an adults-only feature,
or an asset used without a verified licence.

## Reading the scores

Without device runs (D) and professional review (E), the most any department can reach is 7/10 (E gives 1 for a
register entry alone). That is by design: the ambitions of 9.5-10 need evidence this session cannot produce.
(Arithmetic of this note corrected 18 Dec 2026 before scoring; the criteria are unchanged.)
