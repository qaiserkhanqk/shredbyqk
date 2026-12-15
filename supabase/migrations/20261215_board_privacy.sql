-- 15 Dec 2026 (Home/daily wins/leaderboard brief, stage 3). ADDITIVE and reversible: rollback in
-- supabase/migrations/rollback/20261215_board_privacy_down.sql. NOT APPLIED to the live project: QK applies it.
--
-- 1. Joining the board is a choice. New members start private (board_opt_in false). Everyone who already has a
--    score row stays on the board (backfill), so nothing changes for current members without asking.
-- 2. Score rows record the rules they were made under (rules_version, evidence_version) and a client revision (rev),
--    so a late or out-of-order upload never overwrites a newer one (the app also falls back if these are missing).
-- 3. leaderboard() keeps its signature and maths, and now leaves out members who have not opted in.
-- 4. leaderboard_v2(): the same board with the period id it was computed for, the top-3 cut-off and the rows
--    around the caller, so the app can label what it shows and never pair one period's rank with another's.

alter table public.profiles add column if not exists board_opt_in boolean not null default false;
update public.profiles p set board_opt_in = true
  where board_opt_in = false and exists (select 1 from public.scores s where s.client_id = p.id);

alter table public.scores add column if not exists rules_version int;
alter table public.scores add column if not exists evidence_version int;
alter table public.scores add column if not exists rev bigint;

-- Out-of-order uploads: a row with an older client revision than the stored one is ignored.
create or replace function public.scores_keep_newest() returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' and old.rev is not null and new.rev is not null and new.rev < old.rev then
    return old; -- keep the newer row; not an error, so a retrying phone is not stuck
  end if;
  return new;
end $$;
drop trigger if exists scores_keep_newest on public.scores;
create trigger scores_keep_newest before update on public.scores for each row execute function public.scores_keep_newest();

create or replace function public.leaderboard(wk date, months int default 0)
returns table (rank bigint, name text, score bigint, me boolean, players bigint)
language sql stable security definer set search_path = public as $$
  with caller as (select coalesce(case when role = 'coach' then id end, coach_id) as cid from public.profiles where id = auth.uid()),
  m as (select date_trunc('month', wk + 3)::date as m0),
  weeks as (select g::date as w from m, generate_series(date_trunc('week', m0)::timestamp, wk::timestamp, interval '7 days') g
            where date_trunc('month', g + interval '3 days')::date = m0),
  totals as (
    select s.client_id, s.score::bigint as score from public.scores s join public.profiles p on p.id = s.client_id
    where months = 0 and p.coach_id = (select cid from caller) and p.board_opt_in and s.week = wk
    union all
    select s.client_id, round(sum(s.score)::numeric / greatest(1, (select count(*) from weeks where w >= (select min(s2.week) from public.scores s2 where s2.client_id = s.client_id))))::bigint
    from public.scores s join public.profiles p on p.id = s.client_id
    where months > 0 and p.coach_id = (select cid from caller) and p.board_opt_in and s.week in (select w from weeks)
    group by s.client_id),
  r as (select t.client_id, t.score, rank() over (order by t.score desc) as rank, count(*) over () as players from totals t)
  select r.rank, public.board_name(p), r.score, r.client_id = auth.uid(), r.players
  from r join public.profiles p on p.id = r.client_id
  where r.rank <= 50 or r.client_id = auth.uid() order by r.rank $$;
grant execute on function public.leaderboard(date, int) to authenticated;

-- All ranked rows of one board, opted-in members only, same maths as leaderboard(). Internal: not callable by apps.
create or replace function public.board_ranked(wk date, months int, cid uuid)
returns table (client_id uuid, score bigint, rank bigint, players bigint)
language sql stable security definer set search_path = public as $$
  with m as (select date_trunc('month', wk + 3)::date as m0),
  weeks as (select g::date as w from m, generate_series(date_trunc('week', m0)::timestamp, wk::timestamp, interval '7 days') g
            where date_trunc('month', g + interval '3 days')::date = m0),
  totals as (
    select s.client_id, s.score::bigint as score from public.scores s join public.profiles p on p.id = s.client_id
    where months = 0 and p.coach_id = cid and p.board_opt_in and s.week = wk
    union all
    select s.client_id, round(sum(s.score)::numeric / greatest(1, (select count(*) from weeks where w >= (select min(s2.week) from public.scores s2 where s2.client_id = s.client_id))))::bigint
    from public.scores s join public.profiles p on p.id = s.client_id
    where months > 0 and p.coach_id = cid and p.board_opt_in and s.week in (select w from weeks)
    group by s.client_id)
  select t.client_id, t.score, rank() over (order by t.score desc), count(*) over () from totals t $$;
revoke all on function public.board_ranked(date, int, uuid) from public, anon, authenticated;

-- period_id: 'W2026-12-14' (a week) or 'LM2026-12' (a current-season month, Thursday rule). Returns one page of rows;
-- every row carries the period id, the player count and the top-3 cut-off (lowest score still in the top 3). The
-- caller's own row and their neighbours (one place above and below) are always included, whatever the page.
create or replace function public.leaderboard_v2(period_id text, page int default 0, page_size int default 50)
returns table (period text, rank bigint, name text, score bigint, me boolean, players bigint, top3_cutoff bigint)
language sql stable security definer set search_path = public as $$
  with caller as (select coalesce(case when role = 'coach' then id end, coach_id) as cid from public.profiles where id = auth.uid()),
  today as (select date_trunc('week', (now() at time zone 'Asia/Dubai'))::date as w0),
  mon as (select (substr(period_id, 3) || '-01')::date as m1 where period_id like 'LM____-__'),
  q as (
    select substr(period_id, 2)::date as wk, 0 as months where period_id like 'W____-__-__'
    union all
    -- the latest week of that month that has started (a month's board never asks about a future week)
    select max(g::date), 1 from mon, today,
      generate_series(date_trunc('week', m1)::timestamp, (m1 + interval '1 month')::timestamp, interval '7 days') g
      where date_trunc('month', g + interval '3 days')::date = m1 and g::date <= w0
      having max(g::date) is not null),
  b as (select r.* from q, public.board_ranked(q.wk, q.months, (select cid from caller)) r),
  meb as (select b.rank from b where b.client_id = auth.uid()),
  cut as (select min(b.score) as c3 from b where b.rank <= 3)
  select period_id, b.rank, public.board_name(p), b.score, b.client_id = auth.uid(), b.players, (select c3 from cut)
  from b join public.profiles p on p.id = b.client_id
  where (b.rank > greatest(page, 0) * least(greatest(page_size, 1), 100) and b.rank <= (greatest(page, 0) + 1) * least(greatest(page_size, 1), 100))
     or b.client_id = auth.uid()
     or abs(b.rank - coalesce((select rank from meb), -99)) <= 1
  order by b.rank $$;
grant execute on function public.leaderboard_v2(text, int, int) to authenticated;
