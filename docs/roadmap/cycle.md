# Menstrual cycle: build-out (five-star roadmap, batch 1)

Written 22 December 2026 on branch `claude/5s-cycle` (base: `claude/five-star` c9d523fe). Benchmarks: Clue and Flo for
tracking. Natural Cycles is a regulated contraceptive device; nothing here moves Shred towards that.

**Status: built out as far as code alone can go, and tested. Not scored.** A score needs real users and a
women's-health clinician (see "Needs QK").

Labels: **[J]** = a judgement with no published source · **[S]** = checked on simulated cycles only.

## 1. What already existed (audit of `js/cycle/*`, read from the code and its tests)

| Area | What the code does |
|---|---|
| Storage and privacy | Encrypted store on the phone only (`store.js`: IndexedDB, AES key kept on the device, no account, no sync). Export to a plain file and delete-all with key destruction. Consent before anything is saved; each symptom category is its own opt-in. Home card has a hide switch. |
| Logging | Period start/end for any past date, edit and delete; spotting and "no bleeding"; flow (5 levels); two "does it get in the way" answers; 10+ optional symptom categories; a daily 0–10 impact answer; unwell/travel notes. Blank days stay unknown. |
| Next-period estimate | A **range**, never one date (`predict.js`): last start + her median length, the range sized from her own variation and calibrated on real Marquette cycles (about 8 in 10 held-out starts inside). States: no estimate yet / early / estimate / variable (wider) / too variable (no range) / stale / paused (pregnancy). No 28-day default. The range narrows as days pass, and "later than your recent cycles" replaces it afterwards. |
| Irregular, missed and short histories | A gap about twice her usual length raises "did you miss logging a period?" (`checkins.js`); marked gaps are left out of the estimate; unusual lengths wait for her to confirm. One logged period gives no estimate by design. |
| Worth raising with a doctor | `doctorchecks.js`: cycles outside 24–38 days, variation over 9 days, periods over 8 days (FIGO 2018), no period for 90 days (ACOG Committee Opinion 651), heavy-bleeding impact (NICE NG88). Neutral wording, paused in pregnancy, after a birth and on hormonal contraception. Marked in code as awaiting clinician review. |
| Doctor summary | `summary.js`: plain-figures summary for 3/6/12 months, print or download. |
| Other | Reminders with neutral lock-screen text; phase education; premenstrual pattern prompts; pregnancy and midlife modes; comfort suggestions; "Your cycle" answers (contraception, situation) that pause what should be paused; links to training (energy days), sleep and skin. |
| Fertility-adjacent content that already exists | Ovulation-test (LH) logging, a "Likely ovulation window" line built from a positive LH strip (`js/hormones.js`), ovulation evidence tiers (`evidence.js`) and a temperature-adjusted estimate. **Not touched and not extended in this work.** See "Needs QK": this is the main regulatory question in the department. |

## 2. Compared with Clue and Flo

From their public feature sets as known to the author up to mid-2026; **not re-checked online in this session**, and
no accounts were opened. Confirm against the live apps with `docs/competitor-test-script.md` before quoting this.

| Feature | Clue / Flo | Shred before | Shred now |
|---|---|---|---|
| Period, flow and symptom logging | Yes | Has | Has |
| Next-period prediction shown with its uncertainty | Flo: a date and countdown; Clue: a predicted span | **Has, stronger**: a range with its limits stated | Has |
| Month calendar with logged and predicted days | Yes, the main screen in both | **Missing** | **Built**: calendar with the estimate as a window |
| Tap a day to see or change it | Yes | Partly (date field only) | **Built** |
| Predictions for later cycles | Yes, several months | **Missing** | **Built, off by default [J][S]**: two periods ahead, as widening windows |
| Cycle history figures and chart | Yes (Clue "Analysis", Flo cycle history) | Partly (list of lengths; figures only inside the doctor summary) | **Built**: "Your cycles at a glance" |
| Symptom history by cycle | Yes | Partly (text per cycle) | **Built**: stronger-answer days per cycle, per category |
| Irregular cycles handled honestly | Predict anyway; notices vary | Has (wider range, or no range) | Has |
| Forgotten-log detection | Not known to ask | Has | Has (measured in section 4) |
| "Worth raising with a doctor" flags with sources | Flo: health-assistant content; Clue: some notices | Has | Has (unchanged) |
| Summary for a doctor | Flo: report; Clue: export | Has | Has |
| Reminders | Yes | Has (no "period expected soon" reminder) | Unchanged: see "Still missing" |
| Data kept only on the phone, encrypted, no account | No (both use accounts and their servers; Flo offers an anonymous mode) | **Has, stronger** | Has |
| Getting history back on a new phone | Yes, through the account | **Missing**: a lost phone lost everything | **Built**: restore from her own export file, on the phone |
| Export and delete | Yes | Has | Has |
| Fertile window and ovulation day | Both show them | Deliberately limited (LH logging, see above) | **Not added, not extended** |
| Pregnancy and perimenopause modes | Yes | Has | Has |
| Partner sharing, community, articles, chat assistant | Flo yes; Clue partly | Missing | Missing (not code-only; see below) |

## 3. What was built

All logic is in new `js/cycle/` modules; `js/app.js` and `index.html` were **not changed**.

1. **Month calendar** (`calendar.js`, drawn by `overview-ui.js`). Monday-first month grid on the Cycle screen, above the
   log form. Shows what she logged (period days, first day marked, spotting, a dot for other entries) and the app's
   existing next-period estimate as a shaded **window of days**, from today onwards only. Tap a day for what was logged;
   "Log or change this day" loads that date into the existing form. A blank day is unknown; days after the first day of
   a period with no logged end stay blank. No fertile window, ovulation day or phase is drawn, and a unit test forbids
   that wording. Hidden whenever the Cycle screen itself hides the estimate (paused, or her "Your cycle" answers).
   Marks do not rely on colour alone; every day is a 44px button with a spoken label.
2. **Your cycles at a glance** (`glance.js`). Her own figures for 6 or 12 months: number of cycles, typical, shortest,
   longest, the difference, period length, one bar per cycle (gaps left out of the figures are hatched and say "not
   counted"), and a symptom history: for flow and each category she switched on, the cycle days with a stronger answer
   in each of her last six cycles. Nothing is estimated or interpreted. One line of context quotes the FIGO 2018 limits
   **from the same constants and source list the existing doctor checks use** (Munro et al., "The two FIGO systems for
   normal and abnormal uterine bleeding symptoms and classification of causes of abnormal uterine bleeding in the
   reproductive years: 2018 revisions", Int J Gynaecol Obstet 2018); it carries no verdict and is hidden when the
   doctor checks are paused and in perimenopause. No new threshold was introduced.
3. **Restore from her own export** (`restore.js`). Settings → "Restore from an exported file", offered only while the
   tracker is empty. The file is read on the phone; nothing is uploaded. Every record is re-entered through the same
   model functions her taps use, so invalid, overlapping and future-dated entries are dropped and counted. Consent, the
   owner id, opt-ins and entry history are never taken from the file. Her contraception and situation answers do come
   across, because they pause estimates and checks. Reminders, wearable nights, ovulation-test results, pregnancy-mode
   records and comfort records are not restored, and the screen says so. This adds no new export, sync or log.
4. **Plan-ahead windows** (`ahead.js`, switch `planAhead`, **off by default**). Rough windows for the period after
   next and the one after, each wider than the last, shown under the calendar with their limits. The widening rule is
   **[J]**: derived from the existing calibrated range, checked on simulated cycles only (section 4), where it holds
   for steady cycles and **fails for cycles whose length is drifting**. That is why it is off.
5. **Window simulation** (`tools/cycle-window-sim.mjs`), section 4.

One existing test was changed, with a dated comment: `tests/cycle.test.mjs` asserted "16 flags, all on except
tracking" (QK's 18 Dec decision). There are now 17; the 16 that existed are still asserted on, and `planAhead` is
asserted off.

## 4. Simulation: how often does the real start fall inside the window?

**Software evidence only.** These are invented women generated by a seeded random-number routine, not real cycles; the
numbers show that the code behaves as designed and where it is weak. They are not evidence of real-world performance
and must not be quoted as such. Run: `node tools/cycle-window-sim.mjs` (seed 20261222, 200 women per group, up to 18
cycles, 1.2 seconds; `tests/cycle-window-sim.test.mjs` pins every figure below). The estimate is the one made the day
after each logged start, scored against the true next start. "Same as last cycle" is the naive baseline.

| Group | Checks | No date given | Real start inside the window | Window width (days) | App: average miss (days) | Baseline: average miss | App within ±2 days | Baseline within ±2 days |
|---|---|---|---|---|---|---|---|---|
| Regular | 3400 | 0% | 88.5% | 6.87 | 1.73 | 2.11 | 75.7% | 66.8% |
| Irregular | 3400 | 16.3% | **57.8%** | 11.48 | 5.68 | 6.7 | 27.9% | 23.8% |
| Forgotten log, never answers the question | 3119 | **30.4%** | 88.6% | 7.05 | 1.73 | 2.19 | 75.7% | 68.1% |
| Forgotten log, answers the question | 3119 | 7.9% | 88.8% | 6.93 | 1.69 | 3.79 | 76.8% | 64.6% |
| Short history (1–3 cycles) | 600 | 0% | 91.7% | 7.9 | 1.75 | 2 | 74.3% | 66.7% |
| Changing length | 3400 | 0% | 81.1% | 7.18 | 2.11 | 2.19 | 66.9% | 63.7% |

Plan-ahead windows (switch off by default):

| Group | Period after next: inside | width (days) | One after that: inside | width (days) |
|---|---|---|---|---|
| Regular | 86.6% | 9.94 | 86.1% | 12.87 |
| Irregular | 59.7% | 17.89 | 56.9% | 23.4 |
| Forgotten log, never answers | 86.3% | 10.13 | 86.2% | 13.09 |
| Forgotten log, answers | 86.9% | 10.04 | 86.5% | 12.96 |
| Short history | none shown (needs 3 cycles) | | | |
| Changing length | **69.3%** | 10.46 | **59.5%** | 13.6 |

"Did you miss logging a period?": of 235 gaps that really hid a missed period, the app asked about 65.5% (73.6% when
she answers, because answering repairs her history). Every question asked in those groups was right. In the irregular
group it asked 75 times when nothing had been missed (0 right): a cost of asking, and one tap to dismiss.

What the numbers say, plainly:
- For steady cycles the window holds about as often as the wording on the screen says (about 8 in 10), and the app's
  date is closer than "same as last cycle" in every group.
- **Irregular cycles: the window holds under 6 times in 10**, well below that wording, and 1 in 6 checks gives no
  range at all. The screen already says the range is wider and less certain for variable cycles, but "about 8 in 10"
  is quoted from a group with fairly regular cycles; a clinician and QK should decide whether that sentence should be
  dropped for the "variable" state. Not changed here: it is existing, calibrated wording.
- A woman who forgets a log and never answers the question gets no date 3 times in 10 until her history recovers.
- The advantage over the baseline is modest for a drifting cycle length (2.11 v 2.19 days).
- Plan-ahead is not good enough for drifting cycles. Do not switch it on by default on this evidence.

The competitor-script scenarios through the app's own code (dates relative to today): S1 regular: a 7-day range,
labelled early (2 cycles). S2 late: "later than your recent cycles", no new date, no cause named. S3 forgotten log: no
range, the missed-log question is asked. S4 short and irregular: a 19-day range, labelled variable, with two doctor-check
notes. S5 one period: no estimate.

## 5. Tests

Unit (`NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/<file>`), all registered in
`package.json` `test:unit`:

| New file | Checks | Result |
|---|---|---|
| `tests/cycle-calendar.test.mjs` | 51 | pass |
| `tests/cycle-glance.test.mjs` | 43 | pass |
| `tests/cycle-restore.test.mjs` | 49 | pass |
| `tests/cycle-ahead.test.mjs` | 39 | pass |
| `tests/cycle-window-sim.test.mjs` | 24 | pass |

Existing cycle unit tests: all 28 files (`tests/cycle*.test.mjs`) pass, after the one dated change above; `tests/hormones.test.mjs` (40) also passes. `tests/syntax.test.mjs` (575 files parse), `tests/owner-inventory.test.mjs`
(9 pass; no new saved key or storage name was added), `tests/lg-privacy.test.mjs` (50 pass), `tests/sw.test.mjs` (pass;
the five new files are in the precache list; the CACHE version was not changed).

Browser (through the shared `run-browser.sh` lock, Asia/Dubai): new `tests/cycle-ui-overview.cjs`, 36 checks, pass
(registered in `test:e2e`). Existing cycle browser tests: all 15 files (`tests/cycle-ui-*.cjs`) pass, 180 checks, 0 failures. `docs/screenshots` was not changed by the runs.

## 6. Still missing

Could be built in code later:
- A "your period may start in the next few days" reminder (the reminder kinds are all logging prompts). Needs careful
  lock-screen wording; left out rather than rushed.
- Restore that merges into an existing log, and restore of reminders.
- A calendar of several months on one screen, and logging by tapping straight on the calendar.
- Urdu for the new cards (the Cycle screen is English today; when translated, address is "aap").

Cannot be closed by code alone:
- Any measurement on real women: prediction quality, whether the calendar and glance are understood, whether the
  missed-log question annoys women with irregular cycles.
- Clinician-reviewed content (articles, the health assistant Flo has), partner sharing (needs accounts and a privacy
  review), a community.
- Account-based backup. Not recommended: keeping records only on the phone is the department's main advantage.

## 7. Needs QK

1. **Regulatory, most important: existing ovulation content.** The app already shows "Likely ovulation window" from a
   positive LH strip, ovulation evidence tiers and a temperature-adjusted estimate (`js/hormones.js`,
   `js/cycle/evidence.js`, `adjust.js`). They carry "not contraception" wording, but ovulation and fertile-window
   outputs are what regulators look at for a fertility-awareness device claim. Nothing was added to them here. Ask the
   regulatory adviser whether they stay as they are, move behind a research switch, or come out before any UAE or FDA
   submission for other parts of the app.
2. **Could be read as a medical-device function (flagged so no claim is made by accident):**
   - the "worth raising with a doctor" checks (existing) and the new line in "at a glance" that sets her figures beside
     the FIGO 2018 limits. Both are information with a named source and no verdict, but comparing a person's data with
     clinical limits can be read as screening;
   - the next-period estimate on the calendar and the plan-ahead windows. Period estimates are usual in wellness apps;
     the wording must stay "estimate" and must never be offered for contraception or conception timing. Marketing must
     not describe the calendar as fertility or ovulation tracking.
3. **A women's-health clinician** (gynaecologist or GP with the interest) to review: the doctor-check thresholds and
   wording (still marked awaiting review in code), the context line in "at a glance", the calendar notes, and whether
   "about 8 in 10" should show for variable cycles given section 4.
4. **Decide on `planAhead`**: it stays off unless you say otherwise. Every other switch follows your 18 Dec decision.
5. **Real users**: a small test group (regular, irregular, on contraception, perimenopause) to use the calendar, the
   glance card and restore on a real phone. Restore was tested in a desktop browser, not in the iPhone app's file
   picker.
6. **Competitor check**: run `docs/competitor-test-script.md` on Clue and Flo to confirm the table in section 2.
7. **The prototype banner** on the Cycle screen ("Estimates are not clinically validated. Use demo data…") is still
   shown. Decide when it goes; that needs items 1–3 first.
