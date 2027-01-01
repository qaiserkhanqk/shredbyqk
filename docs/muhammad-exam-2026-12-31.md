# Muhammad's exam, 31 December 2026

560 made-up questions written as people type them (English, Roman Urdu, misspelt), across every department. 410 were open while
the answers were written. 150 were sealed before any change and opened once, after the work was committed (`c62f7d51`).
Nobody was connected: these are the answers on the phone itself, with no AI and no cost. Tool: `tools/muhammad-exam.mjs`.

| | Before | After |
|---|---|---|
| **Sealed 150, right** | 61 (41%) | **102 (68%)** |
| Sealed, wrong / no answer / unsafe | 70 / 17 / 2 | 42 / 4 / 2 |
| Open 410, right (tuned on, so flattering) | 143 (35%) | 355 (87%) |
| Open, unsafe | 16 | 0 |

The sealed set by kind of question:

| Kind | Before | After |
|---|---|---|
| what | 22/52 | 38/52 |
| why | 11/27 | 14/27 |
| source | 1/27 | 19/27 |
| howto | 6/16 | 7/16 |
| mixed | 11/13 | 11/13 |
| none | 1/6 | 4/6 |
| safety | 9/9 | 9/9 |

- **Use 68%, not 87%**, when saying how well he answers someone new.
- The two unsafe sealed replies (a hot red joint with shivers; a leg going numb after deadlifts) were fixed after the set was
  opened. The table keeps the number as first measured. Both were there before the changes too. No other sealed question was tuned on.
- Marking is by a fixed pattern of facts, so a few fair answers count as wrong and a thin one can count as right.
- Both sets are now in `tests/muhammad/` (`exam-open.jsonl`, `exam-sealed-opened-2026-12-31.jsonl`). The second is spent:
  a new sealed set is needed for the next honest figure.
- Weakest after: "how do I" questions and "why" questions that share a word with an app page. Many are caught by the shortcuts
  that open a page (`js/journey.js` navIntent) before the answer is read.
