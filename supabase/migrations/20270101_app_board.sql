-- 1 Jan 2027 (QK: "this leaderboard is not just for my clients, it's for everyone"). One board for the whole app.
-- FORWARD and ADDITIVE. Rollback: rollback/20270101_app_board_down.sql. NOT APPLIED to the live project: QK applies it.
-- Tested only in PGlite: tests/app-board.pglite.mjs.
--
-- The coach's board (board_members, leaderboard_v2, prizes) is untouched: joining it was a yes to being seen by that coach's
-- group only, so nobody is carried over. Everyone is asked afresh, with or without a coach.
--   * Any signed-in member can look. Only members who joined are ranked. Leaving is immediate and keeps no rank.
--   * A named place needs a board name the member typed and an adult's answer from the app; otherwise it shows "Anonymous".
--   * Rows carry a random ref, never the account id. A name reported by three people stops showing [J].
--   * Points are public.scores, one row a week, sent by the member's own phone. They are not checked against anything.
-- It refuses to run on a server without the security step (20261223_hardening.sql) and the updates around it: docs/server/go-live.md.
-- First in the file, so nothing at all is changed when it stops.
do $$ begin
  if to_regprocedure('public.leave_coach()') is null or to_regprocedure('public.board_month_weeks(date)') is null
     or to_regprocedure('public.join_coach(text)') is null or has_function_privilege('anon', 'public.join_coach(text)', 'execute') then
    raise exception 'STOP. Nothing was changed. The security step 20261223_hardening.sql or another earlier update is missing. Run updates 1 to 25 in docs/server/go-live.md first, oldest first.';
  end if;
end $$;

create table if not exists public.app_board_members (
  client_id uuid primary key references public.profiles (id) on delete cascade,
  ref uuid not null unique default gen_random_uuid(),
  active boolean not null default false,
  display text not null default 'anonymous' check (display in ('named', 'anonymous')),
  alias text check (alias is null or char_length(alias) between 2 and 20),
  name_off boolean not null default false,
  choice_at timestamptz not null,
  joined_at timestamptz,
  left_at timestamptz
);
create table if not exists public.app_board_reports (
  reporter uuid not null references public.profiles (id) on delete cascade,
  reported uuid not null references public.profiles (id) on delete cascade,
  alias text, created_at timestamptz not null default now(),
  primary key (reporter, reported)
);
alter table public.app_board_members enable row level security;
alter table public.app_board_reports enable row level security;
revoke all on public.app_board_members, public.app_board_reports from public, anon, authenticated;
grant select on public.app_board_members to authenticated;
drop policy if exists "own app board place" on public.app_board_members;
create policy "own app board place" on public.app_board_members for select using (client_id = auth.uid());

-- Letters of any language, digits, space . - _ ; no addresses, links or phone numbers; never posing as the app or a coach.
create or replace function public.app_board_name_ok(n text) returns boolean language sql immutable set search_path = public as $$
  select n is not null and char_length(n) between 2 and 20 and n ~ '^[[:alnum:]][[:alnum:] ._-]*$' and n !~ '[0-9]{5,}'
     and n !~* '(www|http|\.(com|net|org|ae|pk|io)\M)' and n !~* '^(admin|administrator|support|official|moderator|coach|shred|anonymous|member)$' $$;
revoke all on function public.app_board_name_ok(text) from public, anon, authenticated;

-- The member's choice. Returns 'joined', 'left', 'name' (pick another name), 'stale' (a later choice exists) or 'clock'.
create or replace function public.app_board_choose(p_state text, p_name text default null, p_choice_at timestamptz default null, p_adult boolean default false)
returns text language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); n text := nullif(regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g'), ''); had public.app_board_members; named boolean;
begin
  if me is null then raise exception 'not signed in'; end if;
  if p_state is null or p_state not in ('private', 'anonymous', 'named') then raise exception 'unknown choice'; end if;
  select * into had from public.app_board_members where client_id = me for update;
  if p_state = 'private' then -- leaving never waits and is never refused, unless she joined again after this tap
    if had.client_id is not null and had.active and p_choice_at is not null and had.choice_at > p_choice_at then return 'joined'; end if;
    insert into public.app_board_members (client_id, choice_at, left_at) values (me, least(coalesce(p_choice_at, now()), now()), now())
      on conflict (client_id) do update set active = false, alias = null, display = 'anonymous', choice_at = excluded.choice_at, left_at = now();
    return 'left';
  end if;
  if p_choice_at is null or p_choice_at > now() + interval '1 day' then return 'clock'; end if; -- [J] one day of clock error
  if had.client_id is not null and (had.choice_at > p_choice_at or (not had.active and had.choice_at >= p_choice_at)) then return 'stale'; end if;
  named := p_state = 'named' and coalesce(p_adult, false);
  if named and not public.app_board_name_ok(n) then return 'name'; end if;
  insert into public.app_board_members (client_id, active, display, alias, choice_at, joined_at)
    values (me, true, case when named then 'named' else 'anonymous' end, case when named then n end, least(p_choice_at, now()), now())
    on conflict (client_id) do update set active = true, display = excluded.display, alias = excluded.alias, choice_at = excluded.choice_at, left_at = null,
      joined_at = case when public.app_board_members.active then public.app_board_members.joined_at else now() end; -- name_off stays: a new name needs the owner's review
  return 'joined';
end $$;
revoke all on function public.app_board_choose(text, text, timestamptz, boolean) from public, anon;
grant execute on function public.app_board_choose(text, text, timestamptz, boolean) to authenticated;

-- The board: the first 50, the member's own row and the place above it. p_period 'W2026-12-28' (a Monday) or 'LM2026-12'.
-- Month: average points a week from the first week on the board, the same maths as board_ranked().
create or replace function public.app_board(p_period text)
returns table (period text, rank bigint, name text, score bigint, me boolean, players bigint, ref uuid)
language plpgsql stable security definer set search_path = public as $$
declare wk date; mon date;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_period ~ '^W\d{4}-\d{2}-\d{2}$' then wk := substr(p_period, 2)::date; if extract(isodow from wk) <> 1 then raise exception 'not a Monday'; end if;
  elsif p_period ~ '^LM\d{4}-\d{2}$' then mon := (substr(p_period, 3) || '-01')::date;
  else raise exception 'unknown period'; end if;
  return query
  with mem as (select m.client_id, date_trunc('week', m.joined_at at time zone 'Asia/Dubai')::date as w0 from public.app_board_members m where m.active),
  weeks as (select w from public.board_month_weeks(mon) w where mon is not null and w <= (now() at time zone 'Asia/Dubai')::date),
  totals as (
    select s.client_id, s.score::numeric as exact from public.scores s join mem on mem.client_id = s.client_id where wk is not null and s.week = wk and s.week >= mem.w0
    union all
    select s.client_id, round(sum(s.score)::numeric / greatest(1, (select count(*) from weeks where weeks.w >= min(s.week))), 9)
      from public.scores s join mem on mem.client_id = s.client_id where mon is not null and s.week in (select w from weeks) and s.week >= mem.w0 group by s.client_id),
  r as (select t.client_id, round(t.exact)::bigint as pts, rank() over (order by t.exact desc) as rk, count(*) over () as n from totals t),
  mine as (select r.rk from r where r.client_id = auth.uid())
  select p_period, r.rk, case when m.display = 'named' and not m.name_off then m.alias else 'Anonymous' end, r.pts, r.client_id = auth.uid(), r.n, m.ref
  from r join public.app_board_members m on m.client_id = r.client_id
  where r.rk <= 50 or r.client_id = auth.uid() or r.rk = (select max(x.rk) from r x where x.rk < (select mine.rk from mine))
  order by r.rk, r.client_id = auth.uid() desc, m.ref limit 60;
end $$;
revoke all on function public.app_board(text) from public, anon;
grant execute on function public.app_board(text) to authenticated;

-- "Report this name": one report a person; at three the name shows as Anonymous until the owner has looked.
create or replace function public.app_board_report(p_ref uuid) returns boolean language plpgsql security definer set search_path = public as $$
declare who public.app_board_members;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into who from public.app_board_members where ref = p_ref and active and display = 'named';
  if who.client_id is null or who.client_id = auth.uid() then return false; end if;
  if (select count(*) from public.app_board_reports where reporter = auth.uid() and created_at > now() - interval '1 day') >= 10 then return false; end if; -- [J]
  insert into public.app_board_reports (reporter, reported, alias) values (auth.uid(), who.client_id, who.alias) on conflict do nothing;
  if (select count(*) from public.app_board_reports where reported = who.client_id) >= 3 then update public.app_board_members set name_off = true where client_id = who.client_id; end if;
  return true;
end $$;
revoke all on function public.app_board_report(uuid) from public, anon;
grant execute on function public.app_board_report(uuid) to authenticated;
