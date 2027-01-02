// The one file QK pastes to bring the live server up to date and open the leaderboard (1 Jan 2027).
//   node tools/leaderboard-switch-on.mjs <folder>   writes the five numbered files there
// It is updates 6 to 25 of docs/server/go-live.md, word for word and in that order, then the leaderboard, in ONE transaction:
// everything works or nothing changes. None of the 20 needs to run outside a transaction. Tested as a whole in
// tests/leaderboard-switch-on.pglite.mjs on a copy of what the live server has. Nothing here connects to a server.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SQL = path.join(ROOT, 'supabase'), read = f => fs.readFileSync(path.join(SQL, f), 'utf8');
export const LIVE_HAS = Object.freeze(['20261210_bloodsplan.sql', '20261210_hybrid_runs.sql', '20261210_perflab.sql', '20261211_perflab_server.sql', '20261214_ai_chat_ok.sql']);
export const BOARD = '20270101_app_board.sql';
export const UPDATES = () => fs.readdirSync(path.join(SQL, 'migrations')).filter(f => f.endsWith('.sql') && f < BOARD && !LIVE_HAS.includes(f)).sort();
export function switchOn({ files = [...UPDATES(), BOARD], beforeCommit = '' } = {}) {
  return `-- STEP 3. Paste ALL of this and press Run once. Everything works or nothing changes. Safe to run again.
-- Made by tools/leaderboard-switch-on.mjs. Do not edit.
begin;
set local lock_timeout = '15s';
do $guard$ begin
  if to_regclass('public.profiles') is null or to_regclass('public.scores') is null or to_regclass('public.perf_tests') is null or to_regclass('public.coach_programs') is null
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'ai_chat_ok') then
    raise exception 'STOP. Nothing was changed. This is the wrong project, or its first set-up is missing.';
  end if;
end $guard$;
-- The one line of today's schema.sql that the live server lacks and no update adds (a programme written by the coach).
alter table public.coach_programs add column if not exists plan jsonb check (plan is null or (jsonb_typeof(plan) = 'object' and octet_length(plan::text) < 20000));
${files.map((f, i) => `\n-- ===== ${i + 1} of ${files.length}: ${f} =====\n${read('migrations/' + f).trimEnd()}\n`).join('')}
${beforeCommit}
commit;
select 'DONE. Now run step 4.' as answer;
`;
}
export const FILES = () => ({
  '1-look-first.sql': read('switch-on/1-look-first.sql'), '2-save-a-copy.sql': read('switch-on/2-save-a-copy.sql'), '3-switch-on.sql': switchOn(),
  '4-final-check.sql': read('switch-on/4-final-check.sql'), 'UNDO-leaderboard-only.sql': read('migrations/rollback/20270101_app_board_down.sql'),
});
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = process.argv[2]; if (!out) { console.log('Give a folder.'); process.exit(1); }
  fs.mkdirSync(out, { recursive: true }); for (const [f, t] of Object.entries(FILES())) { fs.writeFileSync(path.join(out, f), t); console.log(f, t.length); }
}
