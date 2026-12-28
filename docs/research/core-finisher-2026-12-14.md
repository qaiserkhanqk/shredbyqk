# Core finisher on every gym day (14 December 2026)

QK's rule (14 Dec 2026): McGill's Big 3 in every workout, plus abs work (leg raises, crunches, Russian twist).
Code: `js/corework.js` (`withCore`), applied in `js/app.js` `dayItemsRaw()` when a gym day is built. Test: `tests/corework.test.mjs`.

| What | Value | Source | Grade |
|---|---|---|---|
| Big 3: curl-up, side plank, bird dog, chosen to train trunk endurance and stability while keeping spine load low | the three exercises | McGill SM. Low back exercises: evidence for improving exercise regimens. Phys Ther 1998;78(7):754–65. PMID 9672547. [DOI](https://doi.org/10.1093/ptj/78.7.754) (abstract read via PubMed: "specific exercises ... performed in such a way as to minimize loading of the spine") | **[research, expert review]** The review describes the exercises and the biomechanics; it is not a trial showing better results than other core work |
| Holds of about 8–10 s per rep, 2 sets | dose | McGill's later coaching material uses short holds in a descending pattern; not checked against a paper here | **[convention]** |
| One abs exercise a day, rotating leg raise / crunch / Russian twist | dose | QK's coaching rule | **[QK's coaching rule]** |
| Sets, reps, rests (2 sets; 20–30 s rest; about 7 minutes in total) | numbers | — | **[our judgement]** |
| Pregnant or after a birth: no curl-up, crunch, leg raise or Russian twist; side plank from the knees; bird dog stays | rule | Common antenatal advice (avoid lying flat on the back after the first trimester; avoid crunch-type work while the abdominal wall is stretched). Not checked against a guideline document here | **[convention, for a doctor or women's-health physio to confirm]** |
| Days with only walking, running or cycling get no finisher | rule | — | **[our judgement]** |
| A day that already has one of these exercises keeps its own and gets no second | rule | — | **[our judgement]** |

The finisher is added when the session is built, not written into each programme, so every programme's stated weekly
sets (lifting volume) stay as they are. The 3-year study (tools/study3y) builds programme days from `js/programs.js`
directly and therefore does not include the finisher.

For the coach to confirm: the dose, the rotation, and whether beginners should start with one set.
