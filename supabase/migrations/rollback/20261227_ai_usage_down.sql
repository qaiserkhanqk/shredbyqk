-- Reverses 20261227_ai_usage.sql. While AI is switched on the server then cannot count, so it sends nothing to the AI company.
drop function if exists public.ai_give_back(uuid, text);
drop function if exists public.ai_take(uuid, text, integer, integer);
drop function if exists public.ai_today(uuid);
drop table if exists public.ai_usage;
