-- Rollback for 20261218_family_share.sql. The app keeps working without the column: sync skips it and the client's
-- screen says "not available yet; nothing was sent".
alter table public.profiles drop column if exists family_share;
