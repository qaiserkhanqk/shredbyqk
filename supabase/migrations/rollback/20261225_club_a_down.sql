-- Rollback for 20261225_club_a.sql (Implementation Brief 03, Stage A). Removes ONLY what that migration added.
-- Run the Stage C and B rollbacks first if those migrations were applied (they build on these tables).
-- Nothing outside the club_* tables and the clubx schema is touched: profiles, sessions, scores, rewards, the
-- leaderboard and every coach table are exactly as they were. An app build from before the migration never calls
-- these functions, so it keeps working before, during and after this rollback.
do $d$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where (n.nspname = 'public' and p.proname in ('club_group_create','club_invite','club_invite_revoke','club_join','club_leave','club_perms','club_home','club_poll_open','club_poll_withdraw','club_vote','club_poll_result',
             'club_response_save','club_response_publish','club_response_withdraw','club_response_correct','club_coach_home','club_mine_to_publish','club_reserve','club_commit','club_measure','club_summary',
             'club_challenge_join','club_challenge_set','club_claim','club_claim_revoke','club_start','club_start_answer','club_win_share','club_win_remove','club_cheer','club_block','club_report','club_reports_open','club_moderate',
             'club_export','club_delete_mine')) or n.nspname = 'clubx' loop
    execute 'drop function if exists ' || f.sig || ' cascade';
  end loop;
end $d$;
drop table if exists public.club_reports, public.club_blocks, public.club_cheers, public.club_wins, public.club_starts, public.club_claims, public.club_joins,
  public.club_measures, public.club_ops, public.club_responses, public.club_releases, public.club_votes, public.club_polls, public.club_attempts,
  public.club_invites, public.club_members, public.club_roles, public.club_adults, public.clubs, public.club_switches cascade;
drop schema if exists clubx cascade;
