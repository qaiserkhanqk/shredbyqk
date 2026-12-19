-- 18 Dec 2026 (brief §1B "Server consent and prize eligibility"). FORWARD migration; does not edit any earlier file.
-- Rollback: supabase/migrations/rollback/20261218_board_consent_down.sql. NOT APPLIED to the live project: QK applies it.
-- Tested on a disposable PGlite database (tests/server-consent.pglite.mjs); not yet on a real Supabase project.
--
-- What was wrong (reproduced in tests/server-consent.pglite.mjs before this file):
--   * 20261215_board_privacy.sql set board_opt_in = true for everyone with a score row: a score was read as consent.
--     Running that file again (the README says migrations are safe to re-run) re-enrolled everyone again.
--   * board_opt_in is one yes/no on the profile: it is not tied to a community, so a member who joined coach Q's board
--     and later moved to coach Z appeared on Z's board without being asked; and a stale phone could turn it back on.
--   * my_prizes() showed the month's prizes to any member of the community, on the board or not.
--   * award_set() checked only that yes/no, so a member could be awarded for a month before they joined; a repeated
--     request_key could return another coach's award row; and coaches could still write awards straight into rewards.
--
-- What this does:
--   1. public.board_members: one row per membership period (client, community = coach, named/anonymous, consent
--      version, when chosen, when accepted, when and why it ended). Only explicit choices made through
--      board_consent() create an active row. Members can read their own rows, coaches their community's rows; nobody
--      writes them directly.
--   2. Existing board_opt_in = true flags are NOT consent: they are kept as 'legacy_unconfirmed' rows (audit) and the
--      flag is cleared. A member whose phone holds an explicit choice is put back on at their next sync (the app sends
--      the choice and when it was made). [J] owner decision: legacy flags are not grandfathered.
--   3. board_opt_in becomes a read-only mirror of "has an active membership in the current community". Nothing but
--      the functions here can turn it on (not the app, not a re-run of 20261215_board_privacy.sql). Turning it off from
--      an older app still works and is recorded as leaving.
--   4. leaderboard(), board_ranked(), leaderboard_v2(), my_prizes() and award_set() use the membership: active, the
--      current consent version, the same person and the same community. Weeks before the week someone joined are not
--      counted [J] (a week is the smallest unit the server has: the join week counts in full).
--   5. Moving to another coach ends the membership (the new community starts private).
--   6. Awards: a new confirmed award needs a membership that started before the board month ended. Awards already
--      given are kept as they are (audit). Direct writes to rewards that would create a new live award are checked too.
--      A request_key only ever returns the calling coach's own row.

do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'board_opt_in')
     or to_regclass('public.award_audit') is null then
    raise exception 'Run supabase/migrations/20261215_board_privacy.sql and 20261215_awards.sql before this file';
  end if;
end $$;

-- The consent wording version the app asks under. Raising it in a later migration makes every older consent stale
-- (private until the member chooses again).
create or replace function public.board_consent_required() returns int language sql immutable as $$ select 1 $$;

alter table public.profiles add column if not exists board_community_since timestamptz; -- when the current coach was joined (null: before 18 Dec 2026)

create table if not exists public.board_members (
  id bigserial primary key,
  client_id uuid not null references public.profiles (id) on delete cascade,
  coach_id uuid not null references public.profiles (id) on delete cascade,  -- the community
  display text check (display in ('named', 'anonymous')),
  status text not null check (status in ('active', 'withdrawn', 'ended', 'legacy_unconfirmed')),
  consent_version int not null default 1,
  choice_at timestamptz,        -- when the member chose to join (their phone's clock)
  joined_at timestamptz,        -- when the server accepted the join
  left_choice_at timestamptz,   -- when the member chose to leave (their phone's clock)
  left_at timestamptz,          -- when the server ended the membership
  end_reason text check (end_reason in ('withdrawn', 'community_change', 'legacy_unconfirmed')),
  request_key text check (char_length(request_key) <= 120),
  created_at timestamptz not null default now(),
  constraint board_members_active_shape check (status <> 'active' or (joined_at is not null and display is not null and left_at is null))
);
create unique index if not exists board_members_one_active on public.board_members (client_id) where status = 'active';
create unique index if not exists board_members_request on public.board_members (client_id, request_key) where request_key is not null;
create index if not exists board_members_community on public.board_members (coach_id, status);
alter table public.board_members enable row level security;
drop policy if exists "member reads own board rows" on public.board_members;
create policy "member reads own board rows" on public.board_members for select using (client_id = auth.uid());
drop policy if exists "coach reads community board rows" on public.board_members;
create policy "coach reads community board rows" on public.board_members for select using (coach_id = auth.uid());
revoke insert, update, delete on public.board_members from anon, authenticated;
grant select on public.board_members to authenticated;

-- When an eligible member's consent started, or null. The only eligibility test the board, prizes and awards use.
create or replace function public.board_since(p_client uuid, p_cid uuid) returns timestamptz
language sql stable security definer set search_path = public as $$
  select m.joined_at from public.board_members m join public.profiles p on p.id = m.client_id
  where m.client_id = p_client and m.coach_id = p_cid and m.status = 'active'
    and m.consent_version >= public.board_consent_required() and p.coach_id = p_cid and p.role = 'client' $$;
revoke all on function public.board_since(uuid, uuid) from public, anon, authenticated;

-- End this member's memberships (leaving, or moving community). Writes board_members only; the caller keeps
-- profiles.board_opt_in in step. Callable for yourself only (or by the server / SQL editor, where auth.uid() is null).
create or replace function public.board_end(p_client uuid, p_reason text, p_choice_at timestamptz default null)
returns void language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  if auth.uid() is not null and auth.uid() <> p_client then raise exception 'not your membership'; end if;
  if p_reason not in ('withdrawn', 'community_change') then raise exception 'unknown reason'; end if;
  update public.board_members set status = case when p_reason = 'withdrawn' then 'withdrawn' else 'ended' end, end_reason = p_reason,
    left_at = now(), left_choice_at = coalesce(p_choice_at, now())
    where client_id = p_client and status = 'active';
  if not found and p_reason = 'withdrawn' then
    -- Not on the board: still record the choice (when known), so an older "join" from another phone cannot win.
    select coach_id into cid from public.profiles where id = p_client;
    if cid is not null and p_choice_at is not null
       and not exists (select 1 from public.board_members where client_id = p_client and left_choice_at >= p_choice_at) then
      insert into public.board_members (client_id, coach_id, status, left_choice_at, left_at, end_reason)
        values (p_client, cid, 'withdrawn', p_choice_at, now(), 'withdrawn');
    end if;
  end if;
end $$;
revoke all on function public.board_end(uuid, text, timestamptz) from public, anon;
grant execute on function public.board_end(uuid, text, timestamptz) to authenticated;

-- profiles: board_opt_in mirrors an active membership; only the functions in this file may turn it on.
-- Named zz_ so it runs after protect_profile() (triggers run in name order) and sees the coach change that stands.
create or replace function public.board_profile_guard() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then new.board_opt_in := false; return new; end if;
  if current_user = 'authenticated' and new.coach_id is not distinct from old.coach_id then
    new.board_community_since := old.board_community_since;
  end if;
  if new.coach_id is distinct from old.coach_id then
    new.board_community_since := now();
    perform public.board_end(new.id, 'community_change');
    new.board_opt_in := false;
    return new;
  end if;
  if new.board_opt_in is distinct from old.board_opt_in then
    if current_user <> 'authenticated' and coalesce(current_setting('shred.board_sync', true), '') = 'on' then return new; end if;
    if new.board_opt_in = false then perform public.board_end(new.id, 'withdrawn'); return new; end if; -- an older app leaving
    new.board_opt_in := old.board_opt_in; -- turning it on needs board_consent(); a score, a cache or a re-run backfill never does
  end if;
  return new;
end $$;
drop trigger if exists zz_board_profile_guard on public.profiles;
create trigger zz_board_profile_guard before insert or update on public.profiles for each row execute function public.board_profile_guard();

-- Upgrade: existing flags become audit rows and the mirror is reset. Re-running this file changes nothing.
insert into public.board_members (client_id, coach_id, status, end_reason, left_at)
  select p.id, p.coach_id, 'legacy_unconfirmed', 'legacy_unconfirmed', now() from public.profiles p
  where p.board_opt_in and p.coach_id is not null
    and not exists (select 1 from public.board_members m where m.client_id = p.id);
select set_config('shred.board_sync', 'on', true);
update public.profiles p set board_opt_in = (public.board_since(p.id, p.coach_id) is not null)
  where board_opt_in is distinct from (public.board_since(p.id, p.coach_id) is not null);
select set_config('shred.board_sync', '', true);

-- The member's choice, from the app. p_state 'named' | 'anonymous' | 'private'; p_choice_at when they tapped (their
-- phone's clock); p_key the app's consent version, so a retry is recognised. Returns:
--   'joined'        on the board in the current community
--   'left'          not on the board (always accepted: leaving never waits)
--   'not_joined'    a retry of a join that has since ended (a retry never re-enrols)
--   'stale'         a later "leave" exists, or the choice was made before joining this community
--   'clock'         the choice time is missing or more than a day ahead of the server [J]
--   'stale_version' consent asked under older wording
--   'no_community'  not a member of a coach's community
create or replace function public.board_consent(p_state text, p_choice_at timestamptz default null, p_key text default null, p_version int default 1)
returns text language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); pr public.profiles; ex public.board_members;
begin
  if me is null then raise exception 'not signed in'; end if;
  if p_state is null or p_state not in ('private', 'anonymous', 'named') then raise exception 'unknown choice'; end if;
  select * into pr from public.profiles where id = me;
  if p_state = 'private' then
    -- The same leave sent again (same moment): already recorded; never ends a membership chosen after it.
    if p_choice_at is null or not exists (select 1 from public.board_members where client_id = me and left_choice_at = p_choice_at) then
      perform public.board_end(me, 'withdrawn', p_choice_at);
    end if;
    perform set_config('shred.board_sync', 'on', true);
    update public.profiles set board_opt_in = (public.board_since(me, pr.coach_id) is not null) where id = me;
    perform set_config('shred.board_sync', '', true);
    return case when public.board_since(me, pr.coach_id) is null then 'left' else 'joined' end;
  end if;
  if pr.role is distinct from 'client' or pr.coach_id is null then return 'no_community'; end if;
  if p_key is not null then
    select * into ex from public.board_members where client_id = me and request_key = p_key;
    if found then
      if ex.status = 'active' and ex.coach_id = pr.coach_id then return 'joined'; end if;
      return 'not_joined';
    end if;
  end if;
  if coalesce(p_version, 0) < public.board_consent_required() then return 'stale_version'; end if;
  if p_choice_at is null or p_choice_at > now() + interval '1 day' then return 'clock'; end if; -- [J] one day of clock error
  if exists (select 1 from public.board_members where client_id = me and left_choice_at >= p_choice_at)
     or (pr.board_community_since is not null and p_choice_at < pr.board_community_since) then return 'stale'; end if;
  select * into ex from public.board_members where client_id = me and status = 'active';
  if found and ex.coach_id = pr.coach_id then
    update public.board_members set display = p_state where id = ex.id and display is distinct from p_state;
  else
    if found then perform public.board_end(me, 'community_change'); end if;
    begin
      insert into public.board_members (client_id, coach_id, display, status, consent_version, choice_at, joined_at, request_key)
        values (me, pr.coach_id, p_state, 'active', p_version, p_choice_at, now(), p_key);
    exception when unique_violation then null; -- a concurrent copy of the same request won
    end;
  end if;
  perform set_config('shred.board_sync', 'on', true);
  update public.profiles set board_opt_in = true where id = me;
  perform set_config('shred.board_sync', '', true);
  return 'joined';
end $$;
revoke all on function public.board_consent(text, timestamptz, text, int) from public, anon;
grant execute on function public.board_consent(text, timestamptz, text, int) to authenticated;

-- The name on the board: "Anonymous" when either the membership or the profile asks for it.
create or replace function public.board_label(p public.profiles, p_cid uuid) returns text
language sql stable security definer set search_path = public as $$
  select case when exists (select 1 from public.board_members m where m.client_id = p.id and m.coach_id = p_cid and m.status = 'active' and m.display = 'anonymous')
    then 'Anonymous' else public.board_name(p) end $$;
revoke all on function public.board_label(public.profiles, uuid) from public, anon, authenticated;

-- All ranked rows of one board: eligible members only, weeks from the week they joined. Same maths as before
-- otherwise (month = weeks whose Thursday is in the month; average from the member's first counted week).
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

create or replace function public.leaderboard(wk date, months int default 0)
returns table (rank bigint, name text, score bigint, me boolean, players bigint)
language sql stable security definer set search_path = public as $$
  with caller as (select coalesce(case when role = 'coach' then id end, coach_id) as cid from public.profiles where id = auth.uid())
  select r.rank, public.board_label(p, (select cid from caller)), r.score, r.client_id = auth.uid(), r.players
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
  select period_id, b.rank, public.board_label(p, (select cid from caller)), b.score, b.client_id = auth.uid(), b.players, (select c3 from cut)
  from b join public.profiles p on p.id = b.client_id
  where (b.rank > greatest(page, 0) * least(greatest(page_size, 1), 100) and b.rank <= (greatest(page, 0) + 1) * least(greatest(page_size, 1), 100))
     or b.client_id = auth.uid()
     or abs(b.rank - coalesce((select rank from meb), -99)) <= 1
  order by b.rank $$;
grant execute on function public.leaderboard_v2(text, int, int) to authenticated;

-- This month's prizes: only for a member who is on their community's board now.
create or replace function public.my_prizes() returns jsonb language sql stable security definer set search_path = public as $$
  select c.prizes from public.profiles me join public.profiles c on c.id = me.coach_id
  where me.id = auth.uid() and public.board_since(me.id, me.coach_id) is not null $$;
grant execute on function public.my_prizes() to authenticated;

-- The board month ends on the Monday after the last week whose Thursday is in that month (Dubai time).
create or replace function public.board_month_end(p_month date) returns timestamptz language sql immutable as $$
  select ((max(g::date) + 7)::timestamp) at time zone 'Asia/Dubai'
  from generate_series(date_trunc('week', p_month)::timestamp, (date_trunc('month', p_month) + interval '1 month')::timestamp, interval '7 days') g
  where date_trunc('month', g + interval '3 days')::date = date_trunc('month', p_month)::date $$;

-- May this member receive a NEW award from this coach for this month? On the board now, in this community, and
-- joined before the month's board closed.
create or replace function public.award_eligible(p_client uuid, p_coach uuid, p_month date) returns boolean
language sql stable security definer set search_path = public as $$
  select (auth.uid() is null or auth.uid() = p_coach) -- a coach asks about their own community only
     and coalesce(public.board_since(p_client, p_coach) < public.board_month_end(p_month), false) $$;
revoke all on function public.award_eligible(uuid, uuid, date) from public, anon, authenticated;

-- award_set: as 20261215_awards.sql, with the membership check and a request_key scoped to the calling coach.
create or replace function public.award_set(p_client uuid, p_month date, p_place int, p_action text, p_prize text default null,
                                            p_request_key text default null, p_note text default null)
returns public.rewards language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); row public.rewards; live int;
begin
  if not exists (select 1 from public.profiles where id = me and role = 'coach') then raise exception 'only a coach can change awards'; end if;
  if not exists (select 1 from public.profiles where id = p_client and coach_id = me) then raise exception 'not your member'; end if;
  if p_place not between 1 and 3 then raise exception 'place must be 1 to 3'; end if;
  if p_action = 'confirm' then
    if p_request_key is not null then
      select * into row from public.rewards where request_key = p_request_key and coach_id = me;
      if found then return row; end if; -- the same request again (a delayed retry): nothing new
      if exists (select 1 from public.rewards where request_key = p_request_key) then raise exception 'request key already used'; end if;
    end if;
    if now() < public.board_month_end(p_month) + interval '1 day' then raise exception 'the month and its 24-hour grace are not over'; end if;
    if not public.award_eligible(p_client, me, p_month) then raise exception 'member is not on the board'; end if;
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

-- Direct writes to rewards from an app (the coach dashboard's old path): a row that becomes a NEW live award needs the
-- same eligibility. Settling an existing award (confirmed → fulfilled, or withdrawing) is not blocked; award_set
-- (which runs as the owner) and the SQL editor are not checked here.
create or replace function public.rewards_eligibility() returns trigger language plpgsql as $$
begin
  if current_user <> 'authenticated' then return new; end if;
  if new.status in ('confirmed', 'fulfilled') and (tg_op = 'INSERT' or old.status not in ('confirmed', 'fulfilled')
      or old.client_id <> new.client_id or old.month <> new.month or old.place <> new.place) then
    if not public.award_eligible(new.client_id, new.coach_id, new.month) then raise exception 'member is not on the board'; end if;
  end if;
  return new;
end $$;
drop trigger if exists rewards_eligibility on public.rewards;
create trigger rewards_eligibility before insert or update on public.rewards for each row execute function public.rewards_eligibility();
-- award_eligible() is owner-only; the trigger runs as the app's role, so it needs to be able to call it.
grant execute on function public.award_eligible(uuid, uuid, date) to authenticated;
