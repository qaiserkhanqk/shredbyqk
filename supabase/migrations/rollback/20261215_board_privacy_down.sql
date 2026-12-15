-- Rollback for 20261215_board_privacy.sql. Restores leaderboard() as it was (schema.sql), removes the v2 board and
-- the internal ranking function and the revision trigger. Columns are KEPT (dropping them would lose members' choices
-- and score versions); they are unused once this runs. To drop them too, uncomment the last block.
begin;
drop function if exists public.leaderboard_v2(text, int, int);
drop function if exists public.board_ranked(date, int, uuid);
drop trigger if exists scores_keep_newest on public.scores;
drop function if exists public.scores_keep_newest();
create or replace function public.leaderboard(wk date, months int default 0)
returns table (rank bigint, name text, score bigint, me boolean, players bigint)
language sql stable security definer set search_path = public as $$
  with caller as (select coalesce(case when role = 'coach' then id end, coach_id) as cid from public.profiles where id = auth.uid()),
  -- Month mode: the weeks of wk's month up to wk, a week belonging to the month its Thursday falls in (so a month that
  -- starts mid-week has a board from day one, and no week counts twice). Score = average points per week, counted from
  -- their first week on the board (weeks skipped after that count as 0), so someone who joins on the 15th can still win.
  m as (select date_trunc('month', wk + 3)::date as m0),
  weeks as (select g::date as w from m, generate_series(date_trunc('week', m0)::timestamp, wk::timestamp, interval '7 days') g
            where date_trunc('month', g + interval '3 days')::date = m0),
  totals as (
    select s.client_id, s.score::bigint as score from public.scores s join public.profiles p on p.id = s.client_id
    where months = 0 and p.coach_id = (select cid from caller) and s.week = wk
    union all
    select s.client_id, round(sum(s.score)::numeric / greatest(1, (select count(*) from weeks where w >= (select min(s2.week) from public.scores s2 where s2.client_id = s.client_id))))::bigint
    from public.scores s join public.profiles p on p.id = s.client_id
    where months > 0 and p.coach_id = (select cid from caller) and s.week in (select w from weeks)
    group by s.client_id),
  r as (select t.client_id, t.score, rank() over (order by t.score desc) as rank, count(*) over () as players from totals t)
  select r.rank, public.board_name(p), r.score, r.client_id = auth.uid(), r.players
  from r join public.profiles p on p.id = r.client_id
  where r.rank <= 50 or r.client_id = auth.uid() order by r.rank $$;
grant execute on function public.leaderboard(date, int) to authenticated;
commit;
-- alter table public.profiles drop column if exists board_opt_in;
-- alter table public.scores drop column if exists rules_version, drop column if exists evidence_version, drop column if exists rev;
