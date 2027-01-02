-- Rollback of 20270101_app_board.sql. The app then says the board is not open yet. The two tables hold who chose what, so
-- they are kept (nobody can read them without the functions); drop them by hand only if that record is no longer wanted.
drop function if exists public.app_board(text);
drop function if exists public.app_board_choose(text, text, timestamptz, boolean);
drop function if exists public.app_board_report(uuid);
drop function if exists public.app_board_name_ok(text);
