-- Rollback for 20270101_club_friends.sql. Removes ONLY what it added, with every shared number, photo and comment in it.
-- Run before the Stage C and Stage A rollbacks.
do $c$ begin if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.unschedule(jobid) from cron.job where jobname = 'club-friends-daily'; end if; end $c$;
drop function if exists clubx.friend_clean(), clubx.friend_settle(), clubx.friend_drop(text, uuid), clubx.friend_open(text, uuid), clubx.friend_words(text, int), clubx.need_not_suspended(uuid);
drop function if exists public.club_friend_alerts(), public.club_friend_alerted(uuid[]), clubx.friend_due();
alter table public.club_reports drop column if exists alerted_at;
drop trigger if exists owner_gone on public.clubs;
drop function if exists clubx.owner_gone();
alter table public.clubs drop constraint if exists clubs_owner_id_fkey;
alter table public.clubs add constraint clubs_owner_id_fkey foreign key (owner_id) references auth.users (id) on delete cascade;
drop trigger if exists friend_left on public.club_members;
drop trigger if exists friend_blocked on public.club_blocks;
drop trigger if exists friend_moderated on public.club_reports;
drop function if exists public.club_friend_share(uuid, uuid, text, boolean, int), public.club_friend_put(date, jsonb), public.club_friends(uuid), public.club_friend_remove(uuid, uuid), public.club_moment_post(jsonb), public.club_moment_photo(uuid),
  public.club_moment_remove(uuid), public.club_comment(uuid, text), public.club_comment_remove(uuid), public.club_friend_reports(), public.club_friend_report_photo(uuid), public.club_friend_moderate(uuid, text), public.club_f_export();
drop function if exists clubx.moment_seen(public.friend_moments, uuid);
drop table if exists public.friend_suspended, public.friend_agreed, public.friend_moderators, public.friend_comments, public.friend_moment_to, public.friend_moments, public.friend_days, public.friend_shares cascade;
drop function if exists clubx.friend_said_yes(), clubx.friend_left(), clubx.friend_gone(), clubx.friend_blocked(), clubx.friend_moderated(), clubx.friend_tidy(uuid), clubx.friend_lead(uuid), clubx.need_friend_report(uuid, uuid), clubx.need_friend_mod(uuid), clubx.friend_author(text, uuid), clubx.need_friend_group(uuid, uuid), clubx.mates(uuid, uuid, uuid);
delete from public.club_reports where kind in ('moment', 'comment');
delete from public.club_switches where key = 'f1';
alter table public.club_reports drop constraint if exists club_reports_kind_check;
alter table public.club_reports add constraint club_reports_kind_check check (kind in ('win', 'response', 'member', 'local'));
alter table public.club_switches drop constraint if exists club_switches_key_check;
alter table public.club_switches add constraint club_switches_key_check check (key in ('a1','a4','b7','c8','c10'));
