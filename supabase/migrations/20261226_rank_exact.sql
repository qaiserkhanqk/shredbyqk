-- 26 Dec 2026 · Audit J17 and J18: one monthly order and one prize rule, the same for members, the coach and the server.
-- FORWARD and ADDITIVE: two functions are replaced in place (same names, same columns) and two small helpers added; no
-- table, row or policy changes. Needs 20261218_board_consent.sql and 20261220_community_tz.sql.
-- Rollback: supabase/migrations/rollback/20261226_rank_exact_down.sql. NOT APPLIED to any live project: QK applies it.
-- Tested only in PGlite with invented accounts: tests/lf-coach-rank.pglite.mjs. Safe to re-run.
--
--   J17  board_ranked() rounded each monthly average and then ranked the rounded number, so 70.2 and 70.0 shared a place
--        for members while the coach saw first and second. It now ranks the exact average (nine decimals, the same
--        tolerance as js/leaderboard.js ranked) and rounds only the points it shows. A true tie still shares a place.
--   J18  award_eligible() only asked whether someone joined before the month closed. It now applies the coach screen's
--        rule (js/awards.js eligibility): on the board now, joined at least 14 days before the board month ends, counted
--        from the date the current membership was accepted, and points in at least 2 of the month's weeks since joining.
--        [J] 14 days and 2 weeks are the owner's own judgement values, already used by the coach screen.
--   Both read dates in the community's own time zone (profiles.community_tz of the coach), as the app does.

create or replace function public.board_tz(p_cid uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select community_tz from public.profiles where id = p_cid), 'Asia/Dubai') $$;
revoke all on function public.board_tz(uuid) from public, anon, authenticated;

-- The Mondays of a board month: the weeks whose Thursday falls in it.
create or replace function public.board_month_weeks(p_month date) returns setof date language sql immutable set search_path = public as $$
  select g::date from generate_series(date_trunc('week', date_trunc('month', p_month))::timestamp, (date_trunc('month', p_month) + interval '1 month')::timestamp, interval '7 days') g
  where date_trunc('month', g + interval '3 days')::date = date_trunc('month', p_month)::date $$;
revoke all on function public.board_month_weeks(date) from public, anon, authenticated;

create or replace function public.board_ranked(wk date, months int, cid uuid)
returns table (client_id uuid, score bigint, rank bigint, players bigint)
language sql stable security definer set search_path = public as $$
  with m as (select date_trunc('month', wk + 3)::date as m0),
  weeks as (select g::date as w from m, generate_series(date_trunc('week', m0)::timestamp, wk::timestamp, interval '7 days') g
            where date_trunc('month', g + interval '3 days')::date = m0),
  mem as (select b.client_id, date_trunc('week', b.joined_at at time zone public.board_tz(cid))::date as w0
          from public.board_members b join public.profiles p on p.id = b.client_id
          where cid is not null and b.coach_id = cid and b.status = 'active' and b.consent_version >= public.board_consent_required()
            and p.coach_id = cid and p.role = 'client'),
  totals as (
    select s.client_id, s.score::numeric as exact from public.scores s join mem on mem.client_id = s.client_id
    where months = 0 and s.week = wk and s.week >= mem.w0
    union all
    select s.client_id, round(sum(s.score)::numeric / greatest(1, (select count(*) from weeks where w >= (select min(s2.week) from public.scores s2 where s2.client_id = s.client_id and s2.week >= mem.w0))), 9)
    from public.scores s join mem on mem.client_id = s.client_id
    where months > 0 and s.week in (select w from weeks) and s.week >= mem.w0
    group by s.client_id, mem.w0)
  select t.client_id, round(t.exact)::bigint, rank() over (order by t.exact desc), count(*) over () from totals t $$;
revoke all on function public.board_ranked(date, int, uuid) from public, anon, authenticated;

create or replace function public.award_eligible(p_client uuid, p_coach uuid, p_month date) returns boolean
language sql stable security definer set search_path = public as $$
  with j as (select (public.board_since(p_client, p_coach) at time zone public.board_tz(p_coach))::date as d)
  select (auth.uid() is null or auth.uid() = p_coach) -- a coach asks about their own community only
     and coalesce((select j.d <= (select max(w) + 7 from public.board_month_weeks(p_month) w) - 14 from j), false)
     and (select count(distinct s.week) from public.scores s, j where s.client_id = p_client and s.score > 0
            and s.week in (select public.board_month_weeks(p_month)) and s.week >= date_trunc('week', j.d)::date) >= 2 $$;
revoke all on function public.award_eligible(uuid, uuid, date) from public, anon;
grant execute on function public.award_eligible(uuid, uuid, date) to authenticated; -- the rewards_eligibility trigger runs as the app's role
