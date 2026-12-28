# Acceptance table: one-phone brief, Edition 2

Made 22 December 2026. Branch `claude/one-phone-69b95a` (local only: not pushed, not merged, not deployed, not installed on a phone).

**How to read this.** Each row is one member journey. "Source" means the code in this branch. "Local build" means that code served to a browser on this Mac. "Public" means what members can reach today. Nothing in this branch is public.

- **Commit and build:** every row was run at commit `8321547b`, service worker cache `shred-qk-v317`. Rows A1 to C first passed at `920414df`, and 4A rows at `8e3e1e37`.
- **Platform for every row unless it says otherwise:** headless Chromium on macOS, 390 x 844 (iPhone 12 Pro size), Dubai and Karachi time. **Emulated, not real hardware.**
- **Real hardware:** none. No iPhone build was installed and there is no Android phone here. Every real-phone row is **unverified**.
- **Flags:** shipped defaults unless a row names a switch. The browser fixture keeps the long sign-up (`shortPlan: false`, `studioShell: false`); the body-view test turns the Studio look on itself.
- **Data:** synthetic only. Every fixture page is stamped "SYNTHETIC TEST REPORT". Passing these checks is not clinical validation.

## Where the code is (checked again 22 December 2026)

| Place | Commit | Cache version | Note |
|---|---|---|---|
| This branch | `8321547b` | v317 | Cut from `claude/longevity-master` at `a33eb983` |
| `claude/longevity-master` | `a33eb983` | v311 | As the brief says |
| `claude/integrate` | `94a11bb3` | v304 | The brief says v300: it has moved on since |
| `origin/main` | `4eb9d045` | v206 | As the brief says |
| Public site (GitHub Pages) | stuck | v144 | The deploy job fails in its browser tests. Looked at, not changed |

## Journeys

| # | Journey | Expected | Actual | Evidence | Result |
|---|---|---|---|---|---|
| A1 | Appendix A: table with Previous and Current columns, either order | Current 5.7 % on 10 Dec 2026. 6.3 % kept as undated context, never saved, no date made up. Heading and value shown together | As expected in both orders. Before the fix the "previous first" table saved 6.3 % under 10 December | `tests/onephone-appendix.test.mjs` (failed before commit `920414df`); screen 19 | **Pass** |
| A2 | Appendix A: two numbers, no headings | Nothing guessed. Member picks the printed number in one tap | Held until picked; cannot be saved before | same test; screen 27 | **Pass** |
| B | Appendix B: two visits in one document, either order | 6.3 % on 10 Sep and 5.7 % on 10 Dec, two draws, change of minus 0.6 percentage points | As expected, from typed lines and from real printed PDFs | same test; `tests/onephone-4a-ui.cjs` | **Pass** |
| C | Appendix C: same report renamed, pages reversed, combined after two separate imports | Nothing added twice. Unclear identity is shown as a possible match | Added 0 each time; exactly two draws. A differing value for a saved sample asks: corrected report, or a different sample that day | same tests; screen 23 | **Pass** |
| 4A-1 | First report, selectable PDF through the upload control | 7 of 7 values drafted beside their printed lines. Nothing live changes before she confirms | 7 correct, 0 wrong, 0 omitted. Results, plan, scores, coach feed and Home unchanged until Save | `tests/onephone-4a-ui.cjs`; `4a-field-report.json`; screens 17, 18 | **Pass** |
| 4A-2 | Second visit at a glance | What changed, where each number came from, one next step. Both dated values and units on one screen | Headline, next step and HbA1c with 6.3 % (10 Sep) and 5.7 % (10 Dec) sit in the first 600 px. Tapping a number opens its printed line, column heading, date line, page and who checked it | same test; screens 20, 21 | **Pass** |
| 4A-3 | Close, reopen offline, reconnect, import again | Exactly two draws and two HbA1c results | As expected after a renamed copy (offline), the combined file and the reversed file | same test | **Pass** |
| 4A-4 | Both pairs on report, timeline, body view and private PDF | 6.3 % and 5.7 % with their dates in all four | Report, timeline and downloaded PDF checked on screen. Body view checked on the shared record here; its screen (Studio look, an owner setting) is checked with other synthetic values in `tests/onephone-bodymap-ui.cjs` | same tests; screens 11, 12; `sample-blood-report-4a-synthetic.pdf` | **Pass** |
| 4A-5 | Correct December 5.7 % to 5.8 % (synthetic corrected report) | September unchanged. Every view and a new PDF recalculates. Source and correction history kept | Change becomes minus 0.5 points; new PDF shows 5.8 %; the source lists 5.7 % as an earlier value | same test; screens 23, 24 | **Pass** |
| 4A-6 | Delete the second draw | September remains, comparison goes. A stale copy of the app cannot bring it back. No promise about copies already sent | As expected. The app also removes the plan notes it had derived from that sample (found and fixed in this work) | same test; screen 25 | **Pass** |
| 4A-7 | Second account on the same phone | Sees none of the first member's files, drafts, values or previews | By design a second account is refused while any blood data, draft, text line or deletion marker is on the phone; only "Delete all my data" frees it | `tests/onephone-appendix.test.mjs`; existing `tests/owner*.mjs` | **Pass** (unit level; not driven through two real sign-ins) |
| 4A-8 | One file with pages of two people | Other person's pages quarantined, never merged | Set aside with a count only; not shown as rows, cannot be ticked or saved; nothing of them stored; their potassium 7.2 raises no alert for her | `tests/onephone-4a-ui.cjs`; screen 26 | **Pass** |
| 4A-9 | Unknown unit, cropped date, lost headings | Focused correction, no retyping, no guess | Unit pick, one-tap year confirm or date change, one-tap number pick | same test; screen 27 | **Pass** |
| S1 | Reading a selectable PDF | Automatic, then checked line by line | Works with real printed PDFs (flipped page transform, subset fonts) | `tests/onephone-appendix.test.mjs` incl. independent `pdftotext` comparison | **Pass** (emulated) |
| S2 | Reading an image-only PDF | Assisted where the phone has its own text reader | In this browser: **manual fallback** (page picture beside the typing form). The assisted path is wired and was run once with a stand-in reader, which proves the wiring only | screen 22 | **Unverified** on a real phone |
| S3 | Gallery photo | Assisted where the phone has its own text reader | **Manual fallback** in this browser | `4a-field-report.json` | **Unverified** on a real phone |
| S4 | Camera photo | Same as S3 | No camera in this run | none | **Unverified** |
| S5 | Manual entry | Works | Works | `tests/onephone-report-ui.cjs` | **Pass** (emulated) |
| S6 | iOS native document scanner | Works in the installed app | Not run: nothing was installed on a phone | none | **Unverified** |
| M1 | Solo squat, phone on a shelf, clean five reps | 5 counted, none after the last rep | 5 of 5, each within 1.5 s of the labelled rep | `tests/onephone-solo.test.mjs` (scripted skeleton, not a person) | **Pass** on synthetic frames; **unverified** on people |
| M2 | Interrupted clip | Rep in progress not counted twice; unseen rep not invented | 5 of 5 after a 6 s stop; 4 of 5 when one rep was not seen (she adds it by hand) | same test | **Pass** on synthetic frames |
| M3 | Framing failure, low light, wrong angle | Refuse with the reason and one cue | Refused before the set; if started anyway no rep is judged | same test | **Pass** on synthetic frames |
| M4 | Bystander walks in | Counting pauses; nothing counted from them | Paused once, resumed, 3 of 5 counted, never more than she did | same test | **Pass** on synthetic frames |
| M5 | Retry cannot double-count a set | One record per exercise and start time | As expected in the set ledger | same test | **Pass** (ledger level) |
| D1 | Day one with no device, permission or report | All daily logging works; missing is never zero | Unchanged from the first edition. 39 checks in Dubai and Karachi time, morning and evening layouts of Home | `tests/onephone-dayone-ui.cjs` | **Pass** (emulated) |
| L1 | Four Longevity results behind the owner switch (preview) | Off by default; on only with the switch | Unchanged from the first edition; tested with the switch off and on | `tests/lg-four-ui.cjs` | **Pass** (emulated; preview, not default) |
| X1 | Specialist longevity pathway | Real imports stay off where safeguards are missing | Unchanged from the first edition | `tests/specialist.test.mjs` | **Pass** (unit level) |
| R1 | Real iPhone 12 Pro: Safari, home-screen app, native app | Everything above | Not run | none | **Unverified** |
| R2 | Affordable Android phone, Chrome | Everything above | No Android phone available | none | **Unverified** |
| P1 | Public deployment | Members see this work | They do not: the public site is at v144 and this branch is local | read-only check of the deploy job | **Not deployed** |

## Solo movement numbers (synthetic skeleton, one task)

| Clip | Labelled reps | Counted | Error | Frames usable | Withheld |
|---|---|---|---|---|---|
| Clean five reps | 5 | 5 | 0 | 582 of 582 | none |
| Feed stopped 6 s mid-rep | 5 | 5 | 0 | 582 of 582 | none |
| Person not found for one rep | 5 | 4 | minus 1 | 475 of 582 | the unseen rep |
| Legs out of frame | 5 | 0 | minus 5 | 0 of 582 | all: knees and ankles not visible; cue "Move the phone back so your head and feet are both in view." |
| Bystander for two reps | 5 | 3 | minus 2 | 582 of 582 | reps hidden by the bystander |

Frames rejected: 0%, 0%, 18%, 100% and 0% in the order above. Counts came about 0.8 s before the labelled end of each rep.

Limits: one exercise (squat), one scripted body, 30 frames a second, no real room, clothing, lighting or phone. Sit-to-stand and the supported checks have no labelled clips yet. These numbers describe the counting rules, not accuracy on people. The feature stays labelled experimental.

## Field report for the blood-report files (from `4a-field-report.json`)

| File | Expected | Correct | Wrong | Omitted | Held for review |
|---|---|---|---|---|---|
| September visit, selectable PDF | 7 | 7 | 0 | 0 | 0 |
| December visit, selectable PDF with Current and Previous columns | 7 | 7 | 0 | 0 | 0 |
| December visit, picture-only PDF | 7 | 0 | 0 | 0 | 7 (typed beside the picture) |
| December visit, photo | 7 | 0 | 0 | 0 | 7 (typed beside the photo) |
| Two people in one file, her page | 7 | 7 | 0 | 0 | 2 of the other person set aside |
| Pasted text with no headings, cut-off year, unknown unit | 2 | 0 | 0 | 0 | 2, plus the date |

No value was guessed and no record was lost. Clear documents were read in full.
