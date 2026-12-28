# First open of the website: what was slow, what changed

25 December 2026. Branch `claude/codex-regression-1eec1b`. Nothing is pushed or published.

## What was slow

A first-ever open has nothing saved on the phone. Before the first tap works, the phone must download the app's own
code: 485 files. About a third of their weight is comments and spacing that only people read.

## The 50 seconds of 23 December was overstated

The timing tool sent files uncompressed. The live site compresses them, and slow 4G is a limit on bytes sent. The tool
now compresses text as the live site does. Old records can still be compared with `RAW=1`.

## What changed

- `tools/build-site.cjs` makes the published copy of the app. It removes comments and spacing from `js/` and `css/`.
  It does not shorten names, rewrite code, or join or rename files. `sw.js`, `index.html` and `vendor/` are untouched.
- The files a first open needs go from 3.06 MB to 2.08 MB as the live site sends them.
- The release file (`.github/workflows/pages.yml`) now makes the copy, opens it in a browser with the main journey
  test, and only then uploads a fresh copy. If either step fails, nothing is published.
- The repository stays the truth. Tests, reviews and the iPhone app use the files as written.
- One new pinned tool is needed at release time: esbuild 0.25.12 (in `package.json` and the lockfile).

## Timing

Browser emulation of a phone: processor slowed four times, slow 4G, five runs each. Not a phone result.
The Mac's load was under 8 when each run started but rose during it (to 10 and to 16), because another chat was
rendering video. Treat the first-open rows as fair and the return-visit rows as disturbed.

| First-ever open, Studio | Raw runs (seconds) | Median | Worst |
|---|---|---|---|
| Files as committed | 23.4, 22.9, 25.0, 24.3, 25.8 | 24.3 | 25.8 |
| Shrunk copy | 21.1, 20.8, 19.8, 20.9, 20.9 | 20.9 | 21.1 |

- The gain measured here is about 3.4 seconds (14%). It is smaller than the saving in bytes because the tool fetches
  files six at a time and waits 150 ms for each of 485 files. The live site fetches them together, so the saving in
  bytes should count for more there. That has not been measured.
- Return visits were 3.2 seconds (as committed) and 4.7 seconds (shrunk copy, measured last, under the highest load).
  The shrunk copy has no reason to be slower on a return visit. This needs a repeat on a quiet Mac.
- Raw files: `startup-as-committed.json`, `startup-shrunk-copy.json`.

## What this does not do

It does not reach the five-second target. Roughly 20 seconds remain because every screen's code loads before the
first screen works. Getting under five seconds means loading only what the first screen uses and fetching the rest
after. That is a larger change to `js/app.js` (286 imports).

## Not done or not verified

- The release file has never run on GitHub.
- The main journey test (`tests/e2e.cjs`) on the shrunk copy: see the hand-over note for the latest result. Under
  heavy load it timed out on both the shrunk copy and the files as committed, at different steps.
- No phone measurement.
