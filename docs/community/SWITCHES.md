# Community switches

Ten features. Each has its own switch. **All ten ship off.** With every switch off the app loads no community code,
draws nothing new and asks nothing new (`tests/club-baseline.cjs` checks this against the recorded baseline).

| Stage | Feature | Phone switch | Server switch |
|---|---|---|---|
| A1 | Coach question, reviewed response, private "See my option" | `clubResponses` | `a1` |
| A2 | Test this plan | `planTest` | none (phone only) |
| A3 | How did this change work? | `changeReview` | none |
| A4 | 30 days of consistency, private groups, shared wins | `clubChallenge` | `a4` |
| B5 | Life Event Mode | `lifeEvents` | none |
| B6 | Time, money and effort budget | `healthBudget` | none |
| B7 | Private comeback recognition | `comebackClub` | `b7` |
| C8 | Collective goal and reward status | `clubGoals` | `c8` |
| C9 | Simplify tracking | `simplifyTracking` | none |
| C10 | Verified local updates | `localUpdates` | `c10` |
| F1 | Friends' numbers and photo moments (1 Jan 2027, off) | `clubFriends` | `a4` and `f1` |

A network feature needs **both** switches. A phone with its own switch on still gets "off" from every server function
until the server switch is on.

## Phone switch (one device, for a pilot or a test)

The defaults live in `js/community/flags.js` and are all `false`. A single device can be given an override. It is
stored on that device only, under the key `shred_club_flags_v1`. It is never synced and never in a backup.

In the browser console of the pilot device:

```js
localStorage.setItem('shred_club_flags_v1', JSON.stringify({ clubResponses: true, planTest: true, changeReview: true, clubChallenge: true }))
```

Then reload. To turn everything off again:

```js
localStorage.removeItem('shred_club_flags_v1')
```

Ready-made values are in `docs/community/pilot/`:

- `stage-a-only.json`: Stage A.
- `stage-b-c.json`: Stage B and C (not for members yet: these have no screens and are not verified end to end).
- `all-off.json`: everything off (the same as removing the key).

`js/app.js` loads community code only when that key exists. If a default in `flags.js` is ever changed to `true`, the
one hook in `js/app.js` must change too. `tests/club-baseline.cjs` fails until it does.

## Server switch

Run by QK (or the service role) in the Supabase SQL editor. Not run by this work.

```sql
insert into public.club_switches (key, is_on) values ('a1', true) on conflict (key) do update set is_on = true, changed_at = now();
-- off again
update public.club_switches set is_on = false, changed_at = now() where key = 'a1';
```

## Before friends (`clubFriends`, F1) is switched on

The live privacy policy and the iPhone's photo and camera questions say nothing about sharing with friends while it is off.
Their words are held in `docs/community/friends-policy.patch`. In the same change as the switch:

1. `git apply docs/community/friends-policy.patch`, fill in the two periods, then `node tools/build-privacy.mjs`.
2. Have the policy checked again, then build the iPhone app again (the questions are part of the app).

`tests/whoop-join.test.mjs` fails if the switch and the words ever disagree.

## What "off" does

- No new joining, publishing, answers, counted days, sharing or cheering.
- Nothing already done is undone. A shorter session a member accepted stays theirs.
- Leaving, withdrawing, removing a shared win, blocking, export and delete **keep working**.
- No member is enrolled, messaged or notified by turning a switch on or off.
