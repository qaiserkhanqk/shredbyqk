# Community: server changes and how to take them back

Nothing here has been run on the real server. These are files only.

## Order

1. `supabase/migrations/20261225_club_a.sql` (Stage A)
2. `supabase/migrations/20261226_club_c.sql` (Stage C; needs Stage A first)
3. `supabase/migrations/20270101_club_friends.sql` (friends' numbers and photos, 1 Jan 2027; needs Stage A first). It sets up
   a daily job that deletes photos past 30 days. Before turning `f1` on, check this returns one active row:
   `select jobname, schedule, active from cron.job where jobname = 'club-friends-daily';`
   Before turning `f1` on, also name at least two moderators, so one can review a report about the other:
   `insert into public.friend_moderators (user_id) values ('<user id>');`
   To lift a suspension: `delete from public.friend_suspended where user_id = '<user id>';`
   Decided reports and ended agreements are deleted after 12 months (`clubx.friend_clean`); QK and an adviser still have to
   confirm that number, then it goes in the policy.
   Alerts: the hourly job (`tools/push-checkins.mjs`) sends one when something is reported and again a day later while it
   still waits. It needs the notification keys (`vapidPublicKey` in `js/cloud-config.js` is still empty, and the GitHub
   secrets), then each moderator taps "Alert this phone" in the card on the coach page. It does not reach the installed
   iPhone app, which cannot receive this kind of notification: use a computer, an Android phone, or Shred added to the
   iPhone Home Screen from Safari. Not tested on a real phone.
   Photos: each is checked for nudity on the phone first (`models/photo-check/LICENCE.md` has the source and the limits).
   They review reports on the coach page, under "Reported by friends". Nothing alerts them, so they must look.
   Its rollback, `rollback/20270101_club_friends_down.sql`, runs before the other two.

Stage B needs no server tables in this build (its optional celebration reuses Stage A's shared wins and is off).

Both files are safe to run twice. Both add tables and functions only. They do not change or read any existing table's
data, and the app that is live today keeps working after they run (checked: "an old client still works").

## What Stage A adds

- Twenty tables whose names start with `club_`. Row-level security is on for every one, with **no** policies, and
  access is revoked from the app's roles. The app can reach them only through the functions below.
- Functions whose names start with `club_`, each checking the signed-in account itself. Errors read `club:<code>`.
- A private helper schema `clubx`.
- Five switches in `club_switches`, all off.

## What must be set up by hand before a pilot (QK, service role)

Run in the SQL editor. Replace the ids. Do not do this for real members without their agreement.

```sql
-- 1. A hosted club and its verified publisher (the publisher must already be a coach in profiles)
insert into public.clubs (kind, name, tz, owner_id) values ('hosted', 'QK Morning Club', 'Asia/Karachi', '<coach user id>') returning id;
insert into public.club_roles (club_id, user_id, role) values ('<club id>', '<coach user id>', 'publisher');
-- 2. Mark each pilot member as a checked adult (community is adults only)
insert into public.club_adults (user_id) values ('<member user id>');
-- 3. Turn the server switch on
insert into public.club_switches (key, is_on) values ('a1', true) on conflict (key) do update set is_on = true;
```

The exact column names are in the migration; check them there before running. The coach then makes one-person join
codes from the coach page. No invitation is sent by the app.

## Taking it back

- First choice: turn the switches off (`docs/community/SWITCHES.md`). Data stays; nothing new happens.
- Full removal: `supabase/migrations/rollback/20261226_club_c_down.sql`, then
  `supabase/migrations/rollback/20261225_club_a_down.sql`. These drop the community tables and functions and delete
  the community data in them. They touch nothing else. Export first if anything must be kept.
- App: remove the per-device key, or ship with all defaults `false` (they are).

## Tested how

`tests/club-a.pglite.mjs` and `tests/club-c.pglite.mjs` load `supabase/schema.sql` and every migration into a
disposable in-memory Postgres and act as separate ordinary signed-in accounts. `tests/club-ui.cjs` drives the real app
in a browser against those same functions. This is not the hosted Supabase service: sign-in, the network layer and
real concurrency between servers are **not** covered. `npm run test:db` could not be run on this Mac (no Postgres).
