-- Rollback for 20261219_message_delivery.sql. Puts back the column grant of supabase/schema.sql (read_at only).
-- The delivered_at column is KEPT (it is the record of what reached a phone); drop it only if you are sure:
--   alter table public.messages drop column if exists delivered_at;
-- After rollback the app (feature detection in js/sync.js Cloud.delivered) gets "permission denied", stops asking, and
-- the dashboard says "Sent, not read yet" for messages without a read receipt. Read receipts keep working.
revoke update on public.messages from authenticated;
grant update (read_at) on public.messages to authenticated;
