# Final brief §3 — Eye and hearing symptoms (area: senses), 19 December 2026

Branch `claude/fb-senses` (from `claude/final-brief` @ 5a617201). Not pushed, not merged. `sw.js` CACHE line untouched; no new `js/` files (senses/hearing files were already in the SHELL list).

## 1. Defects reproduced, fixed, tested

| # | Defect | Reproduced how | Fix | Test |
|---|---|---|---|---|
| D1 | A lone Yes to the sudden-eye question gave "Nothing stands out", a generic "something you ticked needs a professional" banner, the routine plan, and the hearing exercise card | `scratchpad/repro-senses.mjs` against v304 (bc81e98d) sources: all four true. On 5a617201 the lone-Yes tile said "1 of 5 answered", but the banner, plan and hearing card stayed, and *no emergency words* appeared; fully answered eyes + sudden-eye Yes still said "Nothing stands out". Screenshots `before-02/03/04` | Urgent answers are now their own state (`SE.urgency`), shown first in `#seUrgent` (role=alert, aria-live=assertive, focused, scrolled clear of the floating Back), with tiles, plan, mouth card and practice card removed | `senses-safety`: "lone Yes to the old sudden-eye question…", "lone Yes to sudden sight loss…"; `hearing-ui.cjs` B-checks |
| D2 | Same for a lone Yes to sudden hearing loss | same script, `{suddenEar:true}` | "Get medical help immediately." + "do not use any listening exercise instead"; practice route blocked | `senses-safety` "lone Yes to sudden hearing loss…"; `hearing-ui.cjs` "B suddenEar…" (7 checks) |
| D3 | Combined eye question mixed emergencies (sight loss, severe pain) with urgent ones (flashes, floaters, red eye) | code reading of `js/senses.js` | Split: `suddenSight` → "Seek emergency care now."; `eyeUrgent` → "Get urgent eye care today." An old saved `suddenEye:true` is read as the emergency (cannot tell which part was meant) and stays answerable so the person can change it | `senses.test` (dated change), `senses-safety` legacy check, `hearing-ui.cjs` "B legacy" ×2 |
| D4 | Answers were only kept after pressing Save, so an urgent Yes vanished on reload | browser: answer, reload | Every answer persists at once; Save only stamps the date | `hearing-ui.cjs` "same state after reload", "same state offline" ×3 |
| D5 | Complete area with all No said "Nothing stands out" (reassurance) | `ux-specialist-1218.cjs` expected it | Now "All answered", partial says "n of m answered", unanswered says nothing | `senses-safety` "unanswered/partial give no all-clear"; `ux-specialist-1218.cjs` (dated change) |
| D6 | Hearing exercise on for everyone (18 Dec "all features on"), named a hearing check, with a 0 dB "book a hearing test" cut-off, a 2 dB better/worse rule, a personal baseline and dB tiles | `hearing.test` asserted them | Switch renamed `listeningPractice`, default **false** (an old saved `hearingCheck:true` cannot switch it on); route guarded in `tab()`; "Listening practice"; no number, change, referral or reassurance — including for stored 18 Dec runs | `hearing.test` (dated changes), `hearing-ui.cjs` A-checks and "D old results" |
| D7 | Practice could start without headphones/volume/quiet; timers/audio survived Back, Stop, backgrounding, audio interruption, a new urgent answer; a failed digit file or a stale callback could still finish a run; a fourth tap was accepted | `ux-specialist-1218` covered two of these; others by code reading | Three confirmations gate Start; `stopAll()` (generation token, clears timers, stops sources) on Stop, Back/leave, visibilitychange, pagehide, AudioContext statechange, urgent answer; `finish()` requires a matching token, `isComplete`, switch on, no urgent answer, page visible; keypad locks after three digits | `hearing-ui.cjs` C-checks (14) |

## 2. Files changed

- `js/senses.js` — split eye questions; `LEGACY` suddenEye; `URGENT` texts and `urgency()`; `areaStatus()` (no all-clear); doctor list uses urgent texts; audiologist wording; sources (NHS sudden vision loss, NIDCD + NICE CKS sudden hearing loss). Strict `=== true` everywhere.
- `js/senses-ui.js` — urgent block first, focus/announce, suppresses tiles/plan/practice; "Right now" group; immediate persistence; "Questions, not a test" line; practice card only with switch on, labelled "Listening practice (internal)".
- `js/hearing.js` — removed `CUT`, `baseline`, level-based `meaning`; added `isComplete`; one fixed sentence whatever the level; `NOTE` points sudden loss to urgent care.
- `js/hearing-ui.js` — rewritten guards (see D7); off/urgent screens; no numbers shown; stored record marked `internal: true`.
- `js/proto-flags.js` — `hearingCheck` → `listeningPractice`, default false.
- `js/app.js` — route guard: `hearing` → `senses` when the switch is off.
- `js/lghome.js` — Longevity records row shows the urgent head when an urgent answer is saved.
- `js/healthhub.js` — one label: `hearing: 'Listening practice'`.
- `index.html` — h1 "Eye and ear symptoms" (was "The checks clinics add"; mouth section kept); `#seUrgent` container; hearing heading "Listening practice".
- Tests: new `tests/senses-safety.test.mjs`; rewritten `tests/hearing-ui.cjs`; dated updates to `tests/hearing.test.mjs`, `tests/senses.test.mjs`, `tests/ux-specialist-1218.cjs`, `tests/nav-route-ui.cjs` (switch on for its own Back check); `package.json` adds both to `test:unit` / `test:e2e`.
- Docs: `docs/validation/vision-plan.md`, `docs/validation/hearing-plan.md` (both default-off plans), superseded note on `docs/research/hearing-din-2026-12-18.md`, this report, screenshots.

Reports: `js/report.js` and `js/brain-report.js` do not show hearing or senses results (grep), so nothing to remove there.

## 3. Reference patch (`ref/wellness-patch`, 28bc5749)

Ported/adapted: urgent-first rendering with focus; generation-token cancellation, `onended` wait with a time-out, stereo check and visibilitychange stop in `hearing-ui.js`; removal of `CUT`/level meanings in `hearing.js`; "audiologist or your doctor" wording; source URLs. The patch's `senses-safety` draft was reviewed and rewritten (its DOM stand-in did not run against the current UI and it allowed the combined question). No `hearing-ui.cjs` draft existed in the patch; written from scratch.

Rejected: `hearingCheck` default true (permissive default); dB SNR result tiles and baseline average (unvalidated numbers); diabetes/retinal stand-out changes (outside §3, unsourced threshold); `report.js` / `brain-report.js` hunks (other areas); keeping one combined sudden-eye question.

## 4. Tests (all pass)

Unit, run under `TZ=Asia/Dubai` and `TZ=Asia/Karachi`, `NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules node tests/X.test.mjs`:
senses 3/3 · senses-safety 15/15 (13 failed before the fix) · hearing 15/15 · lghome all · nav-route 27/27 · healthhub 52/52 · syntax 549 files · launch-flags 27/27 · wording-sweep 7/7.

Browser, one at a time, with `AXE_PATH=…/axe.min.js`: `tests/hearing-ui.cjs` 55/55 · `tests/ux-specialist-1218.cjs` 29/29 · `tests/nav-route-ui.cjs` 73/73 · `tests/longevity-clinic-ui.cjs` 23/23. Afterwards `git checkout -q -- docs`.

## 5. Screenshots (`docs/review/final-2026-12-19/shots/senses/`)

Before (5a617201): `before-01-symptoms-390.png`, `before-02-lone-sudden-eye-390.png`, `before-02-lone-sudden-eye-320.png`, `before-03-lone-sudden-eye-results-390.png`, `before-04-practice-card-still-shown-390.png`, `before-05-hearing-screen-390.png`.
After: `after-01-symptoms-390.png`, `after-02-urgent-ear-390.png`, `after-03-urgent-sight-390.png`, `after-04-urgent-sight-320.png`, `after-05-practice-blocked-390.png`, `after-06-practice-confirm-390.png`, `after-07-practice-run-390.png`, `after-08-practice-done-390.png`.

## 6. Decisions for QK / clinicians [J]

- [J] Urgent wording and care routes (UAE 998 / emergency departments; Pakistan 1122) need review by a UAE-licensed ophthalmologist/ENT and a Pakistan-registered clinician before release.
- [J] Translations: no Urdu or Arabic text added for these screens; any translation needs a qualified medical translator plus a native-speaker clinician (aap form in Urdu).
- [J] A saved answer to the old combined sudden-eye question is treated as an emergency until changed (safest reading).
- [J] Practice noise gain (`NOISE_GAIN`) and the whole exercise stay internal; client use waits on `docs/validation/hearing-plan.md`.
- [J] "All answered" as the neutral complete-area label (no reassurance) — wording for QK.
- Not done: an owner-panel toggle for `listeningPractice` (switch only via saved flags); vision self-test not built (plan only).
