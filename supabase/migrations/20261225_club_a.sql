-- 25 Dec 2026 · Implementation Brief 03 (personal coaching and community), STAGE A. FORWARD and ADDITIVE.
-- Rollback: supabase/migrations/rollback/20261225_club_a_down.sql. NOT APPLIED to any live project: QK applies it.
-- Tested only in PGlite with synthetic accounts: tests/club-a.pglite.mjs (see docs/community/SERVER.md).
--
-- What this adds: clubs (a QK-hosted club, or a private group of 2 to 5 adults), membership periods, single-use
-- invitations, role grants, a server-checked adult list, one optional poll, coach-published responses with versions,
-- an opaque "used once" operation per member and response, opt-in measurement, the 30-day challenge (one claim per
-- member per day), start-together invitations, shared wins, cheers, blocks and reports.
--
-- Rules every part follows:
--   • Row-level security is ON for every table and there is NO policy: the app's role can read and write nothing
--     directly. Everything goes through the functions below, which work out who is asking from auth.uid() and check
--     the club, the role, the membership period, the release switch and the time on every call.
--   • Nothing here holds a plan, a session, a health detail, a reason or a free-text story. A response is reviewed
--     words plus the NAME of an allowlisted action; the phone decides what that action means for its own member.
--   • A total leaves the server only for a closed period, only when at least 10 people are in it, and never when a
--     shown figure would give away a smaller one (clubx.protect, the same rule as js/cohort.js protectCells).
--   • Release switches (public.club_switches) default to off. Off stops new enrolment, publishing, votes, claims and
--     sharing. Leaving, withdrawing, removing, blocking, exporting and deleting keep working when a switch is off.
--   • Publishing authority is never taken from a profile field the member can edit, a display name or anything the
--     phone sends: it is a row in club_roles written by the service role, and the author must still be a coach.

create schema if not exists clubx;
revoke all on schema clubx from public;
do $r$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then execute 'revoke all on schema clubx from anon'; end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then execute 'revoke all on schema clubx from authenticated'; end if;
end $r$;

/* ------------------------------------------------ tables ------------------------------------------------ */
create table if not exists public.club_switches (key text primary key check (key in ('a1','a4','b7','c8','c10')), is_on boolean not null default false, changed_at timestamptz not null default now());

create table if not exists public.clubs (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('hosted', 'group')),
  name text not null check (char_length(name) between 1 and 60),
  tz text not null default 'Asia/Karachi' check (tz in ('Asia/Karachi', 'Asia/Dubai')),
  owner_id uuid references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  closed_at timestamptz
);
-- Adults the server has checked (the first pilot is an allowlist). Written by the service role only.
create table if not exists public.club_adults (user_id uuid primary key references auth.users (id) on delete cascade, verified_at timestamptz not null default now(), verified_by text);
-- Role grants. Written by the service role only. publisher: may publish to that hosted club. moderator: may review a reported item.
create table if not exists public.club_roles (
  club_id uuid not null references public.clubs (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('publisher', 'moderator')),
  granted_at timestamptz not null default now(), revoked_at timestamptz,
  primary key (club_id, user_id, role)
);
-- One row per membership PERIOD. Leaving ends the period; joining again is a new row with a new id.
create table if not exists public.club_members (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(), left_at timestamptz,
  perm_v int not null default 1,                    -- goes up whenever a sharing choice changes
  measure_ok boolean not null default false,        -- separate choice: may my taps be counted in club totals
  show_name text check (show_name is null or char_length(show_name) between 1 and 24),  -- separate choice: the name teammates see
  muted boolean not null default false
);
create unique index if not exists club_members_active on public.club_members (club_id, user_id) where left_at is null;
create index if not exists club_members_user on public.club_members (user_id);
-- Single-use, short-lived membership grants. Only a hash of the code is kept.
create table if not exists public.club_invites (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  code_hash text not null unique,
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(), expires_at timestamptz not null,
  used_by uuid references auth.users (id) on delete set null, used_at timestamptz, revoked_at timestamptz
);
create table if not exists public.club_attempts (uid uuid not null references auth.users (id) on delete cascade, kind text not null, at timestamptz not null default now());
create index if not exists club_attempts_i on public.club_attempts (uid, kind, at);

create table if not exists public.club_polls (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  question text not null default 'next-week-barrier' check (question in ('next-week-barrier')),
  opens_at timestamptz not null, closes_at timestamptz not null, check (closes_at > opens_at),
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(), withdrawn_at timestamptz
);
create table if not exists public.club_votes (
  poll_id uuid not null references public.club_polls (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  member_id uuid not null references public.club_members (id) on delete cascade,
  choice text not null check (choice in ('time', 'travel', 'equipment', 'food-cost', 'family', 'other', 'skip')),
  at timestamptz not null default now(),
  primary key (poll_id, user_id)
);
-- A released total, frozen. The same question always gets the same answer back (no live counter, no second snapshot).
create table if not exists public.club_releases (
  kind text not null check (kind in ('poll', 'summary', 'goal')), ref_id uuid not null, window_no int not null default 0,
  payload jsonb not null, released_at timestamptz not null default now(),
  primary key (kind, ref_id, window_no)
);
create table if not exists public.club_responses (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  kind text not null check (kind in ('response', 'follow-up', 'challenge')),
  template text not null check (template in ('time-short', 'equipment-out', 'routine-off', 'note', 'consistency-30')),
  template_v int not null default 1 check (template_v between 1 and 99),
  version int not null default 1, supersedes uuid references public.club_responses (id) on delete set null,
  title text not null check (char_length(title) between 1 and 90),
  body text not null check (char_length(body) between 1 and 600),
  lang text not null default 'en' check (lang in ('en', 'ur', 'roman')),
  author_id uuid not null references auth.users (id) on delete cascade,
  author_role text not null default 'QK coach' check (author_role in ('QK coach')),
  clip_ref text check (clip_ref is null or clip_ref ~ '^clip:[a-z0-9-]{1,40}$'),  -- an id of a clip already in the app; never a web address
  poll_id uuid references public.club_polls (id) on delete set null,
  publish_at timestamptz, expires_at timestamptz, withdrawn_at timestamptz,
  observe_days int not null default 7 check (observe_days between 1 and 30),
  starts_on date, ends_on date,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check ((kind = 'challenge') = (template = 'consistency-30')),
  check (kind <> 'follow-up' or template = 'note'),
  check (kind <> 'response' or template in ('time-short', 'equipment-out', 'routine-off', 'note'))
);
create index if not exists club_responses_club on public.club_responses (club_id, publish_at desc);
-- "Used once": one opaque operation per member and response. Says nothing about what the member changed.
create table if not exists public.club_ops (
  response_id uuid not null references public.club_responses (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  op_key text not null check (char_length(op_key) between 8 and 64),
  reserved_at timestamptz not null default now(), committed_at timestamptz,
  primary key (response_id, user_id)
);
-- Opt-in measurement: kept only for a member whose measure_ok is on for that club at that moment.
create table if not exists public.club_measures (
  response_id uuid not null references public.club_responses (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('viewed', 'accepted', 'started', 'completed', 'feedback')),
  val text check (val is null or val in ('helped', 'too-much', 'no-difference', 'unclear')),
  at timestamptz not null default now(),
  primary key (response_id, user_id, kind),
  check ((kind = 'feedback') = (val is not null))
);
create table if not exists public.club_joins (
  challenge_id uuid not null references public.club_responses (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  joined_on date not null, left_at timestamptz, paused boolean not null default false, private boolean not null default true,
  primary key (challenge_id, user_id)
);
-- At most one contribution per member per challenge day, whatever its size. basis says how it is known.
create table if not exists public.club_claims (
  challenge_id uuid not null references public.club_responses (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  basis text not null check (basis in ('local-check', 'self-report-rest')),  -- checked on the member's phone, or the member said so. Never "verified by QK".
  at timestamptz not null default now(),
  primary key (challenge_id, user_id, day)
);
create table if not exists public.club_starts (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  from_user uuid not null references auth.users (id) on delete cascade,
  to_user uuid not null references auth.users (id) on delete cascade,
  at_utc timestamptz not null, state text not null default 'sent' check (state in ('sent', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz not null default now(), expires_at timestamptz not null,
  check (from_user <> to_user)
);
create table if not exists public.club_wins (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  member_id uuid not null references public.club_members (id) on delete cascade,
  day date not null, show_name text not null check (char_length(show_name) between 1 and 24),
  created_at timestamptz not null default now(), removed_at timestamptz,
  unique (club_id, user_id, day)
);
create table if not exists public.club_cheers (
  win_id uuid not null references public.club_wins (id) on delete cascade,
  from_user uuid not null references auth.users (id) on delete cascade,
  at timestamptz not null default now(), primary key (win_id, from_user)
);
create table if not exists public.club_blocks (
  user_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  at timestamptz not null default now(), primary key (user_id, blocked_id)
);
create table if not exists public.club_reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid not null references auth.users (id) on delete cascade,
  club_id uuid not null references public.clubs (id) on delete cascade,
  kind text not null check (kind in ('win', 'response', 'member', 'local')), ref_id uuid not null,
  reason text not null check (reason in ('unkind', 'spam', 'wrong', 'unsafe', 'other')),
  at timestamptz not null default now(),
  state text not null default 'open' check (state in ('open', 'removed', 'dismissed')),
  reviewed_by uuid references auth.users (id) on delete set null, reviewed_at timestamptz,
  unique (reporter, kind, ref_id)
);

do $t$ declare t text; begin
  foreach t in array array['club_switches','clubs','club_adults','club_roles','club_members','club_invites','club_attempts','club_polls','club_votes','club_releases','club_responses','club_ops','club_measures','club_joins','club_claims','club_starts','club_wins','club_cheers','club_blocks','club_reports'] loop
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
create or replace function clubx.uid() returns uuid language plpgsql stable as $$
begin if auth.uid() is null then raise exception 'club:signin'; end if; return auth.uid(); end $$;

create or replace function clubx.is_on(k text) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_on from public.club_switches where key = k), false) $$;
create or replace function clubx.need(k text) returns void language plpgsql stable as $$
begin if not clubx.is_on(k) then raise exception 'club:off'; end if; end $$;

/** The caller's active membership row in that club, or null. */
create or replace function clubx.member(c uuid, u uuid) returns public.club_members language sql stable security definer set search_path = public as $$
  select m.* from public.club_members m join public.clubs k on k.id = m.club_id where m.club_id = c and m.user_id = u and m.left_at is null and k.closed_at is null $$;
create or replace function clubx.need_member(c uuid, u uuid) returns public.club_members language plpgsql stable as $$
declare m public.club_members; begin
  m := clubx.member(c, u); if m.id is null then raise exception 'club:not-member'; end if; return m;
end $$;
/** May this person publish to this club right now? A live role grant, on a hosted club, held by someone who is a coach. */
create or replace function clubx.publisher(c uuid, u uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.club_roles r join public.clubs k on k.id = r.club_id join public.profiles p on p.id = r.user_id
    where r.club_id = c and r.user_id = u and r.role = 'publisher' and r.revoked_at is null and k.kind = 'hosted' and k.closed_at is null and p.role = 'coach') $$;
create or replace function clubx.need_publisher(c uuid, u uuid) returns void language plpgsql stable as $$
begin if not clubx.publisher(c, u) then raise exception 'club:not-publisher'; end if; end $$;
create or replace function clubx.moderator(c uuid, u uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.club_roles r where r.club_id = c and r.user_id = u and r.role in ('moderator', 'publisher') and r.revoked_at is null) $$;
create or replace function clubx.blocked(a uuid, b uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.club_blocks where (user_id = a and blocked_id = b) or (user_id = b and blocked_id = a)) $$;
/** A simple rate limit: at most `mx` of `k` per `win` for this person. Counts the try. */
create or replace function clubx.rate(u uuid, k text, mx int, win interval) returns void language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.club_attempts where uid = u and kind = k and at > now() - win) >= mx then raise exception 'club:rate'; end if;
  insert into public.club_attempts (uid, kind) values (u, k);
  delete from public.club_attempts where at < now() - interval '8 days';
end $$;
/** Is this response being shown right now? Published, inside its dates, not withdrawn, and its author still may publish. */
create or replace function clubx.live(r public.club_responses) returns boolean language sql stable security definer set search_path = public as $$
  select r.withdrawn_at is null and r.publish_at is not null and r.publish_at <= now() and (r.expires_at is null or r.expires_at > now()) and clubx.publisher(r.club_id, r.author_id) $$;
create or replace function clubx.state(r public.club_responses) returns text language sql stable as $$
  select case when r.withdrawn_at is not null then 'withdrawn' when r.publish_at is null then 'draft' when r.publish_at > now() then 'scheduled'
    when r.expires_at is not null and r.expires_at <= now() then 'expired' else 'live' end $$;
create or replace function clubx.clean(t text, mx int) returns text language plpgsql immutable as $$
declare s text := btrim(coalesce(t, '')); begin
  if s = '' or char_length(s) > mx then raise exception 'club:text'; end if;
  if s ~* '(https?://|www\.|<|>|javascript:)' then raise exception 'club:text'; end if;  -- reviewed words only: no links, no markup
  return s;
end $$;
/**
 * Small-cell protection for one set of cells that add up to a total (same rule as js/cohort.js protectCells).
 * cells: {"key": count}. Hides every cell of 1 to k-1; then, while the hidden cells add up to less than k (so the
 * total minus the shown cells would give them away), also hides the smallest shown cell. Zero is shown: it names
 * nobody. Returns {"key": count or null}.
 */
create or replace function clubx.protect(cells jsonb, k int) returns jsonb language plpgsql immutable as $$
declare hidden text[] := '{}'; s int; nxt text; res jsonb := '{}'; r record; begin
  select coalesce(array_agg(key), '{}') into hidden from jsonb_each_text(cells) where value::int > 0 and value::int < k;
  loop
    exit when cardinality(hidden) = 0;
    select coalesce(sum(value::int), 0) into s from jsonb_each_text(cells) where key = any (hidden);
    exit when s >= k;
    select key into nxt from jsonb_each_text(cells) where not (key = any (hidden)) and value::int > 0 order by value::int, key limit 1;
    exit when nxt is null;
    hidden := hidden || nxt;
  end loop;
  for r in select key, value::int as n from jsonb_each_text(cells) loop
    res := res || jsonb_build_object(r.key, case when r.key = any (hidden) then null else r.n end);
  end loop;
  return res;
end $$;

/* ------------------------------------------------ membership ------------------------------------------------ */
create or replace function public.club_group_create(group_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); c uuid; begin
  perform clubx.need('a4');
  if not exists (select 1 from public.club_adults where user_id = u) then raise exception 'club:adult'; end if;
  perform clubx.rate(u, 'group', 3, interval '7 days');
  insert into public.clubs (kind, name, owner_id) values ('group', clubx.clean(group_name, 60), u) returning id into c;
  insert into public.club_members (club_id, user_id) values (c, u);
  return c;
end $$;

/** A new single-use invitation, good for 72 hours. Returns the code once; only its hash is kept. */
create or replace function public.club_invite(c uuid) returns text
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); k public.clubs; code text; begin
  select * into k from public.clubs where id = c and closed_at is null; if k.id is null then raise exception 'club:not-member'; end if;
  perform clubx.need(case when k.kind = 'hosted' then 'a1' else 'a4' end);
  if k.kind = 'hosted' then perform clubx.need_publisher(c, u); else perform clubx.need_member(c, u); end if;
  perform clubx.rate(u, 'invite', 20, interval '1 day');
  code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  insert into public.club_invites (club_id, code_hash, created_by, expires_at) values (c, encode(sha256(convert_to(code, 'UTF8')), 'hex'), u, now() + interval '72 hours');
  return code;
end $$;
create or replace function public.club_invite_revoke(c uuid) returns int
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); n int; begin
  update public.club_invites set revoked_at = now() where club_id = c and created_by = u and used_at is null and revoked_at is null;
  get diagnostics n = row_count; return n;
end $$;

/** Redeem an invitation after signing in. A wrong, used, expired or revoked code all give the same answer.
    That answer is RETURNED ({"refused":"invalid"}), not raised: raising would undo the attempt counter with it, and a
    wrong code would then never count towards the hourly limit. The client turns it into the same refusal. */
create or replace function public.club_join(code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); i public.club_invites; k public.clubs; m public.club_members; begin
  if not exists (select 1 from public.club_adults where user_id = u) then raise exception 'club:adult'; end if;
  perform clubx.rate(u, 'join', 10, interval '1 hour');
  select * into i from public.club_invites where code_hash = encode(sha256(convert_to(upper(btrim(coalesce(code, ''))), 'UTF8')), 'hex') for update;
  if i.id is null or i.used_at is not null or i.revoked_at is not null or i.expires_at <= now() then return jsonb_build_object('refused', 'invalid'); end if;
  select * into k from public.clubs where id = i.club_id and closed_at is null; if k.id is null then return jsonb_build_object('refused', 'invalid'); end if;
  perform clubx.need(case when k.kind = 'hosted' then 'a1' else 'a4' end);
  m := clubx.member(k.id, u);
  if m.id is not null then return jsonb_build_object('club', k.id, 'member', m.id, 'already', true); end if;  -- the invitation stays unused
  if k.kind = 'group' then
    if (select count(*) from public.club_members where club_id = k.id and left_at is null) >= 5 then raise exception 'club:full'; end if;
    if exists (select 1 from public.club_members x where x.club_id = k.id and x.left_at is null and clubx.blocked(x.user_id, u)) then raise exception 'club:invalid'; end if;
  end if;
  insert into public.club_members (club_id, user_id) values (k.id, u) returning * into m;
  update public.club_invites set used_by = u, used_at = now() where id = i.id;
  return jsonb_build_object('club', k.id, 'member', m.id, 'already', false);
end $$;

/** Leave. Always allowed. Open-poll answers, pending invitations to start together and shared wins go with me. */
create or replace function public.club_leave(c uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); begin
  delete from public.club_votes v using public.club_polls p where v.poll_id = p.id and p.club_id = c and v.user_id = u and p.closes_at > now();
  update public.club_starts set state = 'cancelled' where club_id = c and (from_user = u or to_user = u) and state in ('sent', 'accepted');
  update public.club_wins set removed_at = now() where club_id = c and user_id = u and removed_at is null;
  update public.club_joins j set left_at = now() from public.club_responses r where r.id = j.challenge_id and r.club_id = c and j.user_id = u and j.left_at is null;
  update public.club_members set left_at = now(), perm_v = perm_v + 1 where club_id = c and user_id = u and left_at is null;
  return found;
end $$;

/** My sharing choices for one club. Turning a choice off always works; turning one on needs the feature to be on. */
create or replace function public.club_perms(c uuid, measure boolean default null, display_name text default null, clear_name boolean default false, mute boolean default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); m public.club_members; begin
  m := clubx.need_member(c, u);
  if measure is true or display_name is not null then perform clubx.need(case when (select kind from public.clubs where id = c) = 'hosted' then 'a1' else 'a4' end); end if;
  update public.club_members set
    measure_ok = coalesce(measure, measure_ok),
    show_name = case when clear_name then null when display_name is not null then clubx.clean(display_name, 24) else show_name end,
    muted = coalesce(mute, muted), perm_v = perm_v + 1
  where id = m.id returning * into m;
  if measure is false then delete from public.club_measures x using public.club_responses r where x.response_id = r.id and r.club_id = c and x.user_id = u
    and not exists (select 1 from public.club_releases z where z.kind = 'summary' and z.ref_id = r.id); end if;  -- not yet released: erased, never rebuilt
  return jsonb_build_object('member', m.id, 'perm_v', m.perm_v, 'measure_ok', m.measure_ok, 'show_name', m.show_name, 'muted', m.muted);
end $$;

/* ------------------------------------------------ what a member sees: one call ------------------------------------------------ */
create or replace function clubx.response_json(r public.club_responses, u uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', r.id, 'kind', r.kind, 'template', r.template, 'template_v', r.template_v, 'version', r.version, 'title', r.title, 'body', r.body, 'lang', r.lang,
    'author', (select coalesce(nullif(btrim(p.name), ''), 'QK') from public.profiles p where p.id = r.author_id), 'author_role', r.author_role, 'clip', r.clip_ref,
    'publish_at', r.publish_at, 'expires_at', r.expires_at, 'starts_on', r.starts_on, 'ends_on', r.ends_on, 'state', clubx.state(r),
    'used', (select jsonb_build_object('committed', o.committed_at is not null) from public.club_ops o where o.response_id = r.id and o.user_id = u),
    'joined', (select jsonb_build_object('joined_on', j.joined_on, 'paused', j.paused, 'private', j.private,
        'days', (select coalesce(jsonb_agg(jsonb_build_object('day', c.day, 'basis', c.basis) order by c.day), '[]') from public.club_claims c where c.challenge_id = r.id and c.user_id = u))
      from public.club_joins j where j.challenge_id = r.id and j.user_id = u and j.left_at is null)) $$;

create or replace function public.club_home() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare u uuid := clubx.uid(); res jsonb := '[]'; m record; k public.clubs; item jsonb; begin
  for m in select * from public.club_members where user_id = u and left_at is null order by joined_at loop
    select * into k from public.clubs where id = m.club_id; continue when k.closed_at is not null;
    item := jsonb_build_object('club', jsonb_build_object('id', k.id, 'kind', k.kind, 'name', k.name, 'tz', k.tz),
      'member', jsonb_build_object('id', m.id, 'perm_v', m.perm_v, 'measure_ok', m.measure_ok, 'show_name', m.show_name, 'muted', m.muted, 'joined_at', m.joined_at));
    if k.kind = 'hosted' then
      item := item || jsonb_build_object(
        'responses', case when clubx.is_on('a1') or clubx.is_on('a4') then (select coalesce(jsonb_agg(clubx.response_json(r, u) order by r.publish_at desc), '[]') from public.club_responses r where r.id in
          (select r0.id from public.club_responses r0 where r0.club_id = k.id and clubx.live(r0) and ((r0.kind = 'challenge' and clubx.is_on('a4')) or (r0.kind <> 'challenge' and clubx.is_on('a1'))) order by r0.publish_at desc limit 6)) else '[]'::jsonb end,
        'poll', case when clubx.is_on('a1') then (select jsonb_build_object('id', p.id, 'question', p.question, 'opens_at', p.opens_at, 'closes_at', p.closes_at,
            'my_choice', (select v.choice from public.club_votes v where v.poll_id = p.id and v.user_id = u))
          from public.club_polls p where p.club_id = k.id and p.withdrawn_at is null and p.opens_at <= now() and p.closes_at > now() order by p.opens_at desc limit 1) else null end);
    else
      item := item || jsonb_build_object(
        'people', (select coalesce(jsonb_agg(jsonb_build_object('id', x.user_id, 'name', coalesce(x.show_name, 'Teammate'), 'me', x.user_id = u) order by x.joined_at), '[]')
          from public.club_members x where x.club_id = k.id and x.left_at is null and not clubx.blocked(x.user_id, u)),
        'starts', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'mine', s.from_user = u, 'with', case when s.from_user = u then s.to_user else s.from_user end, 'at_utc', s.at_utc,
            'state', case when s.from_user = u and s.state = 'declined' then 'sent' else s.state end) order by s.at_utc), '[]')   -- a "no" stays private: the sender only ever sees "sent"
          from public.club_starts s where s.club_id = k.id and (s.from_user = u or s.to_user = u) and s.state in ('sent', 'accepted', 'declined') and s.expires_at > now()
            and not (s.to_user = u and s.state = 'declined') and not clubx.blocked(s.from_user, s.to_user)));
    end if;
    -- Shared wins: only those shared after I joined this time, not removed, not from or to a blocked person, last 7 days.
    item := item || jsonb_build_object('wins', case when clubx.is_on('a4') and not m.muted then (select coalesce(jsonb_agg(jsonb_build_object('id', w.id, 'name', w.show_name, 'day', w.day, 'mine', w.user_id = u,
        'cheers', (select count(*) from public.club_cheers c where c.win_id = w.id), 'cheered', exists (select 1 from public.club_cheers c where c.win_id = w.id and c.from_user = u)) order by w.created_at desc), '[]')
      from (select * from public.club_wins w0 where w0.club_id = k.id and w0.removed_at is null and w0.created_at >= m.joined_at and w0.created_at > now() - interval '7 days'
        and not clubx.blocked(w0.user_id, u) order by w0.created_at desc limit 10) w) else '[]'::jsonb end);
    res := res || jsonb_build_array(item);
  end loop;
  return jsonb_build_object('me', u, 'adult', exists (select 1 from public.club_adults where user_id = u), 'on', jsonb_build_object('a1', clubx.is_on('a1'), 'a4', clubx.is_on('a4')), 'clubs', res, 'at', now());
end $$;

/* ------------------------------------------------ the weekly question ------------------------------------------------ */
create or replace function public.club_poll_open(c uuid, opens timestamptz, closes timestamptz) returns uuid
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); p uuid; begin
  perform clubx.need('a1'); perform clubx.need_publisher(c, u);
  if closes <= greatest(opens, now()) or closes - opens < interval '1 hour' or closes - opens > interval '14 days' then raise exception 'club:dates'; end if;
  if exists (select 1 from public.club_polls where club_id = c and withdrawn_at is null and closes_at > now()) then raise exception 'club:one-poll'; end if;
  insert into public.club_polls (club_id, opens_at, closes_at, created_by) values (c, opens, closes, u) returning id into p;
  return p;
end $$;
create or replace function public.club_poll_withdraw(p uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); c uuid; begin
  select club_id into c from public.club_polls where id = p; if c is null then raise exception 'club:not-publisher'; end if;
  perform clubx.need_publisher(c, u);
  update public.club_polls set withdrawn_at = now() where id = p and withdrawn_at is null and closes_at > now();
  if found then delete from public.club_votes where poll_id = p; end if;
  return found;
end $$;
/** One answer per member, editable until the question closes. choice null withdraws it. A vote never changes a plan. */
create or replace function public.club_vote(p uuid, pick text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); q public.club_polls; m public.club_members; begin
  select * into q from public.club_polls where id = p; if q.id is null then raise exception 'club:not-member'; end if;
  m := clubx.need_member(q.club_id, u);
  if q.withdrawn_at is not null or now() < q.opens_at or now() >= q.closes_at then raise exception 'club:closed'; end if;
  if pick is null then delete from public.club_votes where poll_id = p and user_id = u; return jsonb_build_object('choice', null); end if;
  perform clubx.need('a1'); perform clubx.rate(u, 'vote', 30, interval '1 day');
  insert into public.club_votes (poll_id, user_id, member_id, choice) values (p, u, m.id, pick)
    on conflict (poll_id, user_id) do update set choice = excluded.choice, member_id = excluded.member_id, at = now();
  return jsonb_build_object('choice', pick);
end $$;
/**
 * What the coach may see of a question. Nothing before it closes. After: frozen totals when at least 10 people
 * answered, with small cells withheld. Never who answered or who chose what.
 */
create or replace function public.club_poll_result(p uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); q public.club_polls; n int; cells jsonb; shown jsonb; pay jsonb; top text; begin
  select * into q from public.club_polls where id = p; if q.id is null then raise exception 'club:not-publisher'; end if;
  perform clubx.need_publisher(q.club_id, u);
  if q.withdrawn_at is not null then return jsonb_build_object('status', 'withdrawn'); end if;
  if now() < q.closes_at then return jsonb_build_object('status', 'open', 'closes_at', q.closes_at); end if;
  select payload into pay from public.club_releases where kind = 'poll' and ref_id = p and window_no = 0;
  if pay is not null then return pay; end if;
  select count(*) into n from public.club_votes where poll_id = p;
  if n < 10 then pay := jsonb_build_object('status', 'withheld', 'why', 'fewer-than-10', 'closed_at', q.closes_at);
  else
    select jsonb_object_agg(c, (select count(*) from public.club_votes v where v.poll_id = p and v.choice = c)) into cells
      from unnest(array['time', 'travel', 'equipment', 'food-cost', 'family', 'other', 'skip']) c;
    shown := clubx.protect(cells, 10);
    select o.key into top from jsonb_each_text(cells) o where o.key <> 'skip' and (shown ->> o.key) is not null and o.value::int > 0
      and o.value::int > all (select x.value::int from jsonb_each_text(cells) x where x.key <> o.key and x.key <> 'skip') order by o.value::int desc limit 1;
    pay := jsonb_build_object('status', 'released', 'answers', n, 'cells', shown, 'top', top, 'min', 10, 'closed_at', q.closes_at);
  end if;
  insert into public.club_releases (kind, ref_id, payload) values ('poll', p, pay) on conflict do nothing;
  return (select payload from public.club_releases where kind = 'poll' and ref_id = p and window_no = 0);
end $$;

/* ------------------------------------------------ coach responses ------------------------------------------------ */
/** Create or edit a draft. p: { id?, club, kind, template, title, body, lang?, clip?, poll?, observe_days?, starts_on? } */
create or replace function public.club_response_save(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); c uuid := (p ->> 'club')::uuid; r public.club_responses; k text := coalesce(p ->> 'kind', 'response'); rid uuid; s date; begin
  perform clubx.need(case when k = 'challenge' then 'a4' else 'a1' end); perform clubx.need_publisher(c, u);
  s := nullif(p ->> 'starts_on', '')::date;
  if k = 'challenge' and s is null then raise exception 'club:dates'; end if;
  if (p ->> 'poll') is not null and not exists (select 1 from public.club_polls where id = (p ->> 'poll')::uuid and club_id = c) then raise exception 'club:not-publisher'; end if;
  if (p ->> 'id') is not null then
    select * into r from public.club_responses where id = (p ->> 'id')::uuid and club_id = c;
    if r.id is null or r.publish_at is not null or r.withdrawn_at is not null then raise exception 'club:not-draft'; end if;
    update public.club_responses set kind = k, template = p ->> 'template', title = clubx.clean(p ->> 'title', 90), body = clubx.clean(p ->> 'body', 600), lang = coalesce(p ->> 'lang', 'en'),
      clip_ref = nullif(p ->> 'clip', ''), poll_id = (p ->> 'poll')::uuid, observe_days = coalesce((p ->> 'observe_days')::int, 7),
      starts_on = case when k = 'challenge' then s end, ends_on = case when k = 'challenge' then s + 29 end, updated_at = now() where id = r.id;
    return r.id;
  end if;
  insert into public.club_responses (club_id, kind, template, title, body, lang, author_id, clip_ref, poll_id, observe_days, starts_on, ends_on)
    values (c, k, p ->> 'template', clubx.clean(p ->> 'title', 90), clubx.clean(p ->> 'body', 600), coalesce(p ->> 'lang', 'en'), u, nullif(p ->> 'clip', ''), (p ->> 'poll')::uuid,
      coalesce((p ->> 'observe_days')::int, 7), case when k = 'challenge' then s end, case when k = 'challenge' then s + 29 end)
    returning id into rid;
  return rid;
end $$;
create or replace function public.club_response_publish(rid uuid, publish timestamptz default null, expires timestamptz default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); r public.club_responses; pa timestamptz := greatest(coalesce(publish, now()), now()); ea timestamptz; tz text; begin
  select * into r from public.club_responses where id = rid; if r.id is null then raise exception 'club:not-publisher'; end if;
  perform clubx.need(case when r.kind = 'challenge' then 'a4' else 'a1' end); perform clubx.need_publisher(r.club_id, u);
  if r.publish_at is not null or r.withdrawn_at is not null then raise exception 'club:not-draft'; end if;
  select k.tz into tz from public.clubs k where k.id = r.club_id;
  if r.kind = 'challenge' then
    if r.starts_on < (now() at time zone tz)::date then raise exception 'club:dates'; end if;
    ea := ((r.ends_on + 11)::timestamp at time zone tz);  -- stays readable for the 10 days late uploads are accepted
  else
    ea := coalesce(expires, pa + interval '7 days');
    if ea <= pa or ea > pa + interval '35 days' then raise exception 'club:dates'; end if;
  end if;
  update public.club_responses set publish_at = pa, expires_at = ea, author_id = u, updated_at = now() where id = rid returning * into r;
  return jsonb_build_object('id', r.id, 'state', clubx.state(r), 'publish_at', r.publish_at, 'expires_at', r.expires_at, 'version', r.version);
end $$;
create or replace function public.club_response_withdraw(rid uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); c uuid; begin
  select club_id into c from public.club_responses where id = rid; if c is null then raise exception 'club:not-publisher'; end if;
  perform clubx.need_publisher(c, u);
  update public.club_responses set withdrawn_at = now(), updated_at = now() where id = rid and withdrawn_at is null;
  return found;
end $$;
/** A material change is a NEW version: the old one is withdrawn and the new one takes its dates. */
create or replace function public.club_response_correct(rid uuid, new_title text, new_body text) returns uuid
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); r public.club_responses; nid uuid; begin
  select * into r from public.club_responses where id = rid; if r.id is null then raise exception 'club:not-publisher'; end if;
  perform clubx.need(case when r.kind = 'challenge' then 'a4' else 'a1' end); perform clubx.need_publisher(r.club_id, u);
  if r.publish_at is null or r.withdrawn_at is not null then raise exception 'club:not-live'; end if;
  insert into public.club_responses (club_id, kind, template, template_v, version, supersedes, title, body, lang, author_id, clip_ref, poll_id, publish_at, expires_at, observe_days, starts_on, ends_on)
    values (r.club_id, r.kind, r.template, r.template_v, r.version + 1, r.id, clubx.clean(new_title, 90), clubx.clean(new_body, 600), r.lang, u, r.clip_ref, r.poll_id, greatest(r.publish_at, now()), r.expires_at, r.observe_days, r.starts_on, r.ends_on)
    returning id into nid;
  update public.club_responses set withdrawn_at = now(), updated_at = now() where id = rid;
  if r.kind = 'challenge' then  -- people and their days carry over to the corrected version
    update public.club_joins set challenge_id = nid where challenge_id = rid; update public.club_claims set challenge_id = nid where challenge_id = rid;
  end if;
  return nid;
end $$;
/** The coach's own view of one club: its responses in every state, its questions, how many invitations are open. No member list. */
create or replace function public.club_coach_home(c uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare u uuid := clubx.uid(); k public.clubs; n int; begin
  perform clubx.need_publisher(c, u);
  select * into k from public.clubs where id = c;
  select count(*) into n from public.club_members where club_id = c and left_at is null;
  return jsonb_build_object('club', jsonb_build_object('id', k.id, 'name', k.name, 'tz', k.tz), 'on', jsonb_build_object('a1', clubx.is_on('a1'), 'a4', clubx.is_on('a4')),
    'members', case when n >= 10 then to_jsonb(n) else null end,
    'responses', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.kind, 'template', r.template, 'version', r.version, 'title', r.title, 'body', r.body, 'lang', r.lang, 'state', clubx.state(r),
        'publish_at', r.publish_at, 'expires_at', r.expires_at, 'observe_days', r.observe_days, 'starts_on', r.starts_on, 'ends_on', r.ends_on, 'supersedes', r.supersedes) order by r.created_at desc), '[]')
      from public.club_responses r where r.id in (select r0.id from public.club_responses r0 where r0.club_id = c order by r0.created_at desc limit 30)),
    'polls', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'question', p.question, 'opens_at', p.opens_at, 'closes_at', p.closes_at, 'withdrawn', p.withdrawn_at is not null) order by p.opens_at desc), '[]')
      from (select * from public.club_polls where club_id = c order by opens_at desc limit 10) p),
    'open_invites', (select count(*) from public.club_invites where club_id = c and used_at is null and revoked_at is null and expires_at > now()),
    'open_reports', (select count(*) from public.club_reports where club_id = c and state = 'open'));
end $$;
/** The clubs I may publish to (for the coach page). */
create or replace function public.club_mine_to_publish() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', k.id, 'name', k.name, 'tz', k.tz) order by k.created_at), '[]')
  from public.clubs k where k.kind = 'hosted' and clubx.publisher(k.id, auth.uid()) $$;

/* ------------------------------------------------ using a response, once ------------------------------------------------ */
/**
 * Reserve the one use of a response for me. The phone sends a key it made up; the same key again gives the same
 * answer (a retry after a lost reply is safe); a different key from my other phone is told it was already used.
 */
create or replace function public.club_reserve(rid uuid, op text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); r public.club_responses; o public.club_ops; begin
  select * into r from public.club_responses where id = rid; if r.id is null then raise exception 'club:not-member'; end if;
  perform clubx.need_member(r.club_id, u); perform clubx.need('a1');
  if r.kind <> 'response' or not clubx.live(r) then raise exception 'club:not-live'; end if;
  insert into public.club_ops (response_id, user_id, op_key) values (rid, u, op) on conflict (response_id, user_id) do nothing;
  select * into o from public.club_ops where response_id = rid and user_id = u;
  if o.op_key <> op then return jsonb_build_object('ok', false, 'reason', 'used'); end if;
  return jsonb_build_object('ok', true, 'committed', o.committed_at is not null, 'version', r.version);
end $$;
create or replace function public.club_commit(rid uuid, op text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); o public.club_ops; begin
  update public.club_ops set committed_at = coalesce(committed_at, now()) where response_id = rid and user_id = u and op_key = op returning * into o;
  if o.response_id is null then return jsonb_build_object('ok', false, 'reason', 'no-reservation'); end if;
  return jsonb_build_object('ok', true, 'committed', true);
end $$;
/** Count one thing I did, if and only if I said my taps may be counted in this club. One of each kind per response. */
create or replace function public.club_measure(rid uuid, k text, v text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); r public.club_responses; m public.club_members; begin
  select * into r from public.club_responses where id = rid; if r.id is null then raise exception 'club:not-member'; end if;
  m := clubx.need_member(r.club_id, u);
  if not m.measure_ok or not clubx.is_on('a1') then return jsonb_build_object('stored', false); end if;
  if exists (select 1 from public.club_releases where kind = 'summary' and ref_id = rid) then return jsonb_build_object('stored', false, 'why', 'released'); end if;
  perform clubx.rate(u, 'measure', 200, interval '1 day');
  insert into public.club_measures (response_id, user_id, kind, val) values (rid, u, k, v)
    on conflict (response_id, user_id, kind) do update set val = excluded.val, at = now() where club_measures.kind = 'feedback';
  return jsonb_build_object('stored', true);
end $$;
/**
 * The protected summary of one response, only after its observation window. Each figure has its own denominator and
 * is shown only when it is at least 10 and the step down to it from the figure before is 0 or at least 10 (so a
 * difference between two shown figures never points at fewer than 10 people). Frozen once made.
 */
create or replace function public.club_summary(rid uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); r public.club_responses; pay jsonb; fin timestamptz; el int; prev int; n int; fig jsonb := '{}'; kk text; fb jsonb; nf int; cohort uuid[]; begin
  select * into r from public.club_responses where id = rid; if r.id is null then raise exception 'club:not-publisher'; end if;
  perform clubx.need_publisher(r.club_id, u);
  if r.publish_at is null then return jsonb_build_object('status', 'draft'); end if;
  fin := least(coalesce(r.withdrawn_at, 'infinity'), coalesce(r.expires_at, 'infinity'), r.publish_at + interval '35 days') + make_interval(days => r.observe_days);
  if now() < fin then return jsonb_build_object('status', 'waiting', 'after', fin); end if;
  select payload into pay from public.club_releases where kind = 'summary' and ref_id = rid and window_no = 0;
  if pay is not null then return pay; end if;
  -- The closed cohort: members who had said "count me" and were in the club while the response was up.
  select coalesce(array_agg(distinct m.user_id), '{}') into cohort from public.club_members m where m.club_id = r.club_id and m.measure_ok and m.joined_at < fin and (m.left_at is null or m.left_at > r.publish_at);
  el := cardinality(cohort);
  if el < 10 then pay := jsonb_build_object('status', 'withheld', 'why', 'fewer-than-10');
  else
    prev := el;
    foreach kk in array array['viewed', 'accepted', 'started', 'completed'] loop
      select count(*) into n from public.club_measures x where x.user_id = any (cohort) and x.response_id = rid and x.kind = kk;
      if n >= 10 and (prev - n >= 10 or (prev - n = 0 and prev <> el)) then fig := fig || jsonb_build_object(kk, n); prev := n; else fig := fig || jsonb_build_object(kk, null); end if;
    end loop;
    select count(*) into nf from public.club_measures x where x.user_id = any (cohort) and x.response_id = rid and x.kind = 'feedback';
    if nf >= 10 then
      select jsonb_object_agg(v, (select count(*) from public.club_measures x where x.user_id = any (cohort) and x.response_id = rid and x.kind = 'feedback' and x.val = v)) into fb
        from unnest(array['helped', 'too-much', 'no-difference', 'unclear']) v;
      fb := jsonb_build_object('answers', nf, 'cells', clubx.protect(fb, 10));
    else fb := null; end if;
    pay := jsonb_build_object('status', 'released', 'eligible', el, 'figures', fig, 'denominator', 'eligible', 'feedback', fb, 'min', 10, 'window_days', r.observe_days,
      'note', 'Counts of people who chose to be counted. They show what happened, not why.');
  end if;
  insert into public.club_releases (kind, ref_id, payload) values ('summary', rid, pay) on conflict do nothing;
  return (select payload from public.club_releases where kind = 'summary' and ref_id = rid and window_no = 0);
end $$;

/* ------------------------------------------------ the 30-day challenge ------------------------------------------------ */
create or replace function clubx.challenge(rid uuid, u uuid) returns public.club_responses language plpgsql stable security definer set search_path = public as $$
declare r public.club_responses; begin
  select * into r from public.club_responses where id = rid and kind = 'challenge'; if r.id is null then raise exception 'club:not-member'; end if;
  perform clubx.need_member(r.club_id, u); return r;
end $$;
/** Join (late is fine: only days from today on can count). Joining writes nothing to anyone's plan. */
create or replace function public.club_challenge_join(rid uuid, keep_private boolean default true) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); r public.club_responses; tz text; today date; begin
  perform clubx.need('a4'); r := clubx.challenge(rid, u);
  if not clubx.live(r) then raise exception 'club:not-live'; end if;
  select k.tz into tz from public.clubs k where k.id = r.club_id; today := (now() at time zone tz)::date;
  if today > r.ends_on then raise exception 'club:closed'; end if;
  insert into public.club_joins (challenge_id, user_id, joined_on, private) values (rid, u, greatest(today - 1, r.starts_on), keep_private)
    on conflict (challenge_id, user_id) do update set left_at = null, paused = false, private = excluded.private,
      joined_on = case when club_joins.left_at is null then club_joins.joined_on else excluded.joined_on end;
  return jsonb_build_object('joined', true, 'starts_on', r.starts_on, 'ends_on', r.ends_on);
end $$;
/** Leave quietly, pause or resume. forget also removes the days I already added. Always allowed. */
create or replace function public.club_challenge_set(rid uuid, action text) returns boolean
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); begin
  if action = 'pause' then update public.club_joins set paused = true where challenge_id = rid and user_id = u and left_at is null;
  elsif action = 'resume' then perform clubx.need('a4'); update public.club_joins set paused = false where challenge_id = rid and user_id = u and left_at is null;
  elsif action in ('leave', 'forget') then
    update public.club_joins set left_at = now() where challenge_id = rid and user_id = u and left_at is null;
    if action = 'forget' then delete from public.club_claims where challenge_id = rid and user_id = u; end if;
  else raise exception 'club:action'; end if;
  return found;
end $$;
/**
 * Add my day. day is MY local date when I did it (the phone keeps it, so a late upload, a flight or a midnight
 * crossing cannot move it). One per member per day, whatever I did and however much. The server accepts a day that
 * has started somewhere on Earth and is at most 10 days old.
 */
create or replace function public.club_claim(rid uuid, on_day date, how text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); r public.club_responses; j public.club_joins; n int; begin
  perform clubx.need('a4'); r := clubx.challenge(rid, u);
  if r.withdrawn_at is not null or r.publish_at is null or not clubx.publisher(r.club_id, r.author_id) then raise exception 'club:not-live'; end if;
  select * into j from public.club_joins where challenge_id = rid and user_id = u and left_at is null; if j.user_id is null then raise exception 'club:not-joined'; end if;
  if j.paused then raise exception 'club:paused'; end if;
  if on_day < greatest(r.starts_on, j.joined_on) or on_day > r.ends_on then raise exception 'club:day'; end if;
  if on_day > (now() at time zone 'Pacific/Kiritimati')::date or on_day < (now() at time zone 'Etc/GMT+12')::date - 10 then raise exception 'club:day'; end if;
  perform clubx.rate(u, 'claim', 60, interval '1 day');
  insert into public.club_claims (challenge_id, user_id, day, basis) values (rid, u, on_day, how) on conflict do nothing;
  get diagnostics n = row_count;
  return jsonb_build_object('ok', true, 'new', n = 1, 'days', (select count(*) from public.club_claims where challenge_id = rid and user_id = u));
end $$;
/** The record behind a day turned out wrong (a set deleted, a workout removed): take my day back. */
create or replace function public.club_claim_revoke(rid uuid, on_day date) returns boolean
language plpgsql security definer set search_path = public as $$
begin delete from public.club_claims where challenge_id = rid and user_id = clubx.uid() and day = on_day; return found; end $$;

/* ------------------------------------------------ company, not coaching ------------------------------------------------ */
/** Ask one teammate in my private group to start together, now or at a time. It only coordinates company. */
create or replace function public.club_start(c uuid, to_whom uuid, at_time timestamptz) returns uuid
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); sid uuid; begin
  perform clubx.need('a4'); perform clubx.need_member(c, u);
  if (select kind from public.clubs where id = c) <> 'group' or (clubx.member(c, to_whom)).id is null or clubx.blocked(u, to_whom) then raise exception 'club:not-member'; end if;
  if at_time < now() - interval '5 minutes' or at_time > now() + interval '7 days' then raise exception 'club:dates'; end if;
  if (select count(*) from public.club_starts where from_user = u and to_user = to_whom and state = 'sent' and expires_at > now()) >= 2 then raise exception 'club:rate'; end if;
  perform clubx.rate(u, 'start', 10, interval '1 day');
  insert into public.club_starts (club_id, from_user, to_user, at_utc, expires_at) values (c, u, to_whom, at_time, at_time + interval '2 hours') returning id into sid;
  return sid;
end $$;
create or replace function public.club_start_answer(sid uuid, answer text) returns boolean
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); begin
  if answer in ('accept', 'decline') then
    if answer = 'accept' then perform clubx.need('a4'); end if;
    update public.club_starts set state = case when answer = 'accept' then 'accepted' else 'declined' end where id = sid and to_user = u and state in ('sent', 'accepted') and expires_at > now();
  elsif answer = 'cancel' then update public.club_starts set state = 'cancelled' where id = sid and from_user = u and state in ('sent', 'accepted', 'declined');
  else raise exception 'club:action'; end if;
  return found;
end $$;
/** Share "I showed up today" with one club or group, under the name I chose. Nothing else about the day goes with it. */
create or replace function public.club_win_share(c uuid, on_day date, display_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); m public.club_members; wid uuid; begin
  perform clubx.need('a4'); m := clubx.need_member(c, u);
  if on_day > (now() at time zone 'Pacific/Kiritimati')::date or on_day < (now() at time zone 'Etc/GMT+12')::date - 2 then raise exception 'club:day'; end if;
  perform clubx.rate(u, 'win', 6, interval '1 day');
  insert into public.club_wins (club_id, user_id, member_id, day, show_name) values (c, u, m.id, on_day, clubx.clean(display_name, 24))
    on conflict (club_id, user_id, day) do update set removed_at = null, show_name = excluded.show_name, member_id = excluded.member_id, created_at = now() returning id into wid;
  return wid;
end $$;
create or replace function public.club_win_remove(wid uuid) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  update public.club_wins set removed_at = now() where id = wid and user_id = clubx.uid() and removed_at is null;
  if found then delete from public.club_cheers where win_id = wid; end if;
  return found;
end $$;
/** One preset cheer per teammate per win; undo takes it back. A cheer changes no score, rank, win or prize. */
create or replace function public.club_cheer(wid uuid, undo boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); w public.club_wins; m public.club_members; begin
  select * into w from public.club_wins where id = wid and removed_at is null; if w.id is null then raise exception 'club:not-member'; end if;
  m := clubx.need_member(w.club_id, u);
  if undo then delete from public.club_cheers where win_id = wid and from_user = u; return jsonb_build_object('cheered', false); end if;
  perform clubx.need('a4');
  if w.user_id = u or clubx.blocked(u, w.user_id) or w.created_at < m.joined_at or w.created_at < now() - interval '7 days' then raise exception 'club:not-member'; end if;
  perform clubx.rate(u, 'cheer', 40, interval '1 day');
  insert into public.club_cheers (win_id, from_user) values (wid, u) on conflict do nothing;
  return jsonb_build_object('cheered', true);
end $$;
create or replace function public.club_block(who uuid, is_on boolean default true) returns boolean
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); begin
  if who = u then return false; end if;
  if is_on then
    insert into public.club_blocks (user_id, blocked_id) values (u, who) on conflict do nothing;
    update public.club_starts set state = 'cancelled' where ((from_user = u and to_user = who) or (from_user = who and to_user = u)) and state in ('sent', 'accepted');
    delete from public.club_cheers c using public.club_wins w where c.win_id = w.id and ((c.from_user = who and w.user_id = u) or (c.from_user = u and w.user_id = who));
  else delete from public.club_blocks where user_id = u and blocked_id = who; end if;
  return true;
end $$;
create or replace function public.club_report(c uuid, k text, ref uuid, why text) returns boolean
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); begin
  perform clubx.need_member(c, u); perform clubx.rate(u, 'report', 10, interval '1 day');
  insert into public.club_reports (reporter, club_id, kind, ref_id, reason) values (u, c, k, ref, why) on conflict do nothing;
  return true;
end $$;
/** A moderator sees the reported item itself and nothing about the people's plans. */
create or replace function public.club_reports_open(c uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare u uuid := clubx.uid(); begin
  if not clubx.moderator(c, u) then raise exception 'club:not-publisher'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.kind, 'reason', r.reason, 'at', r.at,
      'item', case r.kind when 'win' then (select jsonb_build_object('name', w.show_name, 'day', w.day, 'removed', w.removed_at is not null) from public.club_wins w where w.id = r.ref_id)
        when 'response' then (select jsonb_build_object('title', x.title, 'body', x.body) from public.club_responses x where x.id = r.ref_id) else null end) order by r.at), '[]')
    from public.club_reports r where r.club_id = c and r.state = 'open');
end $$;
create or replace function public.club_moderate(report uuid, action text) returns boolean
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); r public.club_reports; begin
  select * into r from public.club_reports where id = report and state = 'open'; if r.id is null or not clubx.moderator(r.club_id, u) then raise exception 'club:not-publisher'; end if;
  if action = 'remove' then
    if r.kind = 'win' then update public.club_wins set removed_at = now() where id = r.ref_id and club_id = r.club_id; delete from public.club_cheers where win_id = r.ref_id;
    elsif r.kind = 'response' then update public.club_responses set withdrawn_at = now() where id = r.ref_id and club_id = r.club_id and withdrawn_at is null; end if;
    update public.club_reports set state = 'removed', reviewed_by = u, reviewed_at = now() where id = report;
  elsif action = 'dismiss' then update public.club_reports set state = 'dismissed', reviewed_by = u, reviewed_at = now() where id = report;
  else raise exception 'club:action'; end if;
  return true;
end $$;

/* ------------------------------------------------ my data ------------------------------------------------ */
create or replace function public.club_export() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'memberships', (select coalesce(jsonb_agg(to_jsonb(m) - 'user_id'), '[]') from public.club_members m where m.user_id = auth.uid()),
    'votes', (select coalesce(jsonb_agg(jsonb_build_object('poll', v.poll_id, 'choice', v.choice, 'at', v.at)), '[]') from public.club_votes v where v.user_id = auth.uid()),
    'used', (select coalesce(jsonb_agg(jsonb_build_object('response', o.response_id, 'reserved_at', o.reserved_at, 'committed_at', o.committed_at)), '[]') from public.club_ops o where o.user_id = auth.uid()),
    'counted', (select coalesce(jsonb_agg(jsonb_build_object('response', x.response_id, 'kind', x.kind, 'val', x.val, 'at', x.at)), '[]') from public.club_measures x where x.user_id = auth.uid()),
    'challenge_days', (select coalesce(jsonb_agg(jsonb_build_object('challenge', c.challenge_id, 'day', c.day, 'basis', c.basis)), '[]') from public.club_claims c where c.user_id = auth.uid()),
    'wins', (select coalesce(jsonb_agg(jsonb_build_object('club', w.club_id, 'day', w.day, 'name', w.show_name, 'removed', w.removed_at is not null)), '[]') from public.club_wins w where w.user_id = auth.uid()),
    'cheers_sent', (select count(*) from public.club_cheers c where c.from_user = auth.uid()),
    'blocks', (select coalesce(jsonb_agg(b.blocked_id), '[]') from public.club_blocks b where b.user_id = auth.uid()),
    'reports', (select coalesce(jsonb_agg(jsonb_build_object('kind', r.kind, 'reason', r.reason, 'at', r.at, 'state', r.state)), '[]') from public.club_reports r where r.reporter = auth.uid())) $$;
/** Remove everything of mine from the community tables. Totals already released stay as released (they name nobody). */
create or replace function public.club_delete_mine() returns boolean
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); begin
  delete from public.club_votes where user_id = u; delete from public.club_ops where user_id = u; delete from public.club_measures where user_id = u;
  delete from public.club_claims where user_id = u; delete from public.club_joins where user_id = u;
  delete from public.club_cheers where from_user = u; delete from public.club_wins where user_id = u;
  delete from public.club_starts where from_user = u or to_user = u; delete from public.club_reports where reporter = u;
  delete from public.club_blocks where user_id = u; delete from public.club_invites where created_by = u and used_at is null;
  delete from public.club_members where user_id = u; delete from public.club_attempts where uid = u;
  delete from public.clubs k where k.kind = 'group' and not exists (select 1 from public.club_members m where m.club_id = k.id and m.left_at is null);
  return true;
end $$;

/* ------------------------------------------------ who may call what ------------------------------------------------ */
do $g$ declare f text; begin
  foreach f in array array[
    'club_group_create(text)', 'club_invite(uuid)', 'club_invite_revoke(uuid)', 'club_join(text)', 'club_leave(uuid)', 'club_perms(uuid, boolean, text, boolean, boolean)', 'club_home()',
    'club_poll_open(uuid, timestamptz, timestamptz)', 'club_poll_withdraw(uuid)', 'club_vote(uuid, text)', 'club_poll_result(uuid)',
    'club_response_save(jsonb)', 'club_response_publish(uuid, timestamptz, timestamptz)', 'club_response_withdraw(uuid)', 'club_response_correct(uuid, text, text)', 'club_coach_home(uuid)', 'club_mine_to_publish()',
    'club_reserve(uuid, text)', 'club_commit(uuid, text)', 'club_measure(uuid, text, text)', 'club_summary(uuid)',
    'club_challenge_join(uuid, boolean)', 'club_challenge_set(uuid, text)', 'club_claim(uuid, date, text)', 'club_claim_revoke(uuid, date)',
    'club_start(uuid, uuid, timestamptz)', 'club_start_answer(uuid, text)', 'club_win_share(uuid, date, text)', 'club_win_remove(uuid)', 'club_cheer(uuid, boolean)',
    'club_block(uuid, boolean)', 'club_report(uuid, text, uuid, text)', 'club_reports_open(uuid)', 'club_moderate(uuid, text)', 'club_export()', 'club_delete_mine()'] loop
    execute format('revoke execute on function public.%s from public', f);
    if exists (select 1 from pg_roles where rolname = 'anon') then execute format('revoke execute on function public.%s from anon', f); end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') then execute format('grant execute on function public.%s to authenticated', f); end if;
  end loop;
end $g$;
