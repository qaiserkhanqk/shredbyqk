-- 2026-12-10: bloods plan (js/bloodsplan.js). Blood results change the plan (food, training, recovery); the client's
-- results and changes go to profiles.blood_plan, and the coach can remove or edit a change (coach_bloodplan), same
-- rules as coach_correctives.
alter table public.profiles add column if not exists blood_plan jsonb;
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
