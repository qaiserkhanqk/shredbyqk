# Release gates

18 December 2026. A green synthetic run is never clearance for a public launch.

## A. Internal testing (QK's own phone): met

- Unit and browser suites pass on the integration branch, with the exceptions listed in `stage-a-checkpoint.md`.
- Every new feature is behind a default-off switch. The switches are in `docs/launch/flags.md` and the owner preview card.
- The 100,000-person study finished with 0 app exceptions and 0 harness errors.

## B. Before inviting pilot clients

| Gate | Owner | Status |
|---|---|---|
| Server consent migrations applied (`supabase/migrations/20261218_board_consent.sql`, `20261218_usage_lifecycle.sql`) | QK (`npx supabase login`) | Waiting |
| Food-vision server function deployed with a Gemini key; email sender (Resend) set up | QK | Waiting |
| Fresh phone build installed and signed | QK and Claude | After the deploy |
| The 3 escalating third-person phrases in the urgent-note table reviewed | Psychologist | Waiting |
| Helpline numbers checked against official pages | QK or a reviewer | Waiting |
| Pilot consent screen text reviewed for UAE and Pakistan wording | QK | Not written |
| Scoring v2 switched on at a period boundary (optional) | QK decision | Waiting |

## C. Before any public release (launch blockers)

- Any reproducible bypass of an active safety restriction, any cross-account data exposure, any unconsented export, unsafe parsing, unintended billing or messaging, a duplicate prize settlement, or a claim that an unavailable health estimate was measured. **None is known today.** Each would block release if found.
- Clinician sign-off before these switch on:
  - rehab imaging report: already on, with QK's approval;
  - knee drawing: physio;
  - face and scalp layers: dermatologist;
  - gut guide wording: clinician.
- Licence clearance for the Atlas body and the fsaverage brain models.
- Device testing on an iPhone 12 Pro Max and a mid-range Android: frame rate, memory, and repeated opening and closing of 3D views.
- DHA advertising and licence position confirmed (business file, `TO CONFIRM`).
- Pilot results reviewed against the study's assumptions (`pilot-plan.md` §3).
