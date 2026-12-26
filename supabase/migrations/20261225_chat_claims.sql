-- 25 Dec 2026 (Brief 01 section 5): one answer per waiting chat message across every server instance.
-- A row is a short claim on one client message (key "<client id>:<message id>"). The chat server inserts it before
-- asking the AI; a second server, or the recovery worker, sees the row and leaves the message alone. A claim that was
-- never finished can be taken over once it expires (the server crashed). Only the service role touches this table.
-- A second kind of row, key "conv:<client id>", is a lease on the whole conversation while one server answers it; it is
-- handed back (expires_at set to the past) the moment that answer ends, and is never marked done.
-- NOT RUN by this change. Until it is run the chat server uses in-memory claims on each instance (it says so once).
-- Reverse: supabase/migrations/rollback/20261225_chat_claims_down.sql
create table if not exists public.chat_claims (
  message_id text primary key,
  owner text not null,
  claimed_at timestamptz not null default now(),
  expires_at timestamptz not null,
  done_at timestamptz
);
alter table public.chat_claims enable row level security; -- no policies: clients and coaches cannot read or write it
create index if not exists chat_claims_expiry on public.chat_claims (expires_at) where done_at is null;
