-- Rollback of 20261226_rank_exact.sql: board_ranked() and award_eligible() exactly as 20261218_board_consent.sql wrote
-- them. No table or row is touched, so nothing is lost. Safe to re-run. NOT APPLIED to any live project.
create or replace function public.board_ranked(wk date, months int, cid uuid)
returns table (client_id uuid, score bigint, rank bigint, players bigint)
language sql stable security definer set search_path = public as $$
  with m as (select date_trunc('month', wk + 3)::date as m0),
  weeks as (select g::date as w from m, generate_series(date_trunc('week', m0)::timestamp, wk::timestamp, interval '7 days') g
            where date_trunc('month', g + interval '3 days')::date = m0),
  mem as (select b.client_id, date_trunc('week', b.joined_at at time zone 'Asia/Dubai')::date as w0
          from public.board_members b join public.profiles p on p.id = b.client_id
          where cid is not null and b.coach_id = cid and b.status = 'active' and b.consent_version >= public.board_consent_required()
            and p.coach_id = cid and p.role = 'client'),
  totals as (
    select s.client_id, s.score::bigint as score from public.scores s join mem on mem.client_id = s.client_id
    where months = 0 and s.week = wk and s.week >= mem.w0
    union all
    select s.client_id, round(sum(s.score)::numeric / greatest(1, (select count(*) from weeks where w >= (select min(s2.week) from public.scores s2 where s2.client_id = s.client_id and s2.week >= mem.w0))))::bigint
    from public.scores s join mem on mem.client_id = s.client_id
    where months > 0 and s.week in (select w from weeks) and s.week >= mem.w0
    group by s.client_id, mem.w0)
  select t.client_id, t.score, rank() over (order by t.score desc), count(*) over () from totals t $$;
revoke all on function public.board_ranked(date, int, uuid) from public, anon, authenticated;

create or replace function public.award_eligible(p_client uuid, p_coach uuid, p_month date) returns boolean
language sql stable security definer set search_path = public as $$
  select (auth.uid() is null or auth.uid() = p_coach) -- a coach asks about their own community only
     and coalesce(public.board_since(p_client, p_coach) < public.board_month_end(p_month), false) $$;
revoke all on function public.award_eligible(uuid, uuid, date) from public, anon;
grant execute on function public.award_eligible(uuid, uuid, date) to authenticated;

drop function if exists public.board_tz(uuid);
drop function if exists public.board_month_weeks(date);
