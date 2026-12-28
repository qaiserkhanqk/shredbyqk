-- Rollback for 20261225_ig_recipes.sql (QK brief 02). Removes every table and function that migration added.
-- This deletes all imported shares held on the server. Recipes already on a phone stay on that phone.
-- UNVERIFIED: never run (no Postgres on the build machine).
drop function if exists public.ig_housekeep(bigint);
drop function if exists public.ig_claim_jobs(int, bigint);
drop table if exists public.ig_jobs;
drop table if exists public.ig_shares;
drop table if exists public.ig_hits;
drop table if exists public.ig_deliveries;
drop table if exists public.ig_pairs;
drop table if exists public.ig_links;
