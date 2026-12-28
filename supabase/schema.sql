-- Shred by QK: coach dashboard database. Paste this whole file into Supabase → SQL Editor → Run, once.
-- Privacy is enforced by the database (row-level security), not by the app:
--   * A client can only read and write their own rows.
--   * A coach can only READ the rows of clients who joined with that coach's invite code.
--   * No video or body landmarks are ever stored: only numbers (sets, reps, weights, form scores, check-ins).

-- People: every signed-in user has one profile row. Coaches have role 'coach' and an invite code.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'client' check (role in ('client', 'coach')),
  name text,
  invite_code text unique,                 -- coaches only: what clients type to join
  coach_id uuid references public.profiles (id) on delete set null,
  goal text,
  program jsonb,                           -- { id, block, start, blockStart, plan? }
  plan jsonb,                              -- { days: [0..6], time, place }
  weekly_goal int,
  last_seen timestamptz,
  created_at timestamptz not null default now()
);

-- Sets: one row per logged set (camera or guided).
create table if not exists public.sessions (
  client_id uuid not null references public.profiles (id) on delete cascade,
  at timestamptz not null,
  ex text not null,
  name text,
  reps int,
  good int,
  kg numeric,
  secs int,
  target int,
  guided boolean default false,
  faults jsonb,
  vl numeric,
  primary key (client_id, at, ex)
);

-- Morning check-ins (readiness).
create table if not exists public.checkins (
  client_id uuid not null references public.profiles (id) on delete cascade,
  at timestamptz not null,
  data jsonb,
  primary key (client_id, at)
);

-- App opens: what "logged in today" is based on.
create table if not exists public.events (
  client_id uuid not null references public.profiles (id) on delete cascade,
  at timestamptz not null default now(),
  kind text not null default 'open',
  primary key (client_id, at, kind)
);

-- Food: one row per day (totals and what was eaten; no photos), and places a client added.
alter table public.profiles add column if not exists food_week jsonb;  -- QK's weekly food report, summarised
alter table public.profiles add column if not exists care jsonb;       -- sore areas, rough days this week, travel, Ramadan, moodLow (lowest-mood days in a row, 3+; labels and counts only, never mood notes)
create table if not exists public.food_days (
  client_id uuid not null references public.profiles (id) on delete cascade,
  at date not null,
  kcal int, protein int, carbs int, fat int,
  water int, steps int,
  items jsonb,                             -- [{ meal, name, label, kcal, src }]
  primary key (client_id, at)
);
create table if not exists public.places (
  client_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  items jsonb,                             -- [{ name, dish, opts }], each tied to a dish model
  updated_at timestamptz not null default now(),
  primary key (client_id, name)
);

-- Coach → client messages (cheers and nudges). QK reads them out when the client opens the app.
create table if not exists public.messages (
  id bigint generated always as identity primary key,
  coach_id uuid not null references public.profiles (id) on delete cascade,
  client_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null default 'cheer' check (kind in ('cheer', 'nudge', 'note')),
  body text not null check (char_length(body) <= 500),
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists sessions_client_at on public.sessions (client_id, at desc);
create index if not exists events_client_at on public.events (client_id, at desc);
create index if not exists messages_client on public.messages (client_id, created_at desc);
create index if not exists profiles_coach on public.profiles (coach_id);

-- Helper: is the signed-in user this client's coach?
create or replace function public.is_my_client(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = cid and p.coach_id = auth.uid());
$$;

alter table public.profiles enable row level security;
alter table public.sessions enable row level security;
alter table public.checkins enable row level security;
alter table public.events enable row level security;
alter table public.messages enable row level security;
alter table public.food_days enable row level security;
alter table public.places enable row level security;

-- Profiles
drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for select using (id = auth.uid());
drop policy if exists "own profile update" on public.profiles;
create policy "own profile update" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

-- A profile row is created automatically at sign-up (always as a client).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name) values (new.id, coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- 2026-12-13: when the coach marked the client's support request as seen (set only through ack_support() below).
-- Added here, before protect_profile() reads it.
alter table public.profiles add column if not exists support_ack_at timestamptz;
-- The app can never change role, invite code or coach: only join_coach() and the SQL editor can. Nor can a client mark
-- their own support request as seen: only their coach can, through ack_support().
create or replace function public.protect_profile() returns trigger
language plpgsql as $$
begin
  if current_user = 'authenticated' then
    new.role := old.role; new.invite_code := old.invite_code; new.coach_id := old.coach_id;
    new.support_ack_at := old.support_ack_at;
  end if;
  return new;
end $$;
drop trigger if exists protect_profile on public.profiles;
create trigger protect_profile before update on public.profiles for each row execute function public.protect_profile();
drop policy if exists "coach reads clients" on public.profiles;
create policy "coach reads clients" on public.profiles for select using (coach_id = auth.uid());

-- Client data: the client writes and reads their own; their coach can read.
drop policy if exists "own sessions" on public.sessions;
create policy "own sessions" on public.sessions for all using (client_id = auth.uid()) with check (client_id = auth.uid());
drop policy if exists "coach reads sessions" on public.sessions;
create policy "coach reads sessions" on public.sessions for select using (public.is_my_client(client_id));

drop policy if exists "own checkins" on public.checkins;
create policy "own checkins" on public.checkins for all using (client_id = auth.uid()) with check (client_id = auth.uid());
drop policy if exists "coach reads checkins" on public.checkins;
create policy "coach reads checkins" on public.checkins for select using (public.is_my_client(client_id));

drop policy if exists "own events" on public.events;
create policy "own events" on public.events for all using (client_id = auth.uid()) with check (client_id = auth.uid());
drop policy if exists "coach reads events" on public.events;
create policy "coach reads events" on public.events for select using (public.is_my_client(client_id));

-- Food and places: the client owns theirs; their coach can read them.
drop policy if exists "own food" on public.food_days;
create policy "own food" on public.food_days for all using (client_id = auth.uid()) with check (client_id = auth.uid());
drop policy if exists "coach reads food" on public.food_days;
create policy "coach reads food" on public.food_days for select using (public.is_my_client(client_id));
drop policy if exists "own places" on public.places;
create policy "own places" on public.places for all using (client_id = auth.uid()) with check (client_id = auth.uid());
drop policy if exists "coach reads places" on public.places;
create policy "coach reads places" on public.places for select using (public.is_my_client(client_id));

-- Messages: the coach writes to their own clients; the client reads theirs and marks them read.
drop policy if exists "coach sends" on public.messages;
create policy "coach sends" on public.messages for insert with check (coach_id = auth.uid() and public.is_my_client(client_id));
drop policy if exists "coach reads sent" on public.messages;
create policy "coach reads sent" on public.messages for select using (coach_id = auth.uid());
drop policy if exists "client reads own" on public.messages;
create policy "client reads own" on public.messages for select using (client_id = auth.uid());
drop policy if exists "client marks read" on public.messages;
create policy "client marks read" on public.messages for update using (client_id = auth.uid()) with check (client_id = auth.uid());
-- Clients can only set read_at on a message, never change what the coach wrote.
revoke update on public.messages from authenticated;
grant update (read_at) on public.messages to authenticated;

-- Notifications that reach a closed app (Web Push). The phone saves its push address here; a daily job
-- (tools/push-checkins.mjs, run by .github/workflows/push.yml) reminds clients whose check-in is due.
alter table public.profiles add column if not exists next_checkin date;   -- set by the client's app
alter table public.profiles add column if not exists diet_plan jsonb;     -- the client's current diet plan
alter table public.profiles add column if not exists notify text;         -- essential | normal | off (the client chooses)
alter table public.profiles add column if not exists last_food date;      -- last day they logged food (for the weekly nudge)
alter table public.profiles add column if not exists scores jsonb;         -- health, nutrition, recovery, activity, workout, fitness age
create table if not exists public.push_subs (
  endpoint text primary key,
  client_id uuid not null references public.profiles (id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now(),
  last_sent date,
  last_nudge date
);
alter table public.push_subs add column if not exists last_nudge date;
alter table public.push_subs add column if not exists last_checkin_for date; -- the due date we last reminded about (once per check-in)
alter table public.push_subs enable row level security;
drop policy if exists "own push" on public.push_subs;
create policy "own push" on public.push_subs for all using (client_id = auth.uid()) with check (client_id = auth.uid());

-- Diet plans QK edits: the coach writes, the client reads (and the app shows "Edited by QK").
create table if not exists public.coach_plans (
  client_id uuid primary key references public.profiles (id) on delete cascade,
  coach_id uuid not null references public.profiles (id) on delete cascade,
  plan jsonb not null,
  note text,
  updated_at timestamptz not null default now(),
  notified_at timestamptz
);
alter table public.coach_plans enable row level security;
drop policy if exists "coach writes plans" on public.coach_plans;
create policy "coach writes plans" on public.coach_plans for all using (public.is_my_client(client_id)) with check (coach_id = auth.uid() and public.is_my_client(client_id));
drop policy if exists "client reads own plan" on public.coach_plans;
create policy "client reads own plan" on public.coach_plans for select using (client_id = auth.uid());

-- Joining a coach: a client calls this with the coach's invite code. Returns the coach's name.
-- Wrong guesses are counted (10 an hour per account) so invite codes can't be brute-forced. A wrong code returns
-- null instead of raising: an exception would roll back the attempt we just recorded.
create table if not exists public.join_attempts (uid uuid not null, at timestamptz not null default now());
create index if not exists join_attempts_uid_at on public.join_attempts (uid, at);
alter table public.join_attempts enable row level security;  -- no policies: only join_coach() writes here
create or replace function public.join_coach(code text) returns text
language plpgsql security definer set search_path = public as $$
declare c public.profiles; tries int;
begin
  select count(*) into tries from public.join_attempts where uid = auth.uid() and at > now() - interval '1 hour';
  if tries >= 10 then raise exception 'Too many tries. Check the code with your coach and try again in an hour.'; end if;
  select * into c from public.profiles where invite_code = upper(trim(code)) and role = 'coach';
  if c.id is null then insert into public.join_attempts (uid) values (auth.uid()); return null; end if;
  -- A new coach starts fresh: the previous coach's plan and habits for this client are removed. coach_habits has one
  -- row per client and its policy lets the client's current coach read it, so leaving the old row would show the new
  -- coach the old coach's habits and note. The check keeps joining working on servers set up before coach_habits.
  delete from public.coach_plans where client_id = auth.uid() and coach_id <> c.id;
  if to_regclass('public.coach_habits') is not null then
    delete from public.coach_habits where client_id = auth.uid() and coach_id <> c.id;
  end if;
  if to_regclass('public.coach_correctives') is not null then
    delete from public.coach_correctives where client_id = auth.uid() and coach_id <> c.id;
  end if;
  if to_regclass('public.coach_bloodplan') is not null then
    delete from public.coach_bloodplan where client_id = auth.uid() and coach_id <> c.id;
  end if;
  if to_regclass('public.coach_brain') is not null then
    delete from public.coach_brain where client_id = auth.uid() and coach_id <> c.id;
  end if;
  -- A shared rehab programme was shared with the previous coach only: the patient shares again with the new one.
  if to_regclass('public.rehab_records') is not null then
    delete from public.rehab_records where client_id = auth.uid() and shared_with is distinct from c.id;
  end if;
  update public.profiles set coach_id = c.id where id = auth.uid();
  return c.name;
end $$;
grant execute on function public.join_coach(text) to authenticated;

-- Becoming a coach: run ONCE for your own account after you've signed in on the dashboard, replacing the email:
--   update public.profiles set role = 'coach', invite_code = 'QK' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8))
--   where id = (select id from auth.users where email = 'you@example.com');
-- (Roles are never set from the app, so nobody can make themselves a coach.) Codes are 10 characters (4 billion
-- possibilities); if yours is an older 6-character one, run the line above again to get a longer one.

-- ============ Broadcasts, Fitness Age reminders, leaderboard and monthly rewards ============
-- Broadcasts are ordinary messages (kind 'broadcast', with a title), one row per client, so they show in the app
-- like any coach message. The push job sends each one as a phone notification and stamps pushed_at.
alter table public.messages add column if not exists title text;
alter table public.messages add column if not exists pushed_at timestamptz;
alter table public.messages drop constraint if exists messages_kind_check;
alter table public.messages add constraint messages_kind_check check (kind in ('cheer', 'nudge', 'note', 'broadcast'));
alter table public.profiles add column if not exists last_train date;      -- last training day (for "we miss you" and Fitness Age reminders)
alter table public.profiles add column if not exists nickname text;        -- what shows on the leaderboard (optional)
alter table public.profiles add column if not exists board_hidden boolean not null default false; -- show as "Anonymous" on the board
alter table public.profiles add column if not exists prizes jsonb;         -- coaches: { "1": "…", "2": "…", "3": "…" } for this month
alter table public.profiles add column if not exists lapse_sent date;      -- last "your Fitness Age went up" notification

-- Weekly health scores (0–100), one row per client per week (week = Monday). The client's app writes its own.
create table if not exists public.scores (
  client_id uuid not null references public.profiles (id) on delete cascade,
  week date not null,
  score int not null check (score between 0 and 100),
  parts jsonb,
  updated_at timestamptz not null default now(),
  primary key (client_id, week)
);
alter table public.scores enable row level security;
drop policy if exists "own scores" on public.scores;
create policy "own scores" on public.scores for all using (client_id = auth.uid()) with check (client_id = auth.uid());
drop policy if exists "coach reads scores" on public.scores;
create policy "coach reads scores" on public.scores for select using (public.is_my_client(client_id));
create index if not exists scores_week on public.scores (week, score desc);

-- The board everyone in a coach's community sees: rank, board name and score only (never health details).
-- Top 50 plus the caller's own row. Board name: nickname, else first name + last initial; "Anonymous" if hidden.
create or replace function public.board_name(p public.profiles) returns text language sql immutable as $$
  select case when p.board_hidden then 'Anonymous'
    when coalesce(trim(p.nickname), '') <> '' then left(trim(p.nickname), 24)
    else coalesce(nullif(split_part(trim(coalesce(p.name, '')), ' ', 1), ''), 'Shredder')
      || coalesce(' ' || nullif(regexp_replace(upper(left(split_part(trim(coalesce(p.name, '')), ' ', 2), 1)), '[^[:alpha:]]', '', 'g'), '') || '.', '') end $$;

create or replace function public.leaderboard(wk date, months int default 0)
returns table (rank bigint, name text, score bigint, me boolean, players bigint)
language sql stable security definer set search_path = public as $$
  with caller as (select coalesce(case when role = 'coach' then id end, coach_id) as cid from public.profiles where id = auth.uid()),
  -- Month mode: the weeks of wk's month up to wk, a week belonging to the month its Thursday falls in (so a month that
  -- starts mid-week has a board from day one, and no week counts twice). Score = average points per week, counted from
  -- their first week on the board (weeks skipped after that count as 0), so someone who joins on the 15th can still win.
  m as (select date_trunc('month', wk + 3)::date as m0),
  weeks as (select g::date as w from m, generate_series(date_trunc('week', m0)::timestamp, wk::timestamp, interval '7 days') g
            where date_trunc('month', g + interval '3 days')::date = m0),
  totals as (
    select s.client_id, s.score::bigint as score from public.scores s join public.profiles p on p.id = s.client_id
    where months = 0 and p.coach_id = (select cid from caller) and s.week = wk
    union all
    select s.client_id, round(sum(s.score)::numeric / greatest(1, (select count(*) from weeks where w >= (select min(s2.week) from public.scores s2 where s2.client_id = s.client_id))))::bigint
    from public.scores s join public.profiles p on p.id = s.client_id
    where months > 0 and p.coach_id = (select cid from caller) and s.week in (select w from weeks)
    group by s.client_id),
  r as (select t.client_id, t.score, rank() over (order by t.score desc) as rank, count(*) over () as players from totals t)
  select r.rank, public.board_name(p), r.score, r.client_id = auth.uid(), r.players
  from r join public.profiles p on p.id = r.client_id
  where r.rank <= 50 or r.client_id = auth.uid() order by r.rank $$;
grant execute on function public.leaderboard(date, int) to authenticated;

-- This month's prizes, set by the coach on the dashboard, read by their clients.
create or replace function public.my_prizes() returns jsonb language sql stable security definer set search_path = public as $$
  select c.prizes from public.profiles me join public.profiles c on c.id = me.coach_id where me.id = auth.uid() $$;
grant execute on function public.my_prizes() to authenticated;

-- Monthly winners the coach records (and marks as given). The winner's app celebrates.
create table if not exists public.rewards (
  client_id uuid not null references public.profiles (id) on delete cascade,
  coach_id uuid not null references public.profiles (id) on delete cascade,
  month date not null,
  place int not null check (place between 1 and 3),
  prize text,
  given_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (client_id, month)
);
alter table public.rewards enable row level security;
drop policy if exists "coach manages rewards" on public.rewards;
create policy "coach manages rewards" on public.rewards for all using (coach_id = auth.uid() and public.is_my_client(client_id)) with check (coach_id = auth.uid() and public.is_my_client(client_id));
drop policy if exists "client reads own rewards" on public.rewards;
create policy "client reads own rewards" on public.rewards for select using (client_id = auth.uid());

-- Weekly report: the client's latest week-in-review snapshot and lifetime weight lifted (for the coach).
alter table public.profiles add column if not exists week_report jsonb;
alter table public.profiles add column if not exists lifetime_kg bigint;

-- ============ Chat: clients message QK; Muhammad (QK's AI assistant) answers straight away ============
-- One row per message. sender: 'client' (the client wrote it), 'assistant' (Muhammad, written only by the server
-- with the service key, never by an app), 'coach' (QK typed it on the dashboard). A client message Muhammad hands
-- to QK (injury, pain, medicine, money…) gets `flagged` = the reason, and stays in QK's "Needs you" list until QK
-- marks it handled.
create table if not exists public.chats (
  id bigint generated always as identity primary key,
  client_id uuid not null references public.profiles (id) on delete cascade,
  coach_id uuid references public.profiles (id) on delete set null,
  sender text not null check (sender in ('client', 'assistant', 'coach')),
  body text not null check (char_length(body) between 1 and 2000),
  flagged text,                 -- why it needs QK (set by the server on a client message)
  handled_at timestamptz,       -- QK dealt with it
  seen_by_coach_at timestamptz, -- QK opened the conversation after this message
  read_at timestamptz,          -- the client read it (assistant/coach messages)
  pushed_at timestamptz,        -- a phone notification went out for it (coach replies)
  created_at timestamptz not null default now()
);
create index if not exists chats_client on public.chats (client_id, created_at desc);
create index if not exists chats_flagged on public.chats (coach_id, created_at desc) where flagged is not null and handled_at is null;
alter table public.chats enable row level security;
drop policy if exists "client reads own chat" on public.chats;
create policy "client reads own chat" on public.chats for select using (client_id = auth.uid());
drop policy if exists "client writes to their coach" on public.chats;
create policy "client writes to their coach" on public.chats for insert with check (
  client_id = auth.uid() and sender = 'client' and flagged is null and handled_at is null and seen_by_coach_at is null and read_at is null and pushed_at is null
  and coach_id is not distinct from (select coach_id from public.profiles where id = auth.uid()));
drop policy if exists "coach reads client chats" on public.chats;
create policy "coach reads client chats" on public.chats for select using (public.is_my_client(client_id));
drop policy if exists "coach replies" on public.chats;
create policy "coach replies" on public.chats for insert with check (
  coach_id = auth.uid() and sender = 'coach' and public.is_my_client(client_id) and flagged is null and handled_at is null and read_at is null and pushed_at is null);
drop policy if exists "chat updates" on public.chats;
create policy "chat updates" on public.chats for update using (client_id = auth.uid() or public.is_my_client(client_id));
revoke update on public.chats from authenticated;
grant update (read_at, handled_at, seen_by_coach_at) on public.chats to authenticated;
-- Who may change which column: the client only marks replies read; only the coach marks things handled or seen.
create or replace function public.chats_guard() returns trigger language plpgsql as $$
begin
  if auth.uid() is null then return new; end if; -- the server (service key)
  if (new.handled_at is distinct from old.handled_at or new.seen_by_coach_at is distinct from old.seen_by_coach_at) and not public.is_my_client(old.client_id) then
    raise exception 'Only the coach can mark messages handled';
  end if;
  if new.read_at is distinct from old.read_at and old.client_id <> auth.uid() then
    raise exception 'Only the client marks replies read';
  end if;
  return new;
end $$;
drop trigger if exists chats_guard on public.chats;
create trigger chats_guard before update on public.chats for each row execute function public.chats_guard();

-- Muhammad's settings live on the coach's own profile: { "name": "Muhammad", "on": true, "style": "…how QK talks…" }.
alter table public.profiles add column if not exists assistant jsonb;
-- Clients QK wants to answer himself: Muhammad stays quiet for them.
create table if not exists public.assistant_off (
  client_id uuid primary key references public.profiles (id) on delete cascade,
  coach_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.assistant_off enable row level security;
drop policy if exists "coach pauses assistant" on public.assistant_off;
create policy "coach pauses assistant" on public.assistant_off for all using (coach_id = auth.uid() and public.is_my_client(client_id)) with check (coach_id = auth.uid() and public.is_my_client(client_id));

-- "Was QK right?" labels: numbers only (exercise, counted vs real reps, the cue, view, joint visibility).
-- The client writes their own; their coach reads them to see QK's real-world accuracy and which cues to retune.
create table if not exists public.form_labels (
  client_id uuid not null references public.profiles (id) on delete cascade,
  at timestamptz not null,
  ex text not null,
  counted int, reps int, cue text, verdict text check (verdict in ('right', 'count', 'cue')),
  view text, vis real, unsure int, model text,
  primary key (client_id, at)
);
alter table public.form_labels enable row level security;
drop policy if exists "own labels" on public.form_labels;
create policy "own labels" on public.form_labels for all using (client_id = auth.uid()) with check (client_id = auth.uid());
drop policy if exists "coach reads labels" on public.form_labels;
create policy "coach reads labels" on public.form_labels for select using (public.is_my_client(client_id));

-- ============ Athlete Biomechanics Lab: squads ============
-- A coach's athletes (they don't need an app account) and their 3D Lab results (summaries only, never video).
create table if not exists public.athletes (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  team text, position text, height_cm int, notes text,
  created_at timestamptz not null default now()
);
alter table public.athletes enable row level security;
drop policy if exists "coach owns athletes" on public.athletes;
create policy "coach owns athletes" on public.athletes for all using (coach_id = auth.uid()) with check (coach_id = auth.uid());
create table if not exists public.lab_tests (
  id bigint generated always as identity primary key,
  coach_id uuid not null references public.profiles (id) on delete cascade,
  athlete_id uuid not null references public.athletes (id) on delete cascade,
  at timestamptz not null default now(),
  preset text, cameras int, summary jsonb not null
);
create index if not exists lab_tests_athlete on public.lab_tests (athlete_id, at desc);
alter table public.lab_tests enable row level security;
drop policy if exists "coach owns lab tests" on public.lab_tests;
create policy "coach owns lab tests" on public.lab_tests for all
  using (coach_id = auth.uid())
  with check (coach_id = auth.uid() and exists (select 1 from public.athletes a where a.id = athlete_id and a.coach_id = auth.uid()));

-- 2026-11-29: the coach can message groups (women, men, by main focus). The client's own sign-up answers.
alter table public.profiles add column if not exists sex text check (sex in ('male', 'female'));
alter table public.profiles add column if not exists area text check (area in ('physical', 'mental', 'rehab', 'performance'));

-- 2026-12-03: age in whole years, from the client's own profile. Muhammad (online) needs it to address them in Urdu:
-- "aap" for women, men over 30 and anyone unknown; "tum/tu" only for men 30 or under (QK's rule).
alter table public.profiles add column if not exists age smallint check (age between 13 and 100);

-- 2026-12-05: habits QK assigns (daily steps, bed by a time, water, protein, a custom yes/no). The coach writes, the
-- client reads; the client's app sends back the last 14 days of ticks on its own profile (habits jsonb).
create table if not exists public.coach_habits (
  client_id uuid primary key references public.profiles (id) on delete cascade,
  coach_id uuid not null references public.profiles (id) on delete cascade,
  habits jsonb not null default '[]'::jsonb,
  note text,
  updated_at timestamptz not null default now()
);
alter table public.coach_habits enable row level security;
drop policy if exists "coach writes habits" on public.coach_habits;
create policy "coach writes habits" on public.coach_habits for all using (public.is_my_client(client_id)) with check (coach_id = auth.uid() and public.is_my_client(client_id));
drop policy if exists "client reads own habits" on public.coach_habits;
create policy "client reads own habits" on public.coach_habits for select using (client_id = auth.uid());
alter table public.profiles add column if not exists habits jsonb;  -- { list, log: last 14 days of ticks } from the client's app
alter table public.profiles add column if not exists sleep jsonb;
alter table public.profiles add column if not exists pain_flags jsonb; -- [{ at, ex, joint }]: joint-pain flags from the last 14 days   -- { avg7, n7, avg28, n28 }: average hours a night, last 7 and 28 days

-- 2026-12-06: rehab programmes the patient chose to share with their coach or physio (consent asked and logged in the
-- app, js/rehab-share.js). One row per programme: the whole history as JSON (measurements and how each was taken,
-- check-ins, questionnaire totals, warning-sign pauses, the clinician log). Only the coach the client had joined
-- when they shared can read it (shared_with, set by the database, not the app); joining another coach deletes it, and
-- the patient deletes it by stopping sharing. No video, photos or landmarks.
create table if not exists public.rehab_records (
  client_id uuid not null references public.profiles (id) on delete cascade,
  programme_id text not null check (char_length(programme_id) between 1 and 20),
  cond text check (char_length(cond) <= 40),
  record jsonb not null check (octet_length(record::text) < 2000000),
  shared_with uuid references public.profiles (id) on delete set null,
  consent_at timestamptz not null,
  updated_at timestamptz not null default now(),
  primary key (client_id, programme_id)
);
alter table public.rehab_records enable row level security;
create or replace function public.rehab_shared_with() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then new.shared_with := (select coach_id from public.profiles where id = new.client_id);
  else new.shared_with := old.shared_with; end if; -- the app can never point a record at another coach
  return new;
end $$;
drop trigger if exists rehab_shared_with on public.rehab_records;
create trigger rehab_shared_with before insert or update on public.rehab_records for each row execute function public.rehab_shared_with();
drop policy if exists "own rehab" on public.rehab_records;
create policy "own rehab" on public.rehab_records for all using (client_id = auth.uid()) with check (client_id = auth.uid());
drop policy if exists "coach reads shared rehab" on public.rehab_records;
create policy "coach reads shared rehab" on public.rehab_records for select using (shared_with = auth.uid() and public.is_my_client(client_id));

-- 2026-12-06: shared menus (js/menushare.js).
-- menu_submissions: a client photographs a menu; the app reads the items and ties each to a dish model; it waits here for
-- their coach. The client can add and read their own; only their coach can approve or turn one down.
-- shared_places: menus every user sees in search. Written only through share_menu() by a coach: an approved photo menu
-- ("Approved by QK"), or the restaurant's own numbers ("Verified by the restaurant", verified = { by, source, at }).
-- Restaurant menus aren't private, so anyone (even before signing in) can read them.
create table if not exists public.menu_submissions (
  id text primary key check (char_length(id) between 1 and 40),
  client_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  city text check (char_length(city) <= 40),
  items jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 150),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  note text check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
alter table public.menu_submissions enable row level security;
create index if not exists menu_submissions_client on public.menu_submissions (client_id, created_at desc);
drop policy if exists "client sends menus" on public.menu_submissions;
create policy "client sends menus" on public.menu_submissions for insert with check (client_id = auth.uid() and status = 'pending' and reviewed_at is null);
drop policy if exists "client reads own menus" on public.menu_submissions;
create policy "client reads own menus" on public.menu_submissions for select using (client_id = auth.uid());
drop policy if exists "coach reads client menus" on public.menu_submissions;
create policy "coach reads client menus" on public.menu_submissions for select using (public.is_my_client(client_id));
drop policy if exists "coach reviews menus" on public.menu_submissions;
create policy "coach reviews menus" on public.menu_submissions for update using (public.is_my_client(client_id)) with check (public.is_my_client(client_id));
revoke update on public.menu_submissions from authenticated;
grant update (status, note, reviewed_at) on public.menu_submissions to authenticated;

create table if not exists public.shared_places (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 1 and 80),
  city text not null default '' check (char_length(city) <= 40),
  area text check (char_length(area) <= 60),
  items jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 150),
  verified jsonb check (verified is null or jsonb_typeof(verified) = 'object'),
  approved_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);
create unique index if not exists shared_places_key on public.shared_places (lower(name), lower(city));
create index if not exists shared_places_updated on public.shared_places (updated_at);
alter table public.shared_places enable row level security;
drop policy if exists "anyone reads shared places" on public.shared_places;
create policy "anyone reads shared places" on public.shared_places for select using (true);
grant select on public.shared_places to anon, authenticated;

create or replace function public.share_menu(sub_id text, place jsonb, verified jsonb default null) returns bigint
language plpgsql security definer set search_path = public as $$
declare rid bigint;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'coach') then raise exception 'coaches only'; end if;
  if sub_id is not null and not exists (select 1 from public.menu_submissions s where s.id = sub_id and public.is_my_client(s.client_id)) then raise exception 'not your client'; end if;
  if coalesce(trim(place->>'name'), '') = '' or jsonb_typeof(place->'items') is distinct from 'array' or jsonb_array_length(place->'items') not between 1 and 150 then raise exception 'bad menu'; end if;
  if verified is not null and jsonb_typeof(verified) <> 'object' then raise exception 'bad verified'; end if;
  insert into public.shared_places (name, city, area, items, verified, approved_by, updated_at)
  values (left(trim(place->>'name'), 80), left(coalesce(trim(place->>'city'), ''), 40), nullif(left(trim(place->>'area'), 60), ''), place->'items', verified, auth.uid(), now())
  on conflict (lower(name), lower(city)) do update set items = excluded.items, area = coalesce(excluded.area, shared_places.area),
    verified = coalesce(excluded.verified, shared_places.verified), approved_by = excluded.approved_by, updated_at = now()
  returning id into rid;
  if sub_id is not null then update public.menu_submissions set status = 'approved', reviewed_at = now() where id = sub_id; end if;
  return rid;
end $$;
revoke execute on function public.share_menu(text, jsonb, jsonb) from public, anon;
grant execute on function public.share_menu(text, jsonb, jsonb) to authenticated;

-- 2026-12-09: the coach dashboard's readiness, load, jumps and Combine view (js/coachperf.js), and programmes QK assigns.
-- profiles.perf: written by the client's own app (numbers, dates and fixed ids only: daily readiness and its four
-- check-in answers for 6 weeks, weekly training load and its ratio to the 3 weeks before, jump heights, Combine test
-- scores, the weekly check-in due date). The profile policies already cover it: the client writes their own row, their
-- coach reads it.
alter table public.profiles add column if not exists perf jsonb check (perf is null or (jsonb_typeof(perf) = 'object' and octet_length(perf::text) < 100000));
-- coach_programs: one programme QK assigned each client (an id from js/programs.js, or an athlete programme
-- `ath-<sport>-<role>-<phase>`). The coach writes it; the client reads it and accepts it only through accept_program(),
-- which can change nothing but accepted_at. Joining another coach removes the old coach's assignment.
create table if not exists public.coach_programs (
  client_id uuid primary key references public.profiles (id) on delete cascade,
  coach_id uuid not null references public.profiles (id) on delete cascade,
  program_id text not null check (program_id ~ '^[A-Za-z][A-Za-z0-9_-]{0,59}$'),
  note text check (char_length(note) <= 200),
  assigned_at timestamptz not null default now(),
  accepted_at timestamptz
);
-- 2026-12-27: a programme the coach wrote (program_id `coach-…`). The app rebuilds it from known exercises before use.
alter table public.coach_programs add column if not exists plan jsonb check (plan is null or (jsonb_typeof(plan) = 'object' and octet_length(plan::text) < 20000));
alter table public.coach_programs enable row level security;
drop policy if exists "coach assigns programmes" on public.coach_programs;
create policy "coach assigns programmes" on public.coach_programs for all using (public.is_my_client(client_id)) with check (coach_id = auth.uid() and public.is_my_client(client_id));
drop policy if exists "client reads own programme" on public.coach_programs;
create policy "client reads own programme" on public.coach_programs for select using (client_id = auth.uid());
create or replace function public.accept_program() returns text
language plpgsql security definer set search_path = public as $$
declare pid text;
begin
  update public.coach_programs set accepted_at = now()
  where client_id = auth.uid() and coach_id = (select coach_id from public.profiles where id = auth.uid())
  returning program_id into pid;
  return pid;
end $$;
revoke execute on function public.accept_program() from public, anon;
grant execute on function public.accept_program() to authenticated;
-- join_coach() (above) runs before this table exists on a fresh install, so the old coach's assignment is removed by a
-- trigger when a client's coach changes.
create or replace function public.coach_programs_on_switch() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.coach_id is distinct from old.coach_id then delete from public.coach_programs where client_id = new.id and coach_id is distinct from new.coach_id; end if;
  return new;
end $$;
drop trigger if exists coach_programs_on_switch on public.profiles;
create trigger coach_programs_on_switch after update of coach_id on public.profiles for each row execute function public.coach_programs_on_switch();
-- 2026-12-09: delete my account from inside the app (Apple 5.1.1(v); docs/PRIVACY-POLICY.md "How to delete everything").
-- Deletes the signed-in user from auth.users; every client table cascades from profiles, so everything stored with the
-- account goes too (sets, check-ins, food, chats, scores, rehab records, menus sent, push address). Menus a coach already
-- approved for everyone stay in shared_places (restaurant menus, no personal data; approved_by becomes null).
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- 2026-12-10: "Ask my physio to review me" from the app's joints screen (js/joints.js): the newest request { at, reason }.
alter table public.profiles add column if not exists review_request jsonb;

-- 2026-12-10: weak links (js/weaklinks.js). The app adds corrective exercises when it keeps noticing a movement
-- pattern; the client's list goes to profiles.correctives, and the coach can remove or edit them (coach_correctives),
-- same rules as coach_habits.
alter table public.profiles add column if not exists correctives jsonb; -- [{ rule, label, since, retestAt, items }]
create table if not exists public.coach_correctives (
  client_id uuid primary key references public.profiles (id) on delete cascade,
  coach_id uuid not null references public.profiles (id) on delete cascade,
  edits jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.coach_correctives enable row level security;
drop policy if exists "coach writes correctives" on public.coach_correctives;
create policy "coach writes correctives" on public.coach_correctives for all using (public.is_my_client(client_id)) with check (coach_id = auth.uid() and public.is_my_client(client_id));
drop policy if exists "client reads own correctives" on public.coach_correctives;
create policy "client reads own correctives" on public.coach_correctives for select using (client_id = auth.uid());

-- 2026-12-10: bloods plan (js/bloodsplan.js). Blood results change the plan (food, training, recovery); the client's
-- results and changes go to profiles.blood_plan, and the coach can remove or edit a change (coach_bloodplan), same
-- rules as coach_correctives.
alter table public.profiles add column if not exists blood_plan jsonb;
-- Family history condition names the client approved for their coach (js/family.js, F1 18 Dec 2026). Names only.
alter table public.profiles add column if not exists family_share jsonb;
-- The irregular-periods flag from the cycle screen (js/cycle/status.js): { irregular: true, at } or null. No cycle data.
alter table public.profiles add column if not exists cycle_flag jsonb; -- { results: [{ rule, name, why, band, side, at, retestAt }], changes: [...], hold }
create table if not exists public.coach_bloodplan (
  client_id uuid primary key references public.profiles (id) on delete cascade,
  coach_id uuid not null references public.profiles (id) on delete cascade,
  edits jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.coach_bloodplan enable row level security;
drop policy if exists "coach writes bloodplan" on public.coach_bloodplan;
create policy "coach writes bloodplan" on public.coach_bloodplan for all using (public.is_my_client(client_id)) with check (coach_id = auth.uid() and public.is_my_client(client_id));
drop policy if exists "client reads own bloodplan" on public.coach_bloodplan;
create policy "client reads own bloodplan" on public.coach_bloodplan for select using (client_id = auth.uid());
-- 2026-12-10: the daily brain (js/brain-today.js). The client's decision for today and the latest monthly report go to
-- profiles.brain (cycle-based reasons are replaced by "a private signal"); the coach can lock or override a day and add
-- one line to the monthly report (coach_brain), same rules as coach_correctives.
alter table public.profiles add column if not exists brain jsonb; -- { decision, report }
create table if not exists public.coach_brain (
  client_id uuid primary key references public.profiles (id) on delete cascade,
  coach_id uuid not null references public.profiles (id) on delete cascade,
  locks jsonb not null default '{}'::jsonb,        -- { 'YYYY-MM-DD': { lock: true } | { intensity: 'lighter'|'rest' } }
  report_line jsonb not null default '{}'::jsonb,  -- { 'YYYY-MM': 'one line from the coach' }
  updated_at timestamptz not null default now()
);
alter table public.coach_brain enable row level security;
drop policy if exists "coach writes brain" on public.coach_brain;
create policy "coach writes brain" on public.coach_brain for all using (public.is_my_client(client_id)) with check (coach_id = auth.uid() and public.is_my_client(client_id));
drop policy if exists "client reads own brain" on public.coach_brain;
create policy "client reads own brain" on public.coach_brain for select using (client_id = auth.uid());

-- 2026-12-13 (13 Dec 2026 review, coach.md C1 / mind.md M06): "Mark as seen" on a client's support request.
-- Only the client's own coach, only while the client's synced care summary holds a request (care.support.at, ms).
-- Stores the later of now and the request time (at most an hour ahead), so a phone clock a little ahead still sees
-- "seen"; the app shows "Your coach has seen it" only when support_ack_at is at or after its request time.
create or replace function public.ack_support(cid uuid) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare req numeric; t timestamptz;
begin
  if auth.uid() is null or not public.is_my_client(cid) then raise exception 'not your client'; end if;
  select case when jsonb_typeof(care->'support'->'at') = 'number' then (care->'support'->>'at')::numeric end into req
    from public.profiles where id = cid;
  if req is null then raise exception 'no open support request'; end if;
  t := least(greatest(now(), to_timestamp(req / 1000.0)), now() + interval '1 hour');
  update public.profiles set support_ack_at = t where id = cid;
  return t;
end $$;
revoke execute on function public.ack_support(uuid) from public, anon;
grant execute on function public.ack_support(uuid) to authenticated;

-- 2026-12-13 (13 Dec 2026 review, coach.md C2): the client marked the day "I didn't log everything"
-- (js/foodsync.js foodDayRows). The coach's weekly summary never reads such a day as a low day.
alter table public.food_days add column if not exists incomplete boolean not null default false;

-- 2026-12-14 (first run on a real Supabase project): say who may use the tables, instead of relying on the project's
-- "grant API access automatically" setting. Signed-out visitors (anon) get no table at all except the public menus;
-- signed-in users get the tables, and the row rules above decide which rows. This block must stay LAST: the table-wide
-- grant would otherwise undo the column limits on messages, chats and menu_submissions, so they are repeated after it.
revoke all on all tables in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
grant select on public.shared_places to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage on all sequences in schema public to authenticated;
revoke update on public.messages from authenticated;
grant update (read_at) on public.messages to authenticated;
revoke update on public.chats from authenticated;
grant update (read_at, handled_at, seen_by_coach_at) on public.chats to authenticated;
revoke update on public.menu_submissions from authenticated;
grant update (status, note, reviewed_at) on public.menu_submissions to authenticated;

-- 14 Dec 2026: AI replies consent (supabase/migrations/20261214_ai_chat_ok.sql).
alter table public.profiles add column if not exists ai_chat_ok boolean not null default false;
