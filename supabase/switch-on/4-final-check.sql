-- STEP 4. This only looks. It changes nothing.
with f as (select p.oid, p.oid::regprocedure::text as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'),
open_fn as (select string_agg(sig, ', ') as l from f where has_function_privilege('anon', oid, 'execute') and sig <> 'beacon_position(text)'),
no_lock as (select string_agg(c.relname, ', ') as l from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity)
select case
  when to_regprocedure('public.app_board(text)') is null or to_regprocedure('public.app_board_report(uuid)') is null or to_regprocedure('public.leave_coach()') is null
    or to_regprocedure('public.app_board_choose(text,text,timestamptz,boolean)') is null or to_regprocedure('public.board_month_weeks(date)') is null
    then 'NOT ON. Step 3 did not finish, or it was undone.'
  when (select l from open_fn) is not null then 'STOP. Open to people who are not signed in: ' || (select l from open_fn)
  when (select l from no_lock) is not null then 'STOP. Tables without a privacy lock: ' || (select l from no_lock)
  when has_table_privilege('authenticated', 'public.app_board_members', 'insert') or has_table_privilege('authenticated', 'public.app_board_members', 'update')
    or has_table_privilege('authenticated', 'public.app_board_reports', 'select') then 'STOP. The leaderboard tables are not locked.'
  else 'ON. The leaderboard is ready and the privacy locks are in place.' end as answer;
