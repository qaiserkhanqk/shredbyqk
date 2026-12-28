// Builds the two privacy tests in a form that runs on a real Supabase project (SQL Editor → paste → Run → "Run without RLS").
// tests/rls.sql and tests/perflab-rls.sql are written for plain Postgres (tests/rls.sh); this drops their stand-in for
// Supabase and ends each with an error that carries the result, so the whole run (throwaway users included) is rolled back.
// The result line reads: LIVE-RESULT pass=N fail=0 failed=[]. Afterwards, `select count(*) from auth.users` should be unchanged.
// Run: node tools/rls-live.mjs <out-dir>   → writes rls-live.sql and perflab-live.sql there.
import fs from 'node:fs'; import path from 'node:path';
const out = process.argv[2]; if (!out) { console.error('usage: node tools/rls-live.mjs <out-dir>'); process.exit(1); }
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const TAIL = `reset role;\ndo $$ declare s text; begin select 'LIVE-RESULT pass='||count(*) filter (where ok)||' fail='||count(*) filter (where not ok)||' failed=['||coalesce(string_agg(name, ' | ') filter (where not ok), '')||']' into s from pg_temp.results; raise exception '%', s; end $$;\n`;
for (const [src, dst, start] of [['tests/rls.sql', 'rls-live.sql', '-- People:'], ['tests/perflab-rls.sql', 'perflab-live.sql', '-- QK (owner)']]) {
  const text = fs.readFileSync(path.join(root, src), 'utf8'); const i = text.indexOf(start);
  if (i < 0) throw new Error(`${src}: start marker "${start}" not found`);
  const body = text.slice(i).split('\n').filter(l => !/^select (\(case when ok|name, case when ok|case when bool_and)/.test(l) && !l.startsWith('\\')).join('\n');
  fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, dst), body + '\n' + TAIL); console.log('wrote', path.join(out, dst));
}
