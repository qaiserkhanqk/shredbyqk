# Shared rules for every code helper on the master brief (23 Dec 2026)

The founder's full instruction is `docs/briefs/QK-Claude-Master-Prompt-2026-12-23.txt`. Read the sections named in
your prompt word for word. Also read `docs/audit/2026-12-22/BUILD-BRIEF.md`, sections "How medical and health rules
ship" and "Engineering rules": they apply to you. Skim `docs/audit/2026-12-22/MASTER-REPORT.md` and `FIXES.md`
(section 8a holds QK's decisions).

## Where you are

- One shared git worktree: `/Users/qaiserkhan/shredbyqk/.claude/worktrees/one-phone-824553`, branch
  `claude/twin-master-brief-4b298a`, cut from `claude/five-star` (web cache v322). Several helpers and the lead edit
  this same folder at once. **You never run git commands that change anything** (no add, commit, checkout, stash,
  reset, clean, restore). The lead commits. Read-only git (`log`, `diff`, `show`, `grep`) is fine.
- Stay inside the files your prompt gives you. Put logic in NEW files named in your prompt. Where a shared file
  (`js/app.js`, `index.html`, `css/styles.css`, `sw.js`, `package.json`, `js/owner.js`) needs a hook, keep it to a
  few lines, make each edit with an exact small string replacement (never rewrite or reformat the file), and list
  every such edit in your hand-back. Do not bump `CACHE` in `sw.js`; do add new JS files to its precache list.
  The last line of `js/app.js` stays last.
- Six other helpers are building on other branches (`claude/5s-whtr`, `claude/5s2-ease`, `claude/5s2-nutrition`,
  `claude/5s2-mind-sleep`, `claude/5s2-training`, `claude/5s2-longevity-backend`). Before you implement anything in
  their areas run `git log --oneline claude/five-star..claude/5s2-<area>` and `git diff claude/five-star...claude/5s2-<area> --stat`
  and do not duplicate what is there. Keep overlapping fixes small and list them.

## Hard rules

- Never push, deploy, install on a phone, send messages, contact vendors, create accounts or buy anything. Do not
  read `~/.shred-secrets`. The repository is public: nothing secret in any file.
- Never weaken a safety assertion, delete a failing test, relax an assertion or raise a timeout to get a pass. A
  deliberate test change carries a comment dated 23 Dec 2026 saying what changed and why.
- Medical rules ship in two tiers: cautious rules act now; prescriptive rules act only when a rule id is in that
  module's `REVIEWED` register. Never fill a register or write a clinician's name.
- Every threshold needs a citation you opened (PMID or DOI) or a `[J]` label. No invented prices, APIs, norms,
  nutrition values or sample numbers shown as real. Unknown stays unknown.
- Words never used in app text: accurate, validated, diagnose, treat, cure, unlock, elevate, revolutionise, game-changer.
- QK's standing decisions: tab order Train, Nutrition, Home (middle), Longevity, Mind, no sixth tab; no UAE or
  Pakistan helpline numbers (build the structure, leave the numbers for QK, and say so); BMI is out; the Genes row
  and private gene note are live; the ovulation window line stays; every declared condition withholds supplement
  doses; a poor morning check-in is an offer, never a silent change; Recovery counts full check-ins only; no
  cycle-phase training or diet; halal by default; Urdu uses "aap"; all features on with safety gates kept;
  conditions are read only through `js/health-profile.js`.
- Ease: plain words, reading age about 10, sentences of 20 words or fewer, one filled button per view, 44 px tap
  targets, works at 375×667, detail behind a "Why?" fold. Reuse existing CSS classes and design tokens.
- No new dependency, service, second chatbot, second diary, second onboarding or parallel engine. Search for old
  names and synonyms before adding anything; extend the module that already owns the job.

## Tests

- Unit: `NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/X.test.mjs`, and again
  with `TZ=Asia/Karachi`. Add each new unit test file to the `test:unit` chain in `package.json` (append
  ` && node tests/<file>` at the end of that script with one exact small edit).
- Do NOT run the whole unit chain, browser tests, simulations or anything heavy: the machine is shared and the lead
  runs those. If you write a browser test (`tests/<name>.cjs`, follow an existing one such as `tests/talk-ui.cjs`),
  say so and the lead will run it. Disk is tight: write no large files.

## Hand back (your final message)

Files created; every edit to an existing file (file, what, why); tests you ran with exact pass/fail counts; each
finding as: already working / fixed and verified by a unit test / implemented, needs a browser or device check /
contained / could not do, and exactly why. Plain British English, short sentences, no scores.
