-- 19 Dec 2026 (follow-up brief, Phase 4: coach message delivery). FORWARD migration; does not edit any earlier file.
-- Rollback: supabase/migrations/rollback/20261219_message_delivery_down.sql. NOT APPLIED to the live project: QK applies it.
-- Not run on a real Supabase project or PGlite in this change; checked by tests/coachinbox.test.mjs (file shape) and
-- by the app against a fake server (tests/coach-msgs.cjs).
--
-- What was wrong: the app set messages.read_at the moment it FETCHED a message, so the coach dashboard said "read" for
-- messages nobody had seen (the app could be in the background, closed, or signed out before showing them).
-- From this release the app sets read_at only when the member presses "Mark as read" (js/coachinbox.js).
--
-- What this adds: messages.delivered_at = the member's app received the message. The dashboard then says
-- "Delivered, not read yet" instead of guessing. Without this column the app still works: it skips "delivered" and the
-- dashboard says "Sent, not read yet".
--
-- Old apps (before 19 Dec 2026) still set read_at on fetch, so for them "Read" still means "fetched". [J] accepted
-- until those phones update; nothing on the server can tell the two apart.
alter table public.messages add column if not exists delivered_at timestamptz;

-- The member may set only read_at and delivered_at on their own messages ("client marks read" row rule in schema.sql
-- already limits the rows). Repeats the column grant, because a table-wide grant would undo it.
revoke update on public.messages from authenticated;
grant update (read_at, delivered_at) on public.messages to authenticated;
