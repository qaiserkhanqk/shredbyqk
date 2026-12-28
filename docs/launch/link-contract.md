# Entry link contract

Version 1 · 17 Dec 2026 · owner's brief §3 ("Acquire clients by demonstrating useful coaching")
Code: `js/entry-links.js` (contract, pure), `js/acquisition.js` (events, pure), `js/entry-ui.js` (screens).
Tests: `tests/entry-links.test.mjs` (unit), `tests/entry-links.cjs` (browser).

## What a link may carry

A link is the app's address plus at most three parameters. Nothing else is read.

| Parameter | Meaning | Allowed values |
|---|---|---|
| `go` | Where it opens | `try`, `plan`, `strength`, `move`, `calm`, `meal` |
| `c` | Opaque campaign code | `v-xxxx` (QK video), `qr-xxxx` (partner QR), `m<day>-xxxxxx` (member invitation) |
| `l` | Preview language | `en` (default), `ur`, `roman` |

`go` is a key, never an address: `go=https://…` or `go=javascript:…` opens nothing.

### Destinations

| `go` | Opens | Safety check first? |
|---|---|---|
| `try` | "Try something now": strength, a quiet break, easy movement, or one meal | No |
| `plan` | "Build my plan": the sign-up (it asks about pain and limits itself) | No |
| `strength` | A short no-equipment strength session today (10 minutes, changeable on Home) | Yes, for someone not signed up |
| `move` | A walk or easy movement today | Yes, for someone not signed up |
| `calm` | A quiet break (slow breathing) | No |
| `meal` | Nutrition, ready to log one meal by photo or text. No diet, weight or target needed | No |

The safety check is one question: a doctor's advice not to exercise, or chest pain, fainting or sharp pain right now. "Yes, or not sure" starts nothing and offers a quiet break instead.

### Campaign codes

- `v-` and `qr-` codes are QK's. They count only when listed in `CAMPAIGNS` in `js/entry-links.js` with `from` and `until` dates (whole UTC days, so Karachi and Dubai agree on when one ends). The list is empty until QK publishes codes.
- `m<day36>-<6 random>` is made on a member's phone when they choose to share. `<day36>` is the day it was made (days since 1 Jan 1970, base 36); the rest is random. It holds no member ID, so it cannot be traced back to the sender. It stops counting 60 days after it was made; the link still opens.
- A coach's access code is never a campaign code and is never put in a link. Joining a coach stays a separate step (Me › Your coach), and sharing data with a coach is a separate choice inside that step.

## Base address

No public domain is written into the app. `ENTRY.publicBase` in `js/entry-links.js` is empty. Since 18 Dec 2026 (V300 audit, Phase 3), the app no longer falls back to the address it was opened from: on the phone that is `capacitor://` or a localhost address, which nobody else can open. `publicBase()` accepts only a public `https` name (no localhost, `.local`, private or IP addresses, reserved names such as `.test`, app schemes, or a user name and password). While no valid address is set, the invitation after a workout is not offered and no daily cooldown is recorded. Set `ENTRY.publicBase` once the domain is confirmed. `buildLink({ base, dest, code, lang })` refuses anything outside this contract.

### Local preview route

`<app address>#link-preview?go=<dest>&c=<code>&l=<lang>` shows exactly the card a real link would show, marked "Preview only", and records nothing. Its buttons only close the card (19 Dec 2026: they used to route for real, so Continue there began a sign-up or let a guest in). Use it to check a code before printing a QR or publishing a video, e.g. `http://localhost:8080/#link-preview?go=strength&c=v-squat01`.

## Privacy rules

1. Never in a link: member ID, name, email, phone, symptoms, condition, injury, pain, plan, results, scores, weight, blood results, coach code, location, age or sex. If a parameter with a name like these arrives, it is dropped, removed from the address bar, never stored, and the campaign code on that link is not credited ("withheld"). The preview says the extra details were removed.
2. Any other unknown parameter (for example `utm_source`) is dropped and removed from the address bar.
3. The address bar is cleaned on arrival, so a reload, bookmark or screenshot does not carry the code again.
4. Location is never read from a link, and nothing about faith, diet or health is assumed from where someone is.
5. Contact details are never asked for by a link or an invitation.

## What happens when a link opens

| Case | What the person sees | What changes |
|---|---|---|
| Valid | Preview: source ("From one of QK's short videos", "From a partner's QR code", "Someone invited you"), the destination and what it does | Nothing until Continue |
| Expired | Same, plus "This link's offer has ended, but you can still start" | Nothing until Continue; not credited |
| Unknown code | Same as valid, no source line | Not credited |
| Invalid (`go` not allowed, malformed code) | "This link wasn't recognised, so nothing was changed" | Nothing |
| Repeated (same code on this phone) | The preview again | Counted once. The phone keeps a salted hash of the code (never the code itself) for 90 days to spot the repeat; older records are removed before the check, so after 90 days the link counts as new |
| Offline | The preview plus "You're offline. This still works, and nothing on this phone changes until you choose" | Nothing until Continue; every route works offline |
| Returning client, `go=plan` | "You already have a plan. Keep it, or build a new one?" Keep is first | Keep: nothing. Build a new plan: the usual set-up |
| Returning client, other routes | "This opens without changing it" | The matching screen opens; the plan is untouched |

"Not now" (or tapping outside the card) always leaves the phone as it was.

## The optional invitation

After a real workout (not a demo), a folded "Invite someone to try a session" sits at the bottom of the done screen.

- Default words: "Try a short session with me" (Urdu and Roman Urdu versions too), editable, with a live preview of exactly what will be sent.
- The link always opens `go=try` with a fresh invitation code. Nothing about the sender or their training is in it; no coach report is ever attached.
- Share uses the phone's own share sheet (Capacitor Share in the native app, `navigator.share` on the web), else Copy.
- Cancel records nothing, gives no credit and shows no "sent" message. There is no reward, points or prize for sharing, and no follow-up is ever sent. The address book is never read.
- It is not offered during distress (Mood's care card, the lowest mood today, or a worrying note), a safety hold, a session with joint pain flagged, or more than once a day. Flagging pain on the done screen removes it.

## Acquisition events

Kept in `S.acq` on the phone, apart from the usage counts in `js/usage.js`. Nothing is uploaded in this build. Each is a daily count by kind, value, channel and role, with no code, name, ID or text.

| Event | Value | When |
|---|---|---|
| `exposure` | | A link's preview was shown (once per code per phone) |
| `landing` | | Continue was pressed |
| `route` | `try` `plan` `strength` `move` `calm` `meal` | A start was chosen, from a link or the first screen |
| `consent` | `yes` `no` | Whether the person let the app remember which link brought them (offered only for a creditable code, off by default) |
| `success` | | The first eligible action after arriving, once per person (`js/firstaction.js`: a completed workout set, class, easy-movement timer, quiet break, genuine meal or rehab session; never an aborted set, unfinished break, deleted record or demo data, and never a record dated before arriving). A guest who signs up in the same visit keeps their one success; it is not counted again |
| `payment` | `confirmed` `unknown` | `unknown` while the app has no billing record (today); `confirmed` only from a billing record |

Roles: `guest` (no account), `member` (signed in), `payer` (an active billing record; never guessed).

Choosing a start (a quick start or the meal shortcut, from the first screen or a link) is also recorded as the lifecycle's `first_start` and `quick_start` (`js/usage.js quickStart`), whether or not links are switched on. Choosing is a start; the first eligible action is the activation; opening a screen is neither.

Keeping the source through sign-up needs consent. Only the channel (video, partner, invite) is remembered, for 30 days, for the person who opened the link. A guest's remembered source joins their account only if they sign in during the same visit; a different account on the same phone is never credited, and a signed-out phone credits no one. Daily counts are kept for 90 days. Days are counted in the phone's time zone (Karachi UTC+5 and Dubai UTC+4 can fall on different days for the same moment).

Currency: no amount is recorded. When billing exists, prices stay in their own currency (AED for the UAE, PKR for Pakistan) through `js/membership.js`; nothing is converted.

## Examples

Replace `<base>` with `ENTRY.publicBase` (a public https address; nothing is built while it is empty).

| Use | Link |
|---|---|
| QK's squat video, try a short session | `<base>?go=strength&c=v-squat01` |
| QK's Urdu video, quiet break | `<base>?go=calm&c=v-sukoon1&l=ur` |
| Partner gym QR, build a plan | `<base>?go=plan&c=qr-gym22` |
| Food video, log one meal (Roman Urdu) | `<base>?go=meal&c=v-roti01&l=roman` |
| A member's invitation | `<base>?go=try&c=m1ghd-k7pq2x` |
| Local check before printing | `http://localhost:8080/#link-preview?go=plan&c=qr-gym22` |

Not allowed (the extras are dropped and the code is withheld): `<base>?go=try&c=v-squat01&member_id=123`, `<base>?go=plan&coach=QK7F3A`, `<base>?go=try&symptoms=knee`.

## Still to do

- QK to list real campaign codes and dates in `CAMPAIGNS`, and set `ENTRY.publicBase` once the domain is confirmed.
- A native speaker to check the Urdu and Roman Urdu wording.
- If counts are ever uploaded, only the rows above, with the person's permission, and never the codes.
