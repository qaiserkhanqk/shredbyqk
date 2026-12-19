# Decisions only QK can make (before any live prize)

15 December 2026. Nothing below is switched on. Each item says what the app does today until QK decides.

| # | Decision | Until then |
|---|---|---|
| D1 | **Prizes**: what they are, how many places (1–3), and who pays/delivers them. | No prize is given automatically. The coach screen previews and QK confirms each place by hand. |
| D2 | **Eligibility**: proposed 14+ days on the board before month end and active in 2+ weeks. Keep, change or drop? | The proposal is applied in the coach preview only, with reasons shown for anyone left out. |
| D3 | **Ties**: proposed order is unrounded score, then weeks active, then share of plan done; a tie left after that goes to QK. Shared place or a tie-break? | A true tie is shown to QK with both names; the places below wait. |
| D4 | **Next season's scoring** (`js/season.js`): adopt it, and from which month? It fixes the current rule where feeling better scores more (76 vs 70 for the same actions, see fairness.md). | Off. Current season continues with tonight's bug fixes only. Rules never change mid-season. |
| D5 | **Apply the two migrations** (`supabase/migrations/20261215_board_privacy.sql`, `20261215_awards.sql`) to the live project. They have not been run against any database tonight. | The app falls back to the old server calls and still keeps new members private. |
| D6 | **Usage counts upload**: build the server table and allow sharing (members still opt in, off by default)? | Counts stay on each phone. |
| D7 | **Experiment plan** in measurement.md: approve, change or skip. | No experiment runs. |
| D8 | **Publish the rules** (`published-rules-draft.md`) after compliance review. | Draft only; marked TO CONFIRM where QK's numbers are needed. |
| D9 | **Existing members on the board**: tonight's rule keeps everyone who already had a score on the board (new members start private). Ask them instead? | Existing members stay on, new members private. |
| D10 | **Install on iPhone / push**: nothing pushed or deployed. | Branch is local only. |

## To run the database check yourself (one command, downloads a small local test database)

```bash
cd ~/shredbyqk/.claude/worktrees/home-wins && npm install --no-save @electric-sql/pglite
```

Then ask Claude to "run the migration tests against PGlite": the migrations and rollbacks get applied to an empty
copy of `supabase/schema.sql` with synthetic members, never the live project.
