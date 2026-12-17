# Decisions only QK can make (UX & retention work, 16 December 2026)

Nothing below is switched on for real people. Each line says what the app does until QK decides. These add to
`docs/home-wins/owner-decisions.md` (D1–D10); where one replaces an earlier answer it says so.

| # | Decision | What the app does until then |
|---|---|---|
| O1 | **Fairer check-in points (rules v1.1).** Today answering the morning check-in earns more points when you feel better (same actions: 30 points apart in the test week). v1.1 gives the same credit for answering, whatever the answers. Adopt it, and from which week? | Off (`compRulesV11` flag). Weeks already scored keep their rules; a change applies only from the week QK names. |
| O2 | **Proposed next-season model (shadow only).** `js/comprules.js` `shadowWeek` works out a 100-point week from training 25, nutrition 20, activity 15, sleep 10, recovery 10, wellbeing 10, improvement 10, 5 counted days a week. These weights are a **judgement**, not from a study. Keep, change or drop? | Calculated in tests only. Never shown to members, never ranked, never used for prizes. |
| O3 | **One clock for the community.** Weeks and months for the board now follow Asia/Dubai time for everyone (a member in Karachi at 00:30 Monday still sees last week's board until 01:00 their time). Points themselves are still counted by the phone's own week. Move points to Dubai weeks too? | Board requests use the Dubai week. Point counting unchanged. |
| O4 | **Members already on the board (replaces D9).** The brief says consent may not be inferred from uploaded scores or a saved rank, so members who never tapped "Show me on the board" are now private and see one line asking them to choose. Anyone who did tap keeps their choice. | Private until they choose. Nobody is removed from history; they just stop appearing on the board. |
| O5 | **Mind and Longevity moved into Health.** The tab bar now has four tabs: Home, Training, Nutrition, Health. Mind is one tap further (2 instead of 1). Keep, or put Mind back as a fifth tab? | Four tabs. Old links (`?tab=brain`, `?tab=mind`, `?tab=longevity`) still open the right screen. |
| O6 | **Classes and runs marked demo, preview, aborted, invalid or deleted no longer count** for points, active days or wins. This is a bug fix (a demo class earned 8 training points), but it can lower a past week by a few points if a member had such records. | Applied to open weeks only. Closed months are not recalculated; any difference shows in the coach's correction list. |

## Citations and labels

- The 1–7 morning check-in scale is the Hooper index (Hooper & Mackinnon 1995, Sports Med 20:321). Using it for points is a **judgement**.
- Shadow weights and the 5-day cap: **judgement**, pending QK (O2).
