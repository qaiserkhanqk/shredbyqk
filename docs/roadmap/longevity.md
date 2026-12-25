# Longevity (five-star roadmap, batch 4)

25 December 2026. Benchmarks: Function Health and InsideTracker, from the comparison already in
`docs/founder/2026-12-23/competitor-matrix.csv` and `docs/audit/2026-12-22/build2-longevity.md` (public information).
No score is given: a department is "built out" when every gap code can close is closed and tested.

**Status: eight of the nine gaps are built, tested and merged into `claude/five-star` (25 Dec 2026, cache v334). Marker notes wait for a clinician. Not pushed, not on a phone.** Not built: item 1, showing the marker notes. Re-reading the code showed it needs a clinician first: the notes
file is held off the phone on purpose by a test. Details in sections 3 to 6. Four new switches, all off.**

## 1. What is already there (read from the code on 25 Dec)

| Area | What the code holds | Where |
|---|---|---|
| Bringing a report in | Photo, PDF, pasted text or typed. Each row is confirmed by the member before it is saved. A raw DNA file is refused | `js/bloodread.js`, `js/bloodimport.js`, `js/blood-upload-guard.js` |
| Markers | 70 markers in 11 groups, unit conversion, urgent and "review" lines, one safety banner | `js/bloods.js`, `js/bloodalerts-ui.js` |
| Trend | Direction and a chart against the lab's own range | `js/bloodsplan.js`, `js/bloodchart.js` |
| Context | Four questions about the sample (fasting and so on), and condition guards | `js/bloods-context.js`, `js/bloods-guards.js` |
| A plan from the report | Four levers, shown as information only until a clinician signs the rules | `js/bloods-report-plan.js`, `js/bloods-rules.js` |
| Reports | A report per sample and a one-page summary for the doctor | `js/bloodreport.js`, `js/doctor-summary.js` |
| Biological Age | With holds when data is missing, history, and "ask your lab for" | `js/lg-core.js`, `js/lg-model.js`, `js/bio-ask.js` |
| Other results | Fitness Age, Metabolic Health (five checks), Recovery Health, grip strength beside published ranges | `js/lg-core.js`, `js/fitnessage.js`, `js/grip-norms.js` |
| Body shape | Waist to height (no BMI shown to the member) | `js/whtr.js` |
| Genes | A guide and an encrypted private note; no trait reading | `js/genes.js` |
| Other | Hormone strips, organ-linked results, camera pulse | `js/hormones.js`, `js/organs.js`, `js/vitals.js` |

## 2. Against Function Health and InsideTracker

| Feature | Function Health | InsideTracker | Shred |
|---|---|---|---|
| Upload a past report and confirm before saving | has | has | has |
| A plain note for each marker | has | has | **partly**: 70 notes are written; not shown, waiting for a clinician's review (section 5) |
| Trend per marker | has | has | has |
| A blood-based age | has | has | has |
| What moved the age between two tests | not verified | has | built, switch `bioChange` (off) |
| A reviewed plan from the results | has | has | partly: built, waiting for a clinician |
| History for fitness, blood pressure and metabolic results | not verified | partly | built: every save is kept; shown with switch `lgEarlier` (off) |
| Download of your own results | not verified | not verified | PDF, and a spreadsheet file with switch `bloodCsv` (off) |
| Ordering a blood test | has | has | missing: needs a lab partner |

## 3. What was built (25 Dec 2026)

The audit's nine items, in its order. "Switch" means a default-off switch in `js/launch-flags.js`
(how to turn each on or back off: `docs/launch/flags.md`).

| # | Item | Result | Switch | Where |
|---|---|---|---|---|
| 1 | Show the marker notes | **Not built.** See section 5 | none | `js/bloods-notes.js` (helpers only, not on the phone) |
| 2 | Keep history for Fitness Age, blood pressure and Metabolic Health | Built. Every save is kept as one dated row. "Earlier results" lists them, newest first, with no comparison | `lgEarlier` (the list). Keeping the rows has no switch, so nothing is lost while it is off | `js/lg-core.js` (`keepDated`, `fitRow`, `bpRow`, `metRow`), `js/lg-ui.js` |
| 3 | Biological Age: what changed | Built. Names which of the nine results pushed the estimate up or down between two tests, biggest first, and says if the member was older. No new number | `bioChange` | `js/lg-core.js` (`bioChange`), `js/lg-model.js`, `js/lg-ui.js` |
| 4 | Correct a sample date | Built. "Wrong sample date?" on an open report moves that one sample; the earlier date is kept as history; a future date is refused | `sampleDateFix` | `js/bloodreport-ui.js` |
| 5 | Under-18s on the blood screens | Built **first**. A member known to be under 18 sees a notice and their saved numbers (name, value, date only), on the Bloods page and the Studio blood page. No adult range, band, plan idea, supplement card, trend, report, body map, reminder or way to add; sign-up skips the optional blood step; meals are not re-ordered from a result; nothing read from a result goes to a coach. Unchanged for them: the urgent alert, the urgent record that closes exercise, any training hold (Home and the workout still say "see your doctor, no increase"), and the "I've seen a doctor" step | **none: a safety gate, always on** | `js/bloods-age.js`, `js/bloods-ui.js`, `js/bloodsplan-ui.js`, `js/bloodsplan.js`, `js/studio-health.js`, `js/biology.js`, `js/app.js` |
| 6 | Muhammad said "DNA coming soon" | Fixed. He now says what the live Genes screen does (a guide, a private note for adults, no DNA file read, nothing changes the plan). "What the brain uses" no longer lists DNA as coming soon | none (a correction) | `js/muhammad-knowledge.js`, `js/brain-signals.js` |
| 7 | One Fitness Age record instead of two | Built. An empty Longevity form starts from the Fitness estimate screen's latest measurements (age, waist, resting pulse, from the last 30 days) and says so. A saved form that is older offers them with one tap. Nothing is saved until Save. One direction only | none (an improvement to an existing form) | `js/lg-ui.js` (`fitOffer`) |
| 8 | A spreadsheet file of confirmed blood results | Built. A CSV made on the phone: confirmed results and the lab's own ranges, no reading of any result. Nothing is uploaded | `bloodCsv` | `js/bloods-csv.js`, `js/bloods-ui.js` |
| 9 | One rule for "steady" | Built. One constant, `SAME_SHARE` = 5% [J], read by every blood screen. Before, arrows used 2% and trends 5% | none (a consistency fix) | `js/bloods.js` (`sameAs`, `moveDir`) and five readers |

### What a member sees differently today, with every switch off

- Under 18: the notice on the Bloods page instead of adult readings (item 5).
- The Longevity Fitness Age form may arrive filled in from the Fitness estimate screen, with a line saying so (item 7).
- An arrow beside a blood result now says "about the same" for a move of up to 5% (it was 2%), the same line as
  "How your results are moving" (item 9).
- Muhammad's answer about DNA and genes (item 6), and the wording fixes below.

### Wording faults fixed

| Was | Now | File |
|---|---|---|
| "Supplements support a good diet; they help top up, they don't treat anything." | "Supplements support a good diet. They top up what food leaves short; they are not a medicine." | `js/bloodsplan-ui.js` |
| "Treatment for blood pressure counts in this method…" | "Taking medicine for blood pressure counts in this method…" | `js/lg-ui.js` |
| "Treat this as a guide." | "Use this as a guide." | `js/vitals.js` |
| "a strong heart. Lower resting rates go with longer lives." and "Cardio brings it down." | A plain description of the rate, the published link, "not a forecast for you", and for a high rate "mention it to your doctor" | `js/fitnessage.js` |
| "(regular cardio does this)" | "(regular cardio often does this over months)" | `js/fitnessage.js` |

### Numbers and their labels

**[P]** published and opened in PubMed on 25 Dec 2026 · **[J]** our judgement · **[Q]** QK's rule. Each label is also in the
code comment beside the number.

| Number | Label | Note |
|---|---|---|
| `SAME_SHARE` 5% (`js/bloods.js`): "about the same" and "steady" | [J] | The idea is published: Fraser CG, Reference change values, Clin Chem Lab Med 2011;50(5):807-12, PMID 21958344, [doi:10.1515/CCLM.2011.733](https://doi.org/10.1515/CCLM.2011.733). The paper gives a method per test, not one percentage, so 5% for every test is ours. A clinician should set it per test |
| Resting pulse: "each 10 beats higher, about 9% higher mortality" (`js/fitnessage.js`) | [P] | Zhang D, Shen X, Qi X. CMAJ 2016;188(3):E53-E63, PMID 26598376, [doi:10.1503/cmaj.150535](https://doi.org/10.1503/cmaj.150535): relative risk 1.09 per 10 beats a minute, 46 cohort studies |
| Resting pulse wording lines at 60 and 75 (`js/fitnessage.js`) | [J] | They choose the tone of the sentence only. The paper's own groups were under 60, 60 to 80 and over 80 |
| `RETEST_DAYS` 30 (`js/fitnessage.js`) | [Q] | QK's coaching choice for how often to re-estimate |
| `LAPSE_DAYS` 14 (`js/fitnessage.js`) | [J] | When to ask "has anything changed?" |
| Push-up groups and "96%"; sit-and-rise bands and "21%" (`js/fitnessage.js`) | cited, **not re-opened** | Yang 2019 and Brito 2012 as recorded in SCIENCE.md. The DOIs were not opened on 25 Dec; the comment says so |
| `RETEST_WEEKS` 10 (`js/bloods-rules.js`) | [J] | When a repeat is worth raising with a clinician, who decides |
| `HOLD_DAYS` 7 (`js/bloods-rules.js`) | [J] | A cautious hold after an urgent result; it stays until the member says a doctor has seen it |
| `NUDGE` 7, 7, 28 days and 10:00 (`js/bloods-rules.js`) | [Q] | QK's reminder rule of 10 Dec 2026. Reminder timing only |
| `STALE_DAYS` 365 (`js/bloodsplan.js`) | [J] | Only ever stops a suggestion; urgent results are exempt |
| `FOLLOW_UP_DAYS` 30 (`js/bloodread.js`) | [Q] | QK: "follow up after one month" |
| `WINDOW` in `js/hormones.js`: 0 to 2 days after a positive strip, a 0.2 °C rise for 3 days over the 6 before, days 3 to 12; and the 40-day look-back | [J] | No source was opened and recorded for any of them. They shape an optional estimate the member switches on |
| `pushupTarget` (`js/longevity.js`): 40 falling to 15 for men, about 60% for women | [J] | Scales a score. Not a norm |
| `LG_HISTORY_MAX` 60 (`js/lg-core.js`) | [J] | A storage bound only |
| 30 days in `fitOffer` (`js/lg-ui.js`) | [J] | The same window as the waist offer |
| 18 on the blood screens (`js/bloods-age.js`) | [J] | The app's adult line (owner decision, 9 Dec 2026). Not a clinical cut-off |

## 4. Tested (25 Dec 2026, on this branch)

Unit tests are software arithmetic and screen text. They do not show that any result is clinically right.

**New unit tests (all registered in `test:unit` in `package.json`):**

| File | Checks | Result | What it covers |
|---|---|---|---|
| `tests/bloods-age.test.mjs` | 28 | 28 pass, 0 fail | Item 5: who counts as under 18; the notice; safety unchanged; no adult plan idea; the wiring on each screen; no switch |
| `tests/lg-history.test.mjs` | 38 | 38 pass, 0 fail | Items 2, 3 and 7: the dated rows, the saves on the two forms, "Earlier results", "What changed" against the equation, the Fitness Age offer |
| `tests/bloods-csv.test.mjs` | 16 | 16 pass, 0 fail | Item 8: what is in the file and what is left out; CSV rules; no network; the switch |
| `tests/bloods-datefix.test.mjs` | 9 | 9 pass, 0 fail | Item 4: only that sample moves; history kept; refusals; an urgent result stays urgent; the switch |
| `tests/bloods-same.test.mjs` | 15 | 15 pass, 0 fail | Item 9: every reader gives the same word for a 3% and a 10% move; no second line left |
| `tests/lg-wording.test.mjs` | 23 | 23 pass, 0 fail | Item 6, the wording faults and the labels in the table above |

**Existing tests changed, each with a dated note and nothing removed:**
`tests/privacy-payloads.test.mjs` (the new dated rows are seeded too, so the same check proves they never reach a
payload; 52 pass). `tests/muhammad/questions.jsonl` and `tools/muhammad-gen-questions.mjs`: the expected answer to
"is DNA here yet" changed from "coming soon" to the live Genes screen, in 88 rows. 86 of the 88 pass; the two misses
spell it "gnes" and were routed to the app tour before this change as well.

**Related unit tests on the final code: 166 files run, 165 pass, 1 fails.** That is every unit test whose name relates to
bloods, longevity, lg, fitness age, vitals, bio, Muhammad, brain, twin, store and the launch switches, plus privacy,
genes, supplements, family, decisions, Studio, the service-worker list, the Urdu address check and the syntax check
(735 files parse). Among them: `lg-core` 133, `lg-privacy` 59, `launch-flags` 28, `bloodsplan` 90, `bloodreport` 46,
`bloods-trend` 40, `daybrain` 135, `studio-health` 67, `tw-bloods-urgent` 28, `tw-bp` 21, `twin` 47, `store-recover` 30,
`muhammad-5k`, `muhammad-crisis`, `muhammad-offline`, `urdu-address`, `sw`: all pass.

The one failure is not from this branch: `tests/master12-f-food.test.mjs`, 31 pass and 1 "GAP" (F30: the repository
carries no licence or written permission for the INDB recipes). It needs a document, not code.

The whole unit suite (722 files in `test:unit`) was **not** run: the machine was at a load of 40 to 85 from other sessions' tests
all evening, and the syntax check alone took 41 minutes.

**Browser tests:**

| File | Result | Note |
|---|---|---|
| `tests/lg-buildout-ui.cjs` (new, in `test:e2e`) | **41 pass, 0 fail** in one full run | Switches off: nothing new on any screen. Switches on: "What changed", the Fitness Age offer, the three earlier lists, the spreadsheet file (downloaded and read back; no request left the page), "Wrong sample date?" (a future date refused; only that sample moved). Under 18: the notice on the Bloods page and the Studio blood page, saved numbers, the urgent alert, the hold and "I've seen a doctor", Home, and the same with every switch off |
| `tests/lg-four-ui.cjs` | 31 pass, 0 fail | The four results, unchanged |
| `tests/bloodsplan-ui.cjs` | 68 pass, 0 fail | The blood plan on Home, the workout and the Bloods page, unchanged for adults |
| `tests/studio-health-ui.cjs` | **did not run**: two attempts, both stopped at the first page load (30-second limit) with the machine at a load of about 42 | A load failure, not a failed check. The Studio blood page is covered for an adult and for an under-18 by two checks in `lg-buildout-ui.cjs`; the rest of that file should be re-run on a quiet machine |

Three earlier attempts at `lg-buildout-ui.cjs` stopped at a page load for the same reason (load 43 to 50), after 36, 4 and
26 checks had passed. Two real faults were found and fixed in the test itself on the way, not in the app: a closed fold
and a card folded under "More for today" give no visible text, so those checks now open the fold or read the card's own
text. No check was removed or loosened. The rest of the browser suite (about 185 files) was not run.

**Not verified:** nothing was run on a phone. The CSV download was checked in desktop Chromium only; saving a file from
the iPhone app shell was not tried (the existing PDF download uses the same step). The Urdu was checked mechanically
("aap", no "tum"), not read by a native speaker. No clinician has seen any of this.


## 5. Still missing

1. **Marker notes on screen (audit item 1).** Not built, on purpose. `js/bloods-notes.js` is one of three files a test
   keeps off the phone (`tests/sw.test.mjs`, `NOT_SHIPPED`; female brief, 23 Dec 2026), and the same test fails if any
   app file imports it. Its own header says the wording is our judgement, waiting for clinical review. Putting it on
   the phone, even behind an off switch, would mean removing that guard, so it was left alone. What is ready: three
   small text helpers in that file (`noteFor`, `noteHTML`, `noteLine`), which nothing uses. When a named clinician has
   reviewed the 70 notes and QK says so, the steps are: take `bloods-notes.js` out of `NOT_SHIPPED` with a dated note,
   add it to `sw.js`, add a `bloodNotes` switch, and call `noteHTML(id)` in `detailHTML` and `histHTML` in
   `js/bloods-ui.js` and `noteLine(id)` in `reportModel` in `js/bloodreport.js`. About an hour of work plus tests.
2. **Age unknown.** The under-18 gate acts when the member is known to be under 18. A member with no age on file keeps
   the adult screen. Sign-up asks every member's age, so this should be rare; it is QK's call whether to gate it too.
3. **Under 18, edges left as they were:** "Your picture" still lists "Blood tests" as something to add (tapping it opens
   the notice); Metabolic Health, Biological Age and Fitness Age already refuse under 18 or under 20 in their own code.
   On Home, the "see your doctor, no increase in training" card can sit under "More for today" when another card has
   the one slot on the first screen, exactly as the adult blood card can. The blood safety banner is not in that
   folding list and stays on the first screen.
4. **Per-test "about the same" lines.** One 5% line for every test is a judgement. A clinician's table per test is owed.
5. **Unit tests for** `js/bloods-signup.js`, `js/bloodreport-ui.js`, `js/hormones-ui.js` and `js/bloodsplan-ui.js`
   (browser tests only). Not part of this round.
6. **Urdu.** None of the Longevity screens is translated; the new text is English only (Muhammad's Roman Urdu answer is
   updated).
7. **Ordering a blood test** from the app: needs a lab partner.

## 6. Needs QK

- **Switch on, or not:** `lgEarlier`, `bioChange`, `sampleDateFix`, `bloodCsv`. All four are built, tested and off.
- **Marker notes:** a clinician to review the 70 notes, then your word to show them (section 5, item 1).
- **Age unknown on the blood screens:** treat as adult (today) or show the under-18 notice until an age is entered?
- **A doctor's signature** on the 17 blood rules and 8 guards. Until then the plan from a report is information only.
- **A biochemist's check** of the typical ranges and urgent limits, and a per-test "about the same" table.
- **A clinician's look** at the ovulation-estimate numbers in `js/hormones.js` (all labelled as our judgement).
- **Real lab reports** (with consent) to measure how well reports are read and how often Biological Age can be worked out.
- **A lab partner** in Pakistan or the UAE, if members are to order tests from the app.
- **Genetics**: a partner, a legal check and a geneticist's review of the wording.
- **An Urdu reader** for the Longevity screens.
- **A decision**: may Longevity results appear in the weekly report or reach the coach? Today they are kept private
  by a test (`tests/lg-privacy.test.mjs`).
- **For the integrator:** `sw.js` lists two new files (`js/bloods-age.js`, `js/bloods-csv.js`); the cache number was
  left at v333 and needs its usual bump at merge. `tests/muhammad/questions.jsonl` changed in 88 rows (the expected
  answer to "is DNA here yet").
