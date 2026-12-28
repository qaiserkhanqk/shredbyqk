# For a clinician or QK to decide (client retention brief)

**Status: not signed. No name, approval or date is recorded, and none may be filled in by the app or an assistant.** The rehab questions stay in [clinician-review.md](../safety-activation/clinician-review.md); nothing in them changed. [J] = judgement, with no published number behind it.

| # | Question | Now | Who |
|---|---|---|---|
| 1 | Someone with a rehab plan running normally gets no "do a short gym session" card, because the rehab plan leads. Right? | No card | Clinician |
| 2 | A morning check-in that says "recover" also holds back the return invitation for that day. The person can still open Training. Right? | Held back for the day | Clinician |
| 3 | A workout ended early because of time still counts for the week if real sets were done. One stopped because something felt wrong does not. Right? | As described | QK |
| 4 | A ticked "yes, I trained", with no sets, counts as a training day, as it already did on the calendar. | Counts | QK |
| 5 | Someone who deletes their coach account but keeps the app gets no invitation and no weekly alert. Training reminders they set themselves still ring. | As described | QK |
| 6 | How long is a "break"? | 7 days [J] (`js/return-rule.js`) | QK |
| 7 | How often may "Was this useful?" be shown? | Every 14 days, answered or not [J] | QK |
| 8 | Urdu for three new lines | Draft, in `js/ur-cards-dict.js` | A fluent reader |

## To finish when the branches are joined

The Simplify chat's branch (`claude/simplify-screens-065c28`, `c1b79890`) adds a "missed runs" offer on the running plan and hybrid week. It now stays off for most holds. Two things need both branches in one place:

1. **"Just listen."** The offer can still show. Use `returnHold` (`js/motivate.js`) inside `inviteHeld` (`js/run-realign.js`).
2. **Two messages for one gap.** Someone back after 7 days can see "What fits this week?" on Training and the run offer. The offer should wait when `returnNow(S).quiet` (`js/barrier.js`) is true.

`package.json` will conflict: keep both test lists. Then test both points in a browser.
