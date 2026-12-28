-- Hybrid athlete: shared runs, segments, social, safety beacon and the community heatmap.
-- Flag-off: the app only talks to these tables when js/cloud-config.js cloudOn() is true AND the person turns
-- "runCloud" on. Run once in the Supabase SQL editor after supabase/schema.sql. Row-level security on every table.
--
-- Privacy rules enforced here as well as in the app (docs/hybrid.md, "Privacy"):
--   * A shared run never stores raw GPS. The app uploads only privacy-trimmed pieces (js/runprivacy.js sharedRun).
--   * Under-18s (or no age given) cannot share a map, start a beacon, or appear in the community heatmap.
--   * Shared runs are visible to followers / the same club only; no public reads.
--   * The community heatmap is an aggregate: a tile is returned only when 3 or more different people ran there.

alter table public.profiles add column if not exists age smallint check (age between 13 and 100); -- same definition as supabase/schema.sql

create or replace function public.is_adult(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select age >= 18 from public.profiles where id = uid), false);
$$;

-- Follows, blocks and reports
create table if not exists public.run_follows (
  follower uuid not null references auth.users (id) on delete cascade,
  followee uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower, followee), check (follower <> followee)
);
create table if not exists public.run_blocks (
  blocker uuid not null references auth.users (id) on delete cascade,
  blocked uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked)
);
create table if not exists public.run_reports (
  id bigint generated always as identity primary key,
  reporter uuid not null references auth.users (id) on delete cascade,
  reported uuid references auth.users (id) on delete set null,
  run_id uuid,
  reason text not null check (char_length(reason) <= 300),
  created_at timestamptz not null default now()
);
create or replace function public.run_blocked_between(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.run_blocks where (blocker = a and blocked = b) or (blocker = b and blocked = a));
$$;

-- Clubs
create table if not exists public.run_clubs (
  id text primary key, name text not null, owner uuid references auth.users (id) on delete set null
);
insert into public.run_clubs (id, name) values ('qk-hybrid', 'QK Hybrid Club'), ('qk-run', 'QK Run Club') on conflict do nothing;
create table if not exists public.run_club_members (
  club_id text not null references public.run_clubs (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (club_id, user_id)
);
create or replace function public.shares_club(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.run_club_members x join public.run_club_members y using (club_id) where x.user_id = a and y.user_id = b);
$$;

-- Shared runs (stats always; map pieces only when the owner chose a map and is an adult)
create table if not exists public.shared_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  at timestamptz not null,
  title text check (char_length(title) <= 60),
  dist_m int not null check (dist_m >= 0),
  moving_s int not null check (moving_s >= 0),
  splits jsonb not null default '[]',
  elev_gain int,
  pieces jsonb,          -- privacy-trimmed line pieces, or null (no map)
  circles jsonb,         -- shaded zone circles (offset centres), drawn instead of the hidden route
  heat_opt_in boolean not null default false,
  created_at timestamptz not null default now(),
  check (pieces is null or public.is_adult(user_id))
);
create index if not exists shared_runs_user_at on public.shared_runs (user_id, at desc);
create or replace function public.can_see_run(owner uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select owner = auth.uid() or (not public.run_blocked_between(owner, auth.uid()) and (
    exists (select 1 from public.run_follows where follower = auth.uid() and followee = owner)
    or public.shares_club(owner, auth.uid()) or public.is_my_client(owner)));
$$;

create table if not exists public.run_kudos (
  run_id uuid not null references public.shared_runs (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  primary key (run_id, user_id)
);
create table if not exists public.run_comments (
  id bigint generated always as identity primary key,
  run_id uuid not null references public.shared_runs (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);

-- Segments and efforts (leaderboards stay among people who can see each other's runs)
create table if not exists public.run_segments (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) <= 40),
  dist_m int not null,
  pts jsonb not null,
  club_id text references public.run_clubs (id) on delete set null
);
create table if not exists public.run_segment_efforts (
  id bigint generated always as identity primary key,
  segment_id uuid not null references public.run_segments (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  secs int not null check (secs > 0),
  at timestamptz not null
);
create index if not exists seg_efforts_seg on public.run_segment_efforts (segment_id, secs);

-- Monthly challenges
create table if not exists public.run_challenges (
  id text primary key, month date not null, name text not null, kind text not null check (kind in ('km', 'mins', 'days')), target numeric not null
);
create table if not exists public.run_challenge_entries (
  challenge_id text not null references public.run_challenges (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  progress numeric not null default 0, done boolean not null default false,
  primary key (challenge_id, user_id)
);

-- Safety beacon: timed, revocable, adults only. Contacts open it with the random token.
create table if not exists public.run_beacons (
  token text primary key check (char_length(token) >= 24),
  user_id uuid not null references auth.users (id) on delete cascade,
  expires_at timestamptz not null,
  revoked boolean not null default false,
  last_lat double precision, last_lng double precision, last_at timestamptz,
  check (public.is_adult(user_id)),
  check (expires_at <= now() + interval '4 hours 5 minutes')
);
create or replace function public.beacon_position(t text) returns table (lat double precision, lng double precision, at timestamptz)
language sql stable security definer set search_path = public as $$
  select last_lat, last_lng, last_at from public.run_beacons where token = t and not revoked and now() < expires_at;
$$;

-- Community heatmap: aggregate only, opted-in adults only, tiles with >= 3 different people.
create or replace function public.community_heat(min_lat double precision, min_lng double precision, max_lat double precision, max_lng double precision)
returns table (tile text, people int)
language sql stable security definer set search_path = public as $$
  with pts as (
    select r.user_id, floor((p->>'lat')::float8 / 0.0004)::bigint as a, floor((p->>'lng')::float8 / 0.0004)::bigint as b
    from public.shared_runs r, jsonb_array_elements(coalesce(r.pieces, '[]')) pc, jsonb_array_elements(pc) p
    where r.heat_opt_in and public.is_adult(r.user_id)
      and (p->>'lat')::float8 between min_lat and max_lat and (p->>'lng')::float8 between min_lng and max_lng
  )
  select a || ':' || b, count(distinct user_id)::int from pts group by a, b having count(distinct user_id) >= 3;
$$;

-- Row-level security
alter table public.run_follows enable row level security;
alter table public.run_blocks enable row level security;
alter table public.run_reports enable row level security;
alter table public.run_clubs enable row level security;
alter table public.run_club_members enable row level security;
alter table public.shared_runs enable row level security;
alter table public.run_kudos enable row level security;
alter table public.run_comments enable row level security;
alter table public.run_segments enable row level security;
alter table public.run_segment_efforts enable row level security;
alter table public.run_challenges enable row level security;
alter table public.run_challenge_entries enable row level security;
alter table public.run_beacons enable row level security;

create policy "own follows" on public.run_follows for all using (follower = auth.uid()) with check (follower = auth.uid() and not public.run_blocked_between(follower, followee));
create policy "see who follows me" on public.run_follows for select using (followee = auth.uid());
create policy "own blocks" on public.run_blocks for all using (blocker = auth.uid()) with check (blocker = auth.uid());
create policy "file reports" on public.run_reports for insert with check (reporter = auth.uid());
create policy "read own reports" on public.run_reports for select using (reporter = auth.uid());
create policy "clubs are listed" on public.run_clubs for select using (auth.uid() is not null);
create policy "own membership" on public.run_club_members for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "see club mates" on public.run_club_members for select using (public.shares_club(user_id, auth.uid()));
create policy "own shared runs" on public.shared_runs for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "followers and club see runs" on public.shared_runs for select using (public.can_see_run(user_id));
create policy "kudos on visible runs" on public.run_kudos for select using (exists (select 1 from public.shared_runs r where r.id = run_id and public.can_see_run(r.user_id)));
create policy "give own kudos" on public.run_kudos for insert with check (user_id = auth.uid() and exists (select 1 from public.shared_runs r where r.id = run_id and public.can_see_run(r.user_id)));
create policy "take back own kudos" on public.run_kudos for delete using (user_id = auth.uid());
create policy "comments on visible runs" on public.run_comments for select using (exists (select 1 from public.shared_runs r where r.id = run_id and public.can_see_run(r.user_id)));
create policy "write own comments" on public.run_comments for insert with check (user_id = auth.uid() and exists (select 1 from public.shared_runs r where r.id = run_id and public.can_see_run(r.user_id)));
create policy "delete own comments or on own run" on public.run_comments for delete using (user_id = auth.uid() or exists (select 1 from public.shared_runs r where r.id = run_id and r.user_id = auth.uid()));
create policy "own segments" on public.run_segments for all using (owner = auth.uid()) with check (owner = auth.uid());
create policy "club segments" on public.run_segments for select using (club_id is not null and exists (select 1 from public.run_club_members m where m.club_id = run_segments.club_id and m.user_id = auth.uid()));
create policy "own efforts" on public.run_segment_efforts for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "visible efforts" on public.run_segment_efforts for select using (public.can_see_run(user_id));
create policy "challenges are listed" on public.run_challenges for select using (auth.uid() is not null);
create policy "own challenge entries" on public.run_challenge_entries for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own beacons" on public.run_beacons for all using (user_id = auth.uid()) with check (user_id = auth.uid());
-- Contacts read a beacon only through beacon_position(token); there is no select policy for anyone else.
