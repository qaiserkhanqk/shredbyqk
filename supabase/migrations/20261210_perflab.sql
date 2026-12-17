-- Performance Lab, coach first (js/perflab.js, js/perflab-cloud.js, js/coach-perflab.js).
-- Run once in the Supabase SQL editor AFTER supabase/schema.sql (needs public.profiles and gen_random_uuid()).
-- Row-level security on every table. The rules:
--   * QK (a coach account) owns clubs and adds each club's coaches and analysts (perf_add_staff).
--   * Athletes join a club with its code (perf_join_club). A club analyst or coach can also add athletes who have no app account.
--   * A test (the full OpenSim report + the app's automatic draft) is readable by that club's staff ONLY.
--     Athletes can never read perf_tests: not the report, the flags, the "why" numbers or an unapproved draft.
--   * The athlete reads perf_releases: the approved version only, written by perf_approve (club coaches only).
--   * No upload without consent: adults (18+, from date of birth) agree themselves; under-18s need a recorded parent
--     or guardian agreement. Unknown date of birth = no upload. Enforced on insert into perf_tests.
--   * Video is never stored anywhere: the server deletes it after reading frames; only numbers are kept here.

create table if not exists public.perf_clubs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  invite_code text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 8)),
  retest_days int not null default 42 check (retest_days between 7 and 365),
  created_at timestamptz not null default now()
);
create table if not exists public.perf_staff (
  club_id uuid not null references public.perf_clubs (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('coach', 'analyst')),
  primary key (club_id, user_id)
);
create table if not exists public.perf_athletes (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.perf_clubs (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete set null, -- the athlete's own app account, when they have one
  name text not null check (char_length(name) between 1 and 80),
  birth_date date check (birth_date > date '1920-01-01'),
  team text check (char_length(team) <= 60), position text check (char_length(position) <= 60),
  height_cm int check (height_cm between 100 and 230),
  adult_consent_at timestamptz, adult_consent_version int,
  parent_consent_at timestamptz, parent_consent_by text check (char_length(parent_consent_by) <= 80),
  parent_consent_recorded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (club_id, user_id)
);
create table if not exists public.perf_tests (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.perf_clubs (id) on delete cascade,
  athlete_id uuid not null references public.perf_athletes (id) on delete cascade,
  recorded_by uuid references public.profiles (id) on delete set null,
  at timestamptz not null default now(),
  preset text not null check (preset in ('squat', 'sprint', 'bowling', 'kick', 'other')),
  engine text check (char_length(engine) <= 80),
  key_numbers jsonb not null default '[]',
  report jsonb not null check (pg_column_size(report) < 300000), -- angles, left/right, flags, thinned curves; numbers only
  draft jsonb check (pg_column_size(draft) < 50000),             -- the app's automatic draft, edited by the coach
  status text not null default 'review' check (status in ('review', 'released')),
  released_at timestamptz
);
create index if not exists perf_tests_club on public.perf_tests (club_id, at desc);
create index if not exists perf_tests_athlete on public.perf_tests (athlete_id, at desc);
create table if not exists public.perf_releases (
  test_id uuid primary key references public.perf_tests (id) on delete cascade,
  athlete_id uuid not null references public.perf_athletes (id) on delete cascade,
  club_id uuid not null references public.perf_clubs (id) on delete cascade,
  at timestamptz not null, preset text not null,
  content jsonb not null check (jsonb_typeof(content -> 'findings') = 'array' and jsonb_array_length(content -> 'findings') between 1 and 5),
  released_by uuid references public.profiles (id) on delete set null,
  released_at timestamptz not null default now()
);
create index if not exists perf_releases_athlete on public.perf_releases (athlete_id, at desc);

-- Helpers (security definer so policies don't recurse through each other's RLS).
create or replace function public.perf_is_staff(club uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perf_clubs c where c.id = club and c.owner_id = auth.uid())
      or exists (select 1 from public.perf_staff s where s.club_id = club and s.user_id = auth.uid());
$$;
create or replace function public.perf_is_coach(club uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perf_clubs c where c.id = club and c.owner_id = auth.uid())
      or exists (select 1 from public.perf_staff s where s.club_id = club and s.user_id = auth.uid() and s.role = 'coach');
$$;
create or replace function public.perf_is_me(aid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perf_athletes a where a.id = aid and a.user_id = auth.uid());
$$;
create or replace function public.perf_age(birth date) returns int language sql stable as $$
  select case when birth is null then null else extract(year from age(current_date, birth))::int end;
$$;
/** Consent in place for this athlete? Adults: their own agreement (current wording). Under 18: a parent's. */
create or replace function public.perf_can_upload(aid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select case when public.perf_age(a.birth_date) is null then false
                               when public.perf_age(a.birth_date) >= 18 then a.adult_consent_at is not null and a.adult_consent_version = 1
                               else a.parent_consent_at is not null end
                   from public.perf_athletes a where a.id = aid), false);
$$;

alter table public.perf_clubs enable row level security;
alter table public.perf_staff enable row level security;
alter table public.perf_athletes enable row level security;
alter table public.perf_tests enable row level security;
alter table public.perf_releases enable row level security;

-- Clubs: staff read; only a coach account creates (and owns) a club.
drop policy if exists "perf clubs read" on public.perf_clubs;
create policy "perf clubs read" on public.perf_clubs for select using (public.perf_is_staff(id));
drop policy if exists "perf clubs owner" on public.perf_clubs;
create policy "perf clubs owner" on public.perf_clubs for all using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'coach'));

-- Staff: club staff read the list; only the club owner changes it.
drop policy if exists "perf staff read" on public.perf_staff;
create policy "perf staff read" on public.perf_staff for select using (public.perf_is_staff(club_id));
drop policy if exists "perf staff owner" on public.perf_staff;
create policy "perf staff owner" on public.perf_staff for all
  using (exists (select 1 from public.perf_clubs c where c.id = club_id and c.owner_id = auth.uid()))
  with check (exists (select 1 from public.perf_clubs c where c.id = club_id and c.owner_id = auth.uid()));

-- Athletes: staff read and manage their club's roster; an athlete reads their own row (consent changes go through functions).
drop policy if exists "perf athletes staff" on public.perf_athletes;
create policy "perf athletes staff" on public.perf_athletes for all using (public.perf_is_staff(club_id)) with check (public.perf_is_staff(club_id));
drop policy if exists "perf athletes self" on public.perf_athletes;
create policy "perf athletes self" on public.perf_athletes for select using (user_id = auth.uid());

-- Consent can't be typed in by staff or the athlete: only the consent functions below change it.
create or replace function public.perf_athletes_guard() returns trigger language plpgsql as $$
begin
  if current_setting('perf.consent', true) is distinct from 'on' then
    if tg_op = 'INSERT' and (new.adult_consent_at is not null or new.parent_consent_at is not null or new.adult_consent_version is not null or new.parent_consent_by is not null) then
      raise exception 'Consent is recorded through the consent step, not typed in.';
    end if;
    if tg_op = 'UPDATE' and (new.adult_consent_at is distinct from old.adult_consent_at or new.adult_consent_version is distinct from old.adult_consent_version
       or new.parent_consent_at is distinct from old.parent_consent_at or new.parent_consent_by is distinct from old.parent_consent_by
       or new.birth_date is distinct from old.birth_date and (old.adult_consent_at is not null or old.parent_consent_at is not null)
       or new.user_id is distinct from old.user_id) then
      raise exception 'Consent, date of birth after consent, and the linked account change only through the consent step.';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists perf_athletes_guard on public.perf_athletes;
create trigger perf_athletes_guard before insert or update on public.perf_athletes for each row execute function public.perf_athletes_guard();

-- Tests: staff only. Insert by staff or by the athlete themselves, always as 'review', only with consent.
drop policy if exists "perf tests staff read" on public.perf_tests;
create policy "perf tests staff read" on public.perf_tests for select using (public.perf_is_staff(club_id));
drop policy if exists "perf tests insert" on public.perf_tests;
create policy "perf tests insert" on public.perf_tests for insert with check (
  status = 'review' and released_at is null and recorded_by = auth.uid()
  and (public.perf_is_staff(club_id) or public.perf_is_me(athlete_id))
  and exists (select 1 from public.perf_athletes a where a.id = athlete_id and a.club_id = perf_tests.club_id)
  and public.perf_can_upload(athlete_id));
drop policy if exists "perf tests coach edits" on public.perf_tests;
create policy "perf tests coach edits" on public.perf_tests for update using (public.perf_is_coach(club_id)) with check (public.perf_is_coach(club_id));
drop policy if exists "perf tests coach deletes" on public.perf_tests;
create policy "perf tests coach deletes" on public.perf_tests for delete using (public.perf_is_coach(club_id));
-- Coaches edit only the draft directly; the report, athlete, club and status change only through perf_approve.
create or replace function public.perf_tests_guard() returns trigger language plpgsql as $$
begin
  if current_setting('perf.approving', true) is distinct from 'on' and (
     new.report is distinct from old.report or new.athlete_id is distinct from old.athlete_id or new.club_id is distinct from old.club_id
     or new.status is distinct from old.status or new.released_at is distinct from old.released_at or new.key_numbers is distinct from old.key_numbers) then
    raise exception 'Only the draft can be edited. Use Approve & send to release.';
  end if;
  return new;
end $$;
drop trigger if exists perf_tests_guard on public.perf_tests;
create trigger perf_tests_guard before update on public.perf_tests for each row execute function public.perf_tests_guard();

-- Releases: the athlete reads their own; staff read their club's. No direct writes (perf_approve only).
drop policy if exists "perf releases athlete" on public.perf_releases;
create policy "perf releases athlete" on public.perf_releases for select using (public.perf_is_me(athlete_id));
drop policy if exists "perf releases staff" on public.perf_releases;
create policy "perf releases staff" on public.perf_releases for select using (public.perf_is_staff(club_id));

-- ---- Functions the app calls ----

/** Approve & send (club coaches only): saves the final draft, writes the athlete's version, marks the test released. */
create or replace function public.perf_approve(tid uuid, new_draft jsonb, content jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare t public.perf_tests;
begin
  select * into t from public.perf_tests where id = tid;
  if t.id is null or not public.perf_is_coach(t.club_id) then raise exception 'Only the club coach can approve this test.'; end if;
  if jsonb_typeof(content -> 'findings') is distinct from 'array' or jsonb_array_length(content -> 'findings') not between 1 and 5 then raise exception 'One to five findings.'; end if;
  if content::text ~* '\m(diagnos\w*|cure[sd]?|treat(s|ed|ing|ment)?|prevent\w*|accura\w+|validated|guarantee\w*)\M' then raise exception 'Rephrase: coaching estimates, not medical findings.'; end if;
  perform set_config('perf.approving', 'on', true);
  update public.perf_tests set draft = new_draft, status = 'released', released_at = now() where id = tid;
  insert into public.perf_releases (test_id, athlete_id, club_id, at, preset, content, released_by)
    values (t.id, t.athlete_id, t.club_id, t.at, t.preset, content, auth.uid())
    on conflict (test_id) do update set content = excluded.content, released_by = excluded.released_by, released_at = now();
  perform set_config('perf.approving', 'off', true);
end $$;

/** How many of my tests are waiting for the coach (the athlete can't read perf_tests, so a count only). */
create or replace function public.perf_waiting() returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.perf_tests t join public.perf_athletes a on a.id = t.athlete_id where a.user_id = auth.uid() and t.status = 'review';
$$;

/** Athlete joins a club with its code. Returns the athlete id (the existing one if already joined). */
create or replace function public.perf_join_club(code text, athlete_name text, birth date default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare c uuid; aid uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  select id into c from public.perf_clubs where invite_code = upper(trim(code));
  if c is null then raise exception 'That club code wasn''t found.'; end if;
  select id into aid from public.perf_athletes where club_id = c and user_id = auth.uid();
  if aid is null then
    insert into public.perf_athletes (club_id, user_id, name, birth_date) values (c, auth.uid(), left(coalesce(nullif(trim(athlete_name), ''), 'Athlete'), 80), birth) returning id into aid;
  end if;
  return aid;
end $$;

/** Adult athlete agrees (18+ only, from their date of birth). */
create or replace function public.perf_give_consent() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  perform set_config('perf.consent', 'on', true);
  update public.perf_athletes set adult_consent_at = now(), adult_consent_version = 1
    where user_id = auth.uid() and public.perf_age(birth_date) >= 18;
  get diagnostics n = row_count;
  perform set_config('perf.consent', 'off', true);
  return n;
end $$;
create or replace function public.perf_withdraw_consent() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  perform set_config('perf.consent', 'on', true);
  update public.perf_athletes set adult_consent_at = null, adult_consent_version = null, parent_consent_at = null, parent_consent_by = null, parent_consent_recorded_by = null
    where user_id = auth.uid();
  get diagnostics n = row_count;
  perform set_config('perf.consent', 'off', true);
  return n;
end $$;
/** Parent or guardian agreement for an under-18 athlete, recorded by the athlete's own account (with the parent present) or club staff. */
create or replace function public.perf_parent_consent(aid uuid, parent_name text) returns void
language plpgsql security definer set search_path = public as $$
declare a public.perf_athletes;
begin
  select * into a from public.perf_athletes where id = aid;
  if a.id is null or not (a.user_id = auth.uid() or public.perf_is_staff(a.club_id)) then raise exception 'Not allowed.'; end if;
  if coalesce(public.perf_age(a.birth_date), 0) >= 18 or a.birth_date is null then raise exception 'Parent agreement is for under-18s with a date of birth.'; end if;
  if char_length(trim(coalesce(parent_name, ''))) = 0 then raise exception 'Add the parent or guardian''s name.'; end if;
  perform set_config('perf.consent', 'on', true);
  update public.perf_athletes set parent_consent_at = now(), parent_consent_by = left(trim(parent_name), 80), parent_consent_recorded_by = auth.uid() where id = aid;
  perform set_config('perf.consent', 'off', true);
end $$;

/** Club owner adds a coach or analyst by their account email. */
create or replace function public.perf_add_staff(club uuid, email text, staff_role text) returns void
language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  if not exists (select 1 from public.perf_clubs c where c.id = club and c.owner_id = auth.uid()) then raise exception 'Only the club owner can add staff.'; end if;
  if staff_role not in ('coach', 'analyst') then raise exception 'Role is coach or analyst.'; end if;
  select id into u from auth.users where lower(auth.users.email) = lower(trim(perf_add_staff.email));
  if u is null then raise exception 'No account with that email yet: ask them to sign in to the app once.'; end if;
  insert into public.perf_staff (club_id, user_id, role) values (club, u, staff_role) on conflict (club_id, user_id) do update set role = excluded.role;
end $$;
