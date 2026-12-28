# Client retention: report

27 December 2026. All members, numbers and pictures here are made up. Nothing was pushed, merged, deployed or installed.

**1. Commits.** Start `6f8b8663`. Finish: `5c039a37` for all code and tests; this report is the commit after it. Branch `claude/client-retention`.

**2. Earlier work kept.** Rehab acceptance, first action, activity credit and rehab evidence were already right on the starting code. Their tests pass in Dubai and Karachi time, and that code was left alone.

**3. Faults reproduced first**

| Fault | Before |
|---|---|
| Return cards ignored holds | Ill, stopped for safety and other restricted members were told "Do 10 minutes" |
| Weekly count too generous | Aborted, preview, warm-up, invalid and empty sets each counted as 1 of 1 |
| Midnight | One session across midnight counted as 2 days |
| Feedback question | Asked again every time, even straight after being shown |
| Parent stopped for safety | The kind message was also counted as "1 win today" |
| Other screens | 17 of 22 new checks failed (Scorecard, weekly report, assistant, chat, wins) |
| Rest day (found in the browser, in this branch's own first version) | Home showed the way-back card, and Training said "One short session today", on a planned rest day |

**4. Changes by file**
- `js/motivate.js`, `js/barrier.js`, `js/return-rule.js`, `js/barrier-ui.js`: one answer to "may we suggest coming back?", read from the activity gate. No answer means no suggestion. One message for each gap.
- `js/scores.js`, `js/report.js`, `js/assist.js`, `js/chatbot.js`, `js/chatui.js`, `js/studio-home-model.js`: use the same answer and the same training-day count.
- `js/usage.js`, `js/feedback-ui.js`: the feedback question. `js/wins.js`: a safety stop is acknowledged, not counted.
- `js/app.js`: small wiring only. `js/ur-cards-dict.js`: draft Urdu lines, not yet checked by a reader.
- `tools/safety-sim.mjs`: four new groups of made-up cases.

**5. Tests**
- Whole unit suite at `09ef75fe`: 1,778 runs (889 commands in two time zones), 1,773 passed, 5 failed.
- Four of the five were speed limits on a busy Mac. Three passed when rerun alone. The monthly report failed again on the new code while the old code passed, so old and new were run in turn six times: all twelve passed, with similar times. No limit was changed.
- The fifth, `study100k-ledger`, only runs in Dubai time. The starting code does the same.
- After the rest-day fix, the 127 unit test files that use the changed code were run again in both time zones: 126 passed in both. The other, `master12-h-distribution`, lists known launch gaps, is not part of the suite, and fails the same way on the starting code.
- Related browser tests: 24 chosen, 24 pass, none left unfinished. 23 passed first time. `coach-loop` passed on the old code and failed on the new, because it expected the way-back card on any day. Its set-up and one button name were updated, with a dated note; every check stayed.
- Not run: every other browser test, including the other rehab screens. The full browser run belongs to the joined version.
- Two older tests were given real sets in their made-up data, with dated comments. Their checks did not change.

**6. Rehab acceptance cases still open.** None in the tests: 0 pending, 13 fixed.

**7. Reviews needed.** Eight rows in `review-checklist.md`. No register, approval or date was filled in.

**8. Progress counts.** Only real training days count, on the day the session was meant for. **Some members will see a lower weekly number. That is the count becoming honest, not people training less.**

**9. Feedback.** The question counts as asked only once it has been on screen for 0.6 seconds. It then waits 14 days for that account. A double tap saves once.

**10. Screenshots.** Six in `screens/`, made-up member, 390 px wide. `tests/cr-return-ui.cjs` checks the same screens at 360, 390 and 430 px. **On Home the way-back card sits inside the closed "More" section**, as it did before this work, so members see it only after opening that. "What fits this week?" is in plain view on Training.

**11. Privacy before publishing.** 21 blanks remain for QK. **For the lawyer to read:** the policy document wrongly said a run stops recording when the phone is locked. On the iPhone it carries on, as the privacy page and the app's code say. `docs/PRIVACY-POLICY.md` now uses the page's own words. The page itself did not change. There is no Urdu copy of the policy.

**12. 100,000 Twin simulations (simulated).** Two runs on `d930d6ec`, before this work: 58,591 and 58,598 distinct cases, 0 failures. On this branch, 11,000 safety cases in five time zones gave 0 failures, before the rest-day fix; 2,000 cases in each of Dubai and Karachi time gave 0 failures after it. The 100,000 safety runs are NOT DONE.

**13. Year-long study.** NOT DONE. It waits for the joined version's full run, and cannot show that real people stay longer.

**14. Phone.** Nothing was checked on a real iPhone.

**15. Joining.** With `claude/simplify-screens-065c28`, a trial at `ff628ce3` clashed only in `package.json` (keep both test lists). Two items to finish after joining are in `review-checklist.md`.

**16. Advice.** Ready to join, not ready to publish. After joining: finish the two open items, run the full browser suite once, then the big simulations. Before publishing: the 21 privacy blanks, the lawyer's read of the policy, the clinical rows, an Urdu reader, and a check on a real iPhone.

**For QK to decide:** should the way-back card stay inside "More" on Home? It was left there because the brief says to add nothing to Home.

| Status | What |
|---|---|
| Implemented | Points 3, 4, 8 and 9 |
| Tested | Point 5 |
| Simulated | Point 12 |
| Externally validated | Nothing |
| Unverified | Real phone, real members, Urdu wording, year-long study |

The return-message experiment is written in `experiment-return.md`. It is off, and nothing is wired to it.
