-- 26 Dec 2026 · Implementation Brief 03 (personal coaching and community), STAGE C. FORWARD and ADDITIVE.
-- Needs 20261225_club_a.sql first (it uses that file's tables and the clubx helpers; nothing in that file is changed).
-- Rollback: supabase/migrations/rollback/20261226_club_c_down.sql. NOT APPLIED to any live project: QK applies it.
-- Tested only in PGlite with synthetic accounts: tests/club-c.pglite.mjs.
--
-- What this adds:
--   C8  one collective goal for a hosted club (a target of counted days, a cap per person, fixed windows, founding
--       rules), a separate "count my days" choice per member, window totals that are frozen when released, and a
--       reward status that is its own record (locked, earned, released, corrected, expired).
--   C10 an approved venue list, a member's own choice of venue, a fixed-field "machine unavailable" report, a
--       reviewer's check, and the verified update that only people who chose that venue can read.
--
-- Rules every part follows (the same as Stage A):
--   • Row-level security is ON for every table and there is NO policy. Everything goes through the functions below.
--   • Switches: 'c8' and 'c10' in public.club_switches, default off. Off stops new goals, choices, reports, checks and
--     releases. Taking a choice back, withdrawing a report, removing my venue, ending a goal, reversing a reward,
--     exporting and deleting keep working when a switch is off.
--   • A goal total leaves the server only for a CLOSED window, only when at least 10 different people are in it, and
--     it is frozen in club_releases (kind 'goal') the first time it is asked for. There is no live counter. A window
--     with fewer than 10 people (0 included) is withheld, and from then on the running total is withheld too, because
--     two running totals and the windows between them would give the withheld window away. What is still shown is
--     the sum of the windows that were shared, which adds nothing to what was already shown.
--   • Joining the challenge is not a yes to the goal. A day counts only for a member whose own yes (club_goal_consents)
--     was given before that window closed and is still in place when the window is released.
--   • A reward is a status and the id of a resource already in the app ('resource:…'), never a web address. It holds
--     no money, points, prize, discount, sponsor or subscription. It is opened at most once (club_rewards.opened).
--   • A local update shows a venue, a kind of equipment, "unavailable", how it was checked, when, and when it lapses.
--     Never who reported it. No place on a map, no visit record, no photo, no timetable.
--   • [J] judgement values, not findings: 10 people (the pilot minimum, brief §11), a reward lapses 30 days after the
--     goal period, a checked update lasts 3 days unless the reviewer says otherwise and 14 at most, 5 reports a day.

/* ------------------------------------------------ tables ------------------------------------------------ */
create table if not exists public.club_goals (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  challenge_id uuid not null references public.club_responses (id) on delete cascade,  -- whose days are reused
  target int not null check (target between 10 and 100000),         -- counted days, all windows together
  cap int not null check (cap between 1 and 31),                    -- counted days per person per window, at most
  window_days int not null check (window_days between 1 and 31),
  window_count int not null check (window_count between 1 and 30),
  starts_on date not null,
  rules text not null check (char_length(rules) between 1 and 600), -- the founding rules, shown to every member
  resource_ref text check (resource_ref is null or resource_ref ~ '^resource:[a-z0-9-]{1,40}$'),
  version int not null default 1,
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(), started_at timestamptz, withdrawn_at timestamptz,
  check (cap <= window_days)
);
create index if not exists club_goals_club on public.club_goals (club_id, created_at desc);
-- A change to a started goal is a recorded correction: what the rules and the target were, and what they are now.
create table if not exists public.club_goal_corrections (
  goal_id uuid not null references public.club_goals (id) on delete cascade,
  version int not null,
  rules_was text not null, rules_now text not null, target_was int not null, target_now int not null,
  by_user uuid not null references auth.users (id) on delete cascade,
  at timestamptz not null default now(),
  primary key (goal_id, version)
);
-- "Count my challenge days towards the club goal." Its own choice, per goal. Taking it back keeps the row's dates.
create table if not exists public.club_goal_consents (
  goal_id uuid not null references public.club_goals (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  given_at timestamptz not null default now(), withdrawn_at timestamptz,
  primary key (goal_id, user_id)
);
create index if not exists club_goal_consents_user on public.club_goal_consents (user_id);
-- Reward status: its own record. Not points, not a prize, not an entitlement.
create table if not exists public.club_rewards (
  goal_id uuid primary key references public.club_goals (id) on delete cascade,
  state text not null default 'locked' check (state in ('locked', 'earned', 'released', 'corrected', 'expired')),
  resource_ref text check (resource_ref is null or resource_ref ~ '^resource:[a-z0-9-]{1,40}$'),
  expires_at timestamptz not null,
  earned_at timestamptz, released_at timestamptz,
  opened int not null default 0 check (opened in (0, 1)),           -- at most once, whatever is retried
  check (opened = 0 or released_at is not null),
  check (state <> 'released' or opened = 1)
);
create table if not exists public.club_reward_events (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references public.club_rewards (goal_id) on delete cascade,
  was text not null, became text not null check (became in ('locked', 'earned', 'released', 'corrected', 'expired')),
  why text not null check (why in ('window-release', 'coach-release', 'coach-correction', 'goal-correction', 'expiry', 'goal-ended')),
  by_user uuid references auth.users (id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists club_reward_events_goal on public.club_reward_events (goal_id, at);

-- The approved venue list. Written by the service role only.
create table if not exists public.club_venues (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  area text check (area is null or char_length(area) between 1 and 40),   -- a neighbourhood or city name, typed by QK
  active boolean not null default true,
  added_at timestamptz not null default now()
);
create table if not exists public.club_venue_picks (
  venue_id uuid not null references public.club_venues (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  picked_at timestamptz not null default now(),
  primary key (venue_id, user_id)
);
create index if not exists club_venue_picks_user on public.club_venue_picks (user_id);
-- A member's report and the reviewer's check of it, in fixed fields only.
create table if not exists public.club_venue_reports (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.club_venues (id) on delete cascade,
  reporter uuid not null references auth.users (id) on delete cascade,
  equipment text not null check (equipment in ('squat-rack', 'bench', 'cable', 'leg-press', 'smith', 'treadmill', 'rower', 'dumbbells', 'barbell', 'pull-up-bar')),
  status text not null default 'unavailable' check (status in ('unavailable')),
  scope text not null default 'venue' check (scope in ('venue')),         -- it is about that venue and nowhere else
  state text not null default 'pending' check (state in ('pending', 'verified', 'rejected', 'withdrawn')),
  version int not null default 1,
  source text check (source is null or source in ('staff-confirmed', 'reviewer-visit', 'venue-notice')),
  reported_at timestamptz not null default now(),
  reviewed_by uuid references auth.users (id) on delete cascade, reviewed_at timestamptz, expires_at timestamptz,
  disputed_at timestamptz, withdrawn_at timestamptz,
  check (state <> 'verified' or (source is not null and reviewed_by is not null and reviewed_at is not null and expires_at is not null)),
  check (reviewed_by is null or reviewed_by <> reporter)                  -- nobody checks their own report
);
create index if not exists club_venue_reports_venue on public.club_venue_reports (venue_id, state);
create index if not exists club_venue_reports_reporter on public.club_venue_reports (reporter);

do $t$ declare t text; begin
  foreach t in array array['club_goals','club_goal_corrections','club_goal_consents','club_rewards','club_reward_events','club_venues','club_venue_picks','club_venue_reports'] loop
    execute format('alter table public.%I enable row level security', t);
    -- An explicit "nobody" policy: the same effect as no policy at all, written down so a reader (and tests/hardening.pglite.mjs)
    -- can see the table is closed on purpose. Every read and write goes through the functions below.
    execute format('drop policy if exists club_closed on public.%I', t);
    execute format('create policy club_closed on public.%I for all using (false) with check (false)', t);
    execute format('revoke all on public.%I from public', t);
    if exists (select 1 from pg_roles where rolname = 'anon') then execute format('revoke all on public.%I from anon', t); end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') then execute format('revoke all on public.%I from authenticated', t); end if;
  end loop;
end $t$;

/* ------------------------------------------------ helpers (not callable by the app) ------------------------------------------------ */
/** A corrected challenge is a new row that took the old one's days with it. This follows the chain to the newest one. */
create or replace function clubx.goal_challenge(cid uuid) returns uuid language plpgsql stable security definer set search_path = public as $$
declare cur uuid := cid; nxt uuid; hops int := 0; begin
  loop
    select r.id into nxt from public.club_responses r where r.supersedes = cur order by r.version desc limit 1;
    exit when nxt is null or hops > 50; cur := nxt; hops := hops + 1;
  end loop;
  return cur;
end $$;
/** The sum of the window figures that were shared. Built from frozen rows only, so it can never move. */
create or replace function clubx.goal_shared(g uuid) returns int language sql stable security definer set search_path = public as $$
  select coalesce(sum((z.payload ->> 'days')::int), 0)::int from public.club_releases z where z.kind = 'goal' and z.ref_id = g and z.payload ->> 'status' = 'released' $$;
create or replace function clubx.goal_state(g uuid) returns text language sql stable security definer set search_path = public as $$
  select case when x.withdrawn_at is not null then 'withdrawn' when x.started_at is null then 'draft'
      when (now() at time zone k.tz)::date < x.starts_on then 'scheduled'
      when (now() at time zone k.tz)::date > x.starts_on + x.window_days * x.window_count - 1 then 'ended' else 'running' end
  from public.club_goals x join public.clubs k on k.id = x.club_id where x.id = g $$;
/** What the reward reads as right now: a locked or earned one that passed its date reads as expired. */
create or replace function clubx.reward_json(g uuid, with_resource boolean) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('goal', w.goal_id,
    'state', case when w.state in ('locked', 'earned') and w.expires_at <= now() then 'expired' else w.state end,
    'resource', case when w.state = 'released' or with_resource then w.resource_ref else null end,
    'earned_at', w.earned_at, 'released_at', w.released_at, 'expires_at', w.expires_at, 'opened', w.opened)
  from public.club_rewards w where w.goal_id = g $$;
/** Bring the stored status in line with the shared total. Called after a window is released and after a correction. */
create or replace function clubx.reward_eval(g uuid, cause text, actor uuid) returns void language plpgsql security definer set search_path = public as $$
declare w public.club_rewards; goal_target int; tot int; begin
  select * into w from public.club_rewards x where x.goal_id = g for update; if w.goal_id is null then return; end if;
  if w.state in ('locked', 'earned') and w.expires_at <= now() then
    update public.club_rewards set state = 'expired' where goal_id = g;
    insert into public.club_reward_events (goal_id, was, became, why) values (g, w.state, 'expired', 'expiry'); return;
  end if;
  select x.target into goal_target from public.club_goals x where x.id = g; tot := clubx.goal_shared(g);
  if w.state = 'locked' and tot >= goal_target then
    update public.club_rewards set state = 'earned', earned_at = now() where goal_id = g;
    insert into public.club_reward_events (goal_id, was, became, why, by_user) values (g, 'locked', 'earned', cause, actor);
  elsif w.state = 'earned' and tot < goal_target then
    update public.club_rewards set state = 'locked', earned_at = null where goal_id = g;
    insert into public.club_reward_events (goal_id, was, became, why, by_user) values (g, 'earned', 'locked', cause, actor);
  end if;
end $$;
/** Is this checked update being shown right now? Checked, in date, not disputed, not withdrawn, not reported, and its reviewer still may review. */
create or replace function clubx.venue_shown(rid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.club_venue_reports r join public.club_venues v on v.id = r.venue_id
    where r.id = rid and r.state = 'verified' and r.status = 'unavailable' and r.disputed_at is null and r.withdrawn_at is null
      and r.expires_at > now() and v.active and r.reviewed_by is not null and clubx.moderator(v.club_id, r.reviewed_by)
      and not exists (select 1 from public.club_reports x where x.kind = 'local' and x.ref_id = r.id and x.state in ('open', 'removed'))) $$;

/* ------------------------------------------------ C8 · the collective goal ------------------------------------------------ */
/**
 * Write a goal. p: { id?, club, action?, challenge, target, cap, window_days, windows, starts_on, rules, resource? }
 *   action 'save' (default)  create or edit a DRAFT. One goal per club at a time.
 *   action 'start'           fix it. From here the rules and the numbers cannot be edited.
 *   action 'correct'         a started goal: new rules and/or target, kept as a numbered correction members can see.
 *   action 'withdraw'        end it. Always allowed. Totals already shared stay as shared.
 */
create or replace function public.club_goal_save(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); c uuid; g public.club_goals; r public.club_responses; act text := coalesce(p ->> 'action', 'save');
  s date; wd int; wc int; cp int; tg int; rl text; res text; tz text; today date; gid uuid; w public.club_rewards; begin
  if (p ->> 'id') is not null then
    select * into g from public.club_goals x where x.id = (p ->> 'id')::uuid; if g.id is null then raise exception 'club:not-publisher'; end if;
    c := g.club_id;
  else c := (p ->> 'club')::uuid; end if;
  perform clubx.need_publisher(c, u);
  if act not in ('save', 'start', 'correct', 'withdraw') then raise exception 'club:action'; end if;
  if act <> 'save' and g.id is null then raise exception 'club:action'; end if;
  if act = 'withdraw' then
    update public.club_goals set withdrawn_at = now() where id = g.id and withdrawn_at is null;
    if found then
      update public.club_goal_consents set withdrawn_at = now() where goal_id = g.id and withdrawn_at is null;
      select * into w from public.club_rewards x where x.goal_id = g.id for update;
      if w.state in ('locked', 'earned') then
        update public.club_rewards set state = 'expired' where goal_id = g.id;
        insert into public.club_reward_events (goal_id, was, became, why, by_user) values (g.id, w.state, 'expired', 'goal-ended', u);
      end if;
    end if;
    return g.id;
  end if;
  perform clubx.need('c8'); perform clubx.rate(u, 'goal', 30, interval '1 day');
  select k.tz into tz from public.clubs k where k.id = c; today := (now() at time zone tz)::date;

  if act = 'correct' then
    if g.started_at is null or g.withdrawn_at is not null then raise exception 'club:not-live'; end if;
    rl := case when (p ->> 'rules') is not null then clubx.clean(p ->> 'rules', 600) else g.rules end;
    tg := coalesce((p ->> 'target')::int, g.target);
    if tg < 10 or tg > 100000 then raise exception 'club:dates'; end if;
    if rl = g.rules and tg = g.target then return g.id; end if;
    insert into public.club_goal_corrections (goal_id, version, rules_was, rules_now, target_was, target_now, by_user) values (g.id, g.version + 1, g.rules, rl, g.target, tg, u);
    update public.club_goals set rules = rl, target = tg, version = version + 1 where id = g.id;
    perform clubx.reward_eval(g.id, 'goal-correction', u);
    return g.id;
  end if;

  if g.id is not null and (g.started_at is not null or g.withdrawn_at is not null) then raise exception 'club:not-draft'; end if;
  if exists (select 1 from public.club_goals x where x.club_id = c and x.withdrawn_at is null and (g.id is null or x.id <> g.id)
      and (x.started_at is null or x.starts_on + x.window_days * x.window_count - 1 >= today)) then raise exception 'club:state'; end if;

  if act = 'start' then
    select * into r from public.club_responses x where x.id = clubx.goal_challenge(g.challenge_id);
    if r.id is null or r.withdrawn_at is not null or r.publish_at is null then raise exception 'club:not-live'; end if;
    if g.starts_on < today then raise exception 'club:dates'; end if;
    update public.club_goals set started_at = now() where id = g.id;
    insert into public.club_rewards (goal_id, resource_ref, expires_at)
      values (g.id, g.resource_ref, ((g.starts_on + g.window_days * g.window_count + 30)::timestamp at time zone tz)) on conflict (goal_id) do nothing;
    return g.id;
  end if;

  -- a draft
  select * into r from public.club_responses x where x.id = (p ->> 'challenge')::uuid and x.club_id = c and x.kind = 'challenge' and x.withdrawn_at is null and x.publish_at is not null;
  if r.id is null then raise exception 'club:not-live'; end if;
  s := nullif(p ->> 'starts_on', '')::date; wd := (p ->> 'window_days')::int; wc := (p ->> 'windows')::int; cp := (p ->> 'cap')::int; tg := (p ->> 'target')::int;
  if s is null or wd is null or wc is null or wd < 1 or wd > 31 or wc < 1 or wc > 30 then raise exception 'club:dates'; end if;
  if s < r.starts_on or s + wd * wc - 1 > r.ends_on then raise exception 'club:dates'; end if;      -- inside the challenge it reuses
  if cp is null or cp < 1 or cp > wd or tg is null or tg < 10 or tg > 100000 then raise exception 'club:dates'; end if;
  rl := clubx.clean(p ->> 'rules', 600);
  res := nullif(p ->> 'resource', '');
  if res is not null and res !~ '^resource:[a-z0-9-]{1,40}$' then raise exception 'club:text'; end if;    -- an id of something already in the app, never an address
  if g.id is not null then
    update public.club_goals set challenge_id = r.id, target = tg, cap = cp, window_days = wd, window_count = wc, starts_on = s, rules = rl, resource_ref = res where id = g.id;
    return g.id;
  end if;
  insert into public.club_goals (club_id, challenge_id, target, cap, window_days, window_count, starts_on, rules, resource_ref, created_by)
    values (c, r.id, tg, cp, wd, wc, s, rl, res, u) returning id into gid;
  return gid;
end $$;

/** My own yes or no to "count my challenge days towards the club goal". No always works. Shared totals stay as shared. */
create or replace function public.club_goal_consent(gid uuid, is_on boolean default true) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); g public.club_goals; st text; since timestamptz; begin
  select * into g from public.club_goals x where x.id = gid;
  if g.id is null or g.started_at is null then raise exception 'club:not-live'; end if;
  if not is_on then
    update public.club_goal_consents set withdrawn_at = now() where goal_id = gid and user_id = u and withdrawn_at is null;
    return jsonb_build_object('consent', false);
  end if;
  perform clubx.need('c8'); perform clubx.need_member(g.club_id, u);
  st := clubx.goal_state(gid); if st not in ('scheduled', 'running') then raise exception 'club:closed'; end if;
  perform clubx.rate(u, 'goal-consent', 20, interval '1 day');
  insert into public.club_goal_consents as s (goal_id, user_id) values (gid, u)
    on conflict (goal_id, user_id) do update set given_at = case when s.withdrawn_at is null then s.given_at else now() end, withdrawn_at = null
    returning s.given_at into since;
  return jsonb_build_object('consent', true, 'since', since);
end $$;

/**
 * The total for one closed window, frozen the first time it is asked for (earlier windows are frozen first, in order).
 * Shared only with at least 10 different people in the window. The running total is shared only while every window
 * so far was shared. Never who, never how many people, never one person's days.
 */
create or replace function public.club_goal_release(gid uuid, window_no int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); wn int := window_no; g public.club_goals; tz text; ch uuid; i int; w_from date; w_to date; closes timestamptz;
  people int; dsum int; all_ok boolean; shared int; pay jsonb; begin
  select * into g from public.club_goals x where x.id = gid; if g.id is null then raise exception 'club:not-publisher'; end if;
  perform clubx.need_publisher(g.club_id, u); perform clubx.need('c8');
  if g.started_at is null then raise exception 'club:not-live'; end if;
  if wn is null or wn < 1 or wn > g.window_count then raise exception 'club:window'; end if;
  select z.payload into pay from public.club_releases z where z.kind = 'goal' and z.ref_id = gid and z.window_no = wn;
  if pay is not null then return pay; end if;
  if g.withdrawn_at is not null then raise exception 'club:closed'; end if;
  select k.tz into tz from public.clubs k where k.id = g.club_id;
  closes := ((g.starts_on + wn * g.window_days)::timestamp at time zone tz);
  if now() < closes then return jsonb_build_object('status', 'open', 'window', wn, 'closes_at', closes); end if;
  ch := clubx.goal_challenge(g.challenge_id);
  for i in 1..wn loop
    continue when exists (select 1 from public.club_releases z where z.kind = 'goal' and z.ref_id = gid and z.window_no = i);
    w_from := g.starts_on + (i - 1) * g.window_days; w_to := w_from + g.window_days - 1; closes := ((w_to + 1)::timestamp at time zone tz);
    select count(*)::int, coalesce(sum(least(q.n, g.cap)), 0)::int into people, dsum from (
      select c.user_id, count(*)::int as n from public.club_claims c join public.club_goal_consents s on s.goal_id = gid and s.user_id = c.user_id
      where c.challenge_id = ch and c.day between w_from and w_to and s.withdrawn_at is null and s.given_at < closes group by c.user_id) q;
    select coalesce(bool_and(z.payload ->> 'status' = 'released'), true) into all_ok from public.club_releases z where z.kind = 'goal' and z.ref_id = gid and z.window_no < i;
    shared := clubx.goal_shared(gid);
    if people = 0 or (clubx.protect(jsonb_build_object('n', people), 10) ->> 'n') is null then
      pay := jsonb_build_object('status', 'withheld', 'why', 'fewer-than-10', 'window', i, 'from', w_from, 'to', w_to, 'days', null, 'cumulative', null, 'shared_total', shared, 'min', 10);
    else
      pay := jsonb_build_object('status', 'released', 'window', i, 'from', w_from, 'to', w_to, 'days', dsum,
        'cumulative', case when all_ok then shared + dsum else null end, 'cumulative_why', case when all_ok then null else 'earlier-window-withheld' end,
        'shared_total', shared + dsum, 'min', 10, 'cap', g.cap,
        'basis', 'Days members added themselves: checked on their own phones or self-reported. Not checked by QK.');
    end if;
    insert into public.club_releases (kind, ref_id, window_no, payload) values ('goal', gid, i, pay) on conflict on constraint club_releases_pkey do nothing;
  end loop;
  perform clubx.reward_eval(gid, 'window-release', u);
  return (select z.payload from public.club_releases z where z.kind = 'goal' and z.ref_id = gid and z.window_no = wn);
end $$;

/**
 * What a member or the coach sees of a goal: the founding rules, any corrections, the frozen window totals, the
 * reward status and (for a member) their own choice. gid is a goal id, or a club id for "this club's goal".
 * Nothing here is counted live.
 */
create or replace function public.club_goal_view(gid uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare u uuid := clubx.uid(); g public.club_goals; c uuid; pub boolean; mem boolean; n int; begin
  perform clubx.need('c8');
  select * into g from public.club_goals x where x.id = gid;
  c := coalesce(g.club_id, gid);
  pub := clubx.publisher(c, u); mem := (clubx.member(c, u)).id is not null;
  if not pub and not mem then raise exception 'club:not-member'; end if;
  if g.id is null then
    select * into g from public.club_goals x where x.club_id = c and x.withdrawn_at is null and (pub or x.started_at is not null) order by x.created_at desc limit 1;
    if g.id is null then return jsonb_build_object('goal', null); end if;
  end if;
  if g.started_at is null and not pub then raise exception 'club:not-member'; end if;
  select count(*)::int into n from public.club_goal_consents s where s.goal_id = g.id and s.withdrawn_at is null;
  return jsonb_build_object(
    'goal', jsonb_build_object('id', g.id, 'club', g.club_id, 'version', g.version, 'state', clubx.goal_state(g.id), 'target', g.target, 'cap', g.cap,
      'window_days', g.window_days, 'windows', g.window_count, 'starts_on', g.starts_on, 'ends_on', g.starts_on + g.window_days * g.window_count - 1, 'rules', g.rules,
      'corrections', (select coalesce(jsonb_agg(jsonb_build_object('version', x.version, 'at', x.at, 'rules_changed', x.rules_was <> x.rules_now,
          'target_was', case when x.target_was <> x.target_now then x.target_was end, 'target_now', case when x.target_was <> x.target_now then x.target_now end) order by x.version), '[]')
        from public.club_goal_corrections x where x.goal_id = g.id)),
    'consent', case when mem then (select jsonb_build_object('on', s.withdrawn_at is null, 'since', s.given_at) from public.club_goal_consents s where s.goal_id = g.id and s.user_id = u) else null end,
    'windows', (select coalesce(jsonb_agg(z.payload order by z.window_no), '[]') from public.club_releases z where z.kind = 'goal' and z.ref_id = g.id),
    'reward', clubx.reward_json(g.id, pub),
    'people', case when pub and n >= 10 then to_jsonb(n) else null end,
    'at', now());
end $$;

/**
 * Open the reward. Only an earned one, only after the shared total is added up again from the frozen windows and
 * still meets the target. Asking again gives the same answer and opens nothing twice. A reward that is locked,
 * corrected or expired is returned as it is.
 */
create or replace function public.club_reward_release(gid uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); g public.club_goals; w public.club_rewards; tot int; last_total int; begin
  select * into g from public.club_goals x where x.id = gid; if g.id is null then raise exception 'club:not-publisher'; end if;
  perform clubx.need_publisher(g.club_id, u); perform clubx.need('c8');
  select * into w from public.club_rewards x where x.goal_id = gid for update; if w.goal_id is null then raise exception 'club:not-live'; end if;
  if w.state = 'released' then return clubx.reward_json(gid, true); end if;
  if w.state in ('locked', 'earned') and w.expires_at <= now() then perform clubx.reward_eval(gid, 'expiry', u); return clubx.reward_json(gid, true); end if;
  if w.state <> 'earned' then return clubx.reward_json(gid, true); end if;
  tot := clubx.goal_shared(gid);
  select (z.payload ->> 'shared_total')::int into last_total from public.club_releases z where z.kind = 'goal' and z.ref_id = gid order by z.window_no desc limit 1;
  if g.withdrawn_at is not null or tot < g.target or last_total is distinct from tot then
    return clubx.reward_json(gid, true) || jsonb_build_object('held', 'reconcile');      -- the figures do not add up: nothing is opened
  end if;
  update public.club_rewards set state = 'released', released_at = now(), opened = opened + 1 where goal_id = gid and opened = 0;
  if found then insert into public.club_reward_events (goal_id, was, became, why, by_user) values (gid, 'earned', 'released', 'coach-release', u); end if;
  return clubx.reward_json(gid, true);
end $$;
/** Reverse or close a reward. A recorded new state: 'corrected' (from earned or released) or 'expired' (from locked or earned). Works with the switch off. */
create or replace function public.club_reward_correct(gid uuid, to_state text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); g public.club_goals; w public.club_rewards; want text := to_state; begin
  select * into g from public.club_goals x where x.id = gid; if g.id is null then raise exception 'club:not-publisher'; end if;
  perform clubx.need_publisher(g.club_id, u);
  if want is null or want not in ('corrected', 'expired') then raise exception 'club:action'; end if;
  select * into w from public.club_rewards x where x.goal_id = gid for update; if w.goal_id is null then raise exception 'club:not-live'; end if;
  if w.state = want then return clubx.reward_json(gid, true); end if;
  if (want = 'corrected' and w.state not in ('earned', 'released')) or (want = 'expired' and w.state not in ('locked', 'earned')) then raise exception 'club:state'; end if;
  update public.club_rewards set state = want where goal_id = gid;
  insert into public.club_reward_events (goal_id, was, became, why, by_user) values (gid, w.state, want, 'coach-correction', u);
  return clubx.reward_json(gid, true);
end $$;

/* ------------------------------------------------ C10 · verified local updates ------------------------------------------------ */
/** The approved venues of the clubs I am in, which ones I chose, and my own reports. With the switch off: only what I chose, so I can still remove it. */
create or replace function public.club_venues() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare u uuid := clubx.uid(); live boolean := clubx.is_on('c10'); begin
  return jsonb_build_object('on', live,
    'venues', (select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'club', v.club_id, 'name', v.name, 'area', v.area,
        'picked', exists (select 1 from public.club_venue_picks k where k.venue_id = v.id and k.user_id = u)) order by v.name), '[]')
      from public.club_venues v where v.active and (clubx.member(v.club_id, u)).id is not null
        and (live or exists (select 1 from public.club_venue_picks k where k.venue_id = v.id and k.user_id = u))),
    'my_reports', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'venue', r.venue_id, 'equipment', r.equipment, 'status', r.status, 'state', r.state, 'at', r.reported_at) order by r.reported_at desc), '[]')
      from public.club_venue_reports r where r.reporter = u));
end $$;
/** Choose a venue, or remove my choice. Removing always works. */
create or replace function public.club_venue_pick(vid uuid, is_on boolean default true) returns boolean
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); v public.club_venues; begin
  if not is_on then delete from public.club_venue_picks where venue_id = vid and user_id = u; return found; end if;
  perform clubx.need('c10');
  select * into v from public.club_venues x where x.id = vid and x.active; if v.id is null then raise exception 'club:not-venue'; end if;
  perform clubx.need_member(v.club_id, u); perform clubx.rate(u, 'venue-pick', 20, interval '1 day');
  insert into public.club_venue_picks (venue_id, user_id) values (vid, u) on conflict do nothing;
  return true;
end $$;
/**
 * Report a kind of equipment as unavailable at a venue I chose. Fixed fields only. The report is pending: nobody sees
 * it until a reviewer has checked it. When the same thing is already reported the answer says so and nothing is added
 * (returned, not raised, so the try still counts towards the daily limit).
 */
create or replace function public.club_venue_report(vid uuid, what text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); v public.club_venues; rid uuid; begin
  perform clubx.need('c10');
  select * into v from public.club_venues x where x.id = vid and x.active; if v.id is null then raise exception 'club:not-venue'; end if;
  perform clubx.need_member(v.club_id, u);
  if not exists (select 1 from public.club_venue_picks k where k.venue_id = vid and k.user_id = u) then raise exception 'club:not-venue'; end if;
  if what is null or not (what = any (array['squat-rack', 'bench', 'cable', 'leg-press', 'smith', 'treadmill', 'rower', 'dumbbells', 'barbell', 'pull-up-bar'])) then raise exception 'club:action'; end if;
  perform clubx.rate(u, 'venue-report', 5, interval '1 day');
  if exists (select 1 from public.club_venue_reports r where r.venue_id = vid and r.equipment = what and (r.state = 'pending' or (r.state = 'verified' and r.expires_at > now()))) then
    return jsonb_build_object('ok', true, 'duplicate', true);
  end if;
  insert into public.club_venue_reports (venue_id, reporter, equipment) values (vid, u, what) returning id into rid;
  return jsonb_build_object('ok', true, 'id', rid, 'state', 'pending');
end $$;
/** Take my own report back. Always allowed. A checked update made from it stops showing at once. */
create or replace function public.club_venue_report_withdraw(rep uuid) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  update public.club_venue_reports set state = 'withdrawn', withdrawn_at = now() where id = rep and reporter = clubx.uid() and state in ('pending', 'verified');
  return found;
end $$;
/**
 * A reviewer's decision on one report. The reviewer holds a live moderator or publisher role in the venue's club and
 * is never the reporter.
 *   verify   pending → verified: says how it was checked (src) and for how many days it stands (1 to 14, default 3)
 *   correct  verified → a new version with a new check and a new end date
 *   clear    verified and disputed → shown again
 *   reject | withdraw | dispute   take it down or hold it back. These work with the switch off.
 */
create or replace function public.club_venue_review(rep uuid, action text, src text default null, days int default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); r public.club_venue_reports; c uuid; d int := coalesce(days, 3); begin
  select * into r from public.club_venue_reports x where x.id = rep; if r.id is null then raise exception 'club:not-publisher'; end if;
  select v.club_id into c from public.club_venues v where v.id = r.venue_id;
  if not clubx.moderator(c, u) then raise exception 'club:not-publisher'; end if;
  if action = 'reject' then
    if r.state <> 'pending' then raise exception 'club:state'; end if;
    update public.club_venue_reports set state = 'rejected', reviewed_by = case when r.reporter = u then null else u end, reviewed_at = now() where id = rep;
  elsif action = 'withdraw' then
    if r.state not in ('pending', 'verified') then raise exception 'club:state'; end if;
    update public.club_venue_reports set state = 'withdrawn', withdrawn_at = now() where id = rep;
  elsif action = 'dispute' then
    if r.state <> 'verified' then raise exception 'club:state'; end if;
    update public.club_venue_reports set disputed_at = coalesce(disputed_at, now()) where id = rep;
  elsif action in ('verify', 'correct', 'clear') then
    perform clubx.need('c10'); perform clubx.rate(u, 'venue-review', 200, interval '1 day');
    if r.reporter = u then raise exception 'club:state'; end if;                      -- a report is never checked by the person who made it
    if action = 'clear' then
      if r.state <> 'verified' or r.disputed_at is null then raise exception 'club:state'; end if;
      update public.club_venue_reports set disputed_at = null, reviewed_by = u, reviewed_at = now() where id = rep;
    else
      if (action = 'verify' and r.state <> 'pending') or (action = 'correct' and r.state <> 'verified') then raise exception 'club:state'; end if;
      if src is null or not (src = any (array['staff-confirmed', 'reviewer-visit', 'venue-notice'])) then raise exception 'club:action'; end if;
      if d < 1 or d > 14 then raise exception 'club:dates'; end if;
      update public.club_venue_reports set state = 'verified', source = src, reviewed_by = u, reviewed_at = now(), expires_at = now() + make_interval(days => d),
        disputed_at = null, version = case when action = 'correct' then version + 1 else version end where id = rep;
    end if;
  else raise exception 'club:action'; end if;
  select * into r from public.club_venue_reports x where x.id = rep;
  return jsonb_build_object('id', r.id, 'state', r.state, 'version', r.version, 'source', r.source, 'reviewed_at', r.reviewed_at, 'expires_at', r.expires_at, 'disputed', r.disputed_at is not null);
end $$;
/** The checked updates for the venues I chose, in clubs I am still in. Never who reported one. */
create or replace function public.club_venue_updates() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare u uuid := clubx.uid(); begin
  perform clubx.need('c10');
  return (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'venue', v.id, 'venue_name', v.name, 'equipment', r.equipment, 'status', r.status, 'scope', r.scope,
      'state', r.state, 'disputed', false, 'version', r.version, 'source', r.source, 'reviewed_at', r.reviewed_at, 'expires_at', r.expires_at,
      'basis', 'Reported by a member and checked by a reviewer.') order by r.reviewed_at desc), '[]')
    from public.club_venue_reports r join public.club_venues v on v.id = r.venue_id
    where clubx.venue_shown(r.id) and (clubx.member(v.club_id, u)).id is not null
      and exists (select 1 from public.club_venue_picks k where k.venue_id = v.id and k.user_id = u));
end $$;
/** The reviewer's list: reports waiting, and checked ones that are disputed or reported. The item only, never the people. */
create or replace function public.club_venue_queue() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare u uuid := clubx.uid(); begin
  if not exists (select 1 from public.club_roles x where x.user_id = u and x.role in ('moderator', 'publisher') and x.revoked_at is null) then raise exception 'club:not-publisher'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'venue', v.id, 'venue_name', v.name, 'equipment', r.equipment, 'status', r.status, 'state', r.state, 'version', r.version,
      'at', r.reported_at, 'expires_at', r.expires_at, 'expired', r.expires_at is not null and r.expires_at <= now(), 'disputed', r.disputed_at is not null,
      'flags', (select count(*)::int from public.club_reports x where x.kind = 'local' and x.ref_id = r.id and x.state = 'open')) order by r.reported_at), '[]')
    from public.club_venue_reports r join public.club_venues v on v.id = r.venue_id
    where clubx.moderator(v.club_id, u) and (r.state = 'pending' or (r.state = 'verified' and r.expires_at > now()
      and (r.disputed_at is not null or exists (select 1 from public.club_reports x where x.kind = 'local' and x.ref_id = r.id and x.state = 'open')))));
end $$;

/* ------------------------------------------------ my data (stage C) ------------------------------------------------ */
create or replace function public.club_c_export() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'goal_choices', (select coalesce(jsonb_agg(jsonb_build_object('goal', s.goal_id, 'given_at', s.given_at, 'withdrawn_at', s.withdrawn_at)), '[]') from public.club_goal_consents s where s.user_id = auth.uid()),
    'venues', (select coalesce(jsonb_agg(jsonb_build_object('venue', k.venue_id, 'picked_at', k.picked_at)), '[]') from public.club_venue_picks k where k.user_id = auth.uid()),
    'venue_reports', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'venue', r.venue_id, 'equipment', r.equipment, 'status', r.status, 'state', r.state, 'at', r.reported_at)), '[]') from public.club_venue_reports r where r.reporter = auth.uid())) $$;
/** Remove my goal choices, my venues and my reports. Totals already shared stay as shared (they name nobody). */
create or replace function public.club_c_delete_mine() returns boolean
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); begin
  delete from public.club_goal_consents where user_id = u; delete from public.club_venue_picks where user_id = u;
  delete from public.club_reports x where x.kind = 'local' and (x.reporter = u or x.ref_id in (select r.id from public.club_venue_reports r where r.reporter = u));
  delete from public.club_venue_reports where reporter = u;
  delete from public.club_attempts where uid = u and kind in ('goal', 'goal-consent', 'venue-pick', 'venue-report', 'venue-review');
  return true;
end $$;

/* ------------------------------------------------ who may call what ------------------------------------------------ */
do $g$ declare f text; begin
  foreach f in array array[
    'club_goal_save(jsonb)', 'club_goal_consent(uuid, boolean)', 'club_goal_release(uuid, int)', 'club_goal_view(uuid)', 'club_reward_release(uuid)', 'club_reward_correct(uuid, text)',
    'club_venues()', 'club_venue_pick(uuid, boolean)', 'club_venue_report(uuid, text)', 'club_venue_report_withdraw(uuid)', 'club_venue_review(uuid, text, text, int)',
    'club_venue_updates()', 'club_venue_queue()', 'club_c_export()', 'club_c_delete_mine()'] loop
    execute format('revoke execute on function public.%s from public', f);
    if exists (select 1 from pg_roles where rolname = 'anon') then execute format('revoke execute on function public.%s from anon', f); end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') then execute format('grant execute on function public.%s to authenticated', f); end if;
  end loop;
end $g$;
