# Opening the app: no dead screen for anyone

25 December 2026. Branch `claude/codex-regression-1eec1b`. Nothing is pushed or published. Cache number unchanged.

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

Browser emulation of a phone: processor slowed four times, slow 4G. Not a phone result.
The Mac was under heavy load from other chats (load 25 to 45 on 8 cores) for every figure below, so treat them as
upper limits. A repeat on a quiet Mac is still owed.

| New person, slow 4G | Before | Now |
|---|---|---|
| Welcome buttons answer | about 21 to 24 s (when the app arrives) | 1.6 s and 2.1 s (two single runs) |
| "Build my plan" to the first question | not possible before the app | 17 ms and 40 ms after the tap |
| Whole app arrived | about 21 to 24 s | about 24 s (unchanged by this work) |

A sign-up begun before the app arrives ends with the same saved person, plan and screen as one begun after. The
browser test compares them three ways (no early taps, early taps up to the age, early taps through the focus choice).

## What cannot be done, and why

**Nothing removes the first download on the website.** A phone that has never opened the app must fetch about 2 MB
of it. Slow 4G carries about 0.2 MB a second, so that is 10 seconds at the very least. What can be done is to make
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
Not measured on a phone.

## Already in place before this work

- Return visits on the website are served from the phone: about 2.1 seconds in the slowed-down emulation (quiet Mac,
  five runs: 2.10, 2.09, 2.10, 2.11, 2.08).
- The published copy has comments and spacing removed (a third less to download). See `README.md` in this folder.

## Not done or not verified

- No measurement on a real phone, and none on a quiet Mac for the new figures.
- The release file has never run on GitHub. It now also opens the published copy and runs the first-open test.
- The full sign-up (short path switched off): only the first question is served early; its "Next" is held.
- A person who typed an age and is still in the box when the app arrives keeps the digits; this is tested. Speech,
  camera or file prompts started by a held tap were not tested on iPhone Safari, which is stricter about taps
  pressed for the person. None of the three held buttons on Welcome opens one directly.
