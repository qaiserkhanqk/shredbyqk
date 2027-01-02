-- STEP 1. This only looks. It changes nothing.
select case
  when to_regclass('public.profiles') is null or to_regclass('public.scores') is null or to_regclass('public.perf_tests') is null
    or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'ai_chat_ok')
    then 'STOP. This is the wrong project, or its first set-up is missing. Change nothing and send me this line.'
  when to_regprocedure('public.app_board(text)') is not null then 'ALREADY ON. Skip to step 4.'
  else 'READY. Go to step 2.' end as answer,
  (select count(*) from auth.users) as accounts,
  (select count(*) from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE') as tables;
