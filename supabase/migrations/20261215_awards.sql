-- 15 Dec 2026 (Home/daily wins/leaderboard brief, stage 4): monthly awards with one recipient per place, coach
-- confirmation, idempotent requests and an audit trail. ADDITIVE and reversible: rollback in
-- supabase/migrations/rollback/20261215_awards_down.sql. NOT APPLIED to the live project: QK applies it.
-- Rules mirror js/awards.js (tests/awards.test.mjs). Nothing here gives a prize by itself.
--
-- The existing rewards table (primary key client_id, month) allowed two members to hold the same place in a month.
-- This adds a status, moves any such clash to 'under_review' (nobody loses a row; the coach settles it), and from
-- then on allows only one live (confirmed or fulfilled) recipient per coach, month and place.

alter table public.rewards add column if not exists status text not null default 'confirmed';
alter table public.rewards drop constraint if exists rewards_status_check;
alter table public.rewards add constraint rewards_status_check check (status in ('under_review', 'confirmed', 'fulfilled', 'withdrawn'));
alter table public.rewards add column if not exists period_id text;           -- 'LM2026-12' (board month) when known
alter table public.rewards add column if not exists request_key text;         -- idempotency: coach:period:place
alter table public.rewards add column if not exists confirmed_by uuid references public.profiles (id);
alter table public.rewards add column if not exists updated_at timestamptz not null default now();

-- Rows already given are fulfilled; clashes on the same coach, month and place go to review.
update public.rewards set status = 'fulfilled' where given_at is not null and status = 'confirmed';
update public.rewards r set status = 'under_review'
  where status in ('confirmed', 'fulfilled') and exists (
    select 1 from public.rewards o where o.coach_id = r.coach_id and o.month = r.month and o.place = r.place
      and o.client_id <> r.client_id and o.status in ('confirmed', 'fulfilled'));
-- More than three live awards for one coach and month: all of that month to review.
update public.rewards r set status = 'under_review'
  where status in ('confirmed', 'fulfilled') and (
    select count(*) from public.rewards o where o.coach_id = r.coach_id and o.month = r.month and o.status in ('confirmed', 'fulfilled')) > 3;

create unique index if not exists rewards_one_per_place on public.rewards (coach_id, month, place) where status in ('confirmed', 'fulfilled');
create unique index if not exists rewards_request_key on public.rewards (request_key) where request_key is not null;

-- Append-only audit of every award change. Coaches read their own; nobody updates or deletes.
create table if not exists public.award_audit (
  id bigserial primary key,
  coach_id uuid not null references public.profiles (id) on delete cascade,
  client_id uuid references public.profiles (id) on delete set null,
  month date not null,
  place int,
  action text not null check (action in ('confirm', 'fulfil', 'withdraw', 'migrate_review')),
  from_status text,
  to_status text,
  note text check (char_length(note) <= 200),
  at timestamptz not null default now()
);
alter table public.award_audit enable row level security;
drop policy if exists "coach reads own audit" on public.award_audit;
create policy "coach reads own audit" on public.award_audit for select using (coach_id = auth.uid());
insert into public.award_audit (coach_id, client_id, month, place, action, from_status, to_status, note)
  select coach_id, client_id, month, place, 'migrate_review', 'confirmed', 'under_review', 'Clash found by the 15 Dec 2026 migration'
  from public.rewards r where status = 'under_review'
    and not exists (select 1 from public.award_audit a where a.client_id = r.client_id and a.month = r.month and a.action = 'migrate_review'); -- 1 Jan 2027: once, however often this file is run

-- Members read only confirmed or given awards for themselves (the app shows nothing under review or withdrawn).
-- Replaces "client reads own rewards" (policies add up, so the old one would still show withdrawn rows).
-- The coach's direct write policy stays so today's dashboard keeps working; the unique index above still holds.
drop policy if exists "client reads own rewards" on public.rewards;
drop policy if exists "client reads own confirmed rewards" on public.rewards;
create policy "client reads own confirmed rewards" on public.rewards for select
  using (client_id = auth.uid() and status in ('confirmed', 'fulfilled'));

-- The coach's one way to change an award. Checks: caller is the member's coach; the board month is over and the
-- 24-hour grace has passed (Dubai time); the member is on the board; one recipient per place; at most 3 a month;
-- a repeated request_key returns the existing row instead of making another. Every change is audited.
create or replace function public.award_set(p_client uuid, p_month date, p_place int, p_action text, p_prize text default null,
                                            p_request_key text default null, p_note text default null)
returns public.rewards language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); row public.rewards; board_end date; live int;
begin
  if not exists (select 1 from public.profiles where id = me and role = 'coach') then raise exception 'only a coach can change awards'; end if;
  if not exists (select 1 from public.profiles where id = p_client and coach_id = me) then raise exception 'not your member'; end if;
  if p_place not between 1 and 3 then raise exception 'place must be 1 to 3'; end if;
  -- The board month ends on the Monday after the last week whose Thursday is in that month.
  select max(g::date) + 7 into board_end from generate_series(date_trunc('week', p_month)::timestamp, (p_month + interval '1 month')::timestamp, interval '7 days') g
    where date_trunc('month', g + interval '3 days')::date = date_trunc('month', p_month)::date;
  if p_action = 'confirm' then
    if p_request_key is not null then
      select * into row from public.rewards where request_key = p_request_key;
      if found then return row; end if; -- the same request again: nothing new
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
