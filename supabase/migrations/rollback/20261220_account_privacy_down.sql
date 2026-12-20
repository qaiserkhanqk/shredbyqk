-- Rollback for 20261220_account_privacy.sql. NOT APPLIED. Fails safe: it removes push_claim (the app then falls back
-- to its plain upsert, the 19 Dec behaviour, and still removes its push address at sign-out) and KEEPS
-- profiles.push_detail, so nobody's lock-screen choice is lost and the migration can be applied again later. With the
-- column kept, tools/push-checkins.mjs keeps sending generic words to everyone who did not choose detail.
drop function if exists public.push_claim(text, text, text);
