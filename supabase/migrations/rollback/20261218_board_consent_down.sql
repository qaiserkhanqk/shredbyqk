-- Rollback / disable for 20261218_board_consent.sql. Puts back the 15 Dec 2026 functions (20261215_board_privacy.sql
-- and 20261215_awards.sql) and removes the triggers and the new functions.
--
-- It FAILS CLOSED: board_members is KEPT (it is the audit of who chose what) and profiles.board_opt_in keeps the
-- strict value this migration gave it (true only for an explicit, active membership). So after rolling back nobody
-- is added to a board, and the old functions keep using that flag. Do NOT re-run 20261215_board_privacy.sql after
-- this: its backfill would put everyone with a score row back on the board (the defect this migration fixed).
-- Old awards and their audit rows are untouched.
--
-- To switch the board off entirely instead (nobody listed, no prizes shown, no new awards), run the block at the end.
begin;
drop trigger if exists zz_board_profile_guard on public.profiles;
drop function if exists public.board_profile_guard();
drop trigger if exists rewards_eligibility on public.rewards;
drop function if exists public.rewards_eligibility();
drop function if exists public.board_consent(text, timestamptz, text, int);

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

create or replace function public.leaderboard(wk date, months int default 0)
returns table (rank bigint, name text, score bigint, me boolean, players bigint)
language sql stable security definer set search_path = public as $$
  with caller as (select coalesce(case when role = 'coach' then id end, coach_id) as cid from public.profiles where id = auth.uid())
  select r.rank, public.board_name(p), r.score, r.client_id = auth.uid(), r.players
  from public.board_ranked(wk, months, (select cid from caller)) r join public.profiles p on p.id = r.client_id
  where r.rank <= 50 or r.client_id = auth.uid() order by r.rank $$;
grant execute on function public.leaderboard(date, int) to authenticated;

create or replace function public.leaderboard_v2(period_id text, page int default 0, page_size int default 50)
returns table (period text, rank bigint, name text, score bigint, me boolean, players bigint, top3_cutoff bigint)
language sql stable security definer set search_path = public as $$
  with caller as (select coalesce(case when role = 'coach' then id end, coach_id) as cid from public.profiles where id = auth.uid()),
  today as (select date_trunc('week', (now() at time zone 'Asia/Dubai'))::date as w0),
  mon as (select (substr(period_id, 3) || '-01')::date as m1 where period_id like 'LM____-__'),
  q as (
    select substr(period_id, 2)::date as wk, 0 as months where period_id like 'W____-__-__'
    union all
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

-- my_prizes as in schema.sql, but only for a member whose flag is on (the flag is strict after the migration).
create or replace function public.my_prizes() returns jsonb language sql stable security definer set search_path = public as $$
  select c.prizes from public.profiles me join public.profiles c on c.id = me.coach_id where me.id = auth.uid() and me.board_opt_in $$;
grant execute on function public.my_prizes() to authenticated;

create or replace function public.award_set(p_client uuid, p_month date, p_place int, p_action text, p_prize text default null,
                                            p_request_key text default null, p_note text default null)
returns public.rewards language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); row public.rewards; board_end date; live int;
begin
  if not exists (select 1 from public.profiles where id = me and role = 'coach') then raise exception 'only a coach can change awards'; end if;
  if not exists (select 1 from public.profiles where id = p_client and coach_id = me) then raise exception 'not your member'; end if;
  if p_place not between 1 and 3 then raise exception 'place must be 1 to 3'; end if;
  select max(g::date) + 7 into board_end from generate_series(date_trunc('week', p_month)::timestamp, (p_month + interval '1 month')::timestamp, interval '7 days') g
    where date_trunc('month', g + interval '3 days')::date = date_trunc('month', p_month)::date;
  if p_action = 'confirm' then
    if p_request_key is not null then
      select * into row from public.rewards where request_key = p_request_key and coach_id = me; -- kept from 18 Dec: own rows only
      if found then return row; end if;
    end if;
    if (now() at time zone 'Asia/Dubai') < board_end + interval '1 day' then raise exception 'the month and its 24-hour grace are not over'; end if;
    if not (select board_opt_in from public.profiles where id = p_client) then raise exception 'member is not on the board'; end if;
    select count(*) into live from public.rewards where coach_id = me and month = p_month and status in ('confirmed', 'fulfilled');
    if live >= 3 then raise exception 'at most 3 awards a month'; end if;
    insert into public.rewards (client_id, coach_id, month, place, prize, status, period_id, request_key, confirmed_by, updated_at)
      values (p_client, me, p_month, p_place, left(p_prize, 80), 'confirmed', 'LM' || to_char(p_month, 'YYYY-MM'), p_request_key, me, now())
      on conflict (client_id, month) do update set place = excluded.place, prize = excluded.prize, status = 'confirmed',
        request_key = excluded.request_key, confirmed_by = me, updated_at = now()
        where public.rewards.status in ('under_review', 'withdrawn')
      returning * into row;
    if row is null then raise exception 'this member already has a confirmed award this month'; end if;
  elsif p_action = 'fulfil' then
    update public.rewards set status = 'fulfilled', given_at = coalesce(given_at, now()), updated_at = now()
      where client_id = p_client and month = p_month and coach_id = me and status = 'confirmed' returning * into row;
    if row is null then raise exception 'only a confirmed award can be marked given'; end if;
  elsif p_action = 'withdraw' then
    update public.rewards set status = 'withdrawn', updated_at = now()
      where client_id = p_client and month = p_month and coach_id = me and status in ('under_review', 'confirmed') returning * into row;
    if row is null then raise exception 'nothing to withdraw (a given prize is settled outside the app)'; end if;
  else raise exception 'unknown action %', p_action; end if;
  insert into public.award_audit (coach_id, client_id, month, place, action, from_status, to_status, note)
    values (me, p_client, p_month, p_place, p_action, null, row.status, left(p_note, 200));
  return row;
end $$;
grant execute on function public.award_set(uuid, date, int, text, text, text, text) to authenticated;

drop function if exists public.award_eligible(uuid, uuid, date);
drop function if exists public.board_month_end(date);
drop function if exists public.board_label(public.profiles, uuid);
drop function if exists public.board_end(uuid, text, timestamptz);
drop function if exists public.board_since(uuid, uuid);
drop function if exists public.board_consent_required();
commit;

-- Switch the board off entirely (optional; run on its own after the rollback above):
-- update public.profiles set board_opt_in = false where board_opt_in;
-- Then nobody is listed, my_prizes() returns nothing and award_set() refuses new awards. Undo by re-applying
-- 20261218_board_consent.sql and letting members choose again in the app.
-- board_members and profiles.board_community_since are kept; to remove them too (loses the consent audit):
-- drop table if exists public.board_members; alter table public.profiles drop column if exists board_community_since;
