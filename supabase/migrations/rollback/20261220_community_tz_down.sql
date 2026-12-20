-- Rollback of supabase/migrations/20261220_community_tz.sql (20 Dec 2026). Phones keep their last zone log and fall back
-- to Asia/Dubai for new weeks only after a successful read says so; with the function gone they keep what they have.
drop function if exists public.my_community_tz();
alter table public.profiles drop constraint if exists profiles_community_tz_check;
alter table public.profiles drop column if exists community_tz;
