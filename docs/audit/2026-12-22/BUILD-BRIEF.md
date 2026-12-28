# Audit fixes, 22–23 December 2026: shared brief for every build helper

## The owner's instruction (QK, his words)

"Resolve all the findings. I want them on my app. I want all these on my app."
"I have licensed dietitians, health experts on board. Build everything according to medical conditions."

His wider aim: one app that behaves like a team of specialists who talk to each other (strength coach, sports
scientist, physio, dietitian, doctor, dermatologist, longevity doctor, cycle specialist, psychologist), adapting plans
to each person's situation; easy to use, with less text.

## What you do

You own one area. Read your audit report (path in your prompt) in full, then section 7 "Ranked fixes" of
`06-cross-intelligence-map.md`, then any research report already present in this folder (`R1-*.md`, `R2-*.md`,
`R3-*.md`; they may arrive while you work: check again before you finish). Then **build every fix in your area that code
can deliver**, most serious first, each with tests. First verify each finding in the code yourself: audits were written
from partial reads and one early finding was wrong. If a finding is wrong, say so and skip it.

## How medical and health rules ship (this is the rule that matters most)

QK has licensed clinicians, but **no clinician's name, registration or approval may ever be invented or recorded by
you.** So every health rule you add or change follows this pattern:

1. **Safer-by-default rules apply at once.** A rule that only makes the app more cautious (holds an increase, removes an
   unsafe suggestion, lowers a dose ceiling to the stricter published limit, adds a "check with your doctor first",
   stops a calorie deficit, filters a food out) may act immediately. Label it [J] or cite it.
2. **Prescriptive rules wait for a named review.** A rule that tells someone with a condition what to eat, take or do
   in amounts (a diabetes meal pattern, a blood-result food change, a supplement dose, a skin active) is built
   complete, with its source, and registered in a review register, and acts only when that rule's entry carries a
   reviewer. Until then the member sees it as general information with "ask your doctor or dietitian", not as their plan.
3. **One review register.** Follow the existing pattern in `js/bloods-rules.js` (`REVIEWED`, `RULE_REVIEW`,
   `ruleApproved(id)`): a frozen map of rule id → `{ by, reg, on }`, empty by default. Put new registers beside the
   rules they cover and list every rule id, its plain-English wording, its source and its status in
   `docs/clinical-review/<area>.md`, laid out so a clinician can read and sign it in one sitting. QK will supply names;
   then one edit activates the rule. Never fill `by`.
4. Every threshold has a citation you verified (PMID/DOI from the research reports or looked up live) or a [J] label.
   No invented numbers. Where two limits disagree, take the stricter and say so.
5. No wording that diagnoses, names a disease from a photo, or promises a result. App text never uses: accurate,
   validated, diagnose, treat, cure, unlock, elevate, revolutionise, game-changer. "Not a diagnosis" lines stay.
6. Never weaken an existing safety check, consent gate, under-18 rule, crisis wording or hold. You may strengthen them.
   Do not touch the Help now screen's layout or risk wording; you may ADD verified helpline numbers (see your prompt).

## Shared health profile

The person's declared conditions and medicines already live in `S.profile.healthFlags`, `S.profile.health`,
`S.profile.meds` and `S.food.supp.flags` (see `js/supplements.js FLAGS`, `js/brain-today.js:67`, `js/helpnow.js:70`).
**Read them through one helper.** The journey helper creates `js/health-profile.js` exporting
`healthFlagsOf(S)` → Set of flag ids (the union the existing code builds by hand), `hasFlag(S, id)` and
`CONDITIONS` (id, label, plain description). If that file does not exist in your worktree yet, create it with exactly
that API (a pure union of the four places above, nothing else) so the copies merge cleanly. Use the existing flag ids;
add new ids only to `CONDITIONS` with a comment.

## Engineering rules

- You are in your own git worktree. First: `git checkout -b <branch in your prompt>`, then
  `git reset --hard claude/5s-audit-fixes` (only if your tree is clean and newly created), then
  `ln -s /Users/qaiserkhan/shredbyqk-device/node_modules node_modules` if missing.
- Commit locally, early and often. Messages end with `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`.
  Never push, deploy, install on a phone, message anyone, or touch production data. Never reset, stash or edit another
  worktree. Never commit `.DS_Store` or secrets (public repo). Do not read `~/.shred-secrets`.
- Several helpers edit the app at once. Keep changes to shared files (`js/app.js`, `index.html`, `css/styles.css`,
  `sw.js`, `package.json`, `js/food.js`, `js/owner.js`) to thin hooks; put logic in new modules named for your area;
  append CSS as one block at the end. Do NOT bump CACHE in `sw.js`, but list new files in the precache (run
  `tests/sw.test.mjs`, `tests/sw-update.test.mjs`). New stored keys go in `js/owner.js` (personal data) and, if they
  must never leave the phone, in the "never" list of `tests/privacy-payloads.test.mjs`. The last line of `js/app.js`
  (`globalThis.__shredGuard?.booted();`) stays last.
- Tests for everything: unit tests for rules, one browser test per new screen. Add to `test:unit` / `test:e2e`.
  Unit: `NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/X.test.mjs`.
  Browser (shared lock; a 158-test suite is running, so you may wait a long time; write and unit-test first):
  `/private/tmp/claude-501/s/487708574527/scratchpad/run-browser.sh "$PWD" tests/<f>.cjs Asia/Dubai`, then
  `git checkout -q -- docs/screenshots docs/review docs/validation`.
- Never delete or relax a test to get a pass. A deliberate behaviour change updates the test with a comment dated
  23 Dec 2026 saying what changed and why.
- Ease: every screen you touch gets shorter, not longer. One filled button per view, 44 px tap targets, plain words,
  detail behind a fold. Urdu uses "aap".
- Disk is tight: before big operations check `df -h /System/Volumes/Data`; if under 2 GB, stop heavy work and say so.
  Delete only your own rebuildable files. Do not run xcodebuild.
- Write `docs/audit/2026-12-22/fixes-<area>.md`: for each finding: fixed (how, test), already fine, cannot be done in
  code (why, what it needs), or needs a named clinical review (register id). Plain British English, short sentences.

## Hand back

Final message: branch and head commit; findings fixed / not fixed with reasons; every behaviour change a member will
notice; every rule waiting for a named review; tests run with exact results; what was not run or verified.

## Added by QK while the helpers were starting (his words)

"Medical condition should be a question in the sign up, and then the app reads the condition and builds the plan
accordingly and learns behaviour over time."

So: (1) sign-up (short and full paths) asks one plain question about medical conditions and medicines, with "none" one
tap away and a skip that is treated as "not answered", never as "none"; the answers are the shared health profile.
The journey helper builds the question; every other helper reads the profile through `js/health-profile.js`.
(2) Training, nutrition, supplements, recovery, rehab and Longevity each adapt to the declared conditions under the
two-tier rule above. (3) "Learns behaviour over time": where your area already has a learning or memory layer
(`js/learn.js`, `js/personal-model*.js`, `js/mind-adapt.js`, `js/brain-outcomes.js`, `js/brain-patterns.js`,
`S.remember`), connect it so what the person actually does and reports (adherence, what they skip, what helps, how they
respond) changes what is offered next; every learned adjustment is small, explained in one line, reversible by the
member, and can never override a safety hold or a condition guard.
