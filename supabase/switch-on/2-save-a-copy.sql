-- STEP 2. This only reads. It gives one row for each table, with everything in it. Press "Export", then "Download CSV", and keep the
-- file private: it holds members' emails and health records. (The helper below is temporary and disappears by itself.)
create or replace function pg_temp.shred_copy() returns table (table_name text, how_many bigint, contents jsonb) language plpgsql as $$
declare t record;
begin
  return query select 'auth.users (id, email)'::text, count(*), coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'email', u.email)), '[]'::jsonb) from auth.users u;
  for t in select c.relname as r from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r', 'p') order by 1 loop
    return query execute format('select %L::text, count(*), coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from public.%I x', t.r, t.r);
  end loop;
end $$;
select * from pg_temp.shred_copy();
