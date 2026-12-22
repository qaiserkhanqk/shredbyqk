# Whole-app audit, 22 December 2026: shared brief for every agent

## What the owner asked for (QK, in his own words, shortened)

"Audit the whole app and all our systems and features individually, and each feature's intelligence system and all their
cross-sectional intelligences, how one affects the other. Every minute audit detail, from downloading the app, from the
starting point to the last feature. All behaviour intelligence: how the app tracks, how the app remembers, what it
tracks, what it remembers. Is it aligning with the idea of having a neuroscientist, a clinical psychologist, a strength
and conditioning coach, a sports scientist, a nutritionist, a health expert, a dermatologist, a longevity expert, a
menstrual cycle expert, all these practitioners in one app? Is the app intelligent enough to understand individual
situations and build supplementation, nutrition, workouts, weekly load, menstrual cycle, each and everything according to
it? For longevity I want a longevity clinic that scans your skin and scalp through the camera, tells you what problem you
are facing and how to fix it, the remedies and routines, and builds plans from blood reports: how nutrition, workout,
movement and recovery add to that. Gene testing too. How can we improve each feature and make this a 5 out of 5 app? How
can we make it easier, less text, easier on the eyes?"

He also asked for research into the best schools, professors, clinicians and published evidence (Loughborough,
Bedfordshire, Johns Hopkins named) for sport science, medicine, dermatology, lab reports, gene testing, injury rehab and
women's health, and how the app should cater to mood swings, cravings and individual situations.

## The app

Shred (to be renamed) is a plain HTML/JS PWA with a Capacitor iOS wrapper. Code: `index.html`, `js/app.js` (very large),
`js/*.js` and `js/*/` modules, `css/styles.css`, `coach.html` (coach dashboard). Members are in Pakistan and the UAE.
Tabs: Train, Nutrition, Home (middle), Longevity, Mind. Audit this checkout as it stands:
`/Users/qaiserkhan/shredbyqk/.claude/worktrees/longevity` (branch `claude/five-star`, commit 4b89cbb0 or later).
Useful existing documents: `docs/roadmap/*.md` (per-department reports written today), `docs/review/`,
`docs/longevity/scoring-catalogue.md`, `js/owner.js` (the inventory of every stored key, by category),
`tests/privacy-payloads.test.mjs` (what leaves the phone).

## Rules for audit agents

- **Read-only on the app.** Do not edit any file outside `docs/audit/2026-12-22/`. No git commands that change
  anything (no commit, checkout, reset, stash, merge). No push, deploy, install, messages to anyone.
- The Mac is busy with test runs and a build. Do NOT run browser tests, the full unit suite, xcodebuild or anything
  heavy. Small one-off `node -e` reads are fine (`NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules`).
- Do not read `~/.shred-secrets`. Do not open anything under `~/shredbyqk-data`.
- **Evidence for every claim.** Each finding cites `file:line` (or function name) that you actually read. If you did not
  open the code, say "not checked". Never infer a feature exists from a file name; never report a rule you did not read.
  Separate clearly: (a) what the code does, (b) what is behind a switch or a gate, (c) what is a stub, demo or sample
  data, (d) what needs a server, key or account that may not be set up.
- Be blunt about gaps. The owner wants the truth, not praise. Do not give a score out of 5 or 10; say what works, what
  is partial, what is missing, and what only real clients, clinicians or equipment can settle.
- Health honesty: phone-camera and self-report features are estimates. Note every place the app's wording goes beyond
  what the method can support, and every threshold with no citation or [J] label.
- Write in plain British English with short sentences; the reader is a strength coach, not a developer. Put code
  references in a right-hand column or in brackets so the prose stays readable. No words: unlock, elevate,
  revolutionise, game-changer.
- Output: ONE markdown file at the path your prompt gives, with these sections in this order:
  1. **In one page**: the ten most important findings, most serious first.
  2. **What exists**: feature by feature, table: feature · what it takes in · what it works out · what it changes
     elsewhere · what it remembers (stored key) · evidence in code.
  3. **Intelligence**: for each feature, how individual it really is: which of the person's own facts change the
     output, and which do not but should.
  4. **Cross-effects**: which other departments this one reads from and writes to, with the code path, and the links
     that are missing.
  5. **Against the specialist**: what a good practitioner in this field would do that the app does not.
  6. **Ease**: where there is too much text, too many steps, or jargon; with the screen and the element.
  7. **Ranked fixes**: each with size (small / medium / large), whether code alone can do it, and what it needs from QK.
  8. **Not checked**: what you did not read or could not verify.
- Your final message back: the file path, the ten findings from section 1, and what you did not check. Keep it short.

## Rules for research agents

- Use live sources (web search, PubMed tools). **Never cite from memory.** Every paper needs a PMID or DOI that you
  looked up in this session; every institution or person needs a URL you opened. If you could not verify something,
  leave it out or mark it "unverified".
- Prefer: clinical guidelines and position stands (ACSM, NSCA, IOC consensus, BASES, ISSN, NICE, WHO, AAD, British
  Association of Dermatologists, ACOG, RCOG, FIGO, ESHRE, Endocrine Society, ACMG), then systematic reviews and
  meta-analyses, then standard textbooks. Single small studies last.
- Naming real people: only their public academic role and published work. Do not imply they endorse or advise the app.
  Do not contact anyone. No private details.
- Do not copy copyrighted text: summarise in your own words, with at most one short quote per source.
- For each field deliver: (1) leading institutions and why (with what they are known for, not rankings from memory);
  (2) leading researchers/clinicians and their key published work; (3) the core guidelines and reviews an app like
  this should be built on, each with one line on what it says and how strong the evidence is; (4) standard textbooks;
  (5) **what this means for the app**: concrete rules, thresholds or features the evidence supports, and things the
  evidence says an app must NOT claim; (6) where the evidence is weak or contested (be honest: e.g. cycle-phase
  training, biological age, most consumer gene tests, camera skin analysis).
- Output: ONE markdown file at the path your prompt gives. Plain British English. Final message: the path, the ten
  most useful findings for the app, and what you could not verify.
- Regulatory note for every field: the owner intends to seek UAE and FDA clearance for the rehab part and operates in
  the UAE, where health claims are regulated. Flag anything that would be a diagnostic or treatment claim.
