-- Rollback for 20261219_closed_period_scores.sql. Removes the server-side closed-period guard and the review
-- function. public.score_corrections is KEPT (it is the record of what members' apps tried to change after a month
-- closed, and of what a coach decided); drop it by hand only after exporting it. Scores are untouched.
-- After this, an older app (with the `i < 2` shortcut) can again rewrite last week's score after its month closed;
-- current apps still queue those changes on the phone (js/scoresync.js).
begin;
drop trigger if exists scores_closed_period on public.scores;
drop function if exists public.scores_closed_period();
drop function if exists public.review_score_correction(bigint, boolean);
drop function if exists public.score_week_locked_at(date);
commit;
