# Phase 6 — Acquisition and onboarding accuracy (19 Dec 2026)

Branch `claude/fu-acq`, from `claude/followup-1219` at 74e95c67 (sw.js CACHE v306, not bumped here).
Files read: js/entry-ui.js, js/entry-links.js, js/acquisition.js, js/firstaction.js, js/usage.js (lifecycle), the
sign-up handlers in js/app.js.

## Findings

| Finding | Reproduced? | Before | Fix | After | Test |
|---|---|---|---|---|---|
| Guest opens `?go=plan`, taps Continue: two plan routes | Yes | 1 exposure, 1 landing, `route|plan|video` 1 **and** `route|plan|-` 1 (2 routes). Meal link: 1 route | Root cause: `route('plan')` in entry-ui.js did `$('#obMake').click()`; that button's first-screen listener recorded the route again. The link now calls `ctx.beginSignUp()` (the same function the button runs, factored out in app.js) — no synthetic click on a recorded control | 1 exposure, 1 landing, 1 route | tests/acq-decisions.cjs §1 |
| Repeated "Build my plan" (Back, then again) / "Try something now" and the meal shortcut tapped again | Yes | each tap one more route (2, 3 …) | Every route event now goes through a decision id (`ACQ.decide` + `startDecision`: route, day, salted hash of the account or "guest") | one per person, route and day | §1, §11, §12 |
| Continue tapped several times / safety answer double-tapped | Not a defect (the per-card `landed` flag already held) | 1 | kept, now also deduped by decision id | 1 | §3, §4 |
| Returning referral (same link opened again, followed through) | Yes | landing 2, route 2, plus a `consent|no` that **wiped the earlier consent "yes"** (unticked box on the second card) | Landing, route and consent once per link decision (`linkDecision`: salted code hash + destination, the same hash the exposure repeat check uses). On a repeat an unticked box never forgets an earlier yes; a ticked one can still turn remembering on | each once; source kept | §8 |
| Development preview `#link-preview` was not read-only once a button was tapped | Yes (the earlier fix only covered opening the card) | plan: `route|plan` recorded, sign-up started, draft saved; meal: guest let in (`profile.signedUp`), `quick_start` recorded | On a preview card every button just closes it, with "Preview only: nothing was started or recorded." | nothing in `S.acq`, `S.measure`, profile, programme or sign-up draft, for plan, meal, strength, calm, try | §7 |
| Reload | Already fine for links (address bar cleaned on arrival); start taps after a reload are the same decision | — | — | no new events | §1 |
| Cancelled preview ("Not now") | Already fine | exposure only | — | exposure only, no sign-up/start | §6 |
| Declined attribution | Already fine (salted hash, no raw code) | — | decision ids also carry no code | no source, no raw code anywhere in localStorage | §9 |
| Offline completion, then online | Already fine; acquisition is local only | — | — | counts unchanged after `online`; no acquisition request leaves the phone | §10 |
| Account switching | Partly: two accounts on one phone were counted, but so was the same account twice | — | start decisions are per (hashed) account | A twice → 1; B → its own 1; no account ID in ids or counts | §11 |
| Signed-in/existing client | Already fine (plan untouched, no safety re-ask) | — | — | 1 landing, 1 route | §5 |

Event separation (checked in §1, §2, unit test): a route decision records only `route` (plus landing/consent for a
link). Sign-up started stays the lifecycle `signup` milestone (first wins); plan preview (`preview_shown`), plan
accepted (`plan_accepted`/`onboarding_done`), first meaningful action (`success`, from js/firstaction.js), verified
payment (`payment`, `unknown` without a billing record) and later return (`second_opportunity`) are separate and are
not written by choosing a route. Public invitations stay off: `ENTRY.publicBase` is still empty (tests/entry-links.cjs
§5 still passes).

## Files changed
- js/acquisition.js — `linkDecision`, `startDecision`, `decide` (decision ids kept as long as the counts, 90 days
  [J]); `withdraw` also forgets them.
- js/entry-ui.js — starts and the link card record through decisions; preview buttons close only; plan link calls
  `ctx.beginSignUp`.
- js/app.js — `beginSignUp` factored out of the `#obMake` handler and passed to `ENTRY.init`.
- tests/acq-decisions.cjs (new, browser, 30 checks), tests/acq-decisions.test.mjs (new, unit, 15 checks), package.json.
- docs/launch/link-contract.md — preview buttons note.

## Tests (both zones)
| Test | Asia/Dubai | Asia/Karachi |
|---|---|---|
| tests/acq-decisions.cjs (new) | 30/30 | 30/30 |
| tests/acq-decisions.test.mjs (new) | 15/15 | 15/15 |
| tests/entry-links.cjs | 44/44 | 44/44 |
| tests/entry-links.test.mjs | 64/64 | 64/64 |
| tests/firstaction.test.mjs | 62/62 | 62/62 |
| tests/onboarding.test.mjs | 23/23 | 23/23 |
| tests/ownerpreview.test.mjs | 39/39 | 39/39 |
| tests/syntax.test.mjs | 547 files | 547 files |
| tests/onboarding-ui.cjs | 41/41 | 41/41 |
| tests/ownerpreview-ui.cjs | all pass | all pass |
| tests/first-screens.cjs | all pass | all pass (first Karachi run timed out on `page.reload` while other helpers were using the Mac; rerun alone passed) |

Before the fix tests/acq-decisions.cjs had 12 failures (Dubai); the unit test failed with
`ACQ.linkDecision is not a function`.

## Migrations and rollback
None. No Supabase change; acquisition events are local only in this build. Old phones: `S.acq.once` is simply absent
and is created on the next decision; events already counted stay. Rollback: revert commit on this branch; an existing
`S.acq.once` is ignored by the old code.

## Not done / not verified
- A real cloud sign-in (role `member`) is not exercised in the browser test; account switching is simulated with
  `S.ownerUid`, which `owner()` reads the same way. Needs one check on a phone with two real test accounts.
- `S.acq.by` (the funnel owner, from before this change) still holds the raw account ID on the phone (local only,
  never uploaded). Hashing it would change `success()` ownership; left for QK/integrator to decide.
- A repeat referral where the person ticks "remember" the second time turns remembering on but is not counted as a
  second `consent|yes` (one decision, one count).
- `showQuick()` still taps the quick-start choice for a strength link; that path records only the first-wins lifecycle
  quick start (no acquisition event), so it does not double count. Not changed.
- No physical-device run.
