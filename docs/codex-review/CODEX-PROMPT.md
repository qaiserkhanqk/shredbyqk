# Prompt for an independent review (Codex, Claude or another reviewer)

Copy everything below the line into the reviewer.

---

You are reviewing a fitness and health phone app called Shred (a working name). The repository is `qaiserkhanqk/shredbyqk` on GitHub. Review the `main` branch, plus the files in `docs/codex-review/` on the branch `claude/codex-review-pack`.

Read these first:
1. `docs/codex-review/ARCHITECTURE.md`: how it's built and where the logic lives.
2. `docs/codex-review/MODULES.md`: every JavaScript file with a one-line description.
3. `docs/codex-review/STATUS.md`: the author's own scores, open PRs and known bugs.
4. `docs/codex-review/FIXES.md`: the author's ranked fix list.

**How to run it:**
- `npm install && npx playwright install chromium`
- `npm test` runs the unit tests.
- `npm run test:e2e` runs the browser tests.
- `npm start` serves the app at http://localhost:8080. Open it at phone size (390 × 844).

**What I want from you:**
1. **Check the author's claims.** For each score in STATUS.md, say whether the code supports it. Give the file and line, and your own score if you disagree.
2. **Find bugs the author missed.** Look most closely at:
   - the camera pipeline: `js/app.js` `startLive`, `js/measure.js`, `js/exercises.js`, `js/rom.js`, `js/jump.js`, `js/combine/tests.js`
   - the safety logic: `js/safety.js`, `js/chatbot.js`, `js/rehab.js` red flags, the nutrition safety rules
   - the weekly calorie check-in: `js/adapt.js`
   - data handling: `js/store.js`, `js/cycle/store.js`, `js/sync.js`, `supabase/schema.sql`
3. **Check the science.** Do the formulas and thresholds match their cited sources (`SCIENCE.md`, `docs/NUTRITION.md`, `docs/rehab-design-history.md`, `CYCLE.md`)? Flag any number with no source.
4. **Check the wording rules.** Find any user-facing text that:
   - claims accuracy or validation;
   - says the app diagnoses, treats, cures or prevents anything;
   - calls a link a "cause";
   - promises a result in a timeframe.
5. **Security and privacy.** Look for:
   - secrets in the repo;
   - row-level security gaps in `supabase/schema.sql`;
   - health data that could leave the phone without consent.
6. **Rank your findings:**
   - **Critical:** wrong safety or health output, data loss, privacy leak.
   - **Important:** wrong measurement or calculation, broken flow.
   - **Minor.**

For each finding, give the file and line, a concrete case that triggers it, and the smallest fix.

Don't rewrite the app or change files. Report only.
