-- Rollback for 20261226_club_c.sql (Implementation Brief 03, Stage C). Removes ONLY what that migration added.
-- Run this BEFORE the Stage A rollback (20261225_club_a_down.sql): these tables and functions build on Stage A.
-- Stage A is left exactly as it was: its tables, its functions, the clubx helpers it made and the switches table.
-- The rows this stage wrote into Stage A tables go with it: frozen goal totals (club_releases kind 'goal'), reports
-- about a local update (club_reports kind 'local') and this stage's rate-limit counters.
do $d$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where (n.nspname = 'public' and p.proname in ('club_goal_save','club_goal_consent','club_goal_release','club_goal_view','club_reward_release','club_reward_correct',
             'club_venues','club_venue_pick','club_venue_report','club_venue_report_withdraw','club_venue_review','club_venue_updates','club_venue_queue','club_c_export','club_c_delete_mine'))
             or (n.nspname = 'clubx' and p.proname in ('goal_challenge','goal_shared','goal_state','reward_json','reward_eval','venue_shown')) loop
    execute 'drop function if exists ' || f.sig || ' cascade';
  end loop;
end $d$;
do $r$ begin
  if to_regclass('public.club_releases') is not null then delete from public.club_releases where kind = 'goal'; end if;
  if to_regclass('public.club_reports') is not null then delete from public.club_reports where kind = 'local'; end if;
  if to_regclass('public.club_attempts') is not null then delete from public.club_attempts where kind in ('goal', 'goal-consent', 'venue-pick', 'venue-report', 'venue-review'); end if;
end $r$;
drop table if exists public.club_venue_reports, public.club_venue_picks, public.club_venues, public.club_reward_events, public.club_rewards,
  public.club_goal_consents, public.club_goal_corrections, public.club_goals cascade;
