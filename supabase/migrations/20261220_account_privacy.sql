-- 20 Dec 2026 (pre-launch brief §5 and QK decision H). Additive; safe to run again. NOT APPLIED anywhere.
--
-- 1. profiles.push_detail: the client's own choice to see what a notification says on the lock screen. Default false,
--    so the coach server's web push (tools/push-checkins.mjs forLockScreen) says only "Shred" and a plain line: no first
--    name, no coach's words, no plan note. The app writes it from "Show what each reminder or message says on the lock
--    screen" (js/food.js, js/sync.js); only an explicit true shows detail.
alter table public.profiles add column if not exists push_detail boolean not null default false;

-- 2. push_claim: this phone's push address belongs to whoever is signed in on it now. push_subs.endpoint is the
--    primary key, so when a second person signed in on a phone whose address was still saved for the first, the app's
--    upsert hit the first person's row, row-level security refused it, and the first person's reminders, coach replies
--    and broadcasts kept arriving on the second person's lock screen. The app now removes its address at sign-out
--    (js/push.js dropPush); this function is the server side of the same rule, for a sign-out that could not reach the
--    server. An endpoint is a secret URL only the phone's browser or push service holds, so a caller presenting it is
--    the phone itself. The caller is always auth.uid(); nothing else about another account is read or returned.
create or replace function public.push_claim(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if coalesce(length(p_endpoint), 0) < 10 or coalesce(p_p256dh, '') = '' or coalesce(p_auth, '') = '' then raise exception 'bad push address'; end if;
  insert into public.push_subs (endpoint, client_id, p256dh, auth) values (p_endpoint, auth.uid(), p_p256dh, p_auth)
  on conflict (endpoint) do update set client_id = excluded.client_id, p256dh = excluded.p256dh, auth = excluded.auth,
    -- a new owner starts with no reminder history of the old one
    last_sent = case when public.push_subs.client_id = excluded.client_id then public.push_subs.last_sent end,
    last_nudge = case when public.push_subs.client_id = excluded.client_id then public.push_subs.last_nudge end,
    last_checkin_for = case when public.push_subs.client_id = excluded.client_id then public.push_subs.last_checkin_for end;
end $$;
revoke all on function public.push_claim(text, text, text) from public, anon;
grant execute on function public.push_claim(text, text, text) to authenticated;
