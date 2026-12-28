# Founder report: pre-launch brief and Studio redesign (20 Dec 2026)

For QK. Plain English first, details after. Everything here was built and tested on this Mac with made-up people
only. Nothing was pushed, deployed, installed, sent to anyone, or run against the live database.

## 1. The short version

- **Branch to review:** `claude/studio` (local only). It contains all of the pre-launch work (`claude/prelaunch-1220`)
  plus the Studio redesign. App version: service worker cache **v309** (was v308).
- **Starting point:** `ac762b9d` (the journey build, v308, the one on your phone). 113 commits since then.
- **Tests on the final branch:**
  - Unit: **514 of 514 pass** in Dubai time. In Karachi time 512 pass; the other 2 are study tools that refuse to run outside
    Dubai time on purpose.
  - Browser: **139 of 139 files pass in both time zones** after two fixes (section 6).
- **100,000-person journey study:** 0 failing checks against the expectations you approved; 1,870 fixes and 0 new
  failures against the previous build.
- **365-day and 3-year study:** see section 7.
- **Studio redesign:** all 37 screens work in the new look. **On for everyone since 21 Dec** (your "Turn on everything"), with the short sign-up and listening practice.
- **Readiness:** ready for **internal testing** now; ready for a **small pilot** once the six owner decisions in section 9 are
  made; **not ready for public launch** (section 10).

## 2. What changed, by department (before → after)

No scores out of 10: a number I give myself is not evidence. Each line says what was wrong, what is true now, and what
still separates it from launch quality.

| Department | Before (this morning) | After (now) | What still stands between it and launch |
|---|---|---|---|
| Home | several buttons competing for the first tap; the sign-up form stayed live behind Home | one main button at every screen size; the sign-up behind it is inert; squad queue shown as cards | 352 controls across the app are still under 44 px; Studio Home waits for your approval |
| Sign-up | short path asked fewer questions but skipped limits | 3 decisions + preview, with a required "any limits?" question; taps 11 → 7 on the physical path | the short path (`shortPlan`) stays OFF until you decide |
| Training | first-set rule could force a 10–25% rise; a demo set showed a question that did nothing | first set offers Keep / Accept / Edit, rise capped at one plate step or 5% [J, proposed]; Studio Train refuses the same loads classic refuses | the cap is a judgement value you must confirm |
| Nutrition | a portion with no calorie data could show as a number or "NaN"; partial days counted for the leaderboard | no-data portions say so; partial days earn no leaderboard credit | Ask QK on Nutrition covers only the latest meal |
| Supplements | dose rules were spread over six places | one shared dose gate: under 18, pregnancy/breastfeeding, medicines, kidney/liver/thyroid/heart/PCOS, unconfirmed health, stale or missing bloods all show names and warnings only, never a dose. 3,892 gated test profiles, 0 doses shown | a clinician should confirm the PCOS and kidney withholding; Urdu wording not done |
| Fitness Age | 72 vs 77 race at start-up; resting heart rate came from any typed number | only dated camera readings 30–130 bpm, source saved; typing protected | which method (tap, watch, median) is clinically best is your clinician's call |
| Sleep | three different readers could disagree | one sleep resolver everywhere; a correction counts if it changes sleep by 15 min or more [J] | none beyond device testing |
| Rehab | an urgent warning could clear itself; sharing kept going after rehab ended | urgent warnings are saved first and can only be cleared in Clinician mode; ending rehab stops sharing; coach acknowledgement recorded | self-clear protocol needs your physio's sign-off; scan tick-list rules stay off until named sign-off |
| Privacy | consent was per phone, not per account; push could leak to a second account | consent per account (food photo, voice, 3D); photo consent re-checked before every send and retry; push tied to the account; lock-screen text generic unless the person opts in | migration `20261220_account_privacy.sql` not applied yet |
| Sync / data | two open tabs could overwrite each other | revisions and a 3-way merge; never merges across accounts; restore replaces cleanly | real two-device test on phones still to do |
| Community | leaderboard week used the phone's time zone | community time zone (`profiles.community_tz`) | no coach screen to set the zone yet |
| Deleted sessions | old deletions could not be reconciled | 30-day restore archive [J]; Settings question | no automatic purge yet |
| Cycle | always on Home for women | a switch: "Show Cycle on Home and in Longevity" | two Cycle controls exist; merge later |
| Optional prompts | could keep coming while paused | pause holds every optional prompt, on the phone and on the server | — |
| Studio look | — | new five-tab look (Home, Train, Nutrition, My Health, Coach), Ask QK, Help offline, illustrative 4D anatomy; all 37 screens working | OFF until you approve; 4D speed on a real iPhone unmeasured |

## 3. The decisions A–L, as built

| | Decision | What the app does now |
|---|---|---|
| A | graduates who come back | counted as reactivated (14-day window [J]) |
| B | partial nutrition days | shown as partial; no leaderboard credit |
| C | portions with no calories | labelled as no data; never a guessed number |
| D | one sleep resolver | one reader everywhere |
| E | form scores | shown only when at least half the reps were assessed ("N of M assessed") |
| F | rehab sharing | stops when rehab ends; coach acknowledges reviews |
| G | urgent rehab warnings | cannot clear themselves |
| H | lock screen | generic text unless the person opts in |
| I | pause | holds optional prompts |
| J | leaderboard day | community time zone |
| K | old deletions | 30-day restore, reconciled safely |
| L | Cycle | visibility switch |

## 4. Studio redesign

- **How to see it:**
  - It is now the default look.
  - `?qkTheme=classic` shows the old look for one load; turning off "Studio look" in the owner settings keeps it off on that device.
- **What it is:** the same app and the same 37 screens with a new shell.
  - **Tab bar:** Home, Train, Nutrition, My Health, Coach. Mind moves inside My Health.
  - **New pages:** Home, Train and the set logger, Nutrition, My Health, Bloods body view, Brain, Rehab, Coach/Help.
  - **The other 13 screens:** a Studio top card, a clear empty state and one main action.
- **Route table:** `docs/review/studio-2026-12-20/routes.md`.
  - All 37 routes are **working**. Some are working with a condition: photo features are adults only, Cycle is for adult
    women with consent, and the scalp check is a prototype.
  - Hearing practice is **unavailable** to clients and opens Senses instead.
  - Scan tick-list rules are **awaiting review**.
- **Screenshots:** 187 images in `docs/review/studio-2026-12-20/shots/`. They cover 320, 375, 390, 402 and 430 px, plus
  tablet and desktop.
- **Walkthrough video:** `docs/review/studio-2026-12-20/walkthrough/studio-walkthrough.webm`. All 6 steps ran.
- **Performance:**
  - Emulated slow 4G; not a real phone.
  - First-ever visit: 42.7 s. This is the same as the current look, because both load 377 files. The fix is bundling, which
    is a decision for you.
  - Return visit: 2.2 s. Tap response median: 129 ms.
  - 4D anatomy runs at 1–3 fps in software graphics. It pauses itself below 15 fps [J], so it must be measured on an iPhone.
- **Fixed while building it:**
  - A knee-view memory leak.
  - A start-up error after reload in Studio.
  - Studio Train proposing weights that the classic rules refuse.

## 5. Database migrations (written, tested locally, NOT applied)

- **Testing:** each migration was tested on a local copy of the database (PGlite) only.
- **Apply in this order:**
  1. the four `20261219_*` files
  2. `20261220_prelaunch_integrity.sql`
  3. `20261220_community_tz.sql`
  4. `20261220_account_privacy.sql`
- **Undo scripts:** each one has an undo script in `supabase/migrations/rollback/`.
- **Applying them needs your go-ahead.**

## 6. Tests on the final branch (`claude/studio`)

- **Unit tests** (514 commands):
  - First run: 514/514 in Dubai time. Karachi: 512/514. The 2 are study tools that refuse non-Dubai time by design.
  - Earlier today `journey-trust` was red. The cause: the test pinned its own date to 19 Dec, but the app reads the real
    clock. I pinned the clock for those two checks; the checks themselves are unchanged. It now passes 39/39 in both
    zones.
- **Browser tests** (139 files):
  - **First run:** 136/138 in both zones. Two failures.
  - **Failure 1, `e2e.cjs`: a real app bug from the Studio kit's set-choice patch.** A demo set showed "How many more
    reps?" with buttons that did nothing, because demo sets never set the next weight. The question is now hidden for demo
    sets. The real Keep / Accept / Edit dialog has its own test (`first-load-dialog.cjs`), which wasn't in the browser
    list; I added it.
  - **Failure 2, `ownerpreview-ui.cjs`: a test that hadn't caught up with the new store.** The store now stamps a
    revision id on each save, and the restart changes it. That id is now ignored, like the restart time stamp; every data
    field is still compared.
  - **Final run:** e2e and owner preview pass in both zones, and `first-load-dialog` passes. The other 136 files passed on
    the first run.
- **UX audit** (`npm run audit:ux`):
  - 37/37 screens checked; 807 of 808 client controls and 111 of 112 coach controls passed.
  - **0 P0, 0 P1.**
  - One P2: the "Talk to QK" focus outline. It was already there before today, and the CSS rule exists, so it may be how
    the audit measures.
  - One P3: the coach page's bottom bar overlaps the page.
- **Rule for every fix:** no safety check was weakened. Every test change carries a dated comment.

## 7. Studies

### 100,000-person journey study (seed 20261219, 0 errors)

| Comparison | Result |
|---|---|
| New build vs approved expectations (v2) | baseline 51,934 failing → **0 failing**, 0 new |
| New build vs original expectations (v1) | 50,812 → 881 failing, all from decisions C and E: dairy and fibre portions now honestly "no data", and form shown only when half the reps are covered |
| New build vs the previous build | 1,870 fixes, **0 new failures** |

### 365-day study and 3-year extension

Made-up people only, and every number is a **modelled scenario**, not a prediction. Real retention needs the pilot.

**Setup:**
- 100,000 people per run, Dubai time.
- Population: 70k women, 27k men, 1.5k another gender, 1.5k undisclosed. The brief asked for 70/28/2; the locked study
  population is 70/27/3, so I used it unchanged rather than rebuild it.
- Countries: 60k Pakistan, 25k UAE, 15k other.

**Runs:** 26 in all, 0 app exceptions:
- old vs new build in four assumption sets (neutral, conservative, central, favourable);
- two more seeds for the central set;
- a 3-year run;
- five "switch one feature off" runs on the new build.

**Builds compared:** the 18 Dec audited build (`ceec89af`) and the new pre-launch build (`44dbf31d`).

**1. Modelled behaviour: unchanged, as expected.** Every outcome is identical, person for person, in all seven pairs:
active at 1 year, goal reached, early drop-off and keeping going after a goal. Today's work was about safety, privacy,
honest labels and sync. The behaviour model has no path from those to whether someone keeps training, so it cannot show a
gain. It also shows no harm.

| Assumption set (1 year) | Active at day 365 | Goal reached on time | Dropped off before day 30 |
|---|---|---|---|
| conservative | 5.1% | 2.2% | 20.8% |
| neutral | 15.2% | 5.9% | 20.4% |
| central (3 seeds) | 15.9–16.2% | 6.5–6.6% | 19.9–20.2% |
| favourable | 31.1% | 12.6% | 17.3% |
| central, 3 years | 18.6% active at day 1,095 (people come back) | 6.6% | 20.2% |

The spread from 5% to 31% is the honest uncertainty: it comes from the assumptions, not from the app.

**2. The app's own logic: large fix, no breakage.** The follow-up checks run the build's real code on seeded problem
cases:
- They fixed **157,790 problem cases** across ten families, with **0 regressions**: history, deletions, wearables,
  nutrition, physical, sharing, accounts, messages, acknowledgements, integrity.
- Three families can't be measured on the older build: sign-up, graduates and exits.

**3. Switching one feature off** (central, 1 year; percentage points of everyone, with a 95% range):

| Feature switched off | Active at 1 year | Goal reached | What it means |
|---|---|---|---|
| wins recognition | **−2.06** [−2.14, −1.97] | −0.24 | the feature that matters most in the model |
| lighter-session offer | −0.09 | −0.04 | small help |
| quick start | 0.00 | −0.01 | no measurable effect |
| leaderboard | +0.40 | +0.13 | in the model some people do better without competition |
| reminders | +0.88 | −0.04 | in the model, reminder fatigue outweighs the returns |

The leaderboard and reminder results come straight from the model's own assumptions about fatigue and competition. They
are reasons to measure these two in the pilot, not reasons to remove them.

**Files:**
- `~/shredbyqk-study100k/v2/reports/prelaunch-pair-1220/`, with a summary in `founder/`.
- The analysis step ran out of memory on the first attempt, so I reran it with more memory; no run was recomputed.
- Its default folder name overwrote the 18 Dec report folder `main-pair`. I rebuilt that folder from its saved runs.

## 8. Pilot protocol

`docs/review/prelaunch-2026-12-20/pilot-protocol.md`: 20 people, 10 per sign-up path, eight tasks (for example, 9 of 10
find today's action within 5 seconds), decision rules and consent. It is a plan only: nobody has been recruited and no
data collection is switched on.

## 9. Decisions only you can make

1. **Judgement values [J]** to confirm or change:
   - reactivation window 14 days, new-goal window 14 days
   - sleep correction 0.25 h; form shown at half the reps
   - 30-day restore window
   - first-set rise cap (one plate step or 5%); double-tap guard 800 ms
   - 4D pauses below 15 fps; animation step 1/24
   - plan total; bloods count as old after 365 days
2. **Studio tab order:** you asked before for Home in the middle, Training and Nutrition on the left, Longevity and Mind on the right. Studio's bar is Home, Train, Nutrition, My Health, Coach, with Mind inside My Health. Reorder it, or keep it? Is the 3D Lab wording right?
3. **Short sign-up** (`shortPlan`): now on for everyone. Keep it?
4. **Classic Performance Lab sample:** I replaced it with "Not available yet". Confirm.
5. **Database:** apply the migrations, and set the community time zone.
6. **Clinicians:**
   - the rehab self-clear protocol
   - PCOS and kidney dose withholding
   - the Fitness Age heart-rate method
   - the names for the scan sign-off
7. **Rights:** photography and ymove video rights.
8. **First-visit speed:** bundle the files (a build step) or accept 42 s on slow 4G the first time.

## 10. Readiness

| Stage | Ready? | Why |
|---|---|---|
| Internal testing (you and staff, test accounts) | **Yes** | all tests pass; no P0/P1 findings; risky features held behind switches |
| Small pilot (20 people, consented) | **After section 9 items 1, 5 and 6** | migrations must be live for per-account privacy and community time; clinician sign-offs for rehab and supplements |
| Public launch | **No** | needs the pilot's real results, iPhone device checks (below), clinician sign-off, the first-visit speed fix, and the 352 small controls |

**Not yet checked on a real phone:**
- VoiceOver
- 4D anatomy speed on iPhone
- the lock-screen text
- the camera flows
- Apple Watch and Apple Health
- push notifications
- a real two-device sync

## 11. Rollback

- **Before merge:** nothing on `main` or `claude/integrate` has changed. Don't merge `claude/studio`.
- **After merge:** run `git revert -m 1 <merge commit>`.
- **Switches:**
  - Studio switches off with the `studioShell` flag (now on).
  - `?qkTheme=classic` forces the current look.
  - `shortPlan` and `listeningPractice` are now on; each switches off on its own flag. Rehab self-clear stays clinician-only (`SELF_CLEAR.approved:false`).
- **Database:** each migration has an undo script in `supabase/migrations/rollback/`.

## 12. Where everything is

| What | Where |
|---|---|
| Final branch | `claude/studio`: last code commit `de3b6ddb`, then this report (local) |
| Pre-launch branch | `claude/prelaunch-1220` @ `f7870da3` (local) |
| Area reports | `docs/review/prelaunch-2026-12-20/*.md`, `docs/review/studio-2026-12-20/*.md` |
| Journey study files | `~/shredbyqk-journey100k/pl-*` |
| 365-day study files | `~/shredbyqk-study100k/v2/reports/prelaunch-pair-1220/` |

## 21 Dec update: everything switched on

- On for everyone: Studio look, short sign-up, listening practice.
- Kept off on purpose (safety or research gates, not features): rehab self-clear (clinician-only), scan sign-off (needs names), weighed-meal portion depth (needs validation), the randomised confirm experiment.
- Tests: 514 unit tests; all 139 browser files pass. Most browser files still run the classic look with the full sign-up so they keep checking those paths; the Studio and short sign-up have their own test files.
- One real bug found along the way: the "how many more reps?" box showed after demo sets with buttons that did nothing. Fixed.

## 21 Dec update (2): tabs in your order, and the last switches on

- Studio tabs: Training, Nutrition, Home (middle), Longevity, Mind. Coach opens from "Talk to QK" at the top.
- Switched on for review, **not signed**:
  - Rehab self-clear: on a later day, answering the safety questions again with no warning sign lifts an urgent hold. The same day never does. Sign-off sheet: `docs/rehab/self-clear-protocol.md`.
  - Scan tick-list rules: they only make a programme more cautious, and the screen says they are a draft.
  - Depth food portions: the switch is on, but a person's portion changes only after their own weighed meals show depth is closer.
- Deep analysis (SAM 3D Body + OpenSim on Modal) is live; enter the test key in Settings → Deep analysis key.
- Still off: nothing that is a feature. The older single-video server (`server/body3d`) is not deployed; Deep analysis covers it.
- Tests: 514/514 unit; rehab, scan, food and Studio browser files pass. One camera-timing check in e2e times out when the machine is busy and passes on rerun.
