# Community: acceptance matrix (brief §12)

One row per requirement. "Checked" means a test in this branch ran it and passed. "Not checked" means nobody and
nothing has verified it; the affected switch stays off. No row is hidden inside a total.

Where the tests live:

- `tests/club-baseline.cjs`: switches off, compared with the recording made on the untouched base.
- `tests/club.test.mjs`, `tests/club-b.test.mjs`, `tests/club-c.test.mjs`: the rules, with made-up members.
- `tests/club-a.pglite.mjs`, `tests/club-c.pglite.mjs`: the real schema and server functions in a throwaway database,
  as separate ordinary signed-in accounts.
- `tests/club-ui.cjs`: the real app and coach page in a browser against those same server functions.
- `tools/club-sequences.mjs`: 100,000 seeded sequences.

| Row | Requirement (short) | Checked | Not checked |
|---|---|---|---|
| 01 | Switches off: nothing changes | Seven situations (new, active, with coach, returning, on hold, mid-workout, offline) at 375 × 667 match the base recording: tabs, top controls, Home, Me and Training words, cards and buttons, tap counts, board visibility, storage keys, state keys, hosts contacted; no community file fetched. Upgrade with existing stored state is the "active" and "returning" situations. | Fresh install on a real phone. WebKit run of the baseline. |
| 02 | Switches on, untouched: no extra taps | Home draws with no community request and no community card. Community opens from Me in two taps before any workout. The existing board keeps its own conditions (baseline). | Tap counts for start, resume, end, log, help and coach **with switches on** were not re-counted one by one; they are unchanged by design because nothing is added to those screens. |
| 03 | Screens at 320, 375, 390, 430; type size; Urdu; cold starts | Community sheet: every button at least 44 × 44; no sideways overflow at 320. | 390 and 430 widths, 390 × 844, enlarged type, safe areas on a real iPhone, **Urdu and Roman Urdu (Community text is English only)**, five matched cold starts with timings and bytes, slow connection. |
| 04 | Member profiles | New, active, coached, returning, on hold, mid-workout, offline, never-joined (switch on, not in a club), unsigned. | Board-hidden versus public-board with switches on, finished programme, low-data mode, no-wearable as separate runs. |
| 05 | Coach, two members, outsider, former member, second coach | Server test: who may publish, read results, see members; outsider, former member, second coach in another club, revoked role, blocked user, replayed and expired codes, two phones at once, consent changed mid-way. Browser test: coach publishes on the coach page, members on separate phones, outsider refused, withdraw and re-read, actual request bodies and server rows read. | The hosted service itself (real sign-in, real network layer). `npm run test:db` could not run on this Mac. |
| 06 | Every personal branch; changes between preview and confirm | Rules test: Sara, Ali, Hira, Bilal; new restriction, item change, lock, active workout, date rollover, withdrawn source, account switch between preview and confirm; an earlier pending proposal survives browsing. Browser: Home, Training and the daily decision agree after acceptance. | "Same result in the assistant and the twin" was not driven in the browser. Community writes through the same decision functions they read, and edits none of them. |
| 07 | Plan-fit counts and review wording | Hand-computed fixtures (12 sessions: 7 fit, 3 conflict, 2 unknown; alternative 9, 1, 2), no history, conflicting evidence, one-day scope, undo, superseded plan, "unknown"; no causal words. | Late watch sync and two simultaneous edits as live runs. |
| 08 | Challenge | True completion, unfinished, accidental tap and take-back, accepted change with no activity, rest, pause, duplicate upload, revoked evidence, offline; a cheer, vote or invite changes no score, win or award (server and browser). | Weekly and monthly reset boundaries and travel across time zones as live runs. "Logged meal versus verified task": meals are not part of this challenge. |
| 09 | Small groups, lost reply, second phone | Results for 0, 1, 9, 10, 12 and 30 answers; complementary cells withheld; frozen release; lost reply and second phone give one committed use (server, browser and 100,000 sequences); offline solo path works; request bodies carry no minutes or plan. | Lock-screen copy (no notification is sent at all). Screen-reader pass by a person. |
| 10 | Stage B and C edge cases | Rules and server tests: overlapping life events, event ending after a plan edit, budget with missing prices, expired local report, corrected goal, reward release retried. | Everything on a screen: **Stage B and C have no screens.** Travel across midnight in a live run. |

## 100,000 sequences

`node tools/club-sequences.mjs` (seed 20261225) and again with seed 99: every rule held in both runs, about 650,000
taps each. First run of the harness stopped once, on a fault in the harness's own check (it did not allow for a reply
being lost twice); that check was corrected. No rule fault was found by the harness. It covers Stage A's "use once",
"today only", "no plan write", restriction, coach lock and challenge refusals. It does not cover Stage B or C, and it
proves software behaviour only: nothing about whether members stay, improve or are safe.

## Pilot blockers (brief: block if any of these happen)

| Blocker | Found? |
|---|---|
| Unauthorised disclosure | Not found in the checks above. Not checked on the hosted service. |
| Plan write without approval | Not found. |
| Bypass of a restriction or coach lock | Not found. |
| Destructive migration | Not found (adds only; old client still works; rerun safe). |
| Lost session | Not found. |
| Duplicate credit | Not found. |
| Changed cash-prize logic | Not found; scores and rewards tables are compared before and after. |
| New mandatory step | Not found. |
