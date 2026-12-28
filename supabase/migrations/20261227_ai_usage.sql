-- 27 Dec 2026 (QK: "I don't want a client to bombard pictures and chats"): how much AI each client has used.
-- One row per client, day and kind, holding a count and nothing else: no words, no photos, no costs.
-- The limits themselves are settings on the server (supabase/functions/_shared/ai-limits.js), passed in on every call.
-- Counted here, not in a server's memory, so a restart or a second server never gives anyone a fresh allowance.
-- Days and months turn over on the client's community clock (profiles.community_tz on the coach; Asia/Dubai if unset).
-- NOT RUN by this change. Until it is run the server cannot count, so it sends nothing to the AI company (chat goes to
-- QK, food offers search). Reverse: supabase/migrations/rollback/20261227_ai_usage_down.sql
-- Tested in a disposable database only: tests/ai-limits.pglite.mjs.
create table if not exists public.ai_usage (
  client_id uuid not null references public.profiles (id) on delete cascade, -- deleting the account deletes the counts
  day date not null,
  kind text not null check (kind in ('photo', 'look', 'food-text', 'chat', 'complex', 'translate')),
  n integer not null default 0 check (n >= 0),
  primary key (client_id, day, kind)
);
alter table public.ai_usage enable row level security; -- no policies: the app cannot read or change a count
revoke all on public.ai_usage from public, anon, authenticated;

create or replace function public.ai_today(p_client uuid) returns date
language sql stable security definer set search_path = public as $$
  select (now() at time zone coalesce((select c.community_tz from public.profiles m join public.profiles c on c.id = m.coach_id where m.id = p_client), 'Asia/Dubai'))::date
$$;

-- Take one from the allowance: 'ok' (counted), 'day' or 'month' (that limit is reached, nothing counted).
-- The lock makes check-and-count one step: many requests at once can never get past the limit together.
create or replace function public.ai_take(p_client uuid, p_kind text, p_day_cap integer, p_month_cap integer) returns text
language plpgsql security definer set search_path = public as $$
declare d date; used_day integer; used_month integer;
begin
  if p_client is null or p_day_cap is null or p_month_cap is null then raise exception 'missing limit'; end if;
  perform pg_advisory_xact_lock(hashtextextended('ai_usage:' || p_client::text || ':' || p_kind, 0));
  d := public.ai_today(p_client);
  select coalesce(sum(n) filter (where day = d), 0), coalesce(sum(n), 0) into used_day, used_month
    from public.ai_usage where client_id = p_client and kind = p_kind and day >= date_trunc('month', d)::date and day <= d;
  if used_month >= p_month_cap then return 'month'; end if;
  if used_day >= p_day_cap then return 'day'; end if;
  insert into public.ai_usage (client_id, day, kind, n) values (p_client, d, p_kind, 1)
    on conflict (client_id, day, kind) do update set n = public.ai_usage.n + 1;
  delete from public.ai_usage where client_id = p_client and day < d - 100; -- about three months are kept
  return 'ok';
end $$;

-- Give one back when the AI company turned the request away, so its fault does not use up the client's allowance.
create or replace function public.ai_give_back(p_client uuid, p_kind text) returns void
language sql security definer set search_path = public as $$
  update public.ai_usage set n = n - 1 where client_id = p_client and kind = p_kind and day = public.ai_today(p_client) and n > 0
$$;
revoke execute on function public.ai_today(uuid), public.ai_take(uuid, text, integer, integer), public.ai_give_back(uuid, text) from public, anon, authenticated;
grant execute on function public.ai_take(uuid, text, integer, integer), public.ai_give_back(uuid, text) to service_role;
