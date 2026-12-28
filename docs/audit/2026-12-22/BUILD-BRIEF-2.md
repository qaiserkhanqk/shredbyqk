# Software build-out, 23 December 2026: shared brief for every helper

## The owner's instruction (QK, his words)

"I want you to give me a 5 out of 5 app that is from the backend, from the software. It's 5 out of 5. Don't count the
clinician signs and prescriptions of doctors, because that I will do at the last when everything is built 5 out of 5."

So: build everything that code can deliver in your area, to the level of the best app in that field. Clinician
sign-off is NOT a reason to leave anything unbuilt: build it complete, behind its review register, so one signature
switches it on. What still needs real people or real hardware (photos graded by a dermatologist, a force plate, real
members) is listed at the end, not used as a reason to stop.

## Read first

1. `BUILD-BRIEF.md` in this folder: its "How medical and health rules ship" and "Engineering rules" sections apply to
   you word for word (two tiers; never invent or record a clinician's name; cite with a PMID or DOI you opened, or
   label [J]; banned words; commit locally, never push, deploy, install or message anyone; thin edits to shared files;
   tests for everything; no bare `git stash`; disk check; do not bump CACHE in `sw.js`, do add new files to its
   precache; new stored keys go in `js/owner.js`; health data never uploaded unless `tests/privacy-payloads.test.mjs`
   already allows it).
2. `MASTER-REPORT.md`, `FIXES.md` (especially "Not done, and why" and section 8a, QK's answers), your area's audit
   report and `fixes-*.md`, and the research report for your area (`R1`, `R2`, `R3`).
3. `docs/roadmap/` for your department's earlier report.

## QK's standing decisions you must respect

- Tabs: Train, Nutrition, Home (middle), Longevity, Mind. Do not reorder.
- No UAE or Pakistan helpline numbers. Do not add any.
- BMI is being removed by another helper (`js/whtr.js`, branch `claude/5s-whtr`): do not add any BMI use or wording.
  Use waist-to-height ratio if you need a body-shape measure, read through `js/whtr.js` if it exists in your tree
  (guarded import), else leave a clearly marked hook.
- A poor morning check-in is an offer of an easier session, never a silent change. Recovery counts full check-ins only.
- Cycle: respond to what she logs today; no phase-based training or diet. The ovulation window line stays.
- Halal by default. Urdu uses "aap". Muhammad's voice: explains the science, friendly.
- All features on; safety gates stay.
- Conditions are read only through `js/health-profile.js`.
- No invented data, ever: no made-up nutrition values, norms, citations, testimonials or sample numbers shown as real.
  If a figure has no source you opened, leave it out or label it [J].

## How to work

1. Set up: `git checkout -b <branch in your prompt>`, `git reset --hard claude/five-star` (only if your tree is clean
   and new), `ln -s /Users/qaiserkhan/shredbyqk-device/node_modules node_modules` if missing.
2. Spend the first 20 minutes on a gap list: what the best app in your field does that this app does not, in software
   terms. Write it at the top of `docs/audit/2026-12-22/build2-<area>.md`. Rank by value to a member.
3. Build down the list. Finish each item end to end (rule, screen, test, plain words) before the next. Prefer fewer
   things done completely to many half done.
4. Every screen you touch: shorter than before, one filled button per view, 44 px tap targets, works at 375×667,
   reading age about 10, sentences of 20 words or fewer, the science behind a "Why?" fold. Run
   `tests/ease-audit.cjs`, `tests/ease-ui.cjs` and `tests/first-screens.cjs` if you touched a top-level screen.
5. Tests: unit tests for rules; one browser test per new screen; full `test:unit`
   (`ROOT=$PWD RUN_TZ=Asia/Dubai node /private/tmp/claude-501/s/487708574527/scratchpad/runall-tz.mjs test:unit`)
   before you hand back; browser tests through
   `/private/tmp/claude-501/s/487708574527/scratchpad/run-browser.sh "$PWD" tests/<f>.cjs Asia/Dubai` (shared lock,
   be patient), then `git checkout -q -- docs/screenshots docs/review docs/validation`.
   Never delete or relax a test; a deliberate change updates it with a comment dated 23 Dec 2026.
6. Six helpers share this machine. Do not run more than one heavy process at a time. Check
   `df -h /System/Volumes/Data` before large work; under 2 GB free, stop heavy work and say so.
7. New prescriptive rules go in your area's sheet in `docs/clinical-review/` (reviewer blank). Do not regenerate the
   PDF pack; the coordinator does that once.

## Hand back

Branch and head commit. Then: what you built (member-visible changes first); what is built but waits for a signature;
what is built but could not be verified without a key, a server or a device; what code cannot do in your area and
exactly what it needs; tests run with exact results; anything not run. No scores. Plain British English, short
sentences.
