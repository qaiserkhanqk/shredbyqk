# Start-up measurement: how to rerun it (master brief section 12, case I)

23 December 2026. This is a protocol. Nothing in it was run today. No new number appears here.

## 1. What the brief asks

Section 12 I: "Use the same startup protocol as the historical 65.3 second cold run with 444 JavaScript files at
400 kbit/s, 400 ms latency and fourfold CPU slowdown."

## 2. The tool that matches that protocol

`tools/startup-measure.cjs` (22 Dec 2026). Its settings are the brief's settings:

| Setting | Value | Where |
|---|---|---|
| Link | 400 ms wait before each answer, 400 kbit/s shared by all requests | `tools/startup-measure.cjs` line 12 (`LINK`) |
| Processor | slowed 4 times | line 12 (`CPU`), applied at line 34 |
| Screen | 390 x 844, phone mode, touch | line 30 |
| Server | HTTPS, HTTP/2, text gzipped | `tests/lib/slow-server.cjs` lines 39, 45, 56 |
| "Usable" | Home shows today's date and the sign-up is gone | line 13 (`USABLE`) |
| Proof a tap works | taps the Food tab and waits for it | line 44 |

It opens the same phone profile three times: first open with nothing stored, second open with the app installed, and an
open with no signal. For each it prints first paint, time until usable, requests, JavaScript files and kilobytes sent.

A second tool exists, with a different protocol. Do not mix the two sets of numbers.
`tools/coldstart-profile.cjs` (21 Dec 2026) uses "slow 4G" (150 ms, 1.6 Mb/s down), 4 times CPU slowdown, three runs,
and reports the median. It blocks the service worker.

## 3. The historical numbers, and where each is written down

| Number | Protocol | Source |
|---|---|---|
| **65.3 s cold, 444 JavaScript files** | 400 kbit/s, 400 ms, CPU 4 times | `docs/briefs/QK-Claude-Master-Prompt-2026-12-23.txt` line 296 only. **No result file for this run is in the repository.** It came from the founder's own check, which was not supplied. |
| 55.0 s before, 55.1 s after, first open usable; 388 requests (385 JavaScript); 2,613 kB sent | same link and CPU settings | `docs/roadmap/reliability.md` lines 22 to 24 |
| Second open: 55.1 s before, 1.9 s after | same | `docs/roadmap/reliability.md` line 26 |
| No signal: 0.2 s first paint, 1.9 s usable before; 1.8 s after | same | `docs/roadmap/reliability.md` line 29 |
| No throttling (tool check): 1.0 s first open, 0.65 s second | none | `docs/roadmap/reliability.md` line 35 |
| 42.7 s first-ever visit, 377 requests | slow 4G, CPU 4 times, plain HTTP/1.1, no compression | `docs/review/studio-2026-12-20/coach-rest-perf.md` lines 103 and 118 |
| 41.2 s plain, 14.7 s production-like, 386 requests | slow 4G, CPU 4 times, median of 3 | `docs/review/qk47/BATCH2.md` lines 55 to 58; raw values in `docs/review/qk47/coldstart-2026-12-21.json` |

The 55.0 s figure and the 65.3 s figure use the same link and processor settings. The difference between them is not
explained by any file in the repository. The file count rose from 385 to 444 between the two, so a longer time is
expected, but that is a reading, not a measurement.

## 4. How to rerun it

One run takes several minutes. The first open alone is about a minute by design. Run it in the background.
It needs Playwright with Chromium. It writes one small JSON file if asked. It does not change the app.

```
cd /Users/qaiserkhan/shredbyqk/.claude/worktrees/one-phone-824553
NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules \
STARTUP_JSON=/private/tmp/startup-run-1.json \
node tools/startup-measure.cjs
```

Check the tool first, without throttling (seconds, not minutes):

```
NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules STARTUP_FAST=1 node tools/startup-measure.cjs
```

To measure another copy of the app (for example an older commit checked out elsewhere), add
`STARTUP_ROOT=/path/to/that/copy`.

### Five or more runs

The brief asks for five or more cold starts. The tool does one cold start per run, so run it five times, each to its
own JSON file (`startup-run-1.json` to `startup-run-5.json`). Each run starts a fresh browser profile, so each first
open is a true cold start. Then report, for "first open (nothing cached)":

- every `usableMs` value, not only the middle one;
- the middle value and the slowest;
- `requestsBeforeUsable` and `jsModulesBeforeUsable` (compare with 444);
- `kBSentBeforeUsable`;
- `errors` (must be empty; "never usable" means the run failed and must be reported, not dropped).

Do the same for "second open (service worker, online)" and "open with no signal (service worker)".

### What to write beside the numbers

- The commit measured (`git rev-parse --short HEAD`) and the `CACHE` name in `sw.js` line 5.
- "Chromium on a Mac with a phone-sized screen. Not a phone." Say this every time.
- The date and the machine. Close other heavy programs first; the 4 times slowdown is relative to the Mac's speed.

## 5. What this cannot show

- An iPhone or an Android phone. Safari's engine is not used. Section 8 of `docs/roadmap/reliability.md` lists this.
- 375 x 667. The tool is fixed at 390 x 844 (line 30). The smaller size needs a one-line change to the tool or a
  separate browser check.
- Bottom navigation, keyboard, large text and safe insets. Those are layout checks, not start-up checks. The brief's
  historical fault (Training controls overlapping the bar) needs a browser or device check at both sizes.
- Gut and Senses after an interrupted load. Not covered by either tool.
- The native iPhone app. It has no service worker, so the "second open" figures do not apply to it.

## 6. Status of case I

Needs a human or a device. No test file was written for it and nothing was run.
