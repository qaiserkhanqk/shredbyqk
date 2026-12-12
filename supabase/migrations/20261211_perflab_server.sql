-- Performance Lab: the analysis server saves club tests for the coach itself (server/body3d/body3d/perflab.py), so the
-- athlete's phone never receives the full result. Run once AFTER 20261210_perflab.sql.
-- Only the server's service key may call perf_server_add_test. It checks, for the signed-in user the server names,
-- exactly what the app's own insert policy checks: club staff or the athlete themselves, and upload consent.
-- The draft is left empty: the coach dashboard drafts the findings from the rule table when it opens the test.

create or replace function public.perf_server_add_test(uid uuid, aid uuid, preset text, engine text, key_numbers jsonb, report jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare a public.perf_athletes; tid uuid;
begin
  select * into a from public.perf_athletes where id = aid;
  if a.id is null then raise exception 'No such athlete.'; end if;
  if not (a.user_id = uid
          or exists (select 1 from public.perf_clubs c where c.id = a.club_id and c.owner_id = uid)
          or exists (select 1 from public.perf_staff s where s.club_id = a.club_id and s.user_id = uid)) then
    raise exception 'Not allowed for this athlete.';
  end if;
  if not public.perf_can_upload(aid) then raise exception 'No upload consent for this athlete.'; end if;
  insert into public.perf_tests (club_id, athlete_id, recorded_by, preset, engine, key_numbers, report, draft, status)
    values (a.club_id, aid, uid, preset, left(engine, 80), coalesce(key_numbers, '[]'::jsonb), report, null, 'review')
    returning id into tid;
  return tid;
end $$;
revoke all on function public.perf_server_add_test(uuid, uuid, text, text, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.perf_server_add_test(uuid, uuid, text, text, jsonb, jsonb) to service_role;
