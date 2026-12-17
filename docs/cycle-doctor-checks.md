# Flow logging and "worth talking to a doctor" checks

**Date:** 2026-11-29. **Code:** `js/cycle/doctorchecks.js` (`doctor-checks-0.1.0`), `js/cycle/model.js` (flow and impact fields), `js/cycle/summary.js`, `js/cycle/ui.js`. **Spec:** `docs/research/cycle-audit-2026-11-29.md`. **Tests:** `tests/cycle-doctorchecks.test.mjs`, `tests/cycle-ui-flow.cjs`.

**Status: built and tested on synthetic data. Not reviewed by a clinician. Every number and sentence below is for the gynaecologists to confirm or change.**

## What she can log

| Field | Values | Consent | Why |
|---|---|---|---|
| `flow` | light, medium, heavy, very heavy | core (period logging) | Audit gap 2. Her own judgement; no volume is measured. |
| `flowImpact` | yes, no | core | "Does your bleeding get in the way of your day?" NICE NG88 defines heavy bleeding by its effect on her life. |
| `painImpact` | yes, no | Pain category on | "Did pain stop you doing your usual things?" NICE NG73 uses impact, not severity. Deleted when Pain logs are deleted. |

All three are day entries in the encrypted store, with the same entry time, source, history, export and delete as other day entries. They are not symptom categories, so pattern, premenstrual and forecast code never read them.

## The checks

Look-back: 183 days. "Usable" cycles follow the existing rule (both starts logged, no missed log marked, 15–90 days or confirmed).

| ID | Shown when | What she reads (example) | Source |
|---|---|---|---|
| `cycleLength` | 2+ usable cycles under 24 or over 38 days | "Of your last 4 cycles, 3 shorter than 24 days (21, 22 and 23). Most cycles are between 24 and 38 days." | FIGO 2018, doi 10.1002/ijgo.12666 |
| `variation` | 3+ usable cycles; longest minus shortest over 9 days | "Your last 3 cycles were between 25 and 36 days long, a difference of 11 days. A difference of up to about 9 days is usual." | FIGO 2018 |
| `noPeriod` | 90+ days since her last logged start | "No period has been logged for 95 days (your last logged start was 17 Aug). If you have had a period since, log it and this goes away." | ACOG CO 651; StatPearls NBK431055 |
| `longPeriods` | 2+ periods with a logged end longer than 8 days | "2 of your periods in the last 6 months lasted longer than 8 days (9 and 10 days)." | FIGO 2018 |
| `spotting` | spotting days outside a logged period in 2+ cycles | "You logged spotting between periods in 2 cycles in the last 6 months (3 days in total)." | Apple cycle deviation checks |
| `heavyFlow` | heavy or very heavy flow with "in the way: yes" on the same day, in 2+ cycles | "In 2 cycles in the last 6 months, you logged heavy or very heavy bleeding that got in the way of your day (3 days in total)." | NICE NG88 |
| `painImpact` | "pain stopped usual things: yes" in 2+ cycles | "In 2 cycles in the last 6 months, you logged pain that stopped you doing your usual things (2 days in total)." | NICE NG73 |

Every check is titled "This is worth talking to a doctor about". The card adds: these come only from her logs, are not a diagnosis, often have a simple explanation, and the doctor summary lists the same figures. It also carries one urgent line (soaking a pad or tampon every hour, feeling faint or dizzy, severe pain that doesn't ease).

**Never said:** a condition name, "diagnose", "treat" or "cure". The unit and browser tests check this.

## When checks are off

| Situation | Effect |
|---|---|
| Pregnant (situation or pregnancy mode) | All paused |
| Recently gave birth or breastfeeding (situation or postpartum mode) | All paused |
| Hormonal contraception | All paused |
| Perimenopause or menopause | `cycleLength`, `variation`, `noPeriod` off; the others stay on |
| After a pregnancy | Only logs since it ended; `noPeriod` waits for a period logged since |

## Overdue next step (audit gap 6)

- Later than her range, under 90 days: "Periods are sometimes late. If there's a chance you could be pregnant, a home pregnancy test can tell you. If your period still hasn't come by [date] (3 months after your last one), talk to a doctor. This app can't tell whether you are pregnant."
- 90 days or more: "It has been N days since your last logged period. If there's a chance you could be pregnant, a home pregnancy test can tell you. If not, this is worth talking to a doctor about. This app can't tell whether you are pregnant."
- Not shown in pregnancy or postpartum. At 90 days it is not shown with hormonal contraception or in perimenopause.

## Choices for the gynaecologists (audit section 8)

1. **24–38 days (FIGO) or 21–35 days (PCOS guideline).** FIGO was used because it is the audit's first-listed limit and the general adult standard. One constant changes it.
2. **"2 or more" for every repeated check,** and a 6-month look-back. Apple uses similar counts; FIGO describes patterns over 6 months.
3. **Variation over 9 days,** the top of FIGO's 7–9. Apple alerts only at 17.
4. **90 days without a period,** for everyone not in a paused situation. The 6-month rule for people with irregular cycles is not used.
5. **Heavy flow needs both** a heavy or very heavy day **and** "in the way: yes" on that day. NICE NG88 would also support counting "in the way: yes" at any flow level.
6. **Exclusions:** whether perimenopause should pause everything, and whether "another condition or medicine" should pause anything.
7. **All wording,** including the urgent line and the pregnancy-test sentence.

## Also changed on 2026-11-29 (audit overclaim list)

| Item | Before | Now |
|---|---|---|
| "About 8 in 10" headline | No qualifier in the bold line | "In a research group of women with fairly regular cycles, about 8 in 10 periods started inside a range like this." Extra line when her cycles are "variable". Same qualifier in the detail text and disclaimer. |
| C-PASS | "the published C-PASS rule/method" | "adapted from the C-PASS rule", with the difference stated (daily 1–6 ratings there; shorter scales here) |
| Warm drink | "such as ginger tea", citing a ginger review as evidence | "A warm drink you like… Studies have not tested warm drinks for period pain." The citation is labelled as not about drinks. |
| PMDD note | "Treatments help, so it is worth talking to a doctor." | "A doctor can talk through what may help, so it is worth mentioning to one." |
| Emergency numbers | Already fixed | Kept: 998 UAE, 1122 Pakistan (a test now guards it) |

## Not built

- **Range that updates as the cycle goes on (audit gap 7).** The 83.5% coverage was measured for a range fixed at the last start. A range conditional on "no period yet" needs its own tuning and held-out check on Marquette before a figure can be shown; several modules also read the range's end. Left for a separate, validated change.
- **Phase-based training or calorie rules.** The audit's evidence review does not support them.
- **Coverage by subgroup, mcPHASES, LH-anchored estimate, training evidence card** (audit gaps 8–10): outside this change.
