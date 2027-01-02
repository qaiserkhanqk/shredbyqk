-- 1 Jan 2027 · Friends and moments (QK: "yes, build moments and friends"). FORWARD and ADDITIVE; safe to run twice.
-- Rollback: supabase/migrations/rollback/20270101_club_friends_down.sql. NOT APPLIED to any live project: QK applies it.
-- Needs 20261225_club_a.sql (and sits after 20261226_club_c.sql). Test: tests/club-friends.pglite.mjs (in memory only).
--
-- Rules:
--   • Private groups only (2 to 5 checked adults, by invitation). Every call checks both people are adults on the
--     server's own list, are in that group now, and have not blocked each other.
--   • A number is shared per person and per number. A yes is a row in friend_shares; no row means no. Only four numbers
--     exist. The server keeps today's and yesterday's only, and only while somebody may see them.
--   • A moment is seen by its author and the people picked for it, and by nobody who joins later. Removing it deletes the
--     photo. After 30 days nobody can open it, and a daily job deletes it (friend_clean, at the end of this file).
--   • The person who made the group can remove a friend. That also cancels the group's unused invitation codes.
--   • Leaving a group, blocking, and deleting an account remove shares, photos and comments at once. All of those, and
--     every "off", keep working while the switch is off.
--   • A deleted post that somebody reported disappears for everybody at once and waits, hidden, for a moderator (30 days at
--     most). "Delete my community data" and deleting the account delete it at once, reported or not.
--   • A moderator can suspend a person: no friends features until the server lifts it.
--   • Deleting the account of the person who made a group no longer deletes the group.
--   • Row-level security is on with an explicit "nobody" policy: the app reaches these tables only through functions.
alter table public.club_switches drop constraint if exists club_switches_key_check;
alter table public.club_switches add constraint club_switches_key_check check (key in ('a1','a4','b7','c8','c10','f1'));
alter table public.club_reports drop constraint if exists club_reports_kind_check;
alter table public.club_reports add constraint club_reports_kind_check check (kind in ('win', 'response', 'member', 'local', 'moment', 'comment'));

create table if not exists public.friend_shares (
  club_id uuid not null references public.clubs (id) on delete cascade,
  from_user uuid not null references auth.users (id) on delete cascade,
  from_member uuid not null references public.club_members (id) on delete cascade,
  to_user uuid not null references auth.users (id) on delete cascade,
  to_member uuid not null references public.club_members (id) on delete cascade,
  kind text not null check (kind in ('sleep', 'recovery', 'effort', 'streak')),
  words_v int not null default 1, given_at timestamptz not null default now(),
  primary key (club_id, from_user, to_user, kind), check (from_user <> to_user)
);
create table if not exists public.friend_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('sleep', 'recovery', 'effort', 'streak')),
  day date not null, val int not null check (val between 0 and 5000), at timestamptz not null default now(),
  primary key (user_id, kind)
);
create table if not exists public.friend_moments (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  member_id uuid not null references public.club_members (id) on delete cascade,
  what text not null check (what ~ '^[a-z][a-zA-Z_-]{1,30}$' and what not in ('physio', 'recovery', 'massage', 'breathing', 'other')),
  mins int not null check (mins between 1 and 1440), day date not null,
  caption text check (caption is null or char_length(caption) between 1 and 200),
  photo bytea not null check (octet_length(photo) between 100 and 400000),
  created_at timestamptz not null default now(), gone_at timestamptz -- deleted by its author while reported: nobody but a moderator sees it
);
create index if not exists friend_moments_club on public.friend_moments (club_id, created_at);
create table if not exists public.friend_moment_to (
  moment_id uuid not null references public.friend_moments (id) on delete cascade,
  to_user uuid not null references auth.users (id) on delete cascade,
  to_member uuid not null references public.club_members (id) on delete cascade,
  primary key (moment_id, to_user)
);
create table if not exists public.friend_comments (
  id uuid primary key default gen_random_uuid(),
  moment_id uuid not null references public.friend_moments (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  member_id uuid not null references public.club_members (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 200), created_at timestamptz not null default now(), gone_at timestamptz
);
create index if not exists friend_comments_m on public.friend_comments (moment_id, created_at);
-- What was agreed: who said yes to whom, for which number, which version of the words they saw (js/community/api.js WORDS_V), and when it ended.
create table if not exists public.friend_agreed (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references auth.users (id) on delete cascade, to_user uuid not null references auth.users (id) on delete cascade,
  kind text not null, words_v int not null, on_at timestamptz not null default now(), off_at timestamptz
);
create index if not exists friend_agreed_i on public.friend_agreed (from_user, to_user, kind);
-- Suspended by a moderator. Lifted only by the service role: delete the row.
create table if not exists public.friend_suspended (user_id uuid primary key references auth.users (id) on delete cascade, at timestamptz not null default now(), by_user uuid references auth.users (id) on delete set null);
-- Who may review reported photos and comments, in any private group. Written by the service role only.
create table if not exists public.friend_moderators (user_id uuid primary key references auth.users (id) on delete cascade, added_at timestamptz not null default now());

do $t$ declare t text; begin
  foreach t in array array['friend_shares', 'friend_days', 'friend_moments', 'friend_moment_to', 'friend_comments', 'friend_moderators', 'friend_agreed', 'friend_suspended'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists club_closed on public.%I', t);
    execute format('create policy club_closed on public.%I for all using (false) with check (false)', t);
    execute format('revoke all on public.%I from public', t);
    if exists (select 1 from pg_roles where rolname = 'anon') then execute format('revoke all on public.%I from anon', t); end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') then execute format('revoke all on public.%I from authenticated', t); end if;
  end loop;
end $t$;

-- A group outlives the account that made it: the next person runs it (clubx.friend_lead). A hosted club still goes with its owner.
alter table public.clubs drop constraint if exists clubs_owner_id_fkey;
alter table public.clubs add constraint clubs_owner_id_fkey foreign key (owner_id) references auth.users (id) on delete set null;
create or replace function clubx.owner_gone() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'hosted' or not exists (select 1 from public.club_members where club_id = new.id and left_at is null and user_id <> old.owner_id) then delete from public.clubs where id = new.id; end if;
  return null;
end $$;
drop trigger if exists owner_gone on public.clubs;
create trigger owner_gone after update of owner_id on public.clubs for each row when (old.owner_id is not null and new.owner_id is null) execute function clubx.owner_gone();

/* ------------------------------------------------ helpers (not callable by the app) ------------------------------------------------ */
/** Two different checked adults, both in this private group now, neither blocking the other. */
create or replace function clubx.mates(c uuid, a uuid, b uuid) returns boolean language sql stable security definer set search_path = public as $$
  select a <> b and (select kind from public.clubs where id = c) = 'group' and (clubx.member(c, a)).id is not null and (clubx.member(c, b)).id is not null
    and (select count(*) from public.club_adults where user_id in (a, b)) = 2 and not clubx.blocked(a, b)
    and not exists (select 1 from public.friend_suspended where user_id in (a, b)) $$;
create or replace function clubx.need_not_suspended(u uuid) returns void language plpgsql stable security definer set search_path = public as $$
begin if exists (select 1 from public.friend_suspended where user_id = u) then raise exception 'club:suspended'; end if; end $$;
-- Insults and hate words, whole words only, for captions and comments. [J] A short list to start with; photos have no automatic filter.
create or replace function clubx.friend_words(t text, mx int) returns text language plpgsql immutable set search_path = public as $$
declare s text := clubx.clean(t, mx); begin
  if s ~* '\m(sluts?|whores?|cunts?|niggers?|faggots?|retards?|rapists?|kanjar|kill yourself|kys)\M' then raise exception 'club:words'; end if;
  return s;
end $$;
create or replace function clubx.need_friend_group(c uuid, u uuid) returns public.club_members language plpgsql stable security definer set search_path = public as $$
declare m public.club_members; begin
  m := clubx.need_member(c, u);
  if (select kind from public.clubs where id = c) <> 'group' then raise exception 'club:not-member'; end if;
  if not exists (select 1 from public.club_adults where user_id = u) then raise exception 'club:adult'; end if;
  perform clubx.need_not_suspended(u);
  return m;
end $$;
/** May this person see this moment now? */
create or replace function clubx.moment_seen(x public.friend_moments, u uuid) returns boolean language sql stable security definer set search_path = public as $$
  select x.id is not null and x.gone_at is null and x.created_at > now() - interval '30 days' and (clubx.member(x.club_id, u)).id is not null and (x.user_id = u
    or (clubx.mates(x.club_id, x.user_id, u) and exists (select 1 from public.friend_moment_to t where t.moment_id = x.id and t.to_user = u)
      and not exists (select 1 from public.club_reports r where r.reporter = u and r.kind = 'moment' and r.ref_id = x.id))) $$;
create or replace function clubx.friend_open(k text, ref uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.club_reports where kind = k and ref_id = ref and state = 'open') $$;
/** Take a comment or a photo away: deleted, or, while a report about it (or a comment under it) is open, hidden from everybody until decided. */
create or replace function clubx.friend_drop(k text, ref uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if k = 'comment' then
    if clubx.friend_open('comment', ref) then update public.friend_comments set gone_at = coalesce(gone_at, now()) where id = ref; else delete from public.friend_comments where id = ref; end if;
  elsif clubx.friend_open('moment', ref) or exists (select 1 from public.friend_comments c where c.moment_id = ref and clubx.friend_open('comment', c.id)) then
    update public.friend_moments set gone_at = coalesce(gone_at, now()) where id = ref;
  else delete from public.friend_moments where id = ref; end if;
end $$;
/** What was hidden and is no longer waiting for anybody is deleted. */
create or replace function clubx.friend_settle() returns void language sql security definer set search_path = public as $$
  delete from public.friend_comments c where c.gone_at is not null and not clubx.friend_open('comment', c.id);
  delete from public.friend_moments m where m.gone_at is not null and not clubx.friend_open('moment', m.id)
    and not exists (select 1 from public.friend_comments c where c.moment_id = m.id and clubx.friend_open('comment', c.id)) $$;
/** A figure nobody may see any more is not kept. */
create or replace function clubx.friend_tidy(u uuid) returns void language sql security definer set search_path = public as $$
  delete from public.friend_days d where d.user_id = u and not exists (select 1 from public.friend_shares s where s.from_user = u and s.kind = d.kind) $$;

/** Who runs the group: the person who made it, or, if they have gone, the adult who has been in it longest. */
create or replace function clubx.friend_lead(c uuid) returns uuid language sql stable security definer set search_path = public as $$
  select m.user_id from public.club_members m join public.clubs k on k.id = m.club_id join public.club_adults a on a.user_id = m.user_id
    where m.club_id = c and m.left_at is null and k.kind = 'group' and not exists (select 1 from public.friend_suspended x where x.user_id = m.user_id) order by (m.user_id is not distinct from k.owner_id) desc, m.joined_at, m.id limit 1 $$;

-- Leaving a group (club_leave ends the period) takes everything between me and that group with it.
create or replace function clubx.friend_left() returns trigger language plpgsql security definer set search_path = public as $$
declare p uuid; begin
  perform clubx.friend_drop('moment', id) from public.friend_moments where member_id = new.id; perform clubx.friend_drop('comment', id) from public.friend_comments where member_id = new.id;
  delete from public.friend_moment_to where to_member = new.id;
  for p in with gone as (delete from public.friend_shares where from_member = new.id or to_member = new.id returning from_user) select distinct from_user from gone loop perform clubx.friend_tidy(p); end loop;
  return new;
end $$;
drop trigger if exists friend_left on public.club_members;
create trigger friend_left after update of left_at on public.club_members for each row when (old.left_at is null and new.left_at is not null) execute function clubx.friend_left();
-- Deleting my membership rows (club_delete_mine) cascades; the figures follow.
create or replace function clubx.friend_gone() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.friend_agreed set off_at = now() where from_user = old.from_user and to_user = old.to_user and kind = old.kind and off_at is null;
  perform clubx.friend_tidy(old.from_user); return null;
end $$;
create or replace function clubx.friend_said_yes() returns trigger language plpgsql security definer set search_path = public as $$
begin insert into public.friend_agreed (from_user, to_user, kind, words_v) values (new.from_user, new.to_user, new.kind, new.words_v); return null; end $$;
drop trigger if exists friend_said_yes on public.friend_shares;
create trigger friend_said_yes after insert on public.friend_shares for each row execute function clubx.friend_said_yes();
drop trigger if exists friend_gone on public.friend_shares;
create trigger friend_gone after delete on public.friend_shares for each row execute function clubx.friend_gone();
-- A block ends sharing both ways, and takes each other's comments and places in moments away. Unblocking restores nothing.
create or replace function clubx.friend_blocked() returns trigger language plpgsql security definer set search_path = public as $$
declare a uuid := new.user_id; b uuid := new.blocked_id; begin
  delete from public.friend_shares where (from_user = a and to_user = b) or (from_user = b and to_user = a);
  delete from public.friend_moment_to t using public.friend_moments m where t.moment_id = m.id and ((m.user_id = a and t.to_user = b) or (m.user_id = b and t.to_user = a));
  perform clubx.friend_drop('comment', k.id) from public.friend_comments k join public.friend_moments m on m.id = k.moment_id where (m.user_id = a and k.user_id = b) or (m.user_id = b and k.user_id = a);
  return new;
end $$;
drop trigger if exists friend_blocked on public.club_blocks;
create trigger friend_blocked after insert on public.club_blocks for each row execute function clubx.friend_blocked();
-- club_moderate (Stage A) marks a report "removed" but only knows wins and responses. For these kinds the item itself goes here,
-- and, whatever was decided, anything its author had already deleted.
create or replace function clubx.friend_moderated() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.state = 'removed' and new.kind = 'moment' then delete from public.friend_moments where id = new.ref_id and club_id = new.club_id;
  elsif new.state = 'removed' then delete from public.friend_comments k using public.friend_moments m where k.id = new.ref_id and m.id = k.moment_id and m.club_id = new.club_id; end if;
  perform clubx.friend_settle(); return new;
end $$;
drop trigger if exists friend_moderated on public.club_reports;
create trigger friend_moderated after update of state on public.club_reports for each row when (new.state <> 'open' and new.kind in ('moment', 'comment')) execute function clubx.friend_moderated();

/* ------------------------------------------------ numbers ------------------------------------------------ */
/** One yes or no: this person, this number. Turning off always works and is at once. */
create or replace function public.club_friend_share(c uuid, who uuid, what text, is_on boolean, words_v int default 1) returns boolean
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); m public.club_members; begin
  if is_on is not true then delete from public.friend_shares where club_id = c and from_user = u and to_user = who and kind = what; return false; end if;
  perform clubx.need('f1'); m := clubx.need_friend_group(c, u);
  if not clubx.mates(c, u, who) then raise exception 'club:not-member'; end if;
  if what is null or what not in ('sleep', 'recovery', 'effort', 'streak') then raise exception 'club:action'; end if;
  perform clubx.rate(u, 'fshare', 100, interval '1 day');
  insert into public.friend_shares (club_id, from_user, from_member, to_user, to_member, kind, words_v) values (c, u, m.id, who, (clubx.member(c, who)).id, what, greatest(1, coalesce(words_v, 1))) on conflict do nothing;
  return true;
end $$;
/** Today's figures from my phone. One nobody may see is not stored, whatever the phone sends. */
create or replace function public.club_friend_put(on_day date, vals jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); k text; v int; n int := 0; begin
  perform clubx.need('f1');
  if not exists (select 1 from public.club_adults where user_id = u) then raise exception 'club:adult'; end if;
  perform clubx.need_not_suspended(u);
  if on_day is null or on_day > (now() at time zone 'Pacific/Kiritimati')::date or on_day < (now() at time zone 'Etc/GMT+12')::date then raise exception 'club:day'; end if;
  perform clubx.rate(u, 'fput', 200, interval '1 day');
  foreach k in array array['sleep', 'recovery', 'effort', 'streak'] loop
    continue when jsonb_typeof(vals -> k) is distinct from 'number' or not exists (select 1 from public.friend_shares where from_user = u and kind = k);
    v := round((vals ->> k)::numeric);
    if v < 0 or v > (case when k in ('sleep', 'recovery') then 100 else 5000 end) then raise exception 'club:action'; end if;
    insert into public.friend_days (user_id, kind, day, val) values (u, k, on_day, v)
      on conflict (user_id, kind) do update set day = excluded.day, val = excluded.val, at = now() where friend_days.day <= excluded.day;
    n := n + 1;
  end loop;
  return n;
end $$;

/* ------------------------------------------------ what a member sees ------------------------------------------------ */
create or replace function public.club_friends(c uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare u uuid := clubx.uid(); m public.club_members; begin
  perform clubx.need('f1'); m := clubx.need_friend_group(c, u);
  return jsonb_build_object('lead', clubx.friend_lead(c) = u,
    'people', (select coalesce(jsonb_agg(jsonb_build_object('id', x.user_id, 'name', coalesce(x.show_name, 'Friend'), 'me', x.user_id = u,
        'mine', (select coalesce(jsonb_agg(s.kind), '[]') from public.friend_shares s where s.club_id = c and s.from_user = u and s.to_user = x.user_id),
        'theirs', case when x.user_id = u then '{}'::jsonb else (select coalesce(jsonb_object_agg(d.kind, jsonb_build_object('val', d.val, 'day', d.day)), '{}') from public.friend_days d
          join public.friend_shares s on s.club_id = c and s.from_user = d.user_id and s.to_user = u and s.kind = d.kind
          where d.user_id = x.user_id and d.day >= (now() at time zone 'Etc/GMT+12')::date - 1) end) order by x.joined_at), '[]')
      from public.club_members x where x.club_id = c and x.left_at is null and (x.user_id = u or clubx.mates(c, u, x.user_id))),
    'moments', case when m.muted then '[]'::jsonb else (select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'mine', q.user_id = u, 'by', q.user_id,
        'name', (select coalesce(z.show_name, 'Friend') from public.club_members z where z.id = q.member_id), 'what', q.what, 'mins', q.mins, 'day', q.day, 'caption', q.caption,
        'comments', (select coalesce(jsonb_agg(jsonb_build_object('id', k.id, 'mine', k.user_id = u, 'name', (select coalesce(z.show_name, 'Friend') from public.club_members z where z.id = k.member_id), 'body', k.body) order by k.created_at), '[]')
          from public.friend_comments k where k.moment_id = q.id and k.gone_at is null and not clubx.blocked(k.user_id, u)
            and not exists (select 1 from public.club_reports r where r.reporter = u and r.kind = 'comment' and r.ref_id = k.id))) order by q.created_at desc), '[]')
      from (select x.* from public.friend_moments x where x.club_id = c and clubx.moment_seen(x, u) order by x.created_at desc limit 20) q) end);
end $$;

/** Take a friend out. Ends their membership as club_leave does (trigger friend_left deletes what was shared), and cancels
    every unused code, so an old one does not let them back in. Works while the switch is off. */
create or replace function public.club_friend_remove(c uuid, who uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); begin
  perform clubx.need_friend_group(c, u);
  if clubx.friend_lead(c) is distinct from u then raise exception 'club:not-lead'; end if;
  if who is null or who = u then raise exception 'club:action'; end if;
  perform clubx.need_member(c, who);
  update public.club_invites set revoked_at = now() where club_id = c and used_at is null and revoked_at is null;
  update public.club_starts set state = 'cancelled' where club_id = c and (from_user = who or to_user = who) and state in ('sent', 'accepted');
  update public.club_wins set removed_at = now() where club_id = c and user_id = who and removed_at is null;
  update public.club_members set left_at = now(), perm_v = perm_v + 1 where club_id = c and user_id = who and left_at is null;
  return true;
end $$;

/* ------------------------------------------------ moments ------------------------------------------------ */
/** p: { club, to: [ids], what, mins, day, caption?, photo: base64 JPEG }. Everybody picked must be a friend now, or nothing is posted. */
create or replace function public.club_moment_post(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); c uuid := (p ->> 'club')::uuid; m public.club_members; pic bytea; mid uuid; t uuid; who uuid[]; d date := (p ->> 'day')::date; begin
  perform clubx.need('f1'); m := clubx.need_friend_group(c, u);
  if jsonb_typeof(p -> 'to') is distinct from 'array' then raise exception 'club:action'; end if;
  select array_agg(distinct x::uuid) into who from jsonb_array_elements_text(p -> 'to') x;
  if who is null or cardinality(who) > 4 then raise exception 'club:action'; end if;
  foreach t in array who loop if not clubx.mates(c, u, t) then raise exception 'club:not-member'; end if; end loop;
  if d is null or d > (now() at time zone 'Pacific/Kiritimati')::date or d < (now() at time zone 'Etc/GMT+12')::date - 2 then raise exception 'club:day'; end if;
  if char_length(coalesce(p ->> 'photo', '')) > 540000 then raise exception 'club:photo'; end if;
  begin pic := decode(coalesce(p ->> 'photo', ''), 'base64'); exception when others then raise exception 'club:photo'; end;
  -- A plain JPEG the phone has redrawn: no Exif block, which is where a camera writes the place.
  if octet_length(pic) < 100 or octet_length(pic) > 400000 or substring(pic from 1 for 3) <> '\xffd8ff'::bytea or position('\x457869660000'::bytea in pic) > 0 then raise exception 'club:photo'; end if;
  perform clubx.rate(u, 'moment', 10, interval '1 day');
  delete from public.friend_moments where created_at <= now() - interval '30 days'; -- as well as the daily job, in case it ever stops
  begin
    insert into public.friend_moments (club_id, user_id, member_id, what, mins, day, caption, photo)
      values (c, u, m.id, p ->> 'what', (p ->> 'mins')::int, d, case when btrim(coalesce(p ->> 'caption', '')) = '' then null else clubx.friend_words(p ->> 'caption', 200) end, pic) returning id into mid;
  exception when check_violation or not_null_violation then raise exception 'club:action'; end;
  insert into public.friend_moment_to (moment_id, to_user, to_member) select mid, x, (clubx.member(c, x)).id from unnest(who) x;
  return mid;
end $$;
create or replace function public.club_moment_photo(mid uuid) returns text
language plpgsql stable security definer set search_path = public as $$
declare u uuid := clubx.uid(); x public.friend_moments; begin
  perform clubx.need('f1'); select * into x from public.friend_moments where id = mid;
  if not coalesce(clubx.moment_seen(x, u), false) then raise exception 'club:not-member'; end if;
  return replace(encode(x.photo, 'base64'), E'\n', '');
end $$;
create or replace function public.club_moment_remove(mid uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare x uuid; begin
  select id into x from public.friend_moments where id = mid and user_id = clubx.uid() and gone_at is null; if x is null then return false; end if;
  perform clubx.friend_drop('moment', x); return true;
end $$;
create or replace function public.club_comment(mid uuid, words text) returns uuid
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); x public.friend_moments; k uuid; begin
  perform clubx.need('f1'); select * into x from public.friend_moments where id = mid;
  if not coalesce(clubx.moment_seen(x, u), false) then raise exception 'club:not-member'; end if;
  perform clubx.need_friend_group(x.club_id, u); perform clubx.rate(u, 'comment', 60, interval '1 day');
  insert into public.friend_comments (moment_id, user_id, member_id, body) values (mid, u, (clubx.member(x.club_id, u)).id, clubx.friend_words(words, 200)) returning id into k;
  return k;
end $$;
/** My own comment, or any comment on my own moment. */
create or replace function public.club_comment_remove(kid uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); x uuid; begin
  select k.id into x from public.friend_comments k join public.friend_moments m on m.id = k.moment_id where k.id = kid and k.gone_at is null and (k.user_id = u or m.user_id = u);
  if x is null then return false; end if;
  perform clubx.friend_drop('comment', x); return true;
end $$;

/* ------------------------------------------------ reported items ------------------------------------------------ */
create or replace function clubx.need_friend_mod(u uuid) returns void language plpgsql stable security definer set search_path = public as $$
begin if not exists (select 1 from public.friend_moderators where user_id = u) then raise exception 'club:not-moderator'; end if; end $$;
/** Who posted the reported item; null when it is already gone. */
create or replace function clubx.friend_author(k text, ref uuid) returns uuid language sql stable security definer set search_path = public as $$
  select case k when 'moment' then (select user_id from public.friend_moments where id = ref) when 'comment' then (select user_id from public.friend_comments where id = ref) end $$;
/** One open report this moderator may act on: not about their own post, and the item still exists. */
create or replace function clubx.need_friend_report(rid uuid, u uuid) returns public.club_reports language plpgsql stable security definer set search_path = public as $$
declare r public.club_reports; a uuid; begin
  perform clubx.need_friend_mod(u);
  select * into r from public.club_reports where id = rid and state = 'open' and kind in ('moment', 'comment');
  a := clubx.friend_author(r.kind, r.ref_id);
  if a is null then raise exception 'club:not-live'; end if;
  if a = u then raise exception 'club:not-moderator'; end if;
  return r;
end $$;
/** Every item waiting, oldest first, one line each however many people reported it. No names. `own`: items the moderator posted. */
create or replace function public.club_friend_reports() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare u uuid := clubx.uid(); res jsonb; begin
  perform clubx.need_friend_mod(u);
  with q as (select r.kind, r.ref_id, (array_agg(r.id order by r.at, r.id))[1] as id, count(*)::int as n, min(r.at) as at, jsonb_agg(distinct r.reason) as why, clubx.friend_author(r.kind, r.ref_id) as author
    from public.club_reports r where r.state = 'open' and r.kind in ('moment', 'comment') group by r.kind, r.ref_id)
  select jsonb_build_object('own', count(*) filter (where author = u), 'items', coalesce(jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'n', n, 'at', at, 'why', why,
      'words', case kind when 'moment' then (select x.caption from public.friend_moments x where x.id = ref_id) else (select k.body from public.friend_comments k where k.id = ref_id) end) order by at) filter (where author <> u), '[]'))
    into res from q where author is not null;
  return res;
end $$;
create or replace function public.club_friend_report_photo(report uuid) returns text
language plpgsql stable security definer set search_path = public as $$
declare r public.club_reports; begin
  r := clubx.need_friend_report(report, clubx.uid());
  return (select replace(encode(x.photo, 'base64'), E'\n', '') from public.friend_moments x where r.kind = 'moment' and x.id = r.ref_id);
end $$;
/** remove: the item is deleted for everyone (trigger friend_moderated). suspend: that, and its author can no longer use friends.
    keep: it stays. Either way every open report of it closes. */
create or replace function public.club_friend_moderate(report uuid, action text) returns boolean
language plpgsql security definer set search_path = public as $$
declare u uuid := clubx.uid(); r public.club_reports; a uuid; begin
  r := clubx.need_friend_report(report, u); a := clubx.friend_author(r.kind, r.ref_id);
  if action is null or action not in ('remove', 'keep', 'suspend') then raise exception 'club:action'; end if;
  update public.club_reports set state = case action when 'keep' then 'dismissed' else 'removed' end, reviewed_by = u, reviewed_at = now()
    where kind = r.kind and ref_id = r.ref_id and state = 'open';
  if action = 'suspend' then
    insert into public.friend_suspended (user_id, by_user) values (a, u) on conflict do nothing;
    delete from public.friend_shares where from_user = a or to_user = a;
  end if;
  return true;
end $$;

/* ------------------------------------------------ my data ------------------------------------------------ */
create or replace function public.club_f_export() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'sharing', (select coalesce(jsonb_agg(jsonb_build_object('club', s.club_id, 'with', s.to_user, 'number', s.kind, 'given_at', s.given_at)), '[]') from public.friend_shares s where s.from_user = auth.uid()),
    'agreed', (select coalesce(jsonb_agg(jsonb_build_object('with', g.to_user, 'number', g.kind, 'words', g.words_v, 'from', g.on_at, 'until', g.off_at)), '[]') from public.friend_agreed g where g.from_user = auth.uid()),
    'numbers', (select coalesce(jsonb_agg(jsonb_build_object('number', d.kind, 'day', d.day, 'value', d.val)), '[]') from public.friend_days d where d.user_id = auth.uid()),
    'moments', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'activity', x.what, 'minutes', x.mins, 'day', x.day, 'caption', x.caption, 'photo', replace(encode(x.photo, 'base64'), E'\n', ''))), '[]') from public.friend_moments x where x.user_id = auth.uid()),
    'comments', (select coalesce(jsonb_agg(jsonb_build_object('moment', k.moment_id, 'words', k.body, 'at', k.created_at)), '[]') from public.friend_comments k where k.user_id = auth.uid())) $$;
-- club_delete_mine (Stage A) deletes my membership rows; my shares, photos, comments and figures go with them (foreign keys, friend_gone).

/* ------------------------------------------------ telling the moderators ------------------------------------------------ */
-- For tools/push-checkins.mjs only (the service role): who is due an alert, never what was reported or by whom.
alter table public.club_reports add column if not exists alerted_at timestamptz;
create or replace function clubx.friend_due() returns table (report uuid, user_id uuid, ref uuid) language sql stable security definer set search_path = public as $$
  select r.id, m.user_id, r.ref_id from public.club_reports r cross join public.friend_moderators m
   where r.state = 'open' and r.kind in ('moment', 'comment') and (r.alerted_at is null or r.alerted_at < now() - interval '24 hours')
     and clubx.friend_author(r.kind, r.ref_id) <> m.user_id $$;
create or replace function public.club_friend_alerts() returns table (user_id uuid, n int) language sql stable security definer set search_path = public as $$
  select d.user_id, count(distinct d.ref)::int from clubx.friend_due() d group by d.user_id $$;
create or replace function public.club_friend_alerted(who uuid[]) returns void language sql security definer set search_path = public as $$
  update public.club_reports set alerted_at = now() where id in (select d.report from clubx.friend_due() d where d.user_id = any (who)) $$;
revoke execute on function clubx.friend_due() from public;
do $a$ declare f text; r text; begin
  foreach f in array array['club_friend_alerts()', 'club_friend_alerted(uuid[])'] loop
    execute format('revoke execute on function public.%s from public', f);
    foreach r in array array['anon', 'authenticated'] loop if exists (select 1 from pg_roles where rolname = r) then execute format('revoke execute on function public.%s from %I', f, r); end if; end loop;
    if exists (select 1 from pg_roles where rolname = 'service_role') then execute format('grant execute on function public.%s to service_role', f); end if;
  end loop;
end $a$;

do $g$ declare f text; begin
  foreach f in array array['club_friend_share(uuid, uuid, text, boolean, int)', 'club_friend_put(date, jsonb)', 'club_friends(uuid)', 'club_friend_remove(uuid, uuid)', 'club_moment_post(jsonb)', 'club_moment_photo(uuid)', 'club_moment_remove(uuid)',
    'club_comment(uuid, text)', 'club_comment_remove(uuid)', 'club_friend_reports()', 'club_friend_report_photo(uuid)', 'club_friend_moderate(uuid, text)', 'club_f_export()'] loop
    execute format('revoke execute on function public.%s from public', f);
    if exists (select 1 from pg_roles where rolname = 'anon') then execute format('revoke execute on function public.%s from anon', f); end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') then execute format('grant execute on function public.%s to authenticated', f); end if;
  end loop;
end $g$;

/* ------------------------------------------------ the daily clean-up ------------------------------------------------ */
/** Deletes what nobody can open any more: photos past 30 days (comments go with them), figures older than yesterday, groups with
    nobody in them; and, after 12 months, decided reports and ended agreements. [J] 12 months is a starting choice, for QK and an
    adviser to confirm; the policy says the same number once they do. */
create or replace function clubx.friend_clean() returns void language sql security definer set search_path = public as $$
  delete from public.friend_moments where created_at <= now() - interval '30 days';
  delete from public.friend_days where day < (now() at time zone 'Etc/GMT+12')::date - 1;
  select clubx.friend_settle();
  delete from public.club_reports where kind in ('moment', 'comment') and at < now() - interval '12 months';
  delete from public.friend_agreed where off_at < now() - interval '12 months';
  delete from public.clubs k where k.kind = 'group' and not exists (select 1 from public.club_members m where m.club_id = k.id and m.left_at is null) and not exists (select 1 from public.friend_moments x where x.club_id = k.id) $$;
revoke execute on function clubx.friend_clean() from public;
-- Every day at 02:17 UTC, by the database itself (pg_cron, which Supabase provides). Running this file again replaces the job.
-- Where pg_cron does not exist (the in-memory test) nothing is scheduled. Before switching f1 on, check the job is there:
--   select jobname, schedule, active from cron.job where jobname = 'club-friends-daily';
do $c$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('club-friends-daily', '17 2 * * *', 'select clubx.friend_clean()');
  else raise warning 'pg_cron is not available: the daily clean-up of friends'' photos is NOT scheduled'; end if;
end $c$;
