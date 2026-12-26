# Opening the app: no dead screen for anyone

25 December 2026. Branch `claude/codex-regression-1eec1b`. Not merged to `main` or published. Cache number
unchanged on this branch.

QK asked for the app to open at once, with no waiting, even the first time. This note says what was built, what was
measured, and what cannot be done by anyone.

## What a client meets now

**A new person (the true first open).** The Welcome buttons answer about two seconds after the address is asked for
on slow 4G. Before, they did nothing until the whole app had arrived, 20 seconds or more.

- "Build my plan" opens "A little about you" at once. Name, the three choices and the age box all work.
- "Next" checks the answers. On the short sign-up it shows "What's your main focus?" at once.
- "Try something now" shows its four choices at once.
- The first tap that needs the full app (the focus choice, a quick-start choice, Sign in) is held. A line beside it
  says "One moment. The app is still loading." The app presses it for them the moment it arrives.

Most people take longer over their name, age and focus than the app takes to arrive, so they should not meet the
waiting line at all. On a slow connection a fast person can.

**A returning person.** Until today the Welcome screen, with its sign-up buttons, was on show every time the app
opened, until the app started and took it away. It is now taken off before the app starts. Home's frame shows instead.

**The look.** The final look is applied before the app starts, so nothing changes under the finger.

## How

- `js/first-open.js` is a small start file. It and the seven files it needs are 27 KB compressed as committed. The
  page asks for them ahead of the app.
- `js/signup-about.js` holds the "About you" step, its "Next" check and the focus choices. The app uses this same
  copy. There is no second version of the under-13 rule or of any wording.
- The start file never saves, sends or decides anything. The app saves the answers when it replays the taps.

## What was measured

Browser emulation of a phone: processor slowed four times. Not a phone result.
Measured 26 December on a quiet Mac (load 2 to 5 on 8 cores), five runs each. The range of the five runs is shown.

**A new person's first open**

| | Welcome buttons answer | Tap to first question | Whole app arrived |
|---|---|---|---|
| Before this work, slow 4G | 23.1 to 23.4 s (when the app arrives) | not possible | 23.1 to 23.4 s |
| Files as committed, slow 4G | 1.24 to 1.32 s | 24 to 36 ms | 23.1 to 23.4 s |
| Published copy, slow 4G | 1.07 to 1.12 s | 15 to 37 ms | 20.0 to 20.3 s |
| Published copy, slow 4G, sent as the live site sends it (HTTP/2) | 1.02 to 1.07 s | 18 to 24 ms | 12.7 to 12.8 s |
| Published copy, ordinary 4G | 0.73 to 0.82 s | 23 to 25 ms | 7.7 to 7.8 s |

- The fourth row is the closest to what the live site will do on a poor connection.
- The published copy (comments and spacing removed) saves about 3 seconds. That gain is now proven on a quiet Mac.
- "Ordinary 4G" is a judgement of a typical connection (9 Mb/s), not a measured network.

**A return visit** (files already on the phone): 2.2 to 2.8 s in every row. Not changed by this work.

A sign-up begun before the app arrives ends with the same saved person, plan and screen as one begun after. The
browser test compares them three ways (no early taps, early taps up to the age, early taps through the focus choice).

## On QK's iPhone (26 December, iPhone 12 Pro Max, version v338)

Raw numbers: `iphone-2026-12-26.json`.

**A new person on the website, Safari, home Wi-Fi. Ten opens, nothing saved from the one before.**

| | Middle of ten | Range |
|---|---|---|
| Welcome buttons answer | 0.6 s | 0.2 to 3.2 s |
| Tap to first question | 0.06 s | 0.04 to 0.10 s |
| Whole app arrived | 7.2 s | 5.1 to 14.7 s |

- The app was ready about when its last file arrived. The wait is mostly the download, not the phone.
- The files came from QK's Mac, which was busy (load 16 to 27), over plain HTTP. The live site sends files in a faster
  way (HTTP/2) but from further away. So these are real phone times, not the live site's times. Mobile data was not timed.

**The installed app, closed and opened again as a returning person.** Five launches, four recorded.

- The page was loaded 0.24 to 0.45 s after launch. The app's code was running and nearly started at 0.9 to 1.5 s.
- "Ready to tap" itself was not timed. The nearest log line comes about two thirds of the way through the app's main file.
- The time from the finger's tap to the launch notice is not included.
- A new person's first open of the installed app was not timed: that would mean wiping QK's own data.

## Tests on this version (26 December, quiet Mac)

- Unit suite, one file at a time: Dubai 678 of 678, Karachi 676 of 678. The two Karachi failures are the study files
  that refuse to run outside Dubai time by design. Seven timing checks failed under load and passed when rerun alone.
- Syntax: all 730 files parse.
- Browser tests: 16 of 20 passed in the full run, including the main journey test and the new first-open test
  (40 of 40). The first-open test and the main journey test also pass on the published copy.
- The four that did not pass were not caused by this work:
  - `a11y` and one check in `entry-links` need a checking tool (axe-core) that is not installed on this Mac.
  - `owner-restore`: the test deleted its backup file before the browser had read it. Test fixed; 6 of 6 runs pass.
  - `signup-branches`: the test read the workout overview before it had opened. The app was right: a fat-loss workout
    does end with 20 minutes of easy cardio. Test fixed; 4 of 6 runs pass. The other two stopped before
    reaching this check: the page did not load in 30 seconds while the Mac was overloaded (load 73 and over 100).
    It then passed on the joined build v338 (`880283f1`, which contains this work), run by the integration session on
    26 December, Dubai time, at a load of about 5.

## What cannot be done, and why

**Nothing removes the first download on the website.** A phone that has never opened the app must fetch about 2 MB
of it. Slow 4G carries about 0.2 MB a second, so that is 10 seconds at the very least (measured: about 13). What can be done is to make
sure the person is answering real questions during it, and that is what was built.

Three ways to make the download itself shorter were measured and not taken:

| Idea | Gain measured | Why not |
|---|---|---|
| Join the app's 485 files into a few | 21 s to about 14.7 s in the tool | 158 browser tests reach the app's files by their addresses. A joined copy could not be checked by them, so it would be published less tested than today's. |
| Shorten names inside each file | 4% fewer bytes | Too little for the risk of rewriting code. |
| Each screen loads only its own code | not built | Measured: Home runs code from 288 of the app's 492 files as it opens (calories, rehab, bloods, supplements and the rest all feed it). Home cannot be made light by splitting screens. |

One gain is QK's to take: a web host that sends files with Brotli compression would cut the download by a further
16% (measured on these files: 1.99 MB to 1.74 MB). GitHub Pages sends gzip only. This belongs on the server list.

**The iPhone app has no first download.** Its files are on the phone. These changes still help it: the Welcome
screen no longer shows for a returning person, and the first taps are served before the app has started.
See the iPhone section for launch times.

## Already in place before this work

- Return visits on the website are served from the phone: about 2.1 seconds in the slowed-down emulation (quiet Mac,
  five runs: 2.10, 2.09, 2.10, 2.11, 2.08).
- The published copy has comments and spacing removed (a third less to download). See `README.md` in this folder.

## Not done or not verified

- On a real phone: no timing on mobile data, from the live site, or of a new person's first open of the installed app.
- The release file has never run on GitHub. It now also opens the published copy and runs the first-open test.
- The full sign-up (short path switched off): only the first question is served early; its "Next" is held.
- A person who typed an age and is still in the box when the app arrives keeps the digits; this is tested. Speech,
  camera or file prompts started by a held tap were not tested on iPhone Safari, which is stricter about taps
  pressed for the person. None of the three held buttons on Welcome opens one directly.
