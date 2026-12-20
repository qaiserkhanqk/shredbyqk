-- 20 Dec 2026 (QK decision J: leaderboards use the community's time zone). FORWARD and ADDITIVE.
-- Rollback: supabase/migrations/rollback/20261220_community_tz_down.sql. NOT APPLIED to the live project: QK applies it.
-- Tested only in PGlite: tests/prelaunch-integrity.pglite.mjs.
--
-- A community is a coach's group. profiles.community_tz on the COACH's row: 'Asia/Dubai' (UAE, the default when unset)
-- or 'Asia/Karachi' (Pakistan). The coach sets it on their own profile; my_community_tz() gives a member their coach's
-- zone (only the zone, nothing else from the coach's profile). The phone applies a change from the end of the current
-- week (js/periods.js setCommunityZone), so a week is never re-scored and nothing counts twice.
-- Server-side week locks, the board-month grace and award_set() keep using Asia/Dubai (20261219_closed_period_scores,
-- 20261215_awards). For a Pakistan community that is one hour LATER than its own midnight (Karachi is UTC+5, Dubai
-- UTC+4): the server keeps accepting a week's last upload for that extra hour, so nobody loses points, and rewards stay
-- unique per (member, board month), so nothing is awarded twice. The phone itself closes on the community's own clock.
alter table public.profiles add column if not exists community_tz text;
do $c$ begin
  alter table public.profiles add constraint profiles_community_tz_check check (community_tz is null or community_tz in ('Asia/Dubai', 'Asia/Karachi'));
exception when duplicate_object then null; end $c$;

create or replace function public.my_community_tz() returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select c.community_tz from public.profiles m join public.profiles c on c.id = m.coach_id where m.id = auth.uid()),
                  (select community_tz from public.profiles where id = auth.uid() and role = 'coach'),
                  'Asia/Dubai')
$$;
revoke execute on function public.my_community_tz() from public, anon;
grant execute on function public.my_community_tz() to authenticated;
